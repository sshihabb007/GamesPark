// SpaceShootMath main controller: fixed-step loop, keyboard & touch keypad input,
// localStorage persistence, Android haptic bridge, and window.__GA__ (v1) contract.

import {
  createInitialState,
  tickState,
  tryAnswer,
  computeProgress,
  legalActionsForState,
  applyAction,
  actionTagsForState,
} from './rules.js';
import { SpaceRenderer } from './renderer.js';
import { SoundEngine } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const STORAGE_BEST_KEY = 'spaceshootmath_best_v1';
const STORAGE_SAVE_KEY = 'gamespark_space_shoot_math_save_v1';
const TOTAL_CAMPAIGN_WAVES = 5;
const VALID_MODES = new Set(['campaign', 'endless']);
const VALID_DIFFS = new Set(['cadet', 'pilot', 'ace']);
const VALID_OPS = new Set(['mix', 'addsub', 'mul', 'div']);
const RING_CIRCUMFERENCE = 2 * Math.PI * 25;

// Parse URL params (?seed=N&fast=1)
const urlParams = new URLSearchParams(window.location.search);
const initialSeed = Number(urlParams.get('seed')) || 1042;
const isFastMode = urlParams.get('fast') === '1';

// DOM references
const canvas = document.getElementById('game-canvas');
const worldEl = document.getElementById('world');
const hudWave = document.getElementById('hud-wave');
const hudScore = document.getElementById('hud-score');
const waveProgressBar = document.getElementById('wave-progress-bar');
const waveProgressFill = document.getElementById('wave-progress-fill');
const shieldBars = document.getElementById('shield-bars');
const waveBanner = document.getElementById('wave-banner');
const answerBox = document.getElementById('answer-box');
const answerText = document.getElementById('answer-text');
const comboWrap = document.getElementById('combo-wrap');
const comboArc = document.getElementById('combo-arc');
const comboValue = document.getElementById('combo-value');
const srStatus = document.getElementById('sr-status');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');

const btnContinue = document.getElementById('btn-continue');
const btnStart = document.getElementById('btn-start');
const btnHub = document.getElementById('btn-hub');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseMenu = document.getElementById('btn-pause-menu');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndEndless = document.getElementById('btn-end-endless');
const btnEndMenu = document.getElementById('btn-end-menu');
const btnMute = document.getElementById('btn-mute');
const btnKeypad = document.getElementById('btn-keypad');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');

// Hide standalone Hub links when embedded inside Hub Play Theatre iframe
(function syncStandaloneHubLink() {
  let inIframe = false;
  try { inIframe = window.self !== window.top; } catch { inIframe = true; }
  if (btnHub) btnHub.hidden = inIframe;
  document.querySelectorAll('.standalone-hub-link').forEach((el) => {
    el.hidden = inIframe;
  });
})();

const readyBestScore = document.getElementById('ready-best-score');
const readyCurrentWave = document.getElementById('ready-current-wave');
const readyBestWave = document.getElementById('ready-best-wave');
const readyPlays = document.getElementById('ready-plays');
const endBadge = document.getElementById('end-badge');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endKills = document.getElementById('end-kills');
const endStreak = document.getElementById('end-streak');
const keypadEl = document.getElementById('touch-keypad');
const touchControlsEl = document.getElementById('touch-controls');
const touchKeypadBtn = touchControlsEl ? touchControlsEl.querySelector('[data-touch="keypad"]') : null;
const touchFireBtn = touchControlsEl ? touchControlsEl.querySelector('[data-touch="fire"]') : null;
const touchClearBtn = touchControlsEl ? touchControlsEl.querySelector('[data-touch="clear"]') : null;
const hudRightGroup = document.querySelector('.hud-right-group');
const devWatermark = document.querySelector('.dev-watermark');

document.querySelectorAll('.dev-watermark, .dev-credit a').forEach((link) => {
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
    link.addEventListener(evt, (e) => {
      e.stopPropagation();
    });
  });
});

function syncWatermarkPosition() {
  if (!devWatermark || !hudRightGroup || !worldEl) return;
  const stageTop = worldEl.getBoundingClientRect().top;
  const rightRect = hudRightGroup.getBoundingClientRect();
  if (rightRect.height > 0) {
    const clearTop = Math.max(56, Math.ceil(rightRect.bottom - stageTop + 8));
    devWatermark.style.setProperty('--wm-top', `${clearTop}px`);
  }
}

// Game subsystems
const renderer = new SpaceRenderer(canvas);
const sound = new SoundEngine();

function formatWaveLabel(wave, mode) {
  const safeWave = Math.max(1, Math.floor(Number(wave) || 1));
  if (mode === 'endless') return `Endless · Wave ${safeWave}`;
  return `Wave ${Math.min(TOTAL_CAMPAIGN_WAVES, safeWave)} / ${TOTAL_CAMPAIGN_WAVES}`;
}

const DEFAULT_SAVE = {
  bestScore: 0,
  stage: 1,
  currentStage: 1,
  currentStageLabel: formatWaveLabel(1, 'campaign'),
  bestWave: 1,
  totalStages: TOTAL_CAMPAIGN_WAVES,
  cleared: false,
  clearedCount: 0,
  lastScore: 0,
  totalDestroyed: 0,
  plays: 0,
  options: {
    mode: 'campaign',
    difficulty: 'pilot',
    opMode: 'mix',
  },
  lastPlayed: 0,
  inProgress: false,
};

