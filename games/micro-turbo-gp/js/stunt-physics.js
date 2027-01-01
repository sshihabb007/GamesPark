import {
  THREE,
  RallySuspension4W,
} from '../../../js/three-realism-suite.js';
import { RACER_IDS, getRacerSpec } from './toy-karts.js';

const TAU = Math.PI * 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function angleWrap(a) {
  let x = ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  if (x < -Math.PI) x += TAU;
  return x;
}

const SPECIAL_TRICKS = Object.freeze([
  { id: 'no-hands', name: 'NO HANDS', axis: 'yaw', dir: 1, points: 950, noHands: true },
  { id: 'tailspin', name: 'TAILSPIN 360', axis: 'yaw', dir: -1, points: 1050, noHands: false },
  { id: 'corkscrew', name: 'CORKSCREW', axis: 'cork', dir: 1, points: 1250, noHands: false },
]);

export function createStuntRacePhysics({
  track,
  racerId = 'pip',
  mode = 'sprint',
  tireVfx = null,
  audio = null,
  onEvent = null,
} = {}) {
  const playerSpec = getRacerSpec(racerId);
  const handling = playerSpec.handling;
  const raceDistance = track ? track.totalLength : 1250;
  const halfTrack = track ? track.halfWidth - 1.05 : 7.2;

  const suspension = new RallySuspension4W({
    wheelOffsets: [
      [-0.94, -1.04],
      [0.94, -1.04],
      [-0.98, 1.02],
      [0.98, 1.02],
    ],
    mass: 680,
    wheelMass: 22,
    wheelRadius: 0.41,
    restLength: 0.42,
    springStiffness: 18500,
    damping: 2050,
    tireStiffness: 115000,
    tireDamping: 1200,
    maxTravel: 0.28,
    maxPitch: 0.21,
    maxRoll: 0.23,
    brakeDiveGain: 0.12,
    accelSquatGain: 0.085,
    cornerRollGain: 0.165,
  });

  const rivalIds = RACER_IDS.filter((id) => id !== playerSpec.id).slice(0, 3);
  const rivals = rivalIds.map((id, idx) => {
    const sp = getRacerSpec(id);
    return {
      id,
      name: sp.name,
      species: sp.species,
      spec: sp,
      s: 4 + idx * 4.2,
      progressS: 4 + idx * 4.2,
      lat: (idx - 1) * 3.1,
      targetLat: (idx - 1) * 3.1,
      speed: 0,
      basePace: 0.89 + idx * 0.045,
      airHeight: 0,
      airVelY: 0,
      airPitch: 0,
      steer: 0,
      worldPos: new THREE.Vector3(),
      yaw: 0,
      groundY: 0,
      finished: false,
      finishTimeMs: 0,
      laneTimer: 1.5 + idx * 0.9,
      overdrive: 0,
    };
  });

  const player = {
    id: playerSpec.id,
    spec: playerSpec,
    s: 0,
    progressS: 0,
    lat: 0,
    latVel: 0,
    speed: 0,
    steer: 0,
    throttle: 0,
    braking: false,
    slipAngle: 0,
    isDrifting: false,
    driftTime: 0,
    driftDir: 0,
    driftBoostTimer: 0,
    forcedDriftTimer: 0,
    forcedDriftDir: 1,
    nitro: 100,
    overdriveActive: false,
    speedStripTimer: 0,
    launchBoostTimer: 0,
    perfectLaunchAwarded: false,
    shieldActive: false,
    shieldTimer: 0,
    shieldCooldown: 0,
    shieldPulseFlash: 0,
    stunTimer: 0,
    airborne: false,
    airHeight: 0,
    airVelY: 0,
    airPitch: 0,
    airRoll: 0,
    airYaw: 0,
    airPitchGoal: 0,
    airRollGoal: 0,
    airYawGoal: 0,
    airTricks: [],
    airPoints: 0,
    airTime: 0,
    trickCycle: 0,
    noHandsTimer: 0,
    rampCooldown: 0,
    pitCooldown: 0,
    stripCooldown: 0,
    hazardHitCooldown: 0,
    score: 0,
    stars: 0,
    starStreak: 0,
    starStreakTimer: 0,
    stuntCombo: 0,
    bestStuntCombo: 0,
    bestStuntChain: 0,
    stuntChain: 0,
    totalLandedStunts: 0,
    position: 1,
    surfaceType: track ? track.meta.baseSurface : 'flour',
    worldPos: new THREE.Vector3(),
    yaw: 0,
    roadSlope: 0,
    groundY: 0,
  };

  let phase = 'garage';
  let countdownTimer = 0;
  let lastCountdownStep = 4;
  let launchWindowTimer = 0;
  let raceTimeMs = 0;
  let clock = 0;
  let activeHazard = null;
  let lastWarnedHazardId = '';
  let duelRival = rivals[0] || null;
  let plumeAcc = 0;
  let skidAcc = 0;
  let lastStuntButton = false;
  let lastShieldButton = false;
  let lastAirUp = false;
  let lastAirDown = false;
  let lastAirLeft = false;
  let lastAirRight = false;

  const _sample = {};
  const _rivalSample = {};
  const _wheelPts = [
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
  ];

  function emit(type, payload = {}) {
    if (typeof onEvent === 'function') {
      onEvent(type, payload);
    }
  }

  function syncPlayerTransform() {
    if (!track) return;
    track.sampleAt(player.s, _sample);
    const groundY = track.getSurfaceHeight(player.s, player.lat);
    player.groundY = groundY;
    player.roadSlope = Math.atan(_sample.slope || 0);
    player.yaw = _sample.yaw;
    player.worldPos.set(
      _sample.x + _sample.rx * player.lat,
      groundY + player.airHeight,
      _sample.z + _sample.rz * player.lat
    );
  }

  function syncRivalTransform(r) {
    if (!track) return;
    track.sampleAt(r.s, _rivalSample);
    const groundY = track.getSurfaceHeight(r.s, r.lat);
    r.groundY = groundY;
    r.yaw = _rivalSample.yaw;
    r.worldPos.set(
      _rivalSample.x + _rivalSample.rx * r.lat,
      groundY + r.airHeight,
      _rivalSample.z + _rivalSample.rz * r.lat
    );
  }

  function resetToStart(nextPhase = 'countdown', opts = {}) {
    phase = nextPhase;
    countdownTimer = nextPhase === 'countdown' ? (opts.skipCountdown ? 0 : 2.55) : 0;
    lastCountdownStep = 4;
    launchWindowTimer = 0;
    raceTimeMs = 0;
    activeHazard = null;
    lastWarnedHazardId = '';

    player.s = 0;
    player.progressS = 0;
    player.lat = 0;
    player.latVel = 0;
    player.speed = opts.skipCountdown ? 24 : 0;
    player.steer = 0;
    player.throttle = 0;
    player.braking = false;
    player.slipAngle = 0;
    player.isDrifting = false;
    player.driftTime = 0;
    player.driftDir = 0;
    player.driftBoostTimer = 0;
    player.forcedDriftTimer = 0;
    player.nitro = 100;
    player.overdriveActive = false;
    player.speedStripTimer = 0;
    player.launchBoostTimer = 0;
    player.perfectLaunchAwarded = false;
    player.shieldActive = false;
    player.shieldTimer = 0;
    player.shieldCooldown = 0;
    player.shieldPulseFlash = 0;
    player.stunTimer = 0;
    player.airborne = false;
    player.airHeight = 0;
    player.airVelY = 0;
    player.airPitch = 0;
    player.airRoll = 0;
    player.airYaw = 0;
    player.airPitchGoal = 0;
    player.airRollGoal = 0;
    player.airYawGoal = 0;
    player.airTricks = [];
    player.airPoints = 0;
    player.airTime = 0;
    player.noHandsTimer = 0;
    player.rampCooldown = 0;
    player.pitCooldown = 0;
    player.stripCooldown = 0;
    player.hazardHitCooldown = 0;
    player.score = 0;
    player.stars = 0;
    player.starStreak = 0;
    player.starStreakTimer = 0;
    player.stuntCombo = 0;
    player.bestStuntCombo = 0;
    player.bestStuntChain = 0;
    player.stuntChain = 0;
    player.totalLandedStunts = 0;
    player.position = 1;

    if (track) track.resetStars();
    syncPlayerTransform();
    suspension.reset(player.worldPos.x, player.worldPos.z, player.yaw, () => player.groundY);

    for (let i = 0; i < rivals.length; i += 1) {
      const r = rivals[i];
      r.s = 3.2 + i * 3.8;
      r.progressS = r.s;
      r.lat = (i - 1) * 3.2;
      r.targetLat = r.lat;
      r.speed = opts.skipCountdown ? 22 : 0;
      r.airHeight = 0;
      r.airVelY = 0;
      r.airPitch = 0;
      r.steer = 0;
      r.finished = false;
      r.finishTimeMs = 0;
      r.overdrive = 0;
      syncRivalTransform(r);
    }

    if (nextPhase === 'countdown' && opts.skipCountdown) {
      phase = 'racing';
      emit('countdown', { step: 'go' });
    }
  }

  function triggerShield() {
    if (phase !== 'racing' && phase !== 'countdown') return false;
    if (player.shieldActive || player.shieldCooldown > 0) return false;
    player.shieldActive = true;
    player.shieldTimer = 3.8;
    player.shieldCooldown = 7.5;
    player.shieldPulseFlash = 1.0;
    if (audio) audio.playShieldActivate();
    emit('shield', { active: true });

    for (let i = 0; i < rivals.length; i += 1) {
      const r = rivals[i];
      const ds = track ? track.signedDeltaS(r.s, player.s) : r.s - player.s;
      const dLat = r.lat - player.lat;
      if (Math.hypot(ds, dLat) < 8.5) {
        r.lat = clamp(r.lat + (dLat >= 0 ? 3.2 : -3.2), -halfTrack, halfTrack);
        r.speed *= 0.84;
      }
    }
    return true;
  }

  function queueAirTrick(kind) {
    if (!player.airborne || player.airHeight < 0.25) return false;
    const spinMult = handling.stuntSpin;
    let trickName = 'BACKFLIP';
    let pts = 750;

    if (kind === 'backflip') {
      player.airPitchGoal -= TAU;
      const count = player.airTricks.filter((t) => t.includes('BACK')).length;
      trickName = count >= 1 ? 'DOUBLE BACK' : 'BACKFLIP';
      pts = count >= 1 ? 1200 : 800;
    } else if (kind === 'frontflip') {
      player.airPitchGoal += TAU;
      trickName = 'FRONTFLIP';
      pts = 800;
    } else if (kind === 'roll-left') {
      player.airRollGoal += TAU;
      trickName = 'BARREL ROLL';
      pts = 850;
    } else if (kind === 'roll-right') {
      player.airRollGoal -= TAU;
      trickName = 'BARREL ROLL';
      pts = 850;
    } else {
      const sp = SPECIAL_TRICKS[player.trickCycle % SPECIAL_TRICKS.length];
      player.trickCycle += 1;
      trickName = sp.name;
      pts = sp.points;
      if (sp.axis === 'yaw') {
        player.airYawGoal += sp.dir * TAU;
      } else {
        player.airPitchGoal -= TAU;
        player.airRollGoal += TAU;
      }
      if (sp.noHands) {
        player.noHandsTimer = Math.max(player.noHandsTimer, 1.35);
      }
    }

    const modeMult = mode === 'stunt' ? 1.5 : 1.0;
    player.airTricks.push(trickName);
    player.airPoints += Math.round(pts * modeMult * spinMult);
    if (player.airTricks.length <= 3) {
      player.airVelY = Math.max(player.airVelY, 4.6);
    }
    if (audio) audio.playStuntWhoosh(player.airTricks.length);
    emit('stunt-trick', {
      name: trickName,
      tricks: [...player.airTricks],
      points: player.airPoints,
      chain: player.airTricks.length,
    });
    return true;
  }

  function launchAirborne(launchVel = 16.8, autoTrick = false) {
    player.airborne = true;
    player.airHeight = Math.max(player.airHeight, 0.45);
    player.airVelY = Math.max(player.airVelY, launchVel * handling.jumpLift);
    player.airPitch = -0.18;
    player.airRoll = 0;
    player.airYaw = 0;
    player.airPitchGoal = 0;
    player.airRollGoal = 0;
    player.airYawGoal = 0;
    player.airTricks = [];
    player.airPoints = 0;
    player.airTime = 0;
    player.rampCooldown = 0.65;
    emit('airborne', { launchVel: player.airVelY });
    if (autoTrick) {
      queueAirTrick('special');
    }
  }

  function triggerDrift(dur = 1.1) {
    if (phase === 'garage') phase = 'racing';
    if (phase === 'countdown') {
      phase = 'racing';
      countdownTimer = 0;
    }
    const d = clamp(Number(dur) || 1.1, 0.25, 4.0);
    player.forcedDriftTimer = d;
    player.forcedDriftDir = player.lat > 1.5 ? -1 : 1;
    player.speed = Math.max(player.speed, 38);
    player.isDrifting = true;
    player.driftDir = player.forcedDriftDir;
    player.slipAngle = player.forcedDriftDir * 0.36;
    return true;
  }

  function triggerStuntJump() {
    if (phase === 'garage') phase = 'racing';
    if (phase === 'countdown') {
      phase = 'racing';
      countdownTimer = 0;
    }
    player.speed = Math.max(player.speed, 40);
    launchAirborne(18.5, true);
    return true;
  }

  function teleportTo(s, lat = 0) {
    if (!track) return;
    const ws = track.wrapS(s);
    player.s = ws;
    player.progressS = ws;
    player.lat = clamp(Number(lat) || 0, -halfTrack, halfTrack);
    player.airborne = false;
    player.airHeight = 0;
    player.airVelY = 0;
    player.airPitch = 0;
    player.airRoll = 0;
    player.airYaw = 0;
    syncPlayerTransform();
    suspension.reset(player.worldPos.x, player.worldPos.z, player.yaw, () => player.groundY);
  }

  function finishLanding() {
    const hadTricks = player.airTricks.length > 0;
    const pitchErr = Math.abs(angleWrap(player.airPitch));
    const rollErr = Math.abs(angleWrap(player.airRoll));
    const clean = !hadTricks || (pitchErr < 1.05 && rollErr < 1.05);

    player.airborne = false;
    player.airHeight = 0;
    player.airVelY = 0;
    player.airPitch = 0;
    player.airRoll = 0;
    player.airYaw = 0;
    player.airPitchGoal = 0;
    player.airRollGoal = 0;
    player.airYawGoal = 0;

    suspension.applyImpulse(-3.6, 0.9, player.steer * 0.6);

    if (hadTricks && clean) {
      player.stuntCombo = Math.min(5, player.stuntCombo + 1);
      const chainLen = player.airTricks.length;
      const baseBonus = Math.max(1000, player.airPoints);
      const totalAward = Math.round(baseBonus * (1 + (player.stuntCombo - 1) * 0.25));
      player.score += totalAward;
      player.totalLandedStunts += chainLen;
      player.stuntChain = chainLen;
      player.bestStuntCombo = Math.max(player.bestStuntCombo, totalAward);
      player.bestStuntChain = Math.max(player.bestStuntChain, chainLen);
      player.nitro = clamp(player.nitro + 34 * chainLen, 0, 100);
      player.speed = Math.min(handling.topSpeed * 1.48, player.speed + 9.5);
      player.driftBoostTimer = Math.max(player.driftBoostTimer, 0.85);
      if (audio) audio.playProLanding(player.stuntCombo);
      emit('pro-landing', {
        award: totalAward,
        combo: player.stuntCombo,
        tricks: [...player.airTricks],
      });
      if (tireVfx) {
        for (let k = 0; k < 6; k += 1) {
          tireVfx.emitPlume(
            player.worldPos.x,
            player.groundY + 0.2,
            player.worldPos.z,
            (Math.random() - 0.5) * 6,
            2.2 + Math.random() * 2.5,
            (Math.random() - 0.5) * 6,
            'stars',
            1.25
          );
        }
      }
    } else if (hadTricks && !clean) {
      player.stuntCombo = 0;
      player.speed *= 0.68;
      if (audio) audio.playBail();
      emit('bail', { tricks: [...player.airTricks] });
    } else if (audio) {
      audio.playBump(0.42);
    }

    player.airTricks = [];
    player.airPoints = 0;
  }

  function updateRivals(dt) {
    if (!track) return;
    for (let i = 0; i < rivals.length; i += 1) {
      const r = rivals[i];
      if (phase === 'countdown') {
        syncRivalTransform(r);
        continue;
      }

      const gap = player.progressS - r.progressS;
      const rubber = clamp(gap * 0.011, -0.14, 0.16);
      const targetSpeed =
        r.spec.handling.topSpeed * (r.basePace + rubber) * (r.finished ? 0.55 : 1.0);
      r.speed += (targetSpeed - r.speed) * Math.min(1, dt * 2.4);
      r.overdrive = gap > 38 ? 0.75 : 0.12;

      r.laneTimer -= dt;
      if (r.laneTimer <= 0) {
        r.laneTimer = 1.6 + Math.random() * 2.2;
        r.targetLat = clamp((Math.random() - 0.5) * halfTrack * 1.45, -halfTrack * 0.82, halfTrack * 0.82);
      }

      const prevLat = r.lat;
      r.lat += (r.targetLat - r.lat) * Math.min(1, dt * 2.2);
      r.steer = clamp((r.lat - prevLat) / Math.max(0.01, dt * 6), -1, 1);

      const dsMove = r.speed * dt;
      r.progressS += dsMove;
      r.s = track.wrapS(r.progressS);

      if (r.airHeight > 0 || r.airVelY > 0) {
        r.airVelY -= 28 * dt;
        r.airHeight += r.airVelY * dt;
        r.airPitch = clamp(-r.airVelY * 0.028, -0.4, 0.35);
        if (r.airHeight <= 0) {
          r.airHeight = 0;
          r.airVelY = 0;
          r.airPitch = 0;
        }
      } else {
        const ramps = track.getRamps();
        for (let j = 0; j < ramps.length; j += 1) {
          const rm = ramps[j];
          const d = track.signedDeltaS(r.s, rm.s + rm.length * 0.42);
          if (Math.abs(d) < 2.2 && Math.abs(r.lat - rm.lat) < rm.width * 0.55) {
            r.airVelY = 12.5;
            r.airHeight = 0.25;
            break;
          }
        }
      }

      if (!r.finished && r.progressS >= raceDistance) {
        r.finished = true;
        r.finishTimeMs = raceTimeMs;
      }

      syncRivalTransform(r);

      if (phase === 'racing' && !player.airborne && r.airHeight < 0.8) {
        const dS = track.signedDeltaS(r.s, player.s);
        const dL = r.lat - player.lat;
        const dist = Math.hypot(dS, dL);
        if (dist < 2.35) {
          const push = dL >= 0 ? 1 : -1;
          if (player.shieldActive) {
            r.lat = clamp(r.lat + push * 2.4, -halfTrack, halfTrack);
            r.speed *= 0.86;
            player.shieldPulseFlash = 1.0;
            player.score += 200;
            if (audio) audio.playShieldPop();
            emit('feed', { text: 'SHIELD BUMP +200' });
          } else {
            player.lat = clamp(player.lat - push * 0.85, -halfTrack, halfTrack);
            r.lat = clamp(r.lat + push * 0.85, -halfTrack, halfTrack);
            player.speed *= 0.96;
            if (audio) audio.playBump(0.65);
          }
        }
      }
    }

    let rank = 1;
    let closest = null;
    let closestGap = Infinity;
    for (let i = 0; i < rivals.length; i += 1) {
      if (rivals[i].progressS > player.progressS) rank += 1;
      const g = Math.abs(rivals[i].progressS - player.progressS);
      if (g < closestGap) {
        closestGap = g;
        closest = rivals[i];
      }
    }
    player.position = rank;
    duelRival = closestGap < 68 ? closest : null;
  }

  function step(dt, input = {}, playerKart = null) {
    const cdt = clamp(Number(dt) || 0.016, 0.001, 0.05);
    clock += cdt;

    if (phase === 'garage' || phase === 'paused' || phase === 'finished') {
      return getSnapshot();
    }

    const gasIn = Boolean(input.gas);
    const brakeIn = Boolean(input.brake);
    const steerIn = clamp(Number(input.steer) || 0, -1, 1);
    const surgeIn = Boolean(input.surge);
    const stuntIn = Boolean(input.stunt);
    const shieldIn = Boolean(input.shield);
    const airUpIn = Boolean(input.airUp);
    const airDownIn = Boolean(input.airDown);
    const airLeftIn = Boolean(input.airLeft);
    const airRightIn = Boolean(input.airRight);

    const stuntPressed = stuntIn && !lastStuntButton;
    const shieldPressed = shieldIn && !lastShieldButton;
    const airUpPressed = airUpIn && !lastAirUp;
    const airDownPressed = airDownIn && !lastAirDown;
    const airLeftPressed = airLeftIn && !lastAirLeft;
    const airRightPressed = airRightIn && !lastAirRight;
    lastStuntButton = stuntIn;
    lastShieldButton = shieldIn;
    lastAirUp = airUpIn;
    lastAirDown = airDownIn;
    lastAirLeft = airLeftIn;
    lastAirRight = airRightIn;

    if (phase === 'countdown') {
      countdownTimer -= cdt;
      const stepNum = countdownTimer > 1.7 ? 3 : countdownTimer > 0.85 ? 2 : countdownTimer > 0 ? 1 : 0;
      if (stepNum !== lastCountdownStep) {
        lastCountdownStep = stepNum;
        if (stepNum > 0) {
          if (audio) audio.playCountdownBeep(stepNum);
          emit('countdown', { step: stepNum });
        } else {
          phase = 'racing';
          launchWindowTimer = 0.52;
          if (audio) audio.playCountdownBeep('go');
          emit('countdown', { step: 'go' });
          if (gasIn || surgeIn) {
            player.perfectLaunchAwarded = true;
            player.launchBoostTimer = 1.4;
            player.speed = 32;
            player.score += 500;
            if (audio) audio.playPerfectLaunch();
            emit('perfect-launch', { bonus: 500 });
          }
        }
      }
      if (player.throttle !== (gasIn ? 1 : 0)) {
        player.throttle = gasIn ? 1 : 0;
      }
      syncPlayerTransform();
      suspension.update(cdt, {
        wx: player.worldPos.x,
        wz: player.worldPos.z,
        yaw: player.yaw,
        steer: steerIn,
        accel: gasIn ? 0.65 : 0,
        brake: 0,
        speed: 4,
        sampleGroundY: () => player.groundY,
      });
      updateRivals(cdt);
      return getSnapshot();
    }

    raceTimeMs += cdt * 1000;
    if (launchWindowTimer > 0) {
      launchWindowTimer -= cdt;
      if (!player.perfectLaunchAwarded && (gasIn || surgeIn)) {
        player.perfectLaunchAwarded = true;
        player.launchBoostTimer = 1.35;
        player.speed = Math.max(player.speed, 30);
        player.score += 500;
        if (audio) audio.playPerfectLaunch();
        emit('perfect-launch', { bonus: 500 });
      }
    }

    if (player.shieldTimer > 0) {
      player.shieldTimer = Math.max(0, player.shieldTimer - cdt);
      if (player.shieldTimer <= 0) {
        player.shieldActive = false;
        emit('shield', { active: false });
      }
    }
    if (player.shieldCooldown > 0) {
      player.shieldCooldown = Math.max(0, player.shieldCooldown - cdt);
    }
    if (player.shieldPulseFlash > 0) {
      player.shieldPulseFlash = Math.max(0, player.shieldPulseFlash - cdt * 3);
    }
    if (shieldPressed) {
      triggerShield();
    }

    player.rampCooldown = Math.max(0, player.rampCooldown - cdt);
    player.pitCooldown = Math.max(0, player.pitCooldown - cdt);
    player.stripCooldown = Math.max(0, player.stripCooldown - cdt);
    player.hazardHitCooldown = Math.max(0, player.hazardHitCooldown - cdt);
    player.driftBoostTimer = Math.max(0, player.driftBoostTimer - cdt);
    player.speedStripTimer = Math.max(0, player.speedStripTimer - cdt);
    player.launchBoostTimer = Math.max(0, player.launchBoostTimer - cdt);
    player.stunTimer = Math.max(0, player.stunTimer - cdt);
    player.noHandsTimer = Math.max(0, player.noHandsTimer - cdt);
    if (player.starStreakTimer > 0) {
      player.starStreakTimer -= cdt;
      if (player.starStreakTimer <= 0) player.starStreak = 0;
    }

    const wantOverdrive = surgeIn && player.nitro > 4 && !player.airborne;
    player.overdriveActive = wantOverdrive;
    if (wantOverdrive) {
      player.nitro = Math.max(0, player.nitro - 29 * cdt);
    } else {
      player.nitro = Math.min(100, player.nitro + (player.isDrifting ? 15 : 5.5) * cdt);
    }

    const boostMult =
      1 +
      (wantOverdrive ? 0.34 * handling.boostPower : 0) +
      (player.driftBoostTimer > 0 ? 0.22 : 0) +
      (player.speedStripTimer > 0 ? 0.3 : 0) +
      (player.launchBoostTimer > 0 ? 0.26 : 0);

    const stunPenalty = player.stunTimer > 0 ? 0.56 : 1.0;
    const edgePenalty = Math.abs(player.lat) > halfTrack * 0.94 ? 0.84 : 1.0;
    const maxSpeed = handling.topSpeed * boostMult * stunPenalty * edgePenalty;

    const effectiveGas = gasIn || wantOverdrive || player.forcedDriftTimer > 0 || player.speedStripTimer > 0;
    player.throttle = effectiveGas ? 1 : 0;
    player.braking = brakeIn && !effectiveGas && !player.airborne;

    if (!player.airborne) {
      if (effectiveGas) {
        const accelGain = handling.accel * (wantOverdrive ? 1.65 : 1.0) * (player.launchBoostTimer > 0 ? 1.5 : 1.0);
        player.speed += accelGain * cdt;
      } else if (brakeIn && Math.abs(steerIn) < 0.25) {
        player.speed -= 42 * cdt;
      } else {
        player.speed -= 12 * cdt;
      }
      if (player.speed > maxSpeed) {
        player.speed = lerp(player.speed, maxSpeed, Math.min(1, cdt * 4.5));
      }
      player.speed = clamp(player.speed, 0, handling.topSpeed * 1.62);
    } else {
      player.speed = Math.max(14, player.speed - 2.2 * cdt);
    }

    let effSteer = steerIn;
    let driftHeld = false;
    if (player.forcedDriftTimer > 0) {
      player.forcedDriftTimer = Math.max(0, player.forcedDriftTimer - cdt);
      effSteer = player.forcedDriftDir * 0.82;
      driftHeld = true;
    } else if (!player.airborne && player.speed > 18) {
      const roadCurv = track ? Math.abs(track.sampleAt(player.s, _sample).curvature || 0) : 0;
      driftHeld = (brakeIn && Math.abs(steerIn) > 0.25) || (Math.abs(steerIn) > 0.78 && (roadCurv > 0.004 || player.speed > 36));
    }

    player.steer = lerp(player.steer, effSteer, Math.min(1, cdt * 12));

    if (!player.airborne && driftHeld && Math.abs(effSteer) > 0.2 && player.speed > 18) {
      if (!player.isDrifting) {
        player.isDrifting = true;
        player.driftDir = Math.sign(effSteer) || 1;
        player.driftTime = 0;
      }
      player.driftTime += cdt;
      const targetSlip = player.driftDir * clamp(0.24 + Math.min(0.24, player.driftTime * 0.16), 0.18, 0.48);
      player.slipAngle = lerp(player.slipAngle, targetSlip, Math.min(1, cdt * 7.5));
    } else {
      if (player.isDrifting && player.driftTime >= 0.48) {
        player.driftBoostTimer = Math.min(1.45, 0.55 + player.driftTime * 0.35);
        player.nitro = clamp(player.nitro + 16, 0, 100);
        player.speed = Math.min(handling.topSpeed * 1.45, player.speed + 7.5);
        const pts = Math.round(250 + player.driftTime * 180);
        player.score += pts;
        if (audio) audio.playDriftBoost();
        emit('drift-boost', { points: pts, duration: player.driftTime });
      }
      player.isDrifting = false;
      player.driftTime = 0;
      player.slipAngle = lerp(player.slipAngle, 0, Math.min(1, cdt * 8.5));
    }

    const latAgility = (player.airborne ? 6.5 : 15.5) * handling.grip * (player.isDrifting ? 1.18 : 1.0);
    const speedFactor = clamp(player.speed / 24, 0.25, 1.35);
    player.latVel = lerp(player.latVel, player.steer * latAgility * speedFactor, Math.min(1, cdt * 10));
    player.lat += player.latVel * cdt;

    if (Math.abs(player.lat) > halfTrack) {
      player.lat = Math.sign(player.lat) * halfTrack;
      player.latVel *= -0.25;
      player.speed *= 0.965;
    }

    const dsForward = player.speed * cdt;
    player.progressS += dsForward;
    player.s = track ? track.wrapS(player.progressS) : player.progressS;
    player.surfaceType = track ? track.getSurfaceType(player.s, player.lat) : 'flour';

    if (track && !player.airborne && player.rampCooldown <= 0) {
      const ramps = track.getRamps();
      for (let i = 0; i < ramps.length; i += 1) {
        const rm = ramps[i];
        const ds = track.signedDeltaS(player.s, rm.s);
        if (ds >= rm.length * 0.25 && ds <= rm.length * 0.56 && Math.abs(player.lat - rm.lat) <= rm.width * 0.58) {
          if (player.speed > 14) {
            launchAirborne(rm.launchSpeed + player.speed * 0.14, false);
            break;
          }
        }
      }
    }

    if (player.airborne) {
      player.airTime += cdt;
      if (stuntPressed) queueAirTrick('special');
      else if (airUpPressed) queueAirTrick('backflip');
      else if (airDownPressed) queueAirTrick('frontflip');
      else if (airLeftPressed) queueAirTrick('roll-left');
      else if (airRightPressed) queueAirTrick('roll-right');

      const spinRate = 10.8 * handling.stuntSpin;
      player.airPitch += clamp(player.airPitchGoal - player.airPitch, -spinRate * cdt, spinRate * cdt);
      player.airRoll += clamp(player.airRollGoal - player.airRoll, -spinRate * cdt, spinRate * cdt);
      player.airYaw += clamp(player.airYawGoal - player.airYaw, -spinRate * cdt, spinRate * cdt);

      player.airVelY -= 27.5 * cdt;
      player.airHeight += player.airVelY * cdt;
      if (player.airHeight <= 0) {
        finishLanding();
      }
    }

    if (track) {
      const strips = track.getSpeedStrips();
      if (player.stripCooldown <= 0 && !player.airborne) {
        for (let i = 0; i < strips.length; i += 1) {
          const st = strips[i];
          if (
            Math.abs(track.signedDeltaS(player.s, st.s)) <= st.length * 0.55 &&
            Math.abs(player.lat - st.lat) <= st.width * 0.65
          ) {
            player.speedStripTimer = 1.25;
            player.stripCooldown = 0.75;
            player.nitro = clamp(player.nitro + 18, 0, 100);
            player.speed = Math.min(handling.topSpeed * 1.52, player.speed + 12);
            player.score += 300;
            if (audio) audio.playSpeedStrip();
            emit('speed-strip', { points: 300 });
            break;
          }
        }
      }

      const pit = track.getPitTunnel();
      if (pit && player.pitCooldown <= 0) {
        if (Math.abs(track.signedDeltaS(player.s, pit.s)) <= pit.length * 0.55) {
          player.pitCooldown = 6.0;
          player.stunTimer = 0;
          player.nitro = clamp(player.nitro + 48, 0, 100);
          player.shieldCooldown = 0;
          player.score += 400;
          if (audio) audio.playSpeedStrip();
          emit('pit-repair', { points: 400 });
        }
      }

      const stars = track.getStars();
      for (let i = 0; i < stars.length; i += 1) {
        const star = stars[i];
        if (star.collected) continue;
        const dS = Math.abs(track.signedDeltaS(player.s, star.s));
        const dL = Math.abs(player.lat - star.lat);
        const dY = Math.abs(player.groundY + player.airHeight + 1.0 - star.baseY);
        if (dS < 3.0 && dL < 2.5 && dY < 2.8) {
          star.collected = true;
          star.mesh.visible = false;
          player.stars += 1;
          player.starStreak += 1;
          player.starStreakTimer = 3.5;
          const bonus = 150 + Math.min(5, player.starStreak - 1) * 50;
          player.score += bonus;
          player.nitro = clamp(player.nitro + 8, 0, 100);
          if (audio) audio.playStarCollect(player.starStreak);
          emit('star', { stars: player.stars, streak: player.starStreak, points: bonus });
        }
      }

      const hazards = track.getHazards();
      let nearestWarn = null;
      let nearestWarnDist = Infinity;
      for (let i = 0; i < hazards.length; i += 1) {
        const hz = hazards[i];
        const ds = track.signedDeltaS(hz.s, player.s);
        if (hz.warning && ds > -12 && ds < 120 && Math.abs(ds) < nearestWarnDist) {
          nearestWarnDist = Math.abs(ds);
          nearestWarn = hz;
        }
        if (
          hz.danger &&
          player.hazardHitCooldown <= 0 &&
          Math.abs(ds) < 4.5 &&
          player.lat >= hz.latMin &&
          player.lat <= hz.latMax &&
          player.airHeight < 3.4
        ) {
          player.hazardHitCooldown = 1.4;
          if (player.shieldActive) {
            player.shieldPulseFlash = 1.0;
            player.score += 350;
            player.nitro = clamp(player.nitro + 22, 0, 100);
            if (audio) audio.playShieldPop();
            emit('shield-deflect', { hazard: hz.label, points: 350 });
          } else {
            player.stunTimer = 1.1;
            player.speed *= 0.48;
            player.stuntCombo = 0;
            suspension.applyImpulse(-4.2, -1.6, (Math.random() - 0.5) * 2.2);
            if (audio) {
              if (hz.type === 'cat') audio.playPawThump(1.15);
              else audio.playBump(1.2);
            }
            emit('hazard-hit', { hazard: hz.label, type: hz.type });
          }
        }
      }
      activeHazard = nearestWarn;
      if (nearestWarn && nearestWarn.id !== lastWarnedHazardId) {
        lastWarnedHazardId = nearestWarn.id;
        if (audio) {
          if (nearestWarn.type === 'cat') audio.playKittenMeow();
          else audio.playTrainWhistle();
        }
      } else if (!nearestWarn) {
        lastWarnedHazardId = '';
      }
    }

    syncPlayerTransform();

    const baseGroundY = player.groundY;
    suspension.update(cdt, {
      wx: player.worldPos.x,
      wz: player.worldPos.z,
      yaw: player.yaw,
      steer: player.steer + player.slipAngle * 0.9,
      accel: player.throttle * (player.overdriveActive ? 1.5 : 1.0),
      brake: player.braking ? 1.0 : 0,
      speed: player.speed,
      sampleGroundY: (gx, gz) => {
        if (!track) return baseGroundY;
        const bump = track.getSurfaceBump(player.s + (gz - player.worldPos.z) * 0.35, player.lat + (gx - player.worldPos.x) * 0.35);
        return baseGroundY + bump;
      },
      enabled: !player.airborne,
    });

    if (tireVfx && !player.airborne && player.speed > 7) {
      const rate = player.isDrifting ? 0.024 : player.overdriveActive ? 0.032 : 0.068;
      plumeAcc += cdt;
      if (plumeAcc >= rate) {
        plumeAcc = 0;
        const pts = playerKart ? playerKart.getWheelContactPoints(_wheelPts) : null;
        const surf = player.overdriveActive && Math.random() < 0.45 ? 'stars' : player.surfaceType;
        const intensity = player.isDrifting ? 1.35 : player.overdriveActive ? 1.15 : 0.65;
        for (let w = 2; w < 4; w += 1) {
          const px = pts ? pts[w].x : player.worldPos.x + (w === 2 ? -0.9 : 0.9);
          const py = pts ? pts[w].y : player.groundY + 0.06;
          const pz = pts ? pts[w].z : player.worldPos.z;
          tireVfx.emitPlume(px, py, pz, (Math.random() - 0.5) * 1.8, 0.9, (Math.random() - 0.5) * 1.8, surf, intensity);
        }
      }

      if (player.isDrifting || player.braking) {
        skidAcc += cdt;
        if (skidAcc >= 0.042) {
          skidAcc = 0;
          const pts = playerKart ? playerKart.getWheelContactPoints(_wheelPts) : null;
          for (let w = 2; w < 4; w += 1) {
            const px = pts ? pts[w].x : player.worldPos.x + (w === 2 ? -0.9 : 0.9);
            const py = pts ? pts[w].y : player.groundY;
            const pz = pts ? pts[w].z : player.worldPos.z;
            tireVfx.emitSkid(px, py, pz, player.yaw + player.slipAngle, 0.36, 0.58, player.surfaceType, 0.85);
          }
        }
      }
    }

    updateRivals(cdt);

    if (player.progressS >= raceDistance) {
      phase = 'finished';
      const posBonus = player.position === 1 ? 2500 : player.position === 2 ? 1500 : player.position === 3 ? 800 : 300;
      player.score += posBonus;
      if (audio) audio.playFinishFanfare(player.position === 1);
      emit('finish', {
        position: player.position,
        timeMs: Math.round(raceTimeMs),
        score: player.score,
        stars: player.stars,
        bestStuntCombo: player.bestStuntCombo,
        bestStuntChain: player.bestStuntChain,
        won: player.position === 1,
      });
    }

    return getSnapshot();
  }

  function getSuspensionAudit() {
    return {
      heave: suspension.heave,
      roll: suspension.roll,
      pitch: suspension.pitch,
      slipAngle: player.slipAngle,
      isDrifting: player.isDrifting,
      compressions: Array.from(suspension.compression),
      wheelBounces: [...suspension.wheelBounces],
      surfaceType: player.surfaceType,
    };
  }

  function getSnapshot() {
    const progress = clamp(player.progressS / Math.max(1, raceDistance), 0, 1);
    const speedKmh = Math.round(player.speed * 3.6);
    return {
      phase,
      mode,
      racerId: player.id,
      s: Number(player.s.toFixed(2)),
      progressS: Number(player.progressS.toFixed(2)),
      progress: Number(progress.toFixed(4)),
      lat: Number(player.lat.toFixed(2)),
      speed: Number(player.speed.toFixed(2)),
      speedKmh,
      speedRatio: clamp(player.speed / (handling.topSpeed * 1.35), 0, 1),
      steer: player.steer,
      throttle: player.throttle,
      braking: player.braking,
      slipAngle: Number(player.slipAngle.toFixed(4)),
      isDrifting: player.isDrifting,
      nitro: Number(player.nitro.toFixed(1)),
      overdrive: player.overdriveActive || player.driftBoostTimer > 0 || player.speedStripTimer > 0 || player.launchBoostTimer > 0 ? 1 : 0,
      overdriveActive: player.overdriveActive,
      shieldActive: player.shieldActive,
      shieldReady: !player.shieldActive && player.shieldCooldown <= 0,
      shieldTimer: Number(player.shieldTimer.toFixed(2)),
      shieldCooldown: Number(player.shieldCooldown.toFixed(2)),
      shieldPulseFlash: player.shieldPulseFlash,
      airborne: player.airborne,
      airHeight: Number(player.airHeight.toFixed(2)),
      airPitch: player.airPitch,
      airRoll: player.airRoll,
      airYaw: player.airYaw,
      airTricks: [...player.airTricks],
      airPoints: player.airPoints,
      noHands: player.noHandsTimer > 0 ? 1 : 0,
      stuntCombo: player.stuntCombo,
      bestStuntCombo: player.bestStuntCombo,
      bestStuntChain: player.bestStuntChain,
      score: player.score,
      stars: player.stars,
      position: player.position,
      raceTimeMs: Math.round(raceTimeMs),
      surfaceType: player.surfaceType,
      activeHazard: activeHazard
        ? { id: activeHazard.id, type: activeHazard.type, label: activeHazard.label, mode: activeHazard.mode }
        : null,
      duelRival: duelRival
        ? { id: duelRival.id, name: duelRival.name, ahead: duelRival.progressS > player.progressS }
        : null,
      worldPos: player.worldPos,
      yaw: player.yaw,
      roadSlope: player.roadSlope,
      groundY: player.groundY,
      suspension: getSuspensionAudit(),
      rivals,
    };
  }

  return {
    player,
    rivals,
    suspension,
    resetToStart,
    setPhase(nextPhase) {
      phase = nextPhase;
    },
    getPhase: () => phase,
    step,
    triggerDrift,
    triggerStuntJump,
    triggerShield,
    teleportTo,
    getSuspensionAudit,
    getSnapshot,
  };
}
