// GamesPark Shared 3D Procedural Cinema Engine (Three.js r170, 100% Offline PWA)
// Implements all 12 browser-optimized graphics techniques:
//  1. Detailed Procedural Geometry helpers        7. Planar / Fake-Planar Wet Reflections
//  2. Custom Body Kit & Plate generators          8. Procedural HDRI Night/Rain Sky Dome + PMREM
//  3. Recycled InstancedMesh Corridor             9. Emissive Bloom (pre-baked halos + optional pass)
//  4. Procedural PBR Canvas Textures             10. Zero-PointLight Neon Underglow Decals
//  5. Sobel Height-to-Normal Maps                11. Analytical Fresnel Volumetric Light Cones + FogExp2
//  6. Grounded Contact Shadow Decals             12. ACES Filmic Color Grading, Rain, Droplets, Suspension & Motion Blur

import * as THREE from './vendor/three.module.min.mjs';

export { THREE };

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getQualityProfile() {
  if (typeof window !== 'undefined' && window.GamesParkGraphics) {
    return window.GamesParkGraphics.getProfile();
  }
  return {
    mode: 'auto',
    tier: 'high',
    dprCap: 1.5,
    planarMode: 'fake',
    bloomMode: 'sprites',
    rainMultiplier: 0.78,
    instanceScale: 0.78,
    particleScale: 0.85,
    windshieldDrops: true,
    volumetricCones: true,
    motionBlur: true,
    cinematicGrade: true,
    shadowMapSize: 512,
  };
}

export function createCinemaRenderer(canvas, opts = {}) {
  const profile = getQualityProfile();
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: opts.antialias !== undefined ? opts.antialias : profile.tier !== 'eco',
    powerPreference: 'high-performance',
    alpha: false,
    stencil: false,
    preserveDrawingBuffer: Boolean(opts.preserveDrawingBuffer),
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opts.exposure || 1.15;
  renderer.shadowMap.enabled = profile.shadowMapSize > 0;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.dprCap));
  return renderer;
}

export function bindWebGLRecovery(canvas, onLost, onRestored) {
  const handleLost = (e) => {
    e.preventDefault();
    if (typeof onLost === 'function') onLost(e);
  };
  const handleRestored = (e) => {
    if (typeof onRestored === 'function') onRestored(e);
  };
  canvas.addEventListener('webglcontextlost', handleLost, false);
  canvas.addEventListener('webglcontextrestored', handleRestored, false);
  return () => {
    canvas.removeEventListener('webglcontextlost', handleLost, false);
    canvas.removeEventListener('webglcontextrestored', handleRestored, false);
  };
}

export function getRendererStats(renderer) {
  if (!renderer || !renderer.info) {
    return { calls: 0, triangles: 0, geometries: 0, textures: 0 };
  }
  return {
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
  };
}

// =========================================================================
// 4 & 5. Procedural PBR Canvas Textures + Sobel Height-to-Normal Maps
// =========================================================================
function buildNormalCanvasFromHeight(heightCanvas, strength = 2.4) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hctx = heightCanvas.getContext('2d');
  const src = hctx.getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d');
  const img = octx.createImageData(w, h);
  const dst = img.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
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
      dst[idx + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * inv * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return out;
}

