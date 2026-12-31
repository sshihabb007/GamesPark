// Shank Fury 2 — Main Loop, Keyboard & Multi-Touch Input, Save Persistence & window.__GA__ (v1)

import {
  FIXED_DT,
  ZONES,
  createGameState,
  loadZoneIntoState,
  stepSimulation,
  hasActiveCounterPrompt,
} from './engine.js';
import { ShankRenderer } from './renderer.js';
import { ShankAudio } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const GAME_ID = 'shank-fury';
const SAVE_KEY = 'gamespark_shank_fury_save_v1';
const TOTAL_STAGES = ZONES.length;
const MID_SAVE_INTERVAL_MS = 1500;
const params = new URLSearchParams(window.location.search);
const initialSeed = Number(params.get('seed')) || 2026;

// DOM references
const canvas = document.getElementById('game-canvas');
const worldEl = document.getElementById('world');
const hudZone = document.getElementById('hud-zone');
const hudWave = document.getElementById('hud-wave');
const hudScore = document.getElementById('hud-score');
const hudHpFill = document.getElementById('hud-hp-fill');
const hudHpLag = document.getElementById('hud-hp-lag');
const hudHpText = document.getElementById('hud-hp-text');
const hudGrenadePips = Array.from(document.querySelectorAll('[data-grenade-idx]'));
const hudCounterHint = document.getElementById('hud-counter-hint');
const stageBanner = document.getElementById('stage-banner');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');

const zoneGrid = document.getElementById('zone-select-grid');
const readyBest = document.getElementById('ready-best');
const readyStage = document.getElementById('ready-stage');
const readyCleared = document.getElementById('ready-cleared');
const readyPlays = document.getElementById('ready-plays');
const pauseZoneLabel = document.getElementById('pause-zone-label');

const endRibbon = document.getElementById('end-ribbon');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endCombo = document.getElementById('end-combo');
const endCounters = document.getElementById('end-counters');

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
const touchGrenCount = document.getElementById('touch-gren-count');
const touchBtnCounter = document.getElementById('touch-btn-counter');

const renderer = new ShankRenderer(canvas);
const audio = new ShankAudio();

