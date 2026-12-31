// NyxQuest: Wings of Sun — Main Loop, Pointer Telekinesis, Save & window.__GA__ Contract

import {
  FIXED_DT,
  TEMPLES,
  createGameState,
  stepSimulation,
  tryGrabMarble,
  moveDraggedMarble,
  releaseDraggedMarble,
  castSolarFireball,
} from './engine.js';
import { SolarRenderer } from './renderer.js';
import { SolarAudio } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const GAME_ID = 'nyxquest-wings';
const SAVE_KEY = 'gamespark_nyxquest_wings_save_v1';
const TOTAL_STAGES = TEMPLES.length;
const STAGE_UNIT = 'Temple';
const DEFAULT_START_LABEL = 'Spread Your Wings';
const DEFAULT_END_LABEL = 'Fly Again';
const MID_STAGE_FLUSH_INTERVAL = 1.5;

const canvas = document.getElementById('game-canvas');
const hudHpText = document.getElementById('hud-hp-text');
const hudFlaps = document.getElementById('hud-flaps');
const hudStage = document.getElementById('hud-stage');
const hudRelics = document.getElementById('hud-relics');
const hudScore = document.getElementById('hud-score');
const stageBanner = document.getElementById('stage-banner');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');

const readyBest = document.getElementById('ready-best');
const readyStage = document.getElementById('ready-stage');
const readyCleared = document.getElementById('ready-cleared');
const readyPlays = document.getElementById('ready-plays');
const pauseStageLabel = document.getElementById('pause-stage-label');
const endBadge = document.getElementById('end-badge');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endRelics = document.getElementById('end-relics');

const btnHub = document.getElementById('btn-hub');
const btnStart = document.getElementById('btn-start');
const btnNewGame = document.getElementById('btn-new-game');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnMute = document.getElementById('btn-mute');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');
const btnResume = document.getElementById('btn-resume');
const btnRestartStage = document.getElementById('btn-restart-stage');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndNew = document.getElementById('btn-end-new');
const touchControls = document.getElementById('touch-controls');

const renderer = new SolarRenderer(canvas);
const audio = new SolarAudio();

