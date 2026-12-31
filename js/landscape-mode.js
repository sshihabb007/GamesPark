// GamesPark — Shared Mobile & Tablet Horizontal (Landscape) Mode & Phone Circle D-Pad v2 Runtime
// Classic IIFE compatible with both ES module and classic script games.
// Optional script attribute: data-gp-mode="dpad-only" enables the phone Circle D-Pad without forcing rotation.
// Exposes window.GamesParkLandscape = {
//   isRotated, isTouchDevice, getFormFactor, getStageSize, getSafePlayInsets,
//   mapPointer, requestLandscapeLock, mountCircleDpad, getDpadVector,
//   onDpadAnalog, syncMobaActionArc, onChange, refresh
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
  const analogListeners = new Set();

  const SAFE_INSETS_ZERO = Object.freeze({ top: 0, bottom: 0, left: 0, right: 0 });
  const SAFE_INSETS_PHONE = Object.freeze({ top: 48, bottom: 204, left: 224, right: 234 });
  const SAFE_INSETS_TABLET = Object.freeze({ top: 56, bottom: 156, left: 196, right: 230 });

  const HUB_EXIT_SELECTOR =
    '#btn-hub, .hud-hub-btn, .hud-btn--hub, .tm-btn-hub, .bb-btn-hub, .hub-back-pill, .standalone-hub-link';
  const EMBEDDED_HUB_BUTTON_SELECTOR =
    '#btn-hub, .hud-hub-btn, .hud-btn--hub, .tm-btn-hub, .bb-btn-hub, .hub-back-pill';

  const SYNTH_POINTER_IDS = Object.freeze({
    left: 9101,
    right: 9102,
    up: 9103,
    down: 9104,
  });

  const SYNTH_FALLBACK_KEYS = Object.freeze({
    up: Object.freeze({ code: 'ArrowUp', key: 'ArrowUp', keyCode: 38, which: 38 }),
    down: Object.freeze({ code: 'ArrowDown', key: 'ArrowDown', keyCode: 40, which: 40 }),
  });

  const DIR_SELECTORS = Object.freeze({
    left: '[data-touch="left"], [data-action="left"], [data-control="left"], #btn-touch-slow, [data-ga-action="steer-left"]',
    right: '[data-touch="right"], [data-action="right"], [data-control="right"], #btn-touch-surge, [data-ga-action="steer-right"]',
    down: '[data-touch="down"], [data-touch="crouch"], [data-touch="duck"], [data-action="down"], [data-control="down"]',
    up: '[data-touch="up"], [data-action="up"], [data-control="up"]',
  });

  const UP_FALLBACK_SELECTORS = Object.freeze([
    '[data-touch="accel"]',
    '[data-touch="gas"]',
    '[data-ga-action="accelerate"]',
    '[data-touch="jump"]',
    '[data-action="jump"]',
    '[data-control="jump"]',
    '[data-touch="flap"]',
    '#btn-touch-flap',
    '[data-touch="inflate"]',
    '[data-action="inflate"]',
    '[data-touch="action"]',
    '[data-touch="up"]',
    '[data-action="up"]',
    '[data-control="up"]',
  ]);

  const DOWN_FALLBACK_SELECTORS = Object.freeze([
    '[data-touch="brake"]',
    '[data-ga-action="brake"]',
    '[data-touch="down"]',
    '[data-action="down"]',
    '[data-control="down"]',
    '[data-touch="crouch"]',
    '[data-action="crouch"]',
    '[data-touch="drop"]',
    '[data-action="drop"]',
    '[data-touch="duck"]',
    '[data-touch="dive"]',
    '#btn-touch-dive',
    '[data-touch="heavy"]',
    '[data-touch="slam"]',
  ]);

  const MOBA_ARC_SLOTS = Object.freeze(['primary', 'arc-1', 'arc-2', 'arc-3', 'arc-4']);
  const MOBA_ARC_SLOT_SET = new Set(MOBA_ARC_SLOTS);
  const MOBA_PRIMARY_SELECTORS = Object.freeze([
    '[data-touch="accel"]',
    '[data-touch="gas"]',
    '[data-ga-action="accelerate"]',
    '.pad-btn--attack',
    '.pad-btn--slash',
    '.pad-btn--fire',
    '.pad-btn--jump',
    '.touch-action-btn',
    '.tm-touch-primary',
    '[data-touch="fire"]',
    '[data-action="fire"]',
    '[data-touch="attack"]',
    '[data-touch="slash"]',
    '[data-touch="melee"]',
    '[data-touch="jump"]',
    '[data-action="jump"]',
    '[data-control="jump"]',
    '[data-touch="flap"]',
    '#btn-touch-flap',
    '[data-touch="inflate"]',
    '[data-action="inflate"]',
    '[data-touch="boost"]',
  ]);
  const MOBA_ARC1_SELECTOR =
    '[data-touch="brake"], [data-ga-action="brake"], [data-touch="crouch"], [data-touch="dash"], [data-touch="dodge"], [data-touch="roll"], [data-action="drop"]';
  const MOBA_ARC2_SELECTOR =
    '[data-touch="boost"], [data-touch="nitro"], [data-ga-action="siren-boost"], [data-touch="special"], [data-action="special"], .pad-btn--boost, .pad-btn--special';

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
  const mobaArcClusters = new Set();
  const guardedButtons = new Set();
  const guardedButtonRefs = new Map();
  const buttonActivePointers = new WeakMap();
  const buttonOwnerPointer = new WeakMap();
  const pointerToGuardedButtons = new Map();
  const shieldBypassEvents = new WeakSet();
  let pointerShieldInstalled = false;
  let autoDpadController = null;
  let dpadMountObserver = null;
  let embeddedHubObserver = null;
  let embeddedHubBodyObserver = null;
  let inAutoDpadSync = false;
  let inMobaArcSync = false;
  let inEmbeddedHubSync = false;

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

  function isEmbeddedWindow() {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  }

  function getParentTargetOrigin() {
    return window.location && window.location.origin && window.location.origin !== 'null'
      ? window.location.origin
      : '*';
  }

  function postStateToParent() {
    if (dpadOnlyMode) return;
    try {
      if (!isEmbeddedWindow() || !window.parent || window.parent === window) return;
      window.parent.postMessage(
        {
          type: 'GAMESPARK_LANDSCAPE_STATE',
          active: state.active,
          rotated: state.rotated,
          formFactor: state.formFactor,
          stageWidth: state.stageW,
          stageHeight: state.stageH,
        },
        getParentTargetOrigin()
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
      if (ctrl && ctrl.forceActive) continue;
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

      root.classList.toggle('gp-embedded-touch', active && isEmbeddedWindow());

      if (changed) {
        releaseAllMountedDpads();
        syncAutoCircleDpad();
        syncMountedDpads();
        syncEmbeddedHubButtons();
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

    const logicalW = el.clientWidth || rect.height || fallbackSize.width || 1;
    const logicalH = el.clientHeight || rect.width || fallbackSize.height || 1;
    return {
      x: (cy - rect.top) * (logicalW / (rect.height || 1)),
      y: (rect.right - cx) * (logicalH / (rect.width || 1)),
    };
  }

  // =========================================================================
  // Global Multi-Pointer Reference-Counter Shield & Synthetic Event Bridges
  // =========================================================================
  function getButtonPointerSet(btn) {
    let set = buttonActivePointers.get(btn);
    if (!set) {
      set = new Set();
      buttonActivePointers.set(btn, set);
    }
    return set;
  }

  function trackPointerForButton(pid, btn) {
    let btns = pointerToGuardedButtons.get(pid);
    if (!btns) {
      btns = new Set();
      pointerToGuardedButtons.set(pid, btns);
    }
    btns.add(btn);
  }

  function untrackPointerForButton(pid, btn) {
    const btns = pointerToGuardedButtons.get(pid);
    if (!btns) return;
    btns.delete(btn);
    if (btns.size === 0) {
      pointerToGuardedButtons.delete(pid);
    }
  }

  function findGuardedButton(target) {
    let cur = target;
    while (cur && cur !== document) {
      if (guardedButtons.has(cur)) {
        return cur;
      }
      cur = cur.parentElement || cur.parentNode || null;
    }
    return null;
  }

  function createSyntheticPointerEvent(type, pid) {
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
    return evt;
  }

  function dispatchBypassRelease(btn, type, ownerPid) {
    if (!btn) return;
    const releaseType = type === 'pointercancel' ? 'pointercancel' : 'pointerup';
    const evt = createSyntheticPointerEvent(releaseType, ownerPid);
    shieldBypassEvents.add(evt);
    try {
      btn.dispatchEvent(evt);
    } catch {
      // Never allow consumer handler exceptions to break shield cleanup
    }
  }

  function onGuardedPointerEvent(e) {
    if (!e || guardedButtons.size === 0 || shieldBypassEvents.has(e)) return;
    const type = e.type;
    const pid = typeof e.pointerId === 'number' ? e.pointerId : 0;
    const targetBtn = findGuardedButton(e.target);

    if (type === 'pointerdown') {
      if (!targetBtn) return;
      const activeSet = getButtonPointerSet(targetBtn);
      const alreadyHeld = activeSet.size > 0;
      activeSet.add(pid);
      trackPointerForButton(pid, targetBtn);
      if (alreadyHeld) {
        if (e.cancelable && typeof e.preventDefault === 'function') {
          e.preventDefault();
        }
        if (typeof e.stopImmediatePropagation === 'function') {
          e.stopImmediatePropagation();
        }
      } else {
        buttonOwnerPointer.set(targetBtn, pid);
      }
      return;
    }

    if (targetBtn) {
      const activeSet = buttonActivePointers.get(targetBtn);
      if (!activeSet) return;
      const wasTracked = activeSet.delete(pid);
      untrackPointerForButton(pid, targetBtn);

      if (activeSet.size > 0) {
        if (typeof e.stopImmediatePropagation === 'function') {
          e.stopImmediatePropagation();
        }
        return;
      }

      if (wasTracked) {
        const ownerPid = buttonOwnerPointer.get(targetBtn);
        buttonOwnerPointer.delete(targetBtn);
        if (ownerPid !== undefined && ownerPid !== pid) {
          if (typeof e.stopImmediatePropagation === 'function') {
            e.stopImmediatePropagation();
          }
          dispatchBypassRelease(targetBtn, type, ownerPid);
        }
      }
      return;
    }

    if (type === 'pointerup' || type === 'pointercancel') {
      const trackedBtns = pointerToGuardedButtons.get(pid);
      if (!trackedBtns || trackedBtns.size === 0) return;
      const snapshot = Array.from(trackedBtns);
      for (let i = 0; i < snapshot.length; i += 1) {
        const btn = snapshot[i];
        untrackPointerForButton(pid, btn);
        const activeSet = buttonActivePointers.get(btn);
        if (!activeSet) continue;
        const wasTracked = activeSet.delete(pid);
        if (wasTracked && activeSet.size === 0) {
          const ownerPid = buttonOwnerPointer.get(btn);
          buttonOwnerPointer.delete(btn);
          dispatchBypassRelease(btn, type, ownerPid !== undefined ? ownerPid : pid);
        }
      }
    }
  }

  function ensurePointerShieldInstalled() {
    if (pointerShieldInstalled) return;
    pointerShieldInstalled = true;
    document.addEventListener('pointerdown', onGuardedPointerEvent, true);
    document.addEventListener('pointerup', onGuardedPointerEvent, true);
    document.addEventListener('pointercancel', onGuardedPointerEvent, true);
    document.addEventListener('lostpointercapture', onGuardedPointerEvent, true);
  }

  function registerGuardedButton(btn) {
    if (!btn) return;
    ensurePointerShieldInstalled();
    const count = guardedButtonRefs.get(btn) || 0;
    guardedButtonRefs.set(btn, count + 1);
    guardedButtons.add(btn);
  }

  function unregisterGuardedButton(btn) {
    if (!btn) return;
    const count = guardedButtonRefs.get(btn) || 0;
    if (count <= 1) {
      guardedButtonRefs.delete(btn);
      guardedButtons.delete(btn);
      const activeSet = buttonActivePointers.get(btn);
      if (activeSet) {
        for (const pid of activeSet) {
          untrackPointerForButton(pid, btn);
        }
        activeSet.clear();
      }
      buttonOwnerPointer.delete(btn);
    } else {
      guardedButtonRefs.set(btn, count - 1);
    }
  }

  function clearSyntheticButtonPointers(buttons) {
    if (!buttons) return;
    const dirs = ['left', 'right', 'up', 'down'];
    for (let i = 0; i < dirs.length; i += 1) {
      const dir = dirs[i];
      const btn = buttons[dir];
      if (!btn) continue;
      const synthPid = SYNTH_POINTER_IDS[dir];
      const activeSet = buttonActivePointers.get(btn);
      if (!activeSet || !activeSet.has(synthPid)) continue;
      activeSet.delete(synthPid);
      untrackPointerForButton(synthPid, btn);
      if (activeSet.size === 0) {
        const ownerPid = buttonOwnerPointer.get(btn);
        buttonOwnerPointer.delete(btn);
        dispatchBypassRelease(
          btn,
          'pointerup',
          ownerPid !== undefined ? ownerPid : synthPid
        );
      }
    }
  }

  function dispatchSyntheticButtonPointer(btn, type, dir) {
    if (!btn) return;
    const pid = SYNTH_POINTER_IDS[dir] || 9100;
    const evt = createSyntheticPointerEvent(type, pid);
    try {
      btn.dispatchEvent(evt);
    } catch {
      // Never allow consumer handler exceptions to freeze D-Pad state
    }
  }

  function dispatchSyntheticDirectionKey(type, dir) {
    const spec = SYNTH_FALLBACK_KEYS[dir];
    if (!spec) return;
    let evt = null;
    try {
      if (typeof KeyboardEvent === 'function') {
        evt = new KeyboardEvent(type, {
          code: spec.code,
          key: spec.key,
          keyCode: spec.keyCode,
          which: spec.which,
          bubbles: true,
          cancelable: true,
        });
      }
    } catch {
      evt = null;
    }
    if (!evt) {
      evt = new Event(type, { bubbles: true, cancelable: true });
      try {
        evt.code = spec.code;
        evt.key = spec.key;
        evt.keyCode = spec.keyCode;
        evt.which = spec.which;
      } catch {
        // Ignore non-extensible event fallback
      }
    }
    try {
      window.dispatchEvent(evt);
    } catch {
      // Never allow consumer key handler exceptions to freeze D-Pad state
    }
  }

  function isProtectedFromDpadHiding(btn) {
    if (!btn) return true;
    if (
      typeof btn.hasAttribute === 'function' &&
      (btn.hasAttribute('data-gp-arc-slot') || btn.hasAttribute('data-gp-moba-util'))
    ) {
      return true;
    }
    if (
      typeof btn.closest === 'function' &&
      btn.closest('.gp-moba-arc, .gp-moba-util-slot, .gp-moba-util-row')
    ) {
      return true;
    }
    return false;
  }

  function cleanZero(n) {
    return Math.abs(n) < 1e-6 ? 0 : n;
  }

  function createIdleDpadVector() {
    return {
      x: 0,
      y: 0,
      mag: 0,
      angle: 0,
      active: false,
      mode: '4way',
      dirs: { left: false, right: false, up: false, down: false },
    };
  }

  function cloneDpadVector(vec) {
    const dirs = vec && vec.dirs ? vec.dirs : null;
    return {
      x: vec ? vec.x : 0,
      y: vec ? vec.y : 0,
      mag: vec ? vec.mag : 0,
      angle: vec ? vec.angle : 0,
      active: Boolean(vec && vec.active),
      mode: '4way',
      dirs: {
        left: Boolean(dirs && dirs.left),
        right: Boolean(dirs && dirs.right),
        up: Boolean(dirs && dirs.up),
        down: Boolean(dirs && dirs.down),
      },
    };
  }

  function resolveDirectionsFromVector(dx, dy, radius, mode, deadzone, prevDirs) {
    const prev = prevDirs || { left: false, right: false, up: false, down: false };
    const dist = Math.hypot(dx, dy);
    const r = radius > 0 ? radius : 80;
    const norm = dist / r;
    const anyPrev = Boolean(prev.left || prev.right || prev.up || prev.down);
    const radialThresh = anyPrev ? Math.max(0.04, deadzone * 0.65) : deadzone;
    if (norm < radialThresh) {
      return { left: false, right: false, up: false, down: false };
    }

    const ux = dx / (dist || 1);
    const uy = dy / (dist || 1);
    const enterAxis = 0.34;
    const exitAxis = 0.26;
    const left = prev.left ? ux < -exitAxis : ux < -enterAxis;
    const right = !left && (prev.right ? ux > exitAxis : ux > enterAxis);
    const up = prev.up ? uy < -exitAxis : uy < -enterAxis;
    const down = !up && (prev.down ? uy > exitAxis : uy > enterAxis);
    return { left, right, up, down };
  }

  function computeAnalogVector(dx, dy, radius, deadzone, mode, dirs) {
    const r = radius > 0 ? radius : 80;
    const dist = Math.hypot(dx, dy);
    const norm = dist / r;
    const fullNorm = 0.75;
    const remappedMag =
      norm <= deadzone
        ? 0
        : Math.min(1, (norm - deadzone) / Math.max(0.1, fullNorm - deadzone));
    const ux = dist > 0 ? dx / dist : 0;
    const uy = dist > 0 ? dy / dist : 0;
    const vx = remappedMag > 0 ? cleanZero(ux * remappedMag) : 0;
    const vy = remappedMag > 0 ? cleanZero(uy * remappedMag) : 0;
    const angleRad = remappedMag > 0 ? cleanZero(Math.atan2(vy, vx)) : 0;
    const pointerAngleDeg = dist > 1 ? (Math.atan2(dy, dx) * 180) / Math.PI : null;
    return {
      vector: {
        x: vx,
        y: vy,
        mag: cleanZero(remappedMag),
        angle: angleRad,
        active: true,
        mode: '4way',
        dirs: {
          left: Boolean(dirs.left),
          right: Boolean(dirs.right),
          up: Boolean(dirs.up),
          down: Boolean(dirs.down),
        },
      },
      pointerAngleDeg,
    };
  }

  function buildCircleDpadMarkup() {
    return (
      '<span class="gp-dpad-pulse" aria-hidden="true"></span>' +
      '<span class="gp-dpad-arc" aria-hidden="true"></span>' +
      '<span class="gp-dpad-ring" aria-hidden="true"></span>' +
      '<span class="gp-dpad-crosshair" aria-hidden="true"></span>' +
      '<span class="gp-dpad-wedge gp-dpad-wedge--left" aria-hidden="true"></span>' +
      '<span class="gp-dpad-wedge gp-dpad-wedge--right" aria-hidden="true"></span>' +
      '<span class="gp-dpad-wedge gp-dpad-wedge--up" aria-hidden="true"></span>' +
      '<span class="gp-dpad-wedge gp-dpad-wedge--down" aria-hidden="true"></span>' +
      '<span class="gp-dpad-arrow gp-dpad-arrow--left" aria-hidden="true">' +
        '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">' +
          '<path d="M2.2 8L12.2 2L10.2 8L12.2 14Z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>' +
        '</svg>' +
      '</span>' +
      '<span class="gp-dpad-arrow gp-dpad-arrow--right" aria-hidden="true">' +
        '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">' +
          '<path d="M13.8 8L3.8 14L5.8 8L3.8 2Z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>' +
        '</svg>' +
      '</span>' +
      '<span class="gp-dpad-arrow gp-dpad-arrow--up" aria-hidden="true">' +
        '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">' +
          '<path d="M8 2.2L14 12.2L8 10.2L2 12.2Z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>' +
        '</svg>' +
      '</span>' +
      '<span class="gp-dpad-arrow gp-dpad-arrow--down" aria-hidden="true">' +
        '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">' +
          '<path d="M8 13.8L2 3.8L8 5.8L14 3.8Z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/>' +
        '</svg>' +
      '</span>' +
      '<span class="gp-dpad-puck" aria-hidden="true"></span>'
    );
  }

  function notifyGlobalAnalog(vec) {
    if (analogListeners.size === 0) return;
    for (const cb of analogListeners) {
      try {
        cb(cloneDpadVector(vec));
      } catch {
        // Keep other analog listeners running
      }
    }
  }

  function mountCircleDpad(options) {
    const opts = options && typeof options === 'object' ? options : {};
    const container = opts.container;
    if (!container) return null;

    const buttons = opts.buttons || {};
    const inferredMode = '4way';
    const deadzone =
      typeof opts.deadzone === 'number' && opts.deadzone >= 0.04 && opts.deadzone <= 0.45
        ? opts.deadzone
        : 0.11;
    const onDirection = typeof opts.onDirection === 'function' ? opts.onDirection : null;
    const onAnalog = typeof opts.onAnalog === 'function' ? opts.onAnalog : null;

    const existing = container.querySelector('.gp-circle-dpad');
    if (existing && existing.__gpController) {
      return existing.__gpController;
    }

    const dpadEl = document.createElement('div');
    dpadEl.className = 'gp-circle-dpad';
    dpadEl.setAttribute('data-gp-dpad-mode', inferredMode);
    if (opts.forceActive === true) {
      dpadEl.setAttribute('data-gp-dpad-forced', 'true');
    }
    dpadEl.setAttribute('role', 'group');
    dpadEl.setAttribute('aria-label', opts.ariaLabel || 'Directional pad');
    dpadEl.innerHTML = buildCircleDpadMarkup();

    const puckEl = dpadEl.querySelector('.gp-dpad-puck');
    const pulseEl = dpadEl.querySelector('.gp-dpad-pulse');
    const boundButtons = [];
    const seenBoundButtons = new Set();
    ['left', 'right', 'up', 'down'].forEach((dir) => {
      const btn = buttons[dir];
      if (btn && !seenBoundButtons.has(btn)) {
        seenBoundButtons.add(btn);
        boundButtons.push(btn);
        registerGuardedButton(btn);
      }
    });

    const seenSourceButtons = new Set();
    const sourceButtons = [];
    ['left', 'right', 'up', 'down'].forEach((dir) => {
      const btn = buttons[dir];
      if (
        btn &&
        container.contains(btn) &&
        !isProtectedFromDpadHiding(btn) &&
        !seenSourceButtons.has(btn)
      ) {
        seenSourceButtons.add(btn);
        sourceButtons.push(btn);
      }
    });

    const savedButtonMeta = sourceButtons.map((btn) => ({
      btn,
      ariaHidden: btn.getAttribute('aria-hidden'),
      tabIndex: btn.getAttribute('tabindex'),
    }));

    let isEnabled = false;
    let activePointerId = null;
    let pulseToggle = false;
    let activeDirs = { left: false, right: false, up: false, down: false };
    const activeSynthKeys = new Set();
    let currentVector = createIdleDpadVector(inferredMode);

    function triggerPulse() {
      if (!pulseEl) return;
      pulseToggle = !pulseToggle;
      pulseEl.classList.remove('is-pulse-a', 'is-pulse-b');
      pulseEl.classList.add(pulseToggle ? 'is-pulse-a' : 'is-pulse-b');
    }

    function setPuckOffset(tx, ty) {
      if (!puckEl) return;
      puckEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
    }

    function emitAnalogState() {
      if (onAnalog) {
        try {
          onAnalog(cloneDpadVector(currentVector));
        } catch {
          // Ignore callback errors
        }
      }
      notifyGlobalAnalog(currentVector);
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
          } else if (dir === 'up' || dir === 'down') {
            if (nextVal) activeSynthKeys.add(dir);
            else activeSynthKeys.delete(dir);
            dispatchSyntheticDirectionKey(nextVal ? 'keydown' : 'keyup', dir);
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
      const prevPid = activePointerId;
      const wasEngaged =
        prevPid !== null ||
        currentVector.active ||
        currentVector.mag > 0 ||
        activeDirs.left ||
        activeDirs.right ||
        activeDirs.up ||
        activeDirs.down;

      activePointerId = null;
      if (prevPid !== null) {
        try {
          if (dpadEl.hasPointerCapture && dpadEl.hasPointerCapture(prevPid)) {
            dpadEl.releasePointerCapture(prevPid);
          }
        } catch {
          // Ignore release errors
        }
      }

      dpadEl.classList.remove('is-active');
      dpadEl.style.setProperty('--gp-dpad-mag', '0');
      setPuckOffset(0, 0);
      currentVector = createIdleDpadVector(inferredMode);
      applyDirections({ left: false, right: false, up: false, down: false });
      clearSyntheticButtonPointers(buttons);
      if (activeSynthKeys.size > 0) {
        for (const dir of Array.from(activeSynthKeys)) {
          activeSynthKeys.delete(dir);
          dispatchSyntheticDirectionKey('keyup', dir);
        }
      }

      if (wasEngaged) {
        emitAnalogState();
      }
    }

    function updateFromPointer(clientX, clientY) {
      const pt = mapPointer(dpadEl, clientX, clientY);
      const w = dpadEl.clientWidth || dpadEl.offsetWidth || 160;
      const h = dpadEl.clientHeight || dpadEl.offsetHeight || 160;
      const cx = w / 2;
      const cy = h / 2;
      const radius = Math.min(cx, cy) || 80;
      const dx = pt.x - cx;
      const dy = pt.y - cy;
      const dist = Math.hypot(dx, dy);
      const maxTravel = radius * 0.56;
      const clampedScale = dist > maxTravel && dist > 0 ? maxTravel / dist : 1;
      setPuckOffset(dx * clampedScale, dy * clampedScale);

      const nextDirs = resolveDirectionsFromVector(
        dx,
        dy,
        radius,
        inferredMode,
        deadzone,
        activeDirs
      );
      const analog = computeAnalogVector(dx, dy, radius, deadzone, inferredMode, nextDirs);
      currentVector = analog.vector;

      if (analog.pointerAngleDeg !== null) {
        dpadEl.style.setProperty('--gp-dpad-angle', `${analog.pointerAngleDeg.toFixed(1)}deg`);
      }
      dpadEl.style.setProperty('--gp-dpad-mag', analog.vector.mag.toFixed(3));

      applyDirections(nextDirs);
      emitAnalogState();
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
      triggerPulse();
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
      releaseAll();
    }

    dpadEl.addEventListener('pointerdown', onPointerDown);
    dpadEl.addEventListener('pointermove', onPointerMove);
    dpadEl.addEventListener('pointerup', onPointerEnd);
    dpadEl.addEventListener('pointercancel', onPointerEnd);
    dpadEl.addEventListener('lostpointercapture', onPointerEnd);

    function getVector() {
      return cloneDpadVector(currentVector);
    }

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
        const shouldHide =
          next && container.contains(item.btn) && !isProtectedFromDpadHiding(item.btn);
        item.btn.classList.toggle('gp-dpad-source-hidden', shouldHide);
        if (shouldHide) {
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
      for (let i = 0; i < boundButtons.length; i += 1) {
        unregisterGuardedButton(boundButtons[i]);
      }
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
      forceActive: opts.forceActive === true,
      getVector,
      setActive,
      releaseAll,
      destroy,
    };
    dpadEl.__gpController = controller;
    mountedDpads.add(controller);
    setActive(opts.forceActive !== undefined ? Boolean(opts.forceActive) : isPhoneDpadEnabled());
    return controller;
  }

  function getDpadVector() {
    for (const ctrl of mountedDpads) {
      if (typeof ctrl.getVector === 'function') {
        const vec = ctrl.getVector();
        if (vec.active) {
          return vec;
        }
      }
    }
    if (autoDpadController && typeof autoDpadController.getVector === 'function') {
      return autoDpadController.getVector();
    }
    for (const ctrl of mountedDpads) {
      if (typeof ctrl.getVector === 'function') {
        return ctrl.getVector();
      }
    }
    return createIdleDpadVector('4way');
  }

  function onDpadAnalog(cb) {
    if (typeof cb !== 'function') return () => {};
    analogListeners.add(cb);
    return () => {
      analogListeners.delete(cb);
    };
  }

  function queryFirstMatching(scope, selectors, excludeSet) {
    if (!scope || !selectors) return null;
    for (let i = 0; i < selectors.length; i += 1) {
      const candidate = scope.querySelector(selectors[i]);
      if (candidate && (!excludeSet || !excludeSet.has(candidate))) {
        return candidate;
      }
    }
    return null;
  }

  function discoverDirectionalCluster() {
    if (!document.body) return null;
    const roots = document.querySelectorAll(
      '#touch-controls, .touch-controls, .tm-touch-controls, .hud-bottom'
    );
    for (let i = 0; i < roots.length; i += 1) {
      const scope = roots[i];
      const leftBtn = scope.querySelector(DIR_SELECTORS.left);
      const rightBtn = scope.querySelector(DIR_SELECTORS.right);
      if (!leftBtn || !rightBtn) continue;
      const host = leftBtn.parentElement;
      if (!host || !host.contains(rightBtn)) continue;
      const excluded = new Set([leftBtn, rightBtn]);
      let upBtn = host.querySelector(DIR_SELECTORS.up);
      if (upBtn && excluded.has(upBtn)) upBtn = null;
      let downBtn = host.querySelector(DIR_SELECTORS.down);
      if (downBtn && (excluded.has(downBtn) || downBtn === upBtn)) downBtn = null;
      if (upBtn) excluded.add(upBtn);
      if (downBtn) excluded.add(downBtn);
      if (!upBtn) {
        upBtn = queryFirstMatching(scope, UP_FALLBACK_SELECTORS, excluded);
        if (upBtn) excluded.add(upBtn);
      }
      if (!downBtn) {
        downBtn = queryFirstMatching(scope, DOWN_FALLBACK_SELECTORS, excluded);
      }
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

  function isControlNodeHidden(el, stopAt) {
    let cur = el;
    while (cur && cur !== stopAt) {
      if (cur.hidden) return true;
      if (cur.getAttribute && cur.getAttribute('aria-hidden') === 'true') return true;
      if (
        cur.classList &&
        (cur.classList.contains('hidden') ||
          cur.classList.contains('is-hidden') ||
          cur.classList.contains('gp-dpad-source-hidden') ||
          cur.classList.contains('gp-dpad-virtual-dir') ||
          cur.classList.contains('gp-dpad-source-only'))
      ) {
        return true;
      }
      if (
        cur.style &&
        (cur.style.display === 'none' || cur.style.visibility === 'hidden')
      ) {
        return true;
      }
      cur = cur.parentElement;
    }
    return false;
  }

  function clearMobaArcCluster(cluster) {
    if (!cluster) return;
    cluster.classList.remove('gp-moba-arc');
    const autoBtns = cluster.querySelectorAll('[data-gp-arc-auto="true"]');
    for (let i = 0; i < autoBtns.length; i += 1) {
      autoBtns[i].removeAttribute('data-gp-arc-slot');
      autoBtns[i].removeAttribute('data-gp-arc-auto');
    }
  }

  function matchesSelector(el, selector) {
    if (!el || typeof el.matches !== 'function') return false;
    try {
      return el.matches(selector);
    } catch {
      return false;
    }
  }

  function findMobaActionClusters() {
    const candidates = [];
    const seen = new Set();

    function considerCluster(child, scope) {
      if (!child || seen.has(child) || child.tagName === 'BUTTON') return;
      if (isControlNodeHidden(child, scope)) return;
      if (
        child.classList.contains('gp-moba-util-slot') ||
        child.classList.contains('gp-moba-util-row') ||
        child.classList.contains('telemetry-strip') ||
        (typeof child.hasAttribute === 'function' && child.hasAttribute('data-gp-moba-util'))
      ) {
        return;
      }
      if (
        child.classList.contains('gp-circle-dpad') ||
        child.classList.contains('gp-dpad-host') ||
        child.querySelector('.gp-circle-dpad, .gp-dpad-host')
      ) {
        return;
      }
      if (
        child.querySelector(DIR_SELECTORS.left) &&
        child.querySelector(DIR_SELECTORS.right)
      ) {
        return;
      }
      const allButtons = child.querySelectorAll('button');
      const visibleButtons = [];
      for (let i = 0; i < allButtons.length; i += 1) {
        const btn = allButtons[i];
        if (
          typeof btn.hasAttribute === 'function' &&
          btn.hasAttribute('data-gp-moba-util')
        ) {
          continue;
        }
        if (
          typeof btn.closest === 'function' &&
          btn.closest('.gp-moba-util-slot, .gp-moba-util-row')
        ) {
          continue;
        }
        if (!isControlNodeHidden(btn, child)) {
          visibleButtons.push(btn);
        }
      }
      if (visibleButtons.length >= 1 && visibleButtons.length <= 5) {
        seen.add(child);
        candidates.push({ cluster: child, buttons: visibleButtons });
      }
    }

    const roots = document.querySelectorAll(
      '#touch-controls, .touch-controls, .tm-touch-controls'
    );
    for (let i = 0; i < roots.length; i += 1) {
      const scope = roots[i];
      const children = scope.children;
      for (let j = 0; j < children.length; j += 1) {
        considerCluster(children[j], scope);
      }
    }

    const bottomBars = document.querySelectorAll('.hud-bottom');
    for (let i = 0; i < bottomBars.length; i += 1) {
      const bar = bottomBars[i];
      const rightClusters = bar.querySelectorAll('.touch-right');
      for (let j = 0; j < rightClusters.length; j += 1) {
        considerCluster(rightClusters[j], bar);
      }
    }

    return candidates;
  }

  function applyMobaArcSlots(cluster, buttons) {
    const usedSlots = new Set();
    const assigned = new Set();

    const staleAuto = cluster.querySelectorAll('[data-gp-arc-auto="true"]');
    for (let i = 0; i < staleAuto.length; i += 1) {
      staleAuto[i].removeAttribute('data-gp-arc-slot');
      staleAuto[i].removeAttribute('data-gp-arc-auto');
    }

    for (let i = 0; i < buttons.length; i += 1) {
      const btn = buttons[i];
      const explicitSlot = btn.getAttribute('data-gp-arc-slot');
      if (explicitSlot && MOBA_ARC_SLOT_SET.has(explicitSlot) && !usedSlots.has(explicitSlot)) {
        usedSlots.add(explicitSlot);
        assigned.add(btn);
      }
    }

    function assignAuto(btn, slot) {
      btn.setAttribute('data-gp-arc-slot', slot);
      btn.setAttribute('data-gp-arc-auto', 'true');
      usedSlots.add(slot);
      assigned.add(btn);
    }

    if (!usedSlots.has('primary')) {
      let primaryBtn = null;
      for (let s = 0; s < MOBA_PRIMARY_SELECTORS.length && !primaryBtn; s += 1) {
        const sel = MOBA_PRIMARY_SELECTORS[s];
        for (let i = 0; i < buttons.length; i += 1) {
          if (!assigned.has(buttons[i]) && matchesSelector(buttons[i], sel)) {
            primaryBtn = buttons[i];
            break;
          }
        }
      }
      if (!primaryBtn) {
        for (let i = buttons.length - 1; i >= 0; i -= 1) {
          if (!assigned.has(buttons[i])) {
            primaryBtn = buttons[i];
            break;
          }
        }
      }
      if (primaryBtn) {
        assignAuto(primaryBtn, 'primary');
      }
    }

    const remaining = buttons.filter((btn) => !assigned.has(btn));
    const freeArcSlots = MOBA_ARC_SLOTS.slice(1).filter((slot) => !usedSlots.has(slot));

    const arc1Idx = freeArcSlots.indexOf('arc-1');
    if (arc1Idx !== -1 && remaining.length > 0) {
      const prefIdx = remaining.findIndex((btn) => matchesSelector(btn, MOBA_ARC1_SELECTOR));
      if (prefIdx !== -1) {
        assignAuto(remaining[prefIdx], 'arc-1');
        remaining.splice(prefIdx, 1);
        freeArcSlots.splice(arc1Idx, 1);
      }
    }

    const arc2Idx = freeArcSlots.indexOf('arc-2');
    const arc1StillFree = freeArcSlots.indexOf('arc-1') !== -1;
    if (arc2Idx !== -1 && remaining.length > (arc1StillFree ? 1 : 0)) {
      const prefIdx = remaining.findIndex((btn) => matchesSelector(btn, MOBA_ARC2_SELECTOR));
      if (prefIdx !== -1) {
        assignAuto(remaining[prefIdx], 'arc-2');
        remaining.splice(prefIdx, 1);
        freeArcSlots.splice(arc2Idx, 1);
      }
    }

    const count = Math.min(remaining.length, freeArcSlots.length);
    for (let i = 0; i < count; i += 1) {
      assignAuto(remaining[i], freeArcSlots[i]);
    }

    cluster.classList.add('gp-moba-arc');
  }

  function syncMobaActionArc() {
    if (!document.body || inMobaArcSync) return;
    inMobaArcSync = true;
    try {
      const phoneMode = isPhoneDpadEnabled();
      const activeClusters = new Set();

      if (phoneMode) {
        const candidates = findMobaActionClusters();
        for (let i = 0; i < candidates.length; i += 1) {
          const { cluster, buttons } = candidates[i];
          activeClusters.add(cluster);
          mobaArcClusters.add(cluster);
          applyMobaArcSlots(cluster, buttons);
        }
      }

      const staleSet = new Set(mobaArcClusters);
      const existingMarked = document.querySelectorAll('.gp-moba-arc');
      for (let i = 0; i < existingMarked.length; i += 1) {
        staleSet.add(existingMarked[i]);
      }

      for (const cluster of staleSet) {
        if (!activeClusters.has(cluster)) {
          clearMobaArcCluster(cluster);
          mobaArcClusters.delete(cluster);
        }
      }
    } finally {
      inMobaArcSync = false;
    }
  }

  function syncAutoCircleDpad() {
    if (!document.body || inAutoDpadSync) return;
    inAutoDpadSync = true;
    try {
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
        }
      }
      syncMountedDpads();
      syncMobaActionArc();
      if (autoDpadController && mobaArcClusters.size > 0 && dpadMountObserver) {
        dpadMountObserver.disconnect();
        dpadMountObserver = null;
      }
    } finally {
      inAutoDpadSync = false;
    }
  }

  function ensureDpadMountObserver() {
    if (dpadMountObserver || !document.body || typeof MutationObserver !== 'function') {
      return;
    }
    if (autoDpadController && mobaArcClusters.size > 0) {
      return;
    }
    dpadMountObserver = new MutationObserver((mutations) => {
      if (inAutoDpadSync || inMobaArcSync) return;
      let hasElementChange = false;
      for (let i = 0; i < mutations.length; i += 1) {
        const added = mutations[i].addedNodes;
        for (let j = 0; j < added.length; j += 1) {
          if (added[j] && added[j].nodeType === 1) {
            hasElementChange = true;
            break;
          }
        }
        if (hasElementChange) break;
      }
      if (!hasElementChange) return;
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

    if (isEmbeddedWindow()) {
      try {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage(
            { type: 'GAMESPARK_REQUEST_LANDSCAPE' },
            getParentTargetOrigin()
          );
        }
      } catch {
        // Ignore restricted iframe messaging
      }
      return tryLockOrientation();
    }

    return tryRequestFullscreen().then(() => tryLockOrientation());
  }

  function syncEmbeddedHubButtons() {
    if (!document.body || inEmbeddedHubSync || !isEmbeddedWindow()) return;
    inEmbeddedHubSync = true;
    try {
      const showHub = Boolean(state.active);
      const hubButtons = document.querySelectorAll(EMBEDDED_HUB_BUTTON_SELECTOR);
      for (let i = 0; i < hubButtons.length; i += 1) {
        const el = hubButtons[i];
        if (showHub) {
          if (el.hidden) {
            el.hidden = false;
            el.setAttribute('data-gp-embedded-unhidden', 'true');
          }
        } else if (el.getAttribute('data-gp-embedded-unhidden') === 'true') {
          el.removeAttribute('data-gp-embedded-unhidden');
          el.hidden = true;
        }
      }

      const hasBackPill = Boolean(document.querySelector('.hub-back-pill'));
      if (hasBackPill) {
        if (showHub) {
          if (!document.body.classList.contains('has-hub-btn')) {
            document.body.classList.add('has-hub-btn');
            document.body.setAttribute('data-gp-embedded-hub-class', 'true');
          }
        } else if (document.body.getAttribute('data-gp-embedded-hub-class') === 'true') {
          document.body.removeAttribute('data-gp-embedded-hub-class');
          document.body.classList.remove('has-hub-btn');
        }
      }
    } finally {
      inEmbeddedHubSync = false;
    }
  }

  function ensureEmbeddedHubObserver() {
    if (
      !document.body ||
      !isEmbeddedWindow() ||
      typeof MutationObserver !== 'function'
    ) {
      return;
    }
    if (!embeddedHubObserver) {
      embeddedHubObserver = new MutationObserver((mutations) => {
        if (inEmbeddedHubSync || !state.active) return;
        let needsSync = false;
        for (let i = 0; i < mutations.length; i += 1) {
          const m = mutations[i];
          if (
            m.type === 'attributes' &&
            m.attributeName === 'hidden' &&
            matchesSelector(m.target, EMBEDDED_HUB_BUTTON_SELECTOR)
          ) {
            needsSync = true;
            break;
          }
          if (m.type === 'childList' && m.addedNodes && m.addedNodes.length > 0) {
            for (let j = 0; j < m.addedNodes.length; j += 1) {
              if (m.addedNodes[j] && m.addedNodes[j].nodeType === 1) {
                needsSync = true;
                break;
              }
            }
            if (needsSync) break;
          }
        }
        if (needsSync) {
          syncEmbeddedHubButtons();
        }
      });
      embeddedHubObserver.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['hidden'],
      });
    }
    if (!embeddedHubBodyObserver && document.querySelector('.hub-back-pill')) {
      embeddedHubBodyObserver = new MutationObserver(() => {
        if (inEmbeddedHubSync || !state.active) return;
        if (!document.body.classList.contains('has-hub-btn')) {
          syncEmbeddedHubButtons();
        }
      });
      embeddedHubBodyObserver.observe(document.body, {
        attributes: true,
        attributeFilter: ['class'],
      });
    }
  }

  function installEmbeddedHubExitBridge() {
    if (!isEmbeddedWindow()) return;
    document.addEventListener(
      'click',
      (event) => {
        if (
          !event ||
          event.defaultPrevented ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          (typeof event.button === 'number' && event.button !== 0)
        ) {
          return;
        }
        const rawTarget = event.target;
        const targetEl =
          rawTarget && rawTarget.nodeType === 1
            ? rawTarget
            : rawTarget && rawTarget.parentElement
              ? rawTarget.parentElement
              : null;
        if (!targetEl || typeof targetEl.closest !== 'function') return;
        const hubTrigger = targetEl.closest(HUB_EXIT_SELECTOR);
        if (!hubTrigger) return;
        event.preventDefault();
        event.stopPropagation();
        try {
          if (!window.parent || window.parent === window) return;
          window.parent.postMessage(
            { type: 'GAMESPARK_EXIT_TO_HUB' },
            getParentTargetOrigin()
          );
        } catch {
          // Ignore restricted parent messaging failures
        }
      },
      true
    );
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
  installEmbeddedHubExitBridge();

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
    syncEmbeddedHubButtons();
    ensureDpadMountObserver();
    ensureEmbeddedHubObserver();
    postStateToParent();
    if (isEmbeddedWindow()) {
      setTimeout(syncEmbeddedHubButtons, 0);
      setTimeout(syncEmbeddedHubButtons, 150);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onDomReady, { once: true });
  } else {
    onDomReady();
  }

  window.addEventListener('load', () => {
    applyState(true);
    syncAutoCircleDpad();
    syncEmbeddedHubButtons();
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
    getDpadVector,
    onDpadAnalog,
    syncMobaActionArc,
    onChange,
    refresh: () => {
      applyState(true);
      syncAutoCircleDpad();
      syncMobaActionArc();
      syncEmbeddedHubButtons();
    },
  };
})();
