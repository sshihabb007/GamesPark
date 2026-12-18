// Never Alone: Spirit Fox — Main Loop, Multi-Touch & Keyboard Input,
// Multi-Layer Persistence, Audio Bridge, and window.__GA__ (v1).

import {
  FIXED_DT,
  CHAPTER_META,
  createGameState,
  loadChapterIntoState,
  stepSimulation,
  stepAmbient,
  getChapterWispStats,
  computeCampaignProgress,
} from './engine.js';
import { ArcticRenderer } from './renderer.js';
import { ArcticAudio } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const GAME_ID = 'never-alone';
const SAVE_KEY = 'gamespark_never_alone_save_v1';
const TOTAL_CHAPTERS = CHAPTER_META.length;
const params = new URLSearchParams(window.location.search);
const initialSeed = Number(params.get('seed')) || 2025;

// DOM Elements
const canvas = document.getElementById('game-canvas');
const worldEl = document.getElementById('world');

const hudHearts = document.getElementById('hud-hearts');
const hudWisps = document.getElementById('hud-wisps');
const hudScore = document.getElementById('hud-score');
const hudChapter = document.getElementById('hud-chapter');
const hudFox = document.getElementById('hud-fox');
const hudWind = document.getElementById('hud-wind');
const blizzardBanner = document.getElementById('blizzard-banner');
const chapterBanner = document.getElementById('chapter-banner');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');

const chapterGrid = document.getElementById('chapter-select-grid');
const readyBest = document.getElementById('ready-best');
const readyCurrent = document.getElementById('ready-current');
const readyCleared = document.getElementById('ready-cleared');
const readyPlays = document.getElementById('ready-plays');
const pauseChapterLabel = document.getElementById('pause-chapter-label');

const endRibbon = document.getElementById('end-ribbon');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endWisps = document.getElementById('end-wisps');

const btnHub = document.getElementById('btn-hub');
const btnStart = document.getElementById('btn-start');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnMute = document.getElementById('btn-mute');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestartHud = document.getElementById('btn-restart-hud');
const btnPause = document.getElementById('btn-pause');
const btnResume = document.getElementById('btn-resume');
const btnPauseRetry = document.getElementById('btn-pause-retry');
const btnPauseTitle = document.getElementById('btn-pause-title');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndTitle = document.getElementById('btn-end-title');

const touchControls = document.getElementById('touch-controls');
const padBtnFox = document.getElementById('pad-btn-fox');

const renderer = new ArcticRenderer(canvas);
const audio = new ArcticAudio();

// ==========================================================================
// Save Persistence (exact key: gamespark_never_alone_save_v1)
// ==========================================================================
function clampInt(val, lo, hi, fallback = lo) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const f = Math.floor(n);
  return f < lo ? lo : f > hi ? hi : f;
}

function getChapterLabel(stageNum) {
  const meta = CHAPTER_META[clampInt(stageNum, 1, TOTAL_CHAPTERS, 1) - 1];
  return `Chapter ${meta.roman} · ${meta.name}`;
}

