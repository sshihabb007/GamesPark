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
import { CLIMBERS, CLIMBER_BY_ID, createClimberRig } from './climbers.js';
import { BIOME_CONFIGS, BIOME_IDS, createHillTerrainWorld, getBiomeConfig } from './hill-terrain.js';
import { createClimbSimulation } from './climb-physics.js';
import { ApexClimbAudio } from './audio.js';
import { ApexClimbStorage, UPGRADE_STATS, UPGRADE_MAX_LEVEL } from './storage.js';

window.__GA_READY__ = false;

const FX_LAYER_IDS = [
  'noise',
  'normals',
  'roughness',
  'hdri',
  'shadows',
  'planar',
  'particles',
  'postfx',
];

const QUALITY_CYCLE = ['ultra', 'high', 'eco'];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

const worldEl = document.getElementById('world');
const canvas = document.getElementById('game-canvas');

const btnHub = document.getElementById('btn-hub');
const hudFuelWrap = document.getElementById('hud-fuel-wrap');
const hudFuelBar = document.getElementById('hud-fuel-bar');
const hudFuelPct = document.getElementById('hud-fuel-pct');
const hudCoins = document.getElementById('hud-coins');
const hudDist = document.getElementById('hud-dist');
const hudBest = document.getElementById('hud-best');
const hudSpeed = document.getElementById('hud-speed');

const btnCam = document.getElementById('btn-cam');
const btnGarage = document.getElementById('btn-garage');
const btnQuality = document.getElementById('btn-quality');
const btnAudio = document.getElementById('btn-audio');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');

const stuntToast = document.getElementById('stunt-toast');

const fxToggleBtn = document.getElementById('fx-toggle-btn');
const fxToggleLabel = document.getElementById('fx-toggle-label');
const fxPanel = document.getElementById('fx-panel');
const fxBtnAllOn = document.getElementById('fx-btn-all-on');
const fxBtnAllOff = document.getElementById('fx-btn-all-off');
const fxCheckboxes = Array.from(document.querySelectorAll('#fx-panel input[data-fx-layer]'));

const btnPedalBrake = document.getElementById('btn-pedal-brake');
const btnPedalGas = document.getElementById('btn-pedal-gas');
const btnPedalBoost = document.getElementById('btn-pedal-boost');
const boostBarFill = document.getElementById('boost-bar-fill');

const startModal = document.getElementById('start-modal');
const pauseModal = document.getElementById('pause-modal');
const finishModal = document.getElementById('finish-modal');

const garageCoins = document.getElementById('garage-coins');
const vehicleGrid = document.getElementById('vehicle-grid');
const vehTagline = document.getElementById('veh-tagline');
const vehStatPower = document.getElementById('veh-stat-power');
const vehValPower = document.getElementById('veh-val-power');
const vehStatGrip = document.getElementById('veh-stat-grip');
const vehValGrip = document.getElementById('veh-val-grip');
const vehStatAir = document.getElementById('veh-stat-air');
const vehValAir = document.getElementById('veh-val-air');
const vehStatFuel = document.getElementById('veh-stat-fuel');
const vehValFuel = document.getElementById('veh-val-fuel');

const biomeGrid = document.getElementById('biome-grid');
const biomeBestLabel = document.getElementById('biome-best-label');
const garageUpgrades = document.getElementById('garage-upgrades');
const btnStart = document.getElementById('btn-start');

const readyBestDist = document.getElementById('ready-best-dist');
const readyTotalFlips = document.getElementById('ready-total-flips');
const readyCoins = document.getElementById('ready-coins');
const readyRuns = document.getElementById('ready-runs');

const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseGarage = document.getElementById('btn-pause-garage');

const finishReason = document.getElementById('finish-reason');
const finishTitle = document.getElementById('finish-title');
const finishSub = document.getElementById('finish-sub');
const finishDist = document.getElementById('finish-dist');
const finishBest = document.getElementById('finish-best');
const finishCoins = document.getElementById('finish-coins');
const finishFlips = document.getElementById('finish-flips');
const finishWallet = document.getElementById('finish-wallet');
const btnFinishGarage = document.getElementById('btn-finish-garage');
const btnFinishRestart = document.getElementById('btn-finish-restart');

let saveData = ApexClimbStorage.load();
let selectedVehicle = CLIMBER_BY_ID[saveData.selectedVehicle] ? saveData.selectedVehicle : CLIMBERS[0].id;
let selectedBiome = BIOME_CONFIGS[saveData.selectedBiome] ? saveData.selectedBiome : BIOME_IDS[0];
let activeQuality = QUALITY_CYCLE.includes(saveData.qualityTier) ? saveData.qualityTier : 'high';
let cameraMode = 'side34';
let phase = 'ready';
let elapsedTime = 0;
let currentFps = 60;
let contextLost = false;
let toastTimer = 0;
let smoothedMotionStrength = 0;
let cameraSnapped = false;
let dustEmitAccum = 0;
let skidEmitAccum = 0;
let lowFuelWarnAccum = 0;
let boostWasPressed = false;
let runRecorded = false;

const fxState = Object.fromEntries(FX_LAYER_IDS.map((id) => [id, true]));

const audio = new ApexClimbAudio(saveData.muted);
let qualityProfile = getQualityProfile();

document.documentElement.dataset.gpQuality = activeQuality;

const renderer = createCinemaRenderer(canvas, { exposure: 1.12 });
const scene = new THREE.Scene();
const initialBiomeCfg = getBiomeConfig(selectedBiome);
scene.fog = new THREE.FogExp2(initialBiomeCfg.fogColor, initialBiomeCfg.fogDensity);

const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.14, 720);

let env = buildBiomeHdriEnvironment(renderer, scene, initialBiomeCfg.hdriPreset, {
  radius: 260,
  clouds: true,
  cloudCount: 44,
  cloudMinY: 54,
  cloudMaxY: 96,
  cloudSpread: 240,
});

const shadowRig = createShadowSunRig(scene, activeQuality, {
  renderer,
  sunDir: env.sunDir,
  sunColor: initialBiomeCfg.sunColor,
  sunIntensity: initialBiomeCfg.sunIntensity,
  hemiSky: initialBiomeCfg.hemiSky,
  hemiGround: initialBiomeCfg.hemiGround,
  hemiIntensity: initialBiomeCfg.hemiIntensity,
  ambientColor: initialBiomeCfg.ambientColor,
  ambientIntensity: Math.min(0.12, initialBiomeCfg.ambientIntensity),
  frustumRadius: 36,
  lightDistance: 78,
  lookAhead: 10,
  minSunY: 0.44,
  near: 4,
  far: 195,
});

