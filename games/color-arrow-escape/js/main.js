// Color Arrow Escape — Main Application Controller
// Connects generator, headless engine, arc-length canvas renderer, Web Audio,
// pointer/pinch/wheel camera controls, localStorage save, and window.__GA__ hooks.

import { getCampaignConfig, getTierConfig, DIFFICULTY_TIERS } from './generator.js';
import {
  createGameState,
  startGame,
  tapArrow,
  getHint,
  getClearArrows,
  restoreHearts,
  tickState,
  drainEvents,
  computeProgress,
  computeAccuracy,
  computeStars,
  serializeState,
  serializeResumeState,
  restoreResumeState,
} from './engine.js';
import { MazeRenderer } from './renderer.js';
import { SoundEngine } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const SAVE_KEY = 'colorarrow_escape_save_v1';
const DRAG_THRESHOLD_PX = 8;

const urlParams = new URLSearchParams(window.location.search);
const paramSeed = urlParams.has('seed') ? Number(urlParams.get('seed')) : null;
const paramLevel = urlParams.has('level') ? Math.max(1, Number(urlParams.get('level')) || 1) : null;
const paramTier = urlParams.get('tier') || null;

// ==========================================================================
// DOM References
// ==========================================================================
const canvas = document.getElementById('game-canvas');
const hudTop = document.getElementById('hud-top');
const hudBottom = document.getElementById('hud-bottom');

const hudLevel = document.getElementById('hud-level');
const hudTier = document.getElementById('hud-tier');
const hudHearts = document.getElementById('hud-hearts');
const heartSlots = Array.from(document.querySelectorAll('.heart-slot'));
const hudZenBadge = document.getElementById('hud-zen-badge');
const hudRemaining = document.getElementById('hud-remaining');
const hudScore = document.getElementById('hud-score');
const hudCombo = document.getElementById('hud-combo');
const hudProgressBar = document.getElementById('hud-progress-bar');
const hudProgressFill = document.getElementById('hud-progress-fill');
const toastBanner = document.getElementById('toast-banner');
const devWatermark = document.querySelector('.dev-watermark');
const srStatus = document.getElementById('sr-status');

document.querySelectorAll('.dev-watermark, .dev-credit a').forEach((link) => {
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
    link.addEventListener(evt, (e) => {
      e.stopPropagation();
    });
  });
});
const metaThemeColor = document.getElementById('meta-theme-color');

const btnMenu = document.getElementById('btn-menu');
const btnLevelPill = document.getElementById('btn-level-pill');
const btnSound = document.getElementById('btn-sound');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');
const btnTheme = document.getElementById('btn-theme');
const iconThemeMoon = document.getElementById('icon-theme-moon');
const iconThemeSun = document.getElementById('icon-theme-sun');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnRestart = document.getElementById('btn-restart');
const touchControlsEl = document.getElementById('touch-controls');
const touchLaunchBtn = touchControlsEl ? touchControlsEl.querySelector('[data-touch="launch"]') : null;
const touchHintBtn = touchControlsEl ? touchControlsEl.querySelector('[data-touch="hint"]') : null;
const touchResetBtn = touchControlsEl ? touchControlsEl.querySelector('[data-touch="reset"]') : null;
const touchResetLabel = document.getElementById('touch-reset-label');

const btnPeek = document.getElementById('btn-peek');
const btnZoomOut = document.getElementById('btn-zoom-out');
const btnZoomIn = document.getElementById('btn-zoom-in');
const btnZoomFit = document.getElementById('btn-zoom-fit');
const zoomSlider = document.getElementById('zoom-slider');
const btnHint = document.getElementById('btn-hint');

// Overlays
const overlayReady = document.getElementById('overlay-ready');
const btnReadyClose = document.getElementById('btn-ready-close');
const tabCampaign = document.getElementById('tab-campaign');
const tabQuick = document.getElementById('tab-quick');
const panelCampaign = document.getElementById('panel-campaign');
const panelQuick = document.getElementById('panel-quick');
const btnLvPrev = document.getElementById('btn-lv-prev');
const btnLvNext = document.getElementById('btn-lv-next');
const pickerLvLabel = document.getElementById('picker-lv-label');
const pickerLvMeta = document.getElementById('picker-lv-meta');
const tierJumpBtns = Array.from(document.querySelectorAll('.tier-chip'));
const diffCards = Array.from(document.querySelectorAll('.diff-card'));
const toggleZen = document.getElementById('toggle-zen');
const btnContinue = document.getElementById('btn-continue');
const btnStart = document.getElementById('btn-start');

const statBestScore = document.getElementById('stat-best-score');
const statCurrentLevel = document.getElementById('stat-current-level');
const statCleared = document.getElementById('stat-cleared');
const statTotalArrows = document.getElementById('stat-total-arrows');
const statPlays = document.getElementById('stat-plays');

const overlayWon = document.getElementById('overlay-won');
const wonBadge = document.getElementById('won-badge');
const wonStars = document.getElementById('won-stars');
const wonTitle = document.getElementById('won-title');
const wonCause = document.getElementById('won-cause');
const wonScore = document.getElementById('won-score');
const wonTime = document.getElementById('won-time');
const wonAccuracy = document.getElementById('won-accuracy');
const wonStreak = document.getElementById('won-streak');
const btnWonNext = document.getElementById('btn-won-next');
const btnWonReplay = document.getElementById('btn-won-replay');
const btnWonMenu = document.getElementById('btn-won-menu');

const overlayLost = document.getElementById('overlay-lost');
const lostCause = document.getElementById('lost-cause');
const btnLostRestore = document.getElementById('btn-lost-restore');
const btnLostRetry = document.getElementById('btn-lost-retry');
const btnLostMenu = document.getElementById('btn-lost-menu');

// ==========================================================================
// Persistence (`colorarrow_escape_save_v1`)
// ==========================================================================
function formatCurrentStageLabel(mode, level, tierId) {
  if (mode === 'quick') {
    const tCfg = getTierConfig(tierId || 'medium');
    return `Quick · ${tCfg.label}`;
  }
  const cCfg = getCampaignConfig(level);
  return `Level ${cCfg.level} · ${cCfg.label}`;
}

