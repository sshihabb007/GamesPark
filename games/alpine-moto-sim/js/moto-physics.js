import {
  THREE,
} from '../../../js/three-realism-suite.js';
import {
  BIKES,
  BIKE_BY_ID,
  AI_RIDER_PRESETS,
  createMotorcycleRig,
} from './bikes.js';
import {
  ASPHALT_HALF_WIDTH,
  SHOULDER_HALF_WIDTH,
} from './mountain-track.js';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export const MODES = Object.freeze({
  cruise: Object.freeze({
    id: 'cruise',
    name: 'Alpine Cruise',
    laps: Infinity,
    timed: false,
    hasPosition: false,
  }),
  'time-trial': Object.freeze({
    id: 'time-trial',
    name: 'Mountain Time Trial',
    laps: 1,
    timed: true,
    hasPosition: false,
  }),
  'pack-race': Object.freeze({
    id: 'pack-race',
    name: '8-Rider Pack Race',
    laps: 2,
    timed: true,
    hasPosition: true,
  }),
});

export function createMotoSimulation({
  track,
  scene,
  tireVfx = null,
  audio = null,
  onEvent = null,
  onFinish = null,
}) {
  const trackLen = track.length;

  let activeBikeId = BIKES[0].id;
  let activeMode = MODES.cruise;
  let gearboxMode = 'auto';
  let assists = {
    abs: true,
    tcs: true,
    wheelie: true,
    headlight: false,
  };
  let cameraMode = 'chase';
  let volumetricEnabled = true;
  let shadowsEnabled = true;
  let contactAoEnabled = true;

  let riders = [];
  let raceTimeMs = 0;
  let currentLapStartMs = 0;
  let bestLapMs = 0;
  let finishTriggered = false;
  let vfxDustCooldown = 0;
  let vfxSkidCooldown = 0;

  const _sampleA = {};
  const _sampleB = {};
  const _wheelPts = [
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
  ];

  function emitEvent(type, payload = {}) {
    if (typeof onEvent === 'function') {
      onEvent(type, payload);
    }
  }

  function clearRiders() {
    for (let i = 0; i < riders.length; i += 1) {
      if (riders[i].rig) {
        riders[i].rig.dispose();
      }
    }
    riders = [];
  }

  function makeRiderState({
    id,
    callsign,
    isPlayer,
    bikeSpec,
    rig,
    startS,
    startLat,
    targetCruiseKmh,
    laneSign,
  }) {
    const sp = track.sampleAt(startS);
    return {
      id,
      callsign,
      isPlayer,
      bikeId: bikeSpec.id,
      spec: bikeSpec,
      rig,
      s: track.wrapS(startS),
      totalS: startS,
      lateral: startLat,
      latVel: 0,
      speedMs: isPlayer ? 0 : targetCruiseKmh / 3.6,
      speedKmh: isPlayer ? 0 : targetCruiseKmh,
      maxSpeedKmh: bikeSpec.perf.maxSpeedKmh,
      gear: isPlayer ? 1 : 3,
      rpm: bikeSpec.perf.idleRpm,
      maxRpm: bikeSpec.perf.maxRpm,
      redlineRpm: bikeSpec.perf.redlineRpm,
      engineRunning: true,
      crankTimer: 0,
      clutch: 0,
      throttle: 0,
      brake: 0,
      steerInput: 0,
      leanAngle: 0,
      steerAngle: 0,
      slipAngle: 0,
      isDrifting: false,
      driftTimer: 0,
      driftScoreBank: 0,
      wheeliePitch: 0,
      wheelieVel: 0,
      isWheelie: false,
      wheelieDuration: 0,
      bestWheelieSec: 0,
      wasWheelie: false,
      forcedDriftTimer: 0,
      forcedWheelieTimer: 0,
      absTriggered: false,
      tcsTriggered: false,
      frontComp: 0,
      frontVel: 0,
      rearComp: 0,
      rearVel: 0,
      suspHeave: 0,
      suspPitch: 0,
      suspRoll: 0,
      wheelCompression: [0, 0],
      wheelSpin: 0,
      surfaceType: 'asphalt',
      stuntScore: 0,
      distanceM: 0,
      lap: 1,
      position: 1,
      finished: false,
      targetCruiseKmh,
      preferredLat: startLat,
      laneSign,
      aiPassTimer: 0,
      worldPos: { x: sp.x + sp.rx * startLat, y: sp.y, z: sp.z + sp.rz * startLat },
      yaw: sp.yaw,
      slopePitch: Math.atan(sp.slope || 0),
    };
  }

  function applyRigVisualSettings(rig, isPlayer) {
    if (!rig) return;
    rig.setShadowsEnabled(shadowsEnabled);
    rig.setContactAoVisible(contactAoEnabled);
    const baseBeam = isPlayer
      ? (assists.headlight ? 1.25 : 0.36)
      : 0.24;
    rig.setHeadlightIntensity(volumetricEnabled ? baseBeam : 0);
    if (isPlayer) {
      rig.setCockpitVisible(cameraMode === 'cockpit');
    }
  }

  function syncRiderMesh(r) {
    track.sampleAt(r.s, _sampleA);
    const bump = track.getSurfaceBump(r.s, r.lateral);
    const wx = _sampleA.x + _sampleA.rx * r.lateral;
    const wy = _sampleA.y + bump;
    const wz = _sampleA.z + _sampleA.rz * r.lateral;
    const visualYaw = _sampleA.yaw - r.slipAngle * 0.72 - r.latVel * 0.025;
    const slopePitch = Math.atan(_sampleA.slope || 0);

    r.worldPos.x = wx;
    r.worldPos.y = wy;
    r.worldPos.z = wz;
    r.yaw = visualYaw;
    r.slopePitch = slopePitch;

    const beamIntensity = volumetricEnabled
      ? (r.isPlayer ? (assists.headlight ? 1.25 : 0.36) : 0.24)
      : 0;

    r.rig.updatePose({
      x: wx,
      y: wy,
      z: wz,
      yaw: visualYaw,
      slopePitch,
      leanAngle: r.leanAngle,
      wheeliePitch: r.wheeliePitch,
      steerAngle: r.steerAngle,
      frontComp: r.frontComp,
      rearComp: r.rearComp,
      chassisHeave: r.suspHeave,
      chassisPitch: r.suspPitch,
      wheelSpin: r.wheelSpin,
      speedKmh: r.speedKmh,
      rpm: r.rpm,
      maxRpm: r.maxRpm,
      throttle: r.throttle,
      brake: r.brake,
      clutch: r.clutch,
      gear: r.gear,
      headlightOn: r.isPlayer ? assists.headlight : false,
      beamIntensity,
      cockpitMode: r.isPlayer && cameraMode === 'cockpit',
    });
  }

  function initRide({ bikeId, mode, gearbox, assists: nextAssists, camMode } = {}) {
    if (bikeId && BIKE_BY_ID[bikeId]) activeBikeId = bikeId;
    if (mode && MODES[mode]) activeMode = MODES[mode];
    if (gearbox === 'auto' || gearbox === 'manual') gearboxMode = gearbox;
    if (camMode === 'chase' || camMode === 'cockpit') cameraMode = camMode;
    if (nextAssists && typeof nextAssists === 'object') {
      assists = {
        abs: nextAssists.abs !== undefined ? Boolean(nextAssists.abs) : assists.abs,
        tcs: nextAssists.tcs !== undefined ? Boolean(nextAssists.tcs) : assists.tcs,
        wheelie: nextAssists.wheelie !== undefined ? Boolean(nextAssists.wheelie) : assists.wheelie,
        headlight: nextAssists.headlight !== undefined ? Boolean(nextAssists.headlight) : assists.headlight,
      };
    }

    clearRiders();
    if (tireVfx && typeof tireVfx.clear === 'function') {
      tireVfx.clear();
    }

    raceTimeMs = 0;
    currentLapStartMs = 0;
    bestLapMs = 0;
    finishTriggered = false;
    vfxDustCooldown = 0;
    vfxSkidCooldown = 0;

    const playerSpec = BIKE_BY_ID[activeBikeId] || BIKES[0];
    const playerRig = createMotorcycleRig(playerSpec, {
      isPlayer: true,
      includeCockpit: true,
      includeHeadlightBeam: true,
    });
    scene.add(playerRig.root);
    applyRigVisualSettings(playerRig, true);

    const playerStartLat = activeMode.id === 'pack-race' ? 1.85 : 1.75;
    const player = makeRiderState({
      id: 'player',
      callsign: 'YOU',
      isPlayer: true,
      bikeSpec: playerSpec,
      rig: playerRig,
      startS: 0,
      startLat: playerStartLat,
      targetCruiseKmh: 0,
      laneSign: 1,
    });
    player.gear = gearboxMode === 'manual' ? 1 : 1;
    player.engineRunning = true;
    riders.push(player);

    for (let i = 0; i < AI_RIDER_PRESETS.length; i += 1) {
      const preset = AI_RIDER_PRESETS[i];
      const spec = BIKE_BY_ID[preset.bikeId] || BIKES[i % BIKES.length];
      const aiRig = createMotorcycleRig(spec, {
        isPlayer: false,
        includeCockpit: false,
        includeHeadlightBeam: true,
        plateText: preset.plate,
        colorOverrides: {
          primary: preset.primary,
          helmet: preset.helmet,
          riderJacket: preset.jacket,
        },
      });
      scene.add(aiRig.root);
      applyRigVisualSettings(aiRig, false);

      let startS = 14 + i * 11;
      let startLat = i % 2 === 0 ? -1.85 : 1.85;
      let cruiseKmh = 104 + (i % 4) * 14;

      if (activeMode.id === 'pack-race') {
        startS = 7 + i * 6.5;
        startLat = i % 2 === 0 ? -1.9 : 1.9;
        cruiseKmh = 136 + i * 6.5;
      } else if (activeMode.id === 'time-trial') {
        startS = 190 + i * 310;
        startLat = -2.25;
        cruiseKmh = 86 + (i % 3) * 12;
      } else {
        startS = 42 + i * 285;
        startLat = i % 2 === 0 ? -2.05 : 2.15;
        cruiseKmh = 92 + (i % 4) * 14;
      }

      const ai = makeRiderState({
        id: `ai-${i + 1}`,
        callsign: preset.callsign,
        isPlayer: false,
        bikeSpec: spec,
        rig: aiRig,
        startS,
        startLat,
        targetCruiseKmh: cruiseKmh,
        laneSign: startLat < 0 ? -1 : 1,
      });
      if (activeMode.id === 'pack-race') {
        ai.speedMs = 0;
        ai.speedKmh = 0;
      }
      riders.push(ai);
    }

    for (let i = 0; i < riders.length; i += 1) {
      syncRiderMesh(riders[i]);
    }
    updatePositions();
    return getSnapshot();
  }

  function updatePositions() {
    const sorted = riders
      .slice()
      .sort((a, b) => b.totalS - a.totalS);
    for (let i = 0; i < sorted.length; i += 1) {
      sorted[i].position = i + 1;
    }
  }

  function toggleStarter() {
    const p = riders[0];
    if (!p) return false;
    if (p.crankTimer > 0) return true;
    if (p.engineRunning) {
      p.engineRunning = false;
      p.rpm = 0;
      audio?.playEngineKill();
      emitEvent('engine-kill');
      return false;
    }
    p.crankTimer = 0.56;
    audio?.playStarterCrank(0.6);
    emitEvent('engine-crank');
    return true;
  }

  function shiftGear(dir) {
    const p = riders[0];
    if (!p) return 0;
    const prev = p.gear;
    const next = clamp(prev + (dir >= 0 ? 1 : -1), 0, 6);
    if (next !== prev) {
      p.gear = next;
      if (p.engineRunning) {
        audio?.playGearShift(dir >= 0 ? 1 : -1);
      }
      emitEvent('gear-shift', { gear: next, dir });
    }
    return p.gear;
  }

  function setGearbox(mode) {
    if (mode !== 'auto' && mode !== 'manual') return gearboxMode;
    gearboxMode = mode;
    const p = riders[0];
    if (p && gearboxMode === 'auto') {
      if (!p.engineRunning && p.crankTimer <= 0) {
        p.engineRunning = true;
        p.rpm = p.spec.perf.idleRpm;
      }
      if (p.gear === 0) p.gear = 1;
    }
    return gearboxMode;
  }

  function setAssist(name, value) {
    if (!(name in assists)) return false;
    assists[name] = value === undefined ? !assists[name] : Boolean(value);
    if (name === 'headlight' && riders[0]) {
      applyRigVisualSettings(riders[0].rig, true);
    }
    return assists[name];
  }

  function setCameraMode(mode) {
    if (mode !== 'chase' && mode !== 'cockpit') return cameraMode;
    cameraMode = mode;
    if (riders[0]) {
      riders[0].rig.setCockpitVisible(cameraMode === 'cockpit');
    }
    return cameraMode;
  }

  function setVisualFlags({ volumetric, shadows, contactAo } = {}) {
    if (volumetric !== undefined) volumetricEnabled = Boolean(volumetric);
    if (shadows !== undefined) shadowsEnabled = Boolean(shadows);
    if (contactAo !== undefined) contactAoEnabled = Boolean(contactAo);
    for (let i = 0; i < riders.length; i += 1) {
      applyRigVisualSettings(riders[i].rig, riders[i].isPlayer);
    }
  }

  function stepSuspension2W(r, dt, accelNorm, brakeNorm, roadSlopeDiff) {
    const frontS = track.wrapS(r.s + 0.78);
    const rearS = track.wrapS(r.s - 0.76);
    const frontBump = track.getSurfaceBump(frontS, r.lateral);
    const rearBump = track.getSurfaceBump(rearS, r.lateral);

    const kFront = 128;
    const cFront = 15.5;
    const kRear = 142;
    const cRear = 16.5;

    const diveLoad = brakeNorm * 0.088 - accelNorm * 0.044;
    const squatLoad = accelNorm * 0.056 - brakeNorm * 0.036;
    const cornerLoad = Math.abs(r.leanAngle) * 0.032;

    const frontTarget = r.isWheelie
      ? -0.075
      : clamp(frontBump * 0.85 + diveLoad + cornerLoad - roadSlopeDiff * 0.08, -0.09, 0.11);
    const rearTarget = clamp(
      rearBump * 0.85 + squatLoad + cornerLoad + (r.isWheelie ? 0.048 : 0) + roadSlopeDiff * 0.06,
      -0.08,
      0.11
    );

    r.frontVel += ((frontTarget - r.frontComp) * kFront - r.frontVel * cFront) * dt;
    r.frontComp = clamp(r.frontComp + r.frontVel * dt, -0.10, 0.12);

    r.rearVel += ((rearTarget - r.rearComp) * kRear - r.rearVel * cRear) * dt;
    r.rearComp = clamp(r.rearComp + r.rearVel * dt, -0.09, 0.11);

    r.suspHeave = (r.frontComp + r.rearComp) * 0.5;
    r.suspPitch = (r.rearComp - r.frontComp) * 0.52;
    r.suspRoll = r.leanAngle;
    r.wheelCompression[0] = r.frontComp;
    r.wheelCompression[1] = r.rearComp;
  }

  function stepPlayer(p, dt, input) {
    const perf = p.spec.perf;
    track.sampleAt(p.s, _sampleA);
    track.sampleAt(p.s + 6.0, _sampleB);

    const surface = track.getSurfaceType(p.s, p.lateral);
    p.surfaceType = surface;

    let throttleIn = clamp(Number(input.throttleAuthority ?? (input.throttle ? 1 : 0)) || 0, 0, 1);
    let brakeIn = clamp(Number(input.brakeAuthority ?? (input.brake ? 1 : 0)) || 0, 0, 1);
    let steerIn = clamp(Number(input.steer) || 0, -1, 1);
    let wheelieIn = Boolean(input.wheelie);
    let clutchIn = clamp(Number(input.clutch) || 0, 0, 1);

    if (input.shiftUp) shiftGear(1);
    if (input.shiftDown) shiftGear(-1);
    if (input.starterPressed) toggleStarter();

    if (p.forcedDriftTimer > 0) {
      p.forcedDriftTimer = Math.max(0, p.forcedDriftTimer - dt);
      throttleIn = Math.max(throttleIn, 0.88);
      if (Math.abs(steerIn) < 0.25) steerIn = 0.78;
      if (p.speedMs < 24) p.speedMs = 24;
    }

    if (p.forcedWheelieTimer > 0) {
      p.forcedWheelieTimer = Math.max(0, p.forcedWheelieTimer - dt);
      throttleIn = Math.max(throttleIn, 0.92);
      wheelieIn = true;
      if (p.speedMs < 19) p.speedMs = 19;
    }

    if (p.crankTimer > 0) {
      p.crankTimer = Math.max(0, p.crankTimer - dt);
      p.rpm = 520 + Math.sin(raceTimeMs * 0.04) * 90;
      if (p.crankTimer <= 0) {
        p.engineRunning = true;
        p.rpm = perf.idleRpm + 750;
        emitEvent('engine-started');
      }
    } else if (!p.engineRunning && gearboxMode === 'auto' && throttleIn > 0.2) {
      p.engineRunning = true;
      p.rpm = perf.idleRpm;
    }

    if (gearboxMode === 'auto') {
      clutchIn = p.speedMs < 2.2 && throttleIn > 0.05 ? clamp(1 - p.speedMs / 2.2, 0, 0.65) : 0;
    }

    p.throttle = throttleIn;
    p.brake = brakeIn;
    p.clutch = clutchIn;
    p.steerInput = steerIn;

    const maxSpeedMs = perf.maxSpeedKmh / 3.6;
    const gearRatio = perf.gearRatios[p.gear] || 0;
    const driveCoupled = p.engineRunning && p.gear > 0 && clutchIn < 0.92;
    const clutchEngage = driveCoupled ? 1 - clutchIn * 0.9 : 0;

    if (gearboxMode === 'auto' && p.engineRunning) {
      if (p.gear === 0 && throttleIn > 0.1) p.gear = 1;
      const wheelRpmNow = p.gear > 0 ? (p.speedMs / maxSpeedMs) * perf.maxRpm * (gearRatio / perf.gearRatios[6]) : 0;
      if (p.gear > 0 && p.gear < 6 && wheelRpmNow > perf.redlineRpm * 0.96 && throttleIn > 0.2) {
        shiftGear(1);
      } else if (p.gear > 1 && wheelRpmNow < perf.idleRpm * 2.15 && (brakeIn > 0.1 || throttleIn < 0.25)) {
        shiftGear(-1);
      }
    }

    const activeRatio = perf.gearRatios[p.gear] || 0;
    const targetWheelRpm =
      p.gear > 0
        ? clamp(
            perf.idleRpm + (p.speedMs / maxSpeedMs) * (perf.maxRpm - perf.idleRpm) * (activeRatio / perf.gearRatios[6]) * 0.96,
            perf.idleRpm,
            perf.maxRpm * 1.03
          )
        : perf.idleRpm;

    if (!p.engineRunning && p.crankTimer <= 0) {
      p.rpm = lerp(p.rpm, 0, clamp(dt * 7, 0, 1));
    } else if (p.crankTimer <= 0) {
      const freeRevTarget = perf.idleRpm + throttleIn * (perf.maxRpm - perf.idleRpm) * 0.94;
      const desiredRpm =
        p.gear === 0
          ? freeRevTarget
          : lerp(targetWheelRpm + throttleIn * 420, freeRevTarget, clutchIn);
      p.rpm = lerp(p.rpm, clamp(desiredRpm, perf.idleRpm * 0.85, perf.maxRpm * 1.02), clamp(dt * 11, 0, 1));
    }

    let surfGrip = perf.grip;
    let surfDrag = 0.0;
    if (surface === 'gravel') {
      surfGrip *= perf.offRoadGrip || 0.72;
      surfDrag = 2.4;
    } else if (surface === 'wet') {
      surfGrip *= 0.78;
      surfDrag = 0.45;
    }

    const torqueCurve = 0.72 + 0.42 * Math.sin(clamp(p.rpm / perf.maxRpm, 0, 1) * Math.PI * 0.85);
    const gearMult = p.gear > 0 ? clamp(activeRatio / 1.75, 0.56, 1.55) : 0;
    let driveAccel = throttleIn * clutchEngage * perf.accelForce * torqueCurve * gearMult;

    if (p.gear > 0 && p.speedMs > maxSpeedMs * (perf.gearRatios[6] / activeRatio) * 1.08) {
      driveAccel *= 0.12;
    }

    p.tcsTriggered = false;
    const rearBreakawayDemand =
      throttleIn * (0.45 + Math.abs(steerIn) * 0.85) * (surface === 'asphalt' ? 1 : 1.38) * (p.speedMs > 9 ? 1 : 0.4);
    if (assists.tcs && p.forcedDriftTimer <= 0 && rearBreakawayDemand > 0.82 && driveCoupled) {
      p.tcsTriggered = true;
      driveAccel *= 0.74;
    }

    p.absTriggered = false;
    let brakeDecel = brakeIn * perf.brakeForce * clamp(surfGrip, 0.65, 1.15);
    if (brakeIn > 0.68 && p.speedMs > 10) {
      if (assists.abs) {
        if (surface !== 'asphalt' || brakeIn > 0.88) {
          p.absTriggered = true;
          audio?.playAbsPulse();
        }
        brakeDecel *= 1.04;
      } else {
        brakeDecel *= 0.86;
      }
    }

    const aeroDrag = 0.0048 * p.speedMs * p.speedMs + 0.52 + surfDrag;
    const slopeGravity = 9.81 * clamp(_sampleA.slope || 0, -0.25, 0.25) * 0.72;
    const engineBrake = driveCoupled && throttleIn < 0.05 ? 1.85 : 0;

    let netAccel = driveAccel - brakeDecel - aeroDrag - engineBrake - slopeGravity;
    if (p.speedMs <= 0.05 && netAccel < 0) netAccel = 0;

    p.speedMs = clamp(p.speedMs + netAccel * dt, 0, maxSpeedMs * 1.04);
    p.speedKmh = p.speedMs * 3.6;

    const maxLeanRad = perf.leanMaxDeg * DEG_TO_RAD;
    const speedAuthority = clamp(p.speedMs / 10.5, 0.14, 1.0);
    const targetLean = steerIn * maxLeanRad * speedAuthority * (p.isWheelie ? 0.42 : 1.0);
    const leanAlpha = 1 - Math.exp(-perf.leanRate * dt);
    p.leanAngle = lerp(p.leanAngle, targetLean, leanAlpha);

    const counterSteerFactor = p.speedMs > 9.5 ? -0.18 : 0.36;
    const targetSteer = clamp(steerIn * counterSteerFactor + p.slipAngle * 0.58, -0.45, 0.45);
    p.steerAngle = lerp(p.steerAngle, targetSteer, clamp(dt * 12, 0, 1));

    const allowPowerslide =
      p.forcedDriftTimer > 0 ||
      (!assists.tcs && throttleIn > 0.52 && Math.abs(steerIn) > 0.35 && p.speedMs > 12) ||
      (!assists.abs && brakeIn > 0.72 && Math.abs(steerIn) > 0.22 && p.speedMs > 14) ||
      (surface !== 'asphalt' && Math.abs(steerIn) > 0.55 && throttleIn > 0.55 && p.speedMs > 15);

    const targetSlip = allowPowerslide
      ? clamp(
          (steerIn !== 0 ? Math.sign(steerIn) : 1) *
            (p.forcedDriftTimer > 0 ? 0.34 : 0.22 + throttleIn * 0.16 + (surface === 'wet' ? 0.08 : 0)),
          -0.46,
          0.46
        )
      : 0;
    p.slipAngle = lerp(p.slipAngle, targetSlip, clamp(dt * (allowPowerslide ? 7.2 : 9.5), 0, 1));
    p.isDrifting = Math.abs(p.slipAngle) > 0.14 && p.speedMs > 10;

    if (p.isDrifting) {
      p.driftTimer += dt;
      const pts = Math.round(dt * 140 * (1 + Math.abs(p.slipAngle) * 2));
      p.stuntScore += pts;
      p.driftScoreBank += pts;
    } else if (p.driftTimer > 0) {
      if (p.driftTimer > 0.55 && p.driftScoreBank >= 50) {
        audio?.playBonusChime();
        emitEvent('drift-complete', { points: p.driftScoreBank, sec: p.driftTimer });
      }
      p.driftTimer = 0;
      p.driftScoreBank = 0;
    }

    const canWheelie =
      p.forcedWheelieTimer > 0 ||
      (wheelieIn && p.engineRunning && p.speedMs > 3.5 && throttleIn > 0.22 && brakeIn < 0.15);

    if (canWheelie) {
      const targetPitch = assists.wheelie
        ? (p.forcedWheelieTimer > 0 ? 0.40 : 0.42)
        : clamp(0.46 + throttleIn * 0.18 * perf.wheelieTorque, 0.36, 0.64);
      const springK = assists.wheelie ? 28 : 20;
      const dampC = assists.wheelie ? 7.8 : 4.8;
      p.wheelieVel += ((targetPitch - p.wheeliePitch) * springK - p.wheelieVel * dampC) * dt;
      p.wheeliePitch = clamp(p.wheeliePitch + p.wheelieVel * dt, 0, 0.68);
    } else {
      const dropK = 36 + brakeIn * 26;
      p.wheelieVel += ((0 - p.wheeliePitch) * dropK - p.wheelieVel * 8.5) * dt;
      p.wheeliePitch = clamp(p.wheeliePitch + p.wheelieVel * dt, 0, 0.68);
      if (p.wheeliePitch < 0.015 && Math.abs(p.wheelieVel) < 0.25) {
        p.wheeliePitch = 0;
        p.wheelieVel = 0;
      }
    }

    p.isWheelie = p.wheeliePitch > 0.14;
    if (p.isWheelie) {
      p.wheelieDuration += dt;
      if (p.wheelieDuration > p.bestWheelieSec) p.bestWheelieSec = p.wheelieDuration;
      const bonusMult = assists.wheelie ? 1.0 : 1.5;
      p.stuntScore += Math.round(dt * 125 * bonusMult);
    } else {
      if (p.wasWheelie && p.wheelieDuration > 0.6) {
        audio?.playTireChirp(0.65);
        audio?.playBonusChime();
        emitEvent('wheelie-complete', {
          sec: Number(p.wheelieDuration.toFixed(1)),
          points: Math.round(p.wheelieDuration * 125),
        });
      }
      p.wheelieDuration = 0;
    }
    p.wasWheelie = p.isWheelie;

    const lateralSpeed = Math.tan(p.leanAngle) * (0.45 + Math.min(1, p.speedMs / 24) * 10.6);
    const centripetalPush = -(_sampleA.curvature || 0) * p.speedMs * p.speedMs * 0.26;
    const targetLatVel = lateralSpeed + centripetalPush + p.slipAngle * 4.2;
    p.latVel = lerp(p.latVel, targetLatVel, clamp(dt * 7.8, 0, 1));
    p.lateral += p.latVel * dt;

    const maxLat = SHOULDER_HALF_WIDTH - 0.18;
    if (Math.abs(p.lateral) > maxLat) {
      p.lateral = Math.sign(p.lateral) * maxLat;
      if (Math.abs(p.latVel) > 1.8 && p.speedMs > 8) {
        p.speedMs *= 0.88;
        audio?.playImpact(clamp(Math.abs(p.latVel) / 8, 0.35, 1.0));
        if (tireVfx) {
          tireVfx.emitPlume(p.worldPos.x, p.worldPos.y + 0.5, p.worldPos.z, 0, 1.2, 0, 'sparks', 0.9);
        }
      }
      p.latVel *= -0.25;
    }

    const ds = p.speedMs * dt;
    p.distanceM += ds;
    p.totalS += ds;
    const prevS = p.s;
    p.s = track.wrapS(p.s + ds);
    p.wheelSpin = (p.wheelSpin + ds / 0.34) % (Math.PI * 200);

    const slopeDiff = (_sampleB.slope || 0) - (_sampleA.slope || 0);
    stepSuspension2W(p, dt, throttleIn * clutchEngage, brakeIn, slopeDiff);

    if (prevS > trackLen * 0.85 && p.s < trackLen * 0.15 && p.totalS > trackLen * 0.5) {
      const lapDuration = Math.max(1000, raceTimeMs - currentLapStartMs);
      currentLapStartMs = raceTimeMs;
      if (bestLapMs === 0 || lapDuration < bestLapMs) {
        bestLapMs = lapDuration;
      }
      p.lap += 1;

      if (activeMode.laps !== Infinity && p.lap > activeMode.laps && !finishTriggered) {
        p.lap = activeMode.laps;
        p.finished = true;
        finishTriggered = true;
        audio?.playLapChime(true);
        emitEvent('finish', { lapMs: lapDuration });
        if (typeof onFinish === 'function') {
          onFinish({
            mode: activeMode.id,
            bikeId: activeBikeId,
            gearbox: gearboxMode,
            position: p.position,
            timeMs: Math.round(raceTimeMs),
            bestLapMs: Math.round(bestLapMs),
            distanceKm: Number((p.distanceM / 1000).toFixed(2)),
            stuntScore: Math.round(p.stuntScore),
            wheelieSec: Number(p.bestWheelieSec.toFixed(1)),
            won: activeMode.id === 'pack-race' ? p.position === 1 : true,
            completed: true,
          });
        }
      } else {
        audio?.playLapChime(false);
        emitEvent('lap', { lap: p.lap, lapMs: lapDuration });
      }
    }

    syncRiderMesh(p);

    if (tireVfx && p.speedMs > 4.5) {
      vfxDustCooldown -= dt;
      vfxSkidCooldown -= dt;
      p.rig.getWheelContactPoints(_wheelPts);
      const frontPt = _wheelPts[0];
      const rearPt = _wheelPts[1];

      const backVx = -_sampleA.tx * p.speedMs * 0.24;
      const backVz = -_sampleA.tz * p.speedMs * 0.24;

      if (vfxDustCooldown <= 0) {
        if (surface === 'wet') {
          const spraySide = (Math.random() < 0.5 ? -1 : 1) * 0.22;
          const sprayIntensity = clamp(p.speedMs / 115, 0.08, 0.20);
          tireVfx.emitPlume(
            rearPt.x + _sampleA.rx * spraySide,
            rearPt.y + 0.02,
            rearPt.z + _sampleA.rz * spraySide,
            backVx * 0.42 + _sampleA.rx * spraySide * 1.4,
            0.24,
            backVz * 0.42 + _sampleA.rz * spraySide * 1.4,
            'wet',
            sprayIntensity
          );
          if (!p.isWheelie && p.speedMs > 16) {
            tireVfx.emitPlume(
              frontPt.x - _sampleA.rx * spraySide * 0.7,
              frontPt.y + 0.02,
              frontPt.z - _sampleA.rz * spraySide * 0.7,
              backVx * 0.30 - _sampleA.rx * spraySide * 1.1,
              0.16,
              backVz * 0.30 - _sampleA.rz * spraySide * 1.1,
              'wet',
              sprayIntensity * 0.55
            );
          }
          vfxDustCooldown = 0.092;
        } else if (surface === 'gravel') {
          tireVfx.emitPlume(rearPt.x, rearPt.y, rearPt.z, backVx, 1.0, backVz, 'gravel', clamp(p.speedMs / 28, 0.42, 1.1));
          vfxDustCooldown = 0.048;
        } else if (p.isDrifting || (!assists.abs && brakeIn > 0.75 && p.speedMs > 12)) {
          tireVfx.emitPlume(rearPt.x, rearPt.y, rearPt.z, backVx * 0.45, 0.85, backVz * 0.45, 'smoke', clamp(0.62 + Math.abs(p.slipAngle) * 1.8, 0.55, 1.35));
          vfxDustCooldown = 0.038;
        }
      }

      if (vfxSkidCooldown <= 0) {
        const shouldSkid =
          p.isDrifting ||
          (!assists.abs && brakeIn > 0.72 && p.speedMs > 11) ||
          surface === 'gravel' ||
          surface === 'wet';
        if (shouldSkid) {
          const skidType = surface === 'wet' ? 'wet' : surface === 'gravel' ? 'gravel' : 'smoke';
          const skidOp = p.isDrifting ? 0.68 : surface === 'wet' ? 0.36 : 0.48;
          tireVfx.emitSkid(rearPt.x, rearPt.y, rearPt.z, p.yaw, 0.28, skidOp, skidType, clamp(p.speedMs * 0.045, 0.55, 1.5));
          vfxSkidCooldown = 0.038;
        }
      }
    }
  }

  function stepAiRider(ai, dt, player, aiIndex) {
    track.sampleAt(ai.s, _sampleA);
    track.sampleAt(ai.s + 32, _sampleB);

    const upcomingCurve = Math.max(Math.abs(_sampleA.curvature || 0), Math.abs(_sampleB.curvature || 0));
    const curveLimitKmh = clamp(188 - upcomingCurve * 9200, 74, ai.spec.perf.maxSpeedKmh * 0.92);

    let desiredKmh = Math.min(ai.targetCruiseKmh, curveLimitKmh);
    if (activeMode.id === 'pack-race' && player) {
      const gapM = ai.totalS - player.totalS;
      if (gapM > 140) desiredKmh *= 0.86;
      else if (gapM < -90) desiredKmh *= 1.14;
    }

    const desiredMs = desiredKmh / 3.6;
    const accel = desiredMs > ai.speedMs ? 9.5 : -13.0;
    ai.speedMs = clamp(ai.speedMs + accel * dt, 0, ai.spec.perf.maxSpeedKmh / 3.6);
    ai.speedKmh = ai.speedMs * 3.6;

    ai.aiPassTimer -= dt;
    if (player && Math.abs(track.signedDeltaS(ai.s, player.s)) < 26 && Math.abs(ai.lateral - player.lateral) < 2.2) {
      ai.preferredLat = player.lateral >= 0 ? -2.25 : 2.25;
      ai.aiPassTimer = 2.6;
    } else if (ai.aiPassTimer <= 0) {
      ai.preferredLat = ai.laneSign * (1.7 + (aiIndex % 3) * 0.45);
    }

    const latErr = ai.preferredLat - ai.lateral;
    ai.latVel = lerp(ai.latVel, clamp(latErr * 2.2, -3.5, 3.5), clamp(dt * 4.5, 0, 1));
    ai.lateral = clamp(ai.lateral + ai.latVel * dt, -ASPHALT_HALF_WIDTH + 0.65, ASPHALT_HALF_WIDTH - 0.65);

    const curveLean = clamp(
      (_sampleA.curvature || 0) * ai.speedMs * ai.speedMs * 0.082 + ai.latVel * 0.06,
      -0.66,
      0.66
    );
    ai.leanAngle = lerp(ai.leanAngle, curveLean, clamp(dt * 5.2, 0, 1));
    ai.steerAngle = clamp(-ai.leanAngle * 0.22, -0.25, 0.25);

    const ds = ai.speedMs * dt;
    ai.s = track.wrapS(ai.s + ds);
    ai.totalS += ds;
    ai.distanceM += ds;
    ai.wheelSpin = (ai.wheelSpin + ds / 0.34) % (Math.PI * 200);
    ai.throttle = accel > 0 ? 0.65 : 0.1;
    ai.brake = accel < -2 ? 0.65 : 0;

    stepSuspension2W(ai, dt, ai.throttle, ai.brake, (_sampleB.slope || 0) - (_sampleA.slope || 0));
    syncRiderMesh(ai);
  }

  function resolveBikeSpacing() {
    const p = riders[0];
    if (!p) return;
    for (let i = 1; i < riders.length; i += 1) {
      const ai = riders[i];
      const ds = track.signedDeltaS(ai.s, p.s);
      const dLat = ai.lateral - p.lateral;
      if (Math.abs(ds) < 2.2 && Math.abs(dLat) < 1.15) {
        const pushDir = dLat >= 0 ? 1 : -1;
        p.lateral = clamp(p.lateral - pushDir * 0.24, -SHOULDER_HALF_WIDTH + 0.3, SHOULDER_HALF_WIDTH - 0.3);
        ai.lateral = clamp(ai.lateral + pushDir * 0.34, -ASPHALT_HALF_WIDTH + 0.5, ASPHALT_HALF_WIDTH - 0.5);
        p.speedMs *= 0.94;
        audio?.playImpact(0.45);
      }
    }
  }

  function step(dt, input = {}) {
    const cdt = clamp(Number(dt) || 0.016, 0.001, 0.05);
    if (riders.length === 0) return getSnapshot();
    raceTimeMs += cdt * 1000;

    const p = riders[0];
    stepPlayer(p, cdt, input);
    for (let i = 1; i < riders.length; i += 1) {
      stepAiRider(riders[i], cdt, p, i);
    }
    resolveBikeSpacing();
    updatePositions();
    return getSnapshot();
  }

  function stepShowcase(dt, elapsedTime = 0) {
    const cdt = clamp(Number(dt) || 0.016, 0.001, 0.05);
    if (riders.length === 0) return getSnapshot();
    const p = riders[0];
    p.s = 4.5;
    p.lateral = 0.0;
    p.speedMs = 0;
    p.speedKmh = 0;
    p.leanAngle = Math.sin(elapsedTime * 0.55) * 0.035;
    p.steerAngle = Math.sin(elapsedTime * 0.4) * 0.14;
    p.wheeliePitch = 0;
    p.suspHeave = Math.sin(elapsedTime * 11.5) * 0.003;
    p.suspPitch = 0;
    p.frontComp = 0;
    p.rearComp = 0;
    p.rpm = p.spec.perf.idleRpm + Math.sin(elapsedTime * 9.0) * 45;
    syncRiderMesh(p);

    for (let i = 1; i < riders.length; i += 1) {
      stepAiRider(riders[i], cdt * 0.65, null, i);
    }
    return getSnapshot();
  }

  function teleportTo(targetS) {
    const p = riders[0];
    if (!p) return getSnapshot();
    p.s = track.wrapS(Number(targetS) || 0);
    p.lateral = 0.4;
    p.latVel = 0;
    p.leanAngle = 0;
    p.slipAngle = 0;
    p.isDrifting = false;
    p.forcedDriftTimer = 0;
    p.wheeliePitch = 0;
    p.wheelieVel = 0;
    p.isWheelie = false;
    p.forcedWheelieTimer = 0;
    p.surfaceType = track.getSurfaceType(p.s, p.lateral);
    syncRiderMesh(p);
    return getSnapshot();
  }

  function triggerDrift(dur = 1.2) {
    const p = riders[0];
    if (!p) return false;
    p.forcedDriftTimer = Math.max(0.2, Number(dur) || 1.2);
    p.engineRunning = true;
    if (p.gear === 0) p.gear = 3;
    if (p.speedMs < 24.5) {
      p.speedMs = 24.5;
      p.speedKmh = p.speedMs * 3.6;
    }
    p.slipAngle = 0.32;
    p.isDrifting = true;
    p.leanAngle = 0.36;
    syncRiderMesh(p);
    if (tireVfx) {
      p.rig.getWheelContactPoints(_wheelPts);
      const rearPt = _wheelPts[1];
      tireVfx.emitPlume(rearPt.x, rearPt.y, rearPt.z, 0, 1.1, 0, 'smoke', 1.35);
      tireVfx.emitSkid(rearPt.x, rearPt.y, rearPt.z, p.yaw, 0.30, 0.72, 'smoke', 1.2);
    }
    emitEvent('drift-start');
    return true;
  }

  function triggerWheelie(dur = 1.2) {
    const p = riders[0];
    if (!p) return false;
    p.forcedWheelieTimer = Math.max(0.2, Number(dur) || 1.2);
    p.engineRunning = true;
    if (p.gear === 0) p.gear = 2;
    if (p.speedMs < 20.0) {
      p.speedMs = 20.0;
      p.speedKmh = p.speedMs * 3.6;
    }
    p.wheeliePitch = 0.38;
    p.isWheelie = true;
    p.frontComp = -0.07;
    p.rearComp = 0.05;
    p.wheelCompression[0] = p.frontComp;
    p.wheelCompression[1] = p.rearComp;
    syncRiderMesh(p);
    emitEvent('wheelie-start');
    return true;
  }

  function getSnapshot() {
    const p = riders[0] || null;
    return {
      mode: activeMode,
      bikeId: activeBikeId,
      gearbox: gearboxMode,
      assists: { ...assists },
      cameraMode,
      raceTimeMs,
      bestLapMs,
      riderCount: riders.length,
      player: p,
      riders,
      slipAngle: p ? p.slipAngle : 0,
      isDrifting: Boolean(p && p.isDrifting),
      isWheelie: Boolean(p && p.isWheelie),
      wheeliePitchDeg: p ? Number((p.wheeliePitch * RAD_TO_DEG).toFixed(1)) : 0,
      leanDeg: p ? Math.round(Math.abs(p.leanAngle * RAD_TO_DEG)) : 0,
      suspHeave: p ? p.suspHeave : 0,
      suspRoll: p ? p.suspRoll : 0,
      suspPitch: p ? p.suspPitch : 0,
      wheelCompression: p ? [p.wheelCompression[0], p.wheelCompression[1]] : [0, 0],
      surfaceType: p ? p.surfaceType : 'asphalt',
    };
  }

  function dispose() {
    clearRiders();
  }

  return {
    initRide,
    step,
    stepShowcase,
    teleportTo,
    triggerDrift,
    triggerWheelie,
    toggleStarter,
    shiftGear,
    setGearbox,
    setAssist,
    setCameraMode,
    setVisualFlags,
    getSnapshot,
    dispose,
  };
}