export function createProceduralPBR(kind = 'asphalt-wet', size = 256, repeatX = 1, repeatY = 1) {
  const albedo = document.createElement('canvas');
  const height = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = height.width = rough.width = size;
  albedo.height = height.height = rough.height = size;

  const actx = albedo.getContext('2d');
  const hctx = height.getContext('2d');
  const rctx = rough.getContext('2d');
  const rand = mulberry32(
    kind.split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 177)
  );

  if (kind === 'asphalt-wet' || kind === 'asphalt-dhaka') {
    const isDhaka = kind === 'asphalt-dhaka';
    actx.fillStyle = isDhaka ? '#1c2028' : '#181c24';
    actx.fillRect(0, 0, size, size);
    hctx.fillStyle = '#808080';
    hctx.fillRect(0, 0, size, size);
    rctx.fillStyle = isDhaka ? '#525252' : '#4a4a4a'; // wet sheen base
    rctx.fillRect(0, 0, size, size);

    // Aggregate gravel grain
    for (let i = 0; i < size * 10; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const v = Math.floor(20 + rand() * 36);
      actx.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
      actx.fillRect(x, y, 2, 2);
      const hv = Math.floor(96 + rand() * 68);
      hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hctx.fillRect(x, y, 2, 2);
    }

    // Tire tracks (darker, smoother wet strips)
    const tracks = [size * 0.22, size * 0.36, size * 0.64, size * 0.78];
    for (const tx of tracks) {
      actx.fillStyle = 'rgba(6,8,14,0.34)';
      actx.fillRect(tx - size * 0.04, 0, size * 0.08, size);
      rctx.fillStyle = 'rgba(24,24,24,0.72)';
      rctx.fillRect(tx - size * 0.045, 0, size * 0.09, size);
    }

    // Cracks & weathered patches
    actx.strokeStyle = 'rgba(5,7,12,0.72)';
    hctx.strokeStyle = '#181818';
    actx.lineWidth = 1.5;
    hctx.lineWidth = 2.2;
    for (let c = 0; c < (isDhaka ? 11 : 7); c += 1) {
      let cx = rand() * size;
      let cy = rand() * size;
      actx.beginPath();
      hctx.beginPath();
      actx.moveTo(cx, cy);
      hctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s += 1) {
        cx += (rand() - 0.5) * 34;
        cy += 10 + rand() * 24;
        actx.lineTo(cx, cy);
        hctx.lineTo(cx, cy);
      }
      actx.stroke();
      hctx.stroke();
    }

    // Glossy standing puddle patches (very low roughness = mirror-like)
    for (let p = 0; p < (isDhaka ? 9 : 6); p += 1) {
      const px = rand() * size;
      const py = rand() * size;
      const rx = 18 + rand() * (size * 0.16);
      const ry = 22 + rand() * (size * 0.22);
      const g = rctx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
      g.addColorStop(0, 'rgba(8,8,8,0.95)');
      g.addColorStop(0.65, 'rgba(18,18,18,0.75)');
      g.addColorStop(1, 'rgba(72,72,72,0)');
      rctx.fillStyle = g;
      rctx.fillRect(px - rx, py - ry, rx * 2, ry * 2);

      // Subtle dark mirror depression in height map
      const hg = hctx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
      hg.addColorStop(0, 'rgba(95,95,95,0.5)');
      hg.addColorStop(1, 'rgba(128,128,128,0)');
      hctx.fillStyle = hg;
      hctx.fillRect(px - rx, py - ry, rx * 2, ry * 2);
    }

    // Subtle white dashed lane markers on outer edges
    if (!isDhaka) {
      actx.fillStyle = 'rgba(235,244,255,0.82)';
      actx.fillRect(4, 0, 5, size);
      actx.fillRect(size - 9, 0, 5, size);
      actx.fillStyle = 'rgba(255,204,72,0.86)';
      actx.fillRect(size * 0.49, 0, 3, size);
      actx.fillRect(size * 0.51, 0, 3, size);
      actx.fillStyle = 'rgba(220,235,255,0.68)';
      for (let y = 12; y < size; y += 64) {
        actx.fillRect(size * 0.25 - 2, y, 4, 30);
        actx.fillRect(size * 0.75 - 2, y, 4, 30);
      }
    } else {
      actx.fillStyle = 'rgba(248,200,72,0.72)';
      actx.fillRect(size * 0.492, 0, 4, size);
      actx.fillStyle = 'rgba(220,232,245,0.48)';
      for (let y = 10; y < size; y += 56) {
        actx.fillRect(size * 0.24, y, 3, 24);
        actx.fillRect(size * 0.76, y, 3, 24);
      }
    }
  } else if (kind === 'mud-trail') {
    actx.fillStyle = '#332418';
    actx.fillRect(0, 0, size, size);
    hctx.fillStyle = '#888888';
    hctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#8c8c8c';
    rctx.fillRect(0, 0, size, size);

    // Organic mud clods & pebbles
    for (let i = 0; i < size * 12; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const w = 2 + rand() * 5;
      const tone = Math.floor(34 + rand() * 38);
      actx.fillStyle = `rgb(${tone + 18},${tone + 6},${tone - 4})`;
      actx.fillRect(x, y, w, w);
      const hv = Math.floor(65 + rand() * 125);
      hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hctx.fillRect(x, y, w, w);
    }

    // Deep glossy tire ruts
    for (const rx of [size * 0.3, size * 0.7]) {
      const gA = actx.createLinearGradient(rx - 26, 0, rx + 26, 0);
      gA.addColorStop(0, 'rgba(40,26,16,0)');
      gA.addColorStop(0.5, 'rgba(18,12,8,0.88)');
      gA.addColorStop(1, 'rgba(40,26,16,0)');
      actx.fillStyle = gA;
      actx.fillRect(rx - 26, 0, 52, size);

      const gH = hctx.createLinearGradient(rx - 26, 0, rx + 26, 0);
      gH.addColorStop(0, 'rgba(140,140,140,0)');
      gH.addColorStop(0.25, 'rgba(210,210,210,0.85)');
      gH.addColorStop(0.5, 'rgba(25,25,25,0.95)');
      gH.addColorStop(0.75, 'rgba(210,210,210,0.85)');
      gH.addColorStop(1, 'rgba(140,140,140,0)');
      hctx.fillStyle = gH;
      hctx.fillRect(rx - 26, 0, 52, size);

      const gR = rctx.createLinearGradient(rx - 22, 0, rx + 22, 0);
      gR.addColorStop(0, 'rgba(140,140,140,0)');
      gR.addColorStop(0.5, 'rgba(14,14,14,0.94)'); // flooded wet rut!
      gR.addColorStop(1, 'rgba(140,140,140,0)');
      rctx.fillStyle = gR;
      rctx.fillRect(rx - 22, 0, 44, size);
    }

    // Grassy/mossy edges
    for (const ex of [0, size - 28]) {
      actx.fillStyle = 'rgba(30,52,24,0.62)';
      actx.fillRect(ex, 0, 28, size);
      rctx.fillStyle = 'rgba(175,175,175,0.6)';
      rctx.fillRect(ex, 0, 28, size);
    }
  } else if (kind === 'dhaka-brick') {
    actx.fillStyle = '#5a3228';
    actx.fillRect(0, 0, size, size);
    hctx.fillStyle = '#c8c8c8';
    hctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#a8a8a8';
    rctx.fillRect(0, 0, size, size);

    const rows = 12;
    const cols = 6;
    const bh = size / rows;
    const bw = size / cols;
    for (let r = 0; r < rows; r += 1) {
      const offset = (r % 2) * (bw * 0.5);
      for (let c = -1; c <= cols; c += 1) {
        const bx = c * bw + offset;
        const by = r * bh;
        const shade = Math.floor((rand() - 0.5) * 32);
        actx.fillStyle = `rgb(${112 + shade},${54 + Math.floor(shade * 0.5)},${42 + Math.floor(shade * 0.4)})`;
        actx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
        const hv = 165 + Math.floor(rand() * 45);
        hctx.fillStyle = `rgb(${hv},${hv},${hv})`;
        hctx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);
      }
      // Mortar lines
      actx.fillStyle = 'rgba(36,34,34,0.85)';
      actx.fillRect(0, r * bh, size, 2);
      hctx.fillStyle = '#383838';
      hctx.fillRect(0, r * bh, size, 2);
    }
    // Monsoon damp streaks
    for (let s = 0; s < 16; s += 1) {
      const sx = rand() * size;
      actx.fillStyle = 'rgba(20,30,24,0.28)';
      actx.fillRect(sx, 0, 4 + rand() * 8, size);
      rctx.fillStyle = 'rgba(42,42,42,0.45)';
      rctx.fillRect(sx, 0, 4 + rand() * 8, size);
    }
  } else if (kind === 'bark') {
    actx.fillStyle = '#2d2118';
    actx.fillRect(0, 0, size, size);
    hctx.fillStyle = '#787878';
    hctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#a0a0a0';
    rctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 90; i += 1) {
      const x = rand() * size;
      const w = 2 + rand() * 7;
      const bright = rand() > 0.45;
      actx.fillStyle = bright ? 'rgba(72,54,38,0.65)' : 'rgba(18,12,8,0.75)';
      actx.fillRect(x, 0, w, size);
      hctx.fillStyle = bright ? '#d8d8d8' : '#2a2a2a';
      hctx.fillRect(x, 0, w, size);
    }
    // Wet mossy patches
    for (let m = 0; m < 18; m += 1) {
      actx.fillStyle = 'rgba(40,68,36,0.35)';
      actx.fillRect(rand() * size, rand() * size, 12 + rand() * 24, 16 + rand() * 34);
    }
  } else {
    // metal-weathered (scratches + subtle rust patina)
    actx.fillStyle = '#38414d';
    actx.fillRect(0, 0, size, size);
    hctx.fillStyle = '#909090';
    hctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#484848';
    rctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 36; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 10 + rand() * 36;
      const ang = rand() * Math.PI * 2;
      actx.strokeStyle = 'rgba(195,212,230,0.28)';
      hctx.strokeStyle = '#343434';
      actx.lineWidth = 1;
      actx.beginPath();
      actx.moveTo(x, y);
      actx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      actx.stroke();
      hctx.beginPath();
      hctx.moveTo(x, y);
      hctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      hctx.stroke();
    }
    for (let r = 0; r < 14; r += 1) {
      const rx = rand() * size;
      const ry = rand() * size;
      const rad = 6 + rand() * 18;
      const g = actx.createRadialGradient(rx, ry, 1, rx, ry, rad);
      g.addColorStop(0, 'rgba(138,68,32,0.52)');
      g.addColorStop(1, 'rgba(138,68,32,0)');
      actx.fillStyle = g;
      actx.fillRect(rx - rad, ry - rad, rad * 2, rad * 2);
      rctx.fillStyle = 'rgba(190,190,190,0.65)';
      rctx.fillRect(rx - rad * 0.6, ry - rad * 0.6, rad * 1.2, rad * 1.2);
    }
  }

  const normalCanvas = buildNormalCanvasFromHeight(height, kind === 'mud-trail' ? 3.2 : 2.3);

  const wrap = (canvasEl, isColor) => {
    const tex = new THREE.CanvasTexture(canvasEl);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 4;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    map: wrap(albedo, true),
    normalMap: wrap(normalCanvas, false),
    roughnessMap: wrap(rough, false),
  };
}

