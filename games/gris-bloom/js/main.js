// GRIS: Watercolor Bloom — Main Loop, Input (Keyboard + Multi-Touch),
// Multi-Layer Persistence (gamespark_gris_bloom_save_v1), HUD Sync & window.__GA__ (v1).

import {
  FIXED_DT,
  BLOOM_SPECTRUM,
  CHAPTER_DEFS,
  TOTAL_CAMPAIGN_ORBS,
  createGameState,
  loadChapterIntoState,
  stepAmbientWorld,
  stepSimulation,
  triggerBloomWave,
  computeCampaignProgress,
} from './engine.js';
import { GrisRenderer } from './renderer.js';
import { GrisAudio } from './audio.js';
import { createGameStorage } from './storage.js';

window.__GA_READY__ = false;

const GAME_ID = 'gris-bloom';
const SAVE_KEY = 'gamespark_gris_bloom_save_v1';
const TOTAL_CHAPTERS = CHAPTER_DEFS.length;
const params = new URLSearchParams(window.location.search);
const initialSeed = Number(params.get('seed')) || 2026;

// DOM Elements
const worldEl = document.getElementById('world');
const canvas = document.getElementById('game-canvas');
const hudScoreVal = document.getElementById('hud-score-val');
const hudOrbsVal = document.getElementById('hud-orbs-val');
const hudChapterCode = document.getElementById('hud-chapter-code');
const hudChapterName = document.getElementById('hud-chapter-name');
const spectrumDots = Array.from(document.querySelectorAll('#hud-spectrum .spec-dot'));
const stageBanner = document.getElementById('stage-banner');
const windAlert = document.getElementById('wind-alert');
const windAlertText = document.getElementById('wind-alert-text');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');

const chapterGrid = document.getElementById('chapter-select-grid');
const readyBest = document.getElementById('ready-best');
const readyCurrent = document.getElementById('ready-current');
const readyCleared = document.getElementById('ready-cleared');
const readyPlays = document.getElementById('ready-plays');
const pauseChapterLabel = document.getElementById('pause-chapter-label');

const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endOrbs = document.getElementById('end-orbs');

const btnHub = document.getElementById('btn-hub');
const btnStart = document.getElementById('btn-start');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnMute = document.getElementById('btn-mute');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestartChapter = document.getElementById('btn-pause-restart-chapter');
const btnPauseTitle = document.getElementById('btn-pause-title');
const btnEndReplay = document.getElementById('btn-end-replay');
const btnEndTitle = document.getElementById('btn-end-title');
const touchControls = document.getElementById('touch-controls');

const renderer = new GrisRenderer(canvas);
const audio = new GrisAudio();

// ==================== Save Persistence ====================
function clampInt(val, lo, hi, fallback = lo) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const f = Math.floor(n);
  return f < lo ? lo : f > hi ? hi : f;
}

