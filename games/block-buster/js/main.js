// Block Buster: Hex & Square — Main Controller
// Manages game loop, drag-and-drop + click-to-place + keyboard controls,
// localStorage progression, Pick Your Skin modal, and window.__GA__ hooks.

import { SKINS, DEFAULT_UNLOCKED_SKINS, SQUARE_SIZE, isValidSquare, isValidHex } from './pieces.js';
import {
  createGameState,
  getLevelProgress,
  computeSkinUnlocks,
  canPieceFitAnywhere,
  findPlacementForCells,
  previewPlacement,
  placePiece,
  rotateTrayPiece,
  previewBomb,
  setBombArmed,
  detonateBomb,
  reviveGame,
  forceGameOver,
  hasResumableBoardProgress,
  serializeResumeState,
  restoreResumeState,
} from './engine.js';
import { BlockBusterRenderer, renderSkinSwatch } from './renderer.js';
import { SoundEngine } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const SAVE_KEY = 'blockbuster_hexsq_save_v1';
const TOUCH_DRAG_Y_OFFSET = 92;
const DRAG_THRESHOLD_PX = 8;

// ==========================================================================
// Save Persistence (blockbuster_hexsq_save_v1)
// ==========================================================================
function formatStageLabel(mode, level) {
  const m = mode === 'hex' ? 'Hex' : 'Square';
  const lv = Math.max(1, Math.floor(Number(level) || 1));
  return `${m} · Lv.${lv}`;
}

const DEFAULT_SAVE = {
  bestScore: 0,
  bestSquare: 0,
  bestHex: 0,
  level: 1,
  stage: 1,
  currentStage: 1,
  currentStageLabel: formatStageLabel('square', 1),
  skin: 'classic',
  unlockedSkins: [...DEFAULT_UNLOCKED_SKINS],
  gamesPlayed: 0,
  plays: 0,
  lastScore: 0,
  lastMode: 'square',
  lastIceChallenge: false,
  lastPlayed: 0,
  inProgress: false,
  resumeState: null,
};

function normalizeSave(raw) {
  const bestSquare = Math.max(0, Math.floor(Number(raw.bestSquare) || 0));
  const bestHex = Math.max(0, Math.floor(Number(raw.bestHex) || 0));
  const lastScore = Math.max(0, Math.floor(Number(raw.lastScore) || 0));
  const bestScore = Math.max(bestSquare, bestHex, Math.floor(Number(raw.bestScore) || 0), lastScore);
  const level = Math.max(1, Math.floor(Number(raw.level) || 1), Math.floor(Number(raw.stage) || 1));
  const unlockCheck = computeSkinUnlocks(
    Array.isArray(raw.unlockedSkins) ? raw.unlockedSkins : DEFAULT_UNLOCKED_SKINS,
    level,
    bestScore,
  );
  const validSkin = unlockCheck.unlockedSkins.includes(raw.skin) ? raw.skin : 'classic';
  const gamesPlayed = Math.max(0, Math.floor(Number(raw.gamesPlayed) || 0), Math.floor(Number(raw.plays) || 0));
  const lastMode = raw.lastMode === 'hex' ? 'hex' : 'square';
  const lastIceChallenge = Boolean(raw.lastIceChallenge);
  const lastPlayed = Math.max(0, Math.floor(Number(raw.lastPlayed) || 0));

  let resumeState = null;
  if (raw.resumeState && typeof raw.resumeState === 'object') {
    const validated = restoreResumeState(raw.resumeState);
    if (validated && hasResumableBoardProgress(validated)) {
      resumeState = serializeResumeState(validated);
    }
  }
  const inProgress = Boolean(raw.inProgress && resumeState);
  const currentStage = resumeState
    ? resumeState.level
    : Math.max(1, Math.floor(Number(raw.currentStage) || 1));
  const currentMode = resumeState ? resumeState.mode : lastMode;

  return {
    bestScore,
    bestSquare,
    bestHex,
    level: Math.max(level, currentStage),
    stage: Math.max(level, currentStage),
    currentStage,
    currentStageLabel: formatStageLabel(currentMode, currentStage),
    skin: validSkin,
    unlockedSkins: unlockCheck.unlockedSkins,
    gamesPlayed,
    plays: gamesPlayed,
    lastScore,
    lastMode,
    lastIceChallenge,
    lastPlayed,
    inProgress,
    resumeState,
  };
}

const storage = createGameStorage({
  gameId: 'block-buster',
  key: SAVE_KEY,
  defaults: DEFAULT_SAVE,
  normalize: normalizeSave,
});

let save = storage.load();

function writeSave(data) {
  data.bestScore = Math.max(data.bestSquare, data.bestHex, data.bestScore || 0);
  data.plays = Math.max(data.gamesPlayed || 0, data.plays || 0);
  data.gamesPlayed = data.plays;
  data.stage = Math.max(data.level || 1, data.stage || 1);
  data.level = data.stage;
  save = storage.save(data);
  return save;
}

// ==========================================================================
// DOM References
// ==========================================================================
const stageMain = document.getElementById('stage-main');
const boardShell = document.getElementById('board-shell');
const boardCanvas = document.getElementById('board-canvas');
const dragCanvas = document.getElementById('drag-canvas');
const statusToast = document.getElementById('status-toast');
const srStatus = document.getElementById('sr-status');
const hudBar = document.querySelector('.bb-hud');
const devWatermark = document.querySelector('.dev-watermark');

document.querySelectorAll('.dev-watermark, .dev-credit a').forEach((link) => {
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
    link.addEventListener(evt, (e) => {
      e.stopPropagation();
    });
  });
});

function syncWatermarkPosition() {
  if (!devWatermark || !hudBar) return;
  const hudRect = hudBar.getBoundingClientRect();
  if (hudRect.height > 0) {
    const clearTop = Math.max(56, Math.ceil(hudRect.bottom + 6));
    devWatermark.style.setProperty('--wm-top', `${clearTop}px`);
  }
}

// HUD
const btnMenu = document.getElementById('btn-menu');
const hudModeLabel = document.getElementById('hud-mode-label');
const hudBest = document.getElementById('hud-best');
const hudScore = document.getElementById('hud-score');
const hudLevel = document.getElementById('hud-level');
const xpBar = document.getElementById('xp-bar');
const xpFill = document.getElementById('xp-fill');
const btnSkins = document.getElementById('btn-skins');
const skinsDot = document.getElementById('skins-dot');
const btnBomb = document.getElementById('btn-bomb');
const hudBombs = document.getElementById('hud-bombs');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const touchControlsEl = document.getElementById('touch-controls');
const touchPlaceBtn = touchControlsEl ? touchControlsEl.querySelector('[data-touch="place"]') : null;
const touchPlaceLabel = document.getElementById('touch-place-label');
const touchNextBtn = touchControlsEl ? touchControlsEl.querySelector('[data-touch="next"]') : null;
const touchBombBtn = touchControlsEl ? touchControlsEl.querySelector('[data-touch="bomb"]') : null;
const btnMute = document.getElementById('btn-mute');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');
const btnHelp = document.getElementById('btn-help');

// Tray & Bomb Bar
const pieceTrayEl = document.getElementById('piece-tray');
const bombBarEl = document.getElementById('bomb-bar');
const bombDragToken = document.getElementById('bomb-drag-token');
const bombBarHint = document.getElementById('bomb-bar-hint');
const btnBombCancel = document.getElementById('btn-bomb-cancel');
const noMovesBar = document.getElementById('no-moves-bar');
const btnNoMovesBomb = document.getElementById('btn-nomoves-bomb');
const btnNoMovesEnd = document.getElementById('btn-nomoves-end');

