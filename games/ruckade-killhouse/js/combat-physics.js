export const ARENA = Object.freeze({
  width: 54,
  depth: 36,
  halfW: 27,
  halfD: 18,
  minX: -25.8,
  maxX: 25.8,
  minZ: -16.6,
  maxZ: 16.4,
});

export const WEAPON_ORDER = Object.freeze(['as-val', 'm4a1', 'spas12', 'mp7']);

export const WEAPONS = Object.freeze({
  'as-val': Object.freeze({
    id: 'as-val',
    name: 'AS VAL',
    label: 'AS VAL',
    slot: 1,
    magSize: 30,
    reserveMax: 120,
    fireRate: 11.4,
    pellets: 1,
    damage: 28,
    barrierDmg: 17,
    spread: 0.026,
    speed: 60,
    reloadTime: 1.42,
    recoilKick: 0.14,
    impulse: 11.0,
    range: 38,
    tracerColor: 0xffd682,
    muzzleScale: 0.72,
    suppressed: true,
    tagline: 'Suppressed AP carbine · crisp full-auto & stealth punch',
  }),
  m4a1: Object.freeze({
    id: 'm4a1',
    name: 'M4A1-S',
    label: 'M4A1-S',
    slot: 2,
    magSize: 30,
    reserveMax: 150,
    fireRate: 9.2,
    pellets: 1,
    damage: 35,
    barrierDmg: 32,
    spread: 0.034,
    speed: 64,
    reloadTime: 1.56,
    recoilKick: 0.19,
    impulse: 13.0,
    range: 42,
    tracerColor: 0xffe6a4,
    muzzleScale: 1.0,
    suppressed: false,
    tagline: 'Tactical carbine · heavy barrier chipping & long reach',
  }),
  spas12: Object.freeze({
    id: 'spas12',
    name: 'SPAS-12',
    label: 'SPAS-12',
    slot: 3,
    magSize: 8,
    reserveMax: 48,
    fireRate: 1.68,
    pellets: 6,
    damage: 22,
    barrierDmg: 20,
    spread: 0.175,
    speed: 48,
    reloadTime: 1.82,
    recoilKick: 0.44,
    impulse: 20.5,
    range: 21,
    tracerColor: 0xffae4a,
    muzzleScale: 1.48,
    suppressed: false,
    tagline: '6-pellet buckshot · shreds crates & launches ragdolls',
  }),
  mp7: Object.freeze({
    id: 'mp7',
    name: 'MP7',
    label: 'MP7',
    slot: 4,
    magSize: 40,
    reserveMax: 160,
    fireRate: 15.0,
    pellets: 1,
    damage: 19,
    barrierDmg: 12,
    spread: 0.052,
    speed: 55,
    reloadTime: 1.24,
    recoilKick: 0.11,
    impulse: 9.0,
    range: 30,
    tracerColor: 0xffe9ae,
    muzzleScale: 0.84,
    suppressed: false,
    tagline: '900 RPM close-quarters PDW · blistering fire & fast reload',
  }),
});

export const MODES = Object.freeze({
  waves: Object.freeze({
    id: 'waves',
    label: 'WAVE PROTOCOL',
    tagline: 'Escalating waves · Resupply drops & Juggernaut',
  }),
  raid: Object.freeze({
    id: 'raid',
    label: 'SECTOR RAID',
    tagline: '3-sector breach ending in Juggernaut Boss',
  }),
  sandbox: Object.freeze({
    id: 'sandbox',
    label: 'SANDBOX RANGE',
    tagline: 'Unlimited ammo & frags · Live ballistic range',
  }),
});

export const ENEMY_ARCHETYPES = Object.freeze({
  rifleman: Object.freeze({
    id: 'rifleman',
    name: 'RIFLEMAN',
    hp: 76,
    speed: 4.35,
    radius: 0.48,
    fireCooldown: 1.28,
    burstCount: 3,
    burstGap: 0.11,
    spread: 0.065,
    damage: 7,
    bulletSpeed: 31,
    range: 22,
    preferredDist: 10.5,
    score: 150,
    scale: 1.0,
    hasShield: false,
    isBoss: false,
  }),
  breacher: Object.freeze({
    id: 'breacher',
    name: 'BREACHER',
    hp: 118,
    speed: 5.15,
    radius: 0.52,
    fireCooldown: 1.58,
    burstCount: 4,
    burstGap: 0.0,
    spread: 0.21,
    damage: 6,
    bulletSpeed: 28,
    range: 12.0,
    preferredDist: 5.2,
    score: 220,
    scale: 1.06,
    hasShield: false,
    isBoss: false,
  }),
  shield: Object.freeze({
    id: 'shield',
    name: 'RIOT SHIELD',
    hp: 132,
    speed: 3.35,
    radius: 0.56,
    fireCooldown: 1.65,
    burstCount: 2,
    burstGap: 0.15,
    spread: 0.075,
    damage: 7,
    bulletSpeed: 29,
    range: 15.5,
    preferredDist: 6.8,
    score: 280,
    scale: 1.08,
    hasShield: true,
    isBoss: false,
  }),
  juggernaut: Object.freeze({
    id: 'juggernaut',
    name: 'JUGGERNAUT',
    hp: 460,
    speed: 2.75,
    radius: 0.74,
    fireCooldown: 1.15,
    burstCount: 6,
    burstGap: 0.085,
    spread: 0.095,
    damage: 8,
    bulletSpeed: 33,
    range: 25,
    preferredDist: 9.5,
    score: 900,
    scale: 1.38,
    hasShield: false,
    isBoss: true,
  }),
});

export const FENCE_SEGMENTS = Object.freeze([
  Object.freeze({ id: 'fence-mid-w', x: -16.2, z: 11.4, hx: 6.2, hz: 0.18, blocksMove: true, blocksBullets: false }),
  Object.freeze({ id: 'fence-mid-e', x: 16.2, z: 11.4, hx: 6.2, hz: 0.18, blocksMove: true, blocksBullets: false }),
  Object.freeze({ id: 'fence-north-w', x: -17.5, z: -13.2, hx: 5.5, hz: 0.18, blocksMove: true, blocksBullets: false }),
  Object.freeze({ id: 'fence-north-e', x: 17.5, z: -13.2, hx: 5.5, hz: 0.18, blocksMove: true, blocksBullets: false }),
]);

export const PROP_BLUEPRINTS = Object.freeze([
  Object.freeze({ id: 'p-s-crate-l', kind: 'crate', x: -6.8, z: 7.4, yaw: 0.12, sector: 1 }),
  Object.freeze({ id: 'p-s-crate-r', kind: 'crate', x: 7.6, z: 6.8, yaw: -0.18, sector: 1 }),
  Object.freeze({ id: 'p-s-bar-o1', kind: 'barrier-orange', x: -12.6, z: 6.4, yaw: 0.08, sector: 1 }),
  Object.freeze({ id: 'p-s-bar-o2', kind: 'barrier-orange', x: 13.0, z: 6.1, yaw: -0.12, sector: 1 }),
  Object.freeze({ id: 'p-s-timb-l', kind: 'timber', x: -18.6, z: 4.5, yaw: 0.18, sector: 1 }),
  Object.freeze({ id: 'p-s-barrel-e1', kind: 'barrel-red', x: 17.8, z: 4.4, yaw: 0, sector: 1 }),
  Object.freeze({ id: 'p-s-barrel-e2', kind: 'barrel-olive', x: 19.0, z: 3.7, yaw: 0.5, sector: 1 }),
  Object.freeze({ id: 'p-s-crate-e3', kind: 'crate', x: 18.8, z: 5.4, yaw: 0.25, sector: 1 }),

  Object.freeze({ id: 'p-c-bar-w1', kind: 'barrier-white', x: -4.2, z: 2.2, yaw: -0.22, sector: 1 }),
  Object.freeze({ id: 'p-c-bar-w2', kind: 'barrier-white', x: 4.8, z: 1.2, yaw: 0.16, sector: 1 }),
  Object.freeze({ id: 'p-c-barrel-mid1', kind: 'barrel-red', x: 2.1, z: 4.0, yaw: 0.1, sector: 1 }),
  Object.freeze({ id: 'p-c-barrel-mid2', kind: 'barrel-olive', x: 3.1, z: 3.4, yaw: 0.65, sector: 1 }),
  Object.freeze({ id: 'p-c-timb-c', kind: 'timber', x: -0.2, z: -0.6, yaw: -0.05, sector: 1 }),
  Object.freeze({ id: 'p-c-crate-c1', kind: 'crate', x: -9.8, z: 0.9, yaw: 0.08, sector: 1 }),
  Object.freeze({ id: 'p-c-barrel-c1', kind: 'barrel-red', x: -8.3, z: -0.2, yaw: 0, sector: 1 }),
  Object.freeze({ id: 'p-c-barrel-c2', kind: 'barrel-olive', x: -9.2, z: -1.1, yaw: 0.4, sector: 1 }),
  Object.freeze({ id: 'p-c-bar-o3', kind: 'barrier-orange', x: 11.4, z: -0.6, yaw: 0.14, sector: 2 }),
  Object.freeze({ id: 'p-c-barrel-r1', kind: 'barrel-red', x: 8.6, z: -1.9, yaw: 0.2, sector: 2 }),
  Object.freeze({ id: 'p-c-barrel-r2', kind: 'barrel-olive', x: 9.7, z: -2.4, yaw: 0.8, sector: 2 }),
  Object.freeze({ id: 'p-c-crate-r2', kind: 'crate', x: 10.6, z: -3.2, yaw: -0.1, sector: 2 }),
  Object.freeze({ id: 'p-c-timb-w', kind: 'timber', x: -16.8, z: -1.6, yaw: -0.1, sector: 2 }),
  Object.freeze({ id: 'p-c-bar-w3', kind: 'barrier-white', x: -14.2, z: -4.4, yaw: 0.28, sector: 2 }),

  Object.freeze({ id: 'p-n-bar-w4', kind: 'barrier-white', x: -2.6, z: -6.2, yaw: 0.12, sector: 2 }),
  Object.freeze({ id: 'p-n-timb-n1', kind: 'timber', x: 2.8, z: -6.6, yaw: -0.06, sector: 2 }),
  Object.freeze({ id: 'p-n-crate-n1', kind: 'crate', x: 3.4, z: -8.6, yaw: 0.08, sector: 2 }),
  Object.freeze({ id: 'p-n-crate-n2', kind: 'crate', x: 4.9, z: -8.4, yaw: -0.14, sector: 2 }),
  Object.freeze({ id: 'p-n-barrel-n1', kind: 'barrel-red', x: 1.5, z: -8.2, yaw: 0, sector: 2 }),
  Object.freeze({ id: 'p-n-barrel-n2', kind: 'barrel-olive', x: 2.3, z: -9.3, yaw: 0.7, sector: 2 }),
  Object.freeze({ id: 'p-n-barrel-nw1', kind: 'barrel-red', x: -10.8, z: -7.8, yaw: 0, sector: 3 }),
  Object.freeze({ id: 'p-n-barrel-nw2', kind: 'barrel-olive', x: -11.9, z: -8.5, yaw: 0.3, sector: 3 }),
  Object.freeze({ id: 'p-n-crate-nw', kind: 'crate', x: -9.6, z: -9.0, yaw: 0.22, sector: 3 }),
  Object.freeze({ id: 'p-n-timb-nw', kind: 'timber', x: -10.2, z: -6.2, yaw: -0.12, sector: 3 }),
  Object.freeze({ id: 'p-n-bar-o4', kind: 'barrier-orange', x: 13.8, z: -7.6, yaw: -0.2, sector: 3 }),
  Object.freeze({ id: 'p-n-crate-ne', kind: 'crate', x: 16.4, z: -9.2, yaw: 0.14, sector: 3 }),
  Object.freeze({ id: 'p-n-barrel-ne', kind: 'barrel-red', x: 15.1, z: -9.5, yaw: 0, sector: 3 }),
  Object.freeze({ id: 'p-n-bar-w5', kind: 'barrier-white', x: -2.0, z: -11.8, yaw: -0.04, sector: 3 }),
  Object.freeze({ id: 'p-n-bar-w6', kind: 'barrier-white', x: 8.4, z: -11.4, yaw: 0.08, sector: 3 }),
]);

