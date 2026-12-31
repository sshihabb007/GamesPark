// Main Bootstrap, Game Loop, Multi-Touch Virtual Controls, Save Persistence,
// and Game-Anything v1 API (window.__GA__) for HAAK: Hook of Ruins.

import { SoundEngine } from './audio.js';
import {
  FIXED_DT,
  SECTOR_META,
  TOTAL_CUBES,
  computeProgress,
  createGameState,
  stepAmbientOnly,
  stepSimulation,
} from './engine.js';
import { renderGame, screenToWorld } from './renderer.js';
import { createGameStorage } from './storage.js';

const SAVE_KEY = 'gamespark_haak_wasteland_save_v1';
const TOTAL_SECTORS = SECTOR_META.length;
const SECTOR_LABELS = [
  'Sector 1 · Shattered Overpass',
  'Sector 2 · Neon Substation',
  'Sector 3 · Reactor Core',
];

function formatSectorLabel(stageNum) {
  const idx = Math.max(0, Math.min(TOTAL_SECTORS - 1, Math.floor(Number(stageNum) || 1) - 1));
  return SECTOR_LABELS[idx] || SECTOR_LABELS[0];
}

// ==========================================================================
// Save Persistence (Multi-layer browser + APK WebView + Hub iframe)
// ==========================================================================
const DEFAULT_SAVE = {
  bestScore: 0,
  stage: 1,
  currentStage: 1,
  currentStageLabel: SECTOR_LABELS[0],
  totalStages: TOTAL_SECTORS,
  cleared: false,
  clearedCount: 0,
  lastScore: 0,
  plays: 0,
  lastPlayed: null,
  inProgress: false,
};

function normalizeSave(raw) {
  const bestScore = Math.max(0, Math.floor(Number(raw?.bestScore) || 0));
  const stage = Math.min(TOTAL_SECTORS, Math.max(1, Math.floor(Number(raw?.stage) || 1)));
  const currentStage = Math.min(TOTAL_SECTORS, Math.max(1, Math.floor(Number(raw?.currentStage) || stage)));
  const currentStageLabel = (typeof raw?.currentStageLabel === 'string' && raw.currentStageLabel.trim())
    ? raw.currentStageLabel.trim()
    : formatSectorLabel(currentStage);
  const cleared = Boolean(raw?.cleared);
  const clearedCount = Number.isFinite(Number(raw?.clearedCount))
    ? Math.max(cleared ? 1 : 0, Math.floor(Number(raw.clearedCount)))
    : (cleared ? 1 : 0);
  const lastScore = Number.isFinite(Number(raw?.lastScore))
    ? Math.max(0, Math.floor(Number(raw.lastScore)))
    : bestScore;
  const plays = Number.isFinite(Number(raw?.plays))
    ? Math.max(0, Math.floor(Number(raw.plays)))
    : ((bestScore > 0 || stage > 1 || cleared) ? 1 : 0);
  const lastPlayed = (typeof raw?.lastPlayed === 'string' && raw.lastPlayed) ? raw.lastPlayed : null;

  return {
    bestScore,
    stage: Math.max(stage, currentStage),
    currentStage,
    currentStageLabel,
    totalStages: TOTAL_SECTORS,
    cleared,
    clearedCount,
    lastScore,
    plays,
    lastPlayed,
    inProgress: Boolean(raw?.inProgress),
  };
}

const storage = createGameStorage({
  gameId: 'haak-wasteland',
  key: SAVE_KEY,
  defaults: DEFAULT_SAVE,
  normalize: normalizeSave,
});

// ==========================================================================
// DOM Elements
// ==========================================================================
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d', { alpha: false });

const hudHpCells = Array.from(document.querySelectorAll('#hud-hp-cells .hp-cell'));
const hudEnergyFill = document.getElementById('hud-energy-fill');
const hudCubes = document.getElementById('hud-cubes');
const hudSector = document.getElementById('hud-sector');
const hudCombo = document.getElementById('hud-combo');
const hudScore = document.getElementById('hud-score');
const bossHud = document.getElementById('boss-hud');
const bossHpFill = document.getElementById('boss-hp-fill');
const bossPhaseTag = document.getElementById('boss-phase-tag');
const sectorBanner = document.getElementById('sector-banner');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');

