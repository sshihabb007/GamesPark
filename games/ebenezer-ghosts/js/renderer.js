// Ebenezer: Phantom London — Hand-Painted Victorian Gothic Canvas 2D Renderer

export class GothicRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.viewW = 960;
    this.viewH = 540;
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
    const dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(320, Math.floor(stageSize.width || window.innerWidth));
    const h = Math.max(240, Math.floor(stageSize.height || window.innerHeight));
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.viewW = w;
    this.viewH = h;
  }

  render(S) {
    const ctx = this.ctx;
    const W = this.viewW;
    const H = this.viewH;
    const insets = window.GamesParkLandscape && typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
      ? window.GamesParkLandscape.getSafePlayInsets()
      : { top: 0, bottom: 0, left: 0, right: 0 };
    const scale = Math.max(H / 540, W / 1180);
    const camW = W / scale;
    const liftY = insets.bottom > 0 ? Math.round(insets.bottom * 0.72) : 0;
    const worldOffsetY = H - liftY - 540 * scale;
    const bottomWorldY = (H - worldOffsetY) / scale + 60;
    const minCamX = insets.left > 0 ? -Math.round(((insets.left + 24) / scale) * 0.65) : 0;

    // Sky / Mansion Backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, S.chapter.skyTop);
    bg.addColorStop(0.55, S.chapter.skyMid);
    bg.addColorStop(1, S.chapter.skyLow);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    const sx = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0;
    const sy = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0;
    ctx.translate(sx, worldOffsetY + sy);
    ctx.scale(scale, scale);

    const camX = Math.max(minCamX, Math.min(Math.max(minCamX, S.chapter.width - camW), S.player.x - camW * 0.36));
    const minWorldX = Math.min(0, camX) - 60;

    if (S.chapter.interior) {
      this._drawVictorianMansion(ctx, camX, camW, S.elapsed);
    } else {
      this._drawLondonSkyline(ctx, camX, camW, S.elapsed);
    }

    // World Space
    ctx.save();
    ctx.translate(-camX, 0);

    // Platforms (Mahogany Trim / Snowy Cobblestones)
    for (const plat of S.chapter.platforms) {
      if (plat.x + plat.w < camX - 60 || plat.x > camX + camW + 60) continue;
      this._drawPlatform(ctx, plat, S.chapter.interior, bottomWorldY, minWorldX);
    }

    // Spectral Barrier Gates (phase-dash through!)
    for (const b of S.chapter.barriers) {
      this._drawBarrier(ctx, b, S.elapsed);
    }

    // Lantern Checkpoints
    for (const l of S.lanterns) {
      this._drawLantern(ctx, l, S.elapsed);
    }

    // Exit Gothic Portal Arch
    this._drawExitPortal(ctx, S.chapter.width - 130, 468, S.elapsed);

    // Spirit Orbs
    for (const o of S.orbs) {
      if (o.collected) continue;
      this._drawOrb(ctx, o);
    }

    // Haunted Greed-Phantoms
    for (const e of S.enemies) {
      if (e.dead || e.x < camX - 90 || e.x > camX + camW + 90) continue;
      this._drawPhantom(ctx, e, S.elapsed);
    }

    // Spectral Ghost Ally
    this._drawGhostAlly(ctx, S.ally, S.elapsed);

    // Ebenezer Scrooge
    this._drawScrooge(ctx, S.player, S.elapsed);

    // Projectiles
    for (const pr of S.projectiles) {
      ctx.save();
      const col = pr.friendly ? '#38e8ff' : '#f59e0b';
      const glow = ctx.createRadialGradient(pr.x, pr.y, 2, pr.x, pr.y, pr.r * 2);
      glow.addColorStop(0, '#ffffff');
      glow.addColorStop(0.4, col);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.r * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const pt of S.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating combat labels
    ctx.font = '800 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    for (const ft of S.floatTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = '#09040a';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
    ctx.restore();

    // Falling Winter Snowflakes (even lightly inside drafty halls, dense outdoors!)
    ctx.save();
    ctx.fillStyle = '#e0f2fe';
    const baseSnowLimit = S.chapter.interior ? 26 : S.snowflakes.length;
    const rainMul = window.GamesParkGraphics?.getProfile().rainMultiplier ?? 1;
    const snowLimit = Math.min(S.snowflakes.length, Math.max(8, Math.round(baseSnowLimit * rainMul)));
    for (let i = 0; i < snowLimit; i++) {
      const sf = S.snowflakes[i];
      const rx = (sf.x / 1400) * W;
      const ry = (sf.y / 680) * H;
      ctx.globalAlpha = S.chapter.interior ? 0.22 : 0.72;
      ctx.beginPath();
      ctx.arc(rx, ry, sf.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    window.GamesParkGraphics?.drawCinematicGrade(ctx, W, H, 'neon-night');
  }

  _drawLondonSkyline(ctx, camX, camW, t) {
    // Full winter moon
    const mx = camW * 0.78 - camX * 0.04;
    const moonGlow = ctx.createRadialGradient(mx, 96, 12, mx, 96, 140);
    moonGlow.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
    moonGlow.addColorStop(0.32, 'rgba(147, 197, 253, 0.28)');
    moonGlow.addColorStop(1, 'rgba(147, 197, 253, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(mx, 96, 140, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f0f9ff';
    ctx.beginPath();
    ctx.arc(mx, 96, 32, 0, Math.PI * 2);
    ctx.fill();

    // Iconic Big Ben Silhouette (parallax 0.14)
    const benX = 620 - camX * 0.14;
    ctx.fillStyle = '#0e1427';
    ctx.fillRect(benX - 30, 122, 60, 350);
    ctx.beginPath();
    ctx.moveTo(benX - 34, 122);
    ctx.lineTo(benX, 42);
    ctx.lineTo(benX + 34, 122);
    ctx.closePath();
    ctx.fill();
    // Glowing Big Ben Clock Face
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(benX, 166, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e1b4b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(benX, 166);
    ctx.lineTo(benX, 154);
    ctx.moveTo(benX, 166);
    ctx.lineTo(benX + 9, 166);
    ctx.stroke();

    // Victorian gabled rooftops & chimneys (parallax 0.28)
    const pOff = -(camX * 0.28) % 380;
    ctx.fillStyle = '#151930';
    for (let x = pOff - 380; x < camW + 380; x += 380) {
      ctx.fillRect(x, 220, 130, 260);
      ctx.beginPath();
      ctx.moveTo(x - 10, 220);
      ctx.lineTo(x + 65, 164);
      ctx.lineTo(x + 140, 220);
      ctx.fill();
      ctx.fillRect(x + 150, 250, 190, 230);
      // Warm glowing Victorian parlor windows
      ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
      ctx.fillRect(x + 30, 256, 24, 34);
      ctx.fillRect(x + 76, 256, 24, 34);
      ctx.fillRect(x + 184, 286, 26, 36);
      ctx.fillRect(x + 244, 286, 26, 36);
      ctx.fillStyle = '#151930';
    }

    // Gas streetlamps along parallax street
    const lOff = -(camX * 0.52) % 300;
    for (let x = lOff - 300; x < camW + 300; x += 300) {
      const gx = x + 120;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(gx - 3, 270, 6, 200);
      ctx.fillRect(gx - 12, 266, 24, 5);
      const flick = 0.88 + Math.sin(t * 7 + gx) * 0.12;
      const g = ctx.createRadialGradient(gx, 256, 4, gx, 278, 92);
      g.addColorStop(0, `rgba(254, 240, 138, ${0.65 * flick})`);
      g.addColorStop(0.5, 'rgba(245, 158, 11, 0.15)');
      g.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(gx, 266, 92, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(gx - 6, 250, 12, 16);
    }
  }

  _drawVictorianMansion(ctx, camX, camW, t) {
    // Directly inspired by videoB Ebenezer frames (arched snowy windows, crimson velvet drapes, golden chandeliers!)
    const pOff = -(camX * 0.45) % 420;
    for (let x = pOff - 420; x < camW + 420; x += 420) {
      // Wainscoting wall paneling
      ctx.fillStyle = '#261a24';
      ctx.fillRect(x, 0, 420, 470);
      ctx.fillStyle = '#1a1118';
      ctx.fillRect(x + 190, 0, 32, 470);

      // Tall Arched Mullioned Window showing snowy blue London outside
      const wx = x + 46;
      ctx.fillStyle = '#60a5fa';
      ctx.beginPath();
      ctx.arc(wx + 56, 174, 56, Math.PI, 0);
      ctx.lineTo(wx + 112, 372);
      ctx.lineTo(wx, 372);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(wx, 180, 112, 74);
      // Window mullions
      ctx.strokeStyle = '#1e131b';
      ctx.lineWidth = 6;
      ctx.strokeRect(wx, 174, 112, 198);
      ctx.beginPath();
      ctx.moveTo(wx + 56, 118);
      ctx.lineTo(wx + 56, 372);
      ctx.moveTo(wx, 236);
      ctx.lineTo(wx + 112, 236);
      ctx.moveTo(wx, 304);
      ctx.lineTo(wx + 112, 304);
      ctx.stroke();

      // Lush Crimson Velvet Curtains with Gold Trim
      ctx.fillStyle = '#88131d';
      ctx.beginPath();
      ctx.moveTo(wx - 16, 102);
      ctx.lineTo(wx + 32, 102);
      ctx.quadraticCurveTo(wx + 6, 230, wx - 16, 368);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(wx + 128, 102);
      ctx.lineTo(wx + 80, 102);
      ctx.quadraticCurveTo(wx + 106, 230, wx + 128, 368);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d97706';
      ctx.fillRect(wx - 18, 98, 148, 10);

      // Ornate Golden Chandelier
      const cx = x + 312;
      const glow = ctx.createRadialGradient(cx, 128, 10, cx, 138, 128);
      glow.addColorStop(0, `rgba(254, 240, 138, ${0.44 + Math.sin(t * 5) * 0.05})`);
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, 132, 128, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#eab64d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, 132);
      ctx.moveTo(cx - 48, 118);
      ctx.quadraticCurveTo(cx, 150, cx + 48, 118);
      ctx.stroke();
      for (const ox of [-48, -22, 0, 22, 48]) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx + ox, 112, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  _drawPlatform(ctx, plat, interior, bottomWorldY = 640, minWorldX = 0) {
    if (plat.solid) {
      const isGround = plat.y >= 440;
      const drawX = isGround && plat.x <= 0 && minWorldX < plat.x ? minWorldX : plat.x;
      const drawW = plat.w + (plat.x - drawX);
      const drawH = isGround ? Math.max(plat.h, bottomWorldY - plat.y) : plat.h;
      ctx.fillStyle = interior ? '#210d10' : '#181d2c';
      ctx.fillRect(drawX, plat.y, drawW, drawH);
      ctx.fillStyle = interior ? '#59201d' : '#334155';
      ctx.fillRect(drawX, plat.y, drawW, 12);
      ctx.fillStyle = interior ? '#b45309' : '#cbd5e1';
      ctx.fillRect(drawX, plat.y, drawW, 3);
      // Cobblestones or carved mahogany molding
      ctx.strokeStyle = interior ? '#3b1514' : '#0f172a';
      ctx.lineWidth = 2;
      for (let x = drawX; x < drawX + drawW; x += 36) {
        ctx.strokeRect(x + 2, plat.y + 14, 32, 18);
      }
    } else {
      ctx.fillStyle = interior ? '#3b1416' : '#1f293d';
      ctx.fillRect(plat.x, plat.y, plat.w, plat.h);
      ctx.fillStyle = interior ? '#d97706' : '#e2e8f0';
      ctx.fillRect(plat.x, plat.y, plat.w, 4);
      // Wrought-iron brackets
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 2;
      ctx.strokeRect(plat.x + 2, plat.y + 4, plat.w - 4, plat.h - 6);
    }
  }

  _drawBarrier(ctx, b, t) {
    ctx.save();
    const pulse = 0.65 + Math.sin(t * 6) * 0.25;
    const g = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y + b.h);
    g.addColorStop(0, `rgba(192, 132, 252, ${0.85 * pulse})`);
    g.addColorStop(0.5, `rgba(56, 232, 255, ${0.65 * pulse})`);
    g.addColorStop(1, `rgba(192, 132, 252, ${0.85 * pulse})`);
    ctx.fillStyle = g;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = '#f0abfc';
    ctx.lineWidth = 2;
    ctx.strokeRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '800 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PHASE', b.x + b.w * 0.5, b.y - 8);
    ctx.restore();
  }

  _drawLantern(ctx, l, t) {
    ctx.save();
    ctx.fillStyle = '#3f2e21';
    ctx.fillRect(l.x - 3, l.y - 54, 6, 54);
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2;
    ctx.strokeRect(l.x - 9, l.y - 72, 18, 22);

    if (l.lit) {
      const pulse = 0.85 + Math.sin(t * 7) * 0.15;
      const g = ctx.createRadialGradient(l.x, l.y - 61, 4, l.x, l.y - 61, 78);
      g.addColorStop(0, `rgba(103, 232, 249, ${0.85 * pulse})`);
      g.addColorStop(0.45, 'rgba(250, 204, 21, 0.28)');
      g.addColorStop(1, 'rgba(56, 232, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y - 61, 78, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(l.x, l.y - 61, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.fillRect(l.x - 6, l.y - 68, 12, 14);
    }
    ctx.restore();
  }

  _drawExitPortal(ctx, x, y, t) {
    const pulse = 0.75 + Math.sin(t * 5) * 0.25;
    const g = ctx.createRadialGradient(x, y - 48, 8, x, y - 48, 92);
    g.addColorStop(0, `rgba(250, 204, 21, ${0.75 * pulse})`);
    g.addColorStop(0.5, 'rgba(56, 232, 255, 0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y - 48, 92, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#eab64d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y - 62, 26, Math.PI, 0);
    ctx.lineTo(x + 26, y);
    ctx.lineTo(x - 26, y);
    ctx.closePath();
    ctx.stroke();
  }

  _drawOrb(ctx, o) {
    const py = o.y + Math.sin(o.bob) * 5;
    const col = o.violet ? '#d946ef' : '#38e8ff';
    const g = ctx.createRadialGradient(o.x, py, 2, o.x, py, 16);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(o.x, py, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawPhantom(ctx, e, t) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(e.facing, 1);
    const flash = e.hurt > 0;
    const sc = e.kind === 'baron' ? 1.3 : 1;
    ctx.scale(sc, sc);

    // Ghostly aura
    const aura = ctx.createRadialGradient(0, -34, 4, 0, -34, 36);
    aura.addColorStop(0, e.armored ? 'rgba(245, 158, 11, 0.35)' : 'rgba(192, 132, 252, 0.35)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -34, 36, 0, Math.PI * 2);
    ctx.fill();

    // Tattered Victorian phantom cloak
    ctx.fillStyle = flash ? '#ffffff' : e.kind === 'guard' ? '#450a0a' : e.kind === 'baron' ? '#581c87' : '#1e1b4b';
    ctx.beginPath();
    ctx.moveTo(-14, -48);
    ctx.lineTo(14, -48);
    ctx.lineTo(18, -4 + Math.sin(t * 6 + e.id) * 4);
    ctx.lineTo(6, -12);
    ctx.lineTo(-6, -2);
    ctx.lineTo(-18, -10);
    ctx.closePath();
    ctx.fill();

    // Armored golden shield glint if armored
    if (e.armored) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.strokeRect(-14, -44, 28, 30);
    }

    // Glowing phantom eyes
    ctx.fillStyle = flash ? '#38e8ff' : '#f43f5e';
    ctx.beginPath();
    ctx.arc(5, -42, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    if (e.hp < e.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(e.x - 18, e.y - e.h - 12, 36, 5);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(e.x - 18, e.y - e.h - 12, 36 * (e.hp / e.maxHp), 5);
    }
  }

  _drawGhostAlly(ctx, ally, t) {
    ctx.save();
    ctx.translate(ally.x, ally.y);
    const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 32);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.42, 'rgba(56, 232, 255, 0.85)');
    g.addColorStop(1, 'rgba(56, 232, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();

    // Friendly spectral hooded wraith silhouette
    ctx.fillStyle = '#a5f3fc';
    ctx.beginPath();
    ctx.arc(0, -4, 11, 0, Math.PI * 2);
    ctx.moveTo(-11, -2);
    ctx.quadraticCurveTo(0, 20 + Math.sin(t * 9) * 4, 11, -2);
    ctx.fill();
    ctx.fillStyle = '#082f49';
    ctx.beginPath();
    ctx.arc(-3.5, -5, 1.8, 0, Math.PI * 2);
    ctx.arc(3.5, -5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawScrooge(ctx, p, t) {
    // Flowing Crimson Scarf Trail
    if (p.scarfTrail.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.scarfTrail[0].x, p.scarfTrail[0].y);
      for (let i = 1; i < p.scarfTrail.length; i++) {
        ctx.lineTo(p.scarfTrail[i].x, p.scarfTrail[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.phaseTimer > 0) {
      window.GamesParkGraphics?.drawGlow(ctx, 0, -32, 34, '#38e8ff', 0.45);
      ctx.globalAlpha = 0.62;
    } else if (p.invuln > 0 && Math.floor(t * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }
    ctx.scale(p.facing, 1);

    // Legs
    const stride = p.grounded ? Math.sin(p.runCycle) * 8 : 5;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-3, -18);
    ctx.lineTo(-4 + stride, -2);
    ctx.moveTo(3, -18);
    ctx.lineTo(4 - stride, -2);
    ctx.stroke();

    // Signature Bright Cyan-Teal Victorian Overcoat (from videoB!)
    ctx.fillStyle = '#0891b2';
    ctx.beginPath();
    ctx.moveTo(-8, -42);
    ctx.lineTo(9, -42);
    ctx.lineTo(13, -14);
    ctx.lineTo(-12, -14);
    ctx.closePath();
    ctx.fill();

    // Crimson Scarf collar
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-9, -44, 18, 6);

    // Head & White Sideburns
    ctx.fillStyle = '#fde6d2';
    ctx.beginPath();
    ctx.arc(1, -50, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-7, -52, 5, 6);

    // Iconic Tall Black Top Hat
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-11, -58, 22, 4);
    ctx.fillRect(-7.5, -74, 15, 16);
    ctx.fillStyle = '#eab64d';
    ctx.fillRect(-7.5, -61, 15, 3);

    // Brass Cane Slash Arc
    if (p.caneTimer > 0) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(10, -34, 46, -1.1, 0.95);
      ctx.stroke();
      ctx.strokeStyle = '#38e8ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(10, -34, 52, -0.9, 0.85);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#eab64d';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(6, -28);
      ctx.lineTo(24, -18);
      ctx.stroke();
    }

    ctx.restore();
  }
}
