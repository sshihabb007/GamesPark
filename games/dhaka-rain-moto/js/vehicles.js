import {
  THREE,
  createContactShadowDecal,
  createEmissiveHalo,
  createWetReflectionStreak,
  createVolumetricBeam,
  createLicensePlateTexture,
  createBanglaSignTexture,
} from '../../../js/three-cinema.js';
import {
  solveTwoBoneIK,
  createWindScarf,
} from '../../../js/three-realism.js';

export function mergeColoredGeometries(parts) {
  const nonIndexed = [];
  let totalVerts = 0;

  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    const src = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    if (!src.attributes.normal) src.computeVertexNormals();

    const mat = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const euler = new THREE.Euler(
      part.rot ? part.rot[0] : 0,
      part.rot ? part.rot[1] : 0,
      part.rot ? part.rot[2] : 0
    );
    q.setFromEuler(euler);
    const pos = new THREE.Vector3(
      part.pos ? part.pos[0] : 0,
      part.pos ? part.pos[1] : 0,
      part.pos ? part.pos[2] : 0
    );
    const scl = new THREE.Vector3(
      part.scale ? part.scale[0] : 1,
      part.scale ? part.scale[1] : 1,
      part.scale ? part.scale[2] : 1
    );
    mat.compose(pos, q, scl);
    src.applyMatrix4(mat);

    const count = src.attributes.position.count;
    totalVerts += count;
    nonIndexed.push({ geo: src, color: new THREE.Color(part.color !== undefined ? part.color : 0xffffff), count });
    if (part.dispose !== false) part.geo.dispose();
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);

  let vOff = 0;
  for (let i = 0; i < nonIndexed.length; i += 1) {
    const { geo, color, count } = nonIndexed[i];
    const pArr = geo.attributes.position.array;
    const nArr = geo.attributes.normal.array;
    const uAttr = geo.attributes.uv;

    positions.set(pArr, vOff * 3);
    normals.set(nArr, vOff * 3);

    if (uAttr) {
      uvs.set(uAttr.array, vOff * 2);
    }
    for (let j = 0; j < count; j += 1) {
      const cIdx = (vOff + j) * 3;
      colors[cIdx] = color.r;
      colors[cIdx + 1] = color.g;
      colors[cIdx + 2] = color.b;
    }

    vOff += count;
    geo.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.computeBoundingSphere();
  return merged;
}

export function createTwinBusVolumetricBeam(color = 0xfff0c4, length = 26, radius = 2.75, opacity = 0.24) {
  const mkCone = (offsetX) => {
    const g = new THREE.ConeGeometry(radius, length, 14, 1, true);
    g.translate(0, -length * 0.5, 0);
    g.rotateX(Math.PI / 2);
    g.translate(offsetX, 0, 0);
    return g;
  };
  const merged = mergeColoredGeometries([
    { geo: mkCone(-0.82), color: 0xffffff },
    { geo: mkCone(0.82), color: 0xffffff },
  ]);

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
        float axial = smoothstep(0.0, 0.2, vUv.y) * pow(1.0 - vUv.y, 1.3);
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

  const mesh = new THREE.Mesh(merged, mat);
  mesh.renderOrder = 5;
  return mesh;
}

function createBengaliScarfTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#d91642';
  ctx.fillRect(0, 0, 64, 256);

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 9, 256);
  ctx.fillRect(55, 0, 9, 256);

  ctx.fillStyle = '#fde68a';
  ctx.fillRect(11, 0, 3, 256);
  ctx.fillRect(50, 0, 3, 256);

  for (let y = 0; y < 256; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? 'rgba(250,204,21,0.38)' : 'rgba(136,19,55,0.42)';
    ctx.fillRect(14, y, 36, 4);
  }
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 234, 64, 12);
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(0, 246, 64, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createDashTexture() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#07101f';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 120, 56);

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(38, 36, 18, Math.PI * 0.8, Math.PI * 2.1);
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(68, 16, 44, 10);
  ctx.fillStyle = '#10b981';
  ctx.fillRect(68, 32, 34, 8);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(68, 45, 22, 6);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildMergedWheelRig(radius, width, wheelTex) {
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 18, 1, true);
  tireGeo.rotateZ(Math.PI / 2);
  const leftCap = new THREE.CircleGeometry(radius, 18);
  leftCap.rotateY(-Math.PI / 2);
  leftCap.translate(-width * 0.5, 0, 0);
  const rightCap = new THREE.CircleGeometry(radius, 18);
  rightCap.rotateY(Math.PI / 2);
  rightCap.translate(width * 0.5, 0, 0);

  const merged = mergeColoredGeometries([
    { geo: tireGeo, color: 0x181e28 },
    { geo: leftCap, color: 0xffffff },
    { geo: rightCap, color: 0xffffff },
  ]);

  const mat = new THREE.MeshStandardMaterial({
    map: wheelTex.crisp,
    vertexColors: true,
    roughness: 0.62,
    metalness: 0.28,
  });
  const mesh = new THREE.Mesh(merged, mat);
  return { mesh, mat, geo: merged };
}

function buildLimbGeometry(rTop, rBot, length, colorHex, jointColorHex) {
  const parts = [
    { geo: new THREE.CylinderGeometry(rBot, rTop, length, 8), pos: [0, length * 0.5, 0], color: colorHex },
    { geo: new THREE.SphereGeometry(rTop * 1.04, 8, 6), pos: [0, 0, 0], color: jointColorHex !== undefined ? jointColorHex : colorHex },
  ];
  return mergeColoredGeometries(parts);
}

const UP_AXIS = new THREE.Vector3(0, 1, 0);
const limbDirScratch = new THREE.Vector3();
const ikShoulderL = new THREE.Vector3();
const ikShoulderR = new THREE.Vector3();
const ikHipL = new THREE.Vector3();
const ikHipR = new THREE.Vector3();
const ikGripL = new THREE.Vector3();
const ikGripR = new THREE.Vector3();
const ikPegL = new THREE.Vector3();
const ikPegR = new THREE.Vector3();
const ikCollarPos = new THREE.Vector3();
const scarfWindVec = new THREE.Vector3();

const POLE_ARM_L = new THREE.Vector3(-0.74, -0.44, 0.5);
const POLE_ARM_R = new THREE.Vector3(0.74, -0.44, 0.5);
const POLE_LEG_L = new THREE.Vector3(-0.4, 0.2, -0.89);
const POLE_LEG_R = new THREE.Vector3(0.4, 0.2, -0.89);

function orientLimbMesh(mesh, startPos, endPos, restLength) {
  limbDirScratch.subVectors(endPos, startPos);
  const len = limbDirScratch.length();
  mesh.position.copy(startPos);
  if (len > 1e-4) {
    limbDirScratch.multiplyScalar(1 / len);
    mesh.quaternion.setFromUnitVectors(UP_AXIS, limbDirScratch);
    mesh.scale.set(1, len / restLength, 1);
  }
}

