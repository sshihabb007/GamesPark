// Super Mario: Prism Kingdom — Main Loop, Input (Keyboard + Gamepad + Multi-Touch),
// World Map Progression Saver, Android Haptics/Back Bridge, and window.__GA__ (v1).

import { FIXED_DT, WORLD_THEMES } from './constants.js';
import {
  createGameState,
  loadWorldIntoState,
  stepSimulation,
  computeCampaignProgress,
} from './engine.js';
import { PrismRenderer } from './renderer.js';
import { RetroAudio } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const SAVE_KEY = 'supermario_prism_save_v1';
const params = new URLSearchParams(window.location.search);
const initialSeed = Number(params.get('seed')) || 1985;

// DOM refs
const canvas = document.getElementById('game-canvas');
const worldEl = document.getElementById('world');
const hudLives = document.getElementById('hud-lives');
const hudCoins = document.getElementById('hud-coins');
const hudScore = document.getElementById('hud-score');
const hudPower = document.getElementById('hud-power');
const hudWorld = document.getElementById('hud-world');
const hudTime = document.getElementById('hud-time');
const stageBanner = document.getElementById('stage-banner');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');

const worldGrid = document.getElementById('world-select-grid');
const readyBest = document.getElementById('ready-best');
const readyCurrentWorld = document.getElementById('ready-current-world');
const readyCleared = document.getElementById('ready-cleared');
const readyPlays = document.getElementById('ready-plays');
const pauseWorldLabel = document.getElementById('pause-world-label');

const endRibbon = document.getElementById('end-ribbon');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endCoins = document.getElementById('end-coins');

const btnStart = document.getElementById('btn-start');
const btnStartW1 = document.getElementById('btn-start-w1');
const btnHub = document.getElementById('btn-hub');
const btnMap = document.getElementById('btn-map');
const btnRestart = document.getElementById('btn-restart');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnMute = document.getElementById('btn-mute');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnPause = document.getElementById('btn-pause');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseRetryStage = document.getElementById('btn-pause-retry-stage');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndMap = document.getElementById('btn-end-map');
const touchControls = document.getElementById('touch-controls');
const hudTopEl = document.querySelector('.hud-top');
const devWatermark = document.querySelector('.dev-watermark');

// Hide standalone Hub link when embedded in Play Theatre iframe
(function syncStandaloneHubLink() {
  if (!btnHub) return;
  let inIframe = false;
  try { inIframe = window.self !== window.top; } catch { inIframe = true; }
  btnHub.hidden = inIframe;
})();

document.querySelectorAll('.dev-watermark, .dev-credit a').forEach((link) => {
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
    link.addEventListener(evt, (e) => {
      e.stopPropagation();
    });
  });
});

function syncWatermarkPosition() {
  if (!devWatermark || !hudTopEl) return;
  const hudHeight = hudTopEl.offsetHeight;
  if (hudHeight > 0) {
    const clearTop = Math.max(48, Math.ceil(hudHeight + 8));
    devWatermark.style.setProperty('--wm-top', `${clearTop}px`);
  }
}

const renderer = new PrismRenderer(canvas);
const audio = new RetroAudio();

function formatWorldLabel(idx) {
  const safeIdx = Math.max(0, Math.min(WORLD_THEMES.length - 1, Math.floor(Number(idx) || 0)));
  const w = WORLD_THEMES[safeIdx] || WORLD_THEMES[0];
  return `${w.code} · ${w.name}`;
}

const DEFAULT_SAVE = {
  bestScore: 0,
  cleared: [],
  currentWorld: 0,
  currentStage: 1,
  currentStageLabel: formatWorldLabel(0),
  totalStages: WORLD_THEMES.length,
  lastScore: 0,
  lastCoins: 0,
  plays: 0,
  lastPlayed: 0,
  inProgress: false,
};

