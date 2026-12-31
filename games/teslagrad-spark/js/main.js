// Teslagrad: Polarity Tower — Main Loop, Keyboard & Multi-Touch Input,
// Multi-Layer Persistence (gamespark_teslagrad_spark_save_v1), and window.__GA__ (v1).

import {
  FIXED_DT,
  TOTAL_CHAMBERS,
  CHAMBER_META,
  createGameState,
  loadChamberIntoState,
  stepSimulation,
  computeProgress,
} from './engine.js';
import { TeslaRenderer } from './renderer.js';
import { TeslaAudio } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const GAME_ID = 'teslagrad-spark';
const SAVE_KEY = 'gamespark_teslagrad_spark_save_v1';
const params = new URLSearchParams(window.location.search);
const initialSeed = Number(params.get('seed')) || 1895;

// DOM references
const canvas = document.getElementById('game-canvas');
const worldEl = document.getElementById('world');

const hudHealth = document.getElementById('hud-health');
const hudPolarity = document.getElementById('hud-polarity');
const hudScrolls = document.getElementById('hud-scrolls');
const hudScore = document.getElementById('hud-score');
const hudChamber = document.getElementById('hud-chamber');
const hudBlink = document.getElementById('hud-blink');
const stageBanner = document.getElementById('stage-banner');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');

const chamberGrid = document.getElementById('chamber-select-grid');
const readyBest = document.getElementById('ready-best');
const readyCurrent = document.getElementById('ready-current');
const readyCleared = document.getElementById('ready-cleared');
const readyPlays = document.getElementById('ready-plays');
const pauseChamberLabel = document.getElementById('pause-chamber-label');

const endRibbon = document.getElementById('end-ribbon');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endScrolls = document.getElementById('end-scrolls');

const btnStart = document.getElementById('btn-start');
const btnRestart = document.getElementById('btn-restart');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnMute = document.getElementById('btn-mute');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnPause = document.getElementById('btn-pause');

// Hide standalone Hub links when embedded inside Hub Play Theatre iframe
(function syncStandaloneHubLinks() {
  let inIframe = false;
  try { inIframe = window.self !== window.top; } catch { inIframe = true; }
  document.querySelectorAll('.standalone-hub-link').forEach((el) => {
    el.hidden = inIframe;
  });
})();
const btnResume = document.getElementById('btn-resume');
const btnPauseRetry = document.getElementById('btn-pause-retry');
const btnPauseMenu = document.getElementById('btn-pause-menu');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndMenu = document.getElementById('btn-end-menu');

const touchControls = document.getElementById('touch-controls');
const touchBtnPolarity = document.getElementById('touch-btn-polarity');
const touchPolaritySym = document.getElementById('touch-polarity-sym');
const touchBtnBlink = document.getElementById('touch-btn-blink');

const renderer = new TeslaRenderer(canvas);
const audio = new TeslaAudio();

// ============================================================================
// Persistence (gamespark_teslagrad_spark_save_v1)
// ============================================================================
function clampInt(val, lo, hi, fallback = lo) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const f = Math.floor(n);
  return f < lo ? lo : f > hi ? hi : f;
}

function getChamberLabel(stageNum) {
  const meta = CHAMBER_META[clampInt(stageNum, 1, TOTAL_CHAMBERS, 1) - 1];
  return `Chamber ${meta.code} · ${meta.name}`;
}

