import {
  THREE,
  PerlinNoise2D,
  createBiomeSplatTerrain,
  createBotanicalFoliageFactory,
  createRoadsideUndergrowthAssets,
  createGaussianSobelPBR,
  createGroundedContactAo,
  createVolumetricBeam,
  createPhysicalAutoMaterial,
} from '../../../js/three-realism-suite.js';

export const WORLD_RADIUS = 1800;

export const ISLAND_SPECS = Object.freeze([
  Object.freeze({
    id: 'shihab-caldera',
    name: 'Shihab Caldera',
    x: -440,
    z: -320,
    radius: 420,
    peakHeight: 112,
    ridgeFreq: 0.0068,
    seed: 11,
    hasSam: true,
    lobes: Object.freeze([
      { ox: 110, oz: 75, r: 210, h: 48 },
      { ox: -135, oz: -80, r: 230, h: 58 },
    ]),
  }),
  Object.freeze({
    id: 'amber-ridge',
    name: 'Amber Ridge',
    x: 410,
    z: -305,
    radius: 390,
    peakHeight: 98,
    ridgeFreq: 0.0072,
    seed: 23,
    hasSam: true,
    lobes: Object.freeze([
      { ox: -105, oz: 95, r: 195, h: 42 },
      { ox: 120, oz: -95, r: 215, h: 54 },
    ]),
  }),
  Object.freeze({
    id: 'basalt-spire',
    name: 'Basalt Spire Atoll',
    x: 175,
    z: 365,
    radius: 345,
    peakHeight: 94,
    ridgeFreq: 0.0078,
    seed: 37,
    hasSam: true,
    lobes: Object.freeze([
      { ox: -115, oz: -70, r: 185, h: 38 },
      { ox: 115, oz: 75, r: 175, h: 46 },
    ]),
  }),
  Object.freeze({
    id: 'crimson-cape',
    name: 'Crimson Cape',
    x: -665,
    z: 295,
    radius: 350,
    peakHeight: 88,
    ridgeFreq: 0.0074,
    seed: 51,
    hasSam: true,
    hasLighthouse: true,
    lobes: Object.freeze([
      { ox: 135, oz: -75, r: 190, h: 36 },
    ]),
  }),
  Object.freeze({
    id: 'emerald-cay',
    name: 'Emerald Cay',
    x: 730,
    z: 265,
    radius: 335,
    peakHeight: 86,
    ridgeFreq: 0.0076,
    seed: 67,
    hasSam: true,
    lobes: Object.freeze([
      { ox: -120, oz: -65, r: 175, h: 38 },
    ]),
  }),
  Object.freeze({
    id: 'sunset-volcano',
    name: 'Sunset Caldera Peak',
    x: -440,
    z: -1160,
    radius: 465,
    peakHeight: 168,
    ridgeFreq: 0.0058,
    seed: 89,
    hasSam: false,
    lobes: Object.freeze([
      { ox: -190, oz: 120, r: 220, h: 62 },
      { ox: 185, oz: 95, r: 205, h: 56 },
    ]),
  }),
]);

export const BRIDGE_SPEC = Object.freeze({
  x1: -175,
  x2: 175,
  z: -315,
  deckY: 46,
  towerTopY: 112,
  width: 16,
});

export const CARRIER_SPEC = Object.freeze({
  x: 0,
  y: 0,
  z: 540,
  length: 148,
  beam: 36,
  deckY: 13.5,
  headingRad: 0,
});

const HAS_DOM = typeof document !== 'undefined';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

function seededRand(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createTerrainSampler(seed = 7407) {
  const noise = new PerlinNoise2D(seed);

  function getTerrainHeight(x, z) {
    let maxH = -12.0;
    for (let i = 0; i < ISLAND_SPECS.length; i += 1) {
      const isl = ISLAND_SPECS[i];
      const warp = noise.fbm2D(x * 0.0024 + isl.seed, z * 0.0024 - isl.seed, 3) * 0.22;
      const d = Math.hypot(x - isl.x, z - isl.z) / (isl.radius * (1 + warp));

      if (d < 1.18) {
        const plateau = Math.pow(Math.max(0, 1 - smoothstep(0.05, 1.02, d)), 0.78);
        const crest = Math.pow(Math.max(0, 1 - smoothstep(0.0, 0.78, d)), 1.65);
        const ridge = noise.ridge2D(x * isl.ridgeFreq + isl.seed * 1.7, z * isl.ridgeFreq - isl.seed, 3);
        const roll = noise.fbm2D(x * 0.014 + isl.seed, z * 0.014, 3) * 0.5 + 0.5;
        let h = -8.5 + plateau * (isl.peakHeight * 0.44 + roll * 14) + crest * (isl.peakHeight * 0.52 * (0.45 + ridge * 0.55));
        if (d > 0.82) {
          const cove = smoothstep(1.06, 0.80, d);
          h = Math.max(h, -8.5 + cove * 11.2);
        }
        if (h > maxH) maxH = h;
      }

      if (isl.lobes) {
        for (let k = 0; k < isl.lobes.length; k += 1) {
          const lb = isl.lobes[k];
          const dl = Math.hypot(x - (isl.x + lb.ox), z - (isl.z + lb.oz)) / (lb.r * (1 + warp * 0.7));
          if (dl >= 1.12) continue;
          const lf = Math.pow(Math.max(0, 1 - smoothstep(0.08, 1.02, dl)), 0.9);
          const lh = -8.5 + lf * (lb.h + 10);
          if (lh > maxH) maxH = lh;
        }
      }
    }

    const dxBridge = Math.abs(x);
    const dzBridge = Math.abs(z - BRIDGE_SPEC.z);
    if (dxBridge < 130 && dzBridge < 95) {
      const channelCut = smoothstep(130, 58, dxBridge) * smoothstep(95, 22, dzBridge);
      maxH = maxH * (1 - channelCut) - 10 * channelCut;
    }

    const dCarrier = Math.hypot(x - CARRIER_SPEC.x, z - CARRIER_SPEC.z);
    if (dCarrier < 215) {
      const clearCar = smoothstep(215, 130, dCarrier);
      maxH = maxH * (1 - clearCar) - 12 * clearCar;
    }

    return maxH;
  }

  function getSurfaceBump(x, z) {
    return noise.fbm2D(x * 0.035, z * 0.035, 3) * 0.85;
  }

  function getTerrainNormal(x, z, out = new THREE.Vector3()) {
    const e = 4.5;
    const hL = getTerrainHeight(x - e, z);
    const hR = getTerrainHeight(x + e, z);
    const hD = getTerrainHeight(x, z - e);
    const hU = getTerrainHeight(x, z + e);
    return out.set(hL - hR, 2 * e, hD - hU).normalize();
  }

  return { noise, getTerrainHeight, getSurfaceBump, getTerrainNormal };
}

function createCarrierDeckTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([64, 70, 78, 255]), 1, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#383f49';
  ctx.fillRect(0, 0, 512, 1024);

  for (let i = 0; i < 3200; i += 1) {
    const x = (i * 157) % 512;
    const y = (i * 293) % 1024;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 4, 14);
  }

  ctx.fillStyle = 'rgba(20, 24, 30, 0.42)';
  ctx.fillRect(156, 80, 70, 860);
  ctx.fillRect(284, 80, 70, 860);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 7;
  ctx.strokeRect(22, 18, 468, 988);

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 8;
  ctx.setLineDash([28, 18]);
  ctx.beginPath();
  ctx.moveTo(256, 40);
  ctx.lineTo(256, 984);
  ctx.stroke();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 5;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(118, 980);
  ctx.lineTo(192, 120);
  ctx.moveTo(286, 980);
  ctx.lineTo(358, 120);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 132px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('07', 256, 178);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '800 34px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('CVN-07 SHIHAB', 256, 896);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 6;
  tex.needsUpdate = true;
  return tex;
}

function createSoftCloudWispTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([255, 224, 198, 255]), 1, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 256);

  const puffs = [
    [130, 148, 118, 56, 0.34],
    [220, 122, 148, 72, 0.44],
    [308, 128, 136, 68, 0.42],
    [392, 152, 108, 52, 0.30],
    [262, 104, 112, 58, 0.36],
  ];
  for (let i = 0; i < puffs.length; i += 1) {
    const [cx, cy, rx, ry, a] = puffs[i];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, -rx * 0.2, rx * 0.05, 0, 0, rx);
    g.addColorStop(0, `rgba(255, 232, 206, ${a})`);
    g.addColorStop(0.45, `rgba(246, 184, 152, ${a * 0.72})`);
    g.addColorStop(0.76, `rgba(176, 114, 136, ${a * 0.28})`);
    g.addColorStop(1, 'rgba(130, 92, 128, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

const OCEAN_VERT = `
  attribute float aShore;
  varying vec3 vWorldPos;
  varying float vShore;
  uniform float uTime;
  uniform float uNoiseOn;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    float dist = length(wp.xz);
    float waveFade = 1.0 - smoothstep(1400.0, 3200.0, dist);
    float w1 = sin(wp.x * 0.022 + uTime * 1.15) * cos(wp.z * 0.019 + uTime * 0.85);
    float w2 = sin((wp.x * 0.041 - wp.z * 0.036) + uTime * 1.72);
    wp.y += (w1 * 0.36 + w2 * 0.18) * uNoiseOn * waveFade;
    vWorldPos = wp.xyz;
    vShore = aShore;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const OCEAN_FRAG = `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyHorizon;
  uniform vec3 uSkyZenith;
  uniform float uRoughnessOn;
  uniform float uNoiseOn;
  varying vec3 vWorldPos;
  varying float vShore;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  void main() {
    vec2 p = vWorldPos.xz;
    float t = uTime;
    float n1 = vnoise(p * 0.052 + vec2(t * 0.32, -t * 0.21));
    float n2 = vnoise(p * 0.135 + vec2(-t * 0.45, t * 0.34));
    float n3 = vnoise(p * 0.30 + vec2(t * 0.58, t * 0.42));

    float waveAmp = mix(0.04, 0.28, uNoiseOn);
    vec3 N = normalize(vec3(
      (n1 - 0.5) * waveAmp + (n2 - 0.5) * waveAmp * 0.72,
      1.0,
      (n2 - 0.5) * waveAmp + (n3 - 0.5) * waveAmp * 0.65
    ));

    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = clamp(0.05 + 0.88 * pow(1.0 - ndv, 3.8), 0.0, 1.0);

    vec3 deepSea = vec3(0.025, 0.11, 0.25);
    vec3 midSea = vec3(0.045, 0.21, 0.37);
    vec3 shallowTurq = vec3(0.11, 0.48, 0.55);

    vec3 waterBase = mix(deepSea, midSea, clamp(n1 * 0.62 + 0.22, 0.0, 1.0));
    waterBase = mix(waterBase, shallowTurq, smoothstep(0.10, 0.78, vShore));

    vec3 R = reflect(-V, N);
    vec3 L = normalize(uSunDir);
    float sunAlign = pow(max(dot(normalize(vec3(R.x, 0.0, R.z)), normalize(vec3(L.x, 0.0, L.z))), 0.0), 4.0);
    vec3 coolSky = mix(vec3(0.28, 0.42, 0.64), uSkyZenith, smoothstep(0.0, 0.58, R.y));
    vec3 warmSky = mix(uSkyHorizon, uSkyZenith, smoothstep(-0.02, 0.46, R.y));
    vec3 skyRefl = mix(coolSky, warmSky, clamp(sunAlign * 0.78 + 0.22, 0.0, 1.0));

    float reflStrength = mix(0.12, 0.56, uRoughnessOn);
    vec3 col = mix(waterBase, skyRefl, fresnel * reflStrength);

    vec3 H = normalize(L + V);
    float specBroad = pow(max(dot(N, H), 0.0), 46.0) * 0.65;
    float specTight = pow(max(dot(N, H), 0.0), 240.0) * 2.5;
    col += uSunColor * (specBroad + specTight) * mix(0.12, 1.0, uRoughnessOn);

    float surfBand = smoothstep(0.40, 0.88, vShore);
    float surfWave = sin(vShore * 22.0 - t * 3.0 + n2 * 4.2) * 0.5 + 0.5;
    float foam = surfBand * smoothstep(0.36, 0.84, surfWave * 0.68 + n3 * 0.48);
    float edgeCrest = smoothstep(0.78, 0.98, vShore);
    float foamFinal = clamp(foam * 0.78 + edgeCrest * 0.85, 0.0, 0.95);
    col = mix(col, vec3(0.95, 0.96, 0.95), foamFinal);

    float dist = length(cameraPosition - vWorldPos);
    float horizonFog = smoothstep(1450.0, 5200.0, dist);
    vec3 horizonHaze = mix(vec3(0.72, 0.50, 0.52), uSkyHorizon, 0.62);
    col = mix(col, horizonHaze, horizonFog);

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const PLANAR_OCEAN_VERT = `
  uniform mat4 uReflectMatrix;
  varying vec4 vReflectCoord;
  varying vec3 vWorldPos;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vReflectCoord = uReflectMatrix * wp;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PLANAR_OCEAN_FRAG = `
  uniform float uTime;
  uniform sampler2D uReflectTex;
  uniform float uRealPlanar;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uSkyHorizon;
  uniform vec3 uSkyZenith;
  varying vec4 vReflectCoord;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vec2 centered = vUv * 2.0 - 1.0;
    float radial = length(centered);
    float mask = 1.0 - smoothstep(0.48, 0.96, radial);
    if (mask < 0.01) discard;

    vec2 rip = vec2(
      sin(vWorldPos.x * 0.08 + uTime * 1.9) * 0.008,
      cos(vWorldPos.z * 0.09 - uTime * 1.6) * 0.008
    );

    vec3 N = normalize(vec3(rip.x * 7.5, 1.0, rip.y * 7.5));
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = clamp(0.12 + 0.72 * pow(1.0 - ndv, 3.4), 0.0, 1.0);

    vec3 R = reflect(-V, N);
    vec3 fallbackRef = mix(vec3(0.18, 0.34, 0.52), uSkyZenith, smoothstep(-0.04, 0.52, R.y));
    vec3 reflCol = fallbackRef;

    if (uRealPlanar > 0.5) {
      float invW = 1.0 / max(0.0001, vReflectCoord.w);
      vec2 projUv = clamp(vReflectCoord.xy * invW + rip, vec2(0.004), vec2(0.996));
      vec3 realSample = texture2D(uReflectTex, projUv).rgb;
      reflCol = mix(fallbackRef, realSample, 0.82);
    }

    vec3 L = normalize(uSunDir);
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 170.0) * 1.5;
    vec3 finalCol = mix(vec3(0.04, 0.17, 0.32), reflCol, 0.68) + uSunColor * spec;
    float alpha = mask * clamp(fresnel * 0.44 + (uRealPlanar > 0.5 ? 0.16 : 0.0), 0.0, 0.52);

    gl_FragColor = vec4(finalCol, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createArchipelagoWorld({ sunDir = new THREE.Vector3(-0.56, 0.17, -0.81) } = {}) {
  const group = new THREE.Group();
  group.name = 'archipelago-world';

  const sampler = createTerrainSampler(7407);
  const { noise, getTerrainHeight, getSurfaceBump, getTerrainNormal } = sampler;
  const rand = seededRand(41007);

  const pbrSets = [];
  const trackedMaterials = [];
  const contactAos = [];
  const volumetricShafts = [];
  const samSiteVisuals = [];
  const ringGates = [];

  const terrainSize = 3600;
  const terrainSegs = 200;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI * 0.5);

  const posAttr = terrainGeo.attributes.position;
  const baseHeights = new Float32Array(posAttr.count);
  const flatHeights = new Float32Array(posAttr.count);
  const colors = new Float32Array(posAttr.count * 3);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i += 1) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const h = getTerrainHeight(x, z);
    baseHeights[i] = h;
    flatHeights[i] = h > 0 ? Math.min(h * 0.7, 72) : h;
    posAttr.setY(i, h);
  }
  terrainGeo.computeVertexNormals();
  const normAttr = terrainGeo.attributes.normal;

  for (let i = 0; i < posAttr.count; i += 1) {
    const h = posAttr.getY(i);
    const ny = normAttr.getY(i);
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const nPatch = noise.fbm2D(x * 0.0085, z * 0.0085, 3) * 0.5 + 0.5;

    if (h < 3.6) {
      tmpColor.setRGB(0.84, 0.76, 0.62);
    } else if (ny < 0.70 || h > 106) {
      tmpColor.setRGB(0.58, 0.54, 0.66);
    } else if (h < 34) {
      const t = smoothstep(3.6, 32.0, h);
      tmpColor.setRGB(0.88 + t * 0.22, 0.96 - t * 0.06, 0.56 - t * 0.10);
    } else {
      const autumnMix = clamp(nPatch, 0, 1);
      tmpColor.setRGB(
        1.14 + autumnMix * 0.16,
        0.84 + (1 - autumnMix) * 0.22,
        0.46 + (1 - autumnMix) * 0.12
      );
    }
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const terrainMat = createBiomeSplatTerrain('autumn-uk', {
    size: 512,
    uvScale: 0.026,
    cliffUvScale: 0.024,
    slopeStart: 0.24,
    slopeEnd: 0.54,
    peakHeightStart: 12,
    peakHeightEnd: 96,
    normalStrength: 0.9,
    roughness: 0.94,
    vertexColors: true,
  });

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = false;
  group.add(terrainMesh);

  const horizonRingGeo = new THREE.CylinderGeometry(2850, 3150, 210, 96, 1, true);
  const hPos = horizonRingGeo.attributes.position;
  for (let i = 0; i < hPos.count; i += 1) {
    const y = hPos.getY(i);
    if (y > 0) {
      const ang = Math.atan2(hPos.getZ(i), hPos.getX(i));
      const n1 = Math.sin(ang * 7.0) * 38 + Math.cos(ang * 13.0 + 1.2) * 28 + Math.sin(ang * 23.0) * 16;
      hPos.setY(i, Math.max(12, 82 + n1));
    } else {
      hPos.setY(i, -24);
    }
  }
  horizonRingGeo.computeVertexNormals();
  const horizonRingMat = new THREE.MeshBasicMaterial({
    color: 0xb6767a,
    side: THREE.BackSide,
    fog: true,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const horizonRingMesh = new THREE.Mesh(horizonRingGeo, horizonRingMat);
  horizonRingMesh.position.y = 0;
  group.add(horizonRingMesh);

  const oceanGeo = new THREE.PlaneGeometry(12600, 12600, 176, 176);
  oceanGeo.rotateX(-Math.PI * 0.5);
  const oPos = oceanGeo.attributes.position;
  const shoreMask = new Float32Array(oPos.count);
  for (let i = 0; i < oPos.count; i += 1) {
    const x = oPos.getX(i);
    const z = oPos.getZ(i);
    if (Math.abs(x) < 1950 && Math.abs(z) < 1950) {
      const h = getTerrainHeight(x, z);
      shoreMask[i] = clamp(smoothstep(-8.4, 2.2, h), 0, 1);
    } else {
      shoreMask[i] = 0;
    }
  }
  oceanGeo.setAttribute('aShore', new THREE.BufferAttribute(shoreMask, 1));

  const oceanMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunColor: { value: new THREE.Color(0xffbe6b) },
      uSkyHorizon: { value: new THREE.Color(0xf28d5b) },
      uSkyZenith: { value: new THREE.Color(0x283668) },
      uRoughnessOn: { value: 1.0 },
      uNoiseOn: { value: 1.0 },
    },
    vertexShader: OCEAN_VERT,
    fragmentShader: OCEAN_FRAG,
    side: THREE.FrontSide,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = 0.0;
  oceanMesh.receiveShadow = false;
  oceanMesh.castShadow = false;
  group.add(oceanMesh);

  const planarFallbackTex = new THREE.DataTexture(new Uint8Array([36, 72, 108, 255]), 1, 1);
  planarFallbackTex.needsUpdate = true;

  const planarGeo = new THREE.PlaneGeometry(1550, 1550, 1, 1);
  planarGeo.rotateX(-Math.PI * 0.5);
  const planarMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uReflectTex: { value: planarFallbackTex },
      uReflectMatrix: { value: new THREE.Matrix4() },
      uRealPlanar: { value: 0.0 },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunColor: { value: new THREE.Color(0xffbd70) },
      uSkyHorizon: { value: new THREE.Color(0xf28d5b) },
      uSkyZenith: { value: new THREE.Color(0x26315e) },
    },
    vertexShader: PLANAR_OCEAN_VERT,
    fragmentShader: PLANAR_OCEAN_FRAG,
    transparent: true,
    depthWrite: false,
  });
  const planarMesh = new THREE.Mesh(planarGeo, planarMat);
  planarMesh.position.set(0, 0.18, -40);
  planarMesh.renderOrder = 2;
  group.add(planarMesh);

  const foliageFactory = createBotanicalFoliageFactory({
    size: 512,
    anisotropy: 4,
    windStrength: 0.22,
  });
  const oakSpec = foliageFactory.buildTreeSpec('autumn-oak', { scale: 1.0, seed: 411 });
  const birchSpec = foliageFactory.buildTreeSpec('autumn-birch', { scale: 1.0, seed: 421 });
  const pineSpec = foliageFactory.buildTreeSpec('alpine-pine', { scale: 1.0, seed: 431 });

  const treeBuckets = [
    { spec: oakSpec, matrices: [], colors: [] },
    { spec: birchSpec, matrices: [], colors: [] },
    { spec: pineSpec, matrices: [], colors: [] },
  ];

  const autumnOakColors = [0xf27622, 0xe2531e, 0xf69a28, 0xd8461c, 0xeeab32, 0xe96624];
  const autumnBirchColors = [0xfad244, 0xf6b630, 0xf09628, 0xe8bc36];
  const pineColors = [0x4c6e38, 0x607c3e, 0x3f5e30, 0x708442];
  const palettes = [autumnOakColors, autumnBirchColors, pineColors];

  const _m = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scale = new THREE.Vector3();
  const _euler = new THREE.Euler();
  const _nrm = new THREE.Vector3();
  const _col = new THREE.Color();

  for (let i = 0; i < ISLAND_SPECS.length; i += 1) {
    const isl = ISLAND_SPECS[i];
    const targetTrees = i === 5 ? 520 : 580;
    let placed = 0;
    let attempts = 0;
    while (placed < targetTrees && attempts < targetTrees * 6) {
      attempts += 1;
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * (isl.radius * 1.15);
      const tx = isl.x + Math.cos(a) * r;
      const tz = isl.z + Math.sin(a) * r;
      const ty = getTerrainHeight(tx, tz);
      if (ty < 4.5 || ty > 102) continue;
      getTerrainNormal(tx, tz, _nrm);
      if (_nrm.y < 0.64) continue;

      if (Math.hypot(tx - isl.x, tz - isl.z) < 26 && isl.hasSam) continue;

      const grove = noise.fbm2D(tx * 0.014, tz * 0.014, 2) * 0.5 + 0.5;
      const roll = rand();
      const speciesIdx =
        ty > 74 ? (roll < 0.45 ? 2 : 0) : grove > 0.56 ? (roll < 0.68 ? 0 : 1) : grove > 0.32 ? (roll < 0.62 ? 1 : 0) : 2;
      const sc = 2.6 + rand() * 1.4;
      _pos.set(tx, ty - 1.2, tz);
      _euler.set((rand() - 0.5) * 0.12, rand() * Math.PI * 2, (rand() - 0.5) * 0.12);
      _quat.setFromEuler(_euler);
      _scale.set(sc * 1.35, sc * (0.94 + rand() * 0.24), sc * 1.35);
      _m.compose(_pos, _quat, _scale);

      treeBuckets[speciesIdx].matrices.push(_m.clone());
      const pal = palettes[speciesIdx];
      _col.setHex(pal[Math.floor(rand() * pal.length)]);
      treeBuckets[speciesIdx].colors.push(_col.clone());
      placed += 1;
    }
  }

  for (let b = 0; b < treeBuckets.length; b += 1) {
    const bucket = treeBuckets[b];
    const count = bucket.matrices.length;
    if (count === 0) continue;
    const trunkMesh = new THREE.InstancedMesh(bucket.spec.trunkGeo, bucket.spec.trunkMat, count);
    const canopyMesh = new THREE.InstancedMesh(bucket.spec.canopyGeo, bucket.spec.canopyMat, count);
    trunkMesh.castShadow = false;
    trunkMesh.receiveShadow = true;
    canopyMesh.castShadow = false;
    canopyMesh.receiveShadow = true;

    for (let i = 0; i < count; i += 1) {
      trunkMesh.setMatrixAt(i, bucket.matrices[i]);
      canopyMesh.setMatrixAt(i, bucket.matrices[i]);
      canopyMesh.setColorAt(i, bucket.colors[i]);
    }
    trunkMesh.instanceMatrix.needsUpdate = true;
    canopyMesh.instanceMatrix.needsUpdate = true;
    if (canopyMesh.instanceColor) canopyMesh.instanceColor.needsUpdate = true;
    group.add(trunkMesh, canopyMesh);
  }

  const undergrowth = createRoadsideUndergrowthAssets('autumn-uk', {
    size: 256,
    sharedWindUniforms: foliageFactory.windUniforms,
  });
  const rockMatrices = [];
  for (let i = 0; i < ISLAND_SPECS.length; i += 1) {
    const isl = ISLAND_SPECS[i];
    for (let k = 0; k < 34; k += 1) {
      const a = rand() * Math.PI * 2;
      const r = isl.radius * (0.76 + rand() * 0.28);
      const rx = isl.x + Math.cos(a) * r;
      const rz = isl.z + Math.sin(a) * r;
      const ry = getTerrainHeight(rx, rz);
      if (ry < -1.5 || ry > 22) continue;
      const sc = 3.2 + rand() * 5.8;
      _pos.set(rx, ry - 0.5, rz);
      _euler.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
      _quat.setFromEuler(_euler);
      _scale.set(sc * 1.2, sc * 0.72, sc);
      _m.compose(_pos, _quat, _scale);
      rockMatrices.push(_m.clone());
    }
  }
  if (rockMatrices.length > 0) {
    const rockInst = new THREE.InstancedMesh(undergrowth.rockGeo, undergrowth.rockMat, rockMatrices.length);
    for (let i = 0; i < rockMatrices.length; i += 1) {
      rockInst.setMatrixAt(i, rockMatrices[i]);
    }
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.receiveShadow = true;
    group.add(rockInst);
  }

  const steelPbr = createGaussianSobelPBR({
    preset: 'asphalt-worn',
    size: 256,
    repeatX: 2,
    repeatY: 2,
    normalStrength: 1.15,
  });
  pbrSets.push(steelPbr);

  const bridgeGroup = new THREE.Group();
  const bridgeSteelMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: 0xc24c2e,
    normalMap: steelPbr.normalMap,
    roughnessMap: steelPbr.roughnessMap,
    roughness: 0.36,
    metalness: 0.62,
    clearcoat: 0.65,
    clearcoatRoughness: 0.24,
  });
  trackedMaterials.push({ mat: bridgeSteelMat, normalScale: 0.6, roughness: 0.36, clearcoat: 0.65 });

  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x383e46,
    normalMap: steelPbr.normalMap,
    roughnessMap: steelPbr.roughnessMap,
    roughness: 0.88,
    metalness: 0.08,
  });
  trackedMaterials.push({ mat: roadMat, normalScale: 0.8, roughness: 0.88 });

  const cableMat = new THREE.MeshStandardMaterial({
    color: 0xd6d2c8,
    roughness: 0.45,
    metalness: 0.72,
  });

  const bridgeSpan = BRIDGE_SPEC.x2 - BRIDGE_SPEC.x1;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(bridgeSpan + 110, 3.6, BRIDGE_SPEC.width), roadMat);
  deck.position.set(0, BRIDGE_SPEC.deckY, BRIDGE_SPEC.z);
  deck.receiveShadow = true;
  bridgeGroup.add(deck);

  const girderGeo = new THREE.BoxGeometry(bridgeSpan + 110, 1.8, 1.4);
  const girderN = new THREE.Mesh(girderGeo, bridgeSteelMat);
  girderN.position.set(0, BRIDGE_SPEC.deckY + 1.8, BRIDGE_SPEC.z - BRIDGE_SPEC.width * 0.5);
  const girderS = new THREE.Mesh(girderGeo, bridgeSteelMat);
  girderS.position.set(0, BRIDGE_SPEC.deckY + 1.8, BRIDGE_SPEC.z + BRIDGE_SPEC.width * 0.5);
  bridgeGroup.add(girderN, girderS);

  const towerXs = [-115, 115];
  for (let i = 0; i < towerXs.length; i += 1) {
    const tx = towerXs[i];
    const legGeo = new THREE.BoxGeometry(4.8, BRIDGE_SPEC.towerTopY + 8, 5.2);
    const legN = new THREE.Mesh(legGeo, bridgeSteelMat);
    legN.position.set(tx, (BRIDGE_SPEC.towerTopY - 8) * 0.5, BRIDGE_SPEC.z - 9.5);
    const legS = new THREE.Mesh(legGeo, bridgeSteelMat);
    legS.position.set(tx, (BRIDGE_SPEC.towerTopY - 8) * 0.5, BRIDGE_SPEC.z + 9.5);

    const cross1 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.5, 22), bridgeSteelMat);
    cross1.position.set(tx, BRIDGE_SPEC.towerTopY - 12, BRIDGE_SPEC.z);
    const cross2 = new THREE.Mesh(new THREE.BoxGeometry(4.2, 4.5, 22), bridgeSteelMat);
    cross2.position.set(tx, BRIDGE_SPEC.deckY + 26, BRIDGE_SPEC.z);

    const pierAo = createGroundedContactAo({ wheels: 0, width: 22, length: 34, opacity: 0.55 });
    pierAo.group.position.set(tx, 0.28, BRIDGE_SPEC.z);
    contactAos.push(pierAo);

    bridgeGroup.add(legN, legS, cross1, cross2, pierAo.group);
  }

  for (const sideZ of [-9.2, 9.2]) {
    const pts = [];
    for (let s = 0; s <= 24; s += 1) {
      const t = s / 24;
      const x = -210 + t * 420;
      let y;
      if (Math.abs(x) <= 115) {
        const u = x / 115;
        y = BRIDGE_SPEC.deckY + 7 + u * u * (BRIDGE_SPEC.towerTopY - BRIDGE_SPEC.deckY - 10);
      } else {
        const u = (Math.abs(x) - 115) / 95;
        y = BRIDGE_SPEC.towerTopY - 3 - u * (BRIDGE_SPEC.towerTopY - BRIDGE_SPEC.deckY - 4);
      }
      pts.push(new THREE.Vector3(x, y, BRIDGE_SPEC.z + sideZ));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const cableMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.65, 6, false), cableMat);
    bridgeGroup.add(cableMesh);
  }
  group.add(bridgeGroup);

  const carrierGroup = new THREE.Group();
  carrierGroup.position.set(CARRIER_SPEC.x, CARRIER_SPEC.y, CARRIER_SPEC.z);

  const hullMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: 0x45505e,
    normalMap: steelPbr.normalMap,
    roughnessMap: steelPbr.roughnessMap,
    roughness: 0.48,
    metalness: 0.52,
    clearcoat: 0.35,
    clearcoatRoughness: 0.32,
  });
  trackedMaterials.push({ mat: hullMat, normalScale: 0.65, roughness: 0.48, clearcoat: 0.35 });

  const deckTex = createCarrierDeckTexture();
  const deckMat = new THREE.MeshStandardMaterial({
    map: deckTex,
    normalMap: steelPbr.normalMap,
    roughness: 0.82,
    metalness: 0.12,
  });
  trackedMaterials.push({ mat: deckMat, normalScale: 0.75, roughness: 0.82 });

  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(24, 12, 134), hullMat);
  lowerHull.position.set(0, 4.5, 0);
  lowerHull.receiveShadow = true;

  const flightDeck = new THREE.Mesh(new THREE.BoxGeometry(CARRIER_SPEC.beam, 2.8, CARRIER_SPEC.length), deckMat);
  flightDeck.position.set(0, CARRIER_SPEC.deckY - 1.4, 0);
  flightDeck.receiveShadow = true;

  const islandTower = new THREE.Mesh(new THREE.BoxGeometry(8.5, 19, 26), hullMat);
  islandTower.position.set(14.2, CARRIER_SPEC.deckY + 9.2, 8);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.9, 14, 8), hullMat);
  mast.position.set(14.2, CARRIER_SPEC.deckY + 24, 6);

  const deckGlowMat = new THREE.MeshBasicMaterial({ color: 0xffc857 });
  const beaconL = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 8), deckGlowMat);
  beaconL.position.set(-16.8, CARRIER_SPEC.deckY + 0.8, -68);
  const beaconR = new THREE.Mesh(new THREE.SphereGeometry(0.85, 8, 8), deckGlowMat);
  beaconR.position.set(16.8, CARRIER_SPEC.deckY + 0.8, -68);

  const carrierBeamL = createVolumetricBeam(0xffb854, 48, 8.5, 0.22);
  carrierBeamL.position.set(-15, CARRIER_SPEC.deckY + 2.5, -62);
  carrierBeamL.rotation.x = Math.PI * 0.42;
  const carrierBeamR = createVolumetricBeam(0x52d6ff, 48, 8.5, 0.22);
  carrierBeamR.position.set(15, CARRIER_SPEC.deckY + 2.5, -62);
  carrierBeamR.rotation.x = Math.PI * 0.42;
  volumetricShafts.push(carrierBeamL, carrierBeamR);

  const carrierAo = createGroundedContactAo({
    wheels: 0,
    width: 44,
    length: 160,
    opacity: 0.62,
  });
  carrierAo.group.position.set(0, 0.24, 0);
  contactAos.push(carrierAo);

  carrierGroup.add(lowerHull, flightDeck, islandTower, mast, beaconL, beaconR, carrierBeamL, carrierBeamR, carrierAo.group);
  group.add(carrierGroup);

  const samBaseMat = new THREE.MeshStandardMaterial({
    color: 0x5c626c,
    normalMap: steelPbr.normalMap,
    roughness: 0.85,
    metalness: 0.12,
  });
  const domeMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: 0xd9dde2,
    roughness: 0.34,
    metalness: 0.18,
    clearcoat: 0.65,
  });
  const launcherMat = new THREE.MeshStandardMaterial({ color: 0x3b4838, roughness: 0.64, metalness: 0.38 });
  const radarBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff4d4f });

  const samSitesData = [];
  for (let i = 0; i < ISLAND_SPECS.length; i += 1) {
    const isl = ISLAND_SPECS[i];
    if (!isl.hasSam) continue;
    const sx = isl.x + (i % 2 === 0 ? 34 : -30);
    const sz = isl.z + (i % 2 === 0 ? -24 : 26);
    const sy = Math.max(12, getTerrainHeight(sx, sz));

    const samRoot = new THREE.Group();
    samRoot.position.set(sx, sy, sz);

    const pad = new THREE.Mesh(new THREE.CylinderGeometry(16, 19, 3.2, 12), samBaseMat);
    pad.position.y = 1.0;

    const dome = new THREE.Mesh(new THREE.SphereGeometry(7.2, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), domeMat);
    dome.position.set(-4.5, 2.4, 0);

    const turret = new THREE.Group();
    turret.position.set(6.5, 3.6, 2.2);
    const rack = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, 6.2), launcherMat);
    rack.rotation.x = -0.42;
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.95, 8, 8), radarBeaconMat);
    beacon.position.set(0, 3.6, 0);
    turret.add(rack, beacon);

    const samAo = createGroundedContactAo({ wheels: 0, width: 34, length: 34, opacity: 0.55 });
    samAo.group.position.set(0, 0.35, 0);
    contactAos.push(samAo);

    samRoot.add(pad, dome, turret, samAo.group);
    group.add(samRoot);

    const samId = `sam-${i + 1}`;
    samSiteVisuals.push({ id: samId, root: samRoot, dome, turret, beacon });
    samSitesData.push({ id: samId, name: `${isl.name} SAM`, x: sx, y: sy + 5.5, z: sz });

    if (isl.hasLighthouse) {
      const lx = isl.x + 128;
      const lz = isl.z - 92;
      const ly = Math.max(4, getTerrainHeight(lx, lz));
      const lh = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 5.4, 34, 12), domeMat);
      lh.position.set(lx, ly + 16, lz);
      const lhBeam = createVolumetricBeam(0xffdf88, 125, 22, 0.24);
      lhBeam.position.set(lx, ly + 33, lz);
      lhBeam.rotation.x = Math.PI * 0.48;
      volumetricShafts.push(lhBeam);
      group.add(lh, lhBeam);
    }
  }

  const highWispGroup = new THREE.Group();
  const wispTex = createSoftCloudWispTexture();
  const wispGeo = new THREE.PlaneGeometry(1, 0.5);
  const wispMat = new THREE.MeshBasicMaterial({
    map: wispTex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const wispCount = 34;
  const wispInst = new THREE.InstancedMesh(wispGeo, wispMat, wispCount);
  for (let i = 0; i < wispCount; i += 1) {
    const a = (i / wispCount) * Math.PI * 2 + rand() * 0.25;
    const dist = 1650 + rand() * 1450;
    const cx = Math.cos(a) * dist;
    const cz = Math.sin(a) * dist;
    const cy = 580 + rand() * 340;
    const sc = 420 + rand() * 360;
    _pos.set(cx, cy, cz);
    _euler.set(0, -a - Math.PI * 0.5, (rand() - 0.5) * 0.08);
    _quat.setFromEuler(_euler);
    _scale.set(sc, sc * (0.72 + rand() * 0.3), 1);
    _m.compose(_pos, _quat, _scale);
    wispInst.setMatrixAt(i, _m);
  }
  wispInst.instanceMatrix.needsUpdate = true;
  highWispGroup.add(wispInst);
  group.add(highWispGroup);

  const ringCoords = [
    { x: 0, y: 58, z: 220, yaw: 0 },
    { x: 0, y: 31, z: -315, yaw: 0 },
    { x: -165, y: 74, z: -560, yaw: 0.52 },
    { x: -450, y: 122, z: -520, yaw: 1.35 },
    { x: -640, y: 88, z: -180, yaw: 2.35 },
    { x: -620, y: 72, z: 165, yaw: 2.9 },
    { x: -340, y: 66, z: 460, yaw: 3.9 },
    { x: 95, y: 92, z: 430, yaw: 4.5 },
    { x: 470, y: 74, z: 330, yaw: 5.1 },
    { x: 650, y: 82, z: -40, yaw: 5.95 },
    { x: 420, y: 96, z: -420, yaw: 0.65 },
    { x: 85, y: 64, z: -680, yaw: 1.55 },
  ];

  const ringGroup = new THREE.Group();
  ringGroup.visible = false;
  const ringTorusGeo = new THREE.TorusGeometry(28, 1.55, 10, 32);
  const ringInnerGeo = new THREE.TorusGeometry(23.5, 0.55, 8, 28);
  const ringActiveMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const ringNextMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const ringClearedMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.32 });

  const ringsData = [];
  for (let i = 0; i < ringCoords.length; i += 1) {
    const rc = ringCoords[i];
    const groundY = getTerrainHeight(rc.x, rc.z);
    const y = Math.max(rc.y, groundY + 26);
    const holder = new THREE.Group();
    holder.position.set(rc.x, y, rc.z);
    holder.rotation.y = rc.yaw;

    const outer = new THREE.Mesh(ringTorusGeo, i === 0 ? ringActiveMat : ringNextMat);
    const inner = new THREE.Mesh(ringInnerGeo, ringNextMat);
    holder.add(outer, inner);
    ringGroup.add(holder);

    ringGates.push({ holder, outer, inner });
    ringsData.push({ id: i, x: rc.x, y, z: rc.z, radius: 32, cleared: false });
  }
  group.add(ringGroup);

  function initPlanarReflections(planarManager) {
    if (!planarManager) return null;
    return planarManager.addReflector({
      id: 'archipelago-sound-planar',
      meshOrGeo: planarMesh,
      width: 1550,
      height: 1550,
      planeY: 0.18,
      isLargeWater: true,
      forwardRange: 2200,
      backRange: 1800,
    });
  }

  let noiseEnabled = true;

  function setWorldFx({
    noise: noiseOn = true,
    normals = true,
    roughness = true,
    hdri = true,
    shadows = true,
    planar = true,
    particles = true,
  } = {}) {
    if (Boolean(noiseOn) !== noiseEnabled) {
      noiseEnabled = Boolean(noiseOn);
      const src = noiseEnabled ? baseHeights : flatHeights;
      for (let i = 0; i < posAttr.count; i += 1) {
        posAttr.setY(i, src[i]);
      }
      posAttr.needsUpdate = true;
      terrainGeo.computeVertexNormals();
    }

    oceanMat.uniforms.uNoiseOn.value = noiseOn ? 1.0 : 0.0;
    oceanMat.uniforms.uRoughnessOn.value = roughness ? 1.0 : 0.0;

    if (terrainMat.splatUniforms) {
      terrainMat.splatUniforms.uNormalStrength.value = normals ? 0.9 : 0.0;
      terrainMat.splatUniforms.uBaseRoughness.value = roughness ? 0.94 : 0.98;
    }

    for (let i = 0; i < trackedMaterials.length; i += 1) {
      const item = trackedMaterials[i];
      if (item.mat.normalScale) {
        item.mat.normalScale.set(normals ? item.normalScale : 0, normals ? item.normalScale : 0);
      }
      if (item.roughness !== undefined) {
        item.mat.roughness = roughness ? item.roughness : 0.92;
      }
      if (item.clearcoat !== undefined && 'clearcoat' in item.mat) {
        item.mat.clearcoat = roughness ? item.clearcoat : 0.0;
      }
    }

    highWispGroup.visible = Boolean(hdri);
    horizonRingMesh.visible = Boolean(hdri);
    planarMesh.visible = Boolean(planar);

    for (let i = 0; i < contactAos.length; i += 1) {
      contactAos[i].setVisible(Boolean(shadows));
    }
    for (let i = 0; i < volumetricShafts.length; i += 1) {
      volumetricShafts[i].visible = Boolean(hdri && particles);
    }
  }

  function syncRings(mode, activeRingIdx, clearedFlags, time) {
    const show = mode === 'rings';
    ringGroup.visible = show;
    if (!show) return;
    for (let i = 0; i < ringGates.length; i += 1) {
      const g = ringGates[i];
      const cleared = Boolean(clearedFlags && clearedFlags[i]);
      const isCurrent = i === activeRingIdx;
      g.outer.material = cleared ? ringClearedMat : isCurrent ? ringActiveMat : ringNextMat;
      g.inner.material = cleared ? ringClearedMat : isCurrent ? ringActiveMat : ringNextMat;
      const pulse = isCurrent ? 1 + Math.sin(time * 5.2) * 0.07 : 1.0;
      g.holder.scale.setScalar(pulse);
      g.inner.rotation.z = time * (isCurrent ? 1.8 : 0.6);
    }
  }

  function syncSamSites(simSamStates, time) {
    for (let i = 0; i < samSiteVisuals.length; i += 1) {
      const vis = samSiteVisuals[i];
      const st = simSamStates && simSamStates[i];
      const alive = !st || st.alive;
      vis.turret.visible = alive;
      vis.dome.scale.y = alive ? 1.0 : 0.32;
      if (alive) {
        vis.turret.rotation.y = time * 1.15 + i * 1.3;
      }
    }
  }

  function update(dt, elapsed) {
    oceanMat.uniforms.uTime.value = elapsed;
    planarMat.uniforms.uTime.value = elapsed;
    foliageFactory.updateWind(dt);
    for (let i = 0; i < volumetricShafts.length; i += 1) {
      if (i === 2) {
        volumetricShafts[i].rotation.y = elapsed * 0.65;
      }
    }
  }

  function getRealismStats() {
    return {
      proceduralNoise: true,
      normalMaps: 5,
      roughnessMaps: 5,
      contactAoCount: contactAos.length,
      volumetricShafts: volumetricShafts.length,
    };
  }

  return {
    group,
    noise,
    islands: ISLAND_SPECS,
    bridge: BRIDGE_SPEC,
    carrier: CARRIER_SPEC,
    samSites: samSitesData,
    rings: ringsData,
    pbrSets,
    foliageFactory,
    getTerrainHeight,
    getSurfaceBump,
    getTerrainNormal,
    initPlanarReflections,
    setWorldFx,
    syncRings,
    syncSamSites,
    update,
    getRealismStats,
  };
}
