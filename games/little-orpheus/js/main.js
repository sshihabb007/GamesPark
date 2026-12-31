// Little Orpheus: Core Quest — Main Loop, Controls, Save Persistence & window.__GA__ v1

import { FIXED_DT, ACT_THEMES, createGameState, loadActIntoState, stepSimulation } from './engine.js';
import { OrpheusRenderer } from './renderer.js';
import { OrpheusAudio } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const GAME_ID = 'little-orpheus';
const SAVE_KEY = 'gamespark_little_orpheus_save_v1';
const TOTAL_STAGES = ACT_THEMES.length;

function clampStage(num) {
  return Math.max(1, Math.min(TOTAL_STAGES, Math.floor(num || 1)));
}

function getActLabel(stageNum) {
  const safe = clampStage(stageNum);
  const theme = ACT_THEMES[safe - 1];
  return theme ? `Act ${safe} · ${theme.name}` : `Act ${safe}`;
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
  currentStageLabel: getActLabel(1),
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
    currentStageLabel: getActLabel(currentStage),
    totalStages: TOTAL_STAGES,
    cleared,
    clearedCount,
    lastScore,
    plays,
    lastPlayed,
    inProgress,
  };
}

// DOM Elements
const canvas = document.getElementById('game-canvas');
const worldEl = document.getElementById('world');
const hudHp = document.getElementById('hud-hp');
const hudScore = document.getElementById('hud-score');
const hudBlossoms = document.getElementById('hud-blossoms');
const hudCores = document.getElementById('hud-cores');
const hudStage = document.getElementById('hud-stage');
const stageBanner = document.getElementById('stage-banner');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');

const actGrid = document.getElementById('act-select-grid');
const readyBest = document.getElementById('ready-best');
const readyStage = document.getElementById('ready-stage');
const readyCleared = document.getElementById('ready-cleared');
const readyPlays = document.getElementById('ready-plays');
const pauseStageLabel = document.getElementById('pause-stage-label');

const endRibbon = document.getElementById('end-ribbon');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endBlossoms = document.getElementById('end-blossoms');

const btnHub = document.getElementById('btn-hub');
const btnStart = document.getElementById('btn-start');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnMute = document.getElementById('btn-mute');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');
const btnResume = document.getElementById('btn-resume');
const btnPauseRetry = document.getElementById('btn-pause-retry');
const btnPauseMenu = document.getElementById('btn-pause-menu');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndMenu = document.getElementById('btn-end-menu');
const touchControls = document.getElementById('touch-controls');

const storage = createGameStorage({
  gameId: GAME_ID,
  key: SAVE_KEY,
  defaults: SAVE_DEFAULTS,
  normalize: normalizeSave,
});

const renderer = new OrpheusRenderer(canvas);
const audio = new OrpheusAudio();

let saveData = storage.load();

let selectedAct = Math.max(0, Math.min(ACT_THEMES.length - 1, saveData.currentStage - 1));
let userSelectedAct = false;
let S = createGameState({ actIndex: selectedAct });
let uiPhase = 'ready'; // 'ready' | 'playing' | 'paused' | 'ended'
let accumulator = 0;
let lastNow = 0;
let lastSeenScore = 0;
let bannerTimer = null;
let userToggledTouch = null;

// Live Input State
const keys = { left: false, right: false, down: false, jump: false, glide: false, action: false };
const touches = { left: false, right: false, down: false, jump: false, glide: false, action: false };
const activePointers = new Map();

function haptic(ms = 12) {
  try {
    if (window.AndroidHaptics) window.AndroidHaptics.vibrate(ms);
    else if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    // ignore unsupported haptics
  }
}

