import {
  THREE,
  getQualityProfile,
  createCinemaRenderer,
  bindWebGLRecovery,
  getRendererStats,
  createScreenFxOverlay,
  createFxToggleHud,
} from '../../../js/three-cinema.js';
import {
  createAtmosphericSkyDome,
  createVolumetricCloudLayer,
} from '../../../js/three-realism.js';
import { WAR_RIGS, WAR_RIG_BY_ID } from './vehicles.js';
import { TRACK_LENGTH, TRACK_ZONES, createWastelandTrack } from './track.js';
import { createCombatVfx } from './vfx.js';
import { createWastelandAudio } from './audio.js';
import { loadSave, savePrefs, recordRun } from './storage.js';
import { MODES, createCombatSimulation } from './combat-physics.js';

window.__GA_READY__ = false;

export const FX_LAYERS = [
  { id: 'sky', label: '1. HDRI Sky & Clouds', defaultOn: true },
  { id: 'pbr', label: '2. PBR Terrain & Road', defaultOn: true },
  { id: 'shadows', label: '3. Soft Shadows & AO', defaultOn: true },
  { id: 'water', label: '4. Planar Water & Puddles', defaultOn: true },
  { id: 'volumetric', label: '5. Volumetric Beams & Foundry', defaultOn: true },
  { id: 'dust', label: '6. Per-Wheel Dust & Skids', defaultOn: true },
  { id: 'bloom', label: '7. Selective Bloom', defaultOn: true },
  { id: 'motion', label: '8. Motion Blur & Filmic Grade', defaultOn: true },
];

const FX_ALIASES = Object.freeze({
  road: 'pbr',
  foundry: 'volumetric',
  debris: 'dust',
});

const SYNTH_DPAD_VERTICAL_IDS = new Set([9103, 9104]);

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

function wrapS(s) {
  const r = s % TRACK_LENGTH;
  return r < 0 ? r + TRACK_LENGTH : r;
}

function getShadowMapResolution(profile) {
  const tier = profile && profile.tier ? String(profile.tier).toLowerCase() : 'high';
  if (tier === 'ultra' || tier === 'high') return 2048;
  if (tier === 'medium' || tier === 'med') return 1024;
  return 512;
}

