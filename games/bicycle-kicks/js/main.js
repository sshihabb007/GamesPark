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
import {
  PITCH,
  VALID_MODES,
  VALID_FORMATS,
  VALID_TODS,
  MODE_META,
  CUP_ROUNDS,
  createSoccerEngine,
} from './soccer-physics.js';
import { createCharacterFactory } from './characters.js';
import { createTownPitchWorld } from './town-pitch-world.js';
import { BicycleKicksAudio } from './audio.js';
import { BicycleKicksStorage, VALID_CAMS } from './storage.js';

window.__GA_READY__ = false;

const QUALITY_CYCLE = Object.freeze(['ultra', 'high', 'medium', 'eco']);
const CAM_CYCLE = Object.freeze(['side', 'action', 'pro']);
const TOD_CYCLE = Object.freeze(['afternoon', 'sunset', 'night']);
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

const TOD_LABELS = Object.freeze({
  afternoon: '☀ DAY',
  sunset: '🌅 SUNSET',
  night: '🌙 NIGHT',
});

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function formatClock(sec, timed, suddenDeath) {
  if (suddenDeath) return 'GOLD!';
  if (!timed) return '∞';
  const safe = Math.max(0, Math.ceil(Number(sec) || 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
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

// ==================== DOM References (100% Parity w/ bk-shell index.html) ====================
const worldEl = document.getElementById('world');
const canvas = document.getElementById('game-canvas');

const btnHub = document.getElementById('btn-hub');
const hudScoreHomeEl = document.getElementById('hud-score-home');
const hudScoreAwayEl = document.getElementById('hud-score-away');
const hudClockEl = document.getElementById('hud-clock');
const hudModeEl = document.getElementById('hud-mode');

const btnFormat = document.getElementById('btn-format');
const btnCam = document.getElementById('btn-cam');
const btnTime = document.getElementById('btn-time');
const btnQuality = document.getElementById('btn-quality');
const btnAudio = document.getElementById('btn-audio');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');

const shotMeterEl = document.getElementById('shot-meter');
const shotMeterLabelEl = document.getElementById('shot-meter-label');
const shotMeterFillEl = document.getElementById('shot-meter-fill');
const matchToastEl = document.getElementById('match-toast');
const passCalloutEl = document.getElementById('pass-callout');
const goalBannerEl = document.getElementById('goal-banner');
const goalBannerTitleEl = document.getElementById('goal-banner-title');
const goalBannerSubEl = document.getElementById('goal-banner-sub');

const fxToggleBtn = document.getElementById('fx-toggle-btn');
const fxCountEl = document.getElementById('fx-count');
const fxPanelEl = document.getElementById('fx-panel');
const btnFxAllOn = document.getElementById('btn-fx-all-on');
const btnFxAllOff = document.getElementById('btn-fx-all-off');
const fxCheckboxes = Array.from(document.querySelectorAll('#fx-panel input[data-fx-layer]'));

const touchControlsEl = document.getElementById('touch-controls');

const startModalEl = document.getElementById('start-modal');
const readyGoalsEl = document.getElementById('ready-goals');
const readyBicyclesEl = document.getElementById('ready-bicycles');
const readyWinsEl = document.getElementById('ready-wins');
const readyCupsEl = document.getElementById('ready-cups');
const modeTabsEl = document.getElementById('mode-tabs');
const modeSubEl = document.getElementById('mode-sub');
const formatPills = Array.from(document.querySelectorAll('.format-pill[data-format]'));
const todPills = Array.from(document.querySelectorAll('.tod-pill[data-tod]'));
const btnStart = document.getElementById('btn-start');

const pauseModalEl = document.getElementById('pause-modal');
const pauseSubEl = document.getElementById('pause-sub');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseMenu = document.getElementById('btn-pause-menu');

const finishModalEl = document.getElementById('finish-modal');
const finishKickerEl = document.getElementById('finish-kicker');
const finishTitleEl = document.getElementById('finish-title');
const finishScoreEl = document.getElementById('finish-score');
const finishSubEl = document.getElementById('finish-sub');
const finishGoalsEl = document.getElementById('finish-goals');
const finishBicyclesEl = document.getElementById('finish-bicycles');
const finishGoldShotsEl = document.getElementById('finish-gold-shots');
const finishBestScoreEl = document.getElementById('finish-best-score');
const btnFinishNext = document.getElementById('btn-finish-next');
const btnFinishRestart = document.getElementById('btn-finish-restart');
const btnFinishMenu = document.getElementById('btn-finish-menu');

// ==================== Persistent State & Preferences ====================
const storage = new BicycleKicksStorage();
let saveData = storage.load();

let selectedMode = 'quick';
let selectedFormat = VALID_FORMATS.includes(saveData.selectedFormat) ? saveData.selectedFormat : '3v3';
let selectedTod = VALID_TODS.includes(saveData.selectedTime) ? saveData.selectedTime : 'afternoon';
let activeCam = VALID_CAMS.includes(saveData.selectedCam) ? saveData.selectedCam : 'side';
let phase = 'ready';
let elapsedTime = 0;
let currentFps = 60;
let contextLost = false;
let toastTimer = 0;
let radialBlurPulse = 0;
let footstepTimer = 0;
let cameraSnapped = false;
let fpsGovernor = null;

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

const audio = new BicycleKicksAudio(saveData.muted);

const defaultProfile = getQualityProfile();
let activeTier = QUALITY_CYCLE.includes(saveData.qualityTier)
  ? saveData.qualityTier
  : QUALITY_CYCLE.includes(defaultProfile.tier)
    ? defaultProfile.tier
    : 'high';

// ==================== WebGL2 10/10 Photorealism v2 Renderer & 3 Pre-Baked HDRIs ====================
const renderer = createCinemaRenderer(canvas, { exposure: 1.14 });
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xd8e6d8, 0.0022);

const camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.18, 420);

function buildThreeHdriEnvironments() {
  const afternoon = buildBiomeHdriEnvironment(renderer, scene, 'alpine-gold', {
    radius: 260,
    clouds: true,
    cloudCount: 54,
    cloudMinY: 16,
    cloudMaxY: 42,
    cloudSpread: 175,
    seed: 4401,
  });
  // Deep vivid Mediterranean summer cobalt-azure sky & billowing sunlit cumulus clouds!
  if (afternoon.skyDome && afternoon.skyDome.uniforms) {
    const u = afternoon.skyDome.uniforms;
    u.uZenithColor.value.setHex(0x0d47a1);
    u.uHorizonColor.value.setHex(0x64b2ea);
    u.uRayleigh.value.set(0.14, 0.40, 0.92);
    u.uMieColor.value.set(0.46, 0.40, 0.28);
    u.uMieCoeff.value = 0.22;
    u.uHazePower.value = 7.5;
    u.uSunDir.value.set(-0.42, 0.48, -0.77).normalize();
    afternoon.sunDir.set(-0.42, 0.48, -0.77).normalize();
  }
  if (afternoon.cloudLayer && afternoon.cloudLayer.uniforms) {
    afternoon.cloudLayer.uniforms.uTopColor.value.setHex(0xffffff);
    afternoon.cloudLayer.uniforms.uBaseColor.value.setHex(0x749cc8);
    afternoon.cloudLayer.uniforms.uOpacity.value = 0.85;
  }

  const sunset = buildBiomeHdriEnvironment(renderer, null, 'california-sunset', {
    radius: 260,
    clouds: true,
    cloudCount: 52,
    cloudMinY: 16,
    cloudMaxY: 42,
    cloudSpread: 175,
    seed: 4402,
  });
  // Rich golden-amber coastal sunset w/ deep twilight indigo zenith & glowing low sun visible in pro-sunset & side!
  if (sunset.skyDome && sunset.skyDome.uniforms) {
    const u = sunset.skyDome.uniforms;
    u.uZenithColor.value.setHex(0x161d58);
    u.uHorizonColor.value.setHex(0xf28c42);
    u.uRayleigh.value.set(0.24, 0.22, 0.62);
    u.uMieColor.value.set(0.85, 0.48, 0.18);
    u.uMieCoeff.value = 0.36;
    u.uHazePower.value = 6.2;
    u.uSunDisk.value = 2.6;
    u.uSunDir.value.set(0.76, 0.20, -0.62).normalize();
    sunset.sunDir.set(0.76, 0.20, -0.62).normalize();
  }
  if (sunset.cloudLayer && sunset.cloudLayer.uniforms) {
    sunset.cloudLayer.uniforms.uTopColor.value.setHex(0xffc472);
    sunset.cloudLayer.uniforms.uBaseColor.value.setHex(0x4a2a5c);
    sunset.cloudLayer.uniforms.uOpacity.value = 0.82;
  }
  scene.add(sunset.skyDome.mesh);
  if (sunset.cloudLayer) scene.add(sunset.cloudLayer.group);
  sunset.setSkyVisible(false);

  const night = buildBiomeHdriEnvironment(renderer, null, 'abyss-sanctum', {
    radius: 260,
    clouds: true,
    cloudCount: 42,
    cloudMinY: 16,
    cloudMaxY: 40,
    cloudSpread: 175,
    seed: 4403,
  });
  // Dreamy violet-indigo twilight sky + warm magenta-rose horizon clouds matching Frames 19-20!
  if (night.skyDome && night.skyDome.uniforms) {
    const u = night.skyDome.uniforms;
    u.uZenithColor.value.setHex(0x120f36);
    u.uHorizonColor.value.setHex(0x6b3266);
    u.uGroundColor.value.setHex(0x121d26);
    u.uMieColor.value.set(0.36, 0.22, 0.42);
    u.uMieCoeff.value = 0.18;
    u.uHazePower.value = 5.5;
    u.uStars.value = 0.90;
  }
  if (night.cloudLayer && night.cloudLayer.uniforms) {
    night.cloudLayer.uniforms.uTopColor.value.setHex(0xc9628a);
    night.cloudLayer.uniforms.uBaseColor.value.setHex(0x1e1844);
    night.cloudLayer.uniforms.uOpacity.value = 0.72;
  }
  scene.add(night.skyDome.mesh);
  if (night.cloudLayer) scene.add(night.cloudLayer.group);
  night.setSkyVisible(false);

  return { afternoon, sunset, night };
}

let envs = buildThreeHdriEnvironments();

const shadowRig = createShadowSunRig(scene, activeTier, {
  renderer,
  sunDir: envs.afternoon.sunDir,
  sunColor: 0xffe6ba,
  sunIntensity: 2.45,
  hemiSky: 0xc0e2ff,
  hemiGround: 0x3b5228,
  hemiIntensity: 0.64,
  ambientColor: 0x768c74,
  ambientIntensity: 0.12,
  frustumRadius: 34,
  lightDistance: 66,
  lookAhead: 0,
  minSunY: 0.44,
  near: 4,
  far: 170,
});

const world = createTownPitchWorld(scene);
const planarManager = createDirectionalPlanarManager(renderer, activeTier);
world.initPlanarReflections(planarManager);

const charFactory = createCharacterFactory(scene);
const ballRig = charFactory.createSoccerBallRig();
const menuTouchline = charFactory.createMenuTouchlineScene();

const tireVfx = createTireVfxPool(scene, activeTier);

const postPipeline = createRealismPostPipeline(renderer, scene, camera, {
  tier: activeTier,
  gradePreset: 'alpine-gold',
  threshold: 1.32,
  bloomStrength: 0.42,
  bloomEnabled: true,
  motionEnabled: true,
  colorGradingEnabled: true,
  sunShaftsEnabled: true,
  ssaoEnabled: true,
  fxaaEnabled: true,
  ssaoStrength: 0.64,
  ssaoRadius: 0.85,
  aerialStrength: 0.24,
  aerialColor: 0xc8deea,
  aerialStart: 54.0,
  aerialEnd: 260.0,
});

// ==================== Zero-GC Shockwave & Golden Goal Bokeh Pools ====================
const vfxGroup = new THREE.Group();
vfxGroup.name = 'soccer-action-vfx';
scene.add(vfxGroup);

const shockRingGeo = new THREE.RingGeometry(0.91, 1.0, 48);
shockRingGeo.rotateX(-Math.PI * 0.5);
const shockRings = [];
for (let i = 0; i < 6; i += 1) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffd84d,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(shockRingGeo, mat);
  mesh.visible = false;
  mesh.renderOrder = 8;
  vfxGroup.add(mesh);
  shockRings.push({ mesh, mat, active: false, age: 0, life: 0.48, maxR: 2.8 });
}

