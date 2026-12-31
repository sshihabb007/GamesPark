// Lost Words: Living Journal — Main Loop, Pointer Tap/Drag Magic Words,
// Multi-Touch Controls, Multi-Layer Persistence, and window.__GA__ (v1).

import {
  FIXED_DT,
  CHAPTERS,
  TOTAL_FIREFLIES,
  MAGIC_WORDS,
  createGameState,
  loadChapterIntoState,
  stepSimulation,
  castMagicWord,
  smartCast,
  findTargetAtPoint,
  unlockWordPickup,
  computeCampaignProgress,
} from './engine.js';
import { JournalRenderer } from './renderer.js';
import { JournalAudio } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const GAME_ID = 'lost-words';
const SAVE_KEY = 'gamespark_lost_words_save_v1';
const TOTAL_PAGES = CHAPTERS.length;
const FIREFLY_FLUSH_MS = 1000;

// DOM references
const canvas = document.getElementById('game-canvas');
const hudPage = document.getElementById('hud-page');
const hudFireflies = document.getElementById('hud-fireflies');
const hudScore = document.getElementById('hud-score');
const hudHint = document.getElementById('hud-hint');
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
const endSummary = document.getElementById('end-summary');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endFireflies = document.getElementById('end-fireflies');

const btnStart = document.getElementById('btn-start');
const btnChapters = document.getElementById('btn-chapters');
const btnRestart = document.getElementById('btn-restart');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnMute = document.getElementById('btn-mute');

// Hide standalone Hub links when embedded inside Hub Play Theatre iframe
(function syncStandaloneHubLinks() {
  let inIframe = false;
  try { inIframe = window.self !== window.top; } catch { inIframe = true; }
  document.querySelectorAll('.standalone-hub-link').forEach((el) => {
    el.hidden = inIframe;
  });
})();

function haptic(ms = 10) {
  try {
    if (window.AndroidHaptics) window.AndroidHaptics.vibrate(ms);
    else if (navigator.vibrate) navigator.vibrate(ms);
  } catch {}
}
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnPause = document.getElementById('btn-pause');
const btnResume = document.getElementById('btn-resume');
const btnPauseRetry = document.getElementById('btn-pause-retry');
const btnPauseChapters = document.getElementById('btn-pause-chapters');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndChapters = document.getElementById('btn-end-chapters');
const touchControls = document.getElementById('touch-controls');

const renderer = new JournalRenderer(canvas);
const audio = new JournalAudio();

// ==========================================================================
// Save Persistence (exact key: gamespark_lost_words_save_v1)
// ==========================================================================
function clampInt(val, lo, hi, fallback = lo) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const f = Math.floor(n);
  return f < lo ? lo : f > hi ? hi : f;
}

function getPageLabel(stageNum) {
  const ch = CHAPTERS[clampInt(stageNum, 1, TOTAL_PAGES, 1) - 1];
  return `Page ${ch.roman} · ${ch.title}`;
}

function normalizeSave(raw = {}) {
  const bestScore = Math.max(0, clampInt(raw.bestScore, 0, Number.MAX_SAFE_INTEGER, 0));
  let clearedPages = Array.isArray(raw.clearedPages)
    ? [...new Set(raw.clearedPages.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 0 && n < TOTAL_PAGES))].sort((a, b) => a - b)
    : [];
  const rawCleared = Boolean(raw.cleared);
  if (rawCleared && !Array.isArray(raw.clearedPages)) {
    clearedPages = Array.from({ length: TOTAL_PAGES }, (_, i) => i);
  }
  const clearedCount = clearedPages.length;
  const cleared = rawCleared || clearedCount >= TOTAL_PAGES;

  let stage = clampInt(raw.stage, 1, TOTAL_PAGES, 1);
  if (clearedPages.length > 0) {
    stage = Math.max(stage, Math.min(TOTAL_PAGES, clearedPages[clearedPages.length - 1] + 2));
  }
  if (cleared) {
    stage = TOTAL_PAGES;
  }

  const currentStage = raw.currentStage !== undefined && raw.currentStage !== null
    ? clampInt(raw.currentStage, 1, TOTAL_PAGES, 1)
    : stage;

  const lastScore = Math.max(0, clampInt(raw.lastScore, 0, Number.MAX_SAFE_INTEGER, 0));
  const plays = Math.max(0, clampInt(raw.plays, 0, Number.MAX_SAFE_INTEGER, 0));
  const lpNum = Number(raw.lastPlayed);
  const lastPlayed = Number.isFinite(lpNum) && lpNum > 0 ? Math.floor(lpNum) : null;

  return {
    bestScore,
    stage,
    currentStage,
    currentStageLabel: getPageLabel(currentStage),
    totalStages: TOTAL_PAGES,
    cleared,
    clearedCount,
    lastScore,
    plays,
    lastPlayed,
    inProgress: Boolean(raw.inProgress),
    clearedPages,
  };
}

const storage = createGameStorage({
  gameId: GAME_ID,
  key: SAVE_KEY,
  defaults: normalizeSave({}),
  normalize: normalizeSave,
});

