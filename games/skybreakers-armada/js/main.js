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
  PLANES,
  PLANE_BY_ID,
  buildPlayerWarplaneRig,
  buildEnemyAircraftRig,
  buildLeviathanBossRig,
  setWarplanePbrState,
} from './warplanes.js';
import { createSkyArchipelagoWorld } from './sky-archipelago.js';
import { MODES, createAerialCombatSimulation } from './aerial-combat.js';
import { SkybreakersAudio } from './audio.js';
import { SkybreakersStorage, VALID_MODES, VALID_PLANES } from './storage.js';

window.__GA_READY__ = false;

const QUALITY_CYCLE = Object.freeze(['ultra', 'high', 'medium', 'eco']);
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

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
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
const hudHullFillEl = document.getElementById('hud-hull-fill');
const hudHullValEl = document.getElementById('hud-hull-val');
const hudReserveEl = document.getElementById('hud-reserve');
const hudFoesEl = document.getElementById('hud-foes');

const hudObjNumEl = document.getElementById('hud-obj-num');
const hudObjTitleEl = document.getElementById('hud-obj-title');
const hudObjProgEl = document.getElementById('hud-obj-prog');
const hudWaveEl = document.getElementById('hud-wave');
const hudRammerWarnEl = document.getElementById('hud-rammer-warn');
const bossHudEl = document.getElementById('boss-hud');
const bossNameEl = document.getElementById('boss-name');
const bossTurretsEl = document.getElementById('boss-turrets');
const bossHpFillEl = document.getElementById('boss-hp-fill');

const hudScoreEl = document.getElementById('hud-score');
const hudComboEl = document.getElementById('hud-combo');
const btnQuality = document.getElementById('btn-quality');
const btnAudio = document.getElementById('btn-audio');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');

const hudSpeedEl = document.getElementById('hud-speed');
const hudBoostFillEl = document.getElementById('hud-boost-fill');
const hudGunsFillEl = document.getElementById('hud-guns-fill');
const hudSpecialEl = document.getElementById('hud-special');
const hudSpecialFillEl = document.getElementById('hud-special-fill');
const hudSpecialLabelEl = document.getElementById('hud-special-label');
const hudPlaneTagEl = document.getElementById('hud-plane-tag');

const hudPursueEl = document.getElementById('hud-pursue');
const radarCanvas = document.getElementById('radar-canvas');
const radarCtx = radarCanvas ? radarCanvas.getContext('2d') : null;

const impactLayerEl = document.getElementById('impact-layer');
const planeLostBannerEl = document.getElementById('plane-lost-banner');
const flightToastEl = document.getElementById('flight-toast');

const fxToggleBtn = document.getElementById('fx-toggle-btn');
const fxCountEl = document.getElementById('fx-count');
const fxPanelEl = document.getElementById('fx-panel');
const btnFxAllOn = document.getElementById('btn-fx-all-on');
const btnFxAllOff = document.getElementById('btn-fx-all-off');
const fxCheckboxes = Array.from(document.querySelectorAll('#fx-panel input[data-fx-layer]'));

const touchControlsEl = document.getElementById('touch-controls');
const btnMobSpecialLabelEl = document.querySelector('#btn-mob-special span');

const startModalEl = document.getElementById('start-modal');
const modePillsEl = document.getElementById('mode-pills');
const modeTaglineEl = document.getElementById('mode-tagline');
const planeGridEl = document.getElementById('plane-grid');
const planeTaglineEl = document.getElementById('plane-tagline');
const plnStatSpdEl = document.getElementById('pln-stat-spd');
const plnValSpdEl = document.getElementById('pln-val-spd');
const plnStatArmEl = document.getElementById('pln-stat-arm');
const plnValArmEl = document.getElementById('pln-val-arm');
const plnStatFpwEl = document.getElementById('pln-stat-fpw');
const plnValFpwEl = document.getElementById('pln-val-fpw');
const readyBestScoreEl = document.getElementById('ready-best-score');
const readyTotalKillsEl = document.getElementById('ready-total-kills');
const readyStructuresEl = document.getElementById('ready-structures');
const readyBossesEl = document.getElementById('ready-bosses');
const btnStart = document.getElementById('btn-start');

const pauseModalEl = document.getElementById('pause-modal');
const pauseSubEl = document.getElementById('pause-sub');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseMenu = document.getElementById('btn-pause-menu');

const finishModalEl = document.getElementById('finish-modal');
const finishKickerEl = document.getElementById('finish-kicker');
const finishTitleEl = document.getElementById('finish-title');
const finishSubEl = document.getElementById('finish-sub');
const finishScoreEl = document.getElementById('finish-score');
const finishKillsEl = document.getElementById('finish-kills');
const finishStructuresEl = document.getElementById('finish-structures');
const finishComboEl = document.getElementById('finish-combo');
const finishBestScoreEl = document.getElementById('finish-best-score');
const btnFinishRestart = document.getElementById('btn-finish-restart');
const btnFinishMenu = document.getElementById('btn-finish-menu');

const storage = new SkybreakersStorage();
let saveData = storage.load();
let selectedMode = VALID_MODES.includes(saveData.selectedMode) ? saveData.selectedMode : 'patrol';
let selectedPlane = VALID_PLANES.includes(saveData.selectedPlane) ? saveData.selectedPlane : 'wasp-07';

const initialProfile = getQualityProfile();
let activeTier = QUALITY_CYCLE.includes(saveData.qualityTier)
  ? saveData.qualityTier
  : QUALITY_CYCLE.includes(initialProfile.tier)
    ? initialProfile.tier
    : 'ultra';

let phase = 'ready';
let elapsedTime = 0;
let currentFps = 60;
let contextLost = false;
let toastTimer = 0;
let damageFlashTimer = 0;
let shakeIntensity = 0;
let rollBlurPulse = 0;
let smoothedMotion = 0;
let cameraSnapped = false;
let fpsGovernor = null;
let lastLockCount = 0;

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

const audio = new SkybreakersAudio(saveData.muted);
const renderer = createCinemaRenderer(canvas, { exposure: 1.12 });
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xd89f7e, 0.00032);

const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.25, 4800);

function tuneSunsetSkyDome(envObj) {
  const u = envObj?.skyDome?.uniforms;
  if (!u) return;
  if (u.uZenithColor?.value && typeof u.uZenithColor.value.setHex === 'function') {
    u.uZenithColor.value.setHex(0x104096);
  }
  if (u.uHorizonColor?.value && typeof u.uHorizonColor.value.setHex === 'function') {
    u.uHorizonColor.value.setHex(0xf5a664);
  }
  if (u.uRayleigh?.value && typeof u.uRayleigh.value.set === 'function') {
    u.uRayleigh.value.set(0.18, 0.42, 0.88);
  }
  if (u.uMieColor?.value && typeof u.uMieColor.value.set === 'function') {
    u.uMieColor.value.set(0.52, 0.38, 0.20);
  }
  if (u.uMieCoeff) u.uMieCoeff.value = 0.24;
  if (u.uHazePower) u.uHazePower.value = 4.6;
}

let env = buildBiomeHdriEnvironment(renderer, scene, 'california-sunset', {
  radius: 3400,
  intensity: 1.08,
  clouds: true,
  cloudCount: 30,
  cloudMinY: 265,
  cloudMaxY: 395,
  cloudSpread: 1650,
  seed: 4607,
});
tuneSunsetSkyDome(env);

const shadowRig = createShadowSunRig(scene, activeTier, {
  renderer,
  preset: 'california-sunset',
  sunDir: env.sunDir,
  sunColor: 0xffc87e,
  sunIntensity: 2.6,
  hemiSky: 0xffb88c,
  hemiGround: 0x263547,
  hemiIntensity: 0.62,
  ambientColor: 0x5c5058,
  ambientIntensity: 0.12,
  frustumRadius: 48,
  lightDistance: 120,
  lookAhead: 14,
  minSunY: 0.3,
  near: 6,
  far: 280,
});

const world = createSkyArchipelagoWorld({ sunDir: env.sunDir });
scene.add(world.group);

const planarManager = createDirectionalPlanarManager(renderer, activeTier);
world.initPlanarReflections(planarManager);

const tireVfx = createTireVfxPool(scene, activeTier);

const postPipeline = createRealismPostPipeline(renderer, scene, camera, {
  tier: activeTier,
  gradePreset: 'california-sunset',
  bloomEnabled: true,
  bloomStrength: 0.46,
  threshold: 1.26,
  motionEnabled: true,
  colorGradingEnabled: true,
  sunShaftsEnabled: true,
  ssaoEnabled: true,
  fxaaEnabled: true,
  ssaoStrength: 0.64,
  ssaoRadius: 0.88,
  aerialStrength: 0.14,
  aerialColor: 0xdca07c,
  aerialStart: 280,
  aerialEnd: 1750,
});

const playerAnchor = new THREE.Group();
scene.add(playerAnchor);

const playerRigs = {};
for (let i = 0; i < PLANES.length; i += 1) {
  const rig = buildPlayerWarplaneRig(PLANES[i].id);
  rig.root.visible = PLANES[i].id === selectedPlane;
  playerAnchor.add(rig.root);
  playerRigs[PLANES[i].id] = rig;
}

const bossRig = buildLeviathanBossRig();
bossRig.root.visible = false;
scene.add(bossRig.root);

const enemyRigPools = {
  hunter: [],
  bomber: [],
  ace: [],
  rammer: [],
};
for (let i = 0; i < 6; i += 1) enemyRigPools.hunter.push(buildEnemyAircraftRig('hunter'));
for (let i = 0; i < 4; i += 1) enemyRigPools.bomber.push(buildEnemyAircraftRig('bomber'));
for (let i = 0; i < 4; i += 1) enemyRigPools.ace.push(buildEnemyAircraftRig('ace'));
for (let i = 0; i < 4; i += 1) enemyRigPools.rammer.push(buildEnemyAircraftRig('rammer'));

const enemyRigMap = new Map();
for (const typeKey of Object.keys(enemyRigPools)) {
  const arr = enemyRigPools[typeKey];
  for (let i = 0; i < arr.length; i += 1) {
    arr[i].root.visible = false;
    scene.add(arr[i].root);
  }
}

function createFireballTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * Math.PI * 2 + (i % 3) * 0.22;
    const dist = 24 + (i % 4) * 16;
    const cx = 128 + Math.cos(a) * dist;
    const cy = 128 + Math.sin(a) * dist;
    const r = 36 + (i % 5) * 11;
    const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    g.addColorStop(0.0, 'rgba(255, 198, 42, 0.96)');
    g.addColorStop(0.36, 'rgba(236, 78, 12, 0.92)');
    g.addColorStop(0.72, 'rgba(148, 22, 6, 0.72)');
    g.addColorStop(1.0, 'rgba(42, 8, 4, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const core = ctx.createRadialGradient(128, 128, 6, 128, 128, 76);
  core.addColorStop(0.0, 'rgba(255, 248, 196, 1.0)');
  core.addColorStop(0.28, 'rgba(255, 174, 34, 0.98)');
  core.addColorStop(0.64, 'rgba(220, 62, 10, 0.86)');
  core.addColorStop(1.0, 'rgba(92, 14, 4, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(128, 128, 78, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createDarkSmokeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  const puffs = [
    [128, 128, 78, 0.92, 18],
    [92, 114, 60, 0.84, 24],
    [164, 116, 58, 0.82, 22],
    [110, 160, 58, 0.8, 16],
    [154, 152, 56, 0.78, 20],
    [128, 86, 52, 0.72, 28],
  ];
  for (let i = 0; i < puffs.length; i += 1) {
    const [cx, cy, r, alpha, lum] = puffs[i];
    const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    g.addColorStop(0.0, `rgba(${lum},${lum},${lum + 4},${alpha})`);
    g.addColorStop(0.56, `rgba(${lum + 10},${lum + 10},${lum + 14},${(alpha * 0.66).toFixed(3)})`);
    g.addColorStop(1.0, 'rgba(14,14,18,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createShockwaveRingTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  const g = ctx.createRadialGradient(128, 128, 60, 128, 128, 126);
  g.addColorStop(0.0, 'rgba(56, 232, 255, 0)');
  g.addColorStop(0.52, 'rgba(56, 232, 255, 0.14)');
  g.addColorStop(0.76, 'rgba(216, 252, 255, 0.96)');
  g.addColorStop(0.88, 'rgba(255, 198, 92, 0.52)');
  g.addColorStop(1.0, 'rgba(255, 160, 56, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const combatVfxGroup = new THREE.Group();
combatVfxGroup.name = 'skybreakers-combat-vfx';
scene.add(combatVfxGroup);

const fireballTex = createFireballTexture();
const darkSmokeTex = createDarkSmokeTexture();
const shockRingTex = createShockwaveRingTexture();

const explosionLights = [];
for (let i = 0; i < 2; i += 1) {
  const pl = new THREE.PointLight(0xff8c28, 0, 95, 1.5);
  pl.position.set(0, 56, 0);
  pl.castShadow = false;
  pl.visible = true;
  scene.add(pl);
  explosionLights.push({ light: pl, age: 1, duration: 0.55, peak: 0 });
}
let explosionLightCursor = 0;

const thrusterLight = new THREE.PointLight(0x38e8ff, 0, 22, 1.7);
thrusterLight.castShadow = false;
thrusterLight.visible = true;
scene.add(thrusterLight);

const MAX_TRACERS = 144;
const tracerGeo = new THREE.BoxGeometry(0.32, 0.32, 7.6);
const tracerMat = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 0.96,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  toneMapped: false,
});
const tracerInst = new THREE.InstancedMesh(tracerGeo, tracerMat, MAX_TRACERS);
tracerInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
tracerInst.frustumCulled = false;
tracerInst.setColorAt(0, new THREE.Color(0xffcf52));
tracerInst.count = 0;
combatVfxGroup.add(tracerInst);

const MAX_ROCKETS = 32;
const rocketGeo = new THREE.CylinderGeometry(0.32, 0.36, 4.2, 8);
rocketGeo.rotateX(Math.PI * 0.5);
const rocketMat = new THREE.MeshStandardMaterial({
  color: 0xfff3c4,
  emissive: 0xff8c1a,
  emissiveIntensity: 1.4,
  roughness: 0.25,
  metalness: 0.55,
});
const rocketInst = new THREE.InstancedMesh(rocketGeo, rocketMat, MAX_ROCKETS);
rocketInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
rocketInst.frustumCulled = false;
rocketInst.count = 0;
combatVfxGroup.add(rocketInst);

const MAX_TRAIL_BEADS = 260;
const trailBeadGeo = new THREE.SphereGeometry(0.24, 8, 6);
const trailBeadMat = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 0.82,
  depthWrite: false,
});
const trailBeadInst = new THREE.InstancedMesh(trailBeadGeo, trailBeadMat, MAX_TRAIL_BEADS);
trailBeadInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
trailBeadInst.frustumCulled = false;
trailBeadInst.setColorAt(0, new THREE.Color(0xffb020));
trailBeadInst.count = 0;
combatVfxGroup.add(trailBeadInst);

const trailBeads = {
  count: 0,
  x: new Float32Array(MAX_TRAIL_BEADS),
  y: new Float32Array(MAX_TRAIL_BEADS),
  z: new Float32Array(MAX_TRAIL_BEADS),
  age: new Float32Array(MAX_TRAIL_BEADS),
  life: new Float32Array(MAX_TRAIL_BEADS),
  s0: new Float32Array(MAX_TRAIL_BEADS),
  s1: new Float32Array(MAX_TRAIL_BEADS),
};

function spawnRocketTrailBead(x, y, z, s0 = 0.38, s1 = 0.88, life = 0.72) {
  if (!fxState.particles) return;
  let idx = trailBeads.count;
  if (trailBeads.count < MAX_TRAIL_BEADS) {
    trailBeads.count += 1;
  } else {
    idx = Math.floor(Math.random() * MAX_TRAIL_BEADS);
  }
  trailBeads.x[idx] = x;
  trailBeads.y[idx] = y;
  trailBeads.z[idx] = z;
  trailBeads.age[idx] = 0;
  trailBeads.life[idx] = life;
  trailBeads.s0[idx] = s0;
  trailBeads.s1[idx] = s1;
}

function updateRocketTrailBeads(dt) {
  let alive = 0;
  for (let i = 0; i < trailBeads.count; i += 1) {
    trailBeads.age[i] += dt;
    if (trailBeads.age[i] >= trailBeads.life[i]) {
      trailBeads.count -= 1;
      if (i < trailBeads.count) {
        trailBeads.x[i] = trailBeads.x[trailBeads.count];
        trailBeads.y[i] = trailBeads.y[trailBeads.count];
        trailBeads.z[i] = trailBeads.z[trailBeads.count];
        trailBeads.age[i] = trailBeads.age[trailBeads.count];
        trailBeads.life[i] = trailBeads.life[trailBeads.count];
        trailBeads.s0[i] = trailBeads.s0[trailBeads.count];
        trailBeads.s1[i] = trailBeads.s1[trailBeads.count];
      }
      i -= 1;
      continue;
    }
    const u = trailBeads.age[i] / trailBeads.life[i];
    const sc = (trailBeads.s0[i] + (trailBeads.s1[i] - trailBeads.s0[i]) * Math.pow(u, 0.55)) * (1 - u * 0.45);
    _vPos.set(trailBeads.x[i], trailBeads.y[i], trailBeads.z[i]);
    _qRot.identity();
    _vScale.setScalar(Math.max(0.06, sc));
    _m4.compose(_vPos, _qRot, _vScale);
    trailBeadInst.setMatrixAt(alive, _m4);
    if (u < 0.35) {
      _col.setRGB(1.38, 0.80, 0.16);
    } else {
      const k = (u - 0.35) / 0.65;
      _col.setRGB(1.08 - k * 0.42, 0.58 - k * 0.28, 0.18 - k * 0.08);
    }
    trailBeadInst.setColorAt(alive, _col);
    alive += 1;
  }
  trailBeadInst.count = alive;
  if (alive > 0) {
    trailBeadInst.instanceMatrix.needsUpdate = true;
    if (trailBeadInst.instanceColor) trailBeadInst.instanceColor.needsUpdate = true;
  }
}

const shockRingGeo = new THREE.PlaneGeometry(2, 2);
const shockRingMat = new THREE.MeshBasicMaterial({
  map: shockRingTex,
  color: 0xffffff,
  transparent: true,
  opacity: 0.92,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
  depthWrite: false,
  toneMapped: false,
});
const shockRingInst = new THREE.InstancedMesh(shockRingGeo, shockRingMat, 16);
shockRingInst.frustumCulled = false;
shockRingInst.setColorAt(0, new THREE.Color(0x52f2ff));
shockRingInst.count = 0;
combatVfxGroup.add(shockRingInst);

const explosionPool = [];
const LOBES_PER_EXPLOSION = 8;
for (let i = 0; i < 6; i += 1) {
  const g = new THREE.Group();
  const lobes = [];
  for (let l = 0; l < LOBES_PER_EXPLOSION; l += 1) {
    const isCore = l < 2;
    const mat = new THREE.SpriteMaterial({
      map: fireballTex,
      color: isCore ? 0xffe484 : 0xff6a14,
      transparent: true,
      opacity: 0,
      blending: isCore ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
      rotation: (l * 1.13) % (Math.PI * 2),
    });
    const sp = new THREE.Sprite(mat);
    sp.renderOrder = isCore ? 12 : 10;
    g.add(sp);
    lobes.push({
      sprite: sp,
      mat,
      ox: 0,
      oy: 0,
      oz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      baseScale: 6,
      spin: 0,
      delay: 0,
    });
  }
  g.visible = false;
  combatVfxGroup.add(g);
  explosionPool.push({ group: g, lobes, active: false, age: 0, duration: 0.72, scale: 1 });
}
let explosionCursor = 0;

const MAX_DARK_SMOKE = 72;
const darkSmokePool = [];
for (let i = 0; i < MAX_DARK_SMOKE; i += 1) {
  const mat = new THREE.SpriteMaterial({
    map: darkSmokeTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    rotation: (i * 0.85) % (Math.PI * 2),
  });
  const sp = new THREE.Sprite(mat);
  sp.visible = false;
  sp.renderOrder = 8;
  combatVfxGroup.add(sp);
  darkSmokePool.push({
    sprite: sp,
    mat,
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    s0: 3,
    s1: 11,
    spin: 0,
    age: 0,
    life: 2.2,
    peakOpacity: 0.74,
  });
}
let darkSmokeCursor = 0;

function spawnDarkSmoke(x, y, z, vx, vy, vz, s0, s1, life, opacity = 0.72, tintHex = 0xffffff) {
  if (!fxState.particles) return;
  const s = darkSmokePool[darkSmokeCursor];
  darkSmokeCursor = (darkSmokeCursor + 1) % MAX_DARK_SMOKE;
  s.active = true;
  s.x = x;
  s.y = y;
  s.z = z;
  s.vx = vx;
  s.vy = vy;
  s.vz = vz;
  s.s0 = s0;
  s.s1 = s1;
  s.spin = (Math.random() - 0.5) * 1.1;
  s.age = 0;
  s.life = life;
  s.peakOpacity = opacity;
  s.mat.color.setHex(tintHex);
  s.mat.rotation = Math.random() * Math.PI * 2;
  s.mat.opacity = 0;
  s.sprite.position.set(x, y, z);
  s.sprite.scale.set(s0, s0, 1);
  s.sprite.visible = true;
}

function updateDarkSmoke(dt) {
  for (let i = 0; i < MAX_DARK_SMOKE; i += 1) {
    const s = darkSmokePool[i];
    if (!s.active) continue;
    s.age += dt;
    const t = s.age / s.life;
    if (t >= 1) {
      s.active = false;
      s.sprite.visible = false;
      s.mat.opacity = 0;
      continue;
    }
    const drag = Math.exp(-1.5 * dt);
    s.vx *= drag;
    s.vz *= drag;
    s.vy *= Math.exp(-0.7 * dt);
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.z += s.vz * dt;
    s.mat.rotation += s.spin * dt;
    const sc = s.s0 + (s.s1 - s.s0) * Math.pow(t, 0.58);
    const fadeIn = Math.min(1, t / 0.14);
    const fadeOut = Math.pow(1 - t, 1.35);
    s.sprite.position.set(s.x, s.y, s.z);
    s.sprite.scale.set(sc, sc * 0.92, 1);
    s.mat.opacity = s.peakOpacity * fadeIn * fadeOut;
  }
}

