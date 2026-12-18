// Little Nightmares: Lantern Run — Main Loop, Controls, Save & window.__GA__ Contract

import { FIXED_DT, DECKS, createGameState, stepSimulation } from './engine.js';
import { LanternRenderer } from './renderer.js';
import { LanternAudio } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const GAME_ID = 'little-nightmares';
const SAVE_KEY = 'gamespark_little_nightmares_save_v1';
const TOTAL_STAGES = DECKS.length;
const STAGE_UNIT = 'Deck';
const DEFAULT_START_LABEL = 'Spark the Lighter';
const DEFAULT_END_LABEL = 'Play Again';
const MID_STAGE_FLUSH_INTERVAL = 1.5;

const canvas = document.getElementById('game-canvas');
const hudStealth = document.getElementById('hud-stealth');
const hudLevers = document.getElementById('hud-levers');
const hudLanterns = document.getElementById('hud-lanterns');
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
const endLanterns = document.getElementById('end-lanterns');

const btnStart = document.getElementById('btn-start');
const btnNewGame = document.getElementById('btn-new-game');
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
const btnRestartStage = document.getElementById('btn-restart-stage');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndNew = document.getElementById('btn-end-new');
const touchControls = document.getElementById('touch-controls');

const renderer = new LanternRenderer(canvas);
const audio = new LanternAudio();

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
  const dk = DECKS[clampStage(stageNum) - 1] || DECKS[0];
  return `${STAGE_UNIT} ${dk.id} · ${toTitleCase(dk.name)}`;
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
let lastFlushedStage = clampStage(S.deck.id);
let endRetryStageIndex = 0;

const keys = { left: false, right: false, crouch: false, jump: false, lighter: false, act: false };
const touches = { left: false, right: false, crouch: false, jump: false, lighter: false, act: false };
const pointerMap = new Map();

function currentStageNum() {
  return clampStage(S.deck ? S.deck.id : (S.deckIndex || 0) + 1);
}

