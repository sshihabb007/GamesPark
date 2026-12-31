// Grimvalor: Dark Citadel — Main Application Wiring, Input, HUD & __GA__ Bridge

import { createAudio } from './audio.js';
import { createEngine } from './engine.js';
import { createRenderer } from './renderer.js';
import { createGameStorage } from './storage.js';

const SAVE_KEY = 'gamespark_grimvalor_souls_save_v1';
const TOTAL_ZONES = 3;
const ZONE_LABELS = [
  'Zone 1 · Hall of Lanterns',
  'Zone 2 · Sunken Nave',
  "Zone 3 · Iron Warden's Throne",
];

function formatZoneLabel(stageNum) {
  const idx = Math.max(0, Math.min(TOTAL_ZONES - 1, Math.floor(Number(stageNum) || 1) - 1));
  return ZONE_LABELS[idx] || ZONE_LABELS[0];
}

// ==========================================================================
// Save Persistence (Multi-layer browser + APK WebView + Hub iframe)
// ==========================================================================
const DEFAULT_SAVE = {
  bestScore: 0,
  stage: 1,
  currentStage: 1,
  currentStageLabel: ZONE_LABELS[0],
  totalStages: TOTAL_ZONES,
  cleared: false,
  clearedCount: 0,
  lastScore: 0,
  plays: 0,
  lastPlayed: null,
  inProgress: false,
};

function normalizeSave(raw) {
  const bestScore = Number.isFinite(Number(raw?.bestScore))
    ? Math.max(0, Math.floor(Number(raw.bestScore)))
    : 0;
  const stage = Number.isFinite(Number(raw?.stage))
    ? Math.min(TOTAL_ZONES, Math.max(1, Math.floor(Number(raw.stage))))
    : 1;
  const currentStage = Number.isFinite(Number(raw?.currentStage))
    ? Math.min(TOTAL_ZONES, Math.max(1, Math.floor(Number(raw.currentStage))))
    : stage;
  const currentStageLabel = (typeof raw?.currentStageLabel === 'string' && raw.currentStageLabel.trim())
    ? raw.currentStageLabel.trim()
    : formatZoneLabel(currentStage);
  const cleared = Boolean(raw?.cleared);
  const clearedCount = Number.isFinite(Number(raw?.clearedCount))
    ? Math.max(cleared ? 1 : 0, Math.floor(Number(raw.clearedCount)))
    : (cleared ? 1 : 0);
  const lastScore = Number.isFinite(Number(raw?.lastScore))
    ? Math.max(0, Math.floor(Number(raw.lastScore)))
    : bestScore;
  const plays = Number.isFinite(Number(raw?.plays))
    ? Math.max(0, Math.floor(Number(raw.plays)))
    : ((bestScore > 0 || stage > 1 || cleared) ? 1 : 0);
  const lastPlayed = (typeof raw?.lastPlayed === 'string' && raw.lastPlayed) ? raw.lastPlayed : null;

  return {
    bestScore,
    stage: Math.max(stage, currentStage),
    currentStage,
    currentStageLabel,
    totalStages: TOTAL_ZONES,
    cleared,
    clearedCount,
    lastScore,
    plays,
    lastPlayed,
    inProgress: Boolean(raw?.inProgress),
  };
}

const storage = createGameStorage({
  gameId: 'grimvalor-souls',
  key: SAVE_KEY,
  defaults: DEFAULT_SAVE,
  normalize: normalizeSave,
});

let save = storage.load();

// ==========================================================================
// DOM References
// ==========================================================================
const canvas = document.getElementById('game-canvas');

const hudHpFill = document.getElementById('hud-hp-fill');
const hudHpLag = document.getElementById('hud-hp-lag');
const hudHpText = document.getElementById('hud-hp-text');
const hudEnergyFill = document.getElementById('hud-energy-fill');
const hudShards = document.getElementById('hud-shards');
const hudFlasks = document.getElementById('hud-flasks');
const hudFlaskRefill = document.getElementById('hud-flask-refill');
const hudEmpowered = document.getElementById('hud-empowered');
const hudZone = document.getElementById('hud-zone');
const hudCombo = document.getElementById('hud-combo');
const hudScore = document.getElementById('hud-score');