function normalizeSave(raw) {
  const rawOpts = raw.options && typeof raw.options === 'object' ? raw.options : {};
  const mode = VALID_MODES.has(rawOpts.mode) ? rawOpts.mode : 'campaign';
  const difficulty = VALID_DIFFS.has(rawOpts.difficulty) ? rawOpts.difficulty : 'pilot';
  const opMode = VALID_OPS.has(rawOpts.opMode) ? rawOpts.opMode : 'mix';

  const currentStage = Math.max(1, Math.floor(Number(raw.currentStage) || 1));
  const bestWave = Math.max(
    1,
    Math.floor(Number(raw.bestWave) || 1),
    Math.floor(Number(raw.stage) || 1),
    currentStage
  );
  const cleared = Boolean(raw.cleared);
  const clearedCount = Math.max(
    0,
    Math.floor(Number(raw.clearedCount) || 0),
    cleared ? TOTAL_CAMPAIGN_WAVES : 0
  );
  const lastScore = Math.max(0, Math.floor(Number(raw.lastScore) || 0));
  const bestScore = Math.max(0, Math.floor(Number(raw.bestScore) || 0), lastScore);
  const totalDestroyed = Math.max(0, Math.floor(Number(raw.totalDestroyed) || 0));
  const plays = Math.max(0, Math.floor(Number(raw.plays) || 0));
  const lastPlayed = Math.max(0, Math.floor(Number(raw.lastPlayed) || 0));

  return {
    bestScore,
    stage: bestWave,
    currentStage,
    currentStageLabel: formatWaveLabel(currentStage, mode),
    bestWave,
    totalStages: TOTAL_CAMPAIGN_WAVES,
    cleared,
    clearedCount,
    lastScore,
    totalDestroyed,
    plays,
    options: { mode, difficulty, opMode },
    lastPlayed,
    inProgress: Boolean(raw.inProgress),
  };
}

const storage = createGameStorage({
  gameId: 'space-shoot-math',
  key: STORAGE_SAVE_KEY,
  defaults: DEFAULT_SAVE,
  normalize: normalizeSave,
});

function readLegacyBest() {
  const raw = storage.readRaw(STORAGE_BEST_KEY);
  const v = parseInt(raw || '0', 10);
  return Number.isFinite(v) && v > 0 ? v : 0;
}

let saveData = storage.load();
const initialLegacyBest = readLegacyBest();
if (initialLegacyBest > saveData.bestScore) {
  saveData.bestScore = initialLegacyBest;
}

const options = {
  mode: saveData.options.mode,
  difficulty: saveData.options.difficulty,
  opMode: saveData.options.opMode,
};

let S = createInitialState(initialSeed, options);
let uiPhase = 'ready'; // 'ready' | 'playing' | 'paused' | 'ended'
let inputBuffer = '';
let lastComboShown = 1;
let lastWaveBannerWave = 0;
let bestScore = saveData.bestScore;
let rafId = 0;
let lastFrameMs = 0;
let hitFlashTimer = 0;
let wrongFlashTimer = 0;
let targetedAsteroidId = null;
const dpadHeld = { left: false, right: false, up: false, down: false };
let clearHoldTimer = null;
let clearHoldFired = false;

function persistSave() {
  saveData.options = {
    mode: options.mode,
    difficulty: options.difficulty,
    opMode: options.opMode,
  };
  saveData = storage.save(saveData);
  bestScore = saveData.bestScore;
  if (bestScore > 0) {
    storage.writeRaw(STORAGE_BEST_KEY, String(bestScore));
  }
}

function saveBestScore(val) {
  const safeVal = Math.max(0, Math.floor(Number(val) || 0));
  const isNew = safeVal > bestScore;
  if (isNew) {
    bestScore = safeVal;
    saveData.bestScore = safeVal;
    storage.writeRaw(STORAGE_BEST_KEY, String(bestScore));
  }
  return isNew;
}

function syncProgressFromState({ inProgress, touch = true, waveOverride } = {}) {
  const activeWave = Math.max(1, Math.floor(Number(waveOverride ?? S.wave) || 1));
  if (S.score > saveData.bestScore) {
    saveData.bestScore = Math.floor(S.score);
    bestScore = saveData.bestScore;
    storage.writeRaw(STORAGE_BEST_KEY, String(bestScore));
  }
  saveData.currentStage = activeWave;
  saveData.currentStageLabel = formatWaveLabel(activeWave, S.mode);
  saveData.bestWave = Math.max(saveData.bestWave, S.wave, activeWave);
  saveData.stage = saveData.bestWave;
  saveData.lastScore = Math.max(0, Math.floor(S.score || 0));
  saveData.options = {
    mode: options.mode,
    difficulty: options.difficulty,
    opMode: options.opMode,
  };
  if (typeof inProgress === 'boolean') saveData.inProgress = inProgress;
  if (touch) saveData.lastPlayed = Date.now();
  return saveData;
}

