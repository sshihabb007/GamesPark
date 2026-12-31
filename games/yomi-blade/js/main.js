// Yomi Blade — Main Loop, Keyboard & Multi-Touch Input, Save Persistence, and window.__GA__ (v1)

import {
  ACTS,
  FIXED_DT,
  createGameState,
  loadActIntoState,
  stepSimulation,
  computeProgress,
} from './engine.js';
import { YomiRenderer } from './renderer.js';
import { YomiAudio } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const GAME_ID = 'yomi-blade';
const SAVE_KEY = 'gamespark_yomi_blade_save_v1';
const TOTAL_STAGES = ACTS.length;
const MID_SAVE_INTERVAL_MS = 1500;
const params = new URLSearchParams(window.location.search);
const initialSeed = Number(params.get('seed')) || 1954;

// DOM elements
const worldEl = document.getElementById('world');
const canvas = document.getElementById('game-canvas');
const hudHp = document.getElementById('hud-hp');
const hudStaminaBar = document.getElementById('hud-stamina-bar');
const hudScore = document.getElementById('hud-score');
const hudCombo = document.getElementById('hud-combo');
const hudActCode = document.getElementById('hud-act-code');
const hudActName = document.getElementById('hud-act-name');
const stageBanner = document.getElementById('stage-banner');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');

const actSelectRow = document.getElementById('act-select-row');
const readyBest = document.getElementById('ready-best');
const readyStage = document.getElementById('ready-stage');
const readyCleared = document.getElementById('ready-cleared');
const readyPlays = document.getElementById('ready-plays');
const pauseActLabel = document.getElementById('pause-act-label');

const endRibbon = document.getElementById('end-ribbon');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endParries = document.getElementById('end-parries');
const endFinishers = document.getElementById('end-finishers');

const btnStart = document.getElementById('btn-start');
const btnHub = document.getElementById('btn-hub');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnMute = document.getElementById('btn-mute');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');
const btnResume = document.getElementById('btn-resume');
const btnPauseRetry = document.getElementById('btn-pause-retry');
const btnPauseReset = document.getElementById('btn-pause-reset');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndTitle = document.getElementById('btn-end-title');
const touchControls = document.getElementById('touch-controls');

const renderer = new YomiRenderer(canvas);
const audio = new YomiAudio();