function normalizeResumeSnapshot(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const mode = raw.mode === 'quick' ? 'quick' : 'campaign';
  const level = Math.max(1, Math.floor(Number(raw.level) || 1));
  const tier = typeof raw.tier === 'string' && DIFFICULTY_TIERS[raw.tier] ? raw.tier : (mode === 'quick' ? 'medium' : getCampaignConfig(level).id);
  const seed = Number.isFinite(Number(raw.seed)) ? Math.floor(Number(raw.seed)) : null;
  if (seed === null) return null;
  const zenMode = Boolean(raw.zenMode);
  const hearts = raw.hearts !== undefined && raw.hearts !== null && Number.isFinite(Number(raw.hearts))
    ? Math.max(0, Math.min(3, Math.floor(Number(raw.hearts))))
    : 3;
  const escapedIds = Array.isArray(raw.escapedIds)
    ? Array.from(new Set(raw.escapedIds.map((id) => Math.floor(Number(id))).filter((id) => Number.isFinite(id) && id >= 0)))
    : [];
  const totalArrows = Math.max(1, Math.floor(Number(raw.totalArrows) || (escapedIds.length + 1)));
  const remainingArrows = Math.max(0, Math.floor(Number(raw.remainingArrows) || Math.max(0, totalArrows - escapedIds.length)));
  if (remainingArrows <= 0 || (!zenMode && hearts <= 0)) return null;

  const tierCfg = mode === 'quick' ? getTierConfig(tier) : getCampaignConfig(level);
  return {
    level,
    tier,
    tierLabel: typeof raw.tierLabel === 'string' && raw.tierLabel ? raw.tierLabel : tierCfg.label,
    seed,
    mode,
    zenMode,
    escapedIds,
    totalArrows,
    remainingArrows,
    hearts,
    score: Math.max(0, Math.floor(Number(raw.score) || 0)),
    levelScore: Math.max(0, Math.floor(Number(raw.levelScore) || 0)),
    streak: Math.max(0, Math.floor(Number(raw.streak) || 0)),
    bestStreak: Math.max(0, Math.floor(Number(raw.bestStreak) || 0)),
    taps: Math.max(escapedIds.length, Math.floor(Number(raw.taps) || 0)),
    mistakes: Math.max(0, Math.floor(Number(raw.mistakes) || 0)),
    hintsUsed: Math.max(0, Math.floor(Number(raw.hintsUsed) || 0)),
    elapsedMs: Math.max(0, Math.floor(Number(raw.elapsedMs) || 0)),
  };
}

const DEFAULT_SAVE = {
  bestScore: 0,
  maxLevel: 1,
  stage: 1,
  currentStage: 1,
  currentStageLabel: formatCurrentStageLabel('campaign', 1, 'easy'),
  clearedLevels: [],
  totalArrows: 0,
  bestStreak: 0,
  lastScore: 0,
  plays: 0,
  lastMode: 'campaign',
  lastTier: 'medium',
  lastZenMode: false,
  muted: false,
  theme: 'light',
  lastPlayed: 0,
  inProgress: false,
  resumeState: null,
};

function normalizeSave(raw) {
  const cleared = Array.isArray(raw.clearedLevels)
    ? Array.from(new Set(raw.clearedLevels.map((n) => Math.max(1, Math.floor(Number(n) || 0))).filter(Boolean))).sort((a, b) => a - b)
    : [];
  const lastScore = Math.max(0, Math.floor(Number(raw.lastScore) || 0));
  const bestScore = Math.max(0, Math.floor(Number(raw.bestScore) || 0), lastScore);
  const highestCleared = cleared.length > 0 ? cleared[cleared.length - 1] + 1 : 1;
  const maxLevel = Math.max(1, Math.floor(Number(raw.maxLevel) || 1), Math.floor(Number(raw.stage) || 1), highestCleared);
  const lastMode = raw.lastMode === 'quick' ? 'quick' : 'campaign';
  const lastTier = typeof raw.lastTier === 'string' && DIFFICULTY_TIERS[raw.lastTier] ? raw.lastTier : 'medium';
  const resumeState = normalizeResumeSnapshot(raw.resumeState);
  const inProgress = Boolean(raw.inProgress && resumeState);
  const currentStage = resumeState
    ? resumeState.level
    : Math.max(1, Math.floor(Number(raw.currentStage) || maxLevel));
  const labelMode = resumeState ? resumeState.mode : lastMode;
  const labelTier = resumeState ? resumeState.tier : lastTier;

  return {
    bestScore,
    maxLevel,
    stage: maxLevel,
    currentStage,
    currentStageLabel: formatCurrentStageLabel(labelMode, currentStage, labelTier),
    clearedLevels: cleared,
    totalArrows: Math.max(0, Math.floor(Number(raw.totalArrows) || 0)),
    bestStreak: Math.max(0, Math.floor(Number(raw.bestStreak) || 0)),
    lastScore,
    plays: Math.max(0, Math.floor(Number(raw.plays) || 0)),
    lastMode,
    lastTier,
    lastZenMode: Boolean(raw.lastZenMode),
    muted: Boolean(raw.muted),
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    lastPlayed: Math.max(0, Math.floor(Number(raw.lastPlayed) || 0)),
    inProgress,
    resumeState,
  };
}

const storage = createGameStorage({
  gameId: 'color-arrow-escape',
  key: SAVE_KEY,
  defaults: DEFAULT_SAVE,
  normalize: normalizeSave,
});

let saveData = storage.load();

function persistSave() {
  saveData.stage = saveData.maxLevel;
  saveData = storage.save(saveData);
  return saveData;
}

function syncSaveFromLiveBoard({ clearResume = false, touch = true } = {}) {
  if (S.score > saveData.bestScore) saveData.bestScore = S.score;
  if (S.bestStreak > saveData.bestStreak) saveData.bestStreak = S.bestStreak;
  saveData.lastScore = Math.max(0, Math.floor(S.score || 0));
  saveData.lastMode = menuOpts.mode;
  saveData.lastTier = menuOpts.selectedTier;
  saveData.lastZenMode = Boolean(menuOpts.zenMode);
  saveData.currentStage = S.mode === 'campaign' ? S.level : menuOpts.selectedLevel;
  saveData.currentStageLabel = formatCurrentStageLabel(S.mode, S.level, S.tier);

  if (clearResume || S.status === 'won' || S.status === 'lost') {
    saveData.inProgress = false;
    saveData.resumeState = null;
  } else if (hasActiveSession && S.status === 'playing') {
    const snap = serializeResumeState(S);
    saveData.inProgress = Boolean(snap);
    saveData.resumeState = snap;
  }
  if (touch) saveData.lastPlayed = Date.now();
  return saveData;
}

// ==========================================================================
// Subsystems & Live State
// ==========================================================================
const renderer = new MazeRenderer(canvas);
const audio = new SoundEngine();

const menuOpts = {
  mode: paramTier ? 'quick' : (saveData.lastMode || 'campaign'),
  selectedLevel: paramLevel || saveData.currentStage || saveData.maxLevel || 1,
  selectedTier: paramTier || saveData.lastTier || 'medium',
  zenMode: Boolean(saveData.lastZenMode),
};

let S = createGameState({
  level: menuOpts.selectedLevel,
  tier: menuOpts.mode === 'quick' ? menuOpts.selectedTier : null,
  mode: menuOpts.mode,
  zenMode: menuOpts.zenMode,
  seed: paramSeed,
  autoStart: false,
});

let uiPhase = 'ready'; // 'ready' | 'playing' | 'won' | 'lost'
let hasActiveSession = false;
let quickBoardIndex = 1;
let toastTimer = null;
let winModalTimer = null;
let lastFrameMs = 0;
let touchControlsOn = false;
let cursorArrowId = null;
let activeDpadDir = null;
let dpadRepeatDelayTimer = null;
let dpadRepeatInterval = null;
let resetHoldTimer = null;
let resetHoldFired = false;
const undoStack = [];

function haptic(kind) {
  try {
    if (window.AndroidHaptics) {
      if (kind === 'pop') window.AndroidHaptics.vibrate(14);
      else if (kind === 'bonk') window.AndroidHaptics.vibrate(45);
      else if (kind === 'win') window.AndroidHaptics.vibrate(65);
    } else if (navigator.vibrate) {
      if (kind === 'pop') navigator.vibrate(12);
      else if (kind === 'bonk') navigator.vibrate([32, 24, 38]);
      else if (kind === 'win') navigator.vibrate([25, 35, 55]);
    }
  } catch {
    // ignore
  }
}

