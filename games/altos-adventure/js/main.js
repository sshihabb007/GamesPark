// Alto's Adventure: Alpine Rush — Main Loop, 1-Finger + Keyboard Input, Persistence & window.__GA__

import { FIXED_DT, createGameState, stepSimulation } from './engine.js';
import { AlpineRenderer } from './renderer.js';
import { AlpineAudio } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const SAVE_KEY = 'gamespark_altos_adventure_save_v1';
const PHASE_SHORT_NAMES = ['Noon', 'Sunset', 'Night', 'Storm', 'Dawn'];

function formatCycleLabel(cycle, phaseIndex = 0) {
  const c = Math.max(1, Math.floor(Number(cycle) || 1));
  const idx = Math.max(0, Math.min(PHASE_SHORT_NAMES.length - 1, Math.floor(Number(phaseIndex) || 0)));
  return `Cycle ${c} · ${PHASE_SHORT_NAMES[idx]}`;
}

// DOM references
const worldEl = document.getElementById('world');
const canvas = document.getElementById('game-canvas');
const hudCoins = document.getElementById('hud-coins');
const hudLlamas = document.getElementById('hud-llamas');
const hudPhase = document.getElementById('hud-phase');
const hudBoostFill = document.getElementById('hud-boost-fill');
const hudDistance = document.getElementById('hud-distance');
const hudScore = document.getElementById('hud-score');
const hudTrick = document.getElementById('hud-trick');
const stageBanner = document.getElementById('stage-banner');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');

const readyBest = document.getElementById('ready-best');
const readyBestDistance = document.getElementById('ready-best-distance');
const readyStage = document.getElementById('ready-stage');
const readyPlays = document.getElementById('ready-plays');
const readyBadge = document.getElementById('ready-badge');
const pauseSummary = document.getElementById('pause-summary');

const endEyebrow = document.getElementById('end-eyebrow');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endDistance = document.getElementById('end-distance');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endLlamas = document.getElementById('end-llamas');

const btnStart = document.getElementById('btn-start');
const btnRestart = document.getElementById('btn-restart');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnMute = document.getElementById('btn-mute');

// Hide standalone Hub links when embedded inside Hub Play Theatre iframe
(function syncStandaloneHubLinks() {
  let inIframe = false;
  try { inIframe = window.self !== window.top; } catch { inIframe = true; }
  document.querySelectorAll('.standalone-hub-link').forEach((el) => {
    el.hidden = inIframe;
  });
})();

function haptic(ms = 10) {
  try {
    if (window.AndroidHaptics) window.AndroidHaptics.vibrate(ms);
    else if (navigator.vibrate) navigator.vibrate(ms);
  } catch {}
}
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnPause = document.getElementById('btn-pause');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndTitle = document.getElementById('btn-end-title');
const touchControls = document.getElementById('touch-controls');
const touchJumpBtn = document.getElementById('touch-jump-btn');
const touchTuckBtn = document.getElementById('touch-tuck-btn');
const touchPadButtons = touchControls ? Array.from(touchControls.querySelectorAll('[data-touch]')) : [];

const renderer = new AlpineRenderer(canvas);
const audio = new AlpineAudio();

const DEFAULT_SAVE = {
  bestScore: 0,
  bestDistance: 0,
  stage: 1,
  currentStage: 1,
  currentStageLabel: formatCycleLabel(1, 0),
  totalStages: 0,
  cleared: false,
  clearedCount: 0,
  lastScore: 0,
  lastDistance: 0,
  totalLlamas: 0,
  totalBackflips: 0,
  plays: 0,
  lastPlayed: null,
  inProgress: false,
};

