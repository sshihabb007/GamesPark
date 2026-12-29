// Neon Rage 4 — Main 60 Hz Loop, Keyboard + Multi-Touch + Gamepad Input,
// Glass HUD Sync, Persistence (gamespark_neon_rage_save_v1), and window.__GA__ v1.

import {
  FIXED_DT,
  ZONES,
  createGameState,
  stepSimulation,
  getActiveBoss,
  getProgressRatio,
} from './engine.js';
import { NeonRageRenderer } from './renderer.js';
import { NeonAudio } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const GAME_ID = 'neon-rage';
const SAVE_KEY = 'gamespark_neon_rage_save_v1';
const TOTAL_STAGES = ZONES.length;
const MID_SAVE_INTERVAL_MS = 1500;
const params = new URLSearchParams(window.location.search);
const initialSeed = Number(params.get('seed')) || 4049;

// DOM refs
const worldEl = document.getElementById('world');
const canvas = document.getElementById('game-canvas');

const hudLives = document.getElementById('hud-lives');
const hudHpText = document.getElementById('hud-hp-text');
const hudHpFill = document.getElementById('hud-hp-fill');
const hudRageFill = document.getElementById('hud-rage-fill');
const hudRageTag = document.getElementById('hud-rage-tag');
const hudZone = document.getElementById('hud-zone');
const hudBossBar = document.getElementById('hud-boss-bar');
const hudBossName = document.getElementById('hud-boss-name');
const hudBossFill = document.getElementById('hud-boss-fill');
const hudScore = document.getElementById('hud-score');
const hudCombo = document.getElementById('hud-combo');

const stageBanner = document.getElementById('stage-banner');
const goIndicator = document.getElementById('go-indicator');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');

const readyBest = document.getElementById('ready-best');
const readyStage = document.getElementById('ready-stage');
const readyCleared = document.getElementById('ready-cleared');
const readyPlays = document.getElementById('ready-plays');
const pauseZoneLabel = document.getElementById('pause-zone-label');

const endKicker = document.getElementById('end-kicker');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endCombo = document.getElementById('end-combo');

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
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseReset = document.getElementById('btn-pause-reset');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndReset = document.getElementById('btn-end-reset');
const touchControls = document.getElementById('touch-controls');

const renderer = new NeonRageRenderer(canvas);
const audio = new NeonAudio();