function formatZoneLabel(zoneNum) {
  const n = Math.max(1, Math.min(TOTAL_STAGES, Math.floor(Number(zoneNum) || 1)));
  const def = ZONES[n - 1] || ZONES[0];
  return `Zone ${n}/${TOTAL_STAGES} · ${def.name}`;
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
let selectedZone = Math.max(0, Math.min(TOTAL_STAGES - 1, saveData.currentStage - 1));
let userPickedZone = false;
let S = createGameState({ seed: initialSeed, zoneIndex: selectedZone });
let uiPhase = 'ready'; // ready | playing | paused | ended
let accumulator = 0;
let lastNow = 0;
let manualTouchOverride = null;
let bannerTimeout = null;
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

function flushActiveProgress({ inProgress = true, clearedNow = false, clearedZones = null, nextZoneNum = null } = {}) {
  const curZone = nextZoneNum !== null
    ? Math.max(1, Math.min(TOTAL_STAGES, nextZoneNum))
    : Math.max(1, Math.min(TOTAL_STAGES, S.zoneIndex + 1));
  const nextCleared = clearedNow || S.cleared || saveData.cleared;
  const nextClearedCount = nextCleared
    ? TOTAL_STAGES
    : Math.min(TOTAL_STAGES, Math.max(saveData.clearedCount, clearedZones != null ? clearedZones : 0));

  persistSave({
    bestScore: Math.max(saveData.bestScore, S.score),
    stage: nextCleared ? TOTAL_STAGES : Math.max(saveData.stage, curZone),
    currentStage: clearedNow ? TOTAL_STAGES : curZone,
    currentStageLabel: formatZoneLabel(clearedNow ? TOTAL_STAGES : curZone),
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
  flushActiveProgress({ inProgress: true });
}

// Merged Keyboard + Multi-Touch Input State
const keys = { left: false, right: false, down: false, jump: false, knife: false, machete: false, counter: false, grenade: false };
const touches = { left: false, right: false, down: false, jump: false, knife: false, machete: false, counter: false, grenade: false };
const activePointers = new Map();

function readMergedInput() {
  return {
    left: keys.left || touches.left,
    right: keys.right || touches.right,
    down: keys.down || touches.down,
    jump: keys.jump || touches.jump,
    knife: keys.knife || touches.knife,
    machete: keys.machete || touches.machete,
    counter: keys.counter || touches.counter,
    grenade: keys.grenade || touches.grenade,
  };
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

function clearInputs() {
  for (const k of Object.keys(keys)) keys[k] = false;
  for (const k of Object.keys(touches)) touches[k] = false;
  activePointers.clear();
  document.querySelectorAll('.pad-btn').forEach((el) => el.classList.remove('is-active', 'pressed'));
}

function detectTouchViewport() {
  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.isTouchDevice === 'function' && window.GamesParkLandscape.isTouchDevice()) {
    return true;
  }
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(hover: none), (pointer: coarse)').matches;
  return 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0 || coarse || window.innerWidth <= 960;
}

function setTouchVisible(show) {
  const vis = Boolean(show);
  document.body.classList.toggle('touch-open', vis);
  document.body.classList.toggle('touch-closed', !vis && manualTouchOverride === false);
  btnTouchToggle.setAttribute('aria-pressed', vis ? 'true' : 'false');
}

function showBanner(text) {
  stageBanner.textContent = text;
  stageBanner.hidden = false;
  stageBanner.style.animation = 'none';
  void stageBanner.offsetWidth;
  stageBanner.style.animation = '';
  if (bannerTimeout) window.clearTimeout(bannerTimeout);
  bannerTimeout = window.setTimeout(() => {
    if (uiPhase === 'playing') stageBanner.hidden = true;
  }, 2200);
}

function buildZoneGrid() {
  const savedIdx = Math.max(0, Math.min(TOTAL_STAGES - 1, saveData.currentStage - 1));
  const showSavedMark = saveData.currentStage > 1 || saveData.inProgress || saveData.plays > 0;
  zoneGrid.replaceChildren();
  ZONES.forEach((z, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isSaved = showSavedMark && idx === savedIdx;
    btn.className = `zone-tile${idx === selectedZone ? ' is-selected' : ''}${isSaved ? ' is-saved-current' : ''}`;
    const badge = saveData.cleared ? '★' : idx + 1 <= saveData.stage ? '●' : '';
    btn.innerHTML = `<span class="zone-tile-code"><span>${z.code}</span><span>${badge}</span></span><span class="zone-tile-name">${z.name}</span>`;
    btn.addEventListener('click', () => {
      userPickedZone = true;
      selectedZone = idx;
      buildZoneGrid();
      loadZoneIntoState(S, selectedZone, { resetScore: true });
      syncHud();
      renderer.render(S);
    });
    zoneGrid.appendChild(btn);
  });
  readyBest.textContent = saveData.bestScore.toLocaleString();
  readyStage.textContent = saveData.currentStageLabel;
  readyCleared.textContent = saveData.cleared ? `${TOTAL_STAGES}/${TOTAL_STAGES} ★` : `${saveData.clearedCount}/${TOTAL_STAGES}`;
  if (readyPlays) readyPlays.textContent = String(saveData.plays);

  const canContinue = saveData.currentStage > 1 || saveData.inProgress;
  const zoneDef = ZONES[selectedZone] || ZONES[0];
  if (canContinue && selectedZone === savedIdx) {
    btnStart.textContent = `CONTINUE ${zoneDef.code}`;
  } else if (selectedZone > 0) {
    btnStart.textContent = `PLAY ${zoneDef.code}`;
  } else {
    btnStart.textContent = 'UNLEASH FURY';
  }
}

function syncHud() {
  const p = S.player;
  const hpPct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
  const lagPct = Math.max(hpPct, Math.min(100, (p.hpLag / p.maxHp) * 100));

  hudHpFill.style.width = `${hpPct}%`;
  hudHpLag.style.width = `${lagPct}%`;
  hudHpFill.classList.toggle('is-low', hpPct <= 30);
  hudHpText.textContent = String(Math.ceil(p.hp));

  hudScore.textContent = String(S.score);
  hudZone.textContent = S.zone.shortName;
  hudWave.textContent = `WAVE ${Math.min(S.zone.waves.length, S.waveIndex + 1)}/${S.zone.waves.length}`;

  hudGrenadePips.forEach((el, idx) => {
    const ready = idx < p.grenades;
    el.classList.toggle('is-ready', ready);
    el.classList.toggle('is-charging', !ready);
  });
  if (touchGrenCount) touchGrenCount.textContent = String(p.grenades);

  const counterLive = uiPhase === 'playing' && hasActiveCounterPrompt(S);
  hudCounterHint.hidden = !counterLive;
  if (touchBtnCounter) touchBtnCounter.classList.toggle('is-alert', counterLive);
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

  if (next !== 'playing') clearInputs();

  if (next === 'ready') {
    audio.stopBgm();
    buildZoneGrid();
  } else if (next === 'paused') {
    pauseZoneLabel.textContent = `${S.zone.code} · ${S.zone.name}`;
    audio.stopBgm();
    if (prevPhase === 'playing') {
      flushActiveProgress({ inProgress: true });
    }
  } else if (next === 'playing') {
    audio.unlock();
    const hasBoss = S.enemies.some((e) => e.isBoss && e.state !== 'dead');
    audio.startBgm(hasBoss);
  } else if (next === 'ended') {
    audio.stopBgm();
    const won = S.status === 'victory';
    selectedZone = won ? TOTAL_STAGES - 1 : S.zoneIndex;
    flushActiveProgress({ clearedNow: won, inProgress: false });
    endRibbon.textContent = won ? 'CARTEL CRUSHED!' : 'DOWNED IN THE YARD';
    endTitle.textContent = won ? 'EL CARNICERO FALLEN' : 'SHANK DEFEATED';
    endCause.textContent = S.cause || (won ? 'All 3 industrial zones cleared!' : 'The cartel overwhelmed you.');
    endScore.textContent = S.score.toLocaleString();
    endBest.textContent = saveData.bestScore.toLocaleString();
    endCombo.textContent = String(S.maxCombo);
    endCounters.textContent = String(S.totalCounters);
  }
}

function handleEvents(events) {
  for (const ev of events) {
    switch (ev.type) {
      case 'knife':
        audio.knifeSlash(ev.step);
        break;
      case 'machete':
        audio.macheteCleave(ev.launcher);
        break;
      case 'whip':
        audio.whipCrack();
        break;
      case 'counter_alert':
        audio.counterAlert();
        break;
      case 'counter':
        audio.counterBoom();
        break;
      case 'grenade_toss':
        audio.grenadeToss();
        break;
      case 'grenade_blast':
        audio.grenadeBlast();
        break;
      case 'enemy_hit':
        audio.enemyHit(ev.heavy, ev.juggle);
        break;
      case 'crate_break':
        audio.crateBreak();
        break;
      case 'pickup':
        audio.pickup();
        break;
      case 'player_hurt':
        audio.playerHurt();
        break;
      case 'jump':
        audio.jump();
        break;
      case 'land':
        audio.land();
        break;
      case 'boss_spawn':
        audio.bossRoar();
        audio.setBossMode(true);
        showBanner('BOSS · EL CARNICERO');
        break;
      case 'boss_roar':
        audio.bossRoar();
        break;
      case 'zone_clear': {
        audio.zoneClear();
        const clearedNum = Math.min(TOTAL_STAGES, Math.max(1, S.zoneIndex + 1));
        const nextZoneNum = Math.min(TOTAL_STAGES, S.zoneIndex + 2);
        selectedZone = nextZoneNum - 1;
        flushActiveProgress({ inProgress: true, clearedZones: clearedNum, nextZoneNum });
        showBanner(`${ev.zone.code} CLEARED! +500`);
        break;
      }
      case 'zone_entered':
        audio.setBossMode(false);
        selectedZone = S.zoneIndex;
        flushActiveProgress({ inProgress: true, clearedZones: S.zoneIndex });
        showBanner(`${ev.zone.code} · ${ev.zone.name}`);
        break;
      case 'victory':
        audio.victory();
        setUiPhase('ended');
        break;
      case 'defeat':
        audio.defeat();
        setUiPhase('ended');
        break;
      default:
        break;
    }
  }
}

function resolveZoneIndex(arg, fallbackIdx = selectedZone) {
  if (typeof arg === 'number' && Number.isFinite(arg)) {
    return Math.max(0, Math.min(TOTAL_STAGES - 1, Math.floor(arg)));
  }
  if (arg && typeof arg === 'object') {
    if (arg.zoneIndex !== undefined && arg.zoneIndex !== null && Number.isFinite(Number(arg.zoneIndex))) {
      return Math.max(0, Math.min(TOTAL_STAGES - 1, Math.floor(Number(arg.zoneIndex))));
    }
    if (arg.currentStage !== undefined && arg.currentStage !== null && Number.isFinite(Number(arg.currentStage))) {
      return Math.max(0, Math.min(TOTAL_STAGES - 1, Math.floor(Number(arg.currentStage)) - 1));
    }
    if (arg.zone !== undefined && arg.zone !== null && Number.isFinite(Number(arg.zone))) {
      const n = Math.floor(Number(arg.zone));
      return Math.max(0, Math.min(TOTAL_STAGES - 1, n >= 1 ? n - 1 : 0));
    }
    if (arg.stage !== undefined && arg.stage !== null && Number.isFinite(Number(arg.stage))) {
      const n = Math.floor(Number(arg.stage));
      return Math.max(0, Math.min(TOTAL_STAGES - 1, n >= 1 ? n - 1 : 0));
    }
  }
  return Math.max(0, Math.min(TOTAL_STAGES - 1, Math.floor(Number(fallbackIdx) || 0)));
}

function startRun(zoneArg = selectedZone) {
  selectedZone = resolveZoneIndex(zoneArg, selectedZone);
  const seedVal =
    zoneArg && typeof zoneArg === 'object' && Number.isFinite(Number(zoneArg.seed))
      ? Number(zoneArg.seed)
      : initialSeed;
  S = createGameState({ seed: seedVal, zoneIndex: selectedZone });
  const zoneNum = selectedZone + 1;
  persistSave({
    plays: saveData.plays + 1,
    stage: Math.max(saveData.stage, zoneNum),
    currentStage: zoneNum,
    currentStageLabel: formatZoneLabel(zoneNum),
    lastScore: S.score,
    lastPlayed: Date.now(),
    inProgress: true,
  });
  setUiPhase('playing');
  syncHud();
  showBanner(`${S.zone.code} · ${S.zone.name}`);
  renderer.render(S);
}

function returnToReady() {
  selectedZone = Math.max(0, Math.min(TOTAL_STAGES - 1, saveData.currentStage - 1));
  userPickedZone = false;
  loadZoneIntoState(S, selectedZone, { resetScore: true });
  setUiPhase('ready');
  syncHud();
  renderer.render(S);
}

function resetRun(seedArg) {
  const nextSeed = typeof seedArg === 'object' && seedArg !== null
    ? (seedArg.seed ?? initialSeed)
    : (typeof seedArg === 'number' ? seedArg : initialSeed);
  S = createGameState({ seed: nextSeed, zoneIndex: selectedZone });
  setUiPhase('playing');
  syncHud();
  renderer.render(S);
}

// ==========================================================================
// Desktop Keyboard Controls
// ==========================================================================
const KEY_MAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowUp: 'jump',
  KeyW: 'jump',
  Space: 'jump',
  KeyJ: 'knife',
  KeyK: 'machete',
  KeyL: 'counter',
  ShiftLeft: 'counter',
  ShiftRight: 'counter',
  KeyG: 'grenade',
  KeyE: 'grenade',
};

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (uiPhase === 'playing') setUiPhase('paused');
    else if (uiPhase === 'paused') setUiPhase('playing');
    return;
  }
  if (e.code === 'KeyM') {
    toggleMute();
    return;
  }
  if (e.code === 'KeyR' && uiPhase !== 'ready') {
    startRun(S.zoneIndex);
    return;
  }
  if (e.code === 'Enter' && uiPhase === 'ready') {
    startRun(selectedZone);
    return;
  }

  const mapped = KEY_MAP[e.code];
  if (mapped) {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    keys[mapped] = true;
  }
});