function shouldAutoShowTouch() {
  return (
    Boolean(window.GamesParkLandscape && window.GamesParkLandscape.isTouchDevice()) ||
    window.innerWidth <= 960 ||
    window.matchMedia('(pointer: coarse)').matches ||
    window.matchMedia('(hover: none)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0
  );
}

function setTouchVisible(visible) {
  const show = Boolean(visible);
  document.body.classList.toggle('touch-open', show);
  if (userToggledTouch !== null) {
    document.body.dataset.touchOverride = show ? 'on' : 'off';
  } else {
    delete document.body.dataset.touchOverride;
  }
  btnTouchToggle.setAttribute('aria-pressed', String(show));
}

function syncAutoTouch() {
  if (userToggledTouch !== null) {
    setTouchVisible(userToggledTouch);
  } else {
    setTouchVisible(shouldAutoShowTouch());
  }
}

function updateStartCtaLabel() {
  const curStage = saveData.currentStage || 1;
  const isResumeTarget = selectedAct + 1 === curStage && (curStage > 1 || saveData.inProgress);
  if (isResumeTarget) {
    btnStart.textContent = `Continue Act ${curStage}`;
  } else if (selectedAct > 0) {
    btnStart.textContent = `Launch Act ${selectedAct + 1}`;
  } else {
    btnStart.textContent = 'Launch Expedition';
  }
}

function buildActGrid() {
  actGrid.replaceChildren();
  ACT_THEMES.forEach((act, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `act-tile${idx === selectedAct ? ' is-selected' : ''}`;
    btn.innerHTML = `
      <span class="act-tile-code">${act.code}${idx < saveData.clearedCount || saveData.cleared ? ' ★' : ''}</span>
      <span class="act-tile-name">${act.name}</span>
    `;
    btn.addEventListener('click', () => {
      userSelectedAct = true;
      selectedAct = idx;
      buildActGrid();
      loadActIntoState(S, selectedAct, { keepScore: false });
      syncHud();
      renderer.render(S);
    });
    actGrid.appendChild(btn);
  });
  readyBest.textContent = saveData.bestScore.toLocaleString();
  readyStage.textContent = saveData.currentStageLabel || getActLabel(saveData.currentStage);
  readyCleared.textContent = saveData.cleared
    ? `${TOTAL_STAGES}/${TOTAL_STAGES} ★`
    : `${saveData.clearedCount}/${TOTAL_STAGES}`;
  if (readyPlays) readyPlays.textContent = String(saveData.plays || 0);
  updateStartCtaLabel();
}

function showBanner(text) {
  if (bannerTimer) clearTimeout(bannerTimer);
  stageBanner.textContent = text;
  stageBanner.hidden = false;
  stageBanner.style.animation = 'none';
  void stageBanner.offsetWidth;
  stageBanner.style.animation = '';
  bannerTimer = setTimeout(() => {
    stageBanner.hidden = true;
  }, 2200);
}

function setUiPhase(next) {
  const prev = uiPhase;
  uiPhase = next;
  document.documentElement.dataset.gaState = next;
  overlayReady.hidden = next !== 'ready';
  overlayPause.hidden = next !== 'paused';
  overlayEnd.hidden = next !== 'ended';
  btnPause.hidden = next !== 'playing';

  if (next === 'ready') {
    buildActGrid();
  } else if (next === 'paused') {
    pauseStageLabel.textContent = `${S.level.theme.code} · ${S.level.theme.name}`;
    if (prev === 'playing') {
      recordProgress({ immediate: true, inProgress: true });
    }
  } else if (next === 'playing') {
    audio.unlock();
  }
}

function syncHud() {
  hudHp.textContent = `♥ ${Math.max(0, S.player.hp)}/${S.player.maxHp}`;
  hudScore.textContent = String(S.score).padStart(6, '0');
  hudBlossoms.textContent = `✦ ${S.blossoms}`;
  hudCores.textContent = `⚛ ${S.coresCollected}/3`;
  hudStage.textContent = `${S.level.theme.code} · ${S.level.theme.name.toUpperCase()}`;
}

function buildSaveSnapshot(overrides = {}) {
  const activeAct = S.actIndex + 1;
  const nextCleared = Boolean(saveData.cleared || overrides.cleared);
  const nextCurrentStage =
    typeof overrides.currentStage === 'number'
      ? clampStage(overrides.currentStage)
      : uiPhase === 'ready'
        ? saveData.currentStage
        : activeAct;
  const nextStage = Math.max(
    saveData.stage,
    uiPhase === 'ready' ? 1 : activeAct,
    nextCurrentStage,
    nextCleared ? TOTAL_STAGES : 1
  );
  const nextClearedCount = nextCleared
    ? TOTAL_STAGES
    : Math.max(
        saveData.clearedCount || 0,
        typeof overrides.clearedCount === 'number' ? Math.floor(overrides.clearedCount) : 0
      );
  const nextInProgress =
    typeof overrides.inProgress === 'boolean'
      ? overrides.inProgress
      : uiPhase === 'playing' || uiPhase === 'paused'
        ? true
        : saveData.inProgress;
  const nextLastScore =
    typeof overrides.lastScore === 'number'
      ? overrides.lastScore
      : uiPhase === 'ready'
        ? saveData.lastScore
        : S.score;

  return normalizeSave({
    ...saveData,
    bestScore: Math.max(saveData.bestScore, S.score),
    stage: nextStage,
    currentStage: nextCurrentStage,
    cleared: nextCleared,
    clearedCount: nextClearedCount,
    lastScore: nextLastScore,
    plays: typeof overrides.plays === 'number' ? overrides.plays : saveData.plays,
    lastPlayed: overrides.lastPlayed || Date.now(),
    inProgress: nextInProgress,
  });
}

function recordProgress({
  cleared = false,
  immediate = false,
  currentStage,
  clearedCount,
  inProgress,
  plays,
  lastScore,
} = {}) {
  const prevBest = saveData.bestScore;
  const prevStage = saveData.stage;
  const prevCleared = saveData.cleared;
  const prevCurrent = saveData.currentStage;
  const next = buildSaveSnapshot({
    cleared,
    currentStage,
    clearedCount,
    inProgress,
    plays,
    lastScore,
  });
  const mustFlush =
    immediate ||
    next.bestScore > prevBest ||
    next.stage > prevStage ||
    next.currentStage !== prevCurrent ||
    (next.cleared && !prevCleared);
  saveData = mustFlush ? storage.save(next) : storage.saveThrottled(next, 2500);
  return saveData;
}

function getFlushPayload() {
  if (uiPhase === 'ready') {
    if (
      !saveData.plays &&
      !saveData.bestScore &&
      saveData.currentStage === 1 &&
      !saveData.cleared &&
      !saveData.inProgress
    ) {
      return null;
    }
    return saveData;
  }
  if (uiPhase === 'playing' || uiPhase === 'paused') {
    return buildSaveSnapshot({ inProgress: true });
  }
  return saveData;
}

function showEndModal(victory, causeText) {
  recordProgress({
    cleared: victory,
    immediate: true,
    currentStage: victory ? TOTAL_STAGES : S.actIndex + 1,
    clearedCount: victory ? TOTAL_STAGES : saveData.clearedCount,
    inProgress: false,
  });
  endRibbon.textContent = victory ? 'EXPEDITION COMPLETE!' : 'SIGNAL LOST';
  endTitle.textContent = victory ? 'The Orpheus Core Is Recovered!' : 'Expedition Halted';
  endCause.textContent = causeText;
  endScore.textContent = S.score.toLocaleString();
  endBest.textContent = saveData.bestScore.toLocaleString();
  endBlossoms.textContent = String(S.blossoms);
  setUiPhase('ended');
}

function handleEvents(events) {
  for (const ev of events) {
    switch (ev.type) {
      case 'jump':
        audio.playJump();
        break;
      case 'parachute':
        audio.playParachute();
        break;
      case 'vine_grab':
        audio.playVineGrab();
        break;
      case 'vine_launch':
        audio.playVineLaunch();
        break;
      case 'bounce':
        audio.playBounce();
        break;
      case 'blossom':
        audio.playBlossom(ev.combo);
        recordProgress();
        break;
      case 'core':
        audio.playCoreCell();
        recordProgress();
        break;
      case 'flare':
        audio.playFlare();
        break;
      case 'checkpoint':
        audio.playCheckpoint();
        recordProgress({ immediate: true, inProgress: true });
        break;
      case 'hurt':
        audio.playHurt();
        break;
      case 'act_clear': {
        audio.playActClear();
        const nextActNum = Math.min(TOTAL_STAGES, S.actIndex + 2);
        recordProgress({
          immediate: true,
          currentStage: nextActNum,
          clearedCount: Math.max(saveData.clearedCount || 0, S.actIndex + 1),
          inProgress: true,
        });
        showBanner(`${S.level.theme.code} COMPLETE!`);
        break;
      }
      case 'final_clear':
        audio.playVictory();
        recordProgress({
          cleared: true,
          immediate: true,
          currentStage: TOTAL_STAGES,
          clearedCount: TOTAL_STAGES,
          inProgress: false,
        });
        showBanner('ORPHEUS CORE RECOVERED!');
        break;
      case 'act_start':
        recordProgress({
          immediate: true,
          currentStage: S.actIndex + 1,
          inProgress: true,
        });
        showBanner(`${S.level.theme.code} · ${S.level.theme.name}`);
        break;
      case 'victory':
        showEndModal(true, 'Cosmonaut Ivan recovered the Orpheus Atomic Core across all 3 subterranean jungle acts!');
        break;
      case 'gameover':
        showEndModal(false, ev.cause || 'Lost in the subterranean cavern.');
        break;
      default:
        break;
    }
  }
}

function startExpedition(actIdx = selectedAct) {
  selectedAct = Math.max(0, Math.min(ACT_THEMES.length - 1, actIdx));
  loadActIntoState(S, selectedAct, { keepScore: false });
  lastSeenScore = S.score;
  accumulator = 0;
  setUiPhase('playing');
  recordProgress({
    immediate: true,
    currentStage: selectedAct + 1,
    plays: (saveData.plays || 0) + 1,
    lastScore: 0,
    inProgress: true,
  });
  syncHud();
  showBanner(`${S.level.theme.code} · ${S.level.theme.name}`);
  renderer.render(S);
}

function resetToMenu({ preserveSelection = false } = {}) {
  if (uiPhase === 'playing' || uiPhase === 'paused') {
    recordProgress({ immediate: true, inProgress: true });
  }
  if (!preserveSelection) {
    userSelectedAct = false;
    selectedAct = Math.max(0, Math.min(ACT_THEMES.length - 1, saveData.currentStage - 1));
  }
  loadActIntoState(S, selectedAct, { keepScore: false });
  lastSeenScore = 0;
  accumulator = 0;
  syncHud();
  setUiPhase('ready');
  renderer.render(S);
}

// Keyboard Input
function setKeyFlag(code, down) {
  switch (code) {
    case 'ArrowLeft':
    case 'KeyA':
      keys.left = down;
      return true;
    case 'ArrowRight':
    case 'KeyD':
      keys.right = down;
      return true;
    case 'ArrowDown':
    case 'KeyS':
      keys.down = down;
      return true;
    case 'Space':
    case 'ArrowUp':
    case 'KeyW':
      keys.jump = down;
      return true;
    case 'KeyK':
    case 'ShiftLeft':
    case 'ShiftRight':
      keys.glide = down;
      return true;
    case 'KeyJ':
    case 'KeyX':
    case 'KeyE':
      keys.action = down;
      return true;
    default:
      return false;
  }
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (uiPhase === 'playing') setUiPhase('paused');
    else if (uiPhase === 'paused') setUiPhase('playing');
    e.preventDefault();
    return;
  }
  if (e.code === 'KeyM') {
    toggleMute();
    e.preventDefault();
    return;
  }
  if (e.code === 'KeyR' && (uiPhase === 'playing' || uiPhase === 'paused' || uiPhase === 'ended')) {
    startExpedition(S.actIndex);
    e.preventDefault();
    return;
  }
  if (setKeyFlag(e.code, true)) {
    e.preventDefault();
  }
});