const readyBest = document.getElementById('ready-best');
const readyStage = document.getElementById('ready-stage');
const readyCleared = document.getElementById('ready-cleared');
const readyPlays = document.getElementById('ready-plays');
const pauseSectorLabel = document.getElementById('pause-sector-label');

const endBadge = document.getElementById('end-badge');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endCubes = document.getElementById('end-cubes');

const btnHub = document.getElementById('btn-hub');
const btnContinue = document.getElementById('btn-continue');
const btnStart = document.getElementById('btn-start');
const btnResume = document.getElementById('btn-resume');
const btnRestart = document.getElementById('btn-restart');
const btnHudRestart = document.getElementById('btn-hud-restart');
const btnPauseTitle = document.getElementById('btn-pause-title');
const btnEndRetrySector = document.getElementById('btn-end-retry-sector');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndTitle = document.getElementById('btn-end-title');
const btnPause = document.getElementById('btn-pause');
const btnMute = document.getElementById('btn-mute');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const touchControlsEl = document.getElementById('touch-controls');
const touchButtons = Array.from(document.querySelectorAll('.pad-btn[data-touch]'));

// ==========================================================================
// Runtime State & Audio
// ==========================================================================
const sound = new SoundEngine();
let saved = storage.load();
let state = createGameState({
  sectorIndex: Math.max(0, saved.currentStage - 1),
  bestScore: saved.bestScore,
  highestStage: saved.stage,
  cleared: saved.cleared,
});

let runVictoryCounted = false;
let lastFlushAt = 0;
let lastFlushedScore = -1;
let lastFlushedSector = -1;

let viewW = 1280;
let viewH = 720;
let dpr = 1;
let touchOverride = null; // null = auto, true/false = manual override

// Input tracking
const keysDown = new Set();
const touchHeld = { left: false, right: false, down: false, jump: false, slash: false, hook: false, dash: false };
const queuedPress = { jump: false, slash: false, hook: false, dash: false };
const activeTouchPointers = new Map(); // pointerId -> action
let mouseAimClient = null;
let mouseAimAge = 99;

function haptic(ms = 12) {
  try {
    if (window.AndroidHaptics) window.AndroidHaptics.vibrate(ms);
    else if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    // ignore unsupported haptics
  }
}

function clearAllInputs() {
  keysDown.clear();
  for (const k of Object.keys(touchHeld)) touchHeld[k] = false;
  for (const k of Object.keys(queuedPress)) queuedPress[k] = false;
  activeTouchPointers.clear();
  for (const btn of touchButtons) btn.classList.remove('is-active', 'pressed');
}

// ==========================================================================
// Responsive HiDPI Canvas & Touch Visibility
// ==========================================================================
function isTouchEnvironment() {
  if (window.GamesParkLandscape && window.GamesParkLandscape.isTouchDevice()) return true;
  const coarse = typeof window.matchMedia === 'function' && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches);
  const hasTouch = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
  return coarse || hasTouch || window.innerWidth <= 960;
}

function updateTouchVisibility() {
  const show = touchOverride !== null ? touchOverride : isTouchEnvironment();
  touchControlsEl.classList.toggle('is-visible', show);
  document.body.classList.toggle('has-touch-controls', show);
  if (touchOverride !== null) {
    document.body.dataset.touchOverride = show ? 'on' : 'off';
  } else {
    delete document.body.dataset.touchOverride;
  }
  btnTouchToggle.setAttribute('aria-pressed', show ? 'true' : 'false');
}

function resizeCanvas() {
  const host = canvas.parentElement || canvas;
  const gp = window.GamesParkLandscape;
  const size = gp && typeof gp.getStageSize === 'function'
    ? gp.getStageSize(host)
    : (() => {
        const rect = host.getBoundingClientRect();
        return {
          width: host.clientWidth || rect.width || window.innerWidth,
          height: host.clientHeight || rect.height || window.innerHeight,
        };
      })();
  viewW = Math.max(320, Math.round(size.width || window.innerWidth));
  viewH = Math.max(240, Math.round(size.height || window.innerHeight));
  dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  updateTouchVisibility();
}

