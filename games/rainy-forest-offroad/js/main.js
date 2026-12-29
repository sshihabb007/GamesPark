import {
  THREE,
  getQualityProfile,
  createCinemaRenderer,
  bindWebGLRecovery,
  getRendererStats,
  createNightHdriDome,
  createRainSystem,
  createScreenFxOverlay,
  SpringSuspension,
  createFxToggleHud,
} from '../../../js/three-cinema.js';
import {
  createForestPBRTextures,
  createOffroadSUV,
  buildDetailedPineFoliageGeometry,
  buildBlockyPineFoliageGeometry,
  buildPineTrunkGeometry,
  buildFernGeometry,
  buildDetailedBoulderGeometry,
  buildBlockyBoulderGeometry,
  buildFallenLogGeometry,
  buildWoodenBridgeGeometry,
  buildCheckpointArchGroup,
  createPuddleReflectionMaterial,
} from './vehicles.js';
import { OffroadAudio } from './audio.js';
import { createGameStorage, GAME_ID, SAVE_KEY } from './storage.js';

window.__GA_READY__ = false;

const CHECKPOINTS = [
  { id: 1, name: 'Pine Ridge', startDist: 0, targetDist: 550, curveAmp: 0.95, rainMul: 0.92, fogDensity: 0.0145 },
  { id: 2, name: 'Mud Basin', startDist: 550, targetDist: 1200, curveAmp: 1.18, rainMul: 1.05, fogDensity: 0.0165 },
  { id: 3, name: 'Mist Creek', startDist: 1200, targetDist: 1950, curveAmp: 1.38, rainMul: 1.18, fogDensity: 0.0185 },
  { id: 4, name: 'Timber Gorge', startDist: 1950, targetDist: 2800, curveAmp: 1.62, rainMul: 1.28, fogDensity: 0.0195 },
  { id: 5, name: 'Summit Camp', startDist: 2800, targetDist: 3750, curveAmp: 1.85, rainMul: 1.38, fogDensity: 0.021 },
];
const TOTAL_CHECKPOINTS = CHECKPOINTS.length;
const ENDLESS_STEP_DIST = 950;
const TRAIL_HALF_WIDTH = 5.25;
const MID_SAVE_INTERVAL_MS = 1800;

const FX_LAYERS = [
  { id: 'geometry', label: '1. Detailed Geometry', defaultOn: true },
  { id: 'pbr', label: '2. PBR Textures', defaultOn: true },
  { id: 'reflections', label: '3. Planar Reflections', defaultOn: true },
  { id: 'bloom', label: '4. Emissive Bloom', defaultOn: true },
  { id: 'fog', label: '5. Volumetric Fog', defaultOn: true },
  { id: 'raingrade', label: '6. Color Grade + Rain', defaultOn: true },
];

// =========================================================================
// DOM References
// =========================================================================
const worldEl = document.getElementById('world');
const canvas = document.getElementById('game-canvas');

const hudTractionText = document.getElementById('hud-traction-text');
const hudTractionFill = document.getElementById('hud-traction-fill');
const hudMudBadge = document.getElementById('hud-mud-badge');
const hudDiffLockTag = document.getElementById('hud-difflock-tag');
const hudDiffLockFill = document.getElementById('hud-difflock-fill');
const hudCheckpoint = document.getElementById('hud-checkpoint');
const hudStage = document.getElementById('hud-stage');
const hudProgressFill = document.getElementById('hud-progress-fill');
const hudStabilityFill = document.getElementById('hud-stability-fill');
const hudStabilityText = document.getElementById('hud-stability-text');
const hudSpeed = document.getElementById('hud-speed');
const hudDistance = document.getElementById('hud-distance');
const hudScore = document.getElementById('hud-score');

const stageBanner = document.getElementById('stage-banner');
const streakToast = document.getElementById('streak-toast');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');

const readyBest = document.getElementById('ready-best');
const readyDist = document.getElementById('ready-dist');
const readyCleared = document.getElementById('ready-cleared');
const readyPlays = document.getElementById('ready-plays');
const pauseStageLabel = document.getElementById('pause-stage-label');

const endKicker = document.getElementById('end-kicker');
const endTitle = document.getElementById('end-title');
const endCause = document.getElementById('end-cause');
const endScore = document.getElementById('end-score');
const endBest = document.getElementById('end-best');
const endDist = document.getElementById('end-dist');
const endCp = document.getElementById('end-cp');
const btnEndContinue = document.getElementById('btn-end-continue');

const btnStart = document.getElementById('btn-start');
const btnEndless = document.getElementById('btn-endless');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnMute = document.getElementById('btn-mute');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseReset = document.getElementById('btn-pause-reset');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndReset = document.getElementById('btn-end-reset');
const touchControls = document.getElementById('touch-controls');

// =========================================================================
// 4-Layer Save Vault
// =========================================================================
function normalizeSave(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const cleared = Boolean(src.cleared);
  const stage = Math.max(1, Math.min(TOTAL_CHECKPOINTS, Math.floor(Number(src.stage) || 1)));
  const clearedCount = cleared
    ? TOTAL_CHECKPOINTS
    : Math.max(0, Math.min(TOTAL_CHECKPOINTS, Math.floor(Number(src.clearedCount) || 0)));
  const lastScore = Math.max(0, Math.floor(Number(src.lastScore) || 0));
  const bestScore = Math.max(lastScore, Math.floor(Number(src.bestScore) || 0));
  const bestDistance = Math.max(0, Math.floor(Number(src.bestDistance) || 0));
  const plays = Math.max(0, Math.floor(Number(src.plays) || 0));
  const lastPlayed = Math.max(0, Math.floor(Number(src.lastPlayed) || 0));

  return {
    bestScore,
    bestDistance,
    stage: cleared ? TOTAL_CHECKPOINTS : stage,
    totalStages: TOTAL_CHECKPOINTS,
    cleared,
    clearedCount,
    lastScore,
    plays,
    lastPlayed,
  };
}

const storage = createGameStorage({
  gameId: GAME_ID,
  key: SAVE_KEY,
  defaults: normalizeSave({}),
  normalize: normalizeSave,
});

let saveData = storage.load();
let lastMidSaveMs = 0;

function persistSave(patch = {}) {
  saveData = storage.save({ ...saveData, ...patch });
  lastMidSaveMs = performance.now();
  syncReadyStats();
  return saveData;
}

// =========================================================================
// Deterministic Noise & Winding Trail Math
// =========================================================================
function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function trackCenterX(d) {
  return (
    Math.sin(d * 0.0105) * 14.0 +
    Math.sin(d * 0.0245 + 1.35) * 6.4 +
    Math.cos(d * 0.0052) * 9.5
  );
}

function trackSlopeX(d) {
  return (
    Math.cos(d * 0.0105) * 14.0 * 0.0105 +
    Math.cos(d * 0.0245 + 1.35) * 6.4 * 0.0245 -
    Math.sin(d * 0.0052) * 9.5 * 0.0052
  );
}

function trackCurvature(d) {
  return (
    -Math.sin(d * 0.0105) * 14.0 * 0.0105 * 0.0105 -
    Math.sin(d * 0.0245 + 1.35) * 6.4 * 0.0245 * 0.0245 -
    Math.cos(d * 0.0052) * 9.5 * 0.0052 * 0.0052
  );
}

function trackHeightY(d) {
  return Math.sin(d * 0.0165) * 1.25 + Math.cos(d * 0.038 + 0.5) * 0.48;
}

function trackSlopeY(d) {
  return Math.cos(d * 0.0165) * 1.25 * 0.0165 - Math.sin(d * 0.038 + 0.5) * 0.48 * 0.038;
}

// =========================================================================
// Three.js Cinema Scene Setup
// =========================================================================
const renderer = createCinemaRenderer(canvas, { exposure: 1.16 });
const scene = new THREE.Scene();
const hdri = createNightHdriDome(renderer, 'rainy-forest');
scene.background = hdri.skyTexture;
scene.environment = hdri.envMap;

const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.25, 195);
camera.position.set(0, 3.35, 8.3);

const hemiLight = new THREE.HemisphereLight(0x7fb4c4, 0x16261d, 1.05);
scene.add(hemiLight);

const moonLight = new THREE.DirectionalLight(0xc2e2ef, 1.15);
moonLight.position.set(16, 28, -14);
scene.add(moonLight);

const warmFillLight = new THREE.DirectionalLight(0xffb86b, 0.42);
warmFillLight.position.set(-10, 8, 12);
scene.add(warmFillLight);

const pbrTextures = createForestPBRTextures();
const suv = createOffroadSUV(pbrTextures);
scene.add(suv.root);

// =========================================================================
// Curved Mud Trail Ribbon + Mossy Forest Floor Flanks (2 Draw Calls)
// =========================================================================
const ROAD_SEGS_Z = 48;
const ROAD_MIN_DZ = -20;
const ROAD_MAX_DZ = 144;
const ROAD_X_COLS = [-6.2, -4.6, -2.55, 0.0, 2.55, 4.6, 6.2];
const ROAD_Y_PROF = [0.22, 0.07, -0.09, 0.055, -0.09, 0.07, 0.22];