function toTitleCase(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatZoneLabel(zoneNum) {
  const n = Math.max(1, Math.min(TOTAL_STAGES, Math.floor(Number(zoneNum) || 1)));
  const def = ZONES[n - 1] || ZONES[0];
  return `Zone ${n}/${TOTAL_STAGES} · ${toTitleCase(def.name)}`;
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
    currentStageLabel: formatZoneLabel(currentStage),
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

function updateSaveProgress({ forceCleared = false, clearedZoneCount = null, inProgress = null } = {}) {
  const curZone = Math.max(1, Math.min(TOTAL_STAGES, S.zone || 1));
  const derivedCleared = Math.max(
    saveData.clearedCount,
    curZone - 1,
    clearedZoneCount != null ? clearedZoneCount : 0
  );
  const nextCleared = forceCleared || saveData.cleared;
  const nextClearedCount = nextCleared ? TOTAL_STAGES : Math.min(TOTAL_STAGES, derivedCleared);
  const nextStage = nextCleared ? TOTAL_STAGES : Math.max(saveData.stage, curZone);
  const nextInProgress = inProgress !== null ? inProgress : saveData.inProgress;

  persistSave({
    bestScore: Math.max(saveData.bestScore, S.score),
    stage: nextStage,
    currentStage: forceCleared ? TOTAL_STAGES : curZone,
    currentStageLabel: formatZoneLabel(forceCleared ? TOTAL_STAGES : curZone),
    cleared: nextCleared,
    clearedCount: nextClearedCount,
    lastScore: S.score,
    lastPlayed: Date.now(),
    inProgress: nextInProgress,
  });
}

function maybeMidStageSave() {
  if (uiPhase !== 'playing' || S.score === lastSavedScore) return;
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (now - lastMidSaveMs < MID_SAVE_INTERVAL_MS) return;
  updateSaveProgress({ inProgress: true });
}

let S = createGameState({ seed: initialSeed, zone: saveData.currentStage });
let uiPhase = 'ready'; // 'ready' | 'playing' | 'paused' | 'ended'
let accumulator = 0;
let lastNow = 0;
let bannerTimer = null;
let manualTouchOverride = null;

// Live Input State
const keys = {
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  attack: false,
  special: false,
  heavy: false,
  dash: false,
};

const touches = {
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  attack: false,
  special: false,
  heavy: false,
  dash: false,
};

const activePointers = new Map();

function haptic(ms) {
  try {
    if (window.AndroidHaptics) window.AndroidHaptics.vibrate(ms);
    else if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    // ignore
  }
}

function showStageBanner(text) {
  stageBanner.textContent = text;
  stageBanner.hidden = false;
  stageBanner.style.animation = 'none';
  void stageBanner.offsetWidth;
  stageBanner.style.animation = '';
  if (bannerTimer) window.clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => {
    if (uiPhase === 'playing') stageBanner.hidden = true;
  }, 2150);
}

function syncReadyCard() {
  readyBest.textContent = saveData.bestScore.toLocaleString();
  readyStage.textContent = saveData.currentStageLabel;
  readyCleared.textContent = saveData.cleared ? `${TOTAL_STAGES}/${TOTAL_STAGES} ★` : `${saveData.clearedCount}/${TOTAL_STAGES}`;
  if (readyPlays) readyPlays.textContent = String(saveData.plays);

  const hasProgress = saveData.currentStage > 1 || saveData.bestScore > 0;
  if (hasProgress) {
    btnStart.textContent = `CONTINUE ZONE ${saveData.currentStage}`;
    if (btnNewGame) btnNewGame.hidden = false;
  } else {
    btnStart.textContent = 'HIT THE STREETS';
    if (btnNewGame) btnNewGame.hidden = true;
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
  if (next !== 'playing') clearInputs();

  if (next === 'ready') {
    goIndicator.hidden = true;
    stageBanner.hidden = true;
    audio.stopBgm();
    syncReadyCard();
  } else if (next === 'paused') {
    pauseZoneLabel.textContent = `Zone ${S.zone} · ${toTitleCase(S.zoneName)}`;
    audio.stopBgm();
    if (prevPhase === 'playing') {
      updateSaveProgress({ inProgress: true });
    }
  } else if (next === 'playing') {
    audio.unlock();
    audio.startBgm(S.bossActive ? 'boss' : 'street');
  } else if (next === 'ended') {
    goIndicator.hidden = true;
    audio.stopBgm();
  }
}

function syncHud() {
  const p = S.player;
  const hpPct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
  const ragePct = Math.max(0, Math.min(100, (p.rage / p.maxRage) * 100));

  hudLives.textContent = `♥ ${Math.max(0, p.lives)}`;
  hudHpText.textContent = `${Math.ceil(p.hp)}/${p.maxHp}`;
  hudHpFill.style.width = `${hpPct}%`;
  hudHpFill.classList.toggle('is-low', hpPct <= 30);

  hudRageFill.style.width = `${ragePct}%`;
  const rageTrack = hudRageFill.parentElement;
  const rageReady = p.rage >= 50;
  rageTrack.classList.toggle('is-ready', rageReady);
  hudRageTag.textContent = rageReady ? '⚡ RAGE READY (K)' : `RAGE ${Math.floor(p.rage)}%`;

  hudZone.textContent = `ZONE ${S.zone} · ${S.zoneName}`;
  hudScore.textContent = String(S.score).padStart(6, '0');

  if (S.comboCount >= 2) {
    hudCombo.hidden = false;
    hudCombo.textContent = `${S.comboCount} HITS!`;
  } else {
    hudCombo.hidden = true;
  }

  const boss = getActiveBoss(S);
  if (boss) {
    hudBossBar.hidden = false;
    hudBossName.textContent = boss.name;
    hudBossFill.style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
  } else {
    hudBossBar.hidden = true;
  }

  goIndicator.hidden = !(uiPhase === 'playing' && S.goArrowActive && !S.waveLocked);
}

function presentEnd(won) {
  updateSaveProgress({ forceCleared: won, inProgress: false });
  endKicker.textContent = won ? 'SYNDICATE DEFEATED!' : 'KNOCKED OUT';
  endTitle.textContent = won ? 'STREETS RECLAIMED!' : 'GAME OVER';
  endCause.textContent = won
    ? `Cherry shredded King Volt and cleared all 3 Neon Rage zones (${S.enemiesDefeated} punks KO'd)!`
    : `Overwhelmed in Zone ${S.zone} (${toTitleCase(S.zoneName)}) after ${S.enemiesDefeated} KOs. Jump back in!`;
  endScore.textContent = S.score.toLocaleString();
  endBest.textContent = saveData.bestScore.toLocaleString();
  endCombo.textContent = String(S.maxCombo);
  setUiPhase('ended');
}

function handleEvents(events) {
  if (!events || !events.length) return;
  for (const ev of events) {
    audio.playEvent(ev);
    if (ev.kind === 'punch' || ev.kind === 'kick') haptic(14);
    else if (ev.kind === 'guitar_smash' || ev.kind === 'prop_break') haptic(26);
    else if (ev.kind === 'guitar_special' || ev.kind === 'boss_ko') haptic(45);
    else if (ev.kind === 'player_hurt') haptic(36);
    else if (ev.kind === 'zone_change') {
      updateSaveProgress({ clearedZoneCount: Math.max(0, (ev.zone || S.zone) - 1), inProgress: true });
    } else if (ev.kind === 'wave_start') {
      updateSaveProgress({ clearedZoneCount: Math.max(0, (ev.zone || S.zone) - 1), inProgress: true });
      if (uiPhase === 'playing') showStageBanner(ev.title);
    } else if (ev.kind === 'boss_intro') {
      updateSaveProgress({ clearedZoneCount: 2, inProgress: true });
      if (uiPhase === 'playing') showStageBanner('⚠ BOSS · KING VOLT');
    } else if (ev.kind === 'go_arrow') {
      const zoneCleared = ev.waveId === 1 ? 1 : ev.waveId === 3 ? 2 : null;
      updateSaveProgress({ clearedZoneCount: zoneCleared, inProgress: true });
      if (uiPhase === 'playing') showStageBanner('WAVE CLEAR! MOVE RIGHT ➜');
    } else if (ev.kind === 'victory') {
      presentEnd(true);
    } else if (ev.kind === 'game_over') {
      presentEnd(false);
    }
  }
}

function clearInputs() {
  Object.keys(keys).forEach((k) => { keys[k] = false; });
  Object.keys(touches).forEach((k) => { touches[k] = false; });
  activePointers.clear();
  touchControls.querySelectorAll('[data-touch]').forEach((btn) => btn.classList.remove('is-down', 'pressed'));
}

function resolveZoneArg(opts, fallbackZone = saveData.currentStage) {
  if (opts && typeof opts === 'object') {
    if (opts.zone !== undefined && opts.zone !== null && Number.isFinite(Number(opts.zone))) {
      return Math.max(1, Math.min(TOTAL_STAGES, Math.floor(Number(opts.zone))));
    }
    if (opts.currentStage !== undefined && opts.currentStage !== null && Number.isFinite(Number(opts.currentStage))) {
      return Math.max(1, Math.min(TOTAL_STAGES, Math.floor(Number(opts.currentStage))));
    }
    if (opts.stage !== undefined && opts.stage !== null && Number.isFinite(Number(opts.stage))) {
      return Math.max(1, Math.min(TOTAL_STAGES, Math.floor(Number(opts.stage))));
    }
    if (opts.zoneIndex !== undefined && opts.zoneIndex !== null && Number.isFinite(Number(opts.zoneIndex))) {
      return Math.max(1, Math.min(TOTAL_STAGES, Math.floor(Number(opts.zoneIndex)) + 1));
    }
  }
  return Math.max(1, Math.min(TOTAL_STAGES, Math.floor(Number(fallbackZone) || 1)));
}

function startRun(seedOrOpts = initialSeed, zoneOverride = null) {
  const seed = parseSeedArg(seedOrOpts);
  const targetZone =
    zoneOverride !== null
      ? Math.max(1, Math.min(TOTAL_STAGES, Math.floor(Number(zoneOverride) || 1)))
      : resolveZoneArg(seedOrOpts, saveData.currentStage);

  clearInputs();
  S = createGameState({ seed, zone: targetZone });
  resize();
  persistSave({
    plays: saveData.plays + 1,
    stage: Math.max(saveData.stage, S.zone),
    currentStage: S.zone,
    currentStageLabel: formatZoneLabel(S.zone),
    lastScore: S.score,
    lastPlayed: Date.now(),
    inProgress: true,
  });
  setUiPhase('playing');
  syncHud();
  showStageBanner(`ZONE ${S.zone} · ${S.zoneName}`);
  renderer.render(S);
}

function resetToReady(seedOrOpts = initialSeed, zoneOverride = null) {
  const seed = parseSeedArg(seedOrOpts);
  const targetZone =
    zoneOverride !== null
      ? Math.max(1, Math.min(TOTAL_STAGES, Math.floor(Number(zoneOverride) || 1)))
      : resolveZoneArg(seedOrOpts, saveData.currentStage);

  clearInputs();
  S = createGameState({ seed, zone: targetZone });
  resize();
  setUiPhase('ready');
  syncHud();
  renderer.render(S);
}

function detectTouchDevice() {
  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.isTouchDevice === 'function' && window.GamesParkLandscape.isTouchDevice()) {
    return true;
  }
  return (
    Boolean(window.AndroidHaptics) ||
    'ontouchstart' in window ||
    (navigator.maxTouchPoints || 0) > 0 ||
    (window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches) ||
    window.innerWidth <= 960
  );
}

function setTouchVisible(visible) {
  const show = Boolean(visible);
  document.body.classList.toggle('touch-open', show);
  document.body.classList.toggle('touch-closed', !show && manualTouchOverride === false);
  btnTouchToggle.setAttribute('aria-pressed', String(show));
}

function readMergedInput() {
  let gLeft = false;
  let gRight = false;
  let gUp = false;
  let gDown = false;
  let gJump = false;
  let gAttack = false;
  let gSpecial = false;
  let gHeavy = false;
  let gDash = false;

  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[0];
    if (pad) {
      gLeft = pad.axes[0] < -0.35 || Boolean(pad.buttons[14]?.pressed);
      gRight = pad.axes[0] > 0.35 || Boolean(pad.buttons[15]?.pressed);
      gUp = pad.axes[1] < -0.35 || Boolean(pad.buttons[12]?.pressed);
      gDown = pad.axes[1] > 0.35 || Boolean(pad.buttons[13]?.pressed);
      gJump = Boolean(pad.buttons[0]?.pressed);
      gAttack = Boolean(pad.buttons[2]?.pressed);
      gHeavy = Boolean(pad.buttons[1]?.pressed);
      gSpecial = Boolean(pad.buttons[3]?.pressed);
      gDash = Boolean(pad.buttons[5]?.pressed || pad.buttons[4]?.pressed);
    }
  } catch {
    // ignore gamepad sandbox restrictions
  }

  return {
    left: keys.left || touches.left || gLeft,
    right: keys.right || touches.right || gRight,
    up: keys.up || touches.up || gUp,
    down: keys.down || touches.down || gDown,
    jump: keys.jump || touches.jump || gJump,
    attack: keys.attack || touches.attack || gAttack,
    special: keys.special || touches.special || gSpecial,
    heavy: keys.heavy || touches.heavy || gHeavy,
    dash: keys.dash || touches.dash || gDash,
  };
}

