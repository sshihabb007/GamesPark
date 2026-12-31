// Cannoli Fury 2 — Main Game Controller, Multi-Touch & Desktop Inputs,
// LocalStorage Save (gamespark_cannoli_fury_save_v1), and window.__GA__ v1 API.

import {
  FIXED_DT,
  WEAPONS,
  STAGE_DEFS,
  createGameState,
  stepSimulation,
} from './engine.js';
import { ComicRenderer } from './renderer.js';
import { NoirAudio } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const GAME_ID = 'cannoli-fury';
const SAVE_KEY = 'gamespark_cannoli_fury_save_v1';
const TOTAL_STAGES = STAGE_DEFS.length;
const MID_SAVE_INTERVAL_MS = 1500;
const params = new URLSearchParams(window.location.search);
const initialSeed = Number(params.get('seed')) || 1944;

// DOM references
const canvas = document.getElementById('game-canvas');
const worldEl = document.getElementById('world');
const hudHp = document.getElementById('hud-hp');
const hudWeapon = document.getElementById('hud-weapon');
const hudGrenades = document.getElementById('hud-grenades');
const hudScore = document.getElementById('hud-score');
const hudStage = document.getElementById('hud-stage');
const hudCombo = document.getElementById('hud-combo');
const stageBanner = document.getElementById('stage-banner');
const touchWpnLabel = document.getElementById('touch-wpn-label');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');
const stageSelectGrid = document.getElementById('stage-select-grid');
const readyBest = document.getElementById('ready-best');
const readyProgress = document.getElementById('ready-progress');
const readyCleared = document.getElementById('ready-cleared');
const readyPlays = document.getElementById('ready-plays');
const pauseStageLabel = document.getElementById('pause-stage-label');

const endRibbon = document.getElementById('end-ribbon');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endKills = document.getElementById('end-kills');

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
const btnEndMenu = document.getElementById('btn-end-menu');
const touchControls = document.getElementById('touch-controls');

const renderer = new ComicRenderer(canvas);
const audio = new NoirAudio();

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
let S = createGameState({ seed: initialSeed + selectedStage * 31, stageIndex: selectedStage });
let uiPhase = 'ready'; // 'ready' | 'playing' | 'paused' | 'ended'
let accumulator = 0;
let lastNow = 0;
let manualTouchOverride = null;
let bannerTimer = null;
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

// Live Input Buffers
const keys = {
  left: false,
  right: false,
  down: false,
  jump: false,
  fire: false,
  grenade: false,
  weaponCycle: false,
  dash: false,
  reload: false,
  aimUp: false,
  aimDown: false,
};
let pendingWeaponSelect = null;

const mouse = {
  downLeft: false,
  downRight: false,
};

const touches = {
  left: false,
  right: false,
  down: false,
  jump: false,
  fire: false,
  grenade: false,
  weapon: false,
  dash: false,
};
const activePointers = new Map();
let aimTouchPointerId = null;

function haptic(ms) {
  try {
    if (window.AndroidHaptics) window.AndroidHaptics.vibrate(ms);
    else if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    // ignore
  }
}

function updateReadyUi() {
  const savedIdx = Math.max(0, Math.min(TOTAL_STAGES - 1, saveData.currentStage - 1));
  const showSavedMark = saveData.currentStage > 1 || saveData.inProgress || saveData.plays > 0;
  readyBest.textContent = saveData.bestScore.toLocaleString();
  readyProgress.textContent = saveData.currentStageLabel;
  if (readyCleared) {
    readyCleared.textContent = saveData.cleared ? `${TOTAL_STAGES}/${TOTAL_STAGES} ★` : `${saveData.clearedCount}/${TOTAL_STAGES}`;
  }
  if (readyPlays) {
    readyPlays.textContent = String(saveData.plays);
  }
  stageSelectGrid.querySelectorAll('.stage-tile').forEach((btn) => {
    const idx = Number(btn.getAttribute('data-stage'));
    btn.classList.toggle('is-selected', idx === selectedStage);
    btn.classList.toggle('is-saved-current', showSavedMark && idx === savedIdx);
  });

  const canContinue = saveData.currentStage > 1 || saveData.inProgress;
  if (canContinue && selectedStage === savedIdx) {
    btnStart.textContent = `Continue Stage ${saveData.currentStage}`;
  } else if (selectedStage > 0) {
    btnStart.textContent = `Play Stage ${selectedStage + 1}`;
  } else {
    btnStart.textContent = 'Enter Warehouse';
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
  }, 2200);
}

