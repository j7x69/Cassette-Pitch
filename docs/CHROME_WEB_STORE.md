# Chrome Web Store Listing & Review Submission Guide (v2.0.0)

Ready-to-paste copy for the Chrome Web Store Developer Dashboard.

## Store Listing

**Name:**  
`PreservesPitch YT`

**Short Description (<= 132 chars):**  
`Cassette-style pitch shifting for YouTube with fine speed control, semitone readout, shortcut, and built-in speed menu toggle.`  
*(126 characters)*

**Detailed Description:**
```text
PreservesPitch YT disables HTML5 audio pitch correction (preservesPitch = false) on YouTube and YouTube Music so changing playback speed naturally shifts audio pitch — just like speeding up or slowing down a cassette tape or vinyl record.

Slow a track down to 0.80× for a deeper, slowed vibe, or speed it up to 1.25×–1.50× for an energetic nightcore feel — without any audio stutter.

KEY FEATURES
• Built right into YouTube's Playback speed menu — Toggle "Cassette Pitch" directly inside YouTube Settings → Playback speed (works with both YouTube's slider panel and classic speed list).
• Fine speed & semitone readout — Smooth 0.25× to 3.00× slider (0.05× steps), −0.05 / Reset 1× / +0.05 fine nudges, 6 instant presets (0.5×, 0.8×, 1×, 1.25×, 1.5×, 2×), and live pitch shift in semitones.
• Two-way YouTube player sync — Speed changes stay synced between the popup and YouTube's native player controls.
• Global keyboard shortcut — Toggle anytime with Alt+Shift+P (customizable at chrome://extensions/shortcuts).
• Live toolbar badge — Shows an "ON" badge on the extension icon while Cassette Effect is active.
• Smoked Liquid Glass UI — Automatic Light & Dark mode, English & Vietnamese switcher, full keyboard navigation, and reduced-transparency / reduced-motion support.
• Ultra-lightweight & private — Only ~0.18 MB overhead on YouTube tabs, zero background polling, zero network requests, and only the "storage" permission.
```

**Category:**  
`Productivity` or `Fun` (keep your existing listing category)

**Language:**  
`English`

## Privacy Practices Tab

**Single Purpose Description:**  
`Toggles HTML5 video preservesPitch on YouTube and YouTube Music so playback speed shifts audio pitch like a cassette tape, with fine playback speed controls and a toggle inside YouTube's Playback speed menu.`

**Permission Justifications:**
- **`storage`:** `Used solely to save user preferences (Cassette Effect on/off state, whether to show the toggle in YouTube's Playback speed menu, UI language, and light/dark theme preference) via chrome.storage.sync.`
- **Host permission (`*://*.youtube.com/*`):** `Required to run content scripts on YouTube and YouTube Music pages to toggle HTML5 video.preservesPitch, synchronize playbackRate between the popup and YouTube's player, and optionally insert a native-style Cassette Pitch toggle inside YouTube's Settings → Playback speed menu.`

**Are you using remote code?**  
`No, I am not using remote code.` (All JavaScript, CSS, SVG, and PNG assets are bundled locally in the ZIP.)

**Data Usage Disclosures:**  
Check **none** of the data collection categories (the extension collects zero user data).

**Privacy Policy URL:**  
`https://github.com/j7x69/PreservesPitchYT/blob/main/PRIVACY.md`

## What's New in v2.0.0 (Release Notes)
- Redesigned smoked Liquid Glass popup UI with automatic Light/Dark mode and EN/VI toggle
- Added built-in **Cassette Pitch** switch directly inside YouTube Settings → Playback speed
- Added fine `0.25× – 3.00×` speed slider, `±0.05` nudges, 6 quick presets, and live semitone pitch readout
- Added two-way sync with YouTube's native player speed and `Alt+Shift+P` keyboard shortcut + `ON` toolbar badge
- Removed unused `tabs` and `scripting` permissions (now requires only `storage`)
- Reduced popup GPU/RAM footprint and kept YouTube tab overhead under ~0.2 MB

## Upload Assets Checklist
- **Package ZIP:** `PreservesPitchYT-Extension.zip` (`manifest.json` at root)
- **Screenshots (`1280×800` PNG):**
  - `store-assets/01-hero-liquid-glass.png`
  - `store-assets/02-youtube-menu-sync.png`
  - `store-assets/03-light-mode-privacy.png`
- **Small Promo Tile (`440×280` PNG):** `store-assets/promo-small-440x280.png`
- **Marquee Promo Tile (`1400×560` PNG):** `store-assets/promo-marquee-1400x560.png`
- **Store Icon (`128×128` PNG):** `extension/icons/icon128.png`
