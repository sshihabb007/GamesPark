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
import { BIKES, BIKE_BY_ID, setBikePbrEnabled } from './bikes.js';
import { TRACK_LENGTH, createAlpineMountainTrack } from './mountain-track.js';
import { MODES, createMotoSimulation } from './moto-physics.js';
import { createMotoAudio } from './audio.js';
import { loadSave, savePrefs, recordRide } from './storage.js';

window.__GA_READY__ = false;

export const FX_LAYERS = [
  { id: 'sky', label: '1. HDRI Alpine Sky & Clouds', defaultOn: true },
  { id: 'pbr', label: '2. PBR Asphalt & Chrome', defaultOn: true },
  { id: 'shadows', label: '3. Soft Shadows & Contact AO', defaultOn: true },
  { id: 'water', label: '4. Planar Lake & Puddles', defaultOn: true },
  { id: 'volumetric', label: '5. Sun Shafts & Halogen Beam', defaultOn: true },
  { id: 'dust', label: '6. Tire Smoke, Spray & Skids', defaultOn: true },
  { id: 'bloom', label: '7. Selective Bloom', defaultOn: true },
  { id: 'motion', label: '8. Motion Blur & Alpine Grade', defaultOn: true },
];

const SYNTH_DPAD_VERTICAL_IDS = new Set([9103, 9104]);

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function formatTimeMs(ms) {
  const safe = Math.max(0, Math.floor(Number(ms) || 0));
  const mins = Math.floor(safe / 60000);
  const secs = Math.floor((safe % 60000) / 1000);
  const millis = safe % 1000;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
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
const fxAnchorEl = document.getElementById('fx-hud-anchor');

const hudPosEl = document.getElementById('hud-pos');
const hudTimerEl = document.getElementById('hud-timer');
const hudDistEl = document.getElementById('hud-dist');
const hudLapEl = document.getElementById('hud-lap');
const hudScoreEl = document.getElementById('hud-score');
const hudRidersEl = document.getElementById('hud-riders');
const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;

const btnCam = document.getElementById('btn-cam');
const btnClutchMode = document.getElementById('btn-clutch-mode');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnMute = document.getElementById('btn-mute');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');

const btnAbs = document.getElementById('btn-abs');
const btnTcs = document.getElementById('btn-tcs');
const btnWheelie = document.getElementById('btn-wheelie');
const btnHeadlight = document.getElementById('btn-headlight');

const clutchWrapEl = document.getElementById('clutch-wrap');
const clutchTrackEl = document.getElementById('clutch-track');
const clutchFillEl = document.getElementById('clutch-fill');
const clutchPctEl = document.getElementById('clutch-pct');
const btnStarter = document.getElementById('btn-starter');
const starterLabelEl = document.getElementById('starter-label');

const eventCalloutEl = document.getElementById('event-callout');
const speedoClusterEl = document.getElementById('speedo-cluster');
const hudStatusBadgeEl = document.getElementById('hud-status-badge');
const hudRpmArcEl = document.getElementById('hud-rpm-arc');
const hudGearEl = document.getElementById('hud-gear');
const hudSpeedEl = document.getElementById('hud-speed');
const hudRpmValEl = document.getElementById('hud-rpm-val');
const hudPlateEl = document.getElementById('hud-plate');
const hudLeanEl = document.getElementById('hud-lean');

const touchControlsEl = document.getElementById('touch-controls');
const btnTouchShiftDown = document.getElementById('btn-touch-shift-down');

const startModalEl = document.getElementById('start-modal');
const pauseModalEl = document.getElementById('pause-modal');
const finishModalEl = document.getElementById('finish-modal');

const bikeGridEl = document.getElementById('bike-grid');
const bikeTaglineEl = document.getElementById('bike-tagline');
const bikeStatPowerEl = document.getElementById('bike-stat-power');
const bikeValPowerEl = document.getElementById('bike-val-power');
const bikeStatHandlingEl = document.getElementById('bike-stat-handling');
const bikeValHandlingEl = document.getElementById('bike-val-handling');
const bikeStatTorqueEl = document.getElementById('bike-stat-torque');
const bikeValTorqueEl = document.getElementById('bike-val-torque');
const modePillsEl = document.getElementById('mode-pills');
const gearboxPillsEl = document.getElementById('gearbox-pills');
const btnStart = document.getElementById('btn-start');

const readyBestLapEl = document.getElementById('ready-best-lap');
const readyTotalKmEl = document.getElementById('ready-total-km');
const readyBestScoreEl = document.getElementById('ready-best-score');
const readyPlaysEl = document.getElementById('ready-plays');

const pauseModeLabelEl = document.getElementById('pause-mode-label');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseGarage = document.getElementById('btn-pause-garage');

const finishKickerEl = document.getElementById('finish-kicker');
const finishTitleEl = document.getElementById('finish-title');
const finishSubEl = document.getElementById('finish-sub');
const finishPosEl = document.getElementById('finish-pos');
const finishTimeEl = document.getElementById('finish-time');
const finishDistEl = document.getElementById('finish-dist');
const finishScoreEl = document.getElementById('finish-score');
const finishBestLapEl = document.getElementById('finish-best-lap');
const btnFinishRestart = document.getElementById('btn-finish-restart');
const btnFinishGarage = document.getElementById('btn-finish-garage');

let saveData = loadSave();
let selectedBikeId = BIKE_BY_ID[saveData.bikeId] ? saveData.bikeId : BIKES[0].id;
let selectedMode = MODES[saveData.mode] ? saveData.mode : 'cruise';
let selectedGearbox = saveData.gearbox === 'manual' ? 'manual' : 'auto';
let cameraMode = saveData.camMode === 'cockpit' ? 'cockpit' : 'chase';
let assists = {
  abs: saveData.assists?.abs !== false,
  tcs: saveData.assists?.tcs !== false,
  wheelie: saveData.assists?.wheelie !== false,
  headlight: Boolean(saveData.assists?.headlight),
};

let phase = 'ready';
let elapsedTime = 0;
let currentFps = 60;
let contextLost = false;
let calloutTimer = 0;
let manualTouchOverride = null;
let manualClutchSlider = 0;
let smoothedMotionStrength = 0;
let cameraSnapped = false;
let fpsGovernor = null;

const audio = createMotoAudio(saveData.muted);

let qualityProfile = getQualityProfile();
const renderer = createCinemaRenderer(canvas, { exposure: 1.10 });
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xd0b08a, 0.00145);

const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.12, 960);

let env = buildBiomeHdriEnvironment(renderer, scene, 'alpine-gold', {
  radius: 280,
  clouds: true,
  cloudCount: 52,
  cloudMinY: 56,
  cloudMaxY: 98,
  cloudSpread: 260,
});