window.addEventListener('keyup', (e) => {
  const mapped = KEY_MAP[e.code];
  if (mapped) keys[mapped] = false;
});

window.addEventListener('blur', () => clearInputs());
window.addEventListener('pagehide', () => clearInputs());

// ==========================================================================
// Multi-Touch Virtual Controls (with setPointerCapture for simultaneous combos!)
// ==========================================================================
function recomputeTouchState() {
  for (const k of Object.keys(touches)) touches[k] = false;
  for (const act of activePointers.values()) {
    if (act in touches) touches[act] = true;
  }
  touchControls.querySelectorAll('[data-touch]').forEach((btn) => {
    const active = Boolean(touches[btn.dataset.touch]);
    btn.classList.toggle('is-active', active);
    btn.classList.toggle('pressed', active);
  });
}

const releaseTouchGlobal = (e) => {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.delete(e.pointerId);
  recomputeTouchState();
};

touchControls.querySelectorAll('[data-touch]').forEach((btn) => {
  const act = btn.dataset.touch;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    try {
      btn.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
    activePointers.set(e.pointerId, act);
    recomputeTouchState();
    haptic(12);
  });

  btn.addEventListener('pointerup', releaseTouchGlobal);
  btn.addEventListener('pointercancel', releaseTouchGlobal);
  btn.addEventListener('lostpointercapture', releaseTouchGlobal);
});

