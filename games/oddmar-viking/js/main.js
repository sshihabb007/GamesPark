// Oddmar: Viking Forest — Main Loop, Controls, Touch Gamepad, Save Persistence & window.__GA__

import {
  FIXED_DT,
  STAGES,
  createGameState,
  stepSimulation,
  computeCampaignProgress,
} from './engine.js';
import { OddmarRenderer } from './renderer.js';
import { VikingAudio } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const GAME_ID = 'oddmar-viking';
const SAVE_KEY = 'gamespark_oddmar_viking_save_v1';
const TOTAL_STAGES = STAGES.length;

function clampStage(num) {
  return Math.max(1, Math.min(TOTAL_STAGES, Math.floor(num || 1)));
}

function getStageLabel(stageNum) {
  const safe = clampStage(stageNum);
  const st = STAGES[safe - 1];
  return st ? `Stage ${safe} · ${st.name}` : `Stage ${safe}`;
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
  currentStageLabel: getStageLabel(1),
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

// DOM references
const canvas = document.getElementById('game-canvas');
const worldEl = document.getElementById('world');

const hudRunes = document.getElementById('hud-runes');
const hudScore = document.getElementById('hud-score');
const hudCombo = document.getElementById('hud-combo');
const hudStage = document.getElementById('hud-stage');
const hudHearts = document.getElementById('hud-hearts');

const bossHud = document.getElementById('boss-hud');
const bossNameEl = document.getElementById('boss-name');
const bossBarFill = document.getElementById('boss-bar-fill');
const stageBanner = document.getElementById('stage-banner');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');

const stageSelectRow = document.getElementById('stage-select-row');
const readyBest = document.getElementById('ready-best');
const readyStage = document.getElementById('ready-stage');
const readyClearedCount = document.getElementById('ready-cleared-count');
const readyPlays = document.getElementById('ready-plays');
const readyCleared = document.getElementById('ready-cleared');
const pauseStageLabel = document.getElementById('pause-stage-label');

const endRibbon = document.getElementById('end-ribbon');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endScore = document.getElementById('end-score');
const endRunes = document.getElementById('end-runes');
const endBest = document.getElementById('end-best');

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

const renderer = new OddmarRenderer(canvas);
const audio = new VikingAudio();

// ============================================================================
// Persistence (Canonical Save Schema -> gamespark_oddmar_viking_save_v1)
// ============================================================================
let saveData = storage.load();

function buildSaveSnapshot(overrides = {}) {
  const activeStage = S.stageIndex + 1;
  const nextCleared = Boolean(saveData.cleared || overrides.cleared);
  const nextCurrentStage =
    typeof overrides.currentStage === 'number'
      ? clampStage(overrides.currentStage)
      : uiPhase === 'ready'
        ? saveData.currentStage
        : activeStage;
  const nextStage = Math.max(
    saveData.stage,
    typeof overrides.stageReached === 'number' ? clampStage(overrides.stageReached) : 1,
    uiPhase === 'ready' ? 1 : activeStage,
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
  const scoreNow = typeof overrides.score === 'number' ? overrides.score : S.score;
  const nextLastScore =
    typeof overrides.lastScore === 'number'
      ? overrides.lastScore
      : uiPhase === 'ready'
        ? saveData.lastScore
        : scoreNow;

  return normalizeSave({
    ...saveData,
    bestScore: Math.max(saveData.bestScore, scoreNow),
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

function recordProgress(overrides = {}) {
  const prevBest = saveData.bestScore;
  const prevStage = saveData.stage;
  const prevCurrent = saveData.currentStage;
  const prevCleared = saveData.cleared;
  const next = buildSaveSnapshot(overrides);
  const mustFlush =
    Boolean(overrides.immediate) ||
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

// ============================================================================
// State & UI Phase Management
// ============================================================================
let selectedStageIndex = Math.max(0, Math.min(STAGES.length - 1, saveData.currentStage - 1));
let userSelectedStage = false;
let S = createGameState({ stageIndex: selectedStageIndex });
let uiPhase = 'ready'; // 'ready' | 'playing' | 'paused' | 'ended'
let accumulator = 0;
let lastNow = 0;
let lastSeenScore = 0;
let bannerTimer = null;
let lastRenderedHearts = -1;

// Multi-source merged inputs
const keys = { left: false, right: false, down: false, jump: false, slam: false, axe: false };
const touches = { left: false, right: false, down: false, slam: false, axe: false, jump: false };
const activePointers = new Map();
let touchOverride = null; // null = auto, true/false = user forced via #btn-touch-toggle

function haptic(ms) {
  try {
    if (window.AndroidHaptics) window.AndroidHaptics.vibrate(ms);
    else if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    // ignore
  }
}

function detectTouchDevice() {
  return (
    Boolean(window.GamesParkLandscape && window.GamesParkLandscape.isTouchDevice()) ||
    'ontouchstart' in window ||
    (navigator.maxTouchPoints || 0) > 0 ||
    window.matchMedia('(pointer: coarse)').matches ||
    window.matchMedia('(hover: none)').matches
  );
}

function updateTouchVisibility() {
  const show =
    touchOverride !== null
      ? touchOverride
      : detectTouchDevice() || window.innerWidth <= 960;
  touchControls.classList.toggle('is-visible', show && uiPhase === 'playing');
  document.body.classList.toggle('touch-open', Boolean(show));
  if (touchOverride !== null) {
    document.body.dataset.touchOverride = show ? 'on' : 'off';
  } else {
    delete document.body.dataset.touchOverride;
  }
  btnTouchToggle.setAttribute('aria-pressed', String(show));
}

function showBanner(text, durationMs = 2400) {
  stageBanner.textContent = text;
  stageBanner.hidden = false;
  if (bannerTimer !== null) window.clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => {
    stageBanner.hidden = true;
    bannerTimer = null;
  }, durationMs);
}

function renderHearts(hp, maxHp) {
  const key = hp * 10 + maxHp;
  if (key === lastRenderedHearts) return;
  lastRenderedHearts = key;
  let html = '';
  for (let i = 0; i < maxHp; i++) {
    const full = i < hp;
    html += `<svg class="hud-heart-svg ${full ? 'is-full' : 'is-empty'}" viewBox="0 0 24 22" aria-hidden="true">
      <path d="M12 20.2C5.2 15.1 1.6 11.4 1.6 6.8 1.6 3.5 4.2 1.2 7.2 1.2c1.9 0 3.7 1 4.8 2.6 1.1-1.6 2.9-2.6 4.8-2.6 3 0 5.6 2.3 5.6 5.6 0 4.6-3.6 8.3-10.4 13.4Z"
        fill="${full ? '#e63a21' : 'rgba(20, 32, 29, 0.45)'}"
        stroke="#21120a" stroke-width="2.1" stroke-linejoin="round"/>
    </svg>`;
  }
  hudHearts.innerHTML = html;
}

function updateStartCtaLabel() {
  const curStage = saveData.currentStage || 1;
  const isResumeTarget = selectedStageIndex + 1 === curStage && (curStage > 1 || saveData.inProgress);
  if (isResumeTarget) {
    btnStart.textContent = `Continue Stage ${curStage}`;
  } else if (selectedStageIndex > 0) {
    btnStart.textContent = `Enter Stage ${selectedStageIndex + 1}`;
  } else {
    btnStart.textContent = 'Enter the Viking Forest';
  }
}

function syncReadyModal() {
  readyBest.textContent = saveData.bestScore.toLocaleString();
  readyStage.textContent = saveData.currentStageLabel || getStageLabel(saveData.currentStage);
  if (readyClearedCount) {
    readyClearedCount.textContent = saveData.cleared
      ? `${TOTAL_STAGES}/${TOTAL_STAGES} ★`
      : `${saveData.clearedCount}/${TOTAL_STAGES}`;
  }
  if (readyPlays) readyPlays.textContent = String(saveData.plays || 0);
  readyCleared.hidden = !saveData.cleared;

  const chips = stageSelectRow.querySelectorAll('.stage-chip');
  chips.forEach((chip) => {
    const idx = Number(chip.dataset.stage);
    chip.classList.toggle('is-selected', idx === selectedStageIndex);
  });
  updateStartCtaLabel();
}

function syncHud() {
  hudRunes.textContent = String(S.runesTotal);
  hudScore.textContent = String(S.score).padStart(6, '0');
  hudStage.textContent = S.stage.shortLabel;
  renderHearts(S.player.hp, S.player.maxHp);

  if (S.combo >= 2 && S.comboTimer > 0) {
    hudCombo.textContent = `${S.combo}× RUNE`;
    hudCombo.hidden = false;
  } else {
    hudCombo.hidden = true;
  }

  if (S.boss && S.boss.active && !S.boss.defeated) {
    bossHud.hidden = false;
    bossNameEl.textContent = S.boss.name;
    const pct = Math.max(0, Math.round((S.boss.hp / S.boss.maxHp) * 100));
    bossBarFill.style.width = `${pct}%`;
  } else {
    bossHud.hidden = true;
  }
}

function setUiPhase(nextPhase) {
  const prevPhase = uiPhase;
  uiPhase = nextPhase;
  document.body.classList.toggle('is-playing', nextPhase === 'playing');
  overlayReady.hidden = nextPhase !== 'ready';
  overlayPause.hidden = nextPhase !== 'paused';
  overlayEnd.hidden = nextPhase !== 'ended';
  btnPause.hidden = nextPhase !== 'playing';

  if (nextPhase === 'ready') {
    syncReadyModal();
    audio.stopAmbient();
  } else if (nextPhase === 'playing') {
    audio.startAmbient();
  } else if (nextPhase === 'paused') {
    pauseStageLabel.textContent = `Stage ${S.stageIndex + 1} · ${S.stage.name}`;
    audio.stopAmbient();
    if (prevPhase === 'playing') {
      recordProgress({ immediate: true, inProgress: true });
    }
  } else if (nextPhase === 'ended') {
    audio.stopAmbient();
  }

  clearAllInputs();
  updateTouchVisibility();
}

function clearAllInputs() {
  for (const k of Object.keys(keys)) keys[k] = false;
  for (const k of Object.keys(touches)) touches[k] = false;
  activePointers.clear();
  touchControls.querySelectorAll('.pad-btn').forEach((b) => {
    b.classList.remove('is-active');
    b.classList.remove('pressed');
  });
}

function startRun(stageIdx = selectedStageIndex, carryScore = 0, carryRunes = 0, { isStageAdvance = false } = {}) {
  audio.unlock();
  selectedStageIndex = Math.max(0, Math.min(STAGES.length - 1, stageIdx));
  S = createGameState({
    stageIndex: selectedStageIndex,
    score: carryScore,
    runesTotal: carryRunes,
  });
  lastSeenScore = S.score;
  accumulator = 0;
  lastRenderedHearts = -1;
  syncHud();
  setUiPhase('playing');
  recordProgress({
    immediate: true,
    score: S.score,
    stageReached: selectedStageIndex + 1,
    currentStage: selectedStageIndex + 1,
    plays: isStageAdvance ? saveData.plays : (saveData.plays || 0) + 1,
    lastScore: isStageAdvance ? S.score : 0,
    inProgress: true,
  });
  showBanner(`STAGE ${S.stageIndex + 1} · ${S.stage.name.toUpperCase()}`, 2200);
  renderer.render(S);
}

function resetToTitle({ preserveSelection = false } = {}) {
  if (uiPhase === 'playing' || uiPhase === 'paused') {
    recordProgress({ immediate: true, inProgress: true });
  }
  if (!preserveSelection) {
    userSelectedStage = false;
    selectedStageIndex = Math.max(0, Math.min(STAGES.length - 1, saveData.currentStage - 1));
  }
  S = createGameState({ stageIndex: selectedStageIndex });
  lastSeenScore = 0;
  accumulator = 0;
  lastRenderedHearts = -1;
  syncHud();
  setUiPhase('ready');
  renderer.render(S);
}

function openEndScreen(isVictory) {
  recordProgress({
    immediate: true,
    score: S.score,
    stageReached: isVictory ? TOTAL_STAGES : S.stageIndex + 1,
    currentStage: isVictory ? TOTAL_STAGES : S.stageIndex + 1,
    cleared: isVictory,
    clearedCount: isVictory ? TOTAL_STAGES : saveData.clearedCount,
    inProgress: false,
  });
  endRibbon.textContent = isVictory ? 'VALHALLA WORTHY' : 'FALL IN THE FOREST';
  endTitle.textContent = isVictory ? 'Worthy of Valhalla!' : 'Oddmar Fell in Battle';
  endCause.textContent = S.cause || (isVictory ? 'All 3 Nordic stages conquered!' : 'Try leaping and Shield-Slamming giant mushrooms!');
  endScore.textContent = String(S.score);
  endRunes.textContent = String(S.runesTotal);
  endBest.textContent = String(saveData.bestScore);
  setUiPhase('ended');
}

function handleEvents(events) {
  for (const ev of events) {
    switch (ev.type) {
      case 'jump':
        audio.playJump();
        break;
      case 'mushroom_boing':
        audio.playMushroomBoing(Boolean(ev.superBounce));
        haptic(18);
        break;
      case 'slam_start':
        audio.playShieldSlamStart();
        break;
      case 'slam_impact':
        audio.playShieldSlamImpact(Boolean(ev.onMushroom));
        haptic(ev.onMushroom ? 34 : 24);
        break;
      case 'axe_slash':
        audio.playAxeSlash();
        haptic(12);
        break;
      case 'rune':
        audio.playRunePickup(ev.combo || 1);
        break;
      case 'heart':
        audio.playHeartBerry();
        haptic(16);
        break;
      case 'crate_break':
        audio.playCrateBreak();
        haptic(18);
        break;
      case 'log_split':
        audio.playLogSplit();
        haptic(22);
        break;
      case 'log_rumble':
        audio.playRollingLogRumble();
        break;
      case 'enemy_hit':
        audio.playEnemyHit();
        haptic(16);
        break;
      case 'boss_hit':
        audio.playBossHit();
        haptic(32);
        break;
      case 'splash':
        audio.playSplash();
        haptic(30);
        break;
      case 'hurt':
        audio.playHurt();
        haptic(35);
        break;
      case 'checkpoint':
        audio.playCheckpoint();
        haptic(20);
        recordProgress({ immediate: true, inProgress: true });
        break;
      case 'banner':
        showBanner(ev.text, 2800);
        break;
      case 'stage_clear': {
        audio.playStageClear();
        const nextStageNum = Math.min(STAGES.length, ev.stageIndex + 2);
        recordProgress({
          immediate: true,
          score: S.score,
          stageReached: nextStageNum,
          currentStage: nextStageNum,
          clearedCount: Math.max(saveData.clearedCount || 0, ev.stageIndex + 1),
          inProgress: true,
        });
        showBanner(`STAGE ${ev.stageIndex + 1} CLEARED · ONWARD!`, 1800);
        break;
      }
      case 'advance_stage':
        startRun(ev.nextStage, S.score, S.runesTotal, { isStageAdvance: true });
        break;
      case 'victory':
        audio.playVictory();
        openEndScreen(true);
        break;
      case 'defeat':
        audio.playDefeat();
        openEndScreen(false);
        break;
      default:
        break;
    }
  }
}

// ============================================================================
// Keyboard, Gamepad & Multi-Touch Virtual Gamepad Input
// ============================================================================
function readMergedInput() {
  const gp = readGamepad();
  return {
    left: keys.left || touches.left || gp.left,
    right: keys.right || touches.right || gp.right,
    down: keys.down || touches.down || gp.down,
    jump: keys.jump || touches.jump || gp.jump,
    slam: keys.slam || touches.slam || gp.slam,
    axe: keys.axe || touches.axe || gp.axe,
  };
}

function readGamepad() {
  const res = { left: false, right: false, down: false, jump: false, slam: false, axe: false };
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[0];
    if (!pad) return res;
    const axX = pad.axes[0] || 0;
    const axY = pad.axes[1] || 0;
    res.left = axX < -0.35 || Boolean(pad.buttons[14]?.pressed);
    res.right = axX > 0.35 || Boolean(pad.buttons[15]?.pressed);
    res.down = axY > 0.45 || Boolean(pad.buttons[13]?.pressed);
    res.jump = Boolean(pad.buttons[0]?.pressed || pad.buttons[12]?.pressed);
    res.axe = Boolean(pad.buttons[2]?.pressed || pad.buttons[1]?.pressed);
    res.slam = Boolean(pad.buttons[3]?.pressed || pad.buttons[5]?.pressed || pad.buttons[7]?.pressed);
  } catch {
    // ignore gamepad errors
  }
  return res;
}

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (
    ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(code)
  ) {
    e.preventDefault();
  }

  audio.unlock();

  if (code === 'Escape') {
    if (uiPhase === 'playing') setUiPhase('paused');
    else if (uiPhase === 'paused') setUiPhase('playing');
    return;
  }

  if (code === 'KeyM') {
    toggleMute();
    return;
  }

  if (code === 'KeyR' && (uiPhase === 'playing' || uiPhase === 'paused' || uiPhase === 'ended')) {
    startRun(S.stageIndex);
    return;
  }

  if (uiPhase === 'ready' && (code === 'Enter' || code === 'Space')) {
    startRun(selectedStageIndex);
    return;
  }

  if (code === 'ArrowLeft' || code === 'KeyA') keys.left = true;
  if (code === 'ArrowRight' || code === 'KeyD') keys.right = true;
  if (code === 'ArrowDown' || code === 'KeyS') keys.down = true;
  if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') keys.jump = true;
  if (code === 'KeyK' || code === 'ShiftLeft' || code === 'ShiftRight') keys.slam = true;
  if (code === 'KeyJ' || code === 'KeyX' || code === 'Enter') keys.axe = true;
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') keys.left = false;
  if (code === 'ArrowRight' || code === 'KeyD') keys.right = false;
  if (code === 'ArrowDown' || code === 'KeyS') keys.down = false;
  if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') keys.jump = false;
  if (code === 'KeyK' || code === 'ShiftLeft' || code === 'ShiftRight') keys.slam = false;
  if (code === 'KeyJ' || code === 'KeyX' || code === 'Enter') keys.axe = false;
});

window.addEventListener('blur', clearAllInputs);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearAllInputs();
    if (uiPhase === 'playing') {
      setUiPhase('paused');
    } else {
      const payload = getFlushPayload();
      if (payload) saveData = storage.save(payload);
    }
  }
});

