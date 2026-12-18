// Lost Crown: Sands of Time — Main Controller, Multi-Touch Gamepad, Save Persistence & window.__GA__

import { FIXED_DT, STAGE_DEFS, createGameState, stepSimulation } from './engine.js';
import { CitadelRenderer } from './renderer.js';
import { CitadelAudio } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const GAME_ID = 'lost-crown';
const SAVE_KEY = 'gamespark_lost_crown_save_v1';
const TOTAL_STAGES = STAGE_DEFS.length;
const MID_SAVE_INTERVAL_MS = 1500;

// DOM references
const canvas = document.getElementById('game-canvas');
const worldEl = document.getElementById('world');
const hudHpFill = document.getElementById('hud-hp-fill');
const hudHpText = document.getElementById('hud-hp-text');
const hudAthraFill = document.getElementById('hud-athra-fill');
const hudScore = document.getElementById('hud-score');
const hudCombo = document.getElementById('hud-combo');
const hudStage = document.getElementById('hud-stage');
const bossHud = document.getElementById('boss-hud');
const bossBarFill = document.getElementById('boss-bar-fill');
const stageBanner = document.getElementById('stage-banner');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');
const stageSelectRow = document.getElementById('stage-select-row');
const readyBest = document.getElementById('ready-best');
const readyStage = document.getElementById('ready-stage');
const readyCleared = document.getElementById('ready-cleared');
const readyPlays = document.getElementById('ready-plays');
const pauseStageLabel = document.getElementById('pause-stage-label');

const endRibbon = document.getElementById('end-ribbon');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endParries = document.getElementById('end-parries');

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
const btnPauseMenu = document.getElementById('btn-pause-menu');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndMenu = document.getElementById('btn-end-menu');
const touchControls = document.getElementById('touch-controls');
const surgeTouchBtn = touchControls.querySelector('[data-touch="surge"]');

const renderer = new CitadelRenderer(canvas);
const audio = new CitadelAudio();