window.addEventListener('keyup', (e) => {
  setKeyFlag(e.code, false);
});

window.addEventListener('blur', () => {
  keys.left = keys.right = keys.down = keys.jump = keys.glide = keys.action = false;
  activePointers.clear();
  recomputeTouches();
});

// Multi-Touch Virtual Controls with setPointerCapture
function recomputeTouches() {
  touches.left = touches.right = touches.down = touches.jump = touches.glide = touches.action = false;
  const activeSet = new Set(activePointers.values());
  for (const name of activeSet) {
    if (name in touches) touches[name] = true;
  }
  touchControls.querySelectorAll('.pad-btn').forEach((btn) => {
    const active = activeSet.has(btn.dataset.touch);
    btn.classList.toggle('is-active', active);
    btn.classList.toggle('pressed', active);
  });
}

touchControls.querySelectorAll('.pad-btn').forEach((btn) => {
  const actionName = btn.dataset.touch;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    audio.unlock();
    haptic(12);
    try {
      btn.setPointerCapture(e.pointerId);
    } catch {
      // ignore unsupported capture
    }
    activePointers.set(e.pointerId, actionName);
    recomputeTouches();
  });

  const release = (e) => {
    if (!activePointers.has(e.pointerId)) return;
    activePointers.delete(e.pointerId);
    recomputeTouches();
  };
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('lostpointercapture', release);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
});