// =========================================================================
// 8. Procedural Equirectangular HDRI Sky Dome + PMREM Environment Lighting
// =========================================================================
export function createNightHdriDome(renderer, preset = 'night-highway') {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (preset === 'rainy-forest') {
    grad.addColorStop(0, '#07111a');
    grad.addColorStop(0.38, '#102432');
    grad.addColorStop(0.54, '#243c48');
    grad.addColorStop(0.62, '#182422');
    grad.addColorStop(1, '#09100e');
  } else if (preset === 'dhaka-monsoon') {
    grad.addColorStop(0, '#080c1a');
    grad.addColorStop(0.34, '#151e34');
    grad.addColorStop(0.49, '#3a2c38');
    grad.addColorStop(0.56, '#483528');
    grad.addColorStop(0.65, '#191a24');
    grad.addColorStop(1, '#0a0d14');
  } else {
    // night-highway
    grad.addColorStop(0, '#030611');
    grad.addColorStop(0.36, '#0b1832');
    grad.addColorStop(0.48, '#1c3258');
    grad.addColorStop(0.54, '#2d4670');
    grad.addColorStop(0.62, '#101828');
    grad.addColorStop(1, '#060910');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const rand = mulberry32(preset.length * 911);
  // Subtle moon / horizon glow + stars + specular city/streetlight hotspots for metallic reflections
  if (preset === 'night-highway') {
    for (let i = 0; i < 160; i += 1) {
      const sx = rand() * w;
      const sy = rand() * (h * 0.44);
      const a = 0.25 + rand() * 0.7;
      ctx.fillStyle = `rgba(215,235,255,${a.toFixed(2)})`;
      ctx.fillRect(sx, sy, 1.5, 1.5);
    }
    // Moon + cyan/magenta city horizon reflection spots
    const spots = [
      { x: w * 0.72, y: h * 0.22, r: 34, c: 'rgba(210,235,255,0.85)' },
      { x: w * 0.25, y: h * 0.49, r: 58, c: 'rgba(56,189,248,0.52)' },
      { x: w * 0.5, y: h * 0.5, r: 64, c: 'rgba(255,170,80,0.45)' },
      { x: w * 0.82, y: h * 0.49, r: 52, c: 'rgba(244,114,182,0.45)' },
    ];
    for (const sp of spots) {
      const sg = ctx.createRadialGradient(sp.x, sp.y, 2, sp.x, sp.y, sp.r);
      sg.addColorStop(0, sp.c);
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sp.x - sp.r, sp.y - sp.r, sp.r * 2, sp.r * 2);
    }
  } else if (preset === 'rainy-forest') {
    // Misty overcast moonlight bands
    for (let i = 0; i < 6; i += 1) {
      const mx = (i / 6) * w + 30;
      const my = h * (0.28 + rand() * 0.16);
      const mr = 50 + rand() * 45;
      const sg = ctx.createRadialGradient(mx, my, 4, mx, my, mr);
      sg.addColorStop(0, 'rgba(145,195,215,0.34)');
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
    }
  } else {
    // dhaka-monsoon sodium vapor + neon billboard bounce
    const spots = [
      { x: w * 0.18, y: h * 0.48, r: 60, c: 'rgba(255,178,72,0.65)' },
      { x: w * 0.45, y: h * 0.47, r: 55, c: 'rgba(56,214,185,0.52)' },
      { x: w * 0.68, y: h * 0.49, r: 65, c: 'rgba(255,112,92,0.58)' },
      { x: w * 0.88, y: h * 0.48, r: 52, c: 'rgba(250,204,21,0.55)' },
    ];
    for (const sp of spots) {
      const sg = ctx.createRadialGradient(sp.x, sp.y, 2, sp.x, sp.y, sp.r);
      sg.addColorStop(0, sp.c);
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(sp.x - sp.r, sp.y - sp.r, sp.r * 2, sp.r * 2);
    }
  }

  const skyTex = new THREE.CanvasTexture(c);
  skyTex.mapping = THREE.EquirectangularReflectionMapping;
  skyTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(skyTex);
  pmrem.dispose();

  return {
    envMap: envRT.texture,
    skyTexture: skyTex,
    dispose() {
      envRT.dispose();
      skyTex.dispose();
    },
  };
}

