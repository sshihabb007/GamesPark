import {
  THREE,
  createContactShadowDecal,
  createEmissiveHalo,
  createVolumetricBeam,
  createWheelTextures,
} from '../../../js/three-cinema.js';

export const OPTIONAL_GLB_HOOK = Object.freeze({
  supported: true,
  gltfLoaderHint: 'GAMEany/modes/guided/starters/3d/game/vendor/three/addons/loaders/GLTFLoader.js',
});

export const WAR_RIGS = Object.freeze([
  Object.freeze({
    id: 'red-viper',
    name: 'Red Viper',
    callsign: 'VIPER',
    tagline: 'Low-slung crimson tube-frame desert buggy with exposed rear radiator & twin gatlings',
    accentCss: '#ef4444',
    accentHex: 0xef4444,
    bodyColor: 0xb91c1c,
    trimColor: 0x262322,
    stats: Object.freeze({ speed: 92, armor: 80, firepower: 88 }),
    topSpeedKmh: 192,
    maxHull: 120,
    accel: 1.04,
    handling: 1.08,
  }),
  Object.freeze({
    id: 'kostolom',
    name: 'Kostolom',
    callsign: 'KOSTOLOM',
    tagline: 'Hazard-yellow armored muscle brawler with spiky cowcatcher & orange V8 supercharger',
    accentCss: '#facc15',
    accentHex: 0xfacc15,
    bodyColor: 0xd99b16,
    trimColor: 0x5c2d16,
    stats: Object.freeze({ speed: 84, armor: 94, firepower: 90 }),
    topSpeedKmh: 184,
    maxHull: 145,
    accel: 0.98,
    handling: 0.96,
  }),
  Object.freeze({
    id: 'blue-thunder',
    name: 'Blue Thunder',
    callsign: 'THUNDER',
    tagline: 'Checkered-fender cyan wasteland pickup hauling twin spinning turbo-radar drums',
    accentCss: '#06b6d4',
    accentHex: 0x06b6d4,
    bodyColor: 0x0e7490,
    trimColor: 0xea580c,
    stats: Object.freeze({ speed: 88, armor: 84, firepower: 86 }),
    topSpeedKmh: 188,
    maxHull: 130,
    accel: 1.01,
    handling: 1.02,
  }),
  Object.freeze({
    id: 'bastion',
    name: 'Bastion',
    callsign: 'BASTION',
    tagline: 'Heavy olive-drab armored tank-buggy crowned by a spiked skull-cage roof turret',
    accentCss: '#84cc16',
    accentHex: 0x84cc16,
    bodyColor: 0x4d5d33,
    trimColor: 0x2f3528,
    stats: Object.freeze({ speed: 78, armor: 98, firepower: 92 }),
    topSpeedKmh: 179,
    maxHull: 160,
    accel: 0.94,
    handling: 0.93,
  }),
  Object.freeze({
    id: 'pilorez',
    name: 'Pilorez',
    callsign: 'PILOREZ',
    tagline: 'Sleek neon-magenta low-rider interceptor armed with spinning side sawblade outriggers',
    accentCss: '#ec4899',
    accentHex: 0xec4899,
    bodyColor: 0xbe185d,
    trimColor: 0xcbd5e1,
    stats: Object.freeze({ speed: 96, armor: 74, firepower: 86 }),
    topSpeedKmh: 196,
    maxHull: 112,
    accel: 1.08,
    handling: 1.12,
  }),
  Object.freeze({
    id: 'toxic-crusher',
    name: 'Toxic Crusher',
    callsign: 'TOXIC',
    tagline: 'Lifted matte-black & purple monster truck with glowing lime dorsal spikes & checkered doors',
    accentCss: '#a3e635',
    accentHex: 0xa3e635,
    bodyColor: 0x581c87,
    trimColor: 0x18181b,
    stats: Object.freeze({ speed: 82, armor: 95, firepower: 88 }),
    topSpeedKmh: 183,
    maxHull: 150,
    accel: 0.97,
    handling: 0.94,
  }),
  Object.freeze({
    id: 'scorch',
    name: 'Scorch',
    callsign: 'SCORCH',
    tagline: 'Burnt-orange classic V8 muscle interceptor with armored window louvers & steel plow ram',
    accentCss: '#f97316',
    accentHex: 0xf97316,
    bodyColor: 0xc2410c,
    trimColor: 0x27272a,
    stats: Object.freeze({ speed: 94, armor: 82, firepower: 84 }),
    topSpeedKmh: 194,
    maxHull: 124,
    accel: 1.06,
    handling: 1.06,
  }),
  Object.freeze({
    id: 'reaper',
    name: 'Reaper',
    callsign: 'REAPER',
    tagline: 'Gunmetal & crimson heavy armored war-rig bristling with twin rocket pods & amber beacons',
    accentCss: '#f59e0b',
    accentHex: 0xf59e0b,
    bodyColor: 0x334155,
    trimColor: 0x991b1b,
    stats: Object.freeze({ speed: 85, armor: 92, firepower: 97 }),
    topSpeedKmh: 186,
    maxHull: 142,
    accel: 0.99,
    handling: 0.98,
  }),
]);

export const WAR_RIG_BY_ID = Object.freeze(
  Object.fromEntries(WAR_RIGS.map((r) => [r.id, r]))
);

const HAS_DOM = typeof document !== 'undefined';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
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

function wrapCanvasTexture(canvas, isColor, repX = 1, repY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = 8;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function wrapDataTexture(data, w, h, isColor, repX = 1, repY = 1) {
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildNormalBytesFromHeightField(heightField, w, h, strength = 2.6) {
  const dst = new Uint8Array(w * h * 4);
  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return heightField[wy * w + wx];
  };

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const inv = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  return dst;
}

function smoothHeightField(src, w, h) {
  const dst = new Float32Array(w * h);
  for (let y = 0; y < h; y += 1) {
    const ym = (y - 1 + h) % h;
    const yp = (y + 1) % h;
    const r0 = ym * w;
    const r1 = y * w;
    const r2 = yp * w;
    for (let x = 0; x < w; x += 1) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      dst[r1 + x] =
        (src[r0 + xm] +
          2 * src[r0 + x] +
          src[r0 + xp] +
          2 * src[r1 + xm] +
          4 * src[r1 + x] +
          2 * src[r1 + xp] +
          src[r2 + xm] +
          2 * src[r2 + x] +
          src[r2 + xp]) *
        0.0625;
    }
  }
  return dst;
}

function buildNormalCanvasFromHeight(heightCanvas, strength = 2.6, smoothPasses = 0) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  let heightField = new Float32Array(w * h);
  for (let i = 0; i < w * h; i += 1) {
    heightField[i] = src[i * 4] / 255;
  }
  for (let p = 0; p < smoothPasses; p += 1) {
    heightField = smoothHeightField(heightField, w, h);
  }
  const normalBytes = buildNormalBytesFromHeightField(heightField, w, h, strength);
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d');
  const img = octx.createImageData(w, h);
  img.data.set(normalBytes);
  octx.putImageData(img, 0, 0);
  return out;
}

function buildHeadlessPbrSet(kind, size = 32, repX = 1, repY = 1) {
  const seed = kind.split('').reduce((acc, ch) => (acc * 37 + ch.charCodeAt(0)) >>> 0, 719);
  const rand = mulberry32(seed);
  const count = size * size;
  const albedoBytes = new Uint8Array(count * 4);
  const roughBytes = new Uint8Array(count * 4);
  const metalBytes = new Uint8Array(count * 4);
  const heightField = new Float32Array(count);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const i = y * size + x;
      const o = i * 4;
      let ar = 225;
      let ag = 222;
      let ab = 218;
      let rv = 196;
      let mv = 210;
      let hv = 0.5 + (rand() - 0.5) * 0.08;

      if (kind === 'knobby-rubber') {
        const lug = ((Math.floor(x / 6) + Math.floor(y / 6)) % 2 === 0) && (x % 6 < 4) && (y % 6 < 4);
        hv = lug ? 0.88 : 0.18;
        ar = lug ? 32 : 52;
        ag = lug ? 30 : 42;
        ab = lug ? 28 : 34;
        rv = lug ? 242 : 255;
        mv = 5;
      } else if (kind === 'brushed-steel') {
        const grain = Math.sin(y * 1.9 + rand() * 0.6) * 0.14;
        hv = 0.5 + grain;
        ar = ag = 172;
        ab = 184;
        rv = Math.round(215 + grain * 80);
        mv = 236;
      } else if (kind === 'chrome-metal') {
        hv = 0.5 + Math.sin(y * 2.5) * 0.05;
        ar = 242;
        ag = 246;
        ab = 250;
        rv = 216;
        mv = 250;
      } else if (kind === 'rusted-iron') {
        const rusty = rand() > 0.45;
        hv = rusty ? 0.35 + rand() * 0.3 : 0.65;
        ar = rusty ? 132 : 76;
        ag = rusty ? 74 : 80;
        ab = rusty ? 46 : 86;
        rv = rusty ? 248 : 138;
        mv = rusty ? 26 : 230;
      } else if (kind === 'checkered-bw' || kind === 'checkered-hazard') {
        const dark = (Math.floor(x / 4) + Math.floor(y / 4)) % 2 === 0;
        ar = dark ? 24 : kind === 'checkered-hazard' ? 250 : 232;
        ag = dark ? 24 : kind === 'checkered-hazard' ? 204 : 229;
        ab = dark ? 27 : kind === 'checkered-hazard' ? 21 : 228;
        hv = dark ? 0.48 : 0.54;
        rv = 210;
        mv = 90;
      } else if (kind === 'radiator-mesh') {
        const fin = y % 4 < 2;
        hv = fin ? 0.85 : 0.2;
        ar = fin ? 110 : 32;
        ag = fin ? 102 : 26;
        ab = fin ? 96 : 24;
        rv = fin ? 148 : 238;
        mv = fin ? 215 : 80;
      } else {
        const seam = x % 16 === 0 || y % 16 === 0;
        hv = seam ? 0.14 : 0.52 + (rand() - 0.5) * 0.06;
        ar = seam ? 58 : 236;
        ag = seam ? 48 : 234;
        ab = seam ? 40 : 228;
        rv = seam ? 252 : 196;
        mv = seam ? 45 : 228;
      }

      heightField[i] = clamp(hv, 0, 1);
      albedoBytes[o] = ar;
      albedoBytes[o + 1] = ag;
      albedoBytes[o + 2] = ab;
      albedoBytes[o + 3] = 255;
      roughBytes[o] = roughBytes[o + 1] = roughBytes[o + 2] = clamp(rv, 0, 255);
      roughBytes[o + 3] = 255;
      metalBytes[o] = metalBytes[o + 1] = metalBytes[o + 2] = clamp(mv, 0, 255);
      metalBytes[o + 3] = 255;
    }
  }

  const strength = kind === 'knobby-rubber' ? 3.5 : kind === 'chrome-metal' ? 1.4 : 2.6;
  const normalBytes = buildNormalBytesFromHeightField(heightField, size, size, strength);
  const result = {
    map: wrapDataTexture(albedoBytes, size, size, true, repX, repY),
    normalMap: wrapDataTexture(normalBytes, size, size, false, repX, repY),
    roughnessMap: wrapDataTexture(roughBytes, size, size, false, repX, repY),
  };
  if (kind === 'weathered-paint' || kind === 'brushed-steel' || kind === 'rusted-iron') {
    result.metalnessMap = wrapDataTexture(metalBytes, size, size, false, repX, repY);
  }
  return result;
}

