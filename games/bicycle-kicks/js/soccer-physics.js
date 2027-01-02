export const PITCH = Object.freeze({
  width: 48,
  depth: 30,
  halfW: 24,
  halfD: 15,
  goalWidth: 6.4,
  goalHalfW: 3.2,
  goalHeight: 2.55,
  goalDepth: 2.35,
  postRadius: 0.1,
  ballRadius: 0.24,
  penaltyDepth: 7.4,
  penaltyHalfW: 6.6,
  centerCircleR: 4.6,
});

export const VALID_MODES = Object.freeze(['quick', 'local2p', 'cup', 'training', 'free']);
export const VALID_FORMATS = Object.freeze(['3v3', '4v4']);
export const VALID_TODS = Object.freeze(['afternoon', 'sunset', 'night']);

export const MODE_META = Object.freeze({
  quick: Object.freeze({
    id: 'quick',
    label: 'QUICK PLAY',
    sub: 'VS CPU · 90s / FIRST TO 3 GOALS',
    durationSec: 90,
    firstTo: 3,
    timed: true,
  }),
  local2p: Object.freeze({
    id: 'local2p',
    label: 'LOCAL 2P',
    sub: 'TWO PLAYERS · ONE KEYBOARD · FIRST TO 3',
    durationSec: 90,
    firstTo: 3,
    timed: true,
  }),
  cup: Object.freeze({
    id: 'cup',
    label: 'SUNSET CUP',
    sub: '3-ROUND TOURNAMENT · DAY → SUNSET → FLOODLIGHTS',
    durationSec: 90,
    firstTo: 3,
    timed: true,
  }),
  training: Object.freeze({
    id: 'training',
    label: 'TRAINING',
    sub: 'AUTO-CROSS CANNON · CHAIN 360° BICYCLE KICKS',
    durationSec: 0,
    firstTo: 999,
    timed: false,
  }),
  free: Object.freeze({
    id: 'free',
    label: 'FREE PLAY',
    sub: 'ENDLESS MEDITERRANEAN PARK KICKABOUT',
    durationSec: 0,
    firstTo: 999,
    timed: false,
  }),
});

export const CUP_ROUNDS = Object.freeze([
  Object.freeze({
    round: 1,
    opponent: 'Neighborhood Kids',
    tod: 'afternoon',
    aiSpeed: 0.9,
    aiSkill: 0.82,
    gkSkill: 0.78,
  }),
  Object.freeze({
    round: 2,
    opponent: 'Harbor Strikers',
    tod: 'sunset',
    aiSpeed: 0.98,
    aiSkill: 0.96,
    gkSkill: 0.92,
  }),
  Object.freeze({
    round: 3,
    opponent: 'MHS All-Stars',
    tod: 'night',
    aiSpeed: 1.05,
    aiSkill: 1.1,
    gkSkill: 1.04,
  }),
]);

