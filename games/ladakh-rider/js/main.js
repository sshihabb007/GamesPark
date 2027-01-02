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
  buildRealismAuditReport,
} from '../../../js/three-realism-suite.js';
import { BIKES, BIKE_BY_ID, setBikePbrOptions } from './bikes.js';
import {
  TRACK_LENGTH,
  SECTORS,
  SECTOR_BY_ID,
  LANDMARKS,
  createLadakhRoute,
} from './ladakh-route.js';
import { createExpeditionSimulation } from './expedition-physics.js';
import { LadakhAudio } from './audio.js';
import { LadakhStorage, VALID_QUALITY_TIERS } from './storage.js';

window.__GA_READY__ = false;

const FX_LAYER_IDS = Object.freeze([
  'noise',
  'normals',
  'roughness',
  'hdri',
  'shadows',
  'planar',
  'particles',
  'postfx',
]);

const SYNTH_DPAD_VERTICAL_IDS = new Set([9103, 9104]);

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function formatTimeMs(ms) {
  const safe = Math.max(0, Math.floor(Number(ms) || 0));
  const mins = Math.floor(safe / 60000);
  const secs = Math.floor((safe % 60000) / 1000);
  const tenths = Math.floor((safe % 1000) / 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

function toSuiteTier(storageTier) {
  const t = String(storageTier || 'high').toLowerCase();
  if (t === 'standard' || t === 'medium' || t === 'med') return 'medium';
  if (t === 'eco' || t === 'low') return 'eco';
  if (t === 'ultra') return 'ultra';
  return 'high';
}

function toStorageTier(tier) {
  const t = String(tier || 'high').toLowerCase();
  if (t === 'medium' || t === 'med' || t === 'standard') return 'standard';
  if (t === 'eco' || t === 'low') return 'eco';
  if (t === 'ultra') return 'ultra';
  return 'high';
}

function detectTouchDevice() {
  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.isTouchDevice === 'function') {
    return window.GamesParkLandscape.isTouchDevice();
  }
  return Boolean(
    window.matchMedia?.('(pointer: coarse)').matches ||
      (navigator && navigator.maxTouchPoints > 0)
  );
}

const worldEl = document.getElementById('world');
const canvas = document.getElementById('game-canvas');

const btnHub = document.getElementById('btn-hub');
const hudSectorEl = document.getElementById('hud-sector');
const hudAltitudeEl = document.getElementById('hud-altitude');
const hudTempEl = document.getElementById('hud-temp');
const hudLandmarkDistEl = document.getElementById('hud-landmark-dist');
const hudDistEl = document.getElementById('hud-dist');

const btnCam = document.getElementById('btn-cam');
const btnCruise = document.getElementById('btn-cruise');
const btnQuality = document.getElementById('btn-quality');
const btnAudio = document.getElementById('btn-audio');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');

const hudFuelPillEl = document.getElementById('hud-fuel-pill');
const hudFuelEl = document.getElementById('hud-fuel');
const hudFuelMiniFillEl = document.getElementById('hud-fuel-mini-fill');
const hudPsiPillEl = document.getElementById('hud-psi-pill');
const hudPsiEl = document.getElementById('hud-psi');
const btnHorn = document.getElementById('btn-horn');

const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
const hudRoutePctEl = document.getElementById('hud-route-pct');

const fxToggleBtn = document.getElementById('fx-toggle-btn');
const fxCountLabel = document.getElementById('fx-count-label');
const fxPanelEl = document.getElementById('fx-panel');
const fxAllOnBtn = document.getElementById('fx-all-on');
const fxAllOffBtn = document.getElementById('fx-all-off');

const landmarkToastEl = document.getElementById('landmark-toast');
const landmarkToastKickerEl = document.getElementById('landmark-toast-kicker');
const landmarkToastTitleEl = document.getElementById('landmark-toast-title');
const landmarkToastSubEl = document.getElementById('landmark-toast-sub');

const pumpPromptEl = document.getElementById('pump-prompt');
const pumpPromptTitleEl = document.getElementById('pump-prompt-title');
const pumpPromptSubEl = document.getElementById('pump-prompt-sub');
const pumpFillBarEl = document.getElementById('pump-fill-bar');
const btnRefuel = document.getElementById('btn-refuel');

const ignitionOverlayEl = document.getElementById('ignition-overlay');
const btnIgnition = document.getElementById('btn-ignition');
const ignitionLabelEl = document.getElementById('ignition-label');
const ignitionHintEl = document.getElementById('ignition-hint');

const speedoClusterEl = document.getElementById('speedo-cluster');
const hudStatusBadgeEl = document.getElementById('hud-status-badge');
const hudRpmArcEl = document.getElementById('hud-rpm-arc');
const hudGearEl = document.getElementById('hud-gear');
const hudSpeedEl = document.getElementById('hud-speed');
const hudRpmValEl = document.getElementById('hud-rpm-val');
const speedoFuelValEl = document.getElementById('speedo-fuel-val');
const speedoFuelFillEl = document.getElementById('speedo-fuel-fill');
const hudPlateEl = document.getElementById('hud-plate');
const hudLeanEl = document.getElementById('hud-lean');

const touchControlsEl = document.getElementById('touch-controls');

const startModalEl = document.getElementById('start-modal');
const pauseModalEl = document.getElementById('pause-modal');
const finishModalEl = document.getElementById('finish-modal');

const bikeGridEl = document.getElementById('bike-grid');
const bikeTaglineEl = document.getElementById('bike-tagline');
const bikeStatPowerEl = document.getElementById('bike-stat-power');
const bikeValPowerEl = document.getElementById('bike-val-power');
const bikeStatTorqueEl = document.getElementById('bike-stat-torque');
const bikeValTorqueEl = document.getElementById('bike-val-torque');
const bikeStatHandlingEl = document.getElementById('bike-stat-handling');
const bikeValHandlingEl = document.getElementById('bike-val-handling');
const sectorPillsEl = document.getElementById('sector-pills');
const checkFuelEl = document.getElementById('check-fuel');
const checkPsiEl = document.getElementById('check-psi');
const checkIgnitionEl = document.getElementById('check-ignition');
const btnStart = document.getElementById('btn-start');

const readyBestDistEl = document.getElementById('ready-best-dist');
const readyMaxAltEl = document.getElementById('ready-max-alt');
const readyLandmarksEl = document.getElementById('ready-landmarks');
const readyExpeditionsEl = document.getElementById('ready-expeditions');

const pauseSectorLabelEl = document.getElementById('pause-sector-label');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseGarage = document.getElementById('btn-pause-garage');

const finishKickerEl = document.getElementById('finish-kicker');
const finishTitleEl = document.getElementById('finish-title');
const finishSubEl = document.getElementById('finish-sub');
const finishDistEl = document.getElementById('finish-dist');
const finishAltEl = document.getElementById('finish-alt');
const finishLandmarksEl = document.getElementById('finish-landmarks');
const finishTimeEl = document.getElementById('finish-time');
const finishBestDistEl = document.getElementById('finish-best-dist');
const btnFinishRestart = document.getElementById('btn-finish-restart');
const btnFinishGarage = document.getElementById('btn-finish-garage');

const storage = new LadakhStorage();
let saveData = storage.load();
storage.hydrate().then((hydrated) => {
  saveData = hydrated;
  syncReadyStats();
});

let selectedBikeId = BIKE_BY_ID[saveData.selectedBike] ? saveData.selectedBike : BIKES[0].id;
let selectedSectorId = SECTOR_BY_ID[saveData.selectedSector] ? saveData.selectedSector : SECTORS[0].id;
let cameraMode = saveData.camMode === 'cockpit' ? 'cockpit' : 'chase';
let currentStorageTier = VALID_QUALITY_TIERS.includes(saveData.qualityTier) ? saveData.qualityTier : 'high';
let currentSuiteTier = toSuiteTier(currentStorageTier);

let phase = 'ready';
let elapsedTime = 0;
let currentFps = 60;
let contextLost = false;
let toastTimer = 0;
let smoothedMotionStrength = 0;
let cameraSnapped = false;
let fpsGovernor = null;

const audio = new LadakhAudio(saveData.muted);

let qualityProfile = getQualityProfile();
const renderer = createCinemaRenderer(canvas, { exposure: 1.15 });
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.12, 1280);

