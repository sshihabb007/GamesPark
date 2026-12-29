// NyxQuest: Wings of Sun — Sun-Drenched Ancient Greek Desert Ruins Renderer

export class SolarRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.viewW = 960;
    this.viewH = 540;
    this.scale = 1;
    this.worldOffsetY = 0;
    this.lastCamX = 0;
    this._hasResized = false;
    this._gfxUnsub = null;
    this._gfxWaitBound = false;
    this._bindGraphics();
  }

  _bindGraphics() {
    if (this._gfxUnsub) return;
    const gfx = typeof window !== 'undefined' ? window.GamesParkGraphics : null;
    if (gfx && typeof gfx.onChange === 'function') {
      this._gfxUnsub = gfx.onChange(() => this.resize());
      if (this._hasResized) this.resize();
      return;
    }
    if (!this._gfxWaitBound && typeof window !== 'undefined') {
      this._gfxWaitBound = true;
      const retry = () => this._bindGraphics();
      window.addEventListener('DOMContentLoaded', retry, { once: true });
      window.addEventListener('load', retry, { once: true });
    }
  }

  resize() {
    this._hasResized = true;
    const gp = window.GamesParkLandscape;
    const size = gp && typeof gp.getStageSize === 'function'
      ? gp.getStageSize(this.canvas)
      : (() => {
          const rect = this.canvas.getBoundingClientRect();
          return {
            width: this.canvas.clientWidth || rect.width || window.innerWidth,
            height: this.canvas.clientHeight || rect.height || window.innerHeight,
          };
        })();
    const dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(320, Math.floor(size.width || window.innerWidth || 960));
    const h = Math.max(240, Math.floor(size.height || window.innerHeight || 540));
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.viewW = w;
    this.viewH = h;
  }

  screenToWorld(clientX, clientY) {
    const gp = window.GamesParkLandscape;
    let sx;
    let sy;
    if (gp && typeof gp.mapPointer === 'function') {
      const pt = gp.mapPointer(this.canvas, clientX, clientY);
      sx = pt.x;
      sy = pt.y;
    } else {
      const rect = this.canvas.getBoundingClientRect();
      sx = clientX - rect.left;
      sy = clientY - rect.top;
    }
    return {
      x: sx / this.scale + this.lastCamX,
      y: (sy - this.worldOffsetY) / this.scale,
    };
  }

  _getSafeInsets() {
    const gp = typeof window !== 'undefined' ? window.GamesParkLandscape : null;
    if (gp && typeof gp.getSafePlayInsets === 'function') {
      return gp.getSafePlayInsets();
    }
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }

  render(S) {
    if (!this._gfxUnsub && window.GamesParkGraphics?.onChange) this._bindGraphics();
    const ctx = this.ctx;
    const W = this.viewW;
    const H = this.viewH;
    const insets = this._getSafeInsets();
    const scale = Math.max(H / 540, W / 1180);
    const camW = W / scale;
    const liftPx = insets.bottom > 0 ? Math.min(insets.bottom * 0.72, H * 0.25) : 0;
    const worldOffsetY = H - liftPx - 540 * scale;
    this.scale = scale;
    this.worldOffsetY = worldOffsetY;

    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, S.temple.skyTop);
    sky.addColorStop(0.54, S.temple.skyMid);
    sky.addColorStop(1, S.temple.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    const sx = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0;
    const sy = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0;
    ctx.translate(sx, worldOffsetY + sy);
    ctx.scale(scale, scale);

    const leftLead = insets.left > 0
      ? Math.max(0, Math.round((insets.left + 32) / scale - 115))
      : 0;
    const camX = Math.max(-leftLead, Math.min(Math.max(0, S.temple.width - camW), S.player.x - camW * 0.34));
    this.lastCamX = camX;

    this._drawSunAndColumns(ctx, Math.max(0, camX), camW, S.elapsed);

    ctx.save();
    ctx.translate(-camX, 0);

    const bottomWorldY = Math.ceil((H - worldOffsetY) / scale) + 48;
    const sandDepth = Math.max(80, bottomWorldY - 492);
    this._drawScorchingSand(ctx, camX, camW, S.elapsed, sandDepth);

    // Rising Desert Updraft Thermals
    for (const th of S.temple.thermals) {
      this._drawThermal(ctx, th, S.elapsed);
    }

    // Ancient Sandstone Ruin Blocks
    for (const blk of S.temple.blocks) {
      if (blk.x + blk.w < camX - 60 || blk.x > camX + camW + 60) continue;
      this._drawSandstoneBlock(ctx, blk);
    }

    // Zeus Telekinetic Marble Columns
    for (const m of S.marbles) {
      this._drawMarbleColumn(ctx, m, S.elapsed, S.draggedMarbleId === m.id);
    }

    // Zeus Telekinesis Lightning Tether
    if (S.zeusBeamTimer > 0 && S.zeusTarget) {
      this._drawZeusBeam(ctx, S.player.x, S.player.y - 44, S.zeusTarget.x, S.zeusTarget.y, S.elapsed);
    }

    // Sun Temple Goal Shrine
    this._drawSunShrine(ctx, S.temple.width - 135, 368, S.elapsed);

    // Solar Relics
    for (const r of S.relics) {
      if (r.collected) continue;
      this._drawRelic(ctx, r);
    }

    // Harpies
    for (const h of S.harpies) {
      if (h.dead || h.x < camX - 90 || h.x > camX + camW + 90) continue;
      this._drawHarpy(ctx, h);
    }

    // Winged Nyx Heroine
    this._drawNyx(ctx, S.player, S.elapsed);

    // Solar Fireballs
    for (const fb of S.fireballs) {
      const g = ctx.createRadialGradient(fb.x, fb.y, 2, fb.x, fb.y, fb.r * 2);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.45, '#fde047');
      g.addColorStop(0.8, '#f97316');
      g.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fb.x, fb.y, fb.r * 2, 0, Math.PI * 2);
      ctx.fill();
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

    // Float texts
    ctx.font = '800 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    for (const ft of S.floatTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = '#241405';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
    ctx.restore();

    window.GamesParkGraphics?.drawCinematicGrade(ctx, W, H, 'warm-rain');
  }

  _drawSunAndColumns(ctx, camX, camW, t) {
    // Glowing Helios Sun Disk
    const sunX = camW * 0.78 - camX * 0.03;
    const sunG = ctx.createRadialGradient(sunX, 110, 18, sunX, 110, 210);
    sunG.addColorStop(0, 'rgba(255, 251, 224, 0.95)');
    sunG.addColorStop(0.35, 'rgba(253, 224, 71, 0.42)');
    sunG.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = sunG;
    ctx.beginPath();
    ctx.arc(sunX, 110, 210, 0, Math.PI * 2);
    ctx.fill();

    // Soft sunlit desert clouds
    ctx.fillStyle = 'rgba(255, 250, 220, 0.25)';
    const cOff = -(camX * 0.1) % 440;
    for (let x = cOff - 440; x < camW + 440; x += 440) {
      ctx.beginPath();
      ctx.ellipse(x + 140, 118, 120, 32, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 310, 152, 95, 24, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Colossal Terracotta Greek Temple Colonnades (directly from frame_6_42.png!)
    const pOff = -(camX * 0.36) % 540;
    for (let x = pOff - 540; x < camW + 540; x += 540) {
      // Diagonal volumetric sunbeams between columns
      ctx.fillStyle = `rgba(254, 249, 195, ${0.14 + Math.sin(t * 1.4 + x) * 0.03})`;
      ctx.beginPath();
      ctx.moveTo(x + 150, 0);
      ctx.lineTo(x + 250, 0);
      ctx.lineTo(x + 110, 520);
      ctx.lineTo(x + 10, 520);
      ctx.closePath();
      ctx.fill();

      // Entablature roof slab
      ctx.fillStyle = '#3b1c0e';
      ctx.fillRect(x + 120, 74, 270, 34);
      ctx.fillStyle = '#7c2d12';
      ctx.fillRect(x + 128, 108, 254, 12);
      // Doric Columns
      for (let i = 0; i < 3; i++) {
        const cx = x + 152 + i * 92;
        const grad = ctx.createLinearGradient(cx, 0, cx + 36, 0);
        grad.addColorStop(0, '#5a2310');
        grad.addColorStop(0.65, '#9a4320');
        grad.addColorStop(1, '#d97706');
        ctx.fillStyle = grad;
        ctx.fillRect(cx, 120, 36, 380);
        // Capital
        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(cx - 7, 118, 50, 14);
      }
    }
  }

  _drawScorchingSand(ctx, camX, camW, t, sandDepth = 80) {
    const sandGrad = ctx.createLinearGradient(0, 488, 0, 492 + Math.max(80, sandDepth));
    sandGrad.addColorStop(0, '#fde047');
    sandGrad.addColorStop(0.2, '#f59e0b');
    sandGrad.addColorStop(0.65, '#b45309');
    sandGrad.addColorStop(1, '#78350f');
    ctx.fillStyle = sandGrad;
    ctx.fillRect(camX - 60, 492, camW + 120, Math.max(80, sandDepth));

    // Rippling molten heat-glint wave on top of scorching sand
    ctx.strokeStyle = 'rgba(255, 251, 235, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = camX - 40; x < camX + camW + 60; x += 26) {
      const wy = 492 + Math.sin(t * 6 + x * 0.05) * 3;
      if (x === camX - 40) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  _drawThermal(ctx, th, t) {
    ctx.save();
    const grad = ctx.createLinearGradient(0, th.topY, 0, 492);
    grad.addColorStop(0, 'rgba(255, 251, 235, 0)');
    grad.addColorStop(0.5, 'rgba(254, 240, 138, 0.24)');
    grad.addColorStop(1, 'rgba(251, 191, 36, 0.42)');
    ctx.fillStyle = grad;
    ctx.fillRect(th.x, th.topY, th.w, 492 - th.topY);

    // Rising swirling wind ribbons
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 4; i++) {
      const progress = ((t * 0.85 + i * 0.25) % 1);
      const y = 486 - progress * (486 - th.topY);
      const wx = th.x + th.w * (0.2 + i * 0.2) + Math.sin(progress * 10 + i) * 10;
      ctx.globalAlpha = Math.sin(progress * Math.PI);
      ctx.beginPath();
      ctx.moveTo(wx, y + 26);
      ctx.quadraticCurveTo(wx + 12, y + 12, wx - 4, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawSandstoneBlock(ctx, blk) {
    // Rich golden-ochre sandstone blocks with bevel highlights (like frame_6_42.png!)
    ctx.fillStyle = '#5e440d';
    ctx.fillRect(blk.x, blk.y, blk.w, blk.h);
    ctx.fillStyle = '#926715';
    ctx.fillRect(blk.x, blk.y, blk.w, 16);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(blk.x, blk.y, blk.w, 4);

    // Masonry stone joints
    ctx.strokeStyle = '#3d2a07';
    ctx.lineWidth = 2.5;
    for (let bx = blk.x; bx < blk.x + blk.w; bx += 68) {
      const bw = Math.min(68, blk.x + blk.w - bx);
      ctx.strokeRect(bx, blk.y + 4, bw, 58);
      ctx.strokeRect(bx, blk.y + 62, bw, 58);
    }
  }

  _drawMarbleColumn(ctx, m, t, isDragged) {
    ctx.save();
    const pulse = 0.7 + Math.sin(t * 5 + m.id) * 0.3;
    window.GamesParkGraphics?.drawGlow(
      ctx,
      m.x + m.w * 0.5,
      m.y + m.h * 0.5,
      Math.max(m.w, m.h) * (isDragged ? 0.95 : 0.72),
      isDragged ? '#38bdf8' : '#7dd3fc',
      isDragged ? 0.52 : 0.32 * pulse
    );

    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(m.x, m.y, m.w, m.h);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(m.x, m.y, m.w, 10);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = isDragged ? 'rgba(56, 189, 248, 0.55)' : `rgba(125, 211, 252, ${0.32 * pulse})`;
    ctx.lineWidth = isDragged ? 7 : 5;
    ctx.strokeRect(m.x, m.y, m.w, m.h);
    ctx.restore();
    ctx.strokeStyle = isDragged ? '#38bdf8' : '#0284c7';
    ctx.lineWidth = 3;
    ctx.strokeRect(m.x + 1.5, m.y + 1.5, m.w - 3, m.h - 3);

    // Greek meander/Zeus lightning glyph in center
    ctx.fillStyle = '#0284c7';
    ctx.font = '900 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚡ ZEUS', m.x + m.w * 0.5, m.y + m.h * 0.62);
    ctx.restore();
  }

  _drawZeusBeam(ctx, x1, y1, x2, y2, t) {
    ctx.save();
    const mx = (x1 + x2) * 0.5 + Math.sin(t * 32) * 14;
    const my = (y1 + y2) * 0.5 - 24;
    window.GamesParkGraphics?.drawGlow(ctx, x2, y2, 26, '#38bdf8', 0.5);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.stroke();
    ctx.strokeStyle = '#f0f9ff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  _drawSunShrine(ctx, x, y, t) {
    const pulse = 0.8 + Math.sin(t * 4) * 0.2;
    const g = ctx.createRadialGradient(x, y - 55, 8, x, y - 55, 95);
    g.addColorStop(0, `rgba(255, 251, 235, ${0.85 * pulse})`);
    g.addColorStop(0.5, 'rgba(251, 191, 36, 0.3)');
    g.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y - 55, 95, 0, Math.PI * 2);
    ctx.fill();

    // Marble temple portal
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(x - 34, y - 82, 12, 82);
    ctx.fillRect(x + 22, y - 82, 12, 82);
    ctx.beginPath();
    ctx.moveTo(x - 44, y - 82);
    ctx.lineTo(x, y - 114);
    ctx.lineTo(x + 44, y - 82);
    ctx.closePath();
    ctx.fill();
  }

  _drawRelic(ctx, r) {
    const py = r.y + Math.sin(r.bob) * 5;
    const g = ctx.createRadialGradient(r.x, py, 2, r.x, py, 16);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#fde047');
    g.addColorStop(1, 'rgba(250,204,21,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(r.x, py, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawHarpy(ctx, h) {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.scale(h.facing, 1);
    const flap = Math.sin(h.anim) * 18;
    const flash = h.hurt > 0;

    // Dark bronze feathered wings
    ctx.fillStyle = flash ? '#ffffff' : '#451a03';
    ctx.beginPath();
    ctx.moveTo(-4, -4);
    ctx.quadraticCurveTo(-24, -26 + flap, -34, -4 + flap);
    ctx.quadraticCurveTo(-18, 6, -4, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(4, -4);
    ctx.quadraticCurveTo(22, -26 - flap, 32, -4 - flap);
    ctx.quadraticCurveTo(16, 6, 4, 4);
    ctx.fill();

    // Body & fiery eye
    ctx.fillStyle = flash ? '#fde047' : '#7c2d12';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(6, -5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawNyx(ctx, p, t) {
    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.invuln > 0 && Math.floor(t * 16) % 2 === 0) ctx.globalAlpha = 0.45;
    ctx.scale(p.facing, 1);

    // Feathered White Wings (spread wide when gliding or flapping!)
    const wingSpread = p.gliding ? 1.25 : p.wingAnim > 0 ? 0.8 + p.wingAnim * 0.6 : 0.48;
    const wingDrop = p.wingAnim > 0 ? Math.sin(p.wingAnim * Math.PI) * 18 : p.gliding ? -12 : 6;
    ctx.save();
    ctx.translate(-5, -34);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-26 * wingSpread, -26 + wingDrop, -36 * wingSpread, -2 + wingDrop);
    ctx.quadraticCurveTo(-18 * wingSpread, 12, 0, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Legs
    const stride = p.grounded ? Math.sin(p.runCycle) * 7 : 4;
    ctx.strokeStyle = '#fde6d2';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-3, -16);
    ctx.lineTo(-4 + stride, -2);
    ctx.moveTo(3, -16);
    ctx.lineTo(4 - stride, -2);
    ctx.stroke();

    // White Ancient Greek Tunic & Golden Sash
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-7, -38);
    ctx.lineTo(8, -38);
    ctx.lineTo(11, -13);
    ctx.lineTo(-11, -13);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-8, -26, 16, 4);

    // Head & Golden Hair
    ctx.fillStyle = '#fde6d2';
    ctx.beginPath();
    ctx.arc(1, -45, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.arc(-2, -47, 7.5, Math.PI * 0.65, Math.PI * 1.9);
    ctx.fill();

    ctx.restore();
  }
}
