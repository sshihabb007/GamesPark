// Alto's Adventure: Alpine Rush — Procedural Alpine Terrain & Downhill Physics Engine

export const FIXED_DT = 1 / 60;
const SEG_WIDTH = 130;
const GRAVITY = 1280;
const BASE_SPEED = 355;
const MAX_SPEED = 740;
const BOOST_SPEED_ADD = 205;
const JUMP_IMPULSE = 545;
const BACKFLIP_RATE = 6.35; // rad/s counter-clockwise

// 5 Continuous Time-of-Day & Weather Phases
export const WEATHER_PHASES = [
  { id: 'noon', name: 'GLACIAL NOON', storm: 0.12, snowCount: 65, windX: -55, lampGlow: 0.05 },
  { id: 'sunset', name: 'AMBER SUNSET', storm: 0.15, snowCount: 55, windX: -65, lampGlow: 0.72 },
  { id: 'night', name: 'STARRY NIGHT', storm: 0.18, snowCount: 75, windX: -50, lampGlow: 1.0 },
  { id: 'storm', name: 'SNOWSTORM', storm: 1.0, snowCount: 185, windX: -290, lampGlow: 0.85 },
  { id: 'dawn', name: 'ALPINE DAWN', storm: 0.1, snowCount: 50, windX: -45, lampGlow: 0.25 },
];