function persistProgressThrottled() {
  storage.saveThrottled(() => {
    if (uiPhase !== 'playing' && uiPhase !== 'paused') return null;
    return syncProgressFromState({ inProgress: true, touch: true });
  }, 1500);
}

function getContinueWave() {
  return options.mode === 'campaign'
    ? Math.max(1, Math.min(TOTAL_CAMPAIGN_WAVES, saveData.currentStage))
    : Math.max(1, saveData.currentStage);
}

function canContinueRun() {
  return saveData.currentStage > 1 || saveData.inProgress;
}

function syncOptionPills() {
  document.querySelectorAll('[data-opt-mode]').forEach((b) => {
    b.classList.toggle('is-selected', b.getAttribute('data-opt-mode') === options.mode);
  });
  document.querySelectorAll('[data-opt-diff]').forEach((b) => {
    b.classList.toggle('is-selected', b.getAttribute('data-opt-diff') === options.difficulty);
  });
  document.querySelectorAll('[data-opt-op]').forEach((b) => {
    b.classList.toggle('is-selected', b.getAttribute('data-opt-op') === options.opMode);
  });
}

function refreshReadyUi() {
  syncOptionPills();
  readyBestScore.textContent = bestScore.toLocaleString();
  if (readyCurrentWave) {
    readyCurrentWave.textContent = formatWaveLabel(saveData.currentStage, options.mode);
  }
  if (readyBestWave) {
    readyBestWave.textContent = String(saveData.bestWave);
  }
  if (readyPlays) {
    readyPlays.textContent = saveData.plays.toLocaleString();
  }

  const showContinue = canContinueRun();
  if (btnContinue) {
    btnContinue.hidden = !showContinue;
    if (showContinue) {
      btnContinue.textContent = `Continue Wave ${getContinueWave()}`;
    }
  }
  if (showContinue) {
    btnStart.textContent = 'New Mission (Wave 1)';
    btnStart.classList.remove('btn-primary');
    btnStart.classList.add('btn-secondary');
  } else {
    btnStart.textContent = 'Launch Mission';
    btnStart.classList.add('btn-primary');
    btnStart.classList.remove('btn-secondary');
  }
}

function haptic(kind) {
  try {
    if (window.AndroidHaptics) {
      if (kind === 'key') window.AndroidHaptics.vibrate(12);
      else if (kind === 'laser') window.AndroidHaptics.vibrate(24);
      else if (kind === 'impact') window.AndroidHaptics.vibrate(65);
    } else if (navigator.vibrate) {
      if (kind === 'key') navigator.vibrate(10);
      else if (kind === 'laser') navigator.vibrate(20);
      else if (kind === 'impact') navigator.vibrate([45, 30, 55]);
    }
  } catch {
    // Ignore unsupported vibration
  }
}

function detectTouchDefault() {
  const coarse = window.matchMedia && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches);
  const touchCapable = 'ontouchstart' in window || (navigator.maxTouchPoints && navigator.maxTouchPoints > 0);
  const narrow = window.innerWidth <= 720;
  const androidApp = Boolean(window.AndroidHaptics);
  return coarse || touchCapable || narrow || androidApp;
}

function setKeypadVisible(visible, isManual = false) {
  const show = Boolean(visible);
  document.body.classList.toggle('keypad-open', show);
  if (isManual) document.body.classList.toggle('keypad-forced-off', !show);
  btnKeypad.setAttribute('aria-pressed', String(show));
  if (touchKeypadBtn) {
    touchKeypadBtn.setAttribute('aria-pressed', String(show));
    touchKeypadBtn.classList.toggle('is-active', show);
  }
  requestAnimationFrame(() => resizeWorld());
}

function resizeWorld() {
  const rect = worldEl.getBoundingClientRect();
  renderer.resize(rect.width || window.innerWidth, rect.height || window.innerHeight);
  renderer.render(S, 0, { targetedId: targetedAsteroidId });
  syncWatermarkPosition();
}

function setUiPhase(next) {
  const prev = uiPhase;
  uiPhase = next;
  document.documentElement.dataset.gaState = next;
  document.body.classList.toggle('modal-open', next !== 'playing');
  overlayReady.hidden = next !== 'ready';
  overlayPause.hidden = next !== 'paused';
  overlayEnd.hidden = next !== 'ended';
  btnPause.hidden = next !== 'playing';
  if (btnRestart) btnRestart.hidden = next !== 'playing';
  if (next === 'ready') {
    targetedAsteroidId = null;
    refreshReadyUi();
  } else if (next === 'paused' && prev === 'playing') {
    syncProgressFromState({ inProgress: true, touch: true });
    persistSave();
  } else if (next === 'playing') {
    window.GamesParkLandscape?.refresh?.();
  }
  syncWatermarkPosition();
  requestAnimationFrame(() => resizeWorld());
}

function showWaveToast(wave) {
  if (isFastMode) return;
  waveBanner.textContent = S.mode === 'campaign'
    ? `WAVE ${wave} / ${S.totalWaves}`
    : `WAVE ${wave}`;
  waveBanner.hidden = false;
  waveBanner.style.animation = 'none';
  void waveBanner.offsetWidth;
  waveBanner.style.animation = '';
  window.setTimeout(() => {
    if (uiPhase === 'playing') waveBanner.hidden = true;
  }, 1550);
}

