import {
  THREE,
  getQualityProfile,
  createCinemaRenderer,
  bindWebGLRecovery,
  getRendererStats,
  createProceduralPBR,
  createWetReflectionStreak,
  createRainSystem,
  createScreenFxOverlay,
  createFxToggleHud,
} from '../../../js/three-cinema.js';
import {
  PerlinNoise2D,
  SplineRoad,
  PoissonDisk2D,
  createPlanarReflector,
  createWaterShaderMaterial,
  applyWindShader,
  createAtmosphericSkyDome,
  createVolumetricCloudLayer,
  createSelectiveBloomPass,
  RallySuspension4W,
  WorldChunkStreamer,
} from '../../../js/three-realism.js';
import { createNightHighwayStorage } from './storage.js';
import { createRacingAudio } from './audio.js';
import {
  BODY_KITS,
  NEON_COLORS,
  LICENSE_PLATES,
  RIVAL_SPECS,
  mergeGeometries,
  buildRoadsideTreeGeometries,
  createSharedVehicleAssets,
  createPlayerCar,
  createRivalCar,
  createTrafficAndNpcBatch,
} from './vehicles.js';

window.__GA_READY__ = false;

const LANE_X = [-5.25, -1.75, 1.75, 5.25];
const ROAD_HALF_WIDTH = 8.1;
const ROAD_HALF_CLAMP = 6.55;
const MAX_TRAFFIC = 8;

const CHUNK_SLOTS = 7;
const CHUNK_LEN = 64;
const BEHIND_SLOTS = 1;

const RAILS_PER_CHUNK = 4;
const LAMPS_PER_CHUNK = 3;
const ARCHES_PER_CHUNK = 2;
const PUDDLES_PER_CHUNK = 3;
const TOWERS_PER_CHUNK = 10;
const TREES_PER_CHUNK = 12;
const BRIDGES_PER_CHUNK = 2;
const TUNNELS_PER_CHUNK = 4;

const MAX_RAILS = CHUNK_SLOTS * RAILS_PER_CHUNK * 2;
const MAX_LAMPS = CHUNK_SLOTS * LAMPS_PER_CHUNK * 2;
const MAX_ARCHES = CHUNK_SLOTS * ARCHES_PER_CHUNK;
const MAX_PUDDLES = CHUNK_SLOTS * PUDDLES_PER_CHUNK;
const MAX_TOWERS = CHUNK_SLOTS * TOWERS_PER_CHUNK;
const MAX_TREES = CHUNK_SLOTS * TREES_PER_CHUNK;
const MAX_BRIDGES = CHUNK_SLOTS * BRIDGES_PER_CHUNK;
const MAX_TUNNELS = CHUNK_SLOTS * TUNNELS_PER_CHUNK;

export const CIRCUITS = Object.freeze({
  1: {
    id: 1,
    name: 'Midnight Expressway',
    shortLabel: 'Circuit 1 · Midnight Expressway',
    distanceM: 3600,
    archColor: 0x00e5ff,
    archAccent: 0xff2a9d,
    lampColor: 0xffb35c,
    fogColor: 0x060d1f,
    fogDensity: 0.0046,
    skylineVisible: true,
    bridgeVisible: false,
    tunnelVisible: false,
    trafficSpeedMin: 88,
    trafficSpeedMax: 124,
    rivalPace: 1.0,
    rainRatio: 0.36,
  },
  2: {
    id: 2,
    name: 'Neon Bay Bridge',
    shortLabel: 'Circuit 2 · Neon Bay Bridge',
    distanceM: 4800,
    archColor: 0xff2a9d,
    archAccent: 0x38bdf8,
    lampColor: 0x38bdf8,
    fogColor: 0x090c22,
    fogDensity: 0.0048,
    skylineVisible: true,
    bridgeVisible: true,
    tunnelVisible: false,
    trafficSpeedMin: 96,
    trafficSpeedMax: 134,
    rivalPace: 1.07,
    rainRatio: 0.52,
  },
  3: {
    id: 3,
    name: 'Apex Tunnel',
    shortLabel: 'Circuit 3 · Apex Tunnel',
    distanceM: 6000,
    archColor: 0x10ff88,
    archAccent: 0x00e5ff,
    lampColor: 0x67e8f9,
    fogColor: 0x040b14,
    fogDensity: 0.0056,
    skylineVisible: false,
    bridgeVisible: false,
    tunnelVisible: true,
    trafficSpeedMin: 102,
    trafficSpeedMax: 142,
    rivalPace: 1.13,
    rainRatio: 0,
  },
  endless: {
    id: 'endless',
    name: 'Neon Apex Endless',
    shortLabel: 'Endless Mode · Neon Apex',
    distanceM: Infinity,
    archColor: 0x00e5ff,
    archAccent: 0xf472b6,
    lampColor: 0xffb35c,
    fogColor: 0x060c1d,
    fogDensity: 0.0046,
    skylineVisible: true,
    bridgeVisible: false,
    tunnelVisible: false,
    trafficSpeedMin: 92,
    trafficSpeedMax: 136,
    rivalPace: 1.04,
    rainRatio: 0.38,
  },
});

export const FX_LAYERS = [
  { id: 'hdri', label: '1. HDRI Sky & Clouds', defaultOn: true },
  { id: 'normal', label: '2. Wet Asphalt PBR & Normal', defaultOn: true },
  { id: 'planar', label: '3. Planar Reflections & Water', defaultOn: true },
  { id: 'contact', label: '4. 4-Tire Contact Shadows', defaultOn: true },
  { id: 'bodykit', label: '5. Custom Body Kit', defaultOn: true },
  { id: 'underglow', label: '6. Neon Underglow & Bloom', defaultOn: true },
  { id: 'suspension', label: '7. 4-Wheel Suspension', defaultOn: true },
  { id: 'motionblur', label: '8. Volumetric & 292 Motion Blur', defaultOn: true },
];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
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

export function createCircuitSpline(circuitKey) {
  if (circuitKey === 2) {
    return new SplineRoad({
      seed: 2027,
      width: ROAD_HALF_WIDTH * 2,
      searchRadius: 42,
      xFn(d) {
        const ramp = smoothstep(25, 115, d);
        return (
          ramp *
          (Math.sin(d * 0.0052 + 0.35) * 38 -
            38 * Math.sin(0.35) +
            Math.sin(d * 0.0108) * 11)
        );
      },
      yFn(d) {
        const ramp = smoothstep(18, 110, d);
        return (
          1.4 +
          ramp *
            (3.4 * (1 - Math.cos(d * 0.0058)) +
              0.65 * (1 - Math.cos(d * 0.0124)))
        );
      },
    });
  }
  if (circuitKey === 3) {
    return new SplineRoad({
      seed: 2028,
      width: ROAD_HALF_WIDTH * 2,
      searchRadius: 42,
      xFn(d) {
        const ramp = smoothstep(25, 115, d);
        return (
          ramp *
          (Math.sin(d * 0.0072 + 0.65) * 28 -
            28 * Math.sin(0.65) +
            Math.sin(d * 0.0148 + 1.9) * 10.5 -
            10.5 * Math.sin(1.9))
        );
      },
      yFn(d) {
        const ramp = smoothstep(20, 110, d);
        return (
          ramp *
          (1.65 * (1 - Math.cos(d * 0.0072)) +
            0.45 * (1 - Math.cos(d * 0.0148)))
        );
      },
    });
  }
  return new SplineRoad({
    seed: circuitKey === 'endless' ? 2099 : 2026,
    width: ROAD_HALF_WIDTH * 2,
    searchRadius: 42,
    xFn(d) {
      const ramp = smoothstep(25, 115, d);
      return (
        ramp *
        (Math.sin(d * 0.0062) * 32 +
          Math.sin(d * 0.0132 + 1.1) * 12 -
          12 * Math.sin(1.1) +
          (Math.cos(d * 0.0031 - 0.5) - Math.cos(-0.5)) * 18)
      );
    },
    yFn(d) {
      const ramp = smoothstep(22, 115, d);
      return (
        ramp *
        (2.4 * (1 - Math.cos(d * 0.0066)) +
          0.72 * (1 - Math.cos(d * 0.0138)))
      );
    },
  });
}

// =========================================================================
// DOM References
// =========================================================================
const worldEl = document.getElementById('world');
const canvas = document.getElementById('game-canvas');
const btnHub = document.getElementById('btn-hub');

const hudCircuitEl = document.getElementById('hud-circuit');
const hudRankEl = document.getElementById('hud-rank');
const hudDistEl = document.getElementById('hud-dist');
const hudScoreEl = document.getElementById('hud-score');
const hudComboEl = document.getElementById('hud-combo');
const hudSpeedNumEl = document.getElementById('hud-speed-num');
const hudSpeedUnitEl = document.getElementById('hud-speed-unit');
const hudGearEl = document.getElementById('hud-gear');
const hudPlateTagEl = document.getElementById('hud-plate-tag');
const speedoDialEl = document.getElementById('speedo-dial');
const speedoArcFillEl = document.getElementById('speedo-arc-fill');
const hudNitroFillEl = document.getElementById('hud-nitro-fill');
const hudNitroPctEl = document.getElementById('hud-nitro-pct');
const hudHullFillEl = document.getElementById('hud-hull-fill');
const hudHullPctEl = document.getElementById('hud-hull-pct');
const progressRowEl = document.getElementById('progress-row');
const hudProgressFillEl = document.getElementById('hud-progress-fill');
const hudProgressPctEl = document.getElementById('hud-progress-pct');
const calloutEl = document.getElementById('race-callout');
const touchControlsEl = document.getElementById('touch-controls');

const btnAutoGas = document.getElementById('btn-autogas');
const btnCam = document.getElementById('btn-cam');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnMute = document.getElementById('btn-mute');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');

const btnStart = document.getElementById('btn-start');
const btnPreviewBefore = document.getElementById('btn-preview-before');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseReset = document.getElementById('btn-pause-reset');
const btnEndNext = document.getElementById('btn-end-next');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndReset = document.getElementById('btn-end-reset');

const pauseCircuitLabel = document.getElementById('pause-circuit-label');
const readyBestEl = document.getElementById('ready-best');
const readySpeedEl = document.getElementById('ready-speed');
const readyClearedEl = document.getElementById('ready-cleared');
const readyPlaysEl = document.getElementById('ready-plays');

const endKickerEl = document.getElementById('end-kicker');
const endTitleEl = document.getElementById('end-title');
const endCauseEl = document.getElementById('end-cause');
const endScoreEl = document.getElementById('end-score');
const endBestEl = document.getElementById('end-best');
const endSpeedEl = document.getElementById('end-speed');
const endNearMissEl = document.getElementById('end-nearmiss');

const circuitPillsEl = document.getElementById('circuit-pills');
const kitPillsEl = document.getElementById('kit-pills');
const neonPillsEl = document.getElementById('neon-pills');
const platePillsEl = document.getElementById('plate-pills');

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
// Storage, Audio & Core Three.js Realism Engine Setup
// =========================================================================
const storage = createNightHighwayStorage();
let saveData = storage.load();
const audio = createRacingAudio(saveData.muted);

let qualityProfile = getQualityProfile();
const renderer = createCinemaRenderer(canvas, { exposure: 1.22 });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.25, 420);
camera.position.set(1.75, 3.2, 8.2);

const terrainNoise = new PerlinNoise2D(7043);
let activeCircuitKey = saveData.selectedCircuit;
let activeCircuit = CIRCUITS[activeCircuitKey] || CIRCUITS[1];
let splineRoad = createCircuitSpline(activeCircuitKey);

const skyDome = createAtmosphericSkyDome(renderer, 'night-highway', { radius: 220 });
scene.add(skyDome.skyMesh);
scene.environment = skyDome.envMap;

const cloudLayer = createVolumetricCloudLayer({
  count: 54,
  minY: 36,
  maxY: 72,
  spread: 210,
  windX: 4.2,
  windZ: 2.1,
  opacity: 0.62,
});
cloudLayer.setPreset('night-highway');
scene.add(cloudLayer.group);

const daySkyColor = new THREE.Color(0x9ec5e8);
const nightFog = new THREE.FogExp2(activeCircuit.fogColor, activeCircuit.fogDensity);
const dayFog = new THREE.FogExp2(0xc4dcf4, 0.0022);

const hemiLight = new THREE.HemisphereLight(0x7cc4ff, 0x0b1120, 0.82);
const dirLight = new THREE.DirectionalLight(0xcfe8ff, 1.12);
dirLight.position.set(18, 42, 24);
dirLight.target.position.set(0, 0, 0);
scene.add(hemiLight, dirLight, dirLight.target);

const planarReflector = createPlanarReflector(renderer, {
  size: 512,
  resolutionScale: 0.5,
  clipBias: 0.03,
});

