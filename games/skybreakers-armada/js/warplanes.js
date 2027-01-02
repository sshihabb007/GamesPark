import {
  THREE,
  createPhysicalAutoMaterial,
  createGaussianSobelPBR,
  createGroundedContactAo,
  createVolumetricHeadlightRig,
  createEmissiveHalo,
} from '../../../js/three-realism-suite.js';

export const PLANES = Object.freeze([
  Object.freeze({
    id: 'wasp-07',
    name: 'WASP-07 INTERCEPTOR',
    shortName: 'WASP-07',
    callsign: 'WASP-07 · M. SHIHAB',
    tagline: 'WASP-07 · Twin-Boom Canary Interceptor · SWARM Rocket Pods',
    role: 'Twin-Boom Ace',
    specialId: 'swarm',
    specialName: 'SWARM',
    specialLabel: 'X SWARM',
    accent: '#f0b818',
    stats: Object.freeze({ speed: 90, armor: 78, firepower: 88 }),
    flight: Object.freeze({
      cruiseSpeed: 54,
      boostSpeed: 94,
      minSpeed: 34,
      maxHull: 100,
      yawRate: 2.32,
      pitchRate: 1.92,
      rollSpeed: 5.6,
      gunRpm: 14.5,
      gunDamage: 14,
      gunHeatPerShot: 0.026,
      gunCoolRate: 0.42,
      specialCooldown: 5.2,
    }),
    palette: Object.freeze({
      primary: 0xe6a008,
      secondary: 0x1d222b,
      trim: 0xc9963b,
      canopy: 0x0b1622,
      thrusterCore: 0xd8fcff,
      thrusterOuter: 0x22d3ee,
      wingHex: '#e6a008',
      darkHex: '#181c24',
    }),
  }),
  Object.freeze({
    id: 'ironclad',
    name: 'IRONCLAD MK-II GUNSHIP',
    shortName: 'IRONCLAD MK-II',
    callsign: 'IRONCLAD-07 · M. SHIHAB',
    tagline: 'IRONCLAD MK-II · Armored Copper-Crimson Brawler · SHOCKWAVE BOMB',
    role: 'Heavy Gunship',
    specialId: 'shockwave',
    specialName: 'SHOCKWAVE',
    specialLabel: 'X SHOCKWAVE',
    accent: '#c24326',
    stats: Object.freeze({ speed: 74, armor: 98, firepower: 96 }),
    flight: Object.freeze({
      cruiseSpeed: 47,
      boostSpeed: 82,
      minSpeed: 30,
      maxHull: 145,
      yawRate: 1.94,
      pitchRate: 1.66,
      rollSpeed: 4.8,
      gunRpm: 10.2,
      gunDamage: 24,
      gunHeatPerShot: 0.034,
      gunCoolRate: 0.38,
      specialCooldown: 6.4,
    }),
    palette: Object.freeze({
      primary: 0xa62614,
      secondary: 0x1e222a,
      trim: 0xd9a23c,
      canopy: 0x101822,
      thrusterCore: 0xe6fbff,
      thrusterOuter: 0x38bdf8,
      wingHex: '#a82816',
      darkHex: '#1a1e25',
    }),
  }),
  Object.freeze({
    id: 'zephyr',
    name: 'ZEPHYR ACE STUNT',
    shortName: 'ZEPHYR ACE',
    callsign: 'ZEPHYR-07 · M. SHIHAB',
    tagline: 'ZEPHYR ACE · Cobalt-Teal Swept Bi-Wing · OVERDRIVE ROLL',
    role: 'Stunt Interceptor',
    specialId: 'overdrive',
    specialName: 'OVERDRIVE',
    specialLabel: 'X OVERDRIVE',
    accent: '#1b7fa8',
    stats: Object.freeze({ speed: 98, armor: 72, firepower: 86 }),
    flight: Object.freeze({
      cruiseSpeed: 60,
      boostSpeed: 104,
      minSpeed: 38,
      maxHull: 88,
      yawRate: 2.68,
      pitchRate: 2.18,
      rollSpeed: 6.5,
      gunRpm: 18.0,
      gunDamage: 12,
      gunHeatPerShot: 0.021,
      gunCoolRate: 0.48,
      specialCooldown: 7.0,
    }),
    palette: Object.freeze({
      primary: 0x0e6b96,
      secondary: 0xc8d4e0,
      trim: 0xd9a74c,
      canopy: 0x0a1724,
      thrusterCore: 0xe8ffff,
      thrusterOuter: 0x32f5ff,
      wingHex: '#10709c',
      darkHex: '#162432',
    }),
  }),
]);

export const PLANE_BY_ID = Object.freeze(
  PLANES.reduce((acc, p) => {
    acc[p.id] = p;
    return acc;
  }, {})
);

export const ENEMY_SPECS = Object.freeze({
  hunter: Object.freeze({
    type: 'hunter',
    label: 'HUNTER',
    maxHp: 38,
    speed: 44,
    score: 300,
    bodyColor: 0x3a6c7a,
    accentColor: 0xd97324,
    trimColor: 0x262d36,
    exhaustColor: 0xff7b29,
  }),
  bomber: Object.freeze({
    type: 'bomber',
    label: 'BOMBER',
    maxHp: 82,
    speed: 33,
    score: 600,
    bodyColor: 0x4c5848,
    accentColor: 0xe6a817,
    trimColor: 0x24282e,
    exhaustColor: 0xff9824,
  }),
  ace: Object.freeze({
    type: 'ace',
    label: 'ACE',
    maxHp: 74,
    speed: 58,
    score: 1200,
    bodyColor: 0xb8292f,
    accentColor: 0xe2b144,
    trimColor: 0x1e222b,
    exhaustColor: 0xff4538,
  }),
  rammer: Object.freeze({
    type: 'rammer',
    label: 'RAMMER',
    maxHp: 46,
    speed: 68,
    score: 450,
    bodyColor: 0x26222a,
    accentColor: 0xef233c,
    trimColor: 0xf0b818,
    exhaustColor: 0xff2a3c,
  }),
});

const HAS_DOM = typeof document !== 'undefined';

const _trackedMaterials = [];
const _sharedCache = {
  rivetPbr: null,
  hazardTex: null,
  wingTextures: new Map(),
  bossBannerTex: null,
  propBlurTex: null,
  hitFlashMat: null,
};

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function createSafeHalo(color, scale, opacity) {
  if (HAS_DOM) return createEmissiveHalo(color, scale, opacity);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ color, transparent: true, opacity }));
  sp.scale.set(scale, scale, 1);
  return sp;
}