// Desktop Keyboard Controls
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();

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

  if (k === 'm') {
    toggleMute();
    return;
  }

  if (k === 'r') {
    e.preventDefault();
    startRun(initialSeed, S.zone);
    return;
  }

  if (uiPhase === 'ready' && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    startRun(initialSeed, saveData.currentStage);
    return;
  }

  if (k === 'arrowleft' || k === 'a') { keys.left = true; e.preventDefault(); }
  else if (k === 'arrowright' || k === 'd') { keys.right = true; e.preventDefault(); }
  else if (k === 'arrowup' || k === 'w') { keys.up = true; e.preventDefault(); }
  else if (k === 'arrowdown' || k === 's') { keys.down = true; e.preventDefault(); }
  else if (e.key === ' ') { keys.jump = true; e.preventDefault(); }
  else if (k === 'j') { keys.attack = true; e.preventDefault(); }
  else if (k === 'k') { keys.special = true; e.preventDefault(); }
  else if (k === 'l') { keys.heavy = true; e.preventDefault(); }
  else if (e.key === 'Shift') { keys.dash = true; }
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'arrowleft' || k === 'a') keys.left = false;
  else if (k === 'arrowright' || k === 'd') keys.right = false;
  else if (k === 'arrowup' || k === 'w') keys.up = false;
  else if (k === 'arrowdown' || k === 's') keys.down = false;
  else if (e.key === ' ') keys.jump = false;
  else if (k === 'j') keys.attack = false;
  else if (k === 'k') keys.special = false;
  else if (k === 'l') keys.heavy = false;
  else if (e.key === 'Shift') keys.dash = false;
});