function buildWastelandPbrSet(kind, size = 256, repX = 1, repY = 1) {
  if (!HAS_DOM) {
    return buildHeadlessPbrSet(kind, 32, repX, repY);
  }

  const albedo = document.createElement('canvas');
  const rough = document.createElement('canvas');
  const height = document.createElement('canvas');
  const needsMetalMap = kind === 'weathered-paint' || kind === 'brushed-steel' || kind === 'rusted-iron';
  const metal = needsMetalMap ? document.createElement('canvas') : null;
  albedo.width = rough.width = height.width = size;
  albedo.height = rough.height = height.height = size;
  if (metal) {
    metal.width = size;
    metal.height = size;
  }

  const actx = albedo.getContext('2d');
  const rctx = rough.getContext('2d');
  const hctx = height.getContext('2d');
  const mctx = metal ? metal.getContext('2d') : null;
  const seed = kind.split('').reduce((acc, ch) => (acc * 37 + ch.charCodeAt(0)) >>> 0, 719);
  const rand = mulberry32(seed);
  let normalStrength = 2.6;
  let normalSmoothPasses = 0;

  if (kind === 'weathered-paint') {
    normalStrength = 1.25;
    normalSmoothPasses = 1;
    actx.fillStyle = '#eceae5';
    actx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#d8d8d8';
    rctx.fillRect(0, 0, size, size);
    hctx.fillStyle = '#808080';
    hctx.fillRect(0, 0, size, size);
    mctx.fillStyle = '#dcdcdc';
    mctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 160; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 14 + rand() * 44;
      const v = 228 + Math.floor(rand() * 18);
      actx.fillStyle = `rgba(${v},${v - 2},${v - 4},0.1)`;
      actx.fillRect(x, y, w, 2.2);
      const hv = 125 + Math.floor(rand() * 7);
      hctx.fillStyle = `rgba(${hv},${hv},${hv},0.12)`;
      hctx.fillRect(x, y, w, 2.2);
      const rv = 212 + Math.floor(rand() * 24);
      rctx.fillStyle = `rgba(${rv},${rv},${rv},0.18)`;
      rctx.fillRect(x, y, w, 2.4);
    }

    const seams = [size * 0.25, size * 0.5, size * 0.75];
    for (const s of seams) {
      hctx.fillStyle = '#929292';
      hctx.fillRect(0, s - 3.5, size, 7);
      hctx.fillRect(s - 3.5, 0, 7, size);
      hctx.fillStyle = '#525252';
      hctx.fillRect(0, s - 1.2, size, 2.4);
      hctx.fillRect(s - 1.2, 0, 2.4, size);

      actx.fillStyle = 'rgba(44,34,28,0.46)';
      actx.fillRect(0, s - 0.5, size, 2);
      actx.fillRect(s - 0.5, 0, 2, size);
      rctx.fillStyle = '#f8f8f8';
      rctx.fillRect(0, s - 2, size, 4.5);
      rctx.fillRect(s - 2, 0, 4.5, size);
      mctx.fillStyle = '#484848';
      mctx.fillRect(0, s - 2, size, 4.5);
      mctx.fillRect(s - 2, 0, 4.5, size);

      for (let r = 12; r < size; r += 24) {
        for (const [rx, ry] of [
          [r, s - 7],
          [r, s + 7],
          [s - 7, r],
          [s + 7, r],
        ]) {
          const rg = hctx.createRadialGradient(rx, ry, 0.5, rx, ry, 3.8);
          rg.addColorStop(0, '#a4a4a4');
          rg.addColorStop(0.55, '#8e8e8e');
          rg.addColorStop(1, 'rgba(128,128,128,0)');
          hctx.fillStyle = rg;
          hctx.beginPath();
          hctx.arc(rx, ry, 3.8, 0, Math.PI * 2);
          hctx.fill();
          actx.fillStyle = 'rgba(78,72,66,0.42)';
          actx.beginPath();
          actx.arc(rx, ry, 2.1, 0, Math.PI * 2);
          actx.fill();
          rctx.fillStyle = '#c8c8c8';
          rctx.beginPath();
          rctx.arc(rx, ry, 2.1, 0, Math.PI * 2);
          rctx.fill();
          mctx.fillStyle = '#f2f2f2';
          mctx.beginPath();
          mctx.arc(rx, ry, 2.1, 0, Math.PI * 2);
          mctx.fill();
        }
      }
    }

    const vx0 = size * 0.56;
    const vw = size * 0.14;
    for (let k = 0; k < 6; k += 1) {
      const vy = size * 0.06 + k * 9;
      hctx.fillStyle = '#9e9e9e';
      hctx.fillRect(vx0, vy, vw, 3);
      hctx.fillStyle = '#4c4c4c';
      hctx.fillRect(vx0, vy + 3, vw, 3.5);
      actx.fillStyle = 'rgba(28,24,24,0.62)';
      actx.fillRect(vx0, vy + 3, vw, 3.5);
      rctx.fillStyle = '#f6f6f6';
      rctx.fillRect(vx0, vy + 3, vw, 4);
      mctx.fillStyle = '#323232';
      mctx.fillRect(vx0, vy + 3, vw, 4);
    }

    for (let i = 0; i < 24; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 10 + rand() * 28;
      const ang = (rand() - 0.5) * 0.75;
      const x2 = x + Math.cos(ang) * len;
      const y2 = y + Math.sin(ang) * len;
      actx.strokeStyle = 'rgba(218,214,206,0.22)';
      rctx.strokeStyle = '#cecece';
      mctx.strokeStyle = '#ececec';
      hctx.strokeStyle = '#686868';
      actx.lineWidth = 1.6;
      rctx.lineWidth = 2.0;
      mctx.lineWidth = 2.0;
      hctx.lineWidth = 1.8;
      for (const ctx of [actx, rctx, mctx, hctx]) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }

    for (let p = 0; p < 20; p += 1) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = 8 + rand() * 22;
      const g = actx.createRadialGradient(px, py, 1, px, py, rad);
      g.addColorStop(0, 'rgba(136,84,46,0.3)');
      g.addColorStop(1, 'rgba(136,84,46,0)');
      actx.fillStyle = g;
      actx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      rctx.fillStyle = 'rgba(255,255,255,0.58)';
      rctx.beginPath();
      rctx.arc(px, py, rad * 0.8, 0, Math.PI * 2);
      rctx.fill();
      mctx.fillStyle = 'rgba(42,42,42,0.62)';
      mctx.beginPath();
      mctx.arc(px, py, rad * 0.8, 0, Math.PI * 2);
      mctx.fill();
    }
  } else if (kind === 'brushed-steel') {
    normalStrength = 2.5;
    actx.fillStyle = '#aeb6c0';
    actx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#dedede';
    rctx.fillRect(0, 0, size, size);
    hctx.fillStyle = '#808080';
    hctx.fillRect(0, 0, size, size);
    mctx.fillStyle = '#f2f2f2';
    mctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 680; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 16 + rand() * 68;
      const shade = 148 + Math.floor(rand() * 68);
      actx.fillStyle = `rgba(${shade},${shade + 4},${shade + 10},0.28)`;
      actx.fillRect(x, y, len, 1.2);
      const hv = 96 + Math.floor(rand() * 64);
      hctx.fillStyle = `rgba(${hv},${hv},${hv},0.34)`;
      hctx.fillRect(x, y, len, 1.2);
      const rv = 192 + Math.floor(rand() * 58);
      rctx.fillStyle = `rgba(${rv},${rv},${rv},0.32)`;
      rctx.fillRect(x, y, len, 1.4);
    }

    for (let y = 32; y < size; y += 64) {
      actx.fillStyle = 'rgba(26,30,36,0.58)';
      actx.fillRect(0, y, size, 2.5);
      hctx.fillStyle = '#242424';
      hctx.fillRect(0, y, size, 2.5);
      rctx.fillStyle = '#ffffff';
      rctx.fillRect(0, y - 1, size, 4.5);
      mctx.fillStyle = '#686868';
      mctx.fillRect(0, y - 1, size, 4.5);
      for (let x = 16; x < size; x += 32) {
        hctx.fillStyle = '#ececec';
        hctx.beginPath();
        hctx.arc(x, y + 9, 2.4, 0, Math.PI * 2);
        hctx.fill();
        actx.fillStyle = '#d4dce4';
        actx.beginPath();
        actx.arc(x, y + 9, 2.2, 0, Math.PI * 2);
        actx.fill();
      }
    }

    for (let s = 0; s < 36; s += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 10 + rand() * 30;
      const ang = (rand() - 0.5) * 1.4;
      const x2 = x + Math.cos(ang) * len;
      const y2 = y + Math.sin(ang) * len;
      actx.strokeStyle = 'rgba(232,240,248,0.42)';
      hctx.strokeStyle = '#323232';
      rctx.strokeStyle = '#a4a4a4';
      actx.lineWidth = 1.1;
      hctx.lineWidth = 1.3;
      rctx.lineWidth = 1.6;
      for (const ctx of [actx, hctx, rctx]) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }
  } else if (kind === 'chrome-metal') {
    normalStrength = 0.85;
    normalSmoothPasses = 1;
    actx.fillStyle = '#edf2f7';
    actx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#e0e0e0';
    rctx.fillRect(0, 0, size, size);
    hctx.fillStyle = '#808080';
    hctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 180; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 24 + rand() * 72;
      const v = 228 + Math.floor(rand() * 22);
      actx.fillStyle = `rgba(${v},${v + 2},${Math.min(255, v + 5)},0.16)`;
      actx.fillRect(x, y, len, 1.6);
      const hv = 122 + Math.floor(rand() * 12);
      hctx.fillStyle = `rgba(${hv},${hv},${hv},0.2)`;
      hctx.fillRect(x, y, len, 1.6);
      const rv = 212 + Math.floor(rand() * 34);
      rctx.fillStyle = `rgba(${rv},${rv},${rv},0.22)`;
      rctx.fillRect(x, y, len, 1.8);
    }

    for (let y = 48; y < size; y += 64) {
      const g = actx.createLinearGradient(0, y - 6, 0, y + 6);
      g.addColorStop(0, 'rgba(218,170,118,0)');
      g.addColorStop(0.5, 'rgba(218,170,118,0.16)');
      g.addColorStop(1, 'rgba(218,170,118,0)');
      actx.fillStyle = g;
      actx.fillRect(0, y - 6, size, 12);
      hctx.fillStyle = '#a4a4a4';
      hctx.fillRect(0, y - 1, size, 2.5);
    }
  } else if (kind === 'rusted-iron') {
    normalStrength = 3.2;
    actx.fillStyle = '#44484f';
    actx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#e8e8e8';
    rctx.fillRect(0, 0, size, size);
    hctx.fillStyle = '#7c7c7c';
    hctx.fillRect(0, 0, size, size);
    mctx.fillStyle = '#b4b4b4';
    mctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 74; i += 1) {
      const rx = rand() * size;
      const ry = rand() * size;
      const rad = 7 + rand() * 28;
      const g = actx.createRadialGradient(rx, ry, 1, rx, ry, rad);
      g.addColorStop(
        0,
        rand() > 0.35 ? 'rgba(158,76,32,0.78)' : 'rgba(138,94,58,0.74)'
      );
      g.addColorStop(1, 'rgba(110,48,22,0)');
      actx.fillStyle = g;
      actx.fillRect(rx - rad, ry - rad, rad * 2, rad * 2);

      rctx.fillStyle = 'rgba(255,255,255,0.82)';
      rctx.beginPath();
      rctx.arc(rx, ry, rad * 0.78, 0, Math.PI * 2);
      rctx.fill();

      mctx.fillStyle = 'rgba(20,20,20,0.82)';
      mctx.beginPath();
      mctx.arc(rx, ry, rad * 0.78, 0, Math.PI * 2);
      mctx.fill();

      const hv = 46 + Math.floor(rand() * 148);
      hctx.fillStyle = `rgba(${hv},${hv},${hv},0.6)`;
      hctx.beginPath();
      hctx.arc(rx, ry, rad * 0.52, 0, Math.PI * 2);
      hctx.fill();
    }

    for (let s = 0; s < 52; s += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 10 + rand() * 34;
      const ang = rand() * Math.PI * 2;
      const x2 = x + Math.cos(ang) * len;
      const y2 = y + Math.sin(ang) * len;
      actx.strokeStyle = 'rgba(186,200,214,0.44)';
      rctx.strokeStyle = '#7e7e7e';
      mctx.strokeStyle = '#f2f2f2';
      hctx.strokeStyle = '#323232';
      actx.lineWidth = 1.2;
      rctx.lineWidth = 2.0;
      mctx.lineWidth = 2.0;
      hctx.lineWidth = 1.4;
      for (const ctx of [actx, rctx, mctx, hctx]) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }

    for (let y = 24; y < size; y += 64) {
      actx.fillStyle = 'rgba(18,16,15,0.62)';
      actx.fillRect(0, y, size, 3);
      hctx.fillStyle = '#1e1e1e';
      hctx.fillRect(0, y, size, 3);
      for (let x = 14; x < size; x += 26) {
        actx.fillStyle = '#787e88';
        actx.beginPath();
        actx.arc(x, y + 8, 2.5, 0, Math.PI * 2);
        actx.fill();
        hctx.fillStyle = '#f2f2f2';
        hctx.beginPath();
        hctx.arc(x, y + 8, 2.5, 0, Math.PI * 2);
        hctx.fill();
        rctx.fillStyle = '#888888';
        rctx.beginPath();
        rctx.arc(x, y + 8, 2.4, 0, Math.PI * 2);
        rctx.fill();
        mctx.fillStyle = '#f0f0f0';
        mctx.beginPath();
        mctx.arc(x, y + 8, 2.4, 0, Math.PI * 2);
        mctx.fill();
      }
    }
  } else if (kind === 'checkered-bw' || kind === 'checkered-hazard') {
    normalStrength = 2.6;
    const isHazard = kind === 'checkered-hazard';
    const cells = 8;
    const cell = size / cells;
    rctx.fillStyle = '#bcbcbc';
    rctx.fillRect(0, 0, size, size);
    hctx.fillStyle = '#808080';
    hctx.fillRect(0, 0, size, size);

    for (let gy = 0; gy < cells; gy += 1) {
      for (let gx = 0; gx < cells; gx += 1) {
        const dark = (gx + gy) % 2 === 0;
        actx.fillStyle = dark ? '#18181b' : isHazard ? '#facc15' : '#e7e5e4';
        actx.fillRect(gx * cell, gy * cell, cell, cell);
        hctx.fillStyle = dark ? '#767676' : '#8c8c8c';
        hctx.fillRect(gx * cell + 1, gy * cell + 1, cell - 2, cell - 2);
      }
    }

    for (let i = 0; i < 68; i += 1) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = 3 + rand() * 14;
      actx.fillStyle = rand() > 0.4 ? 'rgba(104,68,40,0.46)' : 'rgba(32,26,22,0.38)';
      actx.beginPath();
      actx.arc(px, py, rad, 0, Math.PI * 2);
      actx.fill();
      rctx.fillStyle = 'rgba(255,255,255,0.72)';
      rctx.beginPath();
      rctx.arc(px, py, rad, 0, Math.PI * 2);
      rctx.fill();
      hctx.fillStyle = 'rgba(165,165,165,0.38)';
      hctx.beginPath();
      hctx.arc(px, py, rad * 0.65, 0, Math.PI * 2);
      hctx.fill();
    }

    for (let r = 12; r < size; r += 32) {
      for (const [rx, ry] of [
        [r, 8],
        [r, size - 8],
      ]) {
        actx.fillStyle = '#64748b';
        actx.beginPath();
        actx.arc(rx, ry, 2.5, 0, Math.PI * 2);
        actx.fill();
        hctx.fillStyle = '#f4f4f4';
        hctx.beginPath();
        hctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
        hctx.fill();
      }
    }
  } else if (kind === 'radiator-mesh') {
    normalStrength = 3.2;
    actx.fillStyle = '#181312';
    actx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#e0e0e0';
    rctx.fillRect(0, 0, size, size);
    hctx.fillStyle = '#202020';
    hctx.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y += 8) {
      actx.fillStyle = '#6e6460';
      actx.fillRect(0, y, size, 4);
      actx.fillStyle = '#2d2422';
      actx.fillRect(0, y + 4, size, 4);
      hctx.fillStyle = '#e4e4e4';
      hctx.fillRect(0, y, size, 4);
      rctx.fillStyle = '#929292';
      rctx.fillRect(0, y, size, 4);
    }
    for (let x = 0; x < size; x += 24) {
      actx.fillStyle = '#38302e';
      actx.fillRect(x, 0, 5, size);
      hctx.fillStyle = '#f8f8f8';
      hctx.fillRect(x, 0, 5, size);
    }
  } else {
    normalStrength = 3.8;
    actx.fillStyle = '#1d1b19';
    actx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#f6f6f6';
    rctx.fillRect(0, 0, size, size);
    hctx.fillStyle = '#222222';
    hctx.fillRect(0, 0, size, size);

    const rows = 8;
    const rowH = size / rows;
    for (let r = 0; r < rows; r += 1) {
      const y0 = r * rowH;
      const stagger = (r % 2) * (size * 0.125);
      for (let c = -1; c <= 4; c += 1) {
        const x0 = c * (size * 0.25) + stagger;
        const lugW = size * 0.18;
        const lugH = rowH * 0.66;
        hctx.fillStyle = '#e8e8e8';
        hctx.fillRect(x0 + 3, y0 + 3, lugW, lugH);
        hctx.fillStyle = '#a0a0a0';
        hctx.fillRect(x0 + 5, y0 + 3 + lugH * 0.45, lugW - 4, 2);

        actx.fillStyle = '#181716';
        actx.fillRect(x0 + 3, y0 + 3, lugW, lugH);
        rctx.fillStyle = '#ececec';
        rctx.fillRect(x0 + 3, y0 + 3, lugW, lugH);
      }
      actx.fillStyle = 'rgba(136,88,52,0.34)';
      actx.fillRect(0, y0 + rowH * 0.72, size, rowH * 0.26);
      rctx.fillStyle = '#ffffff';
      rctx.fillRect(0, y0 + rowH * 0.72, size, rowH * 0.26);
    }

    for (let sx = 0; sx < size; sx += 16) {
      hctx.fillStyle = 'rgba(215,215,215,0.38)';
      hctx.fillRect(sx, 0, 5, size);
    }

    for (let i = 0; i < 620; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const s = 1.5 + rand() * 3.8;
      const dusty = rand() > 0.68;
      actx.fillStyle = dusty ? 'rgba(138,92,56,0.32)' : 'rgba(14,14,16,0.48)';
      actx.fillRect(x, y, s, s);
      const hv = 65 + Math.floor(rand() * 125);
      hctx.fillStyle = `rgba(${hv},${hv},${hv},0.28)`;
      hctx.fillRect(x, y, s, s);
    }
  }

  const normalCanvas = buildNormalCanvasFromHeight(height, normalStrength, normalSmoothPasses);
  const out = {
    map: wrapCanvasTexture(albedo, true, repX, repY),
    normalMap: wrapCanvasTexture(normalCanvas, false, repX, repY),
    roughnessMap: wrapCanvasTexture(rough, false, repX, repY),
  };
  if (metal) {
    out.metalnessMap = wrapCanvasTexture(metal, false, repX, repY);
  }
  return out;
}

let sharedPbrCache = null;

function getSharedPbr() {
  if (sharedPbrCache) return sharedPbrCache;
  sharedPbrCache = {
    paint: buildWastelandPbrSet('weathered-paint', 256, 0.65, 0.65),
    brushedSteel: buildWastelandPbrSet('brushed-steel', 256, 0.85, 0.85),
    chrome: buildWastelandPbrSet('chrome-metal', 192, 1.0, 1.0),
    rust: buildWastelandPbrSet('rusted-iron', 256, 0.75, 0.75),
    checkeredBw: buildWastelandPbrSet('checkered-bw', 256, 1.0, 1.0),
    checkeredHazard: buildWastelandPbrSet('checkered-hazard', 256, 1.0, 1.0),
    radiator: buildWastelandPbrSet('radiator-mesh', 192, 2.0, 2.0),
    tire: buildWastelandPbrSet('knobby-rubber', 256, 2.5, 1.5),
    wheelHubTex: HAS_DOM ? createWheelTextures() : null,
  };
  return sharedPbrCache;
}

export function getVehicleRealismStats() {
  const pbr = getSharedPbr();
  const keys = [
    'paint',
    'brushedSteel',
    'chrome',
    'rust',
    'checkeredBw',
    'checkeredHazard',
    'radiator',
    'tire',
  ];
  let normalMaps = 0;
  let roughnessMaps = 0;
  for (let i = 0; i < keys.length; i += 1) {
    const set = pbr[keys[i]];
    if (set && set.normalMap) normalMaps += 1;
    if (set && set.roughnessMap) roughnessMaps += 1;
  }
  return {
    normalMaps,
    roughnessMaps,
    contactAo: true,
    volumetricBeams: WAR_RIGS.length * 2,
  };
}

let sharedUndercarriageAoTex = null;
let sharedTireAoTex = null;

function getUndercarriageAoTexture() {
  if (sharedUndercarriageAoTex) return sharedUndercarriageAoTex;
  if (!HAS_DOM) return null;
  const w = 128;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.scale(1, h / w);
  const outerG = ctx.createRadialGradient(0, 0, w * 0.14, 0, 0, w * 0.49);
  outerG.addColorStop(0, 'rgba(3,2,1,0.95)');
  outerG.addColorStop(0.55, 'rgba(5,3,2,0.78)');
  outerG.addColorStop(0.82, 'rgba(8,5,3,0.32)');
  outerG.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = outerG;
  ctx.fillRect(-w * 0.5, -w * 0.5, w, w);
  ctx.restore();

  const coreG = ctx.createLinearGradient(0, h * 0.08, 0, h * 0.92);
  coreG.addColorStop(0, 'rgba(0,0,0,0)');
  coreG.addColorStop(0.18, 'rgba(2,2,2,0.72)');
  coreG.addColorStop(0.82, 'rgba(2,2,2,0.72)');
  coreG.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = coreG;
  ctx.fillRect(0, h * 0.08, w, h * 0.84);

  const sideMask = ctx.createLinearGradient(0, 0, w, 0);
  sideMask.addColorStop(0, 'rgba(0,0,0,1)');
  sideMask.addColorStop(0.24, 'rgba(0,0,0,0)');
  sideMask.addColorStop(0.76, 'rgba(0,0,0,0)');
  sideMask.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = sideMask;
  ctx.fillRect(0, 0, w, h);

  const endMask = ctx.createLinearGradient(0, 0, 0, h);
  endMask.addColorStop(0, 'rgba(0,0,0,1)');
  endMask.addColorStop(0.12, 'rgba(0,0,0,0)');
  endMask.addColorStop(0.88, 'rgba(0,0,0,0)');
  endMask.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.fillStyle = endMask;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';

  sharedUndercarriageAoTex = new THREE.CanvasTexture(c);
  sharedUndercarriageAoTex.needsUpdate = true;
  return sharedUndercarriageAoTex;
}

function getTireAoTexture() {
  if (sharedTireAoTex) return sharedTireAoTex;
  if (!HAS_DOM) return null;
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s * 0.5, s * 0.5, s * 0.12, s * 0.5, s * 0.5, s * 0.49);
  g.addColorStop(0, 'rgba(0,0,0,0.98)');
  g.addColorStop(0.45, 'rgba(2,2,2,0.86)');
  g.addColorStop(0.75, 'rgba(4,3,2,0.38)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  sharedTireAoTex = new THREE.CanvasTexture(c);
  sharedTireAoTex.needsUpdate = true;
  return sharedTireAoTex;
}

function makeSafeContactShadow(w, l, opacity, kind = 'chassis') {
  const isTire = kind === 'tire';
  let mesh;
  if (HAS_DOM) {
    mesh = createContactShadowDecal(w, l, opacity);
    const customTex = isTire ? getTireAoTexture() : getUndercarriageAoTexture();
    if (customTex) {
      mesh.material.map = customTex;
      mesh.material.needsUpdate = true;
    }
  } else {
    const geo = new THREE.PlaneGeometry(w, l);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: isTire ? -2 : -1,
      polygonOffsetUnits: isTire ? -2 : -1,
    });
    mesh = new THREE.Mesh(geo, mat);
  }
  mesh.material.polygonOffset = true;
  mesh.material.polygonOffsetFactor = isTire ? -2 : -1;
  mesh.material.polygonOffsetUnits = isTire ? -2 : -1;
  mesh.material.depthWrite = false;
  mesh.position.y = 0;
  mesh.renderOrder = isTire ? 2 : 1;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.userData._fgContactShadow = true;
  return mesh;
}

const VOLUMETRIC_HEADLIGHT_FRAG = `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uPower;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  void main() {
    float distT = clamp(1.0 - vUv.y, 0.0, 1.0);
    float nearFade = smoothstep(0.0, 0.05, distT);
    float farFade = pow(max(0.0, 1.0 - distT), uPower);
    float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
    float edge = mix(0.46, 1.0, pow(ndv, 1.05));
    float dustBand = 0.90 + 0.10 * sin(vUv.x * 18.849555 + distT * 9.0);
    float alpha = nearFade * farFade * edge * dustBand * uOpacity;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const VOLUMETRIC_SPILL_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const VOLUMETRIC_SPILL_FRAG = `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float distT = clamp(1.0 - vUv.y, 0.0, 1.0);
    float nearFade = smoothstep(0.0, 0.09, distT);
    float farFade = pow(max(0.0, 1.0 - distT), 1.4);
    float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
    float edgeSoft = pow(clamp(across, 0.0, 1.0), 1.85);
    float alpha = nearFade * farFade * edgeSoft * uOpacity;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

function getHeadlightBeamGeo(nearR, farR, length) {
  const key = `hl_beam_${nearR.toFixed(3)}_${farR.toFixed(3)}_${length.toFixed(2)}`;
  return getCachedGeo(key, () => {
    const g = new THREE.CylinderGeometry(nearR, farR, length, 18, 1, true);
    g.translate(0, -length * 0.5, 0);
    g.rotateX(Math.PI / 2);
    return g;
  });
}

function getHeadlightFloorSpillGeo(nearW, farW, length) {
  const key = `hl_spill_${nearW.toFixed(2)}_${farW.toFixed(2)}_${length.toFixed(2)}`;
  return getCachedGeo(key, () => {
    const g = new THREE.PlaneGeometry(1, length, 2, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      const y = pos.getY(i);
      const t = 0.5 - y / length;
      const w = nearW + (farW - nearW) * clamp(t, 0, 1);
      pos.setX(i, pos.getX(i) * w);
    }
    g.translate(0, -length * 0.5, 0);
    g.rotateX(Math.PI / 2);
    g.computeVertexNormals();
    return g;
  });
}

function makeHeadlightBeamCone(color, nearR, farR, length, opacity, power) {
  const mesh = createVolumetricBeam(color, length, farR, opacity);
  if (mesh.geometry) mesh.geometry.dispose();
  mesh.geometry = getHeadlightBeamGeo(nearR, farR, length);
  mesh.material.uniforms.uPower = { value: power };
  mesh.material.fragmentShader = VOLUMETRIC_HEADLIGHT_FRAG;
  mesh.material.depthWrite = false;
  mesh.material.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 5;
  return mesh;
}

function makeHeadlightFloorSpill(color, nearW, farW, length, opacity) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
    },
    vertexShader: VOLUMETRIC_SPILL_VERT,
    fragmentShader: VOLUMETRIC_SPILL_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mesh = new THREE.Mesh(getHeadlightFloorSpillGeo(nearW, farW, length), mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 4;
  return mesh;
}

function makeSafeHalo(color, scale, opacity) {
  if (HAS_DOM) {
    return createEmissiveHalo(color, scale, opacity);
  }
  const mat = new THREE.SpriteMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(scale, scale, 1);
  return sp;
}

function mergeBuffers(geos) {
  const prepared = [];
  let totalVerts = 0;

  for (let i = 0; i < geos.length; i += 1) {
    const src = geos[i];
    if (!src) continue;
    const g = src.index ? src.toNonIndexed() : src.clone();
    const pos = g.getAttribute('position');
    if (!pos || pos.count === 0) {
      g.dispose();
      continue;
    }
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    if (!g.getAttribute('uv')) {
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
    }
    totalVerts += pos.count;
    prepared.push(g);
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let offset = 0;
  for (let i = 0; i < prepared.length; i += 1) {
    const g = prepared[i];
    const pos = g.getAttribute('position');
    const norm = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    const count = pos.count;
    positions.set(pos.array, offset * 3);
    normals.set(norm.array, offset * 3);
    uvs.set(uv.array, offset * 2);
    offset += count;
    g.dispose();
  }

  for (let i = 0; i < geos.length; i += 1) {
    if (geos[i]) geos[i].dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.computeBoundingSphere();
  return merged;
}

function extrudeSideProfile(points, width, bevelSize = 0.055, bevelThickness = 0.08) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const innerW = Math.max(0.04, width - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerW,
    bevelEnabled: bevelSize > 0 && bevelThickness > 0,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.translate(0, 0, -innerW * 0.5);
  geo.rotateY(-Math.PI / 2);
  return geo;
}

function extrudeTopProfile(points, height, bevelSize = 0.035, bevelThickness = 0.035) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], -points[0][1]);
  for (let i = 1; i < points.length; i += 1) {
    shape.lineTo(points[i][0], -points[i][1]);
  }
  shape.closePath();

  const innerH = Math.max(0.02, height - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerH,
    bevelEnabled: bevelSize > 0 && bevelThickness > 0,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geo.translate(0, 0, -innerH * 0.5);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function makeChamferPlate(w, h, d, bevel = 0.025) {
  const bw = Math.min(bevel, w * 0.25, h * 0.25, d * 0.25);
  const shape = new THREE.Shape();
  const hw = Math.max(0.01, w * 0.5 - bw);
  const hh = Math.max(0.01, h * 0.5 - bw);
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const innerD = Math.max(0.01, d - bw * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerD,
    bevelEnabled: bw > 0.002,
    bevelThickness: bw,
    bevelSize: bw,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -innerD * 0.5);
  return geo;
}

function makeTaperedLug(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    if (pos.getY(i) > 0) {
      pos.setX(i, pos.getX(i) * 0.82);
      pos.setZ(i, pos.getZ(i) * 0.72);
    }
  }
  g.computeVertexNormals();
  return g;
}

