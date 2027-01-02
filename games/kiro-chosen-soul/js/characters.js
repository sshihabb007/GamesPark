import {
  THREE,
  createGaussianSobelPBR,
  createPhysicalAutoMaterial,
  createGroundedContactAo,
  createWindScarf,
  createEmissiveHalo,
  createVolumetricHeadlightRig,
} from '../../../js/three-realism-suite.js';

const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';

export const SOUL_ASPECTS = Object.freeze({
  azure: Object.freeze({
    id: 'azure',
    name: 'Azure Soul',
    tagline: 'Azure Resonance · Balanced Flow',
    bladeCore: 0xecffff,
    bladeGlow: 0x28e8ff,
    bladeDeep: 0x0688b8,
    accent: 0x38e8ff,
    ghostColor: 0x72f5ff,
    flameCore: 0xfff0b8,
    flameGlow: 0xff8a24,
    emissiveBoost: 3.1,
  }),
  solar: Object.freeze({
    id: 'solar',
    name: 'Solar Ember',
    tagline: 'Solar Ember · Heavy Cleave & Pyre',
    bladeCore: 0xfff7dc,
    bladeGlow: 0xff9b28,
    bladeDeep: 0xc2410c,
    accent: 0xfbbf24,
    ghostColor: 0xffc864,
    flameCore: 0xffffff,
    flameGlow: 0xff5a1f,
    emissiveBoost: 3.2,
  }),
  void: Object.freeze({
    id: 'void',
    name: 'Void Eclipse',
    tagline: 'Void Eclipse · Astral Dash & Parry Crit',
    bladeCore: 0xf6e8ff,
    bladeGlow: 0xc85aff,
    bladeDeep: 0x6b21a8,
    accent: 0xc084fc,
    ghostColor: 0xd896ff,
    flameCore: 0xfce7ff,
    flameGlow: 0xd946ef,
    emissiveBoost: 3.25,
  }),
});