const shadowRig = createShadowSunRig(scene, qualityProfile.tier, {
  renderer,
  sunDir: env.sunDir,
  sunColor: 0xffd79e,
  sunIntensity: 2.38,
  hemiSky: 0xc2dcff,
  hemiGround: 0x2f3b28,
  hemiIntensity: 0.56,
  ambientColor: 0x727d74,
  ambientIntensity: 0.12,
  frustumRadius: 44,
  lightDistance: 86,
  lookAhead: 12,
  minSunY: 0.42,
  near: 4,
  far: 210,
});

const track = createAlpineMountainTrack({ sunDir: env.sunDir });
scene.add(track.group);

const planarManager = createDirectionalPlanarManager(renderer, qualityProfile.tier);
track.initPlanarReflections(planarManager);

const tireVfx = createTireVfxPool(scene, qualityProfile.tier);

const postPipeline = createRealismPostPipeline(renderer, scene, camera, {
  tier: qualityProfile.tier,
  gradePreset: 'alpine-gold',
  bloomEnabled: true,
  motionEnabled: true,
  colorGradingEnabled: true,
  sunShaftsEnabled: true,
  ssaoEnabled: true,
  fxaaEnabled: true,
  ssaoStrength: 0.68,
  ssaoRadius: 0.85,
  aerialStrength: 0.24,
  aerialColor: 0xc8b298,
  aerialStart: 56.0,
  aerialEnd: 295.0,
  bloomStrength: 0.42,
});

const fxState = {};
for (let i = 0; i < FX_LAYERS.length; i += 1) {
  fxState[FX_LAYERS[i].id] = FX_LAYERS[i].defaultOn !== false;
}

const fxHud = createFxToggleHud(fxAnchorEl || worldEl, FX_LAYERS, (nextState) => {
  Object.assign(fxState, nextState);
  applyAllFx();
});

function showCallout(text, variant = '', duration = 1.6) {
  if (!eventCalloutEl) return;
  eventCalloutEl.textContent = text;
  eventCalloutEl.className = `event-callout${variant ? ` is-${variant}` : ''}`;
  calloutTimer = duration;
}

const sim = createMotoSimulation({
  track,
  scene,
  tireVfx,
  audio,
  onEvent(type, payload) {
    if (type === 'wheelie-complete') {
      showCallout(`WHEELIE ${payload.sec}s · +${payload.points} PTS`, 'wheelie', 1.7);
    } else if (type === 'drift-complete') {
      showCallout(`POWERSLIDE · +${payload.points} PTS`, 'drift', 1.6);
    } else if (type === 'lap') {
      showCallout(`LAP ${payload.lap} · ${formatTimeMs(payload.lapMs)}`, 'lap', 2.0);
    } else if (type === 'engine-started') {
      showCallout('TWIN ENGINE RUNNING', 'start', 1.2);
    } else if (type === 'engine-kill') {
      showCallout('ENGINE OFF — PRESS START (I)', 'warn', 1.8);
    }
  },
  onFinish(result) {
    handleFinish(result);
  },
});

function applyAllFx() {
  env.setSkyVisible(fxState.sky);
  scene.fog.density = fxState.sky ? 0.00145 : 0.0;

  track.setPbrEnabled(fxState.pbr);
  setBikePbrEnabled(fxState.pbr);

  shadowRig.setEnabled(fxState.shadows);
  track.setShadowsEnabled(fxState.shadows);
  track.setContactAoVisible(fxState.shadows);

  planarManager.setEnabled(fxState.water);
  track.setVolumetricEnabled(fxState.volumetric);
  tireVfx.setEnabled(fxState.dust);

  postPipeline.setBloomEnabled(fxState.bloom);
  postPipeline.setMotionEnabled(fxState.motion);
  postPipeline.setColorGradingEnabled(fxState.motion);
  postPipeline.setSunShaftsEnabled(fxState.volumetric && fxState.sky);
  postPipeline.setSsaoEnabled(fxState.shadows);
  postPipeline.setFxaaEnabled(true);
  postPipeline.setAerialPerspective({
    strength: fxState.sky ? 0.24 : 0.0,
    color: 0xc8b298,
    start: 56.0,
    end: 295.0,
  });

  sim.setVisualFlags({
    volumetric: fxState.volumetric,
    shadows: fxState.shadows,
    contactAo: fxState.shadows,
  });
}

function setFxLayer(id, on) {
  if (!(id in fxState)) return { ...fxState };
  fxState[id] = Boolean(on);
  if (fxHud && fxHud.state) {
    fxHud.state[id] = fxState[id];
  }
  const pill = document.querySelector(`[data-gp-fx-toggle="${id}"]`);
  if (pill) {
    pill.classList.toggle('is-on', fxState[id]);
    const st = pill.querySelector('.gp-fx-pill-state');
    if (st) st.textContent = fxState[id] ? 'ON' : 'OFF';
  }
  const drawerBtn = document.querySelector('[data-gp-fx-toggle="drawer"]');
  if (drawerBtn) {
    const active = FX_LAYERS.filter((l) => fxState[l.id]).length;
    drawerBtn.innerHTML = `<span class="gp-fx-dot"></span><span>FX Layers (${active}/${FX_LAYERS.length})</span>`;
  }
  applyAllFx();
  return { ...fxState };
}

function setFxAll(on) {
  const val = Boolean(on);
  if (fxHud && typeof fxHud.setAll === 'function') {
    fxHud.setAll(val);
  } else {
    for (let i = 0; i < FX_LAYERS.length; i += 1) {
      fxState[FX_LAYERS[i].id] = val;
    }
    applyAllFx();
  }
  return { ...fxState };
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
  const m = audio.isMuted();
  if (btnMute) btnMute.setAttribute('aria-pressed', String(m));
  if (iconSndOn) iconSndOn.hidden = m;
  if (iconSndOff) iconSndOff.hidden = !m;
}

function syncAssistUi() {
  const syncPill = (btn, label, on, showState = true) => {
    if (!btn) return;
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', String(on));
    if (showState) {
      btn.textContent = `${label}: ${on ? 'ON' : 'OFF'}`;
    } else {
      btn.textContent = on ? 'BEAM: HI' : 'BEAM';
    }
  };
  syncPill(btnAbs, 'ABS', assists.abs, true);
  syncPill(btnTcs, 'TCS', assists.tcs, true);
  syncPill(btnWheelie, 'WHEELIE', assists.wheelie, true);
  syncPill(btnHeadlight, 'BEAM', assists.headlight, false);
}

function syncCameraUi() {
  if (!btnCam) return;
  const isCockpit = cameraMode === 'cockpit';
  btnCam.textContent = isCockpit ? 'CAM: COCKPIT' : 'CAM: CHASE';
  btnCam.classList.toggle('is-cockpit', isCockpit);
}

