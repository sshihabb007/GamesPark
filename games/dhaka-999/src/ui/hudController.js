import { STAGES, ENDLESS_STAGE } from '../config/stages.js';
import { t } from '../config/i18n.js';

const SAVE_KEY = 'dhaka999_n3_save_v1';

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        stars: parsed.stars || {},
        bestScores: parsed.bestScores || {},
        endlessBest: Number(parsed.endlessBest) || 0,
        lang: parsed.lang === 'bn' ? 'bn' : 'en',
        muted: Boolean(parsed.muted),
        autoGas: parsed.autoGas !== false,
      };
    }
  } catch {}
  return { stars: {}, bestScores: {}, endlessBest: 0, lang: 'en', muted: false, autoGas: true };
}

function persistSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {}
}

function formatClock(sec) {
  const clamped = Math.max(0, Math.ceil(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function createHudController(callbacks) {
  const save = loadSave();
  let selectedStageId = STAGES[0].id;
  let lastStatus = null;
  let lastClockText = '';
  let lastDistText = '';
  let lastSpeedText = '';
  let lastScoreText = '';
  let lastStabilityText = '';
  let lastZoneKey = '';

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
    btnMute: document.getElementById('btn-mute'),
    btnLangHud: document.getElementById('btn-lang-hud'),
    btnPause: document.getElementById('btn-pause'),

    // Menu
    overlayMenu: document.getElementById('overlay-menu'),
    menuTitle: document.getElementById('menu-title'),
    menuSubtitle: document.getElementById('menu-subtitle'),
    menuRouteHeading: document.getElementById('menu-route-heading'),
    menuTotalStars: document.getElementById('menu-total-stars'),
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

  function renderStageList() {
    const lang = save.lang;
    el.stageList.innerHTML = '';
    let totalStars = 0;

    for (const st of STAGES) {
      const earned = save.stars[st.id] || 0;
      totalStars += earned;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `stage-btn${st.id === selectedStageId ? ' selected' : ''}`;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', st.id === selectedStageId ? 'true' : 'false');
      btn.dataset.stageId = st.id;

      const starHtml = [1, 2, 3]
        .map((n) => `<span class="${n <= earned ? 'lit' : ''}">★</span>`)
        .join('');

      const title = lang === 'bn' ? st.nameBn : st.nameEn;
      const subTitle = lang === 'bn' ? st.nameEn : st.nameBn;
      const hosp = lang === 'bn' ? st.hospitalBn : st.hospitalEn;

      btn.innerHTML = `
        <div class="stage-btn-top">
          <span class="stage-num">#${st.index + 1}</span>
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

    el.menuTotalStars.textContent = `★ ${totalStars} / ${STAGES.length * 3}`;
  }

  function applyStaticCopy() {
    const lang = save.lang;
    document.documentElement.lang = lang;
    const selected = STAGES.find((s) => s.id === selectedStageId) || STAGES[0];
    const zoneLabel = lang === 'bn' ? selected.nameBn : selected.nameEn;

    el.menuTitle.textContent = t(lang, 'gameTitle');
    el.menuSubtitle.textContent = t(lang, 'gameSubtitle');
    el.menuRouteHeading.textContent = t(lang, 'routeHeading');
    el.btnStartLabel.textContent = t(lang, 'startZone', { zone: zoneLabel });
    el.btnEndlessLabel.textContent = t(lang, 'endlessMode');
    el.menuBestEndless.textContent = t(lang, 'endlessBest', { score: save.endlessBest });
    el.menuControlsTip.textContent = t(lang, 'controlsTip');

    el.btnLangHud.textContent = lang === 'bn' ? 'EN' : 'বাং';
    el.btnLangMenu.textContent = lang === 'bn' ? 'English' : 'বাংলা';
    el.scoreLabel.textContent = t(lang, 'score');
    el.sirenLabel.textContent = t(lang, 'sirenLabel');
    el.boostLabel.textContent = t(lang, 'boostLabel');
    el.cruiseLabel.textContent = t(lang, 'autoGas');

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

  function recordOutcome(state) {
    if (state.mode === 'endless') {
      if (state.score > save.endlessBest) {
        save.endlessBest = Math.round(state.score);
        persistSave(save);
      }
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
      persistSave(save);
    }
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
    persistSave(save);
    renderStageList();
    applyStaticCopy();
    if (callbacks.onLanguageChange) callbacks.onLanguageChange(save.lang);
  }

  function toggleMute() {
    save.muted = !save.muted;
    persistSave(save);
    el.btnMute.textContent = save.muted ? '🔇' : '🔊';
    if (callbacks.onMuteChange) callbacks.onMuteChange(save.muted);
  }

  function toggleAutoGas() {
    save.autoGas = !save.autoGas;
    persistSave(save);
    el.cruiseToggle.classList.toggle('active', save.autoGas);
    if (callbacks.onAutoGasChange) callbacks.onAutoGasChange(save.autoGas);
  }

  // Bind UI button events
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
    const idx = STAGES.findIndex((s) => s.id === selectedStageId);
    const next = STAGES[Math.min(STAGES.length - 1, Math.max(0, idx + 1))];
    selectedStageId = next.id;
    if (callbacks.onStartStage) callbacks.onStartStage(selectedStageId);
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

  // Initial render
  renderStageList();
  applyStaticCopy();

  return {
    sync,
    getLang,
    getSave,
    toggleMute,
    toggleLanguage,
    setSelectedStage,
    forceRefreshStatus() {
      lastStatus = null;
    },
  };
}
