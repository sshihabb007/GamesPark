// Dead Cells: Crypt Run — High-Graphics Gothic Moonlit 2D Canvas Renderer

export class CryptRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.width = 960;
    this.height = 540;
    this.dpr = 1;
  }

  resize(w, h) {
    this.width = Math.max(300, Math.floor(w));
    this.height = Math.max(240, Math.floor(h));
    this.dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
  }

  render(S) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const t = S.elapsedSec;
    const stage = S.stage;
    const biome = stage.biome;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1. Moonlit Atmospheric Crypt Sky Gradient (Dead Cells cyan-teal mist)
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, biome.skyTop);
    sky.addColorStop(0.52, biome.skyMid);
    sky.addColorStop(0.92, biome.skyLow);
    sky.addColorStop(1, biome.stoneDark);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Camera zoom that preserves generous sightlines on Desktop, Tablet, Portrait & Landscape Mobile
    const isPortrait = H > W;
    const scale = isPortrait
      ? Math.max(0.76, Math.min(1.02, W / 450))
      : Math.max(0.95, Math.min(1.38, Math.max(H / 560, W / 960)));
    const viewW = W / scale;
    const viewH = H / scale;

    const insets =
      typeof window !== 'undefined' &&
      window.GamesParkLandscape &&
      typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
        ? window.GamesParkLandscape.getSafePlayInsets()
        : { top: 0, bottom: 0, left: 0, right: 0 };

    const leftLead = insets.left > 0 ? Math.min(viewW * 0.22, (insets.left * 0.72) / scale) : 0;
    const bottomLift = insets.bottom > 0 ? (insets.bottom * 0.68) / scale : 0;
    const minCamX = -leftLead;
    const maxCamX = Math.max(0, stage.worldW - viewW);
    const maxCamY = Math.max(0, stage.worldH - viewH) + bottomLift;
    const p = S.player;
    const yBias = insets.bottom > 0 ? 0.42 : 0.56;
    const focusX = Math.min(maxCamX, Math.max(minCamX, p.x + p.facing * 75 - viewW * 0.44));
    const focusY = Math.min(maxCamY, Math.max(0, p.y - viewH * yBias));
    const camX = t < 0.08 ? focusX : S.camera.x + (focusX - S.camera.x) * 0.16;
    const camY = t < 0.08 ? focusY : S.camera.y + (focusY - S.camera.y) * 0.16;
    S.camera.x = camX;
    S.camera.y = camY;

    const shakeX = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0;
    const shakeY = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0;

    // 2. Parallax Moonlit Pillars, Ruined Arches & Chains
    this._drawParallax(ctx, W, H, camX, t, biome);

    // World Space Transform
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-camX + shakeX, -camY + shakeY);

    // 3. Background Atmospheric Props (Chains, Iron Cages, Crimson Banners)
    this._drawProps(ctx, stage.props, t, biome);

    // 4. Flickering Wall Torches (Radial Warm Bloom behind Gameplay)
    this._drawTorches(ctx, stage.torches, t, biome);

    // 5. Solid Obsidian Crypt Masonry & Wooden Bridges
    this._drawSolids(ctx, stage.solids, biome, camX, camY, viewW, viewH, stage.worldH);
    this._drawBridges(ctx, stage.bridges);
    this._drawSpikes(ctx, stage.spikes);

    // 6. Exit Crypt Portal
    this._drawPortal(ctx, stage.portal, t);

    // 7. Pickups (Glowing Blue Cells, Scrolls of Power, Roast Food)
    this._drawPickups(ctx, stage.pickups, t);

    // 8. Enemies & Elite Warden
    for (const e of stage.enemies) {
      this._drawEnemy(ctx, e, t);
    }

    // 9. Dodge-Roll Afterimages & Prisoner
    for (const ai of p.afterimages) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ai.life * 2.2);
      ctx.fillStyle = '#3ef2ff';
      ctx.beginPath();
      ctx.roundRect(ai.x, ai.y + 8, p.w, p.h - 8, 8);
      ctx.fill();
      ctx.restore();
    }
    this._drawPrisoner(ctx, p, t);

    // 10. Sword Combo Slashes, Arrows, Grenades, Shockwaves
    this._drawSlashes(ctx, S.slashes);
    this._drawProjectiles(ctx, S.projectiles);
    this._drawGrenades(ctx, S.grenades, t);
    this._drawShockwaves(ctx, S.shockwaves);

    // 11. Particles & Floating Combat Numbers
    for (const pt of S.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
      ctx.restore();
    }

    for (const ft of S.floatTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      ctx.font = `900 ${Math.round(15 * ft.scale)}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(10, 6, 22, 0.92)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // Subtle direction arrow toward Exit Portal if far to the right
    if (!stage.portal.locked && stage.portal.x - p.x > 460) {
      const pulse = 0.55 + Math.sin(t * 5) * 0.35;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = '#3ef2ff';
      const ax = camX + viewW - 44;
      const ay = p.y;
      ctx.beginPath();
      ctx.moveTo(ax + 14, ay);
      ctx.lineTo(ax - 4, ay - 10);
      ctx.lineTo(ax - 4, ay + 10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore(); // exit world space

    // 12. Boss Health Bar (when Elite Warden is alive)
    const warden = stage.enemies.find((e) => e.kind === 'warden' && e.hp > 0);
    if (warden) {
      this._drawBossBar(ctx, W, warden);
    }

    // 13. Gothic Screen-Edge Vignette + Low-HP Pulse
    if (window.GamesParkGraphics?.drawCinematicGrade) {
      window.GamesParkGraphics.drawCinematicGrade(ctx, W, H, 'neon-night');
    } else {
      const vig = ctx.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.32, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(8, 4, 18, 0.55)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }

    if (p.hurtFlash > 0) {
      ctx.fillStyle = `rgba(255, 35, 70, ${p.hurtFlash * 0.65})`;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  }

  _drawParallax(ctx, W, H, camX, t, biome) {
    // Volumetric diagonal cyan moon shafts
    ctx.save();
    ctx.fillStyle = biome.fogTint;
    for (let i = 0; i < 5; i++) {
      const rx = ((i * 290 - camX * 0.14) % (W + 320) + (W + 320)) % (W + 320) - 160;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + 85, 0);
      ctx.lineTo(rx - 75, H);
      ctx.lineTo(rx - 155, H);
      ctx.closePath();
      ctx.fill();
    }

    // Far silhouette vertical crypt pillars/trees (Dead Cells iconic vertical columns)
    ctx.fillStyle = 'rgba(13, 36, 54, 0.45)';
    for (let i = 0; i < 14; i++) {
      const px = ((i * 130 - camX * 0.18) % (W + 180) + (W + 180)) % (W + 180) - 90;
      const pw = 24 + (i % 4) * 14;
      ctx.fillRect(px, 0, pw, H);
    }

    // Mid-depth ruined gothic battlements & hanging silhouettes
    ctx.fillStyle = 'rgba(20, 14, 42, 0.58)';
    for (let i = 0; i < 9; i++) {
      const px = ((i * 210 - camX * 0.34) % (W + 240) + (W + 240)) % (W + 240) - 120;
      const pw = 42 + (i % 3) * 20;
      ctx.fillRect(px, 0, pw, H);
      // Crenellations / broken arch crossbar
      ctx.fillRect(px - 24, H * 0.64 + (i % 3) * 24, pw + 48, H * 0.4);
    }

    // Distant dangling chain silhouettes
    ctx.strokeStyle = 'rgba(26, 20, 52, 0.46)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i++) {
      const sx = ((i * 310 - camX * 0.28) % (W + 280) + (W + 280)) % (W + 280) - 100;
      const sway = Math.sin(t * 1.1 + i) * 12;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.quadraticCurveTo(sx + 80 + sway, H * 0.36, sx + 190, H * 0.24);
      ctx.stroke();
    }

    // Floating moonlit dust spores
    ctx.fillStyle = 'rgba(176, 252, 255, 0.55)';
    for (let i = 0; i < 24; i++) {
      const mx = ((i * 73 + t * (12 + (i % 4) * 5) - camX * 0.4) % W + W) % W;
      const my = ((i * 47 + Math.sin(t + i) * 26) % H + H) % H;
      ctx.fillRect(mx, my, 2.5, 2.5);
    }
    ctx.restore();
  }

  _drawProps(ctx, props, t, biome) {
    for (const pr of props) {
      if (pr.type === 'chain') {
        const sway = Math.sin(t * 1.8 + pr.x * 0.02) * 8;
        ctx.strokeStyle = '#332454';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(pr.x, pr.y);
        ctx.quadraticCurveTo(pr.x + sway * 0.5, pr.y + pr.h * 0.5, pr.x + sway, pr.y + pr.h);
        ctx.stroke();
        ctx.fillStyle = '#534080';
        ctx.beginPath();
        ctx.arc(pr.x + sway, pr.y + pr.h, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.type === 'cage') {
        const sway = Math.sin(t * 1.3 + pr.x * 0.01) * 5;
        ctx.strokeStyle = '#291c45';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(pr.x, pr.y);
        ctx.lineTo(pr.x + sway, pr.y + pr.h - 46);
        ctx.stroke();
        const cx = pr.x + sway - 20;
        const cy = pr.y + pr.h - 46;
        ctx.fillStyle = 'rgba(18, 11, 34, 0.78)';
        ctx.strokeStyle = '#4a3875';
        ctx.lineWidth = 2.5;
        ctx.fillRect(cx, cy, 40, 48);
        ctx.strokeRect(cx, cy, 40, 48);
        for (let b = 10; b < 40; b += 10) {
          ctx.beginPath();
          ctx.moveTo(cx + b, cy);
          ctx.lineTo(cx + b, cy + 48);
          ctx.stroke();
        }
      } else if (pr.type === 'banner') {
        const wave = Math.sin(t * 2.4 + pr.x * 0.02) * 5;
        ctx.fillStyle = '#5d1430';
        ctx.beginPath();
        ctx.moveTo(pr.x - 16, pr.y);
        ctx.lineTo(pr.x + 16, pr.y);
        ctx.lineTo(pr.x + 16 + wave, pr.y + pr.h);
        ctx.lineTo(pr.x + wave * 0.6, pr.y + pr.h - 18);
        ctx.lineTo(pr.x - 16 + wave, pr.y + pr.h);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = biome.stoneRim;
        ctx.fillRect(pr.x - 20, pr.y - 4, 40, 6);
      }
    }
  }

  _drawTorches(ctx, torches, t, biome) {
    for (const tr of torches) {
      const flick = 0.88 + Math.sin(t * 14 + tr.phase) * 0.1 + Math.cos(t * 23 + tr.phase) * 0.05;
      const rad = 118 * flick;
      const glow = ctx.createRadialGradient(tr.x, tr.y - 12, 4, tr.x, tr.y - 12, rad);
      glow.addColorStop(0, 'rgba(255, 224, 130, 0.56)');
      glow.addColorStop(0.35, 'rgba(255, 136, 44, 0.25)');
      glow.addColorStop(1, 'rgba(255, 110, 30, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y - 12, rad, 0, Math.PI * 2);
      ctx.fill();

      // Iron wall sconce
      ctx.fillStyle = '#362752';
      ctx.fillRect(tr.x - 4, tr.y - 4, 8, 22);
      ctx.fillRect(tr.x - 8, tr.y - 6, 16, 5);
      // Flame tongue
      ctx.fillStyle = biome.torchColor;
      ctx.beginPath();
      ctx.ellipse(tr.x, tr.y - 14, 7 * flick, 13 * flick, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5b8';
      ctx.beginPath();
      ctx.ellipse(tr.x, tr.y - 12, 3.5 * flick, 7 * flick, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawSolids(ctx, solids, biome, camX = 0, camY = 0, viewW = 1280, viewH = 720, worldH = 760) {
    const viewBottom = camY + viewH + 80;
    if (viewBottom > worldH - 24) {
      ctx.fillStyle = biome.stoneDark;
      ctx.fillRect(camX - 80, worldH - 24, viewW + 160, viewBottom - (worldH - 24));
    }
    if (camX < 0) {
      const wallX = camX - 60;
      const wallW = -wallX + 2;
      const wallTop = Math.min(0, camY - 40);
      const wallH = Math.max(worldH, viewBottom) - wallTop;
      ctx.fillStyle = biome.stoneDark;
      ctx.fillRect(wallX, wallTop, wallW, wallH);
      ctx.fillStyle = biome.stoneMid;
      ctx.fillRect(-10, wallTop, 10, wallH);
      ctx.fillStyle = biome.stoneRim;
      ctx.fillRect(-3, wallTop, 3, wallH);
    }
    for (const s of solids) {
      if (s.x < -50 || s.w < 10) continue;
      const drawH = s.y + s.h >= worldH - 28 ? Math.max(s.h, viewBottom - s.y) : s.h;
      ctx.fillStyle = biome.stoneDark;
      ctx.fillRect(s.x, s.y, s.w, drawH);

      // Textured brick bands near top edge
      ctx.fillStyle = biome.stoneMid;
      ctx.fillRect(s.x, s.y, s.w, Math.min(26, drawH));

      // Top rim moonlit highlight
      ctx.fillStyle = biome.stoneRim;
      ctx.fillRect(s.x, s.y, s.w, 5);

      // Subtle masonry brick grid
      ctx.strokeStyle = 'rgba(110, 92, 165, 0.14)';
      ctx.lineWidth = 1.5;
      const maxRows = Math.min(4, Math.floor(s.h / 28));
      for (let r = 0; r < maxRows; r++) {
        const by = s.y + 8 + r * 26;
        ctx.beginPath();
        ctx.moveTo(s.x, by);
        ctx.lineTo(s.x + s.w, by);
        ctx.stroke();
        const off = (r % 2) * 24;
        for (let bx = s.x + off; bx < s.x + s.w; bx += 48) {
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx, Math.min(s.y + s.h, by + 26));
          ctx.stroke();
        }
      }
    }
  }

  _drawBridges(ctx, bridges) {
    for (const b of bridges) {
      ctx.fillStyle = '#472a28';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = '#75463b';
      ctx.fillRect(b.x, b.y, b.w, 4);
      // Iron rivets & vertical support posts
      ctx.fillStyle = '#2d234a';
      ctx.fillRect(b.x + 6, b.y, 6, b.h + 4);
      ctx.fillRect(b.x + b.w - 12, b.y, 6, b.h + 4);
    }
  }

  _drawSpikes(ctx, spikes) {
    for (const sp of spikes) {
      const count = Math.max(3, Math.floor(sp.w / 14));
      const sw = sp.w / count;
      for (let i = 0; i < count; i++) {
        const sx = sp.x + i * sw;
        ctx.fillStyle = '#5c4b7d';
        ctx.beginPath();
        ctx.moveTo(sx, sp.y + sp.h);
        ctx.lineTo(sx + sw * 0.5, sp.y);
        ctx.lineTo(sx + sw, sp.y + sp.h);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#c4f0ff';
        ctx.beginPath();
        ctx.moveTo(sx + sw * 0.5, sp.y);
        ctx.lineTo(sx + sw * 0.72, sp.y + sp.h * 0.65);
        ctx.lineTo(sx + sw * 0.5, sp.y + sp.h * 0.55);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  _drawPortal(ctx, portal, t) {
    const cx = portal.x + portal.w * 0.5;
    const cy = portal.y + portal.h * 0.5;
    // Stone arch frame
    ctx.fillStyle = '#241840';
    ctx.beginPath();
    ctx.roundRect(portal.x - 10, portal.y - 10, portal.w + 20, portal.h + 10, [32, 32, 0, 0]);
    ctx.fill();
    ctx.strokeStyle = portal.locked ? '#ff3355' : '#3ef2ff';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Swirling inner vortex
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, portal.h * 0.58);
    if (portal.locked) {
      g.addColorStop(0, '#ff8599');
      g.addColorStop(0.5, 'rgba(220, 30, 70, 0.55)');
      g.addColorStop(1, 'rgba(30, 8, 28, 0.9)');
    } else {
      g.addColorStop(0, '#e8ffff');
      g.addColorStop(0.45, 'rgba(56, 232, 255, 0.85)');
      g.addColorStop(1, 'rgba(18, 42, 84, 0.92)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(portal.x, portal.y, portal.w, portal.h, [24, 24, 0, 0]);
    ctx.fill();

    // Floating rune ring
    ctx.strokeStyle = portal.locked ? 'rgba(255, 110, 130, 0.6)' : 'rgba(180, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 16 + Math.sin(t * 4) * 3, 30 + Math.cos(t * 3) * 3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  _drawPickups(ctx, pickups, t) {
    for (const pk of pickups) {
      const y = pk.y + Math.sin(pk.bob) * 4;
      if (pk.kind === 'cell') {
        // Signature Dead Cells glowing cyan Cell!
        const g = ctx.createRadialGradient(pk.x, y, 2, pk.x, y, 16);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.35, '#3ef2ff');
        g.addColorStop(1, 'rgba(30, 190, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pk.x, y, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e0ffff';
        ctx.beginPath();
        ctx.arc(pk.x, y, 5, 0, Math.PI * 2);
        ctx.fill();
      } else if (pk.kind === 'scroll') {
        const g = ctx.createRadialGradient(pk.x, y, 2, pk.x, y, 28);
        g.addColorStop(0, 'rgba(255, 230, 120, 0.85)');
        g.addColorStop(1, 'rgba(255, 170, 40, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pk.x, y, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe599';
        ctx.strokeStyle = '#ff9922';
        ctx.lineWidth = 2;
        ctx.fillRect(pk.x - 10, y - 13, 20, 26);
        ctx.strokeRect(pk.x - 10, y - 13, 20, 26);
        ctx.fillStyle = '#d9263e';
        ctx.fillRect(pk.x - 10, y - 2, 20, 4);
      } else if (pk.kind === 'food') {
        const g = ctx.createRadialGradient(pk.x, y, 2, pk.x, y, 22);
        g.addColorStop(0, 'rgba(80, 255, 160, 0.65)');
        g.addColorStop(1, 'rgba(40, 220, 120, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pk.x, y, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e07a3d';
        ctx.beginPath();
        ctx.ellipse(pk.x, y, 12, 8, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff5e0';
        ctx.fillRect(pk.x + 8, y - 2, 7, 4);
      }
    }
  }

  _drawPrisoner(ctx, p, t) {
    ctx.save();
    if (p.invulnTimer > 0 && p.rollTimer <= 0 && Math.floor(t * 22) % 2 === 0) {
      ctx.globalAlpha = 0.5;
    }

    // Flowing Crimson Scarf ribbon with fluttering tattered tail
    ctx.strokeStyle = '#dc1e3e';
    ctx.lineCap = 'round';
    for (let i = 0; i < p.scarf.length - 1; i++) {
      ctx.lineWidth = Math.max(2, 7 - i * 1.0);
      ctx.beginPath();
      ctx.moveTo(p.scarf[i].x, p.scarf[i].y);
      ctx.lineTo(p.scarf[i + 1].x, p.scarf[i + 1].y);
      ctx.stroke();
    }

    const cx = p.x + p.w * 0.5;
    const cy = p.y + p.h * 0.5;
    ctx.translate(cx, cy);
    if (p.rollTimer > 0) {
      ctx.rotate(p.facing * (1 - p.rollTimer / 0.3) * Math.PI * 2);
    }
    ctx.scale(p.facing, 1);

    const moving = p.onGround && Math.abs(p.vx) > 20;
    const stride = moving ? Math.sin(p.runCycle) * 7 : 0;
    const lean = moving ? 0.14 : 0;
    ctx.rotate(lean);

    // Back tattered dark cloak
    ctx.fillStyle = '#25173d';
    ctx.beginPath();
    ctx.moveTo(-6, -10);
    ctx.lineTo(-14 - Math.abs(stride) * 0.4, 15);
    ctx.lineTo(-3, 12);
    ctx.closePath();
    ctx.fill();

    // Boots & animated legs
    ctx.strokeStyle = '#1b142e';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-3, 7);
    ctx.lineTo(-5 + stride * 0.7, 20);
    ctx.moveTo(3, 7);
    ctx.lineTo(5 - stride * 0.7, 20);
    ctx.stroke();
    ctx.fillStyle = '#5a3f75';
    ctx.fillRect(-7 + stride * 0.7, 17, 6, 5);
    ctx.fillRect(3 - stride * 0.7, 17, 6, 5);

    // Ivory linen prisoner tunic & crimson sash
    ctx.fillStyle = '#efe7d8';
    ctx.beginPath();
    ctx.moveTo(-7, -9);
    ctx.lineTo(7, -9);
    ctx.lineTo(9, 10);
    ctx.lineTo(-9, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e62646';
    ctx.fillRect(-9, -10, 18, 5);
    ctx.fillRect(-8, 3, 16, 4);

    // Blazing Homunculus Smoke-Flame Head (tapered organic Dead Cells flame!)
    const f1 = Math.sin(t * 24) * 2.5;
    const f2 = Math.cos(t * 19) * 2;
    const fg = ctx.createRadialGradient(0, -17, 2, 0, -19, 18);
    fg.addColorStop(0, 'rgba(255, 245, 160, 0.9)');
    fg.addColorStop(0.45, 'rgba(255, 126, 36, 0.55)');
    fg.addColorStop(1, 'rgba(180, 24, 72, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(0, -18, 17, 0, Math.PI * 2);
    ctx.fill();

    // Dark violet-crimson outer smoke flame
    ctx.fillStyle = '#240f36';
    ctx.beginPath();
    ctx.moveTo(-7, -10);
    ctx.quadraticCurveTo(-10, -19, -4 + f2 * 0.5, -26);
    ctx.quadraticCurveTo(-1, -33, 2 + f1 * 0.6, -29);
    ctx.quadraticCurveTo(9, -22, 7, -10);
    ctx.closePath();
    ctx.fill();

    // Fiery inner amber-gold flame core
    ctx.fillStyle = '#ff9824';
    ctx.beginPath();
    ctx.moveTo(-5, -11);
    ctx.quadraticCurveTo(-6, -19, 0 + f1 * 0.4, -26);
    ctx.quadraticCurveTo(6, -19, 5, -11);
    ctx.closePath();
    ctx.fill();

    // Sharp glowing cyclops eye
    ctx.fillStyle = '#fff9c4';
    ctx.beginPath();
    ctx.ellipse(2.5, -16, 3.2, 2.2, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Forearm & gleaming steel broadsword with crossguard
    const swAng = p.attackTimer > 0 ? -0.9 : 0.35;
    ctx.save();
    ctx.translate(6, -1);
    ctx.rotate(swAng);
    ctx.fillStyle = '#5d4a7a';
    ctx.fillRect(-2, -6, 4, 12);
    ctx.fillStyle = p.attackTimer > 0 ? '#fff0a8' : '#b4f6ff';
    ctx.beginPath();
    ctx.moveTo(1, -3);
    ctx.lineTo(22, -1);
    ctx.lineTo(25, 0);
    ctx.lineTo(22, 2);
    ctx.lineTo(1, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Dodge-roll invulnerability cyan halo
    if (p.rollTimer > 0) {
      ctx.strokeStyle = 'rgba(62, 242, 255, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawEnemy(ctx, e, t) {
    ctx.save();
    const cx = e.x + e.w * 0.5;
    const cy = e.y + e.h * 0.5;

    // Warden flaming aura ring
    if (e.kind === 'warden' && e.auraTimer > 0) {
      const ag = ctx.createRadialGradient(cx, cy, 18, cx, cy, 106);
      ag.addColorStop(0, 'rgba(255, 45, 85, 0.08)');
      ag.addColorStop(0.75, 'rgba(255, 55, 80, 0.38)');
      ag.addColorStop(1, 'rgba(255, 160, 60, 0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(cx, cy, 106, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ff5c7a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 98 + Math.sin(t * 20) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Telegraph exclamation
    if (e.state === 'tele_slam' || e.state === 'tele_leap') {
      ctx.fillStyle = '#ffd166';
      ctx.font = '900 22px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', cx, e.y - 16);
    }

    ctx.translate(cx, cy);
    ctx.scale(e.facing, 1);

    const flash = e.hurtFlash > 0;
    const bob = Math.sin(t * 7 + e.x * 0.04) * 1.5;
    ctx.translate(0, bob);

    if (e.kind === 'warden') {
      // Towering Armored Elite Crypt Warden
      ctx.fillStyle = flash ? '#ffffff' : '#2a122e';
      ctx.beginPath();
      ctx.moveTo(-26, -38);
      ctx.lineTo(26, -38);
      ctx.lineTo(32, 42);
      ctx.lineTo(-32, 42);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = flash ? '#ffffff' : '#4a1b3d';
      ctx.beginPath();
      ctx.moveTo(-22, -38);
      ctx.lineTo(-34, -64);
      ctx.lineTo(-8, -46);
      ctx.lineTo(8, -46);
      ctx.lineTo(32, -64);
      ctx.lineTo(22, -38);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(4, -32, 16, 6);
      ctx.fillStyle = '#ff5d38';
      ctx.fillRect(20, -14, 14, 48);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(27, -14, 12, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'archer') {
      ctx.fillStyle = flash ? '#ffffff' : '#1b3838';
      ctx.beginPath();
      ctx.moveTo(-4, -24);
      ctx.lineTo(10, -16);
      ctx.lineTo(13, 22);
      ctx.lineTo(-14, 22);
      ctx.lineTo(-12, -12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#438982';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#0c161e';
      ctx.fillRect(-1, -17, 10, 9);
      ctx.fillStyle = '#6cf8ff';
      ctx.fillRect(4, -14, 4, 3);
      ctx.strokeStyle = '#d9a464';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(10, -1, 14, -1.2, 1.2);
      ctx.stroke();
      ctx.strokeStyle = '#ff6b8a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(6, -1);
      ctx.lineTo(25, -1);
      ctx.stroke();
    } else if (e.kind === 'shield') {
      ctx.fillStyle = flash ? '#ffffff' : '#223354';
      ctx.beginPath();
      ctx.moveTo(-12, -26);
      ctx.lineTo(10, -26);
      ctx.lineTo(14, 26);
      ctx.lineTo(-14, 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4c6594';
      ctx.beginPath();
      ctx.moveTo(-12, -26);
      ctx.lineTo(0, -34);
      ctx.lineTo(12, -26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff4d6d';
      ctx.fillRect(3, -19, 6, 3);
      ctx.fillStyle = '#6384b0';
      ctx.strokeStyle = '#d4f3ff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(9, -20);
      ctx.lineTo(20, -16);
      ctx.lineTo(19, 14);
      ctx.lineTo(12, 22);
      ctx.lineTo(8, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (e.kind === 'knight') {
      ctx.fillStyle = flash ? '#ffffff' : '#3a1642';
      ctx.beginPath();
      ctx.moveTo(-15, -24);
      ctx.lineTo(15, -24);
      ctx.lineTo(17, 26);
      ctx.lineTo(-17, 26);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#752c78';
      ctx.beginPath();
      ctx.moveTo(-10, -24);
      ctx.lineTo(-17, -37);
      ctx.lineTo(-4, -27);
      ctx.lineTo(6, -27);
      ctx.lineTo(16, -37);
      ctx.lineTo(11, -24);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff5d38';
      ctx.fillRect(4, -18, 7, 4);
      ctx.fillStyle = '#ff4d6d';
      ctx.fillRect(14, -22, 6, 36);
    } else {
      ctx.fillStyle = flash ? '#ffffff' : (e.kind === 'ghoul' ? '#4a1b34' : '#2f1e4a');
      ctx.beginPath();
      ctx.moveTo(-10, -22);
      ctx.lineTo(9, -20);
      ctx.lineTo(13, 22);
      ctx.lineTo(-13, 22);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff4d6d';
      ctx.fillRect(3, -15, 5, 3);
      ctx.fillStyle = '#d8e8ff';
      ctx.beginPath();
      ctx.moveTo(10, -4);
      ctx.lineTo(24, -12);
      ctx.lineTo(21, 3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    if (e.kind !== 'warden' && e.hp < e.maxHp) {
      const bw = 34;
      const bx = cx - bw * 0.5;
      const by = e.y - 10;
      ctx.fillStyle = 'rgba(10, 6, 20, 0.85)';
      ctx.fillRect(bx, by, bw, 5);
      ctx.fillStyle = '#ff3355';
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), 5);
    }
  }

  _drawSlashes(ctx, slashes) {
    for (const sl of slashes) {
      const ratio = sl.life / sl.maxLife;
      ctx.save();
      ctx.translate(sl.x, sl.y);
      ctx.scale(sl.facing, 1);
      ctx.globalAlpha = Math.min(1, ratio * 1.4);
      const isCrit = sl.step === 3;
      const rad = isCrit ? 48 : 36;
      ctx.strokeStyle = isCrit ? '#ff3355' : sl.step === 2 ? '#ffaa33' : '#3ef2ff';
      ctx.lineWidth = isCrit ? 12 * ratio : 8 * ratio;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-8, 0, rad, -1.15, 1.15);
      ctx.stroke();

      ctx.strokeStyle = '#fff9d6';
      ctx.lineWidth = isCrit ? 5 * ratio : 3 * ratio;
      ctx.beginPath();
      ctx.arc(-6, 0, rad - 3, -0.95, 0.95);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawProjectiles(ctx, projectiles) {
    for (const pr of projectiles) {
      ctx.save();
      const glowColor = pr.friendly ? '#3ef2ff' : '#ff3355';
      window.GamesParkGraphics?.drawGlow(
        ctx,
        pr.x + pr.w * 0.5,
        pr.y + pr.h * 0.5,
        Math.max(12, Math.max(pr.w, pr.h) * 0.9),
        glowColor,
        0.48
      );
      ctx.fillStyle = pr.friendly ? '#7ef8ff' : '#ff5c7a';
      ctx.fillRect(pr.x, pr.y, pr.w, pr.h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(pr.x + (pr.vx > 0 ? pr.w - 6 : 0), pr.y + 1, 6, pr.h - 2);
      ctx.restore();
    }
  }

  _drawGrenades(ctx, grenades, t) {
    for (const g of grenades) {
      ctx.save();
      ctx.fillStyle = '#251a3b';
      ctx.strokeStyle = '#ff9933';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(g.x + 7, g.y + 7, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Glowing fuse spark
      ctx.fillStyle = Math.floor(t * 24) % 2 === 0 ? '#fff4b0' : '#ff4d38';
      ctx.beginPath();
      ctx.arc(g.x + 7, g.y - 1, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawShockwaves(ctx, shockwaves) {
    for (const sw of shockwaves) {
      ctx.save();
      const alpha = Math.max(0, Math.min(1, sw.life / sw.maxLife));
      ctx.globalAlpha = alpha;
      if (sw.waveVx) {
        // Warden creeping fire pillar wave
        const g = ctx.createLinearGradient(sw.x, sw.y - 46, sw.x, sw.y);
        g.addColorStop(0, '#fff4b0');
        g.addColorStop(0.45, '#ff7733');
        g.addColorStop(1, '#c81d4e');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(sw.x - 16, sw.y);
        ctx.quadraticCurveTo(sw.x, sw.y - 54, sw.x + 16, sw.y);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 6 * alpha;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawBossBar(ctx, W, warden) {
    const bw = Math.min(360, W - 40);
    const bx = (W - bw) * 0.5;
    const by = 52;
    ctx.save();
    ctx.fillStyle = 'rgba(12, 6, 22, 0.85)';
    ctx.strokeStyle = 'rgba(255, 77, 109, 0.72)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, 16, 8);
    ctx.fill();
    ctx.stroke();
    const frac = Math.max(0, warden.hp / warden.maxHp);
    const grad = ctx.createLinearGradient(bx, by, bx + bw, by);
    grad.addColorStop(0, '#c81d4e');
    grad.addColorStop(1, '#ff8533');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(bx + 2, by + 2, (bw - 4) * frac, 12, 6);
    ctx.fill();

    ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffe5ea';
    ctx.textAlign = 'center';
    ctx.fillText('ELITE CRYPT WARDEN', W * 0.5, by - 5);
    ctx.restore();
  }
}
