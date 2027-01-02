import { THREE } from '../../../js/three-realism-suite.js';
import { PLANES, PLANE_BY_ID, ENEMY_SPECS } from './warplanes.js';
import {
  ARENA_RADIUS,
  CEILING_Y,
  FLOOR_Y,
  SKY_ISLANDS,
  DESTRUCTIBLE_SPECS,
  resolveDestructibleWorldPos,
} from './sky-archipelago.js';

export const MODES = Object.freeze({
  patrol: Object.freeze({
    id: 'patrol',
    num: '01',
    title: 'BREAK THE PATROL',
    tagline: 'Destroy 12 dieselpunk raiders across 3 escalating waves + Ace finale.',
    targetKills: 12,
    totalWaves: 3,
  }),
  boss: Object.freeze({
    id: 'boss',
    num: '02',
    title: 'AIRSHIP LEVIATHAN',
    tagline: 'Dismantle all 6 flak batteries and sink the 78m Dreadnought Leviathan.',
    targetKills: 1,
    totalWaves: 1,
  }),
  siege: Object.freeze({
    id: 'siege',
    num: '03',
    title: 'FORTRESS SIEGE',
    tagline: 'Demolish 14 sky-island radars, flak turrets, fuel silos & sky mines.',
    targetStructures: 14,
    totalWaves: 1,
  }),
  endless: Object.freeze({
    id: 'endless',
    num: '04',
    title: 'ENDLESS ACE',
    tagline: 'Infinite armada survival with Leviathan raids, reserve drops & max combos.',
    targetKills: 999,
    totalWaves: 99,
  }),
});

export const BOSS_TURRET_OFFSETS = Object.freeze([
  Object.freeze({ id: 'turret-bow-l', ox: -9.8, oy: 12.2, oz: -18.0 }),
  Object.freeze({ id: 'turret-bow-r', ox: 9.8, oy: 12.2, oz: -18.0 }),
  Object.freeze({ id: 'turret-mid-l', ox: -13.6, oy: 4.5, oz: -2.0 }),
  Object.freeze({ id: 'turret-mid-r', ox: 13.6, oy: 4.5, oz: -2.0 }),
  Object.freeze({ id: 'turret-aft-l', ox: -10.2, oy: 11.8, oz: 15.0 }),
  Object.freeze({ id: 'turret-aft-r', ox: 10.2, oy: 11.8, oz: 15.0 }),
]);

