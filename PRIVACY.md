# Privacy Policy for Cassette Pitch — Pitch & Speed for YouTube

**Effective Date:** December 30, 2026  
**Applies to:** Cassette Pitch — Pitch & Speed for YouTube Chrome Extension (v2.0.0 and later, formerly PreservesPitch YT)

Cassette Pitch ("the Extension") is designed to operate completely locally in your browser. Your privacy is respected by default.

## 1. Data Collection and Sharing
The Extension does **not** collect, store on external servers, transmit, sell, or share any personal data, browsing history, YouTube watch history, analytics, telemetry, or crash reports.

- **Zero external network requests:** All scripts, stylesheets, icons, and visual effects are bundled locally inside the extension package. No remote code or third-party CDN assets are loaded.
- **Zero tracking:** No cookies, user identifiers, or analytics SDKs are used.

## 2. Permissions and How They Are Used
Cassette Pitch requests only the minimum permissions required to perform its single purpose:

- **`storage` (`chrome.storage.sync`)**  
  Used strictly to save your local extension preferences:
  - `preservesPitchEnabled` — whether Standard Cassette Pitch (`preservesPitch = false`) is toggled ON or OFF
  - `advancedMode` — whether Advanced Transpose mode (per-tab ±12 st, 415–466 Hz tuning & Tap BPM) is enabled in Options
  - `showMenuToggle` — whether to display on-player controls (YouTube Speed menu switch & YouTube Music player-bar speed button)
  - `language` — preferred popup language (`auto`, `en`, or `vi`)
  - `theme` — preferred appearance (`auto`, `light`, or `dark`)  
  Per-tab Transpose & fine-tuning offsets live only in page memory and are cleared when the tab closes. Synced settings are managed by Chrome's built-in sync storage for your own browser profile and are never accessible to the developer or any third party.

- **Host access (`*://*.youtube.com/*`)**  
  Used solely on YouTube and YouTube Music pages to:
  - Toggle HTML5 `<video>.preservesPitch` (`false` in Standard Cassette mode, `true` in Advanced mode)
  - Optionally run local in-browser Web Audio (`pitch-worklet.js` AudioWorklet) for real-time pitch shifting in Advanced mode — audio never leaves your device
  - Read, persist across track skips on YouTube Music, and synchronize playback speed on the active video
  - Optionally render the **Cassette Pitch** switch inside YouTube's Settings → Playback speed menu and the speed pill/popover beside the 3-dot menu in YouTube Music's player bar

## 3. Compliance with Chrome Web Store User Data Policy
The Extension does not handle or transfer any personal or sensitive user data. All preference data remains strictly within your browser's local/synced `chrome.storage` area and is used exclusively to provide the user-facing functionality of Cassette Pitch.

## 4. Changes to This Policy
If this policy is updated in a future release, the revised version and effective date will be published in this repository.

## 5. Contact
If you have any questions or privacy concerns, please open an issue on GitHub:  
https://github.com/j7x69/Cassette-Pitch/issues
