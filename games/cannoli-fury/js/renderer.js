// Cannoli Fury 2 — Bold Black-Inked 1940s Comic-Book Warehouse Renderer
// Multi-tier lashed steel I-beam catwalks, swaying Edison lamps with volumetric cones,
// eerie teal-cyan mullioned factory windows, comic characters & floating overhead hero HUD.

import { LOGICAL_H, GROUND_Y, WEAPONS } from './engine.js';

const INK = '#0a0b0e';

export class ComicRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.cssW = 960;
    this.cssH = 540;
    this.dpr = 1;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.viewWidth = 960;
    this.viewHeight = LOGICAL_H;
  }

  _getSafeInsets() {
    const gp = window.GamesParkLandscape;
    if (gp && typeof gp.getSafePlayInsets === 'function') {
      return gp.getSafePlayInsets();
    }
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }

  resize(cssW, cssH) {
    this.cssW = Math.max(320, Math.round(cssW || 960));
    this.cssH = Math.max(240, Math.round(cssH || 540));
    this.dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);

    const insets = this._getSafeInsets();
    const aspect = this.cssW / this.cssH;
    if (aspect >= 1.15) {
      this.scale = this.cssH / LOGICAL_H;
      this.viewWidth = this.cssW / this.scale;
      this.viewHeight = LOGICAL_H;
      const liftPx = insets.bottom > 0 ? Math.min(insets.bottom * 0.70, this.cssH * 0.25) : 0;
      this.offsetY = liftPx > 0 ? -Math.round(liftPx / this.scale) : 0;
      this.offsetX = insets.left > 0
        ? Math.max(0, Math.round((insets.left + 32) / this.scale - 210))
        : 0;
    } else {
      this.scale = this.cssW / 560;
      this.viewWidth = 560;
      this.viewHeight = this.cssH / this.scale;
      this.offsetY = Math.round((this.viewHeight - LOGICAL_H) * 0.42);
      this.offsetX = 0;
    }
  }

  screenToLogical(clientX, clientY) {
    const gp = window.GamesParkLandscape;
    let localX;
    let localY;
    if (gp && typeof gp.mapPointer === 'function') {
      const pt = gp.mapPointer(this.canvas, clientX, clientY);
      localX = pt.x;
      localY = pt.y;
    } else {
      const rect = this.canvas.getBoundingClientRect();
      localX = clientX - rect.left;
      localY = clientY - rect.top;
    }
    const sx = localX / this.scale - this.offsetX;
    const sy = localY / this.scale - this.offsetY;
    return { x: sx, y: sy };
  }

  render(S) {
    S.viewWidth = this.viewWidth;
    const insets = this._getSafeInsets();
    if (this.cssW / this.cssH >= 1.15) {
      const liftPx = insets.bottom > 0 ? Math.min(insets.bottom * 0.70, this.cssH * 0.25) : 0;
      this.offsetY = liftPx > 0 ? -Math.round(liftPx / this.scale) : 0;
      this.offsetX = insets.left > 0
        ? Math.max(0, Math.round((insets.left + 32) / this.scale - 210))
        : 0;
    }
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr * this.scale, 0, 0, this.dpr * this.scale, 0, 0);

    ctx.fillStyle = '#12161f';
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);

    ctx.translate(Math.round(this.offsetX + S.shakeX), Math.round(this.offsetY + S.shakeY));

    const camX = S.cameraX;
    const vw = this.viewWidth;

    this.drawWarehouseBackdrop(ctx, S, camX, vw);
    this.drawHangingBarrels(ctx, S, camX, vw);
    this.drawCatwalksAndCrates(ctx, S, camX, vw);
    this.drawWarehouseFloor(ctx, S, camX, vw);
    this.drawExplosiveBarrels(ctx, S, camX, vw);
    this.drawPickups(ctx, S, camX, vw);
    this.drawShellsAndDebris(ctx, S, camX, vw);
    this.drawEnemies(ctx, S, camX, vw);
    this.drawPlayer(ctx, S, camX);
    this.drawProjectiles(ctx, S, camX);
    this.drawParticlesAndExplosions(ctx, S, camX);
    this.drawLampVolumetrics(ctx, S, camX, vw);
    this.drawAimReticle(ctx, S, camX);
    this.drawOverheadPlayerHud(ctx, S, camX);
    this.drawPopups(ctx, S, camX);
    this.drawBossBarAndGuide(ctx, S, camX, vw);

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    window.GamesParkGraphics?.drawCinematicGrade(ctx, this.cssW, this.cssH, 'warm-rain');

    ctx.restore();
  }

  drawWarehouseBackdrop(ctx, S, camX, vw) {
    const def = S.stage.def;
    const topY = Math.min(0, -this.offsetY) - 20;
    const fullH = this.viewHeight + Math.abs(this.offsetY) + 60;
    const leftX = -this.offsetX - 24;
    const fullW = vw + this.offsetX + 48;

    const wallGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    wallGrad.addColorStop(0, '#141821');
    wallGrad.addColorStop(0.5, def.wallTint);
    wallGrad.addColorStop(1, '#151922');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(leftX, topY, fullW, fullH);

    // Subtle parallax brick masonry texture
    const brickParallax = camX * 0.45;
    ctx.fillStyle = 'rgba(255, 232, 194, 0.032)';
    const bw = 44;
    const bh = 20;
    const startCol = Math.floor(brickParallax / bw) - 1;
    const endCol = startCol + Math.ceil(vw / bw) + 3;
    for (let row = 0; row < 24; row++) {
      const y = row * bh;
      const stagger = (row % 2) * (bw * 0.5);
      for (let col = startCol; col <= endCol; col++) {
        if ((col * 7 + row * 13) % 5 !== 0) continue;
        const bx = col * bw - brickParallax + stagger;
        ctx.fillRect(bx, y, bw - 3, bh - 3);
      }
    }

    // Tall mullioned factory windows with eerie teal-cyan night sky outside
    const winParallax = camX * 0.62;
    for (const win of S.stage.windows) {
      const sx = win.x - winParallax;
      if (sx + win.w < -40 || sx > vw + 40) continue;

      ctx.save();
      // Outer recessed masonry sill
      ctx.fillStyle = '#0e1218';
      ctx.fillRect(sx - 8, win.y - 8, win.w + 16, win.h + 16);

      // Eerie teal-cyan 1940s night sky gradient
      const skyGrad = ctx.createLinearGradient(sx, win.y, sx, win.y + win.h);
      skyGrad.addColorStop(0, def.skyTop);
      skyGrad.addColorStop(0.52, def.skyMid);
      skyGrad.addColorStop(1, def.skyLow);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(sx, win.y, win.w, win.h);

      // Clip interior night skyline + rain streaks inside glass
      ctx.beginPath();
      ctx.rect(sx, win.y, win.w, win.h);
      ctx.clip();

      // Misty moon glow in first/periodic windows
      if (Math.floor(win.x / 310) % 2 === 0) {
        const mx = sx + win.w * 0.72;
        const my = win.y + 62;
        const moonGlow = ctx.createRadialGradient(mx, my, 4, mx, my, 64);
        moonGlow.addColorStop(0, 'rgba(205, 250, 245, 0.72)');
        moonGlow.addColorStop(0.4, 'rgba(92, 200, 206, 0.25)');
        moonGlow.addColorStop(1, 'rgba(20, 80, 92, 0)');
        ctx.fillStyle = moonGlow;
        ctx.beginPath();
        ctx.arc(mx, my, 64, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#d9fff8';
        ctx.beginPath();
        ctx.arc(mx, my, 15, 0, Math.PI * 2);
        ctx.fill();
      }

      // Distant city factory roofs & smokestack silhouettes
      ctx.fillStyle = '#0a222b';
      ctx.fillRect(sx, win.y + win.h - 76, win.w, 76);
      ctx.fillRect(sx + 18, win.y + win.h - 118, 22, 48);
      ctx.fillRect(sx + 68, win.y + win.h - 102, 54, 34);
      ctx.fillRect(sx + 146, win.y + win.h - 134, 18, 66);

      // Diagonal glass glare
      ctx.fillStyle = 'rgba(182, 245, 250, 0.08)';
      ctx.beginPath();
      ctx.moveTo(sx + 16, win.y);
      ctx.lineTo(sx + 74, win.y);
      ctx.lineTo(sx + 20, win.y + win.h);
      ctx.lineTo(sx - 38, win.y + win.h);
      ctx.closePath();
      ctx.fill();

      // Slanted rain streaks outside glass
      ctx.strokeStyle = 'rgba(190, 245, 252, 0.34)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (const rd of S.rainDrops) {
        const rx = sx + ((rd.x + win.x * 0.3) % (win.w + 30)) - 10;
        const ry = win.y + (rd.y % (win.h + 20)) - 10;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + rd.len);
      }
      ctx.stroke();

      ctx.restore();

      // Heavy iron window mullions & frame (comic inked!)
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6;
      ctx.strokeRect(sx, win.y, win.w, win.h);
      ctx.strokeStyle = '#1b222c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let c = 1; c < win.cols; c++) {
        const mx = sx + (win.w / win.cols) * c;
        ctx.moveTo(mx, win.y);
        ctx.lineTo(mx, win.y + win.h);
      }
      for (let r = 1; r < win.rows; r++) {
        const my = win.y + (win.h / win.rows) * r;
        ctx.moveTo(sx, my);
        ctx.lineTo(sx + win.w, my);
      }
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 6, win.y + win.h, win.w + 12, 10);
      ctx.fillStyle = '#2d3340';
      ctx.fillRect(sx - 6, win.y + win.h, win.w + 12, 10);
      ctx.strokeRect(sx - 6, win.y + win.h, win.w + 12, 10);
    }

    // Massive riveted vertical steel I-beam support pillars
    const pillarSpacing = 340;
    const firstPillar = Math.floor(camX / pillarSpacing) * pillarSpacing;
    for (let px = firstPillar; px < camX + vw + pillarSpacing; px += pillarSpacing) {
      const sx = px - camX;
      ctx.fillStyle = '#242a34';
      ctx.fillRect(sx - 16, topY, 32, GROUND_Y - topY);
      ctx.fillStyle = '#333b49';
      ctx.fillRect(sx - 16, topY, 7, GROUND_Y - topY);
      ctx.fillRect(sx + 9, topY, 7, GROUND_Y - topY);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(sx - 16, topY, 32, GROUND_Y - topY);
      // Rivets along flanges
      ctx.fillStyle = '#535e73';
      for (let ry = 20; ry < GROUND_Y - 12; ry += 34) {
        ctx.fillRect(sx - 13, ry, 3, 3);
        ctx.fillRect(sx + 10, ry, 3, 3);
      }
    }

    // Upper steel roof rafters truss bar + portrait overhead steel cross-truss
    if (this.offsetY > 12) {
      ctx.save();
      ctx.strokeStyle = '#1c232e';
      ctx.lineWidth = 4;
      const trussStep = 76;
      const startTx = -(camX * 0.5 % trussStep) - trussStep;
      for (let tx = startTx; tx < vw + trussStep; tx += trussStep) {
        ctx.beginPath();
        ctx.moveTo(tx, topY);
        ctx.lineTo(tx + trussStep, 0);
        ctx.moveTo(tx + trussStep, topY);
        ctx.lineTo(tx, 0);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.fillStyle = '#1d222b';
    ctx.fillRect(0, 0, vw, 26);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.lineTo(vw, 26);
    ctx.stroke();
  }

  drawHangingBarrels(ctx, S, camX, vw) {
    for (const hb of S.stage.hangingBarrels) {
      const sx = hb.x - camX;
      if (sx < -90 || sx > vw + 90) continue;
      const sway = Math.sin(S.elapsedSec * 1.45 + hb.phase) * 0.08;
      ctx.save();
      ctx.translate(sx, 20);
      ctx.rotate(sway);

      // Coiled suspension hemp rope
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, hb.ropeLen);
      ctx.stroke();
      ctx.strokeStyle = '#b9925c';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, hb.ropeLen);
      ctx.stroke();

      // Hanging wooden cargo barrel wrapped in ropes
      const by = hb.ropeLen;
      ctx.fillStyle = '#734424';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      this.roundRect(ctx, -23, by, 46, 56, 8);
      ctx.fill();
      ctx.stroke();

      // Wood stave highlight + iron hoops
      ctx.fillStyle = '#8f5830';
      ctx.fillRect(-10, by + 3, 14, 50);
      ctx.fillStyle = '#2d333f';
      ctx.fillRect(-23, by + 10, 46, 7);
      ctx.fillRect(-23, by + 39, 46, 7);
      ctx.strokeRect(-23, by + 10, 46, 7);
      ctx.strokeRect(-23, by + 39, 46, 7);

      // Rope lashings criss-cross around hanging barrel
      ctx.strokeStyle = '#c9a165';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-22, by + 20);
      ctx.lineTo(22, by + 34);
      ctx.moveTo(22, by + 20);
      ctx.lineTo(-22, by + 34);
      ctx.stroke();

      ctx.restore();
    }
  }

  drawCatwalksAndCrates(ctx, S, camX, vw) {
    // Stacked wooden warehouse crates (jumpable comic props)
    for (const cr of S.stage.crates) {
      const sx = cr.x - camX;
      if (sx + cr.w < -40 || sx > vw + 40) continue;

      ctx.save();
      ctx.fillStyle = '#8b572d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.fillRect(sx, cr.y, cr.w, cr.h);
      ctx.strokeRect(sx, cr.y, cr.w, cr.h);

      // Recessed inner plank face + diagonal brace
      ctx.fillStyle = '#6e4220';
      ctx.fillRect(sx + 7, cr.y + 7, cr.w - 14, cr.h - 14);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 7, cr.y + 7, cr.w - 14, cr.h - 14);
      ctx.beginPath();
      ctx.moveTo(sx + 7, cr.y + 7);
      ctx.lineTo(sx + cr.w - 7, cr.y + cr.h - 7);
      ctx.moveTo(sx + cr.w - 7, cr.y + 7);
      ctx.lineTo(sx + 7, cr.y + cr.h - 7);
      ctx.stroke();

      // Comic stencil label
      ctx.fillStyle = 'rgba(255, 234, 185, 0.72)';
      ctx.font = '900 9px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cr.label || 'CARGO', sx + cr.w * 0.5, cr.y + cr.h * 0.54);
      ctx.restore();
    }

    // Multi-tier riveted steel I-beam catwalks lashed with thick ropes!
    for (const cw of S.stage.catwalks) {
      const sx = cw.x - camX;
      if (sx + cw.w < -40 || sx > vw + 40) continue;

      const h = 22;
      ctx.save();

      // Drop shadow under I-beam
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.fillRect(sx + 4, cw.y + h, cw.w - 4, 8);

      // Vertical suspension cables up to roof rafters
      ctx.strokeStyle = '#131820';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx + 22, 24);
      ctx.lineTo(sx + 22, cw.y);
      ctx.moveTo(sx + cw.w - 22, 24);
      ctx.lineTo(sx + cw.w - 22, cw.y);
      ctx.stroke();
      ctx.strokeStyle = '#556173';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx + 21, 24);
      ctx.lineTo(sx + 21, cw.y);
      ctx.moveTo(sx + cw.w - 23, 24);
      ctx.lineTo(sx + cw.w - 23, cw.y);
      ctx.stroke();

      // Main I-beam girder body
      ctx.fillStyle = '#313947';
      ctx.fillRect(sx, cw.y, cw.w, h);
      // Top steel deck flange highlight
      ctx.fillStyle = '#5b667a';
      ctx.fillRect(sx, cw.y, cw.w, 6);
      // Bottom flange
      ctx.fillStyle = '#475163';
      ctx.fillRect(sx, cw.y + h - 5, cw.w, 5);

      // Diagonal steel X-truss struts inside I-beam web
      ctx.strokeStyle = '#181c24';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let tx = sx + 8; tx < sx + cw.w - 18; tx += 26) {
        ctx.moveTo(tx, cw.y + 6);
        ctx.lineTo(tx + 18, cw.y + h - 5);
        ctx.moveTo(tx + 18, cw.y + 6);
        ctx.lineTo(tx, cw.y + h - 5);
      }
      ctx.stroke();

      // Thick comic ink outline
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.strokeRect(sx, cw.y, cw.w, h);

      // Thick coiled tan hemp rope lashings on both ends (signature warehouse detail!)
      if (cw.lashed) {
        this.drawRopeLashing(ctx, sx + 22, cw.y, h);
        this.drawRopeLashing(ctx, sx + cw.w - 22, cw.y, h);
      }

      ctx.restore();
    }
  }

  drawRopeLashing(ctx, cx, y, h) {
    ctx.save();
    for (let i = -1; i <= 1; i++) {
      ctx.fillStyle = '#c89e60';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      this.roundRect(ctx, cx + i * 5 - 3, y - 3, 6, h + 6, 3);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  drawWarehouseFloor(ctx, S, camX, vw) {
    const floorH = Math.max(84, this.viewHeight - this.offsetY - GROUND_Y + 40);
    const leftX = -this.offsetX - 24;
    const fullW = vw + this.offsetX + 48;
    ctx.save();

    ctx.fillStyle = '#252b36';
    ctx.fillRect(leftX, GROUND_Y, fullW, floorH);

    ctx.fillStyle = '#4e586b';
    ctx.fillRect(leftX, GROUND_Y, fullW, 11);

    ctx.fillStyle = '#1a1f28';
    ctx.fillRect(leftX, GROUND_Y + 11, fullW, 16);
    ctx.save();
    ctx.beginPath();
    ctx.rect(leftX, GROUND_Y + 11, fullW, 16);
    ctx.clip();
    const stripeShift = -(camX % 36);
    ctx.fillStyle = '#d49a2a';
    for (let sx = stripeShift - Math.ceil(this.offsetX / 36) * 36 - 36; sx < vw + 48; sx += 36) {
      ctx.beginPath();
      ctx.moveTo(sx, GROUND_Y + 27);
      ctx.lineTo(sx + 14, GROUND_Y + 11);
      ctx.lineTo(sx + 26, GROUND_Y + 11);
      ctx.lineTo(sx + 12, GROUND_Y + 27);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(leftX, GROUND_Y);
    ctx.lineTo(leftX + fullW, GROUND_Y);
    ctx.moveTo(leftX, GROUND_Y + 11);
    ctx.lineTo(leftX + fullW, GROUND_Y + 11);
    ctx.moveTo(leftX, GROUND_Y + 27);
    ctx.lineTo(leftX + fullW, GROUND_Y + 27);
    ctx.stroke();

    const panelStart = -(camX % 120) - Math.ceil(this.offsetX / 120) * 120;
    ctx.strokeStyle = '#10141c';
    ctx.lineWidth = 2.5;
    for (let px = panelStart; px < vw + 120; px += 120) {
      ctx.beginPath();
      ctx.moveTo(px, GROUND_Y + 27);
      ctx.lineTo(px, GROUND_Y + floorH);
      ctx.stroke();
      if (floorH > 120) {
        ctx.strokeStyle = 'rgba(10, 12, 18, 0.55)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(px + 8, GROUND_Y + 34);
        ctx.lineTo(px + 112, GROUND_Y + 138);
        ctx.moveTo(px + 112, GROUND_Y + 34);
        ctx.lineTo(px + 8, GROUND_Y + 138);
        ctx.stroke();
        ctx.strokeStyle = '#10141c';
        ctx.lineWidth = 2.5;
      }
    }

    ctx.restore();
  }

  drawExplosiveBarrels(ctx, S, camX, vw) {
    for (const b of S.stage.barrels) {
      if (b.exploded) continue;
      const sx = b.x - camX;
      if (sx < -60 || sx > vw + 60) continue;

      const x = sx - b.w * 0.5;
      const y = b.y - b.h;
      ctx.save();

      // Ground contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(sx, b.y + 1, b.w * 0.58, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Main crimson ribbed oil drum
      ctx.fillStyle = b.flashTimer > 0 ? '#ffffff' : b.burning ? '#ff4d2e' : '#d62432';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      this.roundRect(ctx, x, y, b.w, b.h, 5);
      ctx.fill();
      ctx.stroke();

      // Glossy comic highlight stripe
      if (b.flashTimer <= 0) {
        ctx.fillStyle = 'rgba(255, 168, 158, 0.35)';
        ctx.fillRect(x + 5, y + 3, 7, b.h - 6);
        ctx.fillStyle = 'rgba(70, 5, 12, 0.35)';
        ctx.fillRect(x + b.w - 9, y + 3, 6, b.h - 6);
      }

      // Steel drum ribs
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, y + 14);
      ctx.lineTo(x + b.w, y + 14);
      ctx.moveTo(x, y + 34);
      ctx.lineTo(x + b.w, y + 34);
      ctx.stroke();

      // Yellow explosive hazard diamond emblem
      ctx.fillStyle = '#ffd43b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx, y + 16);
      ctx.lineTo(sx + 8, y + 24);
      ctx.lineTo(sx, y + 32);
      ctx.lineTo(sx - 8, y + 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Tiny flame icon inside diamond
      ctx.fillStyle = '#c91c26';
      ctx.beginPath();
      ctx.arc(sx, y + 25, 2.6, 0, Math.PI * 2);
      ctx.fill();

      // Pulsing warning outline if burning
      if (b.burning) {
        ctx.strokeStyle = '#ffec85';
        ctx.lineWidth = 2.4;
        this.roundRect(ctx, x - 3, y - 3, b.w + 6, b.h + 6, 6);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  drawPickups(ctx, S, camX, vw) {
    for (const pk of S.stage.pickups) {
      if (pk.collected) continue;
      const sx = pk.x - camX;
      if (sx < -50 || sx > vw + 50) continue;
      const sy = pk.y + Math.sin(pk.bob) * 4;

      ctx.save();
      const glow = ctx.createRadialGradient(sx, sy, 2, sx, sy, 26);
      glow.addColorStop(0, pk.kind === 'cannoli' ? 'rgba(92, 245, 160, 0.5)' : 'rgba(255, 196, 77, 0.5)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sx, sy, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      if (pk.kind === 'cannoli') {
        // Golden Sicilian Cannoli Pastry on Bakery Tray!
        ctx.fillStyle = '#f2efe6';
        this.roundRect(ctx, sx - 16, sy - 6, 32, 16, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#d48a3b';
        this.roundRect(ctx, sx - 12, sy - 11, 24, 11, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff9e6';
        ctx.beginPath();
        ctx.arc(sx - 11, sy - 5.5, 4, 0, Math.PI * 2);
        ctx.arc(sx + 11, sy - 5.5, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Red Dynamite Bundle Crate
        ctx.fillStyle = '#d92935';
        this.roundRect(ctx, sx - 12, sy - 11, 24, 22, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffd43b';
        ctx.fillRect(sx - 12, sy - 4, 24, 8);
        ctx.strokeRect(sx - 12, sy - 4, 24, 8);
        ctx.fillStyle = INK;
        ctx.font = '900 8px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('TNT', sx, sy + 3);
      }
      ctx.restore();
    }
  }

  drawShellsAndDebris(ctx, S, camX, vw) {
    // Spinning ejected brass shell casings & red shotgun hulls
    for (const sh of S.shells) {
      const sx = sh.x - camX;
      if (sx < -20 || sx > vw + 20) continue;
      ctx.save();
      ctx.translate(sx, sh.y);
      ctx.rotate(sh.rot);
      ctx.fillStyle = sh.isShotgun ? '#e02f3b' : '#f7c948';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.fillRect(-3.5, -1.8, 7, 3.6);
      ctx.strokeRect(-3.5, -1.8, 7, 3.6);
      if (sh.isShotgun) {
        ctx.fillStyle = '#f7c948';
        ctx.fillRect(-3.5, -1.8, 2.2, 3.6);
      }
      ctx.restore();
    }

    // Flying gangster hats, baseball bats & wrenches
    for (const d of S.debris) {
      const sx = d.x - camX;
      if (sx < -50 || sx > vw + 50) continue;
      ctx.save();
      ctx.globalAlpha = Math.min(1, d.life * 1.4);
      ctx.translate(sx, d.y);
      ctx.rotate(d.rot);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      if (d.kind === 'fedora') {
        ctx.fillStyle = '#252b38';
        ctx.beginPath();
        ctx.ellipse(0, 4, 15, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(-9, -6, 18, 10);
        ctx.strokeRect(-9, -6, 18, 10);
      } else if (d.kind === 'cap') {
        ctx.fillStyle = '#5c6678';
        ctx.beginPath();
        ctx.ellipse(0, 1, 12, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (d.kind === 'bat') {
        ctx.fillStyle = '#c98e4c';
        ctx.beginPath();
        ctx.moveTo(-16, -2);
        ctx.lineTo(14, -4);
        ctx.lineTo(14, 4);
        ctx.lineTo(-16, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#687387';
        ctx.fillRect(-14, -3, 28, 6);
        ctx.strokeRect(-14, -3, 28, 6);
      }
      ctx.restore();
    }
  }

  drawPlayer(ctx, S, camX) {
    const p = S.player;
    const sx = p.x - camX;
    const sy = p.y;

    // Dash roll afterimages
    for (const tr of p.dashTrail) {
      ctx.save();
      ctx.globalAlpha = tr.alpha * 0.42;
      ctx.fillStyle = '#264980';
      ctx.beginPath();
      ctx.ellipse(tr.x - camX, tr.y - 28, 16, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(sx, sy);

    // Invulnerability flicker
    if (p.invulnTimer > 0 && Math.floor(S.elapsedSec * 22) % 2 === 0 && p.dashTimer <= 0) {
      ctx.globalAlpha = 0.62;
    }

    // Contact shadow on steel catwalk
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 18, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rolling dodge spin
    if (p.dashTimer > 0) {
      ctx.translate(0, -26);
      ctx.rotate(p.facing * (1 - p.dashTimer / 0.22) * Math.PI * 2);
      ctx.translate(0, 26);
    }

    const facing = p.facing;
    const stride = p.onGround && Math.abs(p.vx) > 25 ? Math.sin(p.runCycle) : 0;
    const flash = p.hitFlash > 0;

    // Legs & Spats Shoes (expressive 1940s graphic-novel stance)
    ctx.save();
    ctx.scale(1.16, p.crouching ? 0.84 : 1.16);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    const leg1X = stride * 9 - 5;
    const leg2X = -stride * 9 + 5;
    ctx.fillStyle = '#121a29';
    ctx.beginPath();
    ctx.moveTo(leg1X - 4, -19);
    ctx.lineTo(leg1X + 4, -19);
    ctx.lineTo(leg1X + 5, -4);
    ctx.lineTo(leg1X - 5, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(leg2X - 4, -19);
    ctx.lineTo(leg2X + 4, -19);
    ctx.lineTo(leg2X + 5, -4);
    ctx.lineTo(leg2X - 5, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Two-tone gangster spats shoes
    ctx.fillStyle = '#f2ece0';
    this.roundRect(ctx, leg1X - 5, -5, 12, 5, 2);
    ctx.fill();
    ctx.stroke();
    this.roundRect(ctx, leg2X - 5, -5, 12, 5, 2);
    ctx.fill();
    ctx.stroke();

    // Flowing Navy-Blue Trench Coat with angular comic collar & belt
    ctx.fillStyle = flash ? '#ffffff' : '#1d3a68';
    ctx.beginPath();
    ctx.moveTo(-15, -43);
    ctx.lineTo(15, -43);
    ctx.lineTo(19 - facing * 2 + stride * 2.4, -11);
    ctx.lineTo(-19 - facing * 2 + stride * 2.4, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      // Deep comic shadow half on trench coat
      ctx.fillStyle = '#112342';
      ctx.beginPath();
      ctx.moveTo(-facing * 14, -42);
      ctx.lineTo(-facing * 2, -42);
      ctx.lineTo(-facing * 4, -12);
      ctx.lineTo(-facing * 18, -12);
      ctx.closePath();
      ctx.fill();

      // Highlighted coat lapel + brass buttons
      ctx.fillStyle = '#2d538e';
      ctx.beginPath();
      ctx.moveTo(facing * 14, -42);
      ctx.lineTo(facing * 5, -42);
      ctx.lineTo(facing * 7, -27);
      ctx.lineTo(facing * 15, -28);
      ctx.closePath();
      ctx.fill();

      // Trench coat belt
      ctx.fillStyle = '#0e1726';
      ctx.fillRect(-15, -25, 30, 4.5);
      ctx.fillStyle = '#e6b84c';
      ctx.fillRect(facing * 2 - 2.5, -25.5, 5, 5.5);

      // Crisp White Collar Shirt & Crimson Mobster Tie
      ctx.fillStyle = '#f7f3ea';
      ctx.beginPath();
      ctx.moveTo(facing * 2 - 6, -43);
      ctx.lineTo(facing * 2 + 7, -43);
      ctx.lineTo(facing * 2 + 1, -26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#de2436';
      ctx.beginPath();
      ctx.moveTo(facing * 2 - 2, -42);
      ctx.lineTo(facing * 2 + 2.5, -42);
      ctx.lineTo(facing * 2 + 3.5, -27);
      ctx.lineTo(facing * 2, -23);
      ctx.lineTo(facing * 2 - 3, -27);
      ctx.closePath();
      ctx.fill();
    }

    // Angular Comic Mobster Head, Fierce Eyes & Bushy Mustache
    ctx.fillStyle = flash ? '#ffffff' : '#f2be94';
    ctx.beginPath();
    ctx.moveTo(-10, -58);
    ctx.lineTo(10, -58);
    ctx.lineTo(11, -46);
    ctx.lineTo(facing * 5 + 4, -41);
    ctx.lineTo(-facing * 3 - 6, -42);
    ctx.lineTo(-11, -47);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cheek comic shade
    if (!flash) {
      ctx.fillStyle = '#d4986d';
      ctx.fillRect(facing > 0 ? -10 : 4, -56, 6, 13);
    }

    // White comic sclera + piercing dark pupils + heavy brow
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(facing > 0 ? 1 : -8, -54, 4, 3.6);
    ctx.fillRect(facing > 0 ? 6 : -3, -54, 4, 3.6);
    ctx.fillStyle = INK;
    ctx.fillRect(facing > 0 ? 2.8 : -7.5, -53.2, 2.2, 2.4);
    ctx.fillRect(facing > 0 ? 7.8 : -2.5, -53.2, 2.2, 2.4);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(facing > 0 ? 0 : -9, -55.5);
    ctx.lineTo(facing > 0 ? 10 : 1, -54);
    ctx.stroke();

    // Iconic Bushy Handlebar Mustache
    ctx.fillStyle = '#1b1411';
    ctx.beginPath();
    ctx.moveTo(facing * 4 - 9, -45.5);
    ctx.quadraticCurveTo(facing * 4 - 3, -50, facing * 4, -47.5);
    ctx.quadraticCurveTo(facing * 4 + 4, -50, facing * 4 + 9, -45.5);
    ctx.quadraticCurveTo(facing * 4 + 3, -42.5, facing * 4, -44.5);
    ctx.quadraticCurveTo(facing * 4 - 3, -42.5, facing * 4 - 9, -45.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tilted Dark Charcoal Fedora with Crimson Ribbon
    ctx.fillStyle = '#1c2230';
    ctx.beginPath();
    ctx.ellipse(facing * 1, -58, 20, 4.8, facing * -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-12, -59);
    ctx.lineTo(-9, -71);
    ctx.quadraticCurveTo(0, -74, 9, -70);
    ctx.lineTo(12, -59);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#cf2634';
    ctx.fillRect(-11, -63.5, 22, 4);
    ctx.restore();

    // 360° Articulated Arm + Equipped Weapon + Comic Muzzle Flash!
    this.drawPlayerWeapon(ctx, p);

    ctx.restore();
  }

  drawPlayerWeapon(ctx, p) {
    const wpn = WEAPONS[p.weaponIndex];
    const flipY = Math.cos(p.aimAngle) < 0 ? -1 : 1;

    ctx.save();
    ctx.translate(0, -36);
    ctx.rotate(p.aimAngle);
    ctx.scale(1, flipY);
    ctx.translate(-p.recoilOffset, 0);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;

    // Navy sleeve arm gripping weapon
    ctx.fillStyle = '#234273';
    this.roundRect(ctx, -4, -4, 18, 9, 4);
    ctx.fill();
    ctx.stroke();

    if (wpn.id === 'tommy') {
      // Wooden stock
      ctx.fillStyle = '#7d4521';
      ctx.fillRect(-6, -2, 12, 8);
      ctx.strokeRect(-6, -2, 12, 8);
      // Receiver & ribbed barrel
      ctx.fillStyle = '#333b4a';
      ctx.fillRect(4, -5, 22, 8);
      ctx.strokeRect(4, -5, 22, 8);
      ctx.fillStyle = '#4e586b';
      ctx.fillRect(26, -3.5, 13, 4.5);
      ctx.strokeRect(26, -3.5, 13, 4.5);
      // Iconic Tommy Gun Drum Magazine
      ctx.fillStyle = '#222731';
      ctx.beginPath();
      ctx.arc(17, 7, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5a6478';
      ctx.beginPath();
      ctx.arc(17, 7, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (wpn.id === 'shotgun') {
      // Pump Shotgun wooden stock & forend + twin steel tubes
      ctx.fillStyle = '#854920';
      ctx.fillRect(-8, -1, 14, 9);
      ctx.strokeRect(-8, -1, 14, 9);
      ctx.fillStyle = '#373f4f';
      ctx.fillRect(5, -5, 34, 6);
      ctx.strokeRect(5, -5, 34, 6);
      ctx.fillStyle = '#9c5625';
      ctx.fillRect(15, 0, 14, 6);
      ctx.strokeRect(15, 0, 14, 6);
    } else {
      // Dynamite tri-stick bundle with lit spark fuse
      ctx.fillStyle = '#d92632';
      ctx.fillRect(10, -7, 14, 14);
      ctx.strokeRect(10, -7, 14, 14);
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(10, -2, 14, 4);
      ctx.beginPath();
      ctx.moveTo(24, -4);
      ctx.quadraticCurveTo(30, -10, 32, -5);
      ctx.stroke();
      ctx.fillStyle = '#fff59e';
      ctx.beginPath();
      ctx.arc(32, -5, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Huge Fiery Comic Muzzle Flash!
    if (p.muzzleFlash > 0) {
      const isShot = p.muzzleWeapon === 'shotgun';
      const fx = isShot ? 39 : 39;
      const len = isShot ? 44 : 26;
      const wid = isShot ? 24 : 13;

      ctx.fillStyle = '#ff981c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(fx, 0);
      ctx.lineTo(fx + len * 0.45, -wid);
      ctx.lineTo(fx + len * 0.55, -wid * 0.35);
      ctx.lineTo(fx + len, -wid * 0.55);
      ctx.lineTo(fx + len * 0.72, 0);
      ctx.lineTo(fx + len, wid * 0.55);
      ctx.lineTo(fx + len * 0.55, wid * 0.35);
      ctx.lineTo(fx + len * 0.45, wid);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fff9c4';
      ctx.beginPath();
      ctx.moveTo(fx + 2, 0);
      ctx.lineTo(fx + len * 0.58, -wid * 0.42);
      ctx.lineTo(fx + len * 0.75, 0);
      ctx.lineTo(fx + len * 0.58, wid * 0.42);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  drawEnemies(ctx, S, camX, vw) {
    for (const e of S.enemies) {
      if (e.hp <= 0) continue;
      const sx = e.x - camX;
      if (sx < -100 || sx > vw + 100) continue;

      ctx.save();
      ctx.translate(sx, e.y);

      // Contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.46)';
      ctx.beginPath();
      ctx.ellipse(0, 1, e.w * 0.55, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (e.type === 'boss') {
        this.drawCapoBoss(ctx, e);
      } else {
        this.drawMobThug(ctx, e);
      }

      // Overhead mini comic HP bar for damaged non-boss enemies
      if (e.type !== 'boss' && e.hp < e.maxHp) {
        const bw = 38;
        const pct = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = '#11151d';
        ctx.fillRect(-bw * 0.5, -e.h - 14, bw, 6);
        ctx.fillStyle = pct > 0.45 ? '#e0313d' : '#ff9924';
        ctx.fillRect(-bw * 0.5 + 1, -e.h - 13, (bw - 2) * pct, 4);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.strokeRect(-bw * 0.5, -e.h - 14, bw, 6);
      }

      ctx.restore();
    }
  }

  drawMobThug(ctx, e) {
    const f = e.facing;
    const stride = Math.abs(e.vx) > 20 ? Math.sin(e.anim) : 0;
    const flash = e.hitFlash > 0;
    const isBrute = e.type === 'brute' || e.type === 'chainsaw';
    const scale = isBrute ? 1.24 : 1.14;

    ctx.save();
    ctx.scale(scale, scale);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;

    // Legs / Trousers
    ctx.fillStyle = e.type === 'gunner' ? '#2c2533' : '#4a4339';
    ctx.fillRect(stride * 7 - 9, -18, 8, 17);
    ctx.strokeRect(stride * 7 - 9, -18, 8, 17);
    ctx.fillRect(-stride * 7 + 1, -18, 8, 17);
    ctx.strokeRect(-stride * 7 + 1, -18, 8, 17);

    // Torso: White ribbed tank-top for Bat Thugs, vest/apron for Brutes, Pinstripe for Gunners
    if (flash) {
      ctx.fillStyle = '#ffffff';
    } else if (e.type === 'gunner') {
      ctx.fillStyle = '#5e212e';
    } else if (e.type === 'chainsaw') {
      ctx.fillStyle = '#3c342f';
    } else if (e.type === 'brute') {
      ctx.fillStyle = '#c8c3b8';
    } else {
      ctx.fillStyle = '#f2efe6'; // Classic white tank-top gangster thug!
    }
    this.roundRect(ctx, -13, -42, 26, 26, 5);
    ctx.fill();
    ctx.stroke();

    // Suspenders / Leather vest detail
    if (!flash && e.type === 'bat') {
      ctx.strokeStyle = '#3b2e26';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-7, -41);
      ctx.lineTo(-7, -17);
      ctx.moveTo(7, -41);
      ctx.lineTo(7, -17);
      ctx.stroke();
    } else if (!flash && e.type === 'brute') {
      ctx.fillStyle = '#473429';
      ctx.fillRect(-13, -41, 7, 24);
      ctx.fillRect(6, -41, 7, 24);
    }

    // Head
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.fillStyle = flash ? '#ffffff' : '#e8b38c';
    this.roundRect(ctx, -10, -58, 20, 18, 6);
    ctx.fill();
    ctx.stroke();

    // Angry eyes & grit mouth
    ctx.fillStyle = INK;
    ctx.fillRect(f > 0 ? 1 : -7, -52, 3, 3);
    ctx.fillRect(f > 0 ? 6 : -2, -52, 3, 3);
    ctx.fillRect(f > 0 ? 1 : -7, -45, 7, 2.2);

    // Headgear: Newsboy Cap (bat), Bandana (brute/chainsaw), Rival Fedora (gunner)
    if (e.type === 'gunner') {
      ctx.fillStyle = '#2d232b';
      ctx.beginPath();
      ctx.ellipse(0, -57, 17, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-9, -66, 18, 9);
      ctx.strokeRect(-9, -66, 18, 9);
    } else if (isBrute) {
      ctx.fillStyle = '#c92a35';
      ctx.fillRect(-11, -60, 22, 6);
      ctx.strokeRect(-11, -60, 22, 6);
    } else {
      // Classic gangster newsboy flat cap
      ctx.fillStyle = '#576273';
      ctx.beginPath();
      ctx.ellipse(f * 2, -57, 14, 5.5, f * -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Enemy Weapon & Attack Telegraph
    ctx.save();
    ctx.translate(f * 6, -34);
    const swing = e.windup > 0 ? -f * (0.9 + e.windup * 2.2) : Math.sin(e.anim) * 0.14;

    if (e.type === 'bat') {
      ctx.rotate(swing);
      ctx.fillStyle = '#c98e4c';
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.lineTo(f * 30, -5);
      ctx.lineTo(f * 30, 4);
      ctx.lineTo(0, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (e.type === 'brute') {
      ctx.rotate(swing);
      ctx.fillStyle = '#c93338';
      ctx.fillRect(f > 0 ? 0 : -30, -4, 30, 8);
      ctx.strokeRect(f > 0 ? 0 : -30, -4, 30, 8);
      ctx.fillStyle = '#6c778a';
      ctx.fillRect(f > 0 ? 24 : -34, -8, 10, 16);
      ctx.strokeRect(f > 0 ? 24 : -34, -8, 10, 16);
    } else if (e.type === 'chainsaw') {
      ctx.fillStyle = '#e8aa24';
      ctx.fillRect(f > 0 ? 0 : -14, -6, 14, 12);
      ctx.strokeRect(f > 0 ? 0 : -14, -6, 14, 12);
      ctx.fillStyle = '#8b96a8';
      ctx.fillRect(f > 0 ? 12 : -36, -4, 24, 8);
      ctx.strokeRect(f > 0 ? 12 : -36, -4, 24, 8);
      // Spinning saw glint
      ctx.fillStyle = '#fff59c';
      ctx.fillRect(f > 0 ? 18 + (Math.floor(e.anim * 3) % 10) : -32 + (Math.floor(e.anim * 3) % 10), -5, 4, 2);
    } else if (e.type === 'gunner') {
      ctx.rotate(e.aimAngle);
      const flip = Math.cos(e.aimAngle) < 0 ? -1 : 1;
      ctx.scale(1, flip);
      ctx.fillStyle = '#2d3442';
      ctx.fillRect(0, -4, 26, 7);
      ctx.strokeRect(0, -4, 26, 7);
      ctx.beginPath();
      ctx.arc(13, 5, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (e.windup > 0.1) {
        ctx.fillStyle = '#ffe56b';
        ctx.beginPath();
        ctx.arc(28, 0, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.restore();
  }

  drawCapoBoss(ctx, b) {
    const f = b.facing;
    const flash = b.hitFlash > 0;
    const stomp = Math.sin(b.anim * 0.7) * 4;

    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;

    // Armored Iron Legs
    ctx.fillStyle = flash ? '#ffffff' : '#323a4a';
    ctx.fillRect(-20, -26 + stomp, 16, 26 - stomp);
    ctx.strokeRect(-20, -26 + stomp, 16, 26 - stomp);
    ctx.fillRect(4, -26 - stomp, 16, 26 + stomp);
    ctx.strokeRect(4, -26 - stomp, 16, 26 + stomp);

    // Towering Riveted Steel-Plated Mobster Suit Torso
    ctx.fillStyle = flash ? '#ffffff' : '#3d4759';
    this.roundRect(ctx, -28, -68, 56, 46, 8);
    ctx.fill();
    ctx.stroke();

    // Brass chest armor plate & rivets
    if (!flash) {
      ctx.fillStyle = '#b88635';
      this.roundRect(ctx, -18, -60, 36, 28, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d92638';
      ctx.fillRect(-4, -58, 8, 22);
    }

    // Capo Head, Cigar & Oversized Boss Fedora
    ctx.fillStyle = flash ? '#ffffff' : '#e0aa84';
    this.roundRect(ctx, -15, -86, 30, 20, 6);
    ctx.fill();
    ctx.stroke();
    // Cigar with glowing red ember
    ctx.fillStyle = '#5e3922';
    ctx.fillRect(f > 0 ? 8 : -22, -72, 14, 4);
    ctx.fillStyle = '#ff4d2e';
    ctx.beginPath();
    ctx.arc(f > 0 ? 22 : -22, -70, 3, 0, Math.PI * 2);
    ctx.fill();

    // Giant Armored Boss Fedora
    ctx.fillStyle = '#181c26';
    ctx.beginPath();
    ctx.ellipse(0, -85, 28, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-16, -98, 32, 14);
    ctx.strokeRect(-16, -98, 32, 14);
    ctx.fillStyle = '#d49a2a';
    ctx.fillRect(-16, -89, 32, 4);

    // Heavy Rotary Twin-Barrel Tommy Cannon
    ctx.save();
    ctx.translate(f * 16, -50);
    ctx.rotate(b.aimAngle);
    const flip = Math.cos(b.aimAngle) < 0 ? -1 : 1;
    ctx.scale(1, flip);
    ctx.fillStyle = '#252b36';
    ctx.fillRect(-4, -8, 42, 14);
    ctx.strokeRect(-4, -8, 42, 14);
    ctx.fillStyle = '#d49a2a';
    ctx.beginPath();
    ctx.arc(16, 9, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  drawProjectiles(ctx, S, camX) {
    // Player golden tracers
    for (const b of S.bullets) {
      const sx = b.x - camX;
      const px = b.prevX - camX;
      ctx.save();
      ctx.strokeStyle = b.isShotgun ? '#ff9f24' : '#ffe46b';
      ctx.lineWidth = b.isShotgun ? 4.2 : 3.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px - b.vx * 0.018, b.prevY - b.vy * 0.018);
      ctx.lineTo(sx, b.y);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, b.y, b.isShotgun ? 2.6 : 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Enemy crimson tracers
    for (const eb of S.enemyBullets) {
      const sx = eb.x - camX;
      ctx.save();
      ctx.strokeStyle = '#ff3847';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - eb.vx * 0.03, eb.y - eb.vy * 0.03);
      ctx.lineTo(sx, eb.y);
      ctx.stroke();
      ctx.fillStyle = '#fff0a8';
      ctx.beginPath();
      ctx.arc(sx, eb.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Arcing Dynamite / Frag Grenades
    for (const g of S.grenades) {
      const sx = g.x - camX;
      ctx.save();
      ctx.translate(sx, g.y);
      ctx.rotate(g.rot);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.fillStyle = g.fromBoss ? '#3b4a36' : '#e02935';
      this.roundRect(ctx, -7, -9, 14, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(-7, -2, 14, 4);
      // Glowing fizzing spark tip
      ctx.fillStyle = '#fff9b5';
      ctx.beginPath();
      ctx.arc(0, -11, 3.8 + Math.sin(S.elapsedSec * 40) * 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawParticlesAndExplosions(ctx, S, camX) {
    // Comic Explosions (spiky starburst + expanding shockwave)
    for (const ex of S.explosions) {
      const sx = ex.x - camX;
      const t = 1 - ex.life / ex.maxLife;
      const r = ex.radius * (0.35 + t * 0.85);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t * 0.92);

      // Outer shockwave ring
      ctx.strokeStyle = '#ffcf5c';
      ctx.lineWidth = Math.max(1.5, (1 - t) * 8);
      ctx.beginPath();
      ctx.arc(sx, ex.y, r, 0, Math.PI * 2);
      ctx.stroke();

      // Jagged comic starburst core
      const spikes = 12;
      ctx.fillStyle = t < 0.35 ? '#fff7b0' : '#ff7b1c';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const ang = (i * Math.PI) / spikes;
        const rad = (i % 2 === 0 ? r * 0.78 : r * 0.42) * (1 - t * 0.3);
        const px = sx + Math.cos(ang) * rad;
        const py = ex.y + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Sparks, red comic splatters, fireballs & smoke puffs
    for (const pt of S.particles) {
      const sx = pt.x - camX;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(sx, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      if (pt.kind !== 'spark') {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawLampVolumetrics(ctx, S, camX, vw) {
    // Dangling yellow Edison lamps casting warm volumetric light cones!
    for (const lamp of S.stage.lamps) {
      const sx = lamp.x - camX;
      if (sx < -220 || sx > vw + 220) continue;

      const sway = Math.sin(S.elapsedSec * 1.6 + lamp.phase) * lamp.amp;
      const bulbX = sx + Math.sin(sway) * lamp.cordLen;
      const bulbY = 24 + Math.cos(sway) * lamp.cordLen;
      const flicker = 0.92 + Math.sin(S.elapsedSec * 17 + lamp.flickerSeed) * 0.05;

      ctx.save();

      // Warm volumetric light cone
      const coneH = GROUND_Y - bulbY + 12;
      const coneGrad = ctx.createLinearGradient(bulbX, bulbY, bulbX, GROUND_Y);
      coneGrad.addColorStop(0, `rgba(255, 224, 118, ${0.32 * flicker})`);
      coneGrad.addColorStop(0.42, `rgba(255, 192, 74, ${0.15 * flicker})`);
      coneGrad.addColorStop(1, 'rgba(255, 174, 52, 0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(bulbX - 16, bulbY + 4);
      ctx.lineTo(bulbX + 16, bulbY + 4);
      ctx.lineTo(bulbX + 175 + sway * 160, bulbY + coneH);
      ctx.lineTo(bulbX - 175 + sway * 160, bulbY + coneH);
      ctx.closePath();
      ctx.fill();

      // Hanging cord
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(sx, 20);
      ctx.lineTo(bulbX, bulbY);
      ctx.stroke();

      // Enamel shade
      ctx.fillStyle = '#29323e';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(bulbX - 20, bulbY + 3);
      ctx.quadraticCurveTo(bulbX, bulbY - 12, bulbX + 20, bulbY + 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing yellow Edison filament bulb
      const halo = ctx.createRadialGradient(bulbX, bulbY + 6, 2, bulbX, bulbY + 6, 32);
      halo.addColorStop(0, 'rgba(255, 248, 178, 0.95)');
      halo.addColorStop(0.45, 'rgba(255, 204, 72, 0.4)');
      halo.addColorStop(1, 'rgba(255, 190, 50, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(bulbX, bulbY + 6, 32, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fff9c4';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(bulbX, bulbY + 6, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }

    // Floating warm dust motes inside the warehouse air
    ctx.fillStyle = 'rgba(255, 232, 165, 0.28)';
    for (const m of S.dustMotes) {
      const mx = ((m.x - camX * 0.35 + S.elapsedSec * 9) % (vw + 60) + (vw + 60)) % (vw + 60) - 30;
      const my = m.y + Math.sin(S.elapsedSec * 1.2 + m.phase) * 10;
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawAimReticle(ctx, S, camX) {
    const p = S.player;
    const sx = p.x - camX;
    const sy = p.y - 36;
    const dist = S.aimMode === 'mouse'
      ? Math.min(340, Math.hypot(S.mouseScreenX - sx, S.mouseScreenY - sy))
      : 165;
    const tx = sx + Math.cos(p.aimAngle) * dist;
    const ty = sy + Math.sin(p.aimAngle) * dist;

    ctx.save();
    // Crisp dashed 360° tactical sightline
    ctx.strokeStyle = 'rgba(255, 214, 92, 0.36)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(p.aimAngle) * 42, sy + Math.sin(p.aimAngle) * 42);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);

    // Comic crosshair reticle
    ctx.translate(tx, ty);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffcf48';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.moveTo(-14, 0);
    ctx.lineTo(-6, 0);
    ctx.moveTo(6, 0);
    ctx.lineTo(14, 0);
    ctx.moveTo(0, -14);
    ctx.lineTo(0, -6);
    ctx.moveTo(0, 6);
    ctx.lineTo(0, 14);
    ctx.stroke();
    ctx.restore();
  }

  drawOverheadPlayerHud(ctx, S, camX) {
    // Signature Gun, Gore & Cannoli 2 floating overhead HP bar + ammo counter & mini bullet pips!
    const p = S.player;
    const wpn = WEAPONS[p.weaponIndex];
    const sx = p.x - camX;
    const topY = p.y - 106;

    ctx.save();
    const barW = 54;

    // 1. Floating Comic Health Bar
    const hpPct = Math.max(0, p.hp / p.maxHp);
    ctx.fillStyle = '#0d1118';
    ctx.fillRect(sx - barW * 0.5, topY, barW, 8);
    ctx.fillStyle = hpPct > 0.5 ? '#3dd97d' : hpPct > 0.25 ? '#ffbe3b' : '#e8303e';
    ctx.fillRect(sx - barW * 0.5 + 1.5, topY + 1.5, (barW - 3) * hpPct, 5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(sx - barW * 0.5, topY, barW, 8);

    // 2. Floating Ammo Counter + Mini Bullet Pips directly above Health Bar
    const curAmmo = p.ammo[p.weaponIndex];
    const maxAmmo = wpn.id === 'grenade' ? p.maxGrenades : wpn.magSize;
    const ammoText = p.reloadTimer > 0
      ? 'RELOAD...'
      : wpn.id === 'grenade'
        ? `TNT ${curAmmo}`
        : `${curAmmo}/${maxAmmo}`;

    ctx.font = '900 10px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.strokeText(ammoText, sx, topY - 12);
    ctx.fillStyle = p.reloadTimer > 0 ? '#74e8ff' : '#ffe373';
    ctx.fillText(ammoText, sx, topY - 12);

    // Mini bullet pips row (or reload progress bar)
    if (p.reloadTimer > 0) {
      const prog = 1 - p.reloadTimer / Math.max(0.01, p.reloadDuration);
      ctx.fillStyle = '#121824';
      ctx.fillRect(sx - 24, topY - 8, 48, 5);
      ctx.fillStyle = '#5ee8ff';
      ctx.fillRect(sx - 23, topY - 7, 46 * prog, 3);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(sx - 24, topY - 8, 48, 5);
    } else {
      const pips = wpn.id === 'grenade' ? Math.min(6, maxAmmo) : maxAmmo;
      const pipW = pips > 8 ? 2.4 : 5.5;
      const gap = pips > 8 ? 1.2 : 2.2;
      const totalW = pips * pipW + (pips - 1) * gap;
      const startX = sx - totalW * 0.5;
      for (let i = 0; i < pips; i++) {
        const filled = i < curAmmo;
        ctx.fillStyle = filled
          ? (wpn.id === 'shotgun' ? '#ff4754' : wpn.id === 'grenade' ? '#ff9f2e' : '#ffd54a')
          : 'rgba(20, 26, 36, 0.78)';
        ctx.fillRect(startX + i * (pipW + gap), topY - 8, pipW, 5.5);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.9;
        ctx.strokeRect(startX + i * (pipW + gap), topY - 8, pipW, 5.5);
      }
    }

    ctx.restore();
  }

  drawPopups(ctx, S, camX) {
    for (const pop of S.popups) {
      const sx = pop.x - camX;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, pop.life / pop.maxLife * 1.4));
      ctx.translate(sx, pop.y);
      ctx.rotate(-0.07);
      const px = Math.round(14 * pop.scale);
      ctx.font = `900 ${px}px "Trebuchet MS", Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = INK;
      ctx.strokeText(pop.text, 0, 0);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, 0, 0);
      ctx.restore();
    }
  }

  drawBossBarAndGuide(ctx, S, camX, vw) {
    // Capo Don Ironclad Boss Health Bar
    const boss = S.enemies.find((e) => e.type === 'boss' && e.hp > 0);
    if (boss) {
      const barW = Math.min(340, vw - 44);
      const bx = (vw - barW) * 0.5;
      const by = 56;
      const pct = Math.max(0, boss.hp / boss.maxHp);

      ctx.save();
      ctx.fillStyle = 'rgba(10, 14, 22, 0.86)';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      this.roundRect(ctx, bx - 8, by - 18, barW + 16, 36, 8);
      ctx.fill();
      ctx.stroke();

      ctx.font = '900 11px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#ffcf48';
      ctx.textAlign = 'center';
      ctx.fillText('CAPO DON IRONCLAD · ARMORED BOSS', vw * 0.5, by - 4);

      ctx.fillStyle = '#1b202b';
      ctx.fillRect(bx, by + 2, barW, 11);
      ctx.fillStyle = '#e62e3d';
      ctx.fillRect(bx + 1.5, by + 3.5, (barW - 3) * pct, 8);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by + 2, barW, 11);
      ctx.restore();
      return;
    }

    // Comic GO ▶ arrow if all currently visible enemies are cleared and more wait ahead
    if (S.status === 'playing') {
      const onScreenEnemy = S.enemies.some((e) => e.hp > 0 && e.x >= camX - 30 && e.x <= camX + vw + 30);
      const anyAhead = S.stage.enemySpawns.some((sp) => !sp.spawned) || S.enemies.some((e) => e.hp > 0 && e.x > camX + vw + 20);
      if (!onScreenEnemy && anyAhead) {
        const pulse = 0.65 + Math.sin(S.elapsedSec * 7) * 0.35;
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.font = '900 16px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'right';
        ctx.lineWidth = 4;
        ctx.strokeStyle = INK;
        ctx.strokeText('ADVANCE ▶', vw - 18, 96);
        ctx.fillStyle = '#ffd43b';
        ctx.fillText('ADVANCE ▶', vw - 18, 96);
        ctx.restore();
      }
    }
  }

  roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
}
