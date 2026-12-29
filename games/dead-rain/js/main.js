// Dead Rain 2: Storm Outbreak — Main Entrypoint, Input, Save & window.__GA__ Contract

import { FIXED_DT, STAGES, createGameState, stepSimulation } from './engine.js';
import { StormRenderer } from './renderer.js';
import { StormAudio } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const GAME_ID = 'dead-rain';
const SAVE_KEY = 'gamespark_dead_rain_save_v1';
const TOTAL_STAGES = STAGES.length;
const STAGE_UNIT = 'Zone';
const DEFAULT_START_LABEL = 'Enter The Storm';
const DEFAULT_END_LABEL = 'Play Again';
const MID_STAGE_FLUSH_INTERVAL = 1.5;

const canvas = document.getElementById('game-canvas');
const hudHpFill = document.getElementById('hud-hp-fill');
const hudHpText = document.getElementById('hud-hp-text');
const hudAmmoFill = document.getElementById('hud-ammo-fill');
const hudAmmoText = document.getElementById('hud-ammo-text');
const hudStars = document.getElementById('hud-stars');
const hudStage = document.getElementById('hud-stage');
const hudCombo = document.getElementById('hud-combo');
const hudScore = document.getElementById('hud-score');
const hudCoins = document.getElementById('hud-coins');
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
const endStars = document.getElementById('end-stars');

const btnStart = document.getElementById('btn-start');
const btnNewGame = document.getElementById('btn-new-game');
const btnHub = document.getElementById('btn-hub');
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

const renderer = new StormRenderer(canvas);
const audio = new StormAudio();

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
  const st = STAGES[clampStage(stageNum) - 1] || STAGES[0];
  return `${STAGE_UNIT} ${st.id} · ${toTitleCase(st.name)}`;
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
let uiPhase = 'ready'; // 'ready' | 'playing' | 'paused' | 'ended'
let accumulator = 0;
let lastTime = 0;
let bannerTimer = 0;
let manualTouchOverride = null;
let flushCooldown = 0;
let lastFlushedScore = 0;
let lastFlushedStage = clampStage(S.stage.id);
let endRetryStageIndex = 0;

const keys = { left: false, right: false, up: false, down: false, jump: false, melee: false, shoot: false };
const touches = { left: false, right: false, down: false, jump: false, melee: false, shoot: false };
const pointerMap = new Map();

function isEmbeddedInFrame() {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}
if (btnHub) btnHub.hidden = isEmbeddedInFrame();

function haptic(ms = 12) {
  try {
    if (window.AndroidHaptics) window.AndroidHaptics.vibrate(ms);
    else navigator.vibrate?.(ms);
  } catch {
    // ignore
  }
}

function currentStageNum() {
  return clampStage(S.stage ? S.stage.id : (S.stageIndex || 0) + 1);
}

function clearInputs() {
  for (const k of Object.keys(keys)) keys[k] = false;
  for (const k of Object.keys(touches)) touches[k] = false;
  pointerMap.clear();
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
  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.isTouchDevice === 'function' && window.GamesParkLandscape.isTouchDevice()) {
    return true;
  }
  const coarse = window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches;
  return 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0 || coarse || window.innerWidth <= 960;
}