function buildRibbonGeometry(xCols) {
  const cols = xCols.length;
  const rows = ROAD_SEGS_Z + 1;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices = [];

  for (let r = 0; r < rows; r += 1) {
    const v = r / ROAD_SEGS_Z;
    for (let c = 0; c < cols; c += 1) {
      const idx = r * cols + c;
      uvs[idx * 2] = c / (cols - 1);
      uvs[idx * 2 + 1] = v;
    }
  }
  for (let r = 0; r < ROAD_SEGS_Z; r += 1) {
    for (let c = 0; c < cols - 1; c += 1) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices.push(a, b, d, b, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

const roadGeo = buildRibbonGeometry(ROAD_X_COLS);
const roadMat = new THREE.MeshStandardMaterial({
  color: 0xb8967c,
  map: pbrTextures.mudTrail.map,
  normalMap: pbrTextures.mudTrail.normalMap,
  normalScale: new THREE.Vector2(1.15, 1.15),
  roughnessMap: pbrTextures.mudTrail.roughnessMap,
  roughness: 0.72,
  metalness: 0.14,
  envMapIntensity: 1.05,
});
const roadMesh = new THREE.Mesh(roadGeo, roadMat);
roadMesh.frustumCulled = false;
scene.add(roadMesh);

const FLOOR_X_COLS = [-52, -26, -12.5, -5.8, 5.8, 12.5, 26, 52];
const FLOOR_Y_PROF = [5.4, 2.2, 0.75, -0.04, -0.04, 0.75, 2.2, 5.4];
const floorGeo = buildRibbonGeometry(FLOOR_X_COLS);
const floorMat = new THREE.MeshStandardMaterial({
  color: 0x3b4d3c,
  map: pbrTextures.forestFloor.map,
  normalMap: pbrTextures.forestFloor.normalMap,
  normalScale: new THREE.Vector2(0.85, 0.85),
  roughnessMap: pbrTextures.forestFloor.roughnessMap,
  roughness: 0.9,
  metalness: 0.04,
  envMapIntensity: 0.5,
});
const floorMesh = new THREE.Mesh(floorGeo, floorMat);
floorMesh.frustumCulled = false;
scene.add(floorMesh);

// =========================================================================
// Recycled InstancedMesh Rainy Forest Environment & Trail Hazards
// =========================================================================
const MAX_TREES = 116;
const MAX_FERNS = 92;
const MAX_BOULDERS = 34;
const MAX_LOGS = 20;
const MAX_PUDDLES = 20;
const MAX_BRIDGES = 4;
const MAX_SPLASH = 64;

const trunkGeo = buildPineTrunkGeometry();
const foliageDetGeo = buildDetailedPineFoliageGeometry();
const foliageBlkGeo = buildBlockyPineFoliageGeometry();
const fernGeo = buildFernGeometry();
const boulderDetGeo = buildDetailedBoulderGeometry();
const boulderBlkGeo = buildBlockyBoulderGeometry();
const logGeo = buildFallenLogGeometry();
const bridgeGeo = buildWoodenBridgeGeometry();
const puddleGeo = new THREE.PlaneGeometry(1, 1);
puddleGeo.rotateX(-Math.PI / 2);
const splashGeo = new THREE.IcosahedronGeometry(0.11, 0);

const trunkMat = new THREE.MeshStandardMaterial({
  color: 0x6b5340,
  map: pbrTextures.bark.map,
  normalMap: pbrTextures.bark.normalMap,
  normalScale: new THREE.Vector2(1.2, 1.2),
  roughnessMap: pbrTextures.bark.roughnessMap,
  roughness: 0.88,
  envMapIntensity: 0.45,
});

const foliageMat = new THREE.MeshStandardMaterial({
  color: 0x183d2c,
  roughness: 0.78,
  metalness: 0.05,
  envMapIntensity: 0.65,
  flatShading: true,
});

const fernMat = new THREE.MeshStandardMaterial({
  color: 0x265934,
  roughness: 0.7,
  metalness: 0.04,
  envMapIntensity: 0.7,
  side: THREE.DoubleSide,
});

const boulderMat = new THREE.MeshStandardMaterial({
  color: 0x768582,
  map: pbrTextures.mossyRock.map,
  normalMap: pbrTextures.mossyRock.normalMap,
  normalScale: new THREE.Vector2(1.2, 1.2),
  roughnessMap: pbrTextures.mossyRock.roughnessMap,
  roughness: 0.76,
  metalness: 0.08,
  envMapIntensity: 0.8,
});

const logMat = new THREE.MeshStandardMaterial({
  color: 0x6d4f38,
  map: pbrTextures.bark.map,
  normalMap: pbrTextures.bark.normalMap,
  normalScale: new THREE.Vector2(1.1, 1.1),
  roughnessMap: pbrTextures.bark.roughnessMap,
  roughness: 0.82,
  envMapIntensity: 0.55,
});

const bridgeMat = new THREE.MeshStandardMaterial({
  color: 0x876447,
  map: pbrTextures.woodPlanks.map,
  normalMap: pbrTextures.woodPlanks.normalMap,
  normalScale: new THREE.Vector2(1.1, 1.1),
  roughnessMap: pbrTextures.woodPlanks.roughnessMap,
  roughness: 0.66,
  metalness: 0.08,
  envMapIntensity: 0.9,
});

const puddleMat = createPuddleReflectionMaterial();

const splashMat = new THREE.MeshStandardMaterial({
  color: 0x5c3e27,
  roughness: 0.35,
  metalness: 0.1,
  transparent: true,
  opacity: 0.86,
});

const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, MAX_TREES);
const foliageDetInst = new THREE.InstancedMesh(foliageDetGeo, foliageMat, MAX_TREES);
const foliageBlkInst = new THREE.InstancedMesh(foliageBlkGeo, foliageMat, MAX_TREES);
const fernInst = new THREE.InstancedMesh(fernGeo, fernMat, MAX_FERNS);
const boulderDetInst = new THREE.InstancedMesh(boulderDetGeo, boulderMat, MAX_BOULDERS);
const boulderBlkInst = new THREE.InstancedMesh(boulderBlkGeo, boulderMat, MAX_BOULDERS);
const logInst = new THREE.InstancedMesh(logGeo, logMat, MAX_LOGS);
const puddleInst = new THREE.InstancedMesh(puddleGeo, puddleMat, MAX_PUDDLES);
const bridgeInst = new THREE.InstancedMesh(bridgeGeo, bridgeMat, MAX_BRIDGES);
const splashInst = new THREE.InstancedMesh(splashGeo, splashMat, MAX_SPLASH);

for (const inst of [
  trunkInst,
  foliageDetInst,
  foliageBlkInst,
  fernInst,
  boulderDetInst,
  boulderBlkInst,
  logInst,
  puddleInst,
  bridgeInst,
  splashInst,
]) {
  inst.frustumCulled = false;
  scene.add(inst);
}
foliageBlkInst.visible = false;
boulderBlkInst.visible = false;
puddleInst.renderOrder = 1;

const checkpointArch = buildCheckpointArchGroup(pbrTextures);
scene.add(checkpointArch.group);

const rainSystem = createRainSystem(640, { w: 46, h: 24, d: 64 });
scene.add(rainSystem.mesh);

const screenFx = createScreenFxOverlay(worldEl, { dropletCount: 36 });
const audio = new OffroadAudio();

// =========================================================================
// Procedural World Corridor Pools (Zero Allocation Recycling)
// =========================================================================
const trees = [];
const ferns = [];
const boulders = [];
const logs = [];
const puddles = [];
const bridges = [];
const splashes = Array.from({ length: MAX_SPLASH }, () => ({
  active: false,
  x: 0,
  y: -10,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  life: 0,
  maxLife: 0.5,
  scale: 1,
}));
let splashCursor = 0;

function initSceneryPools(startDist = 0) {
  trees.length = 0;
  for (let i = 0; i < MAX_TREES; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const band = Math.floor(i / 2) % 3;
    const dist = startDist - 16 + (i / MAX_TREES) * 162;
    const r1 = hash1(i * 11.3 + 1.7);
    const r2 = hash1(i * 23.7 + 4.1);
    const lat = side * (7.2 + band * 5.8 + r1 * 5.2);
    trees.push({
      dist,
      lat,
      scale: 0.82 + r2 * 0.68,
      rotY: r1 * Math.PI * 2,
      leanX: (r2 - 0.5) * 0.08,
      leanZ: (r1 - 0.5) * 0.08,
    });
  }

  ferns.length = 0;
  for (let i = 0; i < MAX_FERNS; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const r1 = hash1(i * 19.1 + 7.3);
    const r2 = hash1(i * 31.7 + 2.9);
    ferns.push({
      dist: startDist - 14 + (i / MAX_FERNS) * 154,
      lat: side * (5.9 + r1 * 6.8),
      scale: 0.72 + r2 * 0.85,
      rotY: r1 * Math.PI * 2,
    });
  }

  bridges.length = 0;
  for (let i = 0; i < MAX_BRIDGES; i += 1) {
    bridges.push({
      dist: startDist + 235 + i * 260,
    });
  }

  puddles.length = 0;
  for (let i = 0; i < MAX_PUDDLES; i += 1) {
    const r1 = hash1(i * 17.9 + 5.1);
    const r2 = hash1(i * 29.3 + 9.4);
    const d = startDist + 22 + i * 19.5 + r1 * 6.0;
    const lane = (r2 - 0.5) * 6.2;
    puddles.push({
      dist: d,
      lat: lane,
      rx: 2.3 + r1 * 1.9,
      rz: 4.0 + r2 * 3.8,
      splashed: false,
    });
  }

  boulders.length = 0;
  for (let i = 0; i < MAX_BOULDERS; i += 1) {
    const r1 = hash1(i * 41.3 + 2.1);
    const r2 = hash1(i * 53.7 + 6.8);
    const isRoadHazard = i < 12;
    const d = isRoadHazard
      ? startDist + 56 + i * 29.0 + r1 * 8.0
      : startDist - 12 + ((i - 12) / (MAX_BOULDERS - 12)) * 156;
    const side = i % 2 === 0 ? -1 : 1;
    const laneChoices = [-3.4, 0.0, 3.4];
    const lat = isRoadHazard
      ? laneChoices[i % 3] + (r2 - 0.5) * 0.9
      : side * (6.7 + r1 * 7.4);
    boulders.push({
      dist: d,
      lat,
      scale: isRoadHazard ? 0.78 + r2 * 0.34 : 0.9 + r2 * 1.15,
      rotY: r1 * Math.PI * 2,
      hazard: isRoadHazard,
      hit: false,
      dodged: false,
    });
  }

  logs.length = 0;
  for (let i = 0; i < MAX_LOGS; i += 1) {
    const r1 = hash1(i * 37.9 + 11.2);
    const r2 = hash1(i * 61.3 + 3.4);
    const isRoadHazard = i < 8;
    const d = isRoadHazard
      ? startDist + 72 + i * 44.0 + r1 * 10.0
      : startDist - 10 + ((i - 8) / (MAX_LOGS - 8)) * 154;
    const side = i % 2 === 0 ? -1 : 1;
    const lat = isRoadHazard
      ? (i % 2 === 0 ? -2.95 : 2.95)
      : side * (7.2 + r1 * 6.5);
    logs.push({
      dist: d,
      lat,
      rotY: isRoadHazard ? (r2 - 0.5) * 0.24 : r1 * Math.PI,
      scale: isRoadHazard ? 0.95 : 0.95 + r2 * 0.65,
      hazard: isRoadHazard,
      hit: false,
      dodged: false,
    });
  }
}

function isNearBridge(dist, margin = 16) {
  for (let i = 0; i < bridges.length; i += 1) {
    if (Math.abs(dist - bridges[i].dist) < margin) return true;
  }
  return false;
}

// =========================================================================
// Live FX Layer State & Video-2 Toggle HUD
// =========================================================================
const fxState = {
  geometry: true,
  pbr: true,
  reflections: true,
  bloom: true,
  fog: true,
  raingrade: true,
};

let currentProfile = getQualityProfile();

function applyAllFx() {
  currentProfile = getQualityProfile();
  const stageDef = getCurrentStageDef();
  const fogDensity = stageDef.fogDensity;

  suv.applyFx(fxState, currentProfile);
  checkpointArch.applyFx(fxState);

  const det = Boolean(fxState.geometry);
  foliageDetInst.visible = det;
  foliageBlkInst.visible = !det;
  boulderDetInst.visible = det;
  boulderBlkInst.visible = !det;
  fernInst.visible = det;

  const pbr = Boolean(fxState.pbr);
  roadMat.map = pbr ? pbrTextures.mudTrail.map : null;
  roadMat.normalMap = pbr ? pbrTextures.mudTrail.normalMap : null;
  roadMat.roughnessMap = pbr ? pbrTextures.mudTrail.roughnessMap : null;
  roadMat.roughness = pbr ? 0.72 : 0.95;
  roadMat.envMapIntensity = pbr ? (fxState.reflections ? 1.15 : 0.4) : 0.05;
  roadMat.color.setHex(pbr ? 0xb8967c : 0x523b2a);
  roadMat.needsUpdate = true;

  floorMat.map = pbr ? pbrTextures.forestFloor.map : null;
  floorMat.normalMap = pbr ? pbrTextures.forestFloor.normalMap : null;
  floorMat.roughnessMap = pbr ? pbrTextures.forestFloor.roughnessMap : null;
  floorMat.envMapIntensity = pbr ? 0.5 : 0.04;
  floorMat.color.setHex(pbr ? 0x3b4d3c : 0x223624);
  floorMat.needsUpdate = true;

  trunkMat.map = pbr ? pbrTextures.bark.map : null;
  trunkMat.normalMap = pbr ? pbrTextures.bark.normalMap : null;
  trunkMat.roughnessMap = pbr ? pbrTextures.bark.roughnessMap : null;
  trunkMat.envMapIntensity = pbr ? 0.45 : 0.04;
  trunkMat.color.setHex(pbr ? 0x6b5340 : 0x4e3726);
  trunkMat.needsUpdate = true;

  boulderMat.map = pbr ? pbrTextures.mossyRock.map : null;
  boulderMat.normalMap = pbr ? pbrTextures.mossyRock.normalMap : null;
  boulderMat.roughnessMap = pbr ? pbrTextures.mossyRock.roughnessMap : null;
  boulderMat.envMapIntensity = pbr ? 0.8 : 0.05;
  boulderMat.color.setHex(pbr ? 0x768582 : 0x626b6e);
  boulderMat.needsUpdate = true;

  logMat.map = pbr ? pbrTextures.bark.map : null;
  logMat.normalMap = pbr ? pbrTextures.bark.normalMap : null;
  logMat.roughnessMap = pbr ? pbrTextures.bark.roughnessMap : null;
  logMat.envMapIntensity = pbr ? 0.55 : 0.05;
  logMat.needsUpdate = true;

  bridgeMat.map = pbr ? pbrTextures.woodPlanks.map : null;
  bridgeMat.normalMap = pbr ? pbrTextures.woodPlanks.normalMap : null;
  bridgeMat.roughnessMap = pbr ? pbrTextures.woodPlanks.roughnessMap : null;
  bridgeMat.envMapIntensity = pbr ? 0.9 : 0.06;
  bridgeMat.needsUpdate = true;

  puddleMat.uniforms.uReflectOn.value = fxState.reflections ? 1.0 : 0.0;
  puddleMat.uniforms.uBloomOn.value = fxState.bloom ? 1.0 : 0.0;
  puddleMat.uniforms.uRainOn.value = fxState.raingrade ? 1.0 : 0.0;
  puddleMat.uniforms.uFogDensity.value = fxState.fog ? fogDensity : 0.0;

  scene.fog = fxState.fog ? new THREE.FogExp2(0x0c1e24, fogDensity) : null;
  scene.background = fxState.fog ? hdri.skyTexture : new THREE.Color(0x162a34);

  renderer.toneMapping = fxState.raingrade
    ? THREE.ACESFilmicToneMapping
    : THREE.NoToneMapping;
  renderer.toneMappingExposure = fxState.raingrade ? 1.18 : 1.0;

  const rainRatio = fxState.raingrade
    ? Math.min(1, currentProfile.rainMultiplier * stageDef.rainMul)
    : 0;
  rainSystem.setRatio(rainRatio);
  audio.setRainIntensity(fxState.raingrade ? stageDef.rainMul : 0.06);

  const scale = currentProfile.instanceScale || 1;
  trunkInst.count = Math.max(36, Math.round(MAX_TREES * scale));
  foliageDetInst.count = trunkInst.count;
  foliageBlkInst.count = trunkInst.count;
  fernInst.count = Math.max(24, Math.round(MAX_FERNS * scale));
  splashInst.visible = fxState.raingrade || fxState.geometry;

  if (trees.length > 0) {
    baseTrackX = trackCenterX(G.playerDist);
    baseTrackSlopeX = trackSlopeX(G.playerDist);
    baseTrackY = trackHeightY(G.playerDist);
    baseTrackSlopeY = trackSlopeY(G.playerDist);
    updateTrailMeshes();
    updateInstancedWorld(0);
    if (G.phase === 'paused' && !contextLost) {
      renderer.render(scene, camera);
    }
  }
}

const fxHud = createFxToggleHud(worldEl, FX_LAYERS, (nextState) => {
  Object.assign(fxState, nextState);
  applyAllFx();
});

function syncFxHudDom() {
  let activeCount = 0;
  for (const layer of FX_LAYERS) {
    const isOn = Boolean(fxState[layer.id]);
    if (isOn) activeCount += 1;
    fxHud.state[layer.id] = isOn;
    const pill = worldEl.querySelector(`[data-gp-fx-toggle="${layer.id}"]`);
    if (pill) {
      pill.classList.toggle('is-on', isOn);
      const badge = pill.querySelector('.gp-fx-pill-state');
      if (badge) badge.textContent = isOn ? 'ON' : 'OFF';
    }
  }
  const toggleBtn = worldEl.querySelector('[data-gp-fx-toggle="drawer"]');
  if (toggleBtn) {
    toggleBtn.innerHTML = `<span class="gp-fx-dot"></span><span>FX Layers (${activeCount}/${FX_LAYERS.length})</span>`;
  }
}

function setFxAll(enabled) {
  const val = Boolean(enabled);
  for (const layer of FX_LAYERS) {
    fxState[layer.id] = val;
  }
  syncFxHudDom();
  applyAllFx();
  return { ...fxState };
}

function toggleFx(layerId, forceVal) {
  if (!Object.prototype.hasOwnProperty.call(fxState, layerId)) return { ...fxState };
  fxState[layerId] = forceVal !== undefined ? Boolean(forceVal) : !fxState[layerId];
  syncFxHudDom();
  applyAllFx();
  return { ...fxState };
}

// =========================================================================
// Off-Road Gameplay & Suspension State
// =========================================================================
const suspension = new SpringSuspension({
  stiffness: 80,
  damping: 9.8,
  maxRoll: 0.19,
  maxPitch: 0.13,
});

const G = {
  phase: 'ready', // 'ready' | 'playing' | 'paused' | 'ended'
  endless: false,
  victory: false,
  elapsed: 0,
  playerDist: 0,
  lateral: 0,
  lateralVel: 0,
  speed: 14,
  wheelSpin: 0,
  steerSmoothed: 0,
  traction: 96,
  diffLock: 100,
  diffLockActive: false,
  stability: 100,
  score: 0,
  stageIndex: 0,
  checkpointsCleared: 0,
  nextCheckpointDist: CHECKPOINTS[0].targetDist,
  inMud: false,
  onBridge: false,
  mudSplashCount: 0,
  streak: 0,
  invulnTimer: 0,
  shakeTimer: 0,
  shakeAmp: 0,
  lightningTimer: 9,
  lightningFlash: 0,
  wheelBounces: [0, 0, 0, 0],
};

const input = {
  left: false,
  right: false,
  accel: false,
  brake: false,
  boost: false,
};

let bannerTimeout = null;
let toastTimeout = null;
let manualTouchOverride = null;
let contextLost = false;
let fpsGovernor = null;

function getCurrentStageDef() {
  if (G.stageIndex < CHECKPOINTS.length) return CHECKPOINTS[G.stageIndex];
  const extra = G.stageIndex - CHECKPOINTS.length + 1;
  return {
    id: G.stageIndex + 1,
    name: `Endless Trail ${extra}`,
    startDist: CHECKPOINTS[CHECKPOINTS.length - 1].targetDist + (extra - 1) * ENDLESS_STEP_DIST,
    targetDist: CHECKPOINTS[CHECKPOINTS.length - 1].targetDist + extra * ENDLESS_STEP_DIST,
    curveAmp: Math.min(2.2, 1.85 + extra * 0.1),
    rainMul: 1.4,
    fogDensity: 0.021,
  };
}

function showBanner(text, ms = 2200) {
  if (!stageBanner) return;
  stageBanner.textContent = text;
  stageBanner.hidden = false;
  if (bannerTimeout) clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(() => {
    stageBanner.hidden = true;
  }, ms);
}

function showStreakToast(text, ms = 1100) {
  if (!streakToast) return;
  streakToast.textContent = text;
  streakToast.hidden = false;
  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    streakToast.hidden = true;
  }, ms);
}

