import {
  THREE,
  getQualityProfile,
  createCinemaRenderer,
  bindWebGLRecovery,
  getRendererStats,
  createRainSystem,
  createScreenFxOverlay,
  createFxToggleHud,
} from '../../../js/three-cinema.js';
import {
  PerlinNoise2D,
  SplineRoad,
  PoissonDisk2D,
  createTerrainLayerTextures,
  createSplatTerrainMaterial,
  buildSplatChunkGeometry,
  createPlanarReflector,
  WaterRippleGrid,
  createWaterShaderMaterial,
  applyWindShader,
  createAtmosphericSkyDome,
  createVolumetricCloudLayer,
  createSelectiveBloomPass,
  RallySuspension4W,
  WorldChunkStreamer,
} from '../../../js/three-realism.js';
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
} from './vehicles.js';
import { OffroadAudio } from './audio.js';
import { createGameStorage, GAME_ID, SAVE_KEY } from './storage.js';

window.__GA_READY__ = false;

const CHECKPOINTS = [
  { id: 1, name: 'Pine Ridge', startDist: 0, targetDist: 550, rainMul: 0.92, fogDensity: 0.0135 },
  { id: 2, name: 'Mud Basin', startDist: 550, targetDist: 1200, rainMul: 1.05, fogDensity: 0.015 },
  { id: 3, name: 'Mist Creek', startDist: 1200, targetDist: 1950, rainMul: 1.18, fogDensity: 0.0165 },
  { id: 4, name: 'Timber Gorge', startDist: 1950, targetDist: 2800, rainMul: 1.28, fogDensity: 0.0178 },
  { id: 5, name: 'Summit Camp', startDist: 2800, targetDist: 3750, rainMul: 1.38, fogDensity: 0.019 },
];
const TOTAL_CHECKPOINTS = CHECKPOINTS.length;
const ENDLESS_STEP_DIST = 950;
const TRAIL_HALF_WIDTH = 5.3;
const BANK_LIMIT = 5.8;
const BRIDGE_FIRST_DIST = 235;
const BRIDGE_SPACING = 260;
const MID_SAVE_INTERVAL_MS = 1800;

const CHUNK_SLOTS = 7;
const CHUNK_LEN = 64;
const BEHIND_SLOTS = 1;

const TREES_PER_SLOT = 38;
const FERNS_PER_SLOT = 26;
const SCENIC_BOULDERS_PER_SLOT = 10;
const HAZARD_BOULDERS_PER_SLOT = 3;
const BOULDERS_PER_SLOT = SCENIC_BOULDERS_PER_SLOT + HAZARD_BOULDERS_PER_SLOT;
const SCENIC_LOGS_PER_SLOT = 4;
const HAZARD_LOGS_PER_SLOT = 2;
const LOGS_PER_SLOT = SCENIC_LOGS_PER_SLOT + HAZARD_LOGS_PER_SLOT;
const PUDDLES_PER_SLOT = 4;
const BRIDGES_PER_SLOT = 1;

const MAX_TREES = CHUNK_SLOTS * TREES_PER_SLOT;
const MAX_FERNS = CHUNK_SLOTS * FERNS_PER_SLOT;
const MAX_BOULDERS = CHUNK_SLOTS * BOULDERS_PER_SLOT;
const MAX_LOGS = CHUNK_SLOTS * LOGS_PER_SLOT;
const MAX_PUDDLES = CHUNK_SLOTS * PUDDLES_PER_SLOT;
const MAX_BRIDGES = CHUNK_SLOTS * BRIDGES_PER_SLOT;
const MAX_SPLASH = 64;

const FX_LAYERS = [
  { id: 'geometry', label: '1. Detailed Geometry', defaultOn: true },
  { id: 'pbr', label: '2. Perlin Splat PBR', defaultOn: true },
  { id: 'reflections', label: '3. Planar & Water', defaultOn: true },
  { id: 'windclouds', label: '4. Wind & Clouds', defaultOn: true },
  { id: 'bloom', label: '5. Selective Bloom', defaultOn: true },
  { id: 'fog', label: '6. Volumetric Fog', defaultOn: true },
  { id: 'raingrade', label: '7. Color Grade + Rain', defaultOn: true },
];

// =========================================================================
// DOM References
// =========================================================================
const worldEl = document.getElementById('world');
const canvas = document.getElementById('game-canvas');
const btnHub = document.getElementById('btn-hub');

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
const hudSpeedUnit = document.getElementById('hud-speed-unit');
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
const btnAutoGas = document.getElementById('btn-autogas');
const btnCam = document.getElementById('btn-cam');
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

if (btnHub) {
  let embedded = false;
  try {
    embedded = window.self !== window.top;
  } catch {
    embedded = true;
  }
  if (embedded) btnHub.hidden = true;
}

// =========================================================================
// Math & Deterministic Utilities
// =========================================================================
function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

function wrapAngle(rad) {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isNearCheckpointDist(dist, margin = 20) {
  for (let i = 0; i < CHECKPOINTS.length; i += 1) {
    if (Math.abs(dist - CHECKPOINTS[i].targetDist) < margin) return true;
  }
  if (dist > CHECKPOINTS[CHECKPOINTS.length - 1].targetDist) {
    const beyond = dist - CHECKPOINTS[CHECKPOINTS.length - 1].targetDist;
    const rem = beyond % ENDLESS_STEP_DIST;
    if (rem < margin || ENDLESS_STEP_DIST - rem < margin) return true;
  }
  return false;
}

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
// World-Space Perlin Heightfield + Winding SplineRoad + Creek Bridges
// =========================================================================
const terrainNoise = new PerlinNoise2D(4049);
const splineRoad = new SplineRoad({
  seed: 2026,
  width: TRAIL_HALF_WIDTH * 2,
  curveAmp: 1.0,
  elevAmp: 1.0,
  searchRadius: 36,
  startAtOrigin: true,
});

const bridgeMetaCache = new Map();
function getBridgeMeta(k) {
  const idx = Math.max(0, k | 0);
  let meta = bridgeMetaCache.get(idx);
  if (!meta) {
    const dist = BRIDGE_FIRST_DIST + idx * BRIDGE_SPACING;
    const s = splineRoad.sampleAt(dist);
    meta = {
      k: idx,
      dist,
      x: s.x,
      y: s.y,
      z: s.z,
      tx: s.tx,
      tz: s.tz,
      rx: s.rx,
      rz: s.rz,
      yaw: s.yaw,
    };
    bridgeMetaCache.set(idx, meta);
  }
  return meta;
}

const bridgeCheckScratch = { meta: null, along: 999, across: 999 };
function queryNearestBridge(wx, wz, out) {
  const estK = Math.max(0, Math.round((-wz - BRIDGE_FIRST_DIST) / BRIDGE_SPACING));
  const meta = getBridgeMeta(estK);
  const dx = wx - meta.x;
  const dz = wz - meta.z;
  out.meta = meta;
  out.along = dx * meta.tx + dz * meta.tz;
  out.across = dx * meta.rx + dz * meta.rz;
  return out;
}

function isNearAnyBridgeDist(dist, margin = 16) {
  const k = Math.max(0, Math.round((dist - BRIDGE_FIRST_DIST) / BRIDGE_SPACING));
  return Math.abs(dist - (BRIDGE_FIRST_DIST + k * BRIDGE_SPACING)) < margin;
}

const RUT_CENTER = TRAIL_HALF_WIDTH * 0.46;
const RUT_INV_SIGMA2 = 1 / (TRAIL_HALF_WIDTH * 0.24 * (TRAIL_HALF_WIDTH * 0.24));

function evalTerrainSurfaceY(wx, wz, roadY, lat) {
  const absLat = Math.abs(lat);
  const rMask = 1 - smoothstep(TRAIL_HALF_WIDTH * 0.78, TRAIL_HALF_WIDTH * 1.24, absLat);
  const rutL = Math.exp(-((lat + RUT_CENTER) * (lat + RUT_CENTER)) * RUT_INV_SIGMA2);
  const rutR = Math.exp(-((lat - RUT_CENTER) * (lat - RUT_CENTER)) * RUT_INV_SIGMA2);
  const mudRut = clamp((rutL + rutR) * rMask, 0, 1);

  const rutDip = -mudRut * 0.12 + rMask * 0.032;
  const microBump = terrainNoise.noise2D(wx * 0.19, wz * 0.19) * 0.095 * rMask;

  // Wide, organic mossy shoulder next to the trail before rolling hills rise gradually
  const gentleBerm =
    smoothstep(TRAIL_HALF_WIDTH * 0.92, TRAIL_HALF_WIDTH * 2.25, absLat) * 0.72;
  const hillBlend = smoothstep(TRAIL_HALF_WIDTH * 1.45, TRAIL_HALF_WIDTH * 6.2, absLat);

  let sideSlope = gentleBerm;
  if (hillBlend > 0.001) {
    const fbmPos = terrainNoise.fbm2D(wx * 0.02, wz * 0.02, 4, 2.0, 0.5) * 0.5 + 0.5;
    const ridge = terrainNoise.ridge2D(wx * 0.012, wz * 0.012, 3, 2.0, 0.5);
    const hills = fbmPos * 4.8 + ridge * 5.2;
    sideSlope += hillBlend * (0.85 + Math.max(0, absLat - 9.0) * 0.11 + hills);
  }

  let wy = roadY + rutDip + microBump + sideSlope;

  queryNearestBridge(wx, wz, bridgeCheckScratch);
  const absAlong = Math.abs(bridgeCheckScratch.along);
  if (absAlong < 11.5) {
    const ravine = smoothstep(11.5, 4.8, absAlong);
    const creekBed =
      bridgeCheckScratch.meta.y - 2.25 + terrainNoise.noise2D(wx * 0.15, wz * 0.15) * 0.22;
    wy = wy * (1 - ravine) + creekBed * ravine;
  }

  return wy;
}

function estimateLocalSlope(wx, wz, roadY, lat) {
  const d = 1.25;
  const h0 = evalTerrainSurfaceY(wx, wz, roadY, lat);
  const hL = evalTerrainSurfaceY(wx - d, wz, roadY, lat - d);
  const hR = evalTerrainSurfaceY(wx + d, wz, roadY, lat + d);
  return Math.max(Math.abs(hR - h0), Math.abs(h0 - hL)) / d;
}

function chunkHeightFn(wx, wz, roadSample, lat) {
  return evalTerrainSurfaceY(wx, wz, roadSample.y, lat);
}

const groundRoadScratch = {
  dist: 0,
  lateral: 0,
  x: 0,
  y: 0,
  z: 0,
  tx: 0,
  ty: 0,
  tz: -1,
  rx: 1,
  rz: 0,
  yaw: 0,
  slope: 0,
  curvature: 0,
};

function sampleGroundY(wx, wz, hintDist) {
  const hint = Number.isFinite(hintDist) ? hintDist : G.roadDist;
  splineRoad.nearestSample(wx, wz, hint, groundRoadScratch);
  const terrainY = evalTerrainSurfaceY(wx, wz, groundRoadScratch.y, groundRoadScratch.lateral);

  queryNearestBridge(wx, wz, bridgeCheckScratch);
  const absAlong = Math.abs(bridgeCheckScratch.along);
  if (absAlong <= 9.1 && Math.abs(bridgeCheckScratch.across) <= 4.75) {
    const ramp = absAlong <= 7.45 ? 1.0 : 1 - smoothstep(7.45, 9.1, absAlong);
    const plankRipple = absAlong <= 7.45 ? Math.sin(bridgeCheckScratch.along * 3.35) * 0.018 : 0;
    const deckY = bridgeCheckScratch.meta.y + 0.19 + plankRipple;
    return terrainY + Math.max(0, deckY - terrainY) * ramp;
  }

  return terrainY;
}

function sampleGroundYAtCar(wx, wz) {
  return sampleGroundY(wx, wz, G.roadDist);
}

// =========================================================================
// Three.js Cinema & 3D Realism Pipeline Setup
// =========================================================================
const renderer = createCinemaRenderer(canvas, { exposure: 1.16 });
const scene = new THREE.Scene();
const FOG_BASE_COLOR = new THREE.Color(0x0c1e24);
scene.background = FOG_BASE_COLOR.clone();

const skyDome = createAtmosphericSkyDome(renderer, 'rainy-forest', { radius: 175 });
scene.add(skyDome.skyMesh);
scene.environment = skyDome.envMap;

const cloudLayer = createVolumetricCloudLayer({
  count: 58,
  minY: 22,
  maxY: 48,
  spread: 190,
  windX: 3.6,
  windZ: 1.8,
  opacity: 0.68,
});
cloudLayer.setPreset('rainy-forest');
scene.add(cloudLayer.group);

const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.25, 340);
camera.position.set(0, 3.55, 8.1);

