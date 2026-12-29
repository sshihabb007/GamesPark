/* Leo's Fortune: Gold Trail — Main Controller, Multi-Touch Gamepad & GA API */
(function (global) {
  'use strict';

  function boot() {
    var appEl = document.getElementById('app');
    var canvas = document.getElementById('game-canvas');
    if (!canvas || !global.LeosAudio || !global.LeosEngine || !global.LeosRenderer) return;

    // HUD & Modal DOM References
    var hudStageNum = document.getElementById('hud-stage-num');
    var hudStageName = document.getElementById('hud-stage-name');
    var hudCoins = document.getElementById('hud-coins');
    var hudScore = document.getElementById('hud-score');
    var hudCombo = document.getElementById('hud-combo');
    var hudComboVal = document.getElementById('hud-combo-val');
    var hudLives = document.getElementById('hud-lives');
    var hudToast = document.getElementById('hud-toast');

    var btnHub = document.getElementById('btn-hub');
    var btnTouchToggle = document.getElementById('btn-touch-toggle');
    var btnMute = document.getElementById('btn-mute');
    var iconSoundOn = document.getElementById('icon-sound-on');
    var iconSoundOff = document.getElementById('icon-sound-off');
    var btnRestart = document.getElementById('btn-restart');
    var btnPause = document.getElementById('btn-pause');

    var touchNav = document.getElementById('touch-controls');
    var touchButtons = Array.prototype.slice.call(document.querySelectorAll('.touch-btn[data-action]'));

    var modalStart = document.getElementById('modal-start');
    var modalPause = document.getElementById('modal-pause');
    var modalResult = document.getElementById('modal-result');

    var startBestScore = document.getElementById('start-best-score');
    var startCurrentStage = document.getElementById('start-current-stage');
    var startClearedCount = document.getElementById('start-cleared-count');
    var startPlays = document.getElementById('start-plays');
    var startClearedBadge = document.getElementById('start-cleared-badge');
    var stageChips = Array.prototype.slice.call(document.querySelectorAll('.stage-chip[data-stage]'));
    var btnStart = document.getElementById('btn-start');

    var btnResume = document.getElementById('btn-resume');
    var btnPauseRestart = document.getElementById('btn-pause-restart');
    var btnPauseMenu = document.getElementById('btn-pause-menu');

    var resultKicker = document.getElementById('result-kicker');
    var resultHeading = document.getElementById('result-heading');
    var resultDesc = document.getElementById('result-desc');
    var resultCoins = document.getElementById('result-coins');
    var resultScore = document.getElementById('result-score');
    var resultBest = document.getElementById('result-best');
    var resultBonus = document.getElementById('result-bonus');
    var btnResultPrimary = document.getElementById('btn-result-primary');
    var btnResultRetry = document.getElementById('btn-result-retry');
    var btnResultMenu = document.getElementById('btn-result-menu');

    var selectedStageIndex = 0;
    var userSelectedStage = false;
    var toastTimer = null;
    var touchOverride = null; // null = auto (touch device OR innerWidth <= 960)

    var audio = global.LeosAudio.create();
    var engine = global.LeosEngine.create(audio, {
      hudChange: syncHud,
      modeChange: syncModals,
      toast: showToast
    });
    var renderer = global.LeosRenderer.create(canvas, engine);
    selectedStageIndex = Math.max(0, Math.min(engine.stageDefs.length - 1, (engine.state.currentStage || 1) - 1));

    /* ================= INPUT STATE (KEYBOARD + MULTI-TOUCH) ================= */
    var keyState = { left: false, right: false, inflate: false, drop: false };
    var pointerActions = new Map(); // pointerId -> { action, el }

    function recomputeInputs() {
      var active = {
        left: keyState.left,
        right: keyState.right,
        inflate: keyState.inflate,
        drop: keyState.drop
      };
      pointerActions.forEach(function (entry) {
        if (entry && entry.action in active) {
          active[entry.action] = true;
        }
      });
      engine.setInput('left', active.left);
      engine.setInput('right', active.right);
      engine.setInput('inflate', active.inflate);
      engine.setInput('drop', active.drop);
    }

    function releaseAllInputs() {
      keyState.left = false;
      keyState.right = false;
      keyState.inflate = false;
      keyState.drop = false;
      pointerActions.forEach(function (entry) {
        if (entry && entry.el) entry.el.classList.remove('pressed');
      });
      pointerActions.clear();
      engine.clearInputs();
    }

    function mapKeyToAction(code, key) {
      if (code === 'ArrowLeft' || code === 'KeyA' || key === 'a' || key === 'A') return 'left';
      if (code === 'ArrowRight' || code === 'KeyD' || key === 'd' || key === 'D') return 'right';
      if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW' || key === 'w' || key === 'W') return 'inflate';
      if (code === 'ArrowDown' || code === 'KeyS' || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK' || key === 's' || key === 'S' || key === 'k' || key === 'K') return 'drop';
      return null;
    }

    window.addEventListener('keydown', function (e) {
      audio.unlock();
      var code = e.code;
      var key = e.key;

      if (code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight') {
        e.preventDefault();
      }

      if (code === 'KeyM' || key === 'm' || key === 'M') {
        if (!e.repeat) toggleMute();
        return;
      }

      if (code === 'Escape') {
        if (!e.repeat) {
          if (engine.state.mode === 'playing') engine.setPaused(true);
          else if (engine.state.mode === 'paused') engine.setPaused(false);
        }
        return;
      }

      if (code === 'KeyR' || key === 'r' || key === 'R') {
        if (!e.repeat && engine.state.mode !== 'title') {
          releaseAllInputs();
          engine.reset();
          if (engine.state.mode !== 'playing') engine.start(engine.state.stageIndex);
          renderer.render();
          showToast('Stage Restarted');
        }
        return;
      }

      if (code === 'Enter' && !e.repeat) {
        if (engine.state.mode === 'title') {
          startSelectedAdventure();
          return;
        }
        if (engine.state.mode === 'stage_clear' || engine.state.mode === 'victory' || engine.state.mode === 'gameover') {
          handleResultPrimary();
          return;
        }
      }

      var action = mapKeyToAction(code, key);
      if (action) {
        keyState[action] = true;
        recomputeInputs();
      }
    }, { passive: false });

    window.addEventListener('keyup', function (e) {
      var action = mapKeyToAction(e.code, e.key);
      if (action) {
        keyState[action] = false;
        recomputeInputs();
      }
    });

    window.addEventListener('blur', releaseAllInputs);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        releaseAllInputs();
        audio.silenceLoop();
        if (engine.state.mode === 'playing') {
          engine.setPaused(true);
        } else {
          engine.flushSave();
        }
      }
    });

    /* ================= MULTI-TOUCH VIRTUAL GAMEPAD ================= */
    function haptic(ms) {
      try {
        if (global.AndroidHaptics) global.AndroidHaptics.vibrate(ms || 12);
        else if (navigator.vibrate) navigator.vibrate(ms || 12);
      } catch (_) {}
    }

    function isAutoTouchViewport() {
      if (global.GamesParkLandscape && global.GamesParkLandscape.isTouchDevice()) return true;
      var hasTouch = ('ontouchstart' in global) ||
        (navigator.maxTouchPoints > 0) ||
        (global.matchMedia && (global.matchMedia('(pointer: coarse)').matches || global.matchMedia('(hover: none)').matches));
      return hasTouch || global.innerWidth <= 960;
    }

    function updateTouchVisibility() {
      var show = touchOverride !== null ? touchOverride : isAutoTouchViewport();
      if (touchNav) {
        touchNav.classList.toggle('hidden', !show);
        touchNav.classList.toggle('is-visible', Boolean(show));
      }
      document.body.classList.toggle('touch-open', Boolean(show));
      if (touchOverride !== null) {
        document.body.setAttribute('data-touch-override', show ? 'on' : 'off');
      } else {
        document.body.removeAttribute('data-touch-override');
      }
      if (btnTouchToggle) btnTouchToggle.setAttribute('aria-pressed', show ? 'true' : 'false');
    }

    function releasePointer(pointerId) {
      var entry = pointerActions.get(pointerId);
      if (!entry) return;
      pointerActions.delete(pointerId);
      var stillHeld = false;
      pointerActions.forEach(function (other) {
        if (other && other.el === entry.el) stillHeld = true;
      });
      if (entry.el && !stillHeld) entry.el.classList.remove('pressed');
      recomputeInputs();
    }

    touchButtons.forEach(function (btn) {
      var action = btn.getAttribute('data-action');
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        e.stopPropagation();
        audio.unlock();
        haptic(12);
        try {
          btn.setPointerCapture(e.pointerId);
        } catch (_) {}
        pointerActions.set(e.pointerId, { action: action, el: btn });
        btn.classList.add('pressed');
        recomputeInputs();
      }, { passive: false });

      btn.addEventListener('pointerup', function (e) {
        e.preventDefault();
        releasePointer(e.pointerId);
      }, { passive: false });

      btn.addEventListener('pointercancel', function (e) {
        releasePointer(e.pointerId);
      });

      btn.addEventListener('lostpointercapture', function (e) {
        releasePointer(e.pointerId);
      });

      btn.addEventListener('contextmenu', function (e) {
        e.preventDefault();
      });
    });

    // Global iOS Safari first-gesture WebAudio unlock
    function unlockAudioOnce() {
      audio.unlock();
    }
    global.addEventListener('pointerdown', unlockAudioOnce, { once: true, passive: true });
    global.addEventListener('touchstart', unlockAudioOnce, { once: true, passive: true });

    // Hide standalone Hub button when embedded inside Hub Play Theatre iframe
    if (btnHub) {
      var inIframe = false;
      try { inIframe = global.self !== global.top; } catch (_) { inIframe = true; }
      btnHub.hidden = inIframe;
      ['pointerdown', 'mousedown', 'touchstart'].forEach(function (evt) {
        btnHub.addEventListener(evt, function (e) { e.stopPropagation(); });
      });
    }

    /* ================= HUD & MODALS SYNC ================= */
    function showToast(msg) {
      if (!hudToast) return;
      hudToast.textContent = msg;
      hudToast.classList.remove('hidden');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        hudToast.classList.add('hidden');
      }, 1900);
    }

    function syncHud() {
      if (!engine) return;
      var st = engine.state;
      if (!st || !st.stage) return;

      if (hudStageNum) hudStageNum.textContent = (st.stageIndex + 1) + '/' + engine.stageDefs.length;
      if (hudStageName) hudStageName.textContent = st.stage.shortName;
      if (hudCoins) hudCoins.textContent = st.coinsCollected + '/' + st.totalCoins;
      if (hudScore) hudScore.textContent = String(st.score);

      if (hudCombo && hudComboVal) {
        if (st.combo >= 2 && st.comboTimer > 0) {
          hudComboVal.textContent = 'x' + st.combo;
          hudCombo.classList.remove('hidden');
        } else {
          hudCombo.classList.add('hidden');
        }
      }

      if (hudLives) {
        var html = '';
        for (var i = 0; i < 3; i++) {
          html += '<span class="life-pip' + (i >= st.lives ? ' lost' : '') + '"></span>';
        }
        hudLives.innerHTML = html;
      }

      if (startBestScore) startBestScore.textContent = String(st.bestScore);
      if (startCurrentStage) startCurrentStage.textContent = st.currentStageLabel || ('Stage ' + (st.currentStage || 1));
      if (startClearedCount) startClearedCount.textContent = (st.clearedCount || 0) + '/' + engine.stageDefs.length;
      if (startPlays) startPlays.textContent = String(st.plays || 0);
      if (startClearedBadge) startClearedBadge.classList.toggle('hidden', !st.cleared);
      updateStartCtaLabel();
    }

    function updateStartCtaLabel() {
      if (!btnStart || !engine) return;
      var st = engine.state;
      var curStage = st.currentStage || 1;
      var isResumeTarget = selectedStageIndex + 1 === curStage && (curStage > 1 || st.inProgress);
      if (isResumeTarget) {
        btnStart.textContent = 'Continue Stage ' + curStage;
      } else if (selectedStageIndex > 0) {
        btnStart.textContent = 'Play Stage ' + (selectedStageIndex + 1);
      } else {
        btnStart.textContent = 'Play Adventure';
      }
    }

    function syncModals() {
      if (!engine) return;
      var st = engine.state;
      var mode = st.mode;

      modalStart.classList.toggle('hidden', mode !== 'title');
      modalPause.classList.toggle('hidden', mode !== 'paused');
      var showResult = mode === 'stage_clear' || mode === 'victory' || mode === 'gameover';
      modalResult.classList.toggle('hidden', !showResult);

      if (showResult) {
        resultCoins.textContent = st.coinsCollected + ' / ' + st.totalCoins;
        resultScore.textContent = String(st.score);
        resultBest.textContent = String(st.bestScore);
        resultBonus.classList.toggle('hidden', !st.allCoinsBonus || mode === 'gameover');

        if (mode === 'stage_clear') {
          resultKicker.textContent = 'STAGE ' + (st.stageIndex + 1) + ' COMPLETE';
          resultHeading.textContent = st.stage.name + ' Cleared!';
          resultDesc.textContent = 'The golden trail leads deeper into the steampunk caverns ahead.';
          btnResultPrimary.textContent = 'Next Stage';
        } else if (mode === 'victory') {
          resultKicker.textContent = 'GRAND TREASURE RECLAIMED';
          resultHeading.textContent = 'Leo\'s Fortune Restored!';
          resultDesc.textContent = 'You rolled, glided, and slammed through all 3 steampunk stages to claim the Grand Gold Chest!';
          btnResultPrimary.textContent = 'Play Again';
        } else {
          resultKicker.textContent = 'OUT OF LIVES';
          resultHeading.textContent = 'So Close, Leo!';
          resultDesc.textContent = 'Hold Float to glide safely over spiked gears and heavy-drop onto slopes for momentum.';
          btnResultPrimary.textContent = 'Try Again';
        }
      }
      syncHud();
    }

    function toggleMute() {
      var muted = audio.toggleMute();
      if (iconSoundOn) iconSoundOn.classList.toggle('hidden', muted);
      if (iconSoundOff) iconSoundOff.classList.toggle('hidden', !muted);
      if (btnMute) btnMute.setAttribute('aria-pressed', muted ? 'true' : 'false');
    }

    function startSelectedAdventure() {
      audio.unlock();
      releaseAllInputs();
      engine.start(selectedStageIndex);
      renderer.render();
    }

    function handleResultPrimary() {
      audio.unlock();
      releaseAllInputs();
      var mode = engine.state.mode;
      if (mode === 'stage_clear') {
        var nextIdx = Math.min(engine.stageDefs.length - 1, engine.state.stageIndex + 1);
        selectedStageIndex = nextIdx;
        updateStageChipUI();
        engine.start();
      } else if (mode === 'victory') {
        selectedStageIndex = 0;
        updateStageChipUI();
        engine.start(0);
      } else {
        engine.start(engine.state.stageIndex);
      }
      renderer.render();
    }

    function updateStageChipUI() {
      stageChips.forEach(function (chip) {
        var idx = parseInt(chip.getAttribute('data-stage'), 10);
        chip.classList.toggle('active', idx === selectedStageIndex);
      });
      updateStartCtaLabel();
    }

    /* ================= BUTTON WIRING ================= */
    stageChips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        audio.unlock();
        userSelectedStage = true;
        selectedStageIndex = parseInt(chip.getAttribute('data-stage'), 10) || 0;
        updateStageChipUI();
        engine.loadStage(selectedStageIndex, false);
        renderer.render();
      });
    });

    if (btnStart) btnStart.addEventListener('click', startSelectedAdventure);
    if (btnResume) btnResume.addEventListener('click', function () {
      audio.unlock();
      engine.setPaused(false);
    });
    if (btnPauseRestart) btnPauseRestart.addEventListener('click', function () {
      audio.unlock();
      releaseAllInputs();
      engine.reset(engine.state.stageIndex);
      renderer.render();
    });
    if (btnPauseMenu) btnPauseMenu.addEventListener('click', function () {
      releaseAllInputs();
      userSelectedStage = false;
      engine.goToTitle();
      selectedStageIndex = Math.max(0, Math.min(engine.stageDefs.length - 1, (engine.state.currentStage || 1) - 1));
      updateStageChipUI();
      renderer.render();
    });

    if (btnResultPrimary) btnResultPrimary.addEventListener('click', handleResultPrimary);
    if (btnResultRetry) btnResultRetry.addEventListener('click', function () {
      audio.unlock();
      releaseAllInputs();
      engine.loadStage(engine.state.stageIndex, false);
      engine.start(engine.state.stageIndex);
      renderer.render();
    });
    if (btnResultMenu) btnResultMenu.addEventListener('click', function () {
      releaseAllInputs();
      userSelectedStage = false;
      engine.goToTitle();
      selectedStageIndex = Math.max(0, Math.min(engine.stageDefs.length - 1, (engine.state.currentStage || 1) - 1));
      updateStageChipUI();
      renderer.render();
    });

    if (btnTouchToggle) btnTouchToggle.addEventListener('click', function () {
      var currentlyShown = touchOverride !== null ? touchOverride : isAutoTouchViewport();
      touchOverride = !currentlyShown;
      updateTouchVisibility();
    });

    if (btnMute) btnMute.addEventListener('click', function () {
      audio.unlock();
      toggleMute();
    });

    if (btnRestart) btnRestart.addEventListener('click', function () {
      audio.unlock();
      releaseAllInputs();
      engine.loadStage(engine.state.stageIndex, false);
      if (engine.state.mode !== 'title') {
        engine.start(engine.state.stageIndex);
      }
      renderer.render();
      showToast('Stage Restarted');
    });

    if (btnPause) btnPause.addEventListener('click', function () {
      audio.unlock();
      if (engine.state.mode === 'playing') engine.setPaused(true);
      else if (engine.state.mode === 'paused') engine.setPaused(false);
    });

    // Isolate developer watermark pointer/touch events so clicking opens portfolio cleanly
    var devWatermarks = document.querySelectorAll('.dev-watermark');
    Array.prototype.forEach.call(devWatermarks, function (el) {
      ['pointerdown', 'mousedown', 'touchstart'].forEach(function (evt) {
        el.addEventListener(evt, function (e) {
          e.stopPropagation();
        });
      });
    });

    /* ================= RESIZE & ANIMATION LOOP ================= */
    function handleResize() {
      var stageEl = appEl || canvas;
      var size = global.GamesParkLandscape
        ? global.GamesParkLandscape.getStageSize(stageEl)
        : { width: stageEl.clientWidth || global.innerWidth, height: stageEl.clientHeight || global.innerHeight };
      renderer.resize(size.width || global.innerWidth, size.height || global.innerHeight);
      updateTouchVisibility();
      renderer.render();
    }

    global.addEventListener('resize', handleResize);
    global.addEventListener('orientationchange', function () {
      global.setTimeout(handleResize, 60);
    });
    var graphicsBound = false;
    function bindGraphicsQuality(reflow) {
      if (graphicsBound) return;
      if (global.GamesParkGraphics && typeof global.GamesParkGraphics.onChange === 'function') {
        graphicsBound = true;
        global.GamesParkGraphics.onChange(function () {
          handleResize();
        });
        if (reflow) handleResize();
      }
    }
    bindGraphicsQuality(false);
    if (!graphicsBound) {
      global.addEventListener('load', function () {
        bindGraphicsQuality(true);
      }, { once: true });
    }

    var lastTs = 0;
    function frame(ts) {
      if (!lastTs) lastTs = ts;
      var dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      engine.step(dt);
      renderer.render();
      global.requestAnimationFrame(frame);
    }

    /* ================= GAMESPARK AUTOMATION CONTRACT ================= */
    global.__GA__ = {
      version: 1,
      getState: function () {
        return engine.getSnapshot();
      },
      start: function (stageIndex) {
        releaseAllInputs();
        if (typeof stageIndex === 'number' && !isNaN(stageIndex)) {
          selectedStageIndex = Math.max(0, Math.min(engine.stageDefs.length - 1, stageIndex | 0));
          updateStageChipUI();
          engine.start(selectedStageIndex);
        } else {
          engine.start(engine.state.mode === 'title' ? selectedStageIndex : undefined);
        }
        syncModals();
        renderer.render();
        return engine.getSnapshot();
      },
      reset: function () {
        releaseAllInputs();
        engine.reset();
        syncModals();
        renderer.render();
        return engine.getSnapshot();
      }
    };

    // Lifecycle durable flush (visibilitychange / pagehide / beforeunload) + IndexedDB boot hydration
    if (engine.storage) {
      engine.storage.attachLifecycleFlush(function () {
        return engine.getFlushPayload();
      });
      engine.storage.hydrate(function (recovered) {
        engine.applyRecoveredSave(recovered);
        if (engine.state.mode === 'title' && !userSelectedStage) {
          selectedStageIndex = Math.max(0, Math.min(engine.stageDefs.length - 1, (recovered.currentStage || 1) - 1));
        }
        updateStageChipUI();
        syncModals();
        renderer.render();
      });
    }

    // Initial layout, HUD sync, and immediate vibrant Frame-1 render!
    updateStageChipUI();
    handleResize();
    syncModals();
    renderer.render();

    global.__GA_READY__ = true;

    global.requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window);