const PROP_SPECS = Object.freeze({
  crate: Object.freeze({ hx: 0.72, hz: 0.72, height: 1.24, maxHp: 52, explosive: false, debrisKind: 'wood', debrisCount: 7 }),
  timber: Object.freeze({ hx: 1.44, hz: 0.28, height: 1.08, maxHp: 62, explosive: false, debrisKind: 'wood', debrisCount: 8 }),
  'barrier-white': Object.freeze({ hx: 1.48, hz: 0.44, height: 1.12, maxHp: 112, explosive: false, debrisKind: 'concrete-white', debrisCount: 10 }),
  'barrier-orange': Object.freeze({ hx: 1.48, hz: 0.44, height: 1.12, maxHp: 108, explosive: false, debrisKind: 'concrete-orange', debrisCount: 10 }),
  'barrel-red': Object.freeze({ hx: 0.43, hz: 0.43, height: 1.18, maxHp: 34, explosive: true, debrisKind: 'barrel', debrisCount: 6 }),
  'barrel-olive': Object.freeze({ hx: 0.43, hz: 0.43, height: 1.18, maxHp: 34, explosive: true, debrisKind: 'barrel', debrisCount: 6 }),
});

const MAX_RAGDOLLS = 14;
const RAGDOLL_LIFETIME = 10.5;
const FIXED_DT = 1 / 120;
const HERO_RADIUS = 0.46;
const HERO_SPEED = 7.45;
const ROLL_SPEED = 13.6;
const ROLL_DURATION = 0.34;
const ROLL_COST = 32;
const STAMINA_REGEN = 27.0;
const STAMINA_REGEN_DELAY = 0.36;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrapAngle(a) {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function lerpAngle(a, b, t) {
  return a + wrapAngle(b - a) * clamp(t, 0, 1);
}

function createRng(seed = 4507) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function circleVsObbPush(cx, cz, cr, bx, bz, hx, hz, yaw) {
  const cos = Math.cos(-yaw);
  const sin = Math.sin(-yaw);
  const dx = cx - bx;
  const dz = cz - bz;
  const lx = dx * cos - dz * sin;
  const lz = dx * sin + dz * cos;
  const clx = clamp(lx, -hx, hx);
  const clz = clamp(lz, -hz, hz);
  const ox = lx - clx;
  const oz = lz - clz;
  const d2 = ox * ox + oz * oz;
  if (d2 >= cr * cr) return null;

  let pushLx = 0;
  let pushLz = 0;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    const pen = cr - d;
    pushLx = (ox / d) * pen;
    pushLz = (oz / d) * pen;
  } else {
    const penX = hx + cr - Math.abs(lx);
    const penZ = hz + cr - Math.abs(lz);
    if (penX < penZ) {
      pushLx = lx >= 0 ? penX : -penX;
    } else {
      pushLz = lz >= 0 ? penZ : -penZ;
    }
  }

  const wCos = Math.cos(yaw);
  const wSin = Math.sin(yaw);
  return {
    px: pushLx * wCos - pushLz * wSin,
    pz: pushLx * wSin + pushLz * wCos,
  };
}

function segmentVsObbHit(x0, z0, x1, z1, bx, bz, hx, hz, yaw) {
  const cos = Math.cos(-yaw);
  const sin = Math.sin(-yaw);
  const dx0 = x0 - bx;
  const dz0 = z0 - bz;
  const dx1 = x1 - bx;
  const dz1 = z1 - bz;
  const lx0 = dx0 * cos - dz0 * sin;
  const lz0 = dx0 * sin + dz0 * cos;
  const lx1 = dx1 * cos - dz1 * sin;
  const lz1 = dx1 * sin + dz1 * cos;

  const dirX = lx1 - lx0;
  const dirZ = lz1 - lz0;
  let tMin = 0;
  let tMax = 1;
  let hitNx = 0;
  let hitNz = 0;

  if (Math.abs(dirX) < 1e-8) {
    if (lx0 < -hx || lx0 > hx) return null;
  } else {
    let t1 = (-hx - lx0) / dirX;
    let t2 = (hx - lx0) / dirX;
    let nx = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      nx = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      hitNx = nx;
      hitNz = 0;
    }
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (Math.abs(dirZ) < 1e-8) {
    if (lz0 < -hz || lz0 > hz) return null;
  } else {
    let t1 = (-hz - lz0) / dirZ;
    let t2 = (hz - lz0) / dirZ;
    let nz = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      nz = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      hitNx = 0;
      hitNz = nz;
    }
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (tMin < 0 || tMin > 1) return null;
  const wCos = Math.cos(yaw);
  const wSin = Math.sin(yaw);
  return {
    t: tMin,
    x: x0 + (x1 - x0) * tMin,
    z: z0 + (z1 - z0) * tMin,
    nx: hitNx * wCos - hitNz * wSin,
    nz: hitNx * wSin + hitNz * wCos,
  };
}

function segmentVsCircleHit(x0, z0, x1, z1, cx, cz, r) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const fx = x0 - cx;
  const fz = z0 - cz;
  const a = dx * dx + dz * dz;
  if (a < 1e-8) return null;
  const b = 2 * (fx * dx + fz * dz);
  const c = fx * fx + fz * fz - r * r;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const sqrtD = Math.sqrt(disc);
  const t = (-b - sqrtD) / (2 * a);
  if (t < 0 || t > 1) return null;
  return {
    t,
    x: x0 + dx * t,
    z: z0 + dz * t,
  };
}