// ==========================================================================
// Overlays & HUD Sync
// ==========================================================================
function buildSaveSnapshot({ inProgress, markPlayed = true } = {}) {
  const curSector = Math.min(TOTAL_SECTORS, Math.max(1, state.sectorIndex + 1));
  const curScore = Math.max(0, Math.floor(state.score || 0));
  const nextBest = Math.max(saved.bestScore, state.bestScore, curScore);
  const nextStage = Math.max(saved.stage, state.highestStage, curSector);
  const wonNow = state.status === 'victory';
  const nextCleared = Boolean(saved.cleared || state.cleared || wonNow);
  if (wonNow && !runVictoryCounted) {
    runVictoryCounted = true;
    saved.clearedCount = Math.max(1, saved.clearedCount + 1);
  }
  const next = {
    ...saved,
    bestScore: nextBest,
    stage: nextStage,
    currentStage: curSector,
    currentStageLabel: formatSectorLabel(curSector),
    totalStages: TOTAL_SECTORS,
    cleared: nextCleared,
    clearedCount: nextCleared ? Math.max(1, saved.clearedCount) : saved.clearedCount,
    lastScore: curScore,
    lastPlayed: markPlayed ? new Date().toISOString() : saved.lastPlayed,
    inProgress: typeof inProgress === 'boolean' ? inProgress : (state.status === 'playing' || state.status === 'paused'),
  };
  return next;
}

function flushProgress(opts = {}) {
  if (state.status === 'ready') return;
  saved = storage.save(buildSaveSnapshot(opts));
  state.bestScore = saved.bestScore;
  state.highestStage = saved.stage;
  state.cleared = saved.cleared;
  lastFlushAt = performance.now();
  lastFlushedScore = Math.floor(state.score || 0);
  lastFlushedSector = state.sectorIndex + 1;
}

function persistProgress(force = false) {
  if (state.status === 'ready') return;
  const isEnd = state.status === 'victory' || state.status === 'gameover';
  const curScore = Math.floor(state.score || 0);
  const curSector = state.sectorIndex + 1;
  const now = performance.now();
  const important = force || isEnd || curSector !== lastFlushedSector || (state.status === 'victory' && !runVictoryCounted);
  const throttled = curScore !== lastFlushedScore && (now - lastFlushAt >= 1500);
  if (important || throttled) {
    flushProgress({ inProgress: !isEnd });
  }
}

function syncReadyMeta() {
  readyBest.textContent = saved.bestScore.toLocaleString();
  readyStage.textContent = `${saved.currentStage} / ${TOTAL_SECTORS}`;
  readyCleared.textContent = saved.cleared
    ? (saved.clearedCount > 1 ? `Yes (${saved.clearedCount})` : 'Yes')
    : 'No';
  if (readyPlays) readyPlays.textContent = String(saved.plays);

  const canContinue = saved.currentStage > 1;
  if (btnContinue) {
    btnContinue.hidden = !canContinue;
    if (canContinue) {
      btnContinue.textContent = `Continue Sector ${saved.currentStage}`;
    }
  }
  if (btnStart) {
    btnStart.textContent = canContinue ? 'New Run (Sector 1)' : 'Enter The Ruins';
    btnStart.classList.toggle('btn-secondary', canContinue);
    btnStart.classList.toggle('btn-primary', !canContinue);
  }
}

