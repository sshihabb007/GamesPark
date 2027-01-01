import { AI_ROSTER, getLiveryById } from './gp-bikes.js';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const MAX_LEAN_DEG = 58;
const MAX_LEAN_RAD = MAX_LEAN_DEG * DEG_TO_RAD;

const GEAR_TOP_KMH = Object.freeze([0, 142, 192, 238, 282, 320, 358]);
const GEAR_MIN_KMH = Object.freeze([0, 0, 108, 152, 196, 236, 274]);

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function tireTempClass(tempC) {
  if (tempC < 64) return 'is-cold';
  if (tempC < 96) return 'is-opt';
  if (tempC < 109) return 'is-warm';
  if (tempC < 120) return 'is-hot';
  return 'is-overheat';
}

export function createGpSimulation({
  circuit,
  liveryId = 'mhs-07',
  tcsLevel = 2,
  raceLength = '3',
  callbacks = {},
} = {}) {
  let activeCircuit = circuit;
  let activeLivery = getLiveryById(liveryId);
  let activeTcs = clamp(Math.round(Number(tcsLevel) || 0), 0, 4);
  let activeRaceLength = String(raceLength || '3');
  let totalLaps = activeRaceLength === '5' ? 5 : activeRaceLength === 'time-attack' ? 99 : 3;
  let isTimeAttack = activeRaceLength === 'time-attack';

  let phase = 'showcase';
  let countdownTime = 0;
  let lastLightStep = 0;
  let raceTimeSec = 0;
  let currentLapStartSec = 0;
  let bestLapMs = 0;
  let lapSplitsMs = [];
  let topSpeedKmh = 0;
  let score = 0;
  let overtakes = 0;
  let lastOvertakeAt = -5;
  let simTime = 0;

  const _sampleTmp = {
    x: 0,
    y: 0,
    z: 0,
    tx: 0,
    ty: 0,
    tz: -1,
    rx: 1,
    rz: 0,
    yaw: 0,
    slope: 0,
    curvature: 0,
  };
  const _worldTmp = { x: 0, y: 0, z: 0 };

  function makePlayerState() {
    return {
      id: 'player',
      isPlayer: true,
      number: '07',
      name: 'M. Shihab',
      shortCode: 'SHI',
      team: activeLivery.team,
      s: 0,
      prevS: 0,
      lat: 0,
      latVel: 0,
      speedMs: 0,
      speedKmh: 0,
      gear: 1,
      rpm: 6200,
      throttle: 0,
      brake: 0,
      rearBrake: 0,
      steer: 0,
      tuck: 0,
      leanRad: 0,
      leanDeg: 0,
      leanVel: 0,
      slipAngle: 0,
      isDrifting: false,
      forcedDriftTimer: 0,
      draftAmount: 0,
      draftTargetName: '',
      inSlipstream: false,
      heave: 0,
      heaveVel: 0,
      pitchRad: 0,
      pitchVel: 0,
      frontComp: 0,
      rearComp: 0,
      wheelSpin: 0,
      steerAngle: 0,
      exhaustPop: 0,
      surfaceType: 'asphalt',
      surfaceBump: 0,
      tcsBar: 0,
      awBar: 0,
      ebBar: 0,
      tireTempF: 78,
      tireTempR: 80,
      tireWearF: 0,
      tireWearR: 0,
      tireClassF: 'is-opt',
      tireClassR: 'is-opt',
      lap: 1,
      progress: 0,
      position: 1,
      prevPosition: 1,
      gapSec: 0,
      finished: false,
      finishTimeSec: 0,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      visualYaw: 0,
      tx: 0,
      tz: -1,
      rx: 1,
      rz: 0,
      groundY: 0,
      cornerName: '1 · San Donato',
      cornerIndex: 0,
    };
  }

  const player = makePlayerState();

  const aiRacers = AI_ROSTER.map((entry, idx) => ({
    id: entry.id,
    isPlayer: false,
    rosterIndex: idx,
    number: entry.number,
    name: entry.name,
    shortCode: entry.shortCode,
    team: entry.team,
    skill: entry.skill,
    s: 0,
    prevS: 0,
    lat: 0,
    targetLat: 0,
    laneBias: ((idx % 5) - 2) * 1.05,
    speedMs: 0,
    speedKmh: 0,
    leanRad: 0,
    pitchRad: 0,
    heave: 0,
    wheelSpin: 0,
    tuck: 0,
    brakeIntensity: 0,
    exhaustPop: 0,
    lap: 1,
    progress: 0,
    position: idx + 1,
    finished: false,
    finishTimeSec: 0,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    visualYaw: 0,
    groundY: 0,
    surfaceType: 'asphalt',
    active: true,
    launchDelay: 0.06 + (idx % 4) * 0.045,
    pacePhase: idx * 1.37,
  }));

  const allRacers = [player, ...aiRacers];
  const standings = [...allRacers];
  const prevRankById = new Map();

  function gridSlotCoords(slotIndex) {
    const row = Math.floor(slotIndex / 3);
    const col = slotIndex % 3;
    const lat = (col - 1) * 3.1 + (row % 2) * 0.35;
    const sRaw = -10 - row * 6.5 - col * 1.2;
    return {
      s: activeCircuit.wrapS(sRaw),
      sSigned: sRaw,
      lat,
    };
  }

  function syncTransformFromTrack(racer) {
    const sp = activeCircuit.sampleTrack(racer.s, _sampleTmp);
    activeCircuit.getWorldPos(racer.s, racer.lat, _worldTmp);
    racer.x = _worldTmp.x;
    racer.groundY = _worldTmp.y;
    racer.y = _worldTmp.y;
    racer.z = _worldTmp.z;
    racer.yaw = sp.yaw;
    racer.visualYaw = sp.yaw + (racer.slipAngle || 0);
    if (racer.isPlayer) {
      racer.tx = sp.tx;
      racer.tz = sp.tz;
      racer.rx = sp.rx;
      racer.rz = sp.rz;
      const corner = activeCircuit.getCornerAtS(racer.s);
      racer.cornerName = corner.name;
      racer.cornerIndex = corner.index;
    }
  }

  function resetToGrid({ forShowcase = false } = {}) {
    countdownTime = 0;
    lastLightStep = 0;
    raceTimeSec = 0;
    currentLapStartSec = 0;
    bestLapMs = 0;
    lapSplitsMs = [];
    topSpeedKmh = 0;
    score = 0;
    overtakes = 0;
    lastOvertakeAt = -5;

    isTimeAttack = activeRaceLength === 'time-attack';
    totalLaps = activeRaceLength === '5' ? 5 : isTimeAttack ? 99 : 3;

    const playerGridSlot = isTimeAttack ? 0 : forShowcase ? 0 : 5;
    const pSlot = gridSlotCoords(playerGridSlot);

    player.s = pSlot.s;
    player.prevS = pSlot.s;
    player.lat = forShowcase ? 0 : pSlot.lat;
    player.latVel = 0;
    player.speedMs = 0;
    player.speedKmh = 0;
    player.gear = 1;
    player.rpm = 6200;
    player.throttle = 0;
    player.brake = 0;
    player.rearBrake = 0;
    player.steer = 0;
    player.tuck = 0;
    player.leanRad = 0;
    player.leanDeg = 0;
    player.leanVel = 0;
    player.slipAngle = 0;
    player.isDrifting = false;
    player.forcedDriftTimer = 0;
    player.draftAmount = 0;
    player.draftTargetName = '';
    player.inSlipstream = false;
    player.heave = 0;
    player.heaveVel = 0;
    player.pitchRad = 0;
    player.pitchVel = 0;
    player.frontComp = 0;
    player.rearComp = 0;
    player.steerAngle = 0;
    player.exhaustPop = 0;
    player.surfaceType = activeCircuit.getSurfaceType(player.s, player.lat);
    player.surfaceBump = activeCircuit.getSurfaceBump(player.s, player.lat);
    player.tcsBar = 0;
    player.awBar = 0;
    player.ebBar = 0;
    player.tireTempF = 78;
    player.tireTempR = 80;
    player.tireWearF = 0;
    player.tireWearR = 0;
    player.tireClassF = 'is-opt';
    player.tireClassR = 'is-opt';
    player.lap = 1;
    player.progress = pSlot.sSigned;
    player.position = playerGridSlot + 1;
    player.prevPosition = playerGridSlot + 1;
    player.gapSec = 0;
    player.finished = false;
    player.finishTimeSec = 0;
    player.team = activeLivery.team;
    player.number = activeLivery.id === 'mhs-07' ? '07' : activeLivery.plateNumber;
    syncTransformFromTrack(player);

    let aiSlotCursor = 0;
    for (let i = 0; i < aiRacers.length; i += 1) {
      if (aiSlotCursor === playerGridSlot) aiSlotCursor += 1;
      const slot = gridSlotCoords(aiSlotCursor);
      aiSlotCursor += 1;
      const ai = aiRacers[i];
      ai.active = !isTimeAttack;
      ai.s = slot.s;
      ai.prevS = slot.s;
      ai.lat = slot.lat;
      ai.targetLat = slot.lat;
      ai.speedMs = 0;
      ai.speedKmh = 0;
      ai.leanRad = 0;
      ai.pitchRad = 0;
      ai.heave = 0;
      ai.tuck = 0;
      ai.brakeIntensity = 0;
      ai.exhaustPop = 0;
      ai.lap = 1;
      ai.progress = slot.sSigned;
      ai.finished = false;
      ai.finishTimeSec = 0;
      ai.surfaceType = activeCircuit.getSurfaceType(ai.s, ai.lat);
      syncTransformFromTrack(ai);
    }

    updateStandings(false);
    prevRankById.clear();
    for (let i = 0; i < standings.length; i += 1) {
      prevRankById.set(standings[i].id, i + 1);
    }
    phase = forShowcase ? 'showcase' : 'countdown';
  }

  function setCircuit(nextCircuit) {
    activeCircuit = nextCircuit;
    resetToGrid({ forShowcase: phase === 'showcase' });
  }

  function setLivery(liveryIdNext) {
    activeLivery = getLiveryById(liveryIdNext);
    player.team = activeLivery.team;
    player.number = activeLivery.id === 'mhs-07' ? '07' : activeLivery.plateNumber;
  }

  function setTcsLevel(level) {
    activeTcs = clamp(Math.round(Number(level) || 0), 0, 4);
  }

  function setRaceLength(len) {
    activeRaceLength = String(len || '3');
    isTimeAttack = activeRaceLength === 'time-attack';
    totalLaps = activeRaceLength === '5' ? 5 : isTimeAttack ? 99 : 3;
  }

  function startRace({ skipCountdown = false } = {}) {
    resetToGrid({ forShowcase: false });
    if (skipCountdown) {
      phase = 'racing';
      countdownTime = 4.0;
      lastLightStep = 5;
      if (typeof callbacks.onLightsOut === 'function') callbacks.onLightsOut();
    } else {
      phase = 'countdown';
    }
  }

  function setPaused(paused) {
    if (paused && (phase === 'racing' || phase === 'countdown')) {
      phase = 'paused';
    } else if (!paused && phase === 'paused') {
      phase = countdownTime >= 3.6 ? 'racing' : 'countdown';
    }
  }

  function enterShowcase() {
    resetToGrid({ forShowcase: true });
  }

  function updateStandings(emitOvertakes = true) {
    standings.length = 0;
    standings.push(player);
    if (!isTimeAttack) {
      for (let i = 0; i < aiRacers.length; i += 1) {
        standings.push(aiRacers[i]);
      }
    }
    standings.sort((a, b) => {
      if (a.finished && b.finished) return a.finishTimeSec - b.finishTimeSec;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });

    const prevPlayerPos = player.position;
    let playerIdx = 0;
    for (let i = 0; i < standings.length; i += 1) {
      standings[i].position = i + 1;
      if (standings[i].isPlayer) playerIdx = i;
    }

    const refSpeed = Math.max(24, player.speedMs);
    if (playerIdx === 0) {
      if (standings.length > 1) {
        const behindGap = (player.progress - standings[1].progress) / refSpeed;
        player.gapSec = -Math.max(0, behindGap);
      } else {
        player.gapSec = 0;
      }
    } else {
      const aheadGap = (standings[0].progress - player.progress) / refSpeed;
      player.gapSec = Math.max(0, aheadGap);
    }

    if (emitOvertakes && !isTimeAttack && phase === 'racing' && raceTimeSec > 0.45) {
      if (player.position !== prevPlayerPos && simTime - lastOvertakeAt > 0.28) {
        const isGain = player.position < prevPlayerPos;
        const swapPartner = isGain
          ? standings[Math.min(standings.length - 1, playerIdx + 1)]
          : standings[Math.max(0, playerIdx - 1)];
        lastOvertakeAt = simTime;
        if (isGain) {
          overtakes += 1;
          score += 250;
        }
        if (swapPartner && !swapPartner.isPlayer && typeof callbacks.onOvertake === 'function') {
          callbacks.onOvertake({
            isGain,
            passedRider: swapPartner,
            newPosition: player.position,
            oldPosition: prevPlayerPos,
          });
        }
      }
    }
    player.prevPosition = player.position;
  }

  function advanceLapIfCrossed(racer, prevProgress, nextProgress) {
    const L = activeCircuit.totalLength;
    const prevLapIdx = Math.floor(Math.max(0, prevProgress) / L);
    const nextLapIdx = Math.floor(Math.max(0, nextProgress) / L);
    if (nextProgress > 40 && nextLapIdx > prevLapIdx) {
      const completedLap = prevLapIdx + 1;
      if (racer.isPlayer) {
        const lapMs = Math.max(1000, Math.round((raceTimeSec - currentLapStartSec) * 1000));
        currentLapStartSec = raceTimeSec;
        lapSplitsMs.push(lapMs);
        const isFastest = bestLapMs === 0 || lapMs < bestLapMs;
        if (isFastest) bestLapMs = lapMs;
        score += isFastest ? 1200 : 800;

        if (!isTimeAttack && completedLap >= totalLaps) {
          racer.finished = true;
          racer.finishTimeSec = raceTimeSec;
          phase = 'finished';
          updateStandings(false);
          if (typeof callbacks.onFinish === 'function') {
            callbacks.onFinish(getFinishSummary());
          }
          return;
        }
        racer.lap = completedLap + 1;
        if (typeof callbacks.onLapComplete === 'function') {
          callbacks.onLapComplete({
            completedLap,
            nextLap: racer.lap,
            totalLaps,
            lapMs,
            bestLapMs,
            isFastest,
            isFinalLap: !isTimeAttack && racer.lap === totalLaps,
          });
        }
      } else {
        if (!isTimeAttack && completedLap >= totalLaps) {
          racer.finished = true;
          racer.finishTimeSec = raceTimeSec;
        } else {
          racer.lap = completedLap + 1;
        }
      }
    }
  }

  function updateSlipstreamDetection() {
    if (isTimeAttack || player.speedKmh < 100) {
      player.draftAmount = lerp(player.draftAmount, 0, 0.18);
      player.inSlipstream = false;
      player.draftTargetName = '';
      return;
    }
    let bestDraft = 0;
    let targetName = '';
    for (let i = 0; i < aiRacers.length; i += 1) {
      const ai = aiRacers[i];
      if (!ai.active) continue;
      const ds = activeCircuit.signedDeltaS(ai.s, player.s);
      if (ds > 2.8 && ds < 62) {
        const dLat = Math.abs(ai.lat - player.lat);
        if (dLat < 3.65) {
          const distFactor = 1 - Math.abs(ds - 24) / 40;
          const latFactor = 1 - dLat / 3.65;
          const dVal = clamp(distFactor * latFactor * 1.55, 0, 1);
          if (dVal > bestDraft) {
            bestDraft = dVal;
            targetName = `${ai.number} ${ai.name}`;
          }
        }
      }
    }
    const wasDrafting = player.inSlipstream;
    player.draftAmount = lerp(player.draftAmount, bestDraft, 0.24);
    player.inSlipstream = player.draftAmount > 0.24;
    player.draftTargetName = targetName;
    if (!wasDrafting && player.inSlipstream && typeof callbacks.onSlipstreamEnter === 'function') {
      callbacks.onSlipstreamEnter(targetName);
    }
  }

  function stepPlayer(dt, input) {
    const throttle = clamp(Number(input.throttle) || 0, 0, 1);
    const brake = clamp(Number(input.brake) || 0, 0, 1);
    const rearBrake = clamp(Number(input.rearBrake) || 0, 0, 1);
    const steer = clamp(Number(input.steer) || 0, -1, 1);
    const tuckIn = clamp(Number(input.tuck) || 0, 0, 1);

    player.throttle = throttle;
    player.brake = brake;
    player.rearBrake = rearBrake;
    player.steer = steer;

    const autoTuck =
      throttle > 0.7 && Math.abs(player.leanDeg) < 16 && player.speedKmh > 185 ? 0.55 : 0;
    const targetTuck = clamp(Math.max(tuckIn, autoTuck) * (1 - brake * 0.9), 0, 1);
    player.tuck = lerp(player.tuck, targetTuck, 1 - Math.exp(-9 * dt));

    const prevSurf = player.surfaceType;
    const surf = activeCircuit.getSurfaceType(player.s, player.lat);
    player.surfaceType = surf;
    player.surfaceBump = activeCircuit.getSurfaceBump(player.s, player.lat);

    if (prevSurf !== 'kerb' && surf === 'kerb' && player.speedKmh > 55) {
      if (typeof callbacks.onKerbHit === 'function') callbacks.onKerbHit(clamp(player.speedKmh / 180, 0.4, 1));
    }
    if (prevSurf !== 'gravel' && surf === 'gravel' && player.speedKmh > 35) {
      if (typeof callbacks.onGravelHit === 'function') callbacks.onGravelHit(clamp(player.speedKmh / 140, 0.4, 1));
    }

    updateSlipstreamDetection();

    const perf = activeLivery.perf;
    const wetPenalty = surf === 'wet' ? 0.94 : 1.0;
    const grip =
      surf === 'gravel'
        ? 0.48
        : surf === 'wet'
          ? 0.82
          : surf === 'kerb'
            ? 0.92
            : 1.0;

    const baseTopKmh = 312 * perf.topSpeedMul * wetPenalty;
    const tuckBonusKmh = player.tuck * 26;
    const draftBonusKmh = player.draftAmount * 21;
    const leanDragKmh = Math.pow(Math.abs(player.leanRad) / MAX_LEAN_RAD, 1.4) * 44;
    const effectiveTopKmh = clamp(baseTopKmh + tuckBonusKmh + draftBonusKmh - leanDragKmh, 150, 362);
    const effectiveTopMs = effectiveTopKmh / 3.6;

    const absLeanNorm = Math.abs(player.leanRad) / MAX_LEAN_RAD;
    const speedNorm = clamp(player.speedKmh / 330, 0, 1);

    let accelMs2 = 0;
    let tcsIntervention = 0;
    let awIntervention = 0;
    let ebIntervention = 0;

    if (throttle > 0.02) {
      const powerBand = 1.05 - speedNorm * 0.62;
      let rawDrive = (17.2 * perf.accelMul * powerBand + player.draftAmount * 3.4) * throttle;
      const leanSpinRisk = absLeanNorm > 0.56 ? (absLeanNorm - 0.56) * throttle * (surf === 'wet' ? 1.55 : 1.0) : 0;
      if (leanSpinRisk > 0.02 && activeTcs > 0) {
        tcsIntervention = clamp(leanSpinRisk * (0.42 + activeTcs * 0.24), 0, 1);
        rawDrive *= 1 - tcsIntervention * 0.34;
      }
      if (player.gear <= 2 && throttle > 0.78 && absLeanNorm < 0.28 && player.speedKmh > 40) {
        awIntervention = clamp((throttle - 0.72) * (1.2 - speedNorm) * 1.45, 0, 1);
      }
      accelMs2 += rawDrive * (surf === 'gravel' ? 0.45 : 1.0);
    }

    if (brake > 0.02) {
      const frontBrakeDecel = (24.5 * grip + speedNorm * 6.5) * brake;
      accelMs2 -= frontBrakeDecel;
      ebIntervention = clamp(brake * 0.75 + speedNorm * 0.25, 0, 1);
    } else if (throttle < 0.08 && player.speedKmh > 45) {
      const engineBrake = (3.4 + speedNorm * 3.2) * (0.65 + rearBrake * 0.9);
      accelMs2 -= engineBrake;
      ebIntervention = clamp(0.28 + rearBrake * 0.55, 0, 0.95);
    }

    if (rearBrake > 0.02) {
      accelMs2 -= 8.8 * grip * rearBrake;
    }

    const aeroDrag = 0.00058 * (1 - player.tuck * 0.22 - player.draftAmount * 0.28) * player.speedMs * player.speedMs;
    const gravelDrag = surf === 'gravel' ? 9.5 + player.speedMs * 0.34 : 0.32;
    accelMs2 -= aeroDrag + gravelDrag;

    const sp = activeCircuit.sampleTrack(player.s, _sampleTmp);
    accelMs2 -= clamp(sp.slope, -0.18, 0.18) * 9.81 * 0.65;

    player.speedMs = clamp(player.speedMs + accelMs2 * dt, 0, effectiveTopMs);
    if (player.forcedDriftTimer > 0 && player.speedMs < 38) {
      player.speedMs = lerp(player.speedMs, 42, 6 * dt);
    }
    player.speedKmh = player.speedMs * 3.6;
    if (player.speedKmh > topSpeedKmh) topSpeedKmh = player.speedKmh;

    const prevGear = player.gear;
    let nextGear = prevGear;
    if (player.speedKmh > GEAR_TOP_KMH[prevGear] - 8 && prevGear < 6) {
      nextGear = prevGear + 1;
    } else if (player.speedKmh < GEAR_MIN_KMH[prevGear] - 10 && prevGear > 1) {
      nextGear = prevGear - 1;
    }
    if (nextGear !== prevGear) {
      player.gear = nextGear;
      player.exhaustPop = 1.0;
      if (typeof callbacks.onGearShift === 'function') {
        callbacks.onGearShift(nextGear > prevGear ? 1 : -1, nextGear);
      }
    }
    player.exhaustPop = Math.max(0, player.exhaustPop - dt * 4.5);

    const gMin = GEAR_MIN_KMH[player.gear] * 0.72;
    const gMax = GEAR_TOP_KMH[player.gear];
    const gearFrac = clamp((player.speedKmh - gMin) / Math.max(52, gMax - gMin), 0, 1.03);
    const targetRpm = 6000 + gearFrac * 11500 + throttle * 480;
    player.rpm = lerp(player.rpm, clamp(targetRpm, 5800, 17800), 1 - Math.exp(-16 * dt));

    const speedTurnScale = clamp(player.speedKmh / 24, 0.15, 1.0);
    let effectiveSteer = steer;
    if (player.forcedDriftTimer > 0) {
      player.forcedDriftTimer = Math.max(0, player.forcedDriftTimer - dt);
      if (Math.abs(effectiveSteer) < 0.35) {
        effectiveSteer = sp.curvature >= 0 ? 0.78 : -0.78;
      }
    }
    const targetLean = effectiveSteer * MAX_LEAN_RAD * speedTurnScale;
    const leanStiffness = 28 * perf.cornerMul;
    const leanDamping = 9.2;
    player.leanVel += ((targetLean - player.leanRad) * leanStiffness - player.leanVel * leanDamping) * dt;
    player.leanRad = clamp(player.leanRad + player.leanVel * dt, -MAX_LEAN_RAD, MAX_LEAN_RAD);
    player.leanDeg = player.leanRad * RAD_TO_DEG;

    const absLeanDeg = Math.abs(player.leanDeg);
    const driftByTrail = rearBrake > 0.22 && player.speedKmh > 52 && absLeanDeg > 14;
    const driftByPower =
      throttle > 0.74 &&
      absLeanDeg > 36 &&
      player.speedKmh > 80 &&
      (activeTcs <= 1 || (surf === 'wet' && activeTcs <= 2));
    const driftForced = player.forcedDriftTimer > 0;

    let targetSlip = 0;
    if (driftForced) {
      const sign = player.leanRad >= 0 ? 1 : -1;
      targetSlip = sign * 0.31;
    } else if (driftByTrail) {
      const sign = player.leanRad >= 0 ? 1 : -1;
      targetSlip = sign * clamp(0.14 + rearBrake * 0.22 * (absLeanDeg / MAX_LEAN_DEG), 0.14, 0.38);
    } else if (driftByPower) {
      const sign = player.leanRad >= 0 ? 1 : -1;
      const tcsScale = activeTcs === 0 ? 1.0 : activeTcs === 1 ? 0.72 : 0.45;
      targetSlip = sign * clamp(0.12 + 0.24 * tcsScale * (absLeanDeg / MAX_LEAN_DEG), 0.12, 0.35);
    }
    player.slipAngle = lerp(player.slipAngle, targetSlip, 1 - Math.exp(-8.5 * dt));
    player.isDrifting = Math.abs(player.slipAngle) > 0.11 || driftForced;

    const cornerForce = Math.sin(player.leanRad) * (25.5 * perf.cornerMul * grip) * clamp(player.speedMs / 28, 0.25, 1.35);
    const centrifugal = -sp.curvature * player.speedMs * player.speedMs * 0.62;
    const driftSlide = Math.sin(player.slipAngle) * 4.5;
    const targetLatVel = clamp((cornerForce + centrifugal + driftSlide) * 0.68, -22, 22);
    player.latVel = lerp(player.latVel, targetLatVel, 1 - Math.exp(-7.5 * dt));
    player.lat += player.latVel * dt;

    const maxLat = activeCircuit.halfWidth + 13.4;
    if (player.lat > maxLat) {
      player.lat = maxLat;
      player.latVel = -Math.abs(player.latVel) * 0.35;
      player.speedMs *= 0.88;
      if (typeof callbacks.onImpact === 'function') callbacks.onImpact(0.55);
    } else if (player.lat < -maxLat) {
      player.lat = -maxLat;
      player.latVel = Math.abs(player.latVel) * 0.35;
      player.speedMs *= 0.88;
      if (typeof callbacks.onImpact === 'function') callbacks.onImpact(0.55);
    }

    const prevProgress = player.progress;
    const ds = player.speedMs * Math.cos(player.slipAngle * 0.5) * dt;
    player.prevS = player.s;
    player.s = activeCircuit.wrapS(player.s + ds);
    player.progress += ds;
    player.wheelSpin += (player.speedMs / 0.33) * dt;
    player.steerAngle = -player.leanRad * 0.24 + player.slipAngle * 0.45;

    const targetHeave = player.surfaceBump;
    player.heaveVel += ((targetHeave - player.heave) * 128 - player.heaveVel * 14.5) * dt;
    player.heave = clamp(player.heave + player.heaveVel * dt, -0.15, 0.15);

    const brakeDive = -brake * 0.125 * clamp(player.speedKmh / 140, 0.2, 1.0);
    const accelSquat =
      throttle *
      0.095 *
      clamp(1.25 - speedNorm, 0.2, 1.0) *
      (1 - awIntervention * 0.45);
    const targetPitch = clamp(brakeDive + accelSquat + player.surfaceBump * 0.35, -0.15, 0.13);
    player.pitchVel += ((targetPitch - player.pitchRad) * 92 - player.pitchVel * 12.2) * dt;
    player.pitchRad = clamp(player.pitchRad + player.pitchVel * dt, -0.16, 0.15);

    player.frontComp = clamp(-player.pitchRad * 0.62 + Math.max(0, player.heave) * 0.55, -0.04, 0.11);
    player.rearComp = clamp(player.pitchRad * 0.58 + Math.max(0, player.heave) * 0.55, -0.04, 0.1);

    player.tcsBar = lerp(player.tcsBar, tcsIntervention, 1 - Math.exp(-14 * dt));
    player.awBar = lerp(player.awBar, awIntervention, 1 - Math.exp(-14 * dt));
    player.ebBar = lerp(player.ebBar, ebIntervention, 1 - Math.exp(-14 * dt));

    const wetCool = surf === 'wet' ? 1.85 : 1.0;
    const heatF = (brake * 12.5 + absLeanNorm * 4.2) * dt;
    const coolF = (1.6 + speedNorm * 1.4) * wetCool * dt;
    player.tireTempF = clamp(player.tireTempF + heatF - coolF, 48, 128);

    const heatR =
      (throttle * absLeanNorm * 9.8 + (player.isDrifting ? 15.5 : 0) + (surf === 'gravel' ? 5 : 0)) * dt;
    const coolR = (1.5 + speedNorm * 1.2) * wetCool * dt;
    player.tireTempR = clamp(player.tireTempR + heatR - coolR, 50, 130);

    player.tireWearF = clamp(player.tireWearF + (brake * 0.008 + absLeanNorm * 0.003) * dt, 0, 1);
    player.tireWearR = clamp(
      player.tireWearR + (throttle * 0.004 + (player.isDrifting ? 0.022 : 0)) * dt,
      0,
      1
    );
    player.tireClassF = tireTempClass(player.tireTempF);
    player.tireClassR = tireTempClass(player.tireTempR);

    score += ds * (0.28 + (player.inSlipstream ? 0.18 : 0) + (player.isDrifting ? 0.25 : 0));

    syncTransformFromTrack(player);
    advanceLapIfCrossed(player, prevProgress, player.progress);
  }

  function stepAiRacers(dt) {
    if (isTimeAttack) return;
    const halfW = activeCircuit.halfWidth;

    for (let i = 0; i < aiRacers.length; i += 1) {
      const ai = aiRacers[i];
      if (!ai.active) continue;
      if (raceTimeSec < ai.launchDelay) continue;

      const recKmh = activeCircuit.getRecommendedSpeedAtS(ai.s + 22);
      const paceWave = 1 + Math.sin(simTime * 0.35 + ai.pacePhase) * 0.026;
      const gapToPlayer = ai.progress - player.progress;
      const rubberBand = clamp(-gapToPlayer * 0.00028, -0.055, 0.065);
      const targetKmh = clamp(recKmh * ai.skill * paceWave * (1 + rubberBand), 76, 336);
      const targetMs = targetKmh / 3.6;

      const prevMs = ai.speedMs;
      const maxAccel = targetMs > ai.speedMs ? 14.8 : 22.0;
      const dv = clamp(targetMs - ai.speedMs, -maxAccel * dt, maxAccel * dt);
      ai.speedMs = Math.max(0, ai.speedMs + dv);
      ai.speedKmh = ai.speedMs * 3.6;

      const decel = (prevMs - ai.speedMs) / Math.max(0.001, dt);
      ai.brakeIntensity = clamp((decel - 2.5) / 14, 0, 1);
      ai.tuck = ai.speedKmh > 195 && Math.abs(ai.leanRad) < 0.32 ? 0.88 : 0.18;

      const idealLat = activeCircuit.getRacingLineLatAtS(ai.s);
      const fanOut = raceTimeSec < 9 ? (1 - raceTimeSec / 9) * ai.laneBias * 1.45 : ai.laneBias * 0.48;
      ai.targetLat = clamp(idealLat + fanOut, -halfW * 0.84, halfW * 0.84);

      if (Math.abs(activeCircuit.signedDeltaS(ai.s, player.s)) < 6.5) {
        const dLat = ai.lat - player.lat;
        if (Math.abs(dLat) < 1.85) {
          const push = dLat >= 0 ? 1 : -1;
          ai.targetLat = clamp(ai.targetLat + push * 1.6, -halfW * 0.88, halfW * 0.88);
          if (Math.abs(dLat) < 1.05 && Math.abs(activeCircuit.signedDeltaS(ai.s, player.s)) < 2.6) {
            player.lat -= push * 0.12;
            ai.lat += push * 0.12;
            if (typeof callbacks.onImpact === 'function') callbacks.onImpact(0.32);
          }
        }
      }

      const prevLat = ai.lat;
      ai.lat = lerp(ai.lat, ai.targetLat, 1 - Math.exp(-3.4 * dt));
      const sp = activeCircuit.sampleTrack(ai.s, _sampleTmp);

      const curvLean = clamp(sp.curvature * ai.speedMs * ai.speedMs * 0.048, -0.96, 0.96);
      const latLean = clamp((ai.lat - prevLat) / Math.max(0.008, dt) * 0.075, -0.35, 0.35);
      ai.leanRad = lerp(ai.leanRad, clamp(curvLean + latLean, -0.98, 0.98), 1 - Math.exp(-7.2 * dt));
      ai.pitchRad = lerp(ai.pitchRad, -ai.brakeIntensity * 0.1 + (dv > 0.05 ? 0.045 : 0), 1 - Math.exp(-8 * dt));
      ai.heave = activeCircuit.getSurfaceBump(ai.s, ai.lat) * 0.65;
      ai.surfaceType = activeCircuit.getSurfaceType(ai.s, ai.lat);

      const prevProgress = ai.progress;
      const ds = ai.speedMs * dt;
      ai.prevS = ai.s;
      ai.s = activeCircuit.wrapS(ai.s + ds);
      ai.progress += ds;
      ai.wheelSpin += (ai.speedMs / 0.33) * dt;

      syncTransformFromTrack(ai);
      advanceLapIfCrossed(ai, prevProgress, ai.progress);
    }
  }

  function step(dt, input = {}) {
    const cdt = clamp(Number(dt) || 0.016, 0.001, 0.05);
    simTime += cdt;

    if (phase === 'paused' || phase === 'finished') {
      return getSnapshot();
    }

    if (phase === 'showcase') {
      player.rpm = 6200 + Math.sin(simTime * 3.1) * 280;
      player.heave = Math.sin(simTime * 4.5) * 0.004;
      return getSnapshot();
    }

    if (phase === 'countdown') {
      countdownTime += cdt;
      const throttle = clamp(Number(input.throttle) || 0, 0, 1);
      player.throttle = throttle;
      player.rpm = lerp(player.rpm, 6200 + throttle * 7400 + Math.sin(simTime * 28) * throttle * 240, 1 - Math.exp(-12 * cdt));

      const stepNow = Math.min(5, Math.floor((countdownTime + 0.05) / 0.6));
      if (stepNow > lastLightStep && stepNow >= 1 && stepNow <= 5) {
        lastLightStep = stepNow;
        if (typeof callbacks.onStartLight === 'function') callbacks.onStartLight(stepNow);
      }

      if (countdownTime >= 3.6) {
        phase = 'racing';
        if (throttle > 0.35) {
          player.speedMs = 5.6;
          player.exhaustPop = 1.0;
        }
        for (let i = 0; i < aiRacers.length; i += 1) {
          if (aiRacers[i].active) {
            aiRacers[i].speedMs = 3.2 + (i % 5) * 0.45;
          }
        }
        if (typeof callbacks.onLightsOut === 'function') callbacks.onLightsOut();
      }
      return getSnapshot();
    }

    raceTimeSec += cdt;
    stepPlayer(cdt, input);
    stepAiRacers(cdt);
    updateStandings(true);
    return getSnapshot();
  }

  function triggerDrift(dur = 1.2) {
    const duration = clamp(Number(dur) || 1.2, 0.2, 6.0);
    if (phase === 'countdown' || phase === 'showcase') {
      phase = 'racing';
      countdownTime = 4.0;
      lastLightStep = 5;
    }
    player.forcedDriftTimer = duration;
    if (player.speedMs < 40) {
      player.speedMs = 46;
      player.speedKmh = player.speedMs * 3.6;
      player.gear = 3;
      player.rpm = 13200;
    }
    const sign = player.leanRad >= 0 ? 1 : -1;
    player.leanRad = sign * 0.84;
    player.leanDeg = player.leanRad * RAD_TO_DEG;
    player.slipAngle = sign * 0.32;
    player.isDrifting = true;
    syncTransformFromTrack(player);
    return {
      isDrifting: player.isDrifting,
      slipAngle: player.slipAngle,
      leanDeg: player.leanDeg,
      duration,
    };
  }

  function teleportToCorner(idx = 0) {
    const corners = activeCircuit.corners;
    const cIdx = ((Math.round(Number(idx) || 0) % corners.length) + corners.length) % corners.length;
    const corner = corners[cIdx];
    const targetS = activeCircuit.wrapS(corner.sApex - 38);
    if (phase === 'countdown' || phase === 'showcase') {
      phase = 'racing';
      countdownTime = 4.0;
      lastLightStep = 5;
    }
    player.s = targetS;
    player.prevS = targetS;
    player.lat = activeCircuit.getRacingLineLatAtS(targetS);
    player.latVel = 0;
    player.speedKmh = clamp(corner.targetKmh + 22, 95, 250);
    player.speedMs = player.speedKmh / 3.6;
    player.leanRad = corner.dir * 0.72;
    player.leanDeg = player.leanRad * RAD_TO_DEG;
    player.progress = (player.lap - 1) * activeCircuit.totalLength + targetS;
    syncTransformFromTrack(player);

    if (!isTimeAttack) {
      const packOffsets = [15, 28, 42, 57, 73, 90, 108, -26, -40, -56, -72, -90, -108, -126, -145];
      for (let i = 0; i < aiRacers.length; i += 1) {
        const ai = aiRacers[i];
        const offsetS = packOffsets[i] !== undefined ? packOffsets[i] : 24 + i * 14;
        ai.s = activeCircuit.wrapS(targetS + offsetS);
        ai.prevS = ai.s;
        let desiredLat = clamp(
          activeCircuit.getRacingLineLatAtS(ai.s) + ai.laneBias * 0.65,
          -activeCircuit.halfWidth * 0.82,
          activeCircuit.halfWidth * 0.82
        );
        if (Math.abs(offsetS) < 32 && Math.abs(desiredLat - player.lat) < 2.4) {
          desiredLat = clamp(
            player.lat + (desiredLat >= player.lat ? 2.6 : -2.6),
            -activeCircuit.halfWidth * 0.82,
            activeCircuit.halfWidth * 0.82
          );
        }
        ai.lat = desiredLat;
        ai.speedKmh = clamp(corner.targetKmh + 14 + (i % 4) * 4, 88, 240);
        ai.speedMs = ai.speedKmh / 3.6;
        ai.leanRad = corner.dir * 0.65;
        ai.progress = (player.lap - 1) * activeCircuit.totalLength + ai.s;
        syncTransformFromTrack(ai);
      }
      updateStandings(false);
    }

    return {
      cornerIndex: cIdx,
      cornerName: corner.name,
      s: player.s,
      speedKmh: player.speedKmh,
    };
  }

  function getFinishSummary() {
    const best = bestLapMs || (lapSplitsMs.length > 0 ? Math.min(...lapSplitsMs) : Math.round(raceTimeSec * 1000));
    return {
      circuitId: activeCircuit.circuitId,
      liveryId: activeLivery.id,
      raceLength: activeRaceLength,
      position: player.position,
      totalRacers: standings.length,
      raceTimeMs: Math.round(raceTimeSec * 1000),
      bestLapMs: best,
      lapSplitsMs: [...lapSplitsMs],
      topSpeedKmh: Math.round(topSpeedKmh),
      score: Math.round(score),
      overtakes,
      won: !isTimeAttack && player.position === 1,
      podium: !isTimeAttack && player.position <= 3,
      standings: standings.map((r, i) => ({
        pos: i + 1,
        number: r.number,
        name: r.name,
        shortCode: r.shortCode,
        team: r.team,
        isPlayer: r.isPlayer,
        gapSec: i === 0 ? 0 : Math.max(0.08, Math.abs(standings[0].progress - r.progress) / 48),
      })),
    };
  }

  function getSnapshot() {
    return {
      phase,
      circuitId: activeCircuit.circuitId,
      liveryId: activeLivery.id,
      tcsLevel: activeTcs,
      raceLength: activeRaceLength,
      isTimeAttack,
      totalLaps,
      countdownTime,
      lastLightStep,
      raceTimeSec,
      raceTimeMs: Math.round(raceTimeSec * 1000),
      bestLapMs,
      topSpeedKmh: Math.round(topSpeedKmh),
      score: Math.round(score),
      overtakes,
      player,
      aiRacers,
      standings,
    };
  }

  resetToGrid({ forShowcase: true });

  return {
    player,
    aiRacers,
    allRacers,
    standings,
    setCircuit,
    setLivery,
    setTcsLevel,
    setRaceLength,
    resetToGrid,
    startRace,
    setPaused,
    enterShowcase,
    step,
    triggerDrift,
    teleportToCorner,
    getFinishSummary,
    getSnapshot,
  };
}
