import {
  THREE,
  PerlinNoise2D,
  createGaussianSobelPBR,
  createBiomeSplatTerrain,
  createBotanicalFoliageFactory,
  createRoadsideUndergrowthAssets,
  createPhysicalAutoMaterial,
  createVolumetricHeadlightRig,
} from '../../../js/three-realism-suite.js';
import { ARENA, FENCE_SEGMENTS, PROP_BLUEPRINTS } from './combat-physics.js';

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';

function buildKillhouseConcreteFloorPBR(anisotropy = 8) {
  const size = HAS_DOM ? 2048 : 64;
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([36, 44, 54, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    const norm = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1, THREE.RGBAFormat);
    norm.needsUpdate = true;
    const rough = new THREE.DataTexture(new Uint8Array([165, 165, 165, 255]), 1, 1, THREE.RGBAFormat);
    rough.needsUpdate = true;
    return { map: tex, normalMap: norm, roughnessMap: rough, dispose() {} };
  }

  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const s = size / 2048;

  ctx.fillStyle = '#202731';
  ctx.fillRect(0, 0, size, size);

  const noise = new PerlinNoise2D(4507);
  const cols = 12;
  const rows = 8;
  const tileW = size / cols;
  const tileH = size / rows;

  for (let r = 0; r < rows; r += 1) {
    for (let col = 0; col < cols; col += 1) {
      const n = noise.fbm2D(col * 0.72 + 1.3, r * 0.84 - 0.7, 3, 2.0, 0.5);
      const base = Math.round(31 + n * 16);
      ctx.fillStyle = `rgb(${base},${base + 6},${base + 13})`;
      ctx.fillRect(col * tileW + 2, r * tileH + 2, tileW - 4, tileH - 4);
    }
  }

  for (let i = 0; i < 6500; i += 1) {
    const x = ((i * 733) % 2048) * s;
    const y = ((i * 1297) % 2048) * s;
    const rad = (1.5 + (i % 7) * 1.4) * s;
    const dark = (i & 1) === 0;
    ctx.fillStyle = dark ? 'rgba(12,16,22,0.16)' : 'rgba(92,106,124,0.11)';
    ctx.fillRect(x, y, rad, rad);
  }

  for (let i = 0; i < 28; i += 1) {
    const ox = (180 + ((i * 389) % 1680)) * s;
    const oy = (160 + ((i * 613) % 1720)) * s;
    const rad = (34 + (i % 5) * 24) * s;
    const g = ctx.createRadialGradient(ox, oy, 4 * s, ox, oy, rad);
    g.addColorStop(0, 'rgba(10,13,18,0.34)');
    g.addColorStop(1, 'rgba(10,13,18,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ox, oy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(10,14,19,0.78)';
  ctx.lineWidth = 4 * s;
  for (let col = 1; col < cols; col += 1) {
    ctx.beginPath();
    ctx.moveTo(col * tileW, 0);
    ctx.lineTo(col * tileW, size);
    ctx.stroke();
  }
  for (let r = 1; r < rows; r += 1) {
    ctx.beginPath();
    ctx.moveTo(0, r * tileH);
    ctx.lineTo(size, r * tileH);
    ctx.stroke();
  }

  function drawHazardStrip(yPx, heightPx, x0, x1) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, yPx, x1 - x0, heightPx);
    ctx.clip();
    ctx.fillStyle = '#c48d1e';
    ctx.fillRect(x0, yPx, x1 - x0, heightPx);
    ctx.fillStyle = '#181e26';
    const step = 42 * s;
    for (let x = x0 - heightPx * 2; x < x1 + heightPx * 2; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, yPx);
      ctx.lineTo(x + step * 0.5, yPx);
      ctx.lineTo(x + step * 0.5 - heightPx, yPx + heightPx);
      ctx.lineTo(x - heightPx, yPx + heightPx);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  const firingLineY = 1496 * s;
  drawHazardStrip(firingLineY, 22 * s, 48 * s, 2000 * s);

  ctx.strokeStyle = 'rgba(196, 148, 42, 0.58)';
  ctx.lineWidth = 5 * s;
  ctx.setLineDash([28 * s, 20 * s]);
  ctx.beginPath();
  ctx.moveTo(72 * s, 960 * s);
  ctx.lineTo(1976 * s, 960 * s);
  ctx.stroke();
  ctx.setLineDash([]);

  const powerBoxes = [
    [320, 128, 340, 165],
    [1380, 128, 340, 165],
  ];
  ctx.strokeStyle = '#c89222';
  ctx.lineWidth = 5 * s;
  for (let i = 0; i < powerBoxes.length; i += 1) {
    const [bx, by, bw, bh] = powerBoxes[i];
    ctx.strokeRect(bx * s, by * s, bw * s, bh * s);
  }

  ctx.fillStyle = 'rgba(210, 162, 54, 0.84)';
  ctx.font = `bold ${Math.round(32 * s)}px monospace`;
  ctx.textAlign = 'left';
  ctx.fillText('FIRING LINE 01 <<<', 150 * s, firingLineY - 18 * s);
  ctx.fillText('>>> FIRING LINE 01 <<<', 1120 * s, firingLineY - 18 * s);

  ctx.fillStyle = 'rgba(204, 214, 226, 0.62)';
  ctx.font = `bold ${Math.round(38 * s)}px monospace`;
  ctx.textAlign = 'center';
  ctx.fillText('C-02', 930 * s, 1082 * s);
  ctx.font = `bold ${Math.round(24 * s)}px monospace`;
  ctx.fillText('COVER TEST', 930 * s, 1116 * s);

  ctx.fillStyle = 'rgba(196, 152, 54, 0.72)';
  ctx.font = `bold ${Math.round(26 * s)}px monospace`;
  ctx.fillText('SERVICE', 1420 * s, 830 * s);
  ctx.fillText('ACCESS <<', 1420 * s, 862 * s);

  ctx.fillText('POWER UNIT', 490 * s, 218 * s);
  ctx.fillText('POWER UNIT', 1550 * s, 218 * s);

  ctx.fillStyle = 'rgba(196, 206, 218, 0.52)';
  ctx.font = `bold ${Math.round(28 * s)}px monospace`;
  ctx.fillText('IMPACT ZONE', 540 * s, 540 * s);
  ctx.fillText('SUPPLY >>', 1730 * s, 1340 * s);

  ctx.fillStyle = 'rgba(224, 174, 62, 0.66)';
  ctx.font = `bold ${Math.round(26 * s)}px monospace`;
  ctx.fillText('MHS RANGE · SECTOR 07', 1024 * s, 1620 * s);

  ctx.fillStyle = 'rgba(216, 224, 234, 0.34)';
  ctx.beginPath();
  ctx.moveTo(1024 * s, 1295 * s);
  ctx.lineTo(1058 * s, 1348 * s);
  ctx.lineTo(1038 * s, 1348 * s);
  ctx.lineTo(1038 * s, 1396 * s);
  ctx.lineTo(1010 * s, 1396 * s);
  ctx.lineTo(1010 * s, 1348 * s);
  ctx.lineTo(990 * s, 1348 * s);
  ctx.closePath();
  ctx.fill();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  map.needsUpdate = true;

  const detailPbr = buildMatteConcreteDetailPBR(512, anisotropy);

  return {
    map,
    normalMap: detailPbr.normalMap,
    roughnessMap: detailPbr.roughnessMap,
    dispose() {
      map.dispose();
      detailPbr.dispose();
    },
  };
}

function buildMatteConcreteDetailPBR(size = 512, anisotropy = 8) {
  const w = HAS_DOM ? size : 32;
  const h = HAS_DOM ? size : 32;
  const hField = new Float32Array(w * h);
  const rBytes = new Uint8Array(w * h * 4);
  const nBytes = new Uint8Array(w * h * 4);

  function hash2(ix, iy) {
    let n = Math.imul(ix | 0, 374761393) + Math.imul(iy | 0, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  for (let y = 0; y < h; y += 1) {
    const v = y / h;
    const jointV = Math.abs(v - 0.5) < 0.008 || v < 0.006 || v > 0.994 ? 1 : 0;
    for (let x = 0; x < w; x += 1) {
      const u = x / w;
      const jointU = Math.abs(u - 0.5) < 0.008 || u < 0.006 || u > 0.994 ? 1 : 0;
      const idx = y * w + x;
      const fine = hash2(x, y);
      const med = hash2(x >> 2, y >> 2);
      const broad = hash2(x >> 4, y >> 4);
      const joint = jointU || jointV ? 0.28 : 0.0;
      hField[idx] = 0.52 + (fine - 0.5) * 0.16 + (med - 0.5) * 0.10 + (broad - 0.5) * 0.06 - joint;
      const rough = Math.min(0.95, Math.max(0.82, 0.87 + (fine - 0.5) * 0.06 + (broad - 0.5) * 0.05 + joint * 0.12));
      const rv = Math.round(rough * 255);
      const o = idx * 4;
      rBytes[o] = rv;
      rBytes[o + 1] = rv;
      rBytes[o + 2] = rv;
      rBytes[o + 3] = 255;
    }
  }

  const smooth = new Float32Array(w * h);
  for (let y = 0; y < h; y += 1) {
    const ym = (y - 1 + h) % h;
    const yp = (y + 1) % h;
    for (let x = 0; x < w; x += 1) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      smooth[y * w + x] =
        (hField[ym * w + xm] + 2 * hField[ym * w + x] + hField[ym * w + xp] +
          2 * hField[y * w + xm] + 4 * hField[y * w + x] + 2 * hField[y * w + xp] +
          hField[yp * w + xm] + 2 * hField[yp * w + x] + hField[yp * w + xp]) * 0.0625;
    }
  }

  const strength = 0.85;
  for (let y = 0; y < h; y += 1) {
    const ym = (y - 1 + h) % h;
    const yp = (y + 1) % h;
    for (let x = 0; x < w; x += 1) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      const tl = smooth[ym * w + xm];
      const t = smooth[ym * w + x];
      const tr = smooth[ym * w + xp];
      const l = smooth[y * w + xm];
      const r = smooth[y * w + xp];
      const bl = smooth[yp * w + xm];
      const b = smooth[yp * w + x];
      const br = smooth[yp * w + xp];
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1.0);
      const o = (y * w + x) * 4;
      nBytes[o] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      nBytes[o + 1] = Math.round((dy * inv * 0.5 + 0.5) * 255);
      nBytes[o + 2] = Math.round((1.0 * inv * 0.5 + 0.5) * 255);
      nBytes[o + 3] = 255;
    }
  }

  function makeRepeatTex(bytes) {
    if (HAS_DOM) {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const c2 = canvas.getContext('2d');
      const img = c2.createImageData(w, h);
      img.data.set(bytes);
      c2.putImageData(img, 0, 0);
      const t = new THREE.CanvasTexture(canvas);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(6, 4);
      t.anisotropy = anisotropy;
      t.colorSpace = THREE.NoColorSpace;
      t.needsUpdate = true;
      return t;
    }
    const t = new THREE.DataTexture(bytes, w, h, THREE.RGBAFormat);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 4);
    t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  }

  const normalMap = makeRepeatTex(nBytes);
  const roughnessMap = makeRepeatTex(rBytes);
  return {
    normalMap,
    roughnessMap,
    dispose() {
      normalMap.dispose();
      roughnessMap.dispose();
    },
  };
}

function createChainLinkTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([140, 150, 160, 200]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, s, s);

  ctx.strokeStyle = '#9aa6b4';
  ctx.lineWidth = 4.2;
  const step = 32;
  for (let i = -s; i < s * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + s, s);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + s, 0);
    ctx.lineTo(i, s);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createCrateTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([142, 102, 62, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8b633c';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#735030';
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(0, y, 256, 4);
  }
  ctx.strokeStyle = '#5a3d22';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, 234, 234);

  ctx.beginPath();
  ctx.moveTo(22, 22);
  ctx.lineTo(234, 234);
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#7d5935';
  ctx.stroke();

  ctx.fillStyle = '#241a10';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('MHS', 128, 118);
  ctx.font = 'bold 20px monospace';
  ctx.fillText('ARMORY', 128, 146);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createBarrelTexture(variant) {
  if (!HAS_DOM) {
    const col = variant === 'barrel-red' ? [178, 42, 34, 255] : [86, 102, 54, 255];
    const tex = new THREE.DataTexture(new Uint8Array(col), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = variant === 'barrel-red' ? '#9e2620' : '#4d5c34';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#e0a024';
  ctx.fillRect(0, 96, 256, 48);
  ctx.fillStyle = '#1d1e1c';
  for (let x = -32; x < 288; x += 42) {
    ctx.beginPath();
    ctx.moveTo(x, 96);
    ctx.lineTo(x + 20, 96);
    ctx.lineTo(x + 4, 144);
    ctx.lineTo(x - 16, 144);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 0, 256, 18);
  ctx.fillRect(0, 236, 256, 20);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createSignboardTexture(title, sub) {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([32, 38, 46, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#141b24';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 502, 118);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 58);
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(sub, 256, 98);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGlowPoolTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([255, 170, 72, 180]), 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(255,190,98,0.88)');
  g.addColorStop(0.45, 'rgba(255,152,58,0.36)');
  g.addColorStop(1.0, 'rgba(255,120,30,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createScorchTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([16, 14, 14, 220]), 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0.0, 'rgba(8,8,10,0.92)');
  g.addColorStop(0.45, 'rgba(18,16,14,0.68)');
  g.addColorStop(0.78, 'rgba(30,24,20,0.22)');
  g.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function buildJerseyBarrierGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.42, 0);
  s.lineTo(0.42, 0);
  s.lineTo(0.38, 0.24);
  s.lineTo(0.18, 0.44);
  s.lineTo(0.14, 1.08);
  s.lineTo(-0.14, 1.08);
  s.lineTo(-0.18, 0.44);
  s.lineTo(-0.38, 0.24);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 2.86,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  geo.rotateY(Math.PI * 0.5);
  geo.translate(-1.43, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

function buildBrokenConcreteSlabGeo() {
  const s = new THREE.Shape();
  s.moveTo(-0.26, -0.18);
  s.lineTo(0.08, -0.24);
  s.lineTo(0.28, -0.06);
  s.lineTo(0.20, 0.21);
  s.lineTo(-0.14, 0.24);
  s.lineTo(-0.29, 0.05);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  geo.rotateX(-Math.PI * 0.5);
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

function buildRibbedBarrelGeometry() {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.41, 0.0),
    new THREE.Vector2(0.42, 0.06),
    new THREE.Vector2(0.40, 0.09),
    new THREE.Vector2(0.40, 0.36),
    new THREE.Vector2(0.435, 0.40),
    new THREE.Vector2(0.40, 0.44),
    new THREE.Vector2(0.40, 0.74),
    new THREE.Vector2(0.435, 0.78),
    new THREE.Vector2(0.40, 0.82),
    new THREE.Vector2(0.40, 1.11),
    new THREE.Vector2(0.42, 1.16),
    new THREE.Vector2(0.38, 1.18),
    new THREE.Vector2(0.0, 1.18),
  ];
  const geo = new THREE.LatheGeometry(pts, 18);
  geo.computeVertexNormals();
  return geo;
}

export function createKillhouseWorld(scene) {
  const worldGroup = new THREE.Group();
  worldGroup.name = 'killhouse-world';
  scene.add(worldGroup);

  const noise = new PerlinNoise2D(4507);
  const concreteFloorPbr = buildKillhouseConcreteFloorPBR(8);
  const woodPbr = createGaussianSobelPBR({
    preset: 'wood-counter',
    size: 256,
    smoothPasses: 1,
    normalStrength: 1.4,
    repeatX: 1,
    repeatY: 1,
    anisotropy: 4,
  });
  const barrierPbr = createGaussianSobelPBR({
    preset: 'sandstone',
    size: 256,
    smoothPasses: 1,
    normalStrength: 1.5,
    repeatX: 2,
    repeatY: 1,
    anisotropy: 4,
  });
  const chainLinkTex = createChainLinkTexture();
  const crateTex = createCrateTexture();
  const barrelRedTex = createBarrelTexture('barrel-red');
  const barrelOliveTex = createBarrelTexture('barrel-olive');
  const glowPoolTex = createGlowPoolTexture();
  const scorchTex = createScorchTexture();

  const floorGeo = new THREE.PlaneGeometry(ARENA.width, ARENA.depth, 36, 24);
  floorGeo.rotateX(-Math.PI * 0.5);
  const floorPos = floorGeo.attributes.position;
  for (let i = 0; i < floorPos.count; i += 1) {
    const x = floorPos.getX(i);
    const z = floorPos.getZ(i);
    const micro = noise.fbm2D(x * 0.14, z * 0.14, 2, 2.0, 0.5) * 0.012;
    floorPos.setY(i, micro);
  }
  floorGeo.computeVertexNormals();

  const floorMat = new THREE.MeshStandardMaterial({
    map: concreteFloorPbr.map,
    normalMap: concreteFloorPbr.normalMap,
    roughnessMap: concreteFloorPbr.roughnessMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughness: 0.9,
    metalness: 0.03,
    envMapIntensity: 0.45,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.receiveShadow = true;
  floorMesh.name = 'killhouse-concrete-floor';
  worldGroup.add(floorMesh);

  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x3b434e,
    normalMap: barrierPbr.normalMap,
    roughnessMap: barrierPbr.roughnessMap,
    roughness: 0.84,
    metalness: 0.06,
  });
  const northCurb = new THREE.Mesh(new THREE.BoxGeometry(ARENA.width + 2.4, 0.55, 1.1), curbMat);
  northCurb.position.set(0, 0.25, -ARENA.halfD - 0.35);
  northCurb.receiveShadow = true;
  const westCurb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, ARENA.depth + 1.2), curbMat);
  westCurb.position.set(-ARENA.halfW - 0.35, 0.25, 0);
  const eastCurb = westCurb.clone();
  eastCurb.position.x = ARENA.halfW + 0.35;
  worldGroup.add(northCurb, westCurb, eastCurb);

  const splatTerrainMat = createBiomeSplatTerrain('ladakh-pass', {
    size: 512,
    uvScale: 0.085,
    roughness: 0.96,
    normalStrength: 0.42,
  });
  splatTerrainMat.color.setHex(0x2d3844);
  const bermGroup = new THREE.Group();
  bermGroup.name = 'outer-proving-berms';
  worldGroup.add(bermGroup);

  function addBermStrip(cx, cz, width, depth, maxH, segX, segZ) {
    const g = new THREE.PlaneGeometry(width, depth, segX, segZ);
    g.rotateX(-Math.PI * 0.5);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const lx = p.getX(i);
      const lz = p.getZ(i);
      const wx = cx + lx;
      const wz = cz + lz;
      const nx = lx / (width * 0.5);
      const nz = lz / (depth * 0.5);
      const edgeFall = Math.max(0, 1 - Math.max(nx * nx * 0.8, nz * nz * 0.85));
      const ridge = noise.ridge2D(wx * 0.055, wz * 0.055, 3, 2.0, 0.52);
      const fbm = noise.fbm2D(wx * 0.08, wz * 0.08, 3, 2.0, 0.5);
      p.setY(i, -0.18 + edgeFall * maxH * (0.45 + ridge * 0.55) + fbm * 0.85);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, splatTerrainMat);
    m.position.set(cx, 0, cz);
    m.receiveShadow = true;
    bermGroup.add(m);
  }
  addBermStrip(0, -34.0, 136, 30, 5.2, 44, 16);
  addBermStrip(-46.0, -8.0, 34, 62, 4.2, 16, 28);
  addBermStrip(46.0, -8.0, 34, 62, 4.2, 16, 28);

  const foliageGroup = new THREE.Group();
  foliageGroup.name = 'outer-perimeter-foliage';
  worldGroup.add(foliageGroup);

  const foliageFactory = createBotanicalFoliageFactory({ size: 256, windStrength: 0.16 });
  const pineSpec = foliageFactory.buildTreeSpec('alpine-pine', { scale: 0.72, seed: 4511 });
  const cypressSpec = foliageFactory.buildTreeSpec('tuscan-cypress', { scale: 0.68, seed: 4523 });
  const undergrowth = createRoadsideUndergrowthAssets('abyss-sanctum', { size: 256, windStrength: 0.18 });

  const pineCoords = [
    [-34, -24, 1.0], [-26, -27, 1.12], [-18, -28, 0.92], [-10, -29, 1.05],
    [10, -29, 1.08], [18, -28, 0.95], [26, -27, 1.15], [34, -24, 1.02],
    [-35, -15, 0.96], [-37, -6, 1.04], [-36, 3, 0.88],
    [35, -15, 0.98], [37, -6, 1.06], [36, 3, 0.9],
  ];
  const pineTrunkInst = new THREE.InstancedMesh(pineSpec.trunkGeo, pineSpec.trunkMat, pineCoords.length);
  const pineCanopyInst = new THREE.InstancedMesh(pineSpec.canopyGeo, pineSpec.canopyMat, pineCoords.length);
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();
  const _e = new THREE.Euler();

  for (let i = 0; i < pineCoords.length; i += 1) {
    const [tx, tz, sc] = pineCoords[i];
    _e.set(0, (i * 1.9) % 6.28, 0);
    _q.setFromEuler(_e);
    _p.set(tx, 0.25, tz);
    _s.setScalar(sc);
    _m.compose(_p, _q, _s);
    pineTrunkInst.setMatrixAt(i, _m);
    pineCanopyInst.setMatrixAt(i, _m);
  }
  pineTrunkInst.instanceMatrix.needsUpdate = true;
  pineCanopyInst.instanceMatrix.needsUpdate = true;
  foliageGroup.add(pineTrunkInst, pineCanopyInst);

  const cypressCoords = [
    [-22, -25, 0.95], [-14, -26, 1.05], [14, -26, 1.02], [22, -25, 0.94],
    [-32, -19, 0.9], [32, -19, 0.92],
  ];
  const cypTrunkInst = new THREE.InstancedMesh(cypressSpec.trunkGeo, cypressSpec.trunkMat, cypressCoords.length);
  const cypCanopyInst = new THREE.InstancedMesh(cypressSpec.canopyGeo, cypressSpec.canopyMat, cypressCoords.length);
  for (let i = 0; i < cypressCoords.length; i += 1) {
    const [tx, tz, sc] = cypressCoords[i];
    _e.set(0, i * 1.3, 0);
    _q.setFromEuler(_e);
    _p.set(tx, 0.15, tz);
    _s.setScalar(sc);
    _m.compose(_p, _q, _s);
    cypTrunkInst.setMatrixAt(i, _m);
    cypCanopyInst.setMatrixAt(i, _m);
  }
  cypTrunkInst.instanceMatrix.needsUpdate = true;
  cypCanopyInst.instanceMatrix.needsUpdate = true;
  foliageGroup.add(cypTrunkInst, cypCanopyInst);

  const grassCount = 34;
  const grassInst = new THREE.InstancedMesh(undergrowth.grassGeo, undergrowth.grassMat, grassCount);
  const rockCount = 16;
  const rockInst = new THREE.InstancedMesh(undergrowth.rockGeo, undergrowth.rockMat, rockCount);
  for (let i = 0; i < grassCount; i += 1) {
    const side = i % 3;
    const gx = side === 0 ? -24 + (i / grassCount) * 48 : side === 1 ? -30.5 - (i % 4) : 30.5 + (i % 4);
    const gz = side === 0 ? -20.5 - (i % 5) * 1.4 : -16 + ((i * 3.1) % 24);
    _e.set(0, i * 1.1, 0);
    _q.setFromEuler(_e);
    _p.set(gx, 0.05, gz);
    _s.setScalar(0.9 + (i % 3) * 0.25);
    _m.compose(_p, _q, _s);
    grassInst.setMatrixAt(i, _m);
  }
  for (let i = 0; i < rockCount; i += 1) {
    const rx = i < 8 ? -24 + i * 6.8 : i < 12 ? -31.5 : 31.5;
    const rz = i < 8 ? -21.2 - (i % 2) * 2.2 : -14 + (i % 4) * 6.5;
    _e.set(0, i * 1.7, 0);
    _q.setFromEuler(_e);
    _p.set(rx, 0.15, rz);
    _s.set(1.1 + (i % 3) * 0.35, 0.8 + (i % 2) * 0.3, 1.0 + (i % 3) * 0.25);
    _m.compose(_p, _q, _s);
    rockInst.setMatrixAt(i, _m);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  rockInst.instanceMatrix.needsUpdate = true;
  foliageGroup.add(grassInst, rockInst);

  const steelPostMat = new THREE.MeshStandardMaterial({
    color: 0x454f5b,
    roughness: 0.44,
    metalness: 0.72,
  });
  const fenceWireMat = new THREE.MeshStandardMaterial({
    map: chainLinkTex,
    color: 0x8ea0b2,
    roughness: 0.52,
    metalness: 0.65,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
  });

  function addChainLinkSpan(x0, z0, x1, z1, height = 2.35) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const midX = (x0 + x1) * 0.5;
    const midZ = (z0 + z1) * 0.5;
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    const span = new THREE.Group();
    span.position.set(midX, 0, midZ);
    span.rotation.y = yaw;

    const wireGeo = new THREE.PlaneGeometry(len, height);
    const uv = wireGeo.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) {
      uv.setXY(i, uv.getX(i) * (len / 1.8), uv.getY(i) * (height / 1.8));
    }
    const wire = new THREE.Mesh(wireGeo, fenceWireMat);
    wire.position.set(0, height * 0.5, 0);
    wire.rotation.y = Math.PI * 0.5;
    span.add(wire);

    const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, len, 6), steelPostMat);
    topRail.rotation.x = Math.PI * 0.5;
    topRail.position.set(0, height, 0);
    span.add(topRail);

    const posts = Math.max(2, Math.round(len / 3.2) + 1);
    const postGeo = new THREE.CylinderGeometry(0.042, 0.048, height + 0.08, 6);
    for (let p = 0; p < posts; p += 1) {
      const f = p / (posts - 1) - 0.5;
      const pm = new THREE.Mesh(postGeo, steelPostMat);
      pm.position.set(0, height * 0.5, f * len);
      span.add(pm);
    }
    worldGroup.add(span);
  }

  addChainLinkSpan(-ARENA.halfW, -ARENA.halfD, ARENA.halfW, -ARENA.halfD, 2.5);
  addChainLinkSpan(-ARENA.halfW, -ARENA.halfD, -ARENA.halfW, ARENA.halfD, 2.35);
  addChainLinkSpan(ARENA.halfW, -ARENA.halfD, ARENA.halfW, ARENA.halfD, 2.35);

  for (let i = 0; i < FENCE_SEGMENTS.length; i += 1) {
    const f = FENCE_SEGMENTS[i];
    addChainLinkSpan(f.x - f.hx, f.z, f.x + f.hx, f.z, 1.85);
  }

  const powerCabinetMat = new THREE.MeshStandardMaterial({
    color: 0x3b4450,
    roughness: 0.48,
    metalness: 0.58,
  });
  const ledAmberMat = new THREE.MeshStandardMaterial({
    color: 0xffb83c,
    emissive: 0xff941a,
    emissiveIntensity: 3.4,
    roughness: 0.2,
  });
  const ledRedMat = new THREE.MeshStandardMaterial({
    color: 0xff3b30,
    emissive: 0xff2218,
    emissiveIntensity: 3.6,
    roughness: 0.2,
  });

  const powerLedMeshes = [];
  const powerPositions = [-14.2, 14.2];
  for (let i = 0; i < powerPositions.length; i += 1) {
    const px = powerPositions[i];
    const unit = new THREE.Group();
    unit.position.set(px, 0, -ARENA.halfD + 0.55);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.9, 0.72), powerCabinetMat);
    box.position.y = 0.95;
    box.receiveShadow = true;
    const led1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.08), ledAmberMat);
    led1.position.set(-0.28, 1.48, 0.37);
    const led2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.08), ledRedMat);
    led2.position.set(0.0, 1.48, 0.37);
    const hazardBar = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 0.04), new THREE.MeshStandardMaterial({ color: 0xd99422, roughness: 0.55 }));
    hazardBar.position.set(0, 0.28, 0.37);
    unit.add(box, led1, led2, hazardBar);
    worldGroup.add(unit);
    powerLedMeshes.push(led1, led2);
  }

  const boothGroup = new THREE.Group();
  boothGroup.position.set(0, 0, -ARENA.halfD - 2.6);
  const boothConcrete = new THREE.MeshStandardMaterial({
    color: 0x303842,
    normalMap: barrierPbr.normalMap,
    roughnessMap: barrierPbr.roughnessMap,
    roughness: 0.82,
    metalness: 0.08,
  });
  const boothBase = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.6, 4.2), boothConcrete);
  boothBase.position.y = 1.8;
  const boothRoof = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.34, 4.8), steelPostMat);
  boothRoof.position.y = 3.72;
  const boothInterior = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 1.35, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x162230, emissive: 0x2a4a64, emissiveIntensity: 0.65 })
  );
  boothInterior.position.set(0, 2.35, 1.72);
  const boothGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(7.4, 1.42),
    createPhysicalAutoMaterial({ kind: 'glass', color: 0x0d1b28, ior: 1.52, roughness: 0.04, opacity: 0.78 })
  );
  boothGlass.position.set(0, 2.35, 2.13);
  const signTex = createSignboardTexture('MHS CONTROL', 'KILL-HOUSE · SECTOR 07');
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.3),
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: 0xffd280,
      emissiveIntensity: 0.55,
      roughness: 0.36,
    })
  );
  signMesh.position.set(0, 4.48, 2.15);
  boothGroup.add(boothBase, boothRoof, boothInterior, boothGlass, signMesh);
  worldGroup.add(boothGroup);

  const volumetricGroup = new THREE.Group();
  volumetricGroup.name = 'amber-work-lamp-volumetrics';
  worldGroup.add(volumetricGroup);

  const lampHousingMat = new THREE.MeshStandardMaterial({ color: 0x252c35, roughness: 0.5, metalness: 0.7 });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffd68e,
    emissive: 0xffaa38,
    emissiveIntensity: 4.5,
    roughness: 0.15,
  });
  const poolMat = new THREE.MeshBasicMaterial({
    map: glowPoolTex,
    color: 0xffa842,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const lampConfigs = [
    { x: -11.5, z: -15.8, targetX: -9.8, targetZ: -7.5, hasPointLight: true },
    { x: 4.8, z: -15.8, targetX: 3.4, targetZ: -8.0, hasPointLight: true },
    { x: 18.8, z: -15.6, targetX: 15.2, targetZ: -8.8, hasPointLight: false },
    { x: -24.8, z: 0.5, targetX: -9.4, targetZ: -0.4, hasPointLight: true },
    { x: 24.8, z: 3.5, targetX: 17.6, targetZ: 4.2, hasPointLight: false },
  ];

  const lampVolumetricRigs = [];
  const lampPointLights = [];

  for (let i = 0; i < lampConfigs.length; i += 1) {
    const cfg = lampConfigs[i];
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.14, 6.4, 8), steelPostMat);
    pole.position.set(cfg.x, 3.2, cfg.z);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.8), steelPostMat);
    const ang = Math.atan2(cfg.targetX - cfg.x, cfg.targetZ - cfg.z);
    const head = new THREE.Group();
    head.position.set(cfg.x, 6.3, cfg.z);
    head.rotation.y = ang;
    arm.position.set(0, 0, 0.75);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.56), lampHousingMat);
    hood.position.set(0, -0.08, 1.48);
    const bulb = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.42), lampBulbMat);
    bulb.rotation.x = Math.PI * 0.5;
    bulb.position.set(0, -0.21, 1.48);
    head.add(arm, hood, bulb);
    worldGroup.add(pole, head);

    const rig = createVolumetricHeadlightRig({
      single: true,
      height: 6.1,
      z: 0,
      pitch: -0.62,
      length: 9.5,
      nearRadius: 0.55,
      farRadius: 3.4,
      color: 0xffa842,
      coreColor: 0xffcf80,
      spillColor: 0xff9a34,
      intensity: 0.15,
    });
    rig.group.position.set(cfg.x, 0, cfg.z);
    rig.group.rotation.y = Math.atan2(cfg.x - cfg.targetX, cfg.z - cfg.targetZ);
    volumetricGroup.add(rig.group);
    lampVolumetricRigs.push(rig);

    const pool = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 12.2), poolMat);
    pool.rotation.x = -Math.PI * 0.5;
    pool.position.set(cfg.targetX, 0.022, cfg.targetZ);
    pool.renderOrder = 2;
    volumetricGroup.add(pool);

    if (cfg.hasPointLight) {
      const pl = new THREE.PointLight(0xffa43c, 34, 23, 1.6);
      pl.position.set(cfg.targetX, 5.2, cfg.targetZ);
      pl.castShadow = false;
      worldGroup.add(pl);
      lampPointLights.push(pl);
    }
  }

  const propMaterials = {
    crate: new THREE.MeshStandardMaterial({
      map: crateTex,
      normalMap: woodPbr.normalMap,
      roughnessMap: woodPbr.roughnessMap,
      roughness: 0.82,
      metalness: 0.04,
    }),
    timber: new THREE.MeshStandardMaterial({
      color: 0xa47a4d,
      normalMap: woodPbr.normalMap,
      roughnessMap: woodPbr.roughnessMap,
      roughness: 0.86,
      metalness: 0.02,
    }),
    'barrier-white': new THREE.MeshStandardMaterial({
      color: 0xb8bec6,
      normalMap: barrierPbr.normalMap,
      roughnessMap: barrierPbr.roughnessMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.9,
      metalness: 0.02,
    }),
    'barrier-orange': new THREE.MeshStandardMaterial({
      color: 0xa84c24,
      normalMap: barrierPbr.normalMap,
      roughnessMap: barrierPbr.roughnessMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.84,
      metalness: 0.04,
    }),
    'barrel-red': createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0xd8d8d8,
      map: barrelRedTex,
      roughness: 0.24,
      metalness: 0.56,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.45,
    }),
    'barrel-olive': createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0xd8d8d8,
      map: barrelOliveTex,
      roughness: 0.28,
      metalness: 0.52,
      clearcoat: 1.0,
      clearcoatRoughness: 0.10,
      envMapIntensity: 1.4,
    }),
    flash: new THREE.MeshStandardMaterial({
      color: 0xffe4b5,
      emissive: 0xff8a2b,
      emissiveIntensity: 1.6,
      roughness: 0.4,
    }),
  };

  const propGeos = {
    crate: new THREE.BoxGeometry(1.42, 1.24, 1.42),
    jersey: buildJerseyBarrierGeometry(),
    barrel: buildRibbedBarrelGeometry(),
  };

  const propMeshes = new Map();
  const propGroup = new THREE.Group();
  propGroup.name = 'destructible-props';
  worldGroup.add(propGroup);

  function buildTimberBarricadeMesh() {
    const g = new THREE.Group();
    const plankGeo = new THREE.BoxGeometry(0.24, 1.06, 0.09);
    for (let i = -4; i <= 4; i += 1) {
      const m = new THREE.Mesh(plankGeo, propMaterials.timber);
      m.position.set(i * 0.31, 0.53 + (i % 2) * 0.02, 0);
      m.receiveShadow = true;
      g.add(m);
    }
    const railGeo = new THREE.BoxGeometry(2.86, 0.12, 0.14);
    const rTop = new THREE.Mesh(railGeo, propMaterials.timber);
    rTop.position.set(0, 0.82, 0.06);
    const rBot = new THREE.Mesh(railGeo, propMaterials.timber);
    rBot.position.set(0, 0.28, 0.06);
    g.add(rTop, rBot);
    return g;
  }

  for (let i = 0; i < PROP_BLUEPRINTS.length; i += 1) {
    const bp = PROP_BLUEPRINTS[i];
    let mesh;
    let primaryMesh = null;
    if (bp.kind === 'crate') {
      mesh = new THREE.Mesh(propGeos.crate, propMaterials.crate);
      mesh.position.set(bp.x, 0.62, bp.z);
      primaryMesh = mesh;
    } else if (bp.kind === 'timber') {
      mesh = buildTimberBarricadeMesh();
      mesh.position.set(bp.x, 0, bp.z);
      primaryMesh = mesh.children[0];
    } else if (bp.kind === 'barrier-white' || bp.kind === 'barrier-orange') {
      mesh = new THREE.Mesh(propGeos.jersey, propMaterials[bp.kind]);
      mesh.position.set(bp.x, 0, bp.z);
      primaryMesh = mesh;
    } else {
      mesh = new THREE.Mesh(propGeos.barrel, propMaterials[bp.kind]);
      mesh.position.set(bp.x, 0, bp.z);
      primaryMesh = mesh;
    }
    mesh.rotation.y = -bp.yaw;
    if (primaryMesh) primaryMesh.receiveShadow = true;
    propGroup.add(mesh);
    propMeshes.set(bp.id, {
      mesh,
      primaryMesh,
      kind: bp.kind,
      baseMat: propMaterials[bp.kind],
      x: bp.x,
      z: bp.z,
    });
  }

  const MAX_WOOD_DEBRIS = 120;
  const MAX_CONCRETE_DEBRIS = 140;
  const woodDebrisGeo = new THREE.BoxGeometry(0.18, 0.08, 0.78);
  const concreteDebrisGeo = buildBrokenConcreteSlabGeo();
  const _cTmp = new THREE.Color();

  function createDebrisPool(geo, mat, maxCount) {
    const inst = new THREE.InstancedMesh(geo, mat, maxCount);
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst.frustumCulled = false;
    inst.count = 0;
    worldGroup.add(inst);

    const x = new Float32Array(maxCount);
    const y = new Float32Array(maxCount);
    const z = new Float32Array(maxCount);
    const vx = new Float32Array(maxCount);
    const vy = new Float32Array(maxCount);
    const vz = new Float32Array(maxCount);
    const rx = new Float32Array(maxCount);
    const ry = new Float32Array(maxCount);
    const rz = new Float32Array(maxCount);
    const wx = new Float32Array(maxCount);
    const wy = new Float32Array(maxCount);
    const wz = new Float32Array(maxCount);
    const sx = new Float32Array(maxCount);
    const sy = new Float32Array(maxCount);
    const sz = new Float32Array(maxCount);
    const age = new Float32Array(maxCount);
    const life = new Float32Array(maxCount);
    const colArr = new Uint32Array(maxCount);
    let hasColors = false;
    let count = 0;

    function spawn(px, py, pz, ivx, ivy, ivz, scaleX, scaleY, scaleZ, colorHex) {
      let idx = count;
      if (count < maxCount) {
        count += 1;
      } else {
        idx = 0;
        let oldest = -1;
        for (let i = 0; i < maxCount; i += 1) {
          if (age[i] > oldest) {
            oldest = age[i];
            idx = i;
          }
        }
      }
      x[idx] = px;
      y[idx] = py;
      z[idx] = pz;
      vx[idx] = ivx;
      vy[idx] = ivy;
      vz[idx] = ivz;
      rx[idx] = Math.random() * 6.28;
      ry[idx] = Math.random() * 6.28;
      rz[idx] = Math.random() * 6.28;
      wx[idx] = (Math.random() - 0.5) * 14;
      wy[idx] = (Math.random() - 0.5) * 14;
      wz[idx] = (Math.random() - 0.5) * 14;
      sx[idx] = scaleX;
      sy[idx] = scaleY;
      sz[idx] = scaleZ;
      age[idx] = 0;
      life[idx] = 7.5 + Math.random() * 3.5;
      if (colorHex !== undefined) {
        hasColors = true;
        colArr[idx] = colorHex;
      }
    }

    function update(dt) {
      let alive = 0;
      for (let i = 0; i < count; i += 1) {
        age[i] += dt;
        if (age[i] >= life[i]) {
          count -= 1;
          if (i < count) {
            x[i] = x[count];
            y[i] = y[count];
            z[i] = z[count];
            vx[i] = vx[count];
            vy[i] = vy[count];
            vz[i] = vz[count];
            rx[i] = rx[count];
            ry[i] = ry[count];
            rz[i] = rz[count];
            wx[i] = wx[count];
            wy[i] = wy[count];
            wz[i] = wz[count];
            sx[i] = sx[count];
            sy[i] = sy[count];
            sz[i] = sz[count];
            age[i] = age[count];
            life[i] = life[count];
            colArr[i] = colArr[count];
          }
          i -= 1;
          continue;
        }

        vy[i] -= 21.0 * dt;
        x[i] += vx[i] * dt;
        y[i] += vy[i] * dt;
        z[i] += vz[i] * dt;
        rx[i] += wx[i] * dt;
        ry[i] += wy[i] * dt;
        rz[i] += wz[i] * dt;

        const floorH = 0.08 * sy[i];
        if (y[i] < floorH) {
          y[i] = floorH;
          if (Math.abs(vy[i]) > 1.4) {
            vy[i] = -vy[i] * 0.36;
            vx[i] *= 0.68;
            vz[i] *= 0.68;
            wx[i] *= 0.55;
            wy[i] *= 0.55;
            wz[i] *= 0.55;
          } else {
            vy[i] = 0;
            const d = Math.exp(-8.5 * dt);
            vx[i] *= d;
            vz[i] *= d;
            wx[i] *= d;
            wy[i] *= d;
            wz[i] *= d;
            rx[i] *= Math.exp(-6.0 * dt);
            rz[i] *= Math.exp(-6.0 * dt);
          }
        }

        const tail = age[i] > life[i] - 1.2 ? Math.max(0.01, (life[i] - age[i]) / 1.2) : 1.0;
        _p.set(x[i], y[i], z[i]);
        _e.set(rx[i], ry[i], rz[i]);
        _q.setFromEuler(_e);
        _s.set(sx[i] * tail, sy[i] * tail, sz[i] * tail);
        _m.compose(_p, _q, _s);
        inst.setMatrixAt(alive, _m);
        if (hasColors) {
          _cTmp.setHex(colArr[i] || 0xdce2ea);
          inst.setColorAt(alive, _cTmp);
        }
        alive += 1;
      }
      inst.count = alive;
      if (alive > 0) {
        inst.instanceMatrix.needsUpdate = true;
        if (hasColors && inst.instanceColor) inst.instanceColor.needsUpdate = true;
      }
    }

    function clear() {
      count = 0;
      inst.count = 0;
    }

    return { inst, spawn, update, clear };
  }

  const woodDebris = createDebrisPool(woodDebrisGeo, propMaterials.timber, MAX_WOOD_DEBRIS);
  const concreteDebrisMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    normalMap: barrierPbr.normalMap,
    roughnessMap: barrierPbr.roughnessMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughness: 0.92,
    metalness: 0.02,
  });
  const concreteDebris = createDebrisPool(concreteDebrisGeo, concreteDebrisMat, MAX_CONCRETE_DEBRIS);
  _cTmp.setHex(0xb0b6be);
  concreteDebris.inst.setColorAt(0, _cTmp);
  if (concreteDebris.inst.instanceColor) concreteDebris.inst.instanceColor.needsUpdate = true;

  const MAX_SCORCH = 24;
  const scorchGeo = new THREE.PlaneGeometry(4.4, 4.4);
  scorchGeo.rotateX(-Math.PI * 0.5);
  const scorchMat = new THREE.MeshBasicMaterial({
    map: scorchTex,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const scorchPool = [];
  let scorchHead = 0;
  for (let i = 0; i < MAX_SCORCH; i += 1) {
    const sm = new THREE.Mesh(scorchGeo, scorchMat);
    sm.visible = false;
    sm.renderOrder = 2;
    worldGroup.add(sm);
    scorchPool.push(sm);
  }

  function addScorchDecal(x, z, scale = 1.0) {
    const sm = scorchPool[scorchHead];
    scorchHead = (scorchHead + 1) % MAX_SCORCH;
    sm.position.set(x, 0.018, z);
    sm.rotation.y = Math.random() * Math.PI * 2;
    sm.scale.setScalar(scale);
    sm.visible = true;
  }

  function spawnPropDebris(evt) {
    const count = evt.debrisCount || 8;
    const isWood = evt.debrisKind === 'wood';
    const isOrange = evt.debrisKind === 'concrete-orange';
    const colHex = isOrange ? 0xa4522a : 0xb0b6be;
    for (let i = 0; i < count; i += 1) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.7;
      const spd = 2.8 + Math.random() * 5.8;
      const ivx = Math.cos(ang) * spd + (evt.impX || 0) * 0.32;
      const ivz = Math.sin(ang) * spd + (evt.impZ || 0) * 0.32;
      const ivy = 3.2 + Math.random() * 4.6;
      const ox = evt.x + (Math.random() - 0.5) * 1.4;
      const oz = evt.z + (Math.random() - 0.5) * 0.9;
      if (isWood) {
        woodDebris.spawn(ox, 0.45 + Math.random() * 0.5, oz, ivx, ivy, ivz, 0.7 + Math.random() * 0.6, 0.8, 0.7 + Math.random() * 0.7);
      } else {
        concreteDebris.spawn(ox, 0.4 + Math.random() * 0.5, oz, ivx, ivy, ivz, 0.8 + Math.random() * 0.85, 0.7 + Math.random() * 0.65, 0.8 + Math.random() * 0.85, colHex);
      }
    }
  }

  let planarPuddle = null;
  function initPlanarReflections(planarManager) {
    if (!planarManager || planarPuddle) return;
    planarPuddle = planarManager.addReflector({
      id: 'killhouse-rain-puddle',
      scene: worldGroup,
      width: 6.0,
      height: 3.8,
      planeY: 0.015,
      position: [9.2, 0.015, 3.8],
      isLargeWater: false,
      puddleShape: true,
      color: 0x0c131c,
      tintOpacity: 0.58,
      opacity: 0.38,
      distortion: 0.003,
      skyHorizon: 0x1a2430,
      skyZenith: 0x080d14,
      forwardRange: 60,
      backRange: 60,
    });
  }

  function syncProps(propSnapshots, heroPos, shadowsEnabled) {
    let shadowSlots = 0;
    for (let i = 0; i < propSnapshots.length; i += 1) {
      const st = propSnapshots[i];
      const entry = propMeshes.get(st.id);
      if (!entry) continue;
      entry.mesh.visible = st.intact;
      if (!st.intact) continue;

      if (entry.primaryMesh && entry.kind !== 'timber') {
        entry.primaryMesh.material = st.hitFlash > 0 ? propMaterials.flash : entry.baseMat;
      }
      if (entry.primaryMesh) {
        const dist = heroPos ? Math.hypot(st.x - heroPos.x, st.z - heroPos.z) : 99;
        const canCast = Boolean(shadowsEnabled) && dist < 13.5 && shadowSlots < 4;
        entry.primaryMesh.castShadow = canCast;
        if (canCast) shadowSlots += 1;
      }
    }
  }

  let normalMapsEnabled = true;
  let roughnessMapsEnabled = true;
  let noiseEnabled = true;

  function setVisualFlags(flags = {}) {
    if (flags.normals !== undefined) {
      normalMapsEnabled = Boolean(flags.normals);
      const ns = normalMapsEnabled ? 1.0 : 0.0;
      floorMat.normalScale.set(0.28 * ns, 0.28 * ns);
      splatTerrainMat.splatUniforms.uNormalStrength.value = normalMapsEnabled ? 0.42 : 0.0;
      propMaterials.crate.normalScale.set(ns, ns);
      propMaterials['barrier-white'].normalScale.set(0.45 * ns, 0.45 * ns);
      propMaterials['barrier-orange'].normalScale.set(0.45 * ns, 0.45 * ns);
    }
    if (flags.roughness !== undefined) {
      roughnessMapsEnabled = Boolean(flags.roughness);
      floorMat.roughness = roughnessMapsEnabled ? 0.9 : 0.96;
      propMaterials['barrel-red'].clearcoat = roughnessMapsEnabled ? 1.0 : 0.0;
      propMaterials['barrel-olive'].clearcoat = roughnessMapsEnabled ? 1.0 : 0.0;
    }
    if (flags.noise !== undefined) {
      noiseEnabled = Boolean(flags.noise);
      bermGroup.visible = noiseEnabled;
      foliageGroup.visible = noiseEnabled;
    }
    if (flags.volumetric !== undefined) {
      const on = Boolean(flags.volumetric);
      volumetricGroup.visible = on;
      for (let i = 0; i < lampVolumetricRigs.length; i += 1) {
        lampVolumetricRigs[i].setIntensity(on ? 0.15 : 0);
      }
    }
    if (flags.planar !== undefined && planarPuddle && planarPuddle.mesh) {
      planarPuddle.mesh.visible = Boolean(flags.planar);
    }
  }

  function update(dt, time) {
    foliageFactory.updateWind(dt);
    woodDebris.update(dt);
    concreteDebris.update(dt);
    const pulse = 2.6 + Math.sin(time * 5.2) * 1.1;
    for (let i = 0; i < powerLedMeshes.length; i += 1) {
      powerLedMeshes[i].material.emissiveIntensity = pulse;
    }
  }

  function clearDynamicEffects() {
    woodDebris.clear();
    concreteDebris.clear();
    for (let i = 0; i < scorchPool.length; i += 1) {
      scorchPool[i].visible = false;
    }
  }

  function getSurfaceBump(x, z) {
    return noise.fbm2D(x * 0.14, z * 0.14, 2, 2.0, 0.5) * 0.04;
  }

  return {
    group: worldGroup,
    noise,
    pbrSets: [concreteFloorPbr, woodPbr, barrierPbr],
    propFlashMat: propMaterials.flash,
    woodDebrisInst: woodDebris.inst,
    concreteDebrisInst: concreteDebris.inst,
    getSurfaceBump,
    initPlanarReflections,
    syncProps,
    spawnPropDebris,
    addScorchDecal,
    setVisualFlags,
    update,
    clearDynamicEffects,
    getVolumetricShaftCount: () => lampVolumetricRigs.length,
  };
}
