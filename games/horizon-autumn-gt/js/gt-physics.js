import { RallySuspension4W } from '../../../js/three-realism-suite.js';
import { getCarSpec, GT_CAR_LIST } from './gt-cars.js';

const TAU = Math.PI * 2;
const MPS_TO_KMH = 3.6;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrapAngle(a) {
  let x = a;
  while (x > Math.PI) x -= TAU;
  while (x < -Math.PI) x += TAU;
  return x;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

const GEAR_RATIOS = Object.freeze([0, 74, 122, 174, 226, 280, 344]);

export function createGtPhysics(world, opts = {}) {
  let carSpec = getCarSpec(opts.carId || 'rs6-avant');
  let mode = opts.mode || 'free-roam';

  const trackLength = world.trackLength;
  const raceLaps = 2;
  const driftDurationSec = 120;

  let suspension = null;

  function buildSuspension(spec) {
    const hw = spec.trackWidth * 0.5;
    const hwb = spec.wheelBase * 0.5;
    const isOffroad = spec.bodyStyle === 'offroad';
    return new RallySuspension4W({
      wheelOffsets: [
        [-hw, -hwb],
        [hw, -hwb],
        [-hw, hwb],
        [hw, hwb],
      ],
      mass: spec.mass,
      wheelRadius: spec.wheelRadius,
      restLength: isOffroad ? 0.54 : 0.44,
      springStiffness: isOffroad ? 27500 : 35500,
      damping: isOffroad ? 3900 : 4800,
      maxTravel: isOffroad ? 0.28 : 0.20,
      maxPitch: 0.14,
      maxRoll: 0.17,
      brakeDiveGain: 0.088,
      accelSquatGain: 0.062,
      cornerRollGain: isOffroad ? 0.145 : 0.118,
    });
  }

  const player = {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
    yawRate: 0,
    steerAngle: 0,
    speed: 0,
    speedKmh: 0,
    vForward: 0,
    vLateral: 0,
    slipAngle: 0,
    isDrifting: false,
    handbrake: false,
    throttle: 0,
    brake: 0,
    boostCharge: 100,
    boosting: false,
    boostIntensity: 0,
    gear: 0,
    rpm: 950,
    trackS: 12,
    lateral: 0,
    zone: 'AUTUMN WOODS',
    surfaceType: 'asphalt',
    waterDepth: 0,
    groundY: 0,
    heave: 0,
    pitch: 0,
    roll: 0,
    wheelCompressions: [0.5, 0.5, 0.5, 0.5],
    totalDistanceM: 0,
    raceProgressM: 0,
    lap: 1,
    maxSpeedKmh: 0,
    waterSplashes: 0,
    fordSplashAlpha: 0,
    inFordPrev: false,
    fordCooldown: 0,
    donutAccumRad: 0,
    driftHoldSec: 0,
    forcedDriftTimer: 0,
    forcedDriftDir: 1,
  };

  const skill = {
    activePoints: 0,
    driftPending: 0,
    multiplier: 1.0,
    timer: 0,
    maxTimer: 3.5,
    label: 'DRIFT',
    state: 'idle',
    flashTimer: 0,
    totalScore: 0,
    driftScore: 0,
    bestChain: 0,
    tickAccum: 0,
    nearMissCooldown: 0,
    cleanSpeedAccum: 0,
  };

  const session = {
    elapsedSec: 0,
    remainingSec: driftDurationSec,
    finished: false,
    finishReason: '',
    position: 1,
    totalRacers: 6,
    lap: 1,
    totalLaps: raceLaps,
  };

  const aiCars = [];
  const trapCooldowns = new Map();
  const eventsQueue = [];
  const _projTmp = {
    dist: 0, lateral: 0, x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: -1, rx: 1, rz: 0, yaw: 0, slope: 0, curvature: 0,
  };
  const _sampleTmp = {
    x: 0, y: 0, z: 0, tx: 0, ty: 0, tz: -1, rx: 1, rz: 0, yaw: 0, slope: 0, curvature: 0,
  };

  function pushEvent(type, payload = {}) {
    eventsQueue.push({ type, ...payload });
  }

  function addSkillPoints(pts, label, { isDrift = false, isWater = false, bumpMult = false } = {}) {
    const cleanPts = Math.max(0, Number(pts) || 0);
    if (cleanPts <= 0) return;

    if (skill.state === 'idle' || skill.state === 'broken' || skill.state === 'banking') {
      skill.activePoints = 0;
      skill.driftPending = 0;
      skill.multiplier = 1.0;
    }

    skill.activePoints += cleanPts;
    if (isDrift) skill.driftPending += cleanPts;
    skill.timer = skill.maxTimer;
    skill.label = label;
    skill.state = 'active';
    skill.flashTimer = isWater ? 0.8 : 0.35;

    const targetMult = Math.min(5.0, 1.0 + Math.floor(skill.activePoints / 900) * 0.5);
    if (targetMult > skill.multiplier || bumpMult) {
      const nextM = Math.min(5.0, Math.max(targetMult, bumpMult ? skill.multiplier + 0.5 : skill.multiplier));
      if (nextM > skill.multiplier) {
        skill.multiplier = Math.round(nextM * 2) / 2;
        pushEvent('skill-tick', { multiplier: skill.multiplier, label });
      }
    }
  }

  function bankSkillChain() {
    if (skill.activePoints <= 0) return 0;
    const banked = Math.round(skill.activePoints * skill.multiplier);
    const bankedDrift = Math.round(skill.driftPending * skill.multiplier);
    skill.totalScore += banked;
    skill.driftScore += bankedDrift;
    if (banked > skill.bestChain) skill.bestChain = banked;
    const prevMult = skill.multiplier;
    skill.activePoints = 0;
    skill.driftPending = 0;
    skill.multiplier = 1.0;
    skill.timer = 0;
    skill.state = 'banking';
    skill.flashTimer = 1.25;
    skill.label = `BANKED +${banked.toLocaleString()}`;
    pushEvent('skill-bank', { banked, multiplier: prevMult });
    return banked;
  }

  function breakSkillChain() {
    if (skill.activePoints <= 0) return;
    skill.activePoints = 0;
    skill.driftPending = 0;
    skill.multiplier = 1.0;
    skill.timer = 0;
    skill.state = 'broken';
    skill.flashTimer = 1.15;
    skill.label = 'CHAIN BROKEN';
    pushEvent('skill-break');
  }

  function buildAiField(nextMode) {
    aiCars.length = 0;
    const otherSpecs = GT_CAR_LIST.filter((c) => c.id !== carSpec.id);
    const count = nextMode === 'street-race' ? 5 : 4;

    for (let i = 0; i < count; i += 1) {
      const spec = otherSpecs[i % otherSpecs.length] || GT_CAR_LIST[0];
      let startS;
      let laneLat;
      let baseKmh;
      if (nextMode === 'street-race') {
        startS = world.wrapS(12 + (i + 1) * 9.5);
        laneLat = (i & 1) === 0 ? -2.4 : 2.4;
        baseKmh = 148 + i * 11;
      } else {
        startS = world.wrapS(140 + i * (trackLength / count));
        laneLat = (i & 1) === 0 ? -2.6 : 2.6;
        baseKmh = 82 + (i % 3) * 14;
      }
      const sp = world.sampleTrack(startS);
      const wx = sp.x + sp.rx * laneLat;
      const wz = sp.z + sp.rz * laneLat;
      const wy = world.getRoadHeightAt(startS, laneLat);
      aiCars.push({
        index: i,
        carId: spec.id,
        spec,
        s: startS,
        progressM: nextMode === 'street-race' ? (i + 1) * 9.5 : 0,
        lat: laneLat,
        targetLat: laneLat,
        speed: baseKmh / MPS_TO_KMH,
        baseSpeed: baseKmh / MPS_TO_KMH,
        x: wx,
        y: wy,
        z: wz,
        yaw: sp.yaw,
        nearMissCooldown: 0,
        laneTimer: 3 + i * 1.4,
      });
    }
  }

  function placePlayerAt(s, lat = 0, initSpeedKmh = 0) {
    const ws = world.wrapS(s);
    const sp = world.sampleTrack(ws);
    const wx = sp.x + sp.rx * lat;
    const wz = sp.z + sp.rz * lat;
    const wy = world.getRoadHeightAt(ws, lat);

    player.x = wx;
    player.y = wy;
    player.z = wz;
    player.yaw = sp.yaw;
    player.yawRate = 0;
    player.steerAngle = 0;
    player.trackS = ws;
    player.lateral = lat;
    player.groundY = wy;
    player.zone = world.getZoneAtS(ws);
    player.surfaceType = world.getSurfaceType(ws, lat);
    player.waterDepth = world.getWaterDepth(ws, lat);
    player.inFordPrev = player.waterDepth > 0.05;

    const v0 = Math.max(0, initSpeedKmh) / MPS_TO_KMH;
    const fwdX = -Math.sin(sp.yaw);
    const fwdZ = -Math.cos(sp.yaw);
    player.vx = fwdX * v0;
    player.vz = fwdZ * v0;
    player.speed = v0;
    player.speedKmh = initSpeedKmh;
    player.vForward = v0;
    player.vLateral = 0;
    player.slipAngle = 0;
    player.isDrifting = false;
    player.donutAccumRad = 0;
    player.driftHoldSec = 0;

    if (!suspension) {
      suspension = buildSuspension(carSpec);
    }
    suspension.reset(wx, wz, sp.yaw, (gx, gz) => {
      const pr = world.projectWorld(gx, gz, ws, _projTmp);
      return world.getRoadHeightAt(pr.dist, pr.lateral) + world.getSurfaceBump(pr.dist, pr.lateral);
    });
    player.heave = 0;
    player.pitch = suspension.pitch;
    player.roll = suspension.roll;
  }

  function reset({ mode: nextMode = mode, carId = carSpec.id, startS = 12 } = {}) {
    mode = nextMode || 'free-roam';
    carSpec = getCarSpec(carId);
    suspension = buildSuspension(carSpec);

    player.boostCharge = 100;
    player.boosting = false;
    player.boostIntensity = 0;
    player.totalDistanceM = 0;
    player.raceProgressM = 0;
    player.lap = 1;
    player.maxSpeedKmh = 0;
    player.waterSplashes = 0;
    player.fordSplashAlpha = 0;
    player.fordCooldown = 0;
    player.forcedDriftTimer = 0;

    skill.activePoints = 0;
    skill.driftPending = 0;
    skill.multiplier = 1.0;
    skill.timer = 0;
    skill.label = 'DRIFT';
    skill.state = 'idle';
    skill.flashTimer = 0;
    skill.totalScore = 0;
    skill.driftScore = 0;
    skill.bestChain = 0;
    skill.tickAccum = 0;
    skill.nearMissCooldown = 0;
    skill.cleanSpeedAccum = 0;

    session.elapsedSec = 0;
    session.remainingSec = driftDurationSec;
    session.finished = false;
    session.finishReason = '';
    session.position = mode === 'street-race' ? 6 : 1;
    session.lap = 1;
    trapCooldowns.clear();
    eventsQueue.length = 0;

    placePlayerAt(startS, 0, 0);
    buildAiField(mode);
  }

  function setCar(carId) {
    carSpec = getCarSpec(carId);
    suspension = buildSuspension(carSpec);
    placePlayerAt(player.trackS, player.lateral, player.speedKmh);
  }

  function teleportToZone(zoneKey, cruiseKmh = null) {
    const spawn = world.getZoneSpawn(zoneKey);
    const defaultKmh = spawn.key === 'ford' ? 76 : 48;
    const targetKmh = cruiseKmh !== null && Number.isFinite(cruiseKmh) ? cruiseKmh : defaultKmh;
    placePlayerAt(spawn.s, spawn.lat, targetKmh);
    player.fordCooldown = 0;
    if (player.waterDepth > 0.05) {
      player.fordSplashAlpha = 1.0;
      player.waterSplashes += 1;
      addSkillPoints(500, 'WATER SPLASH +500', { isWater: true, bumpMult: true });
      pushEvent('water-splash', { depth: player.waterDepth, speedKmh: player.speedKmh });
    }
    return {
      zone: player.zone,
      s: player.trackS,
      waterDepth: player.waterDepth,
      surfaceType: player.surfaceType,
      pos: { x: player.x, y: player.y, z: player.z },
    };
  }

  function triggerDrift(dur = 1.3) {
    const duration = clamp(Number(dur) || 1.3, 0.2, 6.0);
    player.forcedDriftTimer = duration;
    player.forcedDriftDir = player.lateral > 1.5 ? -1 : 1;
    if (player.speedKmh < 108) {
      const targetV = 118 / MPS_TO_KMH;
      const fwdX = -Math.sin(player.yaw);
      const fwdZ = -Math.cos(player.yaw);
      const rightX = Math.cos(player.yaw);
      const rightZ = -Math.sin(player.yaw);
      player.vx = fwdX * targetV - rightX * (player.forcedDriftDir * 11.5);
      player.vz = fwdZ * targetV - rightZ * (player.forcedDriftDir * 11.5);
      player.yawRate = -player.forcedDriftDir * 1.45;
    }
    return { active: true, duration };
  }

  function computeGearAndRpm(speedKmh, throttle, boosting, handbrake, isReverse) {
    if (isReverse) {
      const revRpm = 1400 + Math.min(1, speedKmh / 48) * 3800;
      return { gear: -1, rpm: revRpm };
    }
    if (speedKmh < 2.2 && throttle < 0.08) {
      return { gear: 0, rpm: 920 + Math.sin(session.elapsedSec * 7.5) * 35 };
    }
    let g = 1;
    for (let i = 1; i <= 6; i += 1) {
      if (speedKmh <= GEAR_RATIOS[i] || i === 6) {
        g = i;
        break;
      }
    }
    const lo = g === 1 ? 0 : GEAR_RATIOS[g - 1] * 0.62;
    const hi = GEAR_RATIOS[g];
    const frac = clamp((speedKmh - lo) / Math.max(28, hi - lo), 0, 1.04);
    const maxR = carSpec.maxRpm;
    const slipBoost = handbrake ? 900 : 0;
    const rpm = clamp(1250 + frac * (maxR - 1450) + throttle * 460 + (boosting ? 620 : 0) + slipBoost, 900, maxR * 1.03);
    return { gear: g, rpm };
  }

  function stepAi(dt) {
    const isRace = mode === 'street-race';
    for (let i = 0; i < aiCars.length; i += 1) {
      const ai = aiCars[i];
      if (ai.nearMissCooldown > 0) ai.nearMissCooldown -= dt;
      ai.laneTimer -= dt;
      if (ai.laneTimer <= 0) {
        ai.laneTimer = 3.2 + (i * 0.9) % 3.4;
        ai.targetLat = ai.targetLat > 0 ? -2.7 : 2.7;
      }
      ai.lat += (ai.targetLat - ai.lat) * Math.min(1, dt * 1.4);

      const sp = world.sampleTrack(ai.s, _sampleTmp);
      const curveSlow = clamp(1 - Math.abs(sp.curvature) * 18, 0.56, 1.0);
      let desired = ai.baseSpeed * curveSlow;
      if (isRace) {
        const gap = player.raceProgressM - ai.progressM;
        const rubber = clamp(gap * 0.045, -5.5, 8.5);
        desired = clamp(desired + rubber, 28, (ai.spec.topSpeedKmh * 0.88) / MPS_TO_KMH);
      }

      ai.speed += (desired - ai.speed) * Math.min(1, dt * 2.2);
      const ds = ai.speed * dt;
      ai.s = world.wrapS(ai.s + ds);
      ai.progressM += ds;

      const spNext = world.sampleTrack(ai.s, _sampleTmp);
      ai.x = spNext.x + spNext.rx * ai.lat;
      ai.z = spNext.z + spNext.rz * ai.lat;
      ai.y = world.getRoadHeightAt(ai.s, ai.lat);
      ai.yaw = spNext.yaw;

      const dx = player.x - ai.x;
      const dz = player.z - ai.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.65 && dist > 1e-4) {
        const push = (2.65 - dist) * 0.65;
        const nx = dx / dist;
        const nz = dz / dist;
        player.x += nx * push;
        player.z += nz * push;
        const relV = (player.vx - (-Math.sin(ai.yaw) * ai.speed)) * nx + (player.vz - (-Math.cos(ai.yaw) * ai.speed)) * nz;
        if (relV < -2) {
          player.vx -= nx * relV * 0.55;
          player.vz -= nz * relV * 0.55;
          pushEvent('impact', { intensity: clamp(Math.abs(relV) / 22, 0.35, 1.2) });
          if (Math.abs(relV) > 16) breakSkillChain();
        }
      } else if (dist < 5.4 && player.speedKmh > 68 && ai.nearMissCooldown <= 0 && skill.nearMissCooldown <= 0) {
        ai.nearMissCooldown = 4.0;
        skill.nearMissCooldown = 1.6;
        player.boostCharge = Math.min(100, player.boostCharge + 14);
        addSkillPoints(300, 'NEAR MISS +300', { bumpMult: false });
        pushEvent('near-miss', { speedKmh: Math.round(player.speedKmh) });
      }
    }
  }

  function step(dt, rawInput = {}) {
    eventsQueue.length = 0;
    const cdt = clamp(Number(dt) || 0.016, 0.001, 0.05);
    if (session.finished) {
      return getSnapshot();
    }

    session.elapsedSec += cdt;

    let steerIn = clamp(Number(rawInput.steer) || 0, -1, 1);
    let throttleIn = clamp(Number(rawInput.throttle) || 0, 0, 1);
    let brakeIn = clamp(Number(rawInput.brake) || 0, 0, 1);
    let handbrakeIn = Boolean(rawInput.handbrake);
    let boostIn = Boolean(rawInput.boost);

    if (player.forcedDriftTimer > 0) {
      player.forcedDriftTimer = Math.max(0, player.forcedDriftTimer - cdt);
      const curRoad = world.sampleTrack(player.trackS, _sampleTmp);
      const headingErr = wrapAngle(player.yaw - curRoad.yaw);
      const desiredHeadingOffset = -player.forcedDriftDir * 0.44;
      const latCorrection = clamp(player.lateral * 0.16, -0.58, 0.58);
      const targetHeadingErr = desiredHeadingOffset + latCorrection;
      const err = wrapAngle(headingErr - targetHeadingErr);
      steerIn = clamp(err * 2.4, -1, 1);
      throttleIn = 0.96;
      brakeIn = 0;
      handbrakeIn = true;
    }

    const canBoost = boostIn && player.boostCharge > 2 && throttleIn > 0.05;
    if (canBoost) {
      if (!player.boosting) pushEvent('boost-start');
      player.boosting = true;
      player.boostCharge = Math.max(0, player.boostCharge - cdt * 26);
      player.boostIntensity = lerp(player.boostIntensity, 1.0, Math.min(1, cdt * 10));
    } else {
      player.boosting = false;
      player.boostIntensity = lerp(player.boostIntensity, 0.0, Math.min(1, cdt * 7));
      const rechargeRate = player.isDrifting ? 15.0 : 5.5;
      player.boostCharge = Math.min(100, player.boostCharge + cdt * rechargeRate);
    }

    const surface = player.surfaceType;
    const isGravel = surface === 'gravel';
    const isFord = surface === 'ford';
    const isWet = surface === 'wet';

    const surfaceGrip = isFord ? 0.72 : isGravel ? 0.78 : isWet ? 0.86 : 1.0;
    const maxSpeedMps = (carSpec.topSpeedKmh / MPS_TO_KMH) * (player.boosting ? 1.18 : 1.0) * (isGravel ? 0.86 : 1.0);

    const prevFwdX = -Math.sin(player.yaw);
    const prevFwdZ = -Math.cos(player.yaw);
    const prevFwdSpd = player.vx * prevFwdX + player.vz * prevFwdZ;
    const prevTotalSpd = Math.hypot(player.vx, player.vz);
    const speedRatio = clamp(Math.abs(prevFwdSpd) / Math.max(10, maxSpeedMps), 0, 1.2);

    const targetSteerAngle = steerIn * lerp(0.56, 0.26, clamp(speedRatio * 0.85, 0, 1));
    player.steerAngle = lerp(player.steerAngle, targetSteerAngle, Math.min(1, cdt * (handbrakeIn ? 14 : 11)));

    const turnDir = prevFwdSpd >= -0.4 ? 1 : -1;
    const lowSpeedAuthority = clamp(prevTotalSpd / 4.2, 0, 1);
    const driftYawBoost = handbrakeIn ? 1.95 * carSpec.driftGain : 1.0;
    const desiredYawRate =
      -steerIn *
      turnDir *
      lowSpeedAuthority *
      lerp(2.95, 1.48, clamp(speedRatio * 0.88, 0, 1)) *
      driftYawBoost;

    const yawResponsiveness = handbrakeIn ? 9.2 : 10.5;
    player.yawRate = lerp(player.yawRate, desiredYawRate, Math.min(1, cdt * yawResponsiveness));
    player.yaw = wrapAngle(player.yaw + player.yawRate * cdt);

    const newFwdX = -Math.sin(player.yaw);
    const newFwdZ = -Math.cos(player.yaw);
    const newRightX = Math.cos(player.yaw);
    const newRightZ = -Math.sin(player.yaw);

    let vFwd = player.vx * newFwdX + player.vz * newFwdZ;
    let vLat = player.vx * newRightX + player.vz * newRightZ;

    const engineForce = carSpec.accel * (player.boosting ? 1.52 : 1.0) * (1.0 - speedRatio * 0.38);
    if (throttleIn > 0.02) {
      vFwd += throttleIn * engineForce * cdt;
    }

    let isReversing = false;
    if (brakeIn > 0.02) {
      if (vFwd > 1.8) {
        vFwd = Math.max(0, vFwd - brakeIn * carSpec.brakeForce * cdt);
      } else {
        isReversing = true;
        vFwd = Math.max(-17.0, vFwd - brakeIn * 18.0 * cdt);
      }
    } else if (vFwd < -0.5) {
      isReversing = true;
    }

    const aeroDrag = (0.0040 * vFwd * Math.abs(vFwd) + 0.42 * Math.sign(vFwd)) * (throttleIn < 0.05 ? 1.55 : 0.78);
    vFwd -= aeroDrag * cdt;
    if (handbrakeIn && Math.abs(vFwd) > 4.0) {
      vFwd -= Math.sign(vFwd) * (throttleIn > 0.35 ? 1.8 : 14.5) * cdt;
    }

    if (player.waterDepth > 0.05 && Math.abs(vFwd) > 2.0) {
      const hydroDrag = player.waterDepth * carSpec.waterDragScale * (0.032 * vFwd * vFwd + 3.2);
      vFwd -= Math.sign(vFwd) * hydroDrag * cdt;
    }

    vFwd = clamp(vFwd, -17.0, maxSpeedMps * 1.05);

    if (handbrakeIn && Math.abs(vFwd) > 5.0) {
      if (player.forcedDriftTimer > 0) {
        const kick = -player.forcedDriftDir * (8.8 + throttleIn * 5.2) * carSpec.driftGain;
        vLat += kick * cdt;
      } else if (Math.abs(steerIn) > 0.12) {
        const kick = -steerIn * (5.8 + throttleIn * 4.8) * carSpec.driftGain;
        vLat += kick * cdt;
      }
    } else if (Math.abs(steerIn) > 0.65 && throttleIn > 0.72 && Math.abs(vFwd) > 24.0) {
      vLat -= steerIn * 3.2 * carSpec.driftGain * cdt;
    }

    const latGrip = (handbrakeIn ? 1.28 : 6.4 * carSpec.gripFactor) * surfaceGrip;
    vLat *= Math.exp(-latGrip * cdt);

    const maxLat = Math.max(4.0, Math.abs(vFwd) * Math.tan(0.62));
    vLat = clamp(vLat, -maxLat, maxLat);

    player.vx = newFwdX * vFwd + newRightX * vLat;
    player.vz = newFwdZ * vFwd + newRightZ * vLat;

    const prevX = player.x;
    const prevZ = player.z;
    player.x += player.vx * cdt;
    player.z += player.vz * cdt;

    const prevS = player.trackS;
    const proj = world.projectWorld(player.x, player.z, prevS, _projTmp);
    const bounds = world.getNavigableBounds(proj.dist);

    if (proj.lateral < bounds.minLat || proj.lateral > bounds.maxLat) {
      const clampedLat = clamp(proj.lateral, bounds.minLat, bounds.maxLat);
      const wallNormalSign = proj.lateral < bounds.minLat ? 1 : -1;
      const nx = proj.rx * wallNormalSign;
      const nz = proj.rz * wallNormalSign;
      player.x = proj.x + proj.rx * clampedLat;
      player.z = proj.z + proj.rz * clampedLat;

      const vn = player.vx * nx + player.vz * nz;
      if (vn < 0) {
        const impactSpd = Math.abs(vn);
        player.vx -= nx * vn * 1.25;
        player.vz -= nz * vn * 1.25;
        player.vx *= 0.86;
        player.vz *= 0.86;
        if (impactSpd > 4.5) {
          pushEvent('impact', { intensity: clamp(impactSpd / 20, 0.25, 1.3) });
        }
        if (impactSpd > 22.0) {
          breakSkillChain();
        }
      }
      proj.lateral = clampedLat;
    }

    const deltaS = world.signedDeltaS(proj.dist, prevS);
    player.trackS = proj.dist;
    player.lateral = proj.lateral;
    player.zone = world.getZoneAtS(proj.dist);
    player.surfaceType = world.getSurfaceType(proj.dist, proj.lateral);
    player.waterDepth = world.getWaterDepth(proj.dist, proj.lateral);

    const movedM = Math.hypot(player.x - prevX, player.z - prevZ);
    player.totalDistanceM += movedM;
    player.raceProgressM += deltaS;

    player.vForward = player.vx * newFwdX + player.vz * newFwdZ;
    player.vLateral = player.vx * newRightX + player.vz * newRightZ;
    player.speed = Math.hypot(player.vx, player.vz);
    player.speedKmh = player.speed * MPS_TO_KMH;
    if (player.speedKmh > player.maxSpeedKmh) player.maxSpeedKmh = player.speedKmh;

    player.slipAngle =
      player.speed > 3.5
        ? clamp(Math.atan2(player.vLateral, Math.max(4.0, Math.abs(player.vForward))), -0.62, 0.62)
        : 0;
    const absSlip = Math.abs(player.slipAngle);
    player.isDrifting = player.speedKmh > 26 && (absSlip > 0.14 || (handbrakeIn && absSlip > 0.09));
    player.handbrake = handbrakeIn;
    player.throttle = throttleIn;
    player.brake = brakeIn;

    const { gear, rpm } = computeGearAndRpm(
      player.speedKmh,
      throttleIn,
      player.boosting,
      handbrakeIn,
      isReversing
    );
    player.gear = gear;
    player.rpm = rpm;

    const sampleRoadAndBump = (gx, gz) => {
      const p = world.projectWorld(gx, gz, player.trackS, _projTmp);
      return world.getRoadHeightAt(p.dist, p.lateral) + world.getSurfaceBump(p.dist, p.lateral);
    };
    const roadBaseY = world.getRoadHeightAt(player.trackS, player.lateral);
    const centerBump = world.getSurfaceBump(player.trackS, player.lateral);
    player.groundY = roadBaseY + centerBump;

    suspension.update(cdt, {
      wx: player.x,
      wz: player.z,
      yaw: player.yaw,
      steer: steerIn + player.slipAngle * 0.65,
      accel: throttleIn + player.boostIntensity * 0.75,
      brake: brakeIn + (handbrakeIn ? 0.35 : 0),
      speed: player.speed,
      sampleGroundY: sampleRoadAndBump,
      enabled: true,
    });

    const refChassisY = player.groundY + suspension.wheelRadius - suspension._staticTireSag + suspension.restLength;
    player.heave = clamp(suspension.chassisY - refChassisY, -0.18, 0.22);
    player.pitch = suspension.pitch;
    player.roll = suspension.roll;
    for (let i = 0; i < 4; i += 1) {
      player.wheelCompressions[i] = suspension.compression[i];
    }
    player.y = player.groundY;

    if (player.fordCooldown > 0) player.fordCooldown = Math.max(0, player.fordCooldown - cdt);
    const inFordNow = player.waterDepth > 0.05;
    if (inFordNow && player.speedKmh > 18) {
      player.fordSplashAlpha = Math.min(1, player.fordSplashAlpha + cdt * 4.5);
      if ((!player.inFordPrev || player.fordCooldown <= 0)) {
        player.fordCooldown = 3.2;
        player.waterSplashes += 1;
        addSkillPoints(500, 'WATER SPLASH +500', { isWater: true, bumpMult: true });
        pushEvent('water-splash', { depth: player.waterDepth, speedKmh: Math.round(player.speedKmh) });
      }
    } else {
      player.fordSplashAlpha = Math.max(0, player.fordSplashAlpha - cdt * 0.65);
    }
    player.inFordPrev = inFordNow;

    if (player.isDrifting) {
      player.driftHoldSec += cdt;
      if (handbrakeIn && Math.abs(player.yawRate) > 1.2) {
        player.donutAccumRad += Math.abs(player.yawRate) * cdt;
      } else {
        player.donutAccumRad = Math.max(0, player.donutAccumRad - cdt * 1.5);
      }
      const driftRate = (120 + absSlip * 620 + player.speedKmh * 1.65) * (handbrakeIn ? 1.2 : 1.0);
      let label = 'DRIFT';
      if (player.donutAccumRad > 3.6) label = 'HANDBRAKE DONUT';
      else if (player.driftHoldSec > 2.2 || absSlip > 0.36) label = 'ULTIMATE DRIFT';
      else if (player.driftHoldSec > 0.9 || absSlip > 0.24) label = 'GREAT DRIFT';
      addSkillPoints(driftRate * cdt, label, { isDrift: true });
    } else {
      player.driftHoldSec = Math.max(0, player.driftHoldSec - cdt * 2.4);
      player.donutAccumRad = Math.max(0, player.donutAccumRad - cdt * 2.0);
      if (player.speedKmh > 175 && Math.abs(player.lateral) < world.halfWidth + 0.4) {
        skill.cleanSpeedAccum += cdt;
        if (skill.cleanSpeedAccum >= 1.1) {
          skill.cleanSpeedAccum = 0;
          addSkillPoints(220, 'HIGH SPEED +220');
        }
      } else {
        skill.cleanSpeedAccum = 0;
      }
    }

    const traps = world.getSpeedTraps();
    for (let i = 0; i < traps.length; i += 1) {
      const tr = traps[i];
      const cd = trapCooldowns.get(tr.id) || 0;
      if (cd > 0) {
        trapCooldowns.set(tr.id, Math.max(0, cd - cdt));
        continue;
      }
      const dPrev = world.signedDeltaS(prevS, tr.s);
      const dNow = world.signedDeltaS(player.trackS, tr.s);
      if (dPrev <= 0 && dNow > 0 && Math.abs(dNow - dPrev) < 60 && player.speedKmh >= 85) {
        trapCooldowns.set(tr.id, 8.0);
        const kmh = Math.round(player.speedKmh);
        const bonus = Math.round(350 + kmh * 2.5);
        addSkillPoints(bonus, `SPEED TRAP ${kmh} KM/H`, { bumpMult: kmh >= tr.targetKmh });
        pushEvent('speed-trap', {
          id: tr.id,
          name: tr.name,
          speedKmh: kmh,
          targetKmh: tr.targetKmh,
          isRecord: kmh >= tr.targetKmh,
        });
      }
    }

    if (skill.nearMissCooldown > 0) skill.nearMissCooldown -= cdt;
    if (skill.flashTimer > 0) skill.flashTimer = Math.max(0, skill.flashTimer - cdt);

    if (skill.state === 'active') {
      skill.timer -= cdt;
      if (skill.timer <= 0) {
        bankSkillChain();
      }
    } else if ((skill.state === 'banking' || skill.state === 'broken') && skill.flashTimer <= 0) {
      skill.state = 'idle';
    }

    stepAi(cdt);

    if (mode === 'drift-zone') {
      session.remainingSec = Math.max(0, driftDurationSec - session.elapsedSec);
      if (session.remainingSec <= 0) {
        bankSkillChain();
        session.finished = true;
        session.finishReason = 'DRIFT SESSION COMPLETE';
        pushEvent('session-finish', { mode, score: skill.totalScore, driftScore: skill.driftScore });
      }
    } else if (mode === 'street-race') {
      let rank = 1;
      for (let i = 0; i < aiCars.length; i += 1) {
        if (aiCars[i].progressM > player.raceProgressM) rank += 1;
      }
      session.position = rank;
      const computedLap = Math.min(raceLaps, Math.floor(Math.max(0, player.raceProgressM) / trackLength) + 1);
      if (computedLap > session.lap) {
        session.lap = computedLap;
        player.lap = computedLap;
        pushEvent('lap-advance', { lap: computedLap, totalLaps: raceLaps });
      }
      if (player.raceProgressM >= trackLength * raceLaps) {
        bankSkillChain();
        session.finished = true;
        session.finishReason = rank === 1 ? 'HORIZON STREET VICTORY!' : `FINISHED P${rank} / ${session.totalRacers}`;
        pushEvent('session-finish', { mode, position: rank, score: skill.totalScore });
      }
    }

    return getSnapshot();
  }

  function getSnapshot() {
    return {
      mode,
      carId: carSpec.id,
      player: {
        x: player.x,
        y: player.y,
        z: player.z,
        vx: player.vx,
        vz: player.vz,
        yaw: player.yaw,
        yawRate: player.yawRate,
        steerAngle: player.steerAngle,
        speed: player.speed,
        speedKmh: player.speedKmh,
        slipAngle: player.slipAngle,
        isDrifting: player.isDrifting,
        handbrake: player.handbrake,
        throttle: player.throttle,
        brake: player.brake,
        boostCharge: player.boostCharge,
        boosting: player.boosting,
        boostIntensity: player.boostIntensity,
        gear: player.gear,
        rpm: player.rpm,
        maxRpm: carSpec.maxRpm,
        trackS: player.trackS,
        lateral: player.lateral,
        zone: player.zone,
        surfaceType: player.surfaceType,
        waterDepth: player.waterDepth,
        groundY: player.groundY,
        heave: player.heave,
        pitch: player.pitch,
        roll: player.roll,
        wheelCompressions: player.wheelCompressions,
        distanceKm: player.totalDistanceM / 1000,
        maxSpeedKmh: player.maxSpeedKmh,
        waterSplashes: player.waterSplashes,
        fordSplashAlpha: player.fordSplashAlpha,
      },
      skill: {
        activePoints: Math.round(skill.activePoints),
        multiplier: skill.multiplier,
        timerPct: clamp((skill.timer / skill.maxTimer) * 100, 0, 100),
        label: skill.label,
        state: skill.state,
        totalScore: skill.totalScore,
        driftScore: skill.driftScore,
        bestChain: skill.bestChain,
      },
      session: {
        elapsedSec: session.elapsedSec,
        remainingSec: session.remainingSec,
        finished: session.finished,
        finishReason: session.finishReason,
        position: session.position,
        totalRacers: session.totalRacers,
        lap: session.lap,
        totalLaps: session.totalLaps,
      },
      aiCars,
      events: eventsQueue.slice(),
      suspension: {
        heave: player.heave,
        pitch: player.pitch,
        roll: player.roll,
        slipAngle: player.slipAngle,
        isDrifting: player.isDrifting,
        compressions: player.wheelCompressions.slice(),
      },
    };
  }

  reset({ mode, carId: carSpec.id });

  return {
    reset,
    setCar,
    step,
    teleportToZone,
    triggerDrift,
    bankSkillChain,
    getSnapshot,
    getSuspension: () => suspension,
  };
}