function toTitleCase(name) {
  const minor = new Set(['of', 'in', 'the', 'and']);
  return String(name || '')
    .toLowerCase()
    .split(/\s+/)
    .map((word, idx) => (idx > 0 && minor.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
}

function clampStage(n) {
  const num = Math.floor(Number(n));
  if (!Number.isFinite(num)) return 1;
  return Math.max(1, Math.min(TOTAL_STAGES, num));
}

function formatStageLabel(stageNum) {
  const tm = TEMPLES[clampStage(stageNum) - 1] || TEMPLES[0];
  return `${STAGE_UNIT} ${tm.id} · ${toTitleCase(tm.name)}`;
}

const DEFAULT_SAVE = {
  bestScore: 0,
  stage: 1,
  currentStage: 1,
  currentStageLabel: formatStageLabel(1),
  totalStages: TOTAL_STAGES,
  cleared: false,
  clearedCount: 0,
  lastScore: 0,
  plays: 0,
  lastPlayed: null,
  inProgress: false,
};

function normalizeSave(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};

  const bestScore = Math.max(0, Math.floor(Number(src.bestScore) || 0));
  const lastScore = Math.max(0, Math.floor(Number(src.lastScore) || 0));
  const plays = Math.max(0, Math.floor(Number(src.plays) || 0));

  let rawClearedCount = 0;
  if (src.clearedCount !== undefined && src.clearedCount !== null && Number.isFinite(Number(src.clearedCount))) {
    rawClearedCount = Math.floor(Number(src.clearedCount));
  }
  if (typeof src.cleared === 'number' && Number.isFinite(src.cleared)) {
    rawClearedCount = Math.max(rawClearedCount, Math.floor(src.cleared));
  } else if (Array.isArray(src.cleared)) {
    rawClearedCount = Math.max(rawClearedCount, src.cleared.length);
  } else if (src.cleared === true) {
    rawClearedCount = Math.max(rawClearedCount, TOTAL_STAGES);
  }
  const clearedCount = Math.max(0, Math.min(TOTAL_STAGES, rawClearedCount));
  const cleared = clearedCount >= TOTAL_STAGES;

  const rawStage = Math.floor(Number(src.stage));
  let stage = Number.isFinite(rawStage) ? Math.max(1, Math.min(TOTAL_STAGES, rawStage)) : 1;
  if (cleared) {
    stage = TOTAL_STAGES;
  } else if (clearedCount > 0) {
    stage = Math.min(TOTAL_STAGES, Math.max(stage, clearedCount + 1));
  }

  const hasExplicitCurrent =
    src.currentStage !== undefined && src.currentStage !== null && Number.isFinite(Number(src.currentStage));
  let currentStage;
  if (hasExplicitCurrent) {
    currentStage = clampStage(src.currentStage);
  } else if (cleared) {
    currentStage = 1;
  } else if (clearedCount > 0) {
    currentStage = Math.min(TOTAL_STAGES, Math.max(stage, clearedCount + 1));
  } else {
    currentStage = stage;
  }

  stage = Math.max(stage, currentStage);

  const inProgress = Boolean(src.inProgress);
  const lastPlayed =
    typeof src.lastPlayed === 'string' && src.lastPlayed.trim()
      ? src.lastPlayed
      : typeof src.lastPlayed === 'number' && Number.isFinite(src.lastPlayed) && src.lastPlayed > 0
        ? new Date(src.lastPlayed).toISOString()
        : null;

  return {
    bestScore: Math.max(bestScore, lastScore),
    stage,
    currentStage,
    currentStageLabel: formatStageLabel(currentStage),
    totalStages: TOTAL_STAGES,
    cleared,
    clearedCount,
    lastScore,
    plays,
    lastPlayed,
    inProgress,
  };
}

const storage = createGameStorage({
  gameId: GAME_ID,
  key: SAVE_KEY,
  defaults: DEFAULT_SAVE,
  normalize: normalizeSave,
});

let saveData = storage.load();

function canResumeRun() {
  return saveData.currentStage > 1 || saveData.inProgress;
}

function getResumeStageIndex() {
  return clampStage(saveData.currentStage) - 1;
}

let S = createGameState(canResumeRun() ? getResumeStageIndex() : 0);
let uiPhase = 'ready';
let accumulator = 0;
let lastTime = 0;
let bannerTimer = 0;
let manualTouchOverride = null;
let dragPointerId = null;
let flushCooldown = 0;
let lastFlushedScore = 0;
let lastFlushedStage = clampStage(S.temple.id);
let endRetryStageIndex = 0;

const keys = { left: false, right: false, down: false, flap: false, fire: false, zeus: false };
const touches = { left: false, right: false, down: false, flap: false, fire: false, zeus: false };
const pointerMap = new Map();

function currentStageNum() {
  return clampStage(S.temple ? S.temple.id : (S.templeIndex || 0) + 1);
}

function haptic(ms = 12) {
  try {
    if (window.AndroidHaptics) window.AndroidHaptics.vibrate(ms);
    else if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    // ignore
  }
}

function clearInputs() {
  for (const k of Object.keys(keys)) keys[k] = false;
  for (const k of Object.keys(touches)) touches[k] = false;
  pointerMap.clear();
  if (dragPointerId !== null) {
    dragPointerId = null;
    releaseDraggedMarble(S);
  }
  touchControls.querySelectorAll('[data-touch]').forEach((btn) => {
    btn.classList.remove('is-active', 'pressed');
  });
}

function commitSave(patch = {}) {
  saveData = storage.save({
    ...saveData,
    ...patch,
    totalStages: TOTAL_STAGES,
    lastPlayed: patch.lastPlayed !== undefined ? patch.lastPlayed : new Date().toISOString(),
  });
  lastFlushedScore = S.score;
  lastFlushedStage = currentStageNum();
  flushCooldown = 0;
  return saveData;
}

function buildFlushSnapshot() {
  if (uiPhase === 'playing' || uiPhase === 'paused') {
    const stNum = currentStageNum();
    const clearedAllOnClear = S.status === 'stage_clear' && stNum >= TOTAL_STAGES;
    const isVictory = S.status === 'victory' || clearedAllOnClear;
    const liveStage = isVictory
      ? TOTAL_STAGES
      : S.status === 'stage_clear'
        ? Math.min(TOTAL_STAGES, stNum + 1)
        : stNum;
    const nextClearedCount = isVictory
      ? TOTAL_STAGES
      : S.status === 'stage_clear'
        ? Math.max(saveData.clearedCount, stNum)
        : saveData.clearedCount;
    const nextCurrentStage = isVictory ? 1 : liveStage;
    return {
      ...saveData,
      bestScore: Math.max(saveData.bestScore, S.score),
      lastScore: S.score,
      stage: Math.max(saveData.stage, liveStage),
      currentStage: nextCurrentStage,
      currentStageLabel: formatStageLabel(nextCurrentStage),
      totalStages: TOTAL_STAGES,
      clearedCount: nextClearedCount,
      cleared: nextClearedCount >= TOTAL_STAGES,
      inProgress: isVictory || S.status === 'gameover' ? false : true,
      lastPlayed: new Date().toISOString(),
    };
  }
  if (saveData.plays > 0 || saveData.bestScore > 0 || saveData.currentStage > 1 || saveData.clearedCount > 0 || saveData.inProgress) {
    return { ...saveData };
  }
  return null;
}

function flushProgress() {
  const snap = buildFlushSnapshot();
  if (!snap) return null;
  return commitSave(snap);
}

function tickMidStageFlush(dt) {
  if (uiPhase !== 'playing' || S.status !== 'playing') return;
  flushCooldown += dt;
  if (flushCooldown >= MID_STAGE_FLUSH_INTERVAL) {
    flushCooldown = 0;
    const stNum = currentStageNum();
    if (S.score !== lastFlushedScore || stNum !== lastFlushedStage || !saveData.inProgress) {
      flushProgress();
    }
  }
}

function isTouchViewport() {
  if (window.GamesParkLandscape && window.GamesParkLandscape.isTouchDevice()) return true;
  const coarse = typeof window.matchMedia === 'function' && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches);
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || coarse || window.innerWidth <= 960;
}