function makeTubeFromPoints(pts, radius = 0.042, tubularSegs = 12, radialSegs = 7) {
  const vecs = pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const curve =
    vecs.length === 2
      ? new THREE.LineCurve3(vecs[0], vecs[1])
      : new THREE.CatmullRomCurve3(vecs, false, 'catmullrom', 0.25);
  return new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, false);
}

class HelixCurve extends THREE.Curve {
  constructor(radius, height, turns) {
    super();
    this.radius = radius;
    this.height = height;
    this.turns = turns;
  }

  getPoint(t, optionalTarget = new THREE.Vector3()) {
    const a = t * Math.PI * 2 * this.turns;
    return optionalTarget.set(
      Math.cos(a) * this.radius,
      (t - 0.5) * this.height,
      Math.sin(a) * this.radius
    );
  }
}

const sharedGeoCache = new Map();

function getCachedGeo(key, factory) {
  let geo = sharedGeoCache.get(key);
  if (!geo) {
    geo = factory();
    sharedGeoCache.set(key, geo);
  }
  return geo;
}

function getKnobbyTireGeo(outerRadius, width) {
  const key = `tire_${outerRadius.toFixed(3)}_${width.toFixed(3)}`;
  return getCachedGeo(key, () => {
    const lugH = 0.046;
    const baseR = outerRadius - lugH;
    const rimR = outerRadius * 0.54;
    const hw = width * 0.5;
    const profile = [
      new THREE.Vector2(rimR, -hw * 0.88),
      new THREE.Vector2(rimR + (baseR - rimR) * 0.36, -hw * 1.03),
      new THREE.Vector2(baseR * 0.94, -hw * 0.98),
      new THREE.Vector2(baseR, -hw * 0.82),
      new THREE.Vector2(baseR * 1.008, 0),
      new THREE.Vector2(baseR, hw * 0.82),
      new THREE.Vector2(baseR * 0.94, hw * 0.98),
      new THREE.Vector2(rimR + (baseR - rimR) * 0.36, hw * 1.03),
      new THREE.Vector2(rimR, hw * 0.88),
    ];
    const carcass = new THREE.LatheGeometry(profile, 20);
    carcass.rotateZ(Math.PI / 2);

    const parts = [carcass];
    const lugCount = 16;
    for (let i = 0; i < lugCount; i += 1) {
      const a = (i / lugCount) * Math.PI * 2;
      const stagger = i % 2 === 0 ? 1 : -1;

      const centerLug = makeTaperedLug(width * 0.45, lugH * 1.4, outerRadius * 0.21);
      centerLug.rotateY(stagger * 0.32);
      centerLug.translate(stagger * width * 0.14, baseR + lugH * 0.3, 0);
      centerLug.rotateX(a);
      parts.push(centerLug);

      const outerLug = makeTaperedLug(width * 0.35, lugH * 1.36, outerRadius * 0.19);
      outerLug.rotateY(-stagger * 0.28);
      outerLug.translate(-stagger * width * 0.26, baseR + lugH * 0.28, 0);
      outerLug.rotateX(a + Math.PI / lugCount);
      parts.push(outerLug);

      if (i % 2 === 0) {
        for (const sideSign of [-1, 1]) {
          const biter = makeTaperedLug(0.056, lugH * 1.5, outerRadius * 0.13);
          biter.translate(sideSign * (hw * 0.94), baseR * 0.91, 0);
          biter.rotateX(a);
          parts.push(biter);
        }
      }
    }
    return mergeBuffers(parts);
  });
}

function getMetallicRimGeo(outerRadius, width) {
  const key = `rim_${outerRadius.toFixed(3)}_${width.toFixed(3)}`;
  return getCachedGeo(key, () => {
    const rimR = outerRadius * 0.56;
    const hw = width * 0.46;
    const dishProfile = [
      new THREE.Vector2(rimR * 0.22, -hw),
      new THREE.Vector2(rimR * 0.28, -hw * 0.45),
      new THREE.Vector2(rimR * 0.88, -hw * 0.42),
      new THREE.Vector2(rimR, -hw * 0.96),
      new THREE.Vector2(rimR, hw * 0.96),
      new THREE.Vector2(rimR * 0.88, hw * 0.42),
      new THREE.Vector2(rimR * 0.28, hw * 0.45),
      new THREE.Vector2(rimR * 0.22, hw),
    ];
    const barrel = new THREE.LatheGeometry(dishProfile, 16);
    barrel.rotateZ(Math.PI / 2);

    const parts = [barrel];
    const hub = new THREE.CylinderGeometry(rimR * 0.34, rimR * 0.38, width * 0.92, 10);
    hub.rotateZ(Math.PI / 2);
    parts.push(hub);

    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const spoke = makeTaperedLug(width * 0.22, rimR * 0.72, rimR * 0.2);
      spoke.translate(0, rimR * 0.48, 0);
      spoke.rotateX(a);
      parts.push(spoke);
    }
    return mergeBuffers(parts);
  });
}

function getBeadlockRingGeo(outerRadius, width, side) {
  const key = `bead_${outerRadius.toFixed(3)}_${width.toFixed(3)}_${side}`;
  return getCachedGeo(key, () => {
    const rimR = outerRadius * 0.56;
    const faceX = side * width * 0.455;
    const parts = [];

    const ring = new THREE.TorusGeometry(rimR * 0.92, rimR * 0.095, 7, 18);
    ring.rotateY(Math.PI / 2);
    ring.translate(faceX, 0, 0);
    parts.push(ring);

    const cap = new THREE.CylinderGeometry(rimR * 0.2, rimR * 0.24, 0.09, 10);
    cap.rotateZ(Math.PI / 2);
    cap.translate(faceX + side * 0.04, 0, 0);
    parts.push(cap);

    const bolts = 10;
    for (let i = 0; i < bolts; i += 1) {
      const a = (i / bolts) * Math.PI * 2;
      const bolt = new THREE.CylinderGeometry(0.022, 0.022, 0.055, 5);
      bolt.rotateZ(Math.PI / 2);
      bolt.translate(
        faceX + side * 0.03,
        Math.cos(a) * rimR * 0.92,
        Math.sin(a) * rimR * 0.92
      );
      parts.push(bolt);
    }
    return mergeBuffers(parts);
  });
}

function getBrakeDiscGeo(outerRadius, width, side) {
  const key = `brake_${outerRadius.toFixed(3)}_${width.toFixed(3)}_${side}`;
  return getCachedGeo(key, () => {
    const discR = outerRadius * 0.42;
    const innerX = -side * width * 0.16;
    const disc = new THREE.CylinderGeometry(discR, discR, 0.045, 14);
    disc.rotateZ(Math.PI / 2);
    disc.translate(innerX, 0, 0);
    const caliper = makeTaperedLug(0.11, discR * 0.56, discR * 0.34);
    caliper.translate(innerX, discR * 0.62, -discR * 0.22);
    return mergeBuffers([disc, caliper]);
  });
}

function getCoilSpringGeo(height = 0.62) {
  const key = `coil_top_${height.toFixed(2)}`;
  return getCachedGeo(key, () => {
    const helix = new HelixCurve(0.082, height, 5.8);
    const spring = new THREE.TubeGeometry(helix, 30, 0.021, 5, false);
    spring.translate(0, -height * 0.5, 0);
    const topCap = new THREE.CylinderGeometry(0.095, 0.095, 0.045, 8);
    topCap.translate(0, 0.015, 0);
    const botCap = new THREE.CylinderGeometry(0.095, 0.095, 0.045, 8);
    botCap.translate(0, -height - 0.015, 0);
    return mergeBuffers([spring, topCap, botCap]);
  });
}

function getShockUpperGeo(height = 0.72) {
  const key = `shock_upper_${height.toFixed(2)}`;
  return getCachedGeo(key, () => {
    const body = new THREE.CylinderGeometry(0.054, 0.054, height * 0.56, 8);
    body.translate(0, -height * 0.26, 0);
    const res = new THREE.CylinderGeometry(0.04, 0.04, height * 0.38, 7);
    res.translate(0.082, -height * 0.24, 0.05);
    return mergeBuffers([body, res]);
  });
}

function getShockPistonRodGeo(height = 0.72) {
  const key = `shock_rod_${height.toFixed(2)}`;
  return getCachedGeo(key, () => {
    const rod = new THREE.CylinderGeometry(0.03, 0.03, height * 0.66, 7);
    rod.translate(0, -height * 0.62, 0);
    const eye = new THREE.CylinderGeometry(0.046, 0.046, 0.075, 8);
    eye.rotateX(Math.PI / 2);
    eye.translate(0, -height * 0.94, 0);
    return mergeBuffers([rod, eye]);
  });
}

function getWishboneArmGeo(span = 0.68, spread = 0.46) {
  const key = `arm_${span.toFixed(2)}_${spread.toFixed(2)}`;
  return getCachedGeo(key, () => {
    const t1 = makeTubeFromPoints([[0, 0, -spread * 0.5], [span, 0, 0]], 0.034, 4, 6);
    const t2 = makeTubeFromPoints([[0, 0, spread * 0.5], [span, 0, 0]], 0.034, 4, 6);
    const brace = makeTubeFromPoints([[span * 0.45, 0, -spread * 0.26], [span * 0.45, 0, spread * 0.26]], 0.024, 3, 5);
    const joint = new THREE.CylinderGeometry(0.055, 0.055, 0.09, 7);
    joint.translate(span, 0, 0);
    return mergeBuffers([t1, t2, brace, joint]);
  });
}

function getGatlingHousingGeo() {
  return getCachedGeo('gatling_housing', () => {
    const receiver = makeChamferPlate(0.24, 0.24, 0.56, 0.035);
    const cradle = makeChamferPlate(0.16, 0.22, 0.28, 0.02);
    cradle.translate(0, -0.15, 0.04);
    const ammoDrum = new THREE.CylinderGeometry(0.13, 0.13, 0.22, 10);
    ammoDrum.rotateZ(Math.PI / 2);
    ammoDrum.translate(0, -0.05, 0.18);
    const shroud = new THREE.CylinderGeometry(0.115, 0.125, 0.24, 10);
    shroud.rotateX(Math.PI / 2);
    shroud.translate(0, 0.02, -0.34);
    return mergeBuffers([receiver, cradle, ammoDrum, shroud]);
  });
}

function getGatlingBarrelsGeo() {
  return getCachedGeo('gatling_barrels', () => {
    const parts = [];
    const ringR = 0.068;
    const len = 0.94;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const b = new THREE.CylinderGeometry(0.02, 0.02, len, 6);
      b.rotateX(Math.PI / 2);
      b.translate(Math.cos(a) * ringR, Math.sin(a) * ringR, -len * 0.5);
      parts.push(b);
    }
    for (const cz of [-0.22, -0.56, -0.84]) {
      const clampDisc = new THREE.CylinderGeometry(0.096, 0.096, 0.045, 10);
      clampDisc.rotateX(Math.PI / 2);
      clampDisc.translate(0, 0, cz);
      parts.push(clampDisc);
    }
    return mergeBuffers(parts);
  });
}

function getRocketPodGeo(tubes = 3) {
  return getCachedGeo(`rocket_pod_${tubes}`, () => {
    const parts = [];
    const isHeavy = tubes >= 6;
    const w = isHeavy ? 0.38 : 0.26;
    const h = isHeavy ? 0.42 : 0.26;
    const d = isHeavy ? 0.88 : 0.72;
    const casing = makeChamferPlate(w, h, d, 0.032);
    parts.push(casing);

    const mount = makeChamferPlate(w * 0.55, 0.14, 0.38, 0.015);
    mount.translate(0, -h * 0.54, 0.04);
    parts.push(mount);

    const offsets = isHeavy
      ? [
          [-0.095, 0.095],
          [0.095, 0.095],
          [-0.095, 0],
          [0.095, 0],
          [-0.095, -0.095],
          [0.095, -0.095],
        ]
      : [
          [-0.058, 0.048],
          [0.058, 0.048],
          [0, -0.052],
        ];

    for (const [ox, oy] of offsets) {
      const tube = new THREE.CylinderGeometry(0.044, 0.044, d + 0.08, 8);
      tube.rotateX(Math.PI / 2);
      tube.translate(ox, oy, -0.02);
      parts.push(tube);
    }
    return mergeBuffers(parts);
  });
}

function getRocketTipsGeo(tubes = 3) {
  return getCachedGeo(`rocket_tips_${tubes}`, () => {
    const isHeavy = tubes >= 6;
    const d = isHeavy ? 0.88 : 0.72;
    const offsets = isHeavy
      ? [
          [-0.095, 0.095],
          [0.095, 0.095],
          [-0.095, 0],
          [0.095, 0],
          [-0.095, -0.095],
          [0.095, -0.095],
        ]
      : [
          [-0.058, 0.048],
          [0.058, 0.048],
          [0, -0.052],
        ];
    const parts = [];
    for (const [ox, oy] of offsets) {
      const tip = new THREE.ConeGeometry(0.038, 0.13, 7);
      tip.rotateX(-Math.PI / 2);
      tip.translate(ox, oy, -d * 0.5 - 0.05);
      parts.push(tip);
    }
    return mergeBuffers(parts);
  });
}

function getSawbladeGeo(radius = 0.42) {
  return getCachedGeo(`sawblade_${radius.toFixed(2)}`, () => {
    const shape = new THREE.Shape();
    const teeth = 14;
    const innerR = radius * 0.76;
    for (let i = 0; i < teeth; i += 1) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = ((i + 0.35) / teeth) * Math.PI * 2;
      const a2 = ((i + 0.78) / teeth) * Math.PI * 2;
      const x0 = Math.cos(a0) * innerR;
      const y0 = Math.sin(a0) * innerR;
      if (i === 0) shape.moveTo(x0, y0);
      else shape.lineTo(x0, y0);
      shape.lineTo(Math.cos(a1) * radius, Math.sin(a1) * radius);
      shape.lineTo(Math.cos(a2) * innerR * 1.04, Math.sin(a2) * innerR * 1.04);
    }
    shape.closePath();

    const blade = new THREE.ExtrudeGeometry(shape, {
      depth: 0.03,
      bevelEnabled: true,
      bevelSize: 0.008,
      bevelThickness: 0.008,
      bevelSegments: 1,
    });
    blade.translate(0, 0, -0.015);
    blade.rotateX(Math.PI / 2);

    const hub = new THREE.CylinderGeometry(radius * 0.24, radius * 0.28, 0.085, 10);
    return mergeBuffers([blade, hub]);
  });
}

function getTurboDrumGeo() {
  return getCachedGeo('turbo_drum', () => {
    const parts = [];
    const shell = new THREE.CylinderGeometry(0.32, 0.34, 1.08, 14);
    shell.rotateX(Math.PI / 2);
    parts.push(shell);

    const coneFront = new THREE.ConeGeometry(0.29, 0.32, 12);
    coneFront.rotateX(-Math.PI / 2);
    coneFront.translate(0, 0, -0.7);
    parts.push(coneFront);

    const coneRear = new THREE.CylinderGeometry(0.22, 0.31, 0.22, 12);
    coneRear.rotateX(Math.PI / 2);
    coneRear.translate(0, 0, 0.64);
    parts.push(coneRear);

    for (const rz of [-0.36, 0, 0.36]) {
      const ring = new THREE.TorusGeometry(0.345, 0.034, 6, 16);
      ring.translate(0, 0, rz);
      parts.push(ring);
    }
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const fin = makeTaperedLug(0.036, 0.14, 0.86);
      fin.translate(0, 0.34, 0);
      fin.rotateZ(a);
      parts.push(fin);
    }
    return mergeBuffers(parts);
  });
}

function getNitroConeGeo(radius, length) {
  return getCachedGeo(`nitro_${radius.toFixed(2)}_${length.toFixed(2)}`, () => {
    const g = new THREE.ConeGeometry(radius, length, 10, 1, true);
    g.rotateX(Math.PI / 2);
    g.translate(0, 0, length * 0.5);
    return g;
  });
}

function getExhaustBellGeo() {
  return getCachedGeo('exhaust_bell', () => {
    const pipe = new THREE.CylinderGeometry(0.115, 0.145, 0.54, 10);
    pipe.rotateX(Math.PI / 2);
    const lip = new THREE.TorusGeometry(0.135, 0.025, 6, 12);
    lip.translate(0, 0, 0.26);
    const heatBand = new THREE.CylinderGeometry(0.158, 0.158, 0.12, 10);
    heatBand.rotateX(Math.PI / 2);
    heatBand.translate(0, 0, -0.06);
    return mergeBuffers([pipe, lip, heatBand]);
  });
}

function getRadiatorFanGeo() {
  return getCachedGeo('rad_fan', () => {
    const parts = [];
    const hub = new THREE.CylinderGeometry(0.08, 0.08, 0.06, 8);
    hub.rotateX(Math.PI / 2);
    parts.push(hub);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const blade = makeTaperedLug(0.11, 0.28, 0.024);
      blade.rotateY(0.34);
      blade.translate(0, 0.18, 0);
      blade.rotateZ(a);
      parts.push(blade);
    }
    return mergeBuffers(parts);
  });
}

function getV8BlowerGeo() {
  return getCachedGeo('v8_blower', () => {
    const block = makeChamferPlate(0.62, 0.34, 0.82, 0.032);
    const scoop = extrudeSideProfile(
      [
        [-0.46, 0.16],
        [-0.42, 0.38],
        [0.32, 0.34],
        [0.38, 0.16],
      ],
      0.54,
      0.028,
      0.036
    );
    const intake = makeChamferPlate(0.46, 0.15, 0.09, 0.015);
    intake.translate(0, 0.27, -0.44);
    const pipes = [];
    for (const sx of [-0.36, 0.36]) {
      for (const sz of [-0.26, -0.08, 0.1, 0.28]) {
        const hdr = makeTubeFromPoints(
          [
            [sx * 0.8, 0.02, sz],
            [sx * 1.15, 0.12, sz + 0.04],
            [sx * 1.22, -0.14, sz + 0.1],
          ],
          0.034,
          5,
          5
        );
        pipes.push(hdr);
      }
    }
    return mergeBuffers([block, scoop, intake, ...pipes]);
  });
}

function getPulleyGeo() {
  return getCachedGeo('v8_pulley', () => {
    const parts = [];
    const wheel = new THREE.CylinderGeometry(0.11, 0.11, 0.055, 12);
    wheel.rotateX(Math.PI / 2);
    parts.push(wheel);
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2;
      const bar = makeTaperedLug(0.03, 0.18, 0.068);
      bar.rotateZ(a);
      parts.push(bar);
    }
    return mergeBuffers(parts);
  });
}

function getDiffAxleGeo(trackWidth = 2.2) {
  return getCachedGeo(`diff_${trackWidth.toFixed(2)}`, () => {
    const tube = new THREE.CylinderGeometry(0.072, 0.072, trackWidth * 0.82, 8);
    tube.rotateZ(Math.PI / 2);
    const pumpkin = new THREE.SphereGeometry(0.2, 10, 8);
    pumpkin.scale(1.15, 0.96, 1.05);
    const guard = makeChamferPlate(0.32, 0.24, 0.14, 0.02);
    guard.translate(0, -0.04, 0.15);
    return mergeBuffers([tube, pumpkin, guard]);
  });
}