export function createPlayerMotorcycleRig({ metalPbr, wheelTex }) {
  const root = new THREE.Group();
  const leanGroup = new THREE.Group();
  root.add(leanGroup);

  const blockyGeo = mergeColoredGeometries([
    { geo: new THREE.BoxGeometry(0.42, 0.44, 1.82), pos: [0, 0.58, 0], color: 0x7d8594 },
    { geo: new THREE.BoxGeometry(0.24, 0.54, 0.54), pos: [0, 0.27, -0.68], color: 0x4b525e },
    { geo: new THREE.BoxGeometry(0.26, 0.54, 0.54), pos: [0, 0.27, 0.68], color: 0x4b525e },
    { geo: new THREE.BoxGeometry(0.92, 0.08, 0.1), pos: [0, 1.0, -0.52], color: 0x9ca3af },
    { geo: new THREE.BoxGeometry(0.5, 0.62, 0.34), pos: [0, 1.18, 0.1], color: 0x6b7280 },
    { geo: new THREE.BoxGeometry(0.32, 0.32, 0.32), pos: [0, 1.66, 0.04], color: 0x94a3b8 },
  ]);
  const blockyMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const blockyMesh = new THREE.Mesh(blockyGeo, blockyMat);
  const blockyGroup = new THREE.Group();
  blockyGroup.add(blockyMesh);
  blockyGroup.visible = false;
  leanGroup.add(blockyGroup);

  const detailedGroup = new THREE.Group();
  leanGroup.add(detailedGroup);

  const chassisPbrMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    normalMap: metalPbr.normalMap,
    normalScale: new THREE.Vector2(0.52, 0.52),
    roughnessMap: metalPbr.roughnessMap,
    roughness: 0.4,
    metalness: 0.62,
    envMapIntensity: 1.2,
  });
  const chassisFlatMat = new THREE.MeshLambertMaterial({ vertexColors: true });

  const riderMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.68,
    metalness: 0.12,
    envMapIntensity: 0.65,
  });
  const riderFlatMat = new THREE.MeshLambertMaterial({ vertexColors: true });

  const chassisParts = [
    { geo: new THREE.BoxGeometry(0.3, 0.34, 0.96), pos: [0, 0.56, 0.04], color: 0x202736 },
    { geo: new THREE.BoxGeometry(0.42, 0.26, 0.52), pos: [0, 0.5, -0.02], color: 0x3b4454 },
    { geo: new THREE.BoxGeometry(0.46, 0.05, 0.42), pos: [0, 0.56, -0.02], color: 0x64748b },
    { geo: new THREE.BoxGeometry(0.46, 0.05, 0.42), pos: [0, 0.48, -0.02], color: 0x64748b },
    { geo: new THREE.BoxGeometry(0.42, 0.32, 0.72), pos: [0, 0.88, -0.18], rot: [0.1, 0, 0], color: 0xbe123c },
    { geo: new THREE.BoxGeometry(0.46, 0.14, 0.52), pos: [0, 0.9, -0.22], rot: [0.12, 0, 0], color: 0xe11d48 },
    { geo: new THREE.BoxGeometry(0.47, 0.045, 0.48), pos: [0, 0.92, -0.2], color: 0xf59e0b },
    { geo: new THREE.BoxGeometry(0.34, 0.16, 0.88), pos: [0, 0.82, 0.44], rot: [-0.08, 0, 0], color: 0x111827 },
    { geo: new THREE.BoxGeometry(0.32, 0.16, 0.64), pos: [0, 0.74, 0.68], rot: [0.14, 0, 0], color: 0x9f1239 },
    { geo: new THREE.BoxGeometry(0.38, 0.05, 0.16), pos: [0, 0.88, 0.86], color: 0xcbd5e1 },
    { geo: new THREE.BoxGeometry(0.26, 0.07, 0.46), pos: [0, 0.68, 0.84], rot: [-0.42, 0, 0], color: 0x1e293b },
    { geo: new THREE.BoxGeometry(0.1, 0.1, 0.58), pos: [-0.13, 0.42, 0.44], rot: [0.06, 0, 0], color: 0x334155 },
    { geo: new THREE.BoxGeometry(0.1, 0.1, 0.58), pos: [0.13, 0.42, 0.44], rot: [0.06, 0, 0], color: 0x334155 },
    { geo: new THREE.CylinderGeometry(0.068, 0.05, 0.92, 10), pos: [0.28, 0.45, 0.42], rot: [Math.PI / 2 - 0.16, 0, 0], color: 0x94a3b8 },
    { geo: new THREE.CylinderGeometry(0.036, 0.036, 0.54, 8), pos: [0.24, 0.36, -0.06], rot: [Math.PI / 2 + 0.18, 0, 0], color: 0x64748b },
    { geo: new THREE.BoxGeometry(0.04, 0.1, 0.42), pos: [0.35, 0.48, 0.46], rot: [-0.16, 0, 0], color: 0xe2e8f0 },
    { geo: new THREE.CylinderGeometry(0.024, 0.024, 0.16, 8), pos: [-0.27, 0.36, 0.04], rot: [0, 0, Math.PI / 2], color: 0x94a3b8 },
    { geo: new THREE.CylinderGeometry(0.024, 0.024, 0.16, 8), pos: [0.27, 0.36, 0.04], rot: [0, 0, Math.PI / 2], color: 0x94a3b8 },
  ];
  const chassisGeo = mergeColoredGeometries(chassisParts);
  const chassisMesh = new THREE.Mesh(chassisGeo, chassisPbrMat);
  detailedGroup.add(chassisMesh);

  // Turning Steering Fork + Handlebar + Windscreen + Speedometer Pivot Group
  const forkGroup = new THREE.Group();
  forkGroup.position.set(0, 0.94, -0.54);
  detailedGroup.add(forkGroup);

  const forkParts = [
    { geo: new THREE.CylinderGeometry(0.032, 0.032, 0.82, 8), pos: [-0.14, -0.26, -0.11], rot: [0.3, 0, 0], color: 0xdbe4ef },
    { geo: new THREE.CylinderGeometry(0.032, 0.032, 0.82, 8), pos: [0.14, -0.26, -0.11], rot: [0.3, 0, 0], color: 0xdbe4ef },
    { geo: new THREE.BoxGeometry(0.36, 0.06, 0.12), pos: [0, 0.04, -0.04], color: 0x1e293b },
    { geo: new THREE.BoxGeometry(0.24, 0.08, 0.54), pos: [0, -0.32, -0.22], rot: [0.22, 0, 0], color: 0xbe123c },
    { geo: new THREE.BoxGeometry(0.32, 0.24, 0.24), pos: [0, 0.0, -0.16], rot: [0.14, 0, 0], color: 0x1e293b },
    { geo: new THREE.CylinderGeometry(0.022, 0.022, 0.88, 8), pos: [0, 0.12, 0.02], rot: [0, 0, Math.PI / 2], color: 0xdbe4ef },
    { geo: new THREE.CylinderGeometry(0.03, 0.03, 0.16, 8), pos: [-0.41, 0.12, 0.03], rot: [0, 0, Math.PI / 2], color: 0x111827 },
    { geo: new THREE.CylinderGeometry(0.03, 0.03, 0.16, 8), pos: [0.41, 0.12, 0.03], rot: [0, 0, Math.PI / 2], color: 0x111827 },
    { geo: new THREE.CylinderGeometry(0.011, 0.011, 0.16, 6), pos: [-0.32, 0.2, 0.0], rot: [0, 0, 0.3], color: 0x94a3b8 },
    { geo: new THREE.CylinderGeometry(0.011, 0.011, 0.16, 6), pos: [0.32, 0.2, 0.0], rot: [0, 0, -0.3], color: 0x94a3b8 },
    { geo: new THREE.BoxGeometry(0.13, 0.075, 0.03), pos: [-0.37, 0.26, -0.01], rot: [0, 0.22, 0], color: 0x1f2937 },
    { geo: new THREE.BoxGeometry(0.13, 0.075, 0.03), pos: [0.37, 0.26, -0.01], rot: [0, -0.22, 0], color: 0x1f2937 },
  ];
  const forkGeo = mergeColoredGeometries(forkParts);
  const forkMesh = new THREE.Mesh(forkGeo, chassisPbrMat);
  forkGroup.add(forkMesh);

  // Translucent tinted glass windscreen (never blocks Rider-Cockpit view!)
  const windscreenGeo = new THREE.BoxGeometry(0.3, 0.17, 0.016);
  const windscreenMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.14,
    metalness: 0.16,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const windscreenMesh = new THREE.Mesh(windscreenGeo, windscreenMat);
  windscreenMesh.position.set(0, 0.2, -0.2);
  windscreenMesh.rotation.x = -0.52;
  windscreenMesh.renderOrder = 3;
  forkGroup.add(windscreenMesh);

  const dashTex = createDashTexture();
  const dashMat = new THREE.MeshBasicMaterial({ map: dashTex, color: 0xffffff, toneMapped: false });
  const dashMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.11), dashMat);
  dashMesh.position.set(0, 0.17, -0.07);
  dashMesh.rotation.x = -0.52;
  forkGroup.add(dashMesh);

  const lampGeo = mergeColoredGeometries([
    { geo: new THREE.BoxGeometry(0.24, 0.16, 0.06), pos: [0, 0.02, -0.29], color: 0xfff8df },
    { geo: new THREE.BoxGeometry(0.08, 0.06, 0.05), pos: [-0.21, -0.02, -0.19], color: 0xf59e0b },
    { geo: new THREE.BoxGeometry(0.08, 0.06, 0.05), pos: [0.21, -0.02, -0.19], color: 0xf59e0b },
  ]);
  const lampMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const lampMesh = new THREE.Mesh(lampGeo, lampMat);
  forkGroup.add(lampMesh);

  const headlampBeam = createVolumetricBeam(0xfff1c9, 24, 3.8, 0.28);
  headlampBeam.position.set(0, -0.02, -0.32);
  headlampBeam.rotation.x = -0.07;
  forkGroup.add(headlampBeam);

  const headHalo = createEmissiveHalo(0xffe7aa, 1.55, 0.78);
  headHalo.position.set(0, 0.02, -0.34);
  forkGroup.add(headHalo);

  // Spinning Front & Rear Wheels (clamped travel so tires never detach!)
  const frontWheel = buildMergedWheelRig(0.34, 0.14, wheelTex);
  const frontWheelBaseY = -0.6;
  frontWheel.mesh.position.set(0, frontWheelBaseY, -0.24);
  forkGroup.add(frontWheel.mesh);

  const rearWheel = buildMergedWheelRig(0.35, 0.18, wheelTex);
  const rearWheelBaseY = 0.35;
  rearWheel.mesh.position.set(0, rearWheelBaseY, 0.72);
  detailedGroup.add(rearWheel.mesh);

  // Rear Plate, Brake Taillamp & White Reverse/License Glow
  const plateTex = createLicensePlateTexture('DHAKA LA-15', '#f8fafc', '#0f172a', '#10b981');
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTex });
  const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.085), plateMat);
  plateMesh.position.set(0, 0.56, 0.99);
  detailedGroup.add(plateMesh);

  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2244, toneMapped: false });
  const tailMesh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.06), tailMat);
  tailMesh.position.set(0, 0.77, 0.98);
  detailedGroup.add(tailMesh);

  const reverseLampMat = new THREE.MeshBasicMaterial({ color: 0x334155, toneMapped: false });
  const reverseLampMesh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.045, 0.05), reverseLampMat);
  reverseLampMesh.position.set(0, 0.635, 0.985);
  detailedGroup.add(reverseLampMesh);

  const tailHalo = createEmissiveHalo(0xff2048, 1.38, 0.9);
  tailHalo.position.set(0, 0.77, 1.05);
  leanGroup.add(tailHalo);

  const reverseHalo = createEmissiveHalo(0xe0f2fe, 1.15, 0.88);
  reverseHalo.position.set(0, 0.635, 1.05);
  reverseHalo.visible = false;
  leanGroup.add(reverseHalo);

  // Rider Torso + Backpack + Helmet (hidden cleanly in Rider-Cockpit Cam)
  const riderTorsoGroup = new THREE.Group();
  riderTorsoGroup.position.set(0, 0.92, 0.22);
  detailedGroup.add(riderTorsoGroup);

  const torsoParts = [
    { geo: new THREE.BoxGeometry(0.46, 0.54, 0.28), pos: [0, 0.34, -0.08], rot: [-0.22, 0, 0], color: 0x1b2738 },
    { geo: new THREE.BoxGeometry(0.48, 0.065, 0.3), pos: [0, 0.42, -0.09], rot: [-0.22, 0, 0], color: 0x38bdf8 },
    { geo: new THREE.BoxGeometry(0.34, 0.42, 0.17), pos: [0, 0.36, 0.09], rot: [-0.2, 0, 0], color: 0x0f172a },
    { geo: new THREE.BoxGeometry(0.35, 0.06, 0.18), pos: [0, 0.44, 0.08], rot: [-0.2, 0, 0], color: 0xf59e0b },
    { geo: new THREE.CylinderGeometry(0.085, 0.095, 0.1, 8), pos: [0, 0.58, -0.14], color: 0xe11d48 },
    { geo: new THREE.SphereGeometry(0.21, 14, 12), pos: [0, 0.72, -0.19], scale: [0.95, 1.0, 1.12], color: 0xf1f5f9 },
    { geo: new THREE.BoxGeometry(0.31, 0.12, 0.15), pos: [0, 0.7, -0.36], color: 0x0c4a6e },
    { geo: new THREE.BoxGeometry(0.11, 0.055, 0.34), pos: [0, 0.91, -0.18], color: 0xe11d48 },
  ];
  const torsoGeo = mergeColoredGeometries(torsoParts);
  const torsoMesh = new THREE.Mesh(torsoGeo, riderMat);
  riderTorsoGroup.add(torsoMesh);

  // Articulated 2-Bone IK Limbs (REQ-21): Arms -> Turning Handlebar Grips, Legs -> Footpegs
  const UPPER_ARM_LEN = 0.45;
  const FORE_ARM_LEN = 0.43;
  const THIGH_LEN = 0.39;
  const SHIN_LEN = 0.39;

  const upperArmGeo = buildLimbGeometry(0.068, 0.056, UPPER_ARM_LEN, 0x1e293b, 0x38bdf8);
  const foreArmGeo = buildLimbGeometry(0.054, 0.044, FORE_ARM_LEN, 0x263449, 0x1e293b);
  const gloveGeo = new THREE.SphereGeometry(0.054, 8, 6);
  const thighGeo = buildLimbGeometry(0.086, 0.068, THIGH_LEN, 0x172033, 0x0f172a);
  const shinGeo = buildLimbGeometry(0.066, 0.052, SHIN_LEN, 0x1e293b, 0x334155);
  const bootGeo = new THREE.BoxGeometry(0.12, 0.1, 0.24);

  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72, metalness: 0.18 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.68, metalness: 0.22 });

  const leftUpperArm = new THREE.Mesh(upperArmGeo, riderMat);
  const leftForeArm = new THREE.Mesh(foreArmGeo, riderMat);
  const leftHand = new THREE.Mesh(gloveGeo, gloveMat);
  const rightUpperArm = new THREE.Mesh(upperArmGeo, riderMat);
  const rightForeArm = new THREE.Mesh(foreArmGeo, riderMat);
  const rightHand = new THREE.Mesh(gloveGeo, gloveMat);

  const leftThigh = new THREE.Mesh(thighGeo, riderMat);
  const leftShin = new THREE.Mesh(shinGeo, riderMat);
  const leftBoot = new THREE.Mesh(bootGeo, bootMat);
  const rightThigh = new THREE.Mesh(thighGeo, riderMat);
  const rightShin = new THREE.Mesh(shinGeo, riderMat);
  const rightBoot = new THREE.Mesh(bootGeo, bootMat);

  const limbsGroup = new THREE.Group();
  limbsGroup.add(
    leftUpperArm,
    leftForeArm,
    leftHand,
    rightUpperArm,
    rightForeArm,
    rightHand,
    leftThigh,
    leftShin,
    leftBoot,
    rightThigh,
    rightShin,
    rightBoot
  );
  detailedGroup.add(limbsGroup);

  const ikOutArmL = { root: new THREE.Vector3(), joint: new THREE.Vector3(), end: new THREE.Vector3(), overextended: false, reach: 0 };
  const ikOutArmR = { root: new THREE.Vector3(), joint: new THREE.Vector3(), end: new THREE.Vector3(), overextended: false, reach: 0 };
  const ikOutLegL = { root: new THREE.Vector3(), joint: new THREE.Vector3(), end: new THREE.Vector3(), overextended: false, reach: 0 };
  const ikOutLegR = { root: new THREE.Vector3(), joint: new THREE.Vector3(), end: new THREE.Vector3(), overextended: false, reach: 0 };

  const localGripL = new THREE.Vector3(-0.41, 0.12, 0.03);
  const localGripR = new THREE.Vector3(0.41, 0.12, 0.03);
  const localShoulderL = new THREE.Vector3(-0.23, 0.46, -0.11);
  const localShoulderR = new THREE.Vector3(0.23, 0.46, -0.11);
  const localHipL = new THREE.Vector3(-0.16, 0.02, 0.02);
  const localHipR = new THREE.Vector3(0.16, 0.02, 0.02);
  const localCollar = new THREE.Vector3(0.13, 0.56, -0.06);

  // Crimson-Gold Bengali Verlet Wind Scarf (REQ-13)
  const windScarf = createWindScarf({
    segments: 12,
    length: 1.24,
    width: 0.17,
    color: 0xffffff,
    roughness: 0.68,
    damping: 0.98,
    windGain: 2.35,
    gravity: 7.4,
    origin: new THREE.Vector3(0.13, 1.48, 0.16),
  });
  const scarfTex = createBengaliScarfTexture();
  if (scarfTex) {
    windScarf.material.map = scarfTex;
    windScarf.material.needsUpdate = true;
  } else {
    windScarf.setColor(0xe11d48);
  }
  detailedGroup.add(windScarf.mesh);

  // 2 Tight Per-Tire Contact Shadows + Center Bike AO (REQ-10)
  const frontTireShadow = createContactShadowDecal(0.36, 0.88, 0.88);
  frontTireShadow.position.set(0, 0.028, -0.78);
  const rearTireShadow = createContactShadowDecal(0.42, 0.92, 0.9);
  rearTireShadow.position.set(0, 0.028, 0.72);
  const centerAoShadow = createContactShadowDecal(1.05, 2.15, 0.58);
  centerAoShadow.position.set(0, 0.024, -0.02);
  root.add(centerAoShadow, frontTireShadow, rearTireShadow);

  const roadBeamGlow = createWetReflectionStreak(0xffd78a, 2.6, 13.5, 0.42);
  roadBeamGlow.position.set(0, 0.038, -7.2);
  root.add(roadBeamGlow);

  const tailRoadGlow = createWetReflectionStreak(0xff2244, 1.1, 4.4, 0.52);
  tailRoadGlow.position.set(0, 0.039, 2.4);
  root.add(tailRoadGlow);

  let wheelSpin = 0;
  let usingBlurred = false;
  let riderCamActive = false;
  let ikScarfEnabled = true;
  let pbrEnabled = true;
  let bloomEnabled = true;
  let lastScarfWind = 0;
  let elapsed = 0;

  function applyLocalPoint(outVec, group, localPt) {
    outVec.copy(localPt).applyQuaternion(group.quaternion).add(group.position);
    return outVec;
  }

  function solveRiderIK(steerAngle, frontBounce, rearBounce, enableIk) {
    const forkShiftY = frontBounce * 0.35;
    applyLocalPoint(ikGripL, forkGroup, localGripL);
    applyLocalPoint(ikGripR, forkGroup, localGripR);
    applyLocalPoint(ikShoulderL, riderTorsoGroup, localShoulderL);
    applyLocalPoint(ikShoulderR, riderTorsoGroup, localShoulderR);
    applyLocalPoint(ikHipL, riderTorsoGroup, localHipL);
    applyLocalPoint(ikHipR, riderTorsoGroup, localHipR);

    if (!enableIk) {
      ikGripL.set(-0.41, 1.06, -0.51);
      ikGripR.set(0.41, 1.06, -0.51);
    }

    const pegY = 0.38 + rearBounce * 0.25 + forkShiftY * 0.15;
    ikPegL.set(-0.27, pegY, 0.04);
    ikPegR.set(0.27, pegY, 0.04);

    solveTwoBoneIK(ikShoulderL, ikGripL, POLE_ARM_L, UPPER_ARM_LEN, FORE_ARM_LEN, ikOutArmL);
    solveTwoBoneIK(ikShoulderR, ikGripR, POLE_ARM_R, UPPER_ARM_LEN, FORE_ARM_LEN, ikOutArmR);
    solveTwoBoneIK(ikHipL, ikPegL, POLE_LEG_L, THIGH_LEN, SHIN_LEN, ikOutLegL);
    solveTwoBoneIK(ikHipR, ikPegR, POLE_LEG_R, THIGH_LEN, SHIN_LEN, ikOutLegR);

    orientLimbMesh(leftUpperArm, ikOutArmL.root, ikOutArmL.joint, UPPER_ARM_LEN);
    orientLimbMesh(leftForeArm, ikOutArmL.joint, ikOutArmL.end, FORE_ARM_LEN);
    leftHand.position.copy(ikOutArmL.end);

    orientLimbMesh(rightUpperArm, ikOutArmR.root, ikOutArmR.joint, UPPER_ARM_LEN);
    orientLimbMesh(rightForeArm, ikOutArmR.joint, ikOutArmR.end, FORE_ARM_LEN);
    rightHand.position.copy(ikOutArmR.end);

    orientLimbMesh(leftThigh, ikOutLegL.root, ikOutLegL.joint, THIGH_LEN);
    orientLimbMesh(leftShin, ikOutLegL.joint, ikOutLegL.end, SHIN_LEN);
    leftBoot.position.set(ikOutLegL.end.x, ikOutLegL.end.y - 0.02, ikOutLegL.end.z - 0.05);

    orientLimbMesh(rightThigh, ikOutLegR.root, ikOutLegR.joint, THIGH_LEN);
    orientLimbMesh(rightShin, ikOutLegR.joint, ikOutLegR.end, SHIN_LEN);
    rightBoot.position.set(ikOutLegR.end.x, ikOutLegR.end.y - 0.02, ikOutLegR.end.z - 0.05);

    void steerAngle;
  }

  function syncVisibility() {
    detailedGroup.visible = pbrEnabled;
    blockyGroup.visible = !pbrEnabled;
    riderTorsoGroup.visible = !riderCamActive;
    leftUpperArm.visible = !riderCamActive;
    rightUpperArm.visible = !riderCamActive;
    leftThigh.visible = !riderCamActive;
    rightThigh.visible = !riderCamActive;
    leftShin.visible = !riderCamActive;
    rightShin.visible = !riderCamActive;
    leftBoot.visible = !riderCamActive;
    rightBoot.visible = !riderCamActive;
    windScarf.mesh.visible = ikScarfEnabled && !riderCamActive;
  }

  // Initial pose so first rendered frame has locked hands & boots
  solveRiderIK(0, 0, 0, true);
  applyLocalPoint(ikCollarPos, riderTorsoGroup, localCollar);
  windScarf.reset(ikCollarPos);

  return {
    root,
    leanGroup,
    blockyGroup,
    detailedGroup,
    forkGroup,
    riderTorsoGroup,
    limbsGroup,
    leftUpperArm,
    leftForeArm,
    rightUpperArm,
    rightForeArm,
    leftThigh,
    leftShin,
    rightThigh,
    rightShin,
    windScarf,
    frontWheel,
    rearWheel,
    headlampBeam,
    tailHalo,
    headHalo,
    reverseHalo,
    roadBeamGlow,
    tailRoadGlow,
    frontTireShadow,
    rearTireShadow,
    centerAoShadow,
    setPbrEnabled(on) {
      pbrEnabled = Boolean(on);
      chassisMesh.material = pbrEnabled ? chassisPbrMat : chassisFlatMat;
      forkMesh.material = pbrEnabled ? chassisPbrMat : chassisFlatMat;
      const rMat = pbrEnabled ? riderMat : riderFlatMat;
      torsoMesh.material = rMat;
      leftUpperArm.material = rMat;
      leftForeArm.material = rMat;
      rightUpperArm.material = rMat;
      rightForeArm.material = rMat;
      leftThigh.material = rMat;
      leftShin.material = rMat;
      rightThigh.material = rMat;
      rightShin.material = rMat;
      frontTireShadow.visible = pbrEnabled;
      rearTireShadow.visible = pbrEnabled;
      centerAoShadow.visible = pbrEnabled;
      syncVisibility();
    },
    setIkScarfEnabled(on) {
      ikScarfEnabled = Boolean(on);
      syncVisibility();
    },
    setRiderCamMode(on) {
      riderCamActive = Boolean(on);
      syncVisibility();
    },
    setBloomEnabled(on) {
      bloomEnabled = Boolean(on);
      tailHalo.visible = bloomEnabled;
      headHalo.visible = bloomEnabled;
      reverseHalo.visible = false;
    },
    setVolumetricEnabled(on) {
      headlampBeam.visible = Boolean(on);
    },
    setReflectionsEnabled(on) {
      roadBeamGlow.visible = Boolean(on);
      tailRoadGlow.visible = Boolean(on);
    },
    resetScarf() {
      applyLocalPoint(ikCollarPos, riderTorsoGroup, localCollar);
      windScarf.reset(ikCollarPos);
    },
    getIkTelemetry() {
      const pts = [
        ikOutArmL.joint,
        ikOutArmL.end,
        ikOutArmR.joint,
        ikOutArmR.end,
        ikOutLegL.joint,
        ikOutLegL.end,
        ikOutLegR.joint,
        ikOutLegR.end,
      ];
      let finite = true;
      for (let i = 0; i < pts.length; i += 1) {
        if (!Number.isFinite(pts[i].x) || !Number.isFinite(pts[i].y) || !Number.isFinite(pts[i].z)) {
          finite = false;
          break;
        }
      }
      const scarfTip = windScarf.nodes[windScarf.nodes.length - 1];
      const scarfFinite =
        Boolean(scarfTip) &&
        Number.isFinite(scarfTip.x) &&
        Number.isFinite(scarfTip.y) &&
        Number.isFinite(scarfTip.z);
      return {
        ikActive: ikScarfEnabled,
        ikFinite: finite && scarfFinite,
        leftHandGripErr: Number(ikOutArmL.end.distanceTo(ikGripL).toFixed(4)),
        rightHandGripErr: Number(ikOutArmR.end.distanceTo(ikGripR).toFixed(4)),
        leftBootPegErr: Number(ikOutLegL.end.distanceTo(ikPegL).toFixed(4)),
        rightBootPegErr: Number(ikOutLegR.end.distanceTo(ikPegR).toFixed(4)),
        scarfWind: Number(lastScarfWind.toFixed(2)),
        scarfTipZ: scarfTip ? Number(scarfTip.z.toFixed(3)) : 0,
      };
    },
    update(
      dt,
      {
        speedMps = 0,
        steer = 0,
        roll = 0,
        pitch = 0,
        heave = 0,
        frontBounce = 0,
        rearBounce = 0,
        braking = false,
        reversing = false,
        boosting = false,
        blinkHidden = false,
      }
    ) {
      elapsed += dt;
      root.visible = !blinkHidden;
      leanGroup.rotation.z = roll;
      leanGroup.rotation.x = pitch;
      leanGroup.position.y = Math.max(-0.08, Math.min(0.1, heave));

      // Turn front steering fork + handlebars
      const steerAngle = Math.max(-0.42, Math.min(0.42, -steer * 0.38));
      forkGroup.rotation.y = steerAngle;

      // Clamp wheel travel tightly so tires NEVER detach from fork or swingarm
      const clampedFront = Math.max(-0.075, Math.min(0.075, frontBounce));
      const clampedRear = Math.max(-0.075, Math.min(0.075, rearBounce));
      frontWheel.mesh.position.y = frontWheelBaseY + clampedFront;
      rearWheel.mesh.position.y = rearWheelBaseY + clampedRear;

      wheelSpin -= (speedMps / 0.34) * dt;
      frontWheel.mesh.rotation.x = wheelSpin;
      rearWheel.mesh.rotation.x = wheelSpin * 0.97;

      // Subtle aerodynamic rider crouch & corner lean (-X tilts torso forward toward handlebars!)
      const speedNorm = Math.min(1, Math.abs(speedMps) / 34);
      riderTorsoGroup.rotation.x = -(speedNorm * 0.14 + (boosting ? 0.09 : 0));
      riderTorsoGroup.rotation.y = steerAngle * 0.28;
      riderTorsoGroup.rotation.z = -steer * 0.08;

      // Solve 3D 2-Bone IK for all 4 limbs every frame (hands locked to turning grips, boots on pegs!)
      solveRiderIK(steerAngle, clampedFront, clampedRear, ikScarfEnabled);

      // Update Crimson-Gold Bengali Verlet Wind Scarf proportional to bike speed + monsoon crosswind
      applyLocalPoint(ikCollarPos, riderTorsoGroup, localCollar);
      const fwdAir = Math.max(0, speedMps);
      const gustX = Math.sin(elapsed * 2.1) * 2.2 + Math.cos(elapsed * 4.3) * 1.1;
      const gustZ = Math.sin(elapsed * 2.9 + 0.7) * 1.4;
      scarfWindVec.set(
        -steer * 3.8 + gustX,
        1.5 + Math.min(4.2, fwdAir * 0.14) + Math.cos(elapsed * 3.4) * 0.75,
        2.4 + fwdAir * 0.92 + (boosting ? 4.5 : 0) + gustZ
      );
      lastScarfWind = scarfWindVec.length();
      if (ikScarfEnabled) {
        windScarf.update(dt, ikCollarPos, scarfWindVec);
      }

      const wantBlur = Math.abs(speedMps) > 15.5;
      if (wantBlur !== usingBlurred) {
        usingBlurred = wantBlur;
        frontWheel.mat.map = wantBlur ? wheelTex.blurred : wheelTex.crisp;
        rearWheel.mat.map = wantBlur ? wheelTex.blurred : wheelTex.crisp;
      }

      if (braking) {
        tailMat.color.setHex(0xff5570);
        tailHalo.scale.set(1.95, 1.95, 1);
        tailHalo.material.opacity = 1.0;
        tailRoadGlow.material.opacity = 0.78;
      } else {
        tailMat.color.setHex(0xff2244);
        const boostPulse = boosting ? 1.55 : 1.28;
        tailHalo.scale.set(boostPulse, boostPulse, 1);
        tailHalo.material.opacity = boosting ? 0.92 : 0.78;
        tailRoadGlow.material.opacity = 0.48;
      }

      if (reversing) {
        reverseLampMat.color.setHex(0xf8fafc);
        reverseHalo.visible = bloomEnabled;
      } else {
        reverseLampMat.color.setHex(0x334155);
        reverseHalo.visible = false;
      }
    },
    dispose() {
      blockyGeo.dispose();
      blockyMat.dispose();
      chassisGeo.dispose();
      chassisPbrMat.dispose();
      chassisFlatMat.dispose();
      forkGeo.dispose();
      windscreenGeo.dispose();
      windscreenMat.dispose();
      dashMesh.geometry.dispose();
      dashMat.dispose();
      if (dashTex) dashTex.dispose();
      lampGeo.dispose();
      lampMat.dispose();
      frontWheel.geo.dispose();
      frontWheel.mat.dispose();
      rearWheel.geo.dispose();
      rearWheel.mat.dispose();
      plateMesh.geometry.dispose();
      plateMat.dispose();
      plateTex.dispose();
      tailMesh.geometry.dispose();
      tailMat.dispose();
      reverseLampMesh.geometry.dispose();
      reverseLampMat.dispose();
      torsoGeo.dispose();
      riderMat.dispose();
      riderFlatMat.dispose();
      upperArmGeo.dispose();
      foreArmGeo.dispose();
      gloveGeo.dispose();
      gloveMat.dispose();
      thighGeo.dispose();
      shinGeo.dispose();
      bootGeo.dispose();
      bootMat.dispose();
      windScarf.dispose();
      if (scarfTex) scarfTex.dispose();
    },
  };
}