function normalizeSave(raw) {
  const cleared = Array.isArray(raw.cleared)
    ? Array.from(
        new Set(
          raw.cleared
            .map((n) => Math.floor(Number(n)))
            .filter((n) => Number.isFinite(n) && n >= 0 && n < WORLD_THEMES.length)
        )
      ).sort((a, b) => a - b)
    : [];

  let currentWorld = 0;
  if (raw.currentWorld !== undefined && raw.currentWorld !== null && Number.isFinite(Number(raw.currentWorld))) {
    currentWorld = Math.max(0, Math.min(WORLD_THEMES.length - 1, Math.floor(Number(raw.currentWorld))));
  } else if (raw.currentStage !== undefined && raw.currentStage !== null && Number.isFinite(Number(raw.currentStage))) {
    currentWorld = Math.max(0, Math.min(WORLD_THEMES.length - 1, Math.floor(Number(raw.currentStage)) - 1));
  } else if (cleared.length > 0) {
    currentWorld = Math.min(WORLD_THEMES.length - 1, Math.max(...cleared) + 1);
  }

  const bestScore = Math.max(0, Math.floor(Number(raw.bestScore) || 0));
  const lastScore = Math.max(0, Math.floor(Number(raw.lastScore) || 0));
  const lastCoins = Math.max(0, Math.floor(Number(raw.lastCoins) || 0));
  const plays = Math.max(0, Math.floor(Number(raw.plays) || 0));
  const lastPlayed = Math.max(0, Math.floor(Number(raw.lastPlayed) || 0));

  return {
    bestScore: Math.max(bestScore, lastScore),
    cleared,
    currentWorld,
    currentStage: currentWorld + 1,
    currentStageLabel: formatWorldLabel(currentWorld),
    totalStages: WORLD_THEMES.length,
    lastScore,
    lastCoins,
    plays,
    lastPlayed,
    inProgress: Boolean(raw.inProgress),
  };
}

const storage = createGameStorage({
  gameId: 'super-mario',
  key: SAVE_KEY,
  defaults: DEFAULT_SAVE,
  normalize: normalizeSave,
});

let saveData = storage.load();

function persistSave() {
  saveData = storage.save(saveData);
}