function formatStageLabel(stageNum) {
  const n = Math.max(1, Math.min(TOTAL_STAGES, Math.floor(Number(stageNum) || 1)));
  const def = STAGE_DEFS[n - 1] || STAGE_DEFS[0];
  return `Stage ${n}/${TOTAL_STAGES} · ${def.name}`;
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
    currentStageLabel: formatStageLabel(currentStage),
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
let selectedStage = Math.max(0, Math.min(TOTAL_STAGES - 1, saveData.currentStage - 1));
let userPickedStage = false;
let S = createGameState(selectedStage);
let uiPhase = 'ready'; // 'ready' | 'playing' | 'paused' | 'ended'
let accumulator = 0;
let lastNow = 0;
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

function flushActiveProgress(inProgress = true) {
  const curStage = Math.max(1, Math.min(TOTAL_STAGES, S.stageIndex + 1));
  persistSave({
    bestScore: Math.max(saveData.bestScore, S.score),
    stage: Math.max(saveData.stage, curStage),
    currentStage: curStage,
    currentStageLabel: formatStageLabel(curStage),
    lastScore: S.score,
    lastPlayed: Date.now(),
    inProgress,
  });
}

function maybeMidStageSave() {
  if (uiPhase !== 'playing' || S.score === lastSavedScore) return;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (now - lastMidSaveMs < MID_SAVE_INTERVAL_MS) return;
  flushActiveProgress(true);
}

const keys = { left: false, right: false, down: false, jump: false, attack: false, parry: false, dash: false, surge: false };
const touches = { left: false, right: false, down: false, jump: false, attack: false, parry: false, dash: false, surge: false };
const activePointers = new Map();

function showBanner(text) {
  stageBanner.textContent = text;
  stageBanner.hidden = false;
  stageBanner.style.animation = 'none';
  void stageBanner.offsetWidth;
  stageBanner.style.animation = '';
  setTimeout(() => {
    if (uiPhase === 'playing') stageBanner.hidden = true;
  }, 2150);
}

function updateStageChips() {
  const savedIdx = Math.max(0, Math.min(TOTAL_STAGES - 1, saveData.currentStage - 1));
  const showSavedMark = saveData.currentStage > 1 || saveData.inProgress || saveData.plays > 0;
  stageSelectRow.querySelectorAll('.stage-chip').forEach((chip) => {
    const idx = Number(chip.getAttribute('data-stage'));
    chip.classList.toggle('is-selected', idx === selectedStage);
    chip.classList.toggle('is-saved-current', showSavedMark && idx === savedIdx);
  });
  readyBest.textContent = saveData.bestScore.toLocaleString();
  readyStage.textContent = saveData.currentStageLabel;
  if (readyCleared) {
    readyCleared.textContent = saveData.cleared ? `${TOTAL_STAGES}/${TOTAL_STAGES} ★` : `${saveData.clearedCount}/${TOTAL_STAGES}`;
  }
  if (readyPlays) {
    readyPlays.textContent = String(saveData.plays);
  }

  const canContinue = saveData.currentStage > 1 || saveData.inProgress;
  if (canContinue && selectedStage === savedIdx) {
    btnStart.textContent = `Continue Stage ${saveData.currentStage}`;
  } else if (selectedStage > 0) {
    btnStart.textContent = `Play Stage ${selectedStage + 1}`;
  } else {
    btnStart.textContent = 'Enter the Citadel';
  }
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

function clearAllInputs() {
  Object.keys(keys).forEach((k) => { keys[k] = false; });
  Object.keys(touches).forEach((k) => { touches[k] = false; });
  activePointers.clear();
  touchControls.querySelectorAll('[data-touch]').forEach((btn) => {
    btn.classList.remove('is-down', 'pressed');
  });
}

function setUiPhase(next) {
  const prevPhase = uiPhase;
  uiPhase = next;
  document.documentElement.dataset.gaState = next;
  document.body.classList.toggle('modal-open', next !== 'playing');
  overlayReady.hidden = next !== 'ready';
  overlayPause.hidden = next !== 'paused';
  overlayEnd.hidden = next !== 'ended';
  btnPause.hidden = next !== 'playing' && next !== 'paused';
  if (btnRestart) btnRestart.hidden = next !== 'playing' && next !== 'paused';
  if (next !== 'playing') clearAllInputs();

  if (next === 'ready') {
    audio.stopBgm();
    updateStageChips();
  } else if (next === 'paused') {
    pauseStageLabel.textContent = `Stage ${S.stageIndex + 1} · ${S.layout.def.name}`;
    audio.stopBgm();
    if (prevPhase === 'playing') {
      flushActiveProgress(true);
    }
  } else if (next === 'playing') {
    audio.unlock();
    audio.startBgm(Boolean(S.layout.def.isBoss));
  } else if (next === 'ended') {
    audio.stopBgm();
  }
}

function syncHud() {
  const p = S.player;
  const hpPct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
  const athraPct = Math.max(0, Math.min(100, (p.athra / p.maxAthra) * 100));
  hudHpFill.style.width = `${hpPct}%`;
  hudHpText.textContent = String(Math.ceil(p.hp));
  hudAthraFill.style.width = `${athraPct}%`;
  hudScore.textContent = String(S.score).padStart(6, '0');
  hudStage.textContent = `STAGE ${S.stageIndex + 1}/${STAGE_DEFS.length} · ${S.layout.def.name.toUpperCase()}`;

  if (S.combo >= 2) {
    hudCombo.hidden = false;
    hudCombo.textContent = `${S.combo}× COMBO`;
  } else {
    hudCombo.hidden = true;
  }

  if (surgeTouchBtn) {
    surgeTouchBtn.classList.toggle('is-ready', p.athra >= 35);
  }

  const boss = S.layout.enemies.find((e) => e.type === 'boss');
  if (boss && boss.hp > 0 && uiPhase === 'playing') {
    bossHud.hidden = false;
    bossBarFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
  } else {
    bossHud.hidden = true;
  }
}

function handleEvents(events) {
  if (!events || !events.length) return;
  for (const ev of events) {
    audio.playEvent(ev);
    if (ev.kind === 'stage_clear') {
      const clearedNum = Math.max(1, Math.min(TOTAL_STAGES, ev.stageIndex + 1));
      const nextStageNum = Math.min(TOTAL_STAGES, ev.stageIndex + 2);
      selectedStage = nextStageNum - 1;
      persistSave({
        bestScore: Math.max(saveData.bestScore, S.score),
        stage: Math.max(saveData.stage, nextStageNum),
        currentStage: nextStageNum,
        currentStageLabel: formatStageLabel(nextStageNum),
        clearedCount: Math.max(saveData.clearedCount, clearedNum),
        lastScore: S.score,
        lastPlayed: Date.now(),
        inProgress: true,
      });
      showBanner(`STAGE ${ev.stageIndex + 1} CLEARED!`);
    } else if (ev.kind === 'stage_loaded') {
      selectedStage = S.stageIndex;
      flushActiveProgress(true);
      audio.startBgm(Boolean(S.layout.def.isBoss));
      showBanner(`STAGE ${S.stageIndex + 1} · ${S.layout.def.name}`);
    } else if (ev.kind === 'victory') {
      selectedStage = TOTAL_STAGES - 1;
      persistSave({
        bestScore: Math.max(saveData.bestScore, S.score),
        stage: TOTAL_STAGES,
        currentStage: TOTAL_STAGES,
        currentStageLabel: formatStageLabel(TOTAL_STAGES),
        cleared: true,
        clearedCount: TOTAL_STAGES,
        lastScore: S.score,
        lastPlayed: Date.now(),
        inProgress: false,
      });
      presentEnd(true);
    } else if (ev.kind === 'defeat') {
      selectedStage = S.stageIndex;
      flushActiveProgress(false);
      presentEnd(false);
    }
  }
}

function presentEnd(won) {
  endRibbon.textContent = won ? 'CITADEL CONQUERED' : 'FALLEN IN BATTLE';
  endTitle.textContent = won ? 'The Lost Crown Is Reclaimed!' : 'The Sands Claimed You';
  endCause.textContent = won
    ? 'You mastered the Athra blade, overcame the traps of Mount Qaf, and defeated General Bahram!'
    : `Defeated in Stage ${S.stageIndex + 1} (${S.layout.def.name}). Parry golden glints to restore Athra and strike back!`;
  endScore.textContent = S.score.toLocaleString();
  endBest.textContent = saveData.bestScore.toLocaleString();
  endParries.textContent = String(S.parries);
  setUiPhase('ended');
}

function resolveStageIndex(arg, fallbackIdx = selectedStage) {
  if (typeof arg === 'number' && Number.isFinite(arg)) {
    return Math.max(0, Math.min(TOTAL_STAGES - 1, Math.floor(arg)));
  }
  if (arg && typeof arg === 'object') {
    if (arg.stageIndex !== undefined && arg.stageIndex !== null && Number.isFinite(Number(arg.stageIndex))) {
      return Math.max(0, Math.min(TOTAL_STAGES - 1, Math.floor(Number(arg.stageIndex))));
    }
    if (arg.currentStage !== undefined && arg.currentStage !== null && Number.isFinite(Number(arg.currentStage))) {
      return Math.max(0, Math.min(TOTAL_STAGES - 1, Math.floor(Number(arg.currentStage)) - 1));
    }
    if (arg.stage !== undefined && arg.stage !== null && Number.isFinite(Number(arg.stage))) {
      const n = Math.floor(Number(arg.stage));
      return Math.max(0, Math.min(TOTAL_STAGES - 1, n >= 1 ? n - 1 : 0));
    }
  }
  return Math.max(0, Math.min(TOTAL_STAGES - 1, Math.floor(Number(fallbackIdx) || 0)));
}

function startRun(stageArg = selectedStage) {
  selectedStage = resolveStageIndex(stageArg, selectedStage);
  S = createGameState(selectedStage);
  const stageNum = selectedStage + 1;
  persistSave({
    plays: saveData.plays + 1,
    stage: Math.max(saveData.stage, stageNum),
    currentStage: stageNum,
    currentStageLabel: formatStageLabel(stageNum),
    lastScore: S.score,
    lastPlayed: Date.now(),
    inProgress: true,
  });
  syncHud();
  setUiPhase('playing');
  showBanner(`STAGE ${S.stageIndex + 1} · ${S.layout.def.name}`);
}

function resetToReady() {
  selectedStage = Math.max(0, Math.min(TOTAL_STAGES - 1, saveData.currentStage - 1));
  userPickedStage = false;
  S = createGameState(selectedStage);
  syncHud();
  setUiPhase('ready');
}

let touchOverride = null;
function setTouchVisible(v, isManual = false) {
  if (isManual) touchOverride = Boolean(v);
  const vis = Boolean(v);
  document.body.classList.toggle('touch-open', vis);
  document.body.classList.toggle('touch-closed', !vis && touchOverride === false);
  btnTouchToggle.setAttribute('aria-pressed', String(vis));
}

function detectTouchDevice() {
  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.isTouchDevice === 'function' && window.GamesParkLandscape.isTouchDevice()) {
    return true;
  }
  return (
    'ontouchstart' in window ||
    (window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches) ||
    (navigator.maxTouchPoints || 0) > 0 ||
    window.innerWidth <= 960
  );
}

function readMergedInput() {
  let gLeft = false, gRight = false, gDown = false, gJump = false, gAtk = false, gParry = false, gDash = false, gSurge = false;
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[0];
    if (pad) {
      gLeft = pad.axes[0] < -0.35 || pad.buttons[14]?.pressed;
      gRight = pad.axes[0] > 0.35 || pad.buttons[15]?.pressed;
      gDown = pad.axes[1] > 0.45 || pad.buttons[13]?.pressed;
      gJump = Boolean(pad.buttons[0]?.pressed);
      gAtk = Boolean(pad.buttons[2]?.pressed);
      gParry = Boolean(pad.buttons[1]?.pressed || pad.buttons[4]?.pressed);
      gDash = Boolean(pad.buttons[5]?.pressed || pad.buttons[7]?.pressed);
      gSurge = Boolean(pad.buttons[3]?.pressed);
    }
  } catch {
    // ignore
  }
  return {
    left: keys.left || touches.left || gLeft,
    right: keys.right || touches.right || gRight,
    down: keys.down || touches.down || gDown,
    jump: keys.jump || touches.jump || gJump,
    attack: keys.attack || touches.attack || gAtk,
    parry: keys.parry || touches.parry || gParry,
    dash: keys.dash || touches.dash || gDash,
    surge: keys.surge || touches.surge || gSurge,
  };
}