const slotCards = [0, 1, 2].map((i) => document.querySelector(`[data-slot="${i}"]`));
const slotCanvases = [0, 1, 2].map((i) => document.querySelector(`[data-slot-canvas="${i}"]`));
const rotateBtns = [0, 1, 2].map((i) => document.querySelector(`[data-rotate-slot="${i}"]`));

// Overlays
const overlayReady = document.getElementById('overlay-ready');
const overlayMenu = document.getElementById('overlay-menu');
const overlaySkins = document.getElementById('overlay-skins');
const overlayHelp = document.getElementById('overlay-help');
const overlayGameOver = document.getElementById('overlay-gameover');

// Ready screen controls
const modeCards = Array.from(document.querySelectorAll('[data-select-mode]'));
const readyBestSq = document.getElementById('ready-best-sq');
const readyBestHex = document.getElementById('ready-best-hex');
const readyStatSq = document.getElementById('ready-stat-sq');
const readyStatHex = document.getElementById('ready-stat-hex');
const readyStatLevel = document.getElementById('ready-stat-level');
const readyStatPlays = document.getElementById('ready-stat-plays');
const btnReadyIce = document.getElementById('btn-ready-ice');
const btnContinue = document.getElementById('btn-continue');
const btnContinueLabel = document.getElementById('btn-continue-label');
const btnStart = document.getElementById('btn-start');
const btnReadySkins = document.getElementById('btn-ready-skins');
const btnRestart = document.getElementById('btn-restart');

// Hide standalone Hub links when embedded inside Hub Play Theatre iframe
(function syncStandaloneHubLinks() {
  let inIframe = false;
  try { inIframe = window.self !== window.top; } catch { inIframe = true; }
  document.querySelectorAll('.standalone-hub-link').forEach((el) => {
    el.hidden = inIframe;
  });
})();

// Menu modal controls
const menuModeBtns = Array.from(document.querySelectorAll('[data-menu-mode]'));
const btnMenuIce = document.getElementById('btn-menu-ice');
const btnMenuResume = document.getElementById('btn-menu-resume');
const btnMenuSkins = document.getElementById('btn-menu-skins');
const btnMenuRestart = document.getElementById('btn-menu-restart');
const btnMenuTitle = document.getElementById('btn-menu-title');

// Skins modal
const skinsGrid = document.getElementById('skins-grid');

// Game Over modal
const goBadge = document.getElementById('gameover-badge');
const goTitle = document.getElementById('gameover-title');
const goCause = document.getElementById('gameover-cause');
const goScore = document.getElementById('go-score');
const goBest = document.getElementById('go-best');
const goLevel = document.getElementById('go-level');
const goLines = document.getElementById('go-lines');
const btnRevive = document.getElementById('btn-revive');
const btnGameOverRestart = document.getElementById('btn-gameover-restart');
const btnGameOverSwitch = document.getElementById('btn-gameover-switch');

// ==========================================================================
// Runtime State
// ==========================================================================
const sound = new SoundEngine();
const renderer = new BlockBusterRenderer(boardCanvas, dragCanvas);

const urlParams = new URLSearchParams(window.location.search);
const hasModeParam = urlParams.has('mode');
const initialMode = hasModeParam
  ? (urlParams.get('mode') === 'hex' ? 'hex' : 'square')
  : (save.lastMode || 'square');
const initialSeed = Number(urlParams.get('seed')) || Date.now();

let selectedMode = initialMode;
let iceChallenge = Boolean(save.lastIceChallenge);
let S = createGameState({ mode: selectedMode, seed: initialSeed, iceChallenge });

let uiPhase = 'ready'; // 'ready' | 'playing' | 'gameover'
let activeModal = null; // null | 'menu' | 'skins' | 'help'
let selectedSlot = null; // 0 | 1 | 2 | null
let hoverBoardOrigin = null; // [x, y] | null
let touchControlsOn = false;
let cursorOrigin = null; // [a, b] | null (active MOBA D-Pad cursor cell)
let activeDpadDir = null;
let dpadRepeatDelayTimer = null;
let dpadRepeatInterval = null;
let toastTimer = null;
let scorePopTimer = null;
let lastFrameMs = 0;
let skinSwatches = []; // [{ canvas, skinId }]
let isNewBestThisRun = false;

// Pointer drag state (supports both pieces & armed bomb)
const drag = {
  pointerId: null,
  pointerType: 'mouse',
  kind: null, // 'piece' | 'bomb'
  slotIndex: null,
  piece: null,
  startX: 0,
  startY: 0,
  clientX: 0,
  clientY: 0,
  visualX: 0,
  visualY: 0,
  active: false, // becomes true once dragged >= DRAG_THRESHOLD_PX
  snappedOrigin: null,
};

// ==========================================================================
// Haptics & Screen Reader & Toast Helpers
// ==========================================================================
function haptic(ms = 14) {
  try {
    if (window.AndroidHaptics) window.AndroidHaptics.vibrate(ms);
    else if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    // ignore
  }
}

function announce(text) {
  if (srStatus) srStatus.textContent = text;
}

function showToast(text, durationMs = 2100) {
  if (!statusToast) return;
  statusToast.textContent = text;
  statusToast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    statusToast.hidden = true;
  }, durationMs);
}

// ==========================================================================
// Progress, Resume Snapshot & Skin Unlocks Sync
// ==========================================================================
function syncBestAndUnlocks({ forceSave = false, clearResume = false, touch = true } = {}) {
  let changed = forceSave;
  if (S.mode === 'hex') {
    if (S.score > save.bestHex) {
      save.bestHex = S.score;
      isNewBestThisRun = true;
      changed = true;
    }
  } else {
    if (S.score > save.bestSquare) {
      save.bestSquare = S.score;
      isNewBestThisRun = true;
      changed = true;
    }
  }

  const nextBest = Math.max(save.bestSquare, save.bestHex);
  if (nextBest !== save.bestScore) {
    save.bestScore = nextBest;
    changed = true;
  }

  if (S.level > save.level) {
    save.level = S.level;
    save.stage = S.level;
    changed = true;
  }

  const { unlockedSkins, newlyUnlocked } = computeSkinUnlocks(
    save.unlockedSkins,
    Math.max(save.level, S.level),
    Math.max(save.bestScore, S.score),
  );

  if (newlyUnlocked.length > 0) {
    save.unlockedSkins = unlockedSkins;
    changed = true;
    skinsDot.hidden = false;
    const names = newlyUnlocked.map((s) => s.name).join(', ');
    showToast(`Skin Unlocked: ${names}!`, 3000);
    announce(`New skin unlocked: ${names}`);
  }

  save.lastMode = selectedMode;
  save.lastIceChallenge = Boolean(iceChallenge);

  if (clearResume || S.status === 'gameover') {
    save.inProgress = false;
    save.resumeState = null;
    save.lastScore = S.score;
    save.currentStage = S.level;
    save.currentStageLabel = formatStageLabel(S.mode, S.level);
    if (touch) save.lastPlayed = Date.now();
    changed = true;
  } else if (uiPhase === 'playing') {
    const resumable = hasResumableBoardProgress(S);
    save.inProgress = resumable;
    save.resumeState = resumable ? serializeResumeState(S) : null;
    save.lastScore = S.score;
    save.currentStage = S.level;
    save.currentStageLabel = formatStageLabel(S.mode, S.level);
    if (touch) save.lastPlayed = Date.now();
    changed = true;
  }

  if (changed) {
    writeSave(save);
  }
}