// Multi-pointer virtual touch gamepad with setPointerCapture
function syncTouchesFromPointers() {
  for (const k of Object.keys(touches)) touches[k] = false;
  for (const act of activePointers.values()) {
    if (act in touches) touches[act] = true;
  }
  touchControls.querySelectorAll('.pad-btn').forEach((btn) => {
    const act = btn.dataset.touch;
    const active = Boolean(touches[act]);
    btn.classList.toggle('is-active', active);
    btn.classList.toggle('pressed', active);
  });
}

touchControls.querySelectorAll('.pad-btn').forEach((btn) => {
  const action = btn.dataset.touch;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    audio.unlock();
    haptic(12);
    try {
      btn.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    activePointers.set(e.pointerId, action);
    syncTouchesFromPointers();
  });

  const releasePointer = (e) => {
    if (activePointers.has(e.pointerId)) {
      activePointers.delete(e.pointerId);
      syncTouchesFromPointers();
    }
  };
  btn.addEventListener('pointerup', releasePointer);
  btn.addEventListener('pointercancel', releasePointer);
  btn.addEventListener('lostpointercapture', releasePointer);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
});

// Global iOS Safari first-gesture WebAudio unlock
const unlockAudioOnce = () => {
  audio.unlock();
};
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

// UI Button Handlers
function toggleMute() {
  const next = !audio.isMuted();
  audio.setMuted(next);
  iconSndOn.hidden = next;
  iconSndOff.hidden = !next;
  btnMute.setAttribute('aria-pressed', String(next));
  if (!next && uiPhase === 'playing') {
    audio.unlock();
    audio.startAmbient();
  }
}