function normalizeSave(raw, fallback) {
  const d = fallback || DEFAULT_SAVE;
  const bestScore = Math.max(0, Math.floor(Number(raw?.bestScore) || 0));
  const bestDistance = Math.max(0, Math.floor(Number(raw?.bestDistance) || 0));
  const stage = Math.max(1, Math.floor(Number(raw?.stage) || 1));
  const currentStage = Math.max(1, Math.floor(Number(raw?.currentStage) || stage));
  const currentStageLabel = (typeof raw?.currentStageLabel === 'string' && raw.currentStageLabel.trim())
    ? raw.currentStageLabel.trim()
    : formatCycleLabel(currentStage, 0);
  const cleared = Boolean(raw?.cleared) || stage >= 2;
  const clearedCount = Number.isFinite(Number(raw?.clearedCount))
    ? Math.max(cleared ? 1 : 0, Math.floor(Number(raw.clearedCount)))
    : (cleared ? 1 : 0);
  const lastScore = Number.isFinite(Number(raw?.lastScore))
    ? Math.max(0, Math.floor(Number(raw.lastScore)))
    : bestScore;
  const lastDistance = Number.isFinite(Number(raw?.lastDistance))
    ? Math.max(0, Math.floor(Number(raw.lastDistance)))
    : bestDistance;
  const totalLlamas = Math.max(0, Math.floor(Number(raw?.totalLlamas) || 0));
  const totalBackflips = Math.max(0, Math.floor(Number(raw?.totalBackflips) || 0));
  const plays = Number.isFinite(Number(raw?.plays))
    ? Math.max(0, Math.floor(Number(raw.plays)))
    : ((bestScore > 0 || bestDistance > 0 || stage > 1 || cleared) ? 1 : 0);
  const lastPlayed = (typeof raw?.lastPlayed === 'string' && raw.lastPlayed) ? raw.lastPlayed : null;

  return {
    bestScore,
    bestDistance,
    stage: Math.max(stage, currentStage),
    currentStage,
    currentStageLabel,
    totalStages: d.totalStages,
    cleared,
    clearedCount,
    lastScore,
    lastDistance,
    totalLlamas,
    totalBackflips,
    plays,
    lastPlayed,
    inProgress: Boolean(raw?.inProgress),
  };
}

const storage = createGameStorage({
  gameId: 'altos-adventure',
  key: SAVE_KEY,
  defaults: DEFAULT_SAVE,
  normalize: normalizeSave,
});

let saveData = storage.load();
let runSavedLlamas = 0;
let runSavedFlips = 0;
let runClearedCounted = false;
let lastFlushAt = 0;
let lastFlushedScore = -1;
let lastFlushedDistance = -1;

function applyRunMetricsToSave(state, { inProgress, markPlayed = true } = {}) {
  if (!state || state.demo) return saveData;
  const score = Math.max(0, Math.floor(state.score || 0));
  const dist = Math.max(0, Math.floor(state.distanceM || 0));
  const cycle = Math.max(1, Math.floor(state.stage || 1));
  const llamasDelta = Math.max(0, Math.floor(state.llamasRescued || 0) - runSavedLlamas);
  const flipsDelta = Math.max(0, Math.floor(state.flipsLanded || 0) - runSavedFlips);

  if (llamasDelta > 0) {
    runSavedLlamas += llamasDelta;
    saveData.totalLlamas += llamasDelta;
  }
  if (flipsDelta > 0) {
    runSavedFlips += flipsDelta;
    saveData.totalBackflips += flipsDelta;
  }

  saveData.bestScore = Math.max(saveData.bestScore, score);
  saveData.bestDistance = Math.max(saveData.bestDistance, dist);
  saveData.stage = Math.max(saveData.stage, cycle);
  saveData.currentStage = cycle;
  saveData.currentStageLabel = formatCycleLabel(cycle, state.phaseIndex);
  saveData.lastScore = score;
  saveData.lastDistance = dist;

  if (cycle >= 2 || state.cleared) {
    saveData.cleared = true;
    if (!runClearedCounted) {
      runClearedCounted = true;
      saveData.clearedCount = Math.max(1, saveData.clearedCount + 1);
    }
  }

  if (typeof inProgress === 'boolean') {
    saveData.inProgress = inProgress;
  }
  if (markPlayed) {
    saveData.lastPlayed = new Date().toISOString();
  }
  return saveData;
}

function flushRunSave(opts = {}) {
  if (!S || S.demo) return;
  applyRunMetricsToSave(S, opts);
  saveData = storage.save(saveData);
  lastFlushAt = performance.now();
  lastFlushedScore = Math.floor(S.score || 0);
  lastFlushedDistance = Math.floor(S.distanceM || 0);
}

let S = createGameState({ seed: 4071, demo: true });
let uiPhase = 'ready'; // 'ready' | 'playing' | 'paused' | 'ended'
let accumulator = 0;
let lastNow = 0;
let bannerTimer = 0;

// Unified Hold & 4-Way D-Pad / Tuck Input (Keyboard + Canvas Pointer + Multi-Touch Buttons)
const keys = { hold: false, left: false, right: false, down: false, tuck: false };
const touches = { action: false, up: false, left: false, right: false, down: false, tuck: false };
const activeCanvasPointers = new Set();
const activeTouchPointers = new Map();