function syncProgressFromState({ worldIndex = S.worldIndex, inProgress, touch = true } = {}) {
  const safeWorld = Math.max(0, Math.min(WORLD_THEMES.length - 1, Math.floor(Number(worldIndex) || 0)));
  if (S.score > saveData.bestScore) saveData.bestScore = Math.floor(S.score);
  saveData.currentWorld = safeWorld;
  saveData.currentStage = safeWorld + 1;
  saveData.currentStageLabel = formatWorldLabel(safeWorld);
  saveData.totalStages = WORLD_THEMES.length;
  saveData.lastScore = Math.max(0, Math.floor(S.score || 0));
  saveData.lastCoins = Math.max(0, Math.floor(S.coins || 0));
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

let selectedWorld = saveData.currentWorld;
let S = createGameState({ seed: initialSeed, worldIndex: selectedWorld });
let uiPhase = 'ready'; // 'ready' | 'playing' | 'paused' | 'ended'
let accumulator = 0;
let lastNow = 0;

// Live Input State
const keys = { left: false, right: false, down: false, jump: false, run: false, fire: false };
const touches = { left: false, right: false, down: false, jump: false, fire: false };
const activePointers = new Map();

function haptic(ms) {
  try {
    if (window.AndroidHaptics) window.AndroidHaptics.vibrate(ms);
    else if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    // ignore
  }
}

function buildWorldGrid() {
  worldGrid.replaceChildren();
  const hasResume = saveData.currentWorld > 0 || saveData.inProgress;
  const showCurrentBadge = hasResume || saveData.plays > 0;

  WORLD_THEMES.forEach((w, idx) => {
    const cleared = saveData.cleared.includes(idx);
    const isCurrent = showCurrentBadge && idx === saveData.currentWorld;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `world-tile${idx === selectedWorld ? ' is-selected' : ''}${isCurrent ? ' is-current' : ''}`;
    btn.style.setProperty('--w-grad', `linear-gradient(90deg, ${w.skyTop}, ${w.groundTop}, ${w.accent})`);
    btn.innerHTML = `
      <span class="world-tile-code">
        <span>${w.code}</span>
        <span class="world-tile-badges">${isCurrent ? '<span class="world-tile-current">CURRENT</span>' : ''}${cleared ? '<span>★</span>' : ''}</span>
      </span>
      <span class="world-tile-name">${w.name}</span>
    `;
    btn.addEventListener('click', () => {
      selectedWorld = idx;
      buildWorldGrid();
      loadWorldIntoState(S, selectedWorld, { keepCheckpoint: false, preservePower: false });
      syncHud();
    });
    worldGrid.appendChild(btn);
  });

  const selTheme = WORLD_THEMES[selectedWorld] || WORLD_THEMES[0];
  const curTheme = WORLD_THEMES[saveData.currentWorld] || WORLD_THEMES[0];
  if (hasResume && selectedWorld === saveData.currentWorld) {
    btnStart.textContent = `Continue World ${selTheme.code}`;
  } else {
    btnStart.textContent = `Play World ${selTheme.code}`;
  }
  if (btnStartW1) {
    btnStartW1.hidden = !hasResume;
  }

  readyBest.textContent = saveData.bestScore.toLocaleString();
  if (readyCurrentWorld) readyCurrentWorld.textContent = curTheme.code;
  readyCleared.textContent = `${saveData.cleared.length} / ${WORLD_THEMES.length}`;
  if (readyPlays) readyPlays.textContent = saveData.plays.toLocaleString();
}

function showStageBanner(text) {
  stageBanner.textContent = text;
  stageBanner.hidden = false;
  stageBanner.style.animation = 'none';
  void stageBanner.offsetWidth;
  stageBanner.style.animation = '';
  setTimeout(() => {
    if (uiPhase === 'playing') stageBanner.hidden = true;
  }, 2150);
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
    audio.stopBgm();
    buildWorldGrid();
  } else if (next === 'paused') {
    pauseWorldLabel.textContent = `World ${S.level.code} · ${S.level.name}`;
    if (prev === 'playing') {
      syncProgressFromState({ inProgress: true, touch: true });
      persistSave();
    }
    audio.stopBgm();
  } else if (next === 'playing') {
    audio.unlock();
    const tr = S.player.starTimer > 0 ? 'star' : S.level.theme.music;
    audio.startBgm(tr);
  } else if (next === 'ended') {
    audio.stopBgm();
  }
  syncWatermarkPosition();
}

function syncHud() {
  hudLives.textContent = `♥ ${Math.max(0, S.lives)}`;
  hudCoins.textContent = `● ${String(S.coins).padStart(2, '0')}`;
  hudScore.textContent = String(S.score).padStart(6, '0');
  hudTime.textContent = `⏱ ${Math.ceil(S.timeSec)}`;
  hudWorld.textContent = S.inBonus
    ? 'BONUS · SAPPHIRE COIN VAULT'
    : `${S.level.code} · ${S.level.name.toUpperCase()}`;

  const p = S.player;
  hudPower.classList.remove('is-fire', 'is-star');
  if (p.starTimer > 0) {
    hudPower.textContent = `★ STAR ${Math.ceil(p.starTimer)}s`;
    hudPower.classList.add('is-star');
  } else if (p.power === 'fire') {
    hudPower.textContent = 'FIRE';
    hudPower.classList.add('is-fire');
  } else if (p.power === 'big') {
    hudPower.textContent = 'SUPER';
  } else {
    hudPower.textContent = 'SMALL';
  }
}