window.addEventListener('blur', clearInputs);
window.addEventListener('pagehide', clearInputs);

// Multi-Touch Virtual Controls (setPointerCapture for simultaneous D-pad + combat buttons!)
function recomputeTouchButtons() {
  Object.keys(touches).forEach((k) => { touches[k] = false; });
  for (const act of activePointers.values()) {
    if (act in touches) touches[act] = true;
  }
  touchControls.querySelectorAll('[data-touch]').forEach((btn) => {
    const act = btn.getAttribute('data-touch');
    const active = Boolean(touches[act]);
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
  recomputeTouchButtons();
  haptic(12);
});

const releasePointer = (e) => {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.delete(e.pointerId);
  recomputeTouchButtons();
};

touchControls.addEventListener('pointerup', releasePointer);
touchControls.addEventListener('pointercancel', releasePointer);
touchControls.addEventListener('lostpointercapture', releasePointer);
window.addEventListener('pointerup', releasePointer);
window.addEventListener('pointercancel', releasePointer);

const unlockAudioOnce = () => {
  try { audio.unlock(); } catch {}
};
window.addEventListener('pointerdown', unlockAudioOnce, { passive: true, once: true });
window.addEventListener('touchstart', unlockAudioOnce, { passive: true, once: true });

// UI Button Wiring
function toggleMute() {
  audio.setMuted(!audio.isMuted());
  const muted = audio.isMuted();
  iconSndOn.hidden = muted;
  iconSndOff.hidden = !muted;
  btnMute.setAttribute('aria-pressed', String(muted));
}

btnStart.addEventListener('click', () => startRun(initialSeed, saveData.currentStage));
if (btnNewGame) {
  btnNewGame.addEventListener('click', () => startRun(initialSeed, 1));
}
btnTouchToggle.addEventListener('click', () => {
  const next = !document.body.classList.contains('touch-open');
  manualTouchOverride = next;
  setTouchVisible(next);
});
btnMute.addEventListener('click', toggleMute);
if (btnRestart) btnRestart.addEventListener('click', () => startRun(initialSeed, S.zone));
btnPause.addEventListener('click', () => {
  if (uiPhase === 'playing') setUiPhase('paused');
  else if (uiPhase === 'paused') setUiPhase('playing');
});
btnResume.addEventListener('click', () => {
  if (uiPhase === 'paused') setUiPhase('playing');
});
btnPauseRestart.addEventListener('click', () => startRun(initialSeed, S.zone));
btnPauseReset.addEventListener('click', () => resetToReady(initialSeed, saveData.currentStage));
btnEndRestart.addEventListener('click', () => startRun(initialSeed, S.status === 'won' ? 1 : S.zone));
btnEndReset.addEventListener('click', () => resetToReady(initialSeed, saveData.currentStage));

// Isolate developer watermark pointer/touch events so clicking opens portfolio cleanly
document.querySelectorAll('.dev-watermark').forEach((el) => {
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
    el.addEventListener(evt, (e) => e.stopPropagation());
  });
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInputs();
    if (uiPhase === 'playing') setUiPhase('paused');
  }
});

