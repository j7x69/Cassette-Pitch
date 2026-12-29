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
  - `preservesPitchEnabled` — whether Cassette Pitch (`preservesPitch = false`) is toggled ON or OFF
  - `showMenuToggle` — whether to display the Cassette Pitch switch inside YouTube's Playback speed menu
  - `language` — preferred popup language (`auto`, `en`, or `vi`)
  - `theme` — preferred appearance (`auto`, `light`, or `dark`)  
  These settings are managed by Chrome's built-in sync storage for your own browser profile and are never accessible to the developer or any third party.

- **Host access (`*://*.youtube.com/*`)**  
  Used solely on YouTube and YouTube Music pages to:
  - Toggle HTML5 `<video>.preservesPitch` (`false` when Cassette Pitch is ON, `true` when OFF)
  - Read and update playback speed on the active video when you use the popup controls, keeping YouTube's native player speed in sync
  - Optionally render the **Cassette Pitch** switch inside YouTube's Settings → Playback speed menu

## 3. Compliance with Chrome Web Store User Data Policy
The Extension does not handle or transfer any personal or sensitive user data. All preference data remains strictly within your browser's local/synced `chrome.storage` area and is used exclusively to provide the user-facing functionality of Cassette Pitch.

## 4. Changes to This Policy
If this policy is updated in a future release, the revised version and effective date will be published in this repository.

## 5. Contact
If you have any questions or privacy concerns, please open an issue on GitHub:  
https://github.com/j7x69/Cassette-Pitch/issues
