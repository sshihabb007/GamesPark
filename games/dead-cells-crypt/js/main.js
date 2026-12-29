// Dead Cells: Crypt Run — Main Loop, Multi-Touch & Keyboard Input, Multi-Layer Persistence, and window.__GA__

import { FIXED_DT, CRYPT_BIOMES, createGameState, stepSimulation } from './engine.js';
import { CryptRenderer } from './renderer.js';
import { CryptAudio } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const GAME_ID = 'dead-cells-crypt';
const SAVE_KEY = 'gamespark_dead_cells_crypt_save_v1';
const TOTAL_STAGES = CRYPT_BIOMES.length;
const FLUSH_THROTTLE_MS = 1200;
const params = new URLSearchParams(window.location.search);
let runSeed = Number(params.get('seed')) || 4096;

// DOM refs
const canvas = document.getElementById('game-canvas');
const worldEl = document.getElementById('world');
const hudHpFill = document.getElementById('hud-hp-fill');
const hudHpText = document.getElementById('hud-hp-text');
const hudCells = document.getElementById('hud-cells');
const hudScore = document.getElementById('hud-score');
const hudCombo = document.getElementById('hud-combo');
const hudStage = document.getElementById('hud-stage');
const cdBow = document.getElementById('cd-bow');
const cdGrenade = document.getElementById('cd-grenade');
const stageBanner = document.getElementById('stage-banner');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');

const readyBest = document.getElementById('ready-best');
const readyCurrent = document.getElementById('ready-current');
const readyStage = document.getElementById('ready-stage');
const readyPlays = document.getElementById('ready-plays');
const pauseStageLabel = document.getElementById('pause-stage-label');

const endRibbon = document.getElementById('end-ribbon');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endCells = document.getElementById('end-cells');

const btnStart = document.getElementById('btn-start');
const btnNewRun = document.getElementById('btn-new-run');
const btnHub = document.getElementById('btn-hub');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnMute = document.getElementById('btn-mute');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnEndRestart = document.getElementById('btn-end-restart');
const touchControls = document.getElementById('touch-controls');
const touchBtnBow = document.getElementById('touch-btn-bow');
const touchBtnGrenade = document.getElementById('touch-btn-grenade');

const renderer = new CryptRenderer(canvas);
const audio = new CryptAudio();

function clampInt(val, lo, hi, fallback = lo) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const f = Math.floor(n);
  return f < lo ? lo : f > hi ? hi : f;
}

function getDepthLabel(stageNum) {
  const idx = clampInt(stageNum, 1, TOTAL_STAGES, 1) - 1;
  const biome = CRYPT_BIOMES[idx];
  return `Depth ${idx + 1} · ${biome.name}`;
}

function normalizeSave(raw = {}) {
  const bestScore = Math.max(0, clampInt(raw.bestScore, 0, Number.MAX_SAFE_INTEGER, 0));
  const cleared = Boolean(raw.cleared);
  let stage = cleared ? TOTAL_STAGES : clampInt(raw.stage, 1, TOTAL_STAGES, 1);
  const rawClearedCount = raw.clearedCount !== undefined && raw.clearedCount !== null
    ? clampInt(raw.clearedCount, 0, TOTAL_STAGES, 0)
    : (cleared ? TOTAL_STAGES : Math.max(0, stage - 1));
  const clearedCount = cleared ? TOTAL_STAGES : rawClearedCount;
  if (clearedCount > 0) {
    stage = Math.max(stage, Math.min(TOTAL_STAGES, clearedCount + 1));
  }
  const rawCurrent = raw.currentStage !== undefined && raw.currentStage !== null
    ? clampInt(raw.currentStage, 1, TOTAL_STAGES, 1)
    : stage;
  const currentStage = clampInt(rawCurrent, 1, stage, 1);
  const lastScore = Math.max(0, clampInt(raw.lastScore, 0, Number.MAX_SAFE_INTEGER, 0));
  const plays = Math.max(0, clampInt(raw.plays, 0, Number.MAX_SAFE_INTEGER, 0));
  const lpNum = Number(raw.lastPlayed);
  const lastPlayed = Number.isFinite(lpNum) && lpNum > 0 ? Math.floor(lpNum) : null;

  return {
    bestScore,
    stage,
    currentStage,
    currentStageLabel: getDepthLabel(currentStage),
    totalStages: TOTAL_STAGES,
    cleared,
    clearedCount,
    lastScore,
    plays,
    lastPlayed,
    inProgress: Boolean(raw.inProgress),
  };
}