function toTitleCase(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatActLabel(actNum) {
  const n = Math.max(1, Math.min(TOTAL_STAGES, Math.floor(Number(actNum) || 1)));
  const def = ACTS[n - 1] || ACTS[0];
  return `Act ${n}/${TOTAL_STAGES} · ${toTitleCase(def.title)}`;
}

function normalizeSave(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const cleared = Boolean(src.cleared);
  const rawStage = Number.isFinite(Number(src.stage)) ? Math.floor(Number(src.stage)) : 1;
  const clampedStage = Math.max(1, Math.min(TOTAL_STAGES, rawStage || 1));
  const hasCurrent = src.currentStage !== undefined && src.currentStage !== null && Number.isFinite(Number(src.currentStage));
  const currentStage = Math.max(1, Math.min(TOTAL_STAGES, hasCurrent ? Math.floor(Number(src.currentStage)) || 1 : clampedStage));
  const stage = cleared ? TOTAL_STAGES : Math.max(clampedStage, currentStage);
  const hasClearedCount = src.clearedCount !== undefined && src.clearedCount !== null && Number.isFinite(Number(src.clearedCount));
  const clearedCount = cleared
    ? TOTAL_STAGES
    : Math.max(0, Math.min(TOTAL_STAGES, hasClearedCount ? Math.floor(Number(src.clearedCount)) : Math.max(0, stage - 1)));
  const lastScore = Number.isFinite(Number(src.lastScore)) ? Math.max(0, Math.floor(Number(src.lastScore))) : 0;
  const bestScore = Math.max(
    0,
    Number.isFinite(Number(src.bestScore)) ? Math.floor(Number(src.bestScore)) : 0,
    lastScore
  );
  const plays = Number.isFinite(Number(src.plays)) ? Math.max(0, Math.floor(Number(src.plays))) : 0;
  const lastPlayed = Number.isFinite(Number(src.lastPlayed)) ? Math.max(0, Math.floor(Number(src.lastPlayed))) : 0;

  return {
    bestScore,
    stage,
    currentStage,
    currentStageLabel: formatActLabel(currentStage),
    totalStages: TOTAL_STAGES,
    cleared,
    clearedCount,
    lastScore,
    plays,
    lastPlayed,
    inProgress: Boolean(src.inProgress),
  };
}

const storage = createGameStorage({
  gameId: GAME_ID,
  key: SAVE_KEY,
  defaults: normalizeSave({}),
  normalize: normalizeSave,
});

let saveData = storage.load();
let selectedAct = Math.max(0, Math.min(TOTAL_STAGES - 1, saveData.currentStage - 1));
let userPickedAct = false;
let S = createGameState({ seed: initialSeed, actIndex: selectedAct });
let uiPhase = 'ready'; // ready | playing | paused | ended
let accumulator = 0;
let lastNow = 0;
let lastBannerShown = '';
let manualTouchOverride = null;
let lastMidSaveMs = 0;
let lastSavedScore = 0;

function persistSave(patch = {}) {
  saveData = storage.save({
    ...saveData,
    ...patch,
  });
  lastSavedScore = S ? S.score : saveData.lastScore;
  lastMidSaveMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return saveData;
}

function recordProgress({ clearedNow = false, inProgress = true, clearedActs = null, nextActNum = null } = {}) {
  const curStage = nextActNum !== null
    ? Math.max(1, Math.min(TOTAL_STAGES, nextActNum))
    : Math.max(1, Math.min(TOTAL_STAGES, S.act.stage));
  const nextCleared = clearedNow || saveData.cleared;
  const nextClearedCount = nextCleared
    ? TOTAL_STAGES
    : Math.min(TOTAL_STAGES, Math.max(saveData.clearedCount, clearedActs != null ? clearedActs : 0));

  persistSave({
    bestScore: Math.max(saveData.bestScore, S.score),
    stage: nextCleared ? TOTAL_STAGES : Math.max(saveData.stage, curStage),
    currentStage: clearedNow ? TOTAL_STAGES : curStage,
    currentStageLabel: formatActLabel(clearedNow ? TOTAL_STAGES : curStage),
    cleared: nextCleared,
    clearedCount: nextClearedCount,
    lastScore: S.score,
    lastPlayed: Date.now(),
    inProgress,
  });
}

function maybeMidStageSave() {
  if (uiPhase !== 'playing' || S.score === lastSavedScore) return;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (now - lastMidSaveMs < MID_SAVE_INTERVAL_MS) return;
  recordProgress({ inProgress: true });
}

// Input state (keyboard + multi-touch)
const keys = { left: false, right: false, light: false, heavy: false, parry: false, roll: false, turn: false };
const touches = { left: false, right: false, up: false, down: false, light: false, heavy: false, parry: false, roll: false, turn: false };
const activePointers = new Map();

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
  activePointers.clear();
  touchControls.querySelectorAll('.pad-btn').forEach((el) => el.classList.remove('is-active', 'pressed'));
}

function readMergedInput() {
  return {
    left: keys.left || touches.left,
    right: keys.right || touches.right,
    light: keys.light || touches.light,
    heavy: keys.heavy || touches.heavy,
    parry: keys.parry || touches.parry,
    roll: keys.roll || touches.roll || touches.down,
    turn: keys.turn || touches.turn || touches.up,
  };
}

function shouldAutoShowTouch() {
  try {
    if (window.GamesParkLandscape && typeof window.GamesParkLandscape.isTouchDevice === 'function' && window.GamesParkLandscape.isTouchDevice()) {
      return true;
    }
    const coarse = window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches;
    return 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0 || coarse || window.innerWidth <= 960;
  } catch {
    return window.innerWidth <= 960;
  }
}

function setTouchVisible(show) {
  const vis = Boolean(show);
  document.body.classList.toggle('touch-open', vis);
  document.body.classList.toggle('touch-closed', !vis && manualTouchOverride === false);
  btnTouchToggle.setAttribute('aria-pressed', vis ? 'true' : 'false');
}

function syncTouchAuto() {
  if (manualTouchOverride !== null) {
    setTouchVisible(manualTouchOverride);
  } else {
    setTouchVisible(shouldAutoShowTouch());
  }
}

function showBanner(text) {
  if (!text) return;
  stageBanner.textContent = text;
  stageBanner.hidden = false;
  stageBanner.style.animation = 'none';
  void stageBanner.offsetWidth;
  stageBanner.style.animation = '';
}

