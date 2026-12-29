// Never Alone: Spirit Fox — Atmospheric Arctic Tundra & Aurora Borealis Canvas Renderer
// HiDPI (DPR <= 2), responsive aspect framing, sculpted frost-blue snowdrifts,
// undulating Aurora curtains, warm amber campfires, Nuna & luminous Spirit Fox.

import { WORLD_REF_HEIGHT } from './engine.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export class ArcticRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.viewW = 1280;
    this.viewH = 800;
    this.dpr = 1;
    this.stars = this._buildStars(72);
    this.spruceFar = this._buildSpruceRow(44, 0.42, 13);
    this.spruceNear = this._buildSpruceRow(34, 0.62, 29);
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

  _buildStars(count) {
    const out = [];
    let s = 918273;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < count; i++) {
      out.push({
        x: rand(),
        y: rand() * 0.54,
        r: 0.7 + rand() * 1.6,
        phase: rand() * Math.PI * 2,
        speed: 1.2 + rand() * 2.4,
      });
    }
    return out;
  }

  _buildSpruceRow(count, densityScale, seed) {
    const trees = [];
    let s = seed * 9973;
    const rand = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < count; i++) {
      trees.push({
        x: i * (76 / densityScale) + rand() * 44,
        h: 72 + rand() * 98,
        w: 24 + rand() * 26,
        tiers: 4 + Math.floor(rand() * 3),
        lean: (rand() - 0.5) * 6,
      });
    }
    return trees;
  }

  resize(width = this.viewW, height = this.viewH) {
    this._hasResized = true;
    const dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.max(1, Math.floor(width));
    this.viewH = Math.max(1, Math.floor(height));
    this.dpr = dpr;
    this.canvas.width = Math.max(1, Math.floor(this.viewW * dpr));
    this.canvas.height = Math.max(1, Math.floor(this.viewH * dpr));
  }

  render(S) {
    if (!this._gfxUnsub && window.GamesParkGraphics?.onChange) this._bindGraphics();
    const ctx = this.ctx;
    if (!ctx || !S || !S.chapter) return;

    const W = this.viewW;
    const H = this.viewH;
    const ch = S.chapter;
    const meta = ch.meta;
    const t = S.elapsedSec;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1. Deep Twilight Polar Sky
    this._drawSkyAndStars(ctx, W, H, meta, t);

    // 2. Undulating Luminous Aurora Borealis Ribbons
    this._drawAurora(ctx, W, H, meta, t, S.status === 'victory' || S.status === 'chapter_clear');

    // Compute smart responsive camera framing across Desktop, Tablet, Mobile Portrait & Landscape
    let scale = clamp(H / WORLD_REF_HEIGHT, 0.62, 1.32);
    if (W / scale < 470) {
      scale = clamp(W / 470, 0.56, 1.2);
    }
    const worldViewW = W / scale;
    const worldViewH = H / scale;

    const insets =
      typeof window !== 'undefined' &&
      window.GamesParkLandscape &&
      typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
        ? window.GamesParkLandscape.getSafePlayInsets()
        : { top: 0, bottom: 0, left: 0, right: 0 };
    const leftLead = insets.left > 0 ? Math.min(worldViewW * 0.2, (insets.left * 0.85) / scale) : 0;

    const p = S.player;
    const fox = S.fox;
    const lookAhead = p.facing * Math.min(115, worldViewW * 0.16) +
      (fox.mode === 'guide' ? clamp((fox.x - p.x) * 0.25, -80, 110) : 0);
    const maxCamX = Math.max(0, ch.width - worldViewW);
    const targetCamX = clamp(p.x + p.w * 0.5 + lookAhead - worldViewW * 0.42, -leftLead, maxCamX);
    const camX = t < 0.08 ? targetCamX : S.camera.x * 0.15 + targetCamX * 0.85;
    S.camera.x = camX;

    // Ground sits comfortably above virtual controls while showing expansive Aurora sky above
    const groundScreenRatio = insets.bottom > 0
      ? (H < 460 ? 0.64 : 0.7)
      : (H < 460 ? 0.82 : H > W ? 0.72 : 0.78);
    const camY = 420 - worldViewH * groundScreenRatio;
    const viewBottom = camY + worldViewH + 80;

    const shakeMag = S.camera.shake > 0 ? S.camera.shake * 14 : 0;
    const shakeX = shakeMag ? Math.sin(t * 68) * shakeMag : 0;
    const shakeY = shakeMag ? Math.cos(t * 82) * shakeMag * 0.7 : 0;

    // 3. Parallax Arctic Mountains, Misty Cliffs & Boreal Spruce / Glacier Caverns
    this._drawParallaxLandscape(ctx, W, H, meta, camX, t);

    // 4. World-space gameplay layer
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-camX + shakeX, -camY + shakeY);

    this._drawGoalShrine(ctx, ch.goal, t, S.status === 'victory' || S.status === 'chapter_clear');
    this._drawPlatforms(ctx, ch.platforms, meta, camX, viewBottom);
    this._drawFallingBridges(ctx, ch.fallingBridges);
    this._drawTotems(ctx, ch.totems, t);
    this._drawSpiritTether(ctx, fox, ch.spiritPlatforms, t);
    this._drawSpiritPlatforms(ctx, ch.spiritPlatforms, t);
    this._drawIceBarriers(ctx, ch.iceBarriers, t);
    this._drawIcicleLocks(ctx, ch.icicleLocks, t);
    this._drawHazards(ctx, ch.hazards);
    this._drawCampfires(ctx, ch.campfires, t, S.blizzard);
    this._drawWisps(ctx, ch.wisps, t);
    this._drawSpiritFox(ctx, fox, p, t);
    this._drawNuna(ctx, p, t);
    this._drawBolas(ctx, S.bolas);
    this._drawParticles(ctx, S.particles);
    this._drawFloatingTexts(ctx, S.floatingTexts);

    ctx.restore();

    // 5. Screen-space Snow Flurries, Blizzard Wind Streaks & Polar Frost Vignette
    this._drawSnowAndBlizzard(ctx, W, H, S.snow, S.blizzard, t);

    window.GamesParkGraphics?.drawCinematicGrade(ctx, W, H, 'neon-night');

    ctx.restore();
  }

  _drawSkyAndStars(ctx, W, H, meta, t) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, meta.skyTop);
    grad.addColorStop(0.55, meta.skyMid);
    grad.addColorStop(1, meta.skyBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle polar horizon mist glow
    const mist = ctx.createRadialGradient(W * 0.5, H * 0.62, 20, W * 0.5, H * 0.62, Math.max(W, H) * 0.65);
    mist.addColorStop(0, 'rgba(84, 152, 204, 0.14)');
    mist.addColorStop(1, 'rgba(13, 24, 38, 0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, W, H);

    // Twinkling stars
    for (let i = 0; i < this.stars.length; i++) {
      const st = this.stars[i];
      const alpha = 0.28 + 0.58 * (0.5 + 0.5 * Math.sin(t * st.speed + st.phase));
      ctx.fillStyle = `rgba(220, 244, 255, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(st.x * W, st.y * H, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pale Arctic Moon with ice halo (hidden deep in Ice Caves)
    if (meta.environment !== 'caves') {
      const mx = W * 0.82;
      const my = H * 0.17;
      const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 92);
      halo.addColorStop(0, 'rgba(224, 244, 255, 0.34)');
      halo.addColorStop(0.45, 'rgba(126, 206, 242, 0.11)');
      halo.addColorStop(1, 'rgba(126, 206, 242, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(mx, my, 92, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#e8f6ff';
      ctx.beginPath();
      ctx.arc(mx, my, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = meta.skyTop;
      ctx.beginPath();
      ctx.arc(mx + 8, my - 5, 18, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawAurora(ctx, W, H, meta, t, bloom) {
    const colors = meta.auroraColors || ['#34f5b8', '#38d9ff', '#9f7aea'];
    const intensity = (meta.environment === 'caves' ? 0.42 : 0.86) * (bloom ? 1.35 : 1);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (let band = 0; band < 3; band++) {
      const col = colors[band % colors.length];
      const baseY = H * (0.14 + band * 0.085);
      const ribbonH = H * (0.18 + band * 0.035);
      const speed = 0.34 + band * 0.15;
      const freq = 0.0032 + band * 0.0014;
      const steps = 28;

      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const px = (i / steps) * W;
        const wave =
          Math.sin(px * freq + t * speed + band * 1.9) * (24 + band * 8) +
          Math.cos(px * freq * 1.9 - t * (speed * 0.72)) * 14;
        const py = baseY + wave;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      for (let i = steps; i >= 0; i--) {
        const px = (i / steps) * W;
        const wave =
          Math.sin(px * freq + t * speed + band * 1.9) * (24 + band * 8) +
          Math.cos(px * freq * 1.9 - t * (speed * 0.72)) * 14;
        const curtainShift = Math.sin(px * 0.007 + t * 0.9 + band) * 18;
        ctx.lineTo(px, baseY + wave + ribbonH + curtainShift);
      }
      ctx.closePath();

      const rGrad = ctx.createLinearGradient(0, baseY - 24, 0, baseY + ribbonH + 28);
      rGrad.addColorStop(0, 'rgba(0,0,0,0)');
      rGrad.addColorStop(0.28, this._hexAlpha(col, 0.22 * intensity));
      rGrad.addColorStop(0.58, this._hexAlpha(col, 0.36 * intensity));
      rGrad.addColorStop(0.85, this._hexAlpha(col, 0.14 * intensity));
      rGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rGrad;
      ctx.fill();

      // Delicate vertical shimmer curtains inside each aurora ribbon
      for (let r = 0; r < 14; r++) {
        const rx = ((r / 14) * W + Math.sin(t * 0.3 + r + band) * 28 + W) % W;
        const wave = Math.sin(rx * freq + t * speed + band * 1.9) * (24 + band * 8);
        const shimmerAlpha = (0.04 + 0.08 * (0.5 + 0.5 * Math.sin(t * 1.8 + r * 1.7 + band))) * intensity;
        const sGrad = ctx.createLinearGradient(rx, baseY + wave - 12, rx, baseY + wave + ribbonH);
        sGrad.addColorStop(0, 'rgba(0,0,0,0)');
        sGrad.addColorStop(0.5, this._hexAlpha(col, shimmerAlpha));
        sGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sGrad;
        ctx.fillRect(rx - 10, baseY + wave - 12, 20, ribbonH + 14);
      }
    }

    ctx.restore();
  }

  _hexAlpha(hex, alpha) {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
  }

  _drawParallaxLandscape(ctx, W, H, meta, camX, t) {
    const horizonY = H * 0.72;

    // Far jagged Arctic mountains
    ctx.save();
    const farOff = -(camX * 0.12) % 640;
    ctx.fillStyle = meta.environment === 'caves' ? '#0e2033' : '#132438';
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = farOff - 640; x <= W + 640; x += 160) {
      const idx = Math.round((x - farOff) / 160);
      const peakH = 120 + Math.abs(Math.sin(idx * 1.7 + 0.4)) * 135;
      ctx.lineTo(x, horizonY - peakH * 0.55);
      ctx.lineTo(x + 80, horizonY - peakH);
    }
    ctx.lineTo(W + 640, H);
    ctx.closePath();
    ctx.fill();

    // Mid misty glacial canyon silhouettes (inspired by reference frame 07)
    const midOff = -(camX * 0.24) % 520;
    const cliffGrad = ctx.createLinearGradient(0, horizonY - 190, 0, H);
    cliffGrad.addColorStop(0, meta.environment === 'caves' ? '#17314a' : '#1c3147');
    cliffGrad.addColorStop(0.65, '#132234');
    cliffGrad.addColorStop(1, '#0b1624');
    ctx.fillStyle = cliffGrad;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = midOff - 520; x <= W + 520; x += 130) {
      const idx = Math.round((x - midOff) / 130);
      const ridgeH = 65 + Math.abs(Math.cos(idx * 2.1)) * 96;
      ctx.lineTo(x, horizonY - ridgeH * 0.65);
      ctx.lineTo(x + 65, horizonY - ridgeH);
    }
    ctx.lineTo(W + 520, H);
    ctx.closePath();
    ctx.fill();

    if (meta.environment === 'caves') {
      // Whispering Ice Caves: towering ice pillars & hanging ceiling stalactites
      const caveOff = -(camX * 0.36) % 440;
      ctx.fillStyle = 'rgba(13, 30, 48, 0.85)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let x = caveOff - 440; x <= W + 440; x += 88) {
        const idx = Math.round((x - caveOff) / 88);
        const drop = 36 + Math.abs(Math.sin(idx * 2.3)) * 84;
        ctx.lineTo(x, drop * 0.5);
        ctx.lineTo(x + 44, drop);
      }
      ctx.lineTo(W + 440, 0);
      ctx.closePath();
      ctx.fill();

      // Translucent glacier cavern pillars
      for (let x = caveOff - 220; x <= W + 440; x += 220) {
        const pGrad = ctx.createLinearGradient(x, 0, x + 52, 0);
        pGrad.addColorStop(0, 'rgba(30, 68, 102, 0.16)');
        pGrad.addColorStop(0.45, 'rgba(86, 178, 224, 0.2)');
        pGrad.addColorStop(1, 'rgba(16, 36, 56, 0.14)');
        ctx.fillStyle = pGrad;
        ctx.fillRect(x, 0, 48, H);
      }
    } else {
      // Layered misty boreal spruce forests (inspired by reference frame 08)
      this._drawSpruceLayer(ctx, this.spruceFar, W, horizonY + 34, camX * 0.36, 'rgba(22, 38, 56, 0.72)');
      // Soft atmospheric mist sheet between forest depths
      const fogGrad = ctx.createLinearGradient(0, horizonY - 80, 0, H);
      fogGrad.addColorStop(0, 'rgba(92, 146, 190, 0)');
      fogGrad.addColorStop(0.55, 'rgba(104, 158, 200, 0.16)');
      fogGrad.addColorStop(1, 'rgba(18, 34, 52, 0.45)');
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, horizonY - 80, W, H - horizonY + 80);

      this._drawSpruceLayer(ctx, this.spruceNear, W, horizonY + 62, camX * 0.54, 'rgba(15, 29, 44, 0.82)');
    }

    // Gentle drifting valley fog ribbon
    const mistY = H * 0.76 + Math.sin(t * 0.45) * 6;
    const mistGrad = ctx.createLinearGradient(0, mistY - 50, 0, H);
    mistGrad.addColorStop(0, 'rgba(130, 185, 224, 0)');
    mistGrad.addColorStop(0.5, 'rgba(116, 174, 214, 0.12)');
    mistGrad.addColorStop(1, 'rgba(12, 23, 38, 0.65)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, mistY - 50, W, H - mistY + 50);

    ctx.restore();
  }

  _drawSpruceLayer(ctx, trees, W, baseY, scrollX, color) {
    const span = 2600;
    ctx.fillStyle = color;
    for (let i = 0; i < trees.length; i++) {
      const tr = trees[i];
      let x = ((tr.x - scrollX) % span + span) % span - 160;
      if (x > W + 120) continue;
      // Trunk
      ctx.fillRect(x - 2.5, baseY - tr.h * 0.35, 5, tr.h * 0.45);
      // Tapered spruce boughs
      for (let k = 0; k < tr.tiers; k++) {
        const frac = k / tr.tiers;
        const ty = baseY - tr.h * (0.24 + frac * 0.76);
        const tw = tr.w * (1.15 - frac * 0.72);
        const th = (tr.h / tr.tiers) * 1.45;
        ctx.beginPath();
        ctx.moveTo(x + tr.lean * frac, ty - th * 0.75);
        ctx.lineTo(x - tw, ty + th * 0.35);
        ctx.lineTo(x + tw, ty + th * 0.35);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  _drawPlatforms(ctx, platforms, meta, camX = 0, viewBottom = 680) {
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      ctx.save();

      const isGround = !p.oneWay && p.h > 60;
      const drawX = isGround && p.x <= 8 && camX < 0 ? Math.min(p.x, camX - 60) : p.x;
      const drawW = p.w + (p.x - drawX);
      const drawH = isGround ? Math.max(p.h, viewBottom - p.y) : p.h;

      // Sculpted organic frost-blue snowdrift / glacial rock body
      const r = Math.min(20, drawH * 0.45, drawW * 0.18);
      const bodyGrad = ctx.createLinearGradient(drawX, p.y, drawX, p.y + Math.min(drawH, 190));
      if (p.kind === 'ice') {
        bodyGrad.addColorStop(0, '#c6ecff');
        bodyGrad.addColorStop(0.28, '#6bb0d8');
        bodyGrad.addColorStop(0.75, '#2a557a');
        bodyGrad.addColorStop(1, '#142c44');
      } else if (p.kind === 'cave') {
        bodyGrad.addColorStop(0, '#a6cce6');
        bodyGrad.addColorStop(0.22, '#507294');
        bodyGrad.addColorStop(0.65, '#253c56');
        bodyGrad.addColorStop(1, '#101d2d');
      } else if (p.kind === 'shrine') {
        bodyGrad.addColorStop(0, '#d8f1ff');
        bodyGrad.addColorStop(0.24, '#7ea8cb');
        bodyGrad.addColorStop(0.68, '#324e6e');
        bodyGrad.addColorStop(1, '#142538');
      } else {
        // Signature Never Alone sculpted frost-blue snowbank
        bodyGrad.addColorStop(0, '#cde6f9');
        bodyGrad.addColorStop(0.18, '#7e9eb9');
        bodyGrad.addColorStop(0.55, '#3b5875');
        bodyGrad.addColorStop(1, '#16273a');
      }

      ctx.beginPath();
      ctx.moveTo(drawX + r, p.y);
      // Soft undulating organic snow crest along the top edge
      const segs = Math.max(2, Math.floor(drawW / 68));
      for (let s = 1; s <= segs; s++) {
        const sx = drawX + r + ((drawW - r * 2) * s) / segs;
        const prevX = drawX + r + ((drawW - r * 2) * (s - 1)) / segs;
        const midX = (prevX + sx) * 0.5;
        const bump = Math.sin(midX * 0.028 + i * 1.7) * (drawH > 40 ? 4.5 : 2.2);
        ctx.quadraticCurveTo(midX, p.y - bump, sx, p.y);
      }
      ctx.quadraticCurveTo(drawX + drawW, p.y, drawX + drawW, p.y + r);
      ctx.lineTo(drawX + drawW, p.y + drawH);
      ctx.lineTo(drawX, p.y + drawH);
      ctx.lineTo(drawX, p.y + r);
      ctx.quadraticCurveTo(drawX, p.y, drawX + r, p.y);
      ctx.closePath();
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // Luminous sunlit/moonlit frost snow crust along the top ridge
      ctx.strokeStyle = p.kind === 'ice' ? '#e8faff' : '#e4f4ff';
      ctx.lineWidth = drawH > 40 ? 4 : 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(drawX + r * 0.7, p.y + 2);
      for (let s = 1; s <= segs; s++) {
        const sx = drawX + r + ((drawW - r * 2) * s) / segs;
        const prevX = drawX + r + ((drawW - r * 2) * (s - 1)) / segs;
        const midX = (prevX + sx) * 0.5;
        const bump = Math.sin(midX * 0.028 + i * 1.7) * (drawH > 40 ? 4.5 : 2.2);
        ctx.quadraticCurveTo(midX, p.y - bump + 2, sx, p.y + 2);
      }
      ctx.stroke();

      // Subtle sculpted shadow crevices inside deep cliffs
      if (drawH > 60) {
        ctx.fillStyle = 'rgba(13, 25, 40, 0.24)';
        for (let cx = drawX + 28; cx < drawX + drawW - 36; cx += 92) {
          ctx.beginPath();
          ctx.ellipse(cx + 22, p.y + 52, 34, 14, -0.14, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Subtle tiny icicles hanging from floating ledges
        ctx.fillStyle = 'rgba(182, 232, 255, 0.58)';
        for (let ix = p.x + 16; ix < p.x + p.w - 14; ix += 26) {
          const ih = 5 + ((ix * 17) % 9);
          ctx.beginPath();
          ctx.moveTo(ix - 3, p.y + p.h);
          ctx.lineTo(ix + 3, p.y + p.h);
          ctx.lineTo(ix, p.y + p.h + ih);
          ctx.closePath();
          ctx.fill();
        }
      }

      if (meta.environment === 'summit' && p.kind === 'shrine') {
        // Subtle carved frost runes along final shrine terrace
        ctx.strokeStyle = 'rgba(104, 245, 220, 0.28)';
        ctx.lineWidth = 1.5;
        for (let rx = p.x + 26; rx < p.x + p.w - 26; rx += 42) {
          ctx.strokeRect(rx, p.y + 20, 12, 12);
        }
      }

      ctx.restore();
    }
  }

  _drawFallingBridges(ctx, bridges) {
    for (const b of bridges) {
      ctx.save();
      const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
      grad.addColorStop(0, '#dcf6ff');
      grad.addColorStop(0.35, '#76bedf');
      grad.addColorStop(1, '#29577d');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.strokeStyle = '#c8f5ff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Faceted glacier diagonal glint
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.5;
      for (let gx = b.x + 24; gx < b.x + b.w - 20; gx += 46) {
        ctx.beginPath();
        ctx.moveTo(gx, b.y + 4);
        ctx.lineTo(gx - 12, b.y + b.h - 4);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawTotems(ctx, totems, t) {
    for (const tm of totems) {
      ctx.save();
      const x = tm.x;
      const y = tm.y;

      // Aura glow behind totem
      const auraR = 32 + tm.glow * 34;
      const aura = ctx.createRadialGradient(x, y - 34, 4, x, y - 34, auraR);
      aura.addColorStop(0, `rgba(56, 232, 255, ${(0.18 + tm.glow * 0.48).toFixed(3)})`);
      aura.addColorStop(1, 'rgba(56, 232, 255, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(x, y - 34, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Carved Iñupiaq Spirit Totem Post
      ctx.fillStyle = '#384c61';
      ctx.strokeStyle = tm.activated ? '#8bf7ff' : '#7ba0bd';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(x - 10, y - 50, 20, 50, 5);
      ctx.fill();
      ctx.stroke();

      // Fox/Owl carved crest ears
      ctx.beginPath();
      ctx.moveTo(x - 10, y - 48);
      ctx.lineTo(x - 13, y - 62);
      ctx.lineTo(x - 2, y - 50);
      ctx.lineTo(x + 2, y - 50);
      ctx.lineTo(x + 13, y - 62);
      ctx.lineTo(x + 10, y - 48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing carved spirit eyes & diamond rune
      const pulse = 0.65 + 0.35 * Math.sin(t * 4.5);
      ctx.fillStyle = tm.activated ? '#9effec' : `rgba(116, 228, 255, ${(0.55 * pulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x - 4, y - 38, 2.4, 0, Math.PI * 2);
      ctx.arc(x + 4, y - 38, 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = tm.activated ? '#9effec' : 'rgba(130, 224, 255, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, y - 28);
      ctx.lineTo(x + 5, y - 20);
      ctx.lineTo(x, y - 12);
      ctx.lineTo(x - 5, y - 20);
      ctx.closePath();
      ctx.stroke();

      // Subtle prompt cue if unawakened
      if (!tm.activated) {
        const floatY = y - 74 + Math.sin(t * 3.4) * 3;
        ctx.fillStyle = 'rgba(155, 240, 255, 0.78)';
        ctx.font = '700 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('FOX · E', x, floatY);
      }

      ctx.restore();
    }
  }

  _drawSpiritTether(ctx, fox, spiritPlatforms, t) {
    if (fox.mode !== 'guide') return;
    ctx.save();
    for (const sp of spiritPlatforms) {
      if (!sp.awakened) continue;
      const sx = sp.x + sp.w * 0.5;
      const sy = sp.y + sp.h * 0.5;
      const midX = (fox.x + sx) * 0.5;
      const midY = Math.min(fox.y, sy) - 24 + Math.sin(t * 5 + sp.phase) * 8;
      const grad = ctx.createLinearGradient(fox.x, fox.y, sx, sy);
      grad.addColorStop(0, 'rgba(154, 250, 255, 0.52)');
      grad.addColorStop(0.5, 'rgba(52, 245, 184, 0.28)');
      grad.addColorStop(1, 'rgba(56, 217, 255, 0.45)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(fox.x, fox.y);
      ctx.quadraticCurveTo(midX, midY, sx, sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawSpiritPlatforms(ctx, spiritPlatforms, t) {
    for (const sp of spiritPlatforms) {
      ctx.save();
      const a = sp.alpha;
      const pulse = 0.8 + 0.2 * Math.sin(t * 4.2 + sp.phase);

      if (a >= 0.35) {
        // Luminous translucent cyan spirit platform (awakened!)
        const glow = ctx.createRadialGradient(
          sp.x + sp.w * 0.5,
          sp.y + sp.h * 0.5,
          6,
          sp.x + sp.w * 0.5,
          sp.y + sp.h * 0.5,
          sp.w * 0.72
        );
        glow.addColorStop(0, `rgba(68, 236, 255, ${(0.34 * a).toFixed(3)})`);
        glow.addColorStop(1, 'rgba(56, 217, 255, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(sp.x - 24, sp.y - 24, sp.w + 48, sp.h + 48);

        const fillGrad = ctx.createLinearGradient(sp.x, sp.y, sp.x, sp.y + sp.h);
        fillGrad.addColorStop(0, `rgba(176, 252, 255, ${(0.82 * a).toFixed(3)})`);
        fillGrad.addColorStop(0.4, `rgba(56, 217, 255, ${(0.52 * a).toFixed(3)})`);
        fillGrad.addColorStop(1, `rgba(38, 178, 198, ${(0.28 * a).toFixed(3)})`);

        ctx.fillStyle = fillGrad;
        ctx.strokeStyle = `rgba(196, 253, 255, ${(0.95 * a).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(sp.x, sp.y, sp.w, sp.h, 10);
        ctx.fill();
        ctx.stroke();

        // Ethereal geometric spirit runes inside
        ctx.strokeStyle = `rgba(220, 255, 250, ${(0.72 * a * pulse).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        for (let rx = sp.x + 18; rx < sp.x + sp.w - 14; rx += 22) {
          ctx.beginPath();
          ctx.moveTo(rx, sp.y + 5);
          ctx.lineTo(rx + 5, sp.y + sp.h * 0.5);
          ctx.lineTo(rx, sp.y + sp.h - 5);
          ctx.lineTo(rx - 5, sp.y + sp.h * 0.5);
          ctx.closePath();
          ctx.stroke();
        }
      } else {
        // Dormant ghostly spirit outline — signals player to send Spirit Fox
        ctx.strokeStyle = `rgba(116, 228, 255, ${(0.32 + 0.16 * pulse).toFixed(3)})`;
        ctx.fillStyle = `rgba(56, 217, 255, ${(0.07 * pulse).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.roundRect(sp.x, sp.y, sp.w, sp.h, 10);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }
  }

  _drawIceBarriers(ctx, barriers, t) {
    for (const ib of barriers) {
      if (ib.broken) continue;
      ctx.save();
      const grad = ctx.createLinearGradient(ib.x, ib.y, ib.x + ib.w, ib.y + ib.h);
      grad.addColorStop(0, 'rgba(224, 250, 255, 0.92)');
      grad.addColorStop(0.38, 'rgba(114, 214, 248, 0.78)');
      grad.addColorStop(1, 'rgba(42, 114, 162, 0.88)');

      // Jagged crystalline pillar
      ctx.beginPath();
      ctx.moveTo(ib.x + 2, ib.y + ib.h);
      ctx.lineTo(ib.x, ib.y + 16);
      ctx.lineTo(ib.x + ib.w * 0.35, ib.y);
      ctx.lineTo(ib.x + ib.w * 0.72, ib.y + 8);
      ctx.lineTo(ib.x + ib.w, ib.y + 20);
      ctx.lineTo(ib.x + ib.w - 2, ib.y + ib.h);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#e5fbff';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Internal glacier cracks (signals breakable by Bola)
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(ib.x + 6, ib.y + 28);
      ctx.lineTo(ib.x + ib.w * 0.55, ib.y + 46);
      ctx.lineTo(ib.x + ib.w - 5, ib.y + 38);
      ctx.moveTo(ib.x + ib.w * 0.55, ib.y + 46);
      ctx.lineTo(ib.x + 9, ib.y + 72);
      ctx.stroke();

      // Subtle sparkling glint
      const glint = 0.45 + 0.55 * Math.sin(t * 4.5 + ib.seed);
      ctx.fillStyle = `rgba(255, 255, 255, ${glint.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(ib.x + ib.w * 0.5, ib.y + 18, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '700 9.5px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255, 224, 160, 0.82)';
      ctx.textAlign = 'center';
      ctx.fillText('BOLA · J', ib.x + ib.w * 0.5, ib.y - 8);
      ctx.restore();
    }
  }

  _drawIcicleLocks(ctx, locks, t) {
    for (const il of locks) {
      if (il.broken) continue;
      ctx.save();
      const cx = il.x + il.w * 0.5;

      // Overhead frozen arch tether
      ctx.strokeStyle = 'rgba(170, 232, 255, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, il.y - 72);
      ctx.lineTo(cx, il.y + 4);
      ctx.stroke();

      // Hanging crystal icicle cluster
      const grad = ctx.createLinearGradient(il.x, il.y, il.x, il.y + il.h);
      grad.addColorStop(0, '#eefcff');
      grad.addColorStop(0.5, '#76d8ff');
      grad.addColorStop(1, '#3184b8');
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.moveTo(il.x, il.y);
      ctx.lineTo(il.x + il.w, il.y);
      ctx.lineTo(il.x + il.w * 0.82, il.y + il.h * 0.72);
      ctx.lineTo(cx, il.y + il.h);
      ctx.lineTo(il.x + il.w * 0.18, il.y + il.h * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // If this icicle holds a suspended bridge slab, preview the slab gently swaying underneath
      if (il.effect === 'drop_bridge' && il.bridge) {
        const sway = Math.sin(t * 2.4) * 2.5;
        ctx.fillStyle = 'rgba(130, 206, 240, 0.75)';
        ctx.strokeStyle = '#d6f7ff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(il.bridge.x + sway, il.bridge.startY, il.bridge.w, 22, 7);
        ctx.fill();
        ctx.stroke();

        // Ice-cord links from icicle lock to suspended slab
        ctx.strokeStyle = 'rgba(196, 244, 255, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx, il.y + il.h - 4);
        ctx.lineTo(il.bridge.x + 28 + sway, il.bridge.startY + 2);
        ctx.moveTo(cx, il.y + il.h - 4);
        ctx.lineTo(il.bridge.x + il.bridge.w - 28 + sway, il.bridge.startY + 2);
        ctx.stroke();
      }

      // Target shimmer ring
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      ctx.strokeStyle = `rgba(255, 220, 148, ${(0.4 + 0.45 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, il.y + il.h * 0.45, 16 + pulse * 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }
  }

  _drawHazards(ctx, hazards) {
    for (const hz of hazards) {
      ctx.save();
      const spikes = Math.max(3, Math.floor(hz.w / 12));
      const sw = hz.w / spikes;
      for (let i = 0; i < spikes; i++) {
        const sx = hz.x + i * sw;
        const grad = ctx.createLinearGradient(sx, hz.y, sx, hz.y + hz.h);
        grad.addColorStop(0, '#f2feff');
        grad.addColorStop(0.55, '#8ad9f5');
        grad.addColorStop(1, '#2b678f');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(sx, hz.y + hz.h);
        ctx.lineTo(sx + sw * 0.5, hz.y);
        ctx.lineTo(sx + sw, hz.y + hz.h);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#d8f8ff';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawCampfires(ctx, campfires, t, blizzard) {
    for (const cf of campfires) {
      ctx.save();
      const x = cf.x;
      const y = cf.y;

      if (cf.lit) {
        // Dramatic warm amber firelight glow on cold snow (inspired by reference frame 08!)
        const flicker = 0.92 + 0.14 * Math.sin(cf.flamePhase * 1.7) + 0.06 * Math.cos(cf.flamePhase * 3.1);
        const r = 105 * flicker;
        const glow = ctx.createRadialGradient(x, y - 16, 4, x, y - 16, r);
        glow.addColorStop(0, 'rgba(255, 224, 138, 0.65)');
        glow.addColorStop(0.32, 'rgba(255, 146, 44, 0.34)');
        glow.addColorStop(0.7, 'rgba(255, 104, 24, 0.11)');
        glow.addColorStop(1, 'rgba(255, 92, 16, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y - 16, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crossed driftwood / hearth stones
      ctx.fillStyle = '#3a2b25';
      ctx.beginPath();
      ctx.roundRect(x - 16, y - 7, 32, 7, 3);
      ctx.fill();
      ctx.fillStyle = '#533b30';
      ctx.beginPath();
      ctx.roundRect(x - 12, y - 10, 24, 5, 2);
      ctx.fill();

      // Spirit lantern post beside hearth
      ctx.strokeStyle = '#657a8f';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x - 18, y);
      ctx.lineTo(x - 18, y - 34);
      ctx.lineTo(x - 8, y - 34);
      ctx.stroke();
      ctx.fillStyle = cf.lit ? '#ffd37a' : '#4a6278';
      ctx.beginPath();
      ctx.arc(x - 8, y - 28, 4.5, 0, Math.PI * 2);
      ctx.fill();

      if (cf.lit) {
        const lean = blizzard.dir * blizzard.strength * 10;
        const h1 = 24 + Math.sin(cf.flamePhase) * 4;
        const h2 = 16 + Math.cos(cf.flamePhase * 1.4) * 3;
        // Outer orange flame
        ctx.fillStyle = '#ff8b2b';
        ctx.beginPath();
        ctx.moveTo(x - 10, y - 8);
        ctx.quadraticCurveTo(x - 7 + lean * 0.5, y - 10 - h1 * 0.6, x + lean, y - 8 - h1);
        ctx.quadraticCurveTo(x + 9 + lean * 0.4, y - 10 - h1 * 0.55, x + 10, y - 8);
        ctx.closePath();
        ctx.fill();
        // Inner golden-white heart
        ctx.fillStyle = '#fff0b2';
        ctx.beginPath();
        ctx.moveTo(x - 5, y - 8);
        ctx.quadraticCurveTo(x + lean * 0.4, y - 10 - h2, x + 5, y - 8);
        ctx.closePath();
        ctx.fill();
      } else {
        // Subtle unlit campfire ember hint
        ctx.fillStyle = 'rgba(255, 196, 114, 0.55)';
        ctx.beginPath();
        ctx.arc(x, y - 9, 2.5 + Math.sin(t * 3) * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawWisps(ctx, wisps, t) {
    for (const w of wisps) {
      if (w.collected) continue;
      ctx.save();
      const x = w.x;
      const y = w.y;
      const pulse = 0.85 + 0.2 * Math.sin(t * 5 + w.phase);

      // Luminous glow
      const glow = ctx.createRadialGradient(x, y, 2, x, y, 26 * pulse);
      glow.addColorStop(0, w.trapped ? 'rgba(184, 248, 255, 0.75)' : 'rgba(130, 255, 224, 0.82)');
      glow.addColorStop(0.45, w.trapped ? 'rgba(84, 204, 255, 0.25)' : 'rgba(255, 220, 134, 0.3)');
      glow.addColorStop(1, 'rgba(56, 217, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 26 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Core spirit orb
      ctx.fillStyle = '#f2ffff';
      ctx.beginPath();
      ctx.arc(x, y, 6.2 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Orbiting twin motes
      const ox = Math.cos(t * 3.8 + w.phase) * 11;
      const oy = Math.sin(t * 3.8 + w.phase) * 7;
      ctx.fillStyle = '#ffe599';
      ctx.beginPath();
      ctx.arc(x + ox, y + oy, 2.2, 0, Math.PI * 2);
      ctx.arc(x - ox, y - oy, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // If trapped in frost crystal, draw crystalline shell around the wisp
      if (w.trapped) {
        ctx.fillStyle = 'rgba(164, 236, 255, 0.28)';
        ctx.strokeStyle = '#e5fcff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x, y - 17);
        ctx.lineTo(x + 14, y - 4);
        ctx.lineTo(x + 10, y + 14);
        ctx.lineTo(x - 10, y + 14);
        ctx.lineTo(x - 14, y - 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawGoalShrine(ctx, goal, t, celebrating) {
    ctx.save();
    const x = goal.x;
    const y = goal.y;
    const isFinal = goal.isFinalShrine;
    const h = isFinal ? 132 : 104;
    const w = isFinal ? 84 : 62;

    // Towering Aurora Spirit Pillar rising into the sky
    const pillarW = isFinal ? 74 : 46;
    const pGrad = ctx.createLinearGradient(x, y, x, y - 340);
    pGrad.addColorStop(0, celebrating ? 'rgba(52, 245, 184, 0.65)' : 'rgba(52, 245, 184, 0.36)');
    pGrad.addColorStop(0.45, 'rgba(56, 217, 255, 0.18)');
    pGrad.addColorStop(1, 'rgba(167, 139, 250, 0)');
    ctx.fillStyle = pGrad;
    ctx.fillRect(x - pillarW * 0.5, y - 340, pillarW, 340);

    // Carved Whalebone / Cedar Spirit Arch
    ctx.strokeStyle = isFinal ? '#dff8ff' : '#9cc2de';
    ctx.lineWidth = isFinal ? 9 : 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.5, y);
    ctx.quadraticCurveTo(x - w * 0.55, y - h * 0.82, x, y - h);
    ctx.quadraticCurveTo(x + w * 0.55, y - h * 0.82, x + w * 0.5, y);
    ctx.stroke();

    // Inner glowing rune arch
    ctx.strokeStyle = isFinal ? '#7af7cb' : '#6cecff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.34, y - 4);
    ctx.quadraticCurveTo(x - w * 0.38, y - h * 0.72, x, y - h * 0.82);
    ctx.quadraticCurveTo(x + w * 0.38, y - h * 0.72, x + w * 0.34, y - 4);
    ctx.stroke();

    // Floating Shrine Spirit Crest
    const orbY = y - h * 0.54 + Math.sin(t * 2.8) * 6;
    const orbGlow = ctx.createRadialGradient(x, orbY, 3, x, orbY, isFinal ? 36 : 24);
    orbGlow.addColorStop(0, '#ffffff');
    orbGlow.addColorStop(0.4, isFinal ? 'rgba(255, 214, 128, 0.75)' : 'rgba(110, 247, 224, 0.7)');
    orbGlow.addColorStop(1, 'rgba(56, 217, 255, 0)');
    ctx.fillStyle = orbGlow;
    ctx.beginPath();
    ctx.arc(x, orbY, isFinal ? 36 : 24, 0, Math.PI * 2);
    ctx.fill();

    if (isFinal) {
      ctx.font = '800 10.5px system-ui, sans-serif';
      ctx.fillStyle = '#ffe5a8';
      ctx.textAlign = 'center';
      ctx.fillText('AURORA SPIRIT SHRINE', x, y - h - 14);
    }

    ctx.restore();
  }

  _drawSpiritFox(ctx, fox, player, t) {
    ctx.save();
    ctx.translate(fox.x, fox.y);
    ctx.scale(fox.facing, 1);

    // Soft luminous frost-cyan aura around Arctic Spirit Fox
    const auraR = 34 + fox.glow * 24;
    const aura = ctx.createRadialGradient(0, 0, 3, 0, 0, auraR);
    aura.addColorStop(0, `rgba(176, 252, 255, ${(0.34 + fox.glow * 0.25).toFixed(3)})`);
    aura.addColorStop(0.55, `rgba(56, 217, 255, ${(0.14 + fox.glow * 0.16).toFixed(3)})`);
    aura.addColorStop(1, 'rgba(56, 217, 255, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();

    const speed = Math.hypot(fox.vx, fox.vy);
    const bounce = fox.mode === 'guide' ? Math.sin(t * 4.5) * 2.5 : Math.sin(fox.runPhase) * Math.min(3.5, speed * 0.02);
    const curled = fox.mode === 'follow' && player.bracing;
    ctx.translate(0, bounce + (curled ? 4 : 0));

    // Flowing multi-segment radiant tail
    const wag = Math.sin(fox.tailPhase) * (fox.mode === 'guide' ? 9 : 6);
    const tailGrad = ctx.createLinearGradient(-34, -8, -6, 6);
    tailGrad.addColorStop(0, '#96f7ff');
    tailGrad.addColorStop(0.45, '#e8fbff');
    tailGrad.addColorStop(1, '#ffffff');
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(-10, 2);
    ctx.quadraticCurveTo(-22, -4 + wag * 0.5, -34, -10 + wag);
    ctx.quadraticCurveTo(-28, 4 + wag * 0.6, -18, 9 + wag * 0.25);
    ctx.quadraticCurveTo(-12, 9, -8, 6);
    ctx.closePath();
    ctx.fill();

    // Agile animated paws
    const stride = curled ? 0 : Math.sin(fox.runPhase) * Math.min(6, speed * 0.035);
    ctx.strokeStyle = '#dff6ff';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    // Back legs
    ctx.moveTo(-8, 6);
    ctx.lineTo(-10 - stride, 15);
    ctx.moveTo(-4, 6);
    ctx.lineTo(-4 + stride * 0.6, 15);
    // Front legs
    ctx.moveTo(6, 6);
    ctx.lineTo(8 + stride, 15);
    ctx.moveTo(9, 6);
    ctx.lineTo(10 - stride * 0.5, 15);
    ctx.stroke();

    // Sleek snow-white torso
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 2, 13.5, 7.2, curled ? 0.12 : -0.05, 0, Math.PI * 2);
    ctx.fill();

    // Fluffy chest
    ctx.fillStyle = '#eefaff';
    ctx.beginPath();
    ctx.arc(9, 2, 6.2, 0, Math.PI * 2);
    ctx.fill();

    // Head & pointed alert ears
    ctx.save();
    ctx.translate(12, -5 + (fox.yipTimer > 0 ? -2 : 0));
    // Back ear
    ctx.fillStyle = '#e2f7ff';
    ctx.beginPath();
    ctx.moveTo(-4, -3);
    ctx.lineTo(-7, -14);
    ctx.lineTo(1, -6);
    ctx.closePath();
    ctx.fill();
    // Head silhouette + snout
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7.2, 5.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(4, -2);
    ctx.lineTo(12, 1);
    ctx.lineTo(4, 4);
    ctx.closePath();
    ctx.fill();
    // Front ear + icy inner ear
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-1, -4);
    ctx.lineTo(0, -14);
    ctx.lineTo(5, -5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#9cefff';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(0.8, -11.5);
    ctx.lineTo(3.6, -5.5);
    ctx.closePath();
    ctx.fill();
    // Expressive dark eye & nose
    ctx.fillStyle = '#0e2236';
    ctx.beginPath();
    ctx.arc(3.2, -0.8, 1.5, 0, Math.PI * 2);
    ctx.arc(11.4, 0.8, 1.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  _drawNuna(ctx, p, t) {
    ctx.save();
    // Invulnerability shimmer after respawn
    if (p.invulnTimer > 0 && Math.floor(t * 14) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    const cx = p.x + p.w * 0.5;
    const bottomY = p.y + p.h;
    ctx.translate(cx, bottomY);
    ctx.scale(p.facing, 1);

    // Tailwind soaring ribbons behind Nuna
    if (p.tailwindTimer > 0) {
      ctx.strokeStyle = 'rgba(132, 255, 224, 0.68)';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(-10, -12 - i * 10);
        ctx.quadraticCurveTo(-28, -14 - i * 10 + Math.sin(t * 18 + i) * 5, -46, -10 - i * 10);
        ctx.stroke();
      }
    }

    if (p.bracing) {
      // Cozy huddled Brace pose into the snow!
      // Snow mound banked around boots
      ctx.fillStyle = '#d7ecfa';
      ctx.beginPath();
      ctx.ellipse(0, -2, 18, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Planted fur boots
      ctx.fillStyle = '#5c4338';
      ctx.beginPath();
      ctx.roundRect(-10, -8, 9, 8, 3);
      ctx.roundRect(2, -8, 9, 8, 3);
      ctx.fill();

      // Crouched fur-trimmed grey/cream parka body
      ctx.fillStyle = '#8b99a8';
      ctx.beginPath();
      ctx.ellipse(0, -16, 14, 11, 0.14, 0, Math.PI * 2);
      ctx.fill();

      // Cream fur hem
      ctx.strokeStyle = '#efe9de';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -13, 12, 0.25, Math.PI - 0.25);
      ctx.stroke();

      // Hood tucked low
      ctx.fillStyle = '#a2b0be';
      ctx.beginPath();
      ctx.arc(4, -24, 9.5, 0, Math.PI * 2);
      ctx.fill();
      // Fluffy cream hood fur ruff
      ctx.strokeStyle = '#f3eee4';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(7, -23.5, 7.2, -1.2, 1.3);
      ctx.stroke();

      ctx.restore();
      return;
    }

    const running = p.grounded && Math.abs(p.vx) > 25;
    const stride = running ? Math.sin(p.walkPhase) * 7 : p.grounded ? 0 : 4;
    const bob = running ? Math.abs(Math.sin(p.walkPhase)) * -2.2 : Math.sin(t * 3.1) * 0.8;

    // Fur-cuffed mukluk boots
    ctx.fillStyle = '#5b4236';
    ctx.beginPath();
    ctx.roundRect(-7 - stride * 0.55, -10, 7.5, 10, 3);
    ctx.roundRect(0.5 + stride * 0.55, -10, 7.5, 10, 3);
    ctx.fill();
    // Cream fur boot cuffs
    ctx.fillStyle = '#efe8dc';
    ctx.fillRect(-7.5 - stride * 0.55, -11.5, 8.5, 3);
    ctx.fillRect(0 + stride * 0.55, -11.5, 8.5, 3);

    // Traditional fur-trimmed grey/cream parka tunic
    ctx.save();
    ctx.translate(0, bob);
    const parkaGrad = ctx.createLinearGradient(0, -34, 0, -10);
    parkaGrad.addColorStop(0, '#a6b3c0');
    parkaGrad.addColorStop(0.65, '#7c8b9b');
    parkaGrad.addColorStop(1, '#5d6c7d');
    ctx.fillStyle = parkaGrad;
    ctx.beginPath();
    ctx.moveTo(-8, -31);
    ctx.lineTo(8, -31);
    ctx.lineTo(12, -11);
    ctx.lineTo(-12, -11);
    ctx.closePath();
    ctx.fill();

    // Embroidered Iñupiaq geometric hem trim (cyan + warm ochre)
    ctx.fillStyle = '#38c7e0';
    ctx.fillRect(-11.5, -14.5, 23, 2.6);
    ctx.fillStyle = '#f2ece1';
    ctx.fillRect(-12, -12, 24, 3);

    // Parka Hood & Fluffy Fur Trim
    ctx.fillStyle = '#9aa8b6';
    ctx.beginPath();
    ctx.arc(0, -35.5, 10.5, 0, Math.PI * 2);
    ctx.fill();

    // Face inside hood
    ctx.fillStyle = '#e5b899';
    ctx.beginPath();
    ctx.arc(3.8, -35, 6.2, 0, Math.PI * 2);
    ctx.fill();
    // Dark bangs & bright eye
    ctx.fillStyle = '#1b2029';
    ctx.beginPath();
    ctx.arc(2.4, -37.2, 5.2, Math.PI * 0.9, Math.PI * 1.9);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(6.4, -35.4, 1.25, 0, Math.PI * 2);
    ctx.fill();

    // Plush cream fur ruff framing Nuna's hood
    ctx.strokeStyle = '#f5f0e6';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(2.5, -35.2, 8.2, -1.65, 1.55);
    ctx.stroke();

    // Arm + warm mitten (raises during Bola throw!)
    const armAngle = p.bolaAnim > 0 ? -0.95 : running ? Math.sin(p.walkPhase + Math.PI) * 0.42 : 0.15;
    ctx.save();
    ctx.translate(2, -26);
    ctx.rotate(armAngle);
    ctx.strokeStyle = '#8b99a8';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(9, 4);
    ctx.stroke();
    // Mitten
    ctx.fillStyle = '#6f4e3d';
    ctx.beginPath();
    ctx.arc(10.5, 4.5, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Brief whirling Bola flash when throwing
    if (p.bolaAnim > 0.12) {
      ctx.strokeStyle = '#a8f7ff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(12, 4, 8, 0, Math.PI * 1.6);
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();
    ctx.restore();
  }

  _drawBolas(ctx, bolas) {
    for (const b of bolas) {
      ctx.save();
      // Shimmering spirit-sinew flight trail
      if (b.trail.length > 1) {
        ctx.strokeStyle = 'rgba(154, 240, 255, 0.42)';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i < b.trail.length; i++) {
          const tp = b.trail[i];
          if (i === 0) ctx.moveTo(tp.x, tp.y);
          else ctx.lineTo(tp.x, tp.y);
        }
        ctx.stroke();
      }

      // Spinning triple-weight bone Bola
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);
      ctx.strokeStyle = '#bfefff';
      ctx.lineWidth = 1.8;
      for (let k = 0; k < 3; k++) {
        const ang = (k * Math.PI * 2) / 3;
        const wx = Math.cos(ang) * 9.5;
        const wy = Math.sin(ang) * 9.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(wx, wy);
        ctx.stroke();
        ctx.fillStyle = '#fff5df';
        ctx.beginPath();
        ctx.arc(wx, wy, 3.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawParticles(ctx, particles) {
    for (let i = 0; i < particles.length; i++) {
      const pt = particles[i];
      const alpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      if (pt.shape === 'shard') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.beginPath();
        ctx.moveTo(0, -pt.size);
        ctx.lineTo(pt.size * 0.65, 0);
        ctx.lineTo(0, pt.size);
        ctx.lineTo(-pt.size * 0.55, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawFloatingTexts(ctx, texts) {
    ctx.save();
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const ft of texts) {
      const alpha = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(7, 15, 25, 0.75)';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  _drawSnowAndBlizzard(ctx, W, H, snow, blizzard, t) {
    ctx.save();

    // Multi-layer falling snow flurries
    for (let i = 0; i < snow.length; i++) {
      const f = snow[i];
      const sx = f.x * W;
      const sy = f.y * H;
      const alpha = 0.34 + f.layer * 0.24;
      ctx.fillStyle = `rgba(232, 246, 255, ${alpha.toFixed(3)})`;
      if (blizzard.strength > 0.4) {
        // Slanted blizzard snow streaks during strong gales
        ctx.strokeStyle = `rgba(224, 245, 255, ${(alpha * 0.85).toFixed(3)})`;
        ctx.lineWidth = f.r * 0.85;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - blizzard.dir * (10 + blizzard.strength * 22), sy - 5);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Sweeping howling wind ribbons during telegraph & active gust
    if (blizzard.strength > 0.16) {
      const count = blizzard.phase === 'gust' ? 16 : 7;
      const isTailwind = blizzard.dir > 0;
      for (let i = 0; i < count; i++) {
        const speed = (isTailwind ? 520 : -560) * (0.7 + (i % 4) * 0.22);
        const y = ((i * 79 + Math.sin(t * 2 + i) * 24) % H + H) % H;
        const x = ((t * speed + i * 211) % (W + 280) + (W + 280)) % (W + 280) - 140;
        const len = 70 + blizzard.strength * 145;
        const grad = ctx.createLinearGradient(x, y, x + len * blizzard.dir, y);
        const col = isTailwind ? '120, 255, 220' : '216, 240, 255';
        grad.addColorStop(0, `rgba(${col}, 0)`);
        grad.addColorStop(0.5, `rgba(${col}, ${(0.24 * blizzard.strength).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${col}, 0)`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6 + (i % 3) * 0.8;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + len * 0.5 * blizzard.dir, y - 8, x + len * blizzard.dir, y + 3);
        ctx.stroke();
      }

      // Chilled polar frost vignette on screen edges during gale
      const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.34, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(
        1,
        isTailwind
          ? `rgba(40, 200, 180, ${(0.22 * blizzard.strength).toFixed(3)})`
          : `rgba(148, 210, 248, ${(0.28 * blizzard.strength).toFixed(3)})`
      );
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  }
}