const storage = createGameStorage({
  gameId: GAME_ID,
  key: SAVE_KEY,
  defaults: normalizeSave({}),
  normalize: normalizeSave,
});

let saveData = storage.load();
let lastThrottledFlushAt = 0;
let lastFlushedScore = 0;

function persistSave() {
  saveData = storage.save(saveData);
  lastFlushedScore = saveData.lastScore;
  lastThrottledFlushAt = Date.now();
}

function syncLiveProgressIntoSave({
  inProgress = null,
  stageClearedIdx = null,
  victory = false,
  touchTimestamp = false,
} = {}) {
  let dirty = false;
  const liveScore = Math.max(0, Math.floor(Number(S.score) || 0));
  if (liveScore > saveData.bestScore) {
    saveData.bestScore = liveScore;
    dirty = true;
  }
  if (uiPhase === 'playing' || uiPhase === 'paused' || uiPhase === 'ended') {
    if (liveScore !== saveData.lastScore) {
      saveData.lastScore = liveScore;
      dirty = true;
    }
  }
  const liveStage = clampInt(S.stageIdx + 1, 1, TOTAL_STAGES, 1);
  if (typeof stageClearedIdx === 'number') {
    const clearedNext = clampInt(stageClearedIdx + 1, 0, TOTAL_STAGES, 0);
    if (clearedNext > saveData.clearedCount) {
      saveData.clearedCount = clearedNext;
      dirty = true;
    }
    const unlockedStage = clampInt(stageClearedIdx + 2, 1, TOTAL_STAGES, 1);
    if (unlockedStage > saveData.stage) {
      saveData.stage = unlockedStage;
      dirty = true;
    }
  }
  if (victory) {
    if (!saveData.cleared) {
      saveData.cleared = true;
      dirty = true;
    }
    if (saveData.stage < TOTAL_STAGES) {
      saveData.stage = TOTAL_STAGES;
      dirty = true;
    }
    if (saveData.clearedCount < TOTAL_STAGES) {
      saveData.clearedCount = TOTAL_STAGES;
      dirty = true;
    }
  }
  const nextCurrent = clampInt(liveStage, 1, saveData.stage, 1);
  if ((uiPhase === 'playing' || uiPhase === 'paused' || uiPhase === 'ended') && saveData.currentStage !== nextCurrent) {
    saveData.currentStage = nextCurrent;
    saveData.currentStageLabel = getDepthLabel(nextCurrent);
    dirty = true;
  }
  if (typeof inProgress === 'boolean' && saveData.inProgress !== inProgress) {
    saveData.inProgress = inProgress;
    dirty = true;
  }
  if (touchTimestamp || dirty) {
    saveData.lastPlayed = Date.now();
    dirty = true;
  }
  return dirty;
}

function flushSaveNow(opts = {}) {
  const dirty = syncLiveProgressIntoSave({ ...opts, touchTimestamp: true });
  if (dirty || opts.force) {
    persistSave();
  }
}

function maybeFlushScoreProgress() {
  const liveScore = Math.max(0, Math.floor(Number(S.score) || 0));
  const now = Date.now();
  if (liveScore > lastFlushedScore && now - lastThrottledFlushAt >= FLUSH_THROTTLE_MS) {
    flushSaveNow({ inProgress: true });
  }
}