function mergeLocalGeos(geos) {
  let totalVerts = 0;
  let totalIdx = 0;
  const items = [];
  for (let i = 0; i < geos.length; i += 1) {
    const g = geos[i];
    if (!g.attributes.normal) g.computeVertexNormals();
    const vc = g.attributes.position.count;
    const ic = g.index ? g.index.count : vc;
    items.push({ g, vc, ic });
    totalVerts += vc;
    totalIdx += ic;
  }
  const pos = new Float32Array(totalVerts * 3);
  const nrm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const idx = new (totalVerts > 65535 ? Uint32Array : Uint16Array)(totalIdx);
  let vOff = 0;
  let iOff = 0;
  for (let k = 0; k < items.length; k += 1) {
    const { g, vc, ic } = items[k];
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    for (let v = 0; v < vc; v += 1) {
      const p3 = (vOff + v) * 3;
      const u2 = (vOff + v) * 2;
      pos[p3] = p.getX(v);
      pos[p3 + 1] = p.getY(v);
      pos[p3 + 2] = p.getZ(v);
      nrm[p3] = n.getX(v);
      nrm[p3 + 1] = n.getY(v);
      nrm[p3 + 2] = n.getZ(v);
      uv[u2] = u ? u.getX(v) : 0;
      uv[u2 + 1] = u ? u.getY(v) : 0;
    }
    if (g.index) {
      const arr = g.index.array;
      for (let j = 0; j < ic; j += 1) idx[iOff + j] = arr[j] + vOff;
    } else {
      for (let j = 0; j < ic; j += 1) idx[iOff + j] = vOff + j;
    }
    vOff += vc;
    iOff += ic;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

function registerTrackedMat(mat, normalScale = 1.0, roughness = 0.28, clearcoat = 0.0) {
  _trackedMaterials.push({ mat, normalScale, roughness, clearcoat });
  return mat;
}

export function getSharedRivetedPBR() {
  if (_sharedCache.rivetPbr) return _sharedCache.rivetPbr;
  _sharedCache.rivetPbr = createGaussianSobelPBR({
    size: 512,
    repeatX: 2,
    repeatY: 2,
    anisotropy: 6,
    smoothPasses: 1,
    normalStrength: 1.65,
    seed: 4607,
    draw(ctx, w, h, helpers) {
      const { height, roughness, fillFieldRect, setField } = helpers;
      ctx.fillStyle = '#c8ced6';
      ctx.fillRect(0, 0, w, h);
      height.fill(0.56);
      roughness.fill(0.28);

      const cols = 4;
      const rows = 4;
      const cw = w / cols;
      const ch = h / rows;

      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const delta = ((r * 11 + c * 7) % 5) * 4 - 8;
          const v = clamp(202 + delta, 178, 224);
          ctx.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
          ctx.fillRect(c * cw + 3, r * ch + 3, cw - 6, ch - 6);
          const pr = clamp(0.24 + ((r * 5 + c * 3) % 4) * 0.035, 0.2, 0.42);
          fillFieldRect(roughness, c * cw + 3, r * ch + 3, cw - 6, ch - 6, pr);
        }
      }

      ctx.strokeStyle = 'rgba(26, 32, 42, 0.56)';
      ctx.lineWidth = 3;
      for (let c = 0; c <= cols; c += 1) {
        const x = c * cw;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
        fillFieldRect(height, x - 2, 0, 4, h, 0.18);
        fillFieldRect(roughness, x - 2, 0, 4, h, 0.68);
      }
      for (let r = 0; r <= rows; r += 1) {
        const y = r * ch;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        fillFieldRect(height, 0, y - 2, w, 4, 0.18);
        fillFieldRect(roughness, 0, y - 2, w, 4, 0.68);
      }

      ctx.fillStyle = 'rgba(34, 40, 48, 0.65)';
      const step = Math.max(8, Math.floor(cw / 7));
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const bx = c * cw;
          const by = r * ch;
          for (let k = step; k < cw - 6; k += step) {
            ctx.beginPath();
            ctx.arc(bx + k, by + 9, 2.2, 0, Math.PI * 2);
            ctx.arc(bx + k, by + ch - 9, 2.2, 0, Math.PI * 2);
            ctx.fill();
            setField(height, bx + k, by + 9, 0.86);
            setField(height, bx + k, by + ch - 9, 0.86);
          }
          for (let k = step; k < ch - 6; k += step) {
            ctx.beginPath();
            ctx.arc(bx + 9, by + k, 2.2, 0, Math.PI * 2);
            ctx.arc(bx + cw - 9, by + k, 2.2, 0, Math.PI * 2);
            ctx.fill();
            setField(height, bx + 9, by + k, 0.86);
            setField(height, bx + cw - 9, by + k, 0.86);
          }
        }
      }
    },
  });
  return _sharedCache.rivetPbr;
}