function syncGearboxUi() {
  const isManual = selectedGearbox === 'manual';
  document.body.classList.toggle('manual-clutch-active', isManual);
  if (clutchWrapEl) clutchWrapEl.classList.toggle('is-manual', isManual);
  if (btnClutchMode) {
    btnClutchMode.textContent = isManual ? 'MANUAL CLUTCH' : 'AUTO CLUTCH';
    btnClutchMode.setAttribute('aria-pressed', String(isManual));
  }
  if (btnTouchShiftDown) {
    btnTouchShiftDown.hidden = !isManual;
  }
  if (gearboxPillsEl) {
    gearboxPillsEl.querySelectorAll('[data-gearbox]').forEach((el) => {
      const active = el.dataset.gearbox === selectedGearbox;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-checked', String(active));
    });
  }
}

function syncGarageUi() {
  const spec = BIKE_BY_ID[selectedBikeId] || BIKES[0];
  if (bikeTaglineEl) bikeTaglineEl.textContent = spec.tagline;
  if (bikeStatPowerEl) bikeStatPowerEl.style.width = `${spec.stats.power}%`;
  if (bikeValPowerEl) bikeValPowerEl.textContent = String(spec.stats.power);
  if (bikeStatHandlingEl) bikeStatHandlingEl.style.width = `${spec.stats.handling}%`;
  if (bikeValHandlingEl) bikeValHandlingEl.textContent = String(spec.stats.handling);
  if (bikeStatTorqueEl) bikeStatTorqueEl.style.width = `${spec.stats.torque}%`;
  if (bikeValTorqueEl) bikeValTorqueEl.textContent = String(spec.stats.torque);
  if (hudPlateEl) hudPlateEl.textContent = spec.plate;

  if (bikeGridEl) {
    bikeGridEl.querySelectorAll('[data-bike]').forEach((card) => {
      const active = card.dataset.bike === selectedBikeId;
      card.classList.toggle('is-active', active);
      card.setAttribute('aria-checked', String(active));
    });
  }
  if (modePillsEl) {
    modePillsEl.querySelectorAll('[data-mode]').forEach((pill) => {
      const active = pill.dataset.mode === selectedMode;
      pill.classList.toggle('is-active', active);
      pill.setAttribute('aria-checked', String(active));
    });
  }
  syncGearboxUi();
  syncAssistUi();
  syncCameraUi();
}

function syncReadyStats() {
  if (readyBestLapEl) {
    readyBestLapEl.textContent = saveData.bestLapMs > 0 ? formatTimeMs(saveData.bestLapMs) : '--:--.---';
  }
  if (readyTotalKmEl) {
    readyTotalKmEl.textContent = `${Number(saveData.totalKm || 0).toFixed(1)} km`;
  }
  if (readyBestScoreEl) {
    readyBestScoreEl.textContent = String(saveData.bestStuntScore || 0);
  }
  if (readyPlaysEl) {
    readyPlaysEl.textContent = String(saveData.plays || 0);
  }
}

function selectBike(bikeId) {
  if (!BIKE_BY_ID[bikeId]) return selectedBikeId;
  selectedBikeId = bikeId;
  saveData = savePrefs({ bikeId: selectedBikeId });
  syncGarageUi();
  if (phase === 'ready') {
    sim.initRide({
      bikeId: selectedBikeId,
      mode: selectedMode,
      gearbox: selectedGearbox,
      assists,
      camMode: cameraMode,
    });
    sim.stepShowcase(0.016, elapsedTime);
    applyAllFx();
  }
  return selectedBikeId;
}

function selectMode(modeId) {
  if (!MODES[modeId]) return selectedMode;
  selectedMode = modeId;
  saveData = savePrefs({ mode: selectedMode });
  syncGarageUi();
  if (phase === 'ready') {
    sim.initRide({
      bikeId: selectedBikeId,
      mode: selectedMode,
      gearbox: selectedGearbox,
      assists,
      camMode: cameraMode,
    });
    sim.stepShowcase(0.016, elapsedTime);
    applyAllFx();
  }
  return selectedMode;
}

function selectGearbox(gb) {
  if (gb !== 'auto' && gb !== 'manual') return selectedGearbox;
  selectedGearbox = gb;
  sim.setGearbox(selectedGearbox);
  saveData = savePrefs({ gearbox: selectedGearbox });
  syncGearboxUi();
  return selectedGearbox;
}

function setCamera(mode) {
  if (mode !== 'chase' && mode !== 'cockpit') return cameraMode;
  cameraMode = mode;
  sim.setCameraMode(cameraMode);
  saveData = savePrefs({ camMode: cameraMode });
  syncCameraUi();
  cameraSnapped = false;
  return cameraMode;
}

function toggleAssist(name, value) {
  if (!(name in assists)) return false;
  const next = sim.setAssist(name, value);
  assists[name] = next;
  saveData = savePrefs({ assists });
  syncAssistUi();
  return next;
}

function startRide(opts = {}) {
  audio.unlock();
  if (opts && typeof opts === 'object') {
    if (opts.bikeId && BIKE_BY_ID[opts.bikeId]) selectedBikeId = opts.bikeId;
    if (opts.mode && MODES[opts.mode]) selectedMode = opts.mode;
    if (opts.gearbox === 'auto' || opts.gearbox === 'manual') selectedGearbox = opts.gearbox;
    if (opts.camera === 'chase' || opts.camera === 'cockpit') cameraMode = opts.camera;
    if (opts.camMode === 'chase' || opts.camMode === 'cockpit') cameraMode = opts.camMode;
  }
  saveData = savePrefs({
    bikeId: selectedBikeId,
    mode: selectedMode,
    gearbox: selectedGearbox,
    camMode: cameraMode,
    assists,
  });
  syncGarageUi();
  clearInputs();

  sim.initRide({
    bikeId: selectedBikeId,
    mode: selectedMode,
    gearbox: selectedGearbox,
    assists,
    camMode: cameraMode,
  });
  applyAllFx();
  setModalPhase('playing');
  cameraSnapped = false;

  const snap = sim.getSnapshot();
  updateCamera(0.016, snap);
  updateHud(snap, 0);
  drawMinimap(snap);

  const startCallout =
    selectedMode === 'pack-race'
      ? 'PACK RACE — ROLL ON!'
      : selectedMode === 'time-trial'
        ? 'TIME TRIAL — GO!'
        : 'ALPINE CRUISE — GO!';
  showCallout(startCallout, 'start', 2.0);
  return getQaState();
}

function pauseRide() {
  if (phase !== 'playing') return;
  clearInputs();
  setModalPhase('paused');
  if (pauseModeLabelEl) {
    const spec = BIKE_BY_ID[selectedBikeId] || BIKES[0];
    pauseModeLabelEl.textContent = `${spec.name} idling along MHS Alpine Pass (${MODES[selectedMode].name}). Resume or return to the garage.`;
  }
  audio.updateEngine({ active: false, paused: true });
}

function resumeRide() {
  if (phase !== 'paused') return;
  audio.unlock();
  setModalPhase('playing');
  audio.updateEngine({ active: true, paused: false });
}

