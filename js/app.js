(() => {
  const SITE_CONFIG_PATH = 'data/site.json';
  const VIDEO_PATTERN = /\.(mp4|webm|ogg|m4v)(?:[?#].*)?$/i;

  const container = document.getElementById('profiles');
  const enterButton = document.getElementById('enter');
  const players = [];
  let activeAudio = null;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null && text !== '') node.textContent = text;
    return node;
  }

  function isVideo(src) {
    return VIDEO_PATTERN.test(String(src || ''));
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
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

  function createAvatarFallback(name) {
    const initial = (name || '?').trim().charAt(0).toUpperCase() || '?';
    const fallback = el('div', 'avatar', initial);
    fallback.setAttribute('aria-label', name ? `${name} avatar` : 'Profile avatar');
    return fallback;
  }

  function createAvatar(profile) {
    const list = Array.isArray(profile.pfps) && profile.pfps.length
      ? profile.pfps.filter(Boolean)
      : profile.pfp
        ? [profile.pfp]
        : [];

    if (!list.length) {
      return createAvatarFallback(profile.name);
    }

    const next = createPlaylist(list, Boolean(profile.shufflePfp));
    const intervalSeconds = Number(profile.pfpSeconds) || 0;
    const img = el('img', 'avatar');
    img.alt = profile.name ? `${profile.name} picture` : 'Profile picture';
    let timer = null;

    function showNext() {
      clearTimeout(timer);
      const src = next();
      img.src = src;
      if (list.length > 1 && intervalSeconds > 0) {
        timer = setTimeout(showNext, Math.max(1, intervalSeconds) * 1000);
      }
    }

    img.addEventListener('error', () => {
      clearTimeout(timer);
      img.replaceWith(createAvatarFallback(profile.name));
    });

    showNext();
    return img;
  }

  function setupBanner(card, profile) {
    const list = Array.isArray(profile.banners) && profile.banners.length
      ? profile.banners.filter(Boolean)
      : profile.banner
        ? [profile.banner]
        : [];
    if (!list.length) return;

    const next = createPlaylist(list, Boolean(profile.shuffleBanners));
    const intervalMs = Math.max(1, Number(profile.bannerSeconds) || 8) * 1000;
    let current = null;
    let timer = null;

    function showNext() {
      clearTimeout(timer);
      const src = next();
      const video = isVideo(src);
      const node = el(video ? 'video' : 'img', 'banner');
      node.src = src;

      if (video) {
        node.muted = true;
        node.autoplay = true;
        node.playsInline = true;
        node.loop = list.length === 1;
        node.setAttribute('aria-hidden', 'true');
        if (list.length > 1) {
          node.addEventListener('ended', showNext);
        }
      } else {
        node.alt = '';
        if (list.length > 1) {
          timer = setTimeout(showNext, intervalMs);
        }
      }

      node.addEventListener('error', () => {
        node.remove();
        if (list.length > 1) {
          timer = setTimeout(showNext, intervalMs);
        }
      });

      if (current && current.isConnected) {
        current.replaceWith(node);
      } else {
        card.prepend(node);
      }
      current = node;
    }

    showNext();
  }

  function setupBackgrounds(side, profile) {
    const list = Array.isArray(profile.backgrounds)
      ? profile.backgrounds.filter(Boolean)
      : [];
    if (!list.length) return;

    const next = createPlaylist(list, Boolean(profile.shuffleBackgrounds));
    const opacity = clamp(Number(profile.backgroundOpacity ?? 0.45), 0, 1);
    const intervalMs = Math.max(1, Number(profile.backgroundSeconds) || 8) * 1000;
    let current = null;
    let timer = null;

    function showNext() {
      clearTimeout(timer);
      const src = next();
      const video = isVideo(src);
      const node = el(video ? 'video' : 'img', 'bg');
      node.src = src;
      node.style.opacity = String(opacity);

      if (video) {
        node.muted = true;
        node.autoplay = true;
        node.playsInline = true;
        node.loop = list.length === 1;
        node.setAttribute('aria-hidden', 'true');
        if (list.length > 1) {
          node.addEventListener('ended', showNext);
        }
      } else {
        node.alt = '';
        if (list.length > 1) {
          timer = setTimeout(showNext, intervalMs);
        }
      }

      node.addEventListener('error', () => {
        node.remove();
        if (list.length > 1) {
          timer = setTimeout(showNext, intervalMs);
        }
      });

      if (current && current.isConnected) {
        current.replaceWith(node);
      } else {
        side.prepend(node);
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

  async function renderProfile(side, profilePath) {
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

    const card = el('article', 'card');
    card.append(createAvatar(profile));
    setupBanner(card, profile);
    if (profile.name) card.append(el('h1', '', profile.name));
    if (profile.title) card.append(el('p', 'title', profile.title));

    const badgesList = Array.isArray(profile.badges) ? profile.badges : [];
    if (badgesList.length) {
      const badges = el('div', 'badges');
      badgesList.forEach((b) => {
        const badge = el('span', '', b.icon || '');
        if (b.label) badge.title = b.label;
        if (b.label) badge.setAttribute('aria-label', b.label);
        badges.append(badge);
      });
      card.append(badges);
    }

    const bioLines = Array.isArray(profile.bio)
      ? profile.bio
      : profile.bio
        ? [String(profile.bio)]
        : [];
    if (bioLines.length) {
      const bio = el('p', 'bio');
      bioLines.forEach((line, index) => {
        bio.append(line);
        if (index < bioLines.length - 1) bio.append(el('br'));
      });
      card.append(bio);
    }

    const linksList = Array.isArray(profile.links) ? profile.links : [];
    if (linksList.length) {
      const links = el('nav', 'links');
      linksList.forEach((link) => {
        if (!link || !link.url) return;
        const a = el('a', '', link.title || link.url);
        a.href = link.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        links.append(a);
      });
      card.append(links);
    }

    if (profile.location) {
      card.append(el('p', 'meta', `📍 ${profile.location}`));
    }

    side.append(card);
    setupBackgrounds(side, profile);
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
      container.append(el('p', 'bio status-error', `Could not load ${SITE_CONFIG_PATH}`));
      return;
    }

    if (site.title) document.title = site.title;
    if (site.enterText) enterButton.textContent = site.enterText;

    const profilePaths = Array.isArray(site.profiles)
      ? site.profiles.filter(Boolean)
      : [];

    if (!profilePaths.length) {
      container.append(el('p', 'bio status-error', 'No profiles listed in data/site.json'));
      return;
    }

    const sections = profilePaths.map((path) => {
      const side = el('section', 'side');
      side.dataset.file = path;
      container.append(side);
      return side;
    });

    await Promise.all(
      sections.map((side) =>
        renderProfile(side, side.dataset.file).catch(() => {
          side.append(el('p', 'bio status-error', `Could not load ${side.dataset.file}`));
        })
      )
    );

    startAudioFadeLoop();
    probeAutoplay();
  }

  startLiquidEdge();
  init();
})();
