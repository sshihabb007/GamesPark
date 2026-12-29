/* Leo's Fortune: Gold Trail — High-Graphics Painterly Canvas2D Renderer */
(function (global) {
  'use strict';

  var THEMES = {
    woods: {
      skyTop: '#0a1611',
      skyMid: '#182d1f',
      skyBot: '#29351e',
      fogColor: 'rgba(26, 46, 28, 0.42)',
      beamColor: 'rgba(225, 212, 134, 0.065)',
      farTreeColor: '#0e1d15',
      timberDark: '#26180d',
      timberMid: '#3f2714',
      timberLight: '#6b4220',
      rockDeep: '#151c19',
      rockMid: '#242e2a',
      rockLight: '#3c4942',
      mossDeep: '#194a1f',
      mossMid: '#337f2f',
      mossBright: '#6ec449',
      fgRock: '#090e0b',
      fgRim: 'rgba(235, 166, 62, 0.34)'
    },
    mine: {
      skyTop: '#090705',
      skyMid: '#1c120a',
      skyBot: '#2d1c0e',
      fogColor: 'rgba(34, 21, 10, 0.48)',
      beamColor: 'rgba(246, 178, 72, 0.07)',
      farTreeColor: '#130c07',
      timberDark: '#211309',
      timberMid: '#3d2411',
      timberLight: '#73441d',
      rockDeep: '#171310',
      rockMid: '#29221d',
      rockLight: '#473c33',
      mossDeep: '#21421d',
      mossMid: '#3c6b2d',
      mossBright: '#72a343',
      fgRock: '#070605',
      fgRim: 'rgba(246, 168, 56, 0.42)'
    },
    vault: {
      skyTop: '#08090e',
      skyMid: '#1b1610',
      skyBot: '#332211',
      fogColor: 'rgba(42, 27, 13, 0.44)',
      beamColor: 'rgba(255, 212, 102, 0.075)',
      farTreeColor: '#121015',
      timberDark: '#23160c',
      timberMid: '#452b14',
      timberLight: '#855522',
      rockDeep: '#15161b',
      rockMid: '#282931',
      rockLight: '#49474e',
      mossDeep: '#1c4d2a',
      mossMid: '#2f7a44',
      mossBright: '#63b86d',
      fgRock: '#070709',
      fgRim: 'rgba(255, 198, 78, 0.4)'
    }
  };

  function createOffscreen(w, h) {
    if (typeof document === 'undefined') return null;
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function buildProceduralAssets(ctx) {
    var assets = {
      woodPattern: null,
      stonePattern: null,
      glowWarm: null,
      glowGold: null,
      glowEmerald: null
    };

    // 1. Rich Wood Grain Pattern
    var woodCanvas = createOffscreen(128, 128);
    if (woodCanvas) {
      var wc = woodCanvas.getContext('2d');
      wc.fillStyle = '#3a2312';
      wc.fillRect(0, 0, 128, 128);
      for (var px = 0; px < 128; px += 32) {
        wc.fillStyle = px % 64 === 0 ? '#442a16' : '#362010';
        wc.fillRect(px + 1, 0, 30, 128);
        wc.fillStyle = '#1b0f07';
        wc.fillRect(px, 0, 2, 128);
        // Subtle wood fibers
        wc.strokeStyle = 'rgba(130, 82, 36, 0.22)';
        wc.lineWidth = 1;
        for (var g = 0; g < 6; g++) {
          var gx = px + 5 + g * 4.5;
          wc.beginPath();
          wc.moveTo(gx, 0);
          wc.bezierCurveTo(gx + 2, 40, gx - 2, 85, gx, 128);
          wc.stroke();
        }
      }
      assets.woodPattern = ctx.createPattern(woodCanvas, 'repeat');
    }

    // 2. Mottled Cavern Stone Pattern
    var stoneCanvas = createOffscreen(128, 128);
    if (stoneCanvas) {
      var sc = stoneCanvas.getContext('2d');
      sc.fillStyle = '#1d2421';
      sc.fillRect(0, 0, 128, 128);
      var patches = [
        [18, 22, 26, '#27312d'], [74, 16, 22, '#151b19'], [104, 52, 28, '#2b3530'],
        [44, 68, 30, '#232c28'], [16, 102, 24, '#2d3932'], [86, 102, 26, '#171e1b'],
        [60, 40, 16, 'rgba(64, 98, 52, 0.22)'], [108, 108, 18, 'rgba(72, 108, 54, 0.2)']
      ];
      for (var i = 0; i < patches.length; i++) {
        sc.fillStyle = patches[i][3];
        sc.beginPath();
        sc.arc(patches[i][0], patches[i][1], patches[i][2], 0, Math.PI * 2);
        sc.fill();
      }
      assets.stonePattern = ctx.createPattern(stoneCanvas, 'repeat');
    }

    // 3. Pre-baked Warm Tungsten Lantern Bloom
    var gw = createOffscreen(160, 160);
    if (gw) {
      var gwc = gw.getContext('2d');
      var rg1 = gwc.createRadialGradient(80, 80, 2, 80, 80, 80);
      rg1.addColorStop(0, 'rgba(255, 250, 214, 0.92)');
      rg1.addColorStop(0.2, 'rgba(255, 206, 98, 0.62)');
      rg1.addColorStop(0.55, 'rgba(224, 134, 34, 0.22)');
      rg1.addColorStop(1, 'rgba(224, 134, 34, 0)');
      gwc.fillStyle = rg1;
      gwc.fillRect(0, 0, 160, 160);
      assets.glowWarm = gw;
    }

    // 4. Pre-baked Coin Gold Halo
    var gg = createOffscreen(96, 96);
    if (gg) {
      var ggc = gg.getContext('2d');
      var rg2 = ggc.createRadialGradient(48, 48, 4, 48, 48, 48);
      rg2.addColorStop(0, 'rgba(255, 244, 165, 0.72)');
      rg2.addColorStop(0.45, 'rgba(242, 178, 42, 0.24)');
      rg2.addColorStop(1, 'rgba(242, 178, 42, 0)');
      ggc.fillStyle = rg2;
      ggc.fillRect(0, 0, 96, 96);
      assets.glowGold = gg;
    }

    // 5. Pre-baked Emerald Air/Checkpoint Halo
    var ge = createOffscreen(128, 128);
    if (ge) {
      var gec = ge.getContext('2d');
      var rg3 = gec.createRadialGradient(64, 64, 4, 64, 64, 64);
      rg3.addColorStop(0, 'rgba(186, 255, 164, 0.62)');
      rg3.addColorStop(0.5, 'rgba(72, 188, 92, 0.2)');
      rg3.addColorStop(1, 'rgba(72, 188, 92, 0)');
      gec.fillStyle = rg3;
      gec.fillRect(0, 0, 128, 128);
      assets.glowEmerald = ge;
    }

    return assets;
  }

  function createRenderer(canvas, engine) {
    var ctx = canvas.getContext('2d', { alpha: false });
    var assets = buildProceduralAssets(ctx);
    var viewW = 960;
    var viewH = 540;
    var dpr = 1;

    function resize(cssW, cssH) {
      viewW = Math.max(240, cssW || canvas.clientWidth || 960);
      viewH = Math.max(200, cssH || canvas.clientHeight || 540);
      dpr = (global.GamesParkGraphics && typeof global.GamesParkGraphics.getDpr === 'function')
        ? global.GamesParkGraphics.getDpr(2)
        : Math.min(global.devicePixelRatio || 1, 2);
      var targetW = Math.round(viewW * dpr);
      var targetH = Math.round(viewH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    }

    function computeCameraTransform(state) {
      // Adaptive scale keeping wide visibility on both 16:9 desktop/cover and narrow portrait mobile
      var targetSpanX = viewW < viewH ? 620 : 940;
      var targetSpanY = viewW < viewH ? 580 : 540;
      var scale = Math.min(viewW / targetSpanX, viewH / targetSpanY);
      scale = Math.max(0.48, Math.min(1.65, scale));

      var insets =
        typeof window !== 'undefined' &&
        window.GamesParkLandscape &&
        typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
          ? window.GamesParkLandscape.getSafePlayInsets()
          : { top: 0, bottom: 0, left: 0, right: 0 };
      var bottomLift = insets.bottom > 0 ? (insets.bottom * 0.2) / scale : 0;

      var camX = state.camera.x + state.camera.shakeX;
      var camY = state.camera.y + state.camera.shakeY + bottomLift;

      // Screen world bounds
      var worldHalfW = (viewW * 0.5) / scale;
      var worldHalfH = (viewH * 0.5) / scale;

      return {
        scale: scale,
        camX: camX,
        camY: camY,
        left: camX - worldHalfW,
        right: camX + worldHalfW,
        top: camY - worldHalfH,
        bottom: camY + worldHalfH
      };
    }

    /* ================= LAYER 0-2: ATMOSPHERIC BACKDROPS ================= */
    function drawBackdrop(theme, state, cam) {
      // Sky / Cavern vertical gradient
      var grad = ctx.createLinearGradient(0, 0, 0, viewH);
      grad.addColorStop(0, theme.skyTop);
      grad.addColorStop(0.55, theme.skyMid);
      grad.addColorStop(1, theme.skyBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, viewW, viewH);

      // Soft diagonal sunbeams / lantern atmospheric shafts
      ctx.save();
      ctx.fillStyle = theme.beamColor;
      var beamOffset = -(cam.camX * 0.12) % 340;
      for (var bx = beamOffset - 220; bx < viewW + 260; bx += 340) {
        ctx.beginPath();
        ctx.moveTo(bx, 0);
        ctx.lineTo(bx + 115, 0);
        ctx.lineTo(bx - 65, viewH);
        ctx.lineTo(bx - 180, viewH);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Far Parallax (0.16x): Silhouetted forest trunks / stone pillars & distant giant gears
      ctx.save();
      var farScroll = -(cam.camX * 0.16);
      // Distant monumental hazy cogwheels
      var farPeriod = 540;
      var firstFar = Math.floor(-farScroll / farPeriod) - 1;
      for (var f = firstFar; f <= firstFar + Math.ceil(viewW / farPeriod) + 2; f++) {
        var gx = f * farPeriod + farScroll + 220;
        var gy = viewH * (f % 2 === 0 ? 0.34 : 0.48);
        var gr = 95 + (Math.abs(f * 37) % 55);
        drawClockworkGear(gx, gy, gr, state.time * (f % 2 === 0 ? 0.12 : -0.15) + f, 18, false, true, theme);
      }

      // Far pine / cavern pillar silhouettes
      ctx.fillStyle = theme.farTreeColor;
      var treePeriod = 190;
      var firstTree = Math.floor(-farScroll / treePeriod) - 1;
      for (var t = firstTree; t <= firstTree + Math.ceil(viewW / treePeriod) + 2; t++) {
        var tx = t * treePeriod + farScroll;
        var tw = 34 + (Math.abs(t * 29) % 38);
        ctx.fillRect(tx, 0, tw, viewH);
        if (state.stage.theme === 'woods') {
          // Soft mossy canopy boughs
          ctx.beginPath();
          ctx.arc(tx + tw * 0.5, viewH * 0.14 + (Math.abs(t * 17) % 60), tw * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Atmospheric depth fog veil
      ctx.fillStyle = theme.fogColor;
      ctx.fillRect(0, 0, viewW, viewH);

      // Mid-Back Parallax (0.42x): Iconic Timber Mine-Shaft Slat Walls & Cross-Bracing!
      ctx.save();
      var midScroll = -(cam.camX * 0.42);
      var bayW = 320;
      var firstBay = Math.floor(-midScroll / bayW) - 1;
      var bayCount = Math.ceil(viewW / bayW) + 3;

      for (var b = firstBay; b < firstBay + bayCount; b++) {
        var x0 = b * bayW + midScroll;
        var hasWall = state.stage.theme !== 'woods' || (Math.abs(b) % 2 === 0);

        if (hasWall) {
          // Vertical timber slat bay matching Frame 10's illuminated back-wall!
          var wallTop = viewH * 0.14;
          var wallH = viewH * 0.78;
          ctx.save();
          ctx.translate(x0, wallTop);
          ctx.fillStyle = assets.woodPattern || theme.timberMid;
          ctx.globalAlpha = state.stage.theme === 'woods' ? 0.48 : 0.72;
          ctx.fillRect(14, 0, bayW - 28, wallH);
          ctx.restore();
        }

        // Heavy vertical timber posts
        ctx.fillStyle = theme.timberDark;
        ctx.fillRect(x0, 0, 20, viewH);
        ctx.fillStyle = theme.timberLight;
        ctx.fillRect(x0 + 3, 0, 4, viewH);

        // Horizontal upper & mid cross-beams
        ctx.fillStyle = theme.timberDark;
        ctx.fillRect(x0, viewH * 0.12, bayW, 18);
        ctx.fillStyle = theme.timberMid;
        ctx.fillRect(x0, viewH * 0.12 + 3, bayW, 7);

        // Diagonal wooden X-bracing struts
        ctx.strokeStyle = theme.timberDark;
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(x0 + 16, viewH * 0.16);
        ctx.lineTo(x0 + bayW - 16, viewH * 0.56);
        ctx.stroke();

        ctx.strokeStyle = theme.timberMid;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(x0 + 16, viewH * 0.16);
        ctx.lineTo(x0 + bayW - 16, viewH * 0.56);
        ctx.stroke();

        // Vault copper pipes overhead in mine/vault themes
        if (state.stage.theme !== 'woods') {
          ctx.fillStyle = '#5e3d1c';
          ctx.fillRect(x0, viewH * 0.06, bayW, 10);
          ctx.fillStyle = '#a87434';
          ctx.fillRect(x0, viewH * 0.06 + 2, bayW, 3);
        }
      }
      ctx.restore();
    }

    /* ================= CLOCKWORK COGWHEEL RENDERER ================= */
    function drawClockworkGear(x, y, radius, angle, teethCount, isHazard, isFarBg, theme) {
      ctx.save();
      ctx.translate(x, y);

      if (isFarBg) {
        ctx.globalAlpha = 0.22;
      }

      // Outer shadow for foreground/world gears
      if (!isFarBg) {
        ctx.fillStyle = 'rgba(4, 6, 5, 0.45)';
        ctx.beginPath();
        ctx.arc(4, 7, radius * 1.04, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.rotate(angle);
      var teeth = teethCount || 16;
      var outerR = radius * (isHazard ? 1.17 : 1.1);
      var rootR = radius * 0.92;

      // Gear teeth path
      ctx.beginPath();
      for (var i = 0; i < teeth; i++) {
        var a0 = (i / teeth) * Math.PI * 2;
        var step = (Math.PI * 2) / teeth;
        if (isHazard) {
          // Sharp metallic triangular spikes for hazard saw-gears (Frame 10!)
          ctx.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
          ctx.lineTo(Math.cos(a0 + step * 0.34) * rootR, Math.sin(a0 + step * 0.34) * rootR);
          ctx.lineTo(Math.cos(a0 + step * 0.52) * outerR, Math.sin(a0 + step * 0.52) * outerR);
          ctx.lineTo(Math.cos(a0 + step * 0.72) * rootR, Math.sin(a0 + step * 0.72) * rootR);
        } else {
          // Classic squared steampunk brass teeth
          ctx.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
          ctx.lineTo(Math.cos(a0 + step * 0.16) * outerR, Math.sin(a0 + step * 0.16) * outerR);
          ctx.lineTo(Math.cos(a0 + step * 0.56) * outerR, Math.sin(a0 + step * 0.56) * outerR);
          ctx.lineTo(Math.cos(a0 + step * 0.72) * rootR, Math.sin(a0 + step * 0.72) * rootR);
        }
      }
      ctx.closePath();

      var metalGrad = ctx.createRadialGradient(-radius * 0.25, -radius * 0.25, radius * 0.1, 0, 0, outerR);
      if (isFarBg) {
        metalGrad.addColorStop(0, '#5a4326');
        metalGrad.addColorStop(1, '#241a0e');
      } else if (isHazard) {
        metalGrad.addColorStop(0, '#e3e7ea');
        metalGrad.addColorStop(0.55, '#969da2');
        metalGrad.addColorStop(1, '#3d4247');
      } else {
        metalGrad.addColorStop(0, '#c99748');
        metalGrad.addColorStop(0.55, '#7c5522');
        metalGrad.addColorStop(1, '#38230c');
      }
      ctx.fillStyle = metalGrad;
      ctx.fill();
      ctx.lineWidth = isFarBg ? 1.5 : 2.5;
      ctx.strokeStyle = isHazard ? '#1d2226' : '#241507';
      ctx.stroke();

      // Inner cutout hollow ring
      ctx.fillStyle = isFarBg ? '#10120e' : (isHazard ? '#261712' : '#1b140c');
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.74, 0, Math.PI * 2);
      ctx.fill();

      // Heavy Brass Rim Ring
      ctx.strokeStyle = isHazard ? '#b8532c' : '#a87630';
      ctx.lineWidth = Math.max(5, radius * 0.13);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.81, 0, Math.PI * 2);
      ctx.stroke();

      // 6 Sculpted Spokes
      var spokeCount = 6;
      ctx.strokeStyle = isHazard ? '#7c5334' : '#8d6226';
      ctx.lineWidth = Math.max(4, radius * 0.1);
      for (var s = 0; s < spokeCount; s++) {
        var sa = (s / spokeCount) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(sa) * radius * 0.78, Math.sin(sa) * radius * 0.78);
        ctx.stroke();
      }

      // Rivets around the brass rim (for world gears)
      if (!isFarBg && radius >= 44) {
        ctx.fillStyle = isHazard ? '#f5b06b' : '#e6bc6e';
        for (var r = 0; r < 8; r++) {
          var ra = (r / 8) * Math.PI * 2 + 0.2;
          ctx.beginPath();
          ctx.arc(Math.cos(ra) * radius * 0.81, Math.sin(ra) * radius * 0.81, Math.max(2, radius * 0.032), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Nested inner counter-rotating gear ring (Frame 10 signature detail!)
      if (!isFarBg && radius >= 75) {
        ctx.save();
        ctx.rotate(-angle * 2.1);
        ctx.strokeStyle = '#c48f3d';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.44, 0, Math.PI * 2);
        ctx.stroke();
        for (var nt = 0; nt < 10; nt++) {
          var na = (nt / 10) * Math.PI * 2;
          ctx.fillStyle = '#b47d30';
          ctx.beginPath();
          ctx.arc(Math.cos(na) * radius * 0.48, Math.sin(na) * radius * 0.48, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Center Axle Hub
      ctx.fillStyle = isHazard ? '#d96936' : '#c99748';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#241407';
      ctx.stroke();

      ctx.fillStyle = '#18120c';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.085, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    /* ================= CURVED TERRAIN & ROLLER-TRACKS ================= */
    function drawTerrainRuns(state, cam, theme) {
      var runs = state.stage.terrainRuns;
      var bedrockBottom = Math.max(760, cam.bottom + 140);

      for (var i = 0; i < runs.length; i++) {
        var run = runs[i];
        if (run.maxX < cam.left - 120 || run.minX > cam.right + 120) continue;

        var startX = Math.max(run.minX, Math.floor((cam.left - 80) / 14) * 14);
        var endX = Math.min(run.maxX, Math.ceil((cam.right + 80) / 14) * 14);
        if (endX <= startX) continue;

        var pts = [];
        for (var x = startX; x <= endX; x += 14) {
          var s = engine.sampleSpline(run, x);
          if (s) pts.push({ x: x, y: s.y, tx: s.tx, ty: s.ty, nx: s.nx, ny: s.ny, style: s.style });
        }
        var lastS = engine.sampleSpline(run, endX);
        if (lastS && (!pts.length || pts[pts.length - 1].x !== endX)) {
          pts.push({ x: endX, y: lastS.y, tx: lastS.tx, ty: lastS.ty, nx: lastS.nx, ny: lastS.ny, style: lastS.style });
        }
        if (pts.length < 2) continue;

        // 1. Subterranean Rock / Trestle Under-Structure
        var isMainlyTrack = run.defaultStyle === 'track';
        // Draw wooden trestle support struts under 'track' segments!
        for (var k = 0; k < pts.length; k++) {
          var p = pts[k];
          if (p.style === 'track' && Math.round(p.x) % 56 < 14) {
            // Angled support timber beam plunging into cavern depths (Frame 10!)
            var lean = p.ty * 90;
            ctx.strokeStyle = '#1f1209';
            ctx.lineWidth = 13;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y + 12);
            ctx.lineTo(p.x - lean * 0.45, bedrockBottom);
            ctx.stroke();

            ctx.strokeStyle = '#4e2e16';
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y + 12);
            ctx.lineTo(p.x - lean * 0.45, bedrockBottom);
            ctx.stroke();
          }
        }

        // Draw deep solid rock body beneath moss/brass spans (and lower rock bed beneath track trestles)
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pts[0].x, bedrockBottom);
        for (var m = 0; m < pts.length; m++) {
          var dropY = pts[m].style === 'track' ? pts[m].y + 82 : pts[m].y + 4;
          ctx.lineTo(pts[m].x, dropY);
        }
        ctx.lineTo(pts[pts.length - 1].x, bedrockBottom);
        ctx.closePath();

        ctx.fillStyle = assets.stonePattern || theme.rockDeep;
        ctx.fill();

        // Rich vertical shadow gradient inside bedrock
        var rockGrad = ctx.createLinearGradient(0, 260, 0, bedrockBottom);
        rockGrad.addColorStop(0, 'rgba(38, 48, 42, 0.28)');
        rockGrad.addColorStop(0.55, 'rgba(12, 16, 14, 0.65)');
        rockGrad.addColorStop(1, 'rgba(5, 8, 6, 0.96)');
        ctx.fillStyle = rockGrad;
        ctx.fill();
        ctx.restore();

        // 2. Render Surface Cap by Style (Moss Hill, Curved Wooden Coaster Track, or Riveted Brass Deck)
        // Group consecutive points with the same style for silky continuous strokes
        var segStart = 0;
        while (segStart < pts.length - 1) {
          var segStyle = pts[segStart].style;
          var segEnd = segStart + 1;
          while (segEnd < pts.length - 1 && pts[segEnd].style === segStyle) {
            segEnd++;
          }
          drawTerrainStyleSpan(pts, segStart, segEnd, segStyle, theme);
          segStart = segEnd;
        }
      }
    }

    function drawTerrainStyleSpan(pts, i0, i1, style, theme) {
      if (style === 'track') {
        // Curved laminated dark-timber roller coaster rail + sleeper ties + gleaming rivets!
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Deep drop shadow below rail
        ctx.beginPath();
        for (var a = i0; a <= i1; a++) {
          if (a === i0) ctx.moveTo(pts[a].x, pts[a].y + 15);
          else ctx.lineTo(pts[a].x, pts[a].y + 15);
        }
        ctx.strokeStyle = 'rgba(7, 5, 4, 0.72)';
        ctx.lineWidth = 22;
        ctx.stroke();

        // Lower laminated wooden beam
        ctx.beginPath();
        for (var b = i0; b <= i1; b++) {
          if (b === i0) ctx.moveTo(pts[b].x, pts[b].y + 10);
          else ctx.lineTo(pts[b].x, pts[b].y + 10);
        }
        ctx.strokeStyle = '#331d0d';
        ctx.lineWidth = 18;
        ctx.stroke();

        // Main timber rail body
        ctx.beginPath();
        for (var c = i0; c <= i1; c++) {
          if (c === i0) ctx.moveTo(pts[c].x, pts[c].y + 6);
          else ctx.lineTo(pts[c].x, pts[c].y + 6);
        }
        ctx.strokeStyle = '#6c421e';
        ctx.lineWidth = 11;
        ctx.stroke();

        // Warm lit iron-trimmed upper track lip
        ctx.beginPath();
        for (var d = i0; d <= i1; d++) {
          if (d === i0) ctx.moveTo(pts[d].x, pts[d].y + 1);
          else ctx.lineTo(pts[d].x, pts[d].y + 1);
        }
        ctx.strokeStyle = '#ba8543';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        // Perpendicular wooden sleeper cleats & glowing brass rivets along the spline!
        for (var e = i0; e <= i1; e += 2) {
          var pt = pts[e];
          ctx.strokeStyle = '#241408';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(pt.x - pt.nx * 2, pt.y - pt.ny * 2);
          ctx.lineTo(pt.x - pt.nx * 16, pt.y - pt.ny * 16);
          ctx.stroke();

          ctx.fillStyle = '#e0ad58';
          ctx.beginPath();
          ctx.arc(pt.x - pt.nx * 7, pt.y - pt.ny * 7, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return;
      }

      if (style === 'brass') {
        // Riveted steampunk iron & brass deck
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (var j = i0; j <= i1; j++) {
          if (j === i0) ctx.moveTo(pts[j].x, pts[j].y + 10);
          else ctx.lineTo(pts[j].x, pts[j].y + 10);
        }
        ctx.strokeStyle = '#251e16';
        ctx.lineWidth = 22;
        ctx.stroke();

        ctx.beginPath();
        for (var j2 = i0; j2 <= i1; j2++) {
          if (j2 === i0) ctx.moveTo(pts[j2].x, pts[j2].y + 6);
          else ctx.lineTo(pts[j2].x, pts[j2].y + 6);
        }
        ctx.strokeStyle = '#7c5a2b';
        ctx.lineWidth = 11;
        ctx.stroke();

        ctx.beginPath();
        for (var j3 = i0; j3 <= i1; j3++) {
          if (j3 === i0) ctx.moveTo(pts[j3].x, pts[j3].y + 1);
          else ctx.lineTo(pts[j3].x, pts[j3].y + 1);
        }
        ctx.strokeStyle = '#e4b761';
        ctx.lineWidth = 3;
        ctx.stroke();

        for (var r = i0; r <= i1; r += 3) {
          ctx.fillStyle = '#f2cc7b';
          ctx.beginPath();
          ctx.arc(pts[r].x, pts[r].y + 7, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return;
      }

      // Default: Lush Painterly Mossy Stone Hill
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Dark mossy under-lip
      ctx.beginPath();
      for (var m1 = i0; m1 <= i1; m1++) {
        if (m1 === i0) ctx.moveTo(pts[m1].x, pts[m1].y + 11);
        else ctx.lineTo(pts[m1].x, pts[m1].y + 11);
      }
      ctx.strokeStyle = theme.mossDeep;
      ctx.lineWidth = 20;
      ctx.stroke();

      // Plush emerald moss body
      ctx.beginPath();
      for (var m2 = i0; m2 <= i1; m2++) {
        if (m2 === i0) ctx.moveTo(pts[m2].x, pts[m2].y + 4);
        else ctx.lineTo(pts[m2].x, pts[m2].y + 4);
      }
      ctx.strokeStyle = theme.mossMid;
      ctx.lineWidth = 11;
      ctx.stroke();

      // Sun-kissed top moss sheen
      ctx.beginPath();
      for (var m3 = i0; m3 <= i1; m3++) {
        if (m3 === i0) ctx.moveTo(pts[m3].x, pts[m3].y - 1);
        else ctx.lineTo(pts[m3].x, pts[m3].y - 1);
      }
      ctx.strokeStyle = theme.mossBright;
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Organic grass blades & mossy hanging tongues
      for (var g = i0; g <= i1; g += 2) {
        var gp = pts[g];
        var hSeed = Math.sin(gp.x * 0.13) * 0.5 + 0.5;
        // Hanging moss droplet
        ctx.fillStyle = theme.mossDeep;
        ctx.beginPath();
        ctx.ellipse(gp.x, gp.y + 15 + hSeed * 7, 5, 6 + hSeed * 5, 0, 0, Math.PI * 2);
        ctx.fill();
        // Little upward grass tuft
        ctx.strokeStyle = theme.mossBright;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(gp.x, gp.y);
        ctx.lineTo(gp.x + gp.nx * (6 + hSeed * 5) - 2, gp.y + gp.ny * (6 + hSeed * 5));
        ctx.stroke();
      }
      ctx.restore();
    }

    /* ================= MECHANICS, STRUCTURES & HAZARDS ================= */
    function drawSteamUpdrafts(state, cam) {
      var updrafts = state.stage.updrafts;
      var t = state.time;

      for (var i = 0; i < updrafts.length; i++) {
        var ud = updrafts[i];
        if (ud.x + ud.w < cam.left - 40 || ud.x > cam.right + 40) continue;

        ctx.save();
        // Soft glowing vertical air column
        var colGrad = ctx.createLinearGradient(0, ud.y, 0, ud.y - ud.h);
        colGrad.addColorStop(0, 'rgba(218, 255, 224, 0.34)');
        colGrad.addColorStop(0.55, 'rgba(182, 236, 206, 0.16)');
        colGrad.addColorStop(1, 'rgba(182, 236, 206, 0)');
        ctx.fillStyle = colGrad;
        ctx.fillRect(ud.x, ud.y - ud.h, ud.w, ud.h);

        // Rising wavy steam ribbons
        ctx.lineWidth = 3;
        for (var r = 0; r < 4; r++) {
          var rx = ud.x + ud.w * (0.16 + r * 0.23);
          var phase = (t * 2.4 + r * 1.1) % 1;
          var ribbonY = ud.y - phase * ud.h;
          var alpha = Math.sin(phase * Math.PI) * 0.52;
          ctx.strokeStyle = 'rgba(235, 255, 240, ' + alpha.toFixed(3) + ')';
          ctx.beginPath();
          for (var seg = 0; seg <= 6; seg++) {
            var sy = ribbonY + seg * 14;
            if (sy > ud.y) continue;
            var sx = rx + Math.sin(sy * 0.055 - t * 6 + r) * 9;
            if (seg === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.stroke();
        }

        // Floating glowing air chevrons showing upward buoyancy
        ctx.strokeStyle = 'rgba(220, 255, 210, 0.45)';
        ctx.lineWidth = 2.2;
        for (var ch = 0; ch < 3; ch++) {
          var cy = ud.y - ((t * 115 + ch * (ud.h / 3)) % ud.h);
          var cx = ud.x + ud.w * 0.5;
          ctx.beginPath();
          ctx.moveTo(cx - 12, cy + 6);
          ctx.lineTo(cx, cy - 5);
          ctx.lineTo(cx + 12, cy + 6);
          ctx.stroke();
        }

        // Brass Floor Steam Grate
        ctx.fillStyle = '#5c411d';
        ctx.fillRect(ud.x - 6, ud.y - 6, ud.w + 12, 18);
        ctx.strokeStyle = '#d6a24c';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(ud.x - 6, ud.y - 6, ud.w + 12, 18);
        for (var g = ud.x + 8; g < ud.x + ud.w - 4; g += 14) {
          ctx.fillStyle = '#1b140d';
          ctx.fillRect(g, ud.y - 2, 6, 10);
        }
        ctx.restore();
      }
    }

    function drawPlatformsAndBreakables(state, cam, theme) {
      var plats = state.stage.platforms;
      for (var i = 0; i < plats.length; i++) {
        var pl = plats[i];
        if (pl.x + pl.w < cam.left - 40 || pl.x > cam.right + 40) continue;

        ctx.save();
        // Drop shadow
        ctx.fillStyle = 'rgba(5, 8, 6, 0.5)';
        ctx.fillRect(pl.x + 4, pl.y + 6, pl.w, pl.h);

        if (pl.kind === 'stone') {
          ctx.fillStyle = theme.rockMid;
          ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
          ctx.strokeStyle = '#111614';
          ctx.lineWidth = 3;
          ctx.strokeRect(pl.x, pl.y, pl.w, pl.h);
          ctx.fillStyle = theme.rockLight;
          ctx.fillRect(pl.x + 3, pl.y + 3, pl.w - 6, 6);
        } else if (pl.kind === 'brass') {
          var bg = ctx.createLinearGradient(0, pl.y, 0, pl.y + pl.h);
          bg.addColorStop(0, '#c79543');
          bg.addColorStop(0.5, '#785220');
          bg.addColorStop(1, '#3a250d');
          ctx.fillStyle = bg;
          ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
          ctx.strokeStyle = '#241407';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(pl.x, pl.y, pl.w, pl.h);
          ctx.fillStyle = '#f6d482';
          for (var rx = pl.x + 14; rx < pl.x + pl.w - 8; rx += 28) {
            ctx.beginPath();
            ctx.arc(rx, pl.y + pl.h * 0.5, 2.6, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          // Weathered Timber Bridge Plank
          var tg = ctx.createLinearGradient(0, pl.y, 0, pl.y + pl.h);
          tg.addColorStop(0, '#966130');
          tg.addColorStop(0.55, '#593416');
          tg.addColorStop(1, '#2d1809');
          ctx.fillStyle = tg;
          ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
          ctx.strokeStyle = '#1f1006';
          ctx.lineWidth = 2.5;
          ctx.strokeRect(pl.x, pl.y, pl.w, pl.h);
          // Iron end caps
          ctx.fillStyle = '#47433e';
          ctx.fillRect(pl.x, pl.y, 10, pl.h);
          ctx.fillRect(pl.x + pl.w - 10, pl.y, 10, pl.h);
        }
        ctx.restore();
      }

      // Brittle Cracked Planks (break on Heavy-Drop!)
      for (var b = 0; b < state.breakables.length; b++) {
        var brk = state.breakables[b];
        if (brk.broken) continue;
        if (brk.x + brk.w < cam.left - 40 || brk.x > cam.right + 40) continue;

        ctx.save();
        var jx = brk.jitter > 0 ? Math.sin(state.time * 55) * 3 : 0;
        var jy = brk.jitter > 0 ? Math.cos(state.time * 48) * 1.5 : 0;
        ctx.translate(jx, jy);

        var bg2 = ctx.createLinearGradient(0, brk.y, 0, brk.y + brk.h);
        bg2.addColorStop(0, '#b57b3c');
        bg2.addColorStop(0.5, '#6e421c');
        bg2.addColorStop(1, '#361e0c');
        ctx.fillStyle = bg2;
        ctx.fillRect(brk.x, brk.y, brk.w, brk.h);
        ctx.strokeStyle = '#241206';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(brk.x, brk.y, brk.w, brk.h);

        // Glowing fracture lines showing it can be smashed with Heavy-Drop!
        ctx.strokeStyle = '#1d0d04';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(brk.x + brk.w * 0.34, brk.y);
        ctx.lineTo(brk.x + brk.w * 0.42, brk.y + brk.h * 0.55);
        ctx.lineTo(brk.x + brk.w * 0.37, brk.y + brk.h);
        ctx.moveTo(brk.x + brk.w * 0.65, brk.y);
        ctx.lineTo(brk.x + brk.w * 0.57, brk.y + brk.h * 0.62);
        ctx.lineTo(brk.x + brk.w * 0.64, brk.y + brk.h);
        ctx.stroke();

        // Warm subtle golden shimmer peeking through cracks from treasure below
        ctx.strokeStyle = 'rgba(255, 224, 118, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();
      }
    }

    function drawPlatesAndGates(state, cam) {
      // Draw glowing brass pressure conduits connecting each plate to its gate
      for (var i = 0; i < state.plates.length; i++) {
        var pl = state.plates[i];
        var linkedGate = null;
        for (var g = 0; g < state.gates.length; g++) {
          if (state.gates[g].id === pl.gateId) {
            linkedGate = state.gates[g];
            break;
          }
        }
        if (linkedGate) {
          ctx.save();
          var x1 = pl.x + pl.w * 0.5;
          var y1 = pl.y + 8;
          var x2 = linkedGate.x + linkedGate.w * 0.5;
          var y2 = linkedGate.y + 10;
          ctx.strokeStyle = pl.pressed ? '#8df26b' : '#705128';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x1, Math.min(y1, y2) + 22);
          ctx.lineTo(x2, Math.min(y1, y2) + 22);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.restore();
        }

        // Draw Brass Pressure Plate
        if (pl.x + pl.w < cam.left - 40 || pl.x > cam.right + 40) continue;
        ctx.save();
        var depress = pl.pressAnim * 10;
        // Base housing
        ctx.fillStyle = '#332412';
        ctx.fillRect(pl.x - 4, pl.y - 4, pl.w + 8, 12);
        // Brass spring plate
        var capGrad = ctx.createLinearGradient(pl.x, pl.y - 16 + depress, pl.x, pl.y);
        capGrad.addColorStop(0, pl.pressed ? '#98f573' : '#f7cd64');
        capGrad.addColorStop(1, pl.pressed ? '#2e7d36' : '#9c661c');
        ctx.fillStyle = capGrad;
        ctx.fillRect(pl.x, pl.y - 14 + depress, pl.w, 12);
        ctx.strokeStyle = '#241407';
        ctx.lineWidth = 2;
        ctx.strokeRect(pl.x, pl.y - 14 + depress, pl.w, 12);

        // Downward slam icon indicator above unpressed plate
        if (!pl.pressed) {
          var bob = Math.sin(state.time * 4.5) * 3;
          ctx.fillStyle = pl.hintPulse > 0 ? '#fff2a6' : 'rgba(246, 205, 99, 0.72)';
          var cx = pl.x + pl.w * 0.5;
          var cy = pl.y - 26 + bob;
          ctx.beginPath();
          ctx.moveTo(cx - 7, cy - 6);
          ctx.lineTo(cx + 7, cy - 6);
          ctx.lineTo(cx, cy + 4);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Draw Spiked Iron Gates
      for (var k = 0; k < state.gates.length; k++) {
        var gate = state.gates[k];
        if (gate.x + gate.w < cam.left - 40 || gate.x > cam.right + 40) continue;
        var visH = Math.max(14, gate.h * (1 - gate.openAnim * 0.92));

        ctx.save();
        // Heavy iron frame
        var gg = ctx.createLinearGradient(gate.x, 0, gate.x + gate.w, 0);
        gg.addColorStop(0, '#2e3336');
        gg.addColorStop(0.5, '#6b7278');
        gg.addColorStop(1, '#25292c');
        ctx.fillStyle = gg;
        ctx.fillRect(gate.x, gate.y, gate.w, visH);

        // Brass horizontal reinforcement bands
        ctx.fillStyle = '#9c6e29';
        ctx.fillRect(gate.x - 2, gate.y + visH * 0.25, gate.w + 4, 8);
        ctx.fillRect(gate.x - 2, gate.y + visH * 0.72, gate.w + 4, 8);

        ctx.strokeStyle = '#141719';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(gate.x, gate.y, gate.w, visH);

        // Bottom iron gate teeth
        ctx.fillStyle = '#aeb5ba';
        for (var tx = gate.x + 4; tx < gate.x + gate.w - 4; tx += 10) {
          ctx.beginPath();
          ctx.moveTo(tx, gate.y + visH);
          ctx.lineTo(tx + 4, gate.y + visH + 10);
          ctx.lineTo(tx + 8, gate.y + visH);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    function drawPistons(state, cam) {
      for (var i = 0; i < state.pistons.length; i++) {
        var pis = state.pistons[i];
        if (pis.x + pis.w < cam.left - 80 || pis.x > cam.right + 80) continue;

        ctx.save();
        var cx = pis.x + pis.w * 0.5;
        if (pis.axis === 'y') {
          // Vertical hydraulic brass shaft
          var rodGrad = ctx.createLinearGradient(cx - 14, 0, cx + 14, 0);
          rodGrad.addColorStop(0, '#4a3114');
          rodGrad.addColorStop(0.45, '#d4a14c');
          rodGrad.addColorStop(1, '#3b240c');
          ctx.fillStyle = rodGrad;
          ctx.fillRect(cx - 13, pis.y + pis.h, 26, 260);
          ctx.strokeStyle = '#1f1207';
          ctx.lineWidth = 2;
          ctx.strokeRect(cx - 13, pis.y + pis.h, 26, 260);
        } else {
          // Horizontal rail bar behind moving platform
          ctx.fillStyle = '#2d251e';
          ctx.fillRect(pis.baseX - pis.range + 10, pis.y + pis.h * 0.5 - 5, pis.w + pis.range * 2 - 20, 10);
          ctx.strokeStyle = '#a87833';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(pis.baseX - pis.range + 10, pis.y + pis.h * 0.5 - 5, pis.w + pis.range * 2 - 20, 10);
        }

        // Riveted Brass Piston Cap
        var capGrad = ctx.createLinearGradient(0, pis.y, 0, pis.y + pis.h);
        capGrad.addColorStop(0, '#e8bc66');
        capGrad.addColorStop(0.5, '#9e6d24');
        capGrad.addColorStop(1, '#472d0e');
        ctx.fillStyle = capGrad;
        ctx.fillRect(pis.x, pis.y, pis.w, pis.h);
        ctx.strokeStyle = '#211306';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(pis.x, pis.y, pis.w, pis.h);

        // Glowing rim rivets
        ctx.fillStyle = '#fff0b2';
        for (var rx = pis.x + 14; rx < pis.x + pis.w - 8; rx += 22) {
          ctx.beginPath();
          ctx.arc(rx, pis.y + pis.h * 0.5, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    function drawSpikes(state, cam) {
      var spikes = state.stage.spikes;
      for (var i = 0; i < spikes.length; i++) {
        var sp = spikes[i];
        if (sp.x + sp.w < cam.left - 30 || sp.x > cam.right + 30) continue;

        ctx.save();
        var toothW = 16;
        var count = Math.max(2, Math.floor(sp.w / toothW));
        var actualW = sp.w / count;

        for (var t = 0; t < count; t++) {
          var sx = sp.x + t * actualW;
          var sg = ctx.createLinearGradient(sx, sp.y - 22, sx + actualW, sp.y);
          sg.addColorStop(0, '#eef3f6');
          sg.addColorStop(0.5, '#869098');
          sg.addColorStop(1, '#2b3034');
          ctx.fillStyle = sg;
          ctx.beginPath();
          ctx.moveTo(sx + 1, sp.y + 4);
          ctx.lineTo(sx + actualW * 0.5, sp.y - 22);
          ctx.lineTo(sx + actualW - 1, sp.y + 4);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#181c1f';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        // Riveted iron baseplate
        ctx.fillStyle = '#33383c';
        ctx.fillRect(sp.x - 2, sp.y, sp.w + 4, 10);
        ctx.strokeStyle = '#15181a';
        ctx.lineWidth = 2;
        ctx.strokeRect(sp.x - 2, sp.y, sp.w + 4, 10);
        ctx.restore();
      }
    }

    function drawWorldGears(state, cam, hazardPass, theme) {
      for (var i = 0; i < state.gears.length; i++) {
        var g = state.gears[i];
        if (!!g.hazard !== hazardPass) continue;
        if (g.x + g.radius * 1.4 < cam.left - 60 || g.x - g.radius * 1.4 > cam.right + 60) continue;

        // Draw iron guide rail for patrolling saw-gears
        if (hazardPass && g.patrolAxis) {
          ctx.save();
          ctx.strokeStyle = '#3b332b';
          ctx.lineWidth = 8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          if (g.patrolAxis === 'x') {
            ctx.moveTo(g.baseX - g.patrolRange, g.baseY);
            ctx.lineTo(g.baseX + g.patrolRange, g.baseY);
          } else {
            ctx.moveTo(g.baseX, g.baseY - g.patrolRange);
            ctx.lineTo(g.baseX, g.baseY + g.patrolRange);
          }
          ctx.stroke();
          ctx.strokeStyle = '#8a6839';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }

        drawClockworkGear(g.x, g.y, g.radius, g.angle, g.teeth, g.hazard, false, theme);
      }
    }

    /* ================= HANGING LANTERNS & CHECKPOINTS ================= */
    function drawLanternsAndCheckpoints(state, cam) {
      var t = state.time;

      // Decorative warm tungsten lanterns
      var lanterns = state.stage.lanterns;
      for (var i = 0; i < lanterns.length; i++) {
        var ln = lanterns[i];
        if (ln.x + ln.radius < cam.left - 80 || ln.x - ln.radius > cam.right + 80) continue;
        var sway = Math.sin(t * 1.35 + i * 1.7) * 5;
        drawSingleLantern(ln.x + sway, ln.y, ln.chainLen, ln.radius, ln.intensity, true, false, t + i);
      }

      // Interactive Checkpoint Lanterns
      for (var c = 0; c < state.checkpoints.length; c++) {
        var cp = state.checkpoints[c];
        if (cp.x + 240 < cam.left - 60 || cp.x - 240 > cam.right + 60) continue;
        var cSway = Math.sin(t * 1.6 + c * 2.2) * 4;
        drawSingleLantern(cp.x + cSway, cp.y, cp.chainLen, cp.active ? 235 : 90, cp.active ? 1.0 : 0.32, cp.active, true, t + c);
      }
    }

    function drawSingleLantern(x, y, chainLen, glowRadius, intensity, lit, isCheckpoint, phase) {
      var flicker = lit ? 0.94 + Math.sin(phase * 7.5) * 0.04 + Math.sin(phase * 13.2) * 0.02 : 0.6;

      ctx.save();
      // Hanging iron chain going cleanly up into ceiling
      ctx.strokeStyle = '#3d3023';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y - 14);
      ctx.lineTo(x, y - (chainLen || 240));
      ctx.stroke();

      // Volumetric warm downward golden light cone (matching Frame 09 & 10 atmosphere!)
      if (lit) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var coneGrad = ctx.createRadialGradient(x, y + 8, 12, x, y + 115, glowRadius * 1.05);
        coneGrad.addColorStop(0, 'rgba(255, 224, 128, ' + (0.28 * intensity * flicker).toFixed(3) + ')');
        coneGrad.addColorStop(0.45, 'rgba(232, 148, 36, ' + (0.14 * intensity * flicker).toFixed(3) + ')');
        coneGrad.addColorStop(1, 'rgba(232, 148, 36, 0)');
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(x - 16, y);
        ctx.lineTo(x + 16, y);
        ctx.lineTo(x + glowRadius * 0.72, y + glowRadius * 1.15);
        ctx.lineTo(x - glowRadius * 0.72, y + glowRadius * 1.15);
        ctx.closePath();
        ctx.fill();

        // Warm radial tungsten pool lighting timber wall behind bulb
        if (assets.glowWarm) {
          var gSize = glowRadius * 1.55 * flicker;
          ctx.globalAlpha = 0.78 * intensity;
          ctx.drawImage(assets.glowWarm, x - gSize * 0.5, y - gSize * 0.5, gSize, gSize);
        }
        if (isCheckpoint && assets.glowEmerald) {
          ctx.globalAlpha = 0.42;
          ctx.drawImage(assets.glowEmerald, x - 95, y - 95, 190, 190);
        }
        ctx.restore();
      }

      // Wrought-iron lantern cap & cage
      ctx.fillStyle = isCheckpoint ? '#6d5022' : '#4a351e';
      ctx.beginPath();
      ctx.moveTo(x - 14, y - 10);
      ctx.lineTo(x, y - 20);
      ctx.lineTo(x + 14, y - 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#1b1208';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Tungsten glass bulb
      ctx.fillStyle = lit ? '#ffe999' : '#464d47';
      ctx.beginPath();
      ctx.ellipse(x, y + 3, 10, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = lit ? '#d6891f' : '#242925';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Bright incandescent core
      if (lit) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y + 2, 5.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bottom finial cap
      ctx.fillStyle = '#3b2916';
      ctx.fillRect(x - 6, y + 15, 12, 4);
      ctx.restore();
    }

    /* ================= STAGE GOAL / GRAND TREASURE CHEST ================= */
    function drawGoal(state, cam) {
      var goal = state.stage.goal;
      if (goal.x + 180 < cam.left || goal.x - 180 > cam.right) return;

      var gx = goal.x;
      var gy = goal.y;
      var t = state.time;

      ctx.save();
      // Radiant golden aura behind goal
      if (assets.glowWarm) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        var pulse = 240 + Math.sin(t * 3) * 18;
        ctx.globalAlpha = 0.72;
        ctx.drawImage(assets.glowWarm, gx - pulse * 0.5, gy - 55 - pulse * 0.5, pulse, pulse);
        ctx.restore();
      }

      if (goal.kind === 'chest') {
        // Stage 3: THE GRAND GOLD TREASURE CHEST!
        // Pedestal
        ctx.fillStyle = '#5c3c19';
        ctx.fillRect(gx - 64, gy - 12, 128, 16);
        ctx.strokeStyle = '#e6b85c';
        ctx.lineWidth = 2;
        ctx.strokeRect(gx - 64, gy - 12, 128, 16);

        // Chest Body
        var chestGrad = ctx.createLinearGradient(gx - 48, gy - 56, gx + 48, gy - 10);
        chestGrad.addColorStop(0, '#8a4c1d');
        chestGrad.addColorStop(0.5, '#592e0f');
        chestGrad.addColorStop(1, '#361a08');
        ctx.fillStyle = chestGrad;
        ctx.fillRect(gx - 48, gy - 56, 96, 44);
        ctx.strokeStyle = '#f2c155';
        ctx.lineWidth = 4;
        ctx.strokeRect(gx - 48, gy - 56, 96, 44);

        // Open Vault Lid
        ctx.fillStyle = '#6b3814';
        ctx.beginPath();
        ctx.moveTo(gx - 52, gy - 56);
        ctx.quadraticCurveTo(gx, gy - 102, gx + 52, gy - 56);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#f2c155';
        ctx.lineWidth = 4;
        ctx.stroke();

        // Overflowing pile of sparkling gold coins!
        var pile = [[-30, -58], [-15, -66], [0, -70], [16, -65], [30, -58], [-22, -55], [8, -58], [22, -54]];
        for (var i = 0; i < pile.length; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#ffe97d' : '#f2b82e';
          ctx.beginPath();
          ctx.arc(gx + pile[i][0], gy + pile[i][1], 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#9e620c';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        // Brass lock medallion
        ctx.fillStyle = '#ffe588';
        ctx.beginPath();
        ctx.arc(gx, gy - 36, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#4a2b08';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        // Stage 1 Mossy Arch / Stage 2 Brass Clockwork Lift Archway
        ctx.fillStyle = goal.kind === 'lift' ? '#3d2a16' : '#263029';
        ctx.beginPath();
        ctx.arc(gx, gy - 68, 56, Math.PI, 0);
        ctx.lineTo(gx + 56, gy);
        ctx.lineTo(gx - 56, gy);
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = goal.kind === 'lift' ? '#d49d44' : '#639e46';
        ctx.stroke();

        // Luminous golden portal inner mist
        var pGrad = ctx.createRadialGradient(gx, gy - 46, 6, gx, gy - 46, 52);
        pGrad.addColorStop(0, '#fff7c2');
        pGrad.addColorStop(0.55, 'rgba(245, 182, 52, 0.72)');
        pGrad.addColorStop(1, 'rgba(92, 56, 14, 0.2)');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(gx, gy - 66, 40, Math.PI, 0);
        ctx.lineTo(gx + 40, gy);
        ctx.lineTo(gx - 40, gy);
        ctx.closePath();
        ctx.fill();

        // Spinning Brass Crown Emblem on keystone
        drawClockworkGear(gx, gy - 122, 20, t * 1.1, 10, false, false, THEMES.mine);
      }
      ctx.restore();
    }

    /* ================= SHIMMERING EMBOSSED GOLD COINS ================= */
    function drawCoins(state, cam) {
      var coins = state.coins;
      var t = state.time;

      for (var i = 0; i < coins.length; i++) {
        var c = coins[i];
        if (c.collected) continue;
        if (c.x + 40 < cam.left || c.x - 40 > cam.right) continue;

        var bobY = c.y + Math.sin(t * 3.1 + c.phase) * 4.5;
        var spin = Math.cos(t * 2.9 + c.phase);
        var sx = Math.max(0.18, Math.abs(spin));
        var r = 16;

        ctx.save();
        // Warm golden halo behind coin (Frame 10!)
        if (assets.glowGold) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.72;
          ctx.drawImage(assets.glowGold, c.x - 32, bobY - 32, 64, 64);
          ctx.restore();
        }

        ctx.translate(c.x, bobY);

        // Edge thickness when spinning sideways
        ctx.fillStyle = '#9c5e0b';
        ctx.beginPath();
        ctx.ellipse(spin > 0 ? -2.2 : 2.2, 0, r * sx, r, 0, 0, Math.PI * 2);
        ctx.fill();

        // Main Gold Coin Face
        var cg = ctx.createRadialGradient(-r * 0.3 * sx, -r * 0.3, 2, 0, 0, r);
        cg.addColorStop(0, '#fff7ba');
        cg.addColorStop(0.45, '#f6c23a');
        cg.addColorStop(0.85, '#c27c14');
        cg.addColorStop(1, '#7a4708');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * sx, r, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#6c3e07';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Inner embossed ring & star emblem
        if (sx > 0.34) {
          ctx.strokeStyle = 'rgba(255, 246, 178, 0.85)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 0.72 * sx, r * 0.72, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = '#ffdf66';
          ctx.strokeStyle = '#9c5e0b';
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (var p = 0; p < 8; p++) {
            var a = (p / 8) * Math.PI * 2 - Math.PI * 0.5;
            var rr = p % 2 === 0 ? 6.5 : 3.1;
            var px = Math.cos(a) * rr * sx;
            var py = Math.sin(a) * rr;
            if (p === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // Animated specular glint flash
        var glint = Math.sin(t * 4.5 + c.phase * 2.1);
        if (glint > 0.72) {
          ctx.fillStyle = 'rgba(255, 255, 255, ' + ((glint - 0.72) / 0.28 * 0.85).toFixed(2) + ')';
          ctx.beginPath();
          ctx.ellipse(-4 * sx, -6, 4.5 * sx, 2.2, -0.5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }
    }

    /* ================= LEO: THE GREEN MUSTACHIOED FUZZBALL HERO ================= */
    function drawLeo(state) {
      var p = state.player;
      if (!p) return;

      // Invulnerability blink after damage
      if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0) {
        return;
      }

      var inflateScale = 1 + p.inflateAmount * 0.55; // Smoothly puffs up to 1.55x!
      var r = p.radius * inflateScale;

      ctx.save();
      ctx.translate(p.x, p.y);

      // Contact shadow when grounded
      if (p.grounded) {
        ctx.save();
        var slopeAng = Math.atan2(p.groundTy, p.groundTx);
        ctx.rotate(slopeAng);
        ctx.fillStyle = 'rgba(6, 12, 7, 0.55)';
        ctx.beginPath();
        ctx.ellipse(0, p.radius - 1, r * 0.98 * p.squashX, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Momentum boost golden speed glow
      if (p.boostGlow > 0.05) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255, 224, 110, ' + (p.boostGlow * 0.32).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Apply squash-and-stretch transform
      ctx.save();
      ctx.scale(p.squashX, p.squashY);

      // 1. Translucent Airy Inflate Bubble Sheen (inspired by Frame 09!)
      if (p.inflateAmount > 0.04) {
        var bR = r * 1.16;
        var airGrad = ctx.createRadialGradient(-bR * 0.28, -bR * 0.3, bR * 0.1, 0, 0, bR);
        airGrad.addColorStop(0, 'rgba(235, 255, 232, ' + (0.28 * p.inflateAmount).toFixed(3) + ')');
        airGrad.addColorStop(0.68, 'rgba(145, 238, 165, ' + (0.16 * p.inflateAmount).toFixed(3) + ')');
        airGrad.addColorStop(1, 'rgba(220, 255, 235, ' + (0.52 * p.inflateAmount).toFixed(3) + ')');
        ctx.fillStyle = airGrad;
        ctx.beginPath();
        ctx.arc(0, 0, bR, 0, Math.PI * 2);
        ctx.fill();

        // Crisp translucent bubble specular arc
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.72 * p.inflateAmount).toFixed(3) + ')';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, bR * 0.84, Math.PI * 1.12, Math.PI * 1.48);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.78 * p.inflateAmount).toFixed(3) + ')';
        ctx.beginPath();
        ctx.ellipse(-bR * 0.42, -bR * 0.42, 5.5, 3, -0.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Plush Multi-Tuft Emerald Moss Fur Body (subtle rolling rotation!)
      ctx.save();
      ctx.rotate(p.rollAngle * 0.35);
      var tufts = 22;
      ctx.beginPath();
      for (var i = 0; i < tufts * 2; i++) {
        var ang = (i / (tufts * 2)) * Math.PI * 2;
        var isTip = i % 2 === 0;
        var wobble = Math.sin(i * 1.7 + state.time * 4) * 1.1;
        var rad = isTip ? r * 1.14 + wobble : r * 0.91;
        var fx = Math.cos(ang) * rad;
        var fy = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(fx, fy);
        else ctx.lineTo(fx, fy);
      }
      ctx.closePath();

      var furGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.34, r * 0.12, 0, 0, r * 1.15);
      furGrad.addColorStop(0, '#82e663');
      furGrad.addColorStop(0.42, '#349440');
      furGrad.addColorStop(0.82, '#195424');
      furGrad.addColorStop(1, '#0d2e14');
      ctx.fillStyle = furGrad;
      ctx.fill();

      ctx.strokeStyle = '#0b2410';
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Inner plush fur texture strokes
      ctx.strokeStyle = 'rgba(154, 240, 118, 0.28)';
      ctx.lineWidth = 1.6;
      for (var ft = 0; ft < 8; ft++) {
        var fa = (ft / 8) * Math.PI * 2 + 0.3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(fa) * r * 0.55, Math.sin(fa) * r * 0.55);
        ctx.lineTo(Math.cos(fa) * r * 0.88, Math.sin(fa) * r * 0.88);
        ctx.stroke();
      }
      ctx.restore();

      // Warm amber lantern rim-light glow along top crest of fur
      ctx.strokeStyle = 'rgba(255, 224, 130, 0.42)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();

      // 3. Expressive Face (stays comfortably upright and tracks velocity/coins!)
      var faceOffX = p.lookX * r * 0.18;
      var faceOffY = -r * 0.1 + p.lookY * r * 0.08;
      var eyeSpread = r * 0.3;
      var eyeRx = r * (0.24 + p.inflateAmount * 0.03);
      var eyeRy = r * (0.28 + p.inflateAmount * 0.04 - p.heavyAmount * 0.09);
      var isBlinking = p.blinkDur > 0;

      // Left & Right White Eyes
      for (var side = -1; side <= 1; side += 2) {
        var ex = faceOffX + side * eyeSpread;
        var ey = faceOffY;
        if (isBlinking) {
          ctx.strokeStyle = '#123418';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(ex - eyeRx * 0.8, ey);
          ctx.quadraticCurveTo(ex, ey + 4, ex + eyeRx * 0.8, ey);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#fcfef9';
          ctx.beginPath();
          ctx.ellipse(ex, ey, eyeRx, eyeRy, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#133519';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Tracking Pupils
          var px = ex + p.lookX * eyeRx * 0.38;
          var py = ey + p.lookY * eyeRy * 0.35;
          var pr = eyeRx * (0.48 - p.inflateAmount * 0.06);
          ctx.fillStyle = '#0e1410';
          ctx.beginPath();
          ctx.arc(px, py, pr, 0, Math.PI * 2);
          ctx.fill();

          // Crisp glossy catchlight
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(px - pr * 0.35, py - pr * 0.38, pr * 0.36, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Expressive Mossy Eyebrows (cheerful / wide-eyed floating / fierce heavy-drop!)
      ctx.strokeStyle = '#0f3316';
      ctx.lineWidth = Math.max(3, r * 0.14);
      ctx.lineCap = 'round';
      var browTilt = p.heavyAmount * 0.32 - p.inflateAmount * 0.22;
      for (var bs = -1; bs <= 1; bs += 2) {
        var bx0 = faceOffX + bs * (eyeSpread - eyeRx * 0.9);
        var bx1 = faceOffX + bs * (eyeSpread + eyeRx * 0.95);
        var byInner = faceOffY - eyeRy - 2 + browTilt * r * 0.42;
        var byOuter = faceOffY - eyeRy - 4 - browTilt * r * 0.35;
        ctx.beginPath();
        ctx.moveTo(bx0, byInner);
        ctx.lineTo(bx1, byOuter);
        ctx.stroke();
      }

      // 4. Classic Sculpted Handlebar Mustache!
      // Fluffs proudly upward when inflating, widens & flattens when heavy-dropping!
      var mY = faceOffY + eyeRy + r * 0.08;
      var mSpread = r * (0.86 + p.heavyAmount * 0.24 - p.inflateAmount * 0.06);
      var mCurlUp = r * (0.14 + p.inflateAmount * 0.22 - p.heavyAmount * 0.16);
      var flutter = Math.sin(state.time * 16) * Math.min(3.5, Math.abs(p.vx) / 140);

      var musGrad = ctx.createLinearGradient(0, mY - 6, 0, mY + r * 0.4);
      musGrad.addColorStop(0, '#9fc490');
      musGrad.addColorStop(0.5, '#52784a');
      musGrad.addColorStop(1, '#233b22');

      ctx.fillStyle = musGrad;
      ctx.strokeStyle = '#142615';
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';

      for (var ms = -1; ms <= 1; ms += 2) {
        ctx.beginPath();
        ctx.moveTo(faceOffX, mY);
        ctx.bezierCurveTo(
          faceOffX + ms * mSpread * 0.38, mY - r * 0.22,
          faceOffX + ms * mSpread * 0.78, mY + r * 0.18,
          faceOffX + ms * mSpread, mY - mCurlUp + flutter * ms
        );
        ctx.bezierCurveTo(
          faceOffX + ms * (mSpread + r * 0.12), mY + r * 0.22,
          faceOffX + ms * mSpread * 0.56, mY + r * 0.44,
          faceOffX, mY + r * 0.17
        );
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
      ctx.restore();
    }

    /* ================= PARTICLES, AMBIENT MOTES & POPUPS ================= */
    function drawAmbientMotes(state, cam) {
      var motes = state.ambientMotes;
      var t = state.time;
      ctx.save();
      for (var i = 0; i < motes.length; i++) {
        var m = motes[i];
        if (m.x < cam.left - 20 || m.x > cam.right + 20) continue;
        var my = m.y + Math.sin(t * m.speed + m.phase) * 16;
        var alpha = 0.2 + (Math.sin(t * 1.8 + m.phase) * 0.5 + 0.5) * 0.45;
        ctx.fillStyle = 'rgba(255, 228, 138, ' + alpha.toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(m.x, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawParticlesAndPopups(state) {
      // Particles
      for (var i = 0; i < state.particles.length; i++) {
        var pt = state.particles[i];
        var alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(pt.x, pt.y);
        if (pt.kind === 'splinter') {
          ctx.rotate(pt.rot);
          ctx.fillStyle = pt.color;
          ctx.fillRect(-pt.size, -pt.size * 0.32, pt.size * 2, pt.size * 0.64);
        } else if (pt.kind === 'steam') {
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(0, 0, pt.size * (1.45 - alpha * 0.5), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(0, 0, pt.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Floating Score / Combo Popups
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 15px system-ui, -apple-system, sans-serif';
      for (var k = 0; k < state.popups.length; k++) {
        var pop = state.popups[k];
        var pAlpha = Math.max(0, Math.min(1, pop.life / pop.maxLife));
        ctx.globalAlpha = pAlpha;
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(12, 16, 12, 0.85)';
        ctx.strokeText(pop.text, pop.x, pop.y);
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }
      ctx.restore();
    }

    /* ================= LAYER 8: FOREGROUND ROCK SILHOUETTES & VIGNETTE ================= */
    function drawForegroundAndVignette(theme, cam) {
      // Foreground mossy boulder silhouettes (1.24x parallax) along the very bottom edge (Frame 10!)
      ctx.save();
      var fgScroll = -(cam.camX * 1.24);
      var period = 360;
      var first = Math.floor(-fgScroll / period) - 1;
      var count = Math.ceil(viewW / period) + 3;
      var maxH = Math.min(54, viewH * 0.11); // Keeps bottom gameplay 100% clear!

      for (var i = first; i < first + count; i++) {
        var bx = i * period + fgScroll;
        var h1 = maxH * (0.55 + (Math.abs(i * 41) % 45) / 100);
        var w1 = 120 + (Math.abs(i * 23) % 85);

        ctx.fillStyle = theme.fgRock;
        ctx.beginPath();
        ctx.moveTo(bx - 20, viewH + 4);
        ctx.lineTo(bx + w1 * 0.16, viewH - h1 * 0.72);
        ctx.lineTo(bx + w1 * 0.48, viewH - h1);
        ctx.lineTo(bx + w1 * 0.82, viewH - h1 * 0.65);
        ctx.lineTo(bx + w1 + 15, viewH + 4);
        ctx.closePath();
        ctx.fill();

        // Warm lantern top-rim catchlight on foreground mossy boulder
        ctx.strokeStyle = theme.fgRim;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(bx + w1 * 0.18, viewH - h1 * 0.72);
        ctx.lineTo(bx + w1 * 0.48, viewH - h1);
        ctx.lineTo(bx + w1 * 0.8, viewH - h1 * 0.66);
        ctx.stroke();
      }
      ctx.restore();

      // Cinematic warm-edged vignette
      if (global.GamesParkGraphics && typeof global.GamesParkGraphics.drawCinematicGrade === 'function') {
        global.GamesParkGraphics.drawCinematicGrade(ctx, viewW, viewH, 'warm-rain');
      } else {
        var vig = ctx.createRadialGradient(
          viewW * 0.5, viewH * 0.48, Math.min(viewW, viewH) * 0.34,
          viewW * 0.5, viewH * 0.5, Math.max(viewW, viewH) * 0.74
        );
        vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vig.addColorStop(1, 'rgba(4, 7, 5, 0.56)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, viewW, viewH);
      }
    }

    /* ================= MASTER FRAME RENDER ================= */
    function render() {
      var state = engine.state;
      if (!state || !state.stage) return;

      var theme = THEMES[state.stage.theme] || THEMES.woods;
      var cam = computeCameraTransform(state);

      ctx.save();
      ctx.scale(dpr, dpr);

      // Layers 0-2: Atmospheric Sky, Sunbeams, Far Parallax & Timber Walls
      drawBackdrop(theme, state, cam);

      // Enter World Camera Transform
      ctx.save();
      ctx.translate(viewW * 0.5, viewH * 0.5);
      ctx.scale(cam.scale, cam.scale);
      ctx.translate(-cam.camX, -cam.camY);

      // World-Space Background Monumental Brass Cogwheels (Frame 10 centerpiece!)
      drawWorldGears(state, cam, false, theme);

      // Hanging Warm Lanterns & Volumetric Glow Cones (behind foreground rails so wood glows warm!)
      drawLanternsAndCheckpoints(state, cam);

      // Steam Updraft Plumes
      drawSteamUpdrafts(state, cam);

      // Smooth Curved Terrain & Wooden Roller-Tracks
      drawTerrainRuns(state, cam, theme);

      // Platforms, Brittle Cracked Planks, Pressure Plates, Gates, Moving Pistons, Spikes
      drawPlatformsAndBreakables(state, cam, theme);
      drawPlatesAndGates(state, cam);
      drawPistons(state, cam);
      drawSpikes(state, cam);

      // Hazard Spiked Brass Cogwheels
      drawWorldGears(state, cam, true, theme);

      // Stage Arch / Lift / Grand Gold Treasure Chest
      drawGoal(state, cam);

      // Shimmering Embossed Gold Coins
      drawCoins(state, cam);

      // Ambient drifting golden pollen / lantern motes
      drawAmbientMotes(state, cam);

      // Hero: Expressive Green Mustachioed Leo
      drawLeo(state);

      // Particles & Floating Score/Combo Popups
      drawParticlesAndPopups(state);

      ctx.restore();

      // Layer 8: Foreground Silhouettes & Soft Vignette
      drawForegroundAndVignette(theme, cam);

      ctx.restore();
    }

    return {
      resize: resize,
      render: render
    };
  }

  global.LeosRenderer = {
    create: createRenderer
  };
})(window);