function resetToGarage() {
  clearInputs();
  setModalPhase('ready');
  cameraSnapped = false;
  sim.initRide({
    bikeId: selectedBikeId,
    mode: selectedMode,
    gearbox: selectedGearbox,
    assists,
    camMode: cameraMode,
  });
  sim.stepShowcase(0.016, elapsedTime);
  applyAllFx();
  const snap = sim.getSnapshot();
  updateCamera(0.016, snap);
  audio.updateEngine({ active: false, paused: true });
  syncReadyStats();
  return getQaState();
}

function handleFinish(result) {
  clearInputs();
  setModalPhase('finish');
  audio.updateEngine({ active: false, paused: false });

  saveData = recordRide({
    lapTimeMs: result.bestLapMs || result.timeMs,
    distanceKm: result.distanceKm,
    stuntScore: result.stuntScore,
    score: result.stuntScore,
    wheelieSec: result.wheelieSec,
    won: result.won,
    position: result.position,
    completed: result.completed,
    bikeId: result.bikeId,
    mode: result.mode,
    gearbox: result.gearbox,
  });
  syncReadyStats();

  if (finishKickerEl) {
    finishKickerEl.textContent =
      result.mode === 'pack-race' ? '8-RIDER ALPINE PACK RACE' : 'MOUNTAIN TIME TRIAL COMPLETE';
  }
  if (finishTitleEl) {
    finishTitleEl.textContent =
      result.mode === 'pack-race'
        ? result.position === 1
          ? '1ST PLACE ALPINE VICTORY!'
          : `P${result.position} PACK FINISH`
        : 'SUMMIT LOOP CLEARED!';
  }
  if (finishSubEl) {
    finishSubEl.textContent = `Completed ${result.distanceKm.toFixed(2)} km in ${formatTimeMs(result.timeMs)} with ${result.stuntScore.toLocaleString()} stunt points and a ${result.wheelieSec}s best wheelie.`;
  }
  if (finishPosEl) {
    finishPosEl.textContent = result.mode === 'pack-race' ? `${result.position} / 8` : 'SOLO';
  }
  if (finishTimeEl) finishTimeEl.textContent = formatTimeMs(result.timeMs);
  if (finishDistEl) finishDistEl.textContent = `${result.distanceKm.toFixed(2)} km`;
  if (finishScoreEl) finishScoreEl.textContent = result.stuntScore.toLocaleString();
  if (finishBestLapEl) {
    finishBestLapEl.textContent =
      saveData.bestLapMs > 0 ? formatTimeMs(saveData.bestLapMs) : formatTimeMs(result.bestLapMs || result.timeMs);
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
    const orbitAng = elapsedTime * 0.28 + 0.55;
    const rad = 3.55;
    const bx = p.worldPos.x;
    const by = p.worldPos.y + 0.78;
    const bz = p.worldPos.z;

    const camX = bx + Math.sin(orbitAng) * rad;
    const camY = by + 0.62 + Math.sin(elapsedTime * 0.35) * 0.08;
    const camZ = bz + Math.cos(orbitAng) * rad;
    camTargetPos.set(camX, camY, camZ);

    camFwdScratch.set(bx - camX, by - camY, bz - camZ).normalize();
    camRightScratch.crossVectors(camFwdScratch, THREE.Object3D.DEFAULT_UP).normalize();
    const rightOffsetBias = window.innerWidth >= 780 ? -0.92 : -0.35;
    camTargetLook.set(
      bx + camRightScratch.x * rightOffsetBias,
      by - 0.06,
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
  } else if (cameraMode === 'cockpit') {
    p.rig.getCockpitCameraPose(camTargetPos, camTargetLook, camDesiredUp);
    camera.position.copy(camTargetPos);
    camera.up.lerp(camDesiredUp, cameraSnapped ? clamp(dt * 12, 0, 1) : 1).normalize();
    camera.lookAt(camTargetLook);
    const targetFov = 64 + clamp(p.speedKmh / 240, 0, 1) * 11;
    camera.fov += (targetFov - camera.fov) * clamp(dt * 7, 0, 1);
    camera.updateProjectionMatrix();
    cameraSnapped = true;
  } else {
    const sp = track.sampleAt(p.s);
    const fwdX = -Math.sin(p.yaw);
    const fwdZ = -Math.cos(p.yaw);
    const speedRatio = clamp(p.speedKmh / 230, 0, 1);
    const followDist = 4.35 + speedRatio * 0.85 + (p.isWheelie ? 0.55 : 0);
    const followHeight = 1.72 + speedRatio * 0.16 + (p.isWheelie ? 0.18 : 0);

    camTargetPos.set(
      p.worldPos.x - fwdX * followDist + sp.rx * (p.leanAngle * 0.55),
      p.worldPos.y + followHeight,
      p.worldPos.z - fwdZ * followDist + sp.rz * (p.leanAngle * 0.55)
    );
    camTargetLook.set(
      p.worldPos.x + fwdX * 7.5,
      p.worldPos.y + 1.12 + p.wheeliePitch * 0.55,
      p.worldPos.z + fwdZ * 7.5
    );

    const bankRoll = clamp(p.leanAngle * 0.22, -0.18, 0.18);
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
    const targetFov = 58 + speedRatio * 14;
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

  if (hudPosEl) {
    if (snap.mode.id === 'pack-race') {
      hudPosEl.textContent = `P${p.position} / ${snap.riderCount}`;
      hudPosEl.classList.add('is-race');
    } else if (snap.mode.id === 'time-trial') {
      hudPosEl.textContent = 'TIME TRIAL';
      hudPosEl.classList.add('is-race');
    } else {
      hudPosEl.textContent = 'CRUISING';
      hudPosEl.classList.remove('is-race');
    }
  }
  if (hudTimerEl) hudTimerEl.textContent = formatTimeMs(snap.raceTimeMs);
  if (hudDistEl) hudDistEl.textContent = `${(p.distanceM / 1000).toFixed(2)} km`;
  if (hudLapEl) {
    hudLapEl.textContent =
      snap.mode.laps === Infinity ? `${p.lap}` : `${p.lap} / ${snap.mode.laps}`;
  }
  if (hudScoreEl) hudScoreEl.textContent = String(Math.round(p.stuntScore));
  if (hudRidersEl) hudRidersEl.textContent = `${snap.riderCount} riders`;

  const rpmPct = clamp((p.rpm / Math.max(5000, p.maxRpm)) * 100, 0, 100);
  const isRedline = p.engineRunning && p.rpm >= p.redlineRpm;
  if (hudRpmArcEl) {
    hudRpmArcEl.style.strokeDashoffset = (100 - rpmPct).toFixed(1);
  }
  if (speedoClusterEl) {
    speedoClusterEl.classList.toggle('is-redline', isRedline);
  }
  if (hudGearEl) {
    hudGearEl.textContent = p.gear === 0 ? 'N' : String(p.gear);
    hudGearEl.classList.toggle('is-neutral', p.gear === 0);
  }
  if (hudSpeedEl) hudSpeedEl.textContent = String(Math.round(p.speedKmh));
  if (hudRpmValEl) hudRpmValEl.textContent = `${(p.rpm / 1000).toFixed(1)}k RPM`;
  if (hudPlateEl) hudPlateEl.textContent = p.spec.plate;
  if (hudLeanEl) hudLeanEl.textContent = `${snap.leanDeg}° LEAN`;

  if (hudStatusBadgeEl) {
    if (p.isWheelie) {
      hudStatusBadgeEl.hidden = false;
      hudStatusBadgeEl.textContent = `WHEELIE ${snap.wheeliePitchDeg}°`;
      hudStatusBadgeEl.className = 'hud-status-badge';
    } else if (p.isDrifting) {
      hudStatusBadgeEl.hidden = false;
      hudStatusBadgeEl.textContent = 'POWERSLIDE';
      hudStatusBadgeEl.className = 'hud-status-badge is-drift';
    } else if (isRedline) {
      hudStatusBadgeEl.hidden = false;
      hudStatusBadgeEl.textContent = 'REDLINE';
      hudStatusBadgeEl.className = 'hud-status-badge is-redline';
    } else {
      hudStatusBadgeEl.hidden = true;
    }
  }

  if (btnAbs) btnAbs.classList.toggle('is-triggered', Boolean(p.absTriggered));
  if (btnTcs) btnTcs.classList.toggle('is-triggered', Boolean(p.tcsTriggered));

  const clutchPct = Math.round(clamp(p.clutch, 0, 1) * 100);
  if (clutchFillEl) clutchFillEl.style.height = `${clutchPct}%`;
  if (clutchPctEl) clutchPctEl.textContent = `${clutchPct}%`;
  if (clutchTrackEl) clutchTrackEl.setAttribute('aria-valuenow', String(clutchPct));

  const isCranking = p.crankTimer > 0;
  document.body.classList.toggle('engine-off', !p.engineRunning && !isCranking);
  if (btnStarter) {
    btnStarter.classList.toggle('is-running', p.engineRunning && !isCranking);
    btnStarter.classList.toggle('is-cranking', isCranking);
  }
  if (starterLabelEl) {
    starterLabelEl.textContent = isCranking ? 'CRANK' : p.engineRunning ? 'RUN' : 'START';
  }

  if (calloutTimer > 0) {
    calloutTimer = Math.max(0, calloutTimer - dt);
    if (calloutTimer <= 0 && eventCalloutEl) {
      eventCalloutEl.classList.add('is-hidden');
    }
  }
}

const minimapData = track.getMinimapData();

function drawMinimap(snap) {
  if (!minimapCtx || !minimapCanvas) return;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  minimapCtx.clearRect(0, 0, w, h);

  const b = minimapData.bounds;
  const spanX = Math.max(1, b.maxX - b.minX);
  const spanZ = Math.max(1, b.maxZ - b.minZ);
  const pad = 15;
  const scale = Math.min((w - pad * 2) / spanX, (h - pad * 2) / spanZ);
  const offX = (w - spanX * scale) * 0.5;
  const offY = (h - spanZ * scale) * 0.5;
  const mapPt = (x, z) => [offX + (x - b.minX) * scale, offY + (z - b.minZ) * scale];

  const [lx, ly] = mapPt(minimapData.lake.x, minimapData.lake.z);
  minimapCtx.fillStyle = 'rgba(20, 148, 154, 0.36)';
  minimapCtx.beginPath();
  minimapCtx.ellipse(lx, ly, minimapData.lake.width * scale * 0.48, minimapData.lake.height * scale * 0.48, 0, 0, Math.PI * 2);
  minimapCtx.fill();

  const pts = minimapData.points;
  minimapCtx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
  minimapCtx.lineWidth = 6;
  minimapCtx.lineJoin = 'round';
  minimapCtx.beginPath();
  for (let i = 0; i < pts.length; i += 1) {
    const [mx, my] = mapPt(pts[i].x, pts[i].z);
    if (i === 0) minimapCtx.moveTo(mx, my);
    else minimapCtx.lineTo(mx, my);
  }
  minimapCtx.closePath();
  minimapCtx.stroke();

  minimapCtx.strokeStyle = '#34d399';
  minimapCtx.lineWidth = 2.4;
  minimapCtx.stroke();

  for (let i = 0; i < minimapData.puddles.length; i += 1) {
    const pud = minimapData.puddles[i];
    const [px, py] = mapPt(pud.x, pud.z);
    minimapCtx.fillStyle = '#38bdf8';
    minimapCtx.beginPath();
    minimapCtx.arc(px, py, 2.8, 0, Math.PI * 2);
    minimapCtx.fill();
  }

  const list = snap.riders || [];
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const r = list[i];
    const [rx, ry] = mapPt(r.worldPos.x, r.worldPos.z);
    if (r.isPlayer) {
      minimapCtx.fillStyle = '#ffffff';
      minimapCtx.strokeStyle = '#10b981';
      minimapCtx.lineWidth = 2.2;
      minimapCtx.beginPath();
      minimapCtx.arc(rx, ry, 4.6, 0, Math.PI * 2);
      minimapCtx.fill();
      minimapCtx.stroke();
    } else {
      minimapCtx.fillStyle = '#fbbf24';
      minimapCtx.beginPath();
      minimapCtx.arc(rx, ry, 2.6, 0, Math.PI * 2);
      minimapCtx.fill();
    }
  }
}

const keyInput = {
  left: false,
  right: false,
  gas: false,
  brake: false,
  wheelie: false,
  clutch: false,
};

const touchBtnInput = {
  left: false,
  right: false,
  gas: false,
  brake: false,
  wheelie: false,
};

const touchBtnDirect = {
  left: false,
  right: false,
  gas: false,
  brake: false,
  wheelie: false,
};

let pendingShiftUp = false;
let pendingShiftDown = false;
let pendingStarter = false;
const touchResetters = [];

function clearInputs() {
  keyInput.left = false;
  keyInput.right = false;
  keyInput.gas = false;
  keyInput.brake = false;
  keyInput.wheelie = false;
  keyInput.clutch = false;
  touchBtnInput.left = false;
  touchBtnInput.right = false;
  touchBtnInput.gas = false;
  touchBtnInput.brake = false;
  touchBtnInput.wheelie = false;
  touchBtnDirect.left = false;
  touchBtnDirect.right = false;
  touchBtnDirect.gas = false;
  touchBtnDirect.brake = false;
  touchBtnDirect.wheelie = false;
  pendingShiftUp = false;
  pendingShiftDown = false;
  pendingStarter = false;
  for (let i = 0; i < touchResetters.length; i += 1) {
    touchResetters[i]();
  }
  if (touchControlsEl) {
    touchControlsEl.querySelectorAll('.pad-btn.is-pressed').forEach((el) => {
      el.classList.remove('is-pressed');
    });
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
  const wheelie = keyInput.wheelie || touchBtnInput.wheelie;
  const clutch = Math.max(keyInput.clutch ? 1 : 0, manualClutchSlider);

  const shiftUp = pendingShiftUp;
  const shiftDown = pendingShiftDown;
  const starterPressed = pendingStarter;
  pendingShiftUp = false;
  pendingShiftDown = false;
  pendingStarter = false;

  return {
    steer,
    throttle: throttleAuthority > 0,
    throttleAuthority,
    brake: brakeAuthority > 0,
    brakeAuthority,
    wheelie,
    clutch,
    shiftUp,
    shiftDown,
    starterPressed,
  };
}

function setTouchVisible(visible) {
  const show = Boolean(visible);
  if (touchControlsEl) {
    touchControlsEl.classList.toggle('is-visible', show);
    touchControlsEl.classList.toggle('is-forced-off', !show);
  }
  document.body.classList.toggle('touch-ui-active', show);
  document.body.classList.toggle('touch-forced-on', show);
  document.body.classList.toggle('touch-forced-off', !show);
  if (btnTouchToggle) btnTouchToggle.setAttribute('aria-pressed', String(show));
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
    if (!SYNTH_DPAD_VERTICAL_IDS.has(pid)) {
      directIds.add(pid);
    }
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
bindHoldTouchButton('[data-touch="wheelie"]', 'wheelie');
bindTapTouchButton('[data-touch="shift-up"]', () => {
  pendingShiftUp = true;
});
bindTapTouchButton('[data-touch="shift-down"]', () => {
  pendingShiftDown = true;
});

if (clutchTrackEl) {
  let clutchDragging = false;
  const setFromPointer = (e) => {
    const rect = clutchTrackEl.getBoundingClientRect();
    if (rect.height <= 0) return;
    manualClutchSlider = clamp(1 - (e.clientY - rect.top) / rect.height, 0, 1);
  };
  clutchTrackEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    audio.unlock();
    clutchDragging = true;
    clutchTrackEl.setPointerCapture?.(e.pointerId);
    setFromPointer(e);
  });
  clutchTrackEl.addEventListener('pointermove', (e) => {
    if (!clutchDragging) return;
    setFromPointer(e);
  });
  const endClutchDrag = () => {
    clutchDragging = false;
    manualClutchSlider = 0;
  };
  clutchTrackEl.addEventListener('pointerup', endClutchDrag);
  clutchTrackEl.addEventListener('pointercancel', endClutchDrag);
}

if (btnStarter) {
  btnStarter.addEventListener('click', () => {
    audio.unlock();
    if (phase === 'playing') pendingStarter = true;
  });
}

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
  else if (code === 'Space') keyInput.wheelie = true;
  else if (code === 'ShiftLeft' || code === 'ShiftRight') keyInput.clutch = true;
  else if (code === 'KeyE' && !e.repeat && phase === 'playing') {
    audio.unlock();
    pendingShiftUp = true;
  } else if (code === 'KeyQ' && !e.repeat && phase === 'playing') {
    audio.unlock();
    pendingShiftDown = true;
  } else if (code === 'KeyI' && !e.repeat && phase === 'playing') {
    audio.unlock();
    pendingStarter = true;
  } else if (code === 'KeyH' && !e.repeat) {
    audio.unlock();
    audio.playHorn(0.28);
  } else if (code === 'KeyL' && !e.repeat) {
    audio.unlock();
    const on = toggleAssist('headlight');
    showCallout(on ? 'HIGH BEAM HALOGEN: ON' : 'LOW BEAM DAYTIME', '', 1.1);
  } else if (code === 'KeyC' && !e.repeat) {
    const next = setCamera(cameraMode === 'chase' ? 'cockpit' : 'chase');
    showCallout(next === 'cockpit' ? 'FIRST-PERSON HANDLEBAR COCKPIT' : 'ALPINE CHASE CAM', '', 1.2);
  } else if (code === 'KeyX' && !e.repeat) {
    const next = selectGearbox(selectedGearbox === 'auto' ? 'manual' : 'auto');
    showCallout(next === 'manual' ? 'MANUAL CLUTCH GEARBOX' : 'AUTO CLUTCH GEARBOX', '', 1.2);
  } else if (code === 'Digit1' && !e.repeat) {
    const on = toggleAssist('abs');
    showCallout(`ABS: ${on ? 'ON' : 'OFF'}`, '', 1.0);
  } else if (code === 'Digit2' && !e.repeat) {
    const on = toggleAssist('tcs');
    showCallout(on ? 'TCS: ON' : 'TCS: OFF — POWERSLIDE UNLOCKED', on ? '' : 'drift', 1.3);
  } else if (code === 'Digit3' && !e.repeat) {
    const on = toggleAssist('wheelie');
    showCallout(`WHEELIE ASSIST: ${on ? 'ON' : 'OFF'}`, '', 1.1);
  } else if (code === 'KeyM' && !e.repeat) {
    const nextMuted = audio.setMuted(!audio.isMuted());
    saveData = savePrefs({ muted: nextMuted });
    syncAudioUi();
  } else if ((code === 'KeyP' || code === 'Escape') && !e.repeat) {
    if (phase === 'playing') pauseRide();
    else if (phase === 'paused') resumeRide();
  } else if (code === 'KeyR' && !e.repeat && phase !== 'ready') {
    startRide();
  } else if (code === 'Enter' && !e.repeat && phase === 'ready') {
    startRide();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') keyInput.left = false;
  else if (code === 'ArrowRight' || code === 'KeyD') keyInput.right = false;
  else if (code === 'ArrowUp' || code === 'KeyW') keyInput.gas = false;
  else if (code === 'ArrowDown' || code === 'KeyS') keyInput.brake = false;
  else if (code === 'Space') keyInput.wheelie = false;
  else if (code === 'ShiftLeft' || code === 'ShiftRight') keyInput.clutch = false;
});

