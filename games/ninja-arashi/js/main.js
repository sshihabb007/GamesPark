// Ninja Arashi: Shadow Blade — Main Loop, Controls, Save & window.__GA__ Contract

import { FIXED_DT, REALMS, createGameState, stepSimulation } from './engine.js';
import { ShinobiRenderer } from './renderer.js';
import { ShinobiAudio } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const GAME_ID = 'ninja-arashi';
const SAVE_KEY = 'gamespark_ninja_arashi_save_v1';
const TOTAL_STAGES = REALMS.length;
const STAGE_UNIT = 'Realm';
const DEFAULT_START_LABEL = 'Draw Shadow Blade';
const DEFAULT_END_LABEL = 'Play Again';
const MID_STAGE_FLUSH_INTERVAL = 1.5;

const canvas = document.getElementById('game-canvas');
const hudLives = document.getElementById('hud-lives');
const hudScrolls = document.getElementById('hud-scrolls');
const hudDash = document.getElementById('hud-dash');
const hudStage = document.getElementById('hud-stage');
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
const endScrolls = document.getElementById('end-scrolls');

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
const touchBtnDash = document.getElementById('touch-btn-dash');

const renderer = new ShinobiRenderer(canvas);
const audio = new ShinobiAudio();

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
  const rm = REALMS[clampStage(stageNum) - 1] || REALMS[0];
  return `${STAGE_UNIT} ${rm.id} · ${toTitleCase(rm.name)}`;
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
let flushCooldown = 0;
let lastFlushedScore = 0;
let lastFlushedStage = clampStage(S.realm.id);
let endRetryStageIndex = 0;

const keys = { left: false, right: false, down: false, jump: false, shuriken: false, dash: false };
const touches = { left: false, right: false, down: false, jump: false, shuriken: false, dash: false };
const pointerMap = new Map();

function currentStageNum() {
  return clampStage(S.realm ? S.realm.id : (S.realmIndex || 0) + 1);
}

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
  hudLives.textContent = `🥷 ×${Math.max(0, S.lives)}`;
  const got = S.scrolls.filter((s) => s.collected).length;
  hudScrolls.textContent = `📜 ${got}/${S.scrolls.length}`;
  const cooling = S.player.dashCd > 0.05;
  hudDash.classList.toggle('is-cooling', cooling);
  hudDash.textContent = cooling ? `⚡ ${S.player.dashCd.toFixed(1)}s` : '⚡ DASH READY';
  if (touchBtnDash) touchBtnDash.classList.toggle('is-cooling', cooling);
  hudStage.textContent = `${S.realm.id}/${TOTAL_STAGES} · ${S.realm.name}`;
  hudScore.textContent = String(S.score).padStart(6, '0');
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

  endBadge.textContent = victory ? 'SHADOW MASTER' : 'BLADE SHATTERED';
  endTitle.textContent = victory ? 'Shadow Blade Victorious!' : 'Fallen Beneath the Moon';
  endCause.textContent = victory
    ? `Conquered all ${TOTAL_STAGES} shadow realms with ${S.kills} enemies cut down and ${S.totalScrolls} scrolls claimed.`
    : `Fallen in Realm ${S.realm.id} (${toTitleCase(S.realm.name)}) after claiming ${S.totalScrolls} ancient scrolls.`;
  endScore.textContent = S.score.toLocaleString();
  endBest.textContent = saveData.bestScore.toLocaleString();
  endScrolls.textContent = String(S.totalScrolls);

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
    if (ev.type === 'jump') audio.playJump(ev.doubleJump);
    else if (ev.type === 'shuriken') audio.playShuriken();
    else if (ev.type === 'dash') audio.playDashSlash();
    else if (ev.type === 'slice') audio.playSlice();
    else if (ev.type === 'crate') audio.playCrate();
    else if (ev.type === 'shrine') audio.playShrine();
    else if (ev.type === 'scroll') audio.playScroll();
    else if (ev.type === 'die') audio.playDie();
    else if (ev.type === 'stage_clear') {
      audio.playStageClear();
      recordStageClear(ev.stage);
      showBanner(`REALM ${ev.stage} CONQUERED!`);
    } else if (ev.type === 'realm_enter') {
      const stNum = currentStageNum();
      commitSave({
        bestScore: Math.max(saveData.bestScore, S.score),
        lastScore: S.score,
        stage: Math.max(saveData.stage, stNum),
        currentStage: stNum,
        currentStageLabel: formatStageLabel(stNum),
        inProgress: true,
      });
      showBanner(`REALM ${S.realm.id} · ${S.realm.name}`);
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
  showBanner(`REALM ${S.realm.id} · ${S.realm.name}`);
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
    jump: keys.jump || touches.jump,
    shuriken: keys.shuriken || touches.shuriken,
    dash: keys.dash || touches.dash,
  };
}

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
  if (c === 'ArrowUp' || c === 'KeyW' || c === 'Space') keys.jump = true;
  if (c === 'KeyJ' || c === 'KeyZ') keys.shuriken = true;
  if (c === 'KeyK' || c === 'KeyE' || c === 'ShiftLeft' || c === 'ShiftRight') keys.dash = true;
});

window.addEventListener('keyup', (e) => {
  const c = e.code;
  if (c === 'ArrowLeft' || c === 'KeyA') keys.left = false;
  if (c === 'ArrowRight' || c === 'KeyD') keys.right = false;
  if (c === 'ArrowDown' || c === 'KeyS') keys.down = false;
  if (c === 'ArrowUp' || c === 'KeyW' || c === 'Space') keys.jump = false;
  if (c === 'KeyJ' || c === 'KeyZ') keys.shuriken = false;
  if (c === 'KeyK' || c === 'KeyE' || c === 'ShiftLeft' || c === 'ShiftRight') keys.dash = false;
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

canvas.addEventListener('pointerdown', (e) => {
  if (uiPhase !== 'playing' || e.pointerType === 'touch') return;
  audio.ensure();
  if (e.button === 2) keys.dash = true;
  else keys.shuriken = true;
});
canvas.addEventListener('pointerup', (e) => {
  if (e.pointerType === 'touch') return;
  if (e.button === 2) keys.dash = false;
  else keys.shuriken = false;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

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
  const act = btn.dataset.touch;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.ensure();
    try { btn.setPointerCapture(e.pointerId); } catch {}
    pointerMap.set(e.pointerId, act);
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
if (btnRestart) btnRestart.addEventListener('click', () => launchStage(S.realmIndex || 0));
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
    stage: S.realm.id,
    stageName: S.realm.name,
    currentStage: saveData.currentStage,
    totalStages: TOTAL_STAGES,
    cleared: saveData.cleared,
    clearedCount: saveData.clearedCount,
    plays: saveData.plays,
    inProgress: saveData.inProgress,
    score: S.score,
    bestScore: Math.max(saveData.bestScore, S.score),
    lives: S.lives,
    scrolls: S.totalScrolls,
    kills: S.kills,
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
    for (const pt of S.petals) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.x < -30 || pt.y > 680) { pt.x = 1420; pt.y = Math.random() * 480; }
    }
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
    if (S.realmIndex !== targetIdx) {
      S = createGameState(targetIdx);
      syncHud();
      renderer.render(S);
    }
    renderReadyStats();
  }
});
