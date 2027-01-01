import {
  THREE,
  getQualityProfile,
  createCinemaRenderer,
  bindWebGLRecovery,
  getRendererStats,
  createFxToggleHud,
  buildBiomeHdriEnvironment,
  createShadowSunRig,
  createDirectionalPlanarManager,
  createTireVfxPool,
  createRealismPostPipeline,
  buildRealismAuditReport,
} from '../../../js/three-realism-suite.js';

import { createToyAudio } from './audio.js';
import { loadSave, savePrefs, recordRun, VALID_RACERS, VALID_TRACKS, VALID_MODES } from './storage.js';
import { createToyKart, getRacerSpec } from './toy-karts.js';
import { createHouseTrack, TRACK_ORDER, getTrackMeta } from './house-tracks.js';
import { createStuntRacePhysics } from './stunt-physics.js';

const FX_LAYERS = Object.freeze([
  { id: 'pbr', label: 'PBR Normal & Roughness', defaultOn: true },
  { id: 'sky', label: 'HDRI Sky & IBL', defaultOn: true },
  { id: 'shadows', label: 'Soft Shadows & Contact AO', defaultOn: true },
  { id: 'water', label: 'Planar Reflections', defaultOn: true },
  { id: 'dust', label: 'Tire Plumes & Skids', defaultOn: true },
  { id: 'volumetric', label: 'Volumetric Shafts & Lamps', defaultOn: true },
  { id: 'bloom', label: 'HDR Bloom Glow', defaultOn: true },
  { id: 'motion', label: 'Motion Blur & ACES Grade', defaultOn: true },
]);

const CAM_MODES = Object.freeze(['chase', 'low', 'hood', 'orbit']);
const CAM_LABELS = Object.freeze({
  chase: 'CAM: CHASE',
  low: 'CAM: LOW RC',
  hood: 'CAM: HOOD',
  orbit: 'CAM: CINEMA',
});