function getChapterLabel(stageNum) {
  const ch = CHAPTER_DEFS[clampInt(stageNum, 1, TOTAL_CHAPTERS, 1) - 1];
  return `Chapter ${ch.roman} · ${ch.name}`;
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

function recordProgressToSave({
  stageUnlocked = null,
  currentStage = null,
  chapterClearedIdx = null,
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
  if (uiPhase === 'playing' || uiPhase === 'paused' || uiPhase === 'victory' || force) {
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
  if (campaignCleared || S.status === 'victory') {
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
  }
}

function getLifecycleSnapshot() {
  if (uiPhase === 'playing' || uiPhase === 'paused') {
    const liveScore = Math.max(0, Math.floor(Number(S.score) || 0));
    if (liveScore > saveData.bestScore) saveData.bestScore = liveScore;
    saveData.lastScore = liveScore;
    const chStage = S.chapter ? S.chapter.stage : (S.chapterIndex + 1);
    saveData.currentStage = clampInt(chStage, 1, TOTAL_CHAPTERS, 1);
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

// ==================== Game State & Loop Vars ====================
let selectedChapter = clampInt(saveData.currentStage - 1, 0, TOTAL_CHAPTERS - 1, 0);
let S = createGameState({ seed: initialSeed, chapterIndex: selectedChapter });
let uiPhase = 'ready'; // 'ready' | 'playing' | 'paused' | 'victory'
let accumulator = 0;
let lastNow = 0;
let bannerTimeout = null;

// Live merged input state
const keys = { left: false, right: false, jump: false, heavy: false, chime: false };
const touches = { left: false, right: false, jump: false, heavy: false, chime: false };
const activePointers = new Map();
let touchManualOverride = null; // null = auto, boolean = explicit user toggle

// ==================== Chapter Selector & UI ====================
function buildChapterGrid() {
  chapterGrid.replaceChildren();
  CHAPTER_DEFS.forEach((ch, idx) => {
    const reached = ch.stage <= saveData.stage || saveData.cleared;
    const chCleared = saveData.cleared || ch.stage <= saveData.clearedCount;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `chapter-card${idx === selectedChapter ? ' is-selected' : ''}`;
    btn.style.setProperty('--ch-wash', ch.washGradient);
    btn.innerHTML = `
      <span class="chapter-card-top">
        <span>CHAPTER ${ch.roman}</span>
        <span>${chCleared ? '✦' : (reached ? '◦' : '')}</span>
      </span>
      <span class="chapter-card-title">${ch.name}</span>
      <span class="chapter-card-palette">${ch.paletteLabel}</span>
    `;
    btn.addEventListener('click', () => {
      selectedChapter = idx;
      loadChapterIntoState(S, selectedChapter, { resetScore: true });
      S.titleShowcase = true;
      S.status = 'ready';
      buildChapterGrid();
      syncHud();
      renderer.render(S);
    });
    chapterGrid.appendChild(btn);
  });

  const curDef = CHAPTER_DEFS[clampInt(saveData.currentStage - 1, 0, TOTAL_CHAPTERS - 1, 0)];
  const selDef = CHAPTER_DEFS[clampInt(selectedChapter, 0, TOTAL_CHAPTERS - 1, 0)];
  const hasHistory = saveData.plays > 0 || saveData.bestScore > 0 || saveData.currentStage > 1 || saveData.clearedCount > 0 || saveData.cleared;

  readyBest.textContent = saveData.bestScore.toLocaleString();
  if (readyCurrent) {
    readyCurrent.textContent = `Chapter ${curDef.roman}`;
    readyCurrent.title = saveData.currentStageLabel;
  }
  readyCleared.textContent = `${saveData.clearedCount} / ${TOTAL_CHAPTERS}${saveData.cleared ? ' ✦' : ''}`;
  if (readyPlays) readyPlays.textContent = saveData.plays.toLocaleString();

  if (hasHistory && selectedChapter === saveData.currentStage - 1) {
    btnStart.textContent = `Continue Chapter ${selDef.roman}`;
  } else if (hasHistory || selectedChapter > 0) {
    btnStart.textContent = `Begin Chapter ${selDef.roman}`;
  } else {
    btnStart.textContent = 'Begin Watercolor Journey';
  }
}

function showBanner(text) {
  if (bannerTimeout) clearTimeout(bannerTimeout);
  stageBanner.textContent = text;
  stageBanner.hidden = false;
  stageBanner.style.animation = 'none';
  void stageBanner.offsetWidth;
  stageBanner.style.animation = '';
  bannerTimeout = setTimeout(() => {
    stageBanner.hidden = true;
  }, 2600);
}

function clearLiveInputs() {
  for (const k of Object.keys(keys)) keys[k] = false;
  for (const k of Object.keys(touches)) touches[k] = false;
  for (const entry of activePointers.values()) {
    entry.btn.classList.remove('is-active');
    entry.btn.classList.remove('pressed');
  }
  activePointers.clear();
}

function setUiPhase(next) {
  const prev = uiPhase;
  uiPhase = next;
  document.documentElement.dataset.gaState = next;
  overlayReady.hidden = next !== 'ready';
  overlayPause.hidden = next !== 'paused';
  overlayEnd.hidden = next !== 'victory';
  btnPause.hidden = next !== 'playing';

  if (next === 'ready') {
    S.status = 'ready';
    S.titleShowcase = true;
    windAlert.hidden = true;
    audio.silenceWind();
    clearLiveInputs();
    buildChapterGrid();
  } else if (next === 'paused') {
    S.status = 'paused';
    pauseChapterLabel.textContent = `Chapter ${S.chapter.roman} · ${S.chapter.name}`;
    windAlert.hidden = true;
    audio.silenceWind();
    clearLiveInputs();
    if (prev === 'playing') {
      recordProgressToSave({
        currentStage: S.chapter ? S.chapter.stage : (S.chapterIndex + 1),
        inProgress: true,
        force: true,
      });
    }
  } else if (next === 'playing') {
    S.titleShowcase = false;
    if (S.status !== 'transition') S.status = 'playing';
    audio.unlock();
  } else if (next === 'victory') {
    S.status = 'victory';
    windAlert.hidden = true;
    audio.silenceWind();
    clearLiveInputs();
    recordProgressToSave({
      chapterClearedIdx: TOTAL_CHAPTERS - 1,
      currentStage: TOTAL_CHAPTERS,
      campaignCleared: true,
      inProgress: false,
      force: true,
    });
    endScore.textContent = S.score.toLocaleString();
    endBest.textContent = saveData.bestScore.toLocaleString();
    endOrbs.textContent = `${S.totalOrbsCollected} / ${TOTAL_CAMPAIGN_ORBS}`;
  }
  syncHud();
}

function syncHud() {
  if (!S || !S.chapter) return;
  const ch = S.chapter;
  const chOrbs = ch.orbs.filter((o) => o.collected).length;

  hudScoreVal.textContent = S.score.toLocaleString();
  hudOrbsVal.textContent = `${chOrbs} / ${ch.orbs.length}`;
  hudChapterCode.textContent = ch.roman;
  hudChapterName.textContent = ch.name.toUpperCase();

  const litLevel = S.titleShowcase && uiPhase === 'ready'
    ? 4
    : Math.max(S.unlockedBloom, S.visualBloomTo);
  spectrumDots.forEach((dot, idx) => {
    dot.classList.toggle('is-lit', idx <= litLevel);
  });

  // Windstorm telegraph / active badge
  if (uiPhase === 'playing' && ch.hasWindstorms && (S.wind.phase === 'warn' || S.wind.phase === 'active')) {
    const touchOn = touchControls.classList.contains('is-visible');
    const heavyCue = touchOn ? 'HOLD HEAVY ◆' : 'HOLD HEAVY (S / ↓)';
    windAlert.hidden = false;
    windAlertText.textContent = S.wind.phase === 'warn'
      ? `INK WINDSTORM APPROACHING · ${heavyCue}`
      : (S.player.isHeavy ? 'ANCHORED AS HEAVY STONE BLOCK ◆' : `WINDSTORM ACTIVE · ${heavyCue}`);
  } else {
    windAlert.hidden = true;
  }
}

function handleEvents(events) {
  for (const ev of events) {
    switch (ev.type) {
      case 'jump':
        audio.playJump();
        break;
      case 'double_jump':
        audio.playDoubleJump();
        break;
      case 'glide_start':
        audio.playGlideFlutter();
        break;
      case 'heavy_morph':
        audio.playHeavyMorph();
        break;
      case 'stone_thud':
        audio.playStoneThud(ev.intensity);
        break;
      case 'floor_smash':
        audio.playFloorSmash();
        recordProgressToSave({ currentStage: S.chapter.stage, inProgress: true });
        break;
      case 'chime':
        audio.playChime();
        break;
      case 'return_light':
        audio.playReturnLight();
        break;
      case 'orb_collected':
        audio.playOrb(ev.totalOrbs);
        recordProgressToSave({ currentStage: S.chapter.stage, inProgress: true });
        break;
      case 'constellation_lit':
        audio.playConstellation();
        showBanner('Constellation Bridge Awakened ✦');
        break;
      case 'wind_anchored':
        audio.playChime();
        recordProgressToSave({ currentStage: S.chapter.stage, inProgress: true });
        break;
      case 'color_bloom': {
        audio.playBloom(ev.bloomStage);
        const nextStage = Math.min(TOTAL_CHAPTERS, ev.chapterIndex + 2);
        recordProgressToSave({
          chapterClearedIdx: ev.chapterIndex,
          stageUnlocked: nextStage,
          currentStage: ev.isFinale ? TOTAL_CHAPTERS : nextStage,
          campaignCleared: Boolean(ev.isFinale),
          inProgress: !ev.isFinale,
          force: true,
        });
        showBanner(`${ev.bloomName} Restored`);
        break;
      }
      case 'chapter_start':
        selectedChapter = ev.chapterIndex;
        recordProgressToSave({
          stageUnlocked: ev.chapter.stage,
          currentStage: ev.chapter.stage,
          inProgress: true,
          force: true,
        });
        showBanner(`Chapter ${ev.chapter.roman} · ${ev.chapter.name}`);
        break;
      case 'victory':
        audio.playBloom(4);
        setUiPhase('victory');
        break;
      default:
        break;
    }
  }
}

function startRun(opts = {}) {
  try {
    const startIdx = typeof opts.chapterIndex === 'number'
      ? Math.max(0, Math.min(CHAPTER_DEFS.length - 1, opts.chapterIndex))
      : typeof opts.stage === 'number'
        ? Math.max(0, Math.min(CHAPTER_DEFS.length - 1, opts.stage - 1))
        : selectedChapter;

    const isFreshStart = uiPhase === 'ready' || uiPhase === 'victory' || Boolean(opts.forceReload);
    selectedChapter = startIdx;
    if (isFreshStart) {
      loadChapterIntoState(S, selectedChapter, { resetScore: true });
    }
    S.titleShowcase = false;
    S.status = 'playing';
    if (isFreshStart) {
      saveData.plays += 1;
      saveData.lastScore = S.score;
    }
    saveData.currentStage = selectedChapter + 1;
    saveData.currentStageLabel = getChapterLabel(selectedChapter + 1);
    saveData.inProgress = true;
    saveData.lastPlayed = Date.now();
    persistSave();
    setUiPhase('playing');
    triggerBloomWave(S, S.player.x + 12, S.player.y + 22, S.chapter.startBloom, 520, false);
    showBanner(`Chapter ${S.chapter.roman} · ${S.chapter.name}`);
    renderer.render(S);
  } catch {
    // Guarantee start() never throws even in restricted/headless environments
    S.titleShowcase = false;
    S.status = 'playing';
    uiPhase = 'playing';
    overlayReady.hidden = true;
    overlayPause.hidden = true;
    overlayEnd.hidden = true;
    btnPause.hidden = false;
  }
  return getPublicState();
}

function resetRun(opts = {}) {
  const seed = typeof opts === 'number'
    ? opts
    : (opts && typeof opts.seed === 'number' ? opts.seed : initialSeed);
  const chIdx = opts && typeof opts.chapterIndex === 'number'
    ? opts.chapterIndex
    : (opts && typeof opts.stage === 'number' ? opts.stage - 1 : 0);

  selectedChapter = Math.max(0, Math.min(CHAPTER_DEFS.length - 1, chIdx));
  S = createGameState({ seed, chapterIndex: selectedChapter });
  if (opts && opts.ready === true) {
    setUiPhase('ready');
  } else {
    S.titleShowcase = false;
    S.status = 'playing';
    setUiPhase('playing');
    showBanner(`Chapter ${S.chapter.roman} · ${S.chapter.name}`);
  }
  renderer.render(S);
  return getPublicState();
}

// ==================== Multi-Touch & Responsive Controls ====================
function haptic(ms = 12) {
  try {
    if (window.AndroidHaptics) window.AndroidHaptics.vibrate(ms);
    else if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    // ignore unsupported haptics
  }
}

function isTouchCapable() {
  try {
    if (window.GamesParkLandscape && window.GamesParkLandscape.isTouchDevice()) return true;
    return (
      'ontouchstart' in window ||
      (navigator.maxTouchPoints || 0) > 0 ||
      (window.matchMedia && (window.matchMedia('(pointer: coarse)').matches || window.matchMedia('(hover: none)').matches))
    );
  } catch {
    return false;
  }
}

function applyTouchVisibility() {
  const autoShow = isTouchCapable() || window.innerWidth <= 960;
  const visible = touchManualOverride !== null ? touchManualOverride : autoShow;
  touchControls.classList.toggle('is-visible', visible);
  if (touchManualOverride !== null) {
    document.body.dataset.touchOverride = visible ? 'on' : 'off';
  } else {
    delete document.body.dataset.touchOverride;
  }
  btnTouchToggle.setAttribute('aria-pressed', String(visible));
}

function syncTouchesFromPointers() {
  touches.left = false;
  touches.right = false;
  touches.jump = false;
  touches.heavy = false;
  touches.chime = false;
  for (const { action } of activePointers.values()) {
    if (action in touches) touches[action] = true;
  }
}

function bindTouchControls() {
  const buttons = touchControls.querySelectorAll('[data-touch]');
  buttons.forEach((btn) => {
    const action = btn.dataset.touch === 'down' ? 'heavy' : btn.dataset.touch;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      audio.unlock();
      haptic(12);
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }
      activePointers.set(e.pointerId, { action, btn });
      btn.classList.add('is-active', 'pressed');
      syncTouchesFromPointers();
    });

    const release = (e) => {
      const entry = activePointers.get(e.pointerId);
      if (entry) {
        activePointers.delete(e.pointerId);
        let stillHeld = false;
        for (const other of activePointers.values()) {
          if (other.btn === entry.btn) { stillHeld = true; break; }
        }
        if (!stillHeld) {
          entry.btn.classList.remove('is-active', 'pressed');
        }
        syncTouchesFromPointers();
      }
    };

    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });
}

// Global iOS Safari first-gesture WebAudio unlock
const unlockAudioOnce = () => { audio.unlock(); };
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

// ==================== Keyboard & UI Bindings ====================
const KEY_MAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'jump',
  ArrowUp: 'jump',
  KeyW: 'jump',
  ArrowDown: 'heavy',
  KeyS: 'heavy',
  KeyJ: 'heavy',
  ShiftLeft: 'heavy',
  ShiftRight: 'heavy',
  KeyE: 'chime',
  KeyK: 'chime',
};

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (uiPhase === 'playing') {
      e.preventDefault();
      setUiPhase('paused');
    } else if (uiPhase === 'paused') {
      e.preventDefault();
      setUiPhase('playing');
    }
    return;
  }

  if (e.code === 'KeyM' && !e.repeat) {
    e.preventDefault();
    toggleMuteUi();
    return;
  }

  if (e.code === 'KeyR' && !e.repeat && (uiPhase === 'playing' || uiPhase === 'paused')) {
    e.preventDefault();
    loadChapterIntoState(S, S.chapterIndex, { resetScore: false });
    S.titleShowcase = false;
    S.status = 'playing';
    setUiPhase('playing');
    showBanner(`Chapter ${S.chapter.roman} · ${S.chapter.name}`);
    return;
  }

  if (e.code === 'Enter' && uiPhase === 'ready') {
    e.preventDefault();
    startRun();
    return;
  }

  const mapped = KEY_MAP[e.code];
  if (mapped) {
    if (uiPhase === 'playing') e.preventDefault();
    keys[mapped] = true;
  }
});