export function createDhakaTreeGeometries() {
  const trunkGeo = mergeColoredGeometries([
    { geo: new THREE.CylinderGeometry(0.18, 0.34, 3.6, 7), pos: [0, 1.8, 0], color: 0x3b2a1e },
    { geo: new THREE.CylinderGeometry(0.09, 0.14, 1.6, 6), pos: [-0.45, 3.4, 0.15], rot: [0.15, 0, 0.55], color: 0x453123 },
    { geo: new THREE.CylinderGeometry(0.09, 0.14, 1.5, 6), pos: [0.44, 3.35, -0.18], rot: [-0.18, 0, -0.52], color: 0x453123 },
  ]);

  const foliageGeo = mergeColoredGeometries([
    { geo: new THREE.IcosahedronGeometry(1.75, 1), pos: [0, 4.55, 0], scale: [1.35, 0.72, 1.28], color: 0x133827 },
    { geo: new THREE.IcosahedronGeometry(1.25, 1), pos: [-1.15, 4.05, 0.45], scale: [1.12, 0.68, 1.05], color: 0x184730 },
    { geo: new THREE.IcosahedronGeometry(1.2, 1), pos: [1.08, 4.15, -0.38], scale: [1.15, 0.65, 1.08], color: 0x0f2f20 },
    { geo: new THREE.IcosahedronGeometry(1.05, 1), pos: [0.15, 5.25, 0.12], scale: [1.15, 0.62, 1.1], color: 0x1c5438 },
  ]);

  const blockyFoliageGeo = mergeColoredGeometries([
    { geo: new THREE.BoxGeometry(2.8, 2.2, 2.6), pos: [0, 4.5, 0], color: 0x244233 },
  ]);

  return { trunkGeo, foliageGeo, blockyFoliageGeo };
}

