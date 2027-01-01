import { THREE, getGlowSpriteTexture } from '../../../js/three-cinema.js';

const TIER_PROFILES = Object.freeze({
  ultra: Object.freeze({ capScale: 1.0, spawnScale: 1.0 }),
  high: Object.freeze({ capScale: 0.78, spawnScale: 0.85 }),
  medium: Object.freeze({ capScale: 0.52, spawnScale: 0.58 }),
  eco: Object.freeze({ capScale: 0.28, spawnScale: 0.34 }),
});

const MAX_COUNTS = Object.freeze({
  tracers: 96,
  muzzles: 48,
  shells: 96,
  fire: 260,
  smoke: 220,
  dust: 180,
  tirePlumes: 360,
  skidMarks: 288,
  sparks: 280,
  nitro: 120,
  shockwaves: 28,
});

function resolveTier(quality) {
  const key =
    typeof quality === 'string'
      ? quality.toLowerCase()
      : quality && typeof quality.tier === 'string'
        ? quality.tier.toLowerCase()
        : 'high';
  return TIER_PROFILES[key] ? key : 'high';
}

function createCrossedPlanesGeometry(width, height, planes = 3, alignAxis = 'z', pivotAtStart = false) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const hw = width * 0.5;
  const y0 = pivotAtStart ? 0 : -height * 0.5;
  const y1 = pivotAtStart ? height : height * 0.5;

  let vOffset = 0;
  for (let p = 0; p < planes; p += 1) {
    const angle = (p / planes) * Math.PI;
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);

    if (alignAxis === 'z') {
      positions.push(
        -hw * ca, -hw * sa, y0,
        hw * ca, hw * sa, y0,
        hw * ca, hw * sa, y1,
        -hw * ca, -hw * sa, y1
      );
    } else {
      positions.push(
        -hw * ca, y0, -hw * sa,
        hw * ca, y0, hw * sa,
        hw * ca, y1, hw * sa,
        -hw * ca, y1, -hw * sa
      );
    }

    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    indices.push(vOffset, vOffset + 1, vOffset + 2, vOffset, vOffset + 2, vOffset + 3);
    vOffset += 4;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createOrthoStarGeometry(size = 1) {
  const h = size * 0.5;
  const positions = new Float32Array([
    -h, -h, 0, h, -h, 0, h, h, 0, -h, h, 0,
    0, -h, -h, 0, -h, h, 0, h, h, 0, h, -h,
    -h, 0, -h, h, 0, -h, h, 0, h, -h, 0, h,
  ]);
  const uvs = new Float32Array([
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
    0, 0, 1, 0, 1, 1, 0, 1,
  ]);
  const indices = [
    0, 1, 2, 0, 2, 3,
    4, 5, 6, 4, 6, 7,
    8, 9, 10, 8, 10, 11,
  ];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createFallbackWhiteTexture() {
  const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
  tex.needsUpdate = true;
  return tex;
}

function createProceduralTextures() {
  const fallbackWhiteTex = createFallbackWhiteTexture();
  if (typeof document === 'undefined') {
    return {
      streakTex: null,
      muzzleTex: null,
      puffTex: null,
      tirePlumeTex: fallbackWhiteTex,
      skidTex: fallbackWhiteTex,
      ringTex: null,
      flameTex: null,
      glowTex: null,
      fallbackWhiteTex,
      owned: [fallbackWhiteTex],
    };
  }

  const owned = [fallbackWhiteTex];

  const streakCanvas = document.createElement('canvas');
  streakCanvas.width = 64;
  streakCanvas.height = 128;
  const sctx = streakCanvas.getContext('2d');
  const sgV = sctx.createLinearGradient(0, 0, 0, 128);
  sgV.addColorStop(0, 'rgba(255,255,255,0)');
  sgV.addColorStop(0.14, 'rgba(255,255,255,1)');
  sgV.addColorStop(0.45, 'rgba(255,255,255,0.88)');
  sgV.addColorStop(0.82, 'rgba(255,255,255,0.34)');
  sgV.addColorStop(1, 'rgba(255,255,255,0)');
  sctx.fillStyle = sgV;
  sctx.fillRect(0, 0, 64, 128);
  sctx.globalCompositeOperation = 'destination-in';
  const sgH = sctx.createLinearGradient(0, 0, 64, 0);
  sgH.addColorStop(0, 'rgba(255,255,255,0)');
  sgH.addColorStop(0.28, 'rgba(255,255,255,0.45)');
  sgH.addColorStop(0.5, 'rgba(255,255,255,1)');
  sgH.addColorStop(0.72, 'rgba(255,255,255,0.45)');
  sgH.addColorStop(1, 'rgba(255,255,255,0)');
  sctx.fillStyle = sgH;
  sctx.fillRect(0, 0, 64, 128);
  const streakTex = new THREE.CanvasTexture(streakCanvas);
  owned.push(streakTex);

  const muzzleCanvas = document.createElement('canvas');
  muzzleCanvas.width = 128;
  muzzleCanvas.height = 128;
  const mctx = muzzleCanvas.getContext('2d');
  const mg = mctx.createRadialGradient(64, 64, 2, 64, 64, 58);
  mg.addColorStop(0, 'rgba(255,255,255,1)');
  mg.addColorStop(0.28, 'rgba(255,248,220,0.9)');
  mg.addColorStop(0.58, 'rgba(255,200,120,0.34)');
  mg.addColorStop(1, 'rgba(255,140,40,0)');
  mctx.fillStyle = mg;
  mctx.fillRect(0, 0, 128, 128);
  mctx.save();
  mctx.translate(64, 64);
  for (let i = 0; i < 6; i += 1) {
    mctx.rotate(Math.PI / 3);
    const spikeGrad = mctx.createLinearGradient(0, 0, 60, 0);
    spikeGrad.addColorStop(0, 'rgba(255,255,255,0.95)');
    spikeGrad.addColorStop(0.6, 'rgba(255,230,170,0.55)');
    spikeGrad.addColorStop(1, 'rgba(255,180,80,0)');
    mctx.fillStyle = spikeGrad;
    mctx.beginPath();
    mctx.moveTo(0, -5);
    mctx.lineTo(60, 0);
    mctx.lineTo(0, 5);
    mctx.closePath();
    mctx.fill();
  }
  mctx.restore();
  const muzzleTex = new THREE.CanvasTexture(muzzleCanvas);
  owned.push(muzzleTex);

  const puffCanvas = document.createElement('canvas');
  puffCanvas.width = 128;
  puffCanvas.height = 128;
  const pctx = puffCanvas.getContext('2d');
  const lobes = [
    [64, 64, 50, 0.72],
    [48, 54, 34, 0.56],
    [82, 56, 32, 0.52],
    [54, 78, 34, 0.54],
    [76, 76, 30, 0.48],
  ];
  for (let i = 0; i < lobes.length; i += 1) {
    const [cx, cy, r, alpha] = lobes[i];
    const pg = pctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    pg.addColorStop(0, `rgba(255,255,255,${alpha})`);
    pg.addColorStop(0.55, `rgba(242,242,242,${(alpha * 0.58).toFixed(3)})`);
    pg.addColorStop(1, 'rgba(220,220,220,0)');
    pctx.fillStyle = pg;
    pctx.beginPath();
    pctx.arc(cx, cy, r, 0, Math.PI * 2);
    pctx.fill();
  }
  const puffTex = new THREE.CanvasTexture(puffCanvas);
  owned.push(puffTex);

  const plumeCanvas = document.createElement('canvas');
  plumeCanvas.width = 128;
  plumeCanvas.height = 128;
  const tpctx = plumeCanvas.getContext('2d');
  const plumeLobes = [
    [64, 62, 46, 0.78, 255],
    [45, 56, 33, 0.62, 248],
    [83, 55, 31, 0.58, 244],
    [52, 77, 32, 0.58, 232],
    [77, 76, 30, 0.54, 228],
    [63, 44, 27, 0.52, 255],
    [64, 70, 38, 0.45, 220],
  ];
  for (let i = 0; i < plumeLobes.length; i += 1) {
    const [cx, cy, r, alpha, lum] = plumeLobes[i];
    const pg = tpctx.createRadialGradient(cx, cy, r * 0.06, cx, cy, r);
    pg.addColorStop(0, `rgba(${lum},${lum},${lum},${alpha})`);
    pg.addColorStop(0.52, `rgba(${lum - 12},${lum - 12},${lum - 12},${(alpha * 0.56).toFixed(3)})`);
    pg.addColorStop(0.84, `rgba(${lum - 24},${lum - 24},${lum - 24},${(alpha * 0.16).toFixed(3)})`);
    pg.addColorStop(1, 'rgba(200,200,200,0)');
    tpctx.fillStyle = pg;
    tpctx.beginPath();
    tpctx.arc(cx, cy, r, 0, Math.PI * 2);
    tpctx.fill();
  }
  const tirePlumeTex = new THREE.CanvasTexture(plumeCanvas);
  owned.push(tirePlumeTex);

  const skidCanvas = document.createElement('canvas');
  skidCanvas.width = 64;
  skidCanvas.height = 128;
  const skctx = skidCanvas.getContext('2d');
  const baseTrack = skctx.createLinearGradient(0, 0, 64, 0);
  baseTrack.addColorStop(0, 'rgba(255,255,255,0)');
  baseTrack.addColorStop(0.12, 'rgba(235,235,235,0.58)');
  baseTrack.addColorStop(0.28, 'rgba(255,255,255,0.88)');
  baseTrack.addColorStop(0.45, 'rgba(210,210,210,0.42)');
  baseTrack.addColorStop(0.55, 'rgba(210,210,210,0.42)');
  baseTrack.addColorStop(0.72, 'rgba(255,255,255,0.88)');
  baseTrack.addColorStop(0.88, 'rgba(235,235,235,0.58)');
  baseTrack.addColorStop(1, 'rgba(255,255,255,0)');
  skctx.fillStyle = baseTrack;
  skctx.fillRect(0, 0, 64, 128);

  skctx.fillStyle = 'rgba(255,255,255,0.38)';
  for (let y = 8; y < 120; y += 14) {
    skctx.fillRect(8, y, 18, 7);
    skctx.fillRect(38, y + 6, 18, 7);
  }
  skctx.globalCompositeOperation = 'destination-in';
  const skMask = skctx.createLinearGradient(0, 0, 0, 128);
  skMask.addColorStop(0, 'rgba(255,255,255,0)');
  skMask.addColorStop(0.16, 'rgba(255,255,255,0.92)');
  skMask.addColorStop(0.5, 'rgba(255,255,255,1)');
  skMask.addColorStop(0.84, 'rgba(255,255,255,0.92)');
  skMask.addColorStop(1, 'rgba(255,255,255,0)');
  skctx.fillStyle = skMask;
  skctx.fillRect(0, 0, 64, 128);
  const skidTex = new THREE.CanvasTexture(skidCanvas);
  owned.push(skidTex);

  const ringCanvas = document.createElement('canvas');
  ringCanvas.width = 128;
  ringCanvas.height = 128;
  const rctx = ringCanvas.getContext('2d');
  const rg = rctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  rg.addColorStop(0, 'rgba(255,255,255,0)');
  rg.addColorStop(0.42, 'rgba(255,255,255,0.06)');
  rg.addColorStop(0.7, 'rgba(255,255,255,0.48)');
  rg.addColorStop(0.84, 'rgba(255,255,255,1)');
  rg.addColorStop(0.93, 'rgba(255,255,255,0.52)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  rctx.fillStyle = rg;
  rctx.fillRect(0, 0, 128, 128);
  const ringTex = new THREE.CanvasTexture(ringCanvas);
  owned.push(ringTex);

  const flameCanvas = document.createElement('canvas');
  flameCanvas.width = 64;
  flameCanvas.height = 128;
  const fctx = flameCanvas.getContext('2d');
  const fg = fctx.createRadialGradient(32, 102, 2, 32, 70, 56);
  fg.addColorStop(0, 'rgba(255,255,255,1)');
  fg.addColorStop(0.28, 'rgba(255,255,255,0.88)');
  fg.addColorStop(0.62, 'rgba(255,255,255,0.34)');
  fg.addColorStop(1, 'rgba(255,255,255,0)');
  fctx.fillStyle = fg;
  fctx.fillRect(0, 0, 64, 128);
  fctx.globalCompositeOperation = 'destination-in';
  const fMask = fctx.createLinearGradient(0, 0, 0, 128);
  fMask.addColorStop(0, 'rgba(255,255,255,0)');
  fMask.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  fMask.addColorStop(0.82, 'rgba(255,255,255,1)');
  fMask.addColorStop(1, 'rgba(255,255,255,0.95)');
  fctx.fillStyle = fMask;
  fctx.fillRect(0, 0, 64, 128);
  const flameTex = new THREE.CanvasTexture(flameCanvas);
  owned.push(flameTex);

  const glowTex = getGlowSpriteTexture();

  return {
    streakTex,
    muzzleTex,
    puffTex,
    tirePlumeTex,
    skidTex,
    ringTex,
    flameTex,
    glowTex,
    fallbackWhiteTex,
    owned,
  };
}

function initInstancedPool(geometry, material, maxCount, renderOrder = 4, withColor = true) {
  const mesh = new THREE.InstancedMesh(geometry, material, maxCount);
  mesh.frustumCulled = false;
  mesh.renderOrder = renderOrder;

  const hiddenMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  const white = withColor ? new THREE.Color(0xffffff) : null;
  for (let i = 0; i < maxCount; i += 1) {
    mesh.setMatrixAt(i, hiddenMatrix);
    if (white) mesh.setColorAt(i, white);
  }
  mesh.count = 0;
  mesh.visible = false;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

function allocateSlot(pool) {
  if (pool.cap <= 0) return -1;
  if (pool.active < pool.cap) {
    const idx = pool.active;
    pool.active += 1;
    return idx;
  }
  const idx = pool.evict % pool.cap;
  pool.evict = (pool.evict + 1) % pool.cap;
  return idx;
}

function countRateSpawns(ratePerSec, dt) {
  const expected = ratePerSec * dt;
  if (expected <= 0) return 0;
  const whole = Math.floor(expected);
  const frac = expected - whole;
  return whole + (Math.random() < frac ? 1 : 0);
}

export function createCombatVfx(scene, quality = 'high') {
  const root = new THREE.Group();
  root.name = 'fury-gauntlet-combat-vfx';
  if (scene && typeof scene.add === 'function') {
    scene.add(root);
  }

  let enabled = true;
  let tireDustEnabled = true;
  let currentTier = resolveTier(quality);
  let tierProfile = TIER_PROFILES[currentTier];

  const textures = createProceduralTextures();

  const _vPos = new THREE.Vector3();
  const _vDir = new THREE.Vector3();
  const _vScale = new THREE.Vector3();
  const _qRot = new THREE.Quaternion();
  const _qSpin = new THREE.Quaternion();
  const _euler = new THREE.Euler();
  const _m4 = new THREE.Matrix4();
  const _cOut = new THREE.Color();
  const _cTmp = new THREE.Color();
  const _zAxis = new THREE.Vector3(0, 0, 1);

  const tracerGeo = createCrossedPlanesGeometry(0.24, 1.0, 3, 'z', false);
  const tracerMat = new THREE.MeshBasicMaterial({
    map: textures.streakTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const tracerMesh = initInstancedPool(tracerGeo, tracerMat, MAX_COUNTS.tracers, 6);
  root.add(tracerMesh);

  const tracerPool = {
    mesh: tracerMesh,
    max: MAX_COUNTS.tracers,
    cap: MAX_COUNTS.tracers,
    active: 0,
    evict: 0,
    x: new Float32Array(MAX_COUNTS.tracers),
    y: new Float32Array(MAX_COUNTS.tracers),
    z: new Float32Array(MAX_COUNTS.tracers),
    dx: new Float32Array(MAX_COUNTS.tracers),
    dy: new Float32Array(MAX_COUNTS.tracers),
    dz: new Float32Array(MAX_COUNTS.tracers),
    speed: new Float32Array(MAX_COUNTS.tracers),
    len: new Float32Array(MAX_COUNTS.tracers),
    width: new Float32Array(MAX_COUNTS.tracers),
    age: new Float32Array(MAX_COUNTS.tracers),
    life: new Float32Array(MAX_COUNTS.tracers),
    r: new Float32Array(MAX_COUNTS.tracers),
    g: new Float32Array(MAX_COUNTS.tracers),
    b: new Float32Array(MAX_COUNTS.tracers),
  };

  const muzzleGeo = createOrthoStarGeometry(1.0);
  const muzzleMat = new THREE.MeshBasicMaterial({
    map: textures.muzzleTex,
    color: 0xffffff,
    transparent: true,
    opacity: 1.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const muzzleMesh = initInstancedPool(muzzleGeo, muzzleMat, MAX_COUNTS.muzzles, 7);
  root.add(muzzleMesh);

  const muzzlePool = {
    mesh: muzzleMesh,
    max: MAX_COUNTS.muzzles,
    cap: MAX_COUNTS.muzzles,
    active: 0,
    evict: 0,
    x: new Float32Array(MAX_COUNTS.muzzles),
    y: new Float32Array(MAX_COUNTS.muzzles),
    z: new Float32Array(MAX_COUNTS.muzzles),
    dx: new Float32Array(MAX_COUNTS.muzzles),
    dy: new Float32Array(MAX_COUNTS.muzzles),
    dz: new Float32Array(MAX_COUNTS.muzzles),
    roll: new Float32Array(MAX_COUNTS.muzzles),
    size: new Float32Array(MAX_COUNTS.muzzles),
    age: new Float32Array(MAX_COUNTS.muzzles),
    life: new Float32Array(MAX_COUNTS.muzzles),
  };

  const shellGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.11, 6);
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.88,
    roughness: 0.24,
    emissive: 0x4b3208,
    emissiveIntensity: 0.45,
  });
  const shellMesh = initInstancedPool(shellGeo, shellMat, MAX_COUNTS.shells, 4);
  root.add(shellMesh);

  const shellPool = {
    mesh: shellMesh,
    max: MAX_COUNTS.shells,
    cap: MAX_COUNTS.shells,
    active: 0,
    evict: 0,
    x: new Float32Array(MAX_COUNTS.shells),
    y: new Float32Array(MAX_COUNTS.shells),
    z: new Float32Array(MAX_COUNTS.shells),
    vx: new Float32Array(MAX_COUNTS.shells),
    vy: new Float32Array(MAX_COUNTS.shells),
    vz: new Float32Array(MAX_COUNTS.shells),
    rx: new Float32Array(MAX_COUNTS.shells),
    ry: new Float32Array(MAX_COUNTS.shells),
    rz: new Float32Array(MAX_COUNTS.shells),
    avx: new Float32Array(MAX_COUNTS.shells),
    avy: new Float32Array(MAX_COUNTS.shells),
    avz: new Float32Array(MAX_COUNTS.shells),
    floorY: new Float32Array(MAX_COUNTS.shells),
    age: new Float32Array(MAX_COUNTS.shells),
    life: new Float32Array(MAX_COUNTS.shells),
  };

  const fireGeo = createOrthoStarGeometry(1.0);
  const fireMat = new THREE.MeshBasicMaterial({
    map: textures.glowTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const fireMesh = initInstancedPool(fireGeo, fireMat, MAX_COUNTS.fire, 6);
  root.add(fireMesh);

  const firePool = {
    mesh: fireMesh,
    max: MAX_COUNTS.fire,
    cap: MAX_COUNTS.fire,
    active: 0,
    evict: 0,
    x: new Float32Array(MAX_COUNTS.fire),
    y: new Float32Array(MAX_COUNTS.fire),
    z: new Float32Array(MAX_COUNTS.fire),
    vx: new Float32Array(MAX_COUNTS.fire),
    vy: new Float32Array(MAX_COUNTS.fire),
    vz: new Float32Array(MAX_COUNTS.fire),
    drag: new Float32Array(MAX_COUNTS.fire),
    rise: new Float32Array(MAX_COUNTS.fire),
    s0: new Float32Array(MAX_COUNTS.fire),
    s1: new Float32Array(MAX_COUNTS.fire),
    stretchY: new Float32Array(MAX_COUNTS.fire),
    rot: new Float32Array(MAX_COUNTS.fire),
    vrot: new Float32Array(MAX_COUNTS.fire),
    r0: new Float32Array(MAX_COUNTS.fire),
    g0: new Float32Array(MAX_COUNTS.fire),
    b0: new Float32Array(MAX_COUNTS.fire),
    r1: new Float32Array(MAX_COUNTS.fire),
    g1: new Float32Array(MAX_COUNTS.fire),
    b1: new Float32Array(MAX_COUNTS.fire),
    age: new Float32Array(MAX_COUNTS.fire),
    life: new Float32Array(MAX_COUNTS.fire),
  };

  const smokeGeo = createOrthoStarGeometry(1.0);
  const smokeMat = new THREE.MeshBasicMaterial({
    map: textures.puffTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const smokeMesh = initInstancedPool(smokeGeo, smokeMat, MAX_COUNTS.smoke, 5);
  root.add(smokeMesh);

  const smokePool = {
    mesh: smokeMesh,
    max: MAX_COUNTS.smoke,
    cap: MAX_COUNTS.smoke,
    active: 0,
    evict: 0,
    x: new Float32Array(MAX_COUNTS.smoke),
    y: new Float32Array(MAX_COUNTS.smoke),
    z: new Float32Array(MAX_COUNTS.smoke),
    vx: new Float32Array(MAX_COUNTS.smoke),
    vy: new Float32Array(MAX_COUNTS.smoke),
    vz: new Float32Array(MAX_COUNTS.smoke),
    drag: new Float32Array(MAX_COUNTS.smoke),
    rise: new Float32Array(MAX_COUNTS.smoke),
    s0: new Float32Array(MAX_COUNTS.smoke),
    s1: new Float32Array(MAX_COUNTS.smoke),
    rot: new Float32Array(MAX_COUNTS.smoke),
    vrot: new Float32Array(MAX_COUNTS.smoke),
    r: new Float32Array(MAX_COUNTS.smoke),
    g: new Float32Array(MAX_COUNTS.smoke),
    b: new Float32Array(MAX_COUNTS.smoke),
    age: new Float32Array(MAX_COUNTS.smoke),
    life: new Float32Array(MAX_COUNTS.smoke),
  };

  const dustGeo = createOrthoStarGeometry(1.0);
  const dustMat = new THREE.MeshBasicMaterial({
    map: textures.puffTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const dustMesh = initInstancedPool(dustGeo, dustMat, MAX_COUNTS.dust, 4);
  root.add(dustMesh);

  const dustPool = {
    mesh: dustMesh,
    max: MAX_COUNTS.dust,
    cap: MAX_COUNTS.dust,
    active: 0,
    evict: 0,
    x: new Float32Array(MAX_COUNTS.dust),
    y: new Float32Array(MAX_COUNTS.dust),
    z: new Float32Array(MAX_COUNTS.dust),
    vx: new Float32Array(MAX_COUNTS.dust),
    vy: new Float32Array(MAX_COUNTS.dust),
    vz: new Float32Array(MAX_COUNTS.dust),
    drag: new Float32Array(MAX_COUNTS.dust),
    s0: new Float32Array(MAX_COUNTS.dust),
    s1: new Float32Array(MAX_COUNTS.dust),
    rot: new Float32Array(MAX_COUNTS.dust),
    vrot: new Float32Array(MAX_COUNTS.dust),
    r: new Float32Array(MAX_COUNTS.dust),
    g: new Float32Array(MAX_COUNTS.dust),
    b: new Float32Array(MAX_COUNTS.dust),
    age: new Float32Array(MAX_COUNTS.dust),
    life: new Float32Array(MAX_COUNTS.dust),
  };

  const tirePlumeGeo = createOrthoStarGeometry(1.0);
  const tirePlumeTints = new Float32Array(MAX_COUNTS.tirePlumes * 4);
  const tirePlumeTintAttr = new THREE.InstancedBufferAttribute(tirePlumeTints, 4);
  tirePlumeTintAttr.setUsage(THREE.DynamicDrawUsage);
  tirePlumeGeo.setAttribute('aTint', tirePlumeTintAttr);

  const tirePlumeMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: textures.tirePlumeTex || textures.fallbackWhiteTex },
    },
    vertexShader: `
      attribute vec4 aTint;
      varying vec2 vUv;
      varying vec4 vTint;
      void main() {
        vUv = uv;
        vTint = aTint;
        vec4 lp = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * lp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying vec4 vTint;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        float alpha = tex.a * vTint.a;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(tex.rgb * vTint.rgb, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const tirePlumeMesh = initInstancedPool(tirePlumeGeo, tirePlumeMat, MAX_COUNTS.tirePlumes, 4, false);
  tirePlumeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(tirePlumeMesh);

  const tirePlumePool = {
    mesh: tirePlumeMesh,
    tints: tirePlumeTints,
    tintAttr: tirePlumeTintAttr,
    max: MAX_COUNTS.tirePlumes,
    cap: MAX_COUNTS.tirePlumes,
    active: 0,
    evict: 0,
    x: new Float32Array(MAX_COUNTS.tirePlumes),
    y: new Float32Array(MAX_COUNTS.tirePlumes),
    z: new Float32Array(MAX_COUNTS.tirePlumes),
    vx: new Float32Array(MAX_COUNTS.tirePlumes),
    vy: new Float32Array(MAX_COUNTS.tirePlumes),
    vz: new Float32Array(MAX_COUNTS.tirePlumes),
    drag: new Float32Array(MAX_COUNTS.tirePlumes),
    rise: new Float32Array(MAX_COUNTS.tirePlumes),
    s0: new Float32Array(MAX_COUNTS.tirePlumes),
    s1: new Float32Array(MAX_COUNTS.tirePlumes),
    stretchY: new Float32Array(MAX_COUNTS.tirePlumes),
    rot: new Float32Array(MAX_COUNTS.tirePlumes),
    vrot: new Float32Array(MAX_COUNTS.tirePlumes),
    r0: new Float32Array(MAX_COUNTS.tirePlumes),
    g0: new Float32Array(MAX_COUNTS.tirePlumes),
    b0: new Float32Array(MAX_COUNTS.tirePlumes),
    r1: new Float32Array(MAX_COUNTS.tirePlumes),
    g1: new Float32Array(MAX_COUNTS.tirePlumes),
    b1: new Float32Array(MAX_COUNTS.tirePlumes),
    alpha: new Float32Array(MAX_COUNTS.tirePlumes),
    age: new Float32Array(MAX_COUNTS.tirePlumes),
    life: new Float32Array(MAX_COUNTS.tirePlumes),
  };

  const skidGeo = new THREE.PlaneGeometry(1.0, 1.0);
  skidGeo.rotateX(-Math.PI * 0.5);
  const skidTints = new Float32Array(MAX_COUNTS.skidMarks * 4);
  const skidTintAttr = new THREE.InstancedBufferAttribute(skidTints, 4);
  skidTintAttr.setUsage(THREE.DynamicDrawUsage);
  skidGeo.setAttribute('aTint', skidTintAttr);

  const skidMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: textures.skidTex || textures.fallbackWhiteTex },
    },
    vertexShader: `
      attribute vec4 aTint;
      varying vec2 vUv;
      varying vec4 vTint;
      void main() {
        vUv = uv;
        vTint = aTint;
        vec4 lp = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          lp = instanceMatrix * lp;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * lp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying vec4 vTint;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        float alpha = tex.a * vTint.a;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(tex.rgb * vTint.rgb, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    side: THREE.DoubleSide,
  });
  const skidMesh = initInstancedPool(skidGeo, skidMat, MAX_COUNTS.skidMarks, 3, false);
  skidMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(skidMesh);

  const _zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

  const skidPool = {
    mesh: skidMesh,
    tints: skidTints,
    tintAttr: skidTintAttr,
    max: MAX_COUNTS.skidMarks,
    cap: MAX_COUNTS.skidMarks,
    active: 0,
    ringHead: 0,
    highWater: 0,
    dirtyMatrix: false,
    dirtyTint: false,
    alive: new Uint8Array(MAX_COUNTS.skidMarks),
    r: new Float32Array(MAX_COUNTS.skidMarks),
    g: new Float32Array(MAX_COUNTS.skidMarks),
    b: new Float32Array(MAX_COUNTS.skidMarks),
    baseAlpha: new Float32Array(MAX_COUNTS.skidMarks),
    age: new Float32Array(MAX_COUNTS.skidMarks),
    life: new Float32Array(MAX_COUNTS.skidMarks),
  };

  const sparkGeo = createCrossedPlanesGeometry(0.11, 1.0, 2, 'z', false);
  const sparkMat = new THREE.MeshBasicMaterial({
    map: textures.streakTex,
    color: 0xffffff,
    transparent: true,
    opacity: 1.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const sparkMesh = initInstancedPool(sparkGeo, sparkMat, MAX_COUNTS.sparks, 7);
  root.add(sparkMesh);

  const sparkPool = {
    mesh: sparkMesh,
    max: MAX_COUNTS.sparks,
    cap: MAX_COUNTS.sparks,
    active: 0,
    evict: 0,
    x: new Float32Array(MAX_COUNTS.sparks),
    y: new Float32Array(MAX_COUNTS.sparks),
    z: new Float32Array(MAX_COUNTS.sparks),
    vx: new Float32Array(MAX_COUNTS.sparks),
    vy: new Float32Array(MAX_COUNTS.sparks),
    vz: new Float32Array(MAX_COUNTS.sparks),
    floorY: new Float32Array(MAX_COUNTS.sparks),
    r0: new Float32Array(MAX_COUNTS.sparks),
    g0: new Float32Array(MAX_COUNTS.sparks),
    b0: new Float32Array(MAX_COUNTS.sparks),
    r1: new Float32Array(MAX_COUNTS.sparks),
    g1: new Float32Array(MAX_COUNTS.sparks),
    b1: new Float32Array(MAX_COUNTS.sparks),
    age: new Float32Array(MAX_COUNTS.sparks),
    life: new Float32Array(MAX_COUNTS.sparks),
  };

  const nitroGeo = createCrossedPlanesGeometry(0.38, 1.0, 2, 'z', true);
  const nitroMat = new THREE.MeshBasicMaterial({
    map: textures.flameTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const nitroMesh = initInstancedPool(nitroGeo, nitroMat, MAX_COUNTS.nitro, 6);
  root.add(nitroMesh);

  const nitroPool = {
    mesh: nitroMesh,
    max: MAX_COUNTS.nitro,
    cap: MAX_COUNTS.nitro,
    active: 0,
    evict: 0,
    x: new Float32Array(MAX_COUNTS.nitro),
    y: new Float32Array(MAX_COUNTS.nitro),
    z: new Float32Array(MAX_COUNTS.nitro),
    dx: new Float32Array(MAX_COUNTS.nitro),
    dy: new Float32Array(MAX_COUNTS.nitro),
    dz: new Float32Array(MAX_COUNTS.nitro),
    speed: new Float32Array(MAX_COUNTS.nitro),
    width: new Float32Array(MAX_COUNTS.nitro),
    len: new Float32Array(MAX_COUNTS.nitro),
    roll: new Float32Array(MAX_COUNTS.nitro),
    r0: new Float32Array(MAX_COUNTS.nitro),
    g0: new Float32Array(MAX_COUNTS.nitro),
    b0: new Float32Array(MAX_COUNTS.nitro),
    r1: new Float32Array(MAX_COUNTS.nitro),
    g1: new Float32Array(MAX_COUNTS.nitro),
    b1: new Float32Array(MAX_COUNTS.nitro),
    age: new Float32Array(MAX_COUNTS.nitro),
    life: new Float32Array(MAX_COUNTS.nitro),
  };

  const shockGeo = new THREE.PlaneGeometry(2.0, 2.0);
  shockGeo.rotateX(-Math.PI * 0.5);
  const shockMat = new THREE.MeshBasicMaterial({
    map: textures.ringTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const shockMesh = initInstancedPool(shockGeo, shockMat, MAX_COUNTS.shockwaves, 7);
  root.add(shockMesh);

  const shockPool = {
    mesh: shockMesh,
    max: MAX_COUNTS.shockwaves,
    cap: MAX_COUNTS.shockwaves,
    active: 0,
    evict: 0,
    x: new Float32Array(MAX_COUNTS.shockwaves),
    y: new Float32Array(MAX_COUNTS.shockwaves),
    z: new Float32Array(MAX_COUNTS.shockwaves),
    tiltX: new Float32Array(MAX_COUNTS.shockwaves),
    tiltZ: new Float32Array(MAX_COUNTS.shockwaves),
    s0: new Float32Array(MAX_COUNTS.shockwaves),
    s1: new Float32Array(MAX_COUNTS.shockwaves),
    r: new Float32Array(MAX_COUNTS.shockwaves),
    g: new Float32Array(MAX_COUNTS.shockwaves),
    b: new Float32Array(MAX_COUNTS.shockwaves),
    age: new Float32Array(MAX_COUNTS.shockwaves),
    life: new Float32Array(MAX_COUNTS.shockwaves),
  };

  const allPools = [
    tracerPool,
    muzzlePool,
    shellPool,
    firePool,
    smokePool,
    dustPool,
    tirePlumePool,
    sparkPool,
    nitroPool,
    shockPool,
  ];

  function applyQualityCaps() {
    for (let i = 0; i < allPools.length; i += 1) {
      const p = allPools[i];
      p.cap = Math.max(4, Math.round(p.max * tierProfile.capScale));
      if (p.active > p.cap) {
        p.active = p.cap;
        p.mesh.count = p.active;
      }
      if (p.evict >= p.cap) p.evict = 0;
    }

    const nextSkidCap = Math.max(64, Math.round(skidPool.max * tierProfile.capScale));
    skidPool.cap = nextSkidCap;
    if (skidPool.highWater > nextSkidCap) {
      for (let i = nextSkidCap; i < skidPool.highWater; i += 1) {
        if (skidPool.alive[i]) {
          skidPool.alive[i] = 0;
          skidPool.active = Math.max(0, skidPool.active - 1);
          skidPool.tints[i * 4 + 3] = 0;
        }
      }
      skidPool.highWater = nextSkidCap;
      skidPool.mesh.count = skidPool.active > 0 ? skidPool.highWater : 0;
      skidPool.tintAttr.needsUpdate = true;
    }
    if (skidPool.ringHead >= nextSkidCap) skidPool.ringHead = 0;
  }
  applyQualityCaps();

  function addFireParticle(
    x, y, z,
    vx, vy, vz,
    s0, s1,
    life,
    hex0, hex1,
    drag = 2.4,
    rise = 1.6,
    stretchY = 1.0
  ) {
    const idx = allocateSlot(firePool);
    if (idx < 0) return;
    _cTmp.setHex(hex0);
    firePool.r0[idx] = _cTmp.r;
    firePool.g0[idx] = _cTmp.g;
    firePool.b0[idx] = _cTmp.b;
    _cTmp.setHex(hex1);
    firePool.r1[idx] = _cTmp.r;
    firePool.g1[idx] = _cTmp.g;
    firePool.b1[idx] = _cTmp.b;
    firePool.x[idx] = x;
    firePool.y[idx] = y;
    firePool.z[idx] = z;
    firePool.vx[idx] = vx;
    firePool.vy[idx] = vy;
    firePool.vz[idx] = vz;
    firePool.drag[idx] = drag;
    firePool.rise[idx] = rise;
    firePool.s0[idx] = s0;
    firePool.s1[idx] = s1;
    firePool.stretchY[idx] = stretchY;
    firePool.rot[idx] = Math.random() * Math.PI * 2;
    firePool.vrot[idx] = (Math.random() - 0.5) * 4.5;
    firePool.age[idx] = 0;
    firePool.life[idx] = life;
  }

  function addSmokeParticle(x, y, z, vx, vy, vz, s0, s1, life, hex, drag = 1.9, rise = 2.1) {
    const idx = allocateSlot(smokePool);
    if (idx < 0) return;
    _cTmp.setHex(hex);
    smokePool.x[idx] = x;
    smokePool.y[idx] = y;
    smokePool.z[idx] = z;
    smokePool.vx[idx] = vx;
    smokePool.vy[idx] = vy;
    smokePool.vz[idx] = vz;
    smokePool.drag[idx] = drag;
    smokePool.rise[idx] = rise;
    smokePool.s0[idx] = s0;
    smokePool.s1[idx] = s1;
    smokePool.rot[idx] = Math.random() * Math.PI * 2;
    smokePool.vrot[idx] = (Math.random() - 0.5) * 2.2;
    smokePool.r[idx] = _cTmp.r;
    smokePool.g[idx] = _cTmp.g;
    smokePool.b[idx] = _cTmp.b;
    smokePool.age[idx] = 0;
    smokePool.life[idx] = life;
  }

  function addSparkParticle(x, y, z, vx, vy, vz, floorY, life, hex0, hex1) {
    const idx = allocateSlot(sparkPool);
    if (idx < 0) return;
    _cTmp.setHex(hex0);
    sparkPool.r0[idx] = _cTmp.r;
    sparkPool.g0[idx] = _cTmp.g;
    sparkPool.b0[idx] = _cTmp.b;
    _cTmp.setHex(hex1);
    sparkPool.r1[idx] = _cTmp.r;
    sparkPool.g1[idx] = _cTmp.g;
    sparkPool.b1[idx] = _cTmp.b;
    sparkPool.x[idx] = x;
    sparkPool.y[idx] = y;
    sparkPool.z[idx] = z;
    sparkPool.vx[idx] = vx;
    sparkPool.vy[idx] = vy;
    sparkPool.vz[idx] = vz;
    sparkPool.floorY[idx] = floorY;
    sparkPool.age[idx] = 0;
    sparkPool.life[idx] = life;
  }

  function addShockwaveRing(x, y, z, s0, s1, life, colorHex, tiltX = 0, tiltZ = 0) {
    const idx = allocateSlot(shockPool);
    if (idx < 0) return;
    _cTmp.setHex(colorHex);
    shockPool.x[idx] = x;
    shockPool.y[idx] = y;
    shockPool.z[idx] = z;
    shockPool.tiltX[idx] = tiltX;
    shockPool.tiltZ[idx] = tiltZ;
    shockPool.s0[idx] = s0;
    shockPool.s1[idx] = s1;
    shockPool.r[idx] = _cTmp.r;
    shockPool.g[idx] = _cTmp.g;
    shockPool.b[idx] = _cTmp.b;
    shockPool.age[idx] = 0;
    shockPool.life[idx] = life;
  }

  function spawnTracer(from, to, colorHex = 0xffc84a) {
    if (!enabled || !from || !to) return;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.05) return;

    const idx = allocateSlot(tracerPool);
    if (idx < 0) return;

    const inv = 1 / dist;
    const nx = dx * inv;
    const ny = dy * inv;
    const nz = dz * inv;
    const streakLen = Math.min(dist, Math.max(2.6, Math.min(11.5, dist * 0.25)));
    const travel = Math.max(0.2, dist - streakLen * 0.45);
    const life = Math.max(0.055, Math.min(0.18, dist / 260));
    const speed = travel / life;

    _cTmp.setHex(colorHex);
    tracerPool.x[idx] = from.x + nx * (streakLen * 0.45);
    tracerPool.y[idx] = from.y + ny * (streakLen * 0.45);
    tracerPool.z[idx] = from.z + nz * (streakLen * 0.45);
    tracerPool.dx[idx] = nx;
    tracerPool.dy[idx] = ny;
    tracerPool.dz[idx] = nz;
    tracerPool.speed[idx] = speed;
    tracerPool.len[idx] = streakLen;
    tracerPool.width[idx] = 0.85 + Math.random() * 0.3;
    tracerPool.age[idx] = 0;
    tracerPool.life[idx] = life;
    tracerPool.r[idx] = _cTmp.r;
    tracerPool.g[idx] = _cTmp.g;
    tracerPool.b[idx] = _cTmp.b;
  }

  function spawnMuzzleFlash(pos, dir) {
    if (!enabled || !pos) return;
    const idx = allocateSlot(muzzlePool);
    if (idx < 0) return;

    let nx = 0;
    let ny = 0;
    let nz = -1;
    if (dir) {
      const len = Math.hypot(dir.x || 0, dir.y || 0, dir.z || 0);
      if (len > 1e-5) {
        nx = dir.x / len;
        ny = dir.y / len;
        nz = dir.z / len;
      }
    }

    muzzlePool.x[idx] = pos.x + nx * 0.14;
    muzzlePool.y[idx] = pos.y + ny * 0.14;
    muzzlePool.z[idx] = pos.z + nz * 0.14;
    muzzlePool.dx[idx] = nx;
    muzzlePool.dy[idx] = ny;
    muzzlePool.dz[idx] = nz;
    muzzlePool.roll[idx] = Math.random() * Math.PI * 2;
    muzzlePool.size[idx] = 0.72 + Math.random() * 0.42;
    muzzlePool.age[idx] = 0;
    muzzlePool.life[idx] = 0.048 + Math.random() * 0.025;

    addFireParticle(
      pos.x + nx * 0.24,
      pos.y + ny * 0.24,
      pos.z + nz * 0.24,
      nx * 6,
      ny * 6,
      nz * 6,
      0.55,
      0.95,
      0.045,
      0xfff8d6,
      0xff7b1c,
      6.0,
      0.0,
      1.0
    );
  }

  function spawnShellCasing(pos, rightDir, carVel) {
    if (!enabled || !pos) return;
    if (currentTier === 'eco' && Math.random() > 0.42) return;
    if (currentTier === 'medium' && Math.random() > 0.72) return;

    const idx = allocateSlot(shellPool);
    if (idx < 0) return;

    let rx = 1;
    let ry = 0;
    let rz = 0;
    if (rightDir) {
      const len = Math.hypot(rightDir.x || 0, rightDir.y || 0, rightDir.z || 0);
      if (len > 1e-5) {
        rx = rightDir.x / len;
        ry = rightDir.y / len;
        rz = rightDir.z / len;
      }
    }

    const cvx = carVel ? carVel.x || 0 : 0;
    const cvy = carVel ? carVel.y || 0 : 0;
    const cvz = carVel ? carVel.z || 0 : 0;
    const ejectSpd = 3.2 + Math.random() * 2.4;

    shellPool.x[idx] = pos.x;
    shellPool.y[idx] = pos.y;
    shellPool.z[idx] = pos.z;
    shellPool.vx[idx] = cvx * 0.72 + rx * ejectSpd + (Math.random() - 0.5) * 1.1;
    shellPool.vy[idx] = cvy * 0.4 + 2.6 + Math.random() * 1.8;
    shellPool.vz[idx] = cvz * 0.72 + rz * ejectSpd + (Math.random() - 0.5) * 1.1;
    shellPool.rx[idx] = Math.random() * Math.PI * 2;
    shellPool.ry[idx] = Math.random() * Math.PI * 2;
    shellPool.rz[idx] = Math.random() * Math.PI * 2;
    shellPool.avx[idx] = (Math.random() - 0.5) * 28;
    shellPool.avy[idx] = (Math.random() - 0.5) * 28;
    shellPool.avz[idx] = (Math.random() - 0.5) * 28;
    shellPool.floorY[idx] = pos.y > 2.2 ? pos.y - 1.45 : 0.04;
    shellPool.age[idx] = 0;
    shellPool.life[idx] = 0.85 + Math.random() * 0.42;
  }

  function spawnRocketTrail(pos) {
    if (!enabled || !pos) return;
    if (currentTier === 'eco' && Math.random() > 0.55) return;

    addFireParticle(
      pos.x + (Math.random() - 0.5) * 0.14,
      pos.y + (Math.random() - 0.5) * 0.14,
      pos.z + (Math.random() - 0.5) * 0.14,
      (Math.random() - 0.5) * 1.2,
      0.4 + Math.random() * 0.7,
      (Math.random() - 0.5) * 1.2,
      0.45,
      1.05,
      0.13 + Math.random() * 0.08,
      0xfff09e,
      0xff4d0a,
      3.5,
      0.5,
      1.0
    );

    const smokeHex = Math.random() > 0.35 ? 0x6b625c : 0x47403c;
    addSmokeParticle(
      pos.x + (Math.random() - 0.5) * 0.2,
      pos.y + (Math.random() - 0.5) * 0.2,
      pos.z + (Math.random() - 0.5) * 0.2,
      (Math.random() - 0.5) * 1.8,
      0.8 + Math.random() * 1.2,
      (Math.random() - 0.5) * 1.8,
      0.45,
      1.85 + Math.random() * 0.7,
      0.55 + Math.random() * 0.35,
      smokeHex,
      2.2,
      1.4
    );
  }

  function spawnShockwave(pos, colorHex = 0xff8822) {
    if (!enabled || !pos) return;
    addShockwaveRing(
      pos.x,
      Math.max(0.14, pos.y),
      pos.z,
      0.65,
      9.4,
      0.42,
      colorHex,
      0,
      0
    );
  }

  function spawnExplosion(pos, scale = 1) {
    if (!enabled || !pos) return;
    const s = Math.max(0.35, Math.min(3.5, Number(scale) || 1));
    const ss = tierProfile.spawnScale;

    addFireParticle(
      pos.x,
      pos.y + 0.35 * s,
      pos.z,
      0,
      1.2 * s,
      0,
      0.9 * s,
      4.4 * s,
      0.28 + 0.08 * s,
      0xffffff,
      0xffaa2b,
      4.2,
      1.0,
      1.0
    );

    const fireCount = Math.max(3, Math.round(10 * ss * Math.sqrt(s)));
    for (let i = 0; i < fireCount; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.2) * Math.PI * 0.6;
      const spd = (3.4 + Math.random() * 7.8) * s;
      const cp = Math.cos(phi);
      addFireParticle(
        pos.x + (Math.random() - 0.5) * 0.7 * s,
        pos.y + (0.2 + Math.random() * 0.6) * s,
        pos.z + (Math.random() - 0.5) * 0.7 * s,
        Math.cos(theta) * cp * spd,
        Math.abs(Math.sin(phi)) * spd + 2.4 * s,
        Math.sin(theta) * cp * spd,
        (0.85 + Math.random() * 0.55) * s,
        (2.8 + Math.random() * 1.9) * s,
        0.42 + Math.random() * 0.38,
        i % 2 === 0 ? 0xffc145 : 0xff6b1a,
        0xb81808,
        2.6,
        2.2 * s,
        1.0 + Math.random() * 0.25
      );
    }

    const smokeCount = Math.max(4, Math.round(11 * ss * Math.sqrt(s)));
    for (let i = 0; i < smokeCount; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const spd = (1.6 + Math.random() * 5.2) * s;
      const shade = Math.random() > 0.45 ? 0x1b1918 : 0x2c2623;
      addSmokeParticle(
        pos.x + (Math.random() - 0.5) * 1.1 * s,
        pos.y + (0.4 + Math.random() * 0.9) * s,
        pos.z + (Math.random() - 0.5) * 1.1 * s,
        Math.cos(theta) * spd,
        (3.2 + Math.random() * 4.4) * s,
        Math.sin(theta) * spd,
        (1.0 + Math.random() * 0.7) * s,
        (3.4 + Math.random() * 2.2) * s,
        1.05 + Math.random() * 0.85,
        shade,
        1.7,
        2.8
      );
    }

    const sparkCount = Math.max(6, Math.round(18 * ss * Math.sqrt(s)));
    const floorY = pos.y > 1.5 ? pos.y - 0.7 : 0.04;
    for (let i = 0; i < sparkCount; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const spd = (9 + Math.random() * 17) * Math.sqrt(s);
      addSparkParticle(
        pos.x + (Math.random() - 0.5) * 0.4 * s,
        pos.y + (0.2 + Math.random() * 0.5) * s,
        pos.z + (Math.random() - 0.5) * 0.4 * s,
        Math.cos(theta) * spd,
        (5.5 + Math.random() * 11) * Math.sqrt(s),
        Math.sin(theta) * spd,
        floorY,
        0.38 + Math.random() * 0.45,
        0xfff6c2,
        0xff5508
      );
    }

    addShockwaveRing(
      pos.x,
      Math.max(0.16, pos.y + 0.12),
      pos.z,
      0.85 * s,
      10.8 * s,
      0.44,
      0xff8822,
      0,
      0
    );
    if (currentTier !== 'eco') {
      addShockwaveRing(
        pos.x,
        pos.y + 0.65 * s,
        pos.z,
        0.65 * s,
        7.4 * s,
        0.34,
        0xffdf88,
        (Math.random() - 0.5) * 0.9,
        (Math.random() - 0.5) * 0.9
      );
    }
  }

  function spawnSparks(pos, normalDir, count = 14) {
    if (!enabled || !pos) return;
    const total = Math.max(2, Math.round((Number(count) || 14) * tierProfile.spawnScale));

    let nx = 0;
    let ny = 1;
    let nz = 0;
    if (normalDir) {
      const len = Math.hypot(normalDir.x || 0, normalDir.y || 0, normalDir.z || 0);
      if (len > 1e-5) {
        nx = normalDir.x / len;
        ny = normalDir.y / len;
        nz = normalDir.z / len;
      }
    }

    const floorY = pos.y > 1.5 ? pos.y - 0.72 : Math.max(0.03, Math.min(0.06, pos.y * 0.12));

    for (let i = 0; i < total; i += 1) {
      const spread = 0.78;
      let vx = nx + (Math.random() - 0.5) * 2 * spread;
      let vy = Math.max(0.15, ny + 0.32 + Math.random() * 0.85);
      let vz = nz + (Math.random() - 0.5) * 2 * spread;
      const vLen = Math.hypot(vx, vy, vz) || 1;
      const spd = 7.5 + Math.random() * 15.5;
      vx = (vx / vLen) * spd;
      vy = (vy / vLen) * spd;
      vz = (vz / vLen) * spd;

      addSparkParticle(
        pos.x + (Math.random() - 0.5) * 0.18,
        pos.y + (Math.random() - 0.5) * 0.18,
        pos.z + (Math.random() - 0.5) * 0.18,
        vx,
        vy,
        vz,
        floorY,
        0.26 + Math.random() * 0.34,
        0xfff9db,
        0xff8c1a
      );
    }
  }

  function spawnDirtPlume(pos, carVel, intensity = 1) {
    if (!enabled || !tireDustEnabled || !pos) return;
    const k = Math.max(0.1, Math.min(2.5, Number(intensity) || 1));
    const prob = Math.min(1, k * tierProfile.spawnScale * 0.82);
    if (Math.random() > prob) return;

    const puffs = k > 1.45 && currentTier !== 'eco' ? 2 : 1;
    const cvx = carVel ? carVel.x || 0 : 0;
    const cvy = carVel ? carVel.y || 0 : 0;
    const cvz = carVel ? carVel.z || 0 : 0;

    for (let i = 0; i < puffs; i += 1) {
      const idx = allocateSlot(dustPool);
      if (idx < 0) return;

      const palette = Math.random();
      const hex = palette < 0.34 ? 0xc68a4d : palette < 0.68 ? 0xb5753d : 0xd49c62;
      _cTmp.setHex(hex);

      dustPool.x[idx] = pos.x + (Math.random() - 0.5) * 0.42;
      dustPool.y[idx] = pos.y + 0.12 + Math.random() * 0.22;
      dustPool.z[idx] = pos.z + (Math.random() - 0.5) * 0.42;
      dustPool.vx[idx] = -cvx * 0.18 + (Math.random() - 0.5) * (2.2 * k);
      dustPool.vy[idx] = Math.max(0, cvy * 0.1) + (1.1 + Math.random() * 1.8) * Math.sqrt(k);
      dustPool.vz[idx] = -cvz * 0.18 + (Math.random() - 0.5) * (2.2 * k);
      dustPool.drag[idx] = 2.4;
      dustPool.s0[idx] = (0.48 + Math.random() * 0.28) * Math.sqrt(k);
      dustPool.s1[idx] = (1.75 + Math.random() * 1.15) * Math.sqrt(k);
      dustPool.rot[idx] = Math.random() * Math.PI * 2;
      dustPool.vrot[idx] = (Math.random() - 0.5) * 2.5;
      dustPool.r[idx] = _cTmp.r;
      dustPool.g[idx] = _cTmp.g;
      dustPool.b[idx] = _cTmp.b;
      dustPool.age[idx] = 0;
      dustPool.life[idx] = 0.52 + Math.random() * 0.44;
    }
  }

  function pushTirePlume(
    x, y, z,
    vx, vy, vz,
    s0, s1,
    life,
    hex0, hex1,
    alpha,
    drag,
    rise,
    stretchY = 1.0
  ) {
    const idx = allocateSlot(tirePlumePool);
    if (idx < 0) return;

    _cTmp.setHex(hex0);
    tirePlumePool.r0[idx] = _cTmp.r;
    tirePlumePool.g0[idx] = _cTmp.g;
    tirePlumePool.b0[idx] = _cTmp.b;
    _cTmp.setHex(hex1);
    tirePlumePool.r1[idx] = _cTmp.r;
    tirePlumePool.g1[idx] = _cTmp.g;
    tirePlumePool.b1[idx] = _cTmp.b;

    tirePlumePool.x[idx] = x;
    tirePlumePool.y[idx] = y;
    tirePlumePool.z[idx] = z;
    tirePlumePool.vx[idx] = vx;
    tirePlumePool.vy[idx] = vy;
    tirePlumePool.vz[idx] = vz;
    tirePlumePool.drag[idx] = drag;
    tirePlumePool.rise[idx] = rise;
    tirePlumePool.s0[idx] = s0;
    tirePlumePool.s1[idx] = s1;
    tirePlumePool.stretchY[idx] = stretchY;
    tirePlumePool.rot[idx] = Math.random() * Math.PI * 2;
    tirePlumePool.vrot[idx] = (Math.random() - 0.5) * 3.4;
    tirePlumePool.alpha[idx] = alpha;
    tirePlumePool.age[idx] = 0;
    tirePlumePool.life[idx] = life;

    _vPos.set(x, y, z);
    _euler.set(tirePlumePool.rot[idx] * 0.35, tirePlumePool.rot[idx], tirePlumePool.rot[idx] * 0.45);
    _qRot.setFromEuler(_euler);
    _vScale.set(s0, s0 * stretchY, s0);
    _m4.compose(_vPos, _qRot, _vScale);
    tirePlumePool.mesh.setMatrixAt(idx, _m4);

    const o = idx * 4;
    tirePlumePool.tints[o] = tirePlumePool.r0[idx];
    tirePlumePool.tints[o + 1] = tirePlumePool.g0[idx];
    tirePlumePool.tints[o + 2] = tirePlumePool.b0[idx];
    tirePlumePool.tints[o + 3] = alpha * 0.65;
    tirePlumePool.mesh.count = tirePlumePool.active;
    tirePlumePool.mesh.visible = enabled && tireDustEnabled && tirePlumePool.active > 0;
    tirePlumePool.mesh.instanceMatrix.needsUpdate = true;
    tirePlumePool.tintAttr.needsUpdate = true;
  }

  function emitTirePlume(
    x,
    y,
    z,
    vx = 0,
    vy = 0,
    vz = 0,
    surfaceType = 'dirt',
    intensity = 1.0
  ) {
    if (!enabled || !tireDustEnabled) return;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;

    const k = Math.max(0.12, Math.min(2.6, Number(intensity) || 1.0));
    const sqrtK = Math.sqrt(k);
    const kind =
      surfaceType === 'wet' || surfaceType === 'foundry' || surfaceType === 'steel'
        ? surfaceType
        : 'dirt';

    if (kind === 'steel' && k < 0.36 && Math.random() > k * 1.4 * tierProfile.spawnScale) {
      return;
    }
    if (currentTier === 'eco' && k < 0.9 && Math.random() > tierProfile.spawnScale * 1.45) {
      return;
    }

    const puffs = k > 1.35 && currentTier !== 'eco' ? 2 : 1;

    if (kind === 'wet') {
      for (let i = 0; i < puffs; i += 1) {
        const pick = Math.random();
        const hex0 = pick < 0.45 ? 0xe8fcff : pick < 0.8 ? 0xb4f2f8 : 0x86e6f2;
        const hex1 = pick < 0.5 ? 0xcdf6fa : 0x88dce8;
        pushTirePlume(
          x + (Math.random() - 0.5) * 0.34,
          y + 0.08 + Math.random() * 0.16,
          z + (Math.random() - 0.5) * 0.34,
          vx + (Math.random() - 0.5) * (2.6 * sqrtK),
          vy + (2.0 + Math.random() * 2.4) * sqrtK,
          vz + (Math.random() - 0.5) * (2.6 * sqrtK),
          (0.28 + Math.random() * 0.18) * sqrtK,
          (1.25 + Math.random() * 0.85) * sqrtK,
          0.34 + Math.random() * 0.28,
          hex0,
          hex1,
          Math.min(0.84, 0.48 + k * 0.22),
          1.9,
          -5.2,
          1.32 + Math.random() * 0.38
        );
      }
      if (k > 0.75 && currentTier !== 'eco') {
        pushTirePlume(
          x + (Math.random() - 0.5) * 0.42,
          y + 0.22 + Math.random() * 0.18,
          z + (Math.random() - 0.5) * 0.42,
          vx * 0.65 + (Math.random() - 0.5) * 1.8,
          vy * 0.5 + 1.1 + Math.random() * 1.1,
          vz * 0.65 + (Math.random() - 0.5) * 1.8,
          0.42 * sqrtK,
          1.85 * sqrtK,
          0.52 + Math.random() * 0.32,
          0xd8f8fc,
          0xa6e5ee,
          Math.min(0.54, 0.26 + k * 0.14),
          2.6,
          0.95,
          1.0
        );
      }
      return;
    }

    if (kind === 'foundry') {
      for (let i = 0; i < puffs; i += 1) {
        const hot = k > 1.05 && Math.random() < 0.38;
        const hex0 = hot ? 0x6b3a24 : Math.random() < 0.5 ? 0x3b2f2b : 0x2a2220;
        const hex1 = 0x1d1817;
        pushTirePlume(
          x + (Math.random() - 0.5) * 0.36,
          y + 0.1 + Math.random() * 0.18,
          z + (Math.random() - 0.5) * 0.36,
          vx + (Math.random() - 0.5) * (2.0 * sqrtK),
          vy + (1.2 + Math.random() * 1.7) * sqrtK,
          vz + (Math.random() - 0.5) * (2.0 * sqrtK),
          (0.32 + Math.random() * 0.2) * sqrtK,
          (1.42 + Math.random() * 0.92) * sqrtK,
          0.46 + Math.random() * 0.38,
          hex0,
          hex1,
          Math.min(0.72, 0.4 + k * 0.18),
          2.2,
          2.4,
          1.04
        );
      }
      if (k >= 0.68) {
        const sparkCount = k > 1.35 ? 3 : k > 0.95 ? 2 : 1;
        const floorY = y + 0.03;
        for (let s = 0; s < sparkCount; s += 1) {
          if (currentTier === 'eco' && s > 0) break;
          addSparkParticle(
            x + (Math.random() - 0.5) * 0.24,
            y + 0.08 + Math.random() * 0.1,
            z + (Math.random() - 0.5) * 0.24,
            vx * 1.35 + (Math.random() - 0.5) * 4.5,
            1.8 + Math.random() * 3.8 * sqrtK,
            vz * 1.35 + (Math.random() - 0.5) * 4.5,
            floorY,
            0.22 + Math.random() * 0.24,
            0xffe7a0,
            0xff5a0c
          );
        }
      }
      return;
    }

    if (kind === 'steel') {
      for (let i = 0; i < puffs; i += 1) {
        const pick = Math.random();
        const hex0 = pick < 0.5 ? 0xbab4ac : 0x9e978f;
        const hex1 = 0x7c7670;
        pushTirePlume(
          x + (Math.random() - 0.5) * 0.3,
          y + 0.08 + Math.random() * 0.14,
          z + (Math.random() - 0.5) * 0.3,
          vx * 0.8 + (Math.random() - 0.5) * (1.7 * sqrtK),
          vy + (0.85 + Math.random() * 1.3) * sqrtK,
          vz * 0.8 + (Math.random() - 0.5) * (1.7 * sqrtK),
          (0.28 + Math.random() * 0.16) * sqrtK,
          (1.25 + Math.random() * 0.72) * sqrtK,
          0.42 + Math.random() * 0.34,
          hex0,
          hex1,
          Math.min(0.56, 0.22 + k * 0.18),
          2.5,
          1.25,
          0.96
        );
      }
      return;
    }

    for (let i = 0; i < puffs; i += 1) {
      const pick = Math.random();
      const hex0 =
        pick < 0.34 ? 0xd99a5d : pick < 0.68 ? 0xc47d42 : 0xe3b176;
      const hex1 = pick < 0.5 ? 0xe5be8b : 0xcf945e;
      pushTirePlume(
        x + (Math.random() - 0.5) * 0.42,
        y + 0.1 + Math.random() * 0.2,
        z + (Math.random() - 0.5) * 0.42,
        vx + (Math.random() - 0.5) * (2.4 * sqrtK),
        vy + (1.15 + Math.random() * 1.85) * sqrtK,
        vz + (Math.random() - 0.5) * (2.4 * sqrtK),
        (0.38 + Math.random() * 0.26) * sqrtK,
        (1.65 + Math.random() * 1.15) * sqrtK,
        0.58 + Math.random() * 0.46,
        hex0,
        hex1,
        Math.min(0.74, 0.38 + k * 0.18),
        2.25,
        1.75 + Math.random() * 0.75,
        0.92
      );
    }
  }

  function emitSkidMark(
    x,
    y,
    z,
    yaw = 0,
    width = 0.52,
    opacity = 0.62,
    surfaceType = 'dirt',
    length = 0,
    pitch = 0,
    roll = 0
  ) {
    if (!enabled || !tireDustEnabled || skidPool.cap <= 0) return;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;

    const idx = skidPool.ringHead;
    skidPool.ringHead = (skidPool.ringHead + 1) % skidPool.cap;
    if (!skidPool.alive[idx]) {
      skidPool.alive[idx] = 1;
      skidPool.active += 1;
    }
    if (idx + 1 > skidPool.highWater) {
      skidPool.highWater = idx + 1;
    }

    const w = Math.max(0.22, Math.min(1.4, Number(width) || 0.52));
    const len = length > 0.15 ? Math.min(3.2, length) : Math.max(0.85, w * 2.1);
    const baseA = Math.max(0.08, Math.min(0.92, Number(opacity) || 0.62));

    let hex = 0x462814;
    let life = 16.0;
    if (surfaceType === 'wet') {
      hex = 0x1d3a42;
      life = 11.0;
    } else if (surfaceType === 'steel') {
      hex = 0x191b20;
      life = 18.0;
    } else if (surfaceType === 'foundry') {
      hex = 0x15100e;
      life = 15.0;
    }
    _cTmp.setHex(hex);

    skidPool.r[idx] = _cTmp.r;
    skidPool.g[idx] = _cTmp.g;
    skidPool.b[idx] = _cTmp.b;
    skidPool.baseAlpha[idx] = baseA;
    skidPool.age[idx] = 0;
    skidPool.life[idx] = life;

    _vPos.set(x, y + 0.045, z);
    _euler.set(
      Number.isFinite(pitch) ? pitch : 0,
      Number.isFinite(yaw) ? yaw : 0,
      Number.isFinite(roll) ? roll : 0,
      'YXZ'
    );
    _qRot.setFromEuler(_euler);
    _vScale.set(w, 1.0, len);
    _m4.compose(_vPos, _qRot, _vScale);
    skidPool.mesh.setMatrixAt(idx, _m4);

    const o = idx * 4;
    skidPool.tints[o] = _cTmp.r;
    skidPool.tints[o + 1] = _cTmp.g;
    skidPool.tints[o + 2] = _cTmp.b;
    skidPool.tints[o + 3] = baseA;

    skidPool.dirtyMatrix = true;
    skidPool.dirtyTint = true;
    skidPool.mesh.count = skidPool.highWater;
    skidPool.mesh.visible = enabled && tireDustEnabled && skidPool.active > 0;
    skidPool.mesh.instanceMatrix.needsUpdate = true;
    skidPool.tintAttr.needsUpdate = true;
  }

  function spawnEngineSmokeFire(pos, hullPct, dt) {
    if (!enabled || !pos) return;
    const rawHull = Number(hullPct);
    if (!Number.isFinite(rawHull)) return;
    const normHull = rawHull > 1.001 ? rawHull * 0.01 : rawHull;
    if (normHull >= 0.55) return;

    const cdt = Math.min(0.1, Math.max(0.001, Number(dt) || 0.016));
    const ss = tierProfile.spawnScale;
    const damageRatio = THREE.MathUtils.clamp((0.55 - normHull) / 0.55, 0, 1);

    const smokeSpawns = countRateSpawns((9 + damageRatio * 20) * ss, cdt);
    for (let i = 0; i < smokeSpawns; i += 1) {
      const darkHex = normHull < 0.3 ? (Math.random() > 0.4 ? 0x161413 : 0x292320) : 0x453f3c;
      addSmokeParticle(
        pos.x + (Math.random() - 0.5) * 0.55,
        pos.y + 0.1 + Math.random() * 0.25,
        pos.z + (Math.random() - 0.5) * 0.55,
        (Math.random() - 0.5) * 1.8,
        2.4 + Math.random() * 2.6,
        (Math.random() - 0.5) * 1.8,
        0.5 + damageRatio * 0.25,
        1.8 + damageRatio * 1.35,
        0.65 + Math.random() * 0.55,
        darkHex,
        1.8,
        2.4
      );
    }

    if (normHull < 0.3) {
      const fireIntensity = THREE.MathUtils.clamp((0.3 - normHull) / 0.3, 0.28, 1.0);
      const fireSpawns = countRateSpawns((15 + fireIntensity * 26) * ss, cdt);
      for (let i = 0; i < fireSpawns; i += 1) {
        addFireParticle(
          pos.x + (Math.random() - 0.5) * 0.52,
          pos.y + Math.random() * 0.24,
          pos.z + (Math.random() - 0.5) * 0.52,
          (Math.random() - 0.5) * 1.5,
          2.6 + Math.random() * 3.1,
          (Math.random() - 0.5) * 1.5,
          0.42 + fireIntensity * 0.3,
          1.05 + fireIntensity * 0.72,
          0.2 + Math.random() * 0.2,
          i % 2 === 0 ? 0xffe46b : 0xff8c1a,
          0xd9260a,
          2.4,
          3.4,
          1.65 + Math.random() * 0.75
        );
      }

      if (Math.random() < fireIntensity * ss * 12 * cdt) {
        const floorY = pos.y > 1.5 ? pos.y - 0.9 : 0.04;
        addSparkParticle(
          pos.x + (Math.random() - 0.5) * 0.4,
          pos.y + 0.2,
          pos.z + (Math.random() - 0.5) * 0.4,
          (Math.random() - 0.5) * 4.5,
          4.2 + Math.random() * 4.5,
          (Math.random() - 0.5) * 4.5,
          floorY,
          0.32 + Math.random() * 0.25,
          0xffea85,
          0xff4800
        );
      }
    }
  }

  function spawnNitroJet(pos, backDir, dt) {
    if (!enabled || !pos) return;
    const cdt = Math.min(0.1, Math.max(0.001, Number(dt) || 0.016));
    const ss = tierProfile.spawnScale;

    let bx = 0;
    let by = 0;
    let bz = 1;
    if (backDir) {
      const len = Math.hypot(backDir.x || 0, backDir.y || 0, backDir.z || 0);
      if (len > 1e-5) {
        bx = backDir.x / len;
        by = backDir.y / len;
        bz = backDir.z / len;
      }
    }

    const spawns = countRateSpawns(44 * ss, cdt);
    for (let i = 0; i < spawns; i += 1) {
      const coreIdx = allocateSlot(nitroPool);
      if (coreIdx >= 0) {
        _cTmp.setHex(0xe8ffff);
        nitroPool.r0[coreIdx] = _cTmp.r;
        nitroPool.g0[coreIdx] = _cTmp.g;
        nitroPool.b0[coreIdx] = _cTmp.b;
        _cTmp.setHex(0x22d3ee);
        nitroPool.r1[coreIdx] = _cTmp.r;
        nitroPool.g1[coreIdx] = _cTmp.g;
        nitroPool.b1[coreIdx] = _cTmp.b;
        nitroPool.x[coreIdx] = pos.x + (Math.random() - 0.5) * 0.06;
        nitroPool.y[coreIdx] = pos.y + (Math.random() - 0.5) * 0.06;
        nitroPool.z[coreIdx] = pos.z + (Math.random() - 0.5) * 0.06;
        nitroPool.dx[coreIdx] = bx + (Math.random() - 0.5) * 0.08;
        nitroPool.dy[coreIdx] = by + (Math.random() - 0.5) * 0.08;
        nitroPool.dz[coreIdx] = bz + (Math.random() - 0.5) * 0.08;
        nitroPool.speed[coreIdx] = 10 + Math.random() * 6;
        nitroPool.width[coreIdx] = 0.72 + Math.random() * 0.28;
        nitroPool.len[coreIdx] = 1.15 + Math.random() * 0.85;
        nitroPool.roll[coreIdx] = Math.random() * Math.PI * 2;
        nitroPool.age[coreIdx] = 0;
        nitroPool.life[coreIdx] = 0.065 + Math.random() * 0.045;
      }

      if (currentTier !== 'eco' || i % 2 === 0) {
        const trailIdx = allocateSlot(nitroPool);
        if (trailIdx >= 0) {
          _cTmp.setHex(0xffc95c);
          nitroPool.r0[trailIdx] = _cTmp.r;
          nitroPool.g0[trailIdx] = _cTmp.g;
          nitroPool.b0[trailIdx] = _cTmp.b;
          _cTmp.setHex(0xff4d0a);
          nitroPool.r1[trailIdx] = _cTmp.r;
          nitroPool.g1[trailIdx] = _cTmp.g;
          nitroPool.b1[trailIdx] = _cTmp.b;
          nitroPool.x[trailIdx] = pos.x + bx * 0.32 + (Math.random() - 0.5) * 0.1;
          nitroPool.y[trailIdx] = pos.y + by * 0.32 + (Math.random() - 0.5) * 0.1;
          nitroPool.z[trailIdx] = pos.z + bz * 0.32 + (Math.random() - 0.5) * 0.1;
          nitroPool.dx[trailIdx] = bx + (Math.random() - 0.5) * 0.14;
          nitroPool.dy[trailIdx] = by + (Math.random() - 0.5) * 0.12;
          nitroPool.dz[trailIdx] = bz + (Math.random() - 0.5) * 0.14;
          nitroPool.speed[trailIdx] = 13 + Math.random() * 8;
          nitroPool.width[trailIdx] = 0.95 + Math.random() * 0.38;
          nitroPool.len[trailIdx] = 1.55 + Math.random() * 1.05;
          nitroPool.roll[trailIdx] = Math.random() * Math.PI * 2;
          nitroPool.age[trailIdx] = 0;
          nitroPool.life[trailIdx] = 0.1 + Math.random() * 0.065;
        }
      }
    }
  }

  function spawnRepairPulse(pos) {
    if (!enabled || !pos) return;
    const ss = tierProfile.spawnScale;

    addShockwaveRing(
      pos.x,
      Math.max(0.18, pos.y + 0.15),
      pos.z,
      0.8,
      7.2,
      0.48,
      0x22f5b8,
      0,
      0
    );
    if (currentTier !== 'eco') {
      addShockwaveRing(
        pos.x,
        pos.y + 0.9,
        pos.z,
        0.5,
        5.2,
        0.38,
        0x7efce0,
        0.35,
        -0.25
      );
    }

    const sparkCount = Math.max(8, Math.round(24 * ss));
    const floorY = pos.y > 1.5 ? pos.y - 0.72 : 0.04;
    for (let i = 0; i < sparkCount; i += 1) {
      const ang = (i / sparkCount) * Math.PI * 2 + Math.random() * 0.4;
      const rad = 0.55 + Math.random() * 1.1;
      const spd = 4.5 + Math.random() * 8.5;
      addSparkParticle(
        pos.x + Math.cos(ang) * rad,
        pos.y + 0.35 + Math.random() * 0.85,
        pos.z + Math.sin(ang) * rad,
        Math.cos(ang) * spd,
        3.5 + Math.random() * 6.5,
        Math.sin(ang) * spd,
        floorY,
        0.36 + Math.random() * 0.32,
        0xd4fff7,
        0x10d9a3
      );
    }

    const glowCount = Math.max(4, Math.round(10 * ss));
    for (let i = 0; i < glowCount; i += 1) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.4 + Math.random() * 1.4;
      addFireParticle(
        pos.x + Math.cos(ang) * rad,
        pos.y + 0.25 + Math.random() * 0.6,
        pos.z + Math.sin(ang) * rad,
        Math.cos(ang) * 1.2,
        2.2 + Math.random() * 2.5,
        Math.sin(ang) * 1.2,
        0.45,
        1.45,
        0.38 + Math.random() * 0.26,
        0xc8fff2,
        0x00bfa5,
        2.2,
        1.6,
        1.25
      );
    }
  }

  function updateTracers(dt) {
    const p = tracerPool;
    let i = 0;
    while (i < p.active) {
      p.age[i] += dt;
      if (p.age[i] >= p.life[i]) {
        const last = p.active - 1;
        if (i !== last) {
          p.x[i] = p.x[last]; p.y[i] = p.y[last]; p.z[i] = p.z[last];
          p.dx[i] = p.dx[last]; p.dy[i] = p.dy[last]; p.dz[i] = p.dz[last];
          p.speed[i] = p.speed[last]; p.len[i] = p.len[last]; p.width[i] = p.width[last];
          p.age[i] = p.age[last]; p.life[i] = p.life[last];
          p.r[i] = p.r[last]; p.g[i] = p.g[last]; p.b[i] = p.b[last];
        }
        p.active = last;
        continue;
      }

      const step = p.speed[i] * dt;
      p.x[i] += p.dx[i] * step;
      p.y[i] += p.dy[i] * step;
      p.z[i] += p.dz[i] * step;

      const t = p.age[i] / p.life[i];
      const fade = 1 - t * t;
      _vPos.set(p.x[i], p.y[i], p.z[i]);
      _vDir.set(p.dx[i], p.dy[i], p.dz[i]);
      _qRot.setFromUnitVectors(_zAxis, _vDir);
      _vScale.set(p.width[i] * (0.7 + 0.3 * fade), p.width[i] * (0.7 + 0.3 * fade), p.len[i]);
      _m4.compose(_vPos, _qRot, _vScale);
      p.mesh.setMatrixAt(i, _m4);

      const boost = 1.25 * fade;
      _cOut.setRGB(p.r[i] * boost, p.g[i] * boost, p.b[i] * boost);
      p.mesh.setColorAt(i, _cOut);
      i += 1;
    }

    p.mesh.count = p.active;
    p.mesh.visible = enabled && p.active > 0;
    if (p.active > 0) {
      p.mesh.instanceMatrix.needsUpdate = true;
      if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true;
    }
  }

  function updateMuzzles(dt) {
    const p = muzzlePool;
    let i = 0;
    while (i < p.active) {
      p.age[i] += dt;
      if (p.age[i] >= p.life[i]) {
        const last = p.active - 1;
        if (i !== last) {
          p.x[i] = p.x[last]; p.y[i] = p.y[last]; p.z[i] = p.z[last];
          p.dx[i] = p.dx[last]; p.dy[i] = p.dy[last]; p.dz[i] = p.dz[last];
          p.roll[i] = p.roll[last]; p.size[i] = p.size[last];
          p.age[i] = p.age[last]; p.life[i] = p.life[last];
        }
        p.active = last;
        continue;
      }

      const t = p.age[i] / p.life[i];
      const env = 1 - t;
      const sc = p.size[i] * (0.55 + Math.sin(t * Math.PI) * 0.72);
      _vPos.set(p.x[i], p.y[i], p.z[i]);
      _vDir.set(p.dx[i], p.dy[i], p.dz[i]);
      _qRot.setFromUnitVectors(_zAxis, _vDir);
      _qSpin.setFromAxisAngle(_zAxis, p.roll[i]);
      _qRot.multiply(_qSpin);
      _vScale.set(sc, sc, sc * 1.45);
      _m4.compose(_vPos, _qRot, _vScale);
      p.mesh.setMatrixAt(i, _m4);

      _cOut.setRGB(1.35 * env, (1.12 - t * 0.45) * env, (0.72 - t * 0.65) * env);
      p.mesh.setColorAt(i, _cOut);
      i += 1;
    }

    p.mesh.count = p.active;
    p.mesh.visible = enabled && p.active > 0;
    if (p.active > 0) {
      p.mesh.instanceMatrix.needsUpdate = true;
      if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true;
    }
  }

  function updateShells(dt) {
    const p = shellPool;
    let i = 0;
    while (i < p.active) {
      p.age[i] += dt;
      if (p.age[i] >= p.life[i]) {
        const last = p.active - 1;
        if (i !== last) {
          p.x[i] = p.x[last]; p.y[i] = p.y[last]; p.z[i] = p.z[last];
          p.vx[i] = p.vx[last]; p.vy[i] = p.vy[last]; p.vz[i] = p.vz[last];
          p.rx[i] = p.rx[last]; p.ry[i] = p.ry[last]; p.rz[i] = p.rz[last];
          p.avx[i] = p.avx[last]; p.avy[i] = p.avy[last]; p.avz[i] = p.avz[last];
          p.floorY[i] = p.floorY[last]; p.age[i] = p.age[last]; p.life[i] = p.life[last];
        }
        p.active = last;
        continue;
      }

      p.vy[i] -= 19.5 * dt;
      p.x[i] += p.vx[i] * dt;
      p.y[i] += p.vy[i] * dt;
      p.z[i] += p.vz[i] * dt;

      if (p.y[i] < p.floorY[i]) {
        p.y[i] = p.floorY[i];
        p.vy[i] = Math.abs(p.vy[i]) * 0.42;
        p.vx[i] *= 0.68;
        p.vz[i] *= 0.68;
        p.avx[i] *= 0.62;
        p.avy[i] *= 0.62;
        p.avz[i] *= 0.62;
      }

      p.rx[i] += p.avx[i] * dt;
      p.ry[i] += p.avy[i] * dt;
      p.rz[i] += p.avz[i] * dt;

      const t = p.age[i] / p.life[i];
      const sc = t > 0.8 ? (1 - t) / 0.2 : 1;
      _vPos.set(p.x[i], p.y[i], p.z[i]);
      _euler.set(p.rx[i], p.ry[i], p.rz[i]);
      _qRot.setFromEuler(_euler);
      _vScale.set(sc, sc, sc);
      _m4.compose(_vPos, _qRot, _vScale);
      p.mesh.setMatrixAt(i, _m4);

      _cOut.setRGB(0.95, 0.76, 0.3);
      p.mesh.setColorAt(i, _cOut);
      i += 1;
    }

    p.mesh.count = p.active;
    p.mesh.visible = enabled && p.active > 0;
    if (p.active > 0) {
      p.mesh.instanceMatrix.needsUpdate = true;
      if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true;
    }
  }

  function updateFire(dt) {
    const p = firePool;
    let i = 0;
    while (i < p.active) {
      p.age[i] += dt;
      if (p.age[i] >= p.life[i]) {
        const last = p.active - 1;
        if (i !== last) {
          p.x[i] = p.x[last]; p.y[i] = p.y[last]; p.z[i] = p.z[last];
          p.vx[i] = p.vx[last]; p.vy[i] = p.vy[last]; p.vz[i] = p.vz[last];
          p.drag[i] = p.drag[last]; p.rise[i] = p.rise[last];
          p.s0[i] = p.s0[last]; p.s1[i] = p.s1[last]; p.stretchY[i] = p.stretchY[last];
          p.rot[i] = p.rot[last]; p.vrot[i] = p.vrot[last];
          p.r0[i] = p.r0[last]; p.g0[i] = p.g0[last]; p.b0[i] = p.b0[last];
          p.r1[i] = p.r1[last]; p.g1[i] = p.g1[last]; p.b1[i] = p.b1[last];
          p.age[i] = p.age[last]; p.life[i] = p.life[last];
        }
        p.active = last;
        continue;
      }

      const damp = Math.exp(-p.drag[i] * dt);
      p.vx[i] *= damp;
      p.vz[i] *= damp;
      p.vy[i] = p.vy[i] * damp + p.rise[i] * dt;
      p.x[i] += p.vx[i] * dt;
      p.y[i] += p.vy[i] * dt;
      p.z[i] += p.vz[i] * dt;
      p.rot[i] += p.vrot[i] * dt;

      const t = p.age[i] / p.life[i];
      const easeOut = 1 - (1 - t) * (1 - t);
      const sc = p.s0[i] + (p.s1[i] - p.s0[i]) * easeOut;
      const fade = Math.pow(1 - t, 1.45);

      _vPos.set(p.x[i], p.y[i], p.z[i]);
      _euler.set(p.rot[i] * 0.4, p.rot[i], p.rot[i] * 0.25);
      _qRot.setFromEuler(_euler);
      _vScale.set(sc, sc * p.stretchY[i], sc);
      _m4.compose(_vPos, _qRot, _vScale);
      p.mesh.setMatrixAt(i, _m4);

      const cr = (p.r0[i] + (p.r1[i] - p.r0[i]) * t) * fade * 1.15;
      const cg = (p.g0[i] + (p.g1[i] - p.g0[i]) * t) * fade * 1.15;
      const cb = (p.b0[i] + (p.b1[i] - p.b0[i]) * t) * fade * 1.15;
      _cOut.setRGB(cr, cg, cb);
      p.mesh.setColorAt(i, _cOut);
      i += 1;
    }

    p.mesh.count = p.active;
    p.mesh.visible = enabled && p.active > 0;
    if (p.active > 0) {
      p.mesh.instanceMatrix.needsUpdate = true;
      if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true;
    }
  }

  function updatePuffPool(p, dt, hasRise) {
    let i = 0;
    while (i < p.active) {
      p.age[i] += dt;
      if (p.age[i] >= p.life[i]) {
        const last = p.active - 1;
        if (i !== last) {
          p.x[i] = p.x[last]; p.y[i] = p.y[last]; p.z[i] = p.z[last];
          p.vx[i] = p.vx[last]; p.vy[i] = p.vy[last]; p.vz[i] = p.vz[last];
          p.drag[i] = p.drag[last];
          if (hasRise) p.rise[i] = p.rise[last];
          p.s0[i] = p.s0[last]; p.s1[i] = p.s1[last];
          p.rot[i] = p.rot[last]; p.vrot[i] = p.vrot[last];
          p.r[i] = p.r[last]; p.g[i] = p.g[last]; p.b[i] = p.b[last];
          p.age[i] = p.age[last]; p.life[i] = p.life[last];
        }
        p.active = last;
        continue;
      }

      const damp = Math.exp(-p.drag[i] * dt);
      p.vx[i] *= damp;
      p.vz[i] *= damp;
      p.vy[i] = p.vy[i] * damp + (hasRise ? p.rise[i] * dt : 0);
      p.x[i] += p.vx[i] * dt;
      p.y[i] += p.vy[i] * dt;
      p.z[i] += p.vz[i] * dt;
      p.rot[i] += p.vrot[i] * dt;

      const t = p.age[i] / p.life[i];
      const grow = Math.min(1, t / 0.16);
      const taper = t > 0.65 ? Math.max(0.001, 1 - (t - 0.65) / 0.35) : 1;
      const baseScale = p.s0[i] + (p.s1[i] - p.s0[i]) * Math.sqrt(t);
      const sc = baseScale * (0.45 + 0.55 * grow) * taper;

      _vPos.set(p.x[i], p.y[i], p.z[i]);
      _euler.set(p.rot[i] * 0.35, p.rot[i], p.rot[i] * 0.5);
      _qRot.setFromEuler(_euler);
      _vScale.set(sc, sc * 0.92, sc);
      _m4.compose(_vPos, _qRot, _vScale);
      p.mesh.setMatrixAt(i, _m4);

      const shade = 1 - t * 0.22;
      _cOut.setRGB(p.r[i] * shade, p.g[i] * shade, p.b[i] * shade);
      p.mesh.setColorAt(i, _cOut);
      i += 1;
    }

    p.mesh.count = p.active;
    p.mesh.visible = enabled && (p === dustPool ? tireDustEnabled : true) && p.active > 0;
    if (p.active > 0) {
      p.mesh.instanceMatrix.needsUpdate = true;
      if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true;
    }
  }

  function updateTirePlumes(dt) {
    const p = tirePlumePool;
    let i = 0;
    while (i < p.active) {
      p.age[i] += dt;
      if (p.age[i] >= p.life[i]) {
        const last = p.active - 1;
        if (i !== last) {
          p.x[i] = p.x[last]; p.y[i] = p.y[last]; p.z[i] = p.z[last];
          p.vx[i] = p.vx[last]; p.vy[i] = p.vy[last]; p.vz[i] = p.vz[last];
          p.drag[i] = p.drag[last]; p.rise[i] = p.rise[last];
          p.s0[i] = p.s0[last]; p.s1[i] = p.s1[last]; p.stretchY[i] = p.stretchY[last];
          p.rot[i] = p.rot[last]; p.vrot[i] = p.vrot[last];
          p.r0[i] = p.r0[last]; p.g0[i] = p.g0[last]; p.b0[i] = p.b0[last];
          p.r1[i] = p.r1[last]; p.g1[i] = p.g1[last]; p.b1[i] = p.b1[last];
          p.alpha[i] = p.alpha[last]; p.age[i] = p.age[last]; p.life[i] = p.life[last];
        }
        p.active = last;
        continue;
      }

      const damp = Math.exp(-p.drag[i] * dt);
      p.vx[i] *= damp;
      p.vz[i] *= damp;
      p.vy[i] = p.vy[i] * damp + p.rise[i] * dt;
      p.x[i] += p.vx[i] * dt;
      p.y[i] += p.vy[i] * dt;
      p.z[i] += p.vz[i] * dt;
      p.rot[i] += p.vrot[i] * dt;

      const t = p.age[i] / p.life[i];
      const grow = Math.min(1, t / 0.14);
      const easeOut = 1 - (1 - t) * (1 - t);
      const sc = p.s0[i] + (p.s1[i] - p.s0[i]) * easeOut;
      const fadeOut = Math.pow(1 - t, 1.35);
      const alpha = p.alpha[i] * (0.45 + 0.55 * grow) * fadeOut;

      _vPos.set(p.x[i], p.y[i], p.z[i]);
      _euler.set(p.rot[i] * 0.32, p.rot[i], p.rot[i] * 0.48);
      _qRot.setFromEuler(_euler);
      _vScale.set(sc, sc * p.stretchY[i], sc);
      _m4.compose(_vPos, _qRot, _vScale);
      p.mesh.setMatrixAt(i, _m4);

      const o = i * 4;
      p.tints[o] = p.r0[i] + (p.r1[i] - p.r0[i]) * t;
      p.tints[o + 1] = p.g0[i] + (p.g1[i] - p.g0[i]) * t;
      p.tints[o + 2] = p.b0[i] + (p.b1[i] - p.b0[i]) * t;
      p.tints[o + 3] = alpha;
      i += 1;
    }

    p.mesh.count = p.active;
    p.mesh.visible = enabled && tireDustEnabled && p.active > 0;
    if (p.active > 0) {
      p.mesh.instanceMatrix.needsUpdate = true;
      p.tintAttr.needsUpdate = true;
    }
  }

  function updateSkidMarks(dt) {
    const p = skidPool;
    if (p.active <= 0) {
      p.mesh.count = 0;
      p.mesh.visible = false;
      return;
    }

    let anyMatrix = p.dirtyMatrix;
    let anyTint = p.dirtyTint;
    const limit = Math.min(p.highWater, p.cap);

    for (let i = 0; i < limit; i += 1) {
      if (!p.alive[i]) continue;
      p.age[i] += dt;
      if (p.age[i] >= p.life[i]) {
        p.alive[i] = 0;
        p.active = Math.max(0, p.active - 1);
        p.tints[i * 4 + 3] = 0;
        p.mesh.setMatrixAt(i, _zeroMatrix);
        anyMatrix = true;
        anyTint = true;
        continue;
      }

      const t = p.age[i] / p.life[i];
      if (t > 0.72) {
        const fade = Math.max(0, 1 - (t - 0.72) / 0.28);
        p.tints[i * 4 + 3] = p.baseAlpha[i] * fade;
        anyTint = true;
      }
    }

    p.dirtyMatrix = false;
    p.dirtyTint = false;
    p.mesh.count = p.active > 0 ? limit : 0;
    p.mesh.visible = enabled && tireDustEnabled && p.active > 0;
    if (anyMatrix) p.mesh.instanceMatrix.needsUpdate = true;
    if (anyTint) p.tintAttr.needsUpdate = true;
  }

  function updateSparks(dt) {
    const p = sparkPool;
    let i = 0;
    while (i < p.active) {
      p.age[i] += dt;
      if (p.age[i] >= p.life[i]) {
        const last = p.active - 1;
        if (i !== last) {
          p.x[i] = p.x[last]; p.y[i] = p.y[last]; p.z[i] = p.z[last];
          p.vx[i] = p.vx[last]; p.vy[i] = p.vy[last]; p.vz[i] = p.vz[last];
          p.floorY[i] = p.floorY[last];
          p.r0[i] = p.r0[last]; p.g0[i] = p.g0[last]; p.b0[i] = p.b0[last];
          p.r1[i] = p.r1[last]; p.g1[i] = p.g1[last]; p.b1[i] = p.b1[last];
          p.age[i] = p.age[last]; p.life[i] = p.life[last];
        }
        p.active = last;
        continue;
      }

      p.vy[i] -= 24.0 * dt;
      p.x[i] += p.vx[i] * dt;
      p.y[i] += p.vy[i] * dt;
      p.z[i] += p.vz[i] * dt;

      if (p.y[i] < p.floorY[i]) {
        p.y[i] = p.floorY[i];
        p.vy[i] = Math.abs(p.vy[i]) * 0.48;
        p.vx[i] *= 0.78;
        p.vz[i] *= 0.78;
      }

      const spd = Math.hypot(p.vx[i], p.vy[i], p.vz[i]);
      if (spd > 1e-4) {
        _vDir.set(p.vx[i] / spd, p.vy[i] / spd, p.vz[i] / spd);
      } else {
        _vDir.set(0, 1, 0);
      }

      const t = p.age[i] / p.life[i];
      const fade = 1 - t;
      const streakLen = Math.max(0.24, Math.min(1.55, spd * 0.055));

      _vPos.set(p.x[i], p.y[i], p.z[i]);
      _qRot.setFromUnitVectors(_zAxis, _vDir);
      _vScale.set(0.75 + fade * 0.45, 0.75 + fade * 0.45, streakLen);
      _m4.compose(_vPos, _qRot, _vScale);
      p.mesh.setMatrixAt(i, _m4);

      const cr = (p.r0[i] + (p.r1[i] - p.r0[i]) * t) * fade * 1.3;
      const cg = (p.g0[i] + (p.g1[i] - p.g0[i]) * t) * fade * 1.3;
      const cb = (p.b0[i] + (p.b1[i] - p.b0[i]) * t) * fade * 1.3;
      _cOut.setRGB(cr, cg, cb);
      p.mesh.setColorAt(i, _cOut);
      i += 1;
    }

    p.mesh.count = p.active;
    p.mesh.visible = enabled && p.active > 0;
    if (p.active > 0) {
      p.mesh.instanceMatrix.needsUpdate = true;
      if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true;
    }
  }

  function updateNitro(dt) {
    const p = nitroPool;
    let i = 0;
    while (i < p.active) {
      p.age[i] += dt;
      if (p.age[i] >= p.life[i]) {
        const last = p.active - 1;
        if (i !== last) {
          p.x[i] = p.x[last]; p.y[i] = p.y[last]; p.z[i] = p.z[last];
          p.dx[i] = p.dx[last]; p.dy[i] = p.dy[last]; p.dz[i] = p.dz[last];
          p.speed[i] = p.speed[last]; p.width[i] = p.width[last]; p.len[i] = p.len[last];
          p.roll[i] = p.roll[last];
          p.r0[i] = p.r0[last]; p.g0[i] = p.g0[last]; p.b0[i] = p.b0[last];
          p.r1[i] = p.r1[last]; p.g1[i] = p.g1[last]; p.b1[i] = p.b1[last];
          p.age[i] = p.age[last]; p.life[i] = p.life[last];
        }
        p.active = last;
        continue;
      }

      const step = p.speed[i] * dt;
      p.x[i] += p.dx[i] * step;
      p.y[i] += p.dy[i] * step;
      p.z[i] += p.dz[i] * step;

      const t = p.age[i] / p.life[i];
      const fade = Math.pow(1 - t, 1.3);
      const dLen = Math.hypot(p.dx[i], p.dy[i], p.dz[i]) || 1;
      _vDir.set(p.dx[i] / dLen, p.dy[i] / dLen, p.dz[i] / dLen);
      _vPos.set(p.x[i], p.y[i], p.z[i]);
      _qRot.setFromUnitVectors(_zAxis, _vDir);
      _qSpin.setFromAxisAngle(_zAxis, p.roll[i]);
      _qRot.multiply(_qSpin);
      const w = p.width[i] * (1.15 - t * 0.55);
      const l = p.len[i] * (0.75 + t * 0.65);
      _vScale.set(w, w, l);
      _m4.compose(_vPos, _qRot, _vScale);
      p.mesh.setMatrixAt(i, _m4);

      const cr = (p.r0[i] + (p.r1[i] - p.r0[i]) * t) * fade * 1.25;
      const cg = (p.g0[i] + (p.g1[i] - p.g0[i]) * t) * fade * 1.25;
      const cb = (p.b0[i] + (p.b1[i] - p.b0[i]) * t) * fade * 1.25;
      _cOut.setRGB(cr, cg, cb);
      p.mesh.setColorAt(i, _cOut);
      i += 1;
    }

    p.mesh.count = p.active;
    p.mesh.visible = enabled && p.active > 0;
    if (p.active > 0) {
      p.mesh.instanceMatrix.needsUpdate = true;
      if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true;
    }
  }

  function updateShockwaves(dt) {
    const p = shockPool;
    let i = 0;
    while (i < p.active) {
      p.age[i] += dt;
      if (p.age[i] >= p.life[i]) {
        const last = p.active - 1;
        if (i !== last) {
          p.x[i] = p.x[last]; p.y[i] = p.y[last]; p.z[i] = p.z[last];
          p.tiltX[i] = p.tiltX[last]; p.tiltZ[i] = p.tiltZ[last];
          p.s0[i] = p.s0[last]; p.s1[i] = p.s1[last];
          p.r[i] = p.r[last]; p.g[i] = p.g[last]; p.b[i] = p.b[last];
          p.age[i] = p.age[last]; p.life[i] = p.life[last];
        }
        p.active = last;
        continue;
      }

      const t = p.age[i] / p.life[i];
      const easeOut = 1 - Math.pow(1 - t, 3);
      const radius = p.s0[i] + (p.s1[i] - p.s0[i]) * easeOut;
      const fade = Math.pow(1 - t, 1.85);

      _vPos.set(p.x[i], p.y[i], p.z[i]);
      _euler.set(p.tiltX[i], 0, p.tiltZ[i]);
      _qRot.setFromEuler(_euler);
      _vScale.set(radius, 1, radius);
      _m4.compose(_vPos, _qRot, _vScale);
      p.mesh.setMatrixAt(i, _m4);

      _cOut.setRGB(p.r[i] * fade * 1.25, p.g[i] * fade * 1.25, p.b[i] * fade * 1.25);
      p.mesh.setColorAt(i, _cOut);
      i += 1;
    }

    p.mesh.count = p.active;
    p.mesh.visible = enabled && p.active > 0;
    if (p.active > 0) {
      p.mesh.instanceMatrix.needsUpdate = true;
      if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true;
    }
  }

  function update(dt) {
    if (!enabled) return;
    const cdt = Math.min(0.06, Math.max(0, Number(dt) || 0));
    if (cdt <= 0) return;

    updateTracers(cdt);
    updateMuzzles(cdt);
    updateShells(cdt);
    updateFire(cdt);
    updatePuffPool(smokePool, cdt, true);
    updatePuffPool(dustPool, cdt, false);
    updateTirePlumes(cdt);
    updateSkidMarks(cdt);
    updateSparks(cdt);
    updateNitro(cdt);
    updateShockwaves(cdt);
  }

  function setEnabled(flag) {
    enabled = Boolean(flag);
    root.visible = enabled;
    for (let i = 0; i < allPools.length; i += 1) {
      const p = allPools[i];
      const dustGate = p === dustPool || p === tirePlumePool ? tireDustEnabled : true;
      p.mesh.visible = enabled && dustGate && p.active > 0;
    }
    skidPool.mesh.visible = enabled && tireDustEnabled && skidPool.active > 0;
  }

  function setTireDustEnabled(flag) {
    tireDustEnabled = Boolean(flag);
    dustPool.mesh.visible = enabled && tireDustEnabled && dustPool.active > 0;
    tirePlumePool.mesh.visible = enabled && tireDustEnabled && tirePlumePool.active > 0;
    skidPool.mesh.visible = enabled && tireDustEnabled && skidPool.active > 0;
  }

  function isTireDustEnabled() {
    return tireDustEnabled;
  }

  function getStats() {
    const tireDustActive = tirePlumePool.active + dustPool.active;
    const skidMarksActive = skidPool.active;
    let totalActive = skidMarksActive;
    for (let i = 0; i < allPools.length; i += 1) {
      totalActive += allPools[i].active;
    }
    return {
      enabled,
      tireDustEnabled,
      tier: currentTier,
      tireDustActive,
      tirePlumeActive: tirePlumePool.active,
      tirePlumeCapacity: tirePlumePool.cap,
      skidMarksActive,
      skidMarksCapacity: skidPool.cap,
      sparksActive: sparkPool.active,
      fireActive: firePool.active,
      smokeActive: smokePool.active,
      tracersActive: tracerPool.active,
      nitroActive: nitroPool.active,
      totalActive,
    };
  }

  function setQuality(tier) {
    currentTier = resolveTier(tier);
    tierProfile = TIER_PROFILES[currentTier];
    applyQualityCaps();
  }

  function reset() {
    for (let i = 0; i < allPools.length; i += 1) {
      const p = allPools[i];
      p.active = 0;
      p.evict = 0;
      p.mesh.count = 0;
      p.mesh.visible = false;
    }
    skidPool.alive.fill(0);
    skidPool.tints.fill(0);
    skidPool.active = 0;
    skidPool.ringHead = 0;
    skidPool.highWater = 0;
    skidPool.dirtyMatrix = false;
    skidPool.dirtyTint = false;
    skidPool.mesh.count = 0;
    skidPool.mesh.visible = false;
    skidPool.tintAttr.needsUpdate = true;
  }

  function dispose() {
    reset();
    if (root.parent) {
      root.parent.remove(root);
    }
    for (let i = 0; i < allPools.length; i += 1) {
      const mesh = allPools[i].mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material) mesh.material.dispose();
    }
    if (skidPool.mesh.geometry) skidPool.mesh.geometry.dispose();
    if (skidPool.mesh.material) skidPool.mesh.material.dispose();
    for (let i = 0; i < textures.owned.length; i += 1) {
      textures.owned[i].dispose();
    }
  }

  return {
    spawnTracer,
    spawnMuzzleFlash,
    spawnShellCasing,
    spawnRocketTrail,
    spawnExplosion,
    spawnSparks,
    spawnDirtPlume,
    emitTirePlume,
    emitSkidMark,
    spawnEngineSmokeFire,
    spawnNitroJet,
    spawnRepairPulse,
    spawnShockwave,
    setEnabled,
    setTireDustEnabled,
    isTireDustEnabled,
    getStats,
    setQuality,
    update,
    reset,
    dispose,
  };
}