function isEmbeddedInFrame() {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}
if (btnHub) btnHub.hidden = isEmbeddedInFrame();

function clearAllInputs() {
  Object.keys(keys).forEach((k) => { keys[k] = false; });
  Object.keys(touches).forEach((k) => { touches[k] = false; });
  mouse.downLeft = false;
  mouse.downRight = false;
  activePointers.clear();
  aimTouchPointerId = null;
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
    updateReadyUi();
  } else if (next === 'paused') {
    pauseStageLabel.textContent = `Stage ${S.stage.def.number} · ${S.stage.def.name}`;
    audio.stopBgm();
    if (prevPhase === 'playing') {
      flushActiveProgress(true);
    }
  } else if (next === 'playing') {
    audio.unlock();
    audio.startBgm(S.bossSpawned ? 'boss' : 'normal');
  } else if (next === 'ended') {
    audio.stopBgm();
  }
}

function syncHud() {
  const p = S.player;
  const wpn = WEAPONS[p.weaponIndex];
  const ammoVal = p.ammo[p.weaponIndex];
  hudHp.textContent = `♥ ${Math.max(0, Math.round(p.hp))}`;
  hudWeapon.textContent = p.reloadTimer > 0
    ? `${wpn.short} RLD`
    : wpn.id === 'grenade'
      ? `TNT ${ammoVal}/${p.maxGrenades}`
      : `${wpn.short} ${ammoVal}/${wpn.magSize}`;
  hudGrenades.textContent = `💣 ${p.ammo[2]}`;
  hudScore.textContent = String(S.score).padStart(6, '0');
  hudStage.textContent = `STAGE ${S.stage.def.number} · ${S.stage.def.name.toUpperCase()}`;
  if (touchWpnLabel) touchWpnLabel.textContent = wpn.short.slice(0, 5);

  if (S.combo >= 2) {
    hudCombo.hidden = false;
    hudCombo.textContent = `×${S.combo}`;
  } else {
    hudCombo.hidden = true;
  }
}

function presentEnd(won) {
  const reachedStage = Math.min(TOTAL_STAGES, Math.max(1, S.stageIndex + 1));
  selectedStage = won ? TOTAL_STAGES - 1 : S.stageIndex;
  persistSave({
    bestScore: Math.max(saveData.bestScore, S.score),
    stage: won ? TOTAL_STAGES : Math.max(saveData.stage, reachedStage),
    currentStage: won ? TOTAL_STAGES : reachedStage,
    currentStageLabel: formatStageLabel(won ? TOTAL_STAGES : reachedStage),
    cleared: won || saveData.cleared,
    clearedCount: won ? TOTAL_STAGES : saveData.clearedCount,
    lastScore: S.score,
    lastPlayed: Date.now(),
    inProgress: false,
  });

  endRibbon.textContent = won ? 'CAPO DEFEATED!' : 'WHACKED!';
  endTitle.textContent = won ? 'Leave The Gun, Take The Cannoli!' : 'Down In The Warehouse';
  endCause.textContent = won
    ? 'All 3 gangster warehouse stages cleared and Capo Don Ironclad brought down!'
    : `Fell during Stage ${S.stage.def.number} (${S.stage.def.name}) with ${S.kills} thugs KO'd.`;
  endScore.textContent = S.score.toLocaleString();
  endBest.textContent = saveData.bestScore.toLocaleString();
  endKills.textContent = String(S.kills);
  setUiPhase('ended');
}