function syncOverlays() {
  overlayReady.hidden = state.status !== 'ready';
  overlayPause.hidden = state.status !== 'paused';
  overlayEnd.hidden = state.status !== 'victory' && state.status !== 'gameover';

  if (state.status === 'ready') {
    syncReadyMeta();
  } else if (state.status === 'paused') {
    pauseSectorLabel.textContent = `Sector ${state.sector.code} · ${state.sector.name}`;
  } else if (state.status === 'victory' || state.status === 'gameover') {
    flushProgress({ inProgress: false });
    const win = state.status === 'victory';
    endBadge.textContent = win ? 'MISSION COMPLETE' : 'SIGNAL LOST';
    endTitle.textContent = win ? 'Reactor Core Liberated' : 'Fallen in the Ruins';
    endCause.textContent = state.endReason || (win ? 'All 3 wasteland sectors cleared.' : 'Retry and master your grapple hook.');
    endScore.textContent = state.score.toLocaleString();
    endBest.textContent = Math.max(saved.bestScore, state.bestScore).toLocaleString();
    endCubes.textContent = `${state.cubesCollected} / ${TOTAL_CUBES}`;
    const canRetrySector = !win && state.sectorIndex > 0;
    if (btnEndRetrySector) {
      btnEndRetrySector.hidden = !canRetrySector;
      if (canRetrySector) {
        btnEndRetrySector.textContent = `Retry Sector ${state.sectorIndex + 1}`;
      }
    }
    if (btnEndRestart) {
      btnEndRestart.textContent = canRetrySector ? 'New Run (Sector 1)' : 'Play Again';
      btnEndRestart.classList.toggle('btn-secondary', canRetrySector);
      btnEndRestart.classList.toggle('btn-primary', !canRetrySector);
    }
  }
}

function syncHud() {
  const p = state.player;
  for (let i = 0; i < hudHpCells.length; i++) {
    hudHpCells[i].classList.toggle('is-full', i < p.hp);
  }
  const enPct = Math.round((p.energy / Math.max(1, p.maxEnergy)) * 100);
  hudEnergyFill.style.width = `${enPct}%`;
  hudCubes.textContent = `◈ ${state.cubesCollected}/${TOTAL_CUBES}`;
  hudSector.textContent = `${state.sector.code} · ${state.sector.name}`;
  hudScore.textContent = String(state.score).padStart(6, '0');

  if (state.combo >= 2 && state.comboTimer > 0) {
    hudCombo.hidden = false;
    hudCombo.textContent = `COMBO ×${state.combo}`;
  } else {
    hudCombo.hidden = true;
  }

  // Boss HUD
  const b = state.sector.boss;
  if (b && b.active && !b.defeated && state.status === 'playing') {
    bossHud.hidden = false;
    bossHpFill.style.width = `${Math.max(0, Math.round((b.hp / b.maxHp) * 100))}%`;
    bossPhaseTag.textContent = b.coreExposed
      ? (touchControlsEl.classList.contains('is-visible') ? 'CORE EXPOSED · TAP HOOK!' : 'CORE EXPOSED · PRESS [E] HOOK!')
      : b.phase === 'stunned'
        ? 'CORE RUPTURED · SLASH NOW!'
        : b.phase === 'telegraph_sweep' || b.phase === 'sweep'
          ? 'ARC SWEEP · GRAPPLE HIGH!'
          : 'DEFLECT PLASMA BOLTS';
  } else {
    bossHud.hidden = true;
  }

  // Sector / Status Banner
  if (state.bannerTimer > 0 && state.bannerText && state.status === 'playing') {
    sectorBanner.hidden = false;
    sectorBanner.textContent = state.bannerText;
  } else {
    sectorBanner.hidden = true;
  }
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'sfx') {
      sound.play(ev.name);
    } else if (ev.type === 'sectorChange' || ev.type === 'victory' || ev.type === 'gameover') {
      persistProgress(true);
      if (ev.type === 'victory' || ev.type === 'gameover') {
        clearAllInputs();
        syncOverlays();
      }
    }
  }
}

