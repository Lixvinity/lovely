# lovely

Live site: https://lixvinity.github.io/lovely/

A static, JSON-driven split-screen profile page built for GitHub Pages. You only need to edit the JSON files (and drop media into `media/`) to update content or add more profiles.

## Structure

```text
.
├── index.html                    # Entry page shell
├── .nojekyll                     # Disables Jekyll processing on GitHub Pages
├── css/
│   └── styles.css                # Layout, theme variables, and responsive styles
├── js/
│   └── app.js                    # Loads JSON configs and renders profiles
├── data/
│   ├── site.json                 # Site title, enter overlay text, profile list
│   └── profiles/
│       ├── profile1.json
│       └── profile2.json
└── media/
    ├── profile1/
    │   ├── backgrounds/
    │   │   └── bg1.mp4
    │   ├── music/
    │   │   └── song1.mp3
    │   └── pfp/
    │       └── pfp1.png
    └── profile2/
        ├── backgrounds/
        │   └── bg2.mp4
        ├── music/
        │   └── song2.mp3
        └── pfp/
            └── pfp2.png
```

## Editing content

### Add or remove profiles

Edit `data/site.json`:

```json
{
  "title": "two of us",
  "enterText": "click to enter",
  "profiles": [
    "data/profiles/profile1.json",
    "data/profiles/profile2.json"
  ]
}
```

To add a third profile, create `data/profiles/profile3.json`, drop its files into `media/profile3/`, and add `"data/profiles/profile3.json"` to `profiles`.

### Profile JSON fields

| Field | Type | Description |
| --- | --- | --- |
| `name` | string | Display name |
| `title` | string | Short subtitle under the name |
| `bio` | string or string[] | Bio text (array entries are separated by line breaks) |
| `location` | string | Optional location shown at the bottom |
| `pfp` | string | Relative path to avatar image (falls back to initial letter if blank/missing) |
| `pfps` | string[] | Optional list of avatar images (used with `shufflePfp` and `pfpSeconds`) |
| `shufflePfp` | boolean | Shuffle PFP selection |
| `pfpSeconds` | number | `0` picks once per load; `>= 1` rotates every N seconds |
| `banner` | string | Optional relative path to a card banner image or video (`.mp4`, `.webm`, `.ogg`, `.m4v`) |
| `banners` | string[] | Optional list of card banners (used with `shuffleBanners` and `bannerSeconds`) |
| `shuffleBanners` | boolean | Shuffle card banner rotation |
| `bannerSeconds` | number | Seconds per image banner when multiple are listed |
| `colors` | object | `{ accent, text, gradient: [...], angle, card }` |
| `backgrounds` | string[] | Relative paths to background images or videos (`.mp4`, `.webm`, `.ogg`, `.m4v`) |
| `shuffleBackgrounds` | boolean | Shuffle background rotation |
| `backgroundSeconds` | number | Seconds per image background when multiple are listed |
| `backgroundOpacity` | number | Opacity from `0` to `1` |
| `songs` | string[] | Relative paths to audio tracks |
| `shuffleSongs` | boolean | Shuffle song queue |
| `volume` | number | Max audio volume from `0` to `1` |
| `badges` | array | `{ icon, label }` items |
| `links` | array | `{ title, url }` buttons |

All paths must be relative (no leading `/`) and match exact filename casing, because GitHub Pages is case-sensitive.

## Local preview

Because browsers block `fetch()` for local `file://` URLs, preview with a simple HTTP server:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Deploying to GitHub Pages

1. Push this repository to GitHub.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**, pick your main branch and `/ (root)`, and click **Save**.
4. Your site will be live at `https://<username>.github.io/<repo>/`.

> Tip: `media/profile1/backgrounds/bg1.mp4` is ~21.4 MB. GitHub allows files up to 100 MB (warning at 50 MB), so it works as-is, though compressing it later will make the page load faster.