function getLifecycleSnapshot() {
  if (uiPhase === 'playing' || uiPhase === 'paused') {
    syncLiveProgressIntoSave({ inProgress: true, touchTimestamp: true });
    return saveData;
  }
  if (saveData.plays > 0 || saveData.bestScore > 0 || saveData.stage > 1 || saveData.cleared) {
    return saveData;
  }
  return null;
}

let S = createGameState({ seed: runSeed, stageIdx: saveData.currentStage - 1 });
let uiPhase = 'ready'; // 'ready' | 'playing' | 'paused' | 'ended'
let accumulator = 0;
let lastNow = 0;
let manualTouchOverride = null;

const keys = { left: false, right: false, down: false, jump: false, slash: false, bow: false, grenade: false, roll: false };
const touches = { left: false, right: false, down: false, jump: false, slash: false, bow: false, grenade: false, roll: false };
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

function clearAllInputs() {
  for (const k of Object.keys(keys)) keys[k] = false;
  for (const k of Object.keys(touches)) touches[k] = false;
  activePointers.clear();
  touchControls.querySelectorAll('.pad-btn').forEach((btn) => {
    btn.classList.remove('is-active', 'pressed');
  });
}

function showBanner(text) {
  stageBanner.textContent = text;
  stageBanner.hidden = false;
  stageBanner.style.animation = 'none';
  void stageBanner.offsetWidth;
  stageBanner.style.animation = '';
}

function syncHud() {
  const p = S.player;
  const pct = Math.max(0, Math.min(100, Math.round((p.hp / p.maxHp) * 100)));
  hudHpFill.style.width = `${pct}%`;
  hudHpFill.classList.toggle('is-low', pct <= 30);
  hudHpText.textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
  hudCells.textContent = `◆ ${S.cells}`;
  hudScore.textContent = String(S.score).padStart(6, '0');
  hudStage.textContent = S.stage.biome.banner;

  if (S.comboKills >= 2) {
    hudCombo.hidden = false;
    hudCombo.textContent = `×${S.comboKills}`;
  } else {
    hudCombo.hidden = true;
  }

  cdBow.classList.toggle('is-cooling', p.bowCd > 0);
  cdGrenade.classList.toggle('is-cooling', p.grenadeCd > 0);
  if (touchBtnBow) touchBtnBow.classList.toggle('is-cooling', p.bowCd > 0);
  if (touchBtnGrenade) touchBtnGrenade.classList.toggle('is-cooling', p.grenadeCd > 0);
  readyBest.textContent = saveData.bestScore.toLocaleString();
  if (readyCurrent) {
    readyCurrent.textContent = `Depth ${saveData.currentStage}`;
    readyCurrent.title = saveData.currentStageLabel;
  }
  readyStage.textContent = `${saveData.stage} / ${TOTAL_STAGES}${saveData.cleared ? ' ★' : ''}`;
  if (readyPlays) readyPlays.textContent = saveData.plays.toLocaleString();
  if (saveData.currentStage > 1) {
    btnStart.textContent = `Continue Depth ${saveData.currentStage}`;
    if (btnNewRun) btnNewRun.hidden = false;
  } else {
    btnStart.textContent = saveData.inProgress ? 'Continue Depth 1' : 'Enter The Crypt';
    if (btnNewRun) btnNewRun.hidden = true;
  }
  pauseStageLabel.textContent = S.stage.biome.banner;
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
  if (phase === 'paused' && prevPhase === 'playing') {
    flushSaveNow({ inProgress: true, force: true });
  }
  if (phase !== 'playing') {
    clearAllInputs();
  }
}