const SUBSTEP = 1 / 120;
const PLANE_ORDER = PLANES.map((p) => p.id);

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrapAngle(a) {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function createAerialCombatSimulation({ onEvent = null } = {}) {
  let nextId = 1;
  let simTime = 0;
  let accum = 0;

  let modeId = 'patrol';
  let planeId = 'wasp-07';
  let status = 'ready';
  let finishReason = '';
  let wave = 1;
  let score = 0;
  let combo = 0;
  let comboTimer = 0;
  let highestCombo = 0;
  let kills = 0;
  let structuresDestroyed = 0;
  let bossesSunk = 0;
  let waveClearDelay = 0;

  const player = {
    pos: new THREE.Vector3(0, 56, 72),
    vel: new THREE.Vector3(0, 0, -54),
    forward: new THREE.Vector3(0, 0, -1),
    right: new THREE.Vector3(1, 0, 0),
    up: new THREE.Vector3(0, 1, 0),
    quat: new THREE.Quaternion(),
    yaw: 0,
    pitch: -0.04,
    bank: 0,
    speed: 54,
    speedKmh: 284,
    hull: 100,
    maxHull: 100,
    reserves: 3,
    boost: 100,
    boosting: false,
    gunHeat: 0,
    gunOverheated: false,
    gunCooldown: 0,
    gunMuzzleSide: 0,
    specialCooldown: 0,
    specialMaxCooldown: 5.2,
    overdriveTimer: 0,
    barrelRollTimer: 0,
    barrelRollDuration: 0.55,
    barrelRollDir: 1,
    barrelRollAngle: 0,
    barrelRollCooldown: 0,
    invulnTimer: 0,
    planeLostTimer: 0,
    hitFlash: 0,
    pursueActive: false,
    pursueTargetId: null,
    firing: false,
    suspHeave: 0,
    suspRoll: 0,
    suspPitch: 0,
    slipAngle: 0,
    isDrifting: false,
    wheelCompression: [0.02, 0.02, 0.02, 0.02],
  };

  let enemies = [];
  let destructibles = [];
  let projectiles = [];
  let rockets = [];
  let explosions = [];
  let shockwaves = [];
  let swarmLocks = [];
  let boss = null;
  let rammerWarning = { active: false, side: 'LEFT', enemyId: null, dist: 999 };
  let lastSpecialPressed = false;
  let lastRollLPressed = false;
  let lastRollRPressed = false;

  const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const _tmpV = new THREE.Vector3();
  const _tmpV2 = new THREE.Vector3();
  const _tmpV3 = new THREE.Vector3();
  const _tmpQ = new THREE.Quaternion();
  const _worldUp = new THREE.Vector3(0, 1, 0);

  function emit(type, payload = {}) {
    if (typeof onEvent === 'function') {
      onEvent({ type, ...payload });
    }
  }

  function updatePlayerBasis() {
    _euler.set(player.pitch, player.yaw, player.bank, 'YXZ');
    player.quat.setFromEuler(_euler);
    player.forward.set(0, 0, -1).applyQuaternion(player.quat).normalize();
    player.right.set(1, 0, 0).applyQuaternion(player.quat).normalize();
    player.up.set(0, 1, 0).applyQuaternion(player.quat).normalize();
  }

  function resetDestructibles() {
    destructibles = DESTRUCTIBLE_SPECS.map((spec) => {
      const wp = resolveDestructibleWorldPos(spec);
      return {
        id: spec.id,
        kind: spec.kind,
        label: spec.label,
        pos: new THREE.Vector3(wp.x, wp.y, wp.z),
        baseY: wp.y,
        hp: spec.hp,
        maxHp: spec.hp,
        score: spec.score,
        radius: spec.radius,
        alive: true,
        hitFlash: 0,
        aimYaw: 0,
        fireCooldown: 1.5 + Math.random() * 2.5,
      };
    });
  }

  function addScore(basePoints, worldPos = null, krakk = false, label = null) {
    combo = Math.min(25, combo + 1);
    comboTimer = 5.5;
    if (combo > highestCombo) highestCombo = combo;
    const mult = 1 + Math.min(3, Math.floor((combo - 1) / 3) * 0.5);
    const pts = Math.round(basePoints * mult);
    score += pts;
    if (worldPos) {
      emit('score_popup', {
        points: pts,
        combo,
        krakk,
        label,
        x: worldPos.x,
        y: worldPos.y,
        z: worldPos.z,
      });
    }
    return pts;
  }

  function addExplosion(x, y, z, scale = 1.0, big = false, accentHex = 0xf0b818) {
    const exp = {
      id: nextId++,
      x,
      y,
      z,
      scale,
      age: 0,
      duration: big ? 1.15 : 0.78,
      seed: Math.random() * 6.28,
    };
    explosions.push(exp);
    emit('explosion', { x, y, z, scale, big, accentHex });
    return exp;
  }

  function spawnEnemy(type, posVec, headingRad = 0) {
    const spec = ENEMY_SPECS[type] || ENEMY_SPECS.hunter;
    const e = {
      id: nextId++,
      type: spec.type,
      label: spec.label,
      pos: posVec.clone(),
      vel: new THREE.Vector3(-Math.sin(headingRad) * spec.speed, 0, -Math.cos(headingRad) * spec.speed),
      quat: new THREE.Quaternion(),
      yaw: headingRad,
      pitch: 0,
      bank: 0,
      speed: spec.speed,
      hp: spec.maxHp,
      maxHp: spec.maxHp,
      score: spec.score,
      radius: type === 'bomber' ? 6.8 : 4.8,
      alive: true,
      hitFlash: 0,
      fireCooldown: 1.2 + Math.random() * 1.8,
      aiPhase: Math.random() * Math.PI * 2,
      ramState: type === 'rammer' ? 'charge' : 'patrol',
      evaded: false,
      warned: false,
    };
    _euler.set(0, e.yaw, 0, 'YXZ');
    e.quat.setFromEuler(_euler);
    enemies.push(e);
    return e;
  }

  function spawnWave(waveNum) {
    const compositions =
      modeId === 'patrol'
        ? [
            ['hunter', 'hunter', 'bomber', 'rammer'],
            ['hunter', 'rammer', 'bomber', 'ace'],
            ['ace', 'rammer', 'bomber', 'ace'],
          ]
        : modeId === 'siege'
          ? [['hunter', 'hunter', 'bomber']]
          : modeId === 'boss'
            ? [['hunter', 'hunter', 'ace']]
            : [
                ['hunter', 'hunter', 'bomber', 'rammer'],
                ['hunter', 'ace', 'rammer', 'bomber', 'hunter'],
                ['ace', 'ace', 'rammer', 'bomber', 'rammer'],
              ];

    const list = compositions[(waveNum - 1) % compositions.length];
    const baseDist = 170;
    for (let i = 0; i < list.length; i += 1) {
      const spread = (i - (list.length - 1) * 0.5) * 0.42;
      const ang = player.yaw + spread;
      const dist = list[i] === 'rammer' && waveNum === 1 ? 245 : baseDist + (i % 2) * 46;
      const ex = clamp(player.pos.x - Math.sin(ang) * dist, -ARENA_RADIUS * 0.78, ARENA_RADIUS * 0.78);
      const ez = clamp(player.pos.z - Math.cos(ang) * dist, -ARENA_RADIUS * 0.78, ARENA_RADIUS * 0.78);
      const ey = clamp(48 + (i % 3) * 18, 30, 118);
      const hdg = Math.atan2(ex - player.pos.x, ez - player.pos.z);
      spawnEnemy(list[i], new THREE.Vector3(ex, ey, ez), hdg);
    }
    emit('wave_spawned', { wave: waveNum, modeId });
  }

  function updateBossTurretWorldPositions() {
    if (!boss || !boss.alive) return;
    _euler.set(boss.pitch, boss.yaw, boss.bank, 'YXZ');
    boss.quat.setFromEuler(_euler);
    for (let i = 0; i < boss.turrets.length; i += 1) {
      const t = boss.turrets[i];
      _tmpV.set(t.ox, t.oy, t.oz).applyQuaternion(boss.quat).add(boss.pos);
      t.pos.copy(_tmpV);
    }
  }

  function spawnBoss(frontOfPlayer = false) {
    const orbitCenterX = 0;
    const orbitCenterZ = 42;
    const orbitRadiusX = 128;
    const orbitRadiusZ = 82;
    let orbitAngle = -1.36;
    let by = 80;
    if (frontOfPlayer) {
      const tgtX = player.pos.x + player.forward.x * 116 + player.right.x * 24;
      const tgtZ = player.pos.z + player.forward.z * 116 + player.right.z * 24;
      orbitAngle = Math.atan2((tgtZ - orbitCenterZ) / orbitRadiusZ, (tgtX - orbitCenterX) / orbitRadiusX);
      by = clamp(player.pos.y + 24, 78, 102);
    }
    const bx = orbitCenterX + Math.cos(orbitAngle) * orbitRadiusX;
    const bz = orbitCenterZ + Math.sin(orbitAngle) * orbitRadiusZ;
    const tanX = -Math.sin(orbitAngle) * orbitRadiusX;
    const tanZ = Math.cos(orbitAngle) * orbitRadiusZ;
    const byaw = Math.atan2(-tanX, -tanZ);

    boss = {
      id: nextId++,
      name: 'DREADNOUGHT LEVIATHAN',
      pos: new THREE.Vector3(bx, by, bz),
      quat: new THREE.Quaternion(),
      yaw: byaw,
      pitch: 0,
      bank: -0.05,
      orbitAngle,
      orbitCenterX,
      orbitCenterZ,
      orbitRadiusX,
      orbitRadiusZ,
      baseY: by,
      hp: 1200,
      maxHp: 1200,
      alive: true,
      hitFlash: 0,
      turrets: BOSS_TURRET_OFFSETS.map((off, idx) => ({
        id: off.id,
        index: idx,
        ox: off.ox,
        oy: off.oy,
        oz: off.oz,
        pos: new THREE.Vector3(bx + off.ox, by + off.oy, bz + off.oz),
        hp: 85,
        maxHp: 85,
        alive: true,
        hitFlash: 0,
        aimYaw: 0,
        fireCooldown: 1.0 + idx * 0.45,
      })),
    };
    updateBossTurretWorldPositions();
    emit('boss_spawned', { name: boss.name, x: bx, y: by, z: bz });
    return boss;
  }

  function applyPlaneSpec(nextPlaneId, preserveHullRatio = false) {
    const spec = PLANE_BY_ID[nextPlaneId] || PLANE_BY_ID['wasp-07'];
    const ratio = preserveHullRatio && player.maxHull > 0 ? clamp(player.hull / player.maxHull, 0.15, 1) : 1;
    planeId = spec.id;
    player.maxHull = spec.flight.maxHull;
    player.hull = Math.round(player.maxHull * ratio);
    player.specialMaxCooldown = spec.flight.specialCooldown;
    player.specialCooldown = Math.min(player.specialCooldown, player.specialMaxCooldown);
    return spec;
  }

  function switchPlane(nextId = null) {
    let targetId = nextId;
    if (!targetId || !PLANE_BY_ID[targetId]) {
      const idx = PLANE_ORDER.indexOf(planeId);
      targetId = PLANE_ORDER[(idx + 1) % PLANE_ORDER.length];
    }
    if (targetId === planeId) return PLANE_BY_ID[planeId];
    const spec = applyPlaneSpec(targetId, status === 'playing');
    player.gunOverheated = false;
    player.gunHeat = Math.min(player.gunHeat, 0.35);
    emit('plane_switched', { planeId: spec.id, name: spec.shortName });
    return spec;
  }

  function startSortie(nextMode = modeId, nextPlane = planeId) {
    modeId = MODES[nextMode] ? nextMode : 'patrol';
    applyPlaneSpec(nextPlane, false);
    status = 'playing';
    finishReason = '';
    simTime = 0;
    accum = 0;
    wave = 1;
    score = 0;
    combo = 0;
    comboTimer = 0;
    highestCombo = 0;
    kills = 0;
    structuresDestroyed = 0;
    bossesSunk = 0;
    waveClearDelay = 0;

    player.pos.set(0, 56, 78);
    player.yaw = 0;
    player.pitch = -0.02;
    player.bank = 0;
    player.speed = PLANE_BY_ID[planeId].flight.cruiseSpeed;
    player.speedKmh = Math.round(player.speed * 5.25);
    player.reserves = 3;
    player.boost = 100;
    player.boosting = false;
    player.gunHeat = 0;
    player.gunOverheated = false;
    player.gunCooldown = 0;
    player.specialCooldown = 0;
    player.overdriveTimer = 0;
    player.barrelRollTimer = 0;
    player.barrelRollAngle = 0;
    player.barrelRollCooldown = 0;
    player.invulnTimer = 1.6;
    player.planeLostTimer = 0;
    player.hitFlash = 0;
    player.pursueActive = false;
    player.pursueTargetId = null;
    player.firing = false;
    updatePlayerBasis();
    player.vel.copy(player.forward).multiplyScalar(player.speed);

    enemies = [];
    projectiles = [];
    rockets = [];
    explosions = [];
    shockwaves = [];
    swarmLocks = [];
    boss = null;
    rammerWarning = { active: false, side: 'LEFT', enemyId: null, dist: 999 };
    lastSpecialPressed = false;
    lastRollLPressed = false;
    lastRollRPressed = false;

    resetDestructibles();

    if (modeId === 'boss') {
      spawnBoss(true);
      spawnWave(1);
    } else {
      spawnWave(1);
    }

    emit('sortie_started', { modeId, planeId });
    return getSnapshot();
  }

  function stepShowcase(dt, time = simTime) {
    simTime = time + dt;
    status = 'ready';
    const ang = simTime * 0.24;
    const rad = 162;
    player.pos.set(Math.sin(ang) * rad, 64 + Math.sin(simTime * 0.7) * 5.5, -95 + Math.cos(ang) * rad);
    const nextAng = ang + 0.08;
    const nx = Math.sin(nextAng) * rad;
    const nz = -95 + Math.cos(nextAng) * rad;
    player.yaw = Math.atan2(-(nx - player.pos.x), -(nz - player.pos.z));
    player.pitch = Math.cos(simTime * 0.7) * 0.06;
    player.bank = -0.34;
    player.speed = PLANE_BY_ID[planeId].flight.cruiseSpeed * 1.08;
    player.speedKmh = Math.round(player.speed * 5.25);
    player.boosting = false;
    player.firing = false;
    player.suspHeave = Math.sin(simTime * 2.2) * 0.08;
    player.suspRoll = player.bank * 0.35;
    player.suspPitch = player.pitch * 0.4;
    player.slipAngle = 0.16;
    updatePlayerBasis();
    player.vel.copy(player.forward).multiplyScalar(player.speed);

    if (destructibles.length === 0) {
      resetDestructibles();
    }
    return getSnapshot();
  }

  function damagePlayer(amount, cause = 'ENEMY FIRE') {
    if (status !== 'playing') return false;
    if (player.invulnTimer > 0 || player.overdriveTimer > 0 || player.planeLostTimer > 0) return false;
    if (player.barrelRollTimer > 0.05) return false;

    player.hull = Math.max(0, player.hull - amount);
    player.hitFlash = 1.0;
    emit('player_hit', { amount, hull: player.hull, cause });

    if (player.hull <= 0) {
      addExplosion(player.pos.x, player.pos.y, player.pos.z, 1.35, true, 0xf0b818);
      combo = 0;
      comboTimer = 0;
      if (player.reserves > 0) {
        player.reserves -= 1;
        player.planeLostTimer = 1.25;
        player.invulnTimer = 2.6;
        player.hull = player.maxHull;
        player.gunHeat = 0;
        player.gunOverheated = false;
        player.boost = 100;
        player.pos.set(0, 62, 84);
        player.yaw = 0;
        player.pitch = 0;
        player.bank = 0;
        updatePlayerBasis();
        emit('plane_lost', { reservesLeft: player.reserves, cause });
      } else {
        status = 'finished';
        finishReason = 'defeat';
        emit('sortie_finished', {
          victory: false,
          reason: cause,
          score,
          kills,
          structuresDestroyed,
          bossesSunk,
          highestCombo,
          modeId,
        });
      }
    }
    return true;
  }

  function destroyEnemy(e) {
    if (!e.alive) return;
    e.alive = false;
    kills += 1;
    addExplosion(e.pos.x, e.pos.y, e.pos.z, e.type === 'bomber' ? 1.5 : 1.15, e.type !== 'hunter', 0xff8c24);
    addScore(e.score, e.pos, true, e.label);
    emit('enemy_killed', { id: e.id, type: e.type, kills, x: e.pos.x, y: e.pos.y, z: e.pos.z });
  }

  function destroyDestructible(d) {
    if (!d.alive) return;
    d.alive = false;
    structuresDestroyed += 1;
    const isBig = d.kind === 'silo' || d.kind === 'radar';
    addExplosion(d.pos.x, d.pos.y, d.pos.z, isBig ? 1.45 : 1.05, isBig, d.kind === 'silo' ? 0xe04828 : 0xf0b818);
    addScore(d.score, d.pos, true, d.label);
    emit('structure_destroyed', {
      id: d.id,
      kind: d.kind,
      structuresDestroyed,
      x: d.pos.x,
      y: d.pos.y,
      z: d.pos.z,
    });

    if (d.kind === 'silo' || d.kind === 'mine') {
      const blastR = d.kind === 'silo' ? 38 : 30;
      for (let i = 0; i < enemies.length; i += 1) {
        const e = enemies[i];
        if (!e.alive) continue;
        if (e.pos.distanceTo(d.pos) < blastR) {
          e.hp -= 45;
          e.hitFlash = 1.0;
          if (e.hp <= 0) destroyEnemy(e);
        }
      }
    }
  }

  function damageBossHull(dmg, hitPos) {
    if (!boss || !boss.alive) return;
    const aliveTurrets = boss.turrets.filter((t) => t.alive).length;
    const mult = aliveTurrets > 0 ? 0.6 : 1.3;
    boss.hp = Math.max(0, boss.hp - dmg * mult);
    boss.hitFlash = 0.85;
    if (boss.hp <= 0) {
      boss.alive = false;
      bossesSunk += 1;
      for (let k = 0; k < 5; k += 1) {
        addExplosion(
          boss.pos.x + (k - 2) * 14,
          boss.pos.y + (k % 2) * 7,
          boss.pos.z + (k - 2) * 9,
          2.1,
          true,
          0xf0b818
        );
      }
      addScore(3000, boss.pos, true, 'LEVIATHAN SUNK!');
      emit('boss_destroyed', { x: boss.pos.x, y: boss.pos.y, z: boss.pos.z, bossesSunk });
      if (modeId === 'boss') {
        status = 'finished';
        finishReason = 'victory';
        emit('sortie_finished', {
          victory: true,
          reason: 'DREADNOUGHT LEVIATHAN DESTROYED',
          score,
          kills,
          structuresDestroyed,
          bossesSunk,
          highestCombo,
          modeId,
        });
      }
    } else if (hitPos) {
      emit('hit_confirm', { x: hitPos.x, y: hitPos.y, z: hitPos.z });
    }
  }

  function damageBossTurret(turret, dmg) {
    if (!boss || !boss.alive || !turret.alive) return;
    turret.hp -= dmg;
    turret.hitFlash = 1.0;
    if (turret.hp <= 0) {
      turret.alive = false;
      addExplosion(turret.pos.x, turret.pos.y, turret.pos.z, 1.45, true, 0xff6820);
      addScore(450, turret.pos, true, 'TURRET DOWN');
      emit('boss_turret_destroyed', {
        id: turret.id,
        remaining: boss.turrets.filter((t) => t.alive).length,
        x: turret.pos.x,
        y: turret.pos.y,
        z: turret.pos.z,
      });
      damageBossHull(160, turret.pos);
    }
  }

  function collectCandidateTargets(preferFront = true) {
    const list = [];
    const evalCandidate = (kind, id, pos, priority, obj) => {
      _tmpV.subVectors(pos, player.pos);
      const dist = _tmpV.length();
      if (dist > 440 || dist < 4) return;
      const dot = _tmpV.dot(player.forward) / dist;
      const scoreVal = (preferFront ? dot * 1.9 : dot * 0.45) - dist / 460 + priority;
      list.push({ kind, id, pos, dist, dot, scoreVal, obj });
    };

    for (let i = 0; i < enemies.length; i += 1) {
      const e = enemies[i];
      if (!e.alive) continue;
      evalCandidate('enemy', `e-${e.id}`, e.pos, e.type === 'rammer' ? 0.65 : e.type === 'ace' ? 0.5 : 0.4, e);
    }
    if (boss && boss.alive) {
      let anyTurret = false;
      for (let i = 0; i < boss.turrets.length; i += 1) {
        const t = boss.turrets[i];
        if (!t.alive) continue;
        anyTurret = true;
        evalCandidate('boss_turret', t.id, t.pos, 0.55, t);
      }
      if (!anyTurret) {
        evalCandidate('boss_hull', `boss-${boss.id}`, boss.pos, 0.7, boss);
      }
    }
    const structPriority = modeId === 'siege' ? 0.65 : 0.12;
    for (let i = 0; i < destructibles.length; i += 1) {
      const d = destructibles[i];
      if (!d.alive) continue;
      evalCandidate('destructible', d.id, d.pos, structPriority, d);
    }

    list.sort((a, b) => b.scoreVal - a.scoreVal);
    return list;
  }

  function updateSwarmLocks() {
    const candidates = collectCandidateTargets(true);
    const chosen = [];
    for (let i = 0; i < candidates.length && chosen.length < 4; i += 1) {
      if (candidates[i].dot > 0.22 && candidates[i].dist < 360) {
        chosen.push(candidates[i]);
      }
    }
    if (chosen.length === 0 && candidates.length > 0) {
      for (let i = 0; i < Math.min(2, candidates.length); i += 1) {
        chosen.push(candidates[i]);
      }
    }
    swarmLocks = chosen.map((c) => ({
      id: c.id,
      kind: c.kind,
      pos: c.pos.clone(),
      dist: Math.round(c.dist),
      label: c.obj.label || (c.kind === 'boss_turret' ? 'FLAK BATTERY' : 'LEVIATHAN'),
      obj: c.obj,
    }));
  }

  function triggerSpecial(force = false) {
    if (status !== 'playing' && !force) return false;
    if (player.specialCooldown > 0 && !force) return false;
    const spec = PLANE_BY_ID[planeId] || PLANE_BY_ID['wasp-07'];
    player.specialCooldown = spec.flight.specialCooldown;

    if (spec.specialId === 'swarm') {
      updateSwarmLocks();
      let targets = swarmLocks.slice(0, 4);
      if (targets.length === 0) {
        const all = collectCandidateTargets(false);
        targets = all.slice(0, 4).map((c) => ({
          id: c.id,
          kind: c.kind,
          pos: c.pos.clone(),
          obj: c.obj,
        }));
      }
      const count = Math.max(2, Math.min(4, targets.length || 2));
      for (let i = 0; i < count; i += 1) {
        const tgt = targets.length > 0 ? targets[i % targets.length] : null;
        const side = i % 2 === 0 ? -1 : 1;
        const spawnPos = player.pos
          .clone()
          .addScaledVector(player.right, side * 2.8)
          .addScaledVector(player.up, -0.25)
          .addScaledVector(player.forward, 5.2);
        const initDir = player.forward
          .clone()
          .addScaledVector(player.right, side * (0.20 + (i >> 1) * 0.11))
          .addScaledVector(player.up, 0.14 + (i % 2) * 0.10)
          .normalize();
        rockets.push({
          id: nextId++,
          pos: spawnPos,
          vel: initDir.multiplyScalar(118),
          targetKind: tgt ? tgt.kind : null,
          targetObj: tgt ? tgt.obj : null,
          age: 0,
          life: 4.5,
          spiralPhase: i * 1.57,
          damage: 72,
        });
      }
      emit('swarm_launched', { count, locks: targets.length });
      return true;
    }

    if (spec.specialId === 'shockwave') {
      const blastR = 102;
      shockwaves.push({
        id: nextId++,
        x: player.pos.x,
        y: player.pos.y,
        z: player.pos.z,
        age: 0,
        duration: 0.72,
        maxRadius: blastR,
      });
      emit('shockwave_bomb', { x: player.pos.x, y: player.pos.y, z: player.pos.z, radius: blastR });
      for (let i = 0; i < enemies.length; i += 1) {
        const e = enemies[i];
        if (!e.alive) continue;
        const d = e.pos.distanceTo(player.pos);
        if (d < blastR) {
          e.hp -= 92;
          e.hitFlash = 1.0;
          if (e.hp <= 0) destroyEnemy(e);
        }
      }
      for (let i = 0; i < destructibles.length; i += 1) {
        const dst = destructibles[i];
        if (!dst.alive) continue;
        if (dst.pos.distanceTo(player.pos) < blastR) {
          dst.hp -= 92;
          dst.hitFlash = 1.0;
          if (dst.hp <= 0) destroyDestructible(dst);
        }
      }
      if (boss && boss.alive) {
        for (let i = 0; i < boss.turrets.length; i += 1) {
          const t = boss.turrets[i];
          if (t.alive && t.pos.distanceTo(player.pos) < blastR) {
            damageBossTurret(t, 95);
          }
        }
        if (boss.pos.distanceTo(player.pos) < blastR + 28) {
          damageBossHull(140, boss.pos);
        }
      }
      return true;
    }

    player.overdriveTimer = 4.0;
    player.gunHeat = 0;
    player.gunOverheated = false;
    player.boost = 100;
    emit('overdrive_started', { duration: 4.0 });
    return true;
  }

  function triggerBarrelRoll(dir = 1) {
    if (player.barrelRollTimer > 0 || player.barrelRollCooldown > 0) return false;
    player.barrelRollTimer = player.barrelRollDuration;
    player.barrelRollDir = dir < 0 ? -1 : 1;
    player.barrelRollCooldown = 0.82;
    emit('barrel_roll', { dir: player.barrelRollDir });
    return true;
  }

  function firePlayerGuns() {
    const spec = PLANE_BY_ID[planeId] || PLANE_BY_ID['wasp-07'];
    const isOverdrive = player.overdriveTimer > 0;
    const rpm = spec.flight.gunRpm * (isOverdrive ? 1.42 : 1.0);
    player.gunCooldown = 1 / rpm;

    if (!isOverdrive) {
      player.gunHeat = Math.min(1, player.gunHeat + spec.flight.gunHeatPerShot);
      if (player.gunHeat >= 1) {
        player.gunOverheated = true;
      }
    }

    let aimDir = player.forward.clone();
    const candidates = collectCandidateTargets(true);
    if (candidates.length > 0 && candidates[0].dot > 0.965 && candidates[0].dist < 320) {
      _tmpV.subVectors(candidates[0].pos, player.pos).normalize();
      aimDir.lerp(_tmpV, 0.58).normalize();
    }

    const side = player.gunMuzzleSide % 2 === 0 ? -1 : 1;
    player.gunMuzzleSide += 1;
    const muzzleX = planeId === 'ironclad' ? 2.15 : 1.92;
    const spawnPos = player.pos
      .clone()
      .addScaledVector(player.right, side * muzzleX)
      .addScaledVector(player.up, -0.22)
      .addScaledVector(player.forward, 2.5);

    projectiles.push({
      id: nextId++,
      team: 'player',
      pos: spawnPos,
      vel: aimDir.multiplyScalar(295),
      damage: spec.flight.gunDamage,
      age: 0,
      life: 1.45,
      color: isOverdrive ? 0x38e8ff : 0xffcf52,
    });
    emit('gun_fired', { planeId });
  }

  function stepSubstep(dt, input) {
    simTime += dt;
    const spec = PLANE_BY_ID[planeId] || PLANE_BY_ID['wasp-07'];

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 0;
    }

    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    if (player.planeLostTimer > 0) player.planeLostTimer = Math.max(0, player.planeLostTimer - dt);
    if (player.hitFlash > 0) player.hitFlash = Math.max(0, player.hitFlash - dt * 3.8);
    if (player.specialCooldown > 0) player.specialCooldown = Math.max(0, player.specialCooldown - dt);
    if (player.overdriveTimer > 0) player.overdriveTimer = Math.max(0, player.overdriveTimer - dt);
    if (player.barrelRollCooldown > 0) player.barrelRollCooldown = Math.max(0, player.barrelRollCooldown - dt);
    if (player.gunCooldown > 0) player.gunCooldown = Math.max(0, player.gunCooldown - dt);

    let yawIn = clamp(Number(input?.yaw) || 0, -1, 1);
    let pitchIn = clamp(Number(input?.pitch) || 0, -1, 1);
    const fireIn = Boolean(input?.fire);
    const boostIn = Boolean(input?.boost);
    const specialIn = Boolean(input?.special);
    const rollLIn = Boolean(input?.rollLeft);
    const rollRIn = Boolean(input?.rollRight);
    const pursueIn = Boolean(input?.pursue);

    if (specialIn && !lastSpecialPressed) {
      triggerSpecial(false);
    }
    lastSpecialPressed = specialIn;

    if (rollLIn && !lastRollLPressed) triggerBarrelRoll(-1);
    if (rollRIn && !lastRollRPressed) triggerBarrelRoll(1);
    lastRollLPressed = rollLIn;
    lastRollRPressed = rollRIn;

    player.pursueActive = false;
    player.pursueTargetId = null;
    if (pursueIn) {
      const targets = collectCandidateTargets(false);
      if (targets.length > 0) {
        const tgt = targets[0];
        player.pursueActive = true;
        player.pursueTargetId = tgt.id;
        _tmpV.subVectors(tgt.pos, player.pos);
        const horizDist = Math.max(0.01, Math.hypot(_tmpV.x, _tmpV.z));
        const desiredYaw = Math.atan2(-_tmpV.x, -_tmpV.z);
        const desiredPitch = clamp(Math.atan2(_tmpV.y, horizDist), -0.78, 0.78);
        const dyaw = wrapAngle(desiredYaw - player.yaw);
        const dpitch = desiredPitch - player.pitch;
        yawIn = clamp(-dyaw * 2.4 + yawIn * 0.4, -1, 1);
        pitchIn = clamp(dpitch * 2.6 + pitchIn * 0.4, -1, 1);
      }
    }

    const wantBoost = (boostIn && player.boost > 3) || player.overdriveTimer > 0;
    player.boosting = wantBoost;
    if (player.overdriveTimer > 0) {
      player.boost = 100;
    } else if (wantBoost) {
      player.boost = Math.max(0, player.boost - 34 * dt);
    } else {
      player.boost = Math.min(100, player.boost + 24 * dt);
    }

    const targetSpeed =
      player.overdriveTimer > 0
        ? spec.flight.boostSpeed * 1.24
        : wantBoost
          ? spec.flight.boostSpeed
          : spec.flight.cruiseSpeed;
    player.speed = lerp(player.speed, targetSpeed, 1 - Math.exp(-5.4 * dt));
    player.speedKmh = Math.round(player.speed * 5.25);

    player.yaw = wrapAngle(player.yaw - yawIn * spec.flight.yawRate * dt);
    player.pitch = clamp(player.pitch + pitchIn * spec.flight.pitchRate * dt, -0.82, 0.82);

    if (Math.abs(pitchIn) < 0.08) {
      player.pitch *= Math.exp(-0.95 * dt);
    }

    const targetBank = -yawIn * 0.84;
    player.bank = lerp(player.bank, targetBank, 1 - Math.exp(-spec.flight.rollSpeed * dt));

    if (player.barrelRollTimer > 0) {
      player.barrelRollTimer = Math.max(0, player.barrelRollTimer - dt);
      const u = 1 - player.barrelRollTimer / player.barrelRollDuration;
      player.barrelRollAngle = player.barrelRollDir * u * Math.PI * 2;
    } else if (player.overdriveTimer > 0) {
      player.barrelRollAngle = (player.barrelRollAngle + dt * 9.5) % (Math.PI * 2);
    } else {
      player.barrelRollAngle = 0;
    }

    updatePlayerBasis();
    player.vel.copy(player.forward).multiplyScalar(player.speed);
    if (player.barrelRollTimer > 0) {
      const rollPush = Math.sin((player.barrelRollTimer / player.barrelRollDuration) * Math.PI) * 26;
      player.vel.addScaledVector(player.right, player.barrelRollDir * rollPush);
    }
    player.pos.addScaledVector(player.vel, dt);

    const radialDist = Math.hypot(player.pos.x, player.pos.z);
    if (radialDist > ARENA_RADIUS) {
      const backYaw = Math.atan2(player.pos.x, player.pos.z);
      const diff = wrapAngle(backYaw - player.yaw);
      player.yaw = wrapAngle(player.yaw + clamp(diff, -2.4 * dt, 2.4 * dt));
      const scale = ARENA_RADIUS / radialDist;
      player.pos.x *= scale;
      player.pos.z *= scale;
    }

    if (player.pos.y < FLOOR_Y) {
      player.pos.y = FLOOR_Y;
      player.pitch = Math.max(player.pitch, 0.14);
    } else if (player.pos.y > CEILING_Y) {
      player.pos.y = CEILING_Y;
      player.pitch = Math.min(player.pitch, -0.14);
    }

    for (let i = 0; i < SKY_ISLANDS.length; i += 1) {
      const isl = SKY_ISLANDS[i];
      const dx = player.pos.x - isl.x;
      const dz = player.pos.z - isl.z;
      const dHoriz = Math.hypot(dx, dz);
      const inRockBand = player.pos.y > isl.y - isl.depth * 0.72 && player.pos.y < isl.y + 4;
      const inTowerBand = player.pos.y >= isl.y + 4 && player.pos.y < isl.y + isl.towerH + 3;
      const hitRad = inTowerBand ? isl.radius * 0.44 : isl.radius * 0.88;
      if ((inRockBand || inTowerBand) && dHoriz < hitRad + 3.2) {
        const inv = 1 / Math.max(0.01, dHoriz);
        player.pos.x = isl.x + dx * inv * (hitRad + 4.8);
        player.pos.z = isl.z + dz * inv * (hitRad + 4.8);
        damagePlayer(22, 'IMPACT WITH A STRUCTURE');
      }
    }

    player.suspHeave = Math.sin(simTime * 5.2) * 0.045 + Math.abs(yawIn) * 0.03;
    player.suspRoll = player.bank * 0.42;
    player.suspPitch = player.pitch * 0.45 + (wantBoost ? -0.05 : 0);
    player.slipAngle = clamp(yawIn * 0.34, -0.45, 0.45);
    player.isDrifting = Math.abs(yawIn) > 0.55 || player.barrelRollTimer > 0;
    const comp = clamp(0.02 + Math.abs(player.suspHeave) * 0.4, 0.005, 0.08);
    player.wheelCompression[0] = comp;
    player.wheelCompression[1] = comp;
    player.wheelCompression[2] = comp;
    player.wheelCompression[3] = comp;

    player.firing = false;
    if (fireIn && !player.gunOverheated && player.planeLostTimer <= 0) {
      player.firing = true;
      if (player.gunCooldown <= 0) {
        firePlayerGuns();
      }
    } else if (player.gunHeat > 0) {
      player.gunHeat = Math.max(0, player.gunHeat - spec.flight.gunCoolRate * dt);
      if (player.gunOverheated && player.gunHeat <= 0.38) {
        player.gunOverheated = false;
      }
    }

    updateEnemies(dt);
    updateDestructibles(dt);
    updateBoss(dt);
    updateProjectiles(dt);
    updateRockets(dt);
    updateExplosionsAndShockwaves(dt);
    updateSwarmLocks();
    checkModeProgress(dt);
  }

  function updateEnemies(dt) {
    rammerWarning = { active: false, side: 'LEFT', enemyId: null, dist: 999 };

    for (let i = 0; i < enemies.length; i += 1) {
      const e = enemies[i];
      if (!e.alive) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 4.5);
      if (e.fireCooldown > 0) e.fireCooldown -= dt;

      _tmpV.subVectors(player.pos, e.pos);
      const dist = _tmpV.length();

      let desiredYaw = e.yaw;
      let desiredPitch = 0;

      if (e.type === 'rammer') {
        if (e.evaded) {
          desiredYaw = Math.atan2(_tmpV.x, _tmpV.z);
          desiredPitch = 0.25;
          if (dist > 140) e.evaded = false;
        } else {
          _tmpV2.copy(player.pos).addScaledVector(player.vel, clamp(dist / 95, 0, 0.75)).sub(e.pos);
          const hd = Math.max(0.01, Math.hypot(_tmpV2.x, _tmpV2.z));
          desiredYaw = Math.atan2(-_tmpV2.x, -_tmpV2.z);
          desiredPitch = clamp(Math.atan2(_tmpV2.y, hd), -0.65, 0.65);

          const closingSpeed = _tmpV.dot(e.vel) / Math.max(0.01, dist);
          if (dist < 135 && closingSpeed > 12) {
            _tmpV3.subVectors(e.pos, player.pos).normalize();
            const rDot = _tmpV3.dot(player.right);
            const fDot = _tmpV3.dot(player.forward);
            const side = fDot < -0.32 ? 'BEHIND' : rDot < 0 ? 'LEFT' : 'RIGHT';
            if (dist < rammerWarning.dist) {
              rammerWarning = { active: true, side, enemyId: e.id, dist: Math.round(dist) };
            }
            if (!e.warned) {
              e.warned = true;
              emit('rammer_warning', { side, enemyId: e.id, dist: Math.round(dist) });
            }
          }

          if (dist < 42 && (player.barrelRollTimer > 0 || player.overdriveTimer > 0)) {
            e.evaded = true;
            addScore(150, e.pos, false, 'EVADED!');
            emit('rammer_evaded', { enemyId: e.id, x: e.pos.x, y: e.pos.y, z: e.pos.z });
          } else if (dist < 11.5 && !e.evaded) {
            damagePlayer(30, 'RAMMER COLLISION');
            e.alive = false;
            addExplosion(e.pos.x, e.pos.y, e.pos.z, 1.35, true, 0xff2a3c);
            continue;
          }
        }
      } else {
        const orbitR = e.type === 'bomber' ? 145 : e.type === 'ace' ? 88 : 112;
        const aimAngle = simTime * (e.type === 'bomber' ? 0.45 : 0.78) + e.aiPhase;
        const tx = player.pos.x + Math.cos(aimAngle) * orbitR;
        const tz = player.pos.z + Math.sin(aimAngle) * orbitR;
        const ty = clamp(player.pos.y + Math.sin(aimAngle * 1.4) * 18, 28, 122);
        const dx = dist > orbitR * 1.3 ? _tmpV.x : tx - e.pos.x;
        const dy = dist > orbitR * 1.3 ? _tmpV.y : ty - e.pos.y;
        const dz = dist > orbitR * 1.3 ? _tmpV.z : tz - e.pos.z;
        const hd = Math.max(0.01, Math.hypot(dx, dz));
        desiredYaw = Math.atan2(-dx, -dz);
        desiredPitch = clamp(Math.atan2(dy, hd), -0.58, 0.58);
      }

      const turnSpeed = e.type === 'ace' ? 2.35 : e.type === 'bomber' ? 1.1 : e.type === 'rammer' ? 2.6 : 1.75;
      const dyaw = wrapAngle(desiredYaw - e.yaw);
      e.yaw = wrapAngle(e.yaw + clamp(dyaw, -turnSpeed * dt, turnSpeed * dt));
      e.pitch = lerp(e.pitch, desiredPitch, 1 - Math.exp(-3.2 * dt));
      e.bank = lerp(e.bank, clamp(-dyaw * 1.4, -0.9, 0.9), 1 - Math.exp(-4.5 * dt));

      _euler.set(e.pitch, e.yaw, e.bank, 'YXZ');
      e.quat.setFromEuler(_euler);
      _tmpV2.set(0, 0, -1).applyQuaternion(e.quat).normalize();
      e.vel.copy(_tmpV2).multiplyScalar(e.speed);
      e.pos.addScaledVector(e.vel, dt);

      const r = Math.hypot(e.pos.x, e.pos.z);
      if (r > ARENA_RADIUS * 0.94) {
        const s = (ARENA_RADIUS * 0.94) / r;
        e.pos.x *= s;
        e.pos.z *= s;
      }
      e.pos.y = clamp(e.pos.y, 24, CEILING_Y - 12);

      if (e.type !== 'rammer' && e.fireCooldown <= 0 && dist < 245 && dist > 22) {
        const dirToPlayer = _tmpV.normalize();
        if (_tmpV2.dot(dirToPlayer) > 0.72) {
          e.fireCooldown = e.type === 'ace' ? 1.15 : e.type === 'bomber' ? 1.75 : 2.1;
          projectiles.push({
            id: nextId++,
            team: 'enemy',
            pos: e.pos.clone().addScaledVector(dirToPlayer, 4.5),
            vel: dirToPlayer.clone().multiplyScalar(148),
            damage: e.type === 'bomber' ? 13 : 9,
            age: 0,
            life: 2.1,
            color: 0xff4d3b,
          });
        }
      }
    }
  }

  function updateDestructibles(dt) {
    for (let i = 0; i < destructibles.length; i += 1) {
      const d = destructibles[i];
      if (!d.alive) continue;
      if (d.hitFlash > 0) d.hitFlash = Math.max(0, d.hitFlash - dt * 4.5);

      if (d.kind === 'mine') {
        d.pos.y = d.baseY + Math.sin(simTime * 2.2 + i * 1.7) * 2.6;
        if (d.pos.distanceTo(player.pos) < d.radius + 4.4) {
          damagePlayer(24, 'SKY MINE DETONATION');
          destroyDestructible(d);
        }
      } else if (d.kind === 'flak') {
        const dx = player.pos.x - d.pos.x;
        const dz = player.pos.z - d.pos.z;
        d.aimYaw = Math.atan2(-dx, -dz);
        if (d.fireCooldown > 0) d.fireCooldown -= dt;
        const dist = d.pos.distanceTo(player.pos);
        if (d.fireCooldown <= 0 && dist < 245 && dist > 28) {
          d.fireCooldown = 2.6 + Math.random() * 1.2;
          _tmpV.subVectors(player.pos, d.pos).normalize();
          projectiles.push({
            id: nextId++,
            team: 'enemy',
            pos: d.pos.clone().addScaledVector(_tmpV, 5.5),
            vel: _tmpV.clone().multiplyScalar(132),
            damage: 10,
            age: 0,
            life: 2.2,
            color: 0xff6b35,
          });
        }
      }
    }
  }

  function updateBoss(dt) {
    if (!boss || !boss.alive) return;
    if (boss.hitFlash > 0) boss.hitFlash = Math.max(0, boss.hitFlash - dt * 4.0);

    boss.orbitAngle += dt * 0.085;
    const nextX = boss.orbitCenterX + Math.cos(boss.orbitAngle) * boss.orbitRadiusX;
    const nextZ = boss.orbitCenterZ + Math.sin(boss.orbitAngle) * boss.orbitRadiusZ;
    const nextY = boss.baseY + Math.sin(boss.orbitAngle * 2.0) * 5.0;

    const dx = nextX - boss.pos.x;
    const dz = nextZ - boss.pos.z;
    if (Math.hypot(dx, dz) > 0.001) {
      boss.yaw = Math.atan2(-dx, -dz);
    }
    boss.pos.set(nextX, nextY, nextZ);
    boss.bank = -0.05;
    updateBossTurretWorldPositions();

    for (let i = 0; i < boss.turrets.length; i += 1) {
      const t = boss.turrets[i];
      if (!t.alive) continue;
      if (t.hitFlash > 0) t.hitFlash = Math.max(0, t.hitFlash - dt * 4.5);
      t.aimYaw = Math.atan2(-(player.pos.x - t.pos.x), -(player.pos.z - t.pos.z)) - boss.yaw;
      if (t.fireCooldown > 0) t.fireCooldown -= dt;
      const dist = t.pos.distanceTo(player.pos);
      if (t.fireCooldown <= 0 && dist < 310 && dist > 26) {
        t.fireCooldown = 2.1 + (i % 3) * 0.45;
        _tmpV.subVectors(player.pos, t.pos).normalize();
        projectiles.push({
          id: nextId++,
          team: 'enemy',
          pos: t.pos.clone().addScaledVector(_tmpV, 4.2),
          vel: _tmpV.clone().multiplyScalar(142),
          damage: 11,
          age: 0,
          life: 2.3,
          color: 0xff3b30,
        });
      }
    }
  }

  function updateProjectiles(dt) {
    for (let i = projectiles.length - 1; i >= 0; i -= 1) {
      const p = projectiles[i];
      p.age += dt;
      if (p.age >= p.life) {
        projectiles.splice(i, 1);
        continue;
      }
      p.pos.addScaledVector(p.vel, dt);

      if (p.team === 'player') {
        let hit = false;
        for (let k = 0; k < enemies.length; k += 1) {
          const e = enemies[k];
          if (!e.alive) continue;
          if (e.pos.distanceTo(p.pos) < e.radius + 3.2) {
            e.hp -= p.damage;
            e.hitFlash = 1.0;
            hit = true;
            if (e.hp <= 0) {
              destroyEnemy(e);
            } else {
              emit('hit_confirm', { x: p.pos.x, y: p.pos.y, z: p.pos.z });
            }
            break;
          }
        }
        if (!hit) {
          for (let k = 0; k < destructibles.length; k += 1) {
            const d = destructibles[k];
            if (!d.alive) continue;
            if (d.pos.distanceTo(p.pos) < d.radius + 2.8) {
              d.hp -= p.damage;
              d.hitFlash = 1.0;
              hit = true;
              if (d.hp <= 0) {
                destroyDestructible(d);
              } else {
                emit('hit_confirm', { x: p.pos.x, y: p.pos.y, z: p.pos.z });
              }
              break;
            }
          }
        }
        if (!hit && boss && boss.alive) {
          for (let k = 0; k < boss.turrets.length; k += 1) {
            const t = boss.turrets[k];
            if (!t.alive) continue;
            if (t.pos.distanceTo(p.pos) < 7.2) {
              damageBossTurret(t, p.damage);
              hit = true;
              break;
            }
          }
          if (!hit && boss.pos.distanceTo(p.pos) < 26) {
            damageBossHull(p.damage, p.pos);
            hit = true;
          }
        }
        if (hit) {
          projectiles.splice(i, 1);
        }
      } else if (p.pos.distanceTo(player.pos) < 4.6) {
        damagePlayer(p.damage, 'ANTI-AIR FIRE');
        projectiles.splice(i, 1);
      }
    }
  }

  function updateRockets(dt) {
    for (let i = rockets.length - 1; i >= 0; i -= 1) {
      const m = rockets[i];
      m.age += dt;
      if (m.age >= m.life) {
        addExplosion(m.pos.x, m.pos.y, m.pos.z, 0.75, false, 0xffaa28);
        rockets.splice(i, 1);
        continue;
      }

      const tgt = m.targetObj;
      if (tgt && tgt.alive) {
        _tmpV.subVectors(tgt.pos, m.pos).normalize();
        const curDir = _tmpV2.copy(m.vel).normalize();
        const steer = clamp(dt * 7.8, 0, 1);
        curDir.lerp(_tmpV, steer).normalize();
        const spd = Math.min(185, m.vel.length() + 45 * dt);
        m.vel.copy(curDir).multiplyScalar(spd);
      }

      m.pos.addScaledVector(m.vel, dt);

      let detonated = false;
      for (let k = 0; k < enemies.length; k += 1) {
        const e = enemies[k];
        if (!e.alive) continue;
        if (e.pos.distanceTo(m.pos) < e.radius + 5.8) {
          e.hp -= m.damage;
          e.hitFlash = 1.0;
          if (e.hp <= 0) destroyEnemy(e);
          else addExplosion(m.pos.x, m.pos.y, m.pos.z, 0.95, false, 0xffaa28);
          detonated = true;
          break;
        }
      }
      if (!detonated) {
        for (let k = 0; k < destructibles.length; k += 1) {
          const d = destructibles[k];
          if (!d.alive) continue;
          if (d.pos.distanceTo(m.pos) < d.radius + 5.4) {
            d.hp -= m.damage;
            d.hitFlash = 1.0;
            if (d.hp <= 0) destroyDestructible(d);
            else addExplosion(m.pos.x, m.pos.y, m.pos.z, 0.95, false, 0xffaa28);
            detonated = true;
            break;
          }
        }
      }
      if (!detonated && boss && boss.alive) {
        for (let k = 0; k < boss.turrets.length; k += 1) {
          const t = boss.turrets[k];
          if (t.alive && t.pos.distanceTo(m.pos) < 9.5) {
            damageBossTurret(t, m.damage);
            detonated = true;
            break;
          }
        }
        if (!detonated && boss.pos.distanceTo(m.pos) < 28) {
          damageBossHull(m.damage * 1.15, m.pos);
          addExplosion(m.pos.x, m.pos.y, m.pos.z, 1.15, false, 0xff9428);
          detonated = true;
        }
      }

      if (detonated) {
        rockets.splice(i, 1);
      }
    }
  }

  function updateExplosionsAndShockwaves(dt) {
    for (let i = explosions.length - 1; i >= 0; i -= 1) {
      explosions[i].age += dt;
      if (explosions[i].age >= explosions[i].duration) {
        explosions.splice(i, 1);
      }
    }
    for (let i = shockwaves.length - 1; i >= 0; i -= 1) {
      shockwaves[i].age += dt;
      if (shockwaves[i].age >= shockwaves[i].duration) {
        shockwaves.splice(i, 1);
      }
    }
  }

  function checkModeProgress(dt) {
    if (status !== 'playing') return;
    const aliveEnemies = enemies.filter((e) => e.alive).length;

    if (modeId === 'patrol') {
      if (kills >= MODES.patrol.targetKills) {
        status = 'finished';
        finishReason = 'victory';
        emit('sortie_finished', {
          victory: true,
          reason: 'PATROL BROKEN · SKY SECTOR SECURED',
          score,
          kills,
          structuresDestroyed,
          bossesSunk,
          highestCombo,
          modeId,
        });
        return;
      }
      if (aliveEnemies === 0) {
        waveClearDelay += dt;
        if (waveClearDelay >= 1.2) {
          waveClearDelay = 0;
          wave = Math.min(MODES.patrol.totalWaves, wave + 1);
          enemies = [];
          spawnWave(wave);
        }
      }
    } else if (modeId === 'siege') {
      if (structuresDestroyed >= MODES.siege.targetStructures) {
        status = 'finished';
        finishReason = 'victory';
        emit('sortie_finished', {
          victory: true,
          reason: 'FORTRESS NETWORK DEMOLISHED',
          score,
          kills,
          structuresDestroyed,
          bossesSunk,
          highestCombo,
          modeId,
        });
        return;
      }
      if (aliveEnemies < 2) {
        waveClearDelay += dt;
        if (waveClearDelay >= 3.2) {
          waveClearDelay = 0;
          spawnWave(1);
        }
      }
    } else if (modeId === 'boss') {
      if (aliveEnemies === 0 && boss && boss.alive) {
        waveClearDelay += dt;
        if (waveClearDelay >= 4.2) {
          waveClearDelay = 0;
          enemies = [];
          spawnWave(1);
        }
      }
    } else if (modeId === 'endless') {
      if (aliveEnemies === 0 && (!boss || !boss.alive)) {
        waveClearDelay += dt;
        if (waveClearDelay >= 1.4) {
          waveClearDelay = 0;
          wave += 1;
          enemies = [];
          if (wave % 2 === 0 && player.reserves < 3) {
            player.reserves += 1;
          }
          spawnWave(wave);
          if (wave % 3 === 0) {
            spawnBoss(true);
          }
        }
      }
    }
  }

  function step(dt, input = {}) {
    if (status !== 'playing') return getSnapshot();
    const safeDt = clamp(Number(dt) || 0, 0, 0.05);
    accum += safeDt;
    while (accum >= SUBSTEP) {
      stepSubstep(SUBSTEP, input);
      accum -= SUBSTEP;
      if (status !== 'playing') break;
    }
    return getSnapshot();
  }

  function triggerDemoSwarm() {
    if (status !== 'playing') startSortie(modeId, 'wasp-07');
    if (planeId !== 'wasp-07') switchPlane('wasp-07');
    const frontCount = enemies.filter((e) => {
      if (!e.alive) return false;
      _tmpV.subVectors(e.pos, player.pos);
      const d = _tmpV.length();
      return d > 35 && d < 220 && _tmpV.dot(player.forward) / d > 0.5;
    }).length;
    if (frontCount < 3) {
      for (let i = 0; i < 3; i += 1) {
        const offset = player.pos
          .clone()
          .addScaledVector(player.forward, 95 + i * 24)
          .addScaledVector(player.right, (i - 1) * 26)
          .addScaledVector(player.up, (i % 2 === 0 ? 1 : -1) * 9);
        spawnEnemy(i === 1 ? 'bomber' : 'hunter', offset, player.yaw + Math.PI);
      }
    }
    player.specialCooldown = 0;
    triggerSpecial(true);
    return { locks: swarmLocks.length, rockets: rockets.length };
  }

  function triggerDemoExplosion() {
    const pos = player.pos
      .clone()
      .addScaledVector(player.forward, 48)
      .addScaledVector(player.right, -14)
      .addScaledVector(player.up, 11);
    const exp = addExplosion(pos.x, pos.y, pos.z, 1.8, true, 0xf0b818);
    addScore(600, pos, true, 'KRAKK!');
    return { id: exp.id, x: exp.x, y: exp.y, z: exp.z, scale: exp.scale };
  }

  function triggerDemoRammer() {
    if (status !== 'playing') startSortie(modeId, planeId);
    const spawnPos = player.pos
      .clone()
      .addScaledVector(player.forward, 72)
      .addScaledVector(player.right, -54)
      .addScaledVector(player.up, 5);
    const hdg = Math.atan2(-(player.pos.x - spawnPos.x), -(player.pos.z - spawnPos.z));
    const ram = spawnEnemy('rammer', spawnPos, hdg);
    rammerWarning = { active: true, side: 'LEFT', enemyId: ram.id, dist: Math.round(spawnPos.distanceTo(player.pos)) };
    emit('rammer_warning', { side: 'LEFT', enemyId: ram.id, dist: rammerWarning.dist });
    return { enemyId: ram.id, side: 'LEFT', dist: rammerWarning.dist };
  }

  function spawnBossNow() {
    if (status !== 'playing') startSortie('boss', planeId);
    if (!boss || !boss.alive) {
      spawnBoss(true);
    }
    return {
      alive: boss.alive,
      hp: boss.hp,
      turretsAlive: boss.turrets.filter((t) => t.alive).length,
      x: boss.pos.x,
      y: boss.pos.y,
      z: boss.pos.z,
    };
  }

  function getSnapshot() {
    const mode = MODES[modeId] || MODES.patrol;
    const aliveEnemies = enemies.filter((e) => e.alive);
    const bossTurretsAlive = boss && boss.alive ? boss.turrets.filter((t) => t.alive).length : 0;
    const objectiveCurrent =
      modeId === 'siege'
        ? structuresDestroyed
        : modeId === 'boss'
          ? boss && boss.alive
            ? 6 - bossTurretsAlive
            : 6
          : kills;
    const objectiveTarget =
      modeId === 'siege'
        ? mode.targetStructures
        : modeId === 'boss'
          ? 6
          : modeId === 'patrol'
            ? mode.targetKills
            : 0;

    return {
      status,
      finishReason,
      modeId,
      mode,
      planeId,
      planeSpec: PLANE_BY_ID[planeId],
      wave,
      totalWaves: mode.totalWaves,
      score,
      combo,
      highestCombo,
      kills,
      structuresDestroyed,
      bossesSunk,
      aliveEnemyCount: aliveEnemies.length,
      objectiveCurrent,
      objectiveTarget,
      player,
      enemies,
      destructibles,
      projectiles,
      rockets,
      explosions,
      shockwaves,
      swarmLocks,
      boss,
      bossTurretsAlive,
      rammerWarning,
      suspHeave: player.suspHeave,
      suspRoll: player.suspRoll,
      suspPitch: player.suspPitch,
      slipAngle: player.slipAngle,
      isDrifting: player.isDrifting,
      wheelCompression: player.wheelCompression,
    };
  }

  return {
    startSortie,
    step,
    stepShowcase,
    switchPlane,
    triggerSpecial,
    triggerBarrelRoll,
    triggerDemoSwarm,
    triggerDemoExplosion,
    triggerDemoRammer,
    spawnBossNow,
    damagePlayer,
    getSnapshot,
  };
}