// ==========================================================================
// Layout Sizing (Responsive Fit for Desktop, Tablet & Mobile)
// ==========================================================================
function resizeStage() {
  const stageRect = stageMain.getBoundingClientRect();
  const isCompactLandscape = window.innerHeight <= 480 && window.innerWidth > window.innerHeight;
  let boardSize;
  if (isCompactLandscape) {
    const availH = Math.max(160, stageRect.height - 28);
    const availW = Math.max(180, stageRect.width - Math.min(340, stageRect.width * 0.46) - 36);
    boardSize = Math.min(320, Math.floor(Math.min(availW, availH)));
  } else {
    const trayHeight = Math.max(150, Math.round(window.innerHeight * 0.21));
    const availW = Math.max(220, stageRect.width - 20);
    const availH = Math.max(220, stageRect.height - trayHeight - 20);
    boardSize = Math.min(476, Math.floor(Math.min(availW, availH)));
  }

  renderer.resizeBoard(boardSize, S.mode);
  renderAllTraySlots(true);
  syncWatermarkPosition();
}

// ==========================================================================
// UI & HUD Synchronization
// ==========================================================================
function syncMuteUi() {
  const muted = sound.isMuted();
  btnMute.setAttribute('aria-pressed', String(muted));
  iconSoundOn.hidden = muted;
  iconSoundOff.hidden = !muted;
}

function syncModeSelectors() {
  readyBestSq.textContent = save.bestSquare.toLocaleString();
  readyBestHex.textContent = save.bestHex.toLocaleString();
  if (readyStatSq) readyStatSq.textContent = save.bestSquare.toLocaleString();
  if (readyStatHex) readyStatHex.textContent = save.bestHex.toLocaleString();
  if (readyStatLevel) readyStatLevel.textContent = `Lv.${save.level}`;
  if (readyStatPlays) readyStatPlays.textContent = save.plays.toLocaleString();

  const hasSavedRun = Boolean(save.inProgress && save.resumeState);
  if (btnContinue) {
    btnContinue.hidden = !hasSavedRun;
    if (hasSavedRun && btnContinueLabel) {
      const rs = save.resumeState;
      const modeName = rs.mode === 'hex' ? 'Hex' : 'Square';
      btnContinueLabel.textContent = `Continue Saved Game (${modeName} · Lv.${rs.level} · ${Number(rs.score || 0).toLocaleString()} pts)`;
    }
  }
  btnStart.textContent = hasSavedRun ? 'New Game' : 'Play Now';

  for (const card of modeCards) {
    card.classList.toggle('is-active', card.dataset.selectMode === selectedMode);
  }
  for (const btn of menuModeBtns) {
    btn.classList.toggle('is-active', btn.dataset.menuMode === S.mode);
  }
  btnReadyIce.setAttribute('aria-checked', String(iceChallenge));
  btnMenuIce.setAttribute('aria-checked', String(iceChallenge));
}

function syncHud(popScore = false) {
  const bestForMode = S.mode === 'hex' ? save.bestHex : save.bestSquare;
  hudModeLabel.textContent = S.mode === 'hex' ? 'HEX' : 'SQ';
  hudModeLabel.classList.toggle('is-hex', S.mode === 'hex');

  hudBest.textContent = Math.max(bestForMode, S.score).toLocaleString();
  hudScore.textContent = S.score.toLocaleString();

  if (popScore) {
    hudScore.classList.remove('is-pop');
    // Trigger reflow for clean replay
    void hudScore.offsetWidth;
    hudScore.classList.add('is-pop');
    clearTimeout(scorePopTimer);
    scorePopTimer = setTimeout(() => hudScore.classList.remove('is-pop'), 200);
  }

  const prog = getLevelProgress(S.score);
  hudLevel.textContent = `LV ${S.level}`;
  const pct = Math.round(prog.progress01 * 100);
  xpFill.style.width = `${pct}%`;
  xpBar.setAttribute('aria-valuenow', String(pct));

  // Bomb button & tray states
  hudBombs.textContent = String(S.bombs);
  btnBomb.disabled = S.bombs <= 0 || uiPhase !== 'playing';
  btnBomb.classList.toggle('is-armed', S.bombArmed);
  btnBomb.classList.toggle('is-urgent', S.noPieceMoves && S.bombs > 0 && !S.bombArmed);
  btnBomb.setAttribute('aria-pressed', String(S.bombArmed));
  boardShell.classList.toggle('is-bomb-armed', S.bombArmed);

  if (touchPlaceLabel) {
    touchPlaceLabel.textContent = S.bombArmed ? 'BLAST' : 'PLACE';
  }
  if (touchBombBtn) {
    touchBombBtn.disabled = S.bombs <= 0 || uiPhase !== 'playing';
    touchBombBtn.classList.toggle('is-armed', S.bombArmed);
  }

  pieceTrayEl.hidden = S.bombArmed;
  bombBarEl.hidden = !S.bombArmed;
  bombBarHint.textContent = S.mode === 'hex'
    ? 'Drag or click board to blast 7-hex cluster (+2 per tile)'
    : 'Drag or click board to blast 3×3 area (+2 per tile)';

  // Show gentle tight-spot bar when no piece fits yet bombs remain
  noMovesBar.hidden = !(uiPhase === 'playing' && S.noPieceMoves && S.bombs > 0 && !S.bombArmed);

  syncTrayClasses();
}

function syncTrayClasses() {
  for (let i = 0; i < 3; i++) {
    const piece = S.tray[i];
    const card = slotCards[i];
    const rotBtn = rotateBtns[i];
    const isDraggingThis = drag.active && drag.kind === 'piece' && drag.slotIndex === i;
    const unfit = piece ? !canPieceFitAnywhere(S, piece, true) : false;

    card.classList.toggle('is-empty', !piece);
    card.classList.toggle('is-selected', selectedSlot === i && Boolean(piece));
    card.classList.toggle('is-dragging', isDraggingThis);
    card.classList.toggle('is-unfit', unfit);

    const showRot = Boolean(piece && piece.rotatable);
    rotBtn.classList.toggle('is-hidden-slot', !showRot);
    rotBtn.disabled = !showRot;
  }
}

function renderAllTraySlots(forceMeasure = false) {
  for (let i = 0; i < 3; i++) {
    const piece = S.tray[i];
    const unfit = piece ? !canPieceFitAnywhere(S, piece, true) : false;
    renderer.renderTraySlot(slotCanvases[i], piece, save.skin, unfit, forceMeasure);
  }
}

function syncOverlays() {
  overlayReady.hidden = uiPhase !== 'ready' || activeModal === 'skins';
  overlayGameOver.hidden = uiPhase !== 'gameover' || activeModal !== null;
  overlayMenu.hidden = activeModal !== 'menu';
  overlaySkins.hidden = activeModal !== 'skins';
  overlayHelp.hidden = activeModal !== 'help';
  document.body.classList.toggle('modal-open', uiPhase !== 'playing' || activeModal !== null);
}

function openModal(name) {
  cancelDrag();
  selectedSlot = null;
  hoverBoardOrigin = null;
  activeModal = name;
  if (uiPhase === 'playing') {
    syncBestAndUnlocks({ forceSave: true, touch: true });
  }
  if (name === 'skins') {
    skinsDot.hidden = true;
    buildSkinsModal();
  } else if (name === 'menu') {
    syncModeSelectors();
  }
  syncOverlays();
  syncHud();
}

function closeModals() {
  activeModal = null;
  syncOverlays();
}