if (bikeGridEl) {
  bikeGridEl.addEventListener('click', (e) => {
    const card = e.target.closest('[data-bike]');
    if (!card) return;
    audio.unlock();
    selectBike(card.dataset.bike);
  });
}

if (modePillsEl) {
  modePillsEl.addEventListener('click', (e) => {
    const pill = e.target.closest('[data-mode]');
    if (!pill) return;
    audio.unlock();
    selectMode(pill.dataset.mode);
  });
}

if (gearboxPillsEl) {
  gearboxPillsEl.addEventListener('click', (e) => {
    const pill = e.target.closest('[data-gearbox]');
    if (!pill) return;
    audio.unlock();
    selectGearbox(pill.dataset.gearbox);
  });
}

if (btnStart) btnStart.addEventListener('click', () => startRide());
if (btnPause) btnPause.addEventListener('click', () => pauseRide());
if (btnResume) btnResume.addEventListener('click', () => resumeRide());
if (btnRestart) btnRestart.addEventListener('click', () => startRide());
if (btnPauseRestart) btnPauseRestart.addEventListener('click', () => startRide());
if (btnPauseGarage) btnPauseGarage.addEventListener('click', () => resetToGarage());
if (btnFinishRestart) btnFinishRestart.addEventListener('click', () => startRide());
if (btnFinishGarage) btnFinishGarage.addEventListener('click', () => resetToGarage());