function normalizeSave(raw = {}) {
  const bestScore = Math.max(0, clampInt(raw.bestScore, 0, Number.MAX_SAFE_INTEGER, 0));
  let clearedStages = Array.isArray(raw.clearedStages)
    ? [...new Set(raw.clearedStages.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 0 && n < TOTAL_CHAMBERS))].sort((a, b) => a - b)
    : [];
  const rawCleared = Boolean(raw.cleared);
  if (rawCleared && !Array.isArray(raw.clearedStages)) {
    clearedStages = Array.from({ length: TOTAL_CHAMBERS }, (_, i) => i);
  }
  const clearedCount = clearedStages.length;
  const cleared = rawCleared || clearedCount >= TOTAL_CHAMBERS;

  let stage = clampInt(raw.stage, 1, TOTAL_CHAMBERS, 1);
  if (clearedStages.length > 0) {
    stage = Math.max(stage, Math.min(TOTAL_CHAMBERS, clearedStages[clearedStages.length - 1] + 2));
  }
  if (cleared) {
    stage = TOTAL_CHAMBERS;
  }

  const currentStage = raw.currentStage !== undefined && raw.currentStage !== null
    ? clampInt(raw.currentStage, 1, TOTAL_CHAMBERS, 1)
    : stage;

  const lastScore = Math.max(0, clampInt(raw.lastScore, 0, Number.MAX_SAFE_INTEGER, 0));
  const plays = Math.max(0, clampInt(raw.plays, 0, Number.MAX_SAFE_INTEGER, 0));
  const lpNum = Number(raw.lastPlayed);
  const lastPlayed = Number.isFinite(lpNum) && lpNum > 0 ? Math.floor(lpNum) : null;

  return {
    bestScore,
    stage,
    currentStage,
    currentStageLabel: getChamberLabel(currentStage),
    totalStages: TOTAL_CHAMBERS,
    cleared,
    clearedCount,
    lastScore,
    plays,
    lastPlayed,
    inProgress: Boolean(raw.inProgress),
    clearedStages,
  };
}

const storage = createGameStorage({
  gameId: GAME_ID,
  key: SAVE_KEY,
  defaults: normalizeSave({}),
  normalize: normalizeSave,
});

let saveData = storage.load();

function persistSave() {
  saveData = storage.save(saveData);
}

function recordProgress({
  stageReached = null,
  currentStage = null,
  chamberClearedIdx = null,
  towerCleared = false,
  inProgress = null,
  force = false,
} = {}) {
  let dirty = false;
  const liveScore = Math.max(0, Math.floor(Number(S.score) || 0));
  if (liveScore > saveData.bestScore) {
    saveData.bestScore = liveScore;
    dirty = true;
  }
  if (uiPhase === 'playing' || uiPhase === 'paused' || uiPhase === 'ended' || force) {
    if (liveScore !== saveData.lastScore) {
      saveData.lastScore = liveScore;
      dirty = true;
    }
  }
  if (typeof stageReached === 'number') {
    const nextUnlocked = clampInt(stageReached, 1, TOTAL_CHAMBERS, 1);
    if (nextUnlocked > saveData.stage) {
      saveData.stage = nextUnlocked;
      dirty = true;
    }
  }
  if (typeof currentStage === 'number') {
    const nextCurrent = clampInt(currentStage, 1, TOTAL_CHAMBERS, 1);
    if (nextCurrent !== saveData.currentStage) {
      saveData.currentStage = nextCurrent;
      saveData.currentStageLabel = getChamberLabel(nextCurrent);
      dirty = true;
    }
  }
  if (typeof chamberClearedIdx === 'number' && chamberClearedIdx >= 0 && chamberClearedIdx < TOTAL_CHAMBERS) {
    if (!saveData.clearedStages.includes(chamberClearedIdx)) {
      saveData.clearedStages = [...saveData.clearedStages, chamberClearedIdx].sort((a, b) => a - b);
      saveData.clearedCount = saveData.clearedStages.length;
      dirty = true;
    }
  }
  if (towerCleared) {
    if (!saveData.cleared) {
      saveData.cleared = true;
      dirty = true;
    }
    if (saveData.stage < TOTAL_CHAMBERS) {
      saveData.stage = TOTAL_CHAMBERS;
      dirty = true;
    }
  }
  if (typeof inProgress === 'boolean' && saveData.inProgress !== inProgress) {
    saveData.inProgress = inProgress;
    dirty = true;
  }
  if (dirty || force) {
    saveData.lastPlayed = Date.now();
    persistSave();
  }
}