let env = buildBiomeHdriEnvironment(renderer, scene, 'ladakh-pass', {
  radius: 340,
  clouds: true,
  cloudCount: 54,
  cloudMinY: 74,
  cloudMaxY: 132,
  cloudSpread: 340,
});
scene.fog = new THREE.FogExp2(env.fogColor, env.fogDensity);

const shadowRig = createShadowSunRig(scene, currentSuiteTier, {
  renderer,
  preset: 'ladakh-pass',
  sunDir: env.sunDir,
  ambientIntensity: 0.12,
  frustumRadius: 46,
  lightDistance: 92,
  lookAhead: 12,
  minSunY: 0.44,
  near: 4,
  far: 225,
});

const route = createLadakhRoute({ sunDir: env.sunDir });
scene.add(route.group);

const planarManager = createDirectionalPlanarManager(renderer, currentSuiteTier);
route.initPlanarReflections(planarManager);

const tireVfx = createTireVfxPool(scene, currentSuiteTier);

const postPipeline = createRealismPostPipeline(renderer, scene, camera, {
  tier: currentSuiteTier,
  gradePreset: 'ladakh-pass',
  threshold: 1.32,
  bloomStrength: 0.38,
  bloomEnabled: true,
  motionEnabled: true,
  colorGradingEnabled: true,
  sunShaftsEnabled: true,
  ssaoEnabled: true,
  fxaaEnabled: true,
  ssaoStrength: 0.64,
  ssaoRadius: 0.85,
  aerialStrength: 0.30,
  aerialColor: env.fogColor,
  aerialStart: 64.0,
  aerialEnd: 340.0,
});

const fxState = {
  noise: true,
  normals: true,
  roughness: true,
  hdri: true,
  shadows: true,
  planar: true,
  particles: true,
  postfx: true,
};

function showLandmarkToast(kicker, title, sub, duration = 3.2) {
  if (!landmarkToastEl) return;
  if (landmarkToastKickerEl) landmarkToastKickerEl.textContent = kicker;
  if (landmarkToastTitleEl) landmarkToastTitleEl.textContent = title;
  if (landmarkToastSubEl) landmarkToastSubEl.textContent = sub;
  landmarkToastEl.classList.remove('is-hidden');
  toastTimer = duration;
}

const sim = createExpeditionSimulation({
  track: route,
  scene,
  tireVfx,
  audio,
  onEvent(type, payload) {
    if (type === 'landmark-discovered') {
      const res = storage.discoverLandmark(payload.id);
      saveData = res.save;
      syncReadyStats();
      showLandmarkToast(payload.kicker || 'LANDMARK DISCOVERED', payload.title, payload.sub, 3.6);
    } else if (type === 'engine-started') {
      showLandmarkToast('IGNITION ENGAGED', 'THUMPER RUNNING', 'Roll on throttle — Manali to Leh Highway', 2.0);
    } else if (type === 'refuel-complete') {
      showLandmarkToast('MHS PETROL SERVICE', 'TANK FULL · 17.0 L', 'Tyres topped to 32 PSI · Ready for the Pass', 2.4);
    } else if (type === 'cruise-toggle') {
      showLandmarkToast(
        'HIMALAYAN CRUISE',
        payload.enabled ? `CRUISE LOCKED · ${payload.targetKmh} KM/H` : 'CRUISE DISENGAGED',
        payload.enabled ? 'Touch brake or press U/K to release' : 'Manual throttle active',
        1.7
      );
    }
  },
  onSummit(result) {
    handleSummitComplete(result);
  },
});

function syncFxCheckboxesUi() {
  let activeCount = 0;
  for (let i = 0; i < FX_LAYER_IDS.length; i += 1) {
    const id = FX_LAYER_IDS[i];
    const on = Boolean(fxState[id]);
    if (on) activeCount += 1;
    const input = fxPanelEl ? fxPanelEl.querySelector(`input[data-fx-layer="${id}"]`) : null;
    if (input) input.checked = on;
  }
  if (fxCountLabel) {
    fxCountLabel.textContent = `FX Layers (${activeCount}/${FX_LAYER_IDS.length})`;
  }
}

function applyAllFx() {
  route.setNoiseEnabled(fxState.noise);
  route.setPbrOptions({ normals: fxState.normals, roughness: fxState.roughness });
  setBikePbrOptions({ normals: fxState.normals, roughness: fxState.roughness });

  env.setSkyVisible(fxState.hdri);
  scene.fog.density = fxState.hdri ? env.fogDensity : 0.0;

  shadowRig.setEnabled(fxState.shadows);
  route.setShadowsEnabled(fxState.shadows);
  route.setContactAoVisible(fxState.shadows);

  planarManager.setEnabled(fxState.planar);

  tireVfx.setEnabled(fxState.particles);
  route.setVolumetricEnabled(fxState.particles);

  postPipeline.setSsaoEnabled(fxState.postfx && fxState.shadows);
  postPipeline.setFxaaEnabled(fxState.postfx);
  postPipeline.setBloomEnabled(fxState.postfx);
  postPipeline.setMotionEnabled(fxState.postfx);
  postPipeline.setColorGradingEnabled(fxState.postfx);
  postPipeline.setSunShaftsEnabled(fxState.postfx && fxState.hdri);
  postPipeline.setAerialPerspective({
    strength: fxState.hdri && fxState.postfx ? 0.30 : 0.0,
    color: env.fogColor,
    start: 64.0,
    end: 340.0,
  });

  sim.setVisualFlags({
    volumetric: fxState.particles,
    shadows: fxState.shadows,
    contactAo: fxState.shadows,
  });
  syncFxCheckboxesUi();
}

function setFxLayer(id, on) {
  if (!(id in fxState)) return { ...fxState };
  fxState[id] = Boolean(on);
  applyAllFx();
  return { ...fxState };
}

function setFxAll(on) {
  const val = Boolean(on);
  for (let i = 0; i < FX_LAYER_IDS.length; i += 1) {
    fxState[FX_LAYER_IDS[i]] = val;
  }
  applyAllFx();
  return { ...fxState };
}

if (fxToggleBtn && fxPanelEl) {
  fxToggleBtn.addEventListener('click', () => {
    const nextOpen = fxPanelEl.hidden;
    fxPanelEl.hidden = !nextOpen;
    fxToggleBtn.setAttribute('aria-expanded', String(nextOpen));
  });
}

if (fxAllOnBtn) fxAllOnBtn.addEventListener('click', () => setFxAll(true));
if (fxAllOffBtn) fxAllOffBtn.addEventListener('click', () => setFxAll(false));

if (fxPanelEl) {
  fxPanelEl.addEventListener('change', (e) => {
    const input = e.target.closest('input[data-fx-layer]');
    if (!input) return;
    setFxLayer(input.dataset.fxLayer, input.checked);
  });
}

function setModalPhase(nextPhase) {
  phase = nextPhase;
  const isModal = phase !== 'playing';
  document.body.classList.toggle('modal-open', isModal);

  if (startModalEl) startModalEl.hidden = phase !== 'ready';
  if (pauseModalEl) pauseModalEl.hidden = phase !== 'paused';
  if (finishModalEl) finishModalEl.hidden = phase !== 'finish';

  if (btnRestart) btnRestart.hidden = phase === 'ready';
  if (btnPause) btnPause.hidden = phase !== 'playing';
}

function syncAudioUi() {
  const muted = audio.isMuted();
  if (btnAudio) btnAudio.setAttribute('aria-pressed', String(muted));
  if (iconSndOn) iconSndOn.hidden = muted;
  if (iconSndOff) iconSndOff.hidden = !muted;
}

function syncCameraUi() {
  if (!btnCam) return;
  const isCockpit = cameraMode === 'cockpit';
  btnCam.textContent = isCockpit ? 'CAM: COCKPIT' : 'CAM: CHASE';
  btnCam.classList.toggle('is-cockpit', isCockpit);
}

function syncQualityUi() {
  if (btnQuality) {
    btnQuality.textContent = currentStorageTier.toUpperCase();
  }
}