function presentGameOver() {
  uiPhase = 'gameover';
  activeModal = null;
  cancelDrag();
  selectedSlot = null;
  hoverBoardOrigin = null;
  syncBestAndUnlocks({ forceSave: true, clearResume: true, touch: true });

  const bestForMode = S.mode === 'hex' ? save.bestHex : save.bestSquare;
  goBadge.textContent = isNewBestThisRun ? '★ NEW HIGH SCORE ★' : 'NO MORE MOVES';
  goTitle.textContent = isNewBestThisRun ? 'Brilliant Run!' : 'Game Over';
  goCause.textContent = S.reviveUsed
    ? 'No remaining pieces fit on the board.'
    : 'No remaining pieces fit — blast the center to revive once!';

  goScore.textContent = S.score.toLocaleString();
  goBest.textContent = bestForMode.toLocaleString();
  goLevel.textContent = String(S.level);
  goLines.textContent = String(S.linesCleared);

  btnRevive.hidden = S.reviveUsed;
  btnGameOverSwitch.textContent = S.mode === 'hex' ? 'Play Square Mode' : 'Play Hexagon Mode';

  sound.playGameOver();
  syncHud();
  syncOverlays();
  announce(`Game over. Score ${S.score}.`);
}

// ==========================================================================
// Pick Your Skin Modal Builder (with Live Canvas Swatches)
// ==========================================================================
function buildSkinsModal() {
  skinsGrid.innerHTML = '';
  skinSwatches = [];

  for (const skin of SKINS) {
    const unlocked = save.unlockedSkins.includes(skin.id);
    const equipped = save.skin === skin.id;

    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'bb-skin-card';
    if (equipped) card.classList.add('is-equipped');
    if (!unlocked) card.classList.add('is-locked');
    card.dataset.skinId = skin.id;
    card.disabled = !unlocked;

    const swatch = document.createElement('canvas');
    swatch.className = 'bb-skin-swatch';
    swatch.setAttribute('aria-hidden', 'true');
    card.appendChild(swatch);

    const nameEl = document.createElement('span');
    nameEl.className = 'bb-skin-name';
    nameEl.textContent = skin.name;
    card.appendChild(nameEl);

    const statusEl = document.createElement('span');
    statusEl.className = 'bb-skin-status';
    if (equipped) {
      statusEl.textContent = 'EQUIPPED';
    } else if (unlocked) {
      statusEl.textContent = 'USE SKIN';
    } else {
      statusEl.textContent = `🔒 LV ${skin.unlockLevel} / ${skin.unlockScore}`;
    }
    card.appendChild(statusEl);

    card.addEventListener('click', () => {
      if (!unlocked) return;
      equipSkin(skin.id);
    });

    skinsGrid.appendChild(card);
    skinSwatches.push({ canvas: swatch, skinId: skin.id });
    renderSkinSwatch(swatch, skin.id, S.mode, renderer.time);
  }
}

function equipSkin(skinId) {
  if (!save.unlockedSkins.includes(skinId)) return false;
  save.skin = skinId;
  writeSave(save);
  sound.playSkinSelect();
  haptic(12);
  renderAllTraySlots();
  if (activeModal === 'skins') {
    buildSkinsModal();
  }
  return true;
}

// ==========================================================================
// Game Run Lifecycle
// ==========================================================================
function startNewRun(mode = selectedMode, seed = Date.now(), countPlayed = true) {
  selectedMode = mode === 'hex' ? 'hex' : 'square';
  cancelDrag();
  selectedSlot = null;
  hoverBoardOrigin = null;
  activeModal = null;
  isNewBestThisRun = false;

  S = createGameState({
    mode: selectedMode,
    seed,
    iceChallenge,
  });

  if (countPlayed) {
    save.gamesPlayed += 1;
    save.plays = save.gamesPlayed;
  }
  save.lastMode = selectedMode;
  save.lastIceChallenge = Boolean(iceChallenge);
  save.currentStage = S.level;
  save.currentStageLabel = formatStageLabel(selectedMode, S.level);
  save.lastScore = 0;
  save.inProgress = false;
  save.resumeState = null;
  if (countPlayed) save.lastPlayed = Date.now();
  writeSave(save);

  uiPhase = 'playing';
  renderer.clearVfx();
  resizeStage();
  syncModeSelectors();
  if (touchControlsOn) {
    ensureDpadSelectionAndCursor(true);
  }
  syncHud();
  syncOverlays();
  renderAllTraySlots();
  announce(`Started ${selectedMode === 'hex' ? 'Hexagon' : 'Square'} mode.`);
}

function resumeSavedGame() {
  if (!save.inProgress || !save.resumeState) return false;
  const restored = restoreResumeState(save.resumeState);
  if (!restored) {
    save.inProgress = false;
    save.resumeState = null;
    writeSave(save);
    syncModeSelectors();
    return false;
  }

  selectedMode = restored.mode;
  iceChallenge = restored.iceChallenge;
  cancelDrag();
  selectedSlot = null;
  hoverBoardOrigin = null;
  activeModal = null;
  isNewBestThisRun = false;
  S = restored;

  uiPhase = 'playing';
  renderer.clearVfx();
  resizeStage();
  syncModeSelectors();
  if (touchControlsOn) {
    ensureDpadSelectionAndCursor(true);
  }
  syncHud();
  syncOverlays();
  renderAllTraySlots();
  showToast(`Resumed ${selectedMode === 'hex' ? 'Hexagon' : 'Square'} · Lv.${S.level}!`, 2000);
  announce(`Resumed saved ${selectedMode === 'hex' ? 'Hexagon' : 'Square'} game at level ${S.level}.`);
  return true;
}

// ==========================================================================
// Core Action Handlers (Place, Rotate, Bomb, Revive)
// ==========================================================================
function executePlacement(slotIndex, origin) {
  const result = placePiece(S, slotIndex, origin);
  if (!result.ok) {
    sound.playInvalid();
    haptic(18);
    return result;
  }

  selectedSlot = null;
  hoverBoardOrigin = null;

  renderer.spawnPlacementPop(result.placedKeys);
  sound.playPlace(result.piece.cells.length);
  haptic(14);

  if (result.linesCleared > 0) {
    renderer.spawnClearVfx(S.mode, result);
    sound.playClear(result.linesCleared, result.comboCount);
    if (result.shatteredIce.length > 0) {
      sound.playIceShatter();
      haptic(35);
    } else if (result.crackedIce.length > 0) {
      sound.playIceCrack();
      haptic(24);
    } else {
      haptic(result.linesCleared >= 2 ? 32 : 20);
    }
  }

  if (result.spawnedIce.length > 0) {
    renderer.spawnIceFreeze(S.mode, result.spawnedIce);
  }

  if (result.leveledUp) {
    sound.playLevelUp();
    const bombTxt = result.bombsAdded > 0 ? ` · +${result.bombsAdded} BOMB` : '';
    renderer.spawnCenterPopup(`LEVEL ${result.newLevel}!${bombTxt}`, '#ffd426');
    showToast(`Level ${result.newLevel} reached!${result.spawnedIce.length ? ' Watch out for Ice Blocks!' : ''}`, 2600);
    haptic(45);
  }

  syncBestAndUnlocks({ forceSave: true, touch: true });
  if (touchControlsOn && S.status === 'playing') {
    ensureDpadSelectionAndCursor(false);
  }
  syncHud(true);
  renderAllTraySlots();

  if (S.status === 'gameover') {
    setTimeout(() => {
      if (S.status === 'gameover' && uiPhase === 'playing') {
        presentGameOver();
      }
    }, 360);
  } else if (S.noPieceMoves && S.bombs > 0) {
    showToast('Tight spot! Use a Bomb to blast space.', 2600);
  }

  return result;
}

