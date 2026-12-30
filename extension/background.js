// background.js — MV3 service worker
// Isolates Standard (global) vs Advanced (per-tab) badge & Alt+Shift+P shortcut behavior.

'use strict';

const DEFAULTS = {
  preservesPitchEnabled: false,
  showMenuToggle: true,
  advancedMode: false,
  language: 'auto', // 'auto' | 'vi' | 'en'
  theme: 'auto',    // 'auto' | 'light' | 'dark'
};

const BADGE_COLOR = '#C9302C';

function setBadge(enabled, tabId) {
  const text = enabled ? 'ON' : '';
  const details = tabId !== undefined ? { text, tabId } : { text };
  chrome.action.setBadgeText(details).catch(() => {});
  if (enabled) {
    const bgDetails = tabId !== undefined ? { color: BADGE_COLOR, tabId } : { color: BADGE_COLOR };
    chrome.action.setBadgeBackgroundColor(bgDetails).catch(() => {});
    if (chrome.action.setBadgeTextColor) {
      const fgDetails = tabId !== undefined ? { color: '#FFFFFF', tabId } : { color: '#FFFFFF' };
      chrome.action.setBadgeTextColor(fgDetails).catch(() => {});
    }
  }
}

function clearTabBadgeOverride(tabId) {
  // Passing text: null removes the per-tab badge override so the tab inherits the global badge.
  // Fallback syncs the global state explicitly for older Chromium builds.
  chrome.action.setBadgeText({ text: null, tabId }).catch(() => {
    chrome.storage.sync.get(['preservesPitchEnabled', 'advancedMode'], (res) => {
      const showGlobal = !Boolean(res.advancedMode) && Boolean(res.preservesPitchEnabled);
      setBadge(showGlobal, tabId);
    });
  });
}

function hydrateGlobalBadge() {
  chrome.storage.sync.get(['preservesPitchEnabled', 'advancedMode'], (res) => {
    const showGlobal = !Boolean(res.advancedMode) && Boolean(res.preservesPitchEnabled);
    setBadge(showGlobal);
  });
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get(Object.keys(DEFAULTS), (existing) => {
    const missing = {};
    for (const [key, value] of Object.entries(DEFAULTS)) {
      if (existing[key] === undefined) {
        missing[key] = value;
      }
    }
    if (Object.keys(missing).length > 0) {
      chrome.storage.sync.set(missing);
    }
    const adv = Boolean(existing.advancedMode ?? DEFAULTS.advancedMode);
    const std = Boolean(existing.preservesPitchEnabled ?? DEFAULTS.preservesPitchEnabled);
    setBadge(!adv && std);
  });
});

chrome.runtime.onStartup.addListener(hydrateGlobalBadge);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync') return;
  if (changes.preservesPitchEnabled || changes.advancedMode) {
    hydrateGlobalBadge();
  }
});

// Per-tab badge sync from YouTube tabs running Advanced Transpose mode
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg && msg.type === 'TAB_BADGE' && sender.tab && typeof sender.tab.id === 'number') {
    if (msg.clear) {
      clearTabBadgeOverride(sender.tab.id);
    } else {
      setBadge(Boolean(msg.active), sender.tab.id);
    }
  }
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== 'toggle-cassette') return;
  chrome.storage.sync.get(['preservesPitchEnabled', 'advancedMode'], (res) => {
    if (res.advancedMode) {
      // In Advanced mode, toggle ONLY the active YouTube tab's Transpose engine
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tab = tabs && tabs[0];
        if (tab && typeof tab.id === 'number') {
          chrome.tabs.sendMessage(tab.id, { type: 'TOGGLE_TRANSPOSE' }, () => {
            void chrome.runtime.lastError;
          });
        }
      });
    } else {
      // In Standard mode, toggle global Cassette Pitch
      const next = !Boolean(res.preservesPitchEnabled);
      chrome.storage.sync.set({ preservesPitchEnabled: next });
    }
  });
});
