import {
  getTerrainHeight,
  getTerrainSlope,
  getSurfaceBumpAt,
  getTerrainSurfaceInfo,
  generateChunkPickups,
  CHUNK_LEN,
} from './hill-terrain.js';

export const VEHICLE_PHYSICS_PROFILES = Object.freeze({
  'crimson-jeep': Object.freeze({
    id: 'crimson-jeep',
    mass: 1180,
    inertia: 1380,
    wheelBase: 2.58,
    wheelRadius: 0.50,
    mountY: -0.18,
    restLen: 0.56,
    maxTravel: 0.44,
    springK: 28500,
    damperC: 3850,
    driveForce: 10800,
    reverseForce: 7200,
    brakeForce: 14500,
    maxSpeed: 20.5,
    grip: 1.08,
    airTorque: 9800,
    fuelBurnBase: 3.35,
    boostForceMul: 1.48,
    boostBurnRate: 28,
    boostRechargeRate: 14,
    headLocalX: -0.18,
    headLocalY: 1.38,
    wheels: 4,
  }),
  'baja-buggy': Object.freeze({
    id: 'baja-buggy',
    mass: 920,
    inertia: 960,
    wheelBase: 2.72,
    wheelRadius: 0.49,
    mountY: -0.14,
    restLen: 0.66,
    maxTravel: 0.54,
    springK: 23800,
    damperC: 3300,
    driveForce: 9600,
    reverseForce: 6400,
    brakeForce: 12800,
    maxSpeed: 22.4,
    grip: 1.04,
    airTorque: 7900,
    fuelBurnBase: 3.60,
    boostForceMul: 1.52,
    boostBurnRate: 30,
    boostRechargeRate: 16,
    headLocalX: -0.12,
    headLocalY: 1.24,
    wheels: 4,
  }),
  'dirt-moto': Object.freeze({
    id: 'dirt-moto',
    mass: 410,
    inertia: 330,
    wheelBase: 1.72,
    wheelRadius: 0.45,
    mountY: -0.12,
    restLen: 0.54,
    maxTravel: 0.42,
    springK: 13400,
    damperC: 1780,
    driveForce: 4950,
    reverseForce: 3200,
    brakeForce: 7200,
    maxSpeed: 22.0,
    grip: 1.02,
    airTorque: 3200,
    fuelBurnBase: 3.70,
    boostForceMul: 1.54,
    boostBurnRate: 31,
    boostRechargeRate: 17,
    headLocalX: -0.12,
    headLocalY: 1.32,
    wheels: 2,
  }),
  'monster-6x6': Object.freeze({
    id: 'monster-6x6',
    mass: 1680,
    inertia: 2350,
    wheelBase: 3.36,
    wheelRadius: 0.57,
    mountY: -0.22,
    restLen: 0.64,
    maxTravel: 0.50,
    springK: 39500,
    damperC: 5400,
    driveForce: 16800,
    reverseForce: 10500,
    brakeForce: 20500,
    maxSpeed: 19.6,
    grip: 1.24,
    airTorque: 14200,
    fuelBurnBase: 3.05,
    boostForceMul: 1.46,
    boostBurnRate: 25,
    boostRechargeRate: 13,
    headLocalX: 0.24,
    headLocalY: 1.58,
    wheels: 6,
  }),
  'arctic-cat': Object.freeze({
    id: 'arctic-cat',
    mass: 1340,
    inertia: 1660,
    wheelBase: 2.66,
    wheelRadius: 0.58,
    mountY: -0.20,
    restLen: 0.60,
    maxTravel: 0.46,
    springK: 32500,
    damperC: 4400,
    driveForce: 13200,
    reverseForce: 8600,
    brakeForce: 16800,
    maxSpeed: 20.2,
    grip: 1.22,
    airTorque: 10800,
    fuelBurnBase: 2.75,
    boostForceMul: 1.48,
    boostBurnRate: 23,
    boostRechargeRate: 15,
    headLocalX: -0.10,
    headLocalY: 1.48,
    wheels: 4,
  }),
});