function executeRotate(slotIndex) {
  if (uiPhase !== 'playing' || S.bombArmed) return false;
  const res = rotateTrayPiece(S, slotIndex, 1);
  if (!res.ok) return false;

  // If currently dragging this slot, update live dragged piece & ghost preview!
  if (drag.pointerId !== null && drag.kind === 'piece' && drag.slotIndex === slotIndex) {
    drag.piece = res.piece;
    updateDragTarget();
  }

  sound.playRotate();
  haptic(10);
  syncBestAndUnlocks({ forceSave: true, touch: true });
  renderAllTraySlots();
  syncTrayClasses();
  return true;
}

function toggleBomb(forceState = null) {
  if (uiPhase !== 'playing') return false;
  const next = forceState === null ? !S.bombArmed : Boolean(forceState);
  if (next && S.bombs <= 0) {
    sound.playInvalid();
    showToast('No bombs left! Level up to earn +1 bomb.', 1900);
    return false;
  }

  cancelDrag();
  selectedSlot = null;
  hoverBoardOrigin = null;
  const armed = setBombArmed(S, next);
  if (armed) {
    sound.playBombArm();
    haptic(18);
  }
  syncHud();
  return armed;
}

function executeBombDetonation(origin) {
  const res = detonateBomb(S, origin);
  if (!res.ok) {
    if (res.reason === 'empty_blast') {
      sound.playInvalid();
      showToast('Aim your Bomb at occupied tiles!', 1600);
    }
    return res;
  }

  hoverBoardOrigin = null;
  renderer.spawnBombVfx(S.mode, res.origin, res.destroyed, res.points);
  sound.playBombDetonate();
  haptic(55);

  if (res.spawnedIce.length > 0) {
    renderer.spawnIceFreeze(S.mode, res.spawnedIce);
  }
  if (res.leveledUp) {
    sound.playLevelUp();
    renderer.spawnCenterPopup(`LEVEL ${res.newLevel}!`, '#ffd426');
  }

  syncBestAndUnlocks({ forceSave: true, touch: true });
  if (touchControlsOn && S.status === 'playing') {
    ensureDpadSelectionAndCursor(false);
  }
  syncHud(true);
  renderAllTraySlots();

  if (S.status === 'gameover') {
    setTimeout(() => {
      if (S.status === 'gameover' && uiPhase === 'playing') presentGameOver();
    }, 360);
  }
  return res;
}

function executeRevive() {
  const res = reviveGame(S);
  if (!res.ok) return res;

  uiPhase = 'playing';
  activeModal = null;
  syncBestAndUnlocks({ forceSave: true, touch: true });
  syncOverlays();
  syncHud();
  renderAllTraySlots();

  renderer.spawnBombVfx(S.mode, res.origin, res.destroyed, 0, 'REVIVED!');
  sound.playRevive();
  haptic(50);
  showToast('Center blasted clear — keep going!', 2200);
  announce('Revived! Center cluster cleared.');
  return res;
}

// ==========================================================================
// Unified Pointer Drag-and-Drop + Click-to-Place Input
// ==========================================================================
function clientToBoardLocal(clientX, clientY) {
  const rect = boardCanvas.getBoundingClientRect();
  return {
    x: clientX - rect.left,
    y: clientY - rect.top,
    inside: clientX >= rect.left - 32 && clientX <= rect.right + 32 &&
            clientY >= rect.top - 32 && clientY <= rect.bottom + 32,
  };
}

function updateDragTarget() {
  const yOffset = drag.pointerType === 'touch' ? TOUCH_DRAG_Y_OFFSET : 0;
  drag.visualX = drag.clientX;
  drag.visualY = drag.clientY - yOffset;

  const local = clientToBoardLocal(drag.visualX, drag.visualY);
  if (!local.inside) {
    drag.snappedOrigin = null;
    return;
  }

  if (drag.kind === 'piece' && drag.piece) {
    drag.snappedOrigin = renderer.pixelToPieceOrigin(S, drag.piece, local.x, local.y);
  } else if (drag.kind === 'bomb') {
    drag.snappedOrigin = renderer.pixelToSingleCell(S.mode, local.x, local.y);
  }
}

function cancelDrag() {
  const wasActive = drag.active;
  drag.pointerId = null;
  drag.kind = null;
  drag.slotIndex = null;
  drag.piece = null;
  drag.active = false;
  drag.snappedOrigin = null;
  if (wasActive) renderer.clearDragOverlay();
  syncTrayClasses();
}

function beginPiecePointerDown(slotIndex, e) {
  if (uiPhase !== 'playing' || activeModal !== null || S.bombArmed) return;
  const piece = S.tray[slotIndex];
  if (!piece) return;

  sound.unlock();
  e.preventDefault();

  drag.pointerId = e.pointerId;
  drag.pointerType = e.pointerType || 'mouse';
  drag.kind = 'piece';
  drag.slotIndex = slotIndex;
  drag.piece = piece;
  drag.startX = e.clientX;
  drag.startY = e.clientY;
  drag.clientX = e.clientX;
  drag.clientY = e.clientY;
  drag.active = false;
  drag.snappedOrigin = null;

  updateDragTarget();
}

function beginBombPointerDown(e) {
  if (uiPhase !== 'playing' || activeModal !== null || !S.bombArmed || S.bombs <= 0) return;
  sound.unlock();
  e.preventDefault();

  drag.pointerId = e.pointerId;
  drag.pointerType = e.pointerType || 'mouse';
  drag.kind = 'bomb';
  drag.slotIndex = null;
  drag.piece = null;
  drag.startX = e.clientX;
  drag.startY = e.clientY;
  drag.clientX = e.clientX;
  drag.clientY = e.clientY;
  drag.active = true;
  drag.snappedOrigin = null;
  sound.playPickup();
  updateDragTarget();
}

function handleWindowPointerMove(e) {
  if (drag.pointerId !== e.pointerId) return;
  drag.clientX = e.clientX;
  drag.clientY = e.clientY;

  if (!drag.active) {
    const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    if (dist >= DRAG_THRESHOLD_PX) {
      drag.active = true;
      selectedSlot = drag.kind === 'piece' ? drag.slotIndex : null;
      sound.playPickup();
      syncTrayClasses();
    }
  }

  if (drag.active) {
    updateDragTarget();
  }
}

function handleWindowPointerUp(e) {
  if (drag.pointerId !== e.pointerId) return;

  const wasActive = drag.active;
  const kind = drag.kind;
  const slotIdx = drag.slotIndex;
  const origin = drag.snappedOrigin;

  cancelDrag();

  if (kind === 'piece') {
    if (!wasActive) {
      // Short click/tap on tray card -> toggle click-to-place selection
      selectedSlot = selectedSlot === slotIdx ? null : slotIdx;
      hoverBoardOrigin = null;
      sound.playPickup();
      syncTrayClasses();
      return;
    }
    if (origin) {
      executePlacement(slotIdx, origin);
    }
  } else if (kind === 'bomb') {
    if (origin) {
      executeBombDetonation(origin);
    }
  }
}

