// popup.js — Controls Cassette Effect, Advanced Transpose Mode (per-tab ±12 st & Hz tuning),
// live YouTube/YT Music speed sync, options, shortcut display, theme, and VI/EN localization.

(function () {
  'use strict';

  const {
    DICT,
    resolveLang,
    formatSemitones,
    formatTotalTranspose,
    formatPitchHz,
  } = window.PPYT_I18N;

  const MIN_RATE = 0.25;
  const MAX_RATE = 3.0;
  const MIN_HZ = 415;
  const MAX_HZ = 466;
  const DEFAULT_HZ = 440;
  const A432_HZ = 432;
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
    resetAllBtn: document.getElementById('resetAllBtn'),
    // Standard Cassette speed card
    speedCard: document.getElementById('speedCard'),
    speedSlider: document.getElementById('speedSlider'),
    nudgeDown: document.getElementById('nudgeDown'),
    resetSpeed: document.getElementById('resetSpeed'),
    nudgeUp: document.getElementById('nudgeUp'),
    presetGroup: document.getElementById('presetGroup'),
    presetBtns: Array.from(document.querySelectorAll('#presetGroup button')),
    videoHint: document.getElementById('videoHint'),
    // Advanced Transpose card
    transposeCard: document.getElementById('transposeCard'),
    rowTransposeLabel: document.getElementById('rowTransposeLabel'),
    rowPitchLabel: document.getElementById('rowPitchLabel'),
    rowSpeedLabel: document.getElementById('rowSpeedLabel'),
    transposeValue: document.getElementById('transposeValue'),
    transposeDown: document.getElementById('transposeDown'),
    transposeSlider: document.getElementById('transposeSlider'),
    transposeUp: document.getElementById('transposeUp'),
    pitchTuneBtn: document.getElementById('pitchTuneBtn'),
    pitchHzValue: document.getElementById('pitchHzValue'),
    pitchCentsValue: document.getElementById('pitchCentsValue'),
    centsDown: document.getElementById('centsDown'),
    centsSlider: document.getElementById('centsSlider'),
    centsUp: document.getElementById('centsUp'),
    advSpeedValue: document.getElementById('advSpeedValue'),
    tempoBpmBtn: document.getElementById('tempoBpmBtn'),
    advSpeedDown: document.getElementById('advSpeedDown'),
    advSpeedSlider: document.getElementById('advSpeedSlider'),
    advSpeedUp: document.getElementById('advSpeedUp'),
    advVideoHint: document.getElementById('advVideoHint'),
    drmHint: document.getElementById('drmHint'),
    // Options list
    sectionOptionsTitle: document.getElementById('sectionOptionsTitle'),
    advancedTitle: document.getElementById('advancedTitle'),
    advancedDesc: document.getElementById('advancedDesc'),
    advancedToggle: document.getElementById('advancedToggle'),
    menuToggleTitle: document.getElementById('menuToggleTitle'),
    menuToggleDesc: document.getElementById('menuToggleDesc'),
    menuToggle: document.getElementById('menuToggle'),
    shortcutBtn: document.getElementById('shortcutBtn'),
    shortcutTitle: document.getElementById('shortcutTitle'),
    shortcutDesc: document.getElementById('shortcutDesc'),
    shortcutKey: document.getElementById('shortcutKey'),
    // Footer
    footerLocal: document.getElementById('footerLocal'),
    footerSponsorLink: document.getElementById('footerSponsor'),
    footerSponsor: document.querySelector('#footerSponsor span'),
    footerGithub: document.querySelector('#footerGithub span'),
  };

  const state = {
    standardEnabled: false, // Global Standard Cassette mode ON/OFF
    transposeActive: false, // Per-tab Advanced Transpose mode ON/OFF (isolated!)
    advancedMode: false,
    showMenuToggle: true,
    langPref: 'auto',
    themePref: 'auto',
    hasYouTubeTab: false,
    hasVideo: false,
    isYouTubeMusic: false,
    paused: true,
    playbackRate: 1.0,
    transpose: 0,
    pitchHz: DEFAULT_HZ,
    baseBpm: 0,
    drmBlocked: false,
    activeTabId: null,
  };

  function isCurrentEnabled() {
    return state.advancedMode ? state.transposeActive : state.standardEnabled;
  }

  let tapTimestamps = [];
  let tapResetTimer = null;
  let isTappingBpm = false;

  let isDraggingControl = false;
  let speedSendInFlight = false;
  let pendingSpeedRate = null;
  let speedSeq = 0;

  let pitchSendInFlight = false;
  let pendingPitchPayload = null;
  let pitchSeq = 0;

  let suppressEchoUntil = 0;

  function clampRate(rate) {
    const num = Number(rate);
    if (!Number.isFinite(num)) return 1.0;
    return Math.min(MAX_RATE, Math.max(MIN_RATE, Math.round(num * 100) / 100));
  }

  function clampTranspose(st) {
    const num = Math.round(Number(st));
    if (!Number.isFinite(num)) return 0;
    return Math.min(12, Math.max(-12, num));
  }

  function clampPitchHz(hz) {
    const num = Math.round(Number(hz));
    if (!Number.isFinite(num)) return DEFAULT_HZ;
    return Math.min(MAX_HZ, Math.max(MIN_HZ, num));
  }

  function clampBpm(bpm) {
    const num = Number(bpm);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return Math.min(300, Math.max(30, Math.round(num * 10) / 10));
  }

  function formatRate(rate) {
    return `${(Math.round(rate * 100) / 100).toFixed(2)}×`;
  }

  function formatPercent(rate) {
    return `${Math.round(clampRate(rate) * 100)}%`;
  }

  function formatTransposeChip(st, t) {
    const n = clampTranspose(st);
    if (n === 0) return `0 ${t.pitchUnit}`;
    return `${n > 0 ? '+' : '−'}${Math.abs(n)} ${t.pitchUnit}`;
  }

  function setOriginRangeFill(inputEl, value, min, max, origin) {
    const pct = ((value - min) / (max - min)) * 100;
    const originPct = ((origin - min) / (max - min)) * 100;
    const start = Math.min(originPct, pct);
    const end = Math.max(originPct, pct);
    inputEl.style.setProperty('--fill-start', `${start.toFixed(2)}%`);
    inputEl.style.setProperty('--fill-end', `${end.toFixed(2)}%`);
    inputEl.classList.toggle('is-active', Math.abs(value - origin) > 0.005);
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

  function updateReadoutsAndSliders() {
    const { t } = getStrings();

    if (els.deckVisual) {
      const reelDur = Math.max(0.7, Math.min(5.2, 2.2 / Math.max(0.25, state.playbackRate)));
      els.deckVisual.style.setProperty('--reel-dur', `${reelDur.toFixed(2)}s`);
    }

    const activeOn = isCurrentEnabled();

    if (state.advancedMode) {
      els.speedValue.textContent = formatPercent(state.playbackRate);
      const totalPitch = formatTotalTranspose(state.transpose, state.pitchHz, activeOn, t);
      els.pitchValue.textContent = totalPitch.value;
      els.pitchValue.classList.toggle('muted', totalPitch.muted);
      els.pitchValue.classList.toggle('accent', totalPitch.active);

      els.transposeValue.textContent = formatTransposeChip(state.transpose, t);
      els.transposeValue.classList.toggle('is-accent', activeOn && state.transpose !== 0);
      setOriginRangeFill(els.transposeSlider, state.transpose, -12, 12, 0);

      const tune = formatPitchHz(state.pitchHz);
      els.pitchHzValue.textContent = `${tune.hz} Hz`;
      els.pitchCentsValue.textContent = `(${tune.centText})`;
      els.pitchTuneBtn.classList.toggle('is-accent', activeOn && state.pitchHz !== DEFAULT_HZ);
      setOriginRangeFill(els.centsSlider, state.pitchHz, MIN_HZ, MAX_HZ, DEFAULT_HZ);

      els.advSpeedValue.textContent = formatPercent(state.playbackRate);
      els.advSpeedValue.classList.toggle('is-accent', Math.abs(state.playbackRate - 1) > 0.005);
      setOriginRangeFill(els.advSpeedSlider, state.playbackRate, MIN_RATE, MAX_RATE, 1.0);

      if (els.tempoBpmBtn) {
        if (state.baseBpm > 0) {
          const liveBpm = Math.round(state.baseBpm * state.playbackRate);
          els.tempoBpmBtn.textContent = `${liveBpm} bpm`;
          els.tempoBpmBtn.classList.add('has-bpm');
        } else if (isTappingBpm) {
          els.tempoBpmBtn.textContent = t.tempoBpmTapping;
          els.tempoBpmBtn.classList.remove('has-bpm');
        } else {
          els.tempoBpmBtn.textContent = t.tempoBpmLabel;
          els.tempoBpmBtn.classList.remove('has-bpm');
        }
        els.tempoBpmBtn.classList.toggle('is-tapping', isTappingBpm);
        els.tempoBpmBtn.title = t.tempoBpmTitle;
      }
    } else {
      els.speedValue.textContent = formatRate(state.playbackRate);
      const pitch = formatSemitones(state.playbackRate, activeOn, t);
      els.pitchValue.textContent = pitch.value;
      els.pitchValue.classList.toggle('muted', pitch.muted);
      els.pitchValue.classList.toggle('accent', !pitch.muted && Math.abs(state.playbackRate - 1) > 0.005);

      const pct = ((state.playbackRate - MIN_RATE) / (MAX_RATE - MIN_RATE)) * 100;
      els.speedSlider.style.setProperty('--pct', `${pct.toFixed(2)}%`);
      els.presetBtns.forEach((btn) => {
        const btnRate = Number(btn.dataset.rate);
        const isActive = Math.abs(state.playbackRate - btnRate) < 0.005;
        btn.setAttribute('aria-pressed', String(isActive));
      });
    }
  }

  function render() {
    const { lang, t } = getStrings();
    document.documentElement.lang = lang;

    const activeOn = isCurrentEnabled();
    applyTheme();
    els.body.classList.toggle('is-enabled', activeOn);
    els.body.classList.toggle('is-playing', state.hasVideo && !state.paused);
    els.body.classList.toggle('is-advanced', state.advancedMode);

    // Header copy & ARIA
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

    // Hero switch (strictly bound to active mode only)
    if (state.advancedMode) {
      els.cassetteTitle.textContent = t.transposeTitle;
      els.cassetteStatus.textContent = activeOn ? t.transposeOn : t.transposeOff;
      els.cassetteToggle.setAttribute('aria-label', t.transposeAria);
    } else {
      els.cassetteTitle.textContent = t.cassetteTitle;
      els.cassetteStatus.textContent = activeOn ? t.cassetteOn : t.cassetteOff;
      els.cassetteToggle.setAttribute('aria-label', t.cassetteAria);
    }
    els.cassetteToggle.checked = activeOn;
    els.cassetteToggle.setAttribute('aria-checked', String(activeOn));

    els.speedLabel.textContent = t.speedLabel;
    els.pitchLabel.textContent = t.pitchLabel;

    const controlsActive = state.hasVideo && state.activeTabId !== null;
    // In Advanced mode, Hero toggle & Reset All operate strictly on the active tab's video;
    // in Standard mode, Hero toggle is global and works from any tab.
    const heroToggleDisabled = state.advancedMode && !controlsActive;
    els.cassetteToggle.disabled = heroToggleDisabled;
    if (els.cassetteToggle.parentElement) {
      els.cassetteToggle.parentElement.style.opacity = heroToggleDisabled ? '0.45' : '';
      els.cassetteToggle.parentElement.style.pointerEvents = heroToggleDisabled ? 'none' : '';
    }

    // Section swap: Standard Speed card vs Advanced Transpose card
    els.sectionSpeedTitle.textContent = state.advancedMode ? t.sectionTranspose : t.sectionSpeed;
    els.resetAllBtn.hidden = !state.advancedMode;
    els.resetAllBtn.disabled = !controlsActive;
    els.resetAllBtn.style.opacity = controlsActive ? '' : '0.4';
    els.resetAllBtn.style.pointerEvents = controlsActive ? '' : 'none';
    els.resetAllBtn.title = t.resetAllTitle;
    els.resetAllBtn.setAttribute('aria-label', t.resetAllAria);

    els.speedCard.hidden = state.advancedMode;
    els.transposeCard.hidden = !state.advancedMode;

    if (!isDraggingControl) {
      els.speedSlider.value = String(state.playbackRate);
      els.transposeSlider.value = String(state.transpose);
      els.centsSlider.value = String(state.pitchHz);
      els.advSpeedSlider.value = String(state.playbackRate);
    }

    // Standard card labels
    els.speedSlider.setAttribute('aria-label', t.sliderAria);
    els.nudgeDown.setAttribute('aria-label', t.nudgeDownAria);
    els.nudgeUp.setAttribute('aria-label', t.nudgeUpAria);
    els.resetSpeed.textContent = t.resetSpeed;
    els.presetGroup.setAttribute('aria-label', t.presetGroupAria);
    els.speedCard.classList.toggle('is-disabled', !controlsActive);
    els.videoHint.hidden = controlsActive;
    els.videoHint.textContent = t.noVideoHint;

    // Advanced Transpose card labels
    els.rowTransposeLabel.textContent = t.rowTranspose;
    els.rowPitchLabel.textContent = t.rowPitch;
    els.rowSpeedLabel.textContent = t.rowSpeed;
    els.transposeValue.title = t.transposeResetTitle;
    els.pitchTuneBtn.title = t.pitchTuneTitle;
    els.advSpeedValue.title = t.speedResetTitle;
    els.transposeSlider.setAttribute('aria-label', t.transposeSliderAria);
    els.centsSlider.setAttribute('aria-label', t.centsSliderAria);
    els.advSpeedSlider.setAttribute('aria-label', t.advSpeedSliderAria);
    els.transposeDown.setAttribute('aria-label', t.transposeDownAria);
    els.transposeUp.setAttribute('aria-label', t.transposeUpAria);
    els.centsDown.setAttribute('aria-label', t.centsDownAria);
    els.centsUp.setAttribute('aria-label', t.centsUpAria);
    els.advSpeedDown.setAttribute('aria-label', t.advSpeedDownAria);
    els.advSpeedUp.setAttribute('aria-label', t.advSpeedUpAria);

    els.transposeCard.classList.toggle('is-disabled', !controlsActive);
    els.advVideoHint.hidden = controlsActive;
    els.advVideoHint.textContent = t.noVideoHint;
    els.drmHint.hidden = !(controlsActive && state.drmBlocked);
    els.drmHint.textContent = t.drmHint;

    updateReadoutsAndSliders();

    // Options list
    els.sectionOptionsTitle.textContent = t.sectionOptions;
    els.advancedTitle.textContent = t.advancedTitle;
    els.advancedDesc.textContent = t.advancedDesc;
    els.advancedToggle.checked = state.advancedMode;
    els.advancedToggle.setAttribute('aria-checked', String(state.advancedMode));
    els.advancedToggle.setAttribute('aria-label', t.advancedAria);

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
    if (typeof snap.transposeActive === 'boolean') {
      state.transposeActive = snap.transposeActive;
    }
    if (typeof snap.transpose === 'number' && Number.isFinite(snap.transpose)) {
      state.transpose = clampTranspose(snap.transpose);
    }
    if (typeof snap.pitchHz === 'number' && Number.isFinite(snap.pitchHz)) {
      state.pitchHz = clampPitchHz(snap.pitchHz);
    } else if (typeof snap.cents === 'number' && Number.isFinite(snap.cents)) {
      state.pitchHz = clampPitchHz(DEFAULT_HZ * Math.pow(2, snap.cents / 1200));
    }
    if (typeof snap.baseBpm === 'number' && Number.isFinite(snap.baseBpm)) {
      state.baseBpm = clampBpm(snap.baseBpm);
    }
    state.drmBlocked = Boolean(snap.drmBlocked);
  }

  // ── Coalesced tab messaging ────────────────────────────────────────────────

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
          !isDraggingControl &&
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
      els.advSpeedSlider.value = String(clamped);
    }
    updateReadoutsAndSliders();
    if (state.activeTabId === null) return;

    pendingSpeedRate = clamped;
    flushPendingSpeed();
  }

  function flushPendingPitch() {
    if (pitchSendInFlight || pendingPitchPayload === null || state.activeTabId === null) return;
    const payload = pendingPitchPayload;
    pendingPitchPayload = null;
    pitchSendInFlight = true;
    const mySeq = ++pitchSeq;

    chrome.tabs.sendMessage(
      state.activeTabId,
      { type: 'SET_PITCH_PARAMS', ...payload },
      (res) => {
        pitchSendInFlight = false;
        if (pendingPitchPayload !== null) {
          flushPendingPitch();
          return;
        }
        if (chrome.runtime.lastError) return;
        if (
          res &&
          res.state &&
          !isDraggingControl &&
          mySeq === pitchSeq &&
          Date.now() >= suppressEchoUntil
        ) {
          applyPlayerSnapshot(res.state);
          render();
        }
      }
    );
  }

  function sendPitchToTab(nextTranspose, nextPitchHz, syncSliders, autoEnableIfNonZero, nextBaseBpm) {
    const st = clampTranspose(nextTranspose);
    const hz = clampPitchHz(nextPitchHz);
    const bpm = nextBaseBpm !== undefined ? clampBpm(nextBaseBpm) : state.baseBpm;
    state.transpose = st;
    state.pitchHz = hz;
    state.baseBpm = bpm;
    suppressEchoUntil = Date.now() + 320;

    let activeChanged = false;
    if (autoEnableIfNonZero && !state.transposeActive && (st !== 0 || hz !== DEFAULT_HZ)) {
      // Strictly per-tab: does NOT touch Standard mode's preservesPitchEnabled!
      state.transposeActive = true;
      activeChanged = true;
    }

    if (syncSliders) {
      els.transposeSlider.value = String(st);
      els.centsSlider.value = String(hz);
    }

    if (activeChanged) {
      render();
    } else {
      updateReadoutsAndSliders();
    }

    if (state.activeTabId === null) return;
    pendingPitchPayload = {
      advancedMode: state.advancedMode,
      transposeActive: state.transposeActive,
      transpose: st,
      pitchHz: hz,
      baseBpm: bpm,
    };
    flushPendingPitch();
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
      els.shortcutKey.textContent = (cmd && cmd.shortcut) ? cmd.shortcut : 'Alt+Shift+P';
    });
  }

  function bindRangeDrag(inputEl, onCommit) {
    inputEl.addEventListener('pointerdown', () => {
      isDraggingControl = true;
    });
    ['pointerup', 'pointercancel', 'blur'].forEach((evt) => {
      inputEl.addEventListener(evt, () => {
        if (!isDraggingControl) return;
        isDraggingControl = false;
        onCommit();
      });
    });
  }

  // ── Event bindings ─────────────────────────────────────────────────────────

  els.cassetteToggle.addEventListener('change', () => {
    const checked = els.cassetteToggle.checked;
    suppressEchoUntil = Date.now() + 250;

    if (state.advancedMode) {
      // Strictly isolated: toggles ONLY this tab's Advanced Transpose engine
      state.transposeActive = checked;
      render();
      if (state.activeTabId !== null) {
        chrome.tabs.sendMessage(
          state.activeTabId,
          {
            type: 'SET_PITCH_PARAMS',
            advancedMode: true,
            transposeActive: state.transposeActive,
            transpose: state.transpose,
            pitchHz: state.pitchHz,
            baseBpm: state.baseBpm,
          },
          () => { void chrome.runtime.lastError; }
        );
      }
      return;
    }

    // Standard Cassette mode: global preservesPitchEnabled
    state.standardEnabled = checked;
    render();
    if (state.activeTabId !== null) {
      chrome.tabs.sendMessage(
        state.activeTabId,
        { type: 'SET_ENABLED', enabled: state.standardEnabled },
        () => { void chrome.runtime.lastError; }
      );
    }
    chrome.storage.sync.set({ preservesPitchEnabled: state.standardEnabled });
  });

  els.advancedToggle.addEventListener('change', () => {
    state.advancedMode = els.advancedToggle.checked;
    suppressEchoUntil = Date.now() + 250;
    render();
    if (state.activeTabId !== null) {
      chrome.tabs.sendMessage(
        state.activeTabId,
        {
          type: 'SET_PITCH_PARAMS',
          advancedMode: state.advancedMode,
          transposeActive: state.transposeActive,
          transpose: state.transpose,
          pitchHz: state.pitchHz,
          baseBpm: state.baseBpm,
        },
        () => { void chrome.runtime.lastError; }
      );
    }
    chrome.storage.sync.set({ advancedMode: state.advancedMode });
  });

  els.menuToggle.addEventListener('change', () => {
    state.showMenuToggle = els.menuToggle.checked;
    render();
    chrome.storage.sync.set({ showMenuToggle: state.showMenuToggle });
  });

  // Standard Speed controls
  bindRangeDrag(els.speedSlider, () => {
    sendSpeedToTab(Number(els.speedSlider.value), false);
  });
  els.speedSlider.addEventListener('input', () => {
    sendSpeedToTab(Number(els.speedSlider.value), false);
  });
  els.speedSlider.addEventListener('change', () => {
    isDraggingControl = false;
    sendSpeedToTab(Number(els.speedSlider.value), true);
  });

  els.nudgeDown.addEventListener('click', () => sendSpeedToTab(state.playbackRate - 0.05, true));
  els.nudgeUp.addEventListener('click', () => sendSpeedToTab(state.playbackRate + 0.05, true));
  els.resetSpeed.addEventListener('click', () => sendSpeedToTab(1.0, true));
  els.presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => sendSpeedToTab(Number(btn.dataset.rate), true));
  });

  // Advanced Transpose controls
  bindRangeDrag(els.transposeSlider, () => {
    sendPitchToTab(Number(els.transposeSlider.value), state.pitchHz, false, true);
  });
  els.transposeSlider.addEventListener('input', () => {
    sendPitchToTab(Number(els.transposeSlider.value), state.pitchHz, false, true);
  });
  els.transposeSlider.addEventListener('change', () => {
    isDraggingControl = false;
    sendPitchToTab(Number(els.transposeSlider.value), state.pitchHz, true, true);
  });
  els.transposeDown.addEventListener('click', () => {
    sendPitchToTab(state.transpose - 1, state.pitchHz, true, true);
  });
  els.transposeUp.addEventListener('click', () => {
    sendPitchToTab(state.transpose + 1, state.pitchHz, true, true);
  });
  els.transposeValue.addEventListener('click', () => {
    sendPitchToTab(0, state.pitchHz, true, false);
  });

  bindRangeDrag(els.centsSlider, () => {
    sendPitchToTab(state.transpose, Number(els.centsSlider.value), false, true);
  });
  els.centsSlider.addEventListener('input', () => {
    sendPitchToTab(state.transpose, Number(els.centsSlider.value), false, true);
  });
  els.centsSlider.addEventListener('change', () => {
    isDraggingControl = false;
    sendPitchToTab(state.transpose, Number(els.centsSlider.value), true, true);
  });
  els.centsDown.addEventListener('click', () => {
    sendPitchToTab(state.transpose, state.pitchHz - 1, true, true);
  });
  els.centsUp.addEventListener('click', () => {
    sendPitchToTab(state.transpose, state.pitchHz + 1, true, true);
  });
  els.pitchTuneBtn.addEventListener('click', () => {
    // One-click 440 Hz (0¢) ↔ 432 Hz (−32¢) tuning toggle
    const nextHz = state.pitchHz === A432_HZ ? DEFAULT_HZ : A432_HZ;
    sendPitchToTab(state.transpose, nextHz, true, nextHz !== DEFAULT_HZ);
  });

  bindRangeDrag(els.advSpeedSlider, () => {
    sendSpeedToTab(Number(els.advSpeedSlider.value), false);
  });
  els.advSpeedSlider.addEventListener('input', () => {
    sendSpeedToTab(Number(els.advSpeedSlider.value), false);
  });
  els.advSpeedSlider.addEventListener('change', () => {
    isDraggingControl = false;
    sendSpeedToTab(Number(els.advSpeedSlider.value), true);
  });
  els.advSpeedDown.addEventListener('click', () => sendSpeedToTab(state.playbackRate - 0.05, true));
  els.advSpeedUp.addEventListener('click', () => sendSpeedToTab(state.playbackRate + 0.05, true));
  els.advSpeedValue.addEventListener('click', () => sendSpeedToTab(1.0, true));

  // Tap Tempo BPM measurement (per-tab, right-click clears)
  if (els.tempoBpmBtn) {
    els.tempoBpmBtn.addEventListener('click', () => {
      const now = performance.now();
      if (tapTimestamps.length > 0 && now - tapTimestamps[tapTimestamps.length - 1] > 2200) {
        tapTimestamps = [];
      }
      tapTimestamps.push(now);
      if (tapTimestamps.length > 9) tapTimestamps.shift();

      isTappingBpm = true;
      clearTimeout(tapResetTimer);
      tapResetTimer = setTimeout(() => {
        isTappingBpm = false;
        tapTimestamps = [];
        updateReadoutsAndSliders();
      }, 2200);

      if (tapTimestamps.length >= 2) {
        let sum = 0;
        for (let i = 1; i < tapTimestamps.length; i++) {
          sum += tapTimestamps[i] - tapTimestamps[i - 1];
        }
        const avgMs = sum / (tapTimestamps.length - 1);
        if (avgMs > 120) {
          const measuredBpm = 60000 / avgMs;
          const baseBpm = clampBpm(measuredBpm / Math.max(MIN_RATE, state.playbackRate));
          sendPitchToTab(state.transpose, state.pitchHz, false, false, baseBpm);
          return;
        }
      }
      updateReadoutsAndSliders();
    });

    els.tempoBpmBtn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      tapTimestamps = [];
      isTappingBpm = false;
      clearTimeout(tapResetTimer);
      sendPitchToTab(state.transpose, state.pitchHz, false, false, 0);
    });
  }

  els.resetAllBtn.addEventListener('click', () => {
    pendingSpeedRate = null;
    pendingPitchPayload = null;
    speedSeq += 1;
    pitchSeq += 1;
    state.transposeActive = false;
    state.transpose = 0;
    state.pitchHz = DEFAULT_HZ;
    state.baseBpm = 0;
    state.playbackRate = 1.0;
    state.drmBlocked = false;
    tapTimestamps = [];
    isTappingBpm = false;
    clearTimeout(tapResetTimer);
    suppressEchoUntil = Date.now() + 320;
    render();
    if (state.activeTabId !== null) {
      chrome.tabs.sendMessage(state.activeTabId, { type: 'RESET_ALL' }, (res) => {
        if (chrome.runtime.lastError) return;
        if (res && res.state) {
          applyPlayerSnapshot(res.state);
          render();
        }
      });
    }
  });

  // Header & shortcut actions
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
      state.standardEnabled = Boolean(changes.preservesPitchEnabled.newValue);
    }
    if (changes.advancedMode) {
      state.advancedMode = Boolean(changes.advancedMode.newValue);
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
      if (
        isDraggingControl ||
        speedSendInFlight ||
        pendingSpeedRate !== null ||
        pitchSendInFlight ||
        pendingPitchPayload !== null ||
        Date.now() < suppressEchoUntil
      ) {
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
    ['preservesPitchEnabled', 'advancedMode', 'showMenuToggle', 'language', 'theme'],
    (res) => {
      state.standardEnabled = Boolean(res.preservesPitchEnabled);
      state.advancedMode = Boolean(res.advancedMode);
      state.showMenuToggle = res.showMenuToggle !== false;
      state.langPref = res.language || 'auto';
      state.themePref = res.theme || 'auto';
      render();
      queryActiveTab();
      loadConfiguredShortcut();
    }
  );
})();