function spawnExplosionVfx(x, y, z, scale = 1.0, big = false, accentHex = 0xf0b818) {
  if (!fxState.particles) return;
  const slot = explosionPool[explosionCursor];
  explosionCursor = (explosionCursor + 1) % explosionPool.length;
  slot.active = true;
  slot.age = 0;
  slot.duration = big ? 0.86 : 0.64;
  slot.scale = scale;
  slot.group.position.set(x, y, z);
  slot.group.visible = true;

  for (let l = 0; l < slot.lobes.length; l += 1) {
    const lb = slot.lobes[l];
    const isCore = l < 2;
    const ang = (l / Math.max(1, slot.lobes.length - 2)) * Math.PI * 2 + Math.random() * 0.48;
    const radSpd = (isCore ? 2.4 : 11 + Math.random() * 14) * scale;
    lb.ox = isCore ? (Math.random() - 0.5) * 1.4 : Math.cos(ang) * 1.8 * scale;
    lb.oy = isCore ? l * 1.2 : (Math.random() - 0.3) * 2.4 * scale;
    lb.oz = isCore ? (Math.random() - 0.5) * 1.4 : Math.sin(ang) * 1.8 * scale;
    lb.vx = Math.cos(ang) * radSpd;
    lb.vy = (isCore ? 5.5 : 3.5 + Math.random() * 8.5) * scale;
    lb.vz = Math.sin(ang) * radSpd;
    lb.baseScale = (isCore ? 11.5 + l * 2.2 : 8.5 + Math.random() * 5.2) * scale;
    lb.spin = (Math.random() - 0.5) * 2.8;
    lb.delay = isCore ? 0 : (l - 2) * 0.014;
    lb.mat.color.setHex(isCore ? 0xffebad : l % 2 === 0 ? 0xff8222 : 0xff5214);
    lb.mat.rotation = Math.random() * Math.PI * 2;
    lb.sprite.position.set(lb.ox, lb.oy, lb.oz);
    lb.sprite.scale.set(2, 2, 1);
  }

  const ls = explosionLights[explosionLightCursor];
  explosionLightCursor = (explosionLightCursor + 1) % explosionLights.length;
  ls.light.position.set(x, y + 2, z);
  ls.age = 0;
  ls.duration = big ? 0.62 : 0.44;
  ls.peak = big ? 110 : 68;

  const sparkCount = big ? 24 : 14;
  for (let i = 0; i < sparkCount; i += 1) {
    const a = (i / sparkCount) * Math.PI * 2 + Math.random() * 0.4;
    const fountain = i < Math.floor(sparkCount * 0.4);
    const spd = (fountain ? 6 + Math.random() * 10 : 14 + Math.random() * 24) * scale;
    tireVfx.emitPlume(
      x + (Math.random() - 0.5) * 2.2,
      y + (Math.random() - 0.5) * 2.2,
      z + (Math.random() - 0.5) * 2.2,
      Math.cos(a) * spd,
      (fountain ? 18 + Math.random() * 14 : 6 + Math.random() * 14) * scale,
      Math.sin(a) * spd,
      'sparks',
      big ? 1.5 : 1.15
    );
  }

  const smokeCount = big ? 16 : 9;
  for (let i = 0; i < smokeCount; i += 1) {
    const a = (i / smokeCount) * Math.PI * 2 + Math.random() * 0.5;
    const spd = (4.5 + Math.random() * 11) * scale;
    spawnDarkSmoke(
      x + Math.cos(a) * 3.2 * scale,
      y + (Math.random() - 0.15) * 3.6 * scale,
      z + Math.sin(a) * 3.2 * scale,
      Math.cos(a) * spd,
      (5.0 + Math.random() * 7.5) * scale,
      Math.sin(a) * spd,
      7.2 * scale,
      23.0 * scale,
      1.9 + Math.random() * 1.1,
      0.88,
      0xffffff
    );
  }

  world.spawnWreckageBurst(x, y, z, big ? 12 : 7, accentHex);
}

function updateExplosions(dt) {
  for (let i = 0; i < explosionLights.length; i += 1) {
    const ls = explosionLights[i];
    if (ls.age < ls.duration) {
      ls.age += dt;
      const t = clamp(ls.age / ls.duration, 0, 1);
      ls.light.intensity = ls.peak * Math.pow(1 - t, 1.8);
    } else if (ls.light.intensity !== 0) {
      ls.light.intensity = 0;
    }
  }

  for (let i = 0; i < explosionPool.length; i += 1) {
    const s = explosionPool[i];
    if (!s.active) continue;
    s.age += dt;
    if (s.age >= s.duration) {
      s.active = false;
      s.group.visible = false;
      continue;
    }
    for (let l = 0; l < s.lobes.length; l += 1) {
      const lb = s.lobes[l];
      const localAge = s.age - lb.delay;
      if (localAge <= 0) {
        lb.mat.opacity = 0;
        continue;
      }
      const lt = clamp(localAge / Math.max(0.18, s.duration - lb.delay), 0, 1);
      const drag = Math.exp(-3.1 * localAge);
      const px = lb.ox + lb.vx * localAge * (0.45 + 0.55 * drag);
      const py = lb.oy + lb.vy * localAge * (0.55 + 0.45 * drag);
      const pz = lb.oz + lb.vz * localAge * (0.45 + 0.55 * drag);
      const expand = lb.baseScale * (0.45 + Math.pow(lt, 0.44) * 1.28);
      lb.sprite.position.set(px, py, pz);
      lb.sprite.scale.set(expand, expand * 0.92, 1);
      lb.mat.rotation += lb.spin * dt;
      const fadeIn = Math.min(1, lt / 0.06);
      const fadeOut = Math.pow(1 - lt, 1.5);
      lb.mat.opacity = 0.94 * fadeIn * fadeOut;
    }
  }
}

const _projVec = new THREE.Vector3();
const lockDiamondEls = [];
if (impactLayerEl) {
  for (let i = 0; i < 4; i += 1) {
    const el = document.createElement('div');
    el.className = 'lock-diamond is-locked';
    el.hidden = true;
    const lbl = document.createElement('span');
    lbl.className = 'lock-label';
    el.appendChild(lbl);
    impactLayerEl.appendChild(el);
    lockDiamondEls.push({ el, lbl });
  }
}

function projectToStage(wx, wy, wz) {
  if (!worldEl) return null;
  _projVec.set(wx, wy, wz).project(camera);
  if (_projVec.z < -1 || _projVec.z > 1) return null;
  const w = worldEl.clientWidth || window.innerWidth || 1280;
  const h = worldEl.clientHeight || window.innerHeight || 720;
  return {
    x: clamp((_projVec.x * 0.5 + 0.5) * w, 32, w - 32),
    y: clamp((-_projVec.y * 0.5 + 0.5) * h, 48, h - 48),
  };
}

function spawnImpactPopup(text, wx, wy, wz, variant = 'score') {
  if (!impactLayerEl || phase !== 'playing') return;
  const pt = projectToStage(wx, wy, wz);
  if (!pt) return;
  const node = document.createElement('div');
  node.className = `impact-pop impact-pop--${variant}`;
  node.textContent = text;
  node.style.left = `${pt.x.toFixed(1)}px`;
  node.style.top = `${pt.y.toFixed(1)}px`;
  impactLayerEl.appendChild(node);
  setTimeout(() => {
    if (node.parentNode) node.parentNode.removeChild(node);
  }, 860);
}

function showFlightToast(text, variant = '', duration = 2.0) {
  if (!flightToastEl) return;
  flightToastEl.textContent = text;
  flightToastEl.className = `flight-toast${variant ? ` is-${variant}` : ''}`;
  toastTimer = duration;
}

const sim = createAerialCombatSimulation({
  onEvent(evt) {
    if (evt.type === 'gun_fired') {
      audio.playGun(evt.planeId);
    } else if (evt.type === 'swarm_launched') {
      audio.playSwarmLaunch(evt.count);
      showFlightToast(`SWARM SALVO · ${evt.count} ROCKETS`, '', 1.3);
      rollBlurPulse = Math.max(rollBlurPulse, 0.35);
    } else if (evt.type === 'shockwave_bomb') {
      audio.playShockwaveBomb();
      shakeIntensity = Math.max(shakeIntensity, 1.0);
      rollBlurPulse = Math.max(rollBlurPulse, 0.85);
      showFlightToast('SHOCKWAVE BOMB DETONATED!', 'warn', 1.6);
    } else if (evt.type === 'overdrive_started') {
      audio.playRoll();
      rollBlurPulse = Math.max(rollBlurPulse, 0.9);
      showFlightToast('OVERDRIVE ROLL · ZERO HEAT', 'clear', 1.8);
    } else if (evt.type === 'barrel_roll') {
      audio.playRoll();
      rollBlurPulse = Math.max(rollBlurPulse, 0.72);
    } else if (evt.type === 'explosion') {
      audio.playExplosion(evt.big);
      spawnExplosionVfx(evt.x, evt.y, evt.z, evt.scale, evt.big, evt.accentHex);
      const dist = camera.position.distanceTo(_tmpDistV.set(evt.x, evt.y, evt.z));
      if (dist < 180) {
        shakeIntensity = Math.max(shakeIntensity, clamp((1 - dist / 180) * (evt.big ? 0.95 : 0.48), 0.12, 1.0));
      }
    } else if (evt.type === 'score_popup') {
      if (evt.krakk) {
        audio.playKrakk();
        spawnImpactPopup('KRAKK!', evt.x, evt.y + 4.5, evt.z, 'krakk');
      }
      const scoreText = evt.label && evt.points >= 2000 ? evt.label : `+${evt.points}`;
      spawnImpactPopup(scoreText, evt.x + 2, evt.y + 1.2, evt.z, evt.points >= 1000 ? 'big' : 'score');
    } else if (evt.type === 'rammer_warning') {
      audio.playRammerWarn();
    } else if (evt.type === 'rammer_evaded') {
      spawnImpactPopup('EVADED!', evt.x, evt.y + 4, evt.z, 'krakk');
      showFlightToast('RAMMER EVADED · +150', 'clear', 1.4);
    } else if (evt.type === 'player_hit') {
      damageFlashTimer = 0.24;
      document.body.classList.add('damage-flash');
      shakeIntensity = Math.max(shakeIntensity, 0.75);
    } else if (evt.type === 'plane_lost') {
      audio.playPlaneLost();
      shakeIntensity = 1.0;
      document.body.classList.add('plane-lost');
      if (planeLostBannerEl) {
        planeLostBannerEl.hidden = false;
        planeLostBannerEl.textContent = `PLANE LOST · ${evt.reservesLeft} RESERVE${evt.reservesLeft === 1 ? '' : 'S'} LEFT`;
      }
    } else if (evt.type === 'plane_switched') {
      audio.playSwapPlane();
      selectedPlane = evt.planeId;
      syncActivePlayerRig();
      syncStartModalUi();
      showFlightToast(`ACTIVE CRAFT · ${evt.name}`, '', 1.4);
    } else if (evt.type === 'boss_spawned') {
      audio.playBossHorn();
      showFlightToast('DREADNOUGHT LEVIATHAN APPROACHING!', 'boss', 2.8);
    } else if (evt.type === 'boss_turret_destroyed') {
      showFlightToast(
        evt.remaining > 0 ? `FLAK BATTERY DOWN · ${evt.remaining} LEFT` : 'ALL TURRETS DOWN · HULL EXPOSED!',
        'warn',
        1.8
      );
    } else if (evt.type === 'boss_destroyed') {
      audio.playVictory();
      shakeIntensity = 1.0;
      showFlightToast('DREADNOUGHT LEVIATHAN SUNK!', 'clear', 2.6);
    } else if (evt.type === 'wave_spawned') {
      if (evt.wave > 1) {
        showFlightToast(`WAVE ${evt.wave} INBOUND!`, 'warn', 1.8);
      }
    } else if (evt.type === 'sortie_finished') {
      handleSortieFinished(evt);
    }
  },
});