function spawnShockRing(x, y, z, colorHex, maxR = 2.6, life = 0.44) {
  if (!fxState.particles) return;
  for (let i = 0; i < shockRings.length; i += 1) {
    const slot = shockRings[i];
    if (!slot.active) {
      slot.active = true;
      slot.age = 0;
      slot.life = life;
      slot.maxR = maxR;
      slot.mat.color.setHex(colorHex);
      slot.mat.opacity = 0.56;
      slot.mesh.position.set(x, Math.max(0.08, y), z);
      slot.mesh.scale.setScalar(0.35);
      slot.mesh.visible = true;
      return;
    }
  }
}

// ==================== Player Rig Pool synced to soccer-physics ====================
let playerRigs = [];

function rebuildPlayerRigs(snapPlayers) {
  for (let i = 0; i < playerRigs.length; i += 1) {
    playerRigs[i].dispose();
  }
  playerRigs = [];
  for (let i = 0; i < snapPlayers.length; i += 1) {
    const rig = charFactory.createPlayerRig(snapPlayers[i]);
    rig.setVisualFlags({
      shadows: fxState.shadows,
      particles: fxState.particles,
      normals: fxState.normals,
      roughness: fxState.roughness,
    });
    playerRigs.push(rig);
  }
}

function emitTurfBurst(x, y, z, count, surface = 'dirt', speed = 4.0, intensity = 0.78) {
  if (!fxState.particles) return;
  for (let i = 0; i < count; i += 1) {
    const a = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.4;
    const spd = speed * (0.45 + Math.random() * 0.75);
    tireVfx.emitPlume(
      x + (Math.random() - 0.5) * 0.3,
      y + 0.08 + Math.random() * 0.25,
      z + (Math.random() - 0.5) * 0.3,
      Math.cos(a) * spd,
      1.4 + Math.random() * 3.0,
      Math.sin(a) * spd,
      surface,
      intensity
    );
  }
}

function showMatchToast(text, variant = '', duration = 1.9) {
  if (!matchToastEl) return;
  if (goalBannerEl && !goalBannerEl.hidden) return;
  matchToastEl.textContent = text;
  matchToastEl.className = `match-toast${variant ? ` is-${variant}` : ''}`;
  toastTimer = duration;
}

function clearMatchToast() {
  toastTimer = 0;
  if (!matchToastEl) return;
  matchToastEl.textContent = '';
  matchToastEl.className = 'match-toast is-hidden';
}

// ==================== Soccer Simulation Engine + Event Wiring ====================
const soccer = createSoccerEngine({
  onEvent(type, payload) {
    if (type === 'kickoff') {
      if (phase === 'playing') {
        audio.playWhistle('kickoff');
        if (payload.mode === 'cup') {
          showMatchToast(`SUNSET CUP · ROUND ${payload.cupRound} VS ${payload.opponent.toUpperCase()}`, 'cup', 2.6);
        } else if (payload.mode === 'training') {
          showMatchToast('TRAINING · WAIT FOR CROSS & PRESS SHOOT FOR BICYCLE KICK!', 'bicycle', 3.0);
        }
      }
      if (payload.tod && payload.tod !== selectedTod) {
        applyTimeOfDay(payload.tod, false);
      }
    } else if (type === 'kick') {
      if (phase === 'playing') audio.playKick(payload.power, false);
      emitTurfBurst(payload.x, payload.y, payload.z, 5, 'dirt', 3.2, 0.6);
    } else if (type === 'gold-shot') {
      if (phase === 'playing') audio.playKick(1.0, true);
      radialBlurPulse = Math.max(radialBlurPulse, 0.62);
      spawnShockRing(payload.x, payload.y, payload.z, 0xffd84d, 2.8, 0.48);
      emitTurfBurst(payload.x, payload.y, payload.z, 12, 'sparks', 5.8, 0.92);
      if (phase === 'playing') showMatchToast('GOLD STRIKE!!', 'gold', 1.5);
    } else if (type === 'bicycle-kick') {
      if (phase === 'playing') audio.playBicycleKick();
      radialBlurPulse = Math.max(radialBlurPulse, 1.0);
      spawnShockRing(payload.x, payload.y, payload.z, 0x38f2ff, 3.8, 0.62);
      spawnShockRing(payload.x, Math.max(0.15, payload.y - 0.5), payload.z, 0xffd84d, 2.8, 0.48);
      emitTurfBurst(payload.x, payload.y, payload.z, 18, 'stars', 6.8, 1.0);
      emitTurfBurst(payload.x, payload.y, payload.z, 10, 'sparks', 6.2, 0.95);
      if (phase === 'playing') showMatchToast('BICYCLE KICK!!', 'bicycle', 2.0);
    } else if (type === 'pass') {
      if (phase === 'playing') audio.playPass();
      emitTurfBurst(payload.x, 0.08, payload.z, 3, 'dirt', 2.2, 0.42);
    } else if (type === 'chip') {
      if (phase === 'playing') audio.playChip();
      emitTurfBurst(payload.x, 0.1, payload.z, 5, 'petals', 2.8, 0.55);
    } else if (type === 'dash') {
      if (phase === 'playing') audio.playDash();
      radialBlurPulse = Math.max(radialBlurPulse, 0.45);
      emitTurfBurst(payload.x, 0.06, payload.z, 6, 'dirt', 3.2, 0.55);
    } else if (type === 'shot-fake') {
      if (phase === 'playing') audio.playFake();
      radialBlurPulse = Math.max(radialBlurPulse, 0.52);
      spawnShockRing(payload.x, 0.12, payload.z, 0x38f2ff, 2.0, 0.36);
      emitTurfBurst(payload.x, 0.08, payload.z, 8, 'stars', 3.6, 0.72);
      if (phase === 'playing') showMatchToast('SHOT FAKE!', 'fake', 1.25);
    } else if (type === 'steal') {
      if (phase === 'playing') audio.playSteal();
      emitTurfBurst(payload.x, 0.08, payload.z, 7, 'dirt', 3.6, 0.65);
      if (phase === 'playing' && payload.team === 'home') {
        showMatchToast('STOLEN!', 'steal', 1.15);
      }
    } else if (type === 'post-hit') {
      if (phase === 'playing') audio.playPostHit();
      emitTurfBurst(payload.x, payload.y, payload.z, 10, 'sparks', 5.2, 0.9);
    } else if (type === 'net-hit') {
      world.triggerNetRipple(payload.side, payload.y, payload.z, payload.power);
      if (phase === 'playing') audio.playNetSwish();
    } else if (type === 'cross-cannon') {
      if (phase === 'playing') audio.playChip();
      emitTurfBurst(payload.x, payload.y, payload.z, 6, 'stars', 3.0, 0.65);
    } else if (type === 'golden-goal') {
      if (phase === 'playing') {
        audio.playWhistle('kickoff');
        showMatchToast('GOLDEN GOAL · NEXT SCORE WINS!', 'gold', 2.4);
      }
    } else if (type === 'goal') {
      if (phase === 'playing') {
        audio.playGoalFanfare(payload.isBicycle);
        // Immediately wipe #match-toast text & classes so ZERO text lingers behind #goal-banner!
        clearMatchToast();
        if (goalBannerEl && goalBannerTitleEl && goalBannerSubEl) {
          goalBannerTitleEl.textContent = payload.isBicycle
            ? 'BICYCLE KICK GOAL!!'
            : payload.isGold
              ? 'GOLD STRIKE GOAL!'
              : 'GOAL!';
          goalBannerSubEl.textContent = `${String(payload.scorerName || 'STRIKER').toUpperCase()} #${payload.scorerNumber} · ${payload.scoreHome} — ${payload.scoreAway}`;
          goalBannerEl.hidden = false;
        }
      }
      // Sunlit golden bokeh celebration motes!
      emitTurfBurst(payload.x, 1.2, payload.z, 22, 'stars', 5.2, 1.0);
      emitTurfBurst(payload.x, 1.0, payload.z, 14, 'petals', 4.4, 0.9);
    } else if (type === 'match-finish') {
      handleMatchFinish(payload);
    }
  },
});