const terrain = createHillTerrainWorld({
  biomeId: selectedBiome,
  qualityTier: activeQuality,
});
scene.add(terrain.group);

const planarManager = createDirectionalPlanarManager(renderer, activeQuality);
terrain.initPlanarReflections(planarManager);

const tireVfx = createTireVfxPool(scene, activeQuality);

const postPipeline = createRealismPostPipeline(renderer, scene, camera, {
  tier: activeQuality,
  gradePreset: initialBiomeCfg.gradePreset,
  threshold: initialBiomeCfg.bloomThreshold,
  bloomStrength: 0.38,
  bloomEnabled: true,
  motionEnabled: true,
  colorGradingEnabled: true,
  sunShaftsEnabled: true,
  ssaoEnabled: true,
  fxaaEnabled: true,
  ssaoStrength: 0.66,
  ssaoRadius: 0.85,
  aerialStrength: 0.24,
  aerialColor: initialBiomeCfg.aerialColor,
  aerialStart: initialBiomeCfg.aerialStart,
  aerialEnd: initialBiomeCfg.aerialEnd,
});

const climberCache = new Map();
let activeClimber = null;

function mountClimber(vehicleId) {
  const resolved = CLIMBER_BY_ID[vehicleId] ? vehicleId : CLIMBERS[0].id;
  if (activeClimber && activeClimber.id === resolved) return activeClimber;

  if (activeClimber) {
    activeClimber.group.visible = false;
    activeClimber.contactAoAnchor.visible = false;
  }

  let rig = climberCache.get(resolved);
  if (!rig) {
    rig = createClimberRig(resolved);
    scene.add(rig.group);
    scene.add(rig.contactAoAnchor);
    climberCache.set(resolved, rig);
  }
  rig.group.visible = true;
  rig.contactAoAnchor.visible = true;
  activeClimber = rig;
  applyFxToClimber();
  return rig;
}

const sim = createClimbSimulation({
  vehicleId: selectedVehicle,
  biomeId: selectedBiome,
  upgrades: saveData.upgrades,
  getPickupsFn: () => terrain.getActivePickups(),
  noiseEnabledFn: () => fxState.noise,
});

mountClimber(selectedVehicle);

function showToast(text, variant = '', duration = 1.65) {
  if (!stuntToast) return;
  stuntToast.textContent = text;
  stuntToast.className = `stunt-toast${variant ? ` is-${variant}` : ''}`;
  toastTimer = duration;
}

function hideToast() {
  if (!stuntToast) return;
  stuntToast.classList.add('is-hidden');
  toastTimer = 0;
}

function applyFxToClimber() {
  if (!activeClimber) return;
  const cfg = terrain.biomeConfig;
  activeClimber.setNormalsEnabled(fxState.normals);
  activeClimber.setRoughnessEnabled(fxState.roughness);
  activeClimber.setShadowsEnabled(fxState.shadows);
  activeClimber.setVolumetricEnabled(fxState.postfx && fxState.hdri, cfg.beamIntensity ?? 0.09);
}

function syncFxDrawerUi() {
  let activeCount = 0;
  for (let i = 0; i < fxCheckboxes.length; i += 1) {
    const cb = fxCheckboxes[i];
    const id = cb.dataset.fxLayer;
    if (id in fxState) {
      cb.checked = Boolean(fxState[id]);
      if (fxState[id]) activeCount += 1;
    }
  }
  if (fxToggleLabel) {
    fxToggleLabel.textContent = `FX Layers (${activeCount}/${FX_LAYER_IDS.length})`;
  }
}