export function createCombatPhysics(opts = {}) {
  const onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : () => {};
  let rng = createRng(opts.seed || 4507);

  let mode = 'waves';
  let elapsed = 0;
  let accumulator = 0;
  let hitStopTimer = 0;
  let shakeIntensity = 0;
  let nextEntityId = 1;
  let waveIndex = 1;
  let sectorIndex = 1;
  let waveBreakTimer = 0;
  let finished = false;
  let sandboxRespawnTimer = 0;

  let props = [];
  let enemies = [];
  let projectiles = [];
  let grenades = [];
  let pickups = [];
  let pendingBlasts = [];
  let ragdolls = [];
  let ragdollCursor = 0;

  for (let i = 0; i < MAX_RAGDOLLS; i += 1) {
    ragdolls.push({
      slot: i,
      active: false,
      archetype: 'rifleman',
      scale: 1.0,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: 0,
      pitch: 0,
      roll: 0,
      wy: 0,
      wp: 0,
      wr: 0,
      headPitch: 0,
      headRoll: 0,
      armLPitch: 0,
      armLRoll: 0,
      armRPitch: 0,
      armRRoll: 0,
      legLPitch: 0,
      legRPitch: 0,
      age: 0,
      maxAge: RAGDOLL_LIFETIME,
      bounces: 0,
      thudFired: false,
      settled: false,
    });
  }

  function createWeaponsState() {
    const map = {};
    for (let i = 0; i < WEAPON_ORDER.length; i += 1) {
      const w = WEAPONS[WEAPON_ORDER[i]];
      map[w.id] = {
        mag: w.magSize,
        reserve: w.reserveMax,
      };
    }
    return map;
  }

  const hero = {
    x: 0,
    y: 0,
    z: 10.6,
    vx: 0,
    vz: 0,
    yaw: 0,
    aimX: 0,
    aimZ: 2.0,
    hp: 100,
    maxHp: 100,
    stamina: 100,
    maxStamina: 100,
    staminaDelay: 0,
    rollTimer: 0,
    rollCooldown: 0,
    rollDirX: 0,
    rollDirZ: -1,
    invulnTimer: 0,
    weaponId: 'as-val',
    weaponsState: createWeaponsState(),
    reloadTimer: 0,
    reloadDuration: 1.42,
    fireCooldown: 0,
    recoilKick: 0,
    muzzleFlashTimer: 0,
    grenades: 4,
    maxGrenades: 5,
    grenadeCooldown: 0,
    stridePhase: 0,
    hitFlash: 0,
    alive: true,
    score: 0,
    kills: 0,
    barrelKills: 0,
    barrelsDetonated: 0,
    barriersShattered: 0,
    cratesBroken: 0,
    shotsFired: 0,
    shotsHit: 0,
    combo: 0,
    maxCombo: 0,
    comboTimer: 0,
    laserDist: 22,
    laserHitKind: 'none',
    autoLockTargetId: null,
  };

  const susp = {
    heave: 0,
    heaveVel: 0,
    roll: 0,
    pitch: 0,
    slipAngle: 0,
    isDrifting: false,
    wheelCompression: [0.02, 0.02, 0.02, 0.02],
  };

  function emit(type, payload) {
    onEvent(type, payload);
  }

  function resetProps() {
    props = PROP_BLUEPRINTS.map((bp) => {
      const spec = PROP_SPECS[bp.kind];
      return {
        id: bp.id,
        kind: bp.kind,
        x: bp.x,
        z: bp.z,
        yaw: bp.yaw,
        hx: spec.hx,
        hz: spec.hz,
        height: spec.height,
        hp: spec.maxHp,
        maxHp: spec.maxHp,
        explosive: spec.explosive,
        debrisKind: spec.debrisKind,
        debrisCount: spec.debrisCount,
        sector: bp.sector,
        intact: true,
        hitFlash: 0,
        burningTimer: 0,
        sparkAccum: 0,
      };
    });
    emit('props-reset', { count: props.length });
  }

  function clearRagdolls() {
    for (let i = 0; i < ragdolls.length; i += 1) {
      ragdolls[i].active = false;
    }
    ragdollCursor = 0;
  }

  function spawnRagdoll(enemy, impX, impY, impZ, explosive) {
    const slot = ragdolls[ragdollCursor];
    ragdollCursor = (ragdollCursor + 1) % MAX_RAGDOLLS;

    const mag = Math.hypot(impX, impZ);
    const nx = mag > 1e-4 ? impX / mag : Math.sin(enemy.yaw);
    const nz = mag > 1e-4 ? impZ / mag : Math.cos(enemy.yaw);
    const launchSpeed = explosive ? clamp(mag, 8.5, 19.0) : clamp(mag, 4.2, 13.5);

    slot.active = true;
    slot.archetype = enemy.archetype;
    slot.scale = enemy.scale;
    slot.x = enemy.x;
    slot.y = 0.92 * enemy.scale;
    slot.z = enemy.z;
    slot.vx = nx * launchSpeed + (rng() - 0.5) * 1.4;
    slot.vy = explosive ? clamp(impY, 5.4, 10.2) : clamp(impY, 2.2, 4.8);
    slot.vz = nz * launchSpeed + (rng() - 0.5) * 1.4;
    slot.yaw = enemy.yaw;
    slot.pitch = 0.12;
    slot.roll = (rng() - 0.5) * 0.4;
    slot.wy = (rng() - 0.5) * (explosive ? 11.0 : 5.5);
    slot.wp = explosive ? 6.5 + rng() * 5.0 : 3.2 + rng() * 2.5;
    slot.wr = (rng() - 0.5) * (explosive ? 9.5 : 4.6);
    slot.headPitch = (rng() - 0.5) * 0.45;
    slot.headRoll = (rng() - 0.5) * 0.55;
    slot.armLPitch = -0.7 - rng() * 0.8;
    slot.armLRoll = 0.5 + rng() * 0.7;
    slot.armRPitch = -0.6 - rng() * 0.9;
    slot.armRRoll = -0.5 - rng() * 0.7;
    slot.legLPitch = 0.25 + rng() * 0.5;
    slot.legRPitch = -0.25 - rng() * 0.5;
    slot.age = 0;
    slot.maxAge = RAGDOLL_LIFETIME;
    slot.bounces = 0;
    slot.thudFired = false;
    slot.settled = false;

    emit('ragdoll-spawn', {
      slot: slot.slot,
      archetype: slot.archetype,
      x: slot.x,
      y: slot.y,
      z: slot.z,
      explosive: Boolean(explosive),
    });
    return slot;
  }

  function hasLineOfSight(x0, z0, x1, z1) {
    for (let i = 0; i < props.length; i += 1) {
      const p = props[i];
      if (!p.intact) continue;
      if (segmentVsObbHit(x0, z0, x1, z1, p.x, p.z, p.hx, p.hz, p.yaw)) {
        return false;
      }
    }
    return true;
  }

  function resolveCircleCollisions(entity, radius) {
    entity.x = clamp(entity.x, ARENA.minX + radius, ARENA.maxX - radius);
    entity.z = clamp(entity.z, ARENA.minZ + radius, ARENA.maxZ - radius);

    for (let i = 0; i < FENCE_SEGMENTS.length; i += 1) {
      const f = FENCE_SEGMENTS[i];
      if (!f.blocksMove) continue;
      const push = circleVsObbPush(entity.x, entity.z, radius, f.x, f.z, f.hx, f.hz, 0);
      if (push) {
        entity.x += push.px;
        entity.z += push.pz;
      }
    }

    for (let i = 0; i < props.length; i += 1) {
      const p = props[i];
      if (!p.intact) continue;
      const push = circleVsObbPush(entity.x, entity.z, radius, p.x, p.z, p.hx, p.hz, p.yaw);
      if (push) {
        entity.x += push.px;
        entity.z += push.pz;
      }
    }

    entity.x = clamp(entity.x, ARENA.minX + radius, ARENA.maxX - radius);
    entity.z = clamp(entity.z, ARENA.minZ + radius, ARENA.maxZ - radius);
  }

  function spawnEnemy(archetypeId, x, z, sector = 1) {
    const spec = ENEMY_ARCHETYPES[archetypeId] || ENEMY_ARCHETYPES.rifleman;
    const id = nextEntityId;
    nextEntityId += 1;
    const e = {
      id,
      archetype: spec.id,
      name: spec.name,
      x: clamp(x, ARENA.minX + 1.2, ARENA.maxX - 1.2),
      y: 0,
      z: clamp(z, ARENA.minZ + 1.2, ARENA.maxZ - 1.2),
      vx: 0,
      vz: 0,
      yaw: Math.PI,
      hp: spec.hp,
      maxHp: spec.hp,
      radius: spec.radius,
      scale: spec.scale,
      speed: spec.speed,
      hasShield: spec.hasShield,
      isBoss: spec.isBoss,
      sector,
      fireCooldown: 0.65 + rng() * 0.85,
      burstRemaining: 0,
      burstTimer: 0,
      strafeDir: rng() < 0.5 ? -1 : 1,
      strafeTimer: 1.2 + rng() * 1.6,
      hitFlash: 0,
      muzzleFlashTimer: 0,
      stridePhase: rng() * Math.PI * 2,
      alive: true,
    };
    resolveCircleCollisions(e, e.radius);
    enemies.push(e);
    return e;
  }

  function spawnWave(index) {
    waveIndex = index;
    const count = mode === 'sandbox' ? 4 : Math.min(11, 3 + index * 2);
    const spawnPoints = [
      [-18, -12], [-9, -13], [0, -13.5], [9, -13], [18, -12],
      [-21, -4], [21, -4], [-14, -7], [14, -7], [0, -9.5], [-6, -11], [6, -11],
    ];

    for (let i = 0; i < count; i += 1) {
      const sp = spawnPoints[(i * 3 + index) % spawnPoints.length];
      let arch = 'rifleman';
      if (mode === 'sandbox') {
        arch = i === 0 ? 'rifleman' : i === 1 ? 'breacher' : i === 2 ? 'shield' : 'rifleman';
      } else if (index >= 5 && i === 0) {
        arch = 'juggernaut';
      } else if (index >= 3 && i % 4 === 1) {
        arch = 'shield';
      } else if (index >= 2 && i % 3 === 2) {
        arch = 'breacher';
      }
      spawnEnemy(arch, sp[0] + (rng() - 0.5) * 2.4, sp[1] + (rng() - 0.5) * 1.6, 1);
    }

    emit('wave-spawn', {
      wave: waveIndex,
      count,
      hasBoss: index >= 5 && mode !== 'sandbox',
    });
  }

  function spawnRaidSector(sec) {
    sectorIndex = sec;
    if (sec === 1) {
      spawnEnemy('rifleman', -10.5, 2.2, 1);
      spawnEnemy('rifleman', 9.2, 1.8, 1);
      spawnEnemy('breacher', -1.8, -1.6, 1);
      spawnEnemy('rifleman', 6.4, -2.5, 1);
      emit('sector-start', { sector: 1, label: 'SECTOR 01 · C-02 COVER TEST' });
    } else if (sec === 2) {
      spawnEnemy('shield', -4.4, -7.2, 2);
      spawnEnemy('rifleman', 6.2, -7.5, 2);
      spawnEnemy('breacher', -13.5, -5.8, 2);
      spawnEnemy('rifleman', 14.5, -5.5, 2);
      spawnEnemy('shield', 2.2, -9.8, 2);
      emit('sector-start', { sector: 2, label: 'SECTOR 02 · IMPACT ZONE' });
    } else {
      spawnEnemy('juggernaut', 0.5, -12.6, 3);
      spawnEnemy('shield', -9.2, -11.4, 3);
      spawnEnemy('breacher', 11.4, -11.2, 3);
      spawnEnemy('rifleman', -17.0, -10.2, 3);
      spawnEnemy('rifleman', 17.5, -10.0, 3);
      emit('sector-start', { sector: 3, label: 'SECTOR 03 · JUGGERNAUT PROTOCOL' });
    }
  }

  function spawnPickup(x, z, kind) {
    if (pickups.length >= 10) pickups.shift();
    pickups.push({
      id: nextEntityId++,
      x: clamp(x, ARENA.minX + 1.5, ARENA.maxX - 1.5),
      z: clamp(z, ARENA.minZ + 1.5, ARENA.maxZ - 1.5),
      kind,
      age: 0,
      maxAge: 24,
    });
  }

  function destroyProp(prop, impX, impZ, cause) {
    if (!prop.intact) return;
    prop.intact = false;
    prop.hp = 0;
    prop.burningTimer = 0;

    if (prop.explosive) {
      hero.barrelsDetonated += 1;
      hero.score += 75;
      pendingBlasts.push({
        x: prop.x,
        z: prop.z,
        radius: 6.6,
        maxDamage: 195,
        delay: cause === 'chain' ? 0.11 : 0.0,
        source: 'barrel',
        propId: prop.id,
      });
    } else if (prop.kind === 'barrier-white' || prop.kind === 'barrier-orange') {
      hero.barriersShattered += 1;
      hero.score += 40;
      shakeIntensity = Math.max(shakeIntensity, 0.36);
      emit('prop-destroy', {
        id: prop.id,
        kind: prop.kind,
        debrisKind: prop.debrisKind,
        debrisCount: prop.debrisCount,
        x: prop.x,
        z: prop.z,
        yaw: prop.yaw,
        impX,
        impZ,
        cause,
      });
    } else {
      hero.cratesBroken += 1;
      hero.score += 25;
      emit('prop-destroy', {
        id: prop.id,
        kind: prop.kind,
        debrisKind: prop.debrisKind,
        debrisCount: prop.debrisCount,
        x: prop.x,
        z: prop.z,
        yaw: prop.yaw,
        impX,
        impZ,
        cause,
      });
    }
  }

  function damageProp(prop, amount, impX, impZ, cause = 'bullet') {
    if (!prop || !prop.intact) return;
    prop.hp -= amount;
    prop.hitFlash = 0.12;
    if (prop.explosive && prop.hp > 0 && prop.hp <= prop.maxHp * 0.7) {
      prop.burningTimer = Math.max(prop.burningTimer, 1.35);
    }
    emit('prop-hit', {
      id: prop.id,
      kind: prop.kind,
      x: prop.x,
      z: prop.z,
      hp: Math.max(0, prop.hp),
      maxHp: prop.maxHp,
      impX,
      impZ,
    });
    if (prop.hp <= 0) {
      destroyProp(prop, impX, impZ, cause);
    }
  }

  function damageEnemy(enemy, amount, impX, impY, impZ, explosive = false) {
    if (!enemy || !enemy.alive) return;
    enemy.hp -= amount;
    enemy.hitFlash = 0.14;
    emit('enemy-hit', {
      id: enemy.id,
      archetype: enemy.archetype,
      x: enemy.x,
      y: 1.05 * enemy.scale,
      z: enemy.z,
      damage: amount,
      hp: Math.max(0, enemy.hp),
      maxHp: enemy.maxHp,
      explosive,
    });

    if (enemy.hp <= 0) {
      enemy.alive = false;
      hero.kills += 1;
      if (explosive) hero.barrelKills += 1;
      hero.combo += 1;
      hero.maxCombo = Math.max(hero.maxCombo, hero.combo);
      hero.comboTimer = 4.2;
      const spec = ENEMY_ARCHETYPES[enemy.archetype] || ENEMY_ARCHETYPES.rifleman;
      const bonus = Math.round(spec.score * (1 + Math.min(2.0, (hero.combo - 1) * 0.18)));
      hero.score += bonus;
      hitStopTimer = Math.max(hitStopTimer, enemy.isBoss ? 0.05 : 0.024);
      shakeIntensity = Math.max(shakeIntensity, enemy.isBoss ? 0.7 : explosive ? 0.52 : 0.24);

      spawnRagdoll(enemy, impX, impY, impZ, explosive);
      emit('enemy-kill', {
        id: enemy.id,
        archetype: enemy.archetype,
        isBoss: enemy.isBoss,
        x: enemy.x,
        y: 1.1 * enemy.scale,
        z: enemy.z,
        score: bonus,
        combo: hero.combo,
        explosive,
      });

      if (mode !== 'sandbox') {
        const roll = rng();
        if (enemy.isBoss || roll < 0.26) {
          spawnPickup(enemy.x, enemy.z, hero.hp < 65 && roll < 0.14 ? 'medkit' : 'ammo');
        }
      }
    }
  }

  function damageHero(amount, srcX, srcZ) {
    if (!hero.alive || hero.invulnTimer > 0) return;
    if (mode === 'sandbox' && hero.hp - amount < 25) {
      hero.hp = 25;
      hero.hitFlash = 0.14;
      emit('hero-hurt', { x: hero.x, z: hero.z, hp: hero.hp, amount });
      return;
    }
    hero.hp = Math.max(0, hero.hp - amount);
    hero.hitFlash = 0.22;
    shakeIntensity = Math.max(shakeIntensity, 0.34);
    emit('hero-hurt', { x: hero.x, z: hero.z, srcX, srcZ, hp: hero.hp, amount });

    if (hero.hp <= 0) {
      hero.alive = false;
      finished = true;
      emit('run-finish', {
        won: false,
        mode,
        score: hero.score,
        kills: hero.kills,
        barrelKills: hero.barrelKills,
        wave: waveIndex,
        sector: sectorIndex,
        sectorsCleared: mode === 'raid' ? Math.max(0, sectorIndex - 1) : 0,
        maxCombo: hero.maxCombo,
        barrelsDetonated: hero.barrelsDetonated,
        barriersShattered: hero.barriersShattered,
        timeSec: elapsed,
        accuracy: hero.shotsFired > 0 ? Math.round((hero.shotsHit / hero.shotsFired) * 100) : 0,
      });
    }
  }

  function executeBlast(x, z, radius, maxDamage, source) {
    shakeIntensity = Math.max(shakeIntensity, source === 'barrel' ? 0.92 : 0.76);
    hitStopTimer = Math.max(hitStopTimer, 0.025);
    emit('explosion', {
      x,
      z,
      radius,
      source,
    });

    for (let i = 0; i < enemies.length; i += 1) {
      const e = enemies[i];
      if (!e.alive) continue;
      const dx = e.x - x;
      const dz = e.z - z;
      const dist = Math.hypot(dx, dz);
      if (dist <= radius + e.radius) {
        const falloff = clamp(1 - dist / (radius + e.radius), 0.2, 1.0);
        const dmg = Math.round(maxDamage * falloff);
        const nx = dist > 1e-4 ? dx / dist : rng() - 0.5;
        const nz = dist > 1e-4 ? dz / dist : rng() - 0.5;
        const force = 11.5 + falloff * 11.0;
        damageEnemy(e, dmg, nx * force, 6.2 + falloff * 4.2, nz * force, true);
      }
    }

    for (let i = 0; i < props.length; i += 1) {
      const p = props[i];
      if (!p.intact) continue;
      const dx = p.x - x;
      const dz = p.z - z;
      const dist = Math.hypot(dx, dz);
      if (dist <= radius + Math.max(p.hx, p.hz)) {
        const falloff = clamp(1 - dist / (radius + 1.4), 0.25, 1.0);
        const nx = dist > 1e-4 ? dx / dist : 0;
        const nz = dist > 1e-4 ? dz / dist : -1;
        damageProp(p, maxDamage * 1.15 * falloff, nx * 12 * falloff, nz * 12 * falloff, 'chain');
      }
    }

    const hdx = hero.x - x;
    const hdz = hero.z - z;
    const hDist = Math.hypot(hdx, hdz);
    if (hDist < radius * 0.72) {
      const falloff = clamp(1 - hDist / (radius * 0.72), 0.1, 1.0);
      damageHero(Math.round(32 * falloff), x, z);
    }
  }

  function startReload() {
    if (!hero.alive || hero.reloadTimer > 0) return false;
    const w = WEAPONS[hero.weaponId];
    const ws = hero.weaponsState[hero.weaponId];
    if (ws.mag >= w.magSize) return false;
    if (mode !== 'sandbox' && ws.reserve <= 0) return false;
    hero.reloadDuration = w.reloadTime;
    hero.reloadTimer = w.reloadTime;
    emit('reload-start', { weaponId: w.id, duration: w.reloadTime });
    return true;
  }

  function selectWeapon(id) {
    if (!WEAPONS[id]) return hero.weaponId;
    if (hero.weaponId === id) return id;
    hero.weaponId = id;
    hero.reloadTimer = 0;
    hero.fireCooldown = Math.min(hero.fireCooldown, 0.12);
    emit('weapon-switch', { weaponId: id, weapon: WEAPONS[id] });
    return id;
  }

  function cycleWeapon() {
    const idx = WEAPON_ORDER.indexOf(hero.weaponId);
    const nextId = WEAPON_ORDER[(idx + 1) % WEAPON_ORDER.length];
    return selectWeapon(nextId);
  }

  function triggerRoll(dirX, dirZ) {
    if (!hero.alive || hero.rollTimer > 0 || hero.rollCooldown > 0) return false;
    if (hero.stamina < ROLL_COST && mode !== 'sandbox') return false;
    let rx = dirX;
    let rz = dirZ;
    const len = Math.hypot(rx, rz);
    if (len < 0.1) {
      rx = Math.sin(hero.yaw);
      rz = -Math.cos(hero.yaw);
    } else {
      rx /= len;
      rz /= len;
    }
    hero.rollDirX = rx;
    hero.rollDirZ = rz;
    hero.rollTimer = ROLL_DURATION;
    hero.rollCooldown = 0.48;
    hero.invulnTimer = ROLL_DURATION + 0.04;
    if (mode !== 'sandbox') {
      hero.stamina = Math.max(0, hero.stamina - ROLL_COST);
    }
    hero.staminaDelay = STAMINA_REGEN_DELAY;
    emit('dodge-roll', { x: hero.x, z: hero.z, dx: rx, dz: rz });
    return true;
  }

  function throwGrenade(targetX, targetZ) {
    if (!hero.alive || hero.grenadeCooldown > 0) return false;
    if (hero.grenades <= 0 && mode !== 'sandbox') return false;
    if (mode !== 'sandbox') hero.grenades -= 1;
    hero.grenadeCooldown = 0.72;

    const tx = Number.isFinite(targetX) ? targetX : hero.aimX;
    const tz = Number.isFinite(targetZ) ? targetZ : hero.aimZ;
    const dx = tx - hero.x;
    const dz = tz - hero.z;
    const dist = clamp(Math.hypot(dx, dz), 3.0, 18.0);
    const nx = dist > 1e-4 ? dx / Math.max(1e-4, Math.hypot(dx, dz)) : Math.sin(hero.yaw);
    const nz = dist > 1e-4 ? dz / Math.max(1e-4, Math.hypot(dx, dz)) : -Math.cos(hero.yaw);
    const horizSpeed = clamp(dist * 1.15, 7.5, 19.5);

    grenades.push({
      id: nextEntityId++,
      x: hero.x + nx * 0.55,
      y: 1.25,
      z: hero.z + nz * 0.55,
      vx: nx * horizSpeed,
      vy: 6.2,
      vz: nz * horizSpeed,
      spinX: 6.0,
      spinZ: 4.5,
      rx: 0,
      rz: 0,
      fuse: 1.38,
      bounces: 0,
    });
    emit('grenade-throw', { x: hero.x, z: hero.z, tx, tz });
    return true;
  }

  function fireHeroWeapon() {
    if (!hero.alive || hero.rollTimer > 0 || hero.reloadTimer > 0 || hero.fireCooldown > 0) return false;
    const w = WEAPONS[hero.weaponId];
    const ws = hero.weaponsState[hero.weaponId];
    if (ws.mag <= 0) {
      startReload();
      return false;
    }

    if (mode !== 'sandbox') {
      ws.mag = Math.max(0, ws.mag - 1);
    } else {
      ws.mag = ws.mag > 1 ? ws.mag - 1 : w.magSize;
    }
    hero.fireCooldown = 1 / w.fireRate;
    hero.recoilKick = clamp(hero.recoilKick + w.recoilKick, 0, 1.0);
    hero.muzzleFlashTimer = 0.055;
    hero.shotsFired += 1;

    const fx = Math.sin(hero.yaw);
    const fz = -Math.cos(hero.yaw);
    const rx = Math.cos(hero.yaw);
    const rz = Math.sin(hero.yaw);
    const muzzleX = hero.x + fx * 0.88 + rx * 0.16;
    const muzzleZ = hero.z + fz * 0.88 + rz * 0.16;

    for (let p = 0; p < w.pellets; p += 1) {
      const spreadOff = (rng() - 0.5) * 2 * w.spread;
      const shotYaw = hero.yaw + spreadOff;
      const vx = Math.sin(shotYaw) * w.speed;
      const vz = -Math.cos(shotYaw) * w.speed;
      projectiles.push({
        id: nextEntityId++,
        owner: 'hero',
        weaponId: w.id,
        x: muzzleX,
        y: 1.15,
        z: muzzleZ,
        prevX: muzzleX,
        prevZ: muzzleZ,
        vx,
        vz,
        damage: w.damage,
        barrierDmg: w.barrierDmg,
        impulse: w.impulse,
        color: w.tracerColor,
        life: w.range / w.speed,
      });
    }

    emit('weapon-fire', {
      weaponId: w.id,
      x: muzzleX,
      y: 1.15,
      z: muzzleZ,
      yaw: hero.yaw,
      rx,
      rz,
      suppressed: w.suppressed,
      pellets: w.pellets,
    });

    if (ws.mag <= 0 && (mode === 'sandbox' || ws.reserve > 0)) {
      startReload();
    }
    return true;
  }

  function computeAutoAimTarget() {
    let bestEnemy = null;
    let bestScore = Infinity;
    for (let i = 0; i < enemies.length; i += 1) {
      const e = enemies[i];
      if (!e.alive) continue;
      const d = Math.hypot(e.x - hero.x, e.z - hero.z);
      if (d > 29) continue;
      const visible = hasLineOfSight(hero.x, hero.z, e.x, e.z);
      const score = d + (visible ? 0 : 12);
      if (score < bestScore) {
        bestScore = score;
        bestEnemy = e;
      }
    }

    let bestBarrel = null;
    let bestBarrelScore = Infinity;
    for (let i = 0; i < props.length; i += 1) {
      const p = props[i];
      if (!p.intact || !p.explosive) continue;
      const d = Math.hypot(p.x - hero.x, p.z - hero.z);
      if (d > 24 || d < 4.5) continue;
      let nearEnemies = 0;
      for (let j = 0; j < enemies.length; j += 1) {
        const e = enemies[j];
        if (!e.alive) continue;
        if (Math.hypot(e.x - p.x, e.z - p.z) <= 5.4) nearEnemies += 1;
      }
      if (nearEnemies > 0 && hasLineOfSight(hero.x, hero.z, p.x, p.z)) {
        const bScore = d - nearEnemies * 4.5;
        if (bScore < bestBarrelScore) {
          bestBarrelScore = bScore;
          bestBarrel = p;
        }
      }
    }

    if (bestBarrel && (!bestEnemy || bestBarrelScore < bestScore - 1.0)) {
      hero.autoLockTargetId = bestBarrel.id;
      return { x: bestBarrel.x, z: bestBarrel.z, kind: 'barrel' };
    }
    if (bestEnemy) {
      hero.autoLockTargetId = bestEnemy.id;
      return { x: bestEnemy.x, z: bestEnemy.z, kind: 'enemy' };
    }
    hero.autoLockTargetId = null;
    return null;
  }

  function updateLaserSight() {
    const fx = Math.sin(hero.yaw);
    const fz = -Math.cos(hero.yaw);
    const rx = Math.cos(hero.yaw);
    const rz = Math.sin(hero.yaw);
    const sx = hero.x + fx * 0.88 + rx * 0.16;
    const sz = hero.z + fz * 0.88 + rz * 0.16;
    const maxRange = 28;
    const ex = sx + fx * maxRange;
    const ez = sz + fz * maxRange;

    let bestT = 1.0;
    let hitKind = 'none';

    for (let i = 0; i < props.length; i += 1) {
      const p = props[i];
      if (!p.intact) continue;
      const hit = segmentVsObbHit(sx, sz, ex, ez, p.x, p.z, p.hx, p.hz, p.yaw);
      if (hit && hit.t < bestT) {
        bestT = hit.t;
        hitKind = p.explosive ? 'barrel' : 'prop';
      }
    }

    for (let i = 0; i < enemies.length; i += 1) {
      const e = enemies[i];
      if (!e.alive) continue;
      const hit = segmentVsCircleHit(sx, sz, ex, ez, e.x, e.z, e.radius + 0.08);
      if (hit && hit.t < bestT) {
        bestT = hit.t;
        hitKind = 'enemy';
      }
    }

    hero.laserDist = clamp(bestT * maxRange, 0.4, maxRange);
    hero.laserHitKind = hitKind;
  }

  function stepEnemies(dt) {
    for (let i = 0; i < enemies.length; i += 1) {
      const e = enemies[i];
      if (!e.alive) continue;
      const spec = ENEMY_ARCHETYPES[e.archetype] || ENEMY_ARCHETYPES.rifleman;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.muzzleFlashTimer = Math.max(0, e.muzzleFlashTimer - dt);
      e.strafeTimer -= dt;
      if (e.strafeTimer <= 0) {
        e.strafeTimer = 1.1 + rng() * 1.6;
        e.strafeDir = -e.strafeDir;
      }

      const dx = hero.x - e.x;
      const dz = hero.z - e.z;
      const dist = Math.hypot(dx, dz) || 1;
      const nx = dx / dist;
      const nz = dz / dist;
      const desiredYaw = Math.atan2(nx, -nz);
      e.yaw = lerpAngle(e.yaw, desiredYaw, Math.min(1, dt * (e.hasShield ? 5.2 : 8.5)));

      const los = hasLineOfSight(e.x, e.z, hero.x, hero.z);
      let moveX = 0;
      let moveZ = 0;

      if (dist > spec.preferredDist + 1.4 || !los) {
        moveX += nx;
        moveZ += nz;
      } else if (dist < spec.preferredDist - 2.0 && !e.hasShield && e.archetype !== 'breacher') {
        moveX -= nx * 0.65;
        moveZ -= nz * 0.65;
      }

      const perpX = -nz * e.strafeDir;
      const perpZ = nx * e.strafeDir;
      const strafeWeight = e.hasShield ? 0.25 : 0.65;
      moveX += perpX * strafeWeight;
      moveZ += perpZ * strafeWeight;

      for (let j = 0; j < enemies.length; j += 1) {
        if (i === j || !enemies[j].alive) continue;
        const ox = e.x - enemies[j].x;
        const oz = e.z - enemies[j].z;
        const od = Math.hypot(ox, oz);
        const minSep = e.radius + enemies[j].radius + 0.55;
        if (od > 1e-4 && od < minSep) {
          const push = (minSep - od) / minSep;
          moveX += (ox / od) * push * 1.5;
          moveZ += (oz / od) * push * 1.5;
        }
      }

      const mLen = Math.hypot(moveX, moveZ);
      if (mLen > 1e-4) {
        e.vx = (moveX / mLen) * e.speed;
        e.vz = (moveZ / mLen) * e.speed;
        e.x += e.vx * dt;
        e.z += e.vz * dt;
        e.stridePhase += dt * e.speed * 2.25;
      } else {
        e.vx = 0;
        e.vz = 0;
      }
      resolveCircleCollisions(e, e.radius);

      e.fireCooldown -= dt;
      if (e.burstRemaining > 0) {
        e.burstTimer -= dt;
        if (e.burstTimer <= 0) {
          const shotCount = spec.burstGap <= 0 ? e.burstRemaining : 1;
          for (let s = 0; s < shotCount; s += 1) {
            const aimYaw = desiredYaw + (rng() - 0.5) * 2 * spec.spread;
            const sx = e.x + Math.sin(e.yaw) * (0.72 * e.scale);
            const sz = e.z - Math.cos(e.yaw) * (0.72 * e.scale);
            projectiles.push({
              id: nextEntityId++,
              owner: 'enemy',
              archetype: e.archetype,
              x: sx,
              y: 1.12 * e.scale,
              z: sz,
              prevX: sx,
              prevZ: sz,
              vx: Math.sin(aimYaw) * spec.bulletSpeed,
              vz: -Math.cos(aimYaw) * spec.bulletSpeed,
              damage: spec.damage,
              barrierDmg: 9,
              impulse: 6.0,
              color: 0xff5a38,
              life: spec.range / spec.bulletSpeed,
            });
          }
          e.muzzleFlashTimer = 0.06;
          emit('enemy-fire', {
            id: e.id,
            archetype: e.archetype,
            x: e.x,
            z: e.z,
            yaw: e.yaw,
          });
          e.burstRemaining = spec.burstGap <= 0 ? 0 : e.burstRemaining - 1;
          e.burstTimer = spec.burstGap;
        }
      } else if (e.fireCooldown <= 0 && dist <= spec.range && los && hero.alive) {
        e.burstRemaining = spec.burstCount;
        e.burstTimer = 0.08;
        e.fireCooldown = spec.fireCooldown * (0.85 + rng() * 0.35);
      }
    }
  }

  function stepProjectiles(dt) {
    for (let i = projectiles.length - 1; i >= 0; i -= 1) {
      const b = projectiles[i];
      b.life -= dt;
      if (b.life <= 0) {
        projectiles.splice(i, 1);
        continue;
      }

      b.prevX = b.x;
      b.prevZ = b.z;
      const nextX = b.x + b.vx * dt;
      const nextZ = b.z + b.vz * dt;

      if (nextX < ARENA.minX || nextX > ARENA.maxX || nextZ < ARENA.minZ || nextZ > ARENA.maxZ) {
        emit('bullet-impact', { x: clamp(nextX, ARENA.minX, ARENA.maxX), y: b.y, z: clamp(nextZ, ARENA.minZ, ARENA.maxZ), surface: 'concrete' });
        projectiles.splice(i, 1);
        continue;
      }

      let bestT = 2.0;
      let hitType = null;
      let hitObj = null;
      let hitPos = null;

      for (let pIdx = 0; pIdx < props.length; pIdx += 1) {
        const p = props[pIdx];
        if (!p.intact) continue;
        const h = segmentVsObbHit(b.prevX, b.prevZ, nextX, nextZ, p.x, p.z, p.hx, p.hz, p.yaw);
        if (h && h.t < bestT) {
          bestT = h.t;
          hitType = 'prop';
          hitObj = p;
          hitPos = h;
        }
      }

      if (b.owner === 'hero') {
        for (let eIdx = 0; eIdx < enemies.length; eIdx += 1) {
          const e = enemies[eIdx];
          if (!e.alive) continue;
          const h = segmentVsCircleHit(b.prevX, b.prevZ, nextX, nextZ, e.x, e.z, e.radius + 0.08);
          if (h && h.t < bestT) {
            bestT = h.t;
            hitType = 'enemy';
            hitObj = e;
            hitPos = h;
          }
        }
      } else if (hero.alive && hero.invulnTimer <= 0) {
        const h = segmentVsCircleHit(b.prevX, b.prevZ, nextX, nextZ, hero.x, hero.z, HERO_RADIUS + 0.05);
        if (h && h.t < bestT) {
          bestT = h.t;
          hitType = 'hero';
          hitObj = hero;
          hitPos = h;
        }
      }

      if (hitType === 'prop') {
        const bSpd = Math.hypot(b.vx, b.vz) || 1;
        const impX = (b.vx / bSpd) * b.impulse;
        const impZ = (b.vz / bSpd) * b.impulse;
        const dmg =
          hitObj.kind === 'barrier-white' || hitObj.kind === 'barrier-orange'
            ? b.barrierDmg
            : b.damage;
        damageProp(hitObj, dmg, impX, impZ, 'bullet');
        emit('bullet-impact', {
          x: hitPos.x,
          y: b.y,
          z: hitPos.z,
          surface: hitObj.explosive ? 'metal' : hitObj.debrisKind === 'wood' ? 'wood' : 'concrete',
        });
        projectiles.splice(i, 1);
      } else if (hitType === 'enemy') {
        const e = hitObj;
        const bSpd = Math.hypot(b.vx, b.vz) || 1;
        const dirX = b.vx / bSpd;
        const dirZ = b.vz / bSpd;

        let blockedByShield = false;
        if (e.hasShield) {
          const eFwdX = Math.sin(e.yaw);
          const eFwdZ = -Math.cos(e.yaw);
          const facingDot = -(dirX * eFwdX + dirZ * eFwdZ);
          if (facingDot > 0.56) {
            blockedByShield = true;
          }
        }

        if (blockedByShield) {
          emit('shield-ricochet', { x: hitPos.x, y: b.y, z: hitPos.z, enemyId: e.id });
          emit('bullet-impact', { x: hitPos.x, y: b.y, z: hitPos.z, surface: 'shield' });
        } else {
          hero.shotsHit += 1;
          damageEnemy(e, b.damage, dirX * b.impulse, 2.8, dirZ * b.impulse, false);
        }
        projectiles.splice(i, 1);
      } else if (hitType === 'hero') {
        damageHero(b.damage, b.prevX, b.prevZ);
        projectiles.splice(i, 1);
      } else {
        b.x = nextX;
        b.z = nextZ;
      }
    }
  }

  function stepGrenades(dt) {
    for (let i = grenades.length - 1; i >= 0; i -= 1) {
      const g = grenades[i];
      g.fuse -= dt;
      g.vy -= 19.5 * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.z += g.vz * dt;
      g.rx += g.spinX * dt;
      g.rz += g.spinZ * dt;

      if (g.y < 0.14) {
        g.y = 0.14;
        if (Math.abs(g.vy) > 1.3) {
          g.vy = -g.vy * 0.48;
          g.vx *= 0.72;
          g.vz *= 0.72;
          g.bounces += 1;
          emit('grenade-bounce', { x: g.x, z: g.z, speed: Math.abs(g.vy) });
        } else {
          g.vy = 0;
          g.vx *= Math.max(0, 1 - dt * 5.2);
          g.vz *= Math.max(0, 1 - dt * 5.2);
        }
      }

      if (g.x < ARENA.minX + 0.2 || g.x > ARENA.maxX - 0.2) {
        g.x = clamp(g.x, ARENA.minX + 0.2, ARENA.maxX - 0.2);
        g.vx = -g.vx * 0.55;
      }
      if (g.z < ARENA.minZ + 0.2 || g.z > ARENA.maxZ - 0.2) {
        g.z = clamp(g.z, ARENA.minZ + 0.2, ARENA.maxZ - 0.2);
        g.vz = -g.vz * 0.55;
      }

      for (let pIdx = 0; pIdx < props.length; pIdx += 1) {
        const p = props[pIdx];
        if (!p.intact || g.y > p.height + 0.18) continue;
        const push = circleVsObbPush(g.x, g.z, 0.18, p.x, p.z, p.hx, p.hz, p.yaw);
        if (push) {
          g.x += push.px;
          g.z += push.pz;
          const pLen = Math.hypot(push.px, push.pz) || 1;
          const nx = push.px / pLen;
          const nz = push.pz / pLen;
          const dot = g.vx * nx + g.vz * nz;
          if (dot < 0) {
            g.vx -= 1.6 * dot * nx;
            g.vz -= 1.6 * dot * nz;
            emit('grenade-bounce', { x: g.x, z: g.z, speed: Math.abs(dot) });
          }
        }
      }

      if (g.fuse <= 0) {
        const bx = g.x;
        const bz = g.z;
        grenades.splice(i, 1);
        executeBlast(bx, bz, 6.2, 215, 'grenade');
      }
    }
  }

  function stepPendingBlasts(dt) {
    for (let i = pendingBlasts.length - 1; i >= 0; i -= 1) {
      const b = pendingBlasts[i];
      b.delay -= dt;
      if (b.delay <= 0) {
        pendingBlasts.splice(i, 1);
        executeBlast(b.x, b.z, b.radius, b.maxDamage, b.source);
      }
    }
  }

  function stepBurningProps(dt) {
    for (let i = 0; i < props.length; i += 1) {
      const p = props[i];
      if (!p.intact) continue;
      if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
      if (p.burningTimer > 0) {
        p.burningTimer -= dt;
        p.sparkAccum += dt;
        if (p.sparkAccum >= 0.08) {
          p.sparkAccum = 0;
          emit('barrel-vent', { x: p.x, z: p.z, y: p.height * 0.85 });
        }
        if (p.burningTimer <= 0) {
          destroyProp(p, 0, 0, 'burn');
        }
      }
    }
  }

  function stepRagdolls(dt) {
    for (let i = 0; i < ragdolls.length; i += 1) {
      const r = ragdolls[i];
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.maxAge) {
        r.active = false;
        continue;
      }
      if (r.settled) continue;

      r.vy -= 21.5 * dt;
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.z += r.vz * dt;
      r.yaw += r.wy * dt;
      r.pitch = clamp(r.pitch + r.wp * dt, -Math.PI * 0.52, Math.PI * 0.52);
      r.roll = clamp(r.roll + r.wr * dt, -Math.PI * 0.48, Math.PI * 0.48);

      const floorY = 0.22 * r.scale;
      if (r.y <= floorY) {
        r.y = floorY;
        const impactVy = Math.abs(r.vy);
        if (!r.thudFired && impactVy > 1.2) {
          r.thudFired = true;
          emit('ragdoll-thud', {
            slot: r.slot,
            archetype: r.archetype,
            x: r.x,
            z: r.z,
            intensity: clamp(impactVy / 9.5, 0.35, 1.0),
          });
        }
        if (impactVy > 2.2) {
          r.vy = impactVy * 0.32;
          r.vx *= 0.64;
          r.vz *= 0.64;
          r.wy *= 0.55;
          r.wp *= 0.45;
          r.wr *= 0.45;
          r.bounces += 1;
        } else {
          r.vy = 0;
          const damp = Math.exp(-9.2 * dt);
          r.vx *= damp;
          r.vz *= damp;
          r.wy *= damp;
          r.wp *= damp;
          r.wr *= damp;
          r.pitch = r.pitch + (Math.PI * 0.48 - Math.abs(r.pitch)) * Math.sign(r.pitch || 1) * Math.min(1, dt * 8);
          r.armLPitch += (-1.25 - r.armLPitch) * Math.min(1, dt * 6);
          r.armRPitch += (-1.15 - r.armRPitch) * Math.min(1, dt * 6);
          r.legLPitch += (0.18 - r.legLPitch) * Math.min(1, dt * 6);
          r.legRPitch += (-0.16 - r.legRPitch) * Math.min(1, dt * 6);
          if (Math.hypot(r.vx, r.vz) < 0.08 && Math.abs(r.wy) < 0.08) {
            r.vx = 0;
            r.vz = 0;
            r.wy = 0;
            r.wp = 0;
            r.wr = 0;
            r.settled = true;
          }
        }
      }

      if (r.x < ARENA.minX + 0.5 || r.x > ARENA.maxX - 0.5) {
        r.x = clamp(r.x, ARENA.minX + 0.5, ARENA.maxX - 0.5);
        r.vx = -r.vx * 0.45;
      }
      if (r.z < ARENA.minZ + 0.5 || r.z > ARENA.maxZ - 0.5) {
        r.z = clamp(r.z, ARENA.minZ + 0.5, ARENA.maxZ - 0.5);
        r.vz = -r.vz * 0.45;
      }

      for (let pIdx = 0; pIdx < props.length; pIdx += 1) {
        const p = props[pIdx];
        if (!p.intact) continue;
        const push = circleVsObbPush(r.x, r.z, 0.45 * r.scale, p.x, p.z, p.hx, p.hz, p.yaw);
        if (push) {
          r.x += push.px;
          r.z += push.pz;
          r.vx *= -0.35;
          r.vz *= -0.35;
        }
      }
    }
  }

  function stepPickups(dt) {
    for (let i = pickups.length - 1; i >= 0; i -= 1) {
      const pk = pickups[i];
      pk.age += dt;
      if (pk.age >= pk.maxAge) {
        pickups.splice(i, 1);
        continue;
      }
      if (hero.alive && Math.hypot(hero.x - pk.x, hero.z - pk.z) < 1.35) {
        if (pk.kind === 'medkit') {
          hero.hp = Math.min(hero.maxHp, hero.hp + 34);
        } else {
          for (let wIdx = 0; wIdx < WEAPON_ORDER.length; wIdx += 1) {
            const w = WEAPONS[WEAPON_ORDER[wIdx]];
            const ws = hero.weaponsState[w.id];
            ws.reserve = Math.min(w.reserveMax, ws.reserve + w.magSize);
          }
          hero.grenades = Math.min(hero.maxGrenades, hero.grenades + 1);
        }
        emit('pickup', { kind: pk.kind, x: pk.x, z: pk.z });
        pickups.splice(i, 1);
      }
    }
  }

  function stepModeProgression(dt) {
    if (finished || !hero.alive) return;
    let aliveCount = 0;
    for (let i = 0; i < enemies.length; i += 1) {
      if (enemies[i].alive) aliveCount += 1;
    }

    if (mode === 'sandbox') {
      if (aliveCount < 3) {
        waveBreakTimer += dt;
        if (waveBreakTimer >= 1.8) {
          waveBreakTimer = 0;
          const archs = ['rifleman', 'breacher', 'shield'];
          const a = archs[Math.floor(rng() * archs.length)];
          spawnEnemy(a, (rng() - 0.5) * 32, -8.5 - rng() * 5.0, 1);
        }
      }
      let intactProps = 0;
      for (let i = 0; i < props.length; i += 1) {
        if (props[i].intact) intactProps += 1;
      }
      if (intactProps < props.length * 0.45) {
        sandboxRespawnTimer += dt;
        if (sandboxRespawnTimer >= 4.0) {
          sandboxRespawnTimer = 0;
          resetProps();
        }
      }
      return;
    }

    if (aliveCount === 0) {
      waveBreakTimer += dt;
      if (waveBreakTimer >= 2.0) {
        waveBreakTimer = 0;
        enemies = [];
        if (mode === 'waves') {
          hero.hp = Math.min(hero.maxHp, hero.hp + 18);
          hero.grenades = Math.min(hero.maxGrenades, hero.grenades + 1);
          spawnWave(waveIndex + 1);
        } else if (mode === 'raid') {
          if (sectorIndex < 3) {
            hero.hp = Math.min(hero.maxHp, hero.hp + 28);
            hero.grenades = Math.min(hero.maxGrenades, hero.grenades + 2);
            spawnRaidSector(sectorIndex + 1);
          } else {
            finished = true;
            emit('run-finish', {
              won: true,
              mode,
              score: hero.score + 1000,
              kills: hero.kills,
              barrelKills: hero.barrelKills,
              wave: waveIndex,
              sector: sectorIndex,
              sectorsCleared: 3,
              maxCombo: hero.maxCombo,
              barrelsDetonated: hero.barrelsDetonated,
              barriersShattered: hero.barriersShattered,
              timeSec: elapsed,
              accuracy: hero.shotsFired > 0 ? Math.round((hero.shotsHit / hero.shotsFired) * 100) : 0,
            });
          }
        }
      }
    }
  }

  function stepFixed(dt, input) {
    elapsed += dt;
    shakeIntensity = Math.max(0, shakeIntensity - dt * 2.8);
    if (hitStopTimer > 0) {
      hitStopTimer = Math.max(0, hitStopTimer - dt);
      return;
    }

    hero.fireCooldown = Math.max(0, hero.fireCooldown - dt);
    hero.rollCooldown = Math.max(0, hero.rollCooldown - dt);
    hero.invulnTimer = Math.max(0, hero.invulnTimer - dt);
    hero.grenadeCooldown = Math.max(0, hero.grenadeCooldown - dt);
    hero.muzzleFlashTimer = Math.max(0, hero.muzzleFlashTimer - dt);
    hero.hitFlash = Math.max(0, hero.hitFlash - dt);
    hero.recoilKick = Math.max(0, hero.recoilKick - dt * 4.5);

    if (hero.comboTimer > 0) {
      hero.comboTimer = Math.max(0, hero.comboTimer - dt);
      if (hero.comboTimer <= 0) hero.combo = 0;
    }

    if (hero.reloadTimer > 0) {
      hero.reloadTimer = Math.max(0, hero.reloadTimer - dt);
      if (hero.reloadTimer <= 0) {
        const w = WEAPONS[hero.weaponId];
        const ws = hero.weaponsState[hero.weaponId];
        if (mode === 'sandbox') {
          ws.mag = w.magSize;
        } else {
          const need = w.magSize - ws.mag;
          const take = Math.min(need, ws.reserve);
          ws.mag += take;
          ws.reserve -= take;
        }
        emit('reload-complete', { weaponId: w.id });
      }
    }

    if (hero.staminaDelay > 0) {
      hero.staminaDelay = Math.max(0, hero.staminaDelay - dt);
    } else if (hero.stamina < hero.maxStamina) {
      hero.stamina = Math.min(hero.maxStamina, hero.stamina + STAMINA_REGEN * dt);
    }

    const inp = input || {};
    let moveX = Number.isFinite(inp.moveX) ? clamp(inp.moveX, -1, 1) : 0;
    let moveZ = Number.isFinite(inp.moveZ) ? clamp(inp.moveZ, -1, 1) : 0;
    const mLen = Math.hypot(moveX, moveZ);
    if (mLen > 1) {
      moveX /= mLen;
      moveZ /= mLen;
    }

    if (inp.weaponId && WEAPONS[inp.weaponId]) {
      selectWeapon(inp.weaponId);
    }
    if (inp.cycleWeapon) cycleWeapon();
    if (inp.reload) startReload();
    if (inp.roll) triggerRoll(moveX, moveZ);

    if (hero.alive) {
      if (hero.rollTimer > 0) {
        hero.rollTimer = Math.max(0, hero.rollTimer - dt);
        hero.vx = hero.rollDirX * ROLL_SPEED;
        hero.vz = hero.rollDirZ * ROLL_SPEED;
      } else {
        const targetVx = moveX * HERO_SPEED;
        const targetVz = moveZ * HERO_SPEED;
        const accel = 1 - Math.exp(-16.0 * dt);
        hero.vx += (targetVx - hero.vx) * accel;
        hero.vz += (targetVz - hero.vz) * accel;
      }
      hero.x += hero.vx * dt;
      hero.z += hero.vz * dt;
      resolveCircleCollisions(hero, HERO_RADIUS);

      const speed = Math.hypot(hero.vx, hero.vz);
      if (speed > 0.25) {
        hero.stridePhase += dt * speed * 2.15;
      }

      if (inp.autoAim) {
        const locked = computeAutoAimTarget();
        if (locked) {
          hero.aimX = locked.x;
          hero.aimZ = locked.z;
          const desired = Math.atan2(locked.x - hero.x, -(locked.z - hero.z));
          hero.yaw = lerpAngle(hero.yaw, desired, Math.min(1, dt * 18));
        } else if (speed > 0.35) {
          const desired = Math.atan2(hero.vx, -hero.vz);
          hero.yaw = lerpAngle(hero.yaw, desired, Math.min(1, dt * 14));
          hero.aimX = hero.x + Math.sin(hero.yaw) * 10;
          hero.aimZ = hero.z - Math.cos(hero.yaw) * 10;
        }
      } else if (Number.isFinite(inp.aimX) && Number.isFinite(inp.aimZ)) {
        hero.aimX = inp.aimX;
        hero.aimZ = inp.aimZ;
        const dx = hero.aimX - hero.x;
        const dz = hero.aimZ - hero.z;
        if (Math.hypot(dx, dz) > 0.15) {
          const desired = Math.atan2(dx, -dz);
          hero.yaw = lerpAngle(hero.yaw, desired, Math.min(1, dt * 24));
        }
      }

      if (inp.grenade) {
        throwGrenade(hero.aimX, hero.aimZ);
      }
      if (inp.fire) {
        fireHeroWeapon();
      }
    }

    const spd = Math.hypot(hero.vx, hero.vz);
    const targetHeave = hero.rollTimer > 0 ? -0.22 : Math.sin(hero.stridePhase * 2) * 0.024 * clamp(spd / HERO_SPEED, 0, 1);
    const springF = (targetHeave - susp.heave) * 140 - susp.heaveVel * 14;
    susp.heaveVel += springF * dt;
    susp.heave += susp.heaveVel * dt;
    const fx = Math.sin(hero.yaw);
    const fz = -Math.cos(hero.yaw);
    const rx = Math.cos(hero.yaw);
    const rz = Math.sin(hero.yaw);
    const fwdV = hero.vx * fx + hero.vz * fz;
    const latV = hero.vx * rx + hero.vz * rz;
    susp.roll = clamp(-latV * 0.022 + (hero.rollTimer > 0 ? 0.36 : 0), -0.45, 0.45);
    susp.pitch = clamp(fwdV * 0.018 - hero.recoilKick * 0.16, -0.35, 0.35);
    susp.slipAngle = spd > 0.4 ? clamp(Math.atan2(latV, Math.abs(fwdV) + 1.2), -0.9, 0.9) : 0;
    susp.isDrifting = hero.rollTimer > 0 || Math.abs(susp.slipAngle) > 0.24;
    const cStep = clamp(Math.abs(susp.heave) * 1.4 + (spd / HERO_SPEED) * 0.04, 0.005, 0.18);
    susp.wheelCompression[0] = cStep;
    susp.wheelCompression[1] = cStep * 0.92;
    susp.wheelCompression[2] = cStep * 1.08;
    susp.wheelCompression[3] = cStep;

    updateLaserSight();
    stepEnemies(dt);
    stepProjectiles(dt);
    stepGrenades(dt);
    stepBurningProps(dt);
    stepPendingBlasts(dt);
    stepRagdolls(dt);
    stepPickups(dt);
    stepModeProgression(dt);
  }

  function startRun(nextMode = 'waves', weaponId = 'as-val') {
    mode = MODES[nextMode] ? nextMode : 'waves';
    rng = createRng(4507 + Math.floor(elapsed * 13));
    elapsed = 0;
    accumulator = 0;
    hitStopTimer = 0;
    shakeIntensity = 0;
    waveIndex = 1;
    sectorIndex = 1;
    waveBreakTimer = 0;
    sandboxRespawnTimer = 0;
    finished = false;

    enemies = [];
    projectiles = [];
    grenades = [];
    pickups = [];
    pendingBlasts = [];
    clearRagdolls();
    resetProps();

    hero.x = 0;
    hero.y = 0;
    hero.z = 10.6;
    hero.vx = 0;
    hero.vz = 0;
    hero.yaw = 0;
    hero.aimX = 0;
    hero.aimZ = 2.0;
    hero.hp = hero.maxHp;
    hero.stamina = hero.maxStamina;
    hero.staminaDelay = 0;
    hero.rollTimer = 0;
    hero.rollCooldown = 0;
    hero.invulnTimer = 0.6;
    hero.weaponId = WEAPONS[weaponId] ? weaponId : 'as-val';
    hero.weaponsState = createWeaponsState();
    hero.reloadTimer = 0;
    hero.fireCooldown = 0;
    hero.recoilKick = 0;
    hero.muzzleFlashTimer = 0;
    hero.grenades = mode === 'sandbox' ? 5 : 4;
    hero.grenadeCooldown = 0;
    hero.stridePhase = 0;
    hero.hitFlash = 0;
    hero.alive = true;
    hero.score = 0;
    hero.kills = 0;
    hero.barrelKills = 0;
    hero.barrelsDetonated = 0;
    hero.barriersShattered = 0;
    hero.cratesBroken = 0;
    hero.shotsFired = 0;
    hero.shotsHit = 0;
    hero.combo = 0;
    hero.maxCombo = 0;
    hero.comboTimer = 0;
    hero.autoLockTargetId = null;

    if (mode === 'raid') {
      spawnRaidSector(1);
    } else {
      spawnWave(1);
    }
    updateLaserSight();
    return getSnapshot();
  }

  function step(dt, input = null) {
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0.016, 0, 0.05);
    accumulator += safeDt;
    let guard = 0;
    while (accumulator >= FIXED_DT && guard < 8) {
      stepFixed(FIXED_DT, input);
      accumulator -= FIXED_DT;
      guard += 1;
      if (input && (input.roll || input.grenade || input.reload || input.cycleWeapon)) {
        input = {
          ...input,
          roll: false,
          grenade: false,
          reload: false,
          cycleWeapon: false,
        };
      }
    }
    return getSnapshot();
  }

  function stepShowcase(dt) {
    const safeDt = clamp(Number.isFinite(dt) ? dt : 0.016, 0, 0.05);
    elapsed += safeDt;
    hero.yaw = Math.sin(elapsed * 0.65) * 0.52;
    hero.aimX = hero.x + Math.sin(hero.yaw) * 12;
    hero.aimZ = hero.z - Math.cos(hero.yaw) * 12;
    updateLaserSight();
    stepRagdolls(safeDt);
    return getSnapshot();
  }

  function triggerDemoExplosion() {
    let target = null;
    let bestDist = Infinity;
    for (let i = 0; i < props.length; i += 1) {
      const p = props[i];
      if (!p.intact || !p.explosive) continue;
      const d = Math.hypot(p.x - hero.x, p.z - hero.z);
      if (d < bestDist) {
        bestDist = d;
        target = p;
      }
    }
    if (!target) {
      resetProps();
      bestDist = Infinity;
      for (let i = 0; i < props.length; i += 1) {
        const p = props[i];
        if (!p.intact || !p.explosive) continue;
        const d = Math.hypot(p.x - hero.x, p.z - hero.z);
        if (d < bestDist) {
          bestDist = d;
          target = p;
        }
      }
    }
    if (target) {
      const nearbyAlive = enemies.filter((e) => e.alive && Math.hypot(e.x - target.x, e.z - target.z) <= 5.2).length;
      if (nearbyAlive === 0) {
        spawnEnemy('rifleman', target.x - 1.1, target.z - 1.3, 1);
      }
      destroyProp(target, 0, -10, 'demo');
      stepPendingBlasts(0.2);
      return { ok: true, x: target.x, z: target.z, id: target.id };
    }
    executeBlast(hero.x + 1.5, hero.z - 5.8, 6.4, 210, 'barrel');
    return { ok: true, x: hero.x + 1.5, z: hero.z - 5.8, id: 'synthetic' };
  }

  function triggerDemoKill() {
    let target = null;
    let bestDist = Infinity;
    for (let i = 0; i < enemies.length; i += 1) {
      const e = enemies[i];
      if (!e.alive) continue;
      const d = Math.hypot(e.x - hero.x, e.z - hero.z);
      if (d < bestDist) {
        bestDist = d;
        target = e;
      }
    }
    if (!target || bestDist > 12.5) {
      target = spawnEnemy('rifleman', hero.x + 0.8, hero.z - 5.6, 1);
    }
    const dx = target.x - hero.x;
    const dz = target.z - hero.z;
    const d = Math.hypot(dx, dz) || 1;
    damageEnemy(target, target.hp + 50, (dx / d) * 14.0, 4.2, (dz / d) * 14.0, false);
    return { ok: true, id: target.id, x: target.x, z: target.z };
  }

  function triggerDemoBarrierShatter() {
    let target = null;
    let bestDist = Infinity;
    for (let i = 0; i < props.length; i += 1) {
      const p = props[i];
      if (!p.intact || p.kind !== 'barrier-white') continue;
      const d = Math.hypot(p.x - hero.x, p.z - hero.z);
      if (d < bestDist) {
        bestDist = d;
        target = p;
      }
    }
    if (!target) {
      for (let i = 0; i < props.length; i += 1) {
        const p = props[i];
        if (!p.intact || p.kind !== 'barrier-orange') continue;
        const d = Math.hypot(p.x - hero.x, p.z - hero.z);
        if (d < bestDist) {
          bestDist = d;
          target = p;
        }
      }
    }
    if (!target) {
      resetProps();
      bestDist = Infinity;
      for (let i = 0; i < props.length; i += 1) {
        const p = props[i];
        if (!p.intact || p.kind !== 'barrier-white') continue;
        const d = Math.hypot(p.x - hero.x, p.z - hero.z);
        if (d < bestDist) {
          bestDist = d;
          target = p;
        }
      }
    }
    if (target) {
      destroyProp(target, 0, -14, 'demo');
      return { ok: true, id: target.id, kind: target.kind, x: target.x, z: target.z };
    }
    return { ok: false };
  }

  function getSnapshot() {
    const w = WEAPONS[hero.weaponId];
    const ws = hero.weaponsState[hero.weaponId];
    let aliveEnemies = 0;
    let activeRagdolls = 0;
    let intactProps = 0;
    for (let i = 0; i < enemies.length; i += 1) {
      if (enemies[i].alive) aliveEnemies += 1;
    }
    for (let i = 0; i < ragdolls.length; i += 1) {
      if (ragdolls[i].active) activeRagdolls += 1;
    }
    for (let i = 0; i < props.length; i += 1) {
      if (props[i].intact) intactProps += 1;
    }
    return {
      mode,
      elapsed,
      waveIndex,
      sectorIndex,
      finished,
      shakeIntensity,
      hero: {
        ...hero,
        weaponName: w.name,
        mag: ws.mag,
        magSize: w.magSize,
        reserve: mode === 'sandbox' ? 999 : ws.reserve,
        reloading: hero.reloadTimer > 0,
        reloadFrac: hero.reloadTimer > 0 ? 1 - hero.reloadTimer / Math.max(0.1, hero.reloadDuration) : 1,
      },
      enemies,
      aliveEnemies,
      props,
      intactProps,
      projectiles,
      grenades,
      pickups,
      ragdolls,
      activeRagdolls,
      suspHeave: susp.heave,
      suspRoll: susp.roll,
      suspPitch: susp.pitch,
      slipAngle: susp.slipAngle,
      isDrifting: susp.isDrifting,
      wheelCompression: [...susp.wheelCompression],
      surfaceType: 'concrete',
    };
  }

  return {
    startRun,
    step,
    stepShowcase,
    selectWeapon,
    cycleWeapon,
    startReload,
    triggerRoll,
    throwGrenade,
    resetProps,
    triggerDemoExplosion,
    triggerDemoKill,
    triggerDemoBarrierShatter,
    getSnapshot,
  };
}