const hemiLight = new THREE.HemisphereLight(0x8bc0d0, 0x1b2d22, 1.24);
scene.add(hemiLight);

const moonLight = new THREE.DirectionalLight(0xc2e2ef, 1.18);
moonLight.position.set(16, 28, -14);
scene.add(moonLight);

const warmFillLight = new THREE.DirectionalLight(0xffbe76, 0.52);
warmFillLight.position.set(-10, 8, 12);
scene.add(warmFillLight);

const pbrTextures = createForestPBRTextures();
const terrainLayerTex = createTerrainLayerTextures(256);

const splatTerrainMat = createSplatTerrainMaterial(terrainLayerTex, {
  fogColor: 0x0c1e24,
  fogDensity: CHECKPOINTS[0].fogDensity,
  uvScaleMud: 1.0,
  uvScaleGrass: 0.14,
  uvScaleRock: 0.11,
  rockSlopeStart: 0.16,
  rockSlopeEnd: 0.42,
  rockHeightStart: 6.5,
  rockHeightEnd: 16.0,
  headlightRange: 52.0,
  headlightCone: 0.62,
});

const planarReflector = createPlanarReflector(renderer, {
  size: 512,
  resolutionScale: 0.5,
  clipBias: 0.03,
});

const rippleGrid = new WaterRippleGrid({
  cells: 40,
  spacing: 0.45,
  speed: 2.8,
  damping: 1.4,
});

function enableInstancedWaterShader(mat) {
  if (!mat.vertexShader.includes('USE_INSTANCING')) {
    mat.vertexShader = mat.vertexShader.replace(
      'vec4 wp = modelMatrix * vec4(position, 1.0);',
      'vec4 lp = vec4(position, 1.0);\n#ifdef USE_INSTANCING\n  lp = instanceMatrix * lp;\n#endif\nvec4 wp = modelMatrix * lp;'
    );
  }
  return mat;
}

const puddleWaterMat = enableInstancedWaterShader(
  createWaterShaderMaterial({
    reflectTex: planarReflector.texture,
    reflectMatrix: planarReflector.matrix,
    realPlanar: true,
    puddleShape: true,
    waterColor: 0x0b161a,
    skyHorizonColor: 0x2e4e5c,
    skyZenithColor: 0x081520,
    distortion: 0.026,
    opacity: 0.92,
    fogColor: 0x0c1e24,
    fogDensity: CHECKPOINTS[0].fogDensity,
  })
);

const creekWaterMat = enableInstancedWaterShader(
  createWaterShaderMaterial({
    reflectTex: planarReflector.texture,
    reflectMatrix: planarReflector.matrix,
    realPlanar: true,
    puddleShape: false,
    waterColor: 0x071b24,
    skyHorizonColor: 0x355c6a,
    skyZenithColor: 0x0a1c2b,
    distortion: 0.034,
    opacity: 0.94,
    fogColor: 0x0c1e24,
    fogDensity: CHECKPOINTS[0].fogDensity,
  })
);

const bloomPass = createSelectiveBloomPass(renderer, {
  scale: 0.3,
  strength: 0.56,
  threshold: 0.88,
});

const suv = createOffroadSUV(pbrTextures);
scene.add(suv.root);

// =========================================================================
// World-Space InstancedMesh Pools + GPU Wind Shader
// =========================================================================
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
const creekGeo = new THREE.PlaneGeometry(1, 1);
creekGeo.rotateX(-Math.PI / 2);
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

const foliageWind = applyWindShader(foliageMat, {
  baseY: 2.0,
  windStrength: 0.30,
  frequency: 1.55,
  dirX: 0.86,
  dirZ: 0.51,
});
const fernWind = applyWindShader(fernMat, {
  sharedUniforms: { uTime: foliageWind.uniforms.uTime },
  baseY: 0.05,
  windStrength: 0.36,
  frequency: 2.15,
  dirX: 0.86,
  dirZ: 0.51,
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
const puddleInst = new THREE.InstancedMesh(puddleGeo, puddleWaterMat, MAX_PUDDLES);
const bridgeInst = new THREE.InstancedMesh(bridgeGeo, bridgeMat, MAX_BRIDGES);
const creekInst = new THREE.InstancedMesh(creekGeo, creekWaterMat, MAX_BRIDGES);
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
  creekInst,
  splashInst,
]) {
  inst.frustumCulled = false;
  scene.add(inst);
}
foliageBlkInst.visible = false;
boulderBlkInst.visible = false;
puddleInst.renderOrder = 2;
creekInst.renderOrder = 2;

const checkpointArch = buildCheckpointArchGroup(pbrTextures);
scene.add(checkpointArch.group);

const rainSystem = createRainSystem(640, { w: 48, h: 24, d: 64 });
scene.add(rainSystem.mesh);

const planarHideList = [puddleInst, creekInst, rainSystem.mesh];

const screenFx = createScreenFxOverlay(worldEl, { dropletCount: 36 });
const audio = new OffroadAudio();

// =========================================================================
// WorldChunkStreamer (7 Chunks x 64m = 448m Active World Span)
// =========================================================================
const tmpObj = new THREE.Object3D();
const chunkRoadScratch = {
  dist: 0,
  lateral: 0,
  x: 0,
  y: 0,
  z: 0,
  tx: 0,
  ty: 0,
  tz: -1,
  rx: 1,
  rz: 0,
  yaw: 0,
  slope: 0,
  curvature: 0,
};
const hiddenMatrix = new THREE.Matrix4().compose(
  new THREE.Vector3(0, -250, 0),
  new THREE.Quaternion(),
  new THREE.Vector3(0.0001, 0.0001, 0.0001)
);

let currentProfile = getQualityProfile();

function uploadSlotInstances(slot) {
  const si = slot.slotIndex;
  const densityScale = clamp(currentProfile.instanceScale || 1, 0.35, 1.0);

  // 1. Pine Trees (deeply seated into forest slope)
  const treeBase = si * TREES_PER_SLOT;
  const treeMax = Math.max(10, Math.round(TREES_PER_SLOT * densityScale));
  const treeCount = Math.min(slot.trees.length, treeMax);
  for (let i = 0; i < TREES_PER_SLOT; i += 1) {
    const idx = treeBase + i;
    if (i < treeCount) {
      const t = slot.trees[i];
      tmpObj.position.set(t.x, t.y - 0.58, t.z);
      tmpObj.rotation.set(t.leanX, t.rotY, t.leanZ);
      tmpObj.scale.set(t.scale, t.scale, t.scale);
      tmpObj.updateMatrix();
      trunkInst.setMatrixAt(idx, tmpObj.matrix);
      foliageDetInst.setMatrixAt(idx, tmpObj.matrix);
      foliageBlkInst.setMatrixAt(idx, tmpObj.matrix);
    } else {
      trunkInst.setMatrixAt(idx, hiddenMatrix);
      foliageDetInst.setMatrixAt(idx, hiddenMatrix);
      foliageBlkInst.setMatrixAt(idx, hiddenMatrix);
    }
  }
  trunkInst.instanceMatrix.needsUpdate = true;
  foliageDetInst.instanceMatrix.needsUpdate = true;
  foliageBlkInst.instanceMatrix.needsUpdate = true;

  // 2. Ferns
  const fernBase = si * FERNS_PER_SLOT;
  const fernMax = Math.max(6, Math.round(FERNS_PER_SLOT * densityScale));
  const fernCount = Math.min(slot.ferns.length, fernMax);
  for (let i = 0; i < FERNS_PER_SLOT; i += 1) {
    const idx = fernBase + i;
    if (i < fernCount) {
      const f = slot.ferns[i];
      tmpObj.position.set(f.x, f.y - 0.14, f.z);
      tmpObj.rotation.set(0, f.rotY, 0);
      tmpObj.scale.set(f.scale, f.scale, f.scale);
      tmpObj.updateMatrix();
      fernInst.setMatrixAt(idx, tmpObj.matrix);
    } else {
      fernInst.setMatrixAt(idx, hiddenMatrix);
    }
  }
  fernInst.instanceMatrix.needsUpdate = true;

  // 3. Boulders (Scenic embedded deep into moss + Road Hazards)
  const bBase = si * BOULDERS_PER_SLOT;
  for (let i = 0; i < BOULDERS_PER_SLOT; i += 1) {
    const idx = bBase + i;
    if (i < slot.boulders.length) {
      const b = slot.boulders[i];
      const yOff = b.hazard ? 0.08 : -0.34 * b.scale;
      tmpObj.position.set(b.x, b.y + yOff, b.z);
      tmpObj.rotation.set(0, b.rotY, 0);
      tmpObj.scale.set(b.scale, b.scale, b.scale);
      tmpObj.updateMatrix();
      boulderDetInst.setMatrixAt(idx, tmpObj.matrix);
      boulderBlkInst.setMatrixAt(idx, tmpObj.matrix);
    } else {
      boulderDetInst.setMatrixAt(idx, hiddenMatrix);
      boulderBlkInst.setMatrixAt(idx, hiddenMatrix);
    }
  }
  boulderDetInst.instanceMatrix.needsUpdate = true;
  boulderBlkInst.instanceMatrix.needsUpdate = true;

  // 4. Fallen Timber Logs
  const lBase = si * LOGS_PER_SLOT;
  for (let i = 0; i < LOGS_PER_SLOT; i += 1) {
    const idx = lBase + i;
    if (i < slot.logs.length) {
      const l = slot.logs[i];
      tmpObj.position.set(l.x, l.y + (l.hazard ? -0.04 : -0.16), l.z);
      tmpObj.rotation.set(0, l.rotY, 0);
      tmpObj.scale.set(l.scale, l.scale, l.scale);
      tmpObj.updateMatrix();
      logInst.setMatrixAt(idx, tmpObj.matrix);
    } else {
      logInst.setMatrixAt(idx, hiddenMatrix);
    }
  }
  logInst.instanceMatrix.needsUpdate = true;

  // 5. Muddy Puddles
  const pBase = si * PUDDLES_PER_SLOT;
  for (let i = 0; i < PUDDLES_PER_SLOT; i += 1) {
    const idx = pBase + i;
    if (i < slot.puddles.length) {
      const p = slot.puddles[i];
      tmpObj.position.set(p.x, p.y + 0.03, p.z);
      tmpObj.rotation.set(0, p.yaw, 0);
      tmpObj.scale.set(p.rx * 2, 1, p.rz * 2);
      tmpObj.updateMatrix();
      puddleInst.setMatrixAt(idx, tmpObj.matrix);
    } else {
      puddleInst.setMatrixAt(idx, hiddenMatrix);
    }
  }
  puddleInst.instanceMatrix.needsUpdate = true;

  // 6. Wooden Creek Bridge + Shimmering Creek Water Plane
  if (slot.bridge) {
    const br = slot.bridge;
    tmpObj.position.set(br.x, br.y, br.z);
    tmpObj.rotation.set(0, br.yaw, 0);
    tmpObj.scale.set(1, 1, 1);
    tmpObj.updateMatrix();
    bridgeInst.setMatrixAt(si, tmpObj.matrix);

    tmpObj.position.set(br.x, br.y - 1.05, br.z);
    tmpObj.rotation.set(0, br.yaw, 0);
    tmpObj.scale.set(56, 1, 17);
    tmpObj.updateMatrix();
    creekInst.setMatrixAt(si, tmpObj.matrix);
  } else {
    bridgeInst.setMatrixAt(si, hiddenMatrix);
    creekInst.setMatrixAt(si, hiddenMatrix);
  }
  bridgeInst.instanceMatrix.needsUpdate = true;
  creekInst.instanceMatrix.needsUpdate = true;
}

