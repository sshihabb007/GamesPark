// Teslagrad: Polarity Tower — Hand-Painted European Steampunk HiDPI Canvas Renderer
// Inspired by layered slate-blue brickwork, arched glass domes, bronze copper coils,
// crackling Red (+) & Blue (−) electromagnetic field bands, and clockwork birds.

import { COLORS } from './engine.js';

export class TeslaRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.width = 960;
    this.height = 540;
    this.dpr = 1;
    this.wakeTrail = [];
    this._bgCacheSeed = 1;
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
    const w = Math.max(320, Math.floor(width || window.innerWidth || 960));
    const h = Math.max(240, Math.floor(height || window.innerHeight || 540));
    const dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.dpr = dpr;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
  }

  _computeScale(levelHeight = 960) {
    const baseScale = Math.max(0.68, Math.min(1.18, Math.min(this.width / 920, this.height / 570)));
    const minForHeight = levelHeight > 0 ? this.height / levelHeight : 0.68;
    return Math.max(baseScale, Math.min(1.22, minForHeight));
  }

  _updateCamera(S, viewW, viewH, scale) {
    const L = S.level;
    const p = S.player;
    const insets =
      typeof window !== 'undefined' &&
      window.GamesParkLandscape &&
      typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
        ? window.GamesParkLandscape.getSafePlayInsets()
        : { top: 0, bottom: 0, left: 0, right: 0 };
    const leftLead = insets.left > 0 ? Math.min(viewW * 0.2, (insets.left * 0.85) / scale) : 0;
    const bottomLift = insets.bottom > 0 ? (insets.bottom * 0.68) / scale : 0;
    const yBias = insets.bottom > 0 ? 0.44 : 0.54;

    const lookAhead = p.facing * 95;
    const targetX = p.x + p.w * 0.5 + lookAhead - viewW * 0.44;
    const targetY = p.y + p.h * 0.5 - viewH * yBias;

    const minX = -leftLead;
    const maxX = Math.max(0, L.width - viewW);
    const maxY = Math.max(0, L.height - viewH) + bottomLift;
    const clampedX = Math.max(minX, Math.min(maxX, targetX));
    const clampedY = Math.max(0, Math.min(maxY, targetY));

    // Smooth camera chase (snappy on initial frame if far away)
    if (S.elapsedSec < 0.08 || Math.hypot(clampedX - S.camera.x, clampedY - S.camera.y) > 420) {
      S.camera.x = clampedX;
      S.camera.y = clampedY;
    } else {
      S.camera.x += (clampedX - S.camera.x) * 0.12;
      S.camera.y += (clampedY - S.camera.y) * 0.11;
    }
    S.camera.x = Math.max(minX, Math.min(maxX, S.camera.x));
    S.camera.y = Math.max(0, Math.min(maxY, S.camera.y));
  }

  render(S) {
    if (!this._gfxUnsub && window.GamesParkGraphics?.onChange) this._bindGraphics();
    const ctx = this.ctx;
    if (!ctx || !S || !S.level) return;

    const L = S.level;
    const t = S.elapsedSec;
    const scale = this._computeScale(L.height);
    const viewW = this.width / scale;
    const viewH = this.height / scale;

    this._updateCamera(S, viewW, viewH, scale);

    // Track plasma wake ribbon points when inside magnetic field
    const pcx = S.player.x + S.player.w * 0.5;
    const pcy = S.player.y + S.player.h * 0.5;
    if (S.player.inFieldMode) {
      this.wakeTrail.push({ x: pcx, y: pcy, polarity: S.player.polarity, life: 0.42 });
      if (this.wakeTrail.length > 26) this.wakeTrail.shift();
    }
    for (let i = this.wakeTrail.length - 1; i >= 0; i--) {
      this.wakeTrail[i].life -= 0.016;
      if (this.wakeTrail[i].life <= 0) this.wakeTrail.splice(i, 1);
    }

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Hand-Painted Steampunk Tower Parallax Backdrop (screen space)
    this._drawBackdrop(ctx, S, L, t);

    // 2. World Space Transform + Screen Shake
    let shakeX = 0;
    let shakeY = 0;
    if (S.shakeTimer > 0) {
      const m = S.shakeMag * (S.shakeTimer / 0.25);
      shakeX = (Math.random() - 0.5) * m * 2;
      shakeY = (Math.random() - 0.5) * m * 2;
    }

    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-Math.round(S.camera.x) + shakeX, -Math.round(S.camera.y) + shakeY);

    // 3. Recessed Tower Alcoves & Flanged Iron Wall Pipes
    this._drawWallArchitecture(ctx, L, t);

    // 4. Electromagnetic Polarity Fields (Glowing Red+ & Blue- Bands + Copper Coils)
    for (const f of L.fields) {
      this._drawMagneticField(ctx, f, t, S.player);
    }

    // 5. Diagonal Plasma Wake Trail (signature Teslagrad visual inside magnetic shafts)
    this._drawPlasmaWake(ctx, t);

    // 6. Solid Masonry, Timber Bridges, Iron Beams & Retracting Doors
    const viewBottom = S.camera.y + viewH + 80;
    if (S.camera.x < 0) {
      const leftX = S.camera.x - 60;
      const wallH = Math.max(L.height, viewBottom) + 80;
      this._drawSolid(ctx, { x: leftX, y: -40, w: -leftX + 4, h: wallH, style: 'stone' });
    }
    if (viewBottom > L.height - 8) {
      const subX = Math.min(0, S.camera.x - 60);
      const subW = Math.max(L.width + 120, S.camera.x + viewW + 120) - subX;
      this._drawSolid(ctx, { x: subX, y: L.height - 6, w: subW, h: viewBottom - (L.height - 6), style: 'stone' });
    }
    for (const sol of L.solids) {
      this._drawSolid(ctx, sol);
    }
    for (const door of L.doors) {
      this._drawDoor(ctx, door, t);
    }

    // 7. Voltage Thorn Spikes
    for (const sp of L.spikes) {
      this._drawSpikes(ctx, sp, t);
    }

    // 8. Electric Barrier Grates
    for (const g of L.grates) {
      this._drawElectricGrate(ctx, g, t);
    }

    // 9. Polarity Switches & Checkpoints
    for (const sw of L.switches) {
      this._drawSwitch(ctx, sw, t);
    }
    for (const cp of L.checkpoints) {
      this._drawCheckpoint(ctx, cp, t);
    }

    // 10. Chamber Ascent Portal / Crown Dynamo Finale Core
    this._drawGoalPortal(ctx, L.goal, t);

    // 11. Glowing Tesla Scrolls
    for (const sc of L.scrolls) {
      if (!sc.collected) this._drawScroll(ctx, sc, t);
    }

    // 12. Clockwork Birds / Drones & Crown Sentinel
    for (const dr of L.drones) {
      this._drawClockworkDrone(ctx, dr, t);
    }

    // 13. Blink-Dash Afterimages & The Young Teslamancer Boy
    for (const img of S.afterimages) {
      this._drawPlayer(ctx, {
        ...S.player,
        x: img.x,
        y: img.y,
        facing: img.facing,
        polarity: img.polarity,
        pulseTimer: 0,
        invulnTimer: 0,
      }, t, (img.life / img.maxLife) * 0.48, true);
    }
    this._drawPlayer(ctx, S.player, t, 1, false);

    // 14. Dynamic Electric Arcs, Sparks & Floating Popups
    this._drawArcs(ctx, S.arcs);
    this._drawParticles(ctx, S.particles);
    this._drawFloatingTexts(ctx, S.floatingTexts);

    ctx.restore();

    // 15. Subtle Atmospheric Vignette & Warm/Cool Edge Framing
    this._drawVignette(ctx, S.player.polarity);

    ctx.restore();
  }

  _drawBackdrop(ctx, S, L, t) {
    const w = this.width;
    const h = this.height;
    const camX = S.camera.x;
    const camY = S.camera.y;

    // Deep atmospheric twilight tower gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, L.bgTop);
    sky.addColorStop(0.55, L.bgMid);
    sky.addColorStop(1, L.bgBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Atmospheric dome moonlight glow
    const domeCx = w * 0.52 - ((camX * 0.06) % 180);
    const domeCy = h * 0.28;
    const radGlow = ctx.createRadialGradient(domeCx, domeCy, 20, domeCx, domeCy, Math.max(w, h) * 0.68);
    radGlow.addColorStop(0, L.domeTint);
    radGlow.addColorStop(0.55, 'rgba(30, 86, 138, 0.08)');
    radGlow.addColorStop(1, 'rgba(6, 12, 22, 0)');
    ctx.fillStyle = radGlow;
    ctx.fillRect(0, 0, w, h);

    // Arched Steampunk Glass-Iron Lattice Dome (direct tribute to 04_teslagrad_3m40.png)
    ctx.save();
    ctx.strokeStyle = 'rgba(124, 162, 206, 0.14)';
    ctx.lineWidth = 1.6;
    const gridShiftX = -(camX * 0.14) % 88;
    const gridShiftY = -(camY * 0.1) % 68;
    // Curved vaulted dome ribs
    for (let i = -2; i <= Math.ceil(w / 88) + 3; i++) {
      const gx = i * 88 + gridShiftX;
      ctx.beginPath();
      ctx.moveTo(gx - 28, h);
      ctx.quadraticCurveTo(gx + 14, h * 0.35, gx + (gx - w * 0.5) * 0.18, -20);
      ctx.stroke();
    }
    // Curved horizontal steel mullion bands
    for (let j = -1; j <= Math.ceil(h / 68) + 2; j++) {
      const gy = j * 68 + gridShiftY;
      ctx.beginPath();
      ctx.moveTo(0, gy + 26);
      ctx.quadraticCurveTo(w * 0.5, gy - 28, w, gy + 26);
      ctx.stroke();
    }
    ctx.restore();

    // Giant Slow-Turning Brass Clockwork Gears in deep background
    this._drawBgGear(ctx, w * 0.18 - ((camX * 0.18) % (w + 300)) + 90, h * 0.34, 118, 12, t * 0.14, 'rgba(136, 98, 56, 0.14)');
    this._drawBgGear(ctx, w * 0.78 - ((camX * 0.22) % (w + 360)) + 120, h * 0.58, 146, 16, -t * 0.1, 'rgba(122, 92, 58, 0.13)');
    this._drawBgGear(ctx, w * 0.52 - ((camX * 0.16) % (w + 260)) + 80, h * 0.18, 84, 10, t * 0.2, 'rgba(98, 134, 178, 0.12)');

    // Colossal Painterly Bronze/Sepia Copper Coil Pillars (echoing 04_teslagrad_3m40.png)
    const colSpacing = 440;
    const startCol = Math.floor((camX * 0.32 - 180) / colSpacing);
    const endCol = startCol + Math.ceil(w / colSpacing) + 2;
    for (let idx = startCol; idx <= endCol; idx++) {
      const cx = idx * colSpacing - camX * 0.32 + 120;
      const colW = 78 + (Math.abs(idx * 37) % 44);
      const tilt = ((idx % 3) - 1) * 0.04;
      ctx.save();
      ctx.translate(cx, h * 0.5);
      ctx.rotate(tilt);

      const grad = ctx.createLinearGradient(-colW * 0.5, 0, colW * 0.5, 0);
      grad.addColorStop(0, 'rgba(42, 29, 18, 0.65)');
      grad.addColorStop(0.32, 'rgba(116, 82, 47, 0.52)');
      grad.addColorStop(0.58, 'rgba(148, 108, 63, 0.44)');
      grad.addColorStop(1, 'rgba(34, 24, 16, 0.68)');
      ctx.fillStyle = grad;
      ctx.fillRect(-colW * 0.5, -h * 0.72, colW, h * 1.44);

      // Hand-painted sepia scale/coil stippling strokes
      ctx.fillStyle = 'rgba(218, 174, 110, 0.13)';
      for (let sy = -h * 0.65; sy < h * 0.65; sy += 22) {
        const off = ((Math.floor(sy / 22) + idx) % 2) * 14 - 7;
        ctx.fillRect(-colW * 0.36 + off, sy, colW * 0.24, 10);
        ctx.fillRect(off * 0.6, sy + 8, colW * 0.22, 9);
      }

      // Horizontal copper binding rings
      ctx.fillStyle = 'rgba(54, 37, 23, 0.55)';
      for (let ry = -h * 0.5; ry < h * 0.5; ry += 116) {
        ctx.fillRect(-colW * 0.54, ry, colW * 1.08, 10);
      }
      ctx.restore();
    }

    // Subtle Distant Crown Storm Lightning (extra drama in Chamber IV!)
    if (L.index === 3 && Math.sin(t * 1.7) > 0.94) {
      ctx.save();
      ctx.fillStyle = 'rgba(170, 224, 255, 0.08)';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // Lower Industrial Mist & Warm Edison Lantern Haze
    const mist = ctx.createLinearGradient(0, h * 0.62, 0, h);
    mist.addColorStop(0, 'rgba(18, 34, 54, 0)');
    mist.addColorStop(0.6, 'rgba(32, 54, 80, 0.24)');
    mist.addColorStop(1, 'rgba(12, 22, 36, 0.56)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, h * 0.62, w, h * 0.38);
  }

  _drawBgGear(ctx, x, y, radius, teeth, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    const innerR = radius * 0.78;
    const outerR = radius;
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = ((i + 0.35) / teeth) * Math.PI * 2;
      const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
      const a3 = ((i + 0.85) / teeth) * Math.PI * 2;
      if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
      ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
    }
    ctx.closePath();
    ctx.fill();

    // Cutout spokes hint
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawWallArchitecture(ctx, L, t) {
    // Decorative recessed stone archways in chamber walls (echoing bottom alcove of 03_teslagrad_3m26.png)
    ctx.save();
    for (let ax = 180; ax < L.width - 180; ax += 420) {
      const ay = L.height - 170;
      ctx.fillStyle = 'rgba(9, 17, 29, 0.52)';
      ctx.beginPath();
      ctx.moveTo(ax - 44, ay + 120);
      ctx.lineTo(ax - 44, ay + 24);
      ctx.arc(ax, ay + 24, 44, Math.PI, 0, false);
      ctx.lineTo(ax + 44, ay + 120);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(110, 140, 178, 0.25)';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Warm steampunk wall sconce lamp beside arch
      const lx = ax + 78;
      const ly = ay + 12;
      const flicker = 0.85 + Math.sin(t * 7 + ax) * 0.12;
      const lampGlow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46);
      lampGlow.addColorStop(0, `rgba(255, 206, 120, ${0.42 * flicker})`);
      lampGlow.addColorStop(1, 'rgba(255, 165, 65, 0)');
      ctx.fillStyle = lampGlow;
      ctx.beginPath();
      ctx.arc(lx, ly, 46, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#4e3722';
      ctx.fillRect(lx - 4, ly - 10, 8, 16);
      ctx.fillStyle = '#ffdf96';
      ctx.beginPath();
      ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Flanged Iron Pipes along tower walls (matching left side of 03_teslagrad_3m26.png)
    for (const pipe of L.decorPipes) {
      const pg = ctx.createLinearGradient(pipe.x, 0, pipe.x + 22, 0);
      pg.addColorStop(0, '#202b3d');
      pg.addColorStop(0.38, '#556885');
      pg.addColorStop(0.7, '#34445c');
      pg.addColorStop(1, '#18212f');
      ctx.fillStyle = pg;
      ctx.fillRect(pipe.x, pipe.y, 22, pipe.h);
      ctx.strokeStyle = '#111824';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(pipe.x, pipe.y, 22, pipe.h);

      // Pipe flanges & elbows
      ctx.fillStyle = '#44556e';
      for (let fy = pipe.y + 42; fy < pipe.y + pipe.h - 24; fy += 88) {
        ctx.fillRect(pipe.x - 4, fy, 30, 10);
        ctx.strokeRect(pipe.x - 4, fy, 30, 10);
      }
      // Top elbow cap
      ctx.fillStyle = '#536682';
      ctx.fillRect(pipe.x - 4, pipe.y, 38, 18);
      ctx.strokeRect(pipe.x - 4, pipe.y, 38, 18);
    }
    ctx.restore();
  }

  _drawMagneticField(ctx, f, t, player) {
    const isBlue = f.activePolarity === 'blue';
    const x = f.curX;
    const y = f.curY;
    const w = f.w;
    const h = f.h;

    const coreRgb = isBlue ? '30, 184, 255' : '255, 59, 78';
    const lightRgb = isBlue ? '156, 236, 255' : '255, 166, 178';
    const hexCore = isBlue ? COLORS.blue : COLORS.red;
    const hexLight = isBlue ? COLORS.blueGlow : COLORS.redGlow;

    ctx.save();

    // 1. Rail Track for Moving Coils
    if (f.moveAxis === 'x' && f.moveRange) {
      const railY = f.dir === 'down' ? f.baseY - 6 : f.baseY + h + 4;
      ctx.fillStyle = '#2b3648';
      ctx.fillRect(f.baseX + 10, railY - 4, f.moveRange + w - 20, 8);
      ctx.strokeStyle = '#996c3b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(f.baseX + 10, railY - 4, f.moveRange + w - 20, 8);
    } else if (f.moveAxis === 'y' && f.moveRange) {
      ctx.fillStyle = '#2b3648';
      ctx.fillRect(f.baseX + w * 0.5 - 4, f.baseY - f.moveRange, 8, h + f.moveRange);
    }

    // 2. Soft Feathered Volumetric Field Wash (luminous Teslagrad glow)
    let wash;
    if (f.dir === 'up') {
      wash = ctx.createLinearGradient(x, y + h, x, y);
    } else if (f.dir === 'down') {
      wash = ctx.createLinearGradient(x, y, x, y + h);
    } else if (f.dir === 'right') {
      wash = ctx.createLinearGradient(x, y, x + w, y);
    } else {
      wash = ctx.createLinearGradient(x + w, y, x, y);
    }
    wash.addColorStop(0, `rgba(${coreRgb}, 0.56)`);
    wash.addColorStop(0.55, `rgba(${coreRgb}, 0.3)`);
    wash.addColorStop(1, `rgba(${coreRgb}, 0.05)`);
    ctx.fillStyle = wash;
    ctx.fillRect(x, y, w, h);

    // Subtle feathered outer bloom beyond field sides
    const edgeGrad = ctx.createLinearGradient(x - 16, y, x + w + 16, y);
    edgeGrad.addColorStop(0, `rgba(${coreRgb}, 0)`);
    edgeGrad.addColorStop(0.12, `rgba(${coreRgb}, 0.16)`);
    edgeGrad.addColorStop(0.88, `rgba(${coreRgb}, 0.16)`);
    edgeGrad.addColorStop(1, `rgba(${coreRgb}, 0)`);
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(x - 16, y, w + 32, h);

    // 3. Signature Glowing Additive Plasma Flux Bands (directly echoing 03_teslagrad_3m26.png!)
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const isVertical = f.dir === 'up' || f.dir === 'down';
    if (isVertical) {
      const bandGap = 28;
      const scrollDir = f.dir === 'up' ? -1 : 1;
      const scroll = ((t * 62) % bandGap) * scrollDir;
      const count = Math.ceil(h / bandGap) + 2;

      for (let i = -1; i < count; i++) {
        const by = y + i * bandGap + scroll;
        const normDist = f.dir === 'up' ? (y + h - by) / h : (by - y) / h;
        const alpha = Math.max(0.16, 0.78 - normDist * 0.46);

        // Wide luminous bloom band
        ctx.strokeStyle = `rgba(${coreRgb}, ${alpha * 0.52})`;
        ctx.lineWidth = 14;
        ctx.beginPath();
        for (let sx = x - 6; sx <= x + w + 6; sx += 16) {
          const wy = by + Math.sin(sx * 0.03 + t * 5.2 + i * 1.15) * 4.8;
          if (sx === x - 6) ctx.moveTo(sx, wy);
          else ctx.lineTo(sx, wy);
        }
        ctx.stroke();

        // Crisp glowing electric plasma filament
        ctx.strokeStyle = `rgba(${lightRgb}, ${alpha * 0.72})`;
        ctx.lineWidth = 2.8;
        ctx.stroke();
      }
    } else {
      // Horizontal tunnel flux bands
      const bandGap = 28;
      const scrollDir = f.dir === 'right' ? 1 : -1;
      const scroll = ((t * 74) % bandGap) * scrollDir;
      const count = Math.ceil(w / bandGap) + 2;

      for (let i = -1; i < count; i++) {
        const bx = x + i * bandGap + scroll;
        const normDist = f.dir === 'right' ? (bx - x) / w : (x + w - bx) / w;
        const alpha = Math.max(0.16, 0.78 - normDist * 0.44);

        ctx.strokeStyle = `rgba(${coreRgb}, ${alpha * 0.52})`;
        ctx.lineWidth = 13;
        ctx.beginPath();
        for (let sy = y - 6; sy <= y + h + 6; sy += 16) {
          const wx = bx + Math.sin(sy * 0.038 + t * 5.6 + i) * 4.4;
          if (sy === y - 6) ctx.moveTo(wx, sy);
          else ctx.lineTo(wx, sy);
        }
        ctx.stroke();

        ctx.strokeStyle = `rgba(${lightRgb}, ${alpha * 0.72})`;
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }
    }

    // Animated diagonal electric micro-arc shimmering across the field
    const arcPhase = (t * 0.85 + (x * 0.004)) % 1;
    const arcAlpha = Math.sin(arcPhase * Math.PI) * 0.55;
    if (arcAlpha > 0.08) {
      ctx.strokeStyle = `rgba(${lightRgb}, ${arcAlpha})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      const segs = 8;
      for (let k = 0; k <= segs; k++) {
        const frac = k / segs;
        const ax = x + frac * w;
        const ay = y + h * (0.2 + arcPhase * 0.6) + (frac - 0.5) * h * 0.25 + Math.sin(t * 28 + k * 3.1) * 7;
        if (k === 0) ctx.moveTo(ax, ay);
        else ctx.lineTo(ax, ay);
      }
      ctx.stroke();
    }
    ctx.restore();

    // Subtle floating + / - polarity glyphs inside field
    const sym = isBlue ? '−' : '+';
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const glyphCount = Math.max(2, Math.floor((w * h) / 28000));
    for (let g = 0; g < glyphCount; g++) {
      const gx = x + ((g + 0.5) / glyphCount) * w + Math.sin(t * 2 + g * 2.1) * 14;
      const gy = y + (((t * 44 + g * 73) % Math.max(40, h)));
      const fy = f.dir === 'up' ? (y + h - (gy - y)) : gy;
      ctx.fillStyle = `rgba(${lightRgb}, 0.55)`;
      ctx.fillText(sym, gx, fy);
    }

    // Directional flow chevrons along center line
    const samePol = player.polarity === f.activePolarity;
    ctx.strokeStyle = `rgba(${lightRgb}, ${samePol ? 0.52 : 0.34})`;
    ctx.lineWidth = 2.2;
    const chevX = x + w * 0.5;
    const chevY = y + h * 0.5;
    if (f.dir === 'up' || f.dir === 'down') {
      const sgn = f.dir === 'up' ? -1 : 1;
      for (let c = -1; c <= 1; c++) {
        const cy = chevY + c * 52 + ((t * 36 * sgn) % 52);
        ctx.beginPath();
        ctx.moveTo(chevX - 11, cy - sgn * 6);
        ctx.lineTo(chevX, cy + sgn * 5);
        ctx.lineTo(chevX + 11, cy - sgn * 6);
        ctx.stroke();
      }
    } else {
      const sgn = f.dir === 'right' ? 1 : -1;
      for (let c = -1; c <= 1; c++) {
        const cx = chevX + c * 54 + ((t * 42 * sgn) % 54);
        ctx.beginPath();
        ctx.moveTo(cx - sgn * 6, chevY - 10);
        ctx.lineTo(cx + sgn * 5, chevY);
        ctx.lineTo(cx - sgn * 6, chevY + 10);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 4. Soft Edge Filament Highlight (subtle, non-boxy)
    ctx.strokeStyle = `rgba(${coreRgb}, 0.24)`;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

    // 5. Detailed Copper-and-Glass Magnetic Emitter Bar on base edge
    this._drawEmitterCoil(ctx, x, y, w, h, f.dir, hexCore, hexLight, isBlue);

    ctx.restore();
  }

  _drawEmitterCoil(ctx, x, y, w, h, dir, hexCore, hexLight, isBlue) {
    const barThick = 16;
    let bx = x;
    let by = y;
    let bw = w;
    let bh = barThick;

    if (dir === 'up') {
      by = y + h - barThick * 0.5;
    } else if (dir === 'down') {
      by = y - barThick * 0.5;
    } else if (dir === 'right') {
      bx = x - barThick * 0.5;
      bw = barThick;
      bh = h;
    } else {
      bx = x + w - barThick * 0.5;
      bw = barThick;
      bh = h;
    }

    // Bronze housing
    const copperGrad = ctx.createLinearGradient(bx, by, bx + (dir === 'up' || dir === 'down' ? 0 : bw), by + (dir === 'up' || dir === 'down' ? bh : 0));
    copperGrad.addColorStop(0, '#5a3b20');
    copperGrad.addColorStop(0.5, '#c78c4d');
    copperGrad.addColorStop(1, '#3d2614');
    ctx.fillStyle = copperGrad;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#1b1109';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    // Glowing vacuum glass core strip
    ctx.fillStyle = hexCore;
    if (dir === 'up' || dir === 'down') {
      ctx.fillRect(bx + 10, by + 4, bw - 20, 8);
      ctx.fillStyle = hexLight;
      ctx.fillRect(bx + 14, by + 6, bw - 28, 3);
      // Copper winding ribs
      ctx.fillStyle = '#472c16';
      for (let rx = bx + 22; rx < bx + bw - 18; rx += 26) {
        ctx.fillRect(rx, by - 1, 5, bh + 2);
      }
    } else {
      ctx.fillRect(bx + 4, by + 10, 8, bh - 20);
      ctx.fillStyle = hexLight;
      ctx.fillRect(bx + 6, by + 14, 3, bh - 28);
      ctx.fillStyle = '#472c16';
      for (let ry = by + 22; ry < by + bh - 18; ry += 26) {
        ctx.fillRect(bx - 1, ry, bw + 2, 5);
      }
    }

    // End insulator caps with polarity symbol
    ctx.fillStyle = isBlue ? '#103e66' : '#641320';
    ctx.beginPath();
    ctx.arc(bx + 8, by + 8, 7, 0, Math.PI * 2);
    ctx.arc(bx + bw - 8, by + bh - 8, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawPlasmaWake(ctx, t) {
    if (this.wakeTrail.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < this.wakeTrail.length; i++) {
      const a = this.wakeTrail[i - 1];
      const b = this.wakeTrail[i];
      const alpha = Math.max(0, Math.min(1, b.life / 0.42));
      const rgb = b.polarity === 'blue' ? '132, 232, 255' : '255, 148, 162';
      const jitter = Math.sin(t * 28 + i * 1.9) * 3;
      ctx.strokeStyle = `rgba(${rgb}, ${alpha * 0.55})`;
      ctx.lineWidth = 4 + alpha * 10;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + jitter);
      ctx.lineTo(b.x, b.y - jitter);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.72})`;
      ctx.lineWidth = 1.5 + alpha * 2.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawSolid(ctx, s) {
    ctx.save();
    if (s.style === 'bridge') {
      // Hand-painted wooden planks bridged across stone blocks (matching 04_teslagrad_3m40.png)
      const bg = ctx.createLinearGradient(s.x, s.y, s.x, s.y + s.h);
      bg.addColorStop(0, '#a4784d');
      bg.addColorStop(0.45, '#7c5534');
      bg.addColorStop(1, '#432b19');
      ctx.fillStyle = bg;
      ctx.fillRect(s.x, s.y, s.w, s.h);

      // Individual planks & wood grain lines
      ctx.strokeStyle = '#2c1c10';
      ctx.lineWidth = 1.8;
      for (let px = s.x; px < s.x + s.w; px += 28) {
        ctx.strokeRect(px, s.y, Math.min(28, s.x + s.w - px), s.h);
      }
      // Top highlight edge
      ctx.fillStyle = 'rgba(240, 206, 158, 0.34)';
      ctx.fillRect(s.x, s.y + 1, s.w, 3);
      // Heavy iron end-brackets & bolts
      ctx.fillStyle = '#4e5f77';
      ctx.fillRect(s.x, s.y - 2, 16, s.h + 4);
      ctx.fillRect(s.x + s.w - 16, s.y - 2, 16, s.h + 4);
      ctx.strokeStyle = '#1b2432';
      ctx.strokeRect(s.x, s.y - 2, 16, s.h + 4);
      ctx.strokeRect(s.x + s.w - 16, s.y - 2, 16, s.h + 4);
    } else if (s.style === 'iron') {
      // Industrial riveted iron girder
      const ig = ctx.createLinearGradient(s.x, s.y, s.x, s.y + s.h);
      ig.addColorStop(0, '#5a6b82');
      ig.addColorStop(0.25, '#3b485c');
      ig.addColorStop(0.8, '#263040');
      ig.addColorStop(1, '#1a222f');
      ctx.fillStyle = ig;
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.strokeStyle = '#101722';
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x, s.y, s.w, s.h);

      // Rivets along girder
      ctx.fillStyle = '#8fa4bf';
      for (let rx = s.x + 14; rx < s.x + s.w - 8; rx += 26) {
        ctx.beginPath();
        ctx.arc(rx, s.y + 8, 2.2, 0, Math.PI * 2);
        if (s.h > 26) ctx.arc(rx, s.y + s.h - 8, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Chunky hand-painted slate-blue European tower stone blocks
      const sg = ctx.createLinearGradient(s.x, s.y, s.x, s.y + Math.min(s.h, 160));
      sg.addColorStop(0, '#5d6f89');
      sg.addColorStop(0.18, '#415067');
      sg.addColorStop(1, '#232d3d');
      ctx.fillStyle = sg;
      ctx.fillRect(s.x, s.y, s.w, s.h);

      // Masonry brick seams
      const brickW = 54;
      const brickH = 28;
      ctx.strokeStyle = 'rgba(14, 21, 33, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.save();
      ctx.beginPath();
      ctx.rect(s.x, s.y, s.w, s.h);
      ctx.clip();
      const rows = Math.ceil(s.h / brickH);
      for (let r = 0; r < rows; r++) {
        const by = s.y + r * brickH;
        const offset = (r % 2) * (brickW * 0.5);
        for (let bx = s.x - offset; bx < s.x + s.w; bx += brickW) {
          ctx.strokeRect(bx, by, brickW, brickH);
          // Subtle painterly bevel light on select stones
          if (((Math.floor(bx / brickW) + r) % 3) === 0) {
            ctx.fillStyle = 'rgba(176, 200, 232, 0.08)';
            ctx.fillRect(bx + 2, by + 2, brickW - 4, 5);
          }
        }
      }
      ctx.restore();

      // Thick sunlit stone coping cap along top edge
      ctx.fillStyle = '#7b8fa9';
      ctx.fillRect(s.x, s.y, s.w, 6);
      ctx.fillStyle = 'rgba(218, 234, 255, 0.25)';
      ctx.fillRect(s.x, s.y, s.w, 2);

      ctx.strokeStyle = '#121a28';
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x, s.y, s.w, s.h);
    }
    ctx.restore();
  }

  _drawDoor(ctx, d, t) {
    const h = d.h * (1 - d.openAmt * 0.92);
    if (h < 6) return;
    ctx.save();
    const grad = ctx.createLinearGradient(d.x, d.curY, d.x + d.w, d.curY);
    grad.addColorStop(0, '#4f331c');
    grad.addColorStop(0.5, '#b67d40');
    grad.addColorStop(1, '#3b2412');
    ctx.fillStyle = grad;
    ctx.fillRect(d.x, d.curY, d.w, h);
    ctx.strokeStyle = '#1a1008';
    ctx.lineWidth = 2;
    ctx.strokeRect(d.x, d.curY, d.w, h);

    // Glowing lock conduit strip
    const pulse = 0.65 + Math.sin(t * 5) * 0.25;
    ctx.fillStyle = d.openAmt > 0.1 ? `rgba(120, 240, 180, ${pulse})` : `rgba(255, 196, 86, ${pulse})`;
    ctx.fillRect(d.x + d.w * 0.5 - 3, d.curY + 10, 6, Math.max(4, h - 20));
    ctx.restore();
  }

  _drawSpikes(ctx, sp, t) {
    ctx.save();
    const toothW = 18;
    const count = Math.max(2, Math.floor(sp.w / toothW));
    const actualW = sp.w / count;
    for (let i = 0; i < count; i++) {
      const sx = sp.x + i * actualW;
      ctx.fillStyle = i % 2 === 0 ? '#5c4128' : '#4a3320';
      ctx.beginPath();
      ctx.moveTo(sx, sp.y + sp.h);
      ctx.lineTo(sx + actualW * 0.5, sp.y);
      ctx.lineTo(sx + actualW, sp.y + sp.h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#1d120a';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Tiny sizzling crimson-amber voltage tip
      const spark = 0.55 + Math.sin(t * 12 + i * 1.4) * 0.35;
      ctx.fillStyle = `rgba(255, 130, 96, ${spark})`;
      ctx.beginPath();
      ctx.arc(sx + actualW * 0.5, sp.y + 3, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawElectricGrate(ctx, g, t) {
    ctx.save();
    const cx = g.x + g.w * 0.5;

    // Electric aura haze
    const aura = ctx.createLinearGradient(g.x - 16, g.y, g.x + g.w + 16, g.y);
    aura.addColorStop(0, 'rgba(255, 224, 120, 0)');
    aura.addColorStop(0.5, 'rgba(255, 224, 135, 0.32)');
    aura.addColorStop(1, 'rgba(255, 224, 120, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(g.x - 16, g.y, g.w + 32, g.h);

    // Steel bars
    ctx.fillStyle = '#334257';
    ctx.fillRect(g.x + 2, g.y, 4, g.h);
    ctx.fillRect(g.x + g.w - 6, g.y, 4, g.h);

    // Copper terminal emitters top & bottom
    ctx.fillStyle = '#b47b3e';
    ctx.fillRect(g.x - 4, g.y - 4, g.w + 8, 12);
    ctx.fillRect(g.x - 4, g.y + g.h - 8, g.w + 8, 12);
    ctx.strokeStyle = '#1c1209';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(g.x - 4, g.y - 4, g.w + 8, 12);
    ctx.strokeRect(g.x - 4, g.y + g.h - 8, g.w + 8, 12);

    // Two crackling high-voltage lightning bolts down the grate
    for (let b = 0; b < 2; b++) {
      ctx.strokeStyle = b === 0 ? '#ffe57f' : '#ffffff';
      ctx.lineWidth = b === 0 ? 3.2 : 1.5;
      ctx.beginPath();
      const segs = 10;
      for (let i = 0; i <= segs; i++) {
        const py = g.y + 8 + (i / segs) * (g.h - 16);
        const jitter = i === 0 || i === segs ? 0 : Math.sin(t * 42 + i * 3.7 + b * 5) * 7;
        if (i === 0) ctx.moveTo(cx, py);
        else ctx.lineTo(cx + jitter, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawSwitch(ctx, sw, t) {
    ctx.save();
    const x = sw.x;
    const y = sw.y;

    // Brass pedestal
    ctx.fillStyle = '#6c4928';
    ctx.fillRect(x - 16, y - 14, 32, 14);
    ctx.fillStyle = '#9c6c39';
    ctx.fillRect(x - 7, y - 42, 14, 30);
    ctx.strokeStyle = '#1d1209';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 16, y - 14, 32, 14);
    ctx.strokeRect(x - 7, y - 42, 14, 30);

    // Spinning Red/Blue polarity orb
    const orbY = y - 46;
    const glow = ctx.createRadialGradient(x, orbY, 2, x, orbY, 28);
    glow.addColorStop(0, sw.active ? 'rgba(245, 200, 105, 0.72)' : 'rgba(30, 184, 255, 0.55)');
    glow.addColorStop(1, 'rgba(30, 184, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, orbY, 28, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(x, orbY);
    ctx.rotate(t * (sw.active ? 4.2 : 1.8));
    ctx.fillStyle = COLORS.blue;
    ctx.beginPath();
    ctx.arc(0, 0, 12, Math.PI * 0.5, Math.PI * 1.5);
    ctx.fill();
    ctx.fillStyle = COLORS.red;
    ctx.beginPath();
    ctx.arc(0, 0, 12, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.fill();
    ctx.strokeStyle = '#ffe5a8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  _drawCheckpoint(ctx, cp, t) {
    ctx.save();
    const x = cp.x;
    const y = cp.y;

    // Tall steampunk iron lantern post
    ctx.fillStyle = '#3a495e';
    ctx.fillRect(x - 14, y - 10, 28, 10);
    ctx.fillStyle = '#536682';
    ctx.fillRect(x - 4, y - 64, 8, 54);
    ctx.fillStyle = '#a4703b';
    ctx.fillRect(x - 12, y - 72, 24, 14);
    ctx.strokeStyle = '#141c28';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(x - 12, y - 72, 24, 14);

    if (cp.activated) {
      const pulse = 0.8 + Math.sin(t * 7) * 0.2;
      const g = ctx.createRadialGradient(x, y - 65, 2, x, y - 65, 42);
      g.addColorStop(0, `rgba(140, 232, 255, ${0.85 * pulse})`);
      g.addColorStop(0.5, `rgba(245, 200, 108, ${0.38 * pulse})`);
      g.addColorStop(1, 'rgba(30, 184, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y - 65, 42, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e8fbff';
      ctx.beginPath();
      ctx.arc(x, y - 65, 6.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#1e2c3f';
      ctx.beginPath();
      ctx.arc(x, y - 65, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawGoalPortal(ctx, goal, t) {
    ctx.save();
    const x = goal.x;
    const y = goal.y;
    const isFinale = goal.isFinale;

    // Grand volumetric aura behind portal
    const rad = isFinale ? 115 : 86;
    const glow = ctx.createRadialGradient(x, y - 58, 8, x, y - 58, rad);
    glow.addColorStop(0, isFinale ? 'rgba(255, 232, 152, 0.82)' : 'rgba(128, 224, 255, 0.68)');
    glow.addColorStop(0.52, isFinale ? 'rgba(255, 118, 92, 0.34)' : 'rgba(30, 184, 255, 0.28)');
    glow.addColorStop(1, 'rgba(12, 22, 38, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y - 58, rad, 0, Math.PI * 2);
    ctx.fill();

    // Bronze Tesla arch frame
    ctx.strokeStyle = '#c8904f';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(x - 36, y);
    ctx.lineTo(x - 36, y - 66);
    ctx.arc(x, y - 66, 36, Math.PI, 0, false);
    ctx.lineTo(x + 36, y);
    ctx.stroke();

    ctx.strokeStyle = '#332010';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner swirling dual-polarity energy vortex
    ctx.save();
    ctx.translate(x, y - 56);
    ctx.rotate(t * 2.4);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.strokeStyle = i % 2 === 0 ? COLORS.blueGlow : (isFinale ? COLORS.gold : COLORS.redGlow);
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, 22 - i * 2, a, a + 1.2);
      ctx.stroke();
    }
    ctx.fillStyle = isFinale ? '#fff6cf' : '#dff7ff';
    ctx.beginPath();
    ctx.arc(0, 0, isFinale ? 12 + Math.sin(t * 8) * 2.5 : 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Crown Spire orb atop finale portal
    if (isFinale) {
      ctx.fillStyle = '#f5c76b';
      ctx.beginPath();
      ctx.arc(x, y - 114, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 16, y - 114);
      ctx.lineTo(x + 16, y - 114);
      ctx.moveTo(x, y - 130);
      ctx.lineTo(x, y - 98);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawScroll(ctx, sc, t) {
    ctx.save();
    const bob = Math.sin(t * 3.8 + sc.x * 0.02) * 6;
    const x = sc.x;
    const y = sc.y + bob;

    // Radiant golden scroll halo
    const g = ctx.createRadialGradient(x, y, 2, x, y, 30);
    g.addColorStop(0, 'rgba(255, 228, 146, 0.78)');
    g.addColorStop(0.55, 'rgba(245, 178, 66, 0.26)');
    g.addColorStop(1, 'rgba(245, 178, 66, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 30, 0, Math.PI * 2);
    ctx.fill();

    // Rotating delicate filigree ring
    ctx.strokeStyle = 'rgba(255, 225, 145, 0.52)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 16, t * 2, t * 2 + Math.PI * 1.35);
    ctx.stroke();

    // Rolled parchment scroll body
    ctx.translate(x, y);
    ctx.rotate(-0.22 + Math.sin(t * 2.5) * 0.08);
    ctx.fillStyle = '#f7e4b6';
    ctx.fillRect(-10, -13, 20, 26);
    ctx.strokeStyle = '#6b4722';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-10, -13, 20, 26);

    // Top & bottom brass scroll rollers
    ctx.fillStyle = '#c88c42';
    ctx.fillRect(-13, -15, 26, 5);
    ctx.fillRect(-13, 10, 26, 5);
    // Crimson wax ribbon band
    ctx.fillStyle = '#d93848';
    ctx.fillRect(-10, -3, 20, 6);
    ctx.fillStyle = '#ffdf8c';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawClockworkDrone(ctx, dr, t) {
    ctx.save();
    ctx.translate(dr.x, dr.y);
    const scale = dr.boss ? 1.48 : 1.0;
    ctx.scale(dr.dir * scale, scale);
    if (dr.stunTimer > 0) {
      ctx.rotate(Math.sin(t * 36) * 0.22);
    }

    const wingAng = Math.sin(dr.flapPhase) * 0.72;

    // Back articulated amber-bronze mechanical wing (matching 04_teslagrad_3m40.png!)
    ctx.save();
    ctx.translate(-4, -2);
    ctx.rotate(-0.45 - wingAng);
    ctx.fillStyle = '#c45814';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-24, -14);
    ctx.lineTo(-16, 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#241208';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Mechanical bronze tail feathers
    ctx.fillStyle = '#b44f12';
    ctx.beginPath();
    ctx.moveTo(-12, 2);
    ctx.lineTo(-25, -4);
    ctx.lineTo(-22, 6);
    ctx.lineTo(-26, 11);
    ctx.lineTo(-10, 8);
    ctx.closePath();
    ctx.fill();

    // Armored ovoid brass-copper body
    const bodyGrad = ctx.createLinearGradient(-12, -10, 14, 12);
    bodyGrad.addColorStop(0, '#ffae42');
    bodyGrad.addColorStop(0.45, '#df6d1b');
    bodyGrad.addColorStop(1, '#612a0c');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 2, 16, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#221006';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Sharp pointed clockwork bird beak & head plate
    ctx.fillStyle = '#f59829';
    ctx.beginPath();
    ctx.moveTo(8, -8);
    ctx.lineTo(24, 0);
    ctx.lineTo(10, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing optic lens eye
    ctx.fillStyle = dr.stunTimer > 0 ? '#7de6ff' : (dr.boss ? '#ff3b4e' : '#fff0a6');
    ctx.beginPath();
    ctx.arc(11, -1, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#180c06';
    ctx.beginPath();
    ctx.arc(12, -1, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // Crown crest for Chamber IV Crown Sentinel
    if (dr.boss) {
      ctx.fillStyle = '#f5c76b';
      ctx.beginPath();
      ctx.moveTo(2, -10);
      ctx.lineTo(6, -20);
      ctx.lineTo(10, -12);
      ctx.lineTo(14, -21);
      ctx.lineTo(17, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Front segmented clockwork wing
    ctx.save();
    ctx.translate(-2, 1);
    ctx.rotate(0.25 + wingAng);
    const wg = ctx.createLinearGradient(0, -10, -24, 14);
    wg.addColorStop(0, '#ffb94d');
    wg.addColorStop(1, '#b54610');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(2, -2);
    ctx.lineTo(-22, -13);
    ctx.lineTo(-26, -3);
    ctx.lineTo(-14, 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#241208';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Wing joint rivet
    ctx.fillStyle = '#ffe29c';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Electric stun crackle ring when stunned
    if (dr.stunTimer > 0) {
      ctx.strokeStyle = COLORS.blueGlow;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 22, t * 8, t * 8 + Math.PI * 1.4);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawPlayer(ctx, p, t, alpha = 1, isGhost = false) {
    if (!isGhost && p.invulnTimer > 0 && Math.floor(t * 20) % 2 === 0 && p.blinkTimer <= 0) {
      alpha *= 0.45;
    }

    const cx = p.x + p.w * 0.5;
    const cy = p.y + p.h * 0.5;
    const isBlue = p.polarity === 'blue';
    const auraCore = isBlue ? COLORS.blue : COLORS.red;
    const auraLight = isBlue ? COLORS.blueGlow : COLORS.redGlow;
    const auraRgb = isBlue ? '30, 184, 255' : '255, 59, 78';

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. Expanding Polarity Shift Pulse Ring
    if (!isGhost && p.pulseTimer > 0) {
      const frac = 1 - p.pulseTimer / 0.34;
      const pr = 22 + frac * 86;
      const pRgb = p.pulsePolarity === 'blue' ? '30, 184, 255' : '255, 59, 78';
      ctx.strokeStyle = `rgba(${pRgb}, ${(1 - frac) * 0.85})`;
      ctx.lineWidth = 5 * (1 - frac) + 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, pr, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2. Iconic Glowing Circular Polarity Aura Ring around the boy (matching 03_teslagrad_3m26.png!)
    if (!isGhost) {
      const auraR = 29 + Math.sin(t * 7.5) * 1.8;
      const radGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, auraR + 14);
      radGrad.addColorStop(0, `rgba(${auraRgb}, 0.24)`);
      radGrad.addColorStop(0.68, `rgba(${auraRgb}, 0.36)`);
      radGrad.addColorStop(1, `rgba(${auraRgb}, 0)`);
      ctx.fillStyle = radGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, auraR + 14, 0, Math.PI * 2);
      ctx.fill();

      // Luminous rotating outer ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * (isBlue ? 2.4 : -2.4));
      ctx.strokeStyle = auraCore;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.stroke();

      // Inner crackling energy arcs along the ring
      ctx.strokeStyle = auraLight;
      ctx.lineWidth = 2.1;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, auraR - 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Two orbiting sparks on the ring
      for (let s = 0; s < 2; s++) {
        const ang = s * Math.PI + t * 3;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * auraR, Math.sin(ang) * auraR, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Hand-Painted Young Teslamancer Boy Character
    ctx.save();
    ctx.translate(cx, p.y + p.h);
    ctx.scale(p.facing, 1);

    const stride = p.onGround ? Math.sin(p.runCycle) : 0.35;
    const sway = p.cloakSway * p.facing;

    // Animated Boots / Legs
    ctx.fillStyle = '#2b2019';
    ctx.save();
    ctx.translate(-4, -10);
    ctx.rotate(stride * 0.42);
    ctx.fillRect(-3.5, 0, 7, 10);
    ctx.restore();

    ctx.save();
    ctx.translate(4, -10);
    ctx.rotate(-stride * 0.42);
    ctx.fillRect(-3.5, 0, 7, 10);
    ctx.restore();

    // Flowing Electromagnetic Cloak (shifts tint cleanly with Red/Blue polarity!)
    ctx.fillStyle = isBlue ? '#1c4f7a' : '#852234';
    ctx.beginPath();
    ctx.moveTo(-4, -29);
    ctx.quadraticCurveTo(-15 - sway * 8, -18, -17 - sway * 11, -6);
    ctx.lineTo(7, -8);
    ctx.lineTo(8, -28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = auraLight;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Warm Tunic Torso & Brass Belt
    ctx.fillStyle = '#5c4b42';
    ctx.fillRect(-7, -28, 14, 18);
    ctx.fillStyle = '#c98e46';
    ctx.fillRect(-7, -15, 14, 3.5);
    ctx.fillStyle = '#ffe099';
    ctx.fillRect(1, -15.5, 4, 4.5);

    // Expressive Head & Pale Face
    ctx.fillStyle = '#f2d9c2';
    ctx.beginPath();
    ctx.arc(1, -34, 8.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2d2320';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Lively Teslagrad Eyes
    ctx.fillStyle = '#121b2b';
    ctx.beginPath();
    ctx.ellipse(4.6, -34, 1.8, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(5.1, -34.8, 0.7, 0, Math.PI * 2);
    ctx.fill();

    // Iconic Dark Navy Flat Cap with Brim (matching both reference frames!)
    ctx.fillStyle = '#1b2c49';
    ctx.beginPath();
    ctx.arc(0, -37.5, 9.2, Math.PI, 0, false);
    ctx.lineTo(13, -36.5);
    ctx.lineTo(12, -34.5);
    ctx.lineTo(-9.5, -35.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#38527d';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Extended forearm holding magnetic charge
    ctx.fillStyle = '#f2d9c2';
    ctx.beginPath();
    ctx.arc(9.5, -21, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = auraLight;
    ctx.beginPath();
    ctx.arc(10.5, -21, 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // 4. Crisp In-World Polarity Force Cue while inside a magnetic field
    if (!isGhost && p.inFieldMode) {
      const label = p.inFieldMode === 'repel' ? '▲ REPEL' : '▼ ATTRACT';
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = auraLight;
      ctx.fillText(label, cx, p.y - 16);
    }

    ctx.restore();
  }

  _drawArcs(ctx, arcs) {
    ctx.save();
    for (const a of arcs) {
      const alpha = Math.max(0, a.life / a.maxLife);
      ctx.strokeStyle = a.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      const segs = 7;
      for (let i = 0; i <= segs; i++) {
        const f = i / segs;
        const px = a.x1 + (a.x2 - a.x1) * f;
        const py = a.y1 + (a.y2 - a.y1) * f;
        const jitter = i === 0 || i === segs ? 0 : Math.sin(a.seed + i * 4.3) * 11;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px + jitter * 0.6, py + jitter);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawParticles(ctx, particles) {
    ctx.save();
    for (const pt of particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * alpha + 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawFloatingTexts(ctx, list) {
    ctx.save();
    ctx.font = '900 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const ft of list) {
      const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(8, 14, 24, 0.78)';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  _drawVignette(ctx, polarity) {
    window.GamesParkGraphics?.drawCinematicGrade(
      ctx,
      this.width,
      this.height,
      polarity === 'blue' ? 'neon-night' : 'warm-rain'
    );
  }
}