function updateReadyMeta() {
  const savedIdx = Math.max(0, Math.min(TOTAL_STAGES - 1, saveData.currentStage - 1));
  const showSavedMark = saveData.currentStage > 1 || saveData.inProgress || saveData.plays > 0;
  readyBest.textContent = saveData.bestScore.toLocaleString();
  readyStage.textContent = saveData.currentStageLabel;
  readyCleared.textContent = saveData.cleared ? `${TOTAL_STAGES}/${TOTAL_STAGES} ★` : `${saveData.clearedCount}/${TOTAL_STAGES}`;
  if (readyPlays) readyPlays.textContent = String(saveData.plays);

  actSelectRow.querySelectorAll('.act-tile').forEach((tile) => {
    const idx = Number(tile.dataset.act);
    tile.classList.toggle('is-selected', idx === selectedAct);
    tile.classList.toggle('is-saved-current', showSavedMark && idx === savedIdx);
  });

  const canContinue = saveData.currentStage > 1 || saveData.inProgress;
  const actDef = ACTS[selectedAct] || ACTS[0];
  if (canContinue && selectedAct === savedIdx) {
    btnStart.textContent = `Continue ${actDef.code}`;
  } else if (selectedAct > 0) {
    btnStart.textContent = `Begin ${actDef.code}`;
  } else {
    btnStart.textContent = 'Draw Katana';
  }
}

function syncHud() {
  const p = S.player;
  const pips = hudHp.children;
  for (let i = 0; i < pips.length; i++) {
    pips[i].classList.toggle('is-full', i < p.hp);
  }

  const stamPct = Math.max(0, Math.min(100, (p.stamina / p.maxStamina) * 100));
  hudStaminaBar.style.width = `${stamPct.toFixed(1)}%`;
  hudStaminaBar.classList.toggle('is-low', p.stamina < 24);

  hudScore.textContent = String(S.score).padStart(6, '0');
  if (S.combo >= 2) {
    hudCombo.hidden = false;
    hudCombo.textContent = `${S.combo}×`;
  } else {
    hudCombo.hidden = true;
  }

  hudActCode.textContent = S.act.code;
  hudActName.textContent = S.act.title;
  pauseActLabel.textContent = `${S.act.code} · ${S.act.title}`;

  if (S.bannerTimer > 0 && S.bannerText && S.bannerText !== lastBannerShown && uiPhase === 'playing') {
    lastBannerShown = S.bannerText;
    showBanner(S.bannerText);
  } else if (S.bannerTimer <= 0) {
    lastBannerShown = '';
    stageBanner.hidden = true;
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
    stageBanner.hidden = true;
    updateReadyMeta();
    audio.setActive(false);
  } else if (phase === 'playing') {
    audio.setActive(true, S.act.isBossAct ? 'boss' : 'duel');
  } else if (phase === 'paused') {
    clearInputs();
    audio.setActive(false);
    if (prevPhase === 'playing') {
      recordProgress({ inProgress: true });
    }
  } else if (phase === 'ended') {
    clearInputs();
    audio.setActive(false);
    const won = S.status === 'victory';
    selectedAct = won ? TOTAL_STAGES - 1 : S.actIndex;
    recordProgress({ clearedNow: won, inProgress: false });
    endRibbon.textContent = won ? 'VICTORY · MOONLIT BRIDGE' : 'FALLEN IN BATTLE';
    endTitle.textContent = won ? 'Shadow Ronin Vanquished' : 'Claimed by Yomi';
    endCause.textContent = S.causeText || (won ? 'You completed all three Acts.' : 'Your blade fell silent.');
    endScore.textContent = String(S.score);
    endBest.textContent = String(saveData.bestScore);
    endParries.textContent = String(S.parries);
    endFinishers.textContent = String(S.finishers);
  }
}

function startRun(actIndex = selectedAct, seed = initialSeed) {
  selectedAct = Math.max(0, Math.min(ACTS.length - 1, Number(actIndex) || 0));
  S = createGameState({ seed, actIndex: selectedAct });
  accumulator = 0;
  lastBannerShown = '';
  clearInputs();
  audio.unlock();
  const actNum = selectedAct + 1;
  persistSave({
    plays: saveData.plays + 1,
    stage: Math.max(saveData.stage, actNum),
    currentStage: actNum,
    currentStageLabel: formatActLabel(actNum),
    lastScore: S.score,
    lastPlayed: Date.now(),
    inProgress: true,
  });
  setUiPhase('playing');
  syncHud();
  renderer.render(S);
}

function restartCurrentAct() {
  startRun(S.actIndex, S.seed);
}