// ==========================================================================
// Run Controls
// ==========================================================================
function startRun(sectorIndex = 0) {
  if (state.status === 'playing' || state.status === 'paused') {
    flushProgress({ inProgress: false });
  }
  sound.unlock();
  const targetIdx = Math.max(0, Math.min(TOTAL_SECTORS - 1, Math.floor(Number(sectorIndex) || 0)));
  runVictoryCounted = false;
  state = createGameState({
    sectorIndex: targetIdx,
    bestScore: saved.bestScore,
    highestStage: saved.stage,
    cleared: saved.cleared,
  });
  state.status = 'playing';
  state.bannerText = `SECTOR ${state.sector.code} · ${state.sector.name}`;
  state.bannerTimer = 2.2;
  saved = storage.save({
    ...saved,
    stage: Math.max(saved.stage, targetIdx + 1),
    currentStage: targetIdx + 1,
    currentStageLabel: formatSectorLabel(targetIdx + 1),
    lastScore: 0,
    plays: saved.plays + 1,
    lastPlayed: new Date().toISOString(),
    inProgress: true,
  });
  state.highestStage = saved.stage;
  lastFlushAt = performance.now();
  lastFlushedScore = 0;
  lastFlushedSector = targetIdx + 1;
  clearAllInputs();
  syncOverlays();
  syncHud();
  renderFrame();
}

function restartRun(sectorIndex = 0) {
  startRun(sectorIndex);
}

function goToTitle() {
  if (state.status === 'playing' || state.status === 'paused') {
    flushProgress({ inProgress: true });
  }
  clearAllInputs();
  state = createGameState({
    sectorIndex: Math.max(0, saved.currentStage - 1),
    bestScore: saved.bestScore,
    highestStage: saved.stage,
    cleared: saved.cleared,
  });
  syncOverlays();
  syncHud();
  renderFrame();
}

function togglePause() {
  if (state.status === 'playing') {
    state.status = 'paused';
    clearAllInputs();
    flushProgress({ inProgress: true });
    syncOverlays();
  } else if (state.status === 'paused') {
    state.status = 'playing';
    syncOverlays();
  }
}

function toggleMute() {
  const muted = sound.toggleMute();
  btnMute.setAttribute('aria-pressed', muted ? 'true' : 'false');
  iconSndOn.hidden = muted;
  iconSndOff.hidden = !muted;
}

// ==========================================================================
// Keyboard, Mouse & Multi-Touch Bindings
// ==========================================================================
window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
    e.preventDefault();
  }

  if (code === 'KeyM') {
    toggleMute();
    return;
  }
  if (code === 'Escape') {
    if (state.status === 'playing' || state.status === 'paused') togglePause();
    return;
  }
  if (code === 'KeyR' && state.status !== 'ready') {
    restartRun();
    return;
  }
  if (code === 'Enter' && state.status === 'ready') {
    startRun();
    return;
  }

  if (state.status !== 'playing') return;

  if (!keysDown.has(code)) {
    if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') queuedPress.jump = true;
    if (code === 'KeyJ' || code === 'KeyZ') queuedPress.slash = true;
    if (code === 'KeyE' || code === 'KeyK') queuedPress.hook = true;
    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyL') queuedPress.dash = true;
  }
  keysDown.add(code);
});

window.addEventListener('keyup', (e) => {
  keysDown.delete(e.code);
});

window.addEventListener('blur', () => {
  clearAllInputs();
  if (state.status === 'playing' || state.status === 'paused') {
    flushProgress({ inProgress: true });
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearAllInputs();
    if (state.status === 'playing') {
      state.status = 'paused';
      flushProgress({ inProgress: true });
      syncOverlays();
    } else if (state.status === 'paused') {
      flushProgress({ inProgress: true });
    }
  }
});

storage.attachLifecycleFlush(() => {
  if (state.status === 'playing' || state.status === 'paused') {
    return buildSaveSnapshot({ inProgress: true });
  }
  return null;
});

// Mouse aim + Left-Click Plasma Slash + Right-Click Energy Grapple Hook
canvas.addEventListener('mousemove', (e) => {
  mouseAimClient = { x: e.clientX, y: e.clientY };
  mouseAimAge = 0;
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse') return;
  if (state.status !== 'playing') return;
  sound.unlock();
  mouseAimClient = { x: e.clientX, y: e.clientY };
  mouseAimAge = 0;
  if (e.button === 0) queuedPress.slash = true;
  else if (e.button === 2) queuedPress.hook = true;
});

