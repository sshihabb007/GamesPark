import {
  THREE,
  createPhysicalAutoMaterial,
  createGaussianSobelPBR,
  createGroundedContactAo,
} from '../../../js/three-realism-suite.js';

export const JETS = Object.freeze([
  Object.freeze({
    id: 'f14-tomcat',
    name: 'F-14D MHS-07 Tomcat',
    shortName: 'F-14D TOMCAT',
    callsign: 'F-14D MHS-07 · M. SHIHAB',
    tagline: 'F-14D MHS-07 · Variable-Sweep Twin Turbofan',
    role: 'Sweep-Wing Ace',
    accent: '#f59e0b',
    stats: Object.freeze({ speed: 92, agility: 88, firepower: 90 }),
    flight: Object.freeze({
      minSpeed: 76,
      cruiseSpeed: 148,
      maxSpeed: 248,
      afterburnerSpeed: 320,
      accelRate: 58,
      abAccelRate: 118,
      brakeRate: 92,
      pitchRate: 1.88,
      rollRate: 2.95,
      yawRate: 1.08,
      maxHull: 100,
      missiles: 6,
      flares: 8,
      cannonRate: 14,
      cannonDamage: 16,
      hasVariableSweep: true,
      minSweepDeg: 20,
      maxSweepDeg: 68,
    }),
    palette: Object.freeze({
      body: 0x99a6b5,
      spine: 0x3b4858,
      accent: 0xf59e0b,
      tailBase: '#202b3b',
      tailStripe: '#f59e0b',
      canopy: 0x0b1622,
      nozzle: 0x6f7986,
      flameOuter: 0xff8c24,
      flameCore: 0xd8f3ff,
    }),
  }),
  Object.freeze({
    id: 'f22-raptor',
    name: 'F-22A Raptor',
    shortName: 'F-22A RAPTOR',
    callsign: 'F-22A MHS-07 · M. SHIHAB',
    tagline: 'F-22A Raptor · Twin-Vector Stealth Interceptor',
    role: 'Stealth Superiority',
    accent: '#38bdf8',
    stats: Object.freeze({ speed: 98, agility: 94, firepower: 86 }),
    flight: Object.freeze({
      minSpeed: 80,
      cruiseSpeed: 162,
      maxSpeed: 268,
      afterburnerSpeed: 342,
      accelRate: 66,
      abAccelRate: 132,
      brakeRate: 96,
      pitchRate: 2.08,
      rollRate: 3.18,
      yawRate: 1.22,
      maxHull: 95,
      missiles: 6,
      flares: 8,
      cannonRate: 15,
      cannonDamage: 15,
      hasVariableSweep: false,
      minSweepDeg: 42,
      maxSweepDeg: 42,
    }),
    palette: Object.freeze({
      body: 0x5c6876,
      spine: 0x3c4552,
      accent: 0x38bdf8,
      tailBase: '#24303e',
      tailStripe: '#38bdf8',
      canopy: 0x2a200d,
      nozzle: 0x535b66,
      flameOuter: 0xff9b38,
      flameCore: 0xe6f8ff,
    }),
  }),
  Object.freeze({
    id: 'su35-flanker',
    name: 'Su-35S Flanker',
    shortName: 'SU-35S FLANKER',
    callsign: 'SU-35S MHS-07 · M. SHIHAB',
    tagline: 'Su-35S Flanker · Super-Maneuverable Air Dominance',
    role: 'Thrust-Vector Ace',
    accent: '#ef4444',
    stats: Object.freeze({ speed: 95, agility: 97, firepower: 88 }),
    flight: Object.freeze({
      minSpeed: 70,
      cruiseSpeed: 154,
      maxSpeed: 260,
      afterburnerSpeed: 334,
      accelRate: 62,
      abAccelRate: 126,
      brakeRate: 90,
      pitchRate: 2.24,
      rollRate: 3.32,
      yawRate: 1.36,
      maxHull: 95,
      missiles: 6,
      flares: 8,
      cannonRate: 13,
      cannonDamage: 17,
      hasVariableSweep: false,
      minSweepDeg: 46,
      maxSweepDeg: 46,
    }),
    palette: Object.freeze({
      body: 0x52708f,
      spine: 0x2f435a,
      accent: 0xef4444,
      tailBase: '#213144',
      tailStripe: '#ef4444',
      canopy: 0x0c1926,
      nozzle: 0x626b78,
      flameOuter: 0xff7820,
      flameCore: 0xcbeeff,
    }),
  }),
  Object.freeze({
    id: 'a10-warthog',
    name: 'A-10C Warthog',
    shortName: 'A-10C WARTHOG',
    callsign: 'A-10C MHS-07 · M. SHIHAB',
    tagline: 'A-10C Warthog · GAU-8 30mm Titanium Gunship',
    role: 'Armored Striker',
    accent: '#10b981',
    stats: Object.freeze({ speed: 74, agility: 84, firepower: 99 }),
    flight: Object.freeze({
      minSpeed: 60,
      cruiseSpeed: 120,
      maxSpeed: 204,
      afterburnerSpeed: 256,
      accelRate: 48,
      abAccelRate: 92,
      brakeRate: 105,
      pitchRate: 1.76,
      rollRate: 2.58,
      yawRate: 1.18,
      maxHull: 145,
      missiles: 8,
      flares: 10,
      cannonRate: 19,
      cannonDamage: 24,
      hasVariableSweep: false,
      minSweepDeg: 10,
      maxSweepDeg: 10,
    }),
    palette: Object.freeze({
      body: 0x606b6d,
      spine: 0x3f494c,
      accent: 0x10b981,
      tailBase: '#2b3438',
      tailStripe: '#10b981',
      canopy: 0x0c1820,
      nozzle: 0x525a62,
      flameOuter: 0xffa638,
      flameCore: 0xfff0cc,
    }),
  }),
]);

export const JET_BY_ID = Object.freeze(
  JETS.reduce((acc, jet) => {
    acc[jet.id] = jet;
    return acc;
  }, {})
);

const HAS_DOM = typeof document !== 'undefined';

const _trackedAirframeMaterials = [];
const _sharedPbrCache = {
  rivet: null,
  tailTextures: new Map(),
  sillTexture: null,
  dashTexture: null,
  horizonTexture: null,
};

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function getSharedAirframePanelPBR() {
  if (_sharedPbrCache.rivet) return _sharedPbrCache.rivet;
  _sharedPbrCache.rivet = createGaussianSobelPBR({
    size: 512,
    repeatX: 2,
    repeatY: 3,
    anisotropy: 6,
    smoothPasses: 1,
    normalStrength: 1.4,
    seed: 4107,
    draw(ctx, w, h, helpers) {
      const { height, roughness, fillFieldRect, setField } = helpers;
      ctx.fillStyle = '#c8cfd8';
      ctx.fillRect(0, 0, w, h);
      height.fill(0.58);
      roughness.fill(0.30);

      const cols = 4;
      const rows = 6;
      const cw = w / cols;
      const ch = h / rows;

      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const tint = ((r * 7 + c * 13) % 5) * 4 - 8;
          const v = clamp(202 + tint, 175, 224);
          ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
          ctx.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
          const panelRough = clamp(0.26 + (((r * 3 + c * 5) % 4) * 0.03), 0.22, 0.38);
          fillFieldRect(roughness, c * cw + 2, r * ch + 2, cw - 4, ch - 4, panelRough);
        }
      }

      ctx.strokeStyle = 'rgba(42, 52, 66, 0.45)';
      ctx.lineWidth = 2;
      for (let c = 0; c <= cols; c += 1) {
        const x = c * cw;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
        fillFieldRect(height, x - 1, 0, 2, h, 0.22);
        fillFieldRect(roughness, x - 1, 0, 2, h, 0.62);
      }
      for (let r = 0; r <= rows; r += 1) {
        const y = r * ch;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        fillFieldRect(height, 0, y - 1, w, 2, 0.22);
        fillFieldRect(roughness, 0, y - 1, w, 2, 0.62);
      }

      ctx.fillStyle = 'rgba(54, 64, 78, 0.5)';
      const step = Math.max(4, Math.floor(cw / 8));
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const bx = c * cw;
          const by = r * ch;
          for (let k = step; k < cw - 4; k += step) {
            ctx.fillRect(bx + k, by + 5, 2, 2);
            ctx.fillRect(bx + k, by + ch - 7, 2, 2);
            setField(height, bx + k, by + 5, 0.34);
            setField(height, bx + k, by + ch - 7, 0.34);
          }
          for (let k = step; k < ch - 4; k += step) {
            ctx.fillRect(bx + 5, by + k, 2, 2);
            ctx.fillRect(bx + cw - 7, by + k, 2, 2);
            setField(height, bx + 5, by + k, 0.34);
            setField(height, bx + cw - 7, by + k, 0.34);
          }
        }
      }
    },
  });
  return _sharedPbrCache.rivet;
}

