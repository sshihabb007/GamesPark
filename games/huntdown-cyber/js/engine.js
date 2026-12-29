/* Huntdown: Neon Bounty — Core Tactical Run-and-Gun Simulation Engine */
(function (global) {
  'use strict';

  const GAME_ID = 'huntdown-cyber';
  const SAVE_KEY = 'gamespark_huntdown_cyber_save_v1';
  const TOTAL_STAGES = 3;
  const DISTRICT_LABELS = {
    1: 'District 1 · Neon Rock Alley',
    2: 'District 2 · Subway Graffiti',
    3: 'District 3 · Skybridge Penthouse',
  };
  const GROUND_Y = 448;
  const GRAVITY = 1520;
  const PLAYER_W = 28;
  const PLAYER_STAND_H = 54;
  const PLAYER_CROUCH_H = 32;

  const WEAPONS = {
    blaster: {
      id: 'blaster',
      name: 'BLASTER',
      maxAmmo: Infinity,
      fireRate: 0.19,
      speed: 820,
      damage: 25,
      pellets: 1,
      spread: 0.012,
      color: '#ffca3a',
      coreColor: '#ffffff',
      laserColor: '#ff2857',
      muzzleSize: 16,
      sfx: 'blaster',
      shieldPierce: 0.12,
    },
    shotgun: {
      id: 'shotgun',
      name: 'SHOTGUN',
      maxAmmo: 14,
      fireRate: 0.45,
      speed: 740,
      damage: 22,
      pellets: 4,
      spread: 0.175,
      color: '#ff6d28',
      coreColor: '#fff2b2',
      laserColor: '#ff3b4e',
      muzzleSize: 28,
      sfx: 'shotgun',
      shieldPierce: 0.25,
    },
    smg: {
      id: 'smg',
      name: 'PULSE SMG',
      maxAmmo: 48,
      fireRate: 0.095,
      speed: 840,
      damage: 16,
      pellets: 1,
      spread: 0.075,
      color: '#ffd94a',
      coreColor: '#ffffff',
      laserColor: '#ff2a85',
      muzzleSize: 18,
      sfx: 'smg',
      shieldPierce: 0.15,
    },
    plasma: {
      id: 'plasma',
      name: 'PLASMA RIFLE',
      maxAmmo: 32,
      fireRate: 0.13,
      speed: 960,
      damage: 30,
      pellets: 1,
      spread: 0.018,
      color: '#00f0ff',
      coreColor: '#e8ffff',
      laserColor: '#00f0ff',
      muzzleSize: 23,
      sfx: 'plasma',
      shieldPierce: 0.68,
    },
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function getDistrictLabel(num) {
    const safe = clamp(Math.floor(num || 1), 1, TOTAL_STAGES);
    return DISTRICT_LABELS[safe] || 'District ' + safe;
  }

  function hasNumberField(obj, field) {
    return obj && obj[field] !== undefined && obj[field] !== null && Number.isFinite(Number(obj[field]));
  }

  function parseLastPlayed(val) {
    if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0, Math.floor(val));
    if (typeof val === 'string' && val) {
      const ms = Date.parse(val);
      if (Number.isFinite(ms)) return Math.max(0, Math.floor(ms));
    }
    return 0;
  }

  const SAVE_DEFAULTS = {
    bestScore: 0,
    stage: 1,
    currentStage: 1,
    currentStageLabel: DISTRICT_LABELS[1],
    totalStages: TOTAL_STAGES,
    cleared: false,
    clearedCount: 0,
    lastScore: 0,
    plays: 0,
    lastPlayed: 0,
    inProgress: false,
  };

  function normalizeSave(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const bestScore = hasNumberField(src, 'bestScore') ? Math.max(0, Math.floor(Number(src.bestScore))) : 0;
    const cleared = Boolean(src.cleared);
    const highestStage = cleared
      ? TOTAL_STAGES
      : hasNumberField(src, 'stage')
        ? clamp(Math.floor(Number(src.stage)), 1, TOTAL_STAGES)
        : 1;
    const currentStage = hasNumberField(src, 'currentStage')
      ? clamp(Math.floor(Number(src.currentStage)), 1, TOTAL_STAGES)
      : highestStage;
    const stage = Math.max(highestStage, currentStage);
    const clearedCount = cleared
      ? TOTAL_STAGES
      : hasNumberField(src, 'clearedCount')
        ? clamp(Math.floor(Number(src.clearedCount)), 0, TOTAL_STAGES)
        : Math.max(0, highestStage - 1);
    const lastScore = hasNumberField(src, 'lastScore') ? Math.max(0, Math.floor(Number(src.lastScore))) : 0;
    const plays = hasNumberField(src, 'plays') ? Math.max(0, Math.floor(Number(src.plays))) : 0;
    const lastPlayed = parseLastPlayed(src.lastPlayed);
    const inProgress = Boolean(src.inProgress);

    return {
      bestScore,
      stage,
      currentStage,
      currentStageLabel: getDistrictLabel(currentStage),
      totalStages: TOTAL_STAGES,
      cleared,
      clearedCount,
      lastScore,
      plays,
      lastPlayed,
      inProgress,
    };
  }

  function createStorageAdapter() {
    if (typeof global.createGameStorage === 'function') {
      return global.createGameStorage({
        gameId: GAME_ID,
        key: SAVE_KEY,
        defaults: SAVE_DEFAULTS,
        normalize: normalizeSave,
      });
    }
    let cache = normalizeSave(null);
    return {
      load() {
        try {
          const raw = global.localStorage && global.localStorage.getItem(SAVE_KEY);
          cache = normalizeSave(raw ? JSON.parse(raw) : null);
        } catch (_) {
          cache = normalizeSave(null);
        }
        return Object.assign({}, cache);
      },
      save(data) {
        cache = normalizeSave(data);
        try {
          if (global.localStorage) global.localStorage.setItem(SAVE_KEY, JSON.stringify(cache));
        } catch (_) {}
        return Object.assign({}, cache);
      },
      saveThrottled(data) {
        return this.save(data);
      },
      hydrate() {
        return Promise.resolve(null);
      },
      attachLifecycleFlush() {
        return function () {};
      },
      flush(data) {
        return this.save(data || cache);
      },
      getLatest() {
        return Object.assign({}, cache);
      },
    };
  }

  function buildStageConfig(stageNum) {
    if (stageNum === 1) {
      return {
        id: 1,
        name: 'NEON ROCK ALLEY',
        subtitle: 'DISTRICT 01 // ROOFTOP DECK',
        theme: 'alley',
        length: 2520,
        bossArena: null,
        platforms: [
          { x: 480, y: 344, w: 230 },
          { x: 930, y: 332, w: 260 },
          { x: 1410, y: 342, w: 240 },
          { x: 1860, y: 326, w: 290 },
        ],
        crates: [
          { x: 232, y: GROUND_Y - 36, w: 46, h: 36, material: 'wood', hp: 115, drop: null },
          { x: 452, y: GROUND_Y - 36, w: 46, h: 36, material: 'wood', hp: 100, drop: 'shotgun' },
          { x: 750, y: GROUND_Y - 36, w: 50, h: 36, material: 'steel', hp: 260, drop: null },
          { x: 1020, y: 332 - 36, w: 44, h: 36, material: 'wood', hp: 90, drop: 'medkit' },
          { x: 1190, y: GROUND_Y - 36, w: 46, h: 36, material: 'wood', hp: 110, drop: 'smg' },
          { x: 1525, y: GROUND_Y - 36, w: 50, h: 36, material: 'steel', hp: 260, drop: null },
          { x: 1765, y: GROUND_Y - 36, w: 46, h: 36, material: 'wood', hp: 105, drop: 'medkit' },
          { x: 2040, y: GROUND_Y - 36, w: 50, h: 36, material: 'steel', hp: 280, drop: null },
        ],
        barrels: [
          { x: 650, y: GROUND_Y - 46 },
          { x: 1295, y: GROUND_Y - 46 },
          { x: 1935, y: 326 - 46 },
          { x: 2215, y: GROUND_Y - 46 },
        ],
        pickups: [
          { x: 398, y: GROUND_Y - 26, kind: 'shotgun' },
          { x: 1085, y: 332 - 26, kind: 'smg' },
          { x: 1650, y: GROUND_Y - 26, kind: 'medkit' },
          { x: 1980, y: 326 - 26, kind: 'shotgun' },
        ],
        enemies: [
          { type: 'punk', x: 565, y: GROUND_Y, mohawk: '#ff2a85', patrolMin: 515, patrolMax: 635 },
          { type: 'punk', x: 765, y: GROUND_Y, mohawk: '#00f0ff', patrolMin: 710, patrolMax: 845 },
          { type: 'sniper', x: 625, y: 344, mohawk: '#b8ff2b', patrolMin: 510, patrolMax: 685 },
          { type: 'bruiser', x: 1085, y: GROUND_Y, mohawk: '#ff6b2b', patrolMin: 980, patrolMax: 1170 },
          { type: 'punk', x: 1350, y: GROUND_Y, mohawk: '#ff2a85', patrolMin: 1245, patrolMax: 1445 },
          { type: 'sniper', x: 1520, y: 342, mohawk: '#c44dff', patrolMin: 1435, patrolMax: 1625 },
          { type: 'punk', x: 1690, y: GROUND_Y, mohawk: '#00f0ff', patrolMin: 1610, patrolMax: 1755 },
          { type: 'bruiser', x: 2010, y: 326, mohawk: '#ff2a85', patrolMin: 1890, patrolMax: 2110 },
          { type: 'captain', x: 2290, y: GROUND_Y, mohawk: '#ff1e56', patrolMin: 2140, patrolMax: 2390 },
        ],
        signs: [
          { x: 310, y: 188, w: 170, h: 66, text: 'ROCK', color: '#ff2540', style: 'rock' },
          { x: 790, y: 162, w: 182, h: 58, text: 'CYBER', color: '#00f0ff', style: 'neon' },
          { x: 1360, y: 176, w: 196, h: 60, text: 'BOUNTY', color: '#ff2a85', style: 'neon' },
          { x: 1960, y: 168, w: 176, h: 62, text: 'ROCK', color: '#ff3b4e', style: 'rock' },
        ],
      };
    }

    if (stageNum === 2) {
      return {
        id: 2,
        name: 'SUBWAY GRAFFITI',
        subtitle: 'DISTRICT 02 // UNDERGROUND LINE',
        theme: 'subway',
        length: 2720,
        bossArena: null,
        platforms: [
          { x: 540, y: 338, w: 260 },
          { x: 1090, y: 334, w: 270 },
          { x: 1650, y: 338, w: 260 },
          { x: 2140, y: 332, w: 260 },
        ],
        crates: [
          { x: 234, y: GROUND_Y - 36, w: 46, h: 36, material: 'wood', hp: 115, drop: null },
          { x: 475, y: GROUND_Y - 36, w: 46, h: 36, material: 'wood', hp: 105, drop: 'plasma' },
          { x: 830, y: GROUND_Y - 36, w: 50, h: 36, material: 'steel', hp: 280, drop: null },
          { x: 1185, y: GROUND_Y - 36, w: 46, h: 36, material: 'wood', hp: 105, drop: 'medkit' },
          { x: 1510, y: GROUND_Y - 36, w: 50, h: 36, material: 'steel', hp: 280, drop: null },
          { x: 1760, y: 338 - 36, w: 44, h: 36, material: 'wood', hp: 95, drop: 'shotgun' },
          { x: 1995, y: GROUND_Y - 36, w: 46, h: 36, material: 'wood', hp: 105, drop: 'plasma' },
          { x: 2290, y: GROUND_Y - 36, w: 50, h: 36, material: 'steel', hp: 300, drop: null },
        ],
        barrels: [
          { x: 670, y: GROUND_Y - 46 },
          { x: 1045, y: GROUND_Y - 46 },
          { x: 1615, y: GROUND_Y - 46 },
          { x: 2410, y: GROUND_Y - 46 },
        ],
        pickups: [
          { x: 375, y: GROUND_Y - 26, kind: 'plasma' },
          { x: 660, y: 338 - 26, kind: 'shotgun' },
          { x: 1220, y: 334 - 26, kind: 'medkit' },
          { x: 1850, y: GROUND_Y - 26, kind: 'smg' },
          { x: 2245, y: 332 - 26, kind: 'medkit' },
        ],
        enemies: [
          { type: 'punk', x: 540, y: GROUND_Y, mohawk: '#ff2a85', patrolMin: 495, patrolMax: 625 },
          { type: 'riot', x: 745, y: GROUND_Y, mohawk: '#00f0ff', patrolMin: 675, patrolMax: 815 },
          { type: 'sniper', x: 685, y: 338, mohawk: '#ffbe2e', patrolMin: 565, patrolMax: 775 },
          { type: 'bruiser', x: 1000, y: GROUND_Y, mohawk: '#ff4f9a', patrolMin: 910, patrolMax: 1110 },
          { type: 'riot', x: 1345, y: GROUND_Y, mohawk: '#7ef9ff', patrolMin: 1255, patrolMax: 1455 },
          { type: 'punk', x: 1205, y: 334, mohawk: '#c44dff', patrolMin: 1115, patrolMax: 1330 },
          { type: 'punk', x: 1680, y: GROUND_Y, mohawk: '#b8ff2b', patrolMin: 1585, patrolMax: 1790 },
          { type: 'riot', x: 1920, y: GROUND_Y, mohawk: '#ff2a85', patrolMin: 1825, patrolMax: 1985 },
          { type: 'sniper', x: 2260, y: 332, mohawk: '#00f0ff', patrolMin: 2165, patrolMax: 2375 },
          { type: 'captain', x: 2490, y: GROUND_Y, mohawk: '#00f0ff', patrolMin: 2350, patrolMax: 2610 },
        ],
        signs: [
          { x: 300, y: 176, w: 186, h: 52, text: 'METRO 02', color: '#1fd1b8', style: 'subway' },
          { x: 1010, y: 176, w: 196, h: 52, text: 'BEWARE', color: '#ff2a85', style: 'subway' },
          { x: 1790, y: 176, w: 196, h: 52, text: 'BOUNTY', color: '#00f0ff', style: 'subway' },
        ],
      };
    }

    // Stage 3: Skybridge Bounty Penthouse + Armored Mech-Enforcer Boss Arena
    return {
      id: 3,
      name: 'SKYBRIDGE PENTHOUSE',
      subtitle: 'DISTRICT 03 // MECH-ENFORCER BOUNTY',
      theme: 'penthouse',
      length: 2280,
      bossArena: {
        triggerX: 1365,
        lockLeft: 1320,
        lockRight: 2255,
      },
      platforms: [
        { x: 430, y: 338, w: 240 },
        { x: 870, y: 332, w: 250 },
        // Multi-tier Penthouse Boss Arena Catwalks
        { x: 1410, y: 334, w: 225 },
        { x: 1955, y: 334, w: 225 },
        { x: 1690, y: 246, w: 210 },
      ],
      crates: [
        { x: 234, y: GROUND_Y - 36, w: 50, h: 36, material: 'steel', hp: 280, drop: null },
        { x: 520, y: GROUND_Y - 36, w: 46, h: 36, material: 'wood', hp: 110, drop: 'plasma' },
        { x: 820, y: GROUND_Y - 36, w: 50, h: 36, material: 'steel', hp: 280, drop: null },
        { x: 1165, y: GROUND_Y - 36, w: 46, h: 36, material: 'wood', hp: 110, drop: 'medkit' },
        // Arena tactical cover crates
        { x: 1465, y: GROUND_Y - 36, w: 50, h: 36, material: 'steel', hp: 240, drop: null },
        { x: 1675, y: GROUND_Y - 36, w: 46, h: 36, material: 'wood', hp: 120, drop: 'plasma' },
        { x: 1895, y: GROUND_Y - 36, w: 50, h: 36, material: 'steel', hp: 240, drop: null },
        { x: 2095, y: GROUND_Y - 36, w: 46, h: 36, material: 'wood', hp: 120, drop: 'shotgun' },
      ],
      barrels: [
        { x: 650, y: GROUND_Y - 46 },
        { x: 1055, y: GROUND_Y - 46 },
        { x: 1585, y: GROUND_Y - 46 },
        { x: 2010, y: GROUND_Y - 46 },
      ],
      pickups: [
        { x: 350, y: GROUND_Y - 26, kind: 'plasma' },
        { x: 965, y: 332 - 26, kind: 'shotgun' },
        { x: 1275, y: GROUND_Y - 26, kind: 'medkit' },
        { x: 1795, y: 246 - 26, kind: 'plasma' },
      ],
      enemies: [
        { type: 'punk', x: 585, y: GROUND_Y, mohawk: '#ff2a85', patrolMin: 530, patrolMax: 670 },
        { type: 'riot', x: 745, y: GROUND_Y, mohawk: '#00f0ff', patrolMin: 685, patrolMax: 810 },
        { type: 'sniper', x: 545, y: 338, mohawk: '#ffbe2e', patrolMin: 455, patrolMax: 640 },
        { type: 'bruiser', x: 980, y: GROUND_Y, mohawk: '#ff4f9a', patrolMin: 890, patrolMax: 1070 },
        { type: 'riot', x: 1190, y: GROUND_Y, mohawk: '#7ef9ff', patrolMin: 1105, patrolMax: 1265 },
      ],
      signs: [
        { x: 290, y: 156, w: 206, h: 60, text: 'SKYBRIDGE', color: '#00f0ff', style: 'neon' },
        { x: 860, y: 150, w: 196, h: 62, text: 'CYBER', color: '#ff2a85', style: 'rock' },
        { x: 1685, y: 126, w: 230, h: 66, text: 'BOUNTY', color: '#ff2540', style: 'rock' },
      ],
    };
  }

  class HuntdownEngine {
    constructor(audio, callbacks) {
      this.audio = audio;
      this.callbacks = callbacks || {};
      this.storage = createStorageAdapter();
      this.save = this.storage.load();

      this.mode = 'start'; // start | playing | paused | stage_clear | gameover | victory
      this.stage = this.save.currentStage || 1;
      this.stageCfg = buildStageConfig(this.stage);
      this.score = 0;
      this.kills = 0;
      this.elapsed = 0;
      this.hitstop = 0;
      this.shakeTime = 0;
      this.shakeMag = 0;
      this.flashAlpha = 0;
      this.flashColor = '#ffffff';
      this.cameraX = 0;
      this.cameraMinX = 0;
      this.viewW = 960;
      this.viewH = 540;
      this.nextId = 1;

      this.input = {
        left: false,
        right: false,
        down: false,
        jump: false,
        fire: false,
        special: false,
        jumpBuffered: 0,
        specialPressed: false,
      };

      this.rain = [];
      this.initRain();
      this.loadStage(this.save.currentStage || 1, true);
    }

    initRain() {
      this.rain = [];
      for (let i = 0; i < 115; i++) {
        this.rain.push({
          x: Math.random() * 1280,
          y: Math.random() * 620,
          len: 14 + Math.random() * 18,
          speed: 440 + Math.random() * 260,
          tint: i % 5 === 0 ? '#ff2a85' : i % 3 === 0 ? '#7ef9ff' : '#00d8ff',
          alpha: 0.24 + Math.random() * 0.42,
        });
      }
    }

    createPlayer() {
      return {
        x: 182,
        y: GROUND_Y - PLAYER_STAND_H,
        w: PLAYER_W,
        h: PLAYER_STAND_H,
        vx: 0,
        vy: 0,
        facing: 1,
        onGround: true,
        coyoteTime: 0,
        dropTimer: 0,
        hp: 100,
        maxHp: 100,
        crouching: false,
        inCover: false,
        coverCrateId: null,
        peekTimer: 0,
        fireCd: 0,
        muzzleTimer: 0,
        recoil: 0,
        invulnTimer: 0,
        hitFlash: 0,
        dashTimer: 0,
        dashDir: 1,
        specialCd: 0,
        specialMaxCd: 1.5,
        animTime: 0,
        weaponId: 'blaster',
        ammo: Infinity,
        afterimages: [],
      };
    }

    loadStage(stageNum, resetRun) {
      this.stage = clamp(stageNum, 1, 3);
      this.stageCfg = buildStageConfig(this.stage);
      if (resetRun) {
        this.score = 0;
        this.kills = 0;
        this.elapsed = 0;
      }

      const prevPlayer = !resetRun && this.player ? this.player : null;
      this.player = this.createPlayer();
      if (prevPlayer) {
        this.player.hp = Math.min(100, Math.max(65, prevPlayer.hp + 30));
        this.player.weaponId = prevPlayer.weaponId;
        this.player.ammo = prevPlayer.ammo;
      }

      this.platforms = this.stageCfg.platforms.map((p) => ({
        x: p.x,
        y: p.y,
        w: p.w,
        h: 14,
      }));

      this.crates = this.stageCfg.crates.map((c) => ({
        id: this.nextId++,
        x: c.x,
        y: c.y,
        w: c.w,
        h: c.h,
        material: c.material,
        hp: c.hp,
        maxHp: c.hp,
        hitFlash: 0,
        drop: c.drop || null,
      }));

      this.barrels = this.stageCfg.barrels.map((b) => ({
        id: this.nextId++,
        x: b.x,
        y: b.y,
        w: 28,
        h: 46,
        hp: 38,
        maxHp: 38,
        hitFlash: 0,
        exploded: false,
      }));

      this.pickups = this.stageCfg.pickups.map((p) => ({
        id: this.nextId++,
        x: p.x,
        y: p.y,
        w: 26,
        h: 20,
        kind: p.kind,
        bobPhase: Math.random() * Math.PI * 2,
        collected: false,
      }));

      this.enemies = this.stageCfg.enemies.map((e) => this.makeEnemy(e));
      this.boss = null;
      this.bossTriggered = false;
      this.bossSupplyTimer = 7.5;
      this.arenaLocked = false;
      this.exitOpen = false;
      this.exitX = this.stageCfg.length - 108;

      this.bullets = [];
      this.axes = [];
      this.shockwaves = [];
      this.particles = [];
      this.casings = [];
      this.popups = [];
      this.explosions = [];

      this.cameraMinX = 0;
      this.cameraX = 0;
      this.hitstop = 0;
      this.shakeTime = 0;
      this.flashAlpha = 0;

      // Seed frame-1 atmospheric neon sparks on Stage 1 cover crate so initial capture bursts with life
      if (this.stage === 1) {
        this.spawnSparks(278, GROUND_Y - 22, '#ffbe2e', 8, -1);
        this.bullets.push({
          id: this.nextId++,
          fromPlayer: false,
          x: 492,
          y: GROUND_Y - 22,
          vx: -460,
          vy: 0,
          damage: 12,
          color: '#ff9f1c',
          coreColor: '#fff8d6',
          len: 20,
          life: 0.45,
          decorative: true,
        });
      }

      this.laserSight = this.computeLaserSight();
      this.emitHud();
    }

    makeEnemy(def) {
      const stats = {
        punk: { hp: 52, w: 28, h: 52, speed: 92, fireCd: 1.35, score: 150, burst: 2, damage: 11, label: 'MOHAWK PUNK' },
        sniper: { hp: 46, w: 26, h: 50, speed: 54, fireCd: 1.75, score: 200, burst: 1, damage: 15, label: 'ROOFTOP SNIPER' },
        bruiser: { hp: 96, w: 32, h: 56, speed: 78, fireCd: 1.55, score: 260, burst: 3, damage: 12, label: 'ALLEY BRUISER' },
        riot: { hp: 115, w: 32, h: 56, speed: 68, fireCd: 1.5, score: 320, burst: 2, damage: 13, shield: true, label: 'RIOT SHIELD' },
        captain: { hp: 220, w: 36, h: 60, speed: 88, fireCd: 1.15, score: 600, burst: 4, damage: 13, label: 'DISTRICT CAPTAIN' },
      }[def.type] || { hp: 52, w: 28, h: 52, speed: 85, fireCd: 1.4, score: 150, burst: 2, damage: 11, label: 'PUNK' };

      return {
        id: this.nextId++,
        type: def.type,
        label: stats.label,
        x: def.x,
        y: def.y - stats.h,
        w: stats.w,
        h: stats.h,
        vx: 0,
        vy: 0,
        facing: -1,
        hp: stats.hp,
        maxHp: stats.hp,
        speed: stats.speed,
        fireCd: 0.75 + Math.random() * 0.65,
        baseFireCd: stats.fireCd,
        burstLeft: 0,
        burstGap: 0,
        burstCount: stats.burst,
        damage: stats.damage,
        score: stats.score,
        mohawk: def.mohawk || '#ff2a85',
        patrolMin: def.patrolMin,
        patrolMax: def.patrolMax,
        hasShield: Boolean(stats.shield),
        shieldBroken: false,
        staggerTimer: 0,
        hitFlash: 0,
        muzzleTimer: 0,
        animTime: Math.random() * 4,
        dead: false,
      };
    }

    spawnBoss() {
      this.bossTriggered = true;
      this.arenaLocked = true;
      this.cameraMinX = this.stageCfg.bossArena.lockLeft;
      this.boss = {
        name: 'IRON WARDEN MK-IX',
        x: 2050,
        y: 120,
        w: 74,
        h: 96,
        vx: 0,
        vy: 0,
        facing: -1,
        onGround: false,
        hp: 950,
        maxHp: 950,
        phase: 1,
        state: 'intro_drop', // intro_drop | patrol | telegraph | burst | jump_rise | jump_slam | recover
        stateTimer: 1.1,
        aimAngle: Math.PI,
        burstRemaining: 0,
        burstTick: 0,
        hitFlash: 0,
        muzzleTimer: 0,
        animTime: 0,
        active: true,
        dead: false,
      };
      this.emitToast('WARNING // ARMORED MECH-ENFORCER DEPLOYED');
      this.audio.playBossTelegraph();
      this.addShake(0.45, 7);
    }

    startRun(startDistrict) {
      this.audio.unlock();
      if (this.mode === 'paused' && (startDistrict === undefined || startDistrict === null)) {
        this.mode = 'playing';
        this.audio.setMusicActive(true);
        this.emitModeChange();
        this.emitHud();
        return;
      }
      const targetDistrict =
        typeof startDistrict === 'number' && Number.isFinite(startDistrict)
          ? clamp(Math.floor(startDistrict), 1, TOTAL_STAGES)
          : clamp(Math.floor(this.save.currentStage || 1), 1, TOTAL_STAGES);
      this.loadStage(targetDistrict, true);
      this.save = normalizeSave({
        ...this.save,
        stage: Math.max(this.save.stage, targetDistrict),
        currentStage: targetDistrict,
        plays: (this.save.plays || 0) + 1,
        lastScore: 0,
        lastPlayed: Date.now(),
        inProgress: true,
      });
      this.storage.save(this.save);
      this.mode = 'playing';
      this.audio.setMusicActive(true);
      this.emitModeChange();
      this.emitToast('DISTRICT 0' + this.stage + ' // ' + this.stageCfg.name);
      this.emitHud();
    }

    nextStage() {
      this.audio.unlock();
      if (this.stage < TOTAL_STAGES) {
        const nextDistrict = this.stage + 1;
        this.loadStage(nextDistrict, false);
        this.save = normalizeSave({
          ...this.save,
          bestScore: Math.max(this.save.bestScore, this.score),
          stage: Math.max(this.save.stage, nextDistrict),
          currentStage: nextDistrict,
          lastScore: this.score,
          lastPlayed: Date.now(),
          inProgress: true,
        });
        this.storage.save(this.save);
        this.mode = 'playing';
        this.audio.setMusicActive(true);
        this.emitModeChange();
        this.emitToast('DISTRICT 0' + this.stage + ' // ' + this.stageCfg.name);
        this.emitHud();
      }
    }

    resetToTitle() {
      if (this.mode === 'playing' || this.mode === 'paused') {
        this.flushSave();
      }
      this.audio.setMusicActive(false);
      this.loadStage(this.save.currentStage || 1, true);
      this.mode = 'start';
      this.emitModeChange();
      this.emitHud();
    }

    restartRun(startDistrict) {
      this.audio.unlock();
      const targetDistrict =
        typeof startDistrict === 'number' && Number.isFinite(startDistrict)
          ? clamp(Math.floor(startDistrict), 1, TOTAL_STAGES)
          : this.mode === 'victory'
            ? 1
            : clamp(this.stage || this.save.currentStage || 1, 1, TOTAL_STAGES);
      this.loadStage(targetDistrict, true);
      this.save = normalizeSave({
        ...this.save,
        stage: Math.max(this.save.stage, targetDistrict),
        currentStage: targetDistrict,
        plays: (this.save.plays || 0) + 1,
        lastScore: 0,
        lastPlayed: Date.now(),
        inProgress: true,
      });
      this.storage.save(this.save);
      this.mode = 'playing';
      this.audio.setMusicActive(true);
      this.emitModeChange();
      this.emitToast('CONTRACT REBOOTED // ' + this.stageCfg.name);
      this.emitHud();
    }

    togglePause() {
      if (this.mode === 'playing') {
        this.mode = 'paused';
        this.audio.setMusicActive(false);
        this.flushSave();
        this.emitModeChange();
      } else if (this.mode === 'paused') {
        this.mode = 'playing';
        this.audio.setMusicActive(true);
        this.emitModeChange();
      }
    }

    setInput(action, active) {
      if (action === 'jump' && active && !this.input.jump) {
        this.input.jumpBuffered = 0.13;
      }
      if (action === 'special' && active && !this.input.special) {
        this.input.specialPressed = true;
      }
      if (action in this.input) {
        this.input[action] = Boolean(active);
      }
    }

    clearInputs() {
      this.input.left = false;
      this.input.right = false;
      this.input.down = false;
      this.input.jump = false;
      this.input.fire = false;
      this.input.special = false;
      this.input.jumpBuffered = 0;
      this.input.specialPressed = false;
    }

    setViewportSize(viewW, viewH) {
      this.viewW = viewW;
      this.viewH = viewH;
    }

    addShake(time, mag) {
      this.shakeTime = Math.max(this.shakeTime, time);
      this.shakeMag = Math.max(this.shakeMag, mag);
    }

    addFlash(color, alpha) {
      this.flashColor = color;
      this.flashAlpha = Math.max(this.flashAlpha, alpha);
    }

    addScore(pts) {
      this.score += pts;
      const beatBest = this.score > this.save.bestScore;
      this.save = normalizeSave({
        ...this.save,
        bestScore: Math.max(this.save.bestScore, this.score),
        stage: Math.max(this.save.stage, this.stage),
        currentStage: this.stage,
        lastScore: this.score,
        lastPlayed: Date.now(),
        inProgress: this.mode === 'playing' || this.mode === 'paused' || this.mode === 'stage_clear',
      });
      if (beatBest) {
        this.storage.save(this.save);
      } else {
        this.storage.saveThrottled(this.save, 2500);
      }
    }

    getFlushPayload() {
      if (this.mode === 'start') {
        if (!this.save.plays && !this.save.bestScore && this.save.currentStage === 1 && !this.save.cleared && !this.save.inProgress) {
          return null;
        }
        return this.save;
      }
      if (this.mode === 'playing' || this.mode === 'paused') {
        this.save = normalizeSave({
          ...this.save,
          bestScore: Math.max(this.save.bestScore, this.score),
          stage: Math.max(this.save.stage, this.stage),
          currentStage: this.stage,
          lastScore: this.score,
          lastPlayed: Date.now(),
          inProgress: true,
        });
      }
      return this.save;
    }

    flushSave() {
      const payload = this.getFlushPayload();
      if (!payload) {
        return this.save;
      }
      this.save = this.storage.save(payload);
      return this.save;
    }

    applyRecoveredSave(recovered) {
      this.save = normalizeSave(recovered);
      if (this.mode === 'start') {
        this.loadStage(this.save.currentStage || 1, true);
      }
      this.emitModeChange();
      this.emitHud();
    }

    persistProgress(cleared, opts) {
      const extra = opts || {};
      const nextStageVal =
        typeof extra.currentStage === 'number'
          ? clamp(Math.floor(extra.currentStage), 1, TOTAL_STAGES)
          : this.stage;
      const reachedStage = Math.max(
        this.save.stage,
        this.stage,
        nextStageVal,
        cleared ? TOTAL_STAGES : 1
      );
      const nextClearedCount = cleared
        ? TOTAL_STAGES
        : Math.max(
            this.save.clearedCount || 0,
            typeof extra.clearedCount === 'number' ? Math.floor(extra.clearedCount) : 0
          );
      this.save = normalizeSave({
        ...this.save,
        bestScore: Math.max(this.save.bestScore, this.score),
        stage: reachedStage,
        currentStage: nextStageVal,
        cleared: Boolean(this.save.cleared || cleared),
        clearedCount: nextClearedCount,
        lastScore: this.score,
        lastPlayed: Date.now(),
        inProgress: typeof extra.inProgress === 'boolean' ? extra.inProgress : this.save.inProgress,
      });
      this.storage.save(this.save);
    }

    emitHud() {
      if (this.callbacks.onHudUpdate) this.callbacks.onHudUpdate(this.getState());
    }

    emitModeChange() {
      if (this.callbacks.onModeChange) this.callbacks.onModeChange(this.mode, this.getState());
    }

    emitToast(msg) {
      if (this.callbacks.onToast) this.callbacks.onToast(msg);
    }

    getRemainingBounties() {
      let alive = 0;
      for (let i = 0; i < this.enemies.length; i++) {
        if (!this.enemies[i].dead) alive++;
      }
      if (this.stage === 3) {
        if (!this.bossTriggered || (this.boss && !this.boss.dead)) {
          alive += 1;
        }
      }
      return alive;
    }

    getState() {
      const w = WEAPONS[this.player.weaponId] || WEAPONS.blaster;
      return {
        mode: this.mode,
        score: this.score,
        bestScore: this.save.bestScore,
        stage: this.stage,
        stageName: this.stageCfg.name,
        highestStage: this.save.stage,
        currentStage: this.save.currentStage,
        currentStageLabel: this.save.currentStageLabel,
        totalStages: TOTAL_STAGES,
        cleared: this.save.cleared,
        clearedCount: this.save.clearedCount,
        lastScore: this.save.lastScore,
        plays: this.save.plays,
        lastPlayed: this.save.lastPlayed,
        inProgress: this.save.inProgress,
        hp: Math.max(0, Math.ceil(this.player.hp)),
        maxHp: this.player.maxHp,
        kills: this.kills,
        bountiesLeft: this.getRemainingBounties(),
        weapon: {
          id: w.id,
          name: w.name,
          ammo: Number.isFinite(this.player.ammo) ? this.player.ammo : 'INF',
          maxAmmo: Number.isFinite(w.maxAmmo) ? w.maxAmmo : 'INF',
        },
        inCover: this.player.inCover,
        crouching: this.player.crouching,
        specialReady: this.player.specialCd <= 0.01,
        specialProgress: clamp(1 - this.player.specialCd / this.player.specialMaxCd, 0, 1),
        player: {
          x: Math.round(this.player.x),
          y: Math.round(this.player.y),
          vx: Math.round(this.player.vx),
          vy: Math.round(this.player.vy),
          facing: this.player.facing,
          dashing: this.player.dashTimer > 0,
          invulnTimer: Number(this.player.invulnTimer.toFixed(2)),
        },
        boss: this.boss
          ? {
              name: this.boss.name,
              hp: Math.max(0, Math.ceil(this.boss.hp)),
              maxHp: this.boss.maxHp,
              phase: this.boss.phase,
              active: this.boss.active && !this.boss.dead,
            }
          : null,
        muted: this.audio.isMuted(),
        elapsed: Number(this.elapsed.toFixed(2)),
      };
    }

    update(dt) {
      const clampedDt = Math.min(dt, 0.05);
      this.updateRain(clampedDt);

      // Animate idle atmospheric backdrop behind Start overlay
      if (this.mode !== 'playing') {
        this.player.animTime += clampedDt;
        for (let i = 0; i < this.pickups.length; i++) {
          this.pickups[i].bobPhase += clampedDt * 3.4;
        }
        this.laserSight = this.computeLaserSight();
        return;
      }

      this.elapsed += clampedDt;

      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - clampedDt);
      }
      if (this.flashAlpha > 0) {
        this.flashAlpha = Math.max(0, this.flashAlpha - clampedDt * 2.8);
      }
      if (this.hitstop > 0) {
        this.hitstop = Math.max(0, this.hitstop - clampedDt);
        this.updateParticles(clampedDt * 0.25);
        return;
      }

      this.updatePlayer(clampedDt);
      this.updateCamera(clampedDt);
      this.updateEnemies(clampedDt);
      this.updateBoss(clampedDt);
      this.updateBullets(clampedDt);
      this.updateAxes(clampedDt);
      this.updateShockwaves(clampedDt);
      this.updatePickups(clampedDt);
      this.updateParticles(clampedDt);
      this.updateCasings(clampedDt);
      this.updatePopups(clampedDt);
      this.updateExplosions(clampedDt);

      // Decay crate/barrel flash timers
      for (let i = 0; i < this.crates.length; i++) {
        if (this.crates[i].hitFlash > 0) this.crates[i].hitFlash = Math.max(0, this.crates[i].hitFlash - clampedDt);
      }
      for (let i = 0; i < this.barrels.length; i++) {
        if (this.barrels[i].hitFlash > 0) this.barrels[i].hitFlash = Math.max(0, this.barrels[i].hitFlash - clampedDt);
      }

      this.checkStageProgression();
      this.laserSight = this.computeLaserSight();
      this.emitHud();
    }

    updateRain(dt) {
      for (let i = 0; i < this.rain.length; i++) {
        const drop = this.rain[i];
        drop.x -= drop.speed * 0.22 * dt;
        drop.y += drop.speed * dt;
        if (drop.y > 560) {
          drop.y = -20 - Math.random() * 80;
          drop.x = Math.random() * 1340;
        }
        if (drop.x < -40) drop.x += 1360;
      }
    }

    updatePlayer(dt) {
      const p = this.player;
      p.animTime += dt;
      if (p.fireCd > 0) p.fireCd = Math.max(0, p.fireCd - dt);
      if (p.muzzleTimer > 0) p.muzzleTimer = Math.max(0, p.muzzleTimer - dt);
      if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 16);
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
      if (p.specialCd > 0) p.specialCd = Math.max(0, p.specialCd - dt);
      if (p.peekTimer > 0) p.peekTimer = Math.max(0, p.peekTimer - dt);
      if (p.dropTimer > 0) p.dropTimer = Math.max(0, p.dropTimer - dt);
      if (this.input.jumpBuffered > 0) this.input.jumpBuffered = Math.max(0, this.input.jumpBuffered - dt);

      // Update dash ghost trails
      for (let i = p.afterimages.length - 1; i >= 0; i--) {
        p.afterimages[i].alpha -= dt * 4.5;
        if (p.afterimages[i].alpha <= 0) p.afterimages.splice(i, 1);
      }

      // Trigger Dash-Roll / Cyber-Axe Special
      if (this.input.specialPressed) {
        this.input.specialPressed = false;
        if (p.specialCd <= 0) {
          this.triggerSpecial();
        }
      }

      const moveAxis = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
      if (moveAxis !== 0 && p.dashTimer <= 0) {
        p.facing = moveAxis;
      }

      // Crouching & Cover Stance
      const wantCrouch = this.input.down && p.onGround && p.dashTimer <= 0;
      const oldBottom = p.y + p.h;
      p.crouching = wantCrouch;
      p.h = wantCrouch ? PLAYER_CROUCH_H : PLAYER_STAND_H;
      p.y = oldBottom - p.h;

      // Detect nearby cover crate when crouching
      p.inCover = false;
      p.coverCrateId = null;
      if (p.crouching) {
        const pCx = p.x + p.w * 0.5;
        const pBot = p.y + p.h;
        for (let i = 0; i < this.crates.length; i++) {
          const c = this.crates[i];
          if (c.hp <= 0) continue;
          const cBot = c.y + c.h;
          if (Math.abs(cBot - pBot) > 14) continue;
          if (pCx >= c.x - 32 && pCx <= c.x + c.w + 32) {
            p.inCover = true;
            p.coverCrateId = c.id;
            break;
          }
        }
      }

      // Horizontal Movement
      if (p.dashTimer > 0) {
        p.dashTimer = Math.max(0, p.dashTimer - dt);
        p.vx = p.dashDir * 520;
        if (Math.random() < 0.65) {
          p.afterimages.push({ x: p.x, y: p.y, h: p.h, facing: p.facing, alpha: 0.65 });
        }
      } else {
        const maxSpeed = p.crouching ? 115 : 272;
        const targetVx = moveAxis * maxSpeed;
        const accel = p.onGround ? 2400 : 1550;
        if (p.vx < targetVx) {
          p.vx = Math.min(targetVx, p.vx + accel * dt);
        } else if (p.vx > targetVx) {
          p.vx = Math.max(targetVx, p.vx - accel * dt);
        }
      }

      // Jump / Platform Drop
      if (p.onGround) {
        p.coyoteTime = 0.1;
      } else {
        p.coyoteTime = Math.max(0, p.coyoteTime - dt);
      }

      if (this.input.jumpBuffered > 0 && p.coyoteTime > 0 && p.dashTimer <= 0) {
        if (this.input.down && p.y + p.h < GROUND_Y - 4) {
          // Drop cleanly through elevated catwalk
          p.dropTimer = 0.24;
          p.onGround = false;
          p.coyoteTime = 0;
          p.vy = 110;
        } else {
          p.vy = -610;
          p.onGround = false;
          p.coyoteTime = 0;
          p.crouching = false;
          p.inCover = false;
          p.h = PLAYER_STAND_H;
          this.audio.playJump();
          this.spawnSparks(p.x + p.w * 0.5, p.y + p.h, '#00f0ff', 5, 0);
        }
        this.input.jumpBuffered = 0;
      }

      // Variable jump release cut
      if (!this.input.jump && p.vy < -230) {
        p.vy *= 0.85;
      }

      // Apply gravity & integrate
      const prevBottom = p.y + p.h;
      p.vy += GRAVITY * dt;
      if (p.vy > 880) p.vy = 880;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Arena & World horizontal clamps
      const leftBound = this.arenaLocked ? this.stageCfg.bossArena.lockLeft + 12 : Math.max(18, this.cameraMinX + 8);
      const rightBound = this.arenaLocked
        ? this.stageCfg.bossArena.lockRight - p.w - 12
        : this.stageCfg.length - p.w - 18;
      p.x = clamp(p.x, leftBound, rightBound);

      // Platform & Ground landing
      p.onGround = false;
      const newBottom = p.y + p.h;
      if (p.vy >= 0 && p.dropTimer <= 0) {
        for (let i = 0; i < this.platforms.length; i++) {
          const pl = this.platforms[i];
          if (p.x + p.w - 4 > pl.x && p.x + 4 < pl.x + pl.w) {
            if (prevBottom <= pl.y + 8 && newBottom >= pl.y) {
              p.y = pl.y - p.h;
              p.vy = 0;
              p.onGround = true;
              break;
            }
          }
        }
      }

      if (!p.onGround && p.y + p.h >= GROUND_Y) {
        p.y = GROUND_Y - p.h;
        p.vy = 0;
        p.onGround = true;
      }

      if (p.onGround && Math.abs(p.vx) > 150 && Math.random() < 0.25 && this.particles.length < this.getMaxParticles()) {
        this.particles.push({
          x: p.x + p.w * 0.5 - p.facing * 6,
          y: p.y + p.h - 2,
          vx: -p.facing * (30 + Math.random() * 55),
          vy: -45 - Math.random() * 55,
          life: 0.24,
          maxLife: 0.24,
          size: 2.5,
          color: '#7ef9ff',
          gravity: 340,
        });
      }

      // Laser-Sighted Weapon Fire
      if (this.input.fire && p.fireCd <= 0 && p.dashTimer <= 0) {
        this.firePlayerWeapon();
      }
    }

    triggerSpecial() {
      const p = this.player;
      p.specialCd = p.specialMaxCd;
      const moving = this.input.left || this.input.right;
      if (moving) {
        p.dashTimer = 0.24;
        p.dashDir = this.input.right ? 1 : -1;
        p.facing = p.dashDir;
        p.invulnTimer = Math.max(p.invulnTimer, 0.34);
        this.audio.playDash();
        this.spawnSparks(p.x + p.w * 0.5, p.y + p.h * 0.65, '#00f0ff', 10, -p.dashDir);
      }

      // Always hurl the iconic Neon Cyber-Throwing Axe!
      this.audio.playAxeThrow();
      const muzzle = this.getPlayerMuzzle();
      this.axes.push({
        id: this.nextId++,
        x: muzzle.x,
        y: muzzle.y - 4,
        vx: p.facing * 510,
        vy: -155,
        angle: 0,
        facing: p.facing,
        damage: 78,
        life: 1.25,
        hitIds: {},
      });
    }

    getPlayerMuzzle() {
      const p = this.player;
      const peeking = p.inCover && p.peekTimer > 0;
      const muzzleY = p.crouching ? (peeking ? p.y - 10 : p.y + 10) : p.y + 15;
      const muzzleX = p.facing > 0 ? p.x + p.w + 10 : p.x - 10;
      return { x: muzzleX, y: muzzleY };
    }

    firePlayerWeapon() {
      const p = this.player;
      const w = WEAPONS[p.weaponId] || WEAPONS.blaster;
      if (p.inCover) {
        p.peekTimer = 0.24;
      }
      const muzzle = this.getPlayerMuzzle();
      p.fireCd = w.fireRate;
      p.muzzleTimer = 0.065;
      p.recoil = w.id === 'shotgun' ? 6 : 3;

      // Play procedural weapon SFX
      if (w.sfx === 'shotgun') this.audio.playShotgun();
      else if (w.sfx === 'plasma') this.audio.playPlasma();
      else if (w.sfx === 'smg') this.audio.playSmg();
      else this.audio.playBlaster();

      for (let i = 0; i < w.pellets; i++) {
        const spreadOffset =
          w.pellets > 1
            ? ((i / (w.pellets - 1)) - 0.5) * w.spread * 2 + (Math.random() - 0.5) * 0.04
            : (Math.random() - 0.5) * w.spread * 2;
        const baseAngle = p.facing > 0 ? 0 : Math.PI;
        const angle = baseAngle + spreadOffset;
        this.bullets.push({
          id: this.nextId++,
          fromPlayer: true,
          weaponId: w.id,
          x: muzzle.x,
          y: muzzle.y,
          vx: Math.cos(angle) * w.speed,
          vy: Math.sin(angle) * w.speed,
          damage: w.damage,
          shieldPierce: w.shieldPierce,
          color: w.color,
          coreColor: w.coreColor,
          len: w.id === 'plasma' ? 26 : w.id === 'shotgun' ? 14 : 18,
          life: 0.72,
          ignoreCrateId: p.inCover ? p.coverCrateId : this.findAdjacentCoverCrateId(),
        });
      }

      // Eject brass shell casing (or cyan plasma vent spark)
      if (w.id !== 'plasma') {
        this.casings.push({
          x: muzzle.x - p.facing * 12,
          y: muzzle.y - 2,
          vx: -p.facing * (70 + Math.random() * 65),
          vy: -140 - Math.random() * 80,
          angle: Math.random() * Math.PI,
          vAngle: (Math.random() > 0.5 ? 1 : -1) * (12 + Math.random() * 10),
          color: w.id === 'shotgun' ? '#ff3b4e' : '#ffcf4d',
          life: 1.5,
          bounced: false,
        });
      }

      if (w.id === 'shotgun') {
        this.addShake(0.11, 4.5);
      }

      // Consume special weapon ammo
      if (Number.isFinite(p.ammo)) {
        p.ammo -= 1;
        if (p.ammo <= 0) {
          p.weaponId = 'blaster';
          p.ammo = Infinity;
          this.audio.playReload();
          this.spawnPopup(p.x + p.w * 0.5, p.y - 10, 'SIDEARM RELOAD', '#00f0ff');
        }
      }
    }

    findAdjacentCoverCrateId() {
      const p = this.player;
      const pCx = p.x + p.w * 0.5;
      const pBot = p.y + p.h;
      for (let i = 0; i < this.crates.length; i++) {
        const c = this.crates[i];
        if (c.hp <= 0) continue;
        if (Math.abs(c.y + c.h - pBot) > 14) continue;
        if (pCx >= c.x - 28 && pCx <= c.x + c.w + 28) {
          return c.id;
        }
      }
      return null;
    }

    computeLaserSight() {
      const p = this.player;
      const w = WEAPONS[p.weaponId] || WEAPONS.blaster;
      const muzzle = this.getPlayerMuzzle();
      const maxRange = 460;
      const dir = p.facing;
      let bestDist = maxRange;
      let hitTarget = false;
      const ignoreCrate = p.inCover ? p.coverCrateId : this.findAdjacentCoverCrateId();

      const testRect = (rx, ry, rw, rh, isTarget) => {
        if (muzzle.y < ry || muzzle.y > ry + rh) return;
        const dist = dir > 0 ? rx - muzzle.x : muzzle.x - (rx + rw);
        if (dist >= 4 && dist < bestDist) {
          bestDist = dist;
          hitTarget = isTarget;
        }
      };

      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.dead) testRect(e.x, e.y, e.w, e.h, true);
      }
      if (this.boss && !this.boss.dead) {
        testRect(this.boss.x, this.boss.y, this.boss.w, this.boss.h, true);
      }
      for (let i = 0; i < this.barrels.length; i++) {
        const b = this.barrels[i];
        if (!b.exploded) testRect(b.x, b.y, b.w, b.h, true);
      }
      for (let i = 0; i < this.crates.length; i++) {
        const c = this.crates[i];
        if (c.hp > 0 && c.id !== ignoreCrate) testRect(c.x, c.y, c.w, c.h, false);
      }

      return {
        x1: muzzle.x,
        y1: muzzle.y,
        x2: muzzle.x + dir * bestDist,
        y2: muzzle.y,
        hitTarget,
        color: w.laserColor,
      };
    }

    updateCamera(dt) {
      const p = this.player;
      const lookAhead = p.facing * 95;
      const targetX = p.x + p.w * 0.5 - this.viewW * 0.38 + lookAhead;
      const maxCam = Math.max(0, this.stageCfg.length - this.viewW);
      let clampedTarget = clamp(targetX, this.cameraMinX, maxCam);

      if (this.arenaLocked && this.stageCfg.bossArena) {
        const arenaW = this.stageCfg.bossArena.lockRight - this.stageCfg.bossArena.lockLeft;
        if (this.viewW >= arenaW) {
          clampedTarget = this.stageCfg.bossArena.lockLeft - (this.viewW - arenaW) * 0.5;
        } else {
          clampedTarget = clamp(
            targetX,
            this.stageCfg.bossArena.lockLeft,
            this.stageCfg.bossArena.lockRight - this.viewW
          );
        }
      }

      this.cameraX += (clampedTarget - this.cameraX) * Math.min(1, dt * 7.5);
    }

    updateEnemies(dt) {
      const p = this.player;
      const pCx = p.x + p.w * 0.5;
      const pCy = p.y + p.h * 0.5;

      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.dead) continue;
        e.animTime += dt;
        if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
        if (e.muzzleTimer > 0) e.muzzleTimer = Math.max(0, e.muzzleTimer - dt);
        if (e.staggerTimer > 0) {
          e.staggerTimer = Math.max(0, e.staggerTimer - dt);
          e.vx *= 0.85;
          continue;
        }

        const eCx = e.x + e.w * 0.5;
        const eCy = e.y + e.h * 0.5;
        const dx = pCx - eCx;
        const dy = pCy - eCy;
        const dist = Math.hypot(dx, dy);

        // Activate within visible/nearby range
        if (dist < 620) {
          e.facing = dx >= 0 ? 1 : -1;

          // Tactical patrol & spacing
          const idealDist = e.type === 'sniper' ? 360 : e.type === 'riot' ? 165 : e.type === 'bruiser' ? 210 : 285;
          if (Math.abs(dx) > idealDist + 28) {
            e.vx = e.facing * e.speed;
          } else if (Math.abs(dx) < idealDist - 55 && e.type !== 'riot') {
            e.vx = -e.facing * e.speed * 0.65;
          } else {
            e.vx = 0;
          }

          e.x = clamp(e.x + e.vx * dt, e.patrolMin, e.patrolMax);

          // Weapon burst cadence
          if (e.burstLeft > 0) {
            e.burstGap -= dt;
            if (e.burstGap <= 0) {
              this.fireEnemyWeapon(e, dx, dy);
              e.burstLeft--;
              e.burstGap = e.type === 'captain' ? 0.14 : 0.2;
            }
          } else {
            e.fireCd -= dt;
            if (e.fireCd <= 0 && dist < 540 && Math.abs(dy) < 185) {
              e.burstLeft = e.burstCount;
              e.burstGap = 0;
              e.fireCd = e.baseFireCd + Math.random() * 0.45;
            }
          }
        }
      }
    }

    fireEnemyWeapon(e, dx, dy) {
      const muzzleX = e.facing > 0 ? e.x + e.w + 6 : e.x - 6;
      const muzzleY = e.y + 26;
      e.muzzleTimer = 0.08;
      this.audio.playEnemyShot();

      if (e.type === 'bruiser' || e.type === 'captain') {
        const base = e.facing > 0 ? 0 : Math.PI;
        const pellets = e.type === 'captain' ? 2 : 1;
        for (let k = 0; k < pellets; k++) {
          const ang = base + (k - (pellets - 1) * 0.5) * 0.12 + (Math.random() - 0.5) * 0.05;
          this.bullets.push({
            id: this.nextId++,
            fromPlayer: false,
            x: muzzleX,
            y: muzzleY,
            vx: Math.cos(ang) * 445,
            vy: Math.sin(ang) * 445,
            damage: e.damage,
            color: '#ff9500',
            coreColor: '#fff5cc',
            len: 16,
            life: 1.5,
          });
        }
      } else {
        const aimAng = e.type === 'sniper' ? Math.atan2(dy, dx) : e.facing > 0 ? 0 : Math.PI;
        const speed = e.type === 'sniper' ? 540 : 420;
        this.bullets.push({
          id: this.nextId++,
          fromPlayer: false,
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(aimAng) * speed,
          vy: Math.sin(aimAng) * speed,
          damage: e.damage,
          color: e.type === 'sniper' ? '#ff2a85' : '#ffaa22',
          coreColor: '#ffffff',
          len: e.type === 'sniper' ? 22 : 15,
          life: 1.7,
        });
      }
    }

    updateBoss(dt) {
      if (this.stage === 3 && !this.bossTriggered && this.stageCfg.bossArena) {
        if (this.player.x >= this.stageCfg.bossArena.triggerX) {
          this.spawnBoss();
        }
      }
      const b = this.boss;
      if (!b || b.dead) return;

      b.animTime += dt;
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);
      if (b.muzzleTimer > 0) b.muzzleTimer = Math.max(0, b.muzzleTimer - dt);

      // Phase 2 transition at 50% HP
      if (b.phase === 1 && b.hp <= b.maxHp * 0.5) {
        b.phase = 2;
        this.emitToast('IRON WARDEN OVERDRIVE // PHASE 2');
        this.audio.playBossTelegraph();
        this.addShake(0.35, 8);
        this.addFlash('#ff2a85', 0.28);
      }

      // Periodic tactical supply pod in arena (drops cover crate or weapon/medkit)
      this.bossSupplyTimer -= dt;
      if (this.bossSupplyTimer <= 0) {
        this.bossSupplyTimer = 10.5;
        this.spawnArenaSupply();
      }

      const p = this.player;
      const pCx = p.x + p.w * 0.5;
      const pCy = p.y + p.h * 0.5;
      const bCx = b.x + b.w * 0.5;
      const bCy = b.y + 38;

      if (b.state === 'intro_drop') {
        b.vy += GRAVITY * 0.85 * dt;
        b.y += b.vy * dt;
        if (b.y + b.h >= GROUND_Y) {
          b.y = GROUND_Y - b.h;
          b.vy = 0;
          b.onGround = true;
          b.state = 'patrol';
          b.stateTimer = 1.25;
          this.audio.playBossSlam();
          this.addShake(0.4, 9);
          this.spawnSparks(bCx, GROUND_Y - 4, '#ff2a85', 22, 0);
        }
        return;
      }

      b.facing = pCx >= bCx ? 1 : -1;
      b.stateTimer -= dt;

      if (b.state === 'patrol') {
        const dist = pCx - bCx;
        const speed = b.phase === 2 ? 128 : 96;
        if (Math.abs(dist) > 220) {
          b.vx = Math.sign(dist) * speed;
        } else if (Math.abs(dist) < 120) {
          b.vx = -Math.sign(dist) * speed * 0.65;
        } else {
          b.vx *= 0.85;
        }
        b.x = clamp(b.x + b.vx * dt, this.stageCfg.bossArena.lockLeft + 26, this.stageCfg.bossArena.lockRight - b.w - 26);

        if (b.stateTimer <= 0) {
          if (Math.random() < 0.62) {
            b.state = 'telegraph';
            b.stateTimer = b.phase === 2 ? 0.58 : 0.75;
            b.aimAngle = Math.atan2(pCy - bCy, pCx - bCx);
            this.audio.playBossTelegraph();
          } else {
            b.state = 'jump_rise';
            b.vy = -660;
            b.vx = clamp((pCx - bCx) * 1.15, -320, 320);
            b.onGround = false;
            this.audio.playDash();
          }
        }
      } else if (b.state === 'telegraph') {
        // Track player gently during first half of telegraph, then lock angle for fair dodge/cover!
        if (b.stateTimer > 0.25) {
          b.aimAngle = Math.atan2(pCy - bCy, pCx - bCx);
        }
        if (b.stateTimer <= 0) {
          b.state = 'burst';
          b.burstRemaining = b.phase === 2 ? 9 : 6;
          b.burstTick = 0;
          b.stateTimer = 1.2;
        }
      } else if (b.state === 'burst') {
        b.burstTick -= dt;
        if (b.burstTick <= 0 && b.burstRemaining > 0) {
          b.burstRemaining--;
          b.burstTick = b.phase === 2 ? 0.085 : 0.11;
          b.muzzleTimer = 0.07;
          this.audio.playSmg();
          const spread = (Math.random() - 0.5) * 0.09;
          const ang = b.aimAngle + spread;
          const muzzleX = bCx + Math.cos(ang) * 42;
          const muzzleY = bCy + Math.sin(ang) * 24;
          this.bullets.push({
            id: this.nextId++,
            fromPlayer: false,
            x: muzzleX,
            y: muzzleY,
            vx: Math.cos(ang) * 560,
            vy: Math.sin(ang) * 560,
            damage: 14,
            color: '#ff2a55',
            coreColor: '#ffe8ee',
            len: 22,
            life: 1.5,
          });
          this.addShake(0.05, 2.2);
        }
        if (b.burstRemaining <= 0) {
          b.state = 'patrol';
          b.stateTimer = b.phase === 2 ? 1.05 : 1.45;
        }
      } else if (b.state === 'jump_rise') {
        b.vy += GRAVITY * 0.9 * dt;
        b.x = clamp(b.x + b.vx * dt, this.stageCfg.bossArena.lockLeft + 26, this.stageCfg.bossArena.lockRight - b.w - 26);
        b.y += b.vy * dt;
        if (Math.random() < 0.7) {
          this.spawnSparks(bCx, b.y + b.h, '#00f0ff', 2, 0);
        }
        if (b.y + b.h >= GROUND_Y) {
          b.y = GROUND_Y - b.h;
          b.vy = 0;
          b.vx = 0;
          b.onGround = true;
          this.audio.playBossSlam();
          this.addShake(0.38, 10);
          this.spawnSparks(bCx, GROUND_Y - 4, '#ff6b2b', 24, 0);
          // Spawn dual neon ground shockwaves!
          this.shockwaves.push(
            { x: bCx - 20, y: GROUND_Y - 22, vx: -340, w: 30, h: 22, life: 1.35, color: '#ff2a85' },
            { x: bCx + 20, y: GROUND_Y - 22, vx: 340, w: 30, h: 22, life: 1.35, color: '#ff2a85' }
          );
          // Slam crushes adjacent wooden crates within impact radius
          for (let i = 0; i < this.crates.length; i++) {
            const c = this.crates[i];
            if (c.hp > 0 && Math.abs(c.x + c.w * 0.5 - bCx) < 92) {
              this.damageCrate(c, 75, c.x + c.w * 0.5, c.y + 16);
            }
          }
          b.state = 'patrol';
          b.stateTimer = b.phase === 2 ? 0.95 : 1.35;
        }
      }

      // Direct contact knockback check
      if (rectsOverlap(p.x, p.y, p.w, p.h, b.x + 10, b.y + 12, b.w - 20, b.h - 14)) {
        this.damagePlayer(16, bCx);
      }
    }

    spawnArenaSupply() {
      const aliveCrates = this.crates.filter((c) => c.hp > 0 && c.x >= this.stageCfg.bossArena.lockLeft).length;
      const dropX = 1480 + Math.random() * 610;
      if (aliveCrates < 3) {
        this.crates.push({
          id: this.nextId++,
          x: dropX,
          y: GROUND_Y - 36,
          w: 46,
          h: 36,
          material: 'wood',
          hp: 110,
          maxHp: 110,
          hitFlash: 0.2,
          drop: Math.random() < 0.5 ? 'plasma' : 'shotgun',
        });
        this.spawnSparks(dropX + 23, GROUND_Y - 36, '#00f0ff', 10, 0);
      }
      const kind = this.player.hp < 55 ? 'medkit' : Math.random() < 0.55 ? 'plasma' : 'shotgun';
      this.pickups.push({
        id: this.nextId++,
        x: clamp(dropX + 36, 1390, 2170),
        y: GROUND_Y - 26,
        w: 26,
        h: 20,
        kind,
        bobPhase: 0,
        collected: false,
      });
      this.spawnPopup(dropX + 20, GROUND_Y - 64, 'SUPPLY DROP', '#00f0ff');
    }

    updateBullets(dt) {
      const p = this.player;
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;

        if (b.life <= 0 || b.y > GROUND_Y + 4 || b.y < -40 || b.x < this.cameraX - 240 || b.x > this.cameraX + this.viewW + 280) {
          this.bullets.splice(i, 1);
          continue;
        }

        let consumed = false;

        // 1. Cover Crates collision (blocks incoming enemy fire + damages crates!)
        for (let cIdx = 0; cIdx < this.crates.length; cIdx++) {
          const c = this.crates[cIdx];
          if (c.hp <= 0) continue;
          if (b.fromPlayer && b.ignoreCrateId === c.id) continue;
          if (b.x >= c.x && b.x <= c.x + c.w && b.y >= c.y && b.y <= c.y + c.h) {
            this.damageCrate(c, b.fromPlayer ? b.damage * 0.85 : b.damage * 0.75, b.x, b.y);
            this.audio.playRicochet(c.material);
            if (!b.fromPlayer && p.inCover && p.coverCrateId === c.id) {
              this.spawnPopup(c.x + c.w * 0.5, c.y - 12, 'COVER BLOCK!', '#00f0ff');
            }
            consumed = true;
            break;
          }
        }
        if (consumed) {
          this.bullets.splice(i, 1);
          continue;
        }

        // 2. Explosive Hazard Barrels
        for (let bIdx = 0; bIdx < this.barrels.length; bIdx++) {
          const bar = this.barrels[bIdx];
          if (bar.exploded) continue;
          if (b.x >= bar.x && b.x <= bar.x + bar.w && b.y >= bar.y && b.y <= bar.y + bar.h) {
            bar.hp -= b.damage;
            bar.hitFlash = 0.1;
            this.spawnSparks(b.x, b.y, '#ffbe2e', 7, b.vx > 0 ? -1 : 1);
            if (bar.hp <= 0) {
              this.detonateBarrel(bar);
            } else {
              this.audio.playRicochet('steel');
            }
            consumed = true;
            break;
          }
        }
        if (consumed) {
          this.bullets.splice(i, 1);
          continue;
        }

        if (b.fromPlayer) {
          // 3a. Hit Enemies
          for (let eIdx = 0; eIdx < this.enemies.length; eIdx++) {
            const e = this.enemies[eIdx];
            if (e.dead) continue;
            if (b.x >= e.x && b.x <= e.x + e.w && b.y >= e.y && b.y <= e.y + e.h) {
              const hitFromFront = (b.vx > 0 && e.facing < 0) || (b.vx < 0 && e.facing > 0);
              if (e.hasShield && !e.shieldBroken && hitFromFront) {
                const bleed = Math.round(b.damage * (b.shieldPierce || 0.12));
                this.audio.playRicochet('steel');
                this.spawnSparks(b.x, b.y, '#00f0ff', 9, b.vx > 0 ? -1 : 1);
                if (bleed > 0) {
                  this.damageEnemy(e, bleed, b.x, b.y, false);
                } else {
                  this.spawnPopup(e.x + e.w * 0.5, e.y - 8, 'SHIELD', '#7ef9ff');
                }
              } else {
                const headshot = b.y < e.y + 16;
                const dmg = headshot ? Math.round(b.damage * 1.35) : b.damage;
                this.damageEnemy(e, dmg, b.x, b.y, headshot);
              }
              consumed = true;
              break;
            }
          }

          // 3b. Hit Boss
          if (!consumed && this.boss && !this.boss.dead) {
            const boss = this.boss;
            if (b.x >= boss.x && b.x <= boss.x + boss.w && b.y >= boss.y && b.y <= boss.y + boss.h) {
              const visorCrit = b.y < boss.y + 32;
              const dmg = visorCrit ? Math.round(b.damage * 1.25) : b.damage;
              this.damageBoss(dmg, b.x, b.y, visorCrit);
              consumed = true;
            }
          }
        } else if (!b.decorative) {
          // 3c. Enemy Bullet vs Hunter (respecting Cover Stance!)
          if (b.x >= p.x && b.x <= p.x + p.w && b.y >= p.y && b.y <= p.y + p.h) {
            if (p.inCover && p.peekTimer <= 0) {
              // Extra cover graze protection when tucked low behind crate
              this.audio.playRicochet('steel');
              this.spawnSparks(b.x, b.y, '#00f0ff', 6, b.vx > 0 ? -1 : 1);
            } else {
              this.damagePlayer(b.damage, b.x);
            }
            consumed = true;
          }
        }

        if (consumed) {
          this.bullets.splice(i, 1);
        }
      }
    }

    updateAxes(dt) {
      for (let i = this.axes.length - 1; i >= 0; i--) {
        const a = this.axes[i];
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.vy += 760 * dt;
        a.angle += a.facing * 20 * dt;
        a.life -= dt;

        if (a.life <= 0 || a.y > GROUND_Y) {
          this.spawnSparks(a.x, Math.min(a.y, GROUND_Y - 2), '#00f0ff', 7, -a.facing);
          this.axes.splice(i, 1);
          continue;
        }

        // Barrels detonate instantly on Cyber-Axe!
        for (let bIdx = 0; bIdx < this.barrels.length; bIdx++) {
          const bar = this.barrels[bIdx];
          if (!bar.exploded && rectsOverlap(a.x - 12, a.y - 12, 24, 24, bar.x, bar.y, bar.w, bar.h)) {
            this.detonateBarrel(bar);
          }
        }

        // Enemies — Cyber-Axe shatters Riot Shields and deals massive cleave damage!
        for (let eIdx = 0; eIdx < this.enemies.length; eIdx++) {
          const e = this.enemies[eIdx];
          if (e.dead || a.hitIds[e.id]) continue;
          if (rectsOverlap(a.x - 14, a.y - 14, 28, 28, e.x, e.y, e.w, e.h)) {
            a.hitIds[e.id] = true;
            if (e.hasShield && !e.shieldBroken) {
              e.shieldBroken = true;
              e.staggerTimer = 0.85;
              this.spawnPopup(e.x + e.w * 0.5, e.y - 16, 'SHIELD BREAK!', '#00f0ff');
              this.spawnSparks(e.x + e.w * 0.5, e.y + 24, '#00f0ff', 16, a.facing);
            }
            this.damageEnemy(e, a.damage, a.x, a.y, false);
          }
        }

        // Boss hit
        if (this.boss && !this.boss.dead && !a.hitIds.boss) {
          const boss = this.boss;
          if (rectsOverlap(a.x - 14, a.y - 14, 28, 28, boss.x, boss.y, boss.w, boss.h)) {
            a.hitIds.boss = true;
            this.damageBoss(a.damage * 1.15, a.x, a.y, true);
          }
        }
      }
    }

    updateShockwaves(dt) {
      const p = this.player;
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const s = this.shockwaves[i];
        s.x += s.vx * dt;
        s.life -= dt;
        if (s.life <= 0) {
          this.shockwaves.splice(i, 1);
          continue;
        }
        if (rectsOverlap(p.x, p.y, p.w, p.h, s.x - s.w * 0.5, s.y, s.w, s.h)) {
          this.damagePlayer(18, s.x);
        }
      }
    }

    updatePickups(dt) {
      const p = this.player;
      for (let i = 0; i < this.pickups.length; i++) {
        const pk = this.pickups[i];
        if (pk.collected) continue;
        pk.bobPhase += dt * 4.2;
        if (rectsOverlap(p.x, p.y, p.w, p.h, pk.x - 4, pk.y - 6, pk.w + 8, pk.h + 12)) {
          pk.collected = true;
          this.audio.playPickup();
          if (pk.kind === 'medkit') {
            p.hp = Math.min(p.maxHp, p.hp + 35);
            this.addScore(100);
            this.spawnPopup(pk.x + 12, pk.y - 10, '+35 HP', '#2dff9a');
          } else if (WEAPONS[pk.kind]) {
            const w = WEAPONS[pk.kind];
            p.weaponId = w.id;
            p.ammo = w.maxAmmo;
            this.addScore(120);
            this.spawnPopup(pk.x + 12, pk.y - 10, w.name + '!', w.color);
            this.emitToast('EQUIPPED // ' + w.name);
          }
          this.spawnSparks(pk.x + 12, pk.y + 8, '#00f0ff', 10, 0);
        }
      }
    }

    damageCrate(crate, dmg, hitX, hitY) {
      crate.hp -= dmg;
      crate.hitFlash = 0.09;
      const sparkColor = crate.material === 'steel' ? '#7ef9ff' : '#e6a84c';
      this.spawnSparks(hitX, hitY, sparkColor, crate.material === 'steel' ? 8 : 6, 0);
      if (crate.hp <= 0) {
        this.audio.playExplosion();
        this.spawnSparks(crate.x + crate.w * 0.5, crate.y + crate.h * 0.5, sparkColor, 18, 0);
        if (crate.drop) {
          this.pickups.push({
            id: this.nextId++,
            x: crate.x + 10,
            y: crate.y + crate.h - 24,
            w: 26,
            h: 20,
            kind: crate.drop,
            bobPhase: 0,
            collected: false,
          });
        }
      }
    }

    detonateBarrel(barrel) {
      if (barrel.exploded) return;
      barrel.exploded = true;
      const cx = barrel.x + barrel.w * 0.5;
      const cy = barrel.y + barrel.h * 0.5;
      this.audio.playExplosion();
      this.addShake(0.32, 9);
      this.addFlash('#ff6a2b', 0.24);
      this.hitstop = Math.max(this.hitstop, 0.03);
      this.explosions.push({ x: cx, y: cy, radius: 14, maxRadius: 118, life: 0.36, maxLife: 0.36 });
      this.spawnSparks(cx, cy, '#ff4d2e', 28, 0);
      this.spawnSparks(cx, cy, '#ff2a85', 14, 0);
      this.spawnPopup(cx, cy - 28, 'NEON BOOM!', '#ffbe2e');

      // Splash damage to enemies, boss, and nearby crates
      const blastR = 132;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (e.dead) continue;
        const d = Math.hypot(e.x + e.w * 0.5 - cx, e.y + e.h * 0.5 - cy);
        if (d < blastR) {
          e.shieldBroken = true;
          this.damageEnemy(e, 130, e.x + e.w * 0.5, e.y + 18, false);
        }
      }
      if (this.boss && !this.boss.dead) {
        const d = Math.hypot(this.boss.x + this.boss.w * 0.5 - cx, this.boss.y + this.boss.h * 0.5 - cy);
        if (d < blastR + 40) {
          this.damageBoss(135, this.boss.x + this.boss.w * 0.5, this.boss.y + 36, true);
        }
      }
      for (let i = 0; i < this.crates.length; i++) {
        const c = this.crates[i];
        if (c.hp > 0 && Math.hypot(c.x + c.w * 0.5 - cx, c.y + c.h * 0.5 - cy) < blastR * 0.72) {
          this.damageCrate(c, 90, c.x + c.w * 0.5, c.y + 18);
        }
      }
    }

    damageEnemy(e, dmg, hitX, hitY, headshot) {
      e.hp -= dmg;
      e.hitFlash = 0.1;
      this.audio.playHit(false);
      this.spawnSparks(hitX, hitY, headshot ? '#ffbe2e' : '#ff2a85', headshot ? 10 : 6, 0);
      if (headshot) {
        this.spawnPopup(e.x + e.w * 0.5, e.y - 12, 'CRIT ' + dmg, '#ffbe2e');
      }
      if (e.hp <= 0) {
        e.dead = true;
        this.kills += 1;
        const pts = e.score + (headshot ? 50 : 0);
        this.addScore(pts);
        this.hitstop = Math.max(this.hitstop, 0.024);
        this.addShake(0.12, 3.8);
        this.spawnSparks(e.x + e.w * 0.5, e.y + e.h * 0.45, e.mohawk, 16, 0);
        this.spawnPopup(e.x + e.w * 0.5, e.y - 18, '+' + pts, '#00f0ff');
        if (e.type === 'captain') {
          this.audio.playExplosion();
          this.explosions.push({ x: e.x + e.w * 0.5, y: e.y + 28, radius: 10, maxRadius: 72, life: 0.3, maxLife: 0.3 });
          this.pickups.push({
            id: this.nextId++,
            x: e.x + 6,
            y: e.y + e.h - 24,
            w: 26,
            h: 20,
            kind: 'medkit',
            bobPhase: 0,
            collected: false,
          });
        }
      }
    }

    damageBoss(dmg, hitX, hitY, crit) {
      const b = this.boss;
      if (!b || b.dead) return;
      b.hp -= dmg;
      b.hitFlash = 0.08;
      this.audio.playHit(false);
      this.spawnSparks(hitX, hitY, crit ? '#00f0ff' : '#ffbe2e', crit ? 9 : 6, 0);

      if (b.hp <= 0) {
        b.hp = 0;
        b.dead = true;
        b.active = false;
        this.kills += 1;
        this.score += 5000;
        this.persistProgress(true, {
          currentStage: TOTAL_STAGES,
          clearedCount: TOTAL_STAGES,
          inProgress: false,
        });
        this.audio.playExplosion();
        this.audio.playVictory();
        this.audio.setMusicActive(false);
        this.addShake(0.65, 13);
        this.addFlash('#00f0ff', 0.45);
        for (let k = 0; k < 4; k++) {
          this.explosions.push({
            x: b.x + 14 + Math.random() * (b.w - 28),
            y: b.y + 14 + Math.random() * (b.h - 28),
            radius: 12,
            maxRadius: 96 + Math.random() * 44,
            life: 0.48,
            maxLife: 0.48,
          });
        }
        this.spawnSparks(b.x + b.w * 0.5, b.y + b.h * 0.4, '#ff2a85', 42, 0);
        this.spawnSparks(b.x + b.w * 0.5, b.y + b.h * 0.4, '#00f0ff', 36, 0);
        this.mode = 'victory';
        this.emitModeChange();
        this.emitHud();
      }
    }

    damagePlayer(dmg, srcX) {
      const p = this.player;
      if (p.invulnTimer > 0 || this.mode !== 'playing') return;
      p.hp -= dmg;
      p.invulnTimer = 0.65;
      p.hitFlash = 0.22;
      const knockDir = p.x + p.w * 0.5 >= srcX ? 1 : -1;
      p.vx = knockDir * 170;
      this.audio.playHit(true);
      this.addShake(0.2, 6);
      this.addFlash('#ff1e4d', 0.26);
      this.spawnSparks(p.x + p.w * 0.5, p.y + p.h * 0.4, '#ff2a55', 11, knockDir);

      if (p.hp <= 0) {
        p.hp = 0;
        this.persistProgress(false, {
          currentStage: this.stage,
          inProgress: false,
        });
        this.audio.playGameOver();
        this.audio.setMusicActive(false);
        this.mode = 'gameover';
        this.emitModeChange();
        this.emitHud();
      }
    }

    checkStageProgression() {
      if (this.stage === 3) return; // Stage 3 ends when Mech-Enforcer Boss is destroyed
      const remaining = this.getRemainingBounties();
      if (remaining === 0 && !this.exitOpen) {
        this.exitOpen = true;
        this.emitToast('ALL BOUNTIES CLEARED // REACH EXTRACTION GATE');
        this.audio.playStageClear();
      }
      if (this.exitOpen && this.player.x + this.player.w >= this.exitX - 24) {
        const hpBonus = Math.round(this.player.hp * 6);
        this.lastStageBonus = hpBonus;
        this.score += hpBonus + 500;
        const nextDistrict = Math.min(TOTAL_STAGES, this.stage + 1);
        this.persistProgress(false, {
          currentStage: nextDistrict,
          clearedCount: Math.max(this.save.clearedCount || 0, this.stage),
          inProgress: true,
        });
        this.audio.playStageClear();
        this.audio.setMusicActive(false);
        this.mode = 'stage_clear';
        this.emitModeChange();
        this.emitHud();
      }
    }

    getMaxParticles() {
      const scale = (global.GamesParkGraphics && typeof global.GamesParkGraphics.getProfile === 'function')
        ? global.GamesParkGraphics.getProfile().particleScale
        : 1;
      return Math.max(24, Math.round(160 * scale));
    }

    spawnSparks(x, y, color, count, dirBias) {
      const scale = (global.GamesParkGraphics && typeof global.GamesParkGraphics.getProfile === 'function')
        ? global.GamesParkGraphics.getProfile().particleScale
        : 1;
      const maxParticles = Math.max(24, Math.round(160 * scale));
      const scaledCount = Math.max(1, Math.min(maxParticles, Math.round(count * scale)));
      const overflow = this.particles.length + scaledCount - maxParticles;
      if (overflow > 0) {
        this.particles.splice(0, Math.min(this.particles.length, overflow));
      }
      for (let i = 0; i < scaledCount; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 70 + Math.random() * 230;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed + (dirBias || 0) * 110,
          vy: Math.sin(angle) * speed - 65,
          life: 0.22 + Math.random() * 0.24,
          maxLife: 0.46,
          size: 2 + Math.random() * 3,
          color,
          gravity: 540,
        });
      }
    }

    spawnPopup(x, y, text, color) {
      this.popups.push({ x, y, text, color: color || '#ffffff', life: 0.85, maxLife: 0.85 });
    }

    updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += (pt.gravity || 0) * dt;
        pt.life -= dt;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }
    }

    updateCasings(dt) {
      for (let i = this.casings.length - 1; i >= 0; i--) {
        const c = this.casings[i];
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += 920 * dt;
        c.angle += c.vAngle * dt;
        if (c.y >= GROUND_Y - 2) {
          c.y = GROUND_Y - 2;
          if (!c.bounced) {
            c.vy = -c.vy * 0.36;
            c.vx *= 0.55;
            c.bounced = true;
          } else {
            c.vy = 0;
            c.vx *= 0.8;
            c.vAngle *= 0.7;
          }
        }
        c.life -= dt;
        if (c.life <= 0) this.casings.splice(i, 1);
      }
    }

    updatePopups(dt) {
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pp = this.popups[i];
        pp.y -= 34 * dt;
        pp.life -= dt;
        if (pp.life <= 0) this.popups.splice(i, 1);
      }
    }

    updateExplosions(dt) {
      for (let i = this.explosions.length - 1; i >= 0; i--) {
        const ex = this.explosions[i];
        ex.life -= dt;
        const progress = 1 - ex.life / ex.maxLife;
        ex.radius = 12 + (ex.maxRadius - 12) * Math.sqrt(Math.max(0, progress));
        if (ex.life <= 0) this.explosions.splice(i, 1);
      }
    }
  }

  HuntdownEngine.GROUND_Y = GROUND_Y;
  HuntdownEngine.WEAPONS = WEAPONS;
  HuntdownEngine.SAVE_KEY = SAVE_KEY;
  global.HuntdownEngine = HuntdownEngine;
})(window);