function handleEvents(events) {
  if (!events || !events.length) return;
  for (const ev of events) {
    audio.playEvent(ev);
    if (ev.kind === 'shotgun') haptic(20);
    else if (ev.kind === 'explosion') haptic(40);
    else if (ev.kind === 'player_hit') haptic(35);
    else if (ev.kind === 'boss_intro') {
      audio.setBgmMode('boss');
      showStageBanner('BOSS WAVE · CAPO DON IRONCLAD');
    } else if (ev.kind === 'stage_clear') {
      const clearedNum = Math.min(TOTAL_STAGES, Math.max(1, S.stageIndex + 1));
      const nextStageNum = Math.min(TOTAL_STAGES, S.stageIndex + 2);
      const isFinalWin = S.status === 'victory';
      selectedStage = isFinalWin ? TOTAL_STAGES - 1 : nextStageNum - 1;
      persistSave({
        bestScore: Math.max(saveData.bestScore, S.score),
        stage: Math.max(saveData.stage, nextStageNum),
        currentStage: isFinalWin ? TOTAL_STAGES : nextStageNum,
        currentStageLabel: formatStageLabel(isFinalWin ? TOTAL_STAGES : nextStageNum),
        cleared: isFinalWin || saveData.cleared,
        clearedCount: isFinalWin ? TOTAL_STAGES : Math.max(saveData.clearedCount, clearedNum),
        lastScore: S.score,
        lastPlayed: Date.now(),
        inProgress: !isFinalWin,
      });
      showStageBanner(`STAGE ${S.stage.def.number} CLEARED!`);
    } else if (ev.kind === 'stage_load') {
      selectedStage = S.stageIndex;
      flushActiveProgress(true);
      audio.setBgmMode('normal');
      showStageBanner(`STAGE ${ev.stageIndex + 1} · ${ev.name.toUpperCase()}`);
    } else if (ev.kind === 'campaign_won') {
      presentEnd(true);
    } else if (ev.kind === 'game_over') {
      presentEnd(false);
    }
  }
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

function startRun(stageArg = selectedStage, seedOverride = null) {
  selectedStage = resolveStageIndex(stageArg, selectedStage);
  const seedVal =
    seedOverride !== null && Number.isFinite(Number(seedOverride))
      ? Number(seedOverride)
      : stageArg && typeof stageArg === 'object' && Number.isFinite(Number(stageArg.seed))
        ? Number(stageArg.seed)
        : initialSeed + selectedStage * 31;

  S = createGameState({ seed: seedVal, stageIndex: selectedStage });
  S.viewWidth = renderer.viewWidth;
  accumulator = 0;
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
  showStageBanner(`STAGE ${S.stage.def.number} · ${S.stage.def.name.toUpperCase()}`);
  renderer.render(S);
}

function resetToReady(stageIdx = null) {
  const targetIdx =
    stageIdx !== null && Number.isFinite(Number(stageIdx))
      ? Math.max(0, Math.min(TOTAL_STAGES - 1, Math.floor(Number(stageIdx))))
      : Math.max(0, Math.min(TOTAL_STAGES - 1, saveData.currentStage - 1));
  selectedStage = targetIdx;
  userPickedStage = false;
  S = createGameState({ seed: initialSeed + selectedStage * 31, stageIndex: selectedStage });
  S.viewWidth = renderer.viewWidth;
  accumulator = 0;
  syncHud();
  setUiPhase('ready');
  renderer.render(S);
}

function detectTouchDevice() {
  return (
    Boolean(window.GamesParkLandscape && window.GamesParkLandscape.isTouchDevice()) ||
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

function toggleMute() {
  audio.setMuted(!audio.isMuted());
  const muted = audio.isMuted();
  iconSndOn.hidden = muted;
  iconSndOff.hidden = !muted;
  btnMute.setAttribute('aria-pressed', String(muted));
}

function readMergedInput() {
  let gLeft = false;
  let gRight = false;
  let gDown = false;
  let gJump = false;
  let gFire = false;
  let gGrenade = false;
  let gWeapon = false;
  let gDash = false;
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[0];
    if (pad) {
      gLeft = pad.axes[0] < -0.35 || Boolean(pad.buttons[14]?.pressed);
      gRight = pad.axes[0] > 0.35 || Boolean(pad.buttons[15]?.pressed);
      gDown = pad.axes[1] > 0.48 || Boolean(pad.buttons[13]?.pressed);
      gJump = Boolean(pad.buttons[0]?.pressed);
      gFire = Boolean(pad.buttons[2]?.pressed || pad.buttons[7]?.pressed);
      gGrenade = Boolean(pad.buttons[1]?.pressed || pad.buttons[5]?.pressed);
      gWeapon = Boolean(pad.buttons[3]?.pressed);
      gDash = Boolean(pad.buttons[4]?.pressed || pad.buttons[6]?.pressed);
    }
  } catch {
    // ignore gamepad restrictions
  }

  const sel = pendingWeaponSelect;
  pendingWeaponSelect = null;

  return {
    left: keys.left || touches.left || gLeft,
    right: keys.right || touches.right || gRight,
    down: keys.down || touches.down || gDown,
    jump: keys.jump || touches.jump || gJump,
    fire: keys.fire || mouse.downLeft || touches.fire || gFire,
    grenade: keys.grenade || mouse.downRight || touches.grenade || gGrenade,
    weaponCycle: keys.weaponCycle || touches.weapon || gWeapon,
    dash: keys.dash || touches.dash || gDash,
    reload: keys.reload,
    aimUp: keys.aimUp,
    aimDown: keys.aimDown || touches.down || gDown,
    selectWeapon: sel,
  };
}

// ============================================================================
// Desktop Keyboard + 360° Mouse Aiming
// ============================================================================
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();

  if (e.key === 'Escape') {
    if (uiPhase === 'playing') { e.preventDefault(); setUiPhase('paused'); }
    else if (uiPhase === 'paused') { e.preventDefault(); setUiPhase('playing'); }
    return;
  }
  if (k === 'm') {
    e.preventDefault();
    toggleMute();
    return;
  }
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

  if (k === 'a' || k === 'arrowleft') { keys.left = true; e.preventDefault(); }
  else if (k === 'd' || k === 'arrowright') { keys.right = true; e.preventDefault(); }
  else if (k === 's' || k === 'arrowdown') { keys.down = true; keys.aimDown = true; e.preventDefault(); }
  else if (e.key === ' ' || k === 'w' || k === 'arrowup') { keys.jump = true; keys.aimUp = k === 'w' || k === 'arrowup'; e.preventDefault(); }
  else if (k === 'j') { keys.fire = true; e.preventDefault(); }
  else if (k === 'k' || k === 'g') { keys.grenade = true; e.preventDefault(); }
  else if (k === 'l' || k === 'q') { keys.weaponCycle = true; e.preventDefault(); }
  else if (k === '1') { pendingWeaponSelect = 0; }
  else if (k === '2') { pendingWeaponSelect = 1; }
  else if (k === '3') { pendingWeaponSelect = 2; }
  else if (k === 'e') { keys.reload = true; }
  else if (e.key === 'Shift') { keys.dash = true; e.preventDefault(); }
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'a' || k === 'arrowleft') keys.left = false;
  else if (k === 'd' || k === 'arrowright') keys.right = false;
  else if (k === 's' || k === 'arrowdown') { keys.down = false; keys.aimDown = false; }
  else if (e.key === ' ' || k === 'w' || k === 'arrowup') { keys.jump = false; keys.aimUp = false; }
  else if (k === 'j') keys.fire = false;
  else if (k === 'k' || k === 'g') keys.grenade = false;
  else if (k === 'l' || k === 'q') keys.weaponCycle = false;
  else if (k === 'e') keys.reload = false;
  else if (e.key === 'Shift') keys.dash = false;
});