export function createTrafficAssets({ metalPbr }) {
  const flatGrayMat = new THREE.MeshLambertMaterial({ color: 0x868f9c });
  const vehiclePbrMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    normalMap: metalPbr.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: metalPbr.roughnessMap,
    roughness: 0.48,
    metalness: 0.48,
    envMapIntensity: 1.1,
  });

  const rickshawSignTex = createBanglaSignTexture('মায়ের দোয়া', 'DHAKA RICKSHAW', '#6d0d1d', '#facc15', '#fef08a');
  const rickshawSignMat = new THREE.MeshBasicMaterial({ map: rickshawSignTex, toneMapped: false });
  const rickshawSignDimMat = new THREE.MeshLambertMaterial({ map: rickshawSignTex });

  const buildRickshaw = (hoodColor) => {
    const bodyGeo = mergeColoredGeometries([
      { geo: new THREE.BoxGeometry(1.18, 0.12, 1.32), pos: [0, 0.56, 0.26], color: 0x3b2619 },
      { geo: new THREE.BoxGeometry(1.14, 0.52, 0.72), pos: [0, 0.86, 0.54], color: hoodColor },
      { geo: new THREE.BoxGeometry(1.06, 0.16, 0.52), pos: [0, 0.82, 0.28], color: 0x7c1d2e },
      { geo: new THREE.BoxGeometry(1.22, 0.66, 0.92), pos: [0, 1.48, 0.5], rot: [-0.08, 0, 0], color: hoodColor },
      { geo: new THREE.BoxGeometry(1.26, 0.1, 0.98), pos: [0, 1.84, 0.48], color: 0xfacc15 },
      { geo: new THREE.BoxGeometry(0.06, 0.82, 0.06), pos: [-0.56, 1.38, 0.1], color: 0xfbbf24 },
      { geo: new THREE.BoxGeometry(0.06, 0.82, 0.06), pos: [0.56, 1.38, 0.1], color: 0xfbbf24 },
      { geo: new THREE.CylinderGeometry(0.42, 0.42, 0.08, 14), pos: [-0.66, 0.42, 0.48], rot: [0, 0, Math.PI / 2], color: 0x1e2430 },
      { geo: new THREE.CylinderGeometry(0.42, 0.42, 0.08, 14), pos: [0.66, 0.42, 0.48], rot: [0, 0, Math.PI / 2], color: 0x1e2430 },
      { geo: new THREE.CylinderGeometry(0.38, 0.38, 0.07, 14), pos: [0, 0.38, -0.96], rot: [0, 0, Math.PI / 2], color: 0x1e2430 },
      { geo: new THREE.BoxGeometry(0.14, 0.1, 1.12), pos: [0, 0.58, -0.44], color: 0x15803d },
      { geo: new THREE.BoxGeometry(0.66, 0.06, 0.06), pos: [0, 1.05, -0.82], color: 0xdbe4ef },
      { geo: new THREE.BoxGeometry(0.36, 0.48, 0.24), pos: [0, 1.18, -0.52], rot: [0.22, 0, 0], color: 0x334155 },
      { geo: new THREE.BoxGeometry(0.32, 0.32, 0.24), pos: [0, 0.84, -0.52], color: 0x0f766e },
      { geo: new THREE.SphereGeometry(0.14, 10, 8), pos: [0, 1.54, -0.6], color: 0x8d5b3e },
      { geo: new THREE.BoxGeometry(0.28, 0.06, 0.28), pos: [0, 1.62, -0.6], color: 0xf43f5e },
    ]);

    const group = new THREE.Group();
    const bodyMesh = new THREE.Mesh(bodyGeo, vehiclePbrMat);
    group.add(bodyMesh);

    const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.36), rickshawSignMat);
    signBoard.position.set(0, 0.86, 0.93);
    group.add(signBoard);

    const lampMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.12, 0.06),
      new THREE.MeshBasicMaterial({ color: 0xff3b52, toneMapped: false })
    );
    lampMesh.position.set(0, 0.6, 0.94);
    group.add(lampMesh);

    return {
      type: 'rickshaw',
      group,
      bodyMesh,
      signBoard,
      lampMesh,
      halfW: 0.72,
      halfL: 1.25,
      colorHex: 0xff5a5f,
      headColorHex: 0xfde68a,
      setPbr(on) {
        bodyMesh.material = on ? vehiclePbrMat : flatGrayMat;
      },
      setBloom(on) {
        signBoard.material = on ? rickshawSignMat : rickshawSignDimMat;
        lampMesh.visible = on;
      },
    };
  };

  const buildCng = () => {
    const bodyGeo = mergeColoredGeometries([
      { geo: new THREE.BoxGeometry(1.42, 0.56, 2.36), pos: [0, 0.64, 0.06], color: 0x0d7a4a },
      { geo: new THREE.BoxGeometry(1.26, 0.66, 0.74), pos: [0, 0.72, -0.96], rot: [0.14, 0, 0], color: 0x109158 },
      { geo: new THREE.BoxGeometry(1.32, 0.56, 0.14), pos: [0, 1.32, -0.74], rot: [-0.24, 0, 0], color: 0x1e3a5f },
      { geo: new THREE.BoxGeometry(1.38, 0.12, 2.08), pos: [0, 1.72, 0.12], color: 0x141923 },
      { geo: new THREE.BoxGeometry(0.08, 0.88, 0.08), pos: [-0.64, 1.28, -0.58], color: 0x15803d },
      { geo: new THREE.BoxGeometry(0.08, 0.88, 0.08), pos: [0.64, 1.28, -0.58], color: 0x15803d },
      { geo: new THREE.BoxGeometry(0.08, 0.88, 0.08), pos: [-0.64, 1.28, 1.1], color: 0x15803d },
      { geo: new THREE.BoxGeometry(0.08, 0.88, 0.08), pos: [0.64, 1.28, 1.1], color: 0x15803d },
      { geo: new THREE.BoxGeometry(0.05, 0.62, 1.56), pos: [-0.66, 1.22, 0.26], color: 0x064e3b },
      { geo: new THREE.BoxGeometry(0.05, 0.62, 1.56), pos: [0.66, 1.22, 0.26], color: 0x064e3b },
      { geo: new THREE.BoxGeometry(1.46, 0.14, 0.16), pos: [0, 0.42, 1.24], color: 0xfacc15 },
      { geo: new THREE.BoxGeometry(1.38, 0.06, 0.18), pos: [0, 0.42, 1.25], color: 0x111827 },
      { geo: new THREE.CylinderGeometry(0.28, 0.28, 0.16, 12), pos: [-0.62, 0.28, 0.78], rot: [0, 0, Math.PI / 2], color: 0x111827 },
      { geo: new THREE.CylinderGeometry(0.28, 0.28, 0.16, 12), pos: [0.62, 0.28, 0.78], rot: [0, 0, Math.PI / 2], color: 0x111827 },
      { geo: new THREE.CylinderGeometry(0.28, 0.28, 0.16, 12), pos: [0, 0.28, -1.04], rot: [0, 0, Math.PI / 2], color: 0x111827 },
      { geo: new THREE.BoxGeometry(1.26, 0.44, 0.12), pos: [0, 1.26, 1.18], color: 0x0c6b42 },
    ]);

    const lightsGeo = mergeColoredGeometries([
      { geo: new THREE.BoxGeometry(0.32, 0.18, 0.08), pos: [0, 0.78, -1.34], color: 0xfff8df },
      { geo: new THREE.BoxGeometry(0.26, 0.14, 0.08), pos: [-0.48, 0.68, 1.26], color: 0xff2846 },
      { geo: new THREE.BoxGeometry(0.26, 0.14, 0.08), pos: [0.48, 0.68, 1.26], color: 0xff2846 },
      { geo: new THREE.BoxGeometry(0.56, 0.14, 0.08), pos: [0, 1.54, 1.21], color: 0xfacc15 },
      { geo: new THREE.BoxGeometry(0.54, 0.12, 0.08), pos: [0, 1.62, -0.78], color: 0x34d399 },
    ]);

    const group = new THREE.Group();
    const bodyMesh = new THREE.Mesh(bodyGeo, vehiclePbrMat);
    const lightsMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const lightsDimMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const lightsMesh = new THREE.Mesh(lightsGeo, lightsMat);
    group.add(bodyMesh, lightsMesh);

    return {
      type: 'cng',
      group,
      bodyMesh,
      lightsMesh,
      halfW: 0.78,
      halfL: 1.38,
      colorHex: 0x10b981,
      headColorHex: 0xfff3c4,
      setPbr(on) {
        bodyMesh.material = on ? vehiclePbrMat : flatGrayMat;
      },
      setBloom(on) {
        lightsMesh.material = on ? lightsMat : lightsDimMat;
      },
    };
  };

  const busPalettes = [
    { main: 0xb91c1c, stripe: 0xfacc15, accent: 0xfef3c7 },
    { main: 0x1d4ed8, stripe: 0x38bdf8, accent: 0xe0f2fe },
    { main: 0x047857, stripe: 0xf59e0b, accent: 0xfef08a },
  ];

  const buildBus = (paletteIdx = 0) => {
    const pal = busPalettes[paletteIdx % busPalettes.length];
    const bodyGeo = mergeColoredGeometries([
      { geo: new THREE.BoxGeometry(2.38, 2.38, 7.6), pos: [0, 1.68, 0], color: pal.main },
      { geo: new THREE.BoxGeometry(2.44, 0.34, 7.64), pos: [0, 1.24, 0], color: pal.stripe },
      { geo: new THREE.BoxGeometry(2.42, 0.14, 7.64), pos: [0, 2.74, 0], color: pal.accent },
      { geo: new THREE.BoxGeometry(2.26, 0.14, 5.4), pos: [0, 2.94, 0.2], color: 0x334155 },
      { geo: new THREE.BoxGeometry(2.46, 0.28, 0.24), pos: [0, 0.56, -3.84], color: 0x1e293b },
      { geo: new THREE.BoxGeometry(2.46, 0.28, 0.24), pos: [0, 0.56, 3.84], color: 0x1e293b },
      { geo: new THREE.CylinderGeometry(0.46, 0.46, 0.28, 14), pos: [-1.14, 0.46, -2.35], rot: [0, 0, Math.PI / 2], color: 0x111827 },
      { geo: new THREE.CylinderGeometry(0.46, 0.46, 0.28, 14), pos: [1.14, 0.46, -2.35], rot: [0, 0, Math.PI / 2], color: 0x111827 },
      { geo: new THREE.CylinderGeometry(0.46, 0.46, 0.28, 14), pos: [-1.14, 0.46, 2.25], rot: [0, 0, Math.PI / 2], color: 0x111827 },
      { geo: new THREE.CylinderGeometry(0.46, 0.46, 0.28, 14), pos: [1.14, 0.46, 2.25], rot: [0, 0, Math.PI / 2], color: 0x111827 },
    ]);

    const winParts = [
      { geo: new THREE.BoxGeometry(2.12, 0.82, 0.08), pos: [0, 2.12, -3.81], color: 0x67e8f9 },
      { geo: new THREE.BoxGeometry(1.78, 0.24, 0.08), pos: [0, 2.66, -3.81], color: 0xfde047 },
      { geo: new THREE.BoxGeometry(0.44, 0.26, 0.09), pos: [-0.82, 0.92, -3.82], color: 0xfff8dc },
      { geo: new THREE.BoxGeometry(0.44, 0.26, 0.09), pos: [0.82, 0.92, -3.82], color: 0xfff8dc },
      { geo: new THREE.BoxGeometry(0.42, 0.24, 0.09), pos: [-0.82, 0.96, 3.82], color: 0xff2442 },
      { geo: new THREE.BoxGeometry(0.42, 0.24, 0.09), pos: [0.82, 0.96, 3.82], color: 0xff2442 },
      { geo: new THREE.BoxGeometry(1.9, 0.62, 0.08), pos: [0, 2.14, 3.81], color: 0xfbbf24 },
    ];
    for (let w = 0; w < 5; w += 1) {
      const wz = -2.4 + w * 1.22;
      winParts.push({ geo: new THREE.BoxGeometry(0.08, 0.72, 0.94), pos: [-1.21, 2.08, wz], color: 0xfde68a });
      winParts.push({ geo: new THREE.BoxGeometry(0.08, 0.72, 0.94), pos: [1.21, 2.08, wz], color: 0xfde68a });
    }
    const lightsGeo = mergeColoredGeometries(winParts);

    const group = new THREE.Group();
    const bodyMesh = new THREE.Mesh(bodyGeo, vehiclePbrMat);
    const lightsMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const lightsDimMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const lightsMesh = new THREE.Mesh(lightsGeo, lightsMat);
    group.add(bodyMesh, lightsMesh);

    const twinBeam = createTwinBusVolumetricBeam(0xfff1c9, 26, 2.75, 0.24);
    twinBeam.position.set(0, 0.92, -3.86);
    twinBeam.rotation.x = -0.05;
    group.add(twinBeam);

    return {
      type: 'bus',
      group,
      bodyMesh,
      lightsMesh,
      twinBeam,
      halfW: 1.24,
      halfL: 3.92,
      colorHex: 0xff3b5c,
      headColorHex: 0xffeab6,
      setPbr(on) {
        bodyMesh.material = on ? vehiclePbrMat : flatGrayMat;
      },
      setBloom(on) {
        lightsMesh.material = on ? lightsMat : lightsDimMat;
      },
      setVolumetric(on) {
        twinBeam.visible = on;
      },
    };
  };

  return {
    buildRickshaw,
    buildCng,
    buildBus,
  };
}

