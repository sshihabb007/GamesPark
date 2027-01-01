import {
  THREE,
  createGaussianSobelPBR,
  createPhysicalAutoMaterial,
  createDetailedWheelAssembly,
  createWindScarf,
  createGroundedContactAo,
  createVolumetricHeadlightRig,
  createEmissiveHalo,
  createLicensePlateTexture,
} from '../../../js/three-realism-suite.js';

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';
const TAU = Math.PI * 2;

export const RACER_IDS = Object.freeze(['pip', 'clover', 'mochi', 'bramble']);

export const RACER_CATALOG = Object.freeze({
  pip: Object.freeze({
    id: 'pip',
    name: 'Pip',
    species: 'Mouse',
    vehicle: 'Red Roadster',
    tagline: 'Pip · Mouse · Red Roadster',
    bodyStyle: 'roadster',
    plate: 'MHS 01',
    paintHex: 0xd91e3b,
    accentHex: 0xfbbf24,
    trimHex: 0xfff5d6,
    scarfHex: 0xef4444,
    furHex: 0xb8b2a8,
    innerEarHex: 0xf5a3c7,
    noseHex: 0xec6d9e,
    gogglesHex: 0xc26d18,
    lensHex: 0x38bdf8,
    rimHex: 0xe6edf6,
    caliperHex: 0xd91e3b,
    tireStyle: 'street',
    spokes: 6,
    stats: Object.freeze({ speed: 88, stunt: 86, boost: 82 }),
    handling: Object.freeze({
      topSpeed: 54.0,
      accel: 31.5,
      stuntSpin: 1.08,
      boostPower: 1.05,
      grip: 1.04,
      jumpLift: 1.02,
    }),
  }),
  clover: Object.freeze({
    id: 'clover',
    name: 'Clover',
    species: 'Bunny',
    vehicle: 'Violet Buggy',
    tagline: 'Clover · Bunny · Violet Buggy',
    bodyStyle: 'buggy',
    plate: 'MHS 02',
    paintHex: 0x7e22ce,
    accentHex: 0xf472b6,
    trimHex: 0xf5d0fe,
    scarfHex: 0xfacc15,
    furHex: 0xf3ece2,
    innerEarHex: 0xf79fae,
    noseHex: 0xf271a8,
    gogglesHex: 0x6d28d9,
    lensHex: 0xfde047,
    rimHex: 0xf0d6fa,
    caliperHex: 0xf472b6,
    tireStyle: 'knobby',
    spokes: 5,
    stats: Object.freeze({ speed: 84, stunt: 96, boost: 86 }),
    handling: Object.freeze({
      topSpeed: 52.6,
      accel: 32.2,
      stuntSpin: 1.2,
      boostPower: 1.08,
      grip: 1.06,
      jumpLift: 1.08,
    }),
  }),
  mochi: Object.freeze({
    id: 'mochi',
    name: 'Mochi',
    species: 'Hamster',
    vehicle: 'Mint Jeep',
    tagline: 'Mochi · Hamster · Mint Jeep',
    bodyStyle: 'jeep',
    plate: 'MHS 03',
    paintHex: 0x0d9488,
    accentHex: 0xffedd5,
    trimHex: 0x0f766e,
    scarfHex: 0x22d3ee,
    furHex: 0xdf9952,
    innerEarHex: 0xf8c6cf,
    noseHex: 0xf46c88,
    gogglesHex: 0x0f766e,
    lensHex: 0xfef08a,
    rimHex: 0xd9e8f5,
    caliperHex: 0x14b8a6,
    tireStyle: 'knobby',
    spokes: 6,
    stats: Object.freeze({ speed: 82, stunt: 88, boost: 94 }),
    handling: Object.freeze({
      topSpeed: 52.0,
      accel: 33.8,
      stuntSpin: 1.09,
      boostPower: 1.16,
      grip: 1.12,
      jumpLift: 1.04,
    }),
  }),
  bramble: Object.freeze({
    id: 'bramble',
    name: 'Bramble',
    species: 'Bear Cub',
    vehicle: 'Amber Muscle',
    tagline: 'Bramble · Bear · Amber Muscle',
    bodyStyle: 'muscle',
    plate: 'MHS 04',
    paintHex: 0xd97706,
    accentHex: 0x1e293b,
    trimHex: 0xfef08a,
    scarfHex: 0x10b981,
    furHex: 0x854e21,
    innerEarHex: 0xe3ba92,
    noseHex: 0x261a14,
    gogglesHex: 0x9a4408,
    lensHex: 0x67e8f9,
    rimHex: 0xf7e19c,
    caliperHex: 0xd97706,
    tireStyle: 'slick',
    spokes: 5,
    stats: Object.freeze({ speed: 96, stunt: 80, boost: 88 }),
    handling: Object.freeze({
      topSpeed: 56.2,
      accel: 30.2,
      stuntSpin: 0.99,
      boostPower: 1.11,
      grip: 0.99,
      jumpLift: 0.98,
    }),
  }),
});

export function getRacerSpec(racerId) {
  return RACER_CATALOG[racerId] || RACER_CATALOG.pip;
}

const WHEEL_LOCAL_COORDS = Object.freeze([
  Object.freeze({ x: -0.94, z: -1.04, front: true }),
  Object.freeze({ x: 0.94, z: -1.04, front: true }),
  Object.freeze({ x: -0.98, z: 1.02, front: false }),
  Object.freeze({ x: 0.98, z: 1.02, front: false }),
]);

const SHIELD_VERT = `
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SHIELD_FRAG = `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPulse;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalPos;
  void main() {
    float ndv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);
    float fresnel = pow(max(0.0001, 1.0 - ndv), 2.35);
    float band = 0.5 + 0.5 * sin(vLocalPos.y * 8.5 - uTime * 6.0 + vLocalPos.x * 4.0);
    float sparkle = pow(0.5 + 0.5 * sin(vLocalPos.x * 13.0 + vLocalPos.z * 11.0 + uTime * 4.4), 4.0);
    vec3 col = mix(uColorA, uColorB, clamp(fresnel * 0.72 + band * 0.28, 0.0, 1.0));
    col += vec3(0.85, 0.96, 1.0) * (sparkle * 0.45 + uPulse * 0.55);
    float alpha = clamp((0.12 + fresnel * 0.82 + sparkle * 0.16) * uOpacity, 0.0, 0.92);
    gl_FragColor = vec4(col, alpha);
  }
