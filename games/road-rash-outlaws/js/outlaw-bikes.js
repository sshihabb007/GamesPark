import {
  THREE,
  createGaussianSobelPBR,
  createGroundedContactAo,
  createVolumetricHeadlightRig,
  createLicensePlateTexture,
  createPhysicalAutoMaterial,
  createDetailedWheelAssembly,
  createPhotorealRiderRig,
} from '../../../js/three-realism-suite.js';

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';
const TAU = Math.PI * 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

const _tmpMat4 = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpScale = new THREE.Vector3();
const _tmpCol = new THREE.Color();

function bakeTransform(geo, pos, rot, scale) {
  _tmpPos.set(pos ? pos[0] : 0, pos ? pos[1] : 0, pos ? pos[2] : 0);
  _tmpEuler.set(rot ? rot[0] : 0, rot ? rot[1] : 0, rot ? rot[2] : 0);
  _tmpQuat.setFromEuler(_tmpEuler);
  _tmpScale.set(scale ? scale[0] : 1, scale ? scale[1] : 1, scale ? scale[2] : 1);
  _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
  geo.applyMatrix4(_tmpMat4);
  return geo;
}

function colorizeGeo(geo, hexOrColor) {
  _tmpCol.set(hexOrColor);
  const count = geo.attributes.position.count;
  const cols = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    cols[i * 3] = _tmpCol.r;
    cols[i * 3 + 1] = _tmpCol.g;
    cols[i * 3 + 2] = _tmpCol.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return geo;
}

function mergeBikeGeos(geos, disposeInputs = true) {
  let totalVerts = 0;
  let totalIdx = 0;
  let hasColors = false;
  const parts = [];

  for (let i = 0; i < geos.length; i += 1) {
    const g = geos[i];
    if (!g || !g.attributes || !g.attributes.position) continue;
    if (!g.attributes.normal) g.computeVertexNormals();
    const vCount = g.attributes.position.count;
    if (vCount === 0) continue;
    if (g.attributes.color) hasColors = true;
    const iCount = g.index ? g.index.count : vCount;
    parts.push({ g, vCount, iCount });
    totalVerts += vCount;
    totalIdx += iCount;
  }

  const out = new THREE.BufferGeometry();
  if (totalVerts === 0) {
    out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
    out.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(0), 3));
    out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(0), 2));
    return out;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = hasColors ? new Float32Array(totalVerts * 3) : null;
  const indices = new (totalVerts > 65535 ? Uint32Array : Uint16Array)(totalIdx);

  let vOffset = 0;
  let iOffset = 0;

  for (let k = 0; k < parts.length; k += 1) {
    const { g, vCount, iCount } = parts[k];
    const pAttr = g.attributes.position;
    const nAttr = g.attributes.normal;
    const uAttr = g.attributes.uv;
    const cAttr = g.attributes.color;

    for (let v = 0; v < vCount; v += 1) {
      const p3 = (vOffset + v) * 3;
      const u2 = (vOffset + v) * 2;
      const px = pAttr.getX(v);
      const py = pAttr.getY(v);
      const pz = pAttr.getZ(v);
      positions[p3] = Number.isFinite(px) ? px : 0;
      positions[p3 + 1] = Number.isFinite(py) ? py : 0;
      positions[p3 + 2] = Number.isFinite(pz) ? pz : 0;

      if (nAttr) {
        const nx = nAttr.getX(v);
        const ny = nAttr.getY(v);
        const nz = nAttr.getZ(v);
        const len = Math.hypot(nx, ny, nz);
        if (Number.isFinite(len) && len > 1e-6) {
          normals[p3] = nx / len;
          normals[p3 + 1] = ny / len;
          normals[p3 + 2] = nz / len;
        } else {
          normals[p3] = 0;
          normals[p3 + 1] = 1;
          normals[p3 + 2] = 0;
        }
      } else {
        normals[p3] = 0;
        normals[p3 + 1] = 1;
        normals[p3 + 2] = 0;
      }

      if (uAttr) {
        const ux = uAttr.getX(v);
        const uy = uAttr.getY(v);
        uvs[u2] = Number.isFinite(ux) ? ux : 0;
        uvs[u2 + 1] = Number.isFinite(uy) ? uy : 0;
      }

      if (colors) {
        if (cAttr) {
          colors[p3] = cAttr.getX(v);
          colors[p3 + 1] = cAttr.getY(v);
          colors[p3 + 2] = cAttr.getZ(v);
        } else {
          colors[p3] = 1;
          colors[p3 + 1] = 1;
          colors[p3 + 2] = 1;
        }
      }
    }

    if (g.index) {
      const arr = g.index.array;
      for (let j = 0; j < iCount; j += 1) {
        indices[iOffset + j] = arr[j] + vOffset;
      }
    } else {
      for (let j = 0; j < iCount; j += 1) {
        indices[iOffset + j] = vOffset + j;
      }
    }

    vOffset += vCount;
    iOffset += iCount;
    if (disposeInputs) g.dispose();
  }

  out.setIndex(new THREE.BufferAttribute(indices, 1));
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (colors) {
    out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

let sharedBatchedWheelAtlas = null;

function getSharedBatchedWheelAtlas() {
  if (sharedBatchedWheelAtlas) return sharedBatchedWheelAtlas;
  const w = HAS_DOM ? 128 : 16;
  const h = HAS_DOM ? 128 : 16;
  const half = w >> 1;
  const albedo = new Uint8Array(w * h * 4);
  const rough = new Uint8Array(w * h * 4);
  const metal = new Uint8Array(w * h * 4);

  for (let y = 0; y < h; y += 1) {
    const v = y / h;
    for (let x = 0; x < w; x += 1) {
      const o = (y * w + x) * 4;
      if (x < half) {
        const u = x / half;
        const groove = Math.sin(v * TAU * 8 + Math.abs(u - 0.5) * 6) > 0.4 ? -7 : 4;
        const lum = clamp(32 + groove, 18, 50);
        albedo[o] = lum;
        albedo[o + 1] = lum;
        albedo[o + 2] = lum + 2;
        albedo[o + 3] = 255;
        rough[o] = 224;
        rough[o + 1] = 224;
        rough[o + 2] = 224;
        rough[o + 3] = 255;
        metal[o] = 8;
        metal[o + 1] = 8;
        metal[o + 2] = 8;
        metal[o + 3] = 255;
      } else {
        const lum = 205 + ((y & 1) === 0 ? 10 : -8);
        albedo[o] = lum;
        albedo[o + 1] = lum + 2;
        albedo[o + 2] = Math.min(255, lum + 6);
        albedo[o + 3] = 255;
        rough[o] = 56;
        rough[o + 1] = 56;
        rough[o + 2] = 56;
        rough[o + 3] = 255;
        metal[o] = 228;
        metal[o + 1] = 228;
        metal[o + 2] = 228;
        metal[o + 3] = 255;
      }
    }
  }

  const makeTex = (bytes, isColor) => {
    const tex = new THREE.DataTexture(bytes, w, h, THREE.RGBAFormat);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  sharedBatchedWheelAtlas = {
    map: makeTex(albedo, true),
    roughnessMap: makeTex(rough, false),
    metalnessMap: makeTex(metal, false),
  };
  return sharedBatchedWheelAtlas;
}

function remapUvHalf(geo, isMetalHalf) {
  const uv = geo.attributes.uv;
  if (!uv) return geo;
  const lo = isMetalHalf ? 0.56 : 0.04;
  const span = 0.4;
  for (let i = 0; i < uv.count; i += 1) {
    uv.setX(i, lo + clamp(uv.getX(i), 0, 1) * span);
  }
  return geo;
}

function createBatchedSingleMeshWheel(radius, width, spokes, rimHex, side) {
  const rimR = radius * 0.63;
  const hw = width * 0.5;
  const sideSign = side === 'left' ? -1 : 1;
  const parts = [];

  const profile = [
    new THREE.Vector2(rimR * 0.96, -hw * 0.88),
    new THREE.Vector2(rimR + (radius - rimR) * 0.32, -hw * 1.02),
    new THREE.Vector2(rimR + (radius - rimR) * 0.78, -hw * 1.0),
    new THREE.Vector2(radius * 0.985, -hw * 0.72),
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius * 0.985, hw * 0.72),
    new THREE.Vector2(rimR + (radius - rimR) * 0.78, hw * 1.0),
    new THREE.Vector2(rimR + (radius - rimR) * 0.32, hw * 1.02),
    new THREE.Vector2(rimR * 0.96, hw * 0.88),
  ];
  const tireGeo = new THREE.LatheGeometry(profile, 22);
  tireGeo.rotateZ(Math.PI * 0.5);
  tireGeo.computeVertexNormals();
  parts.push(colorizeGeo(remapUvHalf(tireGeo, false), 0xffffff));

  const barrelGeo = new THREE.CylinderGeometry(rimR * 0.93, rimR * 0.93, width * 0.76, 18);
  barrelGeo.rotateZ(Math.PI * 0.5);
  parts.push(colorizeGeo(remapUvHalf(barrelGeo, false), 0x80848c));

  const outerLip = new THREE.TorusGeometry(rimR * 0.95, Math.max(0.01, radius * 0.032), 6, 20);
  outerLip.rotateY(Math.PI * 0.5);
  outerLip.translate(sideSign * hw * 0.74, 0, 0);
  parts.push(colorizeGeo(remapUvHalf(outerLip, true), rimHex));

  const hub = new THREE.CylinderGeometry(rimR * 0.25, rimR * 0.27, width * 0.62, 12);
  hub.rotateZ(Math.PI * 0.5);
  parts.push(colorizeGeo(remapUvHalf(hub, true), rimHex));

  const rotor = new THREE.CylinderGeometry(rimR * 0.75, rimR * 0.75, Math.max(0.014, width * 0.075), 18);
  rotor.rotateZ(Math.PI * 0.5);
  rotor.translate(sideSign * hw * 0.16, 0, 0);
  parts.push(colorizeGeo(remapUvHalf(rotor, true), 0x9aa4b2));

  const spokeLen = rimR * 0.78;
  const spokeW = Math.max(0.016, rimR * 0.13);
  const spokeDepth = Math.max(0.014, width * 0.14);
  for (let i = 0; i < spokes; i += 1) {
    const a = (i / spokes) * TAU;
    const sp = new THREE.BoxGeometry(spokeDepth, spokeLen, spokeW);
    bakeTransform(sp, [sideSign * hw * 0.34, Math.cos(a) * rimR * 0.52, Math.sin(a) * rimR * 0.52], [a, 0, 0]);
    parts.push(colorizeGeo(remapUvHalf(sp, true), rimHex));
  }

  const atlas = getSharedBatchedWheelAtlas();
  const geo = mergeBikeGeos(parts, true);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    map: atlas.map,
    roughnessMap: atlas.roughnessMap,
    metalnessMap: atlas.metalnessMap,
    roughness: 1.0,
    metalness: 1.0,
  });

  const wheelGroup = new THREE.Group();
  const spinMesh = new THREE.Mesh(geo, mat);
  spinMesh.name = 'batched-wheel-mesh';
  spinMesh.receiveShadow = true;
  wheelGroup.add(spinMesh);

  return {
    wheelGroup,
    spinGroup: spinMesh,
    setSpin(angleRad) {
      if (Number.isFinite(angleRad)) spinMesh.rotation.x = angleRad;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

let sharedCompactAoTex = null;

function getSharedCompactAoTexture() {
  if (sharedCompactAoTex) return sharedCompactAoTex;
  if (!HAS_DOM) {
    sharedCompactAoTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 180]), 1, 1, THREE.RGBAFormat);
    sharedCompactAoTex.needsUpdate = true;
    return sharedCompactAoTex;
  }
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 6, 32, 32, 31);
  g.addColorStop(0, 'rgba(0,0,0,0.9)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.58)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  sharedCompactAoTex = new THREE.CanvasTexture(c);
  sharedCompactAoTex.needsUpdate = true;
  return sharedCompactAoTex;
}