const _tmpDistV = new THREE.Vector3();

function syncActivePlayerRig() {
  for (const id of Object.keys(playerRigs)) {
    playerRigs[id].root.visible = id === selectedPlane;
  }
  const spec = PLANE_BY_ID[selectedPlane] || PLANE_BY_ID['wasp-07'];
  if (hudPlaneTagEl) hudPlaneTagEl.textContent = `${spec.shortName} · [C] SWAP`;
  if (btnMobSpecialLabelEl) {
    btnMobSpecialLabelEl.textContent =
      spec.specialId === 'shockwave' ? 'BOMB' : spec.specialId === 'overdrive' ? 'DRIVE' : 'SWARM';
  }
}

function syncFxUi() {
  let count = 0;
  for (let i = 0; i < FX_LAYER_IDS.length; i += 1) {
    if (fxState[FX_LAYER_IDS[i]]) count += 1;
  }
  if (fxCountEl) fxCountEl.textContent = `${count}/${FX_LAYER_IDS.length}`;
  for (let i = 0; i < fxCheckboxes.length; i += 1) {
    const cb = fxCheckboxes[i];
    const id = cb.dataset.fxLayer;
    if (id in fxState) cb.checked = Boolean(fxState[id]);
  }
}

function applyAllFx() {
  env.setSkyVisible(fxState.hdri);
  scene.environment = env.envMap;
  scene.environmentIntensity = fxState.hdri ? 1.08 : 0;
  if (scene.fog) {
    scene.fog.density = fxState.hdri ? 0.00032 : 0;
  }

  shadowRig.setEnabled(fxState.shadows);
  world.setWorldFx({
    noise: fxState.noise,
    normals: fxState.normals,
    roughness: fxState.roughness,
    hdri: fxState.hdri,
    shadows: fxState.shadows,
    planar: fxState.planar,
    particles: fxState.particles,
  });
  setWarplanePbrState({
    normals: fxState.normals,
    roughness: fxState.roughness,
  });
  bossRig.setShadows(fxState.shadows);

  planarManager.setEnabled(fxState.planar);
  tireVfx.setEnabled(fxState.particles);
  combatVfxGroup.visible = fxState.particles;

  postPipeline.setSsaoEnabled(fxState.postfx);
  postPipeline.setFxaaEnabled(fxState.postfx);
  postPipeline.setBloomEnabled(fxState.postfx);
  postPipeline.setMotionEnabled(fxState.postfx);
  postPipeline.setColorGradingEnabled(fxState.postfx);
  postPipeline.setSunShaftsEnabled(fxState.postfx && fxState.hdri);
  postPipeline.setAerialPerspective({
    strength: fxState.postfx && fxState.hdri ? 0.14 : 0.0,
    color: 0xdca07c,
    start: 280,
    end: 1750,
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

function syncAudioUi() {
  const m = audio.isMuted();
  if (btnAudio) btnAudio.setAttribute('aria-pressed', String(m));
  if (iconSndOn) iconSndOn.hidden = m;
  if (iconSndOff) iconSndOff.hidden = !m;
}

function syncQualityUi() {
  if (btnQuality) btnQuality.textContent = String(activeTier || 'ultra').toUpperCase();
}

function syncStartModalUi() {
  if (modePillsEl) {
    modePillsEl.querySelectorAll('.mode-pill[data-mode]').forEach((el) => {
      const active = el.dataset.mode === selectedMode;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-checked', String(active));
    });
  }
  if (modeTaglineEl && MODES[selectedMode]) {
    modeTaglineEl.textContent = MODES[selectedMode].tagline;
  }
  if (planeGridEl) {
    planeGridEl.querySelectorAll('.plane-card[data-plane]').forEach((el) => {
      const active = el.dataset.plane === selectedPlane;
      el.classList.toggle('is-active', active);
      el.setAttribute('aria-checked', String(active));
    });
  }
  const spec = PLANE_BY_ID[selectedPlane] || PLANE_BY_ID['wasp-07'];
  if (planeTaglineEl) planeTaglineEl.textContent = spec.tagline;
  if (plnStatSpdEl) plnStatSpdEl.style.width = `${spec.stats.speed}%`;
  if (plnValSpdEl) plnValSpdEl.textContent = String(spec.stats.speed);
  if (plnStatArmEl) plnStatArmEl.style.width = `${spec.stats.armor}%`;
  if (plnValArmEl) plnValArmEl.textContent = String(spec.stats.armor);
  if (plnStatFpwEl) plnStatFpwEl.style.width = `${spec.stats.firepower}%`;
  if (plnValFpwEl) plnValFpwEl.textContent = String(spec.stats.firepower);

  if (readyBestScoreEl) readyBestScoreEl.textContent = String(saveData.bestScore || 0);
  if (readyTotalKillsEl) readyTotalKillsEl.textContent = String(saveData.totalKills || 0);
  if (readyStructuresEl) readyStructuresEl.textContent = String(saveData.structuresDestroyed || 0);
  if (readyBossesEl) readyBossesEl.textContent = String(saveData.bossesSunk || 0);
}

function setModalPhase(nextPhase) {
  phase = nextPhase;
  document.body.classList.toggle('modal-open', phase !== 'playing');
  if (phase !== 'playing') {
    document.body.classList.remove('plane-lost');
    if (planeLostBannerEl) planeLostBannerEl.hidden = true;
  }
  if (startModalEl) startModalEl.hidden = phase !== 'ready';
  if (pauseModalEl) pauseModalEl.hidden = phase !== 'paused';
  if (finishModalEl) finishModalEl.hidden = phase !== 'finish';
  if (btnRestart) btnRestart.hidden = phase === 'ready';
  if (btnPause) btnPause.hidden = phase !== 'playing';
  audio.setPaused(phase === 'paused');
}

function selectMode(modeId) {
  if (!VALID_MODES.includes(modeId)) return selectedMode;
  selectedMode = modeId;
  saveData = storage.savePrefs({ selectedMode });
  syncStartModalUi();
  return selectedMode;
}

function switchPlane(planeArg) {
  const spec = sim.switchPlane(planeArg);
  selectedPlane = spec.id;
  saveData = storage.savePrefs({ selectedPlane });
  syncActivePlayerRig();
  syncStartModalUi();
  return selectedPlane;
}

function setQuality(tier) {
  const norm = typeof tier === 'string' ? tier.toLowerCase() : 'ultra';
  activeTier = QUALITY_CYCLE.includes(norm) ? norm : 'ultra';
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

function resetVisualPools() {
  for (let i = 0; i < explosionPool.length; i += 1) {
    explosionPool[i].active = false;
    explosionPool[i].group.visible = false;
  }
  for (let i = 0; i < explosionLights.length; i += 1) {
    explosionLights[i].age = explosionLights[i].duration;
    explosionLights[i].light.intensity = 0;
  }
  for (let i = 0; i < darkSmokePool.length; i += 1) {
    darkSmokePool[i].active = false;
    darkSmokePool[i].sprite.visible = false;
  }
  trailBeads.count = 0;
  trailBeadInst.count = 0;
  tracerInst.count = 0;
  rocketInst.count = 0;
  shockRingInst.count = 0;
  world.clearWreckage();
  tireVfx.clear();
  for (let i = 0; i < lockDiamondEls.length; i += 1) {
    lockDiamondEls[i].el.hidden = true;
  }
  if (impactLayerEl) {
    impactLayerEl.querySelectorAll('.impact-pop').forEach((el) => el.remove());
  }
}

function startSortie(modeArg, planeArg) {
  audio.unlock();
  if (modeArg && VALID_MODES.includes(modeArg)) selectedMode = modeArg;
  if (planeArg && VALID_PLANES.includes(planeArg)) selectedPlane = planeArg;
  saveData = storage.savePrefs({ selectedMode, selectedPlane });
  syncStartModalUi();
  syncActivePlayerRig();
  clearInputs();
  resetVisualPools();
  setModalPhase('playing');
  const snap = sim.startSortie(selectedMode, selectedPlane);
  applyAllFx();
  cameraSnapped = false;
  syncSceneMeshes(snap, 0.016);
  updateCamera(0.016, snap);
  updateHud(snap, 0);
  drawRadar(snap);
  showFlightToast(`${snap.mode.title} · LAUNCHED`, '', 2.2);
  return getQaState();
}

function pauseSortie() {
  if (phase !== 'playing') return;
  clearInputs();
  setModalPhase('paused');
  if (pauseSubEl) {
    const snap = sim.getSnapshot();
    pauseSubEl.textContent = `${snap.mode.title} · Wave ${snap.wave} · Score ${snap.score}. Resume flight or return to Sky-Dock Hangar.`;
  }
}

function resumeSortie() {
  if (phase !== 'paused') return;
  audio.unlock();
  setModalPhase('playing');
}

function returnToHangar() {
  clearInputs();
  resetVisualPools();
  setModalPhase('ready');
  sim.stepShowcase(0.016, elapsedTime);
  cameraSnapped = false;
  syncStartModalUi();
  return getQaState();
}

function handleSortieFinished(res) {
  clearInputs();
  setModalPhase('finish');
  if (res.victory) audio.playVictory();
  saveData = storage.recordSortie({
    score: res.score,
    kills: res.kills,
    structuresDestroyed: res.structuresDestroyed,
    bossesSunk: res.bossesSunk,
    highestCombo: res.highestCombo,
    victory: res.victory,
    plane: selectedPlane,
    mode: res.modeId,
  });
  syncStartModalUi();

  if (finishKickerEl) finishKickerEl.textContent = res.victory ? 'SORTIE VICTORY' : 'SQUADRON LOST';
  if (finishTitleEl) finishTitleEl.textContent = res.victory ? 'SKIES CLEARED' : 'AIRFRAME DOWN';
  if (finishSubEl) finishSubEl.textContent = res.reason || 'Sortie concluded over the Sky-Archipelago.';
  if (finishScoreEl) finishScoreEl.textContent = String(res.score);
  if (finishKillsEl) finishKillsEl.textContent = String(res.kills);
  if (finishStructuresEl) finishStructuresEl.textContent = String(res.structuresDestroyed);
  if (finishComboEl) finishComboEl.textContent = `×${Math.max(1, res.highestCombo)}`;
  if (finishBestScoreEl) finishBestScoreEl.textContent = String(saveData.bestScore || res.score);
}

const keyState = {
  up: false,
  down: false,
  left: false,
  right: false,
  fire: false,
  boost: false,
  special: false,
  rollLeft: false,
  rollRight: false,
  pursue: false,
};
const touchState = {
  up: false,
  down: false,
  left: false,
  right: false,
  fire: false,
  boost: false,
  special: false,
  roll: false,
};
let mouseFireHeld = false;
let mouseSpecialHeld = false;
let rollToggleDir = 1;

function clearInputs() {
  for (const k of Object.keys(keyState)) keyState[k] = false;
  for (const k of Object.keys(touchState)) touchState[k] = false;
  mouseFireHeld = false;
  mouseSpecialHeld = false;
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
  let yaw = (keyState.right ? 1 : 0) - (keyState.left ? 1 : 0);
  let pitch = (keyState.up ? 1 : 0) - (keyState.down ? 1 : 0);

  if (dpad && dpad.active) {
    yaw = clamp(dpad.x, -1, 1);
    pitch = clamp(-dpad.y, -1, 1);
  } else if (yaw === 0 && pitch === 0) {
    yaw = (touchState.right ? 1 : 0) - (touchState.left ? 1 : 0);
    pitch = (touchState.up ? 1 : 0) - (touchState.down ? 1 : 0);
  }

  return {
    yaw,
    pitch,
    fire: keyState.fire || mouseFireHeld || touchState.fire,
    boost: keyState.boost || touchState.boost,
    special: keyState.special || mouseSpecialHeld || touchState.special,
    rollLeft: keyState.rollLeft || (touchState.roll && rollToggleDir < 0),
    rollRight: keyState.rollRight || (touchState.roll && rollToggleDir > 0),
    pursue: keyState.pursue,
  };
}

function bindHoldTouch(id, prop, onDown = null) {
  const btn = document.getElementById(id);
  if (!btn) return;
  const down = (e) => {
    if (e && e.cancelable) e.preventDefault();
    audio.unlock();
    touchState[prop] = true;
    btn.classList.add('is-pressed');
    if (onDown) onDown();
  };
  const up = (e) => {
    if (e && e.cancelable) e.preventDefault();
    touchState[prop] = false;
    btn.classList.remove('is-pressed');
  };
  btn.addEventListener('pointerdown', down);
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  btn.addEventListener('lostpointercapture', up);
}

bindHoldTouch('btn-mob-up', 'up');
bindHoldTouch('btn-mob-down', 'down');
bindHoldTouch('btn-mob-left', 'left');
bindHoldTouch('btn-mob-right', 'right');
bindHoldTouch('btn-mob-fire', 'fire');
bindHoldTouch('btn-mob-boost', 'boost');
bindHoldTouch('btn-mob-special', 'special');
bindHoldTouch('btn-mob-roll', 'roll', () => {
  rollToggleDir = -rollToggleDir;
});

if (canvas) {
  canvas.addEventListener('pointerdown', (e) => {
    if (phase !== 'playing' || e.pointerType === 'touch') return;
    audio.unlock();
    if (e.button === 0) mouseFireHeld = true;
    else if (e.button === 2) mouseSpecialHeld = true;
  });
  window.addEventListener('pointerup', (e) => {
    if (e.button === 0) mouseFireHeld = false;
    else if (e.button === 2) mouseSpecialHeld = false;
  });
  canvas.addEventListener('contextmenu', (e) => {
    if (phase === 'playing') e.preventDefault();
  });
}

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (
    phase === 'playing' &&
    (code === 'Space' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight')
  ) {
    e.preventDefault();
  }

  if (code === 'KeyW' || code === 'ArrowUp') keyState.up = true;
  else if (code === 'KeyS' || code === 'ArrowDown') keyState.down = true;
  else if (code === 'KeyA' || code === 'ArrowLeft') keyState.left = true;
  else if (code === 'KeyD' || code === 'ArrowRight') keyState.right = true;
  else if (code === 'Space') {
    audio.unlock();
    keyState.fire = true;
  } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
    audio.unlock();
    keyState.boost = true;
  } else if (code === 'KeyX') {
    audio.unlock();
    keyState.special = true;
  } else if (code === 'KeyQ') {
    audio.unlock();
    keyState.rollLeft = true;
  } else if (code === 'KeyE') {
    audio.unlock();
    keyState.rollRight = true;
  } else if (code === 'KeyF') {
    keyState.pursue = true;
  } else if (code === 'KeyC' && !e.repeat) {
    audio.unlock();
    switchPlane();
  } else if (code === 'KeyM' && !e.repeat) {
    const nextMuted = audio.toggleMute();
    saveData = storage.savePrefs({ muted: nextMuted });
    syncAudioUi();
  } else if ((code === 'KeyP' || code === 'Escape') && !e.repeat) {
    if (phase === 'playing') pauseSortie();
    else if (phase === 'paused') resumeSortie();
  } else if (code === 'Enter' && !e.repeat && phase === 'ready') {
    startSortie();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'KeyW' || code === 'ArrowUp') keyState.up = false;
  else if (code === 'KeyS' || code === 'ArrowDown') keyState.down = false;
  else if (code === 'KeyA' || code === 'ArrowLeft') keyState.left = false;
  else if (code === 'KeyD' || code === 'ArrowRight') keyState.right = false;
  else if (code === 'Space') keyState.fire = false;
  else if (code === 'ShiftLeft' || code === 'ShiftRight') keyState.boost = false;
  else if (code === 'KeyX') keyState.special = false;
  else if (code === 'KeyQ') keyState.rollLeft = false;
  else if (code === 'KeyE') keyState.rollRight = false;
  else if (code === 'KeyF') keyState.pursue = false;
});

if (btnHub) {
  btnHub.addEventListener('click', (e) => {
    if (window.parent && window.parent !== window && typeof window.parent.postMessage === 'function') {
      e.preventDefault();
      window.parent.postMessage({ type: 'GAMESPARK_EXIT_TO_HUB', gameId: 'skybreakers-armada' }, '*');
    }
  });
}

if (modePillsEl) {
  modePillsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.mode-pill[data-mode]');
    if (!btn) return;
    audio.unlock();
    selectMode(btn.dataset.mode);
  });
}