// Board Canvas Hover & Click (supports Click-to-Place AND Click-to-Detonate Bomb!)
boardCanvas.addEventListener('pointermove', (e) => {
  if (uiPhase !== 'playing' || activeModal !== null || drag.pointerId !== null) return;
  const local = clientToBoardLocal(e.clientX, e.clientY);
  if (S.bombArmed) {
    hoverBoardOrigin = renderer.pixelToSingleCell(S.mode, local.x, local.y);
  } else if (selectedSlot !== null && S.tray[selectedSlot]) {
    hoverBoardOrigin = renderer.pixelToPieceOrigin(S, S.tray[selectedSlot], local.x, local.y);
  } else {
    hoverBoardOrigin = null;
  }
});

boardCanvas.addEventListener('pointerleave', () => {
  hoverBoardOrigin = null;
});

boardCanvas.addEventListener('pointerdown', (e) => {
  if (uiPhase !== 'playing' || activeModal !== null || drag.pointerId !== null) return;
  sound.unlock();
  const local = clientToBoardLocal(e.clientX, e.clientY);

  if (S.bombArmed) {
    const cell = renderer.pixelToSingleCell(S.mode, local.x, local.y);
    if (cell) executeBombDetonation(cell);
    return;
  }

  if (selectedSlot !== null && S.tray[selectedSlot]) {
    const origin = renderer.pixelToPieceOrigin(S, S.tray[selectedSlot], local.x, local.y);
    if (origin) {
      executePlacement(selectedSlot, origin);
    }
  }
});

// Tray slots & Rotate buttons
slotCards.forEach((card, idx) => {
  card.addEventListener('pointerdown', (e) => beginPiecePointerDown(idx, e));
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (S.tray[idx] && !S.bombArmed) {
        selectedSlot = selectedSlot === idx ? null : idx;
        sound.playPickup();
        syncTrayClasses();
      }
    }
  });
});

rotateBtns.forEach((btn, idx) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    executeRotate(idx);
  });
});

bombDragToken.addEventListener('pointerdown', beginBombPointerDown);

window.addEventListener('pointermove', handleWindowPointerMove, { passive: true });
window.addEventListener('pointerup', handleWindowPointerUp);
window.addEventListener('pointercancel', cancelDrag);
window.addEventListener('lostpointercapture', cancelDrag);
window.addEventListener('blur', () => {
  cancelDrag();
  stopDpadRepeat();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelDrag();
    stopDpadRepeat();
  }
});
window.addEventListener('pointerdown', () => sound.unlock(), { once: true, passive: true });
window.addEventListener('touchstart', () => sound.unlock(), { once: true, passive: true });

// ==========================================================================
// Toggleable MOBA 4-Way D-Pad Grid Cursor & Right-Hand Action Arc
// Hidden by default so direct drag-and-tap stays 100% clean & unobstructed.
// ==========================================================================
function defaultCursorCell() {
  return S.mode === 'hex' ? [0, 0] : [Math.floor(SQUARE_SIZE / 2) - 1, Math.floor(SQUARE_SIZE / 2) - 1];
}

function isValidCursorCell(coord) {
  if (!coord) return false;
  return S.mode === 'hex' ? isValidHex(coord[0], coord[1]) : isValidSquare(coord[0], coord[1]);
}

function ensureDpadSelectionAndCursor(resetCursor = false) {
  if (!S.bombArmed) {
    if (selectedSlot === null || !S.tray[selectedSlot]) {
      const firstAvail = S.tray.findIndex((p) => Boolean(p));
      selectedSlot = firstAvail !== -1 ? firstAvail : null;
    }
  }

  if (resetCursor || !isValidCursorCell(cursorOrigin)) {
    let nextOrigin = null;
    if (!S.bombArmed && selectedSlot !== null && S.tray[selectedSlot]) {
      nextOrigin = findPlacementForCells(S, S.tray[selectedSlot].cells);
    }
    cursorOrigin = nextOrigin || defaultCursorCell();
  }
  hoverBoardOrigin = cursorOrigin;
  syncTrayClasses();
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
  document.body.classList.toggle('bb-dpad-open', touchControlsOn);
  if (btnTouchToggle) {
    btnTouchToggle.classList.toggle('is-active', touchControlsOn);
    btnTouchToggle.setAttribute('aria-pressed', String(touchControlsOn));
  }

  if (touchControlsOn) {
    window.GamesParkLandscape?.refresh?.();
    if (uiPhase === 'playing') {
      ensureDpadSelectionAndCursor(true);
      syncHud();
    }
  } else {
    cursorOrigin = null;
    hoverBoardOrigin = null;
  }
}

function stepGridCursor(dir) {
  if (uiPhase !== 'playing' || activeModal !== null) return;
  if (!isValidCursorCell(cursorOrigin)) {
    ensureDpadSelectionAndCursor(true);
  }
  const [a, b] = cursorOrigin;
  let next = null;

  if (S.mode === 'hex') {
    if (dir === 'left') {
      const cand = [a - 1, b];
      if (isValidHex(cand[0], cand[1])) next = cand;
    } else if (dir === 'right') {
      const cand = [a + 1, b];
      if (isValidHex(cand[0], cand[1])) next = cand;
    } else if (dir === 'up') {
      const primary = (b & 1) !== 0 ? [a + 1, b - 1] : [a, b - 1];
      const alt = (b & 1) !== 0 ? [a, b - 1] : [a + 1, b - 1];
      if (isValidHex(primary[0], primary[1])) next = primary;
      else if (isValidHex(alt[0], alt[1])) next = alt;
    } else if (dir === 'down') {
      const primary = (b & 1) !== 0 ? [a, b + 1] : [a - 1, b + 1];
      const alt = (b & 1) !== 0 ? [a - 1, b + 1] : [a, b + 1];
      if (isValidHex(primary[0], primary[1])) next = primary;
      else if (isValidHex(alt[0], alt[1])) next = alt;
    }
  } else {
    const dc = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    const dr = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
    const nc = Math.max(0, Math.min(SQUARE_SIZE - 1, a + dc));
    const nr = Math.max(0, Math.min(SQUARE_SIZE - 1, b + dr));
    if (nc !== a || nr !== b) next = [nc, nr];
  }

  if (next) {
    cursorOrigin = next;
    hoverBoardOrigin = next;
    haptic(8);
  }
}

function triggerMobaPlace() {
  if (uiPhase !== 'playing' || activeModal !== null) return;
  sound.unlock();
  if (!isValidCursorCell(cursorOrigin)) {
    ensureDpadSelectionAndCursor(true);
  }
  if (S.bombArmed) {
    executeBombDetonation(cursorOrigin);
    return;
  }
  if (selectedSlot === null || !S.tray[selectedSlot]) {
    ensureDpadSelectionAndCursor(false);
  }
  if (selectedSlot !== null && S.tray[selectedSlot]) {
    executePlacement(selectedSlot, cursorOrigin);
  }
}

function triggerMobaNextPiece() {
  if (uiPhase !== 'playing' || activeModal !== null) return;
  sound.unlock();
  if (S.bombArmed) {
    toggleBomb(false);
  }
  const available = [];
  for (let i = 0; i < S.tray.length; i++) {
    if (S.tray[i]) available.push(i);
  }
  if (!available.length) return;

  if (available.length === 1) {
    selectedSlot = available[0];
    if (S.tray[selectedSlot]?.rotatable) {
      executeRotate(selectedSlot);
    } else {
      sound.playPickup();
      syncTrayClasses();
    }
    return;
  }

  const curIdx = available.indexOf(selectedSlot);
  selectedSlot = available[(curIdx + 1) % available.length];
  sound.playPickup();
  haptic(10);
  if (!isValidCursorCell(cursorOrigin)) {
    ensureDpadSelectionAndCursor(true);
  } else {
    hoverBoardOrigin = cursorOrigin;
    syncTrayClasses();
  }
}