window.addEventListener('pointerup', releaseTouchGlobal);
window.addEventListener('pointercancel', releaseTouchGlobal);

const unlockAudioOnce = () => {
  try { audio.unlock(); } catch {}
};
window.addEventListener('pointerdown', unlockAudioOnce, { passive: true, once: true });
window.addEventListener('touchstart', unlockAudioOnce, { passive: true, once: true });

// ==========================================================================
// HUD & Overlay Buttons
// ==========================================================================
function toggleMute() {
  const next = !audio.muted;
  audio.setMuted(next);
  btnMute.setAttribute('aria-pressed', next ? 'true' : 'false');
  iconSndOn.hidden = next;
  iconSndOff.hidden = !next;
  if (!next && uiPhase === 'playing') {
    audio.unlock();
    audio.startBgm(S.enemies.some((e) => e.isBoss && e.state !== 'dead'));
  }
}

btnStart.addEventListener('click', () => startRun(selectedZone));
if (btnRestart) btnRestart.addEventListener('click', () => startRun(S.zoneIndex));
btnPause.addEventListener('click', () => {
  if (uiPhase === 'playing') setUiPhase('paused');
  else if (uiPhase === 'paused') setUiPhase('playing');
});
btnResume.addEventListener('click', () => {
  if (uiPhase === 'paused') setUiPhase('playing');
});
btnPauseRetry.addEventListener('click', () => startRun(S.zoneIndex));
btnPauseReset.addEventListener('click', () => returnToReady());
btnEndRestart.addEventListener('click', () => startRun(S.status === 'victory' ? 0 : S.zoneIndex));
btnEndTitle.addEventListener('click', () => returnToReady());
btnMute.addEventListener('click', toggleMute);
btnTouchToggle.addEventListener('click', () => {
  const next = !document.body.classList.contains('touch-open');
  manualTouchOverride = next;
  setTouchVisible(next);
});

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
    const curZone = Math.max(1, Math.min(TOTAL_STAGES, S.zoneIndex + 1));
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
    setTouchVisible(detectTouchViewport());
  }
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