function setTouchVisible(visible) {
  const show = !!visible;
  touchControls.classList.toggle('is-visible', show);
  if (manualTouchOverride !== null) {
    document.body.dataset.touchOverride = show ? 'on' : 'off';
  } else {
    delete document.body.dataset.touchOverride;
  }
  btnTouchToggle.setAttribute('aria-pressed', String(show));
}

function showBanner(msg) {
  stageBanner.textContent = msg;
  stageBanner.hidden = false;
  bannerTimer = 2.4;
}

function renderReadyStats() {
  const curStage = clampStage(saveData.currentStage);
  const resumeReady = canResumeRun();
  readyBest.textContent = saveData.bestScore.toLocaleString();
  if (readyStage) readyStage.textContent = `${STAGE_UNIT} ${curStage}/${TOTAL_STAGES}`;
  readyCleared.textContent = `${saveData.clearedCount} / ${TOTAL_STAGES}`;
  if (readyPlays) readyPlays.textContent = saveData.plays.toLocaleString();
  if (resumeReady) {
    btnStart.textContent = `Continue ${formatStageLabel(curStage)}`;
    if (btnNewGame) btnNewGame.hidden = false;
  } else {
    btnStart.textContent = DEFAULT_START_LABEL;
    if (btnNewGame) btnNewGame.hidden = true;
  }
}

function setUiPhase(phase) {
  const prevPhase = uiPhase;
  uiPhase = phase;
  overlayReady.hidden = phase !== 'ready';
  overlayPause.hidden = phase !== 'paused';
  overlayEnd.hidden = phase !== 'ended';
  if (phase === 'ready') {
    renderReadyStats();
  }
  if (phase === 'paused') {
    clearInputs();
    pauseStageLabel.textContent = formatStageLabel(currentStageNum());
    if (prevPhase === 'playing') {
      flushProgress();
    }
  }
}

function syncHud() {
  const p = S.player;
  hudHpText.textContent = `${p.hp}/${p.maxHp}`;
  hudStage.textContent = `${S.temple.id}/${TOTAL_STAGES} · ${S.temple.name}`;
  hudRelics.textContent = `☀ ${S.relicsCount}`;
  hudScore.textContent = String(S.score).padStart(6, '0');
  const feathers = hudFlaps.querySelectorAll('.feather');
  feathers.forEach((el, idx) => el.classList.toggle('is-lit', idx < p.flaps));
}

function recordStageClear(clearedStageNum) {
  const clearedStage = clampStage(clearedStageNum);
  const nextClearedCount = Math.max(saveData.clearedCount, clearedStage);
  const allCleared = clearedStage >= TOTAL_STAGES || nextClearedCount >= TOTAL_STAGES;
  const nextCurrentStage = clearedStage >= TOTAL_STAGES ? 1 : Math.min(TOTAL_STAGES, clearedStage + 1);
  const highestStage = clearedStage >= TOTAL_STAGES ? TOTAL_STAGES : Math.max(saveData.stage, clearedStage + 1);
  commitSave({
    bestScore: Math.max(saveData.bestScore, S.score),
    lastScore: S.score,
    stage: highestStage,
    currentStage: nextCurrentStage,
    currentStageLabel: formatStageLabel(nextCurrentStage),
    clearedCount: nextClearedCount,
    cleared: allCleared,
    inProgress: clearedStage < TOTAL_STAGES,
  });
}