`;

function mergeGeometriesList(geos) {
  let totalVerts = 0;
  let totalIdx = 0;
  const items = [];
  for (let i = 0; i < geos.length; i += 1) {
    const g = geos[i];
    if (!g || !g.attributes || !g.attributes.position) continue;
    if (!g.attributes.normal) g.computeVertexNormals();
    const vCount = g.attributes.position.count;
    const iCount = g.index ? g.index.count : vCount;
    items.push({ g, vCount, iCount });
    totalVerts += vCount;
    totalIdx += iCount;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new (totalVerts > 65535 ? Uint32Array : Uint16Array)(totalIdx);
  let vOff = 0;
  let iOff = 0;
  for (let k = 0; k < items.length; k += 1) {
    const { g, vCount, iCount } = items[k];
    const pAttr = g.attributes.position;
    const nAttr = g.attributes.normal;
    const uAttr = g.attributes.uv;
    for (let v = 0; v < vCount; v += 1) {
      const p3 = (vOff + v) * 3;
      const u2 = (vOff + v) * 2;
      positions[p3] = pAttr.getX(v);
      positions[p3 + 1] = pAttr.getY(v);
      positions[p3 + 2] = pAttr.getZ(v);
      normals[p3] = nAttr ? nAttr.getX(v) : 0;
      normals[p3 + 1] = nAttr ? nAttr.getY(v) : 1;
      normals[p3 + 2] = nAttr ? nAttr.getZ(v) : 0;
      uvs[u2] = uAttr ? uAttr.getX(v) : 0;
      uvs[u2 + 1] = uAttr ? uAttr.getY(v) : 0;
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

function batchStaticGroupByMaterial(root, ownedGeos) {
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relMatrix = new THREE.Matrix4();
  const buckets = new Map();
  const toRemove = [];

  root.traverse((obj) => {
    if (!obj || !obj.isMesh || obj.isInstancedMesh || Array.isArray(obj.material)) return;
    toRemove.push(obj);
    let entry = buckets.get(obj.material);
    if (!entry) {
      entry = { geos: [], castShadow: false, receiveShadow: false };
      buckets.set(obj.material, entry);
    }
    relMatrix.multiplyMatrices(rootInv, obj.matrixWorld);
    const cloned = obj.geometry.clone();
    cloned.applyMatrix4(relMatrix);
    entry.geos.push(cloned);
    if (obj.castShadow) entry.castShadow = true;
    if (obj.receiveShadow) entry.receiveShadow = true;
  });

  const oldGeos = new Set();
  for (let i = 0; i < toRemove.length; i += 1) {
    const m = toRemove[i];
    oldGeos.add(m.geometry);
    if (m.parent) m.parent.remove(m);
  }
  for (const g of oldGeos) g.dispose();

  for (let i = root.children.length - 1; i >= 0; i -= 1) {
    const ch = root.children[i];
    if (ch && !ch.isMesh && ch.children.length === 0) root.remove(ch);
  }

  for (const [mat, entry] of buckets.entries()) {
    const merged = mergeGeometriesList(entry.geos);
    ownedGeos.push(merged);
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = entry.castShadow;
    mesh.receiveShadow = entry.receiveShadow;
    root.add(mesh);
  }
}

const sharedAssets = {
  initialized: false,
  chromePbr: null,
  tirePbr: null,
  plushPbr: null,
  knitPbr: null,
  paintPbrMap: new Map(),
};

function createStitchedPlushPbr(seed) {
  return createGaussianSobelPBR({
    size: 256,
    repeatX: 4,
    repeatY: 4,
    smoothPasses: 1,
    normalStrength: 1.35,
    seed,
    draw(ctx, w, h, helpers) {
      ctx.fillStyle = '#e8e4dc';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 2400; i += 1) {
        const x = helpers.rand() * w;
        const y = helpers.rand() * h;
        const len = 3 + helpers.rand() * 7;
        const ang = (helpers.rand() - 0.5) * 0.45 + Math.PI * 0.5;
        const tone = Math.round(206 + (helpers.rand() - 0.5) * 44);
        ctx.strokeStyle = `rgba(${tone},${tone - 3},${tone - 7},0.46)`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctx.stroke();
      }

      const seamX = Math.round(w * 0.5);
      ctx.strokeStyle = 'rgba(84,74,64,0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(seamX, 0);
      ctx.lineTo(seamX, h);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(248,244,236,0.72)';
      ctx.lineWidth = 1.4;
      for (let sy = 4; sy < h; sy += 12) {
        ctx.beginPath();
        ctx.moveTo(seamX - 3, sy);
        ctx.lineTo(seamX + 3, sy + 5);
        ctx.stroke();
      }

      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const row = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const tuft = helpers.tileFbm(u * 1.4, v * 0.65, 18, 12, 3, seed + 17);
          const fiber = helpers.tileNoise(u, v, 56, 20, seed + 71);
          const seamDist = Math.abs(u - 0.5);
          const seamDip = 1 - helpers.smoothstep(0.004, 0.022, seamDist);
          const stitchWave = Math.sin(v * TAU * 22) * 0.5 + 0.5;
          const stitchBump = seamDip * stitchWave * 0.24;
          helpers.height[row + x] = helpers.clamp(
            0.48 + (tuft - 0.5) * 0.34 + (fiber - 0.5) * 0.22 - seamDip * 0.28 + stitchBump,
            0.05,
            0.98
          );
          helpers.roughness[row + x] = helpers.clamp(
            0.90 + (1 - tuft) * 0.06 + seamDip * 0.03,
            0.84,
            0.97
          );
        }
      }
    },
  });
}

function createKnitScarfPbr(seed) {
  return createGaussianSobelPBR({
    size: 128,
    repeatX: 2,
    repeatY: 8,
    smoothPasses: 1,
    normalStrength: 1.5,
    seed,
    draw(ctx, w, h, helpers) {
      const hasImg = Boolean(ctx && typeof ctx.createImageData === 'function' && typeof ctx.putImageData === 'function');
      const img = hasImg ? ctx.createImageData(w, h) : null;
      const data = img ? img.data : null;
      for (let y = 0; y < h; y += 1) {
        const v = y / h;
        const row = y * w;
        for (let x = 0; x < w; x += 1) {
          const u = x / w;
          const ribX = Math.sin(u * TAU * 14) * 0.5 + 0.5;
          const rowY = Math.sin((v * 20 + Math.abs((u * 14) % 1 - 0.5) * 0.7) * TAU) * 0.5 + 0.5;
          const yarn = ribX * 0.58 + rowY * 0.42;
          const fuzz = helpers.tileNoise(u, v, 32, 32, seed + 13);
          const shade = Math.max(0, Math.min(255, Math.round(188 + yarn * 56 + (fuzz - 0.5) * 18)));
          if (data) {
            const o = (row + x) * 4;
            data[o] = shade;
            data[o + 1] = shade;
            data[o + 2] = shade;
            data[o + 3] = 255;
          }
          helpers.height[row + x] = helpers.clamp(0.28 + yarn * 0.58 + (fuzz - 0.5) * 0.1, 0, 1);
          helpers.roughness[row + x] = helpers.clamp(0.86 + (1 - yarn) * 0.1, 0.82, 0.97);
        }
      }
      if (img) ctx.putImageData(img, 0, 0);
    },
  });
}

function ensureSharedPbr(racerId, paintHex) {
  if (!sharedAssets.initialized) {
    sharedAssets.chromePbr = createGaussianSobelPBR({
      preset: 'chrome-metal',
      size: 256,
      seed: 4101,
    });
    sharedAssets.tirePbr = createGaussianSobelPBR({
      preset: 'rubber-tire',
      size: 256,
      repeatX: 1,
      repeatY: 3,
      seed: 4201,
    });
    sharedAssets.plushPbr = createStitchedPlushPbr(4301);
    sharedAssets.knitPbr = createKnitScarfPbr(4367);
    sharedAssets.initialized = true;
  }

  let paintPbr = sharedAssets.paintPbrMap.get(racerId);
  if (!paintPbr) {
    const seedOffset = racerId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 17, 5000);
    paintPbr = createGaussianSobelPBR({
      preset: 'clearcoat-paint',
      size: 256,
      color: paintHex,
      seed: seedOffset,
    });
    sharedAssets.paintPbrMap.set(racerId, paintPbr);
  }

  return {
    paintPbr,
    chromePbr: sharedAssets.chromePbr,
    tirePbr: sharedAssets.tirePbr,
    plushPbr: sharedAssets.plushPbr,
    knitPbr: sharedAssets.knitPbr,
  };
}

function makePlateMaterial(text, accentHex) {
  const accentStr = `#${new THREE.Color(accentHex).getHexString()}`;
  if (HAS_DOM) {
    const tex = createLicensePlateTexture(text, '#fffdf5', '#0f172a', accentStr);
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.28,
      metalness: 0.34,
    });
  }
  return new THREE.MeshStandardMaterial({
    color: 0xfffdf5,
    roughness: 0.28,
    metalness: 0.34,
  });
}

function buildCoiloverStrut(pistonGeo, springGeo, chromeMat, accentMat) {
  const strut = new THREE.Group();
  const piston = new THREE.Mesh(pistonGeo, chromeMat);
  piston.castShadow = false;
  strut.add(piston);

  const springGroup = new THREE.Mesh(springGeo, accentMat);
  springGroup.castShadow = false;
  strut.add(springGroup);
  return { strut, springGroup };
}