function formatTime(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function showToast(msg, durationMs = 1900) {
  toastBanner.textContent = msg;
  toastBanner.hidden = false;
  srStatus.textContent = msg;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastBanner.hidden = true;
  }, durationMs);
}

// ==========================================================================
// Theme & Resize
// ==========================================================================
function applyTheme(theme, { persist = true } = {}) {
  const normalized = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = normalized;
  renderer.setTheme(normalized);
  saveData.theme = normalized;
  if (persist) persistSave();

  const isDark = normalized === 'dark';
  btnTheme.setAttribute('aria-pressed', String(isDark));
  iconThemeMoon.hidden = isDark;
  iconThemeSun.hidden = !isDark;
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', isDark ? '#0b1120' : '#fcfdff');
  }
}

function syncMuteUi() {
  const muted = Boolean(saveData.muted);
  audio.setMuted(muted);
  btnSound.setAttribute('aria-pressed', String(muted));
  iconSoundOn.hidden = muted;
  iconSoundOff.hidden = !muted;
}

function resizeCanvas() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const topRect = hudTop.getBoundingClientRect();
  const botRect = hudBottom.getBoundingClientRect();
  const topInset = Math.max(66, Math.ceil(topRect.bottom + 8));
  const bottomInset = Math.max(74, Math.ceil(h - botRect.top + 8));
  if (devWatermark && topRect.height > 0) {
    const clearTop = Math.max(58, Math.ceil(topRect.bottom + 8));
    devWatermark.style.setProperty('--wm-top', `${clearTop}px`);
  }
  renderer.resize(w, h, topInset, bottomInset);
}

// ==========================================================================
// UI Sync Helpers
// ==========================================================================
function syncZoomControls() {
  const z = renderer.targetZoom;
  zoomSlider.value = z.toFixed(2);
  btnZoomFit.textContent = `${Math.round(z * 100)}%`;
}

function syncHud() {
  if (S.mode === 'quick') {
    hudLevel.textContent = S.tierLabel;
    hudTier.textContent = `${S.cols}×${S.rows}`;
  } else {
    hudLevel.textContent = `LV ${S.level}`;
    hudTier.textContent = S.tierLabel;
  }

  // Hearts / Zen
  if (S.zenMode) {
    heartSlots.forEach((slot) => { slot.hidden = true; });
    hudZenBadge.hidden = false;
    hudHearts.setAttribute('aria-label', 'Zen mode: infinite hearts');
  } else {
    hudZenBadge.hidden = true;
    heartSlots.forEach((slot, i) => {
      slot.hidden = false;
      slot.classList.toggle('is-full', i < S.hearts);
    });
    hudHearts.setAttribute('aria-label', `${S.hearts} of ${S.maxHearts} hearts remaining`);
  }

  hudRemaining.textContent = S.remainingArrows === 1 ? '1 left' : `${S.remainingArrows} left`;
  hudScore.textContent = S.score.toLocaleString();

  if (S.multiplier > 1 && S.streak >= 3) {
    hudCombo.textContent = `×${S.multiplier}`;
    hudCombo.hidden = false;
  } else {
    hudCombo.hidden = true;
  }

  const pct = Math.round(computeProgress(S) * 100);
  hudProgressFill.style.width = `${pct}%`;
  hudProgressBar.setAttribute('aria-valuenow', String(pct));
}

function syncMenuUI() {
  const isCampaign = menuOpts.mode === 'campaign';
  tabCampaign.classList.toggle('is-active', isCampaign);
  tabCampaign.setAttribute('aria-selected', String(isCampaign));
  tabQuick.classList.toggle('is-active', !isCampaign);
  tabQuick.setAttribute('aria-selected', String(!isCampaign));
  panelCampaign.hidden = !isCampaign;
  panelQuick.hidden = isCampaign;

  // Campaign readout
  const cfg = getCampaignConfig(menuOpts.selectedLevel);
  const clearedMark = saveData.clearedLevels.includes(menuOpts.selectedLevel) ? ' ★' : '';
  pickerLvLabel.textContent = `Level ${menuOpts.selectedLevel}${clearedMark}`;
  pickerLvMeta.textContent = `${cfg.label} · ${cfg.cols}×${cfg.rows} Grid · Best Lv ${saveData.maxLevel}`;
  btnLvPrev.disabled = menuOpts.selectedLevel <= 1;

  tierJumpBtns.forEach((btn) => {
    const lv = Number(btn.dataset.jumpLv);
    const active =
      (lv === 1 && menuOpts.selectedLevel <= 3) ||
      (lv === 4 && menuOpts.selectedLevel >= 4 && menuOpts.selectedLevel <= 7) ||
      (lv === 8 && menuOpts.selectedLevel >= 8 && menuOpts.selectedLevel <= 12) ||
      (lv === 13 && menuOpts.selectedLevel >= 13 && menuOpts.selectedLevel <= 18) ||
      (lv === 19 && menuOpts.selectedLevel >= 19);
    btn.classList.toggle('is-selected', active);
  });

  // Quick difficulty cards
  diffCards.forEach((card) => {
    card.classList.toggle('is-selected', card.dataset.tier === menuOpts.selectedTier);
  });

  toggleZen.checked = menuOpts.zenMode;

  const hasSavedBoard = Boolean(saveData.inProgress && saveData.resumeState);
  if (btnContinue) {
    btnContinue.hidden = !hasSavedBoard;
    if (hasSavedBoard) {
      const rs = saveData.resumeState;
      const leftCount = hasActiveSession && S.status === 'playing' ? S.remainingArrows : rs.remainingArrows;
      if (rs.mode === 'quick') {
        btnContinue.textContent = `Continue ${rs.tierLabel} (${leftCount} left)`;
      } else {
        btnContinue.textContent = `Continue Level ${rs.level} (${leftCount} left)`;
      }
    }
  }

  if (isCampaign) {
    const sameAsSaved = hasSavedBoard && saveData.resumeState.mode === 'campaign' && saveData.resumeState.level === menuOpts.selectedLevel;
    btnStart.textContent = sameAsSaved
      ? `Restart Level ${menuOpts.selectedLevel}`
      : `Play Level ${menuOpts.selectedLevel}`;
  } else {
    const tCfg = getTierConfig(menuOpts.selectedTier);
    btnStart.textContent = `Play ${tCfg.label} (${tCfg.cols}×${tCfg.rows})`;
  }

  btnReadyClose.hidden = !hasActiveSession || S.status !== 'playing';

  // Persisted stats
  statBestScore.textContent = saveData.bestScore.toLocaleString();
  if (statCurrentLevel) statCurrentLevel.textContent = `Lv ${saveData.currentStage}`;
  statCleared.textContent = String(saveData.clearedLevels.length);
  statTotalArrows.textContent = saveData.totalArrows.toLocaleString();
  if (statPlays) statPlays.textContent = saveData.plays.toLocaleString();
}

function setUiPhase(phase) {
  const prev = uiPhase;
  uiPhase = phase;
  document.body.classList.toggle('modal-open', phase !== 'playing');
  overlayReady.hidden = phase !== 'ready';
  overlayWon.hidden = phase !== 'won';
  overlayLost.hidden = phase !== 'lost';
  if (phase === 'ready') {
    if (prev === 'playing' && hasActiveSession && S.status === 'playing') {
      syncSaveFromLiveBoard({ touch: true });
      persistSave();
    }
    syncMenuUI();
    const card = overlayReady.querySelector('.modal-card');
    if (card) card.scrollTop = 0;
  } else if (phase === 'playing' && touchControlsOn) {
    ensureFocusedArrow();
  }
}