function openEndModal(victory) {
  clearInputs();
  const stNum = currentStageNum();
  const nextClearedCount = victory ? TOTAL_STAGES : saveData.clearedCount;
  const nextCurrentStage = victory ? 1 : stNum;
  commitSave({
    bestScore: Math.max(saveData.bestScore, S.score),
    lastScore: S.score,
    stage: victory ? TOTAL_STAGES : Math.max(saveData.stage, stNum),
    currentStage: nextCurrentStage,
    currentStageLabel: formatStageLabel(nextCurrentStage),
    clearedCount: nextClearedCount,
    cleared: nextClearedCount >= TOTAL_STAGES,
    inProgress: false,
  });

  endBadge.textContent = victory ? 'OLYMPUS BLESSED' : 'SCORCHED WINGS';
  endTitle.textContent = victory ? 'Altar of Zeus Reached!' : 'Fallen Over the Dunes';
  endCause.textContent = victory
    ? `Soared across all ${TOTAL_STAGES} Greek temples, gathering ${S.relicsCount} solar relics and banishing ${S.harpiesSlain} harpies.`
    : `Stopped at Temple ${S.temple.id} (${toTitleCase(S.temple.name)}) with ${S.relicsCount} relics gathered.`;
  endScore.textContent = S.score.toLocaleString();
  endBest.textContent = saveData.bestScore.toLocaleString();
  endRelics.textContent = String(S.relicsCount);

  if (!victory && stNum > 1) {
    endRetryStageIndex = stNum - 1;
    btnEndRestart.textContent = `Retry ${STAGE_UNIT} ${stNum}`;
    if (btnEndNew) btnEndNew.hidden = false;
  } else {
    endRetryStageIndex = 0;
    btnEndRestart.textContent = DEFAULT_END_LABEL;
    if (btnEndNew) btnEndNew.hidden = true;
  }

  setUiPhase('ended');
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'flap') audio.playFlap(ev.count);
    else if (ev.type === 'thermal') audio.playThermal();
    else if (ev.type === 'telekinesis') audio.playTelekinesis();
    else if (ev.type === 'fireball') audio.playFireball();
    else if (ev.type === 'harpy_down') audio.playHarpyDown();
    else if (ev.type === 'relic') audio.playRelic();
    else if (ev.type === 'hurt') audio.playHurt();
    else if (ev.type === 'stage_clear') {
      audio.playStageClear();
      recordStageClear(ev.stage);
      showBanner(`TEMPLE ${ev.stage} CLEARED!`);
    } else if (ev.type === 'temple_enter') {
      const stNum = currentStageNum();
      commitSave({
        bestScore: Math.max(saveData.bestScore, S.score),
        lastScore: S.score,
        stage: Math.max(saveData.stage, stNum),
        currentStage: stNum,
        currentStageLabel: formatStageLabel(stNum),
        inProgress: true,
      });
      showBanner(`TEMPLE ${S.temple.id} · ${S.temple.name}`);
    } else if (ev.type === 'victory') openEndModal(true);
    else if (ev.type === 'gameover') openEndModal(false);
  }
}

function launchStage(stageIndex) {
  audio.ensure();
  clearInputs();
  const targetIdx = Math.max(0, Math.min(TOTAL_STAGES - 1, Math.floor(Number(stageIndex) || 0)));
  const targetStage = targetIdx + 1;
  S = createGameState(targetIdx);
  accumulator = 0;
  commitSave({
    stage: Math.max(saveData.stage, targetStage),
    currentStage: targetStage,
    currentStageLabel: formatStageLabel(targetStage),
    plays: saveData.plays + 1,
    inProgress: true,
  });
  setUiPhase('playing');
  syncHud();
  showBanner(`TEMPLE ${S.temple.id} · ${S.temple.name}`);
}

function startRun(explicitStageIndex) {
  if (typeof explicitStageIndex === 'number' && Number.isFinite(explicitStageIndex)) {
    launchStage(explicitStageIndex);
    return;
  }
  launchStage(canResumeRun() ? getResumeStageIndex() : 0);
}

function startNewGame() {
  launchStage(0);
}

function resetRun() {
  launchStage(0);
}

