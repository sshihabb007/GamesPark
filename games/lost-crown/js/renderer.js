// Lost Crown: Sands of Time — High-Graphics 2D Persian Citadel Canvas Renderer

export class CitadelRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.viewW = 960;
    this.viewH = 540;
    this.dpr = 1;
    this._hasResized = false;
    this._gfxUnsub = null;
    this._gfxWaitBound = false;
    // Ambient floating desert dust motes
    this.motes = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 197) % 1400,
      y: (i * 113) % 640,
      r: 1.2 + (i % 3) * 0.9,
      sp: 12 + (i % 5) * 6,
      phase: i * 0.7,
    }));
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

  resize(width = this.viewW, height = this.viewH) {
    this._hasResized = true;
    const w = Math.max(320, Math.round(width));
    const h = Math.max(240, Math.round(height));
    this.dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(2, window.devicePixelRatio || 1);
    this.viewW = w;
    this.viewH = h;
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
  }

  render(S) {
    if (!this._gfxUnsub && window.GamesParkGraphics?.onChange) this._bindGraphics();
    const ctx = this.ctx;
    const L = S.layout;
    const pal = L.def.palette;
    const w = this.viewW;
    const h = this.viewH;

    // Fit 640px world height cleanly across desktop, tablet & mobile viewports
    const scale = Math.max(0.58, Math.min(1.38, h / 640));
    const worldViewW = w / scale;
    const worldViewH = h / scale;

    const insets =
      typeof window !== 'undefined' &&
      window.GamesParkLandscape &&
      typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
        ? window.GamesParkLandscape.getSafePlayInsets()
        : { top: 0, bottom: 0, left: 0, right: 0 };
    const leftLead = insets.left > 0 ? Math.min(worldViewW * 0.2, (insets.left * 0.85) / scale) : 0;
    const bottomLift = insets.bottom > 0 ? (insets.bottom * 0.72) / scale : 0;

    // Smooth camera tracking
    const targetCamX = S.player.x + S.player.w / 2 - worldViewW * 0.36;
    const minCamX = -leftLead;
    const maxCamX = Math.max(0, L.def.width - worldViewW);
    const clampedCamX = Math.max(minCamX, Math.min(maxCamX, targetCamX));
    S.cameraX += (clampedCamX - S.cameraX) * 0.14;
    if (S.elapsed < 0.08) S.cameraX = clampedCamX;

    const camY = Math.max(0, L.def.height - worldViewH) + bottomLift;
    const viewBottom = camY + worldViewH + 80;
    const shakeX = S.shake > 0 ? (Math.random() - 0.5) * S.shake * 1.4 : 0;
    const shakeY = S.shake > 0 ? (Math.random() - 0.5) * S.shake * 1.4 : 0;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1. Sunlit Persian Sky Gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, pal.skyTop);
    sky.addColorStop(0.52, pal.skyMid);
    sky.addColorStop(1, pal.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Warm desert sun glow behind arches
    const sunX = w * 0.72 - (S.cameraX * 0.04) % (w * 0.35);
    const sunY = h * 0.28;
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, h * 0.48);
    sunGrad.addColorStop(0, 'rgba(255, 240, 188, 0.55)');
    sunGrad.addColorStop(0.35, 'rgba(244, 178, 86, 0.24)');
    sunGrad.addColorStop(1, 'rgba(244, 178, 86, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, w, h);

    // World Space Transform
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-Math.round(S.cameraX - shakeX), -Math.round(camY - shakeY));

    // 2. Parallax Layer 1: Distant Persian Domes & Colonnade Silhouettes
    this._drawFarSilhouettes(ctx, S, worldViewW, pal, viewBottom);

    // 3. Parallax Layer 2: Sunlit Sandstone Temple Hall Masonry & Pointed Arches
    this._drawTempleBackdrop(ctx, S, worldViewW, pal, viewBottom);

    // 4. Hanging Persian Tapestries
    this._drawTapestries(ctx, S);

    // 5. Volumetric Diagonal Sunbeams
    this._drawSunbeams(ctx, S, worldViewW, pal);

    // 6. Stage Portal / Goal Gate (Stages 1 & 2)
    if (!L.def.isBoss) {
      this._drawPortalGate(ctx, L.def.goalX, L.groundY, S.elapsed);
    }

    // 7. Wak-Wak Shrines
    for (const sh of L.shrines) {
      this._drawShrine(ctx, sh, S.elapsed);
    }

    // 8. Solids (Sandstone Floors, Walls, Carved Pillars)
    for (const s of L.solids) {
      if (s.x + s.w < S.cameraX - 80 || s.x > S.cameraX + worldViewW + 80) continue;
      this._drawSandstoneBlock(ctx, s, pal, S.cameraX, viewBottom);
    }

    // 9. Cyan-Trimmed Scaffold Ledges
    for (const lg of L.ledges) {
      if (lg.x + lg.w < S.cameraX - 80 || lg.x > S.cameraX + worldViewW + 80) continue;
      this._drawScaffoldLedge(ctx, lg, pal);
    }

    // 10. Crumbling Stone Traps
    for (const c of L.crumblers) {
      this._drawCrumbler(ctx, c, S.elapsed, pal);
    }

    // 11. Bronze Spikes & Spinning Saws
    for (const sp of L.spikes) this._drawSpikes(ctx, sp);
    for (const saw of L.saws) this._drawSaw(ctx, saw, S.elapsed);

    // 12. Dash Afterimages
    for (const ghost of S.afterimages) {
      const a = (ghost.life / ghost.maxLife) * 0.55;
      ctx.save();
      ctx.globalAlpha = a;
      this._drawHeroRig(ctx, { ...S.player, x: ghost.x, y: ghost.y, facing: ghost.facing, scarf: [] }, S.elapsed, true);
      ctx.restore();
    }

    // 13. Enemies & Boss
    for (const e of L.enemies) {
      if (e.hp <= 0) continue;
      this._drawEnemy(ctx, e, S.elapsed);
    }

    // 14. Hero (Sargon-inspired Dual-Scimitar Acrobat)
    this._drawHeroRig(ctx, S.player, S.elapsed, false);

    // 15. Glowing Cyan Scimitar Slash Arcs
    for (const sl of S.slashes) {
      this._drawSlashArc(ctx, sl);
    }

    // 16. Projectiles (Arrows, Athra Waves, Boss Shockwaves)
    for (const pr of S.projectiles) {
      this._drawProjectile(ctx, pr, S.elapsed);
    }

    // 17. Combat & Sand Particles
    for (const pt of S.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 18. Floating Combat Popups (PARRY! / Damage / Stage Clear)
    for (const pop of S.popups) {
      const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = pop.big ? '900 22px "Segoe UI", sans-serif' : '800 15px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(20, 10, 4, 0.85)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    ctx.restore(); // End world space

    // 19. Ambient Floating Sunlit Sand Motes (Screen Space)
    ctx.save();
    for (const m of this.motes) {
      const mx = ((m.x - S.cameraX * 0.25 + S.elapsed * m.sp) % (w + 40) + (w + 40)) % (w + 40) - 20;
      const my = ((m.y + Math.sin(S.elapsed * 1.3 + m.phase) * 18) % h + h) % h;
      ctx.fillStyle = 'rgba(255, 228, 168, 0.36)';
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 20. Parry / Damage Screen Flash & Warm Cinematic Vignette
    if (S.flashAlpha > 0) {
      ctx.fillStyle = S.flashColor;
      ctx.globalAlpha = S.flashAlpha;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    window.GamesParkGraphics?.drawCinematicGrade(ctx, w, h, 'warm-rain');

    ctx.restore();
  }

  _drawFarSilhouettes(ctx, S, worldViewW, pal, viewBottom = 640) {
    const start = Math.floor((S.cameraX * 0.25) / 280) * 280 - 280;
    const end = S.cameraX * 0.25 + worldViewW + 320;
    const baseLine = Math.max(560, viewBottom);
    ctx.save();
    ctx.translate(S.cameraX * 0.75, 0);
    ctx.fillStyle = 'rgba(54, 27, 15, 0.48)';
    for (let x = start; x < end; x += 280) {
      // Persian palace dome & flanking minarets
      ctx.beginPath();
      ctx.moveTo(x + 20, baseLine);
      ctx.lineTo(x + 20, 290);
      ctx.quadraticCurveTo(x + 110, 175, x + 200, 290);
      ctx.lineTo(x + 200, baseLine);
      ctx.closePath();
      ctx.fill();
      // Spire tip
      ctx.fillRect(x + 107, 198, 6, 36);
      // Minaret tower
      ctx.fillRect(x + 225, 220, 28, baseLine - 220);
      ctx.beginPath();
      ctx.moveTo(x + 220, 222);
      ctx.lineTo(x + 239, 178);
      ctx.lineTo(x + 258, 222);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawTempleBackdrop(ctx, S, worldViewW, pal, viewBottom = 640) {
    const span = 260;
    const first = Math.floor((S.cameraX * 0.65) / span) * span - span;
    const last = S.cameraX * 0.65 + worldViewW + span * 2;
    const pierBottom = Math.max(540, viewBottom);

    ctx.save();
    ctx.translate(S.cameraX * 0.35, 0);
    for (let x = first; x < last; x += span) {
      // Back wall stone piers framing sunlit pointed Persian archways
      ctx.fillStyle = pal.stoneDark;
      ctx.fillRect(x, 60, 56, pierBottom - 60);
      ctx.fillRect(x, 54, span, 74);

      // Decorative stepped cornice & turquoise frieze band
      ctx.fillStyle = pal.stoneMid;
      ctx.fillRect(x + 6, 72, span - 12, 24);
      ctx.fillStyle = pal.trim;
      ctx.globalAlpha = 0.55;
      ctx.fillRect(x, 102, span, 6);
      ctx.globalAlpha = 1;

      // Pointed Arch Opening with carved sandstone rim
      ctx.strokeStyle = pal.stoneLight;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(x + 56, pierBottom);
      ctx.lineTo(x + 56, 250);
      ctx.quadraticCurveTo(x + 56, 150, x + 56 + (span - 56) * 0.5, 130);
      ctx.quadraticCurveTo(x + span, 150, x + span, 250);
      ctx.lineTo(x + span, pierBottom);
      ctx.stroke();

      // Subtle carved diamond relief & flickering Persian wall brazier on stone pier
      ctx.fillStyle = 'rgba(235, 175, 102, 0.16)';
      for (let ry = 180; ry < 440; ry += 64) {
        ctx.beginPath();
        ctx.moveTo(x + 28, ry);
        ctx.lineTo(x + 42, ry + 18);
        ctx.lineTo(x + 28, ry + 36);
        ctx.lineTo(x + 14, ry + 18);
        ctx.closePath();
        ctx.fill();
      }
      // Wall torch sconce & flickering flame
      const ty = 266;
      const flick = Math.sin(S.elapsed * 14 + x * 0.05) * 2.5;
      ctx.fillStyle = '#2f1a0d';
      ctx.fillRect(x + 22, ty, 12, 16);
      const tGrad = ctx.createRadialGradient(x + 28, ty - 8, 2, x + 28, ty - 8, 42);
      tGrad.addColorStop(0, 'rgba(255, 232, 145, 0.72)');
      tGrad.addColorStop(0.4, 'rgba(255, 138, 42, 0.25)');
      tGrad.addColorStop(1, 'rgba(255, 110, 20, 0)');
      ctx.fillStyle = tGrad;
      ctx.beginPath();
      ctx.arc(x + 28, ty - 8, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff9832';
      ctx.beginPath();
      ctx.moveTo(x + 22, ty);
      ctx.quadraticCurveTo(x + 28 + flick, ty - 22, x + 34, ty);
      ctx.fill();
      ctx.fillStyle = '#fff5b8';
      ctx.beginPath();
      ctx.moveTo(x + 25, ty);
      ctx.quadraticCurveTo(x + 28 + flick * 0.5, ty - 13, x + 31, ty);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawTapestries(ctx, S) {
    for (const t of S.layout.tapestries) {
      const sway = Math.sin(S.elapsed * 2.1 + t.x * 0.02) * 5;
      ctx.save();
      ctx.fillStyle = '#3d2212';
      ctx.fillRect(t.x - 5, t.y - 6, t.w + 10, 8);
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(t.x + t.w, t.y);
      ctx.lineTo(t.x + t.w + sway, t.y + t.h - 18);
      ctx.lineTo(t.x + t.w * 0.5 + sway * 1.1, t.y + t.h);
      ctx.lineTo(t.x + sway, t.y + t.h - 18);
      ctx.closePath();
      ctx.fill();
      // Gold geometric trim inside tapestry
      ctx.strokeStyle = '#f2c15a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(t.x + 8, t.y + 12);
      ctx.lineTo(t.x + t.w - 8, t.y + 12);
      ctx.lineTo(t.x + t.w - 8 + sway * 0.7, t.y + t.h - 30);
      ctx.lineTo(t.x + t.w * 0.5 + sway * 0.8, t.y + t.h - 14);
      ctx.lineTo(t.x + 8 + sway * 0.7, t.y + t.h - 30);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawSunbeams(ctx, S, worldViewW, pal) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const first = Math.floor(S.cameraX / 420) * 420;
    for (let x = first; x < S.cameraX + worldViewW + 420; x += 420) {
      const grad = ctx.createLinearGradient(x, 60, x + 180, 540);
      grad.addColorStop(0, 'rgba(255, 224, 152, 0.13)');
      grad.addColorStop(1, 'rgba(255, 224, 152, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x + 40, 60);
      ctx.lineTo(x + 150, 60);
      ctx.lineTo(x + 310, 540);
      ctx.lineTo(x + 155, 540);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawSandstoneBlock(ctx, s, pal, camX = 0, viewBottom = 680) {
    const isFloor = s.kind === 'floor';
    const drawX = isFloor && s.x <= 8 && camX < 0 ? Math.min(s.x, camX - 60) : s.x;
    const drawW = s.w + (s.x - drawX);
    const drawH = isFloor ? Math.max(s.h, viewBottom - s.y) : s.h;

    const grad = ctx.createLinearGradient(drawX, s.y, drawX, s.y + Math.min(140, drawH));
    grad.addColorStop(0, pal.stoneLight);
    grad.addColorStop(0.24, pal.stoneMid);
    grad.addColorStop(1, pal.stoneDark);
    ctx.fillStyle = grad;
    ctx.fillRect(drawX, s.y, drawW, drawH);

    // Carved block mortar seams
    ctx.strokeStyle = 'rgba(32, 16, 8, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(drawX + 1, s.y + 1, drawW - 2, drawH - 2);

    if (isFloor) {
      // Sunlit top sandstone lip + turquoise Persian mosaic inlay
      ctx.fillStyle = '#e5b16f';
      ctx.fillRect(drawX, s.y, drawW, 8);
      ctx.fillStyle = pal.trim;
      ctx.fillRect(drawX, s.y + 8, drawW, 5);
      // Masonry vertical joints
      for (let bx = drawX + 48; bx < drawX + drawW; bx += 64) {
        ctx.beginPath();
        ctx.moveTo(bx, s.y + 14);
        ctx.lineTo(bx, s.y + 52);
        ctx.stroke();
      }
    } else if (s.kind === 'pillar') {
      // Stepped Persian pillar capital & grip runes indicating wall-jumpable surface
      ctx.fillStyle = '#e3ae6c';
      ctx.fillRect(s.x - 6, s.y, s.w + 12, 14);
      ctx.fillStyle = pal.trim;
      ctx.fillRect(s.x + 3, s.y + 18, 4, s.h - 32);
      ctx.fillRect(s.x + s.w - 7, s.y + 18, 4, s.h - 32);
    }
  }

  _drawScaffoldLedge(ctx, lg, pal) {
    // Iconic cyan-accented wooden/stone scaffold beam from videoA 0:00-0:08
    ctx.fillStyle = '#4e2f1d';
    ctx.fillRect(lg.x, lg.y + 6, lg.w, lg.h - 4);
    ctx.fillStyle = '#d39755';
    ctx.fillRect(lg.x, lg.y, lg.w, 7);
    ctx.fillStyle = pal.trim;
    ctx.fillRect(lg.x, lg.y + 6, lg.w, 4);
    // Support brackets underneath
    ctx.fillStyle = '#331c10';
    for (let bx = lg.x + 20; bx < lg.x + lg.w - 16; bx += 54) {
      ctx.fillRect(bx, lg.y + lg.h, 8, 12);
    }
  }

  _drawCrumbler(ctx, c, elapsed, pal) {
    if (c.state === 'broken') {
      // Faint glowing ghost outline showing where stone will reform
      ctx.save();
      ctx.strokeStyle = 'rgba(73, 243, 255, 0.28)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.strokeRect(c.x + 2, c.y + 2, c.w - 4, c.h - 4);
      ctx.restore();
      return;
    }
    const jitterX = c.state === 'shaking' ? Math.sin(elapsed * 64) * 3.5 : 0;
    const jitterY = c.state === 'shaking' ? Math.cos(elapsed * 52) * 2 : 0;
    ctx.save();
    ctx.translate(jitterX, jitterY);
    ctx.fillStyle = c.state === 'shaking' ? '#b56c3a' : '#8a552f';
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.fillStyle = '#e8b97c';
    ctx.fillRect(c.x, c.y, c.w, 5);
    // Jagged cracks
    ctx.strokeStyle = '#291208';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(c.x + c.w * 0.3, c.y);
    ctx.lineTo(c.x + c.w * 0.36, c.y + 12);
    ctx.lineTo(c.x + c.w * 0.28, c.y + c.h);
    ctx.moveTo(c.x + c.w * 0.68, c.y);
    ctx.lineTo(c.x + c.w * 0.62, c.y + 14);
    ctx.lineTo(c.x + c.w * 0.72, c.y + c.h);
    ctx.stroke();
    ctx.restore();
  }

  _drawSpikes(ctx, sp) {
    const toothW = 14;
    ctx.fillStyle = '#b9894b';
    ctx.strokeStyle = '#2c1709';
    ctx.lineWidth = 1.5;
    for (let x = sp.x; x < sp.x + sp.w - 4; x += toothW) {
      ctx.beginPath();
      ctx.moveTo(x, sp.y + sp.h);
      ctx.lineTo(x + toothW * 0.5, sp.y);
      ctx.lineTo(x + toothW, sp.y + sp.h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  _drawSaw(ctx, saw, elapsed) {
    ctx.save();
    ctx.translate(saw.x, saw.y);
    ctx.rotate(elapsed * 8);
    ctx.fillStyle = '#c89b5a';
    ctx.strokeStyle = '#291509';
    ctx.lineWidth = 2;
    const teeth = 10;
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const ang = (i * Math.PI) / teeth;
      const r = i % 2 === 0 ? saw.r : saw.r * 0.68;
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ff6b35';
    ctx.beginPath();
    ctx.arc(0, 0, saw.r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawShrine(ctx, sh, elapsed) {
    ctx.save();
    const glow = sh.used ? 0.25 : 0.75 + Math.sin(elapsed * 4) * 0.2;
    // Golden Wak-Wak sapling tree
    ctx.strokeStyle = '#6c4223';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(sh.x, sh.y);
    ctx.quadraticCurveTo(sh.x - 4, sh.y - 34, sh.x + 2, sh.y - 68);
    ctx.stroke();
    // Glowing canopy
    const grad = ctx.createRadialGradient(sh.x, sh.y - 72, 6, sh.x, sh.y - 72, 42);
    grad.addColorStop(0, `rgba(255, 240, 155, ${glow})`);
    grad.addColorStop(0.55, `rgba(73, 243, 255, ${glow * 0.55})`);
    grad.addColorStop(1, 'rgba(73, 243, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sh.x, sh.y - 72, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawPortalGate(ctx, x, groundY, elapsed) {
    ctx.save();
    // Ornate Persian Golden-Cyan Portal Arch
    ctx.fillStyle = '#472816';
    ctx.fillRect(x - 36, groundY - 122, 72, 122);
    const swirl = ctx.createRadialGradient(x, groundY - 62, 6, x, groundY - 62, 44);
    swirl.addColorStop(0, '#ffffff');
    swirl.addColorStop(0.45, '#4ef3ff');
    swirl.addColorStop(0.85, '#0b6d96');
    swirl.addColorStop(1, 'rgba(11, 109, 150, 0)');
    ctx.fillStyle = swirl;
    ctx.beginPath();
    ctx.ellipse(x, groundY - 60, 24 + Math.sin(elapsed * 5) * 3, 50, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f5be4f';
    ctx.lineWidth = 4;
    ctx.strokeRect(x - 34, groundY - 120, 68, 120);
    ctx.restore();
  }

  _drawHeroRig(ctx, p, elapsed, isGhost) {
    ctx.save();
    const cx = p.x + p.w / 2;
    const footY = p.y + p.h;

    if (!isGhost && p.invuln > 0 && Math.floor(elapsed * 20) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    // Dynamic tapered flowing cyan Persian scarf behind hero
    if (!isGhost && p.scarf && p.scarf.length > 1) {
      for (let i = 0; i < p.scarf.length - 1; i++) {
        const wSeg = Math.max(1.8, 7.5 - i * 0.85);
        ctx.strokeStyle = i % 2 === 0 ? '#32dbff' : '#189ec8';
        ctx.lineWidth = wSeg;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.scarf[i].x, p.scarf[i].y);
        ctx.lineTo(p.scarf[i + 1].x, p.scarf[i + 1].y);
        ctx.stroke();
      }
    }

    // Ground shadow
    if (!isGhost && p.onGround) {
      ctx.fillStyle = 'rgba(18, 9, 4, 0.42)';
      ctx.beginPath();
      ctx.ellipse(cx, footY, 24, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(cx, footY);
    ctx.scale(p.facing, p.crouching ? 0.76 : 1);

    // Parry golden-cyan shield aura
    if (!isGhost && (p.parryTimer > 0 || p.parrySuccessTimer > 0)) {
      const parryGlow = p.parrySuccessTimer > 0 ? '#ffc400' : '#35efff';
      window.GamesParkGraphics?.drawGlow(ctx, 26, -36, 44, parryGlow, p.parrySuccessTimer > 0 ? 0.52 : 0.36);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = p.parrySuccessTimer > 0 ? 'rgba(255, 196, 0, 0.36)' : 'rgba(53, 239, 255, 0.32)';
      ctx.lineWidth = p.parrySuccessTimer > 0 ? 13 : 9;
      ctx.beginPath();
      ctx.arc(8, -36, 36, -1.25, 1.25);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = p.parrySuccessTimer > 0 ? '#ffe478' : '#58f5ff';
      ctx.lineWidth = p.parrySuccessTimer > 0 ? 5.5 : 3.2;
      ctx.beginPath();
      ctx.arc(8, -36, 36, -1.25, 1.25);
      ctx.stroke();
    }

    const running = p.onGround && Math.abs(p.vx) > 25;
    const stride = running ? Math.sin(elapsed * 16) : 0;
    const bob = running ? Math.abs(Math.cos(elapsed * 16)) * 3.5 : Math.sin(elapsed * 4) * 1.4;
    const lean = p.dashTimer > 0 ? 0.36 : running ? 0.18 : 0.08;
    ctx.translate(0, -bob);
    ctx.rotate(lean);

    const tunic = isGhost ? '#55f3ff' : '#f4ebdc';
    const pants = isGhost ? '#1696b8' : '#1e3046';
    const skin = isGhost ? '#7ef8ff' : '#bf7c4c';
    const gold = isGhost ? '#9efaff' : '#f4bd49';
    const ink = isGhost ? '#007ca3' : '#21130c';

    // Back leg + boot
    const drawLeg = (hipX, kneeX, kneeY, footX, footPosY, shade) => {
      ctx.fillStyle = shade;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.6;
      // Baggy Persian harem trouser thigh
      ctx.beginPath();
      ctx.moveTo(hipX - 5, -26);
      ctx.quadraticCurveTo(kneeX - 6, kneeY - 4, kneeX - 3, kneeY);
      ctx.lineTo(kneeX + 4, kneeY);
      ctx.quadraticCurveTo(hipX + 7, -18, hipX + 5, -26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Wrapped shin guard & leather boot
      ctx.fillStyle = isGhost ? '#25b5d8' : '#4a2b18';
      ctx.beginPath();
      ctx.moveTo(kneeX - 3, kneeY);
      ctx.lineTo(footX - 3, footPosY);
      ctx.lineTo(footX + 7, footPosY);
      ctx.lineTo(footX + 5, footPosY - 4);
      ctx.lineTo(kneeX + 3, kneeY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };

    if (!p.onGround) {
      drawLeg(-4, -13, -14, -8, -4, isGhost ? '#127a99' : '#162436');
      drawLeg(4, 15, -16, 10, -5, pants);
    } else if (running) {
      drawLeg(-3, -6 - stride * 12, -13, -10 - stride * 17, -1, isGhost ? '#127a99' : '#162436');
      drawLeg(3, 6 + stride * 12, -13, 8 + stride * 17, -1, pants);
    } else {
      // Heroic combat ready stance (knees bent wide!)
      drawLeg(-5, -13, -13, -16, -1, isGhost ? '#127a99' : '#162436');
      drawLeg(5, 13, -13, 14, -1, pants);
    }

    // Back arm + rear scimitar
    const swingAngle = p.attackTimer > 0 ? -1.15 + (1 - p.attackTimer / 0.24) * 2.5 : Math.sin(elapsed * 5) * 0.08;
    ctx.save();
    ctx.translate(-8, -42);
    ctx.rotate(-0.45 - swingAngle * 0.35);
    ctx.strokeStyle = skin;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(-10, 7);
    ctx.stroke();
    // Rear curved Persian scimitar + gold guard
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-10, 4); ctx.lineTo(-10, 11); ctx.stroke();
    ctx.fillStyle = isGhost ? '#86f9ff' : '#d8f4ff';
    ctx.beginPath();
    ctx.moveTo(-10, 7);
    ctx.quadraticCurveTo(-24, 4, -36, -12);
    ctx.quadraticCurveTo(-22, 10, -10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Sculpted Athletic Torso & Persian Tunic
    ctx.fillStyle = tunic;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-11, -48);
    ctx.lineTo(12, -48);
    ctx.lineTo(9, -24);
    ctx.lineTo(-9, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Diagonal leather chest strap & crimson/gold belt sash
    ctx.strokeStyle = isGhost ? '#29d4ff' : '#592d16';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-9, -47); ctx.lineTo(8, -28);
    ctx.stroke();
    ctx.fillStyle = isGhost ? '#29d4ff' : '#c62828';
    ctx.fillRect(-10, -29, 20, 7);
    ctx.fillStyle = gold;
    ctx.fillRect(-10, -26, 20, 2.5);
    // Flowing waist cloth flap
    ctx.fillStyle = isGhost ? '#49e6ff' : '#17758a';
    ctx.beginPath();
    ctx.moveTo(-8, -22); ctx.lineTo(6, -22); ctx.lineTo(2, -10); ctx.lineTo(-10, -12);
    ctx.closePath();
    ctx.fill();

    // Head, jawline, expressive eyes & Sargon gold-tipped locs
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(2, -56, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Hair & swept dreads with gold cuffs
    ctx.fillStyle = isGhost ? '#96fbff' : '#24140d';
    ctx.beginPath();
    ctx.arc(0, -59, 8.5, Math.PI * 0.85, Math.PI * 2.1);
    ctx.fill();
    ctx.strokeStyle = '#24140d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-5, -58); ctx.lineTo(-14, -52);
    ctx.moveTo(-4, -55); ctx.lineTo(-12, -47);
    ctx.stroke();
    ctx.strokeStyle = gold;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-11, -54); ctx.lineTo(-15, -51);
    ctx.moveTo(-9, -49); ctx.lineTo(-13, -46);
    ctx.stroke();
    // Focused white eye glint
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(5, -58, 3.5, 2.2);

    // Front muscular arm + glowing primary curved Persian scimitar
    ctx.save();
    ctx.translate(8, -42);
    ctx.rotate(swingAngle);
    ctx.strokeStyle = skin;
    ctx.lineWidth = 5.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(11, 4);
    ctx.stroke();
    // Gold vambrace bracer
    ctx.strokeStyle = gold;
    ctx.lineWidth = 5.6;
    ctx.beginPath();
    ctx.moveTo(5, 2); ctx.lineTo(10, 4);
    ctx.stroke();
    // Ornate curved scimitar blade with glowing cyan sheen
    ctx.fillStyle = isGhost ? '#94fbff' : '#eefbff';
    ctx.strokeStyle = '#2cecff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(11, 3);
    ctx.quadraticCurveTo(26, -3, 40, -18);
    ctx.quadraticCurveTo(28, 3, 12, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  _drawSlashArc(ctx, sl) {
    const t = sl.life / sl.maxLife;
    ctx.save();
    ctx.translate(sl.x, sl.y);
    ctx.scale(sl.facing, 1);

    const alpha = Math.min(1, t * 1.45);
    ctx.globalAlpha = alpha;

    const startA = sl.kind === 'air' ? -Math.PI * 0.95 : sl.kind === 'combo2' ? 0.9 : -1.25;
    const endA = sl.kind === 'air' ? Math.PI * 0.85 : sl.kind === 'combo2' ? -1.25 : 1.05;
    const minA = Math.min(startA, endA);
    const maxA = Math.max(startA, endA);

    ctx.lineCap = 'round';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = sl.kind === 'parry' ? 'rgba(255, 217, 90, 0.3)' : 'rgba(38, 236, 255, 0.3)';
    ctx.lineWidth = 28 * t;
    ctx.beginPath();
    ctx.arc(8, 0, sl.radius, minA, maxA);
    ctx.stroke();
    ctx.restore();

    // Outer electric-cyan / gold crescent
    ctx.strokeStyle = sl.kind === 'parry' ? '#ffda66' : '#00c8ff';
    ctx.lineWidth = 16 * t;
    ctx.beginPath();
    ctx.arc(8, 0, sl.radius, minA, maxA);
    ctx.stroke();

    // Inner bright cyan core
    ctx.strokeStyle = sl.kind === 'parry' ? '#fff7d1' : '#7ef8ff';
    ctx.lineWidth = 8 * t;
    ctx.beginPath();
    ctx.arc(8, 0, sl.radius - 3, minA + 0.08, maxA - 0.08);
    ctx.stroke();

    // Crisp white specular edge
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3 * t;
    ctx.beginPath();
    ctx.arc(8, 0, sl.radius + 2, minA + 0.14, maxA - 0.14);
    ctx.stroke();

    ctx.restore();
  }

  _drawEnemy(ctx, e, elapsed) {
    ctx.save();
    const cx = e.x + e.w / 2;
    const footY = e.y + e.h;

    // Ground shadow
    ctx.fillStyle = 'rgba(18, 9, 4, 0.36)';
    ctx.beginPath();
    ctx.ellipse(cx, footY, e.w * 0.55, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(cx, footY);
    ctx.scale(e.facing, 1);

    const flash = e.hitFlash > 0;
    const isBoss = e.type === 'boss';
    const scaleBody = isBoss ? 1.48 : e.type === 'sentinel' ? 1.12 : 1;
    ctx.scale(scaleBody, scaleBody);

    const walk = Math.abs(e.vx) > 15 ? Math.sin(elapsed * 11 + e.animTime) : 0;

    // Flowing Persian guard cloak
    ctx.fillStyle = flash ? '#ffffff' : isBoss ? '#8c1721' : e.type === 'archer' ? '#4a171c' : '#1b2b3a';
    ctx.beginPath();
    ctx.moveTo(-8, -50);
    ctx.lineTo(-22 - Math.sin(elapsed * 6 + e.animTime) * 4, -8);
    ctx.lineTo(-2, -12);
    ctx.closePath();
    ctx.fill();

    // Sculpted Legs & Boots
    ctx.strokeStyle = flash ? '#ffffff' : '#18212d';
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -24); ctx.lineTo(-9 - walk * 9, -11); ctx.lineTo(-10 - walk * 11, -2);
    ctx.moveTo(5, -24); ctx.lineTo(9 + walk * 9, -11); ctx.lineTo(9 + walk * 11, -2);
    ctx.stroke();

    // Tapered Armored Torso & Shoulder Pauldrons
    ctx.fillStyle = flash
      ? '#ffffff'
      : isBoss
        ? '#30201b'
        : e.type === 'sentinel'
          ? '#3b4a5e'
          : e.type === 'archer'
            ? '#6c2529'
            : '#2c3d4f';
    ctx.strokeStyle = '#140c07';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-12, -50);
    ctx.lineTo(13, -50);
    ctx.lineTo(9, -23);
    ctx.lineTo(-9, -23);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold armor breastplate & spiked pauldrons
    ctx.fillStyle = flash ? '#ffffff' : isBoss ? '#f4b942' : '#cf9b48';
    ctx.beginPath();
    ctx.arc(-11, -47, 5.5, 0, Math.PI * 2);
    ctx.arc(11, -47, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-9, -30, 18, 5);

    // Pointed Persian Helmet / Turban & Glowing Eyes
    ctx.fillStyle = flash ? '#ffffff' : isBoss ? '#e5aa3c' : '#25313e';
    ctx.beginPath();
    ctx.arc(1, -57, 9.5, 0, Math.PI * 2);
    ctx.fill();
    // Pointed Persian helm finial
    ctx.beginPath();
    ctx.moveTo(-4, -64); ctx.lineTo(1, -74); ctx.lineTo(6, -64);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = e.state === 'stagger' ? '#88e8ff' : isBoss ? '#ff5533' : '#ffd257';
    ctx.fillRect(4, -59, 4.5, 2.6);

    if (isBoss) {
      // Horned golden Warden helm
      ctx.strokeStyle = '#ffd573';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-5, -62); ctx.lineTo(-14, -76);
      ctx.moveTo(6, -62); ctx.lineTo(15, -76);
      ctx.stroke();
    }

    // Weapon / Shield
    if (e.type === 'archer') {
      ctx.strokeStyle = '#e0a958';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(12, -38, 15, -1.2, 1.2);
      ctx.stroke();
    } else {
      const windRot = e.state === 'windup' ? -1.2 : e.state === 'attack' ? 0.95 : -0.25;
      ctx.save();
      ctx.translate(9, -38);
      ctx.rotate(windRot);
      ctx.strokeStyle = isBoss ? '#ffdf8c' : '#dbe8f2';
      ctx.lineWidth = isBoss ? 5 : 3.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(isBoss ? 38 : 26, -16);
      ctx.stroke();
      ctx.restore();

      if (e.type === 'sentinel' && e.state !== 'stagger') {
        ctx.fillStyle = '#c48d3a';
        ctx.strokeStyle = '#2b190c';
        ctx.lineWidth = 2;
        ctx.fillRect(10, -48, 8, 34);
        ctx.strokeRect(10, -48, 8, 34);
      }
    }

    ctx.restore();

    // Golden Parry-Glint Starburst Telegraph above parryable attacks!
    if (e.parryable && e.state === 'windup') {
      const gx = cx + e.facing * 14;
      const gy = e.y - 12;
      const pulse = 1 + Math.sin(elapsed * 32) * 0.25;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.scale(pulse, pulse);
      window.GamesParkGraphics?.drawGlow(ctx, 0, 0, 26, '#ffb700', 0.65);
      ctx.fillStyle = '#ffe566';
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 15 : 4.5;
        if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
        else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Stagger indicator
    if (e.state === 'stagger') {
      ctx.save();
      ctx.font = '900 12px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7bf6ff';
      ctx.fillText('STAGGERED', cx, e.y - 14);
      ctx.restore();
    }

    // Compact enemy HP bar (non-boss)
    if (!isBoss && e.hp < e.maxHp) {
      const bw = 38;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(cx - bw / 2, e.y - 10, bw, 5);
      ctx.fillStyle = '#ff6b4a';
      ctx.fillRect(cx - bw / 2 + 1, e.y - 9, (bw - 2) * (e.hp / e.maxHp), 3);
    }
  }

  _drawProjectile(ctx, pr, elapsed) {
    ctx.save();
    if (pr.kind === 'athra_wave') {
      const dir = pr.vx >= 0 ? 1 : -1;
      ctx.translate(pr.x + pr.w / 2, pr.y + pr.h / 2);
      ctx.scale(dir, 1);
      window.GamesParkGraphics?.drawGlow(ctx, 10, 0, 40, '#32f1ff', 0.48);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(50, 241, 255, 0.35)';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(-8, 0, 28, -1.1, 1.1);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = '#4bf6ff';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(-8, 0, 28, -1.1, 1.1);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(-5, 0, 28, -0.95, 0.95);
      ctx.stroke();
    } else if (pr.kind === 'chakram') {
      ctx.translate(pr.x + pr.w / 2, pr.y + pr.h / 2);
      ctx.rotate(elapsed * 18);
      ctx.strokeStyle = '#6cf6ff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pr.kind === 'shockwave') {
      window.GamesParkGraphics?.drawGlow(ctx, pr.x + pr.w * 0.5, pr.y + pr.h * 0.6, Math.max(pr.w, pr.h) * 0.9, '#ff8c24', 0.45);
      ctx.fillStyle = '#f5b841';
      ctx.beginPath();
      ctx.moveTo(pr.x, pr.y + pr.h);
      ctx.lineTo(pr.x + pr.w * 0.5, pr.y);
      ctx.lineTo(pr.x + pr.w, pr.y + pr.h);
      ctx.closePath();
      ctx.fill();
    } else {
      // Arrow
      ctx.strokeStyle = pr.fromPlayer ? '#6df6ff' : '#ffd26b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pr.x, pr.y + 3);
      ctx.lineTo(pr.x + pr.w, pr.y + 3);
      ctx.stroke();
    }
    ctx.restore();
  }
}
