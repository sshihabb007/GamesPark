import { STAGES, ENDLESS_STAGE } from '../config/stages.js';
import { t, toBengaliDigits } from '../config/i18n.js';
import { createGameStorage } from '../core/storage.js';

const SAVE_KEY = 'dhaka999_n3_save_v1';

function findCampaignStage(stageId) {
  return STAGES.find((s) => s.id === stageId) || null;
}

function formatStageLabel(stageObj) {
  const st = stageObj || STAGES[0];
  return `${st.index + 1}/${STAGES.length} · ${st.nameEn}`;
}

function formatNum(value, lang) {
  const formatted = Math.max(0, Math.floor(Number(value) || 0)).toLocaleString();
  return lang === 'bn' ? toBengaliDigits(formatted) : formatted;
}

const DEFAULT_SAVE = {
  stars: {},
  bestScores: {},
  endlessBest: 0,
  bestScore: 0,
  currentStageId: STAGES[0].id,
  currentStage: 1,
  currentStageLabel: formatStageLabel(STAGES[0]),
  stage: 1,
  totalStages: STAGES.length,
  clearedCount: 0,
  cleared: false,
  lastScore: 0,
  plays: 0,
  lastPlayed: 0,
  inProgress: false,
  lang: 'en',
  muted: false,
  autoGas: true,
};

function normalizeSave(raw) {
  const stars = {};
  const bestScores = {};
  let highestClearedNum = 1;
  let clearedCount = 0;
  let campaignBest = 0;

  const rawStars = raw.stars && typeof raw.stars === 'object' ? raw.stars : {};
  const rawBestScores = raw.bestScores && typeof raw.bestScores === 'object' ? raw.bestScores : {};

  for (const st of STAGES) {
    const sVal = Math.max(0, Math.min(3, Math.floor(Number(rawStars[st.id]) || 0)));
    if (sVal > 0) {
      stars[st.id] = sVal;
      clearedCount += 1;
      highestClearedNum = Math.max(highestClearedNum, st.index + 1);
    }
    const bVal = Math.max(0, Math.floor(Number(rawBestScores[st.id]) || 0));
    if (bVal > 0) {
      bestScores[st.id] = bVal;
      if (bVal > campaignBest) campaignBest = bVal;
    }
  }

  const endlessBest = Math.max(0, Math.floor(Number(raw.endlessBest) || 0));
  const lastScore = Math.max(0, Math.floor(Number(raw.lastScore) || 0));
  const bestScore = Math.max(
    0,
    Math.floor(Number(raw.bestScore) || 0),
    endlessBest,
    campaignBest,
    lastScore
  );

  let currentObj = findCampaignStage(raw.currentStageId);
  if (!currentObj && Number.isFinite(Number(raw.currentStage))) {
    const idx = Math.max(0, Math.min(STAGES.length - 1, Math.floor(Number(raw.currentStage)) - 1));
    currentObj = STAGES[idx];
  }
  if (!currentObj && clearedCount > 0) {
    currentObj = STAGES.find((st) => !(stars[st.id] > 0)) || STAGES[STAGES.length - 1];
  }
  if (!currentObj) currentObj = STAGES[0];

  const currentStage = currentObj.index + 1;
  const stage = Math.min(
    STAGES.length,
    Math.max(1, Math.floor(Number(raw.stage) || 1), currentStage, highestClearedNum)
  );
  const plays = Math.max(0, Math.floor(Number(raw.plays) || 0));
  const lastPlayed = Math.max(0, Math.floor(Number(raw.lastPlayed) || 0));

  return {
    stars,
    bestScores,
    endlessBest,
    bestScore,
    currentStageId: currentObj.id,
    currentStage,
    currentStageLabel: formatStageLabel(currentObj),
    stage,
    totalStages: STAGES.length,
    clearedCount,
    cleared: clearedCount >= STAGES.length,
    lastScore,
    plays,
    lastPlayed,
    inProgress: Boolean(raw.inProgress),
    lang: raw.lang === 'bn' ? 'bn' : 'en',
    muted: Boolean(raw.muted),
    autoGas: raw.autoGas !== false,
  };
}

