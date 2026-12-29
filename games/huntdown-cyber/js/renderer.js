/* Huntdown: Neon Bounty — High-Graphics Crisp Retro-HD Canvas2D Renderer */
(function (global) {
  'use strict';

  const GROUND_Y = 448;
  const BASE_H = 540;

  class HuntdownRenderer {
    constructor(canvas, engine) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.engine = engine;
      this.cssW = 960;
      this.cssH = 540;
      this.dpr = 1;
      this.scale = 1;
      this.viewW = 960;
      this.viewH = 540;
      this.worldOffsetY = 0;

      // Pre-seeded deterministic skyline buildings
      this.skylineFar = [];
      this.skylineMid = [];
      this.buildSkyline();
      this.resize();
    }

    buildSkyline() {
      let x = -80;
      for (let i = 0; i < 34; i++) {
        const w = 54 + ((i * 37) % 66);
        const h = 150 + ((i * 73) % 190);
        const accent = i % 3 === 0 ? '#00f0ff' : i % 3 === 1 ? '#ff2a85' : '#ffbe2e';
        this.skylineFar.push({ x, w, h, accent, seed: i * 19 + 7 });
        x += w + 8;
      }
      x = -60;
      for (let i = 0; i < 28; i++) {
        const w = 72 + ((i * 53) % 74);
        const h = 120 + ((i * 61) % 145);
        const accent = i % 2 === 0 ? '#ff2a85' : '#00f0ff';
        this.skylineMid.push({ x, w, h, accent, seed: i * 29 + 3 });
        x += w + 16;
      }
    }

    resize() {
      const stageEl = this.canvas.parentElement || this.canvas;
      const size = global.GamesParkLandscape
        ? global.GamesParkLandscape.getStageSize(stageEl)
        : { width: stageEl.clientWidth || global.innerWidth || 960, height: stageEl.clientHeight || global.innerHeight || 540 };
      this.cssW = Math.max(320, Math.round(size.width || global.innerWidth || 960));
      this.cssH = Math.max(240, Math.round(size.height || global.innerHeight || 540));
      this.dpr = (global.GamesParkGraphics && typeof global.GamesParkGraphics.getDpr === 'function')
        ? global.GamesParkGraphics.getDpr(2)
        : Math.min(global.devicePixelRatio || 1, 2);

      this.canvas.width = Math.round(this.cssW * this.dpr);
      this.canvas.height = Math.round(this.cssH * this.dpr);

      const insets = global.GamesParkLandscape && typeof global.GamesParkLandscape.getSafePlayInsets === 'function'
        ? global.GamesParkLandscape.getSafePlayInsets()
        : { top: 0, bottom: 0, left: 0, right: 0 };

      if (this.cssW >= this.cssH) {
        this.viewH = BASE_H;
        this.scale = this.cssH / BASE_H;
        this.viewW = this.cssW / this.scale;
        this.worldOffsetY = insets.bottom > 0 ? -Math.round((insets.bottom * 0.70) / this.scale) : 0;
      } else {
        // Portrait framing: keep hunter & crates large and clear above bottom touch pad
        this.viewW = Math.min(640, Math.max(540, this.cssW * 1.48));
        this.scale = this.cssW / this.viewW;
        this.viewH = this.cssH / this.scale;
        this.worldOffsetY = Math.round(this.viewH * 0.68 - GROUND_Y);
      }

      if (this.engine) {
        this.engine.setViewportSize(this.viewW, this.viewH);
      }
    }

    drawGlow(ctx, x, y, radius, color, alpha) {
      if (global.GamesParkGraphics && typeof global.GamesParkGraphics.drawGlow === 'function') {
        global.GamesParkGraphics.drawGlow(ctx, x, y, radius, color, alpha);
        return;
      }
      const prevAlpha = ctx.globalAlpha;
      const prevComp = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.max(0, Math.min(1, (alpha === undefined ? 0.45 : alpha) * 0.45));
      ctx.fillStyle = color || '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, Math.max(4, radius * 0.65), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = prevComp;
      ctx.globalAlpha = prevAlpha;
    }

    render() {
      const ctx = this.ctx;
      const eng = this.engine;
      if (!ctx || !eng) return;

      const t = eng.elapsed + (eng.mode === 'start' ? eng.player.animTime : 0);
      const theme = eng.stageCfg.theme;
      const insets = global.GamesParkLandscape && typeof global.GamesParkLandscape.getSafePlayInsets === 'function'
        ? global.GamesParkLandscape.getSafePlayInsets()
        : { top: 0, bottom: 0, left: 0, right: 0 };
      if (this.cssW >= this.cssH) {
        this.worldOffsetY = insets.bottom > 0 ? -Math.round((insets.bottom * 0.70) / this.scale) : 0;
      }
      const leftLeadWorld = insets.left > 0 ? Math.round(((insets.left + 20) / this.scale) * 0.55) : 0;
      const renderCamX = eng.cameraX - (leftLeadWorld > 0 ? leftLeadWorld * Math.max(0, 1 - Math.max(0, eng.cameraX) / 280) : 0);

      ctx.save();
      ctx.scale(this.dpr * this.scale, this.dpr * this.scale);
      ctx.imageSmoothingEnabled = false;

      // Camera shake offset
      let shakeX = 0;
      let shakeY = 0;
      if (eng.shakeTime > 0) {
        const intensity = eng.shakeMag * Math.min(1, eng.shakeTime * 4);
        shakeX = (Math.random() - 0.5) * intensity * 2;
        shakeY = (Math.random() - 0.5) * intensity * 2;
      }

      // 1. Deep Atmospheric Cyber Backdrop (fills full canvas even in portrait)
      this.drawBackdrop(ctx, theme, renderCamX, t);

      // 2. World-space render pass
      ctx.save();
      ctx.translate(-Math.round(renderCamX) + shakeX, this.worldOffsetY + shakeY);

      if (theme === 'alley') {
        this.drawAlleyEnvironment(ctx, eng, t);
      } else if (theme === 'subway') {
        this.drawSubwayEnvironment(ctx, eng, t);
      } else {
        this.drawPenthouseEnvironment(ctx, eng, t);
      }

      this.drawFloorAndReflections(ctx, eng, theme, t, renderCamX);
      this.drawPlatforms(ctx, eng, theme);
      this.drawExitGate(ctx, eng, t);
      this.drawCrates(ctx, eng);
      this.drawBarrels(ctx, eng, t);
      this.drawPickups(ctx, eng, t);
      this.drawCasings(ctx, eng);
      this.drawEnemies(ctx, eng, t);
      this.drawBoss(ctx, eng, t);
      this.drawPlayer(ctx, eng, t);
      this.drawLaserSight(ctx, eng, t);
      this.drawBullets(ctx, eng);
      this.drawAxes(ctx, eng);
      this.drawShockwaves(ctx, eng);
      this.drawExplosions(ctx, eng);
      this.drawParticles(ctx, eng);
      this.drawPopups(ctx, eng);

      ctx.restore();

      // 3. Screen-space Neon Rain Streaks & Volumetric Vignette
      this.drawRain(ctx, eng, theme);
      this.drawPostAtmosphere(ctx, eng, theme);

      ctx.restore();
    }

    drawBackdrop(ctx, theme, camX, t) {
      const grad = ctx.createLinearGradient(0, 0, 0, this.viewH);
      if (theme === 'subway') {
        grad.addColorStop(0, '#051218');
        grad.addColorStop(0.55, '#0b2930');
        grad.addColorStop(1, '#04090d');
      } else if (theme === 'penthouse') {
        grad.addColorStop(0, '#070618');
        grad.addColorStop(0.5, '#190a2b');
        grad.addColorStop(1, '#080e1f');
      } else {
        grad.addColorStop(0, '#060816');
        grad.addColorStop(0.52, '#130b24');
        grad.addColorStop(1, '#070a14');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      // Skyline Parallax for Alley & Penthouse
      if (theme !== 'subway') {
        const horizonY = this.worldOffsetY + GROUND_Y - 12;

        // Neon atmospheric haze glow behind skyline
        const haze = ctx.createLinearGradient(0, horizonY - 260, 0, horizonY);
        haze.addColorStop(0, 'rgba(255, 42, 133, 0)');
        haze.addColorStop(0.6, theme === 'penthouse' ? 'rgba(255, 42, 133, 0.16)' : 'rgba(0, 240, 255, 0.1)');
        haze.addColorStop(1, theme === 'penthouse' ? 'rgba(0, 240, 255, 0.2)' : 'rgba(255, 37, 64, 0.15)');
        ctx.fillStyle = haze;
        ctx.fillRect(0, horizonY - 260, this.viewW, 260);

        // Far Megastructures
        const farShift = (camX * 0.14) % 900;
        for (let i = 0; i < this.skylineFar.length; i++) {
          const b = this.skylineFar[i];
          const bx = Math.round(b.x - farShift);
          if (bx + b.w < -20 || bx > this.viewW + 20) continue;
          const by = horizonY - b.h;
          ctx.fillStyle = '#0c1022';
          ctx.fillRect(bx, by, b.w, b.h + 40);
          ctx.fillStyle = b.accent;
          ctx.globalAlpha = 0.45;
          ctx.fillRect(bx + 2, by + 2, b.w - 4, 2);
          // Lit skyscraper windows
          ctx.globalAlpha = 0.32;
          for (let wy = by + 12; wy < horizonY - 24; wy += 16) {
            for (let wx = bx + 8; wx < bx + b.w - 10; wx += 14) {
              if (((wx * 7 + wy * 3 + b.seed) % 5) === 0) {
                ctx.fillRect(wx, wy, 6, 4);
              }
            }
          }
          ctx.globalAlpha = 1;
        }

        // Midground Towers with Vertical Neon Holo-Strips
        const midShift = (camX * 0.3) % 1050;
        for (let i = 0; i < this.skylineMid.length; i++) {
          const b = this.skylineMid[i];
          const bx = Math.round(b.x - midShift);
          if (bx + b.w < -40 || bx > this.viewW + 40) continue;
          const by = horizonY - b.h;
          ctx.fillStyle = '#11162b';
          ctx.fillRect(bx, by, b.w, b.h + 40);
          // Vertical neon strip
          const flicker = 0.72 + Math.sin(t * 7 + b.seed) * 0.2;
          ctx.fillStyle = b.accent;
          ctx.globalAlpha = flicker * 0.5;
          ctx.fillRect(bx + b.w - 9, by + 10, 3, Math.min(72, b.h - 24));
          ctx.globalAlpha = 1;
        }
      }
    }

    drawAlleyEnvironment(ctx, eng, t) {
      const startX = Math.max(0, Math.floor((eng.cameraX - 120) / 360) * 360);
      const endX = Math.min(eng.stageCfg.length + 200, eng.cameraX + this.viewW + 240);

      // Dark cyber-noir brick facade sections (matching 07_huntdown_cyber_1m55s.png!)
      for (let bx = startX; bx < endX; bx += 360) {
        const wallX = bx + 40;
        const wallW = 286;
        const wallTop = 78;
        const wallH = GROUND_Y - wallTop;

        // Brick wall base
        ctx.fillStyle = '#121520';
        ctx.fillRect(wallX, wallTop, wallW, wallH);

        // Crisp dark brick courses
        ctx.fillStyle = '#191e2d';
        for (let row = 0; row < wallH; row += 14) {
          const offset = (Math.floor(row / 14) % 2) * 18;
          for (let col = offset; col < wallW - 6; col += 36) {
            ctx.fillRect(wallX + col + 2, wallTop + row + 2, Math.min(32, wallW - col - 4), 10);
          }
        }

        // Subtle violet/cyan cyber spray graffiti on brick
        ctx.save();
        ctx.globalAlpha = 0.34;
        ctx.strokeStyle = '#7b3eff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(wallX + 24, 240);
        ctx.lineTo(wallX + 68, 212);
        ctx.lineTo(wallX + 54, 258);
        ctx.lineTo(wallX + 102, 232);
        ctx.stroke();
        ctx.restore();

        // Dark tufted lounge couch & neon cocktail silhouette under billboard
        ctx.fillStyle = '#252630';
        ctx.fillRect(wallX + 54, GROUND_Y - 38, 96, 26);
        ctx.fillStyle = '#383a47';
        ctx.fillRect(wallX + 50, GROUND_Y - 22, 104, 14);
        ctx.fillStyle = '#12151e';
        ctx.fillRect(wallX + 162, GROUND_Y - 26, 28, 26);
        ctx.fillStyle = '#ff2540';
        ctx.fillRect(wallX + 160, GROUND_Y - 28, 32, 3);

        // Purple draped banner hanging over steel alley ledge
        ctx.fillStyle = '#3b15b8';
        ctx.fillRect(wallX + 12, GROUND_Y + 2, 42, 54);
        ctx.fillStyle = '#ff2a55';
        ctx.fillRect(wallX + 24, GROUND_Y + 14, 18, 8);
        ctx.fillRect(wallX + 29, GROUND_Y + 22, 8, 16);

        // Iconic Metallic Lightning-Crackle Neon Column (blue/red/black panels from reference!)
        const colX = wallX + wallW - 22;
        ctx.fillStyle = '#1d365c';
        ctx.fillRect(colX, 64, 18, GROUND_Y - 64);
        ctx.fillStyle = '#731426';
        ctx.fillRect(colX + 18, 64, 14, GROUND_Y - 64);
        ctx.fillStyle = '#0c0f18';
        ctx.fillRect(colX + 32, 64, 24, GROUND_Y - 64);
        // Gold crackle lightning veins on column
        ctx.strokeStyle = '#ffcb6b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(colX + 36, 95);
        ctx.lineTo(colX + 46, 130);
        ctx.lineTo(colX + 39, 175);
        ctx.lineTo(colX + 51, 220);
        ctx.moveTo(colX + 44, 270);
        ctx.lineTo(colX + 35, 320);
        ctx.lineTo(colX + 49, 375);
        ctx.stroke();

        // Glowing Cyber Stained-Glass Window Bay showing neon green/magenta outside
        const winX = colX + 66;
        ctx.fillStyle = '#182438';
        ctx.fillRect(winX - 4, 272, 46, 134);
        const winGrad = ctx.createLinearGradient(winX, 276, winX + 38, 400);
        winGrad.addColorStop(0, '#00f0ff');
        winGrad.addColorStop(0.45, '#b8ff2b');
        winGrad.addColorStop(1, '#ff2a85');
        ctx.fillStyle = winGrad;
        ctx.globalAlpha = 0.62;
        ctx.fillRect(winX, 276, 38, 126);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#141a2b';
        ctx.lineWidth = 3;
        for (let wy = 298; wy < 398; wy += 24) {
          ctx.beginPath();
          ctx.moveTo(winX, wy);
          ctx.lineTo(winX + 38, wy);
          ctx.stroke();
        }
      }

      // Overhead industrial spotlight cones slicing through the rain
      for (let lx = 190; lx < eng.stageCfg.length; lx += 440) {
        if (lx < eng.cameraX - 240 || lx > eng.cameraX + this.viewW + 240) continue;
        const flick = Math.sin(t * 15 + lx) > -0.82 ? 1 : 0.4;
        ctx.fillStyle = '#252c3f';
        ctx.fillRect(lx - 32, 62, 64, 10);
        ctx.fillStyle = '#ffd166';
        ctx.fillRect(lx - 24, 71, 48, 4);

        const cone = ctx.createLinearGradient(lx, 75, lx, GROUND_Y);
        cone.addColorStop(0, 'rgba(255, 209, 102, ' + (0.22 * flick) + ')');
        cone.addColorStop(1, 'rgba(0, 240, 255, 0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(lx - 26, 75);
        ctx.lineTo(lx + 26, 75);
        ctx.lineTo(lx + 112, GROUND_Y);
        ctx.lineTo(lx - 112, GROUND_Y);
        ctx.closePath();
        ctx.fill();
      }

      // Blazing Neon Billboards ("ROCK", "CYBER", "BOUNTY")
      this.drawNeonSigns(ctx, eng.stageCfg.signs, eng.cameraX, t);
    }

    drawSubwayEnvironment(ctx, eng, t) {
      // Emerald-Teal Ceramic Tiled Corridor (matching 08_huntdown_cyber_2m08s.png!)
      const startTileX = Math.max(0, Math.floor((eng.cameraX - 64) / 24) * 24);
      const endTileX = Math.min(eng.stageCfg.length + 120, eng.cameraX + this.viewW + 96);

      // Base teal subway wall
      ctx.fillStyle = '#154d52';
      ctx.fillRect(startTileX, 134, endTileX - startTileX, GROUND_Y - 134);

      // Crisp 24x24 teal ceramic square tiles with subtle tonal variation
      for (let ty = 140; ty < GROUND_Y; ty += 24) {
        for (let tx = startTileX; tx < endTileX; tx += 24) {
          const hash = ((tx * 13 + ty * 7) % 11);
          ctx.fillStyle = hash < 3 ? '#1e6e70' : hash < 7 ? '#195d61' : '#13474d';
          ctx.fillRect(tx + 1, ty + 1, 21, 21);
          // Specular tile glint
          if (hash === 1) {
            ctx.fillStyle = 'rgba(130, 255, 245, 0.14)';
            ctx.fillRect(tx + 2, ty + 2, 18, 3);
          }
        }
      }

      // Dark Grimy Industrial Ceiling & Overhead HVAC Ducts + Spinning Exhaust Fans
      ctx.fillStyle = '#0e131b';
      ctx.fillRect(startTileX, 0, endTileX - startTileX, 136);
      ctx.fillStyle = '#1b2330';
      ctx.fillRect(startTileX, 42, endTileX - startTileX, 74);
      ctx.fillStyle = '#0b1017';
      ctx.fillRect(startTileX, 116, endTileX - startTileX, 20);

      // Hanging pipes & spinning ventilation fans + fluorescent amber spotlight cones
      for (let fx = 160; fx < eng.stageCfg.length; fx += 340) {
        if (fx < eng.cameraX - 240 || fx > eng.cameraX + this.viewW + 240) continue;

        // Circular spinning HVAC exhaust turbine fan
        const fanX = fx - 72;
        const fanY = 76;
        ctx.fillStyle = '#070a10';
        ctx.beginPath();
        ctx.arc(fanX, fanY, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#485d75';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.save();
        ctx.translate(fanX, fanY);
        ctx.rotate(t * 4.5);
        ctx.fillStyle = '#6f879e';
        for (let b = 0; b < 4; b++) {
          ctx.rotate(Math.PI * 0.5);
          ctx.fillRect(-3, -20, 6, 18);
        }
        ctx.restore();

        // Dark vent louvers beside fan
        ctx.fillStyle = '#0a0f16';
        ctx.fillRect(fx + 22, 58, 72, 34);
        ctx.fillStyle = '#2b3847';
        for (let vy = 63; vy < 90; vy += 7) {
          ctx.fillRect(fx + 26, vy, 64, 2);
        }

        // Warm Amber Fluorescent Light Fixture + Angled Volumetric Spotlight Cone
        const flick = Math.sin(t * 19 + fx) > -0.84 ? 1 : 0.35;
        ctx.fillStyle = '#303b4a';
        ctx.fillRect(fx - 46, 136, 92, 7);
        ctx.fillStyle = flick > 0.5 ? '#ffdf80' : '#856d38';
        ctx.fillRect(fx - 40, 141, 80, 4);

        const cone = ctx.createLinearGradient(fx, 145, fx, GROUND_Y);
        cone.addColorStop(0, 'rgba(175, 255, 232, ' + (0.22 * flick) + ')');
        cone.addColorStop(0.6, 'rgba(255, 218, 130, ' + (0.09 * flick) + ')');
        cone.addColorStop(1, 'rgba(0, 240, 255, 0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(fx - 42, 145);
        ctx.lineTo(fx + 42, 145);
        ctx.lineTo(fx + 148, GROUND_Y);
        ctx.lineTo(fx - 122, GROUND_Y);
        ctx.closePath();
        ctx.fill();
      }

      // Tan/Olive Subway Stall Partitions covered in Hot-Pink & Violet Dripping Graffiti!
      for (let sx = 240; sx < eng.stageCfg.length - 120; sx += 460) {
        if (sx < eng.cameraX - 360 || sx > eng.cameraX + this.viewW + 120) continue;

        // Tiled porcelain sink left of stalls (iconic detail from 08_huntdown_cyber_2m08s.png)
        ctx.fillStyle = '#b4d6dc';
        ctx.fillRect(sx - 54, GROUND_Y - 58, 36, 10);
        ctx.fillStyle = '#6c9ba6';
        ctx.fillRect(sx - 44, GROUND_Y - 48, 16, 48);

        // 3 Olive/Tan stall doors with boarded-up planks
        for (let d = 0; d < 3; d++) {
          const dx = sx + d * 76;
          ctx.fillStyle = d === 1 ? '#5e4e35' : '#6b5a3f';
          ctx.fillRect(dx, 242, 70, GROUND_Y - 252);
          ctx.strokeStyle = '#33291b';
          ctx.lineWidth = 2;
          ctx.strokeRect(dx, 242, 70, GROUND_Y - 252);
          // Stall feet
          ctx.fillStyle = '#8b9eb0';
          ctx.fillRect(dx + 4, GROUND_Y - 10, 6, 10);
          ctx.fillRect(dx + 60, GROUND_Y - 10, 6, 10);
        }

        // Boarded wooden planks across middle stall
        ctx.fillStyle = '#3f2f1f';
        ctx.fillRect(sx + 68, 302, 84, 12);
        ctx.fillRect(sx + 72, 336, 80, 12);
        ctx.fillRect(sx + 66, 368, 86, 12);

        ctx.save();
        ctx.font = '900 22px Impact, "Arial Black", sans-serif';
        this.drawGlow(ctx, sx + 42, 292, 34, '#ff2a9d', 0.28);
        this.drawGlow(ctx, sx + 178, 318, 34, '#ff2a9d', 0.28);
        ctx.strokeStyle = 'rgba(255, 42, 157, 0.34)';
        ctx.lineWidth = 5;
        ctx.strokeText('NEON', sx + 12, 300);
        ctx.strokeText('PUNK', sx + 148, 326);
        ctx.fillStyle = '#ff2a9d';
        ctx.fillText('NEON', sx + 12, 300);
        ctx.fillText('PUNK', sx + 148, 326);
        ctx.fillRect(sx + 24, 300, 3, 22);
        ctx.fillRect(sx + 52, 300, 3, 14);
        ctx.fillRect(sx + 162, 326, 4, 28);
        ctx.fillRect(sx + 194, 326, 3, 18);
        ctx.strokeStyle = '#b44dff';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(sx - 68, 268);
        ctx.quadraticCurveTo(sx - 30, 232, sx - 12, 276);
        ctx.quadraticCurveTo(sx - 44, 304, sx - 72, 286);
        ctx.stroke();
        ctx.restore();
      }

      this.drawNeonSigns(ctx, eng.stageCfg.signs, eng.cameraX, t);
    }

    drawPenthouseEnvironment(ctx, eng, t) {
      // Sweeping Searchlight Beams behind Skybridge
      for (let sx = 240; sx < eng.stageCfg.length; sx += 520) {
        const angle = Math.sin(t * 0.9 + sx * 0.01) * 0.35;
        ctx.save();
        ctx.translate(sx, GROUND_Y);
        ctx.rotate(angle);
        const beam = ctx.createLinearGradient(0, 0, 0, -480);
        beam.addColorStop(0, 'rgba(0, 240, 255, 0.14)');
        beam.addColorStop(1, 'rgba(255, 42, 133, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(22, 0);
        ctx.lineTo(95, -480);
        ctx.lineTo(-95, -480);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Glass & Titanium Skybridge Railing & Structural Steel Arches
      const startX = Math.max(0, Math.floor((eng.cameraX - 80) / 180) * 180);
      const endX = Math.min(eng.stageCfg.length + 120, eng.cameraX + this.viewW + 180);
      for (let ax = startX; ax < endX; ax += 180) {
        ctx.fillStyle = '#182238';
        ctx.fillRect(ax, 84, 14, GROUND_Y - 84);
        ctx.fillStyle = '#00f0ff';
        ctx.globalAlpha = 0.55;
        ctx.fillRect(ax + 5, 92, 4, GROUND_Y - 102);
        ctx.globalAlpha = 1;
      }

      // Penthouse Glass Balustrade
      ctx.fillStyle = 'rgba(0, 240, 255, 0.08)';
      ctx.fillRect(startX, GROUND_Y - 62, endX - startX, 58);
      ctx.fillStyle = '#2d4060';
      ctx.fillRect(startX, GROUND_Y - 64, endX - startX, 5);

      // Boss Arena Red Warning Sirens once triggered
      if (eng.bossTriggered && eng.stageCfg.bossArena) {
        const pulse = 0.45 + 0.55 * Math.abs(Math.sin(t * 7));
        const left = eng.stageCfg.bossArena.lockLeft;
        const right = eng.stageCfg.bossArena.lockRight;
        ctx.fillStyle = 'rgba(255, 30, 77, ' + (0.14 * pulse) + ')';
        ctx.fillRect(left, 60, 14, GROUND_Y - 60);
        ctx.fillRect(right - 14, 60, 14, GROUND_Y - 60);
        ctx.fillStyle = '#ff2a55';
        ctx.fillRect(left + 4, 60, 4, GROUND_Y - 60);
        ctx.fillRect(right - 8, 60, 4, GROUND_Y - 60);
      }

      this.drawNeonSigns(ctx, eng.stageCfg.signs, eng.cameraX, t);
    }

    drawNeonSigns(ctx, signs, camX, t) {
      if (!signs) return;
      for (let i = 0; i < signs.length; i++) {
        const s = signs[i];
        if (s.x + s.w < camX - 80 || s.x > camX + this.viewW + 80) continue;
        const flick = Math.sin(t * 18 + i * 3.1) > -0.88 ? 1 : 0.45;
        const cx = s.x + s.w * 0.5;
        const cy = s.y + s.h * 0.5;
        ctx.save();
        ctx.globalAlpha = flick;
        this.drawGlow(ctx, cx, cy, Math.max(s.w, s.h) * 0.62, s.color, 0.34 * flick);
        ctx.fillStyle = 'rgba(9, 12, 22, 0.88)';
        ctx.fillRect(s.x, s.y, s.w, s.h);

        ctx.strokeStyle = s.color;
        ctx.globalAlpha = 0.28 * flick;
        ctx.lineWidth = 10;
        ctx.strokeRect(s.x + 3, s.y + 3, s.w - 6, s.h - 6);

        ctx.globalAlpha = flick;
        ctx.lineWidth = 4;
        ctx.strokeRect(s.x + 3, s.y + 3, s.w - 6, s.h - 6);

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(s.x + 5, s.y + 5, s.w - 10, s.h - 10);

        ctx.font = '900 32px Impact, "Arial Black", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = 0.32 * flick;
        ctx.lineWidth = 8;
        ctx.strokeText(s.text, cx, s.y + s.h * 0.53);
        ctx.globalAlpha = flick;
        ctx.lineWidth = 4;
        ctx.strokeText(s.text, cx, s.y + s.h * 0.53);
        ctx.fillStyle = '#fff5f8';
        ctx.fillText(s.text, cx, s.y + s.h * 0.53);
        ctx.restore();
      }
    }

    drawFloorAndReflections(ctx, eng, theme, t, renderCamX = eng.cameraX) {
      const startX = Math.min(-280, Math.floor(renderCamX) - 120);
      const width = this.viewW + 480;
      const underdeckH = Math.max(420, Math.ceil(this.viewH - this.worldOffsetY - GROUND_Y) + 80);

      // Wet Street / Rooftop / Subway Floor Deck Top Strip
      const deckTop = theme === 'subway' ? '#256c73' : theme === 'penthouse' ? '#243554' : '#263047';
      ctx.fillStyle = deckTop;
      ctx.fillRect(startX, GROUND_Y, width, 12);

      // Wet Reflective Shimmer Highlights on Floor Deck
      ctx.fillStyle = theme === 'subway' ? '#7ef9ff' : '#00f0ff';
      ctx.globalAlpha = 0.55;
      ctx.fillRect(startX, GROUND_Y, width, 2);
      ctx.globalAlpha = 1;

      // Mirror neon sign reflections along wet puddles
      const signs = eng.stageCfg.signs || [];
      for (let i = 0; i < signs.length; i++) {
        const s = signs[i];
        const rx = s.x;
        const rw = s.w;
        const shimmer = 0.24 + 0.1 * Math.sin(t * 9 + i);
        ctx.fillStyle = s.color;
        ctx.globalAlpha = shimmer;
        for (let k = 0; k < 4; k++) {
          const offset = Math.sin(t * 6 + k * 2 + i) * 6;
          ctx.fillRect(rx + offset + k * 8, GROUND_Y + 2 + k * 3, rw - k * 16, 2);
        }
        ctx.globalAlpha = 1;
      }

      // Dark Industrial Underdeck & Support Pillars below floor
      ctx.fillStyle = '#090c14';
      ctx.fillRect(startX, GROUND_Y + 12, width, underdeckH);

      // Steel Rivet Girder Lip
      ctx.fillStyle = '#1b2436';
      ctx.fillRect(startX, GROUND_Y + 12, width, 16);
      ctx.fillStyle = '#334663';
      for (let gx = Math.floor(startX / 36) * 36; gx < startX + width; gx += 36) {
        ctx.fillRect(gx, GROUND_Y + 17, 6, 6);
      }

      // Vertical Support Pillars plunging below deck
      ctx.fillStyle = '#131a29';
      for (let px = Math.floor(startX / 120) * 120; px < startX + width; px += 120) {
        ctx.fillRect(px, GROUND_Y + 28, 20, 380);
        ctx.fillStyle = '#202c42';
        ctx.fillRect(px + 2, GROUND_Y + 28, 4, 380);
        ctx.fillStyle = '#131a29';
      }
    }

    drawPlatforms(ctx, eng, theme) {
      for (let i = 0; i < eng.platforms.length; i++) {
        const pl = eng.platforms[i];
        if (pl.x + pl.w < eng.cameraX - 40 || pl.x > eng.cameraX + this.viewW + 40) continue;

        // Industrial metal catwalk girder
        ctx.fillStyle = '#182336';
        ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
        // Neon top trim
        ctx.fillStyle = theme === 'subway' ? '#1fd1b8' : '#00f0ff';
        ctx.fillRect(pl.x, pl.y, pl.w, 3);
        // Cross-brace truss teeth
        ctx.strokeStyle = '#374c6b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let tx = pl.x + 8; tx < pl.x + pl.w - 8; tx += 22) {
          ctx.moveTo(tx, pl.y + 3);
          ctx.lineTo(tx + 11, pl.y + pl.h);
          ctx.lineTo(tx + 22, pl.y + 3);
        }
        ctx.stroke();
      }
    }

    drawExitGate(ctx, eng, t) {
      if (eng.stage === 3) return;
      const ex = eng.exitX;
      const open = eng.exitOpen;
      const color = open ? '#00f0ff' : '#ff2a55';
      const pulse = 0.65 + 0.35 * Math.sin(t * 8);

      ctx.save();
      this.drawGlow(ctx, ex + 8, GROUND_Y - 48, open ? 56 : 30, color, open ? 0.36 * pulse : 0.18);
      ctx.fillStyle = '#111827';
      ctx.fillRect(ex - 26, GROUND_Y - 96, 68, 96);
      ctx.strokeStyle = color;
      ctx.globalAlpha = open ? 0.32 * pulse : 0.2;
      ctx.lineWidth = open ? 8 : 5;
      ctx.strokeRect(ex - 24, GROUND_Y - 94, 64, 92);
      ctx.globalAlpha = 1;
      ctx.lineWidth = 3;
      ctx.strokeRect(ex - 24, GROUND_Y - 94, 64, 92);

      if (open) {
        ctx.fillStyle = 'rgba(0, 240, 255, ' + (0.22 * pulse) + ')';
        ctx.fillRect(ex - 20, GROUND_Y - 90, 56, 86);
      }

      ctx.font = '900 12px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = open ? '#ffffff' : '#ff99aa';
      ctx.fillText(open ? 'EXIT >>' : 'LOCKED', ex + 8, GROUND_Y - 102);
      ctx.restore();
    }

    drawCrates(ctx, eng) {
      for (let i = 0; i < eng.crates.length; i++) {
        const c = eng.crates[i];
        if (c.hp <= 0) continue;
        if (c.x + c.w < eng.cameraX - 60 || c.x > eng.cameraX + this.viewW + 60) continue;

        ctx.save();
        if (c.material === 'steel') {
          ctx.fillStyle = c.hitFlash > 0 ? '#ffffff' : '#2d3d54';
          ctx.fillRect(c.x, c.y, c.w, c.h);
          ctx.strokeStyle = '#00e5ff';
          ctx.lineWidth = 2;
          ctx.strokeRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2);
          // Diagonal steel reinforcement bar & rivets
          ctx.fillStyle = '#1b2638';
          ctx.fillRect(c.x + 6, c.y + 6, c.w - 12, c.h - 12);
          ctx.strokeStyle = '#6f8fae';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(c.x + 7, c.y + c.h - 7);
          ctx.lineTo(c.x + c.w - 7, c.y + 7);
          ctx.stroke();
        } else {
          // Wooden Cover Crate with Yellow Caution Straps (matching 08_huntdown_cyber_2m08s.png!)
          ctx.fillStyle = c.hitFlash > 0 ? '#fff2cc' : '#8f6537';
          ctx.fillRect(c.x, c.y, c.w, c.h);
          ctx.fillStyle = '#6c4924';
          ctx.fillRect(c.x + 4, c.y + 4, c.w - 8, c.h - 8);
          ctx.strokeStyle = '#3d2812';
          ctx.lineWidth = 2;
          ctx.strokeRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2);
          // Diagonal yellow hazard caution strap
          ctx.strokeStyle = '#ffd52e';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(c.x + 5, c.y + c.h - 5);
          ctx.lineTo(c.x + c.w - 5, c.y + 5);
          ctx.stroke();
          // Top hazard tape lip
          ctx.fillStyle = '#ffd52e';
          ctx.fillRect(c.x, c.y, c.w, 5);
        }

        // Damage cracks when below 60% HP
        if (c.hp < c.maxHp * 0.65) {
          ctx.strokeStyle = '#0b0e18';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(c.x + 10, c.y + 8);
          ctx.lineTo(c.x + 22, c.y + 24);
          ctx.lineTo(c.x + 16, c.y + 38);
          ctx.stroke();
        }

        if (eng.player.inCover && eng.player.coverCrateId === c.id) {
          this.drawGlow(ctx, c.x + c.w * 0.5, c.y + c.h * 0.5, Math.max(c.w, c.h) * 0.65, '#00f0ff', 0.22);
          ctx.strokeStyle = 'rgba(0, 240, 255, 0.32)';
          ctx.lineWidth = 6;
          ctx.strokeRect(c.x - 2, c.y - 2, c.w + 4, c.h + 4);
          ctx.strokeStyle = '#00f0ff';
          ctx.lineWidth = 2;
          ctx.strokeRect(c.x - 2, c.y - 2, c.w + 4, c.h + 4);
        }
        ctx.restore();
      }
    }

    drawBarrels(ctx, eng, t) {
      for (let i = 0; i < eng.barrels.length; i++) {
        const b = eng.barrels[i];
        if (b.exploded) continue;
        if (b.x + b.w < eng.cameraX - 40 || b.x > eng.cameraX + this.viewW + 40) continue;

        ctx.save();
        ctx.fillStyle = b.hitFlash > 0 ? '#ffffff' : '#b81d33';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        // Metallic ribs
        ctx.fillStyle = '#2d1b24';
        ctx.fillRect(b.x - 1, b.y + 8, b.w + 2, 4);
        ctx.fillRect(b.x - 1, b.y + b.h - 12, b.w + 2, 4);
        // Pulsing amber hazard stripe
        const glow = 0.7 + 0.3 * Math.sin(t * 9 + b.id);
        ctx.fillStyle = 'rgba(255, 200, 46, ' + glow + ')';
        ctx.fillRect(b.x + 4, b.y + 18, b.w - 8, 12);
        ctx.fillStyle = '#190910';
        ctx.fillRect(b.x + 12, b.y + 20, 4, 5);
        ctx.fillRect(b.x + 12, b.y + 27, 4, 2);
        ctx.restore();
      }
    }

    drawPickups(ctx, eng, t) {
      for (let i = 0; i < eng.pickups.length; i++) {
        const pk = eng.pickups[i];
        if (pk.collected) continue;
        if (pk.x + pk.w < eng.cameraX - 40 || pk.x > eng.cameraX + this.viewW + 40) continue;

        const bobY = pk.y + Math.sin(pk.bobPhase) * 4;
        const color =
          pk.kind === 'plasma'
            ? '#00f0ff'
            : pk.kind === 'shotgun'
              ? '#ff6d28'
              : pk.kind === 'smg'
                ? '#ffd94a'
                : '#2dff9a';
        const tag = pk.kind === 'medkit' ? 'MED' : pk.kind.toUpperCase();

        ctx.save();
        // Ground neon aura
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.22 + 0.1 * Math.sin(t * 8 + pk.id);
        ctx.beginPath();
        ctx.ellipse(pk.x + pk.w * 0.5, pk.y + pk.h + 4, 18, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        this.drawGlow(ctx, pk.x + pk.w * 0.5, bobY + pk.h * 0.5, 24, color, 0.38);
        ctx.fillStyle = '#0d1626';
        ctx.fillRect(pk.x, bobY, pk.w, pk.h);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.strokeRect(pk.x, bobY, pk.w, pk.h);

        ctx.fillStyle = color;
        if (pk.kind === 'medkit') {
          ctx.fillRect(pk.x + 11, bobY + 4, 4, 12);
          ctx.fillRect(pk.x + 7, bobY + 8, 12, 4);
        } else {
          ctx.fillRect(pk.x + 4, bobY + 7, 17, 5);
          ctx.fillRect(pk.x + 7, bobY + 12, 4, 5);
        }

        ctx.font = '800 9px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(tag, pk.x + pk.w * 0.5, bobY - 5);
        ctx.restore();
      }
    }

    drawPlayer(ctx, eng, t) {
      const p = eng.player;

      // Dash-roll ghost afterimages
      for (let i = 0; i < p.afterimages.length; i++) {
        const g = p.afterimages[i];
        ctx.save();
        ctx.globalAlpha = g.alpha * 0.45;
        ctx.fillStyle = '#00f0ff';
        ctx.fillRect(g.x, g.y, p.w, g.h);
        ctx.restore();
      }

      // Invulnerability blink
      if (p.invulnTimer > 0 && p.dashTimer <= 0 && Math.floor(t * 24) % 2 === 0) {
        ctx.save();
        ctx.globalAlpha = 0.55;
      } else {
        ctx.save();
      }

      const cx = Math.round(p.x + p.w * 0.5);
      const bottomY = Math.round(p.y + p.h);
      const peeking = p.inCover && p.peekTimer > 0;
      const bodyTop = peeking ? Math.round(p.y - 12) : Math.round(p.y);
      const walkSwing = Math.abs(p.vx) > 25 && p.onGround ? Math.sin(p.animTime * 16) * 5 : 0;

      ctx.translate(cx, 0);
      ctx.scale(p.facing, 1);

      const flash = p.hitFlash > 0;

      // Boots & Legs
      ctx.fillStyle = flash ? '#ffffff' : '#182438';
      if (p.crouching && !peeking) {
        ctx.fillRect(-11, bottomY - 12, 10, 12);
        ctx.fillRect(2, bottomY - 10, 11, 10);
      } else {
        ctx.fillRect(-9 + walkSwing * 0.5, bottomY - 18, 7, 18);
        ctx.fillRect(2 - walkSwing * 0.5, bottomY - 18, 7, 18);
        // Neon-cyan tactical boot cuffs
        ctx.fillStyle = '#00f0ff';
        ctx.fillRect(-9 + walkSwing * 0.5, bottomY - 6, 7, 2);
        ctx.fillRect(2 - walkSwing * 0.5, bottomY - 6, 7, 2);
      }

      // Cyber Bounty Hunter Jacket / Tactical Armor Torso
      const torsoY = p.crouching && !peeking ? bottomY - 26 : bodyTop + 16;
      const torsoH = p.crouching && !peeking ? 16 : 22;
      ctx.fillStyle = flash ? '#ffffff' : '#2a374f';
      ctx.fillRect(-10, torsoY, 20, torsoH);
      // Crimson/Gold chest harness strap (homage to Huntdown hero)
      ctx.fillStyle = flash ? '#ffffff' : '#d62845';
      ctx.fillRect(-11, torsoY + 1, 5, torsoH - 2);
      ctx.fillStyle = '#ffbe2e';
      ctx.fillRect(-4, torsoY + 4, 8, 4);
      ctx.fillRect(-8, torsoY + torsoH - 4, 16, 3);

      // Head: Spiky Cyber Hair + Glowing Cyan Bounty Visor Helmet
      const headY = torsoY - 15;
      ctx.fillStyle = flash ? '#ffffff' : '#e0a97b';
      ctx.fillRect(-7, headY + 4, 14, 11);
      // Cyber helmet & spiky crimson-amber punk hair crest
      ctx.fillStyle = flash ? '#ffffff' : '#192334';
      ctx.fillRect(-9, headY, 17, 7);
      ctx.fillStyle = '#ff6b2b';
      ctx.fillRect(-10, headY - 4, 6, 6);
      ctx.fillRect(-4, headY - 5, 7, 5);
      this.drawGlow(ctx, 5, headY + 7, 13, '#00f0ff', 0.42);
      ctx.fillStyle = '#00f0ff';
      ctx.fillRect(1, headY + 5, 8, 4);

      // Weapon in Hand (aligned precisely with laser sight beam)
      const gunY = p.crouching && !peeking ? torsoY + 2 : bodyTop + 13;
      const recoil = p.recoil;
      const wId = p.weaponId;
      ctx.fillStyle = '#121826';
      if (wId === 'plasma') {
        ctx.fillRect(4 - recoil, gunY - 2, 22, 8);
        ctx.fillStyle = '#00f0ff';
        ctx.fillRect(8 - recoil, gunY, 14, 3);
      } else if (wId === 'shotgun') {
        ctx.fillRect(2 - recoil, gunY - 1, 24, 6);
        ctx.fillStyle = '#8b4a2b';
        ctx.fillRect(6 - recoil, gunY + 2, 8, 4);
      } else if (wId === 'smg') {
        ctx.fillRect(4 - recoil, gunY - 1, 18, 6);
        ctx.fillStyle = '#ffbe2e';
        ctx.fillRect(10 - recoil, gunY + 5, 4, 6);
      } else {
        ctx.fillRect(6 - recoil, gunY, 15, 5);
        ctx.fillStyle = '#7ef9ff';
        ctx.fillRect(10 - recoil, gunY + 1, 8, 2);
      }

      if (p.muzzleTimer > 0) {
        const w = global.HuntdownEngine.WEAPONS[wId] || global.HuntdownEngine.WEAPONS.blaster;
        const mx = 22 - recoil;
        const my = gunY + 2;
        this.drawGlow(ctx, mx + w.muzzleSize * 0.35, my, Math.max(18, w.muzzleSize * 1.15), w.color, 0.62);
        ctx.fillStyle = w.color;
        ctx.beginPath();
        ctx.moveTo(mx, my - w.muzzleSize * 0.45);
        ctx.lineTo(mx + w.muzzleSize, my);
        ctx.lineTo(mx, my + w.muzzleSize * 0.45);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(mx + 4, my, w.muzzleSize * 0.22, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      if (p.inCover) {
        ctx.save();
        this.drawGlow(ctx, p.x + p.w * 0.5, p.y - 11, 18, '#00f0ff', 0.25);
        ctx.font = '900 9px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#00f0ff';
        ctx.fillText('[COVER]', p.x + p.w * 0.5, p.y - 8);
        ctx.restore();
      }
    }

    drawLaserSight(ctx, eng, t) {
      const ls = eng.laserSight;
      if (!ls || eng.player.dashTimer > 0) return;

      ctx.save();
      const pulse = 0.72 + 0.25 * Math.sin(t * 28);
      // Outer bloom beam
      ctx.strokeStyle = ls.color;
      ctx.globalAlpha = 0.32 * pulse;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ls.x1, ls.y1);
      ctx.lineTo(ls.x2, ls.y2);
      ctx.stroke();

      // Core crisp laser line
      ctx.globalAlpha = 0.92 * pulse;
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = ls.color;
      ctx.beginPath();
      ctx.moveTo(ls.x1, ls.y1);
      ctx.lineTo(ls.x2, ls.y2);
      ctx.stroke();

      if (ls.hitTarget) {
        this.drawGlow(ctx, ls.x2, ls.y2, 16, ls.color, 0.65);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ls.x2, ls.y2, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawEnemies(ctx, eng) {
      for (let i = 0; i < eng.enemies.length; i++) {
        const e = eng.enemies[i];
        if (e.dead) continue;
        if (e.x + e.w < eng.cameraX - 60 || e.x > eng.cameraX + this.viewW + 60) continue;

        ctx.save();
        const cx = Math.round(e.x + e.w * 0.5);
        const by = Math.round(e.y + e.h);
        const walk = Math.abs(e.vx) > 8 ? Math.sin(e.animTime * 13) * 4 : 0;
        const flash = e.hitFlash > 0;

        ctx.translate(cx, 0);
        ctx.scale(e.facing, 1);

        // Punk Boots & Torn Cyber Jeans
        ctx.fillStyle = flash ? '#ffffff' : '#241b36';
        ctx.fillRect(-8 + walk * 0.5, by - 18, 6, 18);
        ctx.fillRect(2 - walk * 0.5, by - 18, 6, 18);

        // Leather Spiked Punk Vest / Armor
        ctx.fillStyle = flash ? '#ffffff' : e.type === 'captain' ? '#5c1428' : '#1b1d29';
        ctx.fillRect(-10, e.y + 16, 20, e.h - 34);
        // Shoulder spikes / armor plates
        ctx.fillStyle = e.type === 'captain' ? '#ffbe2e' : '#94a9bf';
        ctx.fillRect(-11, e.y + 15, 5, 5);
        ctx.fillRect(6, e.y + 15, 5, 5);

        // Head + Vibrant Tall Neon Mohawk (matching 07_huntdown_cyber_1m55s.png!)
        ctx.fillStyle = flash ? '#ffffff' : '#d69978';
        ctx.fillRect(-6, e.y + 5, 12, 11);
        ctx.fillStyle = '#0e111a';
        ctx.fillRect(1, e.y + 8, 6, 3); // cyber shades

        this.drawGlow(ctx, 0, e.y - 1, 15, e.mohawk, 0.32);
        ctx.fillStyle = flash ? '#ffffff' : e.mohawk;
        ctx.beginPath();
        ctx.moveTo(-8, e.y + 6);
        ctx.lineTo(-10, e.y - 7);
        ctx.lineTo(-3, e.y - 2);
        ctx.lineTo(0, e.y - 10);
        ctx.lineTo(4, e.y - 2);
        ctx.lineTo(8, e.y - 6);
        ctx.lineTo(7, e.y + 6);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#263042';
        ctx.fillRect(5, e.y + 20, e.type === 'sniper' ? 20 : 14, 5);

        if (e.muzzleTimer > 0) {
          this.drawGlow(ctx, 20, e.y + 22, 16, '#ffaa22', 0.55);
          ctx.fillStyle = '#ffaa22';
          ctx.beginPath();
          ctx.arc(20, e.y + 22, 6, 0, Math.PI * 2);
          ctx.fill();
        }

        if (e.hasShield && !e.shieldBroken) {
          this.drawGlow(ctx, 15, e.y + e.h * 0.5, 24, '#00f0ff', 0.24);
          ctx.fillStyle = 'rgba(18, 34, 54, 0.92)';
          ctx.fillRect(10, e.y + 6, 10, e.h - 10);
          ctx.strokeStyle = 'rgba(0, 240, 255, 0.28)';
          ctx.lineWidth = 5;
          ctx.strokeRect(10, e.y + 6, 10, e.h - 10);
          ctx.strokeStyle = '#00f0ff';
          ctx.lineWidth = 2;
          ctx.strokeRect(10, e.y + 6, 10, e.h - 10);
          ctx.fillStyle = '#7ef9ff';
          ctx.fillRect(12, e.y + 13, 6, 7);
        }

        ctx.restore();

        // Compact HP Bar above damaged or elite enemies
        if (e.hp < e.maxHp || e.type === 'captain' || e.type === 'riot') {
          const bw = e.w + 8;
          const bx = e.x - 4;
          const barY = e.y - 14;
          ctx.fillStyle = 'rgba(7, 10, 20, 0.85)';
          ctx.fillRect(bx, barY, bw, 5);
          ctx.fillStyle = e.type === 'captain' ? '#ff2a85' : '#ff4d5a';
          ctx.fillRect(bx + 1, barY + 1, Math.max(0, (bw - 2) * (e.hp / e.maxHp)), 3);
        }
      }
    }

    drawBoss(ctx, eng, t) {
      const b = eng.boss;
      if (!b || b.dead) return;

      const cx = Math.round(b.x + b.w * 0.5);
      const cy = Math.round(b.y + 38);
      const flash = b.hitFlash > 0;
      const overdrive = b.phase === 2;

      if (b.state === 'telegraph') {
        ctx.save();
        const blink = 0.5 + 0.5 * Math.sin(t * 42);
        const endX = cx + Math.cos(b.aimAngle) * 760;
        const endY = cy + Math.sin(b.aimAngle) * 760;
        this.drawGlow(ctx, cx, cy, 24, '#ff2a55', 0.45 * blink);
        ctx.strokeStyle = '#ff2a55';
        ctx.globalAlpha = 0.16 + 0.18 * blink;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        ctx.globalAlpha = 0.4 + 0.5 * blink;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(cx, 0);
      ctx.scale(b.facing, 1);

      if (b.state === 'jump_rise' || b.state === 'intro_drop') {
        this.drawGlow(ctx, -14, b.y + b.h + 6, 22, '#00f0ff', 0.46);
        this.drawGlow(ctx, 14, b.y + b.h + 6, 22, '#00f0ff', 0.46);
        ctx.fillStyle = '#00f0ff';
        ctx.beginPath();
        ctx.moveTo(-22, b.y + b.h - 8);
        ctx.lineTo(-14, b.y + b.h + 24 + Math.random() * 14);
        ctx.lineTo(-6, b.y + b.h - 8);
        ctx.moveTo(6, b.y + b.h - 8);
        ctx.lineTo(14, b.y + b.h + 24 + Math.random() * 14);
        ctx.lineTo(22, b.y + b.h - 8);
        ctx.fill();
      }

      // Armored Mech Hydraulic Legs
      const stomp = Math.abs(b.vx) > 10 ? Math.sin(b.animTime * 9) * 5 : 0;
      ctx.fillStyle = flash ? '#ffffff' : '#1b2434';
      ctx.fillRect(-26, b.y + 62 + stomp * 0.4, 18, 34 - stomp * 0.4);
      ctx.fillRect(8, b.y + 62 - stomp * 0.4, 18, 34 + stomp * 0.4);
      ctx.fillStyle = '#485b78';
      ctx.fillRect(-29, b.y + 88, 24, 8);
      ctx.fillRect(5, b.y + 88, 24, 8);

      // Heavy Titanium Chassis Torso
      ctx.fillStyle = flash ? '#ffffff' : '#26334a';
      ctx.fillRect(-32, b.y + 16, 64, 50);
      ctx.strokeStyle = overdrive ? '#ff2a85' : '#00f0ff';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-32, b.y + 16, 64, 50);

      // Shoulder Pauldrons with Caution Stripes
      ctx.fillStyle = flash ? '#ffffff' : '#384a66';
      ctx.fillRect(-38, b.y + 12, 16, 26);
      ctx.fillRect(22, b.y + 12, 16, 26);
      ctx.fillStyle = '#ffbe2e';
      ctx.fillRect(-36, b.y + 15, 12, 4);
      ctx.fillRect(24, b.y + 15, 12, 4);

      const coreColor = overdrive ? '#ff2a85' : '#00f0ff';
      this.drawGlow(ctx, 0, b.y + 42, 28, coreColor, 0.55);
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(0, b.y + 42, 10 + Math.sin(t * 12) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, b.y + 42, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = flash ? '#ffffff' : '#182233';
      ctx.fillRect(-18, b.y, 36, 20);
      this.drawGlow(ctx, 2, b.y + 10, 20, '#ff1e4d', 0.52);
      ctx.fillStyle = overdrive ? '#ff69b4' : '#ff1e4d';
      ctx.fillRect(-10, b.y + 7, 24, 6);

      ctx.fillStyle = '#121926';
      ctx.fillRect(20, b.y + 32, 30, 14);
      ctx.fillStyle = '#607799';
      ctx.fillRect(26, b.y + 34, 24, 3);
      ctx.fillRect(26, b.y + 40, 24, 3);

      if (b.muzzleTimer > 0) {
        this.drawGlow(ctx, 54, b.y + 39, 32, '#ff2a55', 0.65);
        ctx.fillStyle = '#ff2a55';
        ctx.beginPath();
        ctx.arc(54, b.y + 39, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(52, b.y + 39, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawBullets(ctx, eng) {
      for (let i = 0; i < eng.bullets.length; i++) {
        const b = eng.bullets[i];
        const ang = Math.atan2(b.vy, b.vx);
        const tailX = b.x - Math.cos(ang) * b.len;
        const tailY = b.y - Math.sin(ang) * b.len;

        ctx.save();
        this.drawGlow(ctx, b.x, b.y, b.weaponId === 'plasma' ? 18 : 13, b.color, 0.44);
        ctx.strokeStyle = b.color;
        ctx.lineCap = 'round';
        ctx.globalAlpha = 0.28;
        ctx.lineWidth = b.weaponId === 'plasma' ? 10 : 8;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        ctx.globalAlpha = 1;
        ctx.lineWidth = b.weaponId === 'plasma' ? 5 : 4;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        ctx.strokeStyle = b.coreColor || '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(tailX + (b.x - tailX) * 0.35, tailY + (b.y - tailY) * 0.35);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawAxes(ctx, eng) {
      for (let i = 0; i < eng.axes.length; i++) {
        const a = eng.axes[i];
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(a.angle);
        this.drawGlow(ctx, 4, -2, 22, '#00f0ff', 0.46);
        ctx.fillStyle = '#8ab4c8';
        ctx.fillRect(-3, -14, 5, 28);
        ctx.fillStyle = '#00f0ff';
        ctx.beginPath();
        ctx.moveTo(2, -13);
        ctx.lineTo(15, -8);
        ctx.lineTo(11, 5);
        ctx.lineTo(2, 1);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ff2a85';
        ctx.fillRect(10, -8, 4, 12);
        ctx.restore();
      }
    }

    drawShockwaves(ctx, eng) {
      for (let i = 0; i < eng.shockwaves.length; i++) {
        const s = eng.shockwaves[i];
        ctx.save();
        this.drawGlow(ctx, s.x, s.y + s.h * 0.6, Math.max(s.w, s.h) * 0.85, s.color, 0.48);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.moveTo(s.x - s.w * 0.5, s.y + s.h);
        ctx.lineTo(s.x, s.y);
        ctx.lineTo(s.x + s.w * 0.5, s.y + s.h);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(s.x - 6, s.y + s.h - 6, 12, 4);
        ctx.restore();
      }
    }

    drawExplosions(ctx, eng) {
      for (let i = 0; i < eng.explosions.length; i++) {
        const ex = eng.explosions[i];
        const alpha = Math.max(0, ex.life / ex.maxLife);
        ctx.save();
        const grad = ctx.createRadialGradient(ex.x, ex.y, 4, ex.x, ex.y, ex.radius);
        grad.addColorStop(0, 'rgba(255, 255, 240, ' + alpha + ')');
        grad.addColorStop(0.35, 'rgba(255, 190, 46, ' + (alpha * 0.9) + ')');
        grad.addColorStop(0.7, 'rgba(255, 42, 133, ' + (alpha * 0.65) + ')');
        grad.addColorStop(1, 'rgba(255, 42, 133, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(ex.x, ex.y, ex.radius, 0, Math.PI * 2);
        ctx.fill();

        // Crisp shockwave ring
        ctx.strokeStyle = 'rgba(0, 240, 255, ' + (alpha * 0.7) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(ex.x, ex.y, ex.radius * 0.92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawCasings(ctx, eng) {
      for (let i = 0; i < eng.casings.length; i++) {
        const c = eng.casings[i];
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.angle);
        ctx.fillStyle = c.color;
        ctx.fillRect(-3, -1.2, 6, 2.4);
        ctx.restore();
      }
    }

    drawParticles(ctx, eng) {
      for (let i = 0; i < eng.particles.length; i++) {
        const pt = eng.particles[i];
        const alpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = alpha;
        ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
      }
      ctx.globalAlpha = 1;
    }

    drawPopups(ctx, eng) {
      ctx.save();
      ctx.font = '900 12px Consolas, monospace';
      ctx.textAlign = 'center';
      for (let i = 0; i < eng.popups.length; i++) {
        const pp = eng.popups[i];
        ctx.globalAlpha = Math.min(1, (pp.life / pp.maxLife) * 1.4);
        ctx.fillStyle = '#050712';
        ctx.fillText(pp.text, pp.x + 1, pp.y + 1);
        ctx.fillStyle = pp.color;
        ctx.fillText(pp.text, pp.x, pp.y);
      }
      ctx.restore();
    }

    drawRain(ctx, eng, theme) {
      const rainMult = (global.GamesParkGraphics && typeof global.GamesParkGraphics.getProfile === 'function')
        ? global.GamesParkGraphics.getProfile().rainMultiplier
        : 1;
      const baseDensity = theme === 'subway' ? 40 : eng.rain.length;
      const density = Math.max(1, Math.min(eng.rain.length, Math.round(baseDensity * rainMult)));
      const wrapW = this.viewW + 60;
      const wrapH = this.viewH + 40;
      ctx.save();
      ctx.lineWidth = theme === 'subway' ? 1 : 1.35;
      ctx.strokeStyle = theme === 'subway' ? 'rgba(130, 245, 255, 0.18)' : 'rgba(135, 232, 255, 0.36)';
      ctx.beginPath();
      for (let i = 0; i < density; i++) {
        const d = eng.rain[i];
        const rx = d.x % wrapW;
        const ry = d.y % wrapH;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - d.len * 0.25, ry + d.len);
      }
      ctx.stroke();
      ctx.restore();
    }

    drawPostAtmosphere(ctx, eng) {
      if (global.GamesParkGraphics && typeof global.GamesParkGraphics.drawCinematicGrade === 'function') {
        global.GamesParkGraphics.drawCinematicGrade(ctx, this.viewW, this.viewH, 'neon-night');
      } else {
        const vig = ctx.createRadialGradient(
          this.viewW * 0.5,
          this.viewH * 0.5,
          this.viewH * 0.35,
          this.viewW * 0.5,
          this.viewH * 0.5,
          Math.max(this.viewW, this.viewH) * 0.72
        );
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(3, 5, 14, 0.44)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, this.viewW, this.viewH);
      }

      if (eng.flashAlpha > 0.01) {
        ctx.fillStyle = eng.flashColor;
        ctx.globalAlpha = eng.flashAlpha;
        ctx.fillRect(0, 0, this.viewW, this.viewH);
        ctx.globalAlpha = 1;
      }
    }
  }

  global.HuntdownRenderer = HuntdownRenderer;
})(window);