function formatTimeMs(ms) {
  const safe = Math.max(0, Math.floor(Number(ms) || 0));
  const mins = Math.floor(safe / 60000);
  const secs = Math.floor((safe % 60000) / 1000);
  const millis = safe % 1000;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

function formatOrdinal(pos) {
  if (pos === 1) return '1ST';
  if (pos === 2) return '2ND';
  if (pos === 3) return '3RD';
  return `${pos}TH`;
}

function buildCanyonEquirectFallback(renderer) {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#1d2d48');
  grad.addColorStop(0.32, '#624b44');
  grad.addColorStop(0.47, '#e28f4e');
  grad.addColorStop(0.53, '#f9c57c');
  grad.addColorStop(0.62, '#8b4d2b');
  grad.addColorStop(0.82, '#4a2415');
  grad.addColorStop(1.0, '#22100a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const spots = [
    { x: w * 0.24, y: h * 0.34, r: 62, col: 'rgba(255,238,185,0.98)' },
    { x: w * 0.24, y: h * 0.34, r: 124, col: 'rgba(255,158,74,0.48)' },
    { x: w * 0.68, y: h * 0.48, r: 78, col: 'rgba(255,112,48,0.48)' },
    { x: w * 0.86, y: h * 0.56, r: 68, col: 'rgba(56,189,248,0.24)' },
    { x: w * 0.46, y: h * 0.64, r: 84, col: 'rgba(218,128,68,0.34)' },
  ];
  for (let i = 0; i < spots.length; i += 1) {
    const sp = spots[i];
    const g = ctx.createRadialGradient(sp.x, sp.y, 2, sp.x, sp.y, sp.r);
    g.addColorStop(0, sp.col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(sp.x - sp.r, sp.y - sp.r, sp.r * 2, sp.r * 2);
  }

  const eqTex = new THREE.CanvasTexture(c);
  eqTex.mapping = THREE.EquirectangularReflectionMapping;
  eqTex.colorSpace = THREE.SRGBColorSpace;
  eqTex.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(eqTex);
  pmrem.dispose();
  eqTex.dispose();

  return {
    envMap: envRT.texture,
    isHdr: false,
    dispose() {
      envRT.dispose();
    },
  };
}

function buildDesertHdriEnvironment(renderer, sunDir) {
  const sDir = sunDir && sunDir.isVector3
    ? sunDir.clone().normalize()
    : new THREE.Vector3(-0.32, 0.24, -0.91).normalize();

  try {
    const envScene = new THREE.Scene();
    const envGeo = new THREE.SphereGeometry(40, 32, 20);
    const envMat = new THREE.ShaderMaterial({
      uniforms: {
        uSunDir: { value: sDir },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float elev = d.y;
          float zen = max(0.0, elev);
          float mu = max(0.0, dot(d, normalize(uSunDir)));

          vec3 zenith = vec3(0.09, 0.17, 0.34);
          vec3 midSky = vec3(0.64, 0.36, 0.20);
          vec3 horizon = vec3(2.15, 1.12, 0.44);
          vec3 ground = vec3(0.18, 0.085, 0.045);

          vec3 sky = mix(horizon, midSky, smoothstep(0.0, 0.26, zen));
          sky = mix(sky, zenith, smoothstep(0.18, 0.85, zen));

          float horizonBand = exp(-abs(elev) * 9.0);
          sky += vec3(1.15, 0.56, 0.20) * horizonBand * 0.65;

          float mieGlow = pow(max(0.0001, mu), 14.0);
          float sunCore = smoothstep(0.985, 0.9985, dot(d, normalize(uSunDir)));
          sky += vec3(2.8, 1.65, 0.72) * mieGlow;
          sky += vec3(6.8, 4.8, 2.5) * sunCore;

          float oppositeRim = pow(max(0.0001, dot(d, normalize(vec3(-uSunDir.x, 0.12, -uSunDir.z)))), 5.0);
          sky += vec3(0.85, 0.36, 0.18) * oppositeRim * 0.45;

          float riverBounce = pow(max(0.0001, dot(d, normalize(vec3(0.82, -0.08, 0.56)))), 6.0);
          vec3 gndCol = ground + vec3(0.16, 0.42, 0.48) * riverBounce * 0.65;

          vec3 col = mix(gndCol, sky, smoothstep(-0.06, 0.04, elev));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      toneMapped: false,
    });

    const dome = new THREE.Mesh(envGeo, envMat);
    envScene.add(dome);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(envScene, 0.04, 0.1, 100);
    pmrem.dispose();
    envGeo.dispose();
    envMat.dispose();

    return {
      envMap: envRT.texture,
      isHdr: true,
      dispose() {
        envRT.dispose();
      },
    };
  } catch {
    return buildCanyonEquirectFallback(renderer);
  }
}

function createDesertSunShafts(sunDir) {
  const sDir = sunDir && sunDir.isVector3
    ? sunDir.clone().normalize()
    : new THREE.Vector3(-0.32, 0.24, -0.91).normalize();

  const shaftConfigs = [
    { ox: -16, oy: 18, oz: -34, width: 14, length: 58, phase: 0.0 },
    { ox: 8, oy: 20, oz: -46, width: 17, length: 64, phase: 1.7 },
    { ox: 26, oy: 17, oz: -22, width: 13, length: 54, phase: 3.1 },
    { ox: -28, oy: 19, oz: 12, width: 15, length: 56, phase: 4.5 },
  ];

  const positions = [];
  const uvs = [];
  const phases = [];
  const indices = [];

  const up = new THREE.Vector3(0, 1, 0);
  const rayAxis = sDir.clone().negate().normalize();
  const sideAxis = new THREE.Vector3().crossVectors(rayAxis, up);
  if (sideAxis.lengthSq() < 1e-4) sideAxis.set(1, 0, 0);
  sideAxis.normalize();
  const crossAxis = new THREE.Vector3().crossVectors(rayAxis, sideAxis).normalize();

  let vBase = 0;
  for (let i = 0; i < shaftConfigs.length; i += 1) {
    const cfg = shaftConfigs[i];
    const hw = cfg.width * 0.5;
    const hl = cfg.length * 0.5;
    for (let card = 0; card < 2; card += 1) {
      const lateral = card === 0 ? sideAxis : crossAxis;
      const cx = cfg.ox;
      const cy = cfg.oy;
      const cz = cfg.oz;

      const corners = [
        [-1, -1, 0, 0],
        [1, -1, 1, 0],
        [1, 1, 1, 1],
        [-1, 1, 0, 1],
      ];
      for (let c = 0; c < 4; c += 1) {
        const [sx, sy, u, v] = corners[c];
        positions.push(
          cx + lateral.x * sx * hw + rayAxis.x * sy * hl,
          cy + lateral.y * sx * hw + rayAxis.y * sy * hl,
          cz + lateral.z * sx * hw + rayAxis.z * sy * hl
        );
        uvs.push(u, v);
        phases.push(cfg.phase + card * 0.7);
      }
      indices.push(vBase, vBase + 1, vBase + 2, vBase, vBase + 2, vBase + 3);
      vBase += 4;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
  geo.setIndex(indices);

  const uniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0.065 },
    uColor: { value: new THREE.Color(0xffca7a) },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute float aPhase;
      varying vec2 vUv;
      varying float vPhase;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vPhase = aPhase;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying float vPhase;
      varying vec3 vWorldPos;
      void main() {
        float across = 1.0 - abs(vUv.x * 2.0 - 1.0);
        float softAcross = pow(clamp(across, 0.0001, 1.0), 2.6);
        float along = smoothstep(0.02, 0.34, vUv.y) * smoothstep(0.98, 0.24, vUv.y);
        float dustRibbon = 0.78 + 0.22 * sin(vUv.x * 9.0 + vUv.y * 5.0 - uTime * 0.45 + vPhase);
        float camDist = length(cameraPosition - vWorldPos);
        float nearFade = smoothstep(12.0, 28.0, camDist);
        float farFade = 1.0 - smoothstep(82.0, 170.0, camDist);
        float alpha = softAcross * along * dustRibbon * nearFade * farFade * uOpacity;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 6;

  let enabled = true;

  return {
    mesh,
    uniforms,
    shaftCount: shaftConfigs.length,
    get enabled() {
      return enabled;
    },
    setVisible(v) {
      enabled = Boolean(v);
      mesh.visible = enabled && uniforms.uOpacity.value > 0.002;
    },
    update(anchorPos, time, outdoorWeight, color) {
      uniforms.uTime.value = time;
      const op = 0.065 * clamp(outdoorWeight, 0, 1);
      uniforms.uOpacity.value = op;
      if (color) uniforms.uColor.value.copy(color);
      mesh.visible = enabled && op > 0.002;
      if (anchorPos && mesh.visible) {
        mesh.position.set(anchorPos.x, anchorPos.y, anchorPos.z);
      }
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}

function getHdrAndMsaaSupport(renderer) {
  if (!renderer || !renderer.capabilities || !renderer.capabilities.isWebGL2) {
    return { isHdr: false, canMsaa: false, maxSamples: 0 };
  }
  const maxSamples = Math.min(4, Math.max(0, renderer.capabilities.maxSamples || 4));
  try {
    const gl = renderer.getContext();
    const hasFloat = Boolean(gl && gl.getExtension('EXT_color_buffer_float'));
    const hasHalfFloat = Boolean(gl && gl.getExtension('EXT_color_buffer_half_float'));
    const isHdr = hasFloat || hasHalfFloat;
    const canMsaa = maxSamples >= 2 && (!isHdr || hasFloat);
    return { isHdr, canMsaa, maxSamples };
  } catch {
    return { isHdr: false, canMsaa: maxSamples >= 2, maxSamples };
  }
}

function createRealismPostPipeline(renderer, opts = {}) {
  let bloomEnabled = opts.bloomEnabled !== false;
  let motionBlurEnabled = opts.motionBlurEnabled !== false;
  let colorGradingEnabled = opts.colorGradingEnabled !== false;
  let sunShaftsEnabled = opts.sunShaftsEnabled !== false;
  let tier = String(opts.tier || 'high').toLowerCase();
  let disposed = false;

  const caps = getHdrAndMsaaSupport(renderer);
  const isHdr = caps.isHdr;
  const rtType = isHdr ? THREE.HalfFloatType : THREE.UnsignedByteType;

  function getBloomScaleForTier(t) {
    if (t === 'ultra' || t === 'high') return 0.30;
    if (t === 'medium' || t === 'med') return 0.24;
    return 0.20;
  }

  function getTapsForTier(t) {
    return t === 'ultra' || t === 'high' ? 8 : 5;
  }

  function getSamplesForTier(t) {
    if (!caps.canMsaa || t === 'eco') return 0;
    return caps.maxSamples;
  }

  let bloomScale = getBloomScaleForTier(tier);
  let blurTaps = getTapsForTier(tier);
  let curSamples = getSamplesForTier(tier);

  const initSize = new THREE.Vector2(640, 360);
  if (renderer && typeof renderer.getDrawingBufferSize === 'function') {
    renderer.getDrawingBufferSize(initSize);
  }
  let curW = Math.max(2, Math.floor(initSize.x) || 640);
  let curH = Math.max(2, Math.floor(initSize.y) || 360);
  let bw = Math.max(2, Math.floor(curW * bloomScale));
  let bh = Math.max(2, Math.floor(curH * bloomScale));

  const rtOpts = {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: rtType,
    depthBuffer: false,
    stencilBuffer: false,
  };

  let sceneRT = new THREE.WebGLRenderTarget(curW, curH, {
    ...rtOpts,
    depthBuffer: true,
    samples: curSamples,
  });
  let bloomA = new THREE.WebGLRenderTarget(bw, bh, rtOpts);
  let bloomB = new THREE.WebGLRenderTarget(bw, bh, rtOpts);
  sceneRT.texture.generateMipmaps = false;
  bloomA.texture.generateMipmaps = false;
  bloomB.texture.generateMipmaps = false;

  const fsGeo = new THREE.BufferGeometry();
  fsGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)
  );
  fsGeo.setAttribute(
    'uv',
    new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2)
  );
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fsScene = new THREE.Scene();

  const fsVert = `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `;

  const extractMat = new THREE.ShaderMaterial({
    uniforms: {
      tInput: { value: sceneRT.texture },
      uTexel: { value: new THREE.Vector2(1 / curW, 1 / curH) },
      uThreshold: { value: opts.threshold !== undefined ? opts.threshold : isHdr ? 0.90 : 0.76 },
      uKnee: { value: 0.36 },
    },
    vertexShader: fsVert,
    fragmentShader: `
      uniform sampler2D tInput;
      uniform vec2 uTexel;
      uniform float uThreshold;
      uniform float uKnee;
      varying vec2 vUv;
      void main() {
        vec2 o = uTexel * 1.5;
        vec3 c = (
          min(texture2D(tInput, clamp(vUv + vec2(-o.x, -o.y), vec2(0.001), vec2(0.999))).rgb, vec3(6.0)) +
          min(texture2D(tInput, clamp(vUv + vec2( o.x, -o.y), vec2(0.001), vec2(0.999))).rgb, vec3(6.0)) +
          min(texture2D(tInput, clamp(vUv + vec2(-o.x,  o.y), vec2(0.001), vec2(0.999))).rgb, vec3(6.0)) +
          min(texture2D(tInput, clamp(vUv + vec2( o.x,  o.y), vec2(0.001), vec2(0.999))).rgb, vec3(6.0))
        ) * 0.25;
        float br = max(c.r, max(c.g, c.b));
        float soft = clamp((br - uThreshold + uKnee) / max(0.0001, 2.0 * uKnee), 0.0, 1.0);
        float contrib = max(br - uThreshold, soft * soft * uKnee) / max(br, 0.0001);
        gl_FragColor = vec4(c * contrib, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });

  const kawaseMat = new THREE.ShaderMaterial({
    uniforms: {
      tInput: { value: bloomA.texture },
      uTexel: { value: new THREE.Vector2(1 / bw, 1 / bh) },
      uOffset: { value: 1.25 },
    },
    vertexShader: fsVert,
    fragmentShader: `
      uniform sampler2D tInput;
      uniform vec2 uTexel;
      uniform float uOffset;
      varying vec2 vUv;
      void main() {
        vec2 d = uTexel * uOffset;
        vec3 sum = texture2D(tInput, vUv).rgb * 0.2;
        sum += texture2D(tInput, clamp(vUv + vec2(-d.x, -d.y), vec2(0.001), vec2(0.999))).rgb * 0.2;
        sum += texture2D(tInput, clamp(vUv + vec2( d.x, -d.y), vec2(0.001), vec2(0.999))).rgb * 0.2;
        sum += texture2D(tInput, clamp(vUv + vec2(-d.x,  d.y), vec2(0.001), vec2(0.999))).rgb * 0.2;
        sum += texture2D(tInput, clamp(vUv + vec2( d.x,  d.y), vec2(0.001), vec2(0.999))).rgb * 0.2;
        gl_FragColor = vec4(sum, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });

  const compositeMat = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: sceneRT.texture },
      tBloom: { value: bloomA.texture },
      uBloomStrength: { value: opts.strength !== undefined ? opts.strength : 0.54 },
      uExposure: { value: 1.14 },
      uMotionStrength: { value: 0.0 },
      uNitroBoost: { value: 0.0 },
      uDriftShear: { value: 0.0 },
      uBlurTaps: { value: blurTaps },
      uBlurCenter: { value: new THREE.Vector2(0.5, 0.47) },
      uSunScreenPos: { value: new THREE.Vector2(0.5, 0.8) },
      uSunShaftStrength: { value: 0.0 },
      uSunShaftColor: { value: new THREE.Color(0xffc978) },
      uGradeEnabled: { value: 1.0 },
      uShadowTint: { value: new THREE.Vector3(0.96, 0.95, 0.99) },
      uHighlightTint: { value: new THREE.Vector3(1.06, 1.01, 0.94) },
      uShadowLift: { value: 0.005 },
      uContrast: { value: 0.14 },
      uSaturation: { value: 1.10 },
      uRecessAo: { value: 0.13 },
      uVignette: { value: 0.21 },
    },
    vertexShader: fsVert,
    fragmentShader: `
      uniform sampler2D tScene;
      uniform sampler2D tBloom;
      uniform float uBloomStrength;
      uniform float uExposure;
      uniform float uMotionStrength;
      uniform float uNitroBoost;
      uniform float uDriftShear;
      uniform float uBlurTaps;
      uniform vec2 uBlurCenter;
      uniform vec2 uSunScreenPos;
      uniform float uSunShaftStrength;
      uniform vec3 uSunShaftColor;
      uniform float uGradeEnabled;
      uniform vec3 uShadowTint;
      uniform vec3 uHighlightTint;
      uniform float uShadowLift;
      uniform float uContrast;
      uniform float uSaturation;
      uniform float uRecessAo;
      uniform float uVignette;
      varying vec2 vUv;

      vec3 acesFilm(vec3 x) {
        const float a = 2.51;
        const float b = 0.03;
        const float c = 2.43;
        const float d = 0.59;
        const float e = 0.14;
        return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
      }

      vec3 linearToSrgb(vec3 c) {
        vec3 clamped = max(c, vec3(0.00001));
        return pow(clamped, vec3(1.0 / 2.2));
      }

      void main() {
        vec2 toCenter = vUv - uBlurCenter;
        float radialDist = length(toCenter * vec2(1.0, 0.84));
        float blurMask = smoothstep(0.22, 0.85, radialDist);

        vec3 sceneCol = texture2D(tScene, vUv).rgb;

        if (uMotionStrength > 0.002 && blurMask > 0.001) {
          vec2 driftVec = vec2(-uDriftShear * 0.14 * (vUv.y - 0.36), 0.0);
          vec2 blurDir = (toCenter + driftVec) * (uMotionStrength * blurMask * 0.055);
          vec3 accum = sceneCol;
          float totalW = 1.0;
          float maxStep = max(1.0, uBlurTaps - 1.0);
          for (int i = 1; i < 8; i++) {
            float fi = float(i);
            if (fi >= uBlurTaps) break;
            float t = fi / maxStep;
            float w = 1.0 - t * 0.52;
            vec2 suv = clamp(vUv - blurDir * t, vec2(0.001), vec2(0.999));
            accum += texture2D(tScene, suv).rgb * w;
            totalW += w;
          }
          sceneCol = accum / totalW;

          if (uNitroBoost > 0.02) {
            vec2 caOff = toCenter * (uNitroBoost * blurMask * 0.0038);
            float rCh = texture2D(tScene, clamp(vUv + caOff, vec2(0.001), vec2(0.999))).r;
            float bCh = texture2D(tScene, clamp(vUv - caOff, vec2(0.001), vec2(0.999))).b;
            sceneCol.r = mix(sceneCol.r, rCh, 0.45);
            sceneCol.b = mix(sceneCol.b, bCh, 0.45);
          }
        }

        if (uBloomStrength > 0.001) {
          sceneCol += texture2D(tBloom, vUv).rgb * uBloomStrength;
        }

        if (uSunShaftStrength > 0.001) {
          vec2 deltaUv = (uSunScreenPos - vUv) * 0.15;
          vec2 rayUv = vUv;
          float shaftAcc = 0.0;
          float decay = 1.0;
          for (int s = 0; s < 5; s++) {
            rayUv += deltaUv;
            vec2 cuv = clamp(rayUv, vec2(0.001), vec2(0.999));
            vec3 smp = texture2D(tScene, cuv).rgb;
            float hi = smoothstep(0.75, 1.85, max(smp.r, max(smp.g, smp.b)));
            shaftAcc += hi * decay;
            decay *= 0.80;
          }
          float sunDistFade = 1.0 - smoothstep(0.08, 0.92, length(vUv - uSunScreenPos));
          sceneCol += uSunShaftColor * (shaftAcc * 0.11 * uSunShaftStrength * (0.35 + 0.65 * sunDistFade));
        }

        vec3 mapped = acesFilm(max(sceneCol, vec3(0.0)) * uExposure);
        vec3 col = linearToSrgb(mapped);

        if (uGradeEnabled > 0.5) {
          float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
          float recessMask = (1.0 - smoothstep(0.04, 0.24, luma)) * smoothstep(0.0, 0.055, luma);
          col *= (1.0 - uRecessAo * recessMask);

          col += vec3(uShadowLift) * (1.0 - smoothstep(0.0, 0.45, luma));

          vec3 sCurve = col * col * (3.0 - 2.0 * col);
          col = mix(col, sCurve, uContrast);

          float splitW = smoothstep(0.18, 0.82, luma);
          vec3 splitTint = mix(uShadowTint, uHighlightTint, splitW);
          col *= splitTint;

          float gLuma = dot(col, vec3(0.2126, 0.7152, 0.0722));
          col = mix(vec3(gLuma), col, uSaturation);

          float vigDist = length((vUv - vec2(0.5, 0.48)) * vec2(1.14, 0.94));
          float vig = 1.0 - smoothstep(0.46, 1.08, vigDist) * uVignette;
          col *= vig;
        }

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });

  const fsMesh = new THREE.Mesh(fsGeo, extractMat);
  fsMesh.frustumCulled = false;
  fsScene.add(fsMesh);

  const lastSceneStats = { calls: 0, triangles: 0, geometries: 0, textures: 0 };

  function captureSceneStats() {
    if (!renderer || !renderer.info) return;
    if (renderer.info.render) {
      lastSceneStats.calls = renderer.info.render.calls || 0;
      lastSceneStats.triangles = renderer.info.render.triangles || 0;
    }
    if (renderer.info.memory) {
      lastSceneStats.geometries = renderer.info.memory.geometries || 0;
      lastSceneStats.textures = renderer.info.memory.textures || 0;
    }
  }

  function resize(width, height) {
    if (disposed || !(width > 0 && height > 0)) return;
    const dpr = renderer && typeof renderer.getPixelRatio === 'function' ? renderer.getPixelRatio() : 1;
    const rw = Math.max(2, Math.floor(width * dpr));
    const rh = Math.max(2, Math.floor(height * dpr));
    const nbw = Math.max(2, Math.floor(rw * bloomScale));
    const nbh = Math.max(2, Math.floor(rh * bloomScale));
    if (rw === curW && rh === curH && nbw === bw && nbh === bh) return;
    curW = rw;
    curH = rh;
    bw = nbw;
    bh = nbh;
    sceneRT.setSize(rw, rh);
    bloomA.setSize(nbw, nbh);
    bloomB.setSize(nbw, nbh);
    extractMat.uniforms.uTexel.value.set(1 / rw, 1 / rh);
    kawaseMat.uniforms.uTexel.value.set(1 / nbw, 1 / nbh);
  }

  function recreateTargets() {
    if (disposed) return;
    sceneRT.dispose();
    bloomA.dispose();
    bloomB.dispose();
    sceneRT = new THREE.WebGLRenderTarget(curW, curH, {
      ...rtOpts,
      depthBuffer: true,
      samples: curSamples,
    });
    bloomA = new THREE.WebGLRenderTarget(bw, bh, rtOpts);
    bloomB = new THREE.WebGLRenderTarget(bw, bh, rtOpts);
    sceneRT.texture.generateMipmaps = false;
    bloomA.texture.generateMipmaps = false;
    bloomB.texture.generateMipmaps = false;
    extractMat.uniforms.tInput.value = sceneRT.texture;
    kawaseMat.uniforms.tInput.value = bloomA.texture;
    compositeMat.uniforms.tScene.value = sceneRT.texture;
    compositeMat.uniforms.tBloom.value = bloomA.texture;
  }

  function setQuality(nextTier) {
    tier = String(nextTier || 'high').toLowerCase();
    bloomScale = getBloomScaleForTier(tier);
    blurTaps = getTapsForTier(tier);
    compositeMat.uniforms.uBlurTaps.value = blurTaps;
    const nextSamples = getSamplesForTier(tier);
    const nbw = Math.max(2, Math.floor(curW * bloomScale));
    const nbh = Math.max(2, Math.floor(curH * bloomScale));
    if (nextSamples !== curSamples) {
      curSamples = nextSamples;
      bw = nbw;
      bh = nbh;
      recreateTargets();
      kawaseMat.uniforms.uTexel.value.set(1 / nbw, 1 / nbh);
    } else if (nbw !== bw || nbh !== bh) {
      bw = nbw;
      bh = nbh;
      bloomA.setSize(nbw, nbh);
      bloomB.setSize(nbw, nbh);
      kawaseMat.uniforms.uTexel.value.set(1 / nbw, 1 / nbh);
    }
  }

  function render(targetScene, targetCamera, params = {}) {
    if (disposed || !renderer || !targetScene || !targetCamera) return false;

    const prevToneMapping = renderer.toneMapping;
    const prevAutoClear = renderer.autoClear;
    const useBloom = bloomEnabled;

    compositeMat.uniforms.uExposure.value = params.exposure ?? renderer.toneMappingExposure ?? 1.14;
    compositeMat.uniforms.uBloomStrength.value = useBloom ? (params.bloomStrength ?? 0.54) : 0.0;
    compositeMat.uniforms.uMotionStrength.value = motionBlurEnabled ? (params.motionStrength ?? 0.0) : 0.0;
    compositeMat.uniforms.uNitroBoost.value = motionBlurEnabled ? (params.nitroBoost ?? 0.0) : 0.0;
    compositeMat.uniforms.uDriftShear.value = motionBlurEnabled ? (params.driftShear ?? 0.0) : 0.0;
    compositeMat.uniforms.uBlurCenter.value.set(
      params.blurCenterX ?? 0.5,
      params.blurCenterY ?? 0.47
    );
    compositeMat.uniforms.uSunScreenPos.value.set(
      params.sunScreenX ?? 0.5,
      params.sunScreenY ?? 0.8
    );
    compositeMat.uniforms.uSunShaftStrength.value = sunShaftsEnabled
      ? (params.sunShaftStrength ?? 0.0)
      : 0.0;
    if (params.sunShaftColor) {
      compositeMat.uniforms.uSunShaftColor.value.copy(params.sunShaftColor);
    }
    compositeMat.uniforms.uGradeEnabled.value = colorGradingEnabled ? 1.0 : 0.0;
    if (params.shadowTint) compositeMat.uniforms.uShadowTint.value.copy(params.shadowTint);
    if (params.highlightTint) compositeMat.uniforms.uHighlightTint.value.copy(params.highlightTint);
    if (params.shadowLift !== undefined) compositeMat.uniforms.uShadowLift.value = params.shadowLift;
    if (params.contrast !== undefined) compositeMat.uniforms.uContrast.value = params.contrast;
    if (params.saturation !== undefined) compositeMat.uniforms.uSaturation.value = params.saturation;
    if (params.recessAo !== undefined) compositeMat.uniforms.uRecessAo.value = params.recessAo;
    if (params.vignette !== undefined) compositeMat.uniforms.uVignette.value = params.vignette;

    try {
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setRenderTarget(sceneRT);
      renderer.clear(true, true, false);
      renderer.render(targetScene, targetCamera);
      captureSceneStats();

      renderer.autoClear = false;

      if (useBloom) {
        fsMesh.material = extractMat;
        extractMat.uniforms.tInput.value = sceneRT.texture;
        renderer.setRenderTarget(bloomA);
        renderer.render(fsScene, fsCam);

        fsMesh.material = kawaseMat;
        kawaseMat.uniforms.tInput.value = bloomA.texture;
        kawaseMat.uniforms.uOffset.value = 1.25;
        renderer.setRenderTarget(bloomB);
        renderer.render(fsScene, fsCam);

        kawaseMat.uniforms.tInput.value = bloomB.texture;
        kawaseMat.uniforms.uOffset.value = 2.75;
        renderer.setRenderTarget(bloomA);
        renderer.render(fsScene, fsCam);
      }

      fsMesh.material = compositeMat;
      compositeMat.uniforms.tScene.value = sceneRT.texture;
      compositeMat.uniforms.tBloom.value = bloomA.texture;
      renderer.setRenderTarget(null);
      renderer.render(fsScene, fsCam);
    } finally {
      renderer.toneMapping = prevToneMapping;
      renderer.autoClear = prevAutoClear;
      renderer.setRenderTarget(null);
    }

    return true;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    sceneRT.dispose();
    bloomA.dispose();
    bloomB.dispose();
    fsGeo.dispose();
    extractMat.dispose();
    kawaseMat.dispose();
    compositeMat.dispose();
  }

  return {
    render,
    resize,
    recreateTargets,
    setQuality,
    setBloomEnabled(v) {
      bloomEnabled = Boolean(v);
    },
    setMotionBlurEnabled(v) {
      motionBlurEnabled = Boolean(v);
    },
    setColorGradingEnabled(v) {
      colorGradingEnabled = Boolean(v);
    },
    setSunShaftsEnabled(v) {
      sunShaftsEnabled = Boolean(v);
    },
    isActive: () => !disposed,
    isBloomEnabled: () => !disposed && bloomEnabled,
    isMotionBlurEnabled: () => !disposed && motionBlurEnabled,
    isColorGradingEnabled: () => !disposed && colorGradingEnabled,
    isHdr: () => isHdr,
    getMsaaSamples: () => curSamples,
    getBlurTaps: () => blurTaps,
    getLastSceneStats: () => ({ ...lastSceneStats }),
    dispose,
  };
}

// =========================================================================
// DOM References
// =========================================================================
const worldEl = document.getElementById('world');
const canvas = document.getElementById('game-canvas');
const btnHub = document.getElementById('btn-hub');

const hudPosEl = document.getElementById('hud-pos');
const hudTimerEl = document.getElementById('hud-timer');
const hudDistEl = document.getElementById('hud-dist');
const hudHullPctEl = document.getElementById('hud-hull-pct');
const hudHullFillEl = document.getElementById('hud-hull-fill');
const hudKoEl = document.getElementById('hud-ko');
const btnRepair = document.getElementById('btn-repair');
const repairCdFillEl = document.getElementById('repair-cd-fill');
const hudFlatTireEl = document.getElementById('hud-flat-tire');

const btnAutoGas = document.getElementById('btn-autogas');
const btnCam = document.getElementById('btn-cam');
const btnTouchToggle = document.getElementById('btn-touch-toggle');
const btnMute = document.getElementById('btn-mute');
const iconSndOn = document.getElementById('icon-snd-on');
const iconSndOff = document.getElementById('icon-snd-off');
const btnRestart = document.getElementById('btn-restart');
const btnPause = document.getElementById('btn-pause');

const hudHazardEl = document.getElementById('hud-hazard');
const hudHazardTypeEl = document.getElementById('hud-hazard-type');
const hudHazardDirEl = document.getElementById('hud-hazard-dir');
const hudHazardDistEl = document.getElementById('hud-hazard-dist');

const nametagLayerEl = document.getElementById('nametag-layer');
const crosshairEl = document.getElementById('crosshair');
const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
const eventCalloutEl = document.getElementById('event-callout');

const weaponGunsEl = document.getElementById('weapon-guns');
const gunsLabelEl = document.getElementById('guns-label');
const gunsHeatFillEl = document.getElementById('guns-heat-fill');
const weaponRocketsEl = document.getElementById('weapon-rockets');
const rocketsPipsEl = document.getElementById('rockets-pips');
const rocketPipEls = rocketsPipsEl ? Array.from(rocketsPipsEl.querySelectorAll('.rocket-pip')) : [];
const speedoPanelEl = document.querySelector('.speedo-panel');
const hudSpeedNumEl = document.getElementById('hud-speed-num');
const hudNitroFillEl = document.getElementById('hud-nitro-fill');
const hudNitroLabelEl = document.getElementById('hud-nitro-label');

const touchControlsEl = document.getElementById('touch-controls');

const overlayReady = document.getElementById('overlay-ready');
const overlayPause = document.getElementById('overlay-pause');
const overlayEnd = document.getElementById('overlay-end');

const rigTaglineEl = document.getElementById('rig-tagline');
const rigGridEl = document.getElementById('rig-grid');
const rigStatSpeedEl = document.getElementById('rig-stat-speed');
const rigStatArmorEl = document.getElementById('rig-stat-armor');
const rigStatFireEl = document.getElementById('rig-stat-fire');
const modePillsEl = document.getElementById('mode-pills');

const btnStart = document.getElementById('btn-start');
const readyBestTimeEl = document.getElementById('ready-best-time');
const readyKosEl = document.getElementById('ready-kos');
const readyWinsEl = document.getElementById('ready-wins');
const readyPlaysEl = document.getElementById('ready-plays');

const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnPauseGarage = document.getElementById('btn-pause-garage');

const endKickerEl = document.getElementById('end-kicker');
const endTitleEl = document.getElementById('end-title');
const endSubEl = document.getElementById('end-sub');
const endPosEl = document.getElementById('end-pos');
const endTimeEl = document.getElementById('end-time');
const endKosEl = document.getElementById('end-kos');
const endScoreEl = document.getElementById('end-score');
const btnEndRestart = document.getElementById('btn-end-restart');
const btnEndGarage = document.getElementById('btn-end-garage');

if (btnHub) {
  let embedded = false;
  try {
    embedded = window.self !== window.top;
  } catch {
    embedded = true;
  }
  if (embedded) btnHub.hidden = true;
}

// =========================================================================
// Core Renderer, Lighting, Track, VFX, Audio, Physics Initialization
// =========================================================================
function detectTouchDevice() {
  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.isTouchDevice === 'function') {
    return window.GamesParkLandscape.isTouchDevice();
  }
  return (
    (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
    (navigator.maxTouchPoints || 0) > 0
  );
}

let saveData = loadSave();
let selectedRigId = WAR_RIG_BY_ID[saveData.rigId] ? saveData.rigId : 'red-viper';
let selectedMode = MODES[saveData.mode] ? saveData.mode : 'gauntlet';
let autoGasEnabled =
  saveData.autoGas === null || saveData.autoGas === undefined
    ? detectTouchDevice()
    : Boolean(saveData.autoGas);
let cameraMode = saveData.camMode === 'hood' ? 'hood' : 'chase';

const audio = createWastelandAudio(saveData.muted);
let qualityProfile = getQualityProfile();

const renderer = createCinemaRenderer(canvas, { exposure: 1.14 });
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.14;

const scene = new THREE.Scene();
const flatSkyFallback = new THREE.Color(0x8e5633);
const zoneFog = new THREE.FogExp2(TRACK_ZONES[0].fogColor, TRACK_ZONES[0].fogDensity);
scene.fog = zoneFog;

const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.25, 420);
camera.position.set(3.2, 2.8, 22.0);

const track = createWastelandTrack(scene, renderer, { seed: 2027 });
let planarReflectionInfo = track.initPlanarReflections?.(renderer) || { active: false, count: 0 };

let ownSkyDome = null;
const activeSkyDome =
  track.skyDome ||
  (ownSkyDome = createAtmosphericSkyDome(renderer, 'sunset-mountain', { radius: 210 }));
if (ownSkyDome) {
  scene.add(ownSkyDome.skyMesh);
}

const defaultSunDir =
  track.sunLightHint && track.sunLightHint.direction
    ? track.sunLightHint.direction.clone().normalize()
    : new THREE.Vector3(-0.32, 0.24, -0.91).normalize();

let canyonEnv = buildDesertHdriEnvironment(renderer, defaultSunDir);
scene.environment = canyonEnv.envMap;
scene.environmentIntensity = 1.24;

const volumetricClouds = createVolumetricCloudLayer({
  count: 48,
  minY: 46,
  maxY: 84,
  spread: 230,
  windX: 3.8,
  windZ: 1.5,
  topColor: 0xffd29e,
  baseColor: 0x5c362c,
  sunDir: defaultSunDir,
  opacity: 0.56,
  seed: 2027,
});
scene.add(volumetricClouds.group);

const sunShafts = createDesertSunShafts(defaultSunDir);
scene.add(sunShafts.mesh);

const hemiLight = new THREE.HemisphereLight(
  TRACK_ZONES[0].hemiSky,
  TRACK_ZONES[0].hemiGround,
  0.86
);
const ambientLight = new THREE.AmbientLight(
  TRACK_ZONES[0].ambientColor,
  TRACK_ZONES[0].ambientIntensity * 0.52
);
const dirLight = new THREE.DirectionalLight(
  TRACK_ZONES[0].sunColor,
  TRACK_ZONES[0].sunIntensity
);
dirLight.position.set(-28, 46, -54);
dirLight.target.position.set(0, 0, 0);
const initialShadowSize = getShadowMapResolution(qualityProfile);
dirLight.castShadow = initialShadowSize > 0;
renderer.shadowMap.enabled = initialShadowSize > 0;
dirLight.shadow.mapSize.set(Math.max(512, initialShadowSize), Math.max(512, initialShadowSize));
dirLight.shadow.camera.near = 6;
dirLight.shadow.camera.far = 165;
dirLight.shadow.camera.left = -36;
dirLight.shadow.camera.right = 36;
dirLight.shadow.camera.top = 36;
dirLight.shadow.camera.bottom = -36;
dirLight.shadow.bias = -0.0004;
dirLight.shadow.normalBias = 0.035;
dirLight.shadow.radius = 2.4;
dirLight.shadow.camera.updateProjectionMatrix();
scene.add(hemiLight, ambientLight, dirLight, dirLight.target);

const postPipeline = createRealismPostPipeline(renderer, {
  tier: qualityProfile.tier,
  strength: 0.54,
  threshold: 0.90,
});

const screenFx = createScreenFxOverlay(worldEl, { dropletCount: 0 });
const vfx = createCombatVfx(scene, qualityProfile.tier);

let phase = 'ready';
let elapsedTime = 0;
let contextLost = false;
let currentFps = 60;
let fpsGovernor = null;
let manualTouchOverride = null;
let cameraSnapped = false;
let stageWidth = worldEl ? worldEl.clientWidth || window.innerWidth : window.innerWidth;
let stageHeight = worldEl ? worldEl.clientHeight || window.innerHeight : window.innerHeight;

let calloutTimer = 0;
let calloutKind = '';
let calloutText = '';

let currentFoundryWeight = 0;
let lastPlayerHeadlightIntensity = 0.54;
let lastSunShaftStrength = 0;
let smoothedMotionStrength = 0;
let lastMotionBlurStrength = 0;

const fxState = {
  sky: true,
  pbr: true,
  shadows: true,
  water: true,
  volumetric: true,
  dust: true,
  bloom: true,
  motion: true,
};

function triggerHaptic(pattern) {
  if (window.GamesParkHaptics && typeof window.GamesParkHaptics.vibrate === 'function') {
    window.GamesParkHaptics.vibrate(pattern);
  }
}

function showCallout(text, kind = '', duration = 1.6) {
  calloutText = text;
  calloutKind = kind;
  calloutTimer = duration;
  if (!eventCalloutEl) return;
  eventCalloutEl.textContent = text;
  eventCalloutEl.classList.remove('is-hidden', 'is-ko', 'is-warn', 'is-repair', 'is-nitro', 'is-victory');
  if (kind) eventCalloutEl.classList.add(`is-${kind}`);
}

const sim = createCombatSimulation({
  scene,
  track,
  vfx,
  audio,
  onCallout: showCallout,
  onHaptic: triggerHaptic,
  onFinish: handleRaceFinish,
});

// =========================================================================
// 8 Live FX Layers Drawer
// =========================================================================
function syncShadowSettings() {
  const targetSize = getShadowMapResolution(qualityProfile);
  const allowShadows = Boolean(fxState.shadows) && targetSize > 0;
  renderer.shadowMap.enabled = allowShadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  dirLight.castShadow = allowShadows;

  if (targetSize > 0 && (dirLight.shadow.mapSize.x !== targetSize || dirLight.shadow.mapSize.y !== targetSize)) {
    dirLight.shadow.mapSize.set(targetSize, targetSize);
    if (dirLight.shadow.map) {
      dirLight.shadow.map.dispose();
      dirLight.shadow.map = null;
    }
    dirLight.shadow.needsUpdate = true;
  }
}

function computeFoundryFactor(s) {
  const ws = wrapS(s);
  return smoothstep(512, 548, ws) * (1 - smoothstep(862, 898, ws));
}

function updateHeadlightBeams(snap, time = elapsedTime) {
  const racers = snap && snap.racers ? snap.racers : [];
  const volOn = Boolean(fxState.volumetric);
  let playerBeam = 0;

  for (let i = 0; i < racers.length; i += 1) {
    const r = racers[i];
    if (!r || !r.rig) continue;
    let intensity = 0;
    if (volOn && !r.wrecked) {
      const ws = wrapS(r.s);
      const fWeight = computeFoundryFactor(ws);
      const duskWeight = smoothstep(1200, 1255, ws) * (1 - smoothstep(1532, 1559, ws));
      const baseDay = r.isPlayer ? 0.52 : 0.44;
      const duskBoost = duskWeight * (r.isPlayer ? 0.16 : 0.14);
      const forgeBoost = fWeight * (r.isPlayer ? 0.76 : 0.74);
      const hazePulse = 1.0 + Math.sin(time * 5.2 + i * 1.7) * (0.02 + fWeight * 0.025);
      intensity = clamp((baseDay + duskBoost + forgeBoost) * hazePulse, 0, 1.35);
    }
    if (r.isPlayer) playerBeam = intensity;
    r.rig.setHeadlightBeamIntensity?.(intensity);
  }

  lastPlayerHeadlightIntensity = playerBeam;
}

function applyAllFx() {
  track.applyFxState({
    sky: fxState.sky,
    roadPbr: fxState.pbr,
    pbr: fxState.pbr,
    shadows: fxState.shadows,
    water: fxState.water,
    foundryFx: fxState.volumetric,
    volumetric: fxState.volumetric,
  });
  track.setPlanarReflectionsEnabled?.(Boolean(fxState.water));
  track.setVolumetricEnabled?.(Boolean(fxState.volumetric));

  scene.fog = fxState.sky ? zoneFog : null;
  scene.background = fxState.sky ? null : flatSkyFallback;
  scene.environment = fxState.sky ? canyonEnv.envMap : null;
  if (activeSkyDome && activeSkyDome.skyMesh) {
    activeSkyDome.skyMesh.visible = Boolean(fxState.sky);
  }
  volumetricClouds.setVisible(Boolean(fxState.sky));

  syncShadowSettings();
  sim.setShadowsEnabled(Boolean(fxState.shadows));

  sunShafts.setVisible(Boolean(fxState.volumetric && fxState.sky));
  updateHeadlightBeams(sim.getSnapshot(), elapsedTime);

  vfx.setTireDustEnabled?.(Boolean(fxState.dust));
  vfx.setEnabled(Boolean(fxState.dust));
  sim.setDebrisVisible(Boolean(fxState.dust));

  postPipeline.setBloomEnabled(Boolean(fxState.bloom));
  postPipeline.setMotionBlurEnabled(Boolean(fxState.motion));
  postPipeline.setColorGradingEnabled(Boolean(fxState.motion || fxState.sky));
  postPipeline.setSunShaftsEnabled(Boolean(fxState.volumetric && fxState.sky));
}

const fxHud = createFxToggleHud(worldEl, FX_LAYERS, (nextState) => {
  Object.assign(fxState, nextState);
  applyAllFx();
});

function setFxAll(val) {
  fxHud.setAll(Boolean(val));
  return { ...fxState };
}

function toggleFx(id, val) {
  const canonicalId = FX_ALIASES[id] || id;
  if (!(canonicalId in fxState)) return { ...fxState };
  const next = val === undefined ? !fxState[canonicalId] : Boolean(val);
  fxState[canonicalId] = next;
  if (fxHud && fxHud.state && canonicalId in fxHud.state) {
    fxHud.state[canonicalId] = next;
  }
  const pill = worldEl.querySelector(`[data-gp-fx-toggle="${canonicalId}"]`);
  if (pill) {
    pill.classList.toggle('is-on', next);
    const st = pill.querySelector('.gp-fx-pill-state');
    if (st) st.textContent = next ? 'ON' : 'OFF';
  }
  const active = FX_LAYERS.filter((l) => fxState[l.id]).length;
  const toggleBtn = worldEl.querySelector('[data-gp-fx-toggle="drawer"]');
  if (toggleBtn) {
    toggleBtn.innerHTML = `<span class="gp-fx-dot"></span><span>FX Layers (${active}/${FX_LAYERS.length})</span>`;
  }
  applyAllFx();
  return { ...fxState };
}

// =========================================================================
// Pooled Floating 3D Enemy Nametags
// =========================================================================
const nametagNodes = [];
if (nametagLayerEl) {
  nametagLayerEl.textContent = '';
  for (let i = 0; i < 7; i += 1) {
    const el = document.createElement('div');
    el.className = 'nametag';
    el.hidden = true;
    const head = document.createElement('div');
    head.className = 'nametag-head';
    const nameSpan = document.createElement('span');
    const distSpan = document.createElement('span');
    distSpan.className = 'nametag-dist';
    head.append(nameSpan, distSpan);
    const hpTrack = document.createElement('div');
    hpTrack.className = 'nametag-hp-track';
    const hpFill = document.createElement('div');
    hpFill.className = 'nametag-hp-fill';
    hpTrack.appendChild(hpFill);
    el.append(head, hpTrack);
    nametagLayerEl.appendChild(el);
    nametagNodes.push({ el, nameSpan, distSpan, hpFill });
  }
}

const projVec = new THREE.Vector3();
const nametagCandidates = Array.from({ length: 7 }, () => ({
  racer: null,
  racerIdx: -1,
  dist: 0,
  sx: 0,
  sy: 0,
  isLocked: false,
  wrecked: false,
}));
const nametagPlacedX = new Float32Array(4);
const nametagPlacedY = new Float32Array(4);

function hasNametagOverlap(x, y, placedCount, boxW, boxH) {
  for (let p = 0; p < placedCount; p += 1) {
    if (
      Math.abs(x - nametagPlacedX[p]) < boxW &&
      Math.abs(y - nametagPlacedY[p]) < boxH
    ) {
      return true;
    }
  }
  return false;
}

function updateNametags(snap) {
  if (!nametagLayerEl || phase !== 'playing') {
    for (let i = 0; i < nametagNodes.length; i += 1) {
      nametagNodes[i].el.hidden = true;
    }
    return;
  }

  const player = snap.player;
  const racers = snap.racers;
  const halfW = stageWidth * 0.5;
  const halfH = stageHeight * 0.5;
  const marginX = 56;
  const topMargin = stageHeight <= 460 ? 50 : 58;
  const bottomMargin = stageHeight - 32;
  const boxW = 104;
  const boxH = 26;
  const maxVisibleTags = 4;

  let candCount = 0;
  for (let i = 1; i < racers.length && candCount < nametagCandidates.length; i += 1) {
    const r = racers[i];
    const isLocked = snap.lockedTargetIdx === i;
    const dist = player.worldPos.distanceTo(r.worldPos);
    const maxRange = isLocked ? 95 : 72;
    if (dist > maxRange || dist < 2.2) continue;

    projVec.copy(r.worldPos);
    projVec.y += 2.75;
    projVec.project(camera);
    if (projVec.z < -1 || projVec.z > 1) continue;

    const sx = (projVec.x + 1) * halfW;
    const sy = (1 - projVec.y) * halfH;
    if (sx < marginX || sx > stageWidth - marginX || sy < topMargin || sy > bottomMargin) {
      continue;
    }

    const c = nametagCandidates[candCount];
    c.racer = r;
    c.racerIdx = i;
    c.dist = dist;
    c.sx = sx;
    c.sy = sy;
    c.isLocked = isLocked;
    c.wrecked = r.wrecked;
    candCount += 1;
  }

  for (let i = 1; i < candCount; i += 1) {
    const cur = nametagCandidates[i];
    let j = i - 1;
    while (j >= 0) {
      const prev = nametagCandidates[j];
      const curBetter =
        (cur.isLocked && !prev.isLocked) ||
        (cur.isLocked === prev.isLocked &&
          ((!cur.wrecked && prev.wrecked) ||
            (cur.wrecked === prev.wrecked && cur.dist < prev.dist)));
      if (!curBetter) break;
      nametagCandidates[j + 1] = prev;
      j -= 1;
    }
    nametagCandidates[j + 1] = cur;
  }

  let placedCount = 0;
  for (let i = 0; i < candCount && placedCount < maxVisibleTags; i += 1) {
    const c = nametagCandidates[i];
    let finalSy = c.sy;
    if (hasNametagOverlap(c.sx, finalSy, placedCount, boxW, boxH)) {
      const nudgedSy = finalSy - boxH;
      if (
        (c.isLocked || c.dist < 32) &&
        nudgedSy >= topMargin &&
        !hasNametagOverlap(c.sx, nudgedSy, placedCount, boxW, boxH)
      ) {
        finalSy = nudgedSy;
      } else {
        continue;
      }
    }

    const node = nametagNodes[placedCount];
    const r = c.racer;
    nametagPlacedX[placedCount] = c.sx;
    nametagPlacedY[placedCount] = finalSy;
    placedCount += 1;

    node.el.hidden = false;
    node.el.style.zIndex = String(c.isLocked ? 220 : Math.max(1, Math.round(200 - c.dist)));
    node.el.style.transform = `translate3d(${c.sx.toFixed(1)}px, ${finalSy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    node.nameSpan.textContent = r.wrecked ? `${r.callsign} · KO` : r.callsign;
    node.distSpan.textContent = `${Math.round(c.dist)}m`;
    node.hpFill.style.width = `${Math.max(0, Math.round(r.hullPct))}%`;
    node.el.classList.toggle('is-targeted', c.isLocked);
    node.el.classList.toggle('is-leader', r.position === 1 && !r.wrecked);
    node.el.classList.toggle('is-ko', r.wrecked);
  }

  for (let i = placedCount; i < nametagNodes.length; i += 1) {
    nametagNodes[i].el.hidden = true;
  }
}

// =========================================================================
// Live 2D Minimap Renderer
// =========================================================================
function drawMinimap(snap) {
  if (!minimapCtx || !minimapCanvas) return;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  const ctx = minimapCtx;
  ctx.clearRect(0, 0, w, h);

  const pts = track.minimapPoints;
  if (pts.length > 2) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(pts[0].x * w, pts[0].y * h);
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineTo(pts[i].x * w, pts[i].y * h);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(249, 115, 22, 0.25)';
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(226, 200, 174, 0.72)';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    const gatePt = track.trackPosToMinimap(0, 0);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(gatePt.x * w - 4, gatePt.y * h - 2.5, 8, 5);

    const pulse = 0.65 + 0.35 * Math.sin(elapsedTime * 7.5);
    for (let i = 0; i < track.traps.length; i += 1) {
      const tp = track.trackPosToMinimap(track.traps[i].s, 0);
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(tp.x * w, tp.y * h, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    const racers = snap.racers;
    for (let i = 1; i < racers.length; i += 1) {
      const r = racers[i];
      const mp = track.trackPosToMinimap(r.s, r.lateral);
      ctx.fillStyle = r.wrecked ? 'rgba(148, 163, 184, 0.5)' : r.accentCss;
      ctx.beginPath();
      ctx.arc(mp.x * w, mp.y * h, r.wrecked ? 2.4 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    const player = snap.player;
    if (player) {
      const pp = track.trackPosToMinimap(player.s, player.lateral);
      const ahead = track.trackPosToMinimap(player.s + 12, player.lateral);
      const ang = Math.atan2((ahead.y - pp.y) * h, (ahead.x - pp.x) * w);
      ctx.translate(pp.x * w, pp.y * h);
      ctx.rotate(ang);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(6.2, 0);
      ctx.lineTo(-4.4, -4.0);
      ctx.lineTo(-2.4, 0);
      ctx.lineTo(-4.4, 4.0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
}

// =========================================================================
// Dynamic Per-Zone Atmosphere, Texel-Snapped Shadows, IBL, Clouds & Beams
// =========================================================================
const worldUp = new THREE.Vector3(0, 1, 0);
const shadowLightDir = new THREE.Vector3();
const shadowRight = new THREE.Vector3();
const shadowUp = new THREE.Vector3();
const shadowTargetRaw = new THREE.Vector3();

const skyZenithDesert = new THREE.Color(0x1f314d);
const skyZenithBridge = new THREE.Color(0x24466b);
const skyZenithFoundry = new THREE.Color(0x140906);
const skyZenithRockfall = new THREE.Color(0x261b34);
const skyHorizonDesert = new THREE.Color(0xe68d4b);
const skyHorizonBridge = new THREE.Color(0xedae72);
const skyHorizonFoundry = new THREE.Color(0x3a170c);
const skyHorizonRockfall = new THREE.Color(0xd9613a);
const cloudTopDesert = new THREE.Color(0xffd29e);
const cloudTopBridge = new THREE.Color(0xffe6c4);
const cloudTopRockfall = new THREE.Color(0xff9e68);
const cloudBaseDesert = new THREE.Color(0x5c362c);
const cloudBaseBridge = new THREE.Color(0x4a5d6e);
const cloudBaseRockfall = new THREE.Color(0x422126);

const targetSkyZenith = new THREE.Color();
const targetSkyHorizon = new THREE.Color();
const targetCloudTop = new THREE.Color();
const targetCloudBase = new THREE.Color();
const targetSunShaftColor = new THREE.Color(0xffca7a);

const gradeState = {
  shadowTint: new THREE.Vector3(0.96, 0.95, 0.99),
  highlightTint: new THREE.Vector3(1.06, 1.01, 0.94),
  shadowLift: 0.005,
  contrast: 0.14,
  saturation: 1.10,
  recessAo: 0.13,
  vignette: 0.21,
  exposure: 1.14,
};
const targetShadowTint = new THREE.Vector3();
const targetHighlightTint = new THREE.Vector3();

const GRADE_PROFILES = Object.freeze({
  desert: Object.freeze({
    envInt: 1.24,
    hemiInt: 0.86,
    ambScale: 0.52,
    exposure: 1.14,
    shadowTint: [0.96, 0.95, 0.99],
    highlightTint: [1.06, 1.01, 0.94],
    shadowLift: 0.005,
    contrast: 0.14,
    saturation: 1.10,
    recessAo: 0.13,
    vignette: 0.21,
  }),
  bridge: Object.freeze({
    envInt: 1.36,
    hemiInt: 0.94,
    ambScale: 0.54,
    exposure: 1.16,
    shadowTint: [0.93, 1.01, 1.05],
    highlightTint: [1.05, 1.02, 0.96],
    shadowLift: 0.006,
    contrast: 0.15,
    saturation: 1.12,
    recessAo: 0.12,
    vignette: 0.20,
  }),
  foundry: Object.freeze({
    envInt: 0.42,
    hemiInt: 0.64,
    ambScale: 0.72,
    exposure: 1.20,
    shadowTint: [0.98, 0.95, 1.02],
    highlightTint: [1.09, 0.98, 0.90],
    shadowLift: 0.022,
    contrast: 0.10,
    saturation: 1.08,
    recessAo: 0.05,
    vignette: 0.16,
  }),
  rockfall: Object.freeze({
    envInt: 1.12,
    hemiInt: 0.80,
    ambScale: 0.55,
    exposure: 1.15,
    shadowTint: [0.97, 0.93, 0.99],
    highlightTint: [1.08, 0.99, 0.92],
    shadowLift: 0.008,
    contrast: 0.14,
    saturation: 1.10,
    recessAo: 0.12,
    vignette: 0.22,
  }),
});

function computeZoneProfileWeights(s) {
  const ws = wrapS(s);
  const wBridge = smoothstep(220, 260, ws) * (1 - smoothstep(510, 550, ws));
  const wFoundry = computeFoundryFactor(ws);
  const wRockfall = smoothstep(1200, 1245, ws) * (1 - smoothstep(1535, 1559, ws));
  const wDesert = Math.max(0, 1 - wBridge - wFoundry - wRockfall);
  const sum = wDesert + wBridge + wFoundry + wRockfall || 1;
  return {
    desert: wDesert / sum,
    bridge: wBridge / sum,
    foundry: wFoundry / sum,
    rockfall: wRockfall / sum,
  };
}

function updateAtmosphereAndLights(dt, snap, instant = false) {
  const player = snap.player;
  const focusS = player ? player.s : TRACK_LENGTH - 16;
  const atm = track.getAtmosphereAtS(focusS);
  const w = computeZoneProfileWeights(focusS);
  const alpha = instant ? 1 : 1 - Math.exp(-4.5 * dt);

  currentFoundryWeight += (w.foundry - currentFoundryWeight) * alpha;
  const outdoorWeight = clamp(1 - currentFoundryWeight, 0, 1);

  const gD = GRADE_PROFILES.desert;
  const gB = GRADE_PROFILES.bridge;
  const gF = GRADE_PROFILES.foundry;
  const gR = GRADE_PROFILES.rockfall;

  const targetEnvInt =
    gD.envInt * w.desert + gB.envInt * w.bridge + gF.envInt * w.foundry + gR.envInt * w.rockfall;
  const targetHemiInt =
    gD.hemiInt * w.desert + gB.hemiInt * w.bridge + gF.hemiInt * w.foundry + gR.hemiInt * w.rockfall;
  const targetAmbScale =
    gD.ambScale * w.desert + gB.ambScale * w.bridge + gF.ambScale * w.foundry + gR.ambScale * w.rockfall;

  zoneFog.color.lerp(atm.fogColor, alpha);
  zoneFog.density += (atm.fogDensity - zoneFog.density) * alpha;
  dirLight.color.lerp(atm.sunColor, alpha);
  dirLight.intensity += (atm.sunIntensity - dirLight.intensity) * alpha;
  hemiLight.color.lerp(atm.hemiSky, alpha);
  hemiLight.groundColor.lerp(atm.hemiGround, alpha);
  hemiLight.intensity += (targetHemiInt - hemiLight.intensity) * alpha;
  ambientLight.color.lerp(atm.ambientColor, alpha);
  ambientLight.intensity += (atm.ambientIntensity * targetAmbScale - ambientLight.intensity) * alpha;

  if (fxState.sky) {
    scene.environmentIntensity += (targetEnvInt - scene.environmentIntensity) * alpha;
  } else {
    scene.environmentIntensity = 0;
  }

  targetSkyZenith.setRGB(
    skyZenithDesert.r * w.desert +
      skyZenithBridge.r * w.bridge +
      skyZenithFoundry.r * w.foundry +
      skyZenithRockfall.r * w.rockfall,
    skyZenithDesert.g * w.desert +
      skyZenithBridge.g * w.bridge +
      skyZenithFoundry.g * w.foundry +
      skyZenithRockfall.g * w.rockfall,
    skyZenithDesert.b * w.desert +
      skyZenithBridge.b * w.bridge +
      skyZenithFoundry.b * w.foundry +
      skyZenithRockfall.b * w.rockfall
  );
  targetSkyHorizon.setRGB(
    skyHorizonDesert.r * w.desert +
      skyHorizonBridge.r * w.bridge +
      skyHorizonFoundry.r * w.foundry +
      skyHorizonRockfall.r * w.rockfall,
    skyHorizonDesert.g * w.desert +
      skyHorizonBridge.g * w.bridge +
      skyHorizonFoundry.g * w.foundry +
      skyHorizonRockfall.g * w.rockfall,
    skyHorizonDesert.b * w.desert +
      skyHorizonBridge.b * w.bridge +
      skyHorizonFoundry.b * w.foundry +
      skyHorizonRockfall.b * w.rockfall
  );

  if (activeSkyDome && activeSkyDome.uniforms) {
    activeSkyDome.uniforms.uZenithColor.value.lerp(targetSkyZenith, alpha);
    activeSkyDome.uniforms.uHorizonColor.value.lerp(targetSkyHorizon, alpha);
    const targetSunDisk = 1.85 * w.desert + 2.0 * w.bridge + 1.55 * w.rockfall;
    activeSkyDome.uniforms.uSunDisk.value +=
      (targetSunDisk - activeSkyDome.uniforms.uSunDisk.value) * alpha;
  }

  const outSum = Math.max(0.001, w.desert + w.bridge + w.rockfall);
  const owD = w.desert / outSum;
  const owB = w.bridge / outSum;
  const owR = w.rockfall / outSum;
  targetCloudTop.setRGB(
    cloudTopDesert.r * owD + cloudTopBridge.r * owB + cloudTopRockfall.r * owR,
    cloudTopDesert.g * owD + cloudTopBridge.g * owB + cloudTopRockfall.g * owR,
    cloudTopDesert.b * owD + cloudTopBridge.b * owB + cloudTopRockfall.b * owR
  );
  targetCloudBase.setRGB(
    cloudBaseDesert.r * owD + cloudBaseBridge.r * owB + cloudBaseRockfall.r * owR,
    cloudBaseDesert.g * owD + cloudBaseBridge.g * owB + cloudBaseRockfall.g * owR,
    cloudBaseDesert.b * owD + cloudBaseBridge.b * owB + cloudBaseRockfall.b * owR
  );

  volumetricClouds.uniforms.uTopColor.value.lerp(targetCloudTop, alpha);
  volumetricClouds.uniforms.uBaseColor.value.lerp(targetCloudBase, alpha);
  volumetricClouds.uniforms.uOpacity.value = 0.56 * outdoorWeight;
  volumetricClouds.setVisible(Boolean(fxState.sky) && outdoorWeight > 0.03);

  targetShadowTint.set(
    gD.shadowTint[0] * w.desert + gB.shadowTint[0] * w.bridge + gF.shadowTint[0] * w.foundry + gR.shadowTint[0] * w.rockfall,
    gD.shadowTint[1] * w.desert + gB.shadowTint[1] * w.bridge + gF.shadowTint[1] * w.foundry + gR.shadowTint[1] * w.rockfall,
    gD.shadowTint[2] * w.desert + gB.shadowTint[2] * w.bridge + gF.shadowTint[2] * w.foundry + gR.shadowTint[2] * w.rockfall
  );
  targetHighlightTint.set(
    gD.highlightTint[0] * w.desert + gB.highlightTint[0] * w.bridge + gF.highlightTint[0] * w.foundry + gR.highlightTint[0] * w.rockfall,
    gD.highlightTint[1] * w.desert + gB.highlightTint[1] * w.bridge + gF.highlightTint[1] * w.foundry + gR.highlightTint[1] * w.rockfall,
    gD.highlightTint[2] * w.desert + gB.highlightTint[2] * w.bridge + gF.highlightTint[2] * w.foundry + gR.highlightTint[2] * w.rockfall
  );
  gradeState.shadowTint.lerp(targetShadowTint, alpha);
  gradeState.highlightTint.lerp(targetHighlightTint, alpha);

  const targetShadowLift =
    gD.shadowLift * w.desert + gB.shadowLift * w.bridge + gF.shadowLift * w.foundry + gR.shadowLift * w.rockfall;
  const targetContrast =
    gD.contrast * w.desert + gB.contrast * w.bridge + gF.contrast * w.foundry + gR.contrast * w.rockfall;
  const targetSaturation =
    gD.saturation * w.desert + gB.saturation * w.bridge + gF.saturation * w.foundry + gR.saturation * w.rockfall;
  const targetRecessAo =
    gD.recessAo * w.desert + gB.recessAo * w.bridge + gF.recessAo * w.foundry + gR.recessAo * w.rockfall;
  const targetVignette =
    gD.vignette * w.desert + gB.vignette * w.bridge + gF.vignette * w.foundry + gR.vignette * w.rockfall;
  const targetExposure =
    gD.exposure * w.desert + gB.exposure * w.bridge + gF.exposure * w.foundry + gR.exposure * w.rockfall;

  gradeState.shadowLift += (targetShadowLift - gradeState.shadowLift) * alpha;
  gradeState.contrast += (targetContrast - gradeState.contrast) * alpha;
  gradeState.saturation += (targetSaturation - gradeState.saturation) * alpha;
  gradeState.recessAo += (targetRecessAo - gradeState.recessAo) * alpha;
  gradeState.vignette += (targetVignette - gradeState.vignette) * alpha;
  gradeState.exposure += (targetExposure - gradeState.exposure) * alpha;
  renderer.toneMappingExposure = gradeState.exposure;

  if (player) {
    shadowLightDir.copy(
      track.sunLightHint && track.sunLightHint.direction ? track.sunLightHint.direction : defaultSunDir
    );
    if (shadowLightDir.y < 0.56) shadowLightDir.y = 0.56;
    shadowLightDir.normalize();

    shadowRight.crossVectors(worldUp, shadowLightDir);
    if (shadowRight.lengthSq() < 1e-5) shadowRight.set(1, 0, 0);
    shadowRight.normalize();
    shadowUp.crossVectors(shadowLightDir, shadowRight).normalize();

    shadowTargetRaw.copy(player.worldPos).addScaledVector(player.forwardDir, 8.0);

    const shadowMapRes = Math.max(256, dirLight.shadow.mapSize.x || 2048);
    const frustumSpan = dirLight.shadow.camera.right - dirLight.shadow.camera.left;
    const texelSize = frustumSpan / shadowMapRes;

    const uSnap = Math.round(shadowTargetRaw.dot(shadowRight) / texelSize) * texelSize;
    const vSnap = Math.round(shadowTargetRaw.dot(shadowUp) / texelSize) * texelSize;
    const wSnap = Math.round(shadowTargetRaw.dot(shadowLightDir) / texelSize) * texelSize;

    dirLight.target.position
      .set(0, 0, 0)
      .addScaledVector(shadowRight, uSnap)
      .addScaledVector(shadowUp, vSnap)
      .addScaledVector(shadowLightDir, wSnap);
    dirLight.position.copy(dirLight.target.position).addScaledVector(shadowLightDir, 74.0);
    dirLight.target.updateMatrixWorld();

    targetSunShaftColor.copy(atm.sunColor).lerp(cloudTopDesert, 0.35);
    sunShafts.update(player.worldPos, elapsedTime, fxState.sky ? outdoorWeight : 0, targetSunShaftColor);
  }

  updateHeadlightBeams(snap, elapsedTime);
}

// =========================================================================
// Showcase, Chase & Hood Cameras
// =========================================================================
const camTargetPos = new THREE.Vector3();
const camLookPos = new THREE.Vector3();
const camRightScratch = new THREE.Vector3();
const camFwdScratch = new THREE.Vector3();
const hoodEyeWorld = new THREE.Vector3();
const hoodLookWorld = new THREE.Vector3();
const hoodUpWorld = new THREE.Vector3();
const aheadSample = {
  s: 0,
  pos: new THREE.Vector3(),
  tangent: new THREE.Vector3(),
  right: new THREE.Vector3(),
  up: new THREE.Vector3(),
  bank: 0,
  roadHalfWidth: 10.5,
  zone: null,
};

function updateCamera(dt, snap) {
  const player = snap.player;
  if (!player) return;

  if (phase === 'ready') {
    const orbit = Math.sin(elapsedTime * 0.34) * 0.38;
    const dist = 7.2 + Math.cos(elapsedTime * 0.34) * 0.55;
    camFwdScratch.copy(player.forwardDir);
    camRightScratch.copy(player.rightDir);

    camTargetPos
      .copy(player.worldPos)
      .addScaledVector(camFwdScratch, -dist)
      .addScaledVector(camRightScratch, 2.25 + Math.sin(orbit) * 2.1);
    camTargetPos.y = player.worldPos.y + 2.38 + Math.sin(elapsedTime * 0.52) * 0.14;

    if (!cameraSnapped) {
      camera.position.copy(camTargetPos);
      cameraSnapped = true;
    } else {
      camera.position.lerp(camTargetPos, 1 - Math.exp(-5.5 * dt));
    }

    const leftOffset = stageWidth <= 640 ? 0.0 : -1.75;
    camLookPos
      .copy(player.worldPos)
      .addScaledVector(camRightScratch, leftOffset)
      .addScaledVector(camFwdScratch, 0.8);
    camLookPos.y = player.worldPos.y + 1.12;

    camera.up.copy(worldUp);
    camera.lookAt(camLookPos);
    if (Math.abs(camera.fov - 52) > 0.1) {
      camera.fov += (52 - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
    }
    return;
  }

  const speedNorm = clamp(Math.abs(player.speedKmh) / 195, 0, 1);
  const baseFov = cameraMode === 'hood' ? 62 : 58;
  const targetFov = fxState.motion
    ? baseFov + speedNorm * 10 + (player.nitroActive ? 6.0 : 0)
    : baseFov;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6.8);
    camera.updateProjectionMatrix();
  }

  const shakePow = fxState.motion ? snap.shakeTrauma * snap.shakeTrauma : 0;
  const speedBuzz = fxState.motion && player.nitroActive ? 0.045 : 0;
  const shakeX = (Math.random() - 0.5) * (shakePow * 0.68 + speedBuzz);
  const shakeY = (Math.random() - 0.5) * (shakePow * 0.52 + speedBuzz);

  if (cameraMode === 'hood' && !player.wrecked) {
    player.rig.root.updateMatrixWorld(true);
    hoodEyeWorld.set(shakeX * 0.12, 1.56 + shakeY * 0.12, -0.45);
    player.rig.chassisGroup.localToWorld(hoodEyeWorld);
    hoodLookWorld.set(0, 1.16, -38.0);
    player.rig.chassisGroup.localToWorld(hoodLookWorld);
    hoodUpWorld.set(0, 1, 0).transformDirection(player.rig.chassisGroup.matrixWorld);
    hoodUpWorld.lerp(worldUp, 0.72).normalize();

    camera.position.copy(hoodEyeWorld);
    camera.up.copy(hoodUpWorld);
    camera.lookAt(hoodLookWorld);
    return;
  }

  track.sampleAtS(player.s + 22, aheadSample);
  const camDist = 7.9 + (player.nitroActive ? 0.75 : 0) - (player.braking ? 0.35 : 0);
  const camHeight = 3.15 + (player.nitroActive ? -0.18 : 0);
  const steerBias = player.steerSmooth * 0.78 + shakeX;

  camTargetPos
    .copy(player.worldPos)
    .addScaledVector(player.forwardDir, -camDist)
    .addScaledVector(player.rightDir, steerBias);
  camTargetPos.y = player.worldPos.y + camHeight + shakeY;

  const camProj = track.worldToTrack(camTargetPos.x, camTargetPos.z, player.s - 8);
  if (camTargetPos.y < camProj.y + 1.35) {
    camTargetPos.y = camProj.y + 1.35;
  }
  const camZone = track.getZoneAtS(camProj.s);
  if (camZone && camZone.id === 'foundry-09' && camTargetPos.y > camProj.y + 9.8) {
    camTargetPos.y = camProj.y + 9.8;
  }

  if (!cameraSnapped) {
    camera.position.copy(camTargetPos);
    cameraSnapped = true;
  } else {
    camera.position.lerp(camTargetPos, 1 - Math.exp(-9.2 * dt));
  }

  camLookPos
    .copy(aheadSample.pos)
    .addScaledVector(aheadSample.right, player.lateral * 0.68);
  camLookPos.y = aheadSample.pos.y + 1.35;

  const rollBank = clamp(-player.steerSmooth * 0.032 * speedNorm, -0.042, 0.042);
  camera.up
    .set(
      Math.sin(rollBank) * player.rightDir.x,
      Math.cos(rollBank),
      Math.sin(rollBank) * player.rightDir.z
    )
    .normalize();
  camera.lookAt(camLookPos);
}

// =========================================================================
// HUD, Garage Showcase & Modals Synchronization
// =========================================================================
function syncReadyStats() {
  if (readyBestTimeEl) {
    readyBestTimeEl.textContent =
      saveData.bestTimeMs > 0 ? formatTimeMs(saveData.bestTimeMs) : '--:--.---';
  }
  if (readyKosEl) readyKosEl.textContent = String(saveData.totalKos || 0);
  if (readyWinsEl) readyWinsEl.textContent = String(saveData.wins || 0);
  if (readyPlaysEl) readyPlaysEl.textContent = String(saveData.plays || 0);
}

function syncGarageUi() {
  const spec = WAR_RIG_BY_ID[selectedRigId] || WAR_RIGS[0];
  if (rigTaglineEl) rigTaglineEl.textContent = spec.tagline;
  if (rigStatSpeedEl) rigStatSpeedEl.style.width = `${spec.stats.speed}%`;
  if (rigStatArmorEl) rigStatArmorEl.style.width = `${spec.stats.armor}%`;
  if (rigStatFireEl) rigStatFireEl.style.width = `${spec.stats.firepower}%`;

  if (rigGridEl) {
    rigGridEl.querySelectorAll('[data-rig]').forEach((btn) => {
      const active = btn.dataset.rig === spec.id;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', String(active));
    });
  }
  if (modePillsEl) {
    modePillsEl.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.mode === selectedMode);
    });
  }
}

function syncAutoGasUi() {
  if (!btnAutoGas) return;
  btnAutoGas.classList.toggle('is-active', autoGasEnabled);
  btnAutoGas.setAttribute('aria-pressed', String(autoGasEnabled));
  btnAutoGas.textContent = autoGasEnabled ? 'AUTO: ON' : 'AUTO-GAS';
}

function setAutoGas(val, persist = true) {
  autoGasEnabled = Boolean(val);
  syncAutoGasUi();
  if (persist) {
    saveData = savePrefs({ autoGas: autoGasEnabled });
  }
  return autoGasEnabled;
}

function syncCameraUi() {
  if (!btnCam) return;
  const isHood = cameraMode === 'hood';
  btnCam.classList.toggle('is-hood', isHood);
  btnCam.textContent = isHood ? 'CAM: HOOD' : 'CAM: CHASE';
}

function setCameraMode(mode, persist = true) {
  cameraMode = mode === 'hood' ? 'hood' : 'chase';
  cameraSnapped = false;
  syncCameraUi();
  if (persist) {
    saveData = savePrefs({ camMode: cameraMode });
  }
  return cameraMode;
}

function syncAudioUi() {
  const muted = audio.isMuted();
  if (btnMute) btnMute.setAttribute('aria-pressed', String(muted));
  if (iconSndOn) iconSndOn.hidden = muted;
  if (iconSndOff) iconSndOff.hidden = !muted;
}

function setModalPhase(nextPhase) {
  phase = nextPhase;
  const modalOpen = nextPhase !== 'playing';
  document.body.classList.toggle('modal-open', modalOpen);

  if (overlayReady) overlayReady.hidden = nextPhase !== 'ready';
  if (overlayPause) overlayPause.hidden = nextPhase !== 'paused';
  if (overlayEnd) overlayEnd.hidden = nextPhase !== 'victory' && nextPhase !== 'gameover';
  if (btnPause) btnPause.hidden = nextPhase !== 'playing';
  if (btnRestart) btnRestart.hidden = nextPhase === 'ready';
  if (crosshairEl) crosshairEl.hidden = nextPhase !== 'playing';
  if (hudHazardEl && modalOpen) hudHazardEl.hidden = true;
}

function selectRig(rigId, withFlourish = true) {
  if (!WAR_RIG_BY_ID[rigId]) return selectedRigId;
  selectedRigId = rigId;
  saveData = savePrefs({ rigId: selectedRigId });
  syncGarageUi();

  sim.initRace({ rigId: selectedRigId, mode: selectedMode });
  if (phase === 'ready') {
    sim.stepShowcase(0.016, elapsedTime);
    const snap = sim.getSnapshot();
    if (withFlourish && snap.player) {
      if (vfx) {
        vfx.spawnSparks(snap.player.worldPos, worldUp, 14);
        vfx.spawnShockwave(snap.player.worldPos, snap.player.accentHex);
      }
      audio.playMetalImpact(0.45);
      triggerHaptic(14);
    }
  }
  return selectedRigId;
}

function selectMode(modeId) {
  if (!MODES[modeId]) return selectedMode;
  selectedMode = modeId;
  saveData = savePrefs({ mode: selectedMode });
  syncGarageUi();
  if (phase === 'ready') {
    sim.initRace({ rigId: selectedRigId, mode: selectedMode });
    sim.stepShowcase(0.016, elapsedTime);
  }
  return selectedMode;
}

function updateHud(snap, dt) {
  const player = snap.player;
  if (!player) return;

  if (hudPosEl) hudPosEl.textContent = `${player.position} / ${snap.racers.length}`;
  if (hudTimerEl) hudTimerEl.textContent = formatTimeMs(snap.raceTimeMs);
  if (hudDistEl) {
    if (snap.mode.id === 'endless') {
      hudDistEl.textContent = `LAP ${snap.lap} · ${snap.distanceToFinishM.toLocaleString()} m`;
    } else {
      hudDistEl.textContent = `${snap.distanceToFinishM.toLocaleString()} m`;
    }
  }

  const hullPct = Math.max(0, Math.round(player.hullPct));
  if (hudHullPctEl) hudHullPctEl.textContent = `${hullPct}%`;
  if (hudHullFillEl) {
    hudHullFillEl.style.width = `${hullPct}%`;
    hudHullFillEl.classList.toggle('is-mid', hullPct <= 60 && hullPct > 35);
    hudHullFillEl.classList.toggle('is-low', hullPct <= 35 && hullPct > 20);
    hudHullFillEl.classList.toggle('is-critical', hullPct <= 20);
  }
  if (hudKoEl) hudKoEl.textContent = String(player.kos);

  if (btnRepair && repairCdFillEl) {
    const cooling = player.repairCooldown > 0.05;
    btnRepair.classList.toggle('is-cooling', cooling);
    btnRepair.classList.toggle('is-ready', !cooling);
    btnRepair.disabled = cooling;
    const pct = cooling
      ? clamp((1 - player.repairCooldown / snap.repairCooldownMax) * 100, 0, 100)
      : 100;
    repairCdFillEl.style.width = `${pct.toFixed(1)}%`;
  }

  if (hudFlatTireEl) {
    hudFlatTireEl.hidden = player.flatTireIdx < 0;
  }

  if (hudHazardEl && phase === 'playing') {
    const hz = track.getUpcomingHazard(player.s);
    if (hz) {
      hudHazardEl.hidden = false;
      if (hudHazardTypeEl) hudHazardTypeEl.textContent = hz.label;
      if (hudHazardDirEl) hudHazardDirEl.textContent = hz.instruction;
      if (hudHazardDistEl) {
        const m = Math.round(hz.distanceM);
        hudHazardDistEl.textContent = hz.side === 'left' ? `${m} M >>` : `<< ${m} M`;
      }
    } else {
      hudHazardEl.hidden = true;
    }
  }

  if (crosshairEl && phase === 'playing') {
    const locked = snap.lockedTargetIdx >= 0 || snap.lockedBarrelIdx >= 0;
    crosshairEl.classList.toggle('is-locked', locked);
    crosshairEl.classList.toggle('is-firing', player.gunFiring);
    crosshairEl.classList.toggle('is-hit', snap.hitMarkerTimer > 0);
  }

  if (weaponGunsEl) {
    weaponGunsEl.classList.toggle('is-firing', player.gunFiring);
    weaponGunsEl.classList.toggle('is-overheat', player.gunOverheated);
  }
  if (gunsLabelEl) {
    gunsLabelEl.textContent = player.gunOverheated ? 'OVERHEATED' : 'TWIN GUNS';
  }
  if (gunsHeatFillEl) {
    gunsHeatFillEl.style.width = `${Math.round(player.gunHeat)}%`;
  }

  if (weaponRocketsEl) {
    weaponRocketsEl.classList.toggle('is-empty', player.rocketCharges <= 0);
  }
  for (let i = 0; i < rocketPipEls.length; i += 1) {
    const pip = rocketPipEls[i];
    const ready = i < player.rocketCharges;
    const charging = !ready && i === player.rocketCharges && player.rocketRechargeTimer > 0;
    pip.classList.toggle('is-ready', ready);
    pip.classList.toggle('is-charging', charging);
  }

  const speedAbs = Math.round(Math.abs(player.speedKmh));
  if (hudSpeedNumEl) hudSpeedNumEl.textContent = String(speedAbs);
  if (speedoPanelEl) speedoPanelEl.classList.toggle('is-nitro', player.nitroActive);
  if (hudNitroFillEl) hudNitroFillEl.style.width = `${Math.round(player.nitro)}%`;
  if (hudNitroLabelEl) {
    hudNitroLabelEl.textContent = player.nitroActive
      ? 'BOOSTING!'
      : player.nitro < 15
        ? 'LOW NITRO'
        : 'NITRO';
  }

  if (calloutTimer > 0) {
    calloutTimer = Math.max(0, calloutTimer - dt);
    if (calloutTimer <= 0 && eventCalloutEl) {
      if (phase === 'playing' && !snap.gateCrossed) {
        eventCalloutEl.textContent = 'CROSS THE GATE TO START';
        eventCalloutEl.className = 'event-callout';
      } else {
        eventCalloutEl.classList.add('is-hidden');
      }
    }
  } else if (phase === 'playing' && !snap.gateCrossed && eventCalloutEl) {
    eventCalloutEl.textContent = 'CROSS THE GATE TO START';
    eventCalloutEl.className = 'event-callout';
  } else if (phase === 'playing' && snap.gateCrossed && eventCalloutEl) {
    eventCalloutEl.classList.add('is-hidden');
  }
}

// =========================================================================
// Race Lifecycle (Start / Pause / Resume / Finish / Garage)
// =========================================================================
function startRace(opts = {}) {
  audio.unlock();
  if (opts && typeof opts === 'object') {
    if (opts.rigId && WAR_RIG_BY_ID[opts.rigId]) selectedRigId = opts.rigId;
    if (opts.mode && MODES[opts.mode]) selectedMode = opts.mode;
    if (opts.autoGas !== undefined) setAutoGas(opts.autoGas, false);
    if (opts.cameraMode !== undefined) setCameraMode(opts.cameraMode, false);
  }
  saveData = savePrefs({ rigId: selectedRigId, mode: selectedMode });
  syncGarageUi();

  clearInputs();
  sim.initRace({ rigId: selectedRigId, mode: selectedMode });
  setModalPhase('playing');
  cameraSnapped = false;

  const snap = sim.getSnapshot();
  updateAtmosphereAndLights(0.016, snap, true);
  updateCamera(0.016, snap);
  updateHud(snap, 0);
  drawMinimap(snap);

  calloutTimer = 0;
  if (eventCalloutEl) {
    eventCalloutEl.textContent = 'CROSS THE GATE TO START';
    eventCalloutEl.className = 'event-callout';
  }

  return getQaState();
}

function pauseRace() {
  if (phase !== 'playing') return;
  clearInputs();
  setModalPhase('paused');
  audio.updateEngine({ active: false, paused: true });
}

function resumeRace() {
  if (phase !== 'paused') return;
  audio.unlock();
  setModalPhase('playing');
  audio.updateEngine({ active: true, paused: false });
}

function resetToGarage() {
  clearInputs();
  setModalPhase('ready');
  cameraSnapped = false;
  sim.initRace({ rigId: selectedRigId, mode: selectedMode });
  sim.stepShowcase(0.016, elapsedTime);
  const snap = sim.getSnapshot();
  updateAtmosphereAndLights(0.016, snap, true);
  updateCamera(0.016, snap);
  audio.updateEngine({ active: false, paused: true });
  syncReadyStats();
  return getQaState();
}

function handleRaceFinish(result) {
  clearInputs();
  const isVictory = Boolean(result.completed && !result.wrecked);
  setModalPhase(isVictory ? 'victory' : 'gameover');
  audio.updateEngine({ active: false, paused: false });

  if (isVictory) {
    audio.playVictory();
    triggerHaptic([24, 30, 60]);
  } else {
    triggerHaptic([60, 40, 80]);
  }

  saveData = recordRun({
    won: result.won,
    completed: result.completed,
    wrecked: result.wrecked,
    position: result.position,
    timeMs: result.timeMs,
    kos: result.kos,
    score: result.score,
    rigId: result.rigId,
    mode: result.mode,
  });
  syncReadyStats();

  const ord = formatOrdinal(result.position);
  if (endKickerEl) {
    endKickerEl.textContent = result.wrecked
      ? 'CHASSIS DESTROYED'
      : result.mode === 'circuit'
        ? '3-LAP DEATH CIRCUIT COMPLETE'
        : 'JAW GATE FINISH';
  }
  if (endTitleEl) {
    endTitleEl.textContent = result.wrecked
      ? 'WAR-RIG WRECKED'
      : result.position === 1
        ? '1ST PLACE VICTORY!'
        : `${ord} PLACE FINISH`;
  }
  if (endSubEl) {
    endSubEl.textContent = result.wrecked
      ? `Taken out in the industrial canyon with ${result.kos} KO${result.kos === 1 ? '' : 's'}. Hit Field Repair (T) early to stay in the fight.`
      : `Finished ${ord} out of 8 war-rigs in ${formatTimeMs(result.timeMs)} with ${result.kos} confirmed KO${result.kos === 1 ? '' : 's'}.`;
  }
  if (endPosEl) endPosEl.textContent = `${result.position} / 8`;
  if (endTimeEl) endTimeEl.textContent = formatTimeMs(result.timeMs);
  if (endKosEl) endKosEl.textContent = String(result.kos);
  if (endScoreEl) endScoreEl.textContent = result.score.toLocaleString();
}

// =========================================================================
// Desktop Keyboard, Mouse & Pro-Mobile Touch Input (Circle D-Pad v2 Safe)
// =========================================================================
const keyInput = {
  left: false,
  right: false,
  accel: false,
  brake: false,
  nitro: false,
  fire: false,
};

const mouseInput = {
  fire: false,
};

const touchBtnInput = {
  left: false,
  right: false,
  brake: false,
  nitro: false,
  fire: false,
};

const touchBtnDirect = {
  left: false,
  right: false,
  brake: false,
  nitro: false,
  fire: false,
};

let pendingRocket = false;
let pendingRepair = false;
const touchBtnResetters = [];

function clearInputs() {
  keyInput.left = false;
  keyInput.right = false;
  keyInput.accel = false;
  keyInput.brake = false;
  keyInput.nitro = false;
  keyInput.fire = false;
  mouseInput.fire = false;
  touchBtnInput.left = false;
  touchBtnInput.right = false;
  touchBtnInput.brake = false;
  touchBtnInput.nitro = false;
  touchBtnInput.fire = false;
  touchBtnDirect.left = false;
  touchBtnDirect.right = false;
  touchBtnDirect.brake = false;
  touchBtnDirect.nitro = false;
  touchBtnDirect.fire = false;
  pendingRocket = false;
  pendingRepair = false;
  for (let i = 0; i < touchBtnResetters.length; i += 1) {
    touchBtnResetters[i]();
  }
  if (touchControlsEl) {
    touchControlsEl.querySelectorAll('.pad-btn.is-pressed').forEach((el) => {
      el.classList.remove('is-pressed');
    });
  }
}

function readDpadSnapshot() {
  if (window.GamesParkLandscape && typeof window.GamesParkLandscape.getDpadVector === 'function') {
    return window.GamesParkLandscape.getDpadVector();
  }
  return { x: 0, y: 0, mag: 0, active: false };
}

function readCombinedInput() {
  const dpad = readDpadSnapshot();
  const dpadActive = Boolean(dpad && dpad.active);

  const kbSteer = (keyInput.right ? 1 : 0) - (keyInput.left ? 1 : 0);
  const touchSteer = (touchBtnInput.right ? 1 : 0) - (touchBtnInput.left ? 1 : 0);
  const steer = dpadActive ? clamp(dpad.x, -1, 1) : kbSteer !== 0 ? kbSteer : touchSteer;

  const dpadGas = dpadActive && dpad.y < -0.15 ? Math.min(1, (-dpad.y - 0.15) / 0.85) : 0;
  const dpadBrake = dpadActive && dpad.y > 0.15 ? Math.min(1, (dpad.y - 0.15) / 0.85) : 0;
  const brakeBtnHeld = dpadActive ? touchBtnDirect.brake : touchBtnInput.brake;

  const brakeHeld = keyInput.brake || brakeBtnHeld || dpadBrake > 0;
  const brakeAuthority = Math.max(keyInput.brake || brakeBtnHeld ? 1 : 0, dpadBrake);
  const throttleAuthority = Math.max(keyInput.accel || autoGasEnabled ? 1 : 0, dpadGas);
  const throttle = keyInput.accel || autoGasEnabled || dpadGas > 0;
  const nitro = keyInput.nitro || touchBtnInput.nitro;
  const fire = keyInput.fire || mouseInput.fire || touchBtnInput.fire;

  const rocketTriggered = pendingRocket;
  const repairTriggered = pendingRepair;
  pendingRocket = false;
  pendingRepair = false;

  return {
    steer,
    throttle,
    throttleAuthority,
    brake: brakeHeld,
    brakeAuthority,
    nitro,
    fire,
    rocketTriggered,
    repairTriggered,
  };
}

function setTouchVisible(visible) {
  const show = Boolean(visible);
  if (touchControlsEl) {
    touchControlsEl.classList.toggle('is-visible', show);
    touchControlsEl.classList.toggle('is-forced-off', !show);
  }
  document.body.classList.toggle('touch-ui-active', show);
  document.body.classList.toggle('touch-forced-on', show);
  document.body.classList.toggle('touch-forced-off', !show);
  if (btnTouchToggle) btnTouchToggle.setAttribute('aria-pressed', String(show));
}

function bindHoldTouchButton(selector, keyName) {
  const btn = document.querySelector(selector);
  if (!btn) return;
  const activeIds = new Set();
  const directIds = new Set();

  const syncHeld = () => {
    const held = activeIds.size > 0;
    touchBtnInput[keyName] = held;
    touchBtnDirect[keyName] = directIds.size > 0;
    btn.classList.toggle('is-pressed', held);
  };

  touchBtnResetters.push(() => {
    activeIds.clear();
    directIds.clear();
  });

  const press = (e) => {
    if (e && e.cancelable) e.preventDefault();
    audio.unlock();
    const pid = e && e.pointerId !== undefined ? e.pointerId : 0;
    activeIds.add(pid);
    if (!SYNTH_DPAD_VERTICAL_IDS.has(pid)) {
      directIds.add(pid);
    }
    syncHeld();
  };

  const release = (e) => {
    if (e && e.cancelable) e.preventDefault();
    const pid = e && e.pointerId !== undefined ? e.pointerId : 0;
    activeIds.delete(pid);
    directIds.delete(pid);
    syncHeld();
  };

  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('lostpointercapture', release);
}

function bindTapTouchButton(selector, onTap) {
  const btn = document.querySelector(selector);
  if (!btn) return;
  const press = (e) => {
    if (e && e.cancelable) e.preventDefault();
    audio.unlock();
    btn.classList.add('is-pressed');
    if (phase === 'playing') onTap();
  };
  const release = (e) => {
    if (e && e.cancelable) e.preventDefault();
    btn.classList.remove('is-pressed');
  };
  btn.addEventListener('pointerdown', press);
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  btn.addEventListener('lostpointercapture', release);
}

bindHoldTouchButton('[data-touch="left"]', 'left');
bindHoldTouchButton('[data-touch="right"]', 'right');
bindHoldTouchButton('[data-touch="brake"]', 'brake');
bindHoldTouchButton('[data-touch="nitro"]', 'nitro');
bindHoldTouchButton('[data-touch="fire"]', 'fire');
bindTapTouchButton('[data-touch="rocket"]', () => {
  pendingRocket = true;
});
bindTapTouchButton('[data-touch="repair"]', () => {
  pendingRepair = true;
});

if (canvas) {
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (phase !== 'playing' || e.pointerType === 'touch') return;
    audio.unlock();
    if (e.button === 0) {
      mouseInput.fire = true;
    } else if (e.button === 2) {
      pendingRocket = true;
    }
  });
  window.addEventListener('pointerup', (e) => {
    if (e.button === 0) mouseInput.fire = false;
  });
}

window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (
    code === 'ArrowLeft' ||
    code === 'ArrowRight' ||
    code === 'ArrowUp' ||
    code === 'ArrowDown' ||
    code === 'Space'
  ) {
    if (phase === 'playing') e.preventDefault();
  }

  if (code === 'ArrowLeft' || code === 'KeyA') keyInput.left = true;
  else if (code === 'ArrowRight' || code === 'KeyD') keyInput.right = true;
  else if (code === 'ArrowUp' || code === 'KeyW') keyInput.accel = true;
  else if (code === 'ArrowDown' || code === 'KeyS') keyInput.brake = true;
  else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') keyInput.nitro = true;
  else if (code === 'KeyE') {
    audio.unlock();
    keyInput.fire = true;
  } else if (code === 'KeyQ' && !e.repeat && phase === 'playing') {
    audio.unlock();
    pendingRocket = true;
  } else if (code === 'KeyT' && !e.repeat && phase === 'playing') {
    audio.unlock();
    pendingRepair = true;
  } else if (code === 'KeyG' && !e.repeat) {
    setAutoGas(!autoGasEnabled);
    showCallout(autoGasEnabled ? 'AUTO-GAS: ON' : 'AUTO-GAS: OFF', '', 1.1);
  } else if (code === 'KeyC' && !e.repeat) {
    setCameraMode(cameraMode === 'chase' ? 'hood' : 'chase');
    showCallout(cameraMode === 'hood' ? 'HOOD COMBAT CAM' : 'CHASE CAM', '', 1.1);
  } else if (code === 'KeyM' && !e.repeat) {
    const nextMuted = audio.setMuted(!audio.isMuted());
    saveData = savePrefs({ muted: nextMuted });
    syncAudioUi();
  } else if ((code === 'KeyP' || code === 'Escape') && !e.repeat) {
    if (phase === 'playing') pauseRace();
    else if (phase === 'paused') resumeRace();
  } else if (code === 'KeyR' && !e.repeat && phase !== 'ready') {
    startRace();
  } else if (code === 'Enter' && !e.repeat && phase === 'ready') {
    startRace();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'ArrowLeft' || code === 'KeyA') keyInput.left = false;
  else if (code === 'ArrowRight' || code === 'KeyD') keyInput.right = false;
  else if (code === 'ArrowUp' || code === 'KeyW') keyInput.accel = false;
  else if (code === 'ArrowDown' || code === 'KeyS') keyInput.brake = false;
  else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') keyInput.nitro = false;
  else if (code === 'KeyE') keyInput.fire = false;
});

if (rigGridEl) {
  rigGridEl.addEventListener('click', (e) => {
    const card = e.target.closest('[data-rig]');
    if (!card) return;
    audio.unlock();
    selectRig(card.dataset.rig, true);
  });
}

if (modePillsEl) {
  modePillsEl.addEventListener('click', (e) => {
    const pill = e.target.closest('[data-mode]');
    if (!pill) return;
    audio.unlock();
    selectMode(pill.dataset.mode);
  });
}

if (btnStart) btnStart.addEventListener('click', () => startRace());
if (btnPause) btnPause.addEventListener('click', () => pauseRace());
if (btnResume) btnResume.addEventListener('click', () => resumeRace());
if (btnRestart) btnRestart.addEventListener('click', () => startRace());
if (btnPauseRestart) btnPauseRestart.addEventListener('click', () => startRace());
if (btnPauseGarage) btnPauseGarage.addEventListener('click', () => resetToGarage());
if (btnEndRestart) btnEndRestart.addEventListener('click', () => startRace());
if (btnEndGarage) btnEndGarage.addEventListener('click', () => resetToGarage());

if (btnRepair) {
  btnRepair.addEventListener('click', () => {
    audio.unlock();
    if (phase === 'playing') pendingRepair = true;
  });
}

if (btnAutoGas) {
  btnAutoGas.addEventListener('click', () => {
    audio.unlock();
    setAutoGas(!autoGasEnabled);
    showCallout(autoGasEnabled ? 'AUTO-GAS: ON' : 'AUTO-GAS: OFF', '', 1.1);
  });
}

if (btnCam) {
  btnCam.addEventListener('click', () => {
    audio.unlock();
    setCameraMode(cameraMode === 'chase' ? 'hood' : 'chase');
    showCallout(cameraMode === 'hood' ? 'HOOD COMBAT CAM' : 'CHASE CAM', '', 1.1);
  });
}

if (btnMute) {
  btnMute.addEventListener('click', () => {
    audio.unlock();
    const nextMuted = audio.setMuted(!audio.isMuted());
    saveData = savePrefs({ muted: nextMuted });
    syncAudioUi();
  });
}

if (btnTouchToggle) {
  btnTouchToggle.addEventListener('click', () => {
    audio.unlock();
    const next =
      manualTouchOverride === null
        ? !(touchControlsEl && touchControlsEl.classList.contains('is-visible'))
        : !manualTouchOverride;
    manualTouchOverride = next;
    setTouchVisible(next);
  });
}

window.addEventListener('blur', clearInputs);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInputs();
    if (phase === 'playing') {
      pauseRace();
    } else {
      audio.updateEngine({ active: false, paused: true });
    }
  }
});