// Hide standalone Hub links when embedded inside Hub Play Theatre iframe
(function syncStandaloneHubLinks() {
  let inIframe = false;
  try { inIframe = window.self !== window.top; } catch { inIframe = true; }
  document.querySelectorAll('.standalone-hub-link').forEach((el) => {
    el.hidden = inIframe;
  });
})();

// ==========================================================================
// Board Lifecycle & Events
// ==========================================================================
function loadBoard(opts = {}) {
  if (winModalTimer) {
    clearTimeout(winModalTimer);
    winModalTimer = null;
  }

  const mode = opts.mode ?? menuOpts.mode;
  const level = opts.level ?? menuOpts.selectedLevel;
  const tier = opts.tier ?? (mode === 'quick' ? menuOpts.selectedTier : null);
  const zenMode = opts.zenMode ?? menuOpts.zenMode;
  const carryScore = opts.carryScore ?? 0;
  const seed = opts.seed ?? null;
  const autoStart = opts.autoStart ?? true;

  S = createGameState({
    level,
    tier,
    mode,
    zenMode,
    seed,
    carryScore,
    autoStart,
  });

  renderer.clearVfx();
  renderer.resetCamera(true);
  renderer.setHoveredArrow(null);
  undoStack.length = 0;
  syncTouchResetLabel();
  syncZoomControls();
  syncHud();

  if (autoStart) {
    hasActiveSession = true;
    if (opts.countPlay !== false) {
      saveData.plays += 1;
    }
    syncSaveFromLiveBoard({ touch: true });
    persistSave();
    setUiPhase('playing');
    if (touchControlsOn) ensureFocusedArrow();
  } else {
    cursorArrowId = null;
    renderer.setFocusedArrow(null);
    setUiPhase('ready');
  }
}

function resumeSavedBoard() {
  if (hasActiveSession && S.status === 'playing') {
    setUiPhase('playing');
    return true;
  }
  if (!saveData.inProgress || !saveData.resumeState) return false;
  const restored = restoreResumeState(saveData.resumeState);
  if (!restored) {
    saveData.inProgress = false;
    saveData.resumeState = null;
    persistSave();
    syncMenuUI();
    return false;
  }

  S = restored;
  menuOpts.mode = S.mode;
  if (S.mode === 'campaign') menuOpts.selectedLevel = S.level;
  else menuOpts.selectedTier = S.tier;
  menuOpts.zenMode = S.zenMode;
  hasActiveSession = true;

  renderer.clearVfx();
  renderer.resetCamera(true);
  renderer.setHoveredArrow(null);
  undoStack.length = 0;
  syncTouchResetLabel();
  syncZoomControls();
  syncHud();
  setUiPhase('playing');
  if (touchControlsOn) ensureFocusedArrow();
  showToast(
    S.mode === 'quick'
      ? `Resumed ${S.tierLabel} (${S.remainingArrows} left)`
      : `Resumed Level ${S.level} (${S.remainingArrows} left)`,
    2000
  );
  return true;
}

function previewSelectedBoard() {
  // Live preview of the selected difficulty/level behind the start modal
  if (hasActiveSession && S.status === 'playing') return;
  loadBoard({
    mode: menuOpts.mode,
    level: menuOpts.selectedLevel,
    tier: menuOpts.mode === 'quick' ? menuOpts.selectedTier : null,
    zenMode: menuOpts.zenMode,
    autoStart: false,
  });
}

function handleEvents(events) {
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];

    if (ev.type === 'arrow_escaped') {
      audio.playEscape(ev.streak);
      haptic('pop');
      renderer.spawnEscapeSparkles(S, ev);

      saveData.totalArrows++;
      if (ev.streak > saveData.bestStreak) saveData.bestStreak = ev.streak;
      if (S.score > saveData.bestScore) saveData.bestScore = S.score;
      if (S.status === 'playing') {
        syncSaveFromLiveBoard({ touch: true });
        persistSave();
      }
    } else if (ev.type === 'arrow_blocked') {
      audio.playBlocked();
      haptic('bonk');
      renderer.spawnBonkImpact(S, ev);
      if (S.status === 'playing') {
        syncSaveFromLiveBoard({ touch: true });
        persistSave();
      }
    } else if (ev.type === 'heart_lost') {
      renderer.spawnBrokenHeart();
      hudHearts.classList.remove('is-hurt');
      void hudHearts.offsetWidth;
      hudHearts.classList.add('is-hurt');
    } else if (ev.type === 'hint_shown') {
      audio.playHint();
      const arrow = S.arrows[ev.arrowId];
      renderer.focusOnArrow(S, arrow);
      if (S.status === 'playing') {
        syncSaveFromLiveBoard({ touch: true });
        persistSave();
      }
      if (ev.unlocksDirect > 0) {
        showToast(`Hint highlighted — unlocks ${ev.unlocksDirect} arrow${ev.unlocksDirect > 1 ? 's' : ''}!`);
      } else {
        showToast('Safe escape arrow highlighted!');
      }
    } else if (ev.type === 'hearts_restored') {
      audio.playHint();
      syncSaveFromLiveBoard({ touch: true });
      persistSave();
      showToast('3 Hearts restored — keep untangling!');
    } else if (ev.type === 'level_won') {
      audio.playVictory();
      haptic('win');
      renderer.spawnVictoryConfetti();

      // Update saved progression
      if (S.score > saveData.bestScore) saveData.bestScore = S.score;
      if (S.bestStreak > saveData.bestStreak) saveData.bestStreak = S.bestStreak;
      if (S.mode === 'campaign') {
        if (!saveData.clearedLevels.includes(S.level)) {
          saveData.clearedLevels.push(S.level);
          saveData.clearedLevels.sort((a, b) => a - b);
        }
        if (S.level + 1 > saveData.maxLevel) {
          saveData.maxLevel = S.level + 1;
          saveData.stage = saveData.maxLevel;
        }
        menuOpts.selectedLevel = S.level + 1;
      }
      saveData.lastScore = S.score;
      saveData.currentStage = S.mode === 'campaign' ? S.level + 1 : S.level;
      saveData.currentStageLabel = formatCurrentStageLabel(S.mode, saveData.currentStage, S.tier);
      saveData.inProgress = false;
      saveData.resumeState = null;
      saveData.lastPlayed = Date.now();
      persistSave();

      // Let the final arrow rocket off the board gracefully before presenting victory modal
      winModalTimer = setTimeout(() => {
        presentWonModal(ev);
      }, 420);
    } else if (ev.type === 'level_lost') {
      audio.playDefeat();
      syncSaveFromLiveBoard({ clearResume: true, touch: true });
      persistSave();
      presentLostModal(ev);
    }
  }
}

