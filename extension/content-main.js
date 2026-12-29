// content-main.js — Runs in YouTube's MAIN world (MV3 world: "MAIN", zero extra permissions).
// 1. Guards HTMLMediaElement.prototype.preservesPitch while Cassette Effect is ON so YouTube
//    cannot silently reset pitch preservation during speed changes.
// 2. Calls YouTube's #movie_player.setPlaybackRate() so YouTube's native Playback speed UI stays synced.
// 3. Re-pushes SetPreservesPitch(false) via a synchronous true->false pulse (NO currentTime seek)
//    whenever speed changes or playback starts, preventing Chromium from sticking on preservesPitch=true
//    without causing keyframe seek stutter.

(function () {
  'use strict';

  const PITCH_PROPS = ['preservesPitch', 'mozPreservesPitch', 'webkitPreservesPitch'];
  const nativeSetters = {};
  const nativeGetters = {};

  let cassetteEnabled = false;
  let settleTimer = null;

  // Wrap pitch setters once so YouTube scripts cannot overwrite preservesPitch = false while ON
  for (const prop of PITCH_PROPS) {
    const desc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, prop);
    if (!desc || typeof desc.set !== 'function' || desc.configurable === false) continue;

    nativeSetters[prop] = desc.set;
    nativeGetters[prop] = desc.get;

    Object.defineProperty(HTMLMediaElement.prototype, prop, {
      configurable: true,
      enumerable: desc.enumerable,
      get() {
        return nativeGetters[prop] ? nativeGetters[prop].call(this) : undefined;
      },
      set(value) {
        const enforced = isEnabled() && this && this.nodeName === 'VIDEO' ? false : value;
        nativeSetters[prop].call(this, enforced);
      },
    });
  }

  function isEnabled() {
    const attr = document.documentElement && document.documentElement.dataset.ppytEnabled;
    if (attr === '1') return true;
    if (attr === '0') return false;
    return cassetteEnabled;
  }

  function readPitchNative(video) {
    if (nativeGetters.preservesPitch) {
      return Boolean(nativeGetters.preservesPitch.call(video));
    }
    return Boolean(video.preservesPitch);
  }

  function writePitchNative(video, preserve) {
    for (const prop of PITCH_PROPS) {
      if (nativeSetters[prop]) {
        nativeSetters[prop].call(video, preserve);
      } else if (prop in video) {
        try {
          video[prop] = preserve;
        } catch {
          // Ignore unsupported legacy prefixed property
        }
      }
    }
  }

  // Synchronous !preserve -> preserve transition guarantees Blink bypasses its
  // `if (preserves_pitch_ == value) return;` no-op and pushes SetPreservesPitch to WebMediaPlayer
  // without touching video.currentTime (zero seek stutter).
  function applyPitchNative(video, preserve, forcePulse) {
    if (!video || video.nodeName !== 'VIDEO') return;
    if (forcePulse) {
      writePitchNative(video, !preserve);
      writePitchNative(video, preserve);
      return;
    }
    if (readPitchNative(video) !== preserve) {
      writePitchNative(video, preserve);
    }
  }

  function applyPitchAll(forcePulse) {
    const preserve = !isEnabled();
    document.querySelectorAll('video').forEach((v) => applyPitchNative(v, preserve, forcePulse));
  }

  function schedulePitchSettle() {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      settleTimer = null;
      if (!isEnabled()) return;
      const target = getPrimaryVideo();
      if (target) {
        applyPitchNative(target, false, true);
      }
    }, 60);
  }

  function getPlayer() {
    return document.getElementById('movie_player') || document.querySelector('.html5-video-player');
  }

  function getPrimaryVideo() {
    const player = getPlayer();
    const pv = player && player.querySelector ? player.querySelector('video') : null;
    if (pv && pv.readyState > 0) return pv;

    const videos = Array.from(document.querySelectorAll('video'));
    if (videos.length === 0) return null;
    const playing = videos.find((v) => !v.paused && !v.ended && v.readyState > 1);
    return playing || videos[0];
  }

  function clampRate(rate) {
    const num = Number(rate);
    if (!Number.isFinite(num)) return 1.0;
    return Math.min(3.0, Math.max(0.25, Math.round(num * 100) / 100));
  }

  function parseDetail(evt) {
    if (!evt || !evt.detail) return null;
    try {
      return typeof evt.detail === 'string' ? JSON.parse(evt.detail) : evt.detail;
    } catch {
      return null;
    }
  }

  document.addEventListener('ppyt:sync', (evt) => {
    const data = parseDetail(evt);
    if (data && typeof data.enabled === 'boolean') {
      cassetteEnabled = data.enabled;
    } else {
      cassetteEnabled = isEnabled();
    }
    applyPitchAll(true);
  });

  document.addEventListener('ppyt:set-speed', (evt) => {
    const rawFallback = document.documentElement && document.documentElement.dataset.ppytReq;
    const data = parseDetail(evt) || (rawFallback ? parseDetail({ detail: rawFallback }) : null);
    if (!data) return;

    if (typeof data.enabled === 'boolean') {
      cassetteEnabled = data.enabled;
    } else {
      cassetteEnabled = isEnabled();
    }

    const enabled = isEnabled();
    const rate = clampRate(data.rate);
    const video = getPrimaryVideo();
    let ytSynced = false;

    if (video) {
      applyPitchNative(video, !enabled, enabled);
    }

    // Sync YouTube's internal player state & Settings -> Playback speed UI first
    const player = getPlayer();
    if (player && typeof player.setPlaybackRate === 'function') {
      try {
        player.setPlaybackRate(rate);
        if (video && Math.abs(video.playbackRate - rate) <= 0.005) {
          ytSynced = true;
        }
      } catch {
        // Fallback to direct video.playbackRate below
      }
    }

    // If YouTube snapped or refused an intermediate/non-preset speed, force exact rate on <video>
    if (video && Math.abs(video.playbackRate - rate) > 0.005) {
      video.playbackRate = rate;
    }

    if (video) {
      applyPitchNative(video, !enabled, enabled);
      if (enabled) {
        schedulePitchSettle(video);
      }
    }

    const resultJson = JSON.stringify({
      reqId: data.reqId,
      ok: Boolean(video),
      ytSynced,
      playbackRate: video ? clampRate(video.playbackRate) : rate,
      preservesPitch: video ? readPitchNative(video) : !enabled,
    });
    if (document.documentElement) {
      document.documentElement.dataset.ppytRes = resultJson;
    }
    document.dispatchEvent(new CustomEvent('ppyt:speed-result', { detail: resultJson }));
  });

  // Re-assert preservesPitch across native YouTube speed changes and source swaps (zero seek)
  document.addEventListener(
    'ratechange',
    (e) => {
      const video = e.target;
      if (!video || video.nodeName !== 'VIDEO' || !isEnabled()) return;
      applyPitchNative(video, false, false);
      schedulePitchSettle(video);
    },
    true
  );

  ['play', 'playing', 'loadedmetadata', 'loadeddata', 'durationchange'].forEach((evtName) => {
    document.addEventListener(
      evtName,
      (e) => {
        if (e.target && e.target.nodeName === 'VIDEO' && isEnabled()) {
          applyPitchNative(e.target, false, evtName === 'loadedmetadata' || evtName === 'playing');
        }
      },
      true
    );
  });

  // Signal isolated-world content.js that MAIN bridge is live
  if (document.documentElement) {
    document.documentElement.dataset.ppytBridge = '1';
  }
  document.dispatchEvent(new CustomEvent('ppyt:bridge-ready'));
})();