// Keyboard listeners
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();

  if (e.key === 'Escape') {
    if (uiPhase === 'playing') { e.preventDefault(); setUiPhase('paused'); }
    else if (uiPhase === 'paused') { e.preventDefault(); setUiPhase('playing'); }
    return;
  }
  if (k === 'm') { toggleMute(); return; }
  if (k === 'r' && uiPhase !== 'ready') {
    e.preventDefault();
    startRun(S.stageIndex);
    return;
  }
  if (uiPhase === 'ready' && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    startRun(selectedStage);
    return;
  }

  if (k === 'arrowleft' || k === 'a') { keys.left = true; e.preventDefault(); }
  else if (k === 'arrowright' || k === 'd') { keys.right = true; e.preventDefault(); }
  else if (k === 'arrowdown' || k === 's') { keys.down = true; e.preventDefault(); }
  else if (e.key === ' ' || k === 'arrowup' || k === 'w') { keys.jump = true; e.preventDefault(); }
  else if (k === 'j' || k === 'z') { keys.attack = true; }
  else if (k === 'k' || k === 'x') { keys.parry = true; }
  else if (k === 'l' || k === 'c') { keys.surge = true; }
  else if (e.key === 'Shift') { keys.dash = true; }
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'arrowleft' || k === 'a') keys.left = false;
  else if (k === 'arrowright' || k === 'd') keys.right = false;
  else if (k === 'arrowdown' || k === 's') keys.down = false;
  else if (e.key === ' ' || k === 'arrowup' || k === 'w') keys.jump = false;
  else if (k === 'j' || k === 'z') keys.attack = false;
  else if (k === 'k' || k === 'x') keys.parry = false;
  else if (k === 'l' || k === 'c') keys.surge = false;
  else if (e.key === 'Shift') keys.dash = false;
});

