// content-main.js — Runs in YouTube / YouTube Music MAIN world (MV3 world: "MAIN").
// Strict 3-state engine isolation (click-free, zero audio pops):
//   'off'       -> Completely idle. Zero preservesPitch interception, zero timers.
//   'cassette'  -> Standard mode ON: locks preservesPitch = false (no 16ms gaps, no mid-drag flips).
//   'transpose' -> Advanced mode ON: locks preservesPitch = true so speed changes tempo only.
// Also syncs speed with #movie_player.setPlaybackRate() and persists non-1x speed across track skips on YTM.

(function () {
  'use strict';

  const PITCH_PROPS = ['preservesPitch', 'mozPreservesPitch', 'webkitPreservesPitch'];
  const IS_YTM = location.hostname === 'music.youtube.com';
  const nativeSetters = {};
  const nativeGetters = {};

  let activeEngine = 'off'; // 'off' | 'cassette' | 'transpose'
  let ytmDesiredRate = null;
  let isApplyingYtmRate = false;
  let resumeSettleTimer = null;
  let wasPaused = false;

  function normalizeEngine(val) {
    if (val === 'cassette' || val === 'transpose') return val;
    return 'off';
  }

  function getActiveEngine() {
    const attr = document.documentElement && document.documentElement.dataset.ppytEngine;
    if (attr === 'off' || attr === 'cassette' || attr === 'transpose') {
      return attr;
    }
    return activeEngine;
  }

  // Wrap pitch setters once; pass-through untouched when engine === 'off'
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
        let enforced = value;
        if (this && this.nodeName === 'VIDEO') {
          const eng = getActiveEngine();
          if (eng === 'cassette') {
            enforced = false;
          } else if (eng === 'transpose') {
            enforced = true;
          }
        }
        nativeSetters[prop].call(this, enforced);
      },
    });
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

  // Synchronous !preserve -> preserve pulse (0ms gap, zero audible click) used ONLY on
  // mode transitions or post-pause resume, NEVER repeatedly during speed slider drags.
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

  function clearResumeTimer() {
    if (resumeSettleTimer !== null) {
      clearTimeout(resumeSettleTimer);
      resumeSettleTimer = null;
    }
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

  // Single click-free synchronous settle ONLY after pause->play or new media load in Cassette mode
  function scheduleCassetteResumeSettle(video) {
    clearResumeTimer();
    if (getActiveEngine() !== 'cassette') return;
    resumeSettleTimer = setTimeout(() => {
      resumeSettleTimer = null;
      if (getActiveEngine() !== 'cassette') return;
      const target = video && video.isConnected ? video : getPrimaryVideo();
      if (target && !target.paused) {
        applyPitchNative(target, false, true);
      }
    }, 80);
  }

  function transitionEngine(nextEngine) {
    const prev = activeEngine;
    const next = normalizeEngine(nextEngine);
    activeEngine = next;
    clearResumeTimer();

    if (next === 'off') {
      // Only restore preservesPitch = true if leaving Cassette mode or a video is still false
      const videos = document.querySelectorAll('video');
      videos.forEach((v) => {
        if (prev === 'cassette' || readPitchNative(v) === false) {
          applyPitchNative(v, true, true);
        }
      });
      return;
    }

    const desiredPreserve = next === 'transpose'; // false for 'cassette', true for 'transpose'
    const shouldPulse = prev !== next;
    document.querySelectorAll('video').forEach((v) => applyPitchNative(v, desiredPreserve, shouldPulse));
    if (shouldPulse && next === 'cassette') {
      const primary = getPrimaryVideo();
      if (primary && !primary.paused) {
        scheduleCassetteResumeSettle(primary);
      }
    }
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

  function enforceYtmDesiredRate(video) {
    if (!IS_YTM || ytmDesiredRate === null || !video || video.nodeName !== 'VIDEO') return;
    if (isApplyingYtmRate) return;
    if (Math.abs(video.playbackRate - ytmDesiredRate) <= 0.005) return;

    isApplyingYtmRate = true;
    try {
      const player = getPlayer();
      if (player && typeof player.setPlaybackRate === 'function') {
        try {
          player.setPlaybackRate(ytmDesiredRate);
        } catch {
          // Direct fallback below
        }
      }
      if (Math.abs(video.playbackRate - ytmDesiredRate) > 0.005) {
        video.playbackRate = ytmDesiredRate;
      }
    } finally {
      isApplyingYtmRate = false;
    }
  }

  document.addEventListener('ppyt:sync', (evt) => {
    const data = parseDetail(evt);
    const next = data && data.engine ? normalizeEngine(data.engine) : getActiveEngine();
    transitionEngine(next);
  });

  document.addEventListener('ppyt:set-speed', (evt) => {
    const rawFallback = document.documentElement && document.documentElement.dataset.ppytReq;
    const data = parseDetail(evt) || (rawFallback ? parseDetail({ detail: rawFallback }) : null);
    if (!data) return;

    if (data.engine) {
      activeEngine = normalizeEngine(data.engine);
    }

    const eng = getActiveEngine();
    const rate = clampRate(data.rate);
    const video = getPrimaryVideo();
    let ytSynced = false;

    if (IS_YTM) {
      // Only guard YTM speed when user actively chooses non-1.0x; reset to 1.0x returns to idle
      ytmDesiredRate = Math.abs(rate - 1.0) > 0.005 ? rate : null;
    }

    // Ensure preservesPitch matches engine WITHOUT pulsing mid-drag (zero click/pop)
    if (video && eng !== 'off') {
      applyPitchNative(video, eng === 'transpose', false);
    }

    const player = getPlayer();
    isApplyingYtmRate = true;
    try {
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

      if (video && Math.abs(video.playbackRate - rate) > 0.005) {
        video.playbackRate = rate;
      }
    } finally {
      isApplyingYtmRate = false;
    }

    if (video && eng !== 'off') {
      applyPitchNative(video, eng === 'transpose', false);
    }

    const resultJson = JSON.stringify({
      reqId: data.reqId,
      ok: Boolean(video),
      ytSynced,
      playbackRate: video ? clampRate(video.playbackRate) : rate,
      preservesPitch: video ? readPitchNative(video) : eng !== 'cassette',
    });
    if (document.documentElement) {
      document.documentElement.dataset.ppytRes = resultJson;
    }
    document.dispatchEvent(new CustomEvent('ppyt:speed-result', { detail: resultJson }));
  });

  // Never pulse preservesPitch on ratechange (avoids clicking/popping during speed adjustments)
  document.addEventListener(
    'ratechange',
    (e) => {
      const video = e.target;
      if (!video || video.nodeName !== 'VIDEO') return;

      if (IS_YTM && ytmDesiredRate !== null && !isApplyingYtmRate) {
        if (Math.abs(video.playbackRate - ytmDesiredRate) > 0.005) {
          enforceYtmDesiredRate(video);
        }
      }

      const eng = getActiveEngine();
      if (eng === 'off') return;
      applyPitchNative(video, eng === 'transpose', false);
    },
    true
  );

  document.addEventListener(
    'pause',
    (e) => {
      if (e.target && e.target.nodeName === 'VIDEO') {
        wasPaused = true;
        clearResumeTimer();
      }
    },
    true
  );

  ['loadstart', 'loadedmetadata', 'loadeddata', 'durationchange', 'play', 'playing', 'seeked'].forEach(
    (evtName) => {
      document.addEventListener(
        evtName,
        (e) => {
          const video = e.target;
          if (!video || video.nodeName !== 'VIDEO') return;

          if (IS_YTM && ytmDesiredRate !== null) {
            enforceYtmDesiredRate(video);
          }

          const eng = getActiveEngine();
          if (eng === 'off') return;

          const desiredPreserve = eng === 'transpose';
          if (evtName === 'loadedmetadata') {
            applyPitchNative(video, desiredPreserve, true);
            if (eng === 'cassette') scheduleCassetteResumeSettle(video);
          } else if (evtName === 'playing') {
            const resuming = wasPaused;
            wasPaused = false;
            applyPitchNative(video, desiredPreserve, resuming && eng === 'cassette');
            if (resuming && eng === 'cassette') {
              scheduleCassetteResumeSettle(video);
            }
          } else {
            applyPitchNative(video, desiredPreserve, false);
          }
        },
        true
      );
    }
  );

  if (document.documentElement) {
    document.documentElement.dataset.ppytBridge = '1';
    document.documentElement.dataset.ppytEngine = 'off';
  }
  document.dispatchEvent(new CustomEvent('ppyt:bridge-ready'));
})();
