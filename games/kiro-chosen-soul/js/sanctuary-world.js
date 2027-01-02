import {
  THREE,
  PerlinNoise2D,
  createGaussianSobelPBR,
  createBiomeSplatTerrain,
  createBotanicalFoliageFactory,
  createRoadsideUndergrowthAssets,
  createPhysicalAutoMaterial,
  createVolumetricBeam,
  applyWindShader,
} from '../../../js/three-realism-suite.js';
import {
  STAGE_LAYOUT,
  FLOATING_SLABS,
  getGroundInfo,
  getSurfaceBumpPure,
} from './combat-engine.js';

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function mergeStaticGeometries(geos) {
  let totalVerts = 0;
  let totalIdx = 0;
  const list = [];
  for (let i = 0; i < geos.length; i += 1) {
    const g = geos[i];
    if (!g || !g.attributes || !g.attributes.position) continue;
    if (!g.attributes.normal) g.computeVertexNormals();
    const vCount = g.attributes.position.count;
    const iCount = g.index ? g.index.count : vCount;
    list.push({ g, vCount, iCount });
    totalVerts += vCount;
    totalIdx += iCount;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new (totalVerts > 65535 ? Uint32Array : Uint16Array)(totalIdx);
  let vOff = 0;
  let iOff = 0;
  for (let k = 0; k < list.length; k += 1) {
    const { g, vCount, iCount } = list[k];
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    for (let v = 0; v < vCount; v += 1) {
      const o3 = (vOff + v) * 3;
      const o2 = (vOff + v) * 2;
      positions[o3] = p.getX(v);
      positions[o3 + 1] = p.getY(v);
      positions[o3 + 2] = p.getZ(v);
      normals[o3] = n ? n.getX(v) : 0;
      normals[o3 + 1] = n ? n.getY(v) : 1;
      normals[o3 + 2] = n ? n.getZ(v) : 0;
      uvs[o2] = u ? u.getX(v) : 0;
      uvs[o2 + 1] = u ? u.getY(v) : 0;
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
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

// Custom weathered mossy limestone flagstones PBR (ZERO dimple/waffle repeat, strictly matte)
function createMossyFlagstonePBR() {
  return createGaussianSobelPBR({
    size: 512,
    repeatX: 1,
    repeatY: 1,
    normalStrength: 2.1,
    smoothPasses: 1,
    seed: 4311,
    draw(ctx, w, h, helpers) {
      const { height, roughness, rand, tileFbm, fillFieldRect } = helpers;
      height.fill(0.18);
      roughness.fill(0.95);

      ctx.fillStyle = '#2c3d28';
      ctx.fillRect(0, 0, w, h);

      // Hand-cut irregular warm-grey temple flagstones with mossy joints
      const rows = 4;
      const rowH = h / rows;
      for (let r = 0; r < rows; r += 1) {
        const cols = r % 2 === 0 ? 3 : 4;
        let xCursor = (r % 2) * (w * 0.14);
        for (let c = 0; c < cols + 1; c += 1) {
          const slabW = (w / cols) * (0.86 + rand() * 0.26);
          const gap = 8 + rand() * 6;
          const sx = xCursor + gap * 0.5;
          const sy = r * rowH + gap * 0.5;
          const sw = Math.max(24, slabW - gap);
          const sh = Math.max(24, rowH - gap);

          const baseLum = 114 + Math.round((rand() - 0.5) * 26);
          const rCol = clamp(baseLum + Math.round((rand() - 0.4) * 10), 82, 146);
          const gCol = clamp(baseLum + 4 + Math.round((rand() - 0.4) * 10), 86, 152);
          const bCol = clamp(baseLum - 4 + Math.round((rand() - 0.4) * 8), 78, 138);

          const drawStone = (ox) => {
            const x0 = sx + ox;
            const y0 = sy;
            const rRad = Math.min(8, sw * 0.25, sh * 0.25);
            ctx.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
            ctx.beginPath();
            ctx.moveTo(x0 + rRad, y0);
            ctx.lineTo(x0 + sw - rRad, y0);
            ctx.lineTo(x0 + sw, y0 + rRad);
            ctx.lineTo(x0 + sw, y0 + sh - rRad);
            ctx.lineTo(x0 + sw - rRad, y0 + sh);
            ctx.lineTo(x0 + rRad, y0 + sh);
            ctx.lineTo(x0, y0 + sh - rRad);
            ctx.lineTo(x0, y0 + rRad);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = `rgba(${rCol + 18},${gCol + 18},${bCol + 14},0.35)`;
            ctx.lineWidth = 3;
            ctx.stroke();

            // Subtle weathered cracks & moss patches along stone edges
            for (let k = 0; k < 5; k += 1) {
              const px = sx + ox + rand() * sw;
              const py = sy + rand() * sh;
              const pr = 10 + rand() * 24;
              ctx.fillStyle = k === 0 ? 'rgba(62, 92, 52, 0.26)' : 'rgba(54, 58, 52, 0.14)';
              ctx.beginPath();
              ctx.arc(px, py, pr, 0, Math.PI * 2);
              ctx.fill();
            }

            fillFieldRect(height, sx + ox, sy, sw, sh, 0.68 + (rand() - 0.5) * 0.14);
            fillFieldRect(roughness, sx + ox, sy, sw, sh, 0.89 + rand() * 0.06);
          };

          drawStone(0);
          if (sx + sw > w) drawStone(-w);
          xCursor += slabW;
        }
      }

      // Fine matte limestone mineral grain across height & roughness fields
      for (let y = 0; y < h; y += 2) {
        const v = y / h;
        for (let x = 0; x < w; x += 2) {
          const u = x / w;
          const n = tileFbm(u, v, 14, 14, 3, 4391);
          const idx = y * w + x;
          height[idx] = clamp(height[idx] + (n - 0.5) * 0.14, 0.05, 0.98);
          roughness[idx] = clamp(roughness[idx] + (n - 0.5) * 0.06, 0.86, 0.97);
        }
      }
    },
  });
}

// Custom ancient carved grey-sage sanctuary limestone ashlar masonry PBR (ZERO orange cardboard stripes!)
function createTempleRuinsStonePBR() {
  return createGaussianSobelPBR({
    size: 512,
    repeatX: 1,
    repeatY: 1,
    normalStrength: 2.0,
    smoothPasses: 1,
    seed: 4423,
    draw(ctx, w, h, helpers) {
      const { height, roughness, rand, tileFbm, fillFieldRect } = helpers;
      height.fill(0.24);
      roughness.fill(0.94);

      ctx.fillStyle = '#38463a';
      ctx.fillRect(0, 0, w, h);

      const courses = 6;
      const ch = h / courses;
      for (let r = 0; r < courses; r += 1) {
        const cols = 3;
        const off = (r % 2) * (w / 6);
        for (let c = -1; c <= cols; c += 1) {
          const bw = w / cols;
          const bx = c * bw + off + 4;
          const by = r * ch + 4;
          const sw = bw - 8;
          const sh = ch - 8;

          const base = 112 + Math.round((rand() - 0.5) * 22);
          ctx.fillStyle = `rgb(${base - 2},${base + 4},${base})`;
          ctx.fillRect(bx, by, sw, sh);

          // Recessed ancient chisel molding line inside block
          ctx.strokeStyle = 'rgba(42, 48, 44, 0.36)';
          ctx.lineWidth = 2;
          ctx.strokeRect(bx + 7, by + 7, sw - 14, sh - 14);

          fillFieldRect(height, bx, by, sw, sh, 0.72 + (rand() - 0.5) * 0.10);
          fillFieldRect(roughness, bx, by, sw, sh, 0.90 + rand() * 0.06);
        }
      }

      // Soft vertical weathering streaks & creeping emerald moss from top/bottom seams
      for (let i = 0; i < 36; i += 1) {
        const mx = rand() * w;
        const my = rand() * h;
        const mr = 14 + rand() * 34;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(52, 82, 46, 0.28)' : 'rgba(34, 42, 38, 0.18)';
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let y = 0; y < h; y += 2) {
        const v = y / h;
        for (let x = 0; x < w; x += 2) {
          const u = x / w;
          const n = tileFbm(u, v, 12, 12, 3, 4499);
          const idx = y * w + x;
          height[idx] = clamp(height[idx] + (n - 0.5) * 0.16, 0.06, 0.98);
          roughness[idx] = clamp(roughness[idx] + (n - 0.5) * 0.06, 0.88, 0.97);
        }
      }
    },
  });
}

function buildCarvedColumnGeometry() {
  const parts = [];
  const base1 = new THREE.BoxGeometry(2.15, 0.45, 2.15);
  base1.translate(0, 0.225, 0);
  parts.push(base1);

  const base2 = new THREE.BoxGeometry(1.72, 0.38, 1.72);
  base2.translate(0, 0.64, 0);
  parts.push(base2);

  const shaft = new THREE.CylinderGeometry(0.62, 0.74, 4.1, 8, 3);
  shaft.translate(0, 2.85, 0);
  parts.push(shaft);

  const bandA = new THREE.CylinderGeometry(0.72, 0.72, 0.22, 8);
  bandA.translate(0, 2.1, 0);
  parts.push(bandA);

  const bandB = new THREE.CylinderGeometry(0.68, 0.68, 0.22, 8);
  bandB.translate(0, 3.65, 0);
  parts.push(bandB);

  const capNeck = new THREE.CylinderGeometry(0.88, 0.64, 0.42, 8);
  capNeck.translate(0, 5.05, 0);
  parts.push(capNeck);

  const abacus = new THREE.BoxGeometry(1.96, 0.36, 1.96);
  abacus.translate(0, 5.42, 0);
  parts.push(abacus);

  return mergeStaticGeometries(parts);
}

// Craggy mossy broken stone bridge segment (matching sheet_3 row 1 col 2 — ZERO trampoline rings!)
function buildCraggyBridgeSlabGeometry() {
  const parts = [];
  const deck = new THREE.BoxGeometry(5.3, 0.56, 3.7, 6, 2, 4);
  const dPos = deck.attributes.position;
  for (let i = 0; i < dPos.count; i += 1) {
    const x = dPos.getX(i);
    const y = dPos.getY(i);
    const z = dPos.getZ(i);
    const edgeNoise = Math.sin(x * 1.9 + z * 1.3) * 0.14 + Math.cos(x * 3.1 - z * 2.4) * 0.08;
    if (y < 0) {
      dPos.setY(i, y - 0.12 - Math.abs(edgeNoise) * 1.1);
    }
    if (Math.abs(x) > 2.2 || Math.abs(z) > 1.5) {
      dPos.setX(i, x + edgeNoise * 0.75);
      dPos.setZ(i, z + edgeNoise * 0.65);
    }
  }
  deck.computeVertexNormals();
  parts.push(deck);

  // Jagged fractured rock underside tapering down like broken ancient stone masonry
  const under = new THREE.CylinderGeometry(2.15, 0.65, 1.95, 7, 3);
  under.scale(1.12, 1.0, 0.78);
  const uPos = under.attributes.position;
  for (let i = 0; i < uPos.count; i += 1) {
    const x = uPos.getX(i);
    const y = uPos.getY(i);
    const z = uPos.getZ(i);
    const jag = Math.sin(x * 2.4 + y * 2.1) * 0.24 + Math.cos(z * 2.7 - y * 1.8) * 0.20;
    uPos.setX(i, x + jag);
    uPos.setZ(i, z + jag * 0.8);
  }
  under.translate(0, -1.18, 0);
  under.computeVertexNormals();
  parts.push(under);

  return mergeStaticGeometries(parts);
}

// Craggy organic floating sky island spire (ZERO inverted smooth cones!)
function buildFloatingSkyIslandGeometry() {
  const parts = [];
  const rock = new THREE.IcosahedronGeometry(1.0, 2);
  const pos = rock.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const crag =
      Math.sin(x * 4.3 + y * 3.1) * 0.16 +
      Math.cos(z * 4.7 - y * 2.8) * 0.14 +
      Math.sin((x + z) * 6.2) * 0.08;

    if (y > 0.15) {
      // Terraced plateau crown on top of floating island
      y = 0.22 + (y - 0.15) * 0.34;
      x *= 1.18 + crag * 0.4;
      z *= 1.06 + crag * 0.4;
    } else {
      // Asymmetric tapering craggy rock spire below
      const depth = clamp(-y, 0, 1);
      const taper = Math.pow(1 - depth * 0.72, 1.3);
      y = y * 2.15 - depth * 0.45;
      x = x * (1.08 * taper + 0.14) + crag * 0.36;
      z = z * (0.98 * taper + 0.14) + crag * 0.32;
    }
    pos.setXYZ(i, x, y, z);
  }
  rock.computeVertexNormals();
  parts.push(rock);

  // Ancient weathered ruin obelisk atop the floating sky island
  const spire = new THREE.BoxGeometry(0.46, 1.35, 0.44);
  spire.translate(-0.18, 0.92, 0.10);
  spire.rotateZ(0.08);
  parts.push(spire);

  const sidePillar = new THREE.BoxGeometry(0.28, 0.76, 0.28);
  sidePillar.translate(0.36, 0.64, -0.14);
  sidePillar.rotateZ(-0.12);
  parts.push(sidePillar);

  return mergeStaticGeometries(parts);
}

function createWildflowerTexture() {
  if (!HAS_DOM) return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  const rand = mulberry32(42019);
  for (let i = 0; i < 46; i += 1) {
    const bx = 24 + rand() * 208;
    const h = 76 + rand() * 145;
    const sway = (rand() - 0.5) * 52;
    ctx.strokeStyle = i % 3 === 0 ? '#2b572e' : '#3a6f39';
    ctx.lineWidth = 2.6 + rand() * 2;
    ctx.beginPath();
    ctx.moveTo(bx, 254);
    ctx.quadraticCurveTo(bx + sway * 0.45, 254 - h * 0.55, bx + sway, 254 - h);
    ctx.stroke();

    const tipX = bx + sway;
    const tipY = 254 - h;
    const isWhite = i % 4 === 0;
    const petals = 5;
    const rad = 6 + rand() * 6;
    ctx.fillStyle = isWhite ? '#f8fafc' : i % 2 === 0 ? '#f472b6' : '#fb7185';
    for (let p = 0; p < petals; p += 1) {
      const a = (p / petals) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(
        tipX + Math.cos(a) * rad * 0.72,
        tipY + Math.sin(a) * rad * 0.72,
        rad * 0.58,
        rad * 0.42,
        a,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(tipX, tipY, rad * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createHangingVineTexture() {
  if (!HAS_DOM) return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 512);
  const rand = mulberry32(42077);

  for (let s = 0; s < 6; s += 1) {
    const sx = 24 + s * 42 + (rand() - 0.5) * 14;
    const len = 310 + rand() * 195;
    ctx.strokeStyle = '#234424';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.bezierCurveTo(sx + 16, len * 0.35, sx - 18, len * 0.7, sx + 8, len);
    ctx.stroke();

    for (let y = 14; y < len; y += 16) {
      const side = ((y / 16) | 0) % 2 === 0 ? 1 : -1;
      ctx.fillStyle = y % 32 === 0 ? '#4a7f3c' : '#31602c';
      ctx.save();
      ctx.translate(sx + Math.sin(y * 0.03) * 8 + side * 9, y);
      ctx.rotate(side * 0.65);
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMhsPortalCrestTexture() {
  if (!HAS_DOM) return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#474f4c';
  ctx.fillRect(0, 0, 512, 256);

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#6a726d');
  grad.addColorStop(0.5, '#4b534f');
  grad.addColorStop(1, '#313835');
  ctx.fillStyle = grad;
  ctx.fillRect(10, 10, 492, 236);

  ctx.strokeStyle = 'rgba(186, 230, 253, 0.78)';
  ctx.lineWidth = 4;
  ctx.strokeRect(20, 20, 472, 216);

  ctx.strokeStyle = 'rgba(217, 249, 157, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(76, 128);
  ctx.lineTo(132, 62);
  ctx.lineTo(380, 62);
  ctx.lineTo(436, 128);
  ctx.lineTo(380, 194);
  ctx.lineTo(132, 194);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = '#e2f2ee';
  ctx.font = '700 84px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MHS', 256, 122);

  ctx.fillStyle = '#a7f3d0';
  ctx.font = '600 20px sans-serif';
  ctx.fillText('SANCTUM OF THE CHOSEN SOUL', 256, 178);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createAbyssRuneFloorTexture() {
  if (!HAS_DOM) return null;
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;

  const drawRing = (r, width, alpha, dash = []) => {
    ctx.save();
    ctx.strokeStyle = `rgba(64, 234, 255, ${alpha})`;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.shadowColor = '#22e8ff';
    ctx.shadowBlur = 11;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  drawRing(466, 5.5, 0.86);
  drawRing(442, 2.2, 0.52, [22, 14]);
  drawRing(368, 4.5, 0.82);
  drawRing(344, 1.8, 0.48);
  drawRing(248, 4.0, 0.78);
  drawRing(142, 3.6, 0.72);
  drawRing(74, 2.6, 0.65, [12, 10]);

  ctx.save();
  ctx.strokeStyle = 'rgba(103, 240, 255, 0.66)';
  ctx.lineWidth = 2.6;
  ctx.shadowColor = '#22e8ff';
  ctx.shadowBlur = 8;
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 142, cy + Math.sin(a) * 142);
    ctx.lineTo(cx + Math.cos(a) * 466, cy + Math.sin(a) * 466);
    ctx.stroke();

    const midR = 404;
    const gx = cx + Math.cos(a + Math.PI / 12) * midR;
    const gy = cy + Math.sin(a + Math.PI / 12) * midR;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(a + Math.PI / 12 + Math.PI * 0.5);
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(13, 0);
    ctx.lineTo(0, 18);
    ctx.lineTo(-13, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const b = ((i + 2) / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 344, cy + Math.sin(a) * 344);
    ctx.lineTo(cx + Math.cos(b) * 344, cy + Math.sin(b) * 344);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createWaterfallMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.80 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float edge = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
        float topFade = 1.0 - smoothstep(0.88, 1.0, vUv.y);
        float botMist = smoothstep(0.0, 0.22, vUv.y);
        float n1 = noise(vec2(vUv.x * 11.0, vUv.y * 5.5 + uTime * 2.4));
        float n2 = noise(vec2(vUv.x * 23.0 + 3.1, vUv.y * 12.0 + uTime * 4.2));
        float streak = smoothstep(0.28, 0.86, n1 * 0.62 + n2 * 0.45);
        float foam = smoothstep(0.55, 0.92, streak + (1.0 - botMist) * 0.45);
        vec3 waterCol = mix(vec3(0.42, 0.74, 0.84), vec3(0.92, 0.98, 1.0), foam);
        float alpha = edge * topFade * (0.38 + streak * 0.56) * uOpacity;
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(waterCol, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function createPortalVortexMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpen: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpen;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float ang = atan(p.y, p.x);
        float swirl = sin(r * 14.0 - uTime * (2.2 + uOpen * 4.0) + ang * 4.0) * 0.5 + 0.5;
        float rings = sin(r * 22.0 - uTime * 3.0) * 0.5 + 0.5;
        vec3 sealedCol = vec3(0.11, 0.17, 0.21) * (0.65 + swirl * 0.35);
        vec3 openCol = mix(vec3(0.14, 0.84, 1.0), vec3(1.0, 0.86, 0.45), rings * 0.45) * (1.2 + swirl * 1.15);
        vec3 col = mix(sealedCol, openCol, uOpen);
        float edge = (1.0 - smoothstep(0.78, 1.0, r));
        float alpha = edge * (0.48 + uOpen * 0.48);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

// Dramatic soft-feathered volumetric ceiling light shaft shader for Stage 2 Abyss Sanctum
function createAbyssCeilingShaftMaterial(colorHex = 0x38d8f0, opacity = 0.085) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float ndv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float edgeSoft = pow(clamp(ndv, 0.0, 1.0), 2.15);
        float topFade = 1.0 - smoothstep(0.84, 1.0, vUv.y);
        float botFade = smoothstep(0.0, 0.34, vUv.y);
        float shimmer = 0.88 + 0.12 * sin(vUv.x * 16.0 + uTime * 0.65);
        float a = edgeSoft * topFade * botFade * shimmer * uOpacity;
        if (a < 0.004) discard;
        gl_FragColor = vec4(uColor * (0.85 + vUv.y * 0.28), a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function buildSanctuaryTerrainGeometry(noise) {
  const geo = new THREE.PlaneGeometry(180, 165, 112, 104);
  geo.rotateX(-Math.PI * 0.5);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i) - 4;
    pos.setZ(i, z);

    const ax = Math.abs(x);
    let y = 0;

    if (z <= 21.0 && z >= 13.0 && ax < 15.5) {
      const gapT = 1 - Math.abs((z - 17.0) / 4.2);
      const smoothDrop = gapT * gapT * (3 - 2 * gapT);
      y = -13.5 * clamp(smoothDrop * 1.18, 0, 1) + noise.fbm2D(x * 0.15, z * 0.15, 2) * 0.7;
    } else if (ax < 17.5 && z <= 43.0 && z >= -47.0) {
      const g = getGroundInfo('sanctuary', x, z, 0);
      y = g.solid ? g.y - 0.04 : -13.0;
      if (ax > 11.5 && z > -24.0 && z < 13.0 && x < -9.0) {
        const poolBowl = clamp(1 - Math.hypot((x + 13.0) / 7.5, (z - 1.5) / 11.5), 0, 1);
        y -= poolBowl * 1.35;
      }
    } else {
      const ridge = noise.fbm2D(x * 0.025, z * 0.025, 4, 2.05, 0.52);
      const cliffRise = clamp((ax - 17.5) / 18.0, 0, 1);
      const backWall = z < -46.0 ? clamp((-46.0 - z) / 14.0, 0, 1) : 0;
      const frontDrop = z > 42.0 ? clamp((z - 42.0) / 12.0, 0, 1) : 0;
      y =
        (cliffRise * cliffRise * 32.0 + backWall * 24.0) * (0.72 + ridge * 0.65) -
        frontDrop * 15.0 +
        noise.fbm2D(x * 0.08, z * 0.08, 3, 2.0, 0.5) * 3.6;
    }

    pos.setY(i, y);
  }
  geo.computeVertexNormals();
  return geo;
}

// Smooth undulating subterranean Abyss cavern floor/walls (zero harsh corduroy stripe walls!)
function buildAbyssCavernTerrainGeometry(noise) {
  const geo = new THREE.PlaneGeometry(176, 176, 72, 72);
  geo.rotateX(-Math.PI * 0.5);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    let y = -11.5;

    if (r < 25.0) {
      y = -10.0;
    } else if (r < 38.0) {
      const t = (r - 25.0) / 13.0;
      y = -11.5 + t * 4.5 + noise.fbm2D(x * 0.045, z * 0.045, 3) * 1.8;
    } else {
      const t = clamp((r - 38.0) / 44.0, 0, 1);
      const n = noise.fbm2D(x * 0.022, z * 0.022, 4);
      y = -7.0 + t * t * 34.0 * (0.72 + n * 0.48);
    }

    pos.setY(i, y);
  }
  geo.computeVertexNormals();
  return geo;
}

// Enclosed dark subterranean cavern vault ceiling arching overhead (hides open stars!)
function buildAbyssCeilingDomeGeometry(noise) {
  const geo = new THREE.SphereGeometry(86, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = noise.fbm2D(x * 0.04, z * 0.04, 3);
    const stalactite = Math.max(0, y / 86) * n * 8.5;
    pos.setXYZ(i, x, y * 0.56 + 10.0 - stalactite, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createSanctuaryWorld(scene, opts = {}) {
  const noise = new PerlinNoise2D(4207);
  const root = new THREE.Group();
  root.name = 'kiro-world-root';
  if (scene) scene.add(root);

  const stage1Group = new THREE.Group();
  stage1Group.name = 'stage-1-sky-sanctuary';
  const stage2Group = new THREE.Group();
  stage2Group.name = 'stage-2-abyss-sanctum';
  stage2Group.visible = false;
  root.add(stage1Group, stage2Group);

  const flagstonePbr = createMossyFlagstonePBR();
  const templeRuinsPbr = createTempleRuinsStonePBR();
  const obsidianPbr = createGaussianSobelPBR({
    preset: 'asphalt-gp',
    size: 512,
    repeatX: 4,
    repeatY: 4,
    normalStrength: 1.65,
    smoothPasses: 1,
    seed: 4243,
  });

  const pbrSets = [flagstonePbr, templeRuinsPbr, obsidianPbr];

  const sanctuarySplatMat = createBiomeSplatTerrain('alpine', {
    size: 512,
    uvScale: 0.14,
    cliffUvScale: 0.145,
    roughness: 0.94,
    normalStrength: 0.92,
    peakHeightStart: 30.0,
    peakHeightEnd: 60.0,
    seed: 4251,
  });

  const abyssSplatMat = createBiomeSplatTerrain('abyss-sanctum', {
    size: 512,
    uvScale: 0.09,
    cliffUvScale: 0.055,
    roughness: 0.94,
    normalStrength: 0.55,
    seed: 4261,
  });

  // Strictly matte weathered limestone flagstones (NO shiny wobble/waffle look!)
  const flagstoneMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2d8,
    map: flagstonePbr.map,
    normalMap: flagstonePbr.normalMap,
    roughnessMap: flagstonePbr.roughnessMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughness: 0.95,
    metalness: 0.02,
  });

  // Matte weathered sage-grey carved temple stone (NO orange cardboard stripes!)
  const templeStoneMat = new THREE.MeshStandardMaterial({
    color: 0xd6dcd4,
    map: templeRuinsPbr.map,
    normalMap: templeRuinsPbr.normalMap,
    roughnessMap: templeRuinsPbr.roughnessMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughness: 0.94,
    metalness: 0.03,
  });

  const skyIslandMat = new THREE.MeshStandardMaterial({
    color: 0x5c686a,
    normalMap: templeRuinsPbr.normalMap,
    roughnessMap: templeRuinsPbr.roughnessMap,
    roughness: 0.94,
    metalness: 0.04,
  });

  const skyIslandMossMat = new THREE.MeshStandardMaterial({
    color: 0x4b7444,
    roughness: 0.94,
    metalness: 0.0,
  });

  const portalRuneSeamMat = new THREE.MeshStandardMaterial({
    color: 0xb8f8ff,
    emissive: new THREE.Color(0x28e8ff),
    emissiveIntensity: 2.1,
    roughness: 0.24,
    metalness: 0.2,
  });

  const obsidianPillarMat = new THREE.MeshStandardMaterial({
    color: 0x162432,
    map: obsidianPbr.map,
    normalMap: obsidianPbr.normalMap,
    roughnessMap: obsidianPbr.roughnessMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughness: 0.68,
    metalness: 0.28,
  });

  const abyssVaultMat = new THREE.MeshStandardMaterial({
    color: 0x091622,
    normalMap: obsidianPbr.normalMap,
    roughness: 0.96,
    metalness: 0.06,
    side: THREE.BackSide,
  });

  const obsidianTrimMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: 0x132230,
    normalMap: obsidianPbr.normalMap,
    roughnessMap: obsidianPbr.roughnessMap,
    roughness: 0.28,
    metalness: 0.56,
    clearcoat: 0.90,
    clearcoatRoughness: 0.16,
  });

  const sanctuaryTerrainGeo = buildSanctuaryTerrainGeometry(noise);
  const sanctuaryTerrainMesh = new THREE.Mesh(sanctuaryTerrainGeo, sanctuarySplatMat);
  sanctuaryTerrainMesh.receiveShadow = true;
  stage1Group.add(sanctuaryTerrainMesh);

  const walkwayGroup = new THREE.Group();
  stage1Group.add(walkwayGroup);

  const dummy = new THREE.Object3D();
  const paverGeo = new THREE.BoxGeometry(2.65, 0.30, 2.25);
  const paverCoords = [];

  for (let z = 40; z >= 22; z -= 2.22) {
    for (let x = -3.6; x <= 3.6; x += 2.55) {
      paverCoords.push({ x, y: -0.07, z, sx: 1.0, sy: 1.0, sz: 1.0, ry: ((x + z) % 2 === 0 ? 0.02 : -0.02) });
    }
  }
  for (let z = 12.2; z >= -23.0; z -= 2.28) {
    const cx = Math.sin(z * 0.08) * 1.1;
    for (let lane = -1; lane <= 1; lane += 1) {
      const px = cx + lane * 2.45;
      const g = getGroundInfo('sanctuary', px, z, 0);
      paverCoords.push({ x: px, y: g.y - 0.07, z, sx: 0.98, sy: 1.0, sz: 0.98, ry: lane * 0.04 });
    }
  }
  for (let z = -36.8; z >= -44.2; z -= 2.3) {
    for (let x = -7.0; x <= 7.0; x += 2.55) {
      paverCoords.push({ x, y: STAGE_LAYOUT.sanctuary.terraceY - 0.09, z, sx: 1.02, sy: 1.0, sz: 1.02, ry: 0 });
    }
  }

  const paverInst = new THREE.InstancedMesh(paverGeo, flagstoneMat, paverCoords.length);
  paverInst.receiveShadow = true;
  for (let i = 0; i < paverCoords.length; i += 1) {
    const c = paverCoords[i];
    dummy.position.set(c.x, c.y, c.z);
    dummy.rotation.set(0, c.ry, 0);
    dummy.scale.set(c.sx, c.sy, c.sz);
    dummy.updateMatrix();
    paverInst.setMatrixAt(i, dummy.matrix);
  }
  paverInst.instanceMatrix.needsUpdate = true;
  walkwayGroup.add(paverInst);

  // Weathered mossy side-arch bridge ledge over the right flank of the cliff gap
  const sideArchBridge = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.72, 8.8), flagstoneMat);
  sideArchBridge.position.set(5.7, -0.14, 17.0);
  sideArchBridge.receiveShadow = true;
  walkwayGroup.add(sideArchBridge);

  // Craggy mossy broken stone stepping bridge segments (NO glowing neon trampoline hoops!)
  const floatingSlabMeshes = [];
  const craggySlabGeo = buildCraggyBridgeSlabGeometry();
  for (let i = 0; i < FLOATING_SLABS.length; i += 1) {
    const sl = FLOATING_SLABS[i];
    const g = new THREE.Group();
    g.position.set(sl.x, sl.baseY - 0.24, sl.z);
    const slabMesh = new THREE.Mesh(craggySlabGeo, flagstoneMat);
    slabMesh.receiveShadow = true;
    slabMesh.castShadow = true;
    slabMesh.rotation.y = i === 0 ? 0.08 : -0.11;
    g.add(slabMesh);
    walkwayGroup.add(g);
    floatingSlabMeshes.push({ group: g, def: sl });
  }

  const stairCount = 14;
  const stairGeo = new THREE.BoxGeometry(15.6, 0.42, 1.05);
  const stairInst = new THREE.InstancedMesh(stairGeo, flagstoneMat, stairCount);
  stairInst.receiveShadow = true;
  for (let i = 0; i < stairCount; i += 1) {
    const t = (i + 0.5) / stairCount;
    const z =
      STAGE_LAYOUT.sanctuary.stairsStartZ -
      t * (STAGE_LAYOUT.sanctuary.stairsStartZ - STAGE_LAYOUT.sanctuary.stairsEndZ);
    const y = t * STAGE_LAYOUT.sanctuary.terraceY - 0.16;
    dummy.position.set(0, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    stairInst.setMatrixAt(i, dummy.matrix);
  }
  stairInst.instanceMatrix.needsUpdate = true;
  walkwayGroup.add(stairInst);

  // Sculpted ancient fluted stone columns with stepped plinths & carved capitals (1 draw call!)
  const carvedColGeo = buildCarvedColumnGeometry();
  const ruinPillarSpots = [
    [-7.2, 0, 32], [7.2, 0, 32],
    [-7.2, 0, 22], [7.2, 0, 22],
    [-9.2, 0, 10], [9.2, 0, 10],
    [-10.0, 0, -8], [10.0, 0, -8],
    [-9.0, 0.35, -24], [9.0, 0.35, -24],
    [-9.0, 2.25, -30], [9.0, 2.25, -30],
    [-9.0, 4.15, -36], [9.0, 4.15, -36],
  ];
  const ruinPillarInst = new THREE.InstancedMesh(carvedColGeo, templeStoneMat, ruinPillarSpots.length);
  ruinPillarInst.receiveShadow = true;
  ruinPillarInst.castShadow = true;
  for (let i = 0; i < ruinPillarSpots.length; i += 1) {
    const [px, py, pz] = ruinPillarSpots[i];
    const hScale = i % 3 === 0 ? 1.15 : i % 2 === 0 ? 0.84 : 1.0;
    dummy.position.set(px, py - 0.08, pz);
    dummy.rotation.set(0, (i % 4) * (Math.PI * 0.5), 0);
    dummy.scale.set(1, hScale, 1);
    dummy.updateMatrix();
    ruinPillarInst.setMatrixAt(i, dummy.matrix);
  }
  ruinPillarInst.instanceMatrix.needsUpdate = true;
  stage1Group.add(ruinPillarInst);

  // Grand Ancient Carved Limestone Sanctum Portal Gate (sheet_3 row 2 cols 2-4)
  const portalGroup = new THREE.Group();
  portalGroup.position.set(
    STAGE_LAYOUT.sanctuary.portalX,
    STAGE_LAYOUT.sanctuary.portalY,
    STAGE_LAYOUT.sanctuary.portalZ
  );
  stage1Group.add(portalGroup);

  const gatePillarL = new THREE.Mesh(new THREE.BoxGeometry(3.2, 11.6, 2.8), templeStoneMat);
  gatePillarL.position.set(-4.8, 5.8, 0);
  gatePillarL.castShadow = true;
  gatePillarL.receiveShadow = true;
  const gatePillarR = new THREE.Mesh(new THREE.BoxGeometry(3.2, 11.6, 2.8), templeStoneMat);
  gatePillarR.position.set(4.8, 5.8, 0);
  gatePillarR.castShadow = true;
  gatePillarR.receiveShadow = true;

  const gateButtressL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 8.2, 3.5), templeStoneMat);
  gateButtressL.position.set(-6.9, 4.1, 0.35);
  const gateButtressR = new THREE.Mesh(new THREE.BoxGeometry(2.2, 8.2, 3.5), templeStoneMat);
  gateButtressR.position.set(6.9, 4.1, 0.35);

  const gateLintel = new THREE.Mesh(new THREE.BoxGeometry(14.8, 2.2, 3.4), templeStoneMat);
  gateLintel.position.set(0, 11.8, 0);
  gateLintel.castShadow = true;
  gateLintel.receiveShadow = true;
  const gateCornice = new THREE.Mesh(new THREE.BoxGeometry(16.2, 0.95, 4.0), flagstoneMat);
  gateCornice.position.set(0, 13.1, 0);
  const gatePediment = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.55, 2.9), templeStoneMat);
  gatePediment.position.set(0, 14.1, -0.1);

  const gateWingL = new THREE.Mesh(new THREE.BoxGeometry(8.0, 9.2, 2.2), templeStoneMat);
  gateWingL.position.set(-10.4, 4.6, 0.45);
  const gateWingR = new THREE.Mesh(new THREE.BoxGeometry(8.0, 9.2, 2.2), templeStoneMat);
  gateWingR.position.set(10.4, 4.6, 0.45);

  // Carved stone relief pilasters framing portal archway
  const gateDoorFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 9.2, 3.2), flagstoneMat);
  gateDoorFrameL.position.set(-3.35, 4.6, 0.15);
  const gateDoorFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.65, 9.2, 3.2), flagstoneMat);
  gateDoorFrameR.position.set(3.35, 4.6, 0.15);

  portalGroup.add(
    gatePillarL,
    gatePillarR,
    gateButtressL,
    gateButtressR,
    gateLintel,
    gateCornice,
    gatePediment,
    gateWingL,
    gateWingR,
    gateDoorFrameL,
    gateDoorFrameR
  );

  const crestTex = createMhsPortalCrestTexture();
  const crestMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: crestTex,
    roughness: 0.62,
    metalness: 0.25,
    emissive: new THREE.Color(0x0b2c36),
    emissiveIntensity: 0.35,
  });
  const crestMesh = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.95, 0.38), crestMat);
  crestMesh.position.set(0, 11.8, 1.72);
  portalGroup.add(crestMesh);

  const portalVortexMat = createPortalVortexMaterial();
  const portalVortexMesh = new THREE.Mesh(new THREE.CircleGeometry(3.2, 36), portalVortexMat);
  portalVortexMesh.position.set(0, 4.85, 0.12);
  portalVortexMesh.renderOrder = 6;
  portalGroup.add(portalVortexMesh);

  const portalRuneBand = new THREE.Mesh(new THREE.TorusGeometry(3.35, 0.12, 8, 32), portalRuneSeamMat);
  portalRuneBand.position.set(0, 4.85, 0.24);
  portalGroup.add(portalRuneBand);

  // ==================== Lush Sunlit Emerald Botanical Foliage ====================
  const foliageGroup = new THREE.Group();
  foliageGroup.name = 'sanctuary-botanical-foliage';
  stage1Group.add(foliageGroup);

  const foliageFactory = createBotanicalFoliageFactory({
    size: 512,
    anisotropy: 4,
    windStrength: 0.2,
  });

  // Shift Stage 1 foliage palette to sunlit emerald & moss-green sanctuary trees (matching sheet_3!)
  const mapleSpec = foliageFactory.buildTreeSpec('street-maple', { scale: 1.12, seed: 5101 });
  mapleSpec.canopyMat.color.setHex(0x8fd67c);
  const pineSpec = foliageFactory.buildTreeSpec('alpine-pine', { scale: 1.18, seed: 5309 });
  pineSpec.canopyMat.color.setHex(0x98d886);
  const oakSpec = foliageFactory.buildTreeSpec('autumn-oak', { scale: 1.04, seed: 5207 });
  oakSpec.canopyMat.color.setHex(0x64b868);

  const treeSpecs = [mapleSpec, pineSpec, oakSpec];
  const treeBuckets = [[], [], []];
  const treeRand = mulberry32(42901);

  const fixedTreeSpots = [
    [-16.2, -2, 0], [16.5, -4, 0], [-18.5, 11, 2], [17.8, 12, 0],
    [-15.5, -18, 0], [15.5, -19, 2], [-19.5, -31, 1], [19.5, -30, 1],
    [-14.2, 29, 2], [14.5, 28, 0], [-22.0, -40, 1], [22.0, -41, 1],
    [-12.5, -45, 0], [12.5, -45, 0],
  ];
  for (let i = 0; i < fixedTreeSpots.length; i += 1) {
    const [tx, tz, sp] = fixedTreeSpots[i];
    const g = getGroundInfo('sanctuary', tx, tz, 0);
    treeBuckets[sp].push({ x: tx, y: g.solid ? g.y : 0, z: tz, s: 0.94 + treeRand() * 0.42, ry: treeRand() * Math.PI * 2 });
  }
  for (let i = 0; i < 58; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const tx = side * (19.0 + treeRand() * 26.0);
    const tz = -54 + treeRand() * 98;
    const cliffY = clamp((Math.abs(tx) - 17.5) / 18.0, 0, 1);
    const ty = cliffY * cliffY * 22.0 + (treeRand() - 0.3) * 2.4;
    const sp = i % 3;
    treeBuckets[sp].push({ x: tx, y: ty, z: tz, s: 0.88 + treeRand() * 0.65, ry: treeRand() * Math.PI * 2 });
  }

  for (let s = 0; s < treeSpecs.length; s += 1) {
    const spec = treeSpecs[s];
    const list = treeBuckets[s];
    const trunkInst = new THREE.InstancedMesh(spec.trunkGeo, spec.trunkMat, list.length);
    const canopyInst = new THREE.InstancedMesh(spec.canopyGeo, spec.canopyMat, list.length);
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;
    canopyInst.receiveShadow = true;
    for (let i = 0; i < list.length; i += 1) {
      const it = list[i];
      dummy.position.set(it.x, it.y, it.z);
      dummy.rotation.set(0, it.ry, 0);
      dummy.scale.setScalar(it.s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      canopyInst.setMatrixAt(i, dummy.matrix);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    foliageGroup.add(trunkInst, canopyInst);
  }

  const undergrowthAlpine = createRoadsideUndergrowthAssets('alpine', {
    size: 512,
    sharedWindUniforms: foliageFactory.windUniforms,
    grassWidth: 1.55,
    grassHeight: 1.05,
  });

  const grassCount = 165;
  const grassInst = new THREE.InstancedMesh(undergrowthAlpine.grassGeo, undergrowthAlpine.grassMat, grassCount);

  // Sculpted cliff rock outcrops including dense craggy boulders lining BOTH chasm cliff faces (eliminates stretched cliff camo!)
  const chasmRocks = [];
  for (let x = -15.5; x <= 15.5; x += 2.6) {
    chasmRocks.push({ x: x + (treeRand() - 0.5) * 0.9, y: -1.8 - treeRand() * 1.6, z: 12.6, sx: 2.2 + treeRand() * 1.1, sy: 2.4 + treeRand() * 1.2, sz: 1.6 + treeRand() * 0.7 });
    chasmRocks.push({ x: x + (treeRand() - 0.5) * 0.9, y: -2.0 - treeRand() * 1.6, z: 21.4, sx: 2.2 + treeRand() * 1.1, sy: 2.4 + treeRand() * 1.2, sz: 1.6 + treeRand() * 0.7 });
    chasmRocks.push({ x: x + (treeRand() - 0.5) * 1.2, y: -5.4 - treeRand() * 2.0, z: 13.4, sx: 2.8 + treeRand() * 1.3, sy: 2.6 + treeRand() * 1.2, sz: 1.8 });
  }
  const roadsideRockCount = 46;
  const totalRocks = chasmRocks.length + roadsideRockCount;
  const rockInst = new THREE.InstancedMesh(undergrowthAlpine.rockGeo, undergrowthAlpine.rockMat, totalRocks);
  rockInst.receiveShadow = true;

  for (let i = 0; i < grassCount; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const gz = -34 + treeRand() * 72;
    if (gz <= 21.2 && gz >= 12.8) {
      dummy.scale.setScalar(0.0001);
    } else {
      const gx = side * (4.1 + treeRand() * 12.2);
      const g = getGroundInfo('sanctuary', gx, gz, 0);
      dummy.position.set(gx, g.solid ? g.y : 0, gz);
      dummy.rotation.set(0, treeRand() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.75 + treeRand() * 0.75);
    }
    dummy.updateMatrix();
    grassInst.setMatrixAt(i, dummy.matrix);
  }
  grassInst.instanceMatrix.needsUpdate = true;

  let rCursor = 0;
  for (let i = 0; i < chasmRocks.length; i += 1) {
    const cr = chasmRocks[i];
    dummy.position.set(cr.x, cr.y, cr.z);
    dummy.rotation.set(treeRand() * 0.4, treeRand() * Math.PI * 2, treeRand() * 0.3);
    dummy.scale.set(cr.sx, cr.sy, cr.sz);
    dummy.updateMatrix();
    rockInst.setMatrixAt(rCursor++, dummy.matrix);
  }
  for (let i = 0; i < roadsideRockCount; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const rz = -42 + treeRand() * 82;
    const rx = side * (8.5 + treeRand() * 14.5);
    const g = getGroundInfo('sanctuary', rx, rz, 0);
    dummy.position.set(rx, g.solid ? g.y + 0.1 : 0.2, rz);
    dummy.rotation.set(treeRand() * 0.4, treeRand() * Math.PI * 2, treeRand() * 0.4);
    dummy.scale.set(0.7 + treeRand() * 1.4, 0.55 + treeRand() * 0.95, 0.7 + treeRand() * 1.4);
    dummy.updateMatrix();
    rockInst.setMatrixAt(rCursor++, dummy.matrix);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  foliageGroup.add(grassInst, rockInst);

  const wildflowerTex = createWildflowerTexture();
  const wildflowerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: wildflowerTex,
    roughness: 0.86,
    metalness: 0.0,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
  });
  applyWindShader(wildflowerMat, {
    sharedUniforms: foliageFactory.windUniforms,
    windStrength: 0.16,
    baseY: 0.0,
    frequency: 1.9,
  });

  const flowerGeoA = new THREE.PlaneGeometry(1.5, 0.94);
  flowerGeoA.translate(0, 0.44, 0);
  const flowerCount = 155;
  const flowerInst = new THREE.InstancedMesh(flowerGeoA, wildflowerMat, flowerCount);
  for (let i = 0; i < flowerCount; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const fz = -22 + treeRand() * 58;
    if (fz <= 21.4 && fz >= 12.6) {
      dummy.scale.setScalar(0.0001);
    } else {
      const fx = side * (3.6 + treeRand() * 10.6);
      const g = getGroundInfo('sanctuary', fx, fz, 0);
      dummy.position.set(fx, g.solid ? g.y - 0.02 : 0, fz);
      dummy.rotation.set(0, treeRand() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.75 + treeRand() * 0.75);
    }
    dummy.updateMatrix();
    flowerInst.setMatrixAt(i, dummy.matrix);
  }
  flowerInst.instanceMatrix.needsUpdate = true;
  foliageGroup.add(flowerInst);

  const vineTex = createHangingVineTexture();
  const vineMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: vineTex,
    roughness: 0.88,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
  });
  const vineGeo = new THREE.PlaneGeometry(3.2, 6.8);
  const vineSpots = [
    [-5.2, 11.4, -40.8, 0], [5.2, 11.4, -40.8, 0],
    [-9.6, 10.2, -40.8, 0], [9.6, 10.2, -40.8, 0],
    [-19.0, 14.0, 8.0, Math.PI * 0.48], [19.0, 14.0, 6.0, -Math.PI * 0.48],
    [-19.5, 16.0, -14.0, Math.PI * 0.45], [19.5, 16.0, -16.0, -Math.PI * 0.45],
    // Cascading cliff-chasm vines draping cleanly down the drop wall (below meadow lip)
    [-9.5, -3.7, 13.0, 0], [-4.8, -3.7, 13.0, 0], [3.2, -3.7, 13.0, 0], [9.2, -3.7, 13.0, 0],
  ];
  const vineInst = new THREE.InstancedMesh(vineGeo, vineMat, vineSpots.length);
  for (let i = 0; i < vineSpots.length; i += 1) {
    const [vx, vy, vz, vry] = vineSpots[i];
    dummy.position.set(vx, vy, vz);
    dummy.rotation.set(0, vry, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    vineInst.setMatrixAt(i, dummy.matrix);
  }
  vineInst.instanceMatrix.needsUpdate = true;
  foliageGroup.add(vineInst);

  const waterfallMat = createWaterfallMaterial();
  const waterfallSpecs = [
    { x: -24.5, y: 11.5, z: 2.0, w: 6.4, h: 26.0, ry: Math.PI * 0.42 },
    { x: 26.5, y: 15.0, z: -12.0, w: 7.6, h: 32.0, ry: -Math.PI * 0.44 },
    { x: -28.0, y: 18.0, z: -28.0, w: 8.2, h: 36.0, ry: Math.PI * 0.36 },
    { x: 22.0, y: 13.0, z: 16.0, w: 5.4, h: 28.0, ry: -Math.PI * 0.5 },
  ];
  const waterfallMeshes = [];
  for (let i = 0; i < waterfallSpecs.length; i += 1) {
    const wf = waterfallSpecs[i];
    const m = new THREE.Mesh(new THREE.PlaneGeometry(wf.w, wf.h), waterfallMat);
    m.position.set(wf.x, wf.y, wf.z);
    m.rotation.y = wf.ry;
    m.renderOrder = 4;
    stage1Group.add(m);
    waterfallMeshes.push(m);
  }

  // Varied Craggy Floating Stone Sky Islands crowned with mossy emerald greenery (ZERO inverted smooth cones!)
  const skyIslandGeo = buildFloatingSkyIslandGeometry();
  const skyIslandCapGeo = new THREE.SphereGeometry(0.95, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5);
  skyIslandCapGeo.scale(1.18, 0.36, 1.04);
  skyIslandCapGeo.translate(0, 0.32, 0);

  const monolithSpecs = [
    { x: -54, y: 46, z: -138, sx: 6.4, sy: 5.8, sz: 5.4, phase: 0.2, tilt: 0.07 },
    { x: -12, y: 58, z: -162, sx: 7.8, sy: 6.8, sz: 6.6, phase: 1.4, tilt: -0.05 },
    { x: 42, y: 49, z: -146, sx: 6.6, sy: 5.6, sz: 5.8, phase: 2.5, tilt: 0.06 },
    { x: 76, y: 39, z: -112, sx: 4.8, sy: 4.4, sz: 4.5, phase: 3.7, tilt: -0.08 },
    { x: -74, y: 38, z: -108, sx: 5.0, sy: 4.6, sz: 4.6, phase: 4.6, tilt: 0.09 },
  ];
  const monolithInst = new THREE.InstancedMesh(skyIslandGeo, skyIslandMat, monolithSpecs.length);
  const monolithCapInst = new THREE.InstancedMesh(skyIslandCapGeo, skyIslandMossMat, monolithSpecs.length);
  stage1Group.add(monolithInst, monolithCapInst);

  const stage1Shafts = [];
  const shaftSpots1 = [
    { x: -12, y: 24, z: 6, rz: -0.26, len: 32, rad: 3.2, col: 0xffe8b0 },
    { x: 10, y: 26, z: -14, rz: 0.22, len: 34, rad: 3.4, col: 0xdff7e8 },
    { x: 0, y: 28, z: -38, rz: -0.1, len: 30, rad: 4.2, col: 0xd2f5ff },
    { x: -14, y: 22, z: -26, rz: -0.2, len: 28, rad: 2.8, col: 0xffe4a8 },
  ];
  for (let i = 0; i < shaftSpots1.length; i += 1) {
    const sh = shaftSpots1[i];
    const beam = createVolumetricBeam(sh.col, sh.len, sh.rad, 0.14);
    beam.position.set(sh.x, sh.y, sh.z);
    beam.rotation.set(0.14, 0, sh.rz);
    stage1Group.add(beam);
    stage1Shafts.push(beam);
  }

  // ==================== STAGE 2: ENCLOSED SUBTERRANEAN ABYSS SANCTUM ====================
  const abyssTerrainGeo = buildAbyssCavernTerrainGeometry(noise);
  const abyssTerrainMesh = new THREE.Mesh(abyssTerrainGeo, abyssSplatMat);
  abyssTerrainMesh.receiveShadow = true;
  stage2Group.add(abyssTerrainMesh);

  // Enclosed dark subterranean cavern ceiling dome (ZERO starry open sky!)
  const abyssVaultGeo = buildAbyssCeilingDomeGeometry(noise);
  const abyssVaultMesh = new THREE.Mesh(abyssVaultGeo, abyssVaultMat);
  stage2Group.add(abyssVaultMesh);

  const arenaBaseGeo = new THREE.CylinderGeometry(25.4, 26.8, 1.4, 48);
  const arenaBaseMesh = new THREE.Mesh(arenaBaseGeo, obsidianPillarMat);
  arenaBaseMesh.position.set(0, -0.72, 0);
  arenaBaseMesh.receiveShadow = true;
  stage2Group.add(arenaBaseMesh);

  const arenaRimMesh = new THREE.Mesh(new THREE.TorusGeometry(25.3, 0.42, 10, 48), obsidianTrimMat);
  arenaRimMesh.rotation.x = Math.PI * 0.5;
  arenaRimMesh.position.set(0, 0.08, 0);
  stage2Group.add(arenaRimMesh);

  const causewayMesh = new THREE.Mesh(new THREE.BoxGeometry(7.8, 1.2, 11.5), obsidianPillarMat);
  causewayMesh.position.set(0, -0.62, 28.5);
  causewayMesh.receiveShadow = true;
  stage2Group.add(causewayMesh);

  const runeFloorTex = createAbyssRuneFloorTexture();
  const runeFloorMat = new THREE.MeshBasicMaterial({
    map: runeFloorTex,
    color: 0x67f0ff,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const runeFloorMesh = new THREE.Mesh(new THREE.CircleGeometry(24.8, 48), runeFloorMat);
  runeFloorMesh.rotation.x = -Math.PI * 0.5;
  runeFloorMesh.position.set(0, 0.025, 0);
  runeFloorMesh.renderOrder = 3;
  stage2Group.add(runeFloorMesh);

  const pillarCount = 12;
  const abyssPillarGeo = new THREE.CylinderGeometry(1.18, 1.74, 34.0, 8);
  const abyssPillarInst = new THREE.InstancedMesh(abyssPillarGeo, obsidianPillarMat, pillarCount);
  abyssPillarInst.receiveShadow = true;
  const abyssBandGeo = new THREE.TorusGeometry(1.52, 0.065, 6, 12);
  const abyssBandInst = new THREE.InstancedMesh(abyssBandGeo, portalRuneSeamMat, pillarCount);

  for (let i = 0; i < pillarCount; i += 1) {
    const a = (i / pillarCount) * Math.PI * 2 + 0.26;
    const rad = 28.4 + (i % 2) * 2.2;
    const px = Math.cos(a) * rad;
    const pz = Math.sin(a) * rad;
    const hScale = 0.92 + (i % 3) * 0.14;
    dummy.position.set(px, 14.5 * hScale, pz);
    dummy.rotation.set(0, -a, (i % 2 === 0 ? 1 : -1) * 0.04);
    dummy.scale.set(1, hScale, 1);
    dummy.updateMatrix();
    abyssPillarInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, 5.2 + (i % 3) * 1.4, pz);
    dummy.rotation.set(Math.PI * 0.5, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    abyssBandInst.setMatrixAt(i, dummy.matrix);
  }
  abyssPillarInst.instanceMatrix.needsUpdate = true;
  abyssBandInst.instanceMatrix.needsUpdate = true;
  stage2Group.add(abyssPillarInst, abyssBandInst);

  const abyssUndergrowth = createRoadsideUndergrowthAssets('abyss-sanctum', {
    size: 512,
    sharedWindUniforms: foliageFactory.windUniforms,
    grassWidth: 1.5,
    grassHeight: 1.0,
  });
  const abyssFernCount = 36;
  const abyssFernInst = new THREE.InstancedMesh(abyssUndergrowth.grassGeo, abyssUndergrowth.grassMat, abyssFernCount);
  for (let i = 0; i < abyssFernCount; i += 1) {
    const a = (i / abyssFernCount) * Math.PI * 2;
    const r = 24.4 + (i % 3) * 0.45;
    dummy.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
    dummy.rotation.set(0, -a, 0);
    dummy.scale.setScalar(0.72 + (i % 3) * 0.24);
    dummy.updateMatrix();
    abyssFernInst.setMatrixAt(i, dummy.matrix);
  }
  abyssFernInst.instanceMatrix.needsUpdate = true;
  stage2Group.add(abyssFernInst);

  // 6 Atmospheric Volumetric Cyan Ceiling Light Shafts framing the arena & backlighting the Abyss Guardian
  const stage2Shafts = [];
  const stage2ShaftMats = [];
  const abyssShaftGeo = new THREE.CylinderGeometry(1.15, 3.8, 34.0, 20, 1, true);
  const shaftSpots2 = [
    { x: 0, y: 17, z: -18.5, rx: 0.14, rz: 0.04, sx: 1.25, op: 0.095, col: 0x3ce4f8 },
    { x: -13.5, y: 17, z: -14, rx: 0.08, rz: -0.18, sx: 0.92, op: 0.082, col: 0x26d0e8 },
    { x: 13.5, y: 17, z: -14, rx: 0.08, rz: 0.18, sx: 0.92, op: 0.082, col: 0x26d0e8 },
    { x: -17, y: 16, z: 4, rx: -0.04, rz: -0.16, sx: 0.82, op: 0.072, col: 0x4ae0d4 },
    { x: 17, y: 16, z: 4, rx: -0.04, rz: 0.16, sx: 0.82, op: 0.072, col: 0x4ae0d4 },
    { x: 0, y: 17, z: 18, rx: -0.10, rz: 0.0, sx: 0.95, op: 0.065, col: 0x38d8f0 },
  ];
  for (let i = 0; i < shaftSpots2.length; i += 1) {
    const sh = shaftSpots2[i];
    const mat = createAbyssCeilingShaftMaterial(sh.col, sh.op);
    const beam = new THREE.Mesh(abyssShaftGeo, mat);
    beam.position.set(sh.x, sh.y, sh.z);
    beam.rotation.set(sh.rx, 0, sh.rz);
    beam.scale.set(sh.sx, 1, sh.sx);
    beam.renderOrder = 6;
    stage2Group.add(beam);
    stage2Shafts.push(beam);
    stage2ShaftMats.push(mat);
  }

  let activeStage = 'sanctuary';
  let stage1Reflector = null;
  let stage2Reflector = null;
  let portalOpenVisual = 0;

  function initPlanarReflections(planarManager) {
    if (!planarManager) return;

    stage1Reflector = planarManager.addReflector({
      id: 'stage1-plunge-pool',
      width: 16.5,
      height: 23.0,
      planeY: -0.18,
      position: [-13.2, -0.18, 1.5],
      isLargeWater: true,
      puddleShape: false,
      color: 0x1b4c5a,
      tintOpacity: 0.34,
      opacity: 0.90,
      distortion: 0.014,
      skyHorizon: 0xdae8df,
      skyZenith: 0x3b76a8,
      forwardRange: 95,
      backRange: 65,
      activePredicate: () => activeStage === 'sanctuary',
    });
    stage1Group.add(stage1Reflector.mesh);

    const arenaMirrorGeo = new THREE.CircleGeometry(24.9, 44);
    arenaMirrorGeo.rotateX(-Math.PI * 0.5);
    stage2Reflector = planarManager.addReflector({
      id: 'stage2-abyss-floor',
      meshOrGeo: arenaMirrorGeo,
      width: 50.0,
      height: 50.0,
      planeY: 0.008,
      position: [0, 0.008, 0],
      isLargeWater: true,
      puddleShape: false,
      color: 0x091622,
      tintOpacity: 0.48,
      opacity: 0.78,
      distortion: 0.004,
      skyHorizon: 0x143c4e,
      skyZenith: 0x06131f,
      forwardRange: 80,
      backRange: 80,
      activePredicate: () => activeStage === 'abyss',
    });
    stage2Group.add(stage2Reflector.mesh);
  }

  function setStage(nextStage) {
    activeStage = nextStage === 'abyss' ? 'abyss' : 'sanctuary';
    stage1Group.visible = activeStage === 'sanctuary';
    stage2Group.visible = activeStage === 'abyss';
    return activeStage;
  }

  function setBothStagesVisibleForPrewarm(on) {
    if (on) {
      stage1Group.visible = true;
      stage2Group.visible = true;
    } else {
      setStage(activeStage);
    }
  }

  function setVisualFlags({ foliage = true, volumetric = true, shadows = true } = {}) {
    foliageGroup.visible = Boolean(foliage);
    abyssFernInst.visible = Boolean(foliage);
    for (let i = 0; i < stage1Shafts.length; i += 1) {
      stage1Shafts[i].visible = Boolean(volumetric);
    }
    for (let i = 0; i < stage2Shafts.length; i += 1) {
      stage2Shafts[i].visible = Boolean(volumetric);
    }
    ruinPillarInst.castShadow = Boolean(shadows);
    gatePillarL.castShadow = Boolean(shadows);
    gatePillarR.castShadow = Boolean(shadows);
    gateLintel.castShadow = Boolean(shadows);
  }

  function update(dt, time, portalIsOpen = false) {
    foliageFactory.updateWind(dt);
    waterfallMat.uniforms.uTime.value = time;

    const targetOpen = portalIsOpen ? 1.0 : 0.0;
    portalOpenVisual += (targetOpen - portalOpenVisual) * Math.min(1, dt * 3.5);
    portalVortexMat.uniforms.uTime.value = time;
    portalVortexMat.uniforms.uOpen.value = portalOpenVisual;

    if (activeStage === 'sanctuary') {
      for (let i = 0; i < floatingSlabMeshes.length; i += 1) {
        const { group, def } = floatingSlabMeshes[i];
        group.position.y = def.baseY - 0.24 + Math.sin(time * 1.9 + def.phase) * def.bobAmp;
      }

      for (let i = 0; i < monolithSpecs.length; i += 1) {
        const m = monolithSpecs[i];
        const bob = Math.sin(time * 0.52 + m.phase) * 1.25;
        dummy.position.set(m.x, m.y + bob, m.z);
        dummy.rotation.set(m.tilt, time * 0.05 + m.phase, m.tilt * 0.7);
        dummy.scale.set(m.sx, m.sy, m.sz);
        dummy.updateMatrix();
        monolithInst.setMatrixAt(i, dummy.matrix);
        monolithCapInst.setMatrixAt(i, dummy.matrix);
      }
      monolithInst.instanceMatrix.needsUpdate = true;
      monolithCapInst.instanceMatrix.needsUpdate = true;
    } else {
      runeFloorMat.opacity = 0.66 + Math.sin(time * 2.6) * 0.10;
      runeFloorMesh.rotation.z = time * 0.02;
      for (let i = 0; i < stage2ShaftMats.length; i += 1) {
        stage2ShaftMats[i].uniforms.uTime.value = time;
      }
    }
  }

  function getVolumetricShaftCount() {
    return activeStage === 'abyss' ? stage2Shafts.length : stage1Shafts.length;
  }

  function dispose() {
    if (root.parent) root.parent.remove(root);
    foliageFactory.dispose();
    undergrowthAlpine.dispose();
    abyssUndergrowth.dispose();
    sanctuarySplatMat.dispose();
    abyssSplatMat.dispose();
    for (let i = 0; i < pbrSets.length; i += 1) pbrSets[i].dispose();
    if (wildflowerTex) wildflowerTex.dispose();
    if (vineTex) vineTex.dispose();
    if (crestTex) crestTex.dispose();
    if (runeFloorTex) runeFloorTex.dispose();
    sanctuaryTerrainGeo.dispose();
    abyssTerrainGeo.dispose();
    abyssVaultGeo.dispose();
    paverGeo.dispose();
    craggySlabGeo.dispose();
    stairGeo.dispose();
    carvedColGeo.dispose();
    flowerGeoA.dispose();
    vineGeo.dispose();
    skyIslandGeo.dispose();
    skyIslandCapGeo.dispose();
    arenaBaseGeo.dispose();
    abyssPillarGeo.dispose();
    abyssBandGeo.dispose();
    abyssShaftGeo.dispose();
    for (let i = 0; i < stage2ShaftMats.length; i += 1) stage2ShaftMats[i].dispose();
    flagstoneMat.dispose();
    templeStoneMat.dispose();
    skyIslandMat.dispose();
    skyIslandMossMat.dispose();
    portalRuneSeamMat.dispose();
    obsidianPillarMat.dispose();
    abyssVaultMat.dispose();
    obsidianTrimMat.dispose();
    crestMat.dispose();
    portalVortexMat.dispose();
    wildflowerMat.dispose();
    vineMat.dispose();
    waterfallMat.dispose();
    runeFloorMat.dispose();
  }

  return {
    group: root,
    stage1Group,
    stage2Group,
    noise,
    pbrSets,
    foliageFactory,
    getSurfaceBump: getSurfaceBumpPure,
    initPlanarReflections,
    setStage,
    setBothStagesVisibleForPrewarm,
    setVisualFlags,
    getVolumetricShaftCount,
    update,
    dispose,
  };
}