window.addEventListener('blur', clearAllInputs);
window.addEventListener('pagehide', clearAllInputs);

// Multi-touch virtual gamepad with setPointerCapture
function recomputeTouches() {
  Object.keys(touches).forEach((k) => { touches[k] = false; });
  for (const act of activePointers.values()) {
    if (act in touches) touches[act] = true;
  }
  touchControls.querySelectorAll('[data-touch]').forEach((btn) => {
    const active = Boolean(touches[btn.getAttribute('data-touch')]);
    btn.classList.toggle('is-down', active);
    btn.classList.toggle('pressed', active);
  });
}

touchControls.addEventListener('pointerdown', (e) => {
  const btn = e.target.closest('[data-touch]');
  if (!btn) return;
  e.preventDefault();
  audio.unlock();
  try { btn.setPointerCapture?.(e.pointerId); } catch {}
  activePointers.set(e.pointerId, btn.getAttribute('data-touch'));
  recomputeTouches();
  haptic(12);
});

const releaseTouch = (e) => {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.delete(e.pointerId);
  recomputeTouches();
};
touchControls.addEventListener('pointerup', releaseTouch);
touchControls.addEventListener('pointercancel', releaseTouch);
touchControls.addEventListener('lostpointercapture', releaseTouch);
window.addEventListener('pointerup', releaseTouch);
window.addEventListener('pointercancel', releaseTouch);