// Multi-Touch Virtual Controls with setPointerCapture
function releaseTouchPointer(pointerId) {
  const action = activeTouchPointers.get(pointerId);
  if (!action) return;
  activeTouchPointers.delete(pointerId);
  // Check if another pointer is still holding the same action
  let stillHeld = false;
  for (const act of activeTouchPointers.values()) {
    if (act === action) {
      stillHeld = true;
      break;
    }
  }
  touchHeld[action] = stillHeld;
  for (const btn of touchButtons) {
    if (btn.dataset.touch === action) {
      btn.classList.toggle('is-active', stillHeld);
      btn.classList.toggle('pressed', stillHeld);
    }
  }
}

for (const btn of touchButtons) {
  const action = btn.dataset.touch;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    sound.unlock();
    haptic(action === 'hook' || action === 'dash' ? 16 : 12);
    try {
      btn.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic pointer capture failure.
    }
    activeTouchPointers.set(e.pointerId, action);
    touchHeld[action] = true;
    btn.classList.add('is-active', 'pressed');
    if (action === 'jump' || action === 'slash' || action === 'hook' || action === 'dash') {
      queuedPress[action] = true;
    }
  });

  btn.addEventListener('pointerup', (e) => {
    e.preventDefault();
    releaseTouchPointer(e.pointerId);
  });

  btn.addEventListener('pointercancel', (e) => {
    releaseTouchPointer(e.pointerId);
  });

  btn.addEventListener('lostpointercapture', (e) => {
    releaseTouchPointer(e.pointerId);
  });

  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Global iOS Safari first-gesture WebAudio unlock
const unlockAudioOnce = () => { try { sound.unlock(); } catch {} };
window.addEventListener('pointerdown', unlockAudioOnce, { once: true, passive: true });
window.addEventListener('touchstart', unlockAudioOnce, { once: true, passive: true });

// Hide standalone Hub link when inside Hub Play Theatre iframe
if (btnHub) {
  let inIframe = false;
  try { inIframe = window.self !== window.top; } catch { inIframe = true; }
  btnHub.hidden = inIframe;
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
    btnHub.addEventListener(evt, (e) => e.stopPropagation());
  });
}

// Button Event Listeners
btnStart.addEventListener('click', () => startRun(0));
if (btnContinue) {
  btnContinue.addEventListener('click', () => startRun(Math.max(0, saved.currentStage - 1)));
}
btnResume.addEventListener('click', togglePause);
btnRestart.addEventListener('click', () => restartRun(0));
if (btnHudRestart) {
  btnHudRestart.addEventListener('click', () => {
    sound.unlock();
    restartRun(state.status === 'ready' ? Math.max(0, saved.currentStage - 1) : state.sectorIndex);
  });
}
if (btnPauseTitle) btnPauseTitle.addEventListener('click', goToTitle);
if (btnEndRetrySector) {
  btnEndRetrySector.addEventListener('click', () => startRun(state.sectorIndex));
}
btnEndRestart.addEventListener('click', () => restartRun(0));
if (btnEndTitle) btnEndTitle.addEventListener('click', goToTitle);
btnPause.addEventListener('click', togglePause);
btnMute.addEventListener('click', toggleMute);
btnTouchToggle.addEventListener('click', () => {
  const currentlyVisible = touchControlsEl.classList.contains('is-visible');
  touchOverride = !currentlyVisible;
  updateTouchVisibility();
});

// Isolate developer watermark pointer/touch events so tapping opens portfolio without slash/hook
const devWatermark = document.querySelector('.dev-watermark');
if (devWatermark) {
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
    devWatermark.addEventListener(evt, (e) => {
      e.stopPropagation();
    });
  });
}