const bloomPass = createSelectiveBloomPass(renderer, {
  scale: 0.3,
  strength: 0.56,
  threshold: 0.94,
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

const roadPbr = createProceduralPBR('asphalt-wet', 256, 1, 1);
const wetRoadMat = new THREE.MeshStandardMaterial({
  map: roadPbr.map,
  normalMap: roadPbr.normalMap,
  normalScale: new THREE.Vector2(0.85, 0.85),
  roughnessMap: roadPbr.roughnessMap,
  roughness: 0.78,
  metalness: 0.14,
  envMapIntensity: 1.15,
});

const flatRoadMat = new THREE.MeshLambertMaterial({
  color: 0x4b5563,
});

const curbMat = new THREE.MeshStandardMaterial({
  color: 0x1e293b,
  roughness: 0.72,
  metalness: 0.35,
  envMapIntensity: 0.9,
});

const flankTerrainMat = new THREE.MeshStandardMaterial({
  color: 0x070d1c,
  roughness: 0.9,
  metalness: 0.12,
  envMapIntensity: 0.5,
});

const wetOverlayMat = createWaterShaderMaterial({
  reflectTex: planarReflector.texture,
  reflectMatrix: planarReflector.matrix,
  realPlanar: true,
  puddleShape: false,
  waterColor: 0x050b18,
  skyHorizonColor: 0x1b345c,
  skyZenithColor: 0x030714,
  distortion: 0.015,
  opacity: 0.36,
  fogColor: activeCircuit.fogColor,
  fogDensity: activeCircuit.fogDensity,
});

const puddleWaterMat = enableInstancedWaterShader(
  createWaterShaderMaterial({
    reflectTex: planarReflector.texture,
    reflectMatrix: planarReflector.matrix,
    realPlanar: true,
    puddleShape: true,
    waterColor: 0x050d1c,
    skyHorizonColor: 0x22406e,
    skyZenithColor: 0x040816,
    distortion: 0.022,
    opacity: 0.84,
    fogColor: activeCircuit.fogColor,
    fogDensity: activeCircuit.fogDensity,
  })
);

const bayWaterMat = createWaterShaderMaterial({
  reflectTex: planarReflector.texture,
  reflectMatrix: planarReflector.matrix,
  realPlanar: true,
  puddleShape: false,
  waterColor: 0x041226,
  skyHorizonColor: 0x203a68,
  skyZenithColor: 0x050a1a,
  distortion: 0.036,
  opacity: 0.96,
  fogColor: CIRCUITS[2].fogColor,
  fogDensity: CIRCUITS[2].fogDensity,
});

const bayWaterGeo = new THREE.PlaneGeometry(620, 620);
bayWaterGeo.rotateX(-Math.PI / 2);
const bayWaterMesh = new THREE.Mesh(bayWaterGeo, bayWaterMat);
bayWaterMesh.position.set(0, -4.6, 0);
bayWaterMesh.renderOrder = 1;
bayWaterMesh.visible = false;
scene.add(bayWaterMesh);

// =========================================================================
// Chunked Curving Highway Road + Curb + Flanking Terrain Builders
// =========================================================================
const buildSampleScratch = {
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

function createRibbonGeometry(segsZ, cols) {
  const rows = segsZ + 1;
  const vertCount = rows * cols;
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = new Uint16Array(segsZ * (cols - 1) * 6);
  let ptr = 0;
  for (let r = 0; r < segsZ; r += 1) {
    for (let c = 0; c < cols - 1; c += 1) {
      const a = r * cols + c;
      const b = a + 1;
      const d = (r + 1) * cols + c;
      const e = d + 1;
      indices[ptr++] = a;
      indices[ptr++] = b;
      indices[ptr++] = d;
      indices[ptr++] = b;
      indices[ptr++] = e;
      indices[ptr++] = d;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.boundingBox = new THREE.Box3();
  geo.boundingSphere = new THREE.Sphere();
  return geo;
}

function computeRibbonNormalsAndBounds(geo, rows, cols) {
  const posArr = geo.attributes.position.array;
  const normArr = geo.attributes.normal.array;
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;

  for (let r = 0; r < rows; r += 1) {
    const r0 = r > 0 ? r - 1 : 0;
    const r1 = r < rows - 1 ? r + 1 : rows - 1;
    for (let c = 0; c < cols; c += 1) {
      const c0 = c > 0 ? c - 1 : 0;
      const c1 = c < cols - 1 ? c + 1 : cols - 1;

      const iL = (r * cols + c0) * 3;
      const iR = (r * cols + c1) * 3;
      const iB = (r0 * cols + c) * 3;
      const iF = (r1 * cols + c) * 3;

      const ux = posArr[iR] - posArr[iL];
      const uy = posArr[iR + 1] - posArr[iL + 1];
      const uz = posArr[iR + 2] - posArr[iL + 2];

      const vx = posArr[iF] - posArr[iB];
      const vy = posArr[iF + 1] - posArr[iB + 1];
      const vz = posArr[iF + 2] - posArr[iB + 2];

      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      if (ny < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }

      const o = (r * cols + c) * 3;
      normArr[o] = nx / len;
      normArr[o + 1] = ny / len;
      normArr[o + 2] = nz / len;

      const px = posArr[o];
      const py = posArr[o + 1];
      const pz = posArr[o + 2];
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (pz < minZ) minZ = pz;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
      if (pz > maxZ) maxZ = pz;
    }
  }

  geo.attributes.position.needsUpdate = true;
  geo.attributes.normal.needsUpdate = true;
  geo.attributes.uv.needsUpdate = true;
  geo.boundingBox.min.set(minX, minY, minZ);
  geo.boundingBox.max.set(maxX, maxY, maxZ);
  geo.boundingBox.getBoundingSphere(geo.boundingSphere);
}

const ROAD_SEGS_Z = 24;
const ROAD_LAT_TABLE = [-8.1, -4.05, 0.0, 4.05, 8.1];
const OVERLAY_LAT_TABLE = [-7.8, 0.0, 7.8];
const CURB_PROFILE = [
  [-9.3, -1.2],
  [-9.15, 0.24],
  [-8.25, 0.24],
  [-8.1, -0.02],
  [8.1, -0.02],
  [8.25, 0.24],
  [9.15, 0.24],
  [9.3, -1.2],
];
const FLANK_LAT_LEFT = [-74, -46, -24, -12.5, -9.15];
const FLANK_LAT_RIGHT = [9.15, 12.5, 24, 46, 74];

function evalFlankTerrainY(wx, wz, roadY, absLat) {
  const blend = smoothstep(9.2, 26.0, absLat);
  const fbm = terrainNoise.fbm2D(wx * 0.018, wz * 0.018, 3, 2.0, 0.5);
  return roadY - 0.55 - blend * 0.9 + blend * (fbm * 3.8 + Math.max(0, absLat - 22) * 0.075);
}

function updateChunkRibbons(slot, startDist) {
  const rows = ROAD_SEGS_Z + 1;
  const rPos = slot.roadGeo.attributes.position.array;
  const rUv = slot.roadGeo.attributes.uv.array;
  const oPos = slot.wetOverlayGeo.attributes.position.array;
  const oUv = slot.wetOverlayGeo.attributes.uv.array;
  const cPos = slot.curbGeo.attributes.position.array;
  const cUv = slot.curbGeo.attributes.uv.array;
  const flPos = slot.flankLeftGeo.attributes.position.array;
  const flUv = slot.flankLeftGeo.attributes.uv.array;
  const frPos = slot.flankRightGeo.attributes.position.array;
  const frUv = slot.flankRightGeo.attributes.uv.array;

  for (let r = 0; r < rows; r += 1) {
    const dist = startDist + (r / ROAD_SEGS_Z) * CHUNK_LEN;
    splineRoad.sampleAt(dist, buildSampleScratch);
    const cx = buildSampleScratch.x;
    const cy = buildSampleScratch.y;
    const cz = buildSampleScratch.z;
    const rx = buildSampleScratch.rx;
    const rz = buildSampleScratch.rz;
    const vWorld = dist / 18.0;

    for (let c = 0; c < ROAD_LAT_TABLE.length; c += 1) {
      const lat = ROAD_LAT_TABLE[c];
      const idx = r * ROAD_LAT_TABLE.length + c;
      const p3 = idx * 3;
      const u2 = idx * 2;
      rPos[p3] = cx + rx * lat;
      rPos[p3 + 1] = cy;
      rPos[p3 + 2] = cz + rz * lat;
      rUv[u2] = clamp(0.5 + lat / 15.6, 0.005, 0.995);
      rUv[u2 + 1] = vWorld;
    }

    for (let c = 0; c < OVERLAY_LAT_TABLE.length; c += 1) {
      const lat = OVERLAY_LAT_TABLE[c];
      const idx = r * OVERLAY_LAT_TABLE.length + c;
      const p3 = idx * 3;
      const u2 = idx * 2;
      oPos[p3] = cx + rx * lat;
      oPos[p3 + 1] = cy + 0.026;
      oPos[p3 + 2] = cz + rz * lat;
      oUv[u2] = c / (OVERLAY_LAT_TABLE.length - 1);
      oUv[u2 + 1] = vWorld;
    }

    for (let c = 0; c < CURB_PROFILE.length; c += 1) {
      const lat = CURB_PROFILE[c][0];
      const dy = CURB_PROFILE[c][1];
      const idx = r * CURB_PROFILE.length + c;
      const p3 = idx * 3;
      const u2 = idx * 2;
      cPos[p3] = cx + rx * lat;
      cPos[p3 + 1] = cy + dy;
      cPos[p3 + 2] = cz + rz * lat;
      cUv[u2] = c / (CURB_PROFILE.length - 1);
      cUv[u2 + 1] = vWorld;
    }

    for (let c = 0; c < FLANK_LAT_LEFT.length; c += 1) {
      const latL = FLANK_LAT_LEFT[c];
      const wxL = cx + rx * latL;
      const wzL = cz + rz * latL;
      const wyL = evalFlankTerrainY(wxL, wzL, cy, Math.abs(latL));
      const idx = r * FLANK_LAT_LEFT.length + c;
      const p3 = idx * 3;
      const u2 = idx * 2;
      flPos[p3] = wxL;
      flPos[p3 + 1] = wyL;
      flPos[p3 + 2] = wzL;
      flUv[u2] = c / (FLANK_LAT_LEFT.length - 1);
      flUv[u2 + 1] = vWorld;

      const latR = FLANK_LAT_RIGHT[c];
      const wxR = cx + rx * latR;
      const wzR = cz + rz * latR;
      const wyR = evalFlankTerrainY(wxR, wzR, cy, Math.abs(latR));
      frPos[p3] = wxR;
      frPos[p3 + 1] = wyR;
      frPos[p3 + 2] = wzR;
      frUv[u2] = c / (FLANK_LAT_RIGHT.length - 1);
      frUv[u2 + 1] = vWorld;
    }
  }

  computeRibbonNormalsAndBounds(slot.roadGeo, rows, ROAD_LAT_TABLE.length);
  computeRibbonNormalsAndBounds(slot.wetOverlayGeo, rows, OVERLAY_LAT_TABLE.length);
  computeRibbonNormalsAndBounds(slot.curbGeo, rows, CURB_PROFILE.length);
  computeRibbonNormalsAndBounds(slot.flankLeftGeo, rows, FLANK_LAT_LEFT.length);
  computeRibbonNormalsAndBounds(slot.flankRightGeo, rows, FLANK_LAT_RIGHT.length);
}

// =========================================================================
// Instanced World Props, Streetlamp Volumetric Cones, City, Bridge & Tunnel
// =========================================================================
function createInstancedLampCones(count) {
  const coneGeo = new THREE.ConeGeometry(3.15, 7.35, 14, 1, true);
  coneGeo.translate(0, -3.675, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xffb35c) },
      uOpacity: { value: 0.16 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 lp = vec4(position, 1.0);
        mat3 nMat = mat3(modelMatrix);
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
          nMat = mat3(modelMatrix) * mat3(instanceMatrix);
        #endif
        vec4 wp = modelMatrix * lp;
        vec4 mvPos = viewMatrix * wp;
        vNormal = normalize(mat3(viewMatrix) * (nMat * normal));
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float axial = smoothstep(0.0, 0.25, 1.0 - vUv.y) * pow(vUv.y, 1.25);
        float edge = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.5);
        float alpha = axial * edge * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(coneGeo, mat, count);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  return { mesh, material: mat, geometry: coneGeo };
}

function buildWorldInstancedPools() {
  const railParts = [
    new THREE.BoxGeometry(0.18, 0.28, 16.4),
    new THREE.BoxGeometry(0.14, 0.72, 0.16),
    new THREE.BoxGeometry(0.14, 0.72, 0.16),
  ];
  railParts[0].translate(0, 0.64, 0);
  railParts[1].translate(0, 0.36, -4.0);
  railParts[2].translate(0, 0.36, 4.0);
  const railGeo = mergeGeometries(railParts, false);
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.74,
    roughness: 0.32,
  });
  const guardrails = new THREE.InstancedMesh(railGeo, railMat, MAX_RAILS);
  guardrails.frustumCulled = false;
  scene.add(guardrails);

  const poleParts = [
    new THREE.CylinderGeometry(0.1, 0.14, 7.6, 8),
    new THREE.BoxGeometry(2.6, 0.14, 0.14),
  ];
  poleParts[0].translate(0, 3.8, 0);
  poleParts[1].translate(1.2, 7.52, 0);
  const poleGeo = mergeGeometries(poleParts, false);
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.68,
    roughness: 0.38,
  });
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, MAX_LAMPS);
  poles.frustumCulled = false;
  scene.add(poles);

  const headGeo = new THREE.BoxGeometry(1.15, 0.16, 0.42);
  const headMat = new THREE.MeshBasicMaterial({ color: 0xffd28a, toneMapped: false });
  const lampHeads = new THREE.InstancedMesh(headGeo, headMat, MAX_LAMPS);
  lampHeads.frustumCulled = false;
  scene.add(lampHeads);

  const lampConesObj = createInstancedLampCones(MAX_LAMPS);
  scene.add(lampConesObj.mesh);

  const streakProto = createWetReflectionStreak(0xffb35c, 2.3, 11.5, 0.34);
  const lampPools = new THREE.InstancedMesh(streakProto.geometry, streakProto.material, MAX_LAMPS);
  lampPools.frustumCulled = false;
  lampPools.renderOrder = 3;
  scene.add(lampPools);

  const archFrameParts = [
    new THREE.BoxGeometry(0.48, 7.6, 0.54),
    new THREE.BoxGeometry(0.48, 7.6, 0.54),
    new THREE.BoxGeometry(18.2, 0.62, 0.6),
  ];
  archFrameParts[0].translate(-8.85, 3.8, 0);
  archFrameParts[1].translate(8.85, 3.8, 0);
  archFrameParts[2].translate(0, 7.5, 0);
  const archFrameGeo = mergeGeometries(archFrameParts, false);
  const archFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.72,
    roughness: 0.34,
  });
  const archFrames = new THREE.InstancedMesh(archFrameGeo, archFrameMat, MAX_ARCHES);
  archFrames.frustumCulled = false;
  scene.add(archFrames);

  const archNeonParts = [
    new THREE.BoxGeometry(17.1, 0.24, 0.26),
    new THREE.BoxGeometry(0.22, 7.0, 0.26),
    new THREE.BoxGeometry(0.22, 7.0, 0.26),
  ];
  archNeonParts[0].translate(0, 7.18, 0.3);
  archNeonParts[1].translate(-8.5, 3.6, 0.3);
  archNeonParts[2].translate(8.5, 3.6, 0.3);
  const archNeonGeo = mergeGeometries(archNeonParts, false);
  const archNeonMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const archNeons = new THREE.InstancedMesh(archNeonGeo, archNeonMat, MAX_ARCHES);
  archNeons.frustumCulled = false;
  scene.add(archNeons);

  const puddleGeo = new THREE.PlaneGeometry(1, 1);
  puddleGeo.rotateX(-Math.PI / 2);
  const puddleInst = new THREE.InstancedMesh(puddleGeo, puddleWaterMat, MAX_PUDDLES);
  puddleInst.frustumCulled = false;
  puddleInst.renderOrder = 3;
  scene.add(puddleInst);

  const towerGeo = new THREE.BoxGeometry(1, 1, 1);
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x0b1326,
    roughness: 0.76,
    metalness: 0.26,
  });
  const towers = new THREE.InstancedMesh(towerGeo, towerMat, MAX_TOWERS);
  towers.frustumCulled = false;
  scene.add(towers);

  const stripGeo = new THREE.BoxGeometry(1, 1, 1);
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const towerStrips = new THREE.InstancedMesh(stripGeo, stripMat, MAX_TOWERS);
  towerStrips.frustumCulled = false;
  scene.add(towerStrips);

  const treeGeos = buildRoadsideTreeGeometries();
  const treeTrunkMat = new THREE.MeshStandardMaterial({
    color: 0x2f251e,
    roughness: 0.9,
    metalness: 0.04,
  });
  const treeFoliageMat = new THREE.MeshStandardMaterial({
    color: 0x102a24,
    roughness: 0.78,
    metalness: 0.06,
    flatShading: true,
  });
  const treeWind = applyWindShader(treeFoliageMat, {
    baseY: 2.2,
    windStrength: 0.28,
    frequency: 1.5,
    dirX: 0.85,
    dirZ: 0.52,
  });
  const treeTrunks = new THREE.InstancedMesh(treeGeos.trunkGeo, treeTrunkMat, MAX_TREES);
  const treeFoliage = new THREE.InstancedMesh(treeGeos.foliageGeo, treeFoliageMat, MAX_TREES);
  const treeBlocky = new THREE.InstancedMesh(treeGeos.blockyFoliageGeo, treeFoliageMat, MAX_TREES);
  treeBlocky.visible = false;
  for (const m of [treeTrunks, treeFoliage, treeBlocky]) {
    m.frustumCulled = false;
    scene.add(m);
  }

  const bridgeParts = [
    new THREE.BoxGeometry(1.25, 34, 1.45),
    new THREE.BoxGeometry(1.25, 34, 1.45),
    new THREE.BoxGeometry(20.8, 1.25, 1.25),
    new THREE.BoxGeometry(20.4, 0.85, 0.95),
    new THREE.BoxGeometry(0.14, 22, 0.14),
    new THREE.BoxGeometry(0.14, 22, 0.14),
    new THREE.BoxGeometry(0.14, 22, 0.14),
    new THREE.BoxGeometry(0.14, 22, 0.14),
  ];
  bridgeParts[0].translate(-9.9, 9.0, 0);
  bridgeParts[1].translate(9.9, 9.0, 0);
  bridgeParts[2].translate(0, 23.2, 0);
  bridgeParts[3].translate(0, 14.5, 0);
  bridgeParts[4].rotateX(0.62);
  bridgeParts[4].translate(-9.9, 13.0, 8.2);
  bridgeParts[5].rotateX(-0.62);
  bridgeParts[5].translate(-9.9, 13.0, -8.2);
  bridgeParts[6].rotateX(0.62);
  bridgeParts[6].translate(9.9, 13.0, 8.2);
  bridgeParts[7].rotateX(-0.62);
  bridgeParts[7].translate(9.9, 13.0, -8.2);
  const bridgeGeo = mergeGeometries(bridgeParts, false);
  const bridgeMat = new THREE.MeshStandardMaterial({
    color: 0x312e81,
    metalness: 0.68,
    roughness: 0.34,
  });
  const bridgeTowers = new THREE.InstancedMesh(bridgeGeo, bridgeMat, MAX_BRIDGES);
  bridgeTowers.frustumCulled = false;
  bridgeTowers.visible = false;
  scene.add(bridgeTowers);

  const tunnelShellParts = [];
  const tunnelDepth = 16.8;
  tunnelShellParts.push(new THREE.BoxGeometry(0.95, 5.8, tunnelDepth));
  tunnelShellParts[0].translate(-9.2, 2.9, 0);
  tunnelShellParts.push(new THREE.BoxGeometry(0.95, 5.8, tunnelDepth));
  tunnelShellParts[1].translate(9.2, 2.9, 0);
  const archSegs = 6;
  for (let s = 0; s < archSegs; s += 1) {
    const a0 = (s / archSegs) * Math.PI;
    const a1 = ((s + 1) / archSegs) * Math.PI;
    const am = (a0 + a1) * 0.5;
    const segLen = (Math.PI / archSegs) * 9.5 + 0.55;
    const seg = new THREE.BoxGeometry(segLen, 0.85, tunnelDepth);
    seg.rotateZ(am - Math.PI * 0.5);
    seg.translate(Math.cos(am) * 9.2, 5.4 + Math.sin(am) * 3.8, 0);
    tunnelShellParts.push(seg);
  }
  const tunnelShellGeo = mergeGeometries(tunnelShellParts, false);
  const tunnelShellMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.68,
    metalness: 0.38,
  });
  const tunnelShells = new THREE.InstancedMesh(tunnelShellGeo, tunnelShellMat, MAX_TUNNELS);
  tunnelShells.frustumCulled = false;
  tunnelShells.visible = false;
  scene.add(tunnelShells);

  const tunnelStripParts = [
    new THREE.BoxGeometry(0.32, 0.16, 11.2),
    new THREE.BoxGeometry(0.32, 0.16, 11.2),
    new THREE.BoxGeometry(0.16, 0.24, 9.6),
    new THREE.BoxGeometry(0.16, 0.24, 9.6),
  ];
  tunnelStripParts[0].translate(-4.6, 8.2, 0);
  tunnelStripParts[1].translate(4.6, 8.2, 0);
  tunnelStripParts[2].translate(-8.65, 2.4, 0);
  tunnelStripParts[3].translate(8.65, 2.4, 0);
  const tunnelStripGeo = mergeGeometries(tunnelStripParts, false);
  const tunnelStripMat = new THREE.MeshBasicMaterial({ color: 0x10ff88, toneMapped: false });
  const tunnelStrips = new THREE.InstancedMesh(tunnelStripGeo, tunnelStripMat, MAX_TUNNELS);
  tunnelStrips.frustumCulled = false;
  tunnelStrips.visible = false;
  scene.add(tunnelStrips);

  const finishCanvas = document.createElement('canvas');
  finishCanvas.width = 512;
  finishCanvas.height = 96;
  const fctx = finishCanvas.getContext('2d');
  if (fctx) {
    const sq = 24;
    for (let y = 0; y < 96; y += sq) {
      for (let x = 0; x < 512; x += sq) {
        fctx.fillStyle = ((x / sq + y / sq) & 1) === 0 ? '#ffffff' : '#0b1020';
        fctx.fillRect(x, y, sq, sq);
      }
    }
    fctx.fillStyle = 'rgba(0, 229, 255, 0.92)';
    fctx.fillRect(0, 0, 512, 8);
    fctx.fillRect(0, 88, 512, 8);
  }
  const finishTex = new THREE.CanvasTexture(finishCanvas);
  finishTex.colorSpace = THREE.SRGBColorSpace;
  const finishGroup = new THREE.Group();
  const finishBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(17.6, 2.3),
    new THREE.MeshBasicMaterial({ map: finishTex, side: THREE.DoubleSide })
  );
  finishBanner.position.set(0, 6.6, 0);
  const finishPylonMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, toneMapped: false });
  const finishPylonL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.8, 0.45), finishPylonMat);
  finishPylonL.position.set(-8.85, 3.9, 0);
  const finishPylonR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 7.8, 0.45), finishPylonMat);
  finishPylonR.position.set(8.85, 3.9, 0);
  finishGroup.add(finishBanner, finishPylonL, finishPylonR);
  finishGroup.visible = false;
  scene.add(finishGroup);

  return {
    guardrails,
    poles,
    lampHeads,
    headMat,
    lampCones: lampConesObj.mesh,
    lampConesMat: lampConesObj.material,
    lampPools,
    streakProto,
    archFrames,
    archNeons,
    puddleInst,
    towers,
    towerMat,
    towerStrips,
    treeTrunks,
    treeFoliage,
    treeBlocky,
    treeWind,
    bridgeTowers,
    bridgeMat,
    tunnelShells,
    tunnelStrips,
    tunnelStripMat,
    finishGroup,
    finishPylonMat,
    dispose() {
      railGeo.dispose();
      railMat.dispose();
      poleGeo.dispose();
      poleMat.dispose();
      headGeo.dispose();
      headMat.dispose();
      lampConesObj.geometry.dispose();
      lampConesObj.material.dispose();
      streakProto.geometry.dispose();
      streakProto.material.dispose();
      archFrameGeo.dispose();
      archFrameMat.dispose();
      archNeonGeo.dispose();
      archNeonMat.dispose();
      puddleGeo.dispose();
      towerGeo.dispose();
      towerMat.dispose();
      stripGeo.dispose();
      stripMat.dispose();
      treeGeos.trunkGeo.dispose();
      treeGeos.foliageGeo.dispose();
      treeGeos.blockyFoliageGeo.dispose();
      treeTrunkMat.dispose();
      treeFoliageMat.dispose();
      bridgeGeo.dispose();
      bridgeMat.dispose();
      tunnelShellGeo.dispose();
      tunnelShellMat.dispose();
      tunnelStripGeo.dispose();
      tunnelStripMat.dispose();
      finishBanner.geometry.dispose();
      finishBanner.material.dispose();
      finishTex.dispose();
      finishPylonL.geometry.dispose();
      finishPylonR.geometry.dispose();
      finishPylonMat.dispose();
    },
  };
}