if (planeGridEl) {
  planeGridEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.plane-card[data-plane]');
    if (!btn) return;
    audio.unlock();
    switchPlane(btn.dataset.plane);
  });
}

if (hudPlaneTagEl) {
  hudPlaneTagEl.addEventListener('click', () => {
    audio.unlock();
    switchPlane();
  });
}

if (btnStart) btnStart.addEventListener('click', () => startSortie());
if (btnPause) btnPause.addEventListener('click', () => pauseSortie());
if (btnResume) btnResume.addEventListener('click', () => resumeSortie());
if (btnRestart) btnRestart.addEventListener('click', () => startSortie());
if (btnPauseRestart) btnPauseRestart.addEventListener('click', () => startSortie());
if (btnPauseMenu) btnPauseMenu.addEventListener('click', () => returnToHangar());
if (btnFinishRestart) btnFinishRestart.addEventListener('click', () => startSortie());
if (btnFinishMenu) btnFinishMenu.addEventListener('click', () => returnToHangar());

if (btnAudio) {
  btnAudio.addEventListener('click', () => {
    audio.unlock();
    const nextMuted = audio.toggleMute();
    saveData = storage.savePrefs({ muted: nextMuted });
    syncAudioUi();
  });
}

if (btnQuality) {
  btnQuality.addEventListener('click', () => {
    audio.unlock();
    const idx = QUALITY_CYCLE.indexOf(activeTier);
    setQuality(QUALITY_CYCLE[(idx + 1) % QUALITY_CYCLE.length]);
  });
}

if (fxToggleBtn && fxPanelEl) {
  fxToggleBtn.addEventListener('click', () => {
    const open = fxPanelEl.hidden;
    fxPanelEl.hidden = !open;
    fxToggleBtn.setAttribute('aria-expanded', String(open));
  });
}
if (btnFxAllOn) btnFxAllOn.addEventListener('click', () => setFxAll(true));
if (btnFxAllOff) btnFxAllOff.addEventListener('click', () => setFxAll(false));
for (let i = 0; i < fxCheckboxes.length; i += 1) {
  const cb = fxCheckboxes[i];
  cb.addEventListener('change', () => {
    const id = cb.dataset.fxLayer;
    if (id in fxState) setFxLayer(id, cb.checked);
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
    if (phase === 'playing') pauseSortie();
    else audio.setPaused(true);
  } else if (phase !== 'paused') {
    audio.setPaused(false);
  }
});

const _m4 = new THREE.Matrix4();
const _vPos = new THREE.Vector3();
const _vScale = new THREE.Vector3();
const _qRot = new THREE.Quaternion();
const _dir = new THREE.Vector3();
const _fwd = new THREE.Vector3(0, 0, 1);
const _col = new THREE.Color();
const _sortedEnemies = [];

function getEnemyRigFor(enemy) {
  if (enemyRigMap.has(enemy.id)) return enemyRigMap.get(enemy.id);
  const pool = enemyRigPools[enemy.type] || enemyRigPools.hunter;
  for (let i = 0; i < pool.length; i += 1) {
    if (!pool[i].inUse) {
      pool[i].inUse = true;
      enemyRigMap.set(enemy.id, pool[i]);
      return pool[i];
    }
  }
  return null;
}