function spawnMudBurst(count, xBase, zBase, intensity = 1) {
  const scaled = Math.max(1, Math.round(count * (currentProfile.particleScale || 0.85)));
  for (let i = 0; i < scaled; i += 1) {
    const p = splashes[splashCursor];
    splashCursor = (splashCursor + 1) % MAX_SPLASH;
    p.active = true;
    const wheelSide = i % 2 === 0 ? -1.02 : 1.02;
    p.x = xBase + wheelSide + (Math.random() - 0.5) * 0.36;
    p.y = 0.22 + Math.random() * 0.18;
    p.z = zBase + 1.35 + (Math.random() - 0.5) * 0.35;
    p.vx = (wheelSide * 0.85 + (Math.random() - 0.5) * 1.4) * intensity;
    p.vy = (2.1 + Math.random() * 2.8) * intensity;
    p.vz = (3.4 + Math.random() * 4.5) * intensity;
    p.life = 0;
    p.maxLife = 0.36 + Math.random() * 0.34;
    p.scale = (0.7 + Math.random() * 1.1) * Math.min(1.5, intensity);
  }
}

function resetRunState({ endless = false, stage = 1 } = {}) {
  const startIdx = endless
    ? 0
    : Math.max(0, Math.min(CHECKPOINTS.length - 1, (Math.floor(Number(stage) || 1) - 1)));
  const startDist = CHECKPOINTS[startIdx].startDist;

  G.endless = Boolean(endless);
  G.victory = false;
  G.elapsed = 0;
  G.playerDist = startDist;
  G.lateral = 0;
  G.lateralVel = 0;
  G.speed = 14.5;
  G.wheelSpin = 0;
  G.steerSmoothed = 0;
  G.traction = 96;
  G.diffLock = 100;
  G.diffLockActive = false;
  G.stability = 100;
  G.score = 0;
  G.stageIndex = startIdx;
  G.checkpointsCleared = startIdx;
  G.nextCheckpointDist = CHECKPOINTS[startIdx].targetDist;
  G.inMud = false;
  G.onBridge = false;
  G.mudSplashCount = 0;
  G.streak = 0;
  G.invulnTimer = 0;
  G.shakeTimer = 0;
  G.shakeAmp = 0;
  G.lightningTimer = 7 + Math.random() * 6;
  G.lightningFlash = 0;
  G.wheelBounces.fill(0);

  for (let i = 0; i < MAX_SPLASH; i += 1) {
    splashes[i].active = false;
  }

  initSceneryPools(startDist);
  const st = getCurrentStageDef();
  checkpointArch.setBannerText(`CP ${st.id} · ${st.name.toUpperCase()}`);
  applyAllFx();
}