function syncAnswerBox() {
  answerText.textContent = inputBuffer;
  answerBox.classList.toggle('has-value', inputBuffer.length > 0);
}

function syncHud() {
  hudWave.textContent = S.mode === 'campaign'
    ? `WAVE ${S.wave} / ${S.totalWaves}`
    : `WAVE ${S.wave}`;
  hudScore.textContent = S.score.toLocaleString();

  const wavePct = Math.round(Math.min(100, (S.waveKills / Math.max(1, S.waveTarget)) * 100));
  waveProgressFill.style.width = `${wavePct}%`;
  waveProgressBar.setAttribute('aria-valuenow', String(wavePct));

  // Shields
  const segs = shieldBars.querySelectorAll('.shield-seg');
  segs.forEach((seg, idx) => {
    seg.classList.toggle('is-on', idx < S.shields);
  });
  shieldBars.classList.toggle('is-critical', S.shields === 1);
  shieldBars.setAttribute('aria-label', `Orbital shields: ${S.shields} of ${S.maxShields}`);

  // Combo ring & decay arc
  comboValue.textContent = `×${S.combo}`;
  comboWrap.setAttribute('aria-label', `Combo multiplier ${S.combo}x`);
  const frac = S.comboTimerMs > 0 ? Math.max(0, Math.min(1, S.comboTimerMs / Math.max(1, S.comboDurationMs))) : 0;
  comboArc.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - frac));

  if (S.combo > lastComboShown) {
    comboWrap.classList.remove('is-bump');
    void comboWrap.offsetWidth;
    comboWrap.classList.add('is-bump');
  }
  lastComboShown = S.combo;
}

function handleGameEvents(events) {
  if (!events || !events.length) return;
  renderer.ingestEvents(events);
  let scoreIncreased = false;
  for (const ev of events) {
    if (ev.kind === 'laser') {
      sound.playLaser(ev.combo);
      haptic('laser');
      srStatus.textContent = `${ev.expression} equals ${ev.answer}, plus ${ev.points} points`;
      saveData.totalDestroyed += 1;
      if (S.score > bestScore) {
        saveBestScore(S.score);
      }
      scoreIncreased = true;
    } else if (ev.kind === 'explode') {
      sound.playExplode(ev.asteroidKind === 'golden');
    } else if (ev.kind === 'impact') {
      sound.playImpact();
      haptic('impact');
      srStatus.textContent = `Shield hit! ${ev.shields} shields remaining.`;
    } else if (ev.kind === 'wave_clear') {
      sound.playWaveClear();
      lastWaveBannerWave = ev.wave;
      if (S.mode === 'campaign') {
        saveData.clearedCount = Math.max(saveData.clearedCount, Math.min(TOTAL_CAMPAIGN_WAVES, ev.wave - 1));
      }
      syncProgressFromState({ inProgress: true, touch: true });
      persistSave();
      showWaveToast(ev.wave);
    } else if (ev.kind === 'victory') {
      sound.playVictory();
      presentEndScreen();
    } else if (ev.kind === 'defeat') {
      sound.playDefeat();
      presentEndScreen();
    } else if (ev.kind === 'miss') {
      sound.playMiss();
      triggerWrongFlash();
    }
  }
  if (scoreIncreased && uiPhase === 'playing' && S.status === 'playing') {
    persistProgressThrottled();
  }
}

function triggerHitFlash() {
  answerBox.classList.remove('is-wrong');
  answerBox.classList.add('is-hit');
  clearTimeout(hitFlashTimer);
  hitFlashTimer = setTimeout(() => answerBox.classList.remove('is-hit'), 200);
}

function triggerWrongFlash() {
  answerBox.classList.remove('is-hit');
  answerBox.classList.remove('is-wrong');
  void answerBox.offsetWidth;
  answerBox.classList.add('is-wrong');
  clearTimeout(wrongFlashTimer);
  wrongFlashTimer = setTimeout(() => answerBox.classList.remove('is-wrong'), 280);
}

function presentEndScreen() {
  const isNewBest = saveBestScore(S.score);
  const won = S.status === 'won';
  if (won && S.mode === 'campaign') {
    saveData.cleared = true;
    saveData.clearedCount = TOTAL_CAMPAIGN_WAVES;
    saveData.bestWave = Math.max(saveData.bestWave, TOTAL_CAMPAIGN_WAVES);
    saveData.stage = saveData.bestWave;
    syncProgressFromState({ waveOverride: 1, inProgress: false, touch: true });
  } else {
    syncProgressFromState({ waveOverride: S.wave, inProgress: S.wave > 1, touch: true });
  }
  persistSave();

  endBadge.textContent = won
    ? (isNewBest ? 'MISSION COMPLETE · NEW BEST!' : 'MISSION COMPLETE')
    : (isNewBest ? 'SHIELD FAILURE · NEW BEST!' : 'SHIELD FAILURE');
  endTitle.textContent = won ? 'Orbit Secured' : 'Atmosphere Breached';
  endCause.textContent = won
    ? `All ${S.totalWaves} waves neutralized! Earth's upper atmosphere is safe.`
    : (S.lastImpactCause || "Earth's orbital shields dropped to zero.");
  endScore.textContent = S.score.toLocaleString();
  endBest.textContent = bestScore.toLocaleString();
  endKills.textContent = String(S.totalKills);
  endStreak.textContent = `${S.maxStreak} (×${Math.min(8, 1 + Math.floor(S.maxStreak / 2))})`;
  btnEndEndless.hidden = !(won && S.mode === 'campaign');
  setUiPhase('ended');
}