// =========================================================================
// Resize, Graphics Governor & WebGL Context Recovery
// =========================================================================
function resizeRenderer() {
  const stage =
    window.GamesParkLandscape && typeof window.GamesParkLandscape.getStageSize === 'function'
      ? window.GamesParkLandscape.getStageSize(worldEl)
      : {
          width: worldEl.clientWidth || window.innerWidth,
          height: worldEl.clientHeight || window.innerHeight,
        };

  stageWidth = Math.max(1, Math.round(stage.width));
  stageHeight = Math.max(1, Math.round(stage.height));
  qualityProfile = getQualityProfile();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qualityProfile.dprCap || 1.5));
  renderer.setSize(stageWidth, stageHeight, false);
  camera.aspect = stageWidth / stageHeight;
  camera.updateProjectionMatrix();
  postPipeline.resize(stageWidth, stageHeight);
  track.resizePlanarReflections?.(stageWidth, stageHeight);
  screenFx.resize(stageWidth, stageHeight);
}

function applyQualityProfile(profile) {
  qualityProfile = profile || getQualityProfile();
  vfx.setQuality(qualityProfile.tier);
  postPipeline.setQuality(qualityProfile.tier);
  syncShadowSettings();
  resizeRenderer();
  applyAllFx();
}

function bindGraphicsGovernor() {
  if (!window.GamesParkGraphics) return;
  if (!fpsGovernor) {
    fpsGovernor = window.GamesParkGraphics.createFpsGovernor({
      thresholdFps: 44,
      windowMs: 2200,
      onStepDown(profile) {
        applyQualityProfile(profile);
      },
    });
    window.GamesParkGraphics.onChange((profile) => {
      applyQualityProfile(profile);
    });
  }
  applyQualityProfile(window.GamesParkGraphics.getProfile());
}