function syncGarageUi() {
  const spec = BIKE_BY_ID[selectedBikeId] || BIKES[0];
  if (bikeTaglineEl) bikeTaglineEl.textContent = spec.tagline;
  if (bikeStatPowerEl) bikeStatPowerEl.style.width = `${spec.stats.power}%`;
  if (bikeValPowerEl) bikeValPowerEl.textContent = String(spec.stats.power);
  if (bikeStatTorqueEl) bikeStatTorqueEl.style.width = `${spec.stats.torque}%`;
  if (bikeValTorqueEl) bikeValTorqueEl.textContent = String(spec.stats.torque);
  if (bikeStatHandlingEl) bikeStatHandlingEl.style.width = `${spec.stats.handling}%`;
  if (bikeValHandlingEl) bikeValHandlingEl.textContent = String(spec.stats.handling);
  if (hudPlateEl) hudPlateEl.textContent = spec.plate;
  if (checkFuelEl) checkFuelEl.textContent = `${spec.perf.fuelTankL.toFixed(1)} L`;
  if (checkPsiEl) checkPsiEl.textContent = '32 PSI';
  if (checkIgnitionEl) checkIgnitionEl.textContent = 'KEY READY';

  if (bikeGridEl) {
    bikeGridEl.querySelectorAll('[data-bike]').forEach((card) => {
      const active = card.dataset.bike === selectedBikeId;
      card.classList.toggle('is-active', active);
      card.setAttribute('aria-checked', String(active));
    });
  }

  if (sectorPillsEl) {
    sectorPillsEl.querySelectorAll('[data-sector]').forEach((pill) => {
      const active = pill.dataset.sector === selectedSectorId;
      pill.classList.toggle('is-active', active);
      pill.setAttribute('aria-checked', String(active));
    });
  }

  syncCameraUi();
  syncQualityUi();
}

function syncReadyStats() {
  if (readyBestDistEl) {
    readyBestDistEl.textContent = `${Number(saveData.bestDistanceKm || 0).toFixed(1)} km`;
  }
  if (readyMaxAltEl) {
    readyMaxAltEl.textContent = `${Number(saveData.highestAltitudeM || 2052).toLocaleString()} m`;
  }
  if (readyLandmarksEl) {
    const cnt = Array.isArray(saveData.landmarksDiscovered) ? saveData.landmarksDiscovered.length : 0;
    readyLandmarksEl.textContent = `${cnt} / ${LANDMARKS.length}`;
  }
  if (readyExpeditionsEl) {
    readyExpeditionsEl.textContent = String(saveData.expeditionsCompleted || 0);
  }
}

function selectBike(bikeId) {
  if (!BIKE_BY_ID[bikeId]) return selectedBikeId;
  selectedBikeId = bikeId;
  saveData = storage.savePrefs({ selectedBike: selectedBikeId });
  syncGarageUi();
  sim.swapBikeModel(selectedBikeId);
  applyAllFx();
  return selectedBikeId;
}

function selectSector(sectorId) {
  if (!SECTOR_BY_ID[sectorId]) return selectedSectorId;
  selectedSectorId = sectorId;
  saveData = storage.savePrefs({ selectedSector: selectedSectorId });
  syncGarageUi();
  sim.teleportToSector(selectedSectorId, { keepEngineState: phase === 'playing' });
  cameraSnapped = false;
  const snap = sim.getSnapshot();
  updateCamera(0.016, snap);
  updateHud(snap, 0);
  drawMinimap(snap);
  return selectedSectorId;
}

function setCamera(mode) {
  if (mode !== 'chase' && mode !== 'cockpit') return cameraMode;
  cameraMode = mode;
  sim.setCameraMode(cameraMode);
  saveData = storage.savePrefs({ camMode: cameraMode });
  syncCameraUi();
  cameraSnapped = false;
  return cameraMode;
}

function setQuality(tierInput) {
  const nextStorage = toStorageTier(tierInput);
  const nextSuite = toSuiteTier(nextStorage);
  currentStorageTier = nextStorage;
  currentSuiteTier = nextSuite;
  saveData = storage.savePrefs({ qualityTier: currentStorageTier });
  shadowRig.setQuality(currentSuiteTier);
  planarManager.setQuality(currentSuiteTier);
  tireVfx.setQuality(currentSuiteTier);
  postPipeline.setQuality(currentSuiteTier);
  syncQualityUi();
  resizeRenderer();
  applyAllFx();
  return currentStorageTier;
}

function startExpedition(sectorArg, bikeArg) {
  audio.unlock();
  if (typeof sectorArg === 'string' && SECTOR_BY_ID[sectorArg]) {
    selectedSectorId = sectorArg;
  } else if (sectorArg && typeof sectorArg === 'object') {
    if (sectorArg.sector && SECTOR_BY_ID[sectorArg.sector]) selectedSectorId = sectorArg.sector;
    if (sectorArg.sectorId && SECTOR_BY_ID[sectorArg.sectorId]) selectedSectorId = sectorArg.sectorId;
    if (sectorArg.bike && BIKE_BY_ID[sectorArg.bike]) selectedBikeId = sectorArg.bike;
    if (sectorArg.bikeId && BIKE_BY_ID[sectorArg.bikeId]) selectedBikeId = sectorArg.bikeId;
    if (sectorArg.camera === 'chase' || sectorArg.camera === 'cockpit') cameraMode = sectorArg.camera;
  }
  if (typeof bikeArg === 'string' && BIKE_BY_ID[bikeArg]) {
    selectedBikeId = bikeArg;
  }

  saveData = storage.savePrefs({
    selectedBike: selectedBikeId,
    selectedSector: selectedSectorId,
    camMode: cameraMode,
  });
  syncGarageUi();
  clearInputs();

  sim.initExpedition({
    bikeId: selectedBikeId,
    sectorId: selectedSectorId,
    camMode: cameraMode,
    startRunning: false,
  });
  applyAllFx();
  setModalPhase('playing');
  cameraSnapped = false;

  const snap = sim.getSnapshot();
  updateCamera(0.016, snap);
  updateHud(snap, 0);
  drawMinimap(snap);
  return getQaState();
}

function teleportToSector(sectorId) {
  if (!SECTOR_BY_ID[sectorId]) return getQaState();
  selectedSectorId = sectorId;
  if (phase !== 'playing') {
    startExpedition(sectorId, selectedBikeId);
    sim.turnIgnition();
  } else {
    sim.teleportToSector(sectorId, { keepEngineState: true });
  }
  cameraSnapped = false;
  const snap = sim.getSnapshot();
  updateCamera(0.016, snap);
  updateHud(snap, 0);
  drawMinimap(snap);
  renderFrame(0.016);
  return getQaState();
}

function pauseExpedition() {
  if (phase !== 'playing') return;
  clearInputs();
  setModalPhase('paused');
  const snap = sim.getSnapshot();
  if (pauseSectorLabelEl && snap.sector) {
    pauseSectorLabelEl.textContent = `${BIKE_BY_ID[selectedBikeId].name} parked at ${snap.sector.shortName} (▲ ${snap.player.altitudeM.toLocaleString()} m). Resume your Himalayan ride or switch bikes.`;
  }
  audio.updateEngine({ active: false, paused: true });
}

function resumeExpedition() {
  if (phase !== 'paused') return;
  audio.unlock();
  setModalPhase('playing');
  audio.updateEngine({ active: true, paused: false });
}

function returnToGarage() {
  const snapBefore = sim.getSnapshot();
  if (snapBefore.player && snapBefore.player.distanceM > 120) {
    saveData = storage.recordExpedition({
      distanceKm: snapBefore.player.distanceM / 1000,
      maxAltitudeM: snapBefore.player.maxAltitudeM,
      landmarks: snapBefore.landmarksDiscovered,
      completed: snapBefore.summitAwarded,
      timeMs: snapBefore.runTimeMs,
      selectedBike: selectedBikeId,
      selectedSector: selectedSectorId,
    });
  }
  clearInputs();
  setModalPhase('ready');
  cameraSnapped = false;
  sim.initExpedition({
    bikeId: selectedBikeId,
    sectorId: selectedSectorId,
    camMode: cameraMode,
    startRunning: false,
  });
  sim.stepShowcase(0.016, elapsedTime);
  applyAllFx();
  const snap = sim.getSnapshot();
  updateCamera(0.016, snap);
  audio.updateEngine({ active: false, paused: true });
  syncReadyStats();
  return getQaState();
}