if (btnTouchToggle) {
  btnTouchToggle.addEventListener('click', () => {
    sound.unlock();
    haptic(12);
    setTouchControlsEnabled(!touchControlsOn);
  });
}

if (touchControlsEl) {
  ['left', 'right', 'up', 'down'].forEach((dir) => {
    const btn = touchControlsEl.querySelector(`[data-touch="${dir}"]`);
    if (!btn) return;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sound.unlock();
      btn.classList.add('is-pressed');
      stopDpadRepeat();
      activeDpadDir = dir;
      stepGridCursor(dir);
      dpadRepeatDelayTimer = setTimeout(() => {
        dpadRepeatInterval = setInterval(() => stepGridCursor(dir), 115);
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

  if (touchPlaceBtn) {
    touchPlaceBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      touchPlaceBtn.classList.add('is-pressed');
      triggerMobaPlace();
    });
    const rel = () => touchPlaceBtn.classList.remove('is-pressed');
    touchPlaceBtn.addEventListener('pointerup', rel);
    touchPlaceBtn.addEventListener('pointercancel', rel);
  }

  if (touchNextBtn) {
    touchNextBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      touchNextBtn.classList.add('is-pressed');
      triggerMobaNextPiece();
    });
    const rel = () => touchNextBtn.classList.remove('is-pressed');
    touchNextBtn.addEventListener('pointerup', rel);
    touchNextBtn.addEventListener('pointercancel', rel);
  }

  if (touchBombBtn) {
    touchBombBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sound.unlock();
      touchBombBtn.classList.add('is-pressed');
      toggleBomb();
      if (touchControlsOn) ensureDpadSelectionAndCursor(false);
    });
    const rel = () => touchBombBtn.classList.remove('is-pressed');
    touchBombBtn.addEventListener('pointerup', rel);
    touchBombBtn.addEventListener('pointercancel', rel);
  }
}

// ==========================================================================
// Keyboard Controls (1/2/3, R, B, M, Esc, Enter)
// ==========================================================================
window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();

  if (key === 'm') {
    e.preventDefault();
    sound.toggleMute();
    syncMuteUi();
    return;
  }

  if (uiPhase === 'ready' && activeModal === null) {
    if (key === 'enter' || key === ' ') {
      e.preventDefault();
      sound.unlock();
      if (save.inProgress && save.resumeState) {
        resumeSavedGame();
      } else {
        startNewRun(selectedMode);
      }
    }
    return;
  }

  if (key === 'escape') {
    e.preventDefault();
    if (drag.pointerId !== null) {
      cancelDrag();
    } else if (activeModal !== null) {
      closeModals();
    } else if (S.bombArmed) {
      toggleBomb(false);
    } else if (selectedSlot !== null) {
      selectedSlot = null;
      hoverBoardOrigin = null;
      syncTrayClasses();
    } else if (uiPhase === 'playing') {
      openModal('menu');
    }
    return;
  }

  if (activeModal !== null || uiPhase !== 'playing') return;

  if (key === '1' || key === '2' || key === '3') {
    const idx = Number(key) - 1;
    if (S.tray[idx]) {
      if (S.bombArmed) toggleBomb(false);
      selectedSlot = selectedSlot === idx ? null : idx;
      hoverBoardOrigin = null;
      sound.playPickup();
      syncTrayClasses();
    }
    return;
  }

  if (key === 'r') {
    e.preventDefault();
    if (drag.pointerId !== null && drag.kind === 'piece') {
      executeRotate(drag.slotIndex);
    } else if (selectedSlot !== null && S.tray[selectedSlot]?.rotatable) {
      executeRotate(selectedSlot);
    } else {
      const firstRot = S.tray.findIndex((p) => p && p.rotatable);
      if (firstRot !== -1) executeRotate(firstRot);
    }
    return;
  }

  if (key === 'b') {
    e.preventDefault();
    toggleBomb();
    return;
  }

  if (key === 'g') {
    e.preventDefault();
    setTouchControlsEnabled(!touchControlsOn);
    return;
  }

  if (touchControlsOn) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); stepGridCursor('left'); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); stepGridCursor('right'); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); stepGridCursor('up'); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); stepGridCursor('down'); return; }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); triggerMobaPlace(); }
  }
});

// ==========================================================================
// Button & Modal Event Wiring
// ==========================================================================
btnMenu.addEventListener('click', () => {
  sound.unlock();
  openModal('menu');
});

btnSkins.addEventListener('click', () => {
  sound.unlock();
  openModal('skins');
});

btnBomb.addEventListener('click', () => {
  sound.unlock();
  toggleBomb();
});

btnBombCancel.addEventListener('click', () => toggleBomb(false));
btnNoMovesBomb.addEventListener('click', () => toggleBomb(true));
btnNoMovesEnd.addEventListener('click', () => {
  forceGameOver(S);
  presentGameOver();
});

btnMute.addEventListener('click', () => {
  sound.toggleMute();
  syncMuteUi();
});

if (btnRestart) {
  btnRestart.addEventListener('click', () => {
    sound.unlock();
    haptic(12);
    startNewRun(S.mode);
  });
}

btnHelp.addEventListener('click', () => {
  sound.unlock();
  openModal('help');
});

// Ready Overlay
modeCards.forEach((card) => {
  card.addEventListener('click', () => {
    selectedMode = card.dataset.selectMode === 'hex' ? 'hex' : 'square';
    save.lastMode = selectedMode;
    writeSave(save);
    S = createGameState({ mode: selectedMode, seed: Date.now(), iceChallenge });
    resizeStage();
    syncModeSelectors();
    syncHud();
    renderAllTraySlots();
  });
});

btnReadyIce.addEventListener('click', () => {
  iceChallenge = !iceChallenge;
  save.lastIceChallenge = iceChallenge;
  writeSave(save);
  S = createGameState({ mode: selectedMode, seed: Date.now(), iceChallenge });
  syncModeSelectors();
  syncHud();
  renderAllTraySlots();
});

if (btnContinue) {
  btnContinue.addEventListener('click', () => {
    sound.unlock();
    resumeSavedGame();
  });
}

btnStart.addEventListener('click', () => {
  sound.unlock();
  startNewRun(selectedMode);
});

btnReadySkins.addEventListener('click', () => {
  sound.unlock();
  openModal('skins');
});

// Menu Modal
menuModeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.menuMode === 'hex' ? 'hex' : 'square';
    startNewRun(mode);
  });
});

btnMenuIce.addEventListener('click', () => {
  iceChallenge = !iceChallenge;
  save.lastIceChallenge = iceChallenge;
  writeSave(save);
  syncModeSelectors();
  showToast(iceChallenge ? 'Ice Challenge ON for next run' : 'Ice Challenge OFF for next run', 1700);
});

btnMenuResume.addEventListener('click', closeModals);
btnMenuSkins.addEventListener('click', () => openModal('skins'));
btnMenuRestart.addEventListener('click', () => startNewRun(S.mode));
btnMenuTitle.addEventListener('click', () => {
  if (uiPhase === 'playing') {
    syncBestAndUnlocks({ forceSave: true, touch: true });
  }
  activeModal = null;
  uiPhase = 'ready';
  syncModeSelectors();
  syncOverlays();
});

// Close buttons & backdrop click
document.querySelectorAll('[data-close-modal]').forEach((btn) => {
  btn.addEventListener('click', closeModals);
});