function handleEvents(events) {
  if (!events || !events.length) return;
  let scoreChanged = false;
  for (const ev of events) {
    audio.playEvent(ev);
    if (ev.kind === 'jump') haptic(12);
    else if (ev.kind === 'stomp' || ev.kind === 'brick_break' || ev.kind === 'boss_hit') {
      haptic(26);
      scoreChanged = true;
    } else if (ev.kind === 'coin' || ev.kind === 'powerup' || ev.kind === '1up' || ev.kind === 'boss_defeat') {
      scoreChanged = true;
    } else if (ev.kind === 'die' || ev.kind === 'power_down') haptic(55);
    else if (ev.kind === 'star_power') {
      audio.setTrack('star');
      scoreChanged = true;
    } else if (ev.kind === 'checkpoint') {
      syncProgressFromState({ inProgress: true, touch: true });
      persistSave();
      showStageBanner('CHECKPOINT REACHED!');
    } else if (ev.kind === 'world_load') {
      if (uiPhase === 'playing') {
        selectedWorld = S.worldIndex;
        syncProgressFromState({ worldIndex: S.worldIndex, inProgress: true, touch: true });
        persistSave();
        audio.setTrack(S.level.theme.music);
        showStageBanner(`WORLD ${ev.code} · ${ev.name}`);
      }
    } else if (ev.kind === 'pipe_warp') {
      audio.setTrack(ev.to === 'bonus' ? 'underground' : S.level.theme.music);
    } else if (ev.kind === 'flagpole' || ev.kind === 'axe_chop') {
      if (!saveData.cleared.includes(S.worldIndex)) {
        saveData.cleared.push(S.worldIndex);
      }
      const nextWorld = ev.kind === 'flagpole'
        ? Math.min(WORLD_THEMES.length - 1, S.worldIndex + 1)
        : S.worldIndex;
      selectedWorld = nextWorld;
      syncProgressFromState({ worldIndex: nextWorld, inProgress: ev.kind === 'flagpole', touch: true });
      persistSave();
      showStageBanner(ev.kind === 'axe_chop' ? 'BOWSER DEFEATED!' : `WORLD ${S.level.code} CLEAR!`);
    } else if (ev.kind === 'campaign_won') {
      if (!saveData.cleared.includes(S.worldIndex)) {
        saveData.cleared.push(S.worldIndex);
      }
      syncProgressFromState({ worldIndex: S.worldIndex, inProgress: false, touch: true });
      persistSave();
      presentEnd(true);
    } else if (ev.kind === 'game_over') {
      selectedWorld = S.worldIndex;
      syncProgressFromState({ worldIndex: S.worldIndex, inProgress: false, touch: true });
      persistSave();
      presentEnd(false);
    }
  }

  if (scoreChanged && uiPhase === 'playing') {
    persistProgressThrottled();
  }
}

function presentEnd(won) {
  endRibbon.textContent = won ? 'KINGDOM SAVED!' : 'GAME OVER';
  endTitle.textContent = won ? 'You Rescued the Prism Crown!' : 'Out of Lives';
  endCause.textContent = won
    ? 'All 8 Prism Kingdom worlds conquered and King Magma Bowser toppled!'
    : `Fell on World ${S.level.code} (${S.level.name}). Jump back in and try again!`;
  endScore.textContent = S.score.toLocaleString();
  endBest.textContent = saveData.bestScore.toLocaleString();
  endCoins.textContent = String(S.coins);
  setUiPhase('ended');
}

function startSelectedWorld(worldIdx = selectedWorld) {
  selectedWorld = Math.max(0, Math.min(WORLD_THEMES.length - 1, Math.floor(Number(worldIdx) || 0)));
  S = createGameState({ seed: initialSeed + selectedWorld * 17, worldIndex: selectedWorld });
  saveData.plays += 1;
  syncProgressFromState({ worldIndex: selectedWorld, inProgress: true, touch: true });
  persistSave();
  syncHud();
  setUiPhase('playing');
  showStageBanner(`WORLD ${S.level.code} · ${S.level.name}`);
}

function resetToReady() {
  if (uiPhase === 'playing' || uiPhase === 'paused') {
    selectedWorld = S.worldIndex;
    syncProgressFromState({ worldIndex: S.worldIndex, inProgress: true, touch: true });
    persistSave();
  }
  S = createGameState({ seed: initialSeed, worldIndex: selectedWorld });
  syncHud();
  setUiPhase('ready');
}