function readInput() {
  return {
    left: keys.left || touches.left,
    right: keys.right || touches.right,
    down: keys.down || touches.down,
    flap: keys.flap || touches.flap,
    fire: keys.fire || touches.fire,
    zeus: keys.zeus || touches.zeus,
  };
}

// Direct Canvas Zeus Telekinesis (Click/Tap-Drag marble blocks or tap sky to hurl Solar Fireball!)
canvas.addEventListener('pointerdown', (e) => {
  if (uiPhase !== 'playing') return;
  e.preventDefault();
  audio.ensure();
  const pt = renderer.screenToWorld(e.clientX, e.clientY);
  const grabPad = e.pointerType === 'touch' ? 48 : 28;
  if (tryGrabMarble(S, pt.x, pt.y, grabPad)) {
    dragPointerId = e.pointerId;
    haptic(16);
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    audio.playTelekinesis();
  } else {
    const evs = [];
    castSolarFireball(S, pt.x, pt.y, evs);
    handleEvents(evs);
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (dragPointerId !== e.pointerId) return;
  e.preventDefault();
  const pt = renderer.screenToWorld(e.clientX, e.clientY);
  moveDraggedMarble(S, pt.x, pt.y);
});

const stopDrag = (e) => {
  if (dragPointerId === e.pointerId) {
    dragPointerId = null;
    releaseDraggedMarble(S);
  }
};
canvas.addEventListener('pointerup', stopDrag);
canvas.addEventListener('pointercancel', stopDrag);
canvas.addEventListener('lostpointercapture', stopDrag);
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// Keyboard
window.addEventListener('keydown', (e) => {
  const c = e.code;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(c)) e.preventDefault();
  if (c === 'Escape') {
    if (uiPhase === 'playing') setUiPhase('paused');
    else if (uiPhase === 'paused') setUiPhase('playing');
    return;
  }
  if (c === 'KeyM') { toggleMute(); return; }
  if (c === 'KeyR' && uiPhase !== 'ready') { resetRun(); return; }
  if (c === 'Enter' && uiPhase === 'ready') { startRun(); return; }
  if (c === 'ArrowLeft' || c === 'KeyA') keys.left = true;
  if (c === 'ArrowRight' || c === 'KeyD') keys.right = true;
  if (c === 'ArrowDown' || c === 'KeyS') keys.down = true;
  if (c === 'ArrowUp' || c === 'KeyW' || c === 'Space') keys.flap = true;
  if (c === 'KeyJ' || c === 'KeyK') keys.fire = true;
  if (c === 'KeyE' || c === 'ShiftLeft' || c === 'ShiftRight') keys.zeus = true;
});

window.addEventListener('keyup', (e) => {
  const c = e.code;
  if (c === 'ArrowLeft' || c === 'KeyA') keys.left = false;
  if (c === 'ArrowRight' || c === 'KeyD') keys.right = false;
  if (c === 'ArrowDown' || c === 'KeyS') keys.down = false;
  if (c === 'ArrowUp' || c === 'KeyW' || c === 'Space') keys.flap = false;
  if (c === 'KeyJ' || c === 'KeyK') keys.fire = false;
  if (c === 'KeyE' || c === 'ShiftLeft' || c === 'ShiftRight') keys.zeus = false;
});

window.addEventListener('blur', clearInputs);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInputs();
    if (uiPhase === 'playing') {
      setUiPhase('paused');
    } else if (uiPhase === 'paused') {
      flushProgress();
    }
  }
});

touchControls.querySelectorAll('[data-touch]').forEach((btn) => {
  const act = btn.dataset.touch;
  const rel = (e) => {
    if (pointerMap.get(e.pointerId) === act) pointerMap.delete(e.pointerId);
    touches[act] = Array.from(pointerMap.values()).includes(act);
    btn.classList.toggle('is-active', touches[act]);
    btn.classList.toggle('pressed', touches[act]);
  };
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    audio.ensure();
    haptic(12);
    try { btn.setPointerCapture(e.pointerId); } catch {}
    pointerMap.set(e.pointerId, act);
    touches[act] = true;
    btn.classList.add('is-active', 'pressed');
  });
  btn.addEventListener('pointerup', rel);
  btn.addEventListener('pointercancel', rel);
  btn.addEventListener('lostpointercapture', rel);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
});

// Global iOS Safari first-gesture WebAudio unlock
const unlockAudioOnce = () => { audio.ensure(); };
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
  const next = !audio.muted;
  audio.setMuted(next);
  iconSndOn.hidden = next;
  iconSndOff.hidden = !next;
  btnMute.setAttribute('aria-pressed', String(next));
}

