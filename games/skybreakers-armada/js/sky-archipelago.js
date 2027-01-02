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
  createEmissiveHalo,
} from '../../../js/three-realism-suite.js';
import { getSharedRivetedPBR, getHazardStripeTexture } from './warplanes.js';

export const ARENA_RADIUS = 560;
export const CEILING_Y = 158;
export const FLOOR_Y = 6.5;

export const SKY_ISLANDS = Object.freeze([
  Object.freeze({ id: 'mhs-skydock', name: 'MHS SKY-DOCK 07', x: 0, y: 42, z: -150, radius: 34, depth: 34, towerH: 34, hasSign: true, hasTurbine: true, hasBalloon: true, seed: 101 }),
  Object.freeze({ id: 'spire-west', name: 'IRON SPIRE WEST', x: -128, y: 54, z: -118, radius: 28, depth: 30, towerH: 28, hasTurbine: true, hasBalloon: false, seed: 202 }),
  Object.freeze({ id: 'spire-east', name: 'FORGE CITADEL EAST', x: 132, y: 48, z: -112, radius: 30, depth: 32, towerH: 30, hasTurbine: true, hasBalloon: true, seed: 303 }),
  Object.freeze({ id: 'bastion-nw', name: 'VALKYRIE BASTION', x: -245, y: 74, z: -225, radius: 32, depth: 36, towerH: 32, hasTurbine: false, hasBalloon: true, seed: 404 }),
  Object.freeze({ id: 'bastion-ne', name: 'AETHER FOUNDRY', x: 248, y: 68, z: -235, radius: 31, depth: 34, towerH: 30, hasTurbine: true, hasBalloon: false, seed: 505 }),
  Object.freeze({ id: 'watch-north', name: 'ZENITH RELAY', x: -18, y: 86, z: -340, radius: 36, depth: 40, towerH: 36, hasTurbine: true, hasBalloon: true, seed: 606 }),
  Object.freeze({ id: 'dock-flank-l', name: 'WEST HARBOR CRAG', x: -232, y: 34, z: 32, radius: 26, depth: 26, towerH: 24, hasTurbine: false, hasBalloon: false, seed: 707 }),
  Object.freeze({ id: 'dock-flank-r', name: 'EAST HARBOR CRAG', x: 236, y: 38, z: 42, radius: 27, depth: 27, towerH: 25, hasTurbine: true, hasBalloon: false, seed: 808 }),
  Object.freeze({ id: 'outpost-sw', name: 'CORSAIR OUTPOST', x: -165, y: 62, z: 210, radius: 29, depth: 32, towerH: 26, hasTurbine: false, hasBalloon: true, seed: 909 }),
  Object.freeze({ id: 'outpost-se', name: 'COPPER BATTERY', x: 174, y: 58, z: 215, radius: 29, depth: 31, towerH: 28, hasTurbine: false, hasBalloon: false, seed: 1010 }),
  Object.freeze({ id: 'crown-south', name: 'SOUTH BEACON KEEP', x: 8, y: 46, z: 310, radius: 32, depth: 32, towerH: 30, hasTurbine: true, hasBalloon: false, seed: 1111 }),
  Object.freeze({ id: 'high-aerie', name: 'SOLARIS AERIE', x: 345, y: 90, z: -62, radius: 30, depth: 35, towerH: 28, hasTurbine: false, hasBalloon: true, seed: 1212 }),
]);

export const DESTRUCTIBLE_SPECS = Object.freeze([
  Object.freeze({ id: 'radar-01', kind: 'radar', label: 'RADAR DISH', islandIndex: 0, ox: -14, oy: 18, oz: -8, hp: 42, score: 120, radius: 7.5 }),
  Object.freeze({ id: 'radar-02', kind: 'radar', label: 'RADAR DISH', islandIndex: 1, ox: 8, oy: 15, oz: 6, hp: 42, score: 120, radius: 7.5 }),
  Object.freeze({ id: 'radar-03', kind: 'radar', label: 'RADAR DISH', islandIndex: 2, ox: -10, oy: 16, oz: -6, hp: 42, score: 120, radius: 7.5 }),
  Object.freeze({ id: 'radar-04', kind: 'radar', label: 'RADAR DISH', islandIndex: 5, ox: 12, oy: 19, oz: 10, hp: 46, score: 130, radius: 7.5 }),
  Object.freeze({ id: 'radar-05', kind: 'radar', label: 'RADAR DISH', islandIndex: 8, ox: -8, oy: 14, oz: 8, hp: 42, score: 120, radius: 7.5 }),
  Object.freeze({ id: 'radar-06', kind: 'radar', label: 'RADAR DISH', islandIndex: 11, ox: 6, oy: 15, oz: -8, hp: 46, score: 130, radius: 7.5 }),

  Object.freeze({ id: 'flak-01', kind: 'flak', label: 'FLAK TURRET', islandIndex: 0, ox: 15, oy: 12, oz: 10, hp: 54, score: 150, radius: 6.8 }),
  Object.freeze({ id: 'flak-02', kind: 'flak', label: 'FLAK TURRET', islandIndex: 3, ox: 10, oy: 14, oz: 12, hp: 54, score: 150, radius: 6.8 }),
  Object.freeze({ id: 'flak-03', kind: 'flak', label: 'FLAK TURRET', islandIndex: 4, ox: -12, oy: 14, oz: 10, hp: 54, score: 150, radius: 6.8 }),
  Object.freeze({ id: 'flak-04', kind: 'flak', label: 'FLAK TURRET', islandIndex: 6, ox: 10, oy: 11, oz: -8, hp: 50, score: 150, radius: 6.8 }),
  Object.freeze({ id: 'flak-05', kind: 'flak', label: 'FLAK TURRET', islandIndex: 7, ox: -10, oy: 12, oz: -8, hp: 50, score: 150, radius: 6.8 }),
  Object.freeze({ id: 'flak-06', kind: 'flak', label: 'FLAK TURRET', islandIndex: 10, ox: 12, oy: 13, oz: -10, hp: 54, score: 150, radius: 6.8 }),

  Object.freeze({ id: 'silo-01', kind: 'silo', label: 'FUEL SILO', islandIndex: 1, ox: -12, oy: 9, oz: -6, hp: 32, score: 90, radius: 6.2 }),
  Object.freeze({ id: 'silo-02', kind: 'silo', label: 'FUEL SILO', islandIndex: 2, ox: 12, oy: 9, oz: 8, hp: 32, score: 90, radius: 6.2 }),
  Object.freeze({ id: 'silo-03', kind: 'silo', label: 'FUEL SILO', islandIndex: 3, ox: -12, oy: 10, oz: -8, hp: 34, score: 90, radius: 6.2 }),
  Object.freeze({ id: 'silo-04', kind: 'silo', label: 'FUEL SILO', islandIndex: 4, ox: 11, oy: 10, oz: -8, hp: 34, score: 90, radius: 6.2 }),
  Object.freeze({ id: 'silo-05', kind: 'silo', label: 'FUEL SILO', islandIndex: 9, ox: -10, oy: 9, oz: -6, hp: 32, score: 90, radius: 6.2 }),
  Object.freeze({ id: 'silo-06', kind: 'silo', label: 'FUEL SILO', islandIndex: 10, ox: -12, oy: 10, oz: 8, hp: 34, score: 90, radius: 6.2 }),

  Object.freeze({ id: 'mine-01', kind: 'mine', label: 'SKY MINE', x: -64, y: 48, z: -122, hp: 18, score: 60, radius: 5.5 }),
  Object.freeze({ id: 'mine-02', kind: 'mine', label: 'SKY MINE', x: 68, y: 52, z: -128, hp: 18, score: 60, radius: 5.5 }),
  Object.freeze({ id: 'mine-03', kind: 'mine', label: 'SKY MINE', x: -162, y: 60, z: -175, hp: 18, score: 60, radius: 5.5 }),
  Object.freeze({ id: 'mine-04', kind: 'mine', label: 'SKY MINE', x: 168, y: 56, z: -182, hp: 18, score: 60, radius: 5.5 }),
  Object.freeze({ id: 'mine-05', kind: 'mine', label: 'SKY MINE', x: -94, y: 44, z: 96, hp: 18, score: 60, radius: 5.5 }),
  Object.freeze({ id: 'mine-06', kind: 'mine', label: 'SKY MINE', x: 98, y: 46, z: 108, hp: 18, score: 60, radius: 5.5 }),
]);

