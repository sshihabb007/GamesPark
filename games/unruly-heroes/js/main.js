// Unruly Heroes: Jade Path — Bootstrap, Input, HUD, Persistence & window.__GA__ Contract

import { SoundEngine } from './audio.js';
import { FIXED_DT, STAGES, UnrulyEngine } from './engine.js';
import { UnrulyRenderer } from './renderer.js';
import { createGameStorage } from './storage.js';

const GAME_ID = 'unruly-heroes';
const SAVE_KEY = 'gamespark_unruly_heroes_save_v1';
const TOTAL_STAGES = STAGES.length;
const STAGE_LABELS = [
  'Stage 1 · Vermilion Cliffs',
  'Stage 2 · Pagoda Ridge',
  'Stage 3 · Sun-Gate Boss',
];

function clampStage(num) {
  return Math.max(1, Math.min(TOTAL_STAGES, Math.floor(num || 1)));
}

function getStageLabel(stageNum) {
  return STAGE_LABELS[clampStage(stageNum) - 1] || `Stage ${clampStage(stageNum)}`;
}

function hasNum(obj, field) {
  return obj && obj[field] !== undefined && obj[field] !== null && Number.isFinite(Number(obj[field]));
}

function parseLastPlayed(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0, Math.floor(val));
  if (typeof val === 'string' && val) {
    const ms = Date.parse(val);
    if (Number.isFinite(ms)) return Math.max(0, Math.floor(ms));
  }
  return 0;
}

const SAVE_DEFAULTS = {
  bestScore: 0,
  stage: 1,
  currentStage: 1,
  currentStageLabel: STAGE_LABELS[0],
  totalStages: TOTAL_STAGES,
  cleared: false,
  clearedCount: 0,
  lastScore: 0,
  plays: 0,
  lastPlayed: 0,
  inProgress: false,
};

function normalizeSave(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const bestScore = hasNum(src, 'bestScore') ? Math.max(0, Math.round(Number(src.bestScore))) : 0;
  const cleared = Boolean(src.cleared);
  const highestStage = cleared
    ? TOTAL_STAGES
    : hasNum(src, 'stage')
      ? clampStage(Number(src.stage))
      : 1;
  const currentStage = hasNum(src, 'currentStage')
    ? clampStage(Number(src.currentStage))
    : highestStage;
  const stage = Math.max(highestStage, currentStage);
  const clearedCount = cleared
    ? TOTAL_STAGES
    : hasNum(src, 'clearedCount')
      ? Math.max(0, Math.min(TOTAL_STAGES, Math.floor(Number(src.clearedCount))))
      : Math.max(0, highestStage - 1);
  const lastScore = hasNum(src, 'lastScore') ? Math.max(0, Math.round(Number(src.lastScore))) : 0;
  const plays = hasNum(src, 'plays') ? Math.max(0, Math.floor(Number(src.plays))) : 0;
  const lastPlayed = parseLastPlayed(src.lastPlayed);
  const inProgress = Boolean(src.inProgress);

  return {
    bestScore,
    stage,
    currentStage,
    currentStageLabel: getStageLabel(currentStage),
    totalStages: TOTAL_STAGES,
    cleared,
    clearedCount,
    lastScore,
    plays,
    lastPlayed,
    inProgress,
  };
}

function isTouchEnvironment() {
  return (
    Boolean(window.GamesParkLandscape && window.GamesParkLandscape.isTouchDevice()) ||
    'ontouchstart' in window ||
    (navigator.maxTouchPoints || 0) > 0 ||
    (window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches) ||
    window.innerWidth <= 960
  );
}