function applyAllFx() {
  const cfg = terrain.biomeConfig;
  terrain.setNoiseEnabled(fxState.noise);
  terrain.setNormalsEnabled(fxState.normals);
  terrain.setRoughnessEnabled(fxState.roughness);
  terrain.setShadowsEnabled(fxState.shadows);

  env.setSkyVisible(fxState.hdri);
  if (fxState.hdri) {
    scene.environment = env.envMap;
    scene.fog.color.setHex(cfg.fogColor);
    scene.fog.density = cfg.fogDensity;
  } else {
    scene.environment = null;
    scene.fog.density = 0.0;
  }

  shadowRig.setEnabled(fxState.shadows);
  planarManager.setEnabled(fxState.planar);
  tireVfx.setEnabled(fxState.particles);

  const postOn = fxState.postfx;
  postPipeline.setSsaoEnabled(postOn && fxState.shadows);
  postPipeline.setFxaaEnabled(postOn);
  postPipeline.setBloomEnabled(postOn);
  postPipeline.setMotionEnabled(postOn);
  postPipeline.setColorGradingEnabled(postOn);
  postPipeline.setSunShaftsEnabled(postOn && fxState.hdri);
  postPipeline.setAerialPerspective({
    strength: postOn && fxState.hdri ? 0.24 : 0.0,
    color: cfg.aerialColor,
    start: cfg.aerialStart,
    end: cfg.aerialEnd,
  });

  applyFxToClimber();
  syncFxDrawerUi();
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

function applyBiomeEnvironment(biomeId) {
  const cfg = terrain.setBiome(biomeId);
  env.setPreset(cfg.hdriPreset);
  shadowRig.setSunDir(env.sunDir);
  shadowRig.setColors({
    sunColor: cfg.sunColor,
    sunIntensity: cfg.sunIntensity,
    hemiSky: cfg.hemiSky,
    hemiGround: cfg.hemiGround,
    hemiIntensity: cfg.hemiIntensity,
    ambientColor: cfg.ambientColor,
    ambientIntensity: Math.min(0.12, cfg.ambientIntensity),
  });
  postPipeline.setGradePreset(cfg.gradePreset);
  postPipeline.setAerialPerspective({
    strength: fxState.postfx && fxState.hdri ? 0.24 : 0.0,
    color: cfg.aerialColor,
    start: cfg.aerialStart,
    end: cfg.aerialEnd,
  });
  scene.fog.color.setHex(cfg.fogColor);
  scene.fog.density = fxState.hdri ? cfg.fogDensity : 0.0;
  applyAllFx();
}

function setModalPhase(nextPhase) {
  phase = nextPhase;
  const isModal = phase !== 'playing';
  document.body.classList.toggle('modal-open', isModal);

  if (startModal) startModal.hidden = phase !== 'ready';
  if (pauseModal) pauseModal.hidden = phase !== 'paused';
  if (finishModal) finishModal.hidden = phase !== 'finish';
}

function syncAudioUi() {
  const muted = audio.isMuted();
  if (btnAudio) {
    btnAudio.classList.toggle('is-muted', muted);
    btnAudio.setAttribute('aria-pressed', String(muted));
  }
  if (iconSndOn) iconSndOn.hidden = muted;
  if (iconSndOff) iconSndOff.hidden = !muted;
}

function syncQualityUi() {
  document.documentElement.dataset.gpQuality = activeQuality;
  if (btnQuality) {
    btnQuality.textContent = activeQuality.toUpperCase();
  }
}

function syncCameraUi() {
  if (!btnCam) return;
  const label =
    cameraMode === 'chase'
      ? 'CAM: CHASE'
      : cameraMode === 'hood'
        ? 'CAM: HOOD'
        : 'CAM: SIDE-3/4';
  btnCam.textContent = label;
}

function syncGarageUi() {
  const spec = CLIMBER_BY_ID[selectedVehicle] || CLIMBERS[0];
  const upg = saveData.upgrades;

  const effPower = Math.min(100, spec.stats.power + (upg.engine - 1) * 5);
  const effGrip = Math.min(100, spec.stats.grip + (upg.tires - 1) * 4);
  const effAir = Math.min(100, spec.stats.air + (upg.suspension - 1) * 4);
  const effFuel = Math.min(100, spec.stats.fuel + (upg.fuel - 1) * 5);

  if (garageCoins) garageCoins.textContent = String(saveData.coins);
  if (vehTagline) vehTagline.textContent = spec.tagline;
  if (vehStatPower) vehStatPower.style.width = `${effPower}%`;
  if (vehValPower) vehValPower.textContent = String(effPower);
  if (vehStatGrip) vehStatGrip.style.width = `${effGrip}%`;
  if (vehValGrip) vehValGrip.textContent = String(effGrip);
  if (vehStatAir) vehStatAir.style.width = `${effAir}%`;
  if (vehValAir) vehValAir.textContent = String(effAir);
  if (vehStatFuel) vehStatFuel.style.width = `${effFuel}%`;
  if (vehValFuel) vehValFuel.textContent = String(effFuel);

  if (vehicleGrid) {
    vehicleGrid.querySelectorAll('.vehicle-card[data-vehicle]').forEach((card) => {
      const active = card.dataset.vehicle === selectedVehicle;
      card.classList.toggle('is-active', active);
      card.setAttribute('aria-checked', String(active));
    });
  }

  if (biomeGrid) {
    biomeGrid.querySelectorAll('.biome-card[data-biome]').forEach((card) => {
      const active = card.dataset.biome === selectedBiome;
      card.classList.toggle('is-active', active);
      card.setAttribute('aria-checked', String(active));
    });
  }

  const biomeBest = saveData.bestDistanceByBiome[selectedBiome] || 0;
  if (biomeBestLabel) biomeBestLabel.textContent = `BEST ${biomeBest} m`;

  for (let i = 0; i < UPGRADE_STATS.length; i += 1) {
    const stat = UPGRADE_STATS[i];
    const lvl = upg[stat] || 1;
    const maxed = lvl >= UPGRADE_MAX_LEVEL;
    const cost = maxed ? 0 : ApexClimbStorage.getUpgradeCost(lvl);
    const unaffordable = !maxed && saveData.coins < cost;

    const btn = document.getElementById(`upg-${stat}`);
    const lvlEl = document.getElementById(`upg-${stat}-lvl`);
    const barEl = document.getElementById(`upg-${stat}-bar`);
    const costEl = document.getElementById(`upg-${stat}-cost`);

    if (btn) {
      btn.classList.toggle('is-maxed', maxed);
      btn.classList.toggle('is-unaffordable', unaffordable);
      btn.disabled = maxed;
    }
    if (lvlEl) lvlEl.textContent = `Lv ${lvl}/${UPGRADE_MAX_LEVEL}`;
    if (barEl) {
      barEl.dataset.level = String(lvl);
      const pips = barEl.querySelectorAll('i');
      for (let p = 0; p < pips.length; p += 1) {
        pips[p].classList.toggle('is-filled', p < lvl);
      }
    }
    if (costEl) costEl.textContent = maxed ? 'MAX' : `$${cost}`;
  }

  if (readyBestDist) readyBestDist.textContent = `${saveData.bestDistanceOverall} m`;
  if (readyTotalFlips) readyTotalFlips.textContent = String(saveData.totalFlips);
  if (readyCoins) readyCoins.textContent = String(saveData.coins);
  if (readyRuns) readyRuns.textContent = String(saveData.plays);
}

function updateHud(st) {
  const fuelPct = Math.round(clamp(st.fuel, 0, 100));
  if (hudFuelBar) hudFuelBar.style.width = `${fuelPct}%`;
  if (hudFuelPct) hudFuelPct.textContent = `${fuelPct}%`;
  if (hudFuelWrap) hudFuelWrap.classList.toggle('is-low', fuelPct > 0 && fuelPct < 25);

  if (hudCoins) hudCoins.textContent = String(saveData.coins + st.runCoins);
  if (hudDist) hudDist.textContent = `${st.distanceM} m`;
  const biomeBest = Math.max(saveData.bestDistanceByBiome[selectedBiome] || 0, st.distanceM);
  if (hudBest) hudBest.textContent = `BEST ${biomeBest} m`;
  if (hudSpeed) hudSpeed.textContent = `${Math.round(st.speedKmh)} KM/H`;
  if (boostBarFill) boostBarFill.style.width = `${Math.round(clamp(st.boostEnergy, 0, 100))}%`;
}

function selectVehicle(vehicleId) {
  if (!CLIMBER_BY_ID[vehicleId]) return selectedVehicle;
  selectedVehicle = vehicleId;
  saveData = ApexClimbStorage.savePrefs({ selectedVehicle });
  mountClimber(selectedVehicle);
  sim.reset({ vehicleId: selectedVehicle, biomeId: selectedBiome, upgrades: saveData.upgrades });
  activeClimber.setPose(sim.state, 0.016);
  syncGarageUi();
  return selectedVehicle;
}

function selectBiome(biomeId) {
  if (!BIOME_CONFIGS[biomeId]) return selectedBiome;
  selectedBiome = biomeId;
  saveData = ApexClimbStorage.savePrefs({ selectedBiome });
  applyBiomeEnvironment(selectedBiome);
  sim.reset({ vehicleId: selectedVehicle, biomeId: selectedBiome, upgrades: saveData.upgrades });
  activeClimber.setPose(sim.state, 0.016);
  syncGarageUi();
  return selectedBiome;
}

function setQuality(tier) {
  const resolved = QUALITY_CYCLE.includes(tier) ? tier : 'high';
  activeQuality = resolved;
  saveData = ApexClimbStorage.savePrefs({ qualityTier: resolved });
  shadowRig.setQuality(resolved);
  planarManager.setQuality(resolved);
  tireVfx.setQuality(resolved);
  postPipeline.setQuality(resolved);
  resizeRenderer();
  applyAllFx();
  syncQualityUi();
  return activeQuality;
}

function setCamera(mode) {
  if (mode === 'chase' || mode === 'hood' || mode === 'side34') {
    cameraMode = mode;
  } else {
    cameraMode = cameraMode === 'side34' ? 'chase' : 'side34';
  }
  syncCameraUi();
  return cameraMode;
}

function startRun(optBiome, optVehicle) {
  audio.unlock();
  if (optBiome && BIOME_CONFIGS[optBiome] && optBiome !== selectedBiome) {
    selectedBiome = optBiome;
    saveData = ApexClimbStorage.savePrefs({ selectedBiome });
    applyBiomeEnvironment(selectedBiome);
  }
  if (optVehicle && CLIMBER_BY_ID[optVehicle]) {
    selectedVehicle = optVehicle;
    saveData = ApexClimbStorage.savePrefs({ selectedVehicle });
    mountClimber(selectedVehicle);
  }
  terrain.resetRunPickups(2.0);
  tireVfx.clear();
  sim.reset({ vehicleId: selectedVehicle, biomeId: selectedBiome, upgrades: saveData.upgrades });
  activeClimber.setPose(sim.state, 0.016);
  runRecorded = false;
  cameraSnapped = false;
  clearInputs();
  hideToast();
  audio.setPaused(false);
  audio.setEngineActive(true);
  setModalPhase('playing');
  updateHud(sim.state);
  return getQaState();
}

function pauseRun() {
  if (phase !== 'playing') return;
  clearInputs();
  audio.setPaused(true);
  setModalPhase('paused');
}

function resumeRun() {
  if (phase !== 'paused') return;
  audio.unlock();
  audio.setPaused(false);
  audio.setEngineActive(true);
  setModalPhase('playing');
}

function openGarage() {
  clearInputs();
  audio.setEngineActive(false);
  audio.setPaused(false);
  terrain.resetRunPickups(2.0);
  tireVfx.clear();
  sim.reset({ vehicleId: selectedVehicle, biomeId: selectedBiome, upgrades: saveData.upgrades });
  activeClimber.setPose(sim.state, 0.016);
  cameraSnapped = false;
  hideToast();
  syncGarageUi();
  setModalPhase('ready');
}

function handleRunOver(reason) {
  if (runRecorded) return;
  runRecorded = true;
  clearInputs();
  audio.setEngineActive(false);
  if (reason === 'DRIVER FLIPPED') {
    audio.playCrash();
  }

  const st = sim.state;
  saveData = ApexClimbStorage.recordRun({
    distanceM: st.distanceM,
    coinsEarned: st.runCoins,
    flips: st.flips,
    biome: selectedBiome,
    vehicle: selectedVehicle,
  });

  if (finishReason) finishReason.textContent = reason || 'RUN OVER';
  if (finishTitle) finishTitle.textContent = reason === 'DRIVER FLIPPED' ? 'DRIVER FLIPPED' : 'OUT OF FUEL';
  if (finishSub) {
    finishSub.textContent =
      reason === 'DRIVER FLIPPED'
        ? 'Rollbar hit the ridge! Upgrade Suspension & Tires in MHS Garage for clean landings.'
        : 'Tank ran dry on the climb! Grab red +FUEL cans or upgrade your Fuel Tank in MHS Garage.';
  }
  if (finishDist) finishDist.textContent = `${st.distanceM} m`;
  if (finishBest) finishBest.textContent = `${saveData.bestDistanceByBiome[selectedBiome] || 0} m`;
  if (finishCoins) finishCoins.textContent = `+${st.runCoins}`;
  if (finishFlips) finishFlips.textContent = String(st.flips);
  if (finishWallet) finishWallet.textContent = `${saveData.coins} COINS`;

  syncGarageUi();
  setModalPhase('finish');
}

const keyState = { gas: false, brake: false, boost: false };
const pointerPedals = {
  gas: new Set(),
  brake: new Set(),
  boost: new Set(),
};

function syncPedalHighlights() {
  const gasOn = keyState.gas || pointerPedals.gas.size > 0;
  const brakeOn = keyState.brake || pointerPedals.brake.size > 0;
  const boostOn = keyState.boost || pointerPedals.boost.size > 0;

  if (btnPedalGas) btnPedalGas.classList.toggle('is-pressed', gasOn);
  if (btnPedalBrake) btnPedalBrake.classList.toggle('is-pressed', brakeOn);
  if (btnPedalBoost) btnPedalBoost.classList.toggle('is-pressed', boostOn);
}

function clearInputs() {
  keyState.gas = false;
  keyState.brake = false;
  keyState.boost = false;
  pointerPedals.gas.clear();
  pointerPedals.brake.clear();
  pointerPedals.boost.clear();
  boostWasPressed = false;
  syncPedalHighlights();
}

function readInput() {
  return {
    gas: keyState.gas || pointerPedals.gas.size > 0,
    brake: keyState.brake || pointerPedals.brake.size > 0,
    boost: keyState.boost || pointerPedals.boost.size > 0,
  };
}

function bindPedalButton(btn, pedalName) {
  if (!btn) return;
  const releasePointer = (e) => {
    pointerPedals[pedalName].delete(e.pointerId);
    syncPedalHighlights();
  };
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    pointerPedals[pedalName].add(e.pointerId);
    if (btn.setPointerCapture) {
      try {
        btn.setPointerCapture(e.pointerId);
      } catch {}
    }
    syncPedalHighlights();
  });
  btn.addEventListener('pointerup', releasePointer);
  btn.addEventListener('pointercancel', releasePointer);
  btn.addEventListener('lostpointercapture', releasePointer);
}