window.addEventListener('keyup', (e) => {
  const mapped = KEY_MAP[e.code];
  if (mapped) keys[mapped] = false;
});

window.addEventListener('blur', () => {
  clearLiveInputs();
  audio.silenceWind();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearLiveInputs();
    audio.silenceWind();
    if (uiPhase === 'playing') {
      setUiPhase('paused');
    }
  }
});

storage.attachLifecycleFlush(getLifecycleSnapshot);

function toggleMuteUi() {
  const muted = audio.toggleMute();
  btnMute.setAttribute('aria-pressed', String(muted));
  iconSndOn.hidden = muted;
  iconSndOff.hidden = !muted;
  if (muted) audio.silenceWind();
}

btnStart.addEventListener('click', () => startRun({ forceReload: true }));
if (btnRestart) {
  btnRestart.addEventListener('click', () => {
    audio.unlock();
    clearLiveInputs();
    if (uiPhase === 'ready') {
      startRun({ forceReload: true });
    } else {
      loadChapterIntoState(S, S.chapterIndex, { resetScore: false });
      S.titleShowcase = false;
      S.status = 'playing';
      setUiPhase('playing');
      showBanner(`Chapter ${S.chapter.roman} · ${S.chapter.name}`);
      renderer.render(S);
    }
  });
}
btnPause.addEventListener('click', () => {
  if (uiPhase === 'playing') setUiPhase('paused');
});
btnResume.addEventListener('click', () => {
  if (uiPhase === 'paused') setUiPhase('playing');
});
btnPauseRestartChapter.addEventListener('click', () => {
  loadChapterIntoState(S, S.chapterIndex, { resetScore: false });
  S.titleShowcase = false;
  S.status = 'playing';
  setUiPhase('playing');
  showBanner(`Chapter ${S.chapter.roman} · ${S.chapter.name}`);
});
btnPauseTitle.addEventListener('click', () => {
  selectedChapter = S.chapterIndex;
  recordProgressToSave({ currentStage: S.chapter ? S.chapter.stage : (S.chapterIndex + 1), inProgress: true, force: true });
  loadChapterIntoState(S, selectedChapter, { resetScore: true });
  setUiPhase('ready');
});
btnEndReplay.addEventListener('click', () => {
  selectedChapter = 0;
  resetRun({ chapterIndex: 0 });
});
btnEndTitle.addEventListener('click', () => {
  selectedChapter = 0;
  loadChapterIntoState(S, 0, { resetScore: true });
  setUiPhase('ready');
});
btnMute.addEventListener('click', () => {
  audio.unlock();
  toggleMuteUi();
});
btnTouchToggle.addEventListener('click', () => {
  const currentlyVisible = touchControls.classList.contains('is-visible');
  touchManualOverride = !currentlyVisible;
  applyTouchVisibility();
});

