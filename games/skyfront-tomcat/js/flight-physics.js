import * as THREE from '../../../js/vendor/three.module.min.mjs';

export const MODES = Object.freeze({
  dogfight: Object.freeze({
    id: 'dogfight',
    badge: 'ACE DOGFIGHT',
    title: 'Ace Dogfight Wave',
    desc: 'Intercept hostile MiG/Su squadrons and island SAM batteries over the golden archipelago.',
  }),
  patrol: Object.freeze({
    id: 'patrol',
    badge: 'ISLAND PATROL',
    title: 'Free Island Patrol',
    desc: 'Free sunset flight across volcanic peaks, suspension bridge canyons, and carrier airspace.',
  }),
  rings: Object.freeze({
    id: 'rings',
    badge: 'CANYON RINGS',
    title: 'Canyon Ring Run',
    desc: 'Thread 12 luminous aerial gates through island canyons and beneath the coastal suspension bridge.',
  }),
});

export const JET_FLIGHT_PROFILES = Object.freeze({
  'f14-tomcat': Object.freeze({
    id: 'f14-tomcat',
    minSpeed: 76,
    cruiseSpeed: 148,
    maxSpeed: 248,
    afterburnerSpeed: 320,
    accelRate: 58,
    abAccelRate: 118,
    brakeRate: 92,
    pitchRate: 1.88,
    rollRate: 2.95,
    yawRate: 1.08,
    maxHull: 100,
    missiles: 6,
    flares: 8,
    cannonRate: 14,
    cannonDamage: 16,
    hasVariableSweep: true,
    minSweepDeg: 20,
    maxSweepDeg: 68,
  }),
  'f22-raptor': Object.freeze({
    id: 'f22-raptor',
    minSpeed: 80,
    cruiseSpeed: 162,
    maxSpeed: 268,
    afterburnerSpeed: 342,
    accelRate: 66,
    abAccelRate: 132,
    brakeRate: 96,
    pitchRate: 2.08,
    rollRate: 3.18,
    yawRate: 1.22,
    maxHull: 95,
    missiles: 6,
    flares: 8,
    cannonRate: 15,
    cannonDamage: 15,
    hasVariableSweep: false,
    minSweepDeg: 42,
    maxSweepDeg: 42,
  }),
  'su35-flanker': Object.freeze({
    id: 'su35-flanker',
    minSpeed: 70,
    cruiseSpeed: 154,
    maxSpeed: 260,
    afterburnerSpeed: 334,
    accelRate: 62,
    abAccelRate: 126,
    brakeRate: 90,
    pitchRate: 2.24,
    rollRate: 3.32,
    yawRate: 1.36,
    maxHull: 95,
    missiles: 6,
    flares: 8,
    cannonRate: 13,
    cannonDamage: 17,
    hasVariableSweep: false,
    minSweepDeg: 46,
    maxSweepDeg: 46,
  }),
  'a10-warthog': Object.freeze({
    id: 'a10-warthog',
    minSpeed: 60,
    cruiseSpeed: 120,
    maxSpeed: 204,
    afterburnerSpeed: 256,
    accelRate: 48,
    abAccelRate: 92,
    brakeRate: 105,
    pitchRate: 1.76,
    rollRate: 2.58,
    yawRate: 1.18,
    maxHull: 145,
    missiles: 8,
    flares: 10,
    cannonRate: 19,
    cannonDamage: 24,
    hasVariableSweep: false,
    minSweepDeg: 10,
    maxSweepDeg: 10,
  }),
});

const WORLD_SOFT_LIMIT = 1580;
const WORLD_HARD_LIMIT = 1780;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(e0, e1, x) {
  const t = clamp((x - e0) / (e1 - e0 || 1), 0, 1);
  return t * t * (3 - 2 * t);
}