stageSelectRow.addEventListener('click', (e) => {
  const chip = e.target.closest('.stage-chip');
  if (!chip) return;
  userSelectedStage = true;
  selectedStageIndex = Number(chip.dataset.stage) || 0;
  S = createGameState({ stageIndex: selectedStageIndex });
  syncReadyModal();
  syncHud();
  renderer.render(S);
});

btnStart.addEventListener('click', () => startRun(selectedStageIndex));
btnTouchToggle.addEventListener('click', () => {
  const current = btnTouchToggle.getAttribute('aria-pressed') === 'true';
  touchOverride = !current;
  updateTouchVisibility();
});
btnMute.addEventListener('click', toggleMute);
if (btnRestart) {
  btnRestart.addEventListener('click', () => {
    audio.unlock();
    startRun(uiPhase === 'ready' ? selectedStageIndex : S.stageIndex);
  });
}
btnPause.addEventListener('click', () => {
  if (uiPhase === 'playing') setUiPhase('paused');
});
btnResume.addEventListener('click', () => setUiPhase('playing'));
btnPauseRetry.addEventListener('click', () => startRun(S.stageIndex));
btnPauseMenu.addEventListener('click', resetToTitle);
btnEndRestart.addEventListener('click', () => startRun(S.status === 'victory' ? 0 : S.stageIndex));
btnEndMenu.addEventListener('click', resetToTitle);