function createCompactContactAo(width, length, opacity = 0.86, groundOffset = 0.032) {
  const group = new THREE.Group();
  group.name = 'compact-contact-ao';
  group.position.set(0, groundOffset, 0);
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(-Math.PI * 0.5);
  const mat = new THREE.MeshBasicMaterial({
    map: getSharedCompactAoTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const decal = new THREE.Mesh(geo, mat);
  decal.renderOrder = 1;
  decal.userData._contactAo = true;
  group.add(decal);
  return {
    group,
    updateGrounded(groundY, pitch = 0, roll = 0) {
      if (Number.isFinite(groundY) && group.parent) {
        group.position.y = groundY - group.parent.position.y + groundOffset;
      }
      group.rotation.set(-pitch * 0.5, 0, -roll * 0.5);
    },
    setVisible(on) {
      group.visible = Boolean(on);
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

export const OUTLAW_BIKES = Object.freeze([
  Object.freeze({
    id: 'shuriken-400',
    name: 'Shuriken 400',
    bikeClass: 'Rat Bike',
    price: 0,
    tagline: '400cc Rat Twin · Nimble Street Brawler',
    bikeType: 'vtwin',
    primary: 0xdc2626,
    secondary: 0xf8fafc,
    accent: 0xf97316,
    frame: 0x262932,
    rim: 0xd8dee9,
    forkColor: 0xcbd5e1,
    fairingStyle: 'rat',
    hasNitroThrusters: false,
    hasMhsDecal: false,
    plateText: 'SHUR 400',
    stats: Object.freeze({ speed: 68, armor: 72, handling: 86, nitro: 54 }),
    physics: Object.freeze({
      maxSpeedMph: 142,
      accel: 27,
      brake: 35,
      steerRate: 2.88,
      grip: 1.06,
      maxHp: 100,
      maxBikeHp: 100,
      nitroBoostMph: 26,
      nitroCapacity: 100,
      nitroDrain: 24,
      maxRpm: 10500,
    }),
  }),
  Object.freeze({
    id: 'diablo-750',
    name: 'Diablo 750',
    bikeClass: 'Streetfighter',
    price: 1200,
    tagline: '750cc Matte Streetfighter · Heavy Armor',
    bikeType: 'vtwin',
    primary: 0x1b1e26,
    secondary: 0xf59e0b,
    accent: 0xef4444,
    frame: 0x991b1b,
    rim: 0xf59e0b,
    forkColor: 0xd97706,
    fairingStyle: 'fighter',
    hasNitroThrusters: false,
    hasMhsDecal: false,
    plateText: 'DIAB 750',
    stats: Object.freeze({ speed: 80, armor: 90, handling: 80, nitro: 68 }),
    physics: Object.freeze({
      maxSpeedMph: 158,
      accel: 32,
      brake: 37,
      steerRate: 2.74,
      grip: 1.1,
      maxHp: 112,
      maxBikeHp: 124,
      nitroBoostMph: 30,
      nitroCapacity: 114,
      nitroDrain: 22,
      maxRpm: 11500,
    }),
  }),
  Object.freeze({
    id: 'kamikaze-1000',
    name: 'Kamikaze 1000',
    bikeClass: 'Superbike',
    price: 2800,
    tagline: '1000cc Inline-4 Superbike · Razor Cornering',
    bikeType: 'inline4',
    primary: 0x6d28d9,
    secondary: 0xeab308,
    accent: 0xfacc15,
    frame: 0x2f254a,
    rim: 0xfacc15,
    forkColor: 0xeab308,
    fairingStyle: 'super',
    hasNitroThrusters: false,
    hasMhsDecal: false,
    plateText: 'KAMI 1000',
    stats: Object.freeze({ speed: 92, armor: 82, handling: 94, nitro: 80 }),
    physics: Object.freeze({
      maxSpeedMph: 176,
      accel: 37,
      brake: 41,
      steerRate: 3.0,
      grip: 1.16,
      maxHp: 108,
      maxBikeHp: 114,
      nitroBoostMph: 34,
      nitroCapacity: 128,
      nitroDrain: 20,
      maxRpm: 12500,
    }),
  }),
  Object.freeze({
    id: 'viper-gt-nitro',
    name: 'Viper GT Nitro',
    bikeClass: 'Nitro Superbike',
    price: 5000,
    tagline: '1200cc Twin-Nitro Hyperbike · MHS Factory',
    bikeType: 'inline4',
    primary: 0xb91c1c,
    secondary: 0xe2e8f0,
    accent: 0x38bdf8,
    frame: 0xcbd5e1,
    rim: 0x38bdf8,
    forkColor: 0xe2e8f0,
    fairingStyle: 'hyper',
    hasNitroThrusters: true,
    hasMhsDecal: true,
    plateText: 'MHS 01',
    stats: Object.freeze({ speed: 100, armor: 94, handling: 92, nitro: 100 }),
    physics: Object.freeze({
      maxSpeedMph: 194,
      accel: 43,
      brake: 45,
      steerRate: 2.94,
      grip: 1.2,
      maxHp: 120,
      maxBikeHp: 132,
      nitroBoostMph: 42,
      nitroCapacity: 150,
      nitroDrain: 17,
      maxRpm: 13200,
    }),
  }),
]);

export const OUTLAW_BIKE_MAP = Object.freeze(
  OUTLAW_BIKES.reduce((acc, b) => {
    acc[b.id] = b;
    return acc;
  }, {})
);

export const RIVAL_ROSTER = Object.freeze([
  Object.freeze({
    id: 'sam',
    name: 'Sam',
    jacket: 0x0d9488,
    stripe: 0xfef08a,
    helmet: 0x14b8a6,
    bikePrimary: 0x16a34a,
    bikeSecondary: 0xf8fafc,
    accent: 0xfacc15,
    weapon: 'fists',
    skill: 0.78,
    aggression: 0.56,
  }),
  Object.freeze({
    id: 'pearl',
    name: 'Pearl',
    jacket: 0xdb2777,
    stripe: 0xf8fafc,
    helmet: 0xf472b6,
    bikePrimary: 0xec4899,
    bikeSecondary: 0x1e293b,
    accent: 0xfef08a,
    weapon: 'chain',
    skill: 0.84,
    aggression: 0.66,
  }),
  Object.freeze({
    id: 'chino',
    name: 'Chino',
    jacket: 0x1d4ed8,
    stripe: 0xef4444,
    helmet: 0x2563eb,
    bikePrimary: 0x2563eb,
    bikeSecondary: 0xf1f5f9,
    accent: 0xef4444,
    weapon: 'crowbar',
    skill: 0.88,
    aggression: 0.74,
  }),
  Object.freeze({
    id: 'cydney',
    name: 'Cydney',
    jacket: 0x65a30d,
    stripe: 0x111827,
    helmet: 0x84cc16,
    bikePrimary: 0x84cc16,
    bikeSecondary: 0x4c1d95,
    accent: 0xfacc15,
    weapon: 'club',
    skill: 0.82,
    aggression: 0.68,
  }),
  Object.freeze({
    id: 'roz',
    name: 'Roz',
    jacket: 0x991b1b,
    stripe: 0xf97316,
    helmet: 0x111827,
    bikePrimary: 0xdc2626,
    bikeSecondary: 0x18181b,
    accent: 0xf97316,
    weapon: 'chain',
    skill: 0.91,
    aggression: 0.78,
  }),
  Object.freeze({
    id: 'mike',
    name: 'Mike',
    jacket: 0xea580c,
    stripe: 0xfef3c7,
    helmet: 0xf97316,
    bikePrimary: 0xf97316,
    bikeSecondary: 0xf8fafc,
    accent: 0x0f172a,
    weapon: 'fists',
    skill: 0.8,
    aggression: 0.62,
  }),
  Object.freeze({
    id: 'bose',
    name: 'Bose',
    jacket: 0x5b21b6,
    stripe: 0x38bdf8,
    helmet: 0x7c3aed,
    bikePrimary: 0x4c1d95,
    bikeSecondary: 0x38bdf8,
    accent: 0x38bdf8,
    weapon: 'crowbar',
    skill: 0.94,
    aggression: 0.84,
  }),
  Object.freeze({
    id: 'slater',
    name: 'Slater',
    jacket: 0xca8a04,
    stripe: 0x111827,
    helmet: 0xfacc15,
    bikePrimary: 0x1f2937,
    bikeSecondary: 0xfacc15,
    accent: 0xf97316,
    weapon: 'chain',
    skill: 0.92,
    aggression: 0.82,
  }),
  Object.freeze({
    id: 'felix',
    name: 'Felix',
    jacket: 0x0284c7,
    stripe: 0xfb923c,
    helmet: 0x38bdf8,
    bikePrimary: 0x94a3b8,
    bikeSecondary: 0x0284c7,
    accent: 0xf97316,
    weapon: 'club',
    skill: 0.86,
    aggression: 0.71,
  }),
  Object.freeze({
    id: 'buffy',
    name: 'Buffy',
    jacket: 0xf43f5e,
    stripe: 0xfde047,
    helmet: 0xfb7185,
    bikePrimary: 0xf8fafc,
    bikeSecondary: 0xf43f5e,
    accent: 0xfde047,
    weapon: 'fists',
    skill: 0.85,
    aggression: 0.65,
  }),
  Object.freeze({
    id: 'jim',
    name: 'Jim',
    jacket: 0x047857,
    stripe: 0xfbbf24,
    helmet: 0x10b981,
    bikePrimary: 0x065f46,
    bikeSecondary: 0xfbbf24,
    accent: 0xfde047,
    weapon: 'crowbar',
    skill: 0.96,
    aggression: 0.88,
  }),
]);

export const OFFICER_OLEARY = Object.freeze({
  id: 'officer-oleary',
  name: "Officer O'Leary",
  isCop: true,
  jacket: 0x172554,
  stripe: 0xfacc15,
  helmet: 0x1e3a8a,
  bikePrimary: 0x0f172a,
  bikeSecondary: 0xf8fafc,
  accent: 0x2563eb,
  weapon: 'club',
  skill: 0.99,
  aggression: 0.95,
});

function createSafeGlowTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.32, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.68, 'rgba(255,255,255,0.2)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createSafePlateTexture(text, bg = '#f8fafc', fg = '#0f172a', accent = '#ea580c') {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([240, 235, 220, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  return createLicensePlateTexture(text, bg, fg, accent);
}

function createMhsFairingDecalTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([215, 38, 38, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 256, 128);
  grad.addColorStop(0, '#991b1b');
  grad.addColorStop(0.55, '#dc2626');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(0, 96);
  ctx.lineTo(256, 74);
  ctx.lineTo(256, 94);
  ctx.lineTo(0, 114);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(0, 112);
  ctx.lineTo(256, 92);
  ctx.lineTo(256, 100);
  ctx.lineTo(0, 120);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 8;
  ctx.fillText('MHS', 124, 48);

  ctx.shadowBlur = 0;
  ctx.fillStyle = '#bae6fd';
  ctx.font = '800 18px Inter, system-ui, sans-serif';
  ctx.fillText('VIPER GT · NITRO', 128, 86);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPoliceBadgeTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([20, 42, 96, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 26, 256, 76);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 96, 256, 10);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 38px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CHP POLICE', 128, 60);
  ctx.fillStyle = '#ca8a04';
  ctx.font = '800 15px Inter, system-ui, sans-serif';
  ctx.fillText("OFFICER O'LEARY", 128, 88);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBikePbrLibrary() {
  const texSize = HAS_DOM ? 256 : 32;
  const clearcoat = createGaussianSobelPBR({
    preset: 'clearcoat-paint',
    size: texSize,
    repeatX: 2,
    repeatY: 2,
    seed: 3801,
  });
  const chrome = createGaussianSobelPBR({
    preset: 'chrome-metal',
    size: texSize,
    repeatX: 2,
    repeatY: 2,
    seed: 3802,
  });
  const rubber = createGaussianSobelPBR({
    preset: 'rubber-tire',
    size: texSize,
    repeatX: 2,
    repeatY: 6,
    seed: 3803,
  });
  const carbon = createGaussianSobelPBR({
    preset: 'carbon-weave',
    size: texSize,
    repeatX: 3,
    repeatY: 3,
    seed: 3804,
  });
  const leather = createGaussianSobelPBR({
    preset: 'plush-fabric',
    size: texSize,
    repeatX: 3,
    repeatY: 3,
    normalStrength: 0.95,
    seed: 3805,
  });
  const glowTex = createSafeGlowTexture();
  const mhsDecalTex = createMhsFairingDecalTexture();
  const policeDecalTex = createPoliceBadgeTexture();

  const pbrSets = [clearcoat, chrome, rubber, carbon, leather];

  return {
    clearcoat,
    chrome,
    rubber,
    carbon,
    leather,
    glowTex,
    mhsDecalTex,
    policeDecalTex,
    pbrSets,
    dispose() {
      for (let i = 0; i < pbrSets.length; i += 1) pbrSets[i].dispose();
      glowTex.dispose();
      mhsDecalTex.dispose();
      policeDecalTex.dispose();
    },
  };
}

function capturePbrSources(object3d) {
  object3d.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (let i = 0; i < mats.length; i += 1) {
      const m = mats[i];
      if (!m || !m.userData || m.userData._pbrSource) continue;
      if (m.normalMap || m.roughnessMap || m.metalnessMap) {
        m.userData._pbrSource = {
          normalMap: m.normalMap || null,
          roughnessMap: m.roughnessMap || null,
          metalnessMap: m.metalnessMap || null,
        };
      }
    }
  });
}

function buildSculptedFairingGeo(heightScale = 1.0) {
  const shape = new THREE.Shape();
  shape.moveTo(-0.48, -0.15 * heightScale);
  shape.quadraticCurveTo(-0.45, 0.16 * heightScale, -0.14, 0.24 * heightScale);
  shape.lineTo(0.3, 0.2 * heightScale);
  shape.quadraticCurveTo(0.47, 0.08 * heightScale, 0.44, -0.12 * heightScale);
  shape.quadraticCurveTo(0.06, -0.23 * heightScale, -0.48, -0.15 * heightScale);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.052,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.026,
    bevelThickness: 0.026,
  });
  geo.center();
  geo.rotateY(Math.PI * 0.5);
  return geo;
}

function buildWeaponMeshes(isCop) {
  const holder = new THREE.Group();
  holder.name = 'held-weapons';

  const metalMat = createPhysicalAutoMaterial({
    kind: 'chrome',
    color: 0xffffff,
    metalness: 0.9,
    roughness: 0.2,
  });
  metalMat.vertexColors = true;

  const chainParts = [];
  for (let i = 0; i < 8; i += 1) {
    chainParts.push(
      colorizeGeo(
        bakeTransform(
          new THREE.TorusGeometry(0.052, 0.014, 6, 10),
          [0, -0.06 - i * 0.078, 0],
          [0, (i % 2) * Math.PI * 0.5, 0]
        ),
        0xe2e8f0
      )
    );
  }
  chainParts.push(colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.07, 0.085, 0.045), [0, -0.71, 0]), 0xd4dde8));
  const chainGroup = new THREE.Mesh(mergeBikeGeos(chainParts, true), metalMat);
  chainGroup.name = 'weapon-chain';
  chainGroup.visible = false;

  const crowParts = [
    colorizeGeo(bakeTransform(new THREE.CylinderGeometry(0.021, 0.023, 0.68, 8), [0, 0.24, 0]), 0xc81e1e),
    colorizeGeo(
      bakeTransform(new THREE.TorusGeometry(0.072, 0.019, 7, 10, Math.PI * 1.18), [0, 0.59, 0.052], [0, Math.PI * 0.5, 0]),
      0xe2e8f0
    ),
    colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.048, 0.09, 0.014), [0, -0.12, 0]), 0xe2e8f0),
  ];
  const crowbarGroup = new THREE.Mesh(mergeBikeGeos(crowParts, true), metalMat);
  crowbarGroup.name = 'weapon-crowbar';
  crowbarGroup.visible = false;

  const clubParts = [
    colorizeGeo(
      bakeTransform(new THREE.CylinderGeometry(isCop ? 0.029 : 0.044, 0.022, 0.64, 8), [0, 0.25, 0]),
      isCop ? 0x202733 : 0x8b4a1e
    ),
    colorizeGeo(bakeTransform(new THREE.CylinderGeometry(0.026, 0.025, 0.16, 8), [0, -0.02, 0]), 0xcbd5e1),
  ];
  if (isCop) {
    clubParts.push(
      colorizeGeo(
        bakeTransform(new THREE.CylinderGeometry(0.018, 0.018, 0.15, 8), [0, 0.08, 0.075], [Math.PI * 0.5, 0, 0]),
        0x202733
      )
    );
  }
  const clubGroup = new THREE.Mesh(mergeBikeGeos(clubParts, true), metalMat);
  clubGroup.name = 'weapon-club';
  clubGroup.visible = false;

  holder.add(chainGroup, crowbarGroup, clubGroup);
  return { holder, chainGroup, crowbarGroup, clubGroup };
}