const RIG_BLUEPRINTS = Object.freeze({
  'red-viper': {
    frontRadius: 0.64,
    rearRadius: 0.73,
    frontWidth: 0.46,
    rearWidth: 0.58,
    frontTrack: 1.16,
    rearTrack: 1.28,
    frontZ: -1.56,
    rearZ: 1.54,
    chassisLift: 0.0,
    openBuggyCab: true,
    hullProfile: [
      [-2.16, 0.54],
      [-2.1, 0.84],
      [-1.34, 1.06],
      [-0.58, 1.14],
      [0.64, 1.18],
      [1.72, 1.32],
      [2.1, 1.18],
      [2.14, 0.74],
      [1.54, 0.58],
      [-1.6, 0.52],
    ],
    hullWidth: 1.44,
    cabinProfile: [
      [-0.76, 1.12],
      [-0.24, 1.66],
      [0.72, 1.68],
      [1.32, 1.24],
    ],
    cabinWidth: 1.08,
    gunPos: [0.8, 1.74, -0.18],
    rocketPos: [0.98, 1.14, -0.44],
    rocketTubes: 3,
    exhaustPos: [0.54, 0.84, 2.22],
    fireAnchor: [0, 1.22, -1.28],
    tailLightPos: [0.72, 1.24, 2.13],
    headLightPos: [0.54, 0.88, -2.12],
    destructBase: {
      tailWing: [0, 1.76, 2.02],
      engineGuard: [0, 1.06, 2.14],
      frontRam: [0, 0.7, -2.24],
      roofProp: [0, 1.78, 0.16],
    },
  },
  kostolom: {
    frontRadius: 0.67,
    rearRadius: 0.73,
    frontWidth: 0.5,
    rearWidth: 0.58,
    frontTrack: 1.18,
    rearTrack: 1.26,
    frontZ: -1.58,
    rearZ: 1.52,
    chassisLift: 0.04,
    hullProfile: [
      [-2.22, 0.62],
      [-2.2, 1.06],
      [-1.22, 1.2],
      [0.84, 1.26],
      [2.14, 1.24],
      [2.18, 0.78],
      [1.56, 0.62],
      [-1.66, 0.6],
    ],
    hullWidth: 1.64,
    cabinProfile: [
      [-0.74, 1.2],
      [-0.18, 1.82],
      [0.82, 1.8],
      [1.76, 1.24],
    ],
    cabinWidth: 1.28,
    gunPos: [0.88, 1.84, -0.06],
    rocketPos: [1.02, 1.2, -0.52],
    rocketTubes: 3,
    exhaustPos: [0.6, 0.86, 2.24],
    fireAnchor: [0, 1.48, -1.32],
    tailLightPos: [0.74, 1.08, 2.2],
    headLightPos: [0.64, 0.98, -2.2],
    destructBase: {
      tailWing: [0, 1.54, 2.1],
      engineGuard: [0, 0.96, 2.22],
      frontRam: [0, 0.78, -2.36],
      roofProp: [0, 1.92, 0.28],
    },
  },
  'blue-thunder': {
    frontRadius: 0.68,
    rearRadius: 0.73,
    frontWidth: 0.52,
    rearWidth: 0.58,
    frontTrack: 1.18,
    rearTrack: 1.26,
    frontZ: -1.58,
    rearZ: 1.56,
    chassisLift: 0.08,
    pickupBed: true,
    hullProfile: [
      [-2.22, 0.68],
      [-2.2, 1.18],
      [-1.1, 1.28],
      [0.54, 1.28],
      [0.62, 0.94],
      [2.12, 0.94],
      [2.16, 0.76],
      [1.54, 0.68],
      [-1.64, 0.66],
    ],
    hullWidth: 1.64,
    cabinProfile: [
      [-0.9, 1.26],
      [-0.52, 1.98],
      [0.36, 1.98],
      [0.52, 1.26],
    ],
    cabinWidth: 1.42,
    gunPos: [0.9, 1.94, -0.26],
    rocketPos: [1.02, 1.26, -0.64],
    rocketTubes: 3,
    exhaustPos: [0.56, 0.88, 2.22],
    fireAnchor: [0, 1.36, -1.46],
    tailLightPos: [0.76, 1.14, 2.18],
    headLightPos: [0.64, 1.06, -2.2],
    destructBase: {
      tailWing: [0, 1.66, 2.1],
      engineGuard: [0, 1.02, 2.22],
      frontRam: [0, 0.82, -2.34],
      roofProp: [0, 2.08, 0.36],
    },
  },
  bastion: {
    frontRadius: 0.68,
    rearRadius: 0.74,
    frontWidth: 0.54,
    rearWidth: 0.6,
    frontTrack: 1.24,
    rearTrack: 1.32,
    frontZ: -1.56,
    rearZ: 1.54,
    chassisLift: 0.06,
    hullProfile: [
      [-2.18, 0.66],
      [-2.02, 1.14],
      [-1.1, 1.32],
      [1.22, 1.36],
      [2.1, 1.22],
      [2.14, 0.76],
      [1.46, 0.62],
      [-1.56, 0.62],
    ],
    hullWidth: 1.48,
    cabinProfile: [
      [-0.84, 1.28],
      [-0.36, 1.88],
      [0.84, 1.88],
      [1.54, 1.32],
    ],
    cabinWidth: 1.28,
    gunPos: [0.92, 1.88, -0.1],
    rocketPos: [1.04, 1.24, -0.4],
    rocketTubes: 3,
    exhaustPos: [0.58, 0.9, 2.2],
    fireAnchor: [0, 1.4, -1.26],
    tailLightPos: [0.7, 1.12, 2.14],
    headLightPos: [0.56, 1.02, -2.1],
    destructBase: {
      tailWing: [0, 1.68, 2.02],
      engineGuard: [0, 1.02, 2.18],
      frontRam: [0, 0.78, -2.32],
      roofProp: [0, 1.98, 0.24],
    },
  },
  pilorez: {
    frontRadius: 0.64,
    rearRadius: 0.72,
    frontWidth: 0.46,
    rearWidth: 0.56,
    frontTrack: 1.16,
    rearTrack: 1.26,
    frontZ: -1.62,
    rearZ: 1.54,
    chassisLift: -0.02,
    hullProfile: [
      [-2.32, 0.54],
      [-2.22, 0.84],
      [-1.22, 1.04],
      [0.92, 1.16],
      [2.16, 1.14],
      [2.2, 0.72],
      [1.52, 0.56],
      [-1.7, 0.52],
    ],
    hullWidth: 1.58,
    cabinProfile: [
      [-0.84, 1.04],
      [-0.14, 1.62],
      [0.84, 1.62],
      [1.8, 1.16],
    ],
    cabinWidth: 1.22,
    gunPos: [0.84, 1.66, -0.06],
    rocketPos: [0.98, 1.08, -0.58],
    rocketTubes: 3,
    exhaustPos: [0.56, 0.84, 2.24],
    fireAnchor: [0, 1.14, -1.42],
    tailLightPos: [0.72, 1.04, 2.2],
    headLightPos: [0.6, 0.84, -2.24],
    destructBase: {
      tailWing: [0, 1.56, 2.1],
      engineGuard: [0, 0.94, 2.22],
      frontRam: [0, 0.66, -2.4],
      roofProp: [0, 1.72, 0.34],
    },
  },
  'toxic-crusher': {
    frontRadius: 0.74,
    rearRadius: 0.74,
    frontWidth: 0.6,
    rearWidth: 0.6,
    frontTrack: 1.24,
    rearTrack: 1.28,
    frontZ: -1.56,
    rearZ: 1.56,
    chassisLift: 0.24,
    darkHullPurpleCab: true,
    hullProfile: [
      [-2.16, 0.88],
      [-2.14, 1.42],
      [-1.1, 1.52],
      [2.1, 1.5],
      [2.14, 0.96],
      [1.44, 0.86],
      [-1.54, 0.86],
    ],
    hullWidth: 1.58,
    cabinProfile: [
      [-0.86, 1.5],
      [-0.48, 2.22],
      [0.64, 2.22],
      [0.82, 1.5],
    ],
    cabinWidth: 1.4,
    gunPos: [0.9, 2.16, -0.14],
    rocketPos: [1.02, 1.5, -0.52],
    rocketTubes: 3,
    exhaustPos: [0.58, 1.08, 2.2],
    fireAnchor: [0, 1.64, -1.4],
    tailLightPos: [0.74, 1.34, 2.14],
    headLightPos: [0.64, 1.28, -2.16],
    destructBase: {
      tailWing: [0, 1.9, 2.06],
      engineGuard: [0, 1.22, 2.2],
      frontRam: [0, 1.04, -2.32],
      roofProp: [0, 2.34, 0.14],
    },
  },
  scorch: {
    frontRadius: 0.65,
    rearRadius: 0.73,
    frontWidth: 0.48,
    rearWidth: 0.58,
    frontTrack: 1.16,
    rearTrack: 1.26,
    frontZ: -1.6,
    rearZ: 1.52,
    chassisLift: 0.01,
    hullProfile: [
      [-2.26, 0.58],
      [-2.22, 1.0],
      [-1.16, 1.14],
      [0.88, 1.22],
      [2.14, 1.18],
      [2.18, 0.74],
      [1.52, 0.6],
      [-1.68, 0.56],
    ],
    hullWidth: 1.62,
    cabinProfile: [
      [-0.78, 1.14],
      [-0.2, 1.74],
      [0.72, 1.72],
      [1.8, 1.2],
    ],
    cabinWidth: 1.26,
    gunPos: [0.86, 1.76, -0.1],
    rocketPos: [1.0, 1.14, -0.56],
    rocketTubes: 3,
    exhaustPos: [0.56, 0.84, 2.24],
    fireAnchor: [0, 1.44, -1.36],
    tailLightPos: [0.74, 1.04, 2.18],
    headLightPos: [0.64, 0.92, -2.22],
    destructBase: {
      tailWing: [0, 1.5, 2.1],
      engineGuard: [0, 0.94, 2.22],
      frontRam: [0, 0.72, -2.36],
      roofProp: [0, 1.82, 0.22],
    },
  },
  reaper: {
    frontRadius: 0.68,
    rearRadius: 0.74,
    frontWidth: 0.52,
    rearWidth: 0.6,
    frontTrack: 1.22,
    rearTrack: 1.3,
    frontZ: -1.58,
    rearZ: 1.54,
    chassisLift: 0.06,
    hullProfile: [
      [-2.22, 0.64],
      [-2.16, 1.14],
      [-1.16, 1.28],
      [1.16, 1.32],
      [2.14, 1.26],
      [2.18, 0.78],
      [1.54, 0.64],
      [-1.64, 0.62],
    ],
    hullWidth: 1.66,
    cabinProfile: [
      [-0.86, 1.26],
      [-0.44, 1.94],
      [0.86, 1.92],
      [1.5, 1.32],
    ],
    cabinWidth: 1.38,
    gunPos: [0.92, 1.94, -0.14],
    rocketPos: [1.08, 1.34, -0.34],
    rocketTubes: 6,
    exhaustPos: [0.58, 0.9, 2.24],
    fireAnchor: [0, 1.38, -1.36],
    tailLightPos: [0.76, 1.14, 2.18],
    headLightPos: [0.64, 1.04, -2.18],
    destructBase: {
      tailWing: [0, 1.72, 2.08],
      engineGuard: [0, 1.04, 2.22],
      frontRam: [0, 0.78, -2.36],
      roofProp: [0, 2.02, 0.16],
    },
  },
});

function createRigMaterials(rigSpec, trackDisposables) {
  const pbr = getSharedPbr();
  const track = (m) => {
    trackDisposables.push(m);
    return m;
  };

  const paintMat = track(
    new THREE.MeshStandardMaterial({
      color: rigSpec.bodyColor,
      map: pbr.paint.map,
      normalMap: pbr.paint.normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: pbr.paint.roughnessMap,
      metalnessMap: pbr.paint.metalnessMap,
      metalness: 0.62,
      roughness: 0.3,
      envMapIntensity: 1.4,
    })
  );

  const trimMat = track(
    new THREE.MeshStandardMaterial({
      color: rigSpec.trimColor,
      map: pbr.rust.map,
      normalMap: pbr.rust.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: pbr.rust.roughnessMap,
      metalnessMap: pbr.rust.metalnessMap,
      metalness: 0.52,
      roughness: 0.88,
      envMapIntensity: 0.84,
    })
  );

  const rustMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8b6e5c,
      map: pbr.rust.map,
      normalMap: pbr.rust.normalMap,
      normalScale: new THREE.Vector2(1.08, 1.08),
      roughnessMap: pbr.rust.roughnessMap,
      metalnessMap: pbr.rust.metalnessMap,
      metalness: 0.56,
      roughness: 0.91,
      envMapIntensity: 0.72,
    })
  );

  const darkSteelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x262b33,
      map: pbr.brushedSteel.map,
      normalMap: pbr.brushedSteel.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: pbr.brushedSteel.roughnessMap,
      metalnessMap: pbr.brushedSteel.metalnessMap,
      metalness: 0.82,
      roughness: 0.44,
      envMapIntensity: 1.22,
    })
  );

  const gunMetalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x4b5563,
      map: pbr.brushedSteel.map,
      normalMap: pbr.brushedSteel.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: pbr.brushedSteel.roughnessMap,
      metalnessMap: pbr.brushedSteel.metalnessMap,
      metalness: 0.86,
      roughness: 0.39,
      envMapIntensity: 1.26,
    })
  );

  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2eaf2,
      map: pbr.chrome.map,
      normalMap: pbr.chrome.normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: pbr.chrome.roughnessMap,
      metalness: 0.92,
      roughness: 0.22,
      envMapIntensity: 1.48,
    })
  );

  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: rigSpec.accentHex,
      map: pbr.paint.map,
      normalMap: pbr.paint.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughnessMap: pbr.paint.roughnessMap,
      metalnessMap: pbr.paint.metalnessMap,
      metalness: 0.56,
      roughness: 0.29,
      envMapIntensity: 1.38,
    })
  );

  const orangeBlowerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xea580c,
      map: pbr.paint.map,
      normalMap: pbr.paint.normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      roughnessMap: pbr.paint.roughnessMap,
      metalnessMap: pbr.paint.metalnessMap,
      emissive: 0x431407,
      emissiveIntensity: 0.35,
      metalness: 0.66,
      roughness: 0.28,
      envMapIntensity: 1.4,
    })
  );

  const checkeredBwMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf4f2ee,
      map: pbr.checkeredBw.map,
      normalMap: pbr.checkeredBw.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: pbr.checkeredBw.roughnessMap,
      metalness: 0.36,
      roughness: 0.42,
      envMapIntensity: 1.1,
    })
  );

  const checkeredHazardMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8f6f0,
      map: pbr.checkeredHazard.map,
      normalMap: pbr.checkeredHazard.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: pbr.checkeredHazard.roughnessMap,
      metalness: 0.38,
      roughness: 0.4,
      envMapIntensity: 1.1,
    })
  );

  const radiatorMat = track(
    new THREE.MeshStandardMaterial({
      color: rigSpec.id === 'red-viper' ? 0xdc2626 : 0x524844,
      map: pbr.radiator.map,
      normalMap: pbr.radiator.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: pbr.radiator.roughnessMap,
      emissive: rigSpec.id === 'red-viper' ? 0x7f1111 : 0x261208,
      emissiveIntensity: rigSpec.id === 'red-viper' ? 0.65 : 0.25,
      metalness: 0.78,
      roughness: 0.46,
      envMapIntensity: 1.05,
    })
  );

  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x22201e,
      map: pbr.tire.map,
      normalMap: pbr.tire.normalMap,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: pbr.tire.roughnessMap,
      metalness: 0.02,
      roughness: 0.94,
      envMapIntensity: 0.22,
    })
  );

  const glassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f1a24,
      metalness: 0.85,
      roughness: 0.12,
      envMapIntensity: 1.75,
    })
  );

  const headLightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff6d6,
      emissive: 0xffd584,
      emissiveIntensity: 2.1,
      roughness: 0.15,
      metalness: 0.1,
    })
  );

  const tailLightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff243c,
      emissive: 0xff162e,
      emissiveIntensity: 1.45,
      roughness: 0.18,
      metalness: 0.1,
    })
  );

  const muzzleGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b3532,
      normalMap: pbr.brushedSteel.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: pbr.brushedSteel.roughnessMap,
      emissive: 0xff6b1a,
      emissiveIntensity: 0.0,
      metalness: 0.84,
      roughness: 0.4,
    })
  );

  const emberGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xff7b29,
      emissive: 0xff5a12,
      emissiveIntensity: 1.2,
      roughness: 0.28,
      metalness: 0.2,
    })
  );

  const specialGlowColor =
    rigSpec.id === 'toxic-crusher'
      ? 0xa3e635
      : rigSpec.id === 'reaper'
      ? 0xf59e0b
      : rigSpec.id === 'bastion'
      ? 0x84cc16
      : rigSpec.accentHex;

  const specialGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: specialGlowColor,
      emissive: specialGlowColor,
      emissiveIntensity: 1.65,
      roughness: 0.22,
      metalness: 0.18,
    })
  );

  const warheadMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      normalMap: pbr.brushedSteel.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughnessMap: pbr.brushedSteel.roughnessMap,
      emissive: 0x450a0a,
      emissiveIntensity: 0.35,
      roughness: 0.34,
      metalness: 0.48,
    })
  );

  const nitroOuterMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff8c1a,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  const nitroCoreMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x5ef2ff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  return {
    paintMat,
    trimMat,
    rustMat,
    darkSteelMat,
    gunMetalMat,
    chromeMat,
    accentMat,
    orangeBlowerMat,
    checkeredBwMat,
    checkeredHazardMat,
    radiatorMat,
    tireMat,
    glassMat,
    headLightMat,
    tailLightMat,
    muzzleGlowMat,
    emberGlowMat,
    specialGlowMat,
    warheadMat,
    nitroOuterMat,
    nitroCoreMat,
  };
}

function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, opts = null) {
  const m = new THREE.Mesh(geo, mat);
  if (x || y || z) m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  if (opts) {
    if (opts.castShadow) m.castShadow = true;
    if (opts.receiveShadow) m.receiveShadow = true;
  }
  parent.add(m);
  return m;
}