const worldProps = buildWorldInstancedPools();

// =========================================================================
// WorldChunkStreamer (7 Chunks x 64m = 448m Active World Span)
// =========================================================================
const propDummy = new THREE.Object3D();
const propEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const propColor = new THREE.Color();
const hiddenMatrix = new THREE.Matrix4().compose(
  new THREE.Vector3(0, -300, 0),
  new THREE.Quaternion(),
  new THREE.Vector3(0.0001, 0.0001, 0.0001)
);
const wetOverlayMeshes = [];
const flankMeshes = [];
const STRIP_PALETTE = [0x00e5ff, 0xff2a9d, 0x38bdf8, 0xfacc15, 0x10ff88];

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

function uploadHighwaySlotProps(slot) {
  const si = slot.slotIndex;
  const startDist = slot.startDist;
  const endDist = slot.endDist;
  const densityScale = clamp(qualityProfile.instanceScale || 0.85, 0.4, 1.0);

  // 1. Guardrails (left + right along spline)
  const railBase = si * RAILS_PER_CHUNK * 2;
  for (let i = 0; i < RAILS_PER_CHUNK; i += 1) {
    const d = startDist + (i + 0.5) * (CHUNK_LEN / RAILS_PER_CHUNK);
    splineRoad.sampleAt(d, chunkRoadScratch);
    const pitch = Math.atan(chunkRoadScratch.slope);

    for (let s = 0; s < 2; s += 1) {
      const side = s === 0 ? -1 : 1;
      const lat = side * 8.55;
      propDummy.position.set(
        chunkRoadScratch.x + chunkRoadScratch.rx * lat,
        chunkRoadScratch.y,
        chunkRoadScratch.z + chunkRoadScratch.rz * lat
      );
      propEuler.set(pitch, chunkRoadScratch.yaw, 0, 'YXZ');
      propDummy.quaternion.setFromEuler(propEuler);
      propDummy.scale.set(1, 1, 1);
      propDummy.updateMatrix();
      worldProps.guardrails.setMatrixAt(railBase + i * 2 + s, propDummy.matrix);
    }
  }
  worldProps.guardrails.instanceMatrix.needsUpdate = true;

  // 2. Streetlamps, Lamp Heads, Volumetric Cones & Wet Light Pools
  const lampBase = si * LAMPS_PER_CHUNK * 2;
  for (let i = 0; i < LAMPS_PER_CHUNK; i += 1) {
    const d = startDist + (i + 0.5) * (CHUNK_LEN / LAMPS_PER_CHUNK);
    splineRoad.sampleAt(d, chunkRoadScratch);
    const pitch = Math.atan(chunkRoadScratch.slope);

    for (let s = 0; s < 2; s += 1) {
      const side = s === 0 ? -1 : 1;
      const idx = lampBase + i * 2 + s;
      const poleLat = side * 8.95;
      propDummy.position.set(
        chunkRoadScratch.x + chunkRoadScratch.rx * poleLat,
        chunkRoadScratch.y,
        chunkRoadScratch.z + chunkRoadScratch.rz * poleLat
      );
      propEuler.set(0, chunkRoadScratch.yaw + (side > 0 ? Math.PI : 0), 0, 'YXZ');
      propDummy.quaternion.setFromEuler(propEuler);
      propDummy.scale.set(1, 1, 1);
      propDummy.updateMatrix();
      worldProps.poles.setMatrixAt(idx, propDummy.matrix);

      const headLat = side * 6.8;
      const hx = chunkRoadScratch.x + chunkRoadScratch.rx * headLat;
      const hy = chunkRoadScratch.y + 7.42;
      const hz = chunkRoadScratch.z + chunkRoadScratch.rz * headLat;
      propDummy.position.set(hx, hy, hz);
      propEuler.set(0, chunkRoadScratch.yaw, 0, 'YXZ');
      propDummy.quaternion.setFromEuler(propEuler);
      propDummy.scale.set(1, 1, 1);
      propDummy.updateMatrix();
      worldProps.lampHeads.setMatrixAt(idx, propDummy.matrix);

      propDummy.position.set(hx, hy - 0.08, hz);
      propDummy.rotation.set(0, 0, 0);
      propDummy.scale.set(1, 1, 1);
      propDummy.updateMatrix();
      worldProps.lampCones.setMatrixAt(idx, propDummy.matrix);

      const poolLat = side * 5.4;
      propDummy.position.set(
        chunkRoadScratch.x + chunkRoadScratch.rx * poolLat,
        chunkRoadScratch.y + 0.044,
        chunkRoadScratch.z + chunkRoadScratch.rz * poolLat
      );
      propEuler.set(pitch, chunkRoadScratch.yaw, 0, 'YXZ');
      propDummy.quaternion.setFromEuler(propEuler);
      propDummy.scale.set(1, 1, 1);
      propDummy.updateMatrix();
      worldProps.lampPools.setMatrixAt(idx, propDummy.matrix);
    }
  }
  worldProps.poles.instanceMatrix.needsUpdate = true;
  worldProps.lampHeads.instanceMatrix.needsUpdate = true;
  worldProps.lampCones.instanceMatrix.needsUpdate = true;
  worldProps.lampPools.instanceMatrix.needsUpdate = true;

  // 3. Neon Gantry Arches
  const archBase = si * ARCHES_PER_CHUNK;
  const night = Boolean(fxState.hdri);
  for (let i = 0; i < ARCHES_PER_CHUNK; i += 1) {
    const d = startDist + (i + 0.5) * (CHUNK_LEN / ARCHES_PER_CHUNK);
    splineRoad.sampleAt(d, chunkRoadScratch);
    const idx = archBase + i;
    propDummy.position.set(chunkRoadScratch.x, chunkRoadScratch.y, chunkRoadScratch.z);
    propEuler.set(0, chunkRoadScratch.yaw, 0, 'YXZ');
    propDummy.quaternion.setFromEuler(propEuler);
    propDummy.scale.set(1, 1, 1);
    propDummy.updateMatrix();
    worldProps.archFrames.setMatrixAt(idx, propDummy.matrix);
    worldProps.archNeons.setMatrixAt(idx, propDummy.matrix);

    const hex = night
      ? (slot.chunkIndex + i) % 2 === 0
        ? activeCircuit.archColor
        : activeCircuit.archAccent
      : 0x64748b;
    propColor.setHex(hex);
    if (night && fxState.underglow) propColor.multiplyScalar(1.45);
    worldProps.archNeons.setColorAt(idx, propColor);
  }
  worldProps.archFrames.instanceMatrix.needsUpdate = true;
  worldProps.archNeons.instanceMatrix.needsUpdate = true;
  if (worldProps.archNeons.instanceColor) worldProps.archNeons.instanceColor.needsUpdate = true;

  // 4. Reflective Rainwater Puddles on Wet Asphalt
  const puddleBase = si * PUDDLES_PER_CHUNK;
  for (let i = 0; i < PUDDLES_PER_CHUNK; i += 1) {
    const idx = puddleBase + i;
    if (i < slot.puddles.length) {
      const p = slot.puddles[i];
      propDummy.position.set(p.x, p.y + 0.036, p.z);
      propEuler.set(p.pitch, p.yaw, 0, 'YXZ');
      propDummy.quaternion.setFromEuler(propEuler);
      propDummy.scale.set(p.rx * 2, 1, p.rz * 2);
      propDummy.updateMatrix();
      worldProps.puddleInst.setMatrixAt(idx, propDummy.matrix);
    } else {
      worldProps.puddleInst.setMatrixAt(idx, hiddenMatrix);
    }
  }
  worldProps.puddleInst.instanceMatrix.needsUpdate = true;

  // 5. City Skyline Towers + Neon Window Strips
  const towerBase = si * TOWERS_PER_CHUNK;
  const maxTowersSlot = Math.max(4, Math.round(TOWERS_PER_CHUNK * densityScale));
  for (let i = 0; i < TOWERS_PER_CHUNK; i += 1) {
    const idx = towerBase + i;
    if (i < slot.towers.length && i < maxTowersSlot) {
      const t = slot.towers[i];
      propDummy.position.set(t.x, t.baseY + t.h * 0.5, t.z);
      propEuler.set(0, t.yaw, 0, 'YXZ');
      propDummy.quaternion.setFromEuler(propEuler);
      propDummy.scale.set(t.w, t.h, t.d);
      propDummy.updateMatrix();
      worldProps.towers.setMatrixAt(idx, propDummy.matrix);

      const faceOffset = -t.side * (t.w * 0.5 + 0.14);
      const sx = t.x + t.rx * faceOffset;
      const sz = t.z + t.rz * faceOffset;
      propDummy.position.set(sx, t.baseY + t.h * 0.78, sz);
      propDummy.scale.set(0.32, 0.72, t.d * 0.88);
      propDummy.updateMatrix();
      worldProps.towerStrips.setMatrixAt(idx, propDummy.matrix);

      propColor.setHex(t.stripHex);
      if (night && fxState.underglow) propColor.multiplyScalar(1.4);
      worldProps.towerStrips.setColorAt(idx, propColor);
    } else {
      worldProps.towers.setMatrixAt(idx, hiddenMatrix);
      worldProps.towerStrips.setMatrixAt(idx, hiddenMatrix);
    }
  }
  worldProps.towers.instanceMatrix.needsUpdate = true;
  worldProps.towerStrips.instanceMatrix.needsUpdate = true;
  if (worldProps.towerStrips.instanceColor) worldProps.towerStrips.instanceColor.needsUpdate = true;

  // 6. Poisson-Disk Scattered Roadside Wind-Swaying Trees
  const treeBase = si * TREES_PER_CHUNK;
  const maxTreesSlot = Math.max(4, Math.round(TREES_PER_CHUNK * densityScale));
  for (let i = 0; i < TREES_PER_CHUNK; i += 1) {
    const idx = treeBase + i;
    if (i < slot.trees.length && i < maxTreesSlot) {
      const tr = slot.trees[i];
      propDummy.position.set(tr.x, tr.y - 0.35, tr.z);
      propEuler.set(0, tr.rotY, 0, 'YXZ');
      propDummy.quaternion.setFromEuler(propEuler);
      propDummy.scale.setScalar(tr.scale);
      propDummy.updateMatrix();
      worldProps.treeTrunks.setMatrixAt(idx, propDummy.matrix);
      worldProps.treeFoliage.setMatrixAt(idx, propDummy.matrix);
      worldProps.treeBlocky.setMatrixAt(idx, propDummy.matrix);
    } else {
      worldProps.treeTrunks.setMatrixAt(idx, hiddenMatrix);
      worldProps.treeFoliage.setMatrixAt(idx, hiddenMatrix);
      worldProps.treeBlocky.setMatrixAt(idx, hiddenMatrix);
    }
  }
  worldProps.treeTrunks.instanceMatrix.needsUpdate = true;
  worldProps.treeFoliage.instanceMatrix.needsUpdate = true;
  worldProps.treeBlocky.instanceMatrix.needsUpdate = true;

  // 7. Circuit 2 Suspension Bridge Towers
  const bridgeBase = si * BRIDGES_PER_CHUNK;
  for (let i = 0; i < BRIDGES_PER_CHUNK; i += 1) {
    const d = startDist + (i + 0.5) * (CHUNK_LEN / BRIDGES_PER_CHUNK);
    splineRoad.sampleAt(d, chunkRoadScratch);
    propDummy.position.set(chunkRoadScratch.x, chunkRoadScratch.y, chunkRoadScratch.z);
    propEuler.set(0, chunkRoadScratch.yaw, 0, 'YXZ');
    propDummy.quaternion.setFromEuler(propEuler);
    propDummy.scale.set(1, 1, 1);
    propDummy.updateMatrix();
    worldProps.bridgeTowers.setMatrixAt(bridgeBase + i, propDummy.matrix);
  }
  worldProps.bridgeTowers.instanceMatrix.needsUpdate = true;

  // 8. Circuit 3 Vaulted Tunnel Ribs + Overhead LED Strips
  const tunnelBase = si * TUNNELS_PER_CHUNK;
  for (let i = 0; i < TUNNELS_PER_CHUNK; i += 1) {
    const d = startDist + (i + 0.5) * (CHUNK_LEN / TUNNELS_PER_CHUNK);
    splineRoad.sampleAt(d, chunkRoadScratch);
    const pitch = Math.atan(chunkRoadScratch.slope);
    propDummy.position.set(chunkRoadScratch.x, chunkRoadScratch.y, chunkRoadScratch.z);
    propEuler.set(pitch, chunkRoadScratch.yaw, 0, 'YXZ');
    propDummy.quaternion.setFromEuler(propEuler);
    propDummy.scale.set(1, 1, 1);
    propDummy.updateMatrix();
    worldProps.tunnelShells.setMatrixAt(tunnelBase + i, propDummy.matrix);
    worldProps.tunnelStrips.setMatrixAt(tunnelBase + i, propDummy.matrix);
  }
  worldProps.tunnelShells.instanceMatrix.needsUpdate = true;
  worldProps.tunnelStrips.instanceMatrix.needsUpdate = true;

  void endDist;
}