// =========================================================================
// 6. Grounded Contact Shadow Decal (Zero Shadow-Map Cost)
// =========================================================================
let sharedContactTex = null;
function getContactShadowTexture() {
  if (sharedContactTex) return sharedContactTex;
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, s * 0.14, s / 2, s / 2, s * 0.49);
  g.addColorStop(0, 'rgba(0,0,0,0.92)');
  g.addColorStop(0.62, 'rgba(0,0,0,0.62)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  sharedContactTex = new THREE.CanvasTexture(c);
  return sharedContactTex;
}

export function createContactShadowDecal(width = 2.2, length = 4.5, opacity = 0.86) {
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.025;
  mesh.renderOrder = 1;
  return mesh;
}

// =========================================================================
// 9 & 10. Emissive Bloom Glow Sprites & Zero-PointLight Neon Underglow
// =========================================================================
let sharedGlowTex = null;
export function getGlowSpriteTexture() {
  if (sharedGlowTex) return sharedGlowTex;
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.24, 'rgba(255,255,255,0.78)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  sharedGlowTex = new THREE.CanvasTexture(c);
  return sharedGlowTex;
}

export function createEmissiveHalo(color = 0xff2a4a, scale = 1.6, opacity = 0.85) {
  const mat = new THREE.SpriteMaterial({
    map: getGlowSpriteTexture(),
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scale, scale, 1);
  return sprite;
}

export function createUnderglowDecal(color = 0x00e5ff, width = 3.2, length = 5.8, opacity = 0.65) {
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: getGlowSpriteTexture(),
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.032;
  mesh.renderOrder = 2;
  return mesh;
}

// =========================================================================
// 7. Wet Road Reflection Streak / Fake-Planar Mirror Pool (Zero Scene 2x Cost)
// =========================================================================
let sharedStreakTex = null;
function getReflectionStreakTexture() {
  if (sharedStreakTex) return sharedStreakTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 64, 2, 32, 64, 58);
  g.addColorStop(0, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.38)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 128);
  // Horizontal wet-ripple shimmer lines
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  for (let y = 0; y < 128; y += 6) {
    ctx.fillRect(0, y, 64, 2);
  }
  sharedStreakTex = new THREE.CanvasTexture(c);
  return sharedStreakTex;
}