function clearInputs() {
  for (const k of Object.keys(keys)) keys[k] = false;
  for (const k of Object.keys(touches)) touches[k] = false;
  pointerMap.clear();
  touchControls.querySelectorAll('[data-touch].is-active').forEach((btn) => {
    btn.classList.remove('is-active');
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
  return (
    Boolean(window.GamesParkLandscape && window.GamesParkLandscape.isTouchDevice()) ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    (window.matchMedia && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches)) ||
    window.innerWidth <= 960
  );
}

function setTouchVisible(visible, isManual = false) {
  touchControls.classList.toggle('is-visible', !!visible);
  if (isManual) touchControls.classList.toggle('is-forced-off', !visible);
  btnTouchToggle.setAttribute('aria-pressed', String(!!visible));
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
  if (btnRestart) btnRestart.hidden = phase !== 'playing';
  if (btnPause) btnPause.hidden = phase !== 'playing';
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
  const hiddenNow = p.underTable && (p.crouching || !p.lighterOn);
  hudStealth.classList.toggle('is-hidden', hiddenNow);
  hudStealth.textContent = hiddenNow ? '🛡 HIDDEN' : p.lighterOn ? '🕯 LIGHTER ON' : '🌑 SHADOW';
  const pulled = S.levers.filter((l) => l.pulled).length;
  hudLevers.textContent = `⚙ ${pulled}/${S.levers.length}`;
  const lit = S.lanterns.filter((l) => l.lit).length;
  hudLanterns.textContent = `🏮 ${lit}/${S.lanterns.length}`;
  hudStage.textContent = `${S.deck.id}/${TOTAL_STAGES} · ${S.deck.name}`;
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

  endBadge.textContent = victory ? 'ESCAPED THE MAW' : 'CAUGHT IN THE LIGHT';
  endTitle.textContent = victory ? 'Into the Morning Light!' : 'Claimed by the Shadows';
  endCause.textContent = victory
    ? `Escaped all ${TOTAL_STAGES} decks, lighting ${S.totalLanterns} brass lanterns along the way.`
    : `Caught on Deck ${S.deck.id} (${toTitleCase(S.deck.name)}) after lighting ${S.totalLanterns} lanterns.`;
  endScore.textContent = S.score.toLocaleString();
  endBest.textContent = saveData.bestScore.toLocaleString();
  endLanterns.textContent = String(S.totalLanterns);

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
    if (ev.type === 'lighter') audio.playLighter(ev.on);
    else if (ev.type === 'step') audio.playStep();
    else if (ev.type === 'jump') audio.playJump();
    else if (ev.type === 'lever') audio.playLever();
    else if (ev.type === 'lantern') audio.playLantern();
    else if (ev.type === 'alert') audio.playAlert();
    else if (ev.type === 'stage_clear') {
      audio.playEscape();
      recordStageClear(ev.stage);
      showBanner(`DECK ${ev.stage} ESCAPED!`);
    } else if (ev.type === 'deck_enter') {
      const stNum = currentStageNum();
      commitSave({
        bestScore: Math.max(saveData.bestScore, S.score),
        lastScore: S.score,
        stage: Math.max(saveData.stage, stNum),
        currentStage: stNum,
        currentStageLabel: formatStageLabel(stNum),
        inProgress: true,
      });
      showBanner(`DECK ${S.deck.id} · ${S.deck.name}`);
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
  showBanner(`DECK ${S.deck.id} · ${S.deck.name}`);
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
    crouch: keys.crouch || touches.crouch,
    jump: keys.jump || touches.jump,
    lighter: keys.lighter || touches.lighter,
    act: keys.act || touches.act,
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
  if (c === 'ArrowDown' || c === 'KeyS' || c === 'ShiftLeft' || c === 'ShiftRight') keys.crouch = true;
  if (c === 'ArrowUp' || c === 'KeyW' || c === 'Space') keys.jump = true;
  if (c === 'KeyJ' || c === 'KeyL') keys.lighter = true;
  if (c === 'KeyE' || c === 'KeyK') keys.act = true;
});

window.addEventListener('keyup', (e) => {
  const c = e.code;
  if (c === 'ArrowLeft' || c === 'KeyA') keys.left = false;
  if (c === 'ArrowRight' || c === 'KeyD') keys.right = false;
  if (c === 'ArrowDown' || c === 'KeyS' || c === 'ShiftLeft' || c === 'ShiftRight') keys.crouch = false;
  if (c === 'ArrowUp' || c === 'KeyW' || c === 'Space') keys.jump = false;
  if (c === 'KeyJ' || c === 'KeyL') keys.lighter = false;
  if (c === 'KeyE' || c === 'KeyK') keys.act = false;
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
  };
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.ensure();
    haptic(10);
    try { btn.setPointerCapture(e.pointerId); } catch {}
    pointerMap.set(e.pointerId, act);
    touches[act] = true;
    btn.classList.add('is-active');
  });
  btn.addEventListener('pointerup', rel);
  btn.addEventListener('pointercancel', rel);
  btn.addEventListener('lostpointercapture', rel);
});

window.addEventListener('pointerdown', () => audio.ensure(), { once: true, passive: true });
window.addEventListener('touchstart', () => audio.ensure(), { once: true, passive: true });

function toggleMute() {
  const next = !audio.muted;
  audio.setMuted(next);
  iconSndOn.hidden = next;
  iconSndOff.hidden = !next;
  btnMute.setAttribute('aria-pressed', String(next));
}

btnStart.addEventListener('click', () => startRun());
if (btnNewGame) btnNewGame.addEventListener('click', startNewGame);
if (btnRestart) btnRestart.addEventListener('click', () => { haptic(12); launchStage(S.deckIndex); });
btnResume.addEventListener('click', () => setUiPhase('playing'));
btnRestartStage.addEventListener('click', resetRun);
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
  setTouchVisible(next, true);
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
    stage: S.deck.id,
    stageName: S.deck.name,
    currentStage: saveData.currentStage,
    totalStages: TOTAL_STAGES,
    cleared: saveData.cleared,
    clearedCount: saveData.clearedCount,
    plays: saveData.plays,
    inProgress: saveData.inProgress,
    score: S.score,
    bestScore: Math.max(saveData.bestScore, S.score),
    lighterOn: S.player.lighterOn,
    underTable: S.player.underTable,
    leversPulled: S.levers.filter((l) => l.pulled).length,
    doorOpen: S.doorOpen,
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
    if (S.deckIndex !== targetIdx) {
      S = createGameState(targetIdx);
      syncHud();
      renderer.render(S);
    }
    renderReadyStats();
  }
});