function presentWonModal(ev) {
  const stars = ev.stars || computeStars(S);
  const starEls = Array.from(wonStars.querySelectorAll('.star-icon'));
  starEls.forEach((el, idx) => el.classList.toggle('is-lit', idx < stars));
  wonStars.setAttribute('aria-label', `${stars} out of 3 stars`);

  wonBadge.textContent = S.mode === 'quick' ? `${S.tierLabel.toUpperCase()} CLEARED` : `LEVEL ${S.level} CLEARED`;
  wonTitle.textContent = stars === 3 ? 'Flawless Untangle!' : 'Maze Untangled!';
  wonCause.textContent =
    ev.mistakes === 0
      ? `All ${S.totalArrows} arrows escaped with zero mistakes (+${ev.bonus} bonus)!`
      : `All ${S.totalArrows} arrows freed in ${formatTime(ev.elapsedMs)} (+${ev.bonus} bonus).`;

  wonScore.textContent = S.score.toLocaleString();
  wonTime.textContent = formatTime(ev.elapsedMs);
  wonAccuracy.textContent = `${ev.accuracy ?? computeAccuracy(S)}%`;
  wonStreak.textContent = `${ev.bestStreak}`;
  btnWonNext.textContent = S.mode === 'quick' ? `New ${S.tierLabel} Board` : `Next Level (Lv ${S.level + 1})`;

  setUiPhase('won');
}

function presentLostModal(ev) {
  lostCause.textContent = `Out of hearts with ${ev.remainingArrows} arrow${ev.remainingArrows === 1 ? '' : 's'} still tangled (${ev.clearedArrows}/${S.totalArrows} cleared).`;
  setUiPhase('lost');
}

function handleTapArrow(arrowId) {
  if (uiPhase !== 'playing' || S.status !== 'playing') return null;
  audio.unlock();
  const arrowBefore = S.arrows[arrowId];
  const prevSnap = arrowBefore && arrowBefore.state === 'active'
    ? {
        arrowId,
        score: S.score,
        levelScore: S.levelScore,
        streak: S.streak,
        bestStreak: S.bestStreak,
        multiplier: S.multiplier,
        taps: S.taps,
        mistakes: S.mistakes,
        hearts: S.hearts,
        head: { ...arrowBefore.head },
      }
    : null;
  const res = tapArrow(S, arrowId);
  if (res && res.ok && prevSnap && S.status === 'playing') {
    undoStack.push({ ...prevSnap, result: res.result });
    if (undoStack.length > 40) undoStack.shift();
    syncTouchResetLabel();
  }
  const evs = drainEvents(S);
  if (evs.length) handleEvents(evs);
  if (touchControlsOn && S.status === 'playing') {
    if (res && res.result === 'escaped' && prevSnap) {
      ensureFocusedArrow(prevSnap.head);
    } else {
      ensureFocusedArrow();
    }
  }
  syncHud();
  return res;
}

function triggerHint() {
  if (uiPhase !== 'playing' || S.status !== 'playing') return null;
  audio.unlock();
  const hint = getHint(S);
  const evs = drainEvents(S);
  if (evs.length) handleEvents(evs);
  if (hint && touchControlsOn) {
    cursorArrowId = hint.arrowId;
    renderer.setFocusedArrow(cursorArrowId);
  }
  syncHud();
  return hint;
}

// ==========================================================================
// Toggleable MOBA 4-Way Left Circle D-Pad Arrow Cursor & Right Action Arc
// Board remains 100% clean & unobstructed for direct finger tap/pan by default.
// ==========================================================================
function syncTouchResetLabel() {
  if (!touchResetLabel) return;
  touchResetLabel.textContent = undoStack.length > 0 ? 'UNDO' : 'RESET';
}

function arrowCentroid(arrow) {
  let sx = 0;
  let sy = 0;
  const pts = arrow.points;
  for (let i = 0; i < pts.length; i++) {
    sx += pts[i].x;
    sy += pts[i].y;
  }
  return { x: sx / pts.length, y: sy / pts.length };
}

function ensureFocusedArrow(nearPt = null) {
  if (!touchControlsOn || uiPhase !== 'playing' || S.status !== 'playing') {
    cursorArrowId = null;
    renderer.setFocusedArrow(null);
    return null;
  }
  if (cursorArrowId !== null && S.arrows[cursorArrowId] && S.arrows[cursorArrowId].state === 'active') {
    renderer.setFocusedArrow(cursorArrowId);
    return S.arrows[cursorArrowId];
  }
  const refX = nearPt ? nearPt.x : (S.cols - 1) * 0.5;
  const refY = nearPt ? nearPt.y : (S.rows - 1) * 0.5;
  let best = null;
  let bestDistSq = Infinity;
  for (let i = 0; i < S.arrows.length; i++) {
    const a = S.arrows[i];
    if (a.state !== 'active') continue;
    const c = arrowCentroid(a);
    const dSq = (c.x - refX) * (c.x - refX) + (c.y - refY) * (c.y - refY);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = a;
    }
  }
  cursorArrowId = best ? best.id : null;
  renderer.setFocusedArrow(cursorArrowId);
  if (best) renderer.focusOnArrow(S, best);
  return best;
}

function moveArrowCursor(dir) {
  if (uiPhase !== 'playing' || S.status !== 'playing') return;
  const cur = ensureFocusedArrow();
  if (!cur) return;

  const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
  const curC = arrowCentroid(cur);

  let best = null;
  let bestScore = Infinity;
  let wrapBest = null;
  let wrapProj = Infinity;

  for (let i = 0; i < S.arrows.length; i++) {
    const a = S.arrows[i];
    if (a.state !== 'active' || a.id === cur.id) continue;
    const c = arrowCentroid(a);
    const vx = c.x - curC.x;
    const vy = c.y - curC.y;
    const forward = vx * dx + vy * dy;
    const perp = Math.abs(vx * (-dy) + vy * dx);

    if (forward > 0.25) {
      const score = forward + perp * 2.4;
      if (score < bestScore) {
        bestScore = score;
        best = a;
      }
    }

    const absProj = c.x * dx + c.y * dy;
    if (absProj < wrapProj) {
      wrapProj = absProj;
      wrapBest = a;
    }
  }

  const chosen = best || wrapBest;
  if (chosen) {
    cursorArrowId = chosen.id;
    renderer.setFocusedArrow(cursorArrowId);
    renderer.focusOnArrow(S, chosen);
    haptic('pop');
  }
}

function undoLastMoveOrReset(forceReset = false) {
  if (uiPhase !== 'playing' || S.status !== 'playing') return;
  audio.unlock();
  if (forceReset || undoStack.length === 0) {
    btnRestart.click();
    return;
  }

  const entry = undoStack.pop();
  const arrow = S.arrows[entry.arrowId];
  if (arrow && entry.result === 'escaped') {
    for (let i = 0; i < arrow.points.length; i++) {
      const pt = arrow.points[i];
      S.occ[pt.y * S.cols + pt.x] = arrow.id;
    }
    arrow.state = 'active';
    arrow.escapeProgress = 0;
    arrow.escapeSpeed = 0;
    S.remainingArrows += 1;
    S.clearedArrows = Math.max(0, S.clearedArrows - 1);
  } else if (arrow) {
    arrow.bonkTimer = 0;
  }

  S.score = entry.score;
  S.levelScore = entry.levelScore;
  S.streak = entry.streak;
  S.bestStreak = entry.bestStreak;
  S.multiplier = entry.multiplier;
  S.taps = entry.taps;
  S.mistakes = entry.mistakes;
  S.hearts = entry.hearts;

  audio.playClick();
  syncTouchResetLabel();
  syncSaveFromLiveBoard({ touch: true });
  persistSave();
  syncHud();
  if (touchControlsOn && arrow && arrow.state === 'active') {
    cursorArrowId = arrow.id;
    renderer.setFocusedArrow(cursorArrowId);
    renderer.focusOnArrow(S, arrow);
  }
  showToast('Move undone!', 1300);
}