function buildHighwayChunk(slot, chunkIndex, startDist, endDist) {
  updateChunkRibbons(slot, startDist);

  slot.puddles.length = 0;
  slot.towers.length = 0;
  slot.trees.length = 0;

  const baseSeed = ((chunkIndex + 10000) * 2654435761) >>> 0;
  const rand = mulberry32(baseSeed ^ 0x51a7c3);

  // Standing rainwater pools on the wet highway
  for (let i = 0; i < PUDDLES_PER_CHUNK; i += 1) {
    const d = startDist + 6 + (i + 0.25 + rand() * 0.55) * (CHUNK_LEN / PUDDLES_PER_CHUNK);
    splineRoad.sampleAt(d, chunkRoadScratch);
    const lat = (rand() - 0.5) * 11.4;
    slot.puddles.push({
      x: chunkRoadScratch.x + chunkRoadScratch.rx * lat,
      y: chunkRoadScratch.y,
      z: chunkRoadScratch.z + chunkRoadScratch.rz * lat,
      yaw: chunkRoadScratch.yaw,
      pitch: Math.atan(chunkRoadScratch.slope),
      rx: 1.9 + rand() * 2.0,
      rz: 4.5 + rand() * 5.2,
    });
  }

  // City skyline towers flanking the curving expressway (pushed to distant shoreline on Neon Bay Bridge)
  for (let i = 0; i < TOWERS_PER_CHUNK; i += 1) {
    const d = startDist + (i + 0.35 + rand() * 0.35) * (CHUNK_LEN / TOWERS_PER_CHUNK);
    splineRoad.sampleAt(d, chunkRoadScratch);
    const side = i % 2 === 0 ? -1 : 1;
    const isBridge = Boolean(activeCircuit.bridgeVisible);
    const lat = isBridge ? side * (86 + rand() * 54) : side * (25 + rand() * 34);
    const wx = chunkRoadScratch.x + chunkRoadScratch.rx * lat;
    const wz = chunkRoadScratch.z + chunkRoadScratch.rz * lat;
    const baseY = isBridge
      ? -6.5
      : evalFlankTerrainY(wx, wz, chunkRoadScratch.y, Math.abs(lat)) - 2.0;
    slot.towers.push({
      side,
      x: wx,
      z: wz,
      baseY,
      rx: chunkRoadScratch.rx,
      rz: chunkRoadScratch.rz,
      yaw: chunkRoadScratch.yaw,
      w: isBridge ? 11 + rand() * 14 : 8 + rand() * 11,
      d: isBridge ? 11 + rand() * 14 : 8 + rand() * 12,
      h: isBridge ? 32 + rand() * 64 : 22 + rand() * 54,
      stripHex: STRIP_PALETTE[Math.floor(rand() * STRIP_PALETTE.length) % STRIP_PALETTE.length],
    });
  }

  // Poisson-Disk roadside trees along expressway shoulders (REQ-04, REQ-13)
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
  const treePts = PoissonDisk2D.sample({
    minX: minX - 28,
    maxX: maxX + 28,
    minZ: minZ - 10,
    maxZ: maxZ + 10,
    minDist: 8.6,
    seed: (baseSeed ^ 0x9b3e17) >>> 0,
    maxPoints: TREES_PER_CHUNK,
    filterFn: (wx, wz) => {
      splineRoad.nearestSample(wx, wz, startDist + CHUNK_LEN * 0.5, chunkRoadScratch);
      if (chunkRoadScratch.dist < startDist || chunkRoadScratch.dist >= endDist) return false;
      const absLat = Math.abs(chunkRoadScratch.lateral);
      return absLat >= 11.2 && absLat <= 24.5;
    },
  });

  for (let i = 0; i < treePts.length; i += 1) {
    const pt = treePts[i];
    splineRoad.nearestSample(pt.x, pt.z, startDist + CHUNK_LEN * 0.5, chunkRoadScratch);
    const wy = evalFlankTerrainY(pt.x, pt.z, chunkRoadScratch.y, Math.abs(chunkRoadScratch.lateral));
    slot.trees.push({
      x: pt.x,
      y: wy,
      z: pt.z,
      scale: 0.78 + rand() * 0.55,
      rotY: rand() * Math.PI * 2,
    });
  }

  uploadHighwaySlotProps(slot);
}

const chunkStreamer = new WorldChunkStreamer({
  slotCount: CHUNK_SLOTS,
  chunkLen: CHUNK_LEN,
  behindSlots: BEHIND_SLOTS,
  createSlot: (slotIndex) => {
    const roadGeo = createRibbonGeometry(ROAD_SEGS_Z, ROAD_LAT_TABLE.length);
    const wetOverlayGeo = createRibbonGeometry(ROAD_SEGS_Z, OVERLAY_LAT_TABLE.length);
    const curbGeo = createRibbonGeometry(ROAD_SEGS_Z, CURB_PROFILE.length);
    const flankLeftGeo = createRibbonGeometry(ROAD_SEGS_Z, FLANK_LAT_LEFT.length);
    const flankRightGeo = createRibbonGeometry(ROAD_SEGS_Z, FLANK_LAT_RIGHT.length);

    const roadMesh = new THREE.Mesh(roadGeo, wetRoadMat);
    const wetOverlayMesh = new THREE.Mesh(wetOverlayGeo, wetOverlayMat);
    wetOverlayMesh.renderOrder = 2;
    const curbMesh = new THREE.Mesh(curbGeo, curbMat);
    const flankLeftMesh = new THREE.Mesh(flankLeftGeo, flankTerrainMat);
    const flankRightMesh = new THREE.Mesh(flankRightGeo, flankTerrainMat);

    scene.add(roadMesh, wetOverlayMesh, curbMesh, flankLeftMesh, flankRightMesh);
    wetOverlayMeshes.push(wetOverlayMesh);
    flankMeshes.push(flankLeftMesh, flankRightMesh);

    return {
      slotIndex,
      chunkIndex: -1,
      startDist: 0,
      endDist: 0,
      roadGeo,
      wetOverlayGeo,
      curbGeo,
      flankLeftGeo,
      flankRightGeo,
      roadMesh,
      wetOverlayMesh,
      curbMesh,
      flankLeftMesh,
      flankRightMesh,
      puddles: [],
      towers: [],
      trees: [],
    };
  },
  buildChunk: buildHighwayChunk,
});

// =========================================================================
// Vehicles, World-Space Rain, Sparks & 4-Wheel Suspension
// =========================================================================
const sharedVehicles = createSharedVehicleAssets();
const playerCar = createPlayerCar(sharedVehicles, {
  kit: saveData.selectedKit,
  neon: saveData.selectedNeon,
  plate: saveData.selectedPlate,
});
scene.add(playerCar.root);

const rivalCars = RIVAL_SPECS.map((spec) => {
  const visual = createRivalCar(sharedVehicles, spec);
  scene.add(visual.root);
  return {
    spec,
    visual,
    lane: 1,
    lateral: 0,
    targetLateral: 0,
    roadDist: 0,
    x: 0,
    y: 0,
    z: -40,
    yaw: 0,
    pitch: 0,
    speedKmh: spec.baseSpeedKmh,
    wheelSpin: 0,
    roll: 0,
    visible: true,
    nearMissed: false,
    laneCooldown: 1,
  };
});

const trafficList = Array.from({ length: MAX_TRAFFIC }, (_, idx) => ({
  id: idx,
  active: false,
  visible: true,
  lane: idx % 4,
  lateral: LANE_X[idx % 4],
  roadDist: 55 + idx * 34,
  x: LANE_X[idx % 4],
  y: 0,
  z: -60 - idx * 32,
  yaw: 0,
  pitch: 0,
  speedKmh: 100,
  wheelSpin: 0,
  roll: 0,
  nearMissed: false,
}));

const npcBatch = createTrafficAndNpcBatch(sharedVehicles, MAX_TRAFFIC, rivalCars.length);
scene.add(npcBatch.group);

const rain = createRainSystem(520, { w: 46, h: 22, d: 78 });
scene.add(rain.mesh);

function createSparkSpriteTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
    g.addColorStop(0, 'rgba(255,255,240,1)');
    g.addColorStop(0.32, 'rgba(255,214,102,0.92)');
    g.addColorStop(0.68, 'rgba(255,148,36,0.34)');
    g.addColorStop(1, 'rgba(255,120,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const MAX_SPARKS = 64;
const sparkPos = new Float32Array(MAX_SPARKS * 3);
const sparkVel = new Float32Array(MAX_SPARKS * 3);
const sparkFloorY = new Float32Array(MAX_SPARKS);
const sparkLife = new Float32Array(MAX_SPARKS);
let sparkCursor = 0;
const sparkGeo = new THREE.BufferGeometry();
sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
const sparkTex = createSparkSpriteTexture();
const sparkMat = new THREE.PointsMaterial({
  map: sparkTex,
  color: 0xffd166,
  size: 0.16,
  transparent: true,
  opacity: 0.9,
  alphaTest: 0.02,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
sparkPoints.frustumCulled = false;
scene.add(sparkPoints);

function spawnSparks(wx, wy, wz, count = 16) {
  const fwdX = -Math.sin(G.carYaw);
  const fwdZ = -Math.cos(G.carYaw);
  for (let i = 0; i < count; i += 1) {
    const idx = sparkCursor;
    sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
    const o = idx * 3;
    sparkPos[o] = wx + (Math.random() - 0.5) * 0.7;
    sparkPos[o + 1] = wy + Math.random() * 0.45;
    sparkPos[o + 2] = wz + (Math.random() - 0.5) * 0.7;
    const back = 5 + Math.random() * 12;
    sparkVel[o] = -fwdX * back + (Math.random() - 0.5) * 10;
    sparkVel[o + 1] = 2.2 + Math.random() * 6.0;
    sparkVel[o + 2] = -fwdZ * back + (Math.random() - 0.5) * 10;
    sparkFloorY[idx] = wy - 0.35;
    sparkLife[idx] = 0.26 + Math.random() * 0.32;
  }
}

function updateSparks(dt) {
  let anyAlive = false;
  for (let i = 0; i < MAX_SPARKS; i += 1) {
    const o = i * 3;
    if (sparkLife[i] > 0) {
      sparkLife[i] -= dt;
      sparkVel[o + 1] -= 18 * dt;
      sparkPos[o] += sparkVel[o] * dt;
      sparkPos[o + 1] = Math.max(sparkFloorY[i], sparkPos[o + 1] + sparkVel[o + 1] * dt);
      sparkPos[o + 2] += sparkVel[o + 2] * dt;
      anyAlive = true;
    } else {
      sparkPos[o + 1] = -999;
    }
  }
  sparkPoints.visible = anyAlive;
  if (anyAlive) sparkGeo.attributes.position.needsUpdate = true;
}

const planarHideList = [
  ...wetOverlayMeshes,
  worldProps.puddleInst,
  bayWaterMesh,
  rain.mesh,
  worldProps.lampCones,
  sparkPoints,
];

const screenFx = createScreenFxOverlay(worldEl, { dropletCount: 30 });

const suspension = new RallySuspension4W({
  wheelOffsets: [
    [-0.98, -1.42],
    [0.98, -1.42],
    [-1.0, 1.38],
    [1.0, 1.38],
  ],
  wheelRadius: 0.36,
  restLength: 0.4,
  springStiffness: 38000,
  damping: 4600,
  maxTravel: 0.16,
  maxPitch: 0.12,
  maxRoll: 0.15,
  brakeDiveGain: 0.11,
  accelSquatGain: 0.075,
  cornerRollGain: 0.145,
});

// =========================================================================
// Game State, FX State & Input State
// =========================================================================
const fxState = {
  hdri: true,
  normal: true,
  planar: true,
  contact: true,
  bodykit: true,
  underglow: true,
  suspension: true,
  motionblur: true,
};

const G = {
  phase: 'ready', // 'ready' | 'playing' | 'paused' | 'victory' | 'gameover'
  roadDist: 0,
  maxRoadDist: 0,
  lateral: 1.75,
  lateralVel: 0,
  carPos: new THREE.Vector3(1.75, 0, 0),
  carYaw: 0,
  roadPitch: 0,
  speedKmh: 0,
  maxSpeedKmh: 0,
  steerSmooth: 0,
  reverseHoldTimer: 0,
  reversing: false,
  braking: false,
  autoGas: false,
  cameraMode: 'chase', // 'chase' | 'hood'
  cameraSnapped: false,
  nitro: 75,
  nitroWasActive: false,
  hull: 100,
  score: 0,
  combo: 0,
  maxCombo: 0,
  comboTimer: 0,
  nearMissCount: 0,
  invulnTimer: 0,
  impactShake: 0,
  rank: 4,
  elapsedTime: 0,
  calloutTimer: 0,
  wheelLocalYs: [0.36, 0.36, 0.36, 0.36],
  wheelGroundRelYs: [0, 0, 0, 0],
};

let contextLost = false;
let currentFps = 60;
let fpsGovernor = null;
let manualTouchOverride = null;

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

// =========================================================================
// Road Ground Sampler for 4-Wheel Suspension (Elevation + Expansion Joints)
// =========================================================================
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

function sampleHighwaySurfaceY(wx, wz, hintDist) {
  const hint = Number.isFinite(hintDist) ? hintDist : G.roadDist;
  splineRoad.nearestSample(wx, wz, hint, groundRoadScratch);
  const jointPeriod = activeCircuit.bridgeVisible ? 12.0 : 18.0;
  const phase = ((groundRoadScratch.dist % jointPeriod) + jointPeriod) % jointPeriod;
  const jointPulse = phase < 0.45 ? Math.sin((phase / 0.45) * Math.PI) * (activeCircuit.bridgeVisible ? 0.036 : 0.022) : 0;
  const micro = Math.sin(groundRoadScratch.dist * 0.42 + groundRoadScratch.lateral * 0.3) * 0.008;
  return groundRoadScratch.y + jointPulse + micro;
}

function sampleHighwaySurfaceAtCar(wx, wz) {
  return sampleHighwaySurfaceY(wx, wz, G.roadDist);
}

// =========================================================================
// FX Layer Synchronization & Theme Application
// =========================================================================
function showCallout(text, warn = false, duration = 1.35) {
  if (!calloutEl) return;
  calloutEl.textContent = text;
  calloutEl.classList.toggle('is-warn', Boolean(warn));
  calloutEl.hidden = false;
  G.calloutTimer = duration;
}

function syncAllSlotProps() {
  chunkStreamer.forEachSlot((slot) => {
    uploadHighwaySlotProps(slot);
  });
}

function applyAllFx() {
  qualityProfile = getQualityProfile();
  const night = Boolean(fxState.hdri);
  const normalOn = Boolean(fxState.normal);
  const planarOn = Boolean(fxState.planar);
  const underglowOn = Boolean(fxState.underglow);
  const bodykitOn = Boolean(fxState.bodykit);
  const motionOn = Boolean(fxState.motionblur);

  if (night) {
    skyDome.skyMesh.visible = !activeCircuit.tunnelVisible;
    scene.background = new THREE.Color(activeCircuit.fogColor);
    scene.environment = skyDome.envMap;
    nightFog.color.setHex(activeCircuit.fogColor);
    nightFog.density = activeCircuit.fogDensity;
    scene.fog = nightFog;
    hemiLight.color.setHex(0x7cc4ff);
    hemiLight.groundColor.setHex(0x0b1120);
    hemiLight.intensity = 0.82;
    dirLight.color.setHex(0xcfe8ff);
    dirLight.intensity = 1.12;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
  } else {
    skyDome.skyMesh.visible = false;
    scene.background = daySkyColor;
    scene.environment = null;
    scene.fog = dayFog;
    hemiLight.color.setHex(0xffffff);
    hemiLight.groundColor.setHex(0x94a3b8);
    hemiLight.intensity = 1.15;
    dirLight.color.setHex(0xfffbeb);
    dirLight.intensity = 1.45;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.0;
  }

  cloudLayer.setVisible(night && !activeCircuit.tunnelVisible);

  const activeRoadMat = normalOn ? wetRoadMat : flatRoadMat;
  chunkStreamer.forEachSlot((slot) => {
    slot.roadMesh.material = activeRoadMat;
  });

  const showWetOverlay = planarOn && night;
  for (let i = 0; i < wetOverlayMeshes.length; i += 1) {
    wetOverlayMeshes[i].visible = showWetOverlay;
  }
  worldProps.puddleInst.visible = planarOn;
  planarReflector.setEnabled(planarOn && night);

  const activeFog = night ? nightFog : dayFog;
  wetOverlayMat.syncFog(activeFog);
  wetOverlayMat.uniforms.uReflectOn.value = planarOn ? 1.0 : 0.0;
  wetOverlayMat.uniforms.uBloomOn.value = underglowOn ? 1.0 : 0.0;
  wetOverlayMat.uniforms.uRainOn.value = night && activeCircuit.rainRatio > 0.2 ? 1.0 : 0.0;

  puddleWaterMat.syncFog(activeFog);
  puddleWaterMat.uniforms.uReflectOn.value = planarOn ? 1.0 : 0.0;
  puddleWaterMat.uniforms.uBloomOn.value = underglowOn ? 1.0 : 0.0;
  puddleWaterMat.uniforms.uRainOn.value = night && activeCircuit.rainRatio > 0.2 ? 1.0 : 0.0;

  bayWaterMesh.visible = Boolean(activeCircuit.bridgeVisible);
  bayWaterMat.syncFog(activeFog);
  bayWaterMat.uniforms.uReflectOn.value = planarOn ? 1.0 : 0.0;
  bayWaterMat.uniforms.uBloomOn.value = underglowOn ? 1.0 : 0.0;
  bayWaterMat.uniforms.uRainOn.value = night ? 1.0 : 0.0;

  bloomPass.setEnabled(underglowOn && night);

  // Circuit-specific scenery visibility
  const showFlanks = !activeCircuit.bridgeVisible && !activeCircuit.tunnelVisible;
  for (let i = 0; i < flankMeshes.length; i += 1) {
    flankMeshes[i].visible = showFlanks;
  }
  flankTerrainMat.color.setHex(night ? 0x070d1c : 0x5c725a);
  curbMat.color.setHex(night ? 0x1e293b : 0x64748b);

  worldProps.headMat.color.setHex(night ? activeCircuit.lampColor : 0x64748b);
  worldProps.lampConesMat.uniforms.uColor.value.setHex(activeCircuit.lampColor);
  worldProps.lampCones.visible =
    night && motionOn && !activeCircuit.tunnelVisible && qualityProfile.volumetricCones !== false;
  worldProps.streakProto.material.color.setHex(activeCircuit.lampColor);
  worldProps.lampPools.visible = underglowOn && night;

  worldProps.poles.visible = !activeCircuit.tunnelVisible;
  worldProps.lampHeads.visible = !activeCircuit.tunnelVisible;
  worldProps.archFrames.visible = !activeCircuit.tunnelVisible;
  worldProps.archNeons.visible = !activeCircuit.tunnelVisible;

  worldProps.towers.visible = Boolean(activeCircuit.skylineVisible);
  worldProps.towerStrips.visible = Boolean(activeCircuit.skylineVisible) && night;
  worldProps.towerMat.color.setHex(night ? 0x0b1326 : 0x7b8ea4);

  const showTrees = showFlanks;
  worldProps.treeTrunks.visible = showTrees;
  worldProps.treeFoliage.visible = showTrees && bodykitOn;
  worldProps.treeBlocky.visible = showTrees && !bodykitOn;
  worldProps.treeWind.uniforms.uWindStrength.value = night ? 0.3 : 0.14;

  worldProps.bridgeTowers.visible = Boolean(activeCircuit.bridgeVisible);
  worldProps.bridgeMat.color.setHex(night ? 0x312e81 : 0x64748b);

  worldProps.tunnelShells.visible = Boolean(activeCircuit.tunnelVisible);
  worldProps.tunnelStrips.visible = Boolean(activeCircuit.tunnelVisible) && night;
  worldProps.tunnelStripMat.color.setHex(activeCircuit.archColor);
  worldProps.finishPylonMat.color.setHex(activeCircuit.archColor);

  playerCar.applyFx(fxState, qualityProfile);
  for (let i = 0; i < rivalCars.length; i += 1) {
    rivalCars[i].visual.applyFx(fxState);
  }
  npcBatch.applyFx(fxState);

  const rainScale =
    night && !activeCircuit.tunnelVisible
      ? activeCircuit.rainRatio * (qualityProfile.rainMultiplier ?? 0.78)
      : 0;
  rain.setRatio(rainScale);

  syncAllSlotProps();
  updatePreviewCompareButton();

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

function updatePreviewCompareButton() {
  if (!btnPreviewBefore) return;
  const allOn = Object.values(fxState).every(Boolean);
  btnPreviewBefore.textContent = allOn ? 'VIEW BLOCKY (BEFORE)' : 'VIEW NEON APEX (AFTER)';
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
  if (!Object.prototype.hasOwnProperty.call(fxState, layerId)) return false;
  fxState[layerId] = forceVal === undefined ? !fxState[layerId] : Boolean(forceVal);
  syncFxHudDom();
  applyAllFx();
  return fxState[layerId];
}

// =========================================================================
// Garage Controls, Auto-Gas, Camera Mode & Save Vault
// =========================================================================
function applyNeonCssAccent(neonId) {
  const cfg = NEON_COLORS[neonId] || NEON_COLORS.cyan;
  document.documentElement.style.setProperty('--accent-active', cfg.css);
}

function syncGaragePills() {
  if (kitPillsEl) {
    kitPillsEl
      .querySelectorAll('[data-kit]')
      .forEach((b) => b.classList.toggle('is-active', b.dataset.kit === saveData.selectedKit));
  }
  if (neonPillsEl) {
    neonPillsEl
      .querySelectorAll('[data-neon]')
      .forEach((b) => b.classList.toggle('is-active', b.dataset.neon === saveData.selectedNeon));
  }
  if (platePillsEl) {
    platePillsEl
      .querySelectorAll('[data-plate]')
      .forEach((b) => b.classList.toggle('is-active', b.dataset.plate === saveData.selectedPlate));
  }
  if (circuitPillsEl) {
    circuitPillsEl
      .querySelectorAll('[data-circuit]')
      .forEach((b) =>
        b.classList.toggle('is-active', String(b.dataset.circuit) === String(activeCircuitKey))
      );
  }
  if (hudPlateTagEl) hudPlateTagEl.textContent = saveData.selectedPlate;
  applyNeonCssAccent(saveData.selectedNeon);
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
  playerCar.setHoodMode(G.cameraMode === 'hood' && G.phase !== 'ready');
  syncCameraUi();
  return G.cameraMode;
}

function setKit(kitId) {
  const valid = BODY_KITS[kitId] ? kitId : 'apex';
  saveData.selectedKit = valid;
  playerCar.setKit(valid);
  syncGaragePills();
  persistSave();
  return valid;
}

function setNeon(neonId) {
  const valid = NEON_COLORS[neonId] ? neonId : 'cyan';
  saveData.selectedNeon = valid;
  playerCar.setNeon(valid);
  syncGaragePills();
  persistSave();
  return valid;
}

function setPlate(plateText) {
  const valid = LICENSE_PLATES.includes(plateText) ? plateText : 'MEGH 07';
  saveData.selectedPlate = valid;
  playerCar.setPlate(valid);
  syncGaragePills();
  persistSave();
  return valid;
}

function positionFinishGantry() {
  if (Number.isFinite(activeCircuit.distanceM)) {
    const s = splineRoad.sampleAt(activeCircuit.distanceM);
    worldProps.finishGroup.position.set(s.x, s.y, s.z);
    worldProps.finishGroup.rotation.set(0, s.yaw, 0);
  } else {
    worldProps.finishGroup.visible = false;
  }
}

function setCircuit(circuitId) {
  const key =
    circuitId === 'endless' ? 'endless' : Math.max(1, Math.min(3, Number(circuitId) || 1));
  activeCircuitKey = key;
  activeCircuit = CIRCUITS[key] || CIRCUITS[1];
  saveData.selectedCircuit = key;

  splineRoad = createCircuitSpline(key);
  chunkStreamer.reset(G.roadDist);
  positionFinishGantry();

  if (hudCircuitEl) hudCircuitEl.textContent = activeCircuit.name.toUpperCase();
  if (pauseCircuitLabel) pauseCircuitLabel.textContent = activeCircuit.shortLabel;
  if (progressRowEl) progressRowEl.hidden = !Number.isFinite(activeCircuit.distanceM);

  const s = splineRoad.sampleAt(G.roadDist);
  G.carPos.set(s.x + s.rx * G.lateral, s.y, s.z + s.rz * G.lateral);
  G.carYaw = s.yaw;
  G.cameraSnapped = false;
  suspension.reset(G.carPos.x, G.carPos.z, G.carYaw, sampleHighwaySurfaceAtCar);

  syncGaragePills();
  applyAllFx();
  persistSave();
  return key;
}

function persistSave() {
  saveData.lastPlayed = Date.now();
  saveData = storage.save(saveData);
  syncReadyStats();
}

function syncReadyStats() {
  if (readyBestEl) readyBestEl.textContent = saveData.bestScore.toLocaleString();
  if (readySpeedEl) readySpeedEl.textContent = `${saveData.bestSpeedKmh} KM/H`;
  if (readyClearedEl) readyClearedEl.textContent = `${saveData.clearedCount} / 3`;
  if (readyPlaysEl) readyPlaysEl.textContent = String(saveData.plays);
}

function syncAudioUi() {
  const muted = audio.isMuted();
  if (btnMute) btnMute.setAttribute('aria-pressed', String(muted));
  if (iconSndOn) iconSndOn.hidden = muted;
  if (iconSndOff) iconSndOff.hidden = !muted;
}

// =========================================================================
// Traffic & Rival World-Space Spawning
// =========================================================================
const npcSampleScratch = {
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

function placeEntityOnSpline(entity, roadDist, lateral, extraYaw = 0) {
  splineRoad.sampleAt(roadDist, npcSampleScratch);
  entity.x = npcSampleScratch.x + npcSampleScratch.rx * lateral;
  entity.y = npcSampleScratch.y;
  entity.z = npcSampleScratch.z + npcSampleScratch.rz * lateral;
  entity.yaw = npcSampleScratch.yaw + extraYaw;
  entity.pitch = Math.atan(npcSampleScratch.slope);
}

function resetTraffic() {
  for (let i = 0; i < MAX_TRAFFIC; i += 1) {
    const car = trafficList[i];
    car.active = true;
    car.visible = true;
    car.lane = (i * 3 + Math.floor(Math.random() * 2)) % 4;
    car.lateral = LANE_X[car.lane];
    car.roadDist = 68 + i * 36 + Math.random() * 14;
    car.speedKmh =
      activeCircuit.trafficSpeedMin +
      Math.random() * (activeCircuit.trafficSpeedMax - activeCircuit.trafficSpeedMin);
    car.wheelSpin = 0;
    car.roll = 0;
    car.nearMissed = false;
    placeEntityOnSpline(car, car.roadDist, car.lateral, 0);
  }
}

function resetRivals(forReadyPreview = false) {
  for (let i = 0; i < rivalCars.length; i += 1) {
    const r = rivalCars[i];
    r.lane = i === 0 ? 0 : i === 1 ? 2 : 3;
    r.lateral = LANE_X[r.lane];
    r.targetLateral = r.lateral;
    r.roadDist = 14 + i * 16;
    r.speedKmh = forReadyPreview ? 132 : 0;
    r.wheelSpin = 0;
    r.roll = 0;
    r.visible = true;
    r.nearMissed = false;
    r.laneCooldown = 1.2 + i * 0.6;
    placeEntityOnSpline(r, r.roadDist, r.lateral, 0);
    r.visual.root.position.set(r.x, r.y, r.z);
    r.visual.root.rotation.set(r.pitch, r.yaw, 0, 'YXZ');
    r.visual.root.visible = true;
  }
}

function respawnTrafficCar(car, farDist) {
  const occupied = new Set();
  for (let i = 0; i < MAX_TRAFFIC; i += 1) {
    const other = trafficList[i];
    if (other !== car && other.active && Math.abs(other.roadDist - farDist) < 28) {
      occupied.add(other.lane);
    }
  }
  const openLanes = [0, 1, 2, 3].filter((l) => !occupied.has(l));
  const pickPool = openLanes.length >= 2 ? openLanes : [0, 1, 2, 3];
  car.lane = pickPool[Math.floor(Math.random() * pickPool.length)];
  car.lateral = LANE_X[car.lane];
  car.roadDist = farDist + Math.random() * 24;
  car.speedKmh =
    activeCircuit.trafficSpeedMin +
    Math.random() * (activeCircuit.trafficSpeedMax - activeCircuit.trafficSpeedMin);
  car.nearMissed = false;
  car.roll = 0;
  placeEntityOnSpline(car, car.roadDist, car.lateral, 0);
}

// =========================================================================
// Race Lifecycle (Start / Pause / Resume / Reset / Finish)
// =========================================================================
function setModalPhase(nextPhase) {
  G.phase = nextPhase;
  const modalOpen = nextPhase !== 'playing';
  document.body.classList.toggle('modal-open', modalOpen);

  if (overlayReady) overlayReady.hidden = nextPhase !== 'ready';
  if (overlayPause) overlayPause.hidden = nextPhase !== 'paused';
  if (overlayEnd) overlayEnd.hidden = nextPhase !== 'victory' && nextPhase !== 'gameover';
  if (btnPause) btnPause.hidden = nextPhase !== 'playing';
  if (btnRestart) btnRestart.hidden = nextPhase === 'ready';

  playerCar.setHoodMode(G.cameraMode === 'hood' && nextPhase !== 'ready');
}

function resetRaceVariables(forReadyPreview = false) {
  G.roadDist = 0;
  G.maxRoadDist = 0;
  G.lateral = 1.75;
  G.lateralVel = 0;
  G.speedKmh = forReadyPreview ? 132 : 0;
  G.maxSpeedKmh = forReadyPreview ? 132 : 0;
  G.steerSmooth = 0;
  G.reverseHoldTimer = 0;
  G.reversing = false;
  G.braking = false;
  G.nitro = 75;
  G.nitroWasActive = false;
  G.hull = 100;
  G.score = 0;
  G.combo = 0;
  G.maxCombo = 0;
  G.comboTimer = 0;
  G.nearMissCount = 0;
  G.invulnTimer = 0;
  G.impactShake = 0;
  G.rank = 4;
  G.calloutTimer = 0;
  G.cameraSnapped = false;

  if (calloutEl) calloutEl.hidden = true;
  if (hudComboEl) hudComboEl.hidden = true;

  const s = splineRoad.sampleAt(0);
  G.carPos.set(s.x + s.rx * G.lateral, s.y, s.z + s.rz * G.lateral);
  G.carYaw = s.yaw;
  G.roadPitch = Math.atan(s.slope);

  chunkStreamer.reset(0);
  positionFinishGantry();
  suspension.reset(G.carPos.x, G.carPos.z, G.carYaw, sampleHighwaySurfaceAtCar);

  playerCar.root.position.copy(G.carPos);
  playerCar.root.rotation.set(G.roadPitch, G.carYaw, 0, 'YXZ');
  playerCar.root.visible = true;

  resetTraffic();
  resetRivals(forReadyPreview);
  syncVehicleAndCamera(0.016, false, false, false, 0);
  updateHudReadout();
}

function startGame(opts) {
  audio.unlock();
  audio.playUiClick();

  if (opts !== undefined && opts !== null) {
    if (typeof opts === 'number' || typeof opts === 'string') {
      setCircuit(opts);
    } else if (typeof opts === 'object') {
      if (opts.circuit !== undefined) setCircuit(opts.circuit);
      if (opts.kit !== undefined) setKit(opts.kit);
      if (opts.neon !== undefined) setNeon(opts.neon);
      if (opts.plate !== undefined) setPlate(opts.plate);
      if (opts.autoGas !== undefined) setAutoGas(opts.autoGas);
      if (opts.cameraMode !== undefined) setCameraMode(opts.cameraMode);
    }
  }

  resetRaceVariables(false);
  setModalPhase('playing');
  saveData.plays += 1;
  persistSave();
  audio.setPaused(false);

  const hint = G.autoGas ? 'AUTO-GAS ENGAGED!' : 'HOLD W / GAS TO LAUNCH!';
  showCallout(`${activeCircuit.name.toUpperCase()} — ${hint}`, false, 1.8);
  return getState();
}

function pauseGame() {
  if (G.phase !== 'playing') return;
  setModalPhase('paused');
  audio.setPaused(true);
}

function resumeGame() {
  if (G.phase !== 'paused') return;
  audio.unlock();
  audio.playUiClick();
  setModalPhase('playing');
  audio.setPaused(false);
}

function resetToTitle(opts) {
  audio.playUiClick();
  clearInputs();
  if (opts && typeof opts === 'object' && opts.circuit !== undefined) {
    setCircuit(opts.circuit);
  }
  setModalPhase('ready');
  if (calloutEl) calloutEl.hidden = true;
  audio.setPaused(true);
  resetRaceVariables(true);
  return getState();
}

function finishRace(victory, causeText) {
  setModalPhase(victory ? 'victory' : 'gameover');
  audio.playFinish(victory);
  audio.setPaused(true);

  if (victory) {
    const podiumBonus = G.rank === 1 ? 5000 : G.rank === 2 ? 2500 : G.rank === 3 ? 1200 : 500;
    G.score += podiumBonus;
    if (typeof activeCircuitKey === 'number') {
      const set = new Set(saveData.circuitsCleared);
      set.add(activeCircuitKey);
      saveData.circuitsCleared = Array.from(set).sort((a, b) => a - b);
      saveData.clearedCount = Math.max(saveData.clearedCount, saveData.circuitsCleared.length);
      saveData.stage = Math.max(saveData.stage, Math.min(3, activeCircuitKey + 1));
      if (saveData.clearedCount >= 3) saveData.cleared = true;
    }
  }

  saveData.bestScore = Math.max(saveData.bestScore, Math.floor(G.score));
  saveData.bestSpeedKmh = Math.max(saveData.bestSpeedKmh, Math.round(G.maxSpeedKmh));
  saveData.bestDistanceM = Math.max(saveData.bestDistanceM, Math.floor(G.maxRoadDist));
  saveData.bestCombo = Math.max(saveData.bestCombo, G.maxCombo);
  saveData.totalNearMisses += G.nearMissCount;
  persistSave();

  const ordinal = G.rank === 1 ? '1ST' : G.rank === 2 ? '2ND' : G.rank === 3 ? '3RD' : '4TH';
  if (endKickerEl) endKickerEl.textContent = victory ? 'CHECKERED FLAG' : 'RUN TERMINATED';
  if (endTitleEl) endTitleEl.textContent = victory ? `${ordinal} PLACE FINISH!` : 'CHASSIS WRECKED';
  if (endCauseEl) endCauseEl.textContent = causeText;
  if (endScoreEl) endScoreEl.textContent = Math.floor(G.score).toLocaleString();
  if (endBestEl) endBestEl.textContent = saveData.bestScore.toLocaleString();
  if (endSpeedEl) endSpeedEl.textContent = `${Math.round(G.maxSpeedKmh)} KM/H`;
  if (endNearMissEl) endNearMissEl.textContent = String(G.nearMissCount);

  const hasNext = victory && typeof activeCircuitKey === 'number' && activeCircuitKey < 3;
  if (btnEndNext) {
    btnEndNext.hidden = !hasNext;
    if (hasNext) {
      btnEndNext.textContent = `NEXT: ${CIRCUITS[activeCircuitKey + 1].name.toUpperCase()}`;
    }
  }
}

// =========================================================================
// Collisions, Near Misses & HUD Sync
// =========================================================================
function triggerNearMiss(targetX, targetY, targetZ) {
  G.combo += 1;
  G.maxCombo = Math.max(G.maxCombo, G.combo);
  G.comboTimer = 4.2;
  G.nearMissCount += 1;
  const bonus = Math.round(250 * G.combo * (G.nitroWasActive ? 1.45 : 1));
  G.score += bonus;
  G.nitro = Math.min(100, G.nitro + 16);

  if (hudComboEl) {
    hudComboEl.textContent = `×${G.combo} NEAR MISS`;
    hudComboEl.hidden = false;
  }
  showCallout(`NEAR MISS ×${G.combo}  +${bonus}  ·  +NITRO`, false, 1.15);
  audio.playNearMiss(G.combo);
  spawnSparks((G.carPos.x + targetX) * 0.5, targetY + 0.55, (G.carPos.z + targetZ) * 0.5, 10);
  if (window.GamesParkHaptics) window.GamesParkHaptics.vibrate(14);
}

function handleCollision(otherLat, otherX, otherY, otherZ, otherSpeedKmh) {
  if (G.invulnTimer > 0) return;
  const deltaSpeed = Math.max(25, Math.abs(G.speedKmh - otherSpeedKmh));
  const lateralSide = Math.abs(G.lateral - otherLat) > 1.2;
  const damage = lateralSide ? 16 : Math.min(34, Math.round(18 + deltaSpeed * 0.1));

  G.hull = Math.max(0, G.hull - damage);
  G.speedKmh = G.speedKmh >= 0 ? Math.max(36, G.speedKmh * 0.62) : 0;
  G.combo = 0;
  G.comboTimer = 0;
  if (hudComboEl) hudComboEl.hidden = true;
  G.invulnTimer = 1.15;
  G.impactShake = 0.44;

  const pushDir = G.lateral >= otherLat ? 1 : -1;
  G.lateralVel = pushDir * 8.5;
  G.lateral = clamp(G.lateral + pushDir * 0.55, -ROAD_HALF_CLAMP, ROAD_HALF_CLAMP);
  suspension.applyImpulse(1.5, -0.9, pushDir * 1.1);

  spawnSparks((G.carPos.x + otherX) * 0.5, otherY + 0.65, (G.carPos.z + otherZ) * 0.5, 28);
  audio.playCollision(damage / 26);
  showCallout(`IMPACT -${damage}% HULL`, true, 1.1);
  if (window.GamesParkHaptics) window.GamesParkHaptics.vibrate(35);

  if (G.hull <= 0) {
    finishRace(
      false,
      `Wrecked at ${(G.maxRoadDist / 1000).toFixed(2)} km — thread cleaner gaps at apex velocity.`
    );
  }
}

function updateHudReadout() {
  const rev = G.speedKmh < -0.5;
  const absSpeed = Math.round(Math.min(292, Math.abs(G.speedKmh)));
  if (hudSpeedNumEl) hudSpeedNumEl.textContent = String(absSpeed);
  if (hudSpeedUnitEl) {
    hudSpeedUnitEl.textContent = rev ? 'REV' : 'KM/H';
    hudSpeedUnitEl.classList.toggle('is-reverse', rev);
  }

  let gearLabel = 'N';
  if (rev) gearLabel = 'R';
  else if (absSpeed >= 245) gearLabel = 'G6';
  else if (absSpeed >= 198) gearLabel = 'G5';
  else if (absSpeed >= 152) gearLabel = 'G4';
  else if (absSpeed >= 106) gearLabel = 'G3';
  else if (absSpeed >= 58) gearLabel = 'G2';
  else if (absSpeed >= 1) gearLabel = 'G1';
  if (hudGearEl) hudGearEl.textContent = gearLabel;

  const speedArc = Math.min(72, (absSpeed / 292) * 72);
  if (speedoArcFillEl) {
    speedoArcFillEl.setAttribute('stroke-dasharray', `${speedArc.toFixed(1)} 100`);
  }
  if (speedoDialEl) {
    speedoDialEl.classList.toggle('is-nitro', G.nitroWasActive);
    speedoDialEl.classList.toggle('is-reverse', rev);
  }

  const nPct = Math.round(G.nitro);
  if (hudNitroFillEl) hudNitroFillEl.style.width = `${nPct}%`;
  if (hudNitroPctEl) hudNitroPctEl.textContent = `${nPct}%`;

  const hPct = Math.round(G.hull);
  if (hudHullFillEl) {
    hudHullFillEl.style.width = `${hPct}%`;
    hudHullFillEl.classList.toggle('is-low', hPct <= 35);
  }
  if (hudHullPctEl) hudHullPctEl.textContent = `${hPct}%`;

  if (hudScoreEl) hudScoreEl.textContent = String(Math.floor(G.score)).padStart(6, '0');
  const ordinal = G.rank === 1 ? '1ST' : G.rank === 2 ? '2ND' : G.rank === 3 ? '3RD' : '4TH';
  if (hudRankEl) hudRankEl.textContent = `${ordinal} / 4`;

  if (Number.isFinite(activeCircuit.distanceM)) {
    const pct = Math.min(100, Math.round((Math.max(0, G.roadDist) / activeCircuit.distanceM) * 100));
    if (hudDistEl) {
      hudDistEl.textContent = `${(Math.max(0, G.roadDist) / 1000).toFixed(2)} / ${(activeCircuit.distanceM / 1000).toFixed(2)} KM`;
    }
    if (hudProgressFillEl) hudProgressFillEl.style.width = `${pct}%`;
    if (hudProgressPctEl) hudProgressPctEl.textContent = `${pct}%`;
  } else if (hudDistEl) {
    hudDistEl.textContent = `${(Math.max(0, G.roadDist) / 1000).toFixed(2)} KM`;
  }
}

// =========================================================================
// Proportional D-Pad v2 & World-Space Vehicle / Camera Sync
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

const carFwdVec = new THREE.Vector3(0, 0, -1);
const camTargetPos = new THREE.Vector3();
const camLookTarget = new THREE.Vector3();
const hoodEyeWorld = new THREE.Vector3();
const hoodLookWorld = new THREE.Vector3();
const hoodUpWorld = new THREE.Vector3();
const worldUpVec = new THREE.Vector3(0, 1, 0);
const aheadCamScratch = {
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

function syncVehicleAndCamera(dt, braking, reversing, nitroActive, accelNorm) {
  const speedMps = G.speedKmh / 3.6;

  suspension.update(dt, {
    wx: G.carPos.x,
    wz: G.carPos.z,
    yaw: G.carYaw,
    steer: G.steerSmooth * (0.65 + (Math.abs(G.speedKmh) / 292) * 0.55),
    accel: accelNorm,
    brake: braking ? 1.25 : 0,
    speed: Math.abs(speedMps),
    sampleGroundY: sampleHighwaySurfaceAtCar,
    enabled: fxState.suspension,
  });

  const avgGroundY =
    (suspension.groundY[0] +
      suspension.groundY[1] +
      suspension.groundY[2] +
      suspension.groundY[3]) *
    0.25;
  G.carPos.y = avgGroundY;

  // Wheel-arch suspension clamping [0.24..0.56] — zero detached wheels
  for (let i = 0; i < 4; i += 1) {
    G.wheelLocalYs[i] = clamp(suspension.wheelY[i] - avgGroundY, 0.24, 0.56);
    G.wheelGroundRelYs[i] = clamp(suspension.groundY[i] - avgGroundY, -0.14, 0.14);
  }

  playerCar.root.position.set(G.carPos.x, avgGroundY, G.carPos.z);
  playerCar.root.rotation.set(G.roadPitch, G.carYaw, 0, 'YXZ');

  playerCar.updateVisuals(dt, {
    speedMps,
    speedKmh: G.speedKmh,
    steer: G.steerSmooth,
    brake: braking ? 1 : 0,
    reversing,
    nitro: nitroActive,
    suspension,
    wheelLocalYs: G.wheelLocalYs,
    wheelGroundRelYs: G.wheelGroundRelYs,
    fx: fxState,
    time: G.elapsedTime,
  });

  const fwdX = -Math.sin(G.carYaw);
  const fwdZ = -Math.cos(G.carYaw);
  const rightX = Math.cos(G.carYaw);
  const rightZ = -Math.sin(G.carYaw);
  carFwdVec.set(fwdX, 0, fwdZ);

  wetOverlayMat.uniforms.uTime.value = G.elapsedTime;
  wetOverlayMat.uniforms.uCarPos.value.copy(G.carPos);
  wetOverlayMat.uniforms.uCarFwd.value.copy(carFwdVec);
  wetOverlayMat.uniforms.uBrakeBoost.value = braking ? 1.0 : 0.0;

  puddleWaterMat.uniforms.uTime.value = G.elapsedTime;
  puddleWaterMat.uniforms.uCarPos.value.copy(G.carPos);
  puddleWaterMat.uniforms.uCarFwd.value.copy(carFwdVec);
  puddleWaterMat.uniforms.uBrakeBoost.value = braking ? 1.0 : 0.0;

  bayWaterMat.uniforms.uTime.value = G.elapsedTime;
  bayWaterMat.uniforms.uCarPos.value.copy(G.carPos);
  bayWaterMat.uniforms.uCarFwd.value.copy(carFwdVec);
  bayWaterMesh.position.set(G.carPos.x, -4.6, G.carPos.z);

  // Camera update (Ready Orbit Showcase, World-Space Chase Cam, or Hood Cam)
  if (G.phase === 'ready') {
    const orbitAngle = Math.sin(G.elapsedTime * 0.42) * 0.42;
    const camDist = 7.45 + Math.cos(G.elapsedTime * 0.42) * 0.7;
    const orbitRight = Math.sin(orbitAngle) * 3.4;
    camTargetPos.set(
      G.carPos.x - fwdX * camDist + rightX * orbitRight,
      G.carPos.y + 2.68,
      G.carPos.z - fwdZ * camDist + rightZ * orbitRight
    );
    if (!G.cameraSnapped) {
      camera.position.copy(camTargetPos);
      G.cameraSnapped = true;
    } else {
      camera.position.lerp(camTargetPos, 1 - Math.exp(-6.0 * dt));
    }
    camLookTarget.set(
      G.carPos.x + fwdX * 6.5,
      G.carPos.y + 0.96,
      G.carPos.z + fwdZ * 6.5
    );
    camera.up.copy(worldUpVec);
    camera.lookAt(camLookTarget);
    if (Math.abs(camera.fov - 58) > 0.1) {
      camera.fov += (58 - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
    }
  } else {
    const absKmh = Math.abs(G.speedKmh);
    const speedRatio = clamp((absKmh - 65) / 227, 0, 1);
    const baseFov = G.cameraMode === 'hood' ? 62 : 60;
    const targetFov = fxState.motionblur
      ? baseFov + speedRatio * 12 + (nitroActive ? 2.5 : 0)
      : baseFov;
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6.5);
      camera.updateProjectionMatrix();
    }

    G.impactShake = Math.max(0, G.impactShake - dt * 1.8);
    const speedJitter = fxState.motionblur && absKmh > 215 ? (absKmh - 215) * 0.0005 : 0;
    const shakeX = (Math.random() - 0.5) * (G.impactShake * 0.42 + speedJitter);
    const shakeY = (Math.random() - 0.5) * (G.impactShake * 0.3 + speedJitter);

    if (G.cameraMode === 'hood') {
      playerCar.root.updateMatrixWorld(true);
      hoodEyeWorld.set(shakeX * 0.1, 1.06 + shakeY * 0.1, -1.04);
      playerCar.chassisGroup.localToWorld(hoodEyeWorld);

      if (hoodEyeWorld.y < avgGroundY + 0.78) {
        hoodEyeWorld.y = avgGroundY + 0.78;
      }

      hoodLookWorld.set(0, 0.76, -28.0);
      playerCar.chassisGroup.localToWorld(hoodLookWorld);

      hoodUpWorld.set(0, 1, 0).transformDirection(playerCar.chassisGroup.matrixWorld);
      hoodUpWorld.lerp(worldUpVec, 0.65).normalize();

      camera.position.copy(hoodEyeWorld);
      camera.up.copy(hoodUpWorld);
      camera.lookAt(hoodLookWorld);
    } else {
      splineRoad.sampleAt(G.roadDist + 24, aheadCamScratch);
      const camDist = 7.45 + (nitroActive ? 0.62 : 0) - (braking ? 0.32 : 0);
      const camHeight = 2.96 + (nitroActive ? -0.16 : 0);
      const lateralShift = G.steerSmooth * 0.56 + shakeX;

      camTargetPos.set(
        G.carPos.x - fwdX * camDist + rightX * lateralShift,
        G.carPos.y + camHeight + suspension.heave * 0.3 + shakeY,
        G.carPos.z - fwdZ * camDist + rightZ * lateralShift
      );

      if (!G.cameraSnapped) {
        camera.position.copy(camTargetPos);
        G.cameraSnapped = true;
      } else {
        camera.position.lerp(camTargetPos, 1 - Math.exp(-9.5 * dt));
      }

      const camRoadY = sampleHighwaySurfaceY(camera.position.x, camera.position.z, G.roadDist - 8);
      if (camera.position.y < camRoadY + 1.25) {
        camera.position.y = camRoadY + 1.25;
      }

      camLookTarget.set(
        aheadCamScratch.x + aheadCamScratch.rx * (G.lateral * 0.72),
        aheadCamScratch.y + 1.05 + suspension.pitch * 1.4,
        aheadCamScratch.z + aheadCamScratch.rz * (G.lateral * 0.72)
      );

      const bank = clamp(-G.steerSmooth * 0.036 * Math.min(1, absKmh / 160), -0.045, 0.045);
      camera.up
        .set(Math.sin(bank) * rightX, Math.cos(bank), Math.sin(bank) * rightZ)
        .normalize();
      camera.lookAt(camLookTarget);
    }
  }

  // Anchor sky dome, clouds, directional light (with synced target!) & 3D rain around moving world-space GT car
  skyDome.update(camera.position, G.elapsedTime);
  cloudLayer.update(dt, G.carPos);
  dirLight.position.set(G.carPos.x + 18, G.carPos.y + 42, G.carPos.z + 24);
  dirLight.target.position.copy(G.carPos);
  dirLight.target.updateMatrixWorld();
  rain.mesh.position.set(G.carPos.x, G.carPos.y - 2.0, G.carPos.z);
  rain.mesh.rotation.y = G.carYaw;
  rain.update(dt, 0, 0, Math.max(8, Math.abs(speedMps)));

  if (Number.isFinite(activeCircuit.distanceM)) {
    const rem = activeCircuit.distanceM - G.roadDist;
    worldProps.finishGroup.visible = rem > -20 && rem < 340;
  } else {
    worldProps.finishGroup.visible = false;
  }
}

// =========================================================================
// Main World-Space Gameplay Simulation Step
// =========================================================================
const playerRoadScratch = {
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

function stepGameplay(dt) {
  const kitCfg = BODY_KITS[saveData.selectedKit] || BODY_KITS.apex;

  const dpad = readDpadSnapshot();
  const dpadActive = Boolean(dpad && dpad.active);
  const kbSteer = (keyInput.right ? 1 : 0) - (keyInput.left ? 1 : 0);
  const touchSteer = (touchBtnInput.right ? 1 : 0) - (touchBtnInput.left ? 1 : 0);
  const steerRaw =
    dpadActive ? clamp(dpad.x, -1, 1) : kbSteer !== 0 ? kbSteer : touchSteer;
  G.steerSmooth += (steerRaw - G.steerSmooth) * Math.min(1, dt * 13);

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

  const canBoost = boostHeld && G.nitro > 2 && !brakeHeld;
  if (canBoost && !G.nitroWasActive) {
    audio.playNitroIgnite();
  }
  G.nitroWasActive = canBoost;

  const baseTopKmh = 218 + kitCfg.topSpeedBonus;
  const maxReverseKmh = -24;

  let braking = false;
  let reversing = false;
  let accelNorm = 0;

  if (brakeHeld) {
    if (G.speedKmh > 0.6) {
      braking = true;
      G.speedKmh = Math.max(0, G.speedKmh - 195 * (0.45 + 0.55 * brakeAuthority) * dt);
      G.reverseHoldTimer = 0;
    } else {
      G.reverseHoldTimer += dt;
      if (G.reverseHoldTimer >= 0.14 || G.speedKmh < -0.2) {
        reversing = true;
        braking = false;
        const targetReverseKmh = maxReverseKmh * (0.4 + 0.6 * brakeAuthority);
        G.speedKmh = Math.max(targetReverseKmh, G.speedKmh - 36 * (0.45 + 0.55 * brakeAuthority) * dt);
      } else {
        braking = true;
        G.speedKmh = 0;
      }
    }
    G.nitro = Math.min(100, G.nitro + 4.2 * dt);
  } else if (canBoost) {
    G.reverseHoldTimer = 0;
    if (G.speedKmh < 0) {
      G.speedKmh = Math.min(0, G.speedKmh + 180 * dt);
    } else {
      const surge = Math.max(38, (292 - G.speedKmh) * 1.9 + 24);
      G.speedKmh = Math.min(292, G.speedKmh + surge * dt);
    }
    G.nitro = Math.max(0, G.nitro - 22 * dt);
    accelNorm = 1.25;
  } else if (throttleHeld) {
    G.reverseHoldTimer = 0;
    const targetTopKmh = baseTopKmh * (0.42 + 0.58 * throttleAuthority);
    if (G.speedKmh < -0.1) {
      G.speedKmh = Math.min(0, G.speedKmh + 145 * dt);
    } else if (G.speedKmh < targetTopKmh) {
      const ratio = clamp(G.speedKmh / Math.max(1, targetTopKmh), 0, 1);
      const accelRate = (62 + (1 - ratio) * 58) * (0.45 + 0.55 * throttleAuthority);
      G.speedKmh = Math.min(targetTopKmh, G.speedKmh + accelRate * dt);
    } else {
      G.speedKmh += (targetTopKmh - G.speedKmh) * Math.min(1, dt * 1.55);
    }
    G.nitro = Math.min(100, G.nitro + 4.8 * dt);
    accelNorm = 0.85 * (0.45 + 0.55 * throttleAuthority);
  } else {
    G.reverseHoldTimer = 0;
    const drag = 18 + Math.abs(G.speedKmh) * 0.24;
    if (Math.abs(G.speedKmh) <= drag * dt + 0.15) {
      G.speedKmh = 0;
    } else {
      G.speedKmh -= Math.sign(G.speedKmh) * drag * dt;
    }
    G.nitro = Math.min(100, G.nitro + 4.8 * dt);
  }

  G.braking = braking;
  G.reversing = reversing || G.speedKmh < -0.5;
  G.maxSpeedKmh = Math.max(G.maxSpeedKmh, Math.max(0, G.speedKmh));

  const speedMps = G.speedKmh / 3.6;
  const prevDist = G.roadDist;
  const minAllowedDist = Math.max(-28, G.maxRoadDist - 36);
  G.roadDist = Math.max(minAllowedDist, G.roadDist + speedMps * dt);
  if (G.roadDist === minAllowedDist && G.speedKmh < 0) {
    G.speedKmh = 0;
  }

  if (G.roadDist > G.maxRoadDist) {
    const forwardGain = G.roadDist - G.maxRoadDist;
    G.maxRoadDist = G.roadDist;
    const endlessScale = activeCircuitKey === 'endless' ? 1 + Math.min(0.45, G.maxRoadDist / 12000) : 1;
    G.score += forwardGain * (1.15 + G.combo * 0.14) * (canBoost ? 1.45 : 1) * endlessScale;
  }

  splineRoad.sampleAt(G.roadDist, playerRoadScratch);
  const absKmh = Math.abs(G.speedKmh);
  const dirSign = G.speedKmh >= -0.05 ? 1 : -1;
  const steerAuthority = clamp(absKmh / 14, 0, 1);
  const steerSpeed = (12.8 + (absKmh / 292) * 4.4) * steerAuthority;

  // Subtle high-speed centrifugal pull in sweeping bends
  const curvePush = -playerRoadScratch.curvature * speedMps * Math.abs(speedMps) * 0.045;
  const targetLatVel = G.steerSmooth * steerSpeed * dirSign + curvePush;
  G.lateralVel += (targetLatVel - G.lateralVel) * Math.min(1, dt * 11);
  G.lateral += G.lateralVel * dt;

  if (G.lateral < -ROAD_HALF_CLAMP) {
    G.lateral = -ROAD_HALF_CLAMP;
    if (G.lateralVel < -2.2) {
      spawnSparks(
        playerRoadScratch.x - playerRoadScratch.rx * (ROAD_HALF_CLAMP + 0.9),
        playerRoadScratch.y + 0.45,
        playerRoadScratch.z - playerRoadScratch.rz * (ROAD_HALF_CLAMP + 0.9),
        5
      );
    }
    G.lateralVel = Math.max(0, G.lateralVel * -0.2);
  } else if (G.lateral > ROAD_HALF_CLAMP) {
    G.lateral = ROAD_HALF_CLAMP;
    if (G.lateralVel > 2.2) {
      spawnSparks(
        playerRoadScratch.x + playerRoadScratch.rx * (ROAD_HALF_CLAMP + 0.9),
        playerRoadScratch.y + 0.45,
        playerRoadScratch.z + playerRoadScratch.rz * (ROAD_HALF_CLAMP + 0.9),
        5
      );
    }
    G.lateralVel = Math.min(0, G.lateralVel * -0.2);
  }

  G.carPos.x = playerRoadScratch.x + playerRoadScratch.rx * G.lateral;
  G.carPos.y = playerRoadScratch.y;
  G.carPos.z = playerRoadScratch.z + playerRoadScratch.rz * G.lateral;
  const slipYaw = Math.atan2(G.lateralVel, Math.max(12, Math.abs(speedMps) + 6)) * dirSign;
  G.carYaw = playerRoadScratch.yaw - clamp(slipYaw, -0.22, 0.22);
  G.roadPitch = Math.atan(playerRoadScratch.slope);

  chunkStreamer.update(G.roadDist);

  if (G.invulnTimer > 0) {
    G.invulnTimer = Math.max(0, G.invulnTimer - dt);
    playerCar.root.visible = Math.floor(G.invulnTimer * 16) % 2 === 0 || G.invulnTimer === 0;
  } else {
    playerCar.root.visible = true;
  }

  if (G.comboTimer > 0) {
    G.comboTimer -= dt;
    if (G.comboTimer <= 0) {
      G.combo = 0;
      if (hudComboEl) hudComboEl.hidden = true;
    }
  }

  // Update world-space traffic vehicles along curving spline
  let farthestDist = G.roadDist + 210;
  for (let i = 0; i < MAX_TRAFFIC; i += 1) {
    if (trafficList[i].roadDist > farthestDist) farthestDist = trafficList[i].roadDist;
  }

  for (let i = 0; i < MAX_TRAFFIC; i += 1) {
    const car = trafficList[i];
    if (!car.active) continue;
    const prevRelDist = car.roadDist - prevDist;
    const carSpeedMps = car.speedKmh / 3.6;
    car.roadDist += carSpeedMps * dt;
    car.wheelSpin -= (carSpeedMps * dt) / 0.36;

    const relDist = car.roadDist - G.roadDist;
    car.visible = relDist > -26 && relDist < 260;
    if (car.visible) {
      placeEntityOnSpline(car, car.roadDist, car.lateral, 0);
    }

    const dLat = Math.abs(G.lateral - car.lateral);
    const dLong = Math.abs(relDist);
    if (dLong < 4.1 && dLat < 1.8) {
      handleCollision(car.lateral, car.x, car.y, car.z, car.speedKmh);
      car.roadDist += 5.0;
    } else if (
      !car.nearMissed &&
      prevRelDist > 0 &&
      relDist <= 0 &&
      dLat >= 1.8 &&
      dLat <= 3.55 &&
      G.speedKmh >= 132
    ) {
      car.nearMissed = true;
      triggerNearMiss(car.x, car.y, car.z);
    }

    if (relDist < -28 || relDist > 340) {
      farthestDist += 32 + Math.random() * 18;
      respawnTrafficCar(car, Math.max(G.roadDist + 195, farthestDist));
    }
  }

  // Update 3 world-space AI rival GT racers along curving spline
  const raceLaunched = G.maxRoadDist > 1.5 || G.speedKmh > 2;
  let aheadCount = 0;
  for (let i = 0; i < rivalCars.length; i += 1) {
    const r = rivalCars[i];
    const prevRelDist = r.roadDist - prevDist;
    const distDiff = r.roadDist - G.roadDist;
    const desiredSpeed = raceLaunched
      ? r.spec.baseSpeedKmh * activeCircuit.rivalPace +
        (distDiff < -45 ? 36 : distDiff > 105 ? -38 : 0) +
        Math.sin(G.elapsedTime * 0.9 + i * 2.1) * 12
      : 0;

    r.speedKmh += (desiredSpeed - r.speedKmh) * Math.min(1, dt * (raceLaunched ? 1.8 : 6.0));
    const rMps = r.speedKmh / 3.6;
    r.roadDist += rMps * dt;
    r.wheelSpin -= (rMps * dt) / 0.36;

    const relDist = r.roadDist - G.roadDist;
    if (r.roadDist > G.roadDist) aheadCount += 1;

    r.laneCooldown -= dt;
    if (r.laneCooldown <= 0) {
      let blocked = false;
      for (let t = 0; t < MAX_TRAFFIC; t += 1) {
        const tc = trafficList[t];
        if (tc.active && tc.lane === r.lane && tc.roadDist > r.roadDist && tc.roadDist - r.roadDist < 36) {
          blocked = true;
          break;
        }
      }
      if (blocked || Math.random() < 0.24) {
        const candidates = [0, 1, 2, 3].filter((l) => l !== r.lane);
        r.lane = candidates[Math.floor(Math.random() * candidates.length)];
        r.targetLateral = LANE_X[r.lane];
        r.laneCooldown = 1.4 + Math.random() * 1.4;
      } else {
        r.laneCooldown = 0.6;
      }
    }

    const prevLat = r.lateral;
    r.lateral += (r.targetLateral - r.lateral) * Math.min(1, dt * 5.2);
    const latVel = (r.lateral - prevLat) / Math.max(dt, 0.001);
    r.roll += (clamp(-latVel * 0.015, -0.11, 0.11) - r.roll) * Math.min(1, dt * 8);

    const visibleNow = relDist > -24 && relDist < 245;
    r.visible = visibleNow;
    r.visual.root.visible = visibleNow;
    if (visibleNow) {
      const laneYaw = clamp(-latVel * 0.02, -0.16, 0.16);
      placeEntityOnSpline(r, r.roadDist, r.lateral, laneYaw);
      r.visual.root.position.set(r.x, r.y, r.z);
      r.visual.root.rotation.set(r.pitch, r.yaw, 0, 'YXZ');
      r.visual.chassisGroup.rotation.z = fxState.suspension ? r.roll : 0;
      r.visual.updateTrail(r.speedKmh, fxState);

      const dLat = Math.abs(G.lateral - r.lateral);
      const dLong = Math.abs(relDist);
      if (dLong < 4.2 && dLat < 1.82) {
        handleCollision(r.lateral, r.x, r.y, r.z, r.speedKmh);
      } else if (
        !r.nearMissed &&
        prevRelDist > 0 &&
        relDist <= 0 &&
        dLat >= 1.82 &&
        dLat <= 3.6 &&
        G.speedKmh >= 135
      ) {
        r.nearMissed = true;
        triggerNearMiss(r.x, r.y, r.z);
      } else if (relDist > 26) {
        r.nearMissed = false;
      }
    }
  }
  G.rank = aheadCount + 1;

  syncVehicleAndCamera(dt, braking, G.reversing, canBoost, accelNorm);

  if (Number.isFinite(activeCircuit.distanceM) && G.roadDist >= activeCircuit.distanceM) {
    const ordinal = G.rank === 1 ? '1ST' : G.rank === 2 ? '2ND' : G.rank === 3 ? '3RD' : '4TH';
    finishRace(
      true,
      `Cleared ${activeCircuit.name} in ${ordinal} place at ${Math.round(G.maxSpeedKmh)} km/h peak speed!`
    );
  }

  audio.updateEngine({
    speedKmh: Math.abs(G.speedKmh),
    nitroActive: canBoost,
    brakeIntensity: braking ? 1 : 0,
    steerIntensity: Math.abs(G.steerSmooth),
    active: G.phase === 'playing',
  });
}

function stepReadyPreview(dt) {
  const previewKmh = 132;
  const speedMps = previewKmh / 3.6;
  G.speedKmh = previewKmh;
  G.roadDist += speedMps * dt;
  G.lateral = Math.sin(G.elapsedTime * 0.45) * 1.45;
  const steerDemo = Math.cos(G.elapsedTime * 0.45) * 0.32;
  G.steerSmooth += (steerDemo - G.steerSmooth) * Math.min(1, dt * 8);

  splineRoad.sampleAt(G.roadDist, playerRoadScratch);
  G.carPos.set(
    playerRoadScratch.x + playerRoadScratch.rx * G.lateral,
    playerRoadScratch.y,
    playerRoadScratch.z + playerRoadScratch.rz * G.lateral
  );
  G.carYaw = playerRoadScratch.yaw - steerDemo * 0.05;
  G.roadPitch = Math.atan(playerRoadScratch.slope);

  chunkStreamer.update(G.roadDist);

  for (let i = 0; i < MAX_TRAFFIC; i += 1) {
    const car = trafficList[i];
    car.roadDist += 28 * dt;
    car.wheelSpin -= (28 * dt) / 0.36;
    if (car.roadDist < G.roadDist - 22 || car.roadDist > G.roadDist + 240) {
      car.roadDist = G.roadDist + 165 + i * 24;
    }
    car.visible = true;
    placeEntityOnSpline(car, car.roadDist, car.lateral, 0);
  }

  for (let i = 0; i < rivalCars.length; i += 1) {
    const r = rivalCars[i];
    r.roadDist = G.roadDist + 26 + i * 24;
    r.lateral = LANE_X[i === 0 ? 0 : i === 1 ? 2 : 3];
    r.wheelSpin -= (speedMps * dt) / 0.36;
    r.visible = true;
    placeEntityOnSpline(r, r.roadDist, r.lateral, 0);
    r.visual.root.visible = true;
    r.visual.root.position.set(r.x, r.y, r.z);
    r.visual.root.rotation.set(r.pitch, r.yaw, 0, 'YXZ');
    r.visual.updateTrail(previewKmh, fxState);
  }

  syncVehicleAndCamera(dt, false, false, false, 0.25);
  audio.updateEngine({ active: false });
}

// =========================================================================
// Rendering, Resize & Quality Governor
// =========================================================================
function renderFrame() {
  const wantPlanar = Boolean(fxState.planar) && Boolean(fxState.hdri);
  const didPlanar = wantPlanar
    ? planarReflector.update(scene, camera, planarHideList, G.carPos.y + 0.02)
    : false;
  wetOverlayMat.uniforms.uRealPlanar.value = didPlanar ? 1.0 : 0.0;
  puddleWaterMat.uniforms.uRealPlanar.value = didPlanar ? 1.0 : 0.0;
  bayWaterMat.uniforms.uRealPlanar.value = didPlanar ? 1.0 : 0.0;
  bloomPass.render(scene, camera);
}

function resizeRenderer() {
  const stage =
    window.GamesParkLandscape && typeof window.GamesParkLandscape.getStageSize === 'function'
      ? window.GamesParkLandscape.getStageSize(worldEl)
      : {
          width: worldEl.clientWidth || window.innerWidth,
          height: worldEl.clientHeight || window.innerHeight,
        };

  const w = Math.max(1, Math.round(stage.width));
  const h = Math.max(1, Math.round(stage.height));
  qualityProfile = getQualityProfile();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityProfile.dprCap || 1.5));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  planarReflector.resize(w, h);
  bloomPass.resize(w, h);
  screenFx.resize(w, h);
}

function applyQualityProfile(profile) {
  qualityProfile = profile || getQualityProfile();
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

// =========================================================================
// Main Loop
// =========================================================================
let lastFrameMs = performance.now();
let rafId = 0;

function stepFrame(dt, rawDt = dt) {
  G.elapsedTime += dt;
  worldProps.treeWind.uniforms.uTime.value = G.elapsedTime;

  if (fpsGovernor && G.phase === 'playing') {
    currentFps = Math.round(fpsGovernor.sample(rawDt));
  } else if (rawDt > 0 && rawDt < 0.25) {
    currentFps = Math.round(currentFps * 0.9 + (1 / rawDt) * 0.1);
  }

  if (G.phase === 'playing') {
    stepGameplay(dt);
    updateHudReadout();
  } else if (G.phase === 'ready') {
    stepReadyPreview(dt);
  } else {
    audio.updateEngine({ active: false });
  }

  if (G.calloutTimer > 0) {
    G.calloutTimer -= dt;
    if (G.calloutTimer <= 0 && calloutEl) calloutEl.hidden = true;
  }

  npcBatch.syncBatch(trafficList, rivalCars, fxState, G.phase === 'ready' ? 132 : G.speedKmh);
  updateSparks(dt);
}

function animate(now) {
  rafId = requestAnimationFrame(animate);
  if (contextLost) return;

  const rawDt = (now - lastFrameMs) / 1000;
  lastFrameMs = now;
  const dt = Math.min(0.05, Math.max(0.001, rawDt));

  stepFrame(dt, rawDt);
  renderFrame();

  const liveSpeedRatio =
    G.phase === 'playing' ? clamp((Math.abs(G.speedKmh) - 90) / 202, 0, 1) : 0.22;
  const activeNeon = NEON_COLORS[saveData.selectedNeon] || NEON_COLORS.cyan;
  screenFx.render(dt, {
    motionBlur: fxState.motionblur && G.phase === 'playing',
    speedRatio: liveSpeedRatio,
    speedColor: G.nitroWasActive ? activeNeon.css : 'rgba(130,220,255,0.44)',
    windshieldDrops: fxState.hdri && activeCircuit.rainRatio > 0.24,
    colorGrading: fxState.hdri,
    gradePreset: 'night-highway',
  });
}

// =========================================================================
// Touch, Keyboard & UI Bindings
// =========================================================================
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
  if (touchControlsEl) {
    touchControlsEl.querySelectorAll('.pad-btn.is-pressed').forEach((el) => {
      el.classList.remove('is-pressed');
    });
  }
}

function bindTouchButton(selector, keyName) {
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

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (
    code === 'ArrowLeft' ||
    code === 'ArrowRight' ||
    code === 'ArrowUp' ||
    code === 'ArrowDown' ||
    code === 'Space'
  ) {
    if (G.phase === 'playing') e.preventDefault();
  }

  if (code === 'ArrowLeft' || code === 'KeyA') keyInput.left = true;
  else if (code === 'ArrowRight' || code === 'KeyD') keyInput.right = true;
  else if (code === 'ArrowUp' || code === 'KeyW') keyInput.accel = true;
  else if (code === 'ArrowDown' || code === 'KeyS') keyInput.brake = true;
  else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
    keyInput.boost = true;
  } else if (code === 'KeyG' && !e.repeat) {
    setAutoGas(!G.autoGas);
    showCallout(G.autoGas ? 'AUTO-GAS: ON' : 'AUTO-GAS: OFF', false, 1.0);
  } else if (code === 'KeyC' && !e.repeat) {
    setCameraMode(G.cameraMode === 'chase' ? 'hood' : 'chase');
    showCallout(G.cameraMode === 'hood' ? 'HOOD CAMERA' : 'CHASE CAMERA', false, 1.0);
  } else if (code === 'KeyP' || code === 'Escape') {
    if (G.phase === 'playing') pauseGame();
    else if (G.phase === 'paused') resumeGame();
  } else if (code === 'KeyM') {
    saveData.muted = audio.toggleMuted();
    syncAudioUi();
    persistSave();
  } else if (code === 'KeyR' && G.phase !== 'ready') {
    startGame();
  } else if (code === 'Enter' && G.phase === 'ready') {
    startGame();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') keyInput.left = false;
  else if (code === 'ArrowRight' || code === 'KeyD') keyInput.right = false;
  else if (code === 'ArrowUp' || code === 'KeyW') keyInput.accel = false;
  else if (code === 'ArrowDown' || code === 'KeyS') keyInput.brake = false;
  else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
    keyInput.boost = false;
  }
});

if (circuitPillsEl) {
  circuitPillsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-circuit]');
    if (!btn) return;
    audio.unlock();
    audio.playUiClick();
    setCircuit(btn.dataset.circuit === 'endless' ? 'endless' : Number(btn.dataset.circuit));
  });
}