export function getHazardStripeTexture() {
  if (_sharedCache.hazardTex) return _sharedCache.hazardTex;
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([240, 184, 24, 255]), 1, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    _sharedCache.hazardTex = tex;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#eab314';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#1b1f26';
  for (let x = -256; x < 768; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x + 32 - 256, 256);
    ctx.lineTo(x - 256, 256);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(20, 22, 26, 0.25)';
  for (let y = 0; y < 256; y += 64) {
    ctx.fillRect(0, y, 512, 3);
  }
  for (let i = 0; i < 640; i += 1) {
    const rx = (i * 97) % 512;
    const ry = (i * 53) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(rx, ry, 4, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 6;
  tex.needsUpdate = true;
  _sharedCache.hazardTex = tex;
  return tex;
}

function getWingStencilTexture(spec) {
  if (_sharedCache.wingTextures.has(spec.id)) {
    return _sharedCache.wingTextures.get(spec.id);
  }
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([240, 184, 24, 255]), 1, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    _sharedCache.wingTextures.set(spec.id, tex);
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = spec.palette.wingHex;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = spec.palette.darkHex;
  ctx.fillRect(0, 0, 512, 86);
  ctx.fillRect(0, 404, 512, 108);
  ctx.fillRect(420, 86, 92, 318);

  ctx.fillStyle = spec.id === 'ironclad' ? '#d9a23c' : '#eab314';
  for (let x = -48; x < 560; x += 42) {
    ctx.beginPath();
    ctx.moveTo(x, 404);
    ctx.lineTo(x + 20, 404);
    ctx.lineTo(x - 6, 448);
    ctx.lineTo(x - 26, 448);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(12, 16, 22, 0.62)';
  ctx.lineWidth = 5;
  for (let x = 76; x < 420; x += 88) {
    ctx.beginPath();
    ctx.moveTo(x, 86);
    ctx.lineTo(x, 404);
    ctx.stroke();
  }
  ctx.strokeRect(18, 92, 392, 304);

  ctx.fillStyle = spec.id === 'wasp-07' ? '#12161d' : '#f8fafc';
  ctx.font = '900 94px "Bahnschrift", "Impact", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MHS-07', 216, 232);

  ctx.fillStyle = spec.id === 'wasp-07' ? 'rgba(18, 22, 29, 0.88)' : '#fde68a';
  ctx.font = '900 34px "Bahnschrift", sans-serif';
  ctx.fillText(spec.shortName, 216, 322);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 6;
  tex.needsUpdate = true;
  _sharedCache.wingTextures.set(spec.id, tex);
  return tex;
}

function getBossBannerTexture() {
  if (_sharedCache.bossBannerTex) return _sharedCache.bossBannerTex;
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([36, 42, 50, 255]), 1, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    _sharedCache.bossBannerTex = tex;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#252b34';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.fillStyle = '#eab314';
  ctx.fillRect(0, 0, 1024, 34);
  ctx.fillRect(0, 222, 1024, 34);

  ctx.fillStyle = '#171b22';
  for (let x = -40; x < 1080; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 4, 34);
    ctx.lineTo(x - 20, 34);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x, 222);
    ctx.lineTo(x + 24, 222);
    ctx.lineTo(x + 4, 256);
    ctx.lineTo(x - 20, 256);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#f0b818';
  ctx.font = '900 108px "Bahnschrift", "Impact", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MHS · LEVIATHAN', 512, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 6;
  tex.needsUpdate = true;
  _sharedCache.bossBannerTex = tex;
  return tex;
}

function getPropBlurTexture() {
  if (_sharedCache.propBlurTex) return _sharedCache.propBlurTex;
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([220, 225, 232, 120]), 1, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    _sharedCache.propBlurTex = tex;
    return tex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  const g = ctx.createRadialGradient(128, 128, 14, 128, 128, 124);
  g.addColorStop(0.0, 'rgba(30, 34, 42, 0.0)');
  g.addColorStop(0.22, 'rgba(205, 214, 226, 0.24)');
  g.addColorStop(0.76, 'rgba(225, 232, 240, 0.34)');
  g.addColorStop(0.90, 'rgba(240, 196, 48, 0.62)');
  g.addColorStop(1.0, 'rgba(240, 196, 48, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(a);
    const bg = ctx.createLinearGradient(0, -18, 0, 18);
    bg.addColorStop(0, 'rgba(255,255,255,0)');
    bg.addColorStop(0.5, 'rgba(35,40,48,0.45)');
    bg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = bg;
    ctx.fillRect(14, -18, 108, 36);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _sharedCache.propBlurTex = tex;
  return tex;
}

export function getHitFlashMaterial() {
  if (!_sharedCache.hitFlashMat) {
    _sharedCache.hitFlashMat = new THREE.MeshBasicMaterial({
      color: 0xfff3c4,
      toneMapped: false,
    });
  }
  return _sharedCache.hitFlashMat;
}

function createLoftedFuselageGeo(stations, radialSegs = 16) {
  const rings = stations.length;
  const verts = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < rings; i += 1) {
    const st = stations[i];
    const v = i / Math.max(1, rings - 1);
    const cy = st.cy || 0;
    const flatBottom = st.flatBottom || 0;
    for (let s = 0; s <= radialSegs; s += 1) {
      const u = s / radialSegs;
      const ang = u * Math.PI * 2;
      const x = Math.cos(ang) * st.rx;
      let y = Math.sin(ang) * st.ry;
      if (y < 0 && flatBottom > 0) {
        y *= 1 - flatBottom * 0.42;
      }
      verts.push(x, y + cy, st.z);
      uvs.push(u, v * 2.2);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < rings - 1; i += 1) {
    for (let s = 0; s < radialSegs; s += 1) {
      const a = i * stride + s;
      const b = a + 1;
      const c = (i + 1) * stride + s;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function createAirfoilWingGeo(span, rootChord, tipChord, thickness, sweepBack, dihedral, sideSign = 1) {
  const spanSegs = 7;
  const profileSegs = 14;
  const verts = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= spanSegs; i += 1) {
    const t = i / spanSegs;
    const tipRound = i === spanSegs ? 0.16 : i === spanSegs - 1 ? 0.72 : 1.0;
    const x = sideSign * t * span;
    const chord = (rootChord + (tipChord - rootChord) * t) * tipRound;
    const thick = thickness * (1 - t * 0.48) * tipRound;
    const yOff = dihedral * t + Math.sin(t * Math.PI * 0.7) * 0.14;
    const zLead = -rootChord * 0.45 + sweepBack * t;

    for (let s = 0; s <= profileSegs; s += 1) {
      const u = s / profileSegs;
      const theta = u * Math.PI * 2;
      const cx = 0.5 - 0.5 * Math.cos(theta);
      const camber = Math.sin(cx * Math.PI) * thick * 0.24;
      const halfT = Math.sin(theta) * thick * (0.62 * Math.sqrt(Math.max(0.001, cx)) * (1 - cx * 0.72) + 0.22);
      const z = zLead + cx * chord;
      const y = yOff + camber + halfT;
      verts.push(x, y, z);
      uvs.push(t, cx);
    }
  }

  const stride = profileSegs + 1;
  for (let i = 0; i < spanSegs; i += 1) {
    for (let s = 0; s < profileSegs; s += 1) {
      const a = i * stride + s;
      const b = a + 1;
      const c = (i + 1) * stride + s;
      const d = c + 1;
      if (sideSign > 0) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function createPropellerAssembly(radius, blades, hubMat, bladeMat) {
  const propGroup = new THREE.Group();
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.24, radius * 0.52, 12), hubMat);
  spinner.rotation.x = -Math.PI * 0.5;
  spinner.position.z = -radius * 0.22;
  propGroup.add(spinner);

  const bladeGeos = [];
  for (let i = 0; i < blades; i += 1) {
    const g = new THREE.BoxGeometry(radius * 0.14, radius * 0.92, radius * 0.035);
    g.rotateY(0.26);
    g.translate(0, radius * 0.48, 0);
    g.rotateZ((i / blades) * Math.PI * 2);
    bladeGeos.push(g);
  }
  propGroup.add(new THREE.Mesh(mergeLocalGeos(bladeGeos), bladeMat));

  const blurMat = new THREE.MeshBasicMaterial({
    map: getPropBlurTexture(),
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const blurDisc = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.98, 20), blurMat);
  blurDisc.position.z = -0.02;
  propGroup.add(blurDisc);

  return { group: propGroup, blurDisc };
}

function createPilotInCockpit(brassMat, leatherMat) {
  const pilot = new THREE.Group();
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), leatherMat);
  shoulders.scale.set(1.25, 0.72, 0.85);
  shoulders.position.set(0, 0.12, 0.06);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), leatherMat);
  head.position.set(0, 0.42, 0.02);

  const goggleMat = new THREE.MeshStandardMaterial({
    color: 0x38e8ff,
    emissive: 0x16a5c9,
    emissiveIntensity: 0.75,
    roughness: 0.18,
    metalness: 0.5,
  });
  const goggleL = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 10), goggleMat);
  goggleL.rotation.x = Math.PI * 0.5;
  goggleL.position.set(-0.085, 0.44, -0.17);
  const goggleR = goggleL.clone();
  goggleR.position.x = 0.085;

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 6, 14), brassMat);
  rim.rotation.x = Math.PI * 0.5;
  rim.position.set(0, 0.45, 0.01);

  pilot.add(shoulders, head, goggleL, goggleR, rim);
  return pilot;
}