function syncTouchButtonStates() {
  for (const k of Object.keys(touches)) touches[k] = false;
  for (const entry of activeTouchPointers.values()) {
    if (entry.act in touches) touches[entry.act] = true;
  }
  touchPadButtons.forEach((btn) => {
    const act = btn.dataset.touch;
    const active = Boolean(touches[act]);
    btn.classList.toggle('is-active', active);
    btn.classList.toggle('pressed', active);
  });
}

function readMergedInput() {
  const playing = uiPhase === 'playing';
  return {
    hold: playing && (keys.hold || activeCanvasPointers.size > 0 || touches.action || touches.up),
    left: playing && (keys.left || touches.left),
    right: playing && (keys.right || touches.right),
    down: playing && (keys.down || touches.down),
    tuck: playing && (keys.tuck || touches.tuck),
  };
}

function showBanner(msg, dur = 2.0) {
  stageBanner.textContent = msg;
  stageBanner.hidden = false;
  bannerTimer = dur;
}

function syncReadyMeta() {
  readyBest.textContent = saveData.bestScore.toLocaleString();
  if (readyBestDistance) readyBestDistance.textContent = `${saveData.bestDistance.toLocaleString()}m`;
  readyStage.textContent = String(saveData.stage);
  if (readyPlays) readyPlays.textContent = String(saveData.plays);
  readyBadge.hidden = !saveData.cleared;
}

function setUiPhase(next) {
  uiPhase = next;
  overlayReady.hidden = next !== 'ready';
  overlayPause.hidden = next !== 'paused';
  overlayEnd.hidden = next !== 'ended';
  if (btnRestart) btnRestart.hidden = next !== 'playing';
  if (btnPause) btnPause.hidden = next !== 'playing';

  if (next === 'ready') {
    syncReadyMeta();
  } else if (next === 'paused') {
    flushRunSave({ inProgress: true });
    pauseSummary.textContent = `Distance ${Math.floor(S.distanceM).toLocaleString()}m · Score ${S.score.toLocaleString()} · ${S.phaseName}`;
  } else if (next === 'ended') {
    flushRunSave({ inProgress: false });
    endEyebrow.textContent = S.cleared ? 'ALPINE MASTER RUN' : 'WIPEOUT';
    endTitle.textContent = S.distanceM >= 800 ? 'Epic Alpine Descent!' : 'Descent Complete';
    endCause.textContent = S.cause || 'Caught an edge in the powder.';
    endDistance.textContent = `${Math.floor(S.distanceM).toLocaleString()}m`;
    endScore.textContent = S.score.toLocaleString();
    endBest.textContent = saveData.bestScore.toLocaleString();
    endLlamas.textContent = String(S.llamasRescued);
  }
}

function startRun(seed = Math.floor(Date.now() % 100000)) {
  if (!S.demo && (uiPhase === 'playing' || uiPhase === 'paused')) {
    flushRunSave({ inProgress: false });
  }
  audio.unlock();
  audio.playStart();
  releaseHeldInputs();
  S = createGameState({ seed, demo: false });
  runSavedLlamas = 0;
  runSavedFlips = 0;
  runClearedCounted = false;
  saveData.plays += 1;
  saveData.currentStage = 1;
  saveData.currentStageLabel = formatCycleLabel(1, S.phaseIndex);
  saveData.lastScore = 0;
  saveData.lastDistance = 0;
  saveData.inProgress = true;
  saveData.lastPlayed = new Date().toISOString();
  saveData = storage.save(saveData);
  lastFlushAt = performance.now();
  lastFlushedScore = 0;
  lastFlushedDistance = 0;
  accumulator = 0;
  setUiPhase('playing');
  syncHud();
  showBanner('TAP TO JUMP · HOLD IN AIR TO BACKFLIP', 2.4);
}