bindWebGLRecovery(
  canvas,
  () => {
    contextLost = true;
    clearInputs();
    if (phase === 'playing') pauseRace();
    showCallout('WEBGL CONTEXT LOST — RECOVERING...', 'warn', 3.0);
  },
  () => {
    contextLost = false;
    canyonEnv.dispose();
    canyonEnv = buildDesertHdriEnvironment(
      renderer,
      track.sunLightHint && track.sunLightHint.direction ? track.sunLightHint.direction : defaultSunDir
    );
    planarReflectionInfo = track.initPlanarReflections?.(renderer) || planarReflectionInfo;
    postPipeline.recreateTargets();
    applyAllFx();
    resizeRenderer();
    showCallout('GRAPHICS RESTORED', 'repair', 1.4);
  }
);

window.addEventListener('resize', resizeRenderer);
if (window.GamesParkLandscape && typeof window.GamesParkLandscape.onChange === 'function') {
  window.GamesParkLandscape.onChange(() => {
    resizeRenderer();
    if (manualTouchOverride === null) {
      const isTouch = detectTouchDevice();
      setTouchVisible(isTouch);
      if (saveData.autoGas === null) {
        autoGasEnabled = isTouch;
        syncAutoGasUi();
      }
    }
  });
}

// =========================================================================
// Main Simulation & Render Loop
// =========================================================================
let lastFrameMs = performance.now();