function createThrusterPod(outerColor, coreColor, nozzleMat, nozzleScale = 1.0) {
  const pod = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38 * nozzleScale, 0.48 * nozzleScale, 0.82 * nozzleScale, 14, 1, false),
    nozzleMat
  );
  ring.rotation.x = Math.PI * 0.5;
  pod.add(ring);

  const glowRingMat = new THREE.MeshBasicMaterial({
    color: coreColor,
    toneMapped: false,
  });
  const glowRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.34 * nozzleScale, 0.065 * nozzleScale, 8, 16),
    glowRingMat
  );
  glowRing.position.z = 0.42 * nozzleScale;
  pod.add(glowRing);

  const outerGeo = new THREE.ConeGeometry(0.42 * nozzleScale, 3.6 * nozzleScale, 12, 1, true);
  outerGeo.rotateX(Math.PI * 0.5);
  outerGeo.translate(0, 0, 2.0 * nozzleScale);
  const outerMat = new THREE.MeshBasicMaterial({
    color: outerColor,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const outerFlame = new THREE.Mesh(outerGeo, outerMat);

  const coreGeo = new THREE.ConeGeometry(0.24 * nozzleScale, 2.4 * nozzleScale, 10, 1, true);
  coreGeo.rotateX(Math.PI * 0.5);
  coreGeo.translate(0, 0, 1.35 * nozzleScale);
  const coreMat = new THREE.MeshBasicMaterial({
    color: coreColor,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const coreFlame = new THREE.Mesh(coreGeo, coreMat);

  const halo = createSafeHalo(outerColor, 2.1 * nozzleScale, 0.88);
  halo.position.z = 0.56 * nozzleScale;

  pod.add(outerFlame, coreFlame, halo);
  return { pod, outerFlame, coreFlame, halo };
}

export function buildPlayerWarplaneRig(planeId = 'wasp-07') {
  const spec = PLANE_BY_ID[planeId] || PLANE_BY_ID['wasp-07'];
  const rivetPbr = getSharedRivetedPBR();
  const hazardTex = getHazardStripeTexture();
  const wingTex = getWingStencilTexture(spec);

  const paintMat = registerTrackedMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: spec.palette.primary,
      normalMap: rivetPbr.normalMap,
      roughnessMap: rivetPbr.roughnessMap,
      roughness: 0.30,
      metalness: 0.34,
      clearcoat: 0.84,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.86,
    }),
    0.8,
    0.30,
    0.84
  );

  const wingMat = registerTrackedMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0xffffff,
      map: wingTex,
      normalMap: rivetPbr.normalMap,
      roughnessMap: rivetPbr.roughnessMap,
      roughness: 0.34,
      metalness: 0.26,
      clearcoat: 0.76,
      clearcoatRoughness: 0.16,
      envMapIntensity: 0.82,
    }),
    0.78,
    0.34,
    0.76
  );

  const gunmetalMat = registerTrackedMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: spec.palette.secondary,
      normalMap: rivetPbr.normalMap,
      roughnessMap: rivetPbr.roughnessMap,
      roughness: 0.34,
      metalness: 0.72,
      clearcoat: 0.45,
      clearcoatRoughness: 0.16,
    }),
    0.82,
    0.34,
    0.45
  );

  const brassMat = registerTrackedMat(
    createPhysicalAutoMaterial({
      kind: 'chrome',
      color: spec.palette.trim,
      roughness: 0.22,
      metalness: 0.92,
      clearcoat: 0.65,
      clearcoatRoughness: 0.12,
    }),
    0.4,
    0.22,
    0.65
  );

  const hazardMat = registerTrackedMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0xffffff,
      map: hazardTex,
      normalMap: rivetPbr.normalMap,
      roughness: 0.32,
      metalness: 0.38,
      clearcoat: 0.78,
      clearcoatRoughness: 0.12,
    }),
    0.55,
    0.32,
    0.78
  );

  const canopyMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: spec.palette.canopy,
    roughness: 0.04,
    metalness: 0.14,
    ior: 1.52,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    opacity: 0.74,
    transparent: true,
    envMapIntensity: 2.1,
  });

  const leatherMat = createPhysicalAutoMaterial({
    kind: 'leather',
    color: 0x3b271c,
    roughness: 0.72,
  });

  const root = new THREE.Group();
  root.name = `warplane-${spec.id}`;
  const airframe = new THREE.Group();
  root.add(airframe);

  const props = [];
  const thrusters = [];
  const muzzleFlashes = [];
  const muzzleOffsets = [];
  const shadowMeshes = [];

  const fuselageStations =
    spec.id === 'ironclad'
      ? [
          { z: -3.25, rx: 0.18, ry: 0.16, cy: 0.0 },
          { z: -2.65, rx: 0.76, ry: 0.68, cy: 0.02, flatBottom: 0.4 },
          { z: -1.4, rx: 0.96, ry: 0.84, cy: 0.06, flatBottom: 0.5 },
          { z: 0.25, rx: 0.92, ry: 0.82, cy: 0.08, flatBottom: 0.4 },
          { z: 1.95, rx: 0.66, ry: 0.58, cy: 0.04 },
          { z: 3.15, rx: 0.34, ry: 0.3, cy: 0.02 },
        ]
      : spec.id === 'zephyr'
        ? [
            { z: -3.6, rx: 0.08, ry: 0.08, cy: 0.0 },
            { z: -2.7, rx: 0.48, ry: 0.46, cy: 0.0 },
            { z: -1.1, rx: 0.64, ry: 0.62, cy: 0.04 },
            { z: 0.45, rx: 0.58, ry: 0.56, cy: 0.05 },
            { z: 2.1, rx: 0.36, ry: 0.34, cy: 0.04 },
            { z: 3.35, rx: 0.16, ry: 0.18, cy: 0.04 },
          ]
        : [
            { z: -3.35, rx: 0.14, ry: 0.14, cy: 0.0 },
            { z: -2.65, rx: 0.64, ry: 0.58, cy: 0.02, flatBottom: 0.35 },
            { z: -1.25, rx: 0.78, ry: 0.72, cy: 0.05, flatBottom: 0.45 },
            { z: 0.35, rx: 0.74, ry: 0.66, cy: 0.06, flatBottom: 0.35 },
            { z: 1.85, rx: 0.54, ry: 0.46, cy: 0.02 },
            { z: 2.65, rx: 0.32, ry: 0.28, cy: 0.0 },
          ];

  const fuselageMesh = new THREE.Mesh(createLoftedFuselageGeo(fuselageStations, 16), paintMat);
  fuselageMesh.castShadow = true;
  fuselageMesh.receiveShadow = true;
  airframe.add(fuselageMesh);
  shadowMeshes.push(fuselageMesh);

  const cowling = new THREE.Mesh(
    new THREE.CylinderGeometry(
      spec.id === 'ironclad' ? 0.68 : 0.52,
      spec.id === 'ironclad' ? 0.84 : 0.66,
      0.85,
      14
    ),
    gunmetalMat
  );
  cowling.rotation.x = Math.PI * 0.5;
  cowling.position.set(0, 0.02, spec.id === 'zephyr' ? -2.65 : -2.55);
  airframe.add(cowling);

  const brassBand = new THREE.Mesh(
    new THREE.TorusGeometry(spec.id === 'ironclad' ? 0.78 : 0.62, 0.06, 8, 16),
    brassMat
  );
  brassBand.position.set(0, 0.02, -2.18);
  airframe.add(brassBand);

  const cockpitRecess = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.34, 1.45), gunmetalMat);
  cockpitRecess.position.set(0, 0.46, -0.22);
  airframe.add(cockpitRecess);

  const pilot = createPilotInCockpit(brassMat, leatherMat);
  pilot.position.set(0, 0.42, -0.22);
  airframe.add(pilot);

  const canopyGeo = new THREE.SphereGeometry(0.56, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
  canopyGeo.scale(0.92, 0.94, 1.95);
  const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
  canopyMesh.position.set(0, 0.52, -0.22);
  airframe.add(canopyMesh);

  const canopyBow = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.042, 6, 14, Math.PI), gunmetalMat);
  canopyBow.position.set(0, 0.52, -0.64);
  airframe.add(canopyBow);

  const wingSpan = spec.id === 'ironclad' ? 4.9 : spec.id === 'zephyr' ? 4.5 : 4.85;
  const rootChord = spec.id === 'ironclad' ? 2.45 : spec.id === 'zephyr' ? 1.58 : 2.18;
  const tipChord = spec.id === 'ironclad' ? 1.45 : spec.id === 'zephyr' ? 0.92 : 1.08;
  const wingThick = spec.id === 'ironclad' ? 0.36 : 0.28;
  const wingSweep = spec.id === 'zephyr' ? 0.72 : 0.34;
  const wingDihedral = spec.id === 'zephyr' ? 0.28 : 0.16;

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(
      createAirfoilWingGeo(wingSpan, rootChord, tipChord, wingThick, wingSweep, wingDihedral, side),
      wingMat
    );
    wing.position.set(side * 0.42, -0.04, -0.35);
    wing.castShadow = true;
    wing.receiveShadow = true;
    airframe.add(wing);
    shadowMeshes.push(wing);

    if (spec.id === 'zephyr') {
      const upperWing = new THREE.Mesh(
        createAirfoilWingGeo(wingSpan * 0.92, 1.24, 0.78, 0.2, 0.85, -0.14, side),
        paintMat
      );
      upperWing.position.set(side * 0.36, 0.92, -0.58);
      airframe.add(upperWing);

      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.05, 8), brassMat);
      strut.position.set(side * 2.55, 0.46, -0.25);
      strut.rotation.z = side * 0.14;
      airframe.add(strut);
    }

    const tipPod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.25, 10), gunmetalMat);
    tipPod.rotation.x = Math.PI * 0.5;
    tipPod.position.set(side * (wingSpan + 0.22), wingDihedral + 0.05, 0.05);
    airframe.add(tipPod);

    const gunX = side * (spec.id === 'ironclad' ? 2.15 : 1.92);
    const gunY = -0.24;
    const gunZ = -1.65;
    const barrelOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.45, 10), gunmetalMat);
    barrelOuter.rotation.x = Math.PI * 0.5;
    barrelOuter.position.set(gunX, gunY, gunZ + 0.22);
    const muzzleRing = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.16, 10), brassMat);
    muzzleRing.rotation.x = Math.PI * 0.5;
    muzzleRing.position.set(gunX, gunY, gunZ - 0.48);
    airframe.add(barrelOuter, muzzleRing);

    const flashHalo = createSafeHalo(0xffd25a, 1.45, 0.95);
    flashHalo.position.set(gunX, gunY, gunZ - 0.72);
    flashHalo.visible = false;
    airframe.add(flashHalo);
    muzzleFlashes.push(flashHalo);
    muzzleOffsets.push(new THREE.Vector3(gunX, gunY, gunZ - 0.85));

    if (spec.id === 'wasp-07') {
      const boomStations = [
        { z: -0.95, rx: 0.28, ry: 0.28, cy: 0 },
        { z: 0.4, rx: 0.3, ry: 0.3, cy: 0.02 },
        { z: 2.25, rx: 0.22, ry: 0.24, cy: 0.08 },
        { z: 3.45, rx: 0.15, ry: 0.18, cy: 0.14 },
      ];
      const boom = new THREE.Mesh(createLoftedFuselageGeo(boomStations, 10), gunmetalMat);
      boom.position.set(side * 1.48, 0.04, 0.25);
      airframe.add(boom);

      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.38, 1.35), paintMat);
      fin.position.set(side * 1.48, 0.72, 3.25);
      fin.rotation.x = -0.22;
      airframe.add(fin);

      const finTrim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 1.25), hazardMat);
      finTrim.position.set(side * 1.48, 1.24, 3.35);
      airframe.add(finTrim);

      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 1.15, 10), hazardMat);
      pod.rotation.x = Math.PI * 0.5;
      pod.position.set(side * 2.88, -0.28, -0.42);
      airframe.add(pod);
    }

    if (spec.id === 'ironclad') {
      const engNacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.62, 2.75, 12), gunmetalMat);
      engNacelle.rotation.x = Math.PI * 0.5;
      engNacelle.position.set(side * 1.95, 0.04, -1.05);
      airframe.add(engNacelle);

      const engRing = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.07, 8, 14), brassMat);
      engRing.position.set(side * 1.95, 0.04, -2.35);
      airframe.add(engRing);

      const wingProp = createPropellerAssembly(1.42, 4, brassMat, gunmetalMat);
      wingProp.group.position.set(side * 1.95, 0.04, -2.48);
      airframe.add(wingProp.group);
      props.push(wingProp);

      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.56, 1.48), paintMat);
      fin.position.set(side * 1.38, 0.78, 2.88);
      fin.rotation.z = side * -0.18;
      airframe.add(fin);
    }
  }

  if (spec.id === 'wasp-07') {
    const tailBridge = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.18, 0.92), paintMat);
    tailBridge.position.set(0, 1.18, 3.45);
    airframe.add(tailBridge);

    const noseProp = createPropellerAssembly(1.42, 3, brassMat, gunmetalMat);
    noseProp.group.position.set(0, 0.02, -3.38);
    airframe.add(noseProp.group);
    props.push(noseProp);
  } else if (spec.id === 'ironclad') {
    const tailPlane = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.2, 1.05), hazardMat);
    tailPlane.position.set(0, 0.32, 2.85);
    airframe.add(tailPlane);

    const bellyCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0x38e8ff, toneMapped: false })
    );
    bellyCore.position.set(0, -0.58, -0.2);
    airframe.add(bellyCore);
  } else {
    const noseProp = createPropellerAssembly(1.36, 3, brassMat, gunmetalMat);
    noseProp.group.position.set(0, 0.0, -3.62);
    airframe.add(noseProp.group);
    props.push(noseProp);

    const dorsalFin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.56, 1.5), paintMat);
    dorsalFin.position.set(0, 0.84, 2.75);
    dorsalFin.rotation.x = -0.24;
    airframe.add(dorsalFin);

    const hTail = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.14, 0.84), wingMat);
    hTail.position.set(0, 0.24, 2.85);
    airframe.add(hTail);
  }

  const thrustX = spec.id === 'ironclad' ? 0.92 : spec.id === 'zephyr' ? 0.62 : 0.78;
  const thrustZ = spec.id === 'ironclad' ? 2.55 : spec.id === 'zephyr' ? 2.45 : 2.38;
  for (const side of [-1, 1]) {
    const thr = createThrusterPod(
      spec.palette.thrusterOuter,
      spec.palette.thrusterCore,
      gunmetalMat,
      spec.id === 'ironclad' ? 1.12 : 1.04
    );
    thr.pod.position.set(side * thrustX, 0.04, thrustZ);
    airframe.add(thr.pod);
    thrusters.push(thr);
  }

  const headlightRig = createVolumetricHeadlightRig({
    offsetX: thrustX,
    height: 0.0,
    z: 0.0,
    pitch: 0.0,
    toeIn: 0.0,
    floorOffset: 0.0,
    length: 6.4,
    coreLength: 4.1,
    spillLength: 4.8,
    nearRadius: 0.26,
    farRadius: 0.85,
    coreNearRadius: 0.16,
    coreFarRadius: 0.42,
    spillNearWidth: 0.34,
    spillFarWidth: 0.68,
    color: spec.palette.thrusterOuter,
    coreColor: spec.palette.thrusterCore,
    spillColor: spec.palette.thrusterOuter,
    intensity: 0.82,
  });
  headlightRig.group.position.set(0, 0.04, thrustZ + 0.36);
  headlightRig.group.rotation.y = Math.PI;
  airframe.add(headlightRig.group);

  const contactAo = createGroundedContactAo({
    wheels: 0,
    width: 9.2,
    length: 7.4,
    opacity: 0.42,
  });
  contactAo.group.position.set(0, -1.6, 0);
  contactAo.setVisible(false);
  root.add(contactAo.group);

  let propSpin = 0;

  function updateVisuals({
    dt = 0.016,
    time = 0,
    speedRatio = 0.5,
    boosting = false,
    overdrive = false,
    firing = false,
    barrelRollAngle = 0,
    particlesOn = true,
    shadowsOn = true,
    hitFlash = 0,
    nearSurface = false,
    altitude = 60,
  } = {}) {
    propSpin += dt * (boosting || overdrive ? 46 : 31);
    for (let i = 0; i < props.length; i += 1) {
      props[i].group.rotation.z = propSpin * (i % 2 === 0 ? 1 : -1);
      props[i].blurDisc.material.opacity = boosting ? 0.72 : 0.52;
    }

    airframe.rotation.z = barrelRollAngle;

    const flicker = 0.88 + Math.sin(time * 52) * 0.12;
    const plumeLen = (boosting || overdrive ? 1.85 : 0.92 + speedRatio * 0.55) * flicker;
    const plumeRad = boosting || overdrive ? 1.24 : 0.92;
    for (let i = 0; i < thrusters.length; i += 1) {
      const t = thrusters[i];
      t.outerFlame.visible = Boolean(particlesOn);
      t.coreFlame.visible = Boolean(particlesOn);
      t.halo.visible = Boolean(particlesOn);
      t.outerFlame.scale.set(plumeRad, plumeRad, plumeLen);
      t.coreFlame.scale.set(plumeRad * 0.95, plumeRad * 0.95, plumeLen * 0.92);
      const haloScale = (boosting || overdrive ? 3.2 : 2.15) * flicker;
      t.halo.scale.set(haloScale, haloScale, 1);
    }

    headlightRig.setIntensity(particlesOn ? (boosting || overdrive ? 1.55 : 0.78 + speedRatio * 0.28) : 0);

    for (let i = 0; i < muzzleFlashes.length; i += 1) {
      const show = Boolean(particlesOn && firing && Math.sin(time * 68 + i * 2.1) > -0.1);
      muzzleFlashes[i].visible = show;
      if (show) {
        const sc = 1.25 + ((Math.sin(time * 93 + i) * 0.5 + 0.5) * 0.8);
        muzzleFlashes[i].scale.set(sc, sc, 1);
      }
    }

    for (let i = 0; i < shadowMeshes.length; i += 1) {
      shadowMeshes[i].castShadow = Boolean(shadowsOn);
    }

    if (hitFlash > 0) {
      paintMat.emissive.setHex(0xff9933);
      paintMat.emissiveIntensity = hitFlash * 1.4;
    } else if (overdrive) {
      paintMat.emissive.setHex(0x22d3ee);
      paintMat.emissiveIntensity = 0.55 + Math.sin(time * 24) * 0.2;
    } else {
      paintMat.emissive.setHex(0x000000);
      paintMat.emissiveIntensity = 0;
    }

    const showAo = Boolean(shadowsOn && (nearSurface || altitude < 18));
    contactAo.setVisible(showAo);
    if (showAo) {
      contactAo.group.position.y = -Math.max(1.2, altitude - 0.35);
    }
  }

  return {
    id: spec.id,
    spec,
    root,
    airframe,
    muzzleOffsets,
    headlightRig,
    contactAo,
    pbrSets: [rivetPbr],
    updateVisuals,
    getRealismStats() {
      return {
        normalMaps: 3,
        roughnessMaps: 3,
        volumetricBeams: headlightRig.beamCount,
      };
    },
  };
}