const devWatermark = document.querySelector('.dev-watermark');
if (devWatermark) {
  ['pointerdown', 'mousedown', 'touchstart'].forEach((evtName) => {
    devWatermark.addEventListener(evtName, (e) => {
      e.stopPropagation();
    });
  });
}

function readMergedInput() {
  return {
    left: keys.left || touches.left,
    right: keys.right || touches.right,
    jump: keys.jump || touches.jump,
    heavy: keys.heavy || touches.heavy,
    chime: keys.chime || touches.chime,
  };
}

// ==================== Resize Handling ====================
function resize() {
  const stageEl = worldEl || canvas;
  const size = window.GamesParkLandscape
    ? window.GamesParkLandscape.getStageSize(stageEl)
    : { width: stageEl.clientWidth || window.innerWidth, height: stageEl.clientHeight || window.innerHeight };
  renderer.resize(size.width || window.innerWidth, size.height || window.innerHeight);
  applyTouchVisibility();
  renderer.render(S);
}

window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 60));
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

// ==================== window.__GA__ Contract (v1) ====================
function getPublicState() {
  const ch = S.chapter;
  const chOrbs = ch ? ch.orbs.filter((o) => o.collected).length : 0;
  const bloomInfo = BLOOM_SPECTRUM[Math.max(0, Math.min(BLOOM_SPECTRUM.length - 1, S.unlockedBloom))];
  const statusVal = uiPhase === 'ready'
    ? 'ready'
    : uiPhase === 'paused'
      ? 'paused'
      : S.status === 'victory' || uiPhase === 'victory'
        ? 'victory'
        : 'playing';

  return {
    status: statusVal,
    phase: ch ? ch.id : 'silent-ruins',
    stage: ch ? ch.stage : 1,
    currentStage: saveData.currentStage,
    chapterIndex: S.chapterIndex,
    chapterName: ch ? ch.name : 'Silent Ruins',
    bloomStage: S.unlockedBloom,
    bloomName: bloomInfo.name,
    score: S.score,
    bestScore: Math.max(saveData.bestScore, S.score),
    plays: saveData.plays,
    clearedCount: saveData.clearedCount,
    orbsCollected: S.totalOrbsCollected,
    orbsTotal: TOTAL_CAMPAIGN_ORBS,
    chapterOrbs: chOrbs,
    chapterOrbsTotal: ch ? ch.orbs.length : 0,
    bridgeLit: ch ? ch.bridge.lit : false,
    windPhase: S.wind.phase,
    cleared: saveData.cleared || statusVal === 'victory',
    player: S.player ? {
      x: Math.round(S.player.x),
      y: Math.round(S.player.y),
      vx: Math.round(S.player.vx),
      vy: Math.round(S.player.vy),
      facing: S.player.facing,
      onGround: S.player.onGround,
      isHeavy: S.player.isHeavy,
      isGliding: S.player.isGliding,
      inUpdraft: S.player.inUpdraft,
    } : null,
  };
}