// ==========================================================================
// Game-Anything v1 API (window.__GA__)
// ==========================================================================
function getState() {
  const aliveEnemies = S.enemies.filter((e) => e.state !== 'dead');
  return {
    game: 'shank-fury',
    phase: uiPhase,
    status: S.status === 'zone_clear' ? 'playing' : S.status,
    zoneIndex: S.zoneIndex,
    zoneCode: S.zone.code,
    zoneName: S.zone.name,
    wave: S.waveIndex + 1,
    score: S.score,
    bestScore: Math.max(saveData.bestScore, S.score),
    combo: S.comboCount,
    maxCombo: S.maxCombo,
    counters: S.totalCounters,
    juggles: S.totalJuggles,
    kills: S.kills,
    cleared: S.cleared || saveData.cleared,
    counterReady: hasActiveCounterPrompt(S),
    player: {
      x: Math.round(S.player.x),
      y: Math.round(S.player.y),
      hp: Math.round(S.player.hp),
      grenades: S.player.grenades,
      action: S.player.action,
      onGround: S.player.onGround,
    },
    enemiesRemaining: aliveEnemies.length + S.pendingSpawns.length,
  };
}

window.__GA__ = {
  version: 1,
  getState,
  state: getState,
  snapshot: getState,
  status: () => (uiPhase === 'ready' ? 'ready' : S.status === 'zone_clear' ? 'playing' : S.status),
  start(opts) {
    startRun(opts !== undefined ? opts : selectedZone);
    return getState();
  },
  reset(seedArg) {
    resetRun(seedArg);
    return getState();
  },
  step(action) {
    const id = typeof action === 'string' ? action : action?.id || 'wait';
    if (uiPhase !== 'playing') startRun(selectedZone);
    const inp = {
      left: id === 'left' || id === 'run-left',
      right: id === 'right' || id === 'run-right',
      down: id === 'down' || id === 'crouch',
      jump: id === 'jump' || id === 'jump-right',
      knife: id === 'knife' || id === 'attack',
      machete: id === 'machete' || id === 'launch',
      counter: id === 'counter' || id === 'whip',
      grenade: id === 'grenade',
    };
    if (id === 'jump-right') inp.right = true;

    for (let i = 0; i < 12; i++) {
      const evs = stepSimulation(S, i === 0 ? inp : { left: inp.left, right: inp.right, down: inp.down }, FIXED_DT);
      if (evs.length) handleEvents(evs);
    }
    maybeMidStageSave();
    syncHud();
    renderer.render(S);
    return getState();
  },
};

// ==========================================================================
// Main 60Hz Fixed-Step Animation Loop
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
    S.elapsedSec += dt;
    S.player.animTime += dt;
    S.player.bandanaPhase += dt * 7;
  }

  renderer.render(S);
  requestAnimationFrame(loop);
}

// Boot
setTouchVisible(detectTouchViewport());
resize();
buildZoneGrid();
syncHud();
setUiPhase('ready');
renderer.render(S);
void storage.hydrate((recovered) => {
  saveData = recovered;
  if (uiPhase === 'ready') {
    if (!userPickedZone) {
      selectedZone = Math.max(0, Math.min(TOTAL_STAGES - 1, saveData.currentStage - 1));
      loadZoneIntoState(S, selectedZone, { resetScore: true });
    }
    buildZoneGrid();
    syncHud();
    renderer.render(S);
  }
});
window.__GA_READY__ = true;
requestAnimationFrame(loop);