function setUiPhase(nextPhase) {
  G.phase = nextPhase;
  const modalOpen = nextPhase !== 'playing';
  document.body.classList.toggle('modal-open', modalOpen);

  overlayReady.hidden = nextPhase !== 'ready';
  overlayPause.hidden = nextPhase !== 'paused';
  overlayEnd.hidden = nextPhase !== 'ended';
  btnPause.hidden = nextPhase !== 'playing';
  btnRestart.hidden = nextPhase === 'ready';

  if (nextPhase === 'paused') {
    const st = getCurrentStageDef();
    pauseStageLabel.textContent = G.endless
      ? `Endless Trail · ${st.name}`
      : `Checkpoint ${Math.min(TOTAL_CHECKPOINTS, st.id)}/${TOTAL_CHECKPOINTS} · ${st.name}`;
  }
  audio.setPaused(nextPhase === 'paused');
}

function startRun(opts = {}) {
  audio.unlock();
  resetRunState(opts);
  persistSave({
    plays: saveData.plays + 1,
    lastPlayed: Date.now(),
  });
  setUiPhase('playing');
  const st = getCurrentStageDef();
  showBanner(
    G.endless ? 'ENDLESS MUD TRAIL · ENGAGE 4×4!' : `STAGE ${st.id}: ${st.name.toUpperCase()}`,
    2200
  );
  syncHud();
}

function continueEndlessFromVictory() {
  audio.unlock();
  G.endless = true;
  G.victory = false;
  G.stability = Math.min(100, Math.max(G.stability, 80));
  G.diffLock = 100;
  G.stageIndex = CHECKPOINTS.length;
  const st = getCurrentStageDef();
  G.nextCheckpointDist = st.targetDist;
  checkpointArch.setBannerText(`ENDLESS CP ${st.id}`);
  applyAllFx();
  setUiPhase('playing');
  showBanner('ENDLESS RAINY FOREST TRAIL!', 2200);
  syncHud();
}

function endRun(victory, causeText) {
  G.victory = Boolean(victory);
  const reachedStage = Math.min(TOTAL_CHECKPOINTS, Math.max(1, G.checkpointsCleared + (victory ? 0 : 1)));
  const finalScore = Math.floor(G.score);
  const finalDist = Math.floor(G.playerDist);

  persistSave({
    bestScore: Math.max(saveData.bestScore, finalScore),
    bestDistance: Math.max(saveData.bestDistance, finalDist),
    stage: Math.max(saveData.stage, reachedStage),
    cleared: saveData.cleared || victory,
    clearedCount: Math.max(saveData.clearedCount, Math.min(TOTAL_CHECKPOINTS, G.checkpointsCleared)),
    lastScore: finalScore,
    lastPlayed: Date.now(),
  });

  endKicker.textContent = victory ? 'SUMMIT EXPEDITION CLEARED' : 'TRAIL RUN ENDED';
  endTitle.textContent = victory ? 'SUMMIT CAMP REACHED!' : 'STUCK IN THE MUD!';
  endCause.textContent = causeText;
  endScore.textContent = finalScore.toLocaleString();
  endBest.textContent = saveData.bestScore.toLocaleString();
  endDist.textContent = `${finalDist}m`;
  endCp.textContent = G.endless
    ? `${G.checkpointsCleared} CP`
    : `${Math.min(TOTAL_CHECKPOINTS, G.checkpointsCleared)}/${TOTAL_CHECKPOINTS}`;
  btnEndContinue.hidden = !victory;

  setUiPhase('ended');
}

function syncReadyStats() {
  readyBest.textContent = saveData.bestScore.toLocaleString();
  readyDist.textContent = `${saveData.bestDistance}m`;
  readyCleared.textContent = `${saveData.clearedCount}/${TOTAL_CHECKPOINTS}`;
  readyPlays.textContent = String(saveData.plays);
}

function syncHud() {
  const st = getCurrentStageDef();
  const stageSpan = Math.max(1, st.targetDist - st.startDist);
  const stagePct = Math.max(0, Math.min(100, ((G.playerDist - st.startDist) / stageSpan) * 100));

  hudCheckpoint.textContent = G.endless ? `CP ${st.id}` : `CP ${Math.min(TOTAL_CHECKPOINTS, st.id)}/${TOTAL_CHECKPOINTS}`;
  hudStage.textContent = st.name.toUpperCase();
  hudProgressFill.style.width = `${stagePct.toFixed(1)}%`;

  const tractionInt = Math.round(G.traction);
  hudTractionText.textContent = `${tractionInt}%`;
  hudTractionFill.style.width = `${tractionInt}%`;
  hudTractionFill.classList.toggle('is-low', tractionInt < 58);
  hudMudBadge.hidden = !G.inMud;
  if (G.inMud) {
    hudMudBadge.textContent = G.diffLockActive ? '4×4 RIP!' : 'MUD BOG';
  }

  const diffInt = Math.round(G.diffLock);
  hudDiffLockFill.style.width = `${diffInt}%`;
  hudDiffLockFill.classList.toggle('is-active', G.diffLockActive);
  hudDiffLockTag.textContent = G.diffLockActive ? 'LOCKED!' : diffInt > 20 ? 'READY' : 'CHARGE';

  const stabInt = Math.max(0, Math.round(G.stability));
  hudStabilityFill.style.width = `${stabInt}%`;
  hudStabilityText.textContent = `${stabInt}%`;

  const kmh = Math.round(G.speed * 3.2);
  hudSpeed.textContent = String(kmh);
  hudDistance.textContent = String(Math.floor(G.playerDist));
  hudScore.textContent = String(Math.floor(G.score)).padStart(6, '0');
}