export function createTeaStallGeometries() {
  const structGeo = mergeColoredGeometries([
    { geo: new THREE.BoxGeometry(2.6, 1.05, 1.3), pos: [0, 0.525, 0], color: 0x5c3a24 },
    { geo: new THREE.BoxGeometry(2.74, 0.08, 1.46), pos: [0, 1.08, 0], color: 0x8a5a36 },
    { geo: new THREE.BoxGeometry(0.1, 2.35, 0.1), pos: [-1.22, 1.18, -0.58], color: 0x7c5332 },
    { geo: new THREE.BoxGeometry(0.1, 2.35, 0.1), pos: [1.22, 1.18, -0.58], color: 0x7c5332 },
    { geo: new THREE.BoxGeometry(0.1, 2.55, 0.1), pos: [-1.22, 1.28, 0.58], color: 0x7c5332 },
    { geo: new THREE.BoxGeometry(0.1, 2.55, 0.1), pos: [1.22, 1.28, 0.58], color: 0x7c5332 },
    { geo: new THREE.BoxGeometry(3.05, 0.1, 1.95), pos: [0, 2.48, 0], rot: [0.14, 0, 0], color: 0x0284c7 },
    { geo: new THREE.CylinderGeometry(0.22, 0.24, 0.34, 10), pos: [-0.45, 1.28, 0.08], color: 0xcbd5e1 },
    { geo: new THREE.CylinderGeometry(0.13, 0.13, 0.26, 8), pos: [0.35, 1.24, -0.15], color: 0xf59e0b },
    { geo: new THREE.CylinderGeometry(0.13, 0.13, 0.26, 8), pos: [0.68, 1.24, -0.15], color: 0xef4444 },
    { geo: new THREE.BoxGeometry(2.1, 0.44, 0.42), pos: [0, 0.22, -1.18], color: 0x472d1c },
  ]);

  const glowGeo = mergeColoredGeometries([
    { geo: new THREE.SphereGeometry(0.16, 10, 8), pos: [0, 2.16, -0.15], color: 0xffd166 },
    { geo: new THREE.BoxGeometry(2.25, 0.36, 0.08), pos: [0, 2.26, -0.82], color: 0x34d399 },
  ]);

  return { structGeo, glowGeo };
}

export function createFuelCanGeometry() {
  return mergeColoredGeometries([
    { geo: new THREE.BoxGeometry(0.56, 0.68, 0.34), pos: [0, 0.42, 0], color: 0xf59e0b },
    { geo: new THREE.BoxGeometry(0.6, 0.14, 0.38), pos: [0, 0.44, 0], color: 0x10b981 },
    { geo: new THREE.BoxGeometry(0.32, 0.1, 0.1), pos: [0, 0.82, 0], color: 0xfef08a },
    { geo: new THREE.CylinderGeometry(0.055, 0.065, 0.24, 8), pos: [0.22, 0.82, 0], rot: [0, 0, -0.42], color: 0xe2e8f0 },
  ]);
}