function normalizeSave(raw = {}) {
  const bestScore = Math.max(0, clampInt(raw.bestScore, 0, Number.MAX_SAFE_INTEGER, 0));
  const cleared = Boolean(raw.cleared);
  let stage = cleared ? TOTAL_CHAPTERS : clampInt(raw.stage, 1, TOTAL_CHAPTERS, 1);
  const rawClearedCount = raw.clearedCount !== undefined && raw.clearedCount !== null
    ? clampInt(raw.clearedCount, 0, TOTAL_CHAPTERS, 0)
    : (cleared ? TOTAL_CHAPTERS : Math.max(0, stage - 1));
  const clearedCount = cleared ? TOTAL_CHAPTERS : rawClearedCount;
  if (clearedCount > 0) {
    stage = Math.max(stage, Math.min(TOTAL_CHAPTERS, clearedCount + 1));
  }
  const currentStage = raw.currentStage !== undefined && raw.currentStage !== null
    ? clampInt(raw.currentStage, 1, TOTAL_CHAPTERS, 1)
    : stage;
  const lastScore = Math.max(0, clampInt(raw.lastScore, 0, Number.MAX_SAFE_INTEGER, 0));
  const plays = Math.max(0, clampInt(raw.plays, 0, Number.MAX_SAFE_INTEGER, 0));
  const lpNum = Number(raw.lastPlayed);
  const lastPlayed = Number.isFinite(lpNum) && lpNum > 0 ? Math.floor(lpNum) : null;

  return {
    bestScore,
    stage,
    currentStage,
    currentStageLabel: getChapterLabel(currentStage),
    totalStages: TOTAL_CHAPTERS,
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

function persistSave() {
  saveData = storage.save(saveData);
}

function recordProgress({
  score = S ? S.score : 0,
  stageUnlocked = null,
  currentStage = null,
  chapterClearedIdx = null,
  clearedAll = false,
  inProgress = null,
  force = false,
} = {}) {
  let dirty = false;
  const liveScore = Math.max(0, Math.floor(Number(score) || 0));
  if (liveScore > saveData.bestScore) {
    saveData.bestScore = liveScore;
    dirty = true;
  }
  if (uiPhase === 'playing' || uiPhase === 'paused' || uiPhase === 'ended' || force) {
    if (liveScore !== saveData.lastScore) {
      saveData.lastScore = liveScore;
      dirty = true;
    }
  }
  if (typeof chapterClearedIdx === 'number' && chapterClearedIdx >= 0 && chapterClearedIdx < TOTAL_CHAPTERS) {
    const nextClearedCount = Math.min(TOTAL_CHAPTERS, chapterClearedIdx + 1);
    if (nextClearedCount > saveData.clearedCount) {
      saveData.clearedCount = nextClearedCount;
      dirty = true;
    }
    const nextUnlocked = Math.min(TOTAL_CHAPTERS, chapterClearedIdx + 2);
    if (nextUnlocked > saveData.stage) {
      saveData.stage = nextUnlocked;
      dirty = true;
    }
  }
  if (typeof stageUnlocked === 'number') {
    const clampedUnlocked = clampInt(stageUnlocked, 1, TOTAL_CHAPTERS, 1);
    if (clampedUnlocked > saveData.stage) {
      saveData.stage = clampedUnlocked;
      dirty = true;
    }
  }
  if (typeof currentStage === 'number') {
    const clampedCurrent = clampInt(currentStage, 1, TOTAL_CHAPTERS, 1);
    if (clampedCurrent !== saveData.currentStage) {
      saveData.currentStage = clampedCurrent;
      saveData.currentStageLabel = getChapterLabel(clampedCurrent);
      dirty = true;
    }
  }
  if (clearedAll) {
    if (!saveData.cleared) {
      saveData.cleared = true;
      dirty = true;
    }
    if (saveData.stage < TOTAL_CHAPTERS) {
      saveData.stage = TOTAL_CHAPTERS;
      dirty = true;
    }
    if (saveData.clearedCount < TOTAL_CHAPTERS) {
      saveData.clearedCount = TOTAL_CHAPTERS;
      dirty = true;
    }
  }
  if (typeof inProgress === 'boolean' && saveData.inProgress !== inProgress) {
    saveData.inProgress = inProgress;
    dirty = true;
  }
  if (dirty || force) {
    saveData.lastPlayed = Date.now();
    persistSave();
    syncReadyStats();
  }
}

function getLifecycleSnapshot() {
  if (uiPhase === 'playing' || uiPhase === 'paused') {
    const liveScore = Math.max(0, Math.floor(Number(S.score) || 0));
    if (liveScore > saveData.bestScore) saveData.bestScore = liveScore;
    saveData.lastScore = liveScore;
    saveData.currentStage = clampInt(S.chapterIndex + 1, 1, TOTAL_CHAPTERS, 1);
    saveData.currentStageLabel = getChapterLabel(saveData.currentStage);
    saveData.inProgress = true;
    saveData.lastPlayed = Date.now();
    return saveData;
  }
  if (saveData.plays > 0 || saveData.bestScore > 0 || saveData.stage > 1 || saveData.cleared || saveData.clearedCount > 0) {
    return saveData;
  }
  return null;
}

// ==========================================================================
// Live State & Input Tracking
// ==========================================================================
let selectedChapter = clampInt(saveData.currentStage - 1, 0, TOTAL_CHAPTERS - 1, 0);
let S = createGameState({ seed: initialSeed, chapterIndex: selectedChapter });
let uiPhase = 'ready'; // 'ready' | 'playing' | 'paused' | 'ended'
let accumulator = 0;
let lastNow = 0;
let bannerTimer = 0;
let manualTouchPref = null; // null = auto, true/false = user override
let touchVisible = false;

const keys = { left: false, right: false, down: false, up: false, jump: false, fox: false, bola: false };
const touches = { left: false, right: false, down: false, up: false, jump: false, fox: false, bola: false };
const activePointers = new Map(); // pointerId -> { action, btn }

function clearInputs() {
  for (const k of Object.keys(keys)) keys[k] = false;
  for (const k of Object.keys(touches)) touches[k] = false;
  for (const entry of activePointers.values()) {
    entry.btn.classList.remove('is-active', 'pressed');
  }
  activePointers.clear();
}

function haptic(ms = 12) {
  try {
    if (window.AndroidHaptics) window.AndroidHaptics.vibrate(ms);
    else if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    // ignore unsupported haptics
  }
}

function readMergedInput() {
  return {
    left: keys.left || touches.left,
    right: keys.right || touches.right,
    down: keys.down || touches.down,
    up: keys.up || touches.up,
    jump: keys.jump || touches.jump,
    fox: keys.fox || touches.fox,
    bola: keys.bola || touches.bola,
  };
}

// ==========================================================================
// Responsive Canvas & Touch Auto-Detection (updates on resize!)
// ==========================================================================
function shouldAutoShowTouch() {
  try {
    if (window.GamesParkLandscape && typeof window.GamesParkLandscape.isTouchDevice === 'function' && window.GamesParkLandscape.isTouchDevice()) {
      return true;
    }
    if (window.innerWidth <= 960) return true;
    if (window.matchMedia && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches)) return true;
    if ('ontouchstart' in window) return true;
    if ((navigator.maxTouchPoints || 0) > 0) return true;
  } catch {
    // ignore
  }
  return false;
}

function setTouchVisible(visible) {
  touchVisible = Boolean(visible);
  touchControls.classList.toggle('is-visible', touchVisible);
  if (manualTouchPref !== null) {
    document.body.dataset.touchOverride = touchVisible ? 'on' : 'off';
  } else {
    delete document.body.dataset.touchOverride;
  }
  btnTouchToggle.setAttribute('aria-pressed', String(touchVisible));
}

function handleResize() {
  const stageSize = window.GamesParkLandscape && typeof window.GamesParkLandscape.getStageSize === 'function'
    ? window.GamesParkLandscape.getStageSize(worldEl)
    : (() => {
        const rect = worldEl.getBoundingClientRect();
        return { width: worldEl.clientWidth || rect.width, height: worldEl.clientHeight || rect.height };
      })();
  renderer.resize(stageSize.width || window.innerWidth, stageSize.height || window.innerHeight);
  if (manualTouchPref === null) {
    setTouchVisible(shouldAutoShowTouch());
  }
  renderer.render(S);
}

// ==========================================================================
// UI Overlays, Chapter Select & HUD Sync
// ==========================================================================
function syncReadyStats() {
  const curMeta = CHAPTER_META[clampInt(saveData.currentStage - 1, 0, TOTAL_CHAPTERS - 1, 0)];
  const selMeta = CHAPTER_META[clampInt(selectedChapter, 0, TOTAL_CHAPTERS - 1, 0)];
  const hasHistory = saveData.plays > 0 || saveData.bestScore > 0 || saveData.currentStage > 1 || saveData.clearedCount > 0 || saveData.cleared;

  readyBest.textContent = saveData.bestScore.toLocaleString();
  if (readyCurrent) {
    readyCurrent.textContent = `Chapter ${curMeta.roman}`;
    readyCurrent.title = saveData.currentStageLabel;
  }
  readyCleared.textContent = `${saveData.clearedCount} / ${TOTAL_CHAPTERS}${saveData.cleared ? ' ★' : ''}`;
  if (readyPlays) readyPlays.textContent = saveData.plays.toLocaleString();

  if (hasHistory && selectedChapter === saveData.currentStage - 1) {
    btnStart.textContent = `Continue Chapter ${selMeta.roman}`;
  } else if (hasHistory || selectedChapter > 0) {
    btnStart.textContent = `Start Chapter ${selMeta.roman}`;
  } else {
    btnStart.textContent = 'Begin Journey';
  }
}

function buildChapterGrid() {
  chapterGrid.replaceChildren();
  CHAPTER_META.forEach((meta, idx) => {
    const reached = idx + 1 <= saveData.stage || saveData.cleared;
    const chCleared = saveData.cleared || idx + 1 <= saveData.clearedCount;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chapter-tile${idx === selectedChapter ? ' is-selected' : ''}`;
    btn.style.setProperty('--ch-grad', meta.grad);
    btn.innerHTML = `
      <span class="chapter-tile-top"><span>CHAPTER ${meta.roman}</span><span>${chCleared ? '★' : reached ? '•' : ''}</span></span>
      <span class="chapter-tile-name">${meta.name}</span>
      <span class="chapter-tile-tag">${meta.subtitle}</span>
    `;
    btn.addEventListener('click', () => {
      selectedChapter = idx;
      buildChapterGrid();
      syncReadyStats();
      loadChapterIntoState(S, selectedChapter, { keepScore: false });
      syncHud();
      renderer.render(S);
    });
    chapterGrid.appendChild(btn);
  });
}

function showChapterToast(text, duration = 2.6) {
  chapterBanner.textContent = text;
  chapterBanner.hidden = false;
  bannerTimer = duration;
}

function setUiPhase(phase) {
  const prevPhase = uiPhase;
  uiPhase = phase;
  overlayReady.hidden = phase !== 'ready';
  overlayPause.hidden = phase !== 'paused';
  overlayEnd.hidden = phase !== 'ended';

  if (phase === 'paused') {
    const m = S.chapter.meta;
    pauseChapterLabel.textContent = `Chapter ${m.roman} · ${m.name}`;
    if (prevPhase === 'playing') {
      recordProgress({
        score: S.score,
        currentStage: S.chapterIndex + 1,
        inProgress: true,
        force: true,
      });
    }
  }
  if (phase !== 'playing') {
    blizzardBanner.hidden = true;
    clearInputs();
  }
  if (phase === 'ready') {
    syncReadyStats();
    buildChapterGrid();
  }
}

function showEndModal(victory) {
  recordProgress({
    score: S.score,
    currentStage: S.chapterIndex + 1,
    chapterClearedIdx: victory ? S.chapterIndex : null,
    clearedAll: victory,
    inProgress: false,
    force: true,
  });
  if (victory) {
    endRibbon.textContent = 'AURORA SHRINE AWAKENED';
    endTitle.textContent = 'Spirits Reunited';
    endCause.textContent = 'Nuna and her Arctic Spirit Fox stand radiant beneath the Ancient Aurora Spirit Shrine.';
    btnEndRestart.textContent = 'Journey Again';
  } else {
    const m = S.chapter.meta;
    endRibbon.textContent = `CHAPTER ${m.roman} · FROSTBITTEN`;
    endTitle.textContent = 'The Cold Claimed the Hearth';
    endCause.textContent = 'Return to the campfire—summon your Spirit Fox and brace into the blizzard gusts.';
    btnEndRestart.textContent = 'Retry Chapter';
  }
  endScore.textContent = String(S.score);
  endBest.textContent = String(saveData.bestScore);
  endWisps.textContent = String(S.totalWispsCollected);
  setUiPhase('ended');
}

function syncHud() {
  const m = S.chapter.meta;
  const full = '♥'.repeat(Math.max(0, S.hearts));
  const empty = '♡'.repeat(Math.max(0, S.maxHearts - S.hearts));
  hudHearts.textContent = full + empty;

  const wStats = getChapterWispStats(S);
  hudWisps.textContent = `✦ ${wStats.collected}/${wStats.total}`;
  hudScore.textContent = String(S.score).padStart(5, '0');
  hudChapter.textContent = `${m.roman} · ${m.name.toUpperCase()}`;

  const isGuide = S.fox.mode === 'guide';
  hudFox.textContent = isGuide ? 'FOX: SPIRIT' : 'FOX: SIDE';
  hudFox.classList.toggle('is-guide', isGuide);
  padBtnFox.classList.toggle('is-guide', isGuide);

  const b = S.blizzard;
  hudWind.classList.remove('is-telegraph', 'is-headwind', 'is-tailwind');
  blizzardBanner.classList.remove('is-telegraph', 'is-headwind', 'is-tailwind');

  if (uiPhase === 'playing' && b.phase === 'telegraph') {
    const braceCue = touchVisible ? 'HOLD BRACE ↓' : 'HOLD ↓ / S TO BRACE';
    hudWind.textContent = b.dir < 0 ? 'GALE ◀' : 'TAIL ▶';
    hudWind.classList.add('is-telegraph');
    blizzardBanner.textContent = b.dir < 0
      ? `◀ BLIZZARD GUST BUILDING — ${braceCue}`
      : 'TAILWIND BUILDING ▶ — JUMP WITH THE GALE TO SOAR!';
    blizzardBanner.classList.add('is-telegraph');
    blizzardBanner.hidden = false;
  } else if (uiPhase === 'playing' && b.phase === 'gust') {
    if (b.dir < 0) {
      hudWind.textContent = 'GALE ◀';
      hudWind.classList.add('is-headwind');
      blizzardBanner.textContent = S.player.bracing
        ? '◀ BRACED FIRM AGAINST THE ARCTIC GALE'
        : (touchVisible ? '◀ HOWLING HEADWIND — HOLD BRACE ↓!' : '◀ HOWLING HEADWIND — BRACE (↓ / S)!');
      blizzardBanner.classList.add('is-headwind');
    } else {
      hudWind.textContent = 'TAIL ▶';
      hudWind.classList.add('is-tailwind');
      blizzardBanner.textContent = 'TAILWIND SURGE ▶ — LEAP HIGH WITH THE WIND!';
      blizzardBanner.classList.add('is-tailwind');
    }
    blizzardBanner.hidden = false;
  } else {
    hudWind.textContent = 'CALM';
    blizzardBanner.hidden = true;
  }
}

function handleEvents(events) {
  for (const ev of events) {
    switch (ev.type) {
      case 'step':
        audio.playStep();
        break;
      case 'jump':
        audio.playJump(ev.mode);
        break;
      case 'land':
        audio.playLand(ev.hard);
        break;
      case 'brace':
        audio.playBrace();
        break;
      case 'fox_send':
        audio.playFoxSend(ev.awakened);
        break;
      case 'fox_recall':
        audio.playFoxRecall();
        break;
      case 'bola_throw':
        audio.playBolaWhirl();
        break;
      case 'ice_shatter':
        audio.playIceShatter();
        break;
      case 'wisp':
        audio.playWispCollect(ev.streak);
        recordProgress({ score: S.score, currentStage: S.chapterIndex + 1, inProgress: true });
        break;
      case 'campfire':
        audio.playCampfireLight();
        recordProgress({ score: S.score, currentStage: S.chapterIndex + 1, inProgress: true });
        break;
      case 'blizzard_warn':
        audio.playBlizzardWarn(ev.dir);
        break;
      case 'hurt':
        audio.playHurt();
        break;
      case 'chapter_clear': {
        audio.playChapterClear();
        const nextStage = Math.min(TOTAL_CHAPTERS, ev.chapterIndex + 2);
        selectedChapter = nextStage - 1;
        recordProgress({
          score: S.score,
          chapterClearedIdx: ev.chapterIndex,
          stageUnlocked: nextStage,
          currentStage: nextStage,
          inProgress: true,
          force: true,
        });
        showChapterToast(`CHAPTER ${CHAPTER_META[ev.chapterIndex].roman} COMPLETE`, 1.6);
        break;
      }
      case 'chapter_start':
        selectedChapter = S.chapterIndex;
        recordProgress({
          score: S.score,
          stageUnlocked: S.chapterIndex + 1,
          currentStage: S.chapterIndex + 1,
          inProgress: true,
          force: true,
        });
        showChapterToast(`CHAPTER ${ev.meta.roman} · ${ev.meta.name.toUpperCase()}`, 2.6);
        break;
      case 'victory':
        audio.playVictory();
        showEndModal(true);
        break;
      case 'gameover':
        showEndModal(false);
        break;
      default:
        break;
    }
  }
}

// ==========================================================================
// Game Control Actions
// ==========================================================================
function startGame(chapterIdx = selectedChapter) {
  try {
    audio.unlock();
  } catch {
    // never throw if AudioContext is suspended
  }
  const isFreshStart = uiPhase === 'ready' || uiPhase === 'ended' || S.status === 'gameover' || S.status === 'victory';
  selectedChapter = clampInt(chapterIdx, 0, TOTAL_CHAPTERS - 1, 0);
  if (isFreshStart) {
    loadChapterIntoState(S, selectedChapter, { keepScore: false });
    saveData.plays += 1;
    saveData.lastScore = 0;
  }
  saveData.currentStage = selectedChapter + 1;
  saveData.currentStageLabel = getChapterLabel(selectedChapter + 1);
  saveData.inProgress = true;
  saveData.lastPlayed = Date.now();
  persistSave();
  accumulator = 0;
  setUiPhase('playing');
  const m = S.chapter.meta;
  showChapterToast(`CHAPTER ${m.roman} · ${m.name.toUpperCase()}`, 2.4);
  syncHud();
  renderer.render(S);
  return true;
}

function restartCurrentChapter() {
  try {
    audio.unlock();
  } catch {
    // ignore
  }
  loadChapterIntoState(S, S.chapterIndex, { keepScore: false });
  accumulator = 0;
  setUiPhase('playing');
  const m = S.chapter.meta;
  showChapterToast(`CHAPTER ${m.roman} · ${m.name.toUpperCase()}`, 2.0);
  syncHud();
  renderer.render(S);
}

function togglePause() {
  if (uiPhase === 'playing') {
    setUiPhase('paused');
  } else if (uiPhase === 'paused') {
    try {
      audio.unlock();
    } catch {
      // ignore
    }
    setUiPhase('playing');
  }
}

function syncMuteUI() {
  const muted = audio.isMuted();
  btnMute.setAttribute('aria-pressed', String(muted));
  iconSndOn.hidden = muted;
  iconSndOff.hidden = !muted;
}

// ==========================================================================
// Keyboard Controls
// ==========================================================================
function onKeyDown(e) {
  const code = e.code;
  if (
    code === 'Space' ||
    code === 'ArrowUp' ||
    code === 'ArrowDown' ||
    code === 'ArrowLeft' ||
    code === 'ArrowRight'
  ) {
    e.preventDefault();
  }

  if (code === 'Escape') {
    if (uiPhase === 'playing' || uiPhase === 'paused') {
      e.preventDefault();
      togglePause();
    }
    return;
  }
  if (code === 'KeyM' && !e.repeat) {
    audio.toggleMute();
    syncMuteUI();
    return;
  }
  if (code === 'KeyR' && !e.repeat) {
    if (uiPhase === 'playing' || uiPhase === 'paused' || uiPhase === 'ended') {
      restartCurrentChapter();
    }
    return;
  }
  if ((code === 'Enter' || code === 'Space') && uiPhase === 'ready' && !e.repeat) {
    startGame(selectedChapter);
    return;
  }

  if (uiPhase !== 'playing') return;
  audio.unlock();

  if (code === 'ArrowLeft' || code === 'KeyA') keys.left = true;
  if (code === 'ArrowRight' || code === 'KeyD') keys.right = true;
  if (code === 'ArrowDown' || code === 'KeyS') keys.down = true;
  if (code === 'ArrowUp' || code === 'KeyW') {
    keys.up = true;
    keys.jump = true;
  }
  if (code === 'Space') keys.jump = true;
  if (code === 'KeyE' || code === 'KeyK') keys.fox = true;
  if (code === 'KeyJ' || code === 'KeyF' || code === 'ShiftLeft' || code === 'ShiftRight') keys.bola = true;
}

function onKeyUp(e) {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') keys.left = false;
  if (code === 'ArrowRight' || code === 'KeyD') keys.right = false;
  if (code === 'ArrowDown' || code === 'KeyS') keys.down = false;
  if (code === 'ArrowUp' || code === 'KeyW') {
    keys.up = false;
    keys.jump = false;
  }
  if (code === 'Space') keys.jump = false;
  if (code === 'KeyE' || code === 'KeyK') keys.fox = false;
  if (code === 'KeyJ' || code === 'KeyF' || code === 'ShiftLeft' || code === 'ShiftRight') keys.bola = false;
}

window.addEventListener('keydown', onKeyDown, { passive: false });
window.addEventListener('keyup', onKeyUp);
window.addEventListener('blur', clearInputs);

// ==========================================================================
// Multi-Touch Virtual Controls (with setPointerCapture)
// ==========================================================================
function recomputeTouchFlags() {
  for (const k of Object.keys(touches)) touches[k] = false;
  for (const entry of activePointers.values()) {
    if (entry.action in touches) touches[entry.action] = true;
  }
}

const padButtons = touchControls.querySelectorAll('[data-touch]');
padButtons.forEach((btn) => {
  const action = btn.dataset.touch;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    audio.unlock();
    haptic(12);
    try {
      btn.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
    activePointers.set(e.pointerId, { action, btn });
    btn.classList.add('is-active', 'pressed');
    recomputeTouchFlags();
  });

  const releasePointer = (e) => {
    const entry = activePointers.get(e.pointerId);
    if (!entry) return;
    activePointers.delete(e.pointerId);
    let stillHeld = false;
    for (const other of activePointers.values()) {
      if (other.btn === entry.btn) { stillHeld = true; break; }
    }
    if (!stillHeld) {
      entry.btn.classList.remove('is-active', 'pressed');
    }
    try {
      if (btn.hasPointerCapture && btn.hasPointerCapture(e.pointerId)) {
        btn.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    recomputeTouchFlags();
  };

  btn.addEventListener('pointerup', releasePointer);
  btn.addEventListener('pointercancel', releasePointer);
  btn.addEventListener('lostpointercapture', releasePointer);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
});

// Global iOS Safari first-gesture WebAudio unlock
const unlockAudioOnce = () => { try { audio.unlock(); } catch {} };
window.addEventListener('pointerdown', unlockAudioOnce, { once: true, passive: true });
window.addEventListener('touchstart', unlockAudioOnce, { once: true, passive: true });

// Hide standalone Hub button when inside Hub Play Theatre iframe
if (btnHub) {
  let inIframe = false;
  try { inIframe = window.self !== window.top; } catch { inIframe = true; }
  btnHub.hidden = inIframe;
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evt) => {
    btnHub.addEventListener(evt, (e) => e.stopPropagation());
  });
}

// ==========================================================================
// HUD & Modal Button Wiring
// ==========================================================================
btnStart.addEventListener('click', () => startGame(selectedChapter));
btnPause.addEventListener('click', togglePause);
btnResume.addEventListener('click', togglePause);
btnRestartHud.addEventListener('click', () => {
  if (uiPhase === 'ready') startGame(selectedChapter);
  else restartCurrentChapter();
});
btnPauseRetry.addEventListener('click', restartCurrentChapter);
btnPauseTitle.addEventListener('click', () => {
  selectedChapter = S.chapterIndex;
  recordProgress({ score: S.score, currentStage: S.chapterIndex + 1, inProgress: true, force: true });
  loadChapterIntoState(S, selectedChapter, { keepScore: false });
  syncHud();
  setUiPhase('ready');
});
btnEndRestart.addEventListener('click', () => {
  const nextChapter = S.status === 'victory' ? 0 : S.chapterIndex;
  selectedChapter = nextChapter;
  loadChapterIntoState(S, nextChapter, { keepScore: false });
  startGame(nextChapter);
});
btnEndTitle.addEventListener('click', () => {
  selectedChapter = S.status === 'victory' ? 0 : S.chapterIndex;
  loadChapterIntoState(S, selectedChapter, { keepScore: false });
  syncHud();
  setUiPhase('ready');
});
btnMute.addEventListener('click', () => {
  audio.toggleMute();
  syncMuteUI();
});
btnTouchToggle.addEventListener('click', () => {
  manualTouchPref = !touchVisible;
  setTouchVisible(manualTouchPref);
});

const devWatermark = document.querySelector('.dev-watermark');
if (devWatermark) {
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evtName) => {
    devWatermark.addEventListener(evtName, (e) => {
      e.stopPropagation();
    });
  });
}

window.addEventListener('resize', handleResize);
window.addEventListener('orientationchange', () => setTimeout(handleResize, 60));
if (typeof ResizeObserver === 'function' && worldEl) {
  new ResizeObserver(handleResize).observe(worldEl);
}
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(handleResize);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInputs();
    if (uiPhase === 'playing') {
      setUiPhase('paused');
    }
  }
});

storage.attachLifecycleFlush(getLifecycleSnapshot);

// ==========================================================================
// window.__GA__ Contract Bridge (v1)
// ==========================================================================
function safeState() {
  const wStats = getChapterWispStats(S);
  return {
    status: window.__GA__.status(),
    uiPhase,
    chapterIndex: S.chapterIndex,
    chapterId: S.chapter.meta.id,
    stage: S.chapterIndex + 1,
    currentStage: saveData.currentStage,
    score: S.score,
    bestScore: Math.max(saveData.bestScore, S.score),
    plays: saveData.plays,
    clearedCount: saveData.clearedCount,
    hearts: S.hearts,
    wisps: wStats.collected,
    chapterWispsTotal: wStats.total,
    totalWispsCollected: S.totalWispsCollected,
    foxMode: S.fox.mode,
    fox: { x: Math.round(S.fox.x), y: Math.round(S.fox.y), mode: S.fox.mode },
    player: {
      x: Math.round(S.player.x),
      y: Math.round(S.player.y),
      grounded: S.player.grounded,
      bracing: S.player.bracing,
    },
    blizzard: {
      phase: S.blizzard.phase,
      dir: S.blizzard.dir,
      strength: Number(S.blizzard.strength.toFixed(2)),
    },
    cleared: saveData.cleared,
    progress: Number(computeCampaignProgress(S).toFixed(4)),
  };
}

window.__GA__ = {
  version: 1,
  getState: safeState,
  state: safeState,
  start(chapterIndex) {
    const targetIdx = typeof chapterIndex === 'number' ? chapterIndex : selectedChapter;
    return startGame(targetIdx);
  },
  reset(opts) {
    const seed = typeof opts === 'object' && opts !== null ? (opts.seed ?? initialSeed) : (typeof opts === 'number' ? opts : initialSeed);
    const chIdx = typeof opts === 'object' && opts !== null && opts.chapterIndex != null ? opts.chapterIndex : 0;
    selectedChapter = clampInt(chIdx, 0, TOTAL_CHAPTERS - 1, 0);
    S = createGameState({ seed, chapterIndex: selectedChapter });
    accumulator = 0;
    setUiPhase(opts && opts.toReady ? 'ready' : 'playing');
    syncHud();
    renderer.render(S);
    return true;
  },
  status() {
    if (uiPhase === 'ready') return 'ready';
    if (uiPhase === 'paused') return 'paused';
    if (S.status === 'chapter_clear') return 'playing';
    return S.status;
  },
  legalActions() {
    if (uiPhase !== 'playing' || S.status !== 'playing') return [];
    return [
      { id: 'run-right', type: 'move', label: 'Run right' },
      { id: 'jump-right', type: 'jump', label: 'Jump right' },
      { id: 'run-left', type: 'move', label: 'Run left' },
      { id: 'brace', type: 'brace', label: 'Brace against blizzard' },
      { id: 'fox', type: 'ability', label: 'Command Spirit Fox' },
      { id: 'bola', type: 'ability', label: 'Throw Bola' },
      { id: 'wait', type: 'wait', label: 'Wait', idle: true },
    ];
  },
  step(action) {
    const id = typeof action === 'string' ? action : action?.id;
    if (uiPhase === 'ready') {
      startGame(selectedChapter);
    }
    const baseInp =
      id === 'run-right' ? { right: true } :
      id === 'jump-right' ? { right: true, jump: true } :
      id === 'run-left' ? { left: true } :
      id === 'jump' ? { jump: true } :
      id === 'brace' ? { down: true } :
      id === 'fox' ? { fox: true } :
      id === 'bola' ? { bola: true } : {};

    for (let i = 0; i < 15; i++) {
      // Pulse edge-triggered buttons on tick 0 so fox/bola/jump always register cleanly
      const tickInp = i === 0
        ? baseInp
        : {
            left: Boolean(baseInp.left),
            right: Boolean(baseInp.right),
            down: Boolean(baseInp.down),
            jump: Boolean(baseInp.jump && i < 8),
          };
      const evs = stepSimulation(S, tickInp, FIXED_DT);
      if (evs.length) handleEvents(evs);
    }
    syncHud();
    renderer.render(S);
    return true;
  },
  progress() {
    return computeCampaignProgress(S);
  },
  phase() {
    return S.chapter.meta.id;
  },
};

// ==========================================================================
// Main 60 Hz Fixed-Timestep Loop
// ==========================================================================
function loop(now) {
  if (!lastNow) lastNow = now;
  const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;

  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) chapterBanner.hidden = true;
  }

  if (uiPhase === 'playing') {
    accumulator += dt;
    const inp = readMergedInput();
    while (accumulator >= FIXED_DT) {
      const evs = stepSimulation(S, inp, FIXED_DT);
      if (evs.length) handleEvents(evs);
      accumulator -= FIXED_DT;
    }
    audio.updateWind(S.blizzard.strength, S.blizzard.dir, true);
    syncHud();
  } else {
    stepAmbient(S, dt);
    audio.updateWind(0.05, -1, false);
  }

  renderer.render(S);
  requestAnimationFrame(loop);
}

// ==========================================================================
// Boot — Immediate Vivid Aurora & Tundra Render
// ==========================================================================
setTouchVisible(shouldAutoShowTouch());
handleResize();
syncMuteUI();
syncReadyStats();
buildChapterGrid();
syncHud();
setUiPhase('ready');
renderer.render(S);
void storage.hydrate((recovered) => {
  saveData = recovered;
  if (uiPhase === 'ready') {
    selectedChapter = clampInt(saveData.currentStage - 1, 0, TOTAL_CHAPTERS - 1, 0);
    loadChapterIntoState(S, selectedChapter, { keepScore: false });
    syncReadyStats();
    buildChapterGrid();
    syncHud();
    renderer.render(S);
  }
});
window.__GA_READY__ = true;
requestAnimationFrame(loop);