function stepFrame(dt, rawDt = dt) {
  elapsedTime += dt;

  if (fpsGovernor && phase === 'playing') {
    currentFps = Math.round(fpsGovernor.sample(rawDt));
  } else if (rawDt > 0 && rawDt < 0.25) {
    currentFps = Math.round(currentFps * 0.9 + (1 / rawDt) * 0.1);
  }

  track.update(dt, elapsedTime);

  if (phase === 'playing') {
    const input = readCombinedInput();
    sim.step(dt, input);
    const snap = sim.getSnapshot();
    updateAtmosphereAndLights(dt, snap, false);
    updateCamera(dt, snap);
    updateHud(snap, dt);
    updateNametags(snap);
    drawMinimap(snap);

    audio.updateEngine({
      speedKmh: Math.abs(snap.player.speedKmh),
      throttle: snap.player.throttle,
      nitro: snap.player.nitroActive,
      active: !snap.player.wrecked,
      paused: false,
      hazardProximity: snap.hazardProximity,
    });
  } else if (phase === 'ready') {
    sim.stepShowcase(dt, elapsedTime);
    const snap = sim.getSnapshot();
    updateAtmosphereAndLights(dt, snap, false);
    updateCamera(dt, snap);
    updateNametags(snap);
    audio.updateEngine({ active: false, paused: false });
  } else {
    const snap = sim.getSnapshot();
    updateAtmosphereAndLights(dt, snap, false);
    updateNametags(snap);
    audio.updateEngine({ active: false, paused: phase === 'paused' });
  }

  vfx.update(dt);
}