function buildForestChunk(slot, chunkIndex, startDist, endDist) {
  // 1. Rebuild world-space splat terrain geometry in-place (zero allocation)
  buildSplatChunkGeometry({
    geometry: slot.terrainGeo,
    startDist,
    chunkLen: CHUNK_LEN,
    road: splineRoad,
    roadHalfWidth: TRAIL_HALF_WIDTH,
    halfWidth: 54,
    segsX: 28,
    segsZ: 24,
    noise: terrainNoise,
    heightFn: chunkHeightFn,
    uvRepeatDist: 14.0,
  });

  slot.trees.length = 0;
  slot.ferns.length = 0;
  slot.boulders.length = 0;
  slot.logs.length = 0;
  slot.puddles.length = 0;
  slot.bridge = null;

  // 2. Check for a Wooden Creek Bridge inside [startDist, endDist)
  const kStart = Math.max(0, Math.floor((startDist - BRIDGE_FIRST_DIST) / BRIDGE_SPACING));
  for (let k = kStart; k <= kStart + 1; k += 1) {
    const bd = BRIDGE_FIRST_DIST + k * BRIDGE_SPACING;
    if (bd >= startDist && bd < endDist) {
      slot.bridge = getBridgeMeta(k);
      break;
    }
  }

  // 3. Compute tight XZ bounding box for Poisson-Disk organic forest scatter
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i <= 4; i += 1) {
    const d = startDist + (i / 4) * CHUNK_LEN;
    splineRoad.sampleAt(d, chunkRoadScratch);
    if (chunkRoadScratch.x < minX) minX = chunkRoadScratch.x;
    if (chunkRoadScratch.x > maxX) maxX = chunkRoadScratch.x;
    if (chunkRoadScratch.z < minZ) minZ = chunkRoadScratch.z;
    if (chunkRoadScratch.z > maxZ) maxZ = chunkRoadScratch.z;
  }
  minX -= 46;
  maxX += 46;
  minZ -= 8;
  maxZ += 8;

  const baseSeed = ((chunkIndex + 10000) * 2654435761) >>> 0;
  const rand = mulberry32(baseSeed ^ 0x9e3779b9);

  // 4. Poisson-Disk Pine Forest Trees (respecting road + creek clearance)
  const treePts = PoissonDisk2D.sample({
    minX,
    maxX,
    minZ,
    maxZ,
    minDist: 7.4,
    seed: (baseSeed ^ 0x1a2b3c) >>> 0,
    maxPoints: TREES_PER_SLOT,
    filterFn: (wx, wz) => {
      splineRoad.nearestSample(wx, wz, startDist + CHUNK_LEN * 0.5, chunkRoadScratch);
      if (chunkRoadScratch.dist < startDist || chunkRoadScratch.dist >= endDist) return false;
      const absLat = Math.abs(chunkRoadScratch.lateral);
      if (absLat < 7.2 || absLat > 44.0) return false;
      queryNearestBridge(wx, wz, bridgeCheckScratch);
      if (Math.abs(bridgeCheckScratch.along) < 11.5) return false;
      return true;
    },
  });

  for (let i = 0; i < treePts.length; i += 1) {
    const pt = treePts[i];
    splineRoad.nearestSample(pt.x, pt.z, startDist + CHUNK_LEN * 0.5, chunkRoadScratch);
    const wy = evalTerrainSurfaceY(pt.x, pt.z, chunkRoadScratch.y, chunkRoadScratch.lateral);
    slot.trees.push({
      x: pt.x,
      y: wy,
      z: pt.z,
      scale: 0.84 + rand() * 0.72,
      rotY: rand() * Math.PI * 2,
      leanX: (rand() - 0.5) * 0.08,
      leanZ: (rand() - 0.5) * 0.08,
    });
  }

  // 5. Poisson-Disk Forest Ferns along gentle mossy shoulders
  const fernPts = PoissonDisk2D.sample({
    minX: minX + 26,
    maxX: maxX - 26,
    minZ,
    maxZ,
    minDist: 4.2,
    seed: (baseSeed ^ 0x4d5e6f) >>> 0,
    maxPoints: FERNS_PER_SLOT,
    filterFn: (wx, wz) => {
      splineRoad.nearestSample(wx, wz, startDist + CHUNK_LEN * 0.5, chunkRoadScratch);
      if (chunkRoadScratch.dist < startDist || chunkRoadScratch.dist >= endDist) return false;
      const absLat = Math.abs(chunkRoadScratch.lateral);
      if (absLat < 5.9 || absLat > 13.5) return false;
      queryNearestBridge(wx, wz, bridgeCheckScratch);
      if (Math.abs(bridgeCheckScratch.along) < 10.5) return false;
      if (estimateLocalSlope(wx, wz, chunkRoadScratch.y, chunkRoadScratch.lateral) > 0.38) return false;
      return true;
    },
  });

  for (let i = 0; i < fernPts.length; i += 1) {
    const pt = fernPts[i];
    splineRoad.nearestSample(pt.x, pt.z, startDist + CHUNK_LEN * 0.5, chunkRoadScratch);
    const wy = evalTerrainSurfaceY(pt.x, pt.z, chunkRoadScratch.y, chunkRoadScratch.lateral);
    slot.ferns.push({
      x: pt.x,
      y: wy,
      z: pt.z,
      scale: 0.74 + rand() * 0.84,
      rotY: rand() * Math.PI * 2,
    });
  }

  // 6. Poisson-Disk Scenic Roadside Mossy Boulders (skip steep slopes)
  const rockPts = PoissonDisk2D.sample({
    minX: minX + 24,
    maxX: maxX - 24,
    minZ,
    maxZ,
    minDist: 6.8,
    seed: (baseSeed ^ 0x7f8a9b) >>> 0,
    maxPoints: SCENIC_BOULDERS_PER_SLOT,
    filterFn: (wx, wz) => {
      splineRoad.nearestSample(wx, wz, startDist + CHUNK_LEN * 0.5, chunkRoadScratch);
      if (chunkRoadScratch.dist < startDist || chunkRoadScratch.dist >= endDist) return false;
      const absLat = Math.abs(chunkRoadScratch.lateral);
      if (absLat < 6.5 || absLat > 15.5) return false;
      queryNearestBridge(wx, wz, bridgeCheckScratch);
      if (Math.abs(bridgeCheckScratch.along) < 11.0) return false;
      if (estimateLocalSlope(wx, wz, chunkRoadScratch.y, chunkRoadScratch.lateral) > 0.36) return false;
      return true;
    },
  });

  for (let i = 0; i < rockPts.length; i += 1) {
    const pt = rockPts[i];
    splineRoad.nearestSample(pt.x, pt.z, startDist + CHUNK_LEN * 0.5, chunkRoadScratch);
    const wy = evalTerrainSurfaceY(pt.x, pt.z, chunkRoadScratch.y, chunkRoadScratch.lateral);
    slot.boulders.push({
      x: pt.x,
      y: wy,
      z: pt.z,
      dist: chunkRoadScratch.dist,
      lat: chunkRoadScratch.lateral,
      scale: 0.9 + rand() * 1.15,
      rotY: rand() * Math.PI * 2,
      hazard: false,
      hit: false,
      dodged: false,
    });
  }

  // 7. Collidable Road Hazard Boulders (fixed world coordinates along spline)
  const laneChoices = [-3.35, 0.0, 3.35];
  if (chunkIndex >= 0) {
    const bCount = chunkIndex === 0 ? 1 : HAZARD_BOULDERS_PER_SLOT;
    for (let i = 0; i < bCount; i += 1) {
      const d = startDist + 10 + (i + 0.35 + rand() * 0.45) * (CHUNK_LEN / HAZARD_BOULDERS_PER_SLOT);
      if (d < 46 || d >= endDist - 4) continue;
      if (isNearAnyBridgeDist(d, 18) || isNearCheckpointDist(d, 20)) continue;
      splineRoad.sampleAt(d, chunkRoadScratch);
      const lat = laneChoices[Math.floor(rand() * 3) % 3] + (rand() - 0.5) * 0.75;
      const wx = chunkRoadScratch.x + chunkRoadScratch.rx * lat;
      const wz = chunkRoadScratch.z + chunkRoadScratch.rz * lat;
      const wy = evalTerrainSurfaceY(wx, wz, chunkRoadScratch.y, lat);
      slot.boulders.push({
        x: wx,
        y: wy,
        z: wz,
        dist: d,
        lat,
        scale: 0.78 + rand() * 0.32,
        rotY: rand() * Math.PI * 2,
        hazard: true,
        hit: false,
        dodged: false,
      });
    }
  }

  // 8. Scenic Roadside Logs (gentle shoulder only) + Collidable Fallen Timber Logs
  for (let i = 0; i < SCENIC_LOGS_PER_SLOT; i += 1) {
    const d = startDist + 6 + (i + rand() * 0.8) * (CHUNK_LEN / SCENIC_LOGS_PER_SLOT);
    if (isNearAnyBridgeDist(d, 14)) continue;
    splineRoad.sampleAt(d, chunkRoadScratch);
    const side = i % 2 === 0 ? -1 : 1;
    const lat = side * (6.9 + rand() * 3.4);
    const wx = chunkRoadScratch.x + chunkRoadScratch.rx * lat;
    const wz = chunkRoadScratch.z + chunkRoadScratch.rz * lat;
    if (estimateLocalSlope(wx, wz, chunkRoadScratch.y, lat) > 0.28) continue;
    const wy = evalTerrainSurfaceY(wx, wz, chunkRoadScratch.y, lat);
    slot.logs.push({
      x: wx,
      y: wy,
      z: wz,
      dist: d,
      lat,
      rotY: chunkRoadScratch.yaw + (rand() - 0.5) * 0.6 + Math.PI * 0.5,
      scale: 0.9 + rand() * 0.45,
      hazard: false,
      hit: false,
      dodged: false,
    });
  }

  if (chunkIndex >= 1) {
    for (let i = 0; i < HAZARD_LOGS_PER_SLOT; i += 1) {
      const d = startDist + 14 + (i + 0.25 + rand() * 0.5) * (CHUNK_LEN / HAZARD_LOGS_PER_SLOT);
      if (d < 68 || d >= endDist - 6) continue;
      if (isNearAnyBridgeDist(d, 18) || isNearCheckpointDist(d, 20)) continue;
      splineRoad.sampleAt(d, chunkRoadScratch);
      const lat = rand() > 0.5 ? 2.85 : -2.85;
      const wx = chunkRoadScratch.x + chunkRoadScratch.rx * lat;
      const wz = chunkRoadScratch.z + chunkRoadScratch.rz * lat;
      const wy = evalTerrainSurfaceY(wx, wz, chunkRoadScratch.y, lat);
      slot.logs.push({
        x: wx,
        y: wy,
        z: wz,
        dist: d,
        lat,
        rotY: chunkRoadScratch.yaw + (rand() - 0.5) * 0.22,
        scale: 0.95,
        hazard: true,
        hit: false,
        dodged: false,
      });
    }
  }

  // 9. Reflective Muddy Puddles along the trail
  for (let i = 0; i < PUDDLES_PER_SLOT; i += 1) {
    const d = startDist + 6 + (i + 0.25 + rand() * 0.5) * (CHUNK_LEN / PUDDLES_PER_SLOT);
    if (d < 16 || d >= endDist - 3) continue;
    if (isNearAnyBridgeDist(d, 14)) continue;
    splineRoad.sampleAt(d, chunkRoadScratch);
    const lat = (rand() - 0.5) * 5.8;
    const wx = chunkRoadScratch.x + chunkRoadScratch.rx * lat;
    const wz = chunkRoadScratch.z + chunkRoadScratch.rz * lat;
    const wy = evalTerrainSurfaceY(wx, wz, chunkRoadScratch.y, lat);
    slot.puddles.push({
      x: wx,
      y: wy,
      z: wz,
      dist: d,
      lat,
      yaw: chunkRoadScratch.yaw,
      tx: chunkRoadScratch.tx,
      tz: chunkRoadScratch.tz,
      rx: 2.3 + rand() * 1.9,
      rz: 4.1 + rand() * 3.8,
      splashed: false,
    });
  }

  uploadSlotInstances(slot);
}