const bossHud = document.getElementById('boss-hud');
const bossPhaseTag = document.getElementById('boss-phase-tag');
const bossHpFill = document.getElementById('boss-hp-fill');
const bossHpLag = document.getElementById('boss-hp-lag');

const zoneBanner = document.getElementById('zone-banner');
const zoneBannerSub = document.getElementById('zone-banner-sub');
const zoneBannerTitle = document.getElementById('zone-banner-title');

const btnHub = document.getElementById('btn-hub');
const touchControls = document.getElementById('touch-controls');
const touchFlaskBadge = document.getElementById('touch-flask-badge');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnMute = document.getElementById('btn-mute');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');

const overlayReady = document.getElementById('overlay-ready');
const readyBest = document.getElementById('ready-best');
const readyStage = document.getElementById('ready-stage');
const readyCleared = document.getElementById('ready-cleared');
const readyPlays = document.getElementById('ready-plays');
const btnContinue = document.getElementById('btn-continue');
const btnStart = document.getElementById('btn-start');

const overlayPause = document.getElementById('overlay-pause');
const pauseZoneLabel = document.getElementById('pause-zone-label');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseTitle = document.getElementById('btn-pause-title');

const overlayEnd = document.getElementById('overlay-end');
const endBadge = document.getElementById('end-badge');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endShards = document.getElementById('end-shards');
const endDodges = document.getElementById('end-dodges');
const btnEndRetryZone = document.getElementById('btn-end-retry-zone');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndTitle = document.getElementById('btn-end-title');

// ==========================================================================
// Core Modules
// ==========================================================================
const audio = createAudio();
const engine = createEngine(audio);
const renderer = createRenderer(canvas);

// ==========================================================================
// Input State (Keyboard + Multi-Touch Virtual Controls + Pointer)
// ==========================================================================
const keys = {
  left: false,
  right: false,
  down: false,
};

const touchHeld = {
  left: false,
  right: false,
  down: false,
};

const edgeInputs = {
  jumpPressed: false,
  downPressed: false,
  attackPressed: false,
  heavyPressed: false,
  dodgePressed: false,
  healPressed: false,
};

const activePointers = new Map(); // pointerId -> { btn, action }
let touchUserOverride = null; // null | boolean

function haptic(ms = 12) {
  try {
    if (window.AndroidHaptics) window.AndroidHaptics.vibrate(ms);
    else if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    // ignore unsupported haptics
  }
}

function isTouchDefault() {
  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.isTouchDevice === 'function' && window.GamesParkLandscape.isTouchDevice()) {
    return true;
  }
  const coarse = typeof window.matchMedia === 'function' && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches);
  const hasTouch = (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window || coarse;
  return hasTouch || window.innerWidth <= 960;
}

function applyTouchVisibility() {
  const visible = touchUserOverride !== null ? touchUserOverride : isTouchDefault();
  touchControls.classList.toggle('is-visible', visible);
  document.body.classList.toggle('has-touch-controls', visible);
  if (touchUserOverride !== null) {
    document.body.dataset.touchOverride = visible ? 'on' : 'off';
  } else {
    delete document.body.dataset.touchOverride;
  }
  btnTouchToggle.setAttribute('aria-pressed', String(visible));
}

function clearHeldInputs() {
  keys.left = false;
  keys.right = false;
  keys.down = false;
  touchHeld.left = false;
  touchHeld.right = false;
  touchHeld.down = false;
  for (const entry of activePointers.values()) {
    entry.btn.classList.remove('is-pressed', 'pressed');
  }
  activePointers.clear();
}