// Global iOS Safari first-gesture WebAudio unlock
const unlockAudioOnce = () => {
  audio.unlock();
};
window.addEventListener('pointerdown', unlockAudioOnce, { once: true, passive: true });
window.addEventListener('touchstart', unlockAudioOnce, { once: true, passive: true });

// Hide standalone Hub button when embedded inside Hub Play Theatre iframe
if (btnHub) {
  let inIframe = false;
  try { inIframe = window.self !== window.top; } catch { inIframe = true; }
  btnHub.hidden = inIframe;
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
    btnHub.addEventListener(evt, (e) => e.stopPropagation());
  });
}

function toggleMute() {
  audio.setMuted(!audio.isMuted());
  const m = audio.isMuted();
  iconSndOn.hidden = m;
  iconSndOff.hidden = !m;
  btnMute.setAttribute('aria-pressed', String(m));
}

btnStart.addEventListener('click', () => startExpedition(selectedAct));
btnTouchToggle.addEventListener('click', () => {
  const next = !document.body.classList.contains('touch-open');
  userToggledTouch = next;
  setTouchVisible(next);
});
btnMute.addEventListener('click', toggleMute);
if (btnRestart) {
  btnRestart.addEventListener('click', () => {
    audio.unlock();
    keys.left = keys.right = keys.down = keys.jump = keys.glide = keys.action = false;
    activePointers.clear();
    recomputeTouches();
    startExpedition(uiPhase === 'ready' ? selectedAct : S.actIndex);
  });
}
btnPause.addEventListener('click', () => { if (uiPhase === 'playing') setUiPhase('paused'); });
btnResume.addEventListener('click', () => { if (uiPhase === 'paused') setUiPhase('playing'); });
btnPauseRetry.addEventListener('click', () => startExpedition(S.actIndex));
btnPauseMenu.addEventListener('click', resetToMenu);
btnEndRestart.addEventListener('click', () => startExpedition(S.actIndex));
btnEndMenu.addEventListener('click', resetToMenu);