function setTouchVisible(visible) {
  const vis = !!visible;
  touchControls.classList.toggle('is-visible', vis);
  document.body.classList.toggle('touch-open', vis);
  document.body.classList.toggle('touch-closed', !vis && manualTouchOverride === false);
  btnTouchToggle.setAttribute('aria-pressed', String(vis));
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
  document.body.classList.toggle('modal-open', phase !== 'playing');
  overlayReady.hidden = phase !== 'ready';
  overlayPause.hidden = phase !== 'paused';
  overlayEnd.hidden = phase !== 'ended';
  btnPause.hidden = phase !== 'playing' && phase !== 'paused';
  if (btnRestart) btnRestart.hidden = phase !== 'playing' && phase !== 'paused';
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
  hudHpFill.style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
  hudHpText.textContent = `${Math.ceil(p.hp)}`;
  hudAmmoFill.style.width = `${Math.max(0, (p.ammo / p.maxAmmo) * 100)}%`;
  hudAmmoText.textContent = `${p.ammo}/${p.maxAmmo}`;
  hudStage.textContent = `${S.stage.id}/${TOTAL_STAGES} · ${S.stage.name}`;
  hudScore.textContent = String(S.score).padStart(6, '0');
  hudCoins.textContent = `◉ ${S.coins}`;

  if (S.combo >= 2) {
    hudCombo.hidden = false;
    hudCombo.textContent = `COMBO ×${S.combo}`;
  } else {
    hudCombo.hidden = true;
  }

  const starEls = hudStars.querySelectorAll('.star');
  starEls.forEach((el) => {
    const idx = Number(el.dataset.star);
    el.classList.toggle('is-lit', idx <= S.stars);
  });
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

  endBadge.textContent = victory ? 'EXTRACTION COMPLETE' : 'OVERWHELMED';
  endTitle.textContent = victory ? 'Storm Outbreak Survived!' : 'Fallen in the Rain';
  endCause.textContent = victory
    ? `Cleared all ${TOTAL_STAGES} overgrown zones with ${S.kills} infected purged and max combo ×${S.maxCombo}.`
    : `Stopped in Zone ${S.stage.id} (${toTitleCase(S.stage.name)}) after purging ${S.kills} infected.`;
  endScore.textContent = S.score.toLocaleString();
  endBest.textContent = saveData.bestScore.toLocaleString();
  endStars.textContent = '★'.repeat(S.stars) + '☆'.repeat(4 - S.stars);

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
    if (ev.type === 'melee') audio.playMelee(ev.step);
    else if (ev.type === 'hit') audio.playHit(ev.heavy);
    else if (ev.type === 'shotgun') audio.playShotgun();
    else if (ev.type === 'jumpkick') audio.playJumpKick();
    else if (ev.type === 'jump') audio.playJump();
    else if (ev.type === 'coin') audio.playCoin();
    else if (ev.type === 'pickup') audio.playPickup();
    else if (ev.type === 'crate') audio.playCrate();
    else if (ev.type === 'thunder') audio.playThunder();
    else if (ev.type === 'hurt') audio.playHurt();
    else if (ev.type === 'stage_clear') {
      audio.playStageClear();
      recordStageClear(ev.stage);
      showBanner(`ZONE ${ev.stage} CLEARED!`);
    } else if (ev.type === 'stage_enter') {
      const stNum = currentStageNum();
      commitSave({
        bestScore: Math.max(saveData.bestScore, S.score),
        lastScore: S.score,
        stage: Math.max(saveData.stage, stNum),
        currentStage: stNum,
        currentStageLabel: formatStageLabel(stNum),
        inProgress: true,
      });
      showBanner(`ZONE ${S.stage.id} · ${S.stage.name}`);
    } else if (ev.type === 'victory') {
      openEndModal(true);
    } else if (ev.type === 'gameover') {
      openEndModal(false);
    }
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
  showBanner(`ZONE ${S.stage.id} · ${S.stage.name}`);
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
    up: keys.up,
    down: keys.down || touches.down,
    jump: keys.jump || touches.jump,
    melee: keys.melee || touches.melee,
    shoot: keys.shoot || touches.shoot,
  };
}

// Keyboard Controls
window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)) e.preventDefault();
  if (code === 'Escape') {
    if (uiPhase === 'playing') setUiPhase('paused');
    else if (uiPhase === 'paused') setUiPhase('playing');
    return;
  }
  if (code === 'KeyM') {
    toggleMute();
    return;
  }
  if (code === 'KeyR' && uiPhase !== 'ready') {
    resetRun();
    return;
  }
  if (code === 'Enter' && uiPhase === 'ready') {
    startRun();
    return;
  }
  if (code === 'ArrowLeft' || code === 'KeyA') keys.left = true;
  if (code === 'ArrowRight' || code === 'KeyD') keys.right = true;
  if (code === 'ArrowUp' || code === 'KeyW') { keys.up = true; keys.jump = true; }
  if (code === 'ArrowDown' || code === 'KeyS') keys.down = true;
  if (code === 'Space') keys.jump = true;
  if (code === 'KeyJ' || code === 'KeyE' || code === 'KeyZ') keys.melee = true;
  if (code === 'KeyK' || code === 'KeyX' || code === 'ShiftLeft' || code === 'ShiftRight') keys.shoot = true;
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') keys.left = false;
  if (code === 'ArrowRight' || code === 'KeyD') keys.right = false;
  if (code === 'ArrowUp' || code === 'KeyW') { keys.up = false; keys.jump = false; }
  if (code === 'ArrowDown' || code === 'KeyS') keys.down = false;
  if (code === 'Space') keys.jump = false;
  if (code === 'KeyJ' || code === 'KeyE' || code === 'KeyZ') keys.melee = false;
  if (code === 'KeyK' || code === 'KeyX' || code === 'ShiftLeft' || code === 'ShiftRight') keys.shoot = false;
});

window.addEventListener('blur', clearInputs);
window.addEventListener('pagehide', clearInputs);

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

// Mouse quick combat on canvas
canvas.addEventListener('pointerdown', (e) => {
  if (uiPhase !== 'playing' || e.pointerType === 'touch') return;
  audio.ensure();
  if (e.button === 2) keys.shoot = true;
  else keys.melee = true;
});
canvas.addEventListener('pointerup', (e) => {
  if (e.pointerType === 'touch') return;
  if (e.button === 2) keys.shoot = false;
  else keys.melee = false;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// Multi-Touch Gamepad with setPointerCapture
function syncTouchButtons() {
  for (const k of Object.keys(touches)) touches[k] = false;
  for (const act of pointerMap.values()) {
    if (act in touches) touches[act] = true;
  }
  touchControls.querySelectorAll('[data-touch]').forEach((btn) => {
    const active = Boolean(touches[btn.dataset.touch]);
    btn.classList.toggle('is-active', active);
    btn.classList.toggle('pressed', active);
  });
}

const releaseTouchGlobal = (e) => {
  if (!pointerMap.has(e.pointerId)) return;
  pointerMap.delete(e.pointerId);
  syncTouchButtons();
};

touchControls.querySelectorAll('[data-touch]').forEach((btn) => {
  const action = btn.dataset.touch;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.ensure();
    try { btn.setPointerCapture(e.pointerId); } catch {}
    pointerMap.set(e.pointerId, action);
    syncTouchButtons();
    haptic(12);
  });
  btn.addEventListener('pointerup', releaseTouchGlobal);
  btn.addEventListener('pointercancel', releaseTouchGlobal);
  btn.addEventListener('lostpointercapture', releaseTouchGlobal);
});