function returnToTitle() {
  selectedAct = Math.max(0, Math.min(TOTAL_STAGES - 1, saveData.currentStage - 1));
  userPickedAct = false;
  S = createGameState({ seed: initialSeed, actIndex: selectedAct });
  accumulator = 0;
  lastBannerShown = '';
  clearInputs();
  setUiPhase('ready');
  syncHud();
  renderer.render(S);
}

function handleEvents(events) {
  for (const ev of events) {
    audio.playEvent(ev);
    if (ev.type === 'act_clear') {
      const nextStage = Math.min(TOTAL_STAGES, S.act.stage + 1);
      selectedAct = nextStage - 1;
      recordProgress({ clearedActs: S.act.stage, nextActNum: nextStage, inProgress: true });
    } else if (ev.type === 'act_enter') {
      selectedAct = S.actIndex;
      recordProgress({ clearedActs: Math.max(0, S.act.stage - 1), inProgress: true });
      audio.setMode(S.act.isBossAct ? 'boss' : 'duel');
    } else if (ev.type === 'boss_intro') {
      audio.setMode('boss');
    } else if (ev.type === 'victory' || ev.type === 'player_death') {
      setUiPhase('ended');
    }
  }
}

// ==========================================================================
// UI Listeners
// ==========================================================================
actSelectRow.addEventListener('click', (e) => {
  const tile = e.target.closest('.act-tile');
  if (!tile) return;
  userPickedAct = true;
  selectedAct = Number(tile.dataset.act) || 0;
  loadActIntoState(S, selectedAct, { preserveStats: false });
  updateReadyMeta();
  syncHud();
  renderer.render(S);
});

btnStart.addEventListener('click', () => startRun(selectedAct));
if (btnRestart) btnRestart.addEventListener('click', () => restartCurrentAct());
btnPause.addEventListener('click', () => {
  if (uiPhase === 'playing') setUiPhase('paused');
  else if (uiPhase === 'paused') setUiPhase('playing');
});
btnResume.addEventListener('click', () => {
  audio.unlock();
  setUiPhase('playing');
});
btnPauseRetry.addEventListener('click', () => restartCurrentAct());
btnPauseReset.addEventListener('click', () => returnToTitle());
btnEndRestart.addEventListener('click', () => startRun(S.status === 'victory' ? 0 : S.actIndex));
btnEndTitle.addEventListener('click', () => returnToTitle());

btnTouchToggle.addEventListener('click', () => {
  const currentlyOpen = document.body.classList.contains('touch-open');
  manualTouchOverride = !currentlyOpen;
  setTouchVisible(manualTouchOverride);
});

btnMute.addEventListener('click', () => {
  const nextMuted = !audio.muted;
  audio.setMuted(nextMuted);
  btnMute.setAttribute('aria-pressed', nextMuted ? 'true' : 'false');
  iconSndOn.hidden = nextMuted;
  iconSndOff.hidden = !nextMuted;
});

// Isolate developer watermark pointer/touch events so clicking opens portfolio cleanly
document.querySelectorAll('.dev-watermark').forEach((el) => {
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
    el.addEventListener(evt, (e) => e.stopPropagation());
  });
});

// ==========================================================================
// Keyboard Controls
// ==========================================================================
const KEY_MAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  KeyJ: 'light',
  KeyK: 'heavy',
  KeyL: 'parry',
  ShiftLeft: 'parry',
  ShiftRight: 'parry',
  Space: 'roll',
  ArrowDown: 'roll',
  KeyS: 'roll',
  KeyF: 'turn',
  ArrowUp: 'turn',
  KeyW: 'turn',
};

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (uiPhase === 'playing') { e.preventDefault(); setUiPhase('paused'); }
    else if (uiPhase === 'paused') { e.preventDefault(); setUiPhase('playing'); }
    return;
  }
  if (e.code === 'KeyM' && !e.repeat) {
    e.preventDefault();
    btnMute.click();
    return;
  }
  if (e.code === 'KeyR' && !e.repeat && uiPhase !== 'ready') {
    e.preventDefault();
    restartCurrentAct();
    return;
  }
  if (e.code === 'Enter' && uiPhase === 'ready') {
    e.preventDefault();
    startRun(selectedAct);
    return;
  }

  const mapped = KEY_MAP[e.code];
  if (!mapped) return;
  e.preventDefault();
  audio.unlock();
  keys[mapped] = true;
});

window.addEventListener('keyup', (e) => {
  const mapped = KEY_MAP[e.code];
  if (!mapped) return;
  keys[mapped] = false;
});

