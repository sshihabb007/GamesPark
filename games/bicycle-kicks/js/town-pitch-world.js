import {
  THREE,
  PerlinNoise2D,
  createGaussianSobelPBR,
  createBotanicalFoliageFactory,
  createRoadsideUndergrowthAssets,
  createBiomeSplatTerrain,
  createPhysicalAutoMaterial,
  createDetailedWheelAssembly,
  createVolumetricHeadlightRig,
  createLicensePlateTexture,
  createEmissiveHalo,
} from '../../../js/three-realism-suite.js';
import { PITCH } from './soccer-physics.js';
import { createBicycleMesh } from './characters.js';

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';
const TAU = Math.PI * 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mulberry32(seed) {
  let s = (seed >>> 0) || 4407;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Winding-safe static mesh batcher grouping by material to keep draw calls < 200
function createStaticBatcher() {
  const buckets = new Map();
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();

  function add(geo, material, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], opts = {}) {
    const castShadow = Boolean(opts.castShadow);
    const receiveShadow = opts.receiveShadow !== false;
    const key = `${material.uuid}|${castShadow ? 1 : 0}|${receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { material, castShadow, receiveShadow, items: [] };
      buckets.set(key, bucket);
    }
    _p.set(pos[0], pos[1], pos[2]);
    _e.set(rot[0], rot[1], rot[2], 'YXZ');
    _q.setFromEuler(_e);
    _s.set(scale[0], scale[1], scale[2]);
    _m.compose(_p, _q, _s);
    const g = geo.clone();
    g.applyMatrix4(_m);
    if (_m.determinant() < 0 && g.index) {
      const idx = g.index.array;
      for (let i = 0; i < idx.length; i += 3) {
        const tmp = idx[i + 1];
        idx[i + 1] = idx[i + 2];
        idx[i + 2] = tmp;
      }
      g.index.needsUpdate = true;
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    bucket.items.push(g);
  }

  function flushInto(parent) {
    const meshes = [];
    for (const bucket of buckets.values()) {
      const items = bucket.items;
      let totalV = 0;
      let totalI = 0;
      for (let i = 0; i < items.length; i += 1) {
        const g = items[i];
        totalV += g.attributes.position.count;
        totalI += g.index ? g.index.count : g.attributes.position.count;
      }
      const posArr = new Float32Array(totalV * 3);
      const normArr = new Float32Array(totalV * 3);
      const uvArr = new Float32Array(totalV * 2);
      const idxArr = new (totalV > 65535 ? Uint32Array : Uint16Array)(totalI);

      let vOff = 0;
      let iOff = 0;
      for (let k = 0; k < items.length; k += 1) {
        const g = items[k];
        const pa = g.attributes.position;
        const na = g.attributes.normal;
        const ua = g.attributes.uv;
        const vc = pa.count;
        for (let v = 0; v < vc; v += 1) {
          const p3 = (vOff + v) * 3;
          const u2 = (vOff + v) * 2;
          posArr[p3] = pa.getX(v);
          posArr[p3 + 1] = pa.getY(v);
          posArr[p3 + 2] = pa.getZ(v);
          normArr[p3] = na ? na.getX(v) : 0;
          normArr[p3 + 1] = na ? na.getY(v) : 1;
          normArr[p3 + 2] = na ? na.getZ(v) : 0;
          uvArr[u2] = ua ? ua.getX(v) : 0;
          uvArr[u2 + 1] = ua ? ua.getY(v) : 0;
        }
        if (g.index) {
          const a = g.index.array;
          for (let j = 0; j < a.length; j += 1) idxArr[iOff + j] = a[j] + vOff;
          iOff += a.length;
        } else {
          for (let j = 0; j < vc; j += 1) idxArr[iOff + j] = vOff + j;
          iOff += vc;
        }
        vOff += vc;
        g.dispose();
      }

      const merged = new THREE.BufferGeometry();
      merged.setIndex(new THREE.BufferAttribute(idxArr, 1));
      merged.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      merged.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
      merged.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
      merged.computeBoundingSphere();

      const mesh = new THREE.Mesh(merged, bucket.material);
      mesh.castShadow = bucket.castShadow;
      mesh.receiveShadow = bucket.receiveShadow;
      parent.add(mesh);
      meshes.push(mesh);
    }
    buckets.clear();
    return meshes;
  }

  return { add, flushInto };
}

function createPitchTurfPBR() {
  return createGaussianSobelPBR({
    size: 1024,
    repeatX: 1,
    repeatY: 1,
    anisotropy: 8,
    smoothPasses: 1,
    normalStrength: 1.25,
    seed: 4401,
    draw(ctx, w, h, helpers) {
      // Lush sunlit Mediterranean meadow turf base (vibrant, natural, never flat paper or neon)
      const stripeCount = 12;
      for (let s = 0; s < stripeCount; s += 1) {
        const x0 = (s / stripeCount) * w;
        const sw = w / stripeCount + 1;
        ctx.fillStyle = s % 2 === 0 ? '#5f943c' : '#518532';
        ctx.fillRect(x0, 0, sw, h);
      }

      // Velvety organic sunlight & clover patches across the meadow pitch
      for (let i = 0; i < 520; i += 1) {
        const px = helpers.rand() * w;
        const py = helpers.rand() * h;
        const rx = 18 + helpers.rand() * 76;
        const ry = 14 + helpers.rand() * 58;
        const warm = helpers.rand() > 0.44;
        ctx.fillStyle = warm ? 'rgba(154, 184, 78, 0.095)' : 'rgba(44, 86, 32, 0.085)';
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, helpers.rand() * Math.PI, 0, TAU);
        ctx.fill();
      }

      // Fine soft sunlit grass-blade micro-brushstrokes for velvety turf richness
      for (let i = 0; i < 2400; i += 1) {
        const bx = helpers.rand() * w;
        const by = helpers.rand() * h;
        const len = 3 + helpers.rand() * 7;
        const ang = -Math.PI * 0.5 + (helpers.rand() - 0.5) * 0.7;
        ctx.strokeStyle =
          helpers.rand() > 0.5 ? 'rgba(156, 192, 86, 0.16)' : 'rgba(48, 92, 34, 0.14)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + Math.cos(ang) * len, by + Math.sin(ang) * len);
        ctx.stroke();
      }

      // Subtle worn turf patches near goal mouths & center spot
      const drawWornPatch = (ux, vy, radX, radY, alpha) => {
        const cx = ux * w;
        const cy = vy * h;
        const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, radX * w);
        g.addColorStop(0, `rgba(124, 108, 66, ${alpha})`);
        g.addColorStop(0.55, `rgba(108, 114, 58, ${alpha * 0.45})`);
        g.addColorStop(1, 'rgba(92, 134, 56, 0)');
        ctx.fillStyle = g;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, radY / radX);
        ctx.beginPath();
        ctx.arc(0, 0, radX * w, 0, TAU);
        ctx.fill();
        ctx.restore();
      };
      drawWornPatch(0.068, 0.5, 0.048, 0.13, 0.34);
      drawWornPatch(0.932, 0.5, 0.048, 0.13, 0.34);
      drawWornPatch(0.5, 0.5, 0.024, 0.036, 0.2);

      // Pitch chalk markings mapped inside a slight turf margin
      const padU = (56 - PITCH.width) / (2 * 56);
      const padV = (36 - PITCH.depth) / (2 * 36);
      const xL = padU * w;
      const xR = (1 - padU) * w;
      const yT = padV * h;
      const yB = (1 - padV) * h;
      const fw = xR - xL;
      const fh = yB - yT;

      ctx.strokeStyle = 'rgba(244, 246, 238, 0.90)';
      ctx.fillStyle = 'rgba(244, 246, 238, 0.92)';
      ctx.lineWidth = Math.max(2.6, w * 0.0044);

      ctx.strokeRect(xL, yT, fw, fh);

      ctx.beginPath();
      ctx.moveTo(w * 0.5, yT);
      ctx.lineTo(w * 0.5, yB);
      ctx.stroke();

      const ccRx = (PITCH.centerCircleR / 56) * w;
      const ccRy = (PITCH.centerCircleR / 36) * h;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.5, ccRx, ccRy, 0, 0, TAU);
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.5, w * 0.006, h * 0.009, 0, 0, TAU);
      ctx.fill();

      const penW = (PITCH.penaltyDepth / 56) * w;
      const penH = ((PITCH.penaltyHalfW * 2) / 36) * h;
      const sixW = (3.2 / 56) * w;
      const sixH = (8.2 / 36) * h;
      const penSpotOff = (5.4 / 56) * w;

      ctx.strokeRect(xL, h * 0.5 - penH * 0.5, penW, penH);
      ctx.strokeRect(xL, h * 0.5 - sixH * 0.5, sixW, sixH);
      ctx.strokeRect(xR - penW, h * 0.5 - penH * 0.5, penW, penH);
      ctx.strokeRect(xR - sixW, h * 0.5 - sixH * 0.5, sixW, sixH);

      ctx.beginPath();
      ctx.ellipse(xL + penSpotOff, h * 0.5, w * 0.0045, h * 0.007, 0, 0, TAU);
      ctx.ellipse(xR - penSpotOff, h * 0.5, w * 0.0045, h * 0.007, 0, 0, TAU);
      ctx.fill();

      const corR = w * 0.015;
      for (const [cx, cy, a0, a1] of [
        [xL, yT, 0, Math.PI * 0.5],
        [xR, yT, Math.PI * 0.5, Math.PI],
        [xR, yB, Math.PI, Math.PI * 1.5],
        [xL, yB, Math.PI * 1.5, TAU],
      ]) {
        ctx.beginPath();
        ctx.arc(cx, cy, corR, a0, a1);
        ctx.stroke();
      }

      // Fine velvety grass-blade micro-relief & matte roughness (0.91-0.96)
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const row = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const idx = row + x;
          const blades = helpers.tileFbm(u, v, 64, 42, 2, 4451);
          const tufts = helpers.tileFbm(u, v, 16, 12, 3, 4483);
          helpers.height[idx] = clamp(0.45 + blades * 0.34 + (tufts - 0.5) * 0.16, 0, 1);
          helpers.roughness[idx] = clamp(0.92 + (1 - blades) * 0.045, 0.91, 0.97);
        }
      }
    },
  });
}

function createStuccoPBR() {
  return createGaussianSobelPBR({
    size: 256,
    repeatX: 2,
    repeatY: 2,
    anisotropy: 4,
    smoothPasses: 2,
    normalStrength: 0.72,
    seed: 4477,
    draw(ctx, w, h, helpers) {
      ctx.fillStyle = '#ebe6dc';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i += 1) {
        const x = helpers.rand() * w;
        const y = helpers.rand() * h;
        const r = 10 + helpers.rand() * 28;
        ctx.fillStyle = helpers.rand() > 0.5 ? 'rgba(255,252,246,0.14)' : 'rgba(176,162,142,0.11)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        ctx.fill();
      }
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const row = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const idx = row + x;
          const plaster = helpers.tileFbm(u, v, 10, 10, 3, 4479);
          const grit = helpers.tileFbm(u, v, 28, 28, 2, 4493);
          helpers.height[idx] = clamp(0.46 + (plaster - 0.5) * 0.24 + (grit - 0.5) * 0.14, 0, 1);
          helpers.roughness[idx] = clamp(0.90 + (1 - plaster) * 0.06, 0.88, 0.96);
        }
      }
    },
  });
}

function createAwningTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([198, 52, 44, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const stripes = 12;
  const sw = c.width / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#b8322c' : '#eee8d8';
    ctx.fillRect(i * sw, 0, sw + 0.5, c.height);
  }
  const grad = ctx.createLinearGradient(0, 0, 0, c.height);
  grad.addColorStop(0, 'rgba(0,0,0,0.14)');
  grad.addColorStop(0.85, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSignboardTexture(title, sub, bgHex, borderHex, fgHex) {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([32, 48, 42, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 140);
  ctx.fillStyle = fgHex;
  ctx.font = '800 58px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 68);
  ctx.font = '700 26px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = borderHex;
  ctx.fillText(sub, 256, 122);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGoalNetTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([240, 244, 248, 180]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(242, 244, 246, 0.94)';
  ctx.lineWidth = 4.2;
  const step = 32;
  for (let i = 0; i <= 128; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(128, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createVintageCar(bodyHex, plateText) {
  const car = new THREE.Group();
  car.name = 'vintage-parked-car';

  const paintMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: bodyHex,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    metalness: 0.56,
    roughness: 0.22,
  });
  const glassMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: 0x101c26,
    ior: 1.52,
    roughness: 0.04,
    opacity: 0.84,
  });
  const chromeMat = createPhysicalAutoMaterial({
    kind: 'chrome',
    color: 0xe6ecf2,
    metalness: 0.94,
    roughness: 0.14,
  });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.88 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d4,
    emissive: 0xffd27a,
    emissiveIntensity: 0.15,
    roughness: 0.2,
  });

  // Lower sculpted European compact hull
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-1.82, 0.28);
  hullShape.lineTo(-1.86, 0.62);
  hullShape.quadraticCurveTo(-1.72, 0.88, -1.05, 0.92);
  hullShape.lineTo(1.05, 0.92);
  hullShape.quadraticCurveTo(1.78, 0.86, 1.88, 0.62);
  hullShape.lineTo(1.82, 0.28);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.52,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.08,
    bevelThickness: 0.08,
  });
  hullGeo.translate(0, 0, -0.76);
  const hullMesh = new THREE.Mesh(hullGeo, paintMat);
  hullMesh.receiveShadow = true;
  car.add(hullMesh);

  // Rounded cabin roof & recessed smoked glass revealing interior seats
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.12, 1.38), paintMat);
  roof.position.set(-0.08, 1.48, 0);
  car.add(roof);

  const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.54, 1.34), glassMat);
  cabinGlass.position.set(-0.06, 1.18, 0);
  car.add(cabinGlass);

  const seatA = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.42, 0.44), interiorMat);
  seatA.position.set(0.18, 1.0, -0.32);
  const seatB = seatA.clone();
  seatB.position.z = 0.32;
  car.add(seatA, seatB);

  // Chrome bumpers & round retro headlights
  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 1.62), chromeMat);
  bumperF.position.set(1.94, 0.42, 0);
  const bumperR = bumperF.clone();
  bumperR.position.x = -1.94;
  car.add(bumperF, bumperR);

  const headGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12);
  headGeo.rotateZ(Math.PI * 0.5);
  for (const sz of [-0.52, 0.52]) {
    const hl = new THREE.Mesh(headGeo, lampMat);
    hl.position.set(1.9, 0.68, sz);
    car.add(hl);
  }

  // SHIHAB 07 License Plates
  const plateTex = createLicensePlateTexture(plateText || 'SHIHAB 07', '#f5f2e8', '#15181e', '#10897b');
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.45, metalness: 0.1 });
  const plateGeo = new THREE.PlaneGeometry(0.52, 0.14);
  const plateF = new THREE.Mesh(plateGeo, plateMat);
  plateF.position.set(2.01, 0.44, 0);
  plateF.rotation.y = Math.PI * 0.5;
  const plateR = new THREE.Mesh(plateGeo, plateMat);
  plateR.position.set(-2.01, 0.44, 0);
  plateR.rotation.y = -Math.PI * 0.5;
  car.add(plateF, plateR);

  // 4 Detailed Concave Wheels
  const wheelOffsets = [
    [1.18, 0.31, 0.78, 'right'],
    [1.18, 0.31, -0.78, 'left'],
    [-1.18, 0.31, 0.78, 'right'],
    [-1.18, 0.31, -0.78, 'left'],
  ];
  for (let i = 0; i < wheelOffsets.length; i += 1) {
    const [wx, wy, wz, side] = wheelOffsets[i];
    const wAsm = createDetailedWheelAssembly({
      radius: 0.31,
      width: 0.2,
      spokes: 8,
      tireStyle: 'street',
      rimColor: 0xd8dfe8,
      caliperColor: 0xc22b24,
      side,
    });
    wAsm.tireMesh.castShadow = false;
    wAsm.rimMesh.castShadow = false;
    wAsm.wheelGroup.position.set(wx, wy, wz);
    wAsm.wheelGroup.rotation.y = Math.PI * 0.5;
    car.add(wAsm.wheelGroup);
  }

  return { group: car, lampMat };
}

export function createTownPitchWorld(scene) {
  const root = new THREE.Group();
  root.name = 'mediterranean-town-pitch-world';
  scene.add(root);

  const rand = mulberry32(440707);
  const noise = new PerlinNoise2D(4407);
  const pbrSets = [];

  function getTerrainHeight(x, z) {
    // Keep pitch + cobbled village promenade + touchline menu area clean & flat
    const inPitchPad = Math.abs(x) < 28.5 && z > -20.5 && z < 21.5;
    if (inPitchPad) return -0.05;

    // Smooth blend out into rolling sunlit Mediterranean coastal hills
    const dx = Math.max(0, Math.abs(x) - 27.0);
    const dzNorth = Math.max(0, -19.5 - z);
    const dzSouth = Math.max(0, z - 20.5);
    const edgeDist = Math.hypot(dx, Math.max(dzNorth, dzSouth));
    const blend = clamp(edgeDist / 24.0, 0, 1);
    const smooth = blend * blend * (3 - 2 * blend);

    // Uphill village side street rises gently toward -Z
    const northSlope = z < -19.5 ? clamp((-19.5 - z) * 0.145, 0, 16.5) : 0;
    const hillUndulation =
      noise.fbm2D(x * 0.014, z * 0.014, 3, 2.0, 0.5) * 14.5 +
      noise.ridge2D(x * 0.008 + 4.1, z * 0.008 - 2.3, 2, 2.0, 0.5) * 9.5;
    const distantRise = clamp((Math.hypot(x, z) - 48) * 0.16, 0, 22);

    return -0.05 + smooth * (northSlope + Math.max(0, hillUndulation) * 0.55 + distantRise * 0.45);
  }

  function getSurfaceBump(x, z) {
    return noise.fbm2D(x * 0.18, z * 0.18, 2, 2.0, 0.5) * 0.035;
  }

  // ==================== 1. 4-Layer Matte Splat Mediterranean Hillsides ====================
  const terrainMat = createBiomeSplatTerrain('tuscan-gp', {
    size: 512,
    uvScale: 0.11,
    cliffUvScale: 0.09,
    roughness: 0.95,
    peakHeightStart: 9.0,
    peakHeightEnd: 26.0,
    seed: 4411,
  });
  const terrainGeo = new THREE.PlaneGeometry(240, 220, 96, 88);
  terrainGeo.rotateX(-Math.PI * 0.5);
  const tPos = terrainGeo.attributes.position;
  for (let i = 0; i < tPos.count; i += 1) {
    const vx = tPos.getX(i);
    const vz = tPos.getZ(i);
    tPos.setY(i, getTerrainHeight(vx, vz));
  }
  terrainGeo.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.name = 'mediterranean-splat-hills';
  root.add(terrainMesh);

  // ==================== 2. Lush Sunlit Grass Pitch (48m x 30m + Margins) ====================
  const pitchPbr = createPitchTurfPBR();
  pbrSets.push(pitchPbr);
  const pitchMat = new THREE.MeshStandardMaterial({
    map: pitchPbr.map,
    normalMap: pitchPbr.normalMap,
    roughnessMap: pitchPbr.roughnessMap,
    normalScale: new THREE.Vector2(0.72, 0.72),
    roughness: 1.0,
    metalness: 0.0,
  });
  const pitchGeo = new THREE.PlaneGeometry(56, 36, 48, 32);
  pitchGeo.rotateX(-Math.PI * 0.5);
  const pAttr = pitchGeo.attributes.position;
  for (let i = 0; i < pAttr.count; i += 1) {
    const px = pAttr.getX(i);
    const pz = pAttr.getZ(i);
    // Subtle micro-undulation outside active pitch so terrain never reads flat paper
    const outDist = Math.max(0, Math.abs(px) - 24.5, Math.abs(pz) - 15.5);
    const bump = outDist > 0 ? getSurfaceBump(px, pz) * clamp(outDist / 3, 0, 1) * 3.5 : 0;
    pAttr.setY(i, 0.002 + bump);
  }
  pitchGeo.computeVertexNormals();
  const pitchMesh = new THREE.Mesh(pitchGeo, pitchMat);
  pitchMesh.receiveShadow = true;
  pitchMesh.name = 'lush-grass-pitch';
  root.add(pitchMesh);

  // ==================== 3. Shared Village & Park PBR Materials ====================
  const cobblePbr = createGaussianSobelPBR({
    preset: 'cobble-wet',
    size: 256,
    repeatX: 12,
    repeatY: 3,
    anisotropy: 6,
    normalStrength: 1.8,
    seed: 4423,
  });
  const sandstonePbr = createGaussianSobelPBR({
    preset: 'sandstone',
    size: 256,
    repeatX: 4,
    repeatY: 2,
    anisotropy: 4,
    normalStrength: 1.6,
    seed: 4429,
  });
  const terracottaPbr = createGaussianSobelPBR({
    preset: 'terracotta',
    size: 256,
    repeatX: 3,
    repeatY: 2,
    anisotropy: 4,
    normalStrength: 1.65,
    seed: 4433,
  });
  const woodPbr = createGaussianSobelPBR({
    preset: 'wood-counter',
    size: 256,
    repeatX: 2,
    repeatY: 1,
    anisotropy: 4,
    normalStrength: 1.2,
    seed: 4439,
  });
  pbrSets.push(cobblePbr, sandstonePbr, terracottaPbr, woodPbr);

  const cobbleMat = new THREE.MeshStandardMaterial({
    map: cobblePbr.map,
    normalMap: cobblePbr.normalMap,
    roughnessMap: cobblePbr.roughnessMap,
    color: 0xc8bfa8,
    roughness: 0.88,
    metalness: 0.02,
  });
  const stoneWallMat = new THREE.MeshStandardMaterial({
    map: sandstonePbr.map,
    normalMap: sandstonePbr.normalMap,
    roughnessMap: sandstonePbr.roughnessMap,
    color: 0xc9b898,
    roughness: 0.92,
    metalness: 0.0,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: terracottaPbr.map,
    normalMap: terracottaPbr.normalMap,
    roughnessMap: terracottaPbr.roughnessMap,
    color: 0xc4603e,
    roughness: 0.86,
    metalness: 0.02,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodPbr.map,
    normalMap: woodPbr.normalMap,
    roughnessMap: woodPbr.roughnessMap,
    color: 0x8a5832,
    roughness: 0.84,
    metalness: 0.0,
  });

  const stuccoPbr = createStuccoPBR();
  pbrSets.push(stuccoPbr);

  const plasterPalette = [0xe4d7c1, 0xd8b88a, 0xc98b6f, 0xe0d6c4, 0xd1c2a5];
  const plasterMats = plasterPalette.map(
    (hex) =>
      new THREE.MeshStandardMaterial({
        map: stuccoPbr.map,
        normalMap: stuccoPbr.normalMap,
        roughnessMap: stuccoPbr.roughnessMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        color: hex,
        roughness: 0.92,
        metalness: 0.0,
      })
  );

  const shutterMat = new THREE.MeshStandardMaterial({ color: 0x355b4b, roughness: 0.82, metalness: 0.04 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x20252c, roughness: 0.45, metalness: 0.72 });
  const trimCreamMat = new THREE.MeshStandardMaterial({ color: 0xede5d6, roughness: 0.84, metalness: 0.02 });
  const glassStoreMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: 0x162834,
    ior: 1.52,
    roughness: 0.05,
    opacity: 0.58,
  });
  const cafeInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x8a6d4b,
    emissive: 0xffbf66,
    emissiveIntensity: 0.28,
    roughness: 0.78,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0x2c3642,
    emissive: 0xffbc5e,
    emissiveIntensity: 0.1,
    roughness: 0.18,
    metalness: 0.15,
  });
  const awningTex = createAwningTexture();
  const awningMat = new THREE.MeshStandardMaterial({
    map: awningTex,
    roughness: 0.82,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const goalPostMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: 0xf0f4f8,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    metalness: 0.52,
    roughness: 0.2,
  });
  const poleSteelMat = createPhysicalAutoMaterial({
    kind: 'chrome',
    color: 0x8e9aa6,
    metalness: 0.76,
    roughness: 0.34,
  });

  // ==================== 4. Batched Mediterranean Village Promenade & Hillside ====================
  const batcher = createStaticBatcher();
  const box1 = new THREE.BoxGeometry(1, 1, 1);
  const cyl1 = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);

  // North cobble promenade lane along z = -18.5
  batcher.add(box1, cobbleMat, [0, -0.02, -18.6], [0, 0, 0], [72, 0.08, 6.2]);

  // Smooth sculpted sunlit grassy/earthy park touchline knoll (using world-space matte splat terrainMat — ZERO stripes!)
  const knollGeo = new THREE.PlaneGeometry(34, 8.2, 32, 16);
  knollGeo.rotateX(-Math.PI * 0.5);
  const kPos = knollGeo.attributes.position;
  for (let i = 0; i < kPos.count; i += 1) {
    const kx = kPos.getX(i);
    const kz = kPos.getZ(i);
    // Flat crest plateau across |kx| < 6.5 and kz in [-1.1..+1.1], smoothly tapering to y=-0.04 at edges
    const tx = clamp(1 - Math.max(0, Math.abs(kx) - 6.5) / 10.2, 0, 1);
    const tz = clamp(1 - Math.max(0, Math.abs(kz) - 1.15) / 2.85, 0, 1);
    const sx = tx * tx * (3 - 2 * tx);
    const sz = tz * tz * (3 - 2 * tz);
    const h = -0.04 + sx * sz * 0.66;
    kPos.setY(i, h);
  }
  knollGeo.computeVertexNormals();
  const knollMesh = new THREE.Mesh(knollGeo, terrainMat);
  knollMesh.position.set(-0.9, 0, 18.05);
  knollMesh.receiveShadow = true;
  knollMesh.name = 'touchline-grass-knoll';
  root.add(knollMesh);

  // Uphill cobbled village side street receding gently up the hillside (x = -3.8..+2.8, z = -21..-54)
  for (let s = 0; s < 10; s += 1) {
    const z0 = -21.5 - s * 3.4;
    const y0 = getTerrainHeight(-0.5, z0) + 0.08;
    batcher.add(box1, cobbleMat, [-0.5, y0, z0], [-0.14, 0, 0], [6.8, 0.14, 3.8]);
  }

  // Low Mediterranean stone park perimeter wall & pillars along north touchline
  for (const [wx, wz, wl] of [
    [-21.0, -16.1, 14.0],
    [-9.5, -16.1, 6.8],
    [18.8, -16.1, 15.6],
  ]) {
    batcher.add(box1, stoneWallMat, [wx, 0.44, wz], [0, 0, 0], [wl, 0.88, 0.42]);
    batcher.add(box1, stoneWallMat, [wx, 0.92, wz], [0, 0, 0], [wl + 0.2, 0.12, 0.56]);
  }

  // Wooden Park Benches along north promenade
  for (const bx of [-17.5, -11.2, 1.8, 16.4, 22.2]) {
    batcher.add(box1, woodMat, [bx, 0.48, -16.8], [0, 0, 0], [2.1, 0.1, 0.55]);
    batcher.add(box1, woodMat, [bx, 0.84, -17.04], [-0.14, 0, 0], [2.1, 0.36, 0.08]);
    batcher.add(box1, ironMat, [bx - 0.85, 0.24, -16.8], [0, 0, 0], [0.09, 0.48, 0.52]);
    batcher.add(box1, ironMat, [bx + 0.85, 0.24, -16.8], [0, 0, 0], [0.09, 0.48, 0.52]);
  }

  // Helper to stamp a richly detailed Mediterranean townhouse into the static batcher
  function addTownhouse(cx, cz, w, h, d, colorIdx, opts = {}) {
    const baseY = opts.baseY !== undefined ? opts.baseY : Math.max(0, getTerrainHeight(cx, cz));
    const pMat = plasterMats[colorIdx % plasterMats.length];
    const rotY = opts.rotY || 0;

    // Main plaster volume + warm plinth base
    batcher.add(box1, pMat, [cx, baseY + h * 0.5, cz], [0, rotY, 0], [w, h, d]);
    batcher.add(box1, stoneWallMat, [cx, baseY + 0.55, cz], [0, rotY, 0], [w + 0.16, 1.1, d + 0.16]);

    // Pitched Mediterranean terracotta roof (dual angled slabs + ridge cap)
    const roofH = 1.65;
    const overhang = 0.65;
    const slopeLen = Math.hypot(d * 0.5 + overhang, roofH);
    const slopeAng = Math.atan2(roofH, d * 0.5 + overhang);
    batcher.add(
      box1,
      roofMat,
      [cx, baseY + h + roofH * 0.5, cz + (d * 0.25 + overhang * 0.25)],
      [slopeAng, rotY, 0],
      [w + overhang * 1.4, 0.22, slopeLen]
    );
    batcher.add(
      box1,
      roofMat,
      [cx, baseY + h + roofH * 0.5, cz - (d * 0.25 + overhang * 0.25)],
      [-slopeAng, rotY, 0],
      [w + overhang * 1.4, 0.22, slopeLen]
    );
    batcher.add(box1, roofMat, [cx, baseY + h + roofH + 0.08, cz], [0, rotY, 0], [w + overhang * 1.3, 0.24, 0.34]);

    // Upper floor windows + shutters + wrought-iron balconies on +Z facade
    const floors = h >= 8.2 ? 2 : 1;
    const cols = Math.max(2, Math.round(w / 3.0));
    const frontZ = cz + d * 0.5 + 0.06;
    for (let fl = 0; fl < floors; fl += 1) {
      const wy = baseY + 3.8 + fl * 3.1;
      if (wy > baseY + h - 0.9) continue;
      for (let c = 0; c < cols; c += 1) {
        const wx = cx - w * 0.34 + (cols > 1 ? (c / (cols - 1)) * w * 0.68 : 0);
        batcher.add(box1, windowGlowMat, [wx, wy, frontZ], [0, 0, 0], [1.15, 1.55, 0.08]);
        batcher.add(box1, shutterMat, [wx - 0.72, wy, frontZ + 0.04], [0, 0, 0], [0.34, 1.58, 0.07]);
        batcher.add(box1, shutterMat, [wx + 0.72, wy, frontZ + 0.04], [0, 0, 0], [0.34, 1.58, 0.07]);
        if (fl === 0) {
          batcher.add(box1, stoneWallMat, [wx, wy - 0.92, frontZ + 0.26], [0, 0, 0], [1.75, 0.14, 0.56]);
          batcher.add(box1, ironMat, [wx, wy - 0.45, frontZ + 0.5], [0, 0, 0], [1.7, 0.06, 0.06]);
          for (let b = -3; b <= 3; b += 1) {
            batcher.add(box1, ironMat, [wx + b * 0.26, wy - 0.68, frontZ + 0.5], [0, 0, 0], [0.04, 0.48, 0.04]);
          }
        }
      }
    }

    // Ground floor inviting Fresnel glass café/shop storefront with warm interior & crisp mullions
    if (opts.storefront) {
      const sfW = w * 0.78;
      batcher.add(box1, cafeInteriorMat, [cx, baseY + 1.48, frontZ - 0.14], [0, 0, 0], [sfW * 0.96, 2.2, 0.08]);
      batcher.add(box1, glassStoreMat, [cx, baseY + 1.5, frontZ + 0.02], [0, 0, 0], [sfW, 2.28, 0.06]);
      batcher.add(box1, woodMat, [cx, baseY + 2.74, frontZ + 0.08], [0, 0, 0], [w * 0.86, 0.22, 0.18]);
      batcher.add(box1, trimCreamMat, [cx, baseY + 0.34, frontZ + 0.08], [0, 0, 0], [sfW + 0.12, 0.18, 0.14]);
      const panes = 3;
      for (let m = 0; m <= panes; m += 1) {
        const mx = cx - sfW * 0.5 + (m / panes) * sfW;
        batcher.add(box1, woodMat, [mx, baseY + 1.52, frontZ + 0.07], [0, 0, 0], [0.11, 2.34, 0.12]);
      }
      batcher.add(box1, woodMat, [cx, baseY + 1.88, frontZ + 0.07], [0, 0, 0], [sfW, 0.09, 0.11]);
    }
    if (opts.awning) {
      batcher.add(box1, awningMat, [cx, baseY + 2.78, frontZ + 0.92], [0.36, 0, 0], [w * 0.86, 0.1, 1.9]);
      batcher.add(box1, awningMat, [cx, baseY + 2.32, frontZ + 1.8], [0, 0, 0], [w * 0.86, 0.34, 0.06]);
    }
  }

  // Front promenade Mediterranean townhouses (left, hero MHS CAFÉ right-center, far right)
  addTownhouse(-25.5, -25.2, 8.6, 8.6, 6.8, 0, { baseY: 0, storefront: true });
  addTownhouse(-16.4, -24.8, 8.2, 9.4, 6.8, 1, { baseY: 0, storefront: true, awning: true });
  addTownhouse(-8.2, -25.2, 7.2, 7.8, 6.6, 2, { baseY: 0, storefront: true });
  // Hero MHS CAFÉ corner bistro!
  addTownhouse(10.8, -24.4, 10.6, 9.2, 7.2, 3, { baseY: 0, storefront: true, awning: true });
  addTownhouse(21.4, -25.0, 9.0, 8.2, 6.8, 4, { baseY: 0, storefront: true });
  addTownhouse(30.4, -25.4, 8.0, 7.4, 6.6, 1, { baseY: 0 });

  // Terraced hillside Mediterranean houses ascending the uphill cobbled side street + east/west flanks (pro-sunset backdrop!)
  addTownhouse(-9.4, -36.5, 8.4, 7.8, 6.6, 1, { baseY: 2.3 });
  addTownhouse(7.4, -36.8, 8.8, 8.4, 6.8, 2, { baseY: 2.4 });
  addTownhouse(-18.5, -39.0, 8.2, 7.2, 6.4, 3, { baseY: 3.1 });
  addTownhouse(18.0, -39.5, 8.4, 7.6, 6.4, 0, { baseY: 3.2 });
  addTownhouse(-7.5, -49.5, 7.8, 7.0, 6.2, 4, { baseY: 5.0 });
  addTownhouse(6.8, -50.2, 8.2, 7.4, 6.2, 1, { baseY: 5.1 });
  addTownhouse(-0.5, -60.0, 9.6, 7.8, 6.4, 0, { baseY: 7.4 });
  // East & West coastal hillside villas so pro-cam looks out onto charming Mediterranean terraces!
  addTownhouse(45.0, -14.0, 9.2, 8.0, 6.8, 0, { rotY: -Math.PI * 0.45 });
  addTownhouse(49.5, 3.0, 8.6, 7.6, 6.6, 3, { rotY: -Math.PI * 0.5 });
  addTownhouse(46.0, 17.5, 8.2, 7.2, 6.4, 1, { rotY: -Math.PI * 0.55 });
  addTownhouse(-46.0, -12.0, 8.8, 7.8, 6.6, 4, { rotY: Math.PI * 0.45 });
  addTownhouse(-48.5, 8.0, 8.4, 7.4, 6.6, 2, { rotY: Math.PI * 0.52 });

  // MHS CAFÉ Bistro Tables & Chairs on terrace
  for (const tx of [7.6, 10.6, 13.6]) {
    batcher.add(cyl1, woodMat, [tx, 0.78, -19.6], [0, 0, 0], [0.82, 0.07, 0.82]);
    batcher.add(cyl1, ironMat, [tx, 0.39, -19.6], [0, 0, 0], [0.09, 0.78, 0.09]);
  }

  // MHS CAFÉ Signboard + MHS PARK Signboard
  const cafeSignTex = createSignboardTexture('MHS CAFÉ', 'SUNSET PITCH · EST. 07', '#1a2f2a', '#e6b85c', '#f8f2e4');
  const cafeSignMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.45),
    new THREE.MeshStandardMaterial({ map: cafeSignTex, roughness: 0.48, metalness: 0.08 })
  );
  cafeSignMesh.position.set(10.8, 3.85, -20.66);
  root.add(cafeSignMesh);

  const parkSignTex = createSignboardTexture('MHS PARK', 'BICYCLE KICKS ARENA', '#17382e', '#ffd468', '#f8f5ec');
  const parkSignGroup = new THREE.Group();
  parkSignGroup.position.set(-4.8, 0, -16.1);
  const parkBoard = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 1.15, 0.12),
    new THREE.MeshStandardMaterial({ map: parkSignTex, roughness: 0.56 })
  );
  parkBoard.position.y = 1.65;
  parkSignGroup.add(parkBoard);
  batcher.add(cyl1, woodMat, [-6.2, 0.95, -16.1], [0, 0, 0], [0.14, 1.9, 0.14]);
  batcher.add(cyl1, woodMat, [-3.4, 0.95, -16.1], [0, 0, 0], [0.14, 1.9, 0.14]);
  root.add(parkSignGroup);

  // Vintage Mediterranean Street Lamps along north promenade (spaced cleanly clear of MHS CAFÉ at x=10.8!)
  const lampGlobeMat = new THREE.MeshStandardMaterial({
    color: 0xfff0c8,
    emissive: 0xffb84d,
    emissiveIntensity: 0.15,
    roughness: 0.25,
  });
  const streetLampHalos = [];
  for (const lx of [-21.5, -10.5, -0.5, 4.8, 16.6, 24.0]) {
    batcher.add(cyl1, ironMat, [lx, 2.25, -17.3], [0, 0, 0], [0.14, 4.5, 0.14]);
    batcher.add(box1, ironMat, [lx, 4.4, -17.0], [0, 0, 0], [0.12, 0.12, 0.7]);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lampGlobeMat);
    globe.position.set(lx, 4.28, -16.72);
    root.add(globe);
    const halo = createEmissiveHalo(0xffbd59, 2.4, 0.08);
    halo.position.set(lx, 4.28, -16.72);
    root.add(halo);
    streetLampHalos.push(halo);
  }

  // Stone fountain rim surrounding the real-time planar mirror pool in front of MHS CAFÉ
  const poolX = 6.8;
  const poolZ = -17.9;
  const poolW = 7.4;
  const poolD = 3.2;
  batcher.add(box1, stoneWallMat, [poolX, 0.16, poolZ - poolD * 0.5 - 0.16], [0, 0, 0], [poolW + 0.64, 0.34, 0.32]);
  batcher.add(box1, stoneWallMat, [poolX, 0.16, poolZ + poolD * 0.5 + 0.16], [0, 0, 0], [poolW + 0.64, 0.34, 0.32]);
  batcher.add(box1, stoneWallMat, [poolX - poolW * 0.5 - 0.16, 0.16, poolZ], [0, 0, 0], [0.32, 0.34, poolD]);
  batcher.add(box1, stoneWallMat, [poolX + poolW * 0.5 + 0.16, 0.16, poolZ], [0, 0, 0], [0.32, 0.34, poolD]);

  // Flush all static architecture into minimal batched draw calls!
  batcher.flushInto(root);

  // ==================== 5. Vintage Clearcoat Parked Cars (SHIHAB 07) ====================
  const carA = createVintageCar(0xb8382c, 'SHIHAB 07');
  carA.group.position.set(-14.6, 0, -19.0);
  carA.group.rotation.y = 0.08;
  root.add(carA.group);

  const carB = createVintageCar(0x1f6e78, 'MHS 07');
  carB.group.position.set(19.6, 0, -19.0);
  carB.group.rotation.y = Math.PI - 0.06;
  root.add(carB.group);

  // ==================== 6. Left & Right Clearcoat Goals + Animated Rippling Nets ====================
  const netTex = createGoalNetTexture();
  const netMat = new THREE.MeshStandardMaterial({
    map: netTex,
    color: 0xf4f7fa,
    transparent: false,
    alphaTest: 0.28,
    roughness: 0.85,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const goals = [];

  function createGoal(side) {
    const gGroup = new THREE.Group();
    gGroup.name = side > 0 ? 'goal-right' : 'goal-left';
    const gx = side * PITCH.halfW;
    const hw = PITCH.goalHalfW;
    const gh = PITCH.goalHeight;
    const gd = PITCH.goalDepth;
    const r = PITCH.postRadius;

    const goalBatch = createStaticBatcher();
    const addBar = (p0, p1, rad = r) => {
      const a = new THREE.Vector3(...p0);
      const b = new THREE.Vector3(...p1);
      const dir = new THREE.Vector3().subVectors(b, a);
      const len = dir.length();
      const cyl = new THREE.CylinderGeometry(rad, rad, len, 10);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
      const mid = a.clone().add(b).multiplyScalar(0.5);
      goalBatch.add(cyl, goalPostMat, [mid.x, mid.y, mid.z], [e.x, e.y, e.z], [1, 1, 1]);
      cyl.dispose();
    };

    // Front posts & crossbar
    addBar([gx, 0, -hw], [gx, gh, -hw]);
    addBar([gx, 0, hw], [gx, gh, hw]);
    addBar([gx, gh, -hw], [gx, gh, hw]);

    // Rear stanchions & base ground rails
    const bx = gx + side * gd;
    addBar([gx, gh, -hw], [bx, gh * 0.92, -hw], r * 0.65);
    addBar([gx, gh, hw], [bx, gh * 0.92, hw], r * 0.65);
    addBar([bx, gh * 0.92, -hw], [bx, 0.05, -hw], r * 0.65);
    addBar([bx, gh * 0.92, hw], [bx, 0.05, hw], r * 0.65);
    addBar([bx, gh * 0.92, -hw], [bx, gh * 0.92, hw], r * 0.6);
    addBar([gx, 0.05, -hw], [bx, 0.05, -hw], r * 0.55);
    addBar([gx, 0.05, hw], [bx, 0.05, hw], r * 0.55);
    addBar([bx, 0.05, -hw], [bx, 0.05, hw], r * 0.55);

    // Top & Side Net panels batched into 1 draw call
    const topNetGeo = new THREE.PlaneGeometry(gd, hw * 2, 4, 8);
    topNetGeo.rotateX(-Math.PI * 0.5);
    goalBatch.add(topNetGeo, netMat, [gx + side * gd * 0.5, gh * 0.96, 0]);
    topNetGeo.dispose();

    for (const zSign of [-1, 1]) {
      const sideNetGeo = new THREE.PlaneGeometry(gd, gh * 0.94, 4, 6);
      goalBatch.add(sideNetGeo, netMat, [gx + side * gd * 0.5, gh * 0.47, zSign * hw]);
      sideNetGeo.dispose();
    }
    goalBatch.flushInto(gGroup);

    // Subdivided Back Net kept separate for live dynamic impact rippling!
    const backNetGeo = new THREE.PlaneGeometry(hw * 2, gh * 0.94, 14, 8);
    backNetGeo.rotateY(side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
    backNetGeo.translate(bx, gh * 0.47, 0);
    const basePos = new Float32Array(backNetGeo.attributes.position.array);
    const backNetMesh = new THREE.Mesh(backNetGeo, netMat);
    gGroup.add(backNetMesh);

    root.add(gGroup);
    return {
      side,
      group: gGroup,
      backNetGeo,
      basePos,
      rippleTimer: 0,
      ripplePower: 0,
      hitY: 1.2,
      hitZ: 0,
    };
  }

  goals.push(createGoal(-1));
  goals.push(createGoal(1));

  // 2 Clearcoat Parked Bicycles leaning beside the goalposts!
  const goalBikeL = createBicycleMesh(0xd94336);
  goalBikeL.position.set(-25.8, 0, -4.7);
  goalBikeL.rotation.set(0, 0.55, 0.18);
  root.add(goalBikeL);

  const goalBikeR = createBicycleMesh(0x16948a);
  goalBikeR.position.set(25.9, 0, 4.9);
  goalBikeR.rotation.set(0, -0.72, -0.18);
  root.add(goalBikeR);

  // ==================== 7. 4 Park Floodlight Towers + Grazing-Safe Volumetric Cones ====================
  const floodLampMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7ff,
    emissive: 0xffe8ba,
    emissiveIntensity: 0.25,
    roughness: 0.18,
  });
  const floodRigs = [];
  const floodHalos = [];
  const floodSpots = [
    [-25.6, -16.4],
    [25.6, -16.4],
    [-28.2, 18.8],
    [28.2, 18.8],
  ];

  for (let i = 0; i < floodSpots.length; i += 1) {
    const [fx, fz] = floodSpots[i];
    const tower = new THREE.Group();
    tower.position.set(fx, 0, fz);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 12.6, 10), poleSteelMat);
    pole.position.y = 6.3;
    tower.add(pole);

    const yawToCenter = Math.atan2(-fx, -fz);
    const headHolder = new THREE.Group();
    headHolder.position.y = 12.4;
    headHolder.rotation.y = yawToCenter;
    tower.add(headHolder);

    const bank = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 0.44), ironMat);
    bank.rotation.x = 0.44;
    headHolder.add(bank);

    const lens = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.56), floodLampMat);
    lens.position.set(0, -0.04, 0.24);
    lens.rotation.x = 0.44;
    headHolder.add(lens);

    const halo = createEmissiveHalo(0xffe6b3, 4.2, 0.12);
    halo.position.set(0, -0.04, 0.38);
    headHolder.add(halo);
    floodHalos.push(halo);

    // Grazing-safe Volumetric Floodlight Rig aimed down across pitch
    const beamRig = createVolumetricHeadlightRig({
      single: true,
      height: 0,
      z: 0.2,
      pitch: 0.48,
      length: 25.0,
      nearRadius: 0.55,
      farRadius: 6.4,
      coreNearRadius: 0.32,
      coreFarRadius: 3.1,
      spillNearWidth: 2.2,
      spillFarWidth: 11.5,
      floorOffset: -12.15,
      color: 0xffe4ad,
      coreColor: 0xfff7e2,
      spillColor: 0xffe2a2,
      intensity: 0.16,
    });
    beamRig.group.rotation.y = Math.PI;
    headHolder.add(beamRig.group);
    floodRigs.push(beamRig);

    root.add(tower);
  }

  // ==================== 8. Broad Lush Botanical Shade Trees (InstancedMesh, ZERO Cones/Spheres!) ====================
  const foliageFactory = createBotanicalFoliageFactory({ size: 512, anisotropy: 4, windStrength: 0.2 });
  const mapleSpec = foliageFactory.buildTreeSpec('street-maple', { scale: 1.15 });
  const oakSpec = foliageFactory.buildTreeSpec('autumn-oak', { scale: 1.1 });
  const cypressSpec = foliageFactory.buildTreeSpec('tuscan-cypress', { scale: 1.15 });
  // Brighten sunlit Mediterranean summer-green foliage tones cleanly (matching sheet_full Frames 2-5!)
  mapleSpec.canopyMat.color.setHex(0xdaf0b2);
  oakSpec.canopyMat.color.setHex(0xd4e2a8);
  cypressSpec.canopyMat.color.setHex(0xbcd89c);

  // Place broad lush shade trees along the north promenade and outer East/West/North hillsides
  // keeping the entire south (+Z) broadcast/action camera corridor and west (-X) pro-cam corridor 100% unobstructed!
  const mapleCoords = [
    [-26.5, -17.8, 1.24],
    [-19.5, -17.2, 1.28],
    [-12.2, -17.6, 1.22],
    [2.6, -17.5, 1.32],
    [16.2, -17.6, 1.3],
    [24.4, -17.4, 1.24],
    [-35.5, -10.5, 1.26],
    [-35.5, 10.5, 1.24],
    [32.5, -10.2, 1.26],
    [32.5, 10.2, 1.24],
    [36.5, -2.0, 1.32],
    [38.5, 12.0, 1.28],
    [39.0, -14.5, 1.3],
    [-38.5, -2.5, 1.3],
    [-38.5, 22.0, 1.24],
    [38.5, 22.0, 1.24],
  ];

  const oakCoords = [
    [-34.0, -24.0, 1.32],
    [-14.5, -33.2, 1.24],
    [14.2, -33.5, 1.26],
    [34.5, -24.5, 1.28],
    [-35.0, 2.0, 1.24],
    [35.2, 1.5, 1.28],
    [43.5, -7.5, 1.34],
    [44.0, 9.5, 1.32],
    [52.0, -4.0, 1.4],
    [-43.5, 5.0, 1.32],
    [-24.0, -45.0, 1.36],
    [24.5, -46.0, 1.34],
    [-38.0, -38.0, 1.38],
    [38.0, -37.0, 1.38],
    [-15.0, -56.0, 1.4],
    [15.5, -57.0, 1.38],
  ];

  const cypressCoords = [
    [-4.8, -22.5, 1.08],
    [4.2, -22.6, 1.1],
    [-5.2, -30.0, 1.12],
    [4.6, -30.5, 1.08],
    [-5.4, -40.5, 1.16],
    [4.8, -41.0, 1.14],
    [-12.5, -44.0, 1.18],
    [12.8, -44.5, 1.16],
    [-28.5, -32.0, 1.2],
    [28.5, -31.5, 1.18],
    [-32.5, -16.0, 1.14],
    [32.8, -16.2, 1.16],
    [41.5, -16.5, 1.22],
    [42.0, 14.5, 1.2],
    [51.0, -12.0, 1.28],
    [51.5, 10.5, 1.26],
    [-19.0, -52.0, 1.24],
    [20.0, -53.0, 1.22],
    [-2.8, -54.5, 1.18],
    [2.6, -54.8, 1.16],
  ];

  const foliageMeshes = [];
  const _m4 = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _euler = new THREE.Euler();
  const _scl = new THREE.Vector3();

  function buildInstancedTrees(spec, coords, castCanopyShadow = false, crownSpread = 1.0) {
    const trunkInst = new THREE.InstancedMesh(spec.trunkGeo, spec.trunkMat, coords.length);
    const canopyInst = new THREE.InstancedMesh(spec.canopyGeo, spec.canopyMat, coords.length);
    trunkInst.castShadow = false;
    trunkInst.receiveShadow = true;
    canopyInst.castShadow = castCanopyShadow;
    canopyInst.receiveShadow = true;

    for (let i = 0; i < coords.length; i += 1) {
      const [tx, tz, sc] = coords[i];
      const ty = Math.max(-0.04, getTerrainHeight(tx, tz));
      _pos.set(tx, ty, tz);
      _euler.set(0, rand() * TAU, 0);
      _quat.setFromEuler(_euler);
      const sy = sc * (0.95 + rand() * 0.14);
      _scl.set(sc, sy, sc);
      _m4.compose(_pos, _quat, _scl);
      trunkInst.setMatrixAt(i, _m4);
      // Broaden shade-tree canopy spread for lush Mediterranean park crowns!
      _scl.set(sc * crownSpread, sy * 1.04, sc * crownSpread);
      _m4.compose(_pos, _quat, _scl);
      canopyInst.setMatrixAt(i, _m4);
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    canopyInst.instanceMatrix.needsUpdate = true;
    root.add(trunkInst, canopyInst);
    foliageMeshes.push(trunkInst, canopyInst);
    return { trunkInst, canopyInst };
  }

  const mapleTrees = buildInstancedTrees(mapleSpec, mapleCoords, true, 1.48);
  buildInstancedTrees(oakSpec, oakCoords, false, 1.38);
  buildInstancedTrees(cypressSpec, cypressCoords, false, 1.08);

  // ==================== 9. Lush Perimeter 3D Meadow Grass (STRICTLY OUTSIDE Playing Pitch!) ====================
  const undergrowth = createRoadsideUndergrowthAssets('tuscan-gp', {
    size: 512,
    sharedWindUniforms: foliageFactory.windUniforms,
    windStrength: 0.22,
    grassWidth: 0.96,
    grassHeight: 0.54,
  });
  // Lush sunlit Mediterranean meadow green tint (NEVER dead olive-brown!)
  undergrowth.grassMat.color.setHex(0x9ed466);

  // Distribute ~740 lush swaying meadow tufts STRICTLY outside active pitch (|x| >= 25.8 or |z| >= 16.2)!
  const grassTransforms = [];
  for (let i = 0; i < 740; i += 1) {
    let gx;
    let gz;
    let sy;
    if (i < 480) {
      const side = i % 4;
      if (side === 0) {
        gx = -28.0 + rand() * 56;
        gz = -16.2 - rand() * 1.6;
      } else if (side === 1) {
        gx = -28.0 + rand() * 56;
        gz = 16.0 + rand() * 2.2;
      } else if (side === 2) {
        gx = -25.8 - rand() * 4.5;
        gz = -16.8 + rand() * 33.6;
      } else {
        gx = 25.8 + rand() * 4.5;
        gz = -16.8 + rand() * 33.6;
      }
      sy = 0.52 + rand() * 0.55;
    } else {
      const ang = rand() * TAU;
      const rad = 31 + rand() * 26;
      gx = Math.cos(ang) * rad;
      gz = Math.sin(ang) * rad * 0.78 - 6;
      if (Math.abs(gx) < 26.2 && Math.abs(gz) < 16.5) {
        gx = gx >= 0 ? 28.0 + rand() * 8 : -28.0 - rand() * 8;
      }
      sy = 0.72 + rand() * 0.75;
    }
    let gy = Math.abs(gx) < 27.5 && Math.abs(gz) < 18 ? 0.0 : getTerrainHeight(gx, gz);
    // Elevate fringe grass tufts gently along the foreground touchline knoll slope!
    if (gz > 15.6 && gz < 21.6 && Math.abs(gx + 0.9) < 16.5) {
      const tx = clamp(1 - Math.max(0, Math.abs(gx + 0.9) - 6.5) / 10.2, 0, 1);
      const tz = clamp(1 - Math.max(0, Math.abs(gz - 18.05) - 1.15) / 2.85, 0, 1);
      const knollY = -0.04 + (tx * tx * (3 - 2 * tx)) * (tz * tz * (3 - 2 * tz)) * 0.66;
      gy = Math.max(gy, knollY);
      // Keep the center standing spot under the 3 kids & orange bike tidy
      if (Math.abs(gx + 0.9) < 3.6 && Math.abs(gz - 17.85) < 0.95) {
        sy *= 0.25;
      }
    }
    grassTransforms.push([gx, gy, gz, 0.8 + rand() * 0.65, sy]);
  }

  const grassInst = new THREE.InstancedMesh(undergrowth.grassGeo, undergrowth.grassMat, grassTransforms.length);
  grassInst.receiveShadow = true;
  grassInst.castShadow = false;
  for (let i = 0; i < grassTransforms.length; i += 1) {
    const [gx, gy, gz, sx, sy] = grassTransforms[i];
    _pos.set(gx, gy, gz);
    _euler.set(0, rand() * TAU, 0);
    _quat.setFromEuler(_euler);
    _scl.set(sx, sy, sx);
    _m4.compose(_pos, _quat, _scl);
    grassInst.setMatrixAt(i, _m4);
  }
  grassInst.instanceMatrix.needsUpdate = true;
  root.add(grassInst);
  foliageMeshes.push(grassInst);

  // Craggy Mediterranean limestone boulders around park edge & hillside
  const rockCount = 26;
  const rockInst = new THREE.InstancedMesh(undergrowth.rockGeo, undergrowth.rockMat, rockCount);
  rockInst.receiveShadow = true;
  for (let i = 0; i < rockCount; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const rx = side * (28.5 + rand() * 14);
    const rz = -22 + rand() * 44;
    const ry = getTerrainHeight(rx, rz) - 0.1;
    const rs = 0.65 + rand() * 1.15;
    _pos.set(rx, ry, rz);
    _euler.set(rand() * 0.4, rand() * TAU, rand() * 0.4);
    _quat.setFromEuler(_euler);
    _scl.set(rs * 1.2, rs * 0.75, rs);
    _m4.compose(_pos, _quat, _scl);
    rockInst.setMatrixAt(i, _m4);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  root.add(rockInst);

  // ==================== 10. 1 Real-Time Directional Planar Mirror Pool (MHS CAFÉ Fountain Plaza) ====================
  let plazaReflector = null;
  function initPlanarReflections(planarManager) {
    if (!planarManager) return;
    plazaReflector = planarManager.addReflector({
      id: 'cafe-plaza-pool',
      width: poolW,
      height: poolD,
      planeY: 0.16,
      position: [poolX, 0.16, poolZ],
      isLargeWater: true,
      puddleShape: false,
      color: 0x1e4a58,
      tintOpacity: 0.28,
      opacity: 0.94,
      distortion: 0.009,
      forwardRange: 95,
      backRange: 65,
      scene: root,
    });
  }

  // ==================== Time-of-Day Material Lighting & Volumetric Floodlights ====================
  let currentTod = 'afternoon';
  let volumetricAllowed = true;

  function setTimeOfDay(nextTod) {
    currentTod = nextTod === 'sunset' || nextTod === 'night' ? nextTod : 'afternoon';
    const isNight = currentTod === 'night';
    const isSunset = currentTod === 'sunset';

    windowGlowMat.emissiveIntensity = isNight ? 2.15 : isSunset ? 0.82 : 0.06;
    cafeInteriorMat.emissiveIntensity = isNight ? 1.85 : isSunset ? 0.85 : 0.28;
    lampGlobeMat.emissiveIntensity = isNight ? 2.8 : isSunset ? 1.05 : 0.08;
    floodLampMat.emissiveIntensity = isNight ? 3.5 : isSunset ? 1.15 : 0.1;
    carA.lampMat.emissiveIntensity = isNight ? 2.1 : isSunset ? 0.68 : 0.06;
    carB.lampMat.emissiveIntensity = isNight ? 2.1 : isSunset ? 0.68 : 0.06;

    const lampHaloAlpha = isNight ? 0.78 : isSunset ? 0.32 : 0.0;
    for (let i = 0; i < streetLampHalos.length; i += 1) {
      streetLampHalos[i].visible = lampHaloAlpha > 0.05;
      if (streetLampHalos[i].material) streetLampHalos[i].material.opacity = lampHaloAlpha;
    }

    // Zero pale beam cones in bright Afternoon daylight; subtle warm tint at Sunset; vivid dramatic volumetric floodlights at Night!
    const floodHaloAlpha = isNight ? 0.9 : isSunset ? 0.32 : 0.0;
    const beamTarget = volumetricAllowed ? (isNight ? 0.88 : isSunset ? 0.1 : 0.0) : 0.0;
    const beamColor = isNight ? 0xd8ecff : 0xffcc80;
    const beamCore = isNight ? 0xffffff : 0xfff3d4;

    for (let i = 0; i < floodRigs.length; i += 1) {
      floodRigs[i].setColors({ color: beamColor, coreColor: beamCore, spillColor: beamColor });
      floodRigs[i].setIntensity(beamTarget);
      floodHalos[i].visible = floodHaloAlpha > 0.06;
      if (floodHalos[i].material) floodHalos[i].material.opacity = floodHaloAlpha;
    }
  }

  function triggerNetRipple(side, hitY = 1.2, hitZ = 0, power = 18) {
    for (let i = 0; i < goals.length; i += 1) {
      const g = goals[i];
      if (g.side === side) {
        g.rippleTimer = 1.25;
        g.ripplePower = clamp(power / 18, 0.4, 1.5);
        g.hitY = hitY;
        g.hitZ = hitZ;
      }
    }
  }

  function update(dt, elapsed) {
    foliageFactory.updateWind(dt);

    // Animate dynamic rippling goal nets
    for (let i = 0; i < goals.length; i += 1) {
      const g = goals[i];
      if (g.rippleTimer <= 0) continue;
      g.rippleTimer = Math.max(0, g.rippleTimer - dt);
      const decay = g.rippleTimer / 1.25;
      const pos = g.backNetGeo.attributes.position;
      const base = g.basePos;
      for (let v = 0; v < pos.count; v += 1) {
        const bx = base[v * 3];
        const by = base[v * 3 + 1];
        const bz = base[v * 3 + 2];
        const edgeMask = clamp(
          Math.sin(clamp((bz + PITCH.goalHalfW) / PITCH.goalWidth, 0, 1) * Math.PI) *
            Math.sin(clamp(by / PITCH.goalHeight, 0, 1) * Math.PI),
          0,
          1
        );
        const dHit = Math.hypot(by - g.hitY, bz - g.hitZ);
        const wave = Math.sin(elapsed * 28 - dHit * 3.8) * Math.exp(-dHit * 0.42);
        const pushOut = g.side * edgeMask * decay * g.ripplePower * (0.48 * Math.exp(-dHit * 0.55) + 0.16 * wave);
        pos.setXYZ(v, bx + pushOut, by, bz);
      }
      pos.needsUpdate = true;
    }
  }

  function setVisualFlags(flags = {}) {
    if (flags.noise !== undefined) {
      const on = Boolean(flags.noise);
      terrainMesh.visible = true;
      if (terrainMat.splatUniforms && terrainMat.splatUniforms.uNormalStrength) {
        terrainMat.splatUniforms.uNormalStrength.value = on && flags.normals !== false ? 0.85 : 0.0;
      }
      grassInst.visible = on;
    }
    if (flags.normals !== undefined) {
      const on = Boolean(flags.normals);
      pitchMat.normalMap = on ? pitchPbr.normalMap : null;
      cobbleMat.normalMap = on ? cobblePbr.normalMap : null;
      stoneWallMat.normalMap = on ? sandstonePbr.normalMap : null;
      roofMat.normalMap = on ? terracottaPbr.normalMap : null;
      woodMat.normalMap = on ? woodPbr.normalMap : null;
      for (let i = 0; i < plasterMats.length; i += 1) {
        plasterMats[i].normalMap = on ? stuccoPbr.normalMap : null;
        plasterMats[i].needsUpdate = true;
      }
      pitchMat.needsUpdate = true;
      cobbleMat.needsUpdate = true;
      stoneWallMat.needsUpdate = true;
      roofMat.needsUpdate = true;
      woodMat.needsUpdate = true;
    }
    if (flags.roughness !== undefined) {
      const on = Boolean(flags.roughness);
      pitchMat.roughnessMap = on ? pitchPbr.roughnessMap : null;
      cobbleMat.roughnessMap = on ? cobblePbr.roughnessMap : null;
      stoneWallMat.roughnessMap = on ? sandstonePbr.roughnessMap : null;
      roofMat.roughnessMap = on ? terracottaPbr.roughnessMap : null;
      woodMat.roughnessMap = on ? woodPbr.roughnessMap : null;
      pitchMat.needsUpdate = true;
      cobbleMat.needsUpdate = true;
      stoneWallMat.needsUpdate = true;
      roofMat.needsUpdate = true;
      woodMat.needsUpdate = true;
    }
    if (flags.shadows !== undefined) {
      mapleTrees.canopyInst.castShadow = Boolean(flags.shadows);
    }
    if (flags.volumetric !== undefined) {
      volumetricAllowed = Boolean(flags.volumetric);
      setTimeOfDay(currentTod);
    }
  }

  setTimeOfDay('afternoon');

  return {
    root,
    noise,
    pbrSets,
    floodRigs,
    getSurfaceBump,
    getTerrainHeight,
    initPlanarReflections,
    setTimeOfDay,
    triggerNetRipple,
    update,
    setVisualFlags,
    getVolumetricShaftCount: () => floodRigs.length,
    getPrimaryHeadlightRig: () => floodRigs[0],
  };
}
