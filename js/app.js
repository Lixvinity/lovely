(() => {
  const SITE_CONFIG_PATH = 'data/site.json';
  const VIDEO_PATTERN = /\.(mp4|webm|ogg|m4v)(?:[?#].*)?$/i;

  const container = document.getElementById('profiles');
  const enterButton = document.getElementById('enter');
  const players = [];
  let activeAudio = null;

  // Clones a <template> from index.html so layout/HTML stays in index.html.
  function cloneTemplate(id) {
    const template = document.getElementById(id);
    if (!template) throw new Error(`Missing <template id="${id}"> in index.html`);
    return template.content.firstElementChild.cloneNode(true);
  }

  function slot(root, name) {
    return root.querySelector(`[data-slot="${name}"]`);
  }

  function isVideo(src) {
    return VIDEO_PATTERN.test(String(src || ''));
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function showError(target, message) {
    const node = cloneTemplate('error-template');
    const text = slot(node, 'message') || node;
    text.textContent = message;
    target.append(node);
  }

  // Returns a function yielding the next item, either sequentially or shuffled without immediate repeats.
  function createPlaylist(list, shuffle) {
    let queue = [];
    let last = null;

    return () => {
      if (!queue.length) {
        queue = [...list];
        if (shuffle) {
          for (let i = queue.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [queue[i], queue[j]] = [queue[j], queue[i]];
          }
          if (queue.length > 1 && queue[0] === last) {
            queue.push(queue.shift());
          }
        }
      }
      last = queue.shift();
      return last;
    };
  }

  function showAvatarFallback(side, name) {
    const img = slot(side, 'avatar-img');
    const fallback = slot(side, 'avatar-fallback');
    if (img) img.hidden = true;
    if (!fallback) return;

    const initial = (name || '?').trim().charAt(0).toUpperCase() || '?';
    fallback.textContent = initial;
    fallback.setAttribute('aria-label', name ? `${name} avatar` : 'Profile avatar');
    fallback.hidden = false;
  }

  function setupAvatar(side, profile) {
    const img = slot(side, 'avatar-img');
    const list = Array.isArray(profile.pfps) && profile.pfps.length
      ? profile.pfps.filter(Boolean)
      : profile.pfp
        ? [profile.pfp]
        : [];

    if (!img || !list.length) {
      showAvatarFallback(side, profile.name);
      return;
    }

    const next = createPlaylist(list, Boolean(profile.shufflePfp));
    const intervalSeconds = Number(profile.pfpSeconds) || 0;
    let timer = null;

    img.alt = profile.name ? `${profile.name} picture` : 'Profile picture';
    img.hidden = false;

    function showNext() {
      clearTimeout(timer);
      img.src = next();
      if (list.length > 1 && intervalSeconds > 0) {
        timer = setTimeout(showNext, Math.max(1, intervalSeconds) * 1000);
      }
    }

    img.addEventListener('error', () => {
      clearTimeout(timer);
      showAvatarFallback(side, profile.name);
    });

    showNext();
  }

  function setupRotatingMedia({
    host,
    list,
    shuffle,
    seconds,
    opacity,
    imageTemplateId,
    videoTemplateId,
  }) {
    if (!host || !list.length) return;

    host.hidden = false;
    const next = createPlaylist(list, shuffle);
    const intervalMs = Math.max(1, Number(seconds) || 8) * 1000;
    let current = null;
    let timer = null;

    function showNext() {
      clearTimeout(timer);
      const src = next();
      const video = isVideo(src);
      const node = cloneTemplate(video ? videoTemplateId : imageTemplateId);
      node.src = src;

      if (opacity !== undefined) {
        node.style.opacity = String(opacity);
      }

      if (video) {
        node.loop = list.length === 1;
        if (list.length > 1) {
          node.addEventListener('ended', showNext);
        }
      } else if (list.length > 1) {
        timer = setTimeout(showNext, intervalMs);
      }

      node.addEventListener('error', () => {
        node.remove();
        if (list.length > 1) {
          timer = setTimeout(showNext, intervalMs);
        } else {
          host.hidden = true;
        }
      });

      if (current && current.isConnected) {
        current.replaceWith(node);
      } else {
        host.append(node);
      }
      current = node;
    }

    showNext();
  }

  function setupMusic(side, profile) {
    const list = Array.isArray(profile.songs)
      ? profile.songs.filter(Boolean)
      : [];
    if (!list.length) return;

    const next = createPlaylist(list, Boolean(profile.shuffleSongs));
    const audio = new Audio(next());
    audio.volume = 0;
    audio.preload = 'auto';
    audio.loop = list.length === 1;

    if (list.length > 1) {
      audio.addEventListener('ended', () => {
        audio.src = next();
        if (activeAudio === audio && enterButton.hidden) {
          audio.play().catch(() => {});
        }
      });
    }

    const maxVolume = clamp(Number(profile.volume ?? 0.6), 0, 1);
    players.push({ audio, side, max: maxVolume });

    const activate = () => {
      activeAudio = audio;
      if (enterButton.hidden) {
        audio.play().catch(() => {});
      }
    };

    const deactivate = () => {
      if (activeAudio === audio) {
        activeAudio = null;
      }
    };

    side.addEventListener('pointerenter', activate);
    side.addEventListener('pointerleave', deactivate);
    side.addEventListener('focusin', activate);
    side.addEventListener('focusout', (event) => {
      if (!side.contains(event.relatedTarget)) {
        deactivate();
      }
    });

    if (side.matches(':hover')) {
      activate();
    }
  }

  async function fetchJson(path) {
    const response = await fetch(path, { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} loading ${path}`);
    }
    return response.json();
  }

  function fillText(root, slotName, value) {
    const node = slot(root, slotName);
    if (!node || !value) return;
    node.textContent = value;
    node.hidden = false;
  }

  async function fillProfile(side, profilePath) {
    const profile = await fetchJson(profilePath);
    const colors = profile.colors || {};

    side.style.setProperty('--glow', colors.accent || '#9d7bff');
    side.style.setProperty('--text', colors.text || '#f2efff');
    side.style.setProperty('--card', colors.card || 'rgba(255, 255, 255, 0.05)');
    if (Array.isArray(colors.gradient) && colors.gradient.length) {
      side.style.setProperty(
        '--fill',
        `linear-gradient(${colors.angle ?? 150}deg, ${colors.gradient.join(', ')})`
      );
    }

    setupAvatar(side, profile);
    fillText(side, 'name', profile.name);
    fillText(side, 'title', profile.title);
    fillText(side, 'location', profile.location ? `📍 ${profile.location}` : '');

    // Badges
    const badgesEl = slot(side, 'badges');
    const badgesList = Array.isArray(profile.badges) ? profile.badges : [];
    if (badgesEl && badgesList.length) {
      badgesList.forEach((b) => {
        const badge = cloneTemplate('badge-template');
        const iconEl = slot(badge, 'badge-icon') || badge;
        iconEl.textContent = b.icon || '';
        if (b.label) {
          badge.title = b.label;
          badge.setAttribute('aria-label', b.label);
        }
        badgesEl.append(badge);
      });
      badgesEl.hidden = false;
    }

    // Bio lines
    const bioEl = slot(side, 'bio');
    const bioLines = Array.isArray(profile.bio)
      ? profile.bio
      : profile.bio
        ? [String(profile.bio)]
        : [];
    if (bioEl && bioLines.length) {
      bioLines.forEach((line) => {
        const row = cloneTemplate('bio-line-template');
        const lineEl = slot(row, 'bio-line') || row;
        lineEl.textContent = line;
        bioEl.append(row);
      });
      bioEl.hidden = false;
    }

    // Links
    const linksEl = slot(side, 'links');
    const linksList = Array.isArray(profile.links) ? profile.links : [];
    if (linksEl && linksList.length) {
      linksList.forEach((link) => {
        if (!link || !link.url) return;
        const item = cloneTemplate('link-template');
        const a = item.matches('a') ? item : (slot(item, 'link') || item.querySelector('a'));
        if (!a) return;
        a.href = link.url;
        a.textContent = link.title || link.url;
        linksEl.append(item);
      });
      linksEl.hidden = false;
    }

    // Banner (optional header media on the card)
    const banners = Array.isArray(profile.banners) && profile.banners.length
      ? profile.banners.filter(Boolean)
      : profile.banner
        ? [profile.banner]
        : [];
    setupRotatingMedia({
      host: slot(side, 'banner'),
      list: banners,
      shuffle: Boolean(profile.shuffleBanners),
      seconds: profile.bannerSeconds,
      imageTemplateId: 'banner-image-template',
      videoTemplateId: 'banner-video-template',
    });

    // Background (full-side media behind the card)
    const backgrounds = Array.isArray(profile.backgrounds)
      ? profile.backgrounds.filter(Boolean)
      : [];
    setupRotatingMedia({
      host: slot(side, 'background'),
      list: backgrounds,
      shuffle: Boolean(profile.shuffleBackgrounds),
      seconds: profile.backgroundSeconds,
      opacity: clamp(Number(profile.backgroundOpacity ?? 0.45), 0, 1),
      imageTemplateId: 'bg-image-template',
      videoTemplateId: 'bg-video-template',
    });

    setupMusic(side, profile);
  }

  function probeAutoplay() {
    if (!players.length) return;
    const probe = players[0].audio;
    probe.play()
      .then(() => {
        if (probe !== activeAudio) probe.pause();
      })
      .catch((err) => {
        if (err && err.name === 'NotAllowedError') {
          enterButton.hidden = false;
        }
      });
  }

  function startAudioFadeLoop() {
    const step = 0.03;
    setInterval(() => {
      players.forEach(({ audio, max }) => {
        const target = audio === activeAudio ? max : 0;
        if (Math.abs(target - audio.volume) <= step) {
          audio.volume = target;
        } else {
          audio.volume += Math.sign(target - audio.volume) * step;
        }
        if (audio.volume === 0 && audio !== activeAudio && !audio.paused) {
          audio.pause();
        }
      });
    }, 50);
  }

  // Animates the wavy edge between the two sides (horizontal on phones).
  function startLiquidEdge() {
    const phone = window.matchMedia('(max-width: 720px)');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');

    function draw(time) {
      const side = container.querySelector('.side + .side');
      if (side) {
        const t = still.matches ? 0 : time / 1000;
        const points = [];
        for (let i = 0; i <= 60; i++) {
          const p = i / 60;
          const wave = (40
            + 8 * Math.sin(p * 9 + t * 0.8)
            + 3 * Math.sin(p * 17 - t * 1.1)).toFixed(1);
          const along = (p * 100).toFixed(2);
          points.push(phone.matches ? `${along}% ${wave}px` : `${wave}px ${along}%`);
        }
        const end = phone.matches ? '100% 100%, 0 100%' : '100% 100%, 100% 0';
        side.style.clipPath = `polygon(${points.join(',')}, ${end})`;
      }
      requestAnimationFrame(draw);
    }

    requestAnimationFrame(draw);
  }

  enterButton.addEventListener('click', () => {
    enterButton.hidden = true;
    const hovered = players.find(
      (player) => player.side.matches(':hover') || player.side.matches(':focus-within')
    );
    if (hovered) {
      activeAudio = hovered.audio;
      activeAudio.play().catch(() => {});
    }
  });

  async function init() {
    let site;
    try {
      site = await fetchJson(SITE_CONFIG_PATH);
    } catch {
      showError(container, `Could not load ${SITE_CONFIG_PATH}`);
      return;
    }

    if (site.title) document.title = site.title;
    if (site.enterText) enterButton.textContent = site.enterText;

    const profilePaths = Array.isArray(site.profiles)
      ? site.profiles.filter(Boolean)
      : [];

    if (!profilePaths.length) {
      showError(container, 'No profiles listed in data/site.json');
      return;
    }

    const sections = profilePaths.map((path) => {
      const side = cloneTemplate('profile-template');
      side.dataset.file = path;
      container.append(side);
      return side;
    });

    await Promise.all(
      sections.map((side) =>
        fillProfile(side, side.dataset.file).catch(() => {
          showError(side, `Could not load ${side.dataset.file}`);
        })
      )
    );

    startAudioFadeLoop();
    probeAutoplay();
  }

  startLiquidEdge();
  init();
})();