// Isolate developer watermark pointer/touch events so clicking opens portfolio cleanly
document.querySelectorAll('.dev-watermark').forEach((el) => {
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
    el.addEventListener(evt, (e) => e.stopPropagation());
  });
});

// Resize Handling
function resize() {
  const size = window.GamesParkLandscape
    ? window.GamesParkLandscape.getStageSize(worldEl)
    : { width: worldEl.clientWidth || window.innerWidth, height: worldEl.clientHeight || window.innerHeight };
  renderer.resize(size.width || window.innerWidth, size.height || window.innerHeight);
  updateTouchVisibility();
  renderer.render(S);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 60));
let graphicsBound = false;
function bindGraphicsQuality(reflow) {
  if (graphicsBound) return;
  if (window.GamesParkGraphics && typeof window.GamesParkGraphics.onChange === 'function') {
    graphicsBound = true;
    window.GamesParkGraphics.onChange(() => resize());
    if (reflow) resize();
  }
}
bindGraphicsQuality(false);
if (!graphicsBound) {
  window.addEventListener('DOMContentLoaded', () => bindGraphicsQuality(true), { once: true });
  window.addEventListener('load', () => bindGraphicsQuality(true), { once: true });
}

// ============================================================================
// Game-Anything v1 API (window.__GA__)
// ============================================================================
function getState() {
  return {
    phase: uiPhase,
    status: S.status === 'stage_clear' ? 'playing' : S.status,
    stageIndex: S.stageIndex,
    stageId: S.stage.id,
    stageName: S.stage.name,
    highestStage: saveData.stage,
    currentStage: saveData.currentStage,
    currentStageLabel: saveData.currentStageLabel,
    totalStages: TOTAL_STAGES,
    score: S.score,
    runes: S.runesTotal,
    bestScore: Math.max(saveData.bestScore, S.score),
    lastScore: saveData.lastScore,
    plays: saveData.plays,
    lastPlayed: saveData.lastPlayed,
    inProgress: saveData.inProgress,
    cleared: saveData.cleared,
    clearedCount: saveData.clearedCount,
    hp: S.player.hp,
    maxHp: S.player.maxHp,
    elapsedSec: Number(S.elapsedSec.toFixed(2)),
    player: {
      x: Math.round(S.player.x),
      y: Math.round(S.player.y),
      vx: Math.round(S.player.vx),
      vy: Math.round(S.player.vy),
      onGround: S.player.onGround,
      slamming: S.player.slamming,
      facing: S.player.facing,
    },
    enemiesRemaining: S.enemies.filter((e) => e.alive).length,
    bossHp: S.boss ? S.boss.hp : 0,
    checkpointActivated: S.checkpointActivated,
  };
}