function isEmbeddedInFrame() {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function haptic(ms = 12) {
  try {
    if (window.AndroidHaptics) window.AndroidHaptics.vibrate(ms);
    else navigator.vibrate?.(ms);
  } catch {
    // ignore
  }
}

function init() {
  const canvas = document.getElementById('game-canvas');
  const hudHpFill = document.getElementById('hud-hp-fill');
  const hudHpText = document.getElementById('hud-hp-text');
  const hudSpiritFill = document.getElementById('hud-spirit-fill');
  const hudCoinsText = document.getElementById('hud-coins-text');
  const hudScore = document.getElementById('hud-score');
  const hudCombo = document.getElementById('hud-combo');
  const hudStage = document.getElementById('hud-stage');

  const bossHud = document.getElementById('boss-hud');
  const bossName = document.getElementById('boss-name');
  const bossPhase = document.getElementById('boss-phase');
  const bossBarFill = document.getElementById('boss-bar-fill');
  const stageBanner = document.getElementById('stage-banner');

  const btnHub = document.getElementById('btn-hub');
  const btnTouchToggle = document.getElementById('btn-touch-toggle');
  const btnMute = document.getElementById('btn-mute');
  const iconSndOn = document.getElementById('icon-snd-on');
  const iconSndOff = document.getElementById('icon-snd-off');
  const btnRestart = document.getElementById('btn-restart');
  const btnPause = document.getElementById('btn-pause');

  if (btnHub) btnHub.hidden = isEmbeddedInFrame();

  const touchControls = document.getElementById('touch-controls');
  const overlayReady = document.getElementById('overlay-ready');
  const overlayPause = document.getElementById('overlay-pause');
  const overlayEnd = document.getElementById('overlay-end');

  const readyBest = document.getElementById('ready-best');
  const readyStage = document.getElementById('ready-stage');
  const readyCleared = document.getElementById('ready-cleared');
  const readyPlays = document.getElementById('ready-plays');
  const stageSelectRow = document.getElementById('stage-select-row');
  const btnStart = document.getElementById('btn-start');

  const pauseStageLabel = document.getElementById('pause-stage-label');
  const btnResume = document.getElementById('btn-resume');
  const btnPauseRetry = document.getElementById('btn-pause-retry');
  const btnPauseMenu = document.getElementById('btn-pause-menu');

  const endRibbon = document.getElementById('end-ribbon');
  const endTitle = document.getElementById('end-title');
  const endCause = document.getElementById('end-cause');
  const endScore = document.getElementById('end-score');
  const endBest = document.getElementById('end-best');
  const endCoins = document.getElementById('end-coins');
  const btnEndPrimary = document.getElementById('btn-end-primary');
  const btnEndMenu = document.getElementById('btn-end-menu');

  const storage = createGameStorage({
    gameId: GAME_ID,
    key: SAVE_KEY,
    defaults: SAVE_DEFAULTS,
    normalize: normalizeSave,
  });

  const sound = new SoundEngine();
  const engine = new UnrulyEngine(sound);
  const renderer = new UnrulyRenderer(canvas);

  let saveData = storage.load();
  engine.setSaveProgress(saveData);

  let selectedStage = Math.max(0, Math.min(STAGES.length - 1, saveData.currentStage - 1));
  let userSelectedStage = false;
  let touchOverride = null; // null = auto, true/false = manual toggle
  let lastSeenScore = 0;
  let prevStatus = engine.status;
  let prevStageIndex = engine.stageIndex;

  engine.loadStage(selectedStage, { preserveScore: false, status: 'ready' });
  prevStageIndex = engine.stageIndex;

  function syncTouchVisibility() {
    const show = touchOverride !== null ? touchOverride : isTouchEnvironment();
    touchControls.classList.toggle('is-visible', show);
    document.body.classList.toggle('touch-open', show);
    document.body.classList.toggle('touch-closed', !show && touchOverride === false);
    btnTouchToggle.setAttribute('aria-pressed', String(show));
  }

  function buildCurrentSave(overrides = {}) {
    const snap = engine.getSaveData();
    const isActiveRun =
      engine.status === 'playing' || engine.status === 'paused' || engine.status === 'stageClear';
    const isTerminal = engine.status === 'victory' || engine.status === 'defeat';
    const nextInProgress =
      typeof overrides.inProgress === 'boolean'
        ? overrides.inProgress
        : isActiveRun
          ? true
          : isTerminal
            ? false
            : saveData.inProgress;
    const nextLastScore =
      typeof overrides.lastScore === 'number'
        ? overrides.lastScore
        : engine.status === 'ready'
          ? saveData.lastScore
          : engine.score;
    return normalizeSave({
      ...saveData,
      bestScore: Math.max(saveData.bestScore, snap.bestScore),
      stage: Math.max(saveData.stage, snap.stage),
      currentStage:
        typeof overrides.currentStage === 'number'
          ? overrides.currentStage
          : engine.status === 'ready'
            ? saveData.currentStage
            : snap.currentStage,
      cleared: Boolean(saveData.cleared || snap.cleared),
      clearedCount: Math.max(saveData.clearedCount, snap.clearedCount),
      lastScore: nextLastScore,
      plays: typeof overrides.plays === 'number' ? overrides.plays : saveData.plays,
      lastPlayed: overrides.lastPlayed || Date.now(),
      inProgress: nextInProgress,
    });
  }

  function flushSave(overrides = {}) {
    saveData = storage.save(buildCurrentSave(overrides));
    engine.setSaveProgress(saveData);
    return saveData;
  }

  function flushSaveThrottled(overrides = {}) {
    saveData = storage.saveThrottled(buildCurrentSave(overrides), 2500);
    engine.setSaveProgress(saveData);
    return saveData;
  }

  function getFlushPayload() {
    if (
      engine.status === 'ready' &&
      !saveData.plays &&
      !saveData.bestScore &&
      saveData.currentStage === 1 &&
      !saveData.cleared &&
      !saveData.inProgress
    ) {
      return null;
    }
    if (engine.status === 'ready') {
      return saveData;
    }
    return buildCurrentSave();
  }

  function updateStartCtaLabel() {
    const curStage = saveData.currentStage || 1;
    const isResumeTarget = selectedStage + 1 === curStage && (curStage > 1 || saveData.inProgress);
    if (isResumeTarget) {
      btnStart.textContent = `Continue Stage ${curStage}`;
    } else if (selectedStage > 0) {
      btnStart.textContent = `Begin Stage ${selectedStage + 1}`;
    } else {
      btnStart.textContent = 'Begin Jade Path';
    }
  }

  function updateReadyMeta() {
    readyBest.textContent = saveData.bestScore.toLocaleString();
    readyStage.textContent = saveData.currentStageLabel || getStageLabel(saveData.currentStage);
    if (readyCleared) {
      readyCleared.textContent = saveData.cleared
        ? `${TOTAL_STAGES}/${TOTAL_STAGES} ★`
        : `${saveData.clearedCount}/${TOTAL_STAGES}`;
    }
    if (readyPlays) {
      readyPlays.textContent = String(saveData.plays || 0);
    }
    updateStartCtaLabel();
  }

  function syncStageChips() {
    const chips = stageSelectRow.querySelectorAll('.stage-chip');
    chips.forEach((chip) => {
      const idx = Number(chip.dataset.stage || 0);
      chip.classList.toggle('is-selected', idx === selectedStage);
    });
    updateStartCtaLabel();
  }

  function syncOverlays() {
    const st = engine.status;
    document.body.classList.toggle('modal-open', st !== 'playing');
    overlayReady.hidden = st !== 'ready';
    overlayPause.hidden = st !== 'paused';
    overlayEnd.hidden = st !== 'victory' && st !== 'defeat';
    btnPause.hidden = st !== 'playing' && st !== 'paused';
    if (btnRestart) btnRestart.hidden = st !== 'playing' && st !== 'paused';

    if (st === 'ready') {
      updateReadyMeta();
    } else if (st === 'paused') {
      pauseStageLabel.textContent = `Stage ${engine.stageIndex + 1} · ${engine.stage.name}`;
    } else if (st === 'victory' || st === 'defeat') {
      flushSave({ inProgress: false });
      const won = st === 'victory';
      endRibbon.textContent = won ? 'SUN-GATE CONQUERED' : 'JOURNEY INTERRUPTED';
      endTitle.textContent = won ? 'Monkey King Triumphant!' : 'Rise & Strike Again';
      endCause.textContent = engine.causeText;
      endScore.textContent = String(engine.score);
      endBest.textContent = String(Math.max(saveData.bestScore, engine.score));
      endCoins.textContent = String(engine.totalCoinsRun);
      btnEndPrimary.textContent = won ? 'Play Again' : 'Retry Stage';
    }

    syncTouchVisibility();
  }

  function syncHud() {
    const s = engine.getState();
    const hpPct = Math.max(0, Math.min(100, (s.hp / s.maxHp) * 100));
    const spiritPct = Math.max(0, Math.min(100, s.spirit));

    hudHpFill.style.width = `${hpPct}%`;
    hudHpText.textContent = String(s.hp);
    hudSpiritFill.style.width = `${spiritPct}%`;
    hudCoinsText.textContent = `${s.coins}/${s.stageCoinsTotal}`;
    hudScore.textContent = String(s.score).padStart(6, '0');
    hudStage.textContent = `STAGE ${s.stage}/${STAGES.length} · ${engine.stage.shortName}`;

    if (s.combo >= 2) {
      hudCombo.hidden = false;
      hudCombo.textContent = `${s.combo}× HIT`;
    } else {
      hudCombo.hidden = true;
    }

    if (s.bossActive) {
      bossHud.hidden = false;
      bossName.textContent = engine.boss.name;
      bossPhase.textContent = engine.boss.phaseNum === 2 ? 'PHASE II · ENRAGED' : 'PHASE I';
      bossBarFill.style.width = `${Math.max(0, (s.bossHp / Math.max(1, s.bossMaxHp)) * 100)}%`;
    } else {
      bossHud.hidden = true;
    }

    if (engine.bannerTimer > 0 && engine.status === 'playing') {
      stageBanner.hidden = false;
      stageBanner.textContent = engine.bannerText;
    } else {
      stageBanner.hidden = true;
    }

    if (engine.status === 'playing' && engine.score !== lastSeenScore) {
      const beatBest = engine.score > saveData.bestScore;
      lastSeenScore = engine.score;
      if (beatBest) {
        flushSave();
      } else {
        flushSaveThrottled();
      }
    }

    if (engine.status !== prevStatus || engine.stageIndex !== prevStageIndex) {
      prevStatus = engine.status;
      prevStageIndex = engine.stageIndex;
      flushSave();
      syncOverlays();
    }
  }

  function startRun(stageIdx = selectedStage) {
    sound.unlock();
    selectedStage = Math.max(0, Math.min(STAGES.length - 1, Number(stageIdx) || 0));
    syncStageChips();
    engine.start(selectedStage);
    lastSeenScore = engine.score;
    prevStatus = engine.status;
    prevStageIndex = engine.stageIndex;
    flushSave({
      currentStage: selectedStage + 1,
      plays: (saveData.plays || 0) + 1,
      lastScore: 0,
      inProgress: true,
    });
    syncOverlays();
    syncHud();
    renderer.render(engine);
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
  }

  function resetToTitle() {
    if (engine.status === 'playing' || engine.status === 'paused') {
      flushSave({ inProgress: true });
    }
    userSelectedStage = false;
    selectedStage = Math.max(0, Math.min(STAGES.length - 1, saveData.currentStage - 1));
    engine.loadStage(selectedStage, { preserveScore: false, status: 'ready' });
    lastSeenScore = 0;
    prevStatus = engine.status;
    prevStageIndex = engine.stageIndex;
    syncStageChips();
    syncOverlays();
    syncHud();
    renderer.render(engine);
  }

  function setPausedWithFlush(paused) {
    const wasPlaying = engine.status === 'playing';
    engine.setPaused(paused);
    prevStatus = engine.status;
    if (paused && wasPlaying) {
      flushSave({ inProgress: true });
    }
    syncOverlays();
  }

  // ==================== BUTTON HANDLERS ====================
  stageSelectRow.addEventListener('click', (ev) => {
    const chip = ev.target.closest('.stage-chip');
    if (!chip) return;
    userSelectedStage = true;
    selectedStage = Number(chip.dataset.stage || 0);
    syncStageChips();
    engine.loadStage(selectedStage, { preserveScore: false, status: 'ready' });
    prevStageIndex = engine.stageIndex;
    renderer.render(engine);
  });

  btnStart.addEventListener('click', () => startRun(selectedStage));

  if (btnRestart) {
    btnRestart.addEventListener('click', () => startRun(engine.stageIndex));
  }

  btnPause.addEventListener('click', () => {
    if (engine.status === 'playing') {
      setPausedWithFlush(true);
    } else if (engine.status === 'paused') {
      setPausedWithFlush(false);
    }
  });

  btnResume.addEventListener('click', () => {
    setPausedWithFlush(false);
  });

  btnPauseRetry.addEventListener('click', () => startRun(engine.stageIndex));
  btnPauseMenu.addEventListener('click', resetToTitle);

  btnEndPrimary.addEventListener('click', () => {
    startRun(engine.status === 'victory' ? 0 : engine.stageIndex);
  });
  btnEndMenu.addEventListener('click', resetToTitle);

  btnMute.addEventListener('click', () => {
    sound.unlock();
    const muted = sound.toggleMuted();
    btnMute.setAttribute('aria-pressed', String(muted));
    iconSndOn.hidden = muted;
    iconSndOff.hidden = !muted;
  });

  btnTouchToggle.addEventListener('click', () => {
    const current = touchOverride !== null ? touchOverride : isTouchEnvironment();
    touchOverride = !current;
    syncTouchVisibility();
  });

  // Isolate developer watermark pointer/touch events so clicking opens portfolio cleanly
  document.querySelectorAll('.dev-watermark').forEach((el) => {
    ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
      el.addEventListener(evt, (e) => e.stopPropagation());
    });
  });

  // ==================== INPUT STATE ====================
  const heldKeys = new Set();
  const touchButtons = Array.from(touchControls.querySelectorAll('[data-touch]'));
  const pointerToAction = new Map();
  const activeTouchActions = new Set();

  function syncDirectionalKeys() {
    const leftHeld = heldKeys.has('ArrowLeft') || heldKeys.has('KeyA');
    const rightHeld = heldKeys.has('ArrowRight') || heldKeys.has('KeyD');
    const downHeld = heldKeys.has('ArrowDown') || heldKeys.has('KeyS');
    engine.input.left = leftHeld || activeTouchActions.has('left');
    engine.input.right = rightHeld || activeTouchActions.has('right');
    engine.input.down = downHeld || activeTouchActions.has('down');
  }

  window.addEventListener('keydown', (ev) => {
    const code = ev.code;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) {
      ev.preventDefault();
    }
    sound.unlock();

    if (code === 'KeyM' && !ev.repeat) {
      const muted = sound.toggleMuted();
      btnMute.setAttribute('aria-pressed', String(muted));
      iconSndOn.hidden = muted;
      iconSndOff.hidden = !muted;
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (!ev.repeat && (engine.status === 'playing' || engine.status === 'paused')) {
        setPausedWithFlush(engine.status === 'playing');
      }
      return;
    }

    if (code === 'KeyR' && !ev.repeat) {
      if (engine.status === 'playing' || engine.status === 'paused' || engine.status === 'defeat') {
        startRun(engine.stageIndex);
      }
      return;
    }

    if (engine.status === 'ready') {
      if ((code === 'Enter' || code === 'Space') && !ev.repeat) {
        ev.preventDefault();
        startRun(selectedStage);
      }
      return;
    }

    if (engine.status !== 'playing') return;

    heldKeys.add(code);
    syncDirectionalKeys();

    if (!ev.repeat) {
      if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
        engine.queueJump();
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        engine.queueDown();
      } else if (code === 'KeyJ' || code === 'KeyX' || code === 'Enter') {
        ev.preventDefault();
        engine.queueAttack();
      } else if (code === 'KeyK' || code === 'KeyZ' || code === 'ShiftLeft' || code === 'ShiftRight') {
        engine.queueSpin();
      }
    }
  });

  window.addEventListener('keyup', (ev) => {
    const code = ev.code;
    heldKeys.delete(code);
    syncDirectionalKeys();

    if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
      if (!activeTouchActions.has('jump')) {
        engine.releaseJump();
      }
    }
  });

  function clearAllInputs() {
    heldKeys.clear();
    pointerToAction.clear();
    activeTouchActions.clear();
    engine.input.left = false;
    engine.input.right = false;
    engine.input.down = false;
    engine.releaseJump();
    touchButtons.forEach((btn) => btn.classList.remove('is-active', 'pressed'));
  }

  window.addEventListener('blur', clearAllInputs);
  window.addEventListener('pagehide', clearAllInputs);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearAllInputs();
      if (engine.status === 'playing') {
        setPausedWithFlush(true);
      } else {
        const payload = getFlushPayload();
        if (payload) storage.save(payload);
      }
    }
  });

  // ==================== MULTI-TOUCH VIRTUAL GAMEPAD ====================
  function recomputeTouchActions() {
    activeTouchActions.clear();
    for (const act of pointerToAction.values()) {
      activeTouchActions.add(act);
    }
    syncDirectionalKeys();
    touchButtons.forEach((btn) => {
      const act = btn.dataset.touch;
      const active = activeTouchActions.has(act);
      btn.classList.toggle('is-active', active);
      btn.classList.toggle('pressed', active);
    });
  }

  const releasePointerGlobal = (ev) => {
    const prevAct = pointerToAction.get(ev.pointerId);
    if (!prevAct) return;
    pointerToAction.delete(ev.pointerId);
    recomputeTouchActions();
    if (prevAct === 'jump' && !activeTouchActions.has('jump')) {
      engine.releaseJump();
    }
  };

  for (const btn of touchButtons) {
    const action = btn.dataset.touch;

    btn.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      sound.unlock();
      if (typeof btn.setPointerCapture === 'function') {
        try {
          btn.setPointerCapture(ev.pointerId);
        } catch {
          // Ignore synthetic pointer events without capture
        }
      }
      pointerToAction.set(ev.pointerId, action);
      recomputeTouchActions();
      haptic(12);

      if (engine.status === 'playing') {
        if (action === 'jump') engine.queueJump();
        if (action === 'down') engine.queueDown();
        if (action === 'attack') engine.queueAttack();
        if (action === 'spin') engine.queueSpin();
      }
    });

    btn.addEventListener('pointerup', releasePointerGlobal);
    btn.addEventListener('pointercancel', releasePointerGlobal);
    btn.addEventListener('lostpointercapture', releasePointerGlobal);
  }

  window.addEventListener('pointerup', releasePointerGlobal);
  window.addEventListener('pointercancel', releasePointerGlobal);

  const unlockAudioOnce = () => {
    try { sound.unlock(); } catch {}
  };
  window.addEventListener('pointerdown', unlockAudioOnce, { passive: true, once: true });
  window.addEventListener('touchstart', unlockAudioOnce, { passive: true, once: true });

  // ==================== RESIZE & GAME LOOP ====================
  function handleResize() {
    renderer.resize();
    syncTouchVisibility();
    renderer.render(engine);
  }

  window.addEventListener('resize', handleResize);
  window.addEventListener('orientationchange', () => window.setTimeout(handleResize, 60));

  let lastTime = performance.now();
  let accumulator = 0;

  function frame(now) {
    const delta = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    accumulator += delta;

    let steps = 0;
    while (accumulator >= FIXED_DT && steps < 4) {
      engine.step(FIXED_DT);
      accumulator -= FIXED_DT;
      steps += 1;
    }

    syncHud();
    renderer.render(engine);
    window.requestAnimationFrame(frame);
  }

  // ==================== window.__GA__ CONTRACT ====================
  window.__GA__ = {
    version: 1,
    getState() {
      const s = engine.getState();
      return {
        ...s,
        highestStage: saveData.stage,
        currentStage: saveData.currentStage,
        currentStageLabel: saveData.currentStageLabel,
        totalStages: TOTAL_STAGES,
        clearedCount: saveData.clearedCount,
        plays: saveData.plays,
        lastScore: saveData.lastScore,
        lastPlayed: saveData.lastPlayed,
        inProgress: saveData.inProgress,
      };
    },
    state() {
      return this.getState();
    },
    status() {
      const s = engine.status;
      if (s === 'victory') return 'won';
      if (s === 'defeat') return 'lost';
      if (s === 'ready') return 'ready';
      if (s === 'paused') return 'paused';
      return 'playing';
    },
    progress() {
      return engine.getProgress();
    },
    start(stageIdx = selectedStage) {
      startRun(stageIdx);
      return this.getState();
    },
    reset() {
      engine.reset();
      lastSeenScore = engine.score;
      prevStatus = engine.status;
      prevStageIndex = engine.stageIndex;
      flushSave({
        currentStage: engine.stageIndex + 1,
        plays: (saveData.plays || 0) + 1,
        lastScore: 0,
        inProgress: true,
      });
      syncOverlays();
      syncHud();
      renderer.render(engine);
      return this.getState();
    },
  };

  // Lifecycle durable flush (visibilitychange / pagehide / beforeunload) + IndexedDB boot hydration
  storage.attachLifecycleFlush(() => getFlushPayload());
  storage.hydrate((recovered) => {
    saveData = normalizeSave(recovered);
    engine.setSaveProgress(saveData);
    if (engine.status === 'ready' && !userSelectedStage) {
      selectedStage = Math.max(0, Math.min(STAGES.length - 1, saveData.currentStage - 1));
      engine.loadStage(selectedStage, { preserveScore: false, status: 'ready' });
      prevStageIndex = engine.stageIndex;
    }
    syncStageChips();
    updateReadyMeta();
    syncHud();
    renderer.render(engine);
  });

  // Boot & initial render
  syncStageChips();
  updateReadyMeta();
  renderer.resize();
  syncOverlays();
  syncHud();
  renderer.render(engine);

  window.__GA_READY__ = true;
  window.requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
