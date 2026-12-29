/* Grayland: Noir Wings — Atmospheric Monochrome Silhouette Canvas Renderer */
(function () {
  'use strict';

  var ZONE_PALETTES = [
    // Zone 0: Rainy Outskirts (exact overcast monochrome from reference frames)
    { top: [52, 57, 64], mid: [130, 138, 147], hor: [208, 215, 222], fog: [184, 193, 202] },
    // Zone 1: Neon Foundry (dark twilight industrial slate)
    { top: [28, 34, 44], mid: [76, 86, 98], hor: [144, 155, 166], fog: [112, 124, 138] },
    // Zone 2: Shadow Skyline (noir gothic storm city)
    { top: [24, 28, 36], mid: [69, 76, 86], hor: [148, 156, 166], fog: [122, 130, 142] },
    // Zone 3: Spire of Light (tempest sky ready to break into dawn)
    { top: [26, 30, 38], mid: [82, 89, 100], hor: [170, 178, 188], fog: [146, 154, 166] }
  ];

  var DAWN_PALETTE = {
    top: [66, 56, 52],
    mid: [192, 148, 92],
    hor: [255, 233, 176],
    fog: [252, 224, 164]
  };

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpRGB(c1, c2, t) {
    return [
      Math.round(lerp(c1[0], c2[0], t)),
      Math.round(lerp(c1[1], c2[1], t)),
      Math.round(lerp(c1[2], c2[2], t))
    ];
  }

  function rgbStr(c, a) {
    if (a === undefined) return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }

  function createRenderer(canvas) {
    var ctx = canvas.getContext('2d', { alpha: false });
    var dpr = 1;

    function resize(cssW, cssH) {
      dpr = (window.GamesParkGraphics && typeof window.GamesParkGraphics.getDpr === 'function')
        ? window.GamesParkGraphics.getDpr(2)
        : Math.min(window.devicePixelRatio || 1, 2);
      var pw = Math.max(1, Math.round(cssW * dpr));
      var ph = Math.max(1, Math.round(cssH * dpr));
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
    }

    function getBlendedPalette(state) {
      var progress = Math.max(0, Math.min(1, state.distance / state.TOTAL_DISTANCE));
      var exact = progress * 4;
      var z0 = Math.min(3, Math.floor(exact));
      var z1 = Math.min(3, z0 + 1);
      var localT = exact - z0;
      var blendT = localT > 0.8 ? (localT - 0.8) / 0.2 : 0;

      var p0 = ZONE_PALETTES[z0];
      var p1 = ZONE_PALETTES[z1];
      var base = {
        top: lerpRGB(p0.top, p1.top, blendT),
        mid: lerpRGB(p0.mid, p1.mid, blendT),
        hor: lerpRGB(p0.hor, p1.hor, blendT),
        fog: lerpRGB(p0.fog, p1.fog, blendT)
      };

      if (state.sunbreak > 0.001) {
        var sb = Math.min(1, state.sunbreak);
        return {
          top: lerpRGB(base.top, DAWN_PALETTE.top, sb),
          mid: lerpRGB(base.mid, DAWN_PALETTE.mid, sb),
          hor: lerpRGB(base.hor, DAWN_PALETTE.hor, sb),
          fog: lerpRGB(base.fog, DAWN_PALETTE.fog, sb)
        };
      }
      return base;
    }

    function drawSky(state, pal) {
      var viewW = state.viewW;
      var viewH = state.viewH;
      var bandTop = state.bandTop;

      var skyGrad = ctx.createLinearGradient(0, -bandTop, 0, viewH - bandTop);
      skyGrad.addColorStop(0, rgbStr(pal.top));
      skyGrad.addColorStop(0.46, rgbStr(pal.mid));
      skyGrad.addColorStop(0.84, rgbStr(pal.hor));
      skyGrad.addColorStop(1, rgbStr(pal.mid));
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, -bandTop - 2, viewW, viewH + 4);

      // Painted drifting storm cloud strata
      var cloudShift = (state.time * 12 + state.distance * 0.04) % (viewW + 400);
      ctx.save();
      for (var c = 0; c < 5; c++) {
        var cx = ((c * 310 - cloudShift) % (viewW + 460) + (viewW + 460)) % (viewW + 460) - 220;
        var cy = -bandTop * 0.4 + 42 + (c % 3) * 52;
        var cw = 260 + (c % 2) * 110;
        var ch = 54 + (c % 3) * 18;
        var cg = ctx.createRadialGradient(cx, cy, 12, cx, cy, cw * 0.6);
        cg.addColorStop(0, rgbStr(pal.top, 0.32 * (1 - state.sunbreak * 0.55)));
        cg.addColorStop(1, rgbStr(pal.top, 0));
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(cx, cy, cw, ch, -0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Golden Reunion Sunbreak Volumetric God-Rays
      if (state.sunbreak > 0.02) {
        ctx.save();
        var sunX = viewW * 0.84;
        var sunY = 48 - bandTop * 0.3;
        var sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, viewW * 0.65);
        sunGlow.addColorStop(0, 'rgba(255, 246, 206,' + (0.72 * state.sunbreak) + ')');
        sunGlow.addColorStop(0.35, 'rgba(255, 210, 106,' + (0.34 * state.sunbreak) + ')');
        sunGlow.addColorStop(1, 'rgba(255, 210, 106, 0)');
        ctx.fillStyle = sunGlow;
        ctx.fillRect(0, -bandTop, viewW, viewH);

        // Diagonal shafts of dawn light piercing storm clouds
        for (var r = 0; r < 6; r++) {
          var ang = 2.02 + r * 0.14 + Math.sin(state.time * 0.4 + r) * 0.02;
          var rayLen = Math.max(viewW, viewH) * 1.25;
          var spread = 0.045 + (r % 2) * 0.025;
          var rg = ctx.createLinearGradient(
            sunX,
            sunY,
            sunX + Math.cos(ang) * rayLen,
            sunY + Math.sin(ang) * rayLen
          );
          rg.addColorStop(0, 'rgba(255, 244, 196,' + (0.28 * state.sunbreak) + ')');
          rg.addColorStop(0.6, 'rgba(255, 216, 118,' + (0.1 * state.sunbreak) + ')');
          rg.addColorStop(1, 'rgba(255, 216, 118, 0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.moveTo(sunX, sunY);
          ctx.lineTo(sunX + Math.cos(ang - spread) * rayLen, sunY + Math.sin(ang - spread) * rayLen);
          ctx.lineTo(sunX + Math.cos(ang + spread) * rayLen, sunY + Math.sin(ang + spread) * rayLen);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Distant sheet lightning glow in Zones III–IV
      if (state.lightningAlpha > 0.01) {
        ctx.fillStyle = 'rgba(232, 244, 255,' + state.lightningAlpha + ')';
        ctx.fillRect(0, -bandTop, viewW, viewH);
      }
    }

    function drawFarSilhouetteProp(prop, state, pal) {
      var groundY = state.GROUND_Y;
      var x = prop.x;
      var s = prop.scale;
      var z = state.zoneIndex;

      ctx.save();
      ctx.translate(x, groundY);
      ctx.scale(s, s);
      ctx.fillStyle = rgbStr(pal.top, 0.34);

      if (z === 0 || (z === 3 && prop.kind === 'mech')) {
        // Giant looming background walker-mech in fog (inspired by grayland_1.png!)
        var bob = Math.sin(state.time * 0.9 + prop.phase) * 5;
        ctx.beginPath();
        // Hull & turret
        ctx.moveTo(-66, -295 + bob);
        ctx.lineTo(44, -315 + bob);
        ctx.lineTo(74, -225 + bob);
        ctx.lineTo(36, -184 + bob);
        // Giant slanted cannon arms
        ctx.lineTo(132, -112 + bob);
        ctx.lineTo(118, -96 + bob);
        ctx.lineTo(24, -158 + bob);
        // Striding colossal mech legs
        ctx.lineTo(68, 12);
        ctx.lineTo(36, 12);
        ctx.lineTo(-4, -148 + bob);
        ctx.lineTo(-26, 12);
        ctx.lineTo(-58, 12);
        ctx.lineTo(-44, -178 + bob);
        ctx.lineTo(-78, -224 + bob);
        ctx.closePath();
        ctx.fill();

        // Faint cold sensor eye slit in the fog
        ctx.fillStyle = z === 3 ? 'rgba(255, 212, 108, 0.28)' : 'rgba(170, 224, 255, 0.22)';
        ctx.fillRect(28, -264 + bob, 18, 5);
      } else if (z === 1) {
        // Giant distant industrial factory & crane boom with twilight neon slits
        ctx.beginPath();
        ctx.moveTo(-90, 0);
        ctx.lineTo(-90, -195);
        ctx.lineTo(-30, -230);
        ctx.lineTo(-30, -195);
        ctx.lineTo(25, -230);
        ctx.lineTo(25, -195);
        ctx.lineTo(86, -195);
        ctx.lineTo(86, 0);
        ctx.closePath();
        ctx.fill();
        // Towering distant crane arm
        ctx.fillRect(38, -320, 12, 130);
        ctx.save();
        ctx.translate(44, -312);
        ctx.rotate(-0.24);
        ctx.fillRect(-30, -5, 165, 9);
        ctx.restore();
        // Subtle twilight neon factory window glints
        ctx.fillStyle = prop.phase > 3 ? 'rgba(48, 208, 255, 0.24)' : 'rgba(255, 166, 74, 0.24)';
        for (var w = 0; w < 4; w++) {
          ctx.fillRect(-72 + w * 38, -145, 18, 9);
          ctx.fillRect(-72 + w * 38, -120, 18, 9);
        }
      } else if (z === 2) {
        // Noir megacity skyscrapers
        ctx.fillRect(-68, -280, 56, 280);
        ctx.fillRect(-10, -340, 62, 340);
        ctx.fillRect(54, -225, 48, 225);
        ctx.fillRect(18, -385, 5, 48);
        // Tiny dim lit office windows
        ctx.fillStyle = 'rgba(220, 236, 252, 0.16)';
        for (var wy = -310; wy < -80; wy += 24) {
          if (Math.sin(wy + prop.phase) > 0.2) ctx.fillRect(4, wy, 10, 6);
          if (Math.cos(wy + prop.phase) > 0.3) ctx.fillRect(26, wy, 10, 6);
        }
      } else {
        // Colossal Gothic Cathedral Spire silhouettes in Zone IV
        ctx.beginPath();
        ctx.moveTo(-64, 0);
        ctx.lineTo(-54, -220);
        ctx.lineTo(-22, -265);
        ctx.lineTo(0, -375);
        ctx.lineTo(22, -265);
        ctx.lineTo(54, -220);
        ctx.lineTo(64, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    function drawMidSilhouetteProp(prop, state, pal) {
      var groundY = state.GROUND_Y;
      ctx.save();
      ctx.translate(prop.x, groundY);
      ctx.scale(prop.scale, prop.scale);
      ctx.fillStyle = rgbStr(pal.top, 0.46);
      ctx.strokeStyle = rgbStr(pal.top, 0.46);

      if (prop.kind === 'pole') {
        // Misty distant wooden T-shaped utility pole (matching grayland_2.png!)
        ctx.rotate(prop.tilt);
        ctx.fillRect(-4, -210, 8, 210);
        ctx.fillRect(-34, -192, 68, 5);
        ctx.fillRect(-26, -172, 52, 4);
        // Insulator nubs
        ctx.fillRect(-30, -198, 4, 6);
        ctx.fillRect(26, -198, 4, 6);
        // Faint power wire trailing right
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(28, -192);
        ctx.quadraticCurveTo(130, -150, 230, -190);
        ctx.stroke();
      } else if (prop.kind === 'tree') {
        // Gnarled bare silhouette tree in mist (matching grayland_1.png!)
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-8, -75, -18, -145);
        ctx.moveTo(-8, -82);
        ctx.quadraticCurveTo(22, -112, 44, -142);
        ctx.moveTo(-14, -116);
        ctx.quadraticCurveTo(-42, -138, -54, -166);
        ctx.moveTo(16, -112);
        ctx.lineTo(36, -104);
        ctx.stroke();
      } else {
        // Misty distant barn / factory shed silhouette
        ctx.beginPath();
        ctx.moveTo(-66, 0);
        ctx.lineTo(-66, -78);
        ctx.lineTo(-10, -118);
        ctx.lineTo(66, -86);
        ctx.lineTo(66, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    function drawFogLayers(state, pal) {
      var viewW = state.viewW;
      var groundY = state.GROUND_Y;

      // Soft rolling horizontal fog wash separating far & foreground silhouettes
      var fog1 = ctx.createLinearGradient(0, groundY - 260, 0, groundY + 18);
      fog1.addColorStop(0, rgbStr(pal.fog, 0));
      fog1.addColorStop(0.55, rgbStr(pal.fog, 0.38));
      fog1.addColorStop(1, rgbStr(pal.fog, 0.62));
      ctx.fillStyle = fog1;
      ctx.fillRect(0, groundY - 260, viewW, 280);

      // Soft misty distant treeline ridge along horizon
      ctx.save();
      var ridgeShift = (state.distance * 0.22 + state.time * 18) % 320;
      ctx.fillStyle = rgbStr(pal.top, 0.24);
      ctx.beginPath();
      ctx.moveTo(-40, groundY + 10);
      for (var rx = -ridgeShift - 60; rx <= viewW + 120; rx += 64) {
        var rh = 72 + Math.sin(rx * 0.017) * 28 + Math.cos(rx * 0.043) * 16;
        ctx.lineTo(rx, groundY - rh);
      }
      ctx.lineTo(viewW + 140, groundY + 10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    function drawSearchlights(state) {
      for (var i = 0; i < state.searchlights.length; i++) {
        var sl = state.searchlights[i];
        ctx.save();

        // Volumetric frosted searchlight fan cone (matching grayland_2.png!)
        var grad = ctx.createRadialGradient(
          sl.originX,
          sl.originY,
          8,
          sl.originX,
          sl.originY,
          sl.range
        );
        if (sl.alert > 0.05) {
          var a = sl.alert;
          grad.addColorStop(0, 'rgba(255, ' + Math.round(235 - a * 165) + ', ' + Math.round(235 - a * 180) + ', 0.62)');
          grad.addColorStop(0.65, 'rgba(255, ' + Math.round(220 - a * 150) + ', ' + Math.round(220 - a * 170) + ', 0.34)');
          grad.addColorStop(1, 'rgba(255, 80, 100, 0.04)');
        } else {
          grad.addColorStop(0, 'rgba(244, 250, 255, 0.56)');
          grad.addColorStop(0.65, 'rgba(228, 238, 248, 0.32)');
          grad.addColorStop(1, 'rgba(218, 232, 244, 0.06)');
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(sl.originX, sl.originY);
        ctx.arc(sl.originX, sl.originY, sl.range, sl.angle - sl.halfWidth, sl.angle + sl.halfWidth);
        ctx.closePath();
        ctx.fill();

        // Crisp subtle rim arc at outer edge of spotlight cone
        ctx.strokeStyle = sl.alert > 0.1
          ? 'rgba(255, 92, 114, 0.48)'
          : 'rgba(245, 251, 255, 0.25)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Silhouette projector housing
        ctx.translate(sl.originX, sl.originY);
        ctx.rotate(sl.angle);
        ctx.fillStyle = '#0a0d11';
        ctx.beginPath();
        ctx.moveTo(-14, -9);
        ctx.lineTo(10, -13);
        ctx.lineTo(10, 13);
        ctx.lineTo(-14, 9);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = sl.alert > 0.1 ? '#ff4a68' : '#eef7ff';
        ctx.fillRect(8, -8, 3, 16);
        ctx.restore();
      }
    }

    function drawWindCurrents(state) {
      for (var i = 0; i < state.windCurrents.length; i++) {
        var wc = state.windCurrents[i];
        ctx.save();
        ctx.strokeStyle = 'rgba(232, 245, 255, 0.26)';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.setLineDash([20, 16]);
        ctx.lineDashOffset = wc.phase * 22;

        for (var l = 0; l < 3; l++) {
          var ly = wc.y + 18 + l * 22;
          ctx.beginPath();
          ctx.moveTo(wc.x, ly);
          ctx.bezierCurveTo(
            wc.x + wc.w * 0.33,
            ly - 14 + Math.sin(wc.phase + l) * 6,
            wc.x + wc.w * 0.66,
            ly - 22 - Math.cos(wc.phase + l) * 6,
            wc.x + wc.w,
            ly - 26
          );
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    function drawHarvester(hz) {
      var x = hz.x;
      var y = hz.y;
      var w = hz.w;
      var h = hz.h;
      var top = y - h;

      ctx.save();
      ctx.fillStyle = '#090b0f';
      ctx.strokeStyle = '#090b0f';

      // Main heavy agricultural combine chassis
      ctx.beginPath();
      ctx.moveTo(x + 28, y);
      ctx.lineTo(x + 28, top + 34);
      ctx.lineTo(x + 62, top + 18);
      ctx.lineTo(x + 88, top + 12);
      ctx.lineTo(x + 88, top);
      ctx.lineTo(x + w - 42, top);
      ctx.lineTo(x + w - 22, top + 20);
      ctx.lineTo(x + w, top + 28);
      ctx.lineTo(x + w, y);
      ctx.closePath();
      ctx.fill();

      // Twin exhaust stacks (matching iconic gap in grayland_1.png!)
      var st1X = x + hz.stackGapX - 24;
      var st2X = x + hz.stackGapX + hz.stackGapW;
      ctx.fillRect(st1X, top - hz.stackH, 22, hz.stackH + 10);
      ctx.fillRect(st1X - 3, top - hz.stackH, 28, 7);
      ctx.fillRect(st2X, top - hz.stackH, 22, hz.stackH + 10);
      ctx.fillRect(st2X - 3, top - hz.stackH, 28, 7);

      // Steering wheel & cab roof detail on left
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + 64, top + 20);
      ctx.lineTo(x + 48, top - 6);
      ctx.stroke();
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(x + 46, top - 8, 12, 4.5, 0.35, 0, Math.PI * 2);
      ctx.stroke();

      // Front rotating spoked combine reel (left overhang)
      var reelX = x - 8;
      var reelY = y - 42;
      var reelR = 34;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + 32, top + 40);
      ctx.lineTo(reelX, reelY);
      ctx.moveTo(x + 34, y - 22);
      ctx.lineTo(reelX + 8, reelY + 12);
      ctx.stroke();

      ctx.save();
      ctx.translate(reelX, reelY);
      ctx.rotate(hz.reelAngle);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, reelR, 0, Math.PI * 2);
      ctx.stroke();
      for (var sp = 0; sp < 6; sp++) {
        var a = (Math.PI * 2 * sp) / 6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * reelR, Math.sin(a) * reelR);
        ctx.stroke();
      }
      ctx.restore();

      // Huge silhouetted tractor tires
      ctx.beginPath();
      ctx.arc(x + 86, y - 10, 38, 0, Math.PI * 2);
      ctx.arc(x + w - 42, y - 6, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawTruck(hz, pal) {
      var x = hz.x;
      var y = hz.y;
      var w = hz.w;
      var h = hz.h;
      var top = y - h;

      ctx.save();
      ctx.fillStyle = '#0a0c10';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, top + 14);
      ctx.quadraticCurveTo(x + 6, top, x + 22, top);
      ctx.lineTo(x + w * 0.56, top);
      ctx.lineTo(x + w * 0.68, top + 34);
      ctx.lineTo(x + w - 12, top + 36);
      ctx.quadraticCurveTo(x + w, top + 38, x + w, top + 52);
      ctx.lineTo(x + w, y);
      ctx.closePath();
      ctx.fill();

      // Translucent misty cab window cutout (matching grayland_2.png!)
      ctx.fillStyle = rgbStr(pal.fog, 0.72);
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x + 14, top + 11, w * 0.38, 25, 6) : ctx.rect(x + 14, top + 11, w * 0.38, 25);
      ctx.fill();

      // Tires
      ctx.fillStyle = '#090b0f';
      ctx.beginPath();
      ctx.arc(x + 34, y - 4, 22, 0, Math.PI * 2);
      ctx.arc(x + w - 32, y - 4, 22, 0, Math.PI * 2);
      ctx.fill();

      // Rusted silhouette oil drum nearby (matching grayland_2.png!)
      if (hz.hasDrum) {
        var dx = x + hz.drumOffset;
        ctx.save();
        ctx.translate(dx + 17, y);
        ctx.rotate(0.06);
        ctx.fillRect(-17, -56, 34, 56);
        ctx.fillRect(-19, -56, 38, 5);
        ctx.fillRect(-19, -38, 38, 4);
        ctx.fillRect(-19, -18, 38, 4);
        ctx.restore();
      }
      ctx.restore();
    }

    function drawBarbedWire(hz, state) {
      var midX = (hz.x1 + hz.x2) * 0.5;
      var ctrlY = hz.y1 + hz.sag * 2;

      ctx.save();
      // Optional tilted wooden utility pole silhouette (matching grayland_2.png!)
      if (hz.hasPole) {
        ctx.save();
        ctx.translate(hz.poleX, state.GROUND_Y + 12);
        ctx.rotate(hz.poleTilt || 0.08);
        ctx.fillStyle = '#0c0f14';
        ctx.fillRect(-8, -state.GROUND_Y - 120, 16, state.GROUND_Y + 130);
        ctx.fillRect(-38, -state.GROUND_Y + 34, 76, 8);
        ctx.restore();
      }

      // Main drooping catenary cable
      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(hz.x1, hz.y1);
      ctx.quadraticCurveTo(midX, ctrlY, hz.x2, hz.y2);
      ctx.stroke();

      // Crisp spiky barbs along the drooping wire
      ctx.lineWidth = 2.1;
      ctx.lineCap = 'round';
      var steps = 16;
      for (var i = 1; i < steps; i++) {
        var u = i / steps;
        var iu = 1 - u;
        var bx = iu * iu * hz.x1 + 2 * iu * u * midX + u * u * hz.x2;
        var by = iu * iu * hz.y1 + 2 * iu * u * ctrlY + u * u * hz.y2;
        var rot = (i * 1.15) % Math.PI;
        for (var b = 0; b < 3; b++) {
          var a = rot + (b * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(bx - Math.cos(a) * 8.5, by - Math.sin(a) * 8.5);
          ctx.lineTo(bx + Math.cos(a) * 8.5, by + Math.sin(a) * 8.5);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    function drawSmokestack(hz) {
      var x = hz.x;
      var y = hz.y;
      var w = hz.w;
      var h = hz.h;

      ctx.save();
      ctx.fillStyle = '#090b0f';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 9, y - h);
      ctx.lineTo(x + w - 9, y - h);
      ctx.lineTo(x + w, y);
      ctx.closePath();
      ctx.fill();

      // Rim lip & industrial bracing bands
      ctx.fillRect(x + 4, y - h - 6, w - 8, 9);
      ctx.fillRect(x + 6, y - h * 0.65, w - 12, 5);
      ctx.fillRect(x + 3, y - h * 0.34, w - 6, 5);

      // Subtle glowing furnace ember vent near base
      ctx.fillStyle = 'rgba(255, 134, 48, 0.55)';
      ctx.fillRect(x + w * 0.34, y - 34, w * 0.32, 6);
      ctx.restore();
    }

    function drawCraneHook(hz, state) {
      ctx.save();
      // Overhead steel gantry silhouette bar
      ctx.fillStyle = '#0a0c10';
      ctx.fillRect(hz.pivotX - 28, -state.bandTop - 4, 56, state.bandTop + 20);

      // Heavy iron chain links
      ctx.strokeStyle = '#0a0c10';
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 5]);
      ctx.beginPath();
      ctx.moveTo(hz.pivotX, hz.pivotY);
      ctx.lineTo(hz.bobX, hz.bobY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Pulley block & curved industrial iron hook
      ctx.translate(hz.bobX, hz.bobY);
      ctx.fillStyle = '#090b0f';
      ctx.fillRect(-13, -8, 26, 18);
      // Hazard amber reflector pip
      ctx.fillStyle = 'rgba(255, 178, 66, 0.72)';
      ctx.fillRect(-7, -2, 14, 4);

      ctx.strokeStyle = '#090b0f';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 18, 12, -Math.PI * 0.45, Math.PI * 1.15);
      ctx.stroke();
      ctx.restore();
    }

    function drawRooftop(hz) {
      var x = hz.x;
      var y = hz.y;
      var w = hz.w;
      var h = hz.h;
      var top = y - h;

      ctx.save();
      ctx.fillStyle = '#090b0f';
      ctx.fillRect(x, top, w, h);
      // Parapet ledge
      ctx.fillRect(x - 4, top, w + 8, 8);

      // Noir water tower silhouette
      if (hz.hasWaterTower) {
        var wx = x + w * 0.52;
        ctx.strokeStyle = '#090b0f';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(wx + 6, top);
        ctx.lineTo(wx + 12, top - 24);
        ctx.moveTo(wx + 36, top);
        ctx.lineTo(wx + 30, top - 24);
        ctx.moveTo(wx + 21, top);
        ctx.lineTo(wx + 21, top - 24);
        ctx.stroke();
        ctx.fillRect(wx + 4, top - 48, 34, 26);
        ctx.beginPath();
        ctx.moveTo(wx, top - 47);
        ctx.lineTo(wx + 21, top - 62);
        ctx.lineTo(wx + 42, top - 47);
        ctx.closePath();
        ctx.fill();
      }

      if (hz.hasSpire) {
        ctx.fillRect(x + w * 0.48, top - 42, 4, 42);
        ctx.fillStyle = 'rgba(255, 58, 90, 0.85)';
        ctx.beginPath();
        ctx.arc(x + w * 0.48 + 2, top - 44, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawSpire(hz, state) {
      ctx.save();
      ctx.fillStyle = '#090b0f';
      if (hz.inverted) {
        ctx.beginPath();
        ctx.moveTo(hz.x, -state.bandTop - 4);
        ctx.lineTo(hz.x + hz.w, -state.bandTop - 4);
        ctx.lineTo(hz.x + hz.w * 0.78, hz.h * 0.55);
        ctx.lineTo(hz.x + hz.w * 0.5, hz.h);
        ctx.lineTo(hz.x + hz.w * 0.22, hz.h * 0.55);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(hz.x, hz.y);
        ctx.lineTo(hz.x + hz.w * 0.2, hz.y - hz.h * 0.52);
        ctx.lineTo(hz.x + hz.w * 0.5, hz.y - hz.h);
        ctx.lineTo(hz.x + hz.w * 0.8, hz.y - hz.h * 0.52);
        ctx.lineTo(hz.x + hz.w, hz.y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    function drawLasers(state) {
      for (var i = 0; i < state.lasers.length; i++) {
        var lz = state.lasers[i];
        ctx.save();

        // Emitter nodes
        ctx.fillStyle = '#0b0e13';
        ctx.beginPath();
        ctx.arc(lz.x1, lz.y1, 9, 0, Math.PI * 2);
        ctx.arc(lz.x2, lz.y2, 9, 0, Math.PI * 2);
        ctx.fill();

        if (lz.mode === 'telegraph') {
          var pulse = 0.45 + 0.45 * Math.sin(state.time * 24);
          ctx.strokeStyle = 'rgba(255, 64, 96,' + pulse + ')';
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 8]);
          ctx.beginPath();
          ctx.moveTo(lz.x1, lz.y1);
          ctx.lineTo(lz.x2, lz.y2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = 'rgba(255, 68, 100,' + pulse + ')';
          ctx.beginPath();
          ctx.arc(lz.x1, lz.y1, 5, 0, Math.PI * 2);
          ctx.arc(lz.x2, lz.y2, 5, 0, Math.PI * 2);
          ctx.fill();
        } else if (lz.mode === 'active') {
          // Blazing crimson security laser beam
          ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(255, 24, 62, 0.34)';
          ctx.lineWidth = 18;
          ctx.beginPath();
          ctx.moveTo(lz.x1, lz.y1);
          ctx.lineTo(lz.x2, lz.y2);
          ctx.stroke();

          ctx.strokeStyle = '#ff264c';
          ctx.lineWidth = 6.5;
          ctx.beginPath();
          ctx.moveTo(lz.x1, lz.y1);
          ctx.lineTo(lz.x2, lz.y2);
          ctx.stroke();

          ctx.strokeStyle = '#ffe5ea';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(lz.x1, lz.y1);
          ctx.lineTo(lz.x2, lz.y2);
          ctx.stroke();

          ctx.fillStyle = '#ff6b86';
          ctx.beginPath();
          ctx.arc(lz.x1, lz.y1, 7, 0, Math.PI * 2);
          ctx.arc(lz.x2, lz.y2, 7, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(255, 70, 95, 0.35)';
          ctx.beginPath();
          ctx.arc(lz.x1, lz.y1, 3.5, 0, Math.PI * 2);
          ctx.arc(lz.x2, lz.y2, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    function drawShadowCrows(state) {
      for (var i = 0; i < state.crows.length; i++) {
        var cr = state.crows[i];
        var flap = Math.sin(cr.wingPhase);
        ctx.save();
        ctx.translate(cr.x, cr.y);
        ctx.rotate(Math.cos(state.time * cr.freq + cr.phase) * 0.14);

        // Shadow trail mist
        ctx.fillStyle = 'rgba(10, 12, 16, 0.25)';
        ctx.beginPath();
        ctx.ellipse(16, 2, 22, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Far wing
        ctx.fillStyle = '#141820';
        ctx.beginPath();
        ctx.moveTo(2, -4);
        ctx.quadraticCurveTo(10, -28 * flap - 10, 26, -22 * flap - 4);
        ctx.lineTo(10, 2);
        ctx.closePath();
        ctx.fill();

        // Menacing silhouette crow body (facing left toward player)
        ctx.fillStyle = '#07090d';
        ctx.beginPath();
        ctx.ellipse(0, 0, 20, 9.5, -0.06, 0, Math.PI * 2);
        ctx.fill();
        // Fanned tail
        ctx.beginPath();
        ctx.moveTo(14, -3);
        ctx.lineTo(34, -8);
        ctx.lineTo(31, 4);
        ctx.lineTo(14, 5);
        ctx.closePath();
        ctx.fill();
        // Head & sharp hooked beak
        ctx.beginPath();
        ctx.arc(-16, -4, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-22, -6);
        ctx.lineTo(-34, -2);
        ctx.lineTo(-22, 1);
        ctx.closePath();
        ctx.fill();

        // Foreground arched sweeping wing
        ctx.beginPath();
        ctx.moveTo(-4, -2);
        ctx.quadraticCurveTo(6, -34 * flap - 8, 22, -30 * flap);
        ctx.quadraticCurveTo(12, -10 * flap, 8, 5);
        ctx.closePath();
        ctx.fill();

        // Piercing glowing crimson-white eye
        ctx.fillStyle = '#ff4b6a';
        ctx.beginPath();
        ctx.arc(-18, -5.5, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff0f3';
        ctx.beginPath();
        ctx.arc(-18.5, -5.8, 1.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    function drawPickups(state) {
      for (var i = 0; i < state.pickups.length; i++) {
        var pk = state.pickups[i];
        ctx.save();
        ctx.translate(pk.x, pk.y);

        if (pk.type === 'orb') {
          // Exact electric-blue orb with crisp white rim (matching grayland_1.png & grayland_2.png!)
          var halo = ctx.createRadialGradient(0, 0, 3, 0, 0, 22);
          halo.addColorStop(0, 'rgba(43, 184, 255, 0.56)');
          halo.addColorStop(1, 'rgba(28, 167, 255, 0)');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(0, 0, 22, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#1ca7ff';
          ctx.strokeStyle = '#edf8ff';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
          ctx.beginPath();
          ctx.arc(-2.4, -2.6, 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Collectible Golden Light Feather
          var pulse = 1 + Math.sin(state.time * 5 + pk.phase) * 0.1;
          var gHalo = ctx.createRadialGradient(0, 0, 4, 0, 0, 32 * pulse);
          gHalo.addColorStop(0, 'rgba(255, 238, 164, 0.72)');
          gHalo.addColorStop(0.5, 'rgba(255, 210, 76, 0.34)');
          gHalo.addColorStop(1, 'rgba(255, 210, 76, 0)');
          ctx.fillStyle = gHalo;
          ctx.beginPath();
          ctx.arc(0, 0, 32 * pulse, 0, Math.PI * 2);
          ctx.fill();

          ctx.rotate(-0.55 + Math.sin(state.time * 3 + pk.phase) * 0.14);
          var fGrad = ctx.createLinearGradient(-15, 0, 16, 0);
          fGrad.addColorStop(0, '#ffba24');
          fGrad.addColorStop(0.55, '#ffd24c');
          fGrad.addColorStop(1, '#fff5c2');
          ctx.fillStyle = fGrad;
          ctx.beginPath();
          ctx.moveTo(-16, 2);
          ctx.quadraticCurveTo(-2, -10, 17, -2);
          ctx.quadraticCurveTo(2, 10, -16, 2);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = '#fff9de';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-18, 3);
          ctx.lineTo(15, -2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    function drawSongbird(x, y, angle, wingPhase, gliding, opts) {
      var isPartner = opts && opts.isPartner;
      var dashing = opts && opts.dashing;
      var invuln = opts && opts.invuln;
      var scale = opts && opts.scale ? opts.scale : 1;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.scale(scale, scale);

      if (invuln && Math.floor(performance.now() / 65) % 2 === 0) {
        ctx.globalAlpha = 0.55;
      }

      // Luminous aura around bird (extra bright on Partner or during Wing-Dash)
      var auraR = dashing ? 40 : isPartner ? 34 : 24;
      var aura = ctx.createRadialGradient(0, 0, 4, 0, 0, auraR);
      if (isPartner) {
        aura.addColorStop(0, 'rgba(255, 224, 118, 0.56)');
        aura.addColorStop(0.55, 'rgba(43, 184, 255, 0.22)');
        aura.addColorStop(1, 'rgba(255, 210, 76, 0)');
      } else if (dashing) {
        aura.addColorStop(0, 'rgba(130, 230, 255, 0.72)');
        aura.addColorStop(0.55, 'rgba(255, 210, 76, 0.36)');
        aura.addColorStop(1, 'rgba(28, 167, 255, 0)');
      } else {
        aura.addColorStop(0, 'rgba(28, 167, 255, 0.3)');
        aura.addColorStop(1, 'rgba(28, 167, 255, 0)');
      }
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.fill();

      var flapY = gliding ? -14 : Math.sin(wingPhase) * 26 - 8;
      var backFlapY = gliding ? -19 : Math.sin(wingPhase + 0.5) * 23 - 10;

      // Delicate tucked/trailing legs
      ctx.strokeStyle = '#151922';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-2, 7);
      ctx.lineTo(-7, 13);
      ctx.moveTo(2, 7);
      ctx.lineTo(-2, 13);
      ctx.stroke();

      // Far dark silhouetted wing
      ctx.fillStyle = '#161b23';
      ctx.beginPath();
      ctx.moveTo(1, -2);
      ctx.quadraticCurveTo(-10, backFlapY - 8, 5, backFlapY - 12);
      ctx.quadraticCurveTo(12, backFlapY * 0.45, 7, -1);
      ctx.closePath();
      ctx.fill();

      // Vibrant selective-color breast, belly & pointed tail plumage
      var bodyGrad = ctx.createLinearGradient(-26, 2, 16, 4);
      if (isPartner) {
        bodyGrad.addColorStop(0, '#38c6ff');
        bodyGrad.addColorStop(0.42, '#ffd24c');
        bodyGrad.addColorStop(1, '#fff1a8');
      } else {
        bodyGrad.addColorStop(0, '#0f86f0');
        bodyGrad.addColorStop(0.45, '#1ca7ff');
        bodyGrad.addColorStop(1, '#5cd4ff');
      }
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      // Pointed sleek songbird tail on left -> plump glowing breast on right
      ctx.moveTo(-28, 2);
      ctx.lineTo(-10, -2);
      ctx.quadraticCurveTo(4, -5, 14, -2);
      ctx.quadraticCurveTo(17, 6, 8, 10);
      ctx.quadraticCurveTo(-4, 11, -13, 4);
      ctx.closePath();
      ctx.fill();

      // Crisp pitch-black songbird head, cap & pointed beak
      ctx.fillStyle = '#090c10';
      ctx.beginPath();
      ctx.arc(12, -4, 6.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(17, -6);
      ctx.lineTo(24.5, -3.5);
      ctx.lineTo(17, -1);
      ctx.closePath();
      ctx.fill();

      // Bright tiny eye glint
      ctx.fillStyle = '#edf8ff';
      ctx.beginPath();
      ctx.arc(14.5, -5.2, 1.35, 0, Math.PI * 2);
      ctx.fill();

      // Foreground expressive dark feathered wing
      ctx.fillStyle = '#080a0e';
      ctx.beginPath();
      ctx.moveTo(3, -1);
      ctx.bezierCurveTo(-12, flapY - 12, -17, flapY - 18, -3, flapY - 22);
      ctx.bezierCurveTo(6, flapY - 14, 10, flapY * 0.4, 7, 1);
      ctx.closePath();
      ctx.fill();

      // Subtle rim highlight along feathered wingtip when gliding/dashing
      if (dashing || gliding) {
        ctx.strokeStyle = dashing ? 'rgba(255, 224, 118, 0.85)' : 'rgba(92, 212, 255, 0.42)';
        ctx.lineWidth = dashing ? 2 : 1.2;
        ctx.beginPath();
        ctx.moveTo(-3, flapY - 22);
        ctx.quadraticCurveTo(6, flapY - 14, 8, -1);
        ctx.stroke();
      }

      // Wing-Dash speed sheath
      if (dashing) {
        ctx.strokeStyle = 'rgba(255, 240, 180, 0.78)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(8, -1, 18, -0.95, 0.95);
        ctx.stroke();
      }

      ctx.restore();
    }

    function drawShadowCageAndPartner(state) {
      var cage = state.cage;
      var partner = state.partner;
      if (!cage && !partner) return;

      if (cage && !cage.shattered) {
        ctx.save();
        // Hanging iron chain from storm sky
        ctx.strokeStyle = '#0a0c10';
        ctx.lineWidth = 5;
        ctx.setLineDash([10, 5]);
        ctx.beginPath();
        ctx.moveTo(cage.x, -state.bandTop - 10);
        ctx.lineTo(cage.x, cage.y - cage.radius);
        ctx.stroke();
        ctx.setLineDash([]);

        // Pulsing golden beckoning beacon around Shadow Cage
        var p = 0.5 + 0.5 * Math.sin(cage.pulse);
        var beacon = ctx.createRadialGradient(cage.x, cage.y, 12, cage.x, cage.y, cage.radius + 46);
        beacon.addColorStop(0, 'rgba(255, 224, 116, 0.48)');
        beacon.addColorStop(0.6, 'rgba(255, 200, 72,' + (0.2 + p * 0.14) + ')');
        beacon.addColorStop(1, 'rgba(255, 200, 72, 0)');
        ctx.fillStyle = beacon;
        ctx.beginPath();
        ctx.arc(cage.x, cage.y, cage.radius + 46, 0, Math.PI * 2);
        ctx.fill();

        // Partner bird fluttering inside cage
        if (partner) {
          drawSongbird(partner.x, partner.y, -0.05, partner.wingPhase, false, { isPartner: true, scale: 1.04 });
        }

        // Ornate Gothic wrought-iron silhouette cage bars
        ctx.strokeStyle = '#090b0f';
        ctx.fillStyle = '#090b0f';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.arc(cage.x, cage.y, cage.radius, Math.PI, 0);
        ctx.lineTo(cage.x + cage.radius, cage.y + cage.radius * 0.78);
        ctx.lineTo(cage.x - cage.radius, cage.y + cage.radius * 0.78);
        ctx.closePath();
        ctx.stroke();

        // Vertical iron bars
        ctx.lineWidth = 3;
        for (var b = -3; b <= 3; b++) {
          var bx = cage.x + b * (cage.radius * 0.28);
          ctx.beginPath();
          ctx.moveTo(bx, cage.y - Math.sqrt(Math.max(0, cage.radius * cage.radius - (bx - cage.x) * (bx - cage.x))));
          ctx.lineTo(bx, cage.y + cage.radius * 0.78);
          ctx.stroke();
        }
        // Horizontal lock ring & finial
        ctx.fillRect(cage.x - cage.radius - 4, cage.y + cage.radius * 0.74, (cage.radius + 4) * 2, 9);
        ctx.beginPath();
        ctx.arc(cage.x, cage.y - cage.radius - 8, 9, 0, Math.PI * 2);
        ctx.stroke();

        // Subtle prompt cue
        ctx.font = '800 11px "Inter", "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255, 240, 186,' + (0.72 + p * 0.28) + ')';
        ctx.fillText('SHATTER THE CAGE', cage.x, cage.y - cage.radius - 26);
        ctx.restore();
      } else {
        // Shattered tumbling iron bar shards
        if (cage && cage.shards.length) {
          ctx.save();
          ctx.strokeStyle = '#0a0c10';
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          for (var s = 0; s < cage.shards.length; s++) {
            var sh = cage.shards[s];
            ctx.save();
            ctx.globalAlpha = Math.max(0, Math.min(1, sh.life));
            ctx.translate(sh.x, sh.y);
            ctx.rotate(sh.rot);
            ctx.beginPath();
            ctx.moveTo(-sh.len * 0.5, 0);
            ctx.lineTo(sh.len * 0.5, 0);
            ctx.stroke();
            ctx.restore();
          }
          ctx.restore();
        }

        // Freed Partner Bird soaring freely!
        if (partner && partner.freed) {
          drawSongbird(partner.x, partner.y, partner.angle, partner.wingPhase, false, {
            isPartner: true,
            scale: 1.06
          });
        }
      }
    }

    function drawHeroBird(state) {
      var bird = state.bird;

      // Wing-Dash luminous afterimage ribbons
      for (var i = 0; i < bird.afterimages.length; i++) {
        var ai = bird.afterimages[i];
        var alpha = (ai.life / 0.22) * 0.42;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(ai.x, ai.y);
        ctx.rotate(ai.angle);
        var g = ctx.createLinearGradient(-28, 0, 18, 0);
        g.addColorStop(0, 'rgba(28, 167, 255, 0)');
        g.addColorStop(0.55, '#2bb8ff');
        g.addColorStop(1, '#ffd24c');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(-4, 0, 22, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      drawSongbird(bird.x, bird.y, bird.angle, bird.wingPhase, bird.gliding, {
        isPartner: false,
        dashing: state.dashTimer > 0,
        invuln: bird.invulnTimer > 0,
        scale: 1.08
      });

      // Searchlight exposure lock-on indicator ring around bird
      if (bird.searchlightExposure > 0.04) {
        ctx.save();
        ctx.translate(bird.x, bird.y);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = bird.searchlightExposure > 0.65 ? '#ff3355' : '#ffb84d';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, 26, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * bird.searchlightExposure);
        ctx.stroke();
        ctx.restore();
      }
    }

    function drawGrassAndGround(state) {
      var viewW = state.viewW;
      var viewH = state.viewH;
      var groundY = state.GROUND_Y;
      var bandTop = state.bandTop;
      var bottomEdge = viewH - bandTop + 12;

      ctx.save();
      ctx.fillStyle = '#080a0e';
      ctx.fillRect(0, groundY - 2, viewW, bottomEdge - groundY + 12);

      // Jagged silhouetted wild grass blades scrolling at 1.0x world speed
      var shift = (state.distance + (state.status === 'ready' ? state.time * 125 : 0)) % 28;
      ctx.beginPath();
      ctx.moveTo(-30, groundY + 6);
      for (var gx = -shift - 28; gx <= viewW + 34; gx += 14) {
        var bladeH = 10 + Math.abs(Math.sin((gx + shift) * 0.37)) * 16;
        var lean = Math.sin(state.time * 2.8 + gx * 0.08) * 3.5;
        ctx.lineTo(gx + lean, groundY - bladeH);
        ctx.lineTo(gx + 7, groundY + 1);
      }
      ctx.lineTo(viewW + 40, groundY + 12);
      ctx.closePath();
      ctx.fill();

      // Cinematic out-of-focus foreground dark bokeh grass vignette at bottom-right/left (matching grayland_1.png!)
      var vL = ctx.createRadialGradient(34, bottomEdge - 8, 8, 34, bottomEdge - 8, 125);
      vL.addColorStop(0, 'rgba(4, 6, 9, 0.85)');
      vL.addColorStop(1, 'rgba(4, 6, 9, 0)');
      ctx.fillStyle = vL;
      ctx.fillRect(0, bottomEdge - 140, 190, 150);

      var vR = ctx.createRadialGradient(viewW - 44, bottomEdge - 4, 14, viewW - 44, bottomEdge - 4, 155);
      vR.addColorStop(0, 'rgba(4, 6, 9, 0.9)');
      vR.addColorStop(1, 'rgba(4, 6, 9, 0)');
      ctx.fillStyle = vR;
      ctx.fillRect(viewW - 220, bottomEdge - 165, 225, 170);
      ctx.restore();
    }

    function drawParticlesAndWeather(state) {
      // Particles (feathers, smoke, embers, sparks, orb rings)
      for (var i = 0; i < state.particles.length; i++) {
        var pt = state.particles[i];
        var alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
        ctx.save();
        if (pt.kind === 'feather') {
          ctx.globalAlpha = alpha * 0.92;
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, pt.size, pt.size * 0.4, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (pt.kind === 'ring') {
          ctx.globalAlpha = alpha * 0.8;
          ctx.strokeStyle = pt.color;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
          ctx.stroke();
        } else if (pt.kind === 'smoke') {
          ctx.globalAlpha = alpha * 0.36;
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Slanted rain streaks (transforming into warm golden sun-motes during Reunion!)
      ctx.save();
      if (state.sunbreak > 0.45) {
        var moteAlpha = (state.sunbreak - 0.45) / 0.55;
        for (var m = 0; m < state.rain.length; m++) {
          var rm = state.rain[m];
          ctx.fillStyle = 'rgba(255, 236, 166,' + (rm.alpha * 1.45 * moteAlpha) + ')';
          ctx.beginPath();
          ctx.arc(rm.x, rm.y - state.bandTop, 1.4 + rm.depth * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.lineCap = 'round';
        var rainFade = 1 - state.sunbreak * 1.6;
        for (var r = 0; r < state.rain.length; r++) {
          var drop = state.rain[r];
          ctx.strokeStyle = 'rgba(226, 236, 246,' + (drop.alpha * Math.max(0, rainFade)) + ')';
          ctx.lineWidth = drop.depth > 0.8 ? 1.35 : 0.9;
          var ry = drop.y - state.bandTop;
          ctx.beginPath();
          ctx.moveTo(drop.x, ry);
          ctx.lineTo(drop.x - drop.len * 0.28, ry + drop.len);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Floating score & milestone callouts
      for (var f = 0; f < state.floatingTexts.length; f++) {
        var ft = state.floatingTexts[f];
        var fa = Math.max(0, Math.min(1, ft.life / ft.maxLife));
        ctx.save();
        ctx.globalAlpha = fa;
        ctx.font = '800 13px "Inter", "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
    }

    function drawScreenEffects(state) {
      var viewW = state.viewW;
      var viewH = state.viewH;
      var bandTop = state.bandTop;

      // Subtle atmospheric film noir vignette
      if (window.GamesParkGraphics && typeof window.GamesParkGraphics.drawCinematicGrade === 'function') {
        ctx.save();
        ctx.translate(0, -bandTop);
        window.GamesParkGraphics.drawCinematicGrade(ctx, viewW, viewH, state.sunbreak > 0.35 ? 'warm-rain' : 'default');
        ctx.restore();
      } else {
        var vig = ctx.createRadialGradient(
          viewW * 0.5,
          state.WORLD_H * 0.5,
          Math.min(viewW, viewH) * 0.34,
          viewW * 0.5,
          state.WORLD_H * 0.5,
          Math.max(viewW, viewH) * 0.78
        );
        vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vig.addColorStop(1, 'rgba(5, 8, 12,' + (0.42 - state.sunbreak * 0.22) + ')');
        ctx.fillStyle = vig;
        ctx.fillRect(0, -bandTop, viewW, viewH);
      }

      // Impact / Dash / Reunion flash tint
      if (state.flashAlpha > 0.005) {
        ctx.save();
        ctx.globalAlpha = state.flashAlpha;
        ctx.fillStyle = state.flashColor;
        ctx.fillRect(0, -bandTop, viewW, viewH);
        ctx.restore();
      }
    }

    function render(state) {
      if (!ctx) return;
      var pal = getBlendedPalette(state);

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Camera shake offset
      var sx = state.shakeMag > 0.1 ? (Math.random() - 0.5) * state.shakeMag * 2 : 0;
      var sy = state.shakeMag > 0.1 ? (Math.random() - 0.5) * state.shakeMag * 2 : 0;
      ctx.translate(sx, sy);

      // Enter responsive virtual world space (active corridor y in [0, 640] centered vertically)
      ctx.scale(state.scale, state.scale);
      ctx.translate(0, state.bandTop);

      // 1. Stormy gradient sky, clouds, sunbreak rays & lightning
      drawSky(state, pal);

      // 2. Far parallax looming mechs / cranes / towers
      for (var i = 0; i < state.bgProps.length; i++) {
        if (state.bgProps[i].layer === 'far') {
          drawFarSilhouetteProp(state.bgProps[i], state, pal);
        }
      }

      // 3. Layered atmospheric fog + horizon treeline
      drawFogLayers(state, pal);

      // 4. Midground misty poles, bare trees & sheds
      for (var j = 0; j < state.bgProps.length; j++) {
        if (state.bgProps[j].layer === 'mid') {
          drawMidSilhouetteProp(state.bgProps[j], state, pal);
        }
      }

      // 5. Volumetric sweeping searchlight cones
      drawSearchlights(state);

      // 6. Silver gliding wind currents
      drawWindCurrents(state);

      // 7. Foreground razor-sharp black silhouettes
      for (var h = 0; h < state.hazards.length; h++) {
        var hz = state.hazards[h];
        if (hz.type === 'harvester') drawHarvester(hz);
        else if (hz.type === 'truck') drawTruck(hz, pal);
        else if (hz.type === 'barbedWire') drawBarbedWire(hz, state);
        else if (hz.type === 'smokestack') drawSmokestack(hz);
        else if (hz.type === 'craneHook') drawCraneHook(hz, state);
        else if (hz.type === 'rooftop') drawRooftop(hz);
        else if (hz.type === 'spire') drawSpire(hz, state);
      }

      // 8. Crimson security laser beams
      drawLasers(state);

      // 9. Shadow Cage & Partner Bird climax
      drawShadowCageAndPartner(state);

      // 10. Collectibles (azure orbs & golden light feathers)
      drawPickups(state);

      // 11. Swooping shadow-crows
      drawShadowCrows(state);

      // 12. Hero Electric-Blue Songbird
      drawHeroBird(state);

      // 13. Jagged silhouette grass & foreground bokeh vignette
      drawGrassAndGround(state);

      // 14. Feathers, sparks, slanted rain / golden sun-motes & floating callouts
      drawParticlesAndWeather(state);

      // 15. Subtle film vignette & flashes
      drawScreenEffects(state);

      ctx.restore();
    }

    return {
      resize: resize,
      render: render
    };
  }

  window.GraylandRenderer = { create: createRenderer };
})();