window.addEventListener('blur', () => {
  clearInputs();
});
window.addEventListener('pagehide', clearInputs);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInputs();
    if (uiPhase === 'playing') {
      setUiPhase('paused');
    }
  }
});

storage.attachLifecycleFlush(() => {
  if (uiPhase === 'playing' || uiPhase === 'paused') {
    const curStage = Math.max(1, Math.min(TOTAL_STAGES, S.act.stage));
    return {
      ...saveData,
      bestScore: Math.max(saveData.bestScore, S.score),
      stage: Math.max(saveData.stage, curStage),
      currentStage: curStage,
      currentStageLabel: formatActLabel(curStage),
      lastScore: S.score,
      lastPlayed: Date.now(),
      inProgress: true,
    };
  }
  if (saveData.plays > 0 || saveData.bestScore > 0 || saveData.cleared || saveData.currentStage > 1) {
    return saveData;
  }
  return null;
});

// ==========================================================================
// Multi-Touch Virtual Controls (with setPointerCapture for simultaneous inputs)
// ==========================================================================
function syncTouchFlags() {
  for (const k of Object.keys(touches)) touches[k] = false;
  for (const action of activePointers.values()) {
    if (action in touches) touches[action] = true;
  }
  touchControls.querySelectorAll('.pad-btn').forEach((btn) => {
    const act = btn.dataset.touch;
    const active = Boolean(touches[act]);
    btn.classList.toggle('is-active', active);
    btn.classList.toggle('pressed', active);
  });
}

const releaseTouchGlobal = (e) => {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.delete(e.pointerId);
  syncTouchFlags();
};

touchControls.querySelectorAll('.pad-btn').forEach((btn) => {
  const action = btn.dataset.touch;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    try {
      btn.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
    activePointers.set(e.pointerId, action);
    syncTouchFlags();
    haptic(12);
  });

  const release = (e) => {
    if (!activePointers.has(e.pointerId)) return;
    e.preventDefault();
    activePointers.delete(e.pointerId);
    syncTouchFlags();
  };

  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('lostpointercapture', release);
});

window.addEventListener('pointerup', releaseTouchGlobal);
window.addEventListener('pointercancel', releaseTouchGlobal);

const unlockAudioOnce = () => {
  try { audio.unlock(); } catch {}
};
window.addEventListener('pointerdown', unlockAudioOnce, { passive: true, once: true });
window.addEventListener('touchstart', unlockAudioOnce, { passive: true, once: true });

// ==========================================================================
// Resize Handling
// ==========================================================================
function resize() {
  const stageSize = window.GamesParkLandscape && typeof window.GamesParkLandscape.getStageSize === 'function'
    ? window.GamesParkLandscape.getStageSize(worldEl)
    : (() => {
        const rect = worldEl.getBoundingClientRect();
        return { width: worldEl.clientWidth || rect.width, height: worldEl.clientHeight || rect.height };
      })();
  renderer.resize(stageSize.width || window.innerWidth, stageSize.height || window.innerHeight);
  syncTouchAuto();
  renderer.render(S);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
if (typeof ResizeObserver === 'function' && worldEl) {
  new ResizeObserver(resize).observe(worldEl);
}
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(resize);
}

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

// ==========================================================================
// Game-Anything v1 API (window.__GA__)
// ==========================================================================
function getState() {
  const aliveEnemies = S.enemies.filter((e) => e.state !== 'dead');
  const boss = S.enemies.find((e) => e.isBoss);
  return {
    status: uiPhase === 'ready' ? 'ready' : uiPhase === 'paused' ? 'paused' : (S.status === 'act_clear' ? 'playing' : S.status),
    uiPhase,
    stage: S.act.stage,
    actCode: S.act.code,
    actTitle: S.act.title,
    score: S.score,
    bestScore: Math.max(saveData.bestScore, S.score),
    kills: S.kills,
    parries: S.parries,
    finishers: S.finishers,
    combo: S.combo,
    progress: computeProgress(S),
    player: {
      x: Math.round(S.player.x),
      dir: S.player.dir,
      hp: S.player.hp,
      maxHp: S.player.maxHp,
      stamina: Math.round(S.player.stamina),
      state: S.player.state,
    },
    enemiesRemaining: aliveEnemies.length,
    shrineUsed: Boolean(S.shrine && S.shrine.used),
    boss: boss ? { hp: boss.hp, maxHp: boss.maxHp, phase: boss.phase, state: boss.state } : null,
  };
}

