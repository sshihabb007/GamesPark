import { THREE } from '../../../js/three-cinema.js';
import { RallySuspension4W } from '../../../js/three-realism.js';
import {
  WAR_RIGS,
  WAR_RIG_BY_ID,
  createWarRig,
  createDetachedDebrisMesh,
} from './vehicles.js';
import { TRACK_LENGTH, ROAD_HALF_WIDTH } from './track.js';

export const MODES = Object.freeze({
  gauntlet: Object.freeze({
    id: 'gauntlet',
    label: '1 Lap · 1,559 m',
    laps: 1,
    targetDist: TRACK_LENGTH,
    respawnAi: false,
  }),
  circuit: Object.freeze({
    id: 'circuit',
    label: '3 Laps · Circuit',
    laps: 3,
    targetDist: TRACK_LENGTH * 3,
    respawnAi: true,
  }),
  endless: Object.freeze({
    id: 'endless',
    label: '∞ Endless Survival',
    laps: Infinity,
    targetDist: Infinity,
    respawnAi: true,
  }),
});

const LANE_LIMIT = ROAD_HALF_WIDTH - 1.35;
const START_GRID_AI = Object.freeze([
  Object.freeze({ progress: -3.2, lateral: -5.8 }),
  Object.freeze({ progress: -4.4, lateral: 5.8 }),
  Object.freeze({ progress: -7.2, lateral: -3.0 }),
  Object.freeze({ progress: -8.6, lateral: 3.0 }),
  Object.freeze({ progress: -11.4, lateral: -5.8 }),
  Object.freeze({ progress: -12.8, lateral: 5.8 }),
  Object.freeze({ progress: -15.6, lateral: -3.1 }),
]);
const PLAYER_START_PROGRESS = -18.0;
const PLAYER_START_LATERAL = 0.0;

const AI_ARCHETYPES = Object.freeze({
  kostolom: Object.freeze({ pace: 0.99, aggr: 0.86, prefLat: -2.6, weave: 1.4 }),
  bastion: Object.freeze({ pace: 0.95, aggr: 0.90, prefLat: 2.4, weave: 1.1 }),
  pilorez: Object.freeze({ pace: 1.04, aggr: 0.78, prefLat: -4.4, weave: 2.1 }),
  'blue-thunder': Object.freeze({ pace: 1.00, aggr: 0.72, prefLat: 4.2, weave: 1.7 }),
  'toxic-crusher': Object.freeze({ pace: 0.97, aggr: 0.88, prefLat: -0.6, weave: 1.3 }),
  scorch: Object.freeze({ pace: 1.03, aggr: 0.76, prefLat: 1.2, weave: 1.9 }),
  reaper: Object.freeze({ pace: 1.01, aggr: 0.94, prefLat: -3.4, weave: 1.6 }),
  'red-viper': Object.freeze({ pace: 1.02, aggr: 0.82, prefLat: 0.4, weave: 1.8 }),
});

const REPAIR_COOLDOWN_SEC = 12.0;
const ROCKET_MAX_CHARGES = 3;
const ROCKET_RECHARGE_SEC = 6.0;
const GUN_FIRE_INTERVAL = 1 / 14;
const MAX_ROCKETS = 12;
const MAX_DEBRIS = 42;
const MAX_SLIP_ANGLE = 0.48;
const DRIFT_SLIP_THRESHOLD = 0.14;
const NEARBY_EFFECT_DIST_SQ = 90 * 90;
const NEARBY_SUSP_DIST_SQ = 95 * 95;

const WHEEL_OFFSETS = Object.freeze([
  Object.freeze([-1.12, -1.52]),
  Object.freeze([1.12, -1.52]),
  Object.freeze([-1.18, 1.48]),
  Object.freeze([1.18, 1.48]),
]);

const SURFACE_PHYSICS = Object.freeze({
  dirt: Object.freeze({ grip: 0.82, driftEase: 1.16 }),
  wet: Object.freeze({ grip: 0.68, driftEase: 1.38 }),
  foundry: Object.freeze({ grip: 0.90, driftEase: 1.02 }),
  steel: Object.freeze({ grip: 1.00, driftEase: 0.86 }),
});

function createRacerSuspension(isPlayer) {
  return new RallySuspension4W({
    wheelOffsets: WHEEL_OFFSETS,
    wheelRadius: 0.66,
    restLength: 0.52,
    springStiffness: isPlayer ? 31000 : 33000,
    damping: isPlayer ? 3500 : 3900,
    maxTravel: 0.24,
    maxPitch: 0.15,
    maxRoll: 0.18,
    brakeDiveGain: 0.082,
    accelSquatGain: 0.064,
    cornerRollGain: 0.092,
  });
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrapS(s) {
  const r = s % TRACK_LENGTH;
  return r < 0 ? r + TRACK_LENGTH : r;
}

function signedDeltaS(a, b) {
  let d = wrapS(a) - wrapS(b);
  if (d > TRACK_LENGTH * 0.5) d -= TRACK_LENGTH;
  else if (d < -TRACK_LENGTH * 0.5) d += TRACK_LENGTH;
  return d;
}

function makeSampleScratch() {
  return {
    s: 0,
    pos: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    right: new THREE.Vector3(),
    up: new THREE.Vector3(),
    bank: 0,
    roadHalfWidth: ROAD_HALF_WIDTH,
    zone: null,
  };
}

function createRocketMesh() {
  const group = new THREE.Group();
  const bodyGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.95, 8);
  bodyGeo.rotateX(Math.PI * 0.5);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.38,
    metalness: 0.72,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);

  const noseGeo = new THREE.ConeGeometry(0.11, 0.34, 8);
  noseGeo.rotateX(-Math.PI * 0.5);
  noseGeo.translate(0, 0, -0.64);
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xff3b14,
    emissiveIntensity: 1.6,
    roughness: 0.3,
    metalness: 0.4,
  });
  const nose = new THREE.Mesh(noseGeo, noseMat);

  const flameGeo = new THREE.ConeGeometry(0.15, 0.72, 7);
  flameGeo.rotateX(Math.PI * 0.5);
  flameGeo.translate(0, 0, 0.8);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffc84a,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flame = new THREE.Mesh(flameGeo, flameMat);

  group.add(body, nose, flame);
  group.visible = false;
  return { group, flame, disposables: [bodyGeo, bodyMat, noseGeo, noseMat, flameGeo, flameMat] };
}