// ==================== Time-of-Day Switching (ZERO renderer.compile!) ====================
function getActiveEnv() {
  return envs[selectedTod] || envs.afternoon;
}

function applyTimeOfDay(nextTod, persist = true) {
  const resolved = VALID_TODS.includes(nextTod) ? nextTod : 'afternoon';
  selectedTod = resolved;
  const isNight = resolved === 'night';
  const isSunset = resolved === 'sunset';
  const envNow = getActiveEnv();

  document.body.classList.toggle('tod-sunset', isSunset);
  document.body.classList.toggle('tod-night', isNight);

  envs.afternoon.setSkyVisible(resolved === 'afternoon' && fxState.hdri);
  envs.sunset.setSkyVisible(resolved === 'sunset' && fxState.hdri);
  envs.night.setSkyVisible(resolved === 'night' && fxState.hdri);

  scene.environment = envNow.envMap;
  scene.environmentIntensity = fxState.hdri ? (isNight ? 0.92 : isSunset ? 1.18 : 1.16) : 0;

  if (scene.fog) {
    scene.fog.color.setHex(isNight ? 0x1e193c : isSunset ? 0xdf9264 : 0xaad4f0);
    scene.fog.density = fxState.hdri ? (isNight ? 0.0032 : isSunset ? 0.0018 : 0.00135) : 0;
  }

  shadowRig.setSunDir(envNow.sunDir);
  if (isNight) {
    shadowRig.setColors({
      sun: 0xc8deff,
      sunIntensity: 1.88,
      hemiSky: 0x544a8e,
      hemiGround: 0x1b302a,
      hemiIntensity: 0.7,
      ambient: 0x2a2b4c,
      ambientIntensity: 0.13,
    });
    postPipeline.setGradePreset('abyss-sanctum');
  } else if (isSunset) {
    shadowRig.setColors({
      sun: 0xffb36b,
      sunIntensity: 2.32,
      hemiSky: 0xf4a88e,
      hemiGround: 0x3f3224,
      hemiIntensity: 0.6,
      ambient: 0x7a5c52,
      ambientIntensity: 0.12,
    });
    postPipeline.setGradePreset('california-sunset');
  } else {
    shadowRig.setColors({
      sun: 0xffe8be,
      sunIntensity: 2.48,
      hemiSky: 0xbce2ff,
      hemiGround: 0x3c542a,
      hemiIntensity: 0.64,
      ambient: 0x708872,
      ambientIntensity: 0.12,
    });
    postPipeline.setGradePreset('alpine-gold');
  }

  world.setTimeOfDay(resolved);
  soccer.setTimeOfDay(resolved);
  audio.setAmbience(phase === 'ready' ? 'menu' : resolved);

  if (btnTime) btnTime.textContent = TOD_LABELS[resolved] || '☀ DAY';
  for (let i = 0; i < todPills.length; i += 1) {
    const active = todPills[i].dataset.tod === resolved;
    todPills[i].classList.toggle('is-active', active);
    todPills[i].setAttribute('aria-pressed', String(active));
  }
  if (persist) {
    saveData = storage.savePrefs({ selectedTime: resolved });
  }
  return resolved;
}

// ==================== 8 FX Layers Toggle System ====================
function syncFxUi() {
  let count = 0;
  for (let i = 0; i < FX_LAYER_IDS.length; i += 1) {
    if (fxState[FX_LAYER_IDS[i]]) count += 1;
  }
  if (fxCountEl) fxCountEl.textContent = `${count}/${FX_LAYER_IDS.length}`;
  for (let i = 0; i < fxCheckboxes.length; i += 1) {
    const id = fxCheckboxes[i].dataset.fxLayer;
    if (id in fxState) fxCheckboxes[i].checked = Boolean(fxState[id]);
  }
}