function getLifecycleSnapshot() {
  if (uiPhase === 'playing' || uiPhase === 'paused') {
    const liveScore = Math.max(0, Math.floor(Number(S.score) || 0));
    if (liveScore > saveData.bestScore) saveData.bestScore = liveScore;
    saveData.lastScore = liveScore;
    saveData.currentStage = clampInt(S.stageIndex + 1, 1, TOTAL_CHAMBERS, 1);
    saveData.currentStageLabel = getChamberLabel(saveData.currentStage);
    saveData.inProgress = true;
    saveData.lastPlayed = Date.now();
    return saveData;
  }
  if (saveData.plays > 0 || saveData.bestScore > 0 || saveData.stage > 1 || saveData.cleared || saveData.clearedCount > 0) {
    return saveData;
  }
  return null;
}

// ============================================================================
// Core State & Input Buffers
// ============================================================================
let selectedChamber = clampInt(saveData.currentStage - 1, 0, TOTAL_CHAMBERS - 1, 0);
let S = createGameState({ seed: initialSeed, stageIndex: selectedChamber });
let uiPhase = 'ready'; // 'ready' | 'playing' | 'paused' | 'ended'
let accumulator = 0;
let lastNow = 0;
let bannerTimer = null;

const keys = { left: false, right: false, down: false, jump: false, polarity: false, blink: false };
const touches = { left: false, right: false, down: false, jump: false, polarity: false, blink: false };
const activePointers = new Map();

function haptic(ms) {
  try {
    if (window.AndroidHaptics) window.AndroidHaptics.vibrate(ms);
    else if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    // ignore
  }
}