function formatClock(sec) {
  const clamped = Math.max(0, Math.ceil(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function createHudController(callbacks) {
  const storage = createGameStorage({
    gameId: 'dhaka-999',
    key: SAVE_KEY,
    defaults: DEFAULT_SAVE,
    normalize: normalizeSave,
  });

  let save = storage.load();
  let selectedStageId = save.currentStageId || STAGES[0].id;
  let lastStatus = null;
  let lastClockText = '';
  let lastDistText = '';
  let lastSpeedText = '';
  let lastScoreText = '';
  let lastStabilityText = '';
  let lastZoneKey = '';

  function persistSave() {
    save = storage.save(save);
    return save;
  }

  const el = {
    hud: document.getElementById('hud'),
    zoneName: document.getElementById('hud-zone-name'),
    zoneSub: document.getElementById('hud-zone-sub'),
    stabilityBar: document.getElementById('hud-stability-bar'),
    stabilityVal: document.getElementById('hud-stability-val'),
    timerPill: document.getElementById('hud-timer-pill'),
    timerArc: document.getElementById('hud-timer-arc'),
    timerText: document.getElementById('hud-timer-text'),
    hospitalLabel: document.getElementById('hud-hospital-label'),
    distanceText: document.getElementById('hud-distance-text'),
    routeFill: document.getElementById('hud-route-fill'),
    routeDot: document.getElementById('hud-route-dot'),
    scoreLabel: document.getElementById('hud-score-label'),
    scoreVal: document.getElementById('hud-score-val'),
    speedVal: document.getElementById('hud-speed-val'),
    sirenToggle: document.getElementById('ctrl-siren-toggle'),
    sirenLabel: document.getElementById('hud-siren-label'),
    boostBar: document.getElementById('hud-boost-bar'),
    boostLabel: document.getElementById('hud-boost-label'),
    boostBtn: document.getElementById('ctrl-boost'),
    cruiseToggle: document.getElementById('ctrl-cruise-toggle'),
    cruiseLabel: document.getElementById('hud-cruise-label'),
    ctrlLeftLabel: document.getElementById('ctrl-left-label'),
    ctrlRightLabel: document.getElementById('ctrl-right-label'),
    ctrlBrakeLabel: document.getElementById('ctrl-brake-label'),
    ctrlGasLabel: document.getElementById('ctrl-gas-label'),
    ctrlBoostLabel: document.getElementById('ctrl-boost-label'),
    hubLabel: document.getElementById('hub-label'),
    btnRestart: document.getElementById('btn-restart'),
    btnMute: document.getElementById('btn-mute'),
    btnLangHud: document.getElementById('btn-lang-hud'),
    btnPause: document.getElementById('btn-pause'),

    // Menu
    overlayMenu: document.getElementById('overlay-menu'),
    menuTitle: document.getElementById('menu-title'),
    menuSubtitle: document.getElementById('menu-subtitle'),
    menuRouteHeading: document.getElementById('menu-route-heading'),
    menuTotalStars: document.getElementById('menu-total-stars'),
    menuStatBestLbl: document.getElementById('menu-stat-best-lbl'),
    menuStatBestVal: document.getElementById('menu-stat-best-val'),
    menuStatStageLbl: document.getElementById('menu-stat-stage-lbl'),
    menuStatStageVal: document.getElementById('menu-stat-stage-val'),
    menuStatStarsLbl: document.getElementById('menu-stat-stars-lbl'),
    menuStatStarsVal: document.getElementById('menu-stat-stars-val'),
    menuStatPlaysLbl: document.getElementById('menu-stat-plays-lbl'),
    menuStatPlaysVal: document.getElementById('menu-stat-plays-val'),
    stageList: document.getElementById('stage-list'),
    btnLangMenu: document.getElementById('btn-lang-menu'),
    btnStartStage: document.getElementById('btn-start-stage'),
    btnStartLabel: document.getElementById('btn-start-label'),
    btnStartEndless: document.getElementById('btn-start-endless'),
    btnEndlessLabel: document.getElementById('btn-endless-label'),
    menuBestEndless: document.getElementById('menu-best-endless'),
    menuControlsTip: document.getElementById('menu-controls-tip'),

    // Pause
    overlayPause: document.getElementById('overlay-pause'),
    pauseTitle: document.getElementById('pause-title'),
    pauseZoneInfo: document.getElementById('pause-zone-info'),
    btnResume: document.getElementById('btn-resume'),
    btnRestartPause: document.getElementById('btn-restart-pause'),
    btnMenuPause: document.getElementById('btn-menu-pause'),

    // Result
    overlayResult: document.getElementById('overlay-result'),
    resultBadge: document.getElementById('result-badge'),
    resultTitle: document.getElementById('result-title'),
    resultCause: document.getElementById('result-cause'),
    resultStars: document.getElementById('result-stars'),
    statLblScore: document.getElementById('stat-lbl-score'),
    statValScore: document.getElementById('stat-val-score'),
    statLblTime: document.getElementById('stat-lbl-time'),
    statValTime: document.getElementById('stat-val-time'),
    statLblStability: document.getElementById('stat-lbl-stability'),
    statValStability: document.getElementById('stat-val-stability'),
    statLblNearmiss: document.getElementById('stat-lbl-nearmiss'),
    statValNearmiss: document.getElementById('stat-val-nearmiss'),
    btnNextStage: document.getElementById('btn-next-stage'),
    btnRetry: document.getElementById('btn-retry'),
    btnMenuResult: document.getElementById('btn-menu-result'),
  };

  function getLang() {
    return save.lang;
  }

  function getSave() {
    return save;
  }

  function getSelectedStageId() {
    return selectedStageId;
  }

  function getTotalStars() {
    let total = 0;
    for (const st of STAGES) {
      total += save.stars[st.id] || 0;
    }
    return total;
  }

  function hasResumableCurrent() {
    return save.inProgress || save.currentStage > 1 || save.plays > 0 || save.clearedCount > 0;
  }

  function renderStageList() {
    const lang = save.lang;
    el.stageList.innerHTML = '';
    let totalStars = 0;
    const showCurrent = hasResumableCurrent();
    const currentBadgeLabel = t(lang, 'currentBadge');

    for (const st of STAGES) {
      const earned = save.stars[st.id] || 0;
      totalStars += earned;
      const isCurrent = showCurrent && st.id === save.currentStageId;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `stage-btn${st.id === selectedStageId ? ' selected' : ''}${isCurrent ? ' is-current' : ''}`;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', st.id === selectedStageId ? 'true' : 'false');
      btn.dataset.stageId = st.id;

      const starHtml = [1, 2, 3]
        .map((n) => `<span class="${n <= earned ? 'lit' : ''}">★</span>`)
        .join('');

      const title = lang === 'bn' ? st.nameBn : st.nameEn;
      const subTitle = lang === 'bn' ? st.nameEn : st.nameBn;
      const hosp = lang === 'bn' ? st.hospitalBn : st.hospitalEn;
      const stageNumStr = lang === 'bn' ? toBengaliDigits(st.index + 1) : String(st.index + 1);

      btn.innerHTML = `
        <div class="stage-btn-top">
          <span class="stage-top-left">
            <span class="stage-num">#${stageNumStr}</span>
            ${isCurrent ? `<span class="stage-current-badge">${currentBadgeLabel}</span>` : ''}
          </span>
          <span class="stage-stars">${starHtml}</span>
        </div>
        <div class="stage-name">${title} · ${subTitle}</div>
        <div class="stage-hosp">${hosp}</div>
        <div class="stage-meta">${st.distanceMeters} m · ${st.timeLimitSec}s</div>
      `;

      btn.addEventListener('click', () => {
        selectedStageId = st.id;
        if (callbacks.onUiClick) callbacks.onUiClick();
        renderStageList();
        applyStaticCopy();
      });

      el.stageList.appendChild(btn);
    }

    const totalStr = lang === 'bn' ? toBengaliDigits(totalStars) : String(totalStars);
    const maxStarsStr = lang === 'bn' ? toBengaliDigits(STAGES.length * 3) : String(STAGES.length * 3);
    el.menuTotalStars.textContent = `★ ${totalStr} / ${maxStarsStr}`;
  }

  function applyStaticCopy() {
    const lang = save.lang;
    document.documentElement.lang = lang;
    const selected = STAGES.find((s) => s.id === selectedStageId) || STAGES[0];
    const currentObj = findCampaignStage(save.currentStageId) || STAGES[0];
    const zoneLabel = lang === 'bn' ? selected.nameBn : selected.nameEn;
    const currentZoneLabel = lang === 'bn' ? currentObj.nameBn : currentObj.nameEn;
    const isContinue = hasResumableCurrent() && selected.id === save.currentStageId;

    el.menuTitle.textContent = t(lang, 'gameTitle');
    el.menuSubtitle.textContent = t(lang, 'gameSubtitle');
    el.menuRouteHeading.textContent = t(lang, 'routeHeading');
    el.btnStartLabel.textContent = isContinue
      ? t(lang, 'continueZone', { zone: zoneLabel })
      : t(lang, 'startZone', { zone: zoneLabel });
    el.btnEndlessLabel.textContent = t(lang, 'endlessMode');
    el.menuBestEndless.textContent = t(lang, 'endlessBest', { score: formatNum(save.endlessBest, lang) });
    el.menuControlsTip.textContent = t(lang, 'controlsTip');

    // Cached stats bar (both EN & বাংলা)
    const totalStars = getTotalStars();
    const curIdxText = lang === 'bn' ? toBengaliDigits(currentObj.index + 1) : String(currentObj.index + 1);
    const starsStr = lang === 'bn'
      ? `★ ${toBengaliDigits(totalStars)} / ${toBengaliDigits(STAGES.length * 3)}`
      : `★ ${totalStars} / ${STAGES.length * 3}`;

    if (el.menuStatBestLbl) el.menuStatBestLbl.textContent = t(lang, 'statsBest');
    if (el.menuStatBestVal) el.menuStatBestVal.textContent = formatNum(save.bestScore, lang);
    if (el.menuStatStageLbl) el.menuStatStageLbl.textContent = t(lang, 'statsCurrent');
    if (el.menuStatStageVal) el.menuStatStageVal.textContent = `#${curIdxText} ${currentZoneLabel}`;
    if (el.menuStatStarsLbl) el.menuStatStarsLbl.textContent = t(lang, 'statsStars');
    if (el.menuStatStarsVal) el.menuStatStarsVal.textContent = starsStr;
    if (el.menuStatPlaysLbl) el.menuStatPlaysLbl.textContent = t(lang, 'statsPlays');
    if (el.menuStatPlaysVal) el.menuStatPlaysVal.textContent = formatNum(save.plays, lang);

    el.btnLangHud.textContent = lang === 'bn' ? 'EN' : 'বাং';
    el.btnLangMenu.textContent = lang === 'bn' ? 'English' : 'বাংলা';
    el.scoreLabel.textContent = t(lang, 'score');
    el.sirenLabel.textContent = t(lang, 'sirenLabel');
    el.boostLabel.textContent = t(lang, 'boostLabel');
    el.cruiseLabel.textContent = t(lang, 'autoGas');
    if (el.ctrlLeftLabel) el.ctrlLeftLabel.textContent = lang === 'bn' ? 'বামে' : 'LEFT';
    if (el.ctrlRightLabel) el.ctrlRightLabel.textContent = lang === 'bn' ? 'ডানে' : 'RIGHT';
    if (el.ctrlBrakeLabel) el.ctrlBrakeLabel.textContent = t(lang, 'brake').toUpperCase();
    if (el.ctrlGasLabel) el.ctrlGasLabel.textContent = t(lang, 'accelerate').toUpperCase();
    if (el.ctrlBoostLabel) el.ctrlBoostLabel.textContent = t(lang, 'emergencyCode');
    if (el.hubLabel) el.hubLabel.textContent = lang === 'bn' ? 'হাব' : 'Hub';

    el.pauseTitle.textContent = t(lang, 'pausedTitle');
    el.btnResume.textContent = t(lang, 'resume');
    el.btnRestartPause.textContent = t(lang, 'restartZone');
    el.btnMenuPause.textContent = t(lang, 'routeMap');

    el.statLblScore.textContent = t(lang, 'score');
    el.statLblTime.textContent = t(lang, 'timeLeft');
    el.statLblStability.textContent = t(lang, 'stability');
    el.statLblNearmiss.textContent = t(lang, 'nearMisses');
    el.btnRetry.textContent = t(lang, 'playAgain');
    el.btnMenuResult.textContent = t(lang, 'routeMap');
    el.btnNextStage.textContent = t(lang, 'nextZone');

    el.btnMute.textContent = save.muted ? '🔇' : '🔊';
    el.cruiseToggle.classList.toggle('active', save.autoGas);
    lastZoneKey = '';
  }

  function applyLiveStateToSave(state, { inProgress, zoneIdOverride, touch = true } = {}) {
    if (!state) return save;
    const roundedScore = Math.max(0, Math.round(state.score || 0));
    save.lastScore = roundedScore;
    if (roundedScore > save.bestScore) {
      save.bestScore = roundedScore;
    }

    if (state.mode === 'endless') {
      if (roundedScore > save.endlessBest) {
        save.endlessBest = roundedScore;
      }
    } else if (state.stageId && findCampaignStage(state.stageId)) {
      const prevBest = save.bestScores[state.stageId] || 0;
      if (roundedScore > prevBest) {
        save.bestScores[state.stageId] = roundedScore;
      }
    }

    const activeZoneId = zoneIdOverride || (state.mode === 'endless' ? state.zoneId : state.stageId);
    const zoneObj = findCampaignStage(activeZoneId);
    if (zoneObj) {
      save.currentStageId = zoneObj.id;
      save.currentStage = zoneObj.index + 1;
      save.currentStageLabel = formatStageLabel(zoneObj);
      save.stage = Math.max(save.stage, save.currentStage);
    }

    if (typeof inProgress === 'boolean') {
      save.inProgress = inProgress;
    }
    if (touch) {
      save.lastPlayed = Date.now();
    }
    return save;
  }

  function recordRunStart(stageId) {
    save.plays = Math.max(0, Number(save.plays) || 0) + 1;
    const stObj = findCampaignStage(stageId);
    if (stObj) {
      selectedStageId = stObj.id;
      save.currentStageId = stObj.id;
      save.currentStage = stObj.index + 1;
      save.currentStageLabel = formatStageLabel(stObj);
      save.stage = Math.max(save.stage, save.currentStage);
    }
    save.inProgress = true;
    save.lastPlayed = Date.now();
    return persistSave();
  }

  let latestLiveState = null;

  function recordLiveProgress(state, { immediate = false } = {}) {
    if (!state || state.status === 'menu') return;
    latestLiveState = state;
    if (immediate) {
      applyLiveStateToSave(latestLiveState, {
        inProgress: latestLiveState.status === 'playing' || latestLiveState.status === 'paused',
        touch: true,
      });
      persistSave();
    } else {
      storage.saveThrottled(() => {
        if (!latestLiveState || (latestLiveState.status !== 'playing' && latestLiveState.status !== 'paused')) return null;
        return applyLiveStateToSave(latestLiveState, { inProgress: true, touch: true });
      }, 1500);
    }
  }

  function recordZoneAdvance(state, nextZoneId) {
    applyLiveStateToSave(state, {
      inProgress: true,
      zoneIdOverride: nextZoneId,
      touch: true,
    });
    if (findCampaignStage(nextZoneId)) {
      selectedStageId = nextZoneId;
    }
    return persistSave();
  }

  function recordOutcome(state) {
    if (state.mode === 'endless') {
      applyLiveStateToSave(state, { inProgress: false, touch: true });
      persistSave();
      return;
    }

    if (state.status === 'won' && state.stageId) {
      const prevStars = save.stars[state.stageId] || 0;
      if (state.stars > prevStars) {
        save.stars[state.stageId] = state.stars;
      }
      const prevScore = save.bestScores[state.stageId] || 0;
      if (state.score > prevScore) {
        save.bestScores[state.stageId] = Math.round(state.score);
      }
      const curIdx = STAGES.findIndex((s) => s.id === state.stageId);
      const nextStage = curIdx >= 0 && curIdx < STAGES.length - 1
        ? STAGES[curIdx + 1]
        : STAGES[Math.max(0, curIdx)];
      if (nextStage) {
        selectedStageId = nextStage.id;
      }
      applyLiveStateToSave(state, {
        inProgress: false,
        zoneIdOverride: nextStage ? nextStage.id : state.stageId,
        touch: true,
      });
      persistSave();
      return;
    }

    applyLiveStateToSave(state, { inProgress: false, touch: true });
    persistSave();
  }

  function showResultModal(state) {
    const lang = save.lang;
    const isWin = state.status === 'won';
    const hospName = lang === 'bn' ? state.hospital?.nameBn : state.hospital?.nameEn;

    el.resultBadge.className = `result-badge ${isWin ? 'win' : 'loss'}`;
    el.resultBadge.textContent = isWin ? t(lang, 'badgeDelivered') : t(lang, 'badgeFailed');
    el.resultTitle.textContent = isWin ? t(lang, 'resultWinTitle') : t(lang, 'resultLossTitle');

    if (isWin) {
      el.resultCause.textContent = t(lang, 'resultWinSub', {
        hospital: hospName || '',
        time: state.timeLeft.toFixed(1),
      });
    } else if (state.lossReason === 'stability') {
      el.resultCause.textContent = t(lang, 'lossStability');
    } else {
      el.resultCause.textContent = t(lang, 'lossTimeout');
    }

    const stars = isWin ? (state.stars || 1) : 0;
    const starSpans = el.resultStars.querySelectorAll('.star');
    starSpans.forEach((sp, idx) => {
      sp.classList.toggle('lit', idx < stars);
    });
    el.resultStars.classList.toggle('hidden', state.mode === 'endless');

    el.statValScore.textContent = String(Math.round(state.score));
    el.statValTime.textContent = state.mode === 'endless'
      ? `${state.deliveries || 0}×`
      : `${Math.max(0, state.timeLeft).toFixed(1)}s`;
    el.statLblTime.textContent = state.mode === 'endless' ? t(lang, 'deliveries') : t(lang, 'timeLeft');
    el.statValStability.textContent = `${Math.max(0, Math.round(state.ambulance?.stability || 0))}%`;
    el.statValNearmiss.textContent = String(state.nearMisses || 0);

    const hasNext = isWin && state.mode === 'campaign' && state.stageIndex < STAGES.length - 1;
    el.btnNextStage.classList.toggle('hidden', !hasNext);
  }

  function sync(state) {
    const lang = save.lang;

    // Overlay visibility transitions
    if (state.status !== lastStatus) {
      const prev = lastStatus;
      lastStatus = state.status;

      el.overlayMenu.classList.toggle('hidden', state.status !== 'menu');
      el.overlayPause.classList.toggle('hidden', state.status !== 'paused');
      el.overlayResult.classList.toggle('hidden', state.status !== 'won' && state.status !== 'lost');
      el.hud.classList.toggle('hidden', state.status === 'menu');
      document.body.classList.toggle('modal-open', state.status !== 'playing');

      if (state.status === 'paused' && state.stage) {
        const z = lang === 'bn' ? state.stage.nameBn : state.stage.nameEn;
        const h = lang === 'bn' ? state.hospital?.nameBn : state.hospital?.nameEn;
        el.pauseZoneInfo.textContent = `${z} → ${h || ''}`;
      }

      if ((state.status === 'won' || state.status === 'lost') && prev === 'playing') {
        recordOutcome(state);
        showResultModal(state);
      }

      if (state.status === 'menu') {
        renderStageList();
        applyStaticCopy();
      }
    }

    if (state.status === 'menu') return;

    // Zone header & Hospital destination
    const zKey = `${state.stage?.id}:${state.hospital?.nameEn}:${lang}`;
    if (zKey !== lastZoneKey && state.stage) {
      lastZoneKey = zKey;
      el.zoneName.textContent = lang === 'bn' ? state.stage.nameBn : state.stage.nameEn;
      el.zoneSub.textContent = lang === 'bn' ? state.stage.nameEn : state.stage.nameBn;
      const hosp = lang === 'bn' ? state.hospital?.nameBn : state.hospital?.nameEn;
      el.hospitalLabel.textContent = t(lang, 'getToHospital', { hospital: hosp || '' });
    }

    // Countdown Timer Pill + Circular SVG Ring
    const clockText = formatClock(state.timeLeft);
    if (clockText !== lastClockText) {
      lastClockText = clockText;
      el.timerText.textContent = clockText;
    }
    const timeRatio = Math.max(0, Math.min(1, state.timeLeft / Math.max(1, state.timeLimit)));
    const circ = 69.12;
    el.timerArc.style.strokeDashoffset = String((circ * (1 - timeRatio)).toFixed(2));
    const urgent = state.timeLeft <= 10;
    const warn = state.timeLeft <= 18 && !urgent;
    el.timerPill.classList.toggle('urgent', urgent);
    el.timerArc.style.stroke = urgent ? '#E53935' : warn ? '#F59E0B' : '#22B567';

    // Distance & Route Progress Bar
    const distM = Math.max(0, Math.round(state.distanceRemaining));
    const distText = `${distM} m`;
    if (distText !== lastDistText) {
      lastDistText = distText;
      el.distanceText.textContent = distText;
    }
    const pct = Math.max(0, Math.min(100, (state.progress || 0) * 100));
    const pctStr = `${pct.toFixed(1)}%`;
    el.routeFill.style.width = pctStr;
    el.routeDot.style.left = pctStr;

    // Patient Stability
    const stab = Math.max(0, Math.round(state.ambulance?.stability || 0));
    const stabText = `${stab}%`;
    if (stabText !== lastStabilityText) {
      lastStabilityText = stabText;
      el.stabilityVal.textContent = stabText;
      el.stabilityBar.style.width = `${stab}%`;
      el.stabilityBar.style.backgroundColor = stab < 35 ? '#E53935' : stab < 65 ? '#F59E0B' : '#22B567';
    }

    // Score & Speed
    const scoreText = String(Math.round(state.score || 0));
    if (scoreText !== lastScoreText) {
      lastScoreText = scoreText;
      el.scoreVal.textContent = scoreText;
    }

    const spdText = String(Math.max(0, Math.round(state.ambulance?.speedKmh || 0)));
    if (spdText !== lastSpeedText) {
      lastSpeedText = spdText;
      el.speedVal.textContent = spdText;
    }

    // Siren & Boost meters
    const boostPct = Math.max(0, Math.min(100, state.ambulance?.boostEnergy || 0));
    el.boostBar.style.width = `${boostPct.toFixed(0)}%`;
    el.boostBtn.classList.toggle('depleted', boostPct < 10);
    el.sirenToggle.classList.toggle('active', Boolean(state.ambulance?.sirenOn));
  }

  function toggleLanguage() {
    save.lang = save.lang === 'en' ? 'bn' : 'en';
    persistSave();
    renderStageList();
    applyStaticCopy();
    if (callbacks.onLanguageChange) callbacks.onLanguageChange(save.lang);
  }

  function toggleMute() {
    save.muted = !save.muted;
    persistSave();
    el.btnMute.textContent = save.muted ? '🔇' : '🔊';
    if (callbacks.onMuteChange) callbacks.onMuteChange(save.muted);
  }

  function toggleAutoGas() {
    save.autoGas = !save.autoGas;
    persistSave();
    el.cruiseToggle.classList.toggle('active', save.autoGas);
    if (callbacks.onAutoGasChange) callbacks.onAutoGasChange(save.autoGas);
  }

  // Bind UI button events
  if (el.btnRestart) el.btnRestart.addEventListener('click', () => callbacks.onRestart && callbacks.onRestart());
  el.btnLangHud.addEventListener('click', toggleLanguage);
  el.btnLangMenu.addEventListener('click', toggleLanguage);
  el.btnMute.addEventListener('click', toggleMute);
  el.cruiseToggle.addEventListener('click', toggleAutoGas);
  el.sirenToggle.addEventListener('click', () => callbacks.onToggleSiren && callbacks.onToggleSiren());
  el.btnPause.addEventListener('click', () => callbacks.onTogglePause && callbacks.onTogglePause());

  el.btnStartStage.addEventListener('click', () => {
    if (callbacks.onStartStage) callbacks.onStartStage(selectedStageId);
  });
  el.btnStartEndless.addEventListener('click', () => {
    if (callbacks.onStartStage) callbacks.onStartStage(ENDLESS_STAGE.id);
  });

  el.btnResume.addEventListener('click', () => callbacks.onResume && callbacks.onResume());
  el.btnRestartPause.addEventListener('click', () => callbacks.onRestart && callbacks.onRestart());
  el.btnMenuPause.addEventListener('click', () => callbacks.onOpenMenu && callbacks.onOpenMenu());

  el.btnNextStage.addEventListener('click', () => {
    const nextStageId = selectedStageId;
    if (callbacks.onStartStage) callbacks.onStartStage(nextStageId);
  });
  el.btnRetry.addEventListener('click', () => callbacks.onRestart && callbacks.onRestart());
  el.btnMenuResult.addEventListener('click', () => callbacks.onOpenMenu && callbacks.onOpenMenu());

  function setSelectedStage(stageId) {
    if (STAGES.some((s) => s.id === stageId)) {
      selectedStageId = stageId;
      renderStageList();
      applyStaticCopy();
    }
  }

  function attachLifecycleFlush(getEngineState) {
    return storage.attachLifecycleFlush(() => {
      const st = typeof getEngineState === 'function' ? getEngineState() : null;
      if (st && (st.status === 'playing' || st.status === 'paused')) {
        return applyLiveStateToSave(st, { inProgress: true, touch: true });
      }
      return save.lastPlayed > 0 || save.plays > 0 || save.bestScore > 0 ? save : null;
    });
  }

  function hydrate(onRecovered) {
    return storage.hydrate((recovered) => {
      save = recovered;
      if (lastStatus === 'menu' || lastStatus === null) {
        selectedStageId = save.currentStageId || STAGES[0].id;
      }
      renderStageList();
      applyStaticCopy();
      if (typeof onRecovered === 'function') {
        onRecovered(save);
      }
    });
  }

  // Initial render
  renderStageList();
  applyStaticCopy();

  return {
    sync,
    getLang,
    getSave,
    getSelectedStageId,
    toggleMute,
    toggleLanguage,
    setSelectedStage,
    recordRunStart,
    recordLiveProgress,
    recordZoneAdvance,
    attachLifecycleFlush,
    hydrate,
    forceRefreshStatus() {
      lastStatus = null;
    },
  };
}