function consumeFrameInput() {
  const input = {
    left: keys.left || touchHeld.left,
    right: keys.right || touchHeld.right,
    down: keys.down || touchHeld.down,
    jumpPressed: edgeInputs.jumpPressed,
    downPressed: edgeInputs.downPressed,
    attackPressed: edgeInputs.attackPressed,
    heavyPressed: edgeInputs.heavyPressed,
    dodgePressed: edgeInputs.dodgePressed,
    healPressed: edgeInputs.healPressed,
  };
  edgeInputs.jumpPressed = false;
  edgeInputs.downPressed = false;
  edgeInputs.attackPressed = false;
  edgeInputs.heavyPressed = false;
  edgeInputs.dodgePressed = false;
  edgeInputs.healPressed = false;
  return input;
}

// ==========================================================================
// Persistence & UI Sync
// ==========================================================================
let lastRenderedStatus = null;
let runVictoryCounted = false;
let lastFlushAt = 0;
let lastFlushedScore = -1;
let lastFlushedZone = -1;

function applyEngineToSave({ inProgress, markPlayed = true } = {}) {
  const s = engine.state;
  const curZone = Math.min(TOTAL_ZONES, Math.max(1, s.zoneIndex + 1));
  const curScore = Math.max(0, Math.floor(s.score || 0));

  save.bestScore = Math.max(save.bestScore, curScore);
  save.stage = Math.max(save.stage, Math.min(TOTAL_ZONES, s.highestZoneReached || curZone), curZone);
  save.currentStage = curZone;
  save.currentStageLabel = formatZoneLabel(curZone);
  save.lastScore = curScore;

  if (s.cleared || s.status === 'victory') {
    save.cleared = true;
    if (!runVictoryCounted) {
      runVictoryCounted = true;
      save.clearedCount = Math.max(1, save.clearedCount + 1);
    }
  }

  if (typeof inProgress === 'boolean') {
    save.inProgress = inProgress;
  }
  if (markPlayed) {
    save.lastPlayed = new Date().toISOString();
  }
  return save;
}

function flushPersistence(opts = {}) {
  if (engine.state.status === 'ready') return;
  applyEngineToSave(opts);
  save = storage.save(save);
  lastFlushAt = performance.now();
  lastFlushedScore = Math.floor(engine.state.score || 0);
  lastFlushedZone = engine.state.zoneIndex + 1;
}

function syncPersistence(force = false) {
  const s = engine.state;
  if (s.status === 'ready') return;
  const curScore = Math.floor(s.score || 0);
  const curZone = s.zoneIndex + 1;
  const now = performance.now();
  const isEnd = s.status === 'victory' || s.status === 'gameover';
  const important = force || isEnd || curZone !== lastFlushedZone || (s.cleared && !runVictoryCounted);
  const throttled = curScore !== lastFlushedScore && (now - lastFlushAt >= 1500);

  if (important || throttled) {
    flushPersistence({ inProgress: !isEnd });
  }
}

function syncMuteUi() {
  const muted = audio.isMuted();
  btnMute.setAttribute('aria-pressed', String(muted));
  iconSndOn.hidden = muted;
  iconSndOff.hidden = !muted;
}

function syncReadyMeta() {
  readyBest.textContent = save.bestScore.toLocaleString();
  readyStage.textContent = `${save.currentStage} / ${TOTAL_ZONES}`;
  readyCleared.textContent = save.cleared
    ? (save.clearedCount > 1 ? `Yes (${save.clearedCount})` : 'Yes')
    : 'No';
  if (readyPlays) readyPlays.textContent = String(save.plays);

  const canContinue = save.currentStage > 1;
  if (btnContinue) {
    btnContinue.hidden = !canContinue;
    if (canContinue) {
      btnContinue.textContent = `Continue Zone ${save.currentStage}`;
    }
  }
  if (btnStart) {
    btnStart.textContent = canContinue ? 'New Crusade (Zone 1)' : 'Enter The Citadel';
    btnStart.classList.toggle('btn-secondary', canContinue);
    btnStart.classList.toggle('btn-primary', !canContinue);
  }
}