function formatTimeMs(ms) {
  const safe = Math.max(0, Math.floor(Number(ms) || 0));
  const mins = Math.floor(safe / 60000);
  const secs = Math.floor((safe % 60000) / 1000);
  const cs = Math.floor((safe % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function formatOrdinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export function initMicroTurboApp() {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return null;
  }

  const worldEl = document.getElementById('world');
  const canvas = document.getElementById('game-canvas');
  if (!worldEl || !canvas) return null;

  const dom = {
    world: worldEl,
    canvas,
    fxHudAnchor: document.getElementById('fx-hud-anchor') || worldEl,
    nametagLayer: document.getElementById('nametag-layer'),
    countdown: document.getElementById('countdown-display'),
    hudPos: document.getElementById('hud-pos'),
    hudStars: document.getElementById('hud-stars'),
    hudScore: document.getElementById('hud-score'),
    hudObjective: document.getElementById('hud-objective'),
    hudTrackBadge: document.getElementById('hud-track-badge'),
    hudProgressFill: document.getElementById('hud-progress-fill'),
    hazardBanner: document.getElementById('hazard-banner'),
    hazardIcon: document.getElementById('hazard-icon'),
    hazardText: document.getElementById('hazard-text'),
    hudTimer: document.getElementById('hud-timer'),
    btnCam: document.getElementById('btn-cam'),
    btnTouchToggle: document.getElementById('btn-touch-toggle'),
    btnMute: document.getElementById('btn-mute'),
    iconSndOn: document.getElementById('icon-snd-on'),
    iconSndOff: document.getElementById('icon-snd-off'),
    btnRestart: document.getElementById('btn-restart'),
    btnPause: document.getElementById('btn-pause'),
    hudFeed: document.getElementById('hud-feed'),
    hudNitroFill: document.getElementById('hud-nitro-fill'),
    hudNitroVal: document.getElementById('hud-nitro-val'),
    hudShieldStatus: document.getElementById('hud-shield-status'),
    hudShieldText: document.getElementById('hud-shield-text'),
    stuntCard: document.getElementById('stunt-card'),
    stuntBadge: document.getElementById('stunt-badge'),
    stuntName: document.getElementById('stunt-name'),
    stuntSub: document.getElementById('stunt-sub'),
    speedoCard: document.getElementById('speedo-card'),
    hudSpeed: document.getElementById('hud-speed'),
    hudBoostTag: document.getElementById('hud-boost-tag'),
    touchControls: document.getElementById('touch-controls'),
    btnTouchLeft: document.getElementById('btn-touch-left'),
    btnTouchRight: document.getElementById('btn-touch-right'),
    btnTouchSurge: document.getElementById('btn-touch-surge'),
    btnTouchBrake: document.getElementById('btn-touch-brake'),
    btnTouchStunt: document.getElementById('btn-touch-stunt'),
    btnTouchShield: document.getElementById('btn-touch-shield'),
    startModal: document.getElementById('start-modal'),
    racerGrid: document.getElementById('racer-grid'),
    racerTagline: document.getElementById('racer-tagline'),
    statSpeed: document.getElementById('stat-speed'),
    statStunt: document.getElementById('stat-stunt'),
    statBoost: document.getElementById('stat-boost'),
    trackPills: document.getElementById('track-pills'),
    modePills: document.getElementById('mode-pills'),
    btnStart: document.getElementById('btn-start'),
    readyBestScore: document.getElementById('ready-best-score'),
    readyBestCombo: document.getElementById('ready-best-combo'),
    readyStars: document.getElementById('ready-stars'),
    readyCups: document.getElementById('ready-cups'),
    pauseModal: document.getElementById('pause-modal'),
    btnResume: document.getElementById('btn-resume'),
    btnPauseRestart: document.getElementById('btn-pause-restart'),
    btnPauseGarage: document.getElementById('btn-pause-garage'),
    finishModal: document.getElementById('finish-modal'),
    finishTrophy: document.getElementById('finish-trophy'),
    finishKicker: document.getElementById('finish-kicker'),
    finishTitle: document.getElementById('finish-title'),
    finishSub: document.getElementById('finish-sub'),
    finishPos: document.getElementById('finish-pos'),
    finishTime: document.getElementById('finish-time'),
    finishScore: document.getElementById('finish-score'),
    finishStunts: document.getElementById('finish-stunts'),
    finishStars: document.getElementById('finish-stars'),
    finishRecord: document.getElementById('finish-record'),
    btnNextTrack: document.getElementById('btn-next-track'),
    btnFinishRestart: document.getElementById('btn-finish-restart'),
    btnFinishGarage: document.getElementById('btn-finish-garage'),
  };

  let saveData = loadSave();
  let selectedRacerId = VALID_RACERS.includes(saveData.racerId) ? saveData.racerId : 'pip';
  let selectedTrackOption = VALID_TRACKS.includes(saveData.trackId) ? saveData.trackId : 'breakfast-bash';
  let activeTrackId = selectedTrackOption === 'grand-prix' ? TRACK_ORDER[0] : selectedTrackOption;
  let selectedMode = VALID_MODES.includes(saveData.mode) ? saveData.mode : 'sprint';
  let camMode = CAM_MODES.includes(saveData.camMode) ? saveData.camMode : 'chase';
  let grandPrixRound = 0;
  let grandPrixScore = 0;
  let grandPrixStars = 0;
  let grandPrixTimeMs = 0;
  let grandPrixBestCombo = 0;
  let grandPrixBestChain = 0;

  const quality = getQualityProfile();
  const audio = createToyAudio(Boolean(saveData.muted));

  const renderer = createCinemaRenderer(canvas, { exposure: 0.88 });
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xe6d4bc, 0.00052);

  const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.25, 1200);
  camera.position.set(0, 6, 12);

  const fxState = {
    pbr: true,
    sky: true,
    shadows: true,
    water: true,
    dust: true,
    volumetric: true,
    bloom: true,
    motion: true,
  };

  const initialMeta = getTrackMeta(activeTrackId);
  const env = buildBiomeHdriEnvironment(renderer, scene, initialMeta.biomePreset, {
    clouds: true,
    radius: 640,
    cloudCount: 40,
    cloudMinY: 165,
    cloudMaxY: 235,
    cloudSpread: 540,
  });

  const shadowRig = createShadowSunRig(scene, quality.tier, {
    renderer,
    frustumRadius: 42,
    lightDistance: 80,
    lookAhead: 10,
    enabled: true,
  });

  let planarManager = createDirectionalPlanarManager(renderer, quality.tier);
  const tireVfx = createTireVfxPool(scene, quality.tier);
  const postPipeline = createRealismPostPipeline(renderer, scene, camera, {
    tier: quality.tier,
    gradePreset: initialMeta.gradePreset,
    threshold: 1.4,
    bloomStrength: initialMeta.bloomStrength,
    ssaoEnabled: true,
    fxaaEnabled: true,
    ssaoStrength: initialMeta.ssaoStrength,
    ssaoRadius: initialMeta.ssaoRadius,
    aerialStrength: initialMeta.aerialStrength,
    aerialColor: initialMeta.aerialColor,
    aerialStart: initialMeta.aerialStart,
    aerialEnd: initialMeta.aerialEnd,
  });

  let track = null;
  let playerKart = null;
  let rivalKarts = [];
  let rivalTagEls = [];
  let physics = null;
  let stuntCardTimer = 0;
  let feedItems = [];
  let touchForced = null;
  let showcaseAngle = 0.55;
  let totalTime = 0;
  let lastFrameTs = 0;
  let contextLost = false;
  let camPosSmooth = new THREE.Vector3(0, 6, 12);
  let camLookSmooth = new THREE.Vector3(0, 1.5, 0);
  let camFovSmooth = 62;
  let hudSyncTimer = 0;

  const keys = Object.create(null);
  const touchInput = {
    left: false,
    right: false,
    surge: false,
    brake: false,
    stunt: false,
    shield: false,
  };
  let analogSteer = 0;

  function pushFeed(text) {
    feedItems.unshift({ text, ttl: 2.3 });
    if (feedItems.length > 3) feedItems.length = 3;
    renderFeed();
  }

  function renderFeed() {
    if (!dom.hudFeed) return;
    dom.hudFeed.innerHTML = '';
    for (let i = 0; i < feedItems.length; i += 1) {
      const el = document.createElement('div');
      el.className = 'hud-feed-item';
      el.textContent = feedItems[i].text;
      dom.hudFeed.appendChild(el);
    }
  }

  function setStuntCard(badge, name, sub, stateClass = '', holdSec = 2.0) {
    if (!dom.stuntCard) return;
    dom.stuntBadge.textContent = badge;
    dom.stuntName.textContent = name;
    dom.stuntSub.textContent = sub;
    dom.stuntCard.classList.remove('is-hidden', 'is-air', 'is-pro', 'is-bail');
    if (stateClass) dom.stuntCard.classList.add(stateClass);
    stuntCardTimer = holdSec;
  }

  function hideStuntCard() {
    if (!dom.stuntCard) return;
    dom.stuntCard.classList.add('is-hidden');
  }

  function syncModalBodyClass() {
    const anyOpen =
      (dom.startModal && !dom.startModal.hidden) ||
      (dom.pauseModal && !dom.pauseModal.hidden) ||
      (dom.finishModal && !dom.finishModal.hidden);
    document.body.classList.toggle('modal-open', Boolean(anyOpen));
    const inRace = physics && (physics.getPhase() === 'racing' || physics.getPhase() === 'countdown');
    if (dom.btnPause) dom.btnPause.hidden = !inRace || anyOpen;
    if (dom.btnRestart) dom.btnRestart.hidden = !inRace || anyOpen;
  }

  function syncMuteUi() {
    const muted = audio.isMuted();
    if (dom.btnMute) dom.btnMute.setAttribute('aria-pressed', String(muted));
    if (dom.iconSndOn) dom.iconSndOn.hidden = muted;
    if (dom.iconSndOff) dom.iconSndOff.hidden = !muted;
  }

  function syncTouchUi() {
    const isTouch = Boolean(window.GamesParkLandscape && window.GamesParkLandscape.isTouchDevice());
    const show = touchForced !== null ? touchForced : isTouch;
    if (dom.touchControls) {
      dom.touchControls.classList.toggle('is-visible', show);
      dom.touchControls.classList.toggle('is-forced-off', touchForced === false);
    }
    document.body.classList.toggle('touch-forced-on', touchForced === true);
    document.body.classList.toggle('touch-forced-off', touchForced === false);
    if (dom.btnTouchToggle) {
      dom.btnTouchToggle.setAttribute('aria-pressed', String(show));
    }
  }

  function syncGarageStatsUi() {
    const spec = getRacerSpec(selectedRacerId);
    if (dom.racerTagline) dom.racerTagline.textContent = spec.tagline;
    if (dom.statSpeed) dom.statSpeed.style.width = `${spec.stats.speed}%`;
    if (dom.statStunt) dom.statStunt.style.width = `${spec.stats.stunt}%`;
    if (dom.statBoost) dom.statBoost.style.width = `${spec.stats.boost}%`;

    if (dom.racerGrid) {
      const cards = dom.racerGrid.querySelectorAll('[data-racer]');
      for (let i = 0; i < cards.length; i += 1) {
        const active = cards[i].getAttribute('data-racer') === selectedRacerId;
        cards[i].classList.toggle('is-active', active);
        cards[i].setAttribute('aria-checked', String(active));
      }
    }

    if (dom.trackPills) {
      const pills = dom.trackPills.querySelectorAll('[data-track]');
      for (let i = 0; i < pills.length; i += 1) {
        const active = pills[i].getAttribute('data-track') === selectedTrackOption;
        pills[i].classList.toggle('is-active', active);
        pills[i].setAttribute('aria-checked', String(active));
      }
    }

    if (dom.modePills) {
      const pills = dom.modePills.querySelectorAll('[data-mode]');
      for (let i = 0; i < pills.length; i += 1) {
        const active = pills[i].getAttribute('data-mode') === selectedMode;
        pills[i].classList.toggle('is-active', active);
        pills[i].setAttribute('aria-checked', String(active));
      }
    }

    if (dom.readyBestScore) dom.readyBestScore.textContent = saveData.bestScore.toLocaleString();
    if (dom.readyBestCombo) dom.readyBestCombo.textContent = saveData.bestStuntCombo.toLocaleString();
    if (dom.readyStars) dom.readyStars.textContent = String(saveData.totalStars);
    if (dom.readyCups) dom.readyCups.textContent = String(saveData.cupsWon);
    if (dom.btnCam) dom.btnCam.textContent = CAM_LABELS[camMode] || 'CAM: CHASE';
  }

  function applyTrackAtmosphere(meta) {
    env.setPreset(meta.biomePreset, 1);
    env.setIntensity(meta.envIntensity !== undefined ? meta.envIntensity : 0.75);
    env.setSkyVisible(fxState.sky);
    scene.fog.color.setHex(meta.fogColor);
    scene.fog.density = meta.fogDensity;
    shadowRig.setSunDir(meta.sunDir);
    shadowRig.setColors({
      sun: meta.sunColor,
      sunIntensity: meta.sunIntensity,
      hemiSky: meta.hemiSky,
      hemiGround: meta.hemiGround,
      hemiIntensity: meta.hemiIntensity,
      ambient: meta.ambientColor,
      ambientIntensity: meta.ambientIntensity,
    });
    postPipeline.setGradePreset(meta.gradePreset);
    if (typeof postPipeline.setAerialPerspective === 'function') {
      postPipeline.setAerialPerspective({
        strength: meta.aerialStrength,
        color: meta.aerialColor,
        start: meta.aerialStart,
        end: meta.aerialEnd,
      });
    }
    if (playerKart) {
      playerKart.setHeadlightIntensity(fxState.volumetric ? meta.headlightIntensity : 0);
    }
  }

  function applyFxState() {
    if (track) {
      track.setPbrEnabled(fxState.pbr);
      track.setVolumetricEnabled(fxState.volumetric);
      track.setPlanarEnabled(fxState.water);
    }
    if (playerKart) {
      playerKart.setPbrEnabled(fxState.pbr);
      playerKart.setContactAoVisible(fxState.shadows);
      const meta = getTrackMeta(activeTrackId);
      playerKart.setHeadlightIntensity(fxState.volumetric ? meta.headlightIntensity : 0);
    }
    for (let i = 0; i < rivalKarts.length; i += 1) {
      rivalKarts[i].setPbrEnabled(fxState.pbr);
      rivalKarts[i].setContactAoVisible(fxState.shadows);
      rivalKarts[i].setHeadlightIntensity(fxState.volumetric ? 0.2 : 0);
    }
    env.setSkyVisible(fxState.sky);
    shadowRig.setEnabled(fxState.shadows);
    planarManager.setEnabled(fxState.water);
    tireVfx.setEnabled(fxState.dust);
    postPipeline.setBloomEnabled(fxState.bloom);
    postPipeline.setMotionEnabled(fxState.motion);
    postPipeline.setColorGradingEnabled(fxState.motion);
    postPipeline.setSunShaftsEnabled(fxState.volumetric);
    if (typeof postPipeline.setSsaoEnabled === 'function') {
      postPipeline.setSsaoEnabled(fxState.shadows);
    }
    if (typeof postPipeline.setFxaaEnabled === 'function') {
      postPipeline.setFxaaEnabled(true);
    }
  }

  function clearRivalTags() {
    if (dom.nametagLayer) dom.nametagLayer.innerHTML = '';
    rivalTagEls = [];
  }

  function rebuildKartsAndPhysics(startPhase = 'garage', opts = {}) {
    if (playerKart) {
      scene.remove(playerKart.group);
      playerKart.dispose();
    }
    for (let i = 0; i < rivalKarts.length; i += 1) {
      scene.remove(rivalKarts[i].group);
      rivalKarts[i].dispose();
    }
    rivalKarts = [];
    clearRivalTags();
    tireVfx.clear();

    playerKart = createToyKart(selectedRacerId, { isPlayer: true });
    scene.add(playerKart.group);

    physics = createStuntRacePhysics({
      track,
      racerId: selectedRacerId,
      mode: selectedMode,
      tireVfx,
      audio,
      onEvent: handlePhysicsEvent,
    });

    for (let i = 0; i < physics.rivals.length; i += 1) {
      const r = physics.rivals[i];
      const rk = createToyKart(r.id, { isPlayer: false });
      scene.add(rk.group);
      rivalKarts.push(rk);

      if (dom.nametagLayer) {
        const tag = document.createElement('div');
        tag.className = 'rival-tag';
        tag.textContent = `${r.name.toUpperCase()} · ${r.species.toUpperCase()}`;
        tag.style.borderColor = `#${new THREE.Color(r.spec.paintHex).getHexString()}`;
        tag.hidden = true;
        dom.nametagLayer.appendChild(tag);
        rivalTagEls.push(tag);
      }
    }

    physics.resetToStart(startPhase, opts);
    syncKartTransformsFromPhysics(0.016);
    playerKart.resetScarf();
    applyFxState();
  }

  function rebuildWorldForTrack(trackId, startPhase = 'garage', opts = {}) {
    activeTrackId = TRACK_ORDER.includes(trackId) ? trackId : TRACK_ORDER[0];
    if (track) {
      scene.remove(track.group);
      track.dispose();
      track = null;
    }
    if (planarManager) {
      planarManager.dispose();
    }
    planarManager = createDirectionalPlanarManager(renderer, quality.tier);

    track = createHouseTrack(activeTrackId, { planarManager, qualityTier: quality.tier });
    scene.add(track.group);
    applyTrackAtmosphere(track.meta);
    rebuildKartsAndPhysics(startPhase, opts);

    if (dom.hudTrackBadge) {
      const prefix =
        selectedTrackOption === 'grand-prix'
          ? `GP ${grandPrixRound + 1}/3`
          : selectedMode === 'stunt'
            ? 'STUNT'
            : 'SPRINT';
      dom.hudTrackBadge.textContent = `${prefix} · ${track.meta.badgePrefix}`;
    }
  }

  function handlePhysicsEvent(type, payload) {
    if (type === 'countdown') {
      if (dom.countdown) {
        if (payload.step === 'go') {
          dom.countdown.textContent = 'GO!';
          dom.countdown.classList.add('is-go');
          dom.countdown.hidden = false;
          setTimeout(() => {
            if (dom.countdown && dom.countdown.textContent === 'GO!') {
              dom.countdown.hidden = true;
            }
          }, 720);
        } else {
          dom.countdown.textContent = String(payload.step);
          dom.countdown.classList.remove('is-go');
          dom.countdown.hidden = false;
          setStuntCard('START GRID', 'PERFECT LAUNCH', 'HOLD GAS RIGHT ON GO!', '', 1.6);
        }
      }
    } else if (type === 'perfect-launch') {
      setStuntCard('START BONUS', 'PERFECT LAUNCH!', `+${payload.bonus} PTS · TURBO SURGE`, 'is-pro', 1.8);
      pushFeed(`PERFECT LAUNCH +${payload.bonus}`);
    } else if (type === 'airborne') {
      setStuntCard('AIRBORNE', 'PULL A STUNT!', 'W/S FLIP · A/D ROLL · SPACE NO HANDS', 'is-air', 2.2);
    } else if (type === 'stunt-trick') {
      setStuntCard(
        `STUNT CHAIN ×${payload.chain}`,
        payload.name,
        `POTENTIAL +${payload.points.toLocaleString()} PTS`,
        'is-air',
        2.4
      );
    } else if (type === 'pro-landing') {
      setStuntCard(
        `COMBO ×${payload.combo}`,
        `PRO LANDING +${payload.award.toLocaleString()}`,
        'OVERDRIVE REFILLED!',
        'is-pro',
        2.1
      );
      pushFeed(`PRO LANDING +${payload.award}`);
    } else if (type === 'bail') {
      setStuntCard('OOPS!', 'TUMBLED BAIL!', 'LAND UPRIGHT TO BANK COMBO', 'is-bail', 1.7);
    } else if (type === 'drift-boost') {
      pushFeed(`DRIFT BOOST +${payload.points}`);
    } else if (type === 'speed-strip') {
      pushFeed(`SPEED STRIP +${payload.points}`);
    } else if (type === 'pit-repair') {
      pushFeed('PIT CREW + OVERDRIVE FULL!');
    } else if (type === 'star') {
      if (payload.streak >= 3) {
        pushFeed(`★ STAR STREAK ×${payload.streak} +${payload.points}`);
      }
    } else if (type === 'shield') {
      if (playerKart) playerKart.setShieldActive(payload.active, payload.active ? 1.0 : 0);
      if (payload.active) pushFeed('BUBBLE SHIELD ONLINE');
    } else if (type === 'shield-deflect') {
      if (playerKart) playerKart.setShieldActive(true, 1.0);
      pushFeed(`SHIELD DEFLECT +${payload.points}`);
    } else if (type === 'hazard-hit') {
      pushFeed(`OUCH! ${payload.hazard}`);
    } else if (type === 'feed') {
      pushFeed(payload.text);
    } else if (type === 'finish') {
      handleRaceFinish(payload);
    }
  }

  function handleRaceFinish(result) {
    const isGp = selectedTrackOption === 'grand-prix';
    const hasNextGpTrack = isGp && grandPrixRound < TRACK_ORDER.length - 1;

    if (isGp) {
      grandPrixScore += result.score;
      grandPrixStars += result.stars;
      grandPrixTimeMs += result.timeMs;
      grandPrixBestCombo = Math.max(grandPrixBestCombo, result.bestStuntCombo);
      grandPrixBestChain = Math.max(grandPrixBestChain, result.bestStuntChain);
    }

    const prevBest = saveData.bestScore;
    const saved = recordRun({
      trackId: isGp && !hasNextGpTrack ? 'grand-prix' : activeTrackId,
      racerId: selectedRacerId,
      mode: selectedMode,
      score: isGp && !hasNextGpTrack ? grandPrixScore : result.score,
      timeMs: isGp && !hasNextGpTrack ? grandPrixTimeMs : result.timeMs,
      stars: result.stars,
      stuntCombo: isGp && !hasNextGpTrack ? grandPrixBestCombo : result.bestStuntCombo,
      stuntChain: isGp && !hasNextGpTrack ? grandPrixBestChain : result.bestStuntChain,
      position: result.position,
      won: result.position === 1,
      cupWon: isGp && !hasNextGpTrack && result.position <= 2,
      completed: true,
    });
    saveData = saved;
    syncGarageStatsUi();

    const finalScore = isGp && !hasNextGpTrack ? grandPrixScore : result.score;
    const isNewRecord = finalScore > prevBest && finalScore > 0;
    const won = result.position === 1;

    if (dom.finishTrophy) {
      dom.finishTrophy.textContent = won ? '🏆' : result.position === 2 ? '🥈' : result.position === 3 ? '🥉' : '🏁';
    }
    if (dom.finishKicker) {
      dom.finishKicker.textContent = isGp
        ? `GRAND PRIX ROUND ${grandPrixRound + 1}/3 · ${track.meta.badgePrefix}`
        : `CHECKERED FLAG · ${track.meta.badgePrefix}`;
    }
    if (dom.finishTitle) {
      if (isGp && !hasNextGpTrack && result.position <= 2) {
        dom.finishTitle.textContent = 'HOUSE CUP CHAMPION!';
      } else {
        dom.finishTitle.textContent = `${formatOrdinal(result.position).toUpperCase()} PLACE ${won ? 'TROPHY!' : 'FINISH'}`;
      }
    }
    if (dom.finishSub) {
      dom.finishSub.textContent = won
        ? `Spotless run across ${track.meta.roomLabel} with ${getRacerSpec(selectedRacerId).name}!`
        : `${getRacerSpec(selectedRacerId).name} crossed the giant checkered flag! Pull mid-air flips for extra Overdrive.`;
    }
    if (dom.finishPos) dom.finishPos.textContent = `${formatOrdinal(result.position)} / 4`;
    if (dom.finishTime) dom.finishTime.textContent = formatTimeMs(result.timeMs);
    if (dom.finishScore) dom.finishScore.textContent = finalScore.toLocaleString();
    if (dom.finishStunts) dom.finishStunts.textContent = result.bestStuntCombo.toLocaleString();
    if (dom.finishStars) dom.finishStars.textContent = String(result.stars);
    if (dom.finishRecord) dom.finishRecord.hidden = !isNewRecord;
    if (dom.btnNextTrack) dom.btnNextTrack.hidden = !hasNextGpTrack;
    if (dom.finishModal) dom.finishModal.hidden = false;
    syncModalBodyClass();
  }

  function syncKartTransformsFromPhysics(dt) {
    if (!physics || !playerKart) return;
    const snap = physics.getSnapshot();
    const sAudit = snap.suspension;

    playerKart.group.position.copy(snap.worldPos);
    playerKart.group.rotation.set(0, snap.yaw + snap.slipAngle, 0);
    playerKart.setShieldActive(snap.shieldActive, snap.shieldPulseFlash);
    playerKart.update(dt, {
      speed: snap.phase === 'garage' ? 14 : snap.speed,
      steer: snap.steer,
      slipAngle: snap.slipAngle,
      heave: sAudit.heave,
      pitch: sAudit.pitch + snap.roadSlope * 0.5,
      roll: sAudit.roll,
      airPitch: snap.airPitch,
      airRoll: snap.airRoll,
      airYaw: snap.airYaw,
      airHeight: snap.airHeight,
      groundY: snap.groundY,
      overdrive: snap.overdrive,
      braking: snap.braking,
      noHands: snap.noHands,
      wheelBounces: sAudit.wheelBounces,
    });

    for (let i = 0; i < physics.rivals.length; i += 1) {
      const r = physics.rivals[i];
      const rk = rivalKarts[i];
      if (!rk) continue;
      rk.group.position.copy(r.worldPos);
      rk.group.rotation.set(0, r.yaw, 0);
      rk.update(dt, {
        speed: r.speed,
        steer: r.steer,
        airPitch: r.airPitch,
        airHeight: r.airHeight,
        groundY: r.groundY,
        overdrive: r.overdrive,
      });
    }
  }

  const _fwdVec = new THREE.Vector3();
  const _rightVec = new THREE.Vector3();
  const _desiredCamPos = new THREE.Vector3();
  const _desiredLook = new THREE.Vector3();
  const _sideShift = new THREE.Vector3();
  const _projPos = new THREE.Vector3();

  function updateCamera(dt, snap, instant = false) {
    if (!playerKart) return;
    const p = snap.worldPos;
    const yaw = snap.yaw;
    _fwdVec.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    _rightVec.set(Math.cos(yaw), 0, -Math.sin(yaw));

    if (snap.phase === 'garage') {
      showcaseAngle += dt * 0.38;
      const dist = 6.2;
      const cx = p.x + Math.sin(showcaseAngle) * dist;
      const cz = p.z + Math.cos(showcaseAngle) * dist;
      const cy = p.y + 2.35;
      camera.position.set(cx, cy, cz);
      _desiredLook.set(p.x, p.y + 1.05, p.z);
      _sideShift.subVectors(_desiredLook, camera.position).cross(THREE.Object3D.DEFAULT_UP).normalize();
      _desiredLook.addScaledVector(_sideShift, -1.65);
      camera.lookAt(_desiredLook);
      if (Math.abs(camera.fov - 52) > 0.1) {
        camera.fov = 52;
        camera.updateProjectionMatrix();
      }
      camPosSmooth.copy(camera.position);
      camLookSmooth.copy(_desiredLook);
      return;
    }

    const airLift = snap.airHeight * 0.55;
    let targetFov = 62 + snap.speedRatio * 14 + snap.overdrive * 7;

    if (camMode === 'low') {
      _desiredCamPos
        .copy(p)
        .addScaledVector(_fwdVec, -5.8)
        .addScaledVector(_rightVec, snap.slipAngle * 2.2);
      _desiredCamPos.y = p.y + 1.75 + airLift * 0.6;
      _desiredLook.copy(p).addScaledVector(_fwdVec, 11).setY(p.y + 1.35 + airLift * 0.4);
      targetFov += 4;
    } else if (camMode === 'hood') {
      _desiredCamPos.copy(p).addScaledVector(_fwdVec, 0.25);
      _desiredCamPos.y = p.y + 2.05;
      _desiredLook.copy(p).addScaledVector(_fwdVec, 18).setY(p.y + 1.5);
      targetFov += 6;
    } else if (camMode === 'orbit') {
      _desiredCamPos
        .copy(p)
        .addScaledVector(_fwdVec, -7.8)
        .addScaledVector(_rightVec, 4.4 + snap.slipAngle * 2.6);
      _desiredCamPos.y = p.y + 3.4 + airLift;
      _desiredLook.copy(p).addScaledVector(_fwdVec, 6.5).setY(p.y + 1.3 + airLift * 0.5);
    } else {
      _desiredCamPos
        .copy(p)
        .addScaledVector(_fwdVec, -7.4 - snap.overdrive * 1.1)
        .addScaledVector(_rightVec, snap.slipAngle * 2.8);
      _desiredCamPos.y = p.y + 3.55 + airLift * 0.72;
      _desiredLook.copy(p).addScaledVector(_fwdVec, 10.5).setY(p.y + 1.45 + airLift * 0.45);
    }

    const shouldSnap = instant || camPosSmooth.distanceToSquared(_desiredCamPos) > 784;
    if (shouldSnap) {
      camPosSmooth.copy(_desiredCamPos);
      camLookSmooth.copy(_desiredLook);
    } else {
      const posAlpha = 1 - Math.exp(-8.5 * dt);
      const lookAlpha = 1 - Math.exp(-12.0 * dt);
      camPosSmooth.lerp(_desiredCamPos, posAlpha);
      camLookSmooth.lerp(_desiredLook, lookAlpha);
    }
    camera.position.copy(camPosSmooth);
    camera.lookAt(camLookSmooth);

    camFovSmooth = shouldSnap ? targetFov : camFovSmooth + (targetFov - camFovSmooth) * Math.min(1, dt * 6);
    if (Math.abs(camera.fov - camFovSmooth) > 0.05) {
      camera.fov = camFovSmooth;
      camera.updateProjectionMatrix();
    }
  }

  function updateRivalNametags(snap) {
    if (!dom.nametagLayer || snap.phase !== 'racing') {
      for (let i = 0; i < rivalTagEls.length; i += 1) {
        rivalTagEls[i].hidden = true;
      }
      return;
    }
    const stage = window.GamesParkLandscape
      ? window.GamesParkLandscape.getStageSize(worldEl)
      : { width: worldEl.clientWidth || window.innerWidth, height: worldEl.clientHeight || window.innerHeight };

    for (let i = 0; i < physics.rivals.length; i += 1) {
      const r = physics.rivals[i];
      const tag = rivalTagEls[i];
      if (!tag) continue;
      _projPos.set(r.worldPos.x, r.worldPos.y + 2.35, r.worldPos.z);
      const dist = camera.position.distanceTo(_projPos);
      _projPos.project(camera);
      const visible = _projPos.z >= -1 && _projPos.z <= 1 && dist > 3.5 && dist < 85;
      tag.hidden = !visible;
      if (visible) {
        const sx = (_projPos.x * 0.5 + 0.5) * stage.width;
        const sy = (-_projPos.y * 0.5 + 0.5) * stage.height;
        tag.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`;
      }
    }
  }

  function updateHud(dt, snap) {
    if (stuntCardTimer > 0) {
      stuntCardTimer -= dt;
      if (stuntCardTimer <= 0 && !snap.airborne) {
        hideStuntCard();
      }
    }

    if (feedItems.length > 0) {
      let changed = false;
      for (let i = feedItems.length - 1; i >= 0; i -= 1) {
        feedItems[i].ttl -= dt;
        if (feedItems[i].ttl <= 0) {
          feedItems.splice(i, 1);
          changed = true;
        }
      }
      if (changed) renderFeed();
    }

    hudSyncTimer += dt;
    if (hudSyncTimer < 0.04) return;
    hudSyncTimer = 0;

    if (dom.hudPos) dom.hudPos.textContent = `${formatOrdinal(snap.position)} / 4`;
    if (dom.hudStars) dom.hudStars.textContent = String(snap.stars);
    if (dom.hudScore) dom.hudScore.textContent = snap.score.toLocaleString();
    if (dom.hudTimer) dom.hudTimer.textContent = formatTimeMs(snap.raceTimeMs);
    if (dom.hudProgressFill) dom.hudProgressFill.style.width = `${(snap.progress * 100).toFixed(1)}%`;

    if (dom.hudObjective) {
      dom.hudObjective.classList.remove('is-duel', 'is-stunt');
      if (selectedMode === 'stunt') {
        dom.hudObjective.classList.add('is-stunt');
        dom.hudObjective.textContent = `STUNT RUN · CHAIN TRICKS (×${Math.max(1, snap.stuntCombo)})`;
      } else if (snap.duelRival) {
        dom.hudObjective.classList.add('is-duel');
        dom.hudObjective.textContent = snap.duelRival.ahead
          ? `DUEL · BEAT ${snap.duelRival.name.toUpperCase()}`
          : `DUEL · HOLD LEAD VS ${snap.duelRival.name.toUpperCase()}`;
      } else {
        dom.hudObjective.textContent = `SPRINT · ${track.meta.roomLabel.toUpperCase()}`;
      }
    }

    if (dom.hazardBanner) {
      const hz = snap.activeHazard;
      dom.hazardBanner.hidden = !hz || snap.phase !== 'racing';
      if (hz && snap.phase === 'racing') {
        dom.hazardBanner.classList.remove('is-cat', 'is-train', 'is-wagon');
        dom.hazardBanner.classList.add(hz.type === 'cat' ? 'is-cat' : hz.type === 'train' ? 'is-train' : 'is-wagon');
        if (dom.hazardIcon) dom.hazardIcon.textContent = hz.type === 'cat' ? '🐾' : hz.type === 'train' ? '🚂' : '⚠';
        if (dom.hazardText) dom.hazardText.textContent = hz.label;
      }
    }

    if (dom.hudNitroFill) {
      dom.hudNitroFill.style.width = `${Math.round(snap.nitro)}%`;
      dom.hudNitroFill.classList.toggle('is-surge', snap.overdriveActive);
    }
    if (dom.hudNitroVal) dom.hudNitroVal.textContent = `${Math.round(snap.nitro)}%`;

    if (dom.hudShieldStatus && dom.hudShieldText) {
      dom.hudShieldStatus.classList.remove('is-ready', 'is-active', 'is-cooling');
      if (snap.shieldActive) {
        dom.hudShieldStatus.classList.add('is-active');
        dom.hudShieldText.textContent = `SHIELD ACTIVE ${snap.shieldTimer.toFixed(1)}S`;
      } else if (snap.shieldReady) {
        dom.hudShieldStatus.classList.add('is-ready');
        dom.hudShieldText.textContent = 'BUBBLE SHIELD READY';
      } else {
        dom.hudShieldStatus.classList.add('is-cooling');
        dom.hudShieldText.textContent = `SHIELD ${Math.ceil(snap.shieldCooldown)}S`;
      }
    }

    if (dom.hudSpeed) dom.hudSpeed.textContent = String(snap.speedKmh);
    if (dom.speedoCard) dom.speedoCard.classList.toggle('is-overdrive', snap.overdrive > 0);
    if (dom.hudBoostTag) {
      dom.hudBoostTag.classList.remove('is-overdrive', 'is-drift', 'is-air');
      if (snap.airborne) {
        dom.hudBoostTag.classList.add('is-air');
        dom.hudBoostTag.textContent = 'AIRBORNE · STUNT!';
      } else if (snap.overdrive > 0) {
        dom.hudBoostTag.classList.add('is-overdrive');
        dom.hudBoostTag.textContent = 'SURGE OVERDRIVE';
      } else if (snap.isDrifting) {
        dom.hudBoostTag.classList.add('is-drift');
        dom.hudBoostTag.textContent = 'DRIFT CHARGE';
      } else {
        const gear = Math.max(1, Math.min(5, Math.ceil(snap.speedKmh / 42)));
        dom.hudBoostTag.textContent = `GEAR ${gear} · CRUISE`;
      }
    }
  }

  function collectInput() {
    const isTouch = Boolean(
      touchForced === true ||
        (touchForced !== false && window.GamesParkLandscape && window.GamesParkLandscape.isTouchDevice())
    );
    const keySteer =
      (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
    const btnSteer = (touchInput.right ? 1 : 0) - (touchInput.left ? 1 : 0);
    let steer = keySteer;
    if (Math.abs(analogSteer) > 0.08) steer = analogSteer;
    else if (btnSteer !== 0) steer = btnSteer;

    const airborne = Boolean(physics && physics.player.airborne);
    const keyGas = Boolean(keys.ArrowUp || keys.KeyW);
    const keyBrake = Boolean(keys.ArrowDown || keys.KeyS);
    const gas = keyGas || (isTouch && !touchInput.brake);
    const brake = keyBrake || touchInput.brake;
    const surge = Boolean(keys.ShiftLeft || keys.ShiftRight || (!airborne && keys.Space) || touchInput.surge);
    const stunt = Boolean(keys.KeyX || keys.KeyF || (airborne && (keys.Space || keys.KeyE)) || touchInput.stunt);
    const shield = Boolean(keys.KeyQ || (!airborne && keys.KeyE) || touchInput.shield);

    return {
      gas,
      brake,
      steer,
      surge,
      stunt,
      shield,
      airUp: keyGas,
      airDown: keyBrake,
      airLeft: Boolean(keys.ArrowLeft || keys.KeyA || touchInput.left),
      airRight: Boolean(keys.ArrowRight || keys.KeyD || touchInput.right),
    };
  }

  function startRace(opts = {}) {
    audio.unlock();
    if (opts.racerId && VALID_RACERS.includes(opts.racerId)) {
      selectedRacerId = opts.racerId;
    }
    if (opts.trackId && VALID_TRACKS.includes(opts.trackId)) {
      selectedTrackOption = opts.trackId;
    }
    if (opts.mode && VALID_MODES.includes(opts.mode)) {
      selectedMode = opts.mode;
    }

    if (!opts.keepGrandPrix) {
      grandPrixRound = 0;
      grandPrixScore = 0;
      grandPrixStars = 0;
      grandPrixTimeMs = 0;
      grandPrixBestCombo = 0;
      grandPrixBestChain = 0;
    }

    const nextTrack =
      selectedTrackOption === 'grand-prix'
        ? TRACK_ORDER[grandPrixRound] || TRACK_ORDER[0]
        : selectedTrackOption;

    savePrefs({
      racerId: selectedRacerId,
      trackId: selectedTrackOption,
      mode: selectedMode,
      camMode,
      muted: audio.isMuted(),
    });

    if (dom.startModal) dom.startModal.hidden = true;
    if (dom.pauseModal) dom.pauseModal.hidden = true;
    if (dom.finishModal) dom.finishModal.hidden = true;
    stuntCardTimer = 0;
    hideStuntCard();
    feedItems = [];
    renderFeed();

    rebuildWorldForTrack(nextTrack, 'countdown', { skipCountdown: Boolean(opts.skipCountdown) });
    updateCamera(0.016, physics.getSnapshot(), true);
    syncModalBodyClass();
    audio.setPaused(false);
    return physics.getSnapshot();
  }

  function returnToGarage() {
    if (dom.pauseModal) dom.pauseModal.hidden = true;
    if (dom.finishModal) dom.finishModal.hidden = true;
    if (dom.startModal) dom.startModal.hidden = false;
    if (dom.countdown) dom.countdown.hidden = true;
    if (dom.hazardBanner) dom.hazardBanner.hidden = true;
    hideStuntCard();
    if (physics) physics.resetToStart('garage');
    audio.setPaused(true);
    syncGarageStatsUi();
    syncModalBodyClass();
  }

  function setPaused(wantPaused) {
    if (!physics) return;
    const cur = physics.getPhase();
    if (wantPaused && (cur === 'racing' || cur === 'countdown')) {
      physics.setPhase('paused');
      if (dom.pauseModal) dom.pauseModal.hidden = false;
      audio.setPaused(true);
      syncModalBodyClass();
    } else if (!wantPaused && cur === 'paused') {
      physics.setPhase('racing');
      if (dom.pauseModal) dom.pauseModal.hidden = true;
      audio.setPaused(false);
      syncModalBodyClass();
    }
  }

  function selectRacer(id) {
    if (!VALID_RACERS.includes(id)) return selectedRacerId;
    selectedRacerId = id;
    savePrefs({ racerId: selectedRacerId });
    syncGarageStatsUi();
    if (physics && physics.getPhase() === 'garage') {
      rebuildKartsAndPhysics('garage');
    }
    return selectedRacerId;
  }

  function selectTrack(id) {
    if (!VALID_TRACKS.includes(id)) return selectedTrackOption;
    selectedTrackOption = id;
    grandPrixRound = 0;
    const nextTrack = id === 'grand-prix' ? TRACK_ORDER[0] : id;
    savePrefs({ trackId: selectedTrackOption });
    syncGarageStatsUi();
    const curPhase = physics ? physics.getPhase() : 'garage';
    rebuildWorldForTrack(nextTrack, curPhase === 'racing' ? 'racing' : 'garage', {
      skipCountdown: curPhase === 'racing',
    });
    return selectedTrackOption;
  }

  function selectMode(mode) {
    if (!VALID_MODES.includes(mode)) return selectedMode;
    selectedMode = mode;
    savePrefs({ mode: selectedMode });
    syncGarageStatsUi();
    return selectedMode;
  }

  const fxHud = createFxToggleHud(dom.fxHudAnchor, FX_LAYERS, (next) => {
    Object.assign(fxState, next);
    applyFxState();
  });

  function setFxLayer(id, on) {
    if (!(id in fxState)) return false;
    fxState[id] = Boolean(on);
    if (fxHud && fxHud.state) {
      fxHud.state[id] = fxState[id];
      const pill = dom.fxHudAnchor.querySelector(`[data-gp-fx-toggle="${id}"]`);
      if (pill) {
        pill.classList.toggle('is-on', fxState[id]);
        const stEl = pill.querySelector('.gp-fx-pill-state');
        if (stEl) stEl.textContent = fxState[id] ? 'ON' : 'OFF';
      }
      const activeCnt = FX_LAYERS.filter((l) => fxState[l.id]).length;
      const hdr = dom.fxHudAnchor.querySelector('[data-gp-fx-toggle="drawer"]');
      if (hdr) hdr.innerHTML = `<span class="gp-fx-dot"></span><span>FX Layers (${activeCnt}/${FX_LAYERS.length})</span>`;
    }
    applyFxState();
    return true;
  }

  function setFxAll(on) {
    const val = Boolean(on);
    if (fxHud && typeof fxHud.setAll === 'function') {
      fxHud.setAll(val);
    } else {
      for (let i = 0; i < FX_LAYERS.length; i += 1) {
        fxState[FX_LAYERS[i].id] = val;
      }
      applyFxState();
    }
    return { ...fxState };
  }

  function resize() {
    const stage = window.GamesParkLandscape
      ? window.GamesParkLandscape.getStageSize(worldEl)
      : { width: worldEl.clientWidth || window.innerWidth, height: worldEl.clientHeight || window.innerHeight };
    const w = Math.max(2, Math.floor(stage.width));
    const h = Math.max(2, Math.floor(stage.height));
    const dpr = Math.min(window.devicePixelRatio || 1, quality.dprCap || 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    postPipeline.setSize(w, h, dpr);
    if (planarManager) planarManager.resize(w * dpr, h * dpr);
  }

  function bindUi() {
    if (dom.racerGrid) {
      dom.racerGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-racer]');
        if (!btn) return;
        audio.unlock();
        audio.playUiClick();
        selectRacer(btn.getAttribute('data-racer'));
      });
    }

    if (dom.trackPills) {
      dom.trackPills.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-track]');
        if (!btn) return;
        audio.unlock();
        audio.playUiClick();
        selectTrack(btn.getAttribute('data-track'));
      });
    }

    if (dom.modePills) {
      dom.modePills.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-mode]');
        if (!btn) return;
        audio.unlock();
        audio.playUiClick();
        selectMode(btn.getAttribute('data-mode'));
      });
    }

    if (dom.btnStart) {
      dom.btnStart.addEventListener('click', () => {
        audio.unlock();
        audio.playUiClick();
        startRace();
      });
    }

    if (dom.btnCam) {
      dom.btnCam.addEventListener('click', () => {
        audio.playUiClick();
        const nextIdx = (CAM_MODES.indexOf(camMode) + 1) % CAM_MODES.length;
        camMode = CAM_MODES[nextIdx];
        savePrefs({ camMode });
        dom.btnCam.textContent = CAM_LABELS[camMode];
      });
    }

    if (dom.btnMute) {
      dom.btnMute.addEventListener('click', () => {
        audio.unlock();
        const next = !audio.isMuted();
        audio.setMuted(next);
        savePrefs({ muted: next });
        syncMuteUi();
      });
    }

    if (dom.btnTouchToggle) {
      dom.btnTouchToggle.addEventListener('click', () => {
        audio.playUiClick();
        const curShown = dom.touchControls && dom.touchControls.classList.contains('is-visible');
        touchForced = !curShown;
        syncTouchUi();
      });
    }

    if (dom.btnPause) {
      dom.btnPause.addEventListener('click', () => {
        audio.playUiClick();
        setPaused(true);
      });
    }
    if (dom.btnResume) {
      dom.btnResume.addEventListener('click', () => {
        audio.playUiClick();
        setPaused(false);
      });
    }

    const doRestart = () => {
      audio.playUiClick();
      startRace({ keepGrandPrix: selectedTrackOption === 'grand-prix' });
    };
    if (dom.btnRestart) dom.btnRestart.addEventListener('click', doRestart);
    if (dom.btnPauseRestart) dom.btnPauseRestart.addEventListener('click', doRestart);
    if (dom.btnFinishRestart) {
      dom.btnFinishRestart.addEventListener('click', () => {
        audio.playUiClick();
        startRace();
      });
    }
    if (dom.btnNextTrack) {
      dom.btnNextTrack.addEventListener('click', () => {
        audio.playUiClick();
        grandPrixRound = Math.min(TRACK_ORDER.length - 1, grandPrixRound + 1);
        startRace({ keepGrandPrix: true });
      });
    }

    const doGarage = () => {
      audio.playUiClick();
      returnToGarage();
    };
    if (dom.btnPauseGarage) dom.btnPauseGarage.addEventListener('click', doGarage);
    if (dom.btnFinishGarage) dom.btnFinishGarage.addEventListener('click', doGarage);

    const bindHoldButton = (el, key) => {
      if (!el) return;
      const down = (e) => {
        e.preventDefault();
        audio.unlock();
        touchInput[key] = true;
        el.classList.add('is-pressed');
      };
      const up = () => {
        touchInput[key] = false;
        el.classList.remove('is-pressed');
      };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('lostpointercapture', up);
    };

    bindHoldButton(dom.btnTouchLeft, 'left');
    bindHoldButton(dom.btnTouchRight, 'right');
    bindHoldButton(dom.btnTouchSurge, 'surge');
    bindHoldButton(dom.btnTouchBrake, 'brake');
    bindHoldButton(dom.btnTouchStunt, 'stunt');
    bindHoldButton(dom.btnTouchShield, 'shield');

    window.addEventListener('keydown', (e) => {
      keys[e.code] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      if (e.code === 'KeyC' && dom.btnCam) dom.btnCam.click();
      else if (e.code === 'KeyM' && dom.btnMute) dom.btnMute.click();
      else if (e.code === 'KeyR' && physics && (physics.getPhase() === 'racing' || physics.getPhase() === 'paused')) {
        doRestart();
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (physics && physics.getPhase() === 'paused') setPaused(false);
        else if (physics && (physics.getPhase() === 'racing' || physics.getPhase() === 'countdown')) setPaused(true);
      }
    });

    window.addEventListener('keyup', (e) => {
      keys[e.code] = false;
    });

    window.addEventListener('blur', () => {
      for (const k in keys) keys[k] = false;
      for (const k in touchInput) touchInput[k] = false;
      analogSteer = 0;
    });

    if (window.GamesParkLandscape) {
      window.GamesParkLandscape.onChange(() => {
        resize();
        syncTouchUi();
      });
      if (typeof window.GamesParkLandscape.onDpadAnalog === 'function') {
        window.GamesParkLandscape.onDpadAnalog((vec) => {
          analogSteer = vec && vec.active ? THREE.MathUtils.clamp(vec.x, -1, 1) : 0;
        });
      }
      window.GamesParkLandscape.refresh();
    }

    window.addEventListener('resize', resize, { passive: true });
    bindWebGLRecovery(
      canvas,
      () => {
        contextLost = true;
      },
      () => {
        contextLost = false;
        postPipeline.recreateTargets();
        resize();
      }
    );
  }

  function getRealismAudit() {
    const snap = physics ? physics.getSnapshot() : null;
    const pbrList = [];
    if (track && Array.isArray(track.pbrSets)) pbrList.push(...track.pbrSets);
    if (playerKart && Array.isArray(playerKart.pbrSets)) pbrList.push(...playerKart.pbrSets);

    return buildRealismAuditReport({
      scene,
      renderer,
      proceduralNoise: Boolean(track && track.noise),
      noise: track ? track.noise : null,
      getSurfaceBump: track ? track.getSurfaceBump : null,
      env,
      shadowRig,
      planarManager,
      tireVfx,
      headlightRig: playerKart ? playerKart.headlightRig : null,
      contactAo: playerKart ? playerKart.contactAo : null,
      postPipeline,
      suspension: snap ? snap.suspension : null,
      surfaceType: snap ? snap.surfaceType : 'flour',
      trackShafts: track ? track.volumetricShaftCount : 0,
      pbrSets: pbrList,
      fx: fxState,
    });
  }

  function getState() {
    const snap = physics ? physics.getSnapshot() : {};
    const postStats = postPipeline ? postPipeline.getState().lastSceneStats : null;
    const rendererStats = postStats && postStats.calls > 0 ? postStats : getRendererStats(renderer);
    return {
      ...snap,
      trackId: activeTrackId,
      selectedTrack: selectedTrackOption,
      camMode,
      grandPrixRound,
      fx: { ...fxState },
      closureErrorM: track ? track.closureErrorM : 0,
      trackLengthM: track ? Number(track.totalLength.toFixed(1)) : 0,
      shadowCasterCount: playerKart ? playerKart.shadowCasterCount : 0,
      rendererStats,
    };
  }

  function animate(ts) {
    requestAnimationFrame(animate);
    if (contextLost) return;

    const dt = lastFrameTs > 0 ? Math.min(0.05, Math.max(0.001, (ts - lastFrameTs) / 1000)) : 0.016;
    lastFrameTs = ts;
    totalTime += dt;

    const input = collectInput();
    const snap = physics.step(dt, input, playerKart);

    if (track) {
      track.foliageFactory?.updateWind(dt);
      track.update(dt, totalTime, snap.s, camera);
    }
    syncKartTransformsFromPhysics(dt);
    updateCamera(dt, snap);

    _fwdVec.set(-Math.sin(snap.yaw), 0, -Math.cos(snap.yaw));
    shadowRig.updateTarget(snap.worldPos, _fwdVec, 42);
    env.update(dt, camera.position);
    tireVfx.update(dt);

    if (planarManager && track) {
      planarManager.update(scene, camera, snap.s, track.signedDeltaS, dt);
    }

    audio.updateEngine({
      speedKmh: snap.speedKmh,
      throttle: snap.throttle,
      nitro: snap.overdrive > 0,
      airborne: snap.airborne,
      drifting: snap.isDrifting,
      active: snap.phase === 'racing' || snap.phase === 'countdown',
      paused: snap.phase === 'paused' || snap.phase === 'garage' || snap.phase === 'finished',
    });

    const meta = track ? track.meta : getTrackMeta(activeTrackId);
    postPipeline.render({
      speedRatio: snap.phase === 'racing' ? snap.speedRatio : 0,
      boost: snap.phase === 'racing' ? snap.overdrive : 0,
      drift: snap.phase === 'racing' ? snap.slipAngle * 1.4 : 0,
      exposure: meta.exposure,
      bloomStrength: meta.bloomStrength,
      ssaoStrength: meta.ssaoStrength,
      ssaoRadius: meta.ssaoRadius,
      aerialStrength: meta.aerialStrength,
      aerialColor: meta.aerialColor,
      aerialStart: meta.aerialStart,
      aerialEnd: meta.aerialEnd,
      sunDir: shadowRig.sunDir,
      sunShaftColor: meta.sunColor,
      sunShaftWeight: meta.sunShaftWeight,
    });

    updateRivalNametags(snap);
    updateHud(dt, snap);
  }

  rebuildWorldForTrack(activeTrackId, 'garage');
  syncGarageStatsUi();
  syncMuteUi();
  syncTouchUi();
  syncModalBodyClass();
  bindUi();
  resize();
  hideStuntCard();

  const api = {
    getState,
    getRealismAudit,
    selectRacer,
    selectTrack,
    selectMode,
    startRace,
    teleportTo(s, lat = 0) {
      if (physics) {
        physics.teleportTo(s, lat);
        syncKartTransformsFromPhysics(0.016);
        updateCamera(0.016, physics.getSnapshot(), true);
      }
      return getState();
    },
    triggerDrift(dur = 1.1) {
      if (physics) physics.triggerDrift(dur);
      return getState();
    },
    triggerStuntJump() {
      if (physics) physics.triggerStuntJump();
      return getState();
    },
    triggerShield() {
      if (physics) physics.triggerShield();
      return getState();
    },
    setFxLayer,
    setFxAll,
  };

  window.__MICRO_TURBO__ = api;
  window.__GAME__ = api;

  requestAnimationFrame(animate);
  return api;
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initMicroTurboApp(), { once: true });
  } else {
    initMicroTurboApp();
  }
}