bindPedalButton(btnPedalGas, 'gas');
bindPedalButton(btnPedalBrake, 'brake');
bindPedalButton(btnPedalBoost, 'boost');

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (code === 'KeyD' || code === 'ArrowRight' || code === 'KeyW' || code === 'ArrowUp') {
    if (phase === 'playing') e.preventDefault();
    audio.unlock();
    keyState.gas = true;
    syncPedalHighlights();
  } else if (code === 'KeyA' || code === 'ArrowLeft' || code === 'KeyS' || code === 'ArrowDown') {
    if (phase === 'playing') e.preventDefault();
    audio.unlock();
    keyState.brake = true;
    syncPedalHighlights();
  } else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
    if (phase === 'playing') e.preventDefault();
    audio.unlock();
    keyState.boost = true;
    syncPedalHighlights();
  } else if (code === 'KeyC' && !e.repeat) {
    audio.unlock();
    const next = setCamera(cameraMode === 'side34' ? 'chase' : 'side34');
    showToast(next === 'chase' ? 'REAR-3/4 CHASE CAM' : 'SIDE-3/4 CINEMATIC CAM', '', 1.15);
  } else if (code === 'KeyG' && !e.repeat) {
    audio.unlock();
    if (phase === 'playing' || phase === 'paused' || phase === 'finish') openGarage();
  } else if (code === 'KeyR' && !e.repeat) {
    audio.unlock();
    if (phase === 'playing' || phase === 'paused' || phase === 'finish') startRun();
  } else if ((code === 'KeyP' || code === 'Escape') && !e.repeat) {
    if (phase === 'playing') pauseRun();
    else if (phase === 'paused') resumeRun();
  } else if (code === 'KeyQ' && !e.repeat) {
    audio.unlock();
    const idx = (QUALITY_CYCLE.indexOf(activeQuality) + 1) % QUALITY_CYCLE.length;
    setQuality(QUALITY_CYCLE[idx]);
  } else if (code === 'KeyM' && !e.repeat) {
    audio.unlock();
    const nextMuted = audio.toggleMute();
    saveData = ApexClimbStorage.savePrefs({ muted: nextMuted });
    syncAudioUi();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'KeyD' || code === 'ArrowRight' || code === 'KeyW' || code === 'ArrowUp') {
    keyState.gas = false;
    syncPedalHighlights();
  } else if (code === 'KeyA' || code === 'ArrowLeft' || code === 'KeyS' || code === 'ArrowDown') {
    keyState.brake = false;
    syncPedalHighlights();
  } else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
    keyState.boost = false;
    syncPedalHighlights();
  }
});