function createTailMarkingTexture(jet) {
  const key = jet.id;
  if (_sharedPbrCache.tailTextures.has(key)) {
    return _sharedPbrCache.tailTextures.get(key);
  }
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([36, 46, 62, 255]), 1, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    _sharedPbrCache.tailTextures.set(key, tex);
    return tex;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#18212e');
  grad.addColorStop(0.28, jet.palette.tailBase);
  grad.addColorStop(1, '#586678');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = jet.palette.tailStripe;
  ctx.fillRect(0, 26, 512, 42);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 74, 512, 16);

  ctx.beginPath();
  ctx.moveTo(46, 224);
  ctx.lineTo(256, 136);
  ctx.lineTo(466, 224);
  ctx.lineTo(466, 254);
  ctx.lineTo(256, 168);
  ctx.lineTo(46, 254);
  ctx.closePath();
  ctx.fillStyle = jet.palette.tailStripe;
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 94px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MHS-07', 256, 338);

  ctx.fillStyle = 'rgba(248, 250, 252, 0.78)';
  ctx.font = '800 32px "Bahnschrift", "Segoe UI", sans-serif';
  ctx.fillText('VF-07 · SHIHAB', 256, 412);

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 3;
  for (let y = 110; y < 500; y += 92) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  _sharedPbrCache.tailTextures.set(key, tex);
  return tex;
}

function getSillStencilTexture() {
  if (_sharedPbrCache.sillTexture) return _sharedPbrCache.sillTexture;
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([240, 180, 40, 255]), 1, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    _sharedPbrCache.sillTexture = tex;
    return tex;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 96);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fillRect(6, 12, 500, 72);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 14, 496, 68);

  ctx.fillStyle = '#fef3c7';
  ctx.font = '900 38px "Bahnschrift", "Consolas", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CAPT. M. SHIHAB · MHS-07', 256, 50);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  _sharedPbrCache.sillTexture = tex;
  return tex;
}

function getCockpitDashTexture() {
  if (_sharedPbrCache.dashTexture) return _sharedPbrCache.dashTexture;
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([20, 24, 30, 255]), 1, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    _sharedPbrCache.dashTexture = tex;
    return tex;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  const bgGrad = ctx.createLinearGradient(0, 0, 0, 320);
  bgGrad.addColorStop(0, '#161b24');
  bgGrad.addColorStop(1, '#0c1017');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 320);

  for (let i = 0; i < 900; i += 1) {
    const x = (i * 131) % 1024;
    const y = (i * 71) % 320;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, 1004, 300);

  const drawDial = (cx, cy, r, label, accent, needleAngle, ticks = 12) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
    ctx.fillStyle = '#252d3b';
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#06090f';
    ctx.fill();

    for (let t = 0; t < ticks; t += 1) {
      const a = (t / ticks) * Math.PI * 2 - Math.PI * 0.5;
      const major = t % 3 === 0;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r - (major ? 12 : 7)), cy + Math.sin(a) * (r - (major ? 12 : 7)));
      ctx.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2));
      ctx.strokeStyle = major ? accent : '#94a3b8';
      ctx.lineWidth = major ? 2.8 : 1.4;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(needleAngle) * (r - 12), cy + Math.sin(needleAngle) * (r - 12));
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '800 13px "Consolas", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + r * 0.54);
    ctx.restore();
  };

  drawDial(92, 92, 44, 'KIAS', '#38bdf8', -0.85);
  drawDial(204, 92, 44, 'ALT', '#4ade80', -2.05);
  drawDial(92, 212, 40, 'AOA', '#fbbf24', -1.35);
  drawDial(204, 212, 40, 'VSI', '#38bdf8', -0.25);

  ctx.beginPath();
  ctx.arc(328, 134, 58, 0, Math.PI * 2);
  ctx.fillStyle = '#1e2530';
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(328, 134, 51, 0, Math.PI * 2);
  ctx.fillStyle = '#070b11';
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.font = '800 13px "Consolas", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ADI', 328, 224);

  drawDial(700, 92, 44, 'RPM L', '#f59e0b', -0.7);
  drawDial(812, 92, 44, 'RPM R', '#f59e0b', -0.68);
  drawDial(924, 92, 44, 'SWEEP', '#38bdf8', -0.45);
  drawDial(700, 212, 40, 'EGT', '#fb7185', -1.1);
  drawDial(812, 212, 40, 'FUEL', '#4ade80', -2.15);
  drawDial(924, 212, 40, 'HYD', '#fbbf24', -1.8);

  ctx.fillStyle = '#181e29';
  ctx.fillRect(412, 24, 200, 266);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 4;
  ctx.strokeRect(412, 24, 200, 266);

  const mfdGrad = ctx.createRadialGradient(512, 218, 10, 512, 168, 118);
  mfdGrad.addColorStop(0, 'rgba(251, 191, 36, 0.56)');
  mfdGrad.addColorStop(0.55, 'rgba(180, 83, 9, 0.34)');
  mfdGrad.addColorStop(1, '#0c0703');
  ctx.fillStyle = mfdGrad;
  ctx.fillRect(424, 36, 176, 242);

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(512, 252);
  ctx.lineTo(440, 74);
  ctx.lineTo(584, 74);
  ctx.closePath();
  ctx.stroke();

  for (let rr = 42; rr <= 126; rr += 42) {
    ctx.beginPath();
    ctx.arc(512, 252, rr, -Math.PI * 0.76, -Math.PI * 0.24);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.48)';
    ctx.stroke();
  }

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(492, 134, 4.5, 0, Math.PI * 2);
  ctx.arc(538, 116, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fde68a';
  ctx.font = '800 15px "Consolas", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('AWG-9 · MHS-07', 512, 58);
  ctx.fillStyle = '#4ade80';
  ctx.fillText('TWS · ARMED', 512, 270);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  _sharedPbrCache.dashTexture = tex;
  return tex;
}