// Isolate developer watermark pointer/touch events so clicking opens portfolio cleanly
document.querySelectorAll('.dev-watermark').forEach((el) => {
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
    el.addEventListener(evt, (e) => e.stopPropagation());
  });
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    keys.left = keys.right = keys.down = keys.jump = keys.glide = keys.action = false;
    activePointers.clear();
    recomputeTouches();
    if (uiPhase === 'playing') {
      setUiPhase('paused');
    } else {
      const payload = getFlushPayload();
      if (payload) saveData = storage.save(payload);
    }
  }
});

function handleResize() {
  const size = window.GamesParkLandscape
    ? window.GamesParkLandscape.getStageSize(worldEl)
    : { width: worldEl.clientWidth || window.innerWidth, height: worldEl.clientHeight || window.innerHeight };
  renderer.resize(size.width || window.innerWidth, size.height || window.innerHeight);
  syncAutoTouch();
  renderer.render(S);
}
window.addEventListener('resize', handleResize);
window.addEventListener('orientationchange', () => setTimeout(handleResize, 60));

function readMergedInput() {
  return {
    left: keys.left || touches.left,
    right: keys.right || touches.right,
    down: keys.down || touches.down,
    jump: keys.jump || touches.jump,
    glide: keys.glide || touches.glide,
    action: keys.action || touches.action,
  };
}