if (kitPillsEl) {
  kitPillsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-kit]');
    if (!btn) return;
    audio.unlock();
    audio.playUiClick();
    setKit(btn.dataset.kit);
  });
}

if (neonPillsEl) {
  neonPillsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-neon]');
    if (!btn) return;
    audio.unlock();
    audio.playUiClick();
    setNeon(btn.dataset.neon);
  });
}

if (platePillsEl) {
  platePillsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-plate]');
    if (!btn) return;
    audio.unlock();
    audio.playUiClick();
    setPlate(btn.dataset.plate);
  });
}

if (btnAutoGas) {
  btnAutoGas.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    setAutoGas(!G.autoGas);
    showCallout(G.autoGas ? 'AUTO-GAS: ON' : 'AUTO-GAS: OFF', false, 1.0);
  });
}

if (btnCam) {
  btnCam.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    setCameraMode(G.cameraMode === 'chase' ? 'hood' : 'chase');
    showCallout(G.cameraMode === 'hood' ? 'HOOD CAMERA' : 'CHASE CAMERA', false, 1.0);
  });
}

if (btnStart) btnStart.addEventListener('click', () => startGame());
if (btnPreviewBefore) {
  btnPreviewBefore.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    const allOn = Object.values(fxState).every(Boolean);
    setFxAll(!allOn);
  });
}
if (btnPause) btnPause.addEventListener('click', () => pauseGame());
if (btnResume) btnResume.addEventListener('click', () => resumeGame());
if (btnRestart) btnRestart.addEventListener('click', () => startGame());
if (btnPauseRestart) btnPauseRestart.addEventListener('click', () => startGame());
if (btnPauseReset) btnPauseReset.addEventListener('click', () => resetToTitle());
if (btnEndRestart) btnEndRestart.addEventListener('click', () => startGame());
if (btnEndReset) btnEndReset.addEventListener('click', () => resetToTitle());
if (btnEndNext) {
  btnEndNext.addEventListener('click', () => {
    if (typeof activeCircuitKey === 'number' && activeCircuitKey < 3) {
      startGame(activeCircuitKey + 1);
    }
  });
}