export function resolveDestructibleWorldPos(spec) {
  if (spec.islandIndex !== undefined) {
    const isl = SKY_ISLANDS[spec.islandIndex];
    return {
      x: isl.x + spec.ox,
      y: isl.y + spec.oy,
      z: isl.z + spec.oz,
    };
  }
  return { x: spec.x, y: spec.y, z: spec.z };
}

const HAS_DOM = typeof document !== 'undefined';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function createSafeHalo(color, scale, opacity) {
  if (HAS_DOM) return createEmissiveHalo(color, scale, opacity);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ color, transparent: true, opacity }));
  sp.scale.set(scale, scale, 1);
  return sp;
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

function createSkyDockSignTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([36, 44, 54, 255]), 1, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#1b222c';
  ctx.fillRect(0, 0, 512, 192);

  ctx.fillStyle = '#f0b818';
  ctx.fillRect(0, 0, 512, 20);
  ctx.fillRect(0, 172, 512, 20);

  ctx.fillStyle = '#181c22';
  for (let x = -24; x < 540; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 18, 0);
    ctx.lineTo(x + 4, 20);
    ctx.lineTo(x - 14, 20);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, 172);
    ctx.lineTo(x + 18, 172);
    ctx.lineTo(x + 4, 192);
    ctx.lineTo(x - 14, 192);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = '#d4a144';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 26, 492, 140);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 56px "Bahnschrift", "Impact", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MHS SKY-DOCK 07', 256, 84);

  ctx.fillStyle = '#38e8ff';
  ctx.font = '800 24px "Bahnschrift", sans-serif';
  ctx.fillText('ARMADA AIRSHIP COMMAND · SHIHAB', 256, 136);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 6;
  tex.needsUpdate = true;
  return tex;
}

function createSunsetCloudWispTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([255, 220, 188, 255]), 1, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 256);

  const bellyPuffs = [
    [136, 178, 108, 46, 0.56],
    [224, 172, 134, 54, 0.64],
    [318, 176, 128, 52, 0.6],
    [396, 184, 96, 42, 0.48],
  ];
  for (let i = 0; i < bellyPuffs.length; i += 1) {
    const [cx, cy, rx, ry, a] = bellyPuffs[i];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
    g.addColorStop(0, `rgba(98, 78, 132, ${a})`);
    g.addColorStop(0.58, `rgba(136, 92, 138, ${a * 0.66})`);
    g.addColorStop(1, 'rgba(136, 92, 138, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const litPuffs = [
    [122, 146, 102, 56, 0.78],
    [194, 114, 116, 72, 0.88],
    [264, 96, 112, 74, 0.92],
    [334, 116, 118, 70, 0.86],
    [402, 148, 96, 52, 0.74],
  ];
  for (let i = 0; i < litPuffs.length; i += 1) {
    const [cx, cy, rx, ry, a] = litPuffs[i];
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(-rx * 0.14, -rx * 0.34, rx * 0.05, 0, 0, rx);
    g.addColorStop(0, `rgba(255, 244, 212, ${a})`);
    g.addColorStop(0.38, `rgba(255, 206, 152, ${a * 0.86})`);
    g.addColorStop(0.72, `rgba(232, 146, 118, ${a * 0.44})`);
    g.addColorStop(1, 'rgba(186, 112, 128, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function mergeGeos(list) {
  let totalVerts = 0;
  let totalIdx = 0;
  const items = [];
  for (let i = 0; i < list.length; i += 1) {
    const g = list[i];
    if (!g.attributes.normal) g.computeVertexNormals();
    const vCount = g.attributes.position.count;
    const iCount = g.index ? g.index.count : vCount;
    items.push({ g, vCount, iCount });
    totalVerts += vCount;
    totalIdx += iCount;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new (totalVerts > 65535 ? Uint32Array : Uint16Array)(totalIdx);
  let vOff = 0;
  let iOff = 0;
  for (let k = 0; k < items.length; k += 1) {
    const { g, vCount, iCount } = items[k];
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    for (let v = 0; v < vCount; v += 1) {
      const p3 = (vOff + v) * 3;
      const u2 = (vOff + v) * 2;
      positions[p3] = p.getX(v);
      positions[p3 + 1] = p.getY(v);
      positions[p3 + 2] = p.getZ(v);
      normals[p3] = n.getX(v);
      normals[p3 + 1] = n.getY(v);
      normals[p3 + 2] = n.getZ(v);
      uvs[u2] = u ? u.getX(v) : 0;
      uvs[u2 + 1] = u ? u.getY(v) : 0;
    }
    if (g.index) {
      const arr = g.index.array;
      for (let j = 0; j < iCount; j += 1) indices[iOff + j] = arr[j] + vOff;
    } else {
      for (let j = 0; j < iCount; j += 1) indices[iOff + j] = vOff + j;
    }
    vOff += vCount;
    iOff += iCount;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.computeBoundingSphere();
  return out;
}

function buildFloatingIslandRockGeo(isl, noise) {
  const geo = new THREE.CylinderGeometry(isl.radius, 2.2, isl.depth, 20, 9, false);
  geo.translate(0, -isl.depth * 0.5, 0);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const depthT = clamp(-y / Math.max(1, isl.depth), 0, 1);
    const rad = Math.hypot(x, z);
    const ang = Math.atan2(z, x);

    if (depthT < 0.04) {
      const rim = clamp(rad / isl.radius, 0, 1);
      const terraceBump = noise.fbm2D((x + isl.x) * 0.045, (z + isl.z) * 0.045, 3) * 2.2;
      y += terraceBump * (0.4 + 0.6 * rim);
    } else {
      const taper = Math.pow(1 - depthT, 0.78);
      const crag =
        noise.ridge2D(Math.cos(ang) * 1.9 + isl.seed, depthT * 2.8 + Math.sin(ang) * 1.9, 3) * 0.36 +
        noise.fbm2D((x + isl.x) * 0.032, (z + isl.z) * 0.032 + depthT * 1.4, 3) * 0.24;
      const targetR = isl.radius * taper * (0.82 + crag);
      if (rad > 0.01) {
        x = (x / rad) * targetR;
        z = (z / rad) * targetR;
      }
      if (depthT > 0.88) {
        y -= noise.ridge2D(isl.seed * 0.7, ang, 2) * 4.5;
      }
    }

    pos.setXYZ(i, x + isl.x, y + isl.y, z + isl.z);
  }
  geo.computeVertexNormals();
  return geo;
}

const OCEAN_VERT = `
  varying vec3 vWorldPos;
  uniform float uTime;
  uniform float uNoiseOn;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    float dist = length(wp.xz);
    float fade = 1.0 - smoothstep(1050.0, 2600.0, dist);
    float w1 = sin(wp.x * 0.026 + uTime * 1.35) * cos(wp.z * 0.022 + uTime * 1.05);
    float w2 = sin((wp.x * 0.048 - wp.z * 0.042) + uTime * 1.9);
    wp.y += (w1 * 0.14 + w2 * 0.06) * uNoiseOn * fade;
    vWorldPos = wp.xyz;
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

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec2 p = vWorldPos.xz;
    float t = uTime;
    float n1 = vnoise(p * 0.056 + vec2(t * 0.36, -t * 0.24));
    float n2 = vnoise(p * 0.145 + vec2(-t * 0.48, t * 0.38));
    float n3 = vnoise(p * 0.32 + vec2(t * 0.62, t * 0.46));

    float amp = mix(0.04, 0.30, uNoiseOn);
    vec3 N = normalize(vec3(
      (n1 - 0.5) * amp + (n2 - 0.5) * amp * 0.72,
      1.0,
      (n2 - 0.5) * amp + (n3 - 0.5) * amp * 0.64
    ));

    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = clamp(0.04 + 0.76 * pow(1.0 - ndv, 3.8), 0.0, 1.0);

    vec3 deepTeal = vec3(0.015, 0.15, 0.25);
    vec3 midEmerald = vec3(0.028, 0.28, 0.37);
    vec3 brightTurq = vec3(0.06, 0.41, 0.46);

    vec3 waterBase = mix(deepTeal, midEmerald, clamp(n1 * 0.68 + 0.2, 0.0, 1.0));
    waterBase = mix(waterBase, brightTurq, smoothstep(0.54, 0.88, n2) * 0.46);

    float waveCrest = smoothstep(0.75, 0.92, n1 * 0.44 + n2 * 0.40 + n3 * 0.26) * uNoiseOn;
    waterBase = mix(waterBase, vec3(0.84, 0.94, 0.96), waveCrest * 0.32);

    vec3 R = reflect(-V, N);
    vec3 L = normalize(uSunDir);
    float sunAlign = pow(max(dot(normalize(vec3(R.x, 0.0, R.z)), normalize(vec3(L.x, 0.0, L.z))), 0.0), 3.4);
    vec3 coolSky = mix(vec3(0.14, 0.34, 0.56), uSkyZenith, smoothstep(0.0, 0.56, R.y));
    vec3 warmSky = mix(uSkyHorizon, uSkyZenith, smoothstep(-0.02, 0.46, R.y));
    vec3 skyRefl = mix(coolSky, warmSky, clamp(sunAlign * 0.76 + 0.18, 0.0, 1.0));

    float reflGain = mix(0.12, 0.46, uRoughnessOn);
    vec3 col = mix(waterBase, skyRefl, fresnel * reflGain);

    vec3 H = normalize(L + V);
    float specBroad = pow(max(dot(N, H), 0.0), 48.0) * 0.64;
    float specTight = pow(max(dot(N, H), 0.0), 210.0) * 2.2;
    col += uSunColor * (specBroad + specTight) * mix(0.12, 1.0, uRoughnessOn);

    float dist = length(cameraPosition - vWorldPos);
    float horizonFog = smoothstep(1150.0, 3600.0, dist);
    vec3 horizonHaze = mix(vec3(0.74, 0.56, 0.52), uSkyHorizon, 0.56);
    col = mix(col, horizonHaze, horizonFog);

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const PLANAR_WATER_VERT = `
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

const PLANAR_WATER_FRAG = `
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
    float rDist = length(centered);
    float edgeFade = 1.0 - smoothstep(0.18, 0.84, rDist);
    float mask = edgeFade * edgeFade * edgeFade;
    if (mask <= 0.001) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, 0.0);
      return;
    }

    vec2 rip = vec2(
      sin(vWorldPos.x * 0.08 + uTime * 1.9) * 0.006,
      cos(vWorldPos.z * 0.09 - uTime * 1.6) * 0.006
    );

    vec3 N = normalize(vec3(rip.x * 6.5, 1.0, rip.y * 6.5));
    vec3 V = normalize(cameraPosition - vWorldPos);
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = clamp(0.08 + 0.62 * pow(1.0 - ndv, 3.6), 0.0, 1.0);

    vec3 R = reflect(-V, N);
    vec3 fallbackRef = mix(vec3(0.06, 0.25, 0.38), uSkyZenith, smoothstep(-0.04, 0.52, R.y));
    vec3 reflCol = fallbackRef;

    if (uRealPlanar > 0.5 && vReflectCoord.w > 0.05) {
      float invW = 1.0 / max(0.0001, vReflectCoord.w);
      vec2 rawUv = vReflectCoord.xy * invW + rip;
      vec2 projUv = clamp(rawUv, vec2(0.005), vec2(0.995));
      float uvSafe =
        smoothstep(0.01, 0.14, rawUv.x) *
        smoothstep(0.99, 0.86, rawUv.x) *
        smoothstep(0.01, 0.14, rawUv.y) *
        smoothstep(0.99, 0.86, rawUv.y);
      vec3 realSample = texture2D(uReflectTex, projUv).rgb;
      reflCol = mix(fallbackRef, realSample, 0.74 * uvSafe);
    }

    vec3 L = normalize(uSunDir);
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 150.0) * 1.25;
    vec3 finalCol = mix(vec3(0.022, 0.21, 0.31), reflCol, 0.58) + uSunColor * spec;
    float alpha = mask * clamp(fresnel * 0.32 + (uRealPlanar > 0.5 ? 0.12 : 0.0), 0.0, 0.38);

    gl_FragColor = vec4(finalCol, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSkyArchipelagoWorld({ sunDir = new THREE.Vector3(-0.48, 0.24, -0.84) } = {}) {
  const group = new THREE.Group();
  group.name = 'skybreakers-archipelago';

  const noise = new PerlinNoise2D(46007);
  const rand = seededRand(46707);

  const rivetPbr = getSharedRivetedPBR();
  const hazardTex = getHazardStripeTexture();
  const concretePbr = createGaussianSobelPBR({
    preset: 'sandstone',
    size: 256,
    repeatX: 2,
    repeatY: 2,
    normalStrength: 1.25,
    seed: 4619,
  });

  const pbrSets = [rivetPbr, concretePbr];
  const trackedMaterials = [];
  const contactAos = [];
  const volumetricShafts = [];
  const turbineRotors = [];
  const balloons = [];
  const hoverHalos = [];
  const destructibleVisuals = [];

  function trackMat(mat, normalScale = 0.8, roughness = 0.42, clearcoat = 0.0) {
    trackedMaterials.push({ mat, normalScale, roughness, clearcoat });
    return mat;
  }

  const splatTerrainMat = createBiomeSplatTerrain('california', {
    size: 512,
    uvScale: 0.042,
    cliffUvScale: 0.038,
    slopeStart: 0.26,
    slopeEnd: 0.56,
    peakHeightStart: 24,
    peakHeightEnd: 92,
    normalStrength: 0.95,
    roughness: 0.94,
    vertexColors: false,
  });

  const islandRockGeos = [];
  for (let i = 0; i < SKY_ISLANDS.length; i += 1) {
    islandRockGeos.push(buildFloatingIslandRockGeo(SKY_ISLANDS[i], noise));
  }

  const distantMesaCoords = [
    [-820, -560, 68, 44, 54, 11],
    [-460, -860, 86, 56, 62, 22],
    [220, -880, 78, 50, 58, 33],
    [760, -580, 72, 46, 52, 44],
    [880, 110, 66, 42, 46, 55],
    [660, 740, 74, 48, 52, 66],
    [-110, 840, 82, 54, 56, 77],
    [-760, 600, 70, 44, 48, 88],
  ];
  for (let i = 0; i < distantMesaCoords.length; i += 1) {
    const [sx, sz, botR, topR, h, sd] = distantMesaCoords[i];
    const mesa = new THREE.CylinderGeometry(topR, botR, h, 18, 6, false);
    mesa.translate(0, h * 0.44 - 5, 0);
    const mp = mesa.attributes.position;
    for (let v = 0; v < mp.count; v += 1) {
      let vx = mp.getX(v);
      let vy = mp.getY(v);
      let vz = mp.getZ(v);
      const ang = Math.atan2(vz, vx);
      const strata = 1.0 + Math.sin(vy * 0.24 + sd) * 0.08;
      const asym =
        0.72 +
        noise.ridge2D(Math.cos(ang) * 1.4 + sd, Math.sin(ang) * 1.4 + vy * 0.02, 3) * 0.52;
      const stretchX = i % 2 === 0 ? 1.45 : 0.85;
      const stretchZ = i % 2 === 0 ? 0.82 : 1.38;
      vx = vx * asym * strata * stretchX + sx;
      vz = vz * asym * strata * stretchZ + sz;
      if (vy > h * 0.36) {
        vy += noise.fbm2D(vx * 0.015, vz * 0.015, 2) * 8.5;
      }
      mp.setXYZ(v, vx, vy, vz);
    }
    mesa.computeVertexNormals();
    islandRockGeos.push(mesa);
  }

  const distantSkyCrags = [
    { x: -640, y: 112, z: -480, radius: 42, depth: 46, seed: 2101 },
    { x: 580, y: 108, z: -520, radius: 46, depth: 50, seed: 2202 },
    { x: -160, y: 122, z: -690, radius: 50, depth: 54, seed: 2303 },
    { x: 640, y: 104, z: 420, radius: 40, depth: 44, seed: 2404 },
    { x: -610, y: 98, z: 410, radius: 38, depth: 42, seed: 2505 },
  ];
  for (let i = 0; i < distantSkyCrags.length; i += 1) {
    islandRockGeos.push(buildFloatingIslandRockGeo(distantSkyCrags[i], noise));
  }

  const mergedRockGeo = mergeGeos(islandRockGeos);
  const islandRockMesh = new THREE.Mesh(mergedRockGeo, splatTerrainMat);
  islandRockMesh.receiveShadow = true;
  islandRockMesh.castShadow = false;
  group.add(islandRockMesh);

  const horizonGeo = new THREE.CylinderGeometry(2050, 2280, 175, 72, 1, true);
  const hPos = horizonGeo.attributes.position;
  for (let i = 0; i < hPos.count; i += 1) {
    const y = hPos.getY(i);
    if (y > 0) {
      const ang = Math.atan2(hPos.getZ(i), hPos.getX(i));
      const swell = Math.sin(ang * 5) * 28 + Math.cos(ang * 9 + 0.9) * 22 + Math.sin(ang * 15) * 10;
      hPos.setY(i, Math.max(14, 62 + swell));
    } else {
      hPos.setY(i, -18);
    }
  }
  horizonGeo.computeVertexNormals();
  const horizonMat = new THREE.MeshBasicMaterial({
    color: 0xb97c74,
    side: THREE.BackSide,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
    fog: true,
  });
  const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
  group.add(horizonMesh);

  const oceanGeo = new THREE.PlaneGeometry(7800, 7800, 144, 144);
  oceanGeo.rotateX(-Math.PI * 0.5);
  const oceanMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunColor: { value: new THREE.Color(0xffc978) },
      uSkyHorizon: { value: new THREE.Color(0xf6a66c) },
      uSkyZenith: { value: new THREE.Color(0x134296) },
      uRoughnessOn: { value: 1.0 },
      uNoiseOn: { value: 1.0 },
    },
    vertexShader: OCEAN_VERT,
    fragmentShader: OCEAN_FRAG,
    side: THREE.FrontSide,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = -0.38;
  group.add(oceanMesh);

  const planarFallbackTex = new THREE.DataTexture(new Uint8Array([22, 74, 96, 255]), 1, 1);
  planarFallbackTex.needsUpdate = true;

  const planarGeo = new THREE.PlaneGeometry(1620, 1620, 1, 1);
  planarGeo.rotateX(-Math.PI * 0.5);
  const planarMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uReflectTex: { value: planarFallbackTex },
      uReflectMatrix: { value: new THREE.Matrix4() },
      uRealPlanar: { value: 0.0 },
      uSunDir: { value: sunDir.clone().normalize() },
      uSunColor: { value: new THREE.Color(0xffc874) },
      uSkyHorizon: { value: new THREE.Color(0xf4a268) },
      uSkyZenith: { value: new THREE.Color(0x134296) },
    },
    vertexShader: PLANAR_WATER_VERT,
    fragmentShader: PLANAR_WATER_FRAG,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const planarMesh = new THREE.Mesh(planarGeo, planarMat);
  planarMesh.position.set(0, 0.14, -60);
  planarMesh.renderOrder = 2;
  group.add(planarMesh);

  const ironTowerMat = trackMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0x3b4452,
      normalMap: rivetPbr.normalMap,
      roughnessMap: rivetPbr.roughnessMap,
      roughness: 0.38,
      metalness: 0.68,
      clearcoat: 0.52,
      clearcoatRoughness: 0.22,
    }),
    0.8,
    0.38,
    0.52
  );

  const darkTrimMat = trackMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0x222730,
      normalMap: rivetPbr.normalMap,
      roughness: 0.48,
      metalness: 0.72,
      clearcoat: 0.3,
    }),
    0.65,
    0.48,
    0.3
  );

  const hazardMat = trackMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0xffffff,
      map: hazardTex,
      normalMap: rivetPbr.normalMap,
      roughness: 0.32,
      metalness: 0.38,
      clearcoat: 0.72,
    }),
    0.6,
    0.32,
    0.72
  );

  const copperMat = trackMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0xb55a34,
      normalMap: rivetPbr.normalMap,
      roughness: 0.34,
      metalness: 0.66,
      clearcoat: 0.62,
    }),
    0.65,
    0.34,
    0.62
  );

  const furnaceGlowMat = new THREE.MeshBasicMaterial({ color: 0xffa62b, toneMapped: false });
  const cyanFurnaceMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff, toneMapped: false });
  const signMat = new THREE.MeshStandardMaterial({
    map: createSkyDockSignTexture(),
    normalMap: rivetPbr.normalMap,
    roughness: 0.38,
    metalness: 0.42,
  });

  const towerCoreGeos = [];
  const towerHazardGeos = [];
  const towerTrimGeos = [];
  const towerCopperGeos = [];
  const amberFurnaceGeos = [];
  const cyanFurnaceGeos = [];

  const pushTranslated = (arr, geo, x, y, z, rx = 0, ry = 0, rz = 0) => {
    if (rx) geo.rotateX(rx);
    if (ry) geo.rotateY(ry);
    if (rz) geo.rotateZ(rz);
    geo.translate(x, y, z);
    arr.push(geo);
  };

  for (let i = 0; i < SKY_ISLANDS.length; i += 1) {
    const isl = SKY_ISLANDS[i];
    const r = isl.radius;
    const th = isl.towerH;

    pushTranslated(towerTrimGeos, new THREE.CylinderGeometry(r * 0.88, r * 0.94, 3.2, 16), isl.x, isl.y + 1.2, isl.z);
    pushTranslated(towerHazardGeos, new THREE.CylinderGeometry(r * 0.92, r * 0.92, 2.6, 16, 1, true), isl.x, isl.y - 1.4, isl.z);

    pushTranslated(towerCoreGeos, new THREE.CylinderGeometry(r * 0.34, r * 0.44, th, 10), isl.x, isl.y + th * 0.5 + 1.5, isl.z);
    pushTranslated(towerHazardGeos, new THREE.CylinderGeometry(r * 0.4, r * 0.42, 4.4, 10), isl.x, isl.y + th * 0.64, isl.z);
    pushTranslated(towerTrimGeos, new THREE.CylinderGeometry(r * 0.46, r * 0.38, 3.0, 10), isl.x, isl.y + th + 2.4, isl.z);

    pushTranslated(towerCopperGeos, new THREE.BoxGeometry(r * 0.46, th * 0.46, r * 0.38), isl.x - r * 0.36, isl.y + th * 0.23 + 2.0, isl.z + r * 0.2);
    pushTranslated(towerCoreGeos, new THREE.CylinderGeometry(1.4, 1.8, th * 0.68, 8), isl.x + r * 0.32, isl.y + th * 0.36 + 2.0, isl.z - r * 0.22);

    const thrY = isl.y - isl.depth * 0.92;
    pushTranslated(towerTrimGeos, new THREE.CylinderGeometry(4.8, 3.4, 4.5, 10), isl.x, thrY, isl.z);
    pushTranslated(
      i % 3 === 0 ? cyanFurnaceGeos : amberFurnaceGeos,
      new THREE.SphereGeometry(2.8, 10, 8),
      isl.x,
      thrY - 2.0,
      isl.z
    );

    const halo = createSafeHalo(i % 3 === 0 ? 0x38e8ff : 0xff9a28, 16, 0.78);
    halo.position.set(isl.x, thrY - 2.6, isl.z);
    group.add(halo);
    hoverHalos.push(halo);

    if (i < 6) {
      const beam = createVolumetricBeam(i % 3 === 0 ? 0x38e8ff : 0xffb347, 26, 6.2, 0.26);
      beam.position.set(isl.x, thrY - 14.0, isl.z);
      group.add(beam);
      volumetricShafts.push(beam);
    }

    if (isl.hasSign) {
      const signMesh = new THREE.Mesh(new THREE.BoxGeometry(26, 9.6, 1.4), signMat);
      signMesh.position.set(isl.x, isl.y + th + 9.2, isl.z + 6);
      group.add(signMesh);

      const deckAo = createGroundedContactAo({ wheels: 0, width: 32, length: 32, opacity: 0.45 });
      deckAo.group.position.set(isl.x, isl.y + 3.0, isl.z);
      group.add(deckAo.group);
      contactAos.push(deckAo);
    }

    if (isl.hasTurbine) {
      const tx = isl.x + r * 0.64;
      const ty = isl.y + 18;
      const tz = isl.z + r * 0.22;
      pushTranslated(towerTrimGeos, new THREE.CylinderGeometry(0.9, 1.6, 18, 8), tx, isl.y + 9, tz);

      const rotor = new THREE.Group();
      rotor.position.set(tx, ty, tz + 1.4);
      const hub = new THREE.Mesh(new THREE.SphereGeometry(1.4, 8, 8), copperMat);
      const bladeGeos = [];
      for (let b = 0; b < 4; b += 1) {
        const bg = new THREE.BoxGeometry(1.2, 11.5, 0.28);
        bg.rotateY(0.28);
        bg.translate(0, 5.9, 0);
        bg.rotateZ((b / 4) * Math.PI * 2);
        bladeGeos.push(bg);
      }
      rotor.add(hub, new THREE.Mesh(mergeGeos(bladeGeos), hazardMat));
      group.add(rotor);
      turbineRotors.push({ group: rotor, speed: 1.3 + (i % 3) * 0.45 });
    }

    if (isl.hasBalloon) {
      const bx = isl.x - r * 0.56;
      const by = isl.y + th + 24;
      const bz = isl.z - r * 0.44;
      const bGroup = new THREE.Group();
      bGroup.position.set(bx, by, bz);

      const bag = new THREE.Mesh(new THREE.SphereGeometry(6.4, 14, 10), copperMat);
      bag.scale.set(0.92, 0.88, 1.65);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 6.0, 2.4, 14, 1, true), hazardMat);
      band.rotation.x = Math.PI * 0.5;
      const finV = new THREE.BoxGeometry(0.6, 6.4, 5.2);
      finV.translate(0, 0, 8.2);
      const finH = new THREE.BoxGeometry(7.2, 0.6, 4.6);
      finH.translate(0, 0, 8.2);
      const fins = new THREE.Mesh(mergeGeos([finV, finH]), darkTrimMat);
      bGroup.add(bag, band, fins);
      group.add(bGroup);

      const tetherH = by - (isl.y + 4);
      pushTranslated(towerTrimGeos, new THREE.CylinderGeometry(0.24, 0.24, tetherH, 6), bx, isl.y + 4 + tetherH * 0.5, bz);
      balloons.push({ group: bGroup, baseY: by, phase: i * 1.4 });
    }
  }

  const cablePairs = [
    [0, 1],
    [0, 2],
    [1, 3],
    [2, 4],
    [3, 5],
    [4, 5],
    [6, 8],
    [7, 9],
    [8, 10],
    [9, 10],
  ];
  const cableGeos = [];
  for (let i = 0; i < cablePairs.length; i += 1) {
    const a = SKY_ISLANDS[cablePairs[i][0]];
    const b = SKY_ISLANDS[cablePairs[i][1]];
    const p0 = new THREE.Vector3(a.x, a.y + 8, a.z);
    const p2 = new THREE.Vector3(b.x, b.y + 8, b.z);
    const mid = p0.clone().add(p2).multiplyScalar(0.5);
    mid.y -= 11;
    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
    cableGeos.push(new THREE.TubeGeometry(curve, 14, 0.42, 5, false));
  }

  const towerCoreMesh = new THREE.Mesh(mergeGeos(towerCoreGeos), ironTowerMat);
  towerCoreMesh.receiveShadow = true;
  const towerHazardMesh = new THREE.Mesh(mergeGeos(towerHazardGeos), hazardMat);
  towerHazardMesh.receiveShadow = true;
  const towerTrimMesh = new THREE.Mesh(mergeGeos(towerTrimGeos.concat(cableGeos)), darkTrimMat);
  towerTrimMesh.receiveShadow = true;
  const towerCopperMesh = new THREE.Mesh(mergeGeos(towerCopperGeos), copperMat);
  towerCopperMesh.receiveShadow = true;
  group.add(
    towerCoreMesh,
    towerHazardMesh,
    towerTrimMesh,
    towerCopperMesh,
    new THREE.Mesh(mergeGeos(amberFurnaceGeos), furnaceGlowMat),
    new THREE.Mesh(mergeGeos(cyanFurnaceGeos), cyanFurnaceMat)
  );

  const foliageFactory = createBotanicalFoliageFactory({
    size: 512,
    anisotropy: 4,
    windStrength: 0.24,
  });
  const pineSpec = foliageFactory.buildTreeSpec('alpine-pine', { scale: 1.0, seed: 461 });
  const oakSpec = foliageFactory.buildTreeSpec('autumn-oak', { scale: 1.0, seed: 462 });

  const treeBuckets = [
    { spec: pineSpec, matrices: [], colors: [], palette: [0x4c7c3e, 0x3b6832, 0x5c8a44, 0x48723a] },
    { spec: oakSpec, matrices: [], colors: [], palette: [0xe68a28, 0xd46224, 0x628c3a, 0xeca434] },
  ];

  const _m = new THREE.Matrix4();
  const _p = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3();
  const _e = new THREE.Euler();
  const _c = new THREE.Color();

  for (let i = 0; i < SKY_ISLANDS.length; i += 1) {
    const isl = SKY_ISLANDS[i];
    for (let k = 0; k < 10; k += 1) {
      const a = (k / 10) * Math.PI * 2 + rand() * 0.45;
      const dist = isl.radius * (0.48 + rand() * 0.34);
      const tx = isl.x + Math.cos(a) * dist;
      const tz = isl.z + Math.sin(a) * dist;
      const ty = isl.y + 1.8;
      const bucketIdx = k % 3 === 0 ? 1 : 0;
      const sc = 1.25 + rand() * 0.85;
      _p.set(tx, ty, tz);
      _e.set((rand() - 0.5) * 0.08, rand() * Math.PI * 2, (rand() - 0.5) * 0.08);
      _q.setFromEuler(_e);
      _s.set(sc * 1.15, sc, sc * 1.15);
      _m.compose(_p, _q, _s);
      treeBuckets[bucketIdx].matrices.push(_m.clone());
      const pal = treeBuckets[bucketIdx].palette;
      _c.setHex(pal[Math.floor(rand() * pal.length)]);
      treeBuckets[bucketIdx].colors.push(_c.clone());
    }
  }

  for (let b = 0; b < treeBuckets.length; b += 1) {
    const bucket = treeBuckets[b];
    const count = bucket.matrices.length;
    if (count === 0) continue;
    const trunkInst = new THREE.InstancedMesh(bucket.spec.trunkGeo, bucket.spec.trunkMat, count);
    const canopyInst = new THREE.InstancedMesh(bucket.spec.canopyGeo, bucket.spec.canopyMat, count);
    trunkInst.receiveShadow = true;
    canopyInst.receiveShadow = true;
    for (let i = 0; i < count; i += 1) {
      trunkInst.setMatrixAt(i, bucket.matrices[i]);
      canopyInst.setMatrixAt(i, bucket.matrices[i]);
      canopyInst.setColorAt(i, bucket.colors[i]);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
    group.add(trunkInst, canopyInst);
  }

  const undergrowth = createRoadsideUndergrowthAssets('california', {
    size: 256,
    sharedWindUniforms: foliageFactory.windUniforms,
  });
  const grassMats = [];
  const rockMats = [];
  for (let i = 0; i < SKY_ISLANDS.length; i += 1) {
    const isl = SKY_ISLANDS[i];
    for (let k = 0; k < 14; k += 1) {
      const a = rand() * Math.PI * 2;
      const dist = isl.radius * (0.38 + rand() * 0.45);
      _p.set(isl.x + Math.cos(a) * dist, isl.y + 2.4, isl.z + Math.sin(a) * dist);
      _e.set(0, rand() * Math.PI * 2, 0);
      _q.setFromEuler(_e);
      const sc = 1.8 + rand() * 1.6;
      _s.set(sc, sc * 1.1, sc);
      _m.compose(_p, _q, _s);
      grassMats.push(_m.clone());
    }
    for (let k = 0; k < 5; k += 1) {
      const a = rand() * Math.PI * 2;
      const dist = isl.radius * (0.55 + rand() * 0.34);
      _p.set(isl.x + Math.cos(a) * dist, isl.y + 1.4, isl.z + Math.sin(a) * dist);
      _e.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
      _q.setFromEuler(_e);
      const sc = 1.4 + rand() * 1.8;
      _s.set(sc * 1.2, sc * 0.8, sc);
      _m.compose(_p, _q, _s);
      rockMats.push(_m.clone());
    }
  }

  if (grassMats.length > 0) {
    const grassInst = new THREE.InstancedMesh(undergrowth.grassGeo, undergrowth.grassMat, grassMats.length);
    for (let i = 0; i < grassMats.length; i += 1) grassInst.setMatrixAt(i, grassMats[i]);
    grassInst.instanceMatrix.needsUpdate = true;
    group.add(grassInst);
  }
  if (rockMats.length > 0) {
    const rockInst = new THREE.InstancedMesh(undergrowth.rockGeo, undergrowth.rockMat, rockMats.length);
    for (let i = 0; i < rockMats.length; i += 1) rockInst.setMatrixAt(i, rockMats[i]);
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.receiveShadow = true;
    group.add(rockInst);
  }

  const siloRedMat = trackMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0xc93524,
      normalMap: rivetPbr.normalMap,
      roughness: 0.28,
      metalness: 0.55,
      clearcoat: 0.85,
    }),
    0.7,
    0.28,
    0.85
  );
  const dishMetalMat = trackMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0xd0d6de,
      normalMap: rivetPbr.normalMap,
      roughness: 0.34,
      metalness: 0.62,
      clearcoat: 0.65,
    }),
    0.6,
    0.34,
    0.65
  );
  const mineRedGlowMat = new THREE.MeshBasicMaterial({ color: 0xff3b30, toneMapped: false });
  const craterMat = new THREE.MeshStandardMaterial({ color: 0x181518, roughness: 0.94, metalness: 0.14 });

  for (let i = 0; i < DESTRUCTIBLE_SPECS.length; i += 1) {
    const spec = DESTRUCTIBLE_SPECS[i];
    const wp = resolveDestructibleWorldPos(spec);
    const holder = new THREE.Group();
    holder.position.set(wp.x, wp.y, wp.z);

    const intact = new THREE.Group();
    let spinner = null;
    const flashMats = [];

    if (spec.kind === 'radar') {
      const matClone = dishMetalMat.clone();
      flashMats.push(matClone);
      spinner = new THREE.Group();
      spinner.position.y = 1.6;
      const dishG = new THREE.SphereGeometry(5.6, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42);
      dishG.rotateX(Math.PI * 0.62);
      const hornG = new THREE.CylinderGeometry(0.35, 0.6, 4.6, 8);
      hornG.rotateX(Math.PI * 0.42);
      hornG.translate(0, 1.4, 2.2);
      const dishMesh = new THREE.Mesh(mergeGeos([dishG, hornG]), matClone);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(5.4, 0.34, 6, 18), hazardMat);
      rim.rotation.x = Math.PI * 0.12;
      rim.position.set(0, 1.0, 1.2);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.65, 8, 8), mineRedGlowMat);
      beacon.position.set(0, 2.2, 4.2);
      spinner.add(dishMesh, rim, beacon);
      intact.add(spinner);
    } else if (spec.kind === 'flak') {
      const matClone = copperMat.clone();
      flashMats.push(matClone);
      spinner = new THREE.Group();
      spinner.position.y = 1.0;
      const turret = new THREE.Mesh(new THREE.SphereGeometry(3.1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), matClone);
      const bL = new THREE.CylinderGeometry(0.36, 0.44, 6.2, 8);
      bL.rotateX(Math.PI * 0.36);
      bL.translate(-0.9, 2.4, -2.6);
      const bR = new THREE.CylinderGeometry(0.36, 0.44, 6.2, 8);
      bR.rotateX(Math.PI * 0.36);
      bR.translate(0.9, 2.4, -2.6);
      const barrels = new THREE.Mesh(mergeGeos([bL, bR]), darkTrimMat);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.75, 8, 8), mineRedGlowMat);
      beacon.position.set(0, 3.6, 0);
      spinner.add(turret, barrels, beacon);
      intact.add(spinner);
    } else if (spec.kind === 'silo') {
      const matClone = siloRedMat.clone();
      flashMats.push(matClone);
      const tankG = new THREE.CylinderGeometry(3.6, 3.8, 9.4, 14);
      tankG.translate(0, 1.6, 0);
      const domeG = new THREE.SphereGeometry(3.6, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
      domeG.translate(0, 6.3, 0);
      const tank = new THREE.Mesh(mergeGeos([tankG, domeG]), matClone);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(3.85, 3.85, 2.2, 14, 1, true), hazardMat);
      band.position.y = 2.0;
      intact.add(tank, band);
    } else {
      const matClone = darkTrimMat.clone();
      flashMats.push(matClone);
      const body = new THREE.Mesh(new THREE.OctahedronGeometry(3.2, 1), matClone);
      const band = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.42, 6, 14), hazardMat);
      const spikeGeos = [];
      const dirs = [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1],
      ];
      for (let d = 0; d < dirs.length; d += 1) {
        const sp = new THREE.ConeGeometry(0.55, 2.3, 6);
        if (dirs[d][0] !== 0) sp.rotateZ(-dirs[d][0] * Math.PI * 0.5);
        if (dirs[d][1] < 0) sp.rotateZ(Math.PI);
        if (dirs[d][2] !== 0) sp.rotateX(dirs[d][2] * Math.PI * 0.5);
        sp.translate(dirs[d][0] * 3.7, dirs[d][1] * 3.7, dirs[d][2] * 3.7);
        spikeGeos.push(sp);
      }
      const spikes = new THREE.Mesh(mergeGeos(spikeGeos), mineRedGlowMat);
      const halo = createSafeHalo(0xff3838, 7.2, 0.65);
      intact.add(body, band, spikes, halo);
      spinner = intact;
    }

    const charred = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 1.4, 8), craterMat);
    charred.position.y = -1.6;
    charred.visible = false;

    holder.add(intact, charred);
    group.add(holder);
    destructibleVisuals.push({
      id: spec.id,
      kind: spec.kind,
      baseY: wp.y,
      holder,
      intact,
      spinner,
      charred,
      flashMats,
    });
  }

  const cloudGroup = new THREE.Group();
  const wispTex = createSunsetCloudWispTexture();
  const wispGeo = new THREE.PlaneGeometry(1, 0.5);
  const wispMat = new THREE.MeshBasicMaterial({
    map: wispTex,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const wispCount = 38;
  const wispInst = new THREE.InstancedMesh(wispGeo, wispMat, wispCount);
  for (let i = 0; i < wispCount; i += 1) {
    const a = (i / wispCount) * Math.PI * 2 + rand() * 0.42;
    const dist = 940 + rand() * 1120;
    const cx = Math.cos(a) * dist;
    const cz = Math.sin(a) * dist;
    const cy = 205 + rand() * 165;
    const sc = 420 + rand() * 340;
    _p.set(cx, cy, cz);
    _e.set(0, -a - Math.PI * 0.5, (rand() - 0.5) * 0.06);
    _q.setFromEuler(_e);
    _s.set(sc, sc * (0.72 + rand() * 0.26), 1);
    _m.compose(_p, _q, _s);
    wispInst.setMatrixAt(i, _m);
  }
  wispInst.instanceMatrix.needsUpdate = true;
  cloudGroup.add(wispInst);
  group.add(cloudGroup);

  const MAX_DEBRIS = 96;
  const debrisGeo = new THREE.BoxGeometry(1.15, 0.28, 1.45);
  const debrisMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.48,
    metalness: 0.72,
  });
  const debrisInst = new THREE.InstancedMesh(debrisGeo, debrisMat, MAX_DEBRIS);
  debrisInst.frustumCulled = false;
  debrisInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  debrisInst.setColorAt(0, new THREE.Color(0xd99b1e));
  debrisInst.count = 0;
  group.add(debrisInst);

  const debris = {
    count: 0,
    x: new Float32Array(MAX_DEBRIS),
    y: new Float32Array(MAX_DEBRIS),
    z: new Float32Array(MAX_DEBRIS),
    vx: new Float32Array(MAX_DEBRIS),
    vy: new Float32Array(MAX_DEBRIS),
    vz: new Float32Array(MAX_DEBRIS),
    rx: new Float32Array(MAX_DEBRIS),
    ry: new Float32Array(MAX_DEBRIS),
    rz: new Float32Array(MAX_DEBRIS),
    wx: new Float32Array(MAX_DEBRIS),
    wy: new Float32Array(MAX_DEBRIS),
    sc: new Float32Array(MAX_DEBRIS),
    age: new Float32Array(MAX_DEBRIS),
    life: new Float32Array(MAX_DEBRIS),
    r: new Float32Array(MAX_DEBRIS),
    g: new Float32Array(MAX_DEBRIS),
    b: new Float32Array(MAX_DEBRIS),
  };

  function spawnWreckageBurst(x, y, z, count = 10, accentHex = 0xf0b818) {
    for (let n = 0; n < count; n += 1) {
      let idx = debris.count;
      if (debris.count < MAX_DEBRIS) {
        debris.count += 1;
      } else {
        idx = Math.floor(Math.random() * MAX_DEBRIS);
      }
      const ang = (n / count) * Math.PI * 2 + Math.random() * 0.5;
      const spd = 12 + Math.random() * 24;
      debris.x[idx] = x + (Math.random() - 0.5) * 4;
      debris.y[idx] = y + (Math.random() - 0.5) * 4;
      debris.z[idx] = z + (Math.random() - 0.5) * 4;
      debris.vx[idx] = Math.cos(ang) * spd;
      debris.vy[idx] = 8 + Math.random() * 18;
      debris.vz[idx] = Math.sin(ang) * spd;
      debris.rx[idx] = Math.random() * 6.28;
      debris.ry[idx] = Math.random() * 6.28;
      debris.rz[idx] = Math.random() * 6.28;
      debris.wx[idx] = (Math.random() - 0.5) * 14;
      debris.wy[idx] = (Math.random() - 0.5) * 14;
      debris.sc[idx] = 0.75 + Math.random() * 1.15;
      debris.age[idx] = 0;
      debris.life[idx] = 1.8 + Math.random() * 1.3;
      _c.setHex(n % 3 === 0 ? accentHex : n % 3 === 1 ? 0x3b4452 : 0x242830);
      debris.r[idx] = _c.r;
      debris.g[idx] = _c.g;
      debris.b[idx] = _c.b;
    }
  }

  function updateWreckage(dt, particlesOn) {
    debrisInst.visible = Boolean(particlesOn);
    if (!particlesOn) return;
    let alive = 0;
    for (let i = 0; i < debris.count; i += 1) {
      debris.age[i] += dt;
      if (debris.age[i] >= debris.life[i] || debris.y[i] < 0.2) {
        debris.count -= 1;
        if (i < debris.count) {
          debris.x[i] = debris.x[debris.count];
          debris.y[i] = debris.y[debris.count];
          debris.z[i] = debris.z[debris.count];
          debris.vx[i] = debris.vx[debris.count];
          debris.vy[i] = debris.vy[debris.count];
          debris.vz[i] = debris.vz[debris.count];
          debris.rx[i] = debris.rx[debris.count];
          debris.ry[i] = debris.ry[debris.count];
          debris.rz[i] = debris.rz[debris.count];
          debris.wx[i] = debris.wx[debris.count];
          debris.wy[i] = debris.wy[debris.count];
          debris.sc[i] = debris.sc[debris.count];
          debris.age[i] = debris.age[debris.count];
          debris.life[i] = debris.life[debris.count];
          debris.r[i] = debris.r[debris.count];
          debris.g[i] = debris.g[debris.count];
          debris.b[i] = debris.b[debris.count];
        }
        i -= 1;
        continue;
      }
      debris.vy[i] -= 28 * dt;
      debris.x[i] += debris.vx[i] * dt;
      debris.y[i] += debris.vy[i] * dt;
      debris.z[i] += debris.vz[i] * dt;
      debris.rx[i] += debris.wx[i] * dt;
      debris.ry[i] += debris.wy[i] * dt;

      const fade = clamp(1 - (debris.age[i] / debris.life[i]) * 0.65, 0.1, 1);
      _p.set(debris.x[i], debris.y[i], debris.z[i]);
      _e.set(debris.rx[i], debris.ry[i], debris.rz[i]);
      _q.setFromEuler(_e);
      _s.setScalar(debris.sc[i] * fade);
      _m.compose(_p, _q, _s);
      debrisInst.setMatrixAt(alive, _m);
      _c.setRGB(debris.r[i], debris.g[i], debris.b[i]);
      debrisInst.setColorAt(alive, _c);
      alive += 1;
    }
    debrisInst.count = alive;
    if (alive > 0) {
      debrisInst.instanceMatrix.needsUpdate = true;
      if (debrisInst.instanceColor) debrisInst.instanceColor.needsUpdate = true;
    }
  }

  function getSurfaceBump(x, z) {
    return noise.fbm2D(x * 0.032, z * 0.032, 3) * 0.92;
  }

  function initPlanarReflections(planarManager) {
    if (!planarManager) return null;
    return planarManager.addReflector({
      id: 'skybreakers-ocean-planar',
      meshOrGeo: planarMesh,
      width: 1620,
      height: 1620,
      planeY: 0.14,
      isLargeWater: true,
      forwardRange: 1850,
      backRange: 1600,
    });
  }

  function clearWreckage() {
    debris.count = 0;
    debrisInst.count = 0;
  }

  function setWorldFx({
    noise: noiseOn = true,
    normals = true,
    roughness = true,
    hdri = true,
    shadows = true,
    planar = true,
    particles = true,
  } = {}) {
    oceanMat.uniforms.uNoiseOn.value = noiseOn ? 1.0 : 0.0;
    oceanMat.uniforms.uRoughnessOn.value = roughness ? 1.0 : 0.0;

    if (splatTerrainMat.splatUniforms) {
      splatTerrainMat.splatUniforms.uNormalStrength.value = normals ? 0.95 : 0.0;
      splatTerrainMat.splatUniforms.uBaseRoughness.value = roughness ? 0.94 : 0.98;
    }

    for (let i = 0; i < trackedMaterials.length; i += 1) {
      const item = trackedMaterials[i];
      if (item.mat.normalScale) {
        item.mat.normalScale.set(normals ? item.normalScale : 0, normals ? item.normalScale : 0);
      }
      item.mat.roughness = roughness ? item.roughness : 0.92;
      if ('clearcoat' in item.mat) {
        item.mat.clearcoat = roughness ? item.clearcoat : 0.0;
      }
    }

    cloudGroup.visible = Boolean(hdri);
    horizonMesh.visible = Boolean(hdri);
    planarMesh.visible = Boolean(planar);

    for (let i = 0; i < contactAos.length; i += 1) {
      contactAos[i].setVisible(Boolean(shadows));
    }
    for (let i = 0; i < volumetricShafts.length; i += 1) {
      volumetricShafts[i].visible = Boolean(hdri && particles);
    }
    for (let i = 0; i < hoverHalos.length; i += 1) {
      hoverHalos[i].visible = Boolean(particles);
    }
  }

  function syncDestructibles(simTargets, time) {
    for (let i = 0; i < destructibleVisuals.length; i += 1) {
      const vis = destructibleVisuals[i];
      const st = simTargets && simTargets[i];
      const alive = !st || st.alive;
      vis.intact.visible = alive;
      vis.charred.visible = !alive && vis.kind !== 'mine';

      if (alive) {
        if (vis.kind === 'radar' && vis.spinner) {
          vis.spinner.rotation.y = time * 1.35 + i * 1.1;
        } else if (vis.kind === 'flak' && vis.spinner) {
          vis.spinner.rotation.y = st && Number.isFinite(st.aimYaw) ? st.aimYaw : Math.sin(time * 1.1 + i) * 1.4;
        } else if (vis.kind === 'mine') {
          vis.holder.position.y = vis.baseY + Math.sin(time * 2.2 + i * 1.7) * 2.6;
          if (vis.spinner) {
            vis.spinner.rotation.y = time * 0.85 + i;
            vis.spinner.rotation.z = Math.sin(time * 1.3 + i) * 0.25;
          }
        }
        const flash = st ? st.hitFlash : 0;
        for (let m = 0; m < vis.flashMats.length; m += 1) {
          const mat = vis.flashMats[m];
          if (flash > 0) {
            mat.emissive.setHex(0xffb84d);
            mat.emissiveIntensity = flash * 1.8;
          } else {
            mat.emissive.setHex(0x000000);
            mat.emissiveIntensity = 0;
          }
        }
      }
    }
  }

  function update(dt, elapsed, particlesOn = true) {
    oceanMat.uniforms.uTime.value = elapsed;
    planarMat.uniforms.uTime.value = elapsed;
    foliageFactory.updateWind(dt);

    for (let i = 0; i < turbineRotors.length; i += 1) {
      turbineRotors[i].group.rotation.z += dt * turbineRotors[i].speed;
    }
    for (let i = 0; i < balloons.length; i += 1) {
      const b = balloons[i];
      b.group.position.y = b.baseY + Math.sin(elapsed * 0.9 + b.phase) * 2.2;
      b.group.rotation.y = Math.sin(elapsed * 0.35 + b.phase) * 0.16;
    }
    updateWreckage(dt, particlesOn);
  }

  function getRealismStats() {
    return {
      proceduralNoise: true,
      normalMaps: 6,
      roughnessMaps: 6,
      contactAoCount: contactAos.length,
      volumetricShafts: volumetricShafts.length,
    };
  }

  return {
    group,
    noise,
    islands: SKY_ISLANDS,
    destructibleSpecs: DESTRUCTIBLE_SPECS,
    pbrSets,
    foliageFactory,
    debrisInst,
    getSurfaceBump,
    initPlanarReflections,
    setWorldFx,
    syncDestructibles,
    spawnWreckageBurst,
    clearWreckage,
    update,
    getRealismStats,
  };
}