function syncSceneMeshes(snap, dt) {
  const p = snap.player;
  playerAnchor.position.copy(p.pos);
  playerAnchor.quaternion.copy(p.quat);

  const activeRig = playerRigs[snap.planeId] || playerRigs['wasp-07'];
  const speedRatio = clamp((p.speed - 34) / 60, 0, 1.2);
  activeRig.updateVisuals({
    dt,
    time: elapsedTime,
    speedRatio,
    boosting: p.boosting,
    overdrive: p.overdriveTimer > 0,
    firing: p.firing,
    barrelRollAngle: p.barrelRollAngle,
    particlesOn: fxState.particles,
    shadowsOn: fxState.shadows,
    hitFlash: p.hitFlash,
    altitude: p.pos.y,
  });

  if (fxState.particles) {
    thrusterLight.position.copy(p.pos).addScaledVector(p.forward, -3.4);
    thrusterLight.intensity = p.boosting || p.overdriveTimer > 0 ? 18 : 7.5;
  } else {
    thrusterLight.intensity = 0;
  }

  const aliveIds = new Set();
  _sortedEnemies.length = 0;
  for (let i = 0; i < snap.enemies.length; i += 1) {
    const e = snap.enemies[i];
    if (!e.alive) continue;
    aliveIds.add(e.id);
    _sortedEnemies.push({ e, d: e.pos.distanceTo(p.pos) });
  }
  for (const [id, rig] of enemyRigMap.entries()) {
    if (!aliveIds.has(id)) {
      rig.root.visible = false;
      rig.setCastShadow(false);
      rig.inUse = false;
      enemyRigMap.delete(id);
    }
  }
  _sortedEnemies.sort((a, b) => a.d - b.d);
  for (let i = 0; i < _sortedEnemies.length; i += 1) {
    const { e } = _sortedEnemies[i];
    const rig = getEnemyRigFor(e);
    if (!rig) continue;
    rig.root.visible = true;
    rig.root.position.copy(e.pos);
    rig.root.quaternion.copy(e.quat);
    rig.setCastShadow(fxState.shadows && i < 2);
    rig.updateVisuals({ dt, time: elapsedTime, hitFlash: e.hitFlash, particlesOn: fxState.particles });
  }

  if (snap.boss && snap.boss.alive) {
    bossRig.root.visible = true;
    bossRig.root.position.copy(snap.boss.pos);
    bossRig.root.quaternion.copy(snap.boss.quat);
    bossRig.updateVisuals({
      dt,
      time: elapsedTime,
      turrets: snap.boss.turrets,
      hitFlash: snap.boss.hitFlash,
      particlesOn: fxState.particles,
    });
  } else {
    bossRig.root.visible = false;
  }

  world.syncDestructibles(snap.destructibles, elapsedTime);

  let tc = 0;
  for (let i = 0; i < snap.projectiles.length && tc < MAX_TRACERS; i += 1) {
    const pr = snap.projectiles[i];
    _dir.copy(pr.vel).normalize();
    _qRot.setFromUnitVectors(_fwd, _dir);
    _vScale.set(1, 1, pr.team === 'player' ? 1.15 : 0.9);
    _m4.compose(pr.pos, _qRot, _vScale);
    tracerInst.setMatrixAt(tc, _m4);
    _col.setHex(pr.color || 0xffcf52);
    tracerInst.setColorAt(tc, _col);
    tc += 1;
  }
  tracerInst.count = tc;
  if (tc > 0) {
    tracerInst.instanceMatrix.needsUpdate = true;
    if (tracerInst.instanceColor) tracerInst.instanceColor.needsUpdate = true;
  }

  let rc = 0;
  for (let i = 0; i < snap.rockets.length && rc < MAX_ROCKETS; i += 1) {
    const rk = snap.rockets[i];
    _dir.copy(rk.vel).normalize();
    _qRot.setFromUnitVectors(_fwd, _dir);
    _vScale.set(1, 1, 1);
    _m4.compose(rk.pos, _qRot, _vScale);
    rocketInst.setMatrixAt(rc, _m4);
    rc += 1;

    if (fxState.particles) {
      const sp = rk.age * 28 + rk.spiralPhase;
      const sx = Math.cos(sp) * 0.42;
      const sy = Math.sin(sp) * 0.42;
      for (let b = 0; b < 3; b += 1) {
        const back = 1.4 + b * 0.85;
        spawnRocketTrailBead(
          rk.pos.x - _dir.x * back + sx * (0.45 + b * 0.22),
          rk.pos.y - _dir.y * back + sy * (0.45 + b * 0.22),
          rk.pos.z - _dir.z * back,
          0.38,
          0.86,
          0.68
        );
      }
      spawnDarkSmoke(
        rk.pos.x - _dir.x * 2.4 + sx,
        rk.pos.y - _dir.y * 2.4 + sy,
        rk.pos.z - _dir.z * 2.4,
        (Math.random() - 0.5) * 1.4,
        (Math.random() - 0.5) * 1.4,
        (Math.random() - 0.5) * 1.4,
        0.55,
        1.6,
        0.52,
        0.30,
        0xffc864
      );
    }
  }
  rocketInst.count = rc;
  if (rc > 0) rocketInst.instanceMatrix.needsUpdate = true;

  let sc = 0;
  for (let i = 0; i < snap.shockwaves.length && sc < 16; i += 1) {
    const sw = snap.shockwaves[i];
    const u = clamp(sw.age / sw.duration, 0, 1);
    const rad = Math.max(2, Math.pow(u, 0.55) * sw.maxRadius);
    _vPos.set(sw.x, sw.y, sw.z);
    _vScale.set(rad, rad, 1);
    _m4.compose(_vPos, camera.quaternion, _vScale);
    shockRingInst.setMatrixAt(sc, _m4);
    const fade = Math.pow(1 - u, 1.3);
    _col.setRGB(0.35 * fade + 0.2, 1.15 * fade, 1.45 * fade);
    shockRingInst.setColorAt(sc, _col);
    sc += 1;
  }
  shockRingInst.count = sc;
  if (sc > 0) {
    shockRingInst.instanceMatrix.needsUpdate = true;
    if (shockRingInst.instanceColor) shockRingInst.instanceColor.needsUpdate = true;
  }
}

const camTargetPos = new THREE.Vector3();
const camTargetLook = new THREE.Vector3();
const camCurrentLook = new THREE.Vector3();
const camUpCur = new THREE.Vector3(0, 1, 0);
const camUpTarget = new THREE.Vector3(0, 1, 0);
const shadowTargetVec = new THREE.Vector3();

function updateCamera(dt, snap) {
  const p = snap.player;
  const sx = shakeIntensity > 0.01 ? Math.sin(elapsedTime * 72) * 0.95 * shakeIntensity : 0;
  const sy = shakeIntensity > 0.01 ? Math.cos(elapsedTime * 86) * 0.85 * shakeIntensity : 0;

  if (phase === 'ready') {
    const sideShift = (worldEl?.clientWidth || window.innerWidth) >= 760 ? -5.8 : -1.4;
    camTargetPos
      .copy(p.pos)
      .addScaledVector(p.forward, -12.6)
      .addScaledVector(p.up, 3.8)
      .addScaledVector(p.right, sideShift + 1.8);
    camTargetLook
      .copy(p.pos)
      .addScaledVector(p.forward, 16)
      .addScaledVector(p.right, sideShift * 0.72)
      .addScaledVector(p.up, -0.6);
    camUpTarget.set(0, 1, 0);
    camera.fov = 56;
  } else {
    const boostPull = p.boosting || p.overdriveTimer > 0 ? 2.4 : 0;
    camTargetPos
      .copy(p.pos)
      .addScaledVector(p.forward, -(14.2 + boostPull))
      .addScaledVector(p.up, 4.4)
      .addScaledVector(p.right, sx);
    camTargetPos.y += sy;
    camTargetPos.y = Math.max(4.2, camTargetPos.y);

    camTargetLook
      .copy(p.pos)
      .addScaledVector(p.forward, 42)
      .addScaledVector(p.up, 1.4);

    camUpTarget.set(0, 1, 0).addScaledVector(p.right, -p.bank * 0.24).normalize();
    const targetFov =
      p.overdriveTimer > 0 ? 70 : p.boosting ? 67 : p.barrelRollTimer > 0 ? 64 : 58;
    camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-7.5 * dt));
  }

  if (!cameraSnapped) {
    camera.position.copy(camTargetPos);
    camCurrentLook.copy(camTargetLook);
    camUpCur.copy(camUpTarget);
    cameraSnapped = true;
  } else {
    const alpha = 1 - Math.exp(-9.5 * dt);
    camera.position.lerp(camTargetPos, alpha);
    camCurrentLook.lerp(camTargetLook, 1 - Math.exp(-12.5 * dt));
    camUpCur.lerp(camUpTarget, 1 - Math.exp(-7.0 * dt)).normalize();
  }

  camera.up.copy(camUpCur);
  camera.lookAt(camCurrentLook);
  camera.updateProjectionMatrix();

  shadowTargetVec.copy(p.pos);
  shadowRig.updateTarget(shadowTargetVec, p.forward, 48);
}