let saveData = storage.load();
let lastFireflyFlushAt = 0;
let pendingFireflyFlushTimer = null;

function cancelPendingFireflyFlush() {
  if (pendingFireflyFlushTimer !== null) {
    clearTimeout(pendingFireflyFlushTimer);
    pendingFireflyFlushTimer = null;
  }
}

function persistSave() {
  cancelPendingFireflyFlush();
  saveData = storage.save(saveData);
  lastFireflyFlushAt = Date.now();
}

function recordProgressToSave({
  stageUnlocked = null,
  currentStage = null,
  syncClearedPages = false,
  campaignCleared = false,
  inProgress = null,
  force = false,
} = {}) {
  let dirty = false;
  const liveScore = Math.max(0, Math.floor(Number(S.score) || 0));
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
  if (syncClearedPages) {
    const mergedPages = [...saveData.clearedPages];
    for (const idx of S.clearedChapters) {
      if (Number.isInteger(idx) && idx >= 0 && idx < TOTAL_PAGES && !mergedPages.includes(idx)) {
        mergedPages.push(idx);
        dirty = true;
      }
    }
    mergedPages.sort((a, b) => a - b);
    if (dirty || mergedPages.length !== saveData.clearedCount) {
      saveData.clearedPages = mergedPages;
      saveData.clearedCount = mergedPages.length;
      dirty = true;
    }
    if (mergedPages.length > 0) {
      const unlockedByClear = Math.min(TOTAL_PAGES, mergedPages[mergedPages.length - 1] + 2);
      if (unlockedByClear > saveData.stage) {
        saveData.stage = unlockedByClear;
        dirty = true;
      }
    }
  }
  if (typeof stageUnlocked === 'number') {
    const clampedUnlocked = clampInt(stageUnlocked, 1, TOTAL_PAGES, 1);
    if (clampedUnlocked > saveData.stage) {
      saveData.stage = clampedUnlocked;
      dirty = true;
    }
  }
  if (typeof currentStage === 'number') {
    const clampedCurrent = clampInt(currentStage, 1, TOTAL_PAGES, 1);
    if (clampedCurrent !== saveData.currentStage) {
      saveData.currentStage = clampedCurrent;
      saveData.currentStageLabel = getPageLabel(clampedCurrent);
      dirty = true;
    }
  }
  if (campaignCleared || S.status === 'victory' || saveData.clearedPages.length >= TOTAL_PAGES) {
    if (!saveData.cleared) {
      saveData.cleared = true;
      dirty = true;
    }
    if (saveData.stage < TOTAL_PAGES) {
      saveData.stage = TOTAL_PAGES;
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
  }
}

function scheduleFireflyScoreFlush(flushImmediate = false) {
  const now = Date.now();
  if (flushImmediate || now - lastFireflyFlushAt >= FIREFLY_FLUSH_MS) {
    recordProgressToSave({
      currentStage: S.chapterIndex + 1,
      inProgress: true,
    });
    return;
  }
  if (pendingFireflyFlushTimer === null) {
    const waitMs = Math.max(50, FIREFLY_FLUSH_MS - (now - lastFireflyFlushAt));
    pendingFireflyFlushTimer = setTimeout(() => {
      pendingFireflyFlushTimer = null;
      recordProgressToSave({
        currentStage: S.chapterIndex + 1,
        inProgress: uiPhase === 'playing' || uiPhase === 'paused',
      });
    }, waitMs);
  }
}

function getLifecycleSnapshot() {
  cancelPendingFireflyFlush();
  if (uiPhase === 'playing' || uiPhase === 'paused') {
    const liveScore = Math.max(0, Math.floor(Number(S.score) || 0));
    if (liveScore > saveData.bestScore) saveData.bestScore = liveScore;
    saveData.lastScore = liveScore;
    saveData.currentStage = clampInt(S.chapterIndex + 1, 1, TOTAL_PAGES, 1);
    saveData.currentStageLabel = getPageLabel(saveData.currentStage);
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
// Game State & UI Phase
// ==========================================================================
let selectedChapter = clampInt(saveData.currentStage - 1, 0, TOTAL_PAGES - 1, 0);
let S = createGameState({ chapterIndex: selectedChapter });
let uiPhase = 'ready'; // 'ready' | 'playing' | 'paused' | 'ended'
let accumulator = 0;
let lastNow = 0;
let bannerTimeout = null;

// Input state (merged keyboard + multi-touch)
const keys = { left: false, right: false, jump: false, down: false };
const touches = { left: false, right: false, jump: false, down: false };
let queuedJumpPress = false;
let queuedDownPress = false;

// Direct Canvas Tap/Drag state for Magic Words
const dragState = {
  active: false,
  pointerId: null,
  wordId: null,
  isTouch: false,
  startX: 0,
  startY: 0,
  x: 0,
  y: 0,
  moved: false,
  hoverTarget: null,
  trail: [],
};

function clearInputs() {
  keys.left = false;
  keys.right = false;
  keys.jump = false;
  keys.down = false;
  touches.left = false;
  touches.right = false;
  touches.jump = false;
  touches.down = false;
  queuedJumpPress = false;
  queuedDownPress = false;
  resetDrag();
}

function resetDrag() {
  dragState.active = false;
  dragState.pointerId = null;
  dragState.wordId = null;
  dragState.hoverTarget = null;
  dragState.trail = [];
  canvas.classList.remove('is-grabbing');
}

// ==========================================================================
// Chapter Grid & HUD Sync
// ==========================================================================
function buildChapterGrid() {
  if (!chapterGrid) return;
  chapterGrid.replaceChildren();
  CHAPTERS.forEach((ch, idx) => {
    const isCleared = saveData.clearedPages.includes(idx);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chapter-tile${idx === selectedChapter ? ' is-selected' : ''}`;
    btn.innerHTML = `
      <span class="chapter-tile-top">
        <span>Page ${ch.roman}</span>
        <span class="chapter-tile-star">${isCleared ? '★ Cleared' : `${ch.fireflies.length} ✦`}</span>
      </span>
      <span class="chapter-tile-name">${ch.title}</span>
      <span class="chapter-tile-words">${ch.featuredWords.join(' · ')}</span>
    `;
    btn.addEventListener('click', () => {
      selectedChapter = idx;
      loadChapterIntoState(S, selectedChapter, { keepScore: false });
      S.status = 'ready';
      buildChapterGrid();
      syncHud();
      renderer.render(S, null);
    });
    chapterGrid.appendChild(btn);
  });

  const curCh = CHAPTERS[clampInt(saveData.currentStage - 1, 0, TOTAL_PAGES - 1, 0)];
  const selCh = CHAPTERS[clampInt(selectedChapter, 0, TOTAL_PAGES - 1, 0)];
  const hasHistory = saveData.plays > 0 || saveData.bestScore > 0 || saveData.currentStage > 1 || saveData.clearedCount > 0 || saveData.cleared;

  if (readyBest) readyBest.textContent = saveData.bestScore.toLocaleString();
  if (readyCurrent) {
    readyCurrent.textContent = `Page ${curCh.roman}`;
    readyCurrent.title = saveData.currentStageLabel;
  }
  if (readyCleared) readyCleared.textContent = `${saveData.clearedCount} / ${TOTAL_PAGES}${saveData.cleared ? ' ★' : ''}`;
  if (readyPlays) readyPlays.textContent = saveData.plays.toLocaleString();

  if (btnStart) {
    if (hasHistory && selectedChapter === saveData.currentStage - 1) {
      btnStart.textContent = `Continue Page ${selCh.roman}`;
    } else if (hasHistory || selectedChapter > 0) {
      btnStart.textContent = `Open Page ${selCh.roman}`;
    } else {
      btnStart.textContent = 'Open the Journal';
    }
  }
}

function showChapterBanner(text) {
  if (!chapterBanner) return;
  chapterBanner.textContent = text;
  chapterBanner.hidden = false;
  chapterBanner.style.animation = 'none';
  void chapterBanner.offsetWidth;
  chapterBanner.style.animation = '';
  if (bannerTimeout) clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => {
    if (uiPhase === 'playing') chapterBanner.hidden = true;
  }, 2600);
}

function syncHud() {
  const ch = S.chapter;
  const collected = S.fireflies.filter((f) => f.collected).length;
  if (hudPage) hudPage.textContent = `Page ${ch.roman} · ${ch.title}`;
  if (hudFireflies) hudFireflies.textContent = `✦ ${collected}/${S.fireflies.length}`;
  if (hudScore) hudScore.textContent = String(S.score).padStart(4, '0');
  if (hudHint) {
    const unsolved = S.objects.find((o) => !o.solved);
    if (unsolved) {
      const hasWord = S.unlockedWords.includes(unsolved.requiredWord);
      hudHint.textContent = hasWord
        ? `Drag ${unsolved.requiredWord} or press E`
        : `Find "${unsolved.requiredWord}" on the page`;
    } else if (S.portal.unlocked) {
      hudHint.textContent = S.portal.isFinal ? 'Reach the Sanctuary Arch!' : 'Walk to the Page Seal →';
    } else {
      hudHint.textContent = 'Gather Fireflies along the ink';
    }
  }
}

function setUiPhase(next) {
  const prev = uiPhase;
  uiPhase = next;
  document.documentElement.dataset.gaState = next;
  if (overlayReady) overlayReady.hidden = next !== 'ready';
  if (overlayPause) overlayPause.hidden = next !== 'paused';
  if (overlayEnd) overlayEnd.hidden = next !== 'ended';
  if (btnPause) btnPause.hidden = next !== 'playing';
  if (btnRestart) btnRestart.hidden = next !== 'playing';

  if (next === 'ready') {
    S.status = 'ready';
    clearInputs();
    buildChapterGrid();
  } else if (next === 'playing') {
    if (S.status === 'ready' || S.status === 'victory') {
      S.status = 'playing';
    }
    try {
      audio.unlock();
    } catch {
      // Safe when AudioContext is suspended
    }
  } else if (next === 'paused') {
    clearInputs();
    if (pauseChapterLabel) {
      pauseChapterLabel.textContent = `Page ${S.chapter.roman} · ${S.chapter.title}`;
    }
    if (prev === 'playing') {
      recordProgressToSave({
        currentStage: S.chapterIndex + 1,
        inProgress: true,
        force: true,
      });
    }
  } else if (next === 'ended') {
    clearInputs();
    recordProgressToSave({
      currentStage: S.chapterIndex + 1,
      syncClearedPages: true,
      campaignCleared: true,
      inProgress: false,
      force: true,
    });
    if (endRibbon) endRibbon.textContent = 'ESTORIA RESTORED';
    if (endTitle) endTitle.textContent = 'The Living Journal Blooms';
    if (endSummary) {
      endSummary.textContent =
        'Izzy mended every torn page, shattered the ink stones, and lit the shadowed margins of Estoria.';
    }
    if (endScore) endScore.textContent = S.score.toLocaleString();
    if (endBest) endBest.textContent = saveData.bestScore.toLocaleString();
    if (endFireflies) {
      endFireflies.textContent = `${S.totalFirefliesCollected} / ${TOTAL_FIREFLIES}`;
    }
  }
}

function startGame(chapterIdx = selectedChapter) {
  const isFreshStart = uiPhase === 'ready' || uiPhase === 'ended' || S.status === 'victory';
  selectedChapter = clampInt(chapterIdx, 0, TOTAL_PAGES - 1, 0);
  if (uiPhase === 'ended' || S.status === 'victory' || S.chapterIndex !== selectedChapter) {
    loadChapterIntoState(S, selectedChapter, { keepScore: false });
  }
  S.status = 'playing';
  if (isFreshStart) {
    saveData.plays += 1;
    saveData.lastScore = S.score;
  }
  saveData.currentStage = selectedChapter + 1;
  saveData.currentStageLabel = getPageLabel(selectedChapter + 1);
  saveData.inProgress = true;
  saveData.lastPlayed = Date.now();
  persistSave();
  setUiPhase('playing');
  syncHud();
  showChapterBanner(`Page ${S.chapter.roman} — ${S.chapter.title}`);
  renderer.render(S, null);
}

// ==========================================================================
// Event Handling from Engine
// ==========================================================================
function handleEngineEvents(events) {
  for (const ev of events) {
    if (ev.type === 'jump') {
      audio.playJump();
    } else if (ev.type === 'land') {
      audio.playLand();
    } else if (ev.type === 'step') {
      audio.playStep();
    } else if (ev.type === 'word_pickup') {
      audio.playWordPickup();
      showChapterBanner(`New Magic Word Unlocked: ${ev.wordId}`);
    } else if (ev.type === 'word_cast') {
      audio.playCastWord(ev.wordId);
    } else if (ev.type === 'cast_miss') {
      audio.playCastMiss();
    } else if (ev.type === 'firefly') {
      audio.playFirefly(ev.count - 1);
      scheduleFireflyScoreFlush(ev.count >= ev.total);
    } else if (ev.type === 'page_turn') {
      audio.playPageTurn();
      const nextStage = Math.min(TOTAL_PAGES, (ev.toChapter ?? (S.chapterIndex + 1)) + 1);
      recordProgressToSave({
        stageUnlocked: nextStage,
        currentStage: nextStage,
        syncClearedPages: true,
        inProgress: true,
        force: true,
      });
    } else if (ev.type === 'chapter_changed') {
      selectedChapter = S.chapterIndex;
      recordProgressToSave({
        stageUnlocked: S.chapterIndex + 1,
        currentStage: S.chapterIndex + 1,
        syncClearedPages: true,
        inProgress: true,
        force: true,
      });
      syncHud();
      showChapterBanner(`Page ${S.chapter.roman} — ${S.chapter.title}`);
    } else if (ev.type === 'victory') {
      audio.playVictory();
      recordProgressToSave({
        currentStage: S.chapterIndex + 1,
        syncClearedPages: true,
        campaignCleared: true,
        inProgress: false,
        force: true,
      });
      setUiPhase('ended');
    }
  }
}

// ==========================================================================
// Multi-Touch Virtual Controls (Auto on touch OR <= 960px, updates on resize)
// ==========================================================================
let touchManualOverride = null; // null = auto, true/false = user toggled

function detectTouchOrCompact() {
  if (window.GamesParkLandscape && window.GamesParkLandscape.isTouchDevice()) return true;
  const hasTouch =
    'ontouchstart' in window ||
    (navigator.maxTouchPoints && navigator.maxTouchPoints > 0) ||
    (window.matchMedia && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches));
  return Boolean(hasTouch || window.innerWidth <= 960);
}

function setTouchVisible(visible, isManual = false) {
  if (!touchControls) return;
  touchControls.classList.toggle('is-visible', Boolean(visible));
  if (isManual) touchControls.classList.toggle('is-forced-off', !visible);
  if (btnTouchToggle) {
    btnTouchToggle.setAttribute('aria-pressed', visible ? 'true' : 'false');
  }
}

function updateAutoTouchVisibility() {
  if (touchManualOverride !== null) {
    setTouchVisible(touchManualOverride);
  } else {
    setTouchVisible(detectTouchOrCompact());
  }
}

// Multi-touch pointer bindings with setPointerCapture (no dropped releases!)
const padButtons = document.querySelectorAll('.pad-btn[data-touch]');
const padActivePointers = new Map();

function syncTouchFlags() {
  touches.left = false;
  touches.right = false;
  touches.jump = false;
  touches.down = false;
  for (const act of padActivePointers.values()) {
    if (act === 'left') touches.left = true;
    if (act === 'right') touches.right = true;
    if (act === 'jump') touches.jump = true;
    if (act === 'down') touches.down = true;
  }
}

padButtons.forEach((btn) => {
  const act = btn.dataset.touch;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      btn.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    try {
      audio.unlock();
    } catch {
      // ignore
    }
    haptic(act === 'cast' ? 14 : 10);
    btn.classList.add('is-active');
    if (act === 'cast') {
      if (uiPhase === 'playing') {
        const res = smartCast(S);
        handleEngineEvents(res.events);
        syncHud();
      }
      return;
    }
    padActivePointers.set(e.pointerId, act);
    if (act === 'jump') queuedJumpPress = true;
    if (act === 'down') queuedDownPress = true;
    syncTouchFlags();
  });

  const release = (e) => {
    if (padActivePointers.has(e.pointerId)) {
      padActivePointers.delete(e.pointerId);
      syncTouchFlags();
    }
    btn.classList.remove('is-active');
  };

  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('lostpointercapture', release);
});

// ==========================================================================
// Direct Canvas Mouse & Single-Finger Touch Tap/Drag for Magic Words
// ==========================================================================
function getCanvasPoint(e) {
  const gp = window.GamesParkLandscape;
  if (gp && typeof gp.mapPointer === 'function') {
    return gp.mapPointer(canvas, e.clientX, e.clientY);
  }
  const rect = canvas.getBoundingClientRect();
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top,
  };
}

canvas.addEventListener('pointerdown', (e) => {
  if (uiPhase !== 'playing' || S.pageTransition.active) return;
  if (dragState.active) return;
  try {
    audio.unlock();
  } catch {
    // ignore
  }

  const pt = getCanvasPoint(e);

  // 1. Check Canvas Word Ribbon slots first (start tap/drag for RISE/BREAK/BRIGHT/REPAIR)
  const slot = renderer.hitTestWordRibbon(pt.x, pt.y);
  if (slot) {
    if (!S.unlockedWords.includes(slot.wordId)) {
      audio.playCastMiss();
      showChapterBanner(`Discover "${slot.wordId}" on the page first!`);
      return;
    }
    e.preventDefault();
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    dragState.active = true;
    dragState.pointerId = e.pointerId;
    dragState.wordId = slot.wordId;
    dragState.isTouch = e.pointerType === 'touch';
    dragState.startX = pt.x;
    dragState.startY = pt.y;
    dragState.x = pt.x;
    dragState.y = pt.y;
    dragState.moved = false;
    dragState.hoverTarget = null;
    dragState.trail = [{ x: pt.x, y: pt.y }];
    S.selectedWordId = slot.wordId;
    canvas.classList.add('is-grabbing');
    audio.playQuillScratch();
    return;
  }

  const worldPt = renderer.screenToWorld(pt.x, pt.y);

  // 2. Check tapping a collectible floating Magic Word right on the page
  for (const wp of S.wordPickups) {
    if (!wp.collected && Math.hypot(worldPt.x - wp.x, worldPt.y - wp.y) < 58) {
      e.preventDefault();
      handleEngineEvents(unlockWordPickup(S, wp));
      syncHud();
      return;
    }
  }

  // 3. Direct tap on an interactive world object (casts its required word if unlocked!)
  const tappedTarget = findTargetAtPoint(S, worldPt.x, worldPt.y, null, 72);
  if (tappedTarget) {
    e.preventDefault();
    const res = castMagicWord(S, tappedTarget.requiredWord, tappedTarget, worldPt);
    handleEngineEvents(res.events);
    syncHud();
  }
});

canvas.addEventListener('pointermove', (e) => {
  const pt = getCanvasPoint(e);
  if (dragState.active && e.pointerId === dragState.pointerId) {
    e.preventDefault();
    dragState.x = pt.x;
    dragState.y = pt.y;
    if (Math.hypot(pt.x - dragState.startX, pt.y - dragState.startY) > 14) {
      dragState.moved = true;
    }
    dragState.trail.push({ x: pt.x, y: pt.y });
    if (dragState.trail.length > 22) dragState.trail.shift();

    const yOff = dragState.isTouch ? -34 : -8;
    const worldPt = renderer.screenToWorld(pt.x, pt.y + yOff);
    dragState.hoverTarget = findTargetAtPoint(S, worldPt.x, worldPt.y, dragState.wordId, 96);
    return;
  }

  // Hover pointer cursor feedback on desktop
  if (uiPhase === 'playing' && e.pointerType !== 'touch') {
    const slot = renderer.hitTestWordRibbon(pt.x, pt.y);
    const overUnlockedSlot = Boolean(slot && S.unlockedWords.includes(slot.wordId));
    const worldPt = renderer.screenToWorld(pt.x, pt.y);
    const overTarget = Boolean(findTargetAtPoint(S, worldPt.x, worldPt.y, null, 60));
    canvas.classList.toggle('is-pointer', overUnlockedSlot || overTarget);
  }
});

function finishWordDrag(e) {
  if (!dragState.active || e.pointerId !== dragState.pointerId) return;
  const pt = getCanvasPoint(e);
  const yOff = dragState.isTouch ? -34 : -8;
  const worldPt = renderer.screenToWorld(pt.x, pt.y + yOff);
  const wordId = dragState.wordId;
  const target = dragState.hoverTarget || findTargetAtPoint(S, worldPt.x, worldPt.y, wordId, 102);

  if (target) {
    const res = castMagicWord(S, wordId, target, worldPt);
    handleEngineEvents(res.events);
    syncHud();
  } else if (!dragState.moved) {
    // Single tap/click on a glowing Magic Word in the tray casts it on the nearest matching target!
    const res = castMagicWord(S, wordId, null);
    handleEngineEvents(res.events);
    syncHud();
  } else {
    audio.playCastMiss();
  }
  resetDrag();
}

canvas.addEventListener('pointerup', finishWordDrag);
canvas.addEventListener('pointercancel', () => resetDrag());
canvas.addEventListener('lostpointercapture', () => resetDrag());

// ==========================================================================
// Desktop Keyboard Controls
// ==========================================================================
window.addEventListener('keydown', (e) => {
  const code = e.code;

  if (code === 'Escape') {
    if (uiPhase === 'playing') {
      e.preventDefault();
      setUiPhase('paused');
    } else if (uiPhase === 'paused') {
      e.preventDefault();
      setUiPhase('playing');
    }
    return;
  }

  if (code === 'KeyM') {
    e.preventDefault();
    const muted = audio.toggleMute();
    updateMuteButton(muted);
    return;
  }

  if (code === 'KeyR' && uiPhase !== 'ready') {
    e.preventDefault();
    loadChapterIntoState(S, S.chapterIndex, { keepScore: false });
    S.status = 'playing';
    setUiPhase('playing');
    syncHud();
    showChapterBanner(`Restarted Page ${S.chapter.roman}`);
    return;
  }

  if (uiPhase !== 'playing') {
    if ((code === 'Enter' || code === 'Space') && uiPhase === 'ready') {
      e.preventDefault();
      startGame(selectedChapter);
    }
    return;
  }

  if (code === 'ArrowLeft' || code === 'KeyA') {
    e.preventDefault();
    keys.left = true;
  } else if (code === 'ArrowRight' || code === 'KeyD') {
    e.preventDefault();
    keys.right = true;
  } else if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
    e.preventDefault();
    if (!keys.jump) queuedJumpPress = true;
    keys.jump = true;
  } else if (code === 'ArrowDown' || code === 'KeyS') {
    e.preventDefault();
    if (!keys.down) queuedDownPress = true;
    keys.down = true;
  } else if (code === 'Digit1' || code === 'Numpad1') {
    e.preventDefault();
    handleEngineEvents(castMagicWord(S, 'RISE').events);
    syncHud();
  } else if (code === 'Digit2' || code === 'Numpad2') {
    e.preventDefault();
    handleEngineEvents(castMagicWord(S, 'BREAK').events);
    syncHud();
  } else if (code === 'Digit3' || code === 'Numpad3') {
    e.preventDefault();
    handleEngineEvents(castMagicWord(S, 'BRIGHT').events);
    syncHud();
  } else if (code === 'Digit4' || code === 'Numpad4') {
    e.preventDefault();
    handleEngineEvents(castMagicWord(S, 'REPAIR').events);
    syncHud();
  } else if (code === 'KeyE' || code === 'KeyJ') {
    e.preventDefault();
    handleEngineEvents(smartCast(S).events);
    syncHud();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') keys.left = false;
  if (code === 'ArrowRight' || code === 'KeyD') keys.right = false;
  if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') keys.jump = false;
  if (code === 'ArrowDown' || code === 'KeyS') keys.down = false;
});

window.addEventListener('blur', () => {
  keys.left = false;
  keys.right = false;
  keys.jump = false;
  keys.down = false;
  queuedDownPress = false;
  padActivePointers.clear();
  syncTouchFlags();
  padButtons.forEach((b) => b.classList.remove('is-active'));
  resetDrag();
});

window.addEventListener('pointerdown', () => { try { audio.unlock(); } catch {} }, { once: true, passive: true });
window.addEventListener('touchstart', () => { try { audio.unlock(); } catch {} }, { once: true, passive: true });

// ==========================================================================
// UI Buttons
// ==========================================================================
function updateMuteButton(muted) {
  if (btnMute) btnMute.setAttribute('aria-pressed', muted ? 'true' : 'false');
  if (iconSndOn) iconSndOn.hidden = muted;
  if (iconSndOff) iconSndOff.hidden = !muted;
}

if (btnStart) {
  btnStart.addEventListener('click', () => startGame(selectedChapter));
}

if (btnChapters) {
  btnChapters.addEventListener('click', () => {
    selectedChapter = S.chapterIndex;
    if (uiPhase === 'playing' || uiPhase === 'paused') {
      recordProgressToSave({ currentStage: S.chapterIndex + 1, inProgress: true, force: true });
    }
    setUiPhase('ready');
  });
}

if (btnTouchToggle) {
  btnTouchToggle.addEventListener('click', () => {
    const currentlyVisible = touchControls.classList.contains('is-visible');
    touchManualOverride = !currentlyVisible;
    setTouchVisible(touchManualOverride, true);
  });
}

if (btnRestart) {
  btnRestart.addEventListener('click', () => {
    haptic(12);
    loadChapterIntoState(S, S.chapterIndex, { keepScore: false });
    S.status = 'playing';
    setUiPhase('playing');
    syncHud();
    showChapterBanner(`Restarted Page ${S.chapter.roman}`);
  });
}

if (btnMute) {
  btnMute.addEventListener('click', () => {
    const muted = audio.toggleMute();
    updateMuteButton(muted);
  });
}

if (btnPause) {
  btnPause.addEventListener('click', () => {
    if (uiPhase === 'playing') setUiPhase('paused');
  });
}

if (btnResume) {
  btnResume.addEventListener('click', () => setUiPhase('playing'));
}

if (btnPauseRetry) {
  btnPauseRetry.addEventListener('click', () => {
    loadChapterIntoState(S, S.chapterIndex, { keepScore: false });
    S.status = 'playing';
    setUiPhase('playing');
    syncHud();
  });
}

if (btnPauseChapters) {
  btnPauseChapters.addEventListener('click', () => {
    selectedChapter = S.chapterIndex;
    recordProgressToSave({ currentStage: S.chapterIndex + 1, inProgress: true, force: true });
    setUiPhase('ready');
  });
}

if (btnEndRestart) {
  btnEndRestart.addEventListener('click', () => {
    selectedChapter = 0;
    loadChapterIntoState(S, 0, { keepScore: false });
    startGame(0);
  });
}

if (btnEndChapters) {
  btnEndChapters.addEventListener('click', () => setUiPhase('ready'));
}

const devWatermark = document.querySelector('.dev-watermark');
if (devWatermark) {
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evtName) => {
    devWatermark.addEventListener(evtName, (e) => {
      e.stopPropagation();
    });
  });
}

// ==========================================================================
// Resize & DPR Handling
// ==========================================================================
function handleResize() {
  renderer.resize();
  updateAutoTouchVisibility();
  renderer.render(S, dragState.active ? dragState : null);
}

window.addEventListener('resize', handleResize);
window.addEventListener('orientationchange', () => setTimeout(handleResize, 80));
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(handleResize);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    keys.left = keys.right = keys.jump = keys.down = false;
    queuedDownPress = false;
    padActivePointers.clear();
    syncTouchFlags();
    padButtons.forEach((b) => b.classList.remove('is-active'));
    resetDrag();
    if (uiPhase === 'playing') {
      setUiPhase('paused');
    }
  }
});

storage.attachLifecycleFlush(getLifecycleSnapshot);

// ==========================================================================
// window.__GA__ (v1) Contract
// ==========================================================================
function buildPublicState() {
  const collected = S.fireflies.filter((f) => f.collected).length;
  const solvedCount = S.objects.filter((o) => o.solved).length;
  return {
    version: 1,
    status: getGaStatus(),
    phase: uiPhase,
    pageIndex: S.chapterIndex,
    stage: S.chapterIndex + 1,
    currentStage: saveData.currentStage,
    pageTitle: S.chapter.title,
    score: S.score,
    bestScore: Math.max(saveData.bestScore, S.score),
    plays: saveData.plays,
    clearedCount: saveData.clearedCount,
    fireflies: collected,
    firefliesTotal: S.fireflies.length,
    totalFireflies: S.totalFirefliesCollected,
    unlockedWords: [...S.unlockedWords],
    allWords: MAGIC_WORDS.map((w) => w.id),
    solvedObjects: solvedCount,
    totalObjects: S.objects.length,
    portalUnlocked: S.portal.unlocked,
    cleared: saveData.cleared || S.status === 'victory',
    progress: computeCampaignProgress(S),
    player: {
      x: Math.round(S.player.x),
      y: Math.round(S.player.y),
      vx: Math.round(S.player.vx),
      vy: Math.round(S.player.vy),
      onGround: S.player.onGround,
    },
  };
}

function getGaStatus() {
  if (uiPhase === 'ready') return 'ready';
  if (uiPhase === 'paused') return 'paused';
  if (uiPhase === 'ended' || S.status === 'victory') return 'victory';
  return 'playing';
}

window.__GA__ = {
  version: 1,
  getState: buildPublicState,
  state: buildPublicState,
  start(chapterIndex) {
    try {
      const idx = typeof chapterIndex === 'number' ? chapterIndex : selectedChapter;
      startGame(idx);
    } catch {
      S.status = 'playing';
      uiPhase = 'playing';
      if (overlayReady) overlayReady.hidden = true;
    }
    return buildPublicState();
  },
  reset(opts) {
    const idx = typeof opts === 'object' && opts !== null && typeof opts.stage === 'number'
      ? Math.max(0, Math.min(CHAPTERS.length - 1, opts.stage - 1))
      : 0;
    selectedChapter = idx;
    S = createGameState({ chapterIndex: idx });
    S.status = 'playing';
    setUiPhase('playing');
    syncHud();
    renderer.render(S, null);
    return buildPublicState();
  },
  status: getGaStatus,
  step(action) {
    const id = typeof action === 'string' ? action : action?.id || 'wait';
    if (uiPhase === 'ready') startGame(selectedChapter);
    if (uiPhase === 'paused') setUiPhase('playing');

    if (id === 'cast' || id === 'smart-cast') {
      handleEngineEvents(smartCast(S).events);
    } else if (id === 'cast-rise' || id === 'RISE') {
      handleEngineEvents(castMagicWord(S, 'RISE').events);
    } else if (id === 'cast-break' || id === 'BREAK') {
      handleEngineEvents(castMagicWord(S, 'BREAK').events);
    } else if (id === 'cast-bright' || id === 'BRIGHT') {
      handleEngineEvents(castMagicWord(S, 'BRIGHT').events);
    } else if (id === 'cast-repair' || id === 'REPAIR') {
      handleEngineEvents(castMagicWord(S, 'REPAIR').events);
    }

    const inp = {
      left: id === 'run-left' || id === 'move-left' || id === 'left',
      right: id === 'run-right' || id === 'move-right' || id === 'right' || id === 'jump-right',
      jump: id === 'jump' || id === 'jump-right',
      jumpPressed: id === 'jump' || id === 'jump-right',
    };

    for (let i = 0; i < 15; i++) {
      const evs = stepSimulation(S, { ...inp, jumpPressed: i === 0 && inp.jumpPressed }, FIXED_DT);
      if (evs.length) handleEngineEvents(evs);
    }
    syncHud();
    renderer.render(S, null);
    return true;
  },
  progress: () => computeCampaignProgress(S),
};

// ==========================================================================
// Main Fixed-Timestep Animation Loop
// ==========================================================================
function readMergedInput() {
  const inp = {
    left: keys.left || touches.left,
    right: keys.right || touches.right,
    jump: keys.jump || touches.jump,
    jumpPressed: queuedJumpPress,
    down: keys.down || touches.down,
    downPressed: queuedDownPress,
  };
  queuedJumpPress = false;
  queuedDownPress = false;
  return inp;
}

function loop(now) {
  if (!lastNow) lastNow = now;
  const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;

  let dragWorldPos = null;
  if (dragState.active) {
    const yOff = dragState.isTouch ? -34 : -8;
    dragWorldPos = renderer.screenToWorld(dragState.x, dragState.y + yOff);
  }

  if (uiPhase === 'playing') {
    accumulator += dt;
    while (accumulator >= FIXED_DT) {
      const inp = readMergedInput();
      const evs = stepSimulation(S, inp, FIXED_DT, dragWorldPos);
      if (evs.length) handleEngineEvents(evs);
      accumulator -= FIXED_DT;
    }
    syncHud();
  } else if (uiPhase === 'ready' || uiPhase === 'ended') {
    // Animate gentle clouds, fireflies, companion & watercolor sway on Title / Victory
    stepSimulation(S, { left: false, right: false, jump: false, jumpPressed: false }, dt, null);
  }

  renderer.render(S, dragState.active ? dragState : null);
  requestAnimationFrame(loop);
}

// ==========================================================================
// Boot: Immediate Lush Canvas Render + Ready State
// ==========================================================================
renderer.resize();
updateAutoTouchVisibility();
buildChapterGrid();
syncHud();
setUiPhase('ready');
renderer.render(S, null);
void storage.hydrate((recovered) => {
  saveData = recovered;
  if (uiPhase === 'ready') {
    selectedChapter = clampInt(saveData.currentStage - 1, 0, TOTAL_PAGES - 1, 0);
    loadChapterIntoState(S, selectedChapter, { keepScore: false });
    S.status = 'ready';
    buildChapterGrid();
    syncHud();
    renderer.render(S, null);
  }
});
window.__GA_READY__ = true;
requestAnimationFrame(loop);
