/* Huntdown: Neon Bounty — Bootstrap, Responsive Multi-Touch Gamepad, HUD & __GA__ Contract */
(function (global) {
  'use strict';

  function boot() {
    const shell = document.getElementById('game-shell');
    const canvas = document.getElementById('game-canvas');
    if (!shell || !canvas) return;

    // HUD & Overlay references
    const elHpFill = document.getElementById('hud-hp-fill');
    const elKills = document.getElementById('hud-kills');
    const elWeaponName = document.getElementById('hud-weapon-name');
    const elAmmo = document.getElementById('hud-ammo');
    const elCoverBadge = document.getElementById('hud-cover-badge');
    const elAxeBadge = document.getElementById('hud-axe-badge');
    const elAxeCd = document.getElementById('hud-axe-cd');
    const elStage = document.getElementById('hud-stage');
    const elStageName = document.getElementById('hud-stage-name');
    const elTargets = document.getElementById('hud-targets');
    const elScore = document.getElementById('hud-score');

    const elBossWrap = document.getElementById('boss-bar-wrap');
    const elBossName = document.getElementById('boss-name');
    const elBossHpText = document.getElementById('boss-hp-text');
    const elBossHpFill = document.getElementById('boss-hp-fill');
    const elToast = document.getElementById('toast-banner');

    const overlayStart = document.getElementById('overlay-start');
    const overlayPause = document.getElementById('overlay-pause');
    const overlayStageClear = document.getElementById('overlay-stage-clear');
    const overlayEnd = document.getElementById('overlay-end');

    const elStartBestScore = document.getElementById('start-best-score');
    const elStartBestStage = document.getElementById('start-best-stage');
    const elStartClearedCount = document.getElementById('start-cleared-count');
    const elStartPlays = document.getElementById('start-plays');
    const elStartCleared = document.getElementById('start-cleared-badge');
    const districtPills = overlayStart ? overlayStart.querySelectorAll('.district-pill[data-district]') : [];

    const elClearHeading = document.getElementById('clear-heading');
    const elClearScore = document.getElementById('clear-score');
    const elClearKills = document.getElementById('clear-kills');
    const elClearBonus = document.getElementById('clear-bonus');

    const elEndEyebrow = document.getElementById('end-eyebrow');
    const elEndHeading = document.getElementById('end-heading');
    const elEndMessage = document.getElementById('end-message');
    const elEndScore = document.getElementById('end-score');
    const elEndBest = document.getElementById('end-best');
    const elEndKills = document.getElementById('end-kills');

    const btnHub = document.getElementById('btn-hub');
    const btnTouchToggle = document.getElementById('btn-touch-toggle');
    const btnMute = document.getElementById('btn-mute');
    const iconSoundOn = document.getElementById('icon-sound-on');
    const iconSoundOff = document.getElementById('icon-sound-off');
    const btnPause = document.getElementById('btn-pause');
    const btnRestart = document.getElementById('btn-restart');

    function isEmbeddedInFrame() {
      try {
        return global.self !== global.top;
      } catch (_) {
        return true;
      }
    }
    if (btnHub) btnHub.hidden = isEmbeddedInFrame();

    function haptic(ms) {
      try {
        if (global.AndroidHaptics) global.AndroidHaptics.vibrate(ms);
        else if (global.navigator && global.navigator.vibrate) global.navigator.vibrate(ms);
      } catch (_) {}
    }

    const btnStartPlay = document.getElementById('btn-start-play');
    const btnStartNew = document.getElementById('btn-start-new');
    const btnResume = document.getElementById('btn-resume');
    const btnPauseRestart = document.getElementById('btn-pause-restart');
    const btnNextStage = document.getElementById('btn-next-stage');
    const btnPlayAgain = document.getElementById('btn-play-again');
    const btnBackTitle = document.getElementById('btn-back-title');

    const touchControls = document.getElementById('touch-controls');

    let toastTimer = null;
    let manualTouchOverride = null;
    let touchVisible = false;

    const audio = new global.HuntdownAudio();
    let renderer = null;

    function showToast(msg) {
      if (!elToast) return;
      elToast.textContent = msg;
      elToast.hidden = false;
      if (toastTimer) global.clearTimeout(toastTimer);
      toastTimer = global.setTimeout(() => {
        elToast.hidden = true;
      }, 2400);
    }

    function updateMuteUi() {
      const muted = audio.isMuted();
      if (iconSoundOn) iconSoundOn.hidden = muted;
      if (iconSoundOff) iconSoundOff.hidden = !muted;
      if (btnMute) btnMute.classList.toggle('active', muted);
    }

    function isTouchEnvironment() {
      if (global.GamesParkLandscape && global.GamesParkLandscape.isTouchDevice()) return true;
      const hasTouch =
        'ontouchstart' in global ||
        (global.navigator && global.navigator.maxTouchPoints > 0) ||
        (global.matchMedia && global.matchMedia('(hover: none), (pointer: coarse)').matches);
      return hasTouch || global.innerWidth <= 960;
    }

    function applyTouchVisibility() {
      touchVisible = manualTouchOverride !== null ? manualTouchOverride : isTouchEnvironment();
      if (touchControls) {
        touchControls.hidden = !touchVisible;
        touchControls.classList.toggle('is-visible', touchVisible);
      }
      document.body.classList.toggle('touch-open', touchVisible);
      document.body.classList.toggle('touch-closed', !touchVisible && manualTouchOverride === false);
      if (btnTouchToggle) btnTouchToggle.classList.toggle('active', touchVisible);
    }

    function syncStartStats(state) {
      const save = engine.save || {};
      const currentDistrict = save.currentStage || state.currentStage || 1;
      const canContinue = currentDistrict > 1 || Boolean(save.inProgress);
      if (elStartBestScore) elStartBestScore.textContent = String(save.bestScore || state.bestScore || 0);
      if (elStartBestStage) elStartBestStage.textContent = save.currentStageLabel || ('District ' + currentDistrict + '/3');
      if (elStartClearedCount) elStartClearedCount.textContent = (save.clearedCount || 0) + '/3';
      if (elStartPlays) elStartPlays.textContent = String(save.plays || 0);
      if (elStartCleared) elStartCleared.hidden = !save.cleared;

      if (btnStartPlay) {
        btnStartPlay.textContent = canContinue ? 'CONTINUE DISTRICT ' + currentDistrict : 'ACCEPT CONTRACT';
      }
      if (btnStartNew) {
        btnStartNew.hidden = !canContinue;
      }

      for (let i = 0; i < districtPills.length; i++) {
        const pill = districtPills[i];
        const distNum = Number(pill.getAttribute('data-district')) || 1;
        pill.classList.toggle('is-current', distNum === currentDistrict);
        pill.classList.toggle('is-cleared', Boolean(save.cleared) || distNum <= (save.clearedCount || 0));
      }
    }

    function syncHud(state) {
      if (elHpFill) elHpFill.style.width = Math.max(0, Math.min(100, (state.hp / state.maxHp) * 100)) + '%';
      if (elKills) elKills.textContent = String(state.kills).padStart(2, '0');
      if (elWeaponName) elWeaponName.textContent = state.weapon.name;
      if (elAmmo) elAmmo.textContent = state.weapon.ammo === 'INF' ? '\u221E' : String(state.weapon.ammo);
      if (elCoverBadge) elCoverBadge.hidden = !state.inCover;

      if (elAxeBadge) elAxeBadge.classList.toggle('ready', state.specialReady);
      if (elAxeCd) elAxeCd.style.height = Math.round((1 - state.specialProgress) * 100) + '%';

      if (elStage) elStage.textContent = state.stage + '/3';
      if (elStageName) elStageName.textContent = state.stageName;
      if (elTargets) elTargets.textContent = String(state.bountiesLeft).padStart(2, '0');
      if (elScore) elScore.textContent = String(state.score);

      if (elBossWrap) {
        if (state.boss && state.boss.active) {
          elBossWrap.hidden = false;
          const pct = Math.max(0, Math.min(100, (state.boss.hp / state.boss.maxHp) * 100));
          if (elBossName) elBossName.textContent = state.boss.name;
          if (elBossHpText) elBossHpText.textContent = Math.ceil(pct) + '%';
          if (elBossHpFill) elBossHpFill.style.width = pct + '%';
        } else {
          elBossWrap.hidden = true;
        }
      }
    }

    function syncOverlays(mode, state) {
      document.body.classList.toggle('modal-open', mode !== 'playing');
      if (overlayStart) overlayStart.hidden = mode !== 'start';
      if (overlayPause) overlayPause.hidden = mode !== 'paused';
      if (overlayStageClear) overlayStageClear.hidden = mode !== 'stage_clear';
      if (overlayEnd) overlayEnd.hidden = mode !== 'gameover' && mode !== 'victory';
      if (btnPause) btnPause.hidden = mode !== 'playing' && mode !== 'paused';
      if (btnRestart) btnRestart.hidden = mode !== 'playing' && mode !== 'paused';

      if (mode === 'start') {
        syncStartStats(state);
      } else if (mode === 'stage_clear') {
        if (elClearHeading) elClearHeading.textContent = state.stageName + ' CLEARED';
        if (elClearScore) elClearScore.textContent = String(state.score);
        if (elClearKills) elClearKills.textContent = String(state.kills);
        if (elClearBonus) elClearBonus.textContent = '+' + ((engine.lastStageBonus || 0) + 500);
      } else if (mode === 'gameover' || mode === 'victory') {
        const won = mode === 'victory';
        if (elEndEyebrow) {
          elEndEyebrow.textContent = won ? 'BOUNTY COLLECTED // ALL DISTRICTS CLEAR' : 'HUNTER DOWN';
          elEndEyebrow.className = 'modal-eyebrow ' + (won ? 'cyan-text' : 'pink-text');
        }
        if (elEndHeading) elEndHeading.textContent = won ? 'CONTRACT COMPLETED' : 'CONTRACT FAILED';
        if (elEndMessage) {
          elEndMessage.textContent = won
            ? 'Iron Warden MK-IX terminated in the neon rain. Your bounty payout is wired.'
            : 'The syndicate held the district. Reload, use cover crates, and hunt them down.';
        }
        if (elEndScore) elEndScore.textContent = String(state.score);
        if (elEndBest) elEndBest.textContent = String(state.bestScore);
        if (elEndKills) elEndKills.textContent = String(state.kills);
      }
    }

    const engine = new global.HuntdownEngine(audio, {
      onHudUpdate: syncHud,
      onModeChange: syncOverlays,
      onToast: showToast,
    });

    renderer = new global.HuntdownRenderer(canvas, engine);

    // ==================== KEYBOARD CONTROLS ====================
    const keyMap = {
      ArrowLeft: 'left',
      KeyA: 'left',
      ArrowRight: 'right',
      KeyD: 'right',
      ArrowDown: 'down',
      KeyS: 'down',
      ArrowUp: 'jump',
      KeyW: 'jump',
      Space: 'jump',
      KeyJ: 'fire',
      KeyX: 'fire',
      Enter: 'fire',
      KeyK: 'special',
      KeyZ: 'special',
      ShiftLeft: 'special',
      ShiftRight: 'special',
    };

    const heldKeys = new Set();

    function recalcKeyboardInputs() {
      const actions = ['left', 'right', 'down', 'jump', 'fire', 'special'];
      for (let i = 0; i < actions.length; i++) {
        const act = actions[i];
        let active = false;
        heldKeys.forEach((code) => {
          if (keyMap[code] === act) active = true;
        });
        if (!active && touchActionCounts[act] > 0) active = true;
        engine.setInput(act, active);
      }
    }

    global.addEventListener('keydown', (ev) => {
      const code = ev.code;
      if (code === 'Escape' || code === 'KeyP') {
        if (engine.mode === 'playing' || engine.mode === 'paused') {
          ev.preventDefault();
          engine.togglePause();
        }
        return;
      }
      if (code === 'KeyM') {
        ev.preventDefault();
        audio.toggleMute();
        updateMuteUi();
        return;
      }
      if (code === 'KeyR') {
        if (engine.mode === 'playing' || engine.mode === 'paused' || engine.mode === 'gameover' || engine.mode === 'victory') {
          ev.preventDefault();
          engine.restartRun();
          renderer.render();
        }
        return;
      }
      if ((code === 'Enter' || code === 'Space') && engine.mode === 'start') {
        ev.preventDefault();
        engine.startRun();
        renderer.render();
        return;
      }
      if ((code === 'Enter' || code === 'Space') && engine.mode === 'stage_clear') {
        ev.preventDefault();
        engine.nextStage();
        renderer.render();
        return;
      }

      if (keyMap[code]) {
        ev.preventDefault();
        audio.unlock();
        if (!heldKeys.has(code)) {
          heldKeys.add(code);
          recalcKeyboardInputs();
        }
      }
    });

    global.addEventListener('keyup', (ev) => {
      if (heldKeys.has(ev.code)) {
        heldKeys.delete(ev.code);
        recalcKeyboardInputs();
      }
    });

    global.addEventListener('blur', () => {
      heldKeys.clear();
      clearTouchPointers();
      engine.clearInputs();
    });
    global.addEventListener('pagehide', () => {
      heldKeys.clear();
      clearTouchPointers();
      engine.clearInputs();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        heldKeys.clear();
        clearTouchPointers();
        engine.clearInputs();
        if (engine.mode === 'playing') {
          engine.togglePause();
        } else {
          engine.flushSave();
        }
      }
    });

    // Optional Mouse Click Fire on Canvas during gameplay
    canvas.addEventListener('pointerdown', (ev) => {
      if (ev.pointerType === 'mouse' && ev.button === 0 && engine.mode === 'playing') {
        audio.unlock();
        engine.setInput('fire', true);
      }
    });
    global.addEventListener('pointerup', (ev) => {
      if (ev.pointerType === 'mouse') {
        recalcKeyboardInputs();
      }
    });

    // ==================== MULTI-TOUCH VIRTUAL GAMEPAD ====================
    const pointerToAction = new Map();
    const touchActionCounts = { left: 0, right: 0, down: 0, jump: 0, fire: 0, special: 0 };

    function clearTouchPointers() {
      pointerToAction.clear();
      Object.keys(touchActionCounts).forEach((k) => {
        touchActionCounts[k] = 0;
      });
      if (touchControls) {
        const btns = touchControls.querySelectorAll('.touch-btn');
        for (let i = 0; i < btns.length; i++) btns[i].classList.remove('pressed');
      }
    }

    function bindTouchGamepad() {
      if (!touchControls) return;
      const btns = touchControls.querySelectorAll('.touch-btn[data-action]');
      const releasePointer = (ev) => {
        const rec = pointerToAction.get(ev.pointerId);
        if (!rec) return;
        pointerToAction.delete(ev.pointerId);
        touchActionCounts[rec.action] = Math.max(0, (touchActionCounts[rec.action] || 1) - 1);
        if (touchActionCounts[rec.action] === 0) {
          rec.btn.classList.remove('pressed');
        }
        recalcKeyboardInputs();
      };

      for (let i = 0; i < btns.length; i++) {
        const btn = btns[i];
        const action = btn.getAttribute('data-action');

        btn.addEventListener('pointerdown', (ev) => {
          ev.preventDefault();
          audio.unlock();
          if (btn.setPointerCapture) {
            try {
              btn.setPointerCapture(ev.pointerId);
            } catch (_) {}
          }
          if (!pointerToAction.has(ev.pointerId)) {
            pointerToAction.set(ev.pointerId, { action, btn });
            touchActionCounts[action] = (touchActionCounts[action] || 0) + 1;
            btn.classList.add('pressed');
            recalcKeyboardInputs();
            haptic(12);
          }
        });

        btn.addEventListener('pointerup', releasePointer);
        btn.addEventListener('pointercancel', releasePointer);
        btn.addEventListener('lostpointercapture', releasePointer);
      }

      global.addEventListener('pointerup', releasePointer);
      global.addEventListener('pointercancel', releasePointer);
    }

    const unlockAudioOnce = () => {
      try { audio.unlock(); } catch (_) {}
    };
    global.addEventListener('pointerdown', unlockAudioOnce, { passive: true, once: true });
    global.addEventListener('touchstart', unlockAudioOnce, { passive: true, once: true });

    bindTouchGamepad();

    // ==================== UI BUTTON LISTENERS ====================
    if (btnStartPlay) {
      btnStartPlay.addEventListener('click', () => {
        engine.startRun(engine.save.currentStage || 1);
        renderer.render();
      });
    }
    if (btnStartNew) {
      btnStartNew.addEventListener('click', () => {
        engine.startRun(1);
        renderer.render();
      });
    }
    if (btnResume) {
      btnResume.addEventListener('click', () => {
        engine.togglePause();
        renderer.render();
      });
    }
    if (btnPauseRestart) {
      btnPauseRestart.addEventListener('click', () => {
        engine.restartRun();
        renderer.render();
      });
    }
    if (btnNextStage) {
      btnNextStage.addEventListener('click', () => {
        engine.nextStage();
        renderer.render();
      });
    }
    if (btnPlayAgain) {
      btnPlayAgain.addEventListener('click', () => {
        engine.restartRun();
        renderer.render();
      });
    }
    if (btnBackTitle) {
      btnBackTitle.addEventListener('click', () => {
        engine.resetToTitle();
        renderer.render();
      });
    }
    if (btnTouchToggle) {
      btnTouchToggle.addEventListener('click', () => {
        manualTouchOverride = !touchVisible;
        applyTouchVisibility();
      });
    }
    if (btnMute) {
      btnMute.addEventListener('click', () => {
        audio.toggleMute();
        updateMuteUi();
      });
    }
    if (btnPause) {
      btnPause.addEventListener('click', () => {
        if (engine.mode === 'playing' || engine.mode === 'paused') {
          engine.togglePause();
        }
      });
    }
    if (btnRestart) {
      btnRestart.addEventListener('click', () => {
        engine.restartRun();
        renderer.render();
      });
    }

    // Isolate developer watermark pointer/touch events so clicking opens portfolio cleanly
    const devWatermarks = document.querySelectorAll('.dev-watermark');
    for (let i = 0; i < devWatermarks.length; i++) {
      const wm = devWatermarks[i];
      ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
        wm.addEventListener(evt, (e) => e.stopPropagation());
      });
    }

    // ==================== RESIZE & MAIN LOOP ====================
    function handleResize() {
      renderer.resize();
      applyTouchVisibility();
      renderer.render();
    }

    global.addEventListener('resize', handleResize);
    global.addEventListener('orientationchange', () => global.setTimeout(handleResize, 60));

    let gfxQualityBound = false;
    function bindGraphicsQuality() {
      if (gfxQualityBound || !global.GamesParkGraphics || typeof global.GamesParkGraphics.onChange !== 'function') return;
      gfxQualityBound = true;
      global.GamesParkGraphics.onChange(handleResize);
      handleResize();
    }
    bindGraphicsQuality();
    if (!gfxQualityBound) {
      global.addEventListener('DOMContentLoaded', bindGraphicsQuality, { once: true });
      global.addEventListener('load', bindGraphicsQuality, { once: true });
    }

    // Lifecycle durable flush (visibilitychange / pagehide / beforeunload) + IndexedDB boot hydration
    if (engine.storage) {
      engine.storage.attachLifecycleFlush(() => engine.getFlushPayload());
      engine.storage.hydrate((recovered) => {
        engine.applyRecoveredSave(recovered);
        renderer.render();
      });
    }

    // Initial UI sync & immediate synchronous frame render
    updateMuteUi();
    applyTouchVisibility();
    syncStartStats(engine.getState());
    syncOverlays(engine.mode, engine.getState());
    syncHud(engine.getState());
    renderer.resize();
    renderer.render();

    // Expose Standard GA Automation & State Contract
    global.__GA__ = {
      version: 1,
      getState: function () {
        const st = engine.getState();
        st.touchControlsVisible = touchVisible;
        return st;
      },
      start: function (startDistrict) {
        engine.startRun(startDistrict);
        renderer.resize();
        renderer.render();
        return engine.getState();
      },
      reset: function () {
        heldKeys.clear();
        clearTouchPointers();
        engine.clearInputs();
        engine.resetToTitle();
        renderer.resize();
        renderer.render();
        return engine.getState();
      },
    };

    global.__GA_READY__ = true;

    let lastTs = global.performance ? global.performance.now() : Date.now();
    function frame(ts) {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      engine.update(dt);
      renderer.render();
      global.requestAnimationFrame(frame);
    }
    global.requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