let manualTouchOverride = null;

function setTouchVisible(v, isManual = false) {
  const show = Boolean(v);
  if (isManual) manualTouchOverride = show;
  document.body.classList.toggle('touch-open', show);
  if (isManual) document.body.classList.toggle('touch-forced-off', !show);
  btnTouchToggle.setAttribute('aria-pressed', String(show));
  syncWatermarkPosition();
}

function detectTouchDevice() {
  return (
    Boolean(window.GamesParkLandscape && window.GamesParkLandscape.isTouchDevice()) ||
    Boolean(window.AndroidHaptics) ||
    'ontouchstart' in window ||
    (navigator.maxTouchPoints && navigator.maxTouchPoints > 0) ||
    (window.matchMedia && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches)) ||
    window.innerWidth <= 860
  );
}

function readMergedInput() {
  let gLeft = false, gRight = false, gDown = false, gJump = false, gFire = false;
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[0];
    if (pad) {
      gLeft = pad.axes[0] < -0.35 || pad.buttons[14]?.pressed;
      gRight = pad.axes[0] > 0.35 || pad.buttons[15]?.pressed;
      gDown = pad.axes[1] > 0.45 || pad.buttons[13]?.pressed;
      gJump = Boolean(pad.buttons[0]?.pressed || pad.buttons[1]?.pressed);
      gFire = Boolean(pad.buttons[2]?.pressed || pad.buttons[3]?.pressed);
    }
  } catch {
    // ignore gamepad restrictions
  }
  return {
    left: keys.left || touches.left || gLeft,
    right: keys.right || touches.right || gRight,
    down: keys.down || touches.down || gDown,
    jump: keys.jump || touches.jump || gJump,
    run: keys.run || touches.fire || gFire,
    fire: keys.fire || touches.fire || gFire,
  };
}

// Keyboard Listeners
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();

  if (e.key === 'Escape') {
    if (uiPhase === 'playing') { e.preventDefault(); setUiPhase('paused'); }
    else if (uiPhase === 'paused') { e.preventDefault(); setUiPhase('playing'); }
    return;
  }
  if (k === 'm') { toggleMute(); return; }
  if (uiPhase === 'ready' && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    startSelectedWorld(selectedWorld);
    return;
  }
  if ((uiPhase === 'paused' || uiPhase === 'ended') && k === 'r') {
    e.preventDefault();
    resetToReady();
    return;
  }

  if (k === 'arrowleft' || k === 'a') { keys.left = true; e.preventDefault(); }
  else if (k === 'arrowright' || k === 'd') { keys.right = true; e.preventDefault(); }
  else if (k === 'arrowdown' || k === 's') { keys.down = true; e.preventDefault(); }
  else if (e.key === ' ' || k === 'arrowup' || k === 'w' || k === 'z') { keys.jump = true; e.preventDefault(); }
  else if (e.key === 'Shift' || k === 'x' || k === 'f') { keys.run = true; keys.fire = true; }
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'arrowleft' || k === 'a') keys.left = false;
  else if (k === 'arrowright' || k === 'd') keys.right = false;
  else if (k === 'arrowdown' || k === 's') keys.down = false;
  else if (e.key === ' ' || k === 'arrowup' || k === 'w' || k === 'z') keys.jump = false;
  else if (e.key === 'Shift' || k === 'x' || k === 'f') { keys.run = false; keys.fire = false; }
});

function clearAllInputs() {
  Object.keys(keys).forEach((k) => { keys[k] = false; });
  activePointers.clear();
  recomputeTouchButtons();
}

window.addEventListener('blur', clearAllInputs);

// Unlock Web Audio on first user touch/pointer gesture (iOS Safari)
window.addEventListener('pointerdown', () => audio.unlock(), { once: true, passive: true });
window.addEventListener('touchstart', () => audio.unlock(), { once: true, passive: true });

