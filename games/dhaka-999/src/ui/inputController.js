export function createInputController({ canvas, elements, onFirstGesture, onTogglePause, onToggleMute, onToggleSiren, onHorn }) {
  const keys = new Set();
  const pointerButtons = {
    left: new Set(),
    right: new Set(),
    gas: new Set(),
    brake: new Set(),
    boost: new Set(),
  };
  const tapUntil = {
    left: 0,
    right: 0,
    gas: 0,
    brake: 0,
    boost: 0,
  };

  let autoGas = true;
  let canvasDragPointerId = null;
  let canvasDragStartX = 0;
  let canvasDragSteer = 0;

  function haptic(ms = 12) {
    try {
      if (window.AndroidHaptics) window.AndroidHaptics.vibrate(ms);
      else if (navigator.vibrate) navigator.vibrate(ms);
    } catch {}
  }

  function notifyGesture() {
    if (onFirstGesture) onFirstGesture();
  }

  const SYNTH_DPAD_POINTER_IDS = new Set([9101, 9102, 9103, 9104]);

  function isSyntheticDpadPointer(pointerId) {
    return SYNTH_DPAD_POINTER_IDS.has(pointerId);
  }

  function hasDirectPointer(slot) {
    for (const pid of pointerButtons[slot]) {
      if (!isSyntheticDpadPointer(pid)) return true;
    }
    return false;
  }

  function bindHoldButton(el, slot) {
    if (!el) return;
    const setVisual = () => {
      el.classList.toggle('pressed', pointerButtons[slot].size > 0);
    };

    const down = (e) => {
      e.preventDefault();
      notifyGesture();
      const pid = e.pointerId ?? 'mouse';
      const synthetic = isSyntheticDpadPointer(pid);
      if (!synthetic) {
        haptic(slot === 'boost' ? 18 : 10);
        tapUntil[slot] = performance.now() + 140;
      }
      pointerButtons[slot].add(pid);
      if (!synthetic && el.setPointerCapture && e.pointerId !== undefined) {
        try {
          el.setPointerCapture(e.pointerId);
        } catch {}
      }
      setVisual();
    };

    const up = (e) => {
      pointerButtons[slot].delete(e.pointerId ?? 'mouse');
      setVisual();
    };

    el.addEventListener('pointerdown', down, { passive: false });
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('click', () => {
      notifyGesture();
      tapUntil[slot] = Math.max(tapUntil[slot], performance.now() + 140);
    });
  }

  bindHoldButton(elements.left, 'left');
  bindHoldButton(elements.right, 'right');
  bindHoldButton(elements.gas, 'gas');
  bindHoldButton(elements.brake, 'brake');
  bindHoldButton(elements.boost, 'boost');

  // Direct smooth thumb-drag steering on canvas (great one-hand option on Android!)
  if (canvas) {
    const getCanvasX = (e) => {
      if (window.GamesParkLandscape && typeof window.GamesParkLandscape.mapPointer === 'function') {
        return window.GamesParkLandscape.mapPointer(canvas, e).x;
      }
      return e.clientX;
    };

    canvas.addEventListener('pointerdown', (e) => {
      notifyGesture();
      if (canvasDragPointerId !== null) return;
      canvasDragPointerId = e.pointerId;
      canvasDragStartX = getCanvasX(e);
      canvasDragSteer = 0;
    });

    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== canvasDragPointerId) return;
      const dx = getCanvasX(e) - canvasDragStartX;
      const deadZone = 10;
      if (Math.abs(dx) < deadZone) {
        canvasDragSteer = 0;
      } else {
        const clamped = Math.max(-1, Math.min(1, (dx - Math.sign(dx) * deadZone) / 68));
        canvasDragSteer = clamped;
      }
    });

    const endDrag = (e) => {
      if (e.pointerId !== canvasDragPointerId) return;
      canvasDragPointerId = null;
      canvasDragSteer = 0;
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('lostpointercapture', endDrag);
  }

  function onKeyDown(e) {
    notifyGesture();
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      if (code === 'KeyP' || code === 'Escape') {
        if (onTogglePause) onTogglePause();
        return;
      }
      if (code === 'KeyM') {
        if (onToggleMute) onToggleMute();
        return;
      }
      if (code === 'KeyE' || code === 'KeyH') {
        if (onHorn) onHorn();
      }
      if (code === 'KeyQ') {
        if (onToggleSiren) onToggleSiren();
      }
    }
    keys.add(code);
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function clearAll() {
    keys.clear();
    for (const set of Object.values(pointerButtons)) {
      set.clear();
    }
    for (const k of Object.keys(tapUntil)) {
      tapUntil[k] = 0;
    }
    canvasDragPointerId = null;
    canvasDragSteer = 0;
    for (const key of ['left', 'right', 'gas', 'brake', 'boost']) {
      if (elements[key]) elements[key].classList.remove('pressed');
    }
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clearAll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearAll();
  });
  window.addEventListener('pointerdown', notifyGesture, { once: true, passive: true });
  window.addEventListener('touchstart', notifyGesture, { once: true, passive: true });

  function setAutoGas(enabled) {
    autoGas = !!enabled;
  }

  function isAutoGas() {
    return autoGas;
  }

  function sample() {
    const now = performance.now();
    const dpadVec =
      window.GamesParkLandscape && typeof window.GamesParkLandscape.getDpadVector === 'function'
        ? window.GamesParkLandscape.getDpadVector()
        : null;
    const dpadActive = Boolean(dpadVec && dpadVec.active);

    const directSteerLeft = keys.has('ArrowLeft') || keys.has('KeyA') || hasDirectPointer('left') || tapUntil.left > now;
    const directSteerRight = keys.has('ArrowRight') || keys.has('KeyD') || hasDirectPointer('right') || tapUntil.right > now;
    const synthSteerLeft = pointerButtons.left.size > 0;
    const synthSteerRight = pointerButtons.right.size > 0;

    let steer = 0;
    if (directSteerLeft && !directSteerRight) {
      steer = -1;
    } else if (directSteerRight && !directSteerLeft) {
      steer = 1;
    } else if (dpadActive) {
      if (Math.abs(dpadVec.x) > 0.04) {
        steer = Math.max(-1, Math.min(1, dpadVec.x));
      } else if (dpadVec.dirs?.left && !dpadVec.dirs?.right) {
        steer = -1;
      } else if (dpadVec.dirs?.right && !dpadVec.dirs?.left) {
        steer = 1;
      }
    } else if (synthSteerLeft && !synthSteerRight) {
      steer = -1;
    } else if (synthSteerRight && !synthSteerLeft) {
      steer = 1;
    } else if (canvasDragPointerId !== null) {
      steer = canvasDragSteer;
    }

    const directGas = keys.has('ArrowUp') || keys.has('KeyW') || hasDirectPointer('gas') || tapUntil.gas > now;
    const directBrake = keys.has('ArrowDown') || keys.has('KeyS') || hasDirectPointer('brake') || tapUntil.brake > now;
    const dpadGas = dpadActive && (dpadVec.y < -0.22 || dpadVec.dirs?.up)
      ? Math.min(1, Math.max(0.72, -dpadVec.y))
      : (!dpadActive && pointerButtons.gas.size > 0 ? 1 : 0);
    const dpadBrake = dpadActive && (dpadVec.y > 0.22 || dpadVec.dirs?.down)
      ? Math.min(1, Math.max(0.72, dpadVec.y))
      : (!dpadActive && pointerButtons.brake.size > 0 ? 1 : 0);
    const boost = keys.has('Space') || keys.has('ShiftLeft') || keys.has('ShiftRight') || pointerButtons.boost.size > 0 || tapUntil.boost > now;

    const brake = directBrake ? 1 : dpadBrake;
    const throttle = brake > 0 ? 0 : (directGas ? 1 : (dpadGas > 0 ? dpadGas : (autoGas ? 0.78 : 0)));

    return { steer, throttle, brake, boost };
  }

  return {
    sample,
    clearAll,
    setAutoGas,
    isAutoGas,
  };
}