function stopDpadRepeat() {
  clearTimeout(dpadRepeatDelayTimer);
  clearInterval(dpadRepeatInterval);
  dpadRepeatDelayTimer = null;
  dpadRepeatInterval = null;
  activeDpadDir = null;
}

function setTouchControlsEnabled(enabled) {
  touchControlsOn = Boolean(enabled);
  stopDpadRepeat();
  if (touchControlsEl) {
    touchControlsEl.classList.toggle('is-forced-off', !touchControlsOn);
  }
  document.body.classList.toggle('cae-dpad-open', touchControlsOn);
  if (btnTouchToggle) {
    btnTouchToggle.classList.toggle('is-active', touchControlsOn);
    btnTouchToggle.setAttribute('aria-pressed', String(touchControlsOn));
  }

  if (touchControlsOn) {
    window.GamesParkLandscape?.refresh?.();
    syncTouchResetLabel();
    ensureFocusedArrow();
  } else {
    cursorArrowId = null;
    renderer.setFocusedArrow(null);
  }
}

// ==========================================================================
// Pointer, Drag-to-Pan, Pinch-to-Zoom & Wheel Controls
// ==========================================================================
const activePointers = new Map();
let singleDrag = null;
let didPinch = false;
let prevPinchDist = 0;
let prevPinchMid = null;

function getCanvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

canvas.addEventListener('pointerdown', (e) => {
  if (uiPhase !== 'playing') return;
  if (e.button !== 0 && e.pointerType === 'mouse') return;

  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // ignore synthetic or cancelled pointer capture failures
  }
  const pt = getCanvasPoint(e);
  activePointers.set(e.pointerId, pt);

  if (activePointers.size === 1) {
    singleDrag = {
      pointerId: e.pointerId,
      startX: pt.x,
      startY: pt.y,
      lastX: pt.x,
      lastY: pt.y,
      isPanning: false,
    };
    didPinch = false;
  } else if (activePointers.size === 2) {
    didPinch = true;
    singleDrag = null;
    const pts = Array.from(activePointers.values());
    prevPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    prevPinchMid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
  }
});

canvas.addEventListener('pointermove', (e) => {
  const pt = getCanvasPoint(e);

  if (activePointers.has(e.pointerId)) {
    activePointers.set(e.pointerId, pt);

    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const mid = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };

      if (prevPinchDist > 12) {
        const scale = dist / prevPinchDist;
        renderer.setZoom(renderer.targetZoom * scale, mid.x, mid.y, S);
        syncZoomControls();
      }
      if (prevPinchMid) {
        renderer.panBy(mid.x - prevPinchMid.x, mid.y - prevPinchMid.y, S);
      }
      prevPinchDist = dist;
      prevPinchMid = mid;
      return;
    }

    if (singleDrag && singleDrag.pointerId === e.pointerId) {
      const moved = Math.hypot(pt.x - singleDrag.startX, pt.y - singleDrag.startY);
      if (!singleDrag.isPanning && moved > DRAG_THRESHOLD_PX) {
        singleDrag.isPanning = true;
        canvas.classList.add('is-dragging');
        renderer.setHoveredArrow(null);
      }
      if (singleDrag.isPanning) {
        renderer.panBy(pt.x - singleDrag.lastX, pt.y - singleDrag.lastY, S);
      }
      singleDrag.lastX = pt.x;
      singleDrag.lastY = pt.y;
      return;
    }
  }

  // Hover highlight on desktop mouse
  if (e.pointerType === 'mouse' && uiPhase === 'playing' && S.status === 'playing') {
    const hitId = renderer.hitTestArrow(S, pt.x, pt.y);
    renderer.setHoveredArrow(hitId);
    canvas.classList.toggle('is-hover-arrow', hitId !== null);
  }
});

function finishPointer(e, isCancel) {
  const pt = getCanvasPoint(e);
  if (
    !isCancel &&
    singleDrag &&
    singleDrag.pointerId === e.pointerId &&
    !singleDrag.isPanning &&
    !didPinch &&
    uiPhase === 'playing' &&
    S.status === 'playing'
  ) {
    const hitId = renderer.hitTestArrow(S, pt.x, pt.y);
    if (hitId !== null) {
      handleTapArrow(hitId);
    }
  }

  activePointers.delete(e.pointerId);
  if (singleDrag && singleDrag.pointerId === e.pointerId) {
    singleDrag = null;
  }
  if (activePointers.size < 2) {
    prevPinchDist = 0;
    prevPinchMid = null;
  }
  if (activePointers.size === 0) {
    didPinch = false;
    canvas.classList.remove('is-dragging');
  }
}

function resetAllPointers() {
  activePointers.clear();
  singleDrag = null;
  didPinch = false;
  prevPinchDist = 0;
  prevPinchMid = null;
  canvas.classList.remove('is-dragging');
}

canvas.addEventListener('pointerup', (e) => finishPointer(e, false));
canvas.addEventListener('pointercancel', (e) => finishPointer(e, true));
canvas.addEventListener('lostpointercapture', (e) => finishPointer(e, true));
canvas.addEventListener('pointerleave', () => {
  renderer.setHoveredArrow(null);
  canvas.classList.remove('is-hover-arrow');
});
window.addEventListener('blur', () => {
  resetAllPointers();
  stopDpadRepeat();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    resetAllPointers();
    stopDpadRepeat();
  }
});
window.addEventListener('pointerdown', () => audio.unlock(), { once: true, passive: true });
window.addEventListener('touchstart', () => audio.unlock(), { once: true, passive: true });

canvas.addEventListener(
  'wheel',
  (e) => {
    if (uiPhase !== 'playing') return;
    e.preventDefault();
    const pt = getCanvasPoint(e);
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    renderer.setZoom(renderer.targetZoom * factor, pt.x, pt.y, S);
    syncZoomControls();
  },
  { passive: false }
);

// ==========================================================================
// HUD & Overlay Event Bindings
// ==========================================================================
btnMenu.addEventListener('click', () => {
  audio.playClick();
  setUiPhase('ready');
});

btnLevelPill.addEventListener('click', () => {
  audio.playClick();
  setUiPhase('ready');
});

btnReadyClose.addEventListener('click', () => {
  audio.playClick();
  if (hasActiveSession && S.status === 'playing') {
    setUiPhase('playing');
  }
});

btnSound.addEventListener('click', () => {
  const muted = audio.toggleMute();
  saveData.muted = muted;
  persistSave();
  btnSound.setAttribute('aria-pressed', String(muted));
  iconSoundOn.hidden = muted;
  iconSoundOff.hidden = !muted;
});

btnTheme.addEventListener('click', () => {
  audio.playClick();
  applyTheme(saveData.theme === 'dark' ? 'light' : 'dark');
});

btnRestart.addEventListener('click', () => {
  audio.playClick();
  loadBoard({
    mode: S.mode,
    level: S.level,
    tier: S.mode === 'quick' ? S.tier : null,
    zenMode: S.zenMode,
    seed: S.seed,
    autoStart: true,
  });
  showToast('Board reset!');
});

