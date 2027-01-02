import {
  THREE,
  createGaussianSobelPBR,
  createPhysicalAutoMaterial,
  createGroundedContactAo,
  createVolumetricHeadlightRig,
  createEmissiveHalo,
} from '../../../js/three-realism-suite.js';

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';

function createArmorVestTexture(isHero) {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(
      new Uint8Array(isHero ? [228, 232, 238, 255] : [48, 54, 46, 255]),
      1,
      1,
      THREE.RGBAFormat
    );
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = isHero ? '#dde2e8' : '#44503e';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = isHero ? '#c4cbd4' : '#313b2d';
  for (let y = 18; y < 236; y += 22) {
    ctx.fillRect(20, y, w - 40, 8);
  }
  ctx.strokeStyle = isHero ? '#95a0ad' : '#181d18';
  ctx.lineWidth = 3;
  for (let x = 36; x < w - 24; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x, h - 16);
    ctx.stroke();
  }

  ctx.fillStyle = isHero ? '#1a2028' : '#161a16';
  ctx.fillRect(36, 72, w - 72, 62);
  ctx.strokeStyle = isHero ? '#f59e0b' : '#b91c1c';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 72, w - 72, 62);

  ctx.fillStyle = isHero ? '#f4f7fb' : '#cbd5e1';
  ctx.font = 'bold 30px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isHero ? 'MHS-07' : 'OPFOR', w * 0.5, 103);

  ctx.fillStyle = isHero ? '#f59e0b' : '#ef4444';
  ctx.fillRect(10, 14, 18, 42);
  ctx.fillRect(w - 28, 14, 18, 42);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createShieldTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([38, 42, 46, 255]), 1, 1, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#252a30';
  ctx.fillRect(0, 0, 256, 512);

  ctx.strokeStyle = '#3c444d';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 236, 492);

  ctx.fillStyle = '#d97706';
  ctx.fillRect(20, 390, 216, 22);
  ctx.fillStyle = '#181c20';
  for (let x = 26; x < 230; x += 34) {
    ctx.beginPath();
    ctx.moveTo(x, 390);
    ctx.lineTo(x + 16, 390);
    ctx.lineTo(x + 4, 412);
    ctx.lineTo(x - 12, 412);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#d6dde6';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('RIOT 04', 128, 305);

  ctx.fillStyle = '#121519';
  ctx.fillRect(42, 68, 172, 68);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function buildSculptedHelmetGeo() {
  const pts = [
    new THREE.Vector2(0.0, 0.24),
    new THREE.Vector2(0.11, 0.23),
    new THREE.Vector2(0.18, 0.17),
    new THREE.Vector2(0.215, 0.08),
    new THREE.Vector2(0.22, -0.02),
    new THREE.Vector2(0.20, -0.09),
    new THREE.Vector2(0.16, -0.11),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.scale(1.0, 1.0, 1.12);
  geo.computeVertexNormals();
  return geo;
}

function buildPlateCarrierGeo() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.22, -0.25);
  shape.quadraticCurveTo(-0.27, 0.0, -0.23, 0.24);
  shape.lineTo(-0.12, 0.29);
  shape.lineTo(0.12, 0.29);
  shape.lineTo(0.23, 0.24);
  shape.quadraticCurveTo(0.27, 0.0, 0.22, -0.25);
  shape.quadraticCurveTo(0.0, -0.28, -0.22, -0.25);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.26,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.045,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

function buildCurvedShieldGeo() {
  const geo = new THREE.CylinderGeometry(0.68, 0.68, 1.48, 16, 1, true, -Math.PI * 0.26, Math.PI * 0.52);
  geo.rotateY(Math.PI);
  geo.translate(0, 0, 0.56);
  geo.computeVertexNormals();
  return geo;
}

function buildMuzzleStarGeo() {
  const p1 = new THREE.PlaneGeometry(0.42, 0.72);
  p1.rotateX(Math.PI * 0.5);
  p1.translate(0, 0, -0.36);
  const p2 = p1.clone();
  p2.rotateZ(Math.PI * 0.5);
  const positions = new Float32Array(p1.attributes.position.count * 6);
  const uvs = new Float32Array(p1.attributes.uv.count * 4);
  positions.set(p1.attributes.position.array, 0);
  positions.set(p2.attributes.position.array, p1.attributes.position.array.length);
  uvs.set(p1.attributes.uv.array, 0);
  uvs.set(p2.attributes.uv.array, p1.attributes.uv.array.length);
  const idx1 = p1.index.array;
  const off = p1.attributes.position.count;
  const indices = new Uint16Array(idx1.length * 2);
  indices.set(idx1, 0);
  for (let i = 0; i < idx1.length; i += 1) indices[idx1.length + i] = idx1[i] + off;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  p1.dispose();
  p2.dispose();
  return geo;
}

function createMuzzleTexture() {
  if (!HAS_DOM) {
    const tex = new THREE.DataTexture(new Uint8Array([255, 224, 150, 255]), 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 96, 4, 32, 64, 58);
  g.addColorStop(0.0, 'rgba(255,255,245,1.0)');
  g.addColorStop(0.32, 'rgba(255,212,110,0.92)');
  g.addColorStop(0.7, 'rgba(255,120,28,0.42)');
  g.addColorStop(1.0, 'rgba(255,80,10,0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(32, 4);
  ctx.lineTo(54, 72);
  ctx.lineTo(42, 124);
  ctx.lineTo(22, 124);
  ctx.lineTo(10, 72);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function createOperatorFactory(scene) {
  const fabricPbr = createGaussianSobelPBR({
    preset: 'plush-fabric',
    size: 256,
    smoothPasses: 1,
    normalStrength: 1.1,
    repeatX: 2,
    repeatY: 2,
    anisotropy: 4,
  });

  const metalPbr = createGaussianSobelPBR({
    preset: 'carbon-weave',
    size: 256,
    smoothPasses: 1,
    normalStrength: 0.9,
    repeatX: 2,
    repeatY: 2,
    anisotropy: 4,
  });

  const heroVestTex = createArmorVestTexture(true);
  const enemyVestTex = createArmorVestTexture(false);
  const shieldTex = createShieldTexture();
  const muzzleTex = createMuzzleTexture();

  const mats = {
    heroHelmet: createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0xe6ecf2,
      roughness: 0.34,
      metalness: 0.14,
      clearcoat: 0.52,
      clearcoatRoughness: 0.24,
      envMapIntensity: 1.25,
    }),
    heroArmor: new THREE.MeshStandardMaterial({
      color: 0xf0f4f8,
      map: heroVestTex,
      normalMap: fabricPbr.normalMap,
      roughnessMap: fabricPbr.roughnessMap,
      roughness: 0.72,
      metalness: 0.08,
    }),
    heroCloth: createPhysicalAutoMaterial({
      kind: 'leather',
      color: 0x262d36,
      roughness: 0.84,
      metalness: 0.04,
      clearcoat: 0.05,
    }),
    heroVisor: createPhysicalAutoMaterial({
      kind: 'glass',
      color: 0x0b131c,
      roughness: 0.04,
      ior: 1.52,
      opacity: 0.92,
      depthWrite: true,
    }),
    heroAccent: new THREE.MeshStandardMaterial({
      color: 0xd98218,
      roughness: 0.48,
      metalness: 0.22,
    }),
    enemyHelmet: createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0x3d4839,
      roughness: 0.48,
      metalness: 0.18,
      clearcoat: 0.28,
      clearcoatRoughness: 0.36,
      envMapIntensity: 1.05,
    }),
    enemyArmor: new THREE.MeshStandardMaterial({
      color: 0x4b5844,
      map: enemyVestTex,
      normalMap: fabricPbr.normalMap,
      roughnessMap: fabricPbr.roughnessMap,
      roughness: 0.78,
      metalness: 0.1,
    }),
    breacherArmor: new THREE.MeshStandardMaterial({
      color: 0x444f3e,
      map: enemyVestTex,
      normalMap: fabricPbr.normalMap,
      roughnessMap: fabricPbr.roughnessMap,
      roughness: 0.7,
      metalness: 0.18,
    }),
    juggArmor: createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0x3c444c,
      roughness: 0.4,
      metalness: 0.52,
      clearcoat: 0.44,
      clearcoatRoughness: 0.26,
    }),
    enemyCloth: createPhysicalAutoMaterial({
      kind: 'leather',
      color: 0x323b2f,
      roughness: 0.86,
      metalness: 0.04,
    }),
    enemyVisorRed: new THREE.MeshStandardMaterial({
      color: 0xff2c2c,
      emissive: 0xff1e1e,
      emissiveIntensity: 2.6,
      roughness: 0.22,
      metalness: 0.1,
    }),
    juggVisorAmber: new THREE.MeshStandardMaterial({
      color: 0xff6b22,
      emissive: 0xff4c12,
      emissiveIntensity: 3.1,
      roughness: 0.18,
      metalness: 0.1,
    }),
    gunMetal: new THREE.MeshStandardMaterial({
      color: 0x20262e,
      normalMap: metalPbr.normalMap,
      roughnessMap: metalPbr.roughnessMap,
      roughness: 0.38,
      metalness: 0.74,
    }),
    gunPolymer: new THREE.MeshStandardMaterial({
      color: 0x15181d,
      roughness: 0.68,
      metalness: 0.16,
    }),
    bootMat: createPhysicalAutoMaterial({
      kind: 'leather',
      color: 0x15181c,
      roughness: 0.82,
      metalness: 0.08,
    }),
    shieldBody: createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0x3a434c,
      map: shieldTex,
      roughness: 0.38,
      metalness: 0.58,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
      side: THREE.DoubleSide,
    }),
    shieldGlass: createPhysicalAutoMaterial({
      kind: 'glass',
      color: 0x102230,
      roughness: 0.04,
      ior: 1.52,
      opacity: 0.78,
      side: THREE.DoubleSide,
    }),
    laserBeam: new THREE.MeshBasicMaterial({
      color: 0xff2634,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    muzzleFlash: new THREE.MeshBasicMaterial({
      map: muzzleTex,
      color: 0xffe29a,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    hitFlashMat: new THREE.MeshStandardMaterial({
      color: 0xffe0c4,
      emissive: 0xff8040,
      emissiveIntensity: 1.8,
      roughness: 0.4,
    }),
  };

  const geos = {
    helmet: buildSculptedHelmetGeo(),
    headSkull: new THREE.SphereGeometry(0.155, 14, 12),
    visorGoggle: new THREE.CylinderGeometry(0.178, 0.178, 0.085, 16, 1, true, -Math.PI * 0.34, Math.PI * 0.68),
    visorSlit: new THREE.BoxGeometry(0.15, 0.026, 0.045),
    nvgMount: new THREE.BoxGeometry(0.08, 0.07, 0.08),
    plateCarrier: buildPlateCarrierGeo(),
    backpack: new THREE.BoxGeometry(0.30, 0.38, 0.16),
    pauldron: new THREE.SphereGeometry(0.135, 12, 10),
    upperArm: new THREE.CapsuleGeometry(0.072, 0.22, 6, 10),
    foreArm: new THREE.CapsuleGeometry(0.064, 0.21, 6, 10),
    pelvis: new THREE.BoxGeometry(0.36, 0.17, 0.22),
    thigh: new THREE.CapsuleGeometry(0.092, 0.26, 6, 10),
    shin: new THREE.CapsuleGeometry(0.076, 0.26, 6, 10),
    kneePad: new THREE.SphereGeometry(0.076, 10, 8),
    boot: new THREE.BoxGeometry(0.14, 0.11, 0.25),
    shieldMesh: buildCurvedShieldGeo(),
    shieldVisor: new THREE.PlaneGeometry(0.38, 0.16),
    laserCyl: new THREE.CylinderGeometry(0.015, 0.015, 1.0, 6, 1, true),
    muzzleStar: buildMuzzleStarGeo(),
  };
  geos.visorGoggle.rotateY(Math.PI);
  geos.laserCyl.rotateX(Math.PI * 0.5);
  geos.laserCyl.translate(0, 0, -0.5);

  function buildWeaponMesh(weaponId) {
    const g = new THREE.Group();
    g.name = `weapon-${weaponId}`;
    if (weaponId === 'as-val') {
      const rec = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.36), mats.gunMetal);
      const sup = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.42, 10), mats.gunMetal);
      sup.rotation.x = Math.PI * 0.5;
      sup.position.set(0, 0.02, -0.36);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.20, 0.08), mats.gunPolymer);
      mag.position.set(0, -0.11, -0.06);
      mag.rotation.x = 0.18;
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.08, 0.24), mats.gunPolymer);
      stock.position.set(0, -0.01, 0.26);
      const optic = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.065, 0.11), mats.gunPolymer);
      optic.position.set(0, 0.085, 0.02);
      g.add(rec, sup, mag, stock, optic);
    } else if (weaponId === 'm4a1') {
      const rec = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.115, 0.38), mats.gunMetal);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.082, 0.34), mats.gunPolymer);
      rail.position.set(0, 0.015, -0.32);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.26, 8), mats.gunMetal);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(0, 0.015, -0.58);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.22, 0.085), mats.gunMetal);
      mag.position.set(0, -0.12, -0.06);
      mag.rotation.x = 0.12;
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.26), mats.gunPolymer);
      stock.position.set(0, -0.01, 0.29);
      const optic = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.13, 8), mats.gunMetal);
      optic.rotation.x = Math.PI * 0.5;
      optic.position.set(0, 0.09, 0.01);
      g.add(rec, rail, barrel, mag, stock, optic);
    } else if (weaponId === 'spas12') {
      const rec = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.36), mats.gunMetal);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.56, 10), mats.gunMetal);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(0, 0.03, -0.44);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.48, 8), mats.gunPolymer);
      tube.rotation.x = Math.PI * 0.5;
      tube.position.set(0, -0.022, -0.40);
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.075, 0.22), mats.gunPolymer);
      pump.position.set(0, -0.02, -0.34);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.28), mats.gunPolymer);
      stock.position.set(0, -0.02, 0.28);
      g.add(rec, barrel, tube, pump, stock);
    } else if (weaponId === 'mp7') {
      const rec = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.115, 0.34), mats.gunPolymer);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 8), mats.gunMetal);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.position.set(0, 0.02, -0.26);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.24, 0.065), mats.gunMetal);
      mag.position.set(0, -0.14, 0.02);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.12, 0.048), mats.gunPolymer);
      grip.position.set(0, -0.08, -0.14);
      const optic = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.055, 0.09), mats.gunMetal);
      optic.position.set(0, 0.085, 0.0);
      g.add(rec, barrel, mag, grip, optic);
    } else {
      const rec = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.52), mats.gunMetal);
      const barrel1 = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.55, 8), mats.gunMetal);
      barrel1.rotation.x = Math.PI * 0.5;
      barrel1.position.set(-0.028, 0.03, -0.46);
      const barrel2 = barrel1.clone();
      barrel2.position.set(0.028, 0.03, -0.46);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.14, 12), mats.gunPolymer);
      drum.rotation.z = Math.PI * 0.5;
      drum.position.set(0, -0.11, -0.06);
      g.add(rec, barrel1, barrel2, drum);
    }
    return g;
  }

  function buildArticulatedHumanoid(opts) {
    const isHero = Boolean(opts.isHero);
    const archetype = opts.archetype || (isHero ? 'hero' : 'rifleman');
    const isBoss = archetype === 'juggernaut';
    const isBreacher = archetype === 'breacher';
    const isShield = archetype === 'shield';

    const armorMat = isHero
      ? mats.heroArmor
      : isBoss
        ? mats.juggArmor
        : isBreacher
          ? mats.breacherArmor
          : mats.enemyArmor;
    const helmetMat = isHero ? mats.heroHelmet : isBoss ? mats.juggArmor : mats.enemyHelmet;
    const clothMat = isHero ? mats.heroCloth : mats.enemyCloth;

    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    bodyPivot.position.y = 0.88;
    root.add(bodyPivot);

    const pelvis = new THREE.Mesh(geos.pelvis, clothMat);
    pelvis.position.y = 0.02;
    bodyPivot.add(pelvis);

    const torsoGroup = new THREE.Group();
    torsoGroup.position.y = 0.10;
    bodyPivot.add(torsoGroup);

    const plateCarrier = new THREE.Mesh(geos.plateCarrier, armorMat);
    plateCarrier.position.y = 0.28;
    plateCarrier.userData._primaryCaster = true;
    torsoGroup.add(plateCarrier);

    const pack = new THREE.Mesh(geos.backpack, isHero ? mats.heroHelmet : mats.enemyCloth);
    pack.position.set(0, 0.28, 0.22);
    torsoGroup.add(pack);

    if (isHero || isBreacher || isBoss) {
      const pScale = isBoss ? 1.38 : isBreacher ? 1.24 : 1.04;
      const pL = new THREE.Mesh(geos.pauldron, armorMat);
      pL.position.set(-0.30, 0.48, 0);
      pL.scale.set(pScale, pScale * 0.82, pScale * 0.95);
      const pR = pL.clone();
      pR.position.x = 0.30;
      torsoGroup.add(pL, pR);
    }

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.64, -0.02);
    torsoGroup.add(headPivot);

    const skull = new THREE.Mesh(geos.headSkull, clothMat);
    skull.position.y = 0.08;
    headPivot.add(skull);

    const helmet = new THREE.Mesh(geos.helmet, helmetMat);
    helmet.position.set(0, 0.11, 0.01);
    helmet.userData._primaryCaster = true;
    headPivot.add(helmet);

    const nvg = new THREE.Mesh(geos.nvgMount, isHero ? mats.heroAccent : mats.gunMetal);
    nvg.position.set(0, 0.22, -0.19);
    headPivot.add(nvg);

    if (isHero) {
      const visor = new THREE.Mesh(geos.visorGoggle, mats.heroVisor);
      visor.position.set(0, 0.10, -0.03);
      headPivot.add(visor);
    } else {
      const slit = new THREE.Mesh(geos.visorSlit, isBoss ? mats.juggVisorAmber : mats.enemyVisorRed);
      slit.position.set(0, 0.10, -0.175);
      headPivot.add(slit);
    }

    function buildArm(side) {
      const armPivot = new THREE.Group();
      armPivot.position.set(side * 0.31, 0.46, 0);
      const upper = new THREE.Mesh(geos.upperArm, clothMat);
      upper.position.y = -0.14;
      const fore = new THREE.Mesh(geos.foreArm, isHero ? mats.heroArmor : clothMat);
      fore.position.set(0, -0.34, -0.10);
      fore.rotation.x = 0.55;
      armPivot.add(upper, fore);
      torsoGroup.add(armPivot);
      return armPivot;
    }

    const armLPivot = buildArm(-1);
    const armRPivot = buildArm(1);

    function buildLeg(side) {
      const legPivot = new THREE.Group();
      legPivot.position.set(side * 0.135, -0.04, 0);
      const thigh = new THREE.Mesh(geos.thigh, clothMat);
      thigh.position.y = -0.20;
      const knee = new THREE.Mesh(geos.kneePad, isHero ? mats.heroArmor : mats.gunPolymer);
      knee.position.set(0, -0.39, -0.05);
      const shin = new THREE.Mesh(geos.shin, clothMat);
      shin.position.y = -0.56;
      const boot = new THREE.Mesh(geos.boot, mats.bootMat);
      boot.position.set(0, -0.76, -0.04);
      legPivot.add(thigh, knee, shin, boot);
      bodyPivot.add(legPivot);
      return legPivot;
    }

    const legLPivot = buildLeg(-1);
    const legRPivot = buildLeg(1);

    let shieldGroup = null;
    if (isShield) {
      shieldGroup = new THREE.Group();
      shieldGroup.position.set(-0.22, 0.12, -0.44);
      const shieldMesh = new THREE.Mesh(geos.shieldMesh, mats.shieldBody);
      shieldMesh.position.y = 0.08;
      const shieldGlass = new THREE.Mesh(geos.shieldVisor, mats.shieldGlass);
      shieldGlass.position.set(0, 0.44, -0.14);
      shieldGroup.add(shieldMesh, shieldGlass);
      torsoGroup.add(shieldGroup);
    }

    const weaponMount = new THREE.Group();
    weaponMount.position.set(0.18, 0.28, -0.42);
    torsoGroup.add(weaponMount);

    return {
      root,
      bodyPivot,
      torsoGroup,
      headPivot,
      armLPivot,
      armRPivot,
      legLPivot,
      legRPivot,
      weaponMount,
      shieldGroup,
      plateCarrier,
      helmet,
      baseArmorMat: armorMat,
    };
  }

  function createHeroRig() {
    const rig = buildArticulatedHumanoid({ isHero: true, archetype: 'hero' });
    rig.root.name = 'hero-mhs-07';

    const weaponMeshes = {
      'as-val': buildWeaponMesh('as-val'),
      m4a1: buildWeaponMesh('m4a1'),
      spas12: buildWeaponMesh('spas12'),
      mp7: buildWeaponMesh('mp7'),
    };
    for (const [id, mesh] of Object.entries(weaponMeshes)) {
      mesh.visible = id === 'as-val';
      rig.weaponMount.add(mesh);
    }

    const laserBeam = new THREE.Mesh(geos.laserCyl, mats.laserBeam);
    laserBeam.position.set(0, 0.02, -0.46);
    laserBeam.renderOrder = 8;
    rig.weaponMount.add(laserBeam);

    const laserDot = createEmissiveHalo(0xff2838, 0.42, 0.95);
    laserDot.position.set(0, 0.02, -8.0);
    laserDot.renderOrder = 9;
    rig.weaponMount.add(laserDot);

    const muzzleMesh = new THREE.Mesh(geos.muzzleStar, mats.muzzleFlash);
    muzzleMesh.position.set(0, 0.02, -0.62);
    muzzleMesh.visible = false;
    muzzleMesh.renderOrder = 10;
    rig.weaponMount.add(muzzleMesh);

    const muzzleHalo = createEmissiveHalo(0xffbe55, 1.35, 0.92);
    muzzleHalo.position.set(0, 0.02, -0.68);
    muzzleHalo.visible = false;
    rig.weaponMount.add(muzzleHalo);

    const muzzleLight = new THREE.PointLight(0xffb44c, 0, 11, 2.0);
    muzzleLight.position.set(0, 1.25, 10.0);
    muzzleLight.castShadow = false;
    muzzleLight.visible = true;
    scene.add(muzzleLight);

    const headlightRig = createVolumetricHeadlightRig({
      single: true,
      height: 1.12,
      z: -0.68,
      pitch: -0.18,
      length: 4.2,
      nearRadius: 0.05,
      farRadius: 0.62,
      color: 0xffd29a,
      coreColor: 0xffe8c4,
      spillColor: 0xffc472,
      intensity: 0.055,
    });
    rig.root.add(headlightRig.group);

    const contactAo = createGroundedContactAo({
      motorcycle: true,
      width: 1.18,
      length: 1.24,
      wheelBase: 0.42,
      tireWidth: 0.34,
      tireLength: 0.42,
      opacity: 0.84,
      tireOpacity: 0.72,
      groundOffset: 0.028,
    });
    rig.root.add(contactAo.group);

    rig.plateCarrier.castShadow = true;
    rig.helmet.castShadow = true;
    rig.plateCarrier.receiveShadow = true;

    scene.add(rig.root);

    let activeWeaponId = 'as-val';
    let shadowsOn = true;
    let volumetricOn = true;

    function setWeapon(id) {
      if (!weaponMeshes[id]) return;
      activeWeaponId = id;
      for (const [k, m] of Object.entries(weaponMeshes)) {
        m.visible = k === id;
      }
    }

    function setVisualFlags(flags = {}) {
      if (flags.shadows !== undefined) {
        shadowsOn = Boolean(flags.shadows);
        rig.plateCarrier.castShadow = shadowsOn;
        rig.helmet.castShadow = shadowsOn;
        contactAo.setVisible(shadowsOn);
      }
      if (flags.volumetric !== undefined) {
        volumetricOn = Boolean(flags.volumetric);
        headlightRig.setIntensity(volumetricOn ? 0.055 : 0);
      }
    }

    function updatePose(heroState, dt, time) {
      if (heroState.weaponId !== activeWeaponId) {
        setWeapon(heroState.weaponId);
      }
      rig.root.visible = heroState.alive;
      rig.root.position.set(heroState.x, heroState.y, heroState.z);
      rig.root.rotation.y = -heroState.yaw;

      const speed = Math.hypot(heroState.vx, heroState.vz);
      const stride = Math.sin(heroState.stridePhase) * Math.min(1, speed / 5.5);

      if (heroState.rollTimer > 0) {
        const p = 1 - heroState.rollTimer / 0.34;
        rig.bodyPivot.position.y = 0.62 + Math.sin(p * Math.PI) * 0.24;
        rig.bodyPivot.rotation.x = p * Math.PI * 2;
        rig.bodyPivot.rotation.z = 0;
        laserBeam.visible = false;
        laserDot.visible = false;
      } else {
        rig.bodyPivot.position.y = 0.88 + Math.abs(stride) * 0.045;
        rig.bodyPivot.rotation.x = Math.min(0.14, speed * 0.015);
        rig.bodyPivot.rotation.z = Math.sin(heroState.stridePhase) * 0.03 * Math.min(1, speed / 6.0);
        laserBeam.visible = true;
        laserDot.visible = heroState.laserHitKind !== 'none';
      }

      rig.legLPivot.rotation.x = stride * 0.68;
      rig.legRPivot.rotation.x = -stride * 0.68;

      rig.armRPivot.rotation.x = -1.18 + heroState.recoilKick * 0.28;
      rig.armRPivot.rotation.y = 0.14;
      rig.armLPivot.rotation.x = -1.24 + heroState.recoilKick * 0.22;
      rig.armLPivot.rotation.y = -0.34;
      rig.torsoGroup.rotation.x = heroState.recoilKick * -0.10;
      rig.weaponMount.position.z = -0.42 + heroState.recoilKick * 0.09;

      const lDist = Math.max(0.35, heroState.laserDist || 12);
      laserBeam.scale.set(1, 1, lDist);
      laserDot.position.set(0, 0.02, -0.46 - lDist);
      const dotPulse = 0.36 + Math.sin(time * 24) * 0.06;
      laserDot.scale.setScalar(heroState.laserHitKind === 'enemy' || heroState.laserHitKind === 'barrel' ? dotPulse * 1.45 : dotPulse);

      const flashOn = heroState.alive && heroState.muzzleFlashTimer > 0;
      muzzleMesh.visible = flashOn;
      muzzleHalo.visible = flashOn;
      if (flashOn) {
        muzzleMesh.rotation.z = time * 55;
        const mScale = activeWeaponId === 'spas12' ? 1.45 : activeWeaponId === 'as-val' ? 0.68 : 1.0;
        muzzleMesh.scale.setScalar(mScale);
        muzzleLight.position.set(
          heroState.x + Math.sin(heroState.yaw) * 0.95,
          1.22,
          heroState.z - Math.cos(heroState.yaw) * 0.95
        );
        muzzleLight.intensity = activeWeaponId === 'spas12' ? 10.5 : activeWeaponId === 'as-val' ? 4.2 : 7.5;
      } else {
        muzzleLight.intensity = 0;
      }

      rig.plateCarrier.material = heroState.hitFlash > 0 ? mats.hitFlashMat : rig.baseArmorMat;
      contactAo.updateGrounded(0, rig.bodyPivot.rotation.x * 0.2, 0, 0);
    }

    return {
      group: rig.root,
      headlightRig,
      contactAo,
      pbrSets: [fabricPbr, metalPbr],
      setWeapon,
      setVisualFlags,
      updatePose,
    };
  }

  function createEnemyRig(archetype) {
    const rig = buildArticulatedHumanoid({ isHero: false, archetype });
    rig.root.name = `enemy-${archetype}`;
    const weaponId =
      archetype === 'juggernaut'
        ? 'rotary'
        : archetype === 'breacher'
          ? 'spas12'
          : archetype === 'shield'
            ? 'mp7'
            : 'm4a1';
    const wMesh = buildWeaponMesh(weaponId);
    rig.weaponMount.add(wMesh);

    const muzzleMesh = new THREE.Mesh(geos.muzzleStar, mats.muzzleFlash);
    muzzleMesh.position.set(0, 0.02, -0.58);
    muzzleMesh.visible = false;
    muzzleMesh.renderOrder = 9;
    rig.weaponMount.add(muzzleMesh);

    const contactAo = createGroundedContactAo({
      motorcycle: true,
      width: archetype === 'juggernaut' ? 1.65 : 1.12,
      length: archetype === 'juggernaut' ? 1.65 : 1.16,
      wheelBase: 0.36,
      tireWidth: 0.3,
      tireLength: 0.36,
      opacity: 0.78,
      tireOpacity: 0.65,
      groundOffset: 0.026,
    });
    rig.root.add(contactAo.group);

    rig.plateCarrier.receiveShadow = true;
    rig.root.visible = false;
    scene.add(rig.root);

    function updatePose(state, time, allowShadow, shadowsEnabled) {
      rig.root.visible = state.alive;
      if (!state.alive) return;
      rig.root.position.set(state.x, state.y, state.z);
      rig.root.rotation.y = -state.yaw;
      rig.root.scale.setScalar(state.scale);

      const spd = Math.hypot(state.vx, state.vz);
      const stride = Math.sin(state.stridePhase) * Math.min(1, spd / 4.2);
      rig.bodyPivot.position.y = 0.88 + Math.abs(stride) * 0.04;
      rig.legLPivot.rotation.x = stride * 0.62;
      rig.legRPivot.rotation.x = -stride * 0.62;
      rig.armRPivot.rotation.x = -1.16;
      rig.armLPivot.rotation.x = state.hasShield ? -0.92 : -1.2;
      rig.armLPivot.rotation.y = state.hasShield ? 0.15 : -0.32;

      muzzleMesh.visible = state.muzzleFlashTimer > 0;
      if (muzzleMesh.visible) {
        muzzleMesh.rotation.z = time * 48 + state.id;
      }

      rig.plateCarrier.material = state.hitFlash > 0 ? mats.hitFlashMat : rig.baseArmorMat;
      rig.plateCarrier.castShadow = Boolean(shadowsEnabled && allowShadow);
      rig.helmet.castShadow = false;
      contactAo.setVisible(Boolean(shadowsEnabled));
      contactAo.updateGrounded(0, 0, 0, 0);
    }

    return {
      archetype,
      group: rig.root,
      contactAo,
      updatePose,
    };
  }

  function createRagdollPool(capacity = 14) {
    const slots = [];
    const archetypes = ['rifleman', 'breacher', 'shield', 'juggernaut'];
    const ragdollMaterials = {
      rifleman: mats.enemyArmor,
      breacher: mats.breacherArmor,
      shield: mats.enemyArmor,
      juggernaut: mats.juggArmor,
    };

    for (let i = 0; i < capacity; i += 1) {
      const rig = buildArticulatedHumanoid({ isHero: false, archetype: 'rifleman' });
      rig.root.name = `ragdoll-${i}`;
      rig.root.visible = false;
      rig.plateCarrier.castShadow = false;
      rig.helmet.castShadow = false;
      rig.plateCarrier.receiveShadow = true;
      const ao = createGroundedContactAo({
        motorcycle: true,
        width: 1.25,
        length: 1.35,
        wheelBase: 0.35,
        tireWidth: 0.25,
        tireLength: 0.25,
        opacity: 0.56,
        tireOpacity: 0.35,
        groundOffset: 0.02,
      });
      rig.root.add(ao.group);
      scene.add(rig.root);
      slots.push({ rig, ao });
    }

    function sync(ragdollStates, shadowsEnabled) {
      for (let i = 0; i < slots.length; i += 1) {
        const slot = slots[i];
        const st = ragdollStates[i];
        if (!st || !st.active) {
          slot.rig.root.visible = false;
          continue;
        }
        slot.rig.root.visible = true;
        const fadeTail = st.age > st.maxAge - 1.6 ? Math.max(0, (st.maxAge - st.age) / 1.6) : 1.0;
        const sinkY = (1 - fadeTail) * 0.42;
        slot.rig.root.position.set(st.x, Math.max(-0.38, st.y - sinkY), st.z);
        slot.rig.root.scale.setScalar(st.scale * (0.4 + fadeTail * 0.6));
        slot.rig.bodyPivot.position.y = 0;
        slot.rig.bodyPivot.rotation.order = 'YXZ';
        slot.rig.bodyPivot.rotation.set(st.pitch, -st.yaw, st.roll);

        slot.rig.headPivot.rotation.set(st.headPitch, 0, st.headRoll);
        slot.rig.armLPivot.rotation.set(st.armLPitch, 0, st.armLRoll);
        slot.rig.armRPivot.rotation.set(st.armRPitch, 0, st.armRRoll);
        slot.rig.legLPivot.rotation.set(st.legLPitch, 0, 0.14);
        slot.rig.legRPivot.rotation.set(st.legRPitch, 0, -0.14);

        const archKey = archetypes.includes(st.archetype) ? st.archetype : 'rifleman';
        slot.rig.plateCarrier.material = ragdollMaterials[archKey];
        slot.ao.setVisible(Boolean(shadowsEnabled) && st.y < 0.85 && fadeTail > 0.25);
        slot.ao.updateGrounded(0, 0, 0, 0);
      }
    }

    return { slots, sync };
  }

  return {
    pbrSets: [fabricPbr, metalPbr],
    hitFlashMat: mats.hitFlashMat,
    createHeroRig,
    createEnemyRig,
    createRagdollPool,
  };
}
