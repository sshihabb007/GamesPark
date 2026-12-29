// Pure, deterministic fixed-timestep simulation core for Dhaka 999: N3 Ambulance Rush.
// Zero DOM, zero Math.random(), zero Date.now() — 100% reproducible and JSON-snapshotable.

import {
  AMBULANCE_SPEC,
  FIXED_DT,
  LANE_DIRECTIONS,
  ROAD,
  VEHICLE_TYPES,
  WORLD_METERS_PER_UNIT,
} from '../config/constants.js';
import { ENDLESS_STAGE, STAGES, getStageById } from '../config/stages.js';
import { createRng } from './rng.js';

const HITBOX_INSET = 0.82;
const NORMAL_MIN_X = -ROAD.halfWidth + 24;
const NORMAL_MAX_X = ROAD.halfWidth - 24;
const HOSPITAL_COURTYARD_MIN_X = -345;
const HOSPITAL_OPENING_SOUTH = 240;
const HOSPITAL_OPENING_NORTH = 220;
const HOSPITAL_MAX_OVERSHOOT_Y = 420;
const DOCK_DURATION_S = 0.45;
const DOCK_MAX_SPEED = 240;
const INVULN_DURATION_S = 0.75;
const COMBO_DURATION_S = 4.5;
const NEAR_MISS_MAX_GAP = 36;
const NEAR_MISS_MIN_SPEED = 260;
const BOOST_DRAIN_PER_S = 34;
const BOOST_RECHARGE_PER_S = 8.5;
const HORN_DURATION_S = 0.38;
const HORN_COOLDOWN_S = 0.45;
const PUDDLE_SPLASH_COOLDOWN_S = 0.45;
const ENDLESS_BONUS_TIME_S = 32;
const ENDLESS_STABILITY_HEAL = 25;
const ENDLESS_BOOST_BONUS = 35;

const INITIAL_AMBULANCE_SPEED = 120;