storage.attachLifecycleFlush(() => {
  if (uiPhase === 'playing' || uiPhase === 'paused') {
    const curZone = Math.max(1, Math.min(TOTAL_STAGES, S.zone || 1));
    return {
      ...saveData,
      bestScore: Math.max(saveData.bestScore, S.score),
      stage: Math.max(saveData.stage, curZone),
      currentStage: curZone,
      currentStageLabel: formatZoneLabel(curZone),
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
  if (manualTouchOverride === null) {
    setTouchVisible(detectTouchDevice());
  }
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

// =========================================================================
// Game-Anything v1 Contract (window.__GA__)
// =========================================================================
function getState() {
  const boss = getActiveBoss(S);
  return {
    phase: uiPhase,
    status: uiPhase === 'ready' ? 'ready' : uiPhase === 'paused' ? 'paused' : S.status,
    score: S.score,
    bestScore: Math.max(saveData.bestScore, S.score),
    stage: S.zone,
    zone: S.zone,
    zoneName: S.zoneName,
    waveIndex: S.waveIndex,
    waveLocked: S.waveLocked,
    goArrowActive: S.goArrowActive,
    cleared: S.status === 'won' || saveData.cleared,
    combo: S.comboCount,
    maxCombo: S.maxCombo,
    lives: S.player.lives,
    enemiesDefeated: S.enemiesDefeated,
    enemiesRemaining: S.enemies.filter((e) => e.state !== 'dead').length,
    bossHp: boss ? boss.hp : 0,
    progress: getProgressRatio(S),
    player: {
      x: Math.round(S.player.x),
      y: Math.round(S.player.y),
      z: Math.round(S.player.z),
      facing: S.player.facing,
      hp: Math.round(S.player.hp),
      maxHp: S.player.maxHp,
      rage: Math.round(S.player.rage),
      maxRage: S.player.maxRage,
      state: S.player.state,
    },
  };
}

function parseSeedArg(arg) {
  if (typeof arg === 'number' && Number.isFinite(arg)) return arg;
  if (arg && typeof arg === 'object' && Number.isFinite(Number(arg.seed))) return Number(arg.seed);
  return initialSeed;
}

window.__GA__ = {
  version: 1,
  getState,
  state: getState,
  snapshot: getState,
  status: () => (uiPhase === 'ready' ? 'ready' : uiPhase === 'paused' ? 'paused' : S.status),
  start(opts) {
    startRun(opts !== undefined ? opts : { seed: initialSeed, zone: saveData.currentStage });
    return getState();
  },
  reset(opts) {
    resetToReady(opts !== undefined ? opts : { seed: initialSeed, zone: saveData.currentStage });
    return getState();
  },
  step(action) {
    if (uiPhase === 'ready' || uiPhase === 'paused') {
      setUiPhase('playing');
    }
    const id = typeof action === 'string' ? action : action?.id || 'wait';
    const frames = typeof action === 'object' && Number(action?.frames) > 0 ? Math.min(60, Number(action.frames)) : 12;

    const heldInput =
      id === 'right' || id === 'move-right' ? { right: true } :
      id === 'left' || id === 'move-left' ? { left: true } :
      id === 'up' || id === 'move-up' ? { up: true } :
      id === 'down' || id === 'move-down' ? { down: true } :
      id === 'jump' ? { jump: true, right: true } :
      id === 'attack' || id === 'combo' ? { attack: true } :
      id === 'special' ? { special: true } :
      id === 'heavy' || id === 'grab' ? { heavy: true } :
      id === 'dash' ? { dash: true, right: true } :
      (typeof action === 'object' && action?.input ? action.input : {});

    for (let i = 0; i < frames; i++) {
      // Edge-trigger combat buttons on frame 0 so repeated step('attack') chains smoothly!
      const frameInput = i === 0
        ? heldInput
        : {
            left: Boolean(heldInput.left),
            right: Boolean(heldInput.right),
            up: Boolean(heldInput.up),
            down: Boolean(heldInput.down),
          };
      const evs = stepSimulation(S, frameInput, FIXED_DT);
      if (evs.length) handleEvents(evs);
    }

    maybeMidStageSave();
    syncHud();
    renderer.render(S);
    return getState();
  },
  progress: () => getProgressRatio(S),
};

// =========================================================================
// Main 60 Hz Fixed-Step Loop
// =========================================================================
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
    // Keep neon signs flickering & wet street reflections alive behind title card!
    S.elapsedSec += dt;
  }

  renderer.render(S);
  requestAnimationFrame(loop);
}

// Boot
setTouchVisible(detectTouchDevice());
resize();
syncHud();
setUiPhase('ready');
renderer.render(S);
void storage.hydrate((recovered) => {
  saveData = recovered;
  if (uiPhase === 'ready') {
    S = createGameState({ seed: initialSeed, zone: saveData.currentStage });
    resize();
    syncReadyCard();
    syncHud();
    renderer.render(S);
  }
});
window.__GA_READY__ = true;
requestAnimationFrame(loop);