// =========================================================================
// Simulation & World Update (Zero Hot-Loop Allocations)
// =========================================================================
const tmpPos = new THREE.Vector3();
const tmpObj = new THREE.Object3D();

let baseTrackX = 0;
let baseTrackSlopeX = 0;
let baseTrackY = 0;
let baseTrackSlopeY = 0;

function sampleRel(worldDist, lat, out) {
  const dz = worldDist - G.playerDist;
  const rx = trackCenterX(worldDist) - (baseTrackX + baseTrackSlopeX * dz);
  const ry = trackHeightY(worldDist) - (baseTrackY + baseTrackSlopeY * dz);
  out.set(rx + lat, ry, -dz);
  return out;
}

function updateTrailMeshes() {
  const rPos = roadGeo.attributes.position.array;
  const fPos = floorGeo.attributes.position.array;
  const rCols = ROAD_X_COLS.length;
  const fCols = FLOOR_X_COLS.length;

  for (let r = 0; r <= ROAD_SEGS_Z; r += 1) {
    const t = r / ROAD_SEGS_Z;
    const dz = ROAD_MIN_DZ + (ROAD_MAX_DZ - ROAD_MIN_DZ) * t;
    const wd = G.playerDist + dz;
    const cx = trackCenterX(wd) - (baseTrackX + baseTrackSlopeX * dz);
    const cy = trackHeightY(wd) - (baseTrackY + baseTrackSlopeY * dz);
    const z = -dz;

    for (let c = 0; c < rCols; c += 1) {
      const i3 = (r * rCols + c) * 3;
      rPos[i3] = cx + ROAD_X_COLS[c];
      rPos[i3 + 1] = cy + ROAD_Y_PROF[c];
      rPos[i3 + 2] = z;
    }

    for (let c = 0; c < fCols; c += 1) {
      const i3 = (r * fCols + c) * 3;
      fPos[i3] = cx + FLOOR_X_COLS[c];
      fPos[i3 + 1] = cy + FLOOR_Y_PROF[c];
      fPos[i3 + 2] = z;
    }
  }
  roadGeo.attributes.position.needsUpdate = true;
  roadGeo.computeVertexNormals();
  floorGeo.attributes.position.needsUpdate = true;
  floorGeo.computeVertexNormals();

  const texScroll = -(G.playerDist * 0.115);
  pbrTextures.mudTrail.map.offset.y = texScroll;
  pbrTextures.mudTrail.normalMap.offset.y = texScroll;
  pbrTextures.mudTrail.roughnessMap.offset.y = texScroll;

  const floorScroll = -(G.playerDist * 0.125);
  pbrTextures.forestFloor.map.offset.y = floorScroll;
  pbrTextures.forestFloor.normalMap.offset.y = floorScroll;
  pbrTextures.forestFloor.roughnessMap.offset.y = floorScroll;
}

