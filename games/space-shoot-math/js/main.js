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

window.__GA_READY__ = false;

const STORAGE_BEST_KEY = 'spaceshootmath_best_v1';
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

const btnStart = document.getElementById('btn-start');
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

const readyBestScore = document.getElementById('ready-best-score');
const endBadge = document.getElementById('end-badge');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endKills = document.getElementById('end-kills');
const endStreak = document.getElementById('end-streak');
const keypadEl = document.getElementById('touch-keypad');

// Game subsystems
const renderer = new SpaceRenderer(canvas);
const sound = new SoundEngine();

const options = {
  mode: 'campaign',
  difficulty: 'pilot',
  opMode: 'mix',
};

let S = createInitialState(initialSeed, options);
let uiPhase = 'ready'; // 'ready' | 'playing' | 'paused' | 'ended'
let inputBuffer = '';
let lastComboShown = 1;
let lastWaveBannerWave = 0;
let bestScore = loadBestScore();
let rafId = 0;
let lastFrameMs = 0;
let hitFlashTimer = 0;
let wrongFlashTimer = 0;

function loadBestScore() {
  try {
    const v = parseInt(localStorage.getItem(STORAGE_BEST_KEY) || '0', 10);
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(val) {
  if (val <= bestScore) return false;
  bestScore = val;
  try {
    localStorage.setItem(STORAGE_BEST_KEY, String(bestScore));
  } catch {
    // Ignore restricted storage
  }
  return true;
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
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const narrow = window.innerWidth <= 720;
  const androidApp = Boolean(window.AndroidHaptics);
  return coarse || narrow || androidApp;
}

function setKeypadVisible(visible) {
  document.body.classList.toggle('keypad-open', Boolean(visible));
  btnKeypad.setAttribute('aria-pressed', String(Boolean(visible)));
  requestAnimationFrame(() => resizeWorld());
}

function resizeWorld() {
  const rect = worldEl.getBoundingClientRect();
  renderer.resize(rect.width || window.innerWidth, rect.height || window.innerHeight);
}

function setUiPhase(next) {
  uiPhase = next;
  document.documentElement.dataset.gaState = next;
  overlayReady.hidden = next !== 'ready';
  overlayPause.hidden = next !== 'paused';
  overlayEnd.hidden = next !== 'ended';
  btnPause.hidden = next !== 'playing';
  if (next === 'ready') {
    readyBestScore.textContent = bestScore.toLocaleString();
  }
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
  for (const ev of events) {
    if (ev.kind === 'laser') {
      sound.playLaser(ev.combo);
      haptic('laser');
      srStatus.textContent = `${ev.expression} equals ${ev.answer}, plus ${ev.points} points`;
    } else if (ev.kind === 'explode') {
      sound.playExplode(ev.asteroidKind === 'golden');
    } else if (ev.kind === 'impact') {
      sound.playImpact();
      haptic('impact');
      srStatus.textContent = `Shield hit! ${ev.shields} shields remaining.`;
    } else if (ev.kind === 'wave_clear') {
      sound.playWaveClear();
      lastWaveBannerWave = ev.wave;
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
  S = createInitialState(initialSeed, options);
  inputBuffer = '';
  lastComboShown = 1;
  renderer.clearVfx();
  syncAnswerBox();
  syncHud();
  setUiPhase('ready');
}
function startNewRun({ seed = Date.now() & 0xfffffff, overrideMode } = {}) {
  if (overrideMode) options.mode = overrideMode;
  sound.unlock();
  S = createInitialState(seed, options);
  inputBuffer = '';
  lastComboShown = 1;
  lastWaveBannerWave = 1;
  renderer.clearVfx();
  syncAnswerBox();
  syncHud();
  setUiPhase('playing');
  showWaveToast(1);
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
    startNewRun();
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

keypadEl.addEventListener('pointerdown', (e) => {
  const btn = e.target.closest('[data-key]');
  if (!btn) return;
  e.preventDefault();
  sound.unlock();
  btn.classList.add('is-pressed');
  setTimeout(() => btn.classList.remove('is-pressed'), 90);
  const k = btn.getAttribute('data-key');
  if (k === 'backspace') backspaceDigit();
  else if (k === 'clear') clearDigits();
  else if (k >= '0' && k <= '9') pushDigit(k);
});

// Option pills on Ready overlay
function bindOptionGroup(selector, attr, key) {
  document.querySelectorAll(selector).forEach((btn) => {
    btn.addEventListener('click', () => {
      options[key] = btn.getAttribute(attr);
      document.querySelectorAll(selector).forEach((b) => {
        b.classList.toggle('is-selected', b === btn);
      });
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

btnStart.addEventListener('click', () => startNewRun());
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
  setKeypadVisible(!document.body.classList.contains('keypad-open'));
});
answerBox.addEventListener('click', () => {
  if (!document.body.classList.contains('keypad-open')) setKeypadVisible(true);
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
  if (document.hidden && uiPhase === 'playing') {
    setUiPhase('paused');
  }
});

window.addEventListener('resize', resizeWorld);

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
    syncHud();
  } else if (uiPhase === 'ready') {
    // Gentle idle star twinkle clock on title screen
    S.timeMs += dtMs;
  }

  renderer.render(S, dtMs / 1000);
  rafId = requestAnimationFrame(frame);
}

// Boot
setKeypadVisible(detectTouchDefault());
resizeWorld();
syncAnswerBox();
syncHud();
setUiPhase('ready');
renderer.render(S, 0);
window.__GA_READY__ = true;
rafId = requestAnimationFrame(frame);