// ==========================================================================
// Game-Anything Contract (window.__GA__ v1)
// ==========================================================================
function getState() {
  return {
    phase: uiPhase,
    status: S.status,
    stage: S.actIndex + 1,
    stageName: S.level.theme.name,
    highestStage: saveData.stage,
    currentStage: saveData.currentStage,
    currentStageLabel: saveData.currentStageLabel,
    totalStages: TOTAL_STAGES,
    score: S.score,
    bestScore: Math.max(saveData.bestScore, S.score),
    lastScore: saveData.lastScore,
    plays: saveData.plays,
    lastPlayed: saveData.lastPlayed,
    inProgress: saveData.inProgress,
    blossoms: S.blossoms,
    coresCollected: S.coresCollected,
    hp: S.player.hp,
    maxHp: S.player.maxHp,
    parachuteOpen: S.player.parachuteOpen,
    onVine: Boolean(S.player.vineId),
    player: {
      x: Math.round(S.player.x),
      y: Math.round(S.player.y),
      vx: Math.round(S.player.vx),
      vy: Math.round(S.player.vy),
      onGround: S.player.onGround,
    },
    cleared: saveData.cleared,
    clearedCount: saveData.clearedCount,
  };
}

window.__GA__ = {
  version: 1,
  getState,
  state: getState,
  start(actIdx) {
    const target = typeof actIdx === 'number' && Number.isFinite(actIdx) ? actIdx : selectedAct;
    startExpedition(target);
    return getState();
  },
  reset() {
    selectedAct = 0;
    resetToMenu({ preserveSelection: true });
    return getState();
  },
};

// Main 60 Hz Fixed-Step Loop
function loop(now) {
  if (!lastNow) lastNow = now;
  const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;

  if (uiPhase === 'playing') {
    accumulator += dt;
    const inp = readMergedInput();
    while (accumulator >= FIXED_DT) {
      const evs = stepSimulation(S, inp, FIXED_DT);
      if (evs.length) handleEvents(evs);
      accumulator -= FIXED_DT;
    }
    if (S.score !== lastSeenScore) {
      lastSeenScore = S.score;
      recordProgress();
    }
    syncHud();
  } else if (uiPhase === 'ready') {
    S.elapsed += dt;
  }

  renderer.render(S);
  requestAnimationFrame(loop);
}

// Lifecycle durable flush (visibilitychange / pagehide / beforeunload) + IndexedDB boot hydration
storage.attachLifecycleFlush(() => getFlushPayload());
storage.hydrate((recovered) => {
  saveData = normalizeSave(recovered);
  if (uiPhase === 'ready' && !userSelectedAct) {
    selectedAct = Math.max(0, Math.min(ACT_THEMES.length - 1, saveData.currentStage - 1));
    loadActIntoState(S, selectedAct, { keepScore: false });
  }
  buildActGrid();
  syncHud();
  renderer.render(S);
});

// Boot
syncAutoTouch();
handleResize();
buildActGrid();
syncHud();
setUiPhase('ready');
renderer.render(S);
window.__GA_READY__ = true;
requestAnimationFrame(loop);
