// Dead Rain 2: Storm Outbreak — Atmospheric Rain-Lashed Canvas 2D Renderer

export class StormRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.viewW = 960;
    this.viewH = 540;
    this.vignetteGrad = null;
    this.vignetteW = 0;
    this.vignetteH = 0;
  }

  resize() {
    const stageEl = this.canvas.parentElement || this.canvas;
    const stageSize = window.GamesParkLandscape && typeof window.GamesParkLandscape.getStageSize === 'function'
      ? window.GamesParkLandscape.getStageSize(stageEl)
      : (() => {
          const rect = this.canvas.getBoundingClientRect();
          return {
            width: this.canvas.clientWidth || rect.width || window.innerWidth,
            height: this.canvas.clientHeight || rect.height || window.innerHeight,
          };
        })();
    const gfx = typeof window !== 'undefined' ? window.GamesParkGraphics : null;
    const dpr = gfx && typeof gfx.getDpr === 'function'
      ? gfx.getDpr(2)
      : Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(320, Math.floor(stageSize.width || window.innerWidth));
    const h = Math.max(240, Math.floor(stageSize.height || window.innerHeight));
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.viewW = w;
    this.viewH = h;
    this.vignetteGrad = null;
  }

  render(S) {
    const ctx = this.ctx;
    const W = this.viewW;
    const H = this.viewH;

    // Fit 960x540 virtual vertical framing nicely across Desktop, Tablet, and Mobile
    const insets = window.GamesParkLandscape && typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
      ? window.GamesParkLandscape.getSafePlayInsets()
      : { top: 0, bottom: 0, left: 0, right: 0 };
    const scale = Math.max(H / 540, W / 1180);
    const camW = W / scale;
    const liftY = insets.bottom > 0 ? Math.round(insets.bottom * 0.72) : 0;
    const worldOffsetY = H - liftY - 540 * scale;
    const bottomWorldY = (H - worldOffsetY) / scale + 60;
    const minCamX = insets.left > 0 ? -Math.round(((insets.left + 24) / scale) * 0.65) : 0;

    // Storm sky
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, S.stage.skyTop);
    sky.addColorStop(0.58, S.stage.skyMid);
    sky.addColorStop(1, S.stage.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Lightning flash illumination
    if (S.lightningFlash > 0.04) {
      ctx.fillStyle = `rgba(186, 230, 253, ${S.lightningFlash * 0.34})`;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.save();
    const sx = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0;
    const sy = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0;
    ctx.translate(sx, worldOffsetY + sy);
    ctx.scale(scale, scale);

    const camX = Math.max(minCamX, Math.min(Math.max(minCamX, S.stage.width - camW), S.player.x - camW * 0.36));
    const minWorldX = Math.min(0, camX) - 60;

    // Distant ruined skyline (parallax 0.2)
    this._drawParallaxSkyline(ctx, camX, camW, S);

    if (S.lightningFlash > 0.45) {
      const lx = S.lightningX - camX * 0.45;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalCompositeOperation = 'lighter';
      ctx.beginPath();
      ctx.moveTo(lx, -40);
      ctx.lineTo(lx - 26, 75);
      ctx.lineTo(lx + 14, 150);
      ctx.lineTo(lx - 32, 260);
      ctx.lineTo(lx + 4, 340);

      ctx.strokeStyle = `rgba(125, 211, 252, ${(S.lightningFlash * 0.34).toFixed(3)})`;
      ctx.lineWidth = 14;
      ctx.stroke();

      ctx.strokeStyle = `rgba(186, 230, 253, ${(S.lightningFlash * 0.65).toFixed(3)})`;
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.strokeStyle = `rgba(240, 249, 255, ${S.lightningFlash.toFixed(3)})`;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
    }

    // Mid-ground ruined brick buildings & erupting infected roots (parallax 0.52)
    this._drawOvergrownRuins(ctx, camX, camW, S);

    // World space
    ctx.save();
    ctx.translate(-camX, 0);

    // Streetlamps & warm mist glow (matching videoB Dead Rain 2 amber haze)
    for (const lx of S.stage.lamps) {
      if (lx < camX - 240 || lx > camX + camW + 240) continue;
      this._drawLamp(ctx, lx, 470);
    }

    // Ropes
    for (const rope of S.stage.ropes) {
      this._drawRope(ctx, rope, S.elapsed);
    }

    // Platforms, Streetcars, Hanging Ivy & Grass
    for (const plat of S.stage.platforms) {
      if (plat.x + plat.w < camX - 80 || plat.x > camX + camW + 80) continue;
      this._drawPlatform(ctx, plat, S.elapsed, bottomWorldY, minWorldX);
    }

    // Extraction Beacon at stage end
    this._drawExtractionFlare(ctx, S.stage.width - 135, 470, S.elapsed);

    // Supply Crates
    for (const crate of S.crates) {
      if (crate.broken) continue;
      this._drawCrate(ctx, crate);
    }

    // Pickups (Gold Coins, Shells, Medkits)
    for (const pk of S.pickups) {
      if (pk.collected) continue;
      this._drawPickup(ctx, pk);
    }

    // Enemies (Tree-Infected Zombies)
    for (const e of S.enemies) {
      if (e.dead || e.x < camX - 100 || e.x > camX + camW + 100) continue;
      this._drawZombie(ctx, e);
    }

    // Survivor Hero
    this._drawSurvivor(ctx, S.player, S.elapsed);

    // Shotgun Pellets
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.6;
    for (const pr of S.projectiles) {
      ctx.beginPath();
      ctx.moveTo(pr.x, pr.y);
      ctx.lineTo(pr.x - pr.vx * 0.028, pr.y - pr.vy * 0.028);
      ctx.stroke();
    }

    // Particles
    for (const pt of S.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Floating combat numbers
    ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const ft of S.floatTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = '#061018';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore(); // end world transform
    ctx.restore(); // end scale transform

    const gfx = typeof window !== 'undefined' ? window.GamesParkGraphics : null;
    const rainMult = gfx && typeof gfx.getProfile === 'function' ? gfx.getProfile().rainMultiplier : 1;
    const rainCount = Math.max(1, Math.min(S.raindrops.length, Math.round(S.raindrops.length * rainMult)));
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.36)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    for (let i = 0; i < rainCount; i++) {
      const r = S.raindrops[i];
      const rx = (r.x / 1400) * (W + 140) - 40;
      const ry = (r.y / 680) * (H + 60) - 30;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - r.len * 0.28, ry + r.len);
    }
    ctx.stroke();
    ctx.restore();

    if (gfx && typeof gfx.drawCinematicGrade === 'function') {
      gfx.drawCinematicGrade(ctx, W, H, 'warm-rain');
    } else {
      if (!this.vignetteGrad || this.vignetteW !== W || this.vignetteH !== H) {
        const vig = ctx.createRadialGradient(W * 0.5, H * 0.45, Math.min(W, H) * 0.25, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(3,9,16,0.48)');
        this.vignetteGrad = vig;
        this.vignetteW = W;
        this.vignetteH = H;
      }
      ctx.fillStyle = this.vignetteGrad;
      ctx.fillRect(0, 0, W, H);
    }
  }

  _drawParallaxSkyline(ctx, camX, camW, S) {
    const pOff = -(camX * 0.18) % 420;
    ctx.fillStyle = '#0a1724';
    for (let x = pOff - 420; x < camW + 420; x += 420) {
      ctx.fillRect(x + 10, 120, 74, 380);
      ctx.fillRect(x + 98, 70, 92, 430);
      ctx.fillRect(x + 205, 148, 66, 352);
      ctx.fillRect(x + 286, 94, 114, 406);
      // Cracked antenna
      ctx.fillRect(x + 140, 26, 4, 48);
    }
    // Warm misty horizon haze
    const haze = ctx.createLinearGradient(0, 250, 0, 500);
    haze.addColorStop(0, 'rgba(20, 38, 52, 0)');
    haze.addColorStop(1, S.stage.mist);
    ctx.fillStyle = haze;
    ctx.fillRect(0, 250, camW, 250);
  }

  _drawOvergrownRuins(ctx, camX, camW, S) {
    const pOff = -(camX * 0.46) % 360;
    for (let x = pOff - 360; x < camW + 360; x += 360) {
      // Dark weathered brick apartment wall
      ctx.fillStyle = '#182633';
      ctx.fillRect(x + 16, 130, 168, 350);
      ctx.fillStyle = '#2d2428';
      ctx.fillRect(x + 22, 146, 156, 30);
      ctx.fillRect(x + 22, 236, 156, 22);
      // Multi-pane windows (iconic Dead Rain 2 silhouette)
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 2; col++) {
          const wx = x + 36 + col * 72;
          const wy = 186 + row * 94;
          ctx.fillStyle = row === 1 && col === 0 ? 'rgba(234, 179, 8, 0.16)' : '#0a141f';
          ctx.fillRect(wx, wy, 48, 54);
          ctx.strokeStyle = '#070e16';
          ctx.lineWidth = 4;
          ctx.strokeRect(wx, wy, 48, 54);
          ctx.beginPath();
          ctx.moveTo(wx + 24, wy);
          ctx.lineTo(wx + 24, wy + 54);
          ctx.moveTo(wx, wy + 27);
          ctx.lineTo(wx + 48, wy + 27);
          ctx.stroke();
        }
      }
      // Giant twisted infected tree trunk climbing the ruined facade
      ctx.strokeStyle = '#2a2220';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + 240, 480);
      ctx.bezierCurveTo(x + 220, 350, x + 280, 260, x + 230, 140);
      ctx.stroke();
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(x + 242, 310);
      ctx.quadraticCurveTo(x + 305, 270, x + 334, 210);
      ctx.moveTo(x + 236, 230);
      ctx.quadraticCurveTo(x + 185, 200, x + 160, 150);
      ctx.stroke();
      // Foliage canopy clusters
      ctx.fillStyle = '#17322e';
      ctx.beginPath();
      ctx.arc(x + 230, 145, 36, 0, Math.PI * 2);
      ctx.arc(x + 270, 172, 28, 0, Math.PI * 2);
      ctx.arc(x + 332, 205, 24, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawLamp(ctx, x, groundY) {
    ctx.fillStyle = '#1e2c3a';
    ctx.fillRect(x - 3, groundY - 190, 6, 190);
    ctx.fillRect(x - 3, groundY - 190, 28, 5);
    const bulbX = x + 22;
    const bulbY = groundY - 183;
    const gfx = typeof window !== 'undefined' ? window.GamesParkGraphics : null;
    if (gfx && typeof gfx.drawVolumetricBeam === 'function' && typeof gfx.drawGlow === 'function') {
      gfx.drawVolumetricBeam(ctx, bulbX, bulbY + 3, bulbX, groundY, 96, 'rgba(254, 240, 138, 0.78)', 0.22);
      gfx.drawGlow(ctx, bulbX, bulbY + 2, 46, '#fef08a', 0.46);
    } else {
      const glow = ctx.createRadialGradient(bulbX, groundY - 180, 4, bulbX, groundY - 110, 130);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
      glow.addColorStop(0.4, 'rgba(245, 158, 11, 0.16)');
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(bulbX, groundY - 125, 130, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(bulbX, bulbY, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawRope(ctx, rope, t) {
    ctx.save();
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(rope.x, rope.yTop);
    const sway = Math.sin(t * 2.2 + rope.x) * 4;
    ctx.quadraticCurveTo(rope.x + sway, (rope.yTop + rope.yBottom) * 0.5, rope.x + sway * 1.4, rope.yBottom);
    ctx.stroke();
    // Knots
    ctx.fillStyle = '#fef08a';
    for (let y = rope.yTop + 28; y < rope.yBottom; y += 44) {
      ctx.fillRect(rope.x - 4, y, 8, 5);
    }
    ctx.restore();
  }

  _drawPlatform(ctx, plat, t, bottomWorldY = 640, minWorldX = 0) {
    if (plat.kind === 'concrete') {
      const drawX = plat.x <= 0 && minWorldX < plat.x ? minWorldX : plat.x;
      const drawW = plat.w + (plat.x - drawX);
      const drawH = Math.max(plat.h, bottomWorldY - plat.y);
      ctx.fillStyle = '#07111b';
      ctx.fillRect(drawX, plat.y, drawW, drawH);
      ctx.fillStyle = '#1b3142';
      ctx.fillRect(drawX, plat.y, drawW, 8);
      // Tall grass tufts & wet puddle sheen
      ctx.strokeStyle = '#234a3c';
      ctx.lineWidth = 2.2;
      for (let gx = drawX + 18; gx < drawX + drawW; gx += 46) {
        const lean = Math.sin(t * 2.8 + gx * 0.05) * 4;
        ctx.beginPath();
        ctx.moveTo(gx, plat.y);
        ctx.lineTo(gx - 5 + lean, plat.y - 14);
        ctx.moveTo(gx + 6, plat.y);
        ctx.lineTo(gx + 10 + lean, plat.y - 18);
        ctx.stroke();
      }
      return;
    }

    if (plat.kind === 'streetcar') {
      // Ruined apocalyptic transit car roof & rusted shell
      ctx.fillStyle = '#142331';
      ctx.fillRect(plat.x, plat.y, plat.w, 64);
      ctx.fillStyle = '#263f54';
      ctx.fillRect(plat.x - 4, plat.y, plat.w + 8, 10);
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(plat.x, plat.y + 42, plat.w, 8);
      // Dark broken transit windows
      for (let wx = plat.x + 16; wx < plat.x + plat.w - 36; wx += 44) {
        ctx.fillStyle = '#08121c';
        ctx.fillRect(wx, plat.y + 15, 30, 22);
        ctx.strokeStyle = '#334e68';
        ctx.lineWidth = 2;
        ctx.strokeRect(wx, plat.y + 15, 30, 22);
      }
    } else {
      ctx.fillStyle = '#0a1622';
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
      ctx.fillStyle = '#243c4d';
      ctx.fillRect(plat.x, plat.y, plat.w, 6);
    }

    // Draped hanging ivy vines underneath platforms (iconic Dead Rain 2 look!)
    ctx.strokeStyle = '#1f4939';
    ctx.lineWidth = 3;
    for (let vx = plat.x + 14; vx < plat.x + plat.w - 10; vx += 26) {
      const len = 18 + ((vx * 17) % 34);
      const sway = Math.sin(t * 2.4 + vx * 0.1) * 4;
      ctx.beginPath();
      ctx.moveTo(vx, plat.y + 8);
      ctx.quadraticCurveTo(vx + sway, plat.y + 8 + len * 0.5, vx + sway * 1.5, plat.y + 8 + len);
      ctx.stroke();
      ctx.fillStyle = '#275c46';
      ctx.beginPath();
      ctx.arc(vx + sway, plat.y + 14 + len * 0.5, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawCrate(ctx, c) {
    ctx.fillStyle = '#4a3222';
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.strokeStyle = '#785035';
    ctx.lineWidth = 3;
    ctx.strokeRect(c.x + 1.5, c.y + 1.5, c.w - 3, c.h - 3);
    ctx.beginPath();
    ctx.moveTo(c.x + 4, c.y + 4);
    ctx.lineTo(c.x + c.w - 4, c.y + c.h - 4);
    ctx.moveTo(c.x + c.w - 4, c.y + 4);
    ctx.lineTo(c.x + 4, c.y + c.h - 4);
    ctx.stroke();
  }

  _drawPickup(ctx, pk) {
    const py = pk.y + Math.sin(pk.bob) * 4;
    if (pk.kind === 'coin') {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(pk.x, py, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (pk.kind === 'ammo') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(pk.x - 10, py - 8, 20, 16);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(pk.x - 10, py + 2, 20, 6);
    } else {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(pk.x - 10, py - 10, 20, 20);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(pk.x - 3, py - 7, 6, 14);
      ctx.fillRect(pk.x - 7, py - 3, 14, 6);
    }
  }

  _drawExtractionFlare(ctx, x, groundY, t) {
    // Glowing emerald flare gate
    const pulse = 0.75 + Math.sin(t * 6) * 0.25;
    const g = ctx.createRadialGradient(x, groundY - 40, 8, x, groundY - 40, 95);
    g.addColorStop(0, `rgba(52, 211, 153, ${0.7 * pulse})`);
    g.addColorStop(0.5, 'rgba(16, 185, 129, 0.22)');
    g.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, groundY - 40, 95, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 24, groundY - 88, 48, 88);
    ctx.fillStyle = '#d1fae5';
    ctx.font = '800 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('EXTRACT', x, groundY - 96);
  }

  _drawZombie(ctx, e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(e.facing, 1);

    const flash = e.hurtTimer > 0;
    const bob = Math.sin(e.anim) * 3;
    const scaleH = e.kind === 'brute' ? 1.25 : e.kind === 'leaper' ? 0.85 : 1;
    ctx.scale(scaleH, scaleH);

    if (typeof window !== 'undefined' && window.GamesParkGraphics && typeof window.GamesParkGraphics.drawContactShadow === 'function') {
      window.GamesParkGraphics.drawContactShadow(ctx, 0, 0, 18, 5, 0.42);
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tree branches sprouting from back (signature Dead Rain tree-infected design!)
    ctx.strokeStyle = flash ? '#ffffff' : '#3f2e21';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-6, -34 + bob);
    ctx.lineTo(-18, -56 + bob);
    ctx.lineTo(-26, -64 + bob);
    ctx.moveTo(-14, -48 + bob);
    ctx.lineTo(-4, -66 + bob);
    ctx.stroke();
    ctx.fillStyle = flash ? '#fef08a' : '#3f6212';
    ctx.beginPath();
    ctx.arc(-25, -65 + bob, 6, 0, Math.PI * 2);
    ctx.arc(-4, -67 + bob, 5, 0, Math.PI * 2);
    ctx.fill();

    // Legs
    const stride = Math.sin(e.anim) * 7;
    ctx.strokeStyle = flash ? '#ffffff' : '#1e293b';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -20);
    ctx.lineTo(-6 + stride, -2);
    ctx.moveTo(4, -20);
    ctx.lineTo(6 - stride, -2);
    ctx.stroke();

    // Torso
    ctx.fillStyle = flash ? '#fde047' : e.kind === 'brute' ? '#365314' : '#2c3d35';
    ctx.fillRect(-11, -44 + bob, 22, 26);

    // Head + glowing infected eye
    ctx.fillStyle = flash ? '#ffffff' : '#657766';
    ctx.beginPath();
    ctx.arc(3, -50 + bob, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = e.windup > 0 ? '#f43f5e' : '#bef264';
    ctx.beginPath();
    ctx.arc(7, -51 + bob, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Reaching clawed arm
    const swing = e.windup > 0 ? -12 : Math.sin(e.anim) * 4;
    ctx.strokeStyle = flash ? '#ffffff' : '#526658';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(4, -38 + bob);
    ctx.lineTo(20, -34 + swing + bob);
    ctx.stroke();

    ctx.restore();

    // Health bar when damaged
    if (e.hp < e.maxHp) {
      const bw = 34;
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(e.x - bw * 0.5, e.y - e.h - 14, bw, 5);
      ctx.fillStyle = '#84cc16';
      ctx.fillRect(e.x - bw * 0.5, e.y - e.h - 14, bw * (e.hp / e.maxHp), 5);
    }
  }

  _drawSurvivor(ctx, p, t) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.invuln > 0 && Math.floor(t * 16) % 2 === 0) ctx.globalAlpha = 0.45;
    ctx.scale(p.facing, 1);

    if (p.grounded) {
      if (typeof window !== 'undefined' && window.GamesParkGraphics && typeof window.GamesParkGraphics.drawContactShadow === 'function') {
        window.GamesParkGraphics.drawContactShadow(ctx, 0, 0, 16, 4.5, 0.46);
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 16, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const stride = p.grounded ? Math.sin(p.runCycle) * 9 : 6;
    const isKick = p.jumpKickTimer > 0;

    // Legs
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isKick) {
      ctx.moveTo(-2, -20);
      ctx.lineTo(-10, -8);
      ctx.moveTo(2, -22);
      ctx.lineTo(24, -14); // extended jump-kick boot
    } else {
      ctx.moveTo(-4, -22);
      ctx.lineTo(-5 + stride, -2);
      ctx.moveTo(4, -22);
      ctx.lineTo(5 - stride, -2);
    }
    ctx.stroke();

    // Backpack
    ctx.fillStyle = '#71717a';
    ctx.fillRect(-16, -42, 10, 20);
    ctx.fillStyle = '#a1a1aa';
    ctx.fillRect(-15, -40, 8, 5);

    // Rain Jacket Torso
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(-9, -45, 18, 25);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(-9, -45, 7, 25);

    // Head + Hood
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(1, -52, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.arc(-1, -53, 9, Math.PI * 0.7, Math.PI * 1.9);
    ctx.fill();

    // Jump-kick wind trail
    if (isKick) {
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(18, -16, 16, -0.7, 0.9);
      ctx.stroke();
    }

    // Steel Pipe / Melee Combo Arc
    if (p.meleeTimer > 0) {
      const prog = 1 - p.meleeTimer / 0.19;
      const startA = p.meleeStep === 2 ? 0.9 : -1.2;
      const endA = p.meleeStep === 2 ? -1.1 : 1.05;
      const curA = startA + (endA - startA) * prog;
      ctx.save();
      ctx.translate(6, -34);
      ctx.rotate(curA);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(42, 0);
      ctx.stroke();
      ctx.restore();

      // Luminous slash trail
      ctx.strokeStyle = p.meleeStep === 3 ? 'rgba(250, 204, 21, 0.85)' : 'rgba(224, 242, 254, 0.72)';
      ctx.lineWidth = p.meleeStep === 3 ? 8 : 5;
      ctx.beginPath();
      ctx.arc(10, -34, p.meleeStep === 3 ? 52 : 42, -1.0, 0.85);
      ctx.stroke();
    } else if (p.muzzleFlash > 0) {
      // Shotgun + Muzzle Flash
      ctx.fillStyle = '#334155';
      ctx.fillRect(4, -37, 24, 6);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(28, -34);
      ctx.lineTo(54, -46);
      ctx.lineTo(44, -34);
      ctx.lineTo(56, -22);
      ctx.closePath();
      ctx.fill();
    } else {
      // Ready steel pipe held at side
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(4, -32);
      ctx.lineTo(22, -24);
      ctx.stroke();
    }

    ctx.restore();
  }
}