// ============================================================================
// Chamber Select Grid & HUD Sync
// ============================================================================
function buildChamberGrid() {
  chamberGrid.replaceChildren();
  CHAMBER_META.forEach((meta, idx) => {
    const isCleared = saveData.clearedStages.includes(idx);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chamber-tile${idx === selectedChamber ? ' is-selected' : ''}`;
    btn.style.setProperty('--c-grad', meta.accentGrad);
    btn.innerHTML = `
      <span class="chamber-tile-top"><span>CHAMBER ${meta.code}</span><span>${isCleared ? '★' : ''}</span></span>
      <span class="chamber-tile-name">${meta.name}</span>
      <span class="chamber-tile-desc">${meta.subtitle}</span>
    `;
    btn.addEventListener('click', () => {
      selectedChamber = idx;
      buildChamberGrid();
      loadChamberIntoState(S, selectedChamber, { preserveScore: false });
      syncHud();
      renderer.render(S);
    });
    chamberGrid.appendChild(btn);
  });

  const hasHistory = saveData.plays > 0 || saveData.bestScore > 0 || saveData.currentStage > 1 || saveData.clearedCount > 0 || saveData.cleared;
  const selMeta = CHAMBER_META[selectedChamber] || CHAMBER_META[0];
  const curMeta = CHAMBER_META[clampInt(saveData.currentStage - 1, 0, TOTAL_CHAMBERS - 1, 0)];

  readyBest.textContent = saveData.bestScore.toLocaleString();
  if (readyCurrent) {
    readyCurrent.textContent = `Chamber ${curMeta.code}`;
    readyCurrent.title = saveData.currentStageLabel;
  }
  readyCleared.textContent = `${saveData.clearedCount} / ${TOTAL_CHAMBERS}${saveData.cleared ? ' ★' : ''}`;
  if (readyPlays) readyPlays.textContent = saveData.plays.toLocaleString();

  if (hasHistory && selectedChamber === saveData.currentStage - 1) {
    btnStart.textContent = `Continue Chamber ${selMeta.code}`;
  } else if (hasHistory || selectedChamber > 0) {
    btnStart.textContent = `Enter Chamber ${selMeta.code}`;
  } else {
    btnStart.textContent = 'Enter Tesla Tower';
  }
}

function showBanner(text) {
  if (bannerTimer) clearTimeout(bannerTimer);
  stageBanner.textContent = text;
  stageBanner.hidden = false;
  stageBanner.style.animation = 'none';
  void stageBanner.offsetWidth;
  stageBanner.style.animation = '';
  bannerTimer = setTimeout(() => {
    if (uiPhase === 'playing') stageBanner.hidden = true;
  }, 2200);
}

function syncHud() {
  const hearts = '♥'.repeat(S.health) + '♡'.repeat(Math.max(0, S.maxHealth - S.health));
  hudHealth.textContent = hearts;

  const isBlue = S.player.polarity === 'blue';
  hudPolarity.textContent = isBlue ? '− BLUE' : '+ RED';
  hudPolarity.classList.toggle('is-blue', isBlue);
  hudPolarity.classList.toggle('is-red', !isBlue);

  touchBtnPolarity.classList.toggle('is-blue', isBlue);
  touchBtnPolarity.classList.toggle('is-red', !isBlue);
  touchPolaritySym.textContent = isBlue ? '−' : '+';

  const blinkReady = S.player.blinkCooldown <= 0;
  hudBlink.textContent = blinkReady ? '⚡ BLINK' : '⚡ CHARGE';
  hudBlink.classList.toggle('is-ready', blinkReady);
  hudBlink.classList.toggle('is-cooling', !blinkReady);
  touchBtnBlink.classList.toggle('is-cooling', !blinkReady);

  const totalInChamber = S.level.scrolls.length;
  hudScrolls.textContent = `✦ ${S.chamberScrolls}/${totalInChamber}`;
  hudScore.textContent = String(S.score).padStart(6, '0');
  hudChamber.textContent = `${S.level.code} · ${S.level.name.toUpperCase()}`;
}

function clearTransientInputs() {
  keys.left = keys.right = keys.down = keys.jump = keys.polarity = keys.blink = false;
  touches.left = touches.right = touches.down = touches.jump = touches.polarity = touches.blink = false;
  activePointers.clear();
  document.querySelectorAll('.pad-btn.is-pressed').forEach((el) => el.classList.remove('is-pressed'));
}

function setUiPhase(next) {
  const prev = uiPhase;
  uiPhase = next;
  document.documentElement.dataset.gaState = next;
  overlayReady.hidden = next !== 'ready';
  overlayPause.hidden = next !== 'paused';
  overlayEnd.hidden = next !== 'ended';
  btnPause.hidden = next !== 'playing';
  if (btnRestart) btnRestart.hidden = next !== 'playing';

  if (next === 'ready') {
    audio.stopHum();
    clearTransientInputs();
    buildChamberGrid();
  } else if (next === 'paused') {
    pauseChamberLabel.textContent = `Chamber ${S.level.code} · ${S.level.name}`;
    audio.stopHum();
    if (prev === 'playing') {
      recordProgress({
        currentStage: S.stageIndex + 1,
        inProgress: true,
        force: true,
      });
    }
  } else if (next === 'playing') {
    audio.unlock();
    audio.startHum();
  } else if (next === 'ended') {
    audio.stopHum();
    clearTransientInputs();
  }
}

function openEndModal(won) {
  recordProgress({
    currentStage: S.stageIndex + 1,
    towerCleared: won,
    inProgress: false,
    force: true,
  });
  if (won) {
    endRibbon.textContent = 'CROWN SPIRE LIT!';
    endTitle.textContent = 'Tesla Tower Conquered';
    endCause.textContent = 'You mastered Red (+) and Blue (−) magnetic fields, phased through every high-voltage barrier, and awakened the Crown Dynamo!';
  } else {
    endRibbon.textContent = 'CIRCUIT SHORTED';
    endTitle.textContent = 'Dynamo Overloaded';
    endCause.textContent = `Fell inside Chamber ${S.level.code} · ${S.level.name}. Shift polarity mid-air and Blink-Dash through electric grates to reach the summit!`;
  }
  endScore.textContent = S.score.toLocaleString();
  endBest.textContent = saveData.bestScore.toLocaleString();
  endScrolls.textContent = `${S.totalScrollsCollected} / ${TOTAL_CHAMBERS * 4}`;
  setUiPhase('ended');
}

function startRun(chamberIndex = selectedChamber) {
  const idx = clampInt(chamberIndex, 0, TOTAL_CHAMBERS - 1, 0);
  selectedChamber = idx;
  S = createGameState({ seed: initialSeed, stageIndex: idx });
  saveData.plays += 1;
  saveData.currentStage = idx + 1;
  saveData.currentStageLabel = getChamberLabel(idx + 1);
  saveData.lastScore = 0;
  saveData.inProgress = true;
  saveData.lastPlayed = Date.now();
  persistSave();
  syncHud();
  setUiPhase('playing');
  showBanner(`CHAMBER ${S.level.code} · ${S.level.name}`);
  renderer.render(S);
}

function restartCurrentChamber() {
  const idx = S.stageIndex;
  loadChamberIntoState(S, idx, { preserveScore: false });
  syncHud();
  setUiPhase('playing');
  showBanner(`CHAMBER ${S.level.code} · ${S.level.name}`);
  renderer.render(S);
}

function handleEvents(events) {
  for (const ev of events) {
    switch (ev.type) {
      case 'polarity':
        audio.play('polarity', ev.polarity);
        haptic(12);
        break;
      case 'field_hum':
        audio.play('field_hum', ev.mode);
        break;
      case 'blink':
        audio.play('blink');
        haptic(18);
        break;
      case 'jump':
        audio.play('jump');
        break;
      case 'wall_jump':
        audio.play('wall_jump');
        haptic(10);
        break;
      case 'scroll':
        audio.play('scroll');
        haptic(16);
        recordProgress({ currentStage: S.stageIndex + 1, inProgress: true });
        break;
      case 'switch':
        audio.play('switch');
        haptic(20);
        break;
      case 'checkpoint':
        audio.play('checkpoint');
        haptic(18);
        recordProgress({ currentStage: S.stageIndex + 1, inProgress: true });
        break;
      case 'stun_drone':
        audio.play('stun_drone');
        haptic(14);
        break;
      case 'hurt':
        audio.play('hurt');
        haptic(40);
        break;
      case 'chamber_clear': {
        audio.play('chamber_clear');
        haptic(35);
        const nextStage = Math.min(TOTAL_CHAMBERS, ev.stageIndex + 2);
        recordProgress({
          stageReached: nextStage,
          currentStage: ev.isFinale ? TOTAL_CHAMBERS : nextStage,
          chamberClearedIdx: ev.stageIndex,
          towerCleared: Boolean(ev.isFinale),
          inProgress: !ev.isFinale,
          force: true,
        });
        if (!ev.isFinale) {
          showBanner(`CHAMBER ${S.level.code} CLEARED!`);
        }
        break;
      }
      case 'chamber_entered':
        selectedChamber = ev.stageIndex;
        recordProgress({
          stageReached: ev.stageIndex + 1,
          currentStage: ev.stageIndex + 1,
          inProgress: true,
          force: true,
        });
        showBanner(`CHAMBER ${ev.level.code} · ${ev.level.name}`);
        break;
      case 'victory':
        audio.play('victory');
        openEndModal(true);
        break;
      case 'gameover':
        audio.play('gameover');
        openEndModal(false);
        break;
      default:
        break;
    }
  }
}

// ============================================================================
// Keyboard Controls (Prevent Default on Arrow/Space)
// ============================================================================
const PREVENT_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

window.addEventListener('keydown', (e) => {
  if (PREVENT_KEYS.has(e.code)) e.preventDefault();

  if (e.code === 'Escape') {
    if (uiPhase === 'playing') setUiPhase('paused');
    else if (uiPhase === 'paused') setUiPhase('playing');
    return;
  }
  if (e.code === 'KeyM') {
    toggleMuteUi();
    return;
  }
  if (e.code === 'KeyR') {
    if (uiPhase === 'playing' || uiPhase === 'paused') {
      restartCurrentChamber();
    } else if (uiPhase === 'ended') {
      startRun(selectedChamber);
    }
    return;
  }
  if (e.code === 'Enter' && uiPhase === 'ready') {
    startRun(selectedChamber);
    return;
  }

  switch (e.code) {
    case 'ArrowLeft':
    case 'KeyA':
      keys.left = true;
      break;
    case 'ArrowRight':
    case 'KeyD':
      keys.right = true;
      break;
    case 'ArrowDown':
    case 'KeyS':
      keys.down = true;
      break;
    case 'Space':
    case 'ArrowUp':
    case 'KeyW':
      keys.jump = true;
      break;
    case 'KeyJ':
    case 'KeyE':
      keys.polarity = true;
      break;
    case 'KeyK':
    case 'KeyL':
    case 'ShiftLeft':
    case 'ShiftRight':
      keys.blink = true;
      break;
    default:
      break;
  }
}, { passive: false });

window.addEventListener('keyup', (e) => {
  switch (e.code) {
    case 'ArrowLeft':
    case 'KeyA':
      keys.left = false;
      break;
    case 'ArrowRight':
    case 'KeyD':
      keys.right = false;
      break;
    case 'ArrowDown':
    case 'KeyS':
      keys.down = false;
      break;
    case 'Space':
    case 'ArrowUp':
    case 'KeyW':
      keys.jump = false;
      break;
    case 'KeyJ':
    case 'KeyE':
      keys.polarity = false;
      break;
    case 'KeyK':
    case 'KeyL':
    case 'ShiftLeft':
    case 'ShiftRight':
      keys.blink = false;
      break;
    default:
      break;
  }
});

window.addEventListener('blur', () => {
  clearTransientInputs();
});

// ============================================================================
// Multi-Touch Virtual Controls (Auto on Touch OR width <= 960, updates on resize!)
// ============================================================================
let manualTouchOverride = null;
let lastCompactBreakpoint = window.innerWidth <= 960;

function isTouchCapable() {
  return (
    Boolean(window.GamesParkLandscape && window.GamesParkLandscape.isTouchDevice()) ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    (window.matchMedia && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches))
  );
}

function shouldAutoShowTouch() {
  return isTouchCapable() || window.innerWidth <= 960;
}

function setTouchVisible(visible, isManual = false) {
  touchControls.classList.toggle('is-visible', visible);
  if (isManual) touchControls.classList.toggle('is-forced-off', !visible);
  btnTouchToggle.setAttribute('aria-pressed', visible ? 'true' : 'false');
}

function syncTouchControlsVisibility() {
  const isCompact = window.innerWidth <= 960;
  if (isCompact !== lastCompactBreakpoint) {
    lastCompactBreakpoint = isCompact;
    manualTouchOverride = null;
  }
  const show = manualTouchOverride !== null ? manualTouchOverride : shouldAutoShowTouch();
  setTouchVisible(show);
}

function recomputeTouchFlags() {
  touches.left = false;
  touches.right = false;
  touches.down = false;
  touches.jump = false;
  touches.polarity = false;
  touches.blink = false;
  for (const action of activePointers.values()) {
    if (action in touches) touches[action] = true;
  }
}

document.querySelectorAll('.pad-btn[data-touch]').forEach((btn) => {
  const action = btn.dataset.touch;
  const press = (e) => {
    e.preventDefault();
    audio.unlock();
    haptic(10);
    try {
      btn.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
    activePointers.set(e.pointerId, action);
    btn.classList.add('is-pressed');
    recomputeTouchFlags();
  };
  const release = (e) => {
    if (activePointers.has(e.pointerId)) {
      activePointers.delete(e.pointerId);
      btn.classList.remove('is-pressed');
      recomputeTouchFlags();
    }
  };
  btn.addEventListener('pointerdown', press, { passive: false });
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('lostpointercapture', release);
});

// ============================================================================
// HUD & Modal Button Wiring
// ============================================================================
function toggleMuteUi() {
  const muted = audio.toggleMute();
  btnMute.setAttribute('aria-pressed', muted ? 'true' : 'false');
  iconSndOn.hidden = muted;
  iconSndOff.hidden = !muted;
  if (!muted && uiPhase === 'playing') {
    audio.startHum();
  }
}

btnStart.addEventListener('click', () => startRun(selectedChamber));
if (btnRestart) btnRestart.addEventListener('click', restartCurrentChamber);
btnTouchToggle.addEventListener('click', () => {
  const current = touchControls.classList.contains('is-visible');
  manualTouchOverride = !current;
  setTouchVisible(manualTouchOverride, true);
});
btnMute.addEventListener('click', toggleMuteUi);
btnPause.addEventListener('click', () => {
  if (uiPhase === 'playing') setUiPhase('paused');
});
btnResume.addEventListener('click', () => {
  if (uiPhase === 'paused') setUiPhase('playing');
});
btnPauseRetry.addEventListener('click', restartCurrentChamber);
btnPauseMenu.addEventListener('click', () => {
  selectedChamber = S.stageIndex;
  recordProgress({ currentStage: S.stageIndex + 1, inProgress: true, force: true });
  loadChamberIntoState(S, selectedChamber, { preserveScore: false });
  syncHud();
  setUiPhase('ready');
});
btnEndRestart.addEventListener('click', () => startRun(S.status === 'won' ? 0 : S.stageIndex));
btnEndMenu.addEventListener('click', () => {
  selectedChamber = S.status === 'won' ? 0 : S.stageIndex;
  loadChamberIntoState(S, selectedChamber, { preserveScore: false });
  syncHud();
  setUiPhase('ready');
});

const devWatermark = document.querySelector('.dev-watermark');
if (devWatermark) {
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evtName) => {
    devWatermark.addEventListener(evtName, (e) => {
      e.stopPropagation();
    });
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearTransientInputs();
    if (uiPhase === 'playing') {
      setUiPhase('paused');
    }
  }
});

window.addEventListener('pointerdown', () => audio.unlock(), { once: true, passive: true });
window.addEventListener('touchstart', () => audio.unlock(), { once: true, passive: true });

storage.attachLifecycleFlush(getLifecycleSnapshot);

function resize() {
  const size = window.GamesParkLandscape
    ? window.GamesParkLandscape.getStageSize(worldEl)
    : { width: worldEl.clientWidth || window.innerWidth, height: worldEl.clientHeight || window.innerHeight };
  renderer.resize(size.width || window.innerWidth, size.height || window.innerHeight);
  syncTouchControlsVisibility();
  renderer.render(S);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 60));

// ============================================================================
// window.__GA__ (v1) Automated QA & Agent Interface
// ============================================================================
function readMergedInput() {
  return {
    left: keys.left || touches.left,
    right: keys.right || touches.right,
    down: keys.down || touches.down,
    jump: keys.jump || touches.jump,
    polarity: keys.polarity || touches.polarity,
    blink: keys.blink || touches.blink,
  };
}

function getSafeStatus() {
  if (uiPhase === 'ready') return 'ready';
  if (uiPhase === 'paused') return 'paused';
  if (S.status === 'won') return 'won';
  if (S.status === 'gameover') return 'lost';
  return 'playing';
}

function getSafeState() {
  return {
    phase: uiPhase,
    status: getSafeStatus(),
    stage: S.stageIndex + 1,
    currentStage: saveData.currentStage,
    stageIndex: S.stageIndex,
    stageId: S.level.id,
    stageName: S.level.name,
    score: S.score,
    bestScore: saveData.bestScore,
    plays: saveData.plays,
    clearedCount: saveData.clearedCount,
    scrolls: S.chamberScrolls,
    totalScrolls: S.totalScrollsCollected,
    health: S.health,
    maxHealth: S.maxHealth,
    polarity: S.player.polarity,
    blinkReady: S.player.blinkCooldown <= 0,
    cleared: saveData.cleared,
    timeSec: Math.round(S.elapsedSec * 10) / 10,
    player: {
      x: Math.round(S.player.x),
      y: Math.round(S.player.y),
      vx: Math.round(S.player.vx),
      vy: Math.round(S.player.vy),
      facing: S.player.facing,
      polarity: S.player.polarity,
      onGround: S.player.onGround,
      blinking: S.player.blinkTimer > 0,
      inFieldMode: S.player.inFieldMode,
    },
  };
}

window.__GA__ = {
  version: 1,
  getState: getSafeState,
  state: getSafeState,
  status: getSafeStatus,
  start(stageIndex) {
    try {
      const targetIdx = typeof stageIndex === 'number' ? stageIndex : selectedChamber;
      startRun(targetIdx);
      return getSafeState();
    } catch {
      return getSafeState();
    }
  },
  reset(options) {
    try {
      const seed = typeof options === 'object' && options !== null ? (options.seed ?? initialSeed) : (typeof options === 'number' ? options : initialSeed);
      const stageIdx = typeof options === 'object' && options !== null && typeof options.stageIndex === 'number' ? options.stageIndex : 0;
      selectedChamber = Math.max(0, Math.min(TOTAL_CHAMBERS - 1, stageIdx | 0));
      S = createGameState({ seed, stageIndex: selectedChamber });
      syncHud();
      if (options && options.toReady) {
        setUiPhase('ready');
      } else {
        setUiPhase('playing');
      }
      renderer.render(S);
      return getSafeState();
    } catch {
      return getSafeState();
    }
  },
  legalActions() {
    if (getSafeStatus() !== 'playing') return [];
    return [
      { id: 'move-right', type: 'move', label: 'Move right' },
      { id: 'move-left', type: 'move', label: 'Move left' },
      { id: 'jump-right', type: 'jump', label: 'Jump right' },
      { id: 'toggle-polarity', type: 'ability', label: 'Toggle Red/Blue polarity' },
      { id: 'blink', type: 'ability', label: 'Blink-Dash forward' },
      { id: 'wait', type: 'wait', label: 'Idle tick', idle: true },
    ];
  },
  step(action) {
    const id = typeof action === 'string' ? action : action?.id;
    if (uiPhase === 'ready') startRun(selectedChamber);
    if (uiPhase !== 'playing') return false;

    const inp =
      id === 'move-right' || id === 'run-right' ? { right: true } :
      id === 'move-left' || id === 'run-left' ? { left: true } :
      id === 'jump' ? { jump: true } :
      id === 'jump-right' ? { right: true, jump: true } :
      id === 'toggle-polarity' || id === 'polarity' ? { polarity: true } :
      id === 'blink' || id === 'dash' ? { blink: true } :
      {};

    const ticks = (id === 'toggle-polarity' || id === 'polarity' || id === 'blink' || id === 'dash') ? 8 : 14;
    for (let i = 0; i < ticks; i++) {
      const tickInp = i === 0 ? inp : { left: Boolean(inp.left), right: Boolean(inp.right), jump: Boolean(inp.jump) };
      const evs = stepSimulation(S, tickInp, FIXED_DT);
      if (evs.length) handleEvents(evs);
    }
    syncHud();
    renderer.render(S);
    return true;
  },
  progress: () => computeProgress(S),
  snapshot: getSafeState,
  restore: () => {},
  phase: () => S.level.id,
};

// ============================================================================
// Main 60 Hz Fixed-Step Animation Loop
// ============================================================================
function animateReadyScenery(dt) {
  S.elapsedSec += dt;
  const L = S.level;
  for (const f of L.fields) {
    if (f.moveAxis === 'x' && f.moveRange) {
      const t = (Math.sin(S.elapsedSec * f.moveSpeed + (f.phase || 0)) + 1) * 0.5;
      f.curX = f.baseX + t * f.moveRange;
    } else if (f.moveAxis === 'y' && f.moveRange) {
      const t = (Math.sin(S.elapsedSec * f.moveSpeed + (f.phase || 0)) + 1) * 0.5;
      f.curY = f.baseY - t * f.moveRange;
    }
  }
  for (const dr of L.drones) {
    dr.flapPhase += dt * (dr.boss ? 11 : 14);
    dr.x += dr.dir * dr.speed * dt;
    if (dr.x <= dr.minX) { dr.x = dr.minX; dr.dir = 1; }
    if (dr.x >= dr.maxX) { dr.x = dr.maxX; dr.dir = -1; }
    dr.y = dr.baseY + Math.sin(S.elapsedSec * 2.1 + dr.minX * 0.01) * dr.ampY;
  }
}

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
    syncHud();
  } else if (uiPhase === 'ready') {
    animateReadyScenery(dt);
  }

  renderer.render(S);
  requestAnimationFrame(loop);
}

// Boot
syncTouchControlsVisibility();
resize();
buildChamberGrid();
syncHud();
setUiPhase('ready');
renderer.render(S);
void storage.hydrate((recovered) => {
  saveData = recovered;
  if (uiPhase === 'ready') {
    selectedChamber = clampInt(saveData.currentStage - 1, 0, TOTAL_CHAMBERS - 1, 0);
    loadChamberIntoState(S, selectedChamber, { preserveScore: false });
    buildChamberGrid();
    syncHud();
    renderer.render(S);
  }
});
window.__GA_READY__ = true;
requestAnimationFrame(loop);
