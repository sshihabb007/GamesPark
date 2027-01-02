import {
  THREE,
  createGaussianSobelPBR,
  createPhysicalAutoMaterial,
  createGroundedContactAo,
  createEmissiveHalo,
} from '../../../js/three-realism-suite.js';

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';
const TAU = Math.PI * 2;

const SKIN_TONES = Object.freeze([0xf1c29b, 0xddb086, 0xb97c52, 0x875436]);
const HAIR_COLORS = Object.freeze([0x241914, 0x4b2f1c, 0x8a5b2c, 0x1b1715]);

const TEAM_KITS = Object.freeze({
  home: Object.freeze({
    jersey: 0x0f9d8e,
    trim: 0xf4efe1,
    shorts: 0x1c344d,
    socks: 0x0d7c70,
    cleats: 0x1b2028,
    accent: 0xffd84d,
  }),
  away: Object.freeze({
    jersey: 0xe0483e,
    trim: 0xf8f3eb,
    shorts: 0xeae5d9,
    socks: 0xc2352c,
    cleats: 0x1a1e26,
    accent: 0x38e8ff,
  }),
  homeGk: Object.freeze({
    jersey: 0xe6a825,
    trim: 0x26221b,
    shorts: 0x262a33,
    socks: 0xd4961a,
    cleats: 0x181b22,
    gloves: 0xf5f7fa,
  }),
  awayGk: Object.freeze({
    jersey: 0x6d48c7,
    trim: 0xf2edff,
    shorts: 0x222632,
    socks: 0x5737a8,
    cleats: 0x181b22,
    gloves: 0xf5f7fa,
  }),
});

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mergeGeos(list, disposeInputs = true) {
  let totalV = 0;
  let totalI = 0;
  const valid = [];
  for (let i = 0; i < list.length; i += 1) {
    const g = list[i];
    if (!g || !g.attributes || !g.attributes.position) continue;
    if (!g.attributes.normal) g.computeVertexNormals();
    const vc = g.attributes.position.count;
    const ic = g.index ? g.index.count : vc;
    valid.push({ g, vc, ic });
    totalV += vc;
    totalI += ic;
  }
  const pos = new Float32Array(totalV * 3);
  const norm = new Float32Array(totalV * 3);
  const uv = new Float32Array(totalV * 2);
  const idx = new (totalV > 65535 ? Uint32Array : Uint16Array)(totalI);
  let vOff = 0;
  let iOff = 0;
  for (let k = 0; k < valid.length; k += 1) {
    const { g, vc, ic } = valid[k];
    const pa = g.attributes.position;
    const na = g.attributes.normal;
    const ua = g.attributes.uv;
    for (let v = 0; v < vc; v += 1) {
      const p3 = (vOff + v) * 3;
      const u2 = (vOff + v) * 2;
      pos[p3] = pa.getX(v);
      pos[p3 + 1] = pa.getY(v);
      pos[p3 + 2] = pa.getZ(v);
      norm[p3] = na ? na.getX(v) : 0;
      norm[p3 + 1] = na ? na.getY(v) : 1;
      norm[p3 + 2] = na ? na.getZ(v) : 0;
      uv[u2] = ua ? ua.getX(v) : 0;
      uv[u2 + 1] = ua ? ua.getY(v) : 0;
    }
    if (g.index) {
      const a = g.index.array;
      for (let j = 0; j < ic; j += 1) idx[iOff + j] = a[j] + vOff;
    } else {
      for (let j = 0; j < vc; j += 1) idx[iOff + j] = vOff + j;
    }
    vOff += vc;
    iOff += ic;
    if (disposeInputs) g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

function mergeColoredGeos(parts, disposeInputs = true) {
  let totalV = 0;
  let totalI = 0;
  const valid = [];
  const tmpC = new THREE.Color();
  for (let i = 0; i < parts.length; i += 1) {
    const entry = parts[i];
    if (!entry || !entry.geo || !entry.geo.attributes || !entry.geo.attributes.position) continue;
    const g = entry.geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    const vc = g.attributes.position.count;
    const ic = g.index ? g.index.count : vc;
    tmpC.setHex(entry.color !== undefined ? entry.color : 0xffffff);
    valid.push({ g, vc, ic, r: tmpC.r, gr: tmpC.g, b: tmpC.b });
    totalV += vc;
    totalI += ic;
  }
  const pos = new Float32Array(totalV * 3);
  const norm = new Float32Array(totalV * 3);
  const uv = new Float32Array(totalV * 2);
  const col = new Float32Array(totalV * 3);
  const idx = new (totalV > 65535 ? Uint32Array : Uint16Array)(totalI);
  let vOff = 0;
  let iOff = 0;
  for (let k = 0; k < valid.length; k += 1) {
    const { g, vc, ic, r, gr, b } = valid[k];
    const pa = g.attributes.position;
    const na = g.attributes.normal;
    const ua = g.attributes.uv;
    for (let v = 0; v < vc; v += 1) {
      const p3 = (vOff + v) * 3;
      const u2 = (vOff + v) * 2;
      pos[p3] = pa.getX(v);
      pos[p3 + 1] = pa.getY(v);
      pos[p3 + 2] = pa.getZ(v);
      norm[p3] = na ? na.getX(v) : 0;
      norm[p3 + 1] = na ? na.getY(v) : 1;
      norm[p3 + 2] = na ? na.getZ(v) : 0;
      uv[u2] = ua ? ua.getX(v) : 0;
      uv[u2 + 1] = ua ? ua.getY(v) : 0;
      col[p3] = r;
      col[p3 + 1] = gr;
      col[p3 + 2] = b;
    }
    if (g.index) {
      const a = g.index.array;
      for (let j = 0; j < ic; j += 1) idx[iOff + j] = a[j] + vOff;
    } else {
      for (let j = 0; j < vc; j += 1) idx[iOff + j] = vOff + j;
    }
    vOff += vc;
    iOff += ic;
    if (disposeInputs) g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

function createSculptedTorsoGeometry() {
  const rings = 9;
  const segs = 16;
  const H = 0.48;
  const verts = [];
  const uvs = [];
  const indices = [];

  for (let r = 0; r <= rings; r += 1) {
    const t = r / rings;
    const y = t * H;
    let rx;
    let rz;
    if (t < 0.18) {
      rx = lerp(0.145, 0.15, t / 0.18);
      rz = lerp(0.105, 0.108, t / 0.18);
    } else if (t < 0.78) {
      const k = (t - 0.18) / 0.6;
      rx = lerp(0.15, 0.198, Math.pow(k, 0.8));
      rz = lerp(0.108, 0.124, Math.sin(k * Math.PI * 0.75));
    } else {
      const k = (t - 0.78) / 0.22;
      rx = lerp(0.195, 0.08, Math.pow(k, 1.3));
      rz = lerp(0.118, 0.078, Math.pow(k, 1.25));
    }

    for (let s = 0; s <= segs; s += 1) {
      const u = s / segs;
      const a = u * TAU;
      const cx = Math.cos(a);
      const sz = Math.sin(a);
      const chest = sz > 0 ? 1 + sz * Math.sin(t * Math.PI) * 0.1 : 1;
      verts.push(cx * rx, y, sz * rz * chest);
      uvs.push(u, t);
    }
  }

  const stride = segs + 1;
  for (let r = 0; r < rings; r += 1) {
    for (let s = 0; s < segs; s += 1) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function createTaperedLimbGeometry(length, rTop, rMid, rBot, radialSegs = 10) {
  const pts = [
    new THREE.Vector2(0.002, 0),
    new THREE.Vector2(rTop * 0.9, -length * 0.05),
    new THREE.Vector2(rTop, -length * 0.18),
    new THREE.Vector2(rMid, -length * 0.52),
    new THREE.Vector2(lerp(rMid, rBot, 0.58), -length * 0.8),
    new THREE.Vector2(rBot, -length * 0.94),
    new THREE.Vector2(rBot * 0.72, -length),
    new THREE.Vector2(0.002, -length),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.computeVertexNormals();
  return geo;
}

function createSculptedHeadGeometry() {
  const geo = new THREE.SphereGeometry(0.132, 18, 14);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    x *= 0.9;
    y *= 1.07;
    if (y < -0.02) {
      const jawT = clamp((-y - 0.02) / 0.12, 0, 1);
      x *= 1 - jawT * 0.24;
      if (z > 0) z += jawT * 0.012;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createCleatGeometry() {
  const geo = new THREE.CapsuleGeometry(0.044, 0.115, 5, 10);
  geo.rotateX(Math.PI * 0.5);
  geo.scale(1.04, 0.78, 1.08);
  geo.translate(0, -0.024, 0.042);
  return geo;
}

function createMergedHairGeometry(style, hairHex, capHex) {
  const parts = [];
  const crown = new THREE.SphereGeometry(0.139, 14, 10, 0, TAU, 0, Math.PI * 0.62);
  crown.scale(0.94, 1.04, 0.98);
  crown.translate(0, 0.018, -0.008);
  parts.push({ geo: crown, color: hairHex });

  if (style === 'spiky') {
    const offsets = [
      [0, 0.145, 0.02, 0.25, 0],
      [-0.045, 0.135, 0.03, 0.22, 0.35],
      [0.045, 0.135, 0.03, 0.22, -0.35],
      [0, 0.132, -0.045, -0.32, 0],
      [-0.055, 0.115, -0.03, -0.18, 0.48],
      [0.055, 0.115, -0.03, -0.18, -0.48],
    ];
    for (let i = 0; i < offsets.length; i += 1) {
      const [ox, oy, oz, rx, rz] = offsets[i];
      const sp = new THREE.ConeGeometry(0.036, 0.095, 6);
      sp.rotateX(rx);
      sp.rotateZ(rz);
      sp.translate(ox, oy, oz);
      parts.push({ geo: sp, color: hairHex });
    }
  } else if (style === 'curly') {
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU;
      const p = new THREE.SphereGeometry(0.056, 8, 7);
      p.translate(Math.cos(a) * 0.088, 0.095 + (i % 2) * 0.03, Math.sin(a) * 0.085 - 0.01);
      parts.push({ geo: p, color: hairHex });
    }
    const topPuff = new THREE.SphereGeometry(0.056, 8, 7);
    topPuff.scale(1.3, 0.9, 1.2);
    topPuff.translate(0, 0.145, 0);
    parts.push({ geo: topPuff, color: hairHex });
  } else if (style === 'ponytail') {
    const tail = createTaperedLimbGeometry(0.24, 0.045, 0.052, 0.022, 8);
    tail.rotateX(0.62);
    tail.translate(0, 0.06, -0.13);
    parts.push({ geo: tail, color: hairHex });
    const band = new THREE.TorusGeometry(0.036, 0.01, 6, 12);
    band.rotateX(Math.PI * 0.35);
    band.translate(0, 0.062, -0.125);
    parts.push({ geo: band, color: capHex });
  } else if (style === 'cap') {
    const capDome = new THREE.SphereGeometry(0.144, 14, 10, 0, TAU, 0, Math.PI * 0.52);
    capDome.scale(0.95, 1.0, 1.02);
    capDome.translate(0, 0.025, 0);
    parts.push({ geo: capDome, color: capHex });
    const brim = new THREE.BoxGeometry(0.16, 0.014, 0.11);
    brim.rotateX(0.14);
    brim.translate(0, 0.058, 0.135);
    parts.push({ geo: brim, color: capHex });
  } else if (style === 'swoop' || style === 'wavy') {
    const fringe = new THREE.CapsuleGeometry(0.044, 0.12, 5, 8);
    fringe.rotateZ(Math.PI * 0.42);
    fringe.rotateX(0.2);
    fringe.translate(0.02, 0.115, 0.075);
    parts.push({ geo: fringe, color: hairHex });
    if (style === 'wavy') {
      const backBob = new THREE.SphereGeometry(0.12, 10, 8);
      backBob.scale(1.06, 0.88, 0.86);
      backBob.translate(0, 0.015, -0.055);
      parts.push({ geo: backBob, color: hairHex });
    }
  }
  return mergeColoredGeos(parts, true);
}

function createFaceTexture(skinHex, eyeCol = '#1c1814') {
  if (!HAS_DOM) {
    const c = new THREE.Color(skinHex);
    const data = new Uint8Array([
      Math.round(c.r * 255),
      Math.round(c.g * 255),
      Math.round(c.b * 255),
      255,
    ]);
    const tex = new THREE.DataTexture(data, 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const col = new THREE.Color(skinHex);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);

  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, w, h);

  const fx = 64;
  ctx.fillStyle = '#f8f5ef';
  ctx.beginPath();
  ctx.ellipse(fx - 13, 62, 6.2, 4.4, 0, 0, TAU);
  ctx.ellipse(fx + 13, 62, 6.2, 4.4, 0, 0, TAU);
  ctx.fill();

  ctx.fillStyle = eyeCol;
  ctx.beginPath();
  ctx.arc(fx - 13, 62.5, 3.3, 0, TAU);
  ctx.arc(fx + 13, 62.5, 3.3, 0, TAU);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(fx - 11.8, 61.2, 1.15, 0, TAU);
  ctx.arc(fx + 14.2, 61.2, 1.15, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = '#332218';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(fx - 20, 54);
  ctx.quadraticCurveTo(fx - 13, 51, fx - 7, 54);
  ctx.moveTo(fx + 7, 54);
  ctx.quadraticCurveTo(fx + 13, 51, fx + 20, 54);
  ctx.stroke();

  ctx.strokeStyle = `rgb(${Math.max(0, r - 48)},${Math.max(0, g - 45)},${Math.max(0, b - 42)})`;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(fx, 76, 8.5, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createBackNumberTexture(numStr, trimHex) {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([240, 240, 240, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.font = '900 72px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(10, 14, 18, 0.45)';
  ctx.strokeText(numStr, 64, 68);
  ctx.fillStyle = `#${new THREE.Color(trimHex).getHexString()}`;
  ctx.fillText(numStr, 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSoccerBallPBR() {
  return createGaussianSobelPBR({
    size: 512,
    repeatX: 1,
    repeatY: 1,
    anisotropy: 8,
    smoothPasses: 1,
    normalStrength: 2.1,
    seed: 4409,
    draw(ctx, w, h, helpers) {
      ctx.fillStyle = '#e8e4da';
      ctx.fillRect(0, 0, w, h);

      const centers = [
        [0.12, 0.22],
        [0.37, 0.22],
        [0.62, 0.22],
        [0.87, 0.22],
        [0.245, 0.5],
        [0.495, 0.5],
        [0.745, 0.5],
        [0.995, 0.5],
        [0.12, 0.78],
        [0.37, 0.78],
        [0.62, 0.78],
        [0.87, 0.78],
      ];

      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const idx = y * w + x;
          const grain = helpers.tileFbm(u, v, 36, 18, 2, 4417);
          const scuff = helpers.tileFbm(u, v, 8, 4, 2, 4441);

          let minD = 9;
          let secondD = 9;
          for (let c = 0; c < centers.length; c += 1) {
            let dx = Math.abs(u - centers[c][0]);
            if (dx > 0.5) dx = 1 - dx;
            const dy = (v - centers[c][1]) * 0.72;
            const d = Math.hypot(dx * 1.4, dy);
            if (d < minD) {
              secondD = minD;
              minD = d;
            } else if (d < secondD) {
              secondD = d;
            }
          }

          const seamDist = Math.abs(secondD - minD);
          const isSeam = seamDist < 0.012;
          const isPent = minD < 0.082;
          const panelCrown = clamp((seamDist - 0.008) * 14, 0, 1);

          helpers.height[idx] = clamp(
            isSeam ? 0.14 : 0.56 + panelCrown * 0.22 + (grain - 0.5) * 0.14,
            0,
            1
          );
          helpers.roughness[idx] = clamp(
            isSeam ? 0.88 : isPent ? 0.56 + (scuff - 0.5) * 0.14 : 0.48 + (scuff - 0.5) * 0.16,
            0.36,
            0.9
          );
        }
      }

      ctx.strokeStyle = 'rgba(72, 74, 78, 0.72)';
      ctx.lineWidth = Math.max(1.5, w * 0.0045);
      for (let c = 0; c < centers.length; c += 1) {
        const cx = centers[c][0] * w;
        const cy = centers[c][1] * h;
        const rx = w * 0.058;
        const ry = h * 0.095;

        for (const wrapOff of [-w, 0, w]) {
          const px = cx + wrapOff;
          if (px < -rx * 2 || px > w + rx * 2) continue;
          ctx.beginPath();
          for (let k = 0; k < 5; k += 1) {
            const a = -Math.PI * 0.5 + (k / 5) * TAU;
            const vx = px + Math.cos(a) * rx;
            const vy = cy + Math.sin(a) * ry;
            if (k === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
          ctx.closePath();
          ctx.fillStyle = '#20242b';
          ctx.fill();
          ctx.stroke();

          for (let k = 0; k < 5; k += 1) {
            const a = -Math.PI * 0.5 + (k / 5) * TAU;
            ctx.beginPath();
            ctx.moveTo(px + Math.cos(a) * rx, cy + Math.sin(a) * ry);
            ctx.lineTo(px + Math.cos(a) * rx * 1.92, cy + Math.sin(a) * ry * 1.92);
            ctx.stroke();
          }
        }
      }
    },
  });
}

// Merged 4-draw-call sculpted clearcoat bicycle!
export function createBicycleMesh(frameHex = 0xe85a1c) {
  const group = new THREE.Group();
  group.name = 'park-bicycle';

  const frameMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: frameHex,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    metalness: 0.55,
    roughness: 0.22,
  });
  const chromeMat = createPhysicalAutoMaterial({
    kind: 'chrome',
    color: 0xe6edf5,
    metalness: 0.9,
    roughness: 0.16,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x202328, roughness: 0.92, metalness: 0.02 });
  const saddleMat = createPhysicalAutoMaterial({ kind: 'leather', color: 0x3a261a, roughness: 0.72 });

  const frameGeos = [];
  const chromeGeos = [];
  const tireGeos = [];
  const wheelR = 0.32;

  for (const zPos of [-0.52, 0.52]) {
    const tire = new THREE.TorusGeometry(wheelR, 0.028, 9, 20);
    tire.rotateY(Math.PI * 0.5);
    tire.translate(0, wheelR, zPos);
    tireGeos.push(tire);

    const rim = new THREE.TorusGeometry(wheelR - 0.022, 0.012, 7, 20);
    rim.rotateY(Math.PI * 0.5);
    rim.translate(0, wheelR, zPos);
    chromeGeos.push(rim);

    for (let i = 0; i < 6; i += 1) {
      const sp = new THREE.CylinderGeometry(0.004, 0.004, (wheelR - 0.025) * 2, 4);
      sp.rotateZ((i / 6) * Math.PI);
      sp.rotateY(Math.PI * 0.5);
      sp.translate(0, wheelR, zPos);
      chromeGeos.push(sp);
    }
  }

  const pushTube = (bucket, p0, p1, rad) => {
    const a = new THREE.Vector3(...p0);
    const b = new THREE.Vector3(...p1);
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const cyl = new THREE.CylinderGeometry(rad, rad, len, 7);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const mid = a.clone().add(b).multiplyScalar(0.5);
    cyl.applyMatrix4(new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)));
    bucket.push(cyl);
  };

  pushTube(frameGeos, [0, 0.32, -0.52], [0, 0.34, -0.06], 0.015);
  pushTube(frameGeos, [0, 0.32, -0.52], [0, 0.78, -0.2], 0.015);
  pushTube(frameGeos, [0, 0.34, -0.06], [0, 0.78, -0.2], 0.018);
  pushTube(frameGeos, [0, 0.34, -0.06], [0, 0.78, 0.36], 0.018);
  pushTube(frameGeos, [0, 0.78, -0.2], [0, 0.8, 0.36], 0.017);
  pushTube(frameGeos, [0, 0.32, 0.52], [0, 0.86, 0.34], 0.016);

  pushTube(chromeGeos, [0, 0.86, 0.34], [0, 0.96, 0.31], 0.015);
  pushTube(chromeGeos, [-0.24, 0.95, 0.28], [0.24, 0.95, 0.28], 0.014);
  pushTube(chromeGeos, [0, 0.78, -0.2], [0, 0.9, -0.23], 0.013);

  group.add(new THREE.Mesh(mergeGeos(frameGeos), frameMat));
  group.add(new THREE.Mesh(mergeGeos(chromeGeos), chromeMat));
  group.add(new THREE.Mesh(mergeGeos(tireGeos), tireMat));

  const saddle = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.14, 4, 8), saddleMat);
  saddle.rotation.x = Math.PI * 0.5;
  saddle.scale.set(1.2, 0.58, 1.0);
  saddle.position.set(0, 0.92, -0.23);
  group.add(saddle);

  return group;
}

export function createCharacterFactory(scene) {
  const fabricPbr = createGaussianSobelPBR({
    preset: 'plush-fabric',
    size: 256,
    repeatX: 2,
    repeatY: 2,
    anisotropy: 4,
    smoothPasses: 1,
    normalStrength: 0.9,
    seed: 4421,
  });

  const ballPbr = createSoccerBallPBR();
  const pbrSets = [fabricPbr, ballPbr];

  const sharedGeos = {
    head: createSculptedHeadGeometry(),
    ring: new THREE.RingGeometry(0.46, 0.58, 28),
    arrow: new THREE.ConeGeometry(0.13, 0.24, 4),
  };
  sharedGeos.ring.rotateX(-Math.PI * 0.5);
  sharedGeos.arrow.rotateX(Math.PI);

  const skinHeadMats = SKIN_TONES.map(
    (hex) =>
      new THREE.MeshStandardMaterial({
        map: createFaceTexture(hex),
        roughness: 0.72,
        metalness: 0.0,
      })
  );

  const sharedHairMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.04,
  });

  const bodyKitMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    normalMap: fabricPbr.normalMap,
    roughnessMap: fabricPbr.roughnessMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.86,
    metalness: 0.02,
  });

  function createPlayerRig(playerSpec) {
    const kitKey = playerSpec.isGk
      ? playerSpec.team === 'home'
        ? 'homeGk'
        : 'awayGk'
      : playerSpec.team === 'home'
        ? 'home'
        : 'away';
    const kit = TEAM_KITS[kitKey];
    const skinIdx = clamp(playerSpec.skin || 0, 0, SKIN_TONES.length - 1);
    const skinHex = SKIN_TONES[skinIdx];
    const hairHex = HAIR_COLORS[(playerSpec.id || 0) % HAIR_COLORS.length];

    const ownedGeos = [];
    const ownedMats = [];

    const root = new THREE.Group();
    root.name = `player-${playerSpec.team}-${playerSpec.number}`;

    const bodyRoot = new THREE.Group();
    bodyRoot.position.set(0, 0.72, 0);
    root.add(bodyRoot);

    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 0.02, 0);
    bodyRoot.add(torsoGroup);

    // Merged Torso + Athletic Shorts Waistband/Trunk + Collar + Neck = 1 shadow-casting mesh per player!
    const waistRaw = new THREE.CylinderGeometry(0.152, 0.162, 0.155, 14);
    waistRaw.scale(1.04, 1.0, 0.8);
    waistRaw.translate(0, -0.025, 0);
    const hipHemRaw = new THREE.CylinderGeometry(0.16, 0.155, 0.08, 14);
    hipHemRaw.scale(1.04, 1.0, 0.82);
    hipHemRaw.translate(0, -0.105, 0);
    const collarRaw = new THREE.TorusGeometry(0.086, 0.015, 7, 14);
    collarRaw.rotateX(Math.PI * 0.5);
    collarRaw.translate(0, 0.455, 0);
    const neckRaw = new THREE.CylinderGeometry(0.046, 0.052, 0.09, 9);
    neckRaw.translate(0, 0.49, 0.008);

    const torsoGeo = mergeColoredGeos([
      { geo: createSculptedTorsoGeometry(), color: kit.jersey },
      { geo: waistRaw, color: kit.shorts },
      { geo: hipHemRaw, color: kit.shorts },
      { geo: collarRaw, color: kit.trim },
      { geo: neckRaw, color: skinHex },
    ]);
    ownedGeos.push(torsoGeo);

    const torsoMesh = new THREE.Mesh(torsoGeo, bodyKitMat);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    torsoGroup.add(torsoMesh);

    const badgeTex = createBackNumberTexture(playerSpec.number || '07', kit.trim);
    const badgeMat = new THREE.MeshStandardMaterial({
      map: badgeTex,
      transparent: true,
      alphaTest: 0.15,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    ownedMats.push(badgeMat);
    const badgeGeo = new THREE.PlaneGeometry(0.22, 0.22);
    ownedGeos.push(badgeGeo);
    const badgeMesh = new THREE.Mesh(badgeGeo, badgeMat);
    badgeMesh.position.set(0, 0.26, -0.128);
    badgeMesh.rotation.y = Math.PI;
    torsoGroup.add(badgeMesh);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.59, 0.008);
    torsoGroup.add(headGroup);

    const headMesh = new THREE.Mesh(sharedGeos.head, skinHeadMats[skinIdx]);
    headMesh.position.set(0, 0.01, 0);
    headGroup.add(headMesh);

    const hairGeo = createMergedHairGeometry(playerSpec.hair || 'spiky', hairHex, kit.jersey);
    ownedGeos.push(hairGeo);
    const hairMesh = new THREE.Mesh(hairGeo, sharedHairMat);
    hairMesh.position.set(0, 0.01, 0);
    headGroup.add(hairMesh);

    // Merged Upper Arm (rounded deltoid + sleeve + bicep + smooth elbow cap) & Forearm
    const deltRaw = new THREE.SphereGeometry(0.055, 9, 7);
    const sleeveRaw = new THREE.CylinderGeometry(0.056, 0.05, 0.145, 9);
    sleeveRaw.translate(0, -0.06, 0);
    const elbowCapRaw = new THREE.SphereGeometry(0.038, 8, 7);
    elbowCapRaw.translate(0, -0.23, 0);
    const upperArmGeo = mergeColoredGeos([
      { geo: deltRaw, color: kit.jersey },
      { geo: sleeveRaw, color: kit.jersey },
      { geo: createTaperedLimbGeometry(0.24, 0.048, 0.043, 0.038, 9), color: playerSpec.isGk ? kit.jersey : skinHex },
      { geo: elbowCapRaw, color: playerSpec.isGk ? kit.jersey : skinHex },
    ]);
    const handRaw = new THREE.SphereGeometry(playerSpec.isGk ? 0.05 : 0.035, 8, 7);
    handRaw.translate(0, -0.22, 0.01);
    const foreArmGeo = mergeColoredGeos([
      { geo: createTaperedLimbGeometry(0.22, 0.038, 0.034, 0.028, 9), color: playerSpec.isGk ? kit.jersey : skinHex },
      { geo: handRaw, color: playerSpec.isGk ? kit.gloves : skinHex },
    ]);
    ownedGeos.push(upperArmGeo, foreArmGeo);

    const buildArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.202, 0.4, 0);
      torsoGroup.add(shoulder);
      shoulder.add(new THREE.Mesh(upperArmGeo, bodyKitMat));

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.23, 0);
      shoulder.add(elbow);
      elbow.add(new THREE.Mesh(foreArmGeo, bodyKitMat));
      return { shoulder, elbow };
    };
    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    // Merged Thigh (full athletic shorts leg cuff + smooth thigh + knee blend) and Shin
    const hipJoinRaw = new THREE.SphereGeometry(0.084, 9, 7);
    hipJoinRaw.translate(0, -0.01, 0);
    const shortRaw = new THREE.CylinderGeometry(0.086, 0.074, 0.225, 10);
    shortRaw.translate(0, -0.105, 0);
    const shortTrimRaw = new THREE.CylinderGeometry(0.076, 0.075, 0.022, 10);
    shortTrimRaw.translate(0, -0.215, 0);
    const kneeCapRaw = new THREE.SphereGeometry(0.05, 8, 7);
    kneeCapRaw.translate(0, -0.315, 0);
    const thighGeo = mergeColoredGeos([
      { geo: hipJoinRaw, color: kit.shorts },
      { geo: shortRaw, color: kit.shorts },
      { geo: shortTrimRaw, color: kit.trim },
      { geo: createTaperedLimbGeometry(0.32, 0.07, 0.062, 0.05, 9), color: skinHex },
      { geo: kneeCapRaw, color: skinHex },
    ]);
    const sockRaw = new THREE.CylinderGeometry(0.046, 0.036, 0.21, 9);
    sockRaw.translate(0, -0.215, 0);
    const bandRaw = new THREE.CylinderGeometry(0.048, 0.047, 0.026, 9);
    bandRaw.translate(0, -0.115, 0);
    const cleatRaw = createCleatGeometry();
    cleatRaw.translate(0, -0.325, 0);
    const shinGeo = mergeColoredGeos([
      { geo: createTaperedLimbGeometry(0.33, 0.05, 0.046, 0.035, 9), color: skinHex },
      { geo: sockRaw, color: kit.socks },
      { geo: bandRaw, color: kit.trim },
      { geo: cleatRaw, color: kit.cleats },
    ]);
    ownedGeos.push(thighGeo, shinGeo);

    const buildLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.092, -0.02, 0);
      bodyRoot.add(hip);
      hip.add(new THREE.Mesh(thighGeo, bodyKitMat));

      const knee = new THREE.Group();
      knee.position.set(0, -0.315, 0);
      hip.add(knee);
      knee.add(new THREE.Mesh(shinGeo, bodyKitMat));
      return { hip, knee };
    };
    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    const contactAo = createGroundedContactAo({
      wheels: 2,
      width: 0.92,
      length: 0.96,
      wheelBase: 0.34,
      tireWidth: 0.22,
      tireLength: 0.3,
      opacity: 0.72,
      tireOpacity: 0.52,
      groundOffset: 0.022,
    });
    root.add(contactAo.group);

    // Active Player Marker (Gold P1 / Cyan P2)
    const markerGroup = new THREE.Group();
    markerGroup.visible = false;
    const markerRingMat = new THREE.MeshBasicMaterial({
      color: 0xffd84d,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const markerRing = new THREE.Mesh(sharedGeos.ring, markerRingMat);
    markerRing.position.y = 0.034;

    const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffe047, transparent: true, opacity: 0.94 });
    const arrowMesh = new THREE.Mesh(sharedGeos.arrow, arrowMat);
    arrowMesh.position.set(0, 1.88, 0);
    ownedMats.push(markerRingMat, arrowMat);

    markerGroup.add(markerRing, arrowMesh);
    root.add(markerGroup);

    // Dash / Bicycle Kick Swoosh Trail
    const swooshGeo = new THREE.PlaneGeometry(0.45, 1.35);
    swooshGeo.rotateX(-Math.PI * 0.5);
    swooshGeo.translate(0, 0.28, -0.75);
    const swooshMat = new THREE.MeshBasicMaterial({
      color: 0x38f2ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    ownedGeos.push(swooshGeo);
    ownedMats.push(swooshMat);
    const swooshMesh = new THREE.Mesh(swooshGeo, swooshMat);
    swooshMesh.visible = false;
    root.add(swooshMesh);

    if (scene) scene.add(root);

    let particlesEnabled = true;

    function updatePose(p, dt, elapsed, markerMode = 'none') {
      root.position.set(p.x, p.y, p.z);
      root.rotation.y = Math.PI * 0.5 - p.yaw;
      contactAo.updateGrounded(0, 0, 0, 0);

      if (markerMode === 'p1' || markerMode === 'p2') {
        markerGroup.visible = true;
        const hex = markerMode === 'p1' ? 0xffd84d : 0x38e8ff;
        markerRingMat.color.setHex(hex);
        arrowMat.color.setHex(hex);
        const pulse = 1.0 + Math.sin(elapsed * 5.2) * 0.05;
        markerRing.scale.set(pulse, 1, pulse);
        arrowMesh.position.y = 1.86 + Math.sin(elapsed * 6.0) * 0.07;
        arrowMesh.rotation.y = elapsed * 2.2;
      } else {
        markerGroup.visible = false;
      }

      const showSwoosh = particlesEnabled && (p.dashTimer > 0 || p.bicycleTimer > 0);
      swooshMesh.visible = showSwoosh;
      if (showSwoosh) {
        swooshMat.color.setHex(p.bicycleTimer > 0 ? 0xffd84d : 0x38f2ff);
        swooshMat.opacity = p.bicycleTimer > 0 ? 0.52 : clamp(p.dashTimer * 2.2, 0, 0.45);
      }

      bodyRoot.position.set(0, 0.72, 0);
      bodyRoot.rotation.set(0, 0, 0);
      torsoGroup.rotation.set(0, 0, 0);
      headGroup.rotation.set(0, 0, 0);

      if (p.bicycleTimer > 0) {
        const frac = 1 - clamp(p.bicycleTimer / Math.max(0.1, p.bicycleDuration), 0, 1);
        const spinX = -frac * TAU;
        const lift = Math.sin(frac * Math.PI) * 0.62;
        bodyRoot.position.set(0, 0.76 + lift, 0);
        bodyRoot.rotation.set(spinX, 0, 0.14);
        torsoGroup.rotation.x = -0.22;

        const scissor = Math.sin(frac * Math.PI * 1.35);
        rightLeg.hip.rotation.set(-1.35 * scissor - 0.35, 0, 0);
        rightLeg.knee.rotation.set(0.32, 0, 0);
        leftLeg.hip.rotation.set(0.85 * scissor + 0.15, 0, 0);
        leftLeg.knee.rotation.set(0.95, 0, 0);

        leftArm.shoulder.rotation.set(-0.9, 0, -0.78);
        leftArm.elbow.rotation.set(-0.45, 0, 0);
        rightArm.shoulder.rotation.set(-0.85, 0, 0.78);
        rightArm.elbow.rotation.set(-0.45, 0, 0);
        return;
      }

      if (p.diveTimer > 0) {
        const frac = clamp(p.diveTimer / 0.56, 0, 1);
        const env = Math.sin(frac * Math.PI);
        const sideSign = p.team === 'home' ? -p.diveDir : p.diveDir;
        bodyRoot.position.set(0, 0.56 - env * 0.18, 0);
        bodyRoot.rotation.set(0.12, 0, sideSign * env * 1.32);
        leftArm.shoulder.rotation.set(-2.65 * env, 0, -0.22);
        leftArm.elbow.rotation.set(-0.1, 0, 0);
        rightArm.shoulder.rotation.set(-2.65 * env, 0, 0.22);
        rightArm.elbow.rotation.set(-0.1, 0, 0);
        leftLeg.hip.rotation.set(0.35 * env, 0, -0.15);
        leftLeg.knee.rotation.set(0.35, 0, 0);
        rightLeg.hip.rotation.set(-0.15 * env, 0, 0.15);
        rightLeg.knee.rotation.set(0.2, 0, 0);
        return;
      }

      if (p.celebrateTimer > 0) {
        const bounce = Math.abs(Math.sin(elapsed * 8.5)) * 0.14;
        const swing = Math.sin(elapsed * 8.5);
        bodyRoot.position.set(0, 0.72 + bounce, 0);
        torsoGroup.rotation.set(-0.12, swing * 0.14, Math.sin(elapsed * 4.2) * 0.08);
        headGroup.rotation.x = -0.18;

        leftArm.shoulder.rotation.set(-2.55 + Math.sin(elapsed * 9) * 0.24, 0, -0.52);
        leftArm.elbow.rotation.set(-0.22, 0, 0);
        rightArm.shoulder.rotation.set(-2.55 - Math.sin(elapsed * 9) * 0.24, 0, 0.52);
        rightArm.elbow.rotation.set(-0.22, 0, 0);

        leftLeg.hip.rotation.set(swing * 0.55, 0, 0);
        leftLeg.knee.rotation.set(Math.max(0, -swing * 0.8), 0, 0);
        rightLeg.hip.rotation.set(-swing * 0.55, 0, 0);
        rightLeg.knee.rotation.set(Math.max(0, swing * 0.8), 0, 0);
        return;
      }

      const spdNorm = clamp(p.speed / 7.6, 0, 1.35);
      const stride = Math.sin(p.stridePhase);
      const cosStride = Math.cos(p.stridePhase);

      if (p.tackleTimer > 0) {
        bodyRoot.position.set(0, 0.52, 0);
        bodyRoot.rotation.set(0.42, 0, p.leanRoll * 0.6);
        rightLeg.hip.rotation.set(-1.12, 0, 0);
        rightLeg.knee.rotation.set(0.18, 0, 0);
        leftLeg.hip.rotation.set(0.65, 0, 0);
        leftLeg.knee.rotation.set(1.1, 0, 0);
        leftArm.shoulder.rotation.set(-0.6, 0, -0.55);
        leftArm.elbow.rotation.set(-0.4, 0, 0);
        rightArm.shoulder.rotation.set(0.7, 0, 0.45);
        rightArm.elbow.rotation.set(-0.6, 0, 0);
        return;
      }

      const bob =
        spdNorm > 0.08
          ? Math.abs(stride) * 0.055 * Math.min(1, spdNorm)
          : Math.sin(elapsed * 2.4 + p.id) * 0.012;
      bodyRoot.position.set(0, 0.72 + bob, 0);
      bodyRoot.rotation.set(p.leanPitch, 0, p.leanRoll);
      torsoGroup.rotation.y = stride * 0.14 * Math.min(1, spdNorm);

      let rLegPitch = -stride * 0.78 * Math.min(1.15, spdNorm);
      let lLegPitch = stride * 0.78 * Math.min(1.15, spdNorm);
      let rKnee = Math.max(0.08, -cosStride * 0.85 * Math.min(1, spdNorm));
      let lKnee = Math.max(0.08, cosStride * 0.85 * Math.min(1, spdNorm));

      if (p.chargingShot) {
        const ch = clamp(p.shotCharge, 0, 1);
        torsoGroup.rotation.y = -0.35 * ch;
        torsoGroup.rotation.x = 0.14 * ch;
        rLegPitch = 0.65 + ch * 0.55;
        rKnee = 0.55 + ch * 0.45;
      } else if (p.kickTimer > 0) {
        const kFrac = clamp(p.kickTimer / 0.3, 0, 1);
        rLegPitch = -1.25 * Math.sin(kFrac * Math.PI);
        rKnee = 0.15;
        torsoGroup.rotation.y = 0.38 * kFrac;
      }

      leftLeg.hip.rotation.set(lLegPitch, 0, 0);
      leftLeg.knee.rotation.set(lKnee, 0, 0);
      rightLeg.hip.rotation.set(rLegPitch, 0, 0);
      rightLeg.knee.rotation.set(rKnee, 0, 0);

      const armSwing = stride * 0.68 * Math.min(1.1, spdNorm);
      leftArm.shoulder.rotation.set(-armSwing, 0, -0.14 - Math.min(0.18, spdNorm * 0.12));
      leftArm.elbow.rotation.set(-0.35 - Math.max(0, armSwing * 0.55), 0, 0);
      rightArm.shoulder.rotation.set(armSwing, 0, 0.14 + Math.min(0.18, spdNorm * 0.12));
      rightArm.elbow.rotation.set(-0.35 - Math.max(0, -armSwing * 0.55), 0, 0);

      if (p.stunTimer > 0) {
        torsoGroup.rotation.z = Math.sin(elapsed * 24) * 0.22;
      }
    }

    function setVisualFlags(flags = {}) {
      if (flags.shadows !== undefined) {
        torsoMesh.castShadow = Boolean(flags.shadows);
        contactAo.setVisible(Boolean(flags.shadows));
      }
      if (flags.particles !== undefined) {
        particlesEnabled = Boolean(flags.particles);
        if (!particlesEnabled) swooshMesh.visible = false;
      }
      if (flags.normals !== undefined) {
        bodyKitMat.normalMap = flags.normals ? fabricPbr.normalMap : null;
        bodyKitMat.needsUpdate = true;
      }
      if (flags.roughness !== undefined) {
        bodyKitMat.roughnessMap = flags.roughness ? fabricPbr.roughnessMap : null;
        bodyKitMat.needsUpdate = true;
      }
    }

    function dispose() {
      if (root.parent) root.parent.remove(root);
      contactAo.dispose();
      badgeTex.dispose();
      for (let i = 0; i < ownedGeos.length; i += 1) ownedGeos[i].dispose();
      for (let i = 0; i < ownedMats.length; i += 1) ownedMats[i].dispose();
    }

    return { group: root, contactAo, updatePose, setVisualFlags, dispose };
  }

  function createSoccerBallRig() {
    const group = new THREE.Group();
    group.name = 'soccer-ball-rig';

    const ballGeo = new THREE.SphereGeometry(0.24, 24, 18);
    const ballMat = new THREE.MeshStandardMaterial({
      map: ballPbr.map,
      normalMap: ballPbr.normalMap,
      roughnessMap: ballPbr.roughnessMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 1.0,
      metalness: 0.04,
    });
    const ballMesh = new THREE.Mesh(ballGeo, ballMat);
    ballMesh.castShadow = true;
    ballMesh.receiveShadow = true;
    group.add(ballMesh);

    const halo = createEmissiveHalo(0xffd84d, 1.35, 0.0);
    halo.visible = false;
    group.add(halo);

    const contactAo = createGroundedContactAo({
      wheels: 2,
      width: 0.62,
      length: 0.62,
      wheelBase: 0.08,
      tireWidth: 0.16,
      tireLength: 0.16,
      opacity: 0.78,
      tireOpacity: 0.35,
      groundOffset: 0.018,
    });
    group.add(contactAo.group);

    if (scene) scene.add(group);

    const _axis = new THREE.Vector3();
    const _qDelta = new THREE.Quaternion();
    let prevX = 0;
    let prevZ = 0;

    function update(b, dt, elapsed) {
      group.position.set(b.x, b.y, b.z);
      const dx = b.x - prevX;
      const dz = b.z - prevZ;
      prevX = b.x;
      prevZ = b.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.0005) {
        _axis.set(dz / dist, 0, -dx / dist).normalize();
        _qDelta.setFromAxisAngle(_axis, dist / 0.24);
        ballMesh.quaternion.premultiply(_qDelta);
      } else if (Math.abs(b.spinY) > 0.05) {
        _axis.set(0, 1, 0);
        _qDelta.setFromAxisAngle(_axis, b.spinY * dt);
        ballMesh.quaternion.premultiply(_qDelta);
      }

      contactAo.updateGrounded(0, 0, 0, 0);

      const glowOn = b.shotGlowTimer > 0.02 && (b.shotKind === 'bicycle' || b.shotKind === 'gold');
      halo.visible = glowOn;
      if (glowOn) {
        const isBike = b.shotKind === 'bicycle';
        if (halo.material && halo.material.color) {
          halo.material.color.setHex(isBike ? 0x45f5ff : 0xffd24d);
          halo.material.opacity = clamp(b.shotGlowTimer * 0.75, 0, 0.85);
        }
        const s = (isBike ? 1.65 : 1.28) + Math.sin(elapsed * 26) * 0.14;
        halo.scale.set(s, s, 1);
      }
    }

    function setVisualFlags(flags = {}) {
      if (flags.shadows !== undefined) {
        ballMesh.castShadow = Boolean(flags.shadows);
        contactAo.setVisible(Boolean(flags.shadows));
      }
      if (flags.normals !== undefined) {
        ballMat.normalMap = flags.normals ? ballPbr.normalMap : null;
        ballMat.needsUpdate = true;
      }
      if (flags.roughness !== undefined) {
        ballMat.roughnessMap = flags.roughness ? ballPbr.roughnessMap : null;
        ballMat.needsUpdate = true;
      }
      if (flags.particles !== undefined && !flags.particles) {
        halo.visible = false;
      }
    }

    function dispose() {
      if (group.parent) group.parent.remove(group);
      ballGeo.dispose();
      ballMat.dispose();
      contactAo.dispose();
    }

    return { group, ballMesh, contactAo, update, setVisualFlags, dispose };
  }

  // Charming Live Touchline Menu Scene (Frames 1 & 14: 3 after-school kids w/ backpacks + clearcoat orange bike!)
  function createMenuTouchlineScene() {
    const group = new THREE.Group();
    group.name = 'menu-touchline-kids';
    // Elevated slightly on the sunlit foreground touchline bank so ALL 3 kids + full orange bike sit cleanly ABOVE #start-modal!
    group.position.set(-0.9, 0.62, 17.8);

    const kids = [];
    const specs = [
      {
        x: -2.05,
        z: 0.2,
        yaw: Math.PI * 0.08,
        shirt: 0x168d84,
        shorts: 0x263b52,
        pack: 0xd9483b,
        skin: 1,
        hair: 'wavy',
        hairCol: 1,
        role: 'watcher',
      },
      {
        x: -0.35,
        z: -0.1,
        yaw: -Math.PI * 0.04,
        shirt: 0xf0ece1,
        shorts: 0x223b62,
        pack: 0xd93832,
        skin: 0,
        hair: 'spiky',
        hairCol: 0,
        role: 'juggler',
      },
      {
        x: 1.18,
        z: 0.34,
        yaw: -Math.PI * 0.16,
        shirt: 0xeab636,
        shorts: 0x253e66,
        pack: 0x2d66b8,
        skin: 2,
        hair: 'ponytail',
        hairCol: 3,
        role: 'cyclist',
      },
    ];

    for (let i = 0; i < specs.length; i += 1) {
      const sp = specs[i];
      const skinHex = SKIN_TONES[sp.skin];
      const kidGroup = new THREE.Group();
      kidGroup.position.set(sp.x, 0, sp.z);
      kidGroup.rotation.y = Math.PI + sp.yaw;

      const body = new THREE.Group();
      body.position.y = 0.7;
      kidGroup.add(body);

      const parts = [{ geo: createSculptedTorsoGeometry(), color: sp.shirt }];
      const waist = new THREE.CylinderGeometry(0.15, 0.16, 0.16, 12);
      waist.scale(1.04, 1.0, 0.8);
      waist.translate(0, -0.03, 0);
      parts.push({ geo: waist, color: sp.shorts });

      // Colorful school backpack merged cleanly into torso!
      const packMain = new THREE.BoxGeometry(0.24, 0.3, 0.12);
      packMain.translate(0, 0.24, -0.165);
      const packPocket = new THREE.BoxGeometry(0.18, 0.13, 0.045);
      packPocket.translate(0, 0.185, -0.235);
      parts.push({ geo: packMain, color: sp.pack }, { geo: packPocket, color: 0x283546 });

      for (const side of [-1, 1]) {
        const sx = side * 0.092;
        const cuff = new THREE.CylinderGeometry(0.084, 0.072, 0.23, 10);
        cuff.translate(sx, -0.11, 0);
        // Single continuous smooth tapered leg from hip to ankle (eliminates dark knee-seam ring!)
        const fullLeg = createTaperedLimbGeometry(0.64, 0.068, 0.052, 0.036, 10);
        fullLeg.translate(sx, -0.02, 0);
        const shoe = createCleatGeometry();
        shoe.translate(sx, -0.66, 0);
        parts.push(
          { geo: cuff, color: sp.shorts },
          { geo: fullLeg, color: skinHex },
          { geo: shoe, color: 0xeeeae0 }
        );
      }

      body.add(new THREE.Mesh(mergeColoredGeos(parts), bodyKitMat));

      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.59, 0);
      body.add(headGroup);
      headGroup.add(new THREE.Mesh(sharedGeos.head, skinHeadMats[sp.skin]));
      headGroup.add(
        new THREE.Mesh(createMergedHairGeometry(sp.hair, HAIR_COLORS[sp.hairCol], sp.pack), sharedHairMat)
      );

      const armGeo = mergeColoredGeos([
        { geo: createTaperedLimbGeometry(0.24, 0.046, 0.04, 0.034, 8), color: skinHex },
        {
          geo: (() => {
            const f = createTaperedLimbGeometry(0.22, 0.036, 0.032, 0.026, 8);
            f.translate(0, -0.22, 0);
            return f;
          })(),
          color: skinHex,
        },
      ]);
      const lArm = new THREE.Mesh(armGeo, bodyKitMat);
      lArm.position.set(-0.2, 0.4, 0);
      const rArm = new THREE.Mesh(armGeo, bodyKitMat);
      rArm.position.set(0.2, 0.4, 0);
      body.add(lArm, rArm);

      if (sp.role === 'cyclist') {
        lArm.rotation.set(-0.85, 0, -0.15);
        rArm.rotation.set(-0.85, 0, 0.15);
      } else if (sp.role === 'juggler') {
        lArm.rotation.set(-0.55, 0, -0.25);
        rArm.rotation.set(-0.55, 0, 0.25);
      } else {
        lArm.rotation.set(-0.15, 0, -0.15);
        rArm.rotation.set(-0.15, 0, 0.15);
      }

      const ao = createGroundedContactAo({
        wheels: 2,
        width: 0.85,
        length: 0.85,
        wheelBase: 0.3,
        opacity: 0.65,
        tireOpacity: 0.45,
        groundOffset: 0.022,
      });
      kidGroup.add(ao.group);
      group.add(kidGroup);
      kids.push({ kidGroup, body, headGroup, lArm, rArm, role: sp.role, ao });
    }

    // Iconic gleaming clearcoat metallic orange bicycle positioned cleanly beside Kid 3 with zero leg/frame clipping!
    const orangeBike = createBicycleMesh(0xf26419);
    orangeBike.scale.setScalar(1.12);
    orangeBike.position.set(1.88, 0, -0.16);
    orangeBike.rotation.y = Math.PI * 0.44;
    orangeBike.rotation.z = -0.05;
    const bikeAo = createGroundedContactAo({
      wheels: 2,
      width: 0.72,
      length: 1.85,
      wheelBase: 1.15,
      opacity: 0.62,
      tireOpacity: 0.5,
      groundOffset: 0.022,
    });
    orangeBike.add(bikeAo.group);
    group.add(orangeBike);

    // Playful juggled soccer ball beside center kid (chest/hip level, not blocking head!)
    const propBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 18, 14),
      new THREE.MeshStandardMaterial({
        map: ballPbr.map,
        normalMap: ballPbr.normalMap,
        roughnessMap: ballPbr.roughnessMap,
        roughness: 1.0,
        metalness: 0.04,
      })
    );
    propBall.position.set(-0.98, 1.05, 0.15);
    group.add(propBall);

    if (scene) scene.add(group);

    function update(dt, elapsed, ballPos) {
      if (!group.visible) return;
      const bounce = Math.abs(Math.sin(elapsed * 3.1));
      propBall.position.y = 0.88 + bounce * 0.36;
      propBall.rotation.x += dt * 3.0;
      propBall.rotation.z += dt * 1.6;

      for (let i = 0; i < kids.length; i += 1) {
        const k = kids[i];
        k.body.position.y = 0.7 + Math.sin(elapsed * 2.1 + i * 1.7) * 0.015;
        if (ballPos) {
          const lookYaw = clamp(
            Math.atan2(ballPos.x - (group.position.x + k.kidGroup.position.x), 18) * 0.45,
            -0.45,
            0.45
          );
          k.headGroup.rotation.y = lerp(k.headGroup.rotation.y, -lookYaw, clamp(dt * 4, 0, 1));
        }
        if (k.role === 'juggler') {
          k.lArm.rotation.x = -0.58 - bounce * 0.22;
          k.rArm.rotation.x = -0.58 - bounce * 0.22;
        }
      }
    }

    function setVisible(on) {
      group.visible = Boolean(on);
    }

    function setShadowsVisible(on) {
      for (let i = 0; i < kids.length; i += 1) kids[i].ao.setVisible(on);
      bikeAo.setVisible(on);
    }

    return { group, update, setVisible, setShadowsVisible };
  }

  return {
    pbrSets,
    createPlayerRig,
    createSoccerBallRig,
    createMenuTouchlineScene,
  };
}