[overlayMenu, overlaySkins, overlayHelp].forEach((backdrop) => {
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModals();
  });
});

// Game Over Modal
btnRevive.addEventListener('click', () => {
  sound.unlock();
  executeRevive();
});

btnGameOverRestart.addEventListener('click', () => {
  sound.unlock();
  startNewRun(S.mode);
});

btnGameOverSwitch.addEventListener('click', () => {
  sound.unlock();
  startNewRun(S.mode === 'hex' ? 'square' : 'hex');
});

// Responsive Resize Observer
if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(() => resizeStage());
  ro.observe(stageMain);
}
window.addEventListener('resize', resizeStage);

let gfxQualityBound = false;
function bindGraphicsQuality() {
  if (gfxQualityBound || !window.GamesParkGraphics || typeof window.GamesParkGraphics.onChange !== 'function') return;
  gfxQualityBound = true;
  window.GamesParkGraphics.onChange(() => {
    resizeStage();
    if (activeModal === 'skins') buildSkinsModal();
  });
  resizeStage();
}
bindGraphicsQuality();
if (!gfxQualityBound) {
  window.addEventListener('DOMContentLoaded', bindGraphicsQuality, { once: true });
  window.addEventListener('load', bindGraphicsQuality, { once: true });
}

storage.attachLifecycleFlush(() => {
  if (uiPhase === 'playing' && S.status !== 'gameover') {
    const resumable = hasResumableBoardProgress(S);
    save.inProgress = resumable;
    save.resumeState = resumable ? serializeResumeState(S) : null;
    save.lastScore = S.score;
    save.currentStage = S.level;
    save.currentStageLabel = formatStageLabel(S.mode, S.level);
    save.lastMode = S.mode;
    save.lastIceChallenge = Boolean(S.iceChallenge);
    save.lastPlayed = Date.now();
    return save;
  }
  return save.lastPlayed > 0 || save.plays > 0 || save.bestScore > 0 ? save : null;
});

// ==========================================================================
// 60 FPS Render Loop
// ==========================================================================
function getActivePreviews() {
  let piecePreview = null;
  let bombPreview = null;

  if (drag.active) {
    if (drag.kind === 'piece' && drag.piece && drag.snappedOrigin) {
      const prev = previewPlacement(S, drag.slotIndex, drag.snappedOrigin);
      piecePreview = { ...prev, piece: drag.piece };
    } else if (drag.kind === 'bomb' && drag.snappedOrigin) {
      const prev = previewBomb(S, drag.snappedOrigin);
      bombPreview = { ...prev, origin: drag.snappedOrigin };
    }
  } else if (uiPhase === 'playing' && activeModal === null) {
    const activeOrigin = hoverBoardOrigin || (touchControlsOn ? cursorOrigin : null);
    if (activeOrigin) {
      if (S.bombArmed) {
        const prev = previewBomb(S, activeOrigin);
        bombPreview = { ...prev, origin: activeOrigin };
      } else if (selectedSlot !== null && S.tray[selectedSlot]) {
        const prev = previewPlacement(S, selectedSlot, activeOrigin);
        piecePreview = { ...prev, piece: S.tray[selectedSlot] };
      }
    }
  }

  return { piecePreview, bombPreview };
}

function frame(now) {
  if (!lastFrameMs) lastFrameMs = now;
  const dt = Math.min(0.05, Math.max(0, (now - lastFrameMs) / 1000));
  lastFrameMs = now;

  renderer.stepVfx(dt);
  const { piecePreview, bombPreview } = getActivePreviews();
  renderer.renderBoard(S, {
    skinId: save.skin,
    piecePreview,
    bombPreview,
    cursorOrigin: touchControlsOn && uiPhase === 'playing' && activeModal === null ? cursorOrigin : null,
  });
  if (drag.active) {
    renderer.renderDragOverlay(drag, save.skin);
  } else {
    renderer.clearDragOverlay();
  }

  if (save.skin === 'prism' && !pieceTrayEl.hidden) {
    renderAllTraySlots(false);
  }
  if (activeModal === 'skins' && skinSwatches.length > 0) {
    for (let i = 0; i < skinSwatches.length; i++) {
      if (skinSwatches[i].skinId === 'prism') {
        renderSkinSwatch(skinSwatches[i].canvas, 'prism', S.mode, renderer.time);
      }
    }
  }

  requestAnimationFrame(frame);
}

// ==========================================================================
// window.__GA__ Inspection & Control Hooks
// ==========================================================================
const clone = (v) => JSON.parse(JSON.stringify(v));

function buildPublicState() {
  return {
    uiPhase,
    activeModal,
    mode: S.mode,
    status: S.status,
    score: S.score,
    bestScore: save.bestScore,
    bestSquare: save.bestSquare,
    bestHex: save.bestHex,
    level: S.level,
    bombs: S.bombs,
    bombArmed: S.bombArmed,
    skin: save.skin,
    unlockedSkins: [...save.unlockedSkins],
    iceChallenge: S.iceChallenge,
    streak: S.streak,
    linesCleared: S.linesCleared,
    iceCracked: S.iceCracked,
    iceShattered: S.iceShattered,
    reviveUsed: S.reviveUsed,
    noPieceMoves: S.noPieceMoves,
    tray: clone(S.tray),
    board: clone(S.board),
  };
}

window.__GA__ = {
  version: 1,
  getState: buildPublicState,
  state: buildPublicState,
  status: () => (uiPhase === 'ready' ? 'ready' : S.status),
  start(opts = {}) {
    const mode = opts.mode || selectedMode;
    if (typeof opts.iceChallenge === 'boolean') iceChallenge = opts.iceChallenge;
    startNewRun(mode, opts.seed ?? Date.now(), true);
    return buildPublicState();
  },
  reset(opts = {}) {
    const seed = typeof opts === 'number' ? opts : (opts?.seed ?? Date.now());
    const mode = (typeof opts === 'object' && opts?.mode) ? opts.mode : S.mode;
    if (typeof opts === 'object' && typeof opts?.iceChallenge === 'boolean') {
      iceChallenge = opts.iceChallenge;
    }
    startNewRun(mode, seed, false);
    return buildPublicState();
  },
  setMode(mode) {
    startNewRun(mode === 'hex' ? 'hex' : 'square', Date.now(), false);
    return buildPublicState();
  },
  setSkin(skinId) {
    return equipSkin(skinId);
  },
  rotateTray(slotIndex) {
    return executeRotate(slotIndex);
  },
  place(slotIndex, origin) {
    return executePlacement(slotIndex, origin);
  },
  armBomb(armed = true) {
    return toggleBomb(Boolean(armed));
  },
  detonateBomb(origin) {
    return executeBombDetonation(origin);
  },
  revive() {
    return executeRevive();
  },
};

// ==========================================================================
// Boot
// ==========================================================================
syncMuteUi();
syncModeSelectors();
resizeStage();
syncHud();
syncOverlays();
renderAllTraySlots();
window.__GA_READY__ = true;
requestAnimationFrame(frame);

// Async IndexedDB hydration (recovers richer/fresher progress if localStorage was cleared)
storage.hydrate((recovered) => {
  save = recovered;
  if (uiPhase === 'ready') {
    if (!hasModeParam) selectedMode = save.lastMode || 'square';
    iceChallenge = Boolean(save.lastIceChallenge);
    S = createGameState({ mode: selectedMode, seed: initialSeed, iceChallenge });
    resizeStage();
    syncModeSelectors();
    syncHud();
    renderAllTraySlots();
  } else {
    syncHud();
    renderAllTraySlots();
  }
});
