/* Grayland: Noir Wings — Main Application Bootstrap, Controls, HUD & __GA__ Bridge */
(function () {
  'use strict';

  var SAVE_KEY = 'gamespark_grayland_flight_save_v1';
  var TOTAL_ZONES = 4;
  var ZONE_LABELS = [
    'Zone I · Rainy Outskirts',
    'Zone II · Neon Foundry',
    'Zone III · Shadow Skyline',
    'Zone IV · Spire of Light'
  ];

  function formatZoneLabel(stageNum) {
    var idx = Math.max(0, Math.min(TOTAL_ZONES - 1, Math.floor(Number(stageNum) || 1) - 1));
    return ZONE_LABELS[idx] || ZONE_LABELS[0];
  }

  var DEFAULT_SAVE = {
    bestScore: 0,
    stage: 1,
    currentStage: 1,
    currentStageLabel: ZONE_LABELS[0],
    totalStages: TOTAL_ZONES,
    cleared: false,
    clearedCount: 0,
    lastScore: 0,
    plays: 0,
    lastPlayed: null,
    inProgress: false
  };

  function normalizeSave(raw) {
    var bestScore = (raw && typeof raw.bestScore === 'number' && isFinite(raw.bestScore))
      ? Math.max(0, Math.floor(raw.bestScore))
      : Math.max(0, Math.floor(Number(raw && raw.bestScore) || 0));
    var stage = Math.max(1, Math.min(TOTAL_ZONES, Math.floor(Number(raw && raw.stage) || 1)));
    var currentStage = Math.max(
      1,
      Math.min(TOTAL_ZONES, Math.floor(Number(raw && raw.currentStage) || stage))
    );
    var currentStageLabel = (raw && typeof raw.currentStageLabel === 'string' && raw.currentStageLabel.trim())
      ? raw.currentStageLabel.trim()
      : formatZoneLabel(currentStage);
    var cleared = Boolean(raw && raw.cleared);
    var rawClearedCount = Number(raw && raw.clearedCount);
    var clearedCount = (isFinite(rawClearedCount) && raw && raw.clearedCount !== undefined)
      ? Math.max(cleared ? 1 : 0, Math.floor(rawClearedCount))
      : (cleared ? 1 : 0);
    var rawLastScore = Number(raw && raw.lastScore);
    var lastScore = (isFinite(rawLastScore) && raw && raw.lastScore !== undefined)
      ? Math.max(0, Math.floor(rawLastScore))
      : bestScore;
    var rawPlays = Number(raw && raw.plays);
    var plays = (isFinite(rawPlays) && raw && raw.plays !== undefined)
      ? Math.max(0, Math.floor(rawPlays))
      : ((bestScore > 0 || stage > 1 || cleared) ? 1 : 0);
    var lastPlayed = (raw && typeof raw.lastPlayed === 'string' && raw.lastPlayed)
      ? raw.lastPlayed
      : null;

    return {
      bestScore: bestScore,
      stage: Math.max(stage, currentStage),
      currentStage: currentStage,
      currentStageLabel: currentStageLabel,
      totalStages: TOTAL_ZONES,
      cleared: cleared,
      clearedCount: clearedCount,
      lastScore: lastScore,
      plays: plays,
      lastPlayed: lastPlayed,
      inProgress: Boolean(raw && raw.inProgress)
    };
  }

  var DAMAGE_COPY = {
    searchlight: 'Locked inside a sweeping watch-beam before reaching cover.',
    laser: 'Crossed a crimson security laser without Wing-Dash light.',
    'shadow-crow': 'Ambushed by a swooping shadow-crow in the storm.',
    'barbed-wire': 'Snagged on storm-lashed barbed wire above the ruins.',
    'crane-hook': 'Struck by a swaying foundry crane hook in the mist.',
    machinery: 'Clipped the rusting iron silhouettes below the clouds.',
    'foundry-stack': 'Collided with a towering foundry smokestack.',
    rooftop: 'Clipped a noir skyline rooftop in the rain.',
    spire: 'Struck a gothic spire pinnacle near the summit.',
    terrain: 'Lost altitude into the dark tangled fields below.'
  };

  function createFallbackStorage() {
    var mem = normalizeSave(DEFAULT_SAVE);
    return {
      load: function () {
        try {
          var raw = window.localStorage.getItem(SAVE_KEY);
          if (!raw) return normalizeSave(DEFAULT_SAVE);
          mem = normalizeSave(JSON.parse(raw));
          return Object.assign({}, mem);
        } catch (_) {
          return normalizeSave(DEFAULT_SAVE);
        }
      },
      save: function (payload) {
        mem = normalizeSave(payload);
        try {
          window.localStorage.setItem(SAVE_KEY, JSON.stringify(mem));
        } catch (_) {
          /* ignore private mode / quota errors */
        }
        return Object.assign({}, mem);
      },
      hydrate: function () {
        return Promise.resolve(Object.assign({}, mem));
      },
      attachLifecycleFlush: function () {
        return function () {};
      }
    };
  }

  function isTouchViewport() {
    if (window.GamesParkLandscape && typeof window.GamesParkLandscape.isTouchDevice === 'function' && window.GamesParkLandscape.isTouchDevice()) {
      return true;
    }
    var coarse = false;
    try {
      coarse = window.matchMedia && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches);
    } catch (_) {
      coarse = false;
    }
    return coarse || 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0 || window.innerWidth <= 960;
  }

  function haptic(ms) {
    try {
      if (window.AndroidHaptics) window.AndroidHaptics.vibrate(ms || 12);
      else if (navigator.vibrate) navigator.vibrate(ms || 12);
    } catch (_) {}
  }

  function boot() {
    var appEl = document.getElementById('game-app');
    var canvas = document.getElementById('game-canvas');
    if (!appEl || !canvas) return;

    // HUD elements
    var livesEl = document.getElementById('hud-lives');
    var lifeIcons = livesEl ? livesEl.querySelectorAll('.life-icon') : [];
    var feathersEl = document.getElementById('hud-feathers');
    var dashFillEl = document.getElementById('hud-dash-fill');
    var progressFillEl = document.getElementById('hud-progress-fill');
    var progressDotEl = document.getElementById('hud-progress-dot');
    var zoneLabelEl = document.getElementById('hud-zone-label');
    var scoreEl = document.getElementById('hud-score');

    // HUD buttons
    var btnHub = document.getElementById('btn-hub');
    var btnTouchToggle = document.getElementById('btn-touch-toggle');
    var btnMute = document.getElementById('btn-mute');
    var btnRestart = document.getElementById('btn-restart');
    var btnPause = document.getElementById('btn-pause');
    var iconSoundOn = document.getElementById('icon-sound-on');
    var iconSoundOff = document.getElementById('icon-sound-off');

    // Zone banner
    var zoneBanner = document.getElementById('zone-banner');
    var zoneBannerNum = document.getElementById('zone-banner-num');
    var zoneBannerTitle = document.getElementById('zone-banner-title');

    // Touch controls
    var touchControlsEl = document.getElementById('touch-controls');
    var btnTouchFlap = document.getElementById('btn-touch-flap');
    var btnTouchDive = document.getElementById('btn-touch-dive');
    var btnTouchDash = document.getElementById('btn-touch-dash');
    var touchDashSub = document.getElementById('touch-dash-sub');
    var btnTouchSlow = document.getElementById('btn-touch-slow');
    var btnTouchSurge = document.getElementById('btn-touch-surge');

    // Overlays & buttons
    var overlayStart = document.getElementById('overlay-start');
    var overlayPause = document.getElementById('overlay-pause');
    var overlayGameover = document.getElementById('overlay-gameover');
    var overlayVictory = document.getElementById('overlay-victory');

    var startSaveRow = document.getElementById('start-save-row');
    var startBestScore = document.getElementById('start-best-score');
    var startBestStage = document.getElementById('start-best-stage');
    var startClearedCount = document.getElementById('start-cleared-count');
    var startPlays = document.getElementById('start-plays');
    var startClearedBadge = document.getElementById('start-cleared-badge');
    var btnStart = document.getElementById('btn-start');
    var btnStartZone = document.getElementById('btn-start-zone');

    var pauseZoneEl = document.getElementById('pause-zone');
    var pauseScoreEl = document.getElementById('pause-score');
    var btnResume = document.getElementById('btn-resume');
    var btnPauseRestart = document.getElementById('btn-pause-restart');
    var btnPauseTitle = document.getElementById('btn-pause-title');

    var gameoverReasonEl = document.getElementById('gameover-reason');
    var overScoreEl = document.getElementById('over-score');
    var overBestEl = document.getElementById('over-best');
    var overFeathersEl = document.getElementById('over-feathers');
    var overProgressEl = document.getElementById('over-progress');
    var btnRetry = document.getElementById('btn-retry');
    var btnRetryZone = document.getElementById('btn-retry-zone');
    var btnOverTitle = document.getElementById('btn-over-title');

    var vicScoreEl = document.getElementById('vic-score');
    var vicBestEl = document.getElementById('vic-best');
    var vicFeathersEl = document.getElementById('vic-feathers');
    var vicOrbsEl = document.getElementById('vic-orbs');
    var btnVictoryReplay = document.getElementById('btn-victory-replay');
    var btnVicTitle = document.getElementById('btn-vic-title');

    var audio = window.GraylandAudio.create();
    var renderer = window.GraylandRenderer.create(canvas);
    var storageFactory = typeof window.createGameStorage === 'function'
      ? window.createGameStorage
      : (window.GameStorage && typeof window.GameStorage.createGameStorage === 'function'
        ? window.GameStorage.createGameStorage
        : null);
    var storage = storageFactory
      ? storageFactory({
          gameId: 'grayland-flight',
          key: SAVE_KEY,
          defaults: DEFAULT_SAVE,
          normalize: normalizeSave
        })
      : createFallbackStorage();
    var saved = storage.load();
    var zoneBannerTimeout = null;
    var runClearedCounted = false;
    var lastFlushAt = 0;
    var lastFlushedScore = -1;
    var lastFlushedZone = -1;

    var userTouchOverride = null; // null = auto, true/false = manual toggle
    var touchVisible = isTouchViewport();

    var hudCache = {
      lives: -1,
      feathers: -1,
      score: -1,
      zoneIndex: -1,
      progressPct: -1,
      dashPct: -1,
      dashReady: null
    };

    var engine = window.GraylandEngine.create({
      audio: audio,
      onEvent: handleEngineEvent
    });
    engine.applySave(saved);

    function showZoneBanner(zone) {
      if (!zoneBanner || !zone) return;
      if (zoneBannerNum) zoneBannerNum.textContent = 'ZONE ' + zone.roman;
      if (zoneBannerTitle) zoneBannerTitle.textContent = zone.name;
      zoneBanner.classList.add('is-visible');
      if (zoneBannerTimeout) clearTimeout(zoneBannerTimeout);
      zoneBannerTimeout = setTimeout(function () {
        zoneBanner.classList.remove('is-visible');
      }, 2400);
    }

    function buildSavePayload(opts) {
      var o = opts || {};
      var st = engine.state;
      var activeStatus = st.status === 'playing' || st.status === 'paused';
      var curZone = st.status === 'ready'
        ? saved.currentStage
        : Math.max(1, Math.min(TOTAL_ZONES, st.zoneIndex + 1));
      var curScore = st.status === 'ready'
        ? saved.lastScore
        : Math.max(0, Math.floor(st.score || 0));
      var nextBest = Math.max(saved.bestScore, st.bestScore || 0, curScore, Number(o.bestScore) || 0);
      var nextStage = Math.max(saved.stage, st.bestStageReached || 1, curZone, Number(o.stage) || 1);
      var wonNow = Boolean(o.won || st.status === 'victory' || st.reunionActive);
      var nextCleared = Boolean(saved.cleared || st.cleared || o.cleared || wonNow);
      if (wonNow && !runClearedCounted) {
        runClearedCounted = true;
        saved.clearedCount = Math.max(1, saved.clearedCount + 1);
      }

      return {
        bestScore: nextBest,
        stage: Math.min(TOTAL_ZONES, nextStage),
        currentStage: curZone,
        currentStageLabel: formatZoneLabel(curZone),
        totalStages: TOTAL_ZONES,
        cleared: nextCleared,
        clearedCount: nextCleared ? Math.max(1, saved.clearedCount) : saved.clearedCount,
        lastScore: curScore,
        plays: saved.plays,
        lastPlayed: st.status !== 'ready' || o.markPlayed ? new Date().toISOString() : saved.lastPlayed,
        inProgress: typeof o.inProgress === 'boolean' ? o.inProgress : activeStatus
      };
    }

    function flushSave(opts) {
      var payload = buildSavePayload(opts);
      saved = storage.save(payload);
      engine.applySave(saved);
      lastFlushAt = performance.now();
      lastFlushedScore = Math.floor(engine.state.score || 0);
      lastFlushedZone = engine.state.zoneIndex + 1;
      updateStartSaveUI();
      return saved;
    }

    function updateStartSaveUI() {
      var curStage = Math.max(1, Math.min(TOTAL_ZONES, saved.currentStage || 1));
      var hasSave = saved.plays > 0 || saved.bestScore > 0 || saved.stage > 1 || curStage > 1 || saved.cleared;
      if (startSaveRow) startSaveRow.classList.toggle('is-hidden', !hasSave);
      if (startBestScore) startBestScore.textContent = saved.bestScore.toLocaleString();
      if (startBestStage) {
        var z = engine.ZONES[curStage - 1] || engine.ZONES[0];
        startBestStage.textContent = 'ZONE ' + z.roman;
      }
      if (startClearedCount) {
        startClearedCount.textContent = saved.cleared
          ? (saved.clearedCount > 1 ? ('Yes (' + saved.clearedCount + ')') : 'Yes')
          : 'No';
      }
      if (startPlays) startPlays.textContent = String(saved.plays || 0);
      if (startClearedBadge) startClearedBadge.classList.toggle('is-hidden', !saved.cleared);
      if (btnStartZone) {
        if (curStage > 1) {
          var uz = engine.ZONES[curStage - 1];
          btnStartZone.textContent = 'CONTINUE ZONE ' + uz.roman + ' · ' + uz.name;
          btnStartZone.classList.remove('is-hidden');
        } else {
          btnStartZone.classList.add('is-hidden');
        }
      }
    }

    function updateTouchVisibility() {
      if (userTouchOverride === null) {
        touchVisible = isTouchViewport();
        document.body.removeAttribute('data-touch-override');
      } else {
        touchVisible = userTouchOverride;
        document.body.setAttribute('data-touch-override', touchVisible ? 'on' : 'off');
      }
      if (btnTouchToggle) {
        btnTouchToggle.classList.toggle('is-active', touchVisible);
        btnTouchToggle.setAttribute('aria-pressed', String(Boolean(touchVisible)));
      }
      if (touchControlsEl) {
        var shouldShow = touchVisible && engine.state.status === 'playing';
        touchControlsEl.classList.toggle('is-hidden', !shouldShow);
        appEl.classList.toggle('has-touch-controls', shouldShow);
      }
    }

    function setOverlays(mode) {
      document.body.classList.toggle('is-playing', mode === 'playing');
      if (overlayStart) overlayStart.classList.toggle('is-hidden', mode !== 'ready');
      if (overlayPause) overlayPause.classList.toggle('is-hidden', mode !== 'paused');
      if (overlayGameover) overlayGameover.classList.toggle('is-hidden', mode !== 'gameover');
      if (overlayVictory) overlayVictory.classList.toggle('is-hidden', mode !== 'victory');
      updateTouchVisibility();
    }

    function handleEngineEvent(type, payload) {
      if (type === 'save') {
        var isEnd = engine.state.status === 'gameover' || engine.state.status === 'victory' || engine.state.reunionActive;
        flushSave({
          bestScore: payload && payload.bestScore,
          stage: payload && payload.stage,
          cleared: payload && payload.cleared,
          won: Boolean(engine.state.reunionActive || engine.state.status === 'victory'),
          inProgress: !isEnd
        });
      } else if (type === 'zone') {
        if (engine.state.status === 'playing') {
          showZoneBanner(payload.zone);
          flushSave({ inProgress: true });
        }
      } else if (type === 'reunion') {
        flushSave({ won: true, cleared: true, inProgress: false });
      } else if (type === 'gameover') {
        flushSave({ inProgress: false });
        var st = engine.state;
        if (gameoverReasonEl) {
          gameoverReasonEl.textContent = DAMAGE_COPY[st.lastDamageReason] || 'The storm claimed your light before the spire.';
        }
        if (overScoreEl) overScoreEl.textContent = st.score.toLocaleString();
        if (overBestEl) overBestEl.textContent = Math.max(saved.bestScore, st.score).toLocaleString();
        if (overFeathersEl) overFeathersEl.textContent = String(st.feathers);
        if (overProgressEl) overProgressEl.textContent = Math.round(engine.getProgress() * 100) + '%';
        if (btnRetryZone) {
          if (st.zoneIndex > 0) {
            var cz = engine.ZONES[st.zoneIndex];
            btnRetryZone.textContent = 'RETRY ZONE ' + cz.roman;
            btnRetryZone.classList.remove('is-hidden');
          } else {
            btnRetryZone.classList.add('is-hidden');
          }
        }
        setOverlays('gameover');
      } else if (type === 'victory') {
        flushSave({ won: true, cleared: true, inProgress: false });
        var vst = engine.state;
        if (vicScoreEl) vicScoreEl.textContent = vst.score.toLocaleString();
        if (vicBestEl) vicBestEl.textContent = Math.max(saved.bestScore, vst.score).toLocaleString();
        if (vicFeathersEl) vicFeathersEl.textContent = String(vst.feathers);
        if (vicOrbsEl) vicOrbsEl.textContent = String(vst.orbs);
        setOverlays('victory');
      } else if (type === 'pause') {
        flushSave({ inProgress: true });
        var pst = engine.state;
        var pz = engine.ZONES[pst.zoneIndex] || engine.ZONES[0];
        if (pauseZoneEl) pauseZoneEl.textContent = pz.roman + ' · ' + pz.name;
        if (pauseScoreEl) pauseScoreEl.textContent = pst.score.toLocaleString();
        setOverlays('paused');
      } else if (type === 'resume') {
        setOverlays('playing');
      }
    }

    function syncHUD() {
      var st = engine.state;
      if (hudCache.lives !== st.lives) {
        hudCache.lives = st.lives;
        for (var i = 0; i < lifeIcons.length; i++) {
          var full = i < st.lives;
          lifeIcons[i].classList.toggle('is-full', full);
          lifeIcons[i].classList.toggle('is-lost', !full);
        }
      }
      if (hudCache.feathers !== st.feathers) {
        hudCache.feathers = st.feathers;
        if (feathersEl) feathersEl.textContent = String(st.feathers);
      }
      if (hudCache.score !== st.score) {
        hudCache.score = st.score;
        if (scoreEl) scoreEl.textContent = String(st.score);
      }
      if (hudCache.zoneIndex !== st.zoneIndex) {
        hudCache.zoneIndex = st.zoneIndex;
        var z = engine.ZONES[st.zoneIndex] || engine.ZONES[0];
        if (zoneLabelEl) zoneLabelEl.textContent = z.roman + ' · ' + z.name;
      }

      var pct = Math.round(engine.getProgress() * 1000) / 10;
      if (hudCache.progressPct !== pct) {
        hudCache.progressPct = pct;
        if (progressFillEl) progressFillEl.style.width = pct + '%';
        if (progressDotEl) progressDotEl.style.left = pct + '%';
      }

      var dashPct = Math.round(st.dashEnergy);
      if (hudCache.dashPct !== dashPct) {
        hudCache.dashPct = dashPct;
        if (dashFillEl) dashFillEl.style.width = dashPct + '%';
      }

      var dashReady = st.dashEnergy >= 34 && st.dashTimer <= 0;
      if (hudCache.dashReady !== dashReady) {
        hudCache.dashReady = dashReady;
        if (btnTouchDash) {
          btnTouchDash.classList.toggle('is-ready', dashReady);
          btnTouchDash.classList.toggle('is-depleted', !dashReady);
        }
        if (touchDashSub) {
          touchDashSub.textContent = dashReady ? 'READY' : Math.round(st.dashEnergy) + '%';
        }
      }
    }

    function syncMuteUI() {
      var muted = audio.isMuted();
      if (iconSoundOn) iconSoundOn.classList.toggle('is-hidden', muted);
      if (iconSoundOff) iconSoundOff.classList.toggle('is-hidden', !muted);
      if (btnMute) btnMute.classList.toggle('is-active', !muted);
    }

    function startFlight(opts) {
      if (engine.state.status === 'playing' || engine.state.status === 'paused') {
        flushSave({ inProgress: false });
      }
      var requestedZone = (opts && typeof opts.zone === 'number' && isFinite(opts.zone))
        ? Math.max(1, Math.min(TOTAL_ZONES, Math.floor(opts.zone)))
        : 1;
      runClearedCounted = false;
      saved.plays += 1;
      saved.currentStage = requestedZone;
      saved.stage = Math.max(saved.stage, requestedZone);
      saved.currentStageLabel = formatZoneLabel(requestedZone);
      saved.lastScore = 0;
      saved.inProgress = true;
      saved.lastPlayed = new Date().toISOString();
      engine.startRun({ zone: requestedZone });
      setOverlays('playing');
      syncHUD();
      renderer.render(engine.state);
    }

    function resetFlight() {
      if (engine.state.status === 'playing' || engine.state.status === 'paused') {
        flushSave({ inProgress: true });
      }
      engine.resetToReady();
      updateStartSaveUI();
      setOverlays('ready');
      syncHUD();
      renderer.render(engine.state);
    }

    function getStageViewportSize() {
      var gp = window.GamesParkLandscape;
      if (gp && typeof gp.getStageSize === 'function') {
        return gp.getStageSize(appEl);
      }
      var rect = appEl.getBoundingClientRect();
      return {
        width: appEl.clientWidth || rect.width || window.innerWidth,
        height: appEl.clientHeight || rect.height || window.innerHeight
      };
    }

    function getCanvasPointer(clientX, clientY) {
      var gp = window.GamesParkLandscape;
      if (gp && typeof gp.mapPointer === 'function') {
        return gp.mapPointer(canvas, clientX, clientY);
      }
      var rect = canvas.getBoundingClientRect();
      return {
        x: clientX - rect.left,
        y: clientY - rect.top
      };
    }

    function handleResize() {
      var size = getStageViewportSize();
      var w = Math.max(320, Math.round(size.width || window.innerWidth));
      var h = Math.max(240, Math.round(size.height || window.innerHeight));
      renderer.resize(w, h);
      engine.setViewport(w, h);
      updateTouchVisibility();
      renderer.render(engine.state);
    }

    // Button bindings
    if (btnStart) {
      btnStart.addEventListener('click', function () {
        audio.unlock();
        startFlight({ zone: 1 });
      });
    }
    if (btnStartZone) {
      btnStartZone.addEventListener('click', function () {
        audio.unlock();
        startFlight({ zone: saved.currentStage });
      });
    }
    if (btnResume) {
      btnResume.addEventListener('click', function () {
        engine.resumeGame();
      });
    }
    if (btnPauseRestart) {
      btnPauseRestart.addEventListener('click', function () {
        startFlight({ zone: 1 });
      });
    }
    if (btnPauseTitle) {
      btnPauseTitle.addEventListener('click', function () {
        resetFlight();
      });
    }
    if (btnRetry) {
      btnRetry.addEventListener('click', function () {
        startFlight({ zone: 1 });
      });
    }
    if (btnRetryZone) {
      btnRetryZone.addEventListener('click', function () {
        startFlight({ zone: engine.state.zoneIndex + 1 });
      });
    }
    if (btnOverTitle) {
      btnOverTitle.addEventListener('click', function () {
        resetFlight();
      });
    }
    if (btnVictoryReplay) {
      btnVictoryReplay.addEventListener('click', function () {
        startFlight({ zone: 1 });
      });
    }
    if (btnVicTitle) {
      btnVicTitle.addEventListener('click', function () {
        resetFlight();
      });
    }
    if (btnMute) {
      btnMute.addEventListener('click', function (e) {
        e.stopPropagation();
        audio.unlock();
        audio.toggleMute();
        syncMuteUI();
      });
    }
    if (btnRestart) {
      btnRestart.addEventListener('click', function (e) {
        e.stopPropagation();
        audio.unlock();
        clearInputs();
        startFlight({ zone: engine.state.status === 'ready' ? 1 : (engine.state.zoneIndex + 1) });
      });
    }
    if (btnPause) {
      btnPause.addEventListener('click', function (e) {
        e.stopPropagation();
        if (engine.state.status === 'playing') engine.pauseGame();
        else if (engine.state.status === 'paused') engine.resumeGame();
      });
    }
    if (btnTouchToggle) {
      btnTouchToggle.addEventListener('click', function (e) {
        e.stopPropagation();
        userTouchOverride = !touchVisible;
        updateTouchVisibility();
      });
    }

    // Isolate developer watermark pointer/touch events so tapping opens portfolio without flapping
    var devWatermark = document.querySelector('.dev-watermark');
    if (devWatermark) {
      ['pointerdown', 'mousedown', 'touchstart'].forEach(function (evt) {
        devWatermark.addEventListener(evt, function (e) {
          e.stopPropagation();
        });
      });
    }

    // Hide standalone Hub button when embedded inside Hub Play Theatre iframe
    if (btnHub) {
      var inIframe = false;
      try { inIframe = window.self !== window.top; } catch (_) { inIframe = true; }
      btnHub.hidden = inIframe;
      ['pointerdown', 'mousedown', 'touchstart'].forEach(function (evt) {
        btnHub.addEventListener(evt, function (e) {
          e.stopPropagation();
        });
      });
    }

    // Global iOS Safari first-gesture WebAudio unlock
    function unlockAudioOnce() {
      try { audio.unlock(); } catch (_) {}
    }
    window.addEventListener('pointerdown', unlockAudioOnce, { once: true, passive: true });
    window.addEventListener('touchstart', unlockAudioOnce, { once: true, passive: true });

    // Direct canvas tap/hold to flap & glide, OR drag vertically for smooth flight steering!
    var canvasPointerId = null;
    var canvasDragStartY = 0;
    var canvasDragging = false;
    canvas.addEventListener('pointerdown', function (e) {
      if (engine.state.status !== 'playing') return;
      e.preventDefault();
      audio.unlock();
      if (canvasPointerId === null) {
        var pt = getCanvasPointer(e.clientX, e.clientY);
        canvasPointerId = e.pointerId;
        canvasDragStartY = pt.y;
        canvasDragging = false;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch (_) {
        }
        engine.pressFlap();
      } else {
        haptic(16);
        engine.triggerDash();
      }
    });

    canvas.addEventListener('pointermove', function (e) {
      if (canvasPointerId === null || e.pointerId !== canvasPointerId) return;
      if (engine.state.status !== 'playing') return;
      var pt = getCanvasPointer(e.clientX, e.clientY);
      if (!canvasDragging && Math.abs(pt.y - canvasDragStartY) > 10) {
        canvasDragging = true;
      }
      if (canvasDragging) {
        e.preventDefault();
        var sc = engine.state.scale || 1;
        var worldY = pt.y / sc - (engine.state.bandTop || 0);
        engine.setDragTargetY(worldY);
      }
    });

    function releaseCanvasPointer(e) {
      if (canvasPointerId !== null && (!e || e.pointerId === canvasPointerId)) {
        canvasPointerId = null;
        canvasDragging = false;
        engine.setDragTargetY(null);
        engine.releaseFlap();
      }
    }
    canvas.addEventListener('pointerup', releaseCanvasPointer);
    canvas.addEventListener('pointercancel', releaseCanvasPointer);
    canvas.addEventListener('lostpointercapture', function () {
      releaseCanvasPointer(null);
    });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    // Dedicated Touch Control Buttons (multi-pointer safe for MOBA Arc + 4-Way Circle D-Pad)
    var holdResetters = [];
    function bindHoldButton(btn, onDown, onUp, vibMs) {
      if (!btn) return;
      var activePids = new Set();
      function endHold(e) {
        if (activePids.size === 0) return;
        if (e && e.pointerId !== undefined) {
          if (!activePids.has(e.pointerId)) return;
          activePids.delete(e.pointerId);
        } else {
          activePids.clear();
        }
        if (activePids.size > 0) return;
        btn.classList.remove('is-pressed', 'pressed');
        if (onUp) onUp();
      }
      holdResetters.push(function () {
        activePids.clear();
        btn.classList.remove('is-pressed', 'pressed');
      });
      btn.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        e.stopPropagation();
        audio.unlock();
        haptic(vibMs || 12);
        var pid = e.pointerId !== undefined ? e.pointerId : -1;
        var wasEmpty = activePids.size === 0;
        activePids.add(pid);
        try {
          btn.setPointerCapture(e.pointerId);
        } catch (_) {
          /* ignore */
        }
        btn.classList.add('is-pressed', 'pressed');
        if (wasEmpty || !onUp) onDown();
      });
      btn.addEventListener('pointerup', endHold);
      btn.addEventListener('pointercancel', endHold);
      btn.addEventListener('lostpointercapture', endHold);
      btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }

    var touchSlowHeld = false;
    var touchSurgeHeld = false;
    function syncTouchPace() {
      engine.setPace(touchSurgeHeld && !touchSlowHeld ? 1 : touchSlowHeld && !touchSurgeHeld ? -1 : 0);
    }
    holdResetters.push(function () {
      touchSlowHeld = false;
      touchSurgeHeld = false;
    });

    bindHoldButton(
      btnTouchFlap,
      function () { engine.pressFlap(); },
      function () { engine.releaseFlap(); },
      12
    );
    bindHoldButton(
      btnTouchDive,
      function () { engine.setDive(true); },
      function () { engine.setDive(false); },
      12
    );
    bindHoldButton(
      btnTouchDash,
      function () { engine.triggerDash(); },
      null,
      16
    );
    bindHoldButton(
      btnTouchSlow,
      function () { touchSlowHeld = true; syncTouchPace(); },
      function () { touchSlowHeld = false; syncTouchPace(); },
      10
    );
    bindHoldButton(
      btnTouchSurge,
      function () { touchSurgeHeld = true; syncTouchPace(); },
      function () { touchSurgeHeld = false; syncTouchPace(); },
      10
    );

    // Keyboard controls
    var keysDown = {};
    function syncKeyboardPace() {
      var left = Boolean(keysDown.KeyA || keysDown.ArrowLeft);
      var right = Boolean(keysDown.KeyD || keysDown.ArrowRight);
      engine.setPace(right && !left ? 1 : left && !right ? -1 : 0);
    }

    window.addEventListener('keydown', function (e) {
      var code = e.code;
      if (
        code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      if (code === 'KeyM' && !e.repeat) {
        audio.unlock();
        audio.toggleMute();
        syncMuteUI();
        return;
      }

      if (code === 'Escape' || code === 'KeyP') {
        if (!e.repeat) {
          if (engine.state.status === 'playing') engine.pauseGame();
          else if (engine.state.status === 'paused') engine.resumeGame();
        }
        return;
      }

      if (code === 'KeyR' && !e.repeat) {
        if (engine.state.status !== 'ready') {
          startFlight({ zone: 1 });
        }
        return;
      }

      if ((code === 'Enter' || code === 'Space') && !e.repeat) {
        if (engine.state.status === 'ready') {
          audio.unlock();
          startFlight({ zone: 1 });
          return;
        }
        if (engine.state.status === 'gameover' || engine.state.status === 'victory') {
          startFlight({ zone: 1 });
          return;
        }
      }

      if (engine.state.status !== 'playing') return;

      if ((code === 'Space' || code === 'KeyW' || code === 'ArrowUp') && !e.repeat) {
        audio.unlock();
        keysDown[code] = true;
        engine.pressFlap();
      } else if ((code === 'KeyS' || code === 'ArrowDown') && !e.repeat) {
        audio.unlock();
        keysDown[code] = true;
        engine.setDive(true);
      } else if ((code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyE') && !e.repeat) {
        audio.unlock();
        engine.triggerDash();
      } else if (code === 'KeyA' || code === 'ArrowLeft' || code === 'KeyD' || code === 'ArrowRight') {
        keysDown[code] = true;
        syncKeyboardPace();
      }
    });

    window.addEventListener('keyup', function (e) {
      var code = e.code;
      delete keysDown[code];
      if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
        if (!keysDown.Space && !keysDown.KeyW && !keysDown.ArrowUp) {
          engine.releaseFlap();
        }
      } else if (code === 'KeyS' || code === 'ArrowDown') {
        if (!keysDown.KeyS && !keysDown.ArrowDown) {
          engine.setDive(false);
        }
      } else if (code === 'KeyA' || code === 'ArrowLeft' || code === 'KeyD' || code === 'ArrowRight') {
        syncKeyboardPace();
      }
    });

    function clearInputs() {
      keysDown = {};
      canvasPointerId = null;
      canvasDragging = false;
      for (var i = 0; i < holdResetters.length; i++) {
        holdResetters[i]();
      }
      engine.setDragTargetY(null);
      engine.setDive(false);
      engine.releaseFlap();
      engine.setPace(0);
    }

    window.addEventListener('blur', function () {
      clearInputs();
      if (engine.state.status === 'playing' || engine.state.status === 'paused') {
        flushSave({ inProgress: true });
      }
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        clearInputs();
        if (engine.state.status === 'playing') {
          engine.pauseGame();
        } else if (engine.state.status === 'paused') {
          flushSave({ inProgress: true });
        }
      }
    });
    storage.attachLifecycleFlush(function () {
      if (engine.state.status === 'playing' || engine.state.status === 'paused') {
        return buildSavePayload({ inProgress: true });
      }
      return null;
    });

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', function () {
      setTimeout(handleResize, 60);
    });
    if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
      window.GamesParkLandscape.onChange(handleResize);
    }
    var graphicsBound = false;
    function bindGraphicsQuality(reflow) {
      if (graphicsBound) return;
      if (window.GamesParkGraphics && typeof window.GamesParkGraphics.onChange === 'function') {
        graphicsBound = true;
        window.GamesParkGraphics.onChange(function () {
          handleResize();
        });
        if (reflow) handleResize();
      }
    }
    bindGraphicsQuality(false);
    if (!graphicsBound) {
      window.addEventListener('load', function () {
        bindGraphicsQuality(true);
      }, { once: true });
    }

    // Main animation loop (runs continuously even on Ready screen for live noir rain & gliding blue bird)
    var lastTs = 0;
    function frame(ts) {
      if (!lastTs) lastTs = ts;
      var dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      engine.stepSimulation(dt);
      if (engine.state.status === 'playing') {
        var curScore = Math.floor(engine.state.score || 0);
        var curZone = engine.state.zoneIndex + 1;
        if ((curScore !== lastFlushedScore || curZone !== lastFlushedZone) && (ts - lastFlushAt >= 1500)) {
          flushSave({ inProgress: true });
        }
      }
      syncHUD();
      renderer.render(engine.state);
      window.requestAnimationFrame(frame);
    }

    // Initial layout, state & render
    updateStartSaveUI();
    syncMuteUI();
    handleResize();
    setOverlays('ready');
    syncHUD();
    renderer.render(engine.state);
    storage.hydrate(function (recovered) {
      saved = recovered;
      engine.applySave(saved);
      updateStartSaveUI();
    });

    // Expose mandatory GamesPark / __GA__ verification bridge
    window.__GA__ = {
      version: 1,
      getState: function () {
        return engine.getSnapshot();
      },
      state: function () {
        return engine.getSnapshot();
      },
      status: function () {
        return engine.state.status;
      },
      progress: function () {
        return Number(engine.getProgress().toFixed(4));
      },
      start: function (opts) {
        startFlight(opts || { zone: 1 });
        return engine.getSnapshot();
      },
      reset: function () {
        resetFlight();
        return engine.getSnapshot();
      },
      step: function (dt) {
        var totalSec = 1 / 60;
        if (typeof dt === 'number' && isFinite(dt) && dt > 0) {
          totalSec = dt > 1 ? dt / 1000 : dt;
        }
        var remaining = Math.min(totalSec, 15);
        while (remaining > 0.0001) {
          var slice = Math.min(remaining, 1 / 60);
          engine.stepSimulation(slice);
          remaining -= slice;
        }
        syncHUD();
        renderer.render(engine.state);
        return engine.getSnapshot();
      },
      flap: function () {
        engine.triggerFlap();
        syncHUD();
        renderer.render(engine.state);
        return engine.getSnapshot();
      },
      dash: function () {
        engine.triggerDash();
        syncHUD();
        renderer.render(engine.state);
        return engine.getSnapshot();
      }
    };

    window.__GA_READY__ = true;
    window.requestAnimationFrame(frame);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