function getAttitudeHorizonTexture() {
  if (_sharedPbrCache.horizonTexture) return _sharedPbrCache.horizonTexture;
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([42, 130, 198, 255]), 1, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    _sharedPbrCache.horizonTexture = tex;
    return tex;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#2576b8';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#6b4226';
  ctx.fillRect(0, 128, 256, 128);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  ctx.lineWidth = 2;
  for (let o = 26; o <= 78; o += 26) {
    const w = o === 52 ? 48 : 30;
    ctx.beginPath();
    ctx.moveTo(128 - w, 128 - o);
    ctx.lineTo(128 + w, 128 - o);
    ctx.moveTo(128 - w, 128 + o);
    ctx.lineTo(128 + w, 128 + o);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _sharedPbrCache.horizonTexture = tex;
  return tex;
}

function buildLoftedFuselageGeometry(stations, radialSegments = 16) {
  const ringCount = stations.length;
  const cols = radialSegments + 1;
  const positions = new Float32Array(ringCount * cols * 3);
  const uvs = new Float32Array(ringCount * cols * 2);
  const indices = [];

  for (let i = 0; i < ringCount; i += 1) {
    const s = stations[i];
    const z = s.z;
    const rx = s.rx;
    const ryTop = s.ryTop !== undefined ? s.ryTop : s.ry;
    const ryBot = s.ryBot !== undefined ? s.ryBot : s.ry;
    const yOff = s.y || 0;
    const chine = s.chine || 0;
    const twinTunnel = s.twinTunnel || 0;
    const v = i / Math.max(1, ringCount - 1);

    for (let j = 0; j < cols; j += 1) {
      const u = j / radialSegments;
      const theta = u * Math.PI * 2;
      const ca = Math.cos(theta);
      const sa = Math.sin(theta);

      let x = ca * rx;
      let y = sa >= 0 ? sa * ryTop : sa * ryBot;

      if (chine > 0) {
        const sgnX = ca < 0 ? -1 : 1;
        const sgnY = sa < 0 ? -1 : 1;
        const sharpX = sgnX * Math.pow(Math.abs(ca), 1 - chine * 0.45) * rx;
        const sharpY = sgnY * Math.pow(Math.abs(sa), 1 + chine * 0.35) * (sa >= 0 ? ryTop : ryBot);
        x = x * (1 - chine) + sharpX * chine;
        y = y * (1 - chine) + sharpY * chine;
      }

      if (twinTunnel > 0 && sa < -0.15) {
        const centerFactor = Math.max(0, 1 - Math.abs(ca) * 2.1);
        y += centerFactor * twinTunnel;
      }
      if (twinTunnel > 0 && sa > 0.1) {
        const ridge = Math.exp(-Math.pow((Math.abs(ca) - 0.56) * 4.2, 2));
        y += ridge * twinTunnel * 0.45;
      }

      const idx = i * cols + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y + yOff;
      positions[idx * 3 + 2] = z;
      uvs[idx * 2] = u * 2.0;
      uvs[idx * 2 + 1] = v * 2.4;
    }
  }

  for (let i = 0; i < ringCount - 1; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const a = i * cols + j;
      const b = (i + 1) * cols + j;
      const c = (i + 1) * cols + (j + 1);
      const d = i * cols + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildAirfoilSurfaceGeometry({
  span = 5.4,
  rootChord = 3.2,
  tipChord = 0.85,
  sweepZ = 2.6,
  dihedralY = 0.0,
  rootThickness = 0.28,
  tipThickness = 0.09,
  sideSign = 1,
  rootOffsetZ = 0,
}) {
  const sections = 5;
  const profilePts = [
    [0.0, 0.0],
    [0.08, 0.42],
    [0.28, 0.62],
    [0.58, 0.44],
    [0.88, 0.16],
    [1.0, 0.0],
    [0.85, -0.10],
    [0.52, -0.24],
    [0.22, -0.26],
    [0.06, -0.18],
    [0.0, 0.0],
  ];
  const pLen = profilePts.length;
  const positions = new Float32Array((sections + 1) * pLen * 3);
  const uvs = new Float32Array((sections + 1) * pLen * 2);
  const indices = [];

  for (let i = 0; i <= sections; i += 1) {
    const t = i / sections;
    const x = sideSign * t * span;
    const chord = rootChord + (tipChord - rootChord) * t;
    const thick = rootThickness + (tipThickness - rootThickness) * t;
    const leZ = rootOffsetZ + sweepZ * t;
    const yBase = dihedralY * t;

    for (let j = 0; j < pLen; j += 1) {
      const [pu, pv] = profilePts[j];
      const idx = i * pLen + j;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = yBase + pv * thick;
      positions[idx * 3 + 2] = leZ + pu * chord;
      uvs[idx * 2] = t;
      uvs[idx * 2 + 1] = pu;
    }
  }

  for (let i = 0; i < sections; i += 1) {
    for (let j = 0; j < pLen - 1; j += 1) {
      const a = i * pLen + j;
      const b = (i + 1) * pLen + j;
      const c = (i + 1) * pLen + (j + 1);
      const d = i * pLen + (j + 1);
      if (sideSign > 0) {
        indices.push(a, d, b);
        indices.push(b, d, c);
      } else {
        indices.push(a, b, d);
        indices.push(b, c, d);
      }
    }
  }

  const tipStart = sections * pLen;
  const tipCenterIdx = (sections + 1) * pLen;
  const extPos = new Float32Array(positions.length + 3);
  extPos.set(positions);
  extPos[tipCenterIdx * 3] = sideSign * (span + 0.06);
  extPos[tipCenterIdx * 3 + 1] = dihedralY;
  extPos[tipCenterIdx * 3 + 2] = rootOffsetZ + sweepZ + tipChord * 0.48;

  const extUvs = new Float32Array(uvs.length + 2);
  extUvs.set(uvs);
  extUvs[tipCenterIdx * 2] = 1;
  extUvs[tipCenterIdx * 2 + 1] = 0.5;

  for (let j = 0; j < pLen - 1; j += 1) {
    if (sideSign > 0) {
      indices.push(tipStart + j, tipCenterIdx, tipStart + j + 1);
    } else {
      indices.push(tipStart + j, tipStart + j + 1, tipCenterIdx);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(extPos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(extUvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildTailFinGeometry({
  height = 2.6,
  rootChord = 2.8,
  tipChord = 1.05,
  sweepZ = 1.45,
  thickness = 0.16,
  cantRad = 0.14,
  sideSign = 1,
}) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(rootChord, 0);
  shape.lineTo(sweepZ + tipChord, height);
  shape.lineTo(sweepZ, height);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.28,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -thickness * 0.5);
  geo.rotateY(-Math.PI * 0.5);
  geo.rotateZ(-sideSign * cantRad);

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (uv) {
    for (let i = 0; i < pos.count; i += 1) {
      const z = pos.getZ(i);
      const y = pos.getY(i);
      uv.setXY(i, clamp(z / Math.max(0.5, rootChord + sweepZ), 0, 1), clamp(y / height, 0, 1));
    }
    uv.needsUpdate = true;
  }
  geo.computeVertexNormals();
  return geo;
}

function buildSculptedCanopyGeometry(length = 4.2, width = 1.06, height = 0.78) {
  const stations = [
    { z: -length * 0.54, rx: 0.04, ryTop: 0.04, ryBot: 0.02, y: 0.0 },
    { z: -length * 0.36, rx: width * 0.38, ryTop: height * 0.58, ryBot: 0.06, y: 0.05 },
    { z: -length * 0.10, rx: width * 0.50, ryTop: height * 0.96, ryBot: 0.08, y: 0.06 },
    { z: length * 0.18, rx: width * 0.48, ryTop: height * 0.92, ryBot: 0.08, y: 0.05 },
    { z: length * 0.40, rx: width * 0.36, ryTop: height * 0.54, ryBot: 0.05, y: 0.04 },
    { z: length * 0.54, rx: 0.05, ryTop: 0.05, ryBot: 0.02, y: 0.02 },
  ];
  return buildLoftedFuselageGeometry(stations, 14);
}

function mergeStaticParts(parts) {
  let totalVerts = 0;
  let totalIdx = 0;
  const prepared = [];

  for (let i = 0; i < parts.length; i += 1) {
    const { geometry, matrix } = parts[i];
    if (!geometry || !geometry.attributes.position) continue;
    const g = geometry.clone();
    if (matrix) {
      g.applyMatrix4(matrix);
      if (matrix.determinant() < 0) {
        if (g.index) {
          const arr = g.index.array;
          for (let k = 0; k < arr.length; k += 3) {
            const tmp = arr[k + 1];
            arr[k + 1] = arr[k + 2];
            arr[k + 2] = tmp;
          }
          g.index.needsUpdate = true;
        } else {
          const pos = g.attributes.position;
          for (let k = 0; k < pos.count; k += 3) {
            const x1 = pos.getX(k + 1);
            const y1 = pos.getY(k + 1);
            const z1 = pos.getZ(k + 1);
            pos.setXYZ(k + 1, pos.getX(k + 2), pos.getY(k + 2), pos.getZ(k + 2));
            pos.setXYZ(k + 2, x1, y1, z1);
          }
          pos.needsUpdate = true;
        }
      }
      g.computeVertexNormals();
    } else if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    if (!g.attributes.uv) {
      const uvs = new Float32Array(g.attributes.position.count * 2);
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    }
    const vCount = g.attributes.position.count;
    const iCount = g.index ? g.index.count : vCount;
    prepared.push({ g, vCount, iCount });
    totalVerts += vCount;
    totalIdx += iCount;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIdx);

  let vOffset = 0;
  let iOffset = 0;
  for (let i = 0; i < prepared.length; i += 1) {
    const { g, vCount, iCount } = prepared[i];
    positions.set(g.attributes.position.array, vOffset * 3);
    normals.set(g.attributes.normal.array, vOffset * 3);
    uvs.set(g.attributes.uv.array, vOffset * 2);
    if (g.index) {
      const src = g.index.array;
      for (let k = 0; k < iCount; k += 1) {
        indices[iOffset + k] = src[k] + vOffset;
      }
    } else {
      for (let k = 0; k < vCount; k += 1) {
        indices[iOffset + k] = vOffset + k;
      }
    }
    vOffset += vCount;
    iOffset += iCount;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

function makeMat4(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'));
  m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz));
  return m;
}

const AFTERBURNER_VERT = `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const AFTERBURNER_FRAG = `
  uniform float uTime;
  uniform float uIntensity;
  uniform vec3 uOuterColor;
  uniform vec3 uCoreColor;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  void main() {
    vec3 V = normalize(vViewPos);
    vec3 N = normalize(vNormalView);
    float edge = pow(abs(dot(N, V)), 0.72);
    float along = clamp(vUv.y, 0.0, 1.0);
    float fadeTip = smoothstep(0.0, 0.22, along) * smoothstep(1.0, 0.14, along);
    float shock = 0.74 + 0.26 * sin((along * 18.0 - uTime * 34.0) * 1.4);
    float flicker = 0.88 + 0.12 * sin(uTime * 52.0 + along * 9.0);
    vec3 col = mix(uOuterColor, uCoreColor, smoothstep(0.25, 0.88, edge * (1.0 - along * 0.45)) * shock);
    float alpha = fadeTip * edge * clamp(uIntensity, 0.0, 1.6) * flicker;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col * (1.55 + uIntensity * 0.95), clamp(alpha, 0.0, 0.92));
  }
`;

function createAfterburnerCones(nozzlePositions, outerHex, coreHex) {
  const group = new THREE.Group();
  const outerGeo = new THREE.ConeGeometry(0.46, 5.2, 16, 1, true);
  outerGeo.translate(0, 2.6, 0);
  outerGeo.rotateX(Math.PI * 0.5);

  const coreGeo = new THREE.ConeGeometry(0.26, 3.1, 14, 1, true);
  coreGeo.translate(0, 1.55, 0);
  coreGeo.rotateX(Math.PI * 0.5);

  const outerMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.65 },
      uOuterColor: { value: new THREE.Color(outerHex) },
      uCoreColor: { value: new THREE.Color(coreHex) },
    },
    vertexShader: AFTERBURNER_VERT,
    fragmentShader: AFTERBURNER_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const coreMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.85 },
      uOuterColor: { value: new THREE.Color(coreHex) },
      uCoreColor: { value: new THREE.Color(0xffffff) },
    },
    vertexShader: AFTERBURNER_VERT,
    fragmentShader: AFTERBURNER_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const cones = [];
  for (let i = 0; i < nozzlePositions.length; i += 1) {
    const pos = nozzlePositions[i];
    const holder = new THREE.Group();
    holder.position.set(pos[0], pos[1], pos[2]);

    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    outerMesh.castShadow = false;
    outerMesh.receiveShadow = false;

    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.castShadow = false;
    coreMesh.receiveShadow = false;

    holder.add(outerMesh, coreMesh);
    group.add(holder);
    cones.push(holder);
  }

  return {
    group,
    beamCount: nozzlePositions.length * 2,
    update(time, throttle, afterburner, visible) {
      group.visible = Boolean(visible);
      if (!group.visible) return;
      const thrust = clamp(throttle, 0.08, 1.0);
      const abBoost = afterburner ? 1.0 : 0.0;
      const lenScale = 0.28 + thrust * 0.62 + abBoost * 1.15;
      const radScale = 0.72 + thrust * 0.22 + abBoost * 0.34;
      const intensity = 0.22 + thrust * 0.52 + abBoost * 0.92;
      outerMat.uniforms.uTime.value = time;
      outerMat.uniforms.uIntensity.value = intensity;
      coreMat.uniforms.uTime.value = time + 0.17;
      coreMat.uniforms.uIntensity.value = intensity * 1.15;
      for (let i = 0; i < cones.length; i += 1) {
        const pulse = 1 + Math.sin(time * 48 + i * 2.1) * 0.06;
        cones[i].scale.set(radScale, radScale, lenScale * pulse);
      }
    },
    dispose() {
      outerGeo.dispose();
      coreGeo.dispose();
      outerMat.dispose();
      coreMat.dispose();
    },
  };
}

function registerAirframeMat(mat, defaults) {
  _trackedAirframeMaterials.push({ mat, defaults });
  return mat;
}

export function setAircraftPbrState({ normals = true, roughness = true } = {}) {
  for (let i = 0; i < _trackedAirframeMaterials.length; i += 1) {
    const { mat, defaults } = _trackedAirframeMaterials[i];
    if (!mat) continue;
    if (mat.normalScale && defaults.normalScale) {
      mat.normalScale.set(
        normals ? defaults.normalScale.x : 0.0,
        normals ? defaults.normalScale.y : 0.0
      );
    }
    if (defaults.roughness !== undefined) {
      mat.roughness = roughness ? defaults.roughness : 0.9;
    }
    if (defaults.clearcoat !== undefined && 'clearcoat' in mat) {
      mat.clearcoat = roughness ? defaults.clearcoat : 0.0;
    }
    if (defaults.metalness !== undefined) {
      mat.metalness = roughness ? defaults.metalness : 0.08;
    }
  }
}

function createJetMaterials(jet) {
  const rivet = getSharedAirframePanelPBR();
  const bodyMat = registerAirframeMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: jet.palette.body,
      map: rivet.map,
      normalMap: rivet.normalMap,
      roughnessMap: rivet.roughnessMap,
      normalScale: new THREE.Vector2(0.72, 0.72),
      roughness: 0.28,
      metalness: 0.56,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.45,
    }),
    { normalScale: new THREE.Vector2(0.72, 0.72), roughness: 0.28, clearcoat: 1.0, metalness: 0.56 }
  );

  const spineMat = registerAirframeMat(
    createPhysicalAutoMaterial({
      kind: 'carbon',
      color: jet.palette.spine,
      normalMap: rivet.normalMap,
      roughnessMap: rivet.roughnessMap,
      normalScale: new THREE.Vector2(0.58, 0.58),
      roughness: 0.42,
      metalness: 0.34,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.2,
    }),
    { normalScale: new THREE.Vector2(0.58, 0.58), roughness: 0.42, clearcoat: 0.55, metalness: 0.34 }
  );

  const nozzleMat = registerAirframeMat(
    createPhysicalAutoMaterial({
      kind: 'chrome',
      color: jet.palette.nozzle,
      roughness: 0.22,
      metalness: 0.92,
      envMapIntensity: 1.65,
    }),
    { normalScale: new THREE.Vector2(0.14, 0.14), roughness: 0.22, metalness: 0.92 }
  );

  const tailMat = registerAirframeMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0xffffff,
      map: createTailMarkingTexture(jet),
      normalMap: rivet.normalMap,
      roughnessMap: rivet.roughnessMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.26,
      metalness: 0.44,
      clearcoat: 1.0,
      clearcoatRoughness: 0.11,
      envMapIntensity: 1.35,
    }),
    { normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.26, clearcoat: 1.0, metalness: 0.44 }
  );

  const canopyMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: jet.palette.canopy,
    roughness: 0.04,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    ior: 1.52,
    opacity: 0.72,
    envMapIntensity: 2.25,
    depthWrite: false,
  });

  return { bodyMat, spineMat, nozzleMat, tailMat, canopyMat, pbrSets: [rivet] };
}

function buildPilotAndCockpitInterior(accentHex) {
  const group = new THREE.Group();
  const tubMat = new THREE.MeshStandardMaterial({ color: 0x161c26, roughness: 0.86, metalness: 0.15 });
  const helmetMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: 0xe6ecf2,
    roughness: 0.18,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const visorMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: 0x09131d,
    roughness: 0.04,
    ior: 1.52,
    opacity: 0.92,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.35, metalness: 0.4 });

  const tub = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.34, 2.8), tubMat);
  tub.position.set(0, 0.56, -2.25);

  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.18), tubMat);
  seatBack.position.set(0, 0.86, -1.78);
  seatBack.rotation.x = -0.22;

  const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.22, 6, 10), tubMat);
  shoulders.rotation.z = Math.PI * 0.5;
  shoulders.position.set(0, 0.78, -2.12);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), helmetMat);
  helmet.position.set(0, 1.04, -2.14);
  helmet.scale.set(0.95, 1.02, 1.08);

  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.185, 12, 10, -Math.PI * 0.38, Math.PI * 0.76, Math.PI * 0.24, Math.PI * 0.44), visorMat);
  visor.position.set(0, 1.04, -2.18);
  visor.rotation.y = Math.PI * 0.5;

  const helmetStripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.32), stripeMat);
  helmetStripe.position.set(0, 1.15, -2.12);

  const sillMat = new THREE.MeshStandardMaterial({
    map: getSillStencilTexture(),
    roughness: 0.4,
    metalness: 0.2,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const sillGeo = new THREE.PlaneGeometry(1.48, 0.26);
  const sillL = new THREE.Mesh(sillGeo, sillMat);
  sillL.position.set(-0.62, 0.68, -2.35);
  sillL.rotation.y = -Math.PI * 0.5;
  const sillR = new THREE.Mesh(sillGeo, sillMat);
  sillR.position.set(0.62, 0.68, -2.35);
  sillR.rotation.y = Math.PI * 0.5;

  group.add(tub, seatBack, shoulders, helmet, visor, helmetStripe, sillL, sillR);
  return group;
}

function buildMissilePropGeometry() {
  const body = new THREE.CylinderGeometry(0.07, 0.07, 2.3, 10);
  body.rotateX(Math.PI * 0.5);
  const nose = new THREE.ConeGeometry(0.07, 0.36, 10);
  nose.rotateX(-Math.PI * 0.5);
  nose.translate(0, 0, -1.32);
  return mergeStaticParts([{ geometry: body }, { geometry: nose }]);
}

export function buildAircraftRig(jetId = 'f14-tomcat') {
  const jet = JET_BY_ID[jetId] || JETS[0];
  const root = new THREE.Group();
  root.name = `aircraft-${jet.id}`;

  const mats = createJetMaterials(jet);
  const bodyParts = [];
  const spineParts = [];
  const nozzleParts = [];
  const tailParts = [];

  let wingPivotL = null;
  let wingPivotR = null;
  let wingTipLocalL = new THREE.Vector3(-6.4, 0.08, 2.4);
  let wingTipLocalR = new THREE.Vector3(6.4, 0.08, 2.4);
  let nozzlePositions = [
    [-1.12, -0.06, 6.25],
    [1.12, -0.06, 6.25],
  ];
  let cockpitEyeLocal = new THREE.Vector3(0, 1.05, -2.45);
  let canopyPos = new THREE.Vector3(0, 0.62, -2.35);
  let canopyScale = new THREE.Vector3(1, 1, 1);

  if (jet.id === 'f14-tomcat') {
    const fuseGeo = buildLoftedFuselageGeometry([
      { z: -7.9, rx: 0.03, ryTop: 0.03, ryBot: 0.03, y: -0.04 },
      { z: -6.4, rx: 0.42, ryTop: 0.36, ryBot: 0.30, y: -0.02 },
      { z: -4.4, rx: 0.72, ryTop: 0.64, ryBot: 0.48, y: 0.02 },
      { z: -2.2, rx: 1.02, ryTop: 0.74, ryBot: 0.56, y: 0.05 },
      { z: -0.4, rx: 2.08, ryTop: 0.78, ryBot: 0.58, y: 0.04, twinTunnel: 0.32 },
      { z: 2.2, rx: 2.18, ryTop: 0.74, ryBot: 0.56, y: 0.02, twinTunnel: 0.44 },
      { z: 4.8, rx: 1.98, ryTop: 0.64, ryBot: 0.48, y: 0.0, twinTunnel: 0.52 },
      { z: 6.1, rx: 1.56, ryTop: 0.42, ryBot: 0.34, y: -0.02, twinTunnel: 0.46 },
    ], 20);
    bodyParts.push({ geometry: fuseGeo });

    const gloveL = buildAirfoilSurfaceGeometry({
      span: 1.45,
      rootChord: 4.8,
      tipChord: 2.6,
      sweepZ: 1.9,
      rootThickness: 0.44,
      tipThickness: 0.28,
      sideSign: -1,
      rootOffsetZ: -1.9,
    });
    const gloveR = buildAirfoilSurfaceGeometry({
      span: 1.45,
      rootChord: 4.8,
      tipChord: 2.6,
      sweepZ: 1.9,
      rootThickness: 0.44,
      tipThickness: 0.28,
      sideSign: 1,
      rootOffsetZ: -1.9,
    });
    bodyParts.push({ geometry: gloveL, matrix: makeMat4(-1.05, 0.04, 0) });
    bodyParts.push({ geometry: gloveR, matrix: makeMat4(1.05, 0.04, 0) });

    const intakeGeo = new THREE.BoxGeometry(0.95, 0.78, 3.6);
    bodyParts.push({ geometry: intakeGeo, matrix: makeMat4(-1.32, -0.22, -0.35, 0, 0.08, 0) });
    bodyParts.push({ geometry: intakeGeo, matrix: makeMat4(1.32, -0.22, -0.35, 0, -0.08, 0) });

    const intakeDark = new THREE.BoxGeometry(0.76, 0.56, 0.35);
    spineParts.push({ geometry: intakeDark, matrix: makeMat4(-1.34, -0.22, -2.05) });
    spineParts.push({ geometry: intakeDark, matrix: makeMat4(1.34, -0.22, -2.05) });

    const radome = new THREE.ConeGeometry(0.42, 1.85, 16);
    radome.rotateX(-Math.PI * 0.5);
    spineParts.push({ geometry: radome, matrix: makeMat4(0, -0.03, -7.12) });

    const stabL = buildAirfoilSurfaceGeometry({
      span: 2.65,
      rootChord: 1.95,
      tipChord: 0.65,
      sweepZ: 1.35,
      dihedralY: -0.14,
      rootThickness: 0.16,
      tipThickness: 0.07,
      sideSign: -1,
      rootOffsetZ: 3.9,
    });
    const stabR = buildAirfoilSurfaceGeometry({
      span: 2.65,
      rootChord: 1.95,
      tipChord: 0.65,
      sweepZ: 1.35,
      dihedralY: -0.14,
      rootThickness: 0.16,
      tipThickness: 0.07,
      sideSign: 1,
      rootOffsetZ: 3.9,
    });
    bodyParts.push({ geometry: stabL, matrix: makeMat4(-1.42, -0.04, 0) });
    bodyParts.push({ geometry: stabR, matrix: makeMat4(1.42, -0.04, 0) });

    const finL = buildTailFinGeometry({ height: 2.55, rootChord: 2.75, tipChord: 1.0, sweepZ: 1.38, cantRad: 0.14, sideSign: -1 });
    const finR = buildTailFinGeometry({ height: 2.55, rootChord: 2.75, tipChord: 1.0, sweepZ: 1.38, cantRad: 0.14, sideSign: 1 });
    tailParts.push({ geometry: finL, matrix: makeMat4(-1.38, 0.42, 3.1) });
    tailParts.push({ geometry: finR, matrix: makeMat4(1.38, 0.42, 3.1) });

    const ventralGeo = new THREE.BoxGeometry(0.08, 0.56, 2.2);
    spineParts.push({ geometry: ventralGeo, matrix: makeMat4(-1.26, -0.58, 4.35, 0, 0, 0.18) });
    spineParts.push({ geometry: ventralGeo, matrix: makeMat4(1.26, -0.58, 4.35, 0, 0, -0.18) });

    const nozzleRing = new THREE.CylinderGeometry(0.49, 0.56, 1.05, 16);
    nozzleRing.rotateX(Math.PI * 0.5);
    nozzleParts.push({ geometry: nozzleRing, matrix: makeMat4(-1.12, -0.06, 5.82) });
    nozzleParts.push({ geometry: nozzleRing, matrix: makeMat4(1.12, -0.06, 5.82) });

    const mslGeo = buildMissilePropGeometry();
    spineParts.push({ geometry: mslGeo, matrix: makeMat4(-1.92, -0.34, 0.1) });
    spineParts.push({ geometry: mslGeo, matrix: makeMat4(1.92, -0.34, 0.1) });

    wingPivotL = new THREE.Group();
    wingPivotL.position.set(-1.95, 0.12, 0.18);
    const wingGeoL = buildAirfoilSurfaceGeometry({
      span: 5.55,
      rootChord: 2.15,
      tipChord: 0.72,
      sweepZ: 1.25,
      dihedralY: -0.08,
      rootThickness: 0.24,
      tipThickness: 0.08,
      sideSign: -1,
      rootOffsetZ: -0.55,
    });
    const wingMeshL = new THREE.Mesh(wingGeoL, mats.bodyMat);
    wingMeshL.castShadow = true;
    wingMeshL.receiveShadow = true;
    wingPivotL.add(wingMeshL);

    wingPivotR = new THREE.Group();
    wingPivotR.position.set(1.95, 0.12, 0.18);
    const wingGeoR = buildAirfoilSurfaceGeometry({
      span: 5.55,
      rootChord: 2.15,
      tipChord: 0.72,
      sweepZ: 1.25,
      dihedralY: -0.08,
      rootThickness: 0.24,
      tipThickness: 0.08,
      sideSign: 1,
      rootOffsetZ: -0.55,
    });
    const wingMeshR = new THREE.Mesh(wingGeoR, mats.bodyMat);
    wingMeshR.castShadow = true;
    wingMeshR.receiveShadow = true;
    wingPivotR.add(wingMeshR);

    root.add(wingPivotL, wingPivotR);
    nozzlePositions = [
      [-1.12, -0.06, 6.28],
      [1.12, -0.06, 6.28],
    ];
  } else if (jet.id === 'f22-raptor') {
    const fuseGeo = buildLoftedFuselageGeometry([
      { z: -8.1, rx: 0.03, ryTop: 0.03, ryBot: 0.02, y: -0.02, chine: 0.85 },
      { z: -6.1, rx: 0.58, ryTop: 0.42, ryBot: 0.26, y: 0.0, chine: 0.88 },
      { z: -3.4, rx: 1.18, ryTop: 0.68, ryBot: 0.42, y: 0.02, chine: 0.85 },
      { z: -0.8, rx: 1.88, ryTop: 0.76, ryBot: 0.48, y: 0.02, chine: 0.82 },
      { z: 2.4, rx: 1.92, ryTop: 0.68, ryBot: 0.44, y: 0.0, chine: 0.78 },
      { z: 5.2, rx: 1.48, ryTop: 0.48, ryBot: 0.34, y: -0.02, chine: 0.72 },
      { z: 6.2, rx: 1.15, ryTop: 0.34, ryBot: 0.26, y: -0.02, chine: 0.7 },
    ], 18);
    bodyParts.push({ geometry: fuseGeo });

    const wingL = buildAirfoilSurfaceGeometry({
      span: 5.3,
      rootChord: 4.5,
      tipChord: 1.1,
      sweepZ: 2.75,
      rootThickness: 0.22,
      tipThickness: 0.07,
      sideSign: -1,
      rootOffsetZ: -1.1,
    });
    const wingR = buildAirfoilSurfaceGeometry({
      span: 5.3,
      rootChord: 4.5,
      tipChord: 1.1,
      sweepZ: 2.75,
      rootThickness: 0.22,
      tipThickness: 0.07,
      sideSign: 1,
      rootOffsetZ: -1.1,
    });
    bodyParts.push({ geometry: wingL, matrix: makeMat4(-1.35, 0.02, 0) });
    bodyParts.push({ geometry: wingR, matrix: makeMat4(1.35, 0.02, 0) });

    const stabL = buildAirfoilSurfaceGeometry({
      span: 2.4,
      rootChord: 2.1,
      tipChord: 0.7,
      sweepZ: 1.3,
      rootThickness: 0.14,
      tipThickness: 0.06,
      sideSign: -1,
      rootOffsetZ: 3.7,
    });
    const stabR = buildAirfoilSurfaceGeometry({
      span: 2.4,
      rootChord: 2.1,
      tipChord: 0.7,
      sweepZ: 1.3,
      rootThickness: 0.14,
      tipThickness: 0.06,
      sideSign: 1,
      rootOffsetZ: 3.7,
    });
    bodyParts.push({ geometry: stabL, matrix: makeMat4(-1.12, -0.02, 0) });
    bodyParts.push({ geometry: stabR, matrix: makeMat4(1.12, -0.02, 0) });

    const finL = buildTailFinGeometry({ height: 2.4, rootChord: 2.6, tipChord: 0.95, sweepZ: 1.55, cantRad: 0.44, sideSign: -1 });
    const finR = buildTailFinGeometry({ height: 2.4, rootChord: 2.6, tipChord: 0.95, sweepZ: 1.55, cantRad: 0.44, sideSign: 1 });
    tailParts.push({ geometry: finL, matrix: makeMat4(-1.05, 0.34, 3.0) });
    tailParts.push({ geometry: finR, matrix: makeMat4(1.05, 0.34, 3.0) });

    const nozzle2D = new THREE.BoxGeometry(0.86, 0.44, 0.95);
    nozzleParts.push({ geometry: nozzle2D, matrix: makeMat4(-0.62, -0.04, 5.95) });
    nozzleParts.push({ geometry: nozzle2D, matrix: makeMat4(0.62, -0.04, 5.95) });

    const radome = new THREE.ConeGeometry(0.56, 2.0, 4);
    radome.rotateY(Math.PI * 0.25);
    radome.rotateX(-Math.PI * 0.5);
    spineParts.push({ geometry: radome, matrix: makeMat4(0, -0.02, -7.1, 0, 0, 0, 1.0, 0.68, 1.0) });

    wingTipLocalL.set(-6.5, 0.04, 2.2);
    wingTipLocalR.set(6.5, 0.04, 2.2);
    nozzlePositions = [
      [-0.62, -0.04, 6.4],
      [0.62, -0.04, 6.4],
    ];
  } else if (jet.id === 'su35-flanker') {
    const fuseGeo = buildLoftedFuselageGeometry([
      { z: -8.6, rx: 0.03, ryTop: 0.03, ryBot: 0.03, y: -0.18 },
      { z: -6.8, rx: 0.44, ryTop: 0.40, ryBot: 0.34, y: -0.1 },
      { z: -4.2, rx: 0.78, ryTop: 0.74, ryBot: 0.50, y: 0.06 },
      { z: -1.4, rx: 1.56, ryTop: 0.82, ryBot: 0.56, y: 0.08 },
      { z: 1.8, rx: 1.98, ryTop: 0.72, ryBot: 0.54, y: 0.02, twinTunnel: 0.36 },
      { z: 4.8, rx: 1.72, ryTop: 0.56, ryBot: 0.44, y: 0.0, twinTunnel: 0.44 },
      { z: 6.4, rx: 1.38, ryTop: 0.36, ryBot: 0.30, y: -0.02, twinTunnel: 0.4 },
    ], 18);
    bodyParts.push({ geometry: fuseGeo });

    const sting = new THREE.ConeGeometry(0.28, 2.4, 12);
    sting.rotateX(Math.PI * 0.5);
    spineParts.push({ geometry: sting, matrix: makeMat4(0, 0.06, 6.9) });

    const wingL = buildAirfoilSurfaceGeometry({
      span: 5.8,
      rootChord: 4.3,
      tipChord: 0.85,
      sweepZ: 3.15,
      dihedralY: -0.06,
      rootThickness: 0.24,
      tipThickness: 0.07,
      sideSign: -1,
      rootOffsetZ: -1.0,
    });
    const wingR = buildAirfoilSurfaceGeometry({
      span: 5.8,
      rootChord: 4.3,
      tipChord: 0.85,
      sweepZ: 3.15,
      dihedralY: -0.06,
      rootThickness: 0.24,
      tipThickness: 0.07,
      sideSign: 1,
      rootOffsetZ: -1.0,
    });
    bodyParts.push({ geometry: wingL, matrix: makeMat4(-1.28, 0.04, 0) });
    bodyParts.push({ geometry: wingR, matrix: makeMat4(1.28, 0.04, 0) });

    const stabL = buildAirfoilSurfaceGeometry({
      span: 2.75,
      rootChord: 1.9,
      tipChord: 0.65,
      sweepZ: 1.3,
      rootThickness: 0.14,
      tipThickness: 0.06,
      sideSign: -1,
      rootOffsetZ: 4.0,
    });
    const stabR = buildAirfoilSurfaceGeometry({
      span: 2.75,
      rootChord: 1.9,
      tipChord: 0.65,
      sweepZ: 1.3,
      rootThickness: 0.14,
      tipThickness: 0.06,
      sideSign: 1,
      rootOffsetZ: 4.0,
    });
    bodyParts.push({ geometry: stabL, matrix: makeMat4(-1.35, -0.06, 0) });
    bodyParts.push({ geometry: stabR, matrix: makeMat4(1.35, -0.06, 0) });

    const finL = buildTailFinGeometry({ height: 2.75, rootChord: 2.55, tipChord: 0.92, sweepZ: 1.4, cantRad: 0.06, sideSign: -1 });
    const finR = buildTailFinGeometry({ height: 2.75, rootChord: 2.55, tipChord: 0.92, sweepZ: 1.4, cantRad: 0.06, sideSign: 1 });
    tailParts.push({ geometry: finL, matrix: makeMat4(-1.36, 0.36, 3.25) });
    tailParts.push({ geometry: finR, matrix: makeMat4(1.36, 0.36, 3.25) });

    const nozzleRing = new THREE.CylinderGeometry(0.45, 0.52, 1.15, 16);
    nozzleRing.rotateX(Math.PI * 0.5);
    nozzleParts.push({ geometry: nozzleRing, matrix: makeMat4(-0.98, -0.06, 6.08) });
    nozzleParts.push({ geometry: nozzleRing, matrix: makeMat4(0.98, -0.06, 6.08) });

    wingTipLocalL.set(-7.0, 0.02, 2.5);
    wingTipLocalR.set(7.0, 0.02, 2.5);
    nozzlePositions = [
      [-0.98, -0.06, 6.6],
      [0.98, -0.06, 6.6],
    ];
  } else {
    const fuseGeo = buildLoftedFuselageGeometry([
      { z: -7.1, rx: 0.14, ryTop: 0.14, ryBot: 0.14, y: -0.04 },
      { z: -5.6, rx: 0.62, ryTop: 0.60, ryBot: 0.52, y: 0.0 },
      { z: -2.8, rx: 0.86, ryTop: 0.78, ryBot: 0.64, y: 0.02 },
      { z: 0.8, rx: 0.84, ryTop: 0.74, ryBot: 0.62, y: 0.02 },
      { z: 4.2, rx: 0.64, ryTop: 0.58, ryBot: 0.46, y: 0.06 },
      { z: 6.2, rx: 0.34, ryTop: 0.34, ryBot: 0.28, y: 0.12 },
    ], 16);
    bodyParts.push({ geometry: fuseGeo });

    const gunBarrel = new THREE.CylinderGeometry(0.14, 0.16, 1.85, 10);
    gunBarrel.rotateX(Math.PI * 0.5);
    nozzleParts.push({ geometry: gunBarrel, matrix: makeMat4(-0.14, -0.34, -7.25) });

    const wingL = buildAirfoilSurfaceGeometry({
      span: 6.8,
      rootChord: 2.65,
      tipChord: 1.72,
      sweepZ: 0.32,
      dihedralY: 0.36,
      rootThickness: 0.34,
      tipThickness: 0.18,
      sideSign: -1,
      rootOffsetZ: -1.3,
    });
    const wingR = buildAirfoilSurfaceGeometry({
      span: 6.8,
      rootChord: 2.65,
      tipChord: 1.72,
      sweepZ: 0.32,
      dihedralY: 0.36,
      rootThickness: 0.34,
      tipThickness: 0.18,
      sideSign: 1,
      rootOffsetZ: -1.3,
    });
    bodyParts.push({ geometry: wingL, matrix: makeMat4(-0.74, -0.18, 0) });
    bodyParts.push({ geometry: wingR, matrix: makeMat4(0.74, -0.18, 0) });

    const podGeo = new THREE.CylinderGeometry(0.62, 0.56, 3.1, 16);
    podGeo.rotateX(Math.PI * 0.5);
    bodyParts.push({ geometry: podGeo, matrix: makeMat4(-1.26, 0.72, 2.35) });
    bodyParts.push({ geometry: podGeo, matrix: makeMat4(1.26, 0.72, 2.35) });

    const pylon = new THREE.BoxGeometry(0.95, 0.24, 1.55);
    spineParts.push({ geometry: pylon, matrix: makeMat4(-0.72, 0.56, 2.35, 0, 0, -0.25) });
    spineParts.push({ geometry: pylon, matrix: makeMat4(0.72, 0.56, 2.35, 0, 0, 0.25) });

    const hTail = buildAirfoilSurfaceGeometry({
      span: 2.8,
      rootChord: 1.35,
      tipChord: 1.15,
      sweepZ: 0.15,
      rootThickness: 0.16,
      tipThickness: 0.12,
      sideSign: 1,
      rootOffsetZ: 4.9,
    });
    const hTailL = buildAirfoilSurfaceGeometry({
      span: 2.8,
      rootChord: 1.35,
      tipChord: 1.15,
      sweepZ: 0.15,
      rootThickness: 0.16,
      tipThickness: 0.12,
      sideSign: -1,
      rootOffsetZ: 4.9,
    });
    bodyParts.push({ geometry: hTail, matrix: makeMat4(0.15, 0.26, 0) });
    bodyParts.push({ geometry: hTailL, matrix: makeMat4(-0.15, 0.26, 0) });

    const finL = buildTailFinGeometry({ height: 2.15, rootChord: 1.55, tipChord: 1.05, sweepZ: 0.35, cantRad: 0.0, sideSign: -1 });
    const finR = buildTailFinGeometry({ height: 2.15, rootChord: 1.55, tipChord: 1.05, sweepZ: 0.35, cantRad: 0.0, sideSign: 1 });
    tailParts.push({ geometry: finL, matrix: makeMat4(-2.82, -0.22, 4.85) });
    tailParts.push({ geometry: finR, matrix: makeMat4(2.82, -0.22, 4.85) });

    const nozzleRing = new THREE.CylinderGeometry(0.46, 0.54, 0.65, 16);
    nozzleRing.rotateX(Math.PI * 0.5);
    nozzleParts.push({ geometry: nozzleRing, matrix: makeMat4(-1.26, 0.72, 3.92) });
    nozzleParts.push({ geometry: nozzleRing, matrix: makeMat4(1.26, 0.72, 3.92) });

    wingTipLocalL.set(-7.5, 0.18, -0.2);
    wingTipLocalR.set(7.5, 0.18, -0.2);
    nozzlePositions = [
      [-1.26, 0.72, 4.25],
      [1.26, 0.72, 4.25],
    ];
    canopyPos.set(0, 0.66, -2.6);
  }

  const bodyMesh = new THREE.Mesh(mergeStaticParts(bodyParts), mats.bodyMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;

  const spineMesh = new THREE.Mesh(mergeStaticParts(spineParts), mats.spineMat);
  spineMesh.castShadow = true;
  spineMesh.receiveShadow = true;

  const nozzleMesh = new THREE.Mesh(mergeStaticParts(nozzleParts), mats.nozzleMat);
  nozzleMesh.castShadow = true;
  nozzleMesh.receiveShadow = true;

  const tailMesh = new THREE.Mesh(mergeStaticParts(tailParts), mats.tailMat);
  tailMesh.castShadow = true;
  tailMesh.receiveShadow = true;

  const canopyGeo = buildSculptedCanopyGeometry(4.1, 1.04, 0.76);
  const canopyMesh = new THREE.Mesh(canopyGeo, mats.canopyMat);
  canopyMesh.position.copy(canopyPos);
  canopyMesh.scale.copy(canopyScale);
  canopyMesh.castShadow = false;
  canopyMesh.receiveShadow = false;

  const interiorGroup = buildPilotAndCockpitInterior(jet.palette.accent);
  const afterburners = createAfterburnerCones(
    nozzlePositions,
    jet.palette.flameOuter,
    jet.palette.flameCore
  );

  const contactAo = createGroundedContactAo({
    wheels: 0,
    width: 11.5,
    length: 14.5,
    opacity: 0.45,
  });
  contactAo.group.position.set(0, -1.65, 0.2);
  contactAo.setVisible(false);

  root.add(bodyMesh, spineMesh, nozzleMesh, tailMesh, canopyMesh, interiorGroup, afterburners.group, contactAo.group);

  let shadowCasterCount = 0;
  root.traverse((obj) => {
    if (obj.isMesh && obj.castShadow) shadowCasterCount += 1;
  });

  const _tipL = new THREE.Vector3();
  const _tipR = new THREE.Vector3();

  function setWingSweep(sweepDeg) {
    if (!wingPivotL || !wingPivotR) return;
    const clamped = clamp(sweepDeg, jet.flight.minSweepDeg, jet.flight.maxSweepDeg);
    const deltaRad = THREE.MathUtils.degToRad(clamped - 20);
    wingPivotL.rotation.y = deltaRad;
    wingPivotR.rotation.y = -deltaRad;
  }

  function getWingTipWorldPositions(outL, outR) {
    if (wingPivotL && wingPivotR) {
      _tipL.set(-5.5, 0.0, 0.85);
      _tipR.set(5.5, 0.0, 0.85);
      wingPivotL.localToWorld(outL.copy(_tipL));
      wingPivotR.localToWorld(outR.copy(_tipR));
    } else {
      root.localToWorld(outL.copy(wingTipLocalL));
      root.localToWorld(outR.copy(wingTipLocalR));
    }
  }

  function setShadowsEnabled(on) {
    const val = Boolean(on);
    bodyMesh.castShadow = val;
    spineMesh.castShadow = val;
    nozzleMesh.castShadow = val;
    tailMesh.castShadow = val;
    if (wingPivotL) wingPivotL.children[0].castShadow = val;
    if (wingPivotR) wingPivotR.children[0].castShadow = val;
  }

  function updateVisuals({ time = 0, throttle = 0.55, afterburner = false, sweepDeg = 20, particlesOn = true, nearGround = false, shadowsOn = true }) {
    setWingSweep(sweepDeg);
    afterburners.update(time, throttle, afterburner, particlesOn);
    contactAo.setVisible(Boolean(nearGround && shadowsOn));
  }

  function getRealismStats() {
    return {
      normalMaps: 3,
      roughnessMaps: 3,
      volumetricBeams: afterburners.beamCount,
      shadowCasters: shadowCasterCount,
    };
  }

  return {
    jet,
    root,
    cockpitEyeLocal,
    afterburners,
    contactAo,
    pbrSets: mats.pbrSets,
    shadowCasterCount,
    setWingSweep,
    getWingTipWorldPositions,
    setShadowsEnabled,
    updateVisuals,
    getRealismStats,
  };
}

let _enemySharedGeo = null;
let _enemySharedMats = null;

function getEnemySharedAssets() {
  if (_enemySharedGeo && _enemySharedMats) {
    return { geo: _enemySharedGeo, mats: _enemySharedMats };
  }
  const rivet = getSharedAirframePanelPBR();
  const fuse = buildLoftedFuselageGeometry([
    { z: -6.8, rx: 0.03, ryTop: 0.03, ryBot: 0.03, y: 0 },
    { z: -4.8, rx: 0.52, ryTop: 0.46, ryBot: 0.36, y: 0.02 },
    { z: -1.6, rx: 1.05, ryTop: 0.68, ryBot: 0.48, y: 0.04 },
    { z: 1.6, rx: 1.48, ryTop: 0.62, ryBot: 0.44, y: 0.02, twinTunnel: 0.28 },
    { z: 4.9, rx: 1.15, ryTop: 0.42, ryBot: 0.32, y: 0, twinTunnel: 0.34 },
  ], 14);
  const wL = buildAirfoilSurfaceGeometry({
    span: 4.6,
    rootChord: 3.6,
    tipChord: 0.78,
    sweepZ: 2.55,
    rootThickness: 0.2,
    tipThickness: 0.06,
    sideSign: -1,
    rootOffsetZ: -0.9,
  });
  const wR = buildAirfoilSurfaceGeometry({
    span: 4.6,
    rootChord: 3.6,
    tipChord: 0.78,
    sweepZ: 2.55,
    rootThickness: 0.2,
    tipThickness: 0.06,
    sideSign: 1,
    rootOffsetZ: -0.9,
  });
  const fL = buildTailFinGeometry({ height: 2.05, rootChord: 2.1, tipChord: 0.75, sweepZ: 1.1, cantRad: 0.14, sideSign: -1 });
  const fR = buildTailFinGeometry({ height: 2.05, rootChord: 2.1, tipChord: 0.75, sweepZ: 1.1, cantRad: 0.14, sideSign: 1 });

  const bodyGeo = mergeStaticParts([
    { geometry: fuse },
    { geometry: wL, matrix: makeMat4(-1.05, 0.02, 0) },
    { geometry: wR, matrix: makeMat4(1.05, 0.02, 0) },
    { geometry: fL, matrix: makeMat4(-1.02, 0.34, 2.75) },
    { geometry: fR, matrix: makeMat4(1.02, 0.34, 2.75) },
  ]);

  const canopyGeo = buildSculptedCanopyGeometry(3.2, 0.86, 0.62);
  const flameGeo = new THREE.ConeGeometry(0.32, 3.4, 10, 1, true);
  flameGeo.translate(0, 1.7, 0);
  flameGeo.rotateX(Math.PI * 0.5);

  const banditMat = registerAirframeMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0x3b414c,
      normalMap: rivet.normalMap,
      roughnessMap: rivet.roughnessMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.34,
      metalness: 0.45,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
    }),
    { normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.34, clearcoat: 0.85, metalness: 0.45 }
  );

  const aceMat = registerAirframeMat(
    createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0x7a2429,
      normalMap: rivet.normalMap,
      roughnessMap: rivet.roughnessMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.28,
      metalness: 0.5,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
    }),
    { normalScale: new THREE.Vector2(0.55, 0.55), roughness: 0.28, clearcoat: 1.0, metalness: 0.5 }
  );

  const canopyMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: 0x160b0b,
    roughness: 0.05,
    ior: 1.52,
    opacity: 0.78,
  });

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xff7b24,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  _enemySharedGeo = { bodyGeo, canopyGeo, flameGeo };
  _enemySharedMats = { banditMat, aceMat, canopyMat, flameMat };
  return { geo: _enemySharedGeo, mats: _enemySharedMats };
}

export function buildEnemyJetRig(isAce = false) {
  const { geo, mats } = getEnemySharedAssets();
  const root = new THREE.Group();
  const body = new THREE.Mesh(geo.bodyGeo, isAce ? mats.aceMat : mats.banditMat);
  body.castShadow = false;
  body.receiveShadow = true;

  const canopy = new THREE.Mesh(geo.canopyGeo, mats.canopyMat);
  canopy.position.set(0, 0.52, -1.9);

  const flameL = new THREE.Mesh(geo.flameGeo, mats.flameMat);
  flameL.position.set(-0.62, -0.04, 5.05);
  const flameR = new THREE.Mesh(geo.flameGeo, mats.flameMat);
  flameR.position.set(0.62, -0.04, 5.05);

  root.add(body, canopy, flameL, flameR);
  return { root, body, flameL, flameR };
}

export function buildCockpitRig() {
  const root = new THREE.Group();
  root.name = 'fighter-3d-cockpit';
  root.visible = false;

  const matteCowlMat = new THREE.MeshStandardMaterial({
    color: 0x141820,
    roughness: 0.9,
    metalness: 0.08,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1a202b,
    roughness: 0.72,
    metalness: 0.32,
  });
  const metalMat = createPhysicalAutoMaterial({
    kind: 'chrome',
    color: 0x465164,
    roughness: 0.34,
    metalness: 0.82,
  });
  const dashTex = getCockpitDashTexture();
  const dashMat = new THREE.MeshStandardMaterial({
    map: dashTex,
    emissive: new THREE.Color(0xffc978),
    emissiveMap: dashTex,
    emissiveIntensity: 0.58,
    roughness: 0.72,
    metalness: 0.14,
  });
  const combinerMat = new THREE.MeshPhysicalMaterial({
    color: 0x38ff8c,
    emissive: 0x10b981,
    emissiveIntensity: 0.14,
    roughness: 0.06,
    metalness: 0.05,
    transparent: true,
    opacity: 0.045,
    clearcoat: 0.5,
    ior: 1.52,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const glareLip = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.042, 0.34), matteCowlMat);
  glareLip.position.set(0, -0.235, -0.84);
  glareLip.rotation.x = 0.22;

  const cowlHood = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.32, 0.26, 20, 1, true, -Math.PI * 0.42, Math.PI * 0.84),
    matteCowlMat
  );
  cowlHood.rotation.set(Math.PI * 0.5, 0, Math.PI);
  cowlHood.scale.set(1.22, 1.0, 0.26);
  cowlHood.position.set(0, -0.23, -0.86);

  const dashPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.38), dashMat);
  dashPanel.position.set(0, -0.43, -0.78);
  dashPanel.rotation.x = -0.06;

  const dashBacking = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.42, 0.14), matteCowlMat);
  dashBacking.position.set(0, -0.44, -0.86);

  const sillL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 1.15), matteCowlMat);
  sillL.position.set(-0.92, -0.42, -0.45);
  const sillR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 1.15), matteCowlMat);
  sillR.position.set(0.92, -0.42, -0.45);

  const adiBezel = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.009, 10, 24), metalMat);
  adiBezel.position.set(-0.273, -0.398, -0.768);
  const attitudeBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.062, 16, 12),
    new THREE.MeshStandardMaterial({
      map: getAttitudeHorizonTexture(),
      emissive: new THREE.Color(0x6bb8f5),
      emissiveMap: getAttitudeHorizonTexture(),
      emissiveIntensity: 0.45,
      roughness: 0.38,
    })
  );
  attitudeBall.position.set(-0.273, -0.398, -0.79);

  const bowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.92, -0.32, -0.78),
    new THREE.Vector3(-0.84, 0.12, -0.76),
    new THREE.Vector3(-0.62, 0.49, -0.72),
    new THREE.Vector3(0.0, 0.62, -0.68),
    new THREE.Vector3(0.62, 0.49, -0.72),
    new THREE.Vector3(0.84, 0.12, -0.76),
    new THREE.Vector3(0.92, -0.32, -0.78),
  ]);
  const canopyArch = new THREE.Mesh(new THREE.TubeGeometry(bowCurve, 32, 0.026, 10, false), frameMat);

  const rearStrutCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.88, -0.30, -0.62),
    new THREE.Vector3(-0.76, 0.22, -0.58),
    new THREE.Vector3(-0.56, 0.56, -0.56),
  ]);
  const rearStrutCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.88, -0.30, -0.62),
    new THREE.Vector3(0.76, 0.22, -0.58),
    new THREE.Vector3(0.56, 0.56, -0.56),
  ]);
  const sideStrutL = new THREE.Mesh(new THREE.TubeGeometry(rearStrutCurveL, 16, 0.018, 8, false), frameMat);
  const sideStrutR = new THREE.Mesh(new THREE.TubeGeometry(rearStrutCurveR, 16, 0.018, 8, false), frameMat);

  const combinerGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.70, 0.32), combinerMat);
  combinerGlass.position.set(0, -0.02, -0.82);
  combinerGlass.rotation.x = -0.18;

  const hudPostGeo = new THREE.BoxGeometry(0.011, 0.16, 0.014);
  const hudPostL = new THREE.Mesh(hudPostGeo, metalMat);
  hudPostL.position.set(-0.355, -0.155, -0.82);
  hudPostL.rotation.x = -0.18;
  const hudPostR = new THREE.Mesh(hudPostGeo, metalMat);
  hudPostR.position.set(0.355, -0.155, -0.82);
  hudPostR.rotation.x = -0.18;

  const stickPivot = new THREE.Group();
  stickPivot.position.set(0.0, -0.74, -0.62);
  const stickShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.26, 10), metalMat);
  stickShaft.position.set(0, 0.13, 0);
  const stickGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.02, 0.11, 10), matteCowlMat);
  stickGrip.position.set(0, 0.26, 0.01);
  stickGrip.rotation.x = -0.14;
  const stickCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.016, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3, emissive: 0x991b1b, emissiveIntensity: 0.45 })
  );
  stickCap.position.set(0, 0.31, 0.0);
  stickPivot.add(stickShaft, stickGrip, stickCap);

  const throttlePivot = new THREE.Group();
  throttlePivot.position.set(-0.68, -0.52, -0.52);
  const thArm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.13, 0.03), metalMat);
  thArm.position.set(0, 0.06, 0);
  const thGrip = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.045, 0.07), matteCowlMat);
  thGrip.position.set(0, 0.125, 0);
  throttlePivot.add(thArm, thGrip);

  root.add(
    glareLip,
    cowlHood,
    dashPanel,
    dashBacking,
    sillL,
    sillR,
    adiBezel,
    attitudeBall,
    canopyArch,
    sideStrutL,
    sideStrutR,
    combinerGlass,
    hudPostL,
    hudPostR,
    stickPivot,
    throttlePivot
  );

  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
      obj.frustumCulled = false;
    }
  });

  function update({ pitchInput = 0, rollInput = 0, pitchDeg = 0, rollDeg = 0, throttle = 0.5, afterburner = false }) {
    stickPivot.rotation.x = -clamp(pitchInput, -1, 1) * 0.24;
    stickPivot.rotation.z = -clamp(rollInput, -1, 1) * 0.28;
    const thrNorm = clamp(throttle + (afterburner ? 0.25 : 0), 0, 1.25);
    throttlePivot.rotation.x = -0.35 - thrNorm * 0.48;
    attitudeBall.rotation.z = THREE.MathUtils.degToRad(clamp(rollDeg, -180, 180));
    attitudeBall.rotation.x = THREE.MathUtils.degToRad(clamp(pitchDeg, -65, 65));
  }

  return { root, update };
}