function updateInstancedWorld(dt) {
  const recycleBack = G.playerDist - 20;
  const maxAhead = 144;

  // 1. Pine Trees
  const activeTrees = trunkInst.count;
  for (let i = 0; i < activeTrees; i += 1) {
    const t = trees[i];
    if (t.dist < recycleBack) {
      t.dist += 162;
      const side = i % 2 === 0 ? -1 : 1;
      const band = Math.floor(i / 2) % 3;
      const rnd = hash1(t.dist * 0.13 + i);
      t.lat = side * (7.2 + band * 5.8 + rnd * 5.4);
    }
    sampleRel(t.dist, t.lat, tmpPos);
    const bankLift = Math.max(0, (Math.abs(t.lat) - 6.2) * 0.14);
    tmpObj.position.set(tmpPos.x, tmpPos.y + bankLift - 0.15, tmpPos.z);
    tmpObj.rotation.set(t.leanX, t.rotY, t.leanZ);
    tmpObj.scale.set(t.scale, t.scale, t.scale);
    tmpObj.updateMatrix();
    trunkInst.setMatrixAt(i, tmpObj.matrix);
    if (fxState.geometry) {
      foliageDetInst.setMatrixAt(i, tmpObj.matrix);
    } else {
      foliageBlkInst.setMatrixAt(i, tmpObj.matrix);
    }
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  if (fxState.geometry) foliageDetInst.instanceMatrix.needsUpdate = true;
  else foliageBlkInst.instanceMatrix.needsUpdate = true;

  // 2. Forest Ferns
  if (fxState.geometry) {
    const activeFerns = fernInst.count;
    for (let i = 0; i < activeFerns; i += 1) {
      const f = ferns[i];
      if (f.dist < recycleBack) {
        f.dist += 154;
        const side = i % 2 === 0 ? -1 : 1;
        f.lat = side * (5.9 + hash1(f.dist * 0.19 + i) * 6.8);
      }
      sampleRel(f.dist, f.lat, tmpPos);
      const bankLift = Math.max(0, (Math.abs(f.lat) - 5.8) * 0.12);
      tmpObj.position.set(tmpPos.x, tmpPos.y + bankLift - 0.06, tmpPos.z);
      tmpObj.rotation.set(0, f.rotY + Math.sin(G.elapsed * 2.4 + i) * 0.06, 0);
      tmpObj.scale.set(f.scale, f.scale, f.scale);
      tmpObj.updateMatrix();
      fernInst.setMatrixAt(i, tmpObj.matrix);
    }
    fernInst.instanceMatrix.needsUpdate = true;
  }

  // 3. Wooden Creek Bridges
  let onBridgeNow = false;
  for (let i = 0; i < MAX_BRIDGES; i += 1) {
    const b = bridges[i];
    if (b.dist < recycleBack - 10) {
      b.dist += MAX_BRIDGES * 260;
    }
    if (Math.abs(b.dist - G.playerDist) < 7.6) {
      onBridgeNow = true;
    }
    sampleRel(b.dist, 0, tmpPos);
    const yaw = -(trackSlopeX(b.dist) - baseTrackSlopeX);
    tmpObj.position.set(tmpPos.x, tmpPos.y - 0.02, tmpPos.z);
    tmpObj.rotation.set(0, yaw, 0);
    tmpObj.scale.set(1, 1, 1);
    tmpObj.updateMatrix();
    bridgeInst.setMatrixAt(i, tmpObj.matrix);
  }
  bridgeInst.instanceMatrix.needsUpdate = true;
  G.onBridge = onBridgeNow;

  // 4. Reflective Muddy Puddles
  let inMudNow = false;
  for (let i = 0; i < MAX_PUDDLES; i += 1) {
    const p = puddles[i];
    if (p.dist < recycleBack) {
      p.dist += MAX_PUDDLES * 19.5;
      const r1 = hash1(p.dist * 0.21 + i);
      const r2 = hash1(p.dist * 0.37 + i * 2);
      p.lat = (r1 - 0.5) * 6.0;
      p.rx = 2.3 + r2 * 2.1;
      p.rz = 4.2 + r1 * 4.0;
      p.splashed = false;
    }
    if (isNearBridge(p.dist, 12)) {
      tmpObj.position.set(0, -40, 0);
      tmpObj.scale.set(0.001, 0.001, 0.001);
      tmpObj.updateMatrix();
      puddleInst.setMatrixAt(i, tmpObj.matrix);
      continue;
    }
    const dz = p.dist - G.playerDist;
    const dx = G.lateral - p.lat;
    if (Math.abs(dz) < p.rz * 0.52 && Math.abs(dx) < p.rx * 0.62) {
      inMudNow = true;
      if (!p.splashed && G.phase === 'playing') {
        p.splashed = true;
        G.mudSplashCount += 1;
        audio.playMudSplash(Math.min(1.2, G.speed / 22));
        spawnMudBurst(G.diffLockActive ? 14 : 8, G.lateral, 0, G.diffLockActive ? 1.35 : 0.9);
        if (G.diffLockActive) {
          G.streak = Math.min(5, G.streak + 1);
          const bonus = 75 * G.streak;
          G.score += bonus;
          showStreakToast(`4×4 MUD BLAST +${bonus} (×${G.streak})`, 1050);
          if (window.GamesParkHaptics) window.GamesParkHaptics.vibrate(14);
        }
      }
    }
    sampleRel(p.dist, p.lat, tmpPos);
    const yaw = -(trackSlopeX(p.dist) - baseTrackSlopeX);
    tmpObj.position.set(tmpPos.x, tmpPos.y + 0.015, tmpPos.z);
    tmpObj.rotation.set(0, yaw, 0);
    tmpObj.scale.set(p.rx * 2, 1, p.rz * 2);
    tmpObj.updateMatrix();
    puddleInst.setMatrixAt(i, tmpObj.matrix);
  }
  puddleInst.instanceMatrix.needsUpdate = true;
  G.inMud = inMudNow && !G.onBridge;

  // 5. Mossy Boulders (Scenic + Collidable Hazards)
  for (let i = 0; i < MAX_BOULDERS; i += 1) {
    const b = boulders[i];
    if (b.dist < recycleBack) {
      b.dist += b.hazard ? 12 * 29.0 : 156;
      b.hit = false;
      b.dodged = false;
      const r1 = hash1(b.dist * 0.17 + i);
      const r2 = hash1(b.dist * 0.29 + i);
      if (b.hazard) {
        const lanes = [-3.4, 0.0, 3.4];
        b.lat = lanes[Math.floor(r1 * 3) % 3] + (r2 - 0.5) * 0.85;
      } else {
        const side = i % 2 === 0 ? -1 : 1;
        b.lat = side * (6.7 + r1 * 7.2);
      }
    }
    if (b.hazard && (isNearBridge(b.dist, 16) || Math.abs(b.dist - G.nextCheckpointDist) < 18)) {
      tmpObj.position.set(0, -40, 0);
      tmpObj.scale.set(0.001, 0.001, 0.001);
      tmpObj.updateMatrix();
      if (fxState.geometry) boulderDetInst.setMatrixAt(i, tmpObj.matrix);
      else boulderBlkInst.setMatrixAt(i, tmpObj.matrix);
      continue;
    }

    if (b.hazard && G.phase === 'playing') {
      const dz = b.dist - G.playerDist;
      const dx = Math.abs(G.lateral - b.lat);
      const hitRadius = 1.05 + b.scale * 0.85;
      if (!b.hit && Math.abs(dz) < 2.25 && dx < hitRadius) {
        b.hit = true;
        handleHazardCrash('boulder', b.lat);
      } else if (!b.hit && !b.dodged && dz < -2.6 && dz > -8 && dx < hitRadius + 1.45) {
        b.dodged = true;
        G.diffLock = Math.min(100, G.diffLock + 7);
        G.score += 35;
      }
    }

    sampleRel(b.dist, b.lat, tmpPos);
    const bankLift = b.hazard ? 0.1 : Math.max(0, (Math.abs(b.lat) - 6.0) * 0.14);
    tmpObj.position.set(tmpPos.x, tmpPos.y + bankLift, tmpPos.z);
    tmpObj.rotation.set(0, b.rotY, 0);
    tmpObj.scale.set(b.scale, b.scale, b.scale);
    tmpObj.updateMatrix();
    if (fxState.geometry) boulderDetInst.setMatrixAt(i, tmpObj.matrix);
    else boulderBlkInst.setMatrixAt(i, tmpObj.matrix);
  }
  if (fxState.geometry) boulderDetInst.instanceMatrix.needsUpdate = true;
  else boulderBlkInst.instanceMatrix.needsUpdate = true;

  // 6. Fallen Timber Logs
  for (let i = 0; i < MAX_LOGS; i += 1) {
    const l = logs[i];
    if (l.dist < recycleBack) {
      l.dist += l.hazard ? 8 * 44.0 : 154;
      l.hit = false;
      l.dodged = false;
      const r1 = hash1(l.dist * 0.23 + i);
      if (l.hazard) {
        l.lat = r1 > 0.5 ? 2.85 : -2.85;
      } else {
        const side = i % 2 === 0 ? -1 : 1;
        l.lat = side * (7.2 + r1 * 6.5);
      }
    }
    if (l.hazard && (isNearBridge(l.dist, 16) || Math.abs(l.dist - G.nextCheckpointDist) < 18)) {
      tmpObj.position.set(0, -40, 0);
      tmpObj.scale.set(0.001, 0.001, 0.001);
      tmpObj.updateMatrix();
      logInst.setMatrixAt(i, tmpObj.matrix);
      continue;
    }

    if (l.hazard && G.phase === 'playing') {
      const dz = l.dist - G.playerDist;
      const dx = Math.abs(G.lateral - l.lat);
      if (!l.hit && Math.abs(dz) < 1.95 && dx < 2.25) {
        l.hit = true;
        handleHazardCrash('log', l.lat);
      } else if (!l.hit && !l.dodged && dz < -2.4 && dz > -8 && dx < 3.6) {
        l.dodged = true;
        G.diffLock = Math.min(100, G.diffLock + 7);
        G.score += 35;
      }
    }

    sampleRel(l.dist, l.lat, tmpPos);
    const bankLift = l.hazard ? -0.02 : Math.max(0, (Math.abs(l.lat) - 6.0) * 0.14);
    tmpObj.position.set(tmpPos.x, tmpPos.y + bankLift, tmpPos.z);
    tmpObj.rotation.set(0, l.rotY, 0);
    tmpObj.scale.set(l.scale, l.scale, l.scale);
    tmpObj.updateMatrix();
    logInst.setMatrixAt(i, tmpObj.matrix);
  }
  logInst.instanceMatrix.needsUpdate = true;

  // 7. Checkpoint Archway
  const cpDz = G.nextCheckpointDist - G.playerDist;
  if (cpDz > -20 && cpDz < maxAhead) {
    checkpointArch.group.visible = true;
    sampleRel(G.nextCheckpointDist, 0, tmpPos);
    checkpointArch.group.position.copy(tmpPos);
    checkpointArch.group.rotation.y = -(trackSlopeX(G.nextCheckpointDist) - baseTrackSlopeX);
  } else {
    checkpointArch.group.visible = false;
  }

  // 8. Mud Splash Particle Pool
  for (let i = 0; i < MAX_SPLASH; i += 1) {
    const p = splashes[i];
    if (!p.active) {
      tmpObj.position.set(0, -40, 0);
      tmpObj.scale.set(0.001, 0.001, 0.001);
      tmpObj.updateMatrix();
      splashInst.setMatrixAt(i, tmpObj.matrix);
      continue;
    }
    p.life += dt;
    if (p.life >= p.maxLife) {
      p.active = false;
      tmpObj.position.set(0, -40, 0);
      tmpObj.scale.set(0.001, 0.001, 0.001);
      tmpObj.updateMatrix();
      splashInst.setMatrixAt(i, tmpObj.matrix);
      continue;
    }
    p.vy -= 9.8 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += (p.vz + G.speed * 0.45) * dt;
    const shrink = 1 - p.life / p.maxLife;
    tmpObj.position.set(p.x, Math.max(0.05, p.y), p.z);
    tmpObj.rotation.set(p.life * 7, p.life * 5, 0);
    tmpObj.scale.setScalar(p.scale * shrink);
    tmpObj.updateMatrix();
    splashInst.setMatrixAt(i, tmpObj.matrix);
  }
  splashInst.instanceMatrix.needsUpdate = true;
}

function handleHazardCrash(kind, hazardLat) {
  if (G.invulnTimer > 0) return;
  G.invulnTimer = 0.85;
  G.streak = 0;

  const damage = kind === 'boulder' ? 24 : 18;
  G.stability = Math.max(0, G.stability - damage);
  G.speed = Math.max(7.5, G.speed * 0.56);
  const pushDir = G.lateral >= hazardLat ? 1 : -1;
  G.lateralVel = pushDir * 6.4;
  G.shakeTimer = 0.38;
  G.shakeAmp = 0.34;
  suspension.heaveVel += 2.6;
  suspension.pitchVel += 1.4;

  audio.playImpact(true);
  spawnMudBurst(12, G.lateral, -0.5, 1.3);
  if (window.GamesParkHaptics) window.GamesParkHaptics.vibrate([25, 30, 40]);
  showStreakToast(kind === 'boulder' ? 'BOULDER IMPACT! -24%' : 'TIMBER HIT! -18%', 1000);

  if (G.stability <= 0) {
    endRun(
      false,
      kind === 'boulder'
        ? 'Your 4×4 suspension bottomed out against a mossy boulder on the rain-slick trail.'
        : 'A fallen timber log stalled your 4×4 rig deep in the muddy forest.'
    );
  }
}

function stepGameplay(dt) {
  G.elapsed += dt;
  if (G.invulnTimer > 0) G.invulnTimer = Math.max(0, G.invulnTimer - dt);
  if (G.shakeTimer > 0) G.shakeTimer = Math.max(0, G.shakeTimer - dt);

  const isPlaying = G.phase === 'playing';
  const stageDef = getCurrentStageDef();

  // Periodic Rainy Storm Lightning + Distant Thunder
  if (fxState.raingrade) {
    G.lightningTimer -= dt;
    if (G.lightningTimer <= 0) {
      G.lightningTimer = 10 + Math.random() * 14;
      G.lightningFlash = 1.0;
      if (isPlaying) audio.playThunder();
    }
    if (G.lightningFlash > 0) {
      G.lightningFlash = Math.max(0, G.lightningFlash - dt * 2.8);
    }
    moonLight.intensity = 1.15 + G.lightningFlash * 2.6;
  } else {
    G.lightningFlash = 0;
    moonLight.intensity = 1.15;
  }

  let steerInput = 0;
  let braking = false;
  let accelInput = 0;

  if (isPlaying) {
    steerInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    braking = input.brake;
    accelInput = input.accel ? 1 : 0.45;

    const wantsDiff = input.boost && G.diffLock > 3;
    if (wantsDiff && !G.diffLockActive) {
      audio.playDiffLock(true);
      if (window.GamesParkHaptics) window.GamesParkHaptics.vibrate(12);
    } else if (!wantsDiff && G.diffLockActive) {
      audio.playDiffLock(false);
    }
    G.diffLockActive = wantsDiff;

    if (G.diffLockActive) {
      G.diffLock = Math.max(0, G.diffLock - 24 * dt);
    } else {
      G.diffLock = Math.min(100, G.diffLock + (G.inMud ? 4.5 : 10.5) * dt);
    }

    const targetTraction = G.diffLockActive
      ? 100
      : G.onBridge
        ? 95
        : G.inMud
          ? 44
          : Math.abs(G.lateral) > 4.2
            ? 68
            : 92;
    G.traction += (targetTraction - G.traction) * Math.min(1, dt * 6.5);

    const stageSpeedBase = 17.5 + Math.min(6.5, G.stageIndex * 1.15);
    const mudDragMul = G.inMud && !G.diffLockActive ? 0.64 : 1.0;
    const boostBonus = G.diffLockActive ? 9.5 : 0;
    const throttleBonus = input.accel ? 3.5 : 0;
    const targetSpeed = braking
      ? 7.8
      : (stageSpeedBase + throttleBonus + boostBonus) * mudDragMul;

    const accelRate = braking ? 22.0 : G.diffLockActive ? 14.0 : 8.2;
    G.speed += (targetSpeed - G.speed) * Math.min(1, dt * (accelRate * 0.25));
    G.playerDist += G.speed * dt;

    // Steering + Winding Curve Centrifugal Push
    const steerAuthority = (0.58 + (G.traction / 100) * 0.42) * 10.4;
    const curveForce = trackCurvature(G.playerDist) * G.speed * G.speed * 0.55;
    const targetLatVel = steerInput * steerAuthority + curveForce;
    G.lateralVel += (targetLatVel - G.lateralVel) * Math.min(1, dt * (G.inMud && !G.diffLockActive ? 5.2 : 9.5));
    G.lateral += G.lateralVel * dt;

    if (Math.abs(G.lateral) > TRAIL_HALF_WIDTH) {
      G.lateral = Math.sign(G.lateral) * TRAIL_HALF_WIDTH;
      G.lateralVel *= -0.25;
      if (G.invulnTimer <= 0) {
        G.stability = Math.max(0, G.stability - 7 * dt);
        G.shakeTimer = Math.max(G.shakeTimer, 0.12);
        G.shakeAmp = Math.max(G.shakeAmp, 0.12);
        audio.playSuspensionThump(0.5);
      }
    }

    // Score ticks smoothly with speed & Diff-Lock multiplier
    const scoreMult = G.diffLockActive ? 1.85 : 1.0;
    G.score += G.speed * dt * 2.4 * scoreMult;

    // Tire spray in wet mud
    if ((G.inMud || G.diffLockActive) && Math.random() < dt * (G.diffLockActive ? 18 : 9)) {
      spawnMudBurst(2, G.lateral, 0, G.diffLockActive ? 1.05 : 0.7);
    }

    // Checkpoint Check!
    if (G.playerDist >= G.nextCheckpointDist) {
      G.checkpointsCleared += 1;
      const cpBonus = 450 + G.stageIndex * 150;
      G.score += cpBonus;
      G.stability = Math.min(100, G.stability + 25);
      G.diffLock = Math.min(100, G.diffLock + 42);

      const reachedSummit = !G.endless && G.checkpointsCleared >= TOTAL_CHECKPOINTS;
      audio.playCheckpoint(reachedSummit);
      if (window.GamesParkHaptics) window.GamesParkHaptics.vibrate([18, 25, 25]);

      if (reachedSummit) {
        endRun(
          true,
          `You conquered all 5 rainy forest checkpoints up to Summit Camp with ${Math.floor(G.score).toLocaleString()} pts! Continue into Endless Trail to push your record even further.`
        );
      } else {
        G.stageIndex += 1;
        const nextSt = getCurrentStageDef();
        G.nextCheckpointDist = nextSt.targetDist;
        checkpointArch.setBannerText(
          G.endless
            ? `ENDLESS CP ${nextSt.id}`
            : `CP ${nextSt.id} · ${nextSt.name.toUpperCase()}`
        );
        applyAllFx();
        showBanner(`CHECKPOINT CLEARED! +${cpBonus} · ${nextSt.name.toUpperCase()}`, 2300);
        persistSave({
          bestScore: Math.max(saveData.bestScore, Math.floor(G.score)),
          bestDistance: Math.max(saveData.bestDistance, Math.floor(G.playerDist)),
          stage: Math.max(saveData.stage, Math.min(TOTAL_CHECKPOINTS, G.stageIndex + 1)),
          clearedCount: Math.max(saveData.clearedCount, Math.min(TOTAL_CHECKPOINTS, G.checkpointsCleared)),
          lastScore: Math.floor(G.score),
          lastPlayed: Date.now(),
        });
      }
    }

    const nowMs = performance.now();
    if (nowMs - lastMidSaveMs > MID_SAVE_INTERVAL_MS) {
      persistSave({
        bestScore: Math.max(saveData.bestScore, Math.floor(G.score)),
        bestDistance: Math.max(saveData.bestDistance, Math.floor(G.playerDist)),
        lastScore: Math.floor(G.score),
        lastPlayed: Date.now(),
      });
    }
  } else if (G.phase === 'ready') {
    // Live atmospheric showcase drive behind Ready Title Screen!
    G.speed = 11.5;
    G.playerDist += G.speed * dt;
    G.lateral = Math.sin(G.elapsed * 0.55) * 1.4;
    steerInput = Math.cos(G.elapsed * 0.55) * 0.35;
  }

  // Spring Suspension + Individual Mud-Rut Wheel Articulation
  G.steerSmoothed += (steerInput - G.steerSmoothed) * Math.min(1, dt * 10);
  G.wheelSpin += (G.speed / 0.47) * dt;

  const rutFreq = G.playerDist * (G.onBridge ? 2.4 : 0.72);
  const bumpAmp = G.onBridge ? 0.065 : G.inMud ? 0.14 : 0.085;
  const speedFactor = Math.min(1.2, G.speed / 18);

  const bFL = Math.sin(rutFreq * 1.3 + 0.2) * bumpAmp * speedFactor;
  const bFR = Math.sin(rutFreq * 1.3 + 2.4) * bumpAmp * speedFactor;
  const bRL = Math.sin(rutFreq * 1.3 - 1.1) * bumpAmp * speedFactor;
  const bRR = Math.sin(rutFreq * 1.3 + 1.1) * bumpAmp * speedFactor;
  G.wheelBounces[0] = bFL;
  G.wheelBounces[1] = bFR;
  G.wheelBounces[2] = bRL;
  G.wheelBounces[3] = bRR;

  const avgBump = (bFL + bFR + bRL + bRR) * 0.28 + (G.inMud ? Math.sin(G.elapsed * 14) * 0.035 : 0);
  if (isPlaying && Math.abs(avgBump) > 0.095 && Math.random() < dt * 3.5) {
    audio.playSuspensionThump(Math.min(1, Math.abs(avgBump) * 7));
  }

  suspension.update(dt, {
    steer: G.steerSmoothed * 1.05 + trackCurvature(G.playerDist) * G.speed * 0.4,
    accel: G.diffLockActive ? 1.15 : accelInput * 0.45,
    brake: braking ? 1.15 : 0,
    bump: avgBump,
    enabled: true,
  });

  // Update Trail Centerline Anchor & World Geometry
  baseTrackX = trackCenterX(G.playerDist);
  baseTrackSlopeX = trackSlopeX(G.playerDist);
  baseTrackY = trackHeightY(G.playerDist);
  baseTrackSlopeY = trackSlopeY(G.playerDist);

  updateTrailMeshes();
  updateInstancedWorld(dt);

  // Position SUV & Apply Spring Suspension Chassis Articulation
  suv.root.position.set(G.lateral, 0, 0);
  suv.root.rotation.y = -G.steerSmoothed * 0.14;
  suv.chassisGroup.position.y = suspension.heave;
  suv.chassisGroup.rotation.z = suspension.roll;
  suv.chassisGroup.rotation.x = suspension.pitch;
  suv.updateWheels(G.wheelSpin, -G.steerSmoothed, G.wheelBounces);
  suv.updateLights({
    braking,
    diffLock: G.diffLockActive,
    inMud: G.inMud,
    bloomOn: fxState.bloom,
    reflectOn: fxState.reflections,
  });

  // Sync Puddle Reflection Uniforms to Live 4x4 Position & Taillights
  puddleMat.uniforms.uTime.value = G.elapsed;
  puddleMat.uniforms.uCarPos.value.set(G.lateral, 0, 0);
  puddleMat.uniforms.uBrakeBoost.value = braking ? 1.0 : 0.0;

  // Dynamic Chase Camera with Smooth Follow + Suspension Shake
  const shakeX = G.shakeTimer > 0 ? (Math.random() - 0.5) * G.shakeAmp : 0;
  const shakeY = G.shakeTimer > 0 ? (Math.random() - 0.5) * G.shakeAmp : 0;
  const targetCamX = G.lateral * 0.68 + G.steerSmoothed * 0.55 + shakeX;
  const targetCamY = (G.diffLockActive ? 3.15 : 3.4) + suspension.heave * 0.35 + shakeY;
  const targetCamZ = G.diffLockActive ? 8.85 : 8.15;

  camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 7.5);
  camera.position.y += (targetCamY - camera.position.y) * Math.min(1, dt * 7.5);
  camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, dt * 5.5);

  const lookAheadX = (trackCenterX(G.playerDist + 24) - (baseTrackX + baseTrackSlopeX * 24)) * 0.42 + G.lateral * 0.45;
  camera.lookAt(lookAheadX, 1.38, -16);

  // Update 3D Rain System & Engine Audio
  rainSystem.update(dt, camera.position.x, -12, G.speed);
  audio.updateEngine({
    speedRatio: Math.min(1.2, G.speed / 24),
    throttle: input.accel ? 1 : braking ? 0 : 0.5,
    diffLock: G.diffLockActive,
    inMud: G.inMud,
    active: isPlaying,
  });
}