const FIXED_DT = 1 / 120;
const GRAVITY = -18.5;
const RUN_SPEED = 7.6;
const GK_SPEED = 6.2;
const DASH_SPEED = 11.9;
const DASH_DURATION = 0.26;
const DASH_COOLDOWN = 1.35;
const SHOT_CHARGE_TIME = 0.88;
const GOLD_MIN = 0.68;
const GOLD_MAX = 0.84;
const BICYCLE_MIN_Y = 0.85;
const BICYCLE_MAX_Y = 3.0;
const BICYCLE_REACH = 2.8;
const BICYCLE_SLOWMO_SEC = 0.22;
const BICYCLE_SLOWMO_SCALE = 0.35;
const CELEBRATION_SEC = 2.6;
const TRAINING_CROSS_INTERVAL = 4.0;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function normAngle(a) {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

function lerpAngle(a, b, t) {
  return a + normAngle(b - a) * clamp(t, 0, 1);
}

function createMulberry(seed) {
  let s = (seed >>> 0) || 4407;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildFormation(team, format) {
  const dir = team === 'home' ? 1 : -1;
  const is4v4 = format === '4v4';
  if (team === 'home') {
    const list = [
      { role: 'striker', number: '07', name: 'M. Shihab', skin: 1, hair: 'spiky', x: -3.2 * dir, z: 0.0 },
      { role: 'winger', number: '10', name: 'Luca', skin: 0, hair: 'swoop', x: -8.5 * dir, z: -6.2 },
    ];
    if (is4v4) {
      list.push({ role: 'mid', number: '08', name: 'Mateo', skin: 2, hair: 'curly', x: -10.5 * dir, z: 6.4 });
    }
    list.push({ role: 'gk', number: '01', name: 'Nino', skin: 1, hair: 'cap', x: -22.5 * dir, z: 0.0 });
    return list;
  }
  const list = [
    { role: 'striker', number: '09', name: 'Marco', skin: 0, hair: 'wavy', x: -3.6 * dir, z: 0.2 },
    { role: 'winger', number: '11', name: 'Sofia', skin: 2, hair: 'ponytail', x: -8.8 * dir, z: 6.0 },
  ];
  if (is4v4) {
    list.push({ role: 'mid', number: '04', name: 'Diego', skin: 3, hair: 'curly', x: -11.0 * dir, z: -6.2 });
  }
  list.push({ role: 'gk', number: '01', name: 'Elena', skin: 0, hair: 'cap', x: -22.5 * dir, z: 0.0 });
  return list;
}

function createPlayerRecord(id, team, spec) {
  const facing = team === 'home' ? 0 : Math.PI;
  return {
    id,
    team,
    role: spec.role,
    isGk: spec.role === 'gk',
    number: spec.number,
    name: spec.name,
    skin: spec.skin,
    hair: spec.hair,
    homeX: spec.x,
    homeZ: spec.z,
    x: spec.x,
    y: 0,
    z: spec.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: facing,
    speed: 0,
    leanRoll: 0,
    leanPitch: 0,
    stridePhase: id * 1.13,
    dashTimer: 0,
    dashCooldown: 0,
    tackleTimer: 0,
    kickTimer: 0,
    kickPower: 0,
    bicycleTimer: 0,
    bicycleDuration: 0.68,
    diveTimer: 0,
    diveDir: 0,
    stunTimer: 0,
    pickupBlock: 0,
    celebrateTimer: 0,
    chargingShot: false,
    shotCharge: 0,
    chargeHoldWasDown: false,
    dribbleTap: 0,
    aiDecisionTimer: 0,
    aiTargetX: spec.x,
    aiTargetZ: spec.z,
  };
}

export function createSoccerEngine(opts = {}) {
  const onEvent = typeof opts.onEvent === 'function' ? opts.onEvent : () => {};
  const rand = createMulberry(opts.seed || 2027044);

  let mode = 'quick';
  let format = '3v3';
  let tod = 'afternoon';
  let cupRound = 1;
  let showcase = false;

  let clockSec = 90;
  let elapsedMatchSec = 0;
  let suddenDeath = false;
  let finished = false;
  let winner = null;
  let scoreHome = 0;
  let scoreAway = 0;
  let homeGoalsMatch = 0;
  let homeBicycleGoalsMatch = 0;
  let homeGoldShotsMatch = 0;
  let homeStealsMatch = 0;

  let players = [];
  let activeHomeId = 0;
  let activeAwayId = -1;

  let slowMoTimer = 0;
  let celebrationTimer = 0;
  let celebrationScorerId = -1;
  let celebrationTeam = null;
  let celebrationIsBicycle = false;
  let celebrationIsGold = false;
  let kickoffFreezeTimer = 0;
  let trainingCrossTimer = 1.6;
  let shakeIntensity = 0;
  let accumulator = 0;

  const ball = {
    x: 0,
    y: PITCH.ballRadius,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spinX: 0,
    spinY: 0,
    spinZ: 0,
    ownerId: -1,
    lastTouchTeam: null,
    lastTouchPlayerId: -1,
    shotKind: 'normal',
    shotGlowTimer: 0,
    inGoalNet: false,
    netSide: 0,
    trailAge: 0,
  };

  let passCallout = null;

  const physicsTelemetry = {
    suspHeave: 0,
    suspRoll: 0,
    suspPitch: 0,
    slipAngle: 0,
    isDrifting: false,
    wheelCompression: [0.02, 0.02, 0.02, 0.02],
    surfaceType: 'turf-grass',
  };

  function emit(type, payload = {}) {
    onEvent(type, payload);
  }

  function getCupConfig() {
    if (mode !== 'cup') {
      return { round: 1, opponent: 'Park Rivals', tod, aiSpeed: 0.96, aiSkill: 0.92, gkSkill: 0.88 };
    }
    return CUP_ROUNDS[clamp(cupRound - 1, 0, CUP_ROUNDS.length - 1)];
  }

  function getPlayerById(id) {
    if (id < 0 || id >= players.length) return null;
    return players[id];
  }

  function buildSquads() {
    players = [];
    const homeSpecs = buildFormation('home', format);
    const awaySpecs = buildFormation('away', format);

    if (mode === 'training') {
      const trainingHome = [
        homeSpecs[0],
        { role: 'winger', number: '10', name: 'Luca', skin: 0, hair: 'swoop', x: 6.5, z: -8.5 },
      ];
      const trainingAway = [
        { role: 'mid', number: '04', name: 'Diego', skin: 3, hair: 'curly', x: 16.5, z: 4.5 },
        awaySpecs[awaySpecs.length - 1],
      ];
      for (let i = 0; i < trainingHome.length; i += 1) {
        players.push(createPlayerRecord(players.length, 'home', trainingHome[i]));
      }
      for (let i = 0; i < trainingAway.length; i += 1) {
        players.push(createPlayerRecord(players.length, 'away', trainingAway[i]));
      }
      players[0].x = 12.2;
      players[0].z = 0.0;
      players[0].homeX = 12.2;
      players[0].homeZ = 0.0;
    } else {
      for (let i = 0; i < homeSpecs.length; i += 1) {
        players.push(createPlayerRecord(players.length, 'home', homeSpecs[i]));
      }
      for (let i = 0; i < awaySpecs.length; i += 1) {
        players.push(createPlayerRecord(players.length, 'away', awaySpecs[i]));
      }
    }

    activeHomeId = 0;
    activeAwayId = mode === 'local2p' ? players.findIndex((p) => p.team === 'away' && !p.isGk) : -1;
  }

  function resetPositionsForKickoff(receivingTeam = 'home') {
    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      p.x = p.homeX;
      p.y = 0;
      p.z = p.homeZ;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.yaw = p.team === 'home' ? 0 : Math.PI;
      p.speed = 0;
      p.leanRoll = 0;
      p.leanPitch = 0;
      p.dashTimer = 0;
      p.tackleTimer = 0;
      p.kickTimer = 0;
      p.bicycleTimer = 0;
      p.diveTimer = 0;
      p.stunTimer = 0;
      p.pickupBlock = 0;
      p.celebrateTimer = 0;
      p.chargingShot = false;
      p.shotCharge = 0;
    }

    if (mode === 'training') {
      const hero = players[0];
      if (hero) {
        hero.x = 13.0;
        hero.z = 0.0;
        hero.yaw = 0;
      }
      ball.x = 15.2;
      ball.y = PITCH.ballRadius;
      ball.z = 0.0;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.ownerId = -1;
      ball.inGoalNet = false;
      ball.netSide = 0;
      ball.shotKind = 'normal';
      ball.shotGlowTimer = 0;
      trainingCrossTimer = 1.25;
      kickoffFreezeTimer = 0.25;
      return;
    }

    ball.x = receivingTeam === 'home' ? -0.45 : 0.45;
    ball.y = PITCH.ballRadius;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.spinX = 0;
    ball.spinY = 0;
    ball.spinZ = 0;
    ball.ownerId = -1;
    ball.inGoalNet = false;
    ball.netSide = 0;
    ball.shotKind = 'normal';
    ball.shotGlowTimer = 0;
    kickoffFreezeTimer = 0.45;
    activeHomeId = 0;
    if (mode === 'local2p') {
      const firstAway = players.findIndex((p) => p.team === 'away' && !p.isGk);
      activeAwayId = firstAway >= 0 ? firstAway : -1;
    }
  }

  function startMatch(optsStart = {}) {
    mode = VALID_MODES.includes(optsStart.mode) ? optsStart.mode : mode;
    format = VALID_FORMATS.includes(optsStart.format) ? optsStart.format : format;
    if (optsStart.cupRound !== undefined) {
      cupRound = clamp(Math.round(Number(optsStart.cupRound) || 1), 1, CUP_ROUNDS.length);
    } else if (mode !== 'cup') {
      cupRound = 1;
    }

    if (mode === 'cup') {
      tod = getCupConfig().tod;
    } else if (VALID_TODS.includes(optsStart.tod)) {
      tod = optsStart.tod;
    }

    showcase = Boolean(optsStart.showcase);
    const meta = MODE_META[mode] || MODE_META.quick;
    clockSec = meta.durationSec;
    elapsedMatchSec = 0;
    suddenDeath = false;
    finished = false;
    winner = null;
    scoreHome = 0;
    scoreAway = 0;
    homeGoalsMatch = 0;
    homeBicycleGoalsMatch = 0;
    homeGoldShotsMatch = 0;
    homeStealsMatch = 0;
    slowMoTimer = 0;
    celebrationTimer = 0;
    celebrationScorerId = -1;
    celebrationTeam = null;
    celebrationIsBicycle = false;
    celebrationIsGold = false;
    shakeIntensity = 0;
    accumulator = 0;
    passCallout = null;

    buildSquads();
    resetPositionsForKickoff('home');

    if (!showcase) {
      emit('kickoff', {
        mode,
        format,
        tod,
        cupRound,
        opponent: getCupConfig().opponent,
      });
    }
    return getSnapshot();
  }

  function launchTrainingCross() {
    const hero = players[0];
    if (!hero) return;
    const fromTop = rand() > 0.5;
    const startX = clamp(hero.x - 1.5 + (rand() - 0.5) * 2.5, 5.5, 16.5);
    const startZ = fromTop ? -12.6 : 12.6;
    const targetX = clamp(hero.x + 1.15, 11.5, 18.2);
    const targetZ = clamp(hero.z + (rand() - 0.5) * 1.4, -3.2, 3.2);
    const flightT = 1.05;

    ball.ownerId = -1;
    ball.inGoalNet = false;
    ball.netSide = 0;
    ball.x = startX;
    ball.y = 0.72;
    ball.z = startZ;
    ball.vx = (targetX - startX) / flightT;
    ball.vz = (targetZ - startZ) / flightT;
    const desiredApexY = 1.68;
    ball.vy = (desiredApexY - ball.y - 0.5 * GRAVITY * flightT * flightT) / flightT;
    ball.spinY = fromTop ? -2.2 : 2.2;
    ball.shotKind = 'cross';
    ball.shotGlowTimer = 1.1;
    ball.lastTouchTeam = 'home';
    ball.lastTouchPlayerId = players.length > 1 ? 1 : 0;
    emit('cross-cannon', { x: startX, y: ball.y, z: startZ, targetX, targetZ });
  }

  function canPlayerBicycleKick(p) {
    if (!p || p.isGk || p.bicycleTimer > 0 || p.stunTimer > 0) return false;
    if (ball.ownerId !== -1 && ball.ownerId !== p.id) return false;
    if (ball.y < BICYCLE_MIN_Y || ball.y > BICYCLE_MAX_Y) return false;
    const dist = Math.hypot(ball.x - p.x, ball.z - p.z);
    return dist <= BICYCLE_REACH;
  }

  function executeBicycleKick(p) {
    const goalX = p.team === 'home' ? PITCH.halfW : -PITCH.halfW;
    const cornerSign = p.z >= 0 ? -1 : 1;
    const aimZ = cornerSign * (PITCH.goalHalfW * (0.58 + rand() * 0.24));
    const aimY = PITCH.goalHeight * 0.74;

    const dx = goalX - ball.x;
    const dz = aimZ - ball.z;
    const horizDist = Math.max(2.5, Math.hypot(dx, dz));
    const speed = 26.8;
    const flightT = horizDist / speed;

    ball.ownerId = -1;
    ball.x = lerp(ball.x, p.x + Math.cos(p.yaw) * 0.45, 0.35);
    ball.y = clamp(ball.y, 1.15, 2.35);
    ball.z = lerp(ball.z, p.z + Math.sin(p.yaw) * 0.45, 0.35);

    ball.vx = (dx / horizDist) * speed;
    ball.vz = (dz / horizDist) * speed;
    const neededVy = (aimY - ball.y - 0.5 * GRAVITY * flightT * flightT) / Math.max(0.18, flightT);
    ball.vy = clamp(neededVy, 1.8, 9.5);
    ball.spinY = (p.team === 'home' ? -1 : 1) * cornerSign * 9.5;
    ball.spinX = 14.0;
    ball.lastTouchTeam = p.team;
    ball.lastTouchPlayerId = p.id;
    ball.shotKind = 'bicycle';
    ball.shotGlowTimer = 1.65;

    p.chargingShot = false;
    p.shotCharge = 0;
    p.pickupBlock = 0.55;
    p.bicycleTimer = p.bicycleDuration;
    p.vy = 6.2;
    p.y = Math.max(p.y, 0.32);
    p.yaw = Math.atan2(dz, dx);
    p.vx = -(dx / horizDist) * 2.2;
    p.vz = -(dz / horizDist) * 2.2;

    slowMoTimer = BICYCLE_SLOWMO_SEC;
    shakeIntensity = Math.max(shakeIntensity, 0.95);

    emit('bicycle-kick', {
      playerId: p.id,
      team: p.team,
      x: ball.x,
      y: ball.y,
      z: ball.z,
      vx: ball.vx,
      vz: ball.vz,
    });
  }

  function executeShot(p, chargeNorm, moveX, moveZ) {
    const goalX = p.team === 'home' ? PITCH.halfW : -PITCH.halfW;
    const isGold = chargeNorm >= GOLD_MIN && chargeNorm <= GOLD_MAX;
    const overcharged = chargeNorm > 0.91;

    let aimZ = p.z * 0.35;
    if (Math.abs(moveZ) > 0.15) {
      aimZ = clamp(moveZ * PITCH.goalHalfW * 0.88, -PITCH.goalHalfW * 0.92, PITCH.goalHalfW * 0.92);
    } else {
      aimZ = (p.z >= 0 ? -1 : 1) * PITCH.goalHalfW * (isGold ? 0.72 : 0.48);
    }
    if (overcharged) {
      aimZ += (rand() - 0.5) * 2.6;
    }

    const dx = goalX - ball.x;
    const dz = aimZ - ball.z;
    const horizDist = Math.max(1.5, Math.hypot(dx, dz));

    const speed = isGold
      ? 24.8
      : lerp(13.5, 21.8, clamp(chargeNorm, 0.15, 1.0));
    const targetY = isGold
      ? PITCH.goalHeight * 0.62
      : overcharged
        ? PITCH.goalHeight * 1.18
        : lerp(0.55, PITCH.goalHeight * 0.68, clamp(chargeNorm, 0, 1));
    const flightT = horizDist / speed;
    const neededVy = (targetY - ball.y - 0.5 * GRAVITY * flightT * flightT) / Math.max(0.2, flightT);

    ball.ownerId = -1;
    ball.vx = (dx / horizDist) * speed;
    ball.vz = (dz / horizDist) * speed;
    ball.vy = clamp(neededVy, 1.2, overcharged ? 11.2 : 8.2);
    ball.spinY = isGold ? -Math.sign(aimZ || 1) * 7.8 : (moveZ || 0) * -2.6;
    ball.spinX = 9.0;
    ball.lastTouchTeam = p.team;
    ball.lastTouchPlayerId = p.id;
    ball.shotKind = isGold ? 'gold' : 'normal';
    ball.shotGlowTimer = isGold ? 1.25 : 0.35;

    p.chargingShot = false;
    p.shotCharge = 0;
    p.pickupBlock = 0.35;
    p.kickTimer = 0.3;
    p.kickPower = clamp(chargeNorm, 0.3, 1.0);
    p.yaw = Math.atan2(dz, dx);

    if (isGold) {
      if (p.team === 'home') homeGoldShotsMatch += 1;
      shakeIntensity = Math.max(shakeIntensity, 0.55);
      emit('gold-shot', { playerId: p.id, team: p.team, x: ball.x, y: ball.y, z: ball.z });
    } else {
      emit('kick', { playerId: p.id, team: p.team, power: p.kickPower, x: ball.x, y: ball.y, z: ball.z });
    }
  }

  function executeShotFake(p, moveX, moveZ) {
    p.chargingShot = false;
    p.shotCharge = 0;
    p.dashTimer = DASH_DURATION * 0.92;
    p.dashCooldown = DASH_COOLDOWN * 0.72;

    let nearestOpp = null;
    let bestD = 999;
    for (let i = 0; i < players.length; i += 1) {
      const o = players[i];
      if (o.team === p.team) continue;
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      if (d < bestD) {
        bestD = d;
        nearestOpp = o;
      }
      if (d <= 4.2 && !o.isGk) {
        o.stunTimer = Math.max(o.stunTimer, 0.45);
        o.vx *= 0.25;
        o.vz *= 0.25;
      }
    }

    let feintAngle = p.yaw + (p.z >= 0 ? -0.82 : 0.82);
    if (Math.hypot(moveX, moveZ) > 0.2) {
      feintAngle = Math.atan2(moveZ, moveX);
    } else if (nearestOpp) {
      const awayZ = p.z - nearestOpp.z;
      const sideSign = awayZ >= 0 ? 1 : -1;
      feintAngle = (p.team === 'home' ? 0 : Math.PI) + sideSign * 0.78;
    }

    p.yaw = feintAngle;
    p.vx = Math.cos(feintAngle) * DASH_SPEED * 0.95;
    p.vz = Math.sin(feintAngle) * DASH_SPEED * 0.95;
    emit('shot-fake', { playerId: p.id, team: p.team, x: p.x, y: p.y, z: p.z });
  }

  function findBestPassTarget(passer, aimX, aimZ, isThrough = false) {
    const hasAim = Math.hypot(aimX, aimZ) > 0.2;
    const ax = hasAim ? aimX / Math.hypot(aimX, aimZ) : Math.cos(passer.yaw);
    const az = hasAim ? aimZ / Math.hypot(aimX, aimZ) : Math.sin(passer.yaw);
    const atkDir = passer.team === 'home' ? 1 : -1;

    let best = null;
    let bestScore = -999;

    for (let i = 0; i < players.length; i += 1) {
      const mate = players[i];
      if (mate.id === passer.id || mate.team !== passer.team || mate.isGk) continue;
      const dx = mate.x - passer.x;
      const dz = mate.z - passer.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.2 || dist > 30) continue;
      const align = (dx / dist) * ax + (dz / dist) * az;
      const forwardBonus = (dx * atkDir) / Math.max(4, dist);
      let oppDist = 99;
      for (let j = 0; j < players.length; j += 1) {
        const opp = players[j];
        if (opp.team === passer.team) continue;
        const od = Math.hypot(opp.x - mate.x, opp.z - mate.z);
        if (od < oppDist) oppDist = od;
      }
      const openBonus = clamp(oppDist / 6.0, 0, 1.3);
      const score = align * 2.2 + forwardBonus * (isThrough ? 1.55 : 0.75) + openBonus * 1.15 - dist * 0.03;
      if (score > bestScore) {
        bestScore = score;
        best = { mate, dist, openBonus, score };
      }
    }
    return best;
  }

  function executePass(p, moveX, moveZ, isThrough = false) {
    const targetInfo = findBestPassTarget(p, moveX, moveZ, isThrough);
    const atkDir = p.team === 'home' ? 1 : -1;

    let tx;
    let tz;
    let targetMate = null;
    if (targetInfo) {
      targetMate = targetInfo.mate;
      const leadSec = isThrough ? 0.65 : 0.28;
      tx = clamp(
        targetMate.x + targetMate.vx * leadSec + (isThrough ? atkDir * 4.2 : atkDir * 0.65),
        -PITCH.halfW + 1.8,
        PITCH.halfW - 1.8
      );
      tz = clamp(targetMate.z + targetMate.vz * leadSec, -PITCH.halfD + 1.5, PITCH.halfD - 1.5);
    } else {
      const dirA = Math.hypot(moveX, moveZ) > 0.2 ? Math.atan2(moveZ, moveX) : p.yaw;
      tx = p.x + Math.cos(dirA) * (isThrough ? 12 : 8.5);
      tz = p.z + Math.sin(dirA) * (isThrough ? 12 : 8.5);
    }

    const dx = tx - ball.x;
    const dz = tz - ball.z;
    const dist = Math.max(1.0, Math.hypot(dx, dz));
    const speed = clamp(dist * (isThrough ? 1.38 : 1.25), 11.2, isThrough ? 20.5 : 17.5);

    ball.ownerId = -1;
    ball.vx = (dx / dist) * speed;
    ball.vz = (dz / dist) * speed;
    ball.vy = isThrough ? 1.85 : 0.85;
    ball.spinY = 0;
    ball.lastTouchTeam = p.team;
    ball.lastTouchPlayerId = p.id;
    ball.shotKind = 'normal';
    ball.shotGlowTimer = 0.2;

    p.chargingShot = false;
    p.shotCharge = 0;
    p.pickupBlock = 0.34;
    p.kickTimer = 0.24;
    p.kickPower = 0.55;
    p.yaw = Math.atan2(dz, dx);

    if (targetMate && !targetMate.isGk) {
      if (p.team === 'home' && !showcase) activeHomeId = targetMate.id;
      else if (p.team === 'away' && mode === 'local2p') activeAwayId = targetMate.id;
    }

    emit('pass', { playerId: p.id, team: p.team, through: isThrough, x: ball.x, y: ball.y, z: ball.z });
  }

  function executeChip(p, moveX, moveZ) {
    const atkDir = p.team === 'home' ? 1 : -1;
    const goalX = atkDir * PITCH.halfW;
    const mateInfo = findBestPassTarget(p, moveX, moveZ, false);

    let tx;
    let tz;
    let vy = 8.9;
    let speed = 11.6;

    const distToGoal = Math.hypot(goalX - p.x, p.z);
    if (mateInfo && mateInfo.dist > 3.5 && distToGoal > 12.5) {
      const m = mateInfo.mate;
      tx = clamp(m.x + atkDir * 2.2, -PITCH.halfW + 3.0, PITCH.halfW - 3.0);
      tz = clamp(m.z * 0.85, -PITCH.halfD + 2.0, PITCH.halfD - 2.0);
      const d = Math.max(3.5, Math.hypot(tx - ball.x, tz - ball.z));
      const flightT = 1.02;
      speed = clamp(d / flightT, 8.2, 13.8);
      vy = clamp((1.55 - ball.y - 0.5 * GRAVITY * flightT * flightT) / flightT, 8.4, 10.2);
      if (p.team === 'home' && !showcase) activeHomeId = m.id;
      else if (p.team === 'away' && mode === 'local2p') activeAwayId = m.id;
    } else if (distToGoal < 17.0) {
      tx = goalX;
      tz = clamp(moveZ * 2.4, -PITCH.goalHalfW * 0.78, PITCH.goalHalfW * 0.78);
      const d = Math.max(3.0, Math.hypot(tx - ball.x, tz - ball.z));
      const flightT = clamp(d / 11.8, 0.75, 1.12);
      speed = d / flightT;
      vy = clamp((1.7 - ball.y - 0.5 * GRAVITY * flightT * flightT) / flightT, 8.2, 10.6);
    } else {
      const ang = Math.hypot(moveX, moveZ) > 0.2 ? Math.atan2(moveZ, moveX) : p.yaw;
      tx = p.x + Math.cos(ang) * 9.5;
      tz = p.z + Math.sin(ang) * 9.5;
      speed = 9.4;
      vy = 8.9;
    }

    const dx = tx - ball.x;
    const dz = tz - ball.z;
    const dist = Math.max(1.0, Math.hypot(dx, dz));

    ball.ownerId = -1;
    ball.vx = (dx / dist) * speed;
    ball.vz = (dz / dist) * speed;
    ball.vy = vy;
    ball.spinY = 0;
    ball.lastTouchTeam = p.team;
    ball.lastTouchPlayerId = p.id;
    ball.shotKind = 'chip';
    ball.shotGlowTimer = 0.85;

    p.chargingShot = false;
    p.shotCharge = 0;
    p.pickupBlock = 0.42;
    p.kickTimer = 0.28;
    p.kickPower = 0.65;
    p.yaw = Math.atan2(dz, dx);

    emit('chip', { playerId: p.id, team: p.team, x: ball.x, y: ball.y, z: ball.z });
  }

  function switchActiveDefender(team) {
    let bestId = -1;
    let bestDist = 999;
    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      if (p.team !== team || p.isGk) continue;
      const d = Math.hypot(p.x - ball.x, p.z - ball.z);
      if (d < bestDist) {
        bestDist = d;
        bestId = p.id;
      }
    }
    if (bestId >= 0) {
      if (team === 'home') activeHomeId = bestId;
      else if (team === 'away') activeAwayId = bestId;
    }
  }

  function applyHumanInput(p, inp, dt) {
    if (!p || !inp) return;
    if (p.stunTimer > 0 || p.bicycleTimer > 0) {
      p.chargingShot = false;
      p.shotCharge = 0;
      return;
    }

    const mx = clamp(Number(inp.moveX) || 0, -1, 1);
    const mz = clamp(Number(inp.moveZ) || 0, -1, 1);
    const mag = Math.hypot(mx, mz);
    const nx = mag > 1 ? mx / mag : mx;
    const nz = mag > 1 ? mz / mag : mz;
    const hasBall = ball.ownerId === p.id;

    if (inp.dash) {
      if (p.chargingShot && hasBall) {
        executeShotFake(p, nx, nz);
        return;
      }
      if (p.dashCooldown <= 0) {
        p.dashTimer = DASH_DURATION;
        p.dashCooldown = DASH_COOLDOWN;
        if (!hasBall) {
          p.tackleTimer = DASH_DURATION;
        }
        const dirA = mag > 0.15 ? Math.atan2(nz, nx) : p.yaw;
        p.yaw = dirA;
        p.vx = Math.cos(dirA) * DASH_SPEED;
        p.vz = Math.sin(dirA) * DASH_SPEED;
        emit('dash', { playerId: p.id, team: p.team, tackle: !hasBall, x: p.x, y: p.y, z: p.z });
      }
    }

    if (inp.shootPress && canPlayerBicycleKick(p)) {
      executeBicycleKick(p);
      return;
    }

    if (hasBall) {
      if (inp.pass) {
        executePass(p, nx, nz, false);
        return;
      }
      if (inp.through) {
        executePass(p, nx, nz, true);
        return;
      }
      if (inp.chip) {
        executeChip(p, nx, nz);
        return;
      }

      if (inp.shootHold) {
        p.chargingShot = true;
        p.shotCharge = clamp(p.shotCharge + dt / SHOT_CHARGE_TIME, 0, 1);
        if (p.shotCharge >= 1.0) {
          executeShot(p, 1.0, nx, nz);
        }
      } else if (p.chargingShot || inp.shootRelease) {
        const ch = Math.max(0.22, p.shotCharge);
        executeShot(p, ch, nx, nz);
      }
    } else {
      p.chargingShot = false;
      p.shotCharge = 0;

      if (inp.shootRelease && canPlayerBicycleKick(p)) {
        executeBicycleKick(p);
        return;
      }
      if (inp.pass) {
        switchActiveDefender(p.team);
      }
      if (inp.chip && mode === 'training' && ball.y <= PITCH.ballRadius + 0.12 && ball.ownerId === -1) {
        launchTrainingCross();
        trainingCrossTimer = TRAINING_CROSS_INTERVAL;
      }
    }

    const chargeSlow = p.chargingShot ? 0.68 : 1.0;
    const dribbleSlow = hasBall ? 0.94 : 1.0;
    const maxSpd = (p.dashTimer > 0 ? DASH_SPEED : RUN_SPEED * dribbleSlow * chargeSlow);

    if (p.dashTimer <= 0) {
      const targetVx = nx * maxSpd;
      const targetVz = nz * maxSpd;
      const accel = mag > 0.08 ? 36.0 : 28.0;
      const blend = 1 - Math.exp(-accel * dt);
      p.vx = lerp(p.vx, targetVx, blend);
      p.vz = lerp(p.vz, targetVz, blend);
    }

    const spd = Math.hypot(p.vx, p.vz);
    if (mag > 0.12) {
      const desiredYaw = Math.atan2(nz, nx);
      const turnDelta = normAngle(desiredYaw - p.yaw);
      p.yaw = lerpAngle(p.yaw, desiredYaw, 1 - Math.exp(-18 * dt));
      p.leanRoll = lerp(p.leanRoll, clamp(-turnDelta * 0.42, -0.34, 0.34), 1 - Math.exp(-14 * dt));
    } else {
      p.leanRoll = lerp(p.leanRoll, 0, 1 - Math.exp(-12 * dt));
    }
    p.leanPitch = lerp(p.leanPitch, clamp((spd / RUN_SPEED) * 0.16, 0, 0.24), 1 - Math.exp(-10 * dt));
  }

  function updateGoalkeeperAI(gk, dt, cupCfg) {
    const isHome = gk.team === 'home';
    const lineX = isHome ? -PITCH.halfW + 1.35 : PITCH.halfW - 1.35;
    const atkDir = isHome ? 1 : -1;

    if (ball.ownerId === gk.id) {
      gk.aiDecisionTimer -= dt;
      if (gk.aiDecisionTimer <= 0) {
        executePass(gk, atkDir, (rand() - 0.5) * 0.8, false);
      }
      gk.vx *= 0.85;
      gk.vz *= 0.85;
      gk.yaw = isHome ? 0 : Math.PI;
      return;
    }

    if (gk.diveTimer > 0) {
      gk.vx *= Math.exp(-3.4 * dt);
      gk.vz *= Math.exp(-2.2 * dt);
      return;
    }

    const ballIncoming = isHome ? ball.vx < -6.5 : ball.vx > 6.5;
    const distX = Math.abs(ball.x - lineX);
    if (ballIncoming && distX < 13.5 && ball.ownerId === -1 && Math.abs(ball.z) < PITCH.goalHalfW + 2.4) {
      const timeToLine = distX / Math.max(4, Math.abs(ball.vx));
      if (timeToLine < 0.72) {
        const predZ = clamp(ball.z + ball.vz * timeToLine, -PITCH.goalHalfW + 0.35, PITCH.goalHalfW - 0.35);
        const dz = predZ - gk.z;
        const canReact = ball.shotKind === 'bicycle'
          ? Math.abs(dz) < 1.95 * cupCfg.gkSkill
          : ball.shotKind === 'gold'
            ? Math.abs(dz) < 2.35 * cupCfg.gkSkill
            : Math.abs(dz) < 3.45 * cupCfg.gkSkill;
        if (Math.abs(dz) > 0.75 && canReact) {
          gk.diveTimer = 0.56;
          gk.diveDir = Math.sign(dz);
          gk.vz = gk.diveDir * (6.2 * cupCfg.gkSkill);
          gk.vx = atkDir * 1.1;
          gk.vy = ball.y > 1.25 ? 3.2 : 1.5;
          gk.yaw = isHome ? 0 : Math.PI;
          emit('gk-dive', { playerId: gk.id, team: gk.team, dir: gk.diveDir, x: gk.x, z: gk.z });
          return;
        }
      }
    }

    const threat = clamp(1 - Math.abs(ball.x - lineX) / 22, 0, 1);
    const desiredX = lineX + atkDir * threat * 1.9;
    const desiredZ = clamp(ball.z * 0.62, -PITCH.goalHalfW + 0.55, PITCH.goalHalfW - 0.55);
    const dx = desiredX - gk.x;
    const dz = desiredZ - gk.z;
    const d = Math.hypot(dx, dz);
    const maxSpd = GK_SPEED * cupCfg.gkSkill;
    if (d > 0.15) {
      const spd = Math.min(maxSpd, d * 5.2);
      gk.vx = lerp(gk.vx, (dx / d) * spd, 1 - Math.exp(-14 * dt));
      gk.vz = lerp(gk.vz, (dz / d) * spd, 1 - Math.exp(-14 * dt));
    } else {
      gk.vx *= Math.exp(-12 * dt);
      gk.vz *= Math.exp(-12 * dt);
    }
    gk.yaw = Math.atan2(ball.z - gk.z, ball.x - gk.x);
    gk.leanRoll = lerp(gk.leanRoll, 0, 1 - Math.exp(-10 * dt));
    gk.leanPitch = lerp(gk.leanPitch, 0.05, 1 - Math.exp(-10 * dt));
  }

  function updateOutfieldAI(p, dt, cupCfg, isChaser) {
    if (p.stunTimer > 0 || p.bicycleTimer > 0) {
      p.vx *= Math.exp(-8 * dt);
      p.vz *= Math.exp(-8 * dt);
      return;
    }

    const isHome = p.team === 'home';
    const atkDir = isHome ? 1 : -1;
    const goalX = atkDir * PITCH.halfW;
    const teamHasBall = ball.ownerId >= 0 && players[ball.ownerId]?.team === p.team;
    const iHaveBall = ball.ownerId === p.id;
    const maxSpd = RUN_SPEED * (isHome && !showcase ? 0.96 : cupCfg.aiSpeed);

    if (iHaveBall) {
      const distGoal = Math.hypot(goalX - p.x, p.z);
      p.aiDecisionTimer -= dt;

      if (distGoal < 12.8 && p.aiDecisionTimer <= 0) {
        const ch = 0.56 + rand() * 0.28 * cupCfg.aiSkill;
        executeShot(p, clamp(ch, 0.48, 0.86), atkDir, (rand() - 0.5) * 1.4);
        p.aiDecisionTimer = 0.7;
        return;
      }

      if (p.aiDecisionTimer <= 0) {
        let pressured = false;
        for (let i = 0; i < players.length; i += 1) {
          const opp = players[i];
          if (opp.team === p.team || opp.isGk) continue;
          if (Math.hypot(opp.x - p.x, opp.z - p.z) < 2.8) {
            pressured = true;
            break;
          }
        }
        if (pressured || (isHome && !showcase && mode !== 'training')) {
          const target = findBestPassTarget(p, atkDir, 0, false);
          if (target && target.score > 0.6) {
            executePass(p, atkDir, 0, false);
            p.aiDecisionTimer = 0.6;
            return;
          }
        }
        p.aiDecisionTimer = 0.38;
      }

      const targetX = goalX - atkDir * 4.5;
      const targetZ = clamp(p.z * 0.55, -7.5, 7.5);
      const dx = targetX - p.x;
      const dz = targetZ - p.z;
      const d = Math.max(0.1, Math.hypot(dx, dz));
      p.vx = lerp(p.vx, (dx / d) * maxSpd * 0.92, 1 - Math.exp(-12 * dt));
      p.vz = lerp(p.vz, (dz / d) * maxSpd * 0.92, 1 - Math.exp(-12 * dt));
      p.yaw = lerpAngle(p.yaw, Math.atan2(p.vz, p.vx), 1 - Math.exp(-14 * dt));
      return;
    }

    if (showcase && canPlayerBicycleKick(p) && Math.abs(goalX - p.x) < 16 && rand() < 0.08) {
      executeBicycleKick(p);
      return;
    }

    let tx = p.homeX;
    let tz = p.homeZ;

    if (mode === 'training') {
      if (p.team === 'home') {
        tx = clamp(ball.x - 5.0, 2.0, 14.0);
        tz = -10.5;
      } else {
        tx = clamp(ball.x + 2.8, 12.0, 20.0);
        tz = clamp(ball.z + 3.2, -6.0, 6.0);
      }
    } else if (isChaser) {
      tx = ball.x + ball.vx * 0.16;
      tz = ball.z + ball.vz * 0.16;
      if (
        ball.ownerId >= 0 &&
        players[ball.ownerId]?.team !== p.team &&
        Math.hypot(ball.x - p.x, ball.z - p.z) < 2.15 &&
        p.dashCooldown <= 0 &&
        rand() < 0.014 * cupCfg.aiSkill
      ) {
        p.dashTimer = DASH_DURATION * 0.85;
        p.tackleTimer = DASH_DURATION * 0.85;
        p.dashCooldown = DASH_COOLDOWN * 1.35;
        const a = Math.atan2(ball.z - p.z, ball.x - p.x);
        p.yaw = a;
        p.vx = Math.cos(a) * DASH_SPEED * 0.88;
        p.vz = Math.sin(a) * DASH_SPEED * 0.88;
        return;
      }
    } else if (teamHasBall) {
      const wingSign = p.homeZ < 0 ? -1 : 1;
      tx = clamp(ball.x + atkDir * (p.role === 'striker' ? 8.8 : 6.4), -PITCH.halfW + 3.5, PITCH.halfW - 3.5);
      tz = clamp(wingSign * 6.8 + Math.sin(elapsedMatchSec * 1.1 + p.id) * 2.4, -PITCH.halfD + 2.4, PITCH.halfD - 2.4);
    } else {
      tx = clamp(lerp(p.homeX, ball.x - atkDir * 4.5, 0.55), -PITCH.halfW + 3.5, PITCH.halfW - 3.5);
      tz = clamp(lerp(p.homeZ, ball.z * 0.65, 0.55), -PITCH.halfD + 2.4, PITCH.halfD - 2.4);
    }

    const dx = tx - p.x;
    const dz = tz - p.z;
    const d = Math.hypot(dx, dz);
    if (p.dashTimer <= 0) {
      if (d > 0.35) {
        const pace = isChaser ? maxSpd : maxSpd * 0.88;
        const spd = Math.min(pace, d * 4.0);
        p.vx = lerp(p.vx, (dx / d) * spd, 1 - Math.exp(-13 * dt));
        p.vz = lerp(p.vz, (dz / d) * spd, 1 - Math.exp(-13 * dt));
      } else {
        p.vx *= Math.exp(-12 * dt);
        p.vz *= Math.exp(-12 * dt);
      }
    }
    const curSpd = Math.hypot(p.vx, p.vz);
    const lookYaw = curSpd > 0.6 ? Math.atan2(p.vz, p.vx) : Math.atan2(ball.z - p.z, ball.x - p.x);
    const turnD = normAngle(lookYaw - p.yaw);
    p.yaw = lerpAngle(p.yaw, lookYaw, 1 - Math.exp(-14 * dt));
    p.leanRoll = lerp(p.leanRoll, clamp(-turnD * 0.35, -0.28, 0.28), 1 - Math.exp(-12 * dt));
    p.leanPitch = lerp(p.leanPitch, clamp((curSpd / RUN_SPEED) * 0.14, 0, 0.22), 1 - Math.exp(-10 * dt));
  }

  function resolvePlayerCollisionsAndBounds(dt) {
    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      if (p.dashTimer > 0) p.dashTimer = Math.max(0, p.dashTimer - dt);
      if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      if (p.tackleTimer > 0) p.tackleTimer = Math.max(0, p.tackleTimer - dt);
      if (p.kickTimer > 0) p.kickTimer = Math.max(0, p.kickTimer - dt);
      if (p.bicycleTimer > 0) p.bicycleTimer = Math.max(0, p.bicycleTimer - dt);
      if (p.diveTimer > 0) p.diveTimer = Math.max(0, p.diveTimer - dt);
      if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
      if (p.pickupBlock > 0) p.pickupBlock = Math.max(0, p.pickupBlock - dt);

      p.x += p.vx * dt;
      p.z += p.vz * dt;

      if (p.y > 0 || p.vy !== 0) {
        p.vy += GRAVITY * dt;
        p.y += p.vy * dt;
        if (p.y <= 0) {
          p.y = 0;
          p.vy = 0;
        }
      }

      p.x = clamp(p.x, -PITCH.halfW + 0.55, PITCH.halfW - 0.55);
      p.z = clamp(p.z, -PITCH.halfD + 0.55, PITCH.halfD - 0.55);
      p.speed = Math.hypot(p.vx, p.vz);
      if (p.speed > 0.25 && p.y <= 0.05) {
        p.stridePhase += dt * (2.6 + p.speed * 1.38);
      }
    }

    const minSep = 0.88;
    for (let i = 0; i < players.length; i += 1) {
      for (let j = i + 1; j < players.length; j += 1) {
        const a = players[i];
        const b = players[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.0001 && d < minSep) {
          const push = (minSep - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;
        }
      }
    }
  }

  function handleGoalScored(scoringTeam) {
    if (celebrationTimer > 0 || finished) return;

    const scorer = getPlayerById(ball.lastTouchPlayerId);
    const validScorer =
      scorer && scorer.team === scoringTeam
        ? scorer
        : players.find((p) => p.team === scoringTeam && !p.isGk) || players[0];

    const isBicycle = ball.shotKind === 'bicycle';
    const isGold = ball.shotKind === 'gold';

    if (scoringTeam === 'home') {
      scoreHome += 1;
      homeGoalsMatch += 1;
      if (isBicycle) homeBicycleGoalsMatch += 1;
    } else {
      scoreAway += 1;
    }

    celebrationTimer = CELEBRATION_SEC;
    celebrationScorerId = validScorer ? validScorer.id : 0;
    celebrationTeam = scoringTeam;
    celebrationIsBicycle = isBicycle;
    celebrationIsGold = isGold;
    slowMoTimer = 0;
    shakeIntensity = Math.max(shakeIntensity, isBicycle ? 1.0 : 0.72);

    if (validScorer) {
      validScorer.celebrateTimer = CELEBRATION_SEC;
      validScorer.yaw = Math.PI * 0.48;
      validScorer.chargingShot = false;
      validScorer.shotCharge = 0;
    }

    emit('goal', {
      team: scoringTeam,
      scorerId: celebrationScorerId,
      scorerName: validScorer ? validScorer.name : 'Striker',
      scorerNumber: validScorer ? validScorer.number : '07',
      isBicycle,
      isGold,
      scoreHome,
      scoreAway,
      x: ball.x,
      y: ball.y,
      z: ball.z,
    });
  }

  function finalizeMatch(forcedWinner = null) {
    if (finished) return;
    finished = true;
    winner = forcedWinner || (scoreHome > scoreAway ? 'home' : scoreAway > scoreHome ? 'away' : 'draw');
    const cupWon = mode === 'cup' && winner === 'home' && cupRound >= CUP_ROUNDS.length;
    const hasNextCupRound = mode === 'cup' && winner === 'home' && cupRound < CUP_ROUNDS.length;
    const matchScore =
      homeGoalsMatch * 250 +
      homeBicycleGoalsMatch * 500 +
      homeGoldShotsMatch * 120 +
      homeStealsMatch * 40 +
      (winner === 'home' ? 400 : 0) +
      (cupWon ? 1000 : 0);

    emit('match-finish', {
      mode,
      format,
      tod,
      cupRound,
      opponent: getCupConfig().opponent,
      winner,
      scoreHome,
      scoreAway,
      goalsScored: homeGoalsMatch,
      bicycleGoals: homeBicycleGoalsMatch,
      goldShots: homeGoldShotsMatch,
      steals: homeStealsMatch,
      matchScore,
      cupWon,
      hasNextCupRound,
    });
  }

  function updateBallAndPossession(dt) {
    if (ball.shotGlowTimer > 0) {
      ball.shotGlowTimer = Math.max(0, ball.shotGlowTimer - dt);
    }

    const owner = getPlayerById(ball.ownerId);
    if (owner && owner.stunTimer <= 0 && owner.bicycleTimer <= 0) {
      owner.dribbleTap = (owner.dribbleTap + dt * (4.0 + owner.speed * 0.9)) % (Math.PI * 2);
      const tapOffset = 0.56 + Math.sin(owner.dribbleTap) * 0.08 * clamp(owner.speed / RUN_SPEED, 0, 1);
      const targetX = clamp(owner.x + Math.cos(owner.yaw) * tapOffset, -PITCH.halfW + 0.35, PITCH.halfW - 0.35);
      const targetZ = clamp(owner.z + Math.sin(owner.yaw) * tapOffset, -PITCH.halfD + 0.35, PITCH.halfD - 0.35);
      const follow = 1 - Math.exp(-26 * dt);
      ball.x = lerp(ball.x, targetX, follow);
      ball.z = lerp(ball.z, targetZ, follow);
      ball.y = lerp(ball.y, PITCH.ballRadius, 1 - Math.exp(-18 * dt));
      ball.vx = owner.vx;
      ball.vy = 0;
      ball.vz = owner.vz;

      for (let i = 0; i < players.length; i += 1) {
        const opp = players[i];
        if (opp.team === owner.team || opp.pickupBlock > 0 || opp.stunTimer > 0) continue;
        if (owner.dashTimer > 0.08 && opp.tackleTimer <= 0 && !opp.isGk) continue;
        const stealReach = opp.tackleTimer > 0 ? 1.48 : opp.isGk ? 1.25 : 0.84;
        const d = Math.hypot(opp.x - ball.x, opp.z - ball.z);
        if (d <= stealReach) {
          owner.pickupBlock = 0.58;
          owner.stunTimer = opp.tackleTimer > 0 ? 0.35 : 0.16;
          owner.chargingShot = false;
          owner.shotCharge = 0;
          ball.ownerId = opp.id;
          ball.lastTouchTeam = opp.team;
          ball.lastTouchPlayerId = opp.id;
          ball.shotKind = 'normal';
          if (opp.isGk) opp.aiDecisionTimer = 0.55;
          if (opp.team === 'home') {
            homeStealsMatch += 1;
            if (!showcase && !opp.isGk) activeHomeId = opp.id;
          } else if (mode === 'local2p' && !opp.isGk) {
            activeAwayId = opp.id;
          }
          emit('steal', { playerId: opp.id, team: opp.team, x: ball.x, y: ball.y, z: ball.z });
          break;
        }
      }
      return;
    }

    ball.ownerId = -1;
    const prevX = ball.x;

    if (Math.abs(ball.spinY) > 0.05) {
      const horizSpd = Math.hypot(ball.vx, ball.vz);
      if (horizSpd > 1.0) {
        const perpX = -ball.vz / horizSpd;
        const perpZ = ball.vx / horizSpd;
        const magnus = ball.spinY * 0.42;
        ball.vx += perpX * magnus * dt;
        ball.vz += perpZ * magnus * dt;
      }
      ball.spinY *= Math.exp(-1.1 * dt);
    }

    ball.vy += GRAVITY * dt;
    const airDrag = ball.y > PITCH.ballRadius + 0.04 ? 0.32 : 1.72;
    const dragFactor = Math.exp(-airDrag * dt);
    ball.vx *= dragFactor;
    ball.vz *= dragFactor;

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;

    if (ball.y < PITCH.ballRadius) {
      ball.y = PITCH.ballRadius;
      if (ball.vy < -1.5) {
        ball.vy = -ball.vy * 0.6;
        emit('bounce', { x: ball.x, z: ball.z, speed: Math.abs(ball.vy) });
      } else {
        ball.vy = 0;
      }
    }

    const goalMouthZ = Math.abs(ball.z) < PITCH.goalHalfW - PITCH.ballRadius * 0.6;
    const underCrossbar = ball.y < PITCH.goalHeight - PITCH.ballRadius * 0.5;

    for (const side of [-1, 1]) {
      const gx = side * PITCH.halfW;
      for (const pz of [-PITCH.goalHalfW, PITCH.goalHalfW]) {
        const dx = ball.x - gx;
        const dz = ball.z - pz;
        const d = Math.hypot(dx, dz);
        const minD = PITCH.ballRadius + PITCH.postRadius;
        if (d < minD && ball.y <= PITCH.goalHeight + PITCH.postRadius) {
          const nx = d > 1e-4 ? dx / d : -side;
          const nz = d > 1e-4 ? dz / d : Math.sign(pz);
          ball.x = gx + nx * minD;
          ball.z = pz + nz * minD;
          const vn = ball.vx * nx + ball.vz * nz;
          if (vn < 0) {
            ball.vx -= 1.76 * vn * nx;
            ball.vz -= 1.76 * vn * nz;
            emit('post-hit', { side, x: gx, y: ball.y, z: pz });
          }
        }
      }
      if (Math.abs(ball.x - gx) < PITCH.ballRadius + PITCH.postRadius && Math.abs(ball.z) <= PITCH.goalHalfW) {
        const dy = ball.y - PITCH.goalHeight;
        if (Math.abs(dy) < PITCH.ballRadius + PITCH.postRadius) {
          ball.y = PITCH.goalHeight + Math.sign(dy || 1) * (PITCH.ballRadius + PITCH.postRadius);
          ball.vy = -ball.vy * 0.74;
          ball.vx = -ball.vx * 0.55;
          emit('post-hit', { side, x: gx, y: PITCH.goalHeight, z: ball.z });
        }
      }
    }

    if (ball.inGoalNet) {
      const side = ball.netSide;
      const maxX = side * (PITCH.halfW + PITCH.goalDepth - PITCH.ballRadius);
      if ((side > 0 && ball.x > maxX) || (side < 0 && ball.x < maxX)) {
        ball.x = maxX;
        ball.vx *= -0.22;
        ball.vz *= 0.45;
      }
      if (Math.abs(ball.z) > PITCH.goalHalfW - PITCH.ballRadius) {
        ball.z = Math.sign(ball.z) * (PITCH.goalHalfW - PITCH.ballRadius);
        ball.vz *= -0.25;
      }
      if (ball.y > PITCH.goalHeight - PITCH.ballRadius) {
        ball.y = PITCH.goalHeight - PITCH.ballRadius;
        ball.vy *= -0.25;
      }
      return;
    }

    if (ball.x > PITCH.halfW + PITCH.ballRadius * 0.35) {
      if (goalMouthZ && underCrossbar && prevX <= PITCH.halfW + 0.5) {
        ball.inGoalNet = true;
        ball.netSide = 1;
        emit('net-hit', { side: 1, y: ball.y, z: ball.z, power: Math.hypot(ball.vx, ball.vz) });
        handleGoalScored('home');
        return;
      }
      ball.x = PITCH.halfW - PITCH.ballRadius;
      ball.vx = -Math.abs(ball.vx) * 0.68;
    } else if (ball.x < -PITCH.halfW - PITCH.ballRadius * 0.35) {
      if (goalMouthZ && underCrossbar && prevX >= -PITCH.halfW - 0.5) {
        ball.inGoalNet = true;
        ball.netSide = -1;
        emit('net-hit', { side: -1, y: ball.y, z: ball.z, power: Math.hypot(ball.vx, ball.vz) });
        handleGoalScored('away');
        return;
      }
      ball.x = -PITCH.halfW + PITCH.ballRadius;
      ball.vx = Math.abs(ball.vx) * 0.68;
    }

    if (Math.abs(ball.z) > PITCH.halfD - PITCH.ballRadius) {
      ball.z = Math.sign(ball.z) * (PITCH.halfD - PITCH.ballRadius);
      ball.vz = -ball.vz * 0.72;
    }

    if (celebrationTimer > 0) return;

    const ballSpd = Math.hypot(ball.vx, ball.vz);
    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      if (p.pickupBlock > 0 || p.stunTimer > 0 || p.bicycleTimer > 0) continue;
      const dist = Math.hypot(p.x - ball.x, p.z - ball.z);

      if (p.isGk) {
        const gkReach = p.diveTimer > 0 ? 1.55 : 1.08;
        const gkMaxY = p.diveTimer > 0 ? 2.25 : 1.85;
        if (dist <= gkReach && ball.y <= gkMaxY) {
          if (ballSpd > 14.5) {
            const deflectDir = p.team === 'home' ? 1 : -1;
            ball.vx = deflectDir * (5.5 + rand() * 3.5);
            ball.vz = (ball.z - p.z) * 4.5 + (rand() - 0.5) * 4.0;
            ball.vy = 3.2 + rand() * 2.2;
            ball.shotKind = 'normal';
            p.pickupBlock = 0.45;
            emit('gk-save', { playerId: p.id, team: p.team, x: ball.x, y: ball.y, z: ball.z });
          } else {
            ball.ownerId = p.id;
            ball.lastTouchTeam = p.team;
            ball.lastTouchPlayerId = p.id;
            ball.shotKind = 'normal';
            p.aiDecisionTimer = 0.55;
            emit('gk-save', { playerId: p.id, team: p.team, x: ball.x, y: ball.y, z: ball.z });
          }
          return;
        }
        continue;
      }

      if (dist <= 0.92 && ball.y <= 1.05) {
        if (ballSpd > 21.0 && ball.lastTouchTeam !== p.team) {
          ball.vx = -ball.vx * 0.42;
          ball.vz += (rand() - 0.5) * 5.0;
          ball.vy = 2.8;
          p.pickupBlock = 0.35;
          emit('kick', { playerId: p.id, team: p.team, power: 0.4, x: ball.x, y: ball.y, z: ball.z });
          return;
        }
        ball.ownerId = p.id;
        ball.lastTouchTeam = p.team;
        ball.lastTouchPlayerId = p.id;
        ball.shotKind = 'normal';
        if (p.team === 'home' && !showcase) activeHomeId = p.id;
        else if (p.team === 'away' && mode === 'local2p') activeAwayId = p.id;
        return;
      }
    }
  }

  function updatePassCallout() {
    passCallout = null;
    if (showcase || celebrationTimer > 0 || finished) return;
    const carrier = getPlayerById(ball.ownerId);
    if (!carrier || carrier.team !== 'home' || carrier.isGk) return;
    const best = findBestPassTarget(carrier, Math.cos(carrier.yaw), Math.sin(carrier.yaw), false);
    if (best && best.mate && best.dist >= 4.2 && best.openBonus >= 0.45) {
      passCallout = {
        playerId: best.mate.id,
        x: best.mate.x,
        y: best.mate.y + 2.05,
        z: best.mate.z,
      };
    }
  }

  function updatePhysicsTelemetry() {
    const hero = getPlayerById(activeHomeId) || players[0];
    if (!hero) return;
    const strideBob = hero.speed > 0.3 ? Math.abs(Math.sin(hero.stridePhase)) * 0.065 : 0.008;
    physicsTelemetry.suspHeave = hero.y + strideBob;
    physicsTelemetry.suspRoll = hero.leanRoll;
    physicsTelemetry.suspPitch = hero.leanPitch + (hero.bicycleTimer > 0 ? 0.65 : 0);
    const velYaw = hero.speed > 0.5 ? Math.atan2(hero.vz, hero.vx) : hero.yaw;
    physicsTelemetry.slipAngle = clamp(normAngle(velYaw - hero.yaw), -0.85, 0.85);
    physicsTelemetry.isDrifting = hero.dashTimer > 0 || Math.abs(physicsTelemetry.slipAngle) > 0.14;
    const loadL = clamp(0.02 + Math.max(0, Math.sin(hero.stridePhase)) * 0.05, 0, 0.12);
    const loadR = clamp(0.02 + Math.max(0, -Math.sin(hero.stridePhase)) * 0.05, 0, 0.12);
    const ballPress = ball.y <= PITCH.ballRadius + 0.04 ? 0.035 : 0.0;
    physicsTelemetry.wheelCompression = [loadL, loadR, ballPress, clamp(hero.dashTimer * 0.18, 0, 0.08)];
  }

  function stepSubstep(subDt, inputP1, inputP2) {
    const cupCfg = getCupConfig();
    shakeIntensity = Math.max(0, shakeIntensity - subDt * 2.2);

    if (celebrationTimer > 0) {
      celebrationTimer = Math.max(0, celebrationTimer - subDt);
      const scorer = getPlayerById(celebrationScorerId);
      if (scorer) {
        // Face joyfully toward the south celebration camera (+Z, slightly angled)
        const runYaw = Math.PI * 0.46;
        scorer.yaw = lerpAngle(scorer.yaw, runYaw, 1 - Math.exp(-12 * subDt));
        scorer.vx = Math.cos(scorer.yaw) * 1.9;
        scorer.vz = Math.sin(scorer.yaw) * 1.9;
      }
      for (let i = 0; i < players.length; i += 1) {
        if (players[i].id !== celebrationScorerId) {
          players[i].vx *= Math.exp(-8 * subDt);
          players[i].vz *= Math.exp(-8 * subDt);
        }
      }
      resolvePlayerCollisionsAndBounds(subDt);
      updateBallAndPossession(subDt);

      if (celebrationTimer <= 0) {
        const meta = MODE_META[mode] || MODE_META.quick;
        if (!showcase && (scoreHome >= meta.firstTo || scoreAway >= meta.firstTo || suddenDeath)) {
          finalizeMatch();
        } else {
          resetPositionsForKickoff(celebrationTeam === 'home' ? 'away' : 'home');
        }
      }
      updatePhysicsTelemetry();
      return;
    }

    if (kickoffFreezeTimer > 0) {
      kickoffFreezeTimer = Math.max(0, kickoffFreezeTimer - subDt);
      updatePhysicsTelemetry();
      return;
    }

    elapsedMatchSec += subDt;
    const meta = MODE_META[mode] || MODE_META.quick;
    if (!showcase && meta.timed && !finished) {
      clockSec = Math.max(0, clockSec - subDt);
      if (clockSec <= 0) {
        if (scoreHome !== scoreAway) {
          finalizeMatch();
          return;
        }
        if (!suddenDeath) {
          suddenDeath = true;
          emit('golden-goal', {});
        }
      }
    }

    if (mode === 'training' && !showcase) {
      trainingCrossTimer -= subDt;
      if (trainingCrossTimer <= 0) {
        if (ball.ownerId === -1 && ball.y < 0.7 && Math.hypot(ball.vx, ball.vz) < 10) {
          launchTrainingCross();
          trainingCrossTimer = TRAINING_CROSS_INTERVAL;
        } else {
          trainingCrossTimer = 0.65;
        }
      }
    }

    let homeChaserId = -1;
    let homeBestD = 999;
    let awayChaserId = -1;
    let awayBestD = 999;
    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      if (p.isGk) continue;
      const d = Math.hypot(p.x - ball.x, p.z - ball.z);
      if (p.team === 'home' && d < homeBestD) {
        homeBestD = d;
        homeChaserId = p.id;
      } else if (p.team === 'away' && d < awayBestD) {
        awayBestD = d;
        awayChaserId = p.id;
      }
    }

    if (!showcase && ball.ownerId === -1 && homeChaserId >= 0) {
      const curH = getPlayerById(activeHomeId);
      if (!curH || curH.isGk || Math.hypot(curH.x - ball.x, curH.z - ball.z) > homeBestD + 3.2) {
        activeHomeId = homeChaserId;
      }
    }
    if (mode === 'local2p' && !showcase && ball.ownerId === -1 && awayChaserId >= 0) {
      const curA = getPlayerById(activeAwayId);
      if (!curA || curA.isGk || Math.hypot(curA.x - ball.x, curA.z - ball.z) > awayBestD + 3.2) {
        activeAwayId = awayChaserId;
      }
    }

    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      if (p.isGk) {
        updateGoalkeeperAI(p, subDt, cupCfg);
      } else if (!showcase && p.id === activeHomeId && inputP1) {
        applyHumanInput(p, inputP1, subDt);
      } else if (!showcase && mode === 'local2p' && p.id === activeAwayId && inputP2) {
        applyHumanInput(p, inputP2, subDt);
      } else {
        const isChaser = p.team === 'home' ? p.id === homeChaserId : p.id === awayChaserId;
        updateOutfieldAI(p, subDt, cupCfg, isChaser);
      }
    }

    resolvePlayerCollisionsAndBounds(subDt);
    updateBallAndPossession(subDt);
    updatePassCallout();
    updatePhysicsTelemetry();
  }

  function step(dt, inputP1 = null, inputP2 = null) {
    if (finished) return getSnapshot();
    const clampedDt = clamp(Number(dt) || 0, 0, 0.05);
    if (clampedDt <= 0) return getSnapshot();

    let timeScale = 1.0;
    if (slowMoTimer > 0) {
      slowMoTimer = Math.max(0, slowMoTimer - clampedDt);
      timeScale = BICYCLE_SLOWMO_SCALE;
    }

    accumulator += clampedDt * timeScale;
    let firstSub = true;
    const p1OneShot = inputP1 ? { ...inputP1 } : null;
    const p2OneShot = inputP2 ? { ...inputP2 } : null;

    let subSteps = 0;
    while (accumulator >= FIXED_DT && subSteps < 10) {
      const subP1 = firstSub
        ? p1OneShot
        : p1OneShot
          ? {
              moveX: p1OneShot.moveX,
              moveZ: p1OneShot.moveZ,
              shootHold: p1OneShot.shootHold,
              shootPress: false,
              shootRelease: false,
              pass: false,
              through: false,
              dash: false,
              chip: false,
            }
          : null;
      const subP2 = firstSub
        ? p2OneShot
        : p2OneShot
          ? {
              moveX: p2OneShot.moveX,
              moveZ: p2OneShot.moveZ,
              shootHold: p2OneShot.shootHold,
              shootPress: false,
              shootRelease: false,
              pass: false,
              through: false,
              dash: false,
              chip: false,
            }
          : null;
      stepSubstep(FIXED_DT, subP1, subP2);
      accumulator -= FIXED_DT;
      firstSub = false;
      subSteps += 1;
    }

    return getSnapshot();
  }

  function stepShowcase(dt) {
    showcase = true;
    return step(dt, null, null);
  }

  function triggerDemoBicycleKick() {
    showcase = false;
    finished = false;
    celebrationTimer = 0;
    kickoffFreezeTimer = 0;
    const hero = getPlayerById(activeHomeId) || players[0];
    if (!hero) return false;
    hero.x = 13.8;
    hero.y = 0.0;
    hero.z = 0.35;
    hero.vx = 0;
    hero.vz = 0;
    hero.yaw = 0;
    hero.stunTimer = 0;
    hero.bicycleTimer = 0;
    hero.pickupBlock = 0;

    ball.ownerId = -1;
    ball.inGoalNet = false;
    ball.netSide = 0;
    ball.x = 14.55;
    ball.y = 1.65;
    ball.z = 0.25;
    ball.vx = 0.4;
    ball.vy = 0.6;
    ball.vz = -0.1;

    executeBicycleKick(hero);
    return true;
  }

  function triggerDemoGoal(isBicycle = false) {
    showcase = false;
    finished = false;
    celebrationTimer = 0;
    kickoffFreezeTimer = 0;
    const hero = getPlayerById(activeHomeId) || players[0];
    if (!hero) return false;
    hero.x = 18.2;
    hero.y = 0;
    hero.z = 0.4;
    hero.yaw = Math.PI * 0.48;
    ball.ownerId = -1;
    ball.inGoalNet = true;
    ball.netSide = 1;
    ball.x = PITCH.halfW + 1.2;
    ball.y = 1.15;
    ball.z = -1.1;
    ball.vx = 8.0;
    ball.vy = 0;
    ball.vz = 0;
    ball.lastTouchTeam = 'home';
    ball.lastTouchPlayerId = hero.id;
    ball.shotKind = isBicycle ? 'bicycle' : 'gold';
    if (isBicycle) {
      hero.bicycleTimer = 0;
      emit('bicycle-kick', { playerId: hero.id, team: 'home', x: 18.8, y: 1.5, z: 0.2, vx: 22, vz: -1 });
    }
    emit('net-hit', { side: 1, y: ball.y, z: ball.z, power: 22 });
    handleGoalScored('home');
    return true;
  }

  function getSnapshot() {
    const activeHome = getPlayerById(activeHomeId) || players[0] || null;
    const activeAway = mode === 'local2p' ? getPlayerById(activeAwayId) : null;
    const bicycleReady = Boolean(activeHome && canPlayerBicycleKick(activeHome));
    return {
      mode,
      format,
      tod,
      cupRound,
      opponent: getCupConfig().opponent,
      showcase,
      clockSec,
      elapsedMatchSec,
      suddenDeath,
      finished,
      winner,
      scoreHome,
      scoreAway,
      goalsScored: homeGoalsMatch,
      bicycleGoals: homeBicycleGoalsMatch,
      goldShots: homeGoldShotsMatch,
      steals: homeStealsMatch,
      activeHomeId,
      activeAwayId,
      slowMoActive: slowMoTimer > 0,
      celebrationTimer,
      celebrationScorerId,
      celebrationTeam,
      celebrationIsBicycle,
      celebrationIsGold,
      shakeIntensity,
      bicycleReady,
      shotCharging: Boolean(activeHome && activeHome.chargingShot),
      shotCharge: activeHome ? activeHome.shotCharge : 0,
      goldWindow: [GOLD_MIN, GOLD_MAX],
      passCallout,
      players,
      ball,
      ...physicsTelemetry,
    };
  }

  startMatch({ mode: 'quick', format: '3v3', tod: 'afternoon', showcase: true });

  return {
    startMatch,
    step,
    stepShowcase,
    setFormat(nextFormat) {
      if (VALID_FORMATS.includes(nextFormat)) {
        format = nextFormat;
        buildSquads();
        resetPositionsForKickoff('home');
      }
      return format;
    },
    setTimeOfDay(nextTod) {
      if (VALID_TODS.includes(nextTod)) tod = nextTod;
      return tod;
    },
    advanceCupRound() {
      if (cupRound < CUP_ROUNDS.length) {
        cupRound += 1;
        return startMatch({ mode: 'cup', format, cupRound, showcase: false });
      }
      return getSnapshot();
    },
    triggerDemoBicycleKick,
    triggerDemoGoal,
    canPlayerBicycleKick,
    getSnapshot,
  };
}
