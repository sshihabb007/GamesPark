/* Typoman: Living Letters — Main Boot, Controls, Interactive Scrambler, HUD & __GA__ Bridge */
(function (global) {
  'use strict';

  function boot() {
    const appEl = document.getElementById('app');
    const canvas = document.getElementById('game-canvas');
    if (!appEl || !canvas) return;

    const hudStageNum = document.getElementById('hud-stage-num');
    const hudStageName = document.getElementById('hud-stage-name');
    const hudWords = document.getElementById('hud-words');
    const hudGoalBtn = document.getElementById('hud-goal');
    const hudGoalText = document.getElementById('hud-goal-text');
    const hudScore = document.getElementById('hud-score');

    const btnScramblerToggle = document.getElementById('btn-scrambler-toggle');
    const btnTouchToggle = document.getElementById('btn-touch-toggle');
    const btnMute = document.getElementById('btn-mute');
    const muteGlyph = document.getElementById('mute-glyph');
    const btnRestart = document.getElementById('btn-restart');
    const btnPause = document.getElementById('btn-pause');

    const toastEl = document.getElementById('toast-banner');

    const scramblerBar = document.getElementById('scrambler-bar');
    const scramblerZoneLabel = document.getElementById('scrambler-zone-label');
    const scramblerHint = document.getElementById('scrambler-hint');
    const scramblerTiles = document.getElementById('scrambler-tiles');
    const btnScramblerClose = document.getElementById('btn-scrambler-close');

    const touchControlsEl = document.getElementById('touch-controls');

    const overlayStart = document.getElementById('overlay-start');
    const startSaveInfo = document.getElementById('start-save-info');
    const startBestScore = document.getElementById('start-best-score');
    const startCurrentStage = document.getElementById('start-current-stage');
    const startClearedStatus = document.getElementById('start-cleared-status');
    const startPlays = document.getElementById('start-plays');
    const btnStart = document.getElementById('btn-start');
    const btnContinue = document.getElementById('btn-continue');

    const overlayPause = document.getElementById('overlay-pause');
    const pauseStageDesc = document.getElementById('pause-stage-desc');
    const btnResume = document.getElementById('btn-resume');
    const btnPauseRestart = document.getElementById('btn-pause-restart');
    const btnPauseMenu = document.getElementById('btn-pause-menu');

    const overlayStageClear = document.getElementById('overlay-stage-clear');
    const clearSummary = document.getElementById('clear-summary');
    const clearWords = document.getElementById('clear-words');
    const clearBonus = document.getElementById('clear-bonus');
    const clearScore = document.getElementById('clear-score');
    const btnNextStage = document.getElementById('btn-next-stage');

    const overlayVictory = document.getElementById('overlay-victory');
    const victoryScore = document.getElementById('victory-score');
    const victoryBest = document.getElementById('victory-best');
    const victoryWords = document.getElementById('victory-words');
    const btnPlayAgain = document.getElementById('btn-play-again');
    const btnVictoryMenu = document.getElementById('btn-victory-menu');

    let toastTimer = null;
    let selectedTileId = null;
    let scramblerManualPref = null; // null = auto near zone, true = forced open, false = forced hidden
    let touchManualPref = null;     // null = auto detect, true = shown, false = hidden
    let lastScramblerSig = '';
    let lastHudSig = '';

    const audio = global.TypomanAudio.create();

    // Hide standalone Hub links when embedded inside Hub Play Theatre iframe
    (function syncStandaloneHubLinks() {
      let inIframe = false;
      try { inIframe = global.self !== global.top; } catch (_e) { inIframe = true; }
      document.querySelectorAll('.standalone-hub-link').forEach(function (el) {
        el.hidden = inIframe;
      });
    })();

    function haptic(ms) {
      try {
        if (global.AndroidHaptics) global.AndroidHaptics.vibrate(ms || 10);
        else if (navigator.vibrate) navigator.vibrate(ms || 10);
      } catch (_e) {}
    }

    global.addEventListener('pointerdown', function () { audio.unlock(); }, { once: true, passive: true });
    global.addEventListener('touchstart', function () { audio.unlock(); }, { once: true, passive: true });

    function showToast(message) {
      if (!toastEl || !message) return;
      toastEl.textContent = message;
      toastEl.hidden = false;
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        toastEl.hidden = true;
      }, 2800);
    }

    let engine = null;
    engine = global.TypomanEngine.create(audio, {
      onToast: showToast,
      onZoneChange: function () {
        if (!engine) return;
        selectedTileId = null;
        if (scramblerManualPref === false) {
          scramblerManualPref = null;
        }
        syncScrambler(true);
      },
      onStageClear: function () {
        if (!engine) return;
        selectedTileId = null;
        syncUI();
      },
      onVictory: function () {
        if (!engine) return;
        selectedTileId = null;
        syncUI();
      },
      onStateChange: function () {
        if (!engine) return;
        syncUI();
      }
    });

    const renderer = global.TypomanRenderer.create(canvas, engine);

    function detectTouchDefault() {
      if (global.GamesParkLandscape && global.GamesParkLandscape.isTouchDevice()) return true;
      const hasTouch = ('ontouchstart' in global) || (navigator.maxTouchPoints > 0) ||
        (global.matchMedia && (global.matchMedia('(pointer: coarse)').matches || global.matchMedia('(hover: none)').matches));
      const narrow = (global.innerWidth || 1280) <= 960;
      return Boolean(hasTouch || narrow);
    }

    function isTouchVisible() {
      if (touchManualPref !== null) return touchManualPref;
      return detectTouchDefault();
    }

    function syncTouchControls() {
      if (!engine) return;
      const enabled = isTouchVisible();
      const playing = engine.state.mode === 'playing';
      const show = enabled && playing;
      touchControlsEl.hidden = !show;
      touchControlsEl.classList.toggle('is-visible', show);
      touchControlsEl.classList.toggle('is-forced-off', touchManualPref === false);
      document.body.classList.toggle('tm-playing', playing);
      document.body.classList.toggle('touch-open', show);
      document.body.classList.toggle('touch-closed', touchManualPref === false);
      appEl.classList.toggle('has-touch-controls', show);
      btnTouchToggle.setAttribute('aria-pressed', String(enabled));
    }

    function getScramblerTargetZone() {
      const def = engine.state.stageDef;
      if (!def || !def.zones.length) return null;
      if (engine.state.activeZoneId) {
        const found = def.zones.find(function (z) { return z.id === engine.state.activeZoneId; });
        if (found) return found;
      }
      // Fallback to nearest zone to Hero when manually opened
      const h = engine.state.hero;
      const hcx = h ? h.x + h.w * 0.5 : 0;
      let best = def.zones[0];
      let bestD = Infinity;
      for (let i = 0; i < def.zones.length; i++) {
        const z = def.zones[i];
        const d = Math.abs(hcx - (z.x + z.w * 0.5));
        if (d < bestD) {
          bestD = d;
          best = z;
        }
      }
      return best;
    }

    function shouldShowScrambler() {
      if (engine.state.mode !== 'playing') return false;
      if (scramblerManualPref === true) return true;
      if (scramblerManualPref === false) return false;
      return Boolean(engine.state.activeZoneId);
    }

    function syncScrambler(force) {
      const visible = shouldShowScrambler();
      btnScramblerToggle.setAttribute('aria-pressed', String(visible));
      if (!visible) {
        if (!scramblerBar.hidden) scramblerBar.hidden = true;
        return;
      }

      const zone = getScramblerTargetZone();
      if (!zone) {
        scramblerBar.hidden = true;
        return;
      }
      scramblerBar.hidden = false;

      const zoneLetters = engine.getZoneLetters(zone.id);
      const sig = zone.id + '|' + (selectedTileId || '') + '|' + zoneLetters.map(function (l) {
        const unlocked = engine.isLetterUnlockedInZone(l, zone) ? '1' : '0';
        return l.id + ':' + l.char + ':' + unlocked + ':' + (l.activeWord || '');
      }).join(',');

      if (!force && sig === lastScramblerSig) return;
      lastScramblerSig = sig;

      scramblerZoneLabel.textContent = zone.name;
      const solved = zone.targetWords.some(function (w) { return engine.state.activePowerWords.has(w); });
      if (solved) {
        scramblerHint.textContent = 'Word active!';
      } else if (selectedTileId) {
        scramblerHint.textContent = 'Tap another letter to swap';
      } else {
        scramblerHint.textContent = 'Tap two tiles to swap';
      }

      scramblerTiles.innerHTML = '';
      for (let i = 0; i < zoneLetters.length; i++) {
        const lt = zoneLetters[i];
        const unlocked = engine.isLetterUnlockedInZone(lt, zone);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tm-scrambler-tile';
        if (lt.id === selectedTileId) btn.classList.add('is-selected');
        if (lt.activeWord) btn.classList.add('is-active-word');
        if (!unlocked) btn.classList.add('is-remote');
        btn.textContent = lt.char;
        btn.setAttribute('aria-label', 'Letter ' + lt.char + (unlocked ? '' : ' — fetch from ledge'));

        if (!unlocked) {
          const badge = document.createElement('span');
          badge.className = 'tm-scrambler-tile-badge';
          badge.textContent = 'FETCH';
          btn.appendChild(badge);
        }

        (function (letterObj, isUnlocked) {
          btn.addEventListener('click', function () {
            audio.unlock();
            if (!isUnlocked) {
              audio.playTypewriter();
              showToast('Jump to the ledge and bring ' + letterObj.char + ' down (or carry it to DOOM).');
              return;
            }
            if (!selectedTileId) {
              selectedTileId = letterObj.id;
              audio.playTypewriter();
              syncScrambler(true);
            } else if (selectedTileId === letterObj.id) {
              selectedTileId = null;
              audio.playTypewriter();
              syncScrambler(true);
            } else {
              const firstId = selectedTileId;
              selectedTileId = null;
              engine.swapLettersById(firstId, letterObj.id);
              syncScrambler(true);
            }
          });
        })(lt, unlocked);

        scramblerTiles.appendChild(btn);
      }
    }

    function syncUI() {
      if (!engine) return;
      const snap = engine.getSnapshot();
      const mode = snap.mode;

      // Overlays
      overlayStart.hidden = mode !== 'ready';
      overlayPause.hidden = mode !== 'paused';
      overlayStageClear.hidden = mode !== 'stage_clear';
      overlayVictory.hidden = mode !== 'victory';

      // Start screen save info & Continue button (stays visible even after clearing!)
      if (mode === 'ready') {
        const curStage = Math.max(1, Math.min(snap.totalStages, snap.currentStage || snap.savedStage || 1));
        const hasStats = snap.plays > 0 || snap.bestScore > 0 || curStage > 1 || snap.savedStage > 1 || snap.cleared;
        startSaveInfo.hidden = !hasStats;
        if (hasStats) {
          startBestScore.textContent = snap.bestScore.toLocaleString();
          if (startCurrentStage) startCurrentStage.textContent = curStage + '/' + snap.totalStages;
          if (startClearedStatus) {
            startClearedStatus.textContent = snap.cleared
              ? (snap.clearedCount > 1 ? ('Yes (' + snap.clearedCount + ')') : 'Yes')
              : 'No';
          }
          if (startPlays) startPlays.textContent = String(snap.plays || 0);
        }
        const canContinue = curStage > 1;
        btnContinue.hidden = !canContinue;
        if (canContinue) {
          btnContinue.textContent = 'Continue Stage ' + curStage;
          btnStart.textContent = 'New Run (Stage 1)';
          btnStart.classList.remove('tm-btn-primary');
          btnStart.classList.add('tm-btn-secondary');
        } else {
          btnStart.textContent = 'Enter the Ruins';
          btnStart.classList.add('tm-btn-primary');
          btnStart.classList.remove('tm-btn-secondary');
        }
      }

      if (mode === 'paused') {
        pauseStageDesc.textContent = 'Stage ' + snap.stage + '/5: ' + snap.stageName;
      }

      if (mode === 'stage_clear') {
        clearSummary.textContent = engine.state.stageDef.clearSummary || ('You cleared ' + snap.stageName + '.');
        clearBonus.textContent = '+' + snap.lastStageBonus;
        clearScore.textContent = String(snap.score);
        clearWords.innerHTML = '';
        snap.formedWords.forEach(function (w) {
          const span = document.createElement('span');
          span.className = 'tm-word-badge';
          span.textContent = w;
          clearWords.appendChild(span);
        });
      }

      if (mode === 'victory') {
        victoryScore.textContent = String(snap.score);
        victoryBest.textContent = String(snap.bestScore);
        victoryWords.textContent = String(snap.totalWordsForged);
      }

      // HUD
      const hudSig = snap.stage + '|' + snap.score + '|' + snap.formedWords.join(',') + '|' + snap.goal;
      if (hudSig !== lastHudSig) {
        lastHudSig = hudSig;
        hudStageNum.textContent = snap.stage + '/' + snap.totalStages;
        hudStageName.textContent = snap.stageName;
        hudScore.textContent = String(snap.score);
        hudGoalText.textContent = snap.goal;

        hudWords.innerHTML = '';
        snap.formedWords.forEach(function (w) {
          const pill = document.createElement('span');
          pill.className = 'tm-word-badge';
          pill.textContent = w;
          hudWords.appendChild(pill);
        });
      }

      btnMute.setAttribute('aria-pressed', String(audio.isMuted()));
      muteGlyph.textContent = audio.isMuted() ? '\u2715' : '\u266B';

      syncTouchControls();
      syncScrambler(false);
    }

    // === Keyboard Input ===
    function onKeyDown(e) {
      const code = e.code;
      const key = (e.key || '').toLowerCase();

      if (code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight' || code === 'Tab') {
        e.preventDefault();
      }

      audio.unlock();

      if (key === 'm') {
        audio.toggleMute();
        syncUI();
        return;
      }

      if (code === 'Escape') {
        if (engine.state.mode === 'playing') engine.setPaused(true);
        else if (engine.state.mode === 'paused') engine.setPaused(false);
        return;
      }

      if (code === 'Enter') {
        if (engine.state.mode === 'ready') {
          engine.start(0);
          return;
        }
        if (engine.state.mode === 'stage_clear') {
          engine.nextStage();
          return;
        }
        if (engine.state.mode === 'victory') {
          engine.start(0);
          return;
        }
      }

      if (engine.state.mode !== 'playing') return;

      if (key === 'r' && !e.repeat) {
        selectedTileId = null;
        engine.restartStage();
        showToast('Stage restarted');
        return;
      }

      if (code === 'Tab' && !e.repeat) {
        scramblerManualPref = !shouldShowScrambler();
        syncScrambler(true);
        return;
      }

      const inp = engine.state.input;
      if (code === 'ArrowLeft' || key === 'a') inp.left = true;
      if (code === 'ArrowRight' || key === 'd') inp.right = true;
      if (code === 'ArrowDown' || key === 's') {
        inp.down = true;
        if (!e.repeat) inp.grabPressed = true;
      }
      if ((code === 'ArrowUp' || code === 'Space' || key === 'w') && !e.repeat) {
        inp.jump = true;
        inp.jumpPressed = true;
      }
      if ((key === 'e' || key === 'j') && !e.repeat) {
        inp.grabPressed = true;
      }
      if ((key === 'q' || key === 'k') && !e.repeat) {
        inp.swapPressed = true;
      }
    }

    function onKeyUp(e) {
      const code = e.code;
      const key = (e.key || '').toLowerCase();
      const inp = engine.state.input;
      if (code === 'ArrowLeft' || key === 'a') inp.left = false;
      if (code === 'ArrowRight' || key === 'd') inp.right = false;
      if (code === 'ArrowDown' || key === 's') inp.down = false;
      if (code === 'ArrowUp' || code === 'Space' || key === 'w') inp.jump = false;
    }

    global.addEventListener('keydown', onKeyDown, { passive: false });
    global.addEventListener('keyup', onKeyUp);
    function clearAllTouchAndKeys() {
      engine.state.input.left = false;
      engine.state.input.right = false;
      engine.state.input.down = false;
      engine.state.input.jump = false;
      activePointers.clear();
      touchButtons.forEach(function (b) { b.classList.remove('is-pressed'); });
    }
    global.addEventListener('blur', function () {
      clearAllTouchAndKeys();
      engine.flushSave();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        clearAllTouchAndKeys();
        if (engine.state.mode === 'playing') {
          engine.setPaused(true);
        } else {
          engine.flushSave();
        }
      }
    });
    engine.attachLifecycleFlush();

    // === Multi-Touch Virtual Controls (with setPointerCapture) ===
    const activePointers = new Map();

    function applyControlDown(control) {
      audio.unlock();
      const inp = engine.state.input;
      if (control === 'left') inp.left = true;
      else if (control === 'right') inp.right = true;
      else if (control === 'down') {
        inp.down = true;
        inp.grabPressed = true;
      } else if (control === 'jump') {
        inp.jump = true;
        inp.jumpPressed = true;
      } else if (control === 'grab') {
        inp.grabPressed = true;
      } else if (control === 'swap') {
        inp.swapPressed = true;
      }
    }

    function recomputeHeldControls() {
      const inp = engine.state.input;
      let leftHeld = false;
      let rightHeld = false;
      let downHeld = false;
      let jumpHeld = false;
      activePointers.forEach(function (ctrl) {
        if (ctrl === 'left') leftHeld = true;
        if (ctrl === 'right') rightHeld = true;
        if (ctrl === 'down') downHeld = true;
        if (ctrl === 'jump') jumpHeld = true;
      });
      inp.left = leftHeld;
      inp.right = rightHeld;
      inp.down = downHeld;
      inp.jump = jumpHeld;
    }

    const touchButtons = touchControlsEl.querySelectorAll('[data-control]');
    touchButtons.forEach(function (btn) {
      const control = btn.getAttribute('data-control');

      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        haptic(10);
        try {
          btn.setPointerCapture(e.pointerId);
        } catch (_err) {
          /* ignore unsupported synthetic pointer */
        }
        activePointers.set(e.pointerId, control);
        btn.classList.add('is-pressed');
        applyControlDown(control);
      });

      function endPointer(e) {
        if (activePointers.has(e.pointerId)) {
          activePointers.delete(e.pointerId);
        }
        btn.classList.remove('is-pressed');
        recomputeHeldControls();
      }

      btn.addEventListener('pointerup', endPointer);
      btn.addEventListener('pointercancel', endPointer);
      btn.addEventListener('lostpointercapture', endPointer);
    });

    // === HUD & Modal Buttons ===
    btnStart.addEventListener('click', function () {
      audio.unlock();
      scramblerManualPref = null;
      selectedTileId = null;
      engine.start(0);
    });

    btnContinue.addEventListener('click', function () {
      audio.unlock();
      scramblerManualPref = null;
      selectedTileId = null;
      const targetStage = Math.max(1, engine.state.currentStage || engine.state.savedStage || 1);
      engine.start(targetStage - 1);
    });

    btnResume.addEventListener('click', function () {
      audio.unlock();
      engine.setPaused(false);
    });

    btnPauseRestart.addEventListener('click', function () {
      audio.unlock();
      selectedTileId = null;
      engine.restartStage();
    });

    btnPauseMenu.addEventListener('click', function () {
      selectedTileId = null;
      engine.goToMenu();
    });

    btnNextStage.addEventListener('click', function () {
      audio.unlock();
      scramblerManualPref = null;
      selectedTileId = null;
      engine.nextStage();
    });

    btnPlayAgain.addEventListener('click', function () {
      audio.unlock();
      scramblerManualPref = null;
      selectedTileId = null;
      engine.start(0);
    });

    if (btnVictoryMenu) {
      btnVictoryMenu.addEventListener('click', function () {
        selectedTileId = null;
        engine.goToMenu();
      });
    }

    btnScramblerToggle.addEventListener('click', function () {
      audio.unlock();
      if (engine.state.mode !== 'playing') return;
      scramblerManualPref = !shouldShowScrambler();
      syncScrambler(true);
    });

    btnScramblerClose.addEventListener('click', function () {
      scramblerManualPref = false;
      selectedTileId = null;
      syncScrambler(true);
    });

    btnTouchToggle.addEventListener('click', function () {
      touchManualPref = !isTouchVisible();
      syncTouchControls();
    });

    btnMute.addEventListener('click', function () {
      audio.toggleMute();
      syncUI();
    });

    btnRestart.addEventListener('click', function () {
      audio.unlock();
      if (engine.state.mode === 'ready') return;
      selectedTileId = null;
      engine.restartStage();
      showToast('Stage restarted');
    });

    btnPause.addEventListener('click', function () {
      if (engine.state.mode === 'playing') engine.setPaused(true);
      else if (engine.state.mode === 'paused') engine.setPaused(false);
    });

    hudGoalBtn.addEventListener('click', function () {
      showToast(engine.state.stageDef.hint);
    });

    // Isolate developer watermark pointer/touch events so tapping opens portfolio cleanly
    const devWatermark = document.querySelector('.dev-watermark');
    if (devWatermark) {
      ['pointerdown', 'mousedown', 'touchstart'].forEach(function (evt) {
        devWatermark.addEventListener(evt, function (e) {
          e.stopPropagation();
        });
      });
    }

    function handleResize() {
      renderer.resize();
      syncTouchControls();
      renderer.render();
    }

    global.addEventListener('resize', handleResize);
    global.addEventListener('orientationchange', function () {
      global.setTimeout(handleResize, 60);
    });

    function syncHudLive() {
      const snap = engine.getSnapshot();
      const hudSig = snap.stage + '|' + snap.score + '|' + snap.formedWords.join(',') + '|' + snap.goal;
      if (hudSig === lastHudSig) return;
      lastHudSig = hudSig;
      hudStageNum.textContent = snap.stage + '/' + snap.totalStages;
      hudStageName.textContent = snap.stageName;
      hudScore.textContent = String(snap.score);
      hudGoalText.textContent = snap.goal;

      hudWords.innerHTML = '';
      snap.formedWords.forEach(function (w) {
        const pill = document.createElement('span');
        pill.className = 'tm-word-badge';
        pill.textContent = w;
        hudWords.appendChild(pill);
      });
    }

    // === Main Animation Loop ===
    let lastTs = performance.now();
    function frame(now) {
      const dtMs = Math.min(50, Math.max(0, now - lastTs));
      lastTs = now;
      engine.step(dtMs);
      syncHudLive();
      syncScrambler(false);
      renderer.render();
      global.requestAnimationFrame(frame);
    }

    // === Public GamesPark Contract: window.__GA__ & window.__GA_READY__ ===
    global.__GA__ = {
      version: 1,
      getState: function () {
        return engine.getSnapshot();
      },
      state: function () {
        return engine.getSnapshot();
      },
      status: function () {
        return engine.state.mode;
      },
      start: function (stageIdx) {
        audio.unlock();
        scramblerManualPref = null;
        selectedTileId = null;
        const snap = engine.start(typeof stageIdx === 'number' ? stageIdx : 0);
        syncUI();
        renderer.render();
        return snap;
      },
      reset: function () {
        scramblerManualPref = null;
        selectedTileId = null;
        const snap = engine.reset();
        syncUI();
        renderer.render();
        return snap;
      },
      step: function (dtMs) {
        engine.step(dtMs !== undefined ? dtMs : 16.67);
        syncUI();
        renderer.render();
        return engine.getSnapshot();
      },
      progress: function () {
        return engine.computeProgress();
      }
    };

    syncUI();
    renderer.render();
    engine.hydrateSave(function () {
      syncUI();
    });
    global.__GA_READY__ = true;
    global.requestAnimationFrame(frame);
  }

  if (document.getElementById('app')) {
    boot();
  } else {
    document.addEventListener('DOMContentLoaded', boot);
  }
})(window);
