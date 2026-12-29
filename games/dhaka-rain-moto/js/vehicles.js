import {
  THREE,
  createContactShadowDecal,
  createEmissiveHalo,
  createWetReflectionStreak,
  createVolumetricBeam,
  createLicensePlateTexture,
  createBanglaSignTexture,
} from '../../../js/three-cinema.js';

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

export function createTwinBusVolumetricBeam(color = 0xfff0c4, length = 24, radius = 2.6, opacity = 0.24) {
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

function buildMergedWheelRig(radius, width, wheelTex) {
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 16, 1, true);
  tireGeo.rotateZ(Math.PI / 2);
  const leftCap = new THREE.CircleGeometry(radius, 16);
  leftCap.rotateY(-Math.PI / 2);
  leftCap.translate(-width * 0.5, 0, 0);
  const rightCap = new THREE.CircleGeometry(radius, 16);
  rightCap.rotateY(Math.PI / 2);
  rightCap.translate(width * 0.5, 0, 0);

  const merged = mergeColoredGeometries([
    { geo: tireGeo, color: 0x1c222d },
    { geo: leftCap, color: 0xffffff },
    { geo: rightCap, color: 0xffffff },
  ]);

  const mat = new THREE.MeshStandardMaterial({
    map: wheelTex.crisp,
    vertexColors: true,
    roughness: 0.65,
    metalness: 0.25,
  });
  const mesh = new THREE.Mesh(merged, mat);
  return { mesh, mat };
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
    { geo: new THREE.BoxGeometry(0.24, 0.08, 0.58), pos: [0, 0.62, -0.74], rot: [0.22, 0, 0], color: 0xbe123c },
    { geo: new THREE.BoxGeometry(0.26, 0.07, 0.46), pos: [0, 0.68, 0.84], rot: [-0.42, 0, 0], color: 0x1e293b },
    { geo: new THREE.CylinderGeometry(0.032, 0.032, 0.84, 8), pos: [-0.14, 0.68, -0.64], rot: [0.32, 0, 0], color: 0xdbe4ef },
    { geo: new THREE.CylinderGeometry(0.032, 0.032, 0.84, 8), pos: [0.14, 0.68, -0.64], rot: [0.32, 0, 0], color: 0xdbe4ef },
    { geo: new THREE.BoxGeometry(0.32, 0.28, 0.28), pos: [0, 0.96, -0.68], rot: [0.14, 0, 0], color: 0x1e293b },
    { geo: new THREE.BoxGeometry(0.24, 0.18, 0.08), pos: [0, 1.12, -0.68], rot: [-0.48, 0, 0], color: 0x0ea5e9 },
    { geo: new THREE.CylinderGeometry(0.068, 0.05, 0.92, 10), pos: [0.28, 0.45, 0.42], rot: [Math.PI / 2 - 0.16, 0, 0], color: 0x94a3b8 },
    { geo: new THREE.CylinderGeometry(0.036, 0.036, 0.54, 8), pos: [0.24, 0.36, -0.06], rot: [Math.PI / 2 + 0.18, 0, 0], color: 0x64748b },
    { geo: new THREE.BoxGeometry(0.04, 0.1, 0.42), pos: [0.35, 0.48, 0.46], rot: [-0.16, 0, 0], color: 0xe2e8f0 },
    { geo: new THREE.CylinderGeometry(0.022, 0.022, 0.92, 8), pos: [0, 1.07, -0.54], rot: [0, 0, Math.PI / 2], color: 0xdbe4ef },
    { geo: new THREE.CylinderGeometry(0.028, 0.028, 0.16, 8), pos: [-0.44, 1.07, -0.54], rot: [0, 0, Math.PI / 2], color: 0x111827 },
    { geo: new THREE.CylinderGeometry(0.028, 0.028, 0.16, 8), pos: [0.44, 1.07, -0.54], rot: [0, 0, Math.PI / 2], color: 0x111827 },
    { geo: new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), pos: [-0.36, 1.18, -0.56], rot: [0, 0, 0.32], color: 0x94a3b8 },
    { geo: new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), pos: [0.36, 1.18, -0.56], rot: [0, 0, -0.32], color: 0x94a3b8 },
    { geo: new THREE.BoxGeometry(0.16, 0.09, 0.04), pos: [-0.44, 1.27, -0.57], rot: [0, 0.22, 0], color: 0x1f2937 },
    { geo: new THREE.BoxGeometry(0.16, 0.09, 0.04), pos: [0.44, 1.27, -0.57], rot: [0, -0.22, 0], color: 0x1f2937 },
    { geo: new THREE.BoxGeometry(0.46, 0.56, 0.3), pos: [0, 1.26, 0.16], rot: [0.28, 0, 0], color: 0x1b2738 },
    { geo: new THREE.BoxGeometry(0.48, 0.07, 0.32), pos: [0, 1.34, 0.18], rot: [0.28, 0, 0], color: 0x38bdf8 },
    { geo: new THREE.BoxGeometry(0.34, 0.44, 0.18), pos: [0, 1.28, 0.34], rot: [0.26, 0, 0], color: 0x0f172a },
    { geo: new THREE.BoxGeometry(0.35, 0.06, 0.19), pos: [0, 1.36, 0.35], rot: [0.26, 0, 0], color: 0xf59e0b },
    { geo: new THREE.CylinderGeometry(0.075, 0.065, 0.56, 8), pos: [-0.28, 1.16, -0.16], rot: [1.18, 0, -0.25], color: 0x1e293b },
    { geo: new THREE.CylinderGeometry(0.075, 0.065, 0.56, 8), pos: [0.28, 1.16, -0.16], rot: [1.18, 0, 0.25], color: 0x1e293b },
    { geo: new THREE.CylinderGeometry(0.088, 0.074, 0.52, 8), pos: [-0.24, 0.72, 0.14], rot: [-0.52, 0, 0.12], color: 0x1e293b },
    { geo: new THREE.CylinderGeometry(0.088, 0.074, 0.52, 8), pos: [0.24, 0.72, 0.14], rot: [-0.52, 0, -0.12], color: 0x1e293b },
    { geo: new THREE.BoxGeometry(0.14, 0.12, 0.26), pos: [-0.26, 0.42, 0.04], color: 0x0f172a },
    { geo: new THREE.BoxGeometry(0.14, 0.12, 0.26), pos: [0.26, 0.42, 0.04], color: 0x0f172a },
    { geo: new THREE.SphereGeometry(0.21, 14, 12), pos: [0, 1.66, 0.02], scale: [0.95, 1.0, 1.12], color: 0xf1f5f9 },
    { geo: new THREE.BoxGeometry(0.32, 0.12, 0.16), pos: [0, 1.64, -0.16], color: 0x0c4a6e },
    { geo: new THREE.BoxGeometry(0.12, 0.06, 0.34), pos: [0, 1.85, 0.04], color: 0xe11d48 },
  ];

  const chassisGeo = mergeColoredGeometries(chassisParts);
  const chassisPbrMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    normalMap: metalPbr.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: metalPbr.roughnessMap,
    roughness: 0.42,
    metalness: 0.62,
    envMapIntensity: 1.25,
  });
  const chassisFlatMat = new THREE.MeshLambertMaterial({
    vertexColors: true,
  });
  const chassisMesh = new THREE.Mesh(chassisGeo, chassisPbrMat);
  detailedGroup.add(chassisMesh);

  const frontWheel = buildMergedWheelRig(0.34, 0.14, wheelTex);
  frontWheel.mesh.position.set(0, 0.34, -0.78);
  const rearWheel = buildMergedWheelRig(0.35, 0.18, wheelTex);
  rearWheel.mesh.position.set(0, 0.35, 0.72);
  detailedGroup.add(frontWheel.mesh, rearWheel.mesh);

  const plateTex = createLicensePlateTexture('DHAKA LA-15', '#f8fafc', '#0f172a', '#10b981');
  const plateMat = new THREE.MeshBasicMaterial({ map: plateTex });
  const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.085), plateMat);
  plateMesh.position.set(0, 0.56, 0.99);
  detailedGroup.add(plateMesh);

  const lampGeo = mergeColoredGeometries([
    { geo: new THREE.BoxGeometry(0.24, 0.16, 0.06), pos: [0, 0.96, -0.82], color: 0xfff7dc },
    { geo: new THREE.BoxGeometry(0.08, 0.06, 0.05), pos: [-0.21, 0.92, -0.72], color: 0xf59e0b },
    { geo: new THREE.BoxGeometry(0.08, 0.06, 0.05), pos: [0.21, 0.92, -0.72], color: 0xf59e0b },
  ]);
  const lampMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const lampMesh = new THREE.Mesh(lampGeo, lampMat);
  detailedGroup.add(lampMesh);

  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2244 });
  const tailMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.06), tailMat);
  tailMesh.position.set(0, 0.77, 0.98);
  detailedGroup.add(tailMesh);

  const headlampBeam = createVolumetricBeam(0xfff1c9, 22, 3.6, 0.28);
  headlampBeam.position.set(0, 0.92, -0.85);
  headlampBeam.rotation.x = -0.07;
  leanGroup.add(headlampBeam);

  const tailHalo = createEmissiveHalo(0xff2048, 1.35, 0.9);
  tailHalo.position.set(0, 0.77, 1.04);
  leanGroup.add(tailHalo);

  const headHalo = createEmissiveHalo(0xffe7aa, 1.45, 0.75);
  headHalo.position.set(0, 0.96, -0.88);
  leanGroup.add(headHalo);

  const contactShadow = createContactShadowDecal(1.25, 2.55, 0.86);
  root.add(contactShadow);

  const roadBeamGlow = createWetReflectionStreak(0xffd78a, 2.6, 13.5, 0.42);
  roadBeamGlow.position.set(0, 0.038, -7.2);
  root.add(roadBeamGlow);

  const tailRoadGlow = createWetReflectionStreak(0xff2244, 1.1, 4.4, 0.55);
  tailRoadGlow.position.set(0, 0.039, 2.4);
  root.add(tailRoadGlow);

  let wheelSpin = 0;
  let usingBlurred = false;

  return {
    root,
    leanGroup,
    blockyGroup,
    detailedGroup,
    frontWheel,
    rearWheel,
    headlampBeam,
    tailHalo,
    headHalo,
    roadBeamGlow,
    tailRoadGlow,
    contactShadow,
    setPbrEnabled(on) {
      detailedGroup.visible = on;
      blockyGroup.visible = !on;
      chassisMesh.material = on ? chassisPbrMat : chassisFlatMat;
      contactShadow.visible = on;
    },
    setBloomEnabled(on) {
      tailHalo.visible = on;
      headHalo.visible = on;
    },
    setVolumetricEnabled(on) {
      headlampBeam.visible = on;
    },
    setReflectionsEnabled(on) {
      roadBeamGlow.visible = on;
      tailRoadGlow.visible = on;
    },
    update(dt, { speedMps = 0, steer = 0, roll = 0, pitch = 0, heave = 0, braking = false, boosting = false, blinkHidden = false }) {
      root.visible = !blinkHidden;
      leanGroup.rotation.z = roll;
      leanGroup.rotation.x = pitch;
      leanGroup.position.y = Math.max(-0.08, heave);

      wheelSpin -= (speedMps / 0.34) * dt;
      frontWheel.mesh.rotation.x = wheelSpin;
      rearWheel.mesh.rotation.x = wheelSpin * 0.97;
      frontWheel.mesh.rotation.y = -steer * 0.24;

      const wantBlur = speedMps > 15.5;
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
    },
  };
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
  const rickshawSignMat = new THREE.MeshBasicMaterial({ map: rickshawSignTex });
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
      new THREE.MeshBasicMaterial({ color: 0xff3b52 })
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
      { geo: new THREE.BoxGeometry(0.32, 0.18, 0.08), pos: [0, 0.78, -1.34], color: 0xfff7dc },
      { geo: new THREE.BoxGeometry(0.26, 0.14, 0.08), pos: [-0.48, 0.68, 1.26], color: 0xff2846 },
      { geo: new THREE.BoxGeometry(0.26, 0.14, 0.08), pos: [0.48, 0.68, 1.26], color: 0xff2846 },
      { geo: new THREE.BoxGeometry(0.56, 0.14, 0.08), pos: [0, 1.54, 1.21], color: 0xfacc15 },
      { geo: new THREE.BoxGeometry(0.54, 0.12, 0.08), pos: [0, 1.62, -0.78], color: 0x34d399 },
    ]);

    const group = new THREE.Group();
    const bodyMesh = new THREE.Mesh(bodyGeo, vehiclePbrMat);
    const lightsMat = new THREE.MeshBasicMaterial({ vertexColors: true });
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
      { geo: new THREE.BoxGeometry(0.42, 0.24, 0.09), pos: [-0.82, 0.92, -3.82], color: 0xfff8dc },
      { geo: new THREE.BoxGeometry(0.42, 0.24, 0.09), pos: [0.82, 0.92, -3.82], color: 0xfff8dc },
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
    const lightsMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const lightsDimMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const lightsMesh = new THREE.Mesh(lightsGeo, lightsMat);
    group.add(bodyMesh, lightsMesh);

    const twinBeam = createTwinBusVolumetricBeam(0xfff1c9, 25, 2.75, 0.22);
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