function syncOverlays() {
  const st = engine.state.status;
  overlayReady.hidden = st !== 'ready';
  overlayPause.hidden = st !== 'paused';
  overlayEnd.hidden = st !== 'victory' && st !== 'gameover';

  if (st === 'ready') {
    syncReadyMeta();
  } else if (st === 'paused') {
    const z = engine.ZONES[engine.state.zoneIndex] || engine.ZONES[0];
    pauseZoneLabel.textContent = `Zone ${z.roman} · ${z.name}`;
  } else if (st === 'victory' || st === 'gameover') {
    flushPersistence({ inProgress: false });
    const won = st === 'victory';
    endBadge.textContent = won ? 'CITADEL CONQUERED' : 'YOU HAVE FALLEN';
    endTitle.textContent = won ? 'Guardian Vanquished' : 'Consumed by Ash';
    endCause.textContent = won
      ? 'The Iron Guardian Knight shattered into glowing embers. The Dark Citadel stands silent.'
      : `Fallen in Zone ${engine.ZONES[engine.state.zoneIndex].roman} (${engine.ZONES[engine.state.zoneIndex].name}). Rise and sharpen your Shadow-Dodge.`;
    endScore.textContent = Math.floor(engine.state.score).toLocaleString();
    endBest.textContent = save.bestScore.toLocaleString();
    endShards.textContent = String(engine.state.soulShards);
    endDodges.textContent = String(engine.state.perfectDodges);
    const canRetryZone = !won && engine.state.zoneIndex > 0;
    if (btnEndRetryZone) {
      btnEndRetryZone.hidden = !canRetryZone;
      if (canRetryZone) {
        btnEndRetryZone.textContent = `Retry Zone ${engine.state.zoneIndex + 1}`;
      }
    }
    if (btnEndRestart) {
      btnEndRestart.textContent = canRetryZone ? 'New Crusade (Zone 1)' : 'Descend Again';
      btnEndRestart.classList.toggle('btn-secondary', canRetryZone);
      btnEndRestart.classList.toggle('btn-primary', !canRetryZone);
    }
  }
  lastRenderedStatus = st;
}

function syncHud() {
  const s = engine.state;
  const p = s.player;
  const z = engine.ZONES[s.zoneIndex] || engine.ZONES[0];

  const hpPct = `${Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100)).toFixed(1)}%`;
  hudHpFill.style.width = hpPct;
  hudHpLag.style.width = hpPct;
  hudHpText.textContent = `${Math.ceil(p.hp)}/${p.maxHp}`;

  const enPct = `${Math.max(0, Math.min(100, (p.energy / p.maxEnergy) * 100)).toFixed(1)}%`;
  hudEnergyFill.style.width = enPct;

  hudShards.textContent = String(s.soulShards);
  hudFlasks.textContent = `${p.flasks}/${p.maxFlasks}`;
  touchFlaskBadge.textContent = String(p.flasks);
  const refillPct = p.flasks >= p.maxFlasks ? 100 : Math.min(100, (p.flaskCharge / 60) * 100);
  hudFlaskRefill.style.width = `${refillPct.toFixed(0)}%`;

  hudEmpowered.hidden = p.empoweredTimer <= 0;
  hudZone.textContent = `${z.roman}/III · ${z.name}`;

  if (s.comboCount >= 2) {
    hudCombo.hidden = false;
    hudCombo.textContent = `COMBO ×${s.comboCount}`;
  } else {
    hudCombo.hidden = true;
  }

  hudScore.textContent = String(Math.floor(s.score)).padStart(6, '0');

  // Boss HUD
  const boss = engine.getBoss();
  if (boss && s.status !== 'ready') {
    bossHud.hidden = false;
    const bPct = `${Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100)).toFixed(1)}%`;
    bossHpFill.style.width = bPct;
    bossHpLag.style.width = bPct;
    bossPhaseTag.textContent = boss.phase === 2 ? 'PHASE II · EMBER AWAKENED' : 'PHASE I · IRON WARDEN';
  } else {
    bossHud.hidden = true;
  }

  // Atmospheric Zone Banner
  if (s.bannerTimer > 0 && s.status === 'playing') {
    zoneBanner.hidden = false;
    zoneBannerSub.textContent = s.bannerSub;
    zoneBannerTitle.textContent = s.bannerTitle;
    const fade = Math.min(1, s.bannerTimer * 1.4);
    zoneBanner.style.opacity = fade.toFixed(2);
  } else {
    zoneBanner.hidden = true;
  }

  if (s.status !== lastRenderedStatus) {
    syncOverlays();
  }
}