export function buildEnemyAircraftRig(enemyType = 'hunter') {
  const spec = ENEMY_SPECS[enemyType] || ENEMY_SPECS.hunter;
  const rivetPbr = getSharedRivetedPBR();
  const hazardTex = getHazardStripeTexture();

  const bodyMat = registerTrackedMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: spec.bodyColor,
      normalMap: rivetPbr.normalMap,
      roughnessMap: rivetPbr.roughnessMap,
      roughness: 0.28,
      metalness: 0.55,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    }),
    0.7,
    0.28,
    0.85
  );

  const accentMat = registerTrackedMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: enemyType === 'rammer' ? 0xffffff : spec.accentColor,
      map: enemyType === 'rammer' ? hazardTex : null,
      normalMap: rivetPbr.normalMap,
      roughness: 0.32,
      metalness: 0.45,
      clearcoat: 0.72,
    }),
    0.6,
    0.32,
    0.72
  );

  const darkMat = registerTrackedMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: spec.trimColor,
      roughness: 0.42,
      metalness: 0.68,
      clearcoat: 0.35,
    }),
    0.5,
    0.42,
    0.35
  );

  const glassMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: enemyType === 'rammer' ? 0x3b0b12 : 0x0f1924,
    roughness: 0.05,
    ior: 1.52,
    clearcoat: 1.0,
  });

  const root = new THREE.Group();
  root.name = `enemy-${enemyType}`;
  const props = [];
  const primaryShadowMeshes = [];

  const isBomber = enemyType === 'bomber';
  const isAce = enemyType === 'ace';
  const isRammer = enemyType === 'rammer';
  const sc = isBomber ? 1.48 : isAce ? 1.12 : isRammer ? 1.16 : 1.04;

  const stations = isBomber
    ? [
        { z: -3.2, rx: 0.36, ry: 0.34, cy: 0 },
        { z: -2.0, rx: 0.96, ry: 0.88, cy: 0.08 },
        { z: 0.5, rx: 0.94, ry: 0.86, cy: 0.08 },
        { z: 2.8, rx: 0.48, ry: 0.46, cy: 0.06 },
        { z: 3.8, rx: 0.16, ry: 0.2, cy: 0.05 },
      ]
    : [
        { z: -3.1, rx: 0.14, ry: 0.14, cy: 0 },
        { z: -2.2, rx: 0.58, ry: 0.54, cy: 0.02 },
        { z: -0.3, rx: 0.68, ry: 0.64, cy: 0.05 },
        { z: 1.6, rx: 0.42, ry: 0.4, cy: 0.04 },
        { z: 3.0, rx: 0.16, ry: 0.2, cy: 0.04 },
      ];

  const fuse = new THREE.Mesh(createLoftedFuselageGeo(stations, 12), bodyMat);
  fuse.scale.setScalar(sc);
  fuse.receiveShadow = true;
  root.add(fuse);
  primaryShadowMeshes.push(fuse);

  const span = isBomber ? 5.8 : isAce ? 4.4 : isRammer ? 3.8 : 4.2;
  const sweep = isAce ? 0.95 : isRammer ? -0.45 : 0.32;
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(
      createAirfoilWingGeo(span, isBomber ? 2.2 : 1.75, isBomber ? 1.3 : 0.92, 0.26, sweep, 0.14, side),
      side > 0 || !isRammer ? bodyMat : accentMat
    );
    wing.scale.setScalar(sc);
    wing.position.set(side * 0.32 * sc, 0, -0.25 * sc);
    root.add(wing);
    primaryShadowMeshes.push(wing);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.05 * sc, 0.26 * sc, 1.42 * sc), accentMat);
    stripe.position.set(side * span * 0.62 * sc, 0.06 * sc, 0.12 * sc);
    root.add(stripe);

    if (isBomber) {
      const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.45 * sc, 0.5 * sc, 2.3 * sc, 10), darkMat);
      nacelle.rotation.x = Math.PI * 0.5;
      nacelle.position.set(side * 2.1 * sc, -0.05 * sc, -0.8 * sc);
      root.add(nacelle);
      const p = createPropellerAssembly(1.15 * sc, 3, accentMat, darkMat);
      p.group.position.set(side * 2.1 * sc, -0.05 * sc, -2.0 * sc);
      root.add(p.group);
      props.push(p);
    }
  }

  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(0.48 * sc, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    glassMat
  );
  canopy.scale.set(0.88, 0.9, 1.85);
  canopy.position.set(0, 0.45 * sc, -0.2 * sc);
  root.add(canopy);

  const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.18 * sc, 1.45 * sc, 1.35 * sc), accentMat);
  vFin.position.set(0, 0.8 * sc, 2.55 * sc);
  vFin.rotation.x = -0.2;
  const hTail = new THREE.Mesh(new THREE.BoxGeometry(2.6 * sc, 0.15 * sc, 0.82 * sc), darkMat);
  hTail.position.set(0, 0.25 * sc, 2.65 * sc);
  root.add(vFin, hTail);

  if (!isBomber) {
    const noseProp = createPropellerAssembly((isRammer ? 1.35 : 1.25) * sc, 3, accentMat, darkMat);
    noseProp.group.position.set(0, 0, -3.15 * sc);
    root.add(noseProp.group);
    props.push(noseProp);
  }

  let rammerSpike = null;
  if (isRammer) {
    rammerSpike = new THREE.Mesh(
      new THREE.ConeGeometry(0.55 * sc, 1.85 * sc, 8),
      new THREE.MeshBasicMaterial({ color: 0xff2a3c, toneMapped: false })
    );
    rammerSpike.rotation.x = -Math.PI * 0.5;
    rammerSpike.position.set(0, 0, -3.85 * sc);
    root.add(rammerSpike);
  }

  const exhaust = createThrusterPod(spec.exhaustColor, 0xffe8a8, darkMat, isBomber ? 1.15 : 0.85);
  exhaust.pod.position.set(0, 0.02 * sc, (isBomber ? 3.65 : 2.9) * sc);
  root.add(exhaust.pod);

  let warningHalo = null;
  if (isRammer || isAce) {
    warningHalo = createSafeHalo(isRammer ? 0xff2438 : 0xffaa28, isRammer ? 5.2 : 3.4, 0.72);
    warningHalo.position.set(0, 0.5, -1.2);
    root.add(warningHalo);
  }

  let spin = Math.random() * 6.28;

  function setCastShadow(on) {
    for (let i = 0; i < primaryShadowMeshes.length; i += 1) {
      primaryShadowMeshes[i].castShadow = Boolean(on);
    }
  }

  function updateVisuals({ dt = 0.016, time = 0, hitFlash = 0, particlesOn = true } = {}) {
    spin += dt * 36;
    for (let i = 0; i < props.length; i += 1) {
      props[i].group.rotation.z = spin;
    }
    if (rammerSpike) {
      rammerSpike.rotation.y = spin * 0.7;
    }
    const pulse = 0.82 + Math.sin(time * 38) * 0.18;
    exhaust.outerFlame.visible = Boolean(particlesOn);
    exhaust.coreFlame.visible = Boolean(particlesOn);
    exhaust.halo.visible = Boolean(particlesOn);
    exhaust.outerFlame.scale.set(1, 1, pulse * 1.15);
    exhaust.coreFlame.scale.set(1, 1, pulse);

    if (warningHalo) {
      warningHalo.visible = Boolean(particlesOn);
      const ws = (isRammer ? 4.8 : 3.1) * (0.85 + Math.sin(time * 18) * 0.22);
      warningHalo.scale.set(ws, ws, 1);
    }

    if (hitFlash > 0) {
      bodyMat.emissive.setHex(0xffb84d);
      bodyMat.emissiveIntensity = hitFlash * 1.8;
    } else {
      bodyMat.emissive.setHex(0x000000);
      bodyMat.emissiveIntensity = 0;
    }
  }

  return {
    type: enemyType,
    spec,
    root,
    setCastShadow,
    updateVisuals,
  };
}