window.addEventListener('pointerup', releaseTouchGlobal);
window.addEventListener('pointercancel', releaseTouchGlobal);

const unlockAudioOnce = () => {
  try { audio.ensure(); } catch {}
};
window.addEventListener('pointerdown', unlockAudioOnce, { passive: true, once: true });
window.addEventListener('touchstart', unlockAudioOnce, { passive: true, once: true });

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
if (btnRestart) btnRestart.addEventListener('click', () => launchStage(S.stageIndex || 0));
btnEndRestart.addEventListener('click', () => launchStage(endRetryStageIndex));
if (btnEndNew) btnEndNew.addEventListener('click', startNewGame);
btnPause.addEventListener('click', () => {
  if (uiPhase === 'playing') setUiPhase('paused');
  else if (uiPhase === 'paused') setUiPhase('playing');
});
btnMute.addEventListener('click', toggleMute);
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
window.addEventListener('orientationchange', handleResize);
const worldStageEl = document.getElementById('world') || canvas;
if (typeof ResizeObserver === 'function' && worldStageEl) {
  new ResizeObserver(handleResize).observe(worldStageEl);
}
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(handleResize);
}

let gfxQualityBound = false;
function bindGraphicsQuality() {
  if (gfxQualityBound || !window.GamesParkGraphics || typeof window.GamesParkGraphics.onChange !== 'function') return;
  gfxQualityBound = true;
  window.GamesParkGraphics.onChange(handleResize);
  handleResize();
}
bindGraphicsQuality();
if (!gfxQualityBound) {
  window.addEventListener('DOMContentLoaded', bindGraphicsQuality, { once: true });
  window.addEventListener('load', bindGraphicsQuality, { once: true });
}

storage.attachLifecycleFlush(buildFlushSnapshot);

function getEffectiveStatus() {
  if (uiPhase === 'ready') return 'ready';
  if (uiPhase === 'paused') return 'paused';
  if (uiPhase === 'ended') return S.status === 'victory' ? 'victory' : 'gameover';
  return S.status;
}

// Public Automation & GamesPark Contract
function getState() {
  return {
    phase: uiPhase,
    status: getEffectiveStatus(),
    stage: S.stage.id,
    stageName: S.stage.name,
    currentStage: saveData.currentStage,
    totalStages: TOTAL_STAGES,
    cleared: saveData.cleared,
    clearedCount: saveData.clearedCount,
    plays: saveData.plays,
    inProgress: saveData.inProgress,
    score: S.score,
    bestScore: Math.max(saveData.bestScore, S.score),
    coins: S.coins,
    stars: S.stars,
    combo: S.combo,
    hp: Math.ceil(S.player.hp),
    ammo: S.player.ammo,
    x: Math.round(S.player.x),
    y: Math.round(S.player.y),
    kills: S.kills,
  };
}

window.__GA__ = {
  version: 1,
  getState,
  state: getState,
  start(stageIndex) {
    startRun(stageIndex);
    return getState();
  },
  reset() {
    resetRun();
    return getState();
  },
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
    // Keep stormy rain alive on ready/pause screens
    S.elapsed += dt;
    for (const r of S.raindrops) {
      r.x -= r.spd * 0.24 * dt;
      r.y += r.spd * dt;
      if (r.y > 680) { r.y = -20; r.x = Math.random() * 1500; }
      if (r.x < -40) r.x += 1540;
    }
  }

  renderer.render(S);
  requestAnimationFrame(loop);
}

// Boot
handleResize();
setUiPhase('ready');
syncHud();
renderer.render(S);
if (saveData.plays > 0 || saveData.bestScore > 0 || saveData.currentStage > 1 || saveData.clearedCount > 0) {
  storage.notifyHub(saveData);
}
window.__GA_READY__ = true;
requestAnimationFrame(loop);

// Layer 2 Async IndexedDB Hydration
storage.hydrate((recovered) => {
  saveData = recovered;
  if (uiPhase === 'ready') {
    const targetIdx = canResumeRun() ? getResumeStageIndex() : 0;
    if (S.stageIndex !== targetIdx) {
      S = createGameState(targetIdx);
      syncHud();
      renderer.render(S);
    }
    renderReadyStats();
  }
});