function resetToReady() {
  if (uiPhase === 'playing' || uiPhase === 'paused') {
    syncProgressFromState({ inProgress: true, touch: true });
    persistSave();
  }
  S = createInitialState(initialSeed, options);
  inputBuffer = '';
  lastComboShown = 1;
  renderer.clearVfx();
  syncAnswerBox();
  syncHud();
  setUiPhase('ready');
}
function startNewRun({ seed = Date.now() & 0xfffffff, overrideMode, startWave = 1 } = {}) {
  if (overrideMode) options.mode = overrideMode;
  sound.unlock();
  S = createInitialState(seed, { ...options, startWave });
  saveData.plays += 1;
  syncProgressFromState({ waveOverride: S.wave, inProgress: true, touch: true });
  persistSave();
  inputBuffer = '';
  lastComboShown = 1;
  lastWaveBannerWave = S.wave;
  renderer.clearVfx();
  syncAnswerBox();
  syncHud();
  setUiPhase('playing');
  showWaveToast(S.wave);
}

function pushDigit(digit) {
  if (uiPhase !== 'playing' || S.status !== 'playing') return;
  if (inputBuffer.length >= 3) {
    inputBuffer = '';
  }
  inputBuffer += digit;
  syncAnswerBox();
  sound.playKey();
  haptic('key');

  // Instant auto-fire on exact match with any active asteroid!
  const res = tryAnswer(S, inputBuffer, { manualSubmit: false });
  if (res.matched) {
    handleGameEvents(S.events);
    triggerHitFlash();
    // Briefly show the matched number (matching Screenshot 2!) before clearing for the next shot
    const matchedStr = inputBuffer;
    setTimeout(() => {
      if (inputBuffer === matchedStr) {
        inputBuffer = '';
        syncAnswerBox();
      }
    }, 115);
    syncHud();
  }
}

function backspaceDigit() {
  if (uiPhase !== 'playing' || !inputBuffer.length) return;
  inputBuffer = inputBuffer.slice(0, -1);
  syncAnswerBox();
  sound.playKey();
  haptic('key');
}

function clearDigits() {
  if (uiPhase !== 'playing') return;
  inputBuffer = '';
  syncAnswerBox();
  haptic('key');
}

function submitBuffer() {
  if (uiPhase !== 'playing' || !inputBuffer.length) return;
  const res = tryAnswer(S, inputBuffer, { manualSubmit: true });
  handleGameEvents(S.events);
  if (res.matched) {
    triggerHitFlash();
  }
  inputBuffer = '';
  syncAnswerBox();
  syncHud();
}

// ==========================================================================
// Phone MOBA 4-Way Left Circle D-Pad (Aim / Target-Lock) & Right Action Arc
// ==========================================================================
function getActiveMeteors() {
  return S.asteroids.filter((a) => a.state === 'active');
}

function bearingToAsteroid(a) {
  const dx = a.x - 0.5;
  const dy = Math.max(0.05, 0.87 - a.y);
  return Math.max(-1.05, Math.min(1.05, Math.atan2(dx, dy)));
}

function getLockedAsteroid() {
  if (targetedAsteroidId == null) return null;
  const found = S.asteroids.find((a) => a.id === targetedAsteroidId && a.state === 'active');
  if (!found) {
    targetedAsteroidId = null;
    return null;
  }
  return found;
}

function selectTargetByDirection(dir) {
  if (uiPhase !== 'playing' || S.status !== 'playing') return null;
  const active = getActiveMeteors();
  if (!active.length) {
    targetedAsteroidId = null;
    return null;
  }
  const current = getLockedAsteroid();
  let chosen = null;

  if (dir === 'left' || dir === 'right') {
    const sorted = active.slice().sort((a, b) => a.x - b.x || b.y - a.y);
    if (!current) {
      chosen = dir === 'left' ? sorted[0] : sorted[sorted.length - 1];
    } else {
      const idx = sorted.findIndex((a) => a.id === current.id);
      const nextIdx =
        dir === 'left'
          ? (idx <= 0 ? sorted.length - 1 : idx - 1)
          : (idx >= sorted.length - 1 ? 0 : idx + 1);
      chosen = sorted[nextIdx];
    }
  } else if (dir === 'up') {
    const sorted = active.slice().sort((a, b) => a.y - b.y || Math.abs(a.x - 0.5) - Math.abs(b.x - 0.5));
    if (!current) {
      chosen = sorted[0];
    } else {
      const idx = sorted.findIndex((a) => a.id === current.id);
      chosen = sorted[(idx + 1) % sorted.length];
    }
  } else if (dir === 'down') {
    const sorted = active.slice().sort((a, b) => b.y - a.y || Math.abs(a.x - 0.5) - Math.abs(b.x - 0.5));
    chosen = sorted[0];
  }

  if (chosen) {
    targetedAsteroidId = chosen.id;
    S.ship.targetAngle = bearingToAsteroid(chosen);
    haptic('key');
  }
  return chosen;
}

