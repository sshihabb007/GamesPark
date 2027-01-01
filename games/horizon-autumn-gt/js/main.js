import {
  THREE,
  getQualityProfile,
  createCinemaRenderer,
  bindWebGLRecovery,
  getRendererStats,
  buildBiomeHdriEnvironment,
  createShadowSunRig,
  createDirectionalPlanarManager,
  createTireVfxPool,
  createRealismPostPipeline,
  createFxToggleHud,
  buildRealismAuditReport,
} from '../../../js/three-realism-suite.js';

import {
  GT_CAR_LIST,
  getCarSpec,
  createGtVehicle,
  getSharedCarPbrSets,
  setSharedCarPbrEnabled,
} from './gt-cars.js';
import { createCountrysideWorld } from './countryside-world.js';
import { createGtPhysics } from './gt-physics.js';
import { createHorizonAudio } from './audio.js';
import {
  loadSave,
  savePrefs,
  recordDrive,
  VALID_CARS,
  VALID_PLATES,
  VALID_MODES,
  VALID_CAMS,
} from './storage.js';

const HAS_DOM = typeof document !== 'undefined' && typeof window !== 'undefined';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function formatTimerMs(sec) {
  const safe = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.floor((safe * 1000) % 1000);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

function formatOrdinal(pos) {
  const n = Math.max(1, Math.round(Number(pos) || 1));
  if (n === 1) return '1ST';
  if (n === 2) return '2ND';
  if (n === 3) return '3RD';
  return `${n}TH`;
}

function initHorizonAutumnGame() {
  if (!HAS_DOM) return null;

  const canvas = document.getElementById('game-canvas');
  const worldEl = document.getElementById('world');
  if (!canvas || !worldEl) return null;

  const dom = {
    body: document.body,
    lensDroplets: document.getElementById('lens-droplets'),
    lensCanvas: document.getElementById('lens-droplets-canvas'),
    hudModeBadge: document.getElementById('hud-mode-badge'),
    hudTimer: document.getElementById('hud-timer'),
    hudPosWrap: document.getElementById('hud-pos-wrap'),
    hudPos: document.getElementById('hud-pos'),
    minimapCanvas: document.getElementById('minimap-canvas'),
    hudZoneName: document.getElementById('hud-zone-name'),
    hudDist: document.getElementById('hud-dist'),
    fxAnchor: document.getElementById('fx-hud-anchor'),
    skillBanner: document.getElementById('skill-banner'),
    skillScore: document.getElementById('skill-score'),
    skillMult: document.getElementById('skill-mult'),
    skillTimerFill: document.getElementById('skill-timer-fill'),
    skillLabel: document.getElementById('skill-label'),
    eventCallout: document.getElementById('event-callout'),
    speedoCluster: document.getElementById('speedo-cluster'),
    hudDriftBadge: document.getElementById('hud-drift-badge'),
    hudRpmArc: document.getElementById('hud-rpm-arc'),
    hudBoostArc: document.getElementById('hud-boost-arc'),
    hudGear: document.getElementById('hud-gear'),
    hudSpeed: document.getElementById('hud-speed'),
    hudRpmVal: document.getElementById('hud-rpm-val'),
    hudPlateTag: document.getElementById('hud-plate-tag'),
    hudScore: document.getElementById('hud-score'),
    btnCam: document.getElementById('btn-cam'),
    btnHorn: document.getElementById('btn-horn'),
    btnHeadlight: document.getElementById('btn-headlight'),
    btnTouchToggle: document.getElementById('btn-touch-toggle'),
    btnMute: document.getElementById('btn-mute'),
    iconSndOn: document.getElementById('icon-snd-on'),
    iconSndOff: document.getElementById('icon-snd-off'),
    btnRestart: document.getElementById('btn-restart'),
    btnPause: document.getElementById('btn-pause'),
    touchControls: document.getElementById('touch-controls'),
    startModal: document.getElementById('start-modal'),
    carGrid: document.getElementById('car-grid'),
    carTagline: document.getElementById('car-tagline'),
    carStatSpeed: document.getElementById('car-stat-speed'),
    carValSpeed: document.getElementById('car-val-speed'),
    carStatDrift: document.getElementById('car-stat-drift'),
    carValDrift: document.getElementById('car-val-drift'),
    carStatGrip: document.getElementById('car-stat-grip'),
    carValGrip: document.getElementById('car-val-grip'),
    platePills: document.getElementById('plate-pills'),
    modePills: document.getElementById('mode-pills'),
    btnStart: document.getElementById('btn-start'),
    readyBestChain: document.getElementById('ready-best-chain'),
    readyBestDrift: document.getElementById('ready-best-drift'),
    readyTopSpeed: document.getElementById('ready-top-speed'),
    readyWins: document.getElementById('ready-wins'),
    pauseModal: document.getElementById('pause-modal'),
    pauseModeLabel: document.getElementById('pause-mode-label'),
    btnResume: document.getElementById('btn-resume'),
    btnPauseRestart: document.getElementById('btn-pause-restart'),
    btnPauseGarage: document.getElementById('btn-pause-garage'),
    finishModal: document.getElementById('finish-modal'),
    finishKicker: document.getElementById('finish-kicker'),
    finishTitle: document.getElementById('finish-title'),
    finishSub: document.getElementById('finish-sub'),
    finishPos: document.getElementById('finish-pos'),
    finishScore: document.getElementById('finish-score'),
    finishDrift: document.getElementById('finish-drift'),
    finishSpeed: document.getElementById('finish-speed'),
    finishBestChain: document.getElementById('finish-best-chain'),
    finishTime: document.getElementById('finish-time'),
    btnFinishRestart: document.getElementById('btn-finish-restart'),
    btnFinishGarage: document.getElementById('btn-finish-garage'),
  };

  let saveData = loadSave();
  let selectedCarId = VALID_CARS.includes(saveData.carId) ? saveData.carId : 'rs6-avant';
  let selectedPlate = VALID_PLATES.includes(saveData.plate) ? saveData.plate : 'SHIHAB 07';
  let selectedMode = VALID_MODES.includes(saveData.mode) ? saveData.mode : 'free-roam';
  let camMode = VALID_CAMS.includes(saveData.camMode) ? saveData.camMode : 'chase';
  let headlightsOn = Boolean(saveData.headlights);
  let phase = 'garage';
  let touchForcedMode = null;

  const qualityProfile = getQualityProfile();
  const qualityTier = qualityProfile.tier || 'high';

  const renderer = createCinemaRenderer(canvas, { exposure: 0.95 });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ca6b0);
  const autumnFog = new THREE.FogExp2(0x9ca6b0, 0.0014);
  scene.fog = autumnFog;

  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.25, 580);

  const env = buildBiomeHdriEnvironment(renderer, scene, 'autumn-uk', {
    intensity: 0.96,
    radius: 280,
    skyVisible: true,
    clouds: true,
    cloudCount: qualityTier === 'eco' ? 24 : 44,
    cloudMinY: 50,
    cloudMaxY: 92,
    cloudSpread: 260,
  });

  const shadowRig = createShadowSunRig(scene, qualityTier, {
    renderer,
    sunDir: env.sunDir,
    sunColor: 0xffd292,
    sunIntensity: 2.42,
    hemiSky: 0x9ab8d8,
    hemiGround: 0x3b2c1d,
    hemiIntensity: 0.56,
    ambientColor: 0x6b5c4d,
    ambientIntensity: 0.11,
    frustumRadius: 46,
    lookAhead: 12,
  });

  const planarManager = createDirectionalPlanarManager(renderer, qualityTier);
  const world = createCountrysideWorld(scene, renderer, planarManager, qualityTier, {
    sunDir: env.sunDir,
  });
  const tireVfx = createTireVfxPool(scene, qualityTier);

  const postPipeline = createRealismPostPipeline(renderer, scene, camera, {
    tier: qualityTier,
    gradePreset: 'autumn-uk',
    bloomEnabled: true,
    motionEnabled: true,
    colorGradingEnabled: true,
    sunShaftsEnabled: true,
    ssaoEnabled: true,
    fxaaEnabled: true,
    ssaoStrength: 0.68,
    ssaoRadius: 0.90,
    aerialStrength: 0.28,
    aerialColor: 0x9aa9b8,
    aerialStart: 42,
    aerialEnd: 340,
    threshold: 1.22,
    bloomStrength: 0.26,
  });

  const audio = createHorizonAudio(saveData.muted);
  const physics = createGtPhysics(world, { carId: selectedCarId, mode: selectedMode });

  let playerVehicle = null;
  let aiVehicles = [];
  const wheelContactScratch = [
    { x: 0, y: 0, z: 0, front: true, left: true },
    { x: 0, y: 0, z: 0, front: true, left: false },
    { x: 0, y: 0, z: 0, front: false, left: true },
    { x: 0, y: 0, z: 0, front: false, left: false },
  ];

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

  function applyFxLayer(id, on) {
    const val = Boolean(on);
    if (id in fxState) fxState[id] = val;
    if (id === 'pbr' || id === 'all') {
      world.setPbrEnabled(fxState.pbr);
      setSharedCarPbrEnabled(fxState.pbr);
    }
    if (id === 'sky' || id === 'all') {
      env.setSkyVisible(fxState.sky);
      scene.fog = fxState.sky ? autumnFog : null;
    }
    if (id === 'shadows' || id === 'all') {
      shadowRig.setEnabled(fxState.shadows);
      world.setShadowsEnabled(fxState.shadows);
      postPipeline.setSsaoEnabled(fxState.shadows);
      if (playerVehicle) {
        playerVehicle.setContactAoVisible(fxState.shadows);
        playerVehicle.setShadowCasting(fxState.shadows);
      }
      for (let i = 0; i < aiVehicles.length; i += 1) {
        aiVehicles[i].setContactAoVisible(fxState.shadows);
        aiVehicles[i].setShadowCasting(fxState.shadows);
      }
    }
    if (id === 'water' || id === 'all') {
      planarManager.setEnabled(fxState.water);
    }
    if (id === 'dust' || id === 'all') {
      tireVfx.setEnabled(fxState.dust);
    }
    if (id === 'volumetric' || id === 'all') {
      world.setVolumetricEnabled(fxState.volumetric);
      postPipeline.setSunShaftsEnabled(fxState.volumetric);
      if (playerVehicle) {
        playerVehicle.setHeadlights(headlightsOn, fxState.volumetric);
      }
    }
    if (id === 'bloom' || id === 'all') {
      postPipeline.setBloomEnabled(fxState.bloom);
    }
    if (id === 'motion' || id === 'all') {
      postPipeline.setMotionEnabled(fxState.motion);
      postPipeline.setColorGradingEnabled(fxState.motion);
    }
  }

  const FX_LAYERS = [
    { id: 'pbr', label: 'PBR Normals & Roughness', defaultOn: true },
    { id: 'sky', label: 'HDRI Autumn Sky & IBL', defaultOn: true },
    { id: 'shadows', label: 'Soft Shadows & Contact AO', defaultOn: true },
    { id: 'water', label: 'Planar Water Reflections', defaultOn: true },
    { id: 'dust', label: 'Tire Smoke & Ford Spray', defaultOn: true },
    { id: 'volumetric', label: 'Volumetric Beams & Sun', defaultOn: true },
    { id: 'bloom', label: 'Selective Emissive Bloom', defaultOn: true },
    { id: 'motion', label: 'Motion Blur & ACES Grade', defaultOn: true },
  ];

  const fxHud = createFxToggleHud(dom.fxAnchor || worldEl, FX_LAYERS, (nextState, changedId) => {
    for (const k of Object.keys(fxState)) {
      if (k in nextState) fxState[k] = Boolean(nextState[k]);
    }
    applyFxLayer(changedId === 'all-on' || changedId === 'all-off' ? 'all' : changedId, nextState[changedId]);
  });

  function syncFxHudVisuals() {
    const wrap = (dom.fxAnchor || worldEl).querySelector('.gp-fx-wrap');
    if (!wrap) return;
    let activeCount = 0;
    for (const layer of FX_LAYERS) {
      const on = Boolean(fxState[layer.id]);
      if (on) activeCount += 1;
      fxHud.state[layer.id] = on;
      const pill = wrap.querySelector(`[data-gp-fx-toggle="${layer.id}"]`);
      if (pill) {
        pill.classList.toggle('is-on', on);
        const st = pill.querySelector('.gp-fx-pill-state');
        if (st) st.textContent = on ? 'ON' : 'OFF';
      }
    }
    const btn = wrap.querySelector('[data-gp-fx-toggle="drawer"]');
    if (btn) {
      btn.innerHTML = `<span class="gp-fx-dot"></span><span>FX Layers (${activeCount}/${FX_LAYERS.length})</span>`;
    }
  }

  function mountPlayerVehicle(carId) {
    if (playerVehicle) {
      playerVehicle.dispose();
    }
    playerVehicle = createGtVehicle(carId, {
      plate: selectedPlate,
      isAi: false,
      includeVolumetrics: true,
      includeContactAo: true,
      castShadows: fxState.shadows,
    });
    playerVehicle.setContactAoVisible(fxState.shadows);
    playerVehicle.setHeadlights(headlightsOn, fxState.volumetric);
    scene.add(playerVehicle.root);
    return playerVehicle;
  }

  function syncAiVehicles(aiList) {
    for (let i = 0; i < aiVehicles.length; i += 1) {
      aiVehicles[i].dispose();
    }
    aiVehicles = [];
    const plates = ['GBR 247', 'GT 009', 'AUTUMN', 'LAKES 7', 'UK 550'];
    for (let i = 0; i < aiList.length; i += 1) {
      const ai = aiList[i];
      const v = createGtVehicle(ai.carId, {
        plate: plates[i % plates.length],
        isAi: true,
        includeVolumetrics: false,
        includeContactAo: true,
        castShadows: fxState.shadows,
      });
      v.setContactAoVisible(fxState.shadows);
      scene.add(v.root);
      aiVehicles.push(v);
    }
  }

  mountPlayerVehicle(selectedCarId);
  syncAiVehicles(physics.getSnapshot().aiCars);

  let stageW = window.innerWidth || 1280;
  let stageH = window.innerHeight || 720;

  function resizeStage() {
    const ls = window.GamesParkLandscape;
    if (ls && typeof ls.getStageSize === 'function') {
      const sz = ls.getStageSize();
      if (sz && sz.width > 0 && sz.height > 0) {
        stageW = sz.width;
        stageH = sz.height;
      }
    } else {
      stageW = Math.max(320, worldEl.clientWidth || window.innerWidth || 1280);
      stageH = Math.max(200, worldEl.clientHeight || window.innerHeight || 720);
    }
    camera.aspect = stageW / Math.max(1, stageH);
    camera.updateProjectionMatrix();
    renderer.setSize(stageW, stageH, false);
    postPipeline.setSize(stageW, stageH, renderer.getPixelRatio());
    planarManager.resize(stageW * renderer.getPixelRatio(), stageH * renderer.getPixelRatio());
    if (dom.lensCanvas) {
      dom.lensCanvas.width = Math.max(1, Math.floor(stageW * 0.5));
      dom.lensCanvas.height = Math.max(1, Math.floor(stageH * 0.5));
    }
  }

  resizeStage();
  window.addEventListener('resize', resizeStage, { passive: true });
  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
    window.GamesParkLandscape.onChange(() => resizeStage());
  }

  let webglLost = false;
  bindWebGLRecovery(
    canvas,
    () => {
      webglLost = true;
    },
    () => {
      webglLost = false;
      postPipeline.recreateTargets();
      resizeStage();
    }
  );

  const keys = {
    gas: false,
    brake: false,
    left: false,
    right: false,
    handbrake: false,
    boost: false,
  };
  const touchState = {
    gas: false,
    brake: false,
    left: false,
    right: false,
    handbrake: false,
    boost: false,
    analogX: 0,
  };

  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onDpadAnalog === 'function') {
    window.GamesParkLandscape.onDpadAnalog((vec) => {
      touchState.analogX = vec && Number.isFinite(vec.x) ? clamp(vec.x, -1, 1) : 0;
    });
  }

  function bindTouchButton(selector, field) {
    const btn = document.querySelector(selector);
    if (!btn) return;
    const setDown = (down) => {
      touchState[field] = down;
      btn.classList.toggle('is-pressed', down);
      if (down) audio.unlock();
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      setDown(true);
    });
    const up = () => setDown(false);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('pointerleave', up);
  }

  bindTouchButton('#btn-touch-left', 'left');
  bindTouchButton('#btn-touch-right', 'right');
  bindTouchButton('#btn-touch-gas', 'gas');
  bindTouchButton('#btn-touch-brake', 'brake');
  bindTouchButton('#btn-touch-handbrake', 'handbrake');
  bindTouchButton('#btn-touch-nitro', 'boost');

  function syncTouchVisibility() {
    const ls = window.GamesParkLandscape;
    const isTouch = ls && typeof ls.isTouchDevice === 'function' ? ls.isTouchDevice() : false;
    const show = touchForcedMode === true || (touchForcedMode === null && isTouch);
    if (dom.touchControls) {
      dom.touchControls.classList.toggle('is-visible', show && phase === 'driving');
      dom.touchControls.classList.toggle('is-forced-off', touchForcedMode === false);
    }
    if (dom.btnTouchToggle) {
      dom.btnTouchToggle.classList.toggle('is-active', show);
      dom.btnTouchToggle.setAttribute('aria-pressed', String(show));
    }
    if (ls && typeof ls.refresh === 'function') {
      ls.refresh();
    }
  }

  let calloutTimer = 0;
  function showCallout(text, kind = '') {
    if (!dom.eventCallout) return;
    dom.eventCallout.textContent = text;
    dom.eventCallout.className = `event-callout${kind ? ` is-${kind}` : ''}`;
    calloutTimer = 2.4;
  }

  function refreshGarageCards() {
    const spec = getCarSpec(selectedCarId);
    if (dom.carTagline) dom.carTagline.textContent = spec.tagline;
    if (dom.carStatSpeed) dom.carStatSpeed.style.width = `${spec.stats.speed}%`;
    if (dom.carValSpeed) dom.carValSpeed.textContent = String(spec.stats.speed);
    if (dom.carStatDrift) dom.carStatDrift.style.width = `${spec.stats.drift}%`;
    if (dom.carValDrift) dom.carValDrift.textContent = String(spec.stats.drift);
    if (dom.carStatGrip) dom.carStatGrip.style.width = `${spec.stats.grip}%`;
    if (dom.carValGrip) dom.carValGrip.textContent = String(spec.stats.grip);

    if (dom.carGrid) {
      dom.carGrid.querySelectorAll('[data-car]').forEach((btn) => {
        const active = btn.getAttribute('data-car') === selectedCarId;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-checked', String(active));
      });
    }
    if (dom.platePills) {
      dom.platePills.querySelectorAll('[data-plate]').forEach((btn) => {
        const active = btn.getAttribute('data-plate') === selectedPlate;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-checked', String(active));
      });
    }
    if (dom.modePills) {
      dom.modePills.querySelectorAll('[data-mode]').forEach((btn) => {
        const active = btn.getAttribute('data-mode') === selectedMode;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-checked', String(active));
      });
    }
    if (dom.hudPlateTag) dom.hudPlateTag.textContent = selectedPlate;
    if (dom.readyBestChain) dom.readyBestChain.textContent = saveData.bestSkillChain.toLocaleString();
    if (dom.readyBestDrift) dom.readyBestDrift.textContent = saveData.bestDriftScore.toLocaleString();
    if (dom.readyTopSpeed) dom.readyTopSpeed.textContent = `${saveData.topSpeedKmh} km/h`;
    if (dom.readyWins) dom.readyWins.textContent = String(saveData.raceWins);
  }

  function syncModeHud() {
    if (dom.hudModeBadge) {
      dom.hudModeBadge.textContent =
        selectedMode === 'drift-zone'
          ? 'DRIFT ZONE'
          : selectedMode === 'street-race'
            ? 'STREET RACE'
            : 'FREE-ROAM';
      dom.hudModeBadge.classList.toggle('is-drift', selectedMode === 'drift-zone');
      dom.hudModeBadge.classList.toggle('is-race', selectedMode === 'street-race');
    }
    if (dom.hudPosWrap) {
      dom.hudPosWrap.hidden = selectedMode !== 'street-race';
    }
  }

  function syncCameraButton() {
    if (!dom.btnCam) return;
    dom.btnCam.textContent = `CAM: ${camMode.toUpperCase()}`;
    dom.btnCam.classList.toggle('is-hood', camMode === 'hood');
    dom.btnCam.classList.toggle('is-orbit', camMode === 'orbit');
  }

  function syncAudioButtons() {
    const m = audio.isMuted();
    if (dom.btnMute) {
      dom.btnMute.setAttribute('aria-pressed', String(m));
      dom.btnMute.classList.toggle('is-active', m);
    }
    if (dom.iconSndOn) dom.iconSndOn.hidden = m;
    if (dom.iconSndOff) dom.iconSndOff.hidden = !m;
  }

  function syncHeadlightButton() {
    if (!dom.btnHeadlight) return;
    dom.btnHeadlight.classList.toggle('is-on', headlightsOn);
    dom.btnHeadlight.setAttribute('aria-pressed', String(headlightsOn));
  }

  function selectCar(carId) {
    if (!VALID_CARS.includes(carId)) return selectedCarId;
    selectedCarId = carId;
    savePrefs({ carId });
    mountPlayerVehicle(selectedCarId);
    physics.setCar(selectedCarId);
    syncAiVehicles(physics.getSnapshot().aiCars);
    refreshGarageCards();
    return selectedCarId;
  }

  function selectPlate(plateText) {
    const clean = String(plateText || 'SHIHAB 07').toUpperCase();
    selectedPlate = VALID_PLATES.includes(clean) ? clean : clean.slice(0, 12);
    savePrefs({ plate: selectedPlate });
    if (playerVehicle) playerVehicle.setPlate(selectedPlate);
    refreshGarageCards();
    return selectedPlate;
  }

  function setCamera(mode) {
    const m = String(mode || 'chase').toLowerCase();
    if (!VALID_CAMS.includes(m)) return camMode;
    camMode = m;
    savePrefs({ camMode });
    syncCameraButton();
    return camMode;
  }

  function cycleCamera() {
    const idx = VALID_CAMS.indexOf(camMode);
    return setCamera(VALID_CAMS[(idx + 1) % VALID_CAMS.length]);
  }

  function setHeadlights(on) {
    headlightsOn = Boolean(on);
    savePrefs({ headlights: headlightsOn });
    if (playerVehicle) playerVehicle.setHeadlights(headlightsOn, fxState.volumetric);
    syncHeadlightButton();
    return headlightsOn;
  }

  function startDrive(opts = {}) {
    if (opts && opts.carId && VALID_CARS.includes(opts.carId)) {
      selectedCarId = opts.carId;
      mountPlayerVehicle(selectedCarId);
    }
    if (opts && opts.plate) {
      selectedPlate = String(opts.plate).toUpperCase();
      if (playerVehicle) playerVehicle.setPlate(selectedPlate);
    }
    if (opts && opts.mode && VALID_MODES.includes(opts.mode)) {
      selectedMode = opts.mode;
    }
    savePrefs({ carId: selectedCarId, plate: selectedPlate, mode: selectedMode });

    physics.reset({ mode: selectedMode, carId: selectedCarId, startS: 12 });
    smoothCamYaw = physics.getSnapshot().player.yaw;
    snapCameraNext = true;
    syncAiVehicles(physics.getSnapshot().aiCars);
    tireVfx.clear();

    phase = 'driving';
    dom.body.classList.remove('modal-open');
    if (dom.startModal) dom.startModal.hidden = true;
    if (dom.pauseModal) dom.pauseModal.hidden = true;
    if (dom.finishModal) dom.finishModal.hidden = true;
    if (dom.btnRestart) dom.btnRestart.hidden = false;
    if (dom.btnPause) dom.btnPause.hidden = false;

    audio.unlock();
    audio.setPaused(false);
    audio.playCountdownBeep('go');

    refreshGarageCards();
    syncModeHud();
    syncTouchVisibility();
    showCallout(
      selectedMode === 'drift-zone'
        ? 'AUTUMN DRIFT CHALLENGE · 2:00'
        : selectedMode === 'street-race'
          ? 'HORIZON STREET RACE · 2 LAPS'
          : 'AUTUMN FREE-ROAM · OPEN ROAD GT',
      selectedMode === 'drift-zone' ? 'drift' : ''
    );
    return getState();
  }

  function pauseDrive() {
    if (phase !== 'driving') return;
    phase = 'paused';
    dom.body.classList.add('modal-open');
    if (dom.pauseModal) dom.pauseModal.hidden = false;
    if (dom.pauseModeLabel) {
      const sp = getCarSpec(selectedCarId);
      dom.pauseModeLabel.textContent = `${sp.name} (${selectedPlate}) idling in ${physics.getSnapshot().player.zone}. Resume or return to the Horizon Garage.`;
    }
    audio.setPaused(true);
    syncTouchVisibility();
  }

  function resumeDrive() {
    if (phase !== 'paused') return;
    phase = 'driving';
    dom.body.classList.remove('modal-open');
    if (dom.pauseModal) dom.pauseModal.hidden = true;
    audio.setPaused(false);
    syncTouchVisibility();
  }

  function openGarage() {
    const snap = physics.getSnapshot();
    if (phase === 'driving' || phase === 'paused') {
      if (snap.player.distanceKm > 0.05 || snap.skill.totalScore > 0) {
        saveData = recordDrive({
          skillChain: snap.skill.bestChain,
          driftScore: snap.skill.driftScore,
          topSpeedKmh: Math.round(snap.player.maxSpeedKmh),
          score: snap.skill.totalScore,
          distanceKm: snap.player.distanceKm,
          waterSplashes: snap.player.waterSplashes,
          completed: false,
          carId: selectedCarId,
          plate: selectedPlate,
          mode: selectedMode,
        });
      }
    }
    phase = 'garage';
    dom.body.classList.add('modal-open');
    if (dom.startModal) dom.startModal.hidden = false;
    if (dom.pauseModal) dom.pauseModal.hidden = true;
    if (dom.finishModal) dom.finishModal.hidden = true;
    if (dom.btnRestart) dom.btnRestart.hidden = true;
    if (dom.btnPause) dom.btnPause.hidden = true;
    physics.reset({ mode: selectedMode, carId: selectedCarId, startS: 12 });
    smoothCamYaw = physics.getSnapshot().player.yaw;
    snapCameraNext = true;
    syncAiVehicles(physics.getSnapshot().aiCars);
    tireVfx.clear();
    audio.setPaused(false);
    refreshGarageCards();
    syncTouchVisibility();
  }

  function handleSessionFinish(snap) {
    phase = 'finished';
    dom.body.classList.add('modal-open');
    if (dom.finishModal) dom.finishModal.hidden = false;
    if (dom.btnPause) dom.btnPause.hidden = true;
    audio.playCheckpointChime(true);

    const won = selectedMode === 'street-race' && snap.session.position === 1;
    saveData = recordDrive({
      skillChain: snap.skill.bestChain,
      driftScore: snap.skill.driftScore,
      topSpeedKmh: Math.round(snap.player.maxSpeedKmh),
      score: snap.skill.totalScore,
      raceTimeMs: Math.round(snap.session.elapsedSec * 1000),
      distanceKm: snap.player.distanceKm,
      waterSplashes: snap.player.waterSplashes,
      won,
      position: snap.session.position,
      completed: true,
      carId: selectedCarId,
      plate: selectedPlate,
      mode: selectedMode,
    });

    if (dom.finishKicker) {
      dom.finishKicker.textContent = selectedMode === 'street-race' ? 'HORIZON STREET RACE' : 'AUTUMN DRIFT CHALLENGE';
    }
    if (dom.finishTitle) {
      dom.finishTitle.textContent = snap.session.finishReason || 'AUTUMN RUN BANKED!';
    }
    if (dom.finishSub) {
      const sp = getCarSpec(selectedCarId);
      dom.finishSub.textContent = `${sp.name} [${selectedPlate}] · ${snap.player.distanceKm.toFixed(2)} km across British autumn roads & ${snap.player.waterSplashes} River Ford splashes.`;
    }
    if (dom.finishPos) {
      dom.finishPos.textContent = selectedMode === 'street-race' ? formatOrdinal(snap.session.position) : 'GOLD';
    }
    if (dom.finishScore) dom.finishScore.textContent = snap.skill.totalScore.toLocaleString();
    if (dom.finishDrift) dom.finishDrift.textContent = snap.skill.driftScore.toLocaleString();
    if (dom.finishSpeed) dom.finishSpeed.textContent = `${Math.round(snap.player.maxSpeedKmh)} km/h`;
    if (dom.finishBestChain) dom.finishBestChain.textContent = snap.skill.bestChain.toLocaleString();
    if (dom.finishTime) dom.finishTime.textContent = formatTimerMs(snap.session.elapsedSec);
    refreshGarageCards();
    syncTouchVisibility();
  }

  if (dom.carGrid) {
    dom.carGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-car]');
      if (!btn) return;
      audio.unlock();
      audio.playUiClick();
      selectCar(btn.getAttribute('data-car'));
    });
  }
  if (dom.platePills) {
    dom.platePills.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-plate]');
      if (!btn) return;
      audio.unlock();
      audio.playUiClick();
      selectPlate(btn.getAttribute('data-plate'));
    });
  }
  if (dom.modePills) {
    dom.modePills.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode]');
      if (!btn) return;
      audio.unlock();
      audio.playUiClick();
      selectedMode = btn.getAttribute('data-mode');
      savePrefs({ mode: selectedMode });
      refreshGarageCards();
      syncModeHud();
    });
  }
  if (dom.btnStart) dom.btnStart.addEventListener('click', () => startDrive());
  if (dom.btnCam) dom.btnCam.addEventListener('click', () => { audio.playUiClick(); cycleCamera(); });
  if (dom.btnHorn) dom.btnHorn.addEventListener('click', () => { audio.unlock(); audio.playHorn(0.32); });
  if (dom.btnHeadlight) dom.btnHeadlight.addEventListener('click', () => { audio.playUiClick(); setHeadlights(!headlightsOn); });
  if (dom.btnTouchToggle) {
    dom.btnTouchToggle.addEventListener('click', () => {
      audio.playUiClick();
      const currentlyOn = dom.touchControls && dom.touchControls.classList.contains('is-visible');
      touchForcedMode = !currentlyOn;
      syncTouchVisibility();
    });
  }
  if (dom.btnMute) {
    dom.btnMute.addEventListener('click', () => {
      audio.unlock();
      const m = audio.setMuted(!audio.isMuted());
      savePrefs({ muted: m });
      syncAudioButtons();
    });
  }
  if (dom.btnRestart) dom.btnRestart.addEventListener('click', () => startDrive());
  if (dom.btnPause) dom.btnPause.addEventListener('click', () => pauseDrive());
  if (dom.btnResume) dom.btnResume.addEventListener('click', () => resumeDrive());
  if (dom.btnPauseRestart) dom.btnPauseRestart.addEventListener('click', () => startDrive());
  if (dom.btnPauseGarage) dom.btnPauseGarage.addEventListener('click', () => openGarage());
  if (dom.btnFinishRestart) dom.btnFinishRestart.addEventListener('click', () => startDrive());
  if (dom.btnFinishGarage) dom.btnFinishGarage.addEventListener('click', () => openGarage());

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (code === 'KeyW' || code === 'ArrowUp') keys.gas = true;
    else if (code === 'KeyS' || code === 'ArrowDown') keys.brake = true;
    else if (code === 'KeyA' || code === 'ArrowLeft') keys.left = true;
    else if (code === 'KeyD' || code === 'ArrowRight') keys.right = true;
    else if (code === 'Space') {
      keys.handbrake = true;
      if (phase === 'driving') e.preventDefault();
    } else if (code === 'ShiftLeft' || code === 'ShiftRight') keys.boost = true;
    else if (code === 'KeyC' && !e.repeat) cycleCamera();
    else if (code === 'KeyL' && !e.repeat) setHeadlights(!headlightsOn);
    else if (code === 'KeyH' && !e.repeat) { audio.unlock(); audio.playHorn(0.32); }
    else if (code === 'KeyM' && !e.repeat) {
      const m = audio.setMuted(!audio.isMuted());
      savePrefs({ muted: m });
      syncAudioButtons();
    } else if (code === 'KeyR' && !e.repeat && phase === 'driving') startDrive();
    else if ((code === 'KeyP' || code === 'Escape') && !e.repeat) {
      if (phase === 'driving') pauseDrive();
      else if (phase === 'paused') resumeDrive();
    } else if (code === 'Enter' && phase === 'garage') {
      startDrive();
    }
  });

  window.addEventListener('keyup', (e) => {
    const code = e.code;
    if (code === 'KeyW' || code === 'ArrowUp') keys.gas = false;
    else if (code === 'KeyS' || code === 'ArrowDown') keys.brake = false;
    else if (code === 'KeyA' || code === 'ArrowLeft') keys.left = false;
    else if (code === 'KeyD' || code === 'ArrowRight') keys.right = false;
    else if (code === 'Space') keys.handbrake = false;
    else if (code === 'ShiftLeft' || code === 'ShiftRight') keys.boost = false;
  });

  const miniCtx = dom.minimapCanvas ? dom.minimapCanvas.getContext('2d') : null;
  const minimapData = world.getMinimapData();
  const lensCtx = dom.lensCanvas ? dom.lensCanvas.getContext('2d') : null;
  const lensDrops = Array.from({ length: 18 }, (_, i) => {
    const edgeBand = i % 4;
    const t = ((i * 37 + 13) % 89) / 89;
    let x;
    let y;
    if (edgeBand === 0) {
      x = 0.02 + (i % 3) * 0.055;
      y = 0.08 + t * 0.84;
    } else if (edgeBand === 1) {
      x = 0.85 + (i % 3) * 0.052;
      y = 0.08 + t * 0.84;
    } else if (edgeBand === 2) {
      x = 0.06 + t * 0.88;
      y = 0.03 + (i % 3) * 0.05;
    } else {
      x = 0.06 + t * 0.88;
      y = 0.82 + (i % 3) * 0.055;
    }
    return {
      x,
      y,
      r: 1.6 + (i % 4) * 0.85,
      vy: 0.05 + (i % 3) * 0.03,
    };
  });

  function drawMinimap(snap) {
    if (!miniCtx || !dom.minimapCanvas) return;
    const w = dom.minimapCanvas.width;
    const h = dom.minimapCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const { path, bounds } = minimapData;
    const scale = (Math.min(w, h) * 0.80) / bounds.span;

    miniCtx.clearRect(0, 0, w, h);

    const lakeX = cx + (bounds.lake.x - bounds.centerX) * scale;
    const lakeY = cy + (bounds.lake.z - bounds.centerZ) * scale;
    miniCtx.fillStyle = 'rgba(56, 189, 248, 0.34)';
    miniCtx.beginPath();
    miniCtx.arc(lakeX, lakeY, 13, 0, Math.PI * 2);
    miniCtx.fill();

    const fordX = cx + (bounds.ford.x - bounds.centerX) * scale;
    const fordY = cy + (bounds.ford.z - bounds.centerZ) * scale;
    miniCtx.fillStyle = 'rgba(125, 211, 252, 0.65)';
    miniCtx.beginPath();
    miniCtx.arc(fordX, fordY, 5.5, 0, Math.PI * 2);
    miniCtx.fill();

    miniCtx.strokeStyle = 'rgba(251, 191, 36, 0.68)';
    miniCtx.lineWidth = 3.2;
    miniCtx.lineJoin = 'round';
    miniCtx.beginPath();
    for (let i = 0; i < path.length; i += 1) {
      const px = cx + (path[i].x - bounds.centerX) * scale;
      const py = cy + (path[i].z - bounds.centerZ) * scale;
      if (i === 0) miniCtx.moveTo(px, py);
      else miniCtx.lineTo(px, py);
    }
    miniCtx.closePath();
    miniCtx.stroke();

    for (let i = 0; i < snap.aiCars.length; i += 1) {
      const ai = snap.aiCars[i];
      const ax = cx + (ai.x - bounds.centerX) * scale;
      const ay = cy + (ai.z - bounds.centerZ) * scale;
      miniCtx.fillStyle = selectedMode === 'street-race' ? '#f43f5e' : '#e2e8f0';
      miniCtx.beginPath();
      miniCtx.arc(ax, ay, 2.8, 0, Math.PI * 2);
      miniCtx.fill();
    }

    const px = cx + (snap.player.x - bounds.centerX) * scale;
    const py = cy + (snap.player.z - bounds.centerZ) * scale;
    miniCtx.save();
    miniCtx.translate(px, py);
    miniCtx.rotate(-snap.player.yaw);
    miniCtx.fillStyle = '#fffbeb';
    miniCtx.strokeStyle = '#ea580c';
    miniCtx.lineWidth = 1.6;
    miniCtx.beginPath();
    miniCtx.moveTo(0, -6.5);
    miniCtx.lineTo(4.6, 5.2);
    miniCtx.lineTo(0, 2.8);
    miniCtx.lineTo(-4.6, 5.2);
    miniCtx.closePath();
    miniCtx.fill();
    miniCtx.stroke();
    miniCtx.restore();
  }

  function updateLensDroplets(dt, alpha) {
    const subtleCssAlpha = alpha * 0.32;
    if (dom.lensDroplets) {
      dom.lensDroplets.style.setProperty('--splash-alpha', subtleCssAlpha.toFixed(3));
      dom.lensDroplets.classList.toggle('is-splashing', alpha > 0.14);
    }
    if (!lensCtx || !dom.lensCanvas) return;
    const w = dom.lensCanvas.width;
    const h = dom.lensCanvas.height;
    lensCtx.clearRect(0, 0, w, h);
    if (alpha < 0.04 || w < 2 || h < 2) return;

    lensCtx.save();
    for (let i = 0; i < lensDrops.length; i += 1) {
      const d = lensDrops[i];
      d.y += d.vy * dt;
      if (d.y > 0.98) d.y = 0.02 + (i % 3) * 0.04;
      const x = d.x * w;
      const y = d.y * h;
      const rx = d.r;
      const ry = d.r * 1.38;
      lensCtx.fillStyle = `rgba(186, 218, 236, ${(alpha * 0.18).toFixed(3)})`;
      lensCtx.strokeStyle = `rgba(22, 34, 48, ${(alpha * 0.22).toFixed(3)})`;
      lensCtx.lineWidth = 0.8;
      lensCtx.beginPath();
      lensCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      lensCtx.fill();
      lensCtx.stroke();
      lensCtx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.34).toFixed(3)})`;
      lensCtx.beginPath();
      lensCtx.arc(x - rx * 0.28, y - ry * 0.30, Math.max(0.6, rx * 0.24), 0, Math.PI * 2);
      lensCtx.fill();
    }
    lensCtx.restore();
  }

  function updateHud(snap, dt) {
    const p = snap.player;
    const sk = snap.skill;

    if (dom.hudTimer) {
      dom.hudTimer.textContent =
        selectedMode === 'drift-zone'
          ? formatTimerMs(snap.session.remainingSec)
          : formatTimerMs(snap.session.elapsedSec);
    }
    if (dom.hudPos && selectedMode === 'street-race') {
      dom.hudPos.textContent = `${snap.session.position} / ${snap.session.totalRacers}`;
    }
    if (dom.hudZoneName) {
      dom.hudZoneName.textContent = p.zone;
      dom.hudZoneName.classList.toggle('is-water', p.zone === 'RIVER FORD' || p.zone === 'LAKE JETTY');
    }
    if (dom.hudDist) {
      dom.hudDist.textContent = `${p.distanceKm.toFixed(2)} km`;
    }

    const rpmPct = clamp((p.rpm / Math.max(5000, p.maxRpm)) * 100, 4, 100);
    if (dom.hudRpmArc) dom.hudRpmArc.style.strokeDashoffset = (100 - rpmPct).toFixed(1);
    if (dom.hudBoostArc) dom.hudBoostArc.style.strokeDashoffset = (100 - clamp(p.boostCharge, 0, 100)).toFixed(1);
    if (dom.hudSpeed) dom.hudSpeed.textContent = String(Math.round(p.speedKmh));
    if (dom.hudRpmVal) dom.hudRpmVal.textContent = `${(p.rpm / 1000).toFixed(1)}k RPM`;
    if (dom.hudScore) dom.hudScore.textContent = sk.totalScore.toLocaleString();

    if (dom.hudGear) {
      const gText = p.gear < 0 ? 'R' : p.gear === 0 ? 'N' : String(p.gear);
      dom.hudGear.textContent = gText;
      dom.hudGear.classList.toggle('is-neutral', p.gear === 0);
      dom.hudGear.classList.toggle('is-reverse', p.gear < 0);
    }

    const isRedline = rpmPct > 91;
    if (dom.speedoCluster) dom.speedoCluster.classList.toggle('is-redline', isRedline);

    if (dom.hudDriftBadge) {
      if (p.waterDepth > 0.05 && p.speedKmh > 18) {
        dom.hudDriftBadge.hidden = false;
        dom.hudDriftBadge.textContent = 'FORD SPLASH';
        dom.hudDriftBadge.className = 'hud-drift-badge is-splash';
      } else if (p.boosting) {
        dom.hudDriftBadge.hidden = false;
        dom.hudDriftBadge.textContent = 'TURBO BOOST';
        dom.hudDriftBadge.className = 'hud-drift-badge is-nitro';
      } else if (p.isDrifting) {
        dom.hudDriftBadge.hidden = false;
        dom.hudDriftBadge.textContent = p.handbrake ? 'HANDBRAKE DRIFT' : 'DRIFTING';
        dom.hudDriftBadge.className = 'hud-drift-badge';
      } else if (isRedline) {
        dom.hudDriftBadge.hidden = false;
        dom.hudDriftBadge.textContent = 'REDLINE';
        dom.hudDriftBadge.className = 'hud-drift-badge is-redline';
      } else {
        dom.hudDriftBadge.hidden = true;
      }
    }

    if (dom.skillBanner) {
      const visible = sk.state !== 'idle';
      dom.skillBanner.classList.toggle('is-hidden', !visible);
      dom.skillBanner.classList.toggle('is-banking', sk.state === 'banking');
      dom.skillBanner.classList.toggle('is-broken', sk.state === 'broken');
      dom.skillBanner.classList.toggle('is-water', sk.label.includes('WATER'));
      if (visible) {
        if (dom.skillScore) dom.skillScore.textContent = sk.activePoints > 0 ? sk.activePoints.toLocaleString() : sk.totalScore.toLocaleString();
        if (dom.skillMult) dom.skillMult.textContent = `×${sk.multiplier.toFixed(1)}`;
        if (dom.skillTimerFill) dom.skillTimerFill.style.width = `${sk.state === 'active' ? sk.timerPct.toFixed(1) : '100'}%`;
        if (dom.skillLabel) dom.skillLabel.textContent = sk.label;
      }
    }

    if (calloutTimer > 0) {
      calloutTimer = Math.max(0, calloutTimer - dt);
      if (calloutTimer <= 0 && dom.eventCallout) {
        dom.eventCallout.classList.add('is-hidden');
      }
    }

    drawMinimap(snap);
    updateLensDroplets(dt, p.fordSplashAlpha);
  }

  let simTime = 0;
  let lastFrameMs = performance.now();
  let vfxCooldown = 0;
  let skidCooldown = 0;
  let orbitAngle = 0.65;
  let smoothCamYaw = 0;
  let snapCameraNext = true;

  const _camPos = new THREE.Vector3();
  const _camLook = new THREE.Vector3();
  const _fwdVec = new THREE.Vector3();

  function emitTireEffects(snap, dt) {
    if (!fxState.dust || !playerVehicle) return;
    const p = snap.player;
    const pts = playerVehicle.getWheelContactPoints(wheelContactScratch);
    const absSlip = Math.abs(p.slipAngle);

    vfxCooldown -= dt;
    skidCooldown -= dt;

    const inFord = p.waterDepth > 0.05 && p.speedKmh > 14;
    const inWet = p.surfaceType === 'wet' && p.speedKmh > 25;
    const onGravel = p.surfaceType === 'gravel' && p.speedKmh > 22;
    const smoking = p.isDrifting && p.speedKmh > 24 && !inFord;

    if (vfxCooldown <= 0 && (inFord || inWet || onGravel || smoking)) {
      vfxCooldown = inFord ? 0.072 : smoking ? 0.024 : 0.052;
      const fwdX = -Math.sin(p.yaw);
      const fwdZ = -Math.cos(p.yaw);
      const rightX = Math.cos(p.yaw);
      const rightZ = -Math.sin(p.yaw);

      for (let i = 0; i < 4; i += 1) {
        const w = pts[i];
        const sideSign = w.left ? -1 : 1;
        if (inFord) {
          const outX = w.x + rightX * sideSign * 0.44 - fwdX * (w.front ? 0.14 : 0.30);
          const outZ = w.z + rightZ * sideSign * 0.44 - fwdZ * (w.front ? 0.14 : 0.30);
          const fanSpd = Math.min(6.4, 3.2 + p.speed * 0.12);
          tireVfx.emitPlume(
            outX,
            w.y + 0.08,
            outZ,
            -fwdX * (p.speed * 0.22) + rightX * sideSign * fanSpd,
            0.88 + p.waterDepth * 2.0 + p.speed * 0.025,
            -fwdZ * (p.speed * 0.22) + rightZ * sideSign * fanSpd,
            'wet',
            clamp(0.16 + p.speed / 190, 0.15, 0.28)
          );
        } else if (smoking && (!w.front || absSlip > 0.34)) {
          tireVfx.emitPlume(
            w.x,
            w.y + 0.09,
            w.z,
            -fwdX * 1.4 + rightX * sideSign * 0.8,
            0.95 + absSlip * 2.2,
            -fwdZ * 1.4 + rightZ * sideSign * 0.8,
            onGravel ? 'gravel' : 'smoke',
            clamp(0.55 + absSlip * 1.8 + (p.handbrake ? 0.35 : 0), 0.5, 1.45)
          );
        } else if (inWet && !w.front) {
          tireVfx.emitPlume(
            w.x + rightX * sideSign * 0.22,
            w.y + 0.09,
            w.z + rightZ * sideSign * 0.22,
            -fwdX * 2.2 + rightX * sideSign * 1.8,
            1.15,
            -fwdZ * 2.2 + rightZ * sideSign * 1.8,
            'smoke',
            0.34
          );
        } else if (onGravel && !w.front) {
          tireVfx.emitPlume(
            w.x,
            w.y + 0.08,
            w.z,
            -fwdX * 1.8 + rightX * sideSign * 1.2,
            1.4,
            -fwdZ * 1.8 + rightZ * sideSign * 1.2,
            'gravel',
            0.62
          );
        }
      }
    }

    if (skidCooldown <= 0 && (smoking || (p.brake > 0.75 && p.speedKmh > 45)) && !inFord) {
      skidCooldown = 0.032;
      const skidSurf = onGravel ? 'gravel' : inWet ? 'wet' : 'smoke';
      const skidOp = clamp(0.35 + absSlip * 0.95 + (p.handbrake ? 0.2 : 0), 0.28, 0.82);
      for (let i = 2; i < 4; i += 1) {
        const w = pts[i];
        tireVfx.emitSkid(w.x, w.y, w.z, p.yaw, 0.42, skidOp, skidSurf, Math.max(0.75, p.speed * 0.052));
      }
    }
  }

  function updateCamera(snap, dt) {
    const p = snap.player;
    if (phase === 'garage') {
      orbitAngle += dt * 0.24;
      const r = 6.2;
      const tx = p.x;
      const ty = p.y + 0.96;
      const tz = p.z;
      const camX = tx + Math.sin(orbitAngle) * r;
      const camZ = tz + Math.cos(orbitAngle) * r;
      const camY = p.y + 1.68 + Math.sin(orbitAngle * 0.5) * 0.16;
      camera.position.set(camX, camY, camZ);

      const rightX = Math.cos(orbitAngle);
      const rightZ = -Math.sin(orbitAngle);
      const screenBias = stageW > 640 ? -1.35 : 0;
      camera.lookAt(tx + rightX * screenBias, ty, tz + rightZ * screenBias);
      camera.fov += (48 - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
      return;
    }

    const fwdX = -Math.sin(p.yaw);
    const fwdZ = -Math.cos(p.yaw);

    if (camMode === 'hood') {
      const spec = getCarSpec(selectedCarId);
      const sinY = Math.sin(p.yaw);
      const cosY = Math.cos(p.yaw);
      const hx = p.x + spec.hoodCamZ * sinY;
      const hz = p.z + spec.hoodCamZ * cosY;
      const hy = p.y + spec.hoodCamY + p.heave * 0.7;
      camera.position.set(hx, hy, hz);
      camera.lookAt(hx + fwdX * 36, hy - 0.55 + p.pitch * 4.5, hz + fwdZ * 36);
      const targetFov = clamp(62 + (p.speedKmh / 320) * 12 + p.boostIntensity * 5, 60, 78);
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 8);
      camera.updateProjectionMatrix();
      return;
    }

    if (camMode === 'orbit') {
      orbitAngle += dt * 0.42;
      const r = 7.8;
      camera.position.set(p.x + Math.sin(orbitAngle) * r, p.y + 2.75, p.z + Math.cos(orbitAngle) * r);
      camera.lookAt(p.x, p.y + 1.0, p.z);
      camera.fov += (58 - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
      return;
    }

    let yawDiff = p.yaw - smoothCamYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    smoothCamYaw += yawDiff * Math.min(1, dt * (p.isDrifting ? 4.2 : 6.8));

    const camBackX = Math.sin(smoothCamYaw);
    const camBackZ = Math.cos(smoothCamYaw);
    const speedNorm = clamp(p.speedKmh / 290, 0, 1.15);
    const dist = 6.95 + speedNorm * 0.85 + p.boostIntensity * 0.65;
    const height = 2.48 + speedNorm * 0.22;

    _camPos.set(p.x + camBackX * dist, p.y + height + p.heave * 0.3, p.z + camBackZ * dist);
    const terrainAtCam = world.getTerrainHeight(_camPos.x, _camPos.z);
    if (_camPos.y < terrainAtCam + 1.0) _camPos.y = terrainAtCam + 1.0;

    if (snapCameraNext) {
      camera.position.copy(_camPos);
      snapCameraNext = false;
    } else {
      camera.position.lerp(_camPos, Math.min(1, dt * 11));
    }
    _camLook.set(p.x + fwdX * 9.5, p.y + 1.12, p.z + fwdZ * 9.5);
    camera.lookAt(_camLook);

    const targetFov = clamp(57 + speedNorm * 11 + p.boostIntensity * 6.5, 56, 75);
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 7);
    camera.updateProjectionMatrix();
  }

  function processPhysicsEvents(events, snap) {
    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      if (ev.type === 'water-splash') {
        audio.playWaterSplash(clamp(0.65 + (ev.speedKmh || 60) / 140, 0.6, 1.35));
        showCallout('RIVER FORD · WATER SPLASH +500', 'water');
      } else if (ev.type === 'speed-trap') {
        audio.playSpeedTrap(Boolean(ev.isRecord));
        showCallout(`${ev.name} · ${ev.speedKmh} KM/H`, 'speedtrap');
      } else if (ev.type === 'near-miss') {
        audio.playSkillTick(snap.skill.multiplier);
        showCallout(`NEAR MISS · +300`, 'drift');
      } else if (ev.type === 'skill-tick') {
        audio.playSkillTick(ev.multiplier);
      } else if (ev.type === 'skill-bank') {
        audio.playSkillBank(ev.multiplier);
      } else if (ev.type === 'skill-break') {
        audio.playSkillBreak();
        showCallout('SKILL CHAIN BROKEN', 'warn');
      } else if (ev.type === 'boost-start') {
        audio.playBoostBurst();
      } else if (ev.type === 'impact') {
        audio.playImpact(ev.intensity);
      } else if (ev.type === 'lap-advance') {
        audio.playCheckpointChime(false);
        showCallout(ev.lap >= ev.totalLaps ? 'FINAL LAP!' : `LAP ${ev.lap} / ${ev.totalLaps}`, 'speedtrap');
      } else if (ev.type === 'session-finish') {
        handleSessionFinish(snap);
      }
    }
  }

  let lastSnap = physics.getSnapshot();

  function frameStep(dt) {
    simTime += dt;

    if (phase === 'driving') {
      const keySteer = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const touchBtnSteer = (touchState.right ? 1 : 0) - (touchState.left ? 1 : 0);
      const steer = clamp(keySteer + touchBtnSteer + touchState.analogX, -1, 1);
      const input = {
        steer,
        throttle: keys.gas || touchState.gas ? 1 : 0,
        brake: keys.brake || touchState.brake ? 1 : 0,
        handbrake: keys.handbrake || touchState.handbrake,
        boost: keys.boost || touchState.boost,
      };
      lastSnap = physics.step(dt, input);
      processPhysicsEvents(lastSnap.events, lastSnap);
      emitTireEffects(lastSnap, dt);
    } else {
      lastSnap = physics.getSnapshot();
    }

    const p = lastSnap.player;
    if (playerVehicle) {
      playerVehicle.root.position.set(p.x, p.y, p.z);
      playerVehicle.root.rotation.y = p.yaw;
      playerVehicle.updateVisuals({
        dt,
        speed: phase === 'driving' ? p.speed : 0,
        steerAngle: p.steerAngle,
        heave: p.heave,
        pitch: p.pitch,
        roll: p.roll,
        wheelCompressions: p.wheelCompressions,
        groundY: p.groundY,
        brake: p.brake > 0.1 || p.handbrake ? 1.0 : 0.0,
        boost: p.boostIntensity,
        headlights: headlightsOn,
        volumetric: fxState.volumetric,
        time: simTime,
      });
    }

    for (let i = 0; i < aiVehicles.length && i < lastSnap.aiCars.length; i += 1) {
      const ai = lastSnap.aiCars[i];
      const av = aiVehicles[i];
      av.root.position.set(ai.x, ai.y, ai.z);
      av.root.rotation.y = ai.yaw;
      av.updateVisuals({
        dt,
        speed: phase === 'driving' ? ai.speed : 0,
        steerAngle: 0,
        heave: 0,
        pitch: 0,
        roll: 0,
        groundY: ai.y,
        brake: 0,
        boost: 0,
        headlights: false,
        volumetric: false,
        time: simTime,
      });
    }

    tireVfx.update(dt);
    updateCamera(lastSnap, dt);

    env.update(dt, camera.position);
    if (world.foliageFactory) {
      world.foliageFactory.updateWind(dt);
    }
    world.update(dt, simTime, p.trackS, camera);

    _fwdVec.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
    shadowRig.updateTarget(playerVehicle ? playerVehicle.root.position : camera.position, _fwdVec, 46);

    if (!webglLost) {
      planarManager.update(scene, camera, p.trackS, world.signedDeltaS, dt);
      const speedRatio = clamp(p.speedKmh / 290, 0, 1);
      postPipeline.render({
        exposure: 0.94,
        speedRatio: phase === 'driving' ? speedRatio : 0,
        boost: phase === 'driving' ? p.boostIntensity : 0,
        drift: phase === 'driving' ? clamp(p.slipAngle * 1.6, -1, 1) : 0,
        bloomStrength: 0.22,
        sunDir: env.sunDir,
        sunShaftWeight: fxState.volumetric ? 0.50 : 0,
        aerialStrength: fxState.sky ? 0.28 : 0.0,
        aerialColor: 0x9aa9b8,
        ssaoStrength: fxState.shadows ? 0.68 : 0.0,
      });
    }

    audio.updateEngine({
      rpm: p.rpm,
      maxRpm: p.maxRpm,
      speedKmh: p.speedKmh,
      throttle: p.throttle,
      brake: p.brake,
      boost: p.boostIntensity,
      handbrake: p.handbrake,
      gear: p.gear,
      driftSlip: Math.min(1, Math.abs(p.slipAngle) * 1.85),
      waterDepth: p.waterDepth,
      offRoad: p.surfaceType === 'gravel' ? 0.85 : 0,
      surface: p.surfaceType === 'ford' ? 'water' : p.surfaceType,
      carId: selectedCarId,
      engineType: getCarSpec(selectedCarId).engineType,
      camMode,
      active: phase === 'driving',
      paused: phase !== 'driving',
      dt,
    });

    if (phase === 'driving') {
      updateHud(lastSnap, dt);
    }
  }

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = clamp((now - lastFrameMs) * 0.001, 0.001, 0.05);
    lastFrameMs = now;
    frameStep(dt);
  }

  function getState() {
    const snap = physics.getSnapshot();
    const p = snap.player;
    const stats = getRendererStats(renderer);
    const postState = postPipeline.getState();
    const nums = [p.x, p.y, p.z, p.speedKmh, p.slipAngle, p.waterDepth, p.heave, p.pitch, p.roll];
    const hasNaN = nums.some((v) => !Number.isFinite(v));

    return {
      phase,
      mode: selectedMode,
      carId: selectedCarId,
      plate: selectedPlate,
      camMode,
      headlightsOn,
      speedKmh: Number(p.speedKmh.toFixed(1)),
      rpm: Math.round(p.rpm),
      gear: p.gear,
      boost: Number(p.boostCharge.toFixed(1)),
      slipAngle: Number(p.slipAngle.toFixed(4)),
      isDrifting: p.isDrifting,
      waterDepth: Number(p.waterDepth.toFixed(3)),
      surfaceType: p.surfaceType,
      zone: p.zone,
      trackS: Number(p.trackS.toFixed(1)),
      trackLength: Number(world.trackLength.toFixed(1)),
      distanceKm: Number(p.distanceKm.toFixed(3)),
      score: snap.skill.totalScore,
      driftScore: snap.skill.driftScore,
      skillChain: snap.skill,
      position: snap.session.position,
      lap: snap.session.lap,
      waterSplashes: p.waterSplashes,
      pos: { x: Number(p.x.toFixed(2)), y: Number(p.y.toFixed(2)), z: Number(p.z.toFixed(2)) },
      fx: { ...fxState },
      drawCalls: postState.lastSceneStats.calls || stats.calls,
      triangles: postState.lastSceneStats.triangles || stats.triangles,
      hasNaN,
    };
  }

  function getRealismAudit() {
    const snap = physics.getSnapshot();
    const wStats = world.getStats();
    const allPbrSets = world.pbrSets.concat(getSharedCarPbrSets());
    return buildRealismAuditReport({
      scene,
      renderer,
      proceduralNoise: true,
      noise: world.noise,
      getSurfaceBump: world.getSurfaceBump,
      pbrSets: allPbrSets,
      env,
      shadowRig,
      contactAo: playerVehicle ? playerVehicle.contactAo : null,
      contactAoCount: wStats.contactAoCount,
      planarManager,
      tireVfx,
      headlightRig: playerVehicle ? playerVehicle.headlightRig : null,
      trackShafts: wStats.volumetricShafts,
      postPipeline,
      suspension: snap.suspension,
      surfaceType: snap.player.surfaceType,
      fx: fxState,
    });
  }

  function setFxLayer(id, on) {
    if (!(id in fxState)) return { ...fxState };
    fxState[id] = Boolean(on);
    applyFxLayer(id, fxState[id]);
    syncFxHudVisuals();
    return { ...fxState };
  }

  function setFxAll(on) {
    const val = Boolean(on);
    for (const k of Object.keys(fxState)) fxState[k] = val;
    applyFxLayer('all', val);
    syncFxHudVisuals();
    return { ...fxState };
  }

  function teleportToZone(zoneKey) {
    if (phase === 'garage') startDrive();
    const res = physics.teleportToZone(zoneKey);
    smoothCamYaw = physics.getSnapshot().player.yaw;
    snapCameraNext = true;
    frameStep(0.016);
    return res;
  }

  function triggerDrift(dur = 1.3) {
    if (phase === 'garage') startDrive();
    const res = physics.triggerDrift(dur);
    return res;
  }

  const publicApi = {
    getState,
    getRealismAudit,
    selectCar,
    selectPlate,
    startDrive,
    setCamera,
    teleportToZone,
    triggerDrift,
    setFxLayer,
    setFxAll,
    setHeadlights,
    pause: pauseDrive,
    resume: resumeDrive,
    openGarage,
    cars: GT_CAR_LIST.map((c) => c.id),
  };

  window.__HORIZON_AUTUMN__ = publicApi;
  window.__GAME__ = publicApi;

  refreshGarageCards();
  syncModeHud();
  syncCameraButton();
  syncAudioButtons();
  syncHeadlightButton();
  syncTouchVisibility();

  requestAnimationFrame(animate);
  return publicApi;
}

if (HAS_DOM) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => initHorizonAutumnGame(), { once: true });
  } else {
    initHorizonAutumnGame();
  }
}

export { initHorizonAutumnGame };