function buildAnimalDriver(
  spec,
  furMat,
  innerEarMat,
  noseMat,
  accentMat,
  chromeMat,
  leatherMat,
  knitPbr,
  ownedGeos,
  ownedMats
) {
  const driverRoot = new THREE.Group();
  driverRoot.name = `driver-${spec.id}`;

  const eyeMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: 0x05070e,
    roughness: 0.03,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 2.3,
    opacity: 0.99,
    transparent: false,
    depthWrite: true,
  });
  const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const goggleFrameMat = createPhysicalAutoMaterial({
    kind: 'chrome',
    color: spec.gogglesHex,
    roughness: 0.22,
    metalness: 0.84,
    clearcoat: 0.65,
  });
  const goggleStrapMat = createPhysicalAutoMaterial({
    kind: 'leather',
    color: 0x2b211a,
    roughness: 0.76,
  });
  const lensMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: spec.lensHex,
    roughness: 0.04,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.25,
    opacity: 0.84,
    emissive: spec.lensHex,
    emissiveIntensity: 0.16,
  });
  const suitMat = createPhysicalAutoMaterial({
    kind: 'leather',
    color: spec.accentHex,
    roughness: 0.64,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: spec.scarfHex,
    normalMap: knitPbr.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: knitPbr.roughnessMap,
    roughness: 0.88,
    metalness: 0.0,
  });
  const whiskerMat = new THREE.MeshStandardMaterial({
    color: 0xf4eee4,
    roughness: 0.65,
  });
  ownedMats.push(eyeMat, shineMat, goggleFrameMat, goggleStrapMat, lensMat, suitMat, collarMat, whiskerMat);

  const torsoGeo = new THREE.SphereGeometry(0.36, 16, 12);
  torsoGeo.scale(1.02, 1.08, 0.9);
  const torso = new THREE.Mesh(torsoGeo, suitMat);
  torso.position.set(0, 0.34, 0);
  torso.castShadow = true;
  driverRoot.add(torso);

  const beltGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.08, 14);
  const belt = new THREE.Mesh(beltGeo, leatherMat);
  belt.position.set(0, 0.24, 0);
  driverRoot.add(belt);

  const collarGeo = new THREE.TorusGeometry(0.245, 0.072, 10, 18);
  collarGeo.rotateX(Math.PI * 0.5);
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.position.set(0, 0.63, 0.01);
  driverRoot.add(collar);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.88, -0.02);
  driverRoot.add(headPivot);

  const headStatic = new THREE.Group();
  headPivot.add(headStatic);

  const headGeo = new THREE.SphereGeometry(0.34, 18, 14);
  if (spec.id === 'mochi') {
    headGeo.scale(1.14, 0.96, 1.0);
  } else if (spec.id === 'bramble') {
    headGeo.scale(1.08, 1.02, 1.04);
  }
  const head = new THREE.Mesh(headGeo, furMat);
  head.castShadow = true;
  headStatic.add(head);

  const snoutGeo = new THREE.SphereGeometry(0.15, 14, 10);
  snoutGeo.scale(spec.id === 'pip' ? 0.9 : 1.18, 0.76, spec.id === 'pip' ? 1.35 : 0.92);
  const snoutMat = spec.id === 'bramble' || spec.id === 'mochi' ? innerEarMat : furMat;
  const snout = new THREE.Mesh(snoutGeo, snoutMat);
  snout.position.set(0, -0.05, -0.31);
  headStatic.add(snout);

  const noseGeo = new THREE.SphereGeometry(0.062, 10, 8);
  const nose = new THREE.Mesh(noseGeo, noseMat);
  nose.position.set(0, -0.01, spec.id === 'pip' ? -0.45 : -0.42);
  headStatic.add(nose);

  const eyeGeo = new THREE.SphereGeometry(0.066, 12, 10);
  const shineGeo = new THREE.SphereGeometry(0.022, 6, 6);
  const shineSubGeo = new THREE.SphereGeometry(0.011, 6, 6);
  for (let side = -1; side <= 1; side += 2) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.145, 0.055, -0.295);
    const shine = new THREE.Mesh(shineGeo, shineMat);
    shine.position.set(side * 0.022, 0.026, -0.048);
    const shineSub = new THREE.Mesh(shineSubGeo, shineMat);
    shineSub.position.set(side * -0.016, -0.018, -0.054);
    eye.add(shine, shineSub);
    headStatic.add(eye);
  }

  const cheekGeo = new THREE.SphereGeometry(0.095, 10, 8);
  if (spec.id === 'mochi' || spec.id === 'pip') {
    for (let side = -1; side <= 1; side += 2) {
      const cheek = new THREE.Mesh(cheekGeo, innerEarMat);
      cheek.position.set(side * 0.22, -0.07, -0.22);
      cheek.scale.setScalar(spec.id === 'mochi' ? 1.0 : 0.72);
      headStatic.add(cheek);
    }
  } else {
    cheekGeo.dispose();
  }

  const whiskerGeo = new THREE.CylinderGeometry(0.005, 0.003, 0.26, 4);
  whiskerGeo.rotateZ(Math.PI * 0.5);
  if (spec.id === 'pip' || spec.id === 'mochi' || spec.id === 'clover') {
    for (let side = -1; side <= 1; side += 2) {
      for (let w = -1; w <= 1; w += 1) {
        const wh = new THREE.Mesh(whiskerGeo, whiskerMat);
        wh.position.set(side * 0.19, -0.055 + w * 0.032, -0.34);
        wh.rotation.z = side * w * 0.18;
        wh.rotation.y = side * -0.18;
        headStatic.add(wh);
      }
    }
  } else {
    whiskerGeo.dispose();
  }

  const goggleBandGeo = new THREE.TorusGeometry(0.345, 0.038, 8, 20);
  goggleBandGeo.rotateX(Math.PI * 0.5);
  const goggleBand = new THREE.Mesh(goggleBandGeo, goggleStrapMat);
  goggleBand.position.set(0, 0.16, 0.01);
  headStatic.add(goggleBand);

  const rimGeo = new THREE.TorusGeometry(0.118, 0.028, 8, 16);
  const lensGeo = new THREE.SphereGeometry(0.106, 12, 10, 0, TAU, 0, Math.PI * 0.52);
  lensGeo.rotateX(-Math.PI * 0.5);
  const bridgeGeo = new THREE.BoxGeometry(0.07, 0.03, 0.028);
  const bridge = new THREE.Mesh(bridgeGeo, goggleFrameMat);
  bridge.position.set(0, 0.188, -0.31);
  headStatic.add(bridge);

  for (let side = -1; side <= 1; side += 2) {
    const gWrap = new THREE.Group();
    gWrap.position.set(side * 0.135, 0.185, -0.285);
    gWrap.rotation.x = -0.35;
    gWrap.rotation.y = side * -0.18;
    const rim = new THREE.Mesh(rimGeo, goggleFrameMat);
    const lens = new THREE.Mesh(lensGeo, lensMat);
    lens.position.z = -0.008;
    lens.scale.set(1, 1, 0.42);
    gWrap.add(rim, lens);
    headStatic.add(gWrap);
  }

  batchStaticGroupByMaterial(headStatic, ownedGeos);

  const earPivots = [];
  const earGeos = [];
  if (spec.id === 'clover') {
    const earOuterGeo = new THREE.CapsuleGeometry(0.088, 0.42, 6, 12);
    const earInnerGeo = new THREE.CapsuleGeometry(0.052, 0.34, 5, 10);
    earGeos.push(earOuterGeo, earInnerGeo);
    for (let side = -1; side <= 1; side += 2) {
      const ep = new THREE.Group();
      ep.position.set(side * 0.15, 0.3, 0.03);
      ep.rotation.z = side * -0.16;
      ep.rotation.x = -0.08;
      const outer = new THREE.Mesh(earOuterGeo, furMat);
      outer.position.y = 0.24;
      outer.castShadow = true;
      const inner = new THREE.Mesh(earInnerGeo, innerEarMat);
      inner.position.set(0, 0.23, -0.048);
      ep.add(outer, inner);
      headPivot.add(ep);
      earPivots.push(ep);
    }
  } else if (spec.id === 'pip') {
    const earOuterGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.075, 18);
    earOuterGeo.rotateX(Math.PI * 0.5);
    const earInnerGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.082, 16);
    earInnerGeo.rotateX(Math.PI * 0.5);
    earGeos.push(earOuterGeo, earInnerGeo);
    for (let side = -1; side <= 1; side += 2) {
      const ep = new THREE.Group();
      ep.position.set(side * 0.28, 0.26, 0.02);
      ep.rotation.y = side * -0.25;
      const outer = new THREE.Mesh(earOuterGeo, furMat);
      outer.castShadow = true;
      const inner = new THREE.Mesh(earInnerGeo, innerEarMat);
      inner.position.z = -0.01;
      ep.add(outer, inner);
      headPivot.add(ep);
      earPivots.push(ep);
    }
  } else {
    const rOuter = spec.id === 'bramble' ? 0.14 : 0.115;
    const earOuterGeo = new THREE.SphereGeometry(rOuter, 12, 10);
    earOuterGeo.scale(1, 1, 0.58);
    const earInnerGeo = new THREE.SphereGeometry(rOuter * 0.66, 10, 8);
    earInnerGeo.scale(1, 1, 0.5);
    earGeos.push(earOuterGeo, earInnerGeo);
    for (let side = -1; side <= 1; side += 2) {
      const ep = new THREE.Group();
      ep.position.set(side * 0.25, 0.25, 0.02);
      const outer = new THREE.Mesh(earOuterGeo, furMat);
      outer.castShadow = true;
      const inner = new THREE.Mesh(earInnerGeo, innerEarMat);
      inner.position.z = -0.04;
      ep.add(outer, inner);
      headPivot.add(ep);
      earPivots.push(ep);
    }
  }

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.32, 0.48, -0.08);
  const rightArm = new THREE.Group();
  rightArm.position.set(0.32, 0.48, -0.08);

  const buildArm = (armGroup, side) => {
    const sleeve = new THREE.CapsuleGeometry(0.078, 0.28, 5, 10);
    sleeve.rotateX(Math.PI * 0.45);
    sleeve.translate(0, -0.02, -0.18);
    const paw = new THREE.SphereGeometry(0.088, 10, 8);
    paw.translate(side * -0.04, -0.02, -0.35);
    const furArmGeo = mergeGeometriesList([sleeve, paw]);
    const cuffGeo = new THREE.CylinderGeometry(0.082, 0.082, 0.07, 10);
    cuffGeo.rotateX(Math.PI * 0.45);
    cuffGeo.translate(side * -0.02, -0.02, -0.29);
    ownedGeos.push(furArmGeo, cuffGeo);
    armGroup.add(new THREE.Mesh(furArmGeo, furMat), new THREE.Mesh(cuffGeo, leatherMat));
    driverRoot.add(armGroup);
  };
  buildArm(leftArm, -1);
  buildArm(rightArm, 1);

  const wheelColumnGeo = new THREE.CylinderGeometry(0.036, 0.042, 0.42, 8);
  const wheelRimGeo = new THREE.TorusGeometry(0.18, 0.032, 8, 16);
  const spH = new THREE.BoxGeometry(0.32, 0.024, 0.02);
  const spV = new THREE.BoxGeometry(0.16, 0.024, 0.02);
  spV.rotateZ(Math.PI * 0.5);
  spV.translate(0, -0.08, 0);
  const spokeGeo = mergeGeometriesList([spH, spV]);

  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(0, 0.42, -0.56);
  wheelGroup.rotation.x = 0.58;
  const colMesh = new THREE.Mesh(wheelColumnGeo, chromeMat);
  colMesh.rotation.x = Math.PI * 0.5;
  colMesh.position.z = -0.18;
  const steerRim = new THREE.Group();
  steerRim.add(new THREE.Mesh(wheelRimGeo, leatherMat), new THREE.Mesh(spokeGeo, chromeMat));
  wheelGroup.add(colMesh, steerRim);
  driverRoot.add(wheelGroup);

  ownedGeos.push(
    torsoGeo,
    beltGeo,
    collarGeo,
    wheelColumnGeo,
    wheelRimGeo,
    spokeGeo,
    ...earGeos
  );

  return {
    root: driverRoot,
    headPivot,
    earPivots,
    leftArm,
    rightArm,
    steerRim,
  };
}