function updateDpadTurretAndLock(dtSec) {
  if (uiPhase !== 'playing' || S.status !== 'playing') return;
  const dpadVec =
    window.GamesParkLandscape && typeof window.GamesParkLandscape.getDpadVector === 'function'
      ? window.GamesParkLandscape.getDpadVector()
      : null;
  const active = getActiveMeteors();

  if (dpadVec && dpadVec.active && dpadVec.mag > 0.1) {
    const desiredAngle = Math.max(-1.05, Math.min(1.05, dpadVec.x * 1.05));
    S.ship.targetAngle += (desiredAngle - S.ship.targetAngle) * Math.min(1, dtSec * 14);
    if (active.length) {
      let best = null;
      let bestScore = Infinity;
      const preferY = 0.42 + dpadVec.y * 0.34;
      for (let i = 0; i < active.length; i++) {
        const a = active[i];
        const angDiff = Math.abs(bearingToAsteroid(a) - S.ship.targetAngle);
        const yDiff = Math.abs(a.y - preferY) * 0.45;
        const score = angDiff + yDiff;
        if (score < bestScore) {
          bestScore = score;
          best = a;
        }
      }
      if (best) {
        targetedAsteroidId = best.id;
      }
    }
    return;
  }

  const heldX = (dpadHeld.right ? 1 : 0) - (dpadHeld.left ? 1 : 0);
  if (heldX !== 0) {
    S.ship.targetAngle = Math.max(-1.05, Math.min(1.05, S.ship.targetAngle + heldX * dtSec * 2.2));
  }

  const locked = getLockedAsteroid();
  if (locked) {
    S.ship.targetAngle = bearingToAsteroid(locked);
  }
}

function fireMobaAction() {
  if (uiPhase !== 'playing' || S.status !== 'playing') return;
  sound.unlock();

  if (inputBuffer.length > 0) {
    submitBuffer();
    return;
  }

  let target = getLockedAsteroid();
  if (!target) {
    const active = getActiveMeteors();
    if (active.length) {
      target = active.reduce((best, a) => {
        const diff = Math.abs(bearingToAsteroid(a) - S.ship.angle);
        const bestDiff = Math.abs(bearingToAsteroid(best) - S.ship.angle);
        return diff < bestDiff ? a : best;
      }, active[0]);
      targetedAsteroidId = target.id;
    }
  }

  if (target) {
    const angle = bearingToAsteroid(target);
    S.ship.targetAngle = angle;
    S.ship.angle = angle;
    S.ship.recoil = 0.72;
    renderer.fireQuickPulse(angle, { x: target.x, y: target.y });
  } else {
    S.ship.recoil = 0.6;
    renderer.fireQuickPulse(S.ship.angle, null);
  }
  sound.playLaser(1);
  haptic('laser');
}

if (touchControlsEl) {
  ['left', 'right', 'up', 'down'].forEach((dir) => {
    const btn = touchControlsEl.querySelector(`[data-touch="${dir}"]`);
    if (!btn) return;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sound.unlock();
      dpadHeld[dir] = true;
      btn.classList.add('is-pressed');
      selectTargetByDirection(dir);
    });
    const release = () => {
      dpadHeld[dir] = false;
      btn.classList.remove('is-pressed');
    };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
  });

  if (touchFireBtn) {
    touchFireBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sound.unlock();
      touchFireBtn.classList.add('is-pressed');
      fireMobaAction();
    });
    const releaseFire = () => touchFireBtn.classList.remove('is-pressed');
    touchFireBtn.addEventListener('pointerup', releaseFire);
    touchFireBtn.addEventListener('pointercancel', releaseFire);
  }

  if (touchClearBtn) {
    touchClearBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sound.unlock();
      touchClearBtn.classList.add('is-pressed');
      clearHoldFired = false;
      clearTimeout(clearHoldTimer);
      clearHoldTimer = setTimeout(() => {
        clearHoldFired = true;
        clearDigits();
      }, 340);
    });
    const releaseClear = (e) => {
      touchClearBtn.classList.remove('is-pressed');
      clearTimeout(clearHoldTimer);
      if (e.type === 'pointerup' && !clearHoldFired) {
        if (inputBuffer.length > 0) {
          backspaceDigit();
        } else {
          targetedAsteroidId = null;
          haptic('key');
        }
      }
      clearHoldFired = false;
    };
    touchClearBtn.addEventListener('pointerup', releaseClear);
    touchClearBtn.addEventListener('pointercancel', releaseClear);
  }

  if (touchKeypadBtn) {
    touchKeypadBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sound.unlock();
      touchKeypadBtn.classList.add('is-pressed');
      setKeypadVisible(!document.body.classList.contains('keypad-open'), true);
      haptic('key');
    });
    const releaseKp = () => touchKeypadBtn.classList.remove('is-pressed');
    touchKeypadBtn.addEventListener('pointerup', releaseKp);
    touchKeypadBtn.addEventListener('pointercancel', releaseKp);
  }
}

