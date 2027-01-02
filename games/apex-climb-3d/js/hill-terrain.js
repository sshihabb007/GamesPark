import {
  THREE,
  PerlinNoise2D,
  createGaussianSobelPBR,
  createPhotorealRoadPBR,
  createBiomeSplatTerrain,
  createBotanicalFoliageFactory,
  createRoadsideUndergrowthAssets,
} from '../../../js/three-realism-suite.js';

export const CHUNK_LEN = 45;
export const SLOT_COUNT = 7;
export const BEHIND_SLOTS = 2;
export const ROAD_HALF_WIDTH = 3.1;

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';

export const BIOME_CONFIGS = Object.freeze({
  'alpine-hills': Object.freeze({
    id: 'alpine-hills',
    label: 'Alpine Hills',
    hdriPreset: 'alpine-gold',
    gradePreset: 'alpine-gold',
    splatBiome: 'alpine',
    undergrowthBiome: 'alpine',
    treePrimary: 'alpine-pine',
    treeSecondary: 'alpine-pine',
    roadStyle: 'alpine-asphalt',
    dirtTint: 0xc2b69e,
    splatRgb: [1.14, 1.36, 0.96],
    beamIntensity: 0.08,
    plumeSurface: 'dirt',
    waterTint: 0x3b6e68,
    fogColor: 0xcbe0ee,
    fogDensity: 0.00135,
    aerialColor: 0xc4dbed,
    aerialStart: 56,
    aerialEnd: 270,
    sunColor: 0xffe4b8,
    sunIntensity: 2.55,
    hemiSky: 0xd4e9ff,
    hemiGround: 0x4c6634,
    hemiIntensity: 0.64,
    ambientColor: 0x7a8a78,
    ambientIntensity: 0.11,
    hillScale: 1.0,
    hillFreq: 1.0,
    peakStart: 22,
    peakEnd: 52,
    bloomThreshold: 1.35,
    seed: 1103,
  }),
  'canyon-gorge': Object.freeze({
    id: 'canyon-gorge',
    label: 'Canyon Gorge',
    hdriPreset: 'california-sunset',
    gradePreset: 'california-sunset',
    splatBiome: 'california',
    undergrowthBiome: 'california',
    treePrimary: 'tuscan-cypress',
    treeSecondary: 'autumn-oak',
    roadStyle: 'sf-city-asphalt',
    dirtTint: 0xb68a6a,
    splatRgb: [1.02, 1.0, 0.96],
    beamIntensity: 0.18,
    plumeSurface: 'dirt',
    waterTint: 0x5c6858,
    fogColor: 0xdca97e,
    fogDensity: 0.00145,
    aerialColor: 0xdba980,
    aerialStart: 54,
    aerialEnd: 265,
    sunColor: 0xffc482,
    sunIntensity: 2.48,
    hemiSky: 0xffdcb6,
    hemiGround: 0x5c3c28,
    hemiIntensity: 0.58,
    ambientColor: 0x876856,
    ambientIntensity: 0.11,
    hillScale: 1.12,
    hillFreq: 1.06,
    peakStart: 14,
    peakEnd: 38,
    bloomThreshold: 1.32,
    seed: 2207,
  }),
  'arctic-ridge': Object.freeze({
    id: 'arctic-ridge',
    label: 'Arctic Ridge',
    hdriPreset: 'ladakh-pass',
    gradePreset: 'ladakh-pass',
    splatBiome: 'ladakh-pass',
    undergrowthBiome: 'ladakh-pass',
    treePrimary: 'alpine-pine',
    treeSecondary: 'alpine-pine',
    roadStyle: 'alpine-asphalt',
    dirtTint: 0xc2ccd6,
    splatRgb: [1.0, 1.02, 1.05],
    beamIntensity: 0.09,
    plumeSurface: 'smoke',
    waterTint: 0x3b6c8c,
    fogColor: 0xb9d2ec,
    fogDensity: 0.00118,
    aerialColor: 0xb9d2ec,
    aerialStart: 62,
    aerialEnd: 310,
    sunColor: 0xf4f8ff,
    sunIntensity: 2.48,
    hemiSky: 0xd8ecff,
    hemiGround: 0x546476,
    hemiIntensity: 0.64,
    ambientColor: 0x7e94ad,
    ambientIntensity: 0.12,
    hillScale: 1.08,
    hillFreq: 0.96,
    peakStart: 4.5,
    peakEnd: 18.0,
    bloomThreshold: 1.38,
    seed: 3313,
  }),
  'sunset-dunes': Object.freeze({
    id: 'sunset-dunes',
    label: 'Sunset Dunes',
    hdriPreset: 'california-sunset',
    gradePreset: 'california-sunset',
    splatBiome: 'tuscan-gp',
    undergrowthBiome: 'california',
    treePrimary: 'tuscan-cypress',
    treeSecondary: 'street-maple',
    roadStyle: 'uk-autumn-tarmac',
    dirtTint: 0xdec296,
    splatRgb: [1.04, 1.0, 0.94],
    beamIntensity: 0.18,
    plumeSurface: 'dirt',
    waterTint: 0x2f7d76,
    fogColor: 0xe2b47e,
    fogDensity: 0.00145,
    aerialColor: 0xdfb47e,
    aerialStart: 56,
    aerialEnd: 270,
    sunColor: 0xffca82,
    sunIntensity: 2.52,
    hemiSky: 0xffe0b5,
    hemiGround: 0x684c2c,
    hemiIntensity: 0.58,
    ambientColor: 0x8f704e,
    ambientIntensity: 0.11,
    hillScale: 1.04,
    hillFreq: 0.88,
    peakStart: 16,
    peakEnd: 40,
    bloomThreshold: 1.30,
    seed: 4421,
  }),
});

export const BIOME_IDS = Object.freeze(Object.keys(BIOME_CONFIGS));

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

function hash1(n) {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967295;
}

const NOISE_CACHE = new Map();

function getBiomeNoise(biomeId) {
  const key = BIOME_CONFIGS[biomeId] ? biomeId : 'alpine-hills';
  if (!NOISE_CACHE.has(key)) {
    NOISE_CACHE.set(key, new PerlinNoise2D(BIOME_CONFIGS[key].seed));
  }
  return NOISE_CACHE.get(key);
}

export function getBiomeConfig(biomeId) {
  return BIOME_CONFIGS[biomeId] || BIOME_CONFIGS['alpine-hills'];
}

export function getChunkFeatureType(chunkIndex) {
  if (chunkIndex <= 0) return 'start';
  if (chunkIndex === 1) return 'puddle';
  const mod = ((chunkIndex % 5) + 5) % 5;
  if (mod === 1) return 'puddle';
  if (mod === 3) return 'bridge';
  if (mod === 4) return 'rock-garden';
  return 'hills';
}

export function getPuddleDipCenterX(chunkIndex) {
  return chunkIndex * CHUNK_LEN + CHUNK_LEN * 0.56;
}

export function getBridgeSpan(chunkIndex) {
  const startX = chunkIndex * CHUNK_LEN + 11.5;
  const endX = chunkIndex * CHUNK_LEN + 25.5;
  return { startX, endX, midX: (startX + endX) * 0.5, length: endX - startX };
}