// ==========================================================================
// Game Actions (Start, Restart, Pause)
// ==========================================================================
function startGame(startZoneIndex = 0) {
  if (engine.state.status === 'playing' || engine.state.status === 'paused') {
    flushPersistence({ inProgress: false });
  }
  try {
    audio.unlock();
  } catch {
    // Never fail start if AudioContext is suspended or blocked
  }
  clearHeldInputs();
  const targetIdx = Math.max(0, Math.min(engine.ZONES.length - 1, Math.floor(Number(startZoneIndex) || 0)));
  runVictoryCounted = false;
  engine.startRun(targetIdx);
  save.plays += 1;
  save.currentStage = targetIdx + 1;
  save.stage = Math.max(save.stage, targetIdx + 1);
  save.currentStageLabel = formatZoneLabel(targetIdx + 1);
  save.lastScore = 0;
  save.inProgress = true;
  save.lastPlayed = new Date().toISOString();
  save = storage.save(save);
  lastFlushAt = performance.now();
  lastFlushedScore = 0;
  lastFlushedZone = targetIdx + 1;
  syncOverlays();
  syncHud();
  renderer.render(engine);
}

function goToTitle() {
  if (engine.state.status === 'playing' || engine.state.status === 'paused') {
    flushPersistence({ inProgress: true });
  }
  clearHeldInputs();
  engine.resetToReady();
  syncOverlays();
  syncHud();
  renderer.render(engine);
}

function togglePause() {
  if (engine.state.status === 'playing') {
    clearHeldInputs();
    engine.setPaused(true);
    flushPersistence({ inProgress: true });
    syncOverlays();
  } else if (engine.state.status === 'paused') {
    engine.setPaused(false);
    syncOverlays();
  }
}

// ==========================================================================
// Event Listeners
// ==========================================================================
btnStart.addEventListener('click', () => startGame(0));
if (btnContinue) {
  btnContinue.addEventListener('click', () => startGame(Math.max(0, save.currentStage - 1)));
}
btnResume.addEventListener('click', () => {
  audio.unlock();
  engine.setPaused(false);
  syncOverlays();
});
btnPauseRestart.addEventListener('click', () => startGame(0));
if (btnPauseTitle) btnPauseTitle.addEventListener('click', goToTitle);
if (btnEndRetryZone) {
  btnEndRetryZone.addEventListener('click', () => startGame(engine.state.zoneIndex));
}
btnEndRestart.addEventListener('click', () => startGame(0));
if (btnEndTitle) btnEndTitle.addEventListener('click', goToTitle);
btnRestart.addEventListener('click', () => startGame(0));
btnPause.addEventListener('click', togglePause);
btnMute.addEventListener('click', () => {
  audio.toggleMute();
  syncMuteUi();
});
btnTouchToggle.addEventListener('click', () => {
  const currentlyVisible = touchControls.classList.contains('is-visible');
  touchUserOverride = !currentlyVisible;
  applyTouchVisibility();
});

// Isolate developer watermark pointer/touch events so tapping opens portfolio without combat actions
const devWatermark = document.querySelector('.dev-watermark');
if (devWatermark) {
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
    devWatermark.addEventListener(evt, (e) => {
      e.stopPropagation();
    });
  });
}

