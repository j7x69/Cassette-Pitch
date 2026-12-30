# Chrome Web Store Listing & Review Submission Guide (v2.1.0)

Ready-to-paste copy for the Chrome Web Store Developer Dashboard.

## Store Listing

**Name (from `manifest.json`):**  
`Cassette Pitch — Pitch & Speed for YouTube` *(42 / 75 characters)*

**Short Description (<= 132 chars):**  
`Cassette-style pitch shifting for YouTube with fine speed control, semitone readout, shortcut, and built-in speed menu toggle.` *(126 / 132 characters)*

**Detailed Description:**
```text
Cassette Pitch disables HTML5 audio pitch correction (preservesPitch = false) on YouTube and YouTube Music so changing playback speed naturally shifts audio pitch — just like speeding up or slowing down a cassette tape or vinyl record.

Slow a track down to 0.80× for a deeper, slowed vibe, or speed it up to 1.25×–1.50× for an energetic nightcore feel — smoothly and without audio stutter.

WHAT'S NEW IN v2.1
• Advanced Transpose Mode (Per-Tab DSP) — Flip on Advanced mode in Options to replace the speed card with independent per-tab Transpose (−12 st to +12 st), 1 Hz Pitch fine tuning (415–466 Hz with one-click 440 Hz ↔ 432 Hz toggle), and Speed (25%–300%) + Tap Tempo BPM pill, powered by a lazy local Stereo WSOLA AudioWorklet.
• YouTube Music Speed Bar & Track-Skip Persistence — Adds a native-style speed pill & frosted popover beside the 3-dot player menu on music.youtube.com, and keeps your playback speed locked across track skips and playlists.
• Strict Mode Isolation & Click-Free Audio — Standard Cassette mode (global) and Advanced Transpose mode (per-tab) are completely isolated with zero idle overhead when turned off.

KEY FEATURES
• Built right into YouTube's Playback speed menu — Toggle "Cassette Pitch" directly inside YouTube Settings → Playback speed (works with both YouTube's Variable Speed slider panel and classic speed list).
• Fine speed & semitone readout — Smooth 0.25× to 3.00× slider (0.05× steps), −0.05 / Reset 1× / +0.05 fine nudges, 6 instant presets (0.5×, 0.8×, 1×, 1.25×, 1.5×, 2×), and live pitch shift in semitones.
• Two-way YouTube player sync — Speed changes stay synced between the popup and YouTube's native player controls.
• Global keyboard shortcut — Toggle anytime with Alt+Shift+P (customizable at chrome://extensions/shortcuts).
• Live toolbar badge — Shows an "ON" badge on the extension icon while Cassette Pitch (or the active tab's Transpose mode) is active.
• Smoked Liquid Glass UI — Automatic Light & Dark mode, English & Vietnamese switcher, full keyboard navigation, and reduced-transparency / reduced-motion support.
• Ultra-lightweight & private — Only ~0.18–0.22 MB overhead on YouTube tabs in Standard mode, zero background polling, zero network requests, and only the "storage" permission.

Open source & ad-free: https://github.com/j7x69/Cassette-Pitch
Support development: https://github.com/sponsors/j7x69
```

**Homepage URL:**  
`https://github.com/j7x69/Cassette-Pitch`

**Support URL:**  
`https://github.com/j7x69/Cassette-Pitch/issues`

## Privacy Practices Tab

**Single Purpose Description:**  
`Provides real-time audio pitch and playback speed control on YouTube and YouTube Music, including cassette-style pitch shifting (preservesPitch), optional per-tab transpose/Hz tuning via local Web Audio, and native-matching on-player speed controls.`

**Permission Justifications:**
- **`storage`:** `Uses chrome.storage.sync solely to save and sync the user's local preferences: Cassette Pitch state (preservesPitchEnabled), Advanced Transpose mode preference (advancedMode), on-player speed controls visibility (showMenuToggle), popup language (language), and Light/Dark theme (theme). No personal or browsing data is stored.`
- **Host permission (`*://*.youtube.com/*`):** `Required for *://*.youtube.com/* so content scripts can toggle HTML5 video.preservesPitch, run optional local Web Audio pitch transposition (pitch-worklet.js) per tab in Advanced mode, persist playback speed across track changes on YouTube Music, synchronize speed with YouTube's native player controls, and optionally display the switch in YouTube's Playback speed menu and speed pill in YouTube Music's player bar. No data leaves the browser.`

**Are you using remote code?**  
`No, I am not using remote code.`

**Data Usage Disclosures:**  
Check **none** of the 9 data collection categories; check all 3 certification checkboxes at the bottom.

**Privacy Policy URL:**  
`https://github.com/j7x69/Cassette-Pitch/blob/main/PRIVACY.md`

## Upload Assets Checklist
- **Package ZIP:** `CassettePitch-Extension.zip` (`manifest.json` at root)
- **Screenshots (`1280×800` PNG — CWS allows up to 5 screenshots):**
  - `store-assets/01-hero-liquid-glass.png` *(v2.0 Hero Liquid Glass UI)*
  - `store-assets/02-youtube-menu-sync.png` *(v2.0 Native YouTube Speed Menu & Sync)*
  - `store-assets/03-light-mode-privacy.png` *(v2.0 Light Mode & Privacy Specs)*
  - `store-assets/04-advanced-transpose-bpm.png` *(NEW v2.1 Advanced Transpose ±12 st, 415–466 Hz & Tap BPM)*
  - `store-assets/05-youtube-music-speed.png` *(NEW v2.1 YouTube Music Speed Bar & Track-Skip Persistence)*
- **Small Promo Tile (`440×280` PNG):** `store-assets/promo-small-440x280.png`
- **Marquee Promo Tile (`1400×560` PNG):** `store-assets/promo-marquee-1400x560.png`
- **Store Icon (`128×128` PNG):** `extension/icons/icon128.png`
