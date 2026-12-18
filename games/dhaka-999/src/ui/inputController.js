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

  function bindHoldButton(el, slot) {
    if (!el) return;
    const setVisual = () => {
      el.classList.toggle('pressed', pointerButtons[slot].size > 0);
    };

    const down = (e) => {
      e.preventDefault();
      notifyGesture();
      haptic(slot === 'boost' ? 18 : 10);
      pointerButtons[slot].add(e.pointerId ?? 'mouse');
      tapUntil[slot] = performance.now() + 140;
      if (el.setPointerCapture && e.pointerId !== undefined) {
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
    canvas.addEventListener('pointerdown', (e) => {
      notifyGesture();
      if (canvasDragPointerId !== null) return;
      canvasDragPointerId = e.pointerId;
      canvasDragStartX = e.clientX;
      canvasDragSteer = 0;
    });

    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== canvasDragPointerId) return;
      const dx = e.clientX - canvasDragStartX;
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
    const steerLeft = keys.has('ArrowLeft') || keys.has('KeyA') || pointerButtons.left.size > 0 || tapUntil.left > now;
    const steerRight = keys.has('ArrowRight') || keys.has('KeyD') || pointerButtons.right.size > 0 || tapUntil.right > now;
    let steer = 0;
    if (steerLeft && !steerRight) steer = -1;
    else if (steerRight && !steerLeft) steer = 1;
    else if (canvasDragPointerId !== null) steer = canvasDragSteer;

    const manualGas = keys.has('ArrowUp') || keys.has('KeyW') || pointerButtons.gas.size > 0 || tapUntil.gas > now;
    const manualBrake = keys.has('ArrowDown') || keys.has('KeyS') || pointerButtons.brake.size > 0 || tapUntil.brake > now;
    const boost = keys.has('Space') || keys.has('ShiftLeft') || keys.has('ShiftRight') || pointerButtons.boost.size > 0 || tapUntil.boost > now;

    const brake = manualBrake ? 1 : 0;
    // Smart auto-gas cruises smoothly unless player brakes!
    const throttle = manualBrake ? 0 : (manualGas ? 1 : (autoGas ? 0.78 : 0));

    return { steer, throttle, brake, boost };
  }

  return {
    sample,
    clearAll,
    setAutoGas,
    isAutoGas,
  };
}