function mulberry32(seed) {
  let a = (seed >>> 0) || 1337;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function normalizeAngle(a) {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return r;
}

export function createGameState({ seed = 4071, demo = true } = {}) {
  const rng = mulberry32(seed);
  const state = {
    seed,
    rng,
    demo,
    status: 'playing', // 'playing' | 'ended'
    cause: '',
    elapsedSec: 0,
    score: 0,
    distanceM: 0,
    coins: 0,
    coinStreak: 0,
    coinStreakTimer: 0,
    llamasRescued: 0,
    flipsLanded: 0,
    grindsDone: 0,
    chasmJumps: 0,
    bestCombo: 0,
    stage: 1, // time-of-day cycle count (1+)
    cleared: false,
    phaseFloat: 0.0, // continuous index across WEATHER_PHASES (wraps 0..5)
    phaseIndex: 0,
    phaseName: WEATHER_PHASES[0].name,
    stormIntensity: 0.12,
    lightningFlash: 0,
    shakeTimer: 0,
    shakeMag: 0,

    // Terrain control points
    points: [],
    nextPointX: -SEG_WIDTH * 3,
    lastPointY: 220,
    terrainPhase: 0,
    nextFeatureX: 520,

    // World props & interactive features
    chasms: [],       // { startX, endX, jumped }
    buntings: [],     // { x1, y1, x2, y2, sag, flags, towerLeft, towerRight, groundY1, groundY2 }
    buildings: [],    // { x, y, w, h, roofSlope, type, windows, grinded }
    boulders: [],     // { x, y, r, smashed }
    llamas: [],       // { x, y, vx, vy, phase, rescued, jumpCd, color }
    coinItems: [],    // { x, y, r, collected, isFeather }
    pines: [],        // { x, y, h, w, shade, layer }
    particles: [],    // snow spray, grind sparks, rock shards, golden bursts
    popups: [],       // { x, y, vy, text, color, life, maxLife }

    // Camera
    camera: { x: 0, y: 120, zoom: 1 },

    // Rider (Alto)
    rider: {
      x: 0,
      y: 200,
      vx: BASE_SPEED,
      vy: 0,
      angle: 0.32,
      angVel: 0,
      onGround: true,
      coyoteTimer: 0,
      jumpBuffer: 0,
      airTime: 0,
      flipAccum: 0,
      flipping: false,
      tucking: false,
      currentFlips: 0,
      grinding: null, // { type: 'bunting'|'roof', ref, progress, tickTimer }
      boostTimer: 0,
      boostEnergy: 0.25, // 0..1 feather meter
      invulnTimer: 0,
      scarfNodes: [],
      wipedOut: false,
      wipeTimer: 0,
      prevHold: false,
    },

    // Active trick combo chain
    combo: {
      points: 0,
      mult: 0,
      labels: [],
      lastLabel: '',
      displayTimer: 0,
    },
  };

  // Seed initial smooth downhill terrain
  for (let i = 0; i < 42; i++) {
    extendTerrain(state);
  }

  // Place rider cleanly on terrain at x = 0
  const startSurf = sampleTerrain(state, 0);
  state.rider.x = 0;
  state.rider.y = startSurf.y;
  state.rider.angle = startSurf.angle;
  state.rider.vx = BASE_SPEED + 30;
  state.rider.vy = Math.sin(startSurf.angle) * state.rider.vx;
  state.camera.x = -120;
  state.camera.y = startSurf.y - 120;

  // Initialize flowing 14-node scarf
  for (let i = 0; i < 14; i++) {
    state.rider.scarfNodes.push({ x: -i * 6, y: startSurf.y - 26 });
  }

  // Spawn an immediately visible scenic bunting + llama ahead so frame 1 looks iconic!
  spawnOpeningVista(state);

  return state;
}

function spawnOpeningVista(state) {
  // Pine trees around opening slope
  for (let px = -220; px < 920; px += 95) {
    if (isOverChasm(state, px)) continue;
    const s = sampleTerrain(state, px);
    state.pines.push({
      x: px + (state.rng() - 0.5) * 30,
      y: s.y + 6,
      h: 72 + state.rng() * 76,
      w: 28 + state.rng() * 24,
      shade: state.rng(),
      layer: state.rng() < 0.35 ? 'fg' : 'bg',
    });
  }

  // Iconic alpine tower + colorful bunting rope visible early!
  const bx1 = 300;
  const bx2 = 760;
  const s1 = sampleTerrain(state, bx1);
  const s2 = sampleTerrain(state, bx2);
  addBuntingSet(state, bx1, s1.y - 118, bx2, s2.y - 118, s1.y, s2.y);

  // Coin arc along the bunting
  for (let i = 0; i < 6; i++) {
    const t = (i + 1) / 7;
    const cx = bx1 + (bx2 - bx1) * t;
    const cy = buntingYAt(bx1, s1.y - 118, bx2, s2.y - 118, 34, cx) - 24;
    state.coinItems.push({ x: cx, y: cy, r: 10, collected: false, isFeather: i === 5 });
  }

  // Runaway llama bounding ahead
  const lx = 580;
  const ls = sampleTerrain(state, lx);
  state.llamas.push({
    x: lx,
    y: ls.y,
    vx: 195,
    vy: 0,
    phase: 0.4,
    rescued: false,
    jumpCd: 1.2,
    color: '#dcd6ce',
  });

  state.nextFeatureX = 960;
}

function extendTerrain(state) {
  const x = state.nextPointX;
  let y = state.lastPointY;

  if (state.points.length > 0) {
    // Natural alpine downhill drop + rolling sinusoidal undulations
    state.terrainPhase += 0.38 + state.rng() * 0.24;
    const baseDrop = 36 + Math.min(18, Math.max(0, state.distanceM * 0.005));
    const wave = Math.sin(state.terrainPhase) * 28 + Math.cos(state.terrainPhase * 0.47) * 18;
    // Occasional big jump crest followed by sweeping drop
    const crest = (state.points.length > 10 && state.points.length % 13 === 0) ? -34 : 0;
    const dy = clamp(baseDrop + wave + crest, 8, 92);
    y += dy;
  }

  state.points.push({ x, y });
  state.lastPointY = y;
  state.nextPointX += SEG_WIDTH;
}

export function isOverChasm(state, x) {
  for (let i = 0; i < state.chasms.length; i++) {
    const c = state.chasms[i];
    if (x > c.startX && x < c.endX) return c;
  }
  return null;
}

export function sampleTerrain(state, x) {
  const pts = state.points;
  if (pts.length < 2) return { y: 220, dy: 0.3, angle: 0.29 };
  const idx = clamp(Math.floor((x - pts[0].x) / SEG_WIDTH), 0, pts.length - 2);
  const p0 = pts[Math.max(0, idx - 1)];
  const p1 = pts[idx];
  const p2 = pts[idx + 1];
  const p3 = pts[Math.min(pts.length - 1, idx + 2)];
  const t = clamp((x - p1.x) / SEG_WIDTH, 0, 1);

  // Smooth Catmull-Rom spline interpolation
  const t2 = t * t;
  const t3 = t2 * t;
  const y = 0.5 * (
    (2 * p1.y) +
    (-p0.y + p2.y) * t +
    (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
    (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3
  );
  const dyDt = 0.5 * (
    (-p0.y + p2.y) +
    2 * (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t +
    3 * (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t2
  );
  const dy = dyDt / SEG_WIDTH;
  return { y, dy, angle: Math.atan(dy) };
}

export function buntingYAt(x1, y1, x2, y2, sag, x) {
  const t = clamp((x - x1) / Math.max(1, x2 - x1), 0, 1);
  return y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * sag;
}

function addBuntingSet(state, x1, y1, x2, y2, groundY1, groundY2) {
  const palette = ['#d64550', '#eab308', '#38bdf8', '#22c55e', '#a855f7', '#f97316'];
  const count = Math.max(8, Math.floor((x2 - x1) / 36));
  const flags = [];
  for (let i = 1; i < count; i++) {
    const t = i / count;
    flags.push({ t, color: palette[i % palette.length], sway: i * 0.7 });
  }
  state.buntings.push({
    x1, y1, x2, y2,
    sag: 30 + state.rng() * 14,
    flags,
    groundY1,
    groundY2,
    towerLeft: true,
    towerRight: true,
  });
}

function populateAhead(state) {
  const horizonX = state.rider.x + 2500;
  while (state.nextPointX < horizonX + 500) {
    extendTerrain(state);
  }

  while (state.nextFeatureX < horizonX) {
    const fx = state.nextFeatureX;
    const roll = state.rng();

    // Scatter scenic pine trees along segment
    for (let px = fx - 120; px < fx + 360; px += 75 + state.rng() * 65) {
      if (!isOverChasm(state, px)) {
        const s = sampleTerrain(state, px);
        state.pines.push({
          x: px,
          y: s.y + 8,
          h: 64 + state.rng() * 92,
          w: 24 + state.rng() * 28,
          shade: state.rng(),
          layer: state.rng() < 0.25 ? 'fg' : 'bg',
        });
      }
    }

    if (roll < 0.24) {
      // Alpine Village + Rooftops + Bunting Rope
      const bx1 = fx;
      const bw1 = 128 + state.rng() * 34;
      const s1 = sampleTerrain(state, bx1 + bw1 * 0.5);
      const h1 = 84 + state.rng() * 28;
      state.buildings.push({
        x: bx1, y: s1.y, w: bw1, h: h1,
        roofAngle: s1.angle,
        type: 'cottage',
        windows: 3,
        grinded: false,
      });

      const gap = 340 + state.rng() * 140;
      const bx2 = bx1 + bw1 + gap;
      const s2 = sampleTerrain(state, bx2);
      addBuntingSet(state, bx1 + bw1 - 12, s1.y - h1 - 18, bx2, s2.y - 124, s1.y, s2.y);

      // Coins along bunting line
      const numCoins = 6;
      for (let i = 0; i < numCoins; i++) {
        const t = (i + 0.8) / (numCoins + 0.6);
        const cx = bx1 + bw1 - 12 + (bx2 - (bx1 + bw1 - 12)) * t;
        const cy = buntingYAt(bx1 + bw1 - 12, s1.y - h1 - 18, bx2, s2.y - 124, 34, cx) - 24;
        state.coinItems.push({ x: cx, y: cy, r: 10, collected: false, isFeather: i === numCoins - 1 && state.rng() < 0.55 });
      }
      state.nextFeatureX = bx2 + 260;
    } else if (roll < 0.44 && state.distanceM > 140) {
      // Dramatic Chasm Jump (with clear launch lip & coin arc!)
      const width = clamp(150 + state.distanceM * 0.035 + state.rng() * 55, 150, 255);
      state.chasms.push({ startX: fx, endX: fx + width, jumped: false });
      const sL = sampleTerrain(state, fx - 12);
      const sR = sampleTerrain(state, fx + width + 12);
      for (let i = 0; i < 5; i++) {
        const t = (i + 1) / 6;
        const cx = fx + width * t;
        const arch = Math.sin(t * Math.PI) * 95;
        const cy = sL.y + (sR.y - sL.y) * t - 42 - arch;
        state.coinItems.push({ x: cx, y: cy, r: 10, collected: false, isFeather: i === 2 && state.rng() < 0.35 });
      }
      state.nextFeatureX = fx + width + 320;
    } else if (roll < 0.68) {
      // Boulder obstacle(s) + high coin arc
      const s = sampleTerrain(state, fx);
      const r = 18 + state.rng() * 10;
      state.boulders.push({ x: fx, y: s.y - r * 0.45, r, smashed: false });
      for (let i = -2; i <= 2; i++) {
        const cx = fx + i * 38;
        const cs = sampleTerrain(state, cx);
        const arc = (1 - (i * i) / 6) * 68;
        state.coinItems.push({ x: cx, y: cs.y - 32 - arc, r: 10, collected: false, isFeather: false });
      }
      state.nextFeatureX = fx + 340 + state.rng() * 140;
    } else if (roll < 0.86) {
      // Runaway Llama chase + playful snow hills
      const s = sampleTerrain(state, fx);
      const colors = ['#ebe5dc', '#d5c7b8', '#f5f0e8', '#c8b8a6'];
      state.llamas.push({
        x: fx,
        y: s.y,
        vx: 190 + state.rng() * 65,
        vy: 0,
        phase: state.rng() * 6,
        rescued: false,
        jumpCd: 0.8 + state.rng(),
        color: colors[Math.floor(state.rng() * colors.length)],
      });
      state.nextFeatureX = fx + 380 + state.rng() * 150;
    } else {
      // Twin-tower scenic bunting run over a boulder!
      const len = 420 + state.rng() * 150;
      const s1 = sampleTerrain(state, fx);
      const s2 = sampleTerrain(state, fx + len);
      addBuntingSet(state, fx, s1.y - 120, fx + len, s2.y - 120, s1.y, s2.y);
      const mid = fx + len * 0.52;
      const sm = sampleTerrain(state, mid);
      state.boulders.push({ x: mid, y: sm.y - 11, r: 22, smashed: false });
      state.nextFeatureX = fx + len + 280;
    }
  }
}

function pruneBehind(state) {
  const cutoff = state.camera.x - 420;
  while (state.points.length > 20 && state.points[2].x < cutoff) {
    state.points.shift();
  }
  state.chasms = state.chasms.filter((c) => c.endX > cutoff);
  state.buntings = state.buntings.filter((b) => b.x2 > cutoff);
  state.buildings = state.buildings.filter((b) => b.x + b.w > cutoff);
  state.boulders = state.boulders.filter((b) => b.x + 50 > cutoff);
  state.llamas = state.llamas.filter((l) => l.x > cutoff && !l.rescued);
  state.coinItems = state.coinItems.filter((c) => c.x > cutoff && !c.collected);
  state.pines = state.pines.filter((p) => p.x > cutoff);
}

function addPopup(state, x, y, text, color = '#ffe58f') {
  state.popups.push({ x, y, vy: -58, text, color, life: 1.25, maxLife: 1.25 });
}

function spawnParticles(state, x, y, count, opts = {}) {
  const {
    color = '#ffffff',
    speedMin = 40,
    speedMax = 180,
    angleMin = -Math.PI,
    angleMax = 0,
    sizeMin = 2,
    sizeMax = 5,
    lifeMin = 0.28,
    lifeMax = 0.72,
    gravity = 380,
  } = opts;
  for (let i = 0; i < count; i++) {
    const a = angleMin + Math.random() * (angleMax - angleMin);
    const sp = speedMin + Math.random() * (speedMax - speedMin);
    const life = lifeMin + Math.random() * (lifeMax - lifeMin);
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      size: sizeMin + Math.random() * (sizeMax - sizeMin),
      color,
      life,
      maxLife: life,
      gravity,
    });
  }
}

function registerTrick(state, label, pts) {
  state.combo.points += pts;
  state.combo.mult += 1;
  state.combo.lastLabel = label;
  state.combo.displayTimer = 2.6;
  if (!state.combo.labels.includes(label)) {
    state.combo.labels.push(label);
  }
}

function cashOutCombo(state, events) {
  if (state.combo.points <= 0) return;
  const total = Math.round(state.combo.points * Math.max(1, state.combo.mult));
  state.score += total;
  state.bestCombo = Math.max(state.bestCombo, total);
  const title = state.combo.mult > 1
    ? `${state.combo.lastLabel} ×${state.combo.mult} +${total}`
    : `${state.combo.lastLabel} +${total}`;
  addPopup(state, state.rider.x + 20, state.rider.y - 68, title, '#fde047');

  // Grant scarf speed boost!
  const boostAdd = Math.min(5.2, 2.4 + state.combo.mult * 0.75);
  state.rider.boostTimer = Math.max(state.rider.boostTimer, boostAdd);
  state.rider.boostEnergy = clamp(state.rider.boostEnergy + 0.35 + state.combo.mult * 0.14, 0, 1);
  state.rider.vx = Math.min(MAX_SPEED + 90, state.rider.vx + 135);
  spawnParticles(state, state.rider.x, state.rider.y - 10, 18, {
    color: '#7dd3fc',
    speedMin: 80,
    speedMax: 260,
    angleMin: -Math.PI,
    angleMax: -0.15,
    sizeMin: 2.5,
    sizeMax: 5.5,
  });
  events.push({ type: 'boost_land', comboSize: state.combo.mult, points: total });

  state.combo.points = 0;
  state.combo.mult = 0;
  state.combo.labels = [];
  state.combo.displayTimer = 1.6;
}

function computeDemoInput(state) {
  const r = state.rider;
  // Look ahead for boulders or chasms so demo autopilot jumps & flips gracefully!
  let wantJump = false;
  for (const c of state.chasms) {
    const d = c.startX - r.x;
    if (d > 8 && d < 115 && r.onGround) wantJump = true;
  }
  for (const b of state.boulders) {
    if (b.smashed) continue;
    const d = b.x - r.x;
    if (d > 10 && d < 120 && r.onGround) wantJump = true;
  }
  // Hold mid-air to do a single clean backflip if high enough!
  const surf = sampleTerrain(state, r.x + 95);
  const heightAbove = surf.y - r.y;
  if (!r.onGround && !r.grinding && r.currentFlips === 0 && heightAbove > 82 && r.vy < 140) {
    return { hold: true };
  }
  return { hold: wantJump };
}

function triggerWipeout(state, cause, events) {
  if (state.demo) {
    // In demo screen, seamlessly recover with a sparkling snow burst!
    const s = sampleTerrain(state, state.rider.x + 160);
    state.rider.x += 160;
    state.rider.y = s.y - 40;
    state.rider.vy = -180;
    state.rider.angle = s.angle;
    state.rider.flipAccum = 0;
    state.rider.currentFlips = 0;
    state.rider.boostTimer = 1.5;
    return;
  }
  state.rider.wipedOut = true;
  state.rider.wipeTimer = 0.85;
  state.rider.vx *= 0.25;
  state.rider.vy = -220;
  state.status = 'ended';
  state.cause = cause;
  state.shakeTimer = 0.36;
  state.shakeMag = 11;
  state.combo.points = 0;
  state.combo.mult = 0;
  spawnParticles(state, state.rider.x, state.rider.y - 12, 28, {
    color: '#f0f8ff',
    speedMin: 70,
    speedMax: 290,
    angleMin: -Math.PI,
    angleMax: 0,
    sizeMin: 3,
    sizeMax: 7,
  });
  events.push({ type: 'wipeout', cause });
}

export function stepSimulation(state, input, dt = FIXED_DT) {
  const events = [];
  state.elapsedSec += dt;

  // Decay lightning & screen shake
  if (state.lightningFlash > 0) state.lightningFlash = Math.max(0, state.lightningFlash - dt * 2.8);
  if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  if (state.coinStreakTimer > 0) {
    state.coinStreakTimer -= dt;
    if (state.coinStreakTimer <= 0) state.coinStreak = 0;
  }
  if (state.combo.displayTimer > 0) {
    state.combo.displayTimer -= dt;
  }

  // Update particles & popups even after wipeout
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  for (let i = state.popups.length - 1; i >= 0; i--) {
    const p = state.popups[i];
    p.life -= dt;
    if (p.life <= 0) {
      state.popups.splice(i, 1);
      continue;
    }
    p.y += p.vy * dt;
  }

  if (state.status !== 'playing') {
    return events;
  }

  const effInput = state.demo ? computeDemoInput(state) : input;
  const hold = Boolean(effInput && (effInput.hold || effInput.jump || effInput.up));
  const leanBack = Boolean(effInput && effInput.left);
  const tuck = Boolean(effInput && (effInput.tuck || effInput.right));
  const fastDrop = Boolean(effInput && effInput.down);
  const r = state.rider;
  r.tucking = tuck || fastDrop;
  const justPressed = hold && !r.prevHold;
  r.prevHold = hold;

  if (justPressed) {
    r.jumpBuffer = 0.15;
  } else if (r.jumpBuffer > 0) {
    r.jumpBuffer = Math.max(0, r.jumpBuffer - dt);
  }

  if (r.boostTimer > 0) {
    r.boostTimer = Math.max(0, r.boostTimer - dt);
  }
  if (r.invulnTimer > 0) {
    r.invulnTimer = Math.max(0, r.invulnTimer - dt);
  }

  // Advance dynamic time-of-day & weather smoothly with distance (and slowly in demo)
  const prevCycle = state.stage;
  const totalPhaseUnits = state.demo
    ? (state.elapsedSec * 0.085)
    : (state.distanceM / 340);
  state.phaseFloat = totalPhaseUnits % WEATHER_PHASES.length;
  const pIdx = Math.floor(state.phaseFloat) % WEATHER_PHASES.length;
  const nextIdx = (pIdx + 1) % WEATHER_PHASES.length;
  const pFrac = state.phaseFloat - Math.floor(state.phaseFloat);
  const curPhase = WEATHER_PHASES[pIdx];
  const nxtPhase = WEATHER_PHASES[nextIdx];
  state.phaseIndex = pIdx;
  state.phaseName = curPhase.name;
  state.stormIntensity = curPhase.storm * (1 - pFrac) + nxtPhase.storm * pFrac;

  if (state.stormIntensity > 0.65 && Math.random() < dt * 0.28) {
    state.lightningFlash = 0.85;
  }

  if (!state.demo) {
    const newStage = 1 + Math.floor(totalPhaseUnits / WEATHER_PHASES.length);
    if (newStage > prevCycle) {
      state.stage = newStage;
      state.cleared = true;
      events.push({ type: 'cycle_complete', stage: state.stage });
      addPopup(state, r.x + 30, r.y - 90, `DAY CYCLE ${state.stage} COMPLETE! +500`, '#93c5fd');
      state.score += 500;
    }
  }

  // Jump execution (ground, coyote time, or grinding!)
  const canJump = r.onGround || r.coyoteTimer > 0 || r.grinding !== null;
  if (r.jumpBuffer > 0 && canJump) {
    const fromGrind = r.grinding !== null;
    if (fromGrind) {
      r.grinding = null;
    }
    r.onGround = false;
    r.coyoteTimer = 0;
    r.jumpBuffer = 0;
    r.vy = -JUMP_IMPULSE * (fromGrind ? 1.06 : 1.0);
    r.vx = Math.min(MAX_SPEED + 90, r.vx + 28);
    r.airTime = 0;
    r.flipAccum = 0;
    r.currentFlips = 0;
    spawnParticles(state, r.x - 8, r.y, 10, {
      color: fromGrind ? '#fde047' : '#ffffff',
      speedMin: 40,
      speedMax: 150,
      angleMin: -Math.PI,
      angleMax: -0.2,
    });
    events.push({ type: 'jump', fromGrind });
  }

  // Movement integration
  const prevX = r.x;
  const prevY = r.y;
  const targetMinSpeed = BASE_SPEED + Math.min(185, state.distanceM * 0.045) + (r.boostTimer > 0 ? BOOST_SPEED_ADD : 0);

  if (r.grinding) {
    // Grinding bunting rope or village rooftop!
    const g = r.grinding;
    const grindAccel = tuck ? 155 : 90;
    r.vx = clamp(r.vx + grindAccel * dt, targetMinSpeed + 45, MAX_SPEED + 110);
    r.x += r.vx * dt;
    r.boostEnergy = clamp(r.boostEnergy + dt * 0.24, 0, 1);
    r.boostTimer = Math.max(r.boostTimer, 0.8);
    g.tickTimer -= dt;

    if (g.type === 'bunting') {
      const b = g.ref;
      if (r.x >= b.x2) {
        r.grinding = null;
        r.onGround = false;
        r.vy = -210;
        r.airTime = 0;
        registerTrick(state, 'Bunting Grind', 120);
      } else {
        r.y = buntingYAt(b.x1, b.y1, b.x2, b.y2, b.sag, r.x);
        const yNext = buntingYAt(b.x1, b.y1, b.x2, b.y2, b.sag, r.x + 8);
        r.angle = Math.atan2(yNext - r.y, 8);
        r.vy = Math.sin(r.angle) * r.vx;
        if (g.tickTimer <= 0) {
          g.tickTimer = 0.095;
          state.score += 12;
          spawnParticles(state, r.x - 6, r.y + 4, 3, {
            color: '#7dd3fc',
            speedMin: 50,
            speedMax: 130,
            angleMin: -Math.PI * 0.9,
            angleMax: -0.3,
            sizeMin: 2,
            sizeMax: 3.5,
            lifeMin: 0.16,
            lifeMax: 0.34,
          });
          events.push({ type: 'grind_tick', isBunting: true });
        }
      }
    } else if (g.type === 'roof') {
      const bld = g.ref;
      if (r.x >= bld.x + bld.w) {
        r.grinding = null;
        r.onGround = false;
        r.vy = -195;
        r.airTime = 0;
        registerTrick(state, 'Rooftop Grind', 110);
      } else {
        const roofY = bld.y - bld.h + Math.tan(bld.roofAngle) * (r.x - (bld.x + bld.w * 0.5));
        r.y = roofY;
        r.angle = bld.roofAngle;
        r.vy = Math.sin(r.angle) * r.vx;
        if (g.tickTimer <= 0) {
          g.tickTimer = 0.11;
          state.score += 10;
          spawnParticles(state, r.x - 8, r.y + 4, 2, {
            color: '#ffe08a',
            speedMin: 40,
            speedMax: 110,
            angleMin: -Math.PI * 0.9,
            angleMax: -0.3,
            sizeMin: 2,
            sizeMax: 3.5,
          });
          events.push({ type: 'grind_tick', isBunting: false });
        }
      }
    }
  } else if (r.onGround) {
    const surf = sampleTerrain(state, r.x);
    const chasm = isOverChasm(state, r.x);
    if (chasm) {
      // Launched off cliff lip into chasm!
      r.onGround = false;
      r.coyoteTimer = 0.13;
      r.airTime = 0;
    } else {
      // Slope-driven downhill acceleration (+ gentle tuck surge / lean-back carve)
      const slopeBoost = Math.sin(surf.angle) * 420;
      const tuckBoost = (tuck || fastDrop) ? 165 : (leanBack ? -115 : 0);
      const speedCap = MAX_SPEED + (r.boostTimer > 0 ? 110 : (tuck || fastDrop ? 55 : 0));
      r.vx += (slopeBoost + tuckBoost + (targetMinSpeed - r.vx) * 2.1) * dt;
      r.vx = clamp(r.vx, BASE_SPEED * 0.82, speedCap);
      r.x += r.vx * dt;

      const nextChasm = isOverChasm(state, r.x);
      if (nextChasm) {
        r.onGround = false;
        r.coyoteTimer = 0.13;
        r.vy = Math.sin(surf.angle) * r.vx - 55;
      } else {
        const nextSurf = sampleTerrain(state, r.x);
        r.y = nextSurf.y;
        r.angle += normalizeAngle(nextSurf.angle - r.angle) * Math.min(1, dt * 16);
        r.vy = Math.sin(nextSurf.angle) * r.vx;
        r.coyoteTimer = 0.12;
        // Powder snow spray behind board
        if (Math.random() < 0.65) {
          spawnParticles(state, r.x - 14, r.y - 2, 1, {
            color: r.boostTimer > 0 ? '#bae6fd' : '#ffffff',
            speedMin: 25,
            speedMax: 85,
            angleMin: -Math.PI * 0.95,
            angleMax: -Math.PI * 0.5,
            sizeMin: 2,
            sizeMax: 4,
            lifeMin: 0.22,
            lifeMax: 0.45,
            gravity: 210,
          });
        }
      }
    }
  } else {
    // Airborne physics + Backflip rotation!
    r.airTime += dt;
    if (r.coyoteTimer > 0) r.coyoteTimer = Math.max(0, r.coyoteTimer - dt);

    const airSpeedAdd = tuck ? 85 * dt : (leanBack ? -45 * dt : 0);
    r.vx = clamp(r.vx + airSpeedAdd + (targetMinSpeed - r.vx) * 0.35 * dt, BASE_SPEED * 0.8, MAX_SPEED + 115);
    const downforceMult = fastDrop ? 1.82 : (tuck && !hold && !leanBack ? 1.38 : 1.0);
    r.vy += GRAVITY * downforceMult * dt;
    r.x += r.vx * dt;
    r.y += r.vy * dt;

    const wantsFlip = (hold || leanBack) && !fastDrop && r.airTime > 0.06;
    if (wantsFlip) {
      r.flipping = true;
      const flipRateMult = hold && leanBack ? 1.14 : (hold ? 1.0 : 0.84);
      const dAngle = BACKFLIP_RATE * flipRateMult * dt;
      r.angle -= dAngle;
      r.flipAccum += dAngle;

      const expectedFlips = Math.floor((r.flipAccum + 0.58) / (Math.PI * 2));
      if (expectedFlips > r.currentFlips) {
        r.currentFlips = expectedFlips;
        state.flipsLanded += 1;
        const label = r.currentFlips === 1
          ? 'Backflip'
          : r.currentFlips === 2
            ? 'Double Backflip'
            : `${r.currentFlips}× Backflip`;
        registerTrick(state, label, 150 * r.currentFlips);
        addPopup(state, r.x, r.y - 54, `${label}!`, '#7dd3fc');
        spawnParticles(state, r.x, r.y - 12, 14, {
          color: '#fde047',
          speedMin: 60,
          speedMax: 185,
          angleMin: 0,
          angleMax: Math.PI * 2,
          sizeMin: 2,
          sizeMax: 4.5,
          gravity: 80,
        });
        events.push({ type: 'flip_complete', count: r.currentFlips });
      }
    } else {
      r.flipping = false;
      // Gentle upright stabilization when not holding flip (faster when tucking/fast-dropping)
      const surf = sampleTerrain(state, r.x);
      const diff = normalizeAngle(surf.angle - r.angle);
      const stabTol = fastDrop || tuck ? 2.1 : 1.35;
      const stabRate = fastDrop ? 12.0 : (tuck ? 9.5 : 6.5);
      if (Math.abs(diff) < stabTol) {
        r.angle += diff * Math.min(1, dt * stabRate);
      }
    }

    // Check landing onto bunting ropes (when descending)
    if (r.vy >= -40) {
      for (const b of state.buntings) {
        if (r.x >= b.x1 + 8 && r.x <= b.x2 - 8) {
          const prevLineY = buntingYAt(b.x1, b.y1, b.x2, b.y2, b.sag, prevX);
          const curLineY = buntingYAt(b.x1, b.y1, b.x2, b.y2, b.sag, r.x);
          if (prevY <= prevLineY + 18 && r.y >= curLineY - 10 && r.y <= curLineY + 34) {
            r.y = curLineY;
            r.grinding = { type: 'bunting', ref: b, tickTimer: 0.04 };
            state.grindsDone += 1;
            r.flipAccum = 0;
            r.currentFlips = 0;
            registerTrick(state, 'Bunting Grind', 80);
            addPopup(state, r.x, r.y - 48, 'Bunting Grind!', '#7dd3fc');
            events.push({ type: 'grind_start', isBunting: true });
            break;
          }
        }
      }
    }

    // Check landing onto village rooftops (when descending)
    if (!r.grinding && r.vy >= -20) {
      for (const bld of state.buildings) {
        if (r.x >= bld.x + 4 && r.x <= bld.x + bld.w - 4) {
          const roofY = bld.y - bld.h + Math.tan(bld.roofAngle) * (r.x - (bld.x + bld.w * 0.5));
          if (prevY <= roofY + 20 && r.y >= roofY - 8 && r.y <= roofY + 30) {
            r.y = roofY;
            r.grinding = { type: 'roof', ref: bld, tickTimer: 0.04 };
            r.flipAccum = 0;
            r.currentFlips = 0;
            if (!bld.grinded) {
              bld.grinded = true;
              state.grindsDone += 1;
              registerTrick(state, 'Rooftop Grind', 75);
              addPopup(state, r.x, r.y - 48, 'Rooftop Grind!', '#fde047');
              events.push({ type: 'grind_start', isBunting: false });
            }
            break;
          }
        }
      }
    }

    // Check landing onto snow terrain (or chasm fall)
    if (!r.grinding) {
      const chasm = isOverChasm(state, r.x);
      const surf = sampleTerrain(state, r.x);
      if (chasm) {
        if (r.y > surf.y + 190) {
          triggerWipeout(state, 'Plunged into an alpine chasm.', events);
        }
      } else if (r.y >= surf.y) {
        const angleErr = Math.abs(normalizeAngle(r.angle - surf.angle));
        // Forgiving landing tolerance (if no flip was held, always land clean; if flipping, ~105° forgiveness!)
        const crashed = r.flipAccum > 1.25 && angleErr > 1.62;
        if (crashed && r.invulnTimer <= 0) {
          r.y = surf.y;
          triggerWipeout(state, 'Over-rotated a backflip on landing!', events);
        } else {
          r.y = surf.y;
          r.angle = surf.angle;
          r.onGround = true;
          r.vy = Math.sin(surf.angle) * r.vx;
          r.flipping = false;
          r.flipAccum = 0;
          r.currentFlips = 0;
          spawnParticles(state, r.x, r.y, 12, {
            color: '#ffffff',
            speedMin: 40,
            speedMax: 160,
            angleMin: -Math.PI,
            angleMax: -0.15,
          });
          if (state.combo.points > 0) {
            cashOutCombo(state, events);
          }
        }
      }
    }
  }

  // Distance & passive score
  const dx = Math.max(0, r.x - prevX);
  if (!state.demo && state.status === 'playing') {
    state.distanceM += dx * 0.055;
    state.score += Math.round(dx * 0.08);
  }

  // Check chasm jump bonuses
  for (const c of state.chasms) {
    if (!c.jumped && r.x > c.endX + 12) {
      c.jumped = true;
      state.chasmJumps += 1;
      registerTrick(state, 'Chasm Jump', 180);
      addPopup(state, r.x, r.y - 54, 'Chasm Jump! +180', '#93c5fd');
    }
  }

  // Check boulder collisions (smash through when boosted, otherwise wipeout!)
  for (const b of state.boulders) {
    if (b.smashed) continue;
    const dist = Math.hypot(r.x - b.x, (r.y - 12) - b.y);
    if (dist < b.r + 16) {
      if (r.boostTimer > 0 || r.invulnTimer > 0 || state.demo) {
        b.smashed = true;
        state.shakeTimer = 0.16;
        state.shakeMag = 6;
        registerTrick(state, 'Rock Smash', 100);
        addPopup(state, b.x, b.y - 36, 'Rock Smash! +100', '#fca5a5');
        spawnParticles(state, b.x, b.y, 16, {
          color: '#64748b',
          speedMin: 80,
          speedMax: 280,
          angleMin: -Math.PI,
          angleMax: 0,
          sizeMin: 3,
          sizeMax: 7,
        });
        events.push({ type: 'rock_smash' });
      } else {
        triggerWipeout(state, 'Struck a jagged boulder without scarf boost.', events);
      }
    }
  }

  // Update runaway llamas & check rescues
  for (const l of state.llamas) {
    if (l.rescued) continue;
    if (Math.abs(l.x - r.x) < 1200) {
      l.x += l.vx * dt;
      l.phase += dt * 10;
      const ls = sampleTerrain(state, l.x);
      l.jumpCd -= dt;
      if (l.y >= ls.y - 1 && l.jumpCd <= 0) {
        l.vy = -210;
        l.jumpCd = 1.1 + Math.random() * 1.1;
      }
      l.vy += GRAVITY * 0.72 * dt;
      l.y += l.vy * dt;
      if (l.y > ls.y) {
        l.y = ls.y;
        l.vy = 0;
      }
      // Rescue check
      if (Math.hypot(r.x - l.x, (r.y - 14) - (l.y - 14)) < 46) {
        l.rescued = true;
        state.llamasRescued += 1;
        state.score += 250;
        r.boostTimer = Math.max(r.boostTimer, 2.5);
        r.boostEnergy = clamp(r.boostEnergy + 0.35, 0, 1);
        r.vx = Math.min(MAX_SPEED + 95, r.vx + 95);
        addPopup(state, l.x, l.y - 52, 'Llama Rescued! +250', '#fde047');
        spawnParticles(state, l.x, l.y - 18, 18, {
          color: '#fde047',
          speedMin: 60,
          speedMax: 210,
          angleMin: -Math.PI,
          angleMax: 0,
          sizeMin: 2.5,
          sizeMax: 5.5,
        });
        events.push({ type: 'llama' });
      }
    }
  }

  // Collect coins & hover feathers
  const magnetR = r.boostTimer > 0 ? 74 : 40;
  for (const c of state.coinItems) {
    if (c.collected) continue;
    const d = Math.hypot(r.x - c.x, (r.y - 16) - c.y);
    if (d < magnetR) {
      c.collected = true;
      state.coins += 1;
      state.coinStreak += 1;
      state.coinStreakTimer = 1.1;
      const pts = c.isFeather ? 150 : 25;
      state.score += pts;
      if (c.isFeather) {
        r.boostEnergy = 1;
        r.boostTimer = Math.max(r.boostTimer, 3.8);
        addPopup(state, c.x, c.y - 26, 'Feather Boost! +150', '#7dd3fc');
      }
      spawnParticles(state, c.x, c.y, c.isFeather ? 14 : 6, {
        color: c.isFeather ? '#7dd3fc' : '#fde047',
        speedMin: 35,
        speedMax: 130,
        angleMin: 0,
        angleMax: Math.PI * 2,
        sizeMin: 2,
        sizeMax: 4,
        gravity: 60,
      });
      events.push({ type: 'coin', streak: state.coinStreak, isFeather: c.isFeather });
    }
  }

  // Slowly drain visual boost energy meter when not boosted
  if (r.boostTimer > 0) {
    r.boostEnergy = clamp(r.boostTimer / 4.2, 0.15, 1);
  } else {
    r.boostEnergy = Math.max(0, r.boostEnergy - dt * 0.08);
  }

  // Update flowing scarf Verlet chain
  updateScarf(state, dt);

  // Smooth look-ahead camera tracking
  const camTargetX = r.x - 245;
  const camTargetY = r.y - 145 + clamp(r.vy * 0.09, -45, 55);
  state.camera.x += (camTargetX - state.camera.x) * Math.min(1, dt * 8.5);
  state.camera.y += (camTargetY - state.camera.y) * Math.min(1, dt * 6.5);
  const speedNorm = clamp((r.vx - BASE_SPEED) / (MAX_SPEED - BASE_SPEED), 0, 1);
  const targetZoom = 1.0 - speedNorm * 0.11 - (r.onGround ? 0 : 0.05);
  state.camera.zoom += (targetZoom - state.camera.zoom) * Math.min(1, dt * 3.0);

  // Stream terrain & features ahead, clean behind
  populateAhead(state);
  pruneBehind(state);

  return events;
}

function updateScarf(state, dt) {
  const r = state.rider;
  const nodes = r.scarfNodes;
  if (!nodes.length) return;

  // Anchor node at rider's neck
  const cos = Math.cos(r.angle);
  const sin = Math.sin(r.angle);
  nodes[0].x = r.x + sin * 24 - cos * 4;
  nodes[0].y = r.y - cos * 24 - sin * 4;

  const segLen = r.boostTimer > 0 ? 8.2 : 6.4;
  const windPush = -r.vx * 0.48 - state.stormIntensity * 140;
  for (let i = 1; i < nodes.length; i++) {
    const prev = nodes[i - 1];
    const cur = nodes[i];
    const flutter = Math.sin(state.elapsedSec * 14 - i * 0.65) * (18 + i * 2.4);
    cur.x += windPush * dt;
    cur.y += (flutter - 22) * dt;

    const dx = cur.x - prev.x;
    const dy = cur.y - prev.y;
    const dist = Math.hypot(dx, dy) || 0.001;
    cur.x = prev.x + (dx / dist) * segLen;
    cur.y = prev.y + (dy / dist) * segLen;
  }
}
