// GamesPark — Shared Mobile & Tablet Horizontal (Landscape) Mode Runtime
// Classic IIFE compatible with both ES module and classic script games.
// Exposes window.GamesParkLandscape = {
//   isRotated, isTouchDevice, getFormFactor, getStageSize,
//   mapPointer, requestLandscapeLock, onChange, refresh
// }.

(function () {
  'use strict';

  if (window.GamesParkLandscape) {
    if (typeof window.GamesParkLandscape.refresh === 'function') {
      window.GamesParkLandscape.refresh();
    }
    return;
  }

  const root = document.documentElement;
  const listeners = new Set();

  let state = {
    active: false,
    rotated: false,
    formFactor: 'desktop',
    viewportW: 0,
    viewportH: 0,
    stageW: 0,
    stageH: 0,
  };

  let inApply = false;
  let dispatchingResize = false;
  let lockAttempted = false;
  let postMessageTimer = null;

  function safeMatchMedia(query) {
    try {
      return Boolean(window.matchMedia && window.matchMedia(query).matches);
    } catch {
      return false;
    }
  }

  function readViewportSize() {
    const vv = window.visualViewport;
    if (vv && vv.width > 0 && vv.height > 0 && Math.abs((vv.scale || 1) - 1) < 0.05) {
      return {
        vw: Math.max(1, Math.round(vv.width)),
        vh: Math.max(1, Math.round(vv.height)),
      };
    }
    const vw = Math.max(
      1,
      Math.round(window.innerWidth || root.clientWidth || 1)
    );
    const vh = Math.max(
      1,
      Math.round(window.innerHeight || root.clientHeight || 1)
    );
    return { vw, vh };
  }

  function computeIsTouchDevice(vw, vh) {
    const coarse = safeMatchMedia('(pointer: coarse)');
    const noHover = safeMatchMedia('(hover: none)');
    const fineHover = safeMatchMedia('(pointer: fine) and (hover: hover)');
    const nav = typeof navigator !== 'undefined' ? navigator : null;
    const ua = (nav && nav.userAgent) || '';
    const maxTouch = nav && typeof nav.maxTouchPoints === 'number' ? nav.maxTouchPoints : 0;
    const hasTouch = maxTouch > 0 || 'ontouchstart' in window;
    const isMobileUA = /Android|iPhone|iPad|iPod|Mobile|Tablet|Silk|Kindle/i.test(ua);
    const isIPadOS = Boolean(nav && nav.platform === 'MacIntel' && maxTouch > 1);
    const minSide = Math.min(vw, vh);
    const maxSide = Math.max(vw, vh);
    const narrowOrMobileViewport =
      minSide <= 900 && ((vw <= 1024 && vh > vw) || vh <= 540);

    if (coarse || noHover || isMobileUA || isIPadOS || narrowOrMobileViewport) {
      return true;
    }
    if (hasTouch && (!fineHover || maxSide <= 1366)) {
      return true;
    }
    return false;
  }

  function computeFormFactor(touch, vw, vh) {
    if (!touch) return 'desktop';
    const logicalW = Math.max(vw, vh);
    const logicalH = Math.min(vw, vh);
    if (logicalH <= 520 || logicalW <= 940) {
      return 'phone';
    }
    return 'tablet';
  }

  function postStateToParent() {
    try {
      if (window.self === window.top || !window.parent) return;
      const targetOrigin =
        window.location && window.location.origin && window.location.origin !== 'null'
          ? window.location.origin
          : '*';
      window.parent.postMessage(
        {
          type: 'GAMESPARK_LANDSCAPE_STATE',
          active: state.active,
          rotated: state.rotated,
          formFactor: state.formFactor,
          stageWidth: state.stageW,
          stageHeight: state.stageH,
        },
        targetOrigin
      );
    } catch {
      // Ignore cross-origin or restricted parent messaging failures
    }
  }

  function scheduleParentPost() {
    if (postMessageTimer) clearTimeout(postMessageTimer);
    postMessageTimer = setTimeout(() => {
      postMessageTimer = null;
      postStateToParent();
    }, 0);
  }

  function applyState(emitResizeIfChanged) {
    if (inApply) return state;
    inApply = true;

    try {
      const { vw, vh } = readViewportSize();
      const active = computeIsTouchDevice(vw, vh);
      const rotated = active && vh > vw;
      const formFactor = computeFormFactor(active, vw, vh);
      const stageW = rotated ? vh : vw;
      const stageH = rotated ? vw : vh;

      const changed =
        active !== state.active ||
        rotated !== state.rotated ||
        formFactor !== state.formFactor ||
        stageW !== state.stageW ||
        stageH !== state.stageH;

      state = {
        active,
        rotated,
        formFactor,
        viewportW: vw,
        viewportH: vh,
        stageW,
        stageH,
      };

      if (active) {
        root.classList.add('gp-landscape-active');
        root.classList.toggle('gp-landscape-rotated', rotated);
        root.setAttribute('data-gp-landscape', rotated ? 'rotated' : 'native');
        root.setAttribute('data-gp-form', formFactor);
        root.setAttribute('data-gp-touch', 'true');
        root.style.setProperty('--gp-stage-w', `${stageW}px`);
        root.style.setProperty('--gp-stage-h', `${stageH}px`);
        root.style.setProperty('--gp-vw', `${stageW}px`);
        root.style.setProperty('--gp-vh', `${stageH}px`);
      } else {
        root.classList.remove('gp-landscape-active', 'gp-landscape-rotated');
        root.setAttribute('data-gp-landscape', 'off');
        root.setAttribute('data-gp-form', 'desktop');
        root.removeAttribute('data-gp-touch');
        root.style.removeProperty('--gp-stage-w');
        root.style.removeProperty('--gp-stage-h');
        root.style.removeProperty('--gp-vw');
        root.style.removeProperty('--gp-vh');
      }

      if (changed) {
        scheduleParentPost();
        for (const cb of listeners) {
          try {
            cb({ ...state });
          } catch {
            // Keep other subscribers running
          }
        }
        if (emitResizeIfChanged && !dispatchingResize) {
          dispatchingResize = true;
          try {
            window.dispatchEvent(new Event('resize'));
          } finally {
            dispatchingResize = false;
          }
        }
      }
    } finally {
      inApply = false;
    }

    return state;
  }

  function isRotated() {
    return state.rotated;
  }

  function isTouchDevice() {
    return state.active;
  }

  function getFormFactor() {
    return state.formFactor;
  }

  function getStageSize(el) {
    if (state.stageW <= 0 || state.stageH <= 0) {
      applyState(false);
    }

    if (el && typeof el.clientWidth === 'number' && typeof el.clientHeight === 'number') {
      const cw = Math.round(el.clientWidth);
      const ch = Math.round(el.clientHeight);
      if (cw > 0 && ch > 0) {
        if (state.rotated && ch > cw) {
          return { width: state.stageW, height: state.stageH };
        }
        return { width: cw, height: ch };
      }
    }

    return {
      width: state.stageW || Math.max(1, Math.round(window.innerWidth || 1)),
      height: state.stageH || Math.max(1, Math.round(window.innerHeight || 1)),
    };
  }

  function mapPointer(el, clientX, clientY) {
    let cx = clientX;
    let cy = clientY;
    if (clientX && typeof clientX === 'object') {
      cx = clientX.clientX;
      cy = clientX.clientY;
    }

    if (!el || typeof el.getBoundingClientRect !== 'function') {
      return { x: Number(cx) || 0, y: Number(cy) || 0 };
    }

    const rect = el.getBoundingClientRect();
    const fallbackSize = getStageSize(el);

    if (!state.rotated) {
      const logicalW = el.clientWidth || rect.width || fallbackSize.width || 1;
      const logicalH = el.clientHeight || rect.height || fallbackSize.height || 1;
      const scaleX = rect.width > 0 ? logicalW / rect.width : 1;
      const scaleY = rect.height > 0 ? logicalH / rect.height : 1;
      return {
        x: (cx - rect.left) * scaleX,
        y: (cy - rect.top) * scaleY,
      };
    }

    const logicalW = el.clientWidth || fallbackSize.width || rect.height || 1;
    const logicalH = el.clientHeight || fallbackSize.height || rect.width || 1;
    return {
      x: (cy - rect.top) * (logicalW / (rect.height || 1)),
      y: (rect.right - cx) * (logicalH / (rect.width || 1)),
    };
  }

  function tryLockOrientation() {
    try {
      const orientation = window.screen && window.screen.orientation;
      if (orientation && typeof orientation.lock === 'function') {
        const result = orientation.lock('landscape');
        if (result && typeof result.catch === 'function') {
          return result.catch(() => {});
        }
      }
    } catch {
      // Orientation lock is unsupported or denied in this context
    }
    return Promise.resolve();
  }

  function tryRequestFullscreen() {
    try {
      const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
      if (fsEl) return Promise.resolve();
      const target = document.documentElement;
      if (typeof target.requestFullscreen === 'function') {
        return target.requestFullscreen({ navigationUI: 'hide' }).catch(() =>
          target.requestFullscreen().catch(() => {})
        );
      }
      if (typeof target.webkitRequestFullscreen === 'function') {
        target.webkitRequestFullscreen();
      }
    } catch {
      // Fullscreen unavailable or rejected
    }
    return Promise.resolve();
  }

  function requestLandscapeLock() {
    if (!state.active) return Promise.resolve();

    let embedded = false;
    try {
      embedded = window.self !== window.top;
    } catch {
      embedded = true;
    }

    if (embedded) {
      try {
        const targetOrigin =
          window.location && window.location.origin && window.location.origin !== 'null'
            ? window.location.origin
            : '*';
        window.parent.postMessage({ type: 'GAMESPARK_REQUEST_LANDSCAPE' }, targetOrigin);
      } catch {
        // Ignore restricted iframe messaging
      }
      return tryLockOrientation();
    }

    return tryRequestFullscreen().then(() => tryLockOrientation());
  }

  function onChange(cb) {
    if (typeof cb !== 'function') return () => {};
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  }

  function isPlayStartTarget(target) {
    if (!target || typeof target.closest !== 'function') return false;
    if (
      target.closest(
        '#btn-hub, .standalone-hub-link, .hud-hub-btn, .hud-btn--hub, .gp-pwa-banner, #gp-pwa-modal, .dev-watermark'
      )
    ) {
      return false;
    }
    return Boolean(
      target.closest(
        '[data-ga-ui="start"], [data-ga-ui="resume"], #btn-start, #btn-play, #start-btn, .btn-primary, .start-btn, canvas'
      )
    );
  }

  function handleOneTimeGesture(event) {
    if (lockAttempted || !state.active) return;
    if (!isPlayStartTarget(event.target)) return;
    lockAttempted = true;
    window.removeEventListener('pointerdown', handleOneTimeGesture, true);
    if (state.rotated) {
      requestLandscapeLock();
    }
  }

  function handleViewportChange() {
    if (dispatchingResize) return;
    applyState(true);
  }

  applyState(false);

  window.addEventListener('resize', handleViewportChange, { passive: true });
  window.addEventListener('orientationchange', () => {
    applyState(true);
    setTimeout(() => applyState(true), 120);
  });
  document.addEventListener('fullscreenchange', () => {
    applyState(true);
    setTimeout(() => applyState(true), 100);
  });
  document.addEventListener('webkitfullscreenchange', () => {
    applyState(true);
    setTimeout(() => applyState(true), 100);
  });

  if (window.visualViewport && typeof window.visualViewport.addEventListener === 'function') {
    window.visualViewport.addEventListener('resize', handleViewportChange, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        applyState(true);
        postStateToParent();
      },
      { once: true }
    );
  } else {
    postStateToParent();
  }

  window.addEventListener('load', () => {
    applyState(true);
    postStateToParent();
  });

  window.addEventListener('pointerdown', handleOneTimeGesture, {
    capture: true,
    passive: true,
  });

  window.GamesParkLandscape = {
    isRotated,
    isTouchDevice,
    getFormFactor,
    getStageSize,
    mapPointer,
    requestLandscapeLock,
    onChange,
    refresh: () => applyState(true),
  };
})();
