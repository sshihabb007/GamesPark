// GamesPark — Shared Mobile & Tablet Horizontal (Landscape) Mode & Phone Circle D-Pad Runtime
// Classic IIFE compatible with both ES module and classic script games.
// Optional script attribute: data-gp-mode="dpad-only" enables the phone Circle D-Pad without forcing rotation.
// Exposes window.GamesParkLandscape = {
//   isRotated, isTouchDevice, getFormFactor, getStageSize, getSafePlayInsets,
//   mapPointer, requestLandscapeLock, mountCircleDpad, onChange, refresh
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
  const scriptEl =
    document.currentScript ||
    document.querySelector('script[src*="landscape-mode.js"]');
  const dpadOnlyMode = Boolean(
    scriptEl && scriptEl.getAttribute('data-gp-mode') === 'dpad-only'
  );

  const listeners = new Set();

  const SAFE_INSETS_ZERO = Object.freeze({ top: 0, bottom: 0, left: 0, right: 0 });
  const SAFE_INSETS_PHONE = Object.freeze({ top: 48, bottom: 132, left: 152, right: 176 });
  const SAFE_INSETS_TABLET = Object.freeze({ top: 56, bottom: 156, left: 196, right: 230 });

  const SYNTH_POINTER_IDS = Object.freeze({
    left: 9101,
    right: 9102,
    up: 9103,
    down: 9104,
  });

  const DIR_SELECTORS = Object.freeze({
    left: '[data-touch="left"], [data-action="left"], [data-control="left"], #btn-touch-slow, [data-ga-action="steer-left"]',
    right: '[data-touch="right"], [data-action="right"], [data-control="right"], #btn-touch-surge, [data-ga-action="steer-right"]',
    down: '[data-touch="down"], [data-touch="crouch"], [data-action="down"]',
    up: '[data-touch="up"]',
  });

  let state = {
    active: false,
    rotated: false,
    formFactor: 'desktop',
    dpadOnly: dpadOnlyMode,
    viewportW: 0,
    viewportH: 0,
    stageW: 0,
    stageH: 0,
  };

  let inApply = false;
  let dispatchingResize = false;
  let lockAttempted = false;
  let postMessageTimer = null;

  const mountedDpads = new Set();
  let autoDpadController = null;
  let dpadMountObserver = null;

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
    const vw = Math.max(1, Math.round(window.innerWidth || root.clientWidth || 1));
    const vh = Math.max(1, Math.round(window.innerHeight || root.clientHeight || 1));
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

  function isPhoneDpadEnabled() {
    return state.active && state.formFactor === 'phone';
  }

  function postStateToParent() {
    if (dpadOnlyMode) return;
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
    if (dpadOnlyMode) return;
    if (postMessageTimer) clearTimeout(postMessageTimer);
    postMessageTimer = setTimeout(() => {
      postMessageTimer = null;
      postStateToParent();
    }, 0);
  }

  function releaseAllMountedDpads() {
    for (const ctrl of mountedDpads) {
      try {
        ctrl.releaseAll();
      } catch {
        // Ignore teardown failures
      }
    }
  }

  function syncMountedDpads() {
    const phoneMode = isPhoneDpadEnabled();
    for (const ctrl of mountedDpads) {
      try {
        ctrl.setActive(phoneMode);
      } catch {
        // Keep other controllers synced
      }
    }
  }

  function applyState(emitResizeIfChanged) {
    if (inApply) return state;
    inApply = true;

    try {
      const { vw, vh } = readViewportSize();
      const active = computeIsTouchDevice(vw, vh);
      const rotated = !dpadOnlyMode && active && vh > vw;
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
        dpadOnly: dpadOnlyMode,
        viewportW: vw,
        viewportH: vh,
        stageW,
        stageH,
      };

      if (dpadOnlyMode) {
        const phoneDpad = active && formFactor === 'phone';
        root.classList.remove('gp-landscape-active', 'gp-landscape-rotated');
        root.classList.toggle('gp-dpad-phone', phoneDpad);
        root.setAttribute('data-gp-landscape', 'dpad-only');
        root.setAttribute('data-gp-form', formFactor);
        if (active) {
          root.setAttribute('data-gp-touch', 'true');
        } else {
          root.removeAttribute('data-gp-touch');
        }
        root.style.removeProperty('--gp-stage-w');
        root.style.removeProperty('--gp-stage-h');
        root.style.removeProperty('--gp-vw');
        root.style.removeProperty('--gp-vh');
      } else if (active) {
        root.classList.add('gp-landscape-active');
        root.classList.toggle('gp-landscape-rotated', rotated);
        root.classList.toggle('gp-dpad-phone', formFactor === 'phone');
        root.setAttribute('data-gp-landscape', rotated ? 'rotated' : 'native');
        root.setAttribute('data-gp-form', formFactor);
        root.setAttribute('data-gp-touch', 'true');
        root.style.setProperty('--gp-stage-w', `${stageW}px`);
        root.style.setProperty('--gp-stage-h', `${stageH}px`);
        root.style.setProperty('--gp-vw', `${stageW}px`);
        root.style.setProperty('--gp-vh', `${stageH}px`);
      } else {
        root.classList.remove('gp-landscape-active', 'gp-landscape-rotated', 'gp-dpad-phone');
        root.setAttribute('data-gp-landscape', 'off');
        root.setAttribute('data-gp-form', 'desktop');
        root.removeAttribute('data-gp-touch');
        root.style.removeProperty('--gp-stage-w');
        root.style.removeProperty('--gp-stage-h');
        root.style.removeProperty('--gp-vw');
        root.style.removeProperty('--gp-vh');
      }

      if (changed) {
        releaseAllMountedDpads();
        syncAutoCircleDpad();
        syncMountedDpads();
        scheduleParentPost();
        for (const cb of listeners) {
          try {
            cb({ ...state });
          } catch {
            // Keep other subscribers running
          }
        }
        if (!dpadOnlyMode && emitResizeIfChanged && !dispatchingResize) {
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

  function getSafePlayInsets() {
    if (dpadOnlyMode || !state.active) {
      return { ...SAFE_INSETS_ZERO };
    }
    if (state.formFactor === 'phone') {
      return { ...SAFE_INSETS_PHONE };
    }
    if (state.formFactor === 'tablet') {
      return { ...SAFE_INSETS_TABLET };
    }
    return { ...SAFE_INSETS_ZERO };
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

  // =========================================================================
  // Shared Phone Circle D-Pad Widget & Synthetic PointerEvent Bridge
  // =========================================================================
  function dispatchSyntheticButtonPointer(btn, type, dir) {
    if (!btn) return;
    const pid = SYNTH_POINTER_IDS[dir] || 9100;
    const isDown = type === 'pointerdown';
    let evt = null;
    try {
      if (typeof PointerEvent === 'function') {
        evt = new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: pid,
          pointerType: 'touch',
          isPrimary: false,
          button: 0,
          buttons: isDown ? 1 : 0,
          width: 24,
          height: 24,
          pressure: isDown ? 0.5 : 0,
        });
      }
    } catch {
      evt = null;
    }
    if (!evt) {
      evt = new Event(type, { bubbles: true, cancelable: true });
      try {
        evt.pointerId = pid;
        evt.pointerType = 'touch';
      } catch {
        // Ignore non-extensible event fallback
      }
    }
    try {
      btn.dispatchEvent(evt);
    } catch {
      // Never allow consumer handler exceptions to freeze D-Pad state
    }
  }

  function resolveDirectionsFromVector(dx, dy, radius, mode, deadzone) {
    const dist = Math.hypot(dx, dy);
    const r = radius > 0 ? radius : 57;
    const norm = dist / r;
    if (norm < deadzone) {
      return { left: false, right: false, up: false, down: false };
    }

    if (mode === '4way') {
      const ux = dx / (dist || 1);
      const uy = dy / (dist || 1);
      return {
        left: ux < -0.38,
        right: ux > 0.38,
        up: uy < -0.38,
        down: uy > 0.38,
      };
    }

    if (mode === '3way-down') {
      const nx = dx / r;
      const ny = dy / r;
      const down = ny > 0.42 && ny > Math.abs(nx) * 0.55;
      const left = nx < -0.22 && !(ny > 0.68 && Math.abs(nx) < 0.28);
      const right = nx > 0.22 && !(ny > 0.68 && Math.abs(nx) < 0.28);
      return { left, right, up: false, down };
    }

    return {
      left: dx < -r * deadzone,
      right: dx > r * deadzone,
      up: false,
      down: false,
    };
  }

  function buildCircleDpadMarkup(mode) {
    const hasDown = mode === '3way-down' || mode === '4way';
    const hasUp = mode === '4way';
    return (
      '<span class="gp-dpad-ring" aria-hidden="true"></span>' +
      '<span class="gp-dpad-wedge gp-dpad-wedge--left" aria-hidden="true"></span>' +
      '<span class="gp-dpad-wedge gp-dpad-wedge--right" aria-hidden="true"></span>' +
      (hasUp ? '<span class="gp-dpad-wedge gp-dpad-wedge--up" aria-hidden="true"></span>' : '') +
      (hasDown ? '<span class="gp-dpad-wedge gp-dpad-wedge--down" aria-hidden="true"></span>' : '') +
      '<span class="gp-dpad-arrow gp-dpad-arrow--left" aria-hidden="true">◀</span>' +
      '<span class="gp-dpad-arrow gp-dpad-arrow--right" aria-hidden="true">▶</span>' +
      (hasUp ? '<span class="gp-dpad-arrow gp-dpad-arrow--up" aria-hidden="true">▲</span>' : '') +
      (hasDown ? '<span class="gp-dpad-arrow gp-dpad-arrow--down" aria-hidden="true">▼</span>' : '') +
      '<span class="gp-dpad-puck" aria-hidden="true"></span>'
    );
  }

  function mountCircleDpad(options) {
    const opts = options && typeof options === 'object' ? options : {};
    const container = opts.container;
    if (!container) return null;

    const buttons = opts.buttons || {};
    const inferredMode =
      opts.mode ||
      (buttons.up && buttons.down
        ? '4way'
        : buttons.down
          ? '3way-down'
          : '2way');
    const deadzone =
      typeof opts.deadzone === 'number' && opts.deadzone >= 0.05 && opts.deadzone <= 0.45
        ? opts.deadzone
        : 0.15;
    const onDirection = typeof opts.onDirection === 'function' ? opts.onDirection : null;

    const existing = container.querySelector('.gp-circle-dpad');
    if (existing && existing.__gpController) {
      return existing.__gpController;
    }

    const dpadEl = document.createElement('div');
    dpadEl.className = 'gp-circle-dpad';
    dpadEl.setAttribute('data-gp-dpad-mode', inferredMode);
    dpadEl.setAttribute('role', 'group');
    dpadEl.setAttribute('aria-label', opts.ariaLabel || 'Directional pad');
    dpadEl.innerHTML = buildCircleDpadMarkup(inferredMode);

    const puckEl = dpadEl.querySelector('.gp-dpad-puck');
    const sourceButtons = ['left', 'right', 'up', 'down']
      .map((dir) => buttons[dir])
      .filter(Boolean);

    const savedButtonMeta = sourceButtons.map((btn) => ({
      btn,
      ariaHidden: btn.getAttribute('aria-hidden'),
      tabIndex: btn.getAttribute('tabindex'),
    }));

    let isEnabled = false;
    let activePointerId = null;
    let activeDirs = { left: false, right: false, up: false, down: false };

    function setPuckOffset(tx, ty) {
      if (!puckEl) return;
      puckEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
    }

    function applyDirections(nextDirs) {
      const prev = { ...activeDirs };
      let anyEdgePressed = false;
      const dirs = ['left', 'right', 'up', 'down'];
      for (let i = 0; i < dirs.length; i += 1) {
        const dir = dirs[i];
        const nextVal = Boolean(nextDirs[dir]);
        if (nextVal !== activeDirs[dir]) {
          activeDirs[dir] = nextVal;
          dpadEl.setAttribute(`data-dir-${dir}`, String(nextVal));
          if (buttons[dir]) {
            dispatchSyntheticButtonPointer(
              buttons[dir],
              nextVal ? 'pointerdown' : 'pointerup',
              dir
            );
          }
          if (nextVal) anyEdgePressed = true;
        }
      }

      if (onDirection) {
        try {
          onDirection({ ...activeDirs }, prev);
        } catch {
          // Ignore callback errors
        }
      }

      if (anyEdgePressed && window.GamesParkHaptics && typeof window.GamesParkHaptics.vibrate === 'function') {
        window.GamesParkHaptics.vibrate(8);
      }
    }

    function releaseAll() {
      activePointerId = null;
      dpadEl.classList.remove('is-active');
      setPuckOffset(0, 0);
      applyDirections({ left: false, right: false, up: false, down: false });
    }

    function updateFromPointer(clientX, clientY) {
      const pt = mapPointer(dpadEl, clientX, clientY);
      const w = dpadEl.clientWidth || 114;
      const h = dpadEl.clientHeight || 114;
      const cx = w / 2;
      const cy = h / 2;
      const radius = Math.min(cx, cy) || 57;
      const dx = pt.x - cx;
      const dy = pt.y - cy;
      const dist = Math.hypot(dx, dy);
      const maxTravel = radius * 0.44;
      const clampedScale = dist > maxTravel && dist > 0 ? maxTravel / dist : 1;
      setPuckOffset(dx * clampedScale, dy * clampedScale);

      const nextDirs = resolveDirectionsFromVector(dx, dy, radius, inferredMode, deadzone);
      applyDirections(nextDirs);
    }

    function onPointerDown(e) {
      if (!isEnabled) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      if (activePointerId !== null && activePointerId !== e.pointerId) {
        releaseAll();
      }
      activePointerId = e.pointerId;
      dpadEl.classList.add('is-active');
      try {
        dpadEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore unsupported pointer capture
      }
      updateFromPointer(e.clientX, e.clientY);
    }

    function onPointerMove(e) {
      if (!isEnabled || activePointerId === null || e.pointerId !== activePointerId) return;
      e.preventDefault();
      e.stopPropagation();
      updateFromPointer(e.clientX, e.clientY);
    }

    function onPointerEnd(e) {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      e.preventDefault();
      e.stopPropagation();
      try {
        if (dpadEl.hasPointerCapture && dpadEl.hasPointerCapture(e.pointerId)) {
          dpadEl.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }
      releaseAll();
    }

    dpadEl.addEventListener('pointerdown', onPointerDown);
    dpadEl.addEventListener('pointermove', onPointerMove);
    dpadEl.addEventListener('pointerup', onPointerEnd);
    dpadEl.addEventListener('pointercancel', onPointerEnd);
    dpadEl.addEventListener('lostpointercapture', onPointerEnd);

    function setActive(activeFlag) {
      const next = Boolean(activeFlag);
      if (next === isEnabled) return;
      isEnabled = next;
      if (!next) {
        releaseAll();
      }
      dpadEl.hidden = !next;
      container.classList.toggle('gp-dpad-host', next);
      for (let i = 0; i < savedButtonMeta.length; i += 1) {
        const item = savedButtonMeta[i];
        item.btn.classList.toggle('gp-dpad-source-hidden', next);
        if (next) {
          item.btn.setAttribute('aria-hidden', 'true');
          item.btn.setAttribute('tabindex', '-1');
        } else {
          if (item.ariaHidden === null) item.btn.removeAttribute('aria-hidden');
          else item.btn.setAttribute('aria-hidden', item.ariaHidden);
          if (item.tabIndex === null) item.btn.removeAttribute('tabindex');
          else item.btn.setAttribute('tabindex', item.tabIndex);
        }
      }
    }

    function destroy() {
      setActive(false);
      mountedDpads.delete(controller);
      dpadEl.removeEventListener('pointerdown', onPointerDown);
      dpadEl.removeEventListener('pointermove', onPointerMove);
      dpadEl.removeEventListener('pointerup', onPointerEnd);
      dpadEl.removeEventListener('pointercancel', onPointerEnd);
      dpadEl.removeEventListener('lostpointercapture', onPointerEnd);
      if (dpadEl.parentNode) dpadEl.parentNode.removeChild(dpadEl);
    }

    container.appendChild(dpadEl);

    const controller = {
      element: dpadEl,
      mode: inferredMode,
      buttons,
      setActive,
      releaseAll,
      destroy,
    };
    dpadEl.__gpController = controller;
    mountedDpads.add(controller);
    setActive(opts.forceActive !== undefined ? Boolean(opts.forceActive) : isPhoneDpadEnabled());
    return controller;
  }

  function discoverDirectionalCluster() {
    if (!document.body) return null;
    const roots = document.querySelectorAll(
      '#touch-controls, .touch-controls, .tm-touch-controls, .hud-bottom .touch-left'
    );
    for (let i = 0; i < roots.length; i += 1) {
      const scope = roots[i];
      const leftBtn = scope.querySelector(DIR_SELECTORS.left);
      const rightBtn = scope.querySelector(DIR_SELECTORS.right);
      if (!leftBtn || !rightBtn) continue;
      const host = leftBtn.parentElement;
      if (!host || !host.contains(rightBtn)) continue;
      const downBtn = host.querySelector(DIR_SELECTORS.down);
      const upBtn = host.querySelector(DIR_SELECTORS.up);
      return {
        container: host,
        buttons: {
          left: leftBtn,
          right: rightBtn,
          down: downBtn || null,
          up: upBtn || null,
        },
      };
    }
    return null;
  }

  function syncAutoCircleDpad() {
    if (!document.body) return;
    if (autoDpadController && !document.body.contains(autoDpadController.element)) {
      mountedDpads.delete(autoDpadController);
      autoDpadController = null;
    }
    if (!autoDpadController) {
      const found = discoverDirectionalCluster();
      if (found) {
        autoDpadController = mountCircleDpad({
          container: found.container,
          buttons: found.buttons,
        });
        if (dpadMountObserver) {
          dpadMountObserver.disconnect();
          dpadMountObserver = null;
        }
      }
    }
    syncMountedDpads();
  }

  function ensureDpadMountObserver() {
    if (autoDpadController || dpadMountObserver || !document.body || typeof MutationObserver !== 'function') {
      return;
    }
    dpadMountObserver = new MutationObserver(() => {
      if (autoDpadController) {
        dpadMountObserver.disconnect();
        dpadMountObserver = null;
        return;
      }
      syncAutoCircleDpad();
    });
    dpadMountObserver.observe(document.body, { childList: true, subtree: true });
  }

  // =========================================================================
  // Best-Effort Native Fullscreen & Landscape Orientation Lock
  // =========================================================================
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
    if (dpadOnlyMode || !state.active) return Promise.resolve();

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
        '#btn-hub, .standalone-hub-link, .hud-hub-btn, .hud-btn--hub, .gp-pwa-banner, #gp-pwa-modal, .dev-watermark, [data-gp-haptics-toggle], [data-gp-quality-toggle], [data-gp-fx-toggle]'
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
    if (dpadOnlyMode || lockAttempted || !state.active) return;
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
    releaseAllMountedDpads();
    applyState(true);
    setTimeout(() => applyState(true), 120);
  });
  window.addEventListener('blur', releaseAllMountedDpads);
  window.addEventListener('pagehide', releaseAllMountedDpads);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') {
      releaseAllMountedDpads();
    }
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

  function onDomReady() {
    applyState(true);
    syncAutoCircleDpad();
    ensureDpadMountObserver();
    postStateToParent();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onDomReady, { once: true });
  } else {
    onDomReady();
  }

  window.addEventListener('load', () => {
    applyState(true);
    syncAutoCircleDpad();
    postStateToParent();
  });

  if (!dpadOnlyMode) {
    window.addEventListener('pointerdown', handleOneTimeGesture, {
      capture: true,
      passive: true,
    });
  }

  window.GamesParkLandscape = {
    isRotated,
    isTouchDevice,
    getFormFactor,
    getStageSize,
    getSafePlayInsets,
    mapPointer,
    requestLandscapeLock,
    mountCircleDpad,
    onChange,
    refresh: () => {
      applyState(true);
      syncAutoCircleDpad();
    },
  };
})();