function buildBodyShell(spec, bodyMat, accentMat, chromeMat, carbonMat, leatherMat, glassMat, headLampMat, tailLampMat, thrusterCoreMat, ownedGeos) {
  const shell = new THREE.Group();
  shell.name = `body-shell-${spec.bodyStyle}`;

  const floorGeo = new THREE.BoxGeometry(1.48, 0.22, 2.88);
  const floor = new THREE.Mesh(floorGeo, carbonMat);
  floor.position.set(0, 0.43, 0.02);
  floor.receiveShadow = true;
  shell.add(floor);

  const skirtGeo = new THREE.BoxGeometry(0.12, 0.14, 1.56);
  for (let s = -1; s <= 1; s += 2) {
    const skirt = new THREE.Mesh(skirtGeo, carbonMat);
    skirt.position.set(s * 0.78, 0.42, 0.0);
    shell.add(skirt);
  }

  const tubGeo = new THREE.BoxGeometry(1.56, 0.44, 2.52);
  const tub = new THREE.Mesh(tubGeo, bodyMat);
  tub.position.set(0, 0.72, 0.06);
  tub.castShadow = true;
  tub.receiveShadow = true;
  shell.add(tub);

  const seatBackGeo = new THREE.BoxGeometry(0.76, 0.68, 0.16);
  const seatHeadGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.18, 12);
  seatHeadGeo.rotateX(Math.PI * 0.5);
  const seatBack = new THREE.Mesh(seatBackGeo, leatherMat);
  seatBack.position.set(0, 1.04, 0.48);
  seatBack.rotation.x = 0.16;
  const seatHead = new THREE.Mesh(seatHeadGeo, leatherMat);
  seatHead.position.set(0, 1.42, 0.54);
  shell.add(seatBack, seatHead);

  const stripeGeo = new THREE.BoxGeometry(0.16, 0.028, 2.48);
  for (let s = -1; s <= 1; s += 2) {
    const stripe = new THREE.Mesh(stripeGeo, accentMat);
    stripe.position.set(s * 0.13, 0.955, 0.04);
    shell.add(stripe);
  }

  const bumperGeo = new THREE.CylinderGeometry(0.085, 0.085, 1.56, 14);
  bumperGeo.rotateZ(Math.PI * 0.5);
  const frontBumper = new THREE.Mesh(bumperGeo, chromeMat);
  frontBumper.position.set(0, 0.45, -1.49);
  frontBumper.castShadow = true;
  const rearBumper = new THREE.Mesh(bumperGeo, chromeMat);
  rearBumper.position.set(0, 0.47, 1.49);
  shell.add(frontBumper, rearBumper);

  const diffuserFinGeo = new THREE.BoxGeometry(0.05, 0.16, 0.26);
  for (let d = -1; d <= 1; d += 1) {
    const fin = new THREE.Mesh(diffuserFinGeo, carbonMat);
    fin.position.set(d * 0.28, 0.36, 1.42);
    shell.add(fin);
  }

  const mirrorStemGeo = new THREE.CylinderGeometry(0.024, 0.028, 0.22, 6);
  const mirrorCapGeo = new THREE.SphereGeometry(0.085, 10, 8);
  mirrorCapGeo.scale(1.25, 0.78, 0.92);
  for (let s = -1; s <= 1; s += 2) {
    const stem = new THREE.Mesh(mirrorStemGeo, chromeMat);
    stem.position.set(s * 0.81, 0.96, -0.44);
    stem.rotation.z = s * -0.58;
    const cap = new THREE.Mesh(mirrorCapGeo, bodyMat);
    cap.position.set(s * 0.91, 1.02, -0.44);
    shell.add(stem, cap);
  }

  const fenderGeo = new THREE.CylinderGeometry(0.47, 0.47, 0.34, 16, 1, false, 0, Math.PI);
  fenderGeo.rotateZ(Math.PI * 0.5);
  const fenderLipGeo = new THREE.TorusGeometry(0.47, 0.026, 6, 16, Math.PI);
  fenderLipGeo.rotateY(Math.PI * 0.5);
  for (let i = 0; i < WHEEL_LOCAL_COORDS.length; i += 1) {
    const wc = WHEEL_LOCAL_COORDS[i];
    const fender = new THREE.Mesh(fenderGeo, spec.bodyStyle === 'jeep' ? accentMat : bodyMat);
    fender.position.set(wc.x * 0.9, 0.64, wc.z);
    const lip = new THREE.Mesh(fenderLipGeo, chromeMat);
    lip.position.set(wc.x * 0.9 + (wc.x < 0 ? -0.17 : 0.17), 0.64, wc.z);
    shell.add(fender, lip);
  }

  const lampHousingGeo = new THREE.CylinderGeometry(0.145, 0.165, 0.18, 12);
  lampHousingGeo.rotateX(Math.PI * 0.5);
  const lampLensGeo = new THREE.SphereGeometry(0.132, 10, 8);
  lampLensGeo.scale(1, 1, 0.45);
  const tailGeo = new THREE.BoxGeometry(0.32, 0.13, 0.08);
  const nozzleGeo = new THREE.CylinderGeometry(0.125, 0.165, 0.36, 12);
  nozzleGeo.rotateX(Math.PI * 0.5);
  const coreGeo = new THREE.CircleGeometry(0.11, 10);

  for (let s = -1; s <= 1; s += 2) {
    const housing = new THREE.Mesh(lampHousingGeo, chromeMat);
    housing.position.set(s * 0.54, 0.72, -1.46);
    const lens = new THREE.Mesh(lampLensGeo, headLampMat);
    lens.position.set(s * 0.54, 0.72, -1.53);
    const tail = new THREE.Mesh(tailGeo, tailLampMat);
    tail.position.set(s * 0.52, 0.72, 1.38);
    const nozzle = new THREE.Mesh(nozzleGeo, chromeMat);
    nozzle.position.set(s * 0.34, 0.56, 1.46);
    const core = new THREE.Mesh(coreGeo, thrusterCoreMat);
    core.position.set(s * 0.34, 0.56, 1.645);
    shell.add(housing, lens, tail, nozzle, core);
  }

  if (spec.bodyStyle === 'roadster') {
    const noseGeo = new THREE.CylinderGeometry(0.56, 0.72, 1.18, 18);
    noseGeo.rotateX(Math.PI * 0.5);
    noseGeo.scale(1.18, 0.62, 1.0);
    const nose = new THREE.Mesh(noseGeo, bodyMat);
    nose.position.set(0, 0.74, -1.06);
    nose.castShadow = true;
    shell.add(nose);

    const grilleGeo = new THREE.TorusGeometry(0.32, 0.048, 8, 20);
    const grille = new THREE.Mesh(grilleGeo, chromeMat);
    grille.scale.set(1.32, 0.78, 1);
    grille.position.set(0, 0.69, -1.62);
    shell.add(grille);

    const barGeo = new THREE.BoxGeometry(0.68, 0.032, 0.04);
    for (let b = -1; b <= 1; b += 1) {
      const bar = new THREE.Mesh(barGeo, chromeMat);
      bar.position.set(0, 0.69 + b * 0.085, -1.62);
      shell.add(bar);
    }

    const hoopGeo = new THREE.TorusGeometry(0.46, 0.048, 8, 18, Math.PI);
    const rollHoop = new THREE.Mesh(hoopGeo, chromeMat);
    rollHoop.position.set(0, 1.02, 0.62);
    rollHoop.castShadow = true;
    shell.add(rollHoop);

    const windGeo = new THREE.BoxGeometry(1.18, 0.34, 0.07);
    const wind = new THREE.Mesh(windGeo, glassMat);
    wind.position.set(0, 1.06, -0.58);
    wind.rotation.x = -0.52;
    shell.add(wind);

    const tailFinGeo = new THREE.BoxGeometry(1.48, 0.14, 0.44);
    const tailFin = new THREE.Mesh(tailFinGeo, accentMat);
    tailFin.position.set(0, 1.06, 1.32);
    tailFin.rotation.x = 0.24;
    tailFin.castShadow = true;
    shell.add(tailFin);

    const sidePipeGeo = new THREE.CylinderGeometry(0.062, 0.078, 1.56, 12);
    sidePipeGeo.rotateX(Math.PI * 0.5);
    const tipGeo = new THREE.TorusGeometry(0.072, 0.018, 6, 12);
    for (let s = -1; s <= 1; s += 2) {
      const pipe = new THREE.Mesh(sidePipeGeo, chromeMat);
      pipe.position.set(s * 0.87, 0.46, 0.14);
      const tip = new THREE.Mesh(tipGeo, chromeMat);
      tip.position.set(s * 0.87, 0.46, 0.92);
      shell.add(pipe, tip);
    }
  } else if (spec.bodyStyle === 'buggy') {
    const noseGeo = new THREE.BoxGeometry(1.16, 0.32, 1.02);
    const nose = new THREE.Mesh(noseGeo, bodyMat);
    nose.position.set(0, 0.76, -1.04);
    nose.rotation.x = 0.22;
    nose.castShadow = true;
    shell.add(nose);

    const cageGeo = new THREE.TorusGeometry(0.62, 0.056, 8, 20, Math.PI);
    const rearCage = new THREE.Mesh(cageGeo, chromeMat);
    rearCage.position.set(0, 0.96, 0.62);
    rearCage.castShadow = true;
    const frontCage = new THREE.Mesh(cageGeo, chromeMat);
    frontCage.position.set(0, 0.92, -0.34);
    frontCage.scale.set(0.92, 0.82, 1);
    shell.add(rearCage, frontCage);

    const railGeo = new THREE.CylinderGeometry(0.046, 0.046, 1.04, 8);
    railGeo.rotateX(Math.PI * 0.5);
    for (let s = -1; s <= 1; s += 2) {
      const rail = new THREE.Mesh(railGeo, chromeMat);
      rail.position.set(s * 0.48, 1.44, 0.15);
      shell.add(rail);
    }

    const engineGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.58, 12);
    engineGeo.rotateX(Math.PI * 0.35);
    const engine = new THREE.Mesh(engineGeo, chromeMat);
    engine.position.set(0, 0.86, 1.08);
    shell.add(engine);

    const stingerGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.68, 10);
    for (let s = -1; s <= 1; s += 2) {
      const stg = new THREE.Mesh(stingerGeo, chromeMat);
      stg.position.set(s * 0.36, 1.04, 1.32);
      stg.rotation.x = 0.65;
      stg.rotation.z = s * -0.18;
      shell.add(stg);
    }

    const wingGeo = new THREE.BoxGeometry(1.74, 0.12, 0.46);
    const wing = new THREE.Mesh(wingGeo, accentMat);
    wing.position.set(0, 1.54, 1.18);
    wing.rotation.x = 0.18;
    wing.castShadow = true;
    shell.add(wing);

    const strutGeo = new THREE.BoxGeometry(0.08, 0.54, 0.22);
    for (let s = -1; s <= 1; s += 2) {
      const st = new THREE.Mesh(strutGeo, chromeMat);
      st.position.set(s * 0.52, 1.24, 1.12);
      shell.add(st);
    }
  } else if (spec.bodyStyle === 'jeep') {
    const hoodGeo = new THREE.BoxGeometry(1.48, 0.44, 1.06);
    const hood = new THREE.Mesh(hoodGeo, bodyMat);
    hood.position.set(0, 0.82, -1.0);
    hood.castShadow = true;
    shell.add(hood);

    const latchGeo = new THREE.BoxGeometry(0.06, 0.14, 0.08);
    for (let s = -1; s <= 1; s += 2) {
      const latch = new THREE.Mesh(latchGeo, chromeMat);
      latch.position.set(s * 0.75, 0.86, -1.24);
      shell.add(latch);
    }

    const windFrameGeo = new THREE.BoxGeometry(1.42, 0.54, 0.09);
    const windFrame = new THREE.Mesh(windFrameGeo, accentMat);
    windFrame.position.set(0, 1.18, -0.5);
    windFrame.rotation.x = -0.18;
    windFrame.castShadow = true;
    shell.add(windFrame);

    const windGlassGeo = new THREE.BoxGeometry(1.22, 0.36, 0.11);
    const windGlass = new THREE.Mesh(windGlassGeo, glassMat);
    windGlass.position.set(0, 1.19, -0.5);
    windGlass.rotation.x = -0.18;
    shell.add(windGlass);

    const barGeo = new THREE.TorusGeometry(0.68, 0.056, 8, 18, Math.PI);
    const rollBar = new THREE.Mesh(barGeo, chromeMat);
    rollBar.position.set(0, 0.94, 0.82);
    rollBar.castShadow = true;
    shell.add(rollBar);

    const spareGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.24, 16);
    spareGeo.rotateX(Math.PI * 0.5);
    const spareHubGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.27, 12);
    spareHubGeo.rotateX(Math.PI * 0.5);
    const spare = new THREE.Mesh(spareGeo, carbonMat);
    spare.position.set(0, 0.86, 1.46);
    spare.castShadow = true;
    const spareHub = new THREE.Mesh(spareHubGeo, chromeMat);
    spareHub.position.set(0, 0.86, 1.46);
    shell.add(spare, spareHub);

    const grillSlatGeo = new THREE.BoxGeometry(0.08, 0.32, 0.05);
    for (let i = -2; i <= 2; i += 1) {
      const slat = new THREE.Mesh(grillSlatGeo, chromeMat);
      slat.position.set(i * 0.17, 0.82, -1.54);
      shell.add(slat);
    }
  } else {
    const hoodGeo = new THREE.BoxGeometry(1.62, 0.4, 1.18);
    const hood = new THREE.Mesh(hoodGeo, bodyMat);
    hood.position.set(0, 0.78, -0.96);
    hood.castShadow = true;
    shell.add(hood);

    const blowerGeo = new THREE.BoxGeometry(0.56, 0.32, 0.66);
    const blower = new THREE.Mesh(blowerGeo, chromeMat);
    blower.position.set(0, 1.12, -0.98);
    blower.castShadow = true;
    shell.add(blower);

    const pulleyGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12);
    pulleyGeo.rotateX(Math.PI * 0.5);
    const pulley = new THREE.Mesh(pulleyGeo, chromeMat);
    pulley.position.set(0, 1.02, -1.35);
    shell.add(pulley);

    const intakeGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.18, 12);
    intakeGeo.rotateX(Math.PI * 0.5);
    for (let i = -1; i <= 1; i += 1) {
      const intake = new THREE.Mesh(intakeGeo, accentMat);
      intake.position.set(i * 0.16, 1.16, -1.34);
      shell.add(intake);
    }

    const headerGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.72, 8);
    headerGeo.rotateX(Math.PI * 0.5);
    for (let s = -1; s <= 1; s += 2) {
      for (let k = 0; k < 2; k += 1) {
        const hdr = new THREE.Mesh(headerGeo, chromeMat);
        hdr.position.set(s * 0.88, 0.48 + k * 0.11, -0.14);
        shell.add(hdr);
      }
    }

    const windGeo = new THREE.BoxGeometry(1.36, 0.34, 0.07);
    const wind = new THREE.Mesh(windGeo, glassMat);
    wind.position.set(0, 1.08, -0.44);
    wind.rotation.x = -0.58;
    shell.add(wind);

    const wingGeo = new THREE.BoxGeometry(1.78, 0.13, 0.42);
    const wing = new THREE.Mesh(wingGeo, accentMat);
    wing.position.set(0, 1.24, 1.3);
    wing.rotation.x = 0.14;
    wing.castShadow = true;
    shell.add(wing);

    const wingLegGeo = new THREE.BoxGeometry(0.09, 0.34, 0.24);
    for (let s = -1; s <= 1; s += 2) {
      const leg = new THREE.Mesh(wingLegGeo, chromeMat);
      leg.position.set(s * 0.64, 1.06, 1.26);
      shell.add(leg);
    }
  }

  batchStaticGroupByMaterial(shell, ownedGeos);
  return shell;
}