const GRAVITY = 21.5;
const FIXED_DT = 1 / 120;
const FULL_FLIP_RAD = Math.PI * 1.72;
const TWO_PI = Math.PI * 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrapAngle(a) {
  let r = (a + Math.PI) % TWO_PI;
  if (r < 0) r += TWO_PI;
  return r - Math.PI;
}

function normalizeUpgrades(upgrades) {
  const u = upgrades && typeof upgrades === 'object' ? upgrades : {};
  return {
    engine: clamp(Math.floor(Number(u.engine) || 1), 1, 5),
    suspension: clamp(Math.floor(Number(u.suspension) || 1), 1, 5),
    tires: clamp(Math.floor(Number(u.tires) || 1), 1, 5),
    fuel: clamp(Math.floor(Number(u.fuel) || 1), 1, 5),
  };
}

export function getEffectiveVehicleProfile(vehicleId = 'crimson-jeep', upgrades = {}) {
  const base = VEHICLE_PHYSICS_PROFILES[vehicleId] || VEHICLE_PHYSICS_PROFILES['crimson-jeep'];
  const u = normalizeUpgrades(upgrades);
  const engLvl = u.engine - 1;
  const suspLvl = u.suspension - 1;
  const tireLvl = u.tires - 1;
  const fuelLvl = u.fuel - 1;

  return {
    ...base,
    upgrades: u,
    driveForce: base.driveForce * (1 + engLvl * 0.145),
    maxSpeed: base.maxSpeed * (1 + engLvl * 0.085),
    springK: base.springK * (1 + suspLvl * 0.095),
    damperC: base.damperC * (1 + suspLvl * 0.135),
    grip: base.grip * (1 + tireLvl * 0.135),
    airTorque: base.airTorque * (1 + suspLvl * 0.06 + engLvl * 0.04),
    fuelBurnBase: base.fuelBurnBase / (1 + fuelLvl * 0.18),
    boostBurnRate: base.boostBurnRate / (1 + fuelLvl * 0.16),
    boostRechargeRate: base.boostRechargeRate * (1 + fuelLvl * 0.15),
    boostForceMul: base.boostForceMul + engLvl * 0.045,
  };
}