const unlockAudioOnce = () => {
  try { audio.unlock(); } catch {}
};
window.addEventListener('pointerdown', unlockAudioOnce, { passive: true, once: true });
window.addEventListener('touchstart', unlockAudioOnce, { passive: true, once: true });

function toggleMute() {
  audio.setMuted(!audio.isMuted());
  const m = audio.isMuted();
  iconSndOn.hidden = m;
  iconSndOff.hidden = !m;
  btnMute.setAttribute('aria-pressed', String(m));
  if (!m && uiPhase === 'playing') {
    audio.unlock();
    audio.startBgm(Boolean(S.layout.def.isBoss));
  }
}

stageSelectRow.addEventListener('click', (e) => {
  const chip = e.target.closest('.stage-chip');
  if (!chip) return;
  userPickedStage = true;
  selectedStage = Number(chip.getAttribute('data-stage')) || 0;
  S = createGameState(selectedStage);
  updateStageChips();
  syncHud();
});

btnStart.addEventListener('click', () => startRun(selectedStage));
btnTouchToggle.addEventListener('click', () => setTouchVisible(!document.body.classList.contains('touch-open'), true));
btnMute.addEventListener('click', toggleMute);
if (btnRestart) btnRestart.addEventListener('click', () => startRun(S.stageIndex));
btnPause.addEventListener('click', () => {
  if (uiPhase === 'playing') setUiPhase('paused');
  else if (uiPhase === 'paused') setUiPhase('playing');
});
btnResume.addEventListener('click', () => { if (uiPhase === 'paused') setUiPhase('playing'); });
btnPauseRetry.addEventListener('click', () => startRun(S.stageIndex));
btnPauseMenu.addEventListener('click', () => resetToReady());
btnEndRestart.addEventListener('click', () => startRun(S.status === 'won' ? 0 : S.stageIndex));
btnEndMenu.addEventListener('click', () => resetToReady());

// Isolate developer watermark pointer/touch events so clicking opens portfolio cleanly
document.querySelectorAll('.dev-watermark').forEach((el) => {
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
    el.addEventListener(evt, (e) => e.stopPropagation());
  });
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearAllInputs();
    if (uiPhase === 'playing') setUiPhase('paused');
  }
});

