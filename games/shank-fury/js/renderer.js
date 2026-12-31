// Shank Fury 2 — Gritty Graphic-Novel Comic-Noir 2D Canvas Renderer
// Bold ink outlines, dusty amber sunset industrial yard, corrugated shacks, K2 crates,
// foreground barbed-wire silhouette parallax, stark-white machete crescents, red ! counters,
// JUGGLE banners, and massive onscreen HITS combo counter.

import { WORLD_W, WORLD_H, GROUND_Y } from './engine.js';

const INK = '#0a0605';

export class ShankRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.vw = 960;
    this.vh = 540;
    this.dpr = 1;
    this._hasResized = false;
    this._gfxUnsub = null;
    this._gfxWaitBound = false;
    this.dust = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 197) % 1400,
      y: (i * 89) % 620,
      r: 1.2 + (i % 3) * 0.9,
      spd: 18 + (i % 5) * 9,
      phase: i * 0.6,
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

  resize(width = this.vw, height = this.vh) {
    this._hasResized = true;
    this.vw = Math.max(320, Math.round(width || window.innerWidth));
    this.vh = Math.max(240, Math.round(height || window.innerHeight));
    this.dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.vw * this.dpr);
    this.canvas.height = Math.round(this.vh * this.dpr);
  }

  render(S) {
    if (!this._gfxUnsub && window.GamesParkGraphics?.onChange) this._bindGraphics();
    const ctx = this.ctx;
    if (!ctx) return;

    const vw = this.vw;
    const vh = this.vh;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Responsive camera projection: fills 100% of screen on desktop, tablet, portrait & landscape phones
    const isPortrait = vh > vw * 1.05;
    const baseScale = isPortrait
      ? Math.max(vw / 820, vh / 1080)
      : Math.max(vw / WORLD_W, vh / WORLD_H);
    const scale = baseScale * S.cameraZoom;

    const insets = window.GamesParkLandscape && typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
      ? window.GamesParkLandscape.getSafePlayInsets()
      : { top: 0, bottom: 0, left: 0, right: 0 };

    // Anchor ground cleanly above touch pad on portrait mobile, lifted above controls on touch landscape
    const desiredGroundScreenY = isPortrait
      ? vh * 0.72
      : insets.bottom > 0
        ? (vh <= 520 ? Math.min(vh * 0.66, vh - insets.bottom * 0.96) : Math.min(vh * 0.76, vh - insets.bottom * 1.05))
        : vh * 0.84;
    const shakeX = S.shakeMag > 0.2 ? (Math.sin(S.elapsedSec * 77) * S.shakeMag) : 0;
    const shakeY = S.shakeMag > 0.2 ? (Math.cos(S.elapsedSec * 93) * S.shakeMag * 0.7) : 0;

    // On narrow viewports, focus tightly around player so Shank + advancing thugs stay framed!
    const visibleWorldW = vw / scale;
    const leftLeadWorld = insets.left > 0 ? Math.round((insets.left * 0.28) / scale) : 0;
    const baseCamX = isPortrait
      ? Math.max(0, Math.min(S.zone.width - visibleWorldW, S.player.x - visibleWorldW * 0.34))
      : S.cameraX;
    const focusCamX = baseCamX - (leftLeadWorld > 0 ? leftLeadWorld * Math.max(0, 1 - Math.max(0, baseCamX) / 240) : 0);

    const originX = -focusCamX * scale + shakeX;
    const originY = desiredGroundScreenY - GROUND_Y * scale + shakeY;
    const groundFillH = Math.max(360, Math.ceil((vh - desiredGroundScreenY) / scale) + 80);

    // 1. Dusty Sepia-Amber Sunset Sky & Sunburst Rays (full screen)
    this._drawSky(ctx, S, vw, vh);

    // 2. Far Industrial Crane & Smokestack Skyline (0.2x parallax)
    this._drawFarSkyline(ctx, S, focusCamX, scale, desiredGroundScreenY, vw);

    // 3. Midground Corrugated Shanties, Stepped Concrete Walls & Gantries (0.52x parallax)
    this._drawMidgroundYard(ctx, S, focusCamX, scale, desiredGroundScreenY, vw);

    // 4. World-Space Play Plane (Ground, Splats, Crates, Pickups, Characters, Blade Crescents, FX)
    ctx.save();
    ctx.translate(originX, originY);
    ctx.scale(scale, scale);

    this._drawGround(ctx, S, focusCamX, visibleWorldW, groundFillH);
    this._drawSplats(ctx, S);
    this._drawCrates(ctx, S);
    this._drawPickups(ctx, S);

    // Draw Enemies (dead behind live, boss bold in foreground)
    const sortedEnemies = [...S.enemies].sort((a, b) => (a.state === 'dead' ? -1 : 1) - (b.state === 'dead' ? -1 : 1));
    for (const e of sortedEnemies) {
      this._drawEnemy(ctx, S, e);
    }

    // Draw Shank Hero
    this._drawShank(ctx, S);

    // Draw Grenades
    for (const g of S.grenades) {
      this._drawGrenade(ctx, g);
    }

    // Draw Sweeping Stark-White Blade Crescents, Chain-Whip & Explosions
    for (const sl of S.slashes) {
      this._drawSlash(ctx, sl);
    }

    // Draw Comic Particles (crimson splatters, sparks, wooden crate planks, smoke)
    this._drawParticles(ctx, S);

    // Draw Red ! Counter Prompts ON TOP of everything in world space!
    for (const e of S.enemies) {
      if (e.state !== 'dead' && e.counterWindow > 0) {
        this._drawCounterPrompt(ctx, S, e);
      }
    }

    // Draw Iconic Floating JUGGLE Banner & Comic Callouts
    this._drawJuggleBanner(ctx, S);
    this._drawCallouts(ctx, S);

    ctx.restore();

    // 5. Iconic Foreground Silhouette Barbed-Wire & Spiked Barricades (1.35x parallax)
    this._drawForegroundBarricades(ctx, S, focusCamX, vw, vh);

    // 6. Drifting Dusty Sunlit Motes & Slow-Mo Counter Vignette
    this._drawDustAndAtmosphere(ctx, S, vw, vh);

    // 7. On-Canvas Graphic-Novel Overlays: Massive HITS Counter, Boss HP Bar, ADVANCE Arrow
    this._drawHitsCounter(ctx, S, vw, vh);
    this._drawBossBar(ctx, S, vw, vh);
    this._drawAdvanceArrow(ctx, S, vw, vh);

    if (S.counterFlashTimer <= 0) {
      window.GamesParkGraphics?.drawCinematicGrade(ctx, vw, vh, 'warm-rain');
    }

    ctx.restore();
  }

  _drawSky(ctx, S, vw, vh) {
    const z = S.zone;
    const grad = ctx.createLinearGradient(0, 0, 0, vh);
    grad.addColorStop(0, z.skyTop);
    grad.addColorStop(0.46, z.skyMid);
    grad.addColorStop(0.84, z.skyBot);
    grad.addColorStop(1, '#120a07');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, vw, vh);

    // Warm hazy desert-industrial sun disc
    const sunX = vw * 0.72;
    const sunY = vh * 0.24;
    const sunR = Math.min(vw, vh) * 0.34;
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, sunR);
    sunGrad.addColorStop(0, 'rgba(255, 243, 198, 0.72)');
    sunGrad.addColorStop(0.32, z.haze);
    sunGrad.addColorStop(1, 'rgba(255, 190, 100, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, vw, vh);

    // Diagonal dusty sun-haze rays
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = '#fff1c1';
    for (let i = 0; i < 4; i++) {
      const rx = vw * (0.18 + i * 0.24) + Math.sin(S.elapsedSec * 0.25 + i) * 18;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + vw * 0.09, 0);
      ctx.lineTo(rx - vw * 0.16, vh);
      ctx.lineTo(rx - vw * 0.24, vh);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawFarSkyline(ctx, S, camX, scale, groundScreenY, vw) {
    const parallaxX = -(camX * 0.2 * scale);
    const horizonY = groundScreenY - 76 * scale;
    ctx.save();
    ctx.fillStyle = S.zoneIndex === 2 ? '#3d1912' : '#583820';

    // Distant factory roofs & water tanks
    const tileW = 420 * scale;
    const startIdx = Math.floor(-parallaxX / tileW) - 1;
    const endIdx = startIdx + Math.ceil(vw / tileW) + 3;

    for (let i = startIdx; i <= endIdx; i++) {
      const bx = parallaxX + i * tileW;
      // Stepped factory ridge
      ctx.beginPath();
      ctx.moveTo(bx, horizonY + 140 * scale);
      ctx.lineTo(bx, horizonY - 62 * scale);
      ctx.lineTo(bx + 96 * scale, horizonY - 88 * scale);
      ctx.lineTo(bx + 96 * scale, horizonY - 46 * scale);
      ctx.lineTo(bx + 188 * scale, horizonY - 46 * scale);
      ctx.lineTo(bx + 210 * scale, horizonY - 122 * scale);
      ctx.lineTo(bx + 295 * scale, horizonY - 110 * scale);
      ctx.lineTo(bx + 320 * scale, horizonY - 38 * scale);
      ctx.lineTo(bx + tileW, horizonY - 56 * scale);
      ctx.lineTo(bx + tileW, horizonY + 140 * scale);
      ctx.closePath();
      ctx.fill();

      // Industrial gantry crane silhouette
      const cx = bx + 135 * scale;
      const cy = horizonY - 185 * scale;
      ctx.fillRect(cx, cy, 12 * scale, 165 * scale);
      ctx.fillRect(cx - 55 * scale, cy + 12 * scale, 180 * scale, 9 * scale);
      // Hanging crane hook cable
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = Math.max(1.5, 2.2 * scale);
      ctx.beginPath();
      ctx.moveTo(cx + 95 * scale, cy + 20 * scale);
      ctx.lineTo(cx + 95 * scale, cy + 88 * scale);
      ctx.stroke();

      // Refinery smokestack in Zone 2/3
      if (i % 2 === 0) {
        ctx.fillRect(bx + 336 * scale, horizonY - 160 * scale, 18 * scale, 130 * scale);
      }
    }
    ctx.restore();
  }

  _drawMidgroundYard(ctx, S, camX, scale, groundScreenY, vw) {
    const px = -(camX * 0.54 * scale);
    const tileW = 540 * scale;
    const startIdx = Math.floor(-px / tileW) - 1;
    const endIdx = startIdx + Math.ceil(vw / tileW) + 3;

    ctx.save();
    for (let i = startIdx; i <= endIdx; i++) {
      const x = px + i * tileW;
      const baseY = groundScreenY;

      // Stepped concrete industrial yard wall (matches Shank 2 0:59!)
      ctx.fillStyle = S.zoneIndex === 2 ? '#45241b' : '#634329';
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(2, 3 * scale);
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.lineTo(x, baseY - 172 * scale);
      ctx.lineTo(x + 150 * scale, baseY - 172 * scale);
      ctx.lineTo(x + 195 * scale, baseY - 118 * scale);
      ctx.lineTo(x + 340 * scale, baseY - 118 * scale);
      ctx.lineTo(x + 365 * scale, baseY - 196 * scale);
      ctx.lineTo(x + tileW, baseY - 196 * scale);
      ctx.lineTo(x + tileW, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Corrugated steel shanty shack with tilted roof
      const sx = x + 28 * scale;
      const sy = baseY - 224 * scale;
      const sw = 186 * scale;
      const sh = 224 * scale;
      ctx.fillStyle = S.zone.shackTone;
      ctx.fillRect(sx, sy, sw, sh);
      ctx.strokeRect(sx, sy, sw, sh);

      // Corrugated vertical ribs
      ctx.strokeStyle = 'rgba(10, 6, 5, 0.45)';
      ctx.lineWidth = Math.max(1, 1.8 * scale);
      for (let r = 14; r < 180; r += 16) {
        ctx.beginPath();
        ctx.moveTo(sx + r * scale, sy + 6 * scale);
        ctx.lineTo(sx + r * scale, baseY - 4 * scale);
        ctx.stroke();
      }

      // Shaded shadow cast beneath overhanging tin roof
      ctx.fillStyle = 'rgba(12, 6, 4, 0.36)';
      ctx.beginPath();
      ctx.moveTo(sx, sy + 10 * scale);
      ctx.lineTo(sx + sw, sy - 2 * scale);
      ctx.lineTo(sx + sw, sy + 30 * scale);
      ctx.lineTo(sx, sy + 38 * scale);
      ctx.closePath();
      ctx.fill();

      // Overhanging corrugated tin roof
      ctx.fillStyle = '#2d1a11';
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(2, 3 * scale);
      ctx.beginPath();
      ctx.moveTo(sx - 18 * scale, sy + 6 * scale);
      ctx.lineTo(sx + sw + 22 * scale, sy - 16 * scale);
      ctx.lineTo(sx + sw + 16 * scale, sy + 4 * scale);
      ctx.lineTo(sx - 14 * scale, sy + 20 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Warm backlit amber doorway + dramatic floor light spill (Shank 2 0:48-0:53!)
      const dx = sx + 96 * scale;
      const dy = baseY - 132 * scale;
      const dw = 62 * scale;
      const dh = 132 * scale;
      const doorGrad = ctx.createLinearGradient(dx, dy, dx, baseY);
      doorGrad.addColorStop(0, '#ffe394');
      doorGrad.addColorStop(0.55, '#c4863c');
      doorGrad.addColorStop(1, '#462814');
      ctx.fillStyle = doorGrad;
      ctx.fillRect(dx, dy, dw, dh);
      ctx.strokeRect(dx, dy, dw, dh);
      // Warm light beam spilling out onto yard
      ctx.fillStyle = 'rgba(255, 218, 128, 0.14)';
      ctx.beginPath();
      ctx.moveTo(dx, baseY);
      ctx.lineTo(dx + dw, baseY);
      ctx.lineTo(dx + dw + 38 * scale, baseY + 26 * scale);
      ctx.lineTo(dx - 24 * scale, baseY + 26 * scale);
      ctx.closePath();
      ctx.fill();

      // Wall grime / comic cross-hatch marks
      ctx.strokeStyle = 'rgba(10, 6, 5, 0.34)';
      ctx.lineWidth = Math.max(1.2, 2 * scale);
      for (let h = 0; h < 4; h++) {
        const hx = x + (225 + h * 18) * scale;
        const hy = baseY - (86 - h * 6) * scale;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + 12 * scale, hy + 26 * scale);
        ctx.stroke();
      }

      // Rusted steel gantry tower & X-bracing
      const gx = x + 318 * scale;
      const gy = baseY - 290 * scale;
      const gw = 112 * scale;
      ctx.strokeStyle = '#25140d';
      ctx.lineWidth = Math.max(3, 5 * scale);
      ctx.beginPath();
      ctx.moveTo(gx, baseY);
      ctx.lineTo(gx + 14 * scale, gy);
      ctx.moveTo(gx + gw, baseY);
      ctx.lineTo(gx + gw - 14 * scale, gy);
      // Cross girders
      for (let k = 0; k < 3; k++) {
        const y0 = baseY - k * 90 * scale;
        const y1 = y0 - 85 * scale;
        ctx.moveTo(gx + k * 4 * scale, y0);
        ctx.lineTo(gx + gw - (k + 1) * 4 * scale, y1);
        ctx.moveTo(gx + gw - k * 4 * scale, y0);
        ctx.lineTo(gx + (k + 1) * 4 * scale, y1);
      }
      ctx.stroke();

      // Background stenciled K2 freight crate on shack roof!
      const kx = sx + 22 * scale;
      const ky = sy - 44 * scale;
      ctx.fillStyle = '#8b5e30';
      ctx.strokeStyle = INK;
      ctx.lineWidth = Math.max(1.8, 2.4 * scale);
      ctx.fillRect(kx, ky, 44 * scale, 42 * scale);
      ctx.strokeRect(kx, ky, 44 * scale, 42 * scale);
      ctx.fillStyle = '#1b0f0a';
      ctx.font = `900 ${Math.round(16 * scale)}px Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('K2', kx + 22 * scale, ky + 28 * scale);

      // Overhead sagging power cable
      ctx.strokeStyle = '#170d09';
      ctx.lineWidth = Math.max(1.2, 2 * scale);
      ctx.beginPath();
      ctx.moveTo(x, baseY - 260 * scale);
      ctx.quadraticCurveTo(x + tileW * 0.5, baseY - 215 * scale, x + tileW, baseY - 260 * scale);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawGround(ctx, S, camX, visibleWorldW, groundFillH = 360) {
    const startX = Math.min(-320, Math.floor(camX / 120) * 120 - 120);
    const endX = camX + visibleWorldW + 260;

    // Dusty sunlit asphalt road surface
    const gGrad = ctx.createLinearGradient(0, GROUND_Y - 10, 0, GROUND_Y + 260);
    gGrad.addColorStop(0, S.zone.groundTop);
    gGrad.addColorStop(0.18, '#3f2d20');
    gGrad.addColorStop(0.45, S.zone.groundDark);
    gGrad.addColorStop(1, '#0c0705');
    ctx.fillStyle = gGrad;
    ctx.fillRect(startX, GROUND_Y - 12, endX - startX, Math.max(360, groundFillH));

    // Bold black comic kerb line separating wall from yard floor
    ctx.fillStyle = INK;
    ctx.fillRect(startX, GROUND_Y - 15, endX - startX, 5);

    // Subtle sunlit dust highlight band along walking lane
    ctx.fillStyle = 'rgba(255, 224, 152, 0.14)';
    ctx.fillRect(startX, GROUND_Y - 8, endX - startX, 18);

    // Hand-inked asphalt cracks & hazard paint dashes
    ctx.strokeStyle = 'rgba(10, 6, 5, 0.55)';
    ctx.lineWidth = 2.2;
    for (let x = startX; x < endX; x += 150) {
      ctx.beginPath();
      ctx.moveTo(x + 18, GROUND_Y + 8);
      ctx.lineTo(x + 48, GROUND_Y + 14);
      ctx.lineTo(x + 74, GROUND_Y + 7);
      ctx.stroke();

      // Faded yellow yard lane stripe
      ctx.fillStyle = 'rgba(235, 178, 66, 0.25)';
      ctx.fillRect(x + 82, GROUND_Y + 22, 46, 5);
    }
  }

  _drawSplats(ctx, S) {
    for (const sp of S.splats) {
      ctx.save();
      ctx.globalAlpha = sp.alpha;
      ctx.fillStyle = '#991016';
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, sp.rx, sp.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d41a22';
      ctx.beginPath();
      ctx.ellipse(sp.x - sp.rx * 0.2, sp.y - 1, sp.rx * 0.52, sp.ry * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawCrates(ctx, S) {
    for (const c of S.crates) {
      if (c.broken) continue;
      const sx = c.shake > 0 ? Math.sin(S.elapsedSec * 90) * 5 : 0;
      const x = c.x - c.w / 2 + sx;
      const y = c.y - c.h;

      // Ground shadow
      ctx.fillStyle = 'rgba(10, 6, 5, 0.45)';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y + 4, c.w * 0.58, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.fillStyle = '#a36e38';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.fillRect(x, y, c.w, c.h);
      ctx.strokeRect(x, y, c.w, c.h);

      // Inner framed plank panel
      ctx.fillStyle = '#845526';
      ctx.fillRect(x + 7, y + 7, c.w - 14, c.h - 14);
      ctx.strokeRect(x + 7, y + 7, c.w - 14, c.h - 14);

      // Diagonal brace
      ctx.beginPath();
      ctx.moveTo(x + 7, y + c.h - 7);
      ctx.lineTo(x + c.w - 7, y + 7);
      ctx.stroke();

      // Stencil K2 label (iconic Shank 2 detail from 0:59!)
      ctx.fillStyle = '#180c07';
      ctx.font = '900 20px Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(c.stencil, c.x + sx, y + 39);

      // Cracks if already hit once
      if (c.hp === 1) {
        ctx.strokeStyle = '#fff0c2';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + 12, y + 14);
        ctx.lineTo(x + 30, y + 32);
        ctx.lineTo(x + 48, y + 46);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawPickups(ctx, S) {
    for (const pk of S.pickups) {
      const bobY = pk.y + Math.sin(pk.bob) * 5;
      ctx.save();
      ctx.translate(pk.x, bobY);

      // Glow aura
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 30);
      glow.addColorStop(0, pk.kind === 'heal' ? 'rgba(130, 240, 110, 0.55)' : 'rgba(255, 207, 92, 0.55)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      if (pk.kind === 'heal') {
        // Graphic-novel Medkit / Roast pack
        ctx.fillStyle = '#fff5dc';
        ctx.fillRect(-16, -13, 32, 26);
        ctx.strokeRect(-16, -13, 32, 26);
        ctx.fillStyle = '#e02026';
        ctx.fillRect(-4, -9, 8, 18);
        ctx.fillRect(-9, -4, 18, 8);
      } else {
        // Grenade refill box
        ctx.fillStyle = '#7e9c4c';
        ctx.beginPath();
        ctx.arc(0, 2, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffd86b';
        ctx.fillRect(-5, -16, 10, 6);
        ctx.strokeRect(-5, -16, 10, 6);
      }
      ctx.restore();
    }
  }

  _drawShank(ctx, S) {
    const p = S.player;
    ctx.save();

    // Ground shadow
    const airRatio = Math.max(0.35, 1 - (GROUND_Y - p.y) / 340);
    ctx.fillStyle = 'rgba(10, 6, 5, 0.52)';
    ctx.beginPath();
    ctx.ellipse(p.x, GROUND_Y + 4, 34 * airRatio, 9 * airRatio, 0, 0, Math.PI * 2);
    ctx.fill();

    // Blink lightly when invulnerable after damage
    if (p.invulnTimer > 0 && p.action !== 'counter' && Math.floor(S.elapsedSec * 24) % 2 === 0) {
      ctx.globalAlpha = 0.6;
    }

    ctx.translate(p.x, p.y);
    ctx.scale(p.dir, p.crouching ? 0.76 : 1);

    const runCycle = p.action === 'run' ? Math.sin(p.animTime * 15) : 0;
    const idleBob = p.action === 'idle' ? Math.sin(p.animTime * 5.2) * 2.5 : 0;
    const atkProg = p.actionDur > 0 ? 1 - p.actionTimer / p.actionDur : 0;
    const lean =
      p.action === 'crouch' ? 0.22 :
      p.action === 'run' ? 0.14 :
      p.action === 'knife' ? 0.24 :
      p.action === 'machete' ? -0.1 + atkProg * 0.44 :
      p.action === 'counter' ? 0.28 :
      p.action === 'hurt' ? -0.26 : 0.05;

    // Graphic-novel muscular comic-inked brawler silhouette + crisp white rim pop (Shank 2 0:55 & 0:59!)
    const drawPose = (rimMode) => {
      ctx.save();
      ctx.translate(0, idleBob);

      const strokeCol = rimMode ? '#ffffff' : INK;
      const lw = rimMode ? 7.6 : 3.4;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = lw;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      // Dynamic wide athletic brawler stance legs + heavy laced combat boots
      const backLegX = -18 - runCycle * 18;
      const frontLegX = 18 + runCycle * 18;
      const backKneeX = backLegX * 0.55 - 4;
      const frontKneeX = frontLegX * 0.62 + 6;
      const backKneeY = -27 - Math.max(0, -runCycle) * 8;
      const frontKneeY = -27 - Math.max(0, runCycle) * 8;
      const liftBack = p.onGround ? Math.max(0, -runCycle) * 11 : 16;
      const liftFront = p.onGround ? Math.max(0, runCycle) * 11 : 6;

      // Back Leg (dark charcoal jeans + thick boot)
      ctx.fillStyle = '#1b1a1f';
      ctx.beginPath();
      ctx.moveTo(-12, -48);
      ctx.lineTo(backKneeX - 8, backKneeY);
      ctx.lineTo(backLegX - 9, -liftBack - 10);
      ctx.lineTo(backLegX - 11, -liftBack);
      ctx.lineTo(backLegX + 12, -liftBack);
      ctx.lineTo(backLegX + 8, -liftBack - 12);
      ctx.lineTo(backKneeX + 9, backKneeY);
      ctx.lineTo(4, -46);
      ctx.closePath();
      if (!rimMode) ctx.fill();
      ctx.stroke();

      // Front Leg (angled brawler knee + chunky laced boot toe)
      ctx.fillStyle = '#292730';
      ctx.beginPath();
      ctx.moveTo(-2, -48);
      ctx.lineTo(frontKneeX - 6, frontKneeY);
      ctx.lineTo(frontLegX - 7, -liftFront - 11);
      ctx.lineTo(frontLegX - 8, -liftFront);
      ctx.lineTo(frontLegX + 19, -liftFront);
      ctx.lineTo(frontLegX + 15, -liftFront - 10);
      ctx.lineTo(frontKneeX + 11, frontKneeY);
      ctx.lineTo(15, -48);
      ctx.closePath();
      if (!rimMode) ctx.fill();
      ctx.stroke();

      // Boot sole detail
      if (!rimMode) {
        ctx.fillStyle = '#0d0908';
        ctx.fillRect(frontLegX - 8, -liftFront - 5, 26, 5);
        ctx.fillRect(backLegX - 11, -liftBack - 5, 22, 5);
      }

      // Broad V-tapered muscular torso with open crimson jacket & black ink folds
      ctx.save();
      ctx.translate(0, -48);
      ctx.rotate(lean);

      // Back Arm (muscular bicep + taped forearm + 2nd gleaming combat dagger)
      ctx.save();
      ctx.translate(-16, -34);
      const backArmAng = p.action === 'knife' ? -1.05 + Math.sin(atkProg * Math.PI) * 2.25 : -0.52 - runCycle * 0.48;
      ctx.rotate(backArmAng);
      ctx.fillStyle = '#a8171d';
      ctx.beginPath();
      ctx.moveTo(-9, -6);
      ctx.lineTo(9, -4);
      ctx.lineTo(7, 20);
      ctx.lineTo(-8, 19);
      ctx.closePath();
      if (!rimMode) ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#cfa078';
      ctx.beginPath();
      ctx.moveTo(-7, 17);
      ctx.lineTo(7, 18);
      ctx.lineTo(5, 36);
      ctx.lineTo(-6, 35);
      ctx.closePath();
      if (!rimMode) ctx.fill();
      ctx.stroke();
      if (!rimMode) {
        // White hand wrap
        ctx.fillStyle = '#e5dcc8';
        ctx.fillRect(-6, 26, 12, 8);
        ctx.strokeRect(-6, 26, 12, 8);
        // 2nd Razor Dagger
        ctx.fillStyle = '#f2f7fc';
        ctx.beginPath();
        ctx.moveTo(-2, 34);
        ctx.lineTo(30, 39);
        ctx.lineTo(3, 47);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      // Muscular chest & crossed tactical harness
      ctx.fillStyle = '#252122';
      ctx.beginPath();
      ctx.moveTo(-16, 2);
      ctx.lineTo(-27, -45);
      ctx.lineTo(0, -49);
      ctx.lineTo(27, -44);
      ctx.lineTo(16, 2);
      ctx.closePath();
      if (!rimMode) ctx.fill();
      ctx.stroke();

      // Open Crimson Jacket left & right flared lapels + high collar!
      ctx.fillStyle = p.flashTimer > 0 ? '#ffffff' : '#d61f26';
      ctx.beginPath();
      ctx.moveTo(-27, -45);
      ctx.lineTo(-14, -52);
      ctx.lineTo(-8, -42);
      ctx.lineTo(-11, 6);
      ctx.lineTo(-29, 9);
      ctx.closePath();
      if (!rimMode) ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(8, -42);
      ctx.lineTo(18, -51);
      ctx.lineTo(28, -44);
      ctx.lineTo(27, 8);
      ctx.lineTo(10, 4);
      ctx.closePath();
      if (!rimMode) ctx.fill();
      ctx.stroke();

      // Cel-shaded comic shadow fold on crimson jacket + golden buckle belt
      if (!rimMode) {
        ctx.fillStyle = '#8b1016';
        ctx.beginPath();
        ctx.moveTo(-27, -40);
        ctx.lineTo(-18, -40);
        ctx.lineTo(-20, 7);
        ctx.lineTo(-29, 9);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#15100e';
        ctx.fillRect(-19, -5, 38, 10);
        ctx.strokeRect(-19, -5, 38, 10);
        ctx.fillStyle = '#f2b749';
        ctx.fillRect(0, -4, 10, 8);
      }

      // Expressive Comic-Book Head + Crimson Bandana + Whipping Tails!
      ctx.save();
      ctx.translate(4, -59);

      // Trailing crimson bandana tails whipping dramatically behind head
      const wave1 = Math.sin(p.bandanaPhase) * 10;
      const wave2 = Math.cos(p.bandanaPhase * 1.15) * 11;
      ctx.fillStyle = '#e02026';
      ctx.beginPath();
      ctx.moveTo(-12, -6);
      ctx.quadraticCurveTo(-32, -11 + wave1 * 0.5, -54, -3 + wave1);
      ctx.lineTo(-46, 8 + wave1);
      ctx.quadraticCurveTo(-28, 2 + wave1 * 0.4, -10, 2);
      ctx.closePath();
      if (!rimMode) ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#991117';
      ctx.beginPath();
      ctx.moveTo(-11, -1);
      ctx.quadraticCurveTo(-28, 9 + wave2 * 0.4, -44, 19 + wave2);
      ctx.lineTo(-34, 24 + wave2);
      ctx.quadraticCurveTo(-21, 13 + wave2 * 0.3, -9, 5);
      ctx.closePath();
      if (!rimMode) ctx.fill();
      ctx.stroke();

      // Sculpted comic jaw & face with brow shadow
      ctx.fillStyle = '#dba47b';
      ctx.beginPath();
      ctx.moveTo(-12, -12);
      ctx.lineTo(13, -12);
      ctx.lineTo(16, 1);
      ctx.lineTo(11, 12);
      ctx.lineTo(1, 15);
      ctx.lineTo(-11, 9);
      ctx.closePath();
      if (!rimMode) ctx.fill();
      ctx.stroke();

      // Dynamic spiky dark hair crown
      ctx.fillStyle = '#140f0f';
      ctx.beginPath();
      ctx.moveTo(-15, -9);
      ctx.lineTo(-19, -22);
      ctx.lineTo(-8, -18);
      ctx.lineTo(-2, -29);
      ctx.lineTo(6, -19);
      ctx.lineTo(15, -24);
      ctx.lineTo(14, -10);
      ctx.closePath();
      if (!rimMode) ctx.fill();
      ctx.stroke();

      // Crimson bandana headband across brow
      ctx.fillStyle = '#e52228';
      ctx.beginPath();
      ctx.moveTo(-14, -13);
      ctx.lineTo(15, -11);
      ctx.lineTo(15, -4);
      ctx.lineTo(-14, -5);
      ctx.closePath();
      if (!rimMode) ctx.fill();
      ctx.stroke();

      // Fierce comic eyes, nose bridge & grim smirk
      if (!rimMode) {
        ctx.fillStyle = 'rgba(20, 10, 8, 0.25)';
        ctx.fillRect(-11, 4, 24, 9); // rugged stubble shadow
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(4, -2);
        ctx.lineTo(13, -4);
        ctx.lineTo(12, 1.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(2, 8);
        ctx.lineTo(11, 6.5);
        ctx.stroke();
      }
      ctx.restore();

      // Front Muscular Arm + Active Weapon (Dual Knives / Broad Machete / Chain-Whip)
      ctx.save();
      ctx.translate(15, -35);
      let frontArmAng = 0.22 + runCycle * 0.45;
      if (p.action === 'knife') frontArmAng = -1.4 + atkProg * 2.65;
      else if (p.action === 'machete') frontArmAng = 1.2 - atkProg * 3.05;
      else if (p.action === 'whip' || p.action === 'counter') frontArmAng = -0.8 + atkProg * 0.9;
      else if (p.action === 'grenade') frontArmAng = -1.45 + atkProg * 1.95;
      ctx.rotate(frontArmAng);

      // Rolled crimson sleeve + muscular bicep + taped wrist
      ctx.fillStyle = '#e02026';
      ctx.beginPath();
      ctx.moveTo(-9, -6);
      ctx.lineTo(10, -4);
      ctx.lineTo(8, 20);
      ctx.lineTo(-9, 19);
      ctx.closePath();
      if (!rimMode) ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#dba47b';
      ctx.beginPath();
      ctx.moveTo(-7, 17);
      ctx.lineTo(8, 18);
      ctx.lineTo(6, 38);
      ctx.lineTo(-6, 37);
      ctx.closePath();
      if (!rimMode) ctx.fill();
      ctx.stroke();

      // Active weapon blade in hand
      if (!rimMode) {
        ctx.fillStyle = '#e5dcc8';
        ctx.fillRect(-6, 27, 13, 8);
        ctx.strokeRect(-6, 27, 13, 8);

        if (p.action === 'machete' || p.action === 'counter') {
          // Broad Heavy Machete with glint ridge!
          ctx.fillStyle = '#f2f6fa';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-2, 35);
          ctx.lineTo(56, 44);
          ctx.lineTo(66, 26);
          ctx.lineTo(4, 24);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#9aa6b4';
          ctx.beginPath();
          ctx.moveTo(4, 27);
          ctx.lineTo(61, 29);
          ctx.lineTo(57, 35);
          ctx.lineTo(2, 31);
          ctx.closePath();
          ctx.fill();
        } else {
          // Gleaming Combat Knife
          ctx.fillStyle = '#f2f6fa';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.moveTo(0, 35);
          ctx.lineTo(35, 37);
          ctx.lineTo(4, 46);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();

      ctx.restore(); // torso
      ctx.restore(); // idleBob
    };

    // Pass 1: crisp white graphic-novel rim outline (makes Shank POP like 0:55 & 0:59!)
    drawPose(true);
    // Pass 2: rich cel-shaded ink fill & bold black comic outline
    drawPose(false);

    ctx.restore();
  }

  _drawEnemy(ctx, S, e) {
    ctx.save();

    // Shadow
    const airRatio = Math.max(0.32, 1 - (GROUND_Y - e.y) / 360);
    ctx.fillStyle = 'rgba(10, 6, 5, 0.48)';
    ctx.beginPath();
    ctx.ellipse(e.x, GROUND_Y + 4, (e.w * 0.62) * airRatio, 9 * airRatio, 0, 0, Math.PI * 2);
    ctx.fill();

    if (e.state === 'dead') {
      ctx.globalAlpha = Math.max(0, Math.min(1, e.deadTimer * 1.4));
    }

    ctx.translate(e.x, e.y);

    // Mid-air juggle spin/tilt!
    if (!e.onGround || e.state === 'dead') {
      const rot = e.state === 'dead' ? -e.dir * 1.35 : Math.sin(e.animTime * 11) * 0.45 - e.dir * 0.35;
      ctx.translate(0, -e.h * 0.45);
      ctx.rotate(rot);
      ctx.translate(0, e.h * 0.45);
    }

    ctx.scale(e.dir, 1);

    const s = e.isBoss ? 1.38 : e.type === 'butcher' ? 1.12 : 0.98;
    ctx.scale(s, s);

    const walk = e.state === 'approach' || e.state === 'rush' ? Math.sin(e.animTime * (e.state === 'rush' ? 22 : 12)) : 0;
    const isHit = e.flashTimer > 0;
    const isWindup = e.state === 'windup';
    const isAttack = e.state === 'attack' || e.state === 'rush';

    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Bent athletic legs + combat boots
    ctx.fillStyle = isHit ? '#ffffff' : e.pants;
    const l1 = -16 - walk * 15;
    const l2 = 16 + walk * 15;
    ctx.beginPath();
    ctx.moveTo(-12, -46);
    ctx.lineTo(l1 - 8, -24);
    ctx.lineTo(l1 - 9, 0);
    ctx.lineTo(l1 + 10, 0);
    ctx.lineTo(l1 + 8, -24);
    ctx.lineTo(3, -44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-2, -46);
    ctx.lineTo(l2 - 6, -24);
    ctx.lineTo(l2 - 7, 0);
    ctx.lineTo(l2 + 16, 0);
    ctx.lineTo(l2 + 12, -24);
    ctx.lineTo(14, -46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Muscular V-tapered Cartel Torso
    ctx.save();
    ctx.translate(0, -46);
    const torsoRot = isWindup ? -0.24 : isAttack ? 0.3 : e.state === 'stunned' ? -0.2 : 0.1;
    ctx.rotate(torsoRot);

    ctx.fillStyle = isHit ? '#ff6969' : e.shirt;
    ctx.beginPath();
    ctx.moveTo(-17, 2);
    ctx.lineTo(-27, -46);
    ctx.lineTo(0, -50);
    ctx.lineTo(27, -45);
    ctx.lineTo(17, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Graphic-novel cel shading half-shadow on back of torso
    if (!isHit) {
      ctx.fillStyle = 'rgba(10, 6, 5, 0.28)';
      ctx.beginPath();
      ctx.moveTo(-17, 2);
      ctx.lineTo(-27, -46);
      ctx.lineTo(-4, -48);
      ctx.lineTo(-6, 2);
      ctx.closePath();
      ctx.fill();
    }

    // Tactical vest / Boss armored pauldrons & chest straps
    if (e.isBoss || e.type === 'butcher') {
      ctx.fillStyle = isHit ? '#ffffff' : e.isBoss ? '#6d161a' : '#2a2e36';
      ctx.beginPath();
      ctx.moveTo(-25, -46);
      ctx.lineTo(25, -45);
      ctx.lineTo(20, -14);
      ctx.lineTo(-21, -14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Red tactical chest stripes (matches videoA 0:59 armored enforcer!)
      if (!isHit) {
        ctx.fillStyle = '#cf2027';
        ctx.fillRect(-14, -40, 7, 24);
        ctx.fillRect(6, -40, 7, 24);
      }
      if (e.isBoss) {
        ctx.fillStyle = '#535963';
        ctx.beginPath();
        ctx.arc(-25, -42, 14, 0, Math.PI * 2);
        ctx.arc(25, -42, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Sculpted comic head & fierce brow
    ctx.save();
    ctx.translate(4, -59);
    ctx.fillStyle = isHit ? '#ffffff' : e.skin;
    ctx.beginPath();
    ctx.moveTo(-11, -13);
    ctx.lineTo(12, -13);
    ctx.lineTo(15, 2);
    ctx.lineTo(8, 13);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (e.isBoss) {
      ctx.fillStyle = '#2d2828';
      ctx.beginPath();
      ctx.moveTo(-13, -15);
      ctx.lineTo(14, -15);
      ctx.lineTo(16, 4);
      ctx.lineTo(7, 14);
      ctx.lineTo(-12, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff3232';
      ctx.fillRect(3, -5, 9, 4);
      ctx.fillStyle = '#d9dee6';
      ctx.fillRect(2, 4, 10, 4);
    } else {
      ctx.fillStyle = e.type === 'stalker' ? '#2c3d24' : '#3a1a16';
      ctx.fillRect(-13, -14, 27, 8);
      ctx.strokeRect(-13, -14, 27, 8);
      ctx.fillStyle = '#fff5d6';
      ctx.beginPath();
      ctx.moveTo(4, -2);
      ctx.lineTo(12, -4);
      ctx.lineTo(11, 1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(2, 7);
      ctx.lineTo(11, 6);
      ctx.stroke();
    }
    ctx.restore();

    // Weapon Arm
    ctx.save();
    ctx.translate(12, -32);
    const armAngle = isWindup ? -1.85 : isAttack ? 0.55 : -0.15 + walk * 0.35;
    ctx.rotate(armAngle);

    ctx.fillStyle = isHit ? '#ffffff' : e.skin;
    ctx.beginPath();
    ctx.roundRect(-7, -4, 15, 36, 6);
    ctx.fill();
    ctx.stroke();

    // Enemy Weapon: Boss Chainsaw, Butcher Cleaver, or Thug Machete
    if (e.isBoss) {
      // Revving Cartel Chainsaw!
      const jitter = Math.sin(S.elapsedSec * 55) * 1.8;
      ctx.translate(0, jitter);
      ctx.fillStyle = '#c82024';
      ctx.fillRect(-4, 26, 26, 18);
      ctx.strokeRect(-4, 26, 26, 18);
      ctx.fillStyle = '#dce3eb';
      ctx.beginPath();
      ctx.roundRect(18, 28, 56, 14, 6);
      ctx.fill();
      ctx.stroke();
      // Saw teeth
      ctx.fillStyle = '#140c0a';
      for (let t = 22; t < 68; t += 9) {
        ctx.fillRect(t, 25, 4, 4);
        ctx.fillRect(t + 3, 41, 4, 4);
      }
    } else if (e.type === 'butcher') {
      // Heavy Butcher Cleaver
      ctx.fillStyle = '#cfd7e0';
      ctx.beginPath();
      ctx.moveTo(0, 30);
      ctx.lineTo(44, 24);
      ctx.lineTo(46, 46);
      ctx.lineTo(4, 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Cartel Machete / Knife
      ctx.fillStyle = '#dfe5ec';
      ctx.beginPath();
      ctx.moveTo(0, 30);
      ctx.lineTo(38, 33);
      ctx.lineTo(4, 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore(); // arm
    ctx.restore(); // torso
    ctx.restore(); // enemy root

    // Compact overhead enemy HP bar (non-boss, only when damaged)
    if (!e.isBoss && e.state !== 'dead' && e.hp < e.maxHp) {
      const bw = 48;
      const bh = 6;
      const bx = e.x - bw / 2;
      const by = e.y - e.h - 14;
      ctx.fillStyle = INK;
      ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      ctx.fillStyle = '#3d1310';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#e02026';
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
    }
  }

  _drawCounterPrompt(ctx, S, e) {
    // Iconic Shank 2 pulsing crimson ! icon right above enemy's head!
    const pulse = 1 + Math.sin(S.elapsedSec * 28) * 0.16;
    const x = e.x;
    const y = e.y - e.h - 42;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);

    // Expanding crimson urgency ring
    const ringProg = (S.elapsedSec * 3.5) % 1;
    ctx.strokeStyle = `rgba(255, 45, 54, ${1 - ringProg})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 18 + ringProg * 28, 0, Math.PI * 2);
    ctx.stroke();

    // Jagged crimson diamond badge
    ctx.fillStyle = '#e81c24';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(22, 0);
    ctx.lineTo(0, 26);
    ctx.lineTo(-22, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bold cream-white ! mark
    ctx.fillStyle = '#fff9e0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.fillRect(-4.5, -14, 9, 17);
    ctx.strokeRect(-4.5, -14, 9, 17);
    ctx.beginPath();
    ctx.arc(0, 10, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crisp micro-tag below badge
    ctx.font = '900 12px Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff9e0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.strokeText('COUNTER!', 0, -32);
    ctx.fillText('COUNTER!', 0, -32);

    ctx.restore();
  }

  _drawGrenade(ctx, g) {
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.rot);

    ctx.fillStyle = '#738f48';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Grid seams
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(9, 0);
    ctx.moveTo(0, -11);
    ctx.lineTo(0, 11);
    ctx.stroke();

    // Fuse top & glowing spark
    ctx.fillStyle = '#d4d8de';
    ctx.fillRect(-4, -16, 8, 5);
    ctx.strokeRect(-4, -16, 8, 5);
    ctx.fillStyle = '#ffcf5c';
    ctx.beginPath();
    ctx.arc(6, -15, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawSlash(ctx, sl) {
    const p = Math.min(1, sl.t / sl.dur);
    const alpha = Math.max(0, 1 - p * p);

    ctx.save();
    ctx.globalAlpha = alpha;

    if (sl.kind === 'launcher' || sl.kind === 'machete') {
      // ICONIC GIANT STARK-WHITE SHANK 2 MACHETE CRESCENT ARC (matching videoA 0:49 & 0:55!)
      ctx.translate(sl.x, sl.y);
      ctx.scale(sl.dir, 1);

      const r = sl.radius * (0.88 + p * 0.2);
      const startA = sl.kind === 'launcher' ? 1.15 : -1.55;
      const endA = sl.kind === 'launcher' ? -1.95 : 1.55;
      const ccw = sl.kind === 'launcher';

      // Crimson outer energy edge
      ctx.fillStyle = 'rgba(224, 32, 38, 0.45)';
      ctx.beginPath();
      ctx.arc(0, 0, r + 9, startA, endA, ccw);
      ctx.arc(-22, 6, r * 0.72, endA, startA, !ccw);
      ctx.closePath();
      ctx.fill();

      // Pure stark-white graphic-novel crescent blade sweep with black comic outline!
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, r, startA, endA, ccw);
      ctx.arc(-26, 4, r * 0.68, endA, startA, !ccw);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (sl.kind === 'knife') {
      // Blistering dual-knife crisscrossing stark-white streaks
      ctx.translate(sl.x, sl.y);
      ctx.scale(sl.dir, 1);
      const tilt = (sl.step % 2 === 0 ? -0.42 : 0.45) + (sl.step === 3 ? 0.2 : 0);
      ctx.rotate(tilt);

      const r = sl.radius * (0.85 + p * 0.25);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, -8);
      ctx.quadraticCurveTo(r * 0.25, -24, r, 0);
      ctx.quadraticCurveTo(r * 0.2, -5, -r * 0.55, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Parallel second knife streak
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, 10);
      ctx.quadraticCurveTo(r * 0.3, 24, r * 0.92, 9);
      ctx.quadraticCurveTo(r * 0.25, 11, -r * 0.4, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (sl.kind === 'whip') {
      // Chunky inked iron chain-whip arc (matching videoA 0:53!)
      const ext = Math.sin(Math.min(1, p * 1.45) * Math.PI * 0.5);
      const x0 = sl.x;
      const y0 = sl.y;
      const x1 = x0 + (sl.endX - x0) * ext;
      const y1 = y0 + (sl.endY - y0) * ext;
      const midX = (x0 + x1) * 0.5;
      const midY = Math.min(y0, y1) - 48 * (1 - p);

      // Stark-white motion trail
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 10 * (1 - p);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(midX, midY - 12, x1, y1);
      ctx.stroke();

      // Chunky iron chain links
      const links = 14;
      for (let i = 0; i <= links; i++) {
        const u = i / links;
        const inv = 1 - u;
        const lx = inv * inv * x0 + 2 * inv * u * midX + u * u * x1;
        const ly = inv * inv * y0 + 2 * inv * u * midY + u * u * y1;
        ctx.fillStyle = i % 2 === 0 ? '#cfd6df' : '#535a63';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 7.5, 5, u * 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Whip-crack starburst at tip
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x1, y1, 16 * (1 - p), 0, Math.PI * 2);
      ctx.fill();
    } else if (sl.kind === 'counter') {
      // Dramatic radial comic-noir counter impact starburst!
      ctx.translate(sl.x, sl.y);
      const r = sl.radius * (0.45 + p * 0.85);
      ctx.fillStyle = '#e02026';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      const spikes = 14;
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i * Math.PI) / spikes;
        const rad = i % 2 === 0 ? r : r * 0.42;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
    } else if (sl.kind === 'explosion') {
      // Fiery comic-noir frag grenade detonation!
      ctx.translate(sl.x, sl.y);
      const r = sl.radius * (0.35 + p * 0.85);
      const spikes = 16;

      ctx.fillStyle = '#e02026';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i * Math.PI) / spikes + p * 0.4;
        const rad = i % 2 === 0 ? r : r * 0.56;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffcf5c';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.54, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawParticles(ctx, S) {
    for (const pt of S.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;

      if (pt.shape === 'smoke') {
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * (1.3 - a * 0.4), 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.shape === 'plank') {
        ctx.fillRect(-pt.size * 1.1, -pt.size * 0.4, pt.size * 2.2, pt.size * 0.8);
        ctx.strokeRect(-pt.size * 1.1, -pt.size * 0.4, pt.size * 2.2, pt.size * 0.8);
      } else {
        // Bold comic shard/splatter diamond
        ctx.beginPath();
        ctx.moveTo(0, -pt.size);
        ctx.lineTo(pt.size * 0.7, 0);
        ctx.lineTo(0, pt.size);
        ctx.lineTo(-pt.size * 0.7, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawJuggleBanner(ctx, S) {
    const jb = S.juggleBanner;
    if (jb.timer <= 0 || jb.count <= 0) return;

    const alpha = Math.min(1, jb.timer * 2.4);
    const popScale = 1 + jb.pop * 0.32;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(jb.x, jb.y);
    ctx.scale(popScale, popScale);
    ctx.transform(1, 0, -0.16, 1, 0, 0);

    // Bold crimson JUGGLE headline (matching videoA 0:55!)
    ctx.font = '900 32px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.5;
    ctx.strokeText('JUGGLE', 0, 0);
    ctx.fillStyle = '#e82228';
    ctx.fillText('JUGGLE', 0, 0);

    // Crisp stark-white numeric juggle count directly beneath
    ctx.font = '900 28px Impact, "Arial Black", sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText(String(jb.count), 0, 29);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(jb.count), 0, 29);

    ctx.restore();
  }

  _drawCallouts(ctx, S) {
    for (const co of S.callouts) {
      const a = Math.min(1, (co.life / co.maxLife) * 2.2);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(co.x, co.y);
      ctx.scale(co.scale, co.scale);
      ctx.transform(1, 0, -0.14, 1, 0, 0);

      ctx.font = '900 26px Impact, "Arial Black", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6;
      ctx.strokeText(co.text, 0, 0);
      ctx.fillStyle = co.color;
      ctx.fillText(co.text, 0, 0);

      if (co.sub) {
        ctx.font = '900 16px Impact, sans-serif';
        ctx.lineWidth = 4.5;
        ctx.strokeText(co.sub, 0, 20);
        ctx.fillStyle = '#ffcf5c';
        ctx.fillText(co.sub, 0, 20);
      }
      ctx.restore();
    }
  }

  _drawForegroundBarricades(ctx, S, camX, vw, vh) {
    // Signature Shank 2 dark foreground silhouette wooden X-barricades & barbed wire (0:48-0:53!)
    const px = -(camX * 1.38);
    const spacing = 540;
    const startIdx = Math.floor(-px / spacing) - 1;
    const endIdx = startIdx + Math.ceil(vw / spacing) + 2;

    ctx.save();
    ctx.fillStyle = '#090504';
    ctx.strokeStyle = '#090504';

    for (let i = startIdx; i <= endIdx; i++) {
      const bx = px + i * spacing + 40;
      const by = vh + 8;

      // Crossed jagged spiked barricade beams
      ctx.lineWidth = 14;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(bx - 52, by);
      ctx.lineTo(bx + 36, by - 112);
      ctx.moveTo(bx + 48, by);
      ctx.lineTo(bx - 38, by - 104);
      ctx.moveTo(bx - 8, by);
      ctx.lineTo(bx + 6, by - 122);
      ctx.stroke();

      // Barbed wire coil loop looping between barricades
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(bx + 26, by - 68);
      ctx.quadraticCurveTo(bx + 125, by - 18, bx + 225, by - 46);
      ctx.stroke();

      // Wire barbs
      for (let k = 0; k < 5; k++) {
        const wx = bx + 52 + k * 34;
        const wy = by - 52 + Math.sin(k * 1.2) * 14;
        ctx.beginPath();
        ctx.moveTo(wx - 5, wy - 5);
        ctx.lineTo(wx + 5, wy + 5);
        ctx.moveTo(wx + 5, wy - 5);
        ctx.lineTo(wx - 5, wy + 5);
        ctx.stroke();
      }
    }

    // Subtle dark silhouette base rim
    ctx.fillRect(0, vh - 12, vw, 14);
    ctx.restore();
  }

  _drawDustAndAtmosphere(ctx, S, vw, vh) {
    // Drifting sunlit amber dust motes
    ctx.save();
    ctx.fillStyle = 'rgba(255, 224, 155, 0.35)';
    for (const d of this.dust) {
      const x = ((d.x - S.elapsedSec * d.spd) % (vw + 80) + (vw + 80)) % (vw + 80) - 40;
      const y = (d.y + Math.sin(S.elapsedSec * 1.4 + d.phase) * 18) % vh;
      ctx.beginPath();
      ctx.arc(x, y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Slow-mo counter crimson edge vignette flash
    if (S.counterFlashTimer > 0) {
      const a = (S.counterFlashTimer / 0.28) * 0.42;
      const vig = ctx.createRadialGradient(vw * 0.5, vh * 0.5, vw * 0.2, vw * 0.5, vh * 0.5, vw * 0.72);
      vig.addColorStop(0, 'rgba(255, 255, 255, 0)');
      vig.addColorStop(1, `rgba(224, 24, 30, ${a})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, vw, vh);
    }
    ctx.restore();
  }

  _drawHitsCounter(ctx, S, vw, vh) {
    if (S.comboCount < 2) return;

    // Massive onscreen 12 HITS combo counter (matching videoA 0:49-0:53!)
    const pop = 1 + S.comboPop * 0.3;
    const x = vw - Math.max(54, Math.min(115, vw * 0.14));
    const y = Math.max(108, vh * 0.23);

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pop, pop);
    ctx.transform(1, 0, -0.12, 1, 0, 0);

    const numSize = vw < 480 ? 48 : 66;
    ctx.font = `900 ${numSize}px Impact, "Arial Black", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.strokeText(String(S.comboCount), 0, 0);
    ctx.fillStyle = S.comboCount >= 10 ? '#ffcf5c' : '#ffffff';
    ctx.fillText(String(S.comboCount), 0, 0);

    const labelSize = vw < 480 ? 20 : 26;
    ctx.font = `900 ${labelSize}px Impact, "Arial Black", sans-serif`;
    ctx.lineWidth = 6;
    ctx.strokeText('HITS', 0, labelSize + 4);
    ctx.fillStyle = '#fff4d6';
    ctx.fillText('HITS', 0, labelSize + 4);

    // Shrinking combo decay bar
    const barW = 76;
    const ratio = Math.max(0, Math.min(1, S.comboTimer / 3.25));
    ctx.fillStyle = INK;
    ctx.fillRect(-barW / 2 - 2, labelSize + 12, barW + 4, 8);
    ctx.fillStyle = '#e02026';
    ctx.fillRect(-barW / 2, labelSize + 14, barW * ratio, 4);

    ctx.restore();
  }

  _drawBossBar(ctx, S, vw, vh) {
    const boss = S.enemies.find((e) => e.isBoss && e.state !== 'dead');
    if (!boss) return;

    const barW = Math.min(420, vw - 40);
    const barH = 16;
    const x = (vw - barW) * 0.5;
    const y = vh < 480 ? 64 : 84;

    ctx.save();
    ctx.font = '900 15px Impact, "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.5;
    ctx.strokeText('BOSS · EL CARNICERO', vw * 0.5, y - 6);
    ctx.fillStyle = '#ffcf5c';
    ctx.fillText('BOSS · EL CARNICERO', vw * 0.5, y - 6);

    ctx.fillStyle = INK;
    ctx.fillRect(x - 3, y - 3, barW + 6, barH + 6);
    ctx.fillStyle = '#330d0c';
    ctx.fillRect(x, y, barW, barH);
    const ratio = Math.max(0, boss.hp / boss.maxHp);
    const g = ctx.createLinearGradient(x, y, x + barW, y);
    g.addColorStop(0, '#ff453a');
    g.addColorStop(1, '#f2b749');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, barW * ratio, barH);
    ctx.restore();
  }

  _drawAdvanceArrow(ctx, S, vw, vh) {
    if (S.goArrowTimer <= 0 || S.status !== 'playing') return;
    if (Math.floor(S.elapsedSec * 5) % 2 === 1) return;

    const x = vw - 76;
    const y = vh * 0.44;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#f2b749';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-34, -14);
    ctx.lineTo(6, -14);
    ctx.lineTo(6, -28);
    ctx.lineTo(42, 0);
    ctx.lineTo(6, 28);
    ctx.lineTo(6, 14);
    ctx.lineTo(-34, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.font = '900 18px Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff7df';
    ctx.strokeText('GO!', -4, -34);
    ctx.fillText('GO!', -4, -34);
    ctx.restore();
  }
}