if (btnCam) {
  btnCam.addEventListener('click', () => {
    audio.unlock();
    const next = setCamera(cameraMode === 'chase' ? 'cockpit' : 'chase');
    showCallout(next === 'cockpit' ? 'FIRST-PERSON HANDLEBAR COCKPIT' : 'ALPINE CHASE CAM', '', 1.2);
  });
}

if (btnClutchMode) {
  btnClutchMode.addEventListener('click', () => {
    audio.unlock();
    const next = selectGearbox(selectedGearbox === 'auto' ? 'manual' : 'auto');
    showCallout(next === 'manual' ? 'MANUAL CLUTCH GEARBOX' : 'AUTO CLUTCH GEARBOX', '', 1.2);
  });
}

if (btnAbs) {
  btnAbs.addEventListener('click', () => {
    audio.unlock();
    const on = toggleAssist('abs');
    showCallout(`ABS: ${on ? 'ON' : 'OFF'}`, '', 1.0);
  });
}

if (btnTcs) {
  btnTcs.addEventListener('click', () => {
    audio.unlock();
    const on = toggleAssist('tcs');
    showCallout(on ? 'TCS: ON' : 'TCS: OFF — POWERSLIDE UNLOCKED', on ? '' : 'drift', 1.3);
  });
}

if (btnWheelie) {
  btnWheelie.addEventListener('click', () => {
    audio.unlock();
    const on = toggleAssist('wheelie');
    showCallout(`WHEELIE ASSIST: ${on ? 'ON' : 'OFF'}`, '', 1.1);
  });
}