function applyAllFx() {
  const isNight = selectedTod === 'night';
  const isSunset = selectedTod === 'sunset';
  const envNow = getActiveEnv();

  envs.afternoon.setSkyVisible(selectedTod === 'afternoon' && fxState.hdri);
  envs.sunset.setSkyVisible(selectedTod === 'sunset' && fxState.hdri);
  envs.night.setSkyVisible(selectedTod === 'night' && fxState.hdri);
  scene.environment = envNow.envMap;
  scene.environmentIntensity = fxState.hdri ? (isNight ? 0.92 : isSunset ? 1.18 : 1.16) : 0;
  if (scene.fog) {
    scene.fog.density = fxState.hdri ? (isNight ? 0.0032 : isSunset ? 0.0018 : 0.00135) : 0;
  }

  shadowRig.setEnabled(fxState.shadows);
  world.setVisualFlags({
    noise: fxState.noise,
    normals: fxState.normals,
    roughness: fxState.roughness,
    shadows: fxState.shadows,
    volumetric: fxState.hdri || fxState.postfx,
  });

  ballRig.setVisualFlags({
    shadows: fxState.shadows,
    normals: fxState.normals,
    roughness: fxState.roughness,
    particles: fxState.particles,
  });
  menuTouchline.setShadowsVisible(fxState.shadows);

  for (let i = 0; i < playerRigs.length; i += 1) {
    playerRigs[i].setVisualFlags({
      shadows: fxState.shadows,
      normals: fxState.normals,
      roughness: fxState.roughness,
      particles: fxState.particles,
    });
  }

  planarManager.setEnabled(fxState.planar);
  tireVfx.setEnabled(fxState.particles);
  vfxGroup.visible = fxState.particles;

  postPipeline.setSsaoEnabled(fxState.postfx);
  postPipeline.setFxaaEnabled(fxState.postfx);
  postPipeline.setBloomEnabled(fxState.postfx);
  postPipeline.setColorGradingEnabled(fxState.postfx);
  postPipeline.setMotionEnabled(fxState.postfx);
  postPipeline.setSunShaftsEnabled(fxState.postfx && fxState.hdri);
  postPipeline.setAerialPerspective({
    strength: fxState.hdri && fxState.postfx ? (isNight ? 0.34 : isSunset ? 0.28 : 0.22) : 0.0,
    color: isNight ? 0x1c183c : isSunset ? 0xdf9a70 : 0xc6deec,
    start: isNight ? 36.0 : 54.0,
    end: isNight ? 180.0 : 250.0,
  });

  syncFxUi();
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

// ==================== UI Synchronization & Match Lifecycle ====================
function syncAudioUi() {
  const m = audio.isMuted();
  if (btnAudio) btnAudio.setAttribute('aria-pressed', String(m));
  if (iconSndOn) iconSndOn.hidden = m;
  if (iconSndOff) iconSndOff.hidden = !m;
}

function syncQualityUi() {
  if (btnQuality) btnQuality.textContent = String(activeTier || 'high').toUpperCase();
}

function syncCamUi() {
  if (btnCam) btnCam.textContent = activeCam.toUpperCase();
}

function syncFormatUi() {
  if (btnFormat) btnFormat.textContent = selectedFormat;
  for (let i = 0; i < formatPills.length; i += 1) {
    const active = formatPills[i].dataset.format === selectedFormat;
    formatPills[i].classList.toggle('is-active', active);
    formatPills[i].setAttribute('aria-pressed', String(active));
  }
}

function syncMenuUi() {
  if (readyGoalsEl) readyGoalsEl.textContent = String(saveData.goalsScored || 0);
  if (readyBicyclesEl) readyBicyclesEl.textContent = String(saveData.bicycleGoals || 0);
  if (readyWinsEl) readyWinsEl.textContent = String(saveData.matchesWon || 0);
  if (readyCupsEl) readyCupsEl.textContent = String(saveData.cupsWon || 0);

  if (modeTabsEl) {
    modeTabsEl.querySelectorAll('.mode-btn[data-mode]').forEach((el) => {
      const active = el.dataset.mode === selectedMode;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-selected', String(active));
    });
  }
  if (modeSubEl && MODE_META[selectedMode]) {
    modeSubEl.textContent = MODE_META[selectedMode].sub;
  }
  syncFormatUi();
  syncCamUi();
  syncQualityUi();
  syncAudioUi();
}

function setModalPhase(nextPhase) {
  phase = nextPhase;
  document.body.classList.toggle('modal-open', phase !== 'playing');
  if (startModalEl) startModalEl.hidden = phase !== 'ready';
  if (pauseModalEl) pauseModalEl.hidden = phase !== 'paused';
  if (finishModalEl) finishModalEl.hidden = phase !== 'finish';
  if (btnRestart) btnRestart.hidden = phase === 'ready';
  if (btnPause) btnPause.hidden = phase !== 'playing';
  if (goalBannerEl && phase !== 'playing') goalBannerEl.hidden = true;
  if (shotMeterEl && phase !== 'playing') shotMeterEl.hidden = true;
  if (passCalloutEl && phase !== 'playing') passCalloutEl.hidden = true;

  menuTouchline.setVisible(phase === 'ready');
  audio.setPaused(phase === 'paused');
}

function setCamera(camMode, persist = true) {
  const resolved = VALID_CAMS.includes(camMode) ? camMode : 'side';
  activeCam = resolved;
  syncCamUi();
  if (persist) saveData = storage.savePrefs({ selectedCam: resolved });
  cameraSnapped = false;
  return resolved;
}

function setFormat(nextFormat, persist = true) {
  const resolved = VALID_FORMATS.includes(nextFormat) ? nextFormat : '3v3';
  selectedFormat = resolved;
  syncFormatUi();
  if (persist) saveData = storage.savePrefs({ selectedFormat: resolved });
  soccer.setFormat(resolved);
  const snap = soccer.getSnapshot();
  rebuildPlayerRigs(snap.players);
  updateHud(snap, 0);
  return resolved;
}

function setQuality(tier) {
  const norm = typeof tier === 'string' ? tier.toLowerCase() : 'high';
  const resolved = QUALITY_CYCLE.includes(norm) ? norm : 'high';
  activeTier = resolved;
  shadowRig.setQuality(activeTier);
  planarManager.setQuality(activeTier);
  tireVfx.setQuality(activeTier);
  postPipeline.setQuality(activeTier);
  if (window.GamesParkGraphics && typeof window.GamesParkGraphics.setMode === 'function') {
    try {
      window.GamesParkGraphics.setMode(activeTier);
    } catch {}
  }
  saveData = storage.savePrefs({ qualityTier: activeTier });
  syncQualityUi();
  resizeRenderer();
  applyAllFx();
  return activeTier;
}

function startMatch(modeArg, formatArg, todArg, cupRoundArg) {
  audio.unlock();
  if (modeArg && VALID_MODES.includes(modeArg)) selectedMode = modeArg;
  if (formatArg && VALID_FORMATS.includes(formatArg)) selectedFormat = formatArg;
  if (todArg && VALID_TODS.includes(todArg)) selectedTod = todArg;

  saveData = storage.savePrefs({
    selectedFormat,
    selectedTime: selectedTod,
    selectedCam: activeCam,
  });
  syncMenuUi();
  clearInputs();
  setModalPhase('playing');

  const snap = soccer.startMatch({
    mode: selectedMode,
    format: selectedFormat,
    tod: selectedTod,
    cupRound: cupRoundArg !== undefined ? cupRoundArg : 1,
    showcase: false,
  });

  // Always apply full ToD HDRI, lighting, fog, floodlights, and HUD label on startMatch!
  applyTimeOfDay(snap.tod, false);
  rebuildPlayerRigs(snap.players);
  applyAllFx();
  cameraSnapped = false;
  updateSceneMeshes(snap, 0.016);
  updateCamera(0.016, snap);
  updateHud(snap, 0);
  return getQaState();
}

function pauseGame() {
  if (phase !== 'playing') return;
  clearInputs();
  setModalPhase('paused');
  if (pauseSubEl) {
    pauseSubEl.textContent =
      selectedMode === 'cup'
        ? `Sunset Cup Round ${soccer.getSnapshot().cupRound} stands paused by MHS Café. Resume or switch cameras anytime.`
        : 'Catch your breath by the Mediterranean plaza, adjust your camera, or dive right back into the action.';
  }
}

function resumeGame() {
  if (phase !== 'paused') return;
  audio.unlock();
  setModalPhase('playing');
}

function returnToMenu() {
  clearInputs();
  setModalPhase('ready');
  const snap = soccer.startMatch({
    mode: selectedMode,
    format: selectedFormat,
    tod: selectedTod,
    showcase: true,
  });
  rebuildPlayerRigs(snap.players);
  audio.setAmbience('menu');
  applyAllFx();
  cameraSnapped = false;
  updateSceneMeshes(snap, 0.016);
  updateCamera(0.016, snap);
  syncMenuUi();
  return getQaState();
}

function handleMatchFinish(result) {
  clearInputs();
  audio.playWhistle('fulltime');
  if (result.cupWon) audio.playCupFanfare();

  saveData = storage.recordMatch({
    score: result.matchScore,
    goalsScored: result.goalsScored,
    bicycleGoals: result.bicycleGoals,
    goldShots: result.goldShots,
    won: result.winner === 'home',
    cupWon: result.cupWon,
    selectedFormat: result.format,
    selectedTime: result.tod,
    selectedCam: activeCam,
    qualityTier: activeTier,
  });
  syncMenuUi();
  setModalPhase('finish');

  if (finishKickerEl) {
    finishKickerEl.textContent = result.cupWon
      ? 'SUNSET CUP CHAMPION'
      : result.mode === 'cup'
        ? `SUNSET CUP · ROUND ${result.cupRound} FULL TIME`
        : 'FULL TIME';
  }
  if (finishTitleEl) {
    finishTitleEl.textContent = result.cupWon
      ? 'TROPHY LIFTED AT MHS PARK!'
      : result.winner === 'home'
        ? 'SUNSET VICTORY!'
        : result.mode === 'local2p'
          ? 'PLAYER 2 WINS!'
          : 'TOUGH MATCH!';
  }
  if (finishScoreEl) finishScoreEl.textContent = `${result.scoreHome} — ${result.scoreAway}`;
  if (finishSubEl) {
    finishSubEl.textContent = result.hasNextCupRound
      ? `You defeated ${result.opponent}! Advance to Round ${result.cupRound + 1}: ${CUP_ROUNDS[result.cupRound].opponent}.`
      : result.cupWon
        ? 'You conquered every round under sun, sunset, and night floodlights!'
        : result.winner === 'home'
          ? 'Brilliant football across the sunlit Mediterranean park pitch!'
          : 'Regroup by the touchline and strike back with Gold Shots and Bicycle Kicks.';
  }
  if (finishGoalsEl) finishGoalsEl.textContent = String(result.goalsScored);
  if (finishBicyclesEl) finishBicyclesEl.textContent = String(result.bicycleGoals);
  if (finishGoldShotsEl) finishGoldShotsEl.textContent = String(result.goldShots);
  if (finishBestScoreEl) finishBestScoreEl.textContent = String(saveData.bestScore || result.matchScore);
  if (btnFinishNext) btnFinishNext.hidden = !result.hasNextCupRound;
}

// ==================== Input System (P1, Local 2P, Circle D-Pad v2 & MOBA Arc) ====================
const p1Keys = { up: false, down: false, left: false, right: false, shootHold: false };
const p2Keys = { up: false, down: false, left: false, right: false, shootHold: false };
const touchDirs = { up: false, down: false, left: false, right: false, shootHold: false };

const p1Pending = { shootPress: false, shootRelease: false, pass: false, through: false, dash: false, chip: false };
const p2Pending = { shootPress: false, shootRelease: false, pass: false, through: false, dash: false, chip: false };

function clearInputs() {
  p1Keys.up = p1Keys.down = p1Keys.left = p1Keys.right = p1Keys.shootHold = false;
  p2Keys.up = p2Keys.down = p2Keys.left = p2Keys.right = p2Keys.shootHold = false;
  touchDirs.up = touchDirs.down = touchDirs.left = touchDirs.right = touchDirs.shootHold = false;
  p1Pending.shootPress = p1Pending.shootRelease = p1Pending.pass = p1Pending.through = p1Pending.dash = p1Pending.chip = false;
  p2Pending.shootPress = p2Pending.shootRelease = p2Pending.pass = p2Pending.through = p2Pending.dash = p2Pending.chip = false;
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

function mapScreenMoveToWorld(sx, sy) {
  if (activeCam === 'pro') {
    // Behind Home player looking +X: Up(sy<0) -> +X, Right(sx>0) -> +Z
    return { mx: -sy, mz: sx };
  }
  return { mx: sx, mz: sy };
}

function consumeInputs() {
  const is2p = selectedMode === 'local2p';
  const dpad = readDpadSnapshot();

  let sx1 = (p1Keys.right ? 1 : 0) - (p1Keys.left ? 1 : 0);
  let sy1 = (p1Keys.down ? 1 : 0) - (p1Keys.up ? 1 : 0);
  if (!is2p && sx1 === 0 && sy1 === 0) {
    sx1 = (p2Keys.right ? 1 : 0) - (p2Keys.left ? 1 : 0);
    sy1 = (p2Keys.down ? 1 : 0) - (p2Keys.up ? 1 : 0);
  }
  if (dpad && dpad.active) {
    sx1 = clamp(dpad.x, -1, 1);
    sy1 = clamp(dpad.y, -1, 1);
  } else if (sx1 === 0 && sy1 === 0) {
    sx1 = (touchDirs.right ? 1 : 0) - (touchDirs.left ? 1 : 0);
    sy1 = (touchDirs.down ? 1 : 0) - (touchDirs.up ? 1 : 0);
  }

  const m1 = mapScreenMoveToWorld(sx1, sy1);
  const in1 = {
    moveX: m1.mx,
    moveZ: m1.mz,
    shootHold: p1Keys.shootHold || touchDirs.shootHold,
    shootPress: p1Pending.shootPress,
    shootRelease: p1Pending.shootRelease,
    pass: p1Pending.pass,
    through: p1Pending.through,
    dash: p1Pending.dash,
    chip: p1Pending.chip,
  };
  p1Pending.shootPress = p1Pending.shootRelease = p1Pending.pass = p1Pending.through = p1Pending.dash = p1Pending.chip = false;

  let in2 = null;
  if (is2p) {
    const sx2 = (p2Keys.right ? 1 : 0) - (p2Keys.left ? 1 : 0);
    const sy2 = (p2Keys.down ? 1 : 0) - (p2Keys.up ? 1 : 0);
    const m2 = mapScreenMoveToWorld(sx2, sy2);
    in2 = {
      moveX: m2.mx,
      moveZ: m2.mz,
      shootHold: p2Keys.shootHold,
      shootPress: p2Pending.shootPress,
      shootRelease: p2Pending.shootRelease,
      pass: p2Pending.pass,
      through: p2Pending.through,
      dash: p2Pending.dash,
      chip: p2Pending.chip,
    };
    p2Pending.shootPress = p2Pending.shootRelease = p2Pending.pass = p2Pending.through = p2Pending.dash = p2Pending.chip = false;
  }

  return { in1, in2 };
}

function bindTouchDir(id, dirKey) {
  const btn = document.getElementById(id);
  if (!btn) return;
  const down = (e) => {
    if (e && e.cancelable) e.preventDefault();
    audio.unlock();
    touchDirs[dirKey] = true;
    btn.classList.add('is-pressed');
  };
  const up = (e) => {
    if (e && e.cancelable) e.preventDefault();
    touchDirs[dirKey] = false;
    btn.classList.remove('is-pressed');
  };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('lostpointercapture', up);
}

bindTouchDir('btn-mob-up', 'up');
bindTouchDir('btn-mob-down', 'down');
bindTouchDir('btn-mob-left', 'left');
bindTouchDir('btn-mob-right', 'right');

const mobShootBtn = document.getElementById('btn-mob-shoot');
if (mobShootBtn) {
  mobShootBtn.addEventListener('pointerdown', (e) => {
    if (e && e.cancelable) e.preventDefault();
    audio.unlock();
    mobShootBtn.classList.add('is-pressed');
    if (phase === 'playing') {
      touchDirs.shootHold = true;
      p1Pending.shootPress = true;
    }
  });
  const rel = (e) => {
    if (e && e.cancelable) e.preventDefault();
    mobShootBtn.classList.remove('is-pressed');
    if (touchDirs.shootHold) {
      touchDirs.shootHold = false;
      p1Pending.shootRelease = true;
    }
  };
  mobShootBtn.addEventListener('pointerup', rel);
  mobShootBtn.addEventListener('pointercancel', rel);
  mobShootBtn.addEventListener('lostpointercapture', rel);
}

function bindTouchPulse(id, fn) {
  const btn = document.getElementById(id);
  if (!btn) return;
  btn.addEventListener('pointerdown', (e) => {
    if (e && e.cancelable) e.preventDefault();
    audio.unlock();
    btn.classList.add('is-pressed');
    if (phase === 'playing') fn();
  });
  const rel = (e) => {
    if (e && e.cancelable) e.preventDefault();
    btn.classList.remove('is-pressed');
  };
  btn.addEventListener('pointerup', rel);
  btn.addEventListener('pointercancel', rel);
  btn.addEventListener('lostpointercapture', rel);
}

bindTouchPulse('btn-mob-pass', () => {
  p1Pending.pass = true;
});
bindTouchPulse('btn-mob-dash', () => {
  p1Pending.dash = true;
});
bindTouchPulse('btn-mob-chip', () => {
  p1Pending.chip = true;
});

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (
    phase === 'playing' &&
    (code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight')
  ) {
    e.preventDefault();
  }

  // Movement P1 (WASD) & P2 (Arrows; also moves P1 in 1P modes)
  if (code === 'KeyW') p1Keys.up = true;
  else if (code === 'KeyS') p1Keys.down = true;
  else if (code === 'KeyA') p1Keys.left = true;
  else if (code === 'KeyD') p1Keys.right = true;
  else if (code === 'ArrowUp') p2Keys.up = true;
  else if (code === 'ArrowDown') p2Keys.down = true;
  else if (code === 'ArrowLeft') p2Keys.left = true;
  else if (code === 'ArrowRight') p2Keys.right = true;

  if (e.repeat) return;

  if (phase === 'ready' && code === 'Enter') {
    startMatch();
    return;
  }

  if (code === 'KeyM') {
    const nextMuted = audio.toggleMute();
    saveData = storage.savePrefs({ muted: nextMuted });
    syncAudioUi();
    return;
  }
  if (code === 'KeyC') {
    const idx = CAM_CYCLE.indexOf(activeCam);
    setCamera(CAM_CYCLE[(idx + 1) % CAM_CYCLE.length]);
    return;
  }
  if (code === 'KeyT') {
    const idx = TOD_CYCLE.indexOf(selectedTod);
    applyTimeOfDay(TOD_CYCLE[(idx + 1) % TOD_CYCLE.length], true);
    return;
  }
  if (code === 'KeyP' || code === 'Escape') {
    if (phase === 'playing') pauseGame();
    else if (phase === 'paused') resumeGame();
    return;
  }
  if (code === 'KeyR' && phase !== 'ready') {
    startMatch();
    return;
  }

  if (phase !== 'playing') return;
  audio.unlock();

  // P1 Actions
  if (code === 'KeyK' || code === 'Space' || code === 'KeyH') {
    p1Keys.shootHold = true;
    p1Pending.shootPress = true;
  } else if (code === 'KeyJ' || code === 'KeyF') {
    p1Pending.pass = true;
  } else if (code === 'KeyU' || code === 'KeyG') {
    p1Pending.through = true;
  } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyL') {
    p1Pending.dash = true;
  } else if (code === 'KeyE' || code === 'KeyI') {
    p1Pending.chip = true;
  }

  // P2 Actions (Local 2P)
  if (selectedMode === 'local2p') {
    if (code === 'Numpad1' || code === 'Enter') {
      p2Keys.shootHold = true;
      p2Pending.shootPress = true;
    } else if (code === 'Numpad2' || code === 'Slash') {
      p2Pending.pass = true;
    } else if (code === 'Numpad3' || code === 'Period') {
      p2Pending.dash = true;
    } else if (code === 'Numpad0' || code === 'Comma') {
      p2Pending.chip = true;
    }
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'KeyW') p1Keys.up = false;
  else if (code === 'KeyS') p1Keys.down = false;
  else if (code === 'KeyA') p1Keys.left = false;
  else if (code === 'KeyD') p1Keys.right = false;
  else if (code === 'ArrowUp') p2Keys.up = false;
  else if (code === 'ArrowDown') p2Keys.down = false;
  else if (code === 'ArrowLeft') p2Keys.left = false;
  else if (code === 'ArrowRight') p2Keys.right = false;
  else if (code === 'KeyK' || code === 'Space' || code === 'KeyH') {
    if (p1Keys.shootHold) {
      p1Keys.shootHold = false;
      p1Pending.shootRelease = true;
    }
  } else if (code === 'Numpad1' || code === 'Enter') {
    if (p2Keys.shootHold) {
      p2Keys.shootHold = false;
      p2Pending.shootRelease = true;
    }
  }
});