function handleSummitComplete(result) {
  clearInputs();
  setModalPhase('finish');
  audio.updateEngine({ active: false, paused: false });

  saveData = storage.recordExpedition({
    distanceKm: result.distanceKm,
    maxAltitudeM: result.maxAltitudeM,
    landmarks: result.landmarks,
    completed: true,
    timeMs: result.timeMs,
    selectedBike: result.bikeId,
    selectedSector: result.sectorId,
  });
  syncReadyStats();

  if (finishKickerEl) finishKickerEl.textContent = 'MANALI TO LEH · SUMMIT CONQUERED';
  if (finishTitleEl) finishTitleEl.textContent = 'KHARDUNG LA · 5,331 M!';
  if (finishSubEl) {
    finishSubEl.textContent = `You conquered Khardung La on the ${BIKE_BY_ID[selectedBikeId].name} across ${result.distanceKm.toFixed(2)} km of Himalayan passes.`;
  }
  if (finishDistEl) finishDistEl.textContent = `${result.distanceKm.toFixed(2)} km`;
  if (finishAltEl) finishAltEl.textContent = `${result.maxAltitudeM.toLocaleString()} m`;
  if (finishLandmarksEl) finishLandmarksEl.textContent = `${result.landmarks.length} / ${LANDMARKS.length}`;
  if (finishTimeEl) finishTimeEl.textContent = formatTimeMs(result.timeMs);
  if (finishBestDistEl) {
    finishBestDistEl.textContent = `${saveData.bestDistanceKm.toFixed(2)} km · ▲ ${saveData.highestAltitudeM.toLocaleString()} m`;
  }
}

const camTargetPos = new THREE.Vector3();
const camTargetLook = new THREE.Vector3();
const camDesiredUp = new THREE.Vector3(0, 1, 0);
const camCurrentLook = new THREE.Vector3();
const camFwdScratch = new THREE.Vector3();
const camRightScratch = new THREE.Vector3();
const shadowTargetVec = new THREE.Vector3();
const shadowFwdVec = new THREE.Vector3();

function updateCamera(dt, snap) {
  const p = snap.player;
  if (!p) return;

  if (phase === 'ready') {
    const orbitAng = elapsedTime * 0.26 + 0.58;
    const rad = 3.65;
    const bx = p.worldPos.x;
    const by = p.worldPos.y + 0.84;
    const bz = p.worldPos.z;

    const camX = bx + Math.sin(orbitAng) * rad;
    const camY = by + 0.62 + Math.sin(elapsedTime * 0.35) * 0.08;
    const camZ = bz + Math.cos(orbitAng) * rad;
    camTargetPos.set(camX, camY, camZ);

    camFwdScratch.set(bx - camX, by - camY, bz - camZ).normalize();
    camRightScratch.crossVectors(camFwdScratch, THREE.Object3D.DEFAULT_UP).normalize();
    const rightOffsetBias = window.innerWidth >= 780 ? -0.95 : -0.35;
    camTargetLook.set(
      bx + camRightScratch.x * rightOffsetBias,
      by - 0.04,
      bz + camRightScratch.z * rightOffsetBias
    );

    camera.fov = 44;
    camera.up.set(0, 1, 0);
    if (!cameraSnapped) {
      camera.position.copy(camTargetPos);
      camCurrentLook.copy(camTargetLook);
      cameraSnapped = true;
    } else {
      const a = 1 - Math.exp(-5.0 * dt);
      camera.position.lerp(camTargetPos, a);
      camCurrentLook.lerp(camTargetLook, a);
    }
    camera.lookAt(camCurrentLook);
    camera.updateProjectionMatrix();
  } else if (cameraMode === 'cockpit' && p.rig) {
    p.rig.getCockpitCameraPose(camTargetPos, camTargetLook, camDesiredUp);
    camera.position.copy(camTargetPos);
    camera.up.lerp(camDesiredUp, cameraSnapped ? clamp(dt * 12, 0, 1) : 1).normalize();
    camera.lookAt(camTargetLook);
    const targetFov = 64 + clamp(p.speedKmh / 190, 0, 1) * 10;
    camera.fov += (targetFov - camera.fov) * clamp(dt * 7, 0, 1);
    camera.updateProjectionMatrix();
    cameraSnapped = true;
  } else {
    const sp = route.sampleAt(p.s);
    const fwdX = -Math.sin(p.yaw);
    const fwdZ = -Math.cos(p.yaw);
    const speedRatio = clamp(p.speedKmh / 185, 0, 1);
    const followDist = 4.35 + speedRatio * 0.80;
    const followHeight = 1.78 + speedRatio * 0.14;

    camTargetPos.set(
      p.worldPos.x - fwdX * followDist + sp.rx * (p.leanAngle * 0.52),
      p.worldPos.y + followHeight,
      p.worldPos.z - fwdZ * followDist + sp.rz * (p.leanAngle * 0.52)
    );
    camTargetLook.set(
      p.worldPos.x + fwdX * 8.0,
      p.worldPos.y + 1.12,
      p.worldPos.z + fwdZ * 8.0
    );

    const bankRoll = clamp(p.leanAngle * 0.20, -0.16, 0.16);
    camDesiredUp.set(Math.sin(bankRoll) * sp.rx, Math.cos(bankRoll), Math.sin(bankRoll) * sp.rz).normalize();

    if (!cameraSnapped) {
      camera.position.copy(camTargetPos);
      camCurrentLook.copy(camTargetLook);
      camera.up.copy(camDesiredUp);
      cameraSnapped = true;
    } else {
      const posAlpha = 1 - Math.exp(-10.5 * dt);
      const lookAlpha = 1 - Math.exp(-13.5 * dt);
      camera.position.lerp(camTargetPos, posAlpha);
      camCurrentLook.lerp(camTargetLook, lookAlpha);
      camera.up.lerp(camDesiredUp, clamp(dt * 8.5, 0, 1)).normalize();
    }
    camera.lookAt(camCurrentLook);
    const targetFov = 58 + speedRatio * 12;
    camera.fov += (targetFov - camera.fov) * clamp(dt * 6.5, 0, 1);
    camera.updateProjectionMatrix();
  }

  shadowTargetVec.set(p.worldPos.x, p.worldPos.y, p.worldPos.z);
  shadowFwdVec.set(-Math.sin(p.yaw), 0, -Math.cos(p.yaw));
  shadowRig.updateTarget(shadowTargetVec, shadowFwdVec, 46);
}