// Multi-Touch Virtual Gamepad Pointer Handling
function recomputeTouchButtons() {
  touches.left = touches.right = touches.down = touches.jump = touches.fire = false;
  for (const act of activePointers.values()) {
    if (act in touches) touches[act] = true;
  }
  touchControls.querySelectorAll('[data-touch]').forEach((btn) => {
    const act = btn.getAttribute('data-touch');
    btn.classList.toggle('is-down', Boolean(touches[act]));
  });
}

touchControls.addEventListener('pointerdown', (e) => {
  const btn = e.target.closest('[data-touch]');
  if (!btn) return;
  e.preventDefault();
  audio.unlock();
  try { btn.setPointerCapture?.(e.pointerId); } catch {}
  activePointers.set(e.pointerId, btn.getAttribute('data-touch'));
  recomputeTouchButtons();
  haptic(10);
});

const releasePointer = (e) => {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.delete(e.pointerId);
  recomputeTouchButtons();
};
touchControls.addEventListener('pointerup', releasePointer);
touchControls.addEventListener('pointercancel', releasePointer);
touchControls.addEventListener('lostpointercapture', releasePointer);
touchControls.querySelectorAll('[data-touch]').forEach((btn) => {
  btn.addEventListener('lostpointercapture', releasePointer);
});
window.addEventListener('pointerup', releasePointer);
window.addEventListener('pointercancel', releasePointer);

// UI Buttons
function toggleMute() {
  audio.setMuted(!audio.isMuted());
  const m = audio.isMuted();
  iconSndOn.hidden = m;
  iconSndOff.hidden = !m;
  btnMute.setAttribute('aria-pressed', String(m));
}

btnStart.addEventListener('click', () => startSelectedWorld(selectedWorld));
if (btnStartW1) btnStartW1.addEventListener('click', () => startSelectedWorld(0));
btnMap.addEventListener('click', () => resetToReady());
if (btnRestart) btnRestart.addEventListener('click', () => startSelectedWorld(S.worldIndex));
btnTouchToggle.addEventListener('click', () => setTouchVisible(!document.body.classList.contains('touch-open'), true));
btnMute.addEventListener('click', toggleMute);
btnPause.addEventListener('click', () => { if (uiPhase === 'playing') setUiPhase('paused'); });
btnResume.addEventListener('click', () => { if (uiPhase === 'paused') setUiPhase('playing'); });
btnPauseRestart.addEventListener('click', () => resetToReady());
btnPauseRetryStage.addEventListener('click', () => startSelectedWorld(S.worldIndex));
btnEndRestart.addEventListener('click', () => startSelectedWorld(S.worldIndex));
btnEndMap.addEventListener('click', () => resetToReady());

// Android Hardware Back Bridge
window.__SM_ANDROID_BACK__ = () => {
  if (uiPhase === 'playing') { setUiPhase('paused'); return 'handled'; }
  if (uiPhase === 'paused') { setUiPhase('playing'); return 'handled'; }
  if (uiPhase === 'ended') { resetToReady(); return 'handled'; }
  return 'exit';
};

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearAllInputs();
    if (uiPhase === 'playing') setUiPhase('paused');
  }
});

storage.attachLifecycleFlush(() => {
  if (uiPhase === 'playing' || uiPhase === 'paused') {
    return syncProgressFromState({ inProgress: true, touch: true });
  }
  return saveData.lastPlayed > 0 || saveData.plays > 0 || saveData.bestScore > 0 ? saveData : null;
});

function getStageViewportSize() {
  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.getStageSize === 'function') {
    return window.GamesParkLandscape.getStageSize(worldEl);
  }
  const rect = worldEl.getBoundingClientRect();
  return {
    width: worldEl.clientWidth || rect.width || window.innerWidth,
    height: worldEl.clientHeight || rect.height || window.innerHeight,
  };
}

