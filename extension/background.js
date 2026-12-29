// background.js — MV3 service worker
// Keeps defaults, toolbar badge, and keyboard shortcuts in sync via chrome.storage.sync.

'use strict';

const DEFAULTS = {
  preservesPitchEnabled: false,
  showMenuToggle: true,
  language: 'auto', // 'auto' | 'vi' | 'en'
  theme: 'auto',    // 'auto' | 'light' | 'dark'
};

const BADGE_COLOR = '#C9302C';

function updateBadge(enabled) {
  chrome.action.setBadgeText({ text: enabled ? 'ON' : '' }).catch(() => {});
  if (enabled) {
    chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR }).catch(() => {});
    if (chrome.action.setBadgeTextColor) {
      chrome.action.setBadgeTextColor({ color: '#FFFFFF' }).catch(() => {});
    }
  }
}

function hydrateBadge() {
  chrome.storage.sync.get(['preservesPitchEnabled'], (res) => {
    updateBadge(Boolean(res.preservesPitchEnabled));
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
    updateBadge(Boolean(existing.preservesPitchEnabled ?? DEFAULTS.preservesPitchEnabled));
  });
});

chrome.runtime.onStartup.addListener(hydrateBadge);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes.preservesPitchEnabled) {
    updateBadge(Boolean(changes.preservesPitchEnabled.newValue));
  }
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== 'toggle-cassette') return;
  chrome.storage.sync.get(['preservesPitchEnabled'], (res) => {
    const next = !Boolean(res.preservesPitchEnabled);
    chrome.storage.sync.set({ preservesPitchEnabled: next });
  });
});
