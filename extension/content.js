// content.js — Isolated-world controller:
// 1. Bridges Cassette/Advanced mode & speed to content-main.js (MAIN world).
// 2. Lazily runs WSOLA AudioWorklet pitch shifter (per-tab Transpose ±12 st & Fine Pitch ±100¢)
//    only when Advanced mode is active and pitch shift != 0.
// 3. Injects Cassette Pitch switch inside YouTube's Settings -> Playback speed menu.
// 4. Injects a native-matching Speed & Pitch control next to Volume on YouTube Music.

(function () {
  'use strict';

  const IS_YTM = location.hostname === 'music.youtube.com';
  const MIN_RATE = 0.25;
  const MAX_RATE = 3.0;
  const MENU_ITEM_CLASS = 'ppyt-menu-item';
  const YTM_BTN_ID = 'ppyt-ytm-speed-btn';
  const YTM_POPOVER_ID = 'ppyt-ytm-popover';
  const YTM_PRESETS = [0.5, 0.8, 1, 1.25, 1.5, 2];

  const SPEED_LABEL_RE = /^(?:0[.,]25|0[.,]5|0[.,]75|1[.,]25|1[.,]5|1[.,]75|2(?:[.,]0+)?)\s*x?$/i;
  const SPEED_TITLE_RE = /playback speed|tốc độ phát|velocidade|velocidad|vitesse|wiedergabegeschwindigkeit|再生速度|재생 속도|播放速度|скорость воспроизведения/i;

  const state = {
    standardEnabled: false, // Global Standard Cassette toggle (preservesPitchEnabled)
    showMenuToggle: true,
    advancedMode: false,    // Isolates Standard vs Advanced UI & engine
    language: 'auto',
  };

  // Per-tab Advanced Transpose state (strictly isolated from Standard mode & other tabs)
  const tabPitch = {
    active: false, // Independent ON/OFF switch for Advanced Transpose on THIS tab (idle by default)
    transpose: 0,  // -12 .. +12 semitones
    pitchHz: 440,  // 415 .. 466 Hz (415 Hz = -101.25¢, 432 Hz = -31.77¢, 466 Hz = +99.39¢)
    baseBpm: 0,    // 0 = unset; measured BPM at 100% playback speed
    drmBlocked: false,
  };

  const audioGraphs = new Map(); // Map<HTMLVideoElement, { ctx, source, node }> (cleaned on detach)
  const pendingGraphInit = new WeakSet();
  const observedMenus = new WeakMap();
  const pendingMenuScans = new WeakSet();

  let menuResizeTimer = null;
  let menuClickTimer = null;
  let isAdjustingMenuLayout = false;
  let lastBroadcastKey = '';
  let ytmMountObserver = null;
  let ytmPopoverOpen = false;
  let hasTabBadgeOverride = false;
  let lastSentTabBadge = null;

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
    if (!Number.isFinite(num)) return 440;
    return Math.min(466, Math.max(415, num));
  }

  function clampBpm(bpm) {
    const num = Number(bpm);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return Math.min(300, Math.max(30, Math.round(num * 10) / 10));
  }

  function hzToCents(hz) {
    if (hz === 440) return 0;
    return 1200 * Math.log2(hz / 440);
  }

  function getTotalSemitones() {
    return tabPitch.transpose + hzToCents(tabPitch.pitchHz) / 100;
  }

  function resolveLangCode() {
    if (state.language === 'vi' || state.language === 'en') return state.language;
    const docLang = (document.documentElement.lang || navigator.language || 'en').toLowerCase();
    return docLang.startsWith('vi') ? 'vi' : 'en';
  }

  function resolveCopy() {
    const isVi = resolveLangCode() === 'vi';
    if (isVi) {
      return {
        menuLabel: state.advancedMode ? 'Bộ dịch tông (Transpose)' : 'Pitch theo tốc độ',
        menuTooltip: 'Bật/tắt Cassette Pitch (hoặc nhấn Alt+Shift+P).',
        ytmTitle: 'Tốc độ phát',
        ytmSpeedBtnTitle: 'Tốc độ phát & Cassette Pitch',
        ytmReset: 'Đặt lại 1×',
      };
    }
    return {
      menuLabel: state.advancedMode ? 'Transpose Pitch' : 'Cassette Pitch',
      menuTooltip: 'Toggle Cassette Pitch (or press Alt+Shift+P).',
      ytmTitle: 'Playback speed',
      ytmSpeedBtnTitle: 'Playback speed & Cassette Pitch',
      ytmReset: 'Reset 1×',
    };
  }

  // ── Video & MAIN-world strict 3-state engine sync ──────────────────────────

  // Strict Finite State Machine: only ONE engine can ever run, and 'off' is 100% idle.
  function getActiveEngine() {
    if (state.advancedMode) {
      return tabPitch.active ? 'transpose' : 'off';
    }
    return state.standardEnabled ? 'cassette' : 'off';
  }

  function isCurrentModeEnabled() {
    return state.advancedMode ? tabPitch.active : state.standardEnabled;
  }

  function syncTabBadge() {
    try {
      if (state.advancedMode) {
        const active = Boolean(tabPitch.active);
        if (!hasTabBadgeOverride || lastSentTabBadge !== active) {
          hasTabBadgeOverride = true;
          lastSentTabBadge = active;
          chrome.runtime.sendMessage({ type: 'TAB_BADGE', active }).catch(() => {});
        }
      } else if (hasTabBadgeOverride) {
        // Only message background when actually clearing a previous Advanced per-tab override
        hasTabBadgeOverride = false;
        lastSentTabBadge = null;
        chrome.runtime.sendMessage({ type: 'TAB_BADGE', clear: true }).catch(() => {});
      }
    } catch {
      // Ignore if service worker sleeping
    }
  }

  function applyToVideo(video) {
    if (!video || video.nodeName !== 'VIDEO') return;
    const eng = getActiveEngine();
    if (eng === 'off') return; // Idle: do not touch video properties
    const target = eng === 'transpose'; // false for 'cassette', true for 'transpose'
    if (video.preservesPitch !== target) {
      video.preservesPitch = target;
      video.mozPreservesPitch = target;
      video.webkitPreservesPitch = target;
    }
  }

  function syncMainWorld() {
    try {
      const engine = getActiveEngine();
      if (document.documentElement) {
        document.documentElement.dataset.ppytEngine = engine;
      }
      document.dispatchEvent(
        new CustomEvent('ppyt:sync', {
          detail: JSON.stringify({ engine }),
        })
      );
    } catch {
      // Ignore if document unavailable
    }
  }

  function getPrimaryVideo() {
    const movieVideo = document.querySelector('#movie_player video');
    if (movieVideo && movieVideo.readyState > 0) {
      return movieVideo;
    }

    const videos = Array.from(document.querySelectorAll('video'));
    if (videos.length === 0) return null;

    const playing = videos.find((v) => !v.paused && !v.ended && v.readyState > 1);
    if (playing) return playing;

    let best = null;
    let bestArea = -1;
    for (const v of videos) {
      const rect = v.getBoundingClientRect();
      const area = rect.width * rect.height;
      const visible = rect.width > 80 && rect.height > 80;
      const score = (visible ? 1e7 : 0) + (v.readyState > 0 ? 1e6 : 0) + area;
      if (score > bestArea) {
        bestArea = score;
        best = v;
      }
    }
    return best || videos[0];
  }

  function applySpeedViaBridge(nextRate) {
    const reqId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    let bridgeAck = null;

    if (document.documentElement && document.documentElement.dataset.ppytBridge === '1') {
      const engine = getActiveEngine();
      const payload = JSON.stringify({
        reqId,
        rate: nextRate,
        engine,
      });
      document.documentElement.dataset.ppytEngine = engine;
      document.documentElement.dataset.ppytReq = payload;
      delete document.documentElement.dataset.ppytRes;

      const onResult = (evt) => {
        try {
          const raw = evt.detail || document.documentElement.dataset.ppytRes;
          const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
          if (parsed && parsed.reqId === reqId) {
            bridgeAck = parsed;
          }
        } catch {
          // Ignore malformed event payload
        }
      };
      document.addEventListener('ppyt:speed-result', onResult);
      document.dispatchEvent(new CustomEvent('ppyt:set-speed', { detail: payload }));
      document.removeEventListener('ppyt:speed-result', onResult);

      if (!bridgeAck && document.documentElement.dataset.ppytRes) {
        try {
          const parsed = JSON.parse(document.documentElement.dataset.ppytRes);
          if (parsed && parsed.reqId === reqId) bridgeAck = parsed;
        } catch {
          // Ignore
        }
      }
      delete document.documentElement.dataset.ppytReq;
      delete document.documentElement.dataset.ppytRes;
    }

    if (bridgeAck) {
      updateYtmControlsUI();
      return bridgeAck;
    }

    const video = getPrimaryVideo();
    if (!video) return { ok: false };
    applyToVideo(video);
    if (Math.abs(video.playbackRate - nextRate) > 0.005) {
      video.playbackRate = nextRate;
    }
    applyToVideo(video);
    updateYtmControlsUI();
    return { ok: true, ytSynced: false, playbackRate: clampRate(video.playbackRate) };
  }

  // ── Lazy WSOLA AudioWorklet Engine (Advanced Transpose Mode) ───────────────

  function updateWorkletParams(graph) {
    if (!graph || !graph.node) return;
    const totalSt = getTotalSemitones();
    const active = getActiveEngine() === 'transpose' && Math.abs(totalSt) >= 0.005;

    const stParam = graph.node.parameters.get('semitones');
    const enParam = graph.node.parameters.get('enabled');
    const now = graph.ctx.currentTime;

    if (stParam) {
      stParam.cancelScheduledValues(now);
      stParam.setValueAtTime(totalSt, now);
    }
    if (enParam) {
      enParam.cancelScheduledValues(now);
      enParam.setValueAtTime(active ? 1 : 0, now);
    }
    if (active && graph.ctx.state !== 'running') {
      graph.ctx.resume().catch(() => {});
    }
  }

  async function loadPitchWorkletModule(ctx) {
    const moduleUrl = chrome.runtime.getURL('pitch-worklet.js');
    try {
      await ctx.audioWorklet.addModule(moduleUrl);
      return;
    } catch {
      // Fallback for strict cross-origin / CSP environments: fetch from extension isolated world
    }

    const resp = await fetch(moduleUrl);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const code = await resp.text();

    try {
      const blobUrl = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
      try {
        await ctx.audioWorklet.addModule(blobUrl);
        return;
      } finally {
        URL.revokeObjectURL(blobUrl);
      }
    } catch {
      const bytes = new TextEncoder().encode(code);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
      await ctx.audioWorklet.addModule(`data:application/javascript;base64,${btoa(bin)}`);
    }
  }

  async function ensureAudioGraph(video) {
    if (!video || video.nodeName !== 'VIDEO') return null;

    const existing = audioGraphs.get(video);
    if (existing) {
      updateWorkletParams(existing);
      return existing;
    }

    const totalSt = getTotalSemitones();
    const wantsDsp = getActiveEngine() === 'transpose' && Math.abs(totalSt) >= 0.005;
    if (!wantsDsp) {
      if (tabPitch.drmBlocked && !video.mediaKeys) {
        tabPitch.drmBlocked = false;
      }
      return null;
    }

    // Protect Widevine DRM movies: createMediaElementSource outputs silence on DRM tracks
    if (video.mediaKeys) {
      if (!tabPitch.drmBlocked) {
        tabPitch.drmBlocked = true;
        broadcastState(true);
      }
      return null;
    }
    if (tabPitch.drmBlocked) {
      tabPitch.drmBlocked = false;
    }

    if (pendingGraphInit.has(video)) return null;
    pendingGraphInit.add(video);

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;

      const ctx = new AudioCtx();
      await loadPitchWorkletModule(ctx);

      const source = ctx.createMediaElementSource(video);
      const node = new AudioWorkletNode(ctx, 'cassette-pitch-processor', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [2],
      });

      source.connect(node);
      node.connect(ctx.destination);

      const graph = { ctx, source, node };
      audioGraphs.set(video, graph);
      updateWorkletParams(graph);
      if (ctx.state !== 'running') {
        ctx.resume().catch(() => {});
      }
      return graph;
    } catch (err) {
      console.warn('[Cassette Pitch] AudioWorklet init failed:', err);
      return null;
    } finally {
      pendingGraphInit.delete(video);
    }
  }

  function syncAudioDspForAll() {
    // Clean up AudioContexts attached to detached <video> elements across long SPA sessions
    for (const [videoEl, graph] of audioGraphs.entries()) {
      if (!videoEl.isConnected) {
        audioGraphs.delete(videoEl);
        try {
          graph.node.disconnect();
          graph.source.disconnect();
          graph.ctx.close().catch(() => {});
        } catch {
          // Ignore teardown errors
        }
      } else {
        updateWorkletParams(graph);
      }
    }

    const primary = getPrimaryVideo();
    if (primary) {
      if (tabPitch.drmBlocked && (!primary.mediaKeys || getActiveEngine() !== 'transpose')) {
        tabPitch.drmBlocked = false;
      }
      ensureAudioGraph(primary);
    }
  }

  function applyToAllVideos() {
    syncMainWorld();
    if (getActiveEngine() !== 'off') {
      document.querySelectorAll('video').forEach(applyToVideo);
    }
    syncAudioDspForAll();
    syncTabBadge();
  }

  function getCleanTitle() {
    const raw = (document.title || '').trim();
    return raw
      .replace(/^\(\d+\)\s*/, '')
      .replace(/\s*-\s*YouTube(?:\s+Music)?$/i, '')
      .trim();
  }

  function getPlayerSnapshot() {
    const video = getPrimaryVideo();
    const eng = getActiveEngine();
    return {
      hasVideo: Boolean(video),
      playbackRate: video ? clampRate(video.playbackRate) : 1.0,
      paused: video ? video.paused : true,
      title: getCleanTitle(),
      isYouTubeMusic: IS_YTM,
      preservesPitch: video ? Boolean(video.preservesPitch) : eng !== 'cassette',
      enabled: isCurrentModeEnabled(),
      standardEnabled: state.standardEnabled,
      transposeActive: tabPitch.active,
      advancedMode: state.advancedMode,
      engine: eng,
      transpose: tabPitch.transpose,
      pitchHz: tabPitch.pitchHz,
      cents: Math.round(hzToCents(tabPitch.pitchHz)),
      baseBpm: tabPitch.baseBpm,
      drmBlocked: tabPitch.drmBlocked,
    };
  }

  function broadcastState(force) {
    const snap = getPlayerSnapshot();
    const key = [
      snap.hasVideo,
      snap.playbackRate,
      snap.paused,
      snap.enabled,
      snap.advancedMode,
      snap.engine,
      snap.transpose,
      snap.pitchHz,
      snap.baseBpm,
      snap.drmBlocked,
    ].join('|');
    if (!force && key === lastBroadcastKey) return;
    lastBroadcastKey = key;
    try {
      chrome.runtime.sendMessage({ type: 'PLAYER_STATE_CHANGED', state: snap }).catch(() => {});
    } catch {
      // Extension context may be invalidated during reload
    }
  }

  // ── Shared Cassette SVG Icon ───────────────────────────────────────────────

  function createCassetteSvg() {
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '20');
    svg.setAttribute('height', '20');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('ppyt-menu-icon-svg');

    const body = document.createElementNS(SVG_NS, 'rect');
    body.setAttribute('x', '2.5');
    body.setAttribute('y', '5.5');
    body.setAttribute('width', '19');
    body.setAttribute('height', '13');
    body.setAttribute('rx', '2.5');
    body.setAttribute('stroke', 'currentColor');
    body.setAttribute('stroke-width', '1.7');

    const slot = document.createElementNS(SVG_NS, 'path');
    slot.setAttribute('d', 'M6.5 9.2h11');
    slot.setAttribute('stroke', 'currentColor');
    slot.setAttribute('stroke-width', '1.5');
    slot.setAttribute('stroke-linecap', 'round');

    const leftReel = document.createElementNS(SVG_NS, 'circle');
    leftReel.setAttribute('cx', '8');
    leftReel.setAttribute('cy', '14');
    leftReel.setAttribute('r', '2');
    leftReel.setAttribute('stroke', 'currentColor');
    leftReel.setAttribute('stroke-width', '1.5');

    const rightReel = document.createElementNS(SVG_NS, 'circle');
    rightReel.setAttribute('cx', '16');
    rightReel.setAttribute('cy', '14');
    rightReel.setAttribute('r', '2');
    rightReel.setAttribute('stroke', 'currentColor');
    rightReel.setAttribute('stroke-width', '1.5');
    rightReel.classList.add('ppyt-accent-reel');

    const tape = document.createElementNS(SVG_NS, 'path');
    tape.setAttribute('d', 'M10 14h4');
    tape.setAttribute('stroke', 'currentColor');
    tape.setAttribute('stroke-width', '1.4');

    svg.append(body, slot, leftReel, rightReel, tape);
    return svg;
  }

  // ── YouTube Playback speed menu toggle injection ───────────────────────────

  function isPlaybackSpeedPanel(panel) {
    if (!panel || !panel.classList.contains('ytp-panel')) return false;

    if (
      panel.querySelector(
        '.ytp-variable-speed-panel-preset-button-wrapper, ' +
        '.ytp-variable-speed-panel-slider-container, ' +
        '.ytp-speed-slider-menu-header, ' +
        '.ytp-speed-slider, ' +
        '[class*="variable-speed"], ' +
        '[class*="speed-slider"]'
      )
    ) {
      return true;
    }

    const hasBackButton = Boolean(panel.querySelector('.ytp-panel-back-button'));
    if (!hasBackButton) return false;

    const radios = panel.querySelectorAll('.ytp-menuitem[role="menuitemradio"]');
    if (radios.length >= 3) {
      let speedMatches = 0;
      for (const item of radios) {
        const labelEl = item.querySelector('.ytp-menuitem-label') || item;
        const text = (labelEl.textContent || '').trim();
        if (SPEED_LABEL_RE.test(text)) {
          speedMatches += 1;
        }
      }
      if (speedMatches >= 3) return true;
    }

    const titleEl = panel.querySelector('.ytp-panel-title');
    if (titleEl && SPEED_TITLE_RE.test((titleEl.textContent || '').trim())) {
      return true;
    }

    return false;
  }

  function isPanelVisible(panel) {
    if (!panel) return false;
    if (panel.style.display === 'none') return false;
    if (panel.offsetParent === null) return false;
    const cs = window.getComputedStyle(panel);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  }

  function toggleEnabledFromPage(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') {
        e.stopImmediatePropagation();
      }
    }
    if (state.advancedMode) {
      // Strictly isolated: toggles ONLY this tab's Advanced Transpose engine
      tabPitch.active = !tabPitch.active;
      applyToAllVideos();
      syncInjectedToggles();
      updateYtmControlsUI();
      broadcastState(true);
      return;
    }
    // Standard mode: toggles global Cassette Pitch
    const next = !state.standardEnabled;
    state.standardEnabled = next;
    applyToAllVideos();
    syncInjectedToggles();
    updateYtmControlsUI();
    broadcastState(true);
    chrome.storage.sync.set({ preservesPitchEnabled: next });
  }

  function buildMenuItem() {
    const copy = resolveCopy();
    const row = document.createElement('div');
    row.className = MENU_ITEM_CLASS;
    row.setAttribute('role', 'menuitemcheckbox');
    row.setAttribute('aria-checked', String(isCurrentModeEnabled()));
    row.setAttribute('tabindex', '0');
    row.setAttribute('data-ppyt-toggle', '1');
    row.title = copy.menuTooltip;

    const left = document.createElement('div');
    left.className = 'ppyt-row-left';

    const iconWrap = document.createElement('div');
    iconWrap.className = 'ppyt-icon';
    iconWrap.appendChild(createCassetteSvg());

    const label = document.createElement('span');
    label.className = 'ppyt-label';
    label.textContent = copy.menuLabel;

    left.append(iconWrap, label);

    const sw = document.createElement('span');
    sw.className = 'ppyt-switch';
    sw.setAttribute('aria-hidden', 'true');
    const thumb = document.createElement('span');
    thumb.className = 'ppyt-switch-thumb';
    sw.appendChild(thumb);

    row.append(left, sw);

    // Shield pointer/mouse events from YouTube's menu controller so clicking our switch
    // never closes the panel or lets YouTube's [role="menuitemcheckbox"] handler invert aria-checked
    ['pointerdown', 'mousedown', 'pointerup', 'mouseup'].forEach((evtName) => {
      row.addEventListener(evtName, (e) => {
        e.stopPropagation();
      });
    });
    row.addEventListener('click', toggleEnabledFromPage, true);
    row.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          toggleEnabledFromPage(e);
        }
      },
      true
    );

    return row;
  }

  function syncInjectedToggles() {
    const copy = resolveCopy();
    document.querySelectorAll(`.${MENU_ITEM_CLASS}`).forEach((row) => {
      if (!state.showMenuToggle) {
        row.remove();
        return;
      }
      row.setAttribute('aria-checked', String(isCurrentModeEnabled()));
      row.title = copy.menuTooltip;
      const label = row.querySelector('.ppyt-label');
      if (label && label.textContent !== copy.menuLabel) {
        label.textContent = copy.menuLabel;
      }
    });
  }

  function fitMenuHeightForPanel(menu, panel) {
    if (!menu || !panel) return;
    if (menu.style.display === 'none' || !isPanelVisible(panel)) return;

    const row = panel.querySelector(`.${MENU_ITEM_CLASS}`);
    if (!row) return;

    const player = menu.closest('.html5-video-player');
    const maxHeight = player ? Math.max(220, player.clientHeight - 72) : 440;

    const panelInner = panel.querySelector('.ytp-panel-menu');
    const panelRect = panel.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const rowRect = row.getBoundingClientRect();

    const neededFromRow = rowRect.height > 0 ? Math.ceil(rowRect.bottom - panelRect.top + 6) : 0;
    const targetHeight = Math.max(Math.ceil(panel.scrollHeight), neededFromRow);
    const cappedHeight = Math.min(targetHeight, maxHeight);

    const currentPanelHeight = parseFloat(panel.style.height) || panel.clientHeight;
    const currentMenuHeight = parseFloat(menu.style.height) || menu.clientHeight;
    const rowClippedByMenu = rowRect.height > 0 && rowRect.bottom > menuRect.bottom - 1;

    const panelNeedsExpand = targetHeight > currentPanelHeight + 2 && currentPanelHeight < cappedHeight - 1;
    const menuNeedsExpand =
      (Boolean(menu.style.height) && currentMenuHeight < cappedHeight - 1) ||
      (rowClippedByMenu && currentMenuHeight < cappedHeight - 1);

    if (!panelNeedsExpand && !menuNeedsExpand) {
      return;
    }

    isAdjustingMenuLayout = true;
    try {
      if (panelNeedsExpand || Math.abs(currentPanelHeight - cappedHeight) > 2) {
        panel.style.height = `${cappedHeight}px`;
      }
      if (menuNeedsExpand) {
        menu.style.height = `${cappedHeight}px`;
      }
      if (panelInner && targetHeight > maxHeight) {
        panelInner.style.maxHeight = `${Math.max(160, maxHeight - 48)}px`;
        panelInner.style.overflowY = 'auto';
      }
      panel.dataset.ppytExpanded = '1';
      menu.dataset.ppytExpanded = '1';
    } finally {
      const obs = observedMenus.get(menu);
      if (obs) obs.takeRecords();
      isAdjustingMenuLayout = false;
    }
  }

  function clearMenuHeightExpansion(menu) {
    if (!menu || menu.dataset.ppytExpanded !== '1') return;
    delete menu.dataset.ppytExpanded;
    menu.querySelectorAll('[data-ppyt-expanded="1"]').forEach((p) => {
      delete p.dataset.ppytExpanded;
    });
  }

  function clearScheduledMenuResizes() {
    if (menuResizeTimer !== null) {
      clearTimeout(menuResizeTimer);
      menuResizeTimer = null;
    }
  }

  function scanSettingsMenu(menu) {
    if (!menu || isAdjustingMenuLayout) return;

    if (menu.style.display === 'none') {
      if (menu.dataset.ppytExpanded === '1') {
        clearScheduledMenuResizes();
        clearMenuHeightExpansion(menu);
      }
      return;
    }

    const panels = menu.querySelectorAll('.ytp-panel');
    let visibleSpeedPanel = null;

    panels.forEach((panel) => {
      const existing = panel.querySelector(`.${MENU_ITEM_CLASS}`);
      const isSpeed = isPlaybackSpeedPanel(panel);

      if (!isSpeed || !state.showMenuToggle) {
        if (existing) existing.remove();
        return;
      }

      if (isPanelVisible(panel)) {
        visibleSpeedPanel = panel;
      }

      const isVariableSpeed = Boolean(
        panel.querySelector(
          '.ytp-variable-speed-panel-preset-button-wrapper, ' +
          '.ytp-variable-speed-panel-slider-container, ' +
          '.ytp-speed-slider, ' +
          '[class*="variable-speed"], ' +
          '[class*="speed-slider"]'
        )
      );
      const container = isVariableSpeed ? panel : (panel.querySelector('.ytp-panel-menu') || panel);

      if (!existing) {
        const row = buildMenuItem();
        container.appendChild(row);
      } else {
        if (existing.parentElement !== container) {
          container.appendChild(existing);
        }
        const copy = resolveCopy();
        const activeStr = String(isCurrentModeEnabled());
        if (existing.getAttribute('aria-checked') !== activeStr) {
          existing.setAttribute('aria-checked', activeStr);
        }
        const lbl = existing.querySelector('.ppyt-label');
        if (lbl && lbl.textContent !== copy.menuLabel) {
          lbl.textContent = copy.menuLabel;
        }
        if (existing.title !== copy.menuTooltip) {
          existing.title = copy.menuTooltip;
        }
      }
    });

    if (visibleSpeedPanel) {
      clearScheduledMenuResizes();
      requestAnimationFrame(() => fitMenuHeightForPanel(menu, visibleSpeedPanel));
      menuResizeTimer = setTimeout(() => {
        menuResizeTimer = null;
        fitMenuHeightForPanel(menu, visibleSpeedPanel);
      }, 160);
    } else if (menu.dataset.ppytExpanded === '1') {
      clearScheduledMenuResizes();
      clearMenuHeightExpansion(menu);
    }
  }

  function scheduleMenuScan(menu) {
    if (!menu || isAdjustingMenuLayout || pendingMenuScans.has(menu)) return;
    if (menu.style.display === 'none' && menu.dataset.ppytExpanded !== '1') return;
    pendingMenuScans.add(menu);
    queueMicrotask(() => {
      pendingMenuScans.delete(menu);
      scanSettingsMenu(menu);
    });
  }

  function attachMenuObserver(menu) {
    if (!menu || observedMenus.has(menu)) return;

    const observer = new MutationObserver(() => {
      scheduleMenuScan(menu);
    });
    observedMenus.set(menu, observer);
    observer.observe(menu, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'style'],
    });

    scanSettingsMenu(menu);
  }

  function discoverSettingsMenus() {
    document.querySelectorAll('.ytp-settings-menu').forEach(attachMenuObserver);
  }

  // ── YouTube Music Player-Bar Speed Control (next to Volume) ────────────────

  function formatShortRate(rate) {
    if (state.advancedMode) {
      return `${Math.round(rate * 100)}%`;
    }
    const r = Math.round(rate * 100) / 100;
    if (Math.abs(r - Math.round(r)) < 0.005) return `${Math.round(r)}×`;
    if (Math.abs(r * 10 - Math.round(r * 10)) < 0.005) return `${r.toFixed(1)}×`;
    return `${r.toFixed(2)}×`;
  }

  function positionYtmPopover() {
    const btn = document.getElementById(YTM_BTN_ID);
    const pop = document.getElementById(YTM_POPOVER_ID);
    if (!btn || !pop || !ytmPopoverOpen) return;

    const rect = btn.getBoundingClientRect();
    const popW = pop.offsetWidth || 280;
    const popH = pop.offsetHeight || 196;
    const centeredLeft = rect.left + rect.width / 2 - popW / 2;
    const left = Math.max(12, Math.min(window.innerWidth - popW - 12, centeredLeft));
    const top = Math.max(12, rect.top - popH - 12);
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }

  function closeYtmPopover() {
    ytmPopoverOpen = false;
    const pop = document.getElementById(YTM_POPOVER_ID);
    const btn = document.getElementById(YTM_BTN_ID);
    if (pop) pop.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function buildYtmPopover() {
    let pop = document.getElementById(YTM_POPOVER_ID);
    if (pop) return pop;

    const copy = resolveCopy();
    pop = document.createElement('div');
    pop.id = YTM_POPOVER_ID;
    pop.className = 'ppyt-ytm-popover';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', copy.ytmTitle);
    pop.hidden = true;

    // Header
    const head = document.createElement('div');
    head.className = 'ppyt-ytm-head';
    const title = document.createElement('span');
    title.className = 'ppyt-ytm-title';
    title.textContent = copy.ytmTitle;
    const rateReadout = document.createElement('span');
    rateReadout.className = 'ppyt-ytm-readout';
    rateReadout.textContent = '1.00×';
    head.append(title, rateReadout);

    // Slider row
    const sliderRow = document.createElement('div');
    sliderRow.className = 'ppyt-ytm-slider-row';

    const btnMinus = document.createElement('button');
    btnMinus.type = 'button';
    btnMinus.className = 'ppyt-ytm-step-btn';
    btnMinus.textContent = '−';
    btnMinus.setAttribute('aria-label', 'Decrease speed');

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.className = 'ppyt-ytm-slider';
    slider.min = String(MIN_RATE);
    slider.max = String(MAX_RATE);
    slider.step = '0.05';
    slider.value = '1';
    slider.setAttribute('aria-label', copy.ytmTitle);

    const btnPlus = document.createElement('button');
    btnPlus.type = 'button';
    btnPlus.className = 'ppyt-ytm-step-btn';
    btnPlus.textContent = '+';
    btnPlus.setAttribute('aria-label', 'Increase speed');

    sliderRow.append(btnMinus, slider, btnPlus);

    // Presets
    const presets = document.createElement('div');
    presets.className = 'ppyt-ytm-presets';
    for (const rate of YTM_PRESETS) {
      const pb = document.createElement('button');
      pb.type = 'button';
      pb.className = 'ppyt-ytm-preset';
      pb.dataset.rate = String(rate);
      pb.textContent = `${rate}×`;
      pb.addEventListener('click', (e) => {
        e.stopPropagation();
        applySpeedViaBridge(rate);
        broadcastState(true);
      });
      presets.appendChild(pb);
    }

    // Cassette Pitch toggle row
    const toggleRow = document.createElement('div');
    toggleRow.className = 'ppyt-ytm-toggle-row';
    toggleRow.setAttribute('role', 'menuitemcheckbox');
    toggleRow.setAttribute('aria-checked', String(isCurrentModeEnabled()));
    toggleRow.setAttribute('tabindex', '0');

    const left = document.createElement('div');
    left.className = 'ppyt-row-left';
    const icon = document.createElement('div');
    icon.className = 'ppyt-icon';
    icon.appendChild(createCassetteSvg());
    const lbl = document.createElement('span');
    lbl.className = 'ppyt-label';
    lbl.textContent = copy.menuLabel;
    left.append(icon, lbl);

    const sw = document.createElement('span');
    sw.className = 'ppyt-switch';
    sw.setAttribute('aria-hidden', 'true');
    const thumb = document.createElement('span');
    thumb.className = 'ppyt-switch-thumb';
    sw.appendChild(thumb);

    toggleRow.append(left, sw);
    toggleRow.addEventListener('click', toggleEnabledFromPage);
    toggleRow.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') toggleEnabledFromPage(e);
    });

    // Interactions
    btnMinus.addEventListener('click', (e) => {
      e.stopPropagation();
      const video = getPrimaryVideo();
      const cur = video ? video.playbackRate : 1.0;
      applySpeedViaBridge(clampRate(cur - 0.05));
      broadcastState(true);
    });

    btnPlus.addEventListener('click', (e) => {
      e.stopPropagation();
      const video = getPrimaryVideo();
      const cur = video ? video.playbackRate : 1.0;
      applySpeedViaBridge(clampRate(cur + 0.05));
      broadcastState(true);
    });

    slider.addEventListener('input', () => {
      applySpeedViaBridge(clampRate(Number(slider.value)));
      broadcastState(false);
    });

    pop.addEventListener('click', (e) => e.stopPropagation());
    pop.append(head, sliderRow, presets, toggleRow);
    document.body.appendChild(pop);
    return pop;
  }

  function updateYtmControlsUI() {
    if (!IS_YTM) return;

    const btn = document.getElementById(YTM_BTN_ID);
    const pop = document.getElementById(YTM_POPOVER_ID);

    if (!state.showMenuToggle) {
      if (btn) btn.remove();
      if (pop) pop.remove();
      ytmPopoverOpen = false;
      return;
    }

    const video = getPrimaryVideo();
    const rate = video ? clampRate(video.playbackRate) : 1.0;
    const copy = resolveCopy();
    const activeOn = isCurrentModeEnabled();
    const isModified = Math.abs(rate - 1.0) > 0.005 || activeOn;

    if (btn) {
      btn.title = copy.ytmSpeedBtnTitle;
      btn.classList.toggle('is-active', isModified);
      btn.classList.toggle('is-pitch-on', activeOn);
      const valSpan = btn.querySelector('.ppyt-ytm-btn-val');
      if (valSpan) valSpan.textContent = formatShortRate(rate);
    }

    if (pop) {
      const titleEl = pop.querySelector('.ppyt-ytm-title');
      if (titleEl) titleEl.textContent = copy.ytmTitle;
      const readoutEl = pop.querySelector('.ppyt-ytm-readout');
      if (readoutEl) {
        readoutEl.textContent = state.advancedMode
          ? `${Math.round(rate * 100)}%`
          : `${rate.toFixed(2)}×`;
      }
      const slider = pop.querySelector('.ppyt-ytm-slider');
      if (slider) {
        slider.value = String(rate);
        const pct = ((rate - MIN_RATE) / (MAX_RATE - MIN_RATE)) * 100;
        slider.style.setProperty('--pct', `${pct.toFixed(2)}%`);
      }
      pop.querySelectorAll('.ppyt-ytm-preset').forEach((pb) => {
        const pr = Number(pb.dataset.rate);
        pb.textContent = state.advancedMode ? `${Math.round(pr * 100)}%` : `${pr}×`;
        pb.classList.toggle('is-selected', Math.abs(rate - pr) < 0.005);
      });
      const toggleRow = pop.querySelector('.ppyt-ytm-toggle-row');
      if (toggleRow) {
        toggleRow.setAttribute('aria-checked', String(activeOn));
        const lbl = toggleRow.querySelector('.ppyt-label');
        if (lbl) lbl.textContent = copy.menuLabel;
      }
    }
  }

  function mountYtmSpeedButton() {
    if (!IS_YTM || !state.showMenuToggle) return false;
    if (document.getElementById(YTM_BTN_ID)) {
      updateYtmControlsUI();
      return true;
    }

    const bar = document.querySelector('ytmusic-player-bar');
    if (!bar) return false;

    // Preferred slot: right beside the 3-dot menu button (⋮) in .middle-controls-buttons
    // where there is wide open space and zero overlap with the hover-expanding Volume slider.
    const middleButtons = bar.querySelector('.middle-controls-buttons');
    const middleControls = bar.querySelector('.middle-controls');
    const fallbackRight =
      bar.querySelector('.right-controls-buttons') ||
      bar.querySelector('#right-controls');
    if (!middleButtons && !middleControls && !fallbackRight) return false;

    const copy = resolveCopy();
    const btn = document.createElement('button');
    btn.id = YTM_BTN_ID;
    btn.type = 'button';
    btn.className = 'ppyt-ytm-speed-btn';
    btn.title = copy.ytmSpeedBtnTitle;
    btn.setAttribute('aria-label', copy.ytmSpeedBtnTitle);
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-expanded', 'false');

    const dot = document.createElement('span');
    dot.className = 'ppyt-ytm-dot';
    dot.setAttribute('aria-hidden', 'true');

    const val = document.createElement('span');
    val.className = 'ppyt-ytm-btn-val';
    val.textContent = '1×';

    btn.append(dot, val);

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const pop = buildYtmPopover();
      ytmPopoverOpen = !ytmPopoverOpen;
      pop.hidden = !ytmPopoverOpen;
      btn.setAttribute('aria-expanded', String(ytmPopoverOpen));
      if (ytmPopoverOpen) {
        updateYtmControlsUI();
        positionYtmPopover();
      }
    });

    if (middleButtons) {
      middleButtons.appendChild(btn);
    } else if (middleControls) {
      middleControls.appendChild(btn);
    } else if (fallbackRight) {
      fallbackRight.prepend(btn);
    }

    updateYtmControlsUI();
    return true;
  }

  function initYtmIntegration() {
    if (!IS_YTM) return;
    if (mountYtmSpeedButton()) return;

    if (!ytmMountObserver && document.body) {
      ytmMountObserver = new MutationObserver(() => {
        if (mountYtmSpeedButton() && ytmMountObserver) {
          ytmMountObserver.disconnect();
          ytmMountObserver = null;
        }
      });
      ytmMountObserver.observe(document.body, { childList: true, subtree: true });
    }
  }

  if (IS_YTM) {
    document.addEventListener('click', (e) => {
      if (!ytmPopoverOpen) return;
      const target = e.target;
      if (target && target.closest && target.closest(`#${YTM_BTN_ID}, #${YTM_POPOVER_ID}`)) return;
      closeYtmPopover();
    });
    document.addEventListener('keydown', (e) => {
      if (ytmPopoverOpen && e.key === 'Escape') {
        closeYtmPopover();
      }
    });
    window.addEventListener('resize', () => {
      if (ytmPopoverOpen) positionYtmPopover();
    });
  }

  // ── Media & navigation listeners ───────────────────────────────────────────

  ['play', 'playing', 'seeked', 'loadedmetadata', 'ratechange', 'durationchange', 'pause'].forEach(
    (eventName) => {
      document.addEventListener(
        eventName,
        (e) => {
          if (e.target && e.target.nodeName === 'VIDEO') {
            const eng = getActiveEngine();
            if (eng !== 'off') {
              applyToVideo(e.target);
            }
            if (
              eng === 'transpose' &&
              (eventName === 'play' ||
                eventName === 'playing' ||
                eventName === 'seeked' ||
                eventName === 'loadedmetadata')
            ) {
              const graph = audioGraphs.get(e.target);
              if (graph) {
                updateWorkletParams(graph);
                if (graph.ctx.state !== 'running') {
                  graph.ctx.resume().catch(() => {});
                }
              } else if (Math.abs(getTotalSemitones()) >= 0.005) {
                ensureAudioGraph(e.target);
              }
            }
            if (eventName === 'ratechange' || eventName === 'play' || eventName === 'pause') {
              updateYtmControlsUI();
              broadcastState(false);
            }
          }
        },
        true
      );
    }
  );

  ['click', 'pointerup'].forEach((evtName) => {
    document.addEventListener(
      evtName,
      (e) => {
        const target = e.target;
        if (target && target.closest && target.closest('.ytp-settings-button, .ytp-settings-menu')) {
          requestAnimationFrame(discoverSettingsMenus);
          clearTimeout(menuClickTimer);
          menuClickTimer = setTimeout(() => {
            menuClickTimer = null;
            discoverSettingsMenus();
            document.querySelectorAll('.ytp-settings-menu').forEach(scanSettingsMenu);
          }, 120);
        }
      },
      true
    );
  });

  document.addEventListener('ppyt:bridge-ready', () => {
    syncMainWorld();
  });

  ['yt-navigate-finish', 'yt-player-updated', 'spfdone'].forEach((evt) => {
    document.addEventListener(evt, () => {
      applyToAllVideos();
      discoverSettingsMenus();
      initYtmIntegration();
      updateYtmControlsUI();
      broadcastState(false);
    });
  });

  // ── Storage & popup messaging ──────────────────────────────────────────────

  chrome.storage.sync.get(
    ['preservesPitchEnabled', 'showMenuToggle', 'advancedMode', 'language'],
    (res) => {
      state.standardEnabled = Boolean(res.preservesPitchEnabled);
      state.showMenuToggle = res.showMenuToggle !== false;
      state.advancedMode = Boolean(res.advancedMode);
      state.language = res.language || 'auto';
      applyToAllVideos();
      discoverSettingsMenus();
      syncInjectedToggles();
      initYtmIntegration();
      updateYtmControlsUI();
    }
  );

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    let shouldSyncMenu = false;

    if (changes.preservesPitchEnabled) {
      state.standardEnabled = Boolean(changes.preservesPitchEnabled.newValue);
      // Only affects Standard mode; ignored while Advanced mode owns the tab
      if (!state.advancedMode) {
        applyToAllVideos();
        shouldSyncMenu = true;
        broadcastState(true);
      }
    }
    if (changes.advancedMode) {
      state.advancedMode = Boolean(changes.advancedMode.newValue);
      applyToAllVideos();
      shouldSyncMenu = true;
      broadcastState(true);
    }
    if (changes.showMenuToggle) {
      state.showMenuToggle = changes.showMenuToggle.newValue !== false;
      shouldSyncMenu = true;
      if (state.showMenuToggle) {
        discoverSettingsMenus();
        document.querySelectorAll('.ytp-settings-menu').forEach(scanSettingsMenu);
        initYtmIntegration();
      }
    }
    if (changes.language) {
      state.language = changes.language.newValue || 'auto';
      shouldSyncMenu = true;
    }

    if (shouldSyncMenu) {
      syncInjectedToggles();
      updateYtmControlsUI();
    }
  });

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg !== 'object') return false;

    if (msg.type === 'GET_PLAYER_STATE') {
      if (getActiveEngine() !== 'off') {
        applyToAllVideos();
      }
      sendResponse(getPlayerSnapshot());
      return true;
    }

    if (msg.type === 'SET_ENABLED') {
      // Standard Cassette mode ON/OFF (isolated from tabPitch.active)
      state.standardEnabled = Boolean(msg.enabled);
      applyToAllVideos();
      syncInjectedToggles();
      updateYtmControlsUI();
      const snap = getPlayerSnapshot();
      lastBroadcastKey = '';
      sendResponse({ ok: true, state: snap });
      return true;
    }

    if (msg.type === 'TOGGLE_TRANSPOSE') {
      if (state.advancedMode) {
        tabPitch.active = !tabPitch.active;
        applyToAllVideos();
        syncInjectedToggles();
        updateYtmControlsUI();
        broadcastState(true);
      }
      sendResponse({ ok: true, state: getPlayerSnapshot() });
      return true;
    }

    if (msg.type === 'SET_SPEED') {
      const nextRate = clampRate(msg.rate);
      const result = applySpeedViaBridge(nextRate);
      if (getActiveEngine() === 'transpose') {
        syncAudioDspForAll();
      }
      const snap = getPlayerSnapshot();
      lastBroadcastKey = '';
      sendResponse({
        ok: Boolean(result && result.ok),
        ytSynced: Boolean(result && result.ytSynced),
        state: snap,
      });
      return true;
    }

    if (msg.type === 'SET_PITCH_PARAMS') {
      if (typeof msg.advancedMode === 'boolean') state.advancedMode = msg.advancedMode;
      if (typeof msg.transposeActive === 'boolean') {
        tabPitch.active = msg.transposeActive;
      } else if (typeof msg.enabled === 'boolean' && state.advancedMode) {
        tabPitch.active = msg.enabled;
      }
      if (msg.transpose !== undefined) tabPitch.transpose = clampTranspose(msg.transpose);
      if (msg.pitchHz !== undefined) {
        tabPitch.pitchHz = clampPitchHz(msg.pitchHz);
      } else if (msg.cents !== undefined) {
        tabPitch.pitchHz = clampPitchHz(440 * Math.pow(2, Number(msg.cents) / 1200));
      }
      if (msg.baseBpm !== undefined) tabPitch.baseBpm = clampBpm(msg.baseBpm);

      applyToAllVideos();
      syncInjectedToggles();
      updateYtmControlsUI();
      const snap = getPlayerSnapshot();
      lastBroadcastKey = '';
      sendResponse({ ok: true, state: snap });
      return true;
    }

    if (msg.type === 'RESET_ALL') {
      tabPitch.active = false;
      tabPitch.transpose = 0;
      tabPitch.pitchHz = 440;
      tabPitch.baseBpm = 0;
      tabPitch.drmBlocked = false;
      applySpeedViaBridge(1.0);
      applyToAllVideos();
      syncInjectedToggles();
      updateYtmControlsUI();
      const snap = getPlayerSnapshot();
      lastBroadcastKey = '';
      sendResponse({ ok: true, state: snap });
      return true;
    }

    return false;
  });
})();