if (btnMute) {
  btnMute.addEventListener('click', () => {
    audio.unlock();
    saveData.muted = audio.toggleMuted();
    syncAudioUi();
    persistSave();
  });
}

if (btnTouchToggle) {
  btnTouchToggle.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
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
    if (G.phase === 'playing') {
      pauseGame();
    } else {
      audio.setPaused(true);
    }
  }
});

bindWebGLRecovery(
  canvas,
  () => {
    contextLost = true;
    clearInputs();
    if (G.phase === 'playing') pauseGame();
    showCallout('WEBGL CONTEXT LOST — RECOVERING...', true, 3.0);
  },
  () => {
    contextLost = false;
    applyAllFx();
    resizeRenderer();
    showCallout('GRAPHICS RESTORED', false, 1.4);
  }
);

window.addEventListener('resize', resizeRenderer);
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(() => {
    resizeRenderer();
    if (manualTouchOverride === null) setTouchVisible(detectTouchDevice());
  });
}

storage.attachLifecycleFlush(() => ({
  ...saveData,
  bestScore: Math.max(saveData.bestScore, Math.floor(G.score)),
  bestSpeedKmh: Math.max(saveData.bestSpeedKmh, Math.round(G.maxSpeedKmh)),
  bestDistanceM: Math.max(saveData.bestDistanceM, Math.floor(G.maxRoadDist)),
  bestCombo: Math.max(saveData.bestCombo, G.maxCombo),
  lastPlayed: Date.now(),
}));