export function buildLeviathanBossRig() {
  const rivetPbr = getSharedRivetedPBR();
  const hazardTex = getHazardStripeTexture();
  const bannerTex = getBossBannerTexture();

  const armorMat = registerTrackedMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0x3b434f,
      normalMap: rivetPbr.normalMap,
      roughnessMap: rivetPbr.roughnessMap,
      roughness: 0.36,
      metalness: 0.68,
      clearcoat: 0.62,
      clearcoatRoughness: 0.18,
    }),
    0.85,
    0.36,
    0.62
  );

  const hullGoldMat = registerTrackedMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0xd99b1e,
      normalMap: rivetPbr.normalMap,
      roughnessMap: rivetPbr.roughnessMap,
      roughness: 0.28,
      metalness: 0.62,
      clearcoat: 0.86,
      clearcoatRoughness: 0.12,
    }),
    0.75,
    0.28,
    0.86
  );

  const hazardMat = registerTrackedMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0xffffff,
      map: hazardTex,
      normalMap: rivetPbr.normalMap,
      roughness: 0.34,
      metalness: 0.42,
      clearcoat: 0.72,
    }),
    0.7,
    0.34,
    0.72
  );

  const darkSteelMat = registerTrackedMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0x20252d,
      normalMap: rivetPbr.normalMap,
      roughness: 0.44,
      metalness: 0.74,
      clearcoat: 0.35,
    }),
    0.7,
    0.44,
    0.35
  );

  const brassMat = registerTrackedMat(
    createPhysicalAutoMaterial({
      kind: 'chrome',
      color: 0xd19f45,
      roughness: 0.24,
      metalness: 0.9,
      clearcoat: 0.6,
    }),
    0.4,
    0.24,
    0.6
  );

  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    normalMap: rivetPbr.normalMap,
    roughness: 0.38,
    metalness: 0.45,
  });

  const furnaceMat = new THREE.MeshBasicMaterial({
    color: 0x38e8ff,
    toneMapped: false,
  });
  const amberCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffa62b,
    toneMapped: false,
  });
  const craterMat = new THREE.MeshStandardMaterial({
    color: 0x161418,
    roughness: 0.92,
    metalness: 0.15,
  });

  const root = new THREE.Group();
  root.name = 'dreadnought-leviathan-boss';

  const gasbagStations = [
    { z: -39.0, rx: 0.4, ry: 0.4, cy: 4.5 },
    { z: -35.0, rx: 6.2, ry: 5.8, cy: 4.8 },
    { z: -26.0, rx: 11.4, ry: 10.2, cy: 5.2 },
    { z: -12.0, rx: 13.8, ry: 11.8, cy: 5.5 },
    { z: 4.0, rx: 13.6, ry: 11.6, cy: 5.5 },
    { z: 20.0, rx: 11.2, ry: 9.8, cy: 5.2 },
    { z: 32.0, rx: 6.6, ry: 5.8, cy: 4.8 },
    { z: 39.0, rx: 1.0, ry: 1.0, cy: 4.5 },
  ];
  const gasbagMesh = new THREE.Mesh(createLoftedFuselageGeo(gasbagStations, 22), armorMat);
  gasbagMesh.castShadow = true;
  gasbagMesh.receiveShadow = true;
  root.add(gasbagMesh);

  const hazardGeos = [];
  for (const bandZ of [-24, -4, 16]) {
    const rad = bandZ === -4 ? 14.0 : 11.9;
    const g = new THREE.CylinderGeometry(rad, rad, 4.2, 22, 1, true);
    g.rotateX(Math.PI * 0.5);
    g.translate(0, 5.4, bandZ);
    hazardGeos.push(g);
  }
  const keelG = new THREE.BoxGeometry(12.2, 2.2, 42);
  keelG.translate(0, -9.8, -1);
  hazardGeos.push(keelG);
  root.add(new THREE.Mesh(mergeLocalGeos(hazardGeos), hazardMat));

  const goldGeos = [];
  const prowG = new THREE.ConeGeometry(4.2, 7.5, 14);
  prowG.rotateX(-Math.PI * 0.5);
  prowG.translate(0, 4.6, -40.5);
  goldGeos.push(prowG);
  const topFinG = new THREE.BoxGeometry(1.2, 11.5, 16.5);
  topFinG.translate(0, 15.6, 26.5);
  goldGeos.push(topFinG);

  for (const side of [-1, 1]) {
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(34, 7.4), bannerMat);
    banner.position.set(side * 13.95, 5.8, -2);
    banner.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    root.add(banner);
  }

  const gondola = new THREE.Mesh(new THREE.BoxGeometry(11.5, 7.8, 46), darkSteelMat);
  gondola.position.set(0, -7.2, -1);
  gondola.castShadow = true;
  gondola.receiveShadow = true;
  root.add(gondola);

  const armorExtraGeos = [];
  const bridgeG = new THREE.BoxGeometry(7.2, 6.2, 13.5);
  bridgeG.translate(0, -5.8, -22.5);
  armorExtraGeos.push(bridgeG);
  const sideFinG = new THREE.BoxGeometry(31.5, 1.3, 13.5);
  sideFinG.translate(0, 5.2, 27.5);
  armorExtraGeos.push(sideFinG);
  root.add(new THREE.Mesh(mergeLocalGeos(armorExtraGeos), armorMat));

  const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(7.5, 1.8, 4.2), amberCoreMat);
  bridgeGlass.position.set(0, -5.0, -27.4);
  root.add(bridgeGlass);

  const darkExtraGeos = [];
  const botFinG = new THREE.BoxGeometry(1.2, 9.2, 15.0);
  botFinG.translate(0, -4.2, 27.5);
  darkExtraGeos.push(botFinG);

  const props = [];
  const propZOffsets = [-16, 2, 18];
  for (const side of [-1, 1]) {
    for (let i = 0; i < propZOffsets.length; i += 1) {
      const pz = propZOffsets[i];
      const pyG = new THREE.BoxGeometry(6.8, 1.4, 2.4);
      pyG.translate(side * 12.8, -2.5, pz);
      darkExtraGeos.push(pyG);

      const podG = new THREE.CylinderGeometry(1.4, 1.6, 4.6, 10);
      podG.rotateX(Math.PI * 0.5);
      podG.translate(side * 16.2, -2.5, pz);
      goldGeos.push(podG);

      const prop = createPropellerAssembly(3.4, 4, brassMat, darkSteelMat);
      prop.group.position.set(side * 16.2, -2.5, pz - 2.45);
      root.add(prop.group);
      props.push(prop);
    }
  }
  root.add(new THREE.Mesh(mergeLocalGeos(goldGeos), hullGoldMat));
  root.add(new THREE.Mesh(mergeLocalGeos(darkExtraGeos), darkSteelMat));

  const furnaceHalos = [];
  const ringGeos = [];
  for (const fz of [-14, 0, 14]) {
    const rg = new THREE.CylinderGeometry(3.2, 2.5, 2.2, 14);
    rg.translate(0, -11.4, fz);
    ringGeos.push(rg);
    const core = new THREE.Mesh(new THREE.SphereGeometry(2.3, 12, 10), fz === 0 ? furnaceMat : amberCoreMat);
    core.scale.set(1, 0.55, 1);
    core.position.set(0, -12.1, fz);
    const halo = createSafeHalo(fz === 0 ? 0x38e8ff : 0xff9b28, 12.5, 0.84);
    halo.position.set(0, -12.8, fz);
    root.add(core, halo);
    furnaceHalos.push(halo);
  }
  root.add(new THREE.Mesh(mergeLocalGeos(ringGeos), brassMat));

  const rearThrusters = [];
  for (const side of [-1, 1]) {
    const thr = createThrusterPod(0x38e8ff, 0xe8ffff, darkSteelMat, 3.4);
    thr.pod.position.set(side * 6.4, -4.6, 25.5);
    root.add(thr.pod);
    rearThrusters.push(thr);
  }

  const turretSpecs = [
    { id: 'turret-bow-l', ox: -9.8, oy: 12.2, oz: -18.0 },
    { id: 'turret-bow-r', ox: 9.8, oy: 12.2, oz: -18.0 },
    { id: 'turret-mid-l', ox: -13.6, oy: 4.5, oz: -2.0 },
    { id: 'turret-mid-r', ox: 13.6, oy: 4.5, oz: -2.0 },
    { id: 'turret-aft-l', ox: -10.2, oy: 11.8, oz: 15.0 },
    { id: 'turret-aft-r', ox: 10.2, oy: 11.8, oz: 15.0 },
  ];

  const turretVisuals = [];
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b30, toneMapped: false });

  for (let i = 0; i < turretSpecs.length; i += 1) {
    const ts = turretSpecs[i];
    const holder = new THREE.Group();
    holder.position.set(ts.ox, ts.oy, ts.oz);

    const intact = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.9, 1.8, 12), darkSteelMat);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.1, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), hullGoldMat);
    dome.position.y = 0.7;

    const head = new THREE.Group();
    head.position.y = 1.4;
    const bL = new THREE.CylinderGeometry(0.28, 0.34, 5.2, 8);
    bL.rotateX(Math.PI * 0.5);
    bL.translate(-0.65, 0.3, -2.5);
    const bR = new THREE.CylinderGeometry(0.28, 0.34, 5.2, 8);
    bR.rotateX(Math.PI * 0.5);
    bR.translate(0.65, 0.3, -2.5);
    const barrels = new THREE.Mesh(mergeLocalGeos([bL, bR]), darkSteelMat);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.68, 8, 8), beaconMat);
    beacon.position.set(0, 1.5, 0);
    const halo = createSafeHalo(0xff3838, 4.6, 0.85);
    halo.position.set(0, 1.5, 0);
    head.add(barrels, beacon, halo);

    intact.add(base, dome, head);

    const charred = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.8, 0.9, 10), craterMat);
    charred.visible = false;

    holder.add(intact, charred);
    root.add(holder);
    turretVisuals.push({
      id: ts.id,
      offset: new THREE.Vector3(ts.ox, ts.oy, ts.oz),
      holder,
      intact,
      head,
      halo,
      charred,
    });
  }

  let propAngle = 0;

  function updateVisuals({ dt = 0.016, time = 0, turrets = null, hitFlash = 0, particlesOn = true } = {}) {
    propAngle += dt * 22;
    for (let i = 0; i < props.length; i += 1) {
      props[i].group.rotation.z = propAngle * (i % 2 === 0 ? 1 : -1);
    }

    const pulse = 0.88 + Math.sin(time * 28) * 0.14;
    for (let i = 0; i < rearThrusters.length; i += 1) {
      const t = rearThrusters[i];
      t.outerFlame.visible = Boolean(particlesOn);
      t.coreFlame.visible = Boolean(particlesOn);
      t.halo.visible = Boolean(particlesOn);
      t.outerFlame.scale.set(1.05, 1.05, pulse * 1.35);
      t.coreFlame.scale.set(1, 1, pulse * 1.2);
    }

    for (let i = 0; i < furnaceHalos.length; i += 1) {
      furnaceHalos[i].visible = Boolean(particlesOn);
      const fs = 12.2 + Math.sin(time * 6 + i * 1.7) * 1.4;
      furnaceHalos[i].scale.set(fs, fs, 1);
    }

    for (let i = 0; i < turretVisuals.length; i += 1) {
      const tv = turretVisuals[i];
      const st = turrets && turrets[i];
      const alive = !st || st.alive;
      tv.intact.visible = alive;
      tv.charred.visible = !alive;
      if (alive) {
        tv.head.rotation.y = st && Number.isFinite(st.aimYaw) ? st.aimYaw : Math.sin(time * 1.4 + i) * 1.1;
        tv.halo.visible = Boolean(particlesOn);
      }
    }

    if (hitFlash > 0) {
      armorMat.emissive.setHex(0xff9b38);
      armorMat.emissiveIntensity = hitFlash * 1.2;
    } else {
      armorMat.emissive.setHex(0x000000);
      armorMat.emissiveIntensity = 0;
    }
  }

  return {
    root,
    turretSpecs,
    turretVisuals,
    updateVisuals,
    setShadows(on) {
      gasbagMesh.castShadow = Boolean(on);
      gondola.castShadow = Boolean(on);
    },
  };
}

export function setWarplanePbrState({ normals = true, roughness = true } = {}) {
  for (let i = 0; i < _trackedMaterials.length; i += 1) {
    const entry = _trackedMaterials[i];
    if (entry.mat.normalScale) {
      const s = normals ? entry.normalScale : 0;
      entry.mat.normalScale.set(s, s);
    }
    entry.mat.roughness = roughness ? entry.roughness : 0.92;
    if ('clearcoat' in entry.mat) {
      entry.mat.clearcoat = roughness ? entry.clearcoat : 0.0;
    }
  }
}