if (btnHub) {
  btnHub.addEventListener('click', (e) => {
    if (window.parent && window.parent !== window && typeof window.parent.postMessage === 'function') {
      e.preventDefault();
      window.parent.postMessage({ type: 'GAMESPARK_EXIT_TO_HUB', gameId: 'apex-climb-3d' }, '*');
    }
  });
}

if (btnCam) {
  btnCam.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    const next = setCamera(cameraMode === 'side34' ? 'chase' : 'side34');
    showToast(next === 'chase' ? 'REAR-3/4 CHASE CAM' : 'SIDE-3/4 CINEMATIC CAM', '', 1.15);
  });
}

if (btnGarage) {
  btnGarage.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    openGarage();
  });
}

if (btnQuality) {
  btnQuality.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    const idx = (QUALITY_CYCLE.indexOf(activeQuality) + 1) % QUALITY_CYCLE.length;
    setQuality(QUALITY_CYCLE[idx]);
  });
}

if (btnAudio) {
  btnAudio.addEventListener('click', () => {
    audio.unlock();
    const nextMuted = audio.toggleMute();
    saveData = ApexClimbStorage.savePrefs({ muted: nextMuted });
    syncAudioUi();
  });
}

if (btnRestart) btnRestart.addEventListener('click', () => startRun());
if (btnPause) btnPause.addEventListener('click', () => pauseRun());
if (btnResume) btnResume.addEventListener('click', () => resumeRun());
if (btnPauseRestart) btnPauseRestart.addEventListener('click', () => startRun());
if (btnPauseGarage) btnPauseGarage.addEventListener('click', () => openGarage());
if (btnFinishRestart) btnFinishRestart.addEventListener('click', () => startRun());
if (btnFinishGarage) btnFinishGarage.addEventListener('click', () => openGarage());
if (btnStart) btnStart.addEventListener('click', () => startRun());

if (vehicleGrid) {
  vehicleGrid.addEventListener('click', (e) => {
    const card = e.target.closest('.vehicle-card[data-vehicle]');
    if (!card) return;
    audio.unlock();
    audio.playUiClick();
    selectVehicle(card.dataset.vehicle);
  });
}

if (biomeGrid) {
  biomeGrid.addEventListener('click', (e) => {
    const card = e.target.closest('.biome-card[data-biome]');
    if (!card) return;
    audio.unlock();
    audio.playUiClick();
    selectBiome(card.dataset.biome);
  });
}

if (garageUpgrades) {
  garageUpgrades.addEventListener('click', (e) => {
    const btn = e.target.closest('.upgrade-card[data-upgrade]');
    if (!btn) return;
    audio.unlock();
    const stat = btn.dataset.upgrade;
    const res = ApexClimbStorage.buyUpgrade(stat);
    if (res.ok) {
      saveData = res.save;
      sim.setUpgrades(saveData.upgrades);
      audio.playUpgrade();
      syncGarageUi();
    } else {
      audio.playUiClick();
    }
  });
}

if (fxToggleBtn && fxPanel) {
  fxToggleBtn.addEventListener('click', () => {
    const nextOpen = fxPanel.hidden;
    fxPanel.hidden = !nextOpen;
    fxToggleBtn.setAttribute('aria-expanded', String(nextOpen));
  });
}

if (fxBtnAllOn) {
  fxBtnAllOn.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    setFxAll(true);
  });
}

if (fxBtnAllOff) {
  fxBtnAllOff.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    setFxAll(false);
  });
}