// ==================== HUD & Modal Event Listeners ====================
if (btnHub) {
  btnHub.addEventListener('click', (e) => {
    if (window.parent && window.parent !== window && typeof window.parent.postMessage === 'function') {
      e.preventDefault();
      window.parent.postMessage({ type: 'GAMESPARK_EXIT_TO_HUB', gameId: 'bicycle-kicks' }, '*');
    }
  });
}

if (modeTabsEl) {
  modeTabsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.mode-btn[data-mode]');
    if (!btn) return;
    audio.unlock();
    const nextMode = btn.dataset.mode;
    if (VALID_MODES.includes(nextMode)) {
      selectedMode = nextMode;
      syncMenuUi();
    }
  });
}

for (let i = 0; i < formatPills.length; i += 1) {
  formatPills[i].addEventListener('click', () => {
    audio.unlock();
    setFormat(formatPills[i].dataset.format);
  });
}

for (let i = 0; i < todPills.length; i += 1) {
  todPills[i].addEventListener('click', () => {
    audio.unlock();
    applyTimeOfDay(todPills[i].dataset.tod, true);
  });
}

if (btnFormat) {
  btnFormat.addEventListener('click', () => {
    audio.unlock();
    setFormat(selectedFormat === '3v3' ? '4v4' : '3v3');
  });
}
if (btnCam) {
  btnCam.addEventListener('click', () => {
    audio.unlock();
    const idx = CAM_CYCLE.indexOf(activeCam);
    setCamera(CAM_CYCLE[(idx + 1) % CAM_CYCLE.length]);
  });
}
if (btnTime) {
  btnTime.addEventListener('click', () => {
    audio.unlock();
    const idx = TOD_CYCLE.indexOf(selectedTod);
    applyTimeOfDay(TOD_CYCLE[(idx + 1) % TOD_CYCLE.length], true);
  });
}
if (btnQuality) {
  btnQuality.addEventListener('click', () => {
    audio.unlock();
    const idx = QUALITY_CYCLE.indexOf(activeTier);
    setQuality(QUALITY_CYCLE[(idx + 1) % QUALITY_CYCLE.length]);
  });
}
if (btnAudio) {
  btnAudio.addEventListener('click', () => {
    audio.unlock();
    const nextMuted = audio.toggleMute();
    saveData = storage.savePrefs({ muted: nextMuted });
    syncAudioUi();
  });
}