function clamp(v, lo, hi) {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

function finiteOr(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function round4(v) {
  return Math.round(v * 10000) / 10000;
}

function deepCloneJson(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function buildStageSummary(zone) {
  return {
    id: zone.id,
    index: zone.index,
    stageNumber: zone.stageNumber,
    nameEn: zone.nameEn,
    nameBn: zone.nameBn,
    hospitalEn: zone.hospitalEn,
    hospitalBn: zone.hospitalBn,
    distanceMeters: zone.distanceMeters,
    roadLengthUnits: zone.roadLengthUnits,
    timeLimit: zone.timeLimit,
    timeLimitSec: zone.timeLimitSec,
    weather: zone.weather,
    rainIntensity: zone.rainIntensity,
    theme: {
      flyoverShadows: zone.theme.flyoverShadows,
      hasBunting: zone.theme.hasBunting,
      hasRiverBridge: zone.theme.hasRiverBridge,
      bridgeStartRatio: zone.theme.bridgeStartRatio,
      bridgeEndRatio: zone.theme.bridgeEndRatio,
      bazaarDensity: zone.theme.bazaarDensity,
      roofPalette: [...zone.theme.roofPalette],
    },
  };
}

export function createGameEngine(options = {}) {
  const initialStageId = options.stageId ?? STAGES[0].id;
  const initialSeed = options.seed ?? 1337;
  const autoStart = Boolean(options.autoStart);

  let rng = createRng(initialSeed);
  let activeZone = STAGES[0];
  let sim = null;
  let simVersion = 0;

  function resolveZoneByIndex(index) {
    const safeIdx = ((index % STAGES.length) + STAGES.length) % STAGES.length;
    return STAGES[safeIdx];
  }

  function buildMilestones(zone) {
    return zone.milestones.map((m) => ({
      ratio: m.ratio,
      nameEn: m.nameEn,
      nameBn: m.nameBn,
      y: Math.round(m.ratio * zone.roadLengthUnits),
    }));
  }

  function buildGantries(zone) {
    return zone.milestones.map((m) => ({
      y: Math.round(m.ratio * zone.roadLengthUnits),
      en: m.nameEn,
      bn: m.nameBn,
    }));
  }

  function buildBuntings(zone, hospitalY) {
    const buntings = [];
    const bridgeStart = zone.hasRiverBridge ? zone.bridgeStartRatio * zone.roadLengthUnits : -1;
    const bridgeEnd = zone.hasRiverBridge ? zone.bridgeEndRatio * zone.roadLengthUnits : -1;
    const step = zone.hasBunting ? 1350 : 2800;

    let idx = 1;
    for (let y = 780; y < hospitalY - 360; y += step) {
      if (zone.hasRiverBridge && y >= bridgeStart - 80 && y <= bridgeEnd + 80) {
        continue;
      }
      buntings.push({ y: Math.round(y), seed: idx++ });
    }
    // Signature festive bunting strung across the road right above the hospital compound!
    buntings.push({ y: Math.round(hospitalY + 86), seed: idx + 5 });
    return buntings;
  }

  function buildHospital(zone) {
    const y = zone.roadLengthUnits;
    return {
      y,
      bayX: ROAD.hospitalBayX,
      bayY: y,
      bayWidth: ROAD.hospitalBayWidth,
      bayHeight: ROAD.hospitalBayHeight,
      nameEn: zone.hospitalEn,
      nameBn: zone.hospitalBn,
      dockProgress: 0,
      inBay: false,
      overshot: false,
    };
  }

  function chooseVehicleTypeForLane(zone, lane) {
    const baseWeights = zone.traffic.weights;
    const filtered = {};
    const isOuterLane = lane === 0 || lane === 3;

    for (const [typeId, weight] of Object.entries(baseWeights)) {
      if (weight <= 0) continue;
      // Rickshaws stay in outer lanes (authentic Dhaka highway behavior).
      if (typeId === 'rickshaw' && !isOuterLane) continue;
      // Heavy trucks prefer outer lanes more often.
      if (typeId === 'truck' && !isOuterLane) {
        filtered[typeId] = Math.max(1, Math.round(weight * 0.35));
      } else {
        filtered[typeId] = weight;
      }
    }

    const picked = rng.weighted(filtered);
    return VEHICLE_TYPES[picked] ? picked : 'cng';
  }

  function canSpawnVehicle(vehicles, hospitalY, lane, spawnY, spec, minLaneGap) {
    // Keep hospital compound driveway clear in lane 0 so player can always turn left smoothly.
    if (lane === 0 && spawnY >= hospitalY - 220 && spawnY <= hospitalY + 220) {
      return false;
    }

    let occupiedOtherLanesMask = 0;

    for (let i = 0; i < vehicles.length; i += 1) {
      const v = vehicles[i];
      if (v.lane === lane) {
        const minSeparation = (v.height + spec.height) * 0.5 + minLaneGap;
        if (Math.abs(v.y - spawnY) < minSeparation) {
          return false;
        }
      } else if (Math.abs(v.y - spawnY) < 170) {
        occupiedOtherLanesMask |= (1 << v.lane);
      }
    }

    // Never allow 3+ lanes blocked in the same band -> always leaves a passable corridor!
    let otherCount = 0;
    for (let l = 0; l < ROAD.laneCount; l += 1) {
      if (l !== lane && (occupiedOtherLanesMask & (1 << l))) {
        otherCount += 1;
      }
    }
    if (otherCount >= 2) {
      return false;
    }

    return true;
  }

  function createVehicleEntity(zone, lane, spawnY, difficultyScale, chosenTypeId = null) {
    const typeId = chosenTypeId ?? chooseVehicleTypeForLane(zone, lane);
    const spec = VEHICLE_TYPES[typeId];
    const dir = LANE_DIRECTIONS[lane];
    const baseLaneX = ROAD.laneCenters[lane];
    const speedJitter = rng.range(0.88, 1.12);
    const speed = spec.baseSpeed * zone.traffic.speedMultiplier * difficultyScale * speedJitter;
    const color = rng.pick(spec.colors) ?? spec.colors[0];
    const accentColor = rng.pick(spec.accentColors) ?? spec.accentColors[0];
    const id = sim.nextVehicleId++;

    return {
      id,
      type: typeId,
      lane,
      dir,
      x: baseLaneX,
      y: spawnY,
      baseLaneX,
      speed,
      baseSpeed: speed,
      angle: 0,
      width: spec.width,
      height: spec.height,
      mass: spec.mass,
      yieldRate: spec.yieldRate,
      color,
      accentColor,
      yielding: false,
      yieldDir: 0,
      yieldTargetX: baseLaneX,
      hasYieldedEvent: false,
      blinkPhase: 0,
      nearMissAwarded: false,
    };
  }

  function populateInitialTraffic(zone, hospitalY, difficultyScale) {
    const vehicles = [];
    const maxY = Math.min(2200, hospitalY - 260);
    const minLaneGap = Math.max(170, Math.round(zone.traffic.minLaneGap / difficultyScale));
    const maxInitial = Math.min(zone.traffic.maxVehicles, 10);

    for (let y = 340; y <= maxY && vehicles.length < maxInitial; y += rng.range(165, 250)) {
      const candidateOrder = [0, 1, 2, 3];
      for (let i = candidateOrder.length - 1; i > 0; i -= 1) {
        const j = rng.int(0, i);
        const tmp = candidateOrder[i];
        candidateOrder[i] = candidateOrder[j];
        candidateOrder[j] = tmp;
      }

      for (let c = 0; c < candidateOrder.length; c += 1) {
        const lane = candidateOrder[c];
        if (lane === 1 && y < 440) continue;
        const typeId = chooseVehicleTypeForLane(zone, lane);
        const spec = VEHICLE_TYPES[typeId];
        if (!canSpawnVehicle(vehicles, hospitalY, lane, y, spec, minLaneGap)) continue;

        vehicles.push(createVehicleEntity(zone, lane, y, difficultyScale, typeId));
        break;
      }
    }

    return vehicles;
  }

  function populatePickups(zone, hospitalY) {
    const pickups = [];
    const count = zone.pickupCount ?? 4;
    if (count <= 0) return pickups;

    const startY = 850;
    const endY = Math.max(startY + 400, hospitalY - 580);
    const span = (endY - startY) / count;

    for (let i = 0; i < count; i += 1) {
      const y = Math.round(startY + span * (i + rng.range(0.25, 0.78)));
      const lane = rng.pick([0, 1, 2]);
      const kind = i % 2 === 0 ? 'siren' : 'medkit';
      pickups.push({
        id: sim.nextPickupId++,
        kind,
        x: ROAD.laneCenters[lane],
        y,
        collected: false,
        bobPhase: rng.range(0, Math.PI * 2),
      });
    }
    return pickups;
  }

  function populatePuddles(zone, hospitalY) {
    const puddles = [];
    const count = zone.puddleCount ?? 0;
    if (count <= 0) return puddles;

    const startY = 520;
    const endY = Math.max(startY + 300, hospitalY - 380);
    const span = (endY - startY) / count;

    for (let i = 0; i < count; i += 1) {
      const y = Math.round(startY + span * (i + rng.range(0.18, 0.82)));
      const x = Math.round(rng.range(-ROAD.halfWidth + 46, ROAD.halfWidth - 46));
      puddles.push({
        id: sim.nextPuddleId++,
        x,
        y,
        rx: Math.round(rng.range(26, 42)),
        ry: Math.round(rng.range(18, 30)),
      });
    }
    return puddles;
  }

  function setupZoneEntities(zone, preserveAmbulanceVitals) {
    activeZone = zone;
    const difficultyScale = sim.isEndless ? Math.min(1.45, 1 + sim.deliveries * 0.08) : 1;
    const hospital = buildHospital(zone);
    sim.hospital = hospital;
    sim.milestones = buildMilestones(zone);
    sim.gantries = buildGantries(zone);
    sim.buntings = buildBuntings(zone, hospital.y);
    sim.vehicles = populateInitialTraffic(zone, hospital.y, difficultyScale);
    sim.pickups = populatePickups(zone, hospital.y);
    sim.puddles = populatePuddles(zone, hospital.y);
    sim.spawnTimer = zone.traffic.spawnInterval * 0.65;
    sim.puddleSplashCooldown = 0;

    if (!preserveAmbulanceVitals) {
      sim.ambulance = {
        x: ROAD.laneCenters[1],
        y: 0,
        vx: 0,
        speed: INITIAL_AMBULANCE_SPEED,
        angle: 0,
        width: AMBULANCE_SPEC.width,
        height: AMBULANCE_SPEC.height,
        stability: AMBULANCE_SPEC.maxStability,
        maxStability: AMBULANCE_SPEC.maxStability,
        boostEnergy: AMBULANCE_SPEC.maxBoost,
        maxBoost: AMBULANCE_SPEC.maxBoost,
        sirenOn: true,
        boostActive: false,
        sirenRadius: AMBULANCE_SPEC.sirenRadius,
        sirenPhase: 0,
        flashPhase: 0,
        invulnTimer: 0,
        inPuddle: false,
        inBay: false,
        hornTimer: 0,
      };
    } else {
      sim.ambulance.x = ROAD.laneCenters[1];
      sim.ambulance.y = 0;
      sim.ambulance.vx = 0;
      sim.ambulance.speed = Math.max(160, INITIAL_AMBULANCE_SPEED);
      sim.ambulance.angle = 0;
      sim.ambulance.invulnTimer = 0.5;
      sim.ambulance.inPuddle = false;
      sim.ambulance.inBay = false;
      sim.ambulance.boostActive = false;
      sim.ambulance.sirenRadius = sim.ambulance.sirenOn ? AMBULANCE_SPEC.sirenRadius : 0;
    }
  }

  function initializeStage(stageId, seed, initialStatus) {
    const parsedSeed = Number.isFinite(Number(seed)) ? (Math.trunc(Number(seed)) >>> 0) : 1337;
    rng = createRng(parsedSeed);

    const requested = getStageById(stageId);
    const isEndless = requested ? Boolean(requested.isEndless) : false;
    const zone = isEndless ? STAGES[0] : (requested ?? STAGES[0]);
    const resolvedStageId = isEndless ? ENDLESS_STAGE.id : zone.id;
    const initialTimeLimit = isEndless ? ENDLESS_STAGE.timeLimit : zone.timeLimit;

    sim = {
      tick: 0,
      seed: parsedSeed,
      stageId: resolvedStageId,
      zoneId: zone.id,
      zoneIndex: zone.index,
      isEndless,
      loopCount: 0,
      deliveries: 0,
      status: initialStatus,
      paused: false,
      lossReason: null,
      stars: 0,
      elapsedTime: 0,
      timeLimit: initialTimeLimit,
      timeLeft: initialTimeLimit,
      score: 0,
      scoreFraction: 0,
      combo: 0,
      comboTimer: 0,
      cameraShake: 0,
      spawnTimer: 0,
      puddleSplashCooldown: 0,
      hornCooldown: 0,
      nextVehicleId: 1,
      nextPickupId: 1,
      nextPuddleId: 1,
      ambulance: null,
      hospital: null,
      milestones: [],
      gantries: [],
      buntings: [],
      vehicles: [],
      pickups: [],
      puddles: [],
      stats: {
        collisions: 0,
        nearMisses: 0,
        vehiclesParted: 0,
        pickups: 0,
        maxCombo: 0,
        topSpeed: INITIAL_AMBULANCE_SPEED,
      },
      input: {
        steer: 0,
        throttle: 0,
        brake: 0,
        boost: false,
      },
      recentEvents: [],
      pendingEvents: [],
    };

    setupZoneEntities(zone, false);
    simVersion += 1;
    return getState();
  }

  function startStage(stageId = STAGES[0].id, seed = 1337) {
    return initializeStage(stageId, seed, 'playing');
  }

  function returnToMenu() {
    if (!sim) {
      return initializeStage(initialStageId, initialSeed, 'menu');
    }
    sim.status = 'menu';
    sim.paused = false;
    sim.input = { steer: 0, throttle: 0, brake: 0, boost: false };
    simVersion += 1;
    return getState();
  }

  function setInput(nextInput = {}) {
    if (!sim) return;
    const steer = clamp(finiteOr(nextInput.steer, 0), -1, 1);
    const throttle = clamp(finiteOr(nextInput.throttle, 0), 0, 1);
    const brake = clamp(finiteOr(nextInput.brake, 0), 0, 1);
    const boost = Boolean(nextInput.boost);
    if (
      sim.input.steer !== steer ||
      sim.input.throttle !== throttle ||
      sim.input.brake !== brake ||
      sim.input.boost !== boost
    ) {
      sim.input = { steer, throttle, brake, boost };
      simVersion += 1;
    }
  }

  function toggleSiren() {
    if (!sim) return false;
    sim.ambulance.sirenOn = !sim.ambulance.sirenOn;
    if (!sim.ambulance.sirenOn) {
      sim.ambulance.boostActive = false;
      sim.ambulance.sirenRadius = 0;
    } else {
      sim.ambulance.sirenRadius = AMBULANCE_SPEC.sirenRadius;
    }
    simVersion += 1;
    return sim.ambulance.sirenOn;
  }

  function triggerHorn() {
    if (!sim || sim.status !== 'playing' || sim.paused) return [];
    if (sim.hornCooldown > 0) return [];
    sim.hornCooldown = HORN_COOLDOWN_S;
    sim.ambulance.hornTimer = HORN_DURATION_S;
    simVersion += 1;

    const hornEvent = {
      type: 'horn',
      x: round4(sim.ambulance.x),
      y: round4(sim.ambulance.y),
    };
    sim.pendingEvents.push(hornEvent);

    // Return any nearby traffic yield horn responses immediately for audio/UI callers.
    const triggeredResponses = [];
    const amb = sim.ambulance;
    const hornRange = AMBULANCE_SPEC.sirenRadius * 1.25;
    for (let i = 0; i < sim.vehicles.length; i += 1) {
      const v = sim.vehicles[i];
      const dist = Math.hypot(v.x - amb.x, v.y - amb.y);
      if (dist <= hornRange && !v.hasYieldedEvent) {
        triggeredResponses.push({
          type: 'yield_horn',
          vehicleId: v.id,
          vehicleType: v.type,
          x: round4(v.x),
          y: round4(v.y),
          dir: v.dir === 1 ? -1 : 1,
        });
      }
    }
    return triggeredResponses;
  }

  function setPaused(paused) {
    if (!sim) return;
    const wantPaused = Boolean(paused);
    if (wantPaused && sim.status === 'playing') {
      sim.paused = true;
      sim.status = 'paused';
    } else if (!wantPaused && sim.status === 'paused') {
      sim.paused = false;
      sim.status = 'playing';
    } else {
      sim.paused = wantPaused;
    }
    simVersion += 1;
  }

  function isInsideHospitalBay(amb, hosp) {
    const halfW = hosp.bayWidth * 0.5;
    const halfH = hosp.bayHeight * 0.5;
    return (
      amb.x >= hosp.bayX - halfW - 12 &&
      amb.x <= hosp.bayX + halfW + 16 &&
      amb.y >= hosp.bayY - halfH - 14 &&
      amb.y <= hosp.bayY + halfH + 14
    );
  }

  function computeStars(timeLeft, timeLimit, stability) {
    if (timeLeft >= timeLimit * 0.28 && stability >= 75) return 3;
    if (timeLeft >= timeLimit * 0.12 && stability >= 45) return 2;
    return 1;
  }

  function computeProgress() {
    if (!sim) return 0;
    if (!sim.isEndless) {
      if (sim.status === 'won') return 1;
      const distProg = clamp(sim.ambulance.y / Math.max(1, sim.hospital.y), 0, 1);
      return round4(clamp(distProg * 0.9 + sim.hospital.dockProgress * 0.1, 0, 0.999));
    }
    const zoneProg = clamp(sim.ambulance.y / Math.max(1, sim.hospital.y), 0, 1);
    return round4(clamp((sim.deliveries + zoneProg) / STAGES.length, 0, 1));
  }

  function findActiveMilestone() {
    if (!sim || sim.milestones.length === 0) return null;
    for (let i = 0; i < sim.milestones.length; i += 1) {
      if (sim.milestones[i].y >= sim.ambulance.y - 120) {
        return { ...sim.milestones[i] };
      }
    }
    return { ...sim.milestones[sim.milestones.length - 1] };
  }

  function stepSingleTick(dt, events) {
    const amb = sim.ambulance;
    const hosp = sim.hospital;
    const inp = sim.input;

    if (sim.pendingEvents.length > 0) {
      for (let i = 0; i < sim.pendingEvents.length; i += 1) {
        events.push(sim.pendingEvents[i]);
      }
      sim.pendingEvents.length = 0;
    }

    sim.tick += 1;
    sim.elapsedTime += dt;
    sim.timeLeft = Math.max(0, sim.timeLeft - dt);
    sim.cameraShake = Math.max(0, sim.cameraShake - dt * 28);
    sim.puddleSplashCooldown = Math.max(0, sim.puddleSplashCooldown - dt);
    sim.hornCooldown = Math.max(0, sim.hornCooldown - dt);
    amb.hornTimer = Math.max(0, amb.hornTimer - dt);
    amb.invulnTimer = Math.max(0, amb.invulnTimer - dt);

    if (sim.comboTimer > 0) {
      sim.comboTimer = Math.max(0, sim.comboTimer - dt);
      if (sim.comboTimer === 0) {
        sim.combo = 0;
      }
    }

    // Rain puddles
    let inPuddle = false;
    for (let i = 0; i < sim.puddles.length; i += 1) {
      const p = sim.puddles[i];
      const dx = (amb.x - p.x) / (p.rx + 14);
      const dy = (amb.y - p.y) / (p.ry + 24);
      if (dx * dx + dy * dy <= 1) {
        inPuddle = true;
        break;
      }
    }
    amb.inPuddle = inPuddle;
    if (inPuddle && Math.abs(amb.speed) > 90 && sim.puddleSplashCooldown <= 0) {
      sim.puddleSplashCooldown = PUDDLE_SPLASH_COOLDOWN_S;
      events.push({
        type: 'puddle_splash',
        x: round4(amb.x),
        y: round4(amb.y),
      });
    }

    // Siren boost & energy management
    const wasBoostActive = amb.boostActive;
    const canBoost = inp.boost && inp.brake <= 0 && amb.boostEnergy > (wasBoostActive ? 0.5 : 4);
    if (canBoost) {
      amb.sirenOn = true;
      amb.boostActive = true;
      amb.boostEnergy = Math.max(0, amb.boostEnergy - BOOST_DRAIN_PER_S * dt);
      if (!wasBoostActive) {
        events.push({
          type: 'siren_boost',
          x: round4(amb.x),
          y: round4(amb.y),
          energy: round4(amb.boostEnergy),
        });
      }
    } else {
      amb.boostActive = false;
      amb.boostEnergy = Math.min(amb.maxBoost, amb.boostEnergy + BOOST_RECHARGE_PER_S * dt);
    }

    amb.sirenRadius = amb.sirenOn
      ? (amb.boostActive ? AMBULANCE_SPEC.boostSirenRadius : AMBULANCE_SPEC.sirenRadius)
      : 0;

    if (amb.sirenOn) {
      amb.sirenPhase = (amb.sirenPhase + dt * (amb.boostActive ? 3.2 : 1.9)) % 1;
      amb.flashPhase = (amb.flashPhase + dt * (amb.boostActive ? 10 : 6.5)) % 2;
    }

    // Longitudinal acceleration, braking, reverse, boost, drag, and hospital bay assist
    const wasInBay = hosp.inBay;
    if (inp.brake > 0) {
      if (amb.speed > 5) {
        amb.speed = Math.max(0, amb.speed - AMBULANCE_SPEC.brake * inp.brake * dt);
      } else {
        amb.speed = Math.max(
          AMBULANCE_SPEC.minSpeed,
          amb.speed - AMBULANCE_SPEC.brake * 0.45 * inp.brake * dt,
        );
      }
    } else if (amb.boostActive) {
      amb.speed = Math.min(
        AMBULANCE_SPEC.boostMaxSpeed,
        amb.speed + AMBULANCE_SPEC.boostAccel * dt,
      );
    } else if (inp.throttle > 0) {
      if (amb.speed <= AMBULANCE_SPEC.maxSpeed) {
        amb.speed = Math.min(
          AMBULANCE_SPEC.maxSpeed,
          amb.speed + AMBULANCE_SPEC.accel * inp.throttle * dt,
        );
      } else {
        amb.speed = Math.max(AMBULANCE_SPEC.maxSpeed, amb.speed - AMBULANCE_SPEC.drag * 1.4 * dt);
      }
    } else {
      const coastDrag = AMBULANCE_SPEC.drag + (inPuddle ? 40 : 0);
      if (amb.speed > 0) {
        amb.speed = Math.max(0, amb.speed - coastDrag * dt);
      } else if (amb.speed < 0) {
        amb.speed = Math.min(0, amb.speed + coastDrag * 1.4 * dt);
      }
    }

    if (inPuddle && amb.speed > 120) {
      amb.speed = Math.max(120, amb.speed - 35 * dt);
    }

    // Auto-assist smooth braking inside the hospital drop-off bay
    if (wasInBay) {
      if (inp.throttle === 0 && inp.brake === 0 && Math.abs(amb.speed) > 0) {
        const assist = 520 * dt;
        if (amb.speed > 0) amb.speed = Math.max(0, amb.speed - assist);
        else amb.speed = Math.min(0, amb.speed + assist);
      } else if (amb.speed > DOCK_MAX_SPEED - 20) {
        amb.speed = Math.max(DOCK_MAX_SPEED - 20, amb.speed - 360 * dt);
      }
    }

    // Lateral steering & visual body lean
    const speedRatio = clamp(Math.abs(amb.speed) / 360, 0, 1);
    const steerGrip = (0.55 + 0.45 * speedRatio) * (inPuddle ? 0.72 : 1.0);
    amb.vx = inp.steer * AMBULANCE_SPEC.steerSpeed * steerGrip;

    const prevY = amb.y;
    amb.x += amb.vx * dt;
    amb.y += amb.speed * dt;

    // Road boundaries with seamless hospital compound opening on left curb
    const inHospitalOpening = (
      amb.y >= hosp.y - HOSPITAL_OPENING_SOUTH &&
      amb.y <= hosp.y + HOSPITAL_OPENING_NORTH
    );
    const minX = inHospitalOpening ? HOSPITAL_COURTYARD_MIN_X : NORMAL_MIN_X;
    const maxX = NORMAL_MAX_X;

    if (amb.x < minX) {
      amb.x = minX;
      amb.vx = 0;
    } else if (amb.x > maxX) {
      amb.x = maxX;
      amb.vx = 0;
    }

    if (amb.x < NORMAL_MIN_X - 6) {
      const courtMinY = hosp.y - 195;
      const courtMaxY = hosp.y + 185;
      if (amb.y < courtMinY) {
        amb.y = courtMinY;
        if (amb.speed < 0) amb.speed = 0;
      } else if (amb.y > courtMaxY) {
        amb.y = courtMaxY;
        if (amb.speed > 0) amb.speed = 0;
      }
    }

    if (amb.y < -120) {
      amb.y = -120;
      if (amb.speed < 0) amb.speed = 0;
    } else if (amb.y > hosp.y + HOSPITAL_MAX_OVERSHOOT_Y) {
      amb.y = hosp.y + HOSPITAL_MAX_OVERSHOOT_Y;
      if (amb.speed > 0) amb.speed = 0;
    }

    const dirSign = amb.speed >= -5 ? 1 : -1;
    const targetAngle = clamp(inp.steer * 0.28 * dirSign, -0.35, 0.35);
    amb.angle += (targetAngle - amb.angle) * Math.min(1, dt * 12);

    if (amb.speed > sim.stats.topSpeed) {
      sim.stats.topSpeed = amb.speed;
    }
    const deltaForward = Math.max(0, amb.y - prevY);
    if (deltaForward > 0) {
      sim.scoreFraction += deltaForward * 0.12;
      const wholePts = Math.floor(sim.scoreFraction);
      if (wholePts > 0) {
        sim.score += wholePts;
        sim.scoreFraction -= wholePts;
      }
    }

    updateTraffic(dt, events);
    resolveVehicleInteractions(events);

    if (sim.status === 'playing') {
      updatePickups(dt, events);
      updateHospitalDocking(dt, events);
    }

    if (sim.status === 'playing' && sim.timeLeft <= 0) {
      sim.status = 'lost';
      sim.lossReason = 'timeout';
      amb.speed = 0;
      events.push({
        type: 'game_over',
        reason: 'timeout',
        score: sim.score,
        distanceRemainingMeters: Math.max(
          0,
          Math.round((hosp.y - amb.y) * WORLD_METERS_PER_UNIT),
        ),
      });
    }
  }

  function updateTraffic(dt, events) {
    const amb = sim.ambulance;
    const hosp = sim.hospital;
    const zone = activeZone;
    const vehicles = sim.vehicles;

    const effectiveWaveRadius = Math.max(
      amb.sirenRadius,
      amb.hornTimer > 0 ? AMBULANCE_SPEC.sirenRadius * 1.25 : 0,
    );

    for (let i = 0; i < vehicles.length; i += 1) {
      const v = vehicles[i];
      let targetSpeed = v.baseSpeed;

      for (let j = 0; j < vehicles.length; j += 1) {
        if (i === j) continue;
        const other = vehicles[j];
        if (other.lane !== v.lane) continue;
        const signedAhead = (other.y - v.y) * v.dir;
        if (signedAhead > 0) {
          const safeDist = (v.height + other.height) * 0.5 + 38;
          if (signedAhead < safeDist && other.speed < targetSpeed) {
            targetSpeed = Math.max(40, other.speed * 0.96);
          }
        }
      }

      const dx = v.x - amb.x;
      const dy = v.y - amb.y;
      const dist = Math.hypot(dx, dy);

      const inSirenZone = (
        effectiveWaveRadius > 0 &&
        dy > -95 &&
        dy < effectiveWaveRadius * 1.35 &&
        dist <= effectiveWaveRadius * 1.15
      );

      let targetLean = 0;

      if (inSirenZone) {
        const minSafeX = -ROAD.halfWidth + v.width * 0.5 + 6;
        const maxSafeX = ROAD.halfWidth - v.width * 0.5 - 6;

        let pushDir;
        if (dx > 14) {
          pushDir = 1;
        } else if (dx < -14) {
          pushDir = -1;
        } else if (amb.x < -105) {
          pushDir = 1;
        } else if (amb.x > 105) {
          pushDir = -1;
        } else {
          pushDir = v.dir === 1 ? -1 : 1;
        }

        const shiftAmount = 42 + (amb.boostActive ? 14 : 0) + (amb.hornTimer > 0 ? 10 : 0);
        const desiredX = clamp(v.baseLaneX + pushDir * shiftAmount, minSafeX, maxSafeX);

        const lateralSpeed = 105 * v.yieldRate * (amb.boostActive ? 1.35 : 1.0);
        const stepX = desiredX - v.x;
        if (Math.abs(stepX) <= lateralSpeed * dt) {
          v.x = desiredX;
        } else {
          v.x += Math.sign(stepX) * lateralSpeed * dt;
        }

        v.yielding = true;
        v.yieldTargetX = desiredX;
        v.yieldDir = Math.sign(stepX) || pushDir;
        v.blinkPhase = (v.blinkPhase + dt * 8) % 2;
        if (Math.abs(stepX) > 1.5) {
          targetLean = clamp(Math.sign(stepX) * 0.14 * v.dir, -0.2, 0.2);
        }

        if (v.dir === 1) {
          targetSpeed *= 0.86;
        }

        if (!v.hasYieldedEvent) {
          v.hasYieldedEvent = true;
          sim.stats.vehiclesParted += 1;
          sim.score += 15;
          events.push({
            type: 'yield_horn',
            vehicleId: v.id,
            vehicleType: v.type,
            x: round4(v.x),
            y: round4(v.y),
            dir: v.yieldDir,
          });
        }
      } else {
        v.yielding = false;
        v.yieldDir = 0;
        v.yieldTargetX = v.baseLaneX;
        const returnStep = v.baseLaneX - v.x;
        const returnSpeed = 42 * v.yieldRate;
        if (Math.abs(returnStep) <= returnSpeed * dt) {
          v.x = v.baseLaneX;
        } else {
          v.x += Math.sign(returnStep) * returnSpeed * dt;
          targetLean = clamp(Math.sign(returnStep) * 0.08 * v.dir, -0.14, 0.14);
        }
      }

      v.angle = (v.angle || 0) + (targetLean - (v.angle || 0)) * Math.min(1, dt * 10);
      v.speed += (targetSpeed - v.speed) * Math.min(1, dt * 6);
      v.y += v.dir * v.speed * dt;
    }

    for (let i = vehicles.length - 1; i >= 0; i -= 1) {
      const v = vehicles[i];
      if (v.y < amb.y - 520 || v.y > amb.y + 2600) {
        vehicles.splice(i, 1);
      }
    }

    const difficultyScale = sim.isEndless ? Math.min(1.45, 1 + sim.deliveries * 0.08) : 1;
    const maxVehicles = Math.min(24, Math.round(zone.traffic.maxVehicles * Math.sqrt(difficultyScale)));
    sim.spawnTimer -= dt;

    if (sim.spawnTimer <= 0 && vehicles.length < maxVehicles) {
      const baseInterval = Math.max(0.38, zone.traffic.spawnInterval / difficultyScale);
      sim.spawnTimer = baseInterval * rng.range(0.75, 1.25);

      const spawnY = amb.y + rng.range(1050, 1450);
      if (spawnY < hosp.y + 240) {
        const preferOncoming = rng.next() < zone.traffic.oncomingRatio;
        const lanePool = preferOncoming ? [2, 3, 0, 1] : [0, 1, 2, 3];
        if (rng.next() < 0.5) {
          const tmp = lanePool[0];
          lanePool[0] = lanePool[1];
          lanePool[1] = tmp;
        }

        const minLaneGap = Math.max(165, Math.round(zone.traffic.minLaneGap / difficultyScale));
        for (let i = 0; i < lanePool.length; i += 1) {
          const lane = lanePool[i];
          const typeId = chooseVehicleTypeForLane(zone, lane);
          const spec = VEHICLE_TYPES[typeId];
          if (!canSpawnVehicle(vehicles, hosp.y, lane, spawnY, spec, minLaneGap)) {
            continue;
          }
          vehicles.push(createVehicleEntity(zone, lane, spawnY, difficultyScale, typeId));
          break;
        }
      }
    }
  }

  function resolveVehicleInteractions(events) {
    const amb = sim.ambulance;
    const hosp = sim.hospital;
    const vehicles = sim.vehicles;

    const aw = amb.width * HITBOX_INSET;
    const ah = amb.height * HITBOX_INSET;

    const inHospitalOpening = (
      amb.y >= hosp.y - HOSPITAL_OPENING_SOUTH &&
      amb.y <= hosp.y + HOSPITAL_OPENING_NORTH
    );
    const minX = inHospitalOpening ? HOSPITAL_COURTYARD_MIN_X : NORMAL_MIN_X;
    const maxX = NORMAL_MAX_X;

    for (let i = 0; i < vehicles.length; i += 1) {
      const v = vehicles[i];
      const vw = v.width * HITBOX_INSET;
      const vh = v.height * HITBOX_INSET;

      const overlapX = (aw + vw) * 0.5 - Math.abs(amb.x - v.x);
      const overlapY = (ah + vh) * 0.5 - Math.abs(amb.y - v.y);

      if (overlapX > 0 && overlapY > 0) {
        const pushSign = amb.x >= v.x ? 1 : -1;
        const separation = Math.max(12, overlapX + 10);

        if (amb.invulnTimer <= 0) {
          const relSpeed = Math.max(120, Math.abs(amb.speed - v.dir * v.speed));
          const rawDamage = 6 + (relSpeed / 95) * (0.65 + v.mass * 0.35);
          const damage = Math.round(clamp(rawDamage, 8, 22));

          amb.stability = Math.max(0, amb.stability - damage);
          amb.speed = Math.max(40, amb.speed * 0.45);
          amb.x = clamp(amb.x + pushSign * separation, minX, maxX);
          v.x = clamp(
            v.x - pushSign * Math.min(18, separation * 0.45),
            -ROAD.halfWidth + v.width * 0.5 + 4,
            ROAD.halfWidth - v.width * 0.5 - 4,
          );
          amb.invulnTimer = INVULN_DURATION_S;
          sim.combo = 0;
          sim.comboTimer = 0;
          sim.cameraShake = Math.min(18, 8 + damage * 0.45);
          sim.stats.collisions += 1;

          events.push({
            type: 'collision',
            vehicleId: v.id,
            vehicleType: v.type,
            damage,
            value: damage,
            stability: amb.stability,
            x: round4((amb.x + v.x) * 0.5),
            y: round4((amb.y + v.y) * 0.5),
          });

          if (amb.stability <= 0) {
            sim.status = 'lost';
            sim.lossReason = 'stability';
            amb.speed = 0;
            events.push({
              type: 'game_over',
              reason: 'stability',
              score: sim.score,
              distanceRemainingMeters: Math.max(
                0,
                Math.round((hosp.y - amb.y) * WORLD_METERS_PER_UNIT),
              ),
            });
            return;
          }
        } else {
          amb.x = clamp(amb.x + pushSign * Math.min(8, overlapX * 0.5), minX, maxX);
        }
        continue;
      }

      if (!v.nearMissAwarded && amb.speed >= NEAR_MISS_MIN_SPEED && amb.invulnTimer <= 0) {
        const longOverlap = Math.abs(amb.y - v.y) <= (amb.height + v.height) * 0.45;
        const lateralGap = Math.abs(amb.x - v.x) - (amb.width + v.width) * 0.5;
        if (longOverlap && lateralGap > 0 && lateralGap <= NEAR_MISS_MAX_GAP) {
          v.nearMissAwarded = true;
          sim.combo = Math.min(12, sim.combo + 1);
          sim.comboTimer = COMBO_DURATION_S;
          if (sim.combo > sim.stats.maxCombo) {
            sim.stats.maxCombo = sim.combo;
          }
          const points = 50 * sim.combo;
          sim.score += points;
          amb.boostEnergy = Math.min(amb.maxBoost, amb.boostEnergy + 10);
          sim.stats.nearMisses += 1;

          events.push({
            type: 'near_miss',
            vehicleId: v.id,
            vehicleType: v.type,
            combo: sim.combo,
            points,
            value: points,
            x: round4(amb.x),
            y: round4(amb.y),
          });
        }
      }
    }
  }

  function updatePickups(dt, events) {
    const amb = sim.ambulance;
    for (let i = 0; i < sim.pickups.length; i += 1) {
      const p = sim.pickups[i];
      if (p.collected) continue;
      p.bobPhase = (p.bobPhase + dt * 4) % (Math.PI * 2);

      const dist = Math.hypot(amb.x - p.x, amb.y - p.y);
      if (dist <= 42) {
        p.collected = true;
        sim.stats.pickups += 1;

        if (p.kind === 'medkit') {
          amb.stability = Math.min(amb.maxStability, amb.stability + 18);
          sim.timeLeft = Math.min(sim.timeLimit + 15, sim.timeLeft + 4);
          sim.score += 120;
        } else {
          amb.boostEnergy = Math.min(amb.maxBoost, amb.boostEnergy + 45);
          sim.score += 100;
        }

        events.push({
          type: 'pickup',
          id: p.id,
          kind: p.kind,
          x: round4(p.x),
          y: round4(p.y),
        });
      }
    }
  }

  function updateHospitalDocking(dt, events) {
    const amb = sim.ambulance;
    const hosp = sim.hospital;

    const wasInBay = hosp.inBay;
    const inBay = isInsideHospitalBay(amb, hosp);
    hosp.inBay = inBay;
    amb.inBay = inBay;
    hosp.overshot = amb.y > hosp.y + 150 && !inBay;

    if (inBay && !wasInBay) {
      events.push({
        type: 'bay_enter',
        x: round4(amb.x),
        y: round4(amb.y),
      });
    }

    if (inBay) {
      if (Math.abs(amb.speed) < DOCK_MAX_SPEED) {
        hosp.dockProgress = Math.min(1, hosp.dockProgress + dt / DOCK_DURATION_S);
      }
    } else {
      hosp.dockProgress = Math.max(0, hosp.dockProgress - dt * 1.2);
    }

    if (hosp.dockProgress >= 1) {
      sim.deliveries += 1;
      const deliveryBonus = 1000 + Math.round(sim.timeLeft * 25) + Math.round(amb.stability * 10);
      sim.score += deliveryBonus;
      const stars = computeStars(sim.timeLeft, sim.timeLimit, amb.stability);
      sim.stars = Math.max(sim.stars, stars);

      events.push({
        type: 'delivered',
        zoneId: sim.zoneId,
        hospitalEn: hosp.nameEn,
        hospitalBn: hosp.nameBn,
        deliveries: sim.deliveries,
        stars,
        bonusScore: deliveryBonus,
        timeLeft: round4(sim.timeLeft),
        stability: amb.stability,
        x: round4(amb.x),
        y: round4(amb.y),
      });

      if (!sim.isEndless) {
        sim.status = 'won';
        amb.speed = 0;
        events.push({
          type: 'stage_cleared',
          stageId: sim.stageId,
          stars,
          score: sim.score,
          timeLeft: round4(sim.timeLeft),
          stability: amb.stability,
          x: round4(amb.x),
          y: round4(amb.y),
        });
      } else {
        const fromZoneId = sim.zoneId;
        const nextZoneIndex = (sim.zoneIndex + 1) % STAGES.length;
        if (nextZoneIndex === 0) {
          sim.loopCount += 1;
        }
        const nextZone = resolveZoneByIndex(nextZoneIndex);
        sim.zoneIndex = nextZoneIndex;
        sim.zoneId = nextZone.id;
        sim.timeLeft = Math.min(120, sim.timeLeft + ENDLESS_BONUS_TIME_S);
        sim.timeLimit = Math.max(sim.timeLimit, Math.ceil(sim.timeLeft));
        amb.stability = Math.min(amb.maxStability, amb.stability + ENDLESS_STABILITY_HEAL);
        amb.boostEnergy = Math.min(amb.maxBoost, amb.boostEnergy + ENDLESS_BOOST_BONUS);

        setupZoneEntities(nextZone, true);

        events.push({
          type: 'zone_advance',
          fromZoneId,
          toZoneId: nextZone.id,
          zoneIndex: nextZoneIndex,
          deliveries: sim.deliveries,
          bonusTime: ENDLESS_BONUS_TIME_S,
          healAmount: ENDLESS_STABILITY_HEAL,
          text: `+${ENDLESS_BONUS_TIME_S}s ${nextZone.nameEn}!`,
          x: round4(sim.ambulance.x),
          y: round4(sim.ambulance.y),
        });
      }
    }
  }

  function step(dt = FIXED_DT) {
    if (!sim) {
      initializeStage(initialStageId, initialSeed, autoStart ? 'playing' : 'menu');
    }

    const events = [];
    if (sim.paused || sim.status !== 'playing') {
      sim.recentEvents = [];
      return events;
    }

    const rawDt = finiteOr(dt, FIXED_DT);
    if (rawDt <= 0) {
      sim.recentEvents = [];
      return events;
    }

    const clampedTotal = Math.min(rawDt, 1.0);
    if (clampedTotal <= FIXED_DT + 1e-6) {
      stepSingleTick(clampedTotal, events);
    } else {
      let remaining = clampedTotal;
      while (remaining > 1e-6 && sim.status === 'playing' && !sim.paused) {
        const slice = Math.min(FIXED_DT, remaining);
        stepSingleTick(slice, events);
        remaining -= slice;
      }
    }

    sim.recentEvents = events.map((e) => ({ ...e }));
    simVersion += 1;
    return events;
  }

  function getStatus() {
    if (!sim) {
      initializeStage(initialStageId, initialSeed, autoStart ? 'playing' : 'menu');
    }
    return sim.status;
  }

  function getVersion() {
    return simVersion;
  }

  function getState() {
    if (!sim) {
      initializeStage(initialStageId, initialSeed, autoStart ? 'playing' : 'menu');
    }
    const zone = activeZone;
    const amb = sim.ambulance;
    const hosp = sim.hospital;

    const distanceMeters = zone.distanceMeters;
    const traveledMeters = clamp(
      Math.round(amb.y * WORLD_METERS_PER_UNIT),
      0,
      distanceMeters,
    );
    const remainingMeters = clamp(
      Math.round((hosp.y - amb.y) * WORLD_METERS_PER_UNIT),
      0,
      distanceMeters,
    );

    const shakeMag = sim.cameraShake;
    const shakeX = shakeMag > 0.01 ? Math.sin(sim.tick * 1.9) * shakeMag * 0.65 : 0;
    const shakeY = shakeMag > 0.01 ? Math.cos(sim.tick * 2.3) * shakeMag * 0.5 : 0;
    const speedKmh = Math.round(Math.abs(amb.speed) * 0.145);

    return {
      tick: sim.tick,
      seed: sim.seed,
      mode: sim.isEndless ? 'endless' : 'campaign',
      stageId: sim.stageId,
      stageIndex: sim.zoneIndex,
      zoneId: sim.zoneId,
      zoneIndex: sim.zoneIndex,
      isEndless: sim.isEndless,
      loopCount: sim.loopCount,
      deliveries: sim.deliveries,
      status: sim.status,
      paused: sim.paused,
      lossReason: sim.lossReason,
      stars: sim.stars,
      elapsed: round4(sim.elapsedTime),
      elapsedTime: round4(sim.elapsedTime),
      timeLimit: sim.timeLimit,
      timeLeft: round4(sim.timeLeft),
      score: sim.score,
      combo: sim.combo,
      comboTimer: round4(sim.comboTimer),
      nearMisses: sim.stats.nearMisses,
      distanceMeters,
      distanceTraveledMeters: traveledMeters,
      distanceRemaining: remainingMeters,
      distanceRemainingMeters: remainingMeters,
      progress: computeProgress(),
      weather: zone.weather,
      rainIntensity: zone.rainIntensity,
      hasRiverBridge: zone.hasRiverBridge,
      bridgeStartY: Math.round(zone.bridgeStartRatio * zone.roadLengthUnits),
      bridgeEndY: Math.round(zone.bridgeEndRatio * zone.roadLengthUnits),
      flyoverShadows: zone.flyoverShadows,
      hasBunting: zone.hasBunting,
      bazaarDensity: zone.bazaarDensity,
      stage: buildStageSummary(zone),
      activeMilestone: findActiveMilestone(),
      milestones: sim.milestones.map((m) => ({ ...m })),
      gantries: sim.gantries.map((g) => ({ ...g })),
      buntings: sim.buntings.map((b) => ({ ...b })),
      cameraShake: round4(sim.cameraShake),
      camera: {
        y: round4(amb.y),
        shakeX: round4(shakeX),
        shakeY: round4(shakeY),
      },
      ambulance: {
        x: round4(amb.x),
        y: round4(amb.y),
        vx: round4(amb.vx),
        speed: round4(amb.speed),
        speedKmh,
        angle: round4(amb.angle),
        width: amb.width,
        height: amb.height,
        stability: round4(amb.stability),
        maxStability: amb.maxStability,
        boostEnergy: round4(amb.boostEnergy),
        maxBoost: amb.maxBoost,
        sirenOn: amb.sirenOn,
        boostActive: amb.boostActive,
        sirenRadius: amb.sirenRadius,
        sirenPhase: round4(amb.sirenPhase),
        flashPhase: round4(amb.flashPhase),
        invulnTimer: round4(amb.invulnTimer),
        inPuddle: amb.inPuddle,
        inBay: amb.inBay,
        inHospitalBay: amb.inBay,
        dockProgress: round4(hosp.dockProgress),
        hornTimer: round4(amb.hornTimer),
      },
      hospital: {
        y: hosp.y,
        bayX: hosp.bayX,
        bayY: hosp.bayY,
        bayWidth: hosp.bayWidth,
        bayHeight: hosp.bayHeight,
        nameEn: hosp.nameEn,
        nameBn: hosp.nameBn,
        dockProgress: round4(hosp.dockProgress),
        inBay: hosp.inBay,
        overshot: hosp.overshot,
      },
      vehicles: sim.vehicles.map((v) => ({
        id: v.id,
        type: v.type,
        lane: v.lane,
        dir: v.dir,
        x: round4(v.x),
        y: round4(v.y),
        baseLaneX: v.baseLaneX,
        speed: round4(v.speed),
        angle: round4(v.angle || 0),
        width: v.width,
        height: v.height,
        color: v.color,
        accentColor: v.accentColor,
        yielding: v.yielding,
        yieldDir: v.yieldDir,
        blinkPhase: round4(v.blinkPhase),
        nearMissAwarded: v.nearMissAwarded,
      })),
      pickups: sim.pickups.map((p) => ({
        id: p.id,
        kind: p.kind,
        x: p.x,
        y: p.y,
        collected: p.collected,
        bobPhase: round4(p.bobPhase),
      })),
      puddles: sim.puddles.map((p) => ({
        id: p.id,
        x: p.x,
        y: p.y,
        rx: p.rx,
        ry: p.ry,
      })),
      stats: {
        collisions: sim.stats.collisions,
        nearMisses: sim.stats.nearMisses,
        vehiclesParted: sim.stats.vehiclesParted,
        pickups: sim.stats.pickups,
        maxCombo: sim.stats.maxCombo,
        topSpeed: round4(sim.stats.topSpeed),
      },
      input: { ...sim.input },
      recentEvents: sim.recentEvents.map((e) => ({ ...e })),
    };
  }

  function snapshot() {
    if (!sim) {
      initializeStage(initialStageId, initialSeed, autoStart ? 'playing' : 'menu');
    }
    return deepCloneJson({
      version: 1,
      rngState: rng.getState(),
      ...sim,
      stage: buildStageSummary(activeZone),
    });
  }

  function restore(snap) {
    if (!snap || typeof snap !== 'object') {
      throw new Error('Invalid engine snapshot');
    }
    const copy = deepCloneJson(snap);
    const source = copy.sim && typeof copy.sim === 'object' ? copy.sim : copy;
    if (!source.ambulance || !source.hospital) {
      throw new Error('Invalid engine snapshot: missing ambulance or hospital');
    }

    const { version: _v, rngState, stage: _stage, ...simFields } = source;
    sim = simFields;
    if (!Array.isArray(sim.gantries)) {
      sim.gantries = buildGantries(getStageById(sim.zoneId) ?? STAGES[0]);
    }
    if (!Array.isArray(sim.buntings)) {
      sim.buntings = buildBuntings(getStageById(sim.zoneId) ?? STAGES[0], sim.hospital.y);
    }

    const restoredRngState = copy.rngState ?? rngState ?? (sim.seed ?? 1337);
    rng = createRng(sim.seed ?? 1337);
    rng.setState(restoredRngState);
    activeZone = getStageById(sim.zoneId) ?? resolveZoneByIndex(sim.zoneIndex ?? 0);
    simVersion += 1;
    return getState();
  }

  initializeStage(initialStageId, initialSeed, autoStart ? 'playing' : 'menu');

  return {
    startStage,
    returnToMenu,
    setInput,
    toggleSiren,
    triggerHorn,
    setPaused,
    step,
    getStatus,
    getVersion,
    getState,
    snapshot,
    restore,
  };
}