function apiStart(opts) {
  let actIdx = selectedAct;
  let seed = initialSeed;
  if (typeof opts === 'number' && Number.isFinite(opts)) {
    actIdx = Math.max(0, Math.min(TOTAL_STAGES - 1, Math.floor(opts)));
  } else if (opts && typeof opts === 'object') {
    if (typeof opts.actIndex === 'number' && Number.isFinite(opts.actIndex)) {
      actIdx = Math.max(0, Math.min(TOTAL_STAGES - 1, Math.floor(opts.actIndex)));
    } else if (typeof opts.currentStage === 'number' && Number.isFinite(opts.currentStage)) {
      actIdx = Math.max(0, Math.min(TOTAL_STAGES - 1, Math.floor(opts.currentStage) - 1));
    } else if (typeof opts.stage === 'number' && Number.isFinite(opts.stage)) {
      const n = Math.floor(opts.stage);
      actIdx = Math.max(0, Math.min(TOTAL_STAGES - 1, n >= 1 ? n - 1 : 0));
    } else if (typeof opts.act === 'number' && Number.isFinite(opts.act)) {
      const n = Math.floor(opts.act);
      actIdx = Math.max(0, Math.min(TOTAL_STAGES - 1, n >= 1 ? n - 1 : 0));
    }
    if (typeof opts.seed === 'number' && Number.isFinite(opts.seed)) {
      seed = opts.seed;
    }
  }
  startRun(actIdx, seed);
  return getState();
}

function apiReset(seedArg) {
  const seed = typeof seedArg === 'object' && seedArg !== null ? (seedArg.seed ?? initialSeed) : (seedArg ?? initialSeed);
  selectedAct = 0;
  startRun(0, seed);
  return getState();
}

function apiStep(action) {
  const id = typeof action === 'string' ? action : action?.id;
  if (uiPhase === 'ready') {
    setUiPhase('playing');
  }
  const inp = {
    left: id === 'left' || id === 'move-left',
    right: id === 'right' || id === 'move-right',
    light: id === 'light' || id === 'light-slash' || id === 'slash' || id === 'attack',
    heavy: id === 'heavy' || id === 'heavy-cleave' || id === 'cleave',
    parry: id === 'parry' || id === 'guard' || id === 'deflect',
    roll: id === 'roll' || id === 'evade',
    turn: id === 'turn' || id === 'flip',
  };
  const frames = (action && typeof action === 'object' && Number(action.frames)) || 12;
  for (let i = 0; i < frames; i++) {
    const stepInp = i === 0 ? inp : { left: inp.left, right: inp.right, parry: inp.parry };
    const evs = stepSimulation(S, stepInp, FIXED_DT);
    if (evs.length) handleEvents(evs);
  }
  maybeMidStageSave();
  syncHud();
  renderer.render(S);
  return getState();
}

window.__GA__ = {
  version: 1,
  getState,
  start: apiStart,
  reset: apiReset,
  state: getState,
  status: () => (uiPhase === 'ready' ? 'ready' : uiPhase === 'paused' ? 'paused' : (S.status === 'act_clear' ? 'playing' : S.status)),
  step: apiStep,
  snapshot: getState,
  progress: () => computeProgress(S),
};

// ==========================================================================
// Main Fixed-Timestep Loop
// ==========================================================================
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
    maybeMidStageSave();
    syncHud();
  } else if (uiPhase === 'ready') {
    // Keep monochrome rain, smoke, embers & breathing subtly alive behind the title modal
    S.elapsedSec += dt;
    for (const em of S.effects.embers) {
      em.phase += dt * 2.0;
      em.x += em.vx * dt;
      em.y += em.vy * dt;
      if (em.y < -0.05 || em.x < S.camera.x - 680) {
        em.x = S.camera.x + 560;
        em.y = 0.25 + (em.phase % 0.7);
      }
    }
  }

  renderer.render(S);
  requestAnimationFrame(loop);
}

// Boot
resize();
updateReadyMeta();
syncHud();
setUiPhase('ready');
renderer.render(S);
void storage.hydrate((recovered) => {
  saveData = recovered;
  if (uiPhase === 'ready') {
    if (!userPickedAct) {
      selectedAct = Math.max(0, Math.min(TOTAL_STAGES - 1, saveData.currentStage - 1));
      S = createGameState({ seed: initialSeed, actIndex: selectedAct });
    }
    updateReadyMeta();
    syncHud();
    renderer.render(S);
  }
});
window.__GA_READY__ = true;
requestAnimationFrame(loop);