window.addEventListener('blur', clearAllInputs);
window.addEventListener('pagehide', clearAllInputs);

// Mouse 360° aiming & firing on canvas
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    const pt = renderer.screenToLogical(e.clientX, e.clientY);
    S.mouseScreenX = pt.x;
    S.mouseScreenY = pt.y;
    S.mouseActive = true;
    S.aimMode = 'mouse';
  } else if (e.pointerId === aimTouchPointerId) {
    const pt = renderer.screenToLogical(e.clientX, e.clientY);
    S.mouseScreenX = pt.x;
    S.mouseScreenY = pt.y;
    S.mouseActive = true;
    S.aimMode = 'mouse';
  }
});

canvas.addEventListener('pointerdown', (e) => {
  if (uiPhase !== 'playing') return;
  audio.unlock();
  const pt = renderer.screenToLogical(e.clientX, e.clientY);
  S.mouseScreenX = pt.x;
  S.mouseScreenY = pt.y;
  S.mouseActive = true;
  S.aimMode = 'mouse';

  if (e.pointerType === 'mouse') {
    if (e.button === 0) mouse.downLeft = true;
    else if (e.button === 2) mouse.downRight = true;
  } else {
    // Allow aiming directly by dragging on open canvas on touchscreens
    aimTouchPointerId = e.pointerId;
    try { canvas.setPointerCapture?.(e.pointerId); } catch {}
  }
});