btnStart.addEventListener('click', () => startRun());
if (btnNewGame) btnNewGame.addEventListener('click', startNewGame);
btnResume.addEventListener('click', () => setUiPhase('playing'));
btnRestartStage.addEventListener('click', resetRun);
btnEndRestart.addEventListener('click', () => launchStage(endRetryStageIndex));
if (btnEndNew) btnEndNew.addEventListener('click', startNewGame);
btnPause.addEventListener('click', () => {
  if (uiPhase === 'playing') setUiPhase('paused');
  else if (uiPhase === 'paused') setUiPhase('playing');
});
btnMute.addEventListener('click', toggleMute);
if (btnRestart) {
  btnRestart.addEventListener('click', () => {
    audio.ensure();
    launchStage(uiPhase === 'ready' ? (canResumeRun() ? getResumeStageIndex() : 0) : S.templeIndex);
  });
}
btnTouchToggle.addEventListener('click', () => {
  const next = !touchControls.classList.contains('is-visible');
  manualTouchOverride = next;
  setTouchVisible(next);
});

const devWatermark = document.querySelector('.dev-watermark');
if (devWatermark) {
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evtName) => {
    devWatermark.addEventListener(evtName, (e) => {
      e.stopPropagation();
    });
  });
}

function handleResize() {
  renderer.resize();
  if (manualTouchOverride === null) setTouchVisible(isTouchViewport());
}
window.addEventListener('resize', handleResize);
window.addEventListener('orientationchange', () => setTimeout(handleResize, 60));
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(handleResize);
}

storage.attachLifecycleFlush(buildFlushSnapshot);

function getEffectiveStatus() {
  if (uiPhase === 'ready') return 'ready';
  if (uiPhase === 'paused') return 'paused';
  if (uiPhase === 'ended') return S.status === 'victory' ? 'victory' : 'gameover';
  return S.status;
}

function getState() {
  return {
    phase: uiPhase,
    status: getEffectiveStatus(),
    stage: S.temple.id,
    stageName: S.temple.name,
    currentStage: saveData.currentStage,
    totalStages: TOTAL_STAGES,
    cleared: saveData.cleared,
    clearedCount: saveData.clearedCount,
    plays: saveData.plays,
    inProgress: saveData.inProgress,
    score: S.score,
    bestScore: Math.max(saveData.bestScore, S.score),
    hp: S.player.hp,
    flaps: S.player.flaps,
    relics: S.relicsCount,
    x: Math.round(S.player.x),
    y: Math.round(S.player.y),
  };
}

window.__GA__ = {
  version: 1,
  getState,
  state: getState,
  start(stageIndex) { startRun(stageIndex); return getState(); },
  reset() { resetRun(); return getState(); },
  status: getEffectiveStatus,
  step(inp = {}) {
    if (uiPhase === 'ready') startRun();
    const evs = stepSimulation(S, inp, FIXED_DT);
    if (evs.length) handleEvents(evs);
    tickMidStageFlush(FIXED_DT);
    syncHud();
    renderer.render(S);
    return getState();
  },
};

function loop(now) {
  if (!lastTime) lastTime = now;
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) stageBanner.hidden = true;
  }

  if (uiPhase === 'playing') {
    accumulator += dt;
    const inp = readInput();
    while (accumulator >= FIXED_DT) {
      const evs = stepSimulation(S, inp, FIXED_DT);
      if (evs.length) handleEvents(evs);
      accumulator -= FIXED_DT;
    }
    tickMidStageFlush(dt);
    syncHud();
  } else {
    S.elapsed += dt;
  }

  renderer.render(S);
  requestAnimationFrame(loop);
}

handleResize();
setUiPhase('ready');
syncHud();
renderer.render(S);
if (saveData.plays > 0 || saveData.bestScore > 0 || saveData.currentStage > 1 || saveData.clearedCount > 0) {
  storage.notifyHub(saveData);
}
window.__GA_READY__ = true;
requestAnimationFrame(loop);

storage.hydrate((recovered) => {
  saveData = recovered;
  if (uiPhase === 'ready') {
    const targetIdx = canResumeRun() ? getResumeStageIndex() : 0;
    if (S.templeIndex !== targetIdx) {
      S = createGameState(targetIdx);
      syncHud();
      renderer.render(S);
    }
    renderReadyStats();
  }
});
