/* Grayland: Noir Wings — Core Flight Physics & 4-Zone Simulation Engine */
(function () {
  'use strict';

  var WORLD_H = 640;
  var GROUND_Y = 576;
  var CEILING_Y = 38;
  var MIN_WORLD_W = 580;
  var TOTAL_DISTANCE = 12800;

  var GRAVITY = 810;
  var GLIDE_GRAVITY = 225;
  var GLIDE_MAX_FALL = 86;
  var MAX_FALL = 375;
  var FLAP_VY = -295;
  var DASH_COST = 34;
  var DASH_DURATION = 0.36;

  var ZONES = [
    { id: 1, roman: 'I', name: 'RAINY OUTSKIRTS', start: 0, end: 3200, speed: 215 },
    { id: 2, roman: 'II', name: 'NEON FOUNDRY', start: 3200, end: 6400, speed: 242 },
    { id: 3, roman: 'III', name: 'SHADOW SKYLINE', start: 6400, end: 9600, speed: 268 },
    { id: 4, roman: 'IV', name: 'SPIRE OF LIGHT', start: 9600, end: 12800, speed: 288 }
  ];

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function distToSegmentSq(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    var lenSq = dx * dx + dy * dy;
    if (lenSq <= 0.0001) {
      var ex = px - x1;
      var ey = py - y1;
      return ex * ex + ey * ey;
    }
    var t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    var cx = x1 + t * dx;
    var cy = y1 + t * dy;
    var rx = px - cx;
    var ry = py - cy;
    return rx * rx + ry * ry;
  }

  function circleRectHit(cx, cy, r, rx, ry, rw, rh) {
    var nx = clamp(cx, rx, rx + rw);
    var ny = clamp(cy, ry, ry + rh);
    var dx = cx - nx;
    var dy = cy - ny;
    return dx * dx + dy * dy <= r * r;
  }

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function createEngine(options) {
    var audio = options && options.audio ? options.audio : null;
    var onEvent = options && options.onEvent ? options.onEvent : function () {};

    var state = {
      WORLD_H: WORLD_H,
      GROUND_Y: GROUND_Y,
      TOTAL_DISTANCE: TOTAL_DISTANCE,
      ZONES: ZONES,

      // Viewport metrics (updated by setViewport)
      cssW: 1280,
      cssH: 800,
      scale: 1.25,
      viewW: 1024,
      viewH: 640,
      bandTop: 0,

      // Game status
      status: 'ready', // 'ready' | 'playing' | 'paused' | 'gameover' | 'victory'
      time: 0,
      elapsed: 0,
      hitstop: 0,

      // Run progression
      distance: 0,
      scrollSpeed: ZONES[0].speed,
      zoneIndex: 0,
      bestStageReached: 1,
      score: 0,
      bestScore: 0,
      cleared: false,
      feathers: 0,
      orbs: 0,
      combo: 0,
      comboTimer: 0,
      distanceScoreCarry: 0,

      // Player health & dash
      lives: 3,
      maxLives: 3,
      dashEnergy: 100,
      dashTimer: 0,
      lastDamageReason: '',

      // Visual juice
      shakeMag: 0,
      flashAlpha: 0,
      flashColor: '#ffffff',
      lightningAlpha: 0,
      nextLightningAt: 4.5,
      sunbreak: 0,

      // Reunion climax
      cage: null,
      partner: null,
      reunionActive: false,
      reunionTimer: 0,

      // Input state
      input: {
        holdingFlap: false,
        diving: false,
        dragTargetY: null,
        pace: 0 // -1 slow, 0 normal, +1 surge
      },

      // Hero songbird
      bird: {
        x: 240,
        y: 265,
        vy: 0,
        radius: 11,
        angle: 0,
        wingPhase: 0,
        flapImpulseTimer: 0,
        gliding: false,
        invulnTimer: 0,
        searchlightExposure: 0,
        inUpdraft: false,
        afterimages: []
      },

      // World entity lists
      hazards: [],
      searchlights: [],
      lasers: [],
      crows: [],
      pickups: [],
      windCurrents: [],
      particles: [],
      floatingTexts: [],
      rain: [],
      bgProps: [],

      // Spawner cursor
      nextSpawnX: 520,
      safeCorridorY: 270,
      spawnCounter: 0,
      readyFlapTimer: 0.4
    };

    function getSafeInsets() {
      var gp = typeof window !== 'undefined' ? window.GamesParkLandscape : null;
      if (gp && typeof gp.getSafePlayInsets === 'function') {
        return gp.getSafePlayInsets();
      }
      return { top: 0, bottom: 0, left: 0, right: 0 };
    }

    function getBaseBirdX() {
      var insets = getSafeInsets();
      var base = clamp(state.viewW * 0.255, 132, 265);
      if (insets.left > 0) {
        var minSafeX = (insets.left + 44) / Math.max(0.35, state.scale || 1);
        return clamp(Math.max(base + 65, minSafeX), 180, state.viewW * 0.42);
      }
      return base;
    }

    function setViewport(cssW, cssH) {
      var w = Math.max(320, cssW || 1280);
      var h = Math.max(300, cssH || 800);
      var insets = getSafeInsets();
      state.cssW = w;
      state.cssH = h;
      var liftPx = insets.bottom > 0 ? Math.min(insets.bottom * 0.72, h * 0.26) : 0;
      var availH = Math.max(200, h - liftPx);
      state.scale = Math.min(w / MIN_WORLD_W, availH / WORLD_H);
      state.viewW = w / state.scale;
      state.viewH = h / state.scale;
      if (insets.bottom > 0) {
        var topPadWorld = insets.top > 0 ? Math.min(22, (insets.top * 0.35) / state.scale) : 0;
        var availWorldH = availH / state.scale;
        state.bandTop = Math.max(topPadWorld, (availWorldH - WORLD_H) * 0.5);
      } else {
        state.bandTop = (state.viewH - WORLD_H) * 0.5;
      }
      if (state.status === 'ready') {
        state.bird.x = getBaseBirdX();
      }
      ensureRainPool();
    }

    function ensureRainPool() {
      var target = 115;
      while (state.rain.length < target) {
        state.rain.push({
          x: Math.random() * (state.viewW + 260) - 60,
          y: Math.random() * (state.viewH + 100) - 50,
          len: 14 + Math.random() * 24,
          speed: 520 + Math.random() * 340,
          alpha: 0.14 + Math.random() * 0.26,
          depth: Math.random() < 0.4 ? 0.65 : 1.0
        });
      }
    }

    function seedBackgroundProps() {
      state.bgProps = [];
      // Giant looming walker-mechs & factory cranes (far parallax)
      for (var i = 0; i < 6; i++) {
        state.bgProps.push({
          layer: 'far',
          kind: i % 2 === 0 ? 'mech' : 'crane',
          x: 240 + i * 360 + Math.random() * 140,
          scale: 0.85 + Math.random() * 0.45,
          phase: Math.random() * Math.PI * 2
        });
      }
      // Midground distant utility poles, dead trees, factory silhouettes
      for (var j = 0; j < 11; j++) {
        state.bgProps.push({
          layer: 'mid',
          kind: j % 3 === 0 ? 'pole' : j % 3 === 1 ? 'tree' : 'shed',
          x: 60 + j * 190 + Math.random() * 65,
          scale: 0.78 + Math.random() * 0.4,
          tilt: (Math.random() - 0.5) * 0.12
        });
      }
    }

    function seedOpeningVista() {
      state.hazards = [];
      state.searchlights = [];
      state.lasers = [];
      state.crows = [];
      state.pickups = [];
      state.windCurrents = [];

      // Signature screenshot-inspired opening combine harvester with azure orb between twin stacks
      var base = state.viewW * 0.52;
      state.hazards.push({
        type: 'harvester',
        x: base,
        y: GROUND_Y,
        w: 238,
        h: 138,
        stackGapX: 112,
        stackGapW: 44,
        stackH: 52,
        reelAngle: 0
      });
      state.pickups.push({
        type: 'orb',
        x: base + 134,
        y: GROUND_Y - 138 - 28,
        baseY: GROUND_Y - 138 - 28,
        phase: 0.2,
        collected: false
      });

      // Signature screenshot-inspired drooping barbed wire + tilted utility pole + volumetric searchlight
      var wireStart = base + 310;
      state.hazards.push({
        type: 'barbedWire',
        x1: wireStart,
        y1: -10,
        x2: wireStart + 225,
        y2: -10,
        sag: 195,
        hasPole: true,
        poleX: wireStart + 236,
        poleTilt: 0.1
      });
      state.hazards.push({
        type: 'truck',
        x: wireStart - 75,
        y: GROUND_Y,
        w: 152,
        h: 82,
        hasDrum: true,
        drumOffset: 245
      });
      state.searchlights.push({
        originX: wireStart + 255,
        originY: 315,
        baseAngle: Math.PI + 0.12,
        sweepAmp: 0.24,
        sweepFreq: 0.72,
        phase: 0.6,
        range: 360,
        halfWidth: 0.27,
        angle: Math.PI + 0.12,
        alert: 0
      });

      // Inviting orb arc beneath barbed wire
      for (var k = 0; k < 4; k++) {
        var ox = wireStart + 10 + k * 56;
        var oy = 370 + Math.sin(k * 0.9) * 32;
        state.pickups.push({
          type: 'orb',
          x: ox,
          y: oy,
          baseY: oy,
          phase: k * 0.7,
          collected: false
        });
      }
      state.pickups.push({
        type: 'feather',
        x: wireStart + 275,
        y: 235,
        baseY: 235,
        phase: 1.2,
        collected: false
      });

      state.nextSpawnX = wireStart + 430;
      state.safeCorridorY = 265;
      state.spawnCounter = 2;
    }

    function applySave(saveData) {
      if (!saveData || typeof saveData !== 'object') return;
      if (typeof saveData.bestScore === 'number' && isFinite(saveData.bestScore)) {
        state.bestScore = Math.max(0, Math.floor(saveData.bestScore));
      }
      if (typeof saveData.stage === 'number' && isFinite(saveData.stage)) {
        state.bestStageReached = clamp(Math.floor(saveData.stage), 1, ZONES.length);
      }
      if (typeof saveData.cleared === 'boolean') {
        state.cleared = saveData.cleared;
      }
    }

    function getSavePayload() {
      return {
        bestScore: Math.max(state.bestScore, state.score),
        stage: Math.max(state.bestStageReached, state.zoneIndex + 1),
        cleared: state.cleared
      };
    }

    function resetToReady() {
      state.status = 'ready';
      state.elapsed = 0;
      state.hitstop = 0;
      state.distance = 0;
      state.zoneIndex = 0;
      state.scrollSpeed = ZONES[0].speed;
      state.score = 0;
      state.feathers = 0;
      state.orbs = 0;
      state.combo = 0;
      state.comboTimer = 0;
      state.distanceScoreCarry = 0;
      state.lives = state.maxLives;
      state.dashEnergy = 100;
      state.dashTimer = 0;
      state.lastDamageReason = '';
      state.shakeMag = 0;
      state.flashAlpha = 0;
      state.lightningAlpha = 0;
      state.sunbreak = 0;
      state.cage = null;
      state.partner = null;
      state.reunionActive = false;
      state.reunionTimer = 0;
      state.input.holdingFlap = false;
      state.input.diving = false;
      state.input.dragTargetY = null;
      state.input.pace = 0;

      state.bird.x = getBaseBirdX();
      state.bird.y = 265;
      state.bird.vy = 0;
      state.bird.angle = -0.05;
      state.bird.wingPhase = 0;
      state.bird.flapImpulseTimer = 0;
      state.bird.gliding = false;
      state.bird.invulnTimer = 0;
      state.bird.searchlightExposure = 0;
      state.bird.inUpdraft = false;
      state.bird.afterimages = [];

      state.particles = [];
      state.floatingTexts = [];
      seedBackgroundProps();
      seedOpeningVista();
      ensureRainPool();
      if (audio) audio.setAtmosphere(0, false);
      onEvent('reset', {});
    }

    function startRun(opts) {
      var startZoneIdx = 0;
      if (opts && typeof opts.zone === 'number') {
        startZoneIdx = clamp(Math.floor(opts.zone) - 1, 0, ZONES.length - 1);
      }

      state.status = 'playing';
      state.elapsed = 0;
      state.hitstop = 0;
      state.zoneIndex = startZoneIdx;
      state.distance = ZONES[startZoneIdx].start;
      state.scrollSpeed = ZONES[startZoneIdx].speed;
      state.score = 0;
      state.feathers = 0;
      state.orbs = 0;
      state.combo = 0;
      state.comboTimer = 0;
      state.distanceScoreCarry = 0;
      state.lives = state.maxLives;
      state.dashEnergy = 100;
      state.dashTimer = 0;
      state.lastDamageReason = '';
      state.shakeMag = 0;
      state.flashAlpha = 0;
      state.lightningAlpha = 0;
      state.sunbreak = 0;
      state.cage = null;
      state.partner = null;
      state.reunionActive = false;
      state.reunionTimer = 0;
      state.input.holdingFlap = false;
      state.input.diving = false;
      state.input.dragTargetY = null;
      state.input.pace = 0;

      state.bird.x = getBaseBirdX();
      state.bird.y = 250;
      state.bird.vy = -145;
      state.bird.angle = -0.14;
      state.bird.flapImpulseTimer = 0.22;
      state.bird.gliding = false;
      state.bird.invulnTimer = 0.8;
      state.bird.searchlightExposure = 0;
      state.bird.inUpdraft = false;
      state.bird.afterimages = [];

      state.particles = [];
      state.floatingTexts = [];
      seedBackgroundProps();

      if (startZoneIdx === 0) {
        seedOpeningVista();
      } else {
        state.hazards = [];
        state.searchlights = [];
        state.lasers = [];
        state.crows = [];
        state.pickups = [];
        state.windCurrents = [];
        state.nextSpawnX = state.viewW + 90;
        state.safeCorridorY = 265;
        state.spawnCounter = 0;
      }

      if (audio) {
        audio.unlock();
        audio.setAtmosphere(startZoneIdx, false);
        audio.playFlap();
      }

      spawnFeathers(state.bird.x - 10, state.bird.y + 4, 4, false);
      onEvent('start', { zoneIndex: startZoneIdx, zone: ZONES[startZoneIdx] });
      onEvent('zone', { zoneIndex: startZoneIdx, zone: ZONES[startZoneIdx] });
    }

    function pauseGame() {
      if (state.status !== 'playing') return;
      state.status = 'paused';
      state.input.holdingFlap = false;
      state.input.diving = false;
      state.input.dragTargetY = null;
      state.input.pace = 0;
      onEvent('pause', {});
    }

    function resumeGame() {
      if (state.status !== 'paused') return;
      state.status = 'playing';
      onEvent('resume', {});
    }

    function triggerFlap() {
      if (state.status !== 'playing' || state.reunionActive) return false;
      state.bird.vy = clamp(Math.min(state.bird.vy * 0.25 + FLAP_VY, FLAP_VY * 0.94), -385, -240);
      state.bird.flapImpulseTimer = 0.24;
      state.bird.wingPhase = 0.08;
      spawnFeathers(state.bird.x - 12, state.bird.y + 5, 2, false);
      if (audio) audio.playFlap();
      return true;
    }

    function pressFlap() {
      state.input.holdingFlap = true;
      return triggerFlap();
    }

    function releaseFlap() {
      state.input.holdingFlap = false;
    }

    function setPace(dir) {
      state.input.pace = dir < 0 ? -1 : dir > 0 ? 1 : 0;
    }

    function setDive(active) {
      state.input.diving = Boolean(active);
    }

    function setDragTargetY(worldY) {
      state.input.dragTargetY = (typeof worldY === 'number' && isFinite(worldY)) ? clamp(worldY, CEILING_Y + 6, GROUND_Y - 26) : null;
    }

    function triggerDash() {
      if (state.status !== 'playing' || state.reunionActive) return false;
      if (state.dashTimer > 0 || state.dashEnergy < DASH_COST) return false;

      state.dashEnergy = Math.max(0, state.dashEnergy - DASH_COST);
      state.dashTimer = DASH_DURATION;
      state.bird.vy *= 0.18;
      state.bird.flapImpulseTimer = 0.28;
      state.bird.searchlightExposure = 0;
      state.shakeMag = Math.max(state.shakeMag, 4.5);
      state.flashAlpha = 0.14;
      state.flashColor = '#74dcff';

      spawnFeathers(state.bird.x - 10, state.bird.y, 7, true);
      spawnBurst(state.bird.x, state.bird.y, '#38c6ff', 10, 140);
      if (audio) audio.playDash();
      return true;
    }

    function spawnFeathers(x, y, count, luminous) {
      for (var i = 0; i < count; i++) {
        state.particles.push({
          kind: 'feather',
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 12,
          vx: -70 - Math.random() * 90,
          vy: (Math.random() - 0.4) * 70,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 6,
          size: 4.5 + Math.random() * 3.5,
          life: 0.75 + Math.random() * 0.55,
          maxLife: 1.3,
          color: luminous
            ? (Math.random() < 0.45 ? '#ffd24c' : '#2bb8ff')
            : (Math.random() < 0.55 ? '#1ca7ff' : '#12161d')
        });
      }
    }

    function spawnBurst(x, y, color, count, speed) {
      for (var i = 0; i < count; i++) {
        var ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        var spd = (0.35 + Math.random() * 0.75) * (speed || 120);
        state.particles.push({
          kind: 'spark',
          x: x,
          y: y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 2 + Math.random() * 2.8,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
          color: color
        });
      }
    }

    function spawnRing(x, y, color, maxR) {
      state.particles.push({
        kind: 'ring',
        x: x,
        y: y,
        vx: -25,
        vy: 0,
        radius: 6,
        maxRadius: maxR || 34,
        life: 0.38,
        maxLife: 0.38,
        color: color
      });
    }

    function addFloatingText(x, y, text, color) {
      state.floatingTexts.push({
        x: x,
        y: y,
        vy: -42,
        text: text,
        color: color || '#eaf6ff',
        life: 0.95,
        maxLife: 0.95
      });
    }

    function spawnOrbRibbon(startX, count, spacing, baseY, amp, freq) {
      for (var i = 0; i < count; i++) {
        var ox = startX + i * spacing;
        var oy = clamp(baseY + Math.sin(i * freq) * amp, 95, GROUND_Y - 125);
        state.pickups.push({
          type: 'orb',
          x: ox,
          y: oy,
          baseY: oy,
          phase: i * 0.65,
          collected: false
        });
      }
    }

    function spawnChunk(spawnX, zoneIdx) {
      state.spawnCounter += 1;
      var safeY = clamp(state.safeCorridorY + (Math.random() - 0.5) * 145, 165, 395);
      state.safeCorridorY = safeY;
      var pattern = state.spawnCounter % 4;
      var advance = 360 + Math.random() * 75;

      // Occasional buoyant silver wind current
      if (state.spawnCounter % 3 === 0) {
        state.windCurrents.push({
          x: spawnX - 30,
          y: clamp(safeY + 35, 190, 440),
          w: 220,
          h: 82,
          phase: Math.random() * Math.PI * 2
        });
      }

      if (zoneIdx === 0) {
        // ZONE I: RAINY OUTSKIRTS — harvesters, trucks, barbed wire, sweeping searchlights
        if (pattern === 0) {
          var hW = 235;
          var hH = 132 + Math.random() * 24;
          state.hazards.push({
            type: 'harvester',
            x: spawnX,
            y: GROUND_Y,
            w: hW,
            h: hH,
            stackGapX: 108,
            stackGapW: 46,
            stackH: 50,
            reelAngle: 0
          });
          // Azure orb right between the harvester twin stacks
          state.pickups.push({
            type: 'orb',
            x: spawnX + 131,
            y: GROUND_Y - hH - 26,
            baseY: GROUND_Y - hH - 26,
            phase: 0.4,
            collected: false
          });
          spawnOrbRibbon(spawnX - 35, 3, 52, GROUND_Y - hH - 96, 18, 0.8);
          advance = 390;
        } else if (pattern === 1) {
          var sag = clamp(safeY - 90, 120, 225);
          state.hazards.push({
            type: 'barbedWire',
            x1: spawnX,
            y1: -10,
            x2: spawnX + 230,
            y2: -10,
            sag: sag,
            hasPole: true,
            poleX: spawnX + 242,
            poleTilt: 0.08
          });
          state.searchlights.push({
            originX: spawnX + 250,
            originY: GROUND_Y - 170,
            baseAngle: Math.PI + 0.18,
            sweepAmp: 0.34,
            sweepFreq: 0.78,
            phase: Math.random() * Math.PI,
            range: 360,
            halfWidth: 0.25,
            angle: Math.PI + 0.18,
            alert: 0
          });
          spawnOrbRibbon(spawnX + 12, 4, 52, clamp(sag + 130, 270, 445), 24, 0.9);
          state.pickups.push({
            type: 'feather',
            x: spawnX + 115,
            y: clamp(sag + 70, 195, 360),
            baseY: clamp(sag + 70, 195, 360),
            phase: 0,
            collected: false
          });
          advance = 415;
        } else if (pattern === 2) {
          state.hazards.push({
            type: 'truck',
            x: spawnX,
            y: GROUND_Y,
            w: 156,
            h: 84,
            hasDrum: true,
            drumOffset: 225
          });
          state.searchlights.push({
            originX: spawnX + 190,
            originY: 44,
            baseAngle: Math.PI * 0.64,
            sweepAmp: 0.32,
            sweepFreq: 0.85,
            phase: Math.random() * Math.PI,
            range: 390,
            halfWidth: 0.24,
            angle: Math.PI * 0.64,
            alert: 0
          });
          spawnOrbRibbon(spawnX + 20, 4, 54, clamp(safeY, 175, 360), 34, 0.85);
          advance = 365;
        } else {
          var lowSag = 165 + Math.random() * 45;
          state.hazards.push({
            type: 'barbedWire',
            x1: spawnX,
            y1: -10,
            x2: spawnX + 210,
            y2: -10,
            sag: lowSag,
            hasPole: true,
            poleX: spawnX + 220,
            poleTilt: -0.07
          });
          state.hazards.push({
            type: 'harvester',
            x: spawnX + 150,
            y: GROUND_Y,
            w: 200,
            h: 118,
            stackGapX: 90,
            stackGapW: 44,
            stackH: 42,
            reelAngle: 0
          });
          state.pickups.push({
            type: 'feather',
            x: spawnX + 110,
            y: clamp(lowSag + 88, 220, 355),
            baseY: clamp(lowSag + 88, 220, 355),
            phase: 1.5,
            collected: false
          });
          advance = 440;
        }
      } else if (zoneIdx === 1) {
        // ZONE II: NEON FOUNDRY — smokestacks, swaying crane hooks, timed crimson lasers, foundry sparks
        if (pattern === 0) {
          var stH = clamp(GROUND_Y - (safeY + 110), 125, 255);
          state.hazards.push({
            type: 'smokestack',
            x: spawnX,
            y: GROUND_Y,
            w: 66,
            h: stH,
            smokeTimer: 0
          });
          // Warm rising updraft just beyond the stack
          state.windCurrents.push({
            x: spawnX + 82,
            y: GROUND_Y - stH - 90,
            w: 160,
            h: 130,
            phase: Math.random() * Math.PI
          });
          state.lasers.push({
            x1: spawnX + 225,
            y1: 24,
            x2: spawnX + 225,
            y2: GROUND_Y - 190,
            cycleLen: 2.9,
            phase: Math.random() * 2.9,
            telegraphDur: 0.85,
            activeDur: 1.15,
            mode: 'dormant',
            dashedThrough: false
          });
          spawnOrbRibbon(spawnX + 80, 4, 48, clamp(safeY, 175, 360), 28, 0.9);
          advance = 395;
        } else if (pattern === 1) {
          var len = clamp(safeY - 68, 125, 230);
          state.hazards.push({
            type: 'craneHook',
            pivotX: spawnX + 95,
            pivotY: 0,
            length: len,
            amp: 0.36,
            freq: 1.65,
            phase: Math.random() * Math.PI * 2,
            bobX: spawnX + 95,
            bobY: len
          });
          state.hazards.push({
            type: 'smokestack',
            x: spawnX + 220,
            y: GROUND_Y,
            w: 72,
            h: 155,
            smokeTimer: 0
          });
          state.pickups.push({
            type: 'feather',
            x: spawnX + 105,
            y: clamp(len + 96, 240, 420),
            baseY: clamp(len + 96, 240, 420),
            phase: 0.3,
            collected: false
          });
          advance = 395;
        } else if (pattern === 2) {
          // Angled crimson security laser corridor
          state.lasers.push({
            x1: spawnX + 40,
            y1: 30,
            x2: spawnX + 165,
            y2: GROUND_Y - 12,
            cycleLen: 2.8,
            phase: 0.5,
            telegraphDur: 0.85,
            activeDur: 1.1,
            mode: 'dormant',
            dashedThrough: false
          });
          spawnOrbRibbon(spawnX - 25, 5, 48, clamp(safeY, 185, 385), 24, 0.75);
          state.pickups.push({
            type: 'feather',
            x: spawnX + 195,
            y: clamp(safeY - 40, 140, 340),
            baseY: clamp(safeY - 40, 140, 340),
            phase: 0.8,
            collected: false
          });
          advance = 355;
        } else {
          state.hazards.push({
            type: 'craneHook',
            pivotX: spawnX + 80,
            pivotY: 0,
            length: 175,
            amp: 0.42,
            freq: 1.8,
            phase: 1.1,
            bobX: spawnX + 80,
            bobY: 175
          });
          state.searchlights.push({
            originX: spawnX + 250,
            originY: GROUND_Y - 140,
            baseAngle: Math.PI + 0.25,
            sweepAmp: 0.38,
            sweepFreq: 1.05,
            phase: Math.random() * Math.PI,
            range: 375,
            halfWidth: 0.23,
            angle: Math.PI + 0.25,
            alert: 0
          });
          spawnOrbRibbon(spawnX + 35, 4, 52, 340, 32, 0.9);
          advance = 405;
        }
      } else if (zoneIdx === 2) {
        // ZONE III: SHADOW SKYLINE — noir rooftops, sweeping beams, lasers, swooping shadow-crows
        if (pattern === 0) {
          var rH = clamp(GROUND_Y - (safeY + 105), 115, 245);
          state.hazards.push({
            type: 'rooftop',
            x: spawnX,
            y: GROUND_Y,
            w: 175,
            h: rH,
            hasWaterTower: true,
            hasSpire: false
          });
          spawnCrow(spawnX + 290, clamp(safeY - 25, 115, 340), 205);
          spawnOrbRibbon(spawnX + 15, 4, 50, clamp(safeY - 10, 135, 325), 26, 0.85);
          advance = 385;
        } else if (pattern === 1) {
          state.hazards.push({
            type: 'barbedWire',
            x1: spawnX,
            y1: -10,
            x2: spawnX + 220,
            y2: -10,
            sag: 165,
            hasPole: false,
            poleX: 0,
            poleTilt: 0
          });
          state.searchlights.push({
            originX: spawnX + 165,
            originY: GROUND_Y - 90,
            baseAngle: -Math.PI * 0.62,
            sweepAmp: 0.42,
            sweepFreq: 1.15,
            phase: Math.random() * Math.PI,
            range: 420,
            halfWidth: 0.22,
            angle: -Math.PI * 0.62,
            alert: 0
          });
          state.pickups.push({
            type: 'feather',
            x: spawnX + 115,
            y: 255,
            baseY: 255,
            phase: 0.5,
            collected: false
          });
          spawnCrow(spawnX + 320, 290, 225);
          advance = 395;
        } else if (pattern === 2) {
          state.hazards.push({
            type: 'rooftop',
            x: spawnX,
            y: GROUND_Y,
            w: 148,
            h: 168,
            hasWaterTower: false,
            hasSpire: true
          });
          state.lasers.push({
            x1: spawnX + 195,
            y1: 20,
            x2: spawnX + 195,
            y2: GROUND_Y - 18,
            cycleLen: 2.55,
            phase: Math.random() * 2.55,
            telegraphDur: 0.8,
            activeDur: 1.05,
            mode: 'dormant',
            dashedThrough: false
          });
          spawnOrbRibbon(spawnX + 20, 4, 54, clamp(safeY, 155, 340), 25, 0.9);
          advance = 375;
        } else {
          // Pair of staggered swooping shadow-crows + golden feather reward
          spawnCrow(spawnX + 180, clamp(safeY - 65, 110, 260), 220);
          spawnCrow(spawnX + 320, clamp(safeY + 65, 240, 430), 235);
          state.pickups.push({
            type: 'feather',
            x: spawnX + 160,
            y: safeY,
            baseY: safeY,
            phase: 0,
            collected: false
          });
          spawnOrbRibbon(spawnX + 40, 3, 55, safeY, 20, 1.0);
          advance = 375;
        }
      } else {
        // ZONE IV: SPIRE OF LIGHT — gothic spires, dramatic lasers, barbed chains, fast crows
        if (pattern === 0) {
          state.hazards.push({
            type: 'spire',
            x: spawnX,
            y: GROUND_Y,
            w: 94,
            h: clamp(GROUND_Y - (safeY + 95), 140, 265),
            inverted: false
          });
          state.lasers.push({
            x1: spawnX + 170,
            y1: 20,
            x2: spawnX + 245,
            y2: GROUND_Y - 20,
            cycleLen: 2.45,
            phase: Math.random() * 2.45,
            telegraphDur: 0.78,
            activeDur: 1.0,
            mode: 'dormant',
            dashedThrough: false
          });
          spawnOrbRibbon(spawnX + 35, 4, 52, clamp(safeY, 150, 340), 28, 0.9);
          advance = 375;
        } else if (pattern === 1) {
          state.hazards.push({
            type: 'spire',
            x: spawnX + 30,
            y: 0,
            w: 84,
            h: clamp(safeY - 88, 120, 215),
            inverted: true
          });
          state.hazards.push({
            type: 'spire',
            x: spawnX + 175,
            y: GROUND_Y,
            w: 92,
            h: 175,
            inverted: false
          });
          spawnCrow(spawnX + 335, safeY, 245);
          state.pickups.push({
            type: 'feather',
            x: spawnX + 125,
            y: clamp(safeY, 175, 365),
            baseY: clamp(safeY, 175, 365),
            phase: 0.4,
            collected: false
          });
          advance = 395;
        } else if (pattern === 2) {
          state.hazards.push({
            type: 'barbedWire',
            x1: spawnX,
            y1: -10,
            x2: spawnX + 215,
            y2: -10,
            sag: 175,
            hasPole: false,
            poleX: 0,
            poleTilt: 0
          });
          state.searchlights.push({
            originX: spawnX + 235,
            originY: GROUND_Y - 125,
            baseAngle: Math.PI + 0.26,
            sweepAmp: 0.46,
            sweepFreq: 1.25,
            phase: Math.random() * Math.PI,
            range: 420,
            halfWidth: 0.22,
            angle: Math.PI + 0.26,
            alert: 0
          });
          spawnOrbRibbon(spawnX + 25, 4, 48, 325, 34, 0.95);
          advance = 385;
        } else {
          state.hazards.push({
            type: 'craneHook',
            pivotX: spawnX + 85,
            pivotY: 0,
            length: 165,
            amp: 0.44,
            freq: 1.95,
            phase: Math.random() * Math.PI,
            bobX: spawnX + 85,
            bobY: 165
          });
          spawnCrow(spawnX + 290, clamp(safeY + 25, 165, 395), 255);
          state.pickups.push({
            type: 'feather',
            x: spawnX + 165,
            y: clamp(safeY - 25, 150, 340),
            baseY: clamp(safeY - 25, 150, 340),
            phase: 1.1,
            collected: false
          });
          advance = 380;
        }
      }

      state.nextSpawnX = spawnX + advance;
    }

    function spawnCrow(x, y, speed) {
      state.crows.push({
        x: x,
        y: y,
        baseY: y,
        speed: speed || 220,
        amp: 34 + Math.random() * 28,
        freq: 2.8 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        wingPhase: Math.random() * Math.PI * 2,
        warned: false,
        alive: true
      });
    }

    function spawnShadowCage() {
      var cageX = state.viewW + 170;
      state.cage = {
        x: cageX,
        y: 268,
        radius: 56,
        shattered: false,
        pulse: 0,
        shards: []
      };
      state.partner = {
        x: cageX,
        y: 274,
        vx: 0,
        vy: 0,
        wingPhase: 0,
        angle: 0,
        freed: false
      };
    }

    function shatterShadowCage() {
      if (!state.cage || state.cage.shattered) return;
      state.cage.shattered = true;
      state.reunionActive = true;
      state.reunionTimer = 2.35;
      state.hitstop = 0.06;
      state.shakeMag = 10;
      state.flashAlpha = 0.55;
      state.flashColor = '#ffe79e';
      state.distance = TOTAL_DISTANCE;

      // Iron bar shards flying outward
      for (var i = 0; i < 16; i++) {
        var ang = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.3;
        var spd = 110 + Math.random() * 210;
        state.cage.shards.push({
          x: state.cage.x + (Math.random() - 0.5) * 26,
          y: state.cage.y + (Math.random() - 0.5) * 32,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 60,
          len: 16 + Math.random() * 22,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 9,
          life: 1.8
        });
      }

      // Radiant golden & electric-blue celebration feathers
      spawnFeathers(state.cage.x, state.cage.y, 26, true);
      spawnBurst(state.cage.x, state.cage.y, '#ffd24c', 22, 210);
      spawnRing(state.cage.x, state.cage.y, '#ffe89b', 110);

      if (state.partner) {
        state.partner.freed = true;
      }

      var heartBonus = state.lives * 250;
      var reunionBonus = 1000 + heartBonus;
      state.score += reunionBonus;
      addFloatingText(state.cage.x, state.cage.y - 46, 'REUNITED! +' + reunionBonus, '#ffd24c');

      state.cleared = true;
      state.bestScore = Math.max(state.bestScore, state.score);
      state.bestStageReached = ZONES.length;

      if (audio) {
        audio.playReunion();
        audio.setAtmosphere(3, true);
      }

      onEvent('reunion', { bonus: reunionBonus });
      onEvent('save', getSavePayload());
    }

    function damageBird(reason) {
      if (state.bird.invulnTimer > 0 || state.dashTimer > 0 || state.reunionActive) return;

      state.lives = Math.max(0, state.lives - 1);
      state.combo = 0;
      state.comboTimer = 0;
      state.bird.invulnTimer = 1.45;
      state.bird.searchlightExposure = 0;
      state.lastDamageReason = reason || 'storm';
      state.shakeMag = 9.5;
      state.flashAlpha = 0.34;
      state.flashColor = '#ff3858';
      state.hitstop = 0.05;

      // Gentle recovery lift so one graze never traps the bird
      state.bird.vy = Math.min(state.bird.vy, -195);
      spawnFeathers(state.bird.x, state.bird.y, 8, false);
      spawnBurst(state.bird.x, state.bird.y, '#ff4d6d', 10, 130);

      if (audio) audio.playHit();
      onEvent('damage', { lives: state.lives, reason: state.lastDamageReason });

      if (state.lives <= 0) {
        state.status = 'gameover';
        state.input.holdingFlap = false;
        state.input.pace = 0;
        state.bestScore = Math.max(state.bestScore, state.score);
        state.bestStageReached = Math.max(state.bestStageReached, state.zoneIndex + 1);
        if (audio) audio.playGameOver();
        onEvent('save', getSavePayload());
        onEvent('gameover', {
          score: state.score,
          bestScore: state.bestScore,
          reason: state.lastDamageReason
        });
      }
    }

    function updateRainAndAmbient(dt, scrollDx) {
      // Rain (transitions to golden floating light motes when sunbreak > 0.45)
      for (var i = 0; i < state.rain.length; i++) {
        var r = state.rain[i];
        if (state.sunbreak > 0.45) {
          r.x -= (scrollDx * 0.25 + 18 * dt);
          r.y -= (24 + r.depth * 32) * dt;
        } else {
          r.x -= (r.speed * 0.28 * dt + scrollDx * 0.42 * r.depth);
          r.y += r.speed * dt;
        }
        if (r.y > state.viewH + 35) {
          r.y = -30 - Math.random() * 30;
          r.x = Math.random() * (state.viewW + 240);
        } else if (r.y < -45) {
          r.y = state.viewH + 25;
          r.x = Math.random() * (state.viewW + 180);
        }
        if (r.x < -80) {
          r.x = state.viewW + 60 + Math.random() * 140;
        }
      }

      // Parallax background props
      for (var p = 0; p < state.bgProps.length; p++) {
        var prop = state.bgProps[p];
        var factor = prop.layer === 'far' ? 0.14 : 0.34;
        prop.x -= scrollDx * factor;
        if (prop.x < -340) {
          prop.x = state.viewW + 260 + Math.random() * 240;
        }
      }

      // Foundry sparks in Zone II
      if (state.zoneIndex === 1 && state.sunbreak < 0.2 && Math.random() < dt * 11) {
        state.particles.push({
          kind: 'ember',
          x: Math.random() * (state.viewW + 120),
          y: GROUND_Y + 6,
          vx: -65 - Math.random() * 55,
          vy: -45 - Math.random() * 90,
          size: 1.5 + Math.random() * 2.2,
          life: 1.2 + Math.random() * 1.1,
          maxLife: 2.3,
          color: Math.random() < 0.7 ? '#ff9d3b' : '#40d9ff'
        });
      }

      // Storm lightning in Zones III & IV
      if ((state.zoneIndex >= 2) && state.sunbreak < 0.15) {
        if (state.time >= state.nextLightningAt) {
          state.lightningAlpha = 0.24 + Math.random() * 0.16;
          state.nextLightningAt = state.time + 3.4 + Math.random() * 4.8;
        }
      }
      state.lightningAlpha = Math.max(0, state.lightningAlpha - dt * 1.65);
    }

    function updateParticles(dt, scrollDx) {
      for (var i = state.particles.length - 1; i >= 0; i--) {
        var pt = state.particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          state.particles.splice(i, 1);
          continue;
        }
        if (pt.kind === 'feather') {
          pt.x += pt.vx * dt - scrollDx * 0.28;
          pt.y += pt.vy * dt + Math.sin(state.time * 6 + i) * 16 * dt;
          pt.vy += 32 * dt;
          pt.rot += pt.vrot * dt;
        } else if (pt.kind === 'ring') {
          pt.x += pt.vx * dt;
          var pct = 1 - pt.life / pt.maxLife;
          pt.radius = lerp(6, pt.maxRadius, pct);
        } else if (pt.kind === 'smoke') {
          pt.x += pt.vx * dt - scrollDx * 0.78;
          pt.y += pt.vy * dt;
          pt.size += 18 * dt;
        } else {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          if (pt.kind === 'spark') {
            pt.vx *= 0.94;
            pt.vy *= 0.94;
          }
        }
      }

      for (var f = state.floatingTexts.length - 1; f >= 0; f--) {
        var ft = state.floatingTexts[f];
        ft.life -= dt;
        ft.y += ft.vy * dt;
        if (ft.life <= 0) state.floatingTexts.splice(f, 1);
      }
    }

    function updateReadyAmbient(dt) {
      var scrollDx = 125 * dt;
      updateRainAndAmbient(dt, scrollDx);
      updateParticles(dt, scrollDx);

      // Gentle looping vista scrolling on ready screen
      for (var i = 0; i < state.hazards.length; i++) {
        var h = state.hazards[i];
        if (h.type === 'barbedWire') {
          h.x1 -= scrollDx;
          h.x2 -= scrollDx;
          h.poleX -= scrollDx;
          if (h.x2 < -140) {
            var span = h.x2 - h.x1;
            h.x1 = state.viewW + 180;
            h.x2 = h.x1 + span;
            h.poleX = h.x2 + 12;
          }
        } else {
          h.x -= scrollDx;
          if (h.type === 'harvester') h.reelAngle -= dt * 1.15;
          if (h.x + (h.w || 200) < -180) {
            h.x = state.viewW + 220;
          }
        }
      }
      for (var s = 0; s < state.searchlights.length; s++) {
        var sl = state.searchlights[s];
        sl.originX -= scrollDx;
        sl.angle = sl.baseAngle + Math.sin(state.time * sl.sweepFreq + sl.phase) * sl.sweepAmp;
        if (sl.originX < -280) {
          sl.originX = state.viewW + 240;
        }
      }
      for (var p = 0; p < state.pickups.length; p++) {
        var pk = state.pickups[p];
        pk.x -= scrollDx;
        pk.y = pk.baseY + Math.sin(state.time * 2.6 + pk.phase) * 7;
        if (pk.x < -60) {
          pk.x = state.viewW + 120 + Math.random() * 140;
        }
      }

      // Poetic gliding + periodic wing-flap of the electric-blue songbird on the ready screen
      state.bird.x = getBaseBirdX();
      state.bird.y = 258 + Math.sin(state.time * 1.85) * 26;
      state.bird.vy = Math.cos(state.time * 1.85) * 48;
      state.bird.angle = clamp(state.bird.vy * 0.0022, -0.22, 0.22);
      state.bird.gliding = state.bird.vy > 12;
      state.bird.wingPhase += dt * (state.bird.gliding ? 3.5 : 13.5);

      state.readyFlapTimer -= dt;
      if (state.readyFlapTimer <= 0) {
        state.readyFlapTimer = 1.1 + Math.random() * 0.6;
        state.bird.flapImpulseTimer = 0.22;
        spawnFeathers(state.bird.x - 14, state.bird.y + 4, 1, false);
      }
      state.bird.flapImpulseTimer = Math.max(0, state.bird.flapImpulseTimer - dt);
    }

    function updateVictorySoar(dt) {
      state.sunbreak = Math.min(1, state.sunbreak + dt * 0.75);
      var scrollDx = 155 * dt;
      updateRainAndAmbient(dt, scrollDx);
      updateParticles(dt, scrollDx);

      // Hero & Partner Bird soaring gracefully side-by-side in golden sunlight
      var baseX = getBaseBirdX() + 36;
      state.bird.x = lerp(state.bird.x, baseX, dt * 2.4);
      state.bird.y = lerp(state.bird.y, 248 + Math.sin(state.time * 1.9) * 28, dt * 3);
      state.bird.angle = Math.cos(state.time * 1.9) * 0.14;
      state.bird.wingPhase += dt * 11;
      state.bird.gliding = Math.cos(state.time * 1.9) > 0.35;

      if (state.partner) {
        state.partner.x = lerp(state.partner.x, state.bird.x + 56, dt * 2.6);
        state.partner.y = lerp(state.partner.y, state.bird.y - 22 + Math.sin(state.time * 1.9 - 0.7) * 24, dt * 3);
        state.partner.angle = Math.cos(state.time * 1.9 - 0.7) * 0.14;
        state.partner.wingPhase += dt * 11.5;
      }

      if (Math.random() < dt * 5) {
        spawnFeathers(state.bird.x - 12, state.bird.y + 4, 1, true);
      }
    }

    function stepSimulation(rawDt) {
      var dt = clamp(rawDt || (1 / 60), 0.001, 0.05);
      state.time += dt;
      state.flashAlpha = Math.max(0, state.flashAlpha - dt * 1.45);
      state.shakeMag = Math.max(0, state.shakeMag - dt * 26);

      if (state.status === 'ready') {
        updateReadyAmbient(dt);
        return;
      }
      if (state.status === 'paused' || state.status === 'gameover') {
        updateParticles(dt, 0);
        return;
      }
      if (state.status === 'victory') {
        updateVictorySoar(dt);
        return;
      }

      // Micro hitstop for tactile punch
      if (state.hitstop > 0) {
        state.hitstop = Math.max(0, state.hitstop - dt);
        updateParticles(dt * 0.35, 0);
        return;
      }

      state.elapsed += dt;

      // Zone detection
      var nextZone = 0;
      for (var z = ZONES.length - 1; z >= 0; z--) {
        if (state.distance >= ZONES[z].start) {
          nextZone = z;
          break;
        }
      }
      if (nextZone !== state.zoneIndex) {
        state.zoneIndex = nextZone;
        state.bestStageReached = Math.max(state.bestStageReached, nextZone + 1);
        if (audio) {
          audio.playZoneEnter();
          audio.setAtmosphere(nextZone, false);
        }
        onEvent('zone', { zoneIndex: nextZone, zone: ZONES[nextZone] });
        onEvent('save', getSavePayload());
      }

      // Active Reunion sequence (2.35s cinematic soar before Victory card)
      if (state.reunionActive) {
        state.reunionTimer -= dt;
        state.sunbreak = Math.min(1, state.sunbreak + dt * 0.58);
        var rScroll = 175 * dt;
        updateRainAndAmbient(dt, rScroll);
        updateParticles(dt, rScroll);

        // Update shattered cage shards
        if (state.cage && state.cage.shards.length) {
          for (var sh = state.cage.shards.length - 1; sh >= 0; sh--) {
            var shard = state.cage.shards[sh];
            shard.life -= dt;
            shard.x += shard.vx * dt - rScroll * 0.4;
            shard.y += shard.vy * dt;
            shard.vy += 320 * dt;
            shard.rot += shard.vrot * dt;
            if (shard.life <= 0) state.cage.shards.splice(sh, 1);
          }
        }

        // Hero & partner soar gracefully together
        state.bird.x = lerp(state.bird.x, getBaseBirdX() + 34, dt * 2.5);
        state.bird.y = lerp(state.bird.y, 255 + Math.sin(state.time * 2.4) * 24, dt * 3.2);
        state.bird.angle = lerp(state.bird.angle, Math.cos(state.time * 2.4) * 0.14, dt * 5);
        state.bird.wingPhase += dt * 12;

        if (state.partner) {
          state.partner.x = lerp(state.partner.x, state.bird.x + 56, dt * 3.1);
          state.partner.y = lerp(state.partner.y, state.bird.y - 20 + Math.sin(state.time * 2.4 - 0.7) * 20, dt * 3.4);
          state.partner.angle = lerp(state.partner.angle, state.bird.angle, dt * 4);
          state.partner.wingPhase += dt * 12.5;
        }

        if (Math.random() < dt * 9) {
          spawnFeathers(state.bird.x - 10, state.bird.y + 4, 1, true);
        }

        if (state.reunionTimer <= 0) {
          state.status = 'victory';
          onEvent('victory', {
            score: state.score,
            bestScore: state.bestScore,
            feathers: state.feathers,
            orbs: state.orbs
          });
        }
        return;
      }

      // Compute forward airspeed
      var zoneSpeed = ZONES[state.zoneIndex].speed;
      var paceMul = state.input.pace < 0 ? 0.78 : state.input.pace > 0 ? 1.24 : 1.0;
      var dashBoost = state.dashTimer > 0 ? 245 : 0;
      var climaxSlow = state.cage && !state.cage.shattered ? 0.62 : 1.0;
      state.scrollSpeed = lerp(state.scrollSpeed, zoneSpeed * paceMul * climaxSlow + dashBoost, dt * 6.5);
      var scrollDx = state.scrollSpeed * dt;

      if (!state.cage) {
        state.distance = Math.min(TOTAL_DISTANCE - 120, state.distance + scrollDx);
      } else {
        state.distance = Math.min(TOTAL_DISTANCE - 15, state.distance + scrollDx * 0.55);
      }

      // Subtle golden dawn hint past 92%
      if (state.distance > TOTAL_DISTANCE * 0.92) {
        var dawnT = clamp((state.distance - TOTAL_DISTANCE * 0.92) / (TOTAL_DISTANCE * 0.08), 0, 1);
        state.sunbreak = Math.max(state.sunbreak, dawnT * 0.22);
      }

      // Distance score
      state.distanceScoreCarry += scrollDx;
      while (state.distanceScoreCarry >= 14) {
        state.distanceScoreCarry -= 14;
        state.score += 1;
      }

      // Timers & recharge
      if (state.dashTimer > 0) {
        state.dashTimer = Math.max(0, state.dashTimer - dt);
        state.bird.afterimages.push({
          x: state.bird.x,
          y: state.bird.y,
          angle: state.bird.angle,
          life: 0.22
        });
        if (Math.random() < dt * 28) {
          spawnFeathers(state.bird.x - 14, state.bird.y, 1, true);
        }
      } else {
        state.dashEnergy = Math.min(100, state.dashEnergy + 9.2 * dt);
      }

      if (state.bird.invulnTimer > 0) {
        state.bird.invulnTimer = Math.max(0, state.bird.invulnTimer - dt);
      }
      if (state.comboTimer > 0) {
        state.comboTimer = Math.max(0, state.comboTimer - dt);
        if (state.comboTimer <= 0) state.combo = 0;
      }

      for (var ai = state.bird.afterimages.length - 1; ai >= 0; ai--) {
        state.bird.afterimages[ai].life -= dt;
        state.bird.afterimages[ai].x -= scrollDx * 0.72;
        if (state.bird.afterimages[ai].life <= 0) {
          state.bird.afterimages.splice(ai, 1);
        }
      }

      // Bird horizontal pacing anchor
      var targetBirdX = getBaseBirdX() + state.input.pace * 48 + (state.dashTimer > 0 ? 44 : 0);
      state.bird.x = lerp(state.bird.x, clamp(targetBirdX, 86, state.viewW * 0.48), dt * 5.2);

      // Check wind updraft currents
      state.bird.inUpdraft = false;
      for (var w = state.windCurrents.length - 1; w >= 0; w--) {
        var wc = state.windCurrents[w];
        wc.x -= scrollDx;
        wc.phase += dt * 4;
        if (
          state.bird.x >= wc.x &&
          state.bird.x <= wc.x + wc.w &&
          state.bird.y >= wc.y &&
          state.bird.y <= wc.y + wc.h
        ) {
          state.bird.inUpdraft = true;
        }
        if (wc.x + wc.w < -80) state.windCurrents.splice(w, 1);
      }

      // Wing-Flap, Smooth Touch-Drag, Dive & Glide vertical physics
      if (state.dashTimer > 0) {
        state.bird.vy *= Math.pow(0.08, dt);
        state.bird.gliding = false;
      } else if (state.input.dragTargetY !== null) {
        var dyDrag = state.input.dragTargetY - state.bird.y;
        var desiredVy = clamp(dyDrag * 5.6, -340, 390);
        state.bird.vy = lerp(state.bird.vy, desiredVy, Math.min(1, dt * 13));
        state.bird.gliding = Math.abs(dyDrag) < 28 && state.bird.vy >= -20;
      } else if (state.input.diving) {
        state.bird.gliding = false;
        state.bird.vy = Math.min(state.bird.vy + GRAVITY * 1.75 * dt, MAX_FALL * 1.45);
      } else if (state.input.holdingFlap && state.bird.vy >= 0) {
        state.bird.gliding = true;
        state.bird.vy = Math.min(state.bird.vy + GLIDE_GRAVITY * dt, GLIDE_MAX_FALL);
        if (state.bird.inUpdraft) {
          state.bird.vy = Math.max(-135, state.bird.vy - 540 * dt);
        }
      } else {
        state.bird.gliding = false;
        var grav = state.input.holdingFlap ? GRAVITY * 0.84 : GRAVITY;
        state.bird.vy = Math.min(state.bird.vy + grav * dt, MAX_FALL);
        if (state.bird.inUpdraft) {
          state.bird.vy -= 260 * dt;
        }
      }

      state.bird.y += state.bird.vy * dt;

      // Soft sky ceiling
      if (state.bird.y < CEILING_Y) {
        state.bird.y = CEILING_Y;
        if (state.bird.vy < 0) state.bird.vy *= -0.15;
      }
      // Silhouette ground floor graze
      if (state.bird.y > GROUND_Y - 14) {
        state.bird.y = GROUND_Y - 14;
        if (state.dashTimer > 0) {
          state.bird.vy = -80;
        } else {
          damageBird('terrain');
          state.bird.vy = -255;
        }
      }

      // Wing & tilt animation
      state.bird.flapImpulseTimer = Math.max(0, state.bird.flapImpulseTimer - dt);
      var targetAngle = state.dashTimer > 0
        ? 0.04
        : clamp(state.bird.vy * 0.00165, -0.44, 0.48);
      state.bird.angle = lerp(state.bird.angle, targetAngle, dt * 11);
      if (state.dashTimer > 0) {
        state.bird.wingPhase += dt * 22;
      } else if (state.bird.flapImpulseTimer > 0) {
        state.bird.wingPhase += dt * 24;
      } else if (state.bird.gliding) {
        state.bird.wingPhase = lerp(state.bird.wingPhase, Math.PI * 0.5, dt * 8);
      } else {
        state.bird.wingPhase += dt * 11;
      }

      // Spawn encounters or Zone 4 Climax Shadow Cage
      if (!state.cage) {
        if (state.distance >= TOTAL_DISTANCE - 480) {
          spawnShadowCage();
        } else {
          state.nextSpawnX -= scrollDx;
          while (state.nextSpawnX < state.viewW + 260 && state.distance < TOTAL_DISTANCE - 680) {
            spawnChunk(state.nextSpawnX, state.zoneIndex);
          }
        }
      }

      // Update hazards & collisions
      var bx = state.bird.x;
      var by = state.bird.y;
      var br = state.bird.radius;

      for (var hi = state.hazards.length - 1; hi >= 0; hi--) {
        var hz = state.hazards[hi];
        if (hz.type === 'barbedWire') {
          hz.x1 -= scrollDx;
          hz.x2 -= scrollDx;
          hz.poleX -= scrollDx;

          // Quadratic Bezier barbed wire collision
          var midX = (hz.x1 + hz.x2) * 0.5;
          var ctrlY = hz.y1 + hz.sag * 2;
          var px0 = hz.x1;
          var py0 = hz.y1;
          for (var seg = 1; seg <= 10; seg++) {
            var u = seg / 10;
            var iu = 1 - u;
            var qx = iu * iu * hz.x1 + 2 * iu * u * midX + u * u * hz.x2;
            var qy = iu * iu * hz.y1 + 2 * iu * u * ctrlY + u * u * hz.y2;
            if (distToSegmentSq(bx, by, px0, py0, qx, qy) <= (br + 7) * (br + 7)) {
              damageBird('barbed-wire');
              break;
            }
            px0 = qx;
            py0 = qy;
          }

          if (hz.x2 < -180 && hz.poleX < -180) state.hazards.splice(hi, 1);
        } else if (hz.type === 'craneHook') {
          hz.pivotX -= scrollDx;
          var swayAngle = Math.sin(state.time * hz.freq + hz.phase) * hz.amp;
          hz.bobX = hz.pivotX + Math.sin(swayAngle) * hz.length;
          hz.bobY = hz.pivotY + Math.cos(swayAngle) * hz.length;

          // Chain + heavy hook collision
          var dxH = bx - hz.bobX;
          var dyH = by - (hz.bobY + 12);
          if (
            dxH * dxH + dyH * dyH <= (br + 17) * (br + 17) ||
            distToSegmentSq(bx, by, hz.pivotX, hz.pivotY, hz.bobX, hz.bobY) <= (br + 4) * (br + 4)
          ) {
            damageBird('crane-hook');
          }
          if (hz.pivotX < -200) state.hazards.splice(hi, 1);
        } else {
          hz.x -= scrollDx;

          if (hz.type === 'harvester') {
            hz.reelAngle -= dt * 1.4;
            var bodyTop = hz.y - hz.h;
            var hitBody = circleRectHit(bx, by, br, hz.x + 26, bodyTop + 14, hz.w - 36, hz.h - 14);
            var stack1X = hz.x + hz.stackGapX - 24;
            var stack2X = hz.x + hz.stackGapX + hz.stackGapW;
            var hitStack1 = circleRectHit(bx, by, br, stack1X, bodyTop - hz.stackH, 22, hz.stackH + 14);
            var hitStack2 = circleRectHit(bx, by, br, stack2X, bodyTop - hz.stackH, 22, hz.stackH + 14);
            if (hitBody || hitStack1 || hitStack2) {
              damageBird('machinery');
            }
          } else if (hz.type === 'truck') {
            if (circleRectHit(bx, by, br, hz.x + 8, hz.y - hz.h + 10, hz.w - 16, hz.h - 10)) {
              damageBird('machinery');
            }
            if (hz.hasDrum && circleRectHit(bx, by, br, hz.x + hz.drumOffset, hz.y - 54, 34, 54)) {
              damageBird('machinery');
            }
          } else if (hz.type === 'smokestack') {
            hz.smokeTimer -= dt;
            if (hz.smokeTimer <= 0) {
              hz.smokeTimer = 0.24;
              state.particles.push({
                kind: 'smoke',
                x: hz.x + hz.w * 0.5,
                y: hz.y - hz.h,
                vx: -25 + (Math.random() - 0.5) * 18,
                vy: -42 - Math.random() * 22,
                size: 14 + Math.random() * 10,
                life: 1.5,
                maxLife: 1.5,
                color: '#1b2028'
              });
            }
            if (circleRectHit(bx, by, br, hz.x + 6, hz.y - hz.h + 6, hz.w - 12, hz.h)) {
              damageBird('foundry-stack');
            }
          } else if (hz.type === 'rooftop') {
            if (circleRectHit(bx, by, br, hz.x + 4, hz.y - hz.h + 6, hz.w - 8, hz.h)) {
              damageBird('rooftop');
            }
            if (hz.hasWaterTower && circleRectHit(bx, by, br, hz.x + hz.w * 0.52, hz.y - hz.h - 52, 42, 52)) {
              damageBird('rooftop');
            }
          } else if (hz.type === 'spire') {
            if (hz.inverted) {
              if (circleRectHit(bx, by, br, hz.x + hz.w * 0.22, 0, hz.w * 0.56, hz.h - 16)) {
                damageBird('spire');
              }
            } else {
              if (circleRectHit(bx, by, br, hz.x + hz.w * 0.22, hz.y - hz.h + 18, hz.w * 0.56, hz.h)) {
                damageBird('spire');
              }
            }
          }

          if (hz.x + (hz.w || 220) + 120 < -140) state.hazards.splice(hi, 1);
        }
      }

      // Update sweeping volumetric searchlights
      var insideAnyCone = false;
      for (var si = state.searchlights.length - 1; si >= 0; si--) {
        var sl = state.searchlights[si];
        sl.originX -= scrollDx;
        sl.angle = sl.baseAngle + Math.sin(state.time * sl.sweepFreq + sl.phase) * sl.sweepAmp;

        var sdx = bx - sl.originX;
        var sdy = by - sl.originY;
        var sdist = Math.hypot(sdx, sdy);
        var angDiff = Math.abs(normalizeAngle(Math.atan2(sdy, sdx) - sl.angle));
        if (sdist < sl.range && angDiff < sl.halfWidth) {
          insideAnyCone = true;
          sl.alert = Math.min(1, sl.alert + dt * 3.5);
        } else {
          sl.alert = Math.max(0, sl.alert - dt * 2.4);
        }

        if (sl.originX < -sl.range - 120) state.searchlights.splice(si, 1);
      }

      if (insideAnyCone && state.dashTimer <= 0 && state.bird.invulnTimer <= 0) {
        state.bird.searchlightExposure += dt * 1.48;
        if (audio) audio.playSearchlightWarn();
        if (state.bird.searchlightExposure >= 1.0) {
          damageBird('searchlight');
        }
      } else {
        state.bird.searchlightExposure = Math.max(0, state.bird.searchlightExposure - dt * 2.4);
      }

      // Update crimson security lasers
      for (var li = state.lasers.length - 1; li >= 0; li--) {
        var lz = state.lasers[li];
        lz.x1 -= scrollDx;
        lz.x2 -= scrollDx;
        var cyclePos = (state.time + lz.phase) % lz.cycleLen;
        if (cyclePos < lz.telegraphDur) {
          lz.mode = 'telegraph';
        } else if (cyclePos < lz.telegraphDur + lz.activeDur) {
          if (lz.mode !== 'active' && lz.x1 > 0 && lz.x1 < state.viewW && audio) {
            audio.playLaserHum();
          }
          lz.mode = 'active';
        } else {
          lz.mode = 'dormant';
        }

        if (lz.mode === 'active') {
          var d2 = distToSegmentSq(bx, by, lz.x1, lz.y1, lz.x2, lz.y2);
          if (d2 <= (br + 7) * (br + 7)) {
            if (state.dashTimer > 0) {
              if (!lz.dashedThrough) {
                lz.dashedThrough = true;
                state.score += 50;
                spawnBurst(bx, by, '#5ad0ff', 8, 130);
                addFloatingText(bx + 12, by - 20, 'PHASE +50', '#5ad0ff');
              }
            } else {
              damageBird('laser');
            }
          }
        }

        if (Math.max(lz.x1, lz.x2) < -120) state.lasers.splice(li, 1);
      }

      // Update swooping shadow-crows
      for (var ci = state.crows.length - 1; ci >= 0; ci--) {
        var cr = state.crows[ci];
        cr.x -= (scrollDx * 0.62 + cr.speed * dt);
        cr.wingPhase += dt * 15;
        cr.y = clamp(cr.baseY + Math.sin(state.time * cr.freq + cr.phase) * cr.amp, 68, GROUND_Y - 76);

        if (!cr.warned && cr.x < state.viewW + 40) {
          cr.warned = true;
          if (audio) audio.playCrowCaw();
        }

        var cdx = bx - cr.x;
        var cdy = by - cr.y;
        if (cdx * cdx + cdy * cdy <= (br + 18) * (br + 18)) {
          if (state.dashTimer > 0) {
            // Shatter shadow-crow with luminous Wing-Dash!
            state.score += 150;
            state.dashEnergy = Math.min(100, state.dashEnergy + 20);
            state.hitstop = 0.045;
            state.shakeMag = 6.5;
            spawnBurst(cr.x, cr.y, '#1ca7ff', 14, 175);
            spawnFeathers(cr.x, cr.y, 7, true);
            spawnRing(cr.x, cr.y, '#5ad0ff', 44);
            addFloatingText(cr.x, cr.y - 18, 'SHADOW SHATTER +150', '#ffd24c');
            if (audio) audio.playCrowVanish();
            state.crows.splice(ci, 1);
            continue;
          } else {
            damageBird('shadow-crow');
          }
        }

        if (cr.x < -120) state.crows.splice(ci, 1);
      }

      // Update collectible azure orbs & golden light feathers
      var pickupRadius = state.dashTimer > 0 ? 44 : 26;
      for (var pi = state.pickups.length - 1; pi >= 0; pi--) {
        var pk = state.pickups[pi];
        pk.x -= scrollDx;
        pk.y = pk.baseY + Math.sin(state.time * 3.1 + pk.phase) * 7.5;

        var pdx = bx - pk.x;
        var pdy = by - pk.y;
        var distSq = pdx * pdx + pdy * pdy;
        // Soft magnetic pull when very close
        if (distSq < (pickupRadius + 30) * (pickupRadius + 30)) {
          pk.x = lerp(pk.x, bx, dt * 8);
          pk.baseY = lerp(pk.baseY, by, dt * 8);
        }
        if (distSq <= pickupRadius * pickupRadius) {
          if (pk.type === 'orb') {
            state.orbs += 1;
            state.combo = Math.min(12, state.combo + 1);
            state.comboTimer = 2.6;
            var orbPts = 25 + state.combo * 5;
            state.score += orbPts;
            state.dashEnergy = Math.min(100, state.dashEnergy + 8.5);
            spawnRing(pk.x, pk.y, '#38c6ff', 30);
            spawnBurst(pk.x, pk.y, '#2bb8ff', 6, 90);
            if (audio) audio.playOrb(state.combo - 1);
          } else {
            state.feathers += 1;
            state.score += 120;
            state.dashEnergy = Math.min(100, state.dashEnergy + 38);
            spawnRing(pk.x, pk.y, '#ffd24c', 44);
            spawnBurst(pk.x, pk.y, '#ffd24c', 12, 135);
            addFloatingText(pk.x, pk.y - 16, '+120 LIGHT', '#ffd24c');
            if (audio) audio.playFeather();
          }
          state.pickups.splice(pi, 1);
          continue;
        }

        if (pk.x < -70) state.pickups.splice(pi, 1);
      }

      // Update Climax Shadow Cage approach & shatter trigger
      if (state.cage && !state.cage.shattered) {
        var targetCageX = Math.max(state.bird.x + 150, state.viewW * 0.68);
        if (state.cage.x > targetCageX) {
          state.cage.x -= scrollDx * 0.78;
        } else {
          // Gently close remaining distance so player always reaches reunion
          state.cage.x -= scrollDx * 0.32;
        }
        state.cage.pulse += dt * 4;
        if (state.partner) {
          state.partner.x = state.cage.x;
          state.partner.y = state.cage.y + 6 + Math.sin(state.time * 4.5) * 6;
          state.partner.wingPhase += dt * 13;
        }

        var cgDx = bx - state.cage.x;
        var cgDy = by - state.cage.y;
        var hitCage = cgDx * cgDx + cgDy * cgDy <= (state.cage.radius + 26) * (state.cage.radius + 26);
        if (hitCage || state.cage.x <= state.bird.x + 22) {
          shatterShadowCage();
        }
      }

      updateRainAndAmbient(dt, scrollDx);
      updateParticles(dt, scrollDx);
    }

    function getProgress() {
      return clamp(state.distance / TOTAL_DISTANCE, 0, 1);
    }

    function getSnapshot() {
      var zone = ZONES[state.zoneIndex] || ZONES[0];
      return {
        version: 1,
        status: state.status,
        mode: state.status,
        running: state.status === 'playing',
        score: state.score,
        bestScore: Math.max(state.bestScore, state.score),
        feathers: state.feathers,
        orbs: state.orbs,
        lives: state.lives,
        maxLives: state.maxLives,
        dashEnergy: Number(state.dashEnergy.toFixed(1)),
        dashing: state.dashTimer > 0,
        stage: zone.id,
        zone: zone.id,
        zoneName: zone.name,
        progress: Number(getProgress().toFixed(4)),
        distance: Math.round(state.distance),
        totalDistance: TOTAL_DISTANCE,
        elapsed: Number(state.elapsed.toFixed(3)),
        cleared: state.cleared,
        player: {
          x: Math.round(state.bird.x),
          y: Math.round(state.bird.y),
          vy: Number(state.bird.vy.toFixed(2)),
          gliding: state.bird.gliding,
          invuln: state.bird.invulnTimer > 0
        },
        entities: {
          hazards: state.hazards.length,
          pickups: state.pickups.length,
          crows: state.crows.length,
          searchlights: state.searchlights.length,
          lasers: state.lasers.length
        }
      };
    }

    resetToReady();

    return {
      state: state,
      ZONES: ZONES,
      setViewport: setViewport,
      applySave: applySave,
      getSavePayload: getSavePayload,
      resetToReady: resetToReady,
      startRun: startRun,
      pauseGame: pauseGame,
      resumeGame: resumeGame,
      triggerFlap: triggerFlap,
      pressFlap: pressFlap,
      releaseFlap: releaseFlap,
      setPace: setPace,
      setDive: setDive,
      setDragTargetY: setDragTargetY,
      triggerDash: triggerDash,
      stepSimulation: stepSimulation,
      getProgress: getProgress,
      getSnapshot: getSnapshot
    };
  }

  window.GraylandEngine = { create: createEngine };
})();