function updateHud(snap, dt) {
  const p = snap.player;
  if (!p) return;

  if (hudSectorEl && p.sector) hudSectorEl.textContent = p.sector.name;
  if (hudAltitudeEl) hudAltitudeEl.textContent = `▲ ${p.altitudeM.toLocaleString()} m`;
  if (hudTempEl) hudTempEl.textContent = `${p.tempC}°C`;
  if (hudDistEl) hudDistEl.textContent = `${(p.distanceM / 1000).toFixed(2)} km`;
  if (hudRoutePctEl) hudRoutePctEl.textContent = `${snap.routePct}% LEH`;

  if (hudLandmarkDistEl && snap.nextLandmark) {
    const lm = snap.nextLandmark.landmark;
    const dM = snap.nextLandmark.distM;
    const shortTag = lm.sectorId === 'solang'
      ? 'PETROL'
      : lm.sectorId === 'atal-tunnel'
        ? 'ATAL TUNNEL'
        : lm.sectorId === 'keylong'
          ? 'NALLAH'
          : lm.sectorId === 'pangong'
            ? 'PANGONG'
            : 'KHARDUNG LA';
    hudLandmarkDistEl.textContent = dM >= 1000 ? `${shortTag} ${(dM / 1000).toFixed(1)}km` : `${shortTag} ${dM}m`;
  }

  const fuelPct = clamp((p.fuelL / Math.max(1, p.maxFuelL)) * 100, 0, 100);
  if (hudFuelEl) hudFuelEl.textContent = `${p.fuelL.toFixed(1)} L`;
  if (hudFuelMiniFillEl) hudFuelMiniFillEl.style.width = `${fuelPct.toFixed(0)}%`;
  if (hudFuelPillEl) hudFuelPillEl.classList.toggle('is-low', p.lowFuel);
  if (speedoFuelValEl) speedoFuelValEl.textContent = `${p.fuelL.toFixed(1)} L`;
  if (speedoFuelFillEl) speedoFuelFillEl.style.width = `${fuelPct.toFixed(0)}%`;

  if (hudPsiEl) hudPsiEl.textContent = `${Math.round(p.tyrePsi)} PSI`;
  if (hudPsiPillEl) hudPsiPillEl.classList.toggle('is-low', p.tyrePsi < 29.5);

  if (btnCruise) {
    btnCruise.setAttribute('aria-pressed', String(p.cruiseControl));
    btnCruise.classList.toggle('is-active', p.cruiseControl);
    btnCruise.textContent = p.cruiseControl ? `CRUISE ${Math.round(p.cruiseTargetKmh)}` : 'CRUISE';
  }

  const rpmPct = clamp((p.rpm / Math.max(5000, p.maxRpm)) * 100, 0, 100);
  const isRedline = p.engineRunning && p.rpm >= p.redlineRpm;
  if (hudRpmArcEl) hudRpmArcEl.style.strokeDashoffset = (100 - rpmPct).toFixed(1);
  if (speedoClusterEl) speedoClusterEl.classList.toggle('is-redline', isRedline);
  if (hudGearEl) {
    hudGearEl.textContent = p.gear === 0 ? 'N' : String(p.gear);
    hudGearEl.classList.toggle('is-neutral', p.gear === 0);
  }
  if (hudSpeedEl) hudSpeedEl.textContent = String(Math.round(p.speedKmh));
  if (hudRpmValEl) hudRpmValEl.textContent = `${(p.rpm / 1000).toFixed(1)}k RPM`;
  if (hudPlateEl) hudPlateEl.textContent = p.spec.plate;
  if (hudLeanEl) hudLeanEl.textContent = `${snap.leanDeg}° LEAN`;

  if (hudStatusBadgeEl) {
    if (p.waterSplash > 0.25) {
      hudStatusBadgeEl.hidden = false;
      hudStatusBadgeEl.textContent = 'GLACIER CROSSING';
      hudStatusBadgeEl.className = 'hud-status-badge';
    } else if (p.inTunnel) {
      hudStatusBadgeEl.hidden = false;
      hudStatusBadgeEl.textContent = 'ATAL TUNNEL';
      hudStatusBadgeEl.className = 'hud-status-badge is-gold';
    } else if (p.lowFuel) {
      hudStatusBadgeEl.hidden = false;
      hudStatusBadgeEl.textContent = 'LOW FUEL';
      hudStatusBadgeEl.className = 'hud-status-badge is-warn';
    } else if (p.cruiseControl) {
      hudStatusBadgeEl.hidden = false;
      hudStatusBadgeEl.textContent = `CRUISE ${Math.round(p.cruiseTargetKmh)} KM/H`;
      hudStatusBadgeEl.className = 'hud-status-badge is-gold';
    } else {
      hudStatusBadgeEl.hidden = true;
    }
  }

  if (ignitionOverlayEl && btnIgnition) {
    const showIgnition = phase === 'playing' && !p.engineRunning;
    ignitionOverlayEl.hidden = !showIgnition;
    const isCranking = p.crankTimer > 0;
    btnIgnition.classList.toggle('is-cranking', isCranking);
    btnIgnition.classList.toggle('is-running', p.engineRunning);
    if (ignitionLabelEl) {
      ignitionLabelEl.textContent = isCranking ? 'CRANKING...' : 'TURN KEY [I / K]';
    }
    if (ignitionHintEl) {
      ignitionHintEl.textContent = isCranking
        ? 'Starter motor engaging Himalayan thumper...'
        : 'Click Ignition, press I / K, or hold Gas to crank';
    }
  }

  if (pumpPromptEl) {
    const showPump = phase === 'playing' && p.nearPump;
    pumpPromptEl.hidden = !showPump;
    if (showPump) {
      if (pumpPromptTitleEl) pumpPromptTitleEl.textContent = p.nearestPumpName || 'MHS PETROL PUMP';
      if (pumpPromptSubEl) {
        pumpPromptSubEl.textContent = p.refueling
          ? `Refueling tank... ${p.fuelL.toFixed(1)} / ${p.maxFuelL.toFixed(1)} L`
          : 'Slow down in bay, hold F, or tap REFUEL for 17.0 L & 32 PSI';
      }
      if (pumpFillBarEl) pumpFillBarEl.style.width = `${fuelPct.toFixed(0)}%`;
    }
  }

  if (toastTimer > 0) {
    toastTimer = Math.max(0, toastTimer - dt);
    if (toastTimer <= 0 && landmarkToastEl) {
      landmarkToastEl.classList.add('is-hidden');
    }
  }
}

const minimapData = route.getMinimapData();

function drawMinimap(snap) {
  if (!minimapCtx || !minimapCanvas) return;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  minimapCtx.clearRect(0, 0, w, h);

  const b = minimapData.bounds;
  const spanX = Math.max(1, b.maxX - b.minX);
  const spanZ = Math.max(1, b.maxZ - b.minZ);
  const pad = 14;
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
  const offX = (w - spanX * scale) * 0.5;
  const offY = (h - spanZ * scale) * 0.5;
  const mapPt = (x, z) => [offX + (x - b.minX) * scale, offY + (z - b.minZ) * scale];

  const [lx, ly] = mapPt(minimapData.lake.x, minimapData.lake.z);
  minimapCtx.fillStyle = 'rgba(2, 132, 199, 0.45)';
  minimapCtx.beginPath();
  minimapCtx.ellipse(
    lx,
    ly,
    Math.max(6, minimapData.lake.width * scale * 0.45),
    Math.max(5, minimapData.lake.height * scale * 0.45),
    0,
    0,
    Math.PI * 2
  );
  minimapCtx.fill();

  const pts = minimapData.points;
  minimapCtx.strokeStyle = 'rgba(148, 163, 184, 0.36)';
  minimapCtx.lineWidth = 5.5;
  minimapCtx.lineJoin = 'round';
  minimapCtx.beginPath();
  for (let i = 0; i < pts.length; i += 1) {
    const [mx, my] = mapPt(pts[i].x, pts[i].z);
    if (i === 0) minimapCtx.moveTo(mx, my);
    else minimapCtx.lineTo(mx, my);
  }
  minimapCtx.closePath();
  minimapCtx.stroke();

  minimapCtx.strokeStyle = '#38bdf8';
  minimapCtx.lineWidth = 2.2;
  minimapCtx.stroke();

  const lms = minimapData.landmarks;
  for (let i = 0; i < lms.length; i += 1) {
    const [mx, my] = mapPt(lms[i].x, lms[i].z);
    minimapCtx.fillStyle = '#fbbf24';
    minimapCtx.beginPath();
    minimapCtx.arc(mx, my, 2.7, 0, Math.PI * 2);
    minimapCtx.fill();
  }

  const p = snap.player;
  if (p) {
    const [px, py] = mapPt(p.worldPos.x, p.worldPos.z);
    minimapCtx.fillStyle = '#ffffff';
    minimapCtx.strokeStyle = '#f59e0b';
    minimapCtx.lineWidth = 2.2;
    minimapCtx.beginPath();
    minimapCtx.arc(px, py, 4.4, 0, Math.PI * 2);
    minimapCtx.fill();
    minimapCtx.stroke();
  }
}

const keyInput = {
  left: false,
  right: false,
  gas: false,
  brake: false,
  refuel: false,
};

const touchBtnInput = {
  left: false,
  right: false,
  gas: false,
  brake: false,
};

const touchBtnDirect = {
  left: false,
  right: false,
  gas: false,
  brake: false,
};

let pendingIgnition = false;
const touchResetters = [];

