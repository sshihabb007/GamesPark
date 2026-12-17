/* Leo's Fortune: Gold Trail — Curved-Terrain Momentum Physics & 3-Stage Engine */
(function (global) {
  'use strict';

  var GAME_ID = 'leos-fortune';
  var SAVE_KEY = 'gamespark_leos_fortune_save_v1';
  var TOTAL_STAGES = 3;
  var STAGE_LABELS = [
    'Stage 1 · Mossy Lantern Woods',
    'Stage 2 · Clockwork Gear Mine',
    'Stage 3 · Deep Steampunk Vault'
  ];

  var PHYSICS = {
    baseRadius: 23,
    inflateScale: 1.55,
    gravity: 1140,
    floatGravity: 295,
    heavyGravity: 2650,
    maxFall: 760,
    floatMaxFall: 124,
    heavyMaxFall: 920,
    groundAccel: 1320,
    airAccel: 860,
    floatAirAccel: 940,
    maxRunSpeed: 375,
    maxSlopeSpeed: 690,
    groundFriction: 0.94,
    slopeFriction: 0.988,
    jumpImpulse: 515,
    coyoteTime: 0.13,
    jumpBufferTime: 0.13,
    comboWindow: 2.2,
    invulnDuration: 1.45,
    fallLimitY: 690
  };

  /* ================= MONOTONE CUBIC HERMITE SPLINE ================= */
  function buildSplineRun(rawKnots, defaultStyle) {
    var n = rawKnots.length;
    var xs = new Array(n);
    var ys = new Array(n);
    var styles = new Array(n);
    for (var i = 0; i < n; i++) {
      xs[i] = rawKnots[i][0];
      ys[i] = rawKnots[i][1];
      styles[i] = rawKnots[i][2] || defaultStyle || 'moss';
    }

    var d = new Array(n - 1);
    var dx = new Array(n - 1);
    for (var j = 0; j < n - 1; j++) {
      dx[j] = Math.max(1, xs[j + 1] - xs[j]);
      d[j] = (ys[j + 1] - ys[j]) / dx[j];
    }

    // Fritsch-Carlson monotone tangents (C1 smooth, zero overshoot on flat plateaus)
    var m = new Array(n);
    m[0] = d[0];
    m[n - 1] = d[n - 2];
    for (var k = 1; k < n - 1; k++) {
      if (d[k - 1] * d[k] <= 0) {
        m[k] = 0;
      } else {
        var w1 = 2 * dx[k] + dx[k - 1];
        var w2 = dx[k] + 2 * dx[k - 1];
        m[k] = (w1 + w2) / (w1 / d[k - 1] + w2 / d[k]);
      }
    }

    // Clamp steep tangents to maintain smoothness
    for (var s = 0; s < n - 1; s++) {
      if (Math.abs(d[s]) < 1e-6) {
        m[s] = 0;
        m[s + 1] = 0;
      } else {
        var a = m[s] / d[s];
        var b = m[s + 1] / d[s];
        var h = Math.hypot(a, b);
        if (h > 3) {
          var tau = 3 / h;
          m[s] = tau * a * d[s];
          m[s + 1] = tau * b * d[s];
        }
      }
    }

    return {
      minX: xs[0],
      maxX: xs[n - 1],
      xs: xs,
      ys: ys,
      ms: m,
      styles: styles,
      defaultStyle: defaultStyle || 'moss'
    };
  }

  function sampleSpline(run, x) {
    var xs = run.xs;
    var ys = run.ys;
    var ms = run.ms;
    var n = xs.length;
    if (x < xs[0] || x > xs[n - 1]) return null;

    var lo = 0;
    var hi = n - 2;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (x < xs[mid]) hi = mid - 1;
      else if (x > xs[mid + 1]) lo = mid + 1;
      else {
        lo = mid;
        break;
      }
    }
    var idx = Math.max(0, Math.min(n - 2, lo));
    var h = xs[idx + 1] - xs[idx];
    var t = h > 0 ? (x - xs[idx]) / h : 0;
    var t2 = t * t;
    var t3 = t2 * t;

    var h00 = 2 * t3 - 3 * t2 + 1;
    var h10 = t3 - 2 * t2 + t;
    var h01 = -2 * t3 + 3 * t2;
    var h11 = t3 - t2;

    var y = h00 * ys[idx] + h10 * h * ms[idx] + h01 * ys[idx + 1] + h11 * h * ms[idx + 1];

    var dh00 = 6 * t2 - 6 * t;
    var dh10 = 3 * t2 - 4 * t + 1;
    var dh01 = -6 * t2 + 6 * t;
    var dh11 = 3 * t2 - 2 * t;

    var dydx = (dh00 * ys[idx] + dh01 * ys[idx + 1]) / h + dh10 * ms[idx] + dh11 * ms[idx + 1];

    // Second derivative for crest launch detection
    var d2y = ((12 * t - 6) * ys[idx] + (-12 * t + 6) * ys[idx + 1]) / (h * h) +
      ((6 * t - 4) * ms[idx] + (6 * t - 2) * ms[idx + 1]) / h;

    var invLen = 1 / Math.sqrt(1 + dydx * dydx);
    return {
      y: y,
      slope: dydx,
      d2y: d2y,
      tx: invLen,
      ty: dydx * invLen,
      nx: dydx * invLen,
      ny: -invLen,
      style: run.styles[idx] || run.defaultStyle
    };
  }

  /* ================= COIN TRAIL HELPERS ================= */
  function coinArc(startX, endX, baseY, arcHeight, count) {
    var out = [];
    for (var i = 0; i < count; i++) {
      var u = count > 1 ? i / (count - 1) : 0.5;
      var x = startX + (endX - startX) * u;
      var y = baseY - Math.sin(u * Math.PI) * arcHeight;
      out.push({ x: Math.round(x), y: Math.round(y) });
    }
    return out;
  }

  function coinAlongRun(run, startX, endX, offsetY, count) {
    var out = [];
    for (var i = 0; i < count; i++) {
      var u = count > 1 ? i / (count - 1) : 0.5;
      var x = startX + (endX - startX) * u;
      var s = sampleSpline(run, x);
      if (s) {
        out.push({ x: Math.round(x), y: Math.round(s.y - offsetY) });
      }
    }
    return out;
  }

  /* ================= 3 HAND-CRAFTED STAGES ================= */
  function createStageDefinitions() {
    /* ---------- STAGE 1: MOSSY LANTERN WOODS ---------- */
    var s1r1 = buildSplineRun([
      [0, 300, 'moss'],
      [140, 316, 'moss'],
      [255, 344, 'track'],
      [420, 424, 'track'],
      [620, 444, 'track'],
      [810, 378, 'track'],
      [960, 310, 'track'],
      [1035, 294, 'track']
    ], 'moss');

    var s1r2 = buildSplineRun([
      [1245, 336, 'moss'],
      [1410, 336, 'moss'],
      [1580, 426, 'moss'],
      [1760, 442, 'track'],
      [1945, 374, 'moss'],
      [2120, 330, 'moss'],
      [2215, 330, 'moss']
    ], 'moss');

    // Secret brittle-plank cellar + climb back up
    var s1r2b = buildSplineRun([
      [2200, 472, 'moss'],
      [2340, 476, 'moss'],
      [2465, 424, 'track'],
      [2585, 342, 'track'],
      [2740, 342, 'moss'],
      [2870, 384, 'moss'],
      [3040, 384, 'brass'],
      [3350, 384, 'brass'],
      [3430, 362, 'track']
    ], 'moss');

    // Upper canopy coaster to goal
    var s1r3 = buildSplineRun([
      [3635, 250, 'track'],
      [3810, 260, 'track'],
      [4020, 396, 'track'],
      [4220, 412, 'track'],
      [4395, 348, 'moss'],
      [4680, 348, 'moss']
    ], 'track');

    var s1Coins = []
      .concat(coinAlongRun(s1r1, 315, 895, 42, 8))
      .concat(coinArc(1055, 1235, 278, 72, 5))
      .concat(coinArc(1585, 1815, 290, 56, 4))
      .concat(coinAlongRun(s1r2, 1610, 1795, 36, 3))
      .concat([
        { x: 2245, y: 432 }, { x: 2285, y: 436 }, { x: 2325, y: 436 },
        { x: 2365, y: 432 }, { x: 2405, y: 416 }
      ])
      .concat([
        { x: 3205, y: 342 }, { x: 3260, y: 342 }, { x: 3315, y: 342 }
      ])
      .concat([
        { x: 3530, y: 395 }, { x: 3530, y: 330 }, { x: 3530, y: 265 }, { x: 3560, y: 210 }
      ])
      .concat(coinAlongRun(s1r3, 3760, 4340, 42, 6));

    var stage1 = {
      id: 0,
      name: 'Mossy Lantern Woods',
      shortName: 'Mossy Woods',
      theme: 'woods',
      length: 4680,
      spawn: { x: 185, y: 292 },
      terrainRuns: [s1r1, s1r2, s1r2b, s1r3],
      platforms: [
        { x: 2365, y: 330, w: 220, h: 24, kind: 'timber', oneWay: true },
        { x: 3060, y: 205, w: 185, h: 36, kind: 'stone', oneWay: false }
      ],
      breakables: [
        { id: 's1_plank1', x: 2215, y: 330, w: 150, h: 22 }
      ],
      plates: [
        { id: 's1_plate1', x: 2925, y: 384, w: 72, gateId: 's1_gate1' }
      ],
      gates: [
        { id: 's1_gate1', x: 3130, y: 241, w: 34, h: 143 }
      ],
      updrafts: [
        { x: 3475, y: 540, w: 115, h: 360 }
      ],
      spikes: [
        { x: 1090, y: 560, w: 120 },
        { x: 3420, y: 560, w: 48 }
      ],
      gears: [
        // Iconic Frame-10 style monumental background cogwheels visible on Frame 1!
        { x: 675, y: 215, radius: 132, speed: 0.42, hazard: false, teeth: 20 },
        { x: 505, y: 168, radius: 60, speed: -0.92, hazard: false, teeth: 12 },
        { x: 1940, y: 175, radius: 115, speed: -0.35, hazard: false, teeth: 18 },
        { x: 3980, y: 205, radius: 128, speed: 0.38, hazard: false, teeth: 20 },
        // Gameplay hazard cogwheel hovering above valley
        { x: 1700, y: 314, radius: 50, speed: -1.35, hazard: true, teeth: 14 }
      ],
      pistons: [],
      lanterns: [
        { x: 235, y: 192, chainLen: 260, radius: 260, intensity: 1.0 },
        { x: 740, y: 220, chainLen: 280, radius: 250, intensity: 0.92 },
        { x: 1700, y: 195, chainLen: 250, radius: 240, intensity: 0.85 },
        { x: 2310, y: 392, chainLen: 70, radius: 185, intensity: 0.9 },
        { x: 2960, y: 245, chainLen: 260, radius: 240, intensity: 0.92 },
        { x: 3530, y: 165, chainLen: 220, radius: 240, intensity: 0.9 },
        { x: 4080, y: 235, chainLen: 260, radius: 260, intensity: 0.95 },
        { x: 4480, y: 210, chainLen: 250, radius: 280, intensity: 1.0 }
      ],
      checkpoints: [
        { id: 's1_cp1', x: 1345, y: 238, chainLen: 240, spawnX: 1345, spawnY: 306 },
        { id: 's1_cp2', x: 2690, y: 240, chainLen: 240, spawnX: 2690, spawnY: 312 }
      ],
      coins: s1Coins,
      goal: { x: 4510, y: 348, kind: 'arch' }
    };

    /* ---------- STAGE 2: CLOCKWORK GEAR MINE ---------- */
    var s2r1 = buildSplineRun([
      [0, 268, 'track'],
      [155, 290, 'track'],
      [340, 392, 'track'],
      [585, 456, 'track'],
      [835, 412, 'track'],
      [1045, 318, 'track'],
      [1150, 286, 'track']
    ], 'track');

    var s2r2 = buildSplineRun([
      [1425, 342, 'track'],
      [1625, 342, 'moss'],
      [1820, 326, 'track'],
      [2050, 458, 'track'],
      [2260, 482, 'track'],
      [2465, 368, 'track'],
      [2565, 338, 'track']
    ], 'track');

    // Secret brittle-floor mine alcove + checkpoint 2 approach
    var s2r2b = buildSplineRun([
      [2545, 480, 'moss'],
      [2715, 474, 'track'],
      [2835, 395, 'track'],
      [2965, 385, 'brass']
    ], 'track');

    // Lower shaft past steam updraft through locked gate
    var s2r3 = buildSplineRun([
      [3145, 398, 'brass'],
      [3420, 398, 'brass'],
      [3790, 398, 'track'],
      [3990, 392, 'track'],
      [4205, 466, 'track'],
      [4445, 434, 'track'],
      [4580, 355, 'track']
    ], 'track');

    // Final stretch after second steam updraft to Brass Gearlift
    var s2r4 = buildSplineRun([
      [4835, 326, 'track'],
      [5010, 344, 'brass'],
      [5360, 326, 'brass']
    ], 'brass');

    var s2Coins = []
      .concat(coinAlongRun(s2r1, 355, 965, 38, 7))
      .concat(coinArc(1165, 1415, 264, 70, 5))
      .concat(coinArc(2095, 2415, 336, 76, 5))
      .concat([
        { x: 2600, y: 438 }, { x: 2645, y: 440 }, { x: 2690, y: 436 }, { x: 2735, y: 422 }
      ])
      .concat([
        { x: 3055, y: 410 }, { x: 3055, y: 345 }, { x: 3055, y: 275 },
        { x: 3255, y: 185 }, { x: 3325, y: 185 }, { x: 3395, y: 185 }
      ])
      .concat(coinAlongRun(s2r3, 4050, 4490, 40, 6))
      .concat([
        { x: 4710, y: 410 }, { x: 4710, y: 345 }, { x: 4710, y: 278 }
      ])
      .concat(coinAlongRun(s2r4, 4885, 5145, 42, 5));

    var stage2 = {
      id: 1,
      name: 'Clockwork Gear Mine',
      shortName: 'Gear Mine',
      theme: 'mine',
      length: 5360,
      spawn: { x: 175, y: 265 },
      terrainRuns: [s2r1, s2r2, s2r2b, s2r3, s2r4],
      platforms: [
        { x: 1255, y: 346, w: 105, h: 22, kind: 'timber', oneWay: true },
        { x: 2715, y: 338, w: 185, h: 22, kind: 'timber', oneWay: true },
        // Upper catwalk holding the mine pressure plate
        { x: 3180, y: 228, w: 440, h: 24, kind: 'timber', oneWay: true },
        // Solid stone lintel above gate
        { x: 3630, y: 215, w: 120, h: 42, kind: 'stone', oneWay: false }
      ],
      breakables: [
        { id: 's2_plank1', x: 2565, y: 338, w: 150, h: 22 }
      ],
      plates: [
        { id: 's2_plate1', x: 3490, y: 228, w: 74, gateId: 's2_gate1' }
      ],
      gates: [
        { id: 's2_gate1', x: 3668, y: 257, w: 36, h: 141 }
      ],
      updrafts: [
        { x: 2995, y: 545, w: 120, h: 390 },
        { x: 4645, y: 545, w: 125, h: 350 }
      ],
      spikes: [
        { x: 2175, y: 470, w: 125 }
      ],
      gears: [
        // Frame 10 homage! Huge rotating spiked brass cogwheel hovering dramatically over the U-curve!
        { x: 700, y: 245, radius: 96, speed: 0.72, hazard: true, teeth: 18 },
        { x: 520, y: 175, radius: 64, speed: -1.08, hazard: false, teeth: 12 },
        { x: 1620, y: 180, radius: 138, speed: 0.35, hazard: false, teeth: 22 },
        { x: 2300, y: 205, radius: 112, speed: -0.46, hazard: false, teeth: 18 },
        { x: 3380, y: 332, radius: 118, speed: 0.38, hazard: false, teeth: 18 },
        { x: 4980, y: 180, radius: 126, speed: -0.42, hazard: false, teeth: 20 },
        // Gameplay hazards
        { x: 1310, y: 455, radius: 44, speed: -1.65, hazard: true, teeth: 12, patrolAxis: 'x', patrolRange: 75, patrolSpeed: 1.5, patrolPhase: 0 },
        { x: 4135, y: 315, radius: 58, speed: -1.4, hazard: true, teeth: 14 },
        { x: 4435, y: 300, radius: 50, speed: 1.55, hazard: true, teeth: 14, patrolAxis: 'y', patrolRange: 48, patrolSpeed: 1.7, patrolPhase: 1.1 }
      ],
      pistons: [],
      lanterns: [
        { x: 240, y: 178, chainLen: 230, radius: 260, intensity: 1.0 },
        { x: 525, y: 280, chainLen: 260, radius: 270, intensity: 1.0 },
        { x: 930, y: 210, chainLen: 240, radius: 245, intensity: 0.95 },
        { x: 2080, y: 240, chainLen: 250, radius: 260, intensity: 0.95 },
        { x: 2645, y: 398, chainLen: 65, radius: 175, intensity: 0.9 },
        { x: 3055, y: 185, chainLen: 210, radius: 250, intensity: 0.95 },
        { x: 3480, y: 145, chainLen: 180, radius: 230, intensity: 0.95 },
        { x: 4280, y: 225, chainLen: 250, radius: 260, intensity: 0.95 },
        { x: 5180, y: 195, chainLen: 240, radius: 280, intensity: 1.0 }
      ],
      checkpoints: [
        { id: 's2_cp1', x: 1550, y: 238, chainLen: 240, spawnX: 1550, spawnY: 312 },
        { id: 's2_cp2', x: 2885, y: 265, chainLen: 260, spawnX: 2885, spawnY: 356 },
        { id: 's2_cp3', x: 3860, y: 278, chainLen: 260, spawnX: 3860, spawnY: 368 }
      ],
      coins: s2Coins,
      goal: { x: 5210, y: 326, kind: 'lift' }
    };

    /* ---------- STAGE 3: DEEP STEAMPUNK VAULT ---------- */
    var s3r1 = buildSplineRun([
      [0, 232, 'brass'],
      [150, 250, 'brass'],
      [350, 355, 'track'],
      [620, 446, 'track'],
      [885, 386, 'track'],
      [1085, 286, 'track'],
      [1210, 272, 'brass']
    ], 'brass');

    var s3r2 = buildSplineRun([
      [2045, 342, 'brass'],
      [2260, 352, 'brass'],
      [2460, 405, 'track'],
      [2595, 405, 'brass']
    ], 'brass');

    var s3r2b = buildSplineRun([
      [2575, 520, 'moss'],
      [2735, 515, 'brass'],
      [2855, 424, 'track'],
      [3040, 388, 'brass'],
      [3430, 388, 'brass']
    ], 'brass');

    // Lower deck under Vault Seal balcony leading to final gate
    var s3r3 = buildSplineRun([
      [3920, 396, 'brass'],
      [4480, 396, 'brass'],
      [4575, 376, 'track']
    ], 'brass');

    // Triumphant final coaster swoop to Grand Gold Treasure Chest!
    var s3r4 = buildSplineRun([
      [4930, 310, 'track'],
      [5145, 412, 'track'],
      [5360, 416, 'track'],
      [5540, 336, 'brass'],
      [5920, 336, 'brass']
    ], 'brass');

    var s3Coins = []
      .concat(coinAlongRun(s3r1, 315, 1085, 42, 8))
      .concat([
        { x: 1385, y: 265 }, { x: 1435, y: 255 },
        { x: 1625, y: 245 }, { x: 1675, y: 255 },
        { x: 1865, y: 265 }, { x: 1915, y: 275 }
      ])
      .concat([
        { x: 2625, y: 478 }, { x: 2665, y: 482 }, { x: 2705, y: 480 }, { x: 2745, y: 474 }, { x: 2785, y: 454 }
      ])
      .concat([
        { x: 2410, y: 315 }, { x: 2470, y: 295 }, { x: 2985, y: 312 }, { x: 3060, y: 312 }, { x: 3135, y: 312 }
      ])
      .concat([
        { x: 3530, y: 365 }, { x: 3530, y: 295 },
        { x: 3680, y: 205 }, { x: 3745, y: 195 },
        { x: 3825, y: 335 }, { x: 3825, y: 265 }, { x: 3985, y: 198 }
      ])
      .concat(coinAlongRun(s3r4, 5015, 5585, 44, 8));

    var stage3 = {
      id: 2,
      name: 'Deep Steampunk Vault',
      shortName: 'Gold Vault',
      theme: 'vault',
      length: 5920,
      spawn: { x: 175, y: 222 },
      terrainRuns: [s3r1, s3r2, s3r2b, s3r3, s3r4],
      platforms: [
        { x: 2745, y: 405, w: 150, h: 22, kind: 'brass', oneWay: true },
        // Treasury Control Balcony (holds Vault Seal Plate)
        { x: 3945, y: 244, w: 340, h: 24, kind: 'brass', oneWay: true },
        // Heavy lintel above Treasury Gate
        { x: 4285, y: 212, w: 125, h: 42, kind: 'stone', oneWay: false }
      ],
      breakables: [
        { id: 's3_plank1', x: 2595, y: 405, w: 150, h: 22 }
      ],
      plates: [
        { id: 's3_plate1', x: 4125, y: 244, w: 76, gateId: 's3_gate1' }
      ],
      gates: [
        { id: 's3_gate1', x: 4325, y: 254, w: 38, h: 142 }
      ],
      updrafts: [
        { x: 3455, y: 545, w: 135, h: 385 },
        { x: 3785, y: 545, w: 135, h: 380 }
      ],
      spikes: [
        { x: 1320, y: 565, w: 660 }
      ],
      gears: [
        // Cathedral-scale gilded background clockwork
        { x: 640, y: 205, radius: 148, speed: 0.34, hazard: false, teeth: 24 },
        { x: 860, y: 175, radius: 84, speed: -0.60, hazard: false, teeth: 14 },
        { x: 1650, y: 165, radius: 135, speed: -0.32, hazard: false, teeth: 22 },
        { x: 2700, y: 210, radius: 140, speed: 0.36, hazard: false, teeth: 22 },
        { x: 4120, y: 150, radius: 130, speed: -0.35, hazard: false, teeth: 20 },
        { x: 5420, y: 195, radius: 145, speed: 0.32, hazard: false, teeth: 24 },
        // Rail-patrolling & hovering hazard saw-gears
        { x: 2450, y: 315, radius: 48, speed: -1.7, hazard: true, teeth: 14, patrolAxis: 'y', patrolRange: 54, patrolSpeed: 1.6, patrolPhase: 0 },
        { x: 3060, y: 332, radius: 46, speed: 1.8, hazard: true, teeth: 14, patrolAxis: 'x', patrolRange: 105, patrolSpeed: 1.45, patrolPhase: 0.7 },
        { x: 3695, y: 365, radius: 52, speed: -1.55, hazard: true, teeth: 14 }
      ],
      pistons: [
        { id: 's3_p1', x: 1355, y: 356, w: 112, h: 28, axis: 'y', range: 52, speed: 1.55, phase: 0 },
        { id: 's3_p2', x: 1595, y: 340, w: 112, h: 28, axis: 'y', range: 58, speed: 1.55, phase: 2.1 },
        { id: 's3_p3', x: 1835, y: 356, w: 112, h: 28, axis: 'y', range: 52, speed: 1.55, phase: 4.2 },
        { id: 's3_p4', x: 4720, y: 352, w: 120, h: 28, axis: 'x', range: 95, speed: 1.35, phase: 0.4 }
      ],
      lanterns: [
        { x: 235, y: 155, chainLen: 220, radius: 260, intensity: 1.0 },
        { x: 650, y: 245, chainLen: 260, radius: 270, intensity: 1.0 },
        { x: 1650, y: 185, chainLen: 220, radius: 280, intensity: 0.92 },
        { x: 2675, y: 445, chainLen: 60, radius: 185, intensity: 0.9 },
        { x: 3060, y: 205, chainLen: 220, radius: 260, intensity: 0.92 },
        { x: 3675, y: 165, chainLen: 210, radius: 250, intensity: 0.92 },
        { x: 4125, y: 145, chainLen: 180, radius: 240, intensity: 0.95 },
        { x: 5260, y: 215, chainLen: 250, radius: 270, intensity: 0.98 },
        { x: 5690, y: 185, chainLen: 240, radius: 310, intensity: 1.0 }
      ],
      checkpoints: [
        { id: 's3_cp1', x: 2130, y: 238, chainLen: 240, spawnX: 2130, spawnY: 312 },
        { id: 's3_cp2', x: 3325, y: 265, chainLen: 260, spawnX: 3325, spawnY: 358 },
        { id: 's3_cp3', x: 4465, y: 275, chainLen: 260, spawnX: 4465, spawnY: 366 }
      ],
      coins: s3Coins,
      goal: { x: 5720, y: 336, kind: 'chest' }
    };

    return [stage1, stage2, stage3];
  }

  /* ================= PERSISTENCE ================= */
  function clampStage(n) {
    return Math.max(1, Math.min(TOTAL_STAGES, Math.floor(n || 1)));
  }

  function getStageLabel(stageNum) {
    return STAGE_LABELS[clampStage(stageNum) - 1] || ('Stage ' + clampStage(stageNum));
  }

  function hasNum(obj, key) {
    return obj && obj[key] !== undefined && obj[key] !== null && Number.isFinite(Number(obj[key]));
  }

  function parseLastPlayed(val) {
    if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0, Math.floor(val));
    if (typeof val === 'string' && val) {
      var ms = Date.parse(val);
      if (Number.isFinite(ms)) return Math.max(0, Math.floor(ms));
    }
    return 0;
  }

  var SAVE_DEFAULTS = {
    bestScore: 0,
    stage: 1,
    currentStage: 1,
    currentStageLabel: STAGE_LABELS[0],
    totalStages: TOTAL_STAGES,
    cleared: false,
    clearedCount: 0,
    lastScore: 0,
    plays: 0,
    lastPlayed: 0,
    inProgress: false
  };

  function normalizeSave(raw) {
    var src = raw && typeof raw === 'object' ? raw : {};
    var bestScore = hasNum(src, 'bestScore') ? Math.max(0, Math.floor(Number(src.bestScore))) : 0;
    var cleared = !!src.cleared;
    var highestStage = cleared
      ? TOTAL_STAGES
      : hasNum(src, 'stage')
        ? clampStage(Number(src.stage))
        : 1;
    var currentStage = hasNum(src, 'currentStage')
      ? clampStage(Number(src.currentStage))
      : highestStage;
    var stage = Math.max(highestStage, currentStage);
    var clearedCount = cleared
      ? TOTAL_STAGES
      : hasNum(src, 'clearedCount')
        ? Math.max(0, Math.min(TOTAL_STAGES, Math.floor(Number(src.clearedCount))))
        : Math.max(0, highestStage - 1);
    var lastScore = hasNum(src, 'lastScore') ? Math.max(0, Math.floor(Number(src.lastScore))) : 0;
    var plays = hasNum(src, 'plays') ? Math.max(0, Math.floor(Number(src.plays))) : 0;
    var lastPlayed = parseLastPlayed(src.lastPlayed);
    var inProgress = !!src.inProgress;

    return {
      bestScore: bestScore,
      stage: stage,
      currentStage: currentStage,
      currentStageLabel: getStageLabel(currentStage),
      totalStages: TOTAL_STAGES,
      cleared: cleared,
      clearedCount: clearedCount,
      lastScore: lastScore,
      plays: plays,
      lastPlayed: lastPlayed,
      inProgress: inProgress
    };
  }

  function createStorageAdapter() {
    if (typeof global.createGameStorage === 'function') {
      return global.createGameStorage({
        gameId: GAME_ID,
        key: SAVE_KEY,
        defaults: SAVE_DEFAULTS,
        normalize: normalizeSave
      });
    }
    var cache = normalizeSave(null);
    return {
      load: function () {
        try {
          var raw = global.localStorage && global.localStorage.getItem(SAVE_KEY);
          cache = normalizeSave(raw ? JSON.parse(raw) : null);
        } catch (_) {
          cache = normalizeSave(null);
        }
        return Object.assign({}, cache);
      },
      save: function (data) {
        cache = normalizeSave(data);
        try {
          if (global.localStorage) global.localStorage.setItem(SAVE_KEY, JSON.stringify(cache));
        } catch (_) {}
        return Object.assign({}, cache);
      },
      saveThrottled: function (data) {
        return this.save(data);
      },
      hydrate: function () {
        return Promise.resolve(null);
      },
      attachLifecycleFlush: function () {
        return function () {};
      },
      flush: function (data) {
        return this.save(data || cache);
      },
      getLatest: function () {
        return Object.assign({}, cache);
      }
    };
  }

  /* ================= MAIN ENGINE INSTANCE ================= */
  function createEngine(audio, hooks) {
    var stageDefs = createStageDefinitions();
    var storage = createStorageAdapter();
    var save = storage.load();
    var callbacks = hooks || {};

    var state = {
      mode: 'title', // 'title' | 'playing' | 'paused' | 'stage_clear' | 'victory' | 'gameover'
      stageIndex: Math.max(0, Math.min(stageDefs.length - 1, save.currentStage - 1)),
      stage: null,
      time: 0,
      stageTime: 0,
      score: 0,
      runScoreBase: 0,
      bestScore: save.bestScore,
      unlockedStage: save.stage,
      currentStage: save.currentStage,
      currentStageLabel: save.currentStageLabel,
      cleared: save.cleared,
      clearedCount: save.clearedCount,
      lastScore: save.lastScore,
      plays: save.plays,
      lastPlayed: save.lastPlayed,
      inProgress: save.inProgress,
      save: save,
      lives: 3,
      coinsCollected: 0,
      totalCoins: 0,
      combo: 0,
      comboTimer: 0,
      maxCombo: 0,
      allCoinsBonus: false,
      activeCheckpoint: null,
      camera: { x: 460, y: 280, shake: 0, shakeX: 0, shakeY: 0 },
      player: null,
      coins: [],
      breakables: [],
      plates: [],
      gates: [],
      gears: [],
      pistons: [],
      checkpoints: [],
      particles: [],
      popups: [],
      ambientMotes: [],
      input: {
        left: false,
        right: false,
        inflate: false,
        drop: false,
        inflatePressed: false,
        dropPressed: false
      }
    };

    function emit(name, payload) {
      if (callbacks[name]) callbacks[name](payload);
    }

    function spawnParticles(x, y, count, opts) {
      var o = opts || {};
      for (var i = 0; i < count; i++) {
        var ang = o.angle != null ? o.angle + (Math.random() - 0.5) * (o.spread || 1.2) : Math.random() * Math.PI * 2;
        var spd = (o.speedMin || 40) + Math.random() * ((o.speedMax || 180) - (o.speedMin || 40));
        state.particles.push({
          x: x + (Math.random() - 0.5) * (o.jitter || 6),
          y: y + (Math.random() - 0.5) * (o.jitter || 6),
          vx: Math.cos(ang) * spd + (o.vxBias || 0),
          vy: Math.sin(ang) * spd + (o.vyBias || 0),
          life: (o.lifeMin || 0.3) + Math.random() * ((o.lifeMax || 0.7) - (o.lifeMin || 0.3)),
          maxLife: o.lifeMax || 0.7,
          size: (o.sizeMin || 2.5) + Math.random() * ((o.sizeMax || 6) - (o.sizeMin || 2.5)),
          color: o.colors ? o.colors[i % o.colors.length] : (o.color || '#ffe47a'),
          kind: o.kind || 'dot', // 'dot' | 'ring' | 'splinter' | 'steam' | 'spark'
          gravity: o.gravity != null ? o.gravity : 260,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 9
        });
      }
      if (state.particles.length > 260) {
        state.particles.splice(0, state.particles.length - 260);
      }
    }

    function addPopup(x, y, text, color) {
      state.popups.push({
        x: x,
        y: y,
        text: text,
        color: color || '#ffe888',
        life: 0.95,
        maxLife: 0.95
      });
    }

    function initAmbientMotes(length) {
      state.ambientMotes = [];
      var count = 58;
      for (var i = 0; i < count; i++) {
        state.ambientMotes.push({
          x: Math.random() * length,
          y: 70 + Math.random() * 440,
          r: 1.2 + Math.random() * 2.4,
          phase: Math.random() * Math.PI * 2,
          speed: 0.4 + Math.random() * 0.9,
          driftX: (Math.random() - 0.5) * 14
        });
      }
    }

    function createPlayer(spawnX, spawnY) {
      return {
        x: spawnX,
        y: spawnY,
        vx: 0,
        vy: 0,
        radius: PHYSICS.baseRadius,
        grounded: false,
        groundStyle: 'moss',
        groundNx: 0,
        groundNy: -1,
        groundTx: 1,
        groundTy: 0,
        coyoteTimer: 0,
        jumpBuffer: 0,
        inflateAmount: 0,
        heavyAmount: 0,
        isInflating: false,
        isHeavy: false,
        squashX: 1,
        squashY: 1,
        rollAngle: 0,
        facing: 1,
        lookX: 1,
        lookY: 0,
        blinkTimer: 2.2,
        blinkDur: 0,
        invulnTimer: 0,
        hurtTimer: 0,
        inUpdraft: false,
        boostGlow: 0,
        onPistonId: null
      };
    }

    function loadStage(stageIndex, keepRunScore) {
      var idx = Math.max(0, Math.min(stageDefs.length - 1, stageIndex | 0));
      var def = stageDefs[idx];
      state.stageIndex = idx;
      state.stage = def;
      state.stageTime = 0;
      state.lives = 3;
      state.combo = 0;
      state.comboTimer = 0;
      state.maxCombo = 0;
      state.allCoinsBonus = false;
      if (!keepRunScore) {
        state.runScoreBase = 0;
        state.score = 0;
      } else {
        state.runScoreBase = state.score;
      }

      state.coins = def.coins.map(function (c, i) {
        return {
          id: i,
          x: c.x,
          y: c.y,
          collected: false,
          phase: i * 0.48
        };
      });
      state.coinsCollected = 0;
      state.totalCoins = state.coins.length;

      state.breakables = def.breakables.map(function (b) {
        return { id: b.id, x: b.x, y: b.y, w: b.w, h: b.h, broken: false, jitter: 0 };
      });

      state.plates = def.plates.map(function (p) {
        return { id: p.id, x: p.x, y: p.y, w: p.w, gateId: p.gateId, pressed: false, pressAnim: 0, hintPulse: 0 };
      });

      state.gates = def.gates.map(function (g) {
        return { id: g.id, x: g.x, y: g.y, w: g.w, h: g.h, open: false, openAnim: 0 };
      });

      state.gears = def.gears.map(function (g) {
        return {
          baseX: g.x,
          baseY: g.y,
          x: g.x,
          y: g.y,
          radius: g.radius,
          speed: g.speed,
          angle: Math.random() * Math.PI * 2,
          hazard: !!g.hazard,
          teeth: g.teeth || 16,
          patrolAxis: g.patrolAxis || null,
          patrolRange: g.patrolRange || 0,
          patrolSpeed: g.patrolSpeed || 0,
          patrolPhase: g.patrolPhase || 0
        };
      });

      state.pistons = def.pistons.map(function (p) {
        return {
          id: p.id,
          baseX: p.x,
          baseY: p.y,
          x: p.x,
          y: p.y,
          prevX: p.x,
          prevY: p.y,
          w: p.w,
          h: p.h,
          axis: p.axis,
          range: p.range,
          speed: p.speed,
          phase: p.phase
        };
      });

      state.checkpoints = def.checkpoints.map(function (cp) {
        return {
          id: cp.id,
          x: cp.x,
          y: cp.y,
          chainLen: cp.chainLen,
          spawnX: cp.spawnX,
          spawnY: cp.spawnY,
          active: false,
          igniteAnim: 0
        };
      });

      state.activeCheckpoint = { x: def.spawn.x, y: def.spawn.y };
      state.player = createPlayer(def.spawn.x, def.spawn.y);
      snapPlayerToGround(state.player);

      // Frame the opening vista immediately so Frame 1 shows Leo, curved track, coins & cogwheel!
      state.camera.x = Math.max(460, state.player.x + 275);
      state.camera.y = 295;
      state.camera.shake = 0;
      state.camera.shakeX = 0;
      state.camera.shakeY = 0;

      state.particles = [];
      state.popups = [];
      initAmbientMotes(def.length);
      clearInputs();
      emit('hudChange');
    }

    function snapPlayerToGround(p) {
      var runs = state.stage.terrainRuns;
      for (var i = 0; i < runs.length; i++) {
        var sample = sampleSpline(runs[i], p.x);
        if (sample && Math.abs(sample.y - (p.y + p.radius)) < 90) {
          p.y = sample.y - p.radius;
          p.grounded = true;
          p.groundStyle = sample.style;
          p.groundNx = sample.nx;
          p.groundNy = sample.ny;
          p.groundTx = sample.tx;
          p.groundTy = sample.ty;
          return;
        }
      }
    }

    function clearInputs() {
      state.input.left = false;
      state.input.right = false;
      state.input.inflate = false;
      state.input.drop = false;
      state.input.inflatePressed = false;
      state.input.dropPressed = false;
    }

    function setInput(action, active) {
      var prev = !!state.input[action];
      state.input[action] = !!active;
      if (active && !prev) {
        if (action === 'inflate') state.input.inflatePressed = true;
        if (action === 'drop') state.input.dropPressed = true;
      }
    }

    function syncStateFromSave(nextSave) {
      save = normalizeSave(nextSave);
      state.save = save;
      state.bestScore = save.bestScore;
      state.unlockedStage = save.stage;
      state.currentStage = save.currentStage;
      state.currentStageLabel = save.currentStageLabel;
      state.cleared = save.cleared;
      state.clearedCount = save.clearedCount;
      state.lastScore = save.lastScore;
      state.plays = save.plays;
      state.lastPlayed = save.lastPlayed;
      state.inProgress = save.inProgress;
      return save;
    }

    function start(stageIndex) {
      var isStageAdvance = false;
      if (typeof stageIndex === 'number' && !isNaN(stageIndex)) {
        loadStage(stageIndex, false);
      } else if (!state.stage) {
        loadStage(Math.max(0, Math.min(stageDefs.length - 1, (state.currentStage || 1) - 1)), false);
      } else if (state.mode === 'gameover' || state.mode === 'victory') {
        loadStage(state.mode === 'victory' ? 0 : state.stageIndex, false);
      } else if (state.mode === 'stage_clear') {
        var next = Math.min(stageDefs.length - 1, state.stageIndex + 1);
        loadStage(next, true);
        isStageAdvance = true;
      }
      state.mode = 'playing';
      clearInputs();
      var activeStageNum = state.stageIndex + 1;
      syncStateFromSave({
        bestScore: Math.max(state.bestScore, state.score),
        stage: Math.max(state.unlockedStage, activeStageNum),
        currentStage: activeStageNum,
        cleared: state.cleared,
        clearedCount: state.clearedCount,
        lastScore: isStageAdvance ? state.score : 0,
        plays: isStageAdvance ? state.plays : (state.plays || 0) + 1,
        lastPlayed: Date.now(),
        inProgress: true
      });
      storage.save(save);
      emit('modeChange', state.mode);
      emit('hudChange');
    }

    function reset(stageIndex) {
      var target = typeof stageIndex === 'number' && !isNaN(stageIndex) ? stageIndex : state.stageIndex;
      loadStage(target, false);
      if (state.mode !== 'title') {
        state.mode = 'playing';
        var activeStageNum = state.stageIndex + 1;
        syncStateFromSave({
          bestScore: Math.max(state.bestScore, state.score),
          stage: Math.max(state.unlockedStage, activeStageNum),
          currentStage: activeStageNum,
          cleared: state.cleared,
          clearedCount: state.clearedCount,
          lastScore: 0,
          plays: (state.plays || 0) + 1,
          lastPlayed: Date.now(),
          inProgress: true
        });
        storage.save(save);
      }
      emit('modeChange', state.mode);
      emit('hudChange');
    }

    function setPaused(paused) {
      if (paused && state.mode === 'playing') {
        state.mode = 'paused';
        clearInputs();
        if (audio) audio.silenceLoop();
        flushSave();
        emit('modeChange', state.mode);
      } else if (!paused && state.mode === 'paused') {
        state.mode = 'playing';
        emit('modeChange', state.mode);
      }
    }

    function goToTitle() {
      if (state.mode === 'playing' || state.mode === 'paused') {
        flushSave();
      }
      state.mode = 'title';
      clearInputs();
      if (audio) audio.silenceLoop();
      loadStage(Math.max(0, Math.min(stageDefs.length - 1, (state.currentStage || 1) - 1)), false);
      emit('modeChange', state.mode);
    }

    function getFlushPayload() {
      if (state.mode === 'title') {
        if (!save.plays && !save.bestScore && save.currentStage === 1 && !save.cleared && !save.inProgress) {
          return null;
        }
        return save;
      }
      if (state.mode === 'playing' || state.mode === 'paused') {
        var activeStageNum = state.stageIndex + 1;
        syncStateFromSave({
          bestScore: Math.max(state.bestScore, state.score),
          stage: Math.max(state.unlockedStage, activeStageNum),
          currentStage: activeStageNum,
          cleared: state.cleared,
          clearedCount: state.clearedCount,
          lastScore: state.score,
          plays: state.plays,
          lastPlayed: Date.now(),
          inProgress: true
        });
      }
      return save;
    }

    function flushSave() {
      var payload = getFlushPayload();
      if (!payload) return save;
      syncStateFromSave(storage.save(payload));
      return save;
    }

    function applyRecoveredSave(recovered) {
      syncStateFromSave(recovered);
      if (state.mode === 'title') {
        loadStage(Math.max(0, Math.min(stageDefs.length - 1, save.currentStage - 1)), false);
      }
      emit('modeChange', state.mode);
      emit('hudChange');
      return save;
    }

    function persistProgress(extraCleared, opts) {
      var extra = opts || {};
      var nextCurrent = typeof extra.currentStage === 'number'
        ? clampStage(extra.currentStage)
        : clampStage(state.stageIndex + 1);
      var reached = Math.max(state.unlockedStage, clampStage(state.stageIndex + 1), nextCurrent, extraCleared ? TOTAL_STAGES : 1);
      var nextCleared = !!(state.cleared || extraCleared);
      var nextClearedCount = nextCleared
        ? TOTAL_STAGES
        : Math.max(state.clearedCount || 0, typeof extra.clearedCount === 'number' ? Math.floor(extra.clearedCount) : 0);
      syncStateFromSave({
        bestScore: Math.max(state.bestScore, state.score),
        stage: reached,
        currentStage: nextCurrent,
        cleared: nextCleared,
        clearedCount: nextClearedCount,
        lastScore: state.score,
        plays: state.plays,
        lastPlayed: Date.now(),
        inProgress: typeof extra.inProgress === 'boolean' ? extra.inProgress : state.inProgress
      });
      storage.save(save);
    }

    function addScore(points) {
      state.score += Math.round(points);
      var beatBest = state.score > state.bestScore;
      var activeStageNum = state.stageIndex + 1;
      syncStateFromSave({
        bestScore: Math.max(state.bestScore, state.score),
        stage: Math.max(state.unlockedStage, activeStageNum),
        currentStage: activeStageNum,
        cleared: state.cleared,
        clearedCount: state.clearedCount,
        lastScore: state.score,
        plays: state.plays,
        lastPlayed: Date.now(),
        inProgress: state.mode === 'playing' || state.mode === 'paused' || state.mode === 'stage_clear'
      });
      if (beatBest) {
        storage.save(save);
      } else {
        storage.saveThrottled(save, 2500);
      }
    }

    function triggerCameraShake(amount) {
      state.camera.shake = Math.max(state.camera.shake, amount);
    }

    function damagePlayer(reason) {
      var p = state.player;
      if (p.invulnTimer > 0 && reason !== 'chasm') return;

      state.lives -= 1;
      state.combo = 0;
      state.comboTimer = 0;
      if (audio) audio.playHurt();
      triggerCameraShake(11);
      spawnParticles(p.x, p.y, 18, {
        colors: ['#75d459', '#3a9b46', '#ffe47a', '#ffffff'],
        speedMin: 80,
        speedMax: 240,
        sizeMin: 3,
        sizeMax: 7,
        lifeMin: 0.35,
        lifeMax: 0.7
      });

      if (state.lives <= 0) {
        state.mode = 'gameover';
        if (audio) audio.silenceLoop();
        persistProgress(false, {
          currentStage: state.stageIndex + 1,
          inProgress: false
        });
        emit('modeChange', state.mode);
        emit('hudChange');
        return;
      }

      // Respawn smoothly at last active lantern checkpoint
      var cp = state.activeCheckpoint || state.stage.spawn;
      p.x = cp.x;
      p.y = cp.y - 16;
      p.vx = 0;
      p.vy = 0;
      p.grounded = false;
      p.inflateAmount = 0;
      p.heavyAmount = 0;
      p.invulnTimer = PHYSICS.invulnDuration;
      p.hurtTimer = 0.4;
      p.squashX = 1.25;
      p.squashY = 0.78;
      snapPlayerToGround(p);
      emit('toast', 'Respawned at Lantern');
      emit('hudChange');
    }

    function completeStage() {
      var isFinal = state.stageIndex >= stageDefs.length - 1;
      var allCollected = state.coinsCollected >= state.totalCoins && state.totalCoins > 0;
      state.allCoinsBonus = allCollected;
      if (allCollected) {
        state.score += 2500;
      }
      // Time bonus
      var speedBonus = Math.max(200, Math.round(1500 - state.stageTime * 12));
      state.score += speedBonus;

      if (!isFinal) {
        var nextStageNum = Math.min(TOTAL_STAGES, state.stageIndex + 2);
        persistProgress(false, {
          currentStage: nextStageNum,
          clearedCount: Math.max(state.clearedCount || 0, state.stageIndex + 1),
          inProgress: true
        });
      } else {
        persistProgress(true, {
          currentStage: TOTAL_STAGES,
          clearedCount: TOTAL_STAGES,
          inProgress: false
        });
      }

      if (audio) {
        audio.silenceLoop();
        audio.playStageClear(isFinal);
      }

      // Golden treasure celebration particles!
      var gx = state.stage.goal.x;
      var gy = state.stage.goal.y - 36;
      spawnParticles(gx, gy, 36, {
        colors: ['#fff2a6', '#f6c343', '#75d459', '#ffffff'],
        speedMin: 110,
        speedMax: 340,
        vyBias: -140,
        sizeMin: 3,
        sizeMax: 8,
        lifeMin: 0.6,
        lifeMax: 1.3
      });

      state.mode = isFinal ? 'victory' : 'stage_clear';
      clearInputs();
      emit('modeChange', state.mode);
      emit('hudChange');
    }

    /* ================= WORLD KINEMATICS UPDATE ================= */
    function updateWorldKinematics(dt) {
      state.time += dt;

      // Update rotating and patrolling gears
      for (var i = 0; i < state.gears.length; i++) {
        var g = state.gears[i];
        g.angle += g.speed * dt;
        if (g.patrolAxis === 'x') {
          g.x = g.baseX + Math.sin(state.time * g.patrolSpeed + g.patrolPhase) * g.patrolRange;
        } else if (g.patrolAxis === 'y') {
          g.y = g.baseY + Math.sin(state.time * g.patrolSpeed + g.patrolPhase) * g.patrolRange;
        }
      }

      // Update moving brass pistons
      for (var pIdx = 0; pIdx < state.pistons.length; pIdx++) {
        var pis = state.pistons[pIdx];
        pis.prevX = pis.x;
        pis.prevY = pis.y;
        var wave = Math.sin(state.time * pis.speed + pis.phase);
        if (pis.axis === 'y') {
          pis.y = pis.baseY + wave * pis.range;
        } else if (pis.axis === 'x') {
          pis.x = pis.baseX + wave * pis.range;
        }
      }

      // Animate gates & plates
      for (var pl = 0; pl < state.plates.length; pl++) {
        var plate = state.plates[pl];
        var targetPress = plate.pressed ? 1 : 0;
        plate.pressAnim += (targetPress - plate.pressAnim) * Math.min(1, dt * 14);
        if (plate.hintPulse > 0) plate.hintPulse = Math.max(0, plate.hintPulse - dt);
      }

      for (var gt = 0; gt < state.gates.length; gt++) {
        var gate = state.gates[gt];
        var targetOpen = gate.open ? 1 : 0;
        gate.openAnim += (targetOpen - gate.openAnim) * Math.min(1, dt * 5.2);
      }

      for (var br = 0; br < state.breakables.length; br++) {
        if (state.breakables[br].jitter > 0) {
          state.breakables[br].jitter = Math.max(0, state.breakables[br].jitter - dt * 5);
        }
      }

      for (var cp = 0; cp < state.checkpoints.length; cp++) {
        var chk = state.checkpoints[cp];
        if (chk.active && chk.igniteAnim < 1) {
          chk.igniteAnim = Math.min(1, chk.igniteAnim + dt * 3.5);
        }
      }

      // Update particles & floating score popups
      for (var k = state.particles.length - 1; k >= 0; k--) {
        var pt = state.particles[k];
        pt.life -= dt;
        if (pt.life <= 0) {
          state.particles.splice(k, 1);
          continue;
        }
        pt.vy += pt.gravity * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rot += pt.vrot * dt;
      }

      for (var m = state.popups.length - 1; m >= 0; m--) {
        var pop = state.popups[m];
        pop.life -= dt;
        pop.y -= 36 * dt;
        if (pop.life <= 0) state.popups.splice(m, 1);
      }

      // Drift ambient pollen / cavern dust motes
      var len = state.stage ? state.stage.length : 4600;
      for (var a = 0; a < state.ambientMotes.length; a++) {
        var mote = state.ambientMotes[a];
        mote.x += mote.driftX * dt;
        if (mote.x < 0) mote.x += len;
        if (mote.x > len) mote.x -= len;
      }
    }

    /* ================= MAIN SIMULATION TICK ================= */
    function step(dt) {
      var clampedDt = Math.min(0.04, Math.max(0.001, dt));

      if (state.mode === 'title' || state.mode === 'stage_clear' || state.mode === 'victory') {
        updateWorldKinematics(clampedDt);
        // Gentle breathing & blinking for Leo on title screen
        if (state.player) {
          updatePlayerExpression(state.player, clampedDt);
        }
        return;
      }

      if (state.mode !== 'playing') return;

      state.stageTime += clampedDt;
      updateWorldKinematics(clampedDt);
      updatePlayer(clampedDt);
      updateCamera(clampedDt);

      // Clear one-shot edge presses
      state.input.inflatePressed = false;
      state.input.dropPressed = false;
    }

    function updatePlayerExpression(p, dt) {
      p.blinkTimer -= dt;
      if (p.blinkTimer <= 0) {
        p.blinkDur = 0.13;
        p.blinkTimer = 2.6 + Math.random() * 2.5;
      }
      if (p.blinkDur > 0) p.blinkDur = Math.max(0, p.blinkDur - dt);

      // Look toward nearest uncollected coin within 260px, else look along velocity
      var targetLX = p.facing;
      var targetLY = Math.max(-0.7, Math.min(0.7, p.vy / 420));
      var bestDistSq = 260 * 260;
      for (var i = 0; i < state.coins.length; i++) {
        var c = state.coins[i];
        if (c.collected) continue;
        var dx = c.x - p.x;
        var dy = c.y - p.y;
        var d2 = dx * dx + dy * dy;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          var dist = Math.sqrt(d2) || 1;
          targetLX = dx / dist;
          targetLY = dy / dist;
        }
      }
      p.lookX += (targetLX - p.lookX) * Math.min(1, dt * 10);
      p.lookY += (targetLY - p.lookY) * Math.min(1, dt * 10);
    }

    function updatePlayer(dt) {
      var p = state.player;
      var inp = state.input;

      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.hurtTimer > 0) p.hurtTimer = Math.max(0, p.hurtTimer - dt);
      if (p.boostGlow > 0) p.boostGlow = Math.max(0, p.boostGlow - dt * 1.6);

      if (state.comboTimer > 0) {
        state.comboTimer -= dt;
        if (state.comboTimer <= 0) {
          state.combo = 0;
          emit('hudChange');
        }
      }

      if (p.grounded) {
        p.coyoteTimer = PHYSICS.coyoteTime;
      } else {
        p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      }

      if (inp.inflatePressed) {
        p.jumpBuffer = PHYSICS.jumpBufferTime;
      } else {
        p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
      }

      // Carry Leo smoothly if standing on a moving brass piston
      if (p.grounded && p.onPistonId) {
        for (var pi = 0; pi < state.pistons.length; pi++) {
          var pis = state.pistons[pi];
          if (pis.id === p.onPistonId) {
            p.x += (pis.x - pis.prevX);
            p.y += (pis.y - pis.prevY);
            break;
          }
        }
      }

      var moveDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      if (moveDir !== 0) p.facing = moveDir;

      // Trigger jump / puff upward from ground or coyote time
      if (p.jumpBuffer > 0 && p.coyoteTimer > 0 && !inp.drop) {
        var launchVx = p.vx + p.groundNx * 75;
        var launchVy = -PHYSICS.jumpImpulse + Math.min(0, p.vy * 0.25);
        p.vx = launchVx;
        p.vy = Math.min(launchVy, -PHYSICS.jumpImpulse * 0.92);
        p.grounded = false;
        p.onPistonId = null;
        p.coyoteTimer = 0;
        p.jumpBuffer = 0;
        p.squashX = 0.8;
        p.squashY = 1.28;
        if (audio) audio.playInflate();
        spawnParticles(p.x, p.y + p.radius * 0.8, 10, {
          colors: ['#e6ffdf', '#b4f0a0', '#ffffff'],
          speedMin: 45,
          speedMax: 140,
          vyBias: 40,
          sizeMin: 2.5,
          sizeMax: 5.5,
          gravity: -35,
          kind: 'steam',
          lifeMin: 0.25,
          lifeMax: 0.55
        });
      }

      // Determine Inflating (mid-air float) and Heavy-Drop states
      p.isHeavy = !!inp.drop;
      p.isInflating = !p.isHeavy && !!inp.inflate && !p.grounded;

      // Mid-air Heavy-Drop slam initiation
      if (inp.dropPressed && !p.grounded) {
        p.vy = Math.max(p.vy + 220, 560);
        p.squashX = 1.32;
        p.squashY = 0.68;
        if (audio) audio.playHeavyDrop();
        spawnParticles(p.x, p.y - 10, 8, {
          colors: ['#f6cd63', '#e5e0cf'],
          speedMin: 40,
          speedMax: 120,
          vyBias: -70,
          gravity: 40,
          sizeMin: 2,
          sizeMax: 4.5,
          lifeMin: 0.2,
          lifeMax: 0.4
        });
      }

      // Smooth visual morphing (1.55x inflate or squashed heavy-drop)
      var targetInflate = p.isInflating ? 1 : 0;
      var targetHeavy = p.isHeavy ? 1 : 0;
      p.inflateAmount += (targetInflate - p.inflateAmount) * Math.min(1, dt * 11);
      p.heavyAmount += (targetHeavy - p.heavyAmount) * Math.min(1, dt * 14);

      // Springy squash/stretch recovery
      var desiredSX = 1 + p.heavyAmount * 0.34 - p.inflateAmount * 0.04;
      var desiredSY = 1 - p.heavyAmount * 0.34 + p.inflateAmount * 0.06;
      p.squashX += (desiredSX - p.squashX) * Math.min(1, dt * 12);
      p.squashY += (desiredSY - p.squashY) * Math.min(1, dt * 12);

      // Check Steam Updraft Vents
      p.inUpdraft = false;
      var updrafts = state.stage.updrafts;
      for (var u = 0; u < updrafts.length; u++) {
        var ud = updrafts[u];
        if (p.x >= ud.x - 8 && p.x <= ud.x + ud.w + 8 && p.y <= ud.y + 8 && p.y >= ud.y - ud.h) {
          p.inUpdraft = true;
          var liftForce = p.isInflating ? 1480 : (p.isHeavy ? 200 : 620);
          p.vy -= liftForce * dt;
          if (p.isInflating && p.vy < -375) p.vy = -375;
          if (p.isInflating) {
            p.grounded = false;
            p.onPistonId = null;
          }
          break;
        }
      }

      // Apply gravity & horizontal drive
      var prevX = p.x;
      var prevY = p.y;

      if (p.grounded) {
        // Tangential curved-terrain momentum physics!
        var tx = p.groundTx;
        var ty = p.groundTy;
        var vt = p.vx * tx + p.vy * ty;
        var effG = p.isHeavy ? PHYSICS.heavyGravity : PHYSICS.gravity;

        // Downhill slope acceleration (huge thrill when holding Heavy-Drop on curved tracks!)
        var slopeBoostMult = p.isHeavy ? 1.25 : 0.92;
        vt += effG * ty * slopeBoostMult * dt;

        // Player horizontal drive
        var driveAccel = p.isHeavy ? PHYSICS.groundAccel * 0.55 : PHYSICS.groundAccel;
        if (moveDir !== 0) {
          // Don't cap momentum if already flying downhill faster than maxRunSpeed!
          var targetSpeed = moveDir * PHYSICS.maxRunSpeed;
          if ((moveDir > 0 && vt < targetSpeed) || (moveDir < 0 && vt > targetSpeed)) {
            vt += moveDir * driveAccel * dt;
          } else {
            vt += moveDir * driveAccel * 0.22 * dt;
          }
        } else {
          // Gentle rolling coast on slopes, firmer stop on flat ground
          var isFlat = Math.abs(ty) < 0.08;
          var damp = Math.pow(isFlat ? 0.025 : 0.45, dt);
          vt *= damp;
          if (isFlat && Math.abs(vt) < 8) vt = 0;
        }

        // Glow trail when rocketing down curved slopes
        if (Math.abs(vt) > 430) {
          p.boostGlow = Math.min(1, p.boostGlow + dt * 3);
        }

        vt = Math.max(-PHYSICS.maxSlopeSpeed, Math.min(PHYSICS.maxSlopeSpeed, vt));
        p.vx = vt * tx;
        p.vy = vt * ty;
      } else {
        // Airborne / Inflated Glide / Heavy-Drop Dive
        var airG = PHYSICS.gravity;
        var capFall = PHYSICS.maxFall;
        if (p.isHeavy) {
          airG = PHYSICS.heavyGravity;
          capFall = PHYSICS.heavyMaxFall;
        } else if (p.isInflating) {
          // Soft airy glide!
          airG = p.vy < 0 ? PHYSICS.gravity * 0.72 : PHYSICS.floatGravity;
          capFall = PHYSICS.floatMaxFall;
        }

        p.vy = Math.min(capFall, p.vy + airG * dt);

        var aAccel = p.isInflating ? PHYSICS.floatAirAccel : PHYSICS.airAccel;
        var maxAirX = p.isInflating ? 345 : 395;
        if (moveDir !== 0) {
          if ((moveDir > 0 && p.vx < maxAirX) || (moveDir < 0 && p.vx > -maxAirX)) {
            p.vx += moveDir * aAccel * dt;
          }
        } else {
          p.vx *= Math.pow(p.isInflating ? 0.25 : 0.55, dt);
        }
      }

      // Integrate position
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Clamp to stage horizontal boundaries
      var stageLen = state.stage.length;
      if (p.x < p.radius + 10) {
        p.x = p.radius + 10;
        if (p.vx < 0) p.vx = 0;
      } else if (p.x > stageLen - p.radius - 10) {
        p.x = stageLen - p.radius - 10;
        if (p.vx > 0) p.vx = 0;
      }

      // Roll visual fur angle
      p.rollAngle += (p.vx / Math.max(18, p.radius)) * dt;

      // Resolve collisions: Terrain Splines, Platforms, Breakables, Pistons, Gates
      resolveWorldCollisions(p, prevX, prevY);

      // Interactive triggers: Plates, Coins, Checkpoints, Hazards, Goal
      checkPressurePlates(p);
      checkCoins(p);
      checkCheckpoints(p);
      checkHazards(p);
      checkGoal(p);

      // Update Leo's expressive eyes & blinking
      updatePlayerExpression(p, dt);

      // Update tactile motion audio (track rumble & nearby clockwork gears)
      if (audio) {
        var nearGear = 0;
        for (var gi = 0; gi < state.gears.length; gi++) {
          var gr = state.gears[gi];
          var d = Math.hypot(gr.x - p.x, gr.y - p.y) - gr.radius;
          if (d < 260) {
            nearGear = Math.max(nearGear, 1 - Math.max(0, d) / 260);
          }
        }
        var speedRatio = Math.min(1, Math.hypot(p.vx, p.vy) / 520);
        audio.updateMotionAudio(dt, speedRatio, p.grounded, nearGear, p.inUpdraft);
      }

      // Fall into chasm check
      if (p.y > PHYSICS.fallLimitY) {
        damagePlayer('chasm');
      }
    }

    function onLandImpact(p, impactVy, nx, ny, tx, ty, style) {
      if (impactVy > 220) {
        var strength = Math.min(1.15, impactVy / 680);
        p.squashX = 1 + 0.34 * strength;
        p.squashY = 1 - 0.3 * strength;

        // Signature Leo's Fortune mechanic: Heavy-Drop on a downhill slope turns drop into blazing forward momentum!
        if (p.isHeavy && Math.abs(ty) > 0.14) {
          var downhillDir = ty > 0 ? 1 : -1;
          var slopeBoost = impactVy * 0.68 * Math.abs(ty);
          var vt = p.vx * tx + p.vy * ty + downhillDir * slopeBoost;
          vt = Math.max(-PHYSICS.maxSlopeSpeed, Math.min(PHYSICS.maxSlopeSpeed, vt));
          p.vx = vt * tx;
          p.vy = vt * ty;
          p.boostGlow = 1;
          triggerCameraShake(7);
          addPopup(p.x, p.y - 34, 'MOMENTUM BOOST!', '#ffe47a');
          spawnParticles(p.x, p.y + p.radius, 14, {
            colors: ['#ffe88a', '#f2b82e', '#a9f578'],
            speedMin: 80,
            speedMax: 240,
            sizeMin: 2.5,
            sizeMax: 6,
            lifeMin: 0.3,
            lifeMax: 0.65
          });
        } else if (p.isHeavy || impactVy > 460) {
          triggerCameraShake(5.5);
          spawnParticles(p.x, p.y + p.radius, 9, {
            colors: style === 'moss' ? ['#65a844', '#a89f85'] : ['#c79b5a', '#f0dcad'],
            speedMin: 50,
            speedMax: 150,
            vyBias: -50,
            sizeMin: 2,
            sizeMax: 5,
            lifeMin: 0.25,
            lifeMax: 0.5
          });
        }

        if (audio && (p.isHeavy || impactVy > 340)) {
          audio.playHeavyImpact(strength);
        }
      }
    }

    function resolveWorldCollisions(p, prevX, prevY) {
      var wasGrounded = p.grounded;
      var impactVy = p.vy;
      var groundedNow = false;
      var bestSurfaceY = Infinity;
      var bestHit = null;
      var R = p.radius;

      // 1. Piecewise-Curved Terrain Runs
      var runs = state.stage.terrainRuns;
      for (var r = 0; r < runs.length; r++) {
        var run = runs[r];
        if (p.x < run.minX - 6 || p.x > run.maxX + 6) continue;
        var sampleX = Math.max(run.minX, Math.min(run.maxX, p.x));
        var sample = sampleSpline(run, sampleX);
        if (!sample) continue;

        var prevSample = sampleSpline(run, Math.max(run.minX, Math.min(run.maxX, prevX)));
        var prevFootY = prevY + R;
        var curFootY = p.y + R;

        // Check if player is above/near this curved surface (never pull through thin floors from far below)
        var wasAbove = !prevSample || prevFootY <= prevSample.y + 26;
        var snapRange = wasGrounded ? 26 : 12;

        // Crest launch: if rolling super fast over a sharp downward convex crest, let Leo fly!
        var speedSq = p.vx * p.vx + p.vy * p.vy;
        var crestDetach = wasGrounded && sample.d2y > 0.0022 && speedSq * sample.d2y > PHYSICS.gravity * 0.95 && !p.isHeavy;

        if (wasAbove && !crestDetach && curFootY >= sample.y - (wasGrounded ? snapRange : 2) && curFootY <= sample.y + 42) {
          // Only attach if moving downward relative to slope or already grounded
          var relVn = p.vx * sample.nx + p.vy * sample.ny;
          if (wasGrounded || relVn <= 40) {
            if (sample.y < bestSurfaceY) {
              bestSurfaceY = sample.y;
              bestHit = {
                y: sample.y,
                nx: sample.nx,
                ny: sample.ny,
                tx: sample.tx,
                ty: sample.ty,
                style: sample.style,
                pistonId: null
              };
            }
          }
        }
      }

      // 2. Platforms (Timber One-Way & Solid Stone/Brass Blocks)
      var plats = state.stage.platforms;
      for (var i = 0; i < plats.length; i++) {
        var pl = plats[i];
        if (pl.oneWay) {
          if (p.x + R * 0.65 > pl.x && p.x - R * 0.65 < pl.x + pl.w) {
            if (prevY + R <= pl.y + 12 && p.y + R >= pl.y - 2 && p.vy >= -25) {
              if (pl.y < bestSurfaceY) {
                bestSurfaceY = pl.y;
                bestHit = { y: pl.y, nx: 0, ny: -1, tx: 1, ty: 0, style: pl.kind, pistonId: null };
              }
            }
          }
        } else {
          resolveSolidRect(p, pl.x, pl.y, pl.w, pl.h, function (hitTop) {
            if (hitTop && pl.y < bestSurfaceY) {
              bestSurfaceY = pl.y;
              bestHit = { y: pl.y, nx: 0, ny: -1, tx: 1, ty: 0, style: pl.kind, pistonId: null };
            }
          });
        }
      }

      // 3. Brittle Cracked Planks (shatter on Heavy-Drop!)
      for (var b = 0; b < state.breakables.length; b++) {
        var brk = state.breakables[b];
        if (brk.broken) continue;
        if (p.x + R * 0.65 > brk.x && p.x - R * 0.65 < brk.x + brk.w) {
          if (prevY + R <= brk.y + 16 && p.y + R >= brk.y - 2 && p.vy >= -20) {
            if (p.isHeavy || impactVy > 430) {
              // SHATTER!
              brk.broken = true;
              addScore(150);
              if (audio) audio.playPlankBreak();
              triggerCameraShake(8.5);
              addPopup(brk.x + brk.w * 0.5, brk.y - 12, 'CRACKED! +150', '#ffe47a');
              spawnParticles(brk.x + brk.w * 0.5, brk.y + 8, 20, {
                colors: ['#9e6835', '#6e421e', '#d9a45b', '#3f2410'],
                speedMin: 70,
                speedMax: 240,
                vyBias: -70,
                sizeMin: 4,
                sizeMax: 10,
                gravity: 680,
                kind: 'splinter',
                lifeMin: 0.45,
                lifeMax: 0.95
              });
              // Let Leo dive straight through into the gold cache!
              p.vy = Math.max(p.vy, 320);
              emit('hudChange');
            } else {
              brk.jitter = 0.25;
              if (brk.y < bestSurfaceY) {
                bestSurfaceY = brk.y;
                bestHit = { y: brk.y, nx: 0, ny: -1, tx: 1, ty: 0, style: 'track', pistonId: null };
              }
            }
          }
        }
      }

      // 4. Moving Brass Pistons
      for (var pi = 0; pi < state.pistons.length; pi++) {
        var pis = state.pistons[pi];
        if (p.x + R * 0.7 > pis.x && p.x - R * 0.7 < pis.x + pis.w) {
          if (prevY + R <= pis.prevY + 18 && p.y + R >= pis.y - 4 && p.vy >= -60) {
            if (pis.y < bestSurfaceY) {
              bestSurfaceY = pis.y;
              bestHit = { y: pis.y, nx: 0, ny: -1, tx: 1, ty: 0, style: 'brass', pistonId: pis.id };
            }
          }
        }
      }

      // 5. Spiked Iron Gates (solid vertical barriers until retracted!)
      for (var gi = 0; gi < state.gates.length; gi++) {
        var gate = state.gates[gi];
        var retractedH = gate.h * (1 - gate.openAnim * 0.92);
        if (retractedH > 18) {
          resolveSolidRect(p, gate.x, gate.y, gate.w, retractedH);
        }
      }

      // Finalize ground state
      if (bestHit) {
        groundedNow = true;
        p.y = bestHit.y - R;
        p.groundNx = bestHit.nx;
        p.groundNy = bestHit.ny;
        p.groundTx = bestHit.tx;
        p.groundTy = bestHit.ty;
        p.groundStyle = bestHit.style;
        p.onPistonId = bestHit.pistonId;

        if (!wasGrounded) {
          onLandImpact(p, impactVy, bestHit.nx, bestHit.ny, bestHit.tx, bestHit.ty, bestHit.style);
          // Project velocity onto tangent cleanly
          var vt = p.vx * bestHit.tx + p.vy * bestHit.ty;
          p.vx = vt * bestHit.tx;
          p.vy = vt * bestHit.ty;
        }
      } else {
        p.onPistonId = null;
      }

      p.grounded = groundedNow;
    }

    function resolveSolidRect(p, rx, ry, rw, rh, cb) {
      var R = p.radius;
      var closestX = Math.max(rx, Math.min(p.x, rx + rw));
      var closestY = Math.max(ry, Math.min(p.y, ry + rh));
      var dx = p.x - closestX;
      var dy = p.y - closestY;
      var d2 = dx * dx + dy * dy;
      if (d2 >= R * R) return;

      var d = Math.sqrt(d2);
      if (d < 0.001) {
        // Fallback push left or up
        p.x = rx - R;
        if (p.vx > 0) p.vx = 0;
        return;
      }
      var nx = dx / d;
      var ny = dy / d;
      var overlap = R - d;
      p.x += nx * overlap;
      p.y += ny * overlap;

      var vn = p.vx * nx + p.vy * ny;
      if (vn < 0) {
        p.vx -= vn * nx;
        p.vy -= vn * ny;
      }
      if (cb && ny < -0.7) cb(true);
    }

    function checkPressurePlates(p) {
      var R = p.radius;
      for (var i = 0; i < state.plates.length; i++) {
        var pl = state.plates[i];
        if (pl.pressed) continue;
        var overX = p.x >= pl.x - 10 && p.x <= pl.x + pl.w + 10;
        var nearY = Math.abs((p.y + R) - pl.y) < 18;
        if (overX && nearY) {
          if (p.isHeavy || p.heavyAmount > 0.35 || p.vy > 360) {
            pl.pressed = true;
            addScore(200);
            if (audio) audio.playPressurePlate();
            triggerCameraShake(9);
            addPopup(pl.x + pl.w * 0.5, pl.y - 34, 'GATE OPENED! +200', '#98f573');
            emit('toast', 'Brass Gate Unlocked!');

            spawnParticles(pl.x + pl.w * 0.5, pl.y - 4, 18, {
              colors: ['#ffe88a', '#f2b82e', '#ffffff', '#c7e8ff'],
              speedMin: 70,
              speedMax: 220,
              vyBias: -90,
              sizeMin: 2.5,
              sizeMax: 6,
              lifeMin: 0.35,
              lifeMax: 0.75
            });

            // Open linked gate
            for (var g = 0; g < state.gates.length; g++) {
              if (state.gates[g].id === pl.gateId) {
                state.gates[g].open = true;
                spawnParticles(state.gates[g].x + state.gates[g].w * 0.5, state.gates[g].y + state.gates[g].h, 16, {
                  colors: ['#e8f2ee', '#cbd8d2', '#ffe59c'],
                  speedMin: 40,
                  speedMax: 150,
                  vyBias: -60,
                  gravity: -50,
                  kind: 'steam',
                  sizeMin: 5,
                  sizeMax: 12,
                  lifeMin: 0.4,
                  lifeMax: 0.9
                });
              }
            }
            emit('hudChange');
          } else {
            // Subtle spring dip + gentle visual cue to Heavy-Drop
            pl.pressAnim = Math.max(pl.pressAnim, 0.22);
            pl.hintPulse = 0.6;
          }
        }
      }
    }

    function checkCoins(p) {
      var pickupR = p.radius * (1 + p.inflateAmount * 0.42) + 17;
      var pickupR2 = pickupR * pickupR;
      var collectedAny = false;

      for (var i = 0; i < state.coins.length; i++) {
        var c = state.coins[i];
        if (c.collected) continue;
        var dx = c.x - p.x;
        var dy = c.y - p.y;
        if (dx * dx + dy * dy <= pickupR2) {
          c.collected = true;
          state.coinsCollected += 1;
          state.combo = Math.min(8, state.combo + 1);
          state.comboTimer = PHYSICS.comboWindow;
          if (state.combo > state.maxCombo) state.maxCombo = state.combo;

          var pts = 100 * state.combo;
          addScore(pts);
          if (audio) audio.playCoin(state.combo);

          addPopup(c.x, c.y - 16, state.combo > 1 ? '+' + pts + ' x' + state.combo : '+' + pts, '#ffe97d');
          spawnParticles(c.x, c.y, 11, {
            colors: ['#fff6b8', '#f6c343', '#d48d1d', '#ffffff'],
            speedMin: 55,
            speedMax: 175,
            sizeMin: 2,
            sizeMax: 5,
            gravity: 160,
            lifeMin: 0.28,
            lifeMax: 0.62
          });
          collectedAny = true;
        }
      }

      if (collectedAny) {
        emit('hudChange');
      }
    }

    function checkCheckpoints(p) {
      for (var i = 0; i < state.checkpoints.length; i++) {
        var cp = state.checkpoints[i];
        if (cp.active) continue;
        var dx = p.x - cp.x;
        var dy = p.y - (cp.y + 42);
        if (Math.abs(dx) < 62 && Math.abs(dy) < 125) {
          cp.active = true;
          state.activeCheckpoint = { x: cp.spawnX, y: cp.spawnY };
          if (audio) audio.playCheckpoint();
          addPopup(cp.x, cp.y - 26, 'LANTERN LIT!', '#ffe58c');
          emit('toast', 'Checkpoint Lantern Lit');
          spawnParticles(cp.x, cp.y, 18, {
            colors: ['#fff6b8', '#f6c343', '#ff9e2c', '#ffffff'],
            speedMin: 40,
            speedMax: 165,
            vyBias: -45,
            gravity: -25,
            sizeMin: 2.5,
            sizeMax: 6,
            lifeMin: 0.4,
            lifeMax: 0.85
          });
        }
      }
    }

    function checkHazards(p) {
      if (p.invulnTimer > 0) return;
      var hitR = p.radius * 0.86;

      // Floor spikes (inset hitbox for fair feel)
      var spikes = state.stage.spikes;
      for (var i = 0; i < spikes.length; i++) {
        var sp = spikes[i];
        if (p.x + hitR > sp.x + 8 && p.x - hitR < sp.x + sp.w - 8 &&
            p.y + hitR > sp.y - 18 && p.y - hitR < sp.y + 12) {
          damagePlayer('spikes');
          return;
        }
      }

      // Rotating spiked brass cogwheels
      for (var g = 0; g < state.gears.length; g++) {
        var gear = state.gears[g];
        if (!gear.hazard) continue;
        var dx = p.x - gear.x;
        var dy = p.y - gear.y;
        var safeR = gear.radius * 0.9 + hitR;
        if (dx * dx + dy * dy < safeR * safeR) {
          damagePlayer('gear');
          return;
        }
      }
    }

    function checkGoal(p) {
      var goal = state.stage.goal;
      var dx = p.x - goal.x;
      var dy = p.y - (goal.y - 34);
      if (Math.abs(dx) < 62 && Math.abs(dy) < 88) {
        completeStage();
      }
    }

    function updateCamera(dt) {
      var p = state.player;
      var cam = state.camera;
      var lookAheadX = Math.max(-90, Math.min(240, p.vx * 0.42 + p.facing * 125));
      var targetX = Math.max(380, Math.min(state.stage.length - 380, p.x + lookAheadX));
      var targetY = Math.max(210, Math.min(370, p.y - 26));

      cam.x += (targetX - cam.x) * Math.min(1, dt * 5.2);
      cam.y += (targetY - cam.y) * Math.min(1, dt * 4.2);

      if (cam.shake > 0.05) {
        cam.shakeX = (Math.random() - 0.5) * 2 * cam.shake;
        cam.shakeY = (Math.random() - 0.5) * 2 * cam.shake;
        cam.shake *= Math.pow(0.015, dt);
      } else {
        cam.shake = 0;
        cam.shakeX = 0;
        cam.shakeY = 0;
      }
    }

    function getSnapshot() {
      var p = state.player;
      return {
        mode: state.mode,
        stage: state.stageIndex + 1,
        stageCount: stageDefs.length,
        stageName: state.stage ? state.stage.name : '',
        highestStage: state.unlockedStage,
        currentStage: state.currentStage,
        currentStageLabel: state.currentStageLabel,
        totalStages: TOTAL_STAGES,
        score: state.score,
        bestScore: state.bestScore,
        lastScore: state.lastScore,
        plays: state.plays,
        lastPlayed: state.lastPlayed,
        inProgress: state.inProgress,
        coins: state.coinsCollected,
        totalCoins: state.totalCoins,
        lives: state.lives,
        combo: state.combo,
        cleared: state.cleared,
        clearedCount: state.clearedCount,
        progress: state.stage && p ? Number(Math.max(0, Math.min(1, p.x / state.stage.goal.x)).toFixed(3)) : 0,
        paused: state.mode === 'paused',
        muted: audio ? audio.isMuted() : false,
        player: p ? {
          x: Math.round(p.x),
          y: Math.round(p.y),
          vx: Math.round(p.vx),
          vy: Math.round(p.vy),
          grounded: p.grounded,
          inflated: p.isInflating,
          heavy: p.isHeavy
        } : null
      };
    }

    // Boot straight into current saved stage vista on creation
    loadStage(Math.max(0, Math.min(stageDefs.length - 1, save.currentStage - 1)), false);

    return {
      state: state,
      stageDefs: stageDefs,
      storage: storage,
      sampleSpline: sampleSpline,
      loadStage: loadStage,
      start: start,
      reset: reset,
      setPaused: setPaused,
      goToTitle: goToTitle,
      setInput: setInput,
      clearInputs: clearInputs,
      step: step,
      getSnapshot: getSnapshot,
      flushSave: flushSave,
      getFlushPayload: getFlushPayload,
      applyRecoveredSave: applyRecoveredSave
    };
  }

  global.LeosEngine = {
    SAVE_KEY: SAVE_KEY,
    create: createEngine,
    sampleSpline: sampleSpline
  };
})(window);