window.__GA__ = {
  version: 1,
  getState,
  state: getState,
  start(opts) {
    const idx =
      typeof opts === 'number' && Number.isFinite(opts)
        ? opts
        : typeof opts === 'object' && opts !== null && typeof opts.stageIndex === 'number'
          ? opts.stageIndex
          : selectedStageIndex;
    startRun(idx);
    return getState();
  },
  reset(opts) {
    const idx =
      typeof opts === 'object' && opts !== null && typeof opts.stageIndex === 'number'
        ? opts.stageIndex
        : 0;
    selectedStageIndex = Math.max(0, Math.min(STAGES.length - 1, idx));
    resetToTitle({ preserveSelection: true });
    return getState();
  },
  status: () => (S.status === 'stage_clear' ? 'playing' : S.status),
  legalActions: () =>
    uiPhase === 'playing' && S.status === 'playing'
      ? [
          { id: 'run-right', type: 'move', label: 'Run right' },
          { id: 'jump-right', type: 'jump', label: 'Jump right' },
          { id: 'shield-slam', type: 'action', label: 'Shield Slam' },
          { id: 'axe-slash', type: 'action', label: 'Axe Slash' },
          { id: 'run-left', type: 'move', label: 'Run left' },
          { id: 'wait', type: 'wait', label: 'Idle tick', idle: true, input: { kind: 'time', everyMs: 250 } },
        ]
      : [],
  step(action) {
    const id = typeof action === 'string' ? action : action?.id;
    if (uiPhase === 'ready') startRun(selectedStageIndex);
    const inp =
      id === 'run-right'
        ? { right: true }
        : id === 'jump-right'
          ? { right: true, jump: true }
          : id === 'shield-slam'
            ? { slam: true, down: true }
            : id === 'axe-slash'
              ? { axe: true }
              : id === 'run-left'
                ? { left: true }
                : {};
    for (let i = 0; i < 15; i++) {
      const evs = stepSimulation(S, inp, FIXED_DT);
      if (evs.length) handleEvents(evs);
    }
    syncHud();
    renderer.render(S);
    return true;
  },
  progress: () => computeCampaignProgress(S),
  snapshot: () => getState(),
  restore: () => {},
  actionTags: () => [],
  phase: () => S.stage.id,
};