function clearInputs() {
  keyInput.left = false;
  keyInput.right = false;
  keyInput.gas = false;
  keyInput.brake = false;
  keyInput.refuel = false;
  touchBtnInput.left = false;
  touchBtnInput.right = false;
  touchBtnInput.gas = false;
  touchBtnInput.brake = false;
  touchBtnDirect.left = false;
  touchBtnDirect.right = false;
  touchBtnDirect.gas = false;
  touchBtnDirect.brake = false;
  pendingIgnition = false;
  for (let i = 0; i < touchResetters.length; i += 1) touchResetters[i]();
  if (touchControlsEl) {
    touchControlsEl.querySelectorAll('.pad-btn.is-pressed').forEach((el) => el.classList.remove('is-pressed'));
  }
}

function readDpadSnapshot() {
  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.getDpadVector === 'function') {
    return window.GamesParkLandscape.getDpadVector();
  }
  return { x: 0, y: 0, mag: 0, active: false };
}

function readCombinedInput() {
  const dpad = readDpadSnapshot();
  const dpadActive = Boolean(dpad && dpad.active);

  const kbSteer = (keyInput.right ? 1 : 0) - (keyInput.left ? 1 : 0);
  const touchSteer = (touchBtnInput.right ? 1 : 0) - (touchBtnInput.left ? 1 : 0);
  const steer = dpadActive ? clamp(dpad.x, -1, 1) : kbSteer !== 0 ? kbSteer : touchSteer;

  const dpadGas = dpadActive && dpad.y < -0.15 ? Math.min(1, (-dpad.y - 0.15) / 0.85) : 0;
  const dpadBrake = dpadActive && dpad.y > 0.15 ? Math.min(1, (dpad.y - 0.15) / 0.85) : 0;
  const gasBtnHeld = dpadActive ? touchBtnDirect.gas : touchBtnInput.gas;
  const brakeBtnHeld = dpadActive ? touchBtnDirect.brake : touchBtnInput.brake;

  const throttleAuthority = Math.max(keyInput.gas || gasBtnHeld ? 1 : 0, dpadGas);
  const brakeAuthority = Math.max(keyInput.brake || brakeBtnHeld ? 1 : 0, dpadBrake);

  const ignitionPressed = pendingIgnition;
  pendingIgnition = false;

  return {
    steer,
    throttle: throttleAuthority > 0,
    throttleAuthority,
    brake: brakeAuthority > 0,
    brakeAuthority,
    refuelHeld: keyInput.refuel,
    ignitionPressed,
  };
}

function setTouchVisible(visible) {
  const show = Boolean(visible);
  if (touchControlsEl) {
    touchControlsEl.classList.toggle('is-visible', show);
    touchControlsEl.classList.toggle('is-forced-off', !show);
  }
  document.body.classList.toggle('touch-ui-active', show);
}

function bindHoldTouchButton(selector, keyName) {
  const btn = document.querySelector(selector);
  if (!btn) return;
  const activeIds = new Set();
  const directIds = new Set();

  const syncHeld = () => {
    const held = activeIds.size > 0;
    touchBtnInput[keyName] = held;
    touchBtnDirect[keyName] = directIds.size > 0;
    btn.classList.toggle('is-pressed', held);
  };

  touchResetters.push(() => {
    activeIds.clear();
    directIds.clear();
  });

  const press = (e) => {
    if (e && e.cancelable) e.preventDefault();
    audio.unlock();
    const pid = e && e.pointerId !== undefined ? e.pointerId : 0;
    activeIds.add(pid);
    if (!SYNTH_DPAD_VERTICAL_IDS.has(pid)) directIds.add(pid);
    syncHeld();
  };

  const release = (e) => {
    if (e && e.cancelable) e.preventDefault();
    const pid = e && e.pointerId !== undefined ? e.pointerId : 0;
    activeIds.delete(pid);
    directIds.delete(pid);
    syncHeld();
  };

  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('lostpointercapture', release);
}

function bindTapTouchButton(selector, onTap) {
  const btn = document.querySelector(selector);
  if (!btn) return;
  const press = (e) => {
    if (e && e.cancelable) e.preventDefault();
    audio.unlock();
    btn.classList.add('is-pressed');
    if (phase === 'playing') onTap();
  };
  const release = (e) => {
    if (e && e.cancelable) e.preventDefault();
    btn.classList.remove('is-pressed');
  };
  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('lostpointercapture', release);
}

bindHoldTouchButton('[data-touch="left"]', 'left');
bindHoldTouchButton('[data-touch="right"]', 'right');
bindHoldTouchButton('[data-touch="gas"]', 'gas');
bindHoldTouchButton('[data-touch="brake"]', 'brake');

bindTapTouchButton('[data-touch="cruise"]', () => {
  sim.toggleCruise();
});

bindTapTouchButton('[data-touch="key"]', () => {
  const snap = sim.getSnapshot();
  if (snap.player && !snap.player.engineRunning) {
    pendingIgnition = true;
  } else {
    sim.soundHorn();
  }
});

if (btnIgnition) {
  btnIgnition.addEventListener('click', () => {
    audio.unlock();
    if (phase === 'playing') sim.turnIgnition();
  });
}

if (btnRefuel) {
  btnRefuel.addEventListener('click', () => {
    audio.unlock();
    if (phase === 'playing') sim.refuelNow();
  });
}

if (btnHorn) {
  btnHorn.addEventListener('click', () => {
    audio.unlock();
    sim.soundHorn();
  });
}

if (btnCruise) {
  btnCruise.addEventListener('click', () => {
    audio.unlock();
    if (phase === 'playing') sim.toggleCruise();
  });
}

if (btnCam) {
  btnCam.addEventListener('click', () => {
    audio.unlock();
    setCamera(cameraMode === 'chase' ? 'cockpit' : 'chase');
  });
}

if (btnQuality) {
  btnQuality.addEventListener('click', () => {
    const idx = VALID_QUALITY_TIERS.indexOf(currentStorageTier);
    const next = VALID_QUALITY_TIERS[(idx + 1) % VALID_QUALITY_TIERS.length];
    setQuality(next);
  });
}

if (btnAudio) {
  btnAudio.addEventListener('click', () => {
    audio.unlock();
    const muted = audio.toggleMute();
    saveData = storage.savePrefs({ muted });
    syncAudioUi();
  });
}

if (btnHub) {
  btnHub.addEventListener('click', (e) => {
    if (window.parent && window.parent !== window && typeof window.parent.postMessage === 'function') {
      e.preventDefault();
      window.parent.postMessage({ type: 'GAMESPARK_EXIT_TO_HUB', gameId: 'ladakh-rider' }, '*');
    }
  });
}

if (bikeGridEl) {
  bikeGridEl.addEventListener('click', (e) => {
    const card = e.target.closest('[data-bike]');
    if (!card) return;
    audio.unlock();
    selectBike(card.dataset.bike);
  });
}

if (sectorPillsEl) {
  sectorPillsEl.addEventListener('click', (e) => {
    const pill = e.target.closest('[data-sector]');
    if (!pill) return;
    audio.unlock();
    selectSector(pill.dataset.sector);
  });
}