export function createWetReflectionStreak(color = 0x38bdf8, width = 1.4, length = 7.5, opacity = 0.45) {
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: getReflectionStreakTexture(),
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.036;
  mesh.renderOrder = 2;
  return mesh;
}

// =========================================================================
// 11. Analytical Fresnel Volumetric Headlight / Streetlamp Cones
// =========================================================================
export function createVolumetricBeam(color = 0xfff3d4, length = 18, radius = 3.2, opacity = 0.24) {
  const geo = new THREE.ConeGeometry(radius, length, 18, 1, true);
  // Apex at origin, opens along -Z (forward in Three.js)
  geo.translate(0, -length * 0.5, 0);
  geo.rotateX(Math.PI / 2);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float axial = smoothstep(0.0, 0.22, vUv.y) * pow(1.0 - vUv.y, 1.35);
        float edge = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.45);
        float alpha = axial * edge * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 5;
  return mesh;
}

// =========================================================================
// 12. Single-Draw-Call GPU Rain System + Windshield Droplets & Speed Blur HUD
// =========================================================================
export function createRainSystem(maxCount = 700, box = { w: 46, h: 24, d: 64 }) {
  const positions = new Float32Array(maxCount * 6);
  const speeds = new Float32Array(maxCount);
  const rand = mulberry32(90210);

  for (let i = 0; i < maxCount; i += 1) {
    const x = (rand() - 0.5) * box.w;
    const y = rand() * box.h;
    const z = (rand() - 0.5) * box.d;
    const len = 0.75 + rand() * 0.65;
    speeds[i] = 24 + rand() * 14;
    const o = i * 6;
    positions[o] = x;
    positions[o + 1] = y;
    positions[o + 2] = z;
    positions[o + 3] = x - 0.14;
    positions[o + 4] = y - len;
    positions[o + 5] = z + 0.28;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.LineBasicMaterial({
    color: 0xbcdfff,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;

  return {
    mesh: lines,
    setRatio(ratio) {
      const count = Math.max(0, Math.min(maxCount, Math.floor(maxCount * ratio)));
      geo.setDrawRange(0, count * 2);
      lines.visible = count > 0;
    },
    update(dt, anchorX = 0, anchorZ = 0, forwardSpeed = 12) {
      if (!lines.visible) return;
      const arr = geo.attributes.position.array;
      const active = Math.min(maxCount, Math.floor(geo.drawRange.count / 2));
      const halfW = box.w * 0.5;
      const halfD = box.d * 0.5;
      for (let i = 0; i < active; i += 1) {
        const o = i * 6;
        const vy = speeds[i] * dt;
        const vz = forwardSpeed * dt * 0.7;
        let x = arr[o] - 1.2 * dt;
        let y = arr[o + 1] - vy;
        let z = arr[o + 2] + vz;
        if (y < 0.2) y += box.h;
        if (x < anchorX - halfW) x += box.w;
        else if (x > anchorX + halfW) x -= box.w;
        if (z > anchorZ + halfD) z -= box.d;
        else if (z < anchorZ - halfD) z += box.d;
        arr[o] = x;
        arr[o + 1] = y;
        arr[o + 2] = z;
        arr[o + 3] = x - 0.14;
        arr[o + 4] = y - 0.95;
        arr[o + 5] = z + 0.35;
      }
      geo.attributes.position.needsUpdate = true;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

export function createScreenFxOverlay(container, opts = {}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'cinema-fx-overlay';
  canvas.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4;';
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const rand = mulberry32(4411);
  const drops = Array.from({ length: opts.dropletCount || 34 }, () => ({
    x: rand(),
    y: rand(),
    r: 1.8 + rand() * 3.8,
    vy: 0.04 + rand() * 0.14,
    wobble: rand() * Math.PI * 2,
  }));

  function resize(w, h) {
    const scale = 0.65; // cheap half-ish res overlay
    canvas.width = Math.max(1, Math.floor(w * scale));
    canvas.height = Math.max(1, Math.floor(h * scale));
  }

  function render(dt, state = {}) {
    const w = canvas.width;
    const h = canvas.height;
    if (!ctx || w < 2 || h < 2) return;
    ctx.clearRect(0, 0, w, h);

    const profile = getQualityProfile();

    // 1. Directional Motion Blur Speed Streaks
    if (state.motionBlur && profile.motionBlur && (state.speedRatio || 0) > 0.35) {
      const intensity = Math.min(1, ((state.speedRatio || 0) - 0.35) / 0.65);
      const count = Math.round(28 * intensity * profile.particleScale);
      const cx = w * 0.5;
      const cy = h * 0.46;
      const outer = Math.hypot(w, h) * 0.58;
      const inner = outer * (0.56 - intensity * 0.15);
      const t = performance.now() * 0.012;
      ctx.save();
      ctx.strokeStyle = state.speedColor || 'rgba(130,220,255,0.42)';
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = intensity * 0.48;
      ctx.beginPath();
      for (let i = 0; i < count; i += 1) {
        const a = (i / count) * Math.PI * 2 + Math.sin(t + i * 1.7) * 0.025;
        const r0 = inner + ((i * 41 + t * 90) % 52);
        ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 2. Camera / Windshield Rain Droplets
    if (state.windshieldDrops && profile.windshieldDrops) {
      ctx.save();
      for (let i = 0; i < drops.length; i += 1) {
        const d = drops[i];
        d.y += d.vy * dt * (1 + (state.speedRatio || 0) * 0.8);
        if (d.y > 1.05) {
          d.y = -0.05;
          d.x = rand();
        }
        const px = (d.x + Math.sin(d.y * 12 + d.wobble) * 0.004) * w;
        const py = d.y * h;
        // Faint trail
        ctx.strokeStyle = 'rgba(190,225,255,0.12)';
        ctx.lineWidth = d.r * 0.7;
        ctx.beginPath();
        ctx.moveTo(px, py - d.r * 3.5);
        ctx.lineTo(px, py);
        ctx.stroke();
        // Droplet bead highlight
        ctx.fillStyle = 'rgba(215,240,255,0.28)';
        ctx.beginPath();
        ctx.ellipse(px, py, d.r * 0.85, d.r * 1.15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.52)';
        ctx.beginPath();
        ctx.arc(px - d.r * 0.25, py - d.r * 0.3, Math.max(0.7, d.r * 0.28), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Cinematic Color Grading Wash & Vignette
    if (state.colorGrading && profile.cinematicGrade) {
      ctx.save();
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.48, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      if (state.gradePreset === 'warm-forest') {
        grad.addColorStop(0, 'rgba(255,188,108,0.05)');
        grad.addColorStop(1, 'rgba(6,16,20,0.44)');
      } else if (state.gradePreset === 'dhaka-cinema') {
        grad.addColorStop(0, 'rgba(255,176,84,0.07)');
        grad.addColorStop(1, 'rgba(8,12,28,0.48)');
      } else {
        grad.addColorStop(0, 'rgba(56,189,248,0.04)');
        grad.addColorStop(1, 'rgba(4,6,18,0.46)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  return {
    canvas,
    resize,
    render,
    dispose() {
      canvas.remove();
    },
  };
}

// =========================================================================
// 13. Pure CPU Analytical Spring-Damper Chassis Suspension
// =========================================================================
export class SpringSuspension {
  constructor(opts = {}) {
    this.roll = 0;
    this.rollVel = 0;
    this.pitch = 0;
    this.pitchVel = 0;
    this.heave = 0;
    this.heaveVel = 0;
    this.stiffness = opts.stiffness || 95;
    this.damping = opts.damping || 12;
    this.maxRoll = opts.maxRoll || 0.16;
    this.maxPitch = opts.maxPitch || 0.11;
  }

  update(dt, { steer = 0, accel = 0, brake = 0, bump = 0, enabled = true }) {
    if (!enabled) {
      this.roll *= 0.85;
      this.pitch *= 0.85;
      this.heave *= 0.85;
      return this;
    }
    const cdt = Math.min(dt, 0.05);
    const targetRoll = THREE.MathUtils.clamp(-steer * this.maxRoll, -this.maxRoll, this.maxRoll);
    const targetPitch = THREE.MathUtils.clamp(
      brake * this.maxPitch - accel * (this.maxPitch * 0.65),
      -this.maxPitch,
      this.maxPitch
    );
    const targetHeave = bump;

    this.rollVel += ((targetRoll - this.roll) * this.stiffness - this.rollVel * this.damping) * cdt;
    this.roll += this.rollVel * cdt;

    this.pitchVel += ((targetPitch - this.pitch) * this.stiffness - this.pitchVel * this.damping) * cdt;
    this.pitch += this.pitchVel * cdt;

    this.heaveVel += ((targetHeave - this.heave) * (this.stiffness * 1.4) - this.heaveVel * (this.damping * 1.1)) * cdt;
    this.heave += this.heaveVel * cdt;
    return this;
  }
}

// =========================================================================
// Procedural License Plates, Wheel Blur Hub & Bengali Shop Signboards
// =========================================================================
export function createLicensePlateTexture(text = 'MEGH 07', bg = '#f8fafc', fg = '#0f172a', accent = '#2563eb') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 26, 64);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = fg;
  ctx.font = '900 32px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 140, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBanglaSignTexture(title, sub = '', bg = '#0f172a', borderColor = '#38bdf8', textColor = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = textColor;
  ctx.font = '800 54px "Hind Siliguri", "Nirmala UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, sub ? 66 : 82);
  if (sub) {
    ctx.fillStyle = borderColor;
    ctx.font = '700 28px Inter, system-ui, sans-serif';
    ctx.fillText(sub, 256, 122);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWheelTextures() {
  const mk = (blurred) => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#11151d';
    ctx.beginPath();
    ctx.arc(64, 64, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#27303f';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(64, 64, 42, 0, Math.PI * 2);
    ctx.stroke();

    if (blurred) {
      const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 40);
      g.addColorStop(0, '#cbd5e1');
      g.addColorStop(0.5, 'rgba(148,163,184,0.55)');
      g.addColorStop(1, 'rgba(30,41,59,0.2)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(64, 64, 40, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 5;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(64, 64);
        ctx.lineTo(64 + Math.cos(a) * 38, 64 + Math.sin(a) * 38);
        ctx.stroke();
      }
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(64, 64, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return { crisp: mk(false), blurred: mk(true) };
}

// =========================================================================
// Collapsible Live FX Layers Drawer (Video 2 Style Glowing Badges)
// =========================================================================
export function createFxToggleHud(container, layers, onToggle) {
  if (!document.getElementById('gp-cinema-fx-css')) {
    const style = document.createElement('style');
    style.id = 'gp-cinema-fx-css';
    style.textContent = `
      .gp-fx-wrap{position:absolute;top:max(58px,env(safe-area-inset-top,0px) + 52px);left:12px;z-index:20;display:flex;flex-direction:column;align-items:flex-start;gap:6px;pointer-events:auto;font-family:Inter,system-ui,sans-serif;}
      .gp-fx-toggle-btn{display:inline-flex;align-items:center;gap:6px;padding:6px 11px;border-radius:999px;border:1px solid rgba(56,189,248,.48);background:rgba(9,14,26,.82);color:#e2f2ff;font-size:11.5px;font-weight:700;letter-spacing:.03em;cursor:pointer;backdrop-filter:blur(8px);box-shadow:0 4px 16px rgba(0,0,0,.35);touch-action:manipulation;}
      .gp-fx-toggle-btn:hover{border-color:#38bdf8;background:rgba(14,24,44,.92);}
      .gp-fx-dot{width:7px;height:7px;border-radius:50%;background:#38bdf8;box-shadow:0 0 8px #38bdf8;}
      .gp-fx-drawer{display:flex;flex-direction:column;gap:5px;max-width:236px;padding:8px;border-radius:12px;border:1px solid rgba(148,163,184,.25);background:rgba(7,11,22,.88);backdrop-filter:blur(10px);box-shadow:0 10px 28px rgba(0,0,0,.48);}
      .gp-fx-drawer[hidden]{display:none !important;}
      .gp-fx-actions{display:flex;gap:5px;margin-bottom:2px;}
      .gp-fx-mini{flex:1;padding:4px 6px;border-radius:7px;border:1px solid rgba(148,163,184,.3);background:rgba(30,41,59,.65);color:#cbd5e1;font-size:10.5px;font-weight:700;cursor:pointer;}
      .gp-fx-mini:hover{border-color:#38bdf8;color:#fff;}
      .gp-fx-pill{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:5px 9px;border-radius:8px;border:1px solid rgba(148,163,184,.22);background:rgba(15,23,42,.72);color:#94a3b8;font-size:11px;font-weight:700;cursor:pointer;text-align:left;transition:all 120ms ease;}
      .gp-fx-pill.is-on{border-color:rgba(56,189,248,.65);background:rgba(14,116,144,.28);color:#f0f9ff;box-shadow:0 0 12px rgba(56,189,248,.22);}
      .gp-fx-pill-state{font-size:9.5px;padding:2px 5px;border-radius:4px;background:rgba(15,23,42,.8);color:#64748b;}
      .gp-fx-pill.is-on .gp-fx-pill-state{background:#38bdf8;color:#06121f;}
      @media (max-width:740px){.gp-fx-wrap{top:max(50px,env(safe-area-inset-top,0px) + 46px);left:8px;}.gp-fx-drawer{max-height:52vh;overflow-y:auto;}}
    `;
    document.head.appendChild(style);
  }

  const wrap = document.createElement('div');
  wrap.className = 'gp-fx-wrap';

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'gp-fx-toggle-btn';
  btn.setAttribute('data-gp-fx-toggle', 'drawer');
  btn.setAttribute('aria-expanded', 'false');

  const drawer = document.createElement('div');
  drawer.className = 'gp-fx-drawer';
  drawer.hidden = true;

  const state = {};
  const pills = new Map();

  function updateHeaderCount() {
    const active = layers.filter((l) => state[l.id]).length;
    btn.innerHTML = `<span class="gp-fx-dot"></span><span>FX Layers (${active}/${layers.length})</span>`;
  }

  const actions = document.createElement('div');
  actions.className = 'gp-fx-actions';
  const btnAll = document.createElement('button');
  btnAll.type = 'button';
  btnAll.className = 'gp-fx-mini';
  btnAll.textContent = 'All ON (After)';
  btnAll.setAttribute('data-gp-fx-toggle', 'all-on');
  const btnNone = document.createElement('button');
  btnNone.type = 'button';
  btnNone.className = 'gp-fx-mini';
  btnNone.textContent = 'Blocky (Before)';
  btnNone.setAttribute('data-gp-fx-toggle', 'all-off');
  actions.append(btnAll, btnNone);
  drawer.appendChild(actions);

  for (const layer of layers) {
    state[layer.id] = layer.defaultOn !== false;
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = `gp-fx-pill${state[layer.id] ? ' is-on' : ''}`;
    pill.setAttribute('data-gp-fx-toggle', layer.id);
    pill.innerHTML = `<span>${layer.label}</span><span class="gp-fx-pill-state">${state[layer.id] ? 'ON' : 'OFF'}</span>`;
    pill.addEventListener('click', (e) => {
      e.stopPropagation();
      state[layer.id] = !state[layer.id];
      pill.classList.toggle('is-on', state[layer.id]);
      pill.querySelector('.gp-fx-pill-state').textContent = state[layer.id] ? 'ON' : 'OFF';
      updateHeaderCount();
      if (typeof onToggle === 'function') onToggle({ ...state }, layer.id);
    });
    pills.set(layer.id, pill);
    drawer.appendChild(pill);
  }

  const setAll = (val) => {
    for (const layer of layers) {
      state[layer.id] = val;
      const pill = pills.get(layer.id);
      if (pill) {
        pill.classList.toggle('is-on', val);
        pill.querySelector('.gp-fx-pill-state').textContent = val ? 'ON' : 'OFF';
      }
    }
    updateHeaderCount();
    if (typeof onToggle === 'function') onToggle({ ...state }, val ? 'all-on' : 'all-off');
  };

  btnAll.addEventListener('click', (e) => { e.stopPropagation(); setAll(true); });
  btnNone.addEventListener('click', (e) => { e.stopPropagation(); setAll(false); });

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    drawer.hidden = !drawer.hidden;
    btn.setAttribute('aria-expanded', String(!drawer.hidden));
  });

  const stop = (e) => e.stopPropagation();
  wrap.addEventListener('pointerdown', stop);
  wrap.addEventListener('touchstart', stop, { passive: true });

  updateHeaderCount();
  wrap.append(btn, drawer);
  container.appendChild(wrap);

  return {
    state,
    setAll,
    getState: () => ({ ...state }),
    setOpen(open) {
      drawer.hidden = !open;
      btn.setAttribute('aria-expanded', String(Boolean(open)));
    },
    dispose() {
      wrap.remove();
    },
  };
}