btnPeek.addEventListener('click', () => {
  audio.playClick();
  const next = !renderer.peekEnabled;
  renderer.setPeekEnabled(next);
  btnPeek.classList.toggle('is-active', next);
  btnPeek.setAttribute('aria-pressed', String(next));
});

zoomSlider.addEventListener('input', () => {
  renderer.setZoom(parseFloat(zoomSlider.value), null, null, S);
  syncZoomControls();
});

btnZoomOut.addEventListener('click', () => {
  audio.playClick();
  renderer.setZoom(renderer.targetZoom - 0.2, null, null, S);
  syncZoomControls();
});

btnZoomIn.addEventListener('click', () => {
  audio.playClick();
  renderer.setZoom(renderer.targetZoom + 0.2, null, null, S);
  syncZoomControls();
});

btnZoomFit.addEventListener('click', () => {
  audio.playClick();
  renderer.resetCamera(false);
  syncZoomControls();
});

btnHint.addEventListener('click', () => {
  triggerHint();
});

if (btnTouchToggle) {
  btnTouchToggle.addEventListener('click', () => {
    audio.unlock();
    audio.playClick();
    setTouchControlsEnabled(!touchControlsOn);
  });
}

if (touchControlsEl) {
  ['left', 'right', 'up', 'down'].forEach((dir) => {
    const btn = touchControlsEl.querySelector(`[data-touch="${dir}"]`);
    if (!btn) return;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      audio.unlock();
      btn.classList.add('is-pressed');
      stopDpadRepeat();
      activeDpadDir = dir;
      moveArrowCursor(dir);
      dpadRepeatDelayTimer = setTimeout(() => {
        dpadRepeatInterval = setInterval(() => moveArrowCursor(dir), 125);
      }, 240);
    });
    const release = () => {
      btn.classList.remove('is-pressed');
      if (activeDpadDir === dir) {
        stopDpadRepeat();
      }
    };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
  });

  if (touchLaunchBtn) {
    touchLaunchBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      touchLaunchBtn.classList.add('is-pressed');
      const target = ensureFocusedArrow();
      if (target) handleTapArrow(target.id);
    });
    const rel = () => touchLaunchBtn.classList.remove('is-pressed');
    touchLaunchBtn.addEventListener('pointerup', rel);
    touchLaunchBtn.addEventListener('pointercancel', rel);
  }

  if (touchHintBtn) {
    touchHintBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      touchHintBtn.classList.add('is-pressed');
      triggerHint();
    });
    const rel = () => touchHintBtn.classList.remove('is-pressed');
    touchHintBtn.addEventListener('pointerup', rel);
    touchHintBtn.addEventListener('pointercancel', rel);
  }

  if (touchResetBtn) {
    touchResetBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      touchResetBtn.classList.add('is-pressed');
      resetHoldFired = false;
      clearTimeout(resetHoldTimer);
      resetHoldTimer = setTimeout(() => {
        resetHoldFired = true;
        undoLastMoveOrReset(true);
      }, 520);
    });
    const rel = (e) => {
      touchResetBtn.classList.remove('is-pressed');
      clearTimeout(resetHoldTimer);
      if (e.type === 'pointerup' && !resetHoldFired) {
        undoLastMoveOrReset(false);
      }
      resetHoldFired = false;
    };
    touchResetBtn.addEventListener('pointerup', rel);
    touchResetBtn.addEventListener('pointercancel', rel);
  }
}

// Menu controls
tabCampaign.addEventListener('click', () => {
  audio.playClick();
  menuOpts.mode = 'campaign';
  syncMenuUI();
  previewSelectedBoard();
});

tabQuick.addEventListener('click', () => {
  audio.playClick();
  menuOpts.mode = 'quick';
  syncMenuUI();
  previewSelectedBoard();
});

btnLvPrev.addEventListener('click', () => {
  audio.playClick();
  menuOpts.selectedLevel = Math.max(1, menuOpts.selectedLevel - 1);
  syncMenuUI();
  previewSelectedBoard();
});

btnLvNext.addEventListener('click', () => {
  audio.playClick();
  menuOpts.selectedLevel = Math.min(99, menuOpts.selectedLevel + 1);
  syncMenuUI();
  previewSelectedBoard();
});

tierJumpBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.playClick();
    menuOpts.selectedLevel = Number(btn.dataset.jumpLv) || 1;
    syncMenuUI();
    previewSelectedBoard();
  });
});

diffCards.forEach((card) => {
  card.addEventListener('click', () => {
    audio.playClick();
    menuOpts.selectedTier = card.dataset.tier || 'medium';
    syncMenuUI();
    previewSelectedBoard();
  });
});

toggleZen.addEventListener('change', () => {
  audio.playClick();
  menuOpts.zenMode = toggleZen.checked;
  saveData.lastZenMode = menuOpts.zenMode;
  if (hasActiveSession && S.status === 'playing') {
    S.zenMode = menuOpts.zenMode;
    syncSaveFromLiveBoard({ touch: true });
    syncHud();
  }
  persistSave();
});

if (btnContinue) {
  btnContinue.addEventListener('click', () => {
    audio.unlock();
    audio.playClick();
    resumeSavedBoard();
  });
}

btnStart.addEventListener('click', () => {
  audio.unlock();
  audio.playClick();
  loadBoard({
    mode: menuOpts.mode,
    level: menuOpts.selectedLevel,
    tier: menuOpts.mode === 'quick' ? menuOpts.selectedTier : null,
    zenMode: menuOpts.zenMode,
    seed: menuOpts.mode === 'quick' ? Math.floor(Date.now() % 1000000) : null,
    autoStart: true,
  });
});

// Victory controls
btnWonNext.addEventListener('click', () => {
  audio.playClick();
  if (S.mode === 'quick') {
    quickBoardIndex++;
    loadBoard({
      mode: 'quick',
      level: quickBoardIndex,
      tier: S.tier,
      zenMode: S.zenMode,
      seed: Math.floor((Date.now() + quickBoardIndex * 7919) % 10000000),
      carryScore: S.score,
      autoStart: true,
    });
  } else {
    const nextLv = S.level + 1;
    menuOpts.selectedLevel = nextLv;
    loadBoard({
      mode: 'campaign',
      level: nextLv,
      zenMode: S.zenMode,
      carryScore: S.score,
      autoStart: true,
    });
  }
});

btnWonReplay.addEventListener('click', () => {
  audio.playClick();
  loadBoard({
    mode: S.mode,
    level: S.level,
    tier: S.mode === 'quick' ? S.tier : null,
    zenMode: S.zenMode,
    seed: S.seed,
    autoStart: true,
  });
});

btnWonMenu.addEventListener('click', () => {
  audio.playClick();
  if (S.mode === 'campaign') {
    menuOpts.selectedLevel = Math.max(menuOpts.selectedLevel, S.level + 1);
  }
  hasActiveSession = false;
  setUiPhase('ready');
});

// Out-of-hearts controls
btnLostRestore.addEventListener('click', () => {
  audio.unlock();
  restoreHearts(S);
  const evs = drainEvents(S);
  if (evs.length) handleEvents(evs);
  syncHud();
  setUiPhase('playing');
});

btnLostRetry.addEventListener('click', () => {
  audio.playClick();
  loadBoard({
    mode: S.mode,
    level: S.level,
    tier: S.mode === 'quick' ? S.tier : null,
    zenMode: S.zenMode,
    seed: S.seed,
    autoStart: true,
  });
});