if (btnStart) btnStart.addEventListener('click', () => startMatch());
if (btnPause) btnPause.addEventListener('click', () => pauseGame());
if (btnResume) btnResume.addEventListener('click', () => resumeGame());
if (btnRestart) btnRestart.addEventListener('click', () => startMatch());
if (btnPauseRestart) btnPauseRestart.addEventListener('click', () => startMatch());
if (btnPauseMenu) btnPauseMenu.addEventListener('click', () => returnToMenu());
if (btnFinishRestart) btnFinishRestart.addEventListener('click', () => startMatch());
if (btnFinishMenu) btnFinishMenu.addEventListener('click', () => returnToMenu());
if (btnFinishNext) {
  btnFinishNext.addEventListener('click', () => {
    const nextRound = Math.min(CUP_ROUNDS.length, soccer.getSnapshot().cupRound + 1);
    startMatch('cup', selectedFormat, CUP_ROUNDS[nextRound - 1].tod, nextRound);
  });
}

if (fxToggleBtn && fxPanelEl) {
  fxToggleBtn.addEventListener('click', () => {
    const willOpen = fxPanelEl.hidden;
    fxPanelEl.hidden = !willOpen;
    fxToggleBtn.setAttribute('aria-expanded', String(willOpen));
  });
}
if (btnFxAllOn) btnFxAllOn.addEventListener('click', () => setFxAll(true));
if (btnFxAllOff) btnFxAllOff.addEventListener('click', () => setFxAll(false));
for (let i = 0; i < fxCheckboxes.length; i += 1) {
  fxCheckboxes[i].addEventListener('change', () => {
    const id = fxCheckboxes[i].dataset.fxLayer;
    if (id in fxState) setFxLayer(id, fxCheckboxes[i].checked);
  });
}

function syncTouchVisibility() {
  const isTouch = detectTouchDevice();
  if (touchControlsEl) touchControlsEl.classList.toggle('is-visible', isTouch);
  document.body.classList.toggle('touch-ui-active', isTouch);
}

window.addEventListener('blur', clearInputs);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInputs();
    if (phase === 'playing') pauseGame();
    else audio.setPaused(true);
  } else if (phase !== 'paused') {
    audio.setPaused(false);
  }
});

// ==================== 5 Camera Modes + Projected PASS! Callout ====================
const camTargetPos = new THREE.Vector3();
const camTargetLook = new THREE.Vector3();
const camCurrentLook = new THREE.Vector3();
const shadowTargetVec = new THREE.Vector3();
const _projVec = new THREE.Vector3();

function updateCamera(dt, snap) {
  const b = snap.ball;
  const hero = snap.players[snap.activeHomeId] || snap.players[0];
  const shake = snap.shakeIntensity || 0;
  const shakeX = shake > 0.01 ? Math.sin(elapsedTime * 68) * 0.24 * shake : 0;
  const shakeY = shake > 0.01 ? Math.cos(elapsedTime * 82) * 0.18 * shake : 0;

  if (phase === 'ready') {
    // Charming Touchline Menu Camera framing ALL 3 kids + full gleaming clearcoat orange bike ABOVE #start-modal with cobalt sky & clouds!
    const sway = Math.sin(elapsedTime * 0.3) * 0.28;
    camTargetPos.set(-0.95 + sway, 1.56, 24.0);
    camTargetLook.set(0.15, 0.12, 0.0);
    camera.fov = 44;
  } else if (snap.celebrationTimer > 0) {
    // Goal Celebration Close-Up Zoom Cam framing front-facing joyful arms-raised scorer (Frames 7 & 18)!
    const scorer = snap.players[snap.celebrationScorerId] || hero;
    const sx = scorer ? scorer.x : b.x;
    const sz = scorer ? scorer.z : b.z;
    const orbit = Math.sin(elapsedTime * 0.9) * 0.38;
    camTargetPos.set(sx + 0.45 + orbit, 1.48, sz + 3.85);
    camTargetLook.set(sx, 1.12, sz);
    camera.fov = 40;
  } else if (activeCam === 'pro' && hero) {
    // End-to-End Behind-Player Cam
    camTargetPos.set(
      clamp(hero.x - 10.6, -29, 16) + shakeX,
      5.35 + shakeY,
      clamp(hero.z * 0.72, -11, 11)
    );
    camTargetLook.set(
      clamp(hero.x + 11.5, -14, 25),
      1.15,
      clamp(b.z * 0.45, -7, 7)
    );
    camera.fov = 50;
  } else if (activeCam === 'action') {
    // Closer dynamic tracking action cam
    const focusX = clamp(b.x * 0.68 + (hero ? hero.x * 0.32 : 0), -17, 17);
    const focusZ = clamp(b.z * 0.52, -7.5, 7.5);
    camTargetPos.set(focusX * 0.94 + shakeX, 6.7 + shakeY, focusZ + 16.4);
    camTargetLook.set(focusX, 0.95, focusZ - 4.4);
    camera.fov = 44 + (snap.slowMoActive ? -3.5 : 0);
  } else {
    // 'side': Wide sunlit Mediterranean village broadcast cam (Frames 2-5, 9-13)
    const focusX = clamp(b.x * 0.58, -14.5, 14.5);
    const focusZ = clamp(b.z * 0.32, -4.5, 4.5);
    camTargetPos.set(focusX * 0.92 + shakeX, 9.15 + shakeY, focusZ + 22.4);
    camTargetLook.set(focusX, 1.25, focusZ - 5.2);
    camera.fov = 42 + (snap.slowMoActive ? -3.0 : 0);
  }

  if (!cameraSnapped) {
    camera.position.copy(camTargetPos);
    camCurrentLook.copy(camTargetLook);
    cameraSnapped = true;
  } else {
    const posA = 1 - Math.exp(-6.8 * dt);
    const lookA = 1 - Math.exp(-9.2 * dt);
    camera.position.lerp(camTargetPos, posA);
    camCurrentLook.lerp(camTargetLook, lookA);
  }
  camera.lookAt(camCurrentLook);
  camera.updateProjectionMatrix();

  shadowTargetVec.set(clamp(b.x * 0.45, -10, 10), 0, 0);
  shadowRig.updateTarget(shadowTargetVec, null, 34);
}