storage.attachLifecycleFlush(() => {
  if (uiPhase === 'playing' || uiPhase === 'paused') {
    const curStage = Math.max(1, Math.min(TOTAL_STAGES, S.stageIndex + 1));
    return {
      ...saveData,
      bestScore: Math.max(saveData.bestScore, S.score),
      stage: Math.max(saveData.stage, curStage),
      currentStage: curStage,
      currentStageLabel: formatStageLabel(curStage),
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

function resize() {
  const stageSize = window.GamesParkLandscape && typeof window.GamesParkLandscape.getStageSize === 'function'
    ? window.GamesParkLandscape.getStageSize(worldEl)
    : (() => {
        const rect = worldEl.getBoundingClientRect();
        return { width: worldEl.clientWidth || rect.width, height: worldEl.clientHeight || rect.height };
      })();
  renderer.resize(stageSize.width || window.innerWidth, stageSize.height || window.innerHeight);
  if (touchOverride === null) setTouchVisible(detectTouchDevice());
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
if (typeof ResizeObserver === 'function' && worldEl) {
  new ResizeObserver(resize).observe(worldEl);
}
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(resize);
}

// ==========================================================================
// Game-Anything v1 Contract (window.__GA__)
// ==========================================================================
function getState() {
  return {
    phase: uiPhase,
    status: S.status,
    stage: S.stageIndex + 1,
    stageName: S.layout.def.name,
    score: S.score,
    bestScore: Math.max(saveData.bestScore, S.score),
    combo: S.combo,
    parries: S.parries,
    hp: Math.round(S.player.hp),
    athra: Math.round(S.player.athra),
    player: {
      x: Math.round(S.player.x),
      y: Math.round(S.player.y),
      facing: S.player.facing,
      onGround: S.player.onGround,
    },
    enemiesRemaining: S.layout.enemies.filter((e) => e.hp > 0).length,
  };
}

window.__GA__ = {
  version: 1,
  getState,
  state: getState,
  snapshot: getState,
  status: () => (uiPhase === 'playing' ? S.status : uiPhase),
  start(opts) {
    startRun(opts !== undefined ? opts : selectedStage);
    for (let i = 0; i < 6; i++) {
      stepSimulation(S, { right: true, attack: i === 2 }, FIXED_DT);
    }
    renderer.render(S);
    syncHud();
    return getState();
  },
  reset() {
    resetToReady();
    renderer.render(S);
    return getState();
  },
  step(action) {
    const id = typeof action === 'string' ? action : action?.id;
    if (uiPhase !== 'playing') setUiPhase('playing');
    const inp =
      id === 'right' ? { right: true } :
      id === 'left' ? { left: true } :
      id === 'jump' ? { right: true, jump: true } :
      id === 'attack' ? { attack: true } :
      id === 'parry' ? { parry: true } :
      id === 'dash' ? { right: true, dash: true } :
      id === 'surge' ? { surge: true } : {};
    for (let i = 0; i < 12; i++) {
      const evs = stepSimulation(S, inp, FIXED_DT);
      if (evs.length) handleEvents(evs);
    }
    maybeMidStageSave();
    syncHud();
    renderer.render(S);
    return true;
  },
};

// Fixed-Step 60Hz Main Loop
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
  } else {
    S.elapsed += dt;
  }

  renderer.render(S);
  requestAnimationFrame(loop);
}

// Boot
setTouchVisible(detectTouchDevice());
resize();
updateStageChips();
syncHud();
setUiPhase('ready');
renderer.render(S);
void storage.hydrate((recovered) => {
  saveData = recovered;
  if (uiPhase === 'ready') {
    if (!userPickedStage) {
      selectedStage = Math.max(0, Math.min(TOTAL_STAGES - 1, saveData.currentStage - 1));
      S = createGameState(selectedStage);
    }
    updateStageChips();
    syncHud();
    renderer.render(S);
  }
});
window.__GA_READY__ = true;
requestAnimationFrame(loop);
