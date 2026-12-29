# Chrome Web Store Listing & Review Submission Guide (v2.0.0)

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

KEY FEATURES
• Built right into YouTube's Playback speed menu — Toggle "Cassette Pitch" directly inside YouTube Settings → Playback speed (works with both YouTube's Variable Speed slider panel and classic speed list).
• Fine speed & semitone readout — Smooth 0.25× to 3.00× slider (0.05× steps), −0.05 / Reset 1× / +0.05 fine nudges, 6 instant presets (0.5×, 0.8×, 1×, 1.25×, 1.5×, 2×), and live pitch shift in semitones.
• Two-way YouTube player sync — Speed changes stay synced between the popup and YouTube's native player controls.
• Global keyboard shortcut — Toggle anytime with Alt+Shift+P (customizable at chrome://extensions/shortcuts).
• Live toolbar badge — Shows an "ON" badge on the extension icon while Cassette Pitch is active.
• Smoked Liquid Glass UI — Automatic Light & Dark mode, English & Vietnamese switcher, full keyboard navigation, and reduced-transparency / reduced-motion support.
• Ultra-lightweight & private — Only ~0.18 MB overhead on YouTube tabs, zero background polling, zero network requests, and only the "storage" permission.

Open source & ad-free: https://github.com/j7x69/Cassette-Pitch
Support development: https://github.com/sponsors/j7x69
```

**Homepage URL:**  
`https://github.com/j7x69/Cassette-Pitch`

**Support URL:**  
`https://github.com/j7x69/Cassette-Pitch/issues`

## Privacy Practices Tab

**Single Purpose Description:**  
`Toggles HTML5 video preservesPitch on YouTube and YouTube Music so playback speed shifts audio pitch like a cassette tape, with fine speed controls and a built-in switch inside YouTube's Playback speed menu.`

**Permission Justifications:**
- **`storage`:** `Uses chrome.storage.sync solely to save and sync the user's local preferences: Cassette Pitch state (preservesPitchEnabled), YouTube speed menu toggle visibility (showMenuToggle), popup language (language), and Light/Dark theme (theme). No personal or browsing data is stored.`
- **Host permission (`*://*.youtube.com/*`):** `Required for *://*.youtube.com/* so content scripts can toggle HTML5 video.preservesPitch, synchronize playback speed between the popup and YouTube's native player controls, and optionally display the Cassette Pitch switch inside YouTube's Settings -> Playback speed menu. No data leaves the browser.`

**Are you using remote code?**  
`No, I am not using remote code.`

**Data Usage Disclosures:**  
Check **none** of the 9 data collection categories; check all 3 certification checkboxes at the bottom.

**Privacy Policy URL:**  
`https://github.com/j7x69/Cassette-Pitch/blob/main/PRIVACY.md`

## Upload Assets Checklist
- **Package ZIP:** `CassettePitch-Extension.zip` (`manifest.json` at root)
- **Screenshots (`1280×800` PNG):**
  - `store-assets/01-hero-liquid-glass.png`
  - `store-assets/02-youtube-menu-sync.png`
  - `store-assets/03-light-mode-privacy.png`
- **Small Promo Tile (`440×280` PNG):** `store-assets/promo-small-440x280.png`
- **Marquee Promo Tile (`1400×560` PNG):** `store-assets/promo-marquee-1400x560.png`
- **Store Icon (`128×128` PNG):** `extension/icons/icon128.png`
