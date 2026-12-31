// Little Orpheus: Core Quest — High-Graphics Technicolor Subterranean Canvas2D Renderer

export class OrpheusRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.width = 960;
    this.height = 540;
    this.dpr = 1;
    this.smoothCamX = 0;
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

  resize(width = this.width, height = this.height) {
    this._hasResized = true;
    this.width = Math.max(300, Math.floor(width));
    this.height = Math.max(240, Math.floor(height));
    this.dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
  }

  render(S) {
    if (!this._gfxUnsub && window.GamesParkGraphics?.onChange) this._bindGraphics();
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const lvl = S.level;
    const th = lvl.theme;
    const t = S.elapsed;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Responsive camera scale: fills tall portrait phones cleanly & keeps wide cinematic framing on landscape
    const isPortrait = H > W * 1.05;
    const scale = isPortrait ? Math.max(W / 540, H / 760) : Math.max(H / 585, W / 1180);
    const viewW = W / scale;
    const viewH = H / scale;

    const insets =
      typeof window !== 'undefined' &&
      window.GamesParkLandscape &&
      typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
        ? window.GamesParkLandscape.getSafePlayInsets()
        : { top: 0, bottom: 0, left: 0, right: 0 };
    const leftLead = insets.left > 0 ? Math.min(viewW * 0.2, (insets.left * 0.85) / scale) : 0;
    const bottomLift = insets.bottom > 0 ? (insets.bottom * 0.6) / scale : 0;

    const p = S.player;
    const desiredCamX = Math.max(
      -leftLead,
      Math.min(Math.max(0, lvl.worldW - viewW), p.x - viewW * 0.36 + p.facing * 48)
    );
    if (t < 0.08) this.smoothCamX = desiredCamX;
    else this.smoothCamX += (desiredCamX - this.smoothCamX) * 0.14;

    const camX = this.smoothCamX;
    const camY = Math.max(
      -70,
      Math.min(lvl.worldH - viewH + 20 + bottomLift, lvl.worldH - viewH - 28 + bottomLift + S.cameraY * 0.45)
    );

    const shakeX = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0;
    const shakeY = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0;

    // 1. Subterranean Sky / Backlit Cavern Gradient
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, th.skyTop);
    sky.addColorStop(0.54, th.skyMid);
    sky.addColorStop(1, th.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Radiant cavern light aperture (top-left golden-cyan theatrical backlight)
    const sunX = W * 0.24 - (camX * 0.03) % 120;
    const sunY = H * 0.2;
    const rad = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, Math.max(W, H) * 0.62);
    rad.addColorStop(0, th.sunColor);
    rad.addColorStop(0.28, th.mistColor);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, W, H);

    // 2. Far Parallax Cavern Arches & Carved Silhouettes
    this._drawFarParallax(ctx, W, H, camX, th, t);

    // 3. Diagonal Theatrical Golden Sunbeams
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const bx = ((i * 340 - camX * 0.16) % (W + 420)) - 120;
      const sway = Math.sin(t * 0.55 + i) * 18;
      ctx.fillStyle = th.beamColor;
      ctx.beginPath();
      ctx.moveTo(bx + sway, 0);
      ctx.lineTo(bx + 115 + sway, 0);
      ctx.lineTo(bx + 295 + sway, H);
      ctx.lineTo(bx + 125 + sway, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 4. Midground Misty Columns & Giant Background Toadstools
    this._drawMidParallax(ctx, W, H, camX, th, t);

    // === WORLD SPACE TRANSFORM ===
    ctx.save();
    ctx.translate(shakeX, shakeY);
    ctx.scale(scale, scale);
    ctx.translate(-camX, -camY);

    // 5. Ancient Carved Stone Idols & Temple Columns (behind terrain)
    for (const idol of lvl.idols) {
      if (idol.x + 140 < camX || idol.x - 140 > camX + viewW) continue;
      this._drawStoneIdol(ctx, idol, th, t);
    }

    // 6. Emerald Thermal Updrafts
    for (const thm of lvl.thermals) {
      if (thm.x + thm.w < camX - 40 || thm.x > camX + viewW + 40) continue;
      this._drawThermal(ctx, thm, t);
    }

    // 7. Swinging Red-Berried Jungle Vines
    for (const v of lvl.vines) {
      if (v.ax + v.len < camX - 60 || v.ax - v.len > camX + viewW + 60) continue;
      this._drawVine(ctx, v, p.vineId === v.id);
    }

    // 8. Mossy Sun-Dappled Stone Platforms & Canopy Ledges
    const viewBottom = camY + viewH + 80;
    for (const pl of lvl.platforms) {
      if (pl.x + pl.w < camX - 40 || pl.x > camX + viewW + 40) continue;
      this._drawPlatform(ctx, pl, th, camX, viewBottom);
    }

    // 9. Thorny Bioluminescent Brambles
    for (const h of lvl.hazards) {
      if (h.x + h.w < camX - 20 || h.x > camX + viewW + 20) continue;
      this._drawBramble(ctx, h, t);
    }

    // 10. Giant Spotted Crimson Bouncy Mushrooms
    for (const m of lvl.mushrooms) {
      if (m.x + m.w < camX - 40 || m.x - m.w > camX + viewW + 40) continue;
      this._drawMushroom(ctx, m);
    }

    // 11. Soviet Radio Beacon Checkpoints
    for (const cp of lvl.checkpoints) {
      if (cp.x < camX - 80 || cp.x > camX + viewW + 80) continue;
      this._drawCheckpoint(ctx, cp, t);
    }

    // 12. Goal — Orpheus Sub-Probe / Atomic Core Capsule
    this._drawGoalCapsule(ctx, lvl.goal, lvl.index, t);

    // 13. Collectibles (Blue Star-Blossoms, Atomic Core Cells, Medkits)
    for (const item of lvl.collectibles) {
      if (item.collected) continue;
      if (item.x < camX - 40 || item.x > camX + viewW + 40) continue;
      this._drawCollectible(ctx, item, t);
    }

    // 14. Rolling Carved Idol Boulders
    for (const b of lvl.boulders) {
      if (b.x + b.r < camX - 40 || b.x - b.r > camX + viewW + 40) continue;
      this._drawBoulder(ctx, b);
    }

    // 15. Subterranean Cavern Critters (Spore Beetles & Cave Raptors)
    for (const c of lvl.critters) {
      if (c.x + c.w < camX - 40 || c.x > camX + viewW + 40) continue;
      this._drawCritter(ctx, c, t);
    }

    // 16. Cosmonaut Ivan Ivanovich + Parachute + Signal Flare Pulse
    this._drawPlayer(ctx, p, t);

    // 17. Particles & Score Popups
    for (const pt of S.particles) {
      const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r * alpha + 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
    for (const pop of S.popups) {
      const alpha = Math.max(0, Math.min(1, pop.life / pop.maxLife));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillText(pop.text, pop.x + 1.5, pop.y + 1.5);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;

    // 18. Ambient Bioluminescent Spores / Fireflies
    for (const sp of lvl.spores) {
      const sx = sp.x + Math.sin(t * 0.8 + sp.phase) * 26;
      const sy = sp.y + Math.cos(t * 1.1 + sp.phase) * 18;
      if (sx < camX - 30 || sx > camX + viewW + 30) continue;
      const pulse = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3 + sp.phase));
      ctx.globalAlpha = pulse;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sx, sy, sp.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore(); // end world space

    // 19. Fast-Scrolling Foreground Jungle Leaf Silhouettes (cinematic depth framing)
    this._drawForegroundSilhouette(ctx, W, H, camX);

    window.GamesParkGraphics?.drawCinematicGrade(ctx, W, H, 'warm-rain');

    ctx.restore();
  }

  _drawFarParallax(ctx, W, H, camX, th, t) {
    // Distant cavernous ridges & stalactite arches
    ctx.fillStyle = th.farRock;
    ctx.beginPath();
    ctx.moveTo(0, H);
    const step = 90;
    const off = (camX * 0.12) % step;
    for (let x = -step; x <= W + step; x += step) {
      const idx = Math.floor((x + camX * 0.12) / step);
      const ridgeH = H * 0.42 + Math.sin(idx * 1.35) * 44 + Math.cos(idx * 0.65) * 28;
      ctx.lineTo(x - off, ridgeH);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Giant prehistoric Sauropod dinosaur silhouette in Act 3 Sunrise Dino Gorge!
    if (th.hasSauropod) {
      const dx = W * 0.66 - ((camX * 0.08) % (W + 460)) + 160;
      const baseY = H * 0.72;
      const sway = Math.sin(t * 0.9) * 8;
      ctx.save();
      ctx.fillStyle = 'rgba(42, 16, 36, 0.74)';
      // Body
      ctx.beginPath();
      ctx.ellipse(dx, baseY - 26, 78, 42, -0.08, 0, Math.PI * 2);
      ctx.fill();
      // Legs
      ctx.fillRect(dx - 52, baseY - 10, 22, 72);
      ctx.fillRect(dx - 16, baseY - 6, 20, 68);
      ctx.fillRect(dx + 22, baseY - 8, 22, 70);
      ctx.fillRect(dx + 48, baseY - 12, 18, 66);
      // Long arching neck & head
      ctx.strokeStyle = 'rgba(42, 16, 36, 0.74)';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(dx - 56, baseY - 36);
      ctx.quadraticCurveTo(dx - 115, baseY - 135, dx - 140 + sway, baseY - 195);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(dx - 152 + sway, baseY - 198, 20, 11, -0.2, 0, Math.PI * 2);
      ctx.fill();
      // Sweeping tail
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(dx + 68, baseY - 24);
      ctx.quadraticCurveTo(dx + 145, baseY - 4, dx + 215, baseY + 20);
      ctx.stroke();
      ctx.restore();
    }

    // Upper cavern stalactite silhouette canopy
    ctx.fillStyle = th.farRock;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let x = -60; x <= W + 80; x += 72) {
      const idx = Math.floor((x + camX * 0.14) / 72);
      const drop = 26 + Math.abs(Math.sin(idx * 1.9)) * 46;
      ctx.lineTo(x - ((camX * 0.14) % 72), drop);
    }
    ctx.lineTo(W, 0);
    ctx.closePath();
    ctx.fill();
  }

  _drawMidParallax(ctx, W, H, camX, th, t) {
    // Soft luminous mist wash separating far and mid layers
    const mist = ctx.createLinearGradient(0, H * 0.35, 0, H);
    mist.addColorStop(0, 'rgba(0,0,0,0)');
    mist.addColorStop(0.6, th.mistColor);
    mist.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, W, H);

    // Mid-ground carved temple columns & giant background toadstools
    const spacing = 290;
    const startIdx = Math.floor((camX * 0.3) / spacing) - 1;
    const count = Math.ceil(W / spacing) + 3;
    for (let i = startIdx; i < startIdx + count; i++) {
      const x = i * spacing - camX * 0.3;
      ctx.fillStyle = th.midRock;
      if (Math.abs(i) % 2 === 0) {
        // Ancient temple column with horizontal masonry bands
        ctx.fillRect(x, H * 0.18, 74, H * 0.85);
        ctx.fillRect(x - 12, H * 0.18, 98, 22);
        ctx.fillRect(x - 8, H * 0.52, 90, 12);
      } else {
        // Giant misty subterranean mushroom silhouette
        const stemY = H * 0.56;
        ctx.fillRect(x + 28, stemY, 22, H * 0.48);
        ctx.beginPath();
        ctx.ellipse(x + 39, stemY, 68, 28, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        // Glowing gills underneath
        ctx.fillStyle = th.mistColor;
        ctx.beginPath();
        ctx.ellipse(x + 39, stemY, 60, 10, 0, 0, Math.PI);
        ctx.fill();
      }
      // Drifting background hanging vine
      const vx = x + 150;
      const sway = Math.sin(t * 1.1 + i) * 10;
      ctx.strokeStyle = th.midRock;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(vx, 0);
      ctx.quadraticCurveTo(vx + sway, H * 0.18, vx + sway * 1.5, H * 0.34);
      ctx.stroke();
    }
  }

  _drawStoneIdol(ctx, idol, th, t) {
    const x = idol.x;
    const y = idol.y - idol.h;
    ctx.save();
    ctx.fillStyle = th.midRock;
    ctx.strokeStyle = 'rgba(255, 231, 122, 0.18)';
    ctx.lineWidth = 2;

    if (idol.style === 'pillar') {
      ctx.fillRect(x - 36, y, 72, idol.h);
      ctx.fillRect(x - 46, y, 92, 22);
      ctx.strokeRect(x - 30, y + 36, 60, 42);
      ctx.strokeRect(x - 30, y + 96, 60, 42);
    } else {
      // Monumental Carved Stone Idol Head with glowing bioluminescent eyes
      ctx.beginPath();
      ctx.roundRect(x - 52, y, 104, idol.h, [22, 22, 0, 0]);
      ctx.fill();
      ctx.stroke();
      // Carved brow & nose ridge
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x - 42, y + 32, 84, 14);
      ctx.fillRect(x - 10, y + 46, 20, 46);
      ctx.fillRect(x - 32, y + 106, 64, 16);
      // Glowing emerald/gold idol eyes
      const glow = 0.65 + 0.35 * Math.sin(t * 2.6 + x * 0.01);
      ctx.fillStyle = th.accent;
      ctx.globalAlpha = glow;
      ctx.beginPath();
      ctx.ellipse(x - 22, y + 60, 10, 6, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 22, y + 60, 10, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  _drawThermal(ctx, thm, t) {
    ctx.save();
    const g = ctx.createLinearGradient(thm.x, thm.y + thm.h, thm.x, thm.y);
    g.addColorStop(0, 'rgba(56, 217, 169, 0.34)');
    g.addColorStop(0.65, 'rgba(110, 231, 183, 0.16)');
    g.addColorStop(1, 'rgba(110, 231, 183, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(thm.x, thm.y, thm.w, thm.h);

    // Rising translucent wind ribbons
    ctx.strokeStyle = 'rgba(167, 243, 208, 0.55)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const rx = thm.x + thm.w * (0.24 + i * 0.26);
      const offset = ((t * 145 + i * 110) % thm.h);
      const ry = thm.y + thm.h - offset;
      const segH = Math.min(54, ry - thm.y);
      if (segH <= 6) continue;
      ctx.beginPath();
      ctx.moveTo(rx + Math.sin(t * 5 + i) * 5, ry);
      ctx.quadraticCurveTo(rx - Math.sin(t * 5 + i) * 6, ry - segH * 0.5, rx + Math.sin(t * 5 + i + 1) * 5, ry - segH);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawVine(ctx, v, active) {
    const tipX = v.ax + Math.sin(v.angle) * v.len;
    const tipY = v.ay + Math.cos(v.angle) * v.len;
    const midX = v.ax + Math.sin(v.angle) * (v.len * 0.52);
    const midY = v.ay + Math.cos(v.angle) * (v.len * 0.52);

    ctx.save();
    // Main jungle vine rope
    ctx.strokeStyle = active ? '#8ce032' : '#437a1e';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(v.ax, v.ay);
    ctx.quadraticCurveTo(midX + 6, midY, tipX, tipY);
    ctx.stroke();

    // Red jungle berries & leaves along the vine (matching frame 02!)
    for (let i = 1; i <= 7; i++) {
      const frac = i / 8;
      const bx = v.ax + (tipX - v.ax) * frac;
      const by = v.ay + (tipY - v.ay) * frac;
      ctx.fillStyle = i % 2 === 0 ? '#dc2e2e' : '#74c824';
      ctx.beginPath();
      ctx.arc(bx + (i % 2 === 0 ? 5 : -5), by, i % 2 === 0 ? 3.5 : 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing grab knot at bottom tip
    ctx.fillStyle = active ? '#ffe77a' : '#f7ebd4';
    ctx.beginPath();
    ctx.arc(tipX, tipY, active ? 9 : 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a81d1d';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  _drawPlatform(ctx, pl, th, camX = 0, viewBottom = 740) {
    ctx.save();
    const isGround = pl.style !== 'ledge';
    const drawX = isGround && pl.x <= 8 && camX < 0 ? Math.min(pl.x, camX - 60) : pl.x;
    const drawW = pl.w + (pl.x - drawX);
    const drawH = isGround ? Math.max(pl.h, viewBottom - pl.y) : pl.h;

    // Stone & earth body with rich layered cavern rock strata
    const bodyGrad = ctx.createLinearGradient(drawX, pl.y, drawX, pl.y + Math.min(drawH, 190));
    bodyGrad.addColorStop(0, th.soilMid);
    bodyGrad.addColorStop(0.42, th.soilDark);
    bodyGrad.addColorStop(1, '#14110b');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(drawX, pl.y, drawW, drawH, pl.style === 'ledge' ? 12 : [14, 14, 0, 0]);
    ctx.fill();

    // Sculpted mossy cliff boulders & subterranean masonry strata
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(drawX, pl.y, drawW, drawH, pl.style === 'ledge' ? 12 : [14, 14, 0, 0]);
    ctx.clip();

    // Warm sunlit flagstone top band (frames 01 & 02 stone floor!)
    ctx.fillStyle = 'rgba(247, 212, 78, 0.16)';
    ctx.fillRect(drawX, pl.y + 8, drawW, 24);

    // Organic embedded rock plates
    for (let sx = drawX + 12; sx < drawX + drawW - 16; sx += 64) {
      const rw = 42 + ((Math.abs(Math.round(sx)) * 7) % 18);
      const rh = 24 + ((Math.abs(Math.round(sx)) * 11) % 16);
      ctx.fillStyle = 'rgba(255, 224, 140, 0.08)';
      ctx.beginPath();
      ctx.roundRect(sx, pl.y + 22, rw, rh, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (drawH > 85) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.beginPath();
        ctx.roundRect(sx + 14, pl.y + 58 + ((Math.abs(Math.round(sx)) * 3) % 24), rw + 8, rh + 12, 10);
        ctx.fill();
      }
    }

    // Hanging moss drapes along top lip
    ctx.fillStyle = 'rgba(72, 152, 26, 0.72)';
    for (let mx = drawX + 14; mx < drawX + drawW - 18; mx += 38) {
      const mh = 12 + ((Math.abs(Math.round(mx)) * 17) % 18);
      ctx.beginPath();
      ctx.moveTo(mx, pl.y + 8);
      ctx.quadraticCurveTo(mx + 6, pl.y + 8 + mh, mx + 12, pl.y + 8);
      ctx.fill();
    }
    ctx.restore();

    // Lush emerald moss cap with sculpted depth
    const mossGrad = ctx.createLinearGradient(drawX, pl.y - 4, drawX, pl.y + 15);
    mossGrad.addColorStop(0, '#96e636');
    mossGrad.addColorStop(0.55, th.soilTop);
    mossGrad.addColorStop(1, '#316e14');
    ctx.fillStyle = mossGrad;
    ctx.beginPath();
    ctx.roundRect(drawX - 2, pl.y - 3, drawW + 4, 16, [10, 10, 6, 6]);
    ctx.fill();

    // Bright golden sunlit dapples along moss top
    ctx.fillStyle = th.dappleGold;
    ctx.globalAlpha = 0.78;
    for (let dx = drawX + 18; dx < drawX + drawW - 30; dx += 62) {
      const dw = 20 + ((Math.abs(Math.round(dx)) * 13) % 26);
      ctx.beginPath();
      ctx.ellipse(dx + dw * 0.5, pl.y + 2.5, dw * 0.5, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Lush layered ferns & grass blades along top
    for (let gx = drawX + 10; gx < drawX + drawW - 16; gx += 26) {
      const hBlade = 7 + ((Math.abs(Math.round(gx)) * 5) % 6);
      ctx.fillStyle = Math.abs(Math.round(gx)) % 52 === 0 ? '#a8f042' : '#6cc423';
      ctx.beginPath();
      ctx.moveTo(gx, pl.y);
      ctx.lineTo(gx + 3, pl.y - hBlade);
      ctx.lineTo(gx + 8, pl.y);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawBramble(ctx, h, t) {
    ctx.save();
    const count = Math.max(3, Math.floor(h.w / 14));
    const step = h.w / count;
    for (let i = 0; i < count; i++) {
      const bx = h.x + i * step;
      ctx.fillStyle = '#3d1020';
      ctx.beginPath();
      ctx.moveTo(bx, h.y + h.h);
      ctx.lineTo(bx + step * 0.5, h.y - 4 + Math.sin(t * 4 + i) * 1.5);
      ctx.lineTo(bx + step, h.y + h.h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath();
      ctx.arc(bx + step * 0.5, h.y - 1, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawMushroom(ctx, m) {
    ctx.save();
    const sq = m.squash;
    const scaleX = 1 + sq * 0.24;
    const scaleY = 1 - sq * 0.28;
    ctx.translate(m.x, m.y);
    ctx.scale(scaleX, scaleY);

    // Cream stalk
    ctx.fillStyle = '#ead8b6';
    ctx.strokeStyle = '#5c4328';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-14, -30, 28, 32, 8);
    ctx.fill();
    ctx.stroke();

    // Shadowed underside gills
    ctx.fillStyle = '#c4a67c';
    ctx.beginPath();
    ctx.ellipse(0, -24, m.w * 0.46, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crimson spotted toadstool cap (matching frame 01 & 02!)
    const capGrad = ctx.createRadialGradient(-10, -44, 6, 0, -32, m.w * 0.56);
    capGrad.addColorStop(0, '#ec4d56');
    capGrad.addColorStop(0.65, '#b82e37');
    capGrad.addColorStop(1, '#701822');
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.moveTo(-m.w * 0.5, -24);
    ctx.bezierCurveTo(-m.w * 0.52, -56, m.w * 0.52, -56, m.w * 0.5, -24);
    ctx.quadraticCurveTo(0, -18, -m.w * 0.5, -24);
    ctx.fill();
    ctx.strokeStyle = '#4f1018';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Ivory toadstool spots (separate paths for crisp spots!)
    ctx.fillStyle = '#fbf0d9';
    ctx.beginPath();
    ctx.ellipse(-18, -36, 7.5, 5, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(4, -43, 8.5, 5.5, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(22, -34, 6, 4.2, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-6, -28, 4.5, 3, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawCheckpoint(ctx, cp, t) {
    ctx.save();
    ctx.translate(cp.x, cp.y);
    // Soviet Radio Beacon tripod
    ctx.fillStyle = '#d9ccb2';
    ctx.fillRect(-10, -10, 20, 10);
    ctx.fillStyle = '#a81d1d';
    ctx.fillRect(-4, -56, 8, 48);
    // Antenna dish & beacon bulb
    ctx.strokeStyle = '#f7ebd4';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-12, -46);
    ctx.lineTo(12, -46);
    ctx.stroke();

    const active = cp.active;
    ctx.fillStyle = active ? '#ffe77a' : '#78909c';
    ctx.beginPath();
    ctx.arc(0, -60, 7, 0, Math.PI * 2);
    ctx.fill();
    if (active) {
      const r = 12 + ((t * 28) % 24);
      ctx.strokeStyle = `rgba(255, 231, 122, ${Math.max(0, 1 - (r - 12) / 24)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -60, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawGoalCapsule(ctx, goal, actIndex, t) {
    ctx.save();
    ctx.translate(goal.x, goal.y);
    const pulse = 0.7 + 0.3 * Math.sin(t * 4);

    // Radiant golden-emerald beacon aura
    const aura = ctx.createRadialGradient(0, -10, 10, 0, -10, 86);
    aura.addColorStop(0, `rgba(255, 231, 122, ${0.55 * pulse})`);
    aura.addColorStop(0.5, 'rgba(56, 217, 169, 0.25)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -10, 86, 0, Math.PI * 2);
    ctx.fill();

    // Retro-Soviet Orpheus Core Capsule (spherical golden-red drill-pod)
    ctx.fillStyle = '#f6ebd4';
    ctx.strokeStyle = '#a81d1d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -8, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crimson orbital equatorial band
    ctx.fillStyle = '#dc2e2e';
    ctx.fillRect(-34, -15, 68, 14);

    // Glowing Atomic Core window in center
    ctx.fillStyle = actIndex === 2 ? '#ffe77a' : '#38d9a9';
    ctx.beginPath();
    ctx.arc(0, -8, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fffaf0';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Label banner
    ctx.fillStyle = '#ffe77a';
    ctx.font = '900 11px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(actIndex === 2 ? 'ORPHEUS CORE' : 'RELAY POD', 0, -52);
    ctx.restore();
  }

  _drawCollectible(ctx, item, t) {
    const bob = Math.sin(t * 3.6 + item.bob) * 5;
    const x = item.x;
    const y = item.y + bob;
    ctx.save();
    ctx.translate(x, y);

    if (item.kind === 'blossom') {
      // Cobalt-blue bioluminescent star-flower (frames 01 & 02!)
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
      glow.addColorStop(0, 'rgba(96, 165, 250, 0.72)');
      glow.addColorStop(1, 'rgba(59, 130, 246, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(Math.sin(t * 2 + item.bob) * 0.25);
      ctx.fillStyle = '#4f8df7';
      for (let i = 0; i < 6; i++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.ellipse(0, -8, 3.6, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'core') {
      // Glowing Atomic Core Cell
      const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 28);
      glow.addColorStop(0, 'rgba(56, 217, 169, 0.85)');
      glow.addColorStop(1, 'rgba(56, 217, 169, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ffe77a';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 3; i++) {
        ctx.save();
        ctx.rotate(t * 1.8 + (i * Math.PI) / 3);
        ctx.beginPath();
        ctx.ellipse(0, 0, 15, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#6ee7b7';
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.kind === 'heart') {
      // Soviet Ration Medkit Heart
      ctx.fillStyle = '#f7ebd4';
      ctx.strokeStyle = '#dc2e2e';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-12, -11, 24, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dc2e2e';
      ctx.fillRect(-3, -7, 6, 14);
      ctx.fillRect(-7, -3, 14, 6);
    }
    ctx.restore();
  }

  _drawBoulder(ctx, b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    const g = ctx.createRadialGradient(-7, -7, 4, 0, 0, b.r);
    g.addColorStop(0, '#9c8b70');
    g.addColorStop(0.7, '#5a4e3c');
    g.addColorStop(1, '#2b241b');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1f1912';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Carved idol spiral grooves
    ctx.strokeStyle = 'rgba(246, 212, 83, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, b.r * 0.58, 0, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-b.r * 0.75, 0);
    ctx.lineTo(b.r * 0.75, 0);
    ctx.stroke();
    ctx.restore();
  }

  _drawCritter(ctx, c, t) {
    ctx.save();
    const cx = c.x + c.w * 0.5;
    const cy = c.y + c.h * 0.5;
    ctx.translate(cx, cy);
    ctx.scale(c.facing, 1);

    if (c.kind === 'beetle') {
      // Glowing Armored Spore Beetle
      ctx.fillStyle = c.stunTimer > 0 ? '#64748b' : '#7c2d6e';
      ctx.beginPath();
      ctx.ellipse(0, 2, 19, 12, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-18, 2, 36, 7);
      // Bioluminescent carapace spots
      ctx.fillStyle = c.stunTimer > 0 ? '#93c5fd' : '#f59e0b';
      ctx.beginPath();
      ctx.arc(-6, -4, 3.2, 0, Math.PI * 2);
      ctx.arc(6, -3, 3.2, 0, Math.PI * 2);
      ctx.fill();
      // Glowing eye
      ctx.fillStyle = '#ffe77a';
      ctx.beginPath();
      ctx.arc(14, 1, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Subterranean Dino Raptor
      const hop = c.stunTimer > 0 ? 0 : Math.abs(Math.sin(t * 10)) * 3;
      ctx.translate(0, -hop);
      ctx.fillStyle = c.stunTimer > 0 ? '#64748b' : '#2f855a';
      // Tail
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(-26, -6);
      ctx.lineTo(-14, 7);
      ctx.fill();
      // Body & head
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 10, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(14, -9, 10, 6.5, 0.1, 0, Math.PI * 2);
      ctx.fill();
      // Back ridge spines
      ctx.fillStyle = '#f25444';
      ctx.beginPath();
      ctx.moveTo(-6, -9);
      ctx.lineTo(-2, -16);
      ctx.lineTo(3, -9);
      ctx.fill();
      // Legs
      ctx.fillStyle = '#1f5e3e';
      ctx.fillRect(-5, 8, 5, 8);
      ctx.fillRect(5, 8, 5, 8);
      // Eye
      ctx.fillStyle = '#ffe77a';
      ctx.beginPath();
      ctx.arc(17, -11, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stunned orbiting stars
    if (c.stunTimer > 0) {
      ctx.fillStyle = '#ffe77a';
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 14, -18 + Math.sin(a) * 4, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _drawPlayer(ctx, p, t) {
    if (p.invulnTimer > 0 && Math.floor(t * 16) % 2 === 0) return;

    const cx = p.x + p.w * 0.5;
    const cy = p.y + p.h * 0.5;

    ctx.save();
    // Signal Flare Pulse Ring
    if (p.flarePulseTimer > 0) {
      const prog = 1 - p.flarePulseTimer / 0.28;
      const r = 24 + prog * 138;
      ctx.strokeStyle = `rgba(255, 231, 122, ${1 - prog})`;
      ctx.lineWidth = 6 * (1 - prog) + 1;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Parachute Canopy & Suspension Cords
    if (p.parachuteAmount > 0.04) {
      const amt = p.parachuteAmount;
      const sway = Math.max(-0.22, Math.min(0.22, -p.vx * 0.0007));
      ctx.save();
      ctx.translate(cx, p.y + 8);
      ctx.rotate(sway);
      ctx.scale(amt, amt);

      // Suspension cords
      ctx.strokeStyle = 'rgba(247, 235, 212, 0.85)';
      ctx.lineWidth = 1.6;
      const cordXs = [-38, -18, 0, 18, 38];
      for (const kx of cordXs) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(kx, -42);
        ctx.stroke();
      }

      // Billowing Cream & Crimson Retro-Soviet Parachute Canopy
      ctx.fillStyle = '#f7ebd4';
      ctx.strokeStyle = '#7a1919';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-44, -40);
      ctx.bezierCurveTo(-40, -78, 40, -78, 44, -40);
      ctx.quadraticCurveTo(22, -46, 0, -40);
      ctx.quadraticCurveTo(-22, -46, -44, -40);
      ctx.fill();
      ctx.stroke();

      // Crimson center stripe
      ctx.fillStyle = '#dc2e2e';
      ctx.beginPath();
      ctx.moveTo(-16, -42);
      ctx.bezierCurveTo(-12, -73, 12, -73, 16, -42);
      ctx.quadraticCurveTo(0, -45, -16, -42);
      ctx.fill();
      ctx.restore();
    }

    // Cosmonaut Ivan Body
    ctx.translate(cx, cy + (p.crouching ? 5 : 0));
    ctx.scale(p.facing * (p.crouching ? 1.06 : 1), p.crouching ? 0.78 : 1);

    const stride = p.onGround && Math.abs(p.vx) > 20 ? Math.sin(p.runPhase) : 0;

    // Cream parachute backpack
    ctx.fillStyle = '#e5d5b5';
    ctx.strokeStyle = '#5c1414';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-16, -6, 10, 18, 4);
    ctx.fill();
    ctx.stroke();

    // Boots / Legs
    ctx.fillStyle = '#f7ebd4';
    ctx.save();
    ctx.translate(-3, 12);
    ctx.rotate(stride * 0.55);
    ctx.fillRect(-4, 0, 7, 11);
    ctx.restore();

    ctx.save();
    ctx.translate(4, 12);
    ctx.rotate(-stride * 0.55);
    ctx.fillRect(-4, 0, 7, 11);
    ctx.restore();

    // Vermilion Retro-Soviet Pressure Suit Torso
    ctx.fillStyle = '#dc2e2e';
    ctx.strokeStyle = '#5c1414';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-10, -7, 20, 22, 7);
    ctx.fill();
    ctx.stroke();

    // Gold belt & red star emblem
    ctx.fillStyle = '#f6d453';
    ctx.fillRect(-9, 6, 18, 3);
    ctx.beginPath();
    ctx.arc(2, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Arm (raised when holding vine or parachute!)
    ctx.strokeStyle = '#f24d41';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (p.vineId || p.parachuteOpen) {
      ctx.moveTo(3, -3);
      ctx.lineTo(6, -18);
    } else {
      ctx.moveTo(2, -2);
      ctx.lineTo(2 - stride * 8, 9);
    }
    ctx.stroke();

    // Cream Bubble Helmet & Glossy Cyan Visor
    ctx.fillStyle = '#f7ebd4';
    ctx.strokeStyle = '#a81d1d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -14, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Visor
    ctx.fillStyle = '#1b5f73';
    ctx.beginPath();
    ctx.ellipse(4, -14, 7.2, 6.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Visor specular highlight
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.ellipse(6, -16.5, 3, 1.8, -0.35, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawForegroundSilhouette(ctx, W, H, camX) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 24, 20, 0.65)';
    const spacing = 420;
    const off = (camX * 1.25) % spacing;
    for (let x = -spacing; x <= W + spacing; x += spacing) {
      const fx = x - off;
      // Bottom foreground fern frond silhouette
      ctx.beginPath();
      ctx.moveTo(fx, H);
      ctx.quadraticCurveTo(fx + 28, H - 52, fx + 74, H - 36);
      ctx.quadraticCurveTo(fx + 40, H - 14, fx + 54, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}