// Mouse combat directly on canvas (Left-click = Slash, Right-click = Heavy Cleave)
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse') return;
  if (engine.state.status !== 'playing') return;
  audio.unlock();
  if (e.button === 0) {
    edgeInputs.attackPressed = true;
  } else if (e.button === 2) {
    edgeInputs.heavyPressed = true;
  }
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// Multi-Touch Virtual Controls with setPointerCapture
const padButtons = touchControls.querySelectorAll('.pad-btn[data-touch]');
for (const btn of padButtons) {
  const action = btn.dataset.touch;

  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    audio.unlock();
    haptic(action === 'heavy' || action === 'dodge' ? 16 : 12);
    try {
      btn.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
    btn.classList.add('is-pressed', 'pressed');
    activePointers.set(e.pointerId, { btn, action });

    if (action === 'left') touchHeld.left = true;
    else if (action === 'right') touchHeld.right = true;
    else if (action === 'down') {
      touchHeld.down = true;
      edgeInputs.downPressed = true;
    }
    else if (action === 'jump') edgeInputs.jumpPressed = true;
    else if (action === 'attack') edgeInputs.attackPressed = true;
    else if (action === 'heavy') edgeInputs.heavyPressed = true;
    else if (action === 'dodge') edgeInputs.dodgePressed = true;
    else if (action === 'heal') edgeInputs.healPressed = true;
  });

  const releasePointer = (e) => {
    const rec = activePointers.get(e.pointerId);
    if (!rec) return;
    activePointers.delete(e.pointerId);
    let btnStillHeld = false;
    touchHeld.left = false;
    touchHeld.right = false;
    touchHeld.down = false;
    for (const item of activePointers.values()) {
      if (item.btn === rec.btn) btnStillHeld = true;
      if (item.action === 'left') touchHeld.left = true;
      if (item.action === 'right') touchHeld.right = true;
      if (item.action === 'down') touchHeld.down = true;
    }
    if (!btnStillHeld) {
      rec.btn.classList.remove('is-pressed', 'pressed');
    }
  };

  btn.addEventListener('pointerup', releasePointer);
  btn.addEventListener('pointercancel', releasePointer);
  btn.addEventListener('lostpointercapture', releasePointer);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}

// Global iOS Safari first-gesture WebAudio unlock
const unlockAudioOnce = () => { try { audio.unlock(); } catch {} };
window.addEventListener('pointerdown', unlockAudioOnce, { once: true, passive: true });
window.addEventListener('touchstart', unlockAudioOnce, { once: true, passive: true });

// Hide standalone Hub link when inside Hub Play Theatre iframe
if (btnHub) {
  let inIframe = false;
  try { inIframe = window.self !== window.top; } catch { inIframe = true; }
  btnHub.hidden = inIframe;
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
    btnHub.addEventListener(evt, (e) => e.stopPropagation());
  });
}

// Keyboard Controls
window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
    e.preventDefault();
  }

  if (code === 'KeyM' && !e.repeat) {
    audio.toggleMute();
    syncMuteUi();
    return;
  }
  if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
    if (engine.state.status === 'playing' || engine.state.status === 'paused') {
      togglePause();
    }
    return;
  }
  if (code === 'KeyR' && !e.repeat) {
    if (engine.state.status !== 'ready') {
      startGame();
    }
    return;
  }

  if (engine.state.status === 'ready' && (code === 'Enter' || code === 'Space') && !e.repeat) {
    startGame();
    return;
  }

  if (engine.state.status !== 'playing') return;
  audio.unlock();

  if (code === 'ArrowLeft' || code === 'KeyA') keys.left = true;
  if (code === 'ArrowRight' || code === 'KeyD') keys.right = true;
  if (code === 'ArrowDown' || code === 'KeyS') keys.down = true;

  if (!e.repeat) {
    if (code === 'ArrowUp' || code === 'KeyW') edgeInputs.jumpPressed = true;
    if (code === 'ArrowDown' || code === 'KeyS') edgeInputs.downPressed = true;
    if (code === 'KeyJ' || code === 'Space') edgeInputs.attackPressed = true;
    if (code === 'KeyK' || code === 'KeyE') edgeInputs.heavyPressed = true;
    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyL') edgeInputs.dodgePressed = true;
    if (code === 'KeyQ' || code === 'KeyH') edgeInputs.healPressed = true;
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') keys.left = false;
  if (code === 'ArrowRight' || code === 'KeyD') keys.right = false;
  if (code === 'ArrowDown' || code === 'KeyS') keys.down = false;
});