function updateHud(snap, dt) {
  const p = snap.player;
  const spec = snap.planeSpec;

  const hullPct = clamp((p.hull / Math.max(1, p.maxHull)) * 100, 0, 100);
  if (hudHullFillEl) {
    hudHullFillEl.style.width = `${hullPct.toFixed(1)}%`;
    hudHullFillEl.classList.toggle('is-warn', hullPct <= 55 && hullPct > 28);
    hudHullFillEl.classList.toggle('is-low', hullPct <= 28);
  }
  if (hudHullValEl) hudHullValEl.textContent = String(Math.ceil(p.hull));

  if (hudReserveEl) {
    const icons = hudReserveEl.querySelectorAll('.reserve-icon');
    for (let i = 0; i < icons.length; i += 1) {
      icons[i].classList.toggle('is-used', i >= p.reserves);
    }
  }
  if (hudFoesEl) {
    const foeCount = snap.aliveEnemyCount + (snap.boss && snap.boss.alive ? 1 : 0);
    hudFoesEl.textContent = `FOES ${String(foeCount).padStart(2, '0')}`;
  }

  if (hudObjNumEl) hudObjNumEl.textContent = snap.mode.num;
  if (hudObjTitleEl) hudObjTitleEl.textContent = snap.mode.title;
  if (hudObjProgEl) {
    hudObjProgEl.textContent =
      snap.modeId === 'endless'
        ? `${snap.kills} KILLS`
        : `${snap.objectiveCurrent}/${snap.objectiveTarget}`;
  }
  if (hudWaveEl) {
    hudWaveEl.textContent =
      snap.modeId === 'patrol'
        ? `WAVE ${snap.wave}/${snap.totalWaves}`
        : snap.modeId === 'boss'
          ? 'FLAGSHIP SHOWDOWN'
          : snap.modeId === 'siege'
            ? `TARGETS LEFT ${Math.max(0, snap.objectiveTarget - snap.objectiveCurrent)}`
            : `WAVE ${snap.wave}`;
  }

  if (hudRammerWarnEl) {
    const warn = snap.rammerWarning && snap.rammerWarning.active;
    hudRammerWarnEl.hidden = !warn;
    if (warn) {
      hudRammerWarnEl.textContent = `RAMMER ${snap.rammerWarning.side} · Q or E`;
    }
  }

  if (bossHudEl) {
    const hasBoss = Boolean(snap.boss && snap.boss.alive);
    bossHudEl.hidden = !hasBoss;
    if (hasBoss) {
      if (bossNameEl) bossNameEl.textContent = snap.boss.name;
      if (bossTurretsEl) bossTurretsEl.textContent = `${snap.bossTurretsAlive} TURRETS`;
      if (bossHpFillEl) {
        const bp = clamp((snap.boss.hp / Math.max(1, snap.boss.maxHp)) * 100, 0, 100);
        bossHpFillEl.style.width = `${bp.toFixed(1)}%`;
      }
    }
  }

  if (hudScoreEl) hudScoreEl.textContent = String(Math.floor(snap.score)).padStart(6, '0');
  if (hudComboEl) {
    hudComboEl.hidden = snap.combo < 2;
    if (snap.combo >= 2) hudComboEl.textContent = `×${snap.combo} COMBO`;
  }

  if (hudSpeedEl) hudSpeedEl.textContent = String(p.speedKmh);
  if (hudBoostFillEl) hudBoostFillEl.style.width = `${clamp(p.boost, 0, 100).toFixed(1)}%`;
  if (hudGunsFillEl) {
    hudGunsFillEl.style.width = `${clamp(p.gunHeat * 100, 0, 100).toFixed(1)}%`;
    hudGunsFillEl.classList.toggle('is-overheat', p.gunOverheated);
  }

  const spReady = p.specialCooldown <= 0;
  const spRatio = spReady ? 1 : clamp(1 - p.specialCooldown / Math.max(0.1, p.specialMaxCooldown), 0, 1);
  if (hudSpecialEl) hudSpecialEl.classList.toggle('is-ready', spReady);
  if (hudSpecialFillEl) hudSpecialFillEl.style.width = `${(spRatio * 100).toFixed(1)}%`;
  if (hudSpecialLabelEl) {
    if (p.overdriveTimer > 0) {
      hudSpecialLabelEl.textContent = `OVERDRIVE · ${p.overdriveTimer.toFixed(1)}S`;
    } else if (spReady) {
      const lockSuffix =
        spec.specialId === 'swarm' && snap.swarmLocks.length > 0
          ? ` (${snap.swarmLocks.length} LOCKS)`
          : ' · READY';
      hudSpecialLabelEl.textContent = `${spec.specialLabel}${lockSuffix}`;
    } else {
      hudSpecialLabelEl.textContent = `${spec.specialName} · ${p.specialCooldown.toFixed(1)}S`;
    }
  }

  if (hudPursueEl) {
    hudPursueEl.classList.toggle('is-active', p.pursueActive);
    hudPursueEl.textContent = p.pursueActive ? 'PURSUING TARGET' : 'HOLD F · PURSUE';
  }

  if (p.planeLostTimer <= 0 && document.body.classList.contains('plane-lost')) {
    document.body.classList.remove('plane-lost');
    if (planeLostBannerEl) planeLostBannerEl.hidden = true;
  }

  if (toastTimer > 0) {
    toastTimer = Math.max(0, toastTimer - dt);
    if (toastTimer <= 0 && flightToastEl) flightToastEl.classList.add('is-hidden');
  }
  if (damageFlashTimer > 0) {
    damageFlashTimer = Math.max(0, damageFlashTimer - dt);
    if (damageFlashTimer <= 0) document.body.classList.remove('damage-flash');
  }

  if (snap.swarmLocks.length > lastLockCount && phase === 'playing' && spec.specialId === 'swarm') {
    audio.playSwarmLock();
  }
  lastLockCount = snap.swarmLocks.length;

  for (let i = 0; i < lockDiamondEls.length; i += 1) {
    const slot = lockDiamondEls[i];
    if (phase !== 'playing' || i >= snap.swarmLocks.length) {
      slot.el.hidden = true;
      continue;
    }
    const lk = snap.swarmLocks[i];
    const pt = projectToStage(lk.pos.x, lk.pos.y, lk.pos.z);
    if (!pt) {
      slot.el.hidden = true;
      continue;
    }
    slot.el.hidden = false;
    slot.el.style.left = `${pt.x.toFixed(1)}px`;
    slot.el.style.top = `${pt.y.toFixed(1)}px`;
    slot.el.classList.toggle('is-rammer', lk.label === 'RAMMER');
    slot.el.classList.toggle('is-boss', lk.kind === 'boss_turret' || lk.kind === 'boss_hull');
    slot.lbl.textContent = `${lk.label} ${lk.dist}M`;
  }
}