// ==========================================================================
// Input Assembly & Main Fixed-Timestep Loop
// ==========================================================================
function readMergedInput() {
  const left = keysDown.has('KeyA') || keysDown.has('ArrowLeft') || touchHeld.left;
  const right = keysDown.has('KeyD') || keysDown.has('ArrowRight') || touchHeld.right;
  const up = keysDown.has('KeyW') || keysDown.has('ArrowUp');
  const down = keysDown.has('KeyS') || keysDown.has('ArrowDown') || touchHeld.down;
  const jumpHeld = keysDown.has('Space') || keysDown.has('KeyW') || keysDown.has('ArrowUp') || touchHeld.jump;

  let aimWorld = null;
  if (mouseAimClient && mouseAimAge < 2.2) {
    aimWorld = screenToWorld(state, canvas, mouseAimClient.x, mouseAimClient.y);
  }

  const inp = {
    left,
    right,
    up,
    down,
    jumpHeld,
    jumpPressed: queuedPress.jump,
    slashPressed: queuedPress.slash,
    hookPressed: queuedPress.hook,
    dashPressed: queuedPress.dash,
    aimWorld,
  };

  queuedPress.jump = false;
  queuedPress.slash = false;
  queuedPress.hook = false;
  queuedPress.dash = false;
  return inp;
}

function renderFrame() {
  renderGame(ctx, state, viewW, viewH);
}

let lastTime = 0;
let accumulator = 0;

function tick(now) {
  if (!lastTime) lastTime = now;
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  mouseAimAge += dt;

  if (state.status === 'playing') {
    accumulator += dt;
    while (accumulator >= FIXED_DT) {
      const inp = readMergedInput();
      const events = stepSimulation(state, inp, FIXED_DT);
      if (events.length) handleEvents(events);
      accumulator -= FIXED_DT;
      if (state.status !== 'playing') {
        accumulator = 0;
        break;
      }
    }
    persistProgress(false);
    syncHud();
  } else if (state.status === 'ready') {
    stepAmbientOnly(state, dt);
  }

  renderFrame();
  window.requestAnimationFrame(tick);
}

// ==========================================================================
// Game-Anything v1 API (window.__GA__) & Ready Signal
// ==========================================================================
function buildPublicState() {
  const p = state.player;
  const b = state.sector.boss;
  return {
    status: state.status,
    mode: state.status,
    score: state.score,
    bestScore: Math.max(saved.bestScore, state.bestScore),
    sector: state.sectorIndex + 1,
    sectorIndex: state.sectorIndex,
    currentStage: state.status === 'ready' ? saved.currentStage : (state.sectorIndex + 1),
    currentStageLabel: state.status === 'ready' ? saved.currentStageLabel : formatSectorLabel(state.sectorIndex + 1),
    sectorName: state.sector.name,
    sectorCount: SECTOR_META.length,
    plays: saved.plays,
    clearedCount: saved.clearedCount,
    hp: p.hp,
    maxHp: p.maxHp,
    energy: Math.round(p.energy),
    cubes: state.cubesCollected,
    totalCubes: TOTAL_CUBES,
    combo: state.combo,
    cleared: Boolean(saved.cleared || state.cleared),
    progress: computeProgress(state),
    player: {
      x: Math.round(p.x),
      y: Math.round(p.y),
      vx: Math.round(p.vx),
      vy: Math.round(p.vy),
      facing: p.facing,
      onGround: p.onGround,
      wallSlide: p.wallSlide,
      grappling: p.hook.active,
      dashing: p.dashTimer > 0,
      slashing: p.slashTimer > 0,
    },
    boss: b
      ? { active: b.active, defeated: b.defeated, hp: b.hp, maxHp: b.maxHp, phase: b.phase, coreExposed: b.coreExposed }
      : null,
  };
}

