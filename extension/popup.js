// popup.js — Controls Cassette Effect, live YouTube speed/pitch sync,
// menu toggle option, keyboard shortcut display, theme, and VI/EN localization.

(function () {
  'use strict';

  const { DICT, resolveLang, formatSemitones } = window.PPYT_I18N;
  const MIN_RATE = 0.25;
  const MAX_RATE = 3.0;
  const THEME_ORDER = ['auto', 'light', 'dark'];
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const els = {
    body: document.body,
    deckVisual: document.getElementById('deckVisual'),
    appTitle: document.getElementById('appTitle'),
    statusDot: document.getElementById('statusDot'),
    statusText: document.getElementById('statusText'),
    langBtn: document.getElementById('langBtn'),
    themeBtn: document.getElementById('themeBtn'),
    themeIcon: document.getElementById('themeIcon'),
    cassetteTitle: document.getElementById('cassetteTitle'),
    cassetteStatus: document.getElementById('cassetteStatus'),
    cassetteToggle: document.getElementById('cassetteToggle'),
    speedValue: document.getElementById('speedValue'),
    speedLabel: document.getElementById('speedLabel'),
    pitchValue: document.getElementById('pitchValue'),
    pitchLabel: document.getElementById('pitchLabel'),
    sectionSpeedTitle: document.getElementById('sectionSpeedTitle'),
    speedCard: document.getElementById('speedCard'),
    speedSlider: document.getElementById('speedSlider'),
    nudgeDown: document.getElementById('nudgeDown'),
    resetSpeed: document.getElementById('resetSpeed'),
    nudgeUp: document.getElementById('nudgeUp'),
    presetGroup: document.getElementById('presetGroup'),
    presetBtns: Array.from(document.querySelectorAll('#presetGroup button')),
    videoHint: document.getElementById('videoHint'),
    sectionOptionsTitle: document.getElementById('sectionOptionsTitle'),
    menuToggleTitle: document.getElementById('menuToggleTitle'),
    menuToggleDesc: document.getElementById('menuToggleDesc'),
    menuToggle: document.getElementById('menuToggle'),
    shortcutBtn: document.getElementById('shortcutBtn'),
    shortcutTitle: document.getElementById('shortcutTitle'),
    shortcutDesc: document.getElementById('shortcutDesc'),
    shortcutKey: document.getElementById('shortcutKey'),
    footerLocal: document.getElementById('footerLocal'),
    footerSponsorLink: document.getElementById('footerSponsor'),
    footerSponsor: document.querySelector('#footerSponsor span'),
    footerGithub: document.querySelector('#footerGithub span'),
  };

  const state = {
    enabled: false,
    showMenuToggle: true,
    langPref: 'auto',
    themePref: 'auto',
    hasYouTubeTab: false,
    hasVideo: false,
    isYouTubeMusic: false,
    paused: true,
    playbackRate: 1.0,
    activeTabId: null,
  };

  let isDraggingSlider = false;
  let speedSendInFlight = false;
  let pendingSpeedRate = null;
  let speedSeq = 0;
  let suppressEchoUntil = 0;

  function clampRate(rate) {
    const num = Number(rate);
    if (!Number.isFinite(num)) return 1.0;
    return Math.min(MAX_RATE, Math.max(MIN_RATE, Math.round(num * 100) / 100));
  }

  function formatRate(rate) {
    return `${(Math.round(rate * 100) / 100).toFixed(2)}×`;
  }

  function getStrings() {
    const lang = resolveLang(state.langPref);
    return { lang, t: DICT[lang] || DICT.en };
  }

  function drawThemeIcon(themePref) {
    const svg = els.themeIcon;
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    if (themePref === 'light') {
      const sun = document.createElementNS(SVG_NS, 'circle');
      sun.setAttribute('cx', '10');
      sun.setAttribute('cy', '10');
      sun.setAttribute('r', '3.5');
      sun.setAttribute('stroke', 'currentColor');
      sun.setAttribute('stroke-width', '1.5');
      const rays = document.createElementNS(SVG_NS, 'path');
      rays.setAttribute(
        'd',
        'M10 2.5v1.8M10 15.7v1.8M2.5 10h1.8M15.7 10h1.8M4.7 4.7l1.3 1.3M14 14l1.3 1.3M15.3 4.7L14 6M6 14l-1.3 1.3'
      );
      rays.setAttribute('stroke', 'currentColor');
      rays.setAttribute('stroke-width', '1.4');
      rays.setAttribute('stroke-linecap', 'round');
      svg.append(sun, rays);
    } else if (themePref === 'dark') {
      const moon = document.createElementNS(SVG_NS, 'path');
      moon.setAttribute(
        'd',
        'M15.2 12.1A5.6 5.6 0 0 1 7.9 4.8a5.6 5.6 0 1 0 7.3 7.3Z'
      );
      moon.setAttribute('stroke', 'currentColor');
      moon.setAttribute('stroke-width', '1.5');
      moon.setAttribute('stroke-linejoin', 'round');
      svg.append(moon);
    } else {
      const outer = document.createElementNS(SVG_NS, 'circle');
      outer.setAttribute('cx', '10');
      outer.setAttribute('cy', '10');
      outer.setAttribute('r', '6.2');
      outer.setAttribute('stroke', 'currentColor');
      outer.setAttribute('stroke-width', '1.5');
      const half = document.createElementNS(SVG_NS, 'path');
      half.setAttribute('d', 'M10 3.8a6.2 6.2 0 0 1 0 12.4Z');
      half.setAttribute('fill', 'currentColor');
      svg.append(outer, half);
    }
  }

  function applyTheme() {
    if (state.themePref === 'light' || state.themePref === 'dark') {
      document.documentElement.setAttribute('data-theme', state.themePref);
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    drawThemeIcon(state.themePref);
  }

  function render() {
    const { lang, t } = getStrings();
    document.documentElement.lang = lang;

    applyTheme();
    els.body.classList.toggle('is-enabled', state.enabled);
    els.body.classList.toggle('is-playing', state.hasVideo && !state.paused);

    // Reel speed tracks actual video playback rate (scoped to deckVisual to avoid full-page style recalc)
    const reelDur = Math.max(0.7, Math.min(5.2, 2.2 / Math.max(0.25, state.playbackRate)));
    if (els.deckVisual) {
      els.deckVisual.style.setProperty('--reel-dur', `${reelDur.toFixed(2)}s`);
    }

    // Copy & ARIA
    els.appTitle.textContent = t.appName;
    els.langBtn.textContent = lang.toUpperCase();
    els.langBtn.title = t.langSwitchTitle;
    els.langBtn.setAttribute('aria-label', t.langSwitchTitle);
    els.themeBtn.title = t.themeTitles[state.themePref] || t.themeTitles.auto;
    els.themeBtn.setAttribute('aria-label', els.themeBtn.title);

    // Status line
    if (state.hasVideo) {
      els.statusDot.classList.add('live');
      els.statusText.textContent = state.isYouTubeMusic ? t.statusMusic : t.statusConnected;
    } else if (state.hasYouTubeTab) {
      els.statusDot.classList.remove('live');
      els.statusText.textContent = t.statusNoVideo;
    } else {
      els.statusDot.classList.remove('live');
      els.statusText.textContent = t.statusNoTab;
    }

    // Cassette switch
    els.cassetteTitle.textContent = t.cassetteTitle;
    els.cassetteStatus.textContent = state.enabled ? t.cassetteOn : t.cassetteOff;
    els.cassetteToggle.checked = state.enabled;
    els.cassetteToggle.setAttribute('aria-checked', String(state.enabled));
    els.cassetteToggle.setAttribute('aria-label', t.cassetteAria);

    // Readout
    els.speedValue.textContent = formatRate(state.playbackRate);
    els.speedLabel.textContent = t.speedLabel;

    const pitch = formatSemitones(state.playbackRate, state.enabled, t);
    els.pitchValue.textContent = pitch.value;
    els.pitchValue.classList.toggle('muted', pitch.muted);
    els.pitchValue.classList.toggle('accent', !pitch.muted && Math.abs(state.playbackRate - 1) > 0.005);
    els.pitchLabel.textContent = t.pitchLabel;

    // Speed controls
    els.sectionSpeedTitle.textContent = t.sectionSpeed;
    if (!isDraggingSlider) {
      els.speedSlider.value = String(state.playbackRate);
    }
    els.speedSlider.setAttribute('aria-label', t.sliderAria);
    const pct = ((state.playbackRate - MIN_RATE) / (MAX_RATE - MIN_RATE)) * 100;
    els.speedSlider.style.setProperty('--pct', `${pct.toFixed(2)}%`);

    els.nudgeDown.setAttribute('aria-label', t.nudgeDownAria);
    els.nudgeUp.setAttribute('aria-label', t.nudgeUpAria);
    els.resetSpeed.textContent = t.resetSpeed;
    els.presetGroup.setAttribute('aria-label', t.presetGroupAria);

    els.presetBtns.forEach((btn) => {
      const btnRate = Number(btn.dataset.rate);
      const isActive = Math.abs(state.playbackRate - btnRate) < 0.005;
      btn.setAttribute('aria-pressed', String(isActive));
    });

    const speedEnabled = state.hasVideo && state.activeTabId !== null;
    els.speedCard.classList.toggle('is-disabled', !speedEnabled);
    els.videoHint.hidden = speedEnabled;
    els.videoHint.textContent = t.noVideoHint;

    // Options list
    els.sectionOptionsTitle.textContent = t.sectionOptions;
    els.menuToggleTitle.textContent = t.menuToggleTitle;
    els.menuToggleDesc.textContent = t.menuToggleDesc;
    els.menuToggle.checked = state.showMenuToggle;
    els.menuToggle.setAttribute('aria-checked', String(state.showMenuToggle));
    els.menuToggle.setAttribute('aria-label', t.menuToggleAria);

    els.shortcutTitle.textContent = t.shortcutTitle;
    els.shortcutDesc.textContent = t.shortcutDesc;
    els.shortcutBtn.setAttribute('aria-label', t.shortcutActionAria);

    // Footer
    els.footerLocal.textContent = t.footerLocal;
    if (els.footerSponsor) els.footerSponsor.textContent = t.footerSponsor;
    if (els.footerSponsorLink) els.footerSponsorLink.title = t.footerSponsorTitle;
    els.footerGithub.textContent = t.footerGithub;
  }

  function applyPlayerSnapshot(snap) {
    if (!snap) return;
    state.hasVideo = Boolean(snap.hasVideo);
    state.paused = Boolean(snap.paused);
    state.isYouTubeMusic = Boolean(snap.isYouTubeMusic);
    if (typeof snap.playbackRate === 'number' && Number.isFinite(snap.playbackRate)) {
      state.playbackRate = clampRate(snap.playbackRate);
    }
  }

  function updateSpeedUIOnly() {
    const { t } = getStrings();
    els.speedValue.textContent = formatRate(state.playbackRate);
    const pitch = formatSemitones(state.playbackRate, state.enabled, t);
    els.pitchValue.textContent = pitch.value;
    els.pitchValue.classList.toggle('muted', pitch.muted);
    els.pitchValue.classList.toggle('accent', !pitch.muted && Math.abs(state.playbackRate - 1) > 0.005);
    const pct = ((state.playbackRate - MIN_RATE) / (MAX_RATE - MIN_RATE)) * 100;
    els.speedSlider.style.setProperty('--pct', `${pct.toFixed(2)}%`);
    if (els.deckVisual) {
      const reelDur = Math.max(0.7, Math.min(5.2, 2.2 / Math.max(0.25, state.playbackRate)));
      els.deckVisual.style.setProperty('--reel-dur', `${reelDur.toFixed(2)}s`);
    }
    els.presetBtns.forEach((btn) => {
      const btnRate = Number(btn.dataset.rate);
      const isActive = Math.abs(state.playbackRate - btnRate) < 0.005;
      btn.setAttribute('aria-pressed', String(isActive));
    });
  }

  function flushPendingSpeed() {
    if (speedSendInFlight || pendingSpeedRate === null || state.activeTabId === null) return;
    const rateToSend = pendingSpeedRate;
    pendingSpeedRate = null;
    speedSendInFlight = true;
    const mySeq = ++speedSeq;

    chrome.tabs.sendMessage(
      state.activeTabId,
      { type: 'SET_SPEED', rate: rateToSend },
      (res) => {
        speedSendInFlight = false;
        if (pendingSpeedRate !== null) {
          flushPendingSpeed();
          return;
        }
        if (chrome.runtime.lastError) return;
        if (
          res &&
          res.state &&
          !isDraggingSlider &&
          mySeq === speedSeq &&
          Date.now() >= suppressEchoUntil
        ) {
          applyPlayerSnapshot(res.state);
          render();
        }
      }
    );
  }

  function sendSpeedToTab(rate, syncSliderInput) {
    const clamped = clampRate(rate);
    state.playbackRate = clamped;
    suppressEchoUntil = Date.now() + 320;
    if (syncSliderInput) {
      els.speedSlider.value = String(clamped);
    }
    updateSpeedUIOnly();
    if (state.activeTabId === null) return;

    pendingSpeedRate = clamped;
    flushPendingSpeed();
  }

  function queryActiveTab() {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs && tabs[0];
      if (!tab) {
        state.activeTabId = null;
        state.hasYouTubeTab = false;
        state.hasVideo = false;
        render();
        return;
      }

      // Without "tabs" permission, tab.url is populated only for host_permissions matches (youtube.com)
      const isYT = Boolean(tab.url && /^https?:\/\/([^/]+\.)?youtube\.com\//i.test(tab.url));
      state.activeTabId = isYT ? tab.id : null;
      state.hasYouTubeTab = isYT;

      if (!isYT) {
        state.hasVideo = false;
        render();
        return;
      }

      chrome.tabs.sendMessage(tab.id, { type: 'GET_PLAYER_STATE' }, (res) => {
        if (chrome.runtime.lastError || !res) {
          state.hasVideo = false;
          render();
          return;
        }
        applyPlayerSnapshot(res);
        render();
      });
    });
  }

  function loadConfiguredShortcut() {
    if (!chrome.commands || !chrome.commands.getAll) return;
    chrome.commands.getAll((commands) => {
      const cmd = commands && commands.find((c) => c.name === 'toggle-cassette');
      if (cmd && cmd.shortcut) {
        els.shortcutKey.textContent = cmd.shortcut;
      } else {
        els.shortcutKey.textContent = 'Alt+Shift+P';
      }
    });
  }

  // ── Event bindings ─────────────────────────────────────────────────────────

  els.cassetteToggle.addEventListener('change', () => {
    state.enabled = els.cassetteToggle.checked;
    suppressEchoUntil = Date.now() + 250;
    render();
    if (state.activeTabId !== null) {
      chrome.tabs.sendMessage(state.activeTabId, { type: 'SET_ENABLED', enabled: state.enabled }, () => {
        void chrome.runtime.lastError;
      });
    }
    chrome.storage.sync.set({ preservesPitchEnabled: state.enabled });
  });

  els.menuToggle.addEventListener('change', () => {
    state.showMenuToggle = els.menuToggle.checked;
    render();
    chrome.storage.sync.set({ showMenuToggle: state.showMenuToggle });
  });

  els.speedSlider.addEventListener('pointerdown', () => {
    isDraggingSlider = true;
  });

  ['pointerup', 'pointercancel', 'blur'].forEach((evt) => {
    els.speedSlider.addEventListener(evt, () => {
      if (!isDraggingSlider) return;
      isDraggingSlider = false;
      sendSpeedToTab(Number(els.speedSlider.value), false);
    });
  });

  els.speedSlider.addEventListener('input', () => {
    sendSpeedToTab(Number(els.speedSlider.value), false);
  });

  els.speedSlider.addEventListener('change', () => {
    isDraggingSlider = false;
    sendSpeedToTab(Number(els.speedSlider.value), true);
  });

  els.nudgeDown.addEventListener('click', () => {
    sendSpeedToTab(state.playbackRate - 0.05, true);
  });

  els.nudgeUp.addEventListener('click', () => {
    sendSpeedToTab(state.playbackRate + 0.05, true);
  });

  els.resetSpeed.addEventListener('click', () => {
    sendSpeedToTab(1.0, true);
  });

  els.presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      sendSpeedToTab(Number(btn.dataset.rate), true);
    });
  });

  els.langBtn.addEventListener('click', () => {
    const current = resolveLang(state.langPref);
    const next = current === 'vi' ? 'en' : 'vi';
    state.langPref = next;
    render();
    chrome.storage.sync.set({ language: next });
  });

  els.themeBtn.addEventListener('click', () => {
    const idx = THEME_ORDER.indexOf(state.themePref);
    const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    state.themePref = next;
    render();
    chrome.storage.sync.set({ theme: next });
  });

  els.shortcutBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
  });

  // ── External sync ──────────────────────────────────────────────────────────

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    if (changes.preservesPitchEnabled) {
      state.enabled = Boolean(changes.preservesPitchEnabled.newValue);
    }
    if (changes.showMenuToggle) {
      state.showMenuToggle = changes.showMenuToggle.newValue !== false;
    }
    if (changes.language) {
      state.langPref = changes.language.newValue || 'auto';
    }
    if (changes.theme) {
      state.themePref = changes.theme.newValue || 'auto';
    }
    render();
  });

  chrome.runtime.onMessage.addListener((msg, sender) => {
    if (
      msg &&
      msg.type === 'PLAYER_STATE_CHANGED' &&
      sender.tab &&
      sender.tab.id === state.activeTabId
    ) {
      if (isDraggingSlider || speedSendInFlight || pendingSpeedRate !== null || Date.now() < suppressEchoUntil) {
        if (msg.state && typeof msg.state.paused === 'boolean') {
          state.paused = msg.state.paused;
          els.body.classList.toggle('is-playing', state.hasVideo && !state.paused);
        }
        return;
      }
      applyPlayerSnapshot(msg.state);
      render();
    }
  });

  // ── Hydrate ────────────────────────────────────────────────────────────────

  chrome.storage.sync.get(
    ['preservesPitchEnabled', 'showMenuToggle', 'language', 'theme'],
    (res) => {
      state.enabled = Boolean(res.preservesPitchEnabled);
      state.showMenuToggle = res.showMenuToggle !== false;
      state.langPref = res.language || 'auto';
      state.themePref = res.theme || 'auto';
      render();
      queryActiveTab();
      loadConfiguredShortcut();
    }
  );
})();