function startRun(options = false) {
  const opts = typeof options === 'boolean' ? { newSeed: options } : (options || {});
  const newSeed = Boolean(opts.newSeed);
  const requestedIdx = typeof opts.stageIdx === 'number'
    ? clampInt(opts.stageIdx, 0, TOTAL_STAGES - 1, 0)
    : (newSeed ? 0 : clampInt(saveData.currentStage - 1, 0, TOTAL_STAGES - 1, 0));

  try {
    audio.unlock();
  } catch {
    // ignore suspended audio context
  }
  if (newSeed) {
    runSeed = (runSeed * 31 + 137) % 999983;
  }
  S = createGameState({ seed: runSeed, stageIdx: requestedIdx });
  accumulator = 0;

  saveData.plays += 1;
  saveData.currentStage = clampInt(requestedIdx + 1, 1, Math.max(saveData.stage, requestedIdx + 1), 1);
  saveData.currentStageLabel = getDepthLabel(saveData.currentStage);
  saveData.lastScore = 0;
  saveData.inProgress = true;
  saveData.lastPlayed = Date.now();
  persistSave();

  setUiPhase('playing');
  syncHud();
  showBanner(S.stage.biome.banner);
  if (S.stage.biome.isBoss) audio.playBossRoar();
}

function resetRun(stageIdx = 0) {
  const targetIdx = clampInt(stageIdx, 0, TOTAL_STAGES - 1, 0);
  S = createGameState({ seed: runSeed, stageIdx: targetIdx });
  accumulator = 0;
  syncHud();
  setUiPhase('ready');
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'slash') audio.playSlash(ev.step);
    else if (ev.type === 'hit') audio.playHit(ev.crit);
    else if (ev.type === 'bow') audio.playBow();
    else if (ev.type === 'grenade_throw') audio.playGrenadeThrow();
    else if (ev.type === 'explosion') audio.playExplosion();
    else if (ev.type === 'roll') audio.playRoll();
    else if (ev.type === 'jump') audio.playJump(ev.double);
    else if (ev.type === 'cell') audio.playCell();
    else if (ev.type === 'pickup') audio.playPickup();
    else if (ev.type === 'player_hurt') audio.playPlayerHurt();
    else if (ev.type === 'boss_roar') audio.playBossRoar();
    else if (ev.type === 'portal') audio.playPortal();
    else if (ev.type === 'stage_change') {
      flushSaveNow({ stageClearedIdx: Math.max(0, ev.stageIdx - 1), inProgress: true, force: true });
      showBanner(ev.banner);
    } else if (ev.type === 'victory' || ev.type === 'gameover') {
      flushSaveNow({
        victory: ev.type === 'victory',
        inProgress: false,
        force: true,
      });
      if (ev.type === 'victory') {
        audio.playVictory();
        endRibbon.textContent = 'ELITE WARDEN VANQUISHED';
        endTitle.textContent = 'Crypt Run Complete!';
      } else {
        endRibbon.textContent = 'PRISONER FALLEN';
        endTitle.textContent = 'Claimed by the Crypt';
      }
      endCause.textContent = S.cause;
      endScore.textContent = S.score.toLocaleString();
      endBest.textContent = saveData.bestScore.toLocaleString();
      endCells.textContent = String(S.cells);
      setUiPhase('ended');
    }
  }
}

// ==========================================================================
// Keyboard & Multi-Touch Virtual Controls
// ==========================================================================
function setKeyState(code, down) {
  if (code === 'ArrowLeft' || code === 'KeyA') keys.left = down;
  else if (code === 'ArrowRight' || code === 'KeyD') keys.right = down;
  else if (code === 'ArrowDown' || code === 'KeyS') keys.down = down;
  else if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') keys.jump = down;
  else if (code === 'KeyJ' || code === 'KeyZ') keys.slash = down;
  else if (code === 'KeyK' || code === 'KeyX') keys.bow = down;
  else if (code === 'KeyE' || code === 'KeyC') keys.grenade = down;
  else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyL') keys.roll = down;
}