// ============================================================================
// Main 60 Hz Fixed-Step Loop
// ============================================================================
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
      recordProgress({ score: S.score });
    }
    syncHud();
  } else if (uiPhase === 'ready') {
    // Gentle living Nordic forest animation behind the title overlay
    S.elapsedSec += dt;
    for (const pt of S.particles) {
      if (pt.kind === 'pollen') {
        pt.age += dt;
        pt.x += pt.vx * dt;
        pt.y += Math.sin(pt.age * 1.4) * 9 * dt;
        if (pt.x > 1200) pt.x = -40;
      }
    }
  }

  renderer.render(S);
  requestAnimationFrame(loop);
}

// ============================================================================
// Lifecycle Durable Flush & IndexedDB Hydration
// ============================================================================
storage.attachLifecycleFlush(() => getFlushPayload());
storage.hydrate((recovered) => {
  saveData = normalizeSave(recovered);
  if (uiPhase === 'ready' && !userSelectedStage) {
    selectedStageIndex = Math.max(0, Math.min(STAGES.length - 1, saveData.currentStage - 1));
    S = createGameState({ stageIndex: selectedStageIndex });
  }
  syncReadyModal();
  syncHud();
  renderer.render(S);
});

// ============================================================================
// Boot Sequence
// ============================================================================
resize();
syncReadyModal();
syncHud();
setUiPhase('ready');
renderer.render(S);
window.__GA_READY__ = true;
requestAnimationFrame(loop);