export function getBaseHillHeight(x, biomeId = 'alpine-hills') {
  const cfg = getBiomeConfig(biomeId);
  if (x <= 4) {
    return -Math.max(0, 4 - x) * 0.04;
  }

  const introBlend = smoothstep(4, 24, x);
  const diff = smoothstep(110, 1450, x);
  const scale = cfg.hillScale * (1.0 + diff * 0.58);
  const f = cfg.hillFreq;

  const wave1 = Math.sin((x - 4) * 0.095 * f) * 2.55;
  const wave2 = Math.sin((x + 11) * 0.043 * f + 0.7) * 3.45;
  const wave3 = Math.sin(x * 0.195 * f - 0.5) * (0.92 + diff * 0.95);
  const wave4 = Math.cos(x * 0.018 * f) * (2.2 + diff * 3.2) - (2.2 + diff * 3.2);

  const launchBias = Math.pow(Math.max(0, Math.sin((x - 10) * 0.115 * f)), 2.2) * (1.25 + diff * 1.15);
  const climbTrend = Math.max(0, x - 35) * (0.016 + diff * 0.018);

  const raw = (wave1 + wave2 + wave3 + wave4 + launchBias) * scale * introBlend + climbTrend;
  return raw;
}

export function getTerrainHeight(x, biomeId = 'alpine-hills') {
  const base = getBaseHillHeight(x, biomeId);
  const chunkIndex = Math.floor(x / CHUNK_LEN);
  const feature = getChunkFeatureType(chunkIndex);

  if (feature === 'puddle') {
    const dipX = getPuddleDipCenterX(chunkIndex);
    const dx = (x - dipX) / 7.2;
    if (Math.abs(dx) < 1.35) {
      const bell = Math.exp(-dx * dx * 2.4);
      const localFloor = getBaseHillHeight(dipX, biomeId) - 1.15;
      return base * (1 - bell) + localFloor * bell;
    }
  } else if (feature === 'bridge') {
    const { startX, endX } = getBridgeSpan(chunkIndex);
    if (x >= startX && x <= endX) {
      const t = (x - startX) / (endX - startX);
      const y0 = getBaseHillHeight(startX, biomeId);
      const y1 = getBaseHillHeight(endX, biomeId);
      const arch = Math.sin(t * Math.PI) * 0.65;
      return y0 + (y1 - y0) * t + arch;
    }
  }
  return base;
}

export function getTerrainGroundUnderBridge(x, biomeId = 'alpine-hills') {
  const base = getBaseHillHeight(x, biomeId);
  const chunkIndex = Math.floor(x / CHUNK_LEN);
  if (getChunkFeatureType(chunkIndex) === 'bridge') {
    const { startX, endX, midX, length } = getBridgeSpan(chunkIndex);
    if (x >= startX - 4 && x <= endX + 4) {
      const d = (x - midX) / (length * 0.54);
      const gorge = Math.exp(-d * d * 2.1) * 4.4;
      return base - gorge;
    }
  }
  return getTerrainHeight(x, biomeId);
}

export function getTerrainSlope(x, biomeId = 'alpine-hills') {
  const eps = 0.22;
  return (getTerrainHeight(x + eps, biomeId) - getTerrainHeight(x - eps, biomeId)) / (eps * 2);
}

export function getSurfaceBumpAt(x, z = 0, biomeId = 'alpine-hills', noiseEnabled = true) {
  if (!noiseEnabled) return 0;
  const noise = getBiomeNoise(biomeId);
  const chunkIndex = Math.floor(x / CHUNK_LEN);
  const feature = getChunkFeatureType(chunkIndex);
  if (feature === 'bridge') {
    const { startX, endX } = getBridgeSpan(chunkIndex);
    if (x >= startX && x <= endX) {
      return Math.sin(x * 7.8) * 0.018;
    }
  }
  const rockAmp = feature === 'rock-garden' ? 0.14 : 0.055;
  const n = noise.fbm2D(x * 0.42, z * 0.42, 2, 2.0, 0.5);
  return n * rockAmp;
}

export function getTerrainSurfaceInfo(x, biomeId = 'alpine-hills') {
  const chunkIndex = Math.floor(x / CHUNK_LEN);
  const feature = getChunkFeatureType(chunkIndex);
  const cfg = getBiomeConfig(biomeId);

  if (feature === 'puddle') {
    const dipX = getPuddleDipCenterX(chunkIndex);
    if (Math.abs(x - dipX) < 4.9) {
      const waterY = getTerrainHeight(dipX, biomeId) + 0.14;
      return { surfaceType: 'wet', feature: 'puddle', waterY, inWater: true };
    }
  }
  if (feature === 'bridge') {
    const { startX, endX } = getBridgeSpan(chunkIndex);
    if (x >= startX && x <= endX) {
      return { surfaceType: 'gravel', feature: 'bridge', waterY: -999, inWater: false };
    }
  }
  if (feature === 'rock-garden') {
    return { surfaceType: 'gravel', feature: 'rock-garden', waterY: -999, inWater: false };
  }
  return { surfaceType: cfg.plumeSurface, feature, waterY: -999, inWater: false };
}

export function getFuelCanDistanceForIndex(canIdx) {
  if (canIdx <= 0) return 56;
  return 56 + canIdx * 120 + Math.round((hash1(canIdx * 97 + 13) - 0.5) * 14);
}

export function generateChunkPickups(chunkIndex, biomeId = 'alpine-hills') {
  if (chunkIndex < 0) return [];
  const startX = chunkIndex * CHUNK_LEN;
  const endX = startX + CHUNK_LEN;
  const pickups = [];

  const firstCan = Math.max(0, Math.floor((startX - 56) / 120));
  for (let ci = firstCan; ci <= firstCan + 2; ci += 1) {
    const fx = getFuelCanDistanceForIndex(ci);
    if (fx >= startX + 2.5 && fx < endX - 2) {
      const fy = getTerrainHeight(fx, biomeId) + 0.92;
      pickups.push({
        id: `fuel-${ci}`,
        kind: 'fuel',
        x: fx,
        y: fy,
        z: 0,
        value: 100,
        collected: false,
      });
    }
  }

  const baseSeed = chunkIndex * 131 + 17;
  const clusterCount = chunkIndex === 0 ? 1 : 2;
  for (let c = 0; c < clusterCount; c += 1) {
    const localStart = chunkIndex === 0 ? 18 : 6 + c * 20 + hash1(baseSeed + c * 23) * 5;
    const count = 5;
    const spacing = 2.45;
    const arcLift = c === 0 ? 0.85 : 1.35;
    const denomRoll = hash1(baseSeed + c * 59);
    const baseVal =
      chunkIndex >= 14 && denomRoll > 0.72
        ? 500
        : chunkIndex >= 6 && denomRoll > 0.55
          ? 100
          : chunkIndex >= 2 && denomRoll > 0.42
            ? 25
            : 5;

    for (let i = 0; i < count; i += 1) {
      const cx = startX + localStart + i * spacing;
      if (cx >= endX - 2.2) continue;
      let nearFuel = false;
      for (let p = 0; p < pickups.length; p += 1) {
        if (pickups[p].kind === 'fuel' && Math.abs(pickups[p].x - cx) < 3.6) {
          nearFuel = true;
          break;
        }
      }
      if (nearFuel) continue;

      const t = i / (count - 1);
      const parabola = Math.sin(t * Math.PI) * arcLift;
      const groundY = getTerrainHeight(cx, biomeId);
      const val = i === 2 && baseVal < 100 && chunkIndex >= 1 ? baseVal * 5 : baseVal;
      pickups.push({
        id: `coin-${chunkIndex}-${c}-${i}`,
        kind: 'coin',
        x: cx,
        y: groundY + 0.92 + parabola,
        z: 0,
        value: val,
        collected: false,
      });
    }
  }

  return pickups;
}

