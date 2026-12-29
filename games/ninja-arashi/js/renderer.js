// Ninja Arashi: Shadow Blade — High-Contrast Silhouette Japanese Moon & Pagoda Renderer

export class ShinobiRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.viewW = 960;
    this.viewH = 540;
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
    if (!this._gfxUnsub && window.GamesParkGraphics?.onChange) this._bindGraphics();
    const ctx = this.ctx;
    const W = this.viewW;
    const H = this.viewH;
    const insets = window.GamesParkLandscape && typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
      ? window.GamesParkLandscape.getSafePlayInsets()
      : { top: 0, bottom: 0, left: 0, right: 0 };
    const scale = Math.max(H / 540, W / 1180);
    const camW = W / scale;
    const liftY = insets.bottom > 0 ? Math.round(insets.bottom * 0.68) : 0;
    const worldOffsetY = H - liftY - 540 * scale;
    const bottomWorldY = (H - worldOffsetY) / scale + 60;
    const minCamX = insets.left > 0 ? -Math.round(((insets.left + 28) / scale) * 0.72) : 0;

    // Dramatic Japanese Crimson / Bamboo Jade / Indigo Moon Sky
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, S.realm.skyTop);
    sky.addColorStop(0.56, S.realm.skyMid);
    sky.addColorStop(1, S.realm.skyLow);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    const sx = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0;
    const sy = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0;
    ctx.translate(sx, worldOffsetY + sy);
    ctx.scale(scale, scale);

    const camX = Math.max(minCamX, Math.min(Math.max(minCamX, S.realm.width - camW), S.player.x - camW * 0.34));
    const minWorldX = Math.min(0, camX) - 60;

    // Dramatic Giant Moon + Parallax Pagodas & Towering Bamboo Grove
    this._drawMoonAndParallax(ctx, camX, camW, S);

    // World Space
    ctx.save();
    ctx.translate(-camX, 0);

    // Hanging Rope Bridges
    for (const br of S.realm.bridges) {
      this._drawRopeBridge(ctx, br);
    }

    // Pure-Black High-Contrast Terrain Cliffs & Grass Blades
    for (const s of S.realm.solids) {
      if (s.x + s.w < camX - 60 || s.x > camX + camW + 60) continue;
      this._drawSilhouetteCliff(ctx, s, bottomWorldY, minWorldX);
    }

    // Floor Spikes
    for (const sp of S.realm.spikes) {
      this._drawSpikes(ctx, sp);
    }

    // Spinning Sawblades
    for (const sb of S.sawblades) {
      this._drawSawblade(ctx, sb);
    }

    // Arrow Traps
    for (const at of S.arrowTraps) {
      this._drawArrowTrap(ctx, at);
    }

    // Wood Crates
    for (const c of S.crates) {
      if (c.broken) continue;
      ctx.fillStyle = '#1c120d';
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(c.x + 1.5, c.y + 1.5, c.w - 3, c.h - 3);
      ctx.beginPath();
      ctx.moveTo(c.x + 4, c.y + 4);
      ctx.lineTo(c.x + c.w - 4, c.y + c.h - 4);
      ctx.stroke();
    }

    // Glowing Cyan Shrine Checkpoints (exact look from frame_7_44.png!)
    for (const sh of S.shrines) {
      this._drawShrine(ctx, sh, S.elapsed);
    }

    // Torii Exit Gate
    this._drawToriiGate(ctx, S.realm.width - 125, S.realm.solids[S.realm.solids.length - 1].y, S.elapsed);

    // Ancient Scrolls
    for (const sc of S.scrolls) {
      if (sc.collected) continue;
      this._drawScroll(ctx, sc);
    }

    // Shadow Samurai & Archers
    for (const e of S.enemies) {
      if (e.dead || e.x < camX - 90 || e.x > camX + camW + 90) continue;
      this._drawShadowEnemy(ctx, e);
    }

    // Dash-Slash Afterimages
    for (const af of S.afterimages) {
      ctx.save();
      ctx.globalAlpha = (af.life / af.maxLife) * 0.45;
      ctx.translate(af.x, af.y);
      ctx.scale(af.facing, 1);
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(-10, -44, 20, 42);
      ctx.restore();
    }

    // Shinobi Arashi + Fluttering Red Scarf!
    this._drawShinobi(ctx, S.player, S.elapsed);

    // Projectiles (Spinning Shurikens & Arrows)
    for (const pr of S.projectiles) {
      if (pr.kind === 'shuriken') {
        ctx.save();
        ctx.translate(pr.x, pr.y);
        ctx.rotate(pr.rot);
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
          ctx.lineTo(Math.cos(a + 0.4) * 3.5, Math.sin(a + 0.4) * 3.5);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.strokeStyle = '#090507';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(pr.x - Math.sign(pr.vx) * 16, pr.y);
        ctx.lineTo(pr.x + Math.sign(pr.vx) * 8, pr.y);
        ctx.stroke();
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(pr.x + Math.sign(pr.vx) * 8, pr.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Particles
    for (const pt of S.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Float Combat Text
    ctx.font = '900 13px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    for (const ft of S.floatTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = '#050406';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
    ctx.restore();

    // Drifting Sakura Blossoms / Mist Leaves
    ctx.save();
    ctx.fillStyle = S.realm.theme === 'bamboo' ? '#fbcfe8' : '#fda4af';
    for (const pt of S.petals) {
      const px = (pt.x / 1400) * W;
      const py = (pt.y / 680) * H;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(pt.rot);
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.ellipse(0, 0, pt.r, pt.r * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    window.GamesParkGraphics?.drawCinematicGrade(ctx, W, H, 'default');
  }

  _drawMoonAndParallax(ctx, camX, camW, S) {
    // Huge Atmospheric Japanese Moon
    const mx = camW * 0.68 - camX * 0.03;
    const my = 152;
    const mg = ctx.createRadialGradient(mx, my, 24, mx, my, 175);
    mg.addColorStop(0, S.realm.moonColor);
    mg.addColorStop(0.42, S.realm.moonGlow);
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, 175, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = S.realm.moonColor;
    ctx.beginPath();
    ctx.arc(mx, my, 66, 0, Math.PI * 2);
    ctx.fill();

    // Distant Layered Mountain & Pagoda Silhouette (parallax 0.16)
    const pOff = -(camX * 0.16) % 520;
    ctx.fillStyle = S.realm.theme === 'bamboo' ? 'rgba(22, 46, 36, 0.55)' : 'rgba(20, 6, 12, 0.52)';
    for (let x = pOff - 520; x < camW + 520; x += 520) {
      ctx.beginPath();
      ctx.moveTo(x, 540);
      ctx.lineTo(x + 140, 260);
      ctx.lineTo(x + 310, 390);
      ctx.lineTo(x + 440, 290);
      ctx.lineTo(x + 540, 540);
      ctx.closePath();
      ctx.fill();

      // Tiered Japanese Pagoda Silhouette
      const px = x + 390;
      ctx.fillRect(px - 22, 225, 44, 100);
      for (let tier = 0; tier < 3; tier++) {
        const ty = 225 + tier * 28;
        const tw = 34 + tier * 10;
        ctx.beginPath();
        ctx.moveTo(px - tw, ty);
        ctx.quadraticCurveTo(px, ty - 18, px + tw, ty);
        ctx.lineTo(px + tw - 8, ty + 8);
        ctx.lineTo(px - tw + 8, ty + 8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillRect(px - 2, 186, 4, 38);
    }

    // Tall Silhouetted Bamboo Forest Stalks (matching frame_7_30.png & frame_7_44.png!)
    const bOff = -(camX * 0.38) % 240;
    ctx.fillStyle = S.realm.theme === 'bamboo' ? 'rgba(12, 32, 24, 0.65)' : 'rgba(12, 4, 9, 0.42)';
    for (let x = bOff - 240; x < camW + 240; x += 240) {
      for (const bx of [24, 64, 118, 174, 212]) {
        const bw = bx === 118 ? 11 : 7;
        ctx.fillRect(x + bx, 0, bw, 520);
      }
    }
  }

  _drawSilhouetteCliff(ctx, s, bottomWorldY = 600, minWorldX = 0) {
    const drawX = s.x <= 0 && minWorldX < s.x ? minWorldX : s.x;
    const drawW = s.w + (s.x - drawX);
    const drawH = Math.max(s.h, bottomWorldY - s.y);
    ctx.fillStyle = '#050407';
    ctx.fillRect(drawX, s.y, drawW, drawH);
    // Razor-sharp grass tufts along cliff rim
    ctx.strokeStyle = '#050407';
    ctx.lineWidth = 2.4;
    for (let gx = drawX + 8; gx < drawX + drawW - 8; gx += 18) {
      ctx.beginPath();
      ctx.moveTo(gx, s.y);
      ctx.lineTo(gx - 4, s.y - 9);
      ctx.moveTo(gx + 3, s.y);
      ctx.lineTo(gx + 7, s.y - 11);
      ctx.stroke();
    }
  }

  _drawRopeBridge(ctx, br) {
    ctx.strokeStyle = '#09060a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(br.x, br.y);
    ctx.quadraticCurveTo(br.x + br.w * 0.5, br.y + 10, br.x + br.w, br.y);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(br.x, br.y - 24);
    ctx.quadraticCurveTo(br.x + br.w * 0.5, br.y - 12, br.x + br.w, br.y - 24);
    ctx.stroke();
    for (let x = br.x + 12; x < br.x + br.w; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, br.y - 18);
      ctx.lineTo(x, br.y + 4);
      ctx.stroke();
    }
  }

  _drawSpikes(ctx, sp) {
    ctx.fillStyle = '#050407';
    const step = 12;
    for (let x = sp.x; x < sp.x + sp.w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, sp.y);
      ctx.lineTo(x + step * 0.5, sp.y - 18);
      ctx.lineTo(x + step, sp.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.arc(x + step * 0.5, sp.y - 16, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#050407';
    }
  }

  _drawSawblade(ctx, sb) {
    ctx.save();
    ctx.translate(sb.x, sb.y);
    ctx.rotate(sb.angle);
    ctx.fillStyle = '#09070c';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const teeth = 10;
    for (let i = 0; i < teeth * 2; i++) {
      const r = i % 2 === 0 ? sb.r : sb.r * 0.65;
      const a = (i * Math.PI) / teeth;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawArrowTrap(ctx, at) {
    ctx.fillStyle = '#050407';
    ctx.fillRect(at.x - 10, at.y - 12, 20, 24);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(at.x + at.dir * 8, at.y - 3, 5, 6);
  }

  _drawShrine(ctx, sh, t) {
    ctx.save();
    // Glowing cyan spirit shrine (directly matching frame_7_44.png!)
    if (sh.lit) {
      const pulse = 0.8 + Math.sin(t * 7) * 0.2;
      const g = ctx.createRadialGradient(sh.x, sh.y - 36, 4, sh.x, sh.y - 36, 75);
      g.addColorStop(0, `rgba(34, 211, 238, ${0.85 * pulse})`);
      g.addColorStop(0.5, 'rgba(6, 182, 212, 0.25)');
      g.addColorStop(1, 'rgba(6, 182, 212, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sh.x, sh.y - 36, 75, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#050407';
    ctx.fillRect(sh.x - 10, sh.y - 64, 20, 64);
    ctx.fillRect(sh.x - 16, sh.y - 68, 32, 8);
    ctx.fillStyle = sh.lit ? '#67e8f9' : '#334155';
    ctx.fillRect(sh.x - 4, sh.y - 48, 8, 22);
    ctx.restore();
  }

  _drawToriiGate(ctx, x, y, t) {
    const pulse = 0.8 + Math.sin(t * 5) * 0.2;
    const g = ctx.createRadialGradient(x, y - 54, 8, x, y - 54, 96);
    g.addColorStop(0, `rgba(251, 191, 36, ${0.65 * pulse})`);
    g.addColorStop(0.5, 'rgba(225, 29, 72, 0.25)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y - 54, 96, 0, Math.PI * 2);
    ctx.fill();

    // Silhouette Torii Shrine Gate
    ctx.fillStyle = '#050407';
    ctx.fillRect(x - 36, y - 96, 10, 96);
    ctx.fillRect(x + 26, y - 96, 10, 96);
    ctx.fillRect(x - 48, y - 96, 96, 10);
    ctx.fillRect(x - 54, y - 110, 108, 9);
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(x - 46, y - 94, 92, 3);
  }

  _drawScroll(ctx, sc) {
    const py = sc.y + Math.sin(sc.bob) * 5;
    ctx.save();
    window.GamesParkGraphics?.drawGlow(ctx, sc.x, py, 24, '#fbbf24', 0.55);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(sc.x - 8, py - 11, 16, 22);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(sc.x - 10, py - 12, 20, 4);
    ctx.fillRect(sc.x - 10, py + 8, 20, 4);
    ctx.restore();
  }

  _drawShadowEnemy(ctx, e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(e.facing, 1);
    ctx.fillStyle = '#050407';
    // Ronin conical hat + cloak
    ctx.beginPath();
    ctx.moveTo(-20, -44);
    ctx.lineTo(0, -58);
    ctx.lineTo(20, -44);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-10, -44, 20, 44);
    // Glowing crimson eyes
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(4, -40, 4, 2.5);
    // Weapon
    ctx.strokeStyle = '#050407';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(6, -26);
    ctx.lineTo(28, e.kind === 'archer' ? -30 : -18);
    ctx.stroke();
    ctx.restore();
  }

  _drawShinobi(ctx, p, t) {
    // Iconic Fluttering Crimson Red Scarf!
    if (p.scarf.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.scarf[0].x, p.scarf[0].y);
      for (let i = 1; i < p.scarf.length; i++) {
        ctx.lineTo(p.scarf[i].x, p.scarf[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.invuln > 0 && p.dashTimer <= 0 && Math.floor(t * 18) % 2 === 0) ctx.globalAlpha = 0.45;
    ctx.scale(p.facing, 1);

    // Pure-Black Shadow Shinobi Silhouette
    const stride = p.grounded ? Math.sin(p.runCycle) * 10 : 6;
    ctx.strokeStyle = '#050407';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-3, -20);
    ctx.lineTo(-5 + stride, -2);
    ctx.moveTo(3, -20);
    ctx.lineTo(5 - stride, -2);
    ctx.stroke();

    // Torso & Head Cowl
    ctx.fillStyle = '#050407';
    ctx.beginPath();
    ctx.moveTo(-8, -42);
    ctx.lineTo(8, -42);
    ctx.lineTo(10, -18);
    ctx.lineTo(-10, -18);
    ctx.closePath();
    ctx.fill();

    // Conical Shinobi Hat
    ctx.beginPath();
    ctx.moveTo(-18, -44);
    ctx.lineTo(0, -56);
    ctx.lineTo(18, -44);
    ctx.closePath();
    ctx.fill();

    // Fierce White Shinobi Eye
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(3, -41, 4.5, 2.5);

    // Katana Blade across back OR blazing forward during Lightning Dash-Slash!
    if (p.dashTimer > 0) {
      window.GamesParkGraphics?.drawGlow(ctx, 18, -28, 38, '#f43f5e', 0.55);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-26, -28);
      ctx.lineTo(48, -28);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-26, -28);
      ctx.lineTo(48, -28);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#050407';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-16, -24);
      ctx.lineTo(24, -40);
      ctx.stroke();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(4, -32);
      ctx.lineTo(24, -40);
      ctx.stroke();
    }

    ctx.restore();
  }
}