window.addEventListener('blur', () => {
  clearHeldInputs();
  if (engine.state.status === 'playing' || engine.state.status === 'paused') {
    flushPersistence({ inProgress: true });
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearHeldInputs();
    if (engine.state.status === 'playing') {
      engine.setPaused(true);
      flushPersistence({ inProgress: true });
      syncOverlays();
    } else if (engine.state.status === 'paused') {
      flushPersistence({ inProgress: true });
    }
  }
});

storage.attachLifecycleFlush(() => {
  if (engine.state.status === 'playing' || engine.state.status === 'paused') {
    return applyEngineToSave({ inProgress: true });
  }
  return null;
});

const handleViewportResize = () => {
  renderer.resize();
  applyTouchVisibility();
  renderer.render(engine);
};
window.addEventListener('resize', handleViewportResize);
window.addEventListener('orientationchange', () => setTimeout(handleViewportResize, 60));
const worldStageEl = document.getElementById('world') || canvas;
if (typeof ResizeObserver === 'function' && worldStageEl) {
  new ResizeObserver(handleViewportResize).observe(worldStageEl);
}
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(handleViewportResize);
}
let graphicsBound = false;
function bindGraphicsQuality(reflow) {
  if (graphicsBound) return;
  if (window.GamesParkGraphics && typeof window.GamesParkGraphics.onChange === 'function') {
    graphicsBound = true;
    window.GamesParkGraphics.onChange(() => handleViewportResize());
    if (reflow) handleViewportResize();
  }
}
bindGraphicsQuality(false);
if (!graphicsBound) {
  window.addEventListener('DOMContentLoaded', () => bindGraphicsQuality(true), { once: true });
  window.addEventListener('load', () => bindGraphicsQuality(true), { once: true });
}

// ==========================================================================
// Main Animation Loop
// ==========================================================================
let lastTs = 0;

function frame(ts) {
  const dt = lastTs ? Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000)) : 1 / 60;
  lastTs = ts;

  const viewWorldW = renderer.getViewWorldWidth();
  const input = consumeFrameInput();
  engine.step(dt, input, viewWorldW);
  syncPersistence();
  syncHud();
  renderer.render(engine);

  requestAnimationFrame(frame);
}

// ==========================================================================
// window.__GA__ Contract & Automation Harness Bridge
// ==========================================================================
function buildPublicState() {
  const s = engine.state;
  const p = s.player;
  const boss = engine.getBoss();
  return {
    status: s.status,
    zone: s.zoneIndex + 1,
    stage: s.zoneIndex + 1,
    currentStage: s.status === 'ready' ? save.currentStage : (s.zoneIndex + 1),
    currentStageLabel: s.status === 'ready' ? save.currentStageLabel : formatZoneLabel(s.zoneIndex + 1),
    totalZones: engine.ZONES.length,
    zoneName: engine.ZONES[s.zoneIndex]?.name || 'HALL OF LANTERNS',
    score: Math.floor(s.score),
    bestScore: Math.max(save.bestScore, Math.floor(s.score)),
    plays: save.plays,
    cleared: Boolean(save.cleared || s.cleared),
    clearedCount: save.clearedCount,
    soulShards: s.soulShards,
    kills: s.kills,
    perfectDodges: s.perfectDodges,
    combo: s.comboCount,
    portalOpen: s.portalOpen,
    player: {
      x: Math.round(p.x),
      y: Math.round(p.y),
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      energy: Math.round(p.energy),
      maxEnergy: p.maxEnergy,
      flasks: p.flasks,
      maxFlasks: p.maxFlasks,
      facing: p.facing,
      state: p.state,
      empowered: p.empoweredTimer > 0,
    },
    enemies: s.enemies.map((e) => ({
      id: e.id,
      type: e.type,
      x: Math.round(e.x),
      y: Math.round(e.y),
      hp: Math.ceil(e.hp),
      maxHp: e.maxHp,
      aiState: e.aiState,
    })),
    boss: boss
      ? {
          hp: Math.ceil(boss.hp),
          maxHp: boss.maxHp,
          phase: boss.phase,
          aiState: boss.aiState,
        }
      : null,
  };
}