function resetToReady() {
  if (!S.demo && (uiPhase === 'playing' || uiPhase === 'paused')) {
    flushRunSave({ inProgress: true });
  }
  releaseHeldInputs();
  S = createGameState({ seed: 4071, demo: true });
  accumulator = 0;
  setUiPhase('ready');
  syncHud();
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'jump') { audio.playJump(ev.fromGrind); haptic(10); }
    else if (ev.type === 'flip_complete') { audio.playFlipComplete(ev.count); haptic(16); }
    else if (ev.type === 'boost_land') { audio.playBoostLand(ev.comboSize); haptic(22); }
    else if (ev.type === 'coin') audio.playCoin(ev.streak);
    else if (ev.type === 'grind_tick') audio.playGrindTick(ev.isBunting);
    else if (ev.type === 'llama') { audio.playLlama(); haptic(18); }
    else if (ev.type === 'rock_smash') { audio.playRockSmash(); haptic(24); }
    else if (ev.type === 'cycle_complete') {
      flushRunSave({ inProgress: true });
      showBanner(`CYCLE ${ev.stage} REACHED · +500 BONUS!`, 2.6);
    } else if (ev.type === 'wipeout') {
      audio.playWipeout();
      haptic(45);
      flushRunSave({ inProgress: false });
      setUiPhase('ended');
    }
  }
}

function syncHud() {
  hudCoins.textContent = `● ${S.coins}`;
  hudLlamas.textContent = `🦙 ${S.llamasRescued}`;
  hudPhase.textContent = S.phaseName;
  hudBoostFill.style.width = `${Math.round(S.rider.boostEnergy * 100)}%`;
  hudDistance.textContent = `${Math.floor(S.distanceM).toLocaleString()}m`;
  hudScore.textContent = S.score.toLocaleString();

  if (S.combo.points > 0) {
    hudTrick.hidden = false;
    hudTrick.textContent = `${S.combo.lastLabel} ×${S.combo.mult} (${S.combo.points})`;
  } else if (S.combo.displayTimer > 0 && S.combo.lastLabel) {
    hudTrick.hidden = false;
    hudTrick.textContent = S.combo.lastLabel;
  } else {
    hudTrick.hidden = true;
  }
}

// Touch Controls Visibility (auto on touch devices or <= 960px, toggleable anytime)
function detectTouchOrCompact() {
  if (window.GamesParkLandscape && window.GamesParkLandscape.isTouchDevice()) return true;
  const coarse = window.matchMedia && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches);
  return coarse || 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 960;
}

let touchVisible = detectTouchOrCompact();
function applyTouchVisibility(isManual = false) {
  touchControls.classList.toggle('is-visible', touchVisible);
  if (isManual) touchControls.classList.toggle('is-forced-off', !touchVisible);
  worldEl.classList.toggle('has-touch-controls', touchVisible);
  btnTouchToggle.setAttribute('aria-pressed', String(touchVisible));
}

btnTouchToggle.addEventListener('click', () => {
  touchVisible = !touchVisible;
  applyTouchVisibility(true);
});

if (btnRestart) {
  btnRestart.addEventListener('click', () => {
    haptic(12);
    startRun();
  });
}

btnMute.addEventListener('click', () => {
  audio.unlock();
  const next = !audio.muted;
  audio.setMuted(next);
  btnMute.setAttribute('aria-pressed', String(next));
  iconSndOn.hidden = next;
  iconSndOff.hidden = !next;
});

btnPause.addEventListener('click', () => {
  if (uiPhase === 'playing') setUiPhase('paused');
  else if (uiPhase === 'paused') setUiPhase('playing');
});

btnStart.addEventListener('click', () => startRun());
btnResume.addEventListener('click', () => { if (uiPhase === 'paused') setUiPhase('playing'); });
btnPauseRestart.addEventListener('click', () => startRun());
btnEndRestart.addEventListener('click', () => startRun());
btnEndTitle.addEventListener('click', () => resetToReady());

// Isolate developer watermark pointer/touch events so tapping opens portfolio without jumping
const devWatermark = document.querySelector('.dev-watermark');
if (devWatermark) {
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
    devWatermark.addEventListener(evt, (e) => {
      e.stopPropagation();
    });
  });
}

// Direct 1-finger tap/hold anywhere on canvas
canvas.addEventListener('pointerdown', (e) => {
  if (uiPhase !== 'playing') return;
  audio.unlock();
  activeCanvasPointers.add(e.pointerId);
  try { canvas.setPointerCapture(e.pointerId); } catch {}
});
const releaseCanvasPtr = (e) => {
  activeCanvasPointers.delete(e.pointerId);
};
canvas.addEventListener('pointerup', releaseCanvasPtr);
canvas.addEventListener('pointercancel', releaseCanvasPtr);
canvas.addEventListener('lostpointercapture', releaseCanvasPtr);