function resize() {
  const size = getStageViewportSize();
  renderer.resize(size.width, size.height);
  if (manualTouchOverride === null) {
    setTouchVisible(detectTouchDevice());
  }
  syncWatermarkPosition();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(resize);
}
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

// ==========================================================================
// Game-Anything v1 API (window.__GA__)
// ==========================================================================
function safeState() {
  return {
    worldIndex: S.worldIndex,
    worldCode: S.level.code,
    status: S.status === 'stage_clear' ? 'playing' : S.status,
    score: S.score,
    coins: S.coins,
    lives: S.lives,
    timeSec: Math.round(S.timeSec),
    player: {
      x: Math.round(S.player.x),
      y: Math.round(S.player.y),
      vx: Math.round(S.player.vx),
      vy: Math.round(S.player.vy),
      power: S.player.power,
      onGround: S.player.onGround,
    },
    enemiesRemaining: S.enemies.length,
    checkpointReached: S.checkpointReached,
  };
}

window.__GA__ = {
  version: 1,
  reset(seed) {
    const s = typeof seed === 'object' && seed !== null ? (seed.seed ?? 1985) : (seed ?? 1985);
    S = createGameState({ seed: s, worldIndex: 0 });
    syncHud();
    setUiPhase('playing');
  },
  state: safeState,
  status: () => (S.status === 'stage_clear' ? 'playing' : S.status),
  legalActions: () => (S.status === 'playing' ? [
    { id: 'run-right', type: 'move', label: 'Run right' },
    { id: 'jump-right', type: 'jump', label: 'Jump right' },
    { id: 'run-left', type: 'move', label: 'Run left' },
    { id: 'wait', type: 'wait', label: 'Idle tick', idle: true, input: { kind: 'time', everyMs: 250 } },
  ] : []),
  step(action) {
    const id = typeof action === 'string' ? action : action?.id;
    if (uiPhase === 'ready') setUiPhase('playing');
    const inp =
      id === 'run-right' ? { right: true, run: true } :
      id === 'jump-right' ? { right: true, jump: true, run: true } :
      id === 'run-left' ? { left: true } : {};
    for (let i = 0; i < 15; i++) {
      const evs = stepSimulation(S, inp, FIXED_DT);
      if (evs.length) handleEvents(evs);
    }
    syncHud();
    return true;
  },
  progress: () => computeCampaignProgress(S),
  snapshot: () => safeState(),
  restore: () => {},
  actionTags: () => [],
  phase: () => S.level.id,
};

// ==========================================================================
// Main 60 Hz Fixed-Step Loop
// ==========================================================================
function loop(now) {
  if (!lastNow) lastNow = now;
  const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;

  if (uiPhase === 'playing') {
    accumulator += dt;
    const inp = readMergedInput();
    while (accumulator >= FIXED_DT) {
      const prevStar = S.player.starTimer > 0;
      const evs = stepSimulation(S, inp, FIXED_DT);
      if (evs.length) handleEvents(evs);
      if (prevStar && S.player.starTimer <= 0 && S.status === 'playing') {
        audio.setTrack(S.inBonus ? 'underground' : S.level.theme.music);
      }
      accumulator -= FIXED_DT;
    }
    syncHud();
  } else if (uiPhase === 'ready') {
    S.elapsedSec += dt;
  }

  renderer.render(S);
  requestAnimationFrame(loop);
}

// Boot
setTouchVisible(detectTouchDevice());
resize();
buildWorldGrid();
syncHud();
setUiPhase('ready');
renderer.render(S);
window.__GA_READY__ = true;
requestAnimationFrame(loop);

// Async IndexedDB cache hydration (recovers richer/fresher progress if localStorage was cleared)
storage.hydrate((recovered) => {
  saveData = recovered;
  if (uiPhase === 'ready') {
    selectedWorld = saveData.currentWorld;
    loadWorldIntoState(S, selectedWorld, { keepCheckpoint: false, preservePower: false });
    buildWorldGrid();
    syncHud();
  }
});
