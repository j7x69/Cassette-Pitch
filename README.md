# Cassette Pitch — Pitch & Speed for YouTube

![Cassette Pitch Banner](store-assets/promo-marquee-1400x560.png)

**Cassette-style pitch shifting (`preservesPitch = false`) for YouTube and YouTube Music.**  
Speed up for a brighter, higher-pitched sound or slow down for a deeper, analog tape vibe — smoothly and without audio stutter.

**[Install on Chrome Web Store →](https://chromewebstore.google.com/detail/preservespitch-yt/lfkbicpjobfdknmmaggfammfnieigpji)** · **[Sponsor on GitHub ♥](https://github.com/sponsors/j7x69)**

---

## Preview

| Smoked Liquid Glass UI | Native YouTube Speed Menu | Light Mode & Privacy |
| :---: | :---: | :---: |
| ![Liquid Glass Popup](store-assets/01-hero-liquid-glass.png) | ![YouTube Menu Sync](store-assets/02-youtube-menu-sync.png) | ![Light Mode & Privacy](store-assets/03-light-mode-privacy.png) |

---

## Features (v2.0.0)

- **Native YouTube Playback speed toggle** — Flip **Cassette Pitch** directly inside YouTube's gear **Settings → Playback speed** menu (supports both YouTube's Variable Speed slider panel and classic radio list). Can be turned off anytime in Options.
- **Two-way YouTube player sync** — Speed changes in the popup update YouTube's native player UI, while a lightweight `MAIN`-world guard ensures YouTube never resets `preservesPitch` back to `true` when you drag sliders or click native presets (`1.0`, `1.25`, `1.5`, `2.0`, `3.0`).
- **Fine speed & semitone readout** — Smooth `0.25× – 3.00×` range slider (`0.05×` steps), `−0.05` / `Reset 1×` / `+0.05` nudges, 6 quick presets (`0.5×`, `0.8×`, `1×`, `1.25×`, `1.5×`, `2×`), and live pitch shift calculation in semitones (`12 × log2(rate)`).
- **Global keyboard shortcut & badge** — Toggle anywhere with `Alt+Shift+P` (customizable at `chrome://extensions/shortcuts`) with a live **`ON`** toolbar badge.
- **Smoked Liquid Glass UI** — Monochrome translucent chrome with local Chromium SVG refraction, automatic **Light / Dark** theme, **English / Vietnamese** switcher, full keyboard focus accessibility, and `prefers-reduced-transparency` / `prefers-reduced-motion` fallbacks.
- **Minimal permission & ultra-low memory** — Requests **only `storage`** (no `tabs`, no `scripting`, no network requests, no analytics). Uses ~0.18 MB on YouTube tabs; service worker sleeps to 0 MB when idle.

---

## How `preservesPitch` Works

HTML5 `<video>` elements expose a boolean `preservesPitch` property:

- **`true` (YouTube default):** Browser time-stretches audio so vocal/music pitch stays locked regardless of `playbackRate`.
- **`false` (Cassette Pitch):** Pitch scales naturally with playback speed — faster playback raises pitch, slower playback lowers pitch, just like analog tape or vinyl.

---

## Repository Structure

```text
Cassette-Pitch/
├── .github/
│   └── FUNDING.yml               # GitHub Sponsors config
├── extension/                    # Unpacked Manifest V3 source (Load unpacked here)
│   ├── manifest.json             # MV3 config (permissions: ["storage"] only)
│   ├── background.js             # Defaults, ON badge sync & Alt+Shift+P shortcut
│   ├── content-main.js           # MAIN-world pitch guard & YouTube native speed sync
│   ├── content.js                # Isolated bridge & YouTube Playback speed menu toggle
│   ├── player-menu.css           # Native-matching styling for injected YouTube row
│   ├── popup.html / popup.css / popup.js
│   ├── tokens.css                # Light/Dark monochrome glass tokens & a11y fallbacks
│   ├── refraction.js             # Local Chromium-only SVG bezel refraction
│   ├── i18n.js                   # EN / VI strings & semitone formatter
│   └── icons/                    # Supersampled icons (16, 32, 48, 128)
├── scripts/
│   ├── generate-icons.ps1        # Regenerates icons into extension/icons/
│   └── build-zip.ps1             # Builds clean Chrome Web Store ZIP
├── store-assets/                 # Chrome Web Store screenshots (1280x800) & promo tiles
├── docs/
│   └── CHROME_WEB_STORE.md       # Ready-to-paste CWS listing & review justifications
├── CassettePitch-Extension.zip
├── PRIVACY.md
└── README.md
```

---

## Local Development & Packaging

1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select the `extension/` folder.
3. To regenerate icons or rebuild the Chrome Web Store archive on Windows:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\generate-icons.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\build-zip.ps1
```

---

## Quick Console Snippet (Without Installing the Extension)

If you want to test the effect once on a single YouTube video:

1. Open a YouTube video, press `F12`, and switch to **Console** (type `allow pasting` first if Chrome blocks pasting).
2. Paste and press `Enter`:

```javascript
const video = document.querySelector('video');
if (video) {
  video.preservesPitch = false;
  video.mozPreservesPitch = false;
  video.webkitPreservesPitch = false;
  console.log('Disabled preservesPitch successfully!');
}
```

---

## Support

Cassette Pitch is free, open-source, and ad-free. If it makes your music sessions better, you can support ongoing development via **[GitHub Sponsors](https://github.com/sponsors/j7x69)**.

## Privacy

Cassette Pitch runs 100% locally and collects zero user data. Read the full [Privacy Policy](PRIVACY.md).

## License

Released under the [MIT License](LICENSE).

<p align="center">
  <img src="https://count.getloli.com/@j7x69.Cassette-Pitch?theme=booru-lewd" alt="Visitor Counter" />
</p>