function mapStepAction(action) {
  if (action && typeof action === 'object' && !action.id) {
    return {
      input: {
        left: Boolean(action.left),
        right: Boolean(action.right),
        jump: Boolean(action.jump),
        heavy: Boolean(action.heavy),
        chime: Boolean(action.chime),
      },
      ticks: Math.max(1, Math.min(120, Number(action.ticks) || 12)),
    };
  }
  const id = typeof action === 'string' ? action : (action && action.id ? action.id : 'wait');
  switch (id) {
    case 'right':
    case 'run-right':
      return { input: { right: true }, ticks: 14 };
    case 'left':
    case 'run-left':
      return { input: { left: true }, ticks: 14 };
    case 'jump':
      return { input: { jump: true }, ticks: 12 };
    case 'jump-right':
    case 'glide-right':
      return { input: { right: true, jump: true }, ticks: 16 };
    case 'jump-left':
      return { input: { left: true, jump: true }, ticks: 16 };
    case 'heavy':
    case 'slam':
      return { input: { heavy: true }, ticks: 18 };
    case 'chime':
      return { input: { chime: true }, ticks: 8 };
    default:
      return { input: {}, ticks: 12 };
  }
}

window.__GA__ = {
  version: 1,
  getState: getPublicState,
  state: getPublicState,
  start: (opts) => startRun(opts),
  reset: (opts) => resetRun(opts),
  status: () => getPublicState().status,
  step(action) {
    if (uiPhase === 'ready' || uiPhase === 'paused') {
      startRun();
    }
    const { input, ticks } = mapStepAction(action);
    for (let i = 0; i < ticks; i++) {
      const evs = stepSimulation(S, input, FIXED_DT);
      if (evs.length) handleEvents(evs);
    }
    syncHud();
    renderer.render(S);
    return getPublicState();
  },
  progress: () => computeCampaignProgress(S),
};

// ==================== 60 Hz Fixed-Step Animation Loop ====================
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
    audio.updateWind(S.wind.strength);
    audio.tickAmbient(dt, S.unlockedBloom, true);
    syncHud();
  } else {
    // Keep live watercolor atmosphere gently breathing behind Ready / Pause / End overlays!
    stepAmbientWorld(S, dt);
  }

  renderer.render(S);
  requestAnimationFrame(loop);
}

// ==================== Boot ====================
bindTouchControls();
buildChapterGrid();
setUiPhase('ready');
resize();
void storage.hydrate((recovered) => {
  saveData = recovered;
  if (uiPhase === 'ready') {
    selectedChapter = clampInt(saveData.currentStage - 1, 0, TOTAL_CHAPTERS - 1, 0);
    loadChapterIntoState(S, selectedChapter, { resetScore: true });
    S.titleShowcase = true;
    S.status = 'ready';
    buildChapterGrid();
    syncHud();
    renderer.render(S);
  }
});
window.__GA_READY__ = true;
requestAnimationFrame(loop);