for (let i = 0; i < fxCheckboxes.length; i += 1) {
  const cb = fxCheckboxes[i];
  cb.addEventListener('change', () => {
    const id = cb.dataset.fxLayer;
    if (id) setFxLayer(id, cb.checked);
  });
}

window.addEventListener('blur', clearInputs);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInputs();
    if (phase === 'playing') pauseRun();
    else audio.setPaused(true);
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
  const stageW = Math.max(1, Math.round(stage.width));
  const stageH = Math.max(1, Math.round(stage.height));
  qualityProfile = getQualityProfile();
  const tierDpr = activeQuality === 'ultra' ? 2.0 : activeQuality === 'eco' ? 1.0 : 1.5;
  const dpr = Math.min(window.devicePixelRatio || 1, tierDpr, qualityProfile.dprCap || 1.5);
  renderer.setPixelRatio(dpr);
  renderer.setSize(stageW, stageH, false);
  camera.aspect = stageW / stageH;
  camera.updateProjectionMatrix();
  postPipeline.setSize(stageW, stageH, dpr);
  planarManager.resize(stageW, stageH);
}

window.addEventListener('resize', resizeRenderer);
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(() => resizeRenderer());
}

bindWebGLRecovery(
  canvas,
  () => {
    contextLost = true;
    clearInputs();
    if (phase === 'playing') pauseRun();
  },
  () => {
    contextLost = false;
    const cfg = terrain.biomeConfig;
    env.dispose();
    env = buildBiomeHdriEnvironment(renderer, scene, cfg.hdriPreset, {
      radius: 260,
      clouds: true,
      cloudCount: 44,
      cloudMinY: 54,
      cloudMaxY: 96,
      cloudSpread: 240,
    });
    postPipeline.recreateTargets();
    applyAllFx();
    resizeRenderer();
  }
);

const _camPosTarget = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _camLookCurrent = new THREE.Vector3();
const _sunForward = new THREE.Vector3(1, 0, 0);

function updateCamera(dt, st) {
  const lerpAlpha = cameraSnapped ? 1 - Math.exp(-7.2 * dt) : 1.0;

  if (phase === 'ready') {
    const orbit = Math.sin(elapsedTime * 0.40) * 0.28;
    const radius = 9.4;
    _camPosTarget.set(
      st.x + Math.sin(orbit) * radius * 0.48 + 1.5,
      st.y + 1.38 + Math.sin(elapsedTime * 0.55) * 0.10,
      Math.cos(orbit) * radius + 0.8
    );
    _camLookTarget.set(st.x - 1.75, st.y + 1.48, -3.2);
  } else if (cameraMode === 'chase') {
    const boostPull = st.boostActive ? 1.15 : 0;
    _camPosTarget.set(st.x - 8.4 - boostPull, st.y + 2.65 + Math.min(1.4, st.airtime * 0.7), 2.35);
    _camLookTarget.set(st.x + 9.2, st.y + 1.85, -1.2);
  } else if (cameraMode === 'hood') {
    const cosT = Math.cos(st.theta);
    const sinT = Math.sin(st.theta);
    _camPosTarget.set(st.x + cosT * 0.4 - sinT * 1.45, st.y + sinT * 0.4 + cosT * 1.45, 0.25);
    _camLookTarget.set(st.x + cosT * 12.0, st.y + sinT * 12.0, -0.2);
  } else {
    const lookAhead = clamp(st.vx * 0.20, -0.8, 4.6);
    const airZoom = clamp(st.airtime * 1.45, 0, 2.6);
    const boostZoom = st.boostActive ? 0.85 : 0;
    _camPosTarget.set(
      st.x - 1.5 + lookAhead * 0.42,
      st.y + 1.58 + airZoom * 0.28,
      14.4 + airZoom + boostZoom
    );
    _camLookTarget.set(st.x + 4.2 + lookAhead * 0.62, st.y + 2.28 + airZoom * 0.24, -6.2);
  }

  if (!cameraSnapped) {
    camera.position.copy(_camPosTarget);
    _camLookCurrent.copy(_camLookTarget);
    cameraSnapped = true;
  } else {
    camera.position.lerp(_camPosTarget, lerpAlpha);
    _camLookCurrent.lerp(_camLookTarget, lerpAlpha);
  }

  const targetFov =
    phase === 'ready'
      ? 44
      : cameraMode === 'chase'
        ? 56 + clamp(st.speedKmh / 110, 0, 1) * 8 + (st.boostActive ? 5 : 0)
        : 48 + clamp(st.speedKmh / 115, 0, 1) * 5 + (st.boostActive ? 4 : 0);
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-6.0 * dt));
    camera.updateProjectionMatrix();
  }

  camera.lookAt(_camLookCurrent);
}

function emitVehicleVfx(dt, st) {
  if (!fxState.particles) return;

  const surf = st.inWater ? 'wet' : st.surfaceType;
  const speedAbs = Math.abs(st.vx);
  const slip = Math.max(st.wheelSlipR, st.wheelSlipF);

  dustEmitAccum += dt;
  const emitInterval = activeQuality === 'eco' ? 0.055 : 0.018;
  if (st.grounded && (speedAbs > 1.8 || slip > 0.2) && dustEmitAccum >= emitInterval) {
    dustEmitAccum = 0;
    const rearW = st.rearWheelWorld;
    const intensity = clamp(slip * 0.72 + speedAbs / 28 + (st.boostActive ? 0.35 : 0), 0.24, 1.15);
    const halfTrack = activeClimber ? activeClimber.spec.trackWidth * 0.5 : 0.8;
    const zSides = halfTrack > 0.1 ? [-halfTrack, halfTrack] : [0];
    const baseSurf = surf === 'dirt' ? 'gravel' : surf;
    for (let i = 0; i < zSides.length; i += 1) {
      tireVfx.emitPlume(
        rearW.x - 0.34 - Math.random() * 0.25,
        rearW.y - activeClimber.spec.wheelRadius + 0.10,
        zSides[i] + (Math.random() - 0.5) * 0.24,
        -st.vx * 0.20 - 1.4,
        0.95 + intensity * 1.15,
        (Math.random() - 0.5) * 0.5,
        baseSurf,
        intensity * 0.85
      );
      if (surf === 'dirt' && activeQuality !== 'eco') {
        tireVfx.emitPlume(
          rearW.x - 0.48 - Math.random() * 0.32,
          rearW.y - activeClimber.spec.wheelRadius + 0.18,
          zSides[i],
          -st.vx * 0.14 - 0.8,
          0.75 + intensity * 0.9,
          (Math.random() - 0.5) * 0.35,
          'smoke',
          intensity * 0.42
        );
      }
    }
    if (st.groundedF && (st.inWater || st.wheelSlipF > 0.46)) {
      const frontW = st.frontWheelWorld;
      tireVfx.emitPlume(
        frontW.x - 0.20,
        frontW.y - activeClimber.spec.wheelRadius + 0.08,
        zSides[0],
        -st.vx * 0.18,
        0.75 + intensity * 0.75,
        0,
        baseSurf,
        intensity * 0.58
      );
    }
  }

  skidEmitAccum += dt;
  if (st.grounded && speedAbs > 3.2 && slip > 0.24 && skidEmitAccum >= 0.08) {
    skidEmitAccum = 0;
    const rearW = st.rearWheelWorld;
    tireVfx.emitSkid(
      rearW.x,
      st.groundY,
      0,
      Math.PI * 0.5,
      activeClimber ? Math.max(0.45, activeClimber.spec.trackWidth) : 1.5,
      clamp(slip * 0.55, 0.25, 0.72),
      surf,
      0.95
    );
  }
}