export function createCombatSimulation({
  scene,
  track,
  vfx,
  audio,
  onCallout,
  onHaptic,
  onFinish,
} = {}) {
  const rigPool = new Map();
  for (let i = 0; i < WAR_RIGS.length; i += 1) {
    const spec = WAR_RIGS[i];
    const rig = createWarRig(spec.id);
    rig.root.traverse((obj) => {
      if (obj.isMesh && obj.castShadow) {
        obj.userData._fgShadowCaster = true;
      }
      if (
        obj.parent === rig.root &&
        obj.isMesh &&
        obj.geometry &&
        obj.geometry.type === 'PlaneGeometry'
      ) {
        obj.userData._fgContactShadow = true;
      }
    });
    rig.root.visible = false;
    scene.add(rig.root);
    rigPool.set(spec.id, rig);
  }

  const debrisGroup = new THREE.Group();
  debrisGroup.name = 'fury-gauntlet-debris';
  scene.add(debrisGroup);

  const rocketGroup = new THREE.Group();
  rocketGroup.name = 'fury-gauntlet-rockets';
  scene.add(rocketGroup);

  const rocketPool = [];
  for (let i = 0; i < MAX_ROCKETS; i += 1) {
    const visual = createRocketMesh();
    rocketGroup.add(visual.group);
    rocketPool.push({
      active: false,
      visual,
      ownerIdx: -1,
      targetIdx: -1,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      dir: new THREE.Vector3(0, 0, -1),
      life: 0,
      maxLife: 1.85,
      hintS: 0,
      trailAcc: 0,
    });
  }

  const debrisPool = [];
  for (let i = 0; i < MAX_DEBRIS; i += 1) {
    debrisPool.push({
      active: false,
      mesh: null,
      kind: 'scrap',
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      quat: new THREE.Quaternion(),
      radius: 0.45,
      life: 0,
      maxLife: 6.0,
      hintS: 0,
      bounces: 0,
    });
  }
  const debrisMeshStore = new Map();
  let debrisVisible = true;
  let debrisCursor = 0;

  function acquireDebrisMesh(kind, accentHex) {
    const key = `${kind}_${accentHex || 0}`;
    let bucket = debrisMeshStore.get(key);
    if (!bucket) {
      bucket = [];
      debrisMeshStore.set(key, bucket);
    }
    for (let i = 0; i < bucket.length; i += 1) {
      if (!bucket[i].userData._inUse) {
        bucket[i].userData._inUse = true;
        bucket[i].visible = debrisVisible;
        bucket[i].scale.setScalar(1);
        return bucket[i];
      }
    }
    const m = createDetachedDebrisMesh(kind, accentHex);
    m.userData._inUse = true;
    m.visible = debrisVisible;
    debrisGroup.add(m);
    bucket.push(m);
    return m;
  }

  function releaseDebrisSlot(slot) {
    slot.active = false;
    if (slot.mesh) {
      slot.mesh.visible = false;
      slot.mesh.userData._inUse = false;
      slot.mesh = null;
    }
  }

  let activeSuspS = 0;
  let activeSuspLat = 0;
  let activeSuspCos = 1;
  let activeSuspSin = 0;

  function sampleSurfaceBumpAt(s, lat) {
    if (track && typeof track.getSurfaceBump === 'function') {
      const b = track.getSurfaceBump(s, lat);
      if (Number.isFinite(b)) return b;
    }
    const zone = track.getZoneAtS(s);
    if (zone && zone.surface === 'bridge') {
      const phase = ((s % 14.0) + 14.0) % 14.0;
      const joint = phase < 0.55 ? Math.sin((phase / 0.55) * Math.PI) * 0.042 : 0;
      return joint + Math.sin(s * 0.9 + lat * 0.4) * 0.012;
    }
    if (zone && zone.surface === 'foundry') {
      return Math.sin(s * 1.45) * 0.026 + Math.cos(lat * 1.9 + s * 0.55) * 0.018;
    }
    return (
      Math.sin(s * 0.52 + lat * 0.48) * 0.068 +
      Math.cos(s * 1.38 - lat * 0.82) * 0.036 +
      Math.sin(s * 2.4 + lat * 1.3) * 0.018
    );
  }

  function getSurfaceTypeAt(s, lat) {
    if (track && typeof track.getSurfaceType === 'function') {
      const st = track.getSurfaceType(s, lat);
      if (st === 'dirt' || st === 'wet' || st === 'steel' || st === 'foundry') {
        return st;
      }
    }
    const zone = track.getZoneAtS(s);
    if (!zone) return 'dirt';
    if (zone.surface === 'foundry') return 'foundry';
    if (zone.surface === 'bridge') {
      const ws = wrapS(s);
      if (ws >= 345 && ws <= 430) return 'wet';
      return 'steel';
    }
    return 'dirt';
  }

  function sampleActiveWheelBump(lx, lz) {
    const dLat = lx * activeSuspCos + lz * activeSuspSin;
    const dS = lx * activeSuspSin - lz * activeSuspCos;
    return sampleSurfaceBumpAt(wrapS(activeSuspS + dS), activeSuspLat + dLat);
  }

  function resetRacerSuspension(racer) {
    if (!racer || !racer.suspension) return;
    activeSuspS = racer.s;
    activeSuspLat = racer.lateral;
    activeSuspCos = 1;
    activeSuspSin = 0;
    racer.suspension.reset(0, 0, 0, sampleActiveWheelBump);
    racer.prevWheelComp.fill(0.5);
  }

  function stepRacerSuspension(racer, dt, lateralG, accelNorm, brakeNorm, enabled = true) {
    if (!racer || !racer.suspension) return;
    const yawLocal = clamp(-(racer.headingSlip * 0.45 + racer.slipAngle), -0.56, 0.56);
    activeSuspS = racer.s;
    activeSuspLat = racer.lateral;
    activeSuspCos = Math.cos(yawLocal);
    activeSuspSin = Math.sin(yawLocal);
    racer.suspension.update(dt, {
      wx: 0,
      wz: 0,
      yaw: 0,
      steer: lateralG,
      accel: accelNorm,
      brake: brakeNorm,
      speed: Math.abs(racer.speedMps),
      sampleGroundY: sampleActiveWheelBump,
      enabled,
    });
  }

  const tmpWheelContacts = [
    { x: 0, y: 0, z: 0, isRear: false, isFlat: false },
    { x: 0, y: 0, z: 0, isRear: false, isFlat: false },
    { x: 0, y: 0, z: 0, isRear: true, isFlat: false },
    { x: 0, y: 0, z: 0, isRear: true, isFlat: false },
  ];

  function populateWheelContacts(racer) {
    const rig = racer.rig;
    if (rig && typeof rig.getWheelContactPoints === 'function') {
      const res = rig.getWheelContactPoints(tmpWheelContacts);
      if (Array.isArray(res) && res.length >= 4) {
        return res;
      }
    }
    for (let i = 0; i < 4; i += 1) {
      const out = tmpWheelContacts[i];
      const w = rig && rig.wheels ? rig.wheels[i] : null;
      if (w && !w.detached && w.pivot) {
        w.pivot.getWorldPosition(tmpVecA);
        const drop = (w.radius || 0.66) * (i === racer.flatTireIdx ? 0.72 : 0.94);
        out.x = tmpVecA.x - racer.upDir.x * drop;
        out.y = tmpVecA.y - racer.upDir.y * drop;
        out.z = tmpVecA.z - racer.upDir.z * drop;
      } else {
        const off = WHEEL_OFFSETS[i];
        out.x = racer.worldPos.x + racer.rightDir.x * off[0] - racer.forwardDir.x * off[1];
        out.y = racer.worldPos.y + racer.rightDir.y * off[0] - racer.forwardDir.y * off[1];
        out.z = racer.worldPos.z + racer.rightDir.z * off[0] - racer.forwardDir.z * off[1];
      }
      out.isRear = i >= 2;
      out.isFlat = i === racer.flatTireIdx;
    }
    return tmpWheelContacts;
  }

  function emitRacerWheelEffects(racer, dt, roadBank = 0) {
    if (!vfx || !racer || racer.wrecked) return;
    const absKmh = Math.abs(racer.speedKmh);
    const contacts = populateWheelContacts(racer);
    const yawLocal = clamp(-(racer.headingSlip * 0.45 + racer.slipAngle), -0.56, 0.56);
    const cosY = Math.cos(yawLocal);
    const sinY = Math.sin(yawLocal);
    const absSlip = Math.abs(racer.slipAngle);
    const speedNorm = clamp(absKmh / 160, 0, 1.3);
    const slipNorm = clamp(absSlip / 0.30, 0, 1.6);
    const brakeBoost = racer.braking && absKmh > 26 ? 0.88 : 0;
    const throttleBoost = racer.nitroActive ? 0.68 : racer.throttle > 0.72 ? 0.28 : 0;
    const isPlayer = racer.isPlayer;

    for (let i = 0; i < 4; i += 1) {
      const w = racer.rig && racer.rig.wheels ? racer.rig.wheels[i] : null;
      if (w && w.detached) {
        racer.lastSkidValid[i] = 0;
        continue;
      }

      const c = contacts[i];
      if (!c || c.detached || !Number.isFinite(c.x) || !Number.isFinite(c.y) || !Number.isFinite(c.z)) {
        racer.lastSkidValid[i] = 0;
        continue;
      }

      const off = WHEEL_OFFSETS[i];
      const dLat = off[0] * cosY + off[1] * sinY;
      const dS = off[0] * sinY - off[1] * cosY;
      const wheelSurf = getSurfaceTypeAt(wrapS(racer.s + dS), racer.lateral + dLat);

      const compNow = racer.suspension ? racer.suspension.compression[i] : 0.5;
      const compDelta = Math.max(0, compNow - racer.prevWheelComp[i]);
      racer.prevWheelComp[i] = compNow;
      const landingBurst = compDelta > 0.065 ? clamp(compDelta * 6.8, 0, 1.45) : 0;

      const isRear = c.isRear !== undefined ? Boolean(c.isRear) : i >= 2;
      const isFlat = c.isFlat !== undefined ? Boolean(c.isFlat) : i === racer.flatTireIdx;
      const rearBoost = isRear ? 1.25 : 0.82;
      const intensity = clamp(
        (speedNorm * 0.66 + slipNorm * 1.0 + brakeBoost * 0.55 + throttleBoost + landingBurst) *
          rearBoost *
          (isPlayer ? 1.0 : 0.78),
        0.16,
        2.5
      );

      const shouldEmitPlume = absKmh > 14 || landingBurst > 0.35;
      if (shouldEmitPlume) {
        const drySteelCalm =
          wheelSurf === 'steel' &&
          !racer.isDrifting &&
          absSlip < 0.12 &&
          !racer.braking &&
          landingBurst < 0.25;
        const rateMul = drySteelCalm ? 0.22 : wheelSurf === 'wet' ? 1.25 : 1.0;
        const cadence = isPlayer ? 0.048 : 0.135;
        racer.wheelDustAcc[i] +=
          dt * (0.45 + speedNorm * 0.95 + slipNorm * 1.15 + landingBurst * 1.8) * rateMul;

        if (racer.wheelDustAcc[i] >= cadence || landingBurst > 0.55) {
          racer.wheelDustAcc[i] = 0;
          const backKick = Math.max(2.2, Math.abs(racer.speedMps) * 0.26);
          const sideKick = -racer.slipAngle * Math.abs(racer.speedMps) * 0.24 + (off[0] > 0 ? 0.55 : -0.55);
          const pvx =
            -racer.forwardDir.x * backKick + racer.rightDir.x * sideKick;
          const pvy =
            -racer.forwardDir.y * backKick + 0.65 + intensity * 0.65 + landingBurst * 1.2;
          const pvz =
            -racer.forwardDir.z * backKick + racer.rightDir.z * sideKick;

          if (typeof vfx.emitTirePlume === 'function') {
            vfx.emitTirePlume(c.x, c.y, c.z, pvx, pvy, pvz, wheelSurf, intensity);
          } else {
            tmpVecA.set(c.x, c.y, c.z);
            vfx.spawnDirtPlume(tmpVecA, racer.worldVel, intensity);
          }
        }
      }

      const wantsSkid =
        (isRear &&
          (racer.isDrifting ||
            (racer.braking && absKmh > 34) ||
            (isPlayer && absSlip > 0.12 && absKmh > 48) ||
            (isFlat && absKmh > 18))) ||
        (!isRear && isFlat && absKmh > 18);

      if (wantsSkid && typeof vfx.emitSkidMark === 'function') {
        const width = isFlat ? 0.42 : 0.48 + Math.min(0.26, absSlip * 0.58);
        const opacity = clamp(
          (0.32 + absSlip * 1.3 + (racer.braking ? 0.34 : 0) + (isFlat ? 0.28 : 0)) *
            (isPlayer ? 1.0 : 0.68),
          0.26,
          0.86
        );

        if (!racer.lastSkidValid[i]) {
          const velLen = Math.hypot(racer.worldVel.x, racer.worldVel.z);
          const vxDir = velLen > 0.5 ? racer.worldVel.x / velLen : racer.forwardDir.x;
          const vzDir = velLen > 0.5 ? racer.worldVel.z / velLen : racer.forwardDir.z;
          const skidYaw = Math.atan2(-vxDir, -vzDir);
          const skidPitch = Math.atan2(racer.forwardDir.y, Math.hypot(racer.forwardDir.x, racer.forwardDir.z) || 1);
          vfx.emitSkidMark(c.x, c.y, c.z, skidYaw, width, opacity, wheelSurf, 1.05, skidPitch, roadBank);
          racer.lastSkidX[i] = c.x;
          racer.lastSkidY[i] = c.y;
          racer.lastSkidZ[i] = c.z;
          racer.lastSkidValid[i] = 1;
        } else {
          const dx = c.x - racer.lastSkidX[i];
          const dy = c.y - racer.lastSkidY[i];
          const dz = c.z - racer.lastSkidZ[i];
          const segDist = Math.hypot(dx, dy, dz);
          if (segDist > 5.5) {
            racer.lastSkidX[i] = c.x;
            racer.lastSkidY[i] = c.y;
            racer.lastSkidZ[i] = c.z;
          } else if (segDist >= (isPlayer ? 0.68 : 1.05)) {
            const mx = (racer.lastSkidX[i] + c.x) * 0.5;
            const my = (racer.lastSkidY[i] + c.y) * 0.5;
            const mz = (racer.lastSkidZ[i] + c.z) * 0.5;
            const horiz = Math.hypot(dx, dz) || 1;
            const skidYaw = Math.atan2(-dx, -dz);
            const skidPitch = Math.atan2(dy, horiz);
            vfx.emitSkidMark(
              mx,
              my,
              mz,
              skidYaw,
              width,
              opacity,
              wheelSurf,
              Math.min(2.6, segDist * 1.18),
              skidPitch,
              roadBank
            );
            racer.lastSkidX[i] = c.x;
            racer.lastSkidY[i] = c.y;
            racer.lastSkidZ[i] = c.z;
          }
        }
      } else {
        racer.lastSkidValid[i] = 0;
      }
    }
  }

  const sampleA = makeSampleScratch();
  const sampleB = makeSampleScratch();
  const sampleC = makeSampleScratch();
  const basisMat = new THREE.Matrix4();
  const rotMatY = new THREE.Matrix4();
  const rotMatX = new THREE.Matrix4();
  const rotMatZ = new THREE.Matrix4();
  const tmpNegTan = new THREE.Vector3();
  const tmpVecA = new THREE.Vector3();
  const tmpVecB = new THREE.Vector3();
  const tmpVecC = new THREE.Vector3();
  const tmpVecD = new THREE.Vector3();
  const tmpUp = new THREE.Vector3(0, 1, 0);
  const tmpAxis = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpForward = new THREE.Vector3(0, 0, -1);

  let currentMode = MODES.gauntlet;
  let playerRigId = 'red-viper';
  let racers = [];
  let raceTimeMs = 0;
  let gateCrossed = false;
  let rivalsLaunched = false;
  let launchElapsed = 0;
  let runEnded = false;
  let pendingWreckTimer = 0;
  let shakeTrauma = 0;
  let lockedTargetIdx = -1;
  let lockedBarrelIdx = -1;
  let lockedWorldPos = new THREE.Vector3();
  let hitMarkerTimer = 0;
  let lastZoneId = 'jaw-gate';
  let lastLap = 1;
  let hazardProximity = 0;
  let simTime = 0;

  function emitCallout(text, kind = '', duration = 1.6) {
    if (typeof onCallout === 'function') {
      onCallout(text, kind, duration);
    }
  }

  function emitHaptic(pattern) {
    if (typeof onHaptic === 'function') {
      onHaptic(pattern);
    }
  }

  function addShake(amount) {
    shakeTrauma = Math.min(1.0, shakeTrauma + amount);
  }

  function createRacerState(rigId, isPlayer, slotIndex) {
    const spec = WAR_RIG_BY_ID[rigId] || WAR_RIGS[0];
    const rig = rigPool.get(spec.id);
    const arch = AI_ARCHETYPES[spec.id] || AI_ARCHETYPES.kostolom;
    return {
      idx: slotIndex,
      id: spec.id,
      name: spec.name,
      callsign: spec.callsign,
      accentCss: spec.accentCss,
      accentHex: spec.accentHex,
      spec,
      rig,
      isPlayer,
      arch,
      totalProgress: isPlayer ? PLAYER_START_PROGRESS : START_GRID_AI[slotIndex - 1].progress,
      maxProgress: isPlayer ? PLAYER_START_PROGRESS : START_GRID_AI[slotIndex - 1].progress,
      s: wrapS(isPlayer ? PLAYER_START_PROGRESS : START_GRID_AI[slotIndex - 1].progress),
      lateral: isPlayer ? PLAYER_START_LATERAL : START_GRID_AI[slotIndex - 1].lateral,
      targetLateral: isPlayer ? PLAYER_START_LATERAL : START_GRID_AI[slotIndex - 1].lateral,
      speedMps: 0,
      speedKmh: 0,
      maxSpeedKmh: 0,
      latVel: 0,
      headingSlip: 0,
      slipAngle: 0,
      slipVel: 0,
      isDrifting: false,
      driftCharge: 0,
      driftCalloutCd: 0,
      forcedDriftTimer: 0,
      forcedDriftDir: 1,
      surfaceType: 'dirt',
      suspension: createRacerSuspension(isPlayer),
      suspensionActive: isPlayer,
      wheelDustAcc: new Float32Array(4),
      prevWheelComp: new Float32Array([0.5, 0.5, 0.5, 0.5]),
      lastSkidX: new Float32Array(4),
      lastSkidY: new Float32Array(4),
      lastSkidZ: new Float32Array(4),
      lastSkidValid: new Uint8Array(4),
      pitch: 0,
      roll: 0,
      yOffset: 0,
      vy: 0,
      steerSmooth: 0,
      throttle: 0,
      braking: false,
      reversing: false,
      reverseHoldTimer: 0,
      nitro: 100,
      nitroActive: false,
      hull: spec.maxHull,
      maxHull: spec.maxHull,
      hullPct: 100,
      flatTireIdx: -1,
      engineGuardLoose: false,
      tailDetached: false,
      guardDetached: false,
      ramDetached: false,
      roofDetached: false,
      repairCooldown: 0,
      gunHeat: 0,
      gunOverheated: false,
      gunFireAcc: 0,
      gunBarrelIdx: 0,
      gunFiring: false,
      rocketCharges: ROCKET_MAX_CHARGES,
      rocketRechargeTimer: 0,
      rocketFireCd: 0,
      rocketPodIdx: 0,
      invulnTimer: 0,
      trapCd: 0,
      wallImpactCd: 0,
      bumpDmgCd: 0,
      dustAcc: 0,
      flatSparkAcc: 0,
      wrecked: false,
      respawnTimer: 0,
      lastHitByPlayerTimer: 0,
      aiLaunchDelay: isPlayer ? 0 : 0.02 + (slotIndex - 1) * 0.025,
      aiLaneTimer: 0.9 + slotIndex * 0.35,
      aiGunBurstTimer: 0,
      aiGunCd: 1.8 + slotIndex * 0.45,
      aiRocketCd: 7.5 + slotIndex * 1.4,
      aiNitroTimer: 0,
      aiNitroCd: 4.5 + slotIndex * 0.8,
      aiSuspRoll: 0,
      aiSuspPitch: 0,
      position: slotIndex + 1,
      kos: 0,
      score: 0,
      worldPos: new THREE.Vector3(),
      worldVel: new THREE.Vector3(),
      forwardDir: new THREE.Vector3(0, 0, -1),
      rightDir: new THREE.Vector3(1, 0, 0),
      upDir: new THREE.Vector3(0, 1, 0),
    };
  }

  function syncRacerTransform(racer, dt, useSuspension = false) {
    track.sampleAtS(racer.s, sampleA);
    racer.worldPos
      .copy(sampleA.pos)
      .addScaledVector(sampleA.right, racer.lateral)
      .addScaledVector(sampleA.up, racer.yOffset);

    tmpNegTan.copy(sampleA.tangent).negate();
    basisMat.makeBasis(sampleA.right, sampleA.up, tmpNegTan);
    const visualYawSlip = clamp(-(racer.headingSlip * 0.45 + racer.slipAngle), -0.56, 0.56);
    if (Math.abs(visualYawSlip) > 0.0002) {
      rotMatY.makeRotationY(visualYawSlip);
      basisMat.multiply(rotMatY);
    }
    if (Math.abs(racer.pitch) > 0.0002) {
      rotMatX.makeRotationX(racer.pitch);
      basisMat.multiply(rotMatX);
    }
    if (Math.abs(racer.roll) > 0.0002) {
      rotMatZ.makeRotationZ(racer.roll);
      basisMat.multiply(rotMatZ);
    }

    racer.rig.root.position.copy(racer.worldPos);
    racer.rig.root.quaternion.setFromRotationMatrix(basisMat);

    racer.forwardDir.copy(sampleA.tangent);
    racer.rightDir.copy(sampleA.right);
    racer.upDir.copy(sampleA.up);
    racer.worldVel
      .copy(sampleA.tangent)
      .multiplyScalar(racer.speedMps)
      .addScaledVector(sampleA.right, racer.latVel);
    racer.worldVel.y += racer.vy;

    let suspRoll = racer.aiSuspRoll;
    let suspPitch = racer.aiSuspPitch;
    let suspHeave = 0;
    let wheelBounces = null;

    if (useSuspension && racer.suspension) {
      suspRoll = racer.suspension.roll;
      suspPitch = racer.suspension.pitch;
      suspHeave = racer.suspension.heave;
      wheelBounces = racer.suspension.wheelBounces;
    }

    const visualSteerAngle = clamp(
      -racer.steerSmooth * 0.46 + (racer.isDrifting ? racer.slipAngle * 0.42 : 0),
      -0.54,
      0.54
    );

    racer.rig.applyState({
      dt,
      speedKmh: racer.speedKmh,
      steerAngle: visualSteerAngle,
      throttle: racer.throttle,
      braking: racer.braking,
      nitro: racer.nitroActive,
      firing: racer.gunFiring,
      hullPct: racer.hullPct,
      flatTireIdx: racer.flatTireIdx,
      suspRoll,
      suspPitch,
      suspHeave,
      engineGuardLoose: racer.engineGuardLoose,
      wheelBounces,
      wheelTravel: wheelBounces,
      slipAngle: racer.slipAngle,
      airHeight: racer.yOffset,
      rootPitch: racer.pitch,
      rootRoll: racer.roll,
    });
    racer.rig.root.updateMatrixWorld(true);
  }

  function spawnDebrisPiece(kind, worldPos, worldQuat, initVel, accentHex) {
    let slot = null;
    for (let i = 0; i < MAX_DEBRIS; i += 1) {
      const idx = (debrisCursor + i) % MAX_DEBRIS;
      if (!debrisPool[idx].active) {
        slot = debrisPool[idx];
        debrisCursor = (idx + 1) % MAX_DEBRIS;
        break;
      }
    }
    if (!slot) {
      slot = debrisPool[debrisCursor];
      debrisCursor = (debrisCursor + 1) % MAX_DEBRIS;
      releaseDebrisSlot(slot);
    }

    const mesh = acquireDebrisMesh(kind, accentHex);
    slot.active = true;
    slot.mesh = mesh;
    slot.kind = kind;
    slot.pos.copy(worldPos);
    slot.vel.copy(initVel);
    slot.quat.copy(worldQuat);
    slot.angVel.set(
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 12,
      (Math.random() - 0.5) * 14
    );
    slot.radius = kind === 'wheel' ? 0.66 : kind === 'barrel' ? 0.48 : 0.34;
    slot.life = 0;
    slot.maxLife = kind === 'wheel' ? 7.8 : 5.8 + Math.random() * 1.8;
    slot.hintS = racers[0] ? racers[0].s : 0;
    slot.bounces = 0;

    mesh.position.copy(slot.pos);
    mesh.quaternion.copy(slot.quat);
    mesh.scale.setScalar(1);
    mesh.visible = debrisVisible;
  }

  function detachRigPartToDebris(racer, partKey, impulseScale = 1.0) {
    const detached = racer.rig.detachPart(partKey);
    if (!detached) return false;
    const kickSide = (Math.random() - 0.5) * 14 * impulseScale;
    const kickUp = (6.5 + Math.random() * 8.5) * impulseScale;
    const kickFwd = racer.speedMps * 0.55 + (Math.random() - 0.35) * 10 * impulseScale;
    tmpVecA
      .copy(racer.forwardDir)
      .multiplyScalar(kickFwd)
      .addScaledVector(racer.rightDir, kickSide);
    tmpVecA.y += kickUp;
    spawnDebrisPiece(
      detached.debrisKind,
      detached.worldPos,
      detached.worldQuat,
      tmpVecA,
      detached.accentHex
    );
    return true;
  }

  function updateDebrisPool(dt) {
    for (let i = 0; i < MAX_DEBRIS; i += 1) {
      const slot = debrisPool[i];
      if (!slot.active) continue;
      slot.life += dt;
      if (slot.life >= slot.maxLife) {
        releaseDebrisSlot(slot);
        continue;
      }

      slot.vel.y -= 24.0 * dt;
      slot.pos.addScaledVector(slot.vel, dt);

      const angSpeed = slot.angVel.length();
      if (angSpeed > 0.001) {
        tmpAxis.copy(slot.angVel).multiplyScalar(1 / angSpeed);
        tmpQuat.setFromAxisAngle(tmpAxis, angSpeed * dt);
        slot.quat.premultiply(tmpQuat).normalize();
      }

      const proj = track.worldToTrack(slot.pos.x, slot.pos.z, slot.hintS);
      slot.hintS = proj.s;
      const groundY = proj.distSq < 1800 ? proj.y : proj.y - 4.0;
      const floorY = groundY + slot.radius;

      if (slot.pos.y < floorY) {
        const impactVy = -slot.vel.y;
        slot.pos.y = floorY;
        const rest = slot.kind === 'wheel' ? 0.56 : 0.38;
        if (impactVy > 1.4) {
          slot.vel.y = impactVy * rest;
          slot.bounces += 1;
          if (impactVy > 3.8 && slot.bounces <= 3 && vfx) {
            vfx.spawnSparks(slot.pos, tmpUp, slot.kind === 'wheel' ? 5 : 9);
          }
        } else {
          slot.vel.y = 0;
        }
        const drag = slot.kind === 'wheel' ? 0.94 : 0.72;
        slot.vel.x *= drag;
        slot.vel.z *= drag;
        if (slot.kind === 'wheel') {
          slot.angVel.x *= 0.95;
          slot.angVel.y *= 0.88;
          slot.angVel.z *= 0.95;
        } else {
          slot.angVel.multiplyScalar(0.76);
        }
      }

      const remain = slot.maxLife - slot.life;
      const sc = remain < 0.75 ? Math.max(0.01, remain / 0.75) : 1.0;
      slot.mesh.position.copy(slot.pos);
      slot.mesh.quaternion.copy(slot.quat);
      slot.mesh.scale.setScalar(sc);
      slot.mesh.visible = debrisVisible;
    }
  }

  function clearDebrisAndRockets() {
    for (let i = 0; i < MAX_DEBRIS; i += 1) {
      if (debrisPool[i].active) releaseDebrisSlot(debrisPool[i]);
    }
    for (let i = 0; i < MAX_ROCKETS; i += 1) {
      rocketPool[i].active = false;
      rocketPool[i].visual.group.visible = false;
    }
  }

  function calcDistanceFactor(pos) {
    const p = racers[0];
    if (!p) return 1.0;
    const dist = p.worldPos.distanceTo(pos);
    return clamp(1.25 - dist / 95, 0.14, 1.25);
  }

  function triggerFlatTire(racer, forcedWheelIdx = -1) {
    if (!racer || racer.wrecked || racer.flatTireIdx >= 0) return false;
    const idx =
      forcedWheelIdx >= 0 && forcedWheelIdx <= 3
        ? forcedWheelIdx
        : Math.floor(Math.random() * 4);
    racer.flatTireIdx = idx;
    if (racer.isPlayer) {
      if (audio) audio.playTirePop();
      emitHaptic([24, 30, 34]);
      emitCallout('FLAT TIRE! PRESS T TO REPAIR', 'warn', 2.2);
      addShake(0.32);
    }
    return true;
  }

  function wreckRacer(target, attacker) {
    if (!target || target.wrecked) return;
    target.wrecked = true;
    target.hull = 0;
    target.hullPct = 0;
    target.nitroActive = false;
    target.gunFiring = false;
    target.isDrifting = false;
    target.forcedDriftTimer = 0;
    target.lastSkidValid.fill(0);
    target.respawnTimer = currentMode.respawnAi ? 6.0 : Infinity;

    const distF = calcDistanceFactor(target.worldPos);
    if (vfx) {
      vfx.spawnExplosion(target.worldPos, target.isPlayer ? 2.1 : 1.85);
    }
    if (audio) {
      audio.playExplosion(distF);
    }

    const wheelIndices = [0, 1, 2, 3];
    for (let i = wheelIndices.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = wheelIndices[i];
      wheelIndices[i] = wheelIndices[j];
      wheelIndices[j] = t;
    }
    const wheelsToLaunch = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < wheelsToLaunch; i += 1) {
      detachRigPartToDebris(target, `wheel-${wheelIndices[i]}`, 1.35);
    }
    for (const partKey of ['tailWing', 'frontRam', 'engineGuard', 'roofProp']) {
      detachRigPartToDebris(target, partKey, 1.25);
    }
    for (let s = 0; s < 3; s += 1) {
      tmpVecA.set(
        (Math.random() - 0.5) * 18,
        8 + Math.random() * 10,
        (Math.random() - 0.5) * 18
      );
      tmpQuat.setFromEuler(
        new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)
      );
      spawnDebrisPiece('scrap', target.worldPos, tmpQuat, tmpVecA, target.accentHex);
    }

    target.vy = 5.2;
    target.latVel += (Math.random() > 0.5 ? 1 : -1) * 6.5;

    const player = racers[0];
    if (target.isPlayer) {
      addShake(0.95);
      if (audio) audio.playWreck();
      emitHaptic([60, 40, 80]);
      emitCallout('WAR-RIG WRECKED!', 'warn', 2.4);
      pendingWreckTimer = 0.95;
    } else {
      const playerCredit =
        (attacker && attacker.isPlayer) || target.lastHitByPlayerTimer > 0;
      if (playerCredit && player) {
        player.kos += 1;
        player.score += 1000;
        player.nitro = Math.min(100, player.nitro + 36);
        if (player.rocketCharges < ROCKET_MAX_CHARGES) {
          player.rocketCharges += 1;
          if (player.rocketCharges >= ROCKET_MAX_CHARGES) {
            player.rocketRechargeTimer = 0;
          }
        }
        if (audio) audio.playKoSting();
        addShake(0.58 * distF);
        emitHaptic([32, 24, 52]);
        emitCallout(`WRECKED / ${target.callsign}  ·  +NITRO`, 'ko', 2.1);
      } else {
        addShake(0.35 * distF);
        emitCallout(`${target.callsign} WRECKED`, 'warn', 1.4);
      }
    }
  }

  function applyDamage(target, amount, opts = {}) {
    if (!target || target.wrecked || amount <= 0) return;
    if (target.isPlayer && target.invulnTimer > 0 && !opts.ignoreInvuln) return;

    const attacker = opts.attacker || null;
    if (attacker && attacker.isPlayer && !target.isPlayer) {
      target.lastHitByPlayerTimer = 5.5;
      attacker.score += Math.round(amount * 4);
    }

    const prevHullPct = target.hullPct;
    target.hull = Math.max(0, target.hull - amount);
    target.hullPct = (target.hull / target.maxHull) * 100;

    if (
      opts.fromRear &&
      !target.tailDetached &&
      target.hullPct < 74 &&
      amount >= 6
    ) {
      target.tailDetached = true;
      if (detachRigPartToDebris(target, 'tailWing', 1.1)) {
        if (attacker && attacker.isPlayer && !target.isPlayer) {
          attacker.score += 250;
          emitCallout('ENEMY TAIL DESTROYED', 'ko', 1.5);
        }
      }
    }

    if (!target.engineGuardLoose && target.hullPct < 62 && (opts.heavy || amount >= 16)) {
      target.engineGuardLoose = true;
      if (target.isPlayer) {
        emitCallout('ENGINE GUARD LOOSE', 'warn', 1.6);
      }
    } else if (
      target.engineGuardLoose &&
      !target.guardDetached &&
      target.hullPct < 34 &&
      opts.heavy
    ) {
      target.guardDetached = true;
      detachRigPartToDebris(target, 'engineGuard', 1.15);
    }

    if (!target.ramDetached && target.hullPct < 42 && opts.heavy && Math.random() < 0.5) {
      target.ramDetached = true;
      detachRigPartToDebris(target, 'frontRam', 1.1);
    }

    if (
      target.flatTireIdx < 0 &&
      (target.hullPct < 45 || (opts.heavy && amount >= 22 && prevHullPct > 45))
    ) {
      if (target.isPlayer || Math.random() < 0.45) {
        triggerFlatTire(target);
      }
    }

    if (target.hull <= 0) {
      wreckRacer(target, attacker);
    }
  }

  function detonateExplosion(pos, radius, maxDamage, ownerRacer, scale = 1.65) {
    const distF = calcDistanceFactor(pos);
    if (vfx) vfx.spawnExplosion(pos, scale);
    if (audio) audio.playExplosion(distF);
    addShake(0.68 * distF);
    if (distF > 0.45) emitHaptic([28, 20, 42]);

    for (let i = 0; i < racers.length; i += 1) {
      const r = racers[i];
      if (r.wrecked) continue;
      if (ownerRacer && r === ownerRacer && !scale) continue;
      const dist = r.worldPos.distanceTo(pos);
      if (dist > radius) continue;
      const falloff = clamp(1 - dist / radius, 0.2, 1.0);
      const selfScale = ownerRacer && r === ownerRacer ? 0.35 : 1.0;
      const dmg = maxDamage * falloff * selfScale;

      tmpVecB.subVectors(r.worldPos, pos);
      const latPush = tmpVecB.dot(r.rightDir);
      const pushDir = Math.abs(latPush) > 0.2 ? Math.sign(latPush) : r.lateral >= 0 ? -1 : 1;
      r.latVel += pushDir * 11.5 * falloff;
      r.vy = Math.max(r.vy, 4.6 * falloff);
      r.speedMps = Math.max(0, r.speedMps * (1 - 0.22 * falloff));
      if (r.suspension) {
        r.suspension.applyImpulse(2.4 * falloff, -1.2 * falloff, pushDir * 1.4 * falloff);
      }

      applyDamage(r, dmg, {
        attacker: ownerRacer,
        heavy: true,
        fromRear: ownerRacer ? ownerRacer.totalProgress < r.totalProgress : false,
      });
    }

    for (let i = 0; i < track.barrels.length; i += 1) {
      const b = track.barrels[i];
      if (!b.alive) continue;
      if (b.pos.distanceTo(pos) < radius * 0.92) {
        detonateBarrel(b, ownerRacer, true);
      }
    }
  }

  function detonateBarrel(barrel, ownerRacer, isChain = false) {
    if (!barrel || !barrel.explode()) return false;
    for (let i = 0; i < 2; i += 1) {
      tmpVecC.set(
        (Math.random() - 0.5) * 14,
        7.5 + Math.random() * 8.0,
        (Math.random() - 0.5) * 14
      );
      tmpQuat.setFromEuler(
        new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6)
      );
      spawnDebrisPiece(i === 0 ? 'barrel' : 'scrap', barrel.pos, tmpQuat, tmpVecC, 0xdc2626);
    }
    if (ownerRacer && ownerRacer.isPlayer) {
      ownerRacer.score += isChain ? 300 : 200;
      if (!isChain) emitCallout('FUEL BARREL DETONATED!', 'ko', 1.3);
    }
    detonateExplosion(barrel.pos, 10.5, 42, ownerRacer, 1.5);
    return true;
  }

  function updateTargetLock() {
    const player = racers[0];
    lockedTargetIdx = -1;
    lockedBarrelIdx = -1;
    if (!player || player.wrecked) return;

    let bestScore = Infinity;
    for (let i = 1; i < racers.length; i += 1) {
      const r = racers[i];
      if (r.wrecked) continue;
      const ds = signedDeltaS(r.s, player.s);
      if (ds < 4 || ds > 92) continue;
      const dLat = Math.abs(r.lateral - player.lateral);
      const maxCone = 3.2 + ds * 0.068;
      if (dLat > maxCone) continue;
      const score = ds * 0.35 + dLat * 7.5;
      if (score < bestScore) {
        bestScore = score;
        lockedTargetIdx = i;
        lockedWorldPos.copy(r.worldPos);
        lockedWorldPos.y += 1.05;
      }
    }

    if (lockedTargetIdx < 0) {
      for (let i = 0; i < track.barrels.length; i += 1) {
        const b = track.barrels[i];
        if (!b.alive) continue;
        const ds = signedDeltaS(b.s, player.s);
        if (ds < 5 || ds > 72) continue;
        const dLat = Math.abs(b.lateral - player.lateral);
        if (dLat > 3.6 + ds * 0.04) continue;
        const score = ds * 0.4 + dLat * 9.0;
        if (score < bestScore) {
          bestScore = score;
          lockedBarrelIdx = i;
          lockedWorldPos.copy(b.pos);
          lockedWorldPos.y += 0.7;
        }
      }
    }
  }

  function fireMachineGunRound(shooter, aimTargetRacer = null, aimBarrel = null) {
    const bIdx = shooter.gunBarrelIdx & 1;
    shooter.gunBarrelIdx = bIdx ^ 1;
    const localMuzzle = shooter.rig.muzzlePoints[bIdx];
    tmpVecA.copy(localMuzzle);
    shooter.rig.chassisGroup.localToWorld(tmpVecA);

    tmpVecB.copy(shooter.forwardDir);
    let hitDist = 86.0;
    let directRacer = null;
    let directBarrel = null;

    if (aimTargetRacer && !aimTargetRacer.wrecked) {
      tmpVecC.copy(aimTargetRacer.worldPos);
      tmpVecC.y += 1.0;
      tmpVecC.addScaledVector(aimTargetRacer.worldVel, 0.06);
      tmpVecB.subVectors(tmpVecC, tmpVecA).normalize();
    } else if (aimBarrel && aimBarrel.alive) {
      tmpVecC.copy(aimBarrel.pos);
      tmpVecC.y += 0.7;
      tmpVecB.subVectors(tmpVecC, tmpVecA).normalize();
    }

    const spread = shooter.isPlayer ? 0.015 : 0.042;
    tmpVecB.x += (Math.random() - 0.5) * spread;
    tmpVecB.y += (Math.random() - 0.5) * spread * 0.45;
    tmpVecB.z += (Math.random() - 0.5) * spread;
    tmpVecB.normalize();

    for (let i = 0; i < racers.length; i += 1) {
      const other = racers[i];
      if (other === shooter || other.wrecked) continue;
      tmpVecC.copy(other.worldPos);
      tmpVecC.y += 1.0;
      tmpVecD.subVectors(tmpVecC, tmpVecA);
      const proj = tmpVecD.dot(tmpVecB);
      if (proj < 1.5 || proj > hitDist) continue;
      tmpVecD.addScaledVector(tmpVecB, -proj);
      const hitRad = shooter.isPlayer ? 2.25 : 1.55;
      if (tmpVecD.lengthSq() <= hitRad * hitRad) {
        hitDist = proj;
        directRacer = other;
        directBarrel = null;
      }
    }

    for (let i = 0; i < track.barrels.length; i += 1) {
      const b = track.barrels[i];
      if (!b.alive) continue;
      tmpVecC.copy(b.pos);
      tmpVecC.y += 0.7;
      tmpVecD.subVectors(tmpVecC, tmpVecA);
      const proj = tmpVecD.dot(tmpVecB);
      if (proj < 1.5 || proj > hitDist) continue;
      tmpVecD.addScaledVector(tmpVecB, -proj);
      if (tmpVecD.lengthSq() <= 1.65 * 1.65) {
        hitDist = proj;
        directBarrel = b;
        directRacer = null;
      }
    }

    tmpVecC.copy(tmpVecA).addScaledVector(tmpVecB, hitDist);
    if (vfx) {
      vfx.spawnMuzzleFlash(tmpVecA, tmpVecB);
      vfx.spawnTracer(tmpVecA, tmpVecC, shooter.isPlayer ? 0xffd25a : 0xff7b36);
      if (shooter.isPlayer) {
        tmpVecD.copy(shooter.rightDir).multiplyScalar(bIdx === 0 ? -1 : 1);
        vfx.spawnShellCasing(tmpVecA, tmpVecD, shooter.worldVel);
      }
    }
    if (shooter.isPlayer && audio) {
      audio.playGunshot();
    }
    if (shooter.suspension && shooter.suspensionActive) {
      shooter.suspension.applyImpulse(-0.035, 0.055, (bIdx === 0 ? 1 : -1) * 0.035);
    }

    if (directRacer) {
      const fpScale = shooter.spec.stats.firepower / 88;
      const dmg = shooter.isPlayer ? 8.6 * fpScale : 2.8;
      if (vfx) {
        tmpVecD.copy(tmpVecB).negate();
        vfx.spawnSparks(tmpVecC, tmpVecD, shooter.isPlayer ? 9 : 5);
      }
      if (shooter.isPlayer) {
        hitMarkerTimer = 0.14;
      }
      applyDamage(directRacer, dmg, {
        attacker: shooter,
        fromRear: shooter.totalProgress < directRacer.totalProgress,
        heavy: false,
      });
    } else if (directBarrel) {
      if (shooter.isPlayer) hitMarkerTimer = 0.18;
      detonateBarrel(directBarrel, shooter, false);
    }
  }

  function launchRocket(shooter, targetIdx = -1) {
    if (!shooter || shooter.wrecked) return false;
    if (shooter.isPlayer) {
      if (shooter.rocketCharges <= 0 || shooter.rocketFireCd > 0) return false;
      shooter.rocketCharges -= 1;
      shooter.rocketFireCd = 0.42;
      if (shooter.rocketRechargeTimer <= 0) {
        shooter.rocketRechargeTimer = ROCKET_RECHARGE_SEC;
      }
    }

    let slot = null;
    for (let i = 0; i < MAX_ROCKETS; i += 1) {
      if (!rocketPool[i].active) {
        slot = rocketPool[i];
        break;
      }
    }
    if (!slot) slot = rocketPool[0];

    const pIdx = shooter.rocketPodIdx & 1;
    shooter.rocketPodIdx = pIdx ^ 1;
    const localPod = shooter.rig.rocketPoints[pIdx];
    slot.pos.copy(localPod);
    shooter.rig.chassisGroup.localToWorld(slot.pos);

    slot.dir.copy(shooter.forwardDir);
    if (targetIdx >= 0 && racers[targetIdx] && !racers[targetIdx].wrecked) {
      tmpVecA.copy(racers[targetIdx].worldPos);
      tmpVecA.y += 1.05;
      slot.dir.subVectors(tmpVecA, slot.pos).normalize();
    } else if (shooter.isPlayer && lockedBarrelIdx >= 0 && track.barrels[lockedBarrelIdx]?.alive) {
      tmpVecA.copy(track.barrels[lockedBarrelIdx].pos);
      tmpVecA.y += 0.7;
      slot.dir.subVectors(tmpVecA, slot.pos).normalize();
    }

    const launchSpd = Math.max(84, shooter.speedMps + 44);
    slot.vel.copy(slot.dir).multiplyScalar(launchSpd);
    slot.active = true;
    slot.ownerIdx = shooter.idx;
    slot.targetIdx = targetIdx;
    slot.life = 0;
    slot.maxLife = 1.75;
    slot.hintS = shooter.s;
    slot.trailAcc = 0;

    slot.visual.group.position.copy(slot.pos);
    tmpQuat.setFromUnitVectors(tmpForward, slot.dir);
    slot.visual.group.quaternion.copy(tmpQuat);
    slot.visual.group.visible = true;

    if (vfx) vfx.spawnMuzzleFlash(slot.pos, slot.dir);
    if (audio && (shooter.isPlayer || calcDistanceFactor(slot.pos) > 0.35)) {
      audio.playRocketLaunch();
    }
    if (shooter.suspension && shooter.suspensionActive) {
      shooter.suspension.applyImpulse(-0.18, 0.36, (pIdx === 0 ? 1 : -1) * 0.08);
    }
    if (shooter.isPlayer) {
      addShake(0.24);
      emitHaptic(22);
    }
    return true;
  }

  function updateRockets(dt) {
    for (let i = 0; i < MAX_ROCKETS; i += 1) {
      const r = rocketPool[i];
      if (!r.active) continue;
      r.life += dt;
      const owner = racers[r.ownerIdx] || null;

      if (r.targetIdx >= 0 && racers[r.targetIdx] && !racers[r.targetIdx].wrecked) {
        const tgt = racers[r.targetIdx];
        tmpVecA.copy(tgt.worldPos);
        tmpVecA.y += 1.05;
        tmpVecB.subVectors(tmpVecA, r.pos);
        if (tmpVecB.lengthSq() > 1.0) {
          tmpVecB.normalize();
          const spd = r.vel.length();
          r.dir.lerp(tmpVecB, Math.min(1, dt * 5.2)).normalize();
          r.vel.copy(r.dir).multiplyScalar(spd);
        }
      }

      r.pos.addScaledVector(r.vel, dt);
      r.visual.group.position.copy(r.pos);
      tmpQuat.setFromUnitVectors(tmpForward, r.dir);
      r.visual.group.quaternion.copy(tmpQuat);
      r.visual.flame.scale.setScalar(0.85 + Math.random() * 0.45);

      r.trailAcc += dt;
      if (r.trailAcc >= 0.022 && vfx) {
        r.trailAcc = 0;
        vfx.spawnRocketTrail(r.pos);
      }

      let exploded = r.life >= r.maxLife;
      if (!exploded) {
        for (let k = 0; k < racers.length; k += 1) {
          const cand = racers[k];
          if (cand.wrecked || k === r.ownerIdx) continue;
          const dx = cand.worldPos.x - r.pos.x;
          const dy = cand.worldPos.y + 1.0 - r.pos.y;
          const dz = cand.worldPos.z - r.pos.z;
          if (dx * dx + dy * dy + dz * dz < 3.0 * 3.0) {
            exploded = true;
            if (owner && owner.isPlayer) hitMarkerTimer = 0.24;
            break;
          }
        }
      }

      if (!exploded) {
        for (let b = 0; b < track.barrels.length; b += 1) {
          const bar = track.barrels[b];
          if (!bar.alive) continue;
          if (bar.pos.distanceToSquared(r.pos) < 2.6 * 2.6) {
            detonateBarrel(bar, owner, false);
            exploded = true;
            break;
          }
        }
      }

      if (!exploded) {
        const proj = track.worldToTrack(r.pos.x, r.pos.z, r.hintS);
        r.hintS = proj.s;
        if (r.pos.y <= proj.y + 0.25) {
          exploded = true;
        }
      }

      if (exploded) {
        r.active = false;
        r.visual.group.visible = false;
        detonateExplosion(r.pos, 11.8, owner && owner.isPlayer ? 70 : 28, owner, 1.75);
      }
    }
  }

  function triggerRepair() {
    const player = racers[0];
    if (!player || player.wrecked || runEnded) return false;
    if (player.repairCooldown > 0) return false;

    const needsRepair =
      player.hull < player.maxHull - 0.5 ||
      player.flatTireIdx >= 0 ||
      player.engineGuardLoose ||
      player.tailDetached ||
      player.guardDetached ||
      player.ramDetached;

    if (!needsRepair) {
      emitCallout('HULL 100% — SYSTEMS NOMINAL', 'repair', 1.1);
      return false;
    }

    player.hull = Math.min(player.maxHull, player.hull + player.maxHull * 0.4);
    player.hullPct = (player.hull / player.maxHull) * 100;
    player.flatTireIdx = -1;
    player.engineGuardLoose = false;
    player.tailDetached = false;
    player.guardDetached = false;
    player.ramDetached = false;
    player.roofDetached = false;
    player.rig.restoreAllParts();
    player.repairCooldown = REPAIR_COOLDOWN_SEC;

    if (vfx) vfx.spawnRepairPulse(player.worldPos);
    if (audio) audio.playRepair();
    emitHaptic([18, 22, 34]);
    emitCallout('FIELD REPAIR +40% HULL · TIRES SEALED', 'repair', 1.8);
    return true;
  }

  function estimateCurvature(s) {
    track.sampleAtS(s - 6, sampleB);
    track.sampleAtS(s + 6, sampleC);
    const dtx = sampleC.tangent.x - sampleB.tangent.x;
    const dtz = sampleC.tangent.z - sampleB.tangent.z;
    return (dtx * sampleB.right.x + dtz * sampleB.right.z) / 12.0;
  }

  function checkTrapsBarrelsPickups(racer, dt) {
    if (racer.trapCd > 0) racer.trapCd = Math.max(0, racer.trapCd - dt);

    if (!racer.wrecked && racer.trapCd <= 0) {
      for (let t = 0; t < track.traps.length; t += 1) {
        const trap = track.traps[t];
        if (trap.checkHit(racer.s, racer.lateral, 1.42)) {
          racer.trapCd = 0.9;
          const pushDir = trap.side === 'left' ? 1 : -1;
          racer.latVel = pushDir * 12.5;
          racer.lateral = clamp(racer.lateral + pushDir * 1.2, -LANE_LIMIT, LANE_LIMIT);
          racer.speedMps *= 0.58;
          racer.vy = 4.2;
          const distF = calcDistanceFactor(racer.worldPos);
          if (vfx) {
            tmpVecA.copy(racer.rightDir).multiplyScalar(pushDir);
            vfx.spawnSparks(racer.worldPos, tmpVecA, 22);
          }
          if (audio && (racer.isPlayer || distF > 0.35)) {
            audio.playMetalImpact(1.4 * distF);
          }
          if (racer.suspension) {
            racer.suspension.applyImpulse(2.6, -1.3, pushDir * 1.6);
          }
          if (racer.isPlayer) {
            addShake(0.65);
            emitHaptic([45, 25, 45]);
            emitCallout(`${trap.label} IMPACT!`, 'warn', 1.6);
          }
          const dmg = trap.id === 'rockfall-zone' ? 24 : 30;
          applyDamage(racer, dmg, { heavy: true, ignoreInvuln: true });
          break;
        }
      }
    }

    if (!racer.wrecked) {
      for (let b = 0; b < track.barrels.length; b += 1) {
        const bar = track.barrels[b];
        if (!bar.alive) continue;
        const ds = Math.abs(signedDeltaS(racer.s, bar.s));
        if (ds < 2.1 && Math.abs(racer.lateral - bar.lateral) < 1.85) {
          if (racer.isPlayer || racer.lastHitByPlayerTimer > 0 || Math.abs(racer.latVel) > 6.0) {
            detonateBarrel(bar, racer.isPlayer ? racer : racers[0], false);
          }
        }
      }

      for (let n = 0; n < track.nitroPickups.length; n += 1) {
        const pick = track.nitroPickups[n];
        if (pick.cooldown > 0) continue;
        const ds = Math.abs(signedDeltaS(racer.s, pick.s));
        if (ds < 2.6 && Math.abs(racer.lateral - pick.lateral) < 2.25) {
          if (pick.collect(10)) {
            racer.nitro = Math.min(100, racer.nitro + 34);
            if (racer.isPlayer) {
              racer.score += 150;
              if (vfx) vfx.spawnShockwave(pick.pos, 0x38bdf8);
              emitHaptic(14);
              emitCallout('+ NITRO CHARGE', 'nitro', 1.15);
            }
          }
        }
      }
    }
  }

  function stepPlayer(player, dt, input) {
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    if (player.repairCooldown > 0) player.repairCooldown = Math.max(0, player.repairCooldown - dt);
    if (player.rocketFireCd > 0) player.rocketFireCd = Math.max(0, player.rocketFireCd - dt);
    if (player.wallImpactCd > 0) player.wallImpactCd = Math.max(0, player.wallImpactCd - dt);
    if (player.bumpDmgCd > 0) player.bumpDmgCd = Math.max(0, player.bumpDmgCd - dt);

    if (player.rocketCharges < ROCKET_MAX_CHARGES) {
      player.rocketRechargeTimer -= dt;
      if (player.rocketRechargeTimer <= 0) {
        player.rocketCharges += 1;
        player.rocketRechargeTimer =
          player.rocketCharges < ROCKET_MAX_CHARGES ? ROCKET_RECHARGE_SEC : 0;
      }
    }

    if (player.wrecked) {
      player.speedMps *= Math.exp(-dt * 2.4);
      player.speedKmh = player.speedMps * 3.6;
      player.latVel *= Math.exp(-dt * 3.0);
      player.totalProgress += player.speedMps * dt;
      player.s = wrapS(player.totalProgress);
      player.lateral = clamp(player.lateral + player.latVel * dt, -LANE_LIMIT, LANE_LIMIT);
      if (player.yOffset > 0 || player.vy !== 0) {
        player.vy -= 24 * dt;
        player.yOffset += player.vy * dt;
        if (player.yOffset <= 0) {
          player.yOffset = 0;
          player.vy = player.vy < -3 ? -player.vy * 0.25 : 0;
        }
      }
      syncRacerTransform(player, dt, false);
      if (vfx) {
        tmpVecA.copy(player.rig.fireAnchor);
        player.rig.chassisGroup.localToWorld(tmpVecA);
        vfx.spawnEngineSmokeFire(tmpVecA, 0, dt);
      }
      return;
    }

    if (player.driftCalloutCd > 0) player.driftCalloutCd = Math.max(0, player.driftCalloutCd - dt);

    const forcedDriftActive = player.forcedDriftTimer > 0;
    if (forcedDriftActive) {
      player.forcedDriftTimer = Math.max(0, player.forcedDriftTimer - dt);
    }

    const rawSteerInput = clamp(input.steer || 0, -1, 1);
    let steerTarget = rawSteerInput;
    if (forcedDriftActive && Math.abs(rawSteerInput) < 0.2) {
      const edgeProgress = player.lateral * player.forcedDriftDir;
      if (edgeProgress > LANE_LIMIT - 2.4) {
        steerTarget = -player.forcedDriftDir * 0.14;
      } else if (edgeProgress > LANE_LIMIT - 4.4) {
        steerTarget = player.forcedDriftDir * 0.04;
      } else {
        steerTarget = player.forcedDriftDir * 0.32;
      }
    }
    const flatDrift =
      player.flatTireIdx >= 0
        ? (player.flatTireIdx % 2 === 0 ? -0.17 : 0.17) *
          clamp(Math.abs(player.speedKmh) / 65, 0.2, 1.0)
        : 0;
    const effectiveSteer = clamp(steerTarget + flatDrift, -1, 1);
    player.steerSmooth += (effectiveSteer - player.steerSmooth) * Math.min(1, dt * 13.5);

    const brakeHeld = Boolean(input.brake);
    const brakeAuth = clamp(input.brakeAuthority ?? (brakeHeld ? 1 : 0), 0, 1);
    const throttleAuth = clamp(
      input.throttleAuthority ?? (input.throttle || forcedDriftActive ? 1 : 0),
      0,
      1
    );
    const throttleHeld = (Boolean(input.throttle) || forcedDriftActive) && throttleAuth > 0.02;
    const nitroHeld = Boolean(input.nitro);
    const canNitro = nitroHeld && player.nitro > 2 && !brakeHeld;
    player.nitroActive = canNitro;

    if (!rivalsLaunched && (throttleHeld || canNitro || player.totalProgress > PLAYER_START_PROGRESS + 1.0)) {
      rivalsLaunched = true;
    }

    const flatPenalty = player.flatTireIdx >= 0 ? 0.90 : 1.0;
    const baseTopKmh = player.spec.topSpeedKmh * 0.80 * flatPenalty;
    const nitroTopKmh = Math.min(204, (player.spec.topSpeedKmh + 8) * flatPenalty);
    const accelMul = player.spec.accel;
    let accelNorm = 0;

    if (brakeHeld) {
      if (player.speedKmh > 1.2) {
        player.braking = true;
        player.reversing = false;
        player.speedKmh = Math.max(0, player.speedKmh - 165 * (0.45 + 0.55 * brakeAuth) * dt);
        player.reverseHoldTimer = 0;
      } else {
        player.reverseHoldTimer += dt;
        if (player.reverseHoldTimer >= 0.14 || player.speedKmh < -0.2) {
          player.reversing = true;
          player.braking = false;
          const maxRev = -28 * (0.45 + 0.55 * brakeAuth);
          player.speedKmh = Math.max(maxRev, player.speedKmh - 42 * dt);
        } else {
          player.braking = true;
          player.speedKmh = 0;
        }
      }
      player.throttle = 0;
      player.nitro = Math.min(100, player.nitro + 5.5 * dt);
    } else if (canNitro) {
      player.braking = false;
      player.reversing = false;
      player.reverseHoldTimer = 0;
      if (player.speedKmh < 0) {
        player.speedKmh = Math.min(0, player.speedKmh + 160 * dt);
      } else {
        const surge = Math.max(46, (nitroTopKmh - player.speedKmh) * 2.1 + 32) * accelMul;
        player.speedKmh = Math.min(nitroTopKmh, player.speedKmh + surge * dt);
      }
      player.nitro = Math.max(0, player.nitro - 25 * dt);
      player.throttle = 1.25;
      accelNorm = 1.35;
    } else if (throttleHeld) {
      player.braking = false;
      player.reversing = false;
      player.reverseHoldTimer = 0;
      const targetTop = baseTopKmh * (0.38 + 0.62 * throttleAuth);
      if (player.speedKmh < -0.2) {
        player.speedKmh = Math.min(0, player.speedKmh + 145 * dt);
      } else if (player.speedKmh < targetTop) {
        const ratio = clamp(player.speedKmh / Math.max(1, targetTop), 0, 1);
        const rate = (64 + (1 - ratio) * 56) * accelMul * (0.42 + 0.58 * throttleAuth);
        player.speedKmh = Math.min(targetTop, player.speedKmh + rate * dt);
      } else {
        player.speedKmh += (targetTop - player.speedKmh) * Math.min(1, dt * 1.9);
      }
      player.throttle = 0.85 * (0.4 + 0.6 * throttleAuth);
      accelNorm = player.throttle;
      player.nitro = Math.min(100, player.nitro + 5.2 * dt);
    } else {
      player.braking = false;
      player.reversing = player.speedKmh < -0.5;
      player.reverseHoldTimer = 0;
      player.throttle = 0;
      const drag = 19 + Math.abs(player.speedKmh) * 0.25;
      if (Math.abs(player.speedKmh) <= drag * dt + 0.15) {
        player.speedKmh = 0;
      } else {
        player.speedKmh -= Math.sign(player.speedKmh) * drag * dt;
      }
      player.nitro = Math.min(100, player.nitro + 6.0 * dt);
    }

    if (forcedDriftActive && !brakeHeld && player.speedKmh < 114) {
      player.speedKmh = Math.min(126, player.speedKmh + 90 * dt);
      player.throttle = Math.max(player.throttle, 0.88);
      accelNorm = Math.max(accelNorm, 0.88);
    }

    player.maxSpeedKmh = Math.max(player.maxSpeedKmh, Math.max(0, player.speedKmh));
    player.speedMps = player.speedKmh / 3.6;

    const prevProg = player.totalProgress;
    if (player.totalProgress > player.maxProgress) {
      player.maxProgress = player.totalProgress;
    }
    const minProg = gateCrossed ? Math.max(-4, player.maxProgress - 35) : -26;
    player.totalProgress = Math.max(minProg, player.totalProgress + player.speedMps * dt);
    if (player.totalProgress > player.maxProgress) {
      player.maxProgress = player.totalProgress;
    }
    if (player.totalProgress === minProg && player.speedKmh < 0) {
      player.speedKmh = 0;
      player.speedMps = 0;
    }
    player.s = wrapS(player.totalProgress);

    if (!gateCrossed && prevProg < 0 && player.totalProgress >= 0) {
      gateCrossed = true;
      rivalsLaunched = true;
      if (audio) audio.playStartHorn();
      emitHaptic([24, 30, 48]);
      emitCallout('JAW GATE CLEARED — ENGAGE!', 'victory', 1.8);
    }

    if (gateCrossed && player.totalProgress > prevProg) {
      player.score += (player.totalProgress - prevProg) * (canNitro ? 0.72 : 0.5);
    }

    const absKmh = Math.abs(player.speedKmh);
    const dirSign = player.speedKmh >= -0.05 ? 1 : -1;
    const steerAuth = clamp(absKmh / 14, 0, 1);
    const handling = player.spec.handling * (player.flatTireIdx >= 0 ? 0.86 : 1.0);
    const steerSpeed = (13.4 + (absKmh / 200) * 5.2) * steerAuth * handling;

    const curvature = estimateCurvature(player.s);
    player.surfaceType = getSurfaceTypeAt(player.s, player.lateral);
    const surf = SURFACE_PHYSICS[player.surfaceType] || SURFACE_PHYSICS.dirt;

    const wasDrifting = player.isDrifting;
    const driftSpeedFactor = clamp((absKmh - 56) / 60, 0, 1.28);
    const brakeTurnKick = player.braking && Math.abs(effectiveSteer) > 0.22 ? 0.56 : 0;
    const curvSlip = -curvature * player.speedMps * 0.14;
    const flatSlipBonus = player.flatTireIdx >= 0 ? 0.12 : 0;
    const slipDemand =
      (Math.abs(effectiveSteer) + brakeTurnKick + Math.abs(curvSlip) * 0.45 + flatSlipBonus) *
      surf.driftEase *
      driftSpeedFactor;
    const isCounterSteer =
      !forcedDriftActive &&
      Math.abs(player.slipAngle) > DRIFT_SLIP_THRESHOLD &&
      effectiveSteer * player.slipAngle < -0.05;

    let targetSlip = 0;
    if (forcedDriftActive) {
      targetSlip = clamp(
        player.forcedDriftDir * (0.31 + 0.05 * Math.sin(simTime * 5.4)),
        -MAX_SLIP_ANGLE,
        MAX_SLIP_ANGLE
      );
    } else if (isCounterSteer) {
      targetSlip = 0;
    } else if (
      absKmh > 66 &&
      (slipDemand > 0.58 || (wasDrifting && Math.abs(effectiveSteer) > 0.16 && absKmh > 52))
    ) {
      const steerSign =
        Math.abs(effectiveSteer) > 0.08
          ? Math.sign(effectiveSteer)
          : Math.sign(player.slipAngle || curvSlip || 1);
      targetSlip = clamp(
        (effectiveSteer * 0.35 + steerSign * brakeTurnKick * 0.18 + curvSlip * 0.13) *
          surf.driftEase *
          clamp(absKmh / 108, 0.58, 1.16),
        -MAX_SLIP_ANGLE,
        MAX_SLIP_ANGLE
      );
    }

    const slipStiffness = isCounterSteer
      ? 74.0
      : Math.abs(targetSlip) > Math.abs(player.slipAngle)
        ? 36.0
        : 42.0 * surf.grip;
    const slipDamp = isCounterSteer ? 13.8 : 9.4;
    const slipAccel = (targetSlip - player.slipAngle) * slipStiffness - player.slipVel * slipDamp;
    player.slipVel += slipAccel * dt;
    player.slipAngle = clamp(player.slipAngle + player.slipVel * dt, -MAX_SLIP_ANGLE, MAX_SLIP_ANGLE);
    if (
      Math.abs(player.slipAngle) < 0.0005 &&
      Math.abs(player.slipVel) < 0.002 &&
      Math.abs(targetSlip) < 0.001
    ) {
      player.slipAngle = 0;
      player.slipVel = 0;
    }

    player.isDrifting =
      Math.abs(player.slipAngle) > DRIFT_SLIP_THRESHOLD && absKmh > 52 && !player.wrecked;

    if (player.isDrifting) {
      const absSlip = Math.abs(player.slipAngle);
      player.driftCharge += dt * clamp(absSlip / 0.28, 0.55, 1.5);
      player.nitro = Math.min(100, player.nitro + (8.5 + absSlip * 14.0) * dt);
      if (gateCrossed) {
        player.score += absSlip * 28.0 * dt;
      }
      if (!canNitro && !forcedDriftActive) {
        player.speedKmh = Math.max(54, player.speedKmh - absSlip * 7.2 * dt);
        player.speedMps = player.speedKmh / 3.6;
      }
      if (player.driftCharge >= 0.72 && player.driftCalloutCd <= 0) {
        player.driftCalloutCd = 3.6;
        emitCallout('+DRIFT · NITRO CHARGE', 'nitro', 1.15);
      }
    } else {
      if (wasDrifting && isCounterSteer && player.driftCharge >= 0.45) {
        player.speedKmh = Math.min(nitroTopKmh, player.speedKmh + 4.5);
        player.speedMps = player.speedKmh / 3.6;
        player.nitro = Math.min(100, player.nitro + 4.0);
      }
      player.driftCharge = Math.max(0, player.driftCharge - dt * 1.8);
    }

    const curvePush = -curvature * player.speedMps * Math.abs(player.speedMps) * 0.036;
    const driftCarry = player.slipAngle * Math.abs(player.speedMps) * 0.14 * dirSign;
    const targetLatVel = player.steerSmooth * steerSpeed * dirSign + curvePush + driftCarry;
    const latResponse = 11.5 * surf.grip * (player.isDrifting ? 0.56 : 1.0);
    player.latVel += (targetLatVel - player.latVel) * Math.min(1, dt * latResponse);
    player.lateral += player.latVel * dt;

    if (player.lateral < -LANE_LIMIT || player.lateral > LANE_LIMIT) {
      const side = player.lateral > 0 ? 1 : -1;
      player.lateral = side * LANE_LIMIT;
      const impactSpd = Math.abs(player.latVel);
      player.slipAngle *= 0.35;
      player.slipVel *= 0.2;
      if (impactSpd > 2.4 && player.wallImpactCd <= 0) {
        player.wallImpactCd = 0.24;
        track.sampleAtS(player.s, sampleA);
        tmpVecA
          .copy(sampleA.pos)
          .addScaledVector(sampleA.right, side * (LANE_LIMIT + 0.95))
          .addScaledVector(sampleA.up, 0.75);
        tmpVecB.copy(sampleA.right).multiplyScalar(-side);
        if (vfx) vfx.spawnSparks(tmpVecA, tmpVecB, Math.min(20, Math.round(6 + impactSpd * 1.4)));
        if (audio) audio.playMetalImpact(clamp(impactSpd / 10, 0.35, 1.2));
        if (player.suspension) {
          player.suspension.applyImpulse(0.9, -0.32, -side * clamp(impactSpd * 0.16, 0.48, 1.5));
        }
        if (impactSpd > 4.6) {
          addShake(0.28);
          emitHaptic(22);
          emitCallout('METAL IMPACT', 'warn', 0.9);
          applyDamage(player, Math.min(7, impactSpd * 0.65), { heavy: false });
          player.speedKmh *= 0.93;
          player.speedMps = player.speedKmh / 3.6;
        }
      }
      player.latVel = -side * Math.min(6.5, Math.abs(player.latVel) * 0.38);
    }

    if (player.yOffset > 0 || player.vy !== 0) {
      player.vy -= 24 * dt;
      player.yOffset += player.vy * dt;
      if (player.yOffset <= 0) {
        if (player.vy < -3.5 && player.suspension) {
          player.suspension.applyImpulse(-player.vy * 0.35, 0.28, 0);
        }
        player.yOffset = 0;
        player.vy = 0;
      }
    }

    const slipRaw = Math.atan2(player.latVel, Math.max(12, Math.abs(player.speedMps) + 6)) * dirSign;
    player.headingSlip += (clamp(slipRaw, -0.26, 0.26) - player.headingSlip) * Math.min(1, dt * 10);

    const lateralG = clamp(
      player.steerSmooth * (0.62 + (absKmh / 210) * 0.38) +
        player.slipAngle * 1.25 -
        curvature * player.speedMps * 0.07,
      -1.28,
      1.28
    );
    player.suspensionActive = true;
    stepRacerSuspension(player, dt, lateralG, accelNorm, player.braking ? 1.25 : 0, true);

    syncRacerTransform(player, dt, true);

    const wantsFire = Boolean(input.fire) && !player.gunOverheated;
    player.gunFiring = wantsFire;
    if (wantsFire) {
      player.gunFireAcc += dt;
      while (player.gunFireAcc >= GUN_FIRE_INTERVAL && !player.gunOverheated) {
        player.gunFireAcc -= GUN_FIRE_INTERVAL;
        const aimRacer = lockedTargetIdx >= 0 ? racers[lockedTargetIdx] : null;
        const aimBarrel = lockedBarrelIdx >= 0 ? track.barrels[lockedBarrelIdx] : null;
        fireMachineGunRound(player, aimRacer, aimBarrel);
        player.gunHeat = Math.min(100, player.gunHeat + 3.6);
        if (player.gunHeat >= 100) {
          player.gunOverheated = true;
          player.gunFiring = false;
          if (audio) audio.playOverheat();
          emitCallout('GUNS OVERHEATED · COOLING', 'warn', 1.4);
          break;
        }
      }
    } else {
      player.gunFireAcc = 0;
      const coolRate = player.gunOverheated ? 26 : 32;
      player.gunHeat = Math.max(0, player.gunHeat - coolRate * dt);
      if (player.gunOverheated && player.gunHeat <= 25) {
        player.gunOverheated = false;
      }
    }

    if (input.rocketTriggered) {
      launchRocket(player, lockedTargetIdx);
    }
    if (input.repairTriggered) {
      triggerRepair();
    }

    checkTrapsBarrelsPickups(player, dt);

    if (vfx) {
      if (player.nitroActive) {
        tmpVecB.copy(player.forwardDir).negate();
        for (let e = 0; e < player.rig.exhaustPoints.length; e += 1) {
          tmpVecA.copy(player.rig.exhaustPoints[e]);
          player.rig.chassisGroup.localToWorld(tmpVecA);
          vfx.spawnNitroJet(tmpVecA, tmpVecB, dt);
        }
      }

      emitRacerWheelEffects(player, dt, sampleA.bank);

      if (player.flatTireIdx >= 0 && absKmh > 18) {
        player.flatSparkAcc += dt;
        if (player.flatSparkAcc >= 0.06) {
          player.flatSparkAcc = 0;
          const fw = player.rig.wheels[player.flatTireIdx];
          if (fw && !fw.detached) {
            fw.pivot.getWorldPosition(tmpVecA);
            tmpVecA.y -= fw.radius * 0.78;
            tmpVecB.copy(player.forwardDir).negate().addScaledVector(tmpUp, 0.65);
            vfx.spawnSparks(tmpVecA, tmpVecB, 5);
          }
        }
      }

      if (player.hullPct < 55) {
        tmpVecA.copy(player.rig.fireAnchor);
        player.rig.chassisGroup.localToWorld(tmpVecA);
        vfx.spawnEngineSmokeFire(tmpVecA, player.hullPct, dt);
      }
    }

    const hz = track.getUpcomingHazard(player.s);
    if (hz && hz.distanceM < 75) {
      hazardProximity = clamp(1 - hz.distanceM / 75, 0, 1);
    } else {
      hazardProximity = 0;
    }

    const currentZone = track.getZoneAtS(player.s);
    if (gateCrossed && currentZone.id !== lastZoneId) {
      lastZoneId = currentZone.id;
      emitCallout(`SECTOR · ${currentZone.name}`, '', 1.8);
    }

    if (gateCrossed && currentMode.id === 'endless') {
      const lapNow = Math.floor(Math.max(0, player.totalProgress) / TRACK_LENGTH) + 1;
      if (lapNow > lastLap) {
        lastLap = lapNow;
        player.score += 2000;
        player.hull = Math.min(player.maxHull, player.hull + player.maxHull * 0.25);
        player.hullPct = (player.hull / player.maxHull) * 100;
        emitCallout(`LAP ${lapNow} · +2,000 SURVIVAL BONUS`, 'victory', 2.0);
      }
    }
  }

  function stepAiRacer(ai, dt, player) {
    if (ai.lastHitByPlayerTimer > 0) {
      ai.lastHitByPlayerTimer = Math.max(0, ai.lastHitByPlayerTimer - dt);
    }
    if (ai.wallImpactCd > 0) ai.wallImpactCd = Math.max(0, ai.wallImpactCd - dt);
    if (ai.bumpDmgCd > 0) ai.bumpDmgCd = Math.max(0, ai.bumpDmgCd - dt);

    if (ai.wrecked) {
      ai.speedMps *= Math.exp(-dt * 2.1);
      ai.speedKmh = ai.speedMps * 3.6;
      ai.latVel *= Math.exp(-dt * 3.2);
      ai.totalProgress += ai.speedMps * dt;
      ai.s = wrapS(ai.totalProgress);
      ai.lateral = clamp(ai.lateral + ai.latVel * dt, -LANE_LIMIT, LANE_LIMIT);
      if (ai.yOffset > 0 || ai.vy !== 0) {
        ai.vy -= 24 * dt;
        ai.yOffset += ai.vy * dt;
        if (ai.yOffset <= 0) {
          ai.yOffset = 0;
          ai.vy = ai.vy < -3 ? -ai.vy * 0.22 : 0;
        }
      }
      syncRacerTransform(ai, dt, false);

      if (vfx && player && player.worldPos.distanceToSquared(ai.worldPos) < 130 * 130) {
        tmpVecA.copy(ai.rig.fireAnchor);
        ai.rig.chassisGroup.localToWorld(tmpVecA);
        vfx.spawnEngineSmokeFire(tmpVecA, 0, dt);
      }

      if (currentMode.respawnAi && Number.isFinite(ai.respawnTimer)) {
        ai.respawnTimer -= dt;
        if (ai.respawnTimer <= 0 && player) {
          ai.wrecked = false;
          ai.hull = ai.maxHull;
          ai.hullPct = 100;
          ai.flatTireIdx = -1;
          ai.engineGuardLoose = false;
          ai.tailDetached = false;
          ai.guardDetached = false;
          ai.ramDetached = false;
          ai.roofDetached = false;
          ai.rig.restoreAllParts();
          const aheadSpawn = Math.random() > 0.35;
          ai.totalProgress =
            player.totalProgress +
            (aheadSpawn ? 52 + Math.random() * 68 : -(28 + Math.random() * 26));
          ai.s = wrapS(ai.totalProgress);
          ai.lateral = clamp((Math.random() - 0.5) * 12, -7.2, 7.2);
          ai.targetLateral = ai.lateral;
          ai.speedKmh = Math.max(95, player.speedKmh * 0.92);
          ai.speedMps = ai.speedKmh / 3.6;
          ai.latVel = 0;
          ai.slipAngle = 0;
          ai.slipVel = 0;
          ai.isDrifting = false;
          ai.lastSkidValid.fill(0);
          ai.yOffset = 0;
          ai.vy = 0;
          ai.surfaceType = getSurfaceTypeAt(ai.s, ai.lateral);
          resetRacerSuspension(ai);
          syncRacerTransform(ai, dt, false);
        }
      }
      return;
    }

    if (!rivalsLaunched || launchElapsed < ai.aiLaunchDelay) {
      ai.speedKmh = 0;
      ai.speedMps = 0;
      ai.throttle = 0.25 + 0.15 * Math.sin(simTime * 11 + ai.idx);
      ai.gunFiring = false;
      ai.nitroActive = false;
      syncRacerTransform(ai, dt, false);
      return;
    }

    const lapBoost =
      currentMode.id === 'endless'
        ? 1 + Math.min(0.28, Math.floor(Math.max(0, player.totalProgress) / TRACK_LENGTH) * 0.06)
        : 1.0;

    const gap = ai.totalProgress - player.totalProgress;
    let rubberAdj = 0;
    if (gap < -42) rubberAdj = 28;
    else if (gap < -18) rubberAdj = 12;
    else if (gap > 95) rubberAdj = -30;
    else if (gap > 52) rubberAdj = -14;

    ai.aiNitroCd -= dt;
    if (ai.aiNitroTimer > 0) {
      ai.aiNitroTimer = Math.max(0, ai.aiNitroTimer - dt);
    } else if (ai.aiNitroCd <= 0 && gap < 30) {
      ai.aiNitroTimer = 1.6 + Math.random() * 1.4;
      ai.aiNitroCd = 7.5 + Math.random() * 6.5;
    }
    ai.nitroActive = ai.aiNitroTimer > 0;

    const baseCruise = ai.spec.topSpeedKmh * 0.78 * ai.arch.pace * lapBoost;
    const flatScale = ai.flatTireIdx >= 0 ? 0.91 : 1.0;
    const desiredKmh = clamp(
      (baseCruise + rubberAdj + (ai.nitroActive ? 28 : 0) + Math.sin(simTime * 0.75 + ai.idx * 1.7) * 9) *
        flatScale,
      68,
      200
    );

    const accelRate =
      desiredKmh > ai.speedKmh ? (ai.speedKmh < 95 ? 92 : 62) * ai.spec.accel : 40;
    ai.speedKmh += clamp(desiredKmh - ai.speedKmh, -accelRate * dt, accelRate * dt);
    ai.speedMps = ai.speedKmh / 3.6;
    ai.throttle = desiredKmh > ai.speedKmh - 4 ? (ai.nitroActive ? 1.2 : 0.9) : 0.2;
    ai.braking = desiredKmh < ai.speedKmh - 14;

    ai.totalProgress += ai.speedMps * dt;
    ai.s = wrapS(ai.totalProgress);

    let dodgeLateral = null;
    for (let t = 0; t < track.traps.length; t += 1) {
      const trap = track.traps[t];
      let dAhead = trap.s - ai.s;
      if (dAhead < -15) dAhead += TRACK_LENGTH;
      if (dAhead > -8 && dAhead < 92) {
        const laneOffset = 3.2 + (ai.idx % 3) * 2.0;
        dodgeLateral = trap.side === 'left' ? laneOffset : -laneOffset;
        break;
      }
    }

    if (dodgeLateral === null) {
      for (let b = 0; b < track.barrels.length; b += 1) {
        const bar = track.barrels[b];
        if (!bar.alive) continue;
        let dAhead = bar.s - ai.s;
        if (dAhead < -6) dAhead += TRACK_LENGTH;
        if (dAhead > 0 && dAhead < 32 && Math.abs(bar.lateral - ai.lateral) < 2.8) {
          dodgeLateral = bar.lateral > 0 ? Math.min(ai.lateral, bar.lateral - 3.4) : Math.max(ai.lateral, bar.lateral + 3.4);
          dodgeLateral = clamp(dodgeLateral, -5.8, 5.8);
          break;
        }
      }
    }

    ai.aiLaneTimer -= dt;
    if (dodgeLateral !== null) {
      ai.targetLateral = dodgeLateral;
    } else if (ai.aiLaneTimer <= 0) {
      ai.aiLaneTimer = 1.4 + Math.random() * 2.1;
      const weave = Math.sin(simTime * 0.6 + ai.idx * 2.3) * ai.arch.weave * 1.9;
      const bias =
        Math.abs(gap) < 24 && Math.random() < ai.arch.aggr * 0.45
          ? player.lateral + (Math.random() > 0.5 ? 2.6 : -2.6)
          : ai.arch.prefLat + weave;
      ai.targetLateral = clamp(bias, -5.8, 5.8);
    }

    const latErr = ai.targetLateral - ai.lateral;
    const targetLatVel = clamp(latErr * 2.7, -9.5, 9.5);
    ai.latVel += (targetLatVel - ai.latVel) * Math.min(1, dt * 6.5);
    ai.lateral = clamp(ai.lateral + ai.latVel * dt, -LANE_LIMIT, LANE_LIMIT);
    ai.steerSmooth = clamp(ai.latVel / 10.5, -1, 1);
    ai.headingSlip = clamp(Math.atan2(ai.latVel, Math.max(12, ai.speedMps + 4)), -0.22, 0.22);
    ai.aiSuspRoll += (clamp(-ai.steerSmooth * 0.11, -0.13, 0.13) - ai.aiSuspRoll) * Math.min(1, dt * 8);
    ai.aiSuspPitch += ((ai.braking ? -0.06 : ai.nitroActive ? 0.06 : 0.01) - ai.aiSuspPitch) * Math.min(1, dt * 7);

    if (ai.yOffset > 0 || ai.vy !== 0) {
      ai.vy -= 24 * dt;
      ai.yOffset += ai.vy * dt;
      if (ai.yOffset <= 0) {
        if (ai.vy < -3.2 && ai.suspension && ai.suspensionActive) {
          ai.suspension.applyImpulse(-ai.vy * 0.3, 0.22, 0);
        }
        ai.yOffset = 0;
        ai.vy = 0;
      }
    }

    const nearSusp = player && Math.abs(gap) < 95;
    if (nearSusp) {
      ai.suspensionActive = true;
      ai.surfaceType = getSurfaceTypeAt(ai.s, ai.lateral);
      const aiTargetSlip = clamp((ai.latVel / Math.max(15, ai.speedMps + 5)) * 0.52, -0.20, 0.20);
      ai.slipAngle += (aiTargetSlip - ai.slipAngle) * Math.min(1, dt * 7.5);
      ai.isDrifting = Math.abs(ai.slipAngle) > 0.155 && ai.speedKmh > 72;
      const aiLatG = clamp(ai.steerSmooth * 0.72 + ai.slipAngle * 0.9, -1.1, 1.1);
      stepRacerSuspension(
        ai,
        dt,
        aiLatG,
        ai.nitroActive ? 1.2 : ai.throttle,
        ai.braking ? 1.1 : 0,
        true
      );
      syncRacerTransform(ai, dt, true);
    } else {
      ai.suspensionActive = false;
      ai.slipAngle *= 0.85;
      ai.isDrifting = false;
      ai.lastSkidValid.fill(0);
      syncRacerTransform(ai, dt, false);
    }

    checkTrapsBarrelsPickups(ai, dt);

    if (vfx && player && ai.speedKmh > 18 && player.worldPos.distanceToSquared(ai.worldPos) <= NEARBY_EFFECT_DIST_SQ) {
      emitRacerWheelEffects(ai, dt, sampleA.bank);
    }

    const nearPlayer = player && Math.abs(gap) < 110;
    if (nearPlayer && gateCrossed) {
      let bestVictim = null;
      let bestDist = 58;
      for (let k = 0; k < racers.length; k += 1) {
        const cand = racers[k];
        if (cand === ai || cand.wrecked) continue;
        const ds = signedDeltaS(cand.s, ai.s);
        if (ds < 7 || ds > bestDist) continue;
        if (Math.abs(cand.lateral - ai.lateral) > 3.6) continue;
        bestDist = ds;
        bestVictim = cand;
      }

      ai.aiGunCd -= dt;
      if (ai.aiGunBurstTimer > 0) {
        ai.aiGunBurstTimer -= dt;
        ai.gunFiring = true;
        ai.gunFireAcc += dt;
        if (ai.gunFireAcc >= 0.13) {
          ai.gunFireAcc = 0;
          fireMachineGunRound(ai, bestVictim, null);
        }
      } else {
        ai.gunFiring = false;
        if (ai.aiGunCd <= 0 && bestVictim) {
          ai.aiGunBurstTimer = 0.45 + Math.random() * 0.4;
          ai.aiGunCd = 2.6 + (1 - ai.arch.aggr) * 3.0 + Math.random() * 1.8;
        }
      }

      ai.aiRocketCd -= dt;
      if (ai.aiRocketCd <= 0 && bestVictim && bestDist > 16 && bestDist < 54) {
        ai.aiRocketCd = 11.0 + (1 - ai.arch.aggr) * 7.0 + Math.random() * 4.5;
        launchRocket(ai, bestVictim.idx);
      }

      if (vfx) {
        if (ai.nitroActive) {
          tmpVecB.copy(ai.forwardDir).negate();
          for (let e = 0; e < ai.rig.exhaustPoints.length; e += 1) {
            tmpVecA.copy(ai.rig.exhaustPoints[e]);
            ai.rig.chassisGroup.localToWorld(tmpVecA);
            vfx.spawnNitroJet(tmpVecA, tmpVecB, dt);
          }
        }
        if (ai.hullPct < 55) {
          tmpVecA.copy(ai.rig.fireAnchor);
          ai.rig.chassisGroup.localToWorld(tmpVecA);
          vfx.spawnEngineSmokeFire(tmpVecA, ai.hullPct, dt);
        }
      }
    } else {
      ai.gunFiring = false;
    }
  }

  function resolveCarToCarCollisions() {
    for (let i = 0; i < racers.length; i += 1) {
      const a = racers[i];
      for (let j = i + 1; j < racers.length; j += 1) {
        const b = racers[j];
        if (a.wrecked && b.wrecked) continue;
        const ds = signedDeltaS(b.s, a.s);
        const absS = Math.abs(ds);
        const dLat = b.lateral - a.lateral;
        const absLat = Math.abs(dLat);
        if (absS >= 4.4 || absLat >= 2.45) continue;

        const overlapS = 4.4 - absS;
        const overlapLat = 2.45 - absLat;

        const aHeavy = a.spec.stats.armor / 90;
        const bHeavy = b.spec.stats.armor / 90;
        const relSpd = Math.hypot(a.speedMps - b.speedMps, a.latVel - b.latVel);

        if (overlapLat <= overlapS) {
          const pushSign = dLat >= 0 ? 1 : -1;
          const sep = overlapLat * 0.55 + 0.06;
          a.lateral = clamp(a.lateral - pushSign * sep, -LANE_LIMIT, LANE_LIMIT);
          b.lateral = clamp(b.lateral + pushSign * sep, -LANE_LIMIT, LANE_LIMIT);
          const imp = Math.max(4.5, Math.min(11.5, relSpd * 0.72 + 4.0));
          a.latVel -= pushSign * imp * (0.85 / aHeavy);
          b.latVel += pushSign * imp * (0.85 / bHeavy);
        } else {
          const fwdSign = ds >= 0 ? 1 : -1;
          const sep = overlapS * 0.52 + 0.08;
          a.totalProgress -= fwdSign * sep;
          b.totalProgress += fwdSign * sep;
          a.s = wrapS(a.totalProgress);
          b.s = wrapS(b.totalProgress);
          const avgSpd = (a.speedMps + b.speedMps) * 0.5;
          a.speedMps = a.speedMps * 0.4 + avgSpd * 0.6;
          b.speedMps = b.speedMps * 0.4 + avgSpd * 0.6;
          a.speedKmh = a.speedMps * 3.6;
          b.speedKmh = b.speedMps * 3.6;
        }

        if (relSpd > 3.2 && (a.bumpDmgCd <= 0 || b.bumpDmgCd <= 0)) {
          const involvesPlayer = a.isPlayer || b.isPlayer;
          tmpVecA.lerpVectors(a.worldPos, b.worldPos, 0.5);
          tmpVecA.y += 0.9;
          const distF = calcDistanceFactor(tmpVecA);
          if (vfx) {
            vfx.spawnSparks(tmpVecA, tmpUp, Math.min(22, Math.round(8 + relSpd * 0.9)));
          }
          if (audio && (involvesPlayer || distF > 0.45)) {
            audio.playMetalImpact(clamp(relSpd / 14, 0.35, 1.35) * distF);
          }

          const baseDmg = clamp(relSpd * 0.85, 3.5, 20) * (involvesPlayer ? 1.0 : 0.35);
          const aRamBonus = a.nitroActive ? 1.55 : 1.0;
          const bRamBonus = b.nitroActive ? 1.55 : 1.0;

          if (!b.wrecked && b.bumpDmgCd <= 0) {
            b.bumpDmgCd = 0.45;
            applyDamage(b, baseDmg * (aHeavy / bHeavy) * aRamBonus, {
              attacker: a,
              heavy: relSpd > 10 || a.nitroActive,
              fromRear: ds > 1.2,
            });
          }
          if (!a.wrecked && a.bumpDmgCd <= 0) {
            a.bumpDmgCd = 0.45;
            applyDamage(a, baseDmg * (bHeavy / aHeavy) * bRamBonus, {
              attacker: b,
              heavy: relSpd > 10 || b.nitroActive,
              fromRear: ds < -1.2,
            });
          }

          if (a.suspension && a.suspensionActive) {
            const sideA = a.lateral >= b.lateral ? 1 : -1;
            a.suspension.applyImpulse(1.3, -0.5, sideA * 1.1);
          }
          if (b.suspension && b.suspensionActive) {
            const sideB = b.lateral >= a.lateral ? 1 : -1;
            b.suspension.applyImpulse(1.3, -0.5, sideB * 1.1);
          }

          if (involvesPlayer) {
            const p = a.isPlayer ? a : b;
            addShake(clamp(relSpd / 20, 0.22, 0.55));
            emitHaptic(28);
            if (relSpd > 9) {
              emitCallout(p.nitroActive ? 'NITRO RAM SLAM!' : 'METAL IMPACT', p.nitroActive ? 'ko' : 'warn', 1.0);
            }
          }
        }
      }
    }
  }

  function updateRankings() {
    const order = racers.slice().sort((a, b) => b.totalProgress - a.totalProgress);
    for (let i = 0; i < order.length; i += 1) {
      order[i].position = i + 1;
    }
  }

  function initRace({ rigId = playerRigId, mode = currentMode.id } = {}) {
    playerRigId = WAR_RIG_BY_ID[rigId] ? rigId : 'red-viper';
    currentMode = MODES[mode] || MODES.gauntlet;

    clearDebrisAndRockets();
    if (vfx) vfx.reset();
    for (let i = 0; i < track.barrels.length; i += 1) track.barrels[i].reset();
    for (let i = 0; i < track.nitroPickups.length; i += 1) track.nitroPickups[i].reset();

    for (const rig of rigPool.values()) {
      rig.restoreAllParts();
      rig.root.visible = true;
    }

    const aiSpecs = WAR_RIGS.filter((r) => r.id !== playerRigId);
    racers = [createRacerState(playerRigId, true, 0)];
    for (let i = 0; i < aiSpecs.length; i += 1) {
      racers.push(createRacerState(aiSpecs[i].id, false, i + 1));
    }

    raceTimeMs = 0;
    gateCrossed = false;
    rivalsLaunched = false;
    launchElapsed = 0;
    runEnded = false;
    pendingWreckTimer = 0;
    shakeTrauma = 0;
    lockedTargetIdx = -1;
    lockedBarrelIdx = -1;
    hitMarkerTimer = 0;
    lastZoneId = 'jaw-gate';
    lastLap = 1;
    hazardProximity = 0;

    for (let i = 0; i < racers.length; i += 1) {
      const r = racers[i];
      r.surfaceType = getSurfaceTypeAt(r.s, r.lateral);
      resetRacerSuspension(r);
      syncRacerTransform(r, 0.016, i === 0);
    }
    updateRankings();
  }

  function stepShowcase(dt, time) {
    simTime = time;
    const player = racers[0];
    if (!player) return;

    player.totalProgress = -16.0;
    player.s = wrapS(player.totalProgress);
    player.lateral = 0.0;
    player.speedKmh = 0;
    player.speedMps = 0;
    player.steerSmooth = Math.sin(time * 0.55) * 0.24;
    player.throttle = 0.34 + 0.14 * Math.sin(time * 3.8);
    player.braking = false;
    player.nitroActive = false;
    player.gunFiring = false;
    syncRacerTransform(player, dt, false);

    track.sampleAtS(player.s, sampleA);
    tmpNegTan.copy(sampleA.tangent).negate();
    basisMat.makeBasis(sampleA.right, sampleA.up, tmpNegTan);
    const turntableYaw = Math.PI * 0.78 + Math.sin(time * 0.38) * 0.42;
    rotMatY.makeRotationY(turntableYaw);
    basisMat.multiply(rotMatY);
    player.rig.root.quaternion.setFromRotationMatrix(basisMat);
    player.rig.root.updateMatrixWorld(true);

    for (let i = 1; i < racers.length; i += 1) {
      const ai = racers[i];
      const slot = START_GRID_AI[i - 1];
      ai.totalProgress = slot.progress + 10.0;
      ai.s = wrapS(ai.totalProgress);
      ai.lateral = slot.lateral;
      ai.speedKmh = 0;
      ai.speedMps = 0;
      ai.throttle = 0.22 + 0.1 * Math.sin(time * 6 + i);
      ai.nitroActive = false;
      ai.gunFiring = false;
      syncRacerTransform(ai, dt, false);
    }

    updateDebrisPool(dt);
  }

  function step(dt, input = {}) {
    const cdt = clamp(dt || 0.016, 0.001, 0.05);
    simTime += cdt;

    if (hitMarkerTimer > 0) hitMarkerTimer = Math.max(0, hitMarkerTimer - cdt);
    shakeTrauma = Math.max(0, shakeTrauma - cdt * 1.45);

    if (rivalsLaunched) launchElapsed += cdt;
    if (gateCrossed && !runEnded && racers[0] && !racers[0].wrecked) {
      raceTimeMs += cdt * 1000;
    }

    const player = racers[0];
    if (!player) return;

    updateTargetLock();
    stepPlayer(player, cdt, input);
    for (let i = 1; i < racers.length; i += 1) {
      stepAiRacer(racers[i], cdt, player);
    }
    resolveCarToCarCollisions();
    updateRankings();
    updateRockets(cdt);
    updateDebrisPool(cdt);

    if (!runEnded) {
      if (pendingWreckTimer > 0) {
        pendingWreckTimer -= cdt;
        if (pendingWreckTimer <= 0) {
          runEnded = true;
          if (typeof onFinish === 'function') {
            onFinish({
              won: false,
              wrecked: true,
              position: player.position,
              timeMs: Math.round(raceTimeMs),
              kos: player.kos,
              score: Math.round(player.score),
              mode: currentMode.id,
              rigId: playerRigId,
            });
          }
        }
      } else if (
        Number.isFinite(currentMode.targetDist) &&
        player.totalProgress >= currentMode.targetDist
      ) {
        runEnded = true;
        const podiumBonus =
          player.position === 1
            ? 5000
            : player.position === 2
              ? 3000
              : player.position === 3
                ? 1800
                : Math.max(200, 1000 - player.position * 100);
        player.score += podiumBonus;
        if (typeof onFinish === 'function') {
          onFinish({
            won: player.position === 1,
            wrecked: false,
            completed: true,
            position: player.position,
            timeMs: Math.round(raceTimeMs),
            kos: player.kos,
            score: Math.round(player.score),
            mode: currentMode.id,
            rigId: playerRigId,
          });
        }
      }
    }
  }

  function teleportToZone(zoneOrS) {
    const zoneMap = {
      'jaw-gate': 18,
      'rivet-bridge': 330,
      'foundry-09': 615,
      'chain-gorge': 955,
      rockfall: 1325,
    };
    const targetS =
      typeof zoneOrS === 'number' && Number.isFinite(zoneOrS)
        ? wrapS(zoneOrS)
        : zoneMap[zoneOrS] ?? 18;

    const player = racers[0];
    if (!player) return;
    gateCrossed = true;
    rivalsLaunched = true;
    launchElapsed = 2.0;

    player.totalProgress = targetS;
    player.maxProgress = targetS;
    player.s = targetS;
    player.lateral = 0;
    player.latVel = 0;
    player.slipAngle = 0;
    player.slipVel = 0;
    player.isDrifting = false;
    player.driftCharge = 0;
    player.forcedDriftTimer = 0;
    player.lastSkidValid.fill(0);
    player.speedKmh = 128;
    player.speedMps = player.speedKmh / 3.6;
    player.yOffset = 0;
    player.vy = 0;
    player.surfaceType = getSurfaceTypeAt(targetS, 0);
    lastZoneId = track.getZoneAtS(targetS).id;

    resetRacerSuspension(player);
    syncRacerTransform(player, 0.016, true);

    for (let i = 1; i < racers.length; i += 1) {
      const ai = racers[i];
      if (ai.wrecked) {
        ai.wrecked = false;
        ai.hull = ai.maxHull;
        ai.hullPct = 100;
        ai.rig.restoreAllParts();
      }
      ai.totalProgress = targetS + 14 + (i - 1) * 11;
      ai.s = wrapS(ai.totalProgress);
      ai.lateral = i % 2 === 0 ? 4.2 : -4.2;
      ai.targetLateral = ai.lateral;
      ai.speedKmh = 118;
      ai.speedMps = ai.speedKmh / 3.6;
      ai.slipAngle = 0;
      ai.slipVel = 0;
      ai.isDrifting = false;
      ai.lastSkidValid.fill(0);
      ai.surfaceType = getSurfaceTypeAt(ai.s, ai.lateral);
      resetRacerSuspension(ai);
      syncRacerTransform(ai, 0.016, false);
    }
    updateRankings();
    updateTargetLock();
  }

  function triggerDrift(durationSec = 1.1) {
    const player = racers[0];
    if (!player || player.wrecked) return false;
    const dur = clamp(Number.isFinite(Number(durationSec)) ? Number(durationSec) : 1.1, 0.2, 6.0);
    gateCrossed = true;
    rivalsLaunched = true;
    if (launchElapsed < 1.0) launchElapsed = 1.0;

    if (player.speedKmh < 112) {
      player.speedKmh = 122;
      player.speedMps = player.speedKmh / 3.6;
    }

    const dir =
      player.lateral > 2.2
        ? -1
        : player.lateral < -2.2
          ? 1
          : player.steerSmooth < -0.1
            ? -1
            : 1;
    player.forcedDriftDir = dir;
    player.forcedDriftTimer = dur;
    player.slipAngle = dir * Math.max(Math.abs(player.slipAngle), 0.22);
    player.slipVel = dir * 1.15;
    player.isDrifting = true;
    player.surfaceType = getSurfaceTypeAt(player.s, player.lateral);
    if (player.suspension) {
      player.suspension.applyImpulse(-0.22, 0.08, dir * 1.25);
    }
    syncRacerTransform(player, 0.016, true);
    emitRacerWheelEffects(player, 0.05, sampleA.bank);
    emitCallout('+DRIFT ENGAGED', 'nitro', 1.1);
    return true;
  }

  function triggerWreckNearest() {
    const player = racers[0];
    if (!player) return null;
    let nearest = null;
    let bestDist = Infinity;
    for (let i = 1; i < racers.length; i += 1) {
      const r = racers[i];
      if (r.wrecked) continue;
      const d = r.worldPos.distanceTo(player.worldPos);
      if (d < bestDist) {
        bestDist = d;
        nearest = r;
      }
    }
    if (!nearest) return null;
    nearest.lastHitByPlayerTimer = 5.0;
    wreckRacer(nearest, player);
    return nearest.id;
  }

  function setDebrisVisible(flag) {
    debrisVisible = Boolean(flag);
    debrisGroup.visible = debrisVisible;
  }

  function setShadowsEnabled(flag) {
    const on = Boolean(flag);
    for (const rig of rigPool.values()) {
      if (typeof rig.setContactAoVisible === 'function') {
        rig.setContactAoVisible(on);
      }
      let wheelShadowIdx = 0;
      rig.root.traverse((obj) => {
        if (obj.userData && obj.userData._fgShadowCaster) {
          obj.castShadow = on;
        }
        if (obj.userData && obj.userData._fgContactShadow) {
          if (wheelShadowIdx < 4) {
            const w = rig.wheels[wheelShadowIdx];
            obj.visible = on && Boolean(w && !w.detached);
            wheelShadowIdx += 1;
          } else {
            obj.visible = on;
          }
        }
      });
    }
  }

  function getSnapshot() {
    const player = racers[0];
    const distToFinish = Number.isFinite(currentMode.targetDist)
      ? Math.max(0, Math.round(currentMode.targetDist - Math.max(0, player ? player.totalProgress : 0)))
      : Math.max(0, Math.round(player ? player.totalProgress : 0));
    const lap = Math.max(1, Math.floor(Math.max(0, player ? player.totalProgress : 0) / TRACK_LENGTH) + 1);
    let debrisActive = 0;
    for (let i = 0; i < MAX_DEBRIS; i += 1) {
      if (debrisPool[i].active) debrisActive += 1;
    }
    let barrelsAlive = 0;
    for (let i = 0; i < track.barrels.length; i += 1) {
      if (track.barrels[i].alive) barrelsAlive += 1;
    }
    const pSusp = player ? player.suspension : null;
    const wheelCompression = pSusp
      ? [
          Number(pSusp.compression[0].toFixed(3)),
          Number(pSusp.compression[1].toFixed(3)),
          Number(pSusp.compression[2].toFixed(3)),
          Number(pSusp.compression[3].toFixed(3)),
        ]
      : [0.5, 0.5, 0.5, 0.5];
    const vfxStats = vfx && typeof vfx.getStats === 'function' ? vfx.getStats() : null;
    return {
      player,
      racers,
      mode: currentMode,
      rigId: playerRigId,
      raceTimeMs,
      gateCrossed,
      distanceToFinishM: distToFinish,
      lap,
      totalLaps: currentMode.laps,
      shakeTrauma,
      lockedTargetIdx,
      lockedBarrelIdx,
      lockedWorldPos,
      hitMarkerTimer,
      hazardProximity,
      debrisActive,
      barrelsAlive,
      repairCooldownMax: REPAIR_COOLDOWN_SEC,
      rocketMaxCharges: ROCKET_MAX_CHARGES,
      rocketRechargeSec: ROCKET_RECHARGE_SEC,
      runEnded,
      slipAngle: Number((player ? player.slipAngle : 0).toFixed(4)),
      isDrifting: Boolean(player && player.isDrifting),
      suspHeave: Number((pSusp ? pSusp.heave : 0).toFixed(4)),
      suspRoll: Number((pSusp ? pSusp.roll : 0).toFixed(4)),
      suspPitch: Number((pSusp ? pSusp.pitch : 0).toFixed(4)),
      wheelCompression,
      surfaceType: player ? player.surfaceType : 'dirt',
      dustActive: vfxStats ? vfxStats.tireDustActive : 0,
      skidMarksActive: vfxStats ? vfxStats.skidMarksActive : 0,
    };
  }

  function dispose() {
    clearDebrisAndRockets();
    for (const rig of rigPool.values()) {
      scene.remove(rig.root);
      rig.dispose();
    }
    rigPool.clear();
    for (let i = 0; i < rocketPool.length; i += 1) {
      const disp = rocketPool[i].visual.disposables;
      for (let d = 0; d < disp.length; d += 1) disp[d].dispose();
    }
    scene.remove(debrisGroup, rocketGroup);
  }

  initRace({ rigId: 'red-viper', mode: 'gauntlet' });

  return {
    initRace,
    step,
    stepShowcase,
    teleportToZone,
    triggerDrift,
    triggerFlatTire: (wheelIdx = -1) => triggerFlatTire(racers[0], wheelIdx),
    triggerWreckNearest,
    triggerRepair,
    fireRocket: () => launchRocket(racers[0], lockedTargetIdx),
    setDebrisVisible,
    setShadowsEnabled,
    getSnapshot,
    getRig: (id) => rigPool.get(id),
    dispose,
  };
}