function drawRadar(snap) {
  if (!radarCtx || !radarCanvas) return;
  const w = radarCanvas.width;
  const h = radarCanvas.height;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const rad = Math.min(cx, cy) - 4;
  const range = 420;

  radarCtx.clearRect(0, 0, w, h);

  const bg = radarCtx.createRadialGradient(cx, cy, 4, cx, cy, rad);
  bg.addColorStop(0, 'rgba(8, 66, 56, 0.94)');
  bg.addColorStop(1, 'rgba(4, 22, 26, 0.98)');
  radarCtx.fillStyle = bg;
  radarCtx.beginPath();
  radarCtx.arc(cx, cy, rad, 0, Math.PI * 2);
  radarCtx.fill();

  radarCtx.strokeStyle = 'rgba(52, 211, 153, 0.28)';
  radarCtx.lineWidth = 1;
  for (let r = 1; r <= 3; r += 1) {
    radarCtx.beginPath();
    radarCtx.arc(cx, cy, (rad * r) / 3, 0, Math.PI * 2);
    radarCtx.stroke();
  }
  radarCtx.beginPath();
  radarCtx.moveTo(cx - rad, cy);
  radarCtx.lineTo(cx + rad, cy);
  radarCtx.moveTo(cx, cy - rad);
  radarCtx.lineTo(cx, cy + rad);
  radarCtx.stroke();

  const sweepA = (elapsedTime * 2.6) % (Math.PI * 2) - Math.PI * 0.5;
  radarCtx.fillStyle = 'rgba(52, 211, 153, 0.16)';
  radarCtx.beginPath();
  radarCtx.moveTo(cx, cy);
  radarCtx.arc(cx, cy, rad, sweepA - 0.5, sweepA);
  radarCtx.closePath();
  radarCtx.fill();

  radarCtx.strokeStyle = 'rgba(110, 231, 183, 0.8)';
  radarCtx.lineWidth = 1.5;
  radarCtx.beginPath();
  radarCtx.moveTo(cx, cy);
  radarCtx.lineTo(cx + Math.cos(sweepA) * rad, cy + Math.sin(sweepA) * rad);
  radarCtx.stroke();

  const p = snap.player;
  const cosH = Math.cos(p.yaw);
  const sinH = Math.sin(p.yaw);
  const toRadar = (wx, wz) => {
    const dx = wx - p.pos.x;
    const dz = wz - p.pos.z;
    const rx = dx * cosH - dz * sinH;
    const rz = dx * sinH + dz * cosH;
    return { x: cx + (rx / range) * rad, y: cy + (rz / range) * rad };
  };

  radarCtx.save();
  radarCtx.beginPath();
  radarCtx.arc(cx, cy, rad - 1, 0, Math.PI * 2);
  radarCtx.clip();

  radarCtx.fillStyle = 'rgba(16, 185, 129, 0.24)';
  for (let i = 0; i < world.islands.length; i += 1) {
    const isl = world.islands[i];
    const pt = toRadar(isl.x, isl.z);
    radarCtx.beginPath();
    radarCtx.arc(pt.x, pt.y, Math.max(3, (isl.radius / range) * rad), 0, Math.PI * 2);
    radarCtx.fill();
  }

  for (let i = 0; i < snap.destructibles.length; i += 1) {
    const d = snap.destructibles[i];
    if (!d.alive) continue;
    const pt = toRadar(d.pos.x, d.pos.z);
    radarCtx.fillStyle = d.kind === 'mine' ? '#fb7185' : '#fbbf24';
    radarCtx.fillRect(pt.x - 1.8, pt.y - 1.8, 3.6, 3.6);
  }

  if (snap.boss && snap.boss.alive) {
    const bp = toRadar(snap.boss.pos.x, snap.boss.pos.z);
    radarCtx.fillStyle = '#ef4444';
    radarCtx.strokeStyle = '#fde047';
    radarCtx.lineWidth = 1.6;
    radarCtx.beginPath();
    radarCtx.arc(bp.x, bp.y, 5.5, 0, Math.PI * 2);
    radarCtx.fill();
    radarCtx.stroke();
  }

  const pulse = 0.5 + 0.5 * Math.sin(elapsedTime * 16);
  for (let i = 0; i < snap.enemies.length; i += 1) {
    const e = snap.enemies[i];
    if (!e.alive) continue;
    const pt = toRadar(e.pos.x, e.pos.z);
    if (e.type === 'rammer') {
      radarCtx.strokeStyle = `rgba(248, 113, 113, ${(0.5 + pulse * 0.5).toFixed(2)})`;
      radarCtx.lineWidth = 1.6;
      radarCtx.beginPath();
      radarCtx.arc(pt.x, pt.y, 4.5 + pulse * 2.5, 0, Math.PI * 2);
      radarCtx.stroke();
    }
    radarCtx.fillStyle = e.type === 'ace' ? '#f43f5e' : e.type === 'rammer' ? '#ff2a3c' : '#f97316';
    radarCtx.beginPath();
    radarCtx.moveTo(pt.x, pt.y - 3.6);
    radarCtx.lineTo(pt.x + 3.1, pt.y + 2.8);
    radarCtx.lineTo(pt.x - 3.1, pt.y + 2.8);
    radarCtx.closePath();
    radarCtx.fill();
  }

  radarCtx.restore();

  radarCtx.fillStyle = '#fde047';
  radarCtx.beginPath();
  radarCtx.moveTo(cx, cy - 5.5);
  radarCtx.lineTo(cx + 4.2, cy + 4.2);
  radarCtx.lineTo(cx, cy + 1.8);
  radarCtx.lineTo(cx - 4.2, cy + 4.2);
  radarCtx.closePath();
  radarCtx.fill();
}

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
  if (!window.GamesParkGraphics) return;
  if (!fpsGovernor) {
    fpsGovernor = window.GamesParkGraphics.createFpsGovernor({
      thresholdFps: 42,
      windowMs: 2500,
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
    if (phase === 'playing') pauseSortie();
    showFlightToast('WEBGL CONTEXT LOST — RECOVERING', 'warn', 3.0);
  },
  () => {
    contextLost = false;
    env.dispose();
    env = buildBiomeHdriEnvironment(renderer, scene, 'california-sunset', {
      radius: 3400,
      intensity: 1.08,
      clouds: true,
      cloudCount: 30,
      cloudMinY: 265,
      cloudMaxY: 395,
      cloudSpread: 1650,
      seed: 4607,
    });
    tuneSunsetSkyDome(env);
    postPipeline.recreateTargets();
    applyAllFx();
    resizeRenderer();
    showFlightToast('GRAPHICS RESTORED', 'clear', 1.6);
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

const postRenderParams = {
  speedRatio: 0,
  boost: 0,
  drift: 0,
  motionStrength: 0,
  threshold: 1.26,
  bloomStrength: 0.46,
  ssaoRadius: 0.88,
  ssaoStrength: 0.64,
  sunDir: env.sunDir,
  sunShaftColor: 0xffc670,
  sunShaftWeight: 0.62,
  aerialStrength: 0.14,
  aerialColor: 0xdca07c,
  aerialStart: 280,
  aerialEnd: 1750,
};

function stepFrame(dt, rawDt = dt, overrideInput = null) {
  elapsedTime += dt;
  shakeIntensity = Math.max(0, shakeIntensity - dt * 2.4);
  rollBlurPulse = Math.max(0, rollBlurPulse - dt * 2.0);

  if (fpsGovernor && phase === 'playing') {
    currentFps = Math.round(fpsGovernor.sample(rawDt));
  } else if (rawDt > 0 && rawDt < 0.25) {
    currentFps = Math.round(currentFps * 0.9 + (1 / rawDt) * 0.1);
  }

  let snap;
  if (phase === 'playing') {
    snap = sim.step(dt, overrideInput || readCombinedInput());
    const speedNorm = clamp((snap.player.speed - 32) / 68, 0, 1.3);
    audio.updateEngine(speedNorm, snap.player.boosting || snap.player.overdriveTimer > 0, snap.planeId, true);
  } else if (phase === 'ready') {
    snap = sim.stepShowcase(dt, elapsedTime);
    audio.updateEngine(0.35, false, snap.planeId, false);
  } else {
    snap = sim.getSnapshot();
    audio.updateEngine(0, false, snap.planeId, false);
  }

  world.update(dt, elapsedTime, fxState.particles);
  syncSceneMeshes(snap, dt);
  updateCamera(dt, snap);
  updateExplosions(dt);
  updateDarkSmoke(dt);
  updateRocketTrailBeads(dt);
  tireVfx.update(dt);

  if (phase === 'playing') {
    updateHud(snap, dt);
    drawRadar(snap);
  }
}

function renderFrame(dt) {
  const snap = sim.getSnapshot();
  const p = snap.player;
  camera.updateMatrixWorld();
  env.update(dt, camera.position);

  if (fxState.planar) {
    planarManager.update(scene, camera, p.pos, null, dt);
  }

  const speedRatio = phase === 'playing' ? clamp((p.speed - 44) / 56, 0, 1) : 0;
  const targetMotion =
    fxState.postfx && phase === 'playing'
      ? clamp(speedRatio * 0.45 + (p.boosting || p.overdriveTimer > 0 ? 0.36 : 0) + rollBlurPulse * 0.45, 0, 0.9)
      : 0;
  smoothedMotion += (targetMotion - smoothedMotion) * (1 - Math.exp(-8.5 * Math.max(0.001, dt)));

  postRenderParams.speedRatio = speedRatio;
  postRenderParams.boost = p.boosting || p.overdriveTimer > 0 ? 0.85 : rollBlurPulse;
  postRenderParams.drift = clamp(p.slipAngle, -0.45, 0.45);
  postRenderParams.motionStrength = fxState.postfx ? smoothedMotion : 0;
  postRenderParams.bloomStrength = fxState.postfx ? 0.46 : 0;
  postRenderParams.sunDir = env.sunDir;
  postRenderParams.aerialStrength = fxState.postfx && fxState.hdri ? 0.14 : 0;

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

function getGlError() {
  try {
    const gl = renderer.getContext();
    return gl ? gl.getError() : 0;
  } catch {
    return 0;
  }
}

function getShadowCasterCount() {
  let casters = 0;
  scene.traverse((o) => {
    if (o.isMesh && o.visible && o.castShadow) {
      let cur = o.parent;
      let vis = true;
      while (cur) {
        if (!cur.visible) {
          vis = false;
          break;
        }
        cur = cur.parent;
      }
      if (vis) casters += 1;
    }
  });
  return casters;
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
    glErr: getGlError(),
    shadowCasters: getShadowCasterCount(),
    planarReflectors: planarManager.getCount(),
    planarActiveCount: planarManager.getActiveCount(),
    quality: activeTier,
  };
}

function getRealismAudit() {
  const snap = sim.getSnapshot();
  const activeRig = playerRigs[selectedPlane] || playerRigs['wasp-07'];
  const worldStats = world.getRealismStats();
  const rigStats = activeRig.getRealismStats();
  return buildRealismAuditReport({
    scene,
    renderer,
    proceduralNoise: fxState.noise,
    noise: world.noise,
    getSurfaceBump: world.getSurfaceBump,
    pbrSets: [...world.pbrSets, ...activeRig.pbrSets],
    trackNormalMaps: worldStats.normalMaps,
    vehicleNormalMaps: rigStats.normalMaps,
    trackRoughnessMaps: worldStats.roughnessMaps,
    vehicleRoughnessMaps: rigStats.roughnessMaps,
    env,
    shadowRig,
    contactAo: activeRig.contactAo,
    contactAoCount: worldStats.contactAoCount + 1,
    planarManager,
    tireVfx,
    headlightRig: activeRig.headlightRig,
    vehicleBeams: rigStats.volumetricBeams,
    trackShafts: worldStats.volumetricShafts,
    postPipeline,
    hasSuspension: true,
    suspHeave: snap.suspHeave,
    suspRoll: snap.suspRoll,
    suspPitch: snap.suspPitch,
    slipAngle: snap.slipAngle,
    isDrifting: snap.isDrifting,
    wheelCompression: snap.wheelCompression,
    surfaceType: 'airframe',
    fx: {
      pbr: fxState.normals && fxState.roughness,
      sky: fxState.hdri,
      shadows: fxState.shadows,
      water: fxState.planar,
      dust: fxState.particles,
      volumetric: fxState.hdri && fxState.particles,
      motion: fxState.postfx,
    },
  });
}

function getQaState() {
  const snap = sim.getSnapshot();
  const p = snap.player;
  const perf = getPerformanceStats();
  const dpad = readDpadSnapshot();
  return {
    phase,
    status: snap.status,
    mode: snap.modeId,
    planeId: snap.planeId,
    wave: snap.wave,
    score: snap.score,
    combo: snap.combo,
    kills: snap.kills,
    structuresDestroyed: snap.structuresDestroyed,
    bossesSunk: snap.bossesSunk,
    aliveEnemies: snap.aliveEnemyCount,
    hull: Math.round(p.hull),
    maxHull: p.maxHull,
    reserves: p.reserves,
    speedKmh: p.speedKmh,
    boost: Math.round(p.boost),
    gunHeat: Number(p.gunHeat.toFixed(2)),
    gunOverheated: p.gunOverheated,
    specialCooldown: Number(p.specialCooldown.toFixed(2)),
    swarmLocks: snap.swarmLocks.length,
    rocketsActive: snap.rockets.length,
    projectilesActive: snap.projectiles.length,
    explosionsActive: snap.explosions.length,
    rammerWarning: { ...snap.rammerWarning },
    boss: snap.boss
      ? { alive: snap.boss.alive, hp: Math.round(snap.boss.hp), turretsAlive: snap.bossTurretsAlive }
      : null,
    position: {
      x: Number(p.pos.x.toFixed(2)),
      y: Number(p.pos.y.toFixed(2)),
      z: Number(p.pos.z.toFixed(2)),
    },
    fx: { ...fxState },
    dpadVector: { x: dpad.x, y: dpad.y, mag: dpad.mag, active: Boolean(dpad.active) },
    ...perf,
  };
}

const debugApi = {
  version: 1,
  getRealismAudit,
  getPerformanceStats,
  getState: getQaState,
  getStats: () => ({ ...saveData, ...getQaState() }),
  startSortie,
  start: startSortie,
  selectMode,
  switchPlane,
  setQuality,
  setFxLayer,
  setFxAll,
  triggerDemoSwarm() {
    if (phase !== 'playing') startSortie(selectedMode, 'wasp-07');
    const res = sim.triggerDemoSwarm();
    for (let i = 0; i < 9; i += 1) stepFrame(0.016, 0.016);
    renderFrame(0.016);
    return { ...res, state: getQaState() };
  },
  triggerDemoExplosion() {
    if (phase !== 'playing') startSortie(selectedMode, selectedPlane);
    const res = sim.triggerDemoExplosion();
    for (let i = 0; i < 4; i += 1) stepFrame(0.016, 0.016);
    renderFrame(0.016);
    return { ...res, state: getQaState() };
  },
  triggerDemoRammer() {
    if (phase !== 'playing') startSortie(selectedMode, selectedPlane);
    const res = sim.triggerDemoRammer();
    stepFrame(0.016, 0.016);
    renderFrame(0.016);
    return { ...res, state: getQaState() };
  },
  spawnBossNow() {
    if (phase !== 'playing') startSortie('boss', selectedPlane);
    const res = sim.spawnBossNow();
    stepFrame(0.016, 0.016);
    renderFrame(0.016);
    return { ...res, state: getQaState() };
  },
  pause: pauseSortie,
  resume: resumeSortie,
  returnToHangar,
  _stepForTest(dt = 0.016, input = null) {
    stepFrame(dt, dt, input);
    renderFrame(dt);
    return getQaState();
  },
};

window.__SKYBREAKERS__ = debugApi;
window.__GAME_DEBUG__ = debugApi;
window.__GAME__ = debugApi;
window.__GA__ = debugApi;

syncTouchVisibility();
syncAudioUi();
syncQualityUi();
syncStartModalUi();
syncActivePlayerRig();
setModalPhase('ready');

const initSnap = sim.stepShowcase(0.016, 0);
world.update(0.016, 0, true);
syncSceneMeshes(initSnap, 0.016);
applyAllFx();
resizeRenderer();
updateCamera(0.016, initSnap);

const prevVis = [];
const prewarmObjs = [
  playerRigs['wasp-07'].root,
  playerRigs.ironclad.root,
  playerRigs.zephyr.root,
  bossRig.root,
  enemyRigPools.hunter[0].root,
  enemyRigPools.bomber[0].root,
  enemyRigPools.ace[0].root,
  enemyRigPools.rammer[0].root,
  explosionPool[0].group,
  darkSmokePool[0].sprite,
];
for (let i = 0; i < prewarmObjs.length; i += 1) {
  const o = prewarmObjs[i];
  if (o) {
    prevVis.push([o, o.visible]);
    o.visible = true;
  }
}
const prevTracerC = tracerInst.count;
const prevRocketC = rocketInst.count;
const prevTrailC = trailBeadInst.count;
const prevShockC = shockRingInst.count;
const prevDebrisC = world.debrisInst.count;
tracerInst.count = 1;
rocketInst.count = 1;
trailBeadInst.count = 1;
shockRingInst.count = 1;
world.debrisInst.count = 1;
explosionPool[0].group.position.set(0, 56, 36);
for (let l = 0; l < explosionPool[0].lobes.length; l += 1) {
  explosionPool[0].lobes[l].mat.opacity = 0.5;
  explosionPool[0].lobes[l].sprite.scale.set(4, 4, 1);
}
darkSmokePool[0].sprite.position.set(0, 56, 36);
darkSmokePool[0].sprite.scale.set(4, 4, 1);
darkSmokePool[0].mat.opacity = 0.5;
tireVfx.emitPlume(0, 56, 36, 0, 2, 0, 'sparks', 1.0);
tireVfx.emitPlume(0, 56, 36, 0, 2, 0, 'smoke', 1.0);
try {
  renderer.compile(scene, camera);
  postPipeline.render(scene, camera, postRenderParams);
} catch {}
tracerInst.count = prevTracerC;
rocketInst.count = prevRocketC;
trailBeadInst.count = prevTrailC;
shockRingInst.count = prevShockC;
world.debrisInst.count = prevDebrisC;
for (let l = 0; l < explosionPool[0].lobes.length; l += 1) {
  explosionPool[0].lobes[l].mat.opacity = 0;
}
darkSmokePool[0].mat.opacity = 0;
for (let i = 0; i < prevVis.length; i += 1) {
  prevVis[i][0].visible = prevVis[i][1];
}
resetVisualPools();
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