export function createToyKart(racerId = 'pip', opts = {}) {
  const spec = getRacerSpec(racerId);
  const isPlayer = opts.isPlayer !== false;
  const pbrBundle = ensureSharedPbr(spec.id, spec.paintHex);
  const ownedGeos = [];
  const ownedMats = [];

  const group = new THREE.Group();
  group.name = `toy-kart-${spec.id}`;

  const stuntPivot = new THREE.Group();
  stuntPivot.name = 'stunt-pivot';
  stuntPivot.rotation.order = 'YXZ';
  group.add(stuntPivot);

  const chassisGroup = new THREE.Group();
  chassisGroup.name = 'chassis-group';
  chassisGroup.rotation.order = 'YXZ';
  stuntPivot.add(chassisGroup);

  const bodyMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: spec.paintHex,
    clearcoat: 1.0,
    clearcoatRoughness: 0.065,
    metalness: 0.68,
    roughness: 0.22,
    envMapIntensity: 1.55,
  });

  const accentMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: spec.accentHex,
    clearcoat: 1.0,
    clearcoatRoughness: 0.085,
    metalness: 0.56,
    roughness: 0.24,
    envMapIntensity: 1.45,
  });

  const chromeMat = createPhysicalAutoMaterial({
    kind: 'chrome',
    color: 0xf0f5fb,
    metalness: 0.96,
    roughness: 0.11,
    clearcoat: 0.55,
    envMapIntensity: 1.85,
  });

  const carbonMat = createPhysicalAutoMaterial({
    kind: 'carbon',
    color: 0x343c4a,
    roughness: 0.42,
    metalness: 0.26,
    clearcoat: 0.48,
    envMapIntensity: 1.25,
  });

  const leatherMat = createPhysicalAutoMaterial({
    kind: 'leather',
    color: 0x241c18,
    roughness: 0.68,
    envMapIntensity: 0.72,
  });

  const glassMat = createPhysicalAutoMaterial({
    kind: 'glass',
    color: 0x9cd8ff,
    roughness: 0.04,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 2.15,
    opacity: 0.66,
  });

  const furMat = new THREE.MeshStandardMaterial({
    color: spec.furHex,
    map: pbrBundle.plushPbr.map,
    normalMap: pbrBundle.plushPbr.normalMap,
    normalScale: new THREE.Vector2(0.58, 0.58),
    roughnessMap: pbrBundle.plushPbr.roughnessMap,
    roughness: 0.92,
    metalness: 0.0,
  });

  const innerEarMat = new THREE.MeshStandardMaterial({
    color: spec.innerEarHex,
    normalMap: pbrBundle.plushPbr.normalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
    roughnessMap: pbrBundle.plushPbr.roughnessMap,
    roughness: 0.90,
    metalness: 0.0,
  });

  const noseMat = createPhysicalAutoMaterial({
    kind: 'clearcoat',
    color: spec.noseHex,
    roughness: 0.26,
    metalness: 0.06,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
  });

  const headLampMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffe49c,
    emissiveIntensity: 1.65,
    roughness: 0.14,
  });

  const tailLampMat = new THREE.MeshStandardMaterial({
    color: 0xff3b5c,
    emissive: 0xff1e42,
    emissiveIntensity: 1.2,
    roughness: 0.22,
  });

  const thrusterCoreMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.92,
  });

  const thrusterFlameMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const plateMat = makePlateMaterial(spec.plate, spec.paintHex);

  ownedMats.push(
    bodyMat,
    accentMat,
    chromeMat,
    carbonMat,
    leatherMat,
    glassMat,
    furMat,
    innerEarMat,
    noseMat,
    headLampMat,
    tailLampMat,
    thrusterCoreMat,
    thrusterFlameMat,
    plateMat
  );

  const pbrSnapshots = [bodyMat, accentMat, chromeMat, carbonMat, leatherMat, furMat, innerEarMat].map((mat) => ({
    mat,
    map: mat.map || null,
    normalMap: mat.normalMap || null,
    roughnessMap: mat.roughnessMap || null,
    metalnessMap: mat.metalnessMap || null,
  }));

  const shell = buildBodyShell(
    spec,
    bodyMat,
    accentMat,
    chromeMat,
    carbonMat,
    leatherMat,
    glassMat,
    headLampMat,
    tailLampMat,
    thrusterCoreMat,
    ownedGeos
  );
  chassisGroup.add(shell);

  const plateGeo = new THREE.PlaneGeometry(0.68, 0.18);
  const plateMesh = new THREE.Mesh(plateGeo, plateMat);
  plateMesh.position.set(0, 0.62, 1.41);
  chassisGroup.add(plateMesh);
  ownedGeos.push(plateGeo);

  const flameGeo = new THREE.ConeGeometry(0.15, 1.05, 10, 1, true);
  flameGeo.translate(0, -0.52, 0);
  flameGeo.rotateX(-Math.PI * 0.5);
  ownedGeos.push(flameGeo);

  const thrusterFlames = [];
  const thrusterHalos = [];
  for (let s = -1; s <= 1; s += 2) {
    const flame = new THREE.Mesh(flameGeo, thrusterFlameMat);
    flame.position.set(s * 0.34, 0.56, 1.64);
    flame.scale.set(0.5, 0.5, 0.25);
    flame.renderOrder = 6;
    chassisGroup.add(flame);
    thrusterFlames.push(flame);

    if (HAS_DOM) {
      const halo = createEmissiveHalo(0x38bdf8, 0.95, 0.55);
      halo.position.set(s * 0.34, 0.56, 1.72);
      chassisGroup.add(halo);
      thrusterHalos.push(halo);
    }
  }

  const driver = buildAnimalDriver(
    spec,
    furMat,
    innerEarMat,
    noseMat,
    accentMat,
    chromeMat,
    leatherMat,
    pbrBundle.knitPbr,
    ownedGeos,
    ownedMats
  );
  driver.root.position.set(0, 0.72, 0.08);
  chassisGroup.add(driver.root);

  const windScarf = createWindScarf({
    segments: 10,
    length: 1.48,
    width: 0.24,
    color: spec.scarfHex,
    roughness: 0.84,
    gravity: 5.2,
    damping: 0.968,
    windGain: 3.1,
    origin: new THREE.Vector3(0, 1.32, 0.26),
  });
  if (windScarf.mesh && windScarf.mesh.material) {
    windScarf.mesh.material.normalMap = pbrBundle.knitPbr.normalMap;
    windScarf.mesh.material.normalScale = new THREE.Vector2(0.45, 0.45);
    windScarf.mesh.material.roughnessMap = pbrBundle.knitPbr.roughnessMap;
    windScarf.mesh.material.needsUpdate = true;
  }
  windScarf.mesh.castShadow = false;
  windScarf.mesh.receiveShadow = false;
  chassisGroup.add(windScarf.mesh);

  const shieldGeo = new THREE.SphereGeometry(1.92, 24, 18);
  const shieldMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPulse: { value: 0 },
      uColorA: { value: new THREE.Color(0x22d3ee) },
      uColorB: { value: new THREE.Color(0xc084fc) },
    },
    vertexShader: SHIELD_VERT,
    fragmentShader: SHIELD_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
  shieldMesh.position.set(0, 0.98, 0.02);
  shieldMesh.visible = false;
  shieldMesh.renderOrder = 8;
  chassisGroup.add(shieldMesh);
  ownedGeos.push(shieldGeo);
  ownedMats.push(shieldMat);

  const headlightRig = createVolumetricHeadlightRig({
    spacing: 1.08,
    height: 0.7,
    z: -1.52,
    pitch: -0.055,
    toeIn: 0.024,
    floorOffset: 0.1,
    length: 14.5,
    nearRadius: 0.12,
    farRadius: 1.85,
    coreNearRadius: 0.08,
    coreFarRadius: 0.85,
    spillNearWidth: 0.44,
    spillFarWidth: 3.0,
    color: 0xfff0c2,
    coreColor: 0xfffbe8,
    spillColor: 0xffe6aa,
    intensity: isPlayer ? 0.56 : 0.22,
  });
  chassisGroup.add(headlightRig.group);

  const contactAo = createGroundedContactAo({
    wheels: 4,
    width: 2.38,
    length: 3.45,
    wheelBase: 2.06,
    trackWidth: 1.9,
    tireWidth: 0.48,
    tireLength: 0.78,
    opacity: 0.86,
    tireOpacity: 0.92,
    groundOffset: 0.032,
  });
  group.add(contactAo.group);

  const baseTireRadius = spec.bodyStyle === 'jeep' ? 0.44 : spec.bodyStyle === 'buggy' ? 0.43 : 0.40;
  const baseTireWidth = spec.bodyStyle === 'muscle' ? 0.36 : 0.34;

  const pistonGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.52, 8);
  const coilParts = [];
  for (let r = 0; r < 5; r += 1) {
    const ring = new THREE.TorusGeometry(0.092, 0.022, 6, 12);
    ring.rotateX(Math.PI * 0.5);
    ring.rotateZ(0.14);
    ring.translate(0, -0.18 + r * 0.09, 0);
    coilParts.push(ring);
  }
  const coilSpringGeo = mergeGeometriesList(coilParts);
  ownedGeos.push(pistonGeo, coilSpringGeo);

  const wheelSteerPivots = [];
  const wheelAssemblies = [];
  const wheelRadii = [];
  const coilStruts = [];

  for (let i = 0; i < WHEEL_LOCAL_COORDS.length; i += 1) {
    const wc = WHEEL_LOCAL_COORDS[i];
    const isRearMuscle = spec.bodyStyle === 'muscle' && !wc.front;
    const wRadius = isRearMuscle ? baseTireRadius * 1.08 : baseTireRadius;
    const wWidth = isRearMuscle ? baseTireWidth * 1.24 : baseTireWidth;
    const wTireStyle = spec.bodyStyle === 'muscle' && wc.front ? 'street' : spec.tireStyle;

    const pivot = new THREE.Group();
    pivot.position.set(wc.x, wRadius, wc.z);

    const assembly = createDetailedWheelAssembly({
      radius: wRadius,
      width: wWidth,
      spokes: spec.spokes || 5,
      tireStyle: wTireStyle,
      rimColor: spec.rimHex || 0xe2e8f0,
      caliperColor: spec.caliperHex || spec.paintHex,
      hasRotor: true,
      side: wc.x < 0 ? 'left' : 'right',
    });

    if (assembly.tireMesh && assembly.tireMesh.material) {
      pbrSnapshots.push({
        mat: assembly.tireMesh.material,
        map: assembly.tireMesh.material.map || null,
        normalMap: assembly.tireMesh.material.normalMap || null,
        roughnessMap: assembly.tireMesh.material.roughnessMap || null,
        metalnessMap: null,
      });
    }
    if (assembly.rotorMesh && assembly.rotorMesh.material) {
      pbrSnapshots.push({
        mat: assembly.rotorMesh.material,
        map: assembly.rotorMesh.material.map || null,
        normalMap: assembly.rotorMesh.material.normalMap || null,
        roughnessMap: assembly.rotorMesh.material.roughnessMap || null,
        metalnessMap: null,
      });
    }

    pivot.add(assembly.wheelGroup);
    stuntPivot.add(pivot);
    wheelSteerPivots.push(pivot);
    wheelAssemblies.push(assembly);
    wheelRadii.push(wRadius);

    const coil = buildCoiloverStrut(pistonGeo, coilSpringGeo, chromeMat, accentMat);
    coil.strut.position.set(wc.x * 0.78, 0.62, wc.z);
    coil.strut.rotation.z = wc.x < 0 ? -0.22 : 0.22;
    stuntPivot.add(coil.strut);
    coilStruts.push(coil);
  }

  let shadowCasterCount = 0;
  group.traverse((obj) => {
    if (obj && obj.isMesh && obj.castShadow) {
      shadowCasterCount += 1;
    }
  });

  let shieldActive = false;
  let shieldOpacity = 0;
  let shieldPulse = 0;
  let wheelAngle = 0;
  let clock = 0;

  const _scarfAnchor = new THREE.Vector3(0, 1.32, 0.26);
  const _scarfWind = new THREE.Vector3(0, 1.2, 8.0);
  const _wheelLocal = new THREE.Vector3();

  function setShieldActive(on, pulse = 0) {
    shieldActive = Boolean(on);
    if (pulse > 0) shieldPulse = Math.max(shieldPulse, pulse);
    if (shieldActive) {
      shieldMesh.visible = true;
    }
  }

  function setHeadlightIntensity(val) {
    headlightRig.setIntensity(val);
  }

  function setPbrEnabled(on) {
    const usePbr = Boolean(on);
    for (let i = 0; i < pbrSnapshots.length; i += 1) {
      const snap = pbrSnapshots[i];
      snap.mat.map = usePbr ? snap.map : null;
      snap.mat.normalMap = usePbr ? snap.normalMap : null;
      snap.mat.roughnessMap = usePbr ? snap.roughnessMap : null;
      if ('metalnessMap' in snap.mat) {
        snap.mat.metalnessMap = usePbr ? snap.metalnessMap : null;
      }
      snap.mat.needsUpdate = true;
    }
  }

  function setContactAoVisible(on) {
    contactAo.setVisible(Boolean(on));
  }

  function resetScarf() {
    windScarf.reset(_scarfAnchor);
  }

  function getWheelContactPoints(out = null) {
    const pts = out || [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
    ];
    group.updateMatrixWorld(true);
    for (let i = 0; i < 4; i += 1) {
      const pivot = wheelSteerPivots[i];
      _wheelLocal.set(0, -wheelRadii[i] + 0.04, 0).applyMatrix4(pivot.matrixWorld);
      pts[i].x = _wheelLocal.x;
      pts[i].y = _wheelLocal.y;
      pts[i].z = _wheelLocal.z;
    }
    return pts;
  }

  function update(dt, state = {}) {
    const cdt = Math.min(0.05, Math.max(0.001, Number(dt) || 0.016));
    clock += cdt;

    const speed = Number.isFinite(state.speed) ? state.speed : 0;
    const steer = Number.isFinite(state.steer) ? state.steer : 0;
    const slip = Number.isFinite(state.slipAngle) ? state.slipAngle : 0;
    const heave = Number.isFinite(state.heave) ? state.heave : 0;
    const pitch = Number.isFinite(state.pitch) ? state.pitch : 0;
    const roll = Number.isFinite(state.roll) ? state.roll : 0;
    const airPitch = Number.isFinite(state.airPitch) ? state.airPitch : 0;
    const airRoll = Number.isFinite(state.airRoll) ? state.airRoll : 0;
    const airYaw = Number.isFinite(state.airYaw) ? state.airYaw : 0;
    const airHeight = Number.isFinite(state.airHeight) ? state.airHeight : 0;
    const groundY = Number.isFinite(state.groundY) ? state.groundY : group.position.y;
    const overdrive = Number.isFinite(state.overdrive) ? state.overdrive : 0;
    const braking = Boolean(state.braking);
    const noHands = Number.isFinite(state.noHands) ? state.noHands : 0;
    const wheelBounces = Array.isArray(state.wheelBounces) ? state.wheelBounces : [0, 0, 0, 0];

    stuntPivot.rotation.set(airPitch, airYaw, airRoll);
    chassisGroup.position.y = heave;
    chassisGroup.rotation.set(pitch, 0, roll);

    wheelAngle -= (speed / Math.max(0.25, baseTireRadius)) * cdt;
    const steerVisual = THREE.MathUtils.clamp(-steer * 0.44, -0.48, 0.48);

    for (let i = 0; i < 4; i += 1) {
      const wc = WHEEL_LOCAL_COORDS[i];
      const bounce = Number.isFinite(wheelBounces[i]) ? wheelBounces[i] : 0;
      const pivot = wheelSteerPivots[i];
      pivot.position.y = wheelRadii[i] + bounce * 0.55;
      if (wc.front) {
        pivot.rotation.y = steerVisual;
      }
      wheelAssemblies[i].setSpin(wheelAngle);

      const coil = coilStruts[i];
      const compressionScale = THREE.MathUtils.clamp(1.0 + (heave - bounce * 0.55) * 1.65, 0.58, 1.45);
      coil.strut.position.y = 0.62 + heave * 0.5 + bounce * 0.28;
      coil.springGroup.scale.y = compressionScale;
    }

    driver.root.rotation.z = THREE.MathUtils.lerp(driver.root.rotation.z, -steer * 0.26 - slip * 0.22, 10 * cdt);
    driver.root.rotation.x = THREE.MathUtils.lerp(
      driver.root.rotation.x,
      -overdrive * 0.16 - noHands * 0.24 + (braking ? 0.14 : 0),
      10 * cdt
    );
    driver.headPivot.rotation.y = THREE.MathUtils.lerp(driver.headPivot.rotation.y, -steer * 0.34, 12 * cdt);
    driver.headPivot.rotation.z = THREE.MathUtils.lerp(
      driver.headPivot.rotation.z,
      -steer * 0.15 + Math.sin(clock * 8.5) * 0.04 * noHands,
      10 * cdt
    );
    driver.steerRim.rotation.z = steer * 0.85;

    const armRaise = THREE.MathUtils.clamp(noHands, 0, 1);
    const cheerWave = Math.sin(clock * 14) * 0.18 * armRaise;
    driver.leftArm.rotation.x = THREE.MathUtils.lerp(driver.leftArm.rotation.x, armRaise * 2.15 + cheerWave, 14 * cdt);
    driver.leftArm.rotation.z = THREE.MathUtils.lerp(driver.leftArm.rotation.z, armRaise * 0.55, 14 * cdt);
    driver.rightArm.rotation.x = THREE.MathUtils.lerp(driver.rightArm.rotation.x, armRaise * 2.15 - cheerWave, 14 * cdt);
    driver.rightArm.rotation.z = THREE.MathUtils.lerp(driver.rightArm.rotation.z, -armRaise * 0.55, 14 * cdt);

    for (let i = 0; i < driver.earPivots.length; i += 1) {
      const ep = driver.earPivots[i];
      const side = i === 0 ? -1 : 1;
      const windBend = THREE.MathUtils.clamp(speed * 0.014 + overdrive * 0.35, 0, 0.78);
      const bounceWiggle = Math.sin(clock * 11 + i * 1.4) * (0.06 + Math.abs(heave) * 0.4);
      if (spec.id === 'clover') {
        ep.rotation.x = -0.08 - windBend + bounceWiggle;
        ep.rotation.z = side * (-0.16 - steer * 0.14);
      } else {
        ep.rotation.x = -windBend * 0.25 + bounceWiggle * 0.5;
      }
    }

    const thrust = THREE.MathUtils.clamp(overdrive + (speed > 28 ? 0.18 : 0.05), 0.05, 1.45);
    const pulse = 0.88 + 0.22 * Math.sin(clock * 36);
    thrusterCoreMat.color.setHex(overdrive > 0.2 ? 0xa5f3fc : 0x38bdf8);
    thrusterFlameMat.opacity = THREE.MathUtils.clamp(0.18 + overdrive * 0.72, 0.12, 0.94);
    for (let i = 0; i < thrusterFlames.length; i += 1) {
      const f = thrusterFlames[i];
      const fScale = (0.45 + overdrive * 1.15) * pulse;
      f.scale.set(0.65 + overdrive * 0.55, 0.65 + overdrive * 0.55, thrust * fScale);
      f.visible = thrust > 0.08;
    }
    for (let i = 0; i < thrusterHalos.length; i += 1) {
      const h = thrusterHalos[i];
      const hs = (0.45 + overdrive * 1.25) * pulse;
      h.scale.set(hs, hs, 1);
      h.material.opacity = THREE.MathUtils.clamp(0.15 + overdrive * 0.68, 0.12, 0.9);
    }

    tailLampMat.emissiveIntensity = braking ? 3.2 : 1.15;

    const targetShieldOp = shieldActive ? 1.0 : 0.0;
    shieldOpacity += (targetShieldOp - shieldOpacity) * Math.min(1, cdt * 10);
    shieldPulse = Math.max(0, shieldPulse - cdt * 3.5);
    shieldMat.uniforms.uTime.value = clock;
    shieldMat.uniforms.uOpacity.value = shieldOpacity;
    shieldMat.uniforms.uPulse.value = shieldPulse;
    shieldMesh.visible = shieldOpacity > 0.015;
    if (shieldMesh.visible) {
      const sPop = 1 + shieldPulse * 0.14 + Math.sin(clock * 7.5) * 0.025;
      shieldMesh.scale.setScalar(sPop);
    }

    _scarfWind.set(
      -steer * 4.5 - slip * 9.5 + Math.sin(clock * 4.2) * 1.6,
      1.6 + Math.abs(airHeight) * 0.35 + overdrive * 2.4,
      5.8 + Math.max(4, speed) * 0.48 + overdrive * 9.5
    );
    windScarf.update(cdt, _scarfAnchor, _scarfWind);

    contactAo.updateGrounded(groundY, 0, 0, steerVisual);
  }

  function dispose() {
    contactAo.dispose();
    headlightRig.dispose();
    windScarf.dispose();
    for (let i = 0; i < wheelAssemblies.length; i += 1) {
      wheelAssemblies[i].dispose();
    }
    for (let i = 0; i < ownedGeos.length; i += 1) {
      ownedGeos[i].dispose();
    }
    for (let i = 0; i < ownedMats.length; i += 1) {
      if (ownedMats[i].map && ownedMats[i] === plateMat) {
        ownedMats[i].map.dispose();
      }
      ownedMats[i].dispose();
    }
  }

  return {
    group,
    stuntPivot,
    chassisGroup,
    racerId: spec.id,
    spec,
    contactAo,
    headlightRig,
    windScarf,
    wheelAssemblies,
    pbrSets: [pbrBundle.paintPbr, pbrBundle.chromePbr, pbrBundle.tirePbr, pbrBundle.plushPbr, pbrBundle.knitPbr],
    shadowCasterCount,
    update,
    setShieldActive,
    setHeadlightIntensity,
    setPbrEnabled,
    setContactAoVisible,
    getWheelContactPoints,
    resetScarf,
    dispose,
  };
}