// ==========================================================================
// Event Wiring (Keyboard, Keypad, Option Pills, Pause/Resume, Android Back)
// ==========================================================================
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  if (e.key === 'Escape') {
    if (uiPhase === 'playing') {
      e.preventDefault();
      setUiPhase('paused');
    } else if (uiPhase === 'paused') {
      e.preventDefault();
      setUiPhase('playing');
    }
    return;
  }

  if (e.key.toLowerCase() === 'm') {
    toggleMute();
    return;
  }

  if (uiPhase === 'ready' && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    if (canContinueRun()) {
      startNewRun({ startWave: getContinueWave() });
    } else {
      startNewRun({ startWave: 1 });
    }
    return;
  }

  if (uiPhase === 'paused' && e.key.toLowerCase() === 'r') {
    e.preventDefault();
    resetToReady();
    return;
  }

  if (uiPhase === 'ended' && e.key.toLowerCase() === 'r') {
    e.preventDefault();
    resetToReady();
    return;
  }

  if (uiPhase !== 'playing') return;

  if (e.key >= '0' && e.key <= '9') {
    e.preventDefault();
    pushDigit(e.key);
  } else if (e.key === 'Backspace') {
    e.preventDefault();
    backspaceDigit();
  } else if (e.key === 'Delete') {
    e.preventDefault();
    clearDigits();
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    submitBuffer();
  }
});

// Unlock Web Audio on first user touch/pointer gesture (iOS Safari)
window.addEventListener('pointerdown', () => sound.unlock(), { once: true, passive: true });
window.addEventListener('touchstart', () => sound.unlock(), { once: true, passive: true });

const activeKeypadPointers = new Map();
function clearKeypadPressed() {
  activeKeypadPointers.clear();
  keypadEl.querySelectorAll('.kp-btn.is-pressed').forEach((b) => b.classList.remove('is-pressed'));
  dpadHeld.left = false;
  dpadHeld.right = false;
  dpadHeld.up = false;
  dpadHeld.down = false;
  clearTimeout(clearHoldTimer);
  clearHoldFired = false;
  if (touchControlsEl) {
    touchControlsEl.querySelectorAll('.pad-btn.is-pressed').forEach((b) => b.classList.remove('is-pressed'));
  }
}

keypadEl.addEventListener('pointerdown', (e) => {
  const btn = e.target.closest('[data-key]');
  if (!btn) return;
  e.preventDefault();
  sound.unlock();
  try { btn.setPointerCapture?.(e.pointerId); } catch {}
  activeKeypadPointers.set(e.pointerId, btn);
  btn.classList.add('is-pressed');
  const k = btn.getAttribute('data-key');
  if (k === 'backspace') backspaceDigit();
  else if (k === 'clear') clearDigits();
  else if (k >= '0' && k <= '9') pushDigit(k);
});

const releaseKeypadPointer = (e) => {
  const btn = activeKeypadPointers.get(e.pointerId);
  if (!btn) return;
  activeKeypadPointers.delete(e.pointerId);
  btn.classList.remove('is-pressed');
};
keypadEl.addEventListener('pointerup', releaseKeypadPointer);
keypadEl.addEventListener('pointercancel', releaseKeypadPointer);
keypadEl.querySelectorAll('[data-key]').forEach((btn) => {
  btn.addEventListener('lostpointercapture', releaseKeypadPointer);
});
window.addEventListener('pointerup', releaseKeypadPointer);
window.addEventListener('pointercancel', releaseKeypadPointer);
window.addEventListener('blur', clearKeypadPressed);

// Option pills on Ready overlay
function bindOptionGroup(selector, attr, key) {
  document.querySelectorAll(selector).forEach((btn) => {
    btn.addEventListener('click', () => {
      options[key] = btn.getAttribute(attr);
      saveData.options = { ...options };
      persistSave();
      refreshReadyUi();
    });
  });
}
bindOptionGroup('[data-opt-mode]', 'data-opt-mode', 'mode');
bindOptionGroup('[data-opt-diff]', 'data-opt-diff', 'difficulty');
bindOptionGroup('[data-opt-op]', 'data-opt-op', 'opMode');

function toggleMute() {
  sound.setMuted(!sound.isMuted());
  const muted = sound.isMuted();
  iconSoundOn.hidden = muted;
  iconSoundOff.hidden = !muted;
  btnMute.setAttribute('aria-pressed', String(muted));
}

if (btnContinue) {
  btnContinue.addEventListener('click', () => startNewRun({ startWave: getContinueWave() }));
}
btnStart.addEventListener('click', () => startNewRun({ startWave: 1 }));
if (btnRestart) {
  btnRestart.addEventListener('click', () => startNewRun({ startWave: 1 }));
}
btnPause.addEventListener('click', () => {
  if (uiPhase === 'playing') setUiPhase('paused');
});
btnResume.addEventListener('click', () => {
  if (uiPhase === 'paused') setUiPhase('playing');
});
btnPauseRestart.addEventListener('click', () => resetToReady());
btnPauseMenu.addEventListener('click', () => resetToReady());
btnEndRestart.addEventListener('click', () => startNewRun());
btnEndEndless.addEventListener('click', () => startNewRun({ overrideMode: 'endless' }));
btnEndMenu.addEventListener('click', () => {
  S = createInitialState(initialSeed, options);
  inputBuffer = '';
  syncAnswerBox();
  syncHud();
  setUiPhase('ready');
});
btnMute.addEventListener('click', toggleMute);
btnKeypad.addEventListener('click', () => {
  setKeypadVisible(!document.body.classList.contains('keypad-open'), true);
});
answerBox.addEventListener('click', () => {
  if (!document.body.classList.contains('keypad-open')) setKeypadVisible(true, true);
});