window.addEventListener('keydown', (e) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  if (e.code === 'Escape' && !e.repeat) {
    if (uiPhase === 'playing') setUiPhase('paused');
    else if (uiPhase === 'paused') setUiPhase('playing');
    return;
  }
  if (e.code === 'KeyM' && !e.repeat) {
    toggleMute();
    return;
  }
  if (e.code === 'KeyR' && !e.repeat && uiPhase !== 'ready') {
    startRun({ newSeed: true, stageIdx: 0 });
    return;
  }
  if (e.code === 'Enter' && uiPhase === 'ready') {
    startRun({ newSeed: false, stageIdx: saveData.currentStage - 1 });
    return;
  }
  audio.unlock();
  setKeyState(e.code, true);
});

window.addEventListener('keyup', (e) => {
  setKeyState(e.code, false);
});

window.addEventListener('blur', clearAllInputs);
window.addEventListener('pagehide', clearAllInputs);

function detectTouchNeeded() {
  if (manualTouchOverride !== null) return manualTouchOverride;
  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.isTouchDevice === 'function' && window.GamesParkLandscape.isTouchDevice()) {
    return true;
  }
  const coarse = window.matchMedia && window.matchMedia('(hover: none), (pointer: coarse)').matches;
  return 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0 || coarse || window.innerWidth <= 960;
}

function setTouchVisible(show) {
  const vis = Boolean(show);
  document.body.classList.toggle('touch-open', vis);
  document.body.classList.toggle('touch-closed', !vis && manualTouchOverride === false);
  btnTouchToggle.setAttribute('aria-pressed', String(vis));
}

function refreshTouchControls() {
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

const releaseTouchGlobal = (e) => {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.delete(e.pointerId);
  refreshTouchControls();
};

touchControls.querySelectorAll('.pad-btn').forEach((btn) => {
  const action = btn.dataset.touch;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    try { btn.setPointerCapture(e.pointerId); } catch {}
    activePointers.set(e.pointerId, action);
    refreshTouchControls();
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

function toggleMute() {
  const next = !audio.muted;
  audio.setMuted(next);
  iconSndOn.hidden = next;
  iconSndOff.hidden = !next;
  btnMute.setAttribute('aria-pressed', String(next));
}

btnStart.addEventListener('click', () => startRun({ newSeed: false, stageIdx: saveData.currentStage - 1 }));
if (btnNewRun) {
  btnNewRun.addEventListener('click', () => startRun({ newSeed: true, stageIdx: 0 }));
}
btnTouchToggle.addEventListener('click', () => {
  const next = !document.body.classList.contains('touch-open');
  manualTouchOverride = next;
  setTouchVisible(next);
});
btnMute.addEventListener('click', toggleMute);
if (btnRestart) btnRestart.addEventListener('click', () => startRun({ newSeed: true, stageIdx: S.stageIdx }));
btnPause.addEventListener('click', () => {
  if (uiPhase === 'playing') setUiPhase('paused');
  else if (uiPhase === 'paused') setUiPhase('playing');
});
btnResume.addEventListener('click', () => { if (uiPhase === 'paused') setUiPhase('playing'); });
btnPauseRestart.addEventListener('click', () => startRun({ newSeed: true, stageIdx: 0 }));
btnEndRestart.addEventListener('click', () => startRun({ newSeed: true, stageIdx: 0 }));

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
    clearAllInputs();
    if (uiPhase === 'playing') {
      setUiPhase('paused');
    }
  }
});

storage.attachLifecycleFlush(getLifecycleSnapshot);