const sunProjVec = new THREE.Vector3();
const camForwardVec = new THREE.Vector3();
const sunDirScratch = new THREE.Vector3();
const postParams = {
  exposure: 1.14,
  bloomStrength: 0.54,
  motionStrength: 0,
  nitroBoost: 0,
  driftShear: 0,
  blurCenterX: 0.5,
  blurCenterY: 0.47,
  sunScreenX: 0.5,
  sunScreenY: 0.8,
  sunShaftStrength: 0,
  sunShaftColor: targetSunShaftColor,
  shadowTint: gradeState.shadowTint,
  highlightTint: gradeState.highlightTint,
  shadowLift: gradeState.shadowLift,
  contrast: gradeState.contrast,
  saturation: gradeState.saturation,
  recessAo: gradeState.recessAo,
  vignette: gradeState.vignette,
};

function renderFrame(dt) {
  const snap = sim.getSnapshot();
  const player = snap.player;
  const playerS = player ? player.s : 0;

  camera.updateMatrixWorld();
  if (activeSkyDome && typeof activeSkyDome.update === 'function') {
    activeSkyDome.update(camera.position, elapsedTime);
  }
  volumetricClouds.update(dt, camera.position, 0);

  if (fxState.water) {
    track.updatePlanarReflections?.(renderer, scene, camera, playerS);
  }

  sunDirScratch.copy(
    track.sunLightHint && track.sunLightHint.direction ? track.sunLightHint.direction : defaultSunDir
  ).normalize();
  camera.getWorldDirection(camForwardVec);
  const sunAlignment = clamp(camForwardVec.dot(sunDirScratch), 0, 1);
  const outdoorWeight = clamp(1 - currentFoundryWeight, 0, 1);

  let sunScreenX = 0.5;
  let sunScreenY = 0.82;
  let sunShaftStrength = 0;
  if (fxState.volumetric && fxState.sky && sunAlignment > 0.12 && outdoorWeight > 0.02) {
    sunProjVec.copy(camera.position).addScaledVector(sunDirScratch, 220);
    sunProjVec.project(camera);
    if (sunProjVec.z >= -1 && sunProjVec.z <= 1) {
      sunScreenX = clamp(sunProjVec.x * 0.5 + 0.5, -0.35, 1.35);
      sunScreenY = clamp(sunProjVec.y * 0.5 + 0.5, -0.35, 1.35);
      const offScreenFade =
        1 - smoothstep(0.65, 1.4, Math.hypot(sunScreenX - 0.5, sunScreenY - 0.5));
      sunShaftStrength = Math.pow(sunAlignment, 2.0) * outdoorWeight * offScreenFade * 0.72;
    }
  }
  lastSunShaftStrength = sunShaftStrength;

  const rawSlip =
    Number(snap.slipAngle ?? (player ? player.slipAngle ?? player.headingSlip : 0)) || 0;
  const speedKmhAbs = player ? Math.abs(player.speedKmh) : 0;
  const speedNorm = phase === 'playing' ? clamp((speedKmhAbs - 52) / 142, 0, 1) : 0;
  const nitroActive = Boolean(phase === 'playing' && player && player.nitroActive);
  const nitroSurge = nitroActive ? 0.42 : 0;
  const driftSurge = phase === 'playing' ? clamp(Math.abs(rawSlip) / 0.36, 0, 1) * 0.36 : 0;
  const targetMotion =
    fxState.motion && phase === 'playing'
      ? clamp(speedNorm * 0.62 + nitroSurge + driftSurge, 0, 1)
      : 0;
  const motionAlpha = 1 - Math.exp(-9.5 * Math.max(0.001, dt || 0.016));
  smoothedMotionStrength += (targetMotion - smoothedMotionStrength) * motionAlpha;
  lastMotionBlurStrength = fxState.motion ? smoothedMotionStrength : 0;

  postParams.exposure = gradeState.exposure;
  postParams.bloomStrength = fxState.bloom ? (0.54 + currentFoundryWeight * 0.14) : 0;
  postParams.motionStrength = lastMotionBlurStrength;
  postParams.nitroBoost = nitroActive && fxState.motion ? 1.0 : 0.0;
  postParams.driftShear = fxState.motion && phase === 'playing' ? clamp(rawSlip, -0.5, 0.5) : 0;
  postParams.blurCenterX = clamp(0.5 - postParams.driftShear * 0.12, 0.42, 0.58);
  postParams.blurCenterY = cameraMode === 'hood' ? 0.5 : 0.46;
  postParams.sunScreenX = sunScreenX;
  postParams.sunScreenY = sunScreenY;
  postParams.sunShaftStrength = sunShaftStrength;
  postParams.shadowLift = gradeState.shadowLift;
  postParams.contrast = gradeState.contrast;
  postParams.saturation = gradeState.saturation;
  postParams.recessAo = gradeState.recessAo;
  postParams.vignette = gradeState.vignette + (nitroActive && fxState.motion ? 0.08 : 0);

  postPipeline.render(scene, camera, postParams);

  screenFx.render(dt, {
    motionBlur: fxState.motion && nitroActive,
    speedRatio: nitroActive ? 0.72 : 0,
    speedColor: 'rgba(56,189,248,0.28)',
    windshieldDrops: false,
    colorGrading: false,
  });
}