// Android Hardware Back Button Bridge (called by MainActivity.java)
window.__SSM_ANDROID_BACK__ = () => {
  if (uiPhase === 'playing') {
    setUiPhase('paused');
    return 'handled';
  }
  if (uiPhase === 'paused') {
    setUiPhase('playing');
    return 'handled';
  }
  if (uiPhase === 'ended') {
    setUiPhase('ready');
    return 'handled';
  }
  return 'exit';
};

// Auto-pause if browser tab or Android app goes into background
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearKeypadPressed();
    if (uiPhase === 'playing') {
      setUiPhase('paused');
    }
  }
});

storage.attachLifecycleFlush(() => {
  if (uiPhase === 'playing' || uiPhase === 'paused') {
    return syncProgressFromState({ inProgress: true, touch: true });
  }
  return saveData.lastPlayed > 0 || saveData.plays > 0 || saveData.bestScore > 0 ? saveData : null;
});

window.addEventListener('resize', resizeWorld);
let graphicsBound = false;
function bindGraphicsQuality(reflow) {
  if (graphicsBound) return;
  if (window.GamesParkGraphics && typeof window.GamesParkGraphics.onChange === 'function') {
    graphicsBound = true;
    window.GamesParkGraphics.onChange(() => resizeWorld());
    if (reflow) resizeWorld();
  }
}
bindGraphicsQuality(false);
if (!graphicsBound) {
  window.addEventListener('DOMContentLoaded', () => bindGraphicsQuality(true), { once: true });
  window.addEventListener('load', () => bindGraphicsQuality(true), { once: true });
}

// ==========================================================================
// Game-Anything v1 API (window.__GA__)
// ==========================================================================
const clone = (obj) => JSON.parse(JSON.stringify(obj));

window.__GA__ = {
  version: 1,
  reset(seed) {
    const s = typeof seed === 'object' && seed !== null ? (seed.seed ?? 1) : (seed ?? 1);
    S = createInitialState(s, options);
    inputBuffer = '';
    lastComboShown = 1;
    renderer.clearVfx();
    syncAnswerBox();
    syncHud();
    setUiPhase('playing');
  },
  state: () => clone(S),
  status: () => S.status,
  legalActions: () => clone(legalActionsForState(S)),
  step(action) {
    if (uiPhase === 'ready') setUiPhase('playing');
    const ok = applyAction(S, action);
    if (ok) {
      handleGameEvents(S.events);
      syncHud();
    }
    return ok;
  },
  progress: () => computeProgress(S),
  snapshot: () => clone(S),
  restore(snap) {
    S = clone(snap);
    syncHud();
    if (S.status === 'playing') setUiPhase('playing');
    else presentEndScreen();
  },
  actionTags: (action) => actionTagsForState(S, action),
  phase: () => `wave-${S.wave}`,
};

// ==========================================================================
// Main 60 FPS Animation Loop
// ==========================================================================
function frame(now) {
  if (!lastFrameMs) lastFrameMs = now;
  const dtMs = Math.min(50, Math.max(0, now - lastFrameMs));
  lastFrameMs = now;

  if (uiPhase === 'playing' && S.status === 'playing') {
    const evs = tickState(S, dtMs);
    if (evs.length) handleGameEvents(evs);
    updateDpadTurretAndLock(dtMs / 1000);
    syncHud();
  } else if (uiPhase === 'ready') {
    // Gentle idle star twinkle clock on title screen
    S.timeMs += dtMs;
  }

  renderer.render(S, dtMs / 1000, { targetedId: targetedAsteroidId });
  rafId = requestAnimationFrame(frame);
}

// Boot
setKeypadVisible(detectTouchDefault());
resizeWorld();
syncAnswerBox();
syncHud();
setUiPhase('ready');
renderer.render(S, 0, { targetedId: targetedAsteroidId });
window.__GA_READY__ = true;
rafId = requestAnimationFrame(frame);

// Async IndexedDB hydration (recovers richer/fresher progress if localStorage was cleared)
storage.hydrate((recovered) => {
  saveData = recovered;
  const legacyBest = readLegacyBest();
  if (legacyBest > saveData.bestScore) {
    saveData.bestScore = legacyBest;
  }
  bestScore = saveData.bestScore;
  if (bestScore > 0) {
    storage.writeRaw(STORAGE_BEST_KEY, String(bestScore));
  }
  if (uiPhase === 'ready') {
    options.mode = saveData.options.mode;
    options.difficulty = saveData.options.difficulty;
    options.opMode = saveData.options.opMode;
    S = createInitialState(initialSeed, options);
    syncHud();
    refreshReadyUi();
  }
});