function resize() {
  const stageSize = window.GamesParkLandscape && typeof window.GamesParkLandscape.getStageSize === 'function'
    ? window.GamesParkLandscape.getStageSize(worldEl)
    : (() => {
        const rect = worldEl.getBoundingClientRect();
        return { width: worldEl.clientWidth || rect.width, height: worldEl.clientHeight || rect.height };
      })();
  renderer.resize(stageSize.width || window.innerWidth, stageSize.height || window.innerHeight);
  setTouchVisible(detectTouchNeeded());
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
if (typeof ResizeObserver === 'function' && worldEl) {
  new ResizeObserver(resize).observe(worldEl);
}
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

function readMergedInput() {
  return {
    left: keys.left || touches.left,
    right: keys.right || touches.right,
    down: keys.down || touches.down,
    jump: keys.jump || touches.jump,
    slash: keys.slash || touches.slash,
    bow: keys.bow || touches.bow,
    grenade: keys.grenade || touches.grenade,
    roll: keys.roll || touches.roll,
  };
}

// ==========================================================================
// Game-Anything Contract (window.__GA__)
// ==========================================================================
function getSafeState() {
  return {
    phase: uiPhase,
    status: S.status,
    stage: S.stageIdx + 1,
    currentStage: saveData.currentStage,
    stageName: S.stage.biome.name,
    score: S.score,
    cells: S.cells,
    kills: S.kills,
    bestScore: saveData.bestScore,
    plays: saveData.plays,
    clearedCount: saveData.clearedCount,
    cleared: saveData.cleared,
    player: {
      x: Math.round(S.player.x),
      y: Math.round(S.player.y),
      hp: Math.ceil(S.player.hp),
      maxHp: S.player.maxHp,
      onGround: S.player.onGround,
      rolling: S.player.rollTimer > 0,
    },
    enemiesRemaining: S.stage.enemies.length,
  };
}

window.__GA__ = {
  version: 1,
  getState: getSafeState,
  state: getSafeState,
  start(opts) {
    if (typeof opts === 'number') {
      startRun({ stageIdx: opts, newSeed: false });
    } else if (opts && typeof opts === 'object') {
      startRun(opts);
    } else {
      startRun({ stageIdx: saveData.currentStage - 1, newSeed: false });
    }
    renderer.render(S);
    return getSafeState();
  },
  reset(seed) {
    let targetStageIdx = 0;
    if (typeof seed === 'number') runSeed = seed;
    else if (seed && typeof seed === 'object') {
      if (typeof seed.seed === 'number') runSeed = seed.seed;
      if (typeof seed.stageIdx === 'number') targetStageIdx = seed.stageIdx;
    }
    resetRun(targetStageIdx);
    renderer.render(S);
    return getSafeState();
  },
  status: () => (uiPhase === 'ready' ? 'ready' : S.status),
  step(action) {
    if (uiPhase === 'ready') startRun(false);
    const id = typeof action === 'string' ? action : action?.id;
    const inp =
      id === 'right' ? { right: true } :
      id === 'left' ? { left: true } :
      id === 'jump' ? { right: true, jump: true } :
      id === 'slash' ? { slash: true } :
      id === 'bow' ? { bow: true } :
      id === 'grenade' ? { grenade: true } :
      id === 'roll' ? { right: true, roll: true } : {};
    for (let i = 0; i < 10; i++) {
      const evs = stepSimulation(S, inp, FIXED_DT);
      if (evs.length) handleEvents(evs);
    }
    syncHud();
    renderer.render(S);
    return true;
  },
  progress: () => Math.min(1, (S.stageIdx + (S.player.x / Math.max(1, S.stage.worldW))) / CRYPT_BIOMES.length),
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
      const evs = stepSimulation(S, inp, FIXED_DT);
      if (evs.length) handleEvents(evs);
      accumulator -= FIXED_DT;
    }
    maybeFlushScoreProgress();
    syncHud();
  } else if (uiPhase === 'ready') {
    // Animate atmospheric torches, scarf, and floating Cells behind ready overlay
    S.elapsedSec += dt;
    for (const pk of S.stage.pickups) pk.bob += dt * 4.5;
  }

  renderer.render(S);
  requestAnimationFrame(loop);
}

// Boot
resize();
syncHud();
setUiPhase('ready');
renderer.render(S);
void storage.hydrate((recovered) => {
  saveData = recovered;
  if (uiPhase === 'ready') {
    S = createGameState({ seed: runSeed, stageIdx: saveData.currentStage - 1 });
    syncHud();
    renderer.render(S);
  } else {
    syncHud();
  }
});
window.__GA_READY__ = true;
requestAnimationFrame(loop);