// Dedicated Tactile Touch Buttons (MOBA Arc + 4-Way Circle D-Pad) with Multi-Pointer Safety
touchPadButtons.forEach((btn) => {
  const act = btn.dataset.touch;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (uiPhase !== 'playing') return;
    audio.unlock();
    haptic(act === 'action' || act === 'up' ? 10 : 8);
    activeTouchPointers.set(e.pointerId, { act, btn });
    syncTouchButtonStates();
    try { btn.setPointerCapture(e.pointerId); } catch {}
  });
  const releaseBtnPtr = (e) => {
    if (!activeTouchPointers.has(e.pointerId)) return;
    activeTouchPointers.delete(e.pointerId);
    syncTouchButtonStates();
  };
  btn.addEventListener('pointerup', releaseBtnPtr);
  btn.addEventListener('pointercancel', releaseBtnPtr);
  btn.addEventListener('lostpointercapture', releaseBtnPtr);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
});

window.addEventListener('pointerdown', () => audio.unlock(), { once: true, passive: true });
window.addEventListener('touchstart', () => audio.unlock(), { once: true, passive: true });

// Keyboard Controls
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
    e.preventDefault();
    if (uiPhase === 'ready') {
      startRun();
      return;
    }
    if (uiPhase === 'ended') {
      startRun();
      return;
    }
    if (uiPhase === 'playing') {
      audio.unlock();
      keys.hold = true;
    }
  } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    e.preventDefault();
    if (uiPhase === 'playing') keys.left = true;
  } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    e.preventDefault();
    if (uiPhase === 'playing') keys.right = true;
  } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
    e.preventDefault();
    if (uiPhase === 'playing') keys.down = true;
  } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    if (uiPhase === 'playing') keys.tuck = true;
  } else if (e.code === 'Escape' || e.code === 'KeyP') {
    if (uiPhase === 'playing') setUiPhase('paused');
    else if (uiPhase === 'paused') setUiPhase('playing');
  } else if (e.code === 'KeyM') {
    btnMute.click();
  } else if (e.code === 'KeyR') {
    if (uiPhase === 'playing' || uiPhase === 'paused' || uiPhase === 'ended') {
      startRun();
    }
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
    keys.hold = false;
  } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    keys.left = false;
  } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    keys.right = false;
  } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
    keys.down = false;
  } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    keys.tuck = false;
  }
});

function releaseHeldInputs() {
  for (const k of Object.keys(keys)) keys[k] = false;
  activeCanvasPointers.clear();
  activeTouchPointers.clear();
  syncTouchButtonStates();
  if (touchJumpBtn) touchJumpBtn.classList.remove('is-active', 'pressed');
  if (touchTuckBtn) touchTuckBtn.classList.remove('is-active', 'pressed');
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    releaseHeldInputs();
    if (uiPhase === 'playing') {
      setUiPhase('paused');
    } else if (uiPhase === 'paused') {
      flushRunSave({ inProgress: true });
    }
  }
});

window.addEventListener('blur', () => {
  releaseHeldInputs();
  if (!S.demo && (uiPhase === 'playing' || uiPhase === 'paused')) {
    flushRunSave({ inProgress: true });
  }
});

storage.attachLifecycleFlush(() => {
  if (!S.demo && (uiPhase === 'playing' || uiPhase === 'paused')) {
    return applyRunMetricsToSave(S, { inProgress: true });
  }
  return null;
});

function resize() {
  const size = window.GamesParkLandscape
    ? window.GamesParkLandscape.getStageSize(worldEl)
    : { width: worldEl.clientWidth || window.innerWidth, height: worldEl.clientHeight || window.innerHeight };
  renderer.resize(size.width || window.innerWidth, size.height || window.innerHeight);
  if ((window.innerWidth <= 960 || (window.GamesParkLandscape && window.GamesParkLandscape.isTouchDevice())) && !touchVisible && !touchControls.classList.contains('is-forced-off')) {
    touchVisible = true;
    applyTouchVisibility();
  }
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 60));

let gfxQualityBound = false;
function bindGraphicsQuality() {
  if (gfxQualityBound || !window.GamesParkGraphics || typeof window.GamesParkGraphics.onChange !== 'function') return;
  gfxQualityBound = true;
  window.GamesParkGraphics.onChange(resize);
  resize();
}
bindGraphicsQuality();
if (!gfxQualityBound) {
  window.addEventListener('DOMContentLoaded', bindGraphicsQuality, { once: true });
  window.addEventListener('load', bindGraphicsQuality, { once: true });
}