function updateHud(snap, dt) {
  if (hudScoreHomeEl) hudScoreHomeEl.textContent = String(snap.scoreHome);
  if (hudScoreAwayEl) hudScoreAwayEl.textContent = String(snap.scoreAway);

  const meta = MODE_META[snap.mode] || MODE_META.quick;
  if (hudClockEl) {
    hudClockEl.textContent = formatClock(snap.clockSec, meta.timed, snap.suddenDeath);
  }
  if (hudModeEl) {
    hudModeEl.textContent =
      snap.mode === 'cup'
        ? `CUP R${snap.cupRound} · ${snap.format}`
        : `${meta.label} · ${snap.format}`;
  }

  // Timed Shot Gauge (#shot-meter)
  if (shotMeterEl && shotMeterFillEl) {
    const showMeter = phase === 'playing' && (snap.shotCharging || snap.bicycleReady);
    shotMeterEl.hidden = !showMeter;
    if (showMeter) {
      const pct = snap.bicycleReady && !snap.shotCharging ? 76 : clamp(snap.shotCharge * 100, 0, 100);
      const inGold =
        (snap.shotCharge >= snap.goldWindow[0] && snap.shotCharge <= snap.goldWindow[1]) ||
        snap.bicycleReady;
      shotMeterEl.classList.toggle('is-gold', inGold);
      shotMeterEl.setAttribute('aria-valuenow', String(Math.round(pct)));
      shotMeterFillEl.style.width = `${pct.toFixed(1)}%`;
      if (shotMeterLabelEl) {
        shotMeterLabelEl.textContent = snap.bicycleReady
          ? 'PRESS SHOOT · 360° BICYCLE KICK!'
          : inGold
            ? 'GOLD ZONE · RELEASE NOW!'
            : 'RELEASE ON GOLD · DASH TO FAKE';
      }
    }
  }

  // Goal Banner auto-hide after celebration
  if (goalBannerEl && snap.celebrationTimer <= 0 && !goalBannerEl.hidden) {
    goalBannerEl.hidden = true;
  }

  // Floating Projected PASS! Callout
  if (passCalloutEl) {
    if (phase === 'playing' && snap.passCallout) {
      _projVec.set(snap.passCallout.x, snap.passCallout.y, snap.passCallout.z);
      _projVec.project(camera);
      if (_projVec.z >= -1 && _projVec.z <= 1) {
        const stageW = worldEl.clientWidth || window.innerWidth;
        const stageH = worldEl.clientHeight || window.innerHeight;
        const sx = (_projVec.x * 0.5 + 0.5) * stageW;
        const sy = (-_projVec.y * 0.5 + 0.5) * stageH;
        const inside = sx > 44 && sx < stageW - 44 && sy > 58 && sy < stageH - 54;
        passCalloutEl.hidden = !inside;
        if (inside) {
          passCalloutEl.style.left = `${sx.toFixed(1)}px`;
          passCalloutEl.style.top = `${sy.toFixed(1)}px`;
        }
      } else {
        passCalloutEl.hidden = true;
      }
    } else {
      passCalloutEl.hidden = true;
    }
  }

  if (toastTimer > 0) {
    toastTimer = Math.max(0, toastTimer - dt);
    if (toastTimer <= 0) {
      clearMatchToast();
    }
  }
  if (snap.celebrationTimer > 0) {
    clearMatchToast();
  }
}

function updateSceneMeshes(snap, dt) {
  if (playerRigs.length !== snap.players.length) {
    rebuildPlayerRigs(snap.players);
  }
  for (let i = 0; i < snap.players.length; i += 1) {
    const p = snap.players[i];
    let marker = 'none';
    if (phase === 'playing') {
      if (p.id === snap.activeHomeId) marker = 'p1';
      else if (snap.mode === 'local2p' && p.id === snap.activeAwayId) marker = 'p2';
    }
    playerRigs[i].updatePose(p, dt, elapsedTime, marker);
  }
  ballRig.update(snap.ball, dt, elapsedTime);
  menuTouchline.update(dt, elapsedTime, snap.ball);

  // Update shockwave rings
  for (let i = 0; i < shockRings.length; i += 1) {
    const slot = shockRings[i];
    if (!slot.active) continue;
    slot.age += dt;
    const t = slot.age / slot.life;
    if (t >= 1) {
      slot.active = false;
      slot.mesh.visible = false;
    } else {
      const sc = 0.35 + (slot.maxR - 0.35) * (1 - (1 - t) * (1 - t));
      slot.mesh.scale.setScalar(sc);
      slot.mat.opacity = (1 - t) * 0.54;
    }
  }
}

// ==================== Resize, Governor & WebGL Context Recovery ====================
function resizeRenderer() {
  const stageSize =
    window.GamesParkLandscape && typeof window.GamesParkLandscape.getStageSize === 'function'
      ? window.GamesParkLandscape.getStageSize(worldEl)
      : {
          width: worldEl.clientWidth || window.innerWidth,
          height: worldEl.clientHeight || window.innerHeight,
        };
  const w = Math.max(1, Math.round(stageSize.width));
  const h = Math.max(1, Math.round(stageSize.height));
  const dprCap = activeTier === 'ultra' ? 2.0 : activeTier === 'high' ? 1.5 : activeTier === 'medium' ? 1.2 : 1.0;
  const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  postPipeline.setSize(w, h, dpr);
  planarManager.resize(w, h);
}

function bindGraphicsGovernor() {
  if (!window.GamesParkGraphics || fpsGovernor) return;
  fpsGovernor = window.GamesParkGraphics.createFpsGovernor({
    thresholdFps: 42,
    windowMs: 2400,
    onStepDown(profile) {
      if (profile && profile.tier) setQuality(profile.tier);
    },
  });
}

bindWebGLRecovery(
  canvas,
  () => {
    contextLost = true;
    clearInputs();
    if (phase === 'playing') pauseGame();
    showMatchToast('WEBGL CONTEXT LOST — RESTORING...', 'steal', 3.0);
  },
  () => {
    contextLost = false;
    envs.afternoon.dispose();
    envs.sunset.dispose();
    envs.night.dispose();
    envs = buildThreeHdriEnvironments();
    postPipeline.recreateTargets();
    applyTimeOfDay(selectedTod, false);
    applyAllFx();
    resizeRenderer();
    showMatchToast('GRAPHICS RESTORED', 'gold', 1.6);
  }
);

window.addEventListener('resize', () => {
  resizeRenderer();
  syncTouchVisibility();
});
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(() => {
    resizeRenderer();
    syncTouchVisibility();
  });
}

// ==================== Main 60 FPS Render Loop ====================
const postParams = {
  speedRatio: 0,
  boost: 0,
  drift: 0,
  motionStrength: 0,
  threshold: 1.32,
  bloomStrength: 0.42,
  ssaoRadius: 0.85,
  ssaoStrength: 0.64,
  sunDir: envs.afternoon.sunDir,
  sunShaftColor: 0xffe2a6,
  sunShaftWeight: 0.56,
  aerialStrength: 0.22,
  aerialColor: 0xc6deec,
  aerialStart: 54.0,
  aerialEnd: 250.0,
};

const _camFocusVec = new THREE.Vector3();
let lastFrameMs = performance.now();

function stepFrame(dt, rawDt = dt, overrideP1 = null, overrideP2 = null) {
  elapsedTime += dt;
  radialBlurPulse = Math.max(0, radialBlurPulse - dt * 2.2);

  if (fpsGovernor && phase === 'playing') {
    currentFps = Math.round(fpsGovernor.sample(rawDt));
  } else if (rawDt > 0 && rawDt < 0.25) {
    currentFps = Math.round(currentFps * 0.9 + (1 / rawDt) * 0.1);
  }

  let snap;
  if (phase === 'playing') {
    const inputs = overrideP1 ? { in1: overrideP1, in2: overrideP2 } : consumeInputs();
    snap = soccer.step(dt, inputs.in1, inputs.in2);
    updateHud(snap, dt);
  } else if (phase === 'ready') {
    snap = soccer.stepShowcase(dt);
  } else {
    snap = soccer.getSnapshot();
  }

  world.update(dt, elapsedTime);
  updateSceneMeshes(snap, dt);
  updateCamera(dt, snap);

  if (fxState.particles) {
    const hero = snap.players[snap.activeHomeId] || snap.players[0];
    if (phase === 'playing' && hero && hero.y <= 0.05 && hero.speed > 3.6) {
      footstepTimer += dt * (hero.speed / 5.5);
      if (footstepTimer >= 0.34) {
        footstepTimer = 0;
        audio.playFootstep();
        tireVfx.emitPlume(
          hero.x,
          0.06,
          hero.z,
          -hero.vx * 0.14,
          0.9,
          -hero.vz * 0.14,
          'dirt',
          0.34
        );
      }
    }
    if (snap.celebrationTimer > 0 && Math.random() < 0.35) {
      const sc = snap.players[snap.celebrationScorerId] || hero;
      if (sc) {
        tireVfx.emitPlume(
          sc.x + (Math.random() - 0.5) * 3.8,
          1.2 + Math.random() * 1.4,
          sc.z + (Math.random() - 0.5) * 3.2,
          (Math.random() - 0.5) * 0.8,
          0.8,
          (Math.random() - 0.5) * 0.8,
          'stars',
          0.62
        );
      }
    }
  }
  tireVfx.update(dt);
}