export function createClimbSimulation({
  vehicleId = 'crimson-jeep',
  biomeId = 'alpine-hills',
  upgrades = {},
  getPickupsFn = null,
  noiseEnabledFn = null,
} = {}) {
  let activeVehicleId = VEHICLE_PHYSICS_PROFILES[vehicleId] ? vehicleId : 'crimson-jeep';
  let activeBiomeId = biomeId || 'alpine-hills';
  let eff = getEffectiveVehicleProfile(activeVehicleId, upgrades);

  const fallbackChunkPickups = new Map();
  let accumulator = 0;

  const state = {
    vehicleId: activeVehicleId,
    biomeId: activeBiomeId,
    x: 0,
    y: 1.0,
    vx: 0,
    vy: 0,
    theta: 0,
    omega: 0,
    wheelSpinF: 0,
    wheelSpinR: 0,
    wheelSpinM: 0,
    compF: 0,
    compR: 0,
    compM: 0,
    compNormF: 0,
    compNormR: 0,
    compNormM: 0,
    groundedF: true,
    groundedR: true,
    groundedM: true,
    grounded: true,
    wasGrounded: true,
    wheelSlipF: 0,
    wheelSlipR: 0,
    surfaceType: 'dirt',
    inWater: false,
    rpm: 0.14,
    speedKmh: 0,
    fuel: 100,
    lowFuelActive: false,
    boostEnergy: 100,
    boostActive: false,
    maxX: 0,
    distanceM: 0,
    runCoins: 0,
    flips: 0,
    airtime: 0,
    airAngleAccum: 0,
    airFlipsThisJump: 0,
    wheelieTime: 0,
    wheelieAwardedCount: 0,
    roofCrashTimer: 0,
    outOfFuelTimer: 0,
    runOver: false,
    runOverReason: null,
    suspHeave: 0,
    suspPitch: 0,
    suspRoll: 0,
    slipAngle: 0,
    isDrifting: false,
    driverBobY: 0,
    driverLeanX: 0,
    landingForce: 0,
    groundY: 0,
    groundSlope: 0,
    frontWheelWorld: { x: 1.2, y: 0.5 },
    rearWheelWorld: { x: -1.2, y: 0.5 },
  };

  function getHeadlessPickupsAround(x) {
    const cIdx = Math.floor(x / CHUNK_LEN);
    const list = [];
    for (let k = cIdx - 1; k <= cIdx + 1; k += 1) {
      if (k < 0) continue;
      if (!fallbackChunkPickups.has(k)) {
        fallbackChunkPickups.set(k, generateChunkPickups(k, activeBiomeId));
      }
      const arr = fallbackChunkPickups.get(k);
      for (let i = 0; i < arr.length; i += 1) {
        if (!arr[i].collected) list.push(arr[i]);
      }
    }
    return list;
  }

  function reset({ vehicleId: nextVeh, biomeId: nextBiome, upgrades: nextUpg } = {}) {
    if (nextVeh && VEHICLE_PHYSICS_PROFILES[nextVeh]) activeVehicleId = nextVeh;
    if (nextBiome) activeBiomeId = nextBiome;
    eff = getEffectiveVehicleProfile(activeVehicleId, nextUpg !== undefined ? nextUpg : eff.upgrades);
    fallbackChunkPickups.clear();
    accumulator = 0;

    const startX = 2.0;
    const gY = getTerrainHeight(startX, activeBiomeId);
    const gSlope = Math.atan(getTerrainSlope(startX, activeBiomeId));
    const spawnHeight = eff.wheelRadius + eff.restLen - eff.mountY - 0.12;

    state.vehicleId = activeVehicleId;
    state.biomeId = activeBiomeId;
    state.x = startX;
    state.y = gY + spawnHeight;
    state.vx = 0;
    state.vy = 0;
    state.theta = gSlope;
    state.omega = 0;
    state.wheelSpinF = 0;
    state.wheelSpinR = 0;
    state.wheelSpinM = 0;
    state.compF = 0.14;
    state.compR = 0.14;
    state.compM = 0.14;
    state.compNormF = 0.3;
    state.compNormR = 0.3;
    state.compNormM = 0.3;
    state.groundedF = true;
    state.groundedR = true;
    state.groundedM = true;
    state.grounded = true;
    state.wasGrounded = true;
    state.wheelSlipF = 0;
    state.wheelSlipR = 0;
    state.surfaceType = getTerrainSurfaceInfo(startX, activeBiomeId).surfaceType;
    state.inWater = false;
    state.rpm = 0.14;
    state.speedKmh = 0;
    state.fuel = 100;
    state.lowFuelActive = false;
    state.boostEnergy = 100;
    state.boostActive = false;
    state.maxX = startX;
    state.distanceM = 0;
    state.runCoins = 0;
    state.flips = 0;
    state.airtime = 0;
    state.airAngleAccum = 0;
    state.airFlipsThisJump = 0;
    state.wheelieTime = 0;
    state.wheelieAwardedCount = 0;
    state.roofCrashTimer = 0;
    state.outOfFuelTimer = 0;
    state.runOver = false;
    state.runOverReason = null;
    state.suspHeave = 0;
    state.suspPitch = gSlope;
    state.suspRoll = 0;
    state.slipAngle = 0;
    state.isDrifting = false;
    state.driverBobY = 0;
    state.driverLeanX = 0;
    state.landingForce = 0;
    state.groundY = gY;
    state.groundSlope = gSlope;
    updateWheelWorldPositions();
    return state;
  }

  function setUpgrades(nextUpg) {
    eff = getEffectiveVehicleProfile(activeVehicleId, nextUpg);
    return eff;
  }

  function updateWheelWorldPositions() {
    const cosT = Math.cos(state.theta);
    const sinT = Math.sin(state.theta);
    const ux = -sinT;
    const uy = cosT;
    const halfWB = eff.wheelBase * 0.5;
    const lenF = eff.restLen - state.compF;
    const lenR = eff.restLen - state.compR;

    state.frontWheelWorld.x = state.x + halfWB * cosT + (eff.mountY - lenF) * ux;
    state.frontWheelWorld.y = state.y + halfWB * sinT + (eff.mountY - lenF) * uy;
    state.rearWheelWorld.x = state.x - halfWB * cosT + (eff.mountY - lenR) * ux;
    state.rearWheelWorld.y = state.y - halfWB * sinT + (eff.mountY - lenR) * uy;
  }

  function stepSub(dt, input, events) {
    if (state.runOver) return;

    const gas = input && input.gas ? 1 : 0;
    const brake = input && input.brake ? 1 : 0;
    const boostPressed = Boolean(input && input.boost);
    const hasFuel = state.fuel > 0.05;
    const noiseOn = typeof noiseEnabledFn === 'function' ? Boolean(noiseEnabledFn()) : true;

    const canBoost = hasFuel && boostPressed && state.boostEnergy > 4;
    state.boostActive = canBoost;
    if (canBoost) {
      state.boostEnergy = clamp(state.boostEnergy - eff.boostBurnRate * dt, 0, 100);
    } else {
      state.boostEnergy = clamp(state.boostEnergy + eff.boostRechargeRate * dt, 0, 100);
    }

    const fuelDrain = eff.fuelBurnBase * (0.28 + gas * 0.78 + brake * 0.22 + (canBoost ? 0.55 : 0));
    state.fuel = clamp(state.fuel - fuelDrain * dt, 0, 100);
    state.lowFuelActive = state.fuel > 0 && state.fuel < 25;

    const cosT = Math.cos(state.theta);
    const sinT = Math.sin(state.theta);
    const fx = cosT;
    const fy = sinT;
    const ux = -sinT;
    const uy = cosT;

    let forceX = 0;
    let forceY = -eff.mass * GRAVITY;
    let torqueZ = 0;

    const halfWB = eff.wheelBase * 0.5;
    const wheelOffsets = eff.wheels === 6 ? [-halfWB, 0, halfWB] : [-halfWB, halfWB];
    const perWheelShare = 1 / wheelOffsets.length;

    let anyGrounded = false;
    let gF = false;
    let gR = false;
    let gM = false;
    let cF = 0;
    let cR = 0;
    let cM = 0;
    let slipF = 0;
    let slipR = 0;
    let maxImpactVn = 0;

    for (let i = 0; i < wheelOffsets.length; i += 1) {
      const lx = wheelOffsets[i];
      const isRear = i === 0;
      const isFront = i === wheelOffsets.length - 1;

      const mx = state.x + lx * fx + eff.mountY * ux;
      const my = state.y + lx * fy + eff.mountY * uy;
      const droopX = mx - eff.restLen * ux;
      const droopY = my - eff.restLen * uy;

      const bump = getSurfaceBumpAt(droopX, 0, activeBiomeId, noiseOn);
      const groundY = getTerrainHeight(droopX, activeBiomeId) + bump;
      const slope = getTerrainSlope(droopX, activeBiomeId);
      const invNorm = 1 / Math.hypot(1, slope);
      const tx = invNorm;
      const ty = slope * invNorm;
      const nx = -slope * invNorm;
      const ny = invNorm;

      const wheelBottomY = droopY - eff.wheelRadius;
      const pen = (groundY - wheelBottomY) * ny;

      if (pen > 0 && cosT > -0.15) {
        anyGrounded = true;
        const comp = clamp(pen, 0, eff.maxTravel);
        if (isFront) {
          gF = true;
          cF = comp;
        } else if (isRear) {
          gR = true;
          cR = comp;
        } else {
          gM = true;
          cM = comp;
        }

        const cx = mx - (eff.restLen - comp) * ux;
        const cy = my - (eff.restLen - comp) * uy;
        const rx = cx - state.x;
        const ry = cy - state.y;

        const vpx = state.vx - state.omega * ry;
        const vpy = state.vy + state.omega * rx;
        const vn = vpx * nx + vpy * ny;
        const vt = vpx * tx + vpy * ty;

        if (-vn > maxImpactVn) maxImpactVn = -vn;

        const wheelK = eff.springK * (eff.wheels === 6 ? 0.72 : 1.0);
        const wheelC = eff.damperC * (eff.wheels === 6 ? 0.72 : 1.0);
        let fn = wheelK * comp - wheelC * vn;
        if (pen > eff.maxTravel) {
          const over = pen - eff.maxTravel;
          fn += over * wheelK * 4.5 + Math.max(0, -vn) * wheelC * 2.2;
        }
        fn = Math.max(0, fn);

        const fnx = fn * nx;
        const fny = fn * ny;
        forceX += fnx;
        forceY += fny;
        torqueZ += rx * fny - ry * fnx;

        let ft = 0;
        const speedRatio = clamp(Math.abs(vt) / eff.maxSpeed, 0, 1.3);
        const torqueCurve = clamp(1.18 - speedRatio * 0.78, 0.24, 1.18);
        const boostMul = canBoost ? eff.boostForceMul : 1.0;

        if (gas > 0 && hasFuel) {
          const desired = eff.driveForce * perWheelShare * torqueCurve * eff.grip * boostMul;
          const capTraction = (fn + eff.mass * GRAVITY * perWheelShare * 0.42) * eff.grip * 1.45;
          ft += Math.min(desired, capTraction);
          const wheelSlip = clamp((desired / Math.max(1200, capTraction)) * 0.72 + (canBoost ? 0.35 : 0), 0, 1.2);
          if (isRear) slipR = Math.max(slipR, wheelSlip);
          if (isFront) slipF = Math.max(slipF, wheelSlip * 0.65);

          if (isRear) {
            torqueZ += eff.mass * (canBoost ? 0.92 : 0.42) * (1 - speedRatio * 0.65);
          }
        } else if (brake > 0) {
          if (vt > 0.75) {
            ft -= Math.min(eff.brakeForce * perWheelShare * eff.grip, Math.abs(vt) * eff.mass * perWheelShare * 9.5);
            if (isRear) slipR = Math.max(slipR, 0.55);
            if (isFront) slipF = Math.max(slipF, 0.65);
            if (isFront) torqueZ -= eff.mass * 0.75;
          } else if (hasFuel) {
            const rev = eff.reverseForce * perWheelShare * eff.grip;
            ft -= rev * clamp(1 - Math.abs(vt) / 11.5, 0.15, 1.0);
            if (isRear) slipR = Math.max(slipR, 0.42);
          }
        } else {
          ft -= vt * eff.mass * perWheelShare * 0.48;
          if (Math.abs(vt) < 0.8 && Math.abs(slope) < 0.35) {
            ft -= vt * eff.mass * perWheelShare * 2.2;
          }
        }

        const ftx = ft * tx;
        const fty = ft * ty;
        forceX += ftx;
        forceY += fty;
        torqueZ += (rx * fty - ry * ftx) * 0.12;
      }
    }

    const suspStab = 1 + (eff.upgrades.suspension - 1) * 0.16;
    if (!anyGrounded) {
      const airRamp = clamp((state.airtime - 0.08) / 0.14, 0, 1);
      if (gas > 0) {
        torqueZ += eff.airTorque * airRamp * (canBoost ? 1.15 : 1.0);
      }
      if (brake > 0) {
        torqueZ -= eff.airTorque * Math.max(0.55, airRamp) * 1.05;
      }
      torqueZ -= state.omega * eff.inertia * (1.15 + (1 - airRamp) * 1.2);
    } else {
      const relPitch = wrapAngle(state.theta - state.groundSlope);
      if (relPitch > 0.52) {
        torqueZ -= (relPitch - 0.52) * eff.inertia * 5.8 * suspStab;
      } else if (relPitch < -0.58) {
        torqueZ -= (relPitch + 0.58) * eff.inertia * 5.2 * suspStab;
      }
      torqueZ -= state.omega * eff.inertia * (3.1 * suspStab);
    }

    const drag = 0.0115 * eff.mass;
    forceX -= state.vx * Math.abs(state.vx) * drag * 0.032 + state.vx * eff.mass * 0.06;
    forceY -= state.vy * eff.mass * 0.04;

    const ax = forceX / eff.mass;
    const ay = forceY / eff.mass;
    const alpha = torqueZ / eff.inertia;

    state.vx = clamp(state.vx + ax * dt, -14, eff.maxSpeed * 1.32);
    state.vy = clamp(state.vy + ay * dt, -34, 28);
    state.omega = clamp(state.omega + alpha * dt, -8.2, 8.2);

    state.x += state.vx * dt;
    state.y += state.vy * dt;
    state.theta += state.omega * dt;

    if (state.x < -3.0) {
      state.x = -3.0;
      if (state.vx < 0) state.vx = 0;
    }

    const chassisGroundY = getTerrainHeight(state.x, activeBiomeId);
    const minChassisY = chassisGroundY + 0.44;
    if (state.y < minChassisY) {
      state.y = minChassisY;
      if (state.vy < 0) state.vy *= -0.18;
      state.vx *= 0.96;
    }

    const headX = state.x + eff.headLocalX * fx + eff.headLocalY * ux;
    const headY = state.y + eff.headLocalX * fy + eff.headLocalY * uy;
    const headGroundY = getTerrainHeight(headX, activeBiomeId);
    const isInverted = cosT < -0.22;

    if (headY < headGroundY + 0.16) {
      const pushUp = headGroundY + 0.16 - headY;
      state.y += pushUp * 0.85;
      if (state.vy < 0) state.vy = Math.max(0, -state.vy * 0.15);
      state.vx *= 0.92;
      state.omega *= 0.78;

      if (isInverted) {
        const hardImpact = Math.abs(state.vy) > 5.5 || Math.abs(state.vx) > 10.5;
        state.roofCrashTimer += hardImpact ? dt * 2.1 : dt;
        if (state.roofCrashTimer >= 0.7) {
          state.runOver = true;
          state.runOverReason = 'DRIVER FLIPPED';
          events.push({ type: 'crash', reason: 'DRIVER FLIPPED' });
        }
      }
    } else if (cosT > 0.15) {
      state.roofCrashTimer = Math.max(0, state.roofCrashTimer - dt * 2.5);
    } else if (isInverted && anyGrounded === false && Math.abs(state.vx) < 1.2 && Math.abs(state.vy) < 1.2) {
      if (headY < headGroundY + 0.45) {
        state.roofCrashTimer += dt;
        if (state.roofCrashTimer >= 0.7) {
          state.runOver = true;
          state.runOverReason = 'DRIVER FLIPPED';
          events.push({ type: 'crash', reason: 'DRIVER FLIPPED' });
        }
      }
    }

    state.wasGrounded = state.grounded;
    state.grounded = anyGrounded;
    state.groundedF = gF;
    state.groundedR = gR;
    state.groundedM = gM;
    state.compF = cF;
    state.compR = cR;
    state.compM = cM;
    state.compNormF = clamp(cF / eff.maxTravel, 0, 1);
    state.compNormR = clamp(cR / eff.maxTravel, 0, 1);
    state.compNormM = clamp(cM / eff.maxTravel, 0, 1);
    state.wheelSlipF = slipF;
    state.wheelSlipR = slipR;

    const surf = getTerrainSurfaceInfo(state.x, activeBiomeId);
    state.surfaceType = surf.surfaceType;
    state.inWater = surf.inWater;
    state.groundY = chassisGroundY;
    state.groundSlope = Math.atan(getTerrainSlope(state.x, activeBiomeId));

    const wheelAngVel = anyGrounded
      ? state.vx / eff.wheelRadius + (gas > 0 && hasFuel ? 4.2 * (canBoost ? 1.5 : 1) : 0)
      : (gas > 0 && hasFuel ? 18.0 : brake > 0 ? -10.0 : state.vx / eff.wheelRadius * 0.75);
    state.wheelSpinF += wheelAngVel * dt;
    state.wheelSpinR += (wheelAngVel * (gas > 0 && hasFuel ? 1.15 : 1.0)) * dt;
    state.wheelSpinM += wheelAngVel * dt;

    if (!anyGrounded) {
      state.airtime += dt;
      state.airAngleAccum += state.omega * dt;

      if (state.airAngleAccum >= FULL_FLIP_RAD) {
        state.airAngleAccum -= TWO_PI;
        state.airFlipsThisJump += 1;
        state.flips += 1;
        const isDouble = state.airFlipsThisJump >= 2;
        const bonus = isDouble ? 1200 : 500;
        const label = isDouble ? 'DOUBLE BACKFLIP +1200' : 'BACKFLIP +500';
        state.runCoins += bonus;
        events.push({ type: 'stunt', kind: 'backflip', label, bonus });
      } else if (state.airAngleAccum <= -FULL_FLIP_RAD) {
        state.airAngleAccum += TWO_PI;
        state.airFlipsThisJump += 1;
        state.flips += 1;
        const isDouble = state.airFlipsThisJump >= 2;
        const bonus = isDouble ? 1200 : 500;
        const label = isDouble ? 'DOUBLE FRONTFLIP +1200' : 'FRONTFLIP +500';
        state.runCoins += bonus;
        events.push({ type: 'stunt', kind: 'frontflip', label, bonus });
      }
      state.wheelieTime = 0;
      state.wheelieAwardedCount = 0;
    } else {
      if (!state.wasGrounded) {
        const impactForce = clamp((maxImpactVn - 1.8) / 11.5, 0, 1.5);
        state.landingForce = impactForce;
        if (impactForce > 0.16) {
          events.push({ type: 'landing', force: impactForce, x: state.x, y: chassisGroundY });
        }
        if (state.airtime >= 1.15 && cosT > 0.15) {
          const bonus = Math.min(400, Math.round(state.airtime * 120 / 25) * 25);
          state.runCoins += bonus;
          events.push({
            type: 'stunt',
            kind: 'airtime',
            label: `AIRTIME ${state.airtime.toFixed(1)}s +${bonus}`,
            bonus,
          });
        }
      }
      state.airtime = 0;
      state.airAngleAccum = 0;
      state.airFlipsThisJump = 0;

      const wrappedTheta = wrapAngle(state.theta);
      if (gR && !gF && wrappedTheta > 0.24 && wrappedTheta < 1.35 && state.vx > 3.2) {
        state.wheelieTime += dt;
        const targetAwards = Math.floor(state.wheelieTime / 1.45);
        if (targetAwards > state.wheelieAwardedCount) {
          state.wheelieAwardedCount = targetAwards;
          const bonus = 200;
          state.runCoins += bonus;
          events.push({ type: 'stunt', kind: 'wheelie', label: 'WHEELIE +200', bonus });
        }
      } else {
        state.wheelieTime = 0;
        state.wheelieAwardedCount = 0;
      }
    }

    if (state.x > state.maxX) {
      state.maxX = state.x;
      state.distanceM = Math.max(0, Math.floor(state.maxX - 2.0));
    }

    const targetRpm = hasFuel
      ? clamp(0.14 + Math.abs(state.vx) / eff.maxSpeed * 0.58 + gas * 0.34 + (canBoost ? 0.18 : 0), 0.12, 1.08)
      : 0.0;
    state.rpm += (targetRpm - state.rpm) * (1 - Math.exp(-10 * dt));
    state.speedKmh = Math.abs(state.vx) * 3.6;

    state.suspHeave = ((cF + cR) * 0.5) - 0.14;
    state.suspPitch = wrapAngle(state.theta - state.groundSlope);
    state.suspRoll = (slipR - slipF) * 0.05;
    state.slipAngle = clamp((slipR + slipF) * 0.22 * (state.vx >= 0 ? 1 : -1), -0.6, 0.6);
    state.isDrifting = slipR > 0.38 || slipF > 0.38;

    const targetBob = clamp(-ay * 0.008, -0.09, 0.09);
    const targetLean = clamp(-ax * 0.015 + state.omega * 0.06, -0.32, 0.32);
    state.driverBobY += (targetBob - state.driverBobY) * (1 - Math.exp(-14 * dt));
    state.driverLeanX += (targetLean - state.driverLeanX) * (1 - Math.exp(-11 * dt));

    if (state.fuel <= 0.05) {
      state.outOfFuelTimer += dt;
      if (state.outOfFuelTimer >= 2.4 || (anyGrounded && Math.abs(state.vx) < 0.6 && state.outOfFuelTimer > 0.55)) {
        state.runOver = true;
        state.runOverReason = 'OUT OF FUEL';
        events.push({ type: 'out-of-fuel', reason: 'OUT OF FUEL' });
      }
    } else {
      state.outOfFuelTimer = 0;
    }

    const pickups = typeof getPickupsFn === 'function' ? getPickupsFn() : getHeadlessPickupsAround(state.x);
    for (let i = 0; i < pickups.length; i += 1) {
      const pk = pickups[i];
      if (pk.collected) continue;
      const dx = pk.x - state.x;
      if (dx < -2.6 || dx > 2.6) continue;
      const dy = pk.y - state.y;
      if (dx * dx + dy * dy <= 2.05 * 2.05) {
        pk.collected = true;
        if (pk.kind === 'fuel') {
          state.fuel = 100;
          state.outOfFuelTimer = 0;
          state.lowFuelActive = false;
          state.boostEnergy = clamp(state.boostEnergy + 35, 0, 100);
          events.push({ type: 'fuel', x: pk.x, y: pk.y });
        } else {
          state.runCoins += pk.value;
          events.push({ type: 'coin', value: pk.value, x: pk.x, y: pk.y });
        }
      }
    }

    updateWheelWorldPositions();
  }

  function step(dt, input = {}) {
    const safeDt = clamp(Number(dt) || 0, 0, 0.05);
    accumulator += safeDt;
    const events = [];
    let steps = 0;
    while (accumulator >= FIXED_DT && steps < 8) {
      stepSub(FIXED_DT, input, events);
      accumulator -= FIXED_DT;
      steps += 1;
    }
    return { state, events };
  }

  function triggerDemoJump() {
    if (state.runOver) return false;
    state.vx = Math.max(state.vx, 17.8);
    state.vy = Math.max(state.vy, 17.4);
    state.omega = Math.max(state.omega, 7.0);
    state.y += 0.55;
    state.airtime = 0.28;
    state.grounded = false;
    state.groundedF = false;
    state.groundedR = false;
    return true;
  }

  reset();

  return {
    state,
    get profile() {
      return eff;
    },
    reset,
    setUpgrades,
    step,
    triggerDemoJump,
  };
}
