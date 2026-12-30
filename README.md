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

| New in v2.1: Advanced Transpose & Tap BPM | New in v2.1: YouTube Music Speed Bar |
| :---: | :---: |
| ![Advanced Transpose & Tap BPM](store-assets/04-advanced-transpose-bpm.png) | ![YouTube Music Speed Control](store-assets/05-youtube-music-speed.png) |

---

## What's New in v2.1.0

- **Advanced Transpose Mode (Per-tab ±12 st, 415–466 Hz & Tap BPM)** — Opt-in **Advanced mode** switch in **Options** that replaces the popup's `Speed & pitch` card with an independent 3-row **Pitch & speed** console:
  - **Transpose (`−12 st` to `+12 st`)** in `1 st` semitone steps (click the value to reset `0 st`).
  - **Pitch fine tuning (`415 Hz – 466 Hz` in `1 Hz` steps / `−101¢` to `+99¢`)** with one-click **`440 Hz (0¢) ↔ 432 Hz (−32¢)`** concert tuning toggle.
  - **Speed (`25% – 300%`, `5%` steps) + Tap Tempo (`Tempo bpm`)** — Speed stays strictly independent of pitch (`preservesPitch = true`), while the **Tempo bpm** pill right next to `%` lets you tap to measure a track's BPM per-tab and scales live with playback speed (right-click to clear). Includes a **`↻` Reset All** header button.
  - Powered by a lazy, 100% local Stereo WSOLA `AudioWorklet` (`pitch-worklet.js`) that initializes only when active on a tab and skips Widevine DRM streams safely.
- **YouTube Music (`music.youtube.com`) speed bar & track-skip persistence** — Fixes YouTube Music resetting playback speed back to `1.0×` whenever you skip tracks or advance through a playlist, and mounts a native-matching speed pill + frosted popover right beside the **3-dot menu (`⋮`)** in the player bar.
- **Strict 3-state engine isolation (`off` | `cassette` | `transpose`) & click-free audio** — Completely isolates global Standard Cassette mode from per-tab Advanced Transpose mode so switching modes or tabs never conflicts, stays 100% idle with zero overhead when OFF, and eliminates audio clicks during live speed drags and pause/resume.

---

## Features (v2.0.0)

- **Native YouTube Playback speed toggle** — Flip **Cassette Pitch** directly inside YouTube's gear **Settings → Playback speed** menu (supports both YouTube's Variable Speed slider panel and classic radio list). Can be turned off anytime in Options.
- **Two-way YouTube player sync** — Speed changes in the popup update YouTube's native player UI, while a lightweight `MAIN`-world guard ensures YouTube never resets `preservesPitch` back to `true` when you drag sliders or click native presets (`1.0`, `1.25`, `1.5`, `2.0`, `3.0`).
- **Fine speed & semitone readout** — Smooth `0.25× – 3.00×` range slider (`0.05×` steps), `−0.05` / `Reset 1×` / `+0.05` nudges, 6 quick presets (`0.5×`, `0.8×`, `1×`, `1.25×`, `1.5×`, `2×`), and live pitch shift calculation in semitones (`12 × log2(rate)`).
- **Global keyboard shortcut & badge** — Toggle anywhere with `Alt+Shift+P` (customizable at `chrome://extensions/shortcuts`) with a live **`ON`** toolbar badge.
- **Smoked Liquid Glass UI** — Monochrome translucent chrome with local Chromium SVG refraction, automatic **Light / Dark** theme, **English / Vietnamese** switcher, full keyboard focus accessibility, and `prefers-reduced-transparency` / `prefers-reduced-motion` fallbacks.
- **Minimal permission & ultra-low memory** — Requests **only `storage`** (no `tabs`, no `scripting`, no network requests, no analytics). Uses ~0.18 MB on YouTube tabs (~0.22 MB with v2.1 bridge); service worker sleeps to 0 MB when idle.

---

## How `preservesPitch` Works

HTML5 `<video>` elements expose a boolean `preservesPitch` property:

- **`true` (YouTube default):** Browser time-stretches audio so vocal/music pitch stays locked regardless of `playbackRate`.
- **`false` (Cassette Pitch):** Pitch scales naturally with playback speed — faster playback raises pitch, slower playback lowers pitch, just like analog tape or vinyl.

*(In v2.1 **Advanced Transpose Mode**, `preservesPitch` is locked to `true` so playback speed never alters musical key, while a local Stereo WSOLA `AudioWorklet` shifts pitch independently by `±12 st` and `415–466 Hz` per tab.)*

---

## Repository Structure

```text
Cassette-Pitch/
├── .github/
│   └── FUNDING.yml               # GitHub Sponsors config
├── extension/                    # Unpacked Manifest V3 source (Load unpacked here)
│   ├── manifest.json             # MV3 config (permissions: ["storage"] only)
│   ├── background.js             # Defaults, ON badge sync & Alt+Shift+P shortcut
│   ├── content-main.js           # MAIN-world pitch guard & YouTube native speed sync (+ YTM speed persistence)
│   ├── content.js                # Isolated bridge & YouTube Playback speed menu toggle (+ lazy WSOLA DSP & YTM bar)
│   ├── pitch-worklet.js          # Local Stereo WSOLA AudioWorkletProcessor (v2.1 Advanced mode)
│   ├── player-menu.css           # Native-matching styling for injected YouTube row & YTM speed popover
│   ├── popup.html / popup.css / popup.js
│   ├── tokens.css                # Light/Dark monochrome glass tokens & a11y fallbacks
│   ├── refraction.js             # Local Chromium-only SVG bezel refraction
│   ├── i18n.js                   # EN / VI strings & semitone formatter
│   └── icons/                    # Supersampled icons (16, 32, 48, 128)
├── scripts/
│   ├── generate-icons.ps1        # Regenerates icons into extension/icons/
│   └── build-zip.ps1             # Builds clean Chrome Web Store ZIP
├── store-assets/                 # Chrome Web Store screenshots (01–05, 1280x800) & promo tiles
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