function createSafeHalo(color, scale, opacity) {
  if (HAS_DOM) {
    return createEmissiveHalo(color, scale, opacity);
  }
  const mat = new THREE.SpriteMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const s = new THREE.Sprite(mat);
  s.scale.set(scale, scale, 1);
  return s;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function createDarkSmokeTexture() {
  if (!HAS_DOM) return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  const puffs = [
    [128, 128, 96, 0.56],
    [92, 108, 68, 0.44],
    [164, 112, 64, 0.42],
    [118, 162, 62, 0.36],
    [152, 152, 54, 0.34],
  ];
  for (let i = 0; i < puffs.length; i += 1) {
    const [x, y, r, a] = puffs[i];
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    g.addColorStop(0, `rgba(6, 12, 20, ${a})`);
    g.addColorStop(0.55, `rgba(10, 20, 32, ${a * 0.55})`);
    g.addColorStop(1, 'rgba(8, 16, 26, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createEmblemTexture() {
  if (!HAS_DOM) return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#182438';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y, 256, 2);
  }

  ctx.strokeStyle = 'rgba(186, 230, 253, 0.72)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 30);
  ctx.lineTo(204, 128);
  ctx.lineTo(128, 226);
  ctx.lineTo(52, 128);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(56, 224, 255, 0.52)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(128, 128, 60, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#dbeafe';
  ctx.font = '700 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MHS', 128, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createWraithMaskTexture() {
  if (!HAS_DOM) return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#11161e';
  ctx.fillRect(0, 0, 256, 256);

  const grad = ctx.createRadialGradient(128, 118, 14, 128, 128, 118);
  grad.addColorStop(0, '#c8d0d8');
  grad.addColorStop(0.58, '#8a94a2');
  grad.addColorStop(0.88, '#2b3340');
  grad.addColorStop(1, '#0c1016');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(128, 128, 92, 114, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(10, 14, 20, 0.78)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 22);
  ctx.lineTo(120, 74);
  ctx.lineTo(132, 108);
  ctx.moveTo(176, 56);
  ctx.lineTo(154, 104);
  ctx.stroke();

  ctx.fillStyle = '#05080d';
  ctx.beginPath();
  ctx.moveTo(64, 112);
  ctx.lineTo(108, 122);
  ctx.lineTo(96, 138);
  ctx.lineTo(68, 128);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(192, 112);
  ctx.lineTo(148, 122);
  ctx.lineTo(160, 138);
  ctx.lineTo(188, 128);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#7bf5ff';
  ctx.beginPath();
  ctx.ellipse(88, 124, 12, 4.5, 0.2, 0, Math.PI * 2);
  ctx.ellipse(168, 124, 12, 4.5, -0.2, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createObsidianArmorTexture() {
  if (!HAS_DOM) return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0b121a';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 85; i += 1) {
    const x = (i * 97) % 512;
    const y = (i * 151) % 512;
    const w = 28 + (i % 5) * 26;
    const h = 18 + (i % 4) * 20;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(20, 34, 48, 0.34)' : 'rgba(4, 8, 13, 0.45)';
    ctx.fillRect(x, y, w, h);
  }

  ctx.strokeStyle = 'rgba(34, 211, 238, 0.48)';
  ctx.lineWidth = 2.2;
  for (let k = 0; k < 5; k += 1) {
    const sx = 54 + k * 102;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx + ((k % 2 === 0) ? 18 : -16), 170);
    ctx.lineTo(sx - ((k % 2 === 0) ? 14 : -18), 350);
    ctx.lineTo(sx + 8, 512);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createSharedCharacterPbr() {
  const clothPbr = createGaussianSobelPBR({
    preset: 'plush-fabric',
    size: 256,
    repeatX: 2,
    repeatY: 2,
    normalStrength: 1.1,
    smoothPasses: 1,
    seed: 9101,
  });

  const obsidianPbr = createGaussianSobelPBR({
    preset: 'asphalt-gp',
    size: 256,
    repeatX: 2,
    repeatY: 2,
    normalStrength: 1.85,
    smoothPasses: 1,
    seed: 9209,
  });

  const emblemMap = createEmblemTexture();
  const maskMap = createWraithMaskTexture();
  const obsidianArmorMap = createObsidianArmorTexture();
  const darkSmokeMap = createDarkSmokeTexture();

  return {
    clothPbr,
    obsidianPbr,
    emblemMap,
    maskMap,
    obsidianArmorMap,
    darkSmokeMap,
    pbrSets: [clothPbr, obsidianPbr],
    dispose() {
      clothPbr.dispose();
      obsidianPbr.dispose();
      if (emblemMap) emblemMap.dispose();
      if (maskMap) maskMap.dispose();
      if (obsidianArmorMap) obsidianArmorMap.dispose();
      if (darkSmokeMap) darkSmokeMap.dispose();
    },
  };
}

function buildLatheLimb(rBot, rMid, rTop, length, radialSegs = 10) {
  const pts = [
    new THREE.Vector2(Math.max(0.008, rBot * 0.55), -length),
    new THREE.Vector2(rBot, -length * 0.92),
    new THREE.Vector2(rMid, -length * 0.48),
    new THREE.Vector2(rTop, -length * 0.08),
    new THREE.Vector2(Math.max(0.008, rTop * 0.65), 0),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.computeVertexNormals();
  return geo;
}

function buildSculptedTorsoGeometry() {
  const pts = [
    new THREE.Vector2(0.02, 0.0),
    new THREE.Vector2(0.155, 0.04),
    new THREE.Vector2(0.148, 0.17),
    new THREE.Vector2(0.195, 0.36),
    new THREE.Vector2(0.232, 0.53),
    new THREE.Vector2(0.185, 0.64),
    new THREE.Vector2(0.072, 0.69),
    new THREE.Vector2(0.02, 0.71),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.scale(1.08, 1.0, 0.72);
  geo.computeVertexNormals();
  return geo;
}

function buildSculptedTunicSkirtGeometry() {
  const pts = [
    new THREE.Vector2(0.24, -0.32),
    new THREE.Vector2(0.21, -0.18),
    new THREE.Vector2(0.172, -0.04),
    new THREE.Vector2(0.162, 0.04),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.scale(1.04, 1.0, 0.80);
  geo.computeVertexNormals();
  return geo;
}

function buildSculptedBladeGeometry(length = 1.54, baseW = 0.056) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(baseW * 0.55, 0.04);
  shape.lineTo(baseW * 0.44, length * 0.78);
  shape.lineTo(0.012, length * 0.94);
  shape.lineTo(0, length);
  shape.lineTo(-baseW * 0.24, length * 0.91);
  shape.lineTo(-baseW * 0.40, length * 0.75);
  shape.lineTo(-baseW * 0.48, 0.04);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.007,
    bevelSegments: 2,
    steps: 1,
  });
  geo.translate(0, 0, -0.008);
  geo.computeVertexNormals();
  return geo;
}

function buildAngularPauldronGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.55, -0.45);
  shape.lineTo(-0.42, 0.25);
  shape.lineTo(0.08, 0.54);
  shape.lineTo(0.68, 0.44);
  shape.lineTo(0.92, -0.18);
  shape.lineTo(0.56, -0.58);
  shape.lineTo(-0.18, -0.48);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.62,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.08,
    bevelSegments: 2,
    steps: 1,
  });
  geo.translate(0, 0, -0.31);
  geo.computeVertexNormals();
  return geo;
}

function buildCurvedHornGeometry(length = 1.35, baseR = 0.13, curveX = 0.52, curveZ = 0.28) {
  const segs = 10;
  const radial = 7;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs;
    const r = baseR * Math.pow(1 - t, 1.25) + 0.012;
    const cx = Math.pow(t, 1.55) * curveX;
    const cy = t * length - Math.pow(t, 2.4) * 0.18;
    const cz = Math.pow(t, 1.8) * curveZ;
    for (let j = 0; j <= radial; j += 1) {
      const a = (j / radial) * Math.PI * 2;
      positions.push(cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r);
      uvs.push(j / radial, t);
    }
  }
  const ring = radial + 1;
  for (let i = 0; i < segs; i += 1) {
    for (let j = 0; j < radial; j += 1) {
      const a = i * ring + j;
      const b = a + 1;
      const c = a + ring;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildWraithCloakGeometry(scaleY = 1.0) {
  const segs = 14;
  const rings = 6;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let r = 0; r <= rings; r += 1) {
    const t = r / rings;
    const y = (0.14 + t * 1.66) * scaleY;
    for (let s = 0; s <= segs; s += 1) {
      const a = (s / segs) * Math.PI * 2;
      const tatter = t < 0.35 ? Math.sin(a * 5.0 + r) * 0.14 * (1 - t / 0.35) : 0;
      const baseRad = t < 0.55 ? 0.56 - t * 0.45 : 0.31 + Math.sin((t - 0.55) * Math.PI * 1.9) * 0.18;
      const rad = Math.max(0.06, baseRad + tatter);
      const hunchZ = t > 0.45 ? -(t - 0.45) * 0.42 : (0.45 - t) * 0.24;
      const vx = Math.cos(a) * rad * (t > 0.65 ? 1.25 : 0.96);
      const vz = Math.sin(a) * rad * 0.78 + hunchZ;
      positions.push(vx, y + (t === 0 ? Math.sin(a * 6.0) * 0.18 : 0), vz);
      uvs.push(s / segs, t);
    }
  }

  const row = segs + 1;
  for (let r = 0; r < rings; r += 1) {
    for (let s = 0; s < segs; s += 1) {
      const a = r * row + s;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCrescentSlashGeometry(innerR = 1.45, outerR = 2.65, arcAngle = Math.PI * 1.15, segs = 28) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i += 1) {
    const t = i / segs;
    const ang = -arcAngle * 0.5 + t * arcAngle;
    const taper = Math.sin(t * Math.PI);
    const curInner = innerR + (outerR - innerR) * (1 - taper) * 0.65;
    const curOuter = innerR + (outerR - innerR) * (0.25 + taper * 0.75);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    positions.push(ca * curInner, 0, sa * curInner);
    uvs.push(t, 0);
    positions.push(ca * curOuter, 0.08 * taper, sa * curOuter);
    uvs.push(t, 1);
  }
  for (let i = 0; i < segs; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCrescentSlashPool(scene, initialAspect) {
  const geo = buildCrescentSlashGeometry(1.35, 2.75, Math.PI * 1.12, 28);
  const pool = [];
  for (let i = 0; i < 4; i += 1) {
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uCoreColor: { value: new THREE.Color(initialAspect.bladeCore) },
        uGlowColor: { value: new THREE.Color(initialAspect.bladeGlow) },
        uProgress: { value: 0 },
        uAlpha: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uCoreColor;
        uniform vec3 uGlowColor;
        uniform float uProgress;
        uniform float uAlpha;
        varying vec2 vUv;
        void main() {
          float head = smoothstep(uProgress - 0.85, uProgress, vUv.x) * (1.0 - smoothstep(uProgress, uProgress + 0.14, vUv.x));
          float radial = smoothstep(0.0, 0.32, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
          float core = smoothstep(0.58, 0.94, vUv.y);
          vec3 col = mix(uGlowColor, uCoreColor, core) * 2.6;
          float a = head * radial * uAlpha;
          if (a < 0.015) discard;
          gl_FragColor = vec4(col, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    mesh.renderOrder = 9;
    if (scene) scene.add(mesh);
    pool.push({ mesh, mat, age: 0, life: 0.28, active: false, spinSpeed: 0 });
  }
  let cursor = 0;

  function spawn(x, y, z, yaw, step = 0) {
    const slot = pool[cursor];
    cursor = (cursor + 1) % pool.length;
    slot.active = true;
    slot.age = 0;
    slot.life = step === 2 ? 0.34 : 0.25;
    slot.mesh.visible = true;
    slot.mesh.position.set(x, y + 1.15, z);
    const tiltX = step === 0 ? 0.22 : step === 1 ? -0.26 : 0.08;
    const tiltZ = step === 0 ? -0.28 : step === 1 ? 0.32 : 0.58;
    slot.mesh.rotation.set(tiltX, yaw - Math.PI * 0.5 + (step === 1 ? 0.35 : -0.35), tiltZ);
    slot.spinSpeed = step === 1 ? -3.4 : 3.6;
    const scale = step === 2 ? 1.28 : 1.0;
    slot.mesh.scale.setScalar(scale);
    slot.mat.uniforms.uProgress.value = 0.2;
    slot.mat.uniforms.uAlpha.value = 0.96;
  }

  function update(dt) {
    for (let i = 0; i < pool.length; i += 1) {
      const s = pool[i];
      if (!s.active) continue;
      s.age += dt;
      const frac = s.age / s.life;
      if (frac >= 1) {
        s.active = false;
        s.mesh.visible = false;
      } else {
        s.mesh.rotation.y += s.spinSpeed * dt;
        s.mat.uniforms.uProgress.value = 0.25 + frac * 0.95;
        s.mat.uniforms.uAlpha.value = (1 - frac * frac) * 0.95;
      }
    }
  }

  function setAspect(aspect) {
    for (let i = 0; i < pool.length; i += 1) {
      pool[i].mat.uniforms.uCoreColor.value.setHex(aspect.bladeCore);
      pool[i].mat.uniforms.uGlowColor.value.setHex(aspect.bladeGlow);
    }
  }

  function setVisible(on) {
    if (!on) {
      for (let i = 0; i < pool.length; i += 1) pool[i].mesh.visible = false;
    }
  }

  function dispose() {
    geo.dispose();
    for (let i = 0; i < pool.length; i += 1) {
      if (pool[i].mesh.parent) pool[i].mesh.parent.remove(pool[i].mesh);
      pool[i].mat.dispose();
    }
  }

  return { spawn, update, setAspect, setVisible, dispose };
}

function createSlashRibbonTrail(maxSegments = 16) {
  const segCount = maxSegments;
  const vertCount = segCount * 2;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const alphas = new Float32Array(vertCount);
  const indices = new Uint16Array((segCount - 1) * 6);

  for (let i = 0; i < segCount; i += 1) {
    const t = i / (segCount - 1);
    uvs[i * 4] = t;
    uvs[i * 4 + 1] = 0;
    uvs[i * 4 + 2] = t;
    uvs[i * 4 + 3] = 1;
  }
  for (let i = 0; i < segCount - 1; i += 1) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    const o = i * 6;
    indices[o] = a;
    indices[o + 1] = c;
    indices[o + 2] = b;
    indices[o + 3] = b;
    indices[o + 4] = c;
    indices[o + 5] = d;
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  const posAttr = new THREE.BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  const alphaAttr = new THREE.BufferAttribute(alphas, 1);
  alphaAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aAlpha', alphaAttr);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uCoreColor: { value: new THREE.Color(0xecffff) },
      uEdgeColor: { value: new THREE.Color(0x28e8ff) },
      uOpacity: { value: 0.92 },
    },
    vertexShader: `
      attribute float aAlpha;
      varying vec2 vUv;
      varying float vAlpha;
      void main() {
        vUv = uv;
        vAlpha = aAlpha;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uCoreColor;
      uniform vec3 uEdgeColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vAlpha;
      void main() {
        float widthMask = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y));
        float tipCore = smoothstep(0.50, 0.94, vUv.y);
        vec3 col = mix(uEdgeColor, uCoreColor, tipCore) * 2.3;
        float alpha = vAlpha * widthMask * uOpacity;
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;

  const baseHist = new Float32Array(segCount * 3);
  const tipHist = new Float32Array(segCount * 3);
  const alphaHist = new Float32Array(segCount);

  function reset(bx, by, bz, tx, ty, tz) {
    for (let i = 0; i < segCount; i += 1) {
      const o = i * 3;
      baseHist[o] = bx;
      baseHist[o + 1] = by;
      baseHist[o + 2] = bz;
      tipHist[o] = tx;
      tipHist[o + 1] = ty;
      tipHist[o + 2] = tz;
      alphaHist[i] = 0;
    }
    sync();
  }

  function pushSample(bx, by, bz, tx, ty, tz, intensity, dt) {
    for (let i = segCount - 1; i > 0; i -= 1) {
      const dst = i * 3;
      const src = (i - 1) * 3;
      baseHist[dst] = baseHist[src];
      baseHist[dst + 1] = baseHist[src + 1];
      baseHist[dst + 2] = baseHist[src + 2];
      tipHist[dst] = tipHist[src];
      tipHist[dst + 1] = tipHist[src + 1];
      tipHist[dst + 2] = tipHist[src + 2];
      alphaHist[i] = Math.max(0, alphaHist[i - 1] - dt * 4.4);
    }
    baseHist[0] = bx;
    baseHist[1] = by;
    baseHist[2] = bz;
    tipHist[0] = tx;
    tipHist[1] = ty;
    tipHist[2] = tz;
    alphaHist[0] = clamp(intensity, 0, 1);
    sync();
  }

  function sync() {
    let anyVisible = false;
    for (let i = 0; i < segCount; i += 1) {
      const t = 1 - i / (segCount - 1);
      const a = alphaHist[i] * t * t;
      if (a > 0.015) anyVisible = true;
      const o = i * 3;
      const p0 = i * 6;
      positions[p0] = baseHist[o];
      positions[p0 + 1] = baseHist[o + 1];
      positions[p0 + 2] = baseHist[o + 2];
      positions[p0 + 3] = tipHist[o];
      positions[p0 + 4] = tipHist[o + 1];
      positions[p0 + 5] = tipHist[o + 2];
      alphas[i * 2] = a * 0.42;
      alphas[i * 2 + 1] = a;
    }
    mesh.visible = anyVisible;
    if (anyVisible) {
      posAttr.needsUpdate = true;
      alphaAttr.needsUpdate = true;
    }
  }

  function setAspect(aspect) {
    mat.uniforms.uCoreColor.value.setHex(aspect.bladeCore);
    mat.uniforms.uEdgeColor.value.setHex(aspect.bladeGlow);
  }

  function dispose() {
    if (mesh.parent) mesh.parent.remove(mesh);
    geo.dispose();
    mat.dispose();
  }

  return { mesh, reset, pushSample, setAspect, dispose };
}

function createGhostSilhouette(colorHex) {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.48, 5, 10), mat);
  torso.position.set(0, 1.18, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), mat);
  head.position.set(0, 1.66, 0.02);
  const legL = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.58, 4, 8), mat);
  legL.position.set(-0.11, 0.48, 0.14);
  legL.rotation.x = -0.38;
  const legR = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.58, 4, 8), mat);
  legR.position.set(0.11, 0.48, -0.14);
  legR.rotation.x = 0.38;
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.036, 1.32, 0.06), mat);
  blade.position.set(0.36, 1.22, 0.25);
  blade.rotation.set(-0.9, 0.2, -0.4);
  const streakA = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 2.2), mat);
  streakA.rotation.x = Math.PI * 0.5;
  streakA.position.set(-0.14, 1.16, 0.92);
  const streakB = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 1.9), mat);
  streakB.rotation.x = Math.PI * 0.5;
  streakB.position.set(0.18, 0.94, 0.78);

  group.add(torso, head, legL, legR, blade, streakA, streakB);
  group.visible = false;

  return {
    group,
    material: mat,
    age: 0,
    life: 0.28,
    active: false,
    dispose() {
      if (group.parent) group.parent.remove(group);
      torso.geometry.dispose();
      head.geometry.dispose();
      legL.geometry.dispose();
      legR.geometry.dispose();
      blade.geometry.dispose();
      streakA.geometry.dispose();
      streakB.geometry.dispose();
      mat.dispose();
    },
  };
}

export function createCharacterFactory(scene) {
  const shared = createSharedCharacterPbr();

  function createKiroRig(initialAspectId = 'azure') {
    const aspect = SOUL_ASPECTS[initialAspectId] || SOUL_ASPECTS.azure;
    const root = new THREE.Group();
    root.name = 'kiro-hero-root';

    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const tunicMat = new THREE.MeshStandardMaterial({
      color: 0x1a2942,
      map: shared.clothPbr.map,
      normalMap: shared.clothPbr.normalMap,
      roughnessMap: shared.clothPbr.roughnessMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.86,
      metalness: 0.06,
    });

    const pantsMat = new THREE.MeshStandardMaterial({
      color: 0x151e2e,
      normalMap: shared.clothPbr.normalMap,
      roughnessMap: shared.clothPbr.roughnessMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.88,
      metalness: 0.04,
    });

    const trimClothMat = new THREE.MeshStandardMaterial({
      color: 0xdceefa,
      normalMap: shared.clothPbr.normalMap,
      roughnessMap: shared.clothPbr.roughnessMap,
      roughness: 0.78,
      metalness: 0.06,
    });

    const leatherMat = createPhysicalAutoMaterial({
      kind: 'leather',
      color: 0x261d1a,
      roughness: 0.78,
      clearcoat: 0.06,
    });

    const pauldronMat = createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0x334866,
      metalness: 0.70,
      roughness: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.09,
    });

    const silverEmblemMat = createPhysicalAutoMaterial({
      kind: 'chrome',
      color: 0xcbe4f8,
      metalness: 0.88,
      roughness: 0.2,
      clearcoat: 0.65,
    });

    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xc48e6e,
      roughness: 0.70,
      metalness: 0.02,
    });

    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x131117,
      roughness: 0.86,
      metalness: 0.04,
    });

    const backPlateMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: shared.emblemMap,
      normalMap: shared.clothPbr.normalMap,
      roughness: 0.65,
      metalness: 0.24,
      side: THREE.DoubleSide,
    });

    const bladeCoreMat = new THREE.MeshStandardMaterial({
      color: aspect.bladeCore,
      emissive: new THREE.Color(aspect.bladeGlow),
      emissiveIntensity: aspect.emissiveBoost,
      roughness: 0.14,
      metalness: 0.22,
    });

    const bladeAuraMat = new THREE.MeshBasicMaterial({
      color: aspect.bladeGlow,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const pelvis = new THREE.Group();
    pelvis.position.set(0, 0.98, 0);
    bodyPivot.add(pelvis);

    const skirtGeo = buildSculptedTunicSkirtGeometry();
    const skirtMesh = new THREE.Mesh(skirtGeo, tunicMat);
    skirtMesh.position.set(0, 0.03, 0);
    skirtMesh.castShadow = true;
    skirtMesh.receiveShadow = true;
    pelvis.add(skirtMesh);

    const beltMesh = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.032, 8, 18), leatherMat);
    beltMesh.rotation.x = Math.PI * 0.5;
    beltMesh.scale.set(1.06, 0.82, 1.0);
    beltMesh.position.set(0, 0.04, 0);
    pelvis.add(beltMesh);

    const buckleMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.046, 0), pauldronMat);
    buckleMesh.scale.set(1.2, 0.85, 0.5);
    buckleMesh.position.set(0, 0.04, -0.16);
    pelvis.add(buckleMesh);

    const torso = new THREE.Group();
    torso.position.set(0, 0.04, 0);
    pelvis.add(torso);

    const torsoGeo = buildSculptedTorsoGeometry();
    const torsoMesh = new THREE.Mesh(torsoGeo, tunicMat);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    torso.add(torsoMesh);

    const collarMesh = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.032, 8, 16), trimClothMat);
    collarMesh.rotation.x = Math.PI * 0.45;
    collarMesh.position.set(0, 0.60, -0.02);
    torso.add(collarMesh);

    const crossStrapL = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.56, 0.032), trimClothMat);
    crossStrapL.position.set(0.048, 0.36, -0.142);
    crossStrapL.rotation.z = 0.40;
    const crossStrapR = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.56, 0.032), trimClothMat);
    crossStrapR.position.set(-0.048, 0.36, -0.142);
    crossStrapR.rotation.z = -0.40;
    torso.add(crossStrapL, crossStrapR);

    const emblemBackMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.26), backPlateMat);
    emblemBackMesh.position.set(0, 0.39, 0.164);
    torso.add(emblemBackMesh);

    const pauldronGeo = new THREE.SphereGeometry(0.102, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58);
    const pauldronL = new THREE.Mesh(pauldronGeo, pauldronMat);
    pauldronL.position.set(-0.248, 0.56, 0.0);
    pauldronL.rotation.z = 0.48;
    const pauldronR = new THREE.Mesh(pauldronGeo, pauldronMat);
    pauldronR.position.set(0.248, 0.56, 0.0);
    pauldronR.rotation.z = -0.48;
    torso.add(pauldronL, pauldronR);

    // Sleek athletic head & windswept hair (refined scale to avoid bobble-head look)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.69, 0);
    torso.add(headGroup);

    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.060, 0.10, 10), skinMat);
    neckMesh.position.set(0, 0.04, 0);
    headGroup.add(neckMesh);

    const skullMesh = new THREE.Mesh(new THREE.SphereGeometry(0.112, 14, 12), skinMat);
    skullMesh.scale.set(0.90, 1.08, 0.96);
    skullMesh.position.set(0, 0.175, -0.008);
    skullMesh.castShadow = true;
    headGroup.add(skullMesh);

    const hairGroup = new THREE.Group();
    hairGroup.position.set(0, 0.195, 0.01);
    headGroup.add(hairGroup);

    const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.126, 12, 10), hairMat);
    hairCrown.scale.set(1.04, 0.94, 1.08);
    hairCrown.position.set(0, 0.036, 0.014);
    hairGroup.add(hairCrown);

    const hairLockGeo = new THREE.ConeGeometry(0.056, 0.125, 6);
    const lockSpecs = [
      [-0.082, 0.065, 0.045, 0.45, 0, 0.72],
      [0.082, 0.065, 0.045, 0.45, 0, -0.72],
      [0.0, 0.095, 0.035, 0.62, 0, 0.04],
      [-0.058, 0.085, -0.035, -0.25, 0, 0.48],
      [0.058, 0.085, -0.035, -0.25, 0, -0.48],
      [0.0, 0.015, 0.098, 1.25, 0, 0.0],
      [-0.072, -0.012, 0.078, 1.12, 0, 0.52],
      [0.072, -0.012, 0.078, 1.12, 0, -0.52],
    ];
    for (let i = 0; i < lockSpecs.length; i += 1) {
      const [lx, ly, lz, rx, ry, rz] = lockSpecs[i];
      const lock = new THREE.Mesh(hairLockGeo, hairMat);
      lock.position.set(lx, ly, lz);
      lock.rotation.set(rx, ry, rz);
      hairGroup.add(lock);
    }

    const headBand = new THREE.Mesh(new THREE.TorusGeometry(0.114, 0.013, 6, 16), trimClothMat);
    headBand.rotation.x = Math.PI * 0.52;
    headBand.position.set(0, 0.215, -0.004);
    headGroup.add(headBand);

    const upperArmGeo = buildLatheLimb(0.050, 0.060, 0.068, 0.31, 10);
    const forearmGeo = buildLatheLimb(0.042, 0.050, 0.054, 0.30, 10);
    const handGeo = new THREE.SphereGeometry(0.048, 8, 8);

    function buildArm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.248, 0.53, 0);
      torso.add(shoulder);

      const upper = new THREE.Mesh(upperArmGeo, tunicMat);
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.30, 0);
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(forearmGeo, skinMat);
      elbow.add(forearm);

      const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.14, 10), leatherMat);
      bracer.position.set(0, -0.19, 0);
      elbow.add(bracer);

      const hand = new THREE.Mesh(handGeo, leatherMat);
      hand.position.set(0, -0.30, 0);
      elbow.add(hand);

      return { shoulder, elbow, hand, upper };
    }

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    const thighGeo = buildLatheLimb(0.068, 0.088, 0.100, 0.48, 10);
    const shinGeo = buildLatheLimb(0.052, 0.064, 0.072, 0.47, 10);
    const bootGeo = new THREE.CapsuleGeometry(0.058, 0.14, 4, 8);

    function buildLeg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.112, -0.02, 0);
      pelvis.add(hip);

      const thigh = new THREE.Mesh(thighGeo, pantsMat);
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.46, 0);
      hip.add(knee);

      const shin = new THREE.Mesh(shinGeo, leatherMat);
      knee.add(shin);

      const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.25, 10), pauldronMat);
      greave.position.set(0, -0.25, -0.01);
      knee.add(greave);

      const boot = new THREE.Mesh(bootGeo, leatherMat);
      boot.rotation.x = Math.PI * 0.5;
      boot.position.set(0, -0.465, -0.045);
      knee.add(boot);

      return { hip, knee, thigh };
    }

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    const swordGroup = new THREE.Group();
    swordGroup.position.set(0, -0.305, -0.03);
    swordGroup.rotation.set(-Math.PI * 0.5, 0, 0);
    rightArm.elbow.add(swordGroup);

    const gripMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.024, 0.28, 8), leatherMat);
    gripMesh.position.set(0, -0.10, 0);
    swordGroup.add(gripMesh);

    const pommelMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), silverEmblemMat);
    pommelMesh.position.set(0, -0.25, 0);
    swordGroup.add(pommelMesh);

    const guardMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.032, 0.052), pauldronMat);
    guardMesh.position.set(0, 0.04, 0);
    swordGroup.add(guardMesh);

    const bladeGeo = buildSculptedBladeGeometry(1.56, 0.054);
    const bladeMesh = new THREE.Mesh(bladeGeo, bladeCoreMat);
    bladeMesh.position.set(0, 0.05, 0);
    bladeMesh.castShadow = true;
    swordGroup.add(bladeMesh);

    const bladeAuraMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.052, 1.56, 10, 1, true),
      bladeAuraMat
    );
    bladeAuraMesh.position.set(0, 0.83, 0);
    bladeAuraMesh.renderOrder = 7;
    swordGroup.add(bladeAuraMesh);

    const bladeTipHalo = createSafeHalo(aspect.bladeGlow, 0.58, 0.44);
    bladeTipHalo.position.set(0, 1.18, 0);
    swordGroup.add(bladeTipHalo);

    const bladeBaseMarker = new THREE.Object3D();
    bladeBaseMarker.position.set(0, 0.14, 0);
    const bladeTipMarker = new THREE.Object3D();
    bladeTipMarker.position.set(0, 1.60, 0);
    swordGroup.add(bladeBaseMarker, bladeTipMarker);

    // Subtle ground aura spill only (keeps volumetric rig active with zero opaque white chest cone)
    const bladeBeamRig = createVolumetricHeadlightRig({
      single: true,
      offsetX: 0.25,
      height: 0.72,
      z: -0.22,
      pitch: -0.45,
      length: 3.4,
      coreLength: 1.8,
      spillLength: 3.2,
      nearRadius: 0.06,
      farRadius: 0.65,
      coreNearRadius: 0.03,
      coreFarRadius: 0.22,
      spillNearWidth: 0.35,
      spillFarWidth: 1.4,
      color: aspect.bladeGlow,
      coreColor: aspect.bladeCore,
      spillColor: aspect.bladeGlow,
      intensity: 0.09,
    });
    root.add(bladeBeamRig.group);

    const parryShieldGeo = new THREE.RingGeometry(0.42, 0.84, 24);
    const parryShieldMat = new THREE.MeshBasicMaterial({
      color: aspect.bladeGlow,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const parryShieldMesh = new THREE.Mesh(parryShieldGeo, parryShieldMat);
    parryShieldMesh.position.set(0, 1.18, -0.58);
    parryShieldMesh.visible = false;
    parryShieldMesh.renderOrder = 9;
    root.add(parryShieldMesh);

    const flameHandHalo = createSafeHalo(aspect.flameGlow, 0.95, 0.0);
    flameHandHalo.position.set(0, -0.31, 0);
    leftArm.elbow.add(flameHandHalo);

    const capeAnchor = new THREE.Object3D();
    capeAnchor.position.set(0, 0.56, 0.155);
    torso.add(capeAnchor);

    // Sleek tapered flowing martial scarf/sash ribbon (natural silhouette, never a stiff plank)
    const windScarf = createWindScarf({
      segments: 12,
      length: 0.92,
      width: 0.19,
      color: 0x16253d,
      roughness: 0.84,
      windGain: 1.45,
      gravity: 6.2,
    });
    if (scene) scene.add(windScarf.mesh);

    const slashTrail = createSlashRibbonTrail(16);
    slashTrail.setAspect(aspect);
    if (scene) scene.add(slashTrail.mesh);

    const crescentPool = createCrescentSlashPool(scene, aspect);

    const ghostPool = [
      createGhostSilhouette(aspect.ghostColor),
      createGhostSilhouette(aspect.ghostColor),
      createGhostSilhouette(aspect.ghostColor),
    ];
    for (let i = 0; i < ghostPool.length; i += 1) {
      if (scene) scene.add(ghostPool[i].group);
    }
    let ghostCursor = 0;
    let ghostSpawnTimer = 0;

    const contactAo = createGroundedContactAo({
      wheels: 2,
      width: 1.05,
      length: 1.15,
      wheelBase: 0.36,
      tireWidth: 0.28,
      tireLength: 0.38,
      opacity: 0.78,
      tireOpacity: 0.65,
      groundOffset: 0.035,
    });
    root.add(contactAo.group);

    if (scene) scene.add(root);

    const _capeWorldPos = new THREE.Vector3();
    const _windVec = new THREE.Vector3();
    const _baseWorld = new THREE.Vector3();
    const _tipWorld = new THREE.Vector3();
    let runCycle = 0;
    let trailInitialized = false;
    let activeAspect = aspect;

    function setAspect(aspectId) {
      const next = SOUL_ASPECTS[aspectId] || SOUL_ASPECTS.azure;
      activeAspect = next;
      bladeCoreMat.color.setHex(next.bladeCore);
      bladeCoreMat.emissive.setHex(next.bladeGlow);
      bladeCoreMat.emissiveIntensity = next.emissiveBoost;
      bladeAuraMat.color.setHex(next.bladeGlow);
      if (bladeTipHalo.material && bladeTipHalo.material.color) {
        bladeTipHalo.material.color.setHex(next.bladeGlow);
      }
      if (flameHandHalo.material && flameHandHalo.material.color) {
        flameHandHalo.material.color.setHex(next.flameGlow);
      }
      parryShieldMat.color.setHex(next.bladeGlow);
      bladeBeamRig.setColors({
        color: next.bladeGlow,
        coreColor: next.bladeCore,
        spillColor: next.bladeGlow,
      });
      slashTrail.setAspect(next);
      crescentPool.setAspect(next);
      for (let i = 0; i < ghostPool.length; i += 1) {
        ghostPool[i].material.color.setHex(next.ghostColor);
      }
    }

    function spawnSlashArc(x, y, z, yaw, step = 0) {
      crescentPool.spawn(x, y, z, yaw, step);
    }

    function spawnGhost(px, py, pz, yaw) {
      const g = ghostPool[ghostCursor];
      ghostCursor = (ghostCursor + 1) % ghostPool.length;
      g.active = true;
      g.age = 0;
      g.life = 0.28;
      g.group.position.set(px, py, pz);
      g.group.rotation.set(0, yaw, 0);
      g.group.scale.set(1.02, 1.0, 1.08);
      g.material.opacity = 0.56;
      g.group.visible = true;
    }

    function resetPose(px, py, pz, yaw) {
      root.position.set(px, py, pz);
      root.rotation.set(0, yaw, 0);
      root.updateMatrixWorld(true);
      capeAnchor.getWorldPosition(_capeWorldPos);
      windScarf.reset(_capeWorldPos);
      bladeBaseMarker.getWorldPosition(_baseWorld);
      bladeTipMarker.getWorldPosition(_tipWorld);
      slashTrail.reset(
        _baseWorld.x,
        _baseWorld.y,
        _baseWorld.z,
        _tipWorld.x,
        _tipWorld.y,
        _tipWorld.z
      );
      trailInitialized = true;
      for (let i = 0; i < ghostPool.length; i += 1) {
        ghostPool[i].active = false;
        ghostPool[i].group.visible = false;
      }
    }

    function updatePose(state, dt, time) {
      root.position.set(state.x, state.y, state.z);
      root.rotation.set(0, state.yaw, 0);

      const horizSpeed = Math.hypot(state.vx, state.vz);
      const speedNorm = clamp(horizSpeed / 10.5, 0, 1.2);
      runCycle += dt * (2.6 + speedNorm * 9.8);

      const isAir = !state.grounded;
      const isDashing = state.dashTimer > 0;
      const isAttacking = state.attackTimer > 0;
      const isParrying = state.parryTimer > 0;
      const isFinisher = state.finisherTimer > 0;
      const isFlameCast = state.flameCastTimer > 0;

      const stride = Math.sin(runCycle) * speedNorm;
      const strideCos = Math.cos(runCycle) * speedNorm;
      const breathe = Math.sin(time * 2.8) * 0.016;

      bodyPivot.position.y = state.suspHeave + (state.grounded ? Math.abs(strideCos) * 0.042 : 0);
      bodyPivot.rotation.z = clamp(state.suspRoll, -0.35, 0.35);
      bodyPivot.rotation.x = clamp(
        state.suspPitch + (isDashing ? -0.44 : -speedNorm * 0.14),
        -0.55,
        0.45
      );

      pelvis.position.y = 0.98 + breathe;
      torso.rotation.set(0, 0, 0);
      headGroup.rotation.set(0.04, 0, 0);

      if (isAir) {
        leftLeg.hip.rotation.set(-0.48, 0, 0.08);
        leftLeg.knee.rotation.set(0.75, 0, 0);
        rightLeg.hip.rotation.set(0.28, 0, -0.08);
        rightLeg.knee.rotation.set(0.55, 0, 0);
      } else if (isDashing) {
        leftLeg.hip.rotation.set(-0.72, 0, 0.06);
        leftLeg.knee.rotation.set(0.85, 0, 0);
        rightLeg.hip.rotation.set(0.66, 0, -0.06);
        rightLeg.knee.rotation.set(0.45, 0, 0);
      } else {
        leftLeg.hip.rotation.set(stride * 0.72, 0, 0.04);
        leftLeg.knee.rotation.set(Math.max(0, -strideCos) * 0.78, 0, 0);
        rightLeg.hip.rotation.set(-stride * 0.72, 0, -0.04);
        rightLeg.knee.rotation.set(Math.max(0, strideCos) * 0.78, 0, 0);
      }

      if (isFinisher) {
        const p = clamp(1 - state.finisherTimer / Math.max(0.01, state.finisherDuration), 0, 1);
        const plunge = p > 0.52 ? clamp((p - 0.52) / 0.24, 0, 1) : 0;
        torso.rotation.x = -0.25 + plunge * 0.85;
        rightArm.shoulder.rotation.set(-2.65 + plunge * 2.4, 0.15, -0.18);
        rightArm.elbow.rotation.set(-0.32, 0, 0);
        leftArm.shoulder.rotation.set(-2.45 + plunge * 2.2, -0.18, 0.22);
        leftArm.elbow.rotation.set(-0.35, 0, 0);
        swordGroup.rotation.set(-Math.PI * 0.52, 0, 0);
        bladeMesh.scale.set(1.45, 1.55, 1.45);
        bladeAuraMesh.scale.set(1.85, 1.60, 1.85);
      } else {
        bladeMesh.scale.set(1, 1, 1);
        bladeAuraMesh.scale.set(1, 1, 1);

        if (isAttacking) {
          const step = state.comboStep;
          const t = clamp(1 - state.attackTimer / Math.max(0.01, state.attackDuration), 0, 1);
          const swing = Math.sin(t * Math.PI);
          if (step === 0) {
            torso.rotation.y = -0.58 + t * 1.28;
            rightArm.shoulder.rotation.set(-1.15 - swing * 0.35, -0.75 + t * 1.9, -0.55);
            rightArm.elbow.rotation.set(-0.32, 0, 0);
            leftArm.shoulder.rotation.set(0.35, 0.2, 0.38);
            leftArm.elbow.rotation.set(-0.65, 0, 0);
            swordGroup.rotation.set(-Math.PI * 0.45, 0.1, -0.65 + t * 1.1);
          } else if (step === 1) {
            torso.rotation.y = 0.65 - t * 1.38;
            rightArm.shoulder.rotation.set(-1.05 - swing * 0.42, 0.95 - t * 2.1, -0.35);
            rightArm.elbow.rotation.set(-0.28, 0, 0);
            leftArm.shoulder.rotation.set(-0.35, -0.25, 0.32);
            leftArm.elbow.rotation.set(-0.55, 0, 0);
            swordGroup.rotation.set(-Math.PI * 0.48, -0.15, 0.55 - t * 1.15);
          } else {
            torso.rotation.y = -0.3 + t * 1.65;
            torso.rotation.x = -0.22 + t * 0.48;
            rightArm.shoulder.rotation.set(-2.35 + t * 2.55, -0.25 + t * 0.65, -0.22);
            rightArm.elbow.rotation.set(-0.22, 0, 0);
            leftArm.shoulder.rotation.set(-1.35 + t * 1.4, 0.2, 0.3);
            leftArm.elbow.rotation.set(-0.45, 0, 0);
            swordGroup.rotation.set(-Math.PI * 0.52, 0, 0);
          }
        } else if (isParrying) {
          torso.rotation.y = -0.38;
          rightArm.shoulder.rotation.set(-1.35, 0.68, -0.38);
          rightArm.elbow.rotation.set(-0.78, 0, 0);
          leftArm.shoulder.rotation.set(-1.12, -0.52, 0.28);
          leftArm.elbow.rotation.set(-0.72, 0, 0);
          swordGroup.rotation.set(-0.85, 0.42, 0.72);
        } else if (isFlameCast) {
          torso.rotation.y = 0.42;
          leftArm.shoulder.rotation.set(-1.55, -0.12, 0.12);
          leftArm.elbow.rotation.set(-0.14, 0, 0);
          rightArm.shoulder.rotation.set(0.35, -0.25, -0.32);
          rightArm.elbow.rotation.set(-0.52, 0, 0);
          swordGroup.rotation.set(-Math.PI * 0.42, 0, -0.25);
        } else {
          torso.rotation.y = -0.10 + stride * 0.15;
          leftArm.shoulder.rotation.set(-stride * 0.60 - 0.1, 0, 0.14);
          leftArm.elbow.rotation.set(-0.42 - Math.max(0, stride) * 0.25, 0, 0);
          rightArm.shoulder.rotation.set(0.24 + stride * 0.22, -0.18, -0.28);
          rightArm.elbow.rotation.set(-0.34, 0, 0);
          swordGroup.rotation.set(-Math.PI * 0.34, 0.12, -0.32);
        }
      }

      const bladePulse = 0.92 + Math.sin(time * 9.0) * 0.08;
      bladeCoreMat.emissiveIntensity =
        activeAspect.emissiveBoost *
        bladePulse *
        (isFinisher ? 1.55 : isAttacking ? 1.28 : isParrying ? 1.35 : 1.0);
      bladeAuraMat.opacity = isFinisher ? 0.58 : isAttacking ? 0.45 : 0.28;

      parryShieldMesh.visible = isParrying;
      if (isParrying) {
        parryShieldMat.opacity = clamp(state.parryTimer * 2.8, 0.25, 0.85);
        parryShieldMesh.rotation.z = time * 6.5;
        parryShieldMesh.scale.setScalar(0.92 + Math.sin(time * 24) * 0.08);
      }

      flameHandHalo.visible = isFlameCast;
      if (isFlameCast && flameHandHalo.material) {
        flameHandHalo.material.opacity = clamp(state.flameCastTimer * 3.2, 0, 0.92);
      }

      contactAo.updateGrounded(state.groundY, state.suspPitch * 0.25, state.suspRoll * 0.25, 0);

      root.updateMatrixWorld(true);
      capeAnchor.getWorldPosition(_capeWorldPos);
      const backX = Math.sin(state.yaw);
      const backZ = Math.cos(state.yaw);
      _windVec.set(
        -state.vx * 0.92 + backX * 3.2 + Math.sin(time * 2.3) * 1.6,
        0.9 - state.vy * 0.35,
        -state.vz * 0.92 + backZ * 3.2 + Math.cos(time * 1.9) * 1.4
      );
      windScarf.update(dt, _capeWorldPos, _windVec);

      bladeBaseMarker.getWorldPosition(_baseWorld);
      bladeTipMarker.getWorldPosition(_tipWorld);
      const trailPower = isFinisher ? 1.0 : isAttacking ? 0.94 : isDashing ? 0.48 : 0.0;
      if (!trailInitialized) {
        slashTrail.reset(
          _baseWorld.x,
          _baseWorld.y,
          _baseWorld.z,
          _tipWorld.x,
          _tipWorld.y,
          _tipWorld.z
        );
        trailInitialized = true;
      } else {
        slashTrail.pushSample(
          _baseWorld.x,
          _baseWorld.y,
          _baseWorld.z,
          _tipWorld.x,
          _tipWorld.y,
          _tipWorld.z,
          trailPower,
          dt
        );
      }

      crescentPool.update(dt);

      if (isDashing) {
        ghostSpawnTimer -= dt;
        if (ghostSpawnTimer <= 0) {
          spawnGhost(state.x, state.y, state.z, state.yaw);
          ghostSpawnTimer = 0.052;
        }
      } else {
        ghostSpawnTimer = 0;
      }

      for (let i = 0; i < ghostPool.length; i += 1) {
        const g = ghostPool[i];
        if (!g.active) continue;
        g.age += dt;
        const frac = g.age / g.life;
        if (frac >= 1) {
          g.active = false;
          g.group.visible = false;
        } else {
          g.material.opacity = (1 - frac) * 0.56;
        }
      }
    }

    function setVisualFlags({ shadows = true, contactAoOn = true, volumetric = true, particles = true } = {}) {
      skirtMesh.castShadow = shadows;
      torsoMesh.castShadow = shadows;
      skullMesh.castShadow = shadows;
      leftArm.upper.castShadow = shadows;
      rightArm.upper.castShadow = shadows;
      leftLeg.thigh.castShadow = shadows;
      rightLeg.thigh.castShadow = shadows;
      bladeMesh.castShadow = shadows;
      contactAo.setVisible(contactAoOn);
      bladeBeamRig.setIntensity(volumetric ? 0.09 : 0);
      crescentPool.setVisible(particles);
      if (!particles) {
        slashTrail.mesh.visible = false;
        for (let i = 0; i < ghostPool.length; i += 1) {
          ghostPool[i].group.visible = false;
        }
      }
    }

    function getBladeTipWorld(out) {
      root.updateMatrixWorld(true);
      return bladeTipMarker.getWorldPosition(out);
    }

    function dispose() {
      if (root.parent) root.parent.remove(root);
      windScarf.dispose();
      slashTrail.dispose();
      crescentPool.dispose();
      for (let i = 0; i < ghostPool.length; i += 1) ghostPool[i].dispose();
      contactAo.dispose();
      bladeBeamRig.dispose();
      skirtGeo.dispose();
      torsoGeo.dispose();
      pauldronGeo.dispose();
      hairLockGeo.dispose();
      upperArmGeo.dispose();
      forearmGeo.dispose();
      handGeo.dispose();
      thighGeo.dispose();
      shinGeo.dispose();
      bootGeo.dispose();
      bladeGeo.dispose();
      parryShieldGeo.dispose();
      tunicMat.dispose();
      pantsMat.dispose();
      trimClothMat.dispose();
      leatherMat.dispose();
      pauldronMat.dispose();
      silverEmblemMat.dispose();
      skinMat.dispose();
      hairMat.dispose();
      backPlateMat.dispose();
      bladeCoreMat.dispose();
      bladeAuraMat.dispose();
      parryShieldMat.dispose();
    }

    return {
      group: root,
      contactAo,
      headlightRig: bladeBeamRig,
      pbrSets: shared.pbrSets,
      setAspect,
      spawnSlashArc,
      resetPose,
      updatePose,
      setVisualFlags,
      getBladeTipWorld,
      dispose,
    };
  }

  // ==================== Menacing Hunched Clawed Shadow Wraith / Void Stalker ====================
  function createWraithRig(variant = 'wraith') {
    const isStalker = variant === 'stalker';
    const root = new THREE.Group();
    root.name = isStalker ? 'void-stalker' : 'shadow-wraith';

    const shadowCloakMat = new THREE.MeshStandardMaterial({
      color: isStalker ? 0x0e0c18 : 0x0b1017,
      normalMap: shared.clothPbr.normalMap,
      roughnessMap: shared.clothPbr.roughnessMap,
      roughness: 0.92,
      metalness: 0.08,
      emissive: new THREE.Color(isStalker ? 0x1a0929 : 0x061019),
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide,
    });

    const maskMat = new THREE.MeshStandardMaterial({
      color: 0xd8dfe8,
      map: shared.maskMap,
      roughness: 0.48,
      metalness: 0.1,
      emissive: new THREE.Color(isStalker ? 0xc084fc : 0x38e8ff),
      emissiveIntensity: 0.55,
    });

    const eyeSlitMat = new THREE.MeshStandardMaterial({
      color: 0xe6ffff,
      emissive: new THREE.Color(isStalker ? 0xe879f9 : 0x38f2ff),
      emissiveIntensity: 2.8,
      roughness: 0.1,
    });

    const clawBladeMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: new THREE.Color(isStalker ? 0xa855f7 : 0x22d3ee),
      emissiveIntensity: 1.55,
      roughness: 0.28,
      metalness: 0.72,
    });

    const smokeCardMat = new THREE.MeshBasicMaterial({
      map: shared.darkSmokeMap,
      color: isStalker ? 0x120b1f : 0x09131d,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const cloakGeo = buildWraithCloakGeometry(isStalker ? 1.15 : 1.0);
    const cloakMesh = new THREE.Mesh(cloakGeo, shadowCloakMat);
    cloakMesh.castShadow = true;
    cloakMesh.receiveShadow = true;
    bodyGroup.add(cloakMesh);

    // Jagged dark mantle spikes across broad hunched shoulders
    const mantleSpikeGeo = new THREE.ConeGeometry(0.10, 0.52, 5);
    const shoulderSpikes = [
      [-0.48, 1.66, -0.10, 0.28, 0, 0.78],
      [0.48, 1.66, -0.10, 0.28, 0, -0.78],
      [-0.30, 1.82, -0.02, -0.18, 0, 0.44],
      [0.30, 1.82, -0.02, -0.18, 0, -0.44],
      [0.0, 1.88, 0.08, -0.52, 0, 0],
    ];
    for (let i = 0; i < shoulderSpikes.length; i += 1) {
      const [sx, sy, sz, rx, ry, rz] = shoulderSpikes[i];
      const sp = new THREE.Mesh(mantleSpikeGeo, shadowCloakMat);
      sp.position.set(sx, sy * (isStalker ? 1.12 : 1.0), sz);
      sp.rotation.set(rx, ry, rz);
      bodyGroup.add(sp);
    }

    // Hunched hooded head + sinister cracked bone mask + fierce narrow eyes + sweeping horns
    const headGroup = new THREE.Group();
    headGroup.position.set(0, isStalker ? 1.94 : 1.72, -0.34);
    bodyGroup.add(headGroup);

    const cowlGeo = new THREE.ConeGeometry(0.26, 0.52, 7);
    const cowlMesh = new THREE.Mesh(cowlGeo, shadowCloakMat);
    cowlMesh.position.set(0, 0.06, 0.08);
    cowlMesh.rotation.x = -0.68;
    headGroup.add(cowlMesh);

    const maskGeo = new THREE.SphereGeometry(0.165, 10, 10, -Math.PI * 0.42, Math.PI * 0.84, 0.24, Math.PI * 0.68);
    const maskMesh = new THREE.Mesh(maskGeo, maskMat);
    maskMesh.scale.set(0.88, 1.15, 0.82);
    maskMesh.position.set(0, -0.02, -0.02);
    maskMesh.rotation.y = Math.PI;
    headGroup.add(maskMesh);

    const slitGeo = new THREE.BoxGeometry(0.056, 0.018, 0.02);
    const eyeL = new THREE.Mesh(slitGeo, eyeSlitMat);
    eyeL.position.set(-0.056, 0.0, -0.142);
    eyeL.rotation.z = -0.22;
    const eyeR = new THREE.Mesh(slitGeo, eyeSlitMat);
    eyeR.position.set(0.056, 0.0, -0.142);
    eyeR.rotation.z = 0.22;
    headGroup.add(eyeL, eyeR);

    const wraithHornGeo = buildCurvedHornGeometry(isStalker ? 0.68 : 0.46, 0.052, 0.26, 0.22);
    const hornL = new THREE.Mesh(wraithHornGeo, shadowCloakMat);
    hornL.position.set(-0.12, 0.14, 0.04);
    hornL.scale.x = -1;
    const hornR = new THREE.Mesh(wraithHornGeo, shadowCloakMat);
    hornR.position.set(0.12, 0.14, 0.04);
    headGroup.add(hornL, hornR);

    // Wide spindly outstretched clawed arms + curved talon fingers + spectral void blades
    const upperWraithArmGeo = buildLatheLimb(0.042, 0.058, 0.082, 0.64, 7);
    const lowerWraithArmGeo = buildLatheLimb(0.030, 0.044, 0.052, 0.68, 7);
    const talonGeo = new THREE.ConeGeometry(0.020, 0.34, 5);
    const spectralBladeGeo = buildSculptedBladeGeometry(isStalker ? 1.18 : 0.94, 0.068);

    function buildWraithArm(side) {
      const sh = new THREE.Group();
      sh.position.set(side * 0.48, isStalker ? 1.78 : 1.58, -0.16);
      bodyGroup.add(sh);

      const u = new THREE.Mesh(upperWraithArmGeo, shadowCloakMat);
      sh.add(u);

      const elb = new THREE.Group();
      elb.position.set(0, -0.62, 0);
      sh.add(elb);

      const l = new THREE.Mesh(lowerWraithArmGeo, shadowCloakMat);
      elb.add(l);

      for (let c = -1; c <= 1; c += 1) {
        const claw = new THREE.Mesh(talonGeo, clawBladeMat);
        claw.position.set(c * 0.055, -0.78, -0.06);
        claw.rotation.set(-0.35, 0, c * 0.28);
        elb.add(claw);
      }

      if (side > 0 || isStalker) {
        const b = new THREE.Mesh(spectralBladeGeo, clawBladeMat);
        b.position.set(0, -0.66, -0.06);
        b.rotation.set(-Math.PI * 0.56, 0, side * 0.14);
        elb.add(b);
      }

      return { sh, elb };
    }

    const armL = buildWraithArm(-1);
    const armR = buildWraithArm(1);

    // Ragged trailing cloak ribbons & billowing dark shadow smoke wisps
    const tatterGeo = new THREE.PlaneGeometry(0.26, 0.92);
    const tatters = [];
    for (let i = 0; i < 6; i += 1) {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      const t = new THREE.Mesh(tatterGeo, shadowCloakMat);
      t.position.set(Math.cos(ang) * 0.48, 0.48, Math.sin(ang) * 0.42 + 0.12);
      t.rotation.set(0.28, -ang, 0);
      bodyGroup.add(t);
      tatters.push(t);
    }

    const smokePlaneGeo = new THREE.PlaneGeometry(1.75, 1.75);
    const smokeCards = [];
    for (let i = 0; i < 4; i += 1) {
      const sc = new THREE.Mesh(smokePlaneGeo, smokeCardMat);
      sc.position.set((i % 2 === 0 ? -1 : 1) * 0.28, 0.72 + i * 0.28, 0.16);
      sc.rotation.y = (i / 4) * Math.PI;
      sc.renderOrder = 6;
      bodyGroup.add(sc);
      smokeCards.push(sc);
    }

    const telegraphHalo = createSafeHalo(0xffe082, 1.35, 0.0);
    telegraphHalo.position.set(0, 1.85, -0.35);
    bodyGroup.add(telegraphHalo);

    const contactAo = createGroundedContactAo({
      wheels: 2,
      width: 1.48,
      length: 1.48,
      wheelBase: 0.24,
      tireWidth: 0.38,
      tireLength: 0.38,
      opacity: 0.76,
      tireOpacity: 0.48,
      groundOffset: 0.03,
    });
    root.add(contactAo.group);

    if (scene) scene.add(root);

    function updatePose(w, dt, time) {
      if (!w.alive && w.deathTimer <= 0) {
        root.visible = false;
        return;
      }
      root.visible = true;
      root.position.set(w.x, w.y, w.z);
      root.rotation.set(0, w.yaw, 0);

      const hover = Math.sin(time * 3.6 + w.id * 1.7) * 0.14;
      bodyGroup.position.y = 0.26 + hover;
      bodyGroup.rotation.x = w.state === 'lunge' ? -0.28 : w.hurtTimer > 0 ? 0.22 : 0.08;

      if (!w.alive) {
        const frac = clamp(w.deathTimer / 0.55, 0, 1);
        root.scale.setScalar(0.2 + frac * 0.8);
        bodyGroup.position.y += (1 - frac) * 0.95;
        shadowCloakMat.emissiveIntensity = 1.5 * frac;
      } else {
        root.scale.setScalar(1);
        const telegraph = w.state === 'telegraph';
        if (telegraph) {
          const pulse = 0.65 + Math.sin(time * 28) * 0.35;
          armR.sh.rotation.set(-2.15, -0.35, -0.78);
          armR.elb.rotation.set(-0.65, 0, 0);
          armL.sh.rotation.set(-1.45, 0.35, 0.72);
          armL.elb.rotation.set(-0.55, 0, 0);
          clawBladeMat.emissive.setHex(0xffe082);
          clawBladeMat.emissiveIntensity = 2.8 * pulse;
          if (telegraphHalo.material) telegraphHalo.material.opacity = 0.72 * pulse;
        } else if (w.state === 'lunge') {
          armR.sh.rotation.set(-0.35, 0.75, -0.32);
          armR.elb.rotation.set(-0.22, 0, 0);
          armL.sh.rotation.set(-0.55, -0.45, 0.48);
          armL.elb.rotation.set(-0.32, 0, 0);
          clawBladeMat.emissive.setHex(0xfff3b0);
          clawBladeMat.emissiveIntensity = 3.0;
          if (telegraphHalo.material) telegraphHalo.material.opacity = 0.3;
        } else {
          const sway = Math.sin(time * 3.8 + w.id) * 0.16;
          armR.sh.rotation.set(-0.72 + sway, -0.25, -0.68);
          armR.elb.rotation.set(-0.78, 0, 0);
          armL.sh.rotation.set(-0.68 - sway, 0.25, 0.68);
          armL.elb.rotation.set(-0.72, 0, 0);
          clawBladeMat.emissive.setHex(isStalker ? 0xa855f7 : 0x22d3ee);
          clawBladeMat.emissiveIntensity = w.hurtTimer > 0 ? 3.2 : 1.5;
          if (telegraphHalo.material) telegraphHalo.material.opacity = 0;
        }

        shadowCloakMat.emissive.setHex(w.hurtTimer > 0 ? 0x0e4d5e : isStalker ? 0x1a0929 : 0x061019);
        shadowCloakMat.emissiveIntensity = w.hurtTimer > 0 ? 0.55 : 0.28;
      }

      for (let i = 0; i < tatters.length; i += 1) {
        tatters[i].rotation.x = 0.32 + Math.sin(time * 5.2 + i * 1.3 + w.id) * 0.28;
      }
      for (let i = 0; i < smokeCards.length; i += 1) {
        smokeCards[i].rotation.z = time * (i % 2 === 0 ? 0.85 : -0.75) + i;
      }
      contactAo.updateGrounded(w.groundY, 0, 0, 0);
    }

    function setVisualFlags({ shadows = true, contactAoOn = true } = {}) {
      cloakMesh.castShadow = shadows;
      contactAo.setVisible(contactAoOn);
    }

    function dispose() {
      if (root.parent) root.parent.remove(root);
      contactAo.dispose();
      cloakGeo.dispose();
      mantleSpikeGeo.dispose();
      cowlGeo.dispose();
      maskGeo.dispose();
      slitGeo.dispose();
      wraithHornGeo.dispose();
      upperWraithArmGeo.dispose();
      lowerWraithArmGeo.dispose();
      talonGeo.dispose();
      spectralBladeGeo.dispose();
      tatterGeo.dispose();
      smokePlaneGeo.dispose();
      shadowCloakMat.dispose();
      maskMat.dispose();
      eyeSlitMat.dispose();
      clawBladeMat.dispose();
      smokeCardMat.dispose();
    }

    return { group: root, contactAo, updatePose, setVisualFlags, dispose };
  }

  // ==================== Colossal 6.8m Dark-Obsidian Abyss Guardian Shadow Titan ====================
  function createAbyssGuardianRig() {
    const root = new THREE.Group();
    root.name = 'abyss-guardian-boss';

    const obsidianArmorMat = createPhysicalAutoMaterial({
      kind: 'clearcoat',
      color: 0x0b121b,
      map: shared.obsidianArmorMap,
      normalMap: shared.obsidianPbr.normalMap,
      roughnessMap: shared.obsidianPbr.roughnessMap,
      normalScale: new THREE.Vector2(1.5, 1.5),
      metalness: 0.46,
      roughness: 0.52,
      clearcoat: 0.58,
      clearcoatRoughness: 0.28,
      emissive: 0x030c14,
      emissiveIntensity: 0.2,
    });

    const darkObsidianMat = new THREE.MeshStandardMaterial({
      color: 0x080e16,
      normalMap: shared.obsidianPbr.normalMap,
      roughnessMap: shared.obsidianPbr.roughnessMap,
      normalScale: new THREE.Vector2(1.9, 1.9),
      roughness: 0.84,
      metalness: 0.22,
    });

    const fissureRuneMat = new THREE.MeshStandardMaterial({
      color: 0x9ef8ff,
      emissive: new THREE.Color(0x22d8f0),
      emissiveIntensity: 2.25,
      roughness: 0.16,
      metalness: 0.2,
    });

    const eyeFierceMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: new THREE.Color(0x4ef5ff),
      emissiveIntensity: 3.4,
      roughness: 0.1,
    });

    const crownWeakMat = new THREE.MeshStandardMaterial({
      color: 0x1a2a38,
      emissive: new THREE.Color(0x16a8c8),
      emissiveIntensity: 0.85,
      roughness: 0.24,
      metalness: 0.55,
    });

    const bossSmokeMat = new THREE.MeshBasicMaterial({
      map: shared.darkSmokeMap,
      color: 0x07121c,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    // Towering 6.8m proportions: pelvis at y = 2.85, shoulders at y = 5.45, horned crown tip at y = 7.1
    const pelvis = new THREE.Group();
    pelvis.position.set(0, 2.85, 0);
    bodyPivot.add(pelvis);

    const pelvisMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.64, 0.92, 8), darkObsidianMat);
    pelvisMesh.castShadow = true;
    pelvisMesh.receiveShadow = true;
    pelvis.add(pelvisMesh);

    // Tattered obsidian waist-tassets & dark armor plates
    const tassetGeo = new THREE.BoxGeometry(0.42, 1.38, 0.16);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + 0.52;
      const tas = new THREE.Mesh(tassetGeo, obsidianArmorMat);
      tas.position.set(Math.cos(a) * 0.84, -0.58, Math.sin(a) * 0.68);
      tas.rotation.set(Math.sin(a) * 0.18, -a + Math.PI * 0.5, -Math.cos(a) * 0.14);
      pelvis.add(tas);
    }

    const legUpperGeo = buildLatheLimb(0.28, 0.36, 0.42, 1.48, 8);
    const legLowerGeo = buildLatheLimb(0.24, 0.32, 0.34, 1.42, 8);
    const kneeSpikeGeo = new THREE.ConeGeometry(0.14, 0.52, 5);
    function buildBossLeg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.68, -0.18, 0);
      pelvis.add(hip);
      const upper = new THREE.Mesh(legUpperGeo, darkObsidianMat);
      hip.add(upper);
      const knee = new THREE.Group();
      knee.position.set(0, -1.42, 0);
      hip.add(knee);
      const lower = new THREE.Mesh(legLowerGeo, obsidianArmorMat);
      knee.add(lower);
      const kSpike = new THREE.Mesh(kneeSpikeGeo, obsidianArmorMat);
      kSpike.position.set(0, -0.12, -0.34);
      kSpike.rotation.x = -0.75;
      knee.add(kSpike);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.96), darkObsidianMat);
      foot.position.set(0, -1.36, -0.18);
      knee.add(foot);
      return { hip, knee };
    }
    const legL = buildBossLeg(-1);
    const legR = buildBossLeg(1);

    const torso = new THREE.Group();
    torso.position.set(0, 0.44, 0);
    pelvis.add(torso);

    // Broad V-tapered faceted obsidian cuirass (angular warrior silhouette, NOT round snowman!)
    const chestPts = [
      new THREE.Vector2(0.52, 0.0),
      new THREE.Vector2(0.84, 0.58),
      new THREE.Vector2(1.42, 1.56),
      new THREE.Vector2(1.52, 2.08),
      new THREE.Vector2(0.68, 2.38),
    ];
    const chestGeo = new THREE.LatheGeometry(chestPts, 8);
    chestGeo.scale(1.18, 1.0, 0.68);
    chestGeo.computeVertexNormals();
    const chestMesh = new THREE.Mesh(chestGeo, obsidianArmorMat);
    chestMesh.castShadow = true;
    chestMesh.receiveShadow = true;
    torso.add(chestMesh);

    // Layered jagged rib plates across front sternum + thin menacing cyan soul-fissure crack (no giant cyan bulb!)
    const ribPlateGeo = new THREE.BoxGeometry(1.56, 0.26, 0.24);
    for (let r = 0; r < 3; r += 1) {
      const rib = new THREE.Mesh(ribPlateGeo, darkObsidianMat);
      rib.position.set(0, 0.72 + r * 0.48, -0.82 - r * 0.06);
      rib.scale.set(0.76 + r * 0.16, 1.0, 1.0);
      torso.add(rib);
    }
    const sternumCrackV = new THREE.Mesh(new THREE.BoxGeometry(0.065, 1.28, 0.08), fissureRuneMat);
    sternumCrackV.position.set(0, 1.28, -0.96);
    const sternumCrackL = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.048, 0.08), fissureRuneMat);
    sternumCrackL.position.set(-0.34, 1.52, -0.94);
    sternumCrackL.rotation.z = 0.42;
    const sternumCrackR = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.048, 0.08), fissureRuneMat);
    sternumCrackR.position.set(0.34, 1.52, -0.94);
    sternumCrackR.rotation.z = -0.42;
    torso.add(sternumCrackV, sternumCrackL, sternumCrackR);

    // High jagged collar-mantle spikes behind head
    const backSpireGeo = new THREE.ConeGeometry(0.22, 1.55, 5);
    const backSpireSpots = [
      [-1.18, 2.55, 0.34, -0.22, 0, 0.56],
      [1.18, 2.55, 0.34, -0.22, 0, -0.56],
      [-0.64, 2.75, 0.44, -0.32, 0, 0.24],
      [0.64, 2.75, 0.44, -0.32, 0, -0.24],
    ];
    for (let i = 0; i < backSpireSpots.length; i += 1) {
      const [bx, by, bz, rx, ry, rz] = backSpireSpots[i];
      const sp = new THREE.Mesh(backSpireGeo, darkObsidianMat);
      sp.position.set(bx, by, bz);
      sp.rotation.set(rx, ry, rz);
      torso.add(sp);
    }

    // Sleek downward-swept jagged obsidian shoulder pauldrons + dark smoke tendrils (NO boxy robot wings!)
    const angularPauldronGeo = buildAngularPauldronGeometry();
    const pauldronL = new THREE.Mesh(angularPauldronGeo, obsidianArmorMat);
    pauldronL.position.set(-1.44, 1.96, 0.0);
    pauldronL.scale.set(-0.82, 0.86, 0.92);
    pauldronL.rotation.z = -0.34;
    const pauldronR = new THREE.Mesh(angularPauldronGeo, obsidianArmorMat);
    pauldronR.position.set(1.44, 1.96, 0.0);
    pauldronR.scale.set(0.82, 0.86, 0.92);
    pauldronR.rotation.z = 0.34;
    torso.add(pauldronL, pauldronR);

    // Sweeping dark ragged shadow mantle draping behind shoulders
    const capeTendrilGeo = new THREE.PlaneGeometry(0.72, 3.6);
    for (let i = -2; i <= 2; i += 1) {
      const dr = new THREE.Mesh(capeTendrilGeo, darkObsidianMat);
      dr.position.set(i * 0.56, 0.45, 0.82 + Math.abs(i) * 0.06);
      dr.rotation.set(0.18, i * -0.14, i * 0.08);
      torso.add(dr);
    }

    // Menacing recessed horned obsidian war-helm (narrow fierce slit eyes, NO bright snowman face!)
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 2.34, -0.26);
    torso.add(headGroup);

    const helmGeo = new THREE.CylinderGeometry(0.32, 0.46, 0.84, 6);
    const helmMesh = new THREE.Mesh(helmGeo, darkObsidianMat);
    helmMesh.scale.set(0.95, 1.0, 1.08);
    helmMesh.position.set(0, 0.36, 0);
    helmMesh.castShadow = true;
    headGroup.add(helmMesh);

    const visorBrow = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.22, 0.48), obsidianArmorMat);
    visorBrow.position.set(0, 0.56, -0.22);
    visorBrow.rotation.x = 0.24;
    headGroup.add(visorBrow);

    const eyeSlitGeo = new THREE.BoxGeometry(0.16, 0.042, 0.06);
    const eyeL = new THREE.Mesh(eyeSlitGeo, eyeFierceMat);
    eyeL.position.set(-0.15, 0.40, -0.44);
    eyeL.rotation.z = -0.22;
    const eyeR = new THREE.Mesh(eyeSlitGeo, eyeFierceMat);
    eyeR.position.set(0.15, 0.40, -0.44);
    eyeR.rotation.z = 0.22;
    headGroup.add(eyeL, eyeR);

    const bossHornGeo = buildCurvedHornGeometry(1.52, 0.145, 0.68, 0.26);
    const bossHornL = new THREE.Mesh(bossHornGeo, darkObsidianMat);
    bossHornL.position.set(-0.34, 0.56, 0.02);
    bossHornL.scale.x = -1;
    const bossHornR = new THREE.Mesh(bossHornGeo, darkObsidianMat);
    bossHornR.position.set(0.34, 0.56, 0.02);
    headGroup.add(bossHornL, bossHornR);

    const crownWeakpoint = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), crownWeakMat);
    crownWeakpoint.scale.set(0.85, 1.65, 0.65);
    crownWeakpoint.position.set(0, 0.94, -0.06);
    headGroup.add(crownWeakpoint);

    const crownHalo = createSafeHalo(0xfbbf24, 1.9, 0.0);
    crownHalo.position.set(0, 0.94, -0.06);
    headGroup.add(crownHalo);

    // Towering long muscular obsidian arms + jagged gauntlets + colossal 5.2m dark runed greatsword
    const bossUpperArmGeo = buildLatheLimb(0.26, 0.34, 0.42, 1.68, 8);
    const bossForearmGeo = buildLatheLimb(0.24, 0.32, 0.30, 1.65, 8);
    const gauntletFinGeo = new THREE.BoxGeometry(0.12, 1.15, 0.32);
    const clawFingerGeo = new THREE.ConeGeometry(0.065, 0.56, 5);

    function buildBossArm(side) {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 1.62, 1.84, -0.06);
      torso.add(shoulder);

      const upper = new THREE.Mesh(bossUpperArmGeo, darkObsidianMat);
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.set(0, -1.60, 0);
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(bossForearmGeo, obsidianArmorMat);
      forearm.castShadow = true;
      elbow.add(forearm);

      const fin = new THREE.Mesh(gauntletFinGeo, obsidianArmorMat);
      fin.position.set(side * 0.24, -0.78, 0.14);
      fin.rotation.z = side * -0.18;
      elbow.add(fin);

      for (let c = -1; c <= 1; c += 1) {
        const finger = new THREE.Mesh(clawFingerGeo, darkObsidianMat);
        finger.position.set(c * 0.14, -1.78, -0.08);
        finger.rotation.set(-0.28, 0, c * 0.18);
        elbow.add(finger);
      }

      return { shoulder, elbow, upper, forearm };
    }

    const armL = buildBossArm(-1);
    const armR = buildBossArm(1);

    const weaponGroup = new THREE.Group();
    weaponGroup.position.set(0, -1.68, -0.18);
    weaponGroup.rotation.set(-Math.PI * 0.48, 0, 0);
    armR.elbow.add(weaponGroup);

    const haftMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.10, 2.4, 8), darkObsidianMat);
    haftMesh.position.set(0, 0.22, 0);
    weaponGroup.add(haftMesh);

    const bossCrossGuard = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 0.24), obsidianArmorMat);
    bossCrossGuard.position.set(0, 1.38, 0);
    weaponGroup.add(bossCrossGuard);

    const greatBladeGeo = buildSculptedBladeGeometry(4.45, 0.42);
    const greatBladeMesh = new THREE.Mesh(greatBladeGeo, darkObsidianMat);
    greatBladeMesh.position.set(0, 1.42, 0);
    greatBladeMesh.castShadow = true;
    weaponGroup.add(greatBladeMesh);

    const greatRuneEdge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 3.85, 0.085), fissureRuneMat);
    greatRuneEdge.position.set(0, 3.45, 0);
    weaponGroup.add(greatRuneEdge);

    const weaponTipMarker = new THREE.Object3D();
    weaponTipMarker.position.set(0, 5.75, 0);
    weaponGroup.add(weaponTipMarker);

    // Billowing dark shadow smoke aura shrouding the Abyss Guardian (matching sheet_3 rows 3-4)
    const bossSmokeGeo = new THREE.PlaneGeometry(4.4, 4.4);
    const bossSmokeCards = [];
    for (let i = 0; i < 6; i += 1) {
      const ang = (i / 6) * Math.PI * 2;
      const card = new THREE.Mesh(bossSmokeGeo, bossSmokeMat);
      card.position.set(Math.cos(ang) * 1.45, 1.9 + (i % 3) * 1.35, Math.sin(ang) * 1.15 + 0.35);
      card.rotation.y = ang;
      card.renderOrder = 5;
      bodyPivot.add(card);
      bossSmokeCards.push(card);
    }

    const bossContactAo = createGroundedContactAo({
      wheels: 2,
      width: 6.2,
      length: 6.2,
      wheelBase: 1.8,
      tireWidth: 1.45,
      tireLength: 1.65,
      opacity: 0.88,
      tireOpacity: 0.68,
      groundOffset: 0.04,
    });
    root.add(bossContactAo.group);

    if (scene) scene.add(root);

    function updatePose(boss, dt, time) {
      if (!boss || (!boss.active && boss.hp <= 0 && boss.deathTimer <= 0)) {
        root.visible = false;
        return;
      }
      root.visible = true;
      root.position.set(boss.x, boss.y, boss.z);
      root.rotation.set(0, boss.yaw, 0);

      const breathe = Math.sin(time * 2.0) * 0.09;
      const isStaggered = boss.state === 'staggered';
      const isSlamWindup = boss.state === 'slam_windup';
      const isSlamStrike = boss.state === 'slam_strike';
      const isSweepWindup = boss.state === 'sweep_windup';
      const isSweepStrike = boss.state === 'sweep_strike';
      const isOrbs = boss.state === 'orb_cast';

      if (boss.hp <= 0) {
        const frac = clamp(boss.deathTimer / 1.4, 0, 1);
        pelvis.position.y = 1.25 + frac * 1.6;
        torso.rotation.x = 0.78 * (1 - frac);
        armL.shoulder.rotation.set(-0.4, 0, 0.45);
        armR.shoulder.rotation.set(-0.4, 0, -0.45);
        fissureRuneMat.emissiveIntensity = 3.8 * frac;
        root.scale.setScalar(0.86 + frac * 0.14);
      } else {
        root.scale.setScalar(1);
        if (isStaggered) {
          pelvis.position.y = 1.72;
          legL.hip.rotation.set(-0.84, 0, 0.1);
          legL.knee.rotation.set(1.42, 0, 0);
          legR.hip.rotation.set(-0.44, 0, -0.1);
          legR.knee.rotation.set(0.84, 0, 0);
          torso.rotation.set(0.48, Math.sin(time * 10) * 0.05, 0);
          headGroup.rotation.set(0.36, 0, 0);
          armL.shoulder.rotation.set(0.32, 0, 0.36);
          armL.elbow.rotation.set(-0.45, 0, 0);
          armR.shoulder.rotation.set(0.44, 0, -0.32);
          armR.elbow.rotation.set(-0.35, 0, 0);
          crownWeakMat.emissive.setHex(0xfef08a);
          crownWeakMat.emissiveIntensity = 3.4 + Math.sin(time * 16) * 0.7;
          if (crownHalo.material) crownHalo.material.opacity = 0.75;
        } else {
          const walk = Math.sin(time * 3.6) * clamp(boss.moveSpeed / 5.5, 0, 1);
          pelvis.position.y = 2.82 + breathe;
          legL.hip.rotation.set(walk * 0.36 - 0.14, 0, 0.14);
          legL.knee.rotation.set(0.24 + Math.max(0, -walk) * 0.32, 0, 0);
          legR.hip.rotation.set(-walk * 0.36 - 0.14, 0, -0.14);
          legR.knee.rotation.set(0.24 + Math.max(0, walk) * 0.32, 0, 0);
          headGroup.rotation.set(0.14, 0, 0);

          crownWeakMat.emissive.setHex(boss.phase >= 3 ? 0xe11d48 : 0x16a8c8);
          crownWeakMat.emissiveIntensity = 0.75 + Math.sin(time * 5) * 0.2;
          if (crownHalo.material) crownHalo.material.opacity = 0.0;

          if (isSlamWindup) {
            const p = clamp(1 - boss.stateTimer / Math.max(0.01, boss.stateDuration), 0, 1);
            torso.rotation.set(-0.32 * p, 0, 0);
            armR.shoulder.rotation.set(-2.75 * p - 0.35, 0.14, -0.24);
            armR.elbow.rotation.set(-0.35, 0, 0);
            armL.shoulder.rotation.set(-2.25 * p - 0.25, -0.14, 0.34);
            armL.elbow.rotation.set(-0.42, 0, 0);
            fissureRuneMat.emissive.setHex(0x67f5ff);
            fissureRuneMat.emissiveIntensity = 2.8 + p * 1.1;
          } else if (isSlamStrike) {
            torso.rotation.set(0.42, 0, 0);
            armR.shoulder.rotation.set(-0.22, 0.12, -0.16);
            armR.elbow.rotation.set(-0.18, 0, 0);
            armL.shoulder.rotation.set(-0.35, -0.12, 0.36);
            armL.elbow.rotation.set(-0.26, 0, 0);
            fissureRuneMat.emissiveIntensity = 3.6;
          } else if (isSweepWindup) {
            const p = clamp(1 - boss.stateTimer / Math.max(0.01, boss.stateDuration), 0, 1);
            torso.rotation.set(-0.1, -0.88 * p, 0);
            armR.shoulder.rotation.set(-1.32, -0.95 * p, -0.68);
            armR.elbow.rotation.set(-0.26, 0, 0);
            armL.shoulder.rotation.set(-0.62, 0.35, 0.55);
            armL.elbow.rotation.set(-0.52, 0, 0);
            fissureRuneMat.emissive.setHex(0xffc966);
            fissureRuneMat.emissiveIntensity = 3.0;
          } else if (isSweepStrike) {
            const p = clamp(1 - boss.stateTimer / Math.max(0.01, boss.stateDuration), 0, 1);
            torso.rotation.set(0.12, -0.88 + p * 1.95, 0);
            armR.shoulder.rotation.set(-1.28, -0.95 + p * 2.15, -0.45);
            armR.elbow.rotation.set(-0.2, 0, 0);
            armL.shoulder.rotation.set(-0.45, -0.25, 0.48);
            armL.elbow.rotation.set(-0.45, 0, 0);
            fissureRuneMat.emissiveIntensity = 3.4;
          } else if (isOrbs) {
            torso.rotation.set(-0.14, Math.sin(time * 8) * 0.14, 0);
            armL.shoulder.rotation.set(-1.95, -0.35, 0.65);
            armL.elbow.rotation.set(-0.32, 0, 0);
            armR.shoulder.rotation.set(-1.45, 0.35, -0.62);
            armR.elbow.rotation.set(-0.35, 0, 0);
            fissureRuneMat.emissive.setHex(0x38e8ff);
            fissureRuneMat.emissiveIntensity = 3.2;
          } else {
            torso.rotation.set(0.22, Math.sin(time * 1.5) * 0.08, 0);
            armL.shoulder.rotation.set(-0.42 + Math.sin(time * 2.0) * 0.12, 0.18, 0.34);
            armL.elbow.rotation.set(-0.62, 0, 0);
            armR.shoulder.rotation.set(-0.52 - Math.sin(time * 2.0) * 0.1, -0.18, -0.36);
            armR.elbow.rotation.set(-0.54, 0, 0);
            fissureRuneMat.emissive.setHex(boss.phase >= 3 ? 0xff4d6d : 0x22d8f0);
            fissureRuneMat.emissiveIntensity = boss.hurtTimer > 0 ? 3.8 : 2.1 + Math.sin(time * 4.0) * 0.3;
          }
        }
      }

      for (let i = 0; i < bossSmokeCards.length; i += 1) {
        const card = bossSmokeCards[i];
        card.rotation.z = time * (i % 2 === 0 ? 0.52 : -0.46) + i;
      }
      bossContactAo.updateGrounded(0, 0, 0, 0);
    }

    function setVisualFlags({ shadows = true, contactAoOn = true } = {}) {
      pelvisMesh.castShadow = shadows;
      chestMesh.castShadow = shadows;
      helmMesh.castShadow = shadows;
      armL.upper.castShadow = shadows;
      armL.forearm.castShadow = shadows;
      armR.upper.castShadow = shadows;
      armR.forearm.castShadow = shadows;
      greatBladeMesh.castShadow = shadows;
      bossContactAo.setVisible(contactAoOn);
    }

    function getWeaponTipWorld(out) {
      root.updateMatrixWorld(true);
      return weaponTipMarker.getWorldPosition(out);
    }

    function dispose() {
      if (root.parent) root.parent.remove(root);
      bossContactAo.dispose();
      tassetGeo.dispose();
      legUpperGeo.dispose();
      legLowerGeo.dispose();
      kneeSpikeGeo.dispose();
      chestGeo.dispose();
      ribPlateGeo.dispose();
      backSpireGeo.dispose();
      angularPauldronGeo.dispose();
      capeTendrilGeo.dispose();
      helmGeo.dispose();
      eyeSlitGeo.dispose();
      bossHornGeo.dispose();
      bossUpperArmGeo.dispose();
      bossForearmGeo.dispose();
      gauntletFinGeo.dispose();
      clawFingerGeo.dispose();
      greatBladeGeo.dispose();
      bossSmokeGeo.dispose();
      obsidianArmorMat.dispose();
      darkObsidianMat.dispose();
      fissureRuneMat.dispose();
      eyeFierceMat.dispose();
      crownWeakMat.dispose();
      bossSmokeMat.dispose();
    }

    return {
      group: root,
      contactAo: bossContactAo,
      pbrSets: shared.pbrSets,
      updatePose,
      setVisualFlags,
      getWeaponTipWorld,
      dispose,
    };
  }

  return {
    pbrSets: shared.pbrSets,
    createKiroRig,
    createWraithRig,
    createAbyssGuardianRig,
    dispose() {
      shared.dispose();
    },
  };
}