function handlePhysicsEvents(events, st) {
  for (let i = 0; i < events.length; i += 1) {
    const ev = events[i];
    if (ev.type === 'coin') {
      audio.playCoin(ev.value);
      if (fxState.particles) {
        tireVfx.emitPlume(ev.x, ev.y, 0, 0, 2.2, 0, 'stars', 0.9);
      }
    } else if (ev.type === 'fuel') {
      audio.playFuel();
      showToast('+FUEL REFILL 100%', 'fuel', 1.7);
      if (fxState.particles) {
        tireVfx.emitPlume(ev.x, ev.y, 0, 0, 2.5, 0, 'sparks', 1.0);
      }
    } else if (ev.type === 'stunt') {
      audio.playStunt(ev.kind);
      const variant =
        ev.kind === 'backflip' || ev.kind === 'frontflip'
          ? 'flip'
          : ev.kind === 'wheelie'
            ? 'wheelie'
            : 'air';
      showToast(ev.label, variant, 1.85);
    } else if (ev.type === 'landing') {
      audio.playLanding(ev.force);
      if (fxState.particles) {
        const surf = st.inWater ? 'wet' : st.surfaceType;
        tireVfx.emitPlume(ev.x - 0.6, ev.y + 0.1, 0.7, -1.6, 1.8, 0.8, surf, ev.force * 1.15);
        tireVfx.emitPlume(ev.x + 0.6, ev.y + 0.1, -0.7, 1.4, 1.6, -0.8, surf, ev.force * 1.0);
      }
    } else if (ev.type === 'crash' || ev.type === 'out-of-fuel') {
      handleRunOver(ev.reason);
    }
  }
}

function stepFrame(dt, rawDt = dt) {
  elapsedTime += dt;
  if (rawDt > 0 && rawDt < 0.25) {
    currentFps = Math.round(currentFps * 0.9 + (1 / rawDt) * 0.1);
  }

  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) hideToast();
  }

  if (phase === 'playing') {
    const input = readInput();
    if (input.boost && !boostWasPressed && sim.state.boostEnergy > 10 && sim.state.fuel > 0) {
      audio.playBoost();
    }
    boostWasPressed = input.boost;

    const { state: st, events } = sim.step(dt, input);
    handlePhysicsEvents(events, st);
    activeClimber.setPose(st, dt);
    terrain.update(st.x, dt, elapsedTime);
    emitVehicleVfx(dt, st);
    updateCamera(dt, st);
    updateHud(st);

    if (st.lowFuelActive) {
      lowFuelWarnAccum += dt;
      if (lowFuelWarnAccum >= 1.1) {
        lowFuelWarnAccum = 0;
        audio.playLowFuel();
      }
    } else {
      lowFuelWarnAccum = 0;
    }

    audio.updateEngine({
      rpm: st.rpm,
      throttle: input.gas ? 1 : input.brake ? 0.35 : 0,
      grounded: st.grounded,
      vehicleType: selectedVehicle,
      speedKmh: st.speedKmh,
      dirtSlip: Math.max(st.wheelSlipR, st.wheelSlipF),
      boost: st.boostActive,
      active: !st.runOver,
      paused: false,
    });
  } else {
    terrain.update(sim.state.x, dt, elapsedTime);
    if (phase === 'ready') {
      sim.state.compF = 0.14 + Math.sin(elapsedTime * 2.2) * 0.02;
      sim.state.compR = 0.14 + Math.cos(elapsedTime * 2.2) * 0.02;
      activeClimber.setPose(sim.state, dt);
    }
    updateCamera(dt, sim.state);
  }

  shadowRig.updateTarget(activeClimber.group.position, _sunForward);
  tireVfx.update(dt);
}

const postRenderParams = {
  speedRatio: 0,
  boost: 0,
  drift: 0,
  motionStrength: 0,
  bloomStrength: 0.38,
  ssaoRadius: 0.85,
  ssaoStrength: 0.66,
  sunDir: env.sunDir,
  sunShaftColor: 0xffd58e,
  sunShaftWeight: 0.64,
  aerialStrength: 0.24,
  aerialColor: initialBiomeCfg.aerialColor,
  aerialStart: initialBiomeCfg.aerialStart,
  aerialEnd: initialBiomeCfg.aerialEnd,
};