function createMilepostTexture(text, subText = 'MHS TRAIL') {
  if (!HAS_DOM) {
    const data = new Uint8Array([165, 132, 92, 255]);
    const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#5c4128';
  ctx.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(30,18,10,0.22)' : 'rgba(220,186,142,0.08)';
    ctx.fillRect(0, y, 256, 2);
  }
  ctx.strokeStyle = '#d4b488';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 112);

  ctx.fillStyle = '#f8f2e4';
  ctx.font = '900 44px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 56);

  ctx.fillStyle = '#f59e0b';
  ctx.font = '800 18px "Segoe UI", sans-serif';
  ctx.fillText(subText, 128, 96);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFuelLabelTexture() {
  if (!HAS_DOM) {
    const data = new Uint8Array([220, 38, 38, 255]);
    const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cc1b22';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#7f1116';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, 220, 220);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(108, 44, 40, 116);
  ctx.fillRect(70, 82, 116, 40);

  ctx.fillStyle = '#fde047';
  ctx.font = '900 40px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FUEL', 128, 204);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createHaloTexture(hexColor = '#ff5247') {
  if (!HAS_DOM) {
    const data = new Uint8Array([255, 110, 80, 180]);
    const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s * 0.5, s * 0.5, s * 0.06, s * 0.5, s * 0.5, s * 0.49);
  g.addColorStop(0, 'rgba(255, 240, 180, 0.92)');
  g.addColorStop(0.32, hexColor);
  g.addColorStop(0.68, 'rgba(220, 38, 38, 0.22)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createCoinTexture() {
  if (!HAS_DOM) {
    const data = new Uint8Array([245, 195, 55, 255]);
    const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(48, 44, 8, 64, 64, 64);
  g.addColorStop(0, '#fff5a8');
  g.addColorStop(0.55, '#f5b82e');
  g.addColorStop(1, '#a66d10');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#713f12';
  ctx.font = '900 58px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', 64, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createHillTerrainWorld({ biomeId = 'alpine-hills', qualityTier = 'high' } = {}) {
  let activeBiomeId = BIOME_CONFIGS[biomeId] ? biomeId : 'alpine-hills';
  let activeCfg = getBiomeConfig(activeBiomeId);
  let noiseEnabled = true;
  let normalsEnabled = true;
  let roughnessEnabled = true;
  let shadowsEnabled = true;
  let currentBaseChunk = -9999;

  const group = new THREE.Group();
  group.name = 'apex-climb-hill-world';

  const sharedWindUniforms = {
    uTime: { value: 0 },
    uWindStrength: { value: 0.24 },
  };
  const foliageFactory = createBotanicalFoliageFactory({
    size: 512,
    sharedWindUniforms,
    windStrength: 0.24,
  });

  const dirtRutsPbr = createGaussianSobelPBR({
    preset: 'dirt-ruts',
    size: 512,
    repeatX: 1,
    repeatY: 1,
    anisotropy: 8,
  });
  const roadAggregatePbr = createPhotorealRoadPBR('alpine-asphalt', {
    size: 512,
    repeatX: 1,
    repeatY: 1,
    markings: false,
    anisotropy: 8,
  });
  const woodBridgePbr = createGaussianSobelPBR({
    preset: 'wood-counter',
    size: 512,
    repeatX: 1,
    repeatY: 1,
    anisotropy: 4,
  });

  const splatCache = new Map();
  const undergrowthCache = new Map();
  const treeSpecCache = new Map();

  function getSplatMaterial(bId) {
    const cfg = getBiomeConfig(bId);
    if (!splatCache.has(bId)) {
      const mat = createBiomeSplatTerrain(cfg.splatBiome, {
        size: 512,
        uvScale: 0.115,
        cliffUvScale: 0.095,
        peakHeightStart: cfg.peakStart,
        peakHeightEnd: cfg.peakEnd,
        roughness: 0.94,
        normalStrength: 0.92,
      });
      if (cfg.splatRgb) {
        mat.color.setRGB(cfg.splatRgb[0], cfg.splatRgb[1], cfg.splatRgb[2]);
      }
      splatCache.set(bId, mat);
    }
    return splatCache.get(bId);
  }

  function getUndergrowth(bId) {
    const cfg = getBiomeConfig(bId);
    const key = cfg.undergrowthBiome;
    if (!undergrowthCache.has(key)) {
      const ug = createRoadsideUndergrowthAssets(key, {
        size: 512,
        sharedWindUniforms,
        windStrength: 0.26,
        grassWidth: 0.95,
        grassHeight: 0.72,
        scatterSize: 2.6,
      });
      if (ug.rockMat && ug.rockMat.color) {
        ug.rockMat.color.setHex(0x8c9094);
      }
      undergrowthCache.set(key, ug);
    }
    return undergrowthCache.get(key);
  }

  function getTreeSpec(species, variant = 0) {
    const cacheKey = `${species}-${variant}`;
    if (!treeSpecCache.has(cacheKey)) {
      treeSpecCache.set(
        cacheKey,
        foliageFactory.buildTreeSpec(species, {
          scale: variant === 1 ? 0.78 : 1.08,
          seed: variant === 1 ? 9127 : undefined,
        })
      );
    }
    return treeSpecCache.get(cacheKey);
  }

  const roadMat = new THREE.MeshStandardMaterial({
    color: activeCfg.dirtTint,
    map: dirtRutsPbr.map,
    normalMap: dirtRutsPbr.normalMap,
    roughnessMap: dirtRutsPbr.roughnessMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.36,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const shoulderMat = new THREE.MeshStandardMaterial({
    color: 0xb6a48c,
    map: roadAggregatePbr.map,
    normalMap: roadAggregatePbr.normalMap,
    roughnessMap: roadAggregatePbr.roughnessMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.92,
    metalness: 0.0,
  });

  const bridgeWoodMat = new THREE.MeshStandardMaterial({
    color: 0x9b7954,
    map: woodBridgePbr.map,
    normalMap: woodBridgePbr.normalMap,
    roughnessMap: woodBridgePbr.roughnessMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.86,
    metalness: 0.04,
  });

  const activeSplatMat = getSplatMaterial(activeBiomeId);
  const activeUndergrowth = getUndergrowth(activeBiomeId);
  const primaryTreeSpec = getTreeSpec(activeCfg.treePrimary, 0);
  const secondaryTreeSpec = getTreeSpec(activeCfg.treeSecondary, 1);

  const SEG_X = 36;
  const Z_OFFSETS = [-72, -52, -34, -21, -12, -6.2, -3.55, -2.2, 0, 2.2, 3.55, 6.2, 11.5, 22.0];
  const SEG_Z = Z_OFFSETS.length - 1;

  function buildTerrainChunkGeo() {
    const vertCount = (SEG_X + 1) * (SEG_Z + 1);
    const pos = new Float32Array(vertCount * 3);
    const uv = new Float32Array(vertCount * 2);
    const indices = [];
    for (let ix = 0; ix <= SEG_X; ix += 1) {
      for (let iz = 0; iz <= SEG_Z; iz += 1) {
        const idx = ix * (SEG_Z + 1) + iz;
        uv[idx * 2] = ix / SEG_X;
        uv[idx * 2 + 1] = iz / SEG_Z;
      }
    }
    for (let ix = 0; ix < SEG_X; ix += 1) {
      for (let iz = 0; iz < SEG_Z; iz += 1) {
        const a = ix * (SEG_Z + 1) + iz;
        const b = (ix + 1) * (SEG_Z + 1) + iz;
        const c = (ix + 1) * (SEG_Z + 1) + (iz + 1);
        const d = ix * (SEG_Z + 1) + (iz + 1);
        indices.push(a, d, b, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(indices);
    return geo;
  }

  const ROAD_SEG_X = 36;
  const ROAD_Z_OFFSETS = [-3.35, -2.25, -1.15, 0, 1.15, 2.25, 3.35];
  const ROAD_SEG_Z = ROAD_Z_OFFSETS.length - 1;

  function buildRoadChunkGeo() {
    const vertCount = (ROAD_SEG_X + 1) * (ROAD_SEG_Z + 1);
    const pos = new Float32Array(vertCount * 3);
    const uv = new Float32Array(vertCount * 2);
    const indices = [];
    for (let ix = 0; ix <= ROAD_SEG_X; ix += 1) {
      for (let iz = 0; iz <= ROAD_SEG_Z; iz += 1) {
        const idx = ix * (ROAD_SEG_Z + 1) + iz;
        uv[idx * 2] = iz / ROAD_SEG_Z;
        uv[idx * 2 + 1] = ix / ROAD_SEG_X;
      }
    }
    for (let ix = 0; ix < ROAD_SEG_X; ix += 1) {
      for (let iz = 0; iz < ROAD_SEG_Z; iz += 1) {
        const a = ix * (ROAD_SEG_Z + 1) + iz;
        const b = (ix + 1) * (ROAD_SEG_Z + 1) + iz;
        const c = (ix + 1) * (ROAD_SEG_Z + 1) + (iz + 1);
        const d = ix * (ROAD_SEG_Z + 1) + (iz + 1);
        indices.push(a, d, b, b, d, c);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(indices);
    return geo;
  }

  const backdropSegX = 48;
  const backdropSegZ = 4;
  const backdropZ = [-220, -172, -132, -98, -74];
  const backdropGeo = new THREE.BufferGeometry();
  {
    const vc = (backdropSegX + 1) * (backdropSegZ + 1);
    const pos = new Float32Array(vc * 3);
    const uv = new Float32Array(vc * 2);
    const idx = [];
    for (let ix = 0; ix <= backdropSegX; ix += 1) {
      for (let iz = 0; iz <= backdropSegZ; iz += 1) {
        const k = ix * (backdropSegZ + 1) + iz;
        uv[k * 2] = ix / backdropSegX;
        uv[k * 2 + 1] = iz / backdropSegZ;
      }
    }
    for (let ix = 0; ix < backdropSegX; ix += 1) {
      for (let iz = 0; iz < backdropSegZ; iz += 1) {
        const a = ix * (backdropSegZ + 1) + iz;
        const b = (ix + 1) * (backdropSegZ + 1) + iz;
        const c = (ix + 1) * (backdropSegZ + 1) + (iz + 1);
        const d = ix * (backdropSegZ + 1) + (iz + 1);
        idx.push(a, d, b, b, d, c);
      }
    }
    backdropGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    backdropGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    backdropGeo.setIndex(idx);
  }
  const backdropMesh = new THREE.Mesh(backdropGeo, activeSplatMat);
  backdropMesh.name = 'distant-mountain-range';
  backdropMesh.frustumCulled = false;
  backdropMesh.receiveShadow = false;
  backdropMesh.castShadow = false;
  group.add(backdropMesh);

  let lastBackdropCenterX = -99999;
  function updateBackdropMountains(centerX) {
    const snapped = Math.round(centerX / 16) * 16;
    if (snapped === lastBackdropCenterX) return;
    lastBackdropCenterX = snapped;
    const posAttr = backdropGeo.attributes.position;
    const noise = getBiomeNoise(activeBiomeId);
    const spanX = 480;
    const x0 = snapped - spanX * 0.44;
    const baseRise = getBaseHillHeight(snapped, activeBiomeId);

    for (let ix = 0; ix <= backdropSegX; ix += 1) {
      const wx = x0 + (ix / backdropSegX) * spanX;
      for (let iz = 0; iz <= backdropSegZ; iz += 1) {
        const wz = backdropZ[iz];
        const k = ix * (backdropSegZ + 1) + iz;
        const depthT = 1 - iz / backdropSegZ;
        const ridge = noise.ridge2D(wx * 0.0095, wz * 0.0095, 3, 2.05, 0.52);
        const macro = noise.fbm2D(wx * 0.0045, wz * 0.0045, 2, 2.0, 0.5);
        const h = baseRise - 8 + depthT * 38 + ridge * (18 + depthT * 36) + macro * 12;
        posAttr.setXYZ(k, wx, h, wz);
      }
    }
    posAttr.needsUpdate = true;
    backdropGeo.computeVertexNormals();
  }

  const slots = [];
  for (let i = 0; i < SLOT_COUNT; i += 1) {
    const terrainGeo = buildTerrainChunkGeo();
    const terrainMesh = new THREE.Mesh(terrainGeo, activeSplatMat);
    terrainMesh.name = `hill-splat-slot-${i}`;
    terrainMesh.receiveShadow = true;
    terrainMesh.castShadow = false;
    terrainMesh.frustumCulled = false;

    const roadGeo = buildRoadChunkGeo();
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.name = `hill-road-slot-${i}`;
    roadMesh.receiveShadow = true;
    roadMesh.castShadow = false;
    roadMesh.frustumCulled = false;

    const shoulderGeo = new THREE.PlaneGeometry(CHUNK_LEN, 1.1, 16, 1);
    shoulderGeo.rotateX(-Math.PI * 0.5);
    const shoulderMesh = new THREE.Mesh(shoulderGeo, shoulderMat);
    shoulderMesh.name = `hill-shoulder-slot-${i}`;
    shoulderMesh.receiveShadow = true;
    shoulderMesh.visible = false;

    group.add(terrainMesh, roadMesh, shoulderMesh);
    slots.push({
      slotIndex: i,
      chunkIndex: -9999,
      terrainGeo,
      terrainMesh,
      roadGeo,
      roadMesh,
      shoulderGeo,
      shoulderMesh,
      pickups: [],
      puddleX: null,
      puddleY: 0,
    });
  }

  const TREES_PRIMARY_PER_SLOT = qualityTier === 'eco' ? 14 : 24;
  const TREES_SECONDARY_PER_SLOT = qualityTier === 'eco' ? 6 : 10;
  const GRASS_PER_SLOT = qualityTier === 'eco' ? 28 : 54;
  const SCATTER_PER_SLOT = qualityTier === 'eco' ? 8 : 16;
  const ROCKS_PER_SLOT = qualityTier === 'eco' ? 8 : 14;
  const PLANKS_PER_SLOT = 18;
  const POSTS_PER_SLOT = 14;
  const COINS_PER_SLOT = 12;
  const FUELS_PER_SLOT = 2;

  const tree1TrunkInst = new THREE.InstancedMesh(
    primaryTreeSpec.trunkGeo,
    primaryTreeSpec.trunkMat,
    SLOT_COUNT * TREES_PRIMARY_PER_SLOT
  );
  const tree1CanopyInst = new THREE.InstancedMesh(
    primaryTreeSpec.canopyGeo,
    primaryTreeSpec.canopyMat,
    SLOT_COUNT * TREES_PRIMARY_PER_SLOT
  );
  const tree2TrunkInst = new THREE.InstancedMesh(
    secondaryTreeSpec.trunkGeo,
    secondaryTreeSpec.trunkMat,
    SLOT_COUNT * TREES_SECONDARY_PER_SLOT
  );
  const tree2CanopyInst = new THREE.InstancedMesh(
    secondaryTreeSpec.canopyGeo,
    secondaryTreeSpec.canopyMat,
    SLOT_COUNT * TREES_SECONDARY_PER_SLOT
  );
  const grassInst = new THREE.InstancedMesh(
    activeUndergrowth.grassGeo,
    activeUndergrowth.grassMat,
    SLOT_COUNT * GRASS_PER_SLOT
  );
  const scatterInst = new THREE.InstancedMesh(
    activeUndergrowth.scatterGeo,
    activeUndergrowth.scatterMat,
    SLOT_COUNT * SCATTER_PER_SLOT
  );
  const rockInst = new THREE.InstancedMesh(
    activeUndergrowth.rockGeo,
    activeUndergrowth.rockMat,
    SLOT_COUNT * ROCKS_PER_SLOT
  );

  const plankGeo = new THREE.BoxGeometry(0.74, 0.16, 6.2);
  const bridgePlankInst = new THREE.InstancedMesh(plankGeo, bridgeWoodMat, SLOT_COUNT * PLANKS_PER_SLOT);
  const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 3.8, 7);
  const bridgePostInst = new THREE.InstancedMesh(postGeo, bridgeWoodMat, SLOT_COUNT * POSTS_PER_SLOT);

  const coinTex = createCoinTexture();
  const coinGeo = new THREE.CylinderGeometry(0.50, 0.50, 0.12, 18);
  coinGeo.rotateX(Math.PI * 0.5);
  const coinMat = new THREE.MeshPhysicalMaterial({
    color: 0xffd24c,
    map: coinTex,
    metalness: 0.86,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    emissive: 0x4d3000,
    emissiveIntensity: 0.45,
  });
  const coinInst = new THREE.InstancedMesh(coinGeo, coinMat, SLOT_COUNT * COINS_PER_SLOT);

  const fuelTex = createFuelLabelTexture();
  const fuelGeo = new THREE.BoxGeometry(0.78, 1.02, 0.46);
  const fuelMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: fuelTex,
    metalness: 0.25,
    roughness: 0.24,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
    emissive: 0x6b0b0e,
    emissiveIntensity: 0.48,
  });
  const fuelInst = new THREE.InstancedMesh(fuelGeo, fuelMat, SLOT_COUNT * FUELS_PER_SLOT);

  const fuelHaloTex = createHaloTexture('rgba(255, 78, 52, 0.72)');
  const fuelHaloGeo = new THREE.PlaneGeometry(2.65, 2.65);
  const fuelHaloMat = new THREE.MeshBasicMaterial({
    map: fuelHaloTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const fuelHaloInst = new THREE.InstancedMesh(fuelHaloGeo, fuelHaloMat, SLOT_COUNT * FUELS_PER_SLOT);

  const instList = [
    tree1TrunkInst,
    tree1CanopyInst,
    tree2TrunkInst,
    tree2CanopyInst,
    grassInst,
    scatterInst,
    rockInst,
    bridgePlankInst,
    bridgePostInst,
    coinInst,
    fuelInst,
    fuelHaloInst,
  ];
  for (let i = 0; i < instList.length; i += 1) {
    const im = instList[i];
    im.frustumCulled = false;
    im.receiveShadow = true;
    im.castShadow = false;
    group.add(im);
  }
  tree1TrunkInst.castShadow = true;
  tree1CanopyInst.castShadow = true;
  rockInst.castShadow = true;
  bridgePlankInst.castShadow = true;
  coinInst.receiveShadow = false;
  fuelHaloInst.receiveShadow = false;

  const milepostMarkers = [12, 100, 250, 500, 750, 1000, 1500, 2000];
  const milepostPool = [];
  const postMat = bridgeWoodMat;
  for (let i = 0; i < 4; i += 1) {
    const signGroup = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 7), postMat);
    pole.position.set(0, 1.4, 0);
    const boardMat = new THREE.MeshStandardMaterial({
      map: createMilepostTexture(i === 0 ? 'MHS PASS' : `${milepostMarkers[i]} M`, 'APEX CLIMB'),
      roughness: 0.78,
      metalness: 0.05,
    });
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.88, 0.1), boardMat);
    board.position.set(0, 2.45, 0.06);
    signGroup.add(pole, board);
    signGroup.visible = false;
    group.add(signGroup);
    milepostPool.push({ group: signGroup, board, boardMat, assignedM: -1 });
  }

  let planarPuddleHandle = null;
  let activePlanarPuddleX = -9999;

  function initPlanarReflections(planarManager) {
    if (!planarManager || planarPuddleHandle) return planarPuddleHandle;
    planarPuddleHandle = planarManager.addReflector({
      id: 'apex-valley-puddle',
      width: 11.4,
      height: 6.0,
      planeY: 0,
      position: [getPuddleDipCenterX(1), getTerrainHeight(getPuddleDipCenterX(1), activeBiomeId) + 0.14, 0],
      isLargeWater: false,
      puddleShape: true,
      forwardRange: 95,
      backRange: 45,
      waterColor: activeCfg.waterTint,
      scene: group,
    });
    return planarPuddleHandle;
  }

  const _m4 = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scale = new THREE.Vector3();
  const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const _zeroScale = new THREE.Vector3(0, 0, 0);

  function hideRange(inst, start, count) {
    _m4.compose(_pos.set(0, -500, 0), _quat.identity(), _zeroScale);
    for (let i = 0; i < count; i += 1) {
      inst.setMatrixAt(start + i, _m4);
    }
    inst.instanceMatrix.needsUpdate = true;
  }

  function computeSideSlopeY(wx, wz, roadY, noise) {
    const absZ = Math.abs(wz);
    if (absZ <= 3.15) {
      return roadY - 0.30;
    }
    const bankBlend = smoothstep(3.15, 5.2, absZ);
    if (wz > 0) {
      const drop = Math.pow(Math.max(0, wz - 3.3), 1.2) * 0.34;
      const bump = noise.fbm2D(wx * 0.06, wz * 0.06, 2, 2.0, 0.5) * 0.85 * bankBlend;
      return roadY - 0.30 + (0.14 - drop) * bankBlend + bump;
    }
    const backDist = Math.max(0, -wz - 3.15);
    const gentleRise = Math.min(6.4, backDist * 0.088);
    const hillUndul = noise.fbm2D(wx * 0.024, wz * 0.026, 3, 2.0, 0.5) * (2.2 + Math.min(5.2, backDist * 0.095));
    const distantDrop = smoothstep(34, 72, backDist) * -4.2;
    return roadY - 0.30 + (0.34 + gentleRise + hillUndul + distantDrop) * bankBlend;
  }

  function rebuildSlot(slot, chunkIndex) {
    slot.chunkIndex = chunkIndex;
    const startX = chunkIndex * CHUNK_LEN;
    const noise = getBiomeNoise(activeBiomeId);
    const feature = getChunkFeatureType(chunkIndex);

    const tPos = slot.terrainGeo.attributes.position;
    for (let ix = 0; ix <= SEG_X; ix += 1) {
      const wx = startX + (ix / SEG_X) * CHUNK_LEN;
      const groundY = getTerrainGroundUnderBridge(wx, activeBiomeId);
      for (let iz = 0; iz <= SEG_Z; iz += 1) {
        const wz = Z_OFFSETS[iz];
        const idx = ix * (SEG_Z + 1) + iz;
        const wy = computeSideSlopeY(wx, wz, groundY, noise);
        tPos.setXYZ(idx, wx, wy, wz);
      }
    }
    tPos.needsUpdate = true;
    slot.terrainGeo.computeVertexNormals();

    const rPos = slot.roadGeo.attributes.position;
    const bridgeSpan = feature === 'bridge' ? getBridgeSpan(chunkIndex) : null;
    for (let ix = 0; ix <= ROAD_SEG_X; ix += 1) {
      const wx = startX + (ix / ROAD_SEG_X) * CHUNK_LEN;
      const inBridge = bridgeSpan && wx > bridgeSpan.startX + 0.4 && wx < bridgeSpan.endX - 0.4;
      const roadY = inBridge
        ? getTerrainGroundUnderBridge(wx, activeBiomeId) - 0.25
        : getTerrainHeight(wx, activeBiomeId);
      for (let iz = 0; iz <= ROAD_SEG_Z; iz += 1) {
        const wz = ROAD_Z_OFFSETS[iz];
        const idx = ix * (ROAD_SEG_Z + 1) + iz;
        const rut = Math.exp(-Math.pow((Math.abs(wz) - 1.05) / 0.48, 2)) * 0.042;
        const edgeDip = smoothstep(2.15, 3.35, Math.abs(wz)) * 0.30;
        const micro = getSurfaceBumpAt(wx, wz, activeBiomeId, noiseEnabled);
        rPos.setXYZ(idx, wx, roadY + 0.06 - rut - edgeDip + micro, wz);
      }
    }
    rPos.needsUpdate = true;
    slot.roadGeo.computeVertexNormals();

    if (feature === 'puddle') {
      const dipX = getPuddleDipCenterX(chunkIndex);
      slot.puddleX = dipX;
      slot.puddleY = getTerrainHeight(dipX, activeBiomeId) + 0.14;
    } else {
      slot.puddleX = null;
      slot.puddleY = 0;
    }

    const sIdx = slot.slotIndex;

    const t1Base = sIdx * TREES_PRIMARY_PER_SLOT;
    for (let i = 0; i < TREES_PRIMARY_PER_SLOT; i += 1) {
      const h0 = hash1(chunkIndex * 701 + i * 37 + 11);
      const h1 = hash1(chunkIndex * 701 + i * 37 + 29);
      const h2 = hash1(chunkIndex * 701 + i * 37 + 53);
      const h3 = hash1(chunkIndex * 701 + i * 37 + 71);
      const wx = startX + h0 * CHUNK_LEN;
      const wz = -5.8 - Math.pow(h1, 1.15) * 44.0;
      const groundY = getTerrainGroundUnderBridge(wx, activeBiomeId);
      const wy = computeSideSlopeY(wx, wz, groundY, noise) - 0.35;
      const sc = 0.72 + h2 * 0.85;
      _pos.set(wx, wy, wz);
      _euler.set((h3 - 0.5) * 0.08, h3 * Math.PI * 2, (h2 - 0.5) * 0.08);
      _quat.setFromEuler(_euler);
      _scale.set(sc, sc * (0.92 + h1 * 0.25), sc);
      _m4.compose(_pos, _quat, _scale);
      tree1TrunkInst.setMatrixAt(t1Base + i, _m4);
      tree1CanopyInst.setMatrixAt(t1Base + i, _m4);
    }
    tree1TrunkInst.instanceMatrix.needsUpdate = true;
    tree1CanopyInst.instanceMatrix.needsUpdate = true;

    const t2Base = sIdx * TREES_SECONDARY_PER_SLOT;
    for (let i = 0; i < TREES_SECONDARY_PER_SLOT; i += 1) {
      const h0 = hash1(chunkIndex * 811 + i * 43 + 7);
      const h1 = hash1(chunkIndex * 811 + i * 43 + 19);
      const h2 = hash1(chunkIndex * 811 + i * 43 + 41);
      const wx = startX + h0 * CHUNK_LEN;
      const wz = -6.8 - h1 * 34.0;
      const groundY = getTerrainGroundUnderBridge(wx, activeBiomeId);
      const wy = computeSideSlopeY(wx, wz, groundY, noise) - 0.32;
      const sc = 0.75 + h2 * 0.65;
      _pos.set(wx, wy, wz);
      _euler.set(0, h1 * Math.PI * 2, 0);
      _quat.setFromEuler(_euler);
      _scale.set(sc, sc, sc);
      _m4.compose(_pos, _quat, _scale);
      tree2TrunkInst.setMatrixAt(t2Base + i, _m4);
      tree2CanopyInst.setMatrixAt(t2Base + i, _m4);
    }
    tree2TrunkInst.instanceMatrix.needsUpdate = true;
    tree2CanopyInst.instanceMatrix.needsUpdate = true;

    const gBase = sIdx * GRASS_PER_SLOT;
    for (let i = 0; i < GRASS_PER_SLOT; i += 1) {
      const h0 = hash1(chunkIndex * 919 + i * 29 + 5);
      const h1 = hash1(chunkIndex * 919 + i * 29 + 17);
      const h2 = hash1(chunkIndex * 919 + i * 29 + 31);
      const wx = startX + h0 * CHUNK_LEN;
      const nearFront = i % 3 === 0;
      const wz = nearFront ? 2.85 + h1 * 1.9 : -3.1 - h1 * 18.0;
      const groundY = getTerrainGroundUnderBridge(wx, activeBiomeId);
      const wy = computeSideSlopeY(wx, wz, groundY, noise) - 0.05;
      const sc = nearFront ? 0.62 + h2 * 0.42 : 0.85 + h2 * 0.75;
      _pos.set(wx, wy, wz);
      _euler.set(0, h2 * Math.PI * 2, 0);
      _quat.setFromEuler(_euler);
      _scale.set(sc, sc, sc);
      _m4.compose(_pos, _quat, _scale);
      grassInst.setMatrixAt(gBase + i, _m4);
    }
    grassInst.instanceMatrix.needsUpdate = true;

    const scBase = sIdx * SCATTER_PER_SLOT;
    for (let i = 0; i < SCATTER_PER_SLOT; i += 1) {
      const h0 = hash1(chunkIndex * 521 + i * 41 + 3);
      const h1 = hash1(chunkIndex * 521 + i * 41 + 19);
      const wx = startX + h0 * CHUNK_LEN;
      const wz = i % 2 === 0 ? -3.6 - h1 * 6.5 : 3.2 + h1 * 1.4;
      const groundY = getTerrainGroundUnderBridge(wx, activeBiomeId);
      const wy = computeSideSlopeY(wx, wz, groundY, noise) + 0.04;
      const sc = 0.85 + h1 * 0.85;
      _pos.set(wx, wy, wz);
      _euler.set(0, h0 * Math.PI * 2, 0);
      _quat.setFromEuler(_euler);
      _scale.set(sc, 1, sc);
      _m4.compose(_pos, _quat, _scale);
      scatterInst.setMatrixAt(scBase + i, _m4);
    }
    scatterInst.instanceMatrix.needsUpdate = true;

    const rBase = sIdx * ROCKS_PER_SLOT;
    for (let i = 0; i < ROCKS_PER_SLOT; i += 1) {
      const h0 = hash1(chunkIndex * 631 + i * 47 + 13);
      const h1 = hash1(chunkIndex * 631 + i * 47 + 23);
      const h2 = hash1(chunkIndex * 631 + i * 47 + 59);
      const wx = startX + h0 * CHUNK_LEN;
      const isRoadRock = feature === 'rock-garden' && i < 4;
      const wz = isRoadRock ? (i % 2 === 0 ? -2.9 : 2.9) : -4.6 - h1 * 22.0;
      const groundY = getTerrainGroundUnderBridge(wx, activeBiomeId);
      const wy = computeSideSlopeY(wx, wz, groundY, noise) - 0.10;
      const sc = isRoadRock ? 0.32 + h2 * 0.22 : 0.28 + h2 * 0.46;
      _pos.set(wx, wy, wz);
      _euler.set(h0 * 1.2, h1 * Math.PI * 2, h2 * 1.2);
      _quat.setFromEuler(_euler);
      _scale.set(sc * 1.15, sc * 0.62, sc);
      _m4.compose(_pos, _quat, _scale);
      rockInst.setMatrixAt(rBase + i, _m4);
    }
    rockInst.instanceMatrix.needsUpdate = true;

    const pBase = sIdx * PLANKS_PER_SLOT;
    const postBase = sIdx * POSTS_PER_SLOT;
    if (bridgeSpan) {
      for (let i = 0; i < PLANKS_PER_SLOT; i += 1) {
        const t = (i + 0.5) / PLANKS_PER_SLOT;
        const bx = bridgeSpan.startX + t * bridgeSpan.length;
        const by = getTerrainHeight(bx, activeBiomeId) - 0.05;
        const slope = Math.atan(getTerrainSlope(bx, activeBiomeId));
        _pos.set(bx, by, 0);
        _euler.set(0, 0, slope);
        _quat.setFromEuler(_euler);
        _scale.set(1, 1, 1);
        _m4.compose(_pos, _quat, _scale);
        bridgePlankInst.setMatrixAt(pBase + i, _m4);
      }
      for (let i = 0; i < POSTS_PER_SLOT; i += 1) {
        const pair = Math.floor(i / 2);
        const side = i % 2 === 0 ? -2.95 : 2.95;
        const t = pair / Math.max(1, POSTS_PER_SLOT / 2 - 1);
        const bx = bridgeSpan.startX + t * bridgeSpan.length;
        const by = getTerrainHeight(bx, activeBiomeId) - 1.35;
        _pos.set(bx, by, side);
        _quat.identity();
        _scale.set(1, 1, 1);
        _m4.compose(_pos, _quat, _scale);
        bridgePostInst.setMatrixAt(postBase + i, _m4);
      }
      bridgePlankInst.instanceMatrix.needsUpdate = true;
      bridgePostInst.instanceMatrix.needsUpdate = true;
    } else {
      hideRange(bridgePlankInst, pBase, PLANKS_PER_SLOT);
      hideRange(bridgePostInst, postBase, POSTS_PER_SLOT);
    }

    slot.pickups = generateChunkPickups(chunkIndex, activeBiomeId);
    syncSlotPickupInstances(slot, 0);
  }

  function syncSlotPickupInstances(slot, elapsed) {
    const sIdx = slot.slotIndex;
    const cBase = sIdx * COINS_PER_SLOT;
    const fBase = sIdx * FUELS_PER_SLOT;
    let cCount = 0;
    let fCount = 0;

    for (let i = 0; i < slot.pickups.length; i += 1) {
      const pk = slot.pickups[i];
      if (pk.collected) continue;
      if (pk.kind === 'coin' && cCount < COINS_PER_SLOT) {
        const bob = Math.sin(elapsed * 3.6 + pk.x * 0.45) * 0.12;
        const s = pk.value >= 500 ? 1.28 : pk.value >= 100 ? 1.14 : pk.value >= 25 ? 1.04 : 0.94;
        _pos.set(pk.x, pk.y + bob, pk.z);
        _euler.set(0, elapsed * 2.6 + pk.x * 0.3, 0);
        _quat.setFromEuler(_euler);
        _scale.set(s, s, s);
        _m4.compose(_pos, _quat, _scale);
        coinInst.setMatrixAt(cBase + cCount, _m4);
        cCount += 1;
      } else if (pk.kind === 'fuel' && fCount < FUELS_PER_SLOT) {
        const bob = Math.sin(elapsed * 3.0 + pk.x * 0.2) * 0.11;
        const pulse = 0.96 + Math.sin(elapsed * 5.2) * 0.14;
        _pos.set(pk.x, pk.y + bob, pk.z);
        _euler.set(0, Math.sin(elapsed * 1.6) * 0.35, 0);
        _quat.setFromEuler(_euler);
        _scale.set(1, 1, 1);
        _m4.compose(_pos, _quat, _scale);
        fuelInst.setMatrixAt(fBase + fCount, _m4);

        _pos.set(pk.x, pk.y + bob, pk.z - 0.15);
        _quat.identity();
        _scale.set(pulse, pulse, 1);
        _m4.compose(_pos, _quat, _scale);
        fuelHaloInst.setMatrixAt(fBase + fCount, _m4);
        fCount += 1;
      }
    }

    if (cCount < COINS_PER_SLOT) {
      hideRange(coinInst, cBase + cCount, COINS_PER_SLOT - cCount);
    } else {
      coinInst.instanceMatrix.needsUpdate = true;
    }
    if (fCount < FUELS_PER_SLOT) {
      hideRange(fuelInst, fBase + fCount, FUELS_PER_SLOT - fCount);
      hideRange(fuelHaloInst, fBase + fCount, FUELS_PER_SLOT - fCount);
    } else {
      fuelInst.instanceMatrix.needsUpdate = true;
      fuelHaloInst.instanceMatrix.needsUpdate = true;
    }
  }

  function updateMileposts(playerX) {
    let slotCursor = 0;
    for (let i = 0; i < milepostMarkers.length && slotCursor < milepostPool.length; i += 1) {
      const mx = milepostMarkers[i];
      if (mx >= playerX - 42 && mx <= playerX + 165) {
        const mp = milepostPool[slotCursor];
        if (mp.assignedM !== mx) {
          mp.assignedM = mx;
          const nextTex = createMilepostTexture(mx === 12 ? 'MHS PASS' : `${mx} M`, 'SHIHAB 07');
          if (mp.boardMat.map) mp.boardMat.map.dispose();
          mp.boardMat.map = nextTex;
          mp.boardMat.needsUpdate = true;
        }
        const my = getTerrainHeight(mx, activeBiomeId);
        mp.group.position.set(mx, my - 0.15, -3.9);
        mp.group.visible = true;
        slotCursor += 1;
      }
    }
    for (let i = slotCursor; i < milepostPool.length; i += 1) {
      milepostPool[i].group.visible = false;
    }
  }

  function updatePlanarPuddlePlacement(playerX) {
    if (!planarPuddleHandle) return;
    let bestSlot = null;
    let bestScore = Infinity;
    for (let i = 0; i < slots.length; i += 1) {
      const sl = slots[i];
      if (sl.puddleX === null) continue;
      const dx = sl.puddleX - playerX;
      if (dx < -35 || dx > 110) continue;
      const score = dx >= -10 ? dx : Math.abs(dx) + 80;
      if (score < bestScore) {
        bestScore = score;
        bestSlot = sl;
      }
    }
    if (bestSlot && Math.abs(bestSlot.puddleX - activePlanarPuddleX) > 0.5) {
      activePlanarPuddleX = bestSlot.puddleX;
      planarPuddleHandle.mesh.position.set(bestSlot.puddleX, bestSlot.puddleY, 0);
      planarPuddleHandle.setPlaneY(bestSlot.puddleY);
      planarPuddleHandle.mesh.visible = true;
    }
  }

  function update(playerX, dt, elapsed) {
    foliageFactory.updateWind(dt);
    const targetBase = Math.floor(playerX / CHUNK_LEN) - BEHIND_SLOTS;

    if (targetBase !== currentBaseChunk) {
      currentBaseChunk = targetBase;
      const needed = new Set();
      for (let k = 0; k < SLOT_COUNT; k += 1) {
        needed.add(targetBase + k);
      }
      const existing = new Set();
      for (let i = 0; i < slots.length; i += 1) {
        if (needed.has(slots[i].chunkIndex)) {
          existing.add(slots[i].chunkIndex);
        }
      }
      const missing = [];
      for (const ci of needed) {
        if (!existing.has(ci)) missing.push(ci);
      }
      let mCursor = 0;
      for (let i = 0; i < slots.length && mCursor < missing.length; i += 1) {
        if (!needed.has(slots[i].chunkIndex)) {
          rebuildSlot(slots[i], missing[mCursor]);
          mCursor += 1;
        }
      }
    }

    for (let i = 0; i < slots.length; i += 1) {
      syncSlotPickupInstances(slots[i], elapsed);
    }
    updateBackdropMountains(playerX);
    updateMileposts(playerX);
    updatePlanarPuddlePlacement(playerX);
  }

  function getActivePickups() {
    const out = [];
    for (let i = 0; i < slots.length; i += 1) {
      const list = slots[i].pickups;
      for (let j = 0; j < list.length; j += 1) {
        if (!list[j].collected) out.push(list[j]);
      }
    }
    return out;
  }

  function resetRunPickups(startX = 0) {
    currentBaseChunk = -9999;
    lastBackdropCenterX = -99999;
    activePlanarPuddleX = -9999;
    for (let i = 0; i < slots.length; i += 1) {
      slots[i].chunkIndex = -9999;
    }
    update(startX, 0.016, 0);
  }

  function setBiome(nextBiomeId) {
    const resolved = BIOME_CONFIGS[nextBiomeId] ? nextBiomeId : 'alpine-hills';
    activeBiomeId = resolved;
    activeCfg = getBiomeConfig(resolved);

    const splatMat = getSplatMaterial(resolved);
    for (let i = 0; i < slots.length; i += 1) {
      slots[i].terrainMesh.material = splatMat;
    }
    backdropMesh.material = splatMat;

    roadMat.color.setHex(activeCfg.dirtTint);

    const ug = getUndergrowth(resolved);
    grassInst.geometry = ug.grassGeo;
    grassInst.material = ug.grassMat;
    scatterInst.geometry = ug.scatterGeo;
    scatterInst.material = ug.scatterMat;
    rockInst.geometry = ug.rockGeo;
    rockInst.material = ug.rockMat;

    const sp1 = getTreeSpec(activeCfg.treePrimary, 0);
    const sp2 = getTreeSpec(activeCfg.treeSecondary, 1);
    tree1TrunkInst.geometry = sp1.trunkGeo;
    tree1TrunkInst.material = sp1.trunkMat;
    tree1CanopyInst.geometry = sp1.canopyGeo;
    tree1CanopyInst.material = sp1.canopyMat;
    tree2TrunkInst.geometry = sp2.trunkGeo;
    tree2TrunkInst.material = sp2.trunkMat;
    tree2CanopyInst.geometry = sp2.canopyGeo;
    tree2CanopyInst.material = sp2.canopyMat;

    if (planarPuddleHandle && planarPuddleHandle.material?.uniforms?.uWaterColor) {
      planarPuddleHandle.material.uniforms.uWaterColor.value.setHex(activeCfg.waterTint);
    }

    applyMaterialFlags();
    resetRunPickups(0);
    return activeCfg;
  }

  function applyMaterialFlags() {
    const splat = getSplatMaterial(activeBiomeId);
    if (splat.splatUniforms?.uNormalStrength) {
      splat.splatUniforms.uNormalStrength.value = normalsEnabled ? 0.92 : 0.0;
    }
    if (splat.splatUniforms?.uBaseRoughness) {
      splat.splatUniforms.uBaseRoughness.value = roughnessEnabled ? 0.94 : 0.55;
    }
    roadMat.normalScale.set(normalsEnabled ? 1.25 : 0.0, normalsEnabled ? 1.25 : 0.0);
    roadMat.roughness = roughnessEnabled ? 0.96 : 0.42;
    roadMat.envMapIntensity = roughnessEnabled ? 0.36 : 0.25;

    bridgeWoodMat.normalScale.set(normalsEnabled ? 1.1 : 0.0, normalsEnabled ? 1.1 : 0.0);
    bridgeWoodMat.roughness = roughnessEnabled ? 0.86 : 0.45;

    const ug = getUndergrowth(activeBiomeId);
    ug.rockMat.normalScale?.set(normalsEnabled ? 1.0 : 0.0, normalsEnabled ? 1.0 : 0.0);
    ug.grassMat.normalScale?.set(normalsEnabled ? 0.7 : 0.0, normalsEnabled ? 0.7 : 0.0);

    tree1TrunkInst.castShadow = shadowsEnabled;
    tree1CanopyInst.castShadow = shadowsEnabled;
    rockInst.castShadow = shadowsEnabled;
    bridgePlankInst.castShadow = shadowsEnabled;
  }

  function setNoiseEnabled(on) {
    noiseEnabled = Boolean(on);
  }

  function setNormalsEnabled(on) {
    normalsEnabled = Boolean(on);
    applyMaterialFlags();
  }

  function setRoughnessEnabled(on) {
    roughnessEnabled = Boolean(on);
    applyMaterialFlags();
  }

  function setShadowsEnabled(on) {
    shadowsEnabled = Boolean(on);
    applyMaterialFlags();
  }

  function getSurfaceBump(x, z = 0) {
    return getSurfaceBumpAt(x, z, activeBiomeId, noiseEnabled);
  }

  function getRealismStats() {
    return {
      proceduralNoise: true,
      normalMaps: 6,
      roughnessMaps: 6,
      contactAoCount: 1,
      volumetricShafts: 2,
    };
  }

  function dispose() {
    for (let i = 0; i < slots.length; i += 1) {
      slots[i].terrainGeo.dispose();
      slots[i].roadGeo.dispose();
      slots[i].shoulderGeo.dispose();
    }
    backdropGeo.dispose();
    plankGeo.dispose();
    postGeo.dispose();
    coinGeo.dispose();
    coinMat.dispose();
    coinTex.dispose();
    fuelGeo.dispose();
    fuelMat.dispose();
    fuelTex.dispose();
    fuelHaloGeo.dispose();
    fuelHaloMat.dispose();
    fuelHaloTex.dispose();
    roadMat.dispose();
    shoulderMat.dispose();
    bridgeWoodMat.dispose();
    dirtRutsPbr.dispose();
    roadAggregatePbr.dispose();
    woodBridgePbr.dispose();
    for (const m of splatCache.values()) m.dispose();
    for (const u of undergrowthCache.values()) u.dispose();
    foliageFactory.dispose();
  }

  resetRunPickups(0);

  return {
    group,
    get biomeId() {
      return activeBiomeId;
    },
    get biomeConfig() {
      return activeCfg;
    },
    get noise() {
      return getBiomeNoise(activeBiomeId);
    },
    pbrSets: [dirtRutsPbr, roadAggregatePbr, woodBridgePbr],
    foliageFactory,
    getTerrainHeight: (x) => getTerrainHeight(x, activeBiomeId),
    getTerrainSlope: (x) => getTerrainSlope(x, activeBiomeId),
    getSurfaceBump,
    getSurfaceInfo: (x) => getTerrainSurfaceInfo(x, activeBiomeId),
    initPlanarReflections,
    update,
    setBiome,
    resetRunPickups,
    getActivePickups,
    setNoiseEnabled,
    setNormalsEnabled,
    setRoughnessEnabled,
    setShadowsEnabled,
    getRealismStats,
    dispose,
  };
}