function renderFrame(dt) {
  const snap = soccer.getSnapshot();
  const envNow = getActiveEnv();
  const isNight = selectedTod === 'night';
  const isSunset = selectedTod === 'sunset';

  camera.updateMatrixWorld();
  envNow.update(dt, camera.position);

  if (fxState.planar) {
    _camFocusVec.set(6.8, 0.16, -17.9);
    planarManager.update(scene, camera, _camFocusVec, null, dt);
  }

  const slowMoBoost = snap.slowMoActive ? 0.72 : 0;
  const motionAmt = fxState.postfx ? clamp(Math.max(radialBlurPulse, slowMoBoost), 0, 1) : 0;

  postParams.speedRatio = motionAmt;
  postParams.boost = snap.slowMoActive ? 0.65 : radialBlurPulse * 0.45;
  postParams.drift = clamp(snap.slipAngle * 0.5, -0.35, 0.35);
  postParams.motionStrength = motionAmt * 0.58;
  postParams.threshold = isNight ? 0.96 : isSunset ? 1.18 : 1.32;
  postParams.bloomStrength = fxState.postfx ? (isNight ? 0.56 : isSunset ? 0.46 : 0.38) : 0;
  postParams.ssaoRadius = 0.85;
  postParams.ssaoStrength = 0.64;
  postParams.sunDir = envNow.sunDir;
  postParams.sunShaftColor = isNight ? 0xc2d8ff : isSunset ? 0xffb36c : 0xffe4aa;
  postParams.sunShaftWeight = isNight ? 0.25 : isSunset ? 0.66 : 0.52;
  postParams.aerialStrength = fxState.hdri && fxState.postfx ? (isNight ? 0.24 : isSunset ? 0.16 : 0.12) : 0;
  postParams.aerialColor = isNight ? 0x1c183c : isSunset ? 0xdf9264 : 0x9ccce8;
  postParams.aerialStart = isNight ? 48.0 : 72.0;
  postParams.aerialEnd = isNight ? 190.0 : 270.0;
  postParams.shadowLift = isNight ? 0.028 : isSunset ? 0.012 : 0.005;

  postPipeline.render(scene, camera, postParams);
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

// ==================== Realism Audit & Debug Telemetry API ====================
function getGlError() {
  try {
    const gl = renderer.getContext();
    return gl ? gl.getError() : 0;
  } catch {
    return 0;
  }
}

function countShadowCasters() {
  let n = 0;
  scene.traverse((obj) => {
    if (obj && obj.isMesh && obj.visible && obj.castShadow) n += 1;
  });
  return n;
}

function getPerformanceStats() {
  const postState = postPipeline.getState();
  const rStats =
    postState.lastSceneStats && postState.lastSceneStats.calls > 0
      ? postState.lastSceneStats
      : getRendererStats(renderer);
  const info = renderer.info;
  return {
    fps: currentFps,
    drawCalls: rStats.calls,
    triangles: rStats.triangles,
    geometries: info?.memory?.geometries ?? rStats.geometries ?? 0,
    textures: info?.memory?.textures ?? rStats.textures ?? 0,
    shadowCasters: countShadowCasters(),
    glErr: getGlError(),
    planarReflectors: planarManager.getCount(),
    planarActiveCount: planarManager.getActiveCount(),
    quality: activeTier,
    tod: selectedTod,
    camera: activeCam,
  };
}

function getRealismAudit() {
  const snap = soccer.getSnapshot();
  const envNow = getActiveEnv();
  return buildRealismAuditReport({
    scene,
    renderer,
    proceduralNoise: fxState.noise,
    noise: world.noise,
    getSurfaceBump: world.getSurfaceBump,
    pbrSets: [...world.pbrSets, ...charFactory.pbrSets],
    env: envNow,
    shadowRig,
    contactAo: ballRig.contactAo,
    contactAoCount: playerRigs.length + 1,
    planarManager,
    tireVfx,
    headlightRig: world.getPrimaryHeadlightRig(),
    vehicleBeams: world.floodRigs.length,
    trackShafts: world.getVolumetricShaftCount(),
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
      pbr: fxState.normals && fxState.roughness,
      sky: fxState.hdri,
      shadows: fxState.shadows,
      water: fxState.planar,
      dust: fxState.particles,
      volumetric: fxState.hdri || fxState.postfx,
      motion: fxState.postfx,
    },
  });
}

function getQaState() {
  const snap = soccer.getSnapshot();
  const perf = getPerformanceStats();
  const dpad = readDpadSnapshot();
  const hero = snap.players[snap.activeHomeId] || snap.players[0];
  return {
    phase,
    status: phase,
    mode: snap.mode,
    format: snap.format,
    tod: selectedTod,
    camera: activeCam,
    cupRound: snap.cupRound,
    scoreHome: snap.scoreHome,
    scoreAway: snap.scoreAway,
    clockSec: Number(snap.clockSec.toFixed(1)),
    bicycleGoals: snap.bicycleGoals,
    goldShots: snap.goldShots,
    celebrationTimer: Number(snap.celebrationTimer.toFixed(2)),
    slowMoActive: snap.slowMoActive,
    bicycleReady: snap.bicycleReady,
    hero: hero
      ? {
          x: Number(hero.x.toFixed(2)),
          y: Number(hero.y.toFixed(2)),
          z: Number(hero.z.toFixed(2)),
          bicycleTimer: Number(hero.bicycleTimer.toFixed(2)),
          celebrateTimer: Number(hero.celebrateTimer.toFixed(2)),
        }
      : null,
    ball: {
      x: Number(snap.ball.x.toFixed(2)),
      y: Number(snap.ball.y.toFixed(2)),
      z: Number(snap.ball.z.toFixed(2)),
      shotKind: snap.ball.shotKind,
      ownerId: snap.ball.ownerId,
    },
    fx: { ...fxState },
    dpadVector: {
      x: dpad.x,
      y: dpad.y,
      mag: dpad.mag,
      active: Boolean(dpad.active),
    },
    ...perf,
  };
}

const debugApi = {
  version: 1,
  getRealismAudit,
  getPerformanceStats,
  getState: getQaState,
  getStats: () => ({ ...saveData, ...getQaState() }),
  startMatch,
  start: startMatch,
  setTimeOfDay: (t) => applyTimeOfDay(t, true),
  setCamera: (c) => setCamera(c, true),
  setFormat: (f) => setFormat(f, true),
  setQuality,
  setFxLayer,
  setFxAll,
  triggerDemoBicycleKick() {
    if (phase !== 'playing') startMatch(selectedMode, selectedFormat, selectedTod);
    const ok = soccer.triggerDemoBicycleKick();
    stepFrame(0.016, 0.016);
    renderFrame(0.016);
    return { triggered: Boolean(ok), state: getQaState() };
  },
  triggerDemoGoal(isBicycle = false) {
    if (phase !== 'playing') startMatch(selectedMode, selectedFormat, selectedTod);
    const ok = soccer.triggerDemoGoal(Boolean(isBicycle));
    cameraSnapped = false;
    stepFrame(0.016, 0.016);
    renderFrame(0.016);
    return { triggered: Boolean(ok), state: getQaState() };
  },
  pause: pauseGame,
  resume: resumeGame,
  returnToMenu,
  _stepForTest(dt = 0.016, p1 = null, p2 = null) {
    stepFrame(dt, dt, p1, p2);
    renderFrame(dt);
    return getQaState();
  },
};

window.__BICYCLE_KICKS__ = debugApi;
window.__GAME_DEBUG__ = debugApi;
window.__GAME__ = debugApi;
window.__GA__ = debugApi;

// ==================== Boot & Single Initial Pre-Warm ====================
syncTouchVisibility();
syncMenuUi();
setModalPhase('ready');

const bootSnap = soccer.startMatch({
  mode: selectedMode,
  format: selectedFormat,
  tod: selectedTod,
  showcase: true,
});
rebuildPlayerRigs(bootSnap.players);
applyTimeOfDay(selectedTod, false);
applyAllFx();
resizeRenderer();
updateSceneMeshes(bootSnap, 0.016);
updateCamera(0.016, bootSnap);

// Single initial compile with all 3 sky domes briefly visible so ToD switches NEVER stall!
envs.afternoon.setSkyVisible(true);
envs.sunset.setSkyVisible(true);
envs.night.setSkyVisible(true);
try {
  renderer.compile(scene, camera);
} catch {}
applyTimeOfDay(selectedTod, false);
applyAllFx();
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