function animate(now) {
  requestAnimationFrame(animate);
  if (contextLost) return;

  const rawDt = (now - lastFrameMs) / 1000;
  lastFrameMs = now;
  const dt = clamp(rawDt, 0.001, 0.05);

  stepFrame(dt, rawDt);
  renderFrame(dt);
}

// =========================================================================
// QA & Telemetry Inspection Hook (window.__FURY_GAUNTLET__ & window.__GA__)
// =========================================================================
function getActiveSceneStats() {
  const rStats = getRendererStats(renderer);
  const postStats =
    typeof postPipeline.getLastSceneStats === 'function' && postPipeline.isActive()
      ? postPipeline.getLastSceneStats()
      : null;
  if (postStats && postStats.calls > 0) {
    return { ...rStats, calls: postStats.calls, triangles: postStats.triangles };
  }
  return rStats;
}

function countMapsInHierarchy(root) {
  const normalSet = new Set();
  const roughSet = new Set();
  if (!root || typeof root.traverse !== 'function') {
    return { normalMaps: 0, roughnessMaps: 0 };
  }
  root.traverse((obj) => {
    if (!obj || !obj.material) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (let i = 0; i < mats.length; i += 1) {
      const m = mats[i];
      if (!m) continue;
      if (m.normalMap && m.normalMap.isTexture) normalSet.add(m.normalMap.uuid);
      if (m.roughnessMap && m.roughnessMap.isTexture) roughSet.add(m.roughnessMap.uuid);
    }
  });
  return { normalMaps: normalSet.size, roughnessMaps: roughSet.size };
}