function buildRollCage(bp, mats, parent, trackGeo, primaryShadowOpts, detailShadowOpts) {
  const lift = bp.chassisLift;
  const hw = bp.cabinWidth * 0.5 + 0.06;
  const roofY = bp.cabinProfile[1][1] + 0.07;
  const frontZ = bp.cabinProfile[0][0] - 0.06;
  const midZ = bp.cabinProfile[1][0] + 0.06;
  const rearTopZ = bp.cabinProfile[2][0] + 0.04;
  const rearDeckZ = bp.rearZ + 0.42;
  const deckY = 1.18 + lift;
  const r = 0.044;

  const cageGeos = [];
  for (const s of [-1, 1]) {
    cageGeos.push(
      makeTubeFromPoints(
        [
          [s * (hw + 0.08), deckY, frontZ - 0.14],
          [s * hw, roofY, midZ],
          [s * hw, roofY, rearTopZ],
          [s * (hw + 0.12), deckY + 0.06, rearDeckZ],
        ],
        r,
        14,
        6
      )
    );
  }
  cageGeos.push(
    makeTubeFromPoints([[-hw, roofY, midZ], [hw, roofY, midZ]], r * 0.92, 4, 6),
    makeTubeFromPoints([[-hw, roofY, rearTopZ], [hw, roofY, rearTopZ]], r * 0.92, 4, 6),
    makeTubeFromPoints([[-hw * 0.92, roofY, midZ], [hw * 0.92, roofY, rearTopZ]], r * 0.72, 4, 6),
    makeTubeFromPoints([[hw * 0.92, roofY, midZ], [-hw * 0.92, roofY, rearTopZ]], r * 0.72, 4, 6)
  );
  const cageGeo = mergeBuffers(cageGeos);
  trackGeo.push(cageGeo);
  addMesh(parent, cageGeo, mats.darkSteelMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);

  const rearXGeos = [
    makeTubeFromPoints([[-hw, roofY - 0.02, rearTopZ], [hw + 0.1, deckY + 0.04, rearDeckZ]], r * 0.9, 6, 6),
    makeTubeFromPoints([[hw, roofY - 0.02, rearTopZ], [-hw - 0.1, deckY + 0.04, rearDeckZ]], r * 0.9, 6, 6),
    makeTubeFromPoints([[-hw - 0.12, deckY + 0.06, rearDeckZ], [hw + 0.12, deckY + 0.06, rearDeckZ]], r * 0.92, 4, 6),
  ];
  const rearXGeo = mergeBuffers(rearXGeos);
  trackGeo.push(rearXGeo);
  addMesh(parent, rearXGeo, mats.rustMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
}

function buildRigDestructibles(rigId, bp, mats, destructibles, trackGeo, trackDisposables, primaryShadowOpts, detailShadowOpts) {
  const { tailWing, engineGuard, frontRam, roofProp } = destructibles;

  const wSpan = bp.rearTrack * 1.5;
  const wingMat = rigId === 'toxic-crusher' ? mats.darkSteelMat : mats.paintMat;

  const bladeGeo = extrudeSideProfile(
    [
      [-0.22, -0.02],
      [-0.14, 0.045],
      [0.2, 0.09],
      [0.24, 0.035],
      [-0.18, -0.045],
    ],
    wSpan,
    0.018,
    0.024
  );
  trackGeo.push(bladeGeo);
  addMesh(tailWing, bladeGeo, wingMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);

  const endPlates = [];
  for (const s of [-1, 1]) {
    const ep = extrudeSideProfile(
      [
        [-0.28, -0.18],
        [-0.22, 0.18],
        [0.24, 0.22],
        [0.28, -0.08],
      ],
      0.06,
      0.012,
      0.012
    );
    ep.translate(s * wSpan * 0.5, -0.02, 0);
    endPlates.push(ep);
  }
  const endPlateGeo = mergeBuffers(endPlates);
  trackGeo.push(endPlateGeo);
  addMesh(tailWing, endPlateGeo, rigId === 'blue-thunder' ? mats.checkeredBwMat : mats.accentMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);

  const struts = [];
  for (const s of [-1, 1]) {
    const st = makeChamferPlate(0.065, 0.44, 0.22, 0.012);
    st.rotateX(-0.22);
    st.translate(s * wSpan * 0.28, -0.22, -0.04);
    struts.push(st);
  }
  const strutGeo = mergeBuffers(struts);
  trackGeo.push(strutGeo);
  addMesh(tailWing, strutGeo, mats.darkSteelMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);

  const wingLamps = [
    (() => {
      const b = makeChamferPlate(wSpan * 0.58, 0.055, 0.065, 0.01);
      b.translate(0, 0.03, 0.21);
      return b;
    })(),
  ];
  if (rigId === 'red-viper') {
    for (const s of [-1, 1]) {
      const sideLamp = makeChamferPlate(0.24, 0.095, 0.08, 0.012);
      sideLamp.translate(s * (wSpan * 0.42), -0.02, 0.22);
      wingLamps.push(sideLamp);
    }
  }
  const wingBrakeGeo = mergeBuffers(wingLamps);
  trackGeo.push(wingBrakeGeo);
  addMesh(tailWing, wingBrakeGeo, mats.tailLightMat);

  const guardW = bp.hullWidth * 0.9;
  const guardFrameGeo = mergeBuffers([
    makeChamferPlate(guardW, 0.08, 0.12, 0.015),
    (() => {
      const b = makeChamferPlate(guardW, 0.08, 0.12, 0.015);
      b.translate(0, -0.44, 0);
      return b;
    })(),
    (() => {
      const l = makeChamferPlate(0.09, 0.52, 0.12, 0.015);
      l.translate(-guardW * 0.48, -0.22, 0);
      return l;
    })(),
    (() => {
      const r = makeChamferPlate(0.09, 0.52, 0.12, 0.015);
      r.translate(guardW * 0.48, -0.22, 0);
      return r;
    })(),
  ]);
  trackGeo.push(guardFrameGeo);
  addMesh(engineGuard, guardFrameGeo, mats.rustMat, 0, 0.16, 0, 0, 0, 0, detailShadowOpts);

  const slats = [];
  for (let i = 0; i < 4; i += 1) {
    const sl = makeChamferPlate(guardW * 0.88, 0.052, 0.09, 0.008);
    sl.rotateX(0.32);
    sl.translate(0, 0.08 - i * 0.11, 0.02);
    slats.push(sl);
  }
  const slatGeo = mergeBuffers(slats);
  trackGeo.push(slatGeo);
  addMesh(engineGuard, slatGeo, rigId === 'kostolom' ? mats.checkeredHazardMat : mats.darkSteelMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);

  const ramW = bp.hullWidth * 1.18;
  if (rigId === 'kostolom' || rigId === 'reaper' || rigId === 'scorch') {
    const plowGeo = extrudeTopProfile(
      [
        [-ramW * 0.52, 0.16],
        [-ramW * 0.36, -0.34],
        [0, -0.54],
        [ramW * 0.36, -0.34],
        [ramW * 0.52, 0.16],
        [ramW * 0.34, 0.2],
        [0, -0.14],
        [-ramW * 0.34, 0.2],
      ],
      0.52,
      0.028,
      0.028
    );
    trackGeo.push(plowGeo);
    addMesh(frontRam, plowGeo, rigId === 'reaper' ? mats.trimMat : mats.rustMat, 0, -0.02, 0, 0.12, 0, 0, primaryShadowOpts);

    const teeth = [];
    const spikeCount = rigId === 'kostolom' ? 7 : 5;
    for (let i = 0; i < spikeCount; i += 1) {
      const frac = i / (spikeCount - 1) - 0.5;
      const sx = frac * ramW * 0.86;
      const sz = -0.34 + Math.abs(frac) * 0.36;
      const sp = new THREE.ConeGeometry(0.055, 0.34, 6);
      sp.rotateX(-Math.PI * 0.44);
      sp.translate(sx, 0.12, sz - 0.16);
      teeth.push(sp);
    }
    const teethGeo = mergeBuffers(teeth);
    trackGeo.push(teethGeo);
    addMesh(frontRam, teethGeo, mats.chromeMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
  } else {
    const barGeos = [
      makeTubeFromPoints(
        [
          [-ramW * 0.48, -0.12, 0.18],
          [-ramW * 0.42, -0.1, -0.22],
          [0, -0.12, -0.36],
          [ramW * 0.42, -0.1, -0.22],
          [ramW * 0.48, -0.12, 0.18],
        ],
        0.055,
        12,
        6
      ),
      makeTubeFromPoints(
        [
          [-ramW * 0.44, 0.24, 0.12],
          [-ramW * 0.36, 0.24, -0.18],
          [0, 0.28, -0.28],
          [ramW * 0.36, 0.24, -0.18],
          [ramW * 0.44, 0.24, 0.12],
        ],
        0.048,
        12,
        6
      ),
      makeTubeFromPoints([[-ramW * 0.24, -0.14, -0.28], [-ramW * 0.22, 0.28, -0.22]], 0.042, 3, 6),
      makeTubeFromPoints([[ramW * 0.24, -0.14, -0.28], [ramW * 0.22, 0.28, -0.22]], 0.042, 3, 6),
    ];
    const barGeo = mergeBuffers(barGeos);
    trackGeo.push(barGeo);
    addMesh(frontRam, barGeo, mats.darkSteelMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);

    const skidGeo = makeChamferPlate(ramW * 0.62, 0.08, 0.46, 0.015);
    trackGeo.push(skidGeo);
    addMesh(frontRam, skidGeo, mats.rustMat, 0, -0.18, -0.12, -0.42, 0, 0, detailShadowOpts);

    const fangs = [];
    for (const s of [-1, 1]) {
      const f = new THREE.ConeGeometry(0.05, 0.26, 6);
      f.translate(0, 0.13, 0);
      f.rotateX(-Math.PI * 0.46);
      f.translate(s * ramW * 0.3, 0.08, -0.28);
      fangs.push(f);
    }
    const fangGeo = mergeBuffers(fangs);
    trackGeo.push(fangGeo);
    addMesh(frontRam, fangGeo, mats.accentMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
  }

  const animatedRoofHandles = {};

  if (rigId === 'bastion') {
    const turretBase = new THREE.CylinderGeometry(0.54, 0.62, 0.22, 12);
    trackGeo.push(turretBase);
    addMesh(roofProp, turretBase, mats.paintMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);

    const domeGroup = new THREE.Group();
    domeGroup.position.y = 0.14;
    roofProp.add(domeGroup);

    const cageRibs = [];
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const rib = new THREE.TorusGeometry(0.46, 0.032, 6, 14, Math.PI);
      rib.rotateY(a);
      cageRibs.push(rib);
    }
    const crownRing = new THREE.TorusGeometry(0.46, 0.036, 6, 16);
    crownRing.rotateX(Math.PI / 2);
    cageRibs.push(crownRing);
    const cageGeo = mergeBuffers(cageRibs);
    trackGeo.push(cageGeo);
    addMesh(domeGroup, cageGeo, mats.rustMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);

    const skullCore = new THREE.DodecahedronGeometry(0.32, 1);
    skullCore.scale(0.92, 1.04, 1.08);
    trackGeo.push(skullCore);
    addMesh(domeGroup, skullCore, mats.darkSteelMat, 0, 0.2, 0, 0, 0, 0, detailShadowOpts);

    const visorGeo = makeChamferPlate(0.42, 0.12, 0.14, 0.015);
    trackGeo.push(visorGeo);
    addMesh(domeGroup, visorGeo, mats.specialGlowMat, 0, 0.22, -0.26);

    const spikeRing = [];
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * Math.PI * 2;
      const sp = new THREE.ConeGeometry(0.048, 0.28, 6);
      sp.rotateZ(-Math.PI * 0.32);
      sp.translate(0.5, 0.22, 0);
      sp.rotateY(a);
      spikeRing.push(sp);
    }
    const topSp = new THREE.ConeGeometry(0.06, 0.34, 6);
    topSp.translate(0, 0.62, 0);
    spikeRing.push(topSp);
    const spikeRingGeo = mergeBuffers(spikeRing);
    trackGeo.push(spikeRingGeo);
    addMesh(domeGroup, spikeRingGeo, mats.chromeMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
    animatedRoofHandles.turretDome = domeGroup;
  } else if (rigId === 'toxic-crusher') {
    const spineBase = makeChamferPlate(0.32, 0.12, 1.48, 0.025);
    trackGeo.push(spineBase);
    addMesh(roofProp, spineBase, mats.darkSteelMat, 0, -0.02, 0.14, 0, 0, 0, detailShadowOpts);

    const dorsalFinGeos = [];
    const finSpecs = [
      [-0.44, 0.44, -0.18],
      [-0.14, 0.58, -0.1],
      [0.18, 0.66, 0.02],
      [0.48, 0.54, 0.14],
      [0.78, 0.38, 0.24],
    ];
    for (const [fz, fh, tilt] of finSpecs) {
      const sp = new THREE.ConeGeometry(0.11, fh, 5);
      sp.rotateX(tilt);
      sp.translate(0, fh * 0.44, fz);
      dorsalFinGeos.push(sp);
      for (const sx of [-0.22, 0.22]) {
        const sideSp = new THREE.ConeGeometry(0.055, fh * 0.62, 5);
        sideSp.rotateZ(-Math.sign(sx) * 0.42);
        sideSp.translate(sx, fh * 0.24, fz);
        dorsalFinGeos.push(sideSp);
      }
    }
    const dorsalGeo = mergeBuffers(dorsalFinGeos);
    trackGeo.push(dorsalGeo);
    addMesh(roofProp, dorsalGeo, mats.specialGlowMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);
  } else if (rigId === 'reaper') {
    const bridgeGeo = makeChamferPlate(1.24, 0.12, 0.34, 0.02);
    trackGeo.push(bridgeGeo);
    addMesh(roofProp, bridgeGeo, mats.darkSteelMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);

    const bases = [];
    for (const bx of [-0.42, 0.42]) {
      const b = new THREE.CylinderGeometry(0.13, 0.15, 0.09, 10);
      b.translate(bx, 0.09, 0);
      bases.push(b);
    }
    const basesGeo = mergeBuffers(bases);
    trackGeo.push(basesGeo);
    addMesh(roofProp, basesGeo, mats.trimMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);

    const beacons = [];
    const domeGeo = new THREE.CylinderGeometry(0.105, 0.115, 0.16, 10);
    const reflectorGeo = makeChamferPlate(0.14, 0.12, 0.04, 0.008);
    trackGeo.push(domeGeo, reflectorGeo);

    for (const bx of [-0.42, 0.42]) {
      const beaconGroup = new THREE.Group();
      beaconGroup.position.set(bx, 0.21, 0);
      roofProp.add(beaconGroup);

      addMesh(beaconGroup, domeGeo, mats.specialGlowMat);
      addMesh(beaconGroup, reflectorGeo, mats.chromeMat);

      const halo = makeSafeHalo(0xffaa00, 1.15, 0.72);
      halo.position.set(0, 0.04, 0);
      beaconGroup.add(halo);
      trackDisposables.push(halo.material);
      beacons.push({ group: beaconGroup, halo });
    }
    animatedRoofHandles.beacons = beacons;
  } else if (rigId === 'kostolom') {
    const barGeo = makeTubeFromPoints(
      [
        [-0.64, -0.06, 0],
        [-0.56, 0.26, 0],
        [0.56, 0.26, 0],
        [0.64, -0.06, 0],
      ],
      0.044,
      10,
      6
    );
    trackGeo.push(barGeo);
    addMesh(roofProp, barGeo, mats.darkSteelMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);

    const hornGeos = [];
    for (const s of [-1, 1]) {
      hornGeos.push(
        makeTubeFromPoints(
          [
            [s * 0.42, 0.26, 0],
            [s * 0.76, 0.36, -0.18],
            [s * 0.94, 0.56, -0.42],
          ],
          0.042,
          8,
          6
        )
      );
    }
    for (let i = -2; i <= 2; i += 1) {
      const sp = new THREE.ConeGeometry(0.036, 0.2, 6);
      sp.translate(i * 0.18, 0.36, 0);
      hornGeos.push(sp);
    }
    const hornGeo = mergeBuffers(hornGeos);
    trackGeo.push(hornGeo);
    addMesh(roofProp, hornGeo, mats.checkeredHazardMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
  } else if (rigId === 'blue-thunder') {
    const rackGeo = mergeBuffers([
      makeTubeFromPoints([[-0.7, -0.18, 0], [-0.64, 0.22, 0], [0.64, 0.22, 0], [0.7, -0.18, 0]], 0.042, 8, 6),
      makeTubeFromPoints([[-0.66, 0.06, 0], [0.66, 0.06, 0]], 0.03, 4, 6),
    ]);
    trackGeo.push(rackGeo);
    addMesh(roofProp, rackGeo, mats.darkSteelMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);

    const dishGeo = new THREE.CylinderGeometry(0.32, 0.06, 0.14, 12);
    dishGeo.rotateX(-0.55);
    trackGeo.push(dishGeo);
    addMesh(roofProp, dishGeo, mats.chromeMat, 0, 0.36, -0.06, 0, 0, 0, detailShadowOpts);

    const spikes = [];
    for (const sx of [-0.52, 0.52]) {
      const sp = new THREE.ConeGeometry(0.038, 0.24, 6);
      sp.translate(sx, 0.36, 0);
      spikes.push(sp);
    }
    const spGeo = mergeBuffers(spikes);
    trackGeo.push(spGeo);
    addMesh(roofProp, spGeo, mats.accentMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
  } else if (rigId === 'pilorez') {
    const finGeo = extrudeSideProfile(
      [
        [-0.54, 0],
        [-0.12, 0.38],
        [0.48, 0.28],
        [0.58, 0],
      ],
      0.08,
      0.015,
      0.015
    );
    trackGeo.push(finGeo);
    addMesh(roofProp, finGeo, mats.paintMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);

    const neonBarGeo = makeChamferPlate(0.96, 0.075, 0.12, 0.012);
    trackGeo.push(neonBarGeo);
    addMesh(roofProp, neonBarGeo, mats.specialGlowMat, 0, 0.05, -0.26);
  } else {
    const scoopGeo = extrudeSideProfile(
      [
        [-0.44, 0],
        [-0.36, 0.22],
        [0.36, 0.18],
        [0.46, 0],
      ],
      0.66,
      0.025,
      0.03
    );
    trackGeo.push(scoopGeo);
    addMesh(roofProp, scoopGeo, mats.paintMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);

    const lampBarGeo = makeChamferPlate(0.92, 0.12, 0.14, 0.018);
    trackGeo.push(lampBarGeo);
    addMesh(roofProp, lampBarGeo, mats.darkSteelMat, 0, 0.14, -0.34, 0, 0, 0, detailShadowOpts);

    const ledGeo = makeChamferPlate(0.76, 0.065, 0.05, 0.008);
    trackGeo.push(ledGeo);
    addMesh(roofProp, ledGeo, mats.headLightMat, 0, 0.14, -0.41);
  }

  return animatedRoofHandles;
}

function buildRigSignatureDetails(rigId, bp, mats, chassisGroup, trackGeo, primaryShadowOpts, detailShadowOpts) {
  const handles = {
    radiatorFan: null,
    blowerPulley: null,
    turboDrums: [],
    sawblades: [],
    emberMats: [],
  };
  const lift = bp.chassisLift;

  const radBoxGeo = makeChamferPlate(1.04, 0.56, 0.28, 0.03);
  trackGeo.push(radBoxGeo);
  addMesh(chassisGroup, radBoxGeo, mats.radiatorMat, 0, 1.06 + lift, 1.86, 0.18, 0, 0, detailShadowOpts);

  if (rigId === 'red-viper') {
    const fan = addMesh(chassisGroup, getRadiatorFanGeo(), mats.accentMat, 0, 1.08 + lift, 2.02, 0.18, 0, 0, detailShadowOpts);
    handles.radiatorFan = fan;

    const hoseGeos = [
      makeTubeFromPoints([[-0.44, 1.28, 1.8], [-0.54, 1.18, 1.26], [-0.4, 0.96, 0.9]], 0.038, 8, 6),
      makeTubeFromPoints([[0.44, 1.28, 1.8], [0.54, 1.18, 1.26], [0.4, 0.96, 0.9]], 0.038, 8, 6),
    ];
    const hoseGeo = mergeBuffers(hoseGeos);
    trackGeo.push(hoseGeo);
    addMesh(chassisGroup, hoseGeo, mats.accentMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);

    const seatsGeo = mergeBuffers([
      (() => {
        const s1 = makeChamferPlate(0.36, 0.54, 0.28, 0.025);
        s1.rotateX(-0.18);
        s1.translate(-0.26, 1.32, 0.34);
        return s1;
      })(),
      (() => {
        const s2 = makeChamferPlate(0.36, 0.54, 0.28, 0.025);
        s2.rotateX(-0.18);
        s2.translate(0.26, 1.32, 0.34);
        return s2;
      })(),
      (() => {
        const dash = makeChamferPlate(0.96, 0.22, 0.34, 0.025);
        dash.translate(0, 1.22, -0.44);
        return dash;
      })(),
    ]);
    trackGeo.push(seatsGeo);
    addMesh(chassisGroup, seatsGeo, mats.darkSteelMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);

    const hoodIntake = extrudeSideProfile(
      [
        [-0.42, 0],
        [-0.32, 0.18],
        [0.44, 0.22],
        [0.48, 0],
      ],
      0.56,
      0.025,
      0.03
    );
    trackGeo.push(hoodIntake);
    addMesh(chassisGroup, hoodIntake, mats.darkSteelMat, 0, 1.02, -1.24, 0.08, 0, 0, detailShadowOpts);
  } else if (rigId === 'kostolom') {
    addMesh(chassisGroup, getV8BlowerGeo(), mats.orangeBlowerMat, 0, 1.32 + lift, -1.32, 0, 0, 0, primaryShadowOpts);
    const scoopLipGeo = makeChamferPlate(0.5, 0.14, 0.18, 0.018);
    trackGeo.push(scoopLipGeo);
    addMesh(chassisGroup, scoopLipGeo, mats.chromeMat, 0, 1.62 + lift, -1.72, 0, 0, 0, detailShadowOpts);
    const pulley = addMesh(chassisGroup, getPulleyGeo(), mats.chromeMat, 0, 1.28 + lift, -1.78, 0, 0, 0, detailShadowOpts);
    handles.blowerPulley = pulley;

    const stacks = [];
    for (const sx of [-0.7, 0.7]) {
      stacks.push(
        makeTubeFromPoints(
          [
            [sx, 1.06 + lift, 0.84],
            [sx * 1.12, 1.66 + lift, 1.22],
            [sx * 1.16, 2.18 + lift, 1.56],
          ],
          0.088,
          10,
          8
        )
      );
    }
    const stackGeo = mergeBuffers(stacks);
    trackGeo.push(stackGeo);
    addMesh(chassisGroup, stackGeo, mats.chromeMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);

    const sidePlates = [];
    for (const s of [-1, 1]) {
      const p = makeChamferPlate(0.14, 0.42, 1.62, 0.02);
      p.rotateZ(-s * 0.08);
      p.translate(s * 0.88, 0.96 + lift, 0);
      sidePlates.push(p);
    }
    const armorPlateGeo = mergeBuffers(sidePlates);
    trackGeo.push(armorPlateGeo);
    addMesh(chassisGroup, armorPlateGeo, mats.rustMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
  } else if (rigId === 'blue-thunder') {
    const bedSides = [];
    for (const s of [-1, 1]) {
      const wall = makeChamferPlate(0.18, 0.42, 1.6, 0.02);
      wall.translate(s * 0.74, 1.16 + lift, 1.34);
      bedSides.push(wall);
    }
    const tailgate = makeChamferPlate(1.56, 0.38, 0.14, 0.02);
    tailgate.translate(0, 1.12 + lift, 2.08);
    bedSides.push(tailgate);
    const bedWallGeo = mergeBuffers(bedSides);
    trackGeo.push(bedWallGeo);
    addMesh(chassisGroup, bedWallGeo, mats.paintMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);

    const cradles = [];
    for (const dx of [-0.42, 0.42]) {
      const c = makeChamferPlate(0.44, 0.24, 0.96, 0.02);
      c.translate(dx, 1.12 + lift, 1.28);
      cradles.push(c);
      const drum = addMesh(chassisGroup, getTurboDrumGeo(), mats.chromeMat, dx, 1.48 + lift, 1.28, 0, 0, 0, detailShadowOpts);
      handles.turboDrums.push(drum);
    }
    const cradleGeo = mergeBuffers(cradles);
    trackGeo.push(cradleGeo);
    addMesh(chassisGroup, cradleGeo, mats.darkSteelMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);

    const spikeCluster = [];
    for (const fz of [bp.frontZ, bp.rearZ]) {
      for (const s of [-1, 1]) {
        for (let k = -1; k <= 1; k += 1) {
          const sp = new THREE.ConeGeometry(0.044, 0.22, 6);
          sp.rotateZ(-s * Math.PI * 0.44);
          sp.translate(s * 1.0, 1.18 + lift, fz + k * 0.34);
          spikeCluster.push(sp);
        }
      }
    }
    const spikeGeo = mergeBuffers(spikeCluster);
    trackGeo.push(spikeGeo);
    addMesh(chassisGroup, spikeGeo, mats.trimMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
  } else if (rigId === 'bastion') {
    const sponsons = [];
    for (const s of [-1, 1]) {
      const sp = extrudeSideProfile(
        [
          [-1.08, 0.78 + lift],
          [-0.86, 1.24 + lift],
          [0.92, 1.28 + lift],
          [1.14, 0.84 + lift],
        ],
        0.26,
        0.028,
        0.028
      );
      sp.translate(s * 0.84, 0, 0.04);
      sponsons.push(sp);
    }
    const sponsonGeo = mergeBuffers(sponsons);
    trackGeo.push(sponsonGeo);
    addMesh(chassisGroup, sponsonGeo, mats.trimMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);

    const visorShieldGeo = makeChamferPlate(1.18, 0.26, 0.14, 0.02);
    trackGeo.push(visorShieldGeo);
    addMesh(chassisGroup, visorShieldGeo, mats.rustMat, 0, 1.56 + lift, -0.66, -0.42, 0, 0, detailShadowOpts);
  } else if (rigId === 'pilorez') {
    const armGeos = [];
    const exhaustGeos = [];
    const hubCapGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.12, 10);
    trackGeo.push(hubCapGeo);

    for (const s of [-1, 1]) {
      armGeos.push(
        makeTubeFromPoints(
          [
            [s * 0.78, 0.78, -0.14],
            [s * 1.18, 0.74, -0.1],
            [s * 1.4, 0.72, -0.06],
          ],
          0.048,
          6,
          6
        )
      );

      const sawGroup = new THREE.Group();
      sawGroup.position.set(s * 1.42, 0.72, -0.06);
      chassisGroup.add(sawGroup);
      addMesh(sawGroup, getSawbladeGeo(0.42), mats.chromeMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
      addMesh(sawGroup, hubCapGeo, mats.accentMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
      handles.sawblades.push({ group: sawGroup, side: s });

      exhaustGeos.push(
        makeTubeFromPoints(
          [
            [s * 0.78, 0.68, 0.26],
            [s * 0.9, 0.76, 1.24],
            [s * 0.74, 1.24, 2.02],
            [s * 0.68, 1.64, 2.26],
          ],
          0.066,
          12,
          8
        )
      );
    }
    const armGeo = mergeBuffers(armGeos);
    const exhaustGeo = mergeBuffers(exhaustGeos);
    trackGeo.push(armGeo, exhaustGeo);
    addMesh(chassisGroup, armGeo, mats.darkSteelMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
    addMesh(chassisGroup, exhaustGeo, mats.chromeMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
  } else if (rigId === 'toxic-crusher') {
    const doors = [];
    for (const s of [-1, 1]) {
      const d = makeChamferPlate(0.14, 0.56, 1.22, 0.018);
      d.translate(s * 0.8, 1.32 + lift, -0.1);
      doors.push(d);
    }
    const doorGeo = mergeBuffers(doors);
    trackGeo.push(doorGeo);
    addMesh(chassisGroup, doorGeo, mats.checkeredHazardMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);

    const tanks = [];
    const stacks = [];
    for (const tx of [-0.52, 0.52]) {
      const t = new THREE.CylinderGeometry(0.16, 0.16, 0.96, 10);
      t.rotateX(Math.PI / 2);
      t.translate(tx, 1.54 + lift, 1.36);
      tanks.push(t);

      stacks.push(
        makeTubeFromPoints(
          [
            [tx * 1.25, 1.32 + lift, 0.78],
            [tx * 1.36, 1.98 + lift, 0.96],
            [tx * 1.38, 2.48 + lift, 1.18],
          ],
          0.078,
          8,
          7
        )
      );
    }
    const tankGeo = mergeBuffers(tanks);
    const stackGeo = mergeBuffers(stacks);
    trackGeo.push(tankGeo, stackGeo);
    addMesh(chassisGroup, tankGeo, mats.specialGlowMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
    addMesh(chassisGroup, stackGeo, mats.darkSteelMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);

    addMesh(chassisGroup, getV8BlowerGeo(), mats.darkSteelMat, 0, 1.58 + lift, -1.42, 0, 0, 0, primaryShadowOpts);
  } else if (rigId === 'scorch') {
    addMesh(chassisGroup, getV8BlowerGeo(), mats.chromeMat, 0, 1.24 + lift, -1.36, 0, 0, 0, primaryShadowOpts);
    const pulley = addMesh(chassisGroup, getPulleyGeo(), mats.accentMat, 0, 1.2 + lift, -1.82, 0, 0, 0, detailShadowOpts);
    handles.blowerPulley = pulley;

    const louverParts = [];
    for (let i = 0; i < 5; i += 1) {
      const sl = makeChamferPlate(1.12, 0.055, 0.19, 0.008);
      sl.rotateX(0.38);
      sl.translate(0, 1.64 - i * 0.105, 0.9 + i * 0.18);
      louverParts.push(sl);
    }
    const louverGeo = mergeBuffers(louverParts);
    trackGeo.push(louverGeo);
    addMesh(chassisGroup, louverGeo, mats.darkSteelMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);

    const ventCasings = [];
    const emberSlots = [];
    for (const s of [-1, 1]) {
      const vc = makeChamferPlate(0.14, 0.16, 0.94, 0.02);
      vc.translate(s * 0.86, 0.72, -0.06);
      ventCasings.push(vc);
      const em = makeChamferPlate(0.06, 0.09, 0.76, 0.008);
      em.translate(s * 0.92, 0.72, -0.06);
      emberSlots.push(em);
    }
    const ventGeo = mergeBuffers(ventCasings);
    const emberGeo = mergeBuffers(emberSlots);
    trackGeo.push(ventGeo, emberGeo);
    addMesh(chassisGroup, ventGeo, mats.darkSteelMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
    addMesh(chassisGroup, emberGeo, mats.emberGlowMat);
    handles.emberMats.push(mats.emberGlowMat);
  } else if (rigId === 'reaper') {
    const crimsonParts = [
      (() => {
        const s = makeChamferPlate(0.46, 0.06, 1.66, 0.012);
        s.rotateX(0.05);
        s.translate(0, 1.26 + lift, -1.16);
        return s;
      })(),
      (() => {
        const sh = makeChamferPlate(1.26, 0.14, 0.12, 0.015);
        sh.rotateX(-0.35);
        sh.translate(0, 1.7 + lift, -0.62);
        return sh;
      })(),
    ];
    for (const s of [-1, 1]) {
      const ch = makeChamferPlate(0.18, 0.44, 1.66, 0.025);
      ch.rotateZ(-s * 0.08);
      ch.translate(s * 0.9, 1.04 + lift, 0.04);
      crimsonParts.push(ch);
    }
    const crimsonGeo = mergeBuffers(crimsonParts);
    trackGeo.push(crimsonGeo);
    addMesh(chassisGroup, crimsonGeo, mats.trimMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
  }

  return handles;
}

export function createWarRig(rigId = 'red-viper', options = {}) {
  const rigSpec = WAR_RIG_BY_ID[rigId] || WAR_RIGS[0];
  const bp = RIG_BLUEPRINTS[rigSpec.id] || RIG_BLUEPRINTS['red-viper'];
  const allowCast = options.castShadow !== undefined ? Boolean(options.castShadow) : true;
  const allowReceive = options.receiveShadow !== undefined ? Boolean(options.receiveShadow) : true;
  const primaryShadowOpts = { castShadow: allowCast, receiveShadow: allowReceive };
  const detailShadowOpts = { castShadow: false, receiveShadow: allowReceive };

  const trackDisposables = [];
  const trackGeos = [];
  const mats = createRigMaterials(rigSpec, trackDisposables);

  const root = new THREE.Group();
  root.name = `war-rig-${rigSpec.id}`;

  const chassisGroup = new THREE.Group();
  chassisGroup.name = 'chassis';
  root.add(chassisGroup);

  const lift = bp.chassisLift;

  const hullGeo = extrudeSideProfile(bp.hullProfile, bp.hullWidth, 0.06, 0.09);
  trackGeos.push(hullGeo);
  addMesh(
    chassisGroup,
    hullGeo,
    bp.darkHullPurpleCab ? mats.darkSteelMat : mats.paintMat,
    0,
    0,
    0,
    0,
    0,
    0,
    primaryShadowOpts
  );

  if (bp.openBuggyCab) {
    const roofPlateGeo = extrudeSideProfile(
      [
        [-0.3, 1.62],
        [0.72, 1.64],
        [0.86, 1.54],
        [-0.2, 1.54],
      ],
      bp.cabinWidth * 0.96,
      0.025,
      0.03
    );
    const firewallGeo = makeChamferPlate(bp.cabinWidth * 0.92, 0.48, 0.14, 0.02);
    firewallGeo.translate(0, 1.34, 0.88);
    const cabGeo = mergeBuffers([roofPlateGeo, firewallGeo]);
    trackGeos.push(cabGeo);
    addMesh(chassisGroup, cabGeo, mats.paintMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);

    const visorGeo = makeChamferPlate(bp.cabinWidth * 0.88, 0.24, 0.08, 0.015);
    trackGeos.push(visorGeo);
    addMesh(chassisGroup, visorGeo, mats.glassMat, 0, 1.44, -0.48, -0.58, 0, 0, detailShadowOpts);
  } else {
    const cabinGeo = extrudeSideProfile(bp.cabinProfile, bp.cabinWidth, 0.048, 0.07);
    trackGeos.push(cabinGeo);
    addMesh(chassisGroup, cabinGeo, mats.paintMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);

    const glassProfile = bp.cabinProfile.map(([z, y], idx) => [
      z + (idx === 0 ? 0.06 : idx === 3 ? -0.06 : 0),
      y + (idx === 0 || idx === 3 ? 0.04 : -0.06),
    ]);
    const glassGeo = extrudeSideProfile(glassProfile, bp.cabinWidth + 0.09, 0.022, 0.024);
    trackGeos.push(glassGeo);
    addMesh(chassisGroup, glassGeo, mats.glassMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
  }

  const underbodyGeo = mergeBuffers([
    (() => {
      const skid = makeChamferPlate(bp.hullWidth * 0.72, 0.24, 3.64, 0.04);
      skid.translate(0, 0.54 + lift, 0);
      return skid;
    })(),
    (() => {
      const slL = makeChamferPlate(0.24, 0.18, 1.54, 0.028);
      slL.translate(-bp.hullWidth * 0.54, 0.62 + lift, 0);
      return slL;
    })(),
    (() => {
      const slR = makeChamferPlate(0.24, 0.18, 1.54, 0.028);
      slR.translate(bp.hullWidth * 0.54, 0.62 + lift, 0);
      return slR;
    })(),
  ]);
  trackGeos.push(underbodyGeo);
  addMesh(chassisGroup, underbodyGeo, mats.darkSteelMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);

  const axlesGeo = mergeBuffers([
    (() => {
      const f = getDiffAxleGeo(bp.frontTrack * 2).clone();
      f.translate(0, bp.frontRadius * 0.88, bp.frontZ);
      return f;
    })(),
    (() => {
      const r = getDiffAxleGeo(bp.rearTrack * 2).clone();
      r.translate(0, bp.rearRadius * 0.88, bp.rearZ);
      return r;
    })(),
  ]);
  trackGeos.push(axlesGeo);
  addMesh(chassisGroup, axlesGeo, mats.rustMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);

  const fenderMat =
    rigSpec.id === 'blue-thunder'
      ? mats.checkeredBwMat
      : rigSpec.id === 'toxic-crusher'
      ? mats.darkSteelMat
      : mats.trimMat;

  const fenderCoords = [
    { x: -bp.hullWidth * 0.56, y: bp.frontRadius + 0.36 + lift * 0.4, z: bp.frontZ, side: -1 },
    { x: bp.hullWidth * 0.56, y: bp.frontRadius + 0.36 + lift * 0.4, z: bp.frontZ, side: 1 },
    { x: -bp.hullWidth * 0.58, y: bp.rearRadius + 0.38 + lift * 0.4, z: bp.rearZ, side: -1 },
    { x: bp.hullWidth * 0.58, y: bp.rearRadius + 0.38 + lift * 0.4, z: bp.rearZ, side: 1 },
  ];
  const fenderParts = fenderCoords.map((fc) => {
    const f = extrudeSideProfile(
      [
        [-0.62, -0.14],
        [-0.44, 0.16],
        [0.44, 0.16],
        [0.62, -0.14],
        [0.46, -0.18],
        [0.32, 0.04],
        [-0.32, 0.04],
        [-0.46, -0.18],
      ],
      0.32,
      0.018,
      0.022
    );
    f.rotateZ(fc.side * -0.12);
    f.translate(fc.x, fc.y, fc.z);
    return f;
  });
  const fendersGeo = mergeBuffers(fenderParts);
  trackGeos.push(fendersGeo);
  addMesh(chassisGroup, fendersGeo, fenderMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);

  buildRollCage(bp, mats, chassisGroup, trackGeos, primaryShadowOpts, detailShadowOpts);

  const sigHandles = buildRigSignatureDetails(
    rigSpec.id,
    bp,
    mats,
    chassisGroup,
    trackGeos,
    primaryShadowOpts,
    detailShadowOpts
  );

  const wheelDefs = [
    { x: -bp.frontTrack, z: bp.frontZ, radius: bp.frontRadius, width: bp.frontWidth, front: true, side: -1 },
    { x: bp.frontTrack, z: bp.frontZ, radius: bp.frontRadius, width: bp.frontWidth, front: true, side: 1 },
    { x: -bp.rearTrack, z: bp.rearZ, radius: bp.rearRadius, width: bp.rearWidth, front: false, side: -1 },
    { x: bp.rearTrack, z: bp.rearZ, radius: bp.rearRadius, width: bp.rearWidth, front: false, side: 1 },
  ];

  const contactAoGroup = new THREE.Group();
  contactAoGroup.name = 'contact-ao-group';
  contactAoGroup.position.set(0, 0.032, 0);
  root.add(contactAoGroup);

  const wheels = [];
  const tireShadows = [];
  const suspensionCorners = [];

  for (let i = 0; i < 4; i += 1) {
    const wd = wheelDefs[i];
    const basePos = new THREE.Vector3(wd.x, wd.radius, wd.z);

    const pivot = new THREE.Group();
    pivot.position.copy(basePos);
    root.add(pivot);

    const spinGroup = new THREE.Group();
    pivot.add(spinGroup);

    const tireMesh = addMesh(
      spinGroup,
      getKnobbyTireGeo(wd.radius, wd.width),
      mats.tireMat,
      0,
      0,
      0,
      0,
      0,
      0,
      primaryShadowOpts
    );
    addMesh(spinGroup, getMetallicRimGeo(wd.radius, wd.width), mats.darkSteelMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
    addMesh(spinGroup, getBeadlockRingGeo(wd.radius, wd.width, wd.side), mats.accentMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
    addMesh(pivot, getBrakeDiscGeo(wd.radius, wd.width, wd.side), mats.chromeMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);

    const tireShadow = makeSafeContactShadow(wd.width * 1.65, wd.radius * 2.15, 0.9, 'tire');
    tireShadow.position.set(wd.x, 0.006, wd.z);
    contactAoGroup.add(tireShadow);
    tireShadows.push(tireShadow);
    trackDisposables.push(tireShadow.geometry, tireShadow.material);

    wheels.push({
      pivot,
      spinGroup,
      mesh: tireMesh,
      front: wd.front,
      side: wd.side,
      basePos,
      radius: wd.radius,
      detached: false,
    });

    const innerX = wd.side * (bp.hullWidth * 0.35);
    const armSpan = Math.abs(wd.x) - Math.abs(innerX) - wd.width * 0.22;
    const armGeo = getWishboneArmGeo(Math.max(0.36, armSpan), 0.44);

    const lowerPivot = new THREE.Group();
    lowerPivot.position.set(innerX, 0.56 + lift, wd.z);
    chassisGroup.add(lowerPivot);
    addMesh(lowerPivot, armGeo, mats.rustMat, 0, 0, 0, 0, wd.side < 0 ? Math.PI : 0, 0, detailShadowOpts);

    const upperPivot = new THREE.Group();
    upperPivot.position.set(innerX, 0.84 + lift, wd.z);
    chassisGroup.add(upperPivot);
    addMesh(upperPivot, armGeo, mats.darkSteelMat, 0, 0, 0, 0, wd.side < 0 ? Math.PI : 0, 0, detailShadowOpts);

    const shockTopY = 1.2 + lift;
    const shockBotY = wd.radius + 0.02;
    const shockTopX = wd.side * (Math.abs(innerX) + armSpan * 0.48);
    const shockHeight = Math.max(0.46, shockTopY - shockBotY);

    const shockGroup = new THREE.Group();
    shockGroup.position.set(shockTopX, shockTopY, wd.z + (wd.front ? 0.06 : -0.06));
    shockGroup.rotation.z = wd.side * 0.22;
    chassisGroup.add(shockGroup);

    const springMesh = addMesh(
      shockGroup,
      getCoilSpringGeo(shockHeight * 0.84),
      mats.accentMat,
      0,
      0,
      0,
      0,
      0,
      0,
      detailShadowOpts
    );
    addMesh(shockGroup, getShockUpperGeo(shockHeight), mats.darkSteelMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
    const pistonRodMesh = addMesh(
      shockGroup,
      getShockPistonRodGeo(shockHeight),
      mats.chromeMat,
      0,
      0,
      0,
      0,
      0,
      0,
      detailShadowOpts
    );

    suspensionCorners.push({
      lowerPivot,
      upperPivot,
      springMesh,
      pistonRodMesh,
      shockHeight,
      side: wd.side,
      baseLowerAngle: Math.atan2(wd.radius - (0.56 + lift), Math.max(0.36, armSpan)),
      baseUpperAngle: Math.atan2(wd.radius + 0.14 - (0.84 + lift), Math.max(0.36, armSpan)),
    });
  }

  const gunBarrels = [];
  const muzzlePoints = [];
  const muzzleRingGeo = new THREE.TorusGeometry(0.088, 0.022, 6, 12);
  trackGeos.push(muzzleRingGeo);

  const gunHousingParts = [];
  for (const s of [-1, 1]) {
    const gx = s * bp.gunPos[0];
    const gy = bp.gunPos[1];
    const gz = bp.gunPos[2];

    const hCopy = getGatlingHousingGeo().clone();
    hCopy.translate(gx, gy, gz);
    gunHousingParts.push(hCopy);

    const barrelGroup = new THREE.Group();
    barrelGroup.position.set(gx, gy + 0.02, gz - 0.34);
    chassisGroup.add(barrelGroup);

    addMesh(barrelGroup, getGatlingBarrelsGeo(), mats.gunMetalMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
    addMesh(barrelGroup, muzzleRingGeo, mats.muzzleGlowMat, 0, 0, -0.92);

    gunBarrels.push(barrelGroup);
    muzzlePoints.push(new THREE.Vector3(gx, gy + 0.02, gz - 1.28));
  }
  const gunHousingsGeo = mergeBuffers(gunHousingParts);
  trackGeos.push(gunHousingsGeo);
  addMesh(chassisGroup, gunHousingsGeo, mats.darkSteelMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);

  const rocketPoints = [];
  const podParts = [];
  const tipParts = [];
  for (const s of [-1, 1]) {
    const rx = s * bp.rocketPos[0];
    const ry = bp.rocketPos[1];
    const rz = bp.rocketPos[2];
    const pCopy = getRocketPodGeo(bp.rocketTubes).clone();
    pCopy.translate(rx, ry, rz);
    podParts.push(pCopy);
    const tCopy = getRocketTipsGeo(bp.rocketTubes).clone();
    tCopy.translate(rx, ry, rz);
    tipParts.push(tCopy);
    rocketPoints.push(new THREE.Vector3(rx, ry, rz - (bp.rocketTubes >= 6 ? 0.56 : 0.46)));
  }
  const rocketPodsGeo = mergeBuffers(podParts);
  const rocketTipsGeo = mergeBuffers(tipParts);
  trackGeos.push(rocketPodsGeo, rocketTipsGeo);
  addMesh(chassisGroup, rocketPodsGeo, mats.rustMat, 0, 0, 0, 0, 0, 0, primaryShadowOpts);
  addMesh(chassisGroup, rocketTipsGeo, mats.warheadMat);

  const headHousingParts = [];
  const headLensParts = [];
  const headHalos = [];
  const headlightBeams = [];
  for (const s of [-1, 1]) {
    const hx = s * bp.headLightPos[0];
    const hy = bp.headLightPos[1];
    const hz = bp.headLightPos[2];
    const hh = new THREE.CylinderGeometry(0.145, 0.165, 0.18, 10);
    hh.rotateX(Math.PI / 2);
    hh.translate(hx, hy, hz + 0.04);
    headHousingParts.push(hh);
    const hl = new THREE.CylinderGeometry(0.12, 0.12, 0.05, 10);
    hl.rotateX(Math.PI / 2);
    hl.translate(hx, hy, hz - 0.05);
    headLensParts.push(hl);

    const hlHalo = makeSafeHalo(0xffe9b0, 0.54, 0.36);
    hlHalo.position.set(hx, hy, hz - 0.1);
    hlHalo.castShadow = false;
    chassisGroup.add(hlHalo);
    headHalos.push(hlHalo);
    trackDisposables.push(hlHalo.material);

    const beamGroup = new THREE.Group();
    beamGroup.name = s < 0 ? 'headlight-beam-left' : 'headlight-beam-right';
    beamGroup.position.set(hx, hy, hz - 0.08);
    beamGroup.rotation.set(-0.048, s * -0.028, 0);
    chassisGroup.add(beamGroup);

    const outerCone = makeHeadlightBeamCone(0xffe4a8, 0.15, 2.95, 21.0, 0.14, 1.25);
    const coreCone = makeHeadlightBeamCone(0xfff4d2, 0.1, 1.28, 14.5, 0.2, 1.65);
    const floorSpill = makeHeadlightFloorSpill(0xffe2a2, 0.55, 4.5, 19.5, 0.14);
    floorSpill.position.set(0, -hy + 0.14, -0.25);
    floorSpill.rotation.x = 0.048;
    beamGroup.add(outerCone, coreCone, floorSpill);
    trackDisposables.push(outerCone.material, coreCone.material, floorSpill.material);
    headlightBeams.push({ group: beamGroup, outerCone, coreCone, floorSpill });
  }
  const headHousingsGeo = mergeBuffers(headHousingParts);
  const headLensesGeo = mergeBuffers(headLensParts);
  trackGeos.push(headHousingsGeo, headLensesGeo);
  addMesh(chassisGroup, headHousingsGeo, mats.darkSteelMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
  addMesh(chassisGroup, headLensesGeo, mats.headLightMat);

  const tailHousingParts = [];
  const tailLensParts = [];
  const tailHalos = [];
  for (const s of [-1, 1]) {
    const tx = s * bp.tailLightPos[0];
    const ty = bp.tailLightPos[1];
    const tz = bp.tailLightPos[2];
    const th = makeChamferPlate(0.38, 0.16, 0.14, 0.02);
    th.translate(tx, ty, tz - 0.02);
    tailHousingParts.push(th);
    const tl = makeChamferPlate(0.32, 0.11, 0.07, 0.012);
    tl.translate(tx, ty, tz + 0.04);
    tailLensParts.push(tl);

    const tlHalo = makeSafeHalo(0xff1e38, 1.15, 0.52);
    tlHalo.position.set(tx, ty, tz + 0.12);
    tlHalo.castShadow = false;
    chassisGroup.add(tlHalo);
    tailHalos.push(tlHalo);
    trackDisposables.push(tlHalo.material);
  }
  const tailHousingsGeo = mergeBuffers(tailHousingParts);
  const tailLensesGeo = mergeBuffers(tailLensParts);
  trackGeos.push(tailHousingsGeo, tailLensesGeo);
  addMesh(chassisGroup, tailHousingsGeo, mats.darkSteelMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);
  addMesh(chassisGroup, tailLensesGeo, mats.tailLightMat);

  const exhaustPoints = [];
  const exhaustBellParts = [];
  const nitroFlameGroups = [];
  const nitroHalos = [];

  for (const s of [-1, 1]) {
    const ex = s * bp.exhaustPos[0];
    const ey = bp.exhaustPos[1];
    const ez = bp.exhaustPos[2];
    const bell = getExhaustBellGeo().clone();
    bell.rotateX(0.06);
    bell.translate(ex, ey, ez - 0.14);
    exhaustBellParts.push(bell);

    const flameGroup = new THREE.Group();
    flameGroup.position.set(ex, ey, ez + 0.12);
    flameGroup.visible = false;
    chassisGroup.add(flameGroup);

    const outerFlame = addMesh(flameGroup, getNitroConeGeo(0.16, 1.68), mats.nitroOuterMat);
    const coreFlame = addMesh(flameGroup, getNitroConeGeo(0.088, 1.18), mats.nitroCoreMat);
    outerFlame.castShadow = false;
    coreFlame.castShadow = false;

    const nHalo = makeSafeHalo(0x38e8ff, 1.15, 0.0);
    nHalo.position.set(0, 0, 0.16);
    nHalo.castShadow = false;
    flameGroup.add(nHalo);
    trackDisposables.push(nHalo.material);

    nitroFlameGroups.push(flameGroup);
    nitroHalos.push(nHalo);
    exhaustPoints.push(new THREE.Vector3(ex, ey, ez + 0.14));
  }
  const exhaustBellsGeo = mergeBuffers(exhaustBellParts);
  trackGeos.push(exhaustBellsGeo);
  addMesh(chassisGroup, exhaustBellsGeo, mats.darkSteelMat, 0, 0, 0, 0, 0, 0, detailShadowOpts);

  const destructibles = {
    tailWing: new THREE.Group(),
    engineGuard: new THREE.Group(),
    frontRam: new THREE.Group(),
    roofProp: new THREE.Group(),
  };
  const destructBasePos = {};
  const destructDetached = {};

  for (const key of ['tailWing', 'engineGuard', 'frontRam', 'roofProp']) {
    const posArr = bp.destructBase[key];
    const baseVec = new THREE.Vector3(posArr[0], posArr[1], posArr[2]);
    destructBasePos[key] = baseVec;
    destructDetached[key] = false;
    destructibles[key].name = key;
    destructibles[key].position.copy(baseVec);
    chassisGroup.add(destructibles[key]);
  }

  const roofHandles = buildRigDestructibles(
    rigSpec.id,
    bp,
    mats,
    destructibles,
    trackGeos,
    trackDisposables,
    primaryShadowOpts,
    detailShadowOpts
  );

  const aoWidth = Math.max(bp.frontTrack, bp.rearTrack) * 2 + Math.max(bp.frontWidth, bp.rearWidth) * 1.15;
  const aoLength = (bp.rearZ - bp.frontZ) + (bp.frontRadius + bp.rearRadius) * 1.55;
  const contactShadow = makeSafeContactShadow(aoWidth, aoLength, 0.88, 'chassis');
  contactShadow.position.set(0, 0, (bp.frontZ + bp.rearZ) * 0.5);
  contactAoGroup.add(contactShadow);
  trackDisposables.push(contactShadow.geometry, contactShadow.material);

  const fireAnchor = new THREE.Vector3(bp.fireAnchor[0], bp.fireAnchor[1], bp.fireAnchor[2]);

  const basePaintColor = new THREE.Color(rigSpec.bodyColor);
  const baseTrimColor = new THREE.Color(rigSpec.trimColor);
  const scorchColor = new THREE.Color(0x1b1715);

  const tmpContactVec = new THREE.Vector3();
  const defaultWheelContacts = [
    { x: 0, y: 0, z: 0, isRear: false, isFlat: false, detached: false },
    { x: 0, y: 0, z: 0, isRear: false, isFlat: false, detached: false },
    { x: 0, y: 0, z: 0, isRear: true, isFlat: false, detached: false },
    { x: 0, y: 0, z: 0, isRear: true, isFlat: false, detached: false },
  ];

  let barrelSpinRate = 0;
  let barrelHeat = 0;
  let elapsed = 0;
  let lastHullNorm = 1;
  let forcedFlatTireIdx = -1;
  let activeFlatTireIdx = -1;
  let isWrecked = false;
  let headlightBeamIntensity = 0.55;
  let contactAoEnabled = true;

  function syncHeadlightBeams() {
    const eff = isWrecked ? 0 : headlightBeamIntensity;
    const show = eff > 0.005;
    const outerOp = show ? clamp(0.24 * eff + 0.05 * eff * eff, 0, 0.38) : 0;
    const coreOp = show ? clamp(0.32 * eff + 0.06 * eff * eff, 0, 0.48) : 0;
    const spillOp = show ? clamp(0.2 * eff + 0.08 * eff * eff, 0, 0.42) : 0;
    for (let i = 0; i < headlightBeams.length; i += 1) {
      const hb = headlightBeams[i];
      hb.group.visible = show;
      hb.outerCone.material.uniforms.uOpacity.value = outerOp;
      hb.coreCone.material.uniforms.uOpacity.value = coreOp;
      hb.floorSpill.material.uniforms.uOpacity.value = spillOp;
    }
    mats.headLightMat.emissiveIntensity = isWrecked ? 0 : 1.7 + eff * 0.95;
    for (let i = 0; i < headHalos.length; i += 1) {
      headHalos[i].visible = !isWrecked;
      headHalos[i].material.opacity = isWrecked ? 0 : clamp(0.24 + eff * 0.26, 0.16, 0.64);
      const sc = 0.44 + eff * 0.16;
      headHalos[i].scale.set(sc, sc, 1);
    }
  }

  function setHeadlightBeamIntensity(intensity = 0.55) {
    const val = Number.isFinite(intensity) ? clamp(intensity, 0, 1.6) : 0;
    headlightBeamIntensity = val;
    syncHeadlightBeams();
    return headlightBeamIntensity;
  }

  function setContactAoVisible(visible) {
    contactAoEnabled = Boolean(visible);
    contactAoGroup.visible = contactAoEnabled;
    contactShadow.visible = contactAoEnabled;
    for (let i = 0; i < 4; i += 1) {
      tireShadows[i].visible = contactAoEnabled && !wheels[i].detached;
    }
  }

  function getWheelContactPoints(outArray = null) {
    const target = Array.isArray(outArray) ? outArray : defaultWheelContacts;
    root.updateMatrixWorld(true);
    for (let i = 0; i < 4; i += 1) {
      const w = wheels[i];
      let slot = target[i];
      if (!slot || typeof slot !== 'object') {
        slot = { x: 0, y: 0, z: 0, isRear: !w.front, isFlat: false, detached: false };
        target[i] = slot;
      }
      const isFlat = i === activeFlatTireIdx;
      const localY = w.detached
        ? 0.04
        : isFlat
        ? Math.max(0.02, w.pivot.position.y - (w.radius - 0.15) + 0.02)
        : w.pivot.position.y - w.radius + 0.02;
      tmpContactVec.set(w.basePos.x, localY, w.basePos.z).applyMatrix4(root.matrixWorld);
      slot.x = tmpContactVec.x;
      slot.y = tmpContactVec.y;
      slot.z = tmpContactVec.z;
      slot.isRear = !w.front;
      slot.isFlat = isFlat;
      slot.detached = w.detached;
    }
    if (target.length !== 4) target.length = 4;
    return target;
  }

  function setFlatTire(wheelIdx = -1) {
    forcedFlatTireIdx =
      Number.isInteger(wheelIdx) && wheelIdx >= 0 && wheelIdx <= 3 ? wheelIdx : -1;
    activeFlatTireIdx = forcedFlatTireIdx;
    for (let i = 0; i < 4; i += 1) {
      const w = wheels[i];
      if (w.detached) continue;
      if (i === activeFlatTireIdx) {
        w.pivot.position.y = w.basePos.y - 0.15;
        w.pivot.rotation.z = w.side * 0.2;
        tireShadows[i].scale.set(1.12, 1, 1);
      } else {
        w.pivot.position.y = w.basePos.y;
        w.pivot.rotation.z = 0;
        w.spinGroup.position.y = 0;
        w.spinGroup.rotation.z = 0;
        tireShadows[i].scale.set(1, 1, 1);
      }
    }
    return activeFlatTireIdx;
  }

  function setWrecked(flag = true) {
    isWrecked = Boolean(flag);
    if (isWrecked) {
      mats.paintMat.color.copy(basePaintColor).lerp(scorchColor, 0.85);
      mats.paintMat.roughness = 0.92;
      mats.paintMat.metalness = 0.14;
      mats.trimMat.color.copy(baseTrimColor).lerp(scorchColor, 0.78);
      mats.tailLightMat.emissiveIntensity = 0;
      mats.muzzleGlowMat.emissiveIntensity = 0;
      mats.nitroOuterMat.opacity = 0;
      mats.nitroCoreMat.opacity = 0;
      for (let i = 0; i < tailHalos.length; i += 1) tailHalos[i].visible = false;
      for (let i = 0; i < nitroFlameGroups.length; i += 1) {
        nitroFlameGroups[i].visible = false;
        nitroHalos[i].material.opacity = 0;
      }
    } else {
      const scorchAmt = clamp(1 - lastHullNorm, 0, 1) * 0.76;
      mats.paintMat.color.copy(basePaintColor).lerp(scorchColor, scorchAmt);
      mats.paintMat.roughness = 0.3 + scorchAmt * 0.6;
      mats.paintMat.metalness = 0.62 - scorchAmt * 0.42;
      mats.trimMat.color.copy(baseTrimColor).lerp(scorchColor, scorchAmt * 0.65);
      mats.tailLightMat.emissiveIntensity = 1.45;
      for (let i = 0; i < tailHalos.length; i += 1) tailHalos[i].visible = true;
    }
    syncHeadlightBeams();
    return isWrecked;
  }

  function applyState(state = {}) {
    const dt = clamp(Number.isFinite(state.dt) ? state.dt : 1 / 60, 0, 0.1);
    const speedKmh = Number.isFinite(state.speedKmh) ? state.speedKmh : 0;
    const steerAngle = clamp(Number.isFinite(state.steerAngle) ? state.steerAngle : 0, -0.58, 0.58);
    const throttle = clamp(Number.isFinite(state.throttle) ? state.throttle : 0, 0, 1.5);
    const braking = Boolean(state.braking) || (typeof state.braking === 'number' && state.braking > 0.05);
    const nitro = Boolean(state.nitro) || (typeof state.nitro === 'number' && state.nitro > 0.05);
    const firing = Boolean(state.firing);
    const rawHull = Number.isFinite(state.hullPct) ? state.hullPct : 1;
    const hullNorm = rawHull > 1.001 ? clamp(rawHull / 100, 0, 1) : clamp(rawHull, 0, 1);
    const flatTireIdx =
      state.flatTireIdx !== undefined
        ? Number.isInteger(state.flatTireIdx)
          ? state.flatTireIdx
          : -1
        : forcedFlatTireIdx;
    activeFlatTireIdx = flatTireIdx >= 0 && flatTireIdx <= 3 ? flatTireIdx : -1;

    const slipAngle = clamp(Number.isFinite(state.slipAngle) ? state.slipAngle : 0, -0.65, 0.65);
    const hasExplicitRoll = Number.isFinite(state.suspRoll);
    const hasExplicitPitch = Number.isFinite(state.suspPitch);
    const baseSuspRoll = hasExplicitRoll ? state.suspRoll : -steerAngle * 0.14;
    const slipRollAdd = clamp(slipAngle * 0.16, -0.065, 0.065);
    const suspRoll = clamp(baseSuspRoll + slipRollAdd, -0.26, 0.26);
    const suspPitch = clamp(
      hasExplicitPitch
        ? state.suspPitch
        : braking
        ? -0.075
        : nitro
        ? 0.068
        : throttle * 0.024,
      -0.22,
      0.22
    );
    const suspHeave = clamp(Number.isFinite(state.suspHeave) ? state.suspHeave : 0, -0.24, 0.3);
    const engineGuardLoose = Boolean(state.engineGuardLoose);
    const travelArr = Array.isArray(state.wheelTravel)
      ? state.wheelTravel
      : Array.isArray(state.wheelBounces)
      ? state.wheelBounces
      : null;
    const airHeight = Number.isFinite(state.yOffset) ? Math.max(0, state.yOffset) : 0;
    const rootPitch = Number.isFinite(state.rootPitch) ? state.rootPitch : 0;
    const rootRoll = Number.isFinite(state.rootRoll) ? state.rootRoll : 0;

    elapsed += dt;
    const speedMps = speedKmh / 3.6;

    let flatRoll = 0;
    let flatPitch = 0;
    let flatHeave = 0;

    for (let i = 0; i < 4; i += 1) {
      const w = wheels[i];
      if (w.detached) {
        tireShadows[i].visible = false;
        continue;
      }

      const deltaRot = (speedMps * dt) / w.radius;
      w.spinGroup.rotation.x -= deltaRot;
      if (w.spinGroup.rotation.x < -Math.PI * 200) w.spinGroup.rotation.x += Math.PI * 200;
      else if (w.spinGroup.rotation.x > Math.PI * 200) w.spinGroup.rotation.x -= Math.PI * 200;

      w.pivot.rotation.y = w.front ? steerAngle : 0;
      const bounceY =
        travelArr && Number.isFinite(travelArr[i]) ? clamp(travelArr[i], -0.22, 0.26) : 0;

      if (i === activeFlatTireIdx) {
        const wobblePhase = w.spinGroup.rotation.x;
        const speedFactor = clamp(Math.abs(speedKmh) / 60, 0.15, 1.0);
        w.pivot.position.y = w.basePos.y - 0.15 + bounceY;
        w.pivot.rotation.z = w.side * 0.2 + Math.sin(wobblePhase * 2) * 0.08 * speedFactor;
        w.spinGroup.position.y = Math.sin(wobblePhase) * 0.055 * speedFactor;
        w.spinGroup.rotation.z = Math.cos(wobblePhase) * 0.13 * speedFactor;
        flatRoll += -w.side * 0.068;
        flatPitch += w.front ? -0.048 : 0.048;
        flatHeave -= 0.05;
      } else {
        w.pivot.position.y = w.basePos.y + bounceY;
        w.pivot.rotation.z = clamp(-w.side * bounceY * 0.18, -0.08, 0.08);
        w.spinGroup.position.y = 0;
        w.spinGroup.rotation.z = 0;
      }

      const ts = tireShadows[i];
      ts.rotation.y = w.front ? steerAngle * 0.85 : 0;
      const tireLift = Math.max(0, bounceY) + airHeight;
      ts.material.opacity = clamp(
        (i === activeFlatTireIdx ? 0.94 : 0.9) - tireLift * 0.6,
        0.35,
        0.96
      );
      ts.scale.set(i === activeFlatTireIdx ? 1.12 : 1.0, 1, 1);
    }

    const idleRumble = isWrecked ? 0 : Math.sin(elapsed * 34) * (0.004 + throttle * 0.005);
    const totalHeave = suspHeave + flatHeave + idleRumble;
    const totalPitch = suspPitch + flatPitch;
    const totalRoll = suspRoll + flatRoll;

    chassisGroup.position.y = totalHeave;
    chassisGroup.rotation.x = totalPitch;
    chassisGroup.rotation.z = totalRoll;

    contactAoGroup.position.set(0, 0.032 - Math.min(airHeight, 3.0), 0);
    contactAoGroup.rotation.set(rootPitch ? -rootPitch : 0, 0, rootRoll ? -rootRoll : 0);
    const aoLift = Math.max(0, totalHeave) + airHeight;
    contactShadow.material.opacity = clamp(
      0.88 - aoLift * 0.45 - Math.min(0, totalHeave) * 0.35,
      0.32,
      0.94
    );

    for (let i = 0; i < 4; i += 1) {
      const sc = suspensionCorners[i];
      const w = wheels[i];
      const wheelTravelY = w.pivot.position.y - w.basePos.y;
      const bodyCornerY = totalHeave + w.basePos.x * totalRoll - w.basePos.z * totalPitch;
      const compression = wheelTravelY - bodyCornerY;
      const cornerTilt = clamp(compression * 0.92, -0.42, 0.42);
      sc.lowerPivot.rotation.z = sc.side * (sc.baseLowerAngle + cornerTilt);
      sc.upperPivot.rotation.z = sc.side * (sc.baseUpperAngle + cornerTilt * 0.88);
      sc.springMesh.scale.y = clamp(1 - compression / sc.shockHeight, 0.62, 1.32);
      sc.pistonRodMesh.position.y = clamp(
        compression * 0.85,
        -sc.shockHeight * 0.28,
        sc.shockHeight * 0.34
      );
    }

    if (firing && !isWrecked) {
      barrelSpinRate = Math.min(36, barrelSpinRate + dt * 165);
      barrelHeat = Math.min(1, barrelHeat + dt * 2.4);
    } else {
      barrelSpinRate *= Math.exp(-dt * 5.2);
      if (barrelSpinRate < 0.05) barrelSpinRate = 0;
      barrelHeat = Math.max(0, barrelHeat - dt * 1.1);
    }

    if (barrelSpinRate > 0) {
      const spinStep = barrelSpinRate * dt;
      gunBarrels[0].rotation.z += spinStep;
      gunBarrels[1].rotation.z -= spinStep;
    }
    mats.muzzleGlowMat.emissiveIntensity = isWrecked ? 0 : barrelHeat * 2.4;

    if (!isWrecked) {
      const brakeFactor = braking ? 1 : 0;
      mats.tailLightMat.emissiveIntensity = 1.35 + brakeFactor * 2.85 + (nitro ? 0.35 : 0);
      for (let i = 0; i < tailHalos.length; i += 1) {
        const sc = 1.08 + brakeFactor * 0.72 + (nitro ? 0.22 : 0);
        tailHalos[i].scale.set(sc, sc * 0.82, 1);
        tailHalos[i].material.opacity = 0.46 + brakeFactor * 0.49;
      }
    }

    if (nitro && !isWrecked) {
      const pulse = 0.84 + Math.sin(elapsed * 58) * 0.22 + Math.cos(elapsed * 93) * 0.1;
      mats.nitroOuterMat.opacity = 0.82;
      mats.nitroCoreMat.opacity = 0.94;
      for (let i = 0; i < nitroFlameGroups.length; i += 1) {
        nitroFlameGroups[i].visible = true;
        nitroFlameGroups[i].scale.set(1 + (pulse - 0.84) * 0.35, 1 + (pulse - 0.84) * 0.35, pulse * 1.28);
        nitroHalos[i].material.opacity = 0.72 * pulse;
      }
    } else if (nitroFlameGroups[0].visible) {
      mats.nitroOuterMat.opacity = 0;
      mats.nitroCoreMat.opacity = 0;
      for (let i = 0; i < nitroFlameGroups.length; i += 1) {
        nitroFlameGroups[i].visible = false;
        nitroHalos[i].material.opacity = 0;
      }
    }

    if (!destructDetached.engineGuard && destructibles.engineGuard.visible) {
      const eg = destructibles.engineGuard;
      const base = destructBasePos.engineGuard;
      if (engineGuardLoose) {
        const shake = 0.5 + clamp(Math.abs(speedKmh) / 140, 0.2, 1.0);
        eg.position.set(base.x, base.y - 0.06, base.z + 0.04);
        eg.rotation.set(
          0.26 + Math.sin(elapsed * 32) * 0.11 * shake,
          Math.sin(elapsed * 19) * 0.05 * shake,
          0.14 + Math.cos(elapsed * 27) * 0.09 * shake
        );
      } else if (eg.rotation.x !== 0 || eg.rotation.z !== 0) {
        eg.position.copy(base);
        eg.rotation.set(0, 0, 0);
      }
    }

    if (!isWrecked && Math.abs(hullNorm - lastHullNorm) > 0.004) {
      lastHullNorm = hullNorm;
      const scorchAmt = clamp(1 - hullNorm, 0, 1) * 0.76;
      mats.paintMat.color.copy(basePaintColor).lerp(scorchColor, scorchAmt);
      mats.paintMat.roughness = 0.3 + scorchAmt * 0.6;
      mats.paintMat.metalness = 0.62 - scorchAmt * 0.42;
      mats.trimMat.color.copy(baseTrimColor).lerp(scorchColor, scorchAmt * 0.65);
    }

    if (sigHandles.radiatorFan) {
      sigHandles.radiatorFan.rotation.z += dt * (11 + throttle * 14 + (nitro ? 16 : 0));
    }
    if (sigHandles.blowerPulley) {
      sigHandles.blowerPulley.rotation.z -= dt * (10 + throttle * 18 + Math.abs(speedKmh) * 0.12);
    }
    for (let i = 0; i < sigHandles.turboDrums.length; i += 1) {
      const dir = i === 0 ? 1 : -1;
      sigHandles.turboDrums[i].rotation.z += dir * dt * (4.5 + Math.abs(speedKmh) * 0.08 + (nitro ? 10 : 0));
    }
    for (let i = 0; i < sigHandles.sawblades.length; i += 1) {
      const sb = sigHandles.sawblades[i];
      sb.group.rotation.y += sb.side * dt * (14 + Math.abs(speedKmh) * 0.16 + throttle * 8);
    }
    if (roofHandles.beacons && !destructDetached.roofProp) {
      for (let i = 0; i < roofHandles.beacons.length; i += 1) {
        const b = roofHandles.beacons[i];
        b.group.rotation.y += dt * (i === 0 ? 9.5 : -9.5);
        const flash = 0.45 + 0.55 * Math.max(0, Math.sin(elapsed * 12 + i * Math.PI));
        b.halo.material.opacity = 0.32 + flash * 0.62;
        b.halo.scale.set(0.95 + flash * 0.55, 0.95 + flash * 0.55, 1);
      }
    }
    if (roofHandles.turretDome && !destructDetached.roofProp) {
      roofHandles.turretDome.rotation.y = Math.sin(elapsed * 1.4) * 0.38;
      mats.specialGlowMat.emissiveIntensity = 1.3 + Math.sin(elapsed * 4.2) * 0.45;
    }
    if (rigSpec.id === 'toxic-crusher') {
      mats.specialGlowMat.emissiveIntensity = 1.45 + Math.sin(elapsed * 5.2) * 0.55 + (nitro ? 0.6 : 0);
    }
    if (sigHandles.emberMats.length > 0) {
      const glow = 0.85 + throttle * 0.95 + (nitro ? 1.2 : 0) + Math.sin(elapsed * 18) * 0.2;
      mats.emberGlowMat.emissiveIntensity = glow;
    }
  }

  function detachPart(partKey) {
    if (typeof partKey !== 'string') return null;

    if (partKey.startsWith('wheel-')) {
      const idx = Number(partKey.slice(6));
      if (!Number.isInteger(idx) || idx < 0 || idx > 3) return null;
      const w = wheels[idx];
      if (!w || w.detached) return null;
      w.detached = true;
      w.pivot.updateWorldMatrix(true, false);
      const worldPos = new THREE.Vector3();
      const worldQuat = new THREE.Quaternion();
      w.pivot.getWorldPosition(worldPos);
      w.pivot.getWorldQuaternion(worldQuat);
      w.pivot.visible = false;
      tireShadows[idx].visible = false;
      return {
        worldPos,
        worldQuat,
        debrisKind: 'wheel',
        accentHex: rigSpec.accentHex,
      };
    }

    const part = destructibles[partKey];
    if (!part || destructDetached[partKey]) return null;
    destructDetached[partKey] = true;
    part.updateWorldMatrix(true, false);
    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    part.getWorldPosition(worldPos);
    part.getWorldQuaternion(worldQuat);
    part.visible = false;
    return {
      worldPos,
      worldQuat,
      debrisKind: partKey,
      accentHex: rigSpec.accentHex,
    };
  }

  function restoreAllParts() {
    for (const key of ['tailWing', 'engineGuard', 'frontRam', 'roofProp']) {
      destructDetached[key] = false;
      const part = destructibles[key];
      part.visible = true;
      part.position.copy(destructBasePos[key]);
      part.rotation.set(0, 0, 0);
    }

    forcedFlatTireIdx = -1;
    activeFlatTireIdx = -1;
    isWrecked = false;

    for (let i = 0; i < 4; i += 1) {
      const w = wheels[i];
      w.detached = false;
      w.pivot.visible = true;
      w.pivot.position.copy(w.basePos);
      w.pivot.rotation.set(0, 0, 0);
      w.spinGroup.position.set(0, 0, 0);
      w.spinGroup.rotation.set(0, 0, 0);
      tireShadows[i].visible = contactAoEnabled;
      tireShadows[i].rotation.y = 0;
      tireShadows[i].scale.set(1, 1, 1);
      tireShadows[i].material.opacity = 0.9;

      const sc = suspensionCorners[i];
      sc.lowerPivot.rotation.z = sc.side * sc.baseLowerAngle;
      sc.upperPivot.rotation.z = sc.side * sc.baseUpperAngle;
      sc.springMesh.scale.y = 1;
      sc.pistonRodMesh.position.y = 0;
    }

    contactAoGroup.position.set(0, 0.032, 0);
    contactAoGroup.rotation.set(0, 0, 0);
    contactShadow.visible = contactAoEnabled;
    contactShadow.material.opacity = 0.88;

    chassisGroup.position.set(0, 0, 0);
    chassisGroup.rotation.set(0, 0, 0);
    lastHullNorm = 1;
    barrelSpinRate = 0;
    barrelHeat = 0;
    mats.paintMat.color.copy(basePaintColor);
    mats.paintMat.roughness = 0.3;
    mats.paintMat.metalness = 0.62;
    mats.trimMat.color.copy(baseTrimColor);
    mats.tailLightMat.emissiveIntensity = 1.45;
    mats.muzzleGlowMat.emissiveIntensity = 0;
    mats.nitroOuterMat.opacity = 0;
    mats.nitroCoreMat.opacity = 0;
    for (let i = 0; i < tailHalos.length; i += 1) tailHalos[i].visible = true;
    for (let i = 0; i < nitroFlameGroups.length; i += 1) {
      nitroFlameGroups[i].visible = false;
      nitroHalos[i].material.opacity = 0;
    }
    syncHeadlightBeams();
  }

  function resetDamage() {
    restoreAllParts();
  }

  function getRealismStats() {
    const uniqueNormals = new Set();
    const uniqueRoughs = new Set();
    root.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (let i = 0; i < matList.length; i += 1) {
        const m = matList[i];
        if (m && m.normalMap) uniqueNormals.add(m.normalMap);
        if (m && m.roughnessMap) uniqueRoughs.add(m.roughnessMap);
      }
    });
    return {
      normalMaps: uniqueNormals.size,
      roughnessMaps: uniqueRoughs.size,
      contactAo: Boolean(contactAoGroup && contactAoGroup.children.length >= 5),
      volumetricBeams: headlightBeams.length,
      volumetricBeamsActive: !isWrecked && headlightBeamIntensity > 0.005,
      headlightBeamIntensity,
      contactAoDecals: contactAoGroup.children.length,
    };
  }

  function dispose() {
    for (let i = 0; i < trackGeos.length; i += 1) {
      trackGeos[i].dispose();
    }
    for (let i = 0; i < trackDisposables.length; i += 1) {
      if (trackDisposables[i] && typeof trackDisposables[i].dispose === 'function') {
        trackDisposables[i].dispose();
      }
    }
    trackGeos.length = 0;
    trackDisposables.length = 0;
  }

  syncHeadlightBeams();

  return {
    root,
    chassisGroup,
    contactAoGroup,
    headlightBeams,
    rigSpec,
    wheels,
    gunBarrels,
    muzzlePoints,
    rocketPoints,
    exhaustPoints,
    fireAnchor,
    destructibles,
    applyState,
    detachPart,
    setFlatTire,
    setWrecked,
    resetDamage,
    restoreAllParts,
    getWheelContactPoints,
    setHeadlightBeamIntensity,
    setContactAoVisible,
    getRealismStats,
    dispose,
  };
}

let sharedDebrisCache = null;

function getSharedDebrisCache() {
  if (sharedDebrisCache) return sharedDebrisCache;
  const pbr = getSharedPbr();

  const materials = {
    tire: new THREE.MeshStandardMaterial({
      color: 0x201e1c,
      map: pbr.tire.map,
      normalMap: pbr.tire.normalMap,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughnessMap: pbr.tire.roughnessMap,
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.22,
    }),
    rust: new THREE.MeshStandardMaterial({
      color: 0x866858,
      map: pbr.rust.map,
      normalMap: pbr.rust.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: pbr.rust.roughnessMap,
      metalnessMap: pbr.rust.metalnessMap,
      roughness: 0.91,
      metalness: 0.56,
    }),
    steel: new THREE.MeshStandardMaterial({
      color: 0x2a3038,
      map: pbr.brushedSteel.map,
      normalMap: pbr.brushedSteel.normalMap,
      normalScale: new THREE.Vector2(0.92, 0.92),
      roughnessMap: pbr.brushedSteel.roughnessMap,
      metalnessMap: pbr.brushedSteel.metalnessMap,
      roughness: 0.44,
      metalness: 0.82,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xe2eaf2,
      map: pbr.chrome.map,
      normalMap: pbr.chrome.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: pbr.chrome.roughnessMap,
      roughness: 0.18,
      metalness: 0.94,
      envMapIntensity: 1.5,
    }),
    barrelRed: new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      map: pbr.paint.map,
      normalMap: pbr.paint.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: pbr.paint.roughnessMap,
      roughness: 0.32,
      metalness: 0.52,
    }),
    barrelBand: new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      map: pbr.checkeredHazard.map,
      normalMap: pbr.checkeredHazard.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: pbr.checkeredHazard.roughnessMap,
      roughness: 0.42,
      metalness: 0.38,
    }),
  };

  const geometries = {
    wheelTire: getKnobbyTireGeo(0.68, 0.54),
    wheelRim: getMetallicRimGeo(0.68, 0.54),
    wheelBead: getBeadlockRingGeo(0.68, 0.54, 1),
    wingBlade: extrudeSideProfile(
      [
        [-0.22, -0.02],
        [-0.14, 0.045],
        [0.2, 0.09],
        [0.24, 0.035],
        [-0.18, -0.045],
      ],
      1.78,
      0.018,
      0.022
    ),
    wingPlates: mergeBuffers([
      (() => {
        const l = makeChamferPlate(0.06, 0.34, 0.44, 0.012);
        l.translate(-0.88, -0.02, 0);
        return l;
      })(),
      (() => {
        const r = makeChamferPlate(0.06, 0.34, 0.44, 0.012);
        r.translate(0.88, -0.02, 0);
        return r;
      })(),
      (() => {
        const s1 = makeChamferPlate(0.06, 0.38, 0.18, 0.01);
        s1.translate(-0.46, -0.18, -0.04);
        return s1;
      })(),
      (() => {
        const s2 = makeChamferPlate(0.06, 0.38, 0.18, 0.01);
        s2.translate(0.46, -0.18, -0.04);
        return s2;
      })(),
    ]),
    engineGuard: mergeBuffers([
      makeChamferPlate(1.36, 0.48, 0.12, 0.02),
      (() => {
        const b = makeChamferPlate(1.18, 0.08, 0.16, 0.012);
        b.translate(0, 0.16, 0.04);
        return b;
      })(),
      (() => {
        const b = makeChamferPlate(1.18, 0.08, 0.16, 0.012);
        b.translate(0, -0.16, 0.04);
        return b;
      })(),
    ]),
    frontRamBody: extrudeTopProfile(
      [
        [-0.92, 0.14],
        [-0.64, -0.28],
        [0, -0.46],
        [0.64, -0.28],
        [0.92, 0.14],
        [0.6, 0.18],
        [0, -0.12],
        [-0.6, 0.18],
      ],
      0.44,
      0.024,
      0.024
    ),
    frontRamSpikes: mergeBuffers(
      [-0.62, -0.31, 0, 0.31, 0.62].map((sx) => {
        const sp = new THREE.ConeGeometry(0.05, 0.28, 6);
        sp.rotateX(-Math.PI * 0.44);
        sp.translate(sx, 0.08, -0.38 + Math.abs(sx) * 0.28);
        return sp;
      })
    ),
    roofPropBase: makeChamferPlate(0.96, 0.16, 0.72, 0.025),
    roofPropSpikes: mergeBuffers(
      [-0.32, 0, 0.32].map((sx) => {
        const sp = new THREE.ConeGeometry(0.085, 0.42, 5);
        sp.translate(sx, 0.24, 0);
        return sp;
      })
    ),
    scrapPlate: extrudeTopProfile(
      [
        [-0.44, -0.22],
        [0.12, -0.34],
        [0.48, -0.06],
        [0.32, 0.3],
        [-0.26, 0.28],
      ],
      0.075,
      0.014,
      0.014
    ),
    barrelBody: new THREE.CylinderGeometry(0.36, 0.36, 1.06, 14),
    barrelBands: mergeBuffers([
      (() => {
        const r1 = new THREE.TorusGeometry(0.368, 0.026, 6, 14);
        r1.rotateX(Math.PI / 2);
        r1.translate(0, 0.28, 0);
        return r1;
      })(),
      (() => {
        const r2 = new THREE.TorusGeometry(0.368, 0.026, 6, 14);
        r2.rotateX(Math.PI / 2);
        r2.translate(0, -0.28, 0);
        return r2;
      })(),
      new THREE.CylinderGeometry(0.372, 0.372, 0.24, 14),
    ]),
  };

  sharedDebrisCache = {
    materials,
    geometries,
    accentMats: new Map(),
  };
  return sharedDebrisCache;
}

function getDebrisAccentMat(accentHex) {
  const cache = getSharedDebrisCache();
  const key = (Number(accentHex) >>> 0) || 0xdc2626;
  let mat = cache.accentMats.get(key);
  if (!mat) {
    const pbr = getSharedPbr();
    mat = new THREE.MeshStandardMaterial({
      color: key,
      map: pbr.paint.map,
      normalMap: pbr.paint.normalMap,
      normalScale: new THREE.Vector2(0.82, 0.82),
      roughnessMap: pbr.paint.roughnessMap,
      metalnessMap: pbr.paint.metalnessMap,
      roughness: 0.28,
      metalness: 0.58,
      envMapIntensity: 1.38,
    });
    cache.accentMats.set(key, mat);
  }
  return mat;
}

export function createDetachedDebrisMesh(kind = 'scrap', accentHex = 0xdc2626) {
  const cache = getSharedDebrisCache();
  const { geometries, materials } = cache;
  const accentMat = getDebrisAccentMat(accentHex);
  const group = new THREE.Group();

  if (kind === 'wheel') {
    group.add(
      new THREE.Mesh(geometries.wheelTire, materials.tire),
      new THREE.Mesh(geometries.wheelRim, materials.steel),
      new THREE.Mesh(geometries.wheelBead, accentMat)
    );
  } else if (kind === 'tailWing') {
    group.add(
      new THREE.Mesh(geometries.wingBlade, accentMat),
      new THREE.Mesh(geometries.wingPlates, materials.steel)
    );
  } else if (kind === 'engineGuard') {
    group.add(new THREE.Mesh(geometries.engineGuard, materials.rust));
  } else if (kind === 'frontRam') {
    group.add(
      new THREE.Mesh(geometries.frontRamBody, materials.rust),
      new THREE.Mesh(geometries.frontRamSpikes, materials.chrome)
    );
  } else if (kind === 'roofProp') {
    group.add(
      new THREE.Mesh(geometries.roofPropBase, materials.steel),
      new THREE.Mesh(geometries.roofPropSpikes, accentMat)
    );
  } else if (kind === 'barrel') {
    group.add(
      new THREE.Mesh(geometries.barrelBody, materials.barrelRed),
      new THREE.Mesh(geometries.barrelBands, materials.barrelBand)
    );
  } else {
    group.add(new THREE.Mesh(geometries.scrapPlate, accentMat));
  }

  for (let i = 0; i < group.children.length; i += 1) {
    group.children[i].castShadow = i === 0;
    group.children[i].receiveShadow = true;
  }

  return group;
}