const releaseCanvasPointer = (e) => {
  if (e.pointerType === 'mouse') {
    if (e.button === 0) mouse.downLeft = false;
    else if (e.button === 2) mouse.downRight = false;
  } else if (e.pointerId === aimTouchPointerId) {
    aimTouchPointerId = null;
    S.aimMode = 'auto';
  }
};
canvas.addEventListener('pointerup', releaseCanvasPointer);
canvas.addEventListener('pointercancel', releaseCanvasPointer);
canvas.addEventListener('lostpointercapture', releaseCanvasPointer);

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('wheel', (e) => {
  if (uiPhase !== 'playing') return;
  e.preventDefault();
  const dir = e.deltaY > 0 ? 1 : -1;
  pendingWeaponSelect = (S.player.weaponIndex + dir + WEAPONS.length) % WEAPONS.length;
}, { passive: false });

// ============================================================================
// Multi-Touch Virtual Gamepad (setPointerCapture for Simultaneous Actions)
// ============================================================================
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
  if (aimTouchPointerId === null) S.aimMode = 'auto';
  try { btn.setPointerCapture?.(e.pointerId); } catch {}
  activePointers.set(e.pointerId, btn.getAttribute('data-touch'));
  recomputeTouchButtons();
  haptic(12);
});

const releaseTouchPointer = (e) => {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.delete(e.pointerId);
  recomputeTouchButtons();
};

touchControls.addEventListener('pointerup', releaseTouchPointer);
touchControls.addEventListener('pointercancel', releaseTouchPointer);
touchControls.addEventListener('lostpointercapture', releaseTouchPointer);
window.addEventListener('pointerup', releaseTouchPointer);
window.addEventListener('pointercancel', releaseTouchPointer);

const unlockAudioOnce = () => {
  try { audio.unlock(); } catch {}
};
window.addEventListener('pointerdown', unlockAudioOnce, { passive: true, once: true });
window.addEventListener('touchstart', unlockAudioOnce, { passive: true, once: true });

// ============================================================================
// UI Buttons & Stage Selection
// ============================================================================
stageSelectGrid.querySelectorAll('.stage-tile').forEach((btn) => {
  btn.addEventListener('click', () => {
    userPickedStage = true;
    selectedStage = Number(btn.getAttribute('data-stage')) || 0;
    S = createGameState({ seed: initialSeed + selectedStage * 31, stageIndex: selectedStage });
    S.viewWidth = renderer.viewWidth;
    updateReadyUi();
    syncHud();
    renderer.render(S);
  });
});

btnStart.addEventListener('click', () => startRun(selectedStage));
btnTouchToggle.addEventListener('click', () => {
  const next = !document.body.classList.contains('touch-open');
  manualTouchOverride = next;
  setTouchVisible(next);
});
btnMute.addEventListener('click', toggleMute);
if (btnRestart) btnRestart.addEventListener('click', () => startRun(S.stageIndex));
btnPause.addEventListener('click', () => {
  if (uiPhase === 'playing') setUiPhase('paused');
  else if (uiPhase === 'paused') setUiPhase('playing');
});
btnResume.addEventListener('click', () => { if (uiPhase === 'paused') setUiPhase('playing'); });
btnPauseRetry.addEventListener('click', () => startRun(S.stageIndex));
btnPauseReset.addEventListener('click', () => resetToReady());
btnEndRestart.addEventListener('click', () => startRun(S.status === 'victory' ? 0 : S.stageIndex));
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

function handleResize() {
  const size = getStageViewportSize();
  renderer.resize(size.width, size.height);
  S.viewWidth = renderer.viewWidth;
  if (manualTouchOverride === null) {
    setTouchVisible(detectTouchDevice());
  }
  renderer.render(S);
}
window.addEventListener('resize', handleResize);
window.addEventListener('orientationchange', handleResize);
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(handleResize);
}
let graphicsBound = false;
function bindGraphicsQuality(reflow) {
  if (graphicsBound) return;
  if (window.GamesParkGraphics && typeof window.GamesParkGraphics.onChange === 'function') {
    graphicsBound = true;
    window.GamesParkGraphics.onChange(() => handleResize());
    if (reflow) handleResize();
  }
}
bindGraphicsQuality(false);
if (!graphicsBound) {
  window.addEventListener('DOMContentLoaded', () => bindGraphicsQuality(true), { once: true });
  window.addEventListener('load', () => bindGraphicsQuality(true), { once: true });
}