function createPrng(seed = 707) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createFlightSimulation({
  getTerrainHeight = () => 0,
  islands = [],
  samSites = [],
  rings = [],
  carrier = { x: 0, y: 0, z: 540, deckY: 13.5 },
  onEvent = null,
  onFinish = null,
  seed = 7071,
} = {}) {
  const rand = createPrng(seed);

  let modeId = 'dogfight';
  let jetId = 'f14-tomcat';
  let profile = JET_FLIGHT_PROFILES['f14-tomcat'];

  let nextEntityId = 1;
  let elapsed = 0;
  let finished = false;
  let score = 0;
  let kills = 0;
  let wave = 1;
  let ringsCleared = 0;
  let activeRingIndex = 0;
  let ringClearedFlags = [];

  let cannonCooldown = 0;
  let cannonBarrelSide = 1;
  let prevMissilePressed = false;
  let prevFlarePressed = false;
  let sonicBoomCooldown = 0;
  let prevMach = 0.7;
  let boundaryWarnCooldown = 0;
  let scrapeCooldown = 0;
  let incomingWarnCooldown = 0;
  let waveAdvanceTimer = 0;
  let cameraShake = 0;

  const player = {
    pos: new THREE.Vector3(0, 32, 485),
    vel: new THREE.Vector3(0, 0, -150),
    quat: new THREE.Quaternion(),
    forward: new THREE.Vector3(0, 0, -1),
    right: new THREE.Vector3(1, 0, 0),
    up: new THREE.Vector3(0, 1, 0),
    speed: 155,
    throttle: 0.65,
    afterburner: false,
    afterburnerFuel: 100,
    airbrake: false,
    mach: 0.79,
    knots: 442,
    altitudeFt: 262,
    headingDeg: 0,
    pitchDeg: 0,
    rollDeg: 0,
    gForce: 1.0,
    aoaDeg: 2.0,
    wingSweepDeg: 24,
    hull: 100,
    maxHull: 100,
    missiles: 6,
    maxMissiles: 6,
    flares: 8,
    maxFlares: 8,
    pitchInput: 0,
    rollInput: 0,
    suspHeave: 0,
    suspRoll: 0,
    suspPitch: 0,
    slipAngle: 0,
    isDrifting: false,
    wheelCompression: [0, 0, 0, 0],
    nearGround: false,
    launchTimer: 0,
  };

  const lock = {
    targetId: null,
    targetType: null,
    targetPos: new THREE.Vector3(),
    targetDist: 0,
    progress: 0,
    state: 'none',
  };

  const enemies = [];
  const samStates = [];
  const projectiles = [];
  const missiles = [];
  const flares = [];
  const explosions = [];

  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _v3 = new THREE.Vector3();
  const _vFwd = new THREE.Vector3();
  const _vRight = new THREE.Vector3();
  const _vUp = new THREE.Vector3();
  const _worldUp = new THREE.Vector3(0, 1, 0);
  const _qTmp = new THREE.Quaternion();
  const _qTmp2 = new THREE.Quaternion();
  const _mLook = new THREE.Matrix4();

  function emit(type, payload) {
    if (typeof onEvent === 'function') {
      onEvent(type, payload);
    }
  }

  function refreshPlayerBasis() {
    player.forward.set(0, 0, -1).applyQuaternion(player.quat).normalize();
    player.right.set(1, 0, 0).applyQuaternion(player.quat).normalize();
    player.up.set(0, 1, 0).applyQuaternion(player.quat).normalize();

    const rawHeading = Math.atan2(player.forward.x, -player.forward.z);
    player.headingDeg = ((THREE.MathUtils.radToDeg(rawHeading) % 360) + 360) % 360;
    player.pitchDeg = THREE.MathUtils.radToDeg(Math.asin(clamp(player.forward.y, -1, 1)));
    const bankRad = Math.atan2(-player.right.y, player.up.y);
    player.rollDeg = THREE.MathUtils.radToDeg(bankRad);
  }

  function spawnWaveBandits(waveNum) {
    enemies.length = 0;
    if (modeId === 'rings') return;

    const count = modeId === 'patrol' ? 3 : Math.min(8, 3 + waveNum);
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + waveNum * 0.65;
      const dist = 560 + (i % 3) * 190;
      const ex = Math.cos(angle) * dist;
      const ez = -240 + Math.sin(angle) * dist;
      const ground = Math.max(0, getTerrainHeight(ex, ez));
      const ey = Math.max(135, ground + 85 + (i % 3) * 32);
      const isAce = modeId === 'dogfight' && waveNum >= 2 && i === 0;

      const q = new THREE.Quaternion().setFromAxisAngle(_worldUp, angle + Math.PI * 0.5);
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
      const spd = (isAce ? 158 : 134) + Math.min(34, (waveNum - 1) * 8);

      enemies.push({
        id: nextEntityId++,
        isAce,
        name: isAce ? `CRIMSON-${waveNum}` : `BANDIT-${i + 1}`,
        pos: new THREE.Vector3(ex, ey, ez),
        vel: fwd.multiplyScalar(spd),
        quat: q,
        speed: spd,
        bankRad: 0,
        hp: isAce ? 95 : 58 + Math.min(36, (waveNum - 1) * 8),
        maxHp: isAce ? 95 : 58 + Math.min(36, (waveNum - 1) * 8),
        aiState: 'patrol',
        stateTimer: 1.5 + rand() * 2.5,
        missileCooldown: 5.5 + rand() * 4.5,
        cannonCooldown: 1.2 + rand() * 1.5,
        orbitAngle: angle,
        orbitRadius: 420 + (i % 3) * 165,
        orbitHeight: ey,
        evadeDir: rand() < 0.5 ? -1 : 1,
        alive: true,
      });
    }
  }

  function initSamSites() {
    samStates.length = 0;
    for (let i = 0; i < samSites.length; i += 1) {
      const s = samSites[i];
      samStates.push({
        id: s.id || `sam-${i + 1}`,
        numericId: 9000 + i,
        name: s.name || `SAM-${i + 1}`,
        pos: new THREE.Vector3(s.x, s.y, s.z),
        hp: 50,
        maxHp: 50,
        alive: true,
        active: modeId === 'dogfight',
        cooldown: 6.5 + i * 2.4,
      });
    }
  }

  function spawnExplosion(x, y, z, scale = 1.0, kind = 'air') {
    const exp = {
      id: nextEntityId++,
      x,
      y,
      z,
      age: 0,
      duration: 1.85 + scale * 0.25,
      scale,
      kind,
      seed: rand() * 100,
    };
    explosions.push(exp);
    const dist = Math.hypot(x - player.pos.x, y - player.pos.y, z - player.pos.z);
    const shakeAdd = clamp((1 - dist / 460) * 1.0 * scale, 0.14, 1.15);
    cameraShake = Math.min(1.35, cameraShake + shakeAdd);
    emit('explosion', { x, y, z, scale, dist, kind });
    return exp;
  }

  function initSortie({ jetId: nextJetId = jetId, mode = modeId } = {}) {
    modeId = MODES[mode] ? mode : 'dogfight';
    jetId = JET_FLIGHT_PROFILES[nextJetId] ? nextJetId : 'f14-tomcat';
    profile = JET_FLIGHT_PROFILES[jetId];

    elapsed = 0;
    finished = false;
    score = 0;
    kills = 0;
    wave = 1;
    ringsCleared = 0;
    activeRingIndex = 0;
    ringClearedFlags = new Array(rings.length).fill(false);

    cannonCooldown = 0;
    prevMissilePressed = false;
    prevFlarePressed = false;
    sonicBoomCooldown = 0;
    boundaryWarnCooldown = 0;
    scrapeCooldown = 0;
    incomingWarnCooldown = 0;
    waveAdvanceTimer = 0;
    cameraShake = 0;

    player.pos.set(carrier.x, (carrier.deckY || 13.5) + 74, carrier.z - 55);
    player.quat.setFromEuler(new THREE.Euler(0.012, -0.06, 0, 'YXZ'));
    player.speed = profile.cruiseSpeed * 1.06;
    player.throttle = 0.72;
    player.afterburner = false;
    player.afterburnerFuel = 100;
    player.airbrake = false;
    player.mach = player.speed / 195;
    prevMach = player.mach;
    player.knots = Math.round(player.speed * 2.85);
    player.altitudeFt = Math.round(player.pos.y * 8.2);
    player.gForce = 1.0;
    player.aoaDeg = 2.0;
    player.wingSweepDeg = profile.minSweepDeg;
    player.hull = profile.maxHull;
    player.maxHull = profile.maxHull;
    player.missiles = profile.missiles;
    player.maxMissiles = profile.missiles;
    player.flares = profile.flares;
    player.maxFlares = profile.flares;
    player.pitchInput = 0;
    player.rollInput = 0;
    player.suspHeave = 0;
    player.suspRoll = 0;
    player.suspPitch = 0;
    player.slipAngle = 0;
    player.isDrifting = false;
    player.wheelCompression = [0.22, 0.22, 0.28, 0.28];
    player.launchTimer = 2.2;

    refreshPlayerBasis();
    player.vel.copy(player.forward).multiplyScalar(player.speed);

    lock.targetId = null;
    lock.targetType = null;
    lock.progress = 0;
    lock.state = 'none';

    projectiles.length = 0;
    missiles.length = 0;
    flares.length = 0;
    explosions.length = 0;

    spawnWaveBandits(1);
    initSamSites();

    return getSnapshot();
  }

  function stepShowcase(dt, time) {
    const cdt = clamp(Number(dt) || 0.016, 0.001, 0.05);
    const t = Number(time) || elapsed;
    elapsed += cdt;

    const orbitR = 230;
    const ang = t * 0.14;
    const x = Math.sin(ang) * orbitR;
    const z = 110 + Math.cos(ang) * orbitR;
    const y = 96 + Math.sin(t * 0.45) * 14;

    player.pos.set(x, y, z);
    const nextAng = ang + 0.02;
    _v1.set(Math.sin(nextAng) * orbitR, y + Math.cos(t * 0.45) * 0.3, 110 + Math.cos(nextAng) * orbitR);
    _mLook.lookAt(player.pos, _v1, _worldUp);
    player.quat.setFromRotationMatrix(_mLook);
    _qTmp.setFromAxisAngle(_v2.set(0, 0, 1), 0.34);
    player.quat.multiply(_qTmp);

    player.speed = profile.cruiseSpeed + Math.sin(t * 0.55) * 65;
    player.throttle = 0.65 + Math.sin(t * 0.55) * 0.25;
    player.afterburner = Math.sin(t * 0.55) > 0.55;
    player.mach = clamp(player.speed / 195, 0.45, 1.45);
    player.knots = Math.round(player.speed * 2.85);
    player.altitudeFt = Math.round(player.pos.y * 8.2);
    if (profile.hasVariableSweep) {
      const sweepT = smoothstep(0.55, 1.12, player.mach);
      player.wingSweepDeg = profile.minSweepDeg + sweepT * (profile.maxSweepDeg - profile.minSweepDeg);
    } else {
      player.wingSweepDeg = profile.minSweepDeg;
    }

    refreshPlayerBasis();
    player.vel.copy(player.forward).multiplyScalar(player.speed);
    player.suspHeave = Math.sin(t * 3.1) * 0.015;
    player.suspRoll = 0.34;
    player.suspPitch = Math.sin(t * 0.45) * 0.06;
    player.slipAngle = 0.08;
    player.isDrifting = false;
    player.nearGround = false;

    for (let i = explosions.length - 1; i >= 0; i -= 1) {
      explosions[i].age += cdt;
      if (explosions[i].age >= explosions[i].duration) {
        explosions.splice(i, 1);
      }
    }

    return getSnapshot();
  }

  function findTargetById(targetId, targetType) {
    if (targetType === 'sam') {
      for (let i = 0; i < samStates.length; i += 1) {
        if (samStates[i].numericId === targetId && samStates[i].alive) return samStates[i];
      }
      return null;
    }
    for (let i = 0; i < enemies.length; i += 1) {
      if (enemies[i].id === targetId && enemies[i].alive) return enemies[i];
    }
    return null;
  }

  function damageEnemy(enemy, dmg, source = 'cannon') {
    if (!enemy || !enemy.alive) return;
    enemy.hp -= dmg;
    if (enemy.hp <= 0) {
      enemy.alive = false;
      kills += 1;
      const pts = enemy.isAce ? 900 : 500;
      score += pts;
      spawnExplosion(enemy.pos.x, enemy.pos.y, enemy.pos.z, enemy.isAce ? 1.35 : 1.05, 'air');
      emit('splash', {
        name: enemy.name,
        isAce: enemy.isAce,
        points: pts,
        source,
        kills,
      });
    } else {
      enemy.aiState = 'evade';
      enemy.stateTimer = 2.0;
      score += 25;
      emit('hit', { x: enemy.pos.x, y: enemy.pos.y, z: enemy.pos.z, source });
    }
  }

  function damageSam(sam, dmg) {
    if (!sam || !sam.alive) return;
    sam.hp -= dmg;
    if (sam.hp <= 0) {
      sam.alive = false;
      kills += 1;
      score += 350;
      spawnExplosion(sam.pos.x, sam.pos.y + 3, sam.pos.z, 1.2, 'ground');
      emit('sam-destroyed', { name: sam.name, points: 350 });
    } else {
      emit('hit', { x: sam.pos.x, y: sam.pos.y, z: sam.pos.z, source: 'sam' });
    }
  }

  function damagePlayer(amount, cause = 'missile') {
    if (finished) return;
    if (modeId === 'patrol' && player.hull - amount < 20) {
      player.hull = 20;
      return;
    }
    player.hull = Math.max(0, player.hull - amount);
    cameraShake = Math.min(1.4, cameraShake + 0.55);
    emit('player-hit', { hull: player.hull, maxHull: player.maxHull, cause });
    if (player.hull <= 0) {
      finished = true;
      spawnExplosion(player.pos.x, player.pos.y, player.pos.z, 1.4, 'air');
      const result = {
        completed: false,
        reason: cause === 'terrain' ? 'TERRAIN IMPACT' : 'AIRFRAME LOST',
        score,
        kills,
        wave,
        rings: ringsCleared,
        jetId,
        modeId,
      };
      if (typeof onFinish === 'function') onFinish(result);
    }
  }

  function firePlayerCannon() {
    cannonBarrelSide *= -1;
    _v1.copy(player.pos)
      .addScaledVector(player.forward, 8.2)
      .addScaledVector(player.right, cannonBarrelSide * 1.15)
      .addScaledVector(player.up, -0.35);

    _v2.copy(player.forward);

    let bestDot = 0.994;
    let aimTarget = null;
    for (let i = 0; i < enemies.length; i += 1) {
      const e = enemies[i];
      if (!e.alive) continue;
      _v3.subVectors(e.pos, _v1);
      const dist = _v3.length();
      if (dist > 950 || dist < 12) continue;
      _v3.multiplyScalar(1 / dist);
      const d = _v3.dot(player.forward);
      if (d > bestDot) {
        bestDot = d;
        aimTarget = e.pos;
      }
    }
    if (aimTarget) {
      _v2.subVectors(aimTarget, _v1).normalize();
    }

    const boltSpeed = player.speed + 660;
    projectiles.push({
      id: nextEntityId++,
      team: 'player',
      pos: _v1.clone(),
      vel: _v2.clone().multiplyScalar(boltSpeed),
      age: 0,
      life: 1.35,
      damage: profile.cannonDamage,
    });
    emit('cannon', { side: cannonBarrelSide });
  }

  function firePlayerMissile() {
    if (player.missiles <= 0) {
      emit('no-missiles', {});
      return false;
    }
    player.missiles -= 1;
    const launchSide = player.missiles % 2 === 0 ? -1 : 1;
    _v1.copy(player.pos)
      .addScaledVector(player.forward, 2.2)
      .addScaledVector(player.right, launchSide * 2.2)
      .addScaledVector(player.up, -0.65);

    const hasTarget = lock.targetId !== null && lock.progress >= 0.35;
    missiles.push({
      id: nextEntityId++,
      team: 'player',
      targetId: hasTarget ? lock.targetId : null,
      targetType: hasTarget ? lock.targetType : null,
      pos: _v1.clone(),
      vel: player.forward.clone().multiplyScalar(player.speed + 190),
      speed: player.speed + 190,
      maxSpeed: 510,
      age: 0,
      life: 6.2,
      spiralPhase: rand() * Math.PI * 2,
      spoofed: false,
      flarePos: null,
    });
    emit('missile-launch', { locked: hasTarget, remaining: player.missiles });
    return true;
  }

  function deployPlayerFlares() {
    if (player.flares <= 0) {
      emit('no-flares', {});
      return false;
    }
    player.flares -= 1;
    for (let i = 0; i < 4; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const spread = 14 + i * 7;
      _v1.copy(player.pos)
        .addScaledVector(player.forward, -4.5)
        .addScaledVector(player.up, -0.8);
      _v2.copy(player.vel)
        .multiplyScalar(0.45)
        .addScaledVector(player.right, side * spread)
        .addScaledVector(player.up, -12 - i * 4);
      flares.push({
        id: nextEntityId++,
        pos: _v1.clone(),
        vel: _v2.clone(),
        age: 0,
        life: 3.4,
      });
    }

    let spoofedCount = 0;
    for (let i = 0; i < missiles.length; i += 1) {
      const m = missiles[i];
      if (m.team !== 'enemy' || m.spoofed) continue;
      const dist = m.pos.distanceTo(player.pos);
      if (dist < 620) {
        m.spoofed = true;
        m.flarePos = flares[flares.length - 1].pos.clone();
        spoofedCount += 1;
      }
    }
    for (let i = 0; i < enemies.length; i += 1) {
      const e = enemies[i];
      if (e.alive && e.pos.distanceTo(player.pos) < 520) {
        e.aiState = 'evade';
        e.stateTimer = 2.4;
      }
    }

    emit('flare', { remaining: player.flares, spoofedCount });
    return true;
  }

  function updateTargetLock(dt) {
    if (modeId === 'rings') {
      lock.targetId = null;
      lock.targetType = null;
      lock.progress = 0;
      lock.state = 'none';
      return;
    }

    let bestId = null;
    let bestType = null;
    let bestPos = null;
    let bestDist = Infinity;
    let bestScore = -1;

    const consider = (id, type, pos) => {
      _v1.subVectors(pos, player.pos);
      const dist = _v1.length();
      if (dist < 35 || dist > 1280) return;
      _v1.multiplyScalar(1 / dist);
      const dot = _v1.dot(player.forward);
      if (dot < 0.88) return;
      const s = dot * 1.4 - dist / 2400 + (id === lock.targetId ? 0.14 : 0);
      if (s > bestScore) {
        bestScore = s;
        bestId = id;
        bestType = type;
        bestPos = pos;
        bestDist = dist;
      }
    };

    for (let i = 0; i < enemies.length; i += 1) {
      if (enemies[i].alive) consider(enemies[i].id, 'bandit', enemies[i].pos);
    }
    for (let i = 0; i < samStates.length; i += 1) {
      if (samStates[i].alive && samStates[i].active) {
        consider(samStates[i].numericId, 'sam', samStates[i].pos);
      }
    }

    if (bestId === null) {
      lock.targetId = null;
      lock.targetType = null;
      lock.progress = Math.max(0, lock.progress - dt * 2.2);
      lock.state = 'none';
      return;
    }

    if (lock.targetId !== bestId) {
      lock.targetId = bestId;
      lock.targetType = bestType;
      lock.progress = 0.12;
    } else {
      lock.progress = Math.min(1.0, lock.progress + dt * 1.38);
    }
    lock.targetPos.copy(bestPos);
    lock.targetDist = bestDist;
    const prevState = lock.state;
    lock.state = lock.progress >= 0.99 ? 'locked' : 'search';
    if (lock.state === 'locked' && prevState !== 'locked') {
      emit('target-locked', { targetId: bestId, dist: Math.round(bestDist) });
    }
  }

  function updateEnemies(dt) {
    let aliveBandits = 0;

    for (let i = 0; i < enemies.length; i += 1) {
      const e = enemies[i];
      if (!e.alive) continue;
      aliveBandits += 1;
      e.stateTimer -= dt;
      e.missileCooldown -= dt;
      e.cannonCooldown -= dt;

      const distToPlayer = e.pos.distanceTo(player.pos);
      if (e.stateTimer <= 0) {
        if (modeId === 'patrol') {
          e.aiState = 'patrol';
          e.stateTimer = 4.0;
        } else if (distToPlayer < 950) {
          e.aiState = distToPlayer < 190 ? 'evade' : 'pursue';
          e.stateTimer = 2.6 + rand() * 2.0;
        } else {
          e.aiState = 'pursue';
          e.stateTimer = 3.2;
        }
      }

      if (e.aiState === 'evade') {
        _v1.subVectors(e.pos, player.pos).normalize();
        _v2.crossVectors(_v1, _worldUp).normalize();
        _v3.copy(e.pos)
          .addScaledVector(_v1, 240)
          .addScaledVector(_v2, e.evadeDir * 190);
        _v3.y = clamp(e.pos.y + 45, 95, 290);
      } else if (e.aiState === 'pursue' && modeId === 'dogfight') {
        _v3.copy(player.pos).addScaledVector(player.vel, 0.55);
      } else {
        e.orbitAngle += dt * 0.24;
        _v3.set(
          Math.cos(e.orbitAngle) * e.orbitRadius,
          e.orbitHeight + Math.sin(elapsed * 0.5 + i) * 28,
          -220 + Math.sin(e.orbitAngle) * e.orbitRadius
        );
      }

      const groundAhead = Math.max(0, getTerrainHeight(e.pos.x + e.vel.x * 0.8, e.pos.z + e.vel.z * 0.8));
      const minAlt = groundAhead + 48;
      if (_v3.y < minAlt) _v3.y = minAlt + 25;
      if (e.pos.y < minAlt) _v3.y = minAlt + 55;

      const curDir = _v1.copy(e.vel).normalize();
      const desiredDir = _v2.subVectors(_v3, e.pos).normalize();

      const maxTurn = (e.isAce ? 1.55 : 1.18) * dt;
      curDir.lerp(desiredDir, clamp(maxTurn * 1.4, 0.02, 0.24)).normalize();

      const targetSpd = e.aiState === 'pursue' ? (e.isAce ? 172 : 148) : 132;
      e.speed += (targetSpd - e.speed) * clamp(dt * 1.8, 0, 1);
      e.vel.copy(curDir).multiplyScalar(e.speed);
      e.pos.addScaledVector(e.vel, dt);

      const terrainNow = Math.max(0, getTerrainHeight(e.pos.x, e.pos.z));
      if (e.pos.y < terrainNow + 24) e.pos.y = terrainNow + 24;

      const crossY = curDir.x * desiredDir.z - curDir.z * desiredDir.x;
      const targetBank = clamp(crossY * 2.8, -1.15, 1.15);
      e.bankRad += (targetBank - e.bankRad) * clamp(dt * 4.5, 0, 1);

      _v3.copy(e.pos).add(curDir);
      _mLook.lookAt(e.pos, _v3, _worldUp);
      e.quat.setFromRotationMatrix(_mLook);
      _qTmp.setFromAxisAngle(_v2.set(0, 0, 1), e.bankRad);
      e.quat.multiply(_qTmp);

      if (modeId === 'dogfight' && e.missileCooldown <= 0 && distToPlayer < 880 && distToPlayer > 170) {
        const toPlayer = _v2.subVectors(player.pos, e.pos).normalize();
        if (toPlayer.dot(curDir) > 0.78) {
          e.missileCooldown = (e.isAce ? 6.8 : 9.2) + rand() * 3.5;
          missiles.push({
            id: nextEntityId++,
            team: 'enemy',
            targetId: 'player',
            targetType: 'player',
            pos: e.pos.clone().addScaledVector(curDir, 7),
            vel: curDir.clone().multiplyScalar(e.speed + 125),
            speed: e.speed + 125,
            maxSpeed: 345,
            age: 0,
            life: 6.0,
            spiralPhase: rand() * Math.PI * 2,
            spoofed: false,
            flarePos: null,
          });
          if (incomingWarnCooldown <= 0) {
            incomingWarnCooldown = 2.4;
            emit('missile-warning', { source: e.name });
          }
        }
      }
    }

    if (modeId === 'dogfight') {
      for (let i = 0; i < samStates.length; i += 1) {
        const s = samStates[i];
        if (!s.alive || !s.active) continue;
        s.cooldown -= dt;
        const dist = s.pos.distanceTo(player.pos);
        if (s.cooldown <= 0 && dist < 840 && player.pos.y > 28) {
          s.cooldown = 10.5 + rand() * 4.5;
          _v1.subVectors(player.pos, s.pos).normalize();
          _v1.y = Math.max(0.35, _v1.y);
          _v1.normalize();
          missiles.push({
            id: nextEntityId++,
            team: 'enemy',
            targetId: 'player',
            targetType: 'player',
            pos: s.pos.clone().add(_v2.set(0, 6, 0)),
            vel: _v1.clone().multiplyScalar(210),
            speed: 210,
            maxSpeed: 330,
            age: 0,
            life: 5.8,
            spiralPhase: rand() * Math.PI * 2,
            spoofed: false,
            flarePos: null,
          });
          if (incomingWarnCooldown <= 0) {
            incomingWarnCooldown = 2.4;
            emit('missile-warning', { source: s.name });
          }
        }
      }

      if (aliveBandits === 0) {
        waveAdvanceTimer += dt;
        if (waveAdvanceTimer >= 2.2) {
          waveAdvanceTimer = 0;
          wave += 1;
          score += 1000;
          player.hull = Math.min(player.maxHull, player.hull + 35);
          player.missiles = player.maxMissiles;
          player.flares = player.maxFlares;
          spawnWaveBandits(wave);
          emit('wave-clear', { wave, bonus: 1000 });
        }
      }
    }
  }

  function updateProjectilesAndMissiles(dt) {
    for (let i = projectiles.length - 1; i >= 0; i -= 1) {
      const p = projectiles[i];
      p.age += dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.age >= p.life || p.pos.y < -2) {
        projectiles.splice(i, 1);
        continue;
      }

      if (p.team === 'player') {
        let hit = false;
        for (let j = 0; j < enemies.length; j += 1) {
          const e = enemies[j];
          if (!e.alive) continue;
          if (p.pos.distanceToSquared(e.pos) < 19 * 19) {
            damageEnemy(e, p.damage, 'cannon');
            hit = true;
            break;
          }
        }
        if (!hit) {
          for (let j = 0; j < samStates.length; j += 1) {
            const s = samStates[j];
            if (!s.alive) continue;
            if (p.pos.distanceToSquared(s.pos) < 22 * 22) {
              damageSam(s, p.damage);
              hit = true;
              break;
            }
          }
        }
        if (hit) projectiles.splice(i, 1);
      }
    }

    for (let i = missiles.length - 1; i >= 0; i -= 1) {
      const m = missiles[i];
      m.age += dt;
      if (m.age >= m.life) {
        missiles.splice(i, 1);
        continue;
      }

      m.speed = Math.min(m.maxSpeed, m.speed + 240 * dt);
      let targetPos = null;
      let targetObj = null;

      if (m.team === 'player' && m.targetId !== null) {
        targetObj = findTargetById(m.targetId, m.targetType);
        if (targetObj) targetPos = targetObj.pos;
      } else if (m.team === 'enemy') {
        if (m.spoofed && m.flarePos) {
          targetPos = m.flarePos;
        } else {
          targetPos = player.pos;
        }
      }

      const curDir = _v1.copy(m.vel).normalize();
      if (targetPos) {
        const toTarget = _v2.subVectors(targetPos, m.pos);
        const dist = toTarget.length();
        if (dist > 0.001) {
          toTarget.multiplyScalar(1 / dist);
          const turnGain = m.team === 'player' ? 6.2 : m.spoofed ? 5.0 : 2.35;
          curDir.lerp(toTarget, clamp(turnGain * dt, 0.04, 0.42)).normalize();
        }
      }

      m.vel.copy(curDir).multiplyScalar(m.speed);
      m.pos.addScaledVector(m.vel, dt);

      const terrainY = getTerrainHeight(m.pos.x, m.pos.z);
      if (m.pos.y < Math.max(0.5, terrainY + 1.2)) {
        spawnExplosion(m.pos.x, Math.max(2, terrainY + 2), m.pos.z, 0.72, 'ground');
        missiles.splice(i, 1);
        continue;
      }

      if (m.team === 'player') {
        let hit = false;
        if (targetObj && m.pos.distanceTo(targetObj.pos) < 25) {
          if (m.targetType === 'sam') damageSam(targetObj, 120);
          else damageEnemy(targetObj, 120, 'missile');
          hit = true;
        } else {
          for (let j = 0; j < enemies.length; j += 1) {
            const e = enemies[j];
            if (e.alive && m.pos.distanceTo(e.pos) < 24) {
              damageEnemy(e, 120, 'missile');
              hit = true;
              break;
            }
          }
          if (!hit) {
            for (let j = 0; j < samStates.length; j += 1) {
              const s = samStates[j];
              if (s.alive && m.pos.distanceTo(s.pos) < 26) {
                damageSam(s, 120);
                hit = true;
                break;
              }
            }
          }
        }
        if (hit) missiles.splice(i, 1);
      } else {
        if (m.spoofed && m.flarePos && m.pos.distanceTo(m.flarePos) < 22) {
          spawnExplosion(m.pos.x, m.pos.y, m.pos.z, 0.6, 'air');
          missiles.splice(i, 1);
          continue;
        }
        if (!m.spoofed && m.pos.distanceTo(player.pos) < 15) {
          spawnExplosion(m.pos.x, m.pos.y, m.pos.z, 0.85, 'air');
          damagePlayer(22, 'missile');
          missiles.splice(i, 1);
        }
      }
    }

    for (let i = flares.length - 1; i >= 0; i -= 1) {
      const f = flares[i];
      f.age += dt;
      f.vel.y -= 18 * dt;
      f.vel.multiplyScalar(1 - clamp(dt * 0.65, 0, 0.2));
      f.pos.addScaledVector(f.vel, dt);
      if (f.age >= f.life || f.pos.y < 0.5) {
        flares.splice(i, 1);
      }
    }

    for (let i = explosions.length - 1; i >= 0; i -= 1) {
      explosions[i].age += dt;
      if (explosions[i].age >= explosions[i].duration) {
        explosions.splice(i, 1);
      }
    }
  }

  function updateRings() {
    if (modeId !== 'rings' || rings.length === 0 || activeRingIndex >= rings.length) return;
    const r = rings[activeRingIndex];
    const dist = Math.hypot(player.pos.x - r.x, player.pos.y - r.y, player.pos.z - r.z);
    if (dist <= (r.radius || 32) + 12) {
      ringClearedFlags[activeRingIndex] = true;
      ringsCleared += 1;
      activeRingIndex += 1;
      score += 350;
      player.afterburnerFuel = Math.min(100, player.afterburnerFuel + 28);
      emit('ring-clear', {
        cleared: ringsCleared,
        total: rings.length,
        points: 350,
      });

      if (ringsCleared >= rings.length && !finished) {
        finished = true;
        score += 1500;
        const result = {
          completed: true,
          reason: 'ALL CANYON RINGS CLEARED',
          score,
          kills,
          wave,
          rings: ringsCleared,
          jetId,
          modeId,
        };
        if (typeof onFinish === 'function') onFinish(result);
      }
    }
  }

  function step(dtRaw, input = {}) {
    if (finished) return getSnapshot();
    const dt = clamp(Number(dtRaw) || 0.016, 0.001, 0.05);
    elapsed += dt;
    cannonCooldown = Math.max(0, cannonCooldown - dt);
    sonicBoomCooldown = Math.max(0, sonicBoomCooldown - dt);
    boundaryWarnCooldown = Math.max(0, boundaryWarnCooldown - dt);
    scrapeCooldown = Math.max(0, scrapeCooldown - dt);
    incomingWarnCooldown = Math.max(0, incomingWarnCooldown - dt);
    cameraShake = Math.max(0, cameraShake - dt * 1.9);
    player.launchTimer = Math.max(0, player.launchTimer - dt);

    const pitchIn = clamp(Number(input.pitch) || 0, -1, 1);
    const rollIn = clamp(Number(input.roll) || 0, -1, 1);
    const wantBurn = Boolean(input.afterburner);
    const wantBrake = Boolean(input.airbrake);
    const wantCannon = Boolean(input.fireCannon);
    const wantMissile = Boolean(input.fireMissile);
    const wantFlare = Boolean(input.deployFlare);

    player.pitchInput += (pitchIn - player.pitchInput) * clamp(dt * 12, 0, 1);
    player.rollInput += (rollIn - player.rollInput) * clamp(dt * 12, 0, 1);

    const burning = wantBurn && !wantBrake && player.afterburnerFuel > 1.5;
    player.afterburner = burning;
    player.airbrake = wantBrake;

    if (burning) {
      player.afterburnerFuel = Math.max(0, player.afterburnerFuel - 15.5 * dt);
      player.throttle = Math.min(1.0, player.throttle + 2.2 * dt);
      player.speed += (profile.afterburnerSpeed - player.speed) * clamp(dt * (profile.abAccelRate / 95), 0, 1);
    } else if (wantBrake) {
      player.afterburnerFuel = Math.min(100, player.afterburnerFuel + 13 * dt);
      player.throttle = Math.max(0.22, player.throttle - 2.0 * dt);
      player.speed += (profile.minSpeed - player.speed) * clamp(dt * (profile.brakeRate / 70), 0, 1);
    } else {
      player.afterburnerFuel = Math.min(100, player.afterburnerFuel + 11.5 * dt);
      const cruiseTarget = profile.cruiseSpeed + (profile.maxSpeed - profile.cruiseSpeed) * 0.25;
      player.throttle += (0.66 - player.throttle) * clamp(dt * 2.5, 0, 1);
      player.speed += (cruiseTarget - player.speed) * clamp(dt * (profile.accelRate / 90), 0, 1);
    }

    const speedNorm = clamp((player.speed - profile.minSpeed) / (profile.afterburnerSpeed - profile.minSpeed), 0, 1);
    const agiScale = 1.08 - speedNorm * 0.22 + (wantBrake ? 0.18 : 0);

    const pitchRateAct = player.pitchInput * profile.pitchRate * agiScale;
    const rollRateAct = player.rollInput * profile.rollRate * agiScale;

    _qTmp.setFromAxisAngle(_vRight.set(1, 0, 0), pitchRateAct * dt);
    player.quat.multiply(_qTmp);
    _qTmp.setFromAxisAngle(_vFwd.set(0, 0, 1), -rollRateAct * dt);
    player.quat.multiply(_qTmp);

    refreshPlayerBasis();

    const bankRad = THREE.MathUtils.degToRad(player.rollDeg);
    const coordinatedYaw = -Math.sin(bankRad) * profile.yawRate * (0.85 + (1 - speedNorm) * 0.35);
    _qTmp2.setFromAxisAngle(_worldUp, coordinatedYaw * dt);
    player.quat.premultiply(_qTmp2);

    if (Math.abs(rollIn) < 0.04 && Math.abs(player.rollDeg) < 105) {
      const levelFix = clamp(-bankRad * 0.85 * dt, -0.04, 0.04);
      _qTmp.setFromAxisAngle(_vFwd.set(0, 0, 1), levelFix);
      player.quat.multiply(_qTmp);
    }

    const radialDist = Math.hypot(player.pos.x, player.pos.z);
    if (radialDist > WORLD_SOFT_LIMIT) {
      _v1.set(-player.pos.x, 0, -player.pos.z).normalize();
      const curFlat = _v2.set(player.forward.x, 0, player.forward.z).normalize();
      const crossY = curFlat.z * _v1.x - curFlat.x * _v1.z;
      const pushStrength = smoothstep(WORLD_SOFT_LIMIT, WORLD_HARD_LIMIT, radialDist);
      _qTmp2.setFromAxisAngle(_worldUp, clamp(crossY, -1, 1) * pushStrength * 1.45 * dt);
      player.quat.premultiply(_qTmp2);
      if (boundaryWarnCooldown <= 0) {
        boundaryWarnCooldown = 4.2;
        emit('boundary-warn', {});
      }
    }

    player.quat.normalize();
    refreshPlayerBasis();

    player.vel.copy(player.forward).multiplyScalar(player.speed);
    player.pos.addScaledVector(player.vel, dt);

    if (player.pos.y > 520) {
      player.pos.y = 520;
      if (player.forward.y > 0.05) {
        _qTmp.setFromAxisAngle(_vRight.set(1, 0, 0), -0.6 * dt);
        player.quat.multiply(_qTmp).normalize();
        refreshPlayerBasis();
      }
    }

    const groundY = Math.max(0, getTerrainHeight(player.pos.x, player.pos.z));
    player.nearGround = player.pos.y - groundY < 42;

    if (player.pos.y < groundY + 7.2) {
      player.pos.y = groundY + 8.5;
      if (player.forward.y < 0.14) {
        _qTmp.setFromAxisAngle(_vRight.set(1, 0, 0), 1.45 * dt + 0.14);
        player.quat.multiply(_qTmp).normalize();
        refreshPlayerBasis();
      }
      if (scrapeCooldown <= 0) {
        scrapeCooldown = 1.25;
        emit('terrain-scrape', { overWater: groundY <= 0.5 });
        if (modeId === 'dogfight') {
          damagePlayer(10, 'terrain');
        }
      }
    }

    player.mach = clamp(player.speed / 195, 0.28, 1.95);
    player.knots = Math.round(player.speed * 2.85);
    player.altitudeFt = Math.max(0, Math.round(player.pos.y * 8.2));
    player.gForce = clamp(
      1.0 + Math.abs(pitchRateAct) * 3.4 + Math.abs(coordinatedYaw) * 2.8,
      0.4,
      9.2
    );
    player.aoaDeg = clamp(2.0 + player.pitchInput * 11.5 + (player.gForce - 1) * 1.4, -8, 22);

    if (player.mach >= 1.0 && prevMach < 1.0 && sonicBoomCooldown <= 0) {
      sonicBoomCooldown = 5.5;
      emit('sonic-boom', { mach: player.mach });
    }
    prevMach = player.mach;

    if (profile.hasVariableSweep) {
      const targetSweep =
        profile.minSweepDeg +
        smoothstep(0.55, 1.15, player.mach) * (profile.maxSweepDeg - profile.minSweepDeg);
      const maxDelta = 42 * dt;
      player.wingSweepDeg += clamp(targetSweep - player.wingSweepDeg, -maxDelta, maxDelta);
    } else {
      player.wingSweepDeg = profile.minSweepDeg;
    }

    const launchDecay = clamp(player.launchTimer / 2.2, 0, 1);
    player.suspHeave =
      Math.sin(elapsed * 18.0) * (0.006 + (player.gForce - 1) * 0.004) +
      Math.sin(elapsed * 9.5) * 0.04 * launchDecay;
    player.suspRoll = clamp(bankRad * 0.45, -0.75, 0.75);
    player.suspPitch = clamp(THREE.MathUtils.degToRad(player.aoaDeg) * 0.35, -0.35, 0.35);
    player.slipAngle = clamp(Math.sin(bankRad) * 0.24 + player.rollInput * 0.09, -0.45, 0.45);
    player.isDrifting = player.gForce > 2.4 || Math.abs(player.slipAngle) > 0.16;
    const gearB = launchDecay * 0.18 * (0.5 + 0.5 * Math.sin(elapsed * 14));
    player.wheelCompression[0] = gearB;
    player.wheelCompression[1] = gearB;
    player.wheelCompression[2] = gearB * 1.2;
    player.wheelCompression[3] = gearB * 1.2;

    if (wantCannon && cannonCooldown <= 0) {
      cannonCooldown = 1 / profile.cannonRate;
      firePlayerCannon();
    }
    if (wantMissile && !prevMissilePressed) {
      firePlayerMissile();
    }
    if (wantFlare && !prevFlarePressed) {
      deployPlayerFlares();
    }
    prevMissilePressed = wantMissile;
    prevFlarePressed = wantFlare;

    updateTargetLock(dt);
    updateEnemies(dt);
    updateProjectilesAndMissiles(dt);
    updateRings();

    return getSnapshot();
  }

  function triggerDemoExplosion() {
    _v1.copy(player.pos)
      .addScaledVector(player.forward, 118)
      .addScaledVector(player.right, 14)
      .addScaledVector(player.up, 8);
    _v1.y = Math.max(32, _v1.y);
    return spawnExplosion(_v1.x, _v1.y, _v1.z, 1.35, 'air');
  }

  function getSnapshot() {
    return {
      modeId,
      mode: MODES[modeId],
      jetId,
      elapsed,
      finished,
      score,
      kills,
      wave,
      ringsCleared,
      totalRings: rings.length,
      activeRingIndex,
      ringClearedFlags,
      cameraShake,
      player,
      lock,
      enemies,
      samStates,
      projectiles,
      missiles,
      flares,
      explosions,
      suspHeave: player.suspHeave,
      suspRoll: player.suspRoll,
      suspPitch: player.suspPitch,
      slipAngle: player.slipAngle,
      isDrifting: player.isDrifting,
      wheelCompression: player.wheelCompression,
    };
  }

  initSortie({ jetId, mode: modeId });

  return {
    initSortie,
    step,
    stepShowcase,
    firePlayerMissile,
    deployPlayerFlares,
    triggerDemoExplosion,
    spawnExplosion,
    getSnapshot,
  };
}