// =========================================================================
// Resize, Input Handling & Lifecycle Guards
// =========================================================================
function handleResize() {
  const stageSize =
    window.GamesParkLandscape && typeof window.GamesParkLandscape.getStageSize === 'function'
      ? window.GamesParkLandscape.getStageSize(worldEl)
      : { width: worldEl.clientWidth || window.innerWidth, height: worldEl.clientHeight || window.innerHeight };

  const w = Math.max(1, Math.floor(stageSize.width));
  const h = Math.max(1, Math.floor(stageSize.height));
  currentProfile = getQualityProfile();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, currentProfile.dprCap));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  screenFx.resize(w, h);
}

function detectTouchDevice() {
  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.isTouchDevice === 'function') {
    return window.GamesParkLandscape.isTouchDevice();
  }
  return (
    (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
    (navigator.maxTouchPoints || 0) > 0
  );
}

function setTouchVisible(visible) {
  touchControls.classList.toggle('is-visible', visible);
  touchControls.classList.toggle('is-forced-off', !visible);
  btnTouchToggle.setAttribute('aria-pressed', String(visible));
}

function syncMuteIcon() {
  const muted = audio.isMuted();
  iconSndOn.hidden = muted;
  iconSndOff.hidden = !muted;
  btnMute.setAttribute('aria-pressed', String(muted));
}