function attachCopHelmetBadge(headGroup) {
  const badgeMat = createPhysicalAutoMaterial({
    kind: 'chrome',
    color: 0xfacc15,
    metalness: 0.94,
    roughness: 0.16,
  });
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.016, 7), badgeMat);
  badge.rotation.x = Math.PI * 0.5;
  badge.position.set(0, 0.165, -0.132);
  headGroup.add(badge);
}

export function createOutlawMotorcycle(opts = {}, pbrLib) {
  const lib = pbrLib || createBikePbrLibrary();
  const ownsLib = !pbrLib;
  const spec = opts.spec || OUTLAW_BIKE_MAP[opts.bikeId] || OUTLAW_BIKES[0];
  const isPlayer = Boolean(opts.isPlayer);
  const isCop = Boolean(opts.isCop || (opts.rider && opts.rider.isCop));
  const isHero = isPlayer || isCop;
  const riderCfg = opts.rider || {
    name: isPlayer ? 'Shihab' : 'Outlaw',
    jacket: isPlayer ? 0x16181f : spec.primary,
    stripe: isPlayer ? 0xf97316 : spec.secondary,
    helmet: isPlayer ? spec.primary : spec.accent,
    isCop,
  };

  const primaryHex = opts.primary !== undefined ? opts.primary : spec.primary;
  const secondaryHex = opts.secondary !== undefined ? opts.secondary : spec.secondary;
  const accentHex = opts.accent !== undefined ? opts.accent : spec.accent;
  const frameHex = spec.frame || 0x262932;
  const rimHex = opts.rim !== undefined ? opts.rim : spec.rim || 0xd4dae3;

  const root = new THREE.Group();
  root.name = `outlaw-bike-${opts.id || spec.id}`;
  root.rotation.order = 'YXZ';

  const bikeTiltGroup = new THREE.Group();
  bikeTiltGroup.name = 'bike-chassis-rig';
  root.add(bikeTiltGroup);

  const isMatteFighter = spec.id === 'diablo-750';
  const clearcoatMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: 0xffffff,
    clearcoat: isMatteFighter ? 0.55 : 1.0,
    clearcoatRoughness: isMatteFighter ? 0.24 : 0.068,
    metalness: isMatteFighter ? 0.42 : 0.64,
    roughness: isMatteFighter ? 0.36 : 0.22,
    envMapIntensity: 1.55,
  });
  clearcoatMat.vertexColors = true;

  const chromeMat = createPhysicalAutoMaterial({
    kind: 'chrome',
    color: 0xffffff,
    metalness: 0.94,
    roughness: 0.16,
    envMapIntensity: 1.75,
  });
  chromeMat.vertexColors = true;

  const carbonMat = createPhysicalAutoMaterial({
    kind: 'carbon',
    color: 0xffffff,
    roughness: 0.42,
    metalness: 0.3,
    clearcoat: 0.4,
  });
  carbonMat.vertexColors = true;

  const seatMat = createPhysicalAutoMaterial({
    kind: 'leather',
    color: 0x15171d,
    roughness: 0.72,
  });
  const screenMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: isCop ? 0x1c3552 : 0x0a1320,
    roughness: 0.03,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.25,
    opacity: isCop ? 0.54 : 0.72,
    side: THREE.DoubleSide,
  });

  const wheelRadius = 0.34;
  const frontZ = -0.78;
  const rearZ = 0.76;
  const useSlicks = spec.fairingStyle === 'hyper' || spec.fairingStyle === 'super';
  const spokeCount = spec.fairingStyle === 'hyper' ? 6 : 5;
  const caliperHex = isCop ? 0x1d4ed8 : 0xcc1f24;

  const rearSwingarmGroup = new THREE.Group();
  rearSwingarmGroup.position.set(0, wheelRadius, rearZ);
  bikeTiltGroup.add(rearSwingarmGroup);

  const rearWheelAsm = isHero
    ? createDetailedWheelAssembly({
        radius: wheelRadius,
        width: 0.22,
        spokes: spokeCount,
        tireStyle: useSlicks ? 'slick' : 'street',
        rimColor: rimHex,
        caliperColor: caliperHex,
        hasRotor: true,
        side: 'right',
      })
    : createBatchedSingleMeshWheel(wheelRadius, 0.22, spokeCount, rimHex, 'right');
  const rearWheel = rearWheelAsm.wheelGroup;
  rearSwingarmGroup.add(rearWheel);

  const rearHuggerGeo = new THREE.TorusGeometry(wheelRadius + 0.03, 0.048, 7, 12, Math.PI * 0.42);
  bakeTransform(rearHuggerGeo, [0, 0, 0], [0, Math.PI * 0.5, Math.PI * 0.56], [1, 1, 2.35]);
  const swingFrameMesh = new THREE.Mesh(
    mergeBikeGeos(
      [
        colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.056, 0.088, 0.62), [-0.15, 0.015, -0.28]), frameHex),
        colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.056, 0.088, 0.62), [0.15, 0.015, -0.28]), frameHex),
        colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.32, 0.075, 0.16), [0, 0.05, -0.5]), frameHex),
        colorizeGeo(rearHuggerGeo, 0x303642),
        colorizeGeo(bakeTransform(new THREE.CylinderGeometry(0.14, 0.14, 0.016, 14), [-0.135, 0, 0], [0, 0, Math.PI * 0.5]), 0xb8c4d4),
      ],
      true
    ),
    carbonMat
  );
  rearSwingarmGroup.add(swingFrameMesh);

  const chassisGroup = new THREE.Group();
  bikeTiltGroup.add(chassisGroup);

  const clearcoatParts = [];
  const chromeParts = [];
  const carbonParts = [];

  chromeParts.push(
    colorizeGeo(bakeTransform(new THREE.CylinderGeometry(0.175, 0.195, 0.44, 12), [0, 0.43, 0.04], [0, 0, Math.PI * 0.5]), 0x525968),
    colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.38, 0.24, 0.28), [0, 0.59, -0.06], [0.28, 0, 0]), 0x525968),
    colorizeGeo(bakeTransform(new THREE.CylinderGeometry(0.135, 0.145, 0.055, 14), [0.225, 0.42, 0.06], [0, 0, Math.PI * 0.5]), 0xeaf0f6),
    colorizeGeo(bakeTransform(new THREE.CylinderGeometry(0.135, 0.145, 0.055, 14), [-0.225, 0.42, 0.02], [0, 0, Math.PI * 0.5]), 0xeaf0f6),
    colorizeGeo(bakeTransform(new THREE.CylinderGeometry(0.048, 0.052, 0.02, 10), [0, 0.99, -0.22], [0.15, 0, 0]), 0xeaf0f6)
  );

  for (let fin = 0; fin < 4; fin += 1) {
    chromeParts.push(
      colorizeGeo(
        bakeTransform(
          new THREE.BoxGeometry(0.41, 0.016, 0.31),
          [0, 0.52 + fin * 0.048, -0.06 - fin * 0.014],
          [0.28, 0, 0]
        ),
        0xd8e0ea
      )
    );
  }

  for (const hx of [-0.09, 0.09]) {
    const headerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(hx, 0.56, -0.2),
      new THREE.Vector3(hx * 1.15, 0.32, -0.26),
      new THREE.Vector3(hx * 1.35, 0.24, 0.06),
      new THREE.Vector3(hx * 2.1, 0.32, 0.34),
    ]);
    chromeParts.push(colorizeGeo(new THREE.TubeGeometry(headerCurve, 8, 0.026, 6, false), 0xdce4ee));
  }

  carbonParts.push(
    colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.052, 0.095, 0.88), [-0.185, 0.72, -0.14], [-0.28, 0, 0]), frameHex),
    colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.052, 0.095, 0.88), [0.185, 0.72, -0.14], [-0.28, 0, 0]), frameHex),
    colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.34, 0.26, 0.055), [0, 0.54, -0.36], [0.22, 0, 0]), 0x2a303b),
    colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.16, 0.06, 0.14), [0, 0.74, -0.92]), 0x22262e),
    colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.18, 0.065, 0.08), [0, 0.95, -0.58], [-0.55, 0, 0]), 0x22262e)
  );

  const fairingHalfX = spec.fairingStyle === 'fighter' ? 0.21 : 0.248;
  const fairingScaleY = spec.fairingStyle === 'fighter' ? 0.78 : 1.06;
  clearcoatParts.push(
    colorizeGeo(bakeTransform(new THREE.CylinderGeometry(0.046, 0.046, 0.28, 8), [0, 0.54, 0.32], [-0.52, 0, 0]), accentHex),
    colorizeGeo(bakeTransform(new THREE.CylinderGeometry(0.18, 0.125, 0.82, 12), [0, 0.27, -0.06], [Math.PI * 0.5, 0, 0], [1.2, 1.0, 0.62]), secondaryHex),
    colorizeGeo(bakeTransform(new THREE.SphereGeometry(0.269, 12, 10), [0, 0.86, -0.14], [0.12, 0, 0], [0.26, 0.58, 1.44]), secondaryHex),
    colorizeGeo(bakeTransform(new THREE.SphereGeometry(0.265, 14, 10), [0, 0.85, -0.14], [0.12, 0, 0], [0.88, 0.58, 1.5]), primaryHex),
    colorizeGeo(bakeTransform(new THREE.ConeGeometry(0.215, 0.76, 12), [0, 0.89, 0.76], [Math.PI * 0.5 + 0.24, 0, 0], [1.02, 1.0, 0.58]), primaryHex),
    colorizeGeo(bakeTransform(buildSculptedFairingGeo(fairingScaleY), [-fairingHalfX, 0.59, -0.28], [0, 0.09, 0]), primaryHex),
    colorizeGeo(bakeTransform(buildSculptedFairingGeo(fairingScaleY), [fairingHalfX, 0.59, -0.28], [0, -0.09, 0]), primaryHex),
    colorizeGeo(bakeTransform(new THREE.SphereGeometry(0.245, 14, 10), [0, 0.85, -0.66], [0.26, 0, 0], [0.96, 0.72, 1.42]), primaryHex)
  );

  carbonParts.push(
    colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.03, 0.11, 0.26), [-fairingHalfX - 0.032, 0.56, -0.18], [0, 0.09, 0]), 0x262b34),
    colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.03, 0.11, 0.26), [fairingHalfX + 0.032, 0.56, -0.18], [0, -0.09, 0]), 0x262b34)
  );

  for (const side of [-1, 1]) {
    carbonParts.push(
      colorizeGeo(bakeTransform(new THREE.CylinderGeometry(0.008, 0.01, 0.16, 6), [side * 0.24, 1.03, -0.66], [0, 0, side * -0.78]), 0x242932)
    );
    clearcoatParts.push(
      colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.095, 0.048, 0.04), [side * 0.31, 1.08, -0.65]), primaryHex)
    );

    const midPipe = new THREE.CylinderGeometry(0.032, 0.026, 0.34, 8);
    midPipe.rotateX(Math.PI * 0.5);
    chromeParts.push(colorizeGeo(bakeTransform(midPipe, [side * 0.23, 0.36, 0.24], [0.24, side * 0.08, 0]), 0xc8d2de));

    const canister = new THREE.CylinderGeometry(0.056, 0.042, 0.58, 12);
    canister.rotateX(Math.PI * 0.5);
    bakeTransform(canister, [side * 0.258, 0.47, 0.62], [0.25, side * 0.05, 0]);
    if (useSlicks) carbonParts.push(colorizeGeo(canister, 0x232833));
    else chromeParts.push(colorizeGeo(canister, 0x5c6678));

    const clampBand = new THREE.CylinderGeometry(0.055, 0.052, 0.05, 12);
    clampBand.rotateX(Math.PI * 0.5);
    chromeParts.push(colorizeGeo(bakeTransform(clampBand, [side * 0.258, 0.47, 0.62], [0.25, side * 0.05, 0]), 0xdce4ee));

    const tipCollar = new THREE.CylinderGeometry(0.042, 0.056, 0.11, 10);
    tipCollar.rotateX(Math.PI * 0.5);
    chromeParts.push(colorizeGeo(bakeTransform(tipCollar, [side * 0.273, 0.552, 0.94], [0.25, side * 0.05, 0]), 0x4174b0));

    const bore = new THREE.CylinderGeometry(0.031, 0.031, 0.05, 8);
    bore.rotateX(Math.PI * 0.5);
    carbonParts.push(colorizeGeo(bakeTransform(bore, [side * 0.276, 0.564, 0.985], [0.25, side * 0.05, 0]), 0x050608));

    if (spec.hasNitroThrusters) {
      clearcoatParts.push(
        colorizeGeo(bakeTransform(new THREE.CylinderGeometry(0.058, 0.058, 0.44, 10), [side * 0.26, 0.68, 0.62], [Math.PI * 0.5 + 0.22, 0, 0]), 0x0284c7)
      );
      chromeParts.push(
        colorizeGeo(bakeTransform(new THREE.CylinderGeometry(0.052, 0.068, 0.12, 8), [side * 0.26, 0.73, 0.86], [Math.PI * 0.5 + 0.22, 0, 0]), 0xe2e8f0)
      );
    }
  }

  let policeRig = null;
  if (isCop) {
    clearcoatParts.push(
      colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.18, 0.28, 0.44), [-0.32, 0.62, 0.62]), secondaryHex),
      colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.18, 0.28, 0.44), [0.32, 0.62, 0.62]), secondaryHex)
    );
    chromeParts.push(
      colorizeGeo(bakeTransform(new THREE.TorusGeometry(0.14, 0.018, 6, 10, Math.PI), [-0.28, 0.42, -0.18], [0, Math.PI * 0.5, 0]), 0xeaf0f6),
      colorizeGeo(bakeTransform(new THREE.TorusGeometry(0.14, 0.018, 6, 10, Math.PI), [0.28, 0.42, -0.18], [0, Math.PI * 0.5, 0]), 0xeaf0f6),
      colorizeGeo(bakeTransform(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 8), [0, 1.15, 0.96]), 0xeaf0f6)
    );
    carbonParts.push(colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.46, 0.06, 0.1), [0, 1.44, 0.96]), frameHex));

    const redBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xff2233,
      emissive: 0xff1e2d,
      emissiveIntensity: 3.6,
      roughness: 0.15,
    });
    const blueBeaconMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x2563eb,
      emissiveIntensity: 3.6,
      roughness: 0.15,
    });
    const redDome = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), redBeaconMat);
    redDome.position.set(-0.16, 1.48, 0.96);
    const blueDome = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), blueBeaconMat);
    blueDome.position.set(0.16, 1.48, 0.96);
    chassisGroup.add(redDome, blueDome);

    const redHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: lib.glowTex,
        color: 0xff2b3d,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    redHalo.position.copy(redDome.position);
    redHalo.scale.set(1.25, 1.25, 1);

    const blueHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: lib.glowTex,
        color: 0x388bff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    blueHalo.position.copy(blueDome.position);
    blueHalo.scale.set(1.25, 1.25, 1);

    const strobeConeGeo = new THREE.ConeGeometry(1.15, 5.2, 10, 1, true);
    strobeConeGeo.translate(0, -2.6, 0);
    strobeConeGeo.rotateX(Math.PI * 0.5);
    const redConeMat = new THREE.MeshBasicMaterial({
      color: 0xff2a3a,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const blueConeMat = new THREE.MeshBasicMaterial({
      color: 0x2563eb,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const redCone = new THREE.Mesh(strobeConeGeo, redConeMat);
    redCone.position.copy(redDome.position);
    redCone.rotation.set(0.18, -0.4, 0);
    const blueCone = new THREE.Mesh(strobeConeGeo, blueConeMat);
    blueCone.position.copy(blueDome.position);
    blueCone.rotation.set(0.18, 0.4, 0);

    chassisGroup.add(redHalo, blueHalo, redCone, blueCone);
    policeRig = {
      redBeaconMat,
      blueBeaconMat,
      redHalo,
      blueHalo,
      redCone,
      blueCone,
      phase: 0,
    };
  }

  if (!isHero) {
    carbonParts.push(
      colorizeGeo(
        bakeTransform(new THREE.CylinderGeometry(0.145, 0.165, 0.56, 10), [0, 0.75, 0.34], [Math.PI * 0.5 - 0.1, 0, 0], [1.18, 1.0, 0.42]),
        0x15171d
      )
    );
  }

  const clearcoatMesh = new THREE.Mesh(mergeBikeGeos(clearcoatParts, true), clearcoatMat);
  clearcoatMesh.receiveShadow = true;
  const chromeMesh = new THREE.Mesh(mergeBikeGeos(chromeParts, true), chromeMat);
  const carbonMesh = new THREE.Mesh(mergeBikeGeos(carbonParts, true), carbonMat);
  chassisGroup.add(clearcoatMesh, chromeMesh, carbonMesh);

  if (isHero) {
    const seat = new THREE.Mesh(
      bakeTransform(new THREE.CylinderGeometry(0.145, 0.165, 0.56, 10), [0, 0.75, 0.34], [Math.PI * 0.5 - 0.1, 0, 0], [1.18, 1.0, 0.42]),
      seatMat
    );
    chassisGroup.add(seat);
  }

  const sideDecalTex = spec.hasMhsDecal
    ? lib.mhsDecalTex
    : isCop
      ? lib.policeDecalTex
      : null;
  if (sideDecalTex) {
    const decalMat = createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0xffffff,
      map: sideDecalTex,
      roughness: 0.22,
      metalness: 0.28,
      clearcoat: 0.9,
    });
    const decalMerged = mergeBikeGeos(
      [
        bakeTransform(new THREE.PlaneGeometry(0.62, 0.26), [-fairingHalfX - 0.056, 0.62, -0.26], [0, -Math.PI * 0.5 + 0.09, 0]),
        bakeTransform(new THREE.PlaneGeometry(0.62, 0.26), [fairingHalfX + 0.056, 0.62, -0.26], [0, Math.PI * 0.5 - 0.09, 0]),
      ],
      true
    );
    chassisGroup.add(new THREE.Mesh(decalMerged, decalMat));
  }

  const windscreen = new THREE.Mesh(
    new THREE.SphereGeometry(0.215, 14, 10, 0, Math.PI, 0, Math.PI * 0.6),
    screenMat
  );
  windscreen.rotation.set(-0.62, Math.PI * 0.5, 0);
  windscreen.scale.set(1.26, isCop ? 1.56 : 0.94, 0.94);
  windscreen.position.set(0, isCop ? 1.05 : 0.98, -0.64);
  chassisGroup.add(windscreen);

  const nitroFlames = [];
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameCoreMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameGeo = new THREE.ConeGeometry(0.075, 0.72, 8);
  flameGeo.rotateX(Math.PI * 0.5);
  flameGeo.translate(0, 0, 0.36);

  for (const side of [-1, 1]) {
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(side * 0.26, spec.hasNitroThrusters ? 0.73 : 0.54, 0.98);
    flame.visible = false;
    const core = new THREE.Mesh(flameGeo, flameCoreMat);
    core.scale.set(0.52, 0.52, 0.65);
    flame.add(core);
    chassisGroup.add(flame);
    nitroFlames.push(flame);
  }

  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xff1e2d,
    emissiveIntensity: 1.5,
    roughness: 0.16,
  });
  let plateTex = null;

  if (isHero) {
    const headlampMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e0,
      emissive: 0xffe4a0,
      emissiveIntensity: 2.2,
      roughness: 0.08,
    });
    const headlamps = new THREE.Mesh(
      mergeBikeGeos(
        [
          bakeTransform(new THREE.SphereGeometry(0.068, 8, 8), [-0.082, 0.84, -0.94], null, [1.3, 0.72, 0.5]),
          bakeTransform(new THREE.SphereGeometry(0.068, 8, 8), [0.082, 0.84, -0.94], null, [1.3, 0.72, 0.5]),
        ],
        true
      ),
      headlampMat
    );
    const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.072, 0.06), tailMat);
    tailLight.position.set(0, 0.87, 1.04);

    plateTex = createSafePlateTexture(
      isCop ? 'CHP 911' : spec.plateText || 'OUTLAW',
      isCop ? '#f8fafc' : '#fef3c7',
      '#0f172a',
      isCop ? '#1d4ed8' : '#ea580c'
    );
    const plateMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.11),
      new THREE.MeshBasicMaterial({ map: plateTex })
    );
    plateMesh.position.set(0, 0.69, 1.02);
    plateMesh.rotation.x = -0.25;
    chassisGroup.add(headlamps, tailLight, plateMesh);
  } else {
    const rivalLampsMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      emissive: 0xffffff,
      emissiveIntensity: 1.4,
      roughness: 0.12,
    });
    const rivalLamps = new THREE.Mesh(
      mergeBikeGeos(
        [
          colorizeGeo(bakeTransform(new THREE.SphereGeometry(0.068, 8, 6), [-0.082, 0.84, -0.94], null, [1.3, 0.72, 0.5]), 0xffeeb8),
          colorizeGeo(bakeTransform(new THREE.SphereGeometry(0.068, 8, 6), [0.082, 0.84, -0.94], null, [1.3, 0.72, 0.5]), 0xffeeb8),
          colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.22, 0.072, 0.06), [0, 0.87, 1.04]), 0xff2233),
        ],
        true
      ),
      rivalLampsMat
    );
    chassisGroup.add(rivalLamps);
  }

  const frontForkGroup = new THREE.Group();
  frontForkGroup.position.set(0, 0.92, -0.58);
  bikeTiltGroup.add(frontForkGroup);

  const forkMetalParts = [
    colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.34, 0.036, 0.11), [0, 0.02, -0.02]), 0xe2e8f0),
    colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.34, 0.042, 0.11), [0, -0.18, -0.09]), 0xe2e8f0),
  ];
  const forkGripParts = [];
  const forkOuterHex = spec.forkColor || 0xd4a437;

  for (const side of [-1, 1]) {
    forkMetalParts.push(
      colorizeGeo(bakeTransform(new THREE.CylinderGeometry(0.035, 0.032, 0.34, 8), [side * 0.138, -0.14, -0.06], [0.35, 0, 0]), forkOuterHex),
      colorizeGeo(bakeTransform(new THREE.CylinderGeometry(0.024, 0.024, 0.36, 8), [side * 0.138, -0.4, -0.155], [0.35, 0, 0]), 0xf4f8fc)
    );
    const barGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.36, 6);
    barGeo.rotateZ(Math.PI * 0.5);
    forkMetalParts.push(
      colorizeGeo(bakeTransform(barGeo, [side * 0.22, 0.045, 0.03], [0, side * -0.16, 0]), 0xdce4ee),
      colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.13, 0.012, 0.022), [side * 0.32, 0.04, -0.005]), 0xdce4ee)
    );
    const gripGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.14, 6);
    gripGeo.rotateZ(Math.PI * 0.5);
    if (isHero) {
      forkGripParts.push(bakeTransform(gripGeo, [side * 0.35, 0.045, 0.052], [0, side * -0.16, 0]));
    } else {
      forkMetalParts.push(colorizeGeo(bakeTransform(gripGeo, [side * 0.35, 0.045, 0.052], [0, side * -0.16, 0]), 0x16181e));
    }
  }

  frontForkGroup.add(new THREE.Mesh(mergeBikeGeos(forkMetalParts, true), chromeMat));
  if (forkGripParts.length > 0) {
    frontForkGroup.add(new THREE.Mesh(mergeBikeGeos(forkGripParts, true), seatMat));
  }

  const frontWheelPivot = new THREE.Group();
  frontWheelPivot.position.set(0, wheelRadius - 0.92, frontZ + 0.58);
  frontForkGroup.add(frontWheelPivot);

  const frontWheelAsm = isHero
    ? createDetailedWheelAssembly({
        radius: wheelRadius,
        width: 0.17,
        spokes: spokeCount,
        tireStyle: useSlicks ? 'slick' : 'street',
        rimColor: rimHex,
        caliperColor: caliperHex,
        hasRotor: true,
        side: 'right',
      })
    : createBatchedSingleMeshWheel(wheelRadius, 0.17, spokeCount, rimHex, 'right');
  const frontWheel = frontWheelAsm.wheelGroup;
  frontWheelPivot.add(frontWheel);

  const frontFenderGeo = new THREE.TorusGeometry(wheelRadius + 0.024, 0.044, 7, 14, Math.PI * 0.55);
  bakeTransform(frontFenderGeo, [0, 0, 0], [0, Math.PI * 0.5, Math.PI * 0.22], [1, 1, 2.15]);
  const frontFender = new THREE.Mesh(colorizeGeo(frontFenderGeo, primaryHex), clearcoatMat);
  frontWheelPivot.add(frontFender);

  let duskMode = false;
  const getBaseHeadlightIntensity = () =>
    duskMode
      ? isPlayer
        ? 0.34
        : isCop
          ? 0.3
          : 0.16
      : isPlayer
        ? 0.06
        : isCop
          ? 0.12
          : 0.04;

  const headlightRig = createVolumetricHeadlightRig({
    single: true,
    height: 0.8,
    z: -0.96,
    pitch: -0.14,
    length: isPlayer ? 8.5 : 7.0,
    farRadius: isPlayer ? 0.85 : 0.72,
    spillFarWidth: isPlayer ? 1.5 : 1.15,
    color: isCop ? 0xdbeafe : 0xffe8b0,
    coreColor: 0xfff8dc,
    spillColor: isCop ? 0xbae6fd : 0xffe4a0,
    intensity: getBaseHeadlightIntensity(),
  });
  if (!isHero) headlightRig.group.visible = false;
  chassisGroup.add(headlightRig.group);

  const contactAo = isHero
    ? createGroundedContactAo({
        motorcycle: true,
        wheels: 2,
        width: 1.06,
        length: 2.52,
        wheelBase: rearZ - frontZ,
        tireWidth: 0.36,
        tireLength: 0.82,
        opacity: 0.88,
        tireOpacity: 0.92,
        groundOffset: 0.032,
      })
    : createCompactContactAo(1.12, 2.55, 0.84, 0.032);
  root.add(contactAo.group);

  const riderRigOpts = {
    style: 'outlaw',
    suitColor: riderCfg.jacket,
    accentColor: riderCfg.stripe,
    helmetColor: riderCfg.helmet,
    visorColor: 0x070d16,
    bootColor: 0x12141a,
    gloveColor: 0x14161c,
    number: isPlayer ? '01' : isCop ? '911' : '',
  };

  const riderRig = createPhotorealRiderRig(riderRigOpts);
  riderRig.group.position.set(0, 0.8, 0.24);
  chassisGroup.add(riderRig.group);
  if (isCop) attachCopHelmetBadge(riderRig.headGroup);

  const rightWeapons = buildWeaponMeshes(isCop);
  rightWeapons.holder.position.set(0, -0.265, -0.012);
  riderRig.rightArm.elbowPivot.add(rightWeapons.holder);

  const leftWeapons = buildWeaponMeshes(isCop);
  leftWeapons.holder.position.set(0, -0.265, -0.012);
  riderRig.leftArm.elbowPivot.add(leftWeapons.holder);

  const rider = {
    group: riderRig.group,
    rig: riderRig,
    torsoPivot: riderRig.torsoGroup,
    headPivot: riderRig.headGroup,
    leftArm: riderRig.leftArm,
    rightArm: riderRig.rightArm,
    leftLeg: riderRig.leftLeg,
    rightLeg: riderRig.rightLeg,
    leftWeapons,
    rightWeapons,
  };

  const runnerRig = createPhotorealRiderRig(riderRigOpts);
  runnerRig.group.name = 'sprint-back-rider';
  runnerRig.group.visible = false;
  runnerRig.pelvisGroup.position.set(0, 0.84, 0);
  if (isCop) attachCopHelmetBadge(runnerRig.headGroup);
  const runBackMesh = runnerRig.group;

  const shadowCasters = [clearcoatMesh];
  if (frontWheelAsm.tireMesh) shadowCasters.push(frontWheelAsm.tireMesh);
  else if (frontWheelAsm.spinGroup) shadowCasters.push(frontWheelAsm.spinGroup);
  if (rearWheelAsm.tireMesh) shadowCasters.push(rearWheelAsm.tireMesh);
  else if (rearWheelAsm.spinGroup) shadowCasters.push(rearWheelAsm.spinGroup);

  root.traverse((obj) => {
    if (obj.isMesh) obj.castShadow = false;
  });
  riderRig.torsoGroup.traverse((obj) => {
    if (obj.isMesh && (obj.name === 'rider-helmet' || obj.parent === riderRig.torsoGroup)) {
      shadowCasters.push(obj);
    }
  });
  if (riderRig.helmetMesh && !shadowCasters.includes(riderRig.helmetMesh)) {
    shadowCasters.push(riderRig.helmetMesh);
  }

  let shadowCastActive = isPlayer;
  function setShadowCastEnabled(on) {
    const next = Boolean(on);
    if (next === shadowCastActive) return;
    shadowCastActive = next;
    for (let i = 0; i < shadowCasters.length; i += 1) {
      shadowCasters[i].castShadow = next;
    }
  }
  for (let i = 0; i < shadowCasters.length; i += 1) {
    shadowCasters[i].castShadow = shadowCastActive;
  }

  capturePbrSources(root);
  capturePbrSources(runBackMesh);

  let currentWeapon = riderCfg.weapon || 'fists';
  let volumetricEnabled = true;
  let wheelSpinAngle = 0;

  function applyWeaponVisibility(weapon, side) {
    const w = weapon || 'fists';
    const showRight = side >= 0;
    const showLeft = side < 0;
    rightWeapons.chainGroup.visible = showRight && w === 'chain';
    rightWeapons.crowbarGroup.visible = showRight && w === 'crowbar';
    rightWeapons.clubGroup.visible = showRight && w === 'club';
    leftWeapons.chainGroup.visible = showLeft && w === 'chain';
    leftWeapons.crowbarGroup.visible = showLeft && w === 'crowbar';
    leftWeapons.clubGroup.visible = showLeft && w === 'club';
  }
  applyWeaponVisibility(currentWeapon, 1);

  const _wFront = new THREE.Vector3();
  const _wRear = new THREE.Vector3();

  function getWheelContactPoints(out) {
    root.updateMatrixWorld();
    _wFront.set(0, 0.03, frontZ).applyMatrix4(root.matrixWorld);
    _wRear.set(0, 0.03, rearZ).applyMatrix4(root.matrixWorld);
    if (Array.isArray(out) && out.length >= 2) {
      out[0].x = _wFront.x;
      out[0].y = _wFront.y;
      out[0].z = _wFront.z;
      out[1].x = _wRear.x;
      out[1].y = _wRear.y;
      out[1].z = _wRear.z;
      return out;
    }
    return [
      { x: _wFront.x, y: _wFront.y, z: _wFront.z },
      { x: _wRear.x, y: _wRear.y, z: _wRear.z },
    ];
  }

  function setWeapon(weapon) {
    currentWeapon = weapon || 'fists';
    applyWeaponVisibility(currentWeapon, 1);
  }

  function updateVisuals(state = {}, dt = 0.016) {
    const cdt = clamp(Number(dt) || 0.016, 0, 0.06);
    const speedMps = Number(state.speedMps) || 0;
    const steerAngle = clamp(Number(state.steerAngle) || 0, -0.55, 0.55);
    const leanRoll = Number(state.leanRoll) || 0;
    const suspPitch = Number(state.suspPitch) || 0;
    const suspHeave = clamp(Number(state.suspHeave) || 0, -0.22, 0.25);
    const frontComp = clamp(Number(state.frontComp) || 0, -0.14, 0.18);
    const rearComp = clamp(Number(state.rearComp) || 0, -0.14, 0.18);
    const groundY = Number.isFinite(state.groundY) ? state.groundY : root.position.y;
    const braking = Boolean(state.braking);
    const nitroActive = Boolean(state.nitroActive);
    const wipedOut = Boolean(state.wipedOut);
    const bikeTipRoll = Number(state.bikeTipRoll) || 0;

    if (state.weapon !== undefined && state.weapon !== currentWeapon) {
      currentWeapon = state.weapon;
    }

    wheelSpinAngle = (wheelSpinAngle - (speedMps / wheelRadius) * cdt) % (TAU * 100);
    frontWheelAsm.setSpin(wheelSpinAngle);
    rearWheelAsm.setSpin(wheelSpinAngle);

    frontForkGroup.rotation.y = steerAngle * 0.65;
    frontWheelPivot.position.y = wheelRadius - 0.92 + frontComp * 0.65;
    rearSwingarmGroup.position.y = wheelRadius + rearComp * 0.55;
    chassisGroup.position.y = suspHeave;
    bikeTiltGroup.rotation.z = bikeTipRoll;

    riderRig.group.visible = !wipedOut;
    if (!wipedOut) {
      const speedNorm = clamp(speedMps / 70, 0, 1);
      const attackType = state.attackType || 'none';
      const attackPhase = clamp(Number(state.attackPhase) || 0, 0, 1);
      const attackSide = Number(state.attackSide) < 0 ? -1 : 1;
      const windup = clamp(Number(state.windup) || 0, 0, 1);

      const swingAmt = attackType === 'strike' && attackPhase > 0.001 ? Math.sin(attackPhase * Math.PI) : 0;
      const kickAmt = attackType === 'kick' && attackPhase > 0.001 ? Math.sin(attackPhase * Math.PI) : 0;
      const riderLean = clamp(-leanRoll * 1.15, -1.1, 1.1);
      const kneeOut =
        kickAmt > 0.01
          ? 0
          : Math.abs(leanRoll) > 0.3
            ? -Math.sign(leanRoll) * clamp((Math.abs(leanRoll) - 0.28) * 1.4, 0, 0.65)
            : 0;

      riderRig.setPose({
        lean: riderLean,
        tuck: clamp(0.28 + speedNorm * 0.54, 0.26, 0.86),
        steer: clamp(steerAngle * 1.65, -1, 1),
        punchSide: swingAmt > 0.001 ? attackSide : 0,
        punchAmt: swingAmt,
        kickSide: kickAmt > 0.001 ? attackSide : 0,
        kickAmt,
        kneeOut,
      });

      applyWeaponVisibility(
        currentWeapon,
        attackType === 'strike' || windup > 0.01 ? attackSide : 1
      );

      if (windup > 0.01) {
        const atkArm = attackSide < 0 ? riderRig.leftArm : riderRig.rightArm;
        atkArm.shoulderPivot.rotation.set(
          -0.45 - windup * 1.15,
          attackSide * -0.42,
          attackSide * (0.95 + windup * 0.45)
        );
        atkArm.elbowPivot.rotation.set(0.75, 0, 0);
        riderRig.torsoGroup.rotation.y = attackSide * -0.24 * windup;
      } else if (swingAmt > 0.001) {
        const holder = attackSide < 0 ? leftWeapons.holder : rightWeapons.holder;
        holder.rotation.set(lerp(-0.45, 0.65, attackPhase), 0, attackSide * -0.35 * swingAmt);
      } else {
        rightWeapons.holder.rotation.set(0, 0, 0);
        leftWeapons.holder.rotation.set(0, 0, 0);
      }
    }

    tailMat.emissiveIntensity = braking ? 3.8 : 1.5;
    const nitroPulse = 0.78 + Math.sin(performance.now ? performance.now() * 0.04 : 0) * 0.26;
    for (let i = 0; i < nitroFlames.length; i += 1) {
      const f = nitroFlames[i];
      f.visible = nitroActive && !wipedOut;
      if (f.visible) {
        f.scale.set(0.95 + nitroPulse * 0.2, 0.95 + nitroPulse * 0.2, 0.75 + nitroPulse * 0.7);
      }
    }

    if (policeRig) {
      const copAlert = state.copStrobeActive !== false;
      policeRig.phase = (policeRig.phase + cdt * 11.5) % TAU;
      const redOn = copAlert && Math.sin(policeRig.phase) >= 0;
      const blueOn = copAlert && !redOn;
      policeRig.redBeaconMat.emissiveIntensity = redOn ? 5.2 : 0.3;
      policeRig.blueBeaconMat.emissiveIntensity = blueOn ? 5.2 : 0.3;
      policeRig.redHalo.visible = redOn && volumetricEnabled;
      policeRig.blueHalo.visible = blueOn && volumetricEnabled;
      policeRig.redCone.visible = redOn && volumetricEnabled;
      policeRig.blueCone.visible = blueOn && volumetricEnabled;
    }

    if (state.runBackActive) {
      runBackMesh.visible = true;
      const t = (Number(state.runPhase) || 0) * 14.0;
      const stride = Math.sin(t);
      runnerRig.pelvisGroup.position.set(0, 0.84 + Math.abs(stride) * 0.065, 0);
      runnerRig.pelvisGroup.rotation.set(0, stride * 0.14, 0);
      runnerRig.torsoGroup.rotation.set(-0.24, -stride * 0.18, stride * 0.06);
      runnerRig.headGroup.rotation.set(0.18, 0, 0);
      runnerRig.leftLeg.hipPivot.rotation.set(stride * 0.88, 0, -0.05);
      runnerRig.leftLeg.kneePivot.rotation.set(-Math.max(0, -stride * 1.15) - 0.14, 0, 0);
      runnerRig.rightLeg.hipPivot.rotation.set(-stride * 0.88, 0, 0.05);
      runnerRig.rightLeg.kneePivot.rotation.set(-Math.max(0, stride * 1.15) - 0.14, 0, 0);
      runnerRig.leftArm.shoulderPivot.rotation.set(-stride * 0.82, 0, -0.18);
      runnerRig.leftArm.elbowPivot.rotation.set(1.15, 0, 0);
      runnerRig.rightArm.shoulderPivot.rotation.set(stride * 0.82, 0, 0.18);
      runnerRig.rightArm.elbowPivot.rotation.set(1.15, 0, 0);
    } else {
      runBackMesh.visible = false;
    }

    contactAo.updateGrounded(groundY, suspPitch, leanRoll + bikeTipRoll, steerAngle);
  }

  function setPbrEnabled(on) {
    const usePbr = Boolean(on);
    const apply = (target) => {
      target.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (let i = 0; i < mats.length; i += 1) {
          const m = mats[i];
          if (!m || !m.userData || !m.userData._pbrSource) continue;
          const src = m.userData._pbrSource;
          m.normalMap = usePbr ? src.normalMap : null;
          m.roughnessMap = usePbr ? src.roughnessMap : null;
          m.metalnessMap = usePbr ? src.metalnessMap : null;
          m.needsUpdate = true;
        }
      });
    };
    apply(root);
    apply(runBackMesh);
  }

  function setVolumetricEnabled(on) {
    volumetricEnabled = Boolean(on);
    headlightRig.group.visible = volumetricEnabled && (isHero || duskMode);
    headlightRig.setIntensity(volumetricEnabled ? getBaseHeadlightIntensity() : 0);
    if (policeRig && !volumetricEnabled) {
      policeRig.redHalo.visible = false;
      policeRig.blueHalo.visible = false;
      policeRig.redCone.visible = false;
      policeRig.blueCone.visible = false;
    }
  }

  function setAmbientMode(isDusk) {
    duskMode = Boolean(isDusk);
    headlightRig.group.visible = volumetricEnabled && (isHero || duskMode);
    if (volumetricEnabled) {
      headlightRig.setIntensity(getBaseHeadlightIntensity());
    }
  }

  function setShadowsEnabled(on) {
    contactAo.setVisible(Boolean(on));
  }

  function dispose() {
    frontWheelAsm.dispose();
    rearWheelAsm.dispose();
    riderRig.dispose();
    runnerRig.dispose();
    headlightRig.dispose();
    contactAo.dispose();
    if (plateTex) plateTex.dispose();
    root.traverse((obj) => {
      if (obj.isMesh) {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (let i = 0; i < mats.length; i += 1) mats[i].dispose();
        }
      }
    });
    runBackMesh.traverse((obj) => {
      if (obj.isMesh) {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (let i = 0; i < mats.length; i += 1) mats[i].dispose();
        }
      }
    });
    if (ownsLib) lib.dispose();
  }

  return {
    root,
    chassisGroup,
    frontForkGroup,
    rearSwingarmGroup,
    frontWheel,
    rearWheel,
    rider,
    runBackMesh,
    headlightRig,
    contactAo,
    policeRig,
    spec,
    isCop,
    getWheelContactPoints,
    setWeapon,
    updateVisuals,
    setPbrEnabled,
    setVolumetricEnabled,
    setAmbientMode,
    setShadowCastEnabled,
    setShadowsEnabled,
    dispose,
  };
}