function renderFrame(dt) {
  const st = sim.state;
  const cfg = terrain.biomeConfig;

  camera.updateMatrixWorld();
  env.update(dt, camera.position);

  if (fxState.planar) {
    planarManager.update(scene, camera, activeClimber.group.position, null, dt);
  }

  const speedRatio = phase === 'playing' ? clamp((st.speedKmh - 26) / 76, 0, 1) : 0;
  const airSpinBlur = phase === 'playing' && !st.grounded ? clamp(Math.abs(st.omega) / 7.0, 0, 0.7) : 0;
  const targetMotion =
    fxState.postfx && phase === 'playing'
      ? clamp(speedRatio * 0.48 + (st.boostActive ? 0.34 : 0) + airSpinBlur * 0.25, 0, 0.92)
      : 0;
  smoothedMotionStrength += (targetMotion - smoothedMotionStrength) * (1 - Math.exp(-8.5 * Math.max(0.001, dt)));

  postRenderParams.speedRatio = speedRatio;
  postRenderParams.boost = phase === 'playing' && st.boostActive ? 0.75 : 0;
  postRenderParams.drift = phase === 'playing' ? clamp(st.slipAngle, -0.5, 0.5) : 0;
  postRenderParams.motionStrength = fxState.postfx ? smoothedMotionStrength : 0;
  postRenderParams.bloomStrength = fxState.postfx ? 0.38 : 0;
  postRenderParams.sunDir = env.sunDir;
  postRenderParams.aerialStrength = fxState.postfx && fxState.hdri ? 0.24 : 0.0;
  postRenderParams.aerialColor = cfg.aerialColor;
  postRenderParams.aerialStart = cfg.aerialStart;
  postRenderParams.aerialEnd = cfg.aerialEnd;

  postPipeline.render(scene, camera, postRenderParams);
}

let lastFrameMs = performance.now();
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
  const st = sim.state;
  const trackStats = terrain.getRealismStats();
  const vehStats = activeClimber ? activeClimber.getRealismStats() : { normalMaps: 4, roughnessMaps: 4, volumetricBeams: 2 };
  return buildRealismAuditReport({
    scene,
    renderer,
    proceduralNoise: fxState.noise,
    noise: terrain.noise,
    getSurfaceBump: terrain.getSurfaceBump,
    pbrSets: terrain.pbrSets,
    trackNormalMaps: trackStats.normalMaps,
    vehicleNormalMaps: vehStats.normalMaps,
    trackRoughnessMaps: trackStats.roughnessMaps,
    vehicleRoughnessMaps: vehStats.roughnessMaps,
    env,
    shadowRig,
    contactAo: activeClimber ? activeClimber.contactAo : null,
    contactAoCount: trackStats.contactAoCount,
    planarManager,
    tireVfx,
    headlightRig: activeClimber ? activeClimber.headlightRig : null,
    vehicleBeams: vehStats.volumetricBeams,
    trackShafts: trackStats.volumetricShafts,
    postPipeline,
    hasSuspension: true,
    suspHeave: st.suspHeave,
    suspRoll: st.suspRoll,
    suspPitch: st.suspPitch,
    slipAngle: st.slipAngle,
    isDrifting: st.isDrifting,
    wheelCompression: [st.compNormF, st.compNormF, st.compNormR, st.compNormR],
    surfaceType: st.surfaceType,
    fx: {
      pbr: fxState.normals && fxState.roughness,
      sky: fxState.hdri,
      shadows: fxState.shadows,
      water: fxState.planar,
      dust: fxState.particles,
      volumetric: fxState.postfx && fxState.hdri,
      motion: fxState.postfx,
      ...fxState,
    },
  });
}

function getPerformanceStats() {
  const postState = postPipeline.getState();
  const rStats =
    postState.lastSceneStats && postState.lastSceneStats.calls > 0
      ? postState.lastSceneStats
      : getRendererStats(renderer);
  const gl = renderer.getContext();
  const glErr = gl && typeof gl.getError === 'function' ? gl.getError() : 0;
  return {
    fps: currentFps,
    drawCalls: rStats.calls,
    triangles: rStats.triangles,
    geometries: rStats.geometries,
    textures: rStats.textures,
    quality: activeQuality,
    shadowCasters: activeClimber ? activeClimber.shadowCasterCount : 0,
    planarReflectors: planarManager.getCount(),
    planarActiveCount: planarManager.getActiveCount(),
    glErr,
  };
}

function getQaState() {
  const st = sim.state;
  const perf = getPerformanceStats();
  return {
    phase,
    biome: selectedBiome,
    vehicle: selectedVehicle,
    cameraMode,
    x: Number(st.x.toFixed(2)),
    y: Number(st.y.toFixed(2)),
    vx: Number(st.vx.toFixed(2)),
    vy: Number(st.vy.toFixed(2)),
    pitchDeg: Number(((st.theta * 180) / Math.PI).toFixed(1)),
    speedKmh: Math.round(st.speedKmh),
    distanceM: st.distanceM,
    fuel: Math.round(st.fuel),
    boost: Math.round(st.boostEnergy),
    coins: saveData.coins + st.runCoins,
    runCoins: st.runCoins,
    flips: st.flips,
    grounded: st.grounded,
    airtime: Number(st.airtime.toFixed(2)),
    compF: Number(st.compF.toFixed(3)),
    compR: Number(st.compR.toFixed(3)),
    surfaceType: st.surfaceType,
    upgrades: { ...saveData.upgrades },
    fx: { ...fxState },
    ...perf,
  };
}

function triggerDemoJump() {
  if (phase !== 'playing') startRun();
  const ok = sim.triggerDemoJump();
  audio.playBoost();
  showToast('AIR LAUNCH!', 'air', 1.2);
  return { ok, state: getQaState() };
}

const debugApi = {
  version: 1,
  getRealismAudit,
  getPerformanceStats,
  getState: getQaState,
  startRun,
  start: startRun,
  setCamera,
  setCameraMode: setCamera,
  triggerDemoJump,
  setQuality,
  selectVehicle,
  selectBiome,
  setFxLayer,
  setFxAll,
  openGarage,
  pause: pauseRun,
  resume: resumeRun,
  restart: () => startRun(),
  buyUpgrade(stat) {
    const res = ApexClimbStorage.buyUpgrade(stat);
    if (res.ok) {
      saveData = res.save;
      sim.setUpgrades(saveData.upgrades);
      syncGarageUi();
    }
    return res;
  },
  _stepForTest: stepFrame,
};

window.__APEX_CLIMB__ = debugApi;
window.__GAME_DEBUG__ = debugApi;
window.__GAME__ = debugApi;
window.__GA__ = debugApi;

syncAudioUi();
syncQualityUi();
syncCameraUi();
syncGarageUi();
setModalPhase('ready');
applyAllFx();
resizeRenderer();

activeClimber.setPose(sim.state, 0.016);
terrain.update(sim.state.x, 0.016, 0);
updateCamera(0.016, sim.state);
renderFrame(0.016);

window.__GA_READY__ = true;
lastFrameMs = performance.now();
requestAnimationFrame(animate);