if (btnHeadlight) {
  btnHeadlight.addEventListener('click', () => {
    audio.unlock();
    const on = toggleAssist('headlight');
    showCallout(on ? 'HIGH BEAM HALOGEN: ON' : 'LOW BEAM DAYTIME', '', 1.1);
  });
}

if (btnMute) {
  btnMute.addEventListener('click', () => {
    audio.unlock();
    const nextMuted = audio.setMuted(!audio.isMuted());
    saveData = savePrefs({ muted: nextMuted });
    syncAudioUi();
  });
}

if (btnTouchToggle) {
  btnTouchToggle.addEventListener('click', () => {
    audio.unlock();
    const next =
      manualTouchOverride === null
        ? !(touchControlsEl && touchControlsEl.classList.contains('is-visible'))
        : !manualTouchOverride;
    manualTouchOverride = next;
    setTouchVisible(next);
  });
}

window.addEventListener('blur', clearInputs);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInputs();
    if (phase === 'playing') pauseRide();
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
  const dpr = Math.min(window.devicePixelRatio || 1, qualityProfile.dprCap || 1.5);
  renderer.setPixelRatio(dpr);
  renderer.setSize(stageWidth, stageHeight, false);
  camera.aspect = stageWidth / stageHeight;
  camera.updateProjectionMatrix();
  postPipeline.setSize(stageWidth, stageHeight, dpr);
  planarManager.resize(stageWidth, stageHeight);
}

function applyQualityProfile(profile) {
  qualityProfile = profile || getQualityProfile();
  shadowRig.setQuality(qualityProfile.tier);
  planarManager.setQuality(qualityProfile.tier);
  tireVfx.setQuality(qualityProfile.tier);
  postPipeline.setQuality(qualityProfile.tier);
  resizeRenderer();
  applyAllFx();
}

function bindGraphicsGovernor() {
  if (!window.GamesParkGraphics) return;
  if (!fpsGovernor) {
    fpsGovernor = window.GamesParkGraphics.createFpsGovernor({
      thresholdFps: 44,
      windowMs: 2200,
      onStepDown(profile) {
        applyQualityProfile(profile);
      },
    });
    window.GamesParkGraphics.onChange((profile) => {
      applyQualityProfile(profile);
    });
  }
  applyQualityProfile(window.GamesParkGraphics.getProfile());
}

bindWebGLRecovery(
  canvas,
  () => {
    contextLost = true;
    clearInputs();
    if (phase === 'playing') pauseRide();
    showCallout('WEBGL CONTEXT LOST — RECOVERING...', 'warn', 3.0);
  },
  () => {
    contextLost = false;
    env.dispose();
    env = buildBiomeHdriEnvironment(renderer, scene, 'alpine-gold', {
      radius: 280,
      clouds: true,
      cloudCount: 52,
      cloudMinY: 56,
      cloudMaxY: 98,
      cloudSpread: 260,
    });
    postPipeline.recreateTargets();
    applyAllFx();
    resizeRenderer();
    showCallout('GRAPHICS RESTORED', 'start', 1.4);
  }
);