void storage.hydrate((recovered) => {
  saveData = recovered;
  playerCar.setKit(saveData.selectedKit);
  playerCar.setNeon(saveData.selectedNeon);
  playerCar.setPlate(saveData.selectedPlate);
  setCircuit(saveData.selectedCircuit);
  audio.setMuted(saveData.muted);
  syncAudioUi();
  syncGaragePills();
  syncReadyStats();
});

// =========================================================================
// Public Automated Test & Telemetry API (window.__GA__)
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
  const rStats = getActiveSceneStats();
  const dpad = readDpadSnapshot();
  return {
    phase: G.phase,
    status: G.phase,
    circuit: activeCircuitKey,
    circuitName: activeCircuit.name,
    mode: activeCircuitKey === 'endless' ? 'endless' : 'circuit',
    score: Math.floor(G.score),
    bestScore: saveData.bestScore,
    rank: G.rank,
    distanceM: Math.max(0, Math.floor(G.roadDist)),
    targetDistanceM: Number.isFinite(activeCircuit.distanceM) ? activeCircuit.distanceM : null,
    speedKmh: Math.round(G.speedKmh),
    maxSpeedKmh: Math.round(G.maxSpeedKmh),
    carPos: {
      x: Number(G.carPos.x.toFixed(3)),
      y: Number(G.carPos.y.toFixed(3)),
      z: Number(G.carPos.z.toFixed(3)),
    },
    carYaw: Number(G.carYaw.toFixed(4)),
    autoGas: G.autoGas,
    cameraMode: G.cameraMode,
    nitro: Math.round(G.nitro),
    hull: Math.round(G.hull),
    combo: G.combo,
    maxCombo: G.maxCombo,
    nearMisses: G.nearMissCount,
    kit: saveData.selectedKit,
    neon: saveData.selectedNeon,
    plate: saveData.selectedPlate,
    fx: { ...fxState },
    quality: getQualityProfile().tier,
    drawCalls: rStats.calls,
    triangles: rStats.triangles,
    renderer: rStats,
    fps: currentFps,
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
    ...saveData,
    ...rStats,
    drawCalls: rStats.calls,
    triangles: rStats.triangles,
    fps: currentFps,
    quality: getQualityProfile().tier,
    fx: { ...fxState },
    save: { ...saveData },
  };
}

window.__GA__ = {
  version: 1,
  getState,
  start: startGame,
  reset: resetToTitle,
  getStats,
  setFxAll,
  toggleFx,
  setAutoGas,
  setCameraMode,
  setCircuit,
  setKit,
  setNeon,
  setPlate,
  _stepForTest: stepFrame,
};

// =========================================================================
// Boot & Teardown
// =========================================================================
setTouchVisible(detectTouchDevice());
setCircuit(saveData.selectedCircuit);
syncAudioUi();
syncGaragePills();
syncReadyStats();
syncAutoGasUi();
syncCameraUi();
setModalPhase('ready');
resetRaceVariables(true);
applyAllFx();
resizeRenderer();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bindGraphicsGovernor, { once: true });
} else {
  bindGraphicsGovernor();
}
setTimeout(bindGraphicsGovernor, 150);

window.__GA_READY__ = true;
lastFrameMs = performance.now();
rafId = requestAnimationFrame(animate);

window.addEventListener('beforeunload', () => {
  if (rafId) cancelAnimationFrame(rafId);
  audio.dispose();
  screenFx.dispose();
  rain.dispose();
  skyDome.dispose();
  cloudLayer.dispose();
  planarReflector.dispose();
  bloomPass.dispose();
  worldProps.dispose();
  chunkStreamer.forEachSlot((slot) => {
    slot.roadGeo.dispose();
    slot.wetOverlayGeo.dispose();
    slot.curbGeo.dispose();
    slot.flankLeftGeo.dispose();
    slot.flankRightGeo.dispose();
  });
  wetRoadMat.dispose();
  flatRoadMat.dispose();
  curbMat.dispose();
  flankTerrainMat.dispose();
  wetOverlayMat.dispose();
  puddleWaterMat.dispose();
  bayWaterMat.dispose();
  bayWaterGeo.dispose();
  roadPbr.map.dispose();
  roadPbr.normalMap.dispose();
  roadPbr.roughnessMap.dispose();
  sparkGeo.dispose();
  sparkTex.dispose();
  sparkMat.dispose();
  playerCar.dispose();
  rivalCars.forEach((r) => r.visual.dispose());
  npcBatch.dispose();
  sharedVehicles.dispose();
  renderer.dispose();
});