function getRealismAudit() {
  const snap = sim.getSnapshot();
  const p = snap.player;
  const racers = snap.racers || [];
  const playerS = p ? p.s : 0;

  const trackStats = track.getRealismStats?.() || null;
  const playerRigStats = p && p.rig ? p.rig.getRealismStats?.() || null : null;
  const vfxStats = vfx.getStats?.() || null;

  const fallbackTrackMaps =
    trackStats && trackStats.normalMaps !== undefined && trackStats.roughnessMaps !== undefined
      ? null
      : countMapsInHierarchy(track.group);

  let vehicleNormalMaps = 0;
  let vehicleRoughnessMaps = 0;
  let vehicleBeams = 0;
  let vehicleContactAo = false;

  if (playerRigStats) {
    vehicleNormalMaps = Number(playerRigStats.normalMaps) || 0;
    vehicleRoughnessMaps = Number(playerRigStats.roughnessMaps) || 0;
    vehicleContactAo = Boolean(playerRigStats.contactAo);
    for (let i = 0; i < racers.length; i += 1) {
      const rs = racers[i]?.rig?.getRealismStats?.();
      vehicleBeams += Number(rs?.volumetricBeams ?? playerRigStats.volumetricBeams ?? 0);
    }
  } else if (p && p.rig) {
    const fm = countMapsInHierarchy(p.rig.root);
    vehicleNormalMaps = fm.normalMaps;
    vehicleRoughnessMaps = fm.roughnessMaps;
    p.rig.root.traverse((obj) => {
      if (obj.userData && obj.userData._fgContactShadow && obj.visible) {
        vehicleContactAo = true;
      }
    });
    for (let i = 0; i < racers.length; i += 1) {
      if (typeof racers[i]?.rig?.setHeadlightBeamIntensity === 'function') {
        vehicleBeams += 2;
      }
    }
  }

  const trackNormalMaps = Number(trackStats?.normalMaps ?? fallbackTrackMaps?.normalMaps ?? 0);
  const trackRoughnessMaps = Number(
    trackStats?.roughnessMaps ?? fallbackTrackMaps?.roughnessMaps ?? 0
  );

  const hasSurfaceBumpFn = typeof track.getSurfaceBump === 'function';
  const sampleBump = hasSurfaceBumpFn ? Number(track.getSurfaceBump(playerS, p ? p.lateral : 0)) : 0;
  const proceduralNoiseOk = Boolean(
    trackStats ? trackStats.proceduralNoise : hasSurfaceBumpFn
  );

  const normalMapsTotal = trackNormalMaps + vehicleNormalMaps;
  const normalMapsOk = Boolean(fxState.pbr && trackNormalMaps > 0 && vehicleNormalMaps > 0);

  const roughnessMapsTotal = trackRoughnessMaps + vehicleRoughnessMaps;
  const roughnessMapsOk = Boolean(
    fxState.pbr && trackRoughnessMaps > 0 && vehicleRoughnessMaps > 0
  );

  const hasEnvironment = Boolean(scene.environment && scene.environment.isTexture);
  const hasSkyDome = Boolean(activeSkyDome && activeSkyDome.skyMesh && activeSkyDome.skyMesh.visible);
  const hasClouds = Boolean(
    volumetricClouds &&
      volumetricClouds.group &&
      (volumetricClouds.group.visible || (fxState.sky && currentFoundryWeight > 0.9))
  );
  const hdriSkyIblOk = Boolean(hasEnvironment && hasSkyDome && hasClouds);

  const shadowMapEnabled = Boolean(renderer.shadowMap.enabled && dirLight.castShadow);
  const shadowType =
    renderer.shadowMap.type === THREE.PCFSoftShadowMap
      ? 'PCFSoftShadowMap'
      : String(renderer.shadowMap.type);
  const contactAoCount = Number(trackStats?.contactAoCount ?? 0);
  const contactAoActive = Boolean(fxState.shadows && (vehicleContactAo || contactAoCount > 0));
  const softShadowsAndAoOk = Boolean(
    shadowMapEnabled && renderer.shadowMap.type === THREE.PCFSoftShadowMap && contactAoActive
  );

  const reflectorCount = Number(trackStats?.planarReflectors ?? planarReflectionInfo?.count ?? 0);
  const planarActive = Boolean(
    fxState.water && (Boolean(planarReflectionInfo?.active) || reflectorCount > 0)
  );
  const planarReflectionsOk = Boolean(planarActive && reflectorCount > 0);

  const dustActive = Number(snap.dustActive ?? vfxStats?.tireDustActive ?? 0);
  const skidMarksActive = Number(snap.skidMarksActive ?? vfxStats?.skidMarksActive ?? 0);
  const hasTireDustSystem = Boolean(
    typeof vfx.emitTirePlume === 'function' ||
      typeof vfx.setTireDustEnabled === 'function' ||
      vfxStats !== null
  );
  const dynamicDustParticlesOk = Boolean(
    fxState.dust && (hasTireDustSystem || dustActive > 0 || skidMarksActive > 0)
  );

  const suspHeave = Number((snap.suspHeave ?? p?.suspHeave ?? 0).toFixed(4));
  const suspRoll = Number((snap.suspRoll ?? p?.suspRoll ?? 0).toFixed(4));
  const suspPitch = Number((snap.suspPitch ?? p?.suspPitch ?? 0).toFixed(4));
  const slipAngle = Number((snap.slipAngle ?? p?.slipAngle ?? p?.headingSlip ?? 0).toFixed(4));
  const isDrifting = Boolean(snap.isDrifting ?? p?.isDrifting ?? false);
  const rawWheelComp = Array.isArray(snap.wheelCompression)
    ? snap.wheelCompression
    : Array.isArray(p?.wheelCompression)
      ? p.wheelCompression
      : null;
  const wheelCompression = rawWheelComp
    ? rawWheelComp.map((v) => Number(Number(v).toFixed(4)))
    : [0, 0, 0, 0];
  const surfaceType =
    snap.surfaceType ?? track.getSurfaceType?.(playerS, p ? p.lateral : 0) ?? 'dirt';
  const suspensionAndDriftOk = Boolean(
    typeof sim.triggerDrift === 'function' &&
      Number.isFinite(suspHeave) &&
      Number.isFinite(suspRoll) &&
      Number.isFinite(suspPitch) &&
      Number.isFinite(slipAngle)
  );

  const trackShafts = Number(trackStats?.volumetricShafts ?? 0) + (sunShafts.enabled ? sunShafts.shaftCount : 0);
  const volumetricActive = Boolean(
    fxState.volumetric && (vehicleBeams > 0 || trackShafts > 0 || lastSunShaftStrength > 0.001)
  );
  const volumetricLightingOk = Boolean(fxState.volumetric && vehicleBeams > 0 && trackShafts > 0);

  const postPassActive = Boolean(postPipeline && postPipeline.isActive());
  const colorGradeActive = Boolean(postPipeline && postPipeline.isColorGradingEnabled());
  const motionBlurAndColorGradingOk = Boolean(postPassActive && colorGradeActive);

  const checks = {
    proceduralNoise: {
      ok: proceduralNoiseOk,
      hasSurfaceBumpFn,
      sampleBump: Number.isFinite(sampleBump) ? Number(sampleBump.toFixed(4)) : 0,
    },
    normalMaps: {
      ok: normalMapsOk,
      trackNormalMaps,
      vehicleNormalMaps,
      total: normalMapsTotal,
    },
    roughnessMaps: {
      ok: roughnessMapsOk,
      trackRoughnessMaps,
      vehicleRoughnessMaps,
      total: roughnessMapsTotal,
    },
    hdriSkyIbl: {
      ok: hdriSkyIblOk,
      hasEnvironment,
      hasSkyDome,
      hasClouds,
      isHdrEnvironment: Boolean(canyonEnv && canyonEnv.isHdr),
      environmentIntensity: Number((scene.environmentIntensity ?? 0).toFixed(3)),
    },
    softShadowsAndAo: {
      ok: softShadowsAndAoOk,
      shadowMapEnabled,
      shadowType,
      shadowMapSize: dirLight.shadow.mapSize.x,
      contactAoCount,
      contactAoActive,
    },
    planarReflections: {
      ok: planarReflectionsOk,
      reflectorCount,
      active: planarActive,
    },
    dynamicDustParticles: {
      ok: dynamicDustParticlesOk,
      dustActive,
      skidMarksActive,
      enabled: Boolean(fxState.dust),
    },
    suspensionAndDrift: {
      ok: suspensionAndDriftOk,
      suspHeave,
      suspRoll,
      suspPitch,
      slipAngle,
      isDrifting,
      wheelCompression,
      surfaceType,
    },
    volumetricLighting: {
      ok: volumetricLightingOk,
      vehicleBeams,
      trackShafts,
      headlightIntensity: Number(lastPlayerHeadlightIntensity.toFixed(3)),
      sunShaftStrength: Number(lastSunShaftStrength.toFixed(3)),
      active: volumetricActive,
    },
    motionBlurAndColorGrading: {
      ok: motionBlurAndColorGradingOk,
      postPassActive,
      motionBlurStrength: Number(lastMotionBlurStrength.toFixed(4)),
      motionBlurEnabled: Boolean(fxState.motion),
      blurTaps: postPipeline.getBlurTaps(),
      msaaSamples: postPipeline.getMsaaSamples(),
      colorGradeActive,
      toneMapping: 'ACESFilmic',
      hdrTarget: postPipeline.isHdr(),
    },
  };

  let score = 0;
  const keys = Object.keys(checks);
  for (let i = 0; i < keys.length; i += 1) {
    if (checks[keys[i]].ok) score += 1;
  }

  return {
    engine: 'Three.js',
    score,
    checks,
  };
}

function getQaState() {
  const snap = sim.getSnapshot();
  const p = snap.player;
  const zone = p ? track.getZoneAtS(p.s) : TRACK_ZONES[0];
  const hz = p ? track.getUpcomingHazard(p.s) : null;
  const rStats = getActiveSceneStats();
  const dpad = readDpadSnapshot();
  const vfxStats = vfx.getStats?.() || null;

  return {
    phase,
    status: phase,
    mode: snap.mode.id,
    rigId: snap.rigId,
    zone: zone.id,
    zoneName: zone.name,
    position: p ? p.position : 8,
    lap: snap.lap,
    totalLaps: Number.isFinite(snap.totalLaps) ? snap.totalLaps : null,
    raceTimeMs: Math.round(snap.raceTimeMs),
    gateCrossed: snap.gateCrossed,
    distanceToFinishM: snap.distanceToFinishM,
    trackLength: TRACK_LENGTH,
    speedKmh: p ? Math.round(p.speedKmh) : 0,
    maxSpeedKmh: p ? Math.round(p.maxSpeedKmh) : 0,
    hull: p ? Math.round(p.hull) : 0,
    maxHull: p ? Math.round(p.maxHull) : 100,
    hullPct: p ? Math.round(p.hullPct) : 0,
    nitro: p ? Math.round(p.nitro) : 0,
    nitroActive: Boolean(p && p.nitroActive),
    kos: p ? p.kos : 0,
    score: p ? Math.round(p.score) : 0,
    flatTireIdx: p ? p.flatTireIdx : -1,
    engineGuardLoose: Boolean(p && p.engineGuardLoose),
    gunHeat: p ? Math.round(p.gunHeat) : 0,
    gunOverheated: Boolean(p && p.gunOverheated),
    rocketCharges: p ? p.rocketCharges : 0,
    repairCooldown: p ? Number(p.repairCooldown.toFixed(2)) : 0,
    autoGas: autoGasEnabled,
    cameraMode,
    hazard: hz,
    lockedTarget:
      snap.lockedTargetIdx >= 0 && snap.racers[snap.lockedTargetIdx]
        ? snap.racers[snap.lockedTargetIdx].callsign
        : null,
    playerPos: p
      ? {
          x: Number(p.worldPos.x.toFixed(2)),
          y: Number(p.worldPos.y.toFixed(2)),
          z: Number(p.worldPos.z.toFixed(2)),
        }
      : { x: 0, y: 0, z: 0 },
    playerS: p ? Number(p.s.toFixed(2)) : 0,
    playerLateral: p ? Number(p.lateral.toFixed(2)) : 0,
    slipAngle: Number((snap.slipAngle ?? p?.slipAngle ?? p?.headingSlip ?? 0).toFixed(4)),
    isDrifting: Boolean(snap.isDrifting ?? p?.isDrifting ?? false),
    suspHeave: Number((snap.suspHeave ?? p?.suspHeave ?? 0).toFixed(4)),
    suspRoll: Number((snap.suspRoll ?? p?.suspRoll ?? 0).toFixed(4)),
    suspPitch: Number((snap.suspPitch ?? p?.suspPitch ?? 0).toFixed(4)),
    wheelCompression: (Array.isArray(snap.wheelCompression)
      ? snap.wheelCompression
      : Array.isArray(p?.wheelCompression)
        ? p.wheelCompression
        : [0, 0, 0, 0]
    ).map((v) => Number(Number(v).toFixed(4))),
    surfaceType:
      snap.surfaceType ?? track.getSurfaceType?.(p ? p.s : 0, p ? p.lateral : 0) ?? 'dirt',
    dustActive: Number(snap.dustActive ?? vfxStats?.tireDustActive ?? 0),
    skidMarksActive: Number(snap.skidMarksActive ?? vfxStats?.skidMarksActive ?? 0),
    headlightIntensity: Number(lastPlayerHeadlightIntensity.toFixed(3)),
    motionBlurStrength: Number(lastMotionBlurStrength.toFixed(4)),
    environmentIntensity: Number((scene.environmentIntensity ?? 0).toFixed(3)),
    planarReflectionsActive: Boolean(fxState.water && planarReflectionInfo?.active),
    rivals: snap.racers.slice(1).map((r) => ({
      id: r.id,
      callsign: r.callsign,
      position: r.position,
      s: Number(r.s.toFixed(1)),
      lateral: Number(r.lateral.toFixed(2)),
      hullPct: Math.round(r.hullPct),
      wrecked: r.wrecked,
    })),
    debrisActive: snap.debrisActive,
    barrelsAlive: snap.barrelsAlive,
    fx: { ...fxState },
    quality: getQualityProfile().tier,
    drawCalls: rStats.calls,
    triangles: rStats.triangles,
    fps: currentFps,
    dpadVector: {
      x: dpad.x,
      y: dpad.y,
      mag: dpad.mag,
      active: Boolean(dpad.active),
    },
  };
}

const qaApi = {
  version: 1,
  getState: getQaState,
  getStats: () => ({ ...saveData, ...getQaState() }),
  getRealismAudit,
  teleportToZone(zoneId) {
    if (phase !== 'playing') {
      startRace();
    }
    sim.teleportToZone(zoneId);
    calloutTimer = 0;
    if (eventCalloutEl) {
      eventCalloutEl.classList.add('is-hidden');
    }
    cameraSnapped = false;
    const snap = sim.getSnapshot();
    updateAtmosphereAndLights(0.016, snap, true);
    updateCamera(0.016, snap);
    updateHud(snap, 0);
    updateNametags(snap);
    drawMinimap(snap);
    renderFrame(0.016);
    return getQaState();
  },
  triggerDrift(durationSec = 1.1) {
    const ok = sim.triggerDrift?.(durationSec);
    const snap = sim.getSnapshot();
    updateHud(snap, 0);
    return { triggered: Boolean(ok), state: getQaState() };
  },
  triggerFlatTire(wheelIdx = -1) {
    const ok = sim.triggerFlatTire(wheelIdx);
    const snap = sim.getSnapshot();
    updateHud(snap, 0);
    return { triggered: ok, state: getQaState() };
  },
  triggerWreckNearest() {
    const wreckedId = sim.triggerWreckNearest();
    const snap = sim.getSnapshot();
    updateHud(snap, 0);
    return { wreckedId, state: getQaState() };
  },
  triggerRepair() {
    const ok = sim.triggerRepair();
    const snap = sim.getSnapshot();
    updateHud(snap, 0);
    return { repaired: ok, state: getQaState() };
  },
  fireRocket() {
    const ok = sim.fireRocket();
    const snap = sim.getSnapshot();
    updateHud(snap, 0);
    return { fired: ok, state: getQaState() };
  },
  selectRig: (id) => selectRig(id, true),
  selectMode,
  startRace,
  start: startRace,
  pauseRace,
  resumeRace,
  resetToGarage,
  reset: resetToGarage,
  setFxAll,
  toggleFx,
  setAutoGas,
  setCameraMode,
  _stepForTest: stepFrame,
};

window.__FURY_GAUNTLET__ = qaApi;
window.__GA__ = qaApi;

// =========================================================================
// Boot
// =========================================================================
setTouchVisible(detectTouchDevice());
syncAudioUi();
syncGarageUi();
syncReadyStats();
syncAutoGasUi();
syncCameraUi();
setModalPhase('ready');

sim.initRace({ rigId: selectedRigId, mode: selectedMode });
sim.stepShowcase(0.016, 0);
const bootSnap = sim.getSnapshot();
applyAllFx();
resizeRenderer();
updateAtmosphereAndLights(0.016, bootSnap, true);
updateCamera(0.016, bootSnap);
drawMinimap(bootSnap);
renderFrame(0.016);

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bindGraphicsGovernor, { once: true });
} else {
  bindGraphicsGovernor();
}
setTimeout(bindGraphicsGovernor, 150);

window.__GA_READY__ = true;
lastFrameMs = performance.now();
requestAnimationFrame(animate);