window.addEventListener('resize', resizeRenderer);
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(() => {
    resizeRenderer();
    if (manualTouchOverride === null) {
      setTouchVisible(detectTouchDevice());
    }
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

  if (track.foliageFactory) {
    track.foliageFactory.updateWind(dt);
  }
  track.update(dt, elapsedTime, { windHandled: true });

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
      clutch: p.clutch,
      gear: p.gear,
      engineRunning: p.engineRunning,
      driftSlip: Math.abs(p.slipAngle),
      offRoad: p.surfaceType === 'gravel' ? 0.85 : 0,
      camMode: cameraMode,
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
  bloomStrength: 0.42,
  ssaoRadius: 0.85,
  ssaoStrength: 0.64,
  sunDir: env.sunDir,
  sunShaftColor: 0xffd286,
  sunShaftWeight: 0.68,
  aerialStrength: 0.24,
  aerialColor: 0xc8b298,
  aerialStart: 56.0,
  aerialEnd: 295.0,
};

function renderFrame(dt) {
  const snap = sim.getSnapshot();
  const p = snap.player;
  const playerS = p ? p.s : 0;

  camera.updateMatrixWorld();
  env.update(dt, camera.position);

  if (fxState.water) {
    planarManager.update(scene, camera, playerS, track.signedDeltaS, dt);
  }

  const speedKmh = p ? Math.abs(p.speedKmh) : 0;
  const speedRatio = phase === 'playing' ? clamp((speedKmh - 55) / 165, 0, 1) : 0;
  const driftAbs = phase === 'playing' ? clamp(Math.abs(snap.slipAngle) / 0.36, 0, 1) : 0;
  const targetMotion =
    fxState.motion && phase === 'playing'
      ? clamp(speedRatio * 0.62 + driftAbs * 0.34, 0, 1)
      : 0;
  smoothedMotionStrength += (targetMotion - smoothedMotionStrength) * (1 - Math.exp(-9.0 * Math.max(0.001, dt)));

  const inCockpit = cameraMode === 'cockpit' && phase !== 'ready';
  postRenderParams.speedRatio = speedRatio;
  postRenderParams.boost = p && p.isWheelie ? 0.35 : 0;
  postRenderParams.drift = phase === 'playing' ? clamp(snap.slipAngle, -0.5, 0.5) : 0;
  postRenderParams.motionStrength = fxState.motion ? smoothedMotionStrength : 0;
  postRenderParams.bloomStrength = fxState.bloom ? 0.42 : 0;
  postRenderParams.ssaoRadius = inCockpit ? 0.34 : 0.85;
  postRenderParams.ssaoStrength = inCockpit ? 0.40 : 0.64;
  postRenderParams.aerialStrength = fxState.sky ? 0.24 : 0.0;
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
  const trackStats = track.getRealismStats();
  const bikeStats = p && p.rig ? p.rig.getRealismStats() : null;
  let totalVehicleBeams = 0;
  for (let i = 0; i < snap.riders.length; i += 1) {
    totalVehicleBeams += snap.riders[i].rig?.getRealismStats?.().volumetricBeams || 0;
  }
  return buildRealismAuditReport({
    scene,
    renderer,
    proceduralNoise: true,
    noise: track.noise,
    getSurfaceBump: track.getSurfaceBump,
    pbrSets: [...track.pbrSets, ...(p?.rig?.pbrSets || [])],
    trackNormalMaps: trackStats.normalMaps,
    vehicleNormalMaps: bikeStats ? bikeStats.normalMaps : 0,
    trackRoughnessMaps: trackStats.roughnessMaps,
    vehicleRoughnessMaps: bikeStats ? bikeStats.roughnessMaps : 0,
    env,
    shadowRig,
    contactAo: p ? p.rig.contactAo : null,
    contactAoCount: trackStats.contactAoCount,
    planarManager,
    tireVfx,
    headlightRig: p ? p.rig.headlightRig : null,
    vehicleBeams: totalVehicleBeams,
    trackShafts: trackStats.volumetricShafts,
    postPipeline,
    hasSuspension: true,
    suspHeave: snap.suspHeave,
    suspRoll: snap.suspRoll,
    suspPitch: snap.suspPitch,
    slipAngle: snap.slipAngle,
    isDrifting: snap.isDrifting,
    wheelCompression: snap.wheelCompression,
    surfaceType: snap.surfaceType,
    fx: { ...fxState },
  });
}

function getQaState() {
  const snap = sim.getSnapshot();
  const p = snap.player;
  const postState = postPipeline.getState();
  const rStats =
    postState.lastSceneStats && postState.lastSceneStats.calls > 0
      ? postState.lastSceneStats
      : getRendererStats(renderer);
  const vfxStats = tireVfx.getStats();
  const dpad = readDpadSnapshot();

  return {
    phase,
    status: phase,
    mode: snap.mode.id,
    bikeId: snap.bikeId,
    gearbox: snap.gearbox,
    cameraMode,
    assists: { ...assists },
    riderCount: snap.riderCount,
    position: p ? p.position : 1,
    lap: p ? p.lap : 1,
    totalLaps: snap.mode.laps === Infinity ? null : snap.mode.laps,
    raceTimeMs: Math.round(snap.raceTimeMs),
    distanceKm: p ? Number((p.distanceM / 1000).toFixed(3)) : 0,
    trackLength: TRACK_LENGTH,
    closureErrorM: track.closureErrorM,
    speedKmh: p ? Math.round(p.speedKmh) : 0,
    rpm: p ? Math.round(p.rpm) : 0,
    gear: p ? (p.gear === 0 ? 'N' : p.gear) : 'N',
    clutch: p ? Number(p.clutch.toFixed(2)) : 0,
    engineRunning: Boolean(p && p.engineRunning),
    leanDeg: snap.leanDeg,
    isWheelie: snap.isWheelie,
    wheeliePitchDeg: snap.wheeliePitchDeg,
    isDrifting: snap.isDrifting,
    slipAngle: Number(snap.slipAngle.toFixed(4)),
    stuntScore: p ? Math.round(p.stuntScore) : 0,
    suspHeave: Number(snap.suspHeave.toFixed(4)),
    suspRoll: Number(snap.suspRoll.toFixed(4)),
    suspPitch: Number(snap.suspPitch.toFixed(4)),
    wheelCompression: snap.wheelCompression.map((v) => Number(v.toFixed(4))),
    surfaceType: snap.surfaceType,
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
    planarReflectors: planarManager.getCount(),
    planarActiveCount: planarManager.getActiveCount(),
    fx: { ...fxState },
    quality: qualityProfile.tier,
    drawCalls: rStats.calls,
    triangles: rStats.triangles,
    fps: currentFps,
    dpadVector: {
      x: dpad.x,
      y: dpad.y,
      mag: dpad.mag,
      active: Boolean(dpad.active),
    },
  };
}

const qaApi = {
  version: 1,
  getState: getQaState,
  getStats: () => ({ ...saveData, ...getQaState() }),
  getRealismAudit,
  selectBike,
  selectMode,
  selectGearbox,
  startRide,
  start: startRide,
  setCamera,
  setCameraMode: setCamera,
  toggleAssist,
  toggleStarter: () => sim.toggleStarter(),
  teleportTo(s) {
    if (phase !== 'playing') startRide();
    sim.teleportTo(s);
    cameraSnapped = false;
    const snap = sim.getSnapshot();
    updateCamera(0.016, snap);
    updateHud(snap, 0);
    drawMinimap(snap);
    renderFrame(0.016);
    return getQaState();
  },
  triggerDrift(dur = 1.2) {
    if (phase !== 'playing') startRide();
    const ok = sim.triggerDrift(dur);
    const snap = sim.getSnapshot();
    updateHud(snap, 0);
    return { triggered: Boolean(ok), state: getQaState() };
  },
  triggerWheelie(dur = 1.2) {
    if (phase !== 'playing') startRide();
    const ok = sim.triggerWheelie(dur);
    const snap = sim.getSnapshot();
    updateHud(snap, 0);
    return { triggered: Boolean(ok), state: getQaState() };
  },
  setFxLayer,
  setFxAll,
  pauseRide,
  resumeRide,
  resetToGarage,
  _stepForTest: stepFrame,
};

window.__ALPINE_MOTO__ = qaApi;
window.__GAME__ = qaApi;
window.__GA__ = qaApi;

setTouchVisible(detectTouchDevice());
syncAudioUi();
syncGarageUi();
syncReadyStats();
setModalPhase('ready');

sim.initRide({
  bikeId: selectedBikeId,
  mode: selectedMode,
  gearbox: selectedGearbox,
  assists,
  camMode: cameraMode,
});
sim.stepShowcase(0.016, 0);
applyAllFx();
resizeRenderer();
const bootSnap = sim.getSnapshot();
updateCamera(0.016, bootSnap);
drawMinimap(bootSnap);
try {
  renderer.compile(scene, camera);
} catch {}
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