window.__GA__ = {
  version: 1,
  getState: buildPublicState,
  state: buildPublicState,
  status: () => engine.state.status,
  progress: () => engine.getProgress(),
  start(opts) {
    let idx = 0;
    if (typeof opts === 'number') idx = opts;
    else if (opts && typeof opts.zoneIndex === 'number') idx = opts.zoneIndex;
    else if (opts && typeof opts.zone === 'number') idx = opts.zone - 1;
    startGame(idx);
    return buildPublicState();
  },
  reset(opts = {}) {
    clearHeldInputs();
    if (opts && opts.ready === true) {
      engine.resetToReady();
    } else {
      let idx = 0;
      if (opts && typeof opts.zoneIndex === 'number') idx = opts.zoneIndex;
      else if (opts && typeof opts.zone === 'number') idx = opts.zone - 1;
      engine.startRun(idx);
    }
    syncOverlays();
    syncHud();
    renderer.render(engine);
    return buildPublicState();
  },
  step(arg) {
    let dt = 1 / 60;
    const simInput = {
      left: false,
      right: false,
      jumpPressed: false,
      attackPressed: false,
      heavyPressed: false,
      dodgePressed: false,
      healPressed: false,
    };

    if (typeof arg === 'number' && Number.isFinite(arg) && arg > 0) {
      dt = arg;
    } else if (typeof arg === 'string') {
      const a = arg.toLowerCase();
      if (a === 'left') simInput.left = true;
      else if (a === 'right') simInput.right = true;
      else if (a === 'jump') simInput.jumpPressed = true;
      else if (a === 'attack' || a === 'slash') simInput.attackPressed = true;
      else if (a === 'heavy' || a === 'cleave') simInput.heavyPressed = true;
      else if (a === 'dodge' || a === 'dash') simInput.dodgePressed = true;
      else if (a === 'heal' || a === 'flask') simInput.healPressed = true;
    } else if (arg && typeof arg === 'object') {
      if (Number.isFinite(arg.dt) && arg.dt > 0) dt = arg.dt;
      if (arg.left) simInput.left = true;
      if (arg.right) simInput.right = true;
      if (arg.jump || arg.action === 'jump') simInput.jumpPressed = true;
      if (arg.attack || arg.action === 'attack') simInput.attackPressed = true;
      if (arg.heavy || arg.action === 'heavy') simInput.heavyPressed = true;
      if (arg.dodge || arg.action === 'dodge') simInput.dodgePressed = true;
      if (arg.heal || arg.action === 'heal') simInput.healPressed = true;
    }

    const viewWorldW = renderer.getViewWorldWidth();
    let remaining = Math.min(dt, 5);
    let firstTick = true;
    while (remaining > 0.0001) {
      const slice = Math.min(remaining, 1 / 60);
      engine.step(slice, firstTick ? simInput : { left: simInput.left, right: simInput.right }, viewWorldW);
      firstTick = false;
      remaining -= slice;
    }
    syncPersistence();
    syncHud();
    renderer.render(engine);
    return buildPublicState();
  },
};

// ==========================================================================
// Boot
// ==========================================================================
syncMuteUi();
applyTouchVisibility();
renderer.resize();
syncOverlays();
syncHud();
renderer.render(engine);
storage.hydrate((recovered) => {
  save = recovered;
  if (engine.state.status === 'ready') {
    syncReadyMeta();
  }
});
window.__GA_READY__ = true;
requestAnimationFrame(frame);