function clearInputs() {
  input.left = false;
  input.right = false;
  input.accel = false;
  input.brake = false;
  input.boost = false;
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
    e.preventDefault();
  }
  audio.unlock();

  if (code === 'ArrowLeft' || code === 'KeyA') input.left = true;
  else if (code === 'ArrowRight' || code === 'KeyD') input.right = true;
  else if (code === 'ArrowUp' || code === 'KeyW') input.accel = true;
  else if (code === 'ArrowDown' || code === 'KeyS') input.brake = true;
  else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') input.boost = true;
  else if (code === 'KeyP' || code === 'Escape') {
    if (G.phase === 'playing') setUiPhase('paused');
    else if (G.phase === 'paused') setUiPhase('playing');
  } else if (code === 'KeyM') {
    audio.toggleMute();
    syncMuteIcon();
  } else if (code === 'KeyR' && G.phase !== 'ready') {
    startRun({ endless: G.endless });
  } else if (code === 'Enter' && G.phase === 'ready') {
    startRun({ endless: false });
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') input.left = false;
  else if (code === 'ArrowRight' || code === 'KeyD') input.right = false;
  else if (code === 'ArrowUp' || code === 'KeyW') input.accel = false;
  else if (code === 'ArrowDown' || code === 'KeyS') input.brake = false;
  else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') input.boost = false;
});

function bindTouchButton(selector, keyName) {
  const btn = touchControls.querySelector(selector);
  if (!btn) return;
  const setHeld = (held, e) => {
    if (e && e.cancelable) e.preventDefault();
    if (held) audio.unlock();
    input[keyName] = held;
    btn.classList.toggle('is-pressed', held);
  };
  btn.addEventListener('pointerdown', (e) => setHeld(true, e));
  btn.addEventListener('pointerup', (e) => setHeld(false, e));
  btn.addEventListener('pointercancel', (e) => setHeld(false, e));
  btn.addEventListener('lostpointercapture', (e) => setHeld(false, e));
}

bindTouchButton('[data-touch="left"]', 'left');
bindTouchButton('[data-touch="right"]', 'right');
bindTouchButton('[data-touch="brake"]', 'brake');
bindTouchButton('[data-touch="boost"]', 'boost');

btnStart.addEventListener('click', () => startRun({ endless: false }));
btnEndless.addEventListener('click', () => startRun({ endless: true }));
btnResume.addEventListener('click', () => {
  audio.unlock();
  setUiPhase('playing');
});
btnPause.addEventListener('click', () => {
  if (G.phase === 'playing') setUiPhase('paused');
});
btnRestart.addEventListener('click', () => startRun({ endless: G.endless }));
btnPauseRestart.addEventListener('click', () => startRun({ endless: G.endless }));
btnPauseReset.addEventListener('click', () => {
  clearInputs();
  resetRunState({ endless: false });
  setUiPhase('ready');
  syncHud();
});
btnEndContinue.addEventListener('click', () => continueEndlessFromVictory());
btnEndRestart.addEventListener('click', () => startRun({ endless: G.endless }));
btnEndReset.addEventListener('click', () => {
  clearInputs();
  resetRunState({ endless: false });
  setUiPhase('ready');
  syncHud();
});
btnMute.addEventListener('click', () => {
  audio.unlock();
  audio.toggleMute();
  syncMuteIcon();
});
btnTouchToggle.addEventListener('click', () => {
  const next = manualTouchOverride === null ? !touchControls.classList.contains('is-visible') : !manualTouchOverride;
  manualTouchOverride = next;
  setTouchVisible(next);
});

window.addEventListener('resize', handleResize);
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(() => {
    handleResize();
    if (manualTouchOverride === null) setTouchVisible(detectTouchDevice());
  });
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInputs();
    if (G.phase === 'playing') {
      setUiPhase('paused');
    }
  }
});

bindWebGLRecovery(
  canvas,
  () => {
    contextLost = true;
    clearInputs();
    if (G.phase === 'playing') setUiPhase('paused');
  },
  () => {
    contextLost = false;
    applyAllFx();
    handleResize();
  }
);

storage.attachLifecycleFlush(() => ({
  ...saveData,
  bestScore: Math.max(saveData.bestScore, Math.floor(G.score)),
  bestDistance: Math.max(saveData.bestDistance, Math.floor(G.playerDist)),
  lastScore: Math.floor(G.score),
  lastPlayed: Date.now(),
}));

let graphicsHooked = false;
function bindGraphicsGovernor() {
  if (graphicsHooked || !window.GamesParkGraphics) return;
  graphicsHooked = true;
  window.GamesParkGraphics.onChange(() => {
    applyAllFx();
    handleResize();
  });
  fpsGovernor = window.GamesParkGraphics.createFpsGovernor({
    thresholdFps: 42,
    windowMs: 2200,
    onStepDown: () => {
      applyAllFx();
      handleResize();
    },
  });
  applyAllFx();
  handleResize();
}
bindGraphicsGovernor();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bindGraphicsGovernor, { once: true });
} else {
  setTimeout(bindGraphicsGovernor, 0);
}

// =========================================================================
// Public Automated Test & Telemetry Hook (window.__GA__)
// =========================================================================
function getState() {
  const st = getCurrentStageDef();
  const rStats = getRendererStats(renderer);
  return {
    phase: G.phase,
    score: Math.floor(G.score),
    bestScore: saveData.bestScore,
    stage: st.id,
    stageName: st.name,
    checkpoint: G.checkpointsCleared,
    totalCheckpoints: TOTAL_CHECKPOINTS,
    endless: G.endless,
    distance: Math.floor(G.playerDist),
    speedKmh: Math.round(G.speed * 3.2),
    traction: Math.round(G.traction),
    diffLock: Math.round(G.diffLock),
    stability: Math.round(G.stability),
    mudSplashCount: G.mudSplashCount,
    fx: { ...fxState },
    quality: getQualityProfile().tier,
    drawCalls: rStats.calls,
    triangles: rStats.triangles,
  };
}

function getStats() {
  const rStats = getRendererStats(renderer);
  return {
    ...rStats,
    fps: fpsGovernor ? fpsGovernor.getFps() : 60,
    quality: getQualityProfile().tier,
    fx: { ...fxState },
    save: { ...saveData },
  };
}

window.__GA__ = {
  version: 1,
  getState,
  start(opts) {
    startRun(opts || {});
    return getState();
  },
  reset(opts) {
    clearInputs();
    resetRunState(opts || {});
    setUiPhase('ready');
    syncHud();
    return getState();
  },
  getStats,
  setFxAll,
  toggleFx,
};

// =========================================================================
// Main Animation Loop
// =========================================================================
let lastTime = 0;

function animate(now) {
  requestAnimationFrame(animate);
  if (contextLost) return;
  if (!lastTime) lastTime = now;
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  if (fpsGovernor && G.phase === 'playing') {
    fpsGovernor.sample(dt);
  }

  if (G.phase === 'playing' || G.phase === 'ready') {
    stepGameplay(dt);
    if (G.phase === 'playing') syncHud();
  }

  renderer.render(scene, camera);
  screenFx.render(dt, {
    motionBlur: fxState.raingrade && G.diffLockActive,
    speedRatio: Math.min(1, G.speed / 28),
    speedColor: 'rgba(253,224,71,0.34)',
    windshieldDrops: fxState.raingrade,
    colorGrading: fxState.raingrade,
    gradePreset: 'warm-forest',
  });
}

// =========================================================================
// Boot
// =========================================================================
setTouchVisible(detectTouchDevice());
resetRunState({ endless: false });
syncReadyStats();
syncHud();
syncMuteIcon();
setUiPhase('ready');
handleResize();

void storage.hydrate((recovered) => {
  saveData = recovered;
  syncReadyStats();
});

window.__GA_READY__ = true;
requestAnimationFrame(animate);