btnLostMenu.addEventListener('click', () => {
  audio.playClick();
  hasActiveSession = false;
  setUiPhase('ready');
});

// Keyboard Shortcuts
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const key = e.key.toLowerCase();

  if (key === 'escape') {
    if (uiPhase === 'playing') setUiPhase('ready');
    else if (uiPhase === 'ready' && hasActiveSession && S.status === 'playing') setUiPhase('playing');
    return;
  }

  if (key === 'm') {
    btnSound.click();
    return;
  }

  if (key === 't') {
    btnTheme.click();
    return;
  }

  if (uiPhase !== 'playing') return;

  if (key === 'h') {
    e.preventDefault();
    triggerHint();
  } else if (key === 'g') {
    e.preventDefault();
    setTouchControlsEnabled(!touchControlsOn);
  } else if (key === 'r') {
    e.preventDefault();
    btnRestart.click();
  } else if (key === 'z' && touchControlsOn) {
    e.preventDefault();
    undoLastMoveOrReset(false);
  } else if (touchControlsOn && e.key === 'ArrowLeft') {
    e.preventDefault();
    moveArrowCursor('left');
  } else if (touchControlsOn && e.key === 'ArrowRight') {
    e.preventDefault();
    moveArrowCursor('right');
  } else if (touchControlsOn && e.key === 'ArrowUp') {
    e.preventDefault();
    moveArrowCursor('up');
  } else if (touchControlsOn && e.key === 'ArrowDown') {
    e.preventDefault();
    moveArrowCursor('down');
  } else if (touchControlsOn && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    const target = ensureFocusedArrow();
    if (target) handleTapArrow(target.id);
  } else if (key === '+' || key === '=') {
    e.preventDefault();
    renderer.setZoom(renderer.targetZoom + 0.2, null, null, S);
    syncZoomControls();
  } else if (key === '-' || key === '_') {
    e.preventDefault();
    renderer.setZoom(renderer.targetZoom - 0.2, null, null, S);
    syncZoomControls();
  } else if (key === '0') {
    e.preventDefault();
    renderer.resetCamera(false);
    syncZoomControls();
  }
});

window.addEventListener('resize', resizeCanvas);

let gfxQualityBound = false;
function bindGraphicsQuality() {
  if (gfxQualityBound || !window.GamesParkGraphics || typeof window.GamesParkGraphics.onChange !== 'function') return;
  gfxQualityBound = true;
  window.GamesParkGraphics.onChange(() => {
    resizeCanvas();
  });
  resizeCanvas();
}
bindGraphicsQuality();
if (!gfxQualityBound) {
  window.addEventListener('DOMContentLoaded', bindGraphicsQuality, { once: true });
  window.addEventListener('load', bindGraphicsQuality, { once: true });
}

storage.attachLifecycleFlush(() => {
  if (hasActiveSession && S.status === 'playing') {
    return syncSaveFromLiveBoard({ touch: true });
  }
  return saveData.lastPlayed > 0 || saveData.plays > 0 || saveData.bestScore > 0 ? saveData : null;
});

// ==========================================================================
// Game-Anything Inspection & Control Contract (`window.__GA__`)
// ==========================================================================
function buildPublicState() {
  return {
    ...serializeState(S),
    uiPhase,
    theme: saveData.theme,
    zoom: Number(renderer.targetZoom.toFixed(2)),
    save: { ...saveData, clearedLevels: [...saveData.clearedLevels] },
  };
}

window.__GA__ = {
  version: 1,
  getState: () => buildPublicState(),
  state: () => buildPublicState(),
  status: () => S.status,
  progress: () => computeProgress(S),
  start(opts = {}) {
    if (opts && typeof opts === 'object' && Object.keys(opts).length > 0) {
      loadBoard({
        mode: opts.mode ?? (opts.tier ? 'quick' : menuOpts.mode),
        level: opts.level ?? menuOpts.selectedLevel,
        tier: opts.tier ?? null,
        zenMode: opts.zenMode ?? menuOpts.zenMode,
        seed: opts.seed ?? null,
        autoStart: true,
      });
    } else if (S.status === 'ready') {
      startGame(S);
      hasActiveSession = true;
      setUiPhase('playing');
      syncHud();
    } else {
      loadBoard({
        mode: S.mode,
        level: S.level,
        tier: S.mode === 'quick' ? S.tier : null,
        zenMode: S.zenMode,
        seed: S.seed,
        autoStart: true,
      });
    }
    return buildPublicState();
  },
  reset(opts = {}) {
    const normalized = typeof opts === 'number' ? { seed: opts } : (opts || {});
    loadBoard({
      mode: normalized.mode ?? (normalized.tier ? 'quick' : S.mode),
      level: normalized.level ?? S.level,
      tier: normalized.tier ?? (S.mode === 'quick' ? S.tier : null),
      zenMode: normalized.zenMode ?? S.zenMode,
      seed: normalized.seed ?? S.seed,
      autoStart: normalized.autoStart ?? true,
    });
    return buildPublicState();
  },
  tapArrow: (arrowId) => handleTapArrow(arrowId),
  getHint: () => triggerHint(),
  legalActions: () => getClearArrows(S).map((id) => ({ type: 'tap', arrowId: id })),
  step(action) {
    if (uiPhase === 'ready') {
      startGame(S);
      hasActiveSession = true;
      setUiPhase('playing');
    }
    if (!action) return false;
    if (action.type === 'hint') return Boolean(triggerHint());
    if (typeof action === 'number') return Boolean(handleTapArrow(action)?.ok);
    if (action.type === 'tap' && typeof action.arrowId === 'number') {
      return Boolean(handleTapArrow(action.arrowId)?.ok);
    }
    return false;
  },
  setTheme: (theme) => applyTheme(theme),
};

// ==========================================================================
// 60 FPS Main Render & Simulation Loop
// ==========================================================================
function frame(now) {
  if (!lastFrameMs) lastFrameMs = now;
  const dtSec = Math.min(0.05, Math.max(0, (now - lastFrameMs) / 1000));
  lastFrameMs = now;

  tickState(S, dtSec);
  renderer.render(S, dtSec);
  requestAnimationFrame(frame);
}

// ==========================================================================
// Boot
// ==========================================================================
applyTheme(saveData.theme, { persist: false });
syncMuteUi();
resizeCanvas();
syncZoomControls();
syncHud();
syncMenuUI();
setUiPhase('ready');
renderer.render(S, 0);
window.__GA_READY__ = true;
requestAnimationFrame(frame);

// Async IndexedDB hydration (recovers richer/fresher progress if localStorage was cleared)
storage.hydrate((recovered) => {
  saveData = recovered;
  applyTheme(saveData.theme, { persist: false });
  syncMuteUi();
  if (uiPhase === 'ready' && !hasActiveSession) {
    if (!paramTier) menuOpts.mode = saveData.lastMode || 'campaign';
    if (!paramTier) menuOpts.selectedTier = saveData.lastTier || 'medium';
    if (!paramLevel) menuOpts.selectedLevel = saveData.currentStage || saveData.maxLevel || 1;
    menuOpts.zenMode = Boolean(saveData.lastZenMode);
    syncMenuUI();
    previewSelectedBoard();
  } else {
    syncMenuUI();
  }
});