if (btnStart) btnStart.addEventListener('click', () => startExpedition());
if (btnPause) btnPause.addEventListener('click', () => pauseExpedition());
if (btnResume) btnResume.addEventListener('click', () => resumeExpedition());
if (btnRestart) btnRestart.addEventListener('click', () => startExpedition());
if (btnPauseRestart) btnPauseRestart.addEventListener('click', () => startExpedition());
if (btnPauseGarage) btnPauseGarage.addEventListener('click', () => returnToGarage());
if (btnFinishRestart) btnFinishRestart.addEventListener('click', () => startExpedition());
if (btnFinishGarage) btnFinishGarage.addEventListener('click', () => returnToGarage());

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (
    code === 'ArrowLeft' ||
    code === 'ArrowRight' ||
    code === 'ArrowUp' ||
    code === 'ArrowDown' ||
    code === 'Space'
  ) {
    if (phase === 'playing') e.preventDefault();
  }

  if (code === 'ArrowLeft' || code === 'KeyA') keyInput.left = true;
  else if (code === 'ArrowRight' || code === 'KeyD') keyInput.right = true;
  else if (code === 'ArrowUp' || code === 'KeyW') keyInput.gas = true;
  else if (code === 'ArrowDown' || code === 'KeyS') keyInput.brake = true;
  else if (code === 'KeyF') keyInput.refuel = true;
  else if (code === 'KeyI' && !e.repeat && phase === 'playing') {
    audio.unlock();
    pendingIgnition = true;
  } else if (code === 'KeyK' && !e.repeat && phase === 'playing') {
    audio.unlock();
    const snap = sim.getSnapshot();
    if (snap.player && !snap.player.engineRunning) {
      pendingIgnition = true;
    } else {
      sim.toggleCruise();
    }
  } else if (code === 'KeyU' && !e.repeat && phase === 'playing') {
    audio.unlock();
    sim.toggleCruise();
  } else if (code === 'KeyH' && !e.repeat) {
    audio.unlock();
    sim.soundHorn();
  } else if (code === 'KeyC' && !e.repeat) {
    setCamera(cameraMode === 'chase' ? 'cockpit' : 'chase');
  } else if (code === 'KeyM' && !e.repeat) {
    const muted = audio.toggleMute();
    saveData = storage.savePrefs({ muted });
    syncAudioUi();
  } else if ((code === 'KeyP' || code === 'Escape') && !e.repeat) {
    if (phase === 'playing') pauseExpedition();
    else if (phase === 'paused') resumeExpedition();
  } else if (code === 'KeyR' && !e.repeat && phase !== 'ready') {
    startExpedition();
  } else if (code === 'Enter' && !e.repeat && phase === 'ready') {
    startExpedition();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') keyInput.left = false;
  else if (code === 'ArrowRight' || code === 'KeyD') keyInput.right = false;
  else if (code === 'ArrowUp' || code === 'KeyW') keyInput.gas = false;
  else if (code === 'ArrowDown' || code === 'KeyS') keyInput.brake = false;
  else if (code === 'KeyF') keyInput.refuel = false;
});

window.addEventListener('blur', clearInputs);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInputs();
    if (phase === 'playing') pauseExpedition();
    else audio.updateEngine({ active: false, paused: true });
  }
});

function resizeRenderer() {
  const stage =
    window.GamesParkLandscape && typeof window.GamesParkLandscape.getStageSize === 'function'
      ? window.GamesParkLandscape.getStageSize(worldEl)
      : {
          width: worldEl.clientWidth || window.innerWidth,
          height: worldEl.clientHeight || window.innerHeight,
        };
  const stageWidth = Math.max(1, Math.round(stage.width));
  const stageHeight = Math.max(1, Math.round(stage.height));
  qualityProfile = getQualityProfile();
  const dprCap =
    currentSuiteTier === 'ultra'
      ? 2.0
      : currentSuiteTier === 'high'
        ? 1.5
        : currentSuiteTier === 'medium'
          ? 1.2
          : 1.0;
  const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
  renderer.setPixelRatio(dpr);
  renderer.setSize(stageWidth, stageHeight, false);
  camera.aspect = stageWidth / stageHeight;
  camera.updateProjectionMatrix();
  postPipeline.setSize(stageWidth, stageHeight, dpr);
  planarManager.resize(stageWidth, stageHeight);
}

function bindGraphicsGovernor() {
  if (!window.GamesParkGraphics) return;
  if (!fpsGovernor) {
    fpsGovernor = window.GamesParkGraphics.createFpsGovernor({
      thresholdFps: 44,
      windowMs: 2400,
      onStepDown(profile) {
        if (profile && profile.tier) setQuality(profile.tier);
      },
    });
  }
}

bindWebGLRecovery(
  canvas,
  () => {
    contextLost = true;
    clearInputs();
    if (phase === 'playing') pauseExpedition();
  },
  () => {
    contextLost = false;
    env.dispose();
    env = buildBiomeHdriEnvironment(renderer, scene, 'ladakh-pass', {
      radius: 340,
      clouds: true,
      cloudCount: 54,
      cloudMinY: 74,
      cloudMaxY: 132,
      cloudSpread: 340,
    });
    postPipeline.recreateTargets();
    applyAllFx();
    resizeRenderer();
  }
);

window.addEventListener('resize', resizeRenderer);
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(() => {
    resizeRenderer();
    setTouchVisible(detectTouchDevice());
  });
}

let lastFrameMs = performance.now();

function stepFrame(dt, rawDt = dt) {
  elapsedTime += dt;
  if (fpsGovernor && phase === 'playing') {
    currentFps = Math.round(fpsGovernor.sample(rawDt));
  } else if (rawDt > 0 && rawDt < 0.25) {
    currentFps = Math.round(currentFps * 0.9 + (1 / rawDt) * 0.1);
  }

  route.foliageFactory.updateWind(dt);
  route.update(dt, elapsedTime, { windHandled: true });

  if (phase === 'playing') {
    const input = readCombinedInput();
    const snap = sim.step(dt, input);
    updateCamera(dt, snap);
    updateHud(snap, dt);
    drawMinimap(snap);
    const p = snap.player;
    audio.updateEngine({
      rpm: p.rpm,
      maxRpm: p.maxRpm,
      speedKmh: p.speedKmh,
      throttle: p.throttle,
      gear: p.gear,
      engineRunning: p.engineRunning,
      offRoad: p.surfaceType === 'gravel' ? 0.85 : 0,
      gravel: p.surfaceType === 'gravel' ? 0.75 : 0,
      slip: Math.abs(p.slipAngle),
      waterSplash: p.waterSplash,
      inTunnel: p.inTunnel,
      altitudeM: p.altitudeM,
      camMode: cameraMode,
      bikeId: p.bikeId,
      active: true,
      paused: false,
      dt,
    });
  } else if (phase === 'ready') {
    const snap = sim.stepShowcase(dt, elapsedTime);
    updateCamera(dt, snap);
    audio.updateEngine({ active: false, paused: false, dt });
  } else {
    audio.updateEngine({ active: false, paused: phase === 'paused', dt });
  }

  tireVfx.update(dt);
}

const postRenderParams = {
  speedRatio: 0,
  boost: 0,
  drift: 0,
  motionStrength: 0,
  bloomStrength: 0.38,
  ssaoRadius: 0.85,
  ssaoStrength: 0.64,
  sunDir: env.sunDir,
  sunShaftColor: 0xd9ecfa,
  sunShaftWeight: 0.56,
  aerialStrength: 0.30,
  aerialColor: env.fogColor,
  aerialStart: 64.0,
  aerialEnd: 340.0,
  blurCenterY: 0.48,
};

function renderFrame(dt) {
  const snap = sim.getSnapshot();
  const p = snap.player;
  const playerS = p ? p.s : 0;

  camera.updateMatrixWorld();
  env.update(dt, camera.position);

  if (fxState.planar) {
    planarManager.update(scene, camera, playerS, route.signedDeltaS, dt);
  }

  const speedKmh = p ? Math.abs(p.speedKmh) : 0;
  const speedRatio = phase === 'playing' ? clamp((speedKmh - 42) / 145, 0, 1) : 0;
  const driftAbs = phase === 'playing' ? clamp(Math.abs(snap.slipAngle) / 0.36, 0, 1) : 0;
  const targetMotion =
    fxState.postfx && phase === 'playing'
      ? clamp(speedRatio * 0.58 + driftAbs * 0.32, 0, 1)
      : 0;
  smoothedMotionStrength +=
    (targetMotion - smoothedMotionStrength) * (1 - Math.exp(-9.0 * Math.max(0.001, dt)));

  const inCockpit = cameraMode === 'cockpit' && phase !== 'ready';
  postRenderParams.speedRatio = speedRatio;
  postRenderParams.drift = phase === 'playing' ? clamp(snap.slipAngle, -0.5, 0.5) : 0;
  postRenderParams.motionStrength = fxState.postfx ? smoothedMotionStrength : 0;
  postRenderParams.bloomStrength = fxState.postfx ? 0.38 : 0;
  postRenderParams.ssaoRadius = inCockpit ? 0.34 : 0.85;
  postRenderParams.ssaoStrength = inCockpit ? 0.40 : 0.64;
  postRenderParams.aerialStrength = fxState.hdri && fxState.postfx ? 0.30 : 0.0;
  postRenderParams.sunDir = env.sunDir;
  postRenderParams.blurCenterY = inCockpit ? 0.52 : 0.47;

  postPipeline.render(scene, camera, postRenderParams);
}

