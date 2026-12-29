// content.js — Lightweight preservesPitch enforcement, live player state API,
// and native-matching Cassette Pitch toggle inside YouTube's Playback speed menu.

(function () {
  'use strict';

  const MIN_RATE = 0.25;
  const MAX_RATE = 3.0;
  const MENU_ITEM_CLASS = 'ppyt-menu-item';
  const SPEED_LABEL_RE = /^(?:0[.,]25|0[.,]5|0[.,]75|1[.,]25|1[.,]5|1[.,]75|2(?:[.,]0+)?)\s*x?$/i;
  const SPEED_TITLE_RE = /playback speed|tốc độ phát|velocidade|velocidad|vitesse|wiedergabegeschwindigkeit|再生速度|재생 속도|播放速度|скорость воспроизведения/i;

  const state = {
    enabled: false,
    showMenuToggle: true,
    language: 'auto',
  };

  let observedMenus = new WeakMap();
  let pendingMenuScans = new WeakSet();
  let menuResizeTimer = null;
  let menuClickTimer = null;
  let isAdjustingMenuLayout = false;
  let lastBroadcastKey = '';

  function clampRate(rate) {
    const num = Number(rate);
    if (!Number.isFinite(num)) return 1.0;
    return Math.min(MAX_RATE, Math.max(MIN_RATE, Math.round(num * 100) / 100));
  }

  function resolveMenuLabel() {
    let lang = state.language;
    if (lang === 'auto') {
      const docLang = (document.documentElement.lang || navigator.language || 'en').toLowerCase();
      lang = docLang.startsWith('vi') ? 'vi' : 'en';
    }
    return lang === 'vi'
      ? {
          label: 'Pitch theo tốc độ',
          tooltip: 'Hiệu ứng băng cassette (preservesPitch = false). Bấm hoặc dùng Alt+Shift+P.',
        }
      : {
          label: 'Cassette Pitch',
          tooltip: 'Cassette tape effect (preservesPitch = false). Click or press Alt+Shift+P.',
        };
  }

  // ── Video control ──────────────────────────────────────────────────────────

  function applyToVideo(video) {
    if (!video || video.nodeName !== 'VIDEO') return;
    const target = !state.enabled;
    if (video.preservesPitch !== target) {
      video.preservesPitch = target;
      video.mozPreservesPitch = target;
      video.webkitPreservesPitch = target;
    }
  }

  function syncMainWorld() {
    try {
      if (document.documentElement) {
        document.documentElement.dataset.ppytEnabled = state.enabled ? '1' : '0';
      }
      document.dispatchEvent(
        new CustomEvent('ppyt:sync', {
          detail: JSON.stringify({ enabled: state.enabled }),
        })
      );
    } catch {
      // Ignore if document unavailable
    }
  }

  function applySpeedViaBridge(nextRate) {
    const reqId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    let bridgeAck = null;

    if (document.documentElement && document.documentElement.dataset.ppytBridge === '1') {
      const payload = JSON.stringify({
        reqId,
        rate: nextRate,
        enabled: state.enabled,
      });
      document.documentElement.dataset.ppytEnabled = state.enabled ? '1' : '0';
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
      return bridgeAck;
    }

    // Fallback when MAIN bridge hasn't loaded yet (e.g., right after extension reload before tab F5)
    const video = getPrimaryVideo();
    if (!video) return { ok: false };
    applyToVideo(video);
    if (Math.abs(video.playbackRate - nextRate) > 0.005) {
      video.playbackRate = nextRate;
    }
    applyToVideo(video);
    return { ok: true, ytSynced: false, playbackRate: clampRate(video.playbackRate) };
  }

  function applyToAllVideos() {
    syncMainWorld();
    document.querySelectorAll('video').forEach(applyToVideo);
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

  function getCleanTitle() {
    const raw = (document.title || '').trim();
    return raw
      .replace(/^\(\d+\)\s*/, '')
      .replace(/\s*-\s*YouTube(?:\s+Music)?$/i, '')
      .trim();
  }

  function getPlayerSnapshot() {
    const video = getPrimaryVideo();
    return {
      hasVideo: Boolean(video),
      playbackRate: video ? clampRate(video.playbackRate) : 1.0,
      paused: video ? video.paused : true,
      title: getCleanTitle(),
      isYouTubeMusic: location.hostname === 'music.youtube.com',
      preservesPitch: video ? Boolean(video.preservesPitch) : !state.enabled,
      enabled: state.enabled,
    };
  }

  function broadcastState(force) {
    const snap = getPlayerSnapshot();
    const key = `${snap.hasVideo}|${snap.playbackRate}|${snap.paused}|${snap.title}|${snap.enabled}`;
    if (!force && key === lastBroadcastKey) return;
    lastBroadcastKey = key;
    try {
      chrome.runtime.sendMessage({ type: 'PLAYER_STATE_CHANGED', state: snap }).catch(() => {});
    } catch {
      // Extension context may be invalidated during reload
    }
  }

  // ── Playback speed menu toggle injection ───────────────────────────────────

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

  function isPlaybackSpeedPanel(panel) {
    if (!panel || !panel.classList.contains('ytp-panel')) return false;

    // Signal A: modern YouTube variable-speed slider panel (unique to Playback speed, safe even without header back button)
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

    // Classic submenus always have a back button; never inject into the root Settings menu
    const hasBackButton = Boolean(panel.querySelector('.ytp-panel-back-button'));
    if (!hasBackButton) return false;

    // Signal B: classic radio-list speed options (locale-independent numeric check)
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

    // Signal C: localized header title fallback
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

  function toggleCassetteFromMenu(e) {
    e.preventDefault();
    e.stopPropagation();
    const next = !state.enabled;
    state.enabled = next;
    applyToAllVideos();
    syncInjectedToggles();
    broadcastState(true);
    chrome.storage.sync.set({ preservesPitchEnabled: next });
  }

  function buildMenuItem() {
    const copy = resolveMenuLabel();
    const row = document.createElement('div');
    row.className = MENU_ITEM_CLASS;
    row.setAttribute('role', 'menuitemcheckbox');
    row.setAttribute('aria-checked', String(state.enabled));
    row.setAttribute('tabindex', '0');
    row.setAttribute('data-ppyt-toggle', '1');
    row.title = copy.tooltip;

    const left = document.createElement('div');
    left.className = 'ppyt-row-left';

    const iconWrap = document.createElement('div');
    iconWrap.className = 'ppyt-icon';
    iconWrap.appendChild(createCassetteSvg());

    const label = document.createElement('span');
    label.className = 'ppyt-label';
    label.textContent = copy.label;

    left.append(iconWrap, label);

    const sw = document.createElement('span');
    sw.className = 'ppyt-switch';
    sw.setAttribute('aria-hidden', 'true');
    const thumb = document.createElement('span');
    thumb.className = 'ppyt-switch-thumb';
    sw.appendChild(thumb);

    row.append(left, sw);

    row.addEventListener('click', toggleCassetteFromMenu, true);
    row.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          toggleCassetteFromMenu(e);
        }
      },
      true
    );

    return row;
  }

  function syncInjectedToggles() {
    const copy = resolveMenuLabel();
    document.querySelectorAll(`.${MENU_ITEM_CLASS}`).forEach((row) => {
      if (!state.showMenuToggle) {
        row.remove();
        return;
      }
      row.setAttribute('aria-checked', String(state.enabled));
      row.title = copy.tooltip;
      const label = row.querySelector('.ppyt-label');
      if (label && label.textContent !== copy.label) {
        label.textContent = copy.label;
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

    // Compute exact required height from both scrollHeight and actual row bottom geometry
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
      // Discard only our own synchronous attribute mutations so YouTube's next resize is never missed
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

    // Fast path: when YouTube settings menu is closed (99.9% of watch time), do zero DOM work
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

      // For modern variable-speed panels, attach directly to .ytp-panel so YouTube's
      // slider/preset updates inside .ytp-panel-menu cannot wipe or reorder our toggle row.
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
        if (existing.getAttribute('aria-checked') !== String(state.enabled)) {
          existing.setAttribute('aria-checked', String(state.enabled));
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

  // ── Media & navigation listeners ───────────────────────────────────────────

  ['play', 'playing', 'loadedmetadata', 'ratechange', 'durationchange', 'pause'].forEach(
    (eventName) => {
      document.addEventListener(
        eventName,
        (e) => {
          if (e.target && e.target.nodeName === 'VIDEO') {
            applyToVideo(e.target);
            if (eventName === 'ratechange' || eventName === 'play' || eventName === 'pause') {
              broadcastState(false);
            }
          }
        },
        true // Capture phase required — media events do not bubble
      );
    }
  );

  // Lazy-hook YouTube settings menu and re-verify layout after native speed slider/preset interaction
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

  // Handshake if MAIN bridge initializes after isolated content script
  document.addEventListener('ppyt:bridge-ready', () => {
    syncMainWorld();
  });

  ['yt-navigate-finish', 'yt-player-updated', 'spfdone'].forEach((evt) => {
    document.addEventListener(evt, () => {
      applyToAllVideos();
      discoverSettingsMenus();
      broadcastState(false);
    });
  });

  // ── Storage & popup messaging ──────────────────────────────────────────────

  chrome.storage.sync.get(['preservesPitchEnabled', 'showMenuToggle', 'language'], (res) => {
    state.enabled = Boolean(res.preservesPitchEnabled);
    state.showMenuToggle = res.showMenuToggle !== false;
    state.language = res.language || 'auto';
    applyToAllVideos();
    discoverSettingsMenus();
    syncInjectedToggles();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    let shouldSyncMenu = false;

    if (changes.preservesPitchEnabled) {
      state.enabled = Boolean(changes.preservesPitchEnabled.newValue);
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
      }
    }
    if (changes.language) {
      state.language = changes.language.newValue || 'auto';
      shouldSyncMenu = true;
    }

    if (shouldSyncMenu) {
      syncInjectedToggles();
    }
  });

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg !== 'object') return false;

    if (msg.type === 'GET_PLAYER_STATE') {
      applyToAllVideos();
      sendResponse(getPlayerSnapshot());
      return true;
    }

    if (msg.type === 'SET_ENABLED') {
      state.enabled = Boolean(msg.enabled);
      applyToAllVideos();
      syncInjectedToggles();
      const snap = getPlayerSnapshot();
      lastBroadcastKey = `${snap.hasVideo}|${snap.playbackRate}|${snap.paused}|${snap.title}|${snap.enabled}`;
      sendResponse({ ok: true, state: snap });
      return true;
    }

    if (msg.type === 'SET_SPEED') {
      const nextRate = clampRate(msg.rate);
      const result = applySpeedViaBridge(nextRate);
      const snap = getPlayerSnapshot();
      lastBroadcastKey = `${snap.hasVideo}|${snap.playbackRate}|${snap.paused}|${snap.title}|${snap.enabled}`;
      sendResponse({ ok: Boolean(result && result.ok), ytSynced: Boolean(result && result.ytSynced), state: snap });
      return true;
    }

    return false;
  });
})();