// ============================================================================
// Game-Anything v1 Contract (window.__GA__)
// ============================================================================
function getState() {
  const p = S.player;
  const wpn = WEAPONS[p.weaponIndex];
  return {
    phase: uiPhase,
    status: S.status,
    stage: S.stageIndex + 1,
    stageId: S.stage.def.id,
    stageName: S.stage.def.name,
    score: S.score,
    bestScore: Math.max(saveData.bestScore, S.score),
    kills: S.kills,
    combo: S.combo,
    player: {
      x: Math.round(p.x),
      y: Math.round(p.y),
      vx: Math.round(p.vx),
      vy: Math.round(p.vy),
      hp: Math.round(p.hp),
      weapon: wpn.id,
      ammo: p.ammo[p.weaponIndex],
      grenades: p.ammo[2],
      aimAngle: Number(p.aimAngle.toFixed(3)),
      onGround: p.onGround,
      crouching: Boolean(p.crouching),
    },
    enemiesRemaining: S.enemies.filter((e) => e.hp > 0).length + S.stage.enemySpawns.filter((sp) => !sp.spawned).length,
    barrelsRemaining: S.stage.barrels.filter((b) => !b.exploded).length,
    bossSpawned: S.bossSpawned,
    bossDefeated: S.bossDefeated,
  };
}

window.__GA__ = {
  version: 1,
  getState,
  state: getState,
  snapshot: getState,
  status: () => (uiPhase === 'ready' ? 'ready' : S.status === 'stage_clear' ? 'playing' : S.status),
  start(opts) {
    startRun(opts !== undefined ? opts : selectedStage);
    return getState();
  },
  reset(seedOrOpts) {
    const stageIdx = typeof seedOrOpts === 'object' && seedOrOpts !== null && typeof seedOrOpts.stage === 'number'
      ? seedOrOpts.stage
      : 0;
    const seedVal = typeof seedOrOpts === 'object' && seedOrOpts !== null
      ? (seedOrOpts.seed ?? initialSeed)
      : (typeof seedOrOpts === 'number' ? seedOrOpts : initialSeed);
    selectedStage = Math.max(0, Math.min(STAGE_DEFS.length - 1, stageIdx));
    S = createGameState({ seed: seedVal, stageIndex: selectedStage });
    S.viewWidth = renderer.viewWidth;
    accumulator = 0;
    syncHud();
    setUiPhase('playing');
    renderer.render(S);
    return getState();
  },
  step(action) {
    const id = typeof action === 'string' ? action : action?.id;
    if (uiPhase === 'ready') setUiPhase('playing');
    const inp = {
      left: id === 'move-left' || id === 'left',
      right: id === 'move-right' || id === 'right',
      down: id === 'drop' || id === 'down',
      jump: id === 'jump' || id === 'jump-right',
      fire: id === 'fire' || id === 'shoot',
      grenade: id === 'grenade' || id === 'bomb',
      weaponCycle: id === 'switch-weapon' || id === 'weapon',
      dash: id === 'dash' || id === 'roll',
    };
    if (id === 'jump-right') inp.right = true;
    const ticks = typeof action === 'object' && action?.ticks ? action.ticks : 12;
    for (let i = 0; i < ticks; i++) {
      const evs = stepSimulation(S, inp, FIXED_DT);
      if (evs.length) handleEvents(evs);
    }
    maybeMidStageSave();
    syncHud();
    renderer.render(S);
    return true;
  },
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
    maybeMidStageSave();
    syncHud();
  } else if (uiPhase === 'ready') {
    // Keep Edison lamps swaying & rain drifting behind the ready modal!
    S.elapsedSec += dt;
    for (const drop of S.rainDrops) {
      drop.y += drop.speed * dt;
      drop.x -= drop.speed * 0.22 * dt;
      if (drop.y > 560) {
        drop.y = -20;
        drop.x = S.rng() * 1400;
      }
    }
  }

  renderer.render(S);
  requestAnimationFrame(loop);
}

// Boot
setTouchVisible(detectTouchDevice());
handleResize();
updateReadyUi();
syncHud();
setUiPhase('ready');
renderer.render(S);
void storage.hydrate((recovered) => {
  saveData = recovered;
  if (uiPhase === 'ready') {
    if (!userPickedStage) {
      selectedStage = Math.max(0, Math.min(TOTAL_STAGES - 1, saveData.currentStage - 1));
      S = createGameState({ seed: initialSeed + selectedStage * 31, stageIndex: selectedStage });
      S.viewWidth = renderer.viewWidth;
    }
    updateReadyUi();
    syncHud();
    renderer.render(S);
  }
});
window.__GA_READY__ = true;
requestAnimationFrame(loop);