function animate(now) {
  requestAnimationFrame(animate);
  if (contextLost) return;
  const rawDt = (now - lastFrameMs) / 1000;
  lastFrameMs = now;
  const dt = clamp(rawDt, 0.001, 0.05);
  stepFrame(dt, rawDt);
  renderFrame(dt);
}

function getRealismAudit() {
  const snap = sim.getSnapshot();
  const p = snap.player;
  const routeStats = route.getRealismStats();
  const bikeStats = p && p.rig ? p.rig.getRealismStats() : null;

  return buildRealismAuditReport({
    scene,
    renderer,
    proceduralNoise: fxState.noise,
    noise: route.noise,
    getSurfaceBump: route.getSurfaceBump,
    pbrSets: [...route.pbrSets, ...(p?.rig?.pbrSets || [])],
    trackNormalMaps: routeStats.normalMaps,
    vehicleNormalMaps: bikeStats ? bikeStats.normalMaps : 0,
    trackRoughnessMaps: routeStats.roughnessMaps,
    vehicleRoughnessMaps: bikeStats ? bikeStats.roughnessMaps : 0,
    env,
    shadowRig,
    contactAo: p && p.rig ? p.rig.contactAo : null,
    contactAoCount: routeStats.contactAoCount,
    planarManager,
    tireVfx,
    headlightRig: p && p.rig ? p.rig.headlightRig : null,
    vehicleBeams: bikeStats ? bikeStats.volumetricBeams : 0,
    trackShafts: routeStats.volumetricShafts,
    postPipeline,
    hasSuspension: true,
    suspHeave: snap.suspHeave,
    suspRoll: snap.suspRoll,
    suspPitch: snap.suspPitch,
    slipAngle: snap.slipAngle,
    isDrifting: snap.isDrifting,
    wheelCompression: snap.wheelCompression,
    surfaceType: snap.surfaceType,
    fx: {
      ...fxState,
      pbr: fxState.normals && fxState.roughness,
      sky: fxState.hdri,
      shadows: fxState.shadows,
      water: fxState.planar,
      dust: fxState.particles,
      volumetric: fxState.particles,
      motion: fxState.postfx,
    },
  });
}

function getPerformanceStats() {
  const postState = postPipeline.getState();
  const rStats =
    postState.lastSceneStats && postState.lastSceneStats.calls > 0
      ? postState.lastSceneStats
      : getRendererStats(renderer);
  const gl = renderer && typeof renderer.getContext === 'function' ? renderer.getContext() : null;
  const glErr = gl && typeof gl.getError === 'function' ? gl.getError() : 0;
  const snap = sim.getSnapshot();

  return {
    fps: currentFps,
    drawCalls: rStats.calls,
    triangles: rStats.triangles,
    geometries: rStats.geometries,
    textures: rStats.textures,
    planarReflectors: planarManager.getCount(),
    planarActiveCount: planarManager.getActiveCount(),
    heroShadowCasters: snap.player?.rig?.shadowCasterCount ?? 0,
    qualityTier: currentStorageTier,
    glErr,
  };
}

function getQaState() {
  const snap = sim.getSnapshot();
  const p = snap.player;
  const perfStats = getPerformanceStats();
  const vfxStats = tireVfx.getStats();
  const dpad = readDpadSnapshot();

  return {
    phase,
    status: phase,
    bikeId: snap.bikeId,
    sectorId: p ? p.sector.id : selectedSectorId,
    sectorName: p ? p.sector.name : '',
    cameraMode,
    qualityTier: currentStorageTier,
    altitudeM: p ? p.altitudeM : 2052,
    maxAltitudeM: p ? p.maxAltitudeM : 2052,
    tempC: p ? p.tempC : 18,
    speedKmh: p ? Math.round(p.speedKmh) : 0,
    rpm: p ? Math.round(p.rpm) : 0,
    gear: p ? (p.gear === 0 ? 'N' : p.gear) : 'N',
    engineRunning: Boolean(p && p.engineRunning),
    ignitionState: p ? p.ignitionState : 'off',
    ignitionKeyAngle: p ? Number(p.ignitionKeyAngle.toFixed(3)) : 0,
    cruiseControl: Boolean(p && p.cruiseControl),
    cruiseTargetKmh: p ? Math.round(p.cruiseTargetKmh) : 0,
    fuelL: p ? Number(p.fuelL.toFixed(2)) : 17.0,
    maxFuelL: p ? p.maxFuelL : 17.0,
    tyrePsi: p ? Number(p.tyrePsi.toFixed(1)) : 32.0,
    nearPump: Boolean(p && p.nearPump),
    inTunnel: Boolean(p && p.inTunnel),
    waterSplash: p ? Number(p.waterSplash.toFixed(3)) : 0,
    leanDeg: snap.leanDeg,
    distanceKm: p ? Number((p.distanceM / 1000).toFixed(3)) : 0,
    routePct: snap.routePct,
    trackLength: TRACK_LENGTH,
    closureErrorM: route.closureErrorM,
    landmarksDiscovered: snap.landmarksDiscovered,
    playerS: p ? Number(p.s.toFixed(2)) : 0,
    playerLateral: p ? Number(p.lateral.toFixed(2)) : 0,
    playerPos: p
      ? {
          x: Number(p.worldPos.x.toFixed(2)),
          y: Number(p.worldPos.y.toFixed(2)),
          z: Number(p.worldPos.z.toFixed(2)),
        }
      : { x: 0, y: 0, z: 0 },
    dustActive: vfxStats.dustActive,
    skidMarksActive: vfxStats.skidMarksActive,
    fx: { ...fxState },
    ...perfStats,
    dpadVector: {
      x: dpad.x,
      y: dpad.y,
      mag: dpad.mag,
      active: Boolean(dpad.active),
    },
  };
}

const debugApi = {
  version: 1,
  getState: getQaState,
  getStats: () => ({ ...saveData, ...getQaState() }),
  getRealismAudit,
  getPerformanceStats,
  startExpedition,
  start: startExpedition,
  startRide: startExpedition,
  selectBike,
  selectSector,
  teleportToSector,
  teleportTo(s) {
    if (phase !== 'playing') startExpedition();
    sim.teleportTo(s);
    cameraSnapped = false;
    const snap = sim.getSnapshot();
    updateCamera(0.016, snap);
    updateHud(snap, 0);
    drawMinimap(snap);
    renderFrame(0.016);
    return getQaState();
  },
  setCamera,
  setCameraMode: setCamera,
  turnIgnition: () => {
    const ok = sim.turnIgnition();
    const snap = sim.getSnapshot();
    updateHud(snap, 0);
    return { started: ok, state: getQaState() };
  },
  toggleCruise: (force) => sim.toggleCruise(force),
  refuelNow: () => sim.refuelNow(),
  soundHorn: () => sim.soundHorn(),
  setQuality,
  setFxLayer,
  setFxAll,
  pauseExpedition,
  resumeExpedition,
  returnToGarage,
  _stepForTest: stepFrame,
};

window.__LADAKH_RIDER__ = debugApi;
window.__GAME_DEBUG__ = debugApi;
window.__GAME__ = debugApi;
window.__GA__ = debugApi;

setTouchVisible(detectTouchDevice());
syncAudioUi();
syncGarageUi();
syncReadyStats();
setModalPhase('ready');

sim.initExpedition({
  bikeId: selectedBikeId,
  sectorId: selectedSectorId,
  camMode: cameraMode,
  startRunning: false,
});
sim.stepShowcase(0.016, 0);
applyAllFx();
resizeRenderer();

const bootSnap = sim.getSnapshot();
updateCamera(0.016, bootSnap);
drawMinimap(bootSnap);
renderFrame(0.016);

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bindGraphicsGovernor, { once: true });
} else {
  bindGraphicsGovernor();
}
setTimeout(bindGraphicsGovernor, 150);

window.__GA_READY__ = true;
lastFrameMs = performance.now();
requestAnimationFrame(animate);