// ============================================================================
// Game-Anything v1 API (window.__GA__)
// ============================================================================
function getState() {
  return {
    phase: uiPhase,
    status: uiPhase === 'playing' ? S.status : uiPhase,
    score: S.score,
    bestScore: Math.max(saveData.bestScore, S.score),
    distanceM: Math.floor(S.distanceM),
    bestDistance: Math.max(saveData.bestDistance, Math.floor(S.distanceM)),
    coins: S.coins,
    llamasRescued: S.llamasRescued,
    flipsLanded: S.flipsLanded,
    grindsDone: S.grindsDone,
    stage: S.stage,
    currentStage: S.demo ? saveData.currentStage : S.stage,
    currentStageLabel: S.demo ? saveData.currentStageLabel : formatCycleLabel(S.stage, S.phaseIndex),
    plays: saveData.plays,
    cleared: S.cleared || saveData.cleared,
    weatherPhase: S.phaseName,
    rider: {
      x: Math.round(S.rider.x),
      y: Math.round(S.rider.y),
      vx: Math.round(S.rider.vx),
      vy: Math.round(S.rider.vy),
      onGround: S.rider.onGround,
      grinding: Boolean(S.rider.grinding),
      boostTimer: Number(S.rider.boostTimer.toFixed(2)),
    },
  };
}

window.__GA__ = {
  version: 1,
  getState,
  state: getState,
  start(seed) {
    startRun(typeof seed === 'number' ? seed : 4071);
    return getState();
  },
  reset(seed) {
    startRun(typeof seed === 'number' ? seed : 4071);
    return getState();
  },
  status: () => (uiPhase === 'playing' ? S.status : uiPhase),
  legalActions: () => (uiPhase === 'playing' ? [
    { id: 'jump', type: 'jump', label: 'Jump / Backflip' },
    { id: 'glide', type: 'wait', label: 'Glide downhill', idle: true },
  ] : []),
  step(action) {
    const id = typeof action === 'string' ? action : action?.id;
    if (uiPhase !== 'playing') startRun(4071);
    const hold = id === 'jump' || id === 'flip';
    for (let i = 0; i < 15; i++) {
      const evs = stepSimulation(S, { hold }, FIXED_DT);
      if (evs.length) handleEvents(evs);
    }
    syncHud();
    renderer.render(S);
    return true;
  },
  progress: () => Math.min(1, S.distanceM / 1700),
  snapshot: getState,
  restore: () => {},
  actionTags: () => ['jump', 'backflip', 'grind'],
  phase: () => S.phaseName,
};

// ============================================================================
// Main 60Hz Fixed-Step Animation Loop
// ============================================================================
function loop(now) {
  if (!lastNow) lastNow = now;
  const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;

  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) stageBanner.hidden = true;
  }

  if (uiPhase === 'playing' || uiPhase === 'ready') {
    accumulator += dt;
    const inp = readMergedInput();
    while (accumulator >= FIXED_DT) {
      const evs = stepSimulation(S, inp, FIXED_DT);
      if (uiPhase === 'playing' && evs.length) {
        handleEvents(evs);
      }
      accumulator -= FIXED_DT;
    }
    if (uiPhase === 'playing') {
      const curScore = Math.floor(S.score || 0);
      const curDist = Math.floor(S.distanceM || 0);
      const changed = (
        curScore !== lastFlushedScore ||
        curDist !== lastFlushedDistance ||
        S.llamasRescued !== runSavedLlamas ||
        S.flipsLanded !== runSavedFlips
      );
      if (changed && (now - lastFlushAt >= 1500)) {
        flushRunSave({ inProgress: true });
      }
      syncHud();
    }
  }

  audio.updateAmbience({
    playing: uiPhase === 'playing',
    speedNorm: Math.min(1, Math.max(0, (S.rider.vx - 340) / 380)),
    onGround: S.rider.onGround,
    grinding: Boolean(S.rider.grinding),
    stormIntensity: S.stormIntensity,
  });

  renderer.render(S);
  requestAnimationFrame(loop);
}

// Boot
applyTouchVisibility();
resize();
syncReadyMeta();
syncHud();
setUiPhase('ready');
storage.hydrate((recovered) => {
  saveData = recovered;
  if (uiPhase === 'ready') {
    syncReadyMeta();
  }
});
// Advance demo a few frames so the scarf & vista are already gracefully in motion on frame 1
for (let i = 0; i < 24; i++) stepSimulation(S, { hold: false }, FIXED_DT);
renderer.render(S);
window.__GA_READY__ = true;
requestAnimationFrame(loop);