function buildSculptedCarBodyGeometry(points, width, bevel = 0.08) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const innerDepth = Math.max(0.2, width - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });
  geo.translate(0, 0, -innerDepth * 0.5);
  geo.rotateY(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

export function createTrafficVehicle(kind = 'sedan', colorHex = 0x3b82f6) {
  const root = new THREE.Group();
  root.name = `traffic-${kind}`;
  root.rotation.order = 'YXZ';

  const paintColor = new THREE.Color(colorHex).multiplyScalar(0.58);
  const bodyMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: paintColor,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    metalness: 0.56,
    roughness: 0.24,
    envMapIntensity: 1.45,
  });
  const trimMat = createPhysicalAutoMaterial({
    kind: 'carbon',
    color: 0x151820,
    roughness: 0.76,
    metalness: 0.12,
    clearcoat: 0.06,
  });
  const chromeMat = createPhysicalAutoMaterial({
    kind: 'chrome',
    color: 0xdbe3ec,
    metalness: 0.94,
    roughness: 0.15,
  });
  const glassMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: 0x060b12,
    roughness: 0.04,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.1,
    transparent: false,
    opacity: 1.0,
    depthWrite: true,
  });
  const lampsMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    emissive: 0xffffff,
    emissiveIntensity: 1.1,
    roughness: 0.14,
    metalness: 0.08,
  });

  let width = 1.92;
  let length = 4.48;
  let wheelBase = 2.68;

  const bodyParts = [];
  const glassParts = [];
  const trimParts = [];
  const chromeParts = [];
  const lampParts = [];

  if (kind === 'van') {
    width = 2.06;
    length = 4.98;
    wheelBase = 3.0;
    bodyParts.push(
      buildSculptedCarBodyGeometry(
        [
          [-2.42, 0.36],
          [2.44, 0.36],
          [2.48, 0.96],
          [1.76, 1.08],
          [1.22, 1.96],
          [-2.18, 1.98],
          [-2.44, 1.76],
        ],
        width,
        0.085
      )
    );

    glassParts.push(
      bakeTransform(new THREE.PlaneGeometry(width * 0.84, 0.94), [0, 1.54, -1.53], [0.55, Math.PI, 0]),
      bakeTransform(new THREE.PlaneGeometry(2.65, 0.58), [-width * 0.5 - 0.012, 1.55, 0.18], [0, -Math.PI * 0.5, 0]),
      bakeTransform(new THREE.PlaneGeometry(2.65, 0.58), [width * 0.5 + 0.012, 1.55, 0.18], [0, Math.PI * 0.5, 0]),
      bakeTransform(new THREE.PlaneGeometry(width * 0.36, 0.56), [-width * 0.21, 1.52, 2.53]),
      bakeTransform(new THREE.PlaneGeometry(width * 0.36, 0.56), [width * 0.21, 1.52, 2.53])
    );
    trimParts.push(
      bakeTransform(new THREE.BoxGeometry(width + 0.05, 0.11, length * 0.84), [0, 0.8, 0.12]),
      bakeTransform(new THREE.BoxGeometry(width * 0.72, 0.05, 0.04), [0, 1.99, -0.4]),
      bakeTransform(new THREE.BoxGeometry(width * 0.72, 0.05, 0.04), [0, 1.99, 0.9]),
      bakeTransform(new THREE.BoxGeometry(0.03, 1.46, 0.03), [0, 1.24, 2.52]),
      bakeTransform(new THREE.BoxGeometry(width * 0.86, 0.025, 0.03), [0, 1.16, 2.52])
    );
  } else if (kind === 'pickup') {
    width = 2.04;
    length = 4.92;
    wheelBase = 3.0;
    bodyParts.push(
      buildSculptedCarBodyGeometry(
        [
          [-0.68, 0.42],
          [2.42, 0.42],
          [2.46, 1.06],
          [1.06, 1.14],
          [0.64, 1.82],
          [-0.62, 1.82],
        ],
        width * 0.96,
        0.075
      ),
      bakeTransform(new THREE.BoxGeometry(width * 0.94, 0.38, 1.82), [0, 0.62, 1.54]),
      bakeTransform(new THREE.BoxGeometry(0.16, 0.52, 1.82), [-width * 0.43, 0.98, 1.54]),
      bakeTransform(new THREE.BoxGeometry(0.16, 0.52, 1.82), [width * 0.43, 0.98, 1.54]),
      bakeTransform(new THREE.BoxGeometry(width * 0.94, 0.5, 0.14), [0, 0.97, 2.38])
    );

    glassParts.push(
      bakeTransform(new THREE.PlaneGeometry(width * 0.8, 0.72), [0, 1.48, -0.89], [0.54, Math.PI, 0]),
      bakeTransform(new THREE.PlaneGeometry(width * 0.76, 0.48), [0, 1.49, 0.71]),
      bakeTransform(new THREE.PlaneGeometry(1.12, 0.5), [-width * 0.48 - 0.014, 1.48, -0.02], [0, -Math.PI * 0.5, 0]),
      bakeTransform(new THREE.PlaneGeometry(1.12, 0.5), [width * 0.48 + 0.014, 1.48, -0.02], [0, Math.PI * 0.5, 0])
    );

    trimParts.push(
      bakeTransform(new THREE.BoxGeometry(width * 0.74, 0.06, 1.66), [0, 0.81, 1.52]),
      bakeTransform(new THREE.BoxGeometry(0.06, 0.42, 1.66), [-width * 0.35, 1.0, 1.52]),
      bakeTransform(new THREE.BoxGeometry(0.06, 0.42, 1.66), [width * 0.35, 1.0, 1.52]),
      bakeTransform(new THREE.BoxGeometry(width * 0.74, 0.42, 0.06), [0, 1.0, 2.29]),
      bakeTransform(new THREE.BoxGeometry(width * 0.76, 0.06, 0.08), [0, 1.24, 2.38]),
      bakeTransform(new THREE.BoxGeometry(0.2, 0.05, 1.78), [-width * 0.43, 1.25, 1.54]),
      bakeTransform(new THREE.BoxGeometry(0.2, 0.05, 1.78), [width * 0.43, 1.25, 1.54]),
      bakeTransform(new THREE.BoxGeometry(width * 0.54, 0.07, 0.14), [0, 0.44, 2.49]),
      bakeTransform(new THREE.BoxGeometry(0.03, 0.48, 0.03), [-width * 0.38, 0.98, 2.46]),
      bakeTransform(new THREE.BoxGeometry(0.03, 0.48, 0.03), [width * 0.38, 0.98, 2.46]),
      bakeTransform(new THREE.BoxGeometry(width * 0.78, 0.03, 0.03), [0, 0.74, 2.46]),
      bakeTransform(new THREE.BoxGeometry(0.32, 0.16, 0.03), [0, 0.56, 2.47])
    );

    chromeParts.push(
      bakeTransform(new THREE.BoxGeometry(0.24, 0.055, 0.05), [0, 1.13, 2.47]),
      bakeTransform(new THREE.CylinderGeometry(0.024, 0.024, 1.62, 6), [-width * 0.43, 1.32, 1.54], [Math.PI * 0.5, 0, 0]),
      bakeTransform(new THREE.CylinderGeometry(0.024, 0.024, 1.62, 6), [width * 0.43, 1.32, 1.54], [Math.PI * 0.5, 0, 0]),
      bakeTransform(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 8), [0.58, 0.34, 2.48], [Math.PI * 0.5, 0, 0])
    );
  } else {
    bodyParts.push(
      buildSculptedCarBodyGeometry(
        [
          [-2.18, 0.34],
          [2.18, 0.34],
          [2.22, 0.76],
          [1.18, 0.9],
          [-2.18, 0.92],
        ],
        width,
        0.08
      ),
      buildSculptedCarBodyGeometry(
        [
          [-1.34, 0.88],
          [1.14, 0.88],
          [0.54, 1.46],
          [-0.78, 1.46],
        ],
        width * 0.84,
        0.065
      )
    );

    glassParts.push(
      bakeTransform(new THREE.PlaneGeometry(width * 0.72, 0.76), [0, 1.2, -0.89], [0.82, Math.PI, 0]),
      bakeTransform(new THREE.PlaneGeometry(width * 0.72, 0.74), [0, 1.21, 1.1], [-0.84, 0, 0]),
      bakeTransform(new THREE.PlaneGeometry(1.66, 0.44), [-width * 0.42 - 0.012, 1.19, 0.08], [0, -Math.PI * 0.5, 0]),
      bakeTransform(new THREE.PlaneGeometry(1.66, 0.44), [width * 0.42 + 0.012, 1.19, 0.08], [0, Math.PI * 0.5, 0])
    );
    trimParts.push(
      bakeTransform(new THREE.BoxGeometry(width * 0.64, 0.025, 0.03), [0, 0.86, 2.26]),
      bakeTransform(new THREE.BoxGeometry(0.32, 0.15, 0.03), [0, 0.62, 2.27])
    );
    chromeParts.push(
      bakeTransform(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8), [-0.54, 0.3, 2.26], [Math.PI * 0.5, 0, 0]),
      bakeTransform(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8), [0.54, 0.3, 2.26], [Math.PI * 0.5, 0, 0])
    );
  }

  const bodyMesh = new THREE.Mesh(mergeBikeGeos(bodyParts, true), bodyMat);
  bodyMesh.castShadow = false;
  bodyMesh.receiveShadow = true;
  root.add(bodyMesh);

  const halfTrack = width * 0.48;
  const halfWb = wheelBase * 0.5;
  for (const sx of [-1, 1]) {
    for (const sz of [-halfWb, halfWb]) {
      const arch = new THREE.TorusGeometry(0.41, 0.055, 6, 12, Math.PI);
      arch.rotateY(Math.PI * 0.5);
      bakeTransform(arch, [sx * (width * 0.49), 0.36, sz]);
      trimParts.push(arch);
    }
    if (kind === 'pickup') {
      trimParts.push(bakeTransform(new THREE.BoxGeometry(0.28, 0.22, 0.04), [sx * (width * 0.41), 0.3, halfWb + 0.42]));
    }
  }

  const grilleH = kind === 'sedan' ? 0.2 : 0.3;
  const grilleY = kind === 'sedan' ? 0.64 : 0.76;
  trimParts.push(bakeTransform(new THREE.BoxGeometry(width * 0.52, grilleH, 0.08), [0, grilleY, -length * 0.5 - 0.01]));
  chromeParts.push(
    bakeTransform(new THREE.BoxGeometry(width * 0.56, 0.034, 0.095), [0, grilleY + grilleH * 0.46, -length * 0.5 - 0.015]),
    bakeTransform(new THREE.BoxGeometry(width * 0.56, 0.026, 0.095), [0, grilleY, -length * 0.5 - 0.015]),
    bakeTransform(new THREE.BoxGeometry(width + 0.06, 0.17, 0.18), [0, 0.38, -length * 0.5 - 0.04]),
    bakeTransform(new THREE.BoxGeometry(width + 0.06, 0.17, 0.18), [0, 0.38, length * 0.5 + 0.04])
  );

  const lampY = kind === 'sedan' ? 0.66 : 0.82;
  const isVerticalTail = kind === 'pickup' || kind === 'van';
  for (const sx of [-1, 1]) {
    trimParts.push(
      bakeTransform(new THREE.BoxGeometry(0.44, 0.18, 0.06), [sx * (width * 0.36), lampY, -length * 0.5]),
      bakeTransform(new THREE.BoxGeometry(0.14, 0.09, 0.11), [sx * (width * 0.54), kind === 'van' ? 1.24 : 1.12, -length * 0.16])
    );
    lampParts.push(
      colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.28, 0.13, 0.07), [sx * (width * 0.33), lampY, -length * 0.5 - 0.015]), 0xfff0c4),
      colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.1, 0.12, 0.08), [sx * (width * 0.45), lampY, -length * 0.5 + 0.01]), 0xf59e0b)
    );

    if (isVerticalTail) {
      const tx = sx * (width * 0.42);
      const tz = length * 0.5 + 0.01;
      trimParts.push(bakeTransform(new THREE.BoxGeometry(0.19, 0.44, 0.06), [tx, lampY + 0.12, tz - 0.01]));
      lampParts.push(
        colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.14, 0.22, 0.07), [tx, lampY + 0.2, tz + 0.005]), 0xe11d2f),
        colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.14, 0.1, 0.07), [tx, lampY + 0.03, tz + 0.005]), 0xf59e0b),
        colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.14, 0.07, 0.07), [tx, lampY - 0.06, tz + 0.005]), 0xdbe4ee)
      );
    } else {
      const tz = length * 0.5 + 0.01;
      trimParts.push(bakeTransform(new THREE.BoxGeometry(0.48, 0.18, 0.06), [sx * (width * 0.36), lampY + 0.04, tz - 0.01]));
      lampParts.push(
        colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.28, 0.12, 0.07), [sx * (width * 0.31), lampY + 0.04, tz + 0.005]), 0xe11d2f),
        colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.11, 0.12, 0.07), [sx * (width * 0.45), lampY + 0.04, tz + 0.005]), 0xf59e0b),
        colorizeGeo(bakeTransform(new THREE.BoxGeometry(0.12, 0.07, 0.07), [sx * (width * 0.18), lampY + 0.04, tz + 0.005]), 0xdbe4ee)
      );
    }
  }

  root.add(
    new THREE.Mesh(mergeBikeGeos(glassParts, true), glassMat),
    new THREE.Mesh(mergeBikeGeos(trimParts, true), trimMat),
    new THREE.Mesh(mergeBikeGeos(chromeParts, true), chromeMat),
    new THREE.Mesh(mergeBikeGeos(lampParts, true), lampsMat)
  );

  const wheelRadius = 0.35;
  const wheelAssemblies = [];
  const wPos = [
    [-halfTrack, -halfWb, 'left'],
    [halfTrack, -halfWb, 'right'],
    [-halfTrack, halfWb, 'left'],
    [halfTrack, halfWb, 'right'],
  ];
  for (let i = 0; i < wPos.length; i += 1) {
    const wAsm = createBatchedSingleMeshWheel(
      wheelRadius,
      0.24,
      kind === 'sedan' ? 6 : 5,
      0xcfd6df,
      wPos[i][2]
    );
    wAsm.wheelGroup.position.set(wPos[i][0], wheelRadius, wPos[i][1]);
    root.add(wAsm.wheelGroup);
    wheelAssemblies.push(wAsm);
  }

  const contactAo = createCompactContactAo(width + 0.38, length + 0.38, 0.84, 0.032);
  root.add(contactAo.group);

  let wheelSpin = 0;

  function updateVisuals(speedMps, groundY, dt) {
    const spin = ((Number(speedMps) || 0) / wheelRadius) * clamp(Number(dt) || 0.016, 0, 0.06);
    wheelSpin = (wheelSpin - spin) % (TAU * 100);
    for (let i = 0; i < wheelAssemblies.length; i += 1) {
      wheelAssemblies[i].setSpin(wheelSpin);
    }
    contactAo.updateGrounded(groundY, 0, 0, 0);
  }

  function setShadowCastEnabled(on) {
    bodyMesh.castShadow = Boolean(on);
  }

  function setShadowsEnabled(on) {
    contactAo.setVisible(Boolean(on));
  }

  function dispose() {
    for (let i = 0; i < wheelAssemblies.length; i += 1) wheelAssemblies[i].dispose();
    contactAo.dispose();
    root.traverse((obj) => {
      if (obj.isMesh) {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (let i = 0; i < mats.length; i += 1) mats[i].dispose();
        }
      }
    });
  }

  return {
    root,
    kind,
    width,
    length,
    contactAo,
    updateVisuals,
    setShadowCastEnabled,
    setShadowsEnabled,
    dispose,
  };
}