const chunkStreamer = new WorldChunkStreamer({
  slotCount: CHUNK_SLOTS,
  chunkLen: CHUNK_LEN,
  behindSlots: BEHIND_SLOTS,
  createSlot: (slotIndex) => {
    const terrainGeo = buildSplatChunkGeometry({
      startDist: slotIndex * CHUNK_LEN,
      chunkLen: CHUNK_LEN,
      road: splineRoad,
      roadHalfWidth: TRAIL_HALF_WIDTH,
      halfWidth: 54,
      segsX: 28,
      segsZ: 24,
      noise: terrainNoise,
      heightFn: chunkHeightFn,
      uvRepeatDist: 14.0,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, splatTerrainMat);
    scene.add(terrainMesh);
    return {
      slotIndex,
      chunkIndex: -1,
      startDist: 0,
      endDist: 0,
      terrainGeo,
      terrainMesh,
      trees: [],
      ferns: [],
      boulders: [],
      logs: [],
      puddles: [],
      bridge: null,
    };
  },
  buildChunk: buildForestChunk,
});

function syncAllSlotInstances() {
  chunkStreamer.forEachSlot((slot) => {
    uploadSlotInstances(slot);
  });
}

// =========================================================================
// World-Space Mud Splash Particle Pool
// =========================================================================
const splashes = Array.from({ length: MAX_SPLASH }, () => ({
  active: false,
  x: 0,
  y: -100,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  floorY: 0,
  life: 0,
  maxLife: 0.5,
  scale: 1,
}));
let splashCursor = 0;

function spawnMudBurst(count, intensity = 1) {
  const scaled = Math.max(1, Math.round(count * (currentProfile.particleScale || 0.85)));
  const fwdX = -Math.sin(G.carYaw);
  const fwdZ = -Math.cos(G.carYaw);
  const rightX = Math.cos(G.carYaw);
  const rightZ = -Math.sin(G.carYaw);

  for (let i = 0; i < scaled; i += 1) {
    const p = splashes[splashCursor];
    splashCursor = (splashCursor + 1) % MAX_SPLASH;
    p.active = true;
    const side = i % 2 === 0 ? -1.02 : 1.02;
    const jitterR = (Math.random() - 0.5) * 0.36;
    const jitterF = (Math.random() - 0.5) * 0.35;

    p.x = G.carPos.x - fwdX * (1.35 + jitterF) + rightX * (side + jitterR);
    p.y = G.carPos.y + 0.24 + Math.random() * 0.18;
    p.z = G.carPos.z - fwdZ * (1.35 + jitterF) + rightZ * (side + jitterR);
    p.floorY = G.carPos.y + 0.06;

    const backKick = (3.0 + Math.random() * 4.2) * intensity;
    const sideKick = (side * 0.85 + (Math.random() - 0.5) * 1.4) * intensity;
    p.vx = -fwdX * backKick + rightX * sideKick;
    p.vy = (2.1 + Math.random() * 2.8) * intensity;
    p.vz = -fwdZ * backKick + rightZ * sideKick;
    p.life = 0;
    p.maxLife = 0.36 + Math.random() * 0.34;
    p.scale = (0.7 + Math.random() * 1.1) * Math.min(1.5, intensity);
  }
}

// =========================================================================
// Live FX Layer State & 7-Layer Toggle Drawer
// =========================================================================
const fxState = {
  geometry: true,
  pbr: true,
  reflections: true,
  windclouds: true,
  bloom: true,
  fog: true,
  raingrade: true,
};

function getCurrentStageDef() {
  if (G.stageIndex < CHECKPOINTS.length) return CHECKPOINTS[G.stageIndex];
  const extra = G.stageIndex - CHECKPOINTS.length + 1;
  return {
    id: G.stageIndex + 1,
    name: `Endless Trail ${extra}`,
    startDist: CHECKPOINTS[CHECKPOINTS.length - 1].targetDist + (extra - 1) * ENDLESS_STEP_DIST,
    targetDist: CHECKPOINTS[CHECKPOINTS.length - 1].targetDist + extra * ENDLESS_STEP_DIST,
    rainMul: 1.4,
    fogDensity: 0.019,
  };
}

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
  splatTerrainMat.uniforms.uPbrOn.value = pbr ? 1.0 : 0.0;
  splatTerrainMat.uniforms.uSplatOn.value = pbr ? 1.0 : 0.0;
  splatTerrainMat.uniforms.uBloomOn.value = fxState.bloom ? 1.0 : 0.0;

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

  const reflOn = Boolean(fxState.reflections);
  planarReflector.setEnabled(reflOn);
  puddleWaterMat.uniforms.uReflectOn.value = reflOn ? 1.0 : 0.0;
  puddleWaterMat.uniforms.uBloomOn.value = fxState.bloom ? 1.0 : 0.0;
  puddleWaterMat.uniforms.uRainOn.value = fxState.raingrade ? 1.0 : 0.0;
  creekWaterMat.uniforms.uReflectOn.value = reflOn ? 1.0 : 0.0;
  creekWaterMat.uniforms.uBloomOn.value = fxState.bloom ? 1.0 : 0.0;
  creekWaterMat.uniforms.uRainOn.value = fxState.raingrade ? 1.0 : 0.0;

  const windOn = Boolean(fxState.windclouds);
  cloudLayer.setVisible(windOn);
  foliageWind.uniforms.uWindStrength.value = windOn ? 0.30 * stageDef.rainMul : 0.0;
  fernWind.uniforms.uWindStrength.value = windOn ? 0.36 * stageDef.rainMul : 0.0;

  bloomPass.setEnabled(Boolean(fxState.bloom));

  if (fxState.fog) {
    scene.fog = new THREE.FogExp2(0x0c1e24, fogDensity);
    splatTerrainMat.syncFog(scene.fog);
    puddleWaterMat.syncFog(scene.fog);
    creekWaterMat.syncFog(scene.fog);
    skyDome.skyMesh.visible = true;
    scene.background = FOG_BASE_COLOR.clone();
  } else {
    scene.fog = null;
    splatTerrainMat.uniforms.uFogDensity.value = 0.0;
    puddleWaterMat.uniforms.uFogDensity.value = 0.0;
    creekWaterMat.uniforms.uFogDensity.value = 0.0;
    skyDome.skyMesh.visible = false;
    scene.background = new THREE.Color(0x18303b);
  }

  renderer.toneMapping = fxState.raingrade
    ? THREE.ACESFilmicToneMapping
    : THREE.NoToneMapping;
  renderer.toneMappingExposure = fxState.raingrade ? 1.18 : 1.0;

  const rainRatio = fxState.raingrade
    ? Math.min(1, currentProfile.rainMultiplier * stageDef.rainMul)
    : 0;
  rainSystem.setRatio(rainRatio);
  audio.setRainIntensity(fxState.raingrade ? stageDef.rainMul : 0.06);

  splashInst.visible = fxState.raingrade || fxState.geometry;
  syncAllSlotInstances();

  if (G.phase === 'paused' && !contextLost) {
    renderFrame();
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
// 4-Wheel Rally Suspension & World-Space Vehicle State
// =========================================================================
const suspension = new RallySuspension4W({
  wheelOffsets: [
    [-1.02, -1.32],
    [1.02, -1.32],
    [-1.02, 1.32],
    [1.02, 1.32],
  ],
  wheelRadius: 0.47,
  restLength: 0.50,
  maxTravel: 0.24,
  maxPitch: 0.22,
  maxRoll: 0.22,
  brakeDiveGain: 0.095,
  accelSquatGain: 0.065,
  cornerRollGain: 0.13,
});

const G = {
  phase: 'ready', // 'ready' | 'playing' | 'paused' | 'ended'
  endless: false,
  victory: false,
  elapsed: 0,
  carPos: new THREE.Vector3(0, 0, 0),
  carYaw: 0,
  roadDist: 0,
  maxRoadDist: 0,
  lateral: 0,
  lateralSlip: 0,
  speed: 0,
  reverseHoldTimer: 0,
  reversing: false,
  autoGas: false,
  cameraMode: 'chase', // 'chase' | 'hood'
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
  lastRippleTime: -10,
  cameraSnapped: false,
  wheelLocalYs: [0.47, 0.47, 0.47, 0.47],
  wheelGroundRelYs: [0, 0, 0, 0],
};

const keyInput = {
  left: false,
  right: false,
  accel: false,
  brake: false,
  boost: false,
};

const touchBtnInput = {
  left: false,
  right: false,
  accel: false,
  brake: false,
  boost: false,
};

const touchBtnDirect = {
  left: false,
  right: false,
  accel: false,
  brake: false,
  boost: false,
};

const SYNTH_DPAD_VERTICAL_IDS = new Set([9103, 9104]);
const touchBtnResetters = [];

let bannerTimeout = null;
let toastTimeout = null;
let manualTouchOverride = null;
let contextLost = false;
let fpsGovernor = null;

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

function syncAutoGasUi() {
  if (!btnAutoGas) return;
  btnAutoGas.classList.toggle('is-active', G.autoGas);
  btnAutoGas.setAttribute('aria-pressed', String(G.autoGas));
  btnAutoGas.textContent = G.autoGas ? 'AUTO: ON' : 'AUTO-GAS';
}

function setAutoGas(enabled) {
  G.autoGas = Boolean(enabled);
  syncAutoGasUi();
  return G.autoGas;
}

function syncCameraUi() {
  if (!btnCam) return;
  const isHood = G.cameraMode === 'hood';
  btnCam.classList.toggle('is-hood', isHood);
  btnCam.textContent = isHood ? 'CAM: HOOD' : 'CAM: CHASE';
}

function setCameraMode(mode) {
  G.cameraMode = mode === 'hood' ? 'hood' : 'chase';
  G.cameraSnapped = false;
  suv.setHoodMode(G.cameraMode === 'hood');
  syncCameraUi();
  return G.cameraMode;
}

function positionCheckpointArch() {
  const cpSample = splineRoad.sampleAt(G.nextCheckpointDist);
  const cpY = evalTerrainSurfaceY(cpSample.x, cpSample.z, cpSample.y, 0);
  checkpointArch.group.position.set(cpSample.x, cpY, cpSample.z);
  checkpointArch.group.rotation.set(0, cpSample.yaw, 0);
  checkpointArch.group.visible = true;
}

function resetRunState({ endless = false, stage = 1 } = {}) {
  const startIdx = endless
    ? 0
    : Math.max(0, Math.min(CHECKPOINTS.length - 1, Math.floor(Number(stage) || 1) - 1));
  const startDist = CHECKPOINTS[startIdx].startDist;
  const startSample = splineRoad.sampleAt(startDist);
  const startY = sampleGroundY(startSample.x, startSample.z, startDist);

  G.endless = Boolean(endless);
  G.victory = false;
  G.elapsed = 0;
  G.carPos.set(startSample.x, startY, startSample.z);
  G.carYaw = startSample.yaw;
  G.roadDist = startDist;
  G.maxRoadDist = startDist;
  G.lateral = 0;
  G.lateralSlip = 0;
  G.speed = 0;
  G.reverseHoldTimer = 0;
  G.reversing = false;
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
  G.lastRippleTime = -10;
  G.cameraSnapped = false;

  for (let i = 0; i < MAX_SPLASH; i += 1) {
    splashes[i].active = false;
    splashInst.setMatrixAt(i, hiddenMatrix);
  }
  splashInst.instanceMatrix.needsUpdate = true;

  rippleGrid.reset();
  rippleGrid.setOrigin(G.carPos.x - 9, G.carPos.y, G.carPos.z - 9);
  puddleWaterMat.uniforms.uSplashTime.value = 99.0;
  creekWaterMat.uniforms.uSplashTime.value = 99.0;

  chunkStreamer.reset(startDist);
  suspension.reset(G.carPos.x, G.carPos.z, G.carYaw, sampleGroundYAtCar);

  const st = getCurrentStageDef();
  checkpointArch.setBannerText(`CP ${st.id} · ${st.name.toUpperCase()}`);
  positionCheckpointArch();
  suv.setHoodMode(G.cameraMode === 'hood');
  syncAutoGasUi();
  syncCameraUi();
  applyAllFx();
  syncVehicleAndCamera(0.016, false, false, 0);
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
  const hint = G.autoGas ? 'AUTO-GAS ENGAGED!' : 'HOLD W / GAS TO DRIVE';
  showBanner(
    G.endless ? `ENDLESS MUD TRAIL · ${hint}` : `STAGE ${st.id}: ${st.name.toUpperCase()} · ${hint}`,
    2400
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
  positionCheckpointArch();
  applyAllFx();
  setUiPhase('playing');
  showBanner('ENDLESS RAINY FOREST TRAIL!', 2200);
  syncHud();
}

function endRun(victory, causeText) {
  G.victory = Boolean(victory);
  const reachedStage = Math.min(TOTAL_CHECKPOINTS, Math.max(1, G.checkpointsCleared + (victory ? 0 : 1)));
  const finalScore = Math.floor(G.score);
  const finalDist = Math.floor(G.maxRoadDist);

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
  const stagePct = clamp(((G.roadDist - st.startDist) / stageSpan) * 100, 0, 100);

  hudCheckpoint.textContent = G.endless
    ? `CP ${st.id}`
    : `CP ${Math.min(TOTAL_CHECKPOINTS, st.id)}/${TOTAL_CHECKPOINTS}`;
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

  const kmhSigned = Math.round(G.speed * 3.6);
  hudSpeed.textContent = String(Math.abs(kmhSigned));
  if (hudSpeedUnit) {
    const rev = G.speed < -0.25;
    hudSpeedUnit.textContent = rev ? 'REV' : 'KM/H';
    hudSpeedUnit.classList.toggle('is-reverse', rev);
  }
  hudDistance.textContent = String(Math.max(0, Math.floor(G.roadDist)));
  hudScore.textContent = String(Math.floor(G.score)).padStart(6, '0');
}

// =========================================================================
// World-Space Hazards, Puddles, Splashes & Camera Sync
// =========================================================================
const carRoadScratch = {
  dist: 0,
  lateral: 0,
  x: 0,
  y: 0,
  z: 0,
  tx: 0,
  ty: 0,
  tz: -1,
  rx: 1,
  rz: 0,
  yaw: 0,
  slope: 0,
  curvature: 0,
};

function handleHazardCrash(kind, hazardX, hazardZ) {
  if (G.invulnTimer > 0) return;
  G.invulnTimer = 0.85;
  G.streak = 0;

  const damage = kind === 'boulder' ? 24 : 18;
  G.stability = Math.max(0, G.stability - damage);
  G.speed *= 0.42;

  const rightX = Math.cos(G.carYaw);
  const rightZ = -Math.sin(G.carYaw);
  const dx = G.carPos.x - hazardX;
  const dz = G.carPos.z - hazardZ;
  const pushSign = dx * rightX + dz * rightZ >= 0 ? 1 : -1;
  G.lateralSlip = pushSign * 4.8;

  G.shakeTimer = 0.38;
  G.shakeAmp = 0.34;
  suspension.applyImpulse(2.1, 1.2, pushSign * 1.1);

  audio.playImpact(true);
  spawnMudBurst(12, 1.3);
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

function updateWorldInteractionsAndSplashes(dt) {
  const isPlaying = G.phase === 'playing';
  let onBridgeNow = false;
  let inMudNow = false;

  chunkStreamer.forEachSlot((slot) => {
    const slotMid = slot.startDist + CHUNK_LEN * 0.5;
    if (Math.abs(slotMid - G.roadDist) > 95) return;

    if (slot.bridge && Math.abs(G.roadDist - slot.bridge.dist) < 8.4) {
      onBridgeNow = true;
      if (Math.abs(G.speed) > 3.5 && G.elapsed - G.lastRippleTime > 0.32) {
        G.lastRippleTime = G.elapsed;
        creekWaterMat.triggerSplash(G.carPos.x, slot.bridge.y - 1.05, G.carPos.z);
        rippleGrid.splash(G.carPos.x, G.carPos.z, 1.4, 1);
      }
    }

    for (let i = 0; i < slot.puddles.length; i += 1) {
      const p = slot.puddles[i];
      const dx = G.carPos.x - p.x;
      const dz = G.carPos.z - p.z;
      const along = dx * p.tx + dz * p.tz;
      const across = dx * -p.tz + dz * p.tx;
      if (Math.abs(along) < p.rz * 0.58 && Math.abs(across) < p.rx * 0.65) {
        inMudNow = true;
        if (Math.abs(G.speed) > 1.2 && G.elapsed - G.lastRippleTime > 0.24) {
          G.lastRippleTime = G.elapsed;
          rippleGrid.splash(G.carPos.x, G.carPos.z, 2.2, 1);
          puddleWaterMat.triggerSplash(G.carPos.x, p.y, G.carPos.z);
        }
        if (!p.splashed && isPlaying && Math.abs(G.speed) > 1.0) {
          p.splashed = true;
          G.mudSplashCount += 1;
          audio.playMudSplash(Math.min(1.2, Math.abs(G.speed) / 20));
          spawnMudBurst(G.diffLockActive ? 14 : 8, G.diffLockActive ? 1.35 : 0.9);
          if (G.diffLockActive) {
            G.streak = Math.min(5, G.streak + 1);
            const bonus = 75 * G.streak;
            G.score += bonus;
            showStreakToast(`4×4 MUD BLAST +${bonus} (×${G.streak})`, 1050);
            if (window.GamesParkHaptics) window.GamesParkHaptics.vibrate(14);
          }
        }
      }
    }

    if (!isPlaying) return;

    for (let i = 0; i < slot.boulders.length; i += 1) {
      const b = slot.boulders[i];
      if (!b.hazard) continue;
      const dx = G.carPos.x - b.x;
      const dz = G.carPos.z - b.z;
      const hitRad = 1.22 + b.scale * 0.72;
      if (!b.hit && dx * dx + dz * dz < hitRad * hitRad && Math.abs(G.speed) > 1.4) {
        b.hit = true;
        handleHazardCrash('boulder', b.x, b.z);
      } else if (
        !b.hit &&
        !b.dodged &&
        G.roadDist > b.dist + 2.8 &&
        G.roadDist < b.dist + 10.0 &&
        Math.abs(G.lateral - b.lat) < hitRad + 1.45
      ) {
        b.dodged = true;
        G.diffLock = Math.min(100, G.diffLock + 7);
        G.score += 35;
      }
    }

    for (let i = 0; i < slot.logs.length; i += 1) {
      const l = slot.logs[i];
      if (!l.hazard) continue;
      const dx = G.carPos.x - l.x;
      const dz = G.carPos.z - l.z;
      const cosR = Math.cos(-l.rotY);
      const sinR = Math.sin(-l.rotY);
      const lx = dx * cosR + dz * sinR;
      const lz = -dx * sinR + dz * cosR;
      if (!l.hit && Math.abs(lx) < 2.15 && Math.abs(lz) < 1.55 && Math.abs(G.speed) > 1.4) {
        l.hit = true;
        handleHazardCrash('log', l.x, l.z);
      } else if (
        !l.hit &&
        !l.dodged &&
        G.roadDist > l.dist + 2.6 &&
        G.roadDist < l.dist + 10.0 &&
        Math.abs(G.lateral - l.lat) < 3.6
      ) {
        l.dodged = true;
        G.diffLock = Math.min(100, G.diffLock + 7);
        G.score += 35;
      }
    }
  });

  G.onBridge = onBridgeNow;
  G.inMud = inMudNow && !onBridgeNow;

  // Update world-space mud splash particles
  for (let i = 0; i < MAX_SPLASH; i += 1) {
    const p = splashes[i];
    if (!p.active) {
      splashInst.setMatrixAt(i, hiddenMatrix);
      continue;
    }
    p.life += dt;
    if (p.life >= p.maxLife) {
      p.active = false;
      splashInst.setMatrixAt(i, hiddenMatrix);
      continue;
    }
    p.vy -= 9.8 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    const shrink = 1 - p.life / p.maxLife;
    tmpObj.position.set(p.x, Math.max(p.floorY, p.y), p.z);
    tmpObj.rotation.set(p.life * 7, p.life * 5, 0);
    tmpObj.scale.setScalar(p.scale * shrink);
    tmpObj.updateMatrix();
    splashInst.setMatrixAt(i, tmpObj.matrix);
  }
  splashInst.instanceMatrix.needsUpdate = true;
}

const camTargetPos = new THREE.Vector3();
const camLookTarget = new THREE.Vector3();
const carFwdVec = new THREE.Vector3(0, 0, -1);
const hoodEyeWorld = new THREE.Vector3();
const hoodLookWorld = new THREE.Vector3();
const hoodUpWorld = new THREE.Vector3();
const worldUpVec = new THREE.Vector3(0, 1, 0);

function syncVehicleAndCamera(dt, braking, reversing, accelNorm) {
  suspension.update(dt, {
    wx: G.carPos.x,
    wz: G.carPos.z,
    yaw: G.carYaw,
    steer: G.steerSmoothed * 1.1,
    accel: accelNorm,
    brake: braking && G.speed > 0.35 ? 1.15 : 0,
    speed: Math.abs(G.speed),
    sampleGroundY: sampleGroundYAtCar,
    enabled: true,
  });

  const avgGroundY =
    (suspension.groundY[0] +
      suspension.groundY[1] +
      suspension.groundY[2] +
      suspension.groundY[3]) *
    0.25;
  G.carPos.y = avgGroundY;

  // Clamp wheel vertical travel to realistic 4x4 wheel-arch suspension bounds [0.30..0.68m]
  for (let i = 0; i < 4; i += 1) {
    G.wheelLocalYs[i] = clamp(suspension.wheelY[i] - avgGroundY, 0.30, 0.68);
    G.wheelGroundRelYs[i] = clamp(suspension.groundY[i] - avgGroundY, -0.22, 0.22);
  }

  // Position SUV in true world coordinates
  suv.root.position.set(G.carPos.x, avgGroundY, G.carPos.z);
  suv.root.rotation.set(0, G.carYaw, 0);
  suv.chassisGroup.position.y = clamp(suspension.heave, -0.22, 0.22);
  suv.chassisGroup.rotation.x = suspension.pitch;
  suv.chassisGroup.rotation.z = suspension.roll;
  suv.contactShadow.position.y = 0.045;
  suv.contactShadow.rotation.x = suspension.pitch * 0.45;
  suv.contactShadow.rotation.z = suspension.roll * 0.45;

  const allowWheelBlur = Boolean(fxState.raingrade) && currentProfile.motionBlur !== false;
  suv.updateWheels(
    G.wheelSpin,
    -G.steerSmoothed,
    G.wheelLocalYs,
    G.wheelGroundRelYs,
    G.speed / 24,
    allowWheelBlur
  );
  suv.updateLights({
    braking,
    reversing,
    diffLock: G.diffLockActive,
    inMud: G.inMud,
    bloomOn: fxState.bloom,
    reflectOn: fxState.reflections,
  });

  // Sync shader uniforms to true world-space SUV position & heading
  const fwdX = -Math.sin(G.carYaw);
  const fwdZ = -Math.cos(G.carYaw);
  const rightX = Math.cos(G.carYaw);
  const rightZ = -Math.sin(G.carYaw);
  carFwdVec.set(fwdX, 0, fwdZ);

  splatTerrainMat.uniforms.uCarPos.value.copy(G.carPos);
  splatTerrainMat.uniforms.uCarFwd.value.copy(carFwdVec);
  splatTerrainMat.uniforms.uHeadlightOn.value = 1.0;
  splatTerrainMat.uniforms.uBrakeBoost.value = braking ? 1.0 : 0.0;
  splatTerrainMat.uniforms.uTime.value = G.elapsed;
  splatTerrainMat.uniforms.uSunIntensity.value = 1.15 + G.lightningFlash * 2.4;

  puddleWaterMat.uniforms.uTime.value = G.elapsed;
  puddleWaterMat.uniforms.uCarPos.value.copy(G.carPos);
  puddleWaterMat.uniforms.uCarFwd.value.copy(carFwdVec);
  puddleWaterMat.uniforms.uBrakeBoost.value = braking ? 1.0 : 0.0;
  puddleWaterMat.uniforms.uSplashTime.value += dt;

  creekWaterMat.uniforms.uTime.value = G.elapsed;
  creekWaterMat.uniforms.uCarPos.value.copy(G.carPos);
  creekWaterMat.uniforms.uCarFwd.value.copy(carFwdVec);
  creekWaterMat.uniforms.uBrakeBoost.value = braking ? 1.0 : 0.0;
  creekWaterMat.uniforms.uSplashTime.value += dt;

  // World-Space Chase or Hood Camera
  const shakeX = G.shakeTimer > 0 ? (Math.random() - 0.5) * G.shakeAmp : 0;
  const shakeY = G.shakeTimer > 0 ? (Math.random() - 0.5) * G.shakeAmp : 0;

  if (G.cameraMode === 'hood') {
    suv.root.updateMatrixWorld(true);
    // Anchor forward of windshield (z=-0.74) cleanly over the orange hood cowl (y=1.30)
    hoodEyeWorld.set(shakeX * 0.12, 1.62 + shakeY * 0.12, -1.08);
    suv.chassisGroup.localToWorld(hoodEyeWorld);

    const hoodGroundY = sampleGroundY(hoodEyeWorld.x, hoodEyeWorld.z, G.roadDist);
    if (hoodEyeWorld.y < hoodGroundY + 1.05) {
      hoodEyeWorld.y = hoodGroundY + 1.05;
    }

    hoodLookWorld.set(0, 1.28, -24.0);
    suv.chassisGroup.localToWorld(hoodLookWorld);

    hoodUpWorld.set(0, 1, 0).transformDirection(suv.chassisGroup.matrixWorld);
    hoodUpWorld.lerp(worldUpVec, 0.55).normalize();

    camera.position.copy(hoodEyeWorld);
    camera.up.copy(hoodUpWorld);
    camera.lookAt(hoodLookWorld);
  } else {
    const camDist = G.diffLockActive ? 8.65 : 7.85;
    const camHeight = G.diffLockActive ? 3.25 : 3.55;
    camTargetPos.set(
      G.carPos.x - fwdX * camDist + rightX * (G.steerSmoothed * 0.55 + shakeX),
      G.carPos.y + camHeight + suspension.heave * 0.35 + shakeY,
      G.carPos.z - fwdZ * camDist + rightZ * (G.steerSmoothed * 0.55 + shakeX)
    );

    if (!G.cameraSnapped) {
      camera.position.copy(camTargetPos);
      G.cameraSnapped = true;
    } else {
      const followAlpha = 1 - Math.exp(-8.5 * dt);
      camera.position.lerp(camTargetPos, followAlpha);
    }

    // Prevent camera from ever clipping below Perlin forest terrain
    const camGroundY = sampleGroundY(camera.position.x, camera.position.z, G.roadDist - 8);
    if (camera.position.y < camGroundY + 1.45) {
      camera.position.y = camGroundY + 1.45;
    }

    camLookTarget.set(
      G.carPos.x + fwdX * 16.0,
      G.carPos.y + 1.42 + suspension.pitch * 1.8,
      G.carPos.z + fwdZ * 16.0
    );
    const bank = clamp(
      -G.steerSmoothed * 0.042 * Math.min(1, Math.abs(G.speed) / 16),
      -0.055,
      0.055
    );
    camera.up.set(Math.sin(bank) * rightX, Math.cos(bank), Math.sin(bank) * rightZ).normalize();
    camera.lookAt(camLookTarget);
  }

  // Keep sky dome, clouds, lights, and 3D rain anchored to moving world-space rig
  skyDome.update(camera.position, G.elapsed, { lightningFlash: G.lightningFlash });
  cloudLayer.update(dt, G.carPos, G.lightningFlash);

  moonLight.position.set(G.carPos.x + 18, G.carPos.y + 32, G.carPos.z - 16);
  warmFillLight.position.set(G.carPos.x - 10, G.carPos.y + 9, G.carPos.z + 12);

  rainSystem.mesh.position.set(G.carPos.x, G.carPos.y - 2.0, G.carPos.z);
  rainSystem.mesh.rotation.y = G.carYaw;
  rainSystem.update(dt, 0, 0, Math.abs(G.speed));
}

// =========================================================================
// Main Simulation Step (True World-Space Driving)
// =========================================================================
function readDpadSnapshot() {
  if (
    window.GamesParkLandscape &&
    typeof window.GamesParkLandscape.getDpadVector === 'function'
  ) {
    return window.GamesParkLandscape.getDpadVector();
  }
  return {
    x: 0,
    y: 0,
    mag: 0,
    angle: 0,
    active: false,
    mode: '4way',
    dirs: { left: false, right: false, up: false, down: false },
  };
}

function stepGameplay(dt) {
  G.elapsed += dt;
  if (G.invulnTimer > 0) G.invulnTimer = Math.max(0, G.invulnTimer - dt);
  if (G.shakeTimer > 0) G.shakeTimer = Math.max(0, G.shakeTimer - dt);

  const isPlaying = G.phase === 'playing';
  const stageDef = getCurrentStageDef();

  // GPU Wind time & storm gust animation
  foliageWind.uniforms.uTime.value = G.elapsed;
  if (fxState.windclouds) {
    const gust = 0.85 + 0.25 * Math.sin(G.elapsed * 0.65) + G.lightningFlash * 0.35;
    foliageWind.uniforms.uWindStrength.value = 0.30 * stageDef.rainMul * gust;
    fernWind.uniforms.uWindStrength.value = 0.36 * stageDef.rainMul * gust;
  }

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
  let reversing = false;
  let accelNorm = 0;

  if (isPlaying) {
    const dpad = readDpadSnapshot();
    const dpadActive = Boolean(dpad && dpad.active);
    const kbSteer = (keyInput.right ? 1 : 0) - (keyInput.left ? 1 : 0);
    const btnSteer = (touchBtnInput.right ? 1 : 0) - (touchBtnInput.left ? 1 : 0);
    steerInput = dpadActive ? clamp(dpad.x, -1, 1) : kbSteer !== 0 ? kbSteer : btnSteer;

    const dpadGas = dpadActive && dpad.y < -0.15 ? Math.min(1, (-dpad.y - 0.15) / 0.85) : 0;
    const dpadBrake = dpadActive && dpad.y > 0.15 ? Math.min(1, (dpad.y - 0.15) / 0.85) : 0;
    const accelBtnHeld = dpadActive ? touchBtnDirect.accel : touchBtnInput.accel;
    const brakeBtnHeld = dpadActive ? touchBtnDirect.brake : touchBtnInput.brake;
    const manualGas = keyInput.accel || accelBtnHeld || dpadGas > 0;
    const throttleAuthority = Math.max(keyInput.accel || accelBtnHeld || G.autoGas ? 1 : 0, dpadGas);
    const brakeAuthority = Math.max(keyInput.brake || brakeBtnHeld ? 1 : 0, dpadBrake);

    const brakeHeld = keyInput.brake || brakeBtnHeld || dpadBrake > 0;
    const throttleHeld = manualGas || G.autoGas;
    const boostHeld = keyInput.boost || touchBtnInput.boost;

    const wantsDiff = boostHeld && G.diffLock > 3 && !brakeHeld;
    if (wantsDiff && !G.diffLockActive) {
      audio.playDiffLock(true);
      if (window.GamesParkHaptics) window.GamesParkHaptics.vibrate(12);
    } else if (!wantsDiff && G.diffLockActive) {
      audio.playDiffLock(false);
    }
    G.diffLockActive = wantsDiff;

    if (G.diffLockActive) {
      G.diffLock = Math.max(0, G.diffLock - 22 * dt);
    } else {
      G.diffLock = Math.min(100, G.diffLock + (G.inMud ? 5.0 : 10.5) * dt);
    }

    const targetTraction = G.diffLockActive
      ? 100
      : G.onBridge
        ? 95
        : G.inMud
          ? 44
          : Math.abs(G.lateral) > 4.2
            ? 68
            : 93;
    G.traction += (targetTraction - G.traction) * Math.min(1, dt * 6.5);

    // True manual throttle, smooth coasting, braking to 0 km/h, and Reverse down to -18 km/h
    const baseMaxSpeed = 19.4 + Math.min(2.8, G.stageIndex * 0.65); // ~70-80 km/h
    const diffBonus = G.diffLockActive ? 5.0 : 0; // up to ~95 km/h with Diff-Lock!
    const mudMul = G.inMud && !G.diffLockActive ? 0.62 : 1.0;
    const maxForwardSpeed = (baseMaxSpeed + diffBonus) * mudMul;
    const maxReverseSpeed = -5.0; // -18 km/h

    const hasDrivePower = (throttleHeld || G.diffLockActive) && !brakeHeld;
    if (brakeHeld) {
      if (G.speed > 0.12) {
        braking = true;
        G.speed = Math.max(0, G.speed - 19.5 * (0.45 + 0.55 * brakeAuthority) * dt);
        G.reverseHoldTimer = 0;
      } else {
        G.reverseHoldTimer += dt;
        if (G.reverseHoldTimer >= 0.14 || G.speed < -0.05) {
          reversing = true;
          braking = false;
          const revAccel = (G.inMud ? 5.2 : 7.8) * (0.45 + 0.55 * brakeAuthority);
          const targetReverse = maxReverseSpeed * (0.4 + 0.6 * brakeAuthority);
          G.speed = Math.max(targetReverse, G.speed - revAccel * dt);
        } else {
          braking = true;
          G.speed = 0;
        }
      }
    } else if (hasDrivePower) {
      G.reverseHoldTimer = 0;
      const driveAmt = G.diffLockActive ? 1 : throttleAuthority;
      const targetSpeed = G.diffLockActive
        ? maxForwardSpeed
        : maxForwardSpeed * (0.42 + 0.58 * driveAmt);
      if (G.speed < -0.1) {
        // Braking out of reverse into forward
        G.speed = Math.min(0, G.speed + 22.0 * dt);
      } else {
        const baseAccel = G.diffLockActive ? 14.5 : G.inMud ? 6.2 : 9.8;
        const accelPower = baseAccel * (0.45 + 0.55 * driveAmt);
        if (G.speed < targetSpeed) {
          G.speed = Math.min(targetSpeed, G.speed + accelPower * dt);
        } else {
          G.speed += (targetSpeed - G.speed) * Math.min(1, dt * 3.8);
        }
      }
      accelNorm = G.diffLockActive ? 1.15 : 0.85 * (0.45 + 0.55 * driveAmt);
    } else {
      // Neutral coasting with rolling + mud resistance smoothly down to exact 0 km/h
      G.reverseHoldTimer = 0;
      const drag = (G.inMud ? 5.4 : 2.9) + Math.abs(G.speed) * 0.085;
      if (Math.abs(G.speed) <= drag * dt + 0.05) {
        G.speed = 0;
      } else {
        G.speed -= Math.sign(G.speed) * drag * dt;
      }
    }

    G.reversing = reversing || G.speed < -0.15;

    // Proportional world-space yaw steering
    const absSpeed = Math.abs(G.speed);
    const speedTurnScale = absSpeed > 0.15 ? clamp(absSpeed / 5.2, 0.16, 1.0) : 0;
    const highSpeedDamp = 1 / (1 + absSpeed * 0.024);
    const tractionGrip = 0.65 + (G.traction / 100) * 0.35;
    const dirSign = G.speed >= -0.05 ? 1 : -1;
    const yawRate = 1.52 * speedTurnScale * highSpeedDamp * tractionGrip;

    G.carYaw = wrapAngle(G.carYaw - steerInput * yawRate * dirSign * dt);

    // Natural front-wheel mud-rut caster self-centering when steering wheel is released
    if (Math.abs(steerInput) < 0.08 && G.speed > 1.5) {
      splineRoad.nearestSample(G.carPos.x, G.carPos.z, G.roadDist, carRoadScratch);
      const casterErr = wrapAngle(carRoadScratch.yaw - G.carYaw);
      G.carYaw = wrapAngle(G.carYaw + clamp(casterErr, -0.5, 0.5) * Math.min(1, dt * 1.15));
    }

    // Subtle mud lateral drift slip
    const slipTarget =
      G.inMud && !G.diffLockActive && absSpeed > 4
        ? steerInput * Math.min(2.6, absSpeed * 0.15)
        : 0;
    const slipDamp = G.inMud && !G.diffLockActive ? 3.2 : 7.5;
    G.lateralSlip += (slipTarget - G.lateralSlip) * Math.min(1, dt * slipDamp);

    // Integrate true 3D world position
    const fwdX = -Math.sin(G.carYaw);
    const fwdZ = -Math.cos(G.carYaw);
    const rightX = Math.cos(G.carYaw);
    const rightZ = -Math.sin(G.carYaw);

    G.carPos.x += (fwdX * G.speed + rightX * G.lateralSlip) * dt;
    G.carPos.z += (fwdZ * G.speed + rightZ * G.lateralSlip) * dt;

    // Project onto spline road & enforce gentle outer cliff bank / bridge guardrails
    splineRoad.nearestSample(G.carPos.x, G.carPos.z, G.roadDist, carRoadScratch);

    // Prevent backing off the rear of the streamed world
    const minAllowedDist = Math.max(0, G.maxRoadDist - 36);
    if (carRoadScratch.dist < minAllowedDist) {
      splineRoad.sampleAt(minAllowedDist, carRoadScratch);
      const clampedLat = clamp(carRoadScratch.lateral, -BANK_LIMIT, BANK_LIMIT);
      G.carPos.x = carRoadScratch.x + carRoadScratch.rx * clampedLat;
      G.carPos.z = carRoadScratch.z + carRoadScratch.rz * clampedLat;
      if (G.speed < 0) G.speed = 0;
      carRoadScratch.dist = minAllowedDist;
      carRoadScratch.lateral = clampedLat;
    }

    // Prevent spinning >64 deg away from trail forward so the player stays on the expedition
    const relHeading = wrapAngle(G.carYaw - carRoadScratch.yaw);
    if (Math.abs(relHeading) > 1.12) {
      G.carYaw = wrapAngle(carRoadScratch.yaw + Math.sign(relHeading) * 1.12);
    }

    // Guardrails: tight on bridge decks, smooth mud-bank guide at |lateral| > 5.8m
    const maxLat = G.onBridge ? 4.15 : BANK_LIMIT;
    if (Math.abs(carRoadScratch.lateral) > maxLat) {
      const sideSign = Math.sign(carRoadScratch.lateral);
      G.carPos.x = carRoadScratch.x + carRoadScratch.rx * (sideSign * maxLat);
      G.carPos.z = carRoadScratch.z + carRoadScratch.rz * (sideSign * maxLat);
      carRoadScratch.lateral = sideSign * maxLat;

      // Gently nudge heading back along trail if pointed outward into cliff bank
      const headingErr = wrapAngle(G.carYaw - carRoadScratch.yaw);
      if (sideSign * headingErr < 0) {
        G.carYaw = wrapAngle(G.carYaw - headingErr * Math.min(1, dt * 6.5));
      }
      G.lateralSlip *= -0.25;
      G.speed *= Math.max(0.84, 1 - 1.35 * dt);

      if (absSpeed > 4.5 && G.invulnTimer <= 0) {
        G.stability = Math.max(0, G.stability - 6.0 * dt);
        G.shakeTimer = Math.max(G.shakeTimer, 0.12);
        G.shakeAmp = Math.max(G.shakeAmp, 0.11);
        audio.playSuspensionThump(0.45);
        if (Math.random() < dt * 8) spawnMudBurst(2, 0.75);
      }
    }

    G.roadDist = Math.max(0, carRoadScratch.dist);
    G.lateral = carRoadScratch.lateral;

    // Score only advances when progressing forward along the trail
    if (G.roadDist > G.maxRoadDist) {
      const forwardGain = G.roadDist - G.maxRoadDist;
      G.maxRoadDist = G.roadDist;
      const scoreMult = G.diffLockActive ? 1.85 : 1.0;
      G.score += forwardGain * 2.5 * scoreMult;
    }

    // Tire spray in wet mud when rolling
    if ((G.inMud || G.diffLockActive) && absSpeed > 3.5 && Math.random() < dt * (G.diffLockActive ? 18 : 9)) {
      spawnMudBurst(2, G.diffLockActive ? 1.05 : 0.7);
    }

    // Stream world terrain & forest chunks around G.roadDist
    chunkStreamer.update(G.roadDist);

    // Checkpoint Check
    if (G.roadDist >= G.nextCheckpointDist) {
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
        positionCheckpointArch();
        applyAllFx();
        showBanner(`CHECKPOINT CLEARED! +${cpBonus} · ${nextSt.name.toUpperCase()}`, 2300);
        persistSave({
          bestScore: Math.max(saveData.bestScore, Math.floor(G.score)),
          bestDistance: Math.max(saveData.bestDistance, Math.floor(G.maxRoadDist)),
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
        bestDistance: Math.max(saveData.bestDistance, Math.floor(G.maxRoadDist)),
        lastScore: Math.floor(G.score),
        lastPlayed: Date.now(),
      });
    }
  } else if (G.phase === 'ready') {
    // Slow atmospheric world-space showcase drive behind the title modal
    G.speed = 10.5;
    G.roadDist += G.speed * dt;
    const showcaseLat = Math.sin(G.elapsed * 0.45) * 1.35;
    splineRoad.sampleAt(G.roadDist, carRoadScratch);
    G.carPos.x = carRoadScratch.x + carRoadScratch.rx * showcaseLat;
    G.carPos.z = carRoadScratch.z + carRoadScratch.rz * showcaseLat;
    G.carYaw = wrapAngle(carRoadScratch.yaw - Math.cos(G.elapsed * 0.45) * 0.08);
    G.lateral = showcaseLat;
    steerInput = Math.cos(G.elapsed * 0.45) * 0.28;
    chunkStreamer.update(G.roadDist);
  }

  G.steerSmoothed += (steerInput - G.steerSmoothed) * Math.min(1, dt * 10);
  G.wheelSpin += (G.speed / 0.47) * dt;

  rippleGrid.setOrigin(G.carPos.x - 9, G.carPos.y, G.carPos.z - 9);
  rippleGrid.step(dt);

  updateWorldInteractionsAndSplashes(dt);
  syncVehicleAndCamera(dt, braking, G.reversing, accelNorm);

  if (isPlaying && Math.abs(suspension.heaveVel) > 1.8 && Math.random() < dt * 3.5) {
    audio.playSuspensionThump(Math.min(1, Math.abs(suspension.heaveVel) * 0.35));
  }

  audio.updateEngine({
    speedRatio: Math.min(1.2, Math.abs(G.speed) / 24),
    throttle: accelNorm > 0 ? 1 : braking ? 0 : 0.12,
    diffLock: G.diffLockActive,
    inMud: G.inMud,
    active: isPlaying,
  });
}

function renderFrame() {
  const didPlanar = planarReflector.update(scene, camera, planarHideList, G.carPos.y + 0.02);
  puddleWaterMat.uniforms.uRealPlanar.value = didPlanar ? 1.0 : 0.0;
  creekWaterMat.uniforms.uRealPlanar.value = didPlanar ? 1.0 : 0.0;
  bloomPass.render(scene, camera);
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
  planarReflector.resize(w, h);
  bloomPass.resize(w, h);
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
  keyInput.left = false;
  keyInput.right = false;
  keyInput.accel = false;
  keyInput.brake = false;
  keyInput.boost = false;
  touchBtnInput.left = false;
  touchBtnInput.right = false;
  touchBtnInput.accel = false;
  touchBtnInput.brake = false;
  touchBtnInput.boost = false;
  touchBtnDirect.left = false;
  touchBtnDirect.right = false;
  touchBtnDirect.accel = false;
  touchBtnDirect.brake = false;
  touchBtnDirect.boost = false;
  for (let i = 0; i < touchBtnResetters.length; i += 1) {
    touchBtnResetters[i]();
  }
  const pressedBtns = touchControls.querySelectorAll('.pad-btn.is-pressed');
  for (let i = 0; i < pressedBtns.length; i += 1) {
    pressedBtns[i].classList.remove('is-pressed');
  }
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

  if (code === 'ArrowLeft' || code === 'KeyA') keyInput.left = true;
  else if (code === 'ArrowRight' || code === 'KeyD') keyInput.right = true;
  else if (code === 'ArrowUp' || code === 'KeyW') keyInput.accel = true;
  else if (code === 'ArrowDown' || code === 'KeyS') keyInput.brake = true;
  else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') keyInput.boost = true;
  else if (code === 'KeyG' && !e.repeat) {
    setAutoGas(!G.autoGas);
    showStreakToast(G.autoGas ? 'AUTO-GAS: ON' : 'AUTO-GAS: OFF', 950);
  } else if (code === 'KeyC' && !e.repeat) {
    setCameraMode(G.cameraMode === 'chase' ? 'hood' : 'chase');
    showStreakToast(G.cameraMode === 'hood' ? 'HOOD CAMERA' : 'CHASE CAMERA', 950);
  } else if (code === 'KeyP' || code === 'Escape') {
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
  if (code === 'ArrowLeft' || code === 'KeyA') keyInput.left = false;
  else if (code === 'ArrowRight' || code === 'KeyD') keyInput.right = false;
  else if (code === 'ArrowUp' || code === 'KeyW') keyInput.accel = false;
  else if (code === 'ArrowDown' || code === 'KeyS') keyInput.brake = false;
  else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') keyInput.boost = false;
});

function bindTouchButton(selector, keyName) {
  const btn = touchControls.querySelector(selector);
  if (!btn) return;
  const activeIds = new Set();
  const directIds = new Set();

  const syncHeld = () => {
    const held = activeIds.size > 0;
    touchBtnInput[keyName] = held;
    touchBtnDirect[keyName] = directIds.size > 0;
    btn.classList.toggle('is-pressed', held);
  };

  touchBtnResetters.push(() => {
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

bindTouchButton('[data-touch="left"]', 'left');
bindTouchButton('[data-touch="right"]', 'right');
bindTouchButton('[data-touch="accel"]', 'accel');
bindTouchButton('[data-touch="brake"]', 'brake');
bindTouchButton('[data-touch="boost"]', 'boost');

btnStart.addEventListener('click', () => startRun({ endless: false }));
btnEndless.addEventListener('click', () => startRun({ endless: true }));
if (btnAutoGas) {
  btnAutoGas.addEventListener('click', () => {
    audio.unlock();
    setAutoGas(!G.autoGas);
    showStreakToast(G.autoGas ? 'AUTO-GAS: ON' : 'AUTO-GAS: OFF', 950);
  });
}
if (btnCam) {
  btnCam.addEventListener('click', () => {
    audio.unlock();
    setCameraMode(G.cameraMode === 'chase' ? 'hood' : 'chase');
    showStreakToast(G.cameraMode === 'hood' ? 'HOOD CAMERA' : 'CHASE CAMERA', 950);
  });
}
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

window.addEventListener('blur', clearInputs);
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
  bestDistance: Math.max(saveData.bestDistance, Math.floor(G.maxRoadDist)),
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
function getActiveSceneStats() {
  const rStats = getRendererStats(renderer);
  const bloomStats =
    typeof bloomPass.getLastSceneStats === 'function' && bloomPass.isEnabled()
      ? bloomPass.getLastSceneStats()
      : null;
  if (bloomStats && bloomStats.calls > 0) {
    return {
      ...rStats,
      calls: bloomStats.calls,
      triangles: bloomStats.triangles,
    };
  }
  return rStats;
}

function getState() {
  const st = getCurrentStageDef();
  const rStats = getActiveSceneStats();
  const dpad = readDpadSnapshot();
  return {
    phase: G.phase,
    score: Math.floor(G.score),
    bestScore: saveData.bestScore,
    stage: st.id,
    stageName: st.name,
    checkpoint: G.checkpointsCleared,
    totalCheckpoints: TOTAL_CHECKPOINTS,
    endless: G.endless,
    distance: Math.max(0, Math.floor(G.roadDist)),
    speedKmh: Math.round(G.speed * 3.6),
    carPos: {
      x: Number(G.carPos.x.toFixed(3)),
      y: Number(G.carPos.y.toFixed(3)),
      z: Number(G.carPos.z.toFixed(3)),
    },
    carYaw: Number(G.carYaw.toFixed(4)),
    autoGas: G.autoGas,
    cameraMode: G.cameraMode,
    traction: Math.round(G.traction),
    diffLock: Math.round(G.diffLock),
    stability: Math.round(G.stability),
    mudSplashCount: G.mudSplashCount,
    fx: { ...fxState },
    quality: getQualityProfile().tier,
    drawCalls: rStats.calls,
    triangles: rStats.triangles,
    dpadVector: {
      x: dpad.x,
      y: dpad.y,
      mag: dpad.mag,
      active: Boolean(dpad.active),
    },
  };
}

function getStats() {
  const rStats = getActiveSceneStats();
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
  setAutoGas,
  setCameraMode,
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

  renderFrame();
  screenFx.render(dt, {
    motionBlur: fxState.raingrade && G.diffLockActive && Math.abs(G.speed) > 10,
    speedRatio: Math.min(1, Math.abs(G.speed) / 26),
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
