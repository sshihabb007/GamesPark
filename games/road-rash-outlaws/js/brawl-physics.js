import { THREE } from '../../../js/three-realism-suite.js';
import {
  OUTLAW_BIKE_MAP,
  OUTLAW_BIKES,
  RIVAL_ROSTER,
  OFFICER_OLEARY,
  createOutlawMotorcycle,
  createTrafficVehicle,
} from './outlaw-bikes.js';

const MPH_PER_MPS = 2.23694;
const MPS_PER_MPH = 1 / MPH_PER_MPS;
const MAX_LEAN_RAD = (42 * Math.PI) / 180;
const GRAVITY = 26.5;

const WEAPON_DAMAGE = Object.freeze({
  fists: 16,
  club: 26,
  chain: 31,
  crowbar: 38,
});

const TRAFFIC_COLORS = Object.freeze([
  0x2563eb, 0xdc2626, 0xf8fafc, 0x0f766e, 0xd97706, 0x475569, 0x7c3aed, 0x16a34a,
]);

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function safeNum(v, fallback = 0) {
  return Number.isFinite(v) ? v : fallback;
}

export function createBrawlSimulation({
  scene,
  track,
  bikeId = 'shuriken-400',
  initialBikeDamage = 0,
  pbrLib,
  tireVfx = null,
  audio = null,
  onCallout = null,
  onFinish = null,
}) {
  const bikeSpec = OUTLAW_BIKE_MAP[bikeId] || OUTLAW_BIKES[0];
  const phys = bikeSpec.physics;
  const maxSpeedMps = phys.maxSpeedMph * MPS_PER_MPH;
  const nitroBoostMps = phys.nitroBoostMph * MPS_PER_MPH;

  const actorGroup = new THREE.Group();
  actorGroup.name = 'road-rash-actors';
  if (scene) scene.add(actorGroup);

  // Player Bike & Rider ("Shihab")
  const playerBike = createOutlawMotorcycle(
    {
      id: 'player',
      bikeId: bikeSpec.id,
      spec: bikeSpec,
      isPlayer: true,
      rider: {
        name: 'Shihab',
        jacket: 0x16181f,
        stripe: bikeSpec.accent,
        helmet: bikeSpec.primary,
        weapon: 'fists',
        isCop: false,
      },
    },
    pbrLib
  );
  actorGroup.add(playerBike.root);
  actorGroup.add(playerBike.runBackMesh);

  const startBikeHp = clamp(
    phys.maxBikeHp * (1 - clamp(Number(initialBikeDamage) || 0, 0, 85) / 100),
    phys.maxBikeHp * 0.2,
    phys.maxBikeHp
  );

  const player = {
    name: 'Shihab',
    s: 0,
    lat: 1.8,
    latVel: 0,
    speed: 0,
    rpm: 1650,
    gear: 1,
    steer: 0,
    leanRoll: 0,
    slipAngle: 0,
    isDrifting: false,
    driftTimer: 0,
    forcedDriftTimer: 0,
    nitro: phys.nitroCapacity,
    maxNitro: phys.nitroCapacity,
    nitroActive: false,
    hp: phys.maxHp,
    maxHp: phys.maxHp,
    bikeHp: startBikeHp,
    maxBikeHp: phys.maxBikeHp,
    weapon: 'fists',
    attackType: 'none',
    attackSide: 1,
    attackTimer: 0,
    attackDur: 0.36,
    attackHitDone: false,
    attackCooldown: 0,
    invulnTimer: 0,
    // 2-wheel fork & swingarm suspension + hilltop airtime
    heave: 0,
    heaveVel: 0,
    suspPitch: 0,
    suspPitchVel: 0,
    frontComp: 0,
    rearComp: 0,
    airborne: false,
    airHeight: 0,
    airVelY: 0,
    prevSlope: 0,
    surfaceType: 'asphalt',
    // Classic Road Rash Wipeout & Sprint-Back state
    state: 'riding', // 'riding' | 'sprint_back' | 'busted' | 'wrecked' | 'finished'
    sprintTimer: 0,
    sprintDur: 2.2,
    sprintStartS: 0,
    sprintStartLat: 0,
    bikeSlideS: 0,
    bikeSlideLat: 0,
    bikeTipDir: 1,
    runPhase: 0,
    // Telemetry & Scoring
    kos: 0,
    score: 0,
    bonusCash: 0,
    nearMissCount: 0,
    weaponSteals: 0,
    elapsedSec: 0,
    finishTimeSec: 0,
    position: 12,
    busted: false,
    wrecked: false,
    finished: false,
    worldX: 0,
    worldY: 0,
    worldZ: 0,
    yaw: 0,
    roadPitch: 0,
    groundY: 0,
  };

  // 11 Named Rivals
  const rivals = [];
  for (let i = 0; i < RIVAL_ROSTER.length; i += 1) {
    const rSpec = RIVAL_ROSTER[i];
    const rBike = createOutlawMotorcycle(
      {
        id: rSpec.id,
        bikeId: i % 3 === 0 ? 'kamikaze-1000' : i % 2 === 0 ? 'diablo-750' : 'shuriken-400',
        primary: rSpec.bikePrimary,
        secondary: rSpec.bikeSecondary,
        accent: rSpec.accent,
        rider: {
          name: rSpec.name,
          jacket: rSpec.jacket,
          stripe: rSpec.stripe,
          helmet: rSpec.helmet,
          weapon: rSpec.weapon,
          isCop: false,
        },
      },
      pbrLib
    );
    actorGroup.add(rBike.root);
    actorGroup.add(rBike.runBackMesh);

    const gridRow = Math.floor(i / 2);
    const gridSide = i % 2 === 0 ? -1 : 1;
    rivals.push({
      id: rSpec.id,
      name: rSpec.name,
      spec: rSpec,
      bike: rBike,
      isCop: false,
      s: 12 + gridRow * 14 + (i % 2) * 5,
      lat: gridSide * (1.8 + (i % 3) * 1.1),
      latVel: 0,
      targetLat: gridSide * 2.2,
      speed: 0,
      baseTopSpeed: maxSpeedMps * (0.84 + rSpec.skill * 0.2),
      hp: 100,
      maxHp: 100,
      weapon: rSpec.weapon,
      state: 'riding', // 'riding' | 'wiped_out' | 'finished'
      downTimer: 0,
      tipDir: 1,
      windupTimer: 0,
      windupDur: 0.48,
      attackType: 'none',
      attackSide: 1,
      attackTimer: 0,
      attackDur: 0.38,
      attackHitDone: false,
      attackCooldown: 1.4 + (i % 4) * 0.4,
      leanRoll: 0,
      shovedByPlayerTimer: 0,
      finishTimeSec: 0,
      worldX: 0,
      worldY: 0,
      worldZ: 0,
      yaw: 0,
      groundY: 0,
    });
  }

  // Officer O'Leary (Police Moto Interceptor)
  const copBike = createOutlawMotorcycle(
    {
      id: OFFICER_OLEARY.id,
      bikeId: 'diablo-750',
      isCop: true,
      primary: OFFICER_OLEARY.bikePrimary,
      secondary: OFFICER_OLEARY.bikeSecondary,
      accent: OFFICER_OLEARY.accent,
      rider: OFFICER_OLEARY,
    },
    pbrLib
  );
  actorGroup.add(copBike.root);
  actorGroup.add(copBike.runBackMesh);

  const cop = {
    id: OFFICER_OLEARY.id,
    name: OFFICER_OLEARY.name,
    isCop: true,
    bike: copBike,
    active: false,
    s: -45,
    lat: -2.4,
    latVel: 0,
    speed: 0,
    hp: 120,
    maxHp: 120,
    weapon: 'club',
    state: 'riding',
    downTimer: 0,
    tipDir: 1,
    chaseTimer: 0,
    cooldownTimer: 11.0,
    windupTimer: 0,
    windupDur: 0.44,
    attackType: 'none',
    attackSide: 1,
    attackTimer: 0,
    attackDur: 0.36,
    attackHitDone: false,
    attackCooldown: 1.4,
    leanRoll: 0,
    worldX: 0,
    worldY: 0,
    worldZ: 0,
    yaw: 0,
    groundY: 0,
  };
  copBike.root.visible = false;

  // 12 Recycled 3D Traffic Vehicles (Oncoming in left lanes + Same-Way in right lanes)
  const traffic = [];
  const trafficKinds = ['sedan', 'pickup', 'van', 'sedan'];
  for (let i = 0; i < 12; i += 1) {
    const kind = trafficKinds[i % trafficKinds.length];
    const color = TRAFFIC_COLORS[i % TRAFFIC_COLORS.length];
    const mesh = createTrafficVehicle(kind, color, pbrLib);
    actorGroup.add(mesh.root);
    const oncoming = i % 2 === 0;
    const laneOffset = oncoming ? -(1.8 + (i % 2) * 2.5) : 1.9 + (i % 2) * 2.4;
    traffic.push({
      mesh,
      kind,
      oncoming,
      s: 95 + i * 74,
      lat: laneOffset,
      speed: oncoming ? -(17 + (i % 3) * 4) : 18 + (i % 3) * 4,
      halfW: mesh.width * 0.5,
      halfL: mesh.length * 0.5,
      honked: false,
      nearMissed: false,
      worldX: 0,
      worldY: 0,
      worldZ: 0,
    });
  }

  const _sample = {};
  const _sampleF = {};
  const _sampleR = {};
  const _wheelPts = [
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 0 },
  ];
  let calloutCooldown = 0;
  let plumeAccum = 0;
  let skidAccum = 0;
  let finishTriggered = false;
  let cameraShake = 0;
  let lastMeleeEvent = null;

  function emitCallout(text, kind = 'weapon', duration = 1.9) {
    if (typeof onCallout === 'function') {
      onCallout(text, kind, duration);
    }
  }

  function emitSparksAt(x, y, z, intensity = 1.35) {
    if (!tireVfx) return;
    for (let i = 0; i < 3; i += 1) {
      tireVfx.emitPlume(
        x,
        y,
        z,
        (Math.random() - 0.5) * 6,
        1.8 + Math.random() * 2.4,
        (Math.random() - 0.5) * 6,
        'sparks',
        intensity
      );
    }
  }

  function getAllCombatTargets() {
    const list = rivals.slice();
    if (cop.active && cop.state === 'riding') list.push(cop);
    return list;
  }

  function placeActorOnTrack(actorObj, meshObj, s, lat, extraY = 0, yawOffset = 0, pitchExtra = 0, roll = 0) {
    track.sampleTrack(s, _sample);
    const groundY = track.getGroundHeight(s, lat);
    const wx = _sample.x + _sample.rx * lat;
    const wz = _sample.z + _sample.rz * lat;
    const roadPitch = Math.atan(_sample.slope);

    actorObj.worldX = wx;
    actorObj.worldY = groundY + extraY;
    actorObj.worldZ = wz;
    actorObj.yaw = _sample.yaw + yawOffset;
    actorObj.groundY = groundY;
    actorObj.roadPitch = roadPitch;

    meshObj.position.set(wx, groundY + extraY, wz);
    meshObj.rotation.set(roadPitch + pitchExtra, _sample.yaw + yawOffset, roll);
  }

  function triggerPlayerWipeout(reason = 'CRASH!', tipDir = 1) {
    if (player.state !== 'riding' || finishTriggered) return;

    cameraShake = 0.85;
    if (audio) audio.playCrash(1.1);
    emitSparksAt(player.worldX, player.worldY + 0.5, player.worldZ, 1.8);

    // Check totaled bike
    if (player.bikeHp <= 0) {
      player.bikeHp = 0;
      player.state = 'wrecked';
      player.wrecked = true;
      player.speed = 0;
      emitCallout('BIKE WRECKED!', 'busted', 3.0);
      finalizeRace();
      return;
    }

    // Check Officer O'Leary arrest -> BUSTED!
    if (cop.active && cop.state === 'riding' && Math.abs(cop.s - player.s) < 22) {
      player.state = 'busted';
      player.busted = true;
      player.speed = 0;
      if (audio) audio.playBusted();
      emitCallout("BUSTED BY OFFICER O'LEARY!", 'busted', 3.4);
      finalizeRace();
      return;
    }

    // Classic Road Rash Wipeout & Sprint-Back Recovery (~2.2s)
    player.state = 'sprint_back';
    player.sprintDur = 2.2;
    player.sprintTimer = player.sprintDur;
    player.sprintStartS = player.s;
    player.sprintStartLat = clamp(player.lat - tipDir * 1.4, -track.halfWidth + 0.8, track.halfWidth - 0.8);
    player.bikeSlideS = Math.min(track.length - 8, player.s + clamp(10 + player.speed * 0.16, 11, 18));
    player.bikeSlideLat = clamp(player.lat + tipDir * 0.9, -track.halfWidth + 1.0, track.halfWidth - 1.0);
    player.bikeTipDir = tipDir >= 0 ? 1 : -1;
    player.speed = 0;
    player.airborne = false;
    player.airHeight = 0;
    player.airVelY = 0;
    player.runPhase = 0;
    emitCallout(`${reason} SPRINT BACK TO BIKE!`, 'sprint', 2.3);
  }

  function knockDownTarget(target, shoveDir = 1, cause = 'KNOCKED OUT!', creditPlayer = true) {
    if (target.state !== 'riding') return;
    target.state = 'wiped_out';
    target.hp = 0;
    target.downTimer = target.isCop ? 14.0 : 4.4;
    target.tipDir = shoveDir >= 0 ? 1 : -1;
    target.speed *= 0.28;
    target.windupTimer = 0;
    target.attackTimer = 0;
    if (!creditPlayer) return;

    player.kos += 1;
    player.score += target.isCop ? 1000 : 500;
    player.bonusCash += target.isCop ? 250 : 120;
    player.nitro = Math.min(player.maxNitro, player.nitro + 24);
    cameraShake = Math.max(cameraShake, 0.45);
    emitSparksAt(target.worldX, target.worldY + 0.6, target.worldZ, 1.7);
    if (audio) {
      audio.playCrash(0.95);
      audio.playGroan(1.0);
    }

    if (target.isCop) {
      cop.chaseTimer = 0;
      cop.cooldownTimer = 26.0;
      emitCallout("OFFICER O'LEARY WRECKED! +$250", 'ko', 2.5);
    } else {
      emitCallout(`${target.name.toUpperCase()} ${cause}`, 'ko', 2.0);
    }
  }

  function executePlayerAttack(kind = 'strike', forceHitTarget = null) {
    if (player.state !== 'riding' || finishTriggered) return null;
    if (!forceHitTarget && player.attackCooldown > 0) return null;

    const targets = getAllCombatTargets();
    let best = forceHitTarget;
    let bestDist = Infinity;

    if (!best) {
      for (let i = 0; i < targets.length; i += 1) {
        const t = targets[i];
        if (t.state !== 'riding') continue;
        const ds = Math.abs(t.s - player.s);
        const dLat = Math.abs(t.lat - player.lat);
        if (ds <= 4.6 && dLat <= 3.35) {
          const d = Math.hypot(ds, dLat * 1.15);
          if (d < bestDist) {
            bestDist = d;
            best = t;
          }
        }
      }
    }

    const side = best ? (best.lat >= player.lat ? 1 : -1) : player.steer < -0.1 ? -1 : 1;
    player.attackType = kind === 'kick' ? 'kick' : 'strike';
    player.attackSide = side;
    player.attackDur = kind === 'kick' ? 0.34 : 0.32;
    player.attackTimer = player.attackDur;
    player.attackCooldown = kind === 'kick' ? 0.42 : 0.36;
    player.attackHitDone = true;

    if (!best) {
      if (audio) {
        if (kind === 'kick') audio.playKick(false, 0.7);
        else if (player.weapon === 'fists') audio.playPunch(false, 0.7);
        else audio.playWeaponClang(player.weapon, false, 0.75);
      }
      return { hit: false, kind, side, weapon: player.weapon };
    }

    // Weapon Steal check: striking an armed rival during their wind-up or attack steals their weapon!
    let stolenWeapon = null;
    if (
      kind === 'strike' &&
      best.weapon &&
      best.weapon !== 'fists' &&
      (best.windupTimer > 0 || best.attackTimer > 0 || Boolean(forceHitTarget))
    ) {
      stolenWeapon = best.weapon;
      player.weapon = stolenWeapon;
      best.weapon = 'fists';
      best.windupTimer = 0;
      best.bike.setWeapon('fists');
      playerBike.setWeapon(player.weapon);
      player.weaponSteals += 1;
      player.score += 350;
      if (audio) audio.playWeaponSteal();
      emitCallout(`${stolenWeapon.toUpperCase()} STOLEN FROM ${best.name.toUpperCase()}!`, 'weapon', 2.2);
    }

    const baseDmg = kind === 'kick' ? 19 : WEAPON_DAMAGE[player.weapon] || 16;
    best.hp = Math.max(0, best.hp - baseDmg);
    best.latVel += side * (kind === 'kick' ? 10.2 : 4.2);
    best.shovedByPlayerTimer = kind === 'kick' ? 2.6 : 1.5;
    player.score += kind === 'kick' ? 110 : player.weapon === 'fists' ? 95 : 155;
    player.nitro = Math.min(player.maxNitro, player.nitro + 8);
    cameraShake = Math.max(cameraShake, kind === 'kick' ? 0.28 : 0.22);

    const midX = (player.worldX + best.worldX) * 0.5;
    const midY = (player.worldY + best.worldY) * 0.5 + 0.85;
    const midZ = (player.worldZ + best.worldZ) * 0.5;
    emitSparksAt(midX, midY, midZ, player.weapon !== 'fists' ? 1.6 : 1.15);

    if (audio) {
      if (kind === 'kick') audio.playKick(true, 1.1);
      else if (player.weapon === 'fists') audio.playPunch(true, 1.05);
      else audio.playWeaponClang(player.weapon, true, 1.15);
    }

    let knockedOut = false;
    if (best.hp <= 0) {
      knockedOut = true;
      // Steal weapon on KO too if we still have fists!
      if (!stolenWeapon && player.weapon === 'fists' && best.weapon && best.weapon !== 'fists') {
        stolenWeapon = best.weapon;
        player.weapon = stolenWeapon;
        best.weapon = 'fists';
        best.bike.setWeapon('fists');
        playerBike.setWeapon(player.weapon);
        player.weaponSteals += 1;
        if (audio) audio.playWeaponSteal();
      }
      knockDownTarget(best, side, 'KNOCKED OUT!');
    } else if (!stolenWeapon) {
      if (kind === 'kick') {
        emitCallout(`BOOTED ${best.name.toUpperCase()}!`, 'weapon', 1.3);
      } else if (player.weapon !== 'fists') {
        emitCallout(`${player.weapon.toUpperCase()} SMASH ON ${best.name.toUpperCase()}!`, 'weapon', 1.3);
      }
    }

    lastMeleeEvent = {
      hit: true,
      kind,
      side,
      target: best.name,
      damage: baseDmg,
      targetHp: best.hp,
      weapon: player.weapon,
      stolenWeapon,
      knockedOut,
    };
    return lastMeleeEvent;
  }

  function finalizeRace() {
    if (finishTriggered) return;
    finishTriggered = true;
    player.finishTimeSec = player.elapsedSec;
    if (!player.busted && !player.wrecked) {
      player.finished = true;
      player.state = 'finished';
    }

    // Build sorted 12-rider standings
    const entries = [
      {
        name: player.name,
        isPlayer: true,
        s: player.s,
        finished: player.finished,
        timeSec: player.finished ? player.finishTimeSec : 0,
      },
    ];
    for (let i = 0; i < rivals.length; i += 1) {
      const r = rivals[i];
      const estTime = r.finishTimeSec > 0
        ? r.finishTimeSec
        : player.elapsedSec + Math.max(0.25, (track.length - r.s) / Math.max(24, r.baseTopSpeed));
      entries.push({
        name: r.name,
        isPlayer: false,
        s: r.s,
        finished: r.state === 'finished',
        timeSec: estTime,
      });
    }

    entries.sort((a, b) => {
      if (a.finished && b.finished) return a.timeSec - b.timeSec;
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      return b.s - a.s;
    });

    const finalPos = player.busted || player.wrecked
      ? 12
      : Math.max(1, entries.findIndex((e) => e.isPlayer) + 1);
    player.position = finalPos;

    const p1 = track.spec.prize1st;
    const purseByPos = [0, p1, Math.round(p1 * 0.62), Math.round(p1 * 0.36), Math.round(p1 * 0.2), Math.round(p1 * 0.14), Math.round(p1 * 0.1)];
    const placePrize = player.busted || player.wrecked ? 0 : (purseByPos[finalPos] || 0);
    const totalPrize = player.busted || player.wrecked ? 0 : placePrize + player.bonusCash;
    const qualified = !player.busted && !player.wrecked && finalPos <= 3;

    if (qualified && audio) {
      audio.playVictoryRiff();
    }

    if (typeof onFinish === 'function') {
      onFinish({
        trackId: track.id,
        bikeId: bikeSpec.id,
        position: finalPos,
        timeMs: Math.round(player.finishTimeSec * 1000),
        prizeCash: totalPrize,
        placePrize,
        bonusCash: player.bonusCash,
        kos: player.kos,
        score: Math.round(player.score),
        busted: player.busted,
        wrecked: player.wrecked,
        qualified,
        bikeHealthPct: Math.round((player.bikeHp / player.maxBikeHp) * 100),
        standings: entries.slice(0, 3).map((e, idx) => ({
          rank: idx + 1,
          name: e.name,
          isPlayer: e.isPlayer,
          timeSec: e.timeSec || player.elapsedSec + idx * 1.4,
        })),
      });
    }
  }

  function updateTraffic(dt) {
    for (let i = 0; i < traffic.length; i += 1) {
      const car = traffic[i];
      car.s += car.speed * dt;

      // Recycle vehicles smoothly ahead of the player
      if (car.s < player.s - 48 || car.s > player.s + 520) {
        const aheadOffset = 220 + ((i * 53 + Math.abs(player.s * 0.3)) % 280);
        car.s = Math.min(track.length - 15, player.s + aheadOffset);
        if (car.s < player.s + 90) car.s = player.s + 140 + i * 28;
        car.honked = false;
        car.nearMissed = false;
      }

      const yawOff = car.oncoming ? Math.PI : 0;
      placeActorOnTrack(car, car.mesh.root, car.s, car.lat, 0, yawOff, 0, 0);
      car.mesh.updateVisuals(Math.abs(car.speed), car.groundY, dt);

      // Player collision & near-miss check
      if (player.state === 'riding' && !finishTriggered) {
        const ds = Math.abs(car.s - player.s);
        const dLat = Math.abs(car.lat - player.lat);
        if (car.oncoming && !car.honked && car.s > player.s && car.s - player.s < 46 && dLat < 2.8) {
          car.honked = true;
          if (audio) audio.playHorn(0.24);
        }

        if (ds < car.halfL + 1.15 && dLat < car.halfW + 0.56 && player.airHeight < 1.35) {
          if (player.invulnTimer <= 0) {
            const impactScale = car.oncoming ? 1.25 : 0.9;
            player.hp = Math.max(0, player.hp - Math.round(28 * impactScale));
            player.bikeHp = Math.max(0, player.bikeHp - Math.round(22 * impactScale));
            const dir = player.lat >= car.lat ? 1 : -1;
            triggerPlayerWipeout('TRAFFIC CRASH!', dir);
          }
        } else if (
          !car.nearMissed &&
          car.s < player.s - 2.2 &&
          player.s - car.s < 9.0 &&
          dLat < car.halfW + 1.45 &&
          player.speed > 34
        ) {
          car.nearMissed = true;
          player.nearMissCount += 1;
          player.score += 75;
          player.nitro = Math.min(player.maxNitro, player.nitro + 6);
        }
      }

      // Rival shoved into traffic -> Instant KO!
      for (let r = 0; r < rivals.length; r += 1) {
        const riv = rivals[r];
        if (riv.state !== 'riding') continue;
        if (Math.abs(car.s - riv.s) < car.halfL + 1.0 && Math.abs(car.lat - riv.lat) < car.halfW + 0.5) {
          knockDownTarget(
            riv,
            riv.lat >= car.lat ? 1 : -1,
            'SMASHED INTO TRAFFIC!',
            riv.shovedByPlayerTimer > 0
          );
        }
      }
    }
  }

  function updateRivals(dt) {
    const hw = track.halfWidth - 1.1;
    for (let i = 0; i < rivals.length; i += 1) {
      const r = rivals[i];

      if (r.state === 'wiped_out') {
        r.downTimer -= dt;
        r.speed = Math.max(0, r.speed - 22 * dt);
        r.s += r.speed * dt;
        placeActorOnTrack(r, r.bike.root, r.s, r.lat, 0, 0, 0, 0);
        r.bike.updateVisuals(
          {
            speedMps: r.speed,
            groundY: r.groundY,
            wipedOut: true,
            bikeTipRoll: r.tipDir * 1.28,
            runBackActive: true,
            runPhase: (4.4 - r.downTimer) * 1.1,
          },
          dt
        );
        track.sampleTrack(Math.max(0, r.s - 3.5), _sample);
        r.bike.runBackMesh.position.set(
          _sample.x + _sample.rx * (r.lat - r.tipDir * 0.9),
          track.getGroundHeight(Math.max(0, r.s - 3.5), r.lat),
          _sample.z + _sample.rz * (r.lat - r.tipDir * 0.9)
        );
        r.bike.runBackMesh.rotation.set(0, _sample.yaw, 0);

        if (r.downTimer <= 0) {
          r.state = 'riding';
          r.hp = r.maxHp;
          r.speed = 24;
          r.bike.runBackMesh.visible = false;
        }
        continue;
      }

      // Rubber-banded outlaw pack AI keeps competitive brawls thrilling
      const distGap = player.s - r.s;
      let targetSpeed = r.baseTopSpeed;
      if (distGap > 55) targetSpeed *= 1.18;
      else if (distGap < -65) targetSpeed *= 0.86;
      else if (Math.abs(distGap) < 18) targetSpeed = lerp(targetSpeed, Math.max(36, player.speed * 1.01), 0.32);

      r.speed = lerp(r.speed, targetSpeed, clamp(dt * 1.8, 0, 1));
      r.s += r.speed * dt;

      if (r.s >= track.length && r.state !== 'finished') {
        r.state = 'finished';
        r.finishTimeSec = player.elapsedSec;
      }

      // Lane weaving + dodging traffic + closing in to brawl with Shihab
      let desiredLat = Math.sin(player.elapsedSec * 0.55 + i * 1.7) * (hw * 0.62);
      if (
        player.state === 'riding' &&
        Math.abs(r.s - player.s) < 14 &&
        r.spec.aggression > 0.58 &&
        r.attackCooldown <= 0.3
      ) {
        const brawlSide = r.lat >= player.lat ? 1 : -1;
        desiredLat = clamp(player.lat + brawlSide * 1.65, -hw, hw);
      }
      r.shovedByPlayerTimer = Math.max(0, r.shovedByPlayerTimer - dt);
      for (let t = 0; t < traffic.length; t += 1) {
        const car = traffic[t];
        const ahead = car.s - r.s;
        if (ahead > -3 && ahead < 68 && Math.abs(car.lat - desiredLat) < car.halfW + 1.8) {
          desiredLat = car.lat > 0 ? -2.8 : 2.8;
        }
      }

      const latErr = desiredLat - r.lat;
      r.latVel += clamp(latErr * 6.5, -11, 11) * dt;
      r.latVel *= Math.exp(-4.2 * dt);
      r.lat += r.latVel * dt;

      // Guardrail / shoulder slam KO from a player kick!
      if (Math.abs(r.lat) > track.halfWidth + 0.9) {
        if (Math.abs(r.latVel) > 5.8 && r.shovedByPlayerTimer > 0) {
          knockDownTarget(r, Math.sign(r.lat), 'SLAMMED INTO GUARDRAIL!', true);
          continue;
        }
        r.lat = clamp(r.lat, -track.halfWidth - 0.5, track.halfWidth + 0.5);
        r.latVel *= -0.45;
      }

      // Rival melee wind-up & strike vs player
      r.attackCooldown = Math.max(0, r.attackCooldown - dt);
      if (r.windupTimer > 0) {
        r.windupTimer -= dt;
        if (r.windupTimer <= 0) {
          r.attackType = 'strike';
          r.attackTimer = r.attackDur;
          r.attackHitDone = false;
        }
      } else if (r.attackTimer > 0) {
        r.attackTimer -= dt;
        if (!r.attackHitDone && r.attackTimer < r.attackDur * 0.55) {
          r.attackHitDone = true;
          if (
            player.state === 'riding' &&
            player.invulnTimer <= 0 &&
            Math.abs(r.s - player.s) < 3.6 &&
            Math.abs(r.lat - player.lat) < 2.65
          ) {
            const dmg = Math.round((WEAPON_DAMAGE[r.weapon] || 14) * 0.55);
            player.hp = Math.max(0, player.hp - dmg);
            player.latVel += (player.lat >= r.lat ? 1 : -1) * 4.5;
            cameraShake = Math.max(cameraShake, 0.25);
            emitSparksAt(
              (player.worldX + r.worldX) * 0.5,
              player.worldY + 0.85,
              (player.worldZ + r.worldZ) * 0.5,
              1.1
            );
            if (audio) {
              if (r.weapon === 'fists') audio.playPunch(true, 0.85);
              else audio.playWeaponClang(r.weapon, true, 0.9);
            }
            if (player.hp <= 0) {
              triggerPlayerWipeout(`KO BY ${r.name.toUpperCase()}!`, player.lat >= r.lat ? 1 : -1);
            }
          }
        }
        if (r.attackTimer <= 0) {
          r.attackType = 'none';
          r.attackCooldown = 2.0 + (1 - r.spec.aggression) * 2.2;
        }
      } else if (
        player.state === 'riding' &&
        r.attackCooldown <= 0 &&
        Math.abs(r.s - player.s) < 3.8 &&
        Math.abs(r.lat - player.lat) < 2.8
      ) {
        r.attackSide = player.lat >= r.lat ? 1 : -1;
        r.windupTimer = r.windupDur;
      }

      r.leanRoll = lerp(r.leanRoll, clamp(-r.latVel * 0.085, -0.58, 0.58), clamp(dt * 8, 0, 1));
      placeActorOnTrack(r, r.bike.root, r.s, r.lat, 0, 0, 0, r.leanRoll);
      r.bike.updateVisuals(
        {
          speedMps: r.speed,
          steerAngle: clamp(-r.latVel * 0.04, -0.35, 0.35),
          leanRoll: r.leanRoll,
          groundY: r.groundY,
          weapon: r.weapon,
          windup: r.windupTimer > 0 ? 1 - r.windupTimer / r.windupDur : 0,
          attackType: r.attackType,
          attackSide: r.attackSide,
          attackPhase: r.attackTimer > 0 ? 1 - r.attackTimer / r.attackDur : 0,
          wipedOut: false,
          runBackActive: false,
        },
        dt
      );
    }
  }

  function updatePolice(dt) {
    if (!cop.active) {
      cop.cooldownTimer -= dt;
      if (
        cop.cooldownTimer <= 0 &&
        player.state === 'riding' &&
        player.s > 240 &&
        player.s < track.length - 180 &&
        player.speed * MPH_PER_MPS > 98
      ) {
        deployCopChase(false);
      }
      copBike.root.visible = false;
      return;
    }

    copBike.root.visible = true;
    if (cop.state === 'wiped_out') {
      cop.downTimer -= dt;
      cop.speed = Math.max(0, cop.speed - 20 * dt);
      cop.s += cop.speed * dt;
      placeActorOnTrack(cop, copBike.root, cop.s, cop.lat, 0, 0, 0, 0);
      copBike.updateVisuals(
        {
          speedMps: cop.speed,
          groundY: cop.groundY,
          wipedOut: true,
          bikeTipRoll: cop.tipDir * 1.32,
          copStrobeActive: true,
          runBackActive: false,
        },
        dt
      );
      if (cop.downTimer <= 0) {
        cop.active = false;
        cop.state = 'riding';
        cop.hp = cop.maxHp;
        copBike.root.visible = false;
      }
      return;
    }

    cop.chaseTimer -= dt;
    const dist = player.s - cop.s;
    const wantSpeed = clamp(player.speed + clamp(dist * 1.35, -14, 18), 22, maxSpeedMps + 12);
    cop.speed = lerp(cop.speed, wantSpeed, clamp(dt * 2.8, 0, 1));
    cop.s += cop.speed * dt;

    const sideTarget = cop.lat >= player.lat ? 1 : -1;
    const desiredLat = clamp(player.lat + sideTarget * 1.65, -(track.halfWidth - 1.2), track.halfWidth - 1.2);
    cop.latVel += clamp((desiredLat - cop.lat) * 6.2, -10, 10) * dt;
    cop.latVel *= Math.exp(-4.5 * dt);
    cop.lat = clamp(cop.lat + cop.latVel * dt, -track.halfWidth, track.halfWidth);

    // Police baton swing when beside player
    cop.attackCooldown = Math.max(0, cop.attackCooldown - dt);
    if (cop.windupTimer > 0) {
      cop.windupTimer -= dt;
      if (cop.windupTimer <= 0) {
        cop.attackType = 'strike';
        cop.attackTimer = cop.attackDur;
        cop.attackHitDone = false;
      }
    } else if (cop.attackTimer > 0) {
      cop.attackTimer -= dt;
      if (!cop.attackHitDone && cop.attackTimer < cop.attackDur * 0.55) {
        cop.attackHitDone = true;
        if (
          player.state === 'riding' &&
          player.invulnTimer <= 0 &&
          Math.abs(cop.s - player.s) < 3.8 &&
          Math.abs(cop.lat - player.lat) < 2.7
        ) {
          player.hp = Math.max(0, player.hp - 18);
          cameraShake = Math.max(cameraShake, 0.32);
          if (audio) audio.playWeaponClang('club', true, 1.0);
          if (player.hp <= 0) {
            triggerPlayerWipeout("CLUBBED BY O'LEARY!", player.lat >= cop.lat ? 1 : -1);
          }
        }
      }
      if (cop.attackTimer <= 0) {
        cop.attackType = 'none';
        cop.attackCooldown = 1.9;
      }
    } else if (
      player.state === 'riding' &&
      cop.attackCooldown <= 0 &&
      Math.abs(cop.s - player.s) < 3.8 &&
      Math.abs(cop.lat - player.lat) < 2.8
    ) {
      cop.attackSide = player.lat >= cop.lat ? 1 : -1;
      cop.windupTimer = cop.windupDur;
    }

    cop.leanRoll = lerp(cop.leanRoll, clamp(-cop.latVel * 0.08, -0.58, 0.58), clamp(dt * 8, 0, 1));
    placeActorOnTrack(cop, copBike.root, cop.s, cop.lat, 0, 0, 0, cop.leanRoll);
    copBike.updateVisuals(
      {
        speedMps: cop.speed,
        steerAngle: clamp(-cop.latVel * 0.04, -0.35, 0.35),
        leanRoll: cop.leanRoll,
        groundY: cop.groundY,
        weapon: cop.weapon,
        windup: cop.windupTimer > 0 ? 1 - cop.windupTimer / cop.windupDur : 0,
        attackType: cop.attackType,
        attackSide: cop.attackSide,
        attackPhase: cop.attackTimer > 0 ? 1 - cop.attackTimer / cop.attackDur : 0,
        copStrobeActive: true,
        wipedOut: false,
        runBackActive: false,
      },
      dt
    );

    if (cop.chaseTimer <= 0 && Math.abs(player.s - cop.s) > 48) {
      cop.active = false;
      cop.cooldownTimer = 22.0;
      copBike.root.visible = false;
    }
  }

  function deployCopChase(closeImmediate = true) {
    cop.active = true;
    cop.state = 'riding';
    cop.hp = cop.maxHp;
    cop.s = Math.max(0, player.s - (closeImmediate ? 5.5 : 22));
    cop.lat = clamp(player.lat + (player.lat > 0 ? -2.2 : 2.2), -(track.halfWidth - 1.5), track.halfWidth - 1.5);
    cop.latVel = 0;
    cop.speed = Math.max(32, player.speed + 4);
    cop.chaseTimer = 24.0;
    cop.windupTimer = 0;
    cop.attackTimer = 0;
    copBike.root.visible = true;
    placeActorOnTrack(cop, copBike.root, cop.s, cop.lat, 0, 0, 0, 0);
    if (audio) audio.playCopAlert();
    emitCallout("OFFICER O'LEARY IN HOT PURSUIT!", 'cop', 2.4);
  }

  function computePosition() {
    let rank = 1;
    for (let i = 0; i < rivals.length; i += 1) {
      if (rivals[i].s > player.s) rank += 1;
    }
    player.position = rank;
    return rank;
  }

  function getNearestRivalTelemetry() {
    const candidates = getAllCombatTargets();
    let best = null;
    let bestAbs = Infinity;
    for (let i = 0; i < candidates.length; i += 1) {
      const c = candidates[i];
      const absD = Math.abs(c.s - player.s);
      if (absD < bestAbs) {
        bestAbs = absD;
        best = c;
      }
    }
    if (!best) best = rivals[0];
    const signedS = best.s - player.s;
    const deltaMiles = (Math.abs(signedS) / Math.max(1, track.length)) * track.displayMiles;
    const isAhead = signedS >= 0;
    return {
      name: best.name,
      hpPct: Math.round((best.hp / best.maxHp) * 100),
      deltaMiles: Number(deltaMiles.toFixed(3)),
      deltaText: `${isAhead ? '↑' : '↓'}${deltaMiles.toFixed(3)}`,
      isAhead,
      isCop: Boolean(best.isCop),
      distanceM: Number(Math.abs(signedS).toFixed(2)),
      weapon: best.weapon,
      tag: best.isCop
        ? 'POLICE INTERCEPTOR'
        : Math.abs(signedS) < 6
          ? `BRAWL RANGE · ${best.weapon.toUpperCase()}`
          : 'PACK RIVAL',
    };
  }

  function step(dt, input = {}) {
    const cdt = clamp(Number(dt) || 0.016, 0.001, 0.05);
    if (finishTriggered) {
      if (tireVfx) tireVfx.update(cdt);
      return;
    }

    player.elapsedSec += cdt;
    calloutCooldown = Math.max(0, calloutCooldown - cdt);
    player.invulnTimer = Math.max(0, player.invulnTimer - cdt);
    player.attackCooldown = Math.max(0, player.attackCooldown - cdt);
    cameraShake = Math.max(0, cameraShake - cdt * 1.9);

    if (player.attackTimer > 0) {
      player.attackTimer = Math.max(0, player.attackTimer - cdt);
      if (player.attackTimer === 0) player.attackType = 'none';
    }

    if (player.state === 'sprint_back') {
      player.sprintTimer -= cdt;
      const frac = clamp(1 - player.sprintTimer / player.sprintDur, 0, 1);
      player.runPhase += cdt;

      // Bike rests tipped on its side at bikeSlideS while Shihab jogs up to it!
      placeActorOnTrack(player, playerBike.root, player.bikeSlideS, player.bikeSlideLat, 0, 0, 0, 0);
      player.s = lerp(player.sprintStartS, player.bikeSlideS, frac);
      player.lat = lerp(player.sprintStartLat, player.bikeSlideLat, frac);

      track.sampleTrack(player.s, _sample);
      const runGroundY = track.getGroundHeight(player.s, player.lat);
      playerBike.runBackMesh.position.set(
        _sample.x + _sample.rx * player.lat,
        runGroundY,
        _sample.z + _sample.rz * player.lat
      );
      playerBike.runBackMesh.rotation.set(0, _sample.yaw, 0);

      playerBike.updateVisuals(
        {
          speedMps: 0,
          groundY: player.groundY,
          wipedOut: true,
          bikeTipRoll: player.bikeTipDir * 1.32,
          runBackActive: true,
          runPhase: player.runPhase,
        },
        cdt
      );

      if (player.sprintTimer <= 0) {
        player.state = 'riding';
        player.s = player.bikeSlideS;
        player.lat = player.bikeSlideLat;
        player.speed = 18;
        player.hp = Math.max(Math.round(player.maxHp * 0.65), player.hp);
        player.invulnTimer = 1.65;
        playerBike.runBackMesh.visible = false;
        emitCallout('BACK ON THE IRON!', 'nitro', 1.2);
      }

      updateRivals(cdt);
      updatePolice(cdt);
      updateTraffic(cdt);
      computePosition();
      if (tireVfx) tireVfx.update(cdt);
      return;
    }

    // Active Riding Physics
    const throttle = clamp(Number(input.throttle) || 0, 0, 1);
    const brake = clamp(Number(input.brake) || 0, 0, 1);
    const steerIn = clamp(Number(input.steer) || 0, -1, 1);
    const wantNitro = Boolean(input.nitro) && player.nitro > 3 && throttle > 0.1;

    if (input.strikePressed) executePlayerAttack('strike');
    if (input.kickPressed) executePlayerAttack('kick');

    const wasNitro = player.nitroActive;
    player.nitroActive = wantNitro;
    if (player.nitroActive) {
      if (!wasNitro && audio) audio.playNitroBurst();
      player.nitro = Math.max(0, player.nitro - phys.nitroDrain * cdt);
    } else {
      player.nitro = Math.min(player.maxNitro, player.nitro + 5.2 * cdt);
    }

    // Surface friction & top speed
    player.surfaceType = track.getSurfaceType(player.s, player.lat);
    const offRoad = player.surfaceType === 'dirt';
    const wetRoad = player.surfaceType === 'wet';
    const surfSpeedMult = offRoad ? 0.68 : wetRoad ? 0.96 : 1.0;
    const capSpeed = (maxSpeedMps + (player.nitroActive ? nitroBoostMps : 0)) * surfSpeedMult;

    // Longitudinal acceleration + road slope gravity assist
    track.sampleTrack(player.s, _sample);
    const slopeForce = -_sample.slope * 13.5;
    let accel = 0;
    if (throttle > 0.01) {
      const topRatio = clamp(player.speed / Math.max(1, capSpeed), 0, 1.2);
      accel += throttle * phys.accel * (1.15 - topRatio * 0.72) * (player.nitroActive ? 1.55 : 1.0);
    }
    if (brake > 0.01) {
      accel -= brake * phys.brake * (offRoad ? 0.72 : 1.0);
    }
    const drag = (0.0022 * player.speed * player.speed + (offRoad ? 6.5 : 1.4)) * (player.speed > 0 ? 1 : 0);
    player.speed = clamp(player.speed + (accel + slopeForce - drag) * cdt, 0, capSpeed * 1.06);

    // Steering, ±42° lean & controllable rear brake-slide drift
    const forcedDrift = player.forcedDriftTimer > 0;
    if (forcedDrift) {
      player.forcedDriftTimer = Math.max(0, player.forcedDriftTimer - cdt);
      player.speed = Math.max(player.speed, 44);
    }

    const effSteer = forcedDrift ? (Math.abs(steerIn) > 0.15 ? steerIn : 0.85) : steerIn;
    player.steer = lerp(player.steer, effSteer, clamp(cdt * 11, 0, 1));

    const speedFactor = clamp(player.speed / 24, 0.15, 1.2);
    const wantDrift =
      forcedDrift ||
      (player.speed > 26 && ((brake > 0.35 && Math.abs(player.steer) > 0.32) || (wetRoad && Math.abs(player.steer) > 0.78)));

    const targetSlip = wantDrift
      ? clamp(-player.steer * (wetRoad ? 0.48 : 0.42), -0.52, 0.52)
      : clamp(-player.steer * 0.04, -0.08, 0.08);
    player.slipAngle = lerp(player.slipAngle, targetSlip, clamp(cdt * (wantDrift ? 7.5 : 8.5), 0, 1));
    player.isDrifting = Math.abs(player.slipAngle) > 0.14 && player.speed > 20;
    if (player.isDrifting) player.driftTimer += cdt;

    // Centrifugal curve pull + lateral movement
    const curvePush = -_sample.curvature * player.speed * player.speed * 0.24;
    const latRate = player.steer * phys.steerRate * 4.4 * speedFactor * (player.isDrifting ? 1.18 : 1.0);
    player.latVel = lerp(player.latVel, latRate + curvePush, clamp(cdt * 9.5, 0, 1));
    player.lat += player.latVel * cdt;

    // Road corridor containment + guardrail/building rub
    const maxCorridor = track.halfWidth + (track.spec.theme === 'city' ? 2.1 : 3.2);
    if (Math.abs(player.lat) > maxCorridor) {
      const hitDir = Math.sign(player.lat);
      player.lat = hitDir * maxCorridor;
      if (Math.abs(player.latVel) > 8.2 && player.speed > 38 && player.invulnTimer <= 0) {
        player.hp = Math.max(0, player.hp - 22);
        player.bikeHp = Math.max(0, player.bikeHp - 18);
        triggerPlayerWipeout('WALL SLAM!', -hitDir);
      } else {
        player.latVel *= -0.35;
        player.speed *= 0.94;
        emitSparksAt(player.worldX, player.worldY + 0.5, player.worldZ, 1.0);
      }
    }

    // Advance along California highway spline
    player.s += player.speed * cdt;

    // High-lean angle up to ±42°
    const targetLean = clamp(-player.steer * MAX_LEAN_RAD * clamp(player.speed / 28, 0.2, 1.0), -MAX_LEAN_RAD, MAX_LEAN_RAD);
    player.leanRoll = lerp(player.leanRoll, targetLean, clamp(cdt * 10, 0, 1));

    // 2-Wheel Fork / Swingarm Suspension + Hilltop Airtime Jumps!
    track.sampleTrack(player.s + 0.85, _sampleF);
    track.sampleTrack(player.s - 0.85, _sampleR);
    const curSlope = _sample.slope;
    const slopeRate = (curSlope - player.prevSlope) / Math.max(0.008, cdt);
    player.prevSlope = curSlope;

    const bumpF = track.getSurfaceBump(player.s + 0.85, player.lat);
    const bumpR = track.getSurfaceBump(player.s - 0.85, player.lat);
    const avgBump = (bumpF + bumpR) * 0.5;

    if (!player.airborne) {
      // Cresting a steep California hill at high speed launches the motorcycle airborne!
      if (player.speed > 34 && slopeRate < -0.32 && curSlope < 0.16) {
        player.airborne = true;
        player.airVelY = clamp(-slopeRate * 6.2 + player.speed * 0.045, 3.6, 10.2);
        player.airHeight = 0.06;
        emitCallout('CALIFORNIA AIRTIME!', 'nitro', 1.1);
      }
    }

    if (player.airborne) {
      player.airVelY -= GRAVITY * cdt;
      player.airHeight += player.airVelY * cdt;
      if (player.airHeight <= 0) {
        const impact = Math.abs(player.airVelY);
        player.airHeight = 0;
        player.airVelY = 0;
        player.airborne = false;
        player.heaveVel -= clamp(impact * 0.42, 0.4, 2.4);
        player.frontComp = clamp(impact * 0.025, 0.04, 0.16);
        player.rearComp = clamp(impact * 0.025, 0.04, 0.16);
        cameraShake = Math.max(cameraShake, clamp(impact * 0.04, 0.12, 0.42));
        if (tireVfx) {
          playerBike.getWheelContactPoints(_wheelPts);
          tireVfx.emitPlume(_wheelPts[1].x, _wheelPts[1].y, _wheelPts[1].z, 0, 1.4, 0, offRoad ? 'dirt' : 'smoke', 1.25);
        }
      }
    }

    const targetHeave = player.airborne ? 0.06 : avgBump;
    player.heaveVel += ((targetHeave - player.heave) * 115 - player.heaveVel * 13.5) * cdt;
    player.heave = clamp(player.heave + player.heaveVel * cdt, -0.18, 0.22);

    const wheeliePitch = player.nitroActive
      ? 0.11
      : throttle * 0.048 - brake * 0.095 + (bumpF - bumpR) * 0.65;
    const airPitch = player.airborne ? clamp(player.airVelY * 0.028, -0.22, 0.24) : 0;
    const targetPitch = wheeliePitch + airPitch;
    player.suspPitchVel += ((targetPitch - player.suspPitch) * 95 - player.suspPitchVel * 12) * cdt;
    player.suspPitch = clamp(player.suspPitch + player.suspPitchVel * cdt, -0.28, 0.3);

    player.frontComp = lerp(player.frontComp, clamp(-player.heave + brake * 0.075 + bumpF * 0.6, -0.12, 0.16), clamp(cdt * 16, 0, 1));
    player.rearComp = lerp(player.rearComp, clamp(-player.heave + throttle * 0.065 + bumpR * 0.6, -0.12, 0.16), clamp(cdt * 16, 0, 1));

    // Gearbox & RPM calculation
    const mph = player.speed * MPH_PER_MPS;
    const gearThresholds = [0, 34, 64, 96, 128, 158, 220];
    let gear = 1;
    for (let g = 1; g <= 6; g += 1) {
      if (mph >= gearThresholds[g - 1]) gear = g;
    }
    player.gear = gear;
    const gLo = gearThresholds[gear - 1] * 0.62;
    const gHi = Math.max(gLo + 28, gearThresholds[gear]);
    const gFrac = clamp((mph - gLo) / (gHi - gLo), 0, 1.05);
    player.rpm = Math.round(1500 + gFrac * (phys.maxRpm - 1800) + throttle * 550 + (player.nitroActive ? 850 : 0));

    // Position 3D player motorcycle on spline
    placeActorOnTrack(
      player,
      playerBike.root,
      player.s,
      player.lat,
      player.airHeight,
      player.slipAngle,
      player.suspPitch,
      player.leanRoll
    );

    playerBike.updateVisuals(
      {
        speedMps: player.speed,
        steerAngle: player.steer * 0.42,
        leanRoll: player.leanRoll,
        suspPitch: player.suspPitch,
        suspHeave: player.heave,
        frontComp: player.frontComp,
        rearComp: player.rearComp,
        groundY: player.groundY,
        braking: brake > 0.2,
        nitroActive: player.nitroActive,
        weapon: player.weapon,
        attackType: player.attackType,
        attackSide: player.attackSide,
        attackPhase: player.attackTimer > 0 ? 1 - player.attackTimer / player.attackDur : 0,
        wipedOut: false,
        runBackActive: false,
      },
      cdt
    );

    // Emit dynamic rear tire plumes & skidmarks during drifts, wet spray, off-road gravel, or high-speed launches
    if (tireVfx && !player.airborne && player.speed > 10) {
      playerBike.getWheelContactPoints(_wheelPts);
      const rearPt = _wheelPts[1];
      const vfxSurface =
        player.surfaceType === 'dirt'
          ? 'dirt'
          : player.surfaceType === 'wet'
            ? 'wet'
            : 'smoke';

      const emitRate = player.isDrifting ? 34 : offRoad ? 24 : wetRoad ? 22 : player.nitroActive ? 16 : 0;
      if (emitRate > 0) {
        plumeAccum += cdt * emitRate;
        while (plumeAccum >= 1) {
          plumeAccum -= 1;
          tireVfx.emitPlume(
            rearPt.x,
            rearPt.y,
            rearPt.z,
            -_sample.tx * 2.5 + _sample.rx * player.slipAngle * 4.0,
            player.isDrifting ? 1.1 : 0.7,
            -_sample.tz * 2.5 + _sample.rz * player.slipAngle * 4.0,
            vfxSurface,
            player.isDrifting ? 1.15 : 0.85
          );
        }
      }
      if (player.isDrifting || offRoad || brake > 0.65) {
        skidAccum += cdt * 26;
        while (skidAccum >= 1) {
          skidAccum -= 1;
          tireVfx.emitSkid(
            rearPt.x,
            player.groundY,
            rearPt.z,
            player.yaw,
            0.34,
            player.isDrifting ? 0.68 : 0.42,
            vfxSurface,
            Math.max(0.7, player.speed * 0.032)
          );
        }
      }
    }

    // Step rivals, Officer O'Leary, and traffic
    updateRivals(cdt);
    updatePolice(cdt);
    updateTraffic(cdt);
    computePosition();

    // Update WebAudio engine + Doppler police siren
    if (audio) {
      const copDist = cop.active && cop.state === 'riding' ? Math.abs(cop.s - player.s) : 999;
      const sirenInt = copDist < 95 ? clamp(1 - copDist / 95, 0.12, 1.0) : 0;
      const doppler = cop.active ? clamp(1 + (cop.speed - player.speed) * 0.008, 0.82, 1.24) : 1;
      audio.updateEngine({
        rpm: player.rpm,
        maxRpm: phys.maxRpm,
        speedMph: mph,
        throttle,
        gear: player.gear,
        nitroActive: player.nitroActive,
        brakeSlip: player.isDrifting ? clamp(Math.abs(player.slipAngle) * 2.2, 0.25, 1) : 0,
        offRoad: offRoad ? 0.85 : 0,
        sirenIntensity: sirenInt,
        sirenDoppler: doppler,
        bikeType: bikeSpec.bikeType,
        active: true,
        paused: false,
        dt: cdt,
      });
    }

    if (tireVfx) tireVfx.update(cdt);

    // Check finish line crossing
    if (player.s >= track.length && !finishTriggered) {
      finalizeRace();
    }
  }

  // Initial grid placement
  placeActorOnTrack(player, playerBike.root, player.s, player.lat, 0, 0, 0, 0);
  playerBike.updateVisuals({ speedMps: 0, groundY: player.groundY }, 0.016);
  for (let i = 0; i < rivals.length; i += 1) {
    placeActorOnTrack(rivals[i], rivals[i].bike.root, rivals[i].s, rivals[i].lat, 0, 0, 0, 0);
    rivals[i].bike.updateVisuals({ speedMps: 0, groundY: rivals[i].groundY, weapon: rivals[i].weapon }, 0.016);
  }
  updateTraffic(0.016);
  computePosition();

  // Deterministic QA & Helper APIs
  function triggerDrift(dur = 1.2) {
    if (player.state === 'sprint_back') {
      player.state = 'riding';
      playerBike.runBackMesh.visible = false;
    }
    const d = clamp(Number(dur) || 1.2, 0.2, 6.0);
    player.forcedDriftTimer = d;
    player.speed = Math.max(player.speed, 46);
    player.steer = player.steer >= 0 ? 0.85 : -0.85;
    player.slipAngle = -player.steer * 0.42;
    player.isDrifting = true;
    if (audio) audio.playTireSqueal(0.95);
    if (tireVfx) {
      playerBike.getWheelContactPoints(_wheelPts);
      const rearPt = _wheelPts[1];
      tireVfx.emitPlume(rearPt.x, rearPt.y, rearPt.z, 0, 1.2, 0, 'smoke', 1.3);
      tireVfx.emitSkid(rearPt.x, player.groundY, rearPt.z, player.yaw, 0.36, 0.72, 'smoke', 1.2);
    }
    return { isDrifting: true, slipAngle: Number(player.slipAngle.toFixed(4)), duration: d };
  }

  function triggerMeleeHit() {
    if (player.state === 'sprint_back') {
      player.state = 'riding';
      playerBike.runBackMesh.visible = false;
    }
    player.attackCooldown = 0;

    // Prefer an upright rival already in brawl range (or closest armed rival when player has fists)
    let target = null;
    let bestScore = Infinity;
    for (let i = 0; i < rivals.length; i += 1) {
      const r = rivals[i];
      if (r.state !== 'riding') continue;
      const inRange = Math.abs(r.s - player.s) <= 4.5 && Math.abs(r.lat - player.lat) <= 3.2;
      const wantArmedBonus = player.weapon === 'fists' && r.weapon !== 'fists' ? -30 : 0;
      const rangeBonus = inRange ? -50 : 0;
      const score = Math.abs(r.s - player.s) + wantArmedBonus + rangeBonus;
      if (score < bestScore) {
        bestScore = score;
        target = r;
      }
    }
    if (!target) target = rivals[0];
    target.state = 'riding';
    if (target.hp <= 0) target.hp = target.maxHp;
    if (Math.abs(target.s - player.s) > 4.2 || Math.abs(target.lat - player.lat) > 3.0) {
      target.s = player.s + 0.4;
      target.lat = clamp(player.lat + (player.lat > 0 ? -1.8 : 1.8), -(track.halfWidth - 1.2), track.halfWidth - 1.2);
      placeActorOnTrack(target, target.bike.root, target.s, target.lat, 0, 0, 0, 0);
    }
    if (target.weapon !== 'fists') {
      target.windupTimer = 0.25;
    }
    return executePlayerAttack('strike', target);
  }

  function triggerCopChase() {
    deployCopChase(true);
    return {
      copActive: cop.active,
      copName: cop.name,
      copS: Number(cop.s.toFixed(2)),
      copDistance: Number(Math.abs(cop.s - player.s).toFixed(2)),
    };
  }

  function teleportTo(s) {
    const clampedS = clamp(safeNum(s, 0), 0, track.length - 5);
    player.s = clampedS;
    player.airborne = false;
    player.airHeight = 0;
    player.airVelY = 0;
    if (player.state === 'sprint_back') {
      player.state = 'riding';
      playerBike.runBackMesh.visible = false;
    }
    placeActorOnTrack(player, playerBike.root, player.s, player.lat, 0, 0, 0, 0);
    playerBike.updateVisuals({ speedMps: player.speed, groundY: player.groundY }, 0.016);
    for (let i = 0; i < rivals.length; i += 1) {
      const r = rivals[i];
      r.s = clamp(clampedS - 14 + i * 7, 0, track.length - 8);
      placeActorOnTrack(r, r.bike.root, r.s, r.lat, 0, 0, 0, 0);
    }
    if (cop.active) {
      cop.s = Math.max(0, clampedS - 8);
      placeActorOnTrack(cop, copBike.root, cop.s, cop.lat, 0, 0, 0, 0);
    }
    computePosition();
    return { s: player.s, worldX: player.worldX, worldY: player.worldY, worldZ: player.worldZ };
  }

  function setFxState(fx = {}) {
    playerBike.setPbrEnabled(fx.pbr !== false);
    playerBike.setVolumetricEnabled(fx.volumetric !== false);
    playerBike.setShadowsEnabled(fx.shadows !== false);
    for (let i = 0; i < rivals.length; i += 1) {
      rivals[i].bike.setPbrEnabled(fx.pbr !== false);
      rivals[i].bike.setVolumetricEnabled(fx.volumetric !== false);
      rivals[i].bike.setShadowsEnabled(fx.shadows !== false);
    }
    copBike.setPbrEnabled(fx.pbr !== false);
    copBike.setVolumetricEnabled(fx.volumetric !== false);
    copBike.setShadowsEnabled(fx.shadows !== false);
    for (let i = 0; i < traffic.length; i += 1) {
      traffic[i].mesh.setShadowsEnabled(fx.shadows !== false);
    }
  }

  function getSuspensionAudit() {
    return {
      heave: safeNum(player.heave, 0),
      roll: safeNum(player.leanRoll, 0),
      pitch: safeNum(player.suspPitch, 0),
      slipAngle: safeNum(player.slipAngle, 0),
      isDrifting: Boolean(player.isDrifting),
      compressions: [
        safeNum(player.frontComp, 0),
        safeNum(player.frontComp, 0),
        safeNum(player.rearComp, 0),
        safeNum(player.rearComp, 0),
      ],
    };
  }

  function getTelemetry() {
    const mph = Math.round(player.speed * MPH_PER_MPS);
    const miles = Number(((clamp(player.s, 0, track.length) / Math.max(1, track.length)) * track.displayMiles).toFixed(2));
    const copDist = cop.active && cop.state === 'riding' ? Math.abs(cop.s - player.s) : 999;
    return {
      mph,
      speedMps: Number(player.speed.toFixed(2)),
      speedRatio: clamp(player.speed / Math.max(1, maxSpeedMps + nitroBoostMps), 0, 1),
      rpm: player.rpm,
      maxRpm: phys.maxRpm,
      gear: player.gear,
      s: Number(player.s.toFixed(2)),
      lat: Number(player.lat.toFixed(2)),
      miles,
      totalMiles: track.displayMiles,
      pos: player.position,
      totalRiders: 12,
      hp: Math.round(player.hp),
      hpPct: Math.round((player.hp / player.maxHp) * 100),
      bikeHp: Math.round(player.bikeHp),
      bikeHpPct: Math.round((player.bikeHp / player.maxBikeHp) * 100),
      nitroPct: Math.round((player.nitro / player.maxNitro) * 100),
      nitroActive: player.nitroActive,
      weapon: player.weapon,
      kos: player.kos,
      weaponSteals: player.weaponSteals,
      score: Math.round(player.score),
      isDrifting: player.isDrifting,
      slipAngle: Number(player.slipAngle.toFixed(4)),
      airborne: player.airborne,
      airHeight: Number(player.airHeight.toFixed(2)),
      surfaceType: player.surfaceType,
      copActive: cop.active && cop.state === 'riding',
      copNear: cop.active && cop.state === 'riding' && copDist < 42,
      copDistance: cop.active ? Number(copDist.toFixed(2)) : null,
      sprintBackActive: player.state === 'sprint_back',
      busted: player.busted,
      wrecked: player.wrecked,
      finished: player.finished,
      elapsedSec: Number(player.elapsedSec.toFixed(3)),
      cameraShake,
      nearestRival: getNearestRivalTelemetry(),
      lastMeleeEvent,
    };
  }

  function dispose() {
    if (actorGroup.parent) actorGroup.parent.remove(actorGroup);
    playerBike.dispose();
    for (let i = 0; i < rivals.length; i += 1) rivals[i].bike.dispose();
    copBike.dispose();
    for (let i = 0; i < traffic.length; i += 1) traffic[i].mesh.dispose();
  }

  return {
    player,
    playerBike,
    rivals,
    cop,
    copBike,
    traffic,
    step,
    executePlayerAttack,
    triggerPlayerWipeout,
    triggerDrift,
    triggerMeleeHit,
    triggerCopChase,
    teleportTo,
    setFxState,
    getSuspensionAudit,
    getSurfaceType: () => player.surfaceType,
    getTelemetry,
    dispose,
  };
}