function buildStepInput(action) {
  if (action && typeof action === 'object' && !action.id) {
    return {
      left: Boolean(action.left),
      right: Boolean(action.right),
      up: Boolean(action.up),
      down: Boolean(action.down),
      jumpHeld: Boolean(action.jump || action.jumpHeld),
      jumpPressed: Boolean(action.jump || action.jumpPressed),
      slashPressed: Boolean(action.slash || action.slashPressed),
      hookPressed: Boolean(action.hook || action.hookPressed),
      dashPressed: Boolean(action.dash || action.dashPressed),
      aimWorld: null,
    };
  }
  const id = typeof action === 'string' ? action : action?.id || 'wait';
  return {
    left: id === 'left' || id === 'run-left',
    right: id === 'right' || id === 'run-right' || id === 'jump-right',
    up: id === 'up',
    down: id === 'down',
    jumpHeld: id === 'jump' || id === 'jump-right',
    jumpPressed: id === 'jump' || id === 'jump-right',
    slashPressed: id === 'slash' || id === 'attack',
    hookPressed: id === 'hook' || id === 'grapple',
    dashPressed: id === 'dash',
    aimWorld: null,
  };
}

window.__GA__ = {
  version: 1,
  getState: buildPublicState,
  state: buildPublicState,
  status: () => state.status,
  start(opts) {
    let idx = 0;
    if (typeof opts === 'number') idx = opts;
    else if (opts && typeof opts.sectorIndex === 'number') idx = opts.sectorIndex;
    else if (opts && typeof opts.sector === 'number') idx = opts.sector - 1;
    startRun(idx);
    return buildPublicState();
  },
  reset(opts) {
    let idx = 0;
    if (typeof opts === 'number') idx = opts;
    else if (opts && typeof opts.sectorIndex === 'number') idx = opts.sectorIndex;
    else if (opts && typeof opts.sector === 'number') idx = opts.sector - 1;
    restartRun(idx);
    return buildPublicState();
  },
  step(action) {
    if (state.status === 'ready') startRun();
    if (state.status !== 'playing') return buildPublicState();
    const baseInp = buildStepInput(action);
    const frames = typeof action === 'number' ? Math.max(1, Math.round(action)) : 15;
    for (let i = 0; i < frames; i++) {
      const frameInp = i === 0
        ? baseInp
        : { ...baseInp, jumpPressed: false, slashPressed: false, hookPressed: false, dashPressed: false };
      const events = stepSimulation(state, frameInp, FIXED_DT);
      if (events.length) handleEvents(events);
      if (state.status !== 'playing') break;
    }
    persistProgress();
    syncHud();
    renderFrame();
    return buildPublicState();
  },
  progress: () => computeProgress(state),
  snapshot: buildPublicState,
  phase: () => state.sector.name,
  legalActions: () =>
    state.status === 'playing'
      ? [
          { id: 'run-right', type: 'move', label: 'Run right' },
          { id: 'jump-right', type: 'jump', label: 'Jump right' },
          { id: 'hook', type: 'grapple', label: 'Energy grapple hook' },
          { id: 'slash', type: 'attack', label: 'Plasma blade slash' },
          { id: 'dash', type: 'dash', label: 'Air dash' },
          { id: 'run-left', type: 'move', label: 'Run left' },
          { id: 'wait', type: 'wait', label: 'Idle tick' },
        ]
      : [],
};
window.__GA_READY__ = true;

// ==========================================================================
// Init
// ==========================================================================
window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 60));
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(resizeCanvas);
}
let graphicsBound = false;
function bindGraphicsQuality(reflow) {
  if (graphicsBound) return;
  if (window.GamesParkGraphics && typeof window.GamesParkGraphics.onChange === 'function') {
    graphicsBound = true;
    window.GamesParkGraphics.onChange(() => resizeCanvas());
    if (reflow) resizeCanvas();
  }
}
bindGraphicsQuality(false);
if (!graphicsBound) {
  window.addEventListener('DOMContentLoaded', () => bindGraphicsQuality(true), { once: true });
  window.addEventListener('load', () => bindGraphicsQuality(true), { once: true });
}
resizeCanvas();
syncOverlays();
syncHud();
renderFrame();
storage.hydrate((recovered) => {
  saved = recovered;
  if (state.status === 'ready') {
    state = createGameState({
      sectorIndex: Math.max(0, saved.currentStage - 1),
      bestScore: saved.bestScore,
      highestStage: saved.stage,
      cleared: saved.cleared,
    });
    syncOverlays();
    syncHud();
    renderFrame();
  }
});
window.requestAnimationFrame(tick);
