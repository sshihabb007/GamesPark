// GRIS: Watercolor Bloom — Hand-Painted Watercolor & Fine-Ink Canvas Renderer
// Renders layered cold-press paper texture, diagonal sunlit god-rays, monumental
// circular-cutout temple ruins, pill-cutout watercolor arches, geometric square
// canopies, botanical ink trees, sweeping ink-bird flocks & giant swallow,
// flowing multi-segment heroine dress, Star-Wings, Heavy Stone Cube, windstorms,
// and expanding radial watercolor bloom ripples.

import { WORLD_HEIGHT } from './engine.js';

const PALETTES = [
  // 0: Monochrome Ivory & Ink (with gentle dawn warmth)
  {
    skyTop: [243, 238, 230],
    skyMid: [236, 229, 219],
    skyBot: [223, 215, 204],
    archMain: [182, 173, 165],
    archSoft: [208, 198, 190],
    canopyMain: [164, 160, 154],
    canopyDeep: [122, 118, 114],
    templeFill: [224, 218, 210],
    templeRim: [184, 152, 150],
    rimBleed: [192, 134, 144],
    inkDark: [29, 25, 28],
    swallowTint: [54, 34, 40],
    accent: [186, 116, 128],
    rayColor: [255, 251, 244],
  },
  // 1: Crimson Rose
  {
    skyTop: [245, 237, 230],
    skyMid: [241, 226, 222],
    skyBot: [233, 206, 206],
    archMain: [208, 56, 86],
    archSoft: [234, 152, 168],
    canopyMain: [178, 142, 146],
    canopyDeep: [134, 72, 86],
    templeFill: [233, 219, 216],
    templeRim: [212, 82, 106],
    rimBleed: [209, 58, 86],
    inkDark: [27, 18, 22],
    swallowTint: [98, 24, 38],
    accent: [209, 52, 84],
    rayColor: [255, 248, 242],
  },
  // 2: Emerald Forest
  {
    skyTop: [242, 239, 230],
    skyMid: [231, 235, 225],
    skyBot: [211, 225, 216],
    archMain: [214, 98, 118],
    archSoft: [232, 162, 174],
    canopyMain: [112, 164, 145],
    canopyDeep: [56, 116, 102],
    templeFill: [222, 228, 222],
    templeRim: [96, 152, 132],
    rimBleed: [82, 150, 128],
    inkDark: [21, 29, 26],
    swallowTint: [76, 28, 42],
    accent: [82, 148, 126],
    rayColor: [253, 253, 244],
  },
  // 3: Azure Sky
  {
    skyTop: [238, 241, 244],
    skyMid: [222, 233, 242],
    skyBot: [198, 218, 236],
    archMain: [86, 146, 198],
    archSoft: [152, 196, 230],
    canopyMain: [106, 162, 164],
    canopyDeep: [52, 104, 138],
    templeFill: [218, 228, 236],
    templeRim: [92, 150, 202],
    rimBleed: [78, 144, 202],
    inkDark: [22, 27, 38],
    swallowTint: [42, 46, 78],
    accent: [76, 142, 198],
    rayColor: [250, 252, 255],
  },
  // 4: Celestial Gold (Full-Spectrum Harmony)
  {
    skyTop: [248, 241, 226],
    skyMid: [244, 232, 208],
    skyBot: [234, 214, 182],
    archMain: [214, 78, 102],
    archSoft: [238, 166, 176],
    canopyMain: [108, 164, 146],
    canopyDeep: [62, 118, 134],
    templeFill: [238, 228, 212],
    templeRim: [226, 166, 62],
    rimBleed: [228, 166, 58],
    inkDark: [27, 22, 27],
    swallowTint: [106, 30, 44],
    accent: [226, 164, 58],
    rayColor: [255, 250, 232],
  },
];

// Lush watercolor prelude palette shown immediately on boot / ready screen
const SHOWCASE_PALETTE = {
  skyTop: [244, 239, 230],
  skyMid: [239, 231, 222],
  skyBot: [228, 216, 209],
  archMain: [212, 62, 92],
  archSoft: [236, 156, 170],
  canopyMain: [118, 168, 149],
  canopyDeep: [68, 122, 108],
  templeFill: [231, 224, 217],
  templeRim: [214, 148, 84],
  rimBleed: [204, 66, 94],
  inkDark: [27, 21, 25],
  swallowTint: [104, 24, 38],
  accent: [218, 156, 62],
  rayColor: [255, 251, 243],
};

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpRgb(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}

function rgba(rgb, a = 1) {
  return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
}

function resolvePalette(state) {
  if (state.titleShowcase && state.status === 'ready') {
    return SHOWCASE_PALETTE;
  }
  const pFrom = PALETTES[Math.max(0, Math.min(PALETTES.length - 1, state.visualBloomFrom))];
  const pTo = PALETTES[Math.max(0, Math.min(PALETTES.length - 1, state.visualBloomTo))];
  const t = Math.max(0, Math.min(1, state.bloomBlend));
  if (t <= 0.001) return pFrom;
  if (t >= 0.999) return pTo;

  const out = {};
  for (const k of Object.keys(pFrom)) {
    out[k] = lerpRgb(pFrom[k], pTo[k], t);
  }
  return out;
}

export class GrisRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.dpr = 1;
    this.viewW = 1280;
    this.viewH = 720;
    this.paperPattern = null;
    this._initPaperTexture();
  }

  _initPaperTexture() {
    try {
      const tile = document.createElement('canvas');
      tile.width = 256;
      tile.height = 256;
      const tctx = tile.getContext('2d');
      tctx.clearRect(0, 0, 256, 256);

      // Subtle cold-press watercolor paper tooth & fibers
      let s = 1337;
      const rnd = () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };

      for (let i = 0; i < 650; i++) {
        const x = rnd() * 256;
        const y = rnd() * 256;
        const r = 0.6 + rnd() * 2.2;
        const dark = rnd() > 0.45;
        tctx.fillStyle = dark ? 'rgba(110, 96, 84, 0.032)' : 'rgba(255, 252, 246, 0.05)';
        tctx.beginPath();
        tctx.arc(x, y, r, 0, Math.PI * 2);
        tctx.fill();
      }
      // Soft watercolor blotches
      for (let i = 0; i < 18; i++) {
        const x = rnd() * 256;
        const y = rnd() * 256;
        const r = 18 + rnd() * 38;
        const g = tctx.createRadialGradient(x, y, 2, x, y, r);
        g.addColorStop(0, 'rgba(180, 165, 148, 0.03)');
        g.addColorStop(1, 'rgba(180, 165, 148, 0)');
        tctx.fillStyle = g;
        tctx.beginPath();
        tctx.arc(x, y, r, 0, Math.PI * 2);
        tctx.fill();
      }
      this.paperPattern = this.ctx.createPattern(tile, 'repeat');
    } catch {
      this.paperPattern = null;
    }
  }

  resize(width, height) {
    this.dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.max(1, Math.floor(width));
    this.viewH = Math.max(1, Math.floor(height));
    this.canvas.width = Math.max(1, Math.floor(this.viewW * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(this.viewH * this.dpr));
  }

  render(state) {
    const ctx = this.ctx;
    if (!ctx || !state || !state.chapter) return;

    const W = this.viewW;
    const H = this.viewH;
    const pal = resolvePalette(state);
    const ch = state.chapter;
    const props = state.props;
    const t = state.elapsedSec;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Warm Ivory Watercolor Paper Sky Gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, rgba(pal.skyTop, 1));
    skyGrad.addColorStop(0.56, rgba(pal.skyMid, 1));
    skyGrad.addColorStop(1, rgba(pal.skyBot, 1));
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle atmospheric watercolor sky washes (rose / sage / gold clouds of pigment)
    this._drawSkyWashes(ctx, W, H, pal, state, t);

    // 2. Soft Billowing Watercolor Clouds (Reference Frame 2)
    this._drawWatercolorClouds(ctx, W, H, pal, state.cameraX, t);

    // 3. Diagonal Sunlit God-Rays (Reference Frame 2)
    this._drawGodRays(ctx, W, H, pal, t);

    // Compute responsive world camera transform
    const isPortrait = H > W * 1.08;
    const scale = isPortrait
      ? Math.max(H / 840, W / 640)
      : H / 740;
    const visWorldW = W / scale;
    const visWorldH = H / scale;

    const insets =
      typeof window !== 'undefined' &&
      window.GamesParkLandscape &&
      typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
        ? window.GamesParkLandscape.getSafePlayInsets()
        : { top: 0, bottom: 0, left: 0, right: 0 };
    const leftLead = insets.left > 0 ? Math.min(visWorldW * 0.2, (insets.left * 0.85) / scale) : 0;
    const bottomLift = insets.bottom > 0 ? (insets.bottom * 0.65) / scale : 0;

    // Gentle drift showcase pan on ready screen, or smooth player tracking during play
    let camX;
    let camY;
    if (state.titleShowcase && state.status === 'ready') {
      camX = 65 - leftLead * 0.35 + Math.sin(t * 0.16) * 55;
      camY = Math.max(-40, WORLD_HEIGHT - visWorldH - 22) + bottomLift * 0.6;
      state.cameraX = camX;
      state.cameraY = camY;
    } else {
      const targetX = state.player.x + state.player.w * 0.5 - visWorldW * 0.42 + state.player.facing * 45;
      const clampedX = Math.max(-leftLead, Math.min(Math.max(0, ch.width - visWorldW), targetX));
      if (t < 0.08 || Math.abs(clampedX - state.cameraX) > 420) {
        state.cameraX = clampedX;
      } else {
        state.cameraX += (clampedX - state.cameraX) * 0.14;
      }
      camX = state.cameraX;

      const yBias = insets.bottom > 0 ? 0.5 : 0.56;
      const desiredY = state.player.y - visWorldH * yBias;
      const maxCamY = Math.max(0, WORLD_HEIGHT - visWorldH + 34) + bottomLift;
      const minCamY = -48;
      const clampedY = Math.max(minCamY, Math.min(maxCamY, desiredY));
      if (t < 0.08 || Math.abs(clampedY - state.cameraY) > 260) {
        state.cameraY = clampedY;
      } else {
        state.cameraY += (clampedY - state.cameraY) * 0.12;
      }
      camY = state.cameraY;
    }

    // Screen shake offset on heavy ground-slam / stone floor shatter
    let shakeX = 0;
    let shakeY = 0;
    if (state.shakeTimer > 0) {
      const mag = state.shakeMag * (state.shakeTimer / 0.34);
      shakeX = (Math.random() - 0.5) * mag * 2;
      shakeY = (Math.random() - 0.5) * mag * 2;
    }

    // 4. Far Parallax Monumental Temples with Circular Sun-Cutout Windows (Frame 2)
    this._drawFarTemples(ctx, W, H, scale, camX, props.temples, pal, t);

    // 5. Midground Watercolor Pill-Cutout Arches & Floating Square Canopies (Frame 1)
    this._drawMidgroundArches(ctx, W, H, scale, camX, props.arches, pal);
    this._drawGeometricCanopies(ctx, W, H, scale, camX, props.canopies, pal, t, state.wind.strength);

    // 6. Sweeping Ink-Bird Flocks & Iconic Giant Crimson-Ink Swallow (Frame 2)
    this._drawBirds(ctx, W, H, scale, camX, props.birds, props.giantSwallow, pal, t);

    // ==================== WORLD SPACE ====================
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-camX + shakeX, -camY + shakeY);

    // 7. Windstream Updraft Pillars
    this._drawUpdrafts(ctx, ch.updrafts, pal, t);

    // 8. Constellation Bridge (dotted outline or illuminated golden star-bridge)
    this._drawConstellationBridge(ctx, ch.bridge, ch.orbs, ch.orbsRequired, pal, t);

    // 9. Sanctuary Color Bloom Arch Altar
    this._drawSanctuaryAltar(ctx, ch.altar, ch.targetBloom, pal, t);

    // 10. Playfield Platforms, Organic Ink Terrain & Watercolor Rim-Bleed
    this._drawPlatforms(ctx, ch.platforms, pal, camX, visWorldW, camY, visWorldH);

    // 11. Cracked Stone Floors (smashable with Heavy Stone Block!)
    this._drawCrackedFloors(ctx, ch.crackedFloors, pal, t);

    // 12. Botanical Fine-Ink Candelabra Trees & Swaying Tendrils
    this._drawBotanicalFlora(ctx, props.flora, pal, t, state.wind.strength, camX, visWorldW);

    // 13. Luminous Starlight Orbs
    this._drawStarlightOrbs(ctx, ch.orbs, pal, t);

    // 14. Heroine Silhouette + Flowing Triangular Dress + Star-Wings / Heavy Stone Block
    this._drawHeroine(ctx, state.player, pal, t);

    // 15. Particles, Resonance Chime Rings & Floating Text Notices
    this._drawChimeWaves(ctx, state.chimeWaves, pal);
    this._drawParticles(ctx, state.particles);
    this._drawFloatingTexts(ctx, state.floatingTexts);

    // 16. Expanding Radial Watercolor Bloom Ripples (World-Anchored)
    this._drawBloomWaves(ctx, state.bloomWaves, t);

    ctx.restore();
    // ================== END WORLD SPACE ==================

    // 17. Sweeping Desert Ink-Windstorm Overlay Streaks
    if (state.wind.strength > 0.02) {
      this._drawWindstormOverlay(ctx, W, H, state.wind, pal, t);
    }

    // 18. Subtle Foreground Dark-Ink Framing Tendrils & Ambient Motes (Frame 1 depth)
    this._drawForegroundAtmosphere(ctx, W, H, camX, props.motes, pal, t, state.wind.strength);

    // 19. Cold-Press Watercolor Paper Grain Overlay
    if (this.paperPattern) {
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = this.paperPattern;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    window.GamesParkGraphics?.drawCinematicGrade(ctx, W, H, 'default');

    ctx.restore();
  }

  _drawSkyWashes(ctx, W, H, pal, state, t) {
    const drift = Math.sin(t * 0.25) * 28;
    // Left warm arch-pigment wash
    const g1 = ctx.createRadialGradient(W * 0.22 + drift, H * 0.32, 10, W * 0.22 + drift, H * 0.32, W * 0.44);
    g1.addColorStop(0, rgba(pal.archSoft, 0.36));
    g1.addColorStop(0.55, rgba(pal.archMain, 0.12));
    g1.addColorStop(1, rgba(pal.archMain, 0));
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    // Right canopy-pigment wash
    const g2 = ctx.createRadialGradient(W * 0.78 - drift, H * 0.28, 10, W * 0.78 - drift, H * 0.28, W * 0.42);
    g2.addColorStop(0, rgba(pal.canopyMain, 0.28));
    g2.addColorStop(0.6, rgba(pal.canopyDeep, 0.08));
    g2.addColorStop(1, rgba(pal.canopyDeep, 0));
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    // Subtle sunlit gold center bloom on showcase or Gold chapter
    if (state.titleShowcase || state.visualBloomTo >= 4) {
      const g3 = ctx.createRadialGradient(W * 0.5, H * 0.42, 10, W * 0.5, H * 0.42, W * 0.36);
      g3.addColorStop(0, rgba(pal.accent, 0.2));
      g3.addColorStop(1, rgba(pal.accent, 0));
      ctx.fillStyle = g3;
      ctx.fillRect(0, 0, W, H);
    }
  }

  _drawWatercolorClouds(ctx, W, H, pal, camX, t) {
    ctx.save();
    const offset = -(camX * 0.05 + t * 4) % (W + 460);
    const puffs = [
      { x: 0.12, y: 0.08, r: 120 },
      { x: 0.28, y: 0.04, r: 155 },
      { x: 0.62, y: 0.06, r: 145 },
      { x: 0.84, y: 0.09, r: 135 },
      { x: 0.45, y: 0.78, r: 170 },
      { x: 0.76, y: 0.84, r: 165 },
    ];
    for (const p of puffs) {
      const cx = ((p.x * W + offset + W + 460) % (W + 460)) - 180;
      const cy = p.y * H;
      const g = ctx.createRadialGradient(cx, cy, p.r * 0.12, cx, cy, p.r);
      g.addColorStop(0, 'rgba(255, 253, 248, 0.54)');
      g.addColorStop(0.65, 'rgba(252, 248, 240, 0.24)');
      g.addColorStop(1, 'rgba(252, 248, 240, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawGodRays(ctx, W, H, pal, t) {
    ctx.save();
    const sway = Math.sin(t * 0.22) * 26;
    const rays = [
      { x: -W * 0.06 + sway, w: W * 0.16, a: 0.2 },
      { x: W * 0.18 + sway * 0.7, w: W * 0.12, a: 0.16 },
      { x: W * 0.56 - sway * 0.5, w: W * 0.14, a: 0.13 },
    ];
    for (const r of rays) {
      const grad = ctx.createLinearGradient(r.x, 0, r.x + H * 0.55, H);
      grad.addColorStop(0, rgba(pal.rayColor, r.a));
      grad.addColorStop(0.75, rgba(pal.rayColor, r.a * 0.45));
      grad.addColorStop(1, rgba(pal.rayColor, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(r.x, 0);
      ctx.lineTo(r.x + r.w, 0);
      ctx.lineTo(r.x + r.w + H * 0.54, H);
      ctx.lineTo(r.x + H * 0.54, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawFarTemples(ctx, W, H, scale, camX, temples, pal, t) {
    ctx.save();
    const par = 0.16;
    for (const tm of temples) {
      const sx = (tm.x - camX * par) * scale;
      const sw = tm.w * scale;
      if (sx + sw < -80 || sx > W + 80) continue;
      const sy = H - tm.h * scale * 0.92;
      const sh = tm.h * scale * 1.15;

      // Soft watercolor monolith body
      const bodyGrad = ctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
      bodyGrad.addColorStop(0, rgba(pal.templeFill, 0.78));
      bodyGrad.addColorStop(0.55, rgba(pal.templeFill, 0.62));
      bodyGrad.addColorStop(1, rgba(pal.archSoft, 0.34));
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(sx, sy, sw, sh);

      // Horizontal temple cornice moldings (Frame 2)
      ctx.strokeStyle = rgba(pal.inkDark, 0.16);
      ctx.lineWidth = Math.max(1, 1.3 * scale);
      ctx.beginPath();
      ctx.moveTo(sx - 4 * scale, sy + 6 * scale);
      ctx.lineTo(sx + sw + 4 * scale, sy + 6 * scale);
      ctx.moveTo(sx, sy + 18 * scale);
      ctx.lineTo(sx + sw, sy + 18 * scale);
      ctx.stroke();

      // Miniature crumbling architectural spire turrets along top cornice (Frame 2)
      for (const tur of tm.turrets) {
        const tx = sx + tur.ox * sw - (tur.w * scale) * 0.5;
        const tw = tur.w * scale;
        const th = tur.h * scale;
        ctx.fillStyle = rgba(pal.templeRim, 0.42);
        ctx.fillRect(tx, sy - th, tw, th);
        ctx.fillStyle = rgba(pal.inkDark, 0.24);
        ctx.fillRect(tx, sy - th, tw * 0.35, th);
        if (tur.cap) {
          ctx.fillRect(tx - 1.5 * scale, sy - th - 3 * scale, tw + 3 * scale, 3 * scale);
        }
      }

      // Delicate curling ink tendrils sprouting on temple roof
      ctx.strokeStyle = rgba(pal.templeRim, 0.44);
      ctx.lineWidth = Math.max(1, 1.2 * scale);
      ctx.beginPath();
      ctx.moveTo(sx + sw * 0.74, sy);
      ctx.quadraticCurveTo(sx + sw * 0.86, sy - 38 * scale, sx + sw * 0.79, sy - 58 * scale);
      ctx.stroke();

      // Central circular sun-cutout window with watercolor pigment ring bleed (Frame 2)
      const cx = sx + sw * 0.5;
      const cy = sy + Math.min(sh * 0.42, 74 * scale);
      const sr = tm.sunRadius * scale;

      const halo = ctx.createRadialGradient(cx, cy, sr * 0.8, cx, cy, sr * 2.15);
      halo.addColorStop(0, rgba(pal.templeRim, 0.55));
      halo.addColorStop(0.5, rgba(pal.accent, 0.22));
      halo.addColorStop(1, rgba(pal.accent, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, sr * 2.15, 0, Math.PI * 2);
      ctx.fill();

      // Luminous sun-circle cutout
      ctx.fillStyle = `rgba(255, 253, 246, ${0.88 + Math.sin(t * 1.4 + tm.x) * 0.06})`;
      ctx.beginPath();
      ctx.arc(cx, cy, sr * 0.78, 0, Math.PI * 2);
      ctx.fill();

      // Flanking circular eyelet cutouts with rose/accent rim
      if (tm.eyelets) {
        for (const side of [-1, 1]) {
          const ex = cx + side * sw * 0.31;
          const ey = cy - 16 * scale;
          const er = Math.max(4, sr * 0.28);
          ctx.fillStyle = rgba(pal.archMain, 0.56);
          ctx.beginPath();
          ctx.arc(ex, ey, er * 1.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 252, 246, 0.9)';
          ctx.beginPath();
          ctx.arc(ex, ey, er * 0.75, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  _drawMidgroundArches(ctx, W, H, scale, camX, arches, pal) {
    ctx.save();
    const par = 0.34;
    for (const a of arches) {
      const sx = (a.x - camX * par) * scale;
      const sw = a.w * scale;
      if (sx + sw < -60 || sx > W + 60) continue;
      const sy = a.y * scale;
      const sh = a.h * scale;

      const col = a.tone === 0 ? pal.archMain : a.tone === 1 ? pal.archSoft : pal.canopyMain;
      const grad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
      grad.addColorStop(0, rgba(col, a.alpha * 0.85));
      grad.addColorStop(0.7, rgba(col, a.alpha));
      grad.addColorStop(1, rgba(col, a.alpha * 0.15));

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.rect(sx, sy, sw, sh);

      // Pill-shaped inverted-U cutouts (directly inspired by Reference Frame 1)
      const cutW = sw * (a.cutouts === 1 ? 0.36 : 0.24);
      const cutH = sh * 0.48;
      for (let c = 0; c < a.cutouts; c++) {
        const cx = sx + sw * ((c + 1) / (a.cutouts + 1)) - cutW * 0.5;
        const r = cutW * 0.5;
        ctx.moveTo(cx, sy);
        ctx.lineTo(cx + cutW, sy);
        ctx.lineTo(cx + cutW, sy + cutH - r);
        ctx.arc(cx + r, sy + cutH - r, r, 0, Math.PI, false);
        ctx.lineTo(cx, sy);
      }
      ctx.fill('evenodd');

      // Slender vertical architectural line stem
      ctx.strokeStyle = rgba(col, a.alpha * 0.65);
      ctx.lineWidth = Math.max(1, 2.2 * scale);
      ctx.beginPath();
      ctx.moveTo(sx + sw + 10 * scale, sy - 20 * scale);
      ctx.lineTo(sx + sw + 10 * scale, H);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawGeometricCanopies(ctx, W, H, scale, camX, canopies, pal, t, windStrength) {
    ctx.save();
    for (const c of canopies) {
      const par = c.layer === 1 ? 0.46 : 0.26;
      const sx = (c.x - camX * par) * scale;
      const sz = c.size * scale;
      if (sx + sz < -80 || sx - sz > W + 80) continue;

      const sway = Math.sin(t * 1.1 + c.x * 0.02) * (2.5 + windStrength * 14) * scale;
      const sy = c.y * scale;
      const stemX = sx + sz * 0.5;

      // Slender dark-ink tree stem + geometric right-angled botanical branch (Frame 1)
      ctx.strokeStyle = rgba(pal.inkDark, c.layer === 1 ? 0.42 : 0.22);
      ctx.lineWidth = Math.max(1, (c.layer === 1 ? 2.1 : 1.4) * scale);
      ctx.beginPath();
      ctx.moveTo(stemX, sy + sz);
      ctx.lineTo(stemX, sy + sz + c.stemHeight * scale);
      if (c.hasBranch) {
        const bx = stemX + c.branchDir * sz * 0.42;
        const by = sy + sz + 34 * scale;
        ctx.moveTo(stemX, by);
        ctx.lineTo(bx, by);
        ctx.lineTo(bx, by - 22 * scale);
      }
      ctx.stroke();

      // Tiny square bud at geometric branch tip
      if (c.hasBranch) {
        const bx = stemX + c.branchDir * sz * 0.42;
        const by = sy + sz + 12 * scale;
        ctx.fillStyle = rgba(pal.archMain, 0.62);
        ctx.fillRect(bx - 3 * scale, by - 3 * scale, 6 * scale, 6 * scale);
      }

      // Layered Translucent Geometric Square Watercolor Canopy (Frame 1!)
      const sqGrad = ctx.createLinearGradient(sx + sway, sy, sx + sway, sy + sz);
      sqGrad.addColorStop(0, rgba(pal.canopyMain, c.alpha * 0.62));
      sqGrad.addColorStop(0.65, rgba(pal.canopyMain, c.alpha * 0.88));
      sqGrad.addColorStop(1, rgba(pal.canopyDeep, c.alpha * 1.05));
      ctx.fillStyle = sqGrad;
      ctx.fillRect(sx + sway, sy, sz, sz);

      // Soft watercolor pigment pooling border at bottom of square
      ctx.fillStyle = rgba(pal.canopyDeep, c.alpha * 0.34);
      ctx.fillRect(sx + sway + sz * 0.08, sy + sz * 0.72, sz * 0.84, sz * 0.26);

      // Fine ink geometric highlight frame
      ctx.strokeStyle = rgba(pal.inkDark, 0.14);
      ctx.lineWidth = Math.max(0.8, 1 * scale);
      ctx.strokeRect(sx + sway, sy, sz, sz);
    }
    ctx.restore();
  }

  _drawBirds(ctx, W, H, scale, camX, birds, swallow, pal, t) {
    ctx.save();

    // Small sweeping ink-bird flocks
    for (const b of birds) {
      const sx = (b.x - camX * b.parallax) * scale;
      if (sx < -40 || sx > W + 40) continue;
      const sy = (b.y + Math.sin(b.wingPhase * 0.45) * b.bobAmp) * scale;
      const flap = Math.sin(b.wingPhase) * 7 * b.scale * scale;
      const span = 12 * b.scale * scale;

      ctx.strokeStyle = rgba(pal.inkDark, 0.56);
      ctx.lineWidth = Math.max(1.2, 2.1 * b.scale * scale);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx - span, sy - flap);
      ctx.quadraticCurveTo(sx - span * 0.4, sy - Math.abs(flap) * 0.4 - 3 * scale, sx, sy);
      ctx.quadraticCurveTo(sx + span * 0.4, sy - Math.abs(flap) * 0.4 - 3 * scale, sx + span, sy - flap);
      ctx.stroke();
    }

    // Iconic Giant Crimson-Ink Swallow Silhouette (Reference Frame 2!)
    const swx = (swallow.x - camX * 0.24) * scale;
    const swy = swallow.y * scale;
    if (swx > -180 && swx < W + 180) {
      const s = Math.max(0.75, scale) * 1.05;
      const wingFlex = Math.sin(t * 2.1) * 10 * s;
      const tilt = Math.cos(swallow.phase) * 0.16;

      ctx.save();
      ctx.translate(swx, swy);
      ctx.rotate(tilt);

      const birdGrad = ctx.createLinearGradient(-35 * s, -65 * s, 25 * s, 58 * s);
      birdGrad.addColorStop(0, rgba(pal.inkDark, 0.94));
      birdGrad.addColorStop(0.55, rgba(pal.swallowTint, 0.92));
      birdGrad.addColorStop(1, rgba(pal.swallowTint, 0.78));
      ctx.fillStyle = birdGrad;

      // Swept-back pointed wings + slender curving body + twin ribbon tail feathers
      ctx.beginPath();
      ctx.moveTo(-4 * s, -4 * s);
      // Left tall wing
      ctx.quadraticCurveTo(-24 * s, -42 * s - wingFlex, -32 * s, -72 * s - wingFlex);
      ctx.quadraticCurveTo(-12 * s, -48 * s, 0, -18 * s);
      // Right tall wing
      ctx.quadraticCurveTo(14 * s, -48 * s, 28 * s, -68 * s + wingFlex * 0.6);
      ctx.quadraticCurveTo(22 * s, -34 * s, 10 * s, -2 * s);
      // Sweeping swallow tail curve
      ctx.quadraticCurveTo(20 * s, 24 * s, 8 * s, 54 * s);
      ctx.quadraticCurveTo(2 * s, 70 * s, -12 * s, 84 * s);
      ctx.quadraticCurveTo(2 * s, 60 * s, 4 * s, 38 * s);
      ctx.quadraticCurveTo(-4 * s, 56 * s, -18 * s, 72 * s);
      ctx.quadraticCurveTo(-2 * s, 42 * s, -4 * s, 14 * s);
      // Beak & head curve
      ctx.quadraticCurveTo(-14 * s, 10 * s, -17 * s, 4 * s);
      ctx.quadraticCurveTo(-12 * s, 2 * s, -4 * s, -4 * s);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    ctx.restore();
  }

  _drawUpdrafts(ctx, updrafts, pal, t) {
    ctx.save();
    for (const u of updrafts) {
      const grad = ctx.createLinearGradient(u.x, u.y + u.h, u.x, u.y);
      grad.addColorStop(0, rgba(pal.canopyMain, 0.24));
      grad.addColorStop(0.5, rgba(pal.accent, 0.16));
      grad.addColorStop(1, rgba(pal.rayColor, 0));
      ctx.fillStyle = grad;
      ctx.fillRect(u.x, u.y, u.w, u.h);

      // Rising wavy watercolor air-ribbon lines
      ctx.strokeStyle = 'rgba(255, 253, 246, 0.72)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        const laneX = u.x + u.w * (0.18 + i * 0.21);
        const scroll = ((t * 155 + i * 64) % u.h);
        const startY = u.y + u.h - scroll;
        const segH = Math.min(58, startY - u.y);
        if (segH <= 6) continue;

        ctx.beginPath();
        ctx.moveTo(laneX + Math.sin(t * 3 + i) * 5, startY);
        ctx.quadraticCurveTo(
          laneX - Math.sin(t * 3 + i) * 7,
          startY - segH * 0.5,
          laneX + Math.sin(t * 3 + i + 1) * 5,
          startY - segH
        );
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawConstellationBridge(ctx, bridge, orbs, orbsRequired, pal, t) {
    ctx.save();
    const collected = orbs.filter((o) => o.collected).length;
    const nodes = 7;
    const step = bridge.w / (nodes - 1);

    if (!bridge.lit) {
      // Dormant dotted starlight outline
      ctx.strokeStyle = rgba(pal.inkDark, 0.28);
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.moveTo(bridge.x, bridge.y + 4);
      ctx.lineTo(bridge.x + bridge.w, bridge.y + 4);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let i = 0; i < nodes; i++) {
        const nx = bridge.x + i * step;
        const ny = bridge.y + 4;
        const isPartialLit = i < collected;
        ctx.fillStyle = isPartialLit ? 'rgba(235, 182, 74, 0.92)' : rgba(pal.inkDark, 0.22);
        ctx.beginPath();
        ctx.arc(nx, ny, isPartialLit ? 4 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle requirement whisper above bridge center
      ctx.fillStyle = rgba(pal.inkDark, 0.45);
      ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`✦ ${collected}/${orbsRequired} TO AWAKEN BRIDGE`, bridge.x + bridge.w * 0.5, bridge.y + 26);
    } else {
      // Illuminated Solid Celestial Starlight Constellation Bridge!
      const p = bridge.litAnim;
      const litW = bridge.w * p;

      const glow = ctx.createLinearGradient(bridge.x, bridge.y - 12, bridge.x, bridge.y + 24);
      glow.addColorStop(0, 'rgba(247, 211, 118, 0.42)');
      glow.addColorStop(1, 'rgba(247, 211, 118, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(bridge.x, bridge.y - 10, litW, 30);

      // Luminous gold geometric deck
      ctx.fillStyle = 'rgba(255, 249, 230, 0.92)';
      ctx.fillRect(bridge.x, bridge.y, litW, 7);
      ctx.strokeStyle = '#d8962e';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(bridge.x, bridge.y, litW, 7);

      // Geometric constellation truss & glowing stars underneath
      ctx.strokeStyle = 'rgba(224, 162, 56, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < nodes; i++) {
        const nx = bridge.x + i * step;
        if (nx > bridge.x + litW) break;
        const drop = 16 + Math.sin(i * 1.1 + t * 2) * 3;
        if (i === 0) ctx.moveTo(nx, bridge.y + 7);
        else {
          ctx.lineTo(nx - step * 0.5, bridge.y + drop);
          ctx.lineTo(nx, bridge.y + 7);
        }
      }
      ctx.stroke();

      for (let i = 0; i < nodes; i++) {
        const nx = bridge.x + i * step;
        if (nx > bridge.x + litW) break;
        const pulse = 4.2 + Math.sin(t * 4 + i) * 1.1;
        this._drawFourPointStar(ctx, nx, bridge.y + 3.5, pulse, '#fffef7', '#d8962e');
      }
    }
    ctx.restore();
  }

  _drawSanctuaryAltar(ctx, altar, targetBloom, pal, t) {
    ctx.save();
    const ax = altar.x;
    const ay = altar.y;
    const bloomRgb = PALETTES[Math.max(0, Math.min(PALETTES.length - 1, targetBloom))].accent;
    const glow = 0.45 + altar.glow * 0.55;

    // Monumental watercolor sanctuary arch backdrop
    const grad = ctx.createRadialGradient(ax, ay - 62, 12, ax, ay - 62, 118);
    grad.addColorStop(0, rgba(bloomRgb, 0.52 * glow));
    grad.addColorStop(0.55, rgba(bloomRgb, 0.18 * glow));
    grad.addColorStop(1, rgba(bloomRgb, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(ax, ay - 62, 118, 0, Math.PI * 2);
    ctx.fill();

    // Tall minimalist architectural portal pillars
    ctx.fillStyle = rgba(pal.inkDark, 0.88);
    ctx.fillRect(ax - 54, ay - 134, 12, 134);
    ctx.fillRect(ax + 42, ay - 134, 12, 134);
    ctx.fillRect(ax - 62, ay - 144, 124, 12);

    // Rotating geometric concentric star-rings
    ctx.save();
    ctx.translate(ax, ay - 68);
    ctx.rotate(t * 0.42);
    ctx.strokeStyle = rgba(bloomRgb, 0.78);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.stroke();

    ctx.rotate(-t * 0.88);
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = rgba(pal.inkDark, 0.55);
    ctx.beginPath();
    ctx.arc(0, 0, 27, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Luminous central sun-circle & star sigil
    ctx.fillStyle = 'rgba(255, 253, 246, 0.94)';
    ctx.beginPath();
    ctx.arc(ax, ay - 68, 15 + Math.sin(t * 3) * 1.5, 0, Math.PI * 2);
    ctx.fill();
    this._drawFourPointStar(ctx, ax, ay - 68, 12 + altar.glow * 4, '#fffdf7', rgba(bloomRgb, 1));

    ctx.restore();
  }

  _drawPlatforms(ctx, platforms, pal, camX, visWorldW, camY = 0, visWorldH = 740) {
    ctx.save();
    const viewBottom = camY + visWorldH + 100;
    for (const p of platforms) {
      if (p.x + p.w < camX - 120 || p.x > camX + visWorldW + 120) continue;

      if (p.kind === 'canopy') {
        // Floating Geometric Watercolor Canopy Platform!
        const cGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h + 46);
        cGrad.addColorStop(0, rgba(pal.canopyDeep, 0.94));
        cGrad.addColorStop(0.55, rgba(pal.canopyMain, 0.78));
        cGrad.addColorStop(1, rgba(pal.canopyMain, 0.14));
        ctx.fillStyle = cGrad;
        ctx.fillRect(p.x, p.y, p.w, p.h + 44);

        // Crisp dark-ink top walking edge + watercolor bloom rim
        ctx.fillStyle = rgba(pal.inkDark, 0.92);
        ctx.fillRect(p.x, p.y, p.w, 6);
        ctx.fillStyle = rgba(pal.rimBleed, 0.55);
        ctx.fillRect(p.x, p.y + 6, p.w, 3);
        continue;
      }

      const isGround = p.y + p.h >= WORLD_HEIGHT - 80 && (p.kind === 'terrain' || p.kind === 'sanctuary' || p.kind === 'ruin');
      const drawX = isGround && p.x <= 8 && camX < 0 ? Math.min(p.x, camX - 60) : p.x;
      const drawW = p.w + (p.x - drawX);
      const drawH = isGround ? Math.max(p.h, viewBottom - p.y) : p.h;

      // Watercolor pigment rim-bleed along the upper contour (Frame 1)
      const rim = ctx.createLinearGradient(drawX, p.y - 6, drawX, p.y + 24);
      rim.addColorStop(0, rgba(pal.rimBleed, 0.65));
      rim.addColorStop(1, rgba(pal.rimBleed, 0));
      ctx.fillStyle = rim;
      ctx.fillRect(drawX - 4, p.y - 4, drawW + 8, 22);

      // Deep charcoal-ink body
      const bodyGrad = ctx.createLinearGradient(drawX, p.y, drawX, p.y + Math.min(220, drawH));
      bodyGrad.addColorStop(0, rgba(pal.inkDark, 0.96));
      bodyGrad.addColorStop(1, rgba(pal.inkDark, 1));
      ctx.fillStyle = bodyGrad;

      if (p.kind === 'terrain' || p.kind === 'sanctuary') {
        // Gently sculpted organic ink terrain silhouette on top edges
        ctx.beginPath();
        ctx.moveTo(drawX, p.y + drawH);
        ctx.lineTo(drawX, p.y + 4);
        ctx.quadraticCurveTo(drawX + 12, p.y, drawX + 26, p.y);
        ctx.lineTo(drawX + drawW - 26, p.y);
        ctx.quadraticCurveTo(drawX + drawW - 12, p.y, drawX + drawW, p.y + 4);
        ctx.lineTo(drawX + drawW, p.y + drawH);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(drawX, p.y, drawW, drawH);
      }

      // Fine architectural stone hairline details
      if (p.kind === 'ruin' || p.kind === 'slab' || p.kind === 'arch') {
        ctx.strokeStyle = 'rgba(246, 240, 232, 0.2)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(p.x + 6, p.y + 4);
        ctx.lineTo(p.x + p.w - 6, p.y + 4);
        ctx.stroke();

        // Decorative geometric arch cutouts under thin arch slabs
        if (p.kind === 'arch') {
          ctx.fillStyle = rgba(pal.archMain, 0.34);
          ctx.fillRect(p.x + 12, p.y + p.h, 8, 56);
          ctx.fillRect(p.x + p.w - 20, p.y + p.h, 8, 56);
        }
      }
    }
    ctx.restore();
  }

  _drawCrackedFloors(ctx, floors, pal, t) {
    ctx.save();
    for (const f of floors) {
      if (f.broken) continue;
      const pulse = 0.45 + Math.sin(t * 3.8) * 0.22 + f.shimmer * 0.4 + f.crackProgress * 0.5;
      const jitter = f.crackProgress > 0 ? (Math.random() - 0.5) * 3.5 : 0;

      // Stone slab body (slightly lighter slate so cracks read clearly!)
      ctx.fillStyle = '#3c343b';
      ctx.fillRect(f.x + jitter, f.y, f.w, f.h);

      // Glowing golden-rose geometric fissures
      ctx.strokeStyle = `rgba(246, 208, 114, ${Math.min(1, pulse)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      const midX = f.x + f.w * 0.5 + jitter;
      ctx.moveTo(midX - 42, f.y);
      ctx.lineTo(midX - 20, f.y + f.h * 0.55);
      ctx.lineTo(midX - 8, f.y + f.h);
      ctx.moveTo(midX + 6, f.y);
      ctx.lineTo(midX - 4, f.y + f.h * 0.45);
      ctx.lineTo(midX + 18, f.y + f.h);
      ctx.moveTo(midX + 38, f.y);
      ctx.lineTo(midX + 26, f.y + f.h * 0.6);
      ctx.stroke();

      // Subtle top & bottom stone bevel
      ctx.strokeStyle = rgba(pal.rimBleed, 0.7);
      ctx.lineWidth = 1.4;
      ctx.strokeRect(f.x + jitter + 0.5, f.y + 0.5, f.w - 1, f.h - 1);

      // Floating Heavy-Block diamond hint above slab
      const hintY = f.y - 16 + Math.sin(t * 4.2) * 3;
      ctx.save();
      ctx.translate(midX, hintY);
      ctx.rotate(Math.PI * 0.25);
      ctx.fillStyle = `rgba(34, 26, 32, ${0.55 + pulse * 0.35})`;
      ctx.fillRect(-5, -5, 10, 10);
      ctx.strokeStyle = 'rgba(248, 220, 138, 0.9)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();
    }
    ctx.restore();
  }

  _drawBotanicalFlora(ctx, flora, pal, t, windStrength, camX, visWorldW) {
    ctx.save();
    for (const fl of flora) {
      if (fl.x < camX - 90 || fl.x > camX + visWorldW + 90) continue;
      const sway = (Math.sin(t * 1.9 + fl.swayPhase) * 5 - windStrength * 26);

      if (fl.kind === 'candelabra') {
        // Iconic GRIS candelabra botanical tree (Frame 1)
        const baseColor = fl.bloomGlow > 0.05 ? pal.accent : pal.archMain;
        ctx.strokeStyle = rgba(pal.inkDark, 0.85);
        ctx.lineWidth = 2.1;
        ctx.lineCap = 'round';

        const topX = fl.x + sway * 0.45;
        const topY = fl.y - fl.height;
        ctx.beginPath();
        ctx.moveTo(fl.x, fl.y);
        ctx.quadraticCurveTo(fl.x + sway * 0.2, fl.y - fl.height * 0.5, topX, topY);
        ctx.stroke();

        // Symmetrical curving upward candelabra branches + blossom dots
        ctx.strokeStyle = rgba(baseColor, 0.78);
        ctx.lineWidth = 1.5;
        for (let b = 0; b < fl.branches; b++) {
          const frac = 0.32 + b * 0.24;
          const by = fl.y - fl.height * frac;
          const bx = fl.x + sway * frac * 0.35;
          const spread = (14 + b * 6);
          for (const side of [-1, 1]) {
            const tipX = bx + side * spread + sway * 0.35;
            const tipY = by - 18 - b * 4;
            ctx.beginPath();
            ctx.moveTo(bx, by);
            ctx.quadraticCurveTo(bx + side * spread, by - 3, tipX, tipY);
            ctx.stroke();

            ctx.fillStyle = fl.bloomGlow > 0.05 ? '#f5d276' : rgba(baseColor, 0.85);
            ctx.beginPath();
            ctx.arc(tipX, tipY, 2.3 + fl.bloomGlow * 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else {
        // Delicate curving black-ink curling tendrils (Frame 1)
        ctx.strokeStyle = rgba(pal.inkDark, 0.82);
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(fl.x, fl.y);
        ctx.bezierCurveTo(
          fl.x + sway * 0.3 - 10,
          fl.y - fl.height * 0.5,
          fl.x + sway * 0.7 + 16,
          fl.y - fl.height * 0.9,
          fl.x + sway + 8,
          fl.y - fl.height * 0.68
        );
        ctx.stroke();

        if (fl.bloomGlow > 0.05) {
          ctx.fillStyle = rgba(pal.accent, fl.bloomGlow * 0.85);
          ctx.beginPath();
          ctx.arc(fl.x + sway + 8, fl.y - fl.height * 0.68, 4 * fl.bloomGlow, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  _drawStarlightOrbs(ctx, orbs, pal, t) {
    ctx.save();
    for (const o of orbs) {
      if (o.collected) continue;
      const oy = o.y + Math.sin(o.bobPhase) * 6;
      const boost = 1 + o.highlight * 0.45;
      const rHalo = (28 + Math.sin(t * 3.2 + o.bobPhase) * 4) * boost;

      // Soft radial watercolor luminance halo
      const halo = ctx.createRadialGradient(o.x, oy, 2, o.x, oy, rHalo);
      halo.addColorStop(0, 'rgba(255, 252, 236, 0.96)');
      halo.addColorStop(0.35, 'rgba(245, 206, 108, 0.58)');
      halo.addColorStop(0.7, rgba(pal.accent, 0.22));
      halo.addColorStop(1, rgba(pal.accent, 0));
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(o.x, oy, rHalo, 0, Math.PI * 2);
      ctx.fill();

      // Rotating geometric outer ring
      ctx.save();
      ctx.translate(o.x, oy);
      ctx.rotate(t * 1.1 + o.bobPhase);
      ctx.strokeStyle = 'rgba(222, 162, 58, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-9, -9, 18, 18);
      ctx.restore();

      // Core 4-point crystalline Starlight glyph
      this._drawFourPointStar(ctx, o.x, oy, 11 * boost, '#fffef8', '#d9952a');
    }
    ctx.restore();
  }

  _drawFourPointStar(ctx, x, y, r, fill, stroke) {
    const inner = r * 0.28;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + inner, y - inner);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x + inner, y + inner);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - inner, y + inner);
    ctx.lineTo(x - r, y);
    ctx.lineTo(x - inner, y - inner);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  _drawHeroine(ctx, p, pal, t) {
    ctx.save();
    const cx = p.x + p.w * 0.5;
    const footY = p.y + p.h;
    const headY = p.y + 8;

    // 1. Star-Wing Glide Geometric Translucent Prism Wings!
    if (p.wingOpen > 0.03) {
      const open = p.wingOpen;
      const flutter = Math.sin(t * 14) * 5 * open;
      ctx.save();
      ctx.translate(cx, p.y + 16);

      // Luminous golden watercolor wing aura
      const wg = ctx.createRadialGradient(0, 0, 4, 0, 0, 56 * open);
      wg.addColorStop(0, `rgba(255, 246, 214, ${0.58 * open})`);
      wg.addColorStop(0.6, rgba(pal.accent, 0.22 * open));
      wg.addColorStop(1, rgba(pal.accent, 0));
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.arc(0, 0, 56 * open, 0, Math.PI * 2);
      ctx.fill();

      for (const side of [-1, 1]) {
        ctx.fillStyle = `rgba(255, 250, 236, ${0.78 * open})`;
        ctx.strokeStyle = `rgba(214, 152, 54, ${0.88 * open})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(side * 44 * open, -22 * open + flutter);
        ctx.lineTo(side * 34 * open, 4 * open + flutter * 0.5);
        ctx.lineTo(side * 16 * open, 12 * open);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner prism facet line
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(side * 34 * open, 4 * open + flutter * 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Heavy Geometric Stone Block Form (smooth morph)
    if (p.heavyMorph > 0.12) {
      const m = p.heavyMorph;
      const bw = 24 + m * 14;
      const bh = 36 + m * 2;
      const bx = cx - bw * 0.5;
      const by = footY - bh;

      ctx.save();
      ctx.globalAlpha = m;

      // Grounded ink resonance shadow beneath block
      if (p.onGround) {
        ctx.fillStyle = rgba(pal.rimBleed, 0.32);
        ctx.fillRect(bx - 6, footY - 3, bw + 12, 6);
      }

      // Faceted dark-ink heavy geometric cube
      const cubeGrad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
      cubeGrad.addColorStop(0, '#3a3038');
      cubeGrad.addColorStop(0.5, '#1e181d');
      cubeGrad.addColorStop(1, '#120e12');
      ctx.fillStyle = cubeGrad;
      ctx.fillRect(bx, by, bw, bh);

      // Crisp geometric bevel facets (ivory fine-ink lines)
      ctx.fillStyle = 'rgba(255, 250, 242, 0.08)';
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + bw, by);
      ctx.lineTo(bx + bw * 0.5, by + bh * 0.45);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(244, 236, 224, 0.56)';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + bw * 0.5, by + bh * 0.48);
      ctx.lineTo(bx + bw, by);
      ctx.moveTo(bx + bw * 0.5, by + bh * 0.48);
      ctx.lineTo(bx + bw * 0.5, by + bh);
      ctx.moveTo(bx, by + bh);
      ctx.lineTo(bx + bw * 0.5, by + bh * 0.48);
      ctx.lineTo(bx + bw, by + bh);
      ctx.stroke();

      // Tiny serene head peek at top of stone cube
      ctx.fillStyle = '#1b151a';
      ctx.beginPath();
      ctx.arc(cx, by - 5, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Flowing Multi-Segment Triangular Dress / Ribbon Cape (fades cleanly as Heavy morphs)
    if (p.heavyMorph < 0.92) {
      const clothAlpha = 1 - p.heavyMorph;
      ctx.save();
      ctx.globalAlpha = clothAlpha;

      const nodes = p.cape;
      // Outer flowing watercolor-tinted triangular cloak ribbon
      const cloakGrad = ctx.createLinearGradient(cx, p.y + 10, nodes[nodes.length - 1].x, footY);
      cloakGrad.addColorStop(0, rgba(pal.inkDark, 0.96));
      cloakGrad.addColorStop(0.68, rgba(pal.swallowTint, 0.92));
      cloakGrad.addColorStop(1, rgba(pal.accent, 0.78));

      ctx.fillStyle = cloakGrad;
      ctx.beginPath();
      ctx.moveTo(cx, p.y + 12);
      for (let i = 1; i < nodes.length; i++) {
        const n = nodes[i];
        const width = i * 2.1;
        ctx.lineTo(n.x - p.facing * width * 0.75, n.y);
      }
      const tail = nodes[nodes.length - 1];
      ctx.lineTo(tail.x + p.facing * 12, Math.min(footY - 1, tail.y + 5));
      for (let i = nodes.length - 2; i >= 1; i--) {
        const n = nodes[i];
        ctx.lineTo(n.x + p.facing * (i * 1.1 + 3), n.y + 1);
      }
      ctx.closePath();
      ctx.fill();

      // Inner dark-ink triangular dress silhouette
      ctx.fillStyle = rgba(pal.inkDark, 0.98);
      ctx.beginPath();
      ctx.moveTo(cx, p.y + 13);
      ctx.lineTo(cx - 10 - p.facing * 3, footY - 3);
      ctx.lineTo(cx + 9, footY - 3);
      ctx.closePath();
      ctx.fill();

      // Subtle delicate legs stepping gracefully
      const stride = p.onGround ? Math.sin(p.walkCycle) * 4.5 * Math.min(1, Math.abs(p.vx) / 140) : 2;
      ctx.strokeStyle = rgba(pal.inkDark, 0.92);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 2, footY - 5);
      ctx.lineTo(cx - 2 - stride, footY);
      ctx.moveTo(cx + 2, footY - 5);
      ctx.lineTo(cx + 2 + stride, footY);
      ctx.stroke();

      // Serene bob-haired heroine head + soft porcelain face edge
      ctx.fillStyle = rgba(pal.inkDark, 0.98);
      ctx.beginPath();
      ctx.arc(cx, headY, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5ece2';
      ctx.beginPath();
      ctx.arc(cx + p.facing * 3.2, headY + 0.8, 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    ctx.restore();
  }

  _drawChimeWaves(ctx, waves, pal) {
    ctx.save();
    for (const cw of waves) {
      ctx.strokeStyle = `rgba(226, 166, 62, ${cw.alpha * 0.82})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cw.x, cw.y, cw.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = rgba(pal.inkDark, cw.alpha * 0.35);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cw.x, cw.y, cw.radius * 0.78, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawBloomWaves(ctx, waves, t) {
    ctx.save();
    for (const w of waves) {
      // Expanding organic radial watercolor bloom ripple!
      const grad = ctx.createRadialGradient(w.x, w.y, Math.max(2, w.radius * 0.72), w.x, w.y, w.radius);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.76, w.color);
      grad.addColorStop(1, 'rgba(255,255,255,0)');

      ctx.globalAlpha = w.alpha * 0.52;
      ctx.fillStyle = grad;
      ctx.beginPath();
      const segs = 48;
      for (let i = 0; i <= segs; i++) {
        const ang = (i / segs) * Math.PI * 2;
        const wob = 1 + Math.sin(ang * 5 + w.wobbleSeed + t * 2) * 0.032 + Math.cos(ang * 9 - w.wobbleSeed) * 0.018;
        const px = w.x + Math.cos(ang) * w.radius * wob;
        const py = w.y + Math.sin(ang) * w.radius * wob;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      // Delicate pigmented outer watercolor bleed edge
      ctx.globalAlpha = w.alpha;
      ctx.strokeStyle = w.color;
      ctx.lineWidth = w.isMajor ? 4.5 : 2.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawParticles(ctx, particles) {
    ctx.save();
    for (const pt of particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      if (pt.shape === 'diamond') {
        const s = pt.size;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.65, 0);
        ctx.lineTo(0, s);
        ctx.lineTo(-s * 0.65, 0);
        ctx.closePath();
        ctx.fill();
      } else if (pt.shape === 'square') {
        ctx.fillRect(-pt.size * 0.5, -pt.size * 0.5, pt.size, pt.size);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  _drawFloatingTexts(ctx, texts) {
    ctx.save();
    ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const ft of texts) {
      const a = Math.max(0, ft.life / ft.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(252, 248, 241, 0.85)';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color || '#1e191d';
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  _drawWindstormOverlay(ctx, W, H, wind, pal, t) {
    ctx.save();
    const s = wind.strength;

    // Subtle crimson-ink edge wash during gust
    const edgeGrad = ctx.createLinearGradient(0, 0, W, 0);
    edgeGrad.addColorStop(0, rgba(pal.archMain, 0.16 * s));
    edgeGrad.addColorStop(0.5, rgba(pal.archMain, 0.04 * s));
    edgeGrad.addColorStop(1, rgba(pal.inkDark, 0.18 * s));
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, W, H);

    // Sweeping horizontal watercolor & ink gust ribbons
    const count = wind.phase === 'active' ? 28 : 10;
    for (let i = 0; i < count; i++) {
      const speed = 780 + (i % 5) * 190;
      const len = 110 + (i % 4) * 75;
      const sx = W - ((t * speed + i * 213) % (W + len + 180)) + 90;
      const sy = ((i * 89) % (H - 40)) + 20;
      const curl = Math.sin(t * 6 + i) * 12;

      ctx.strokeStyle = i % 3 === 0 ? rgba(pal.archMain, 0.45 * s) : rgba(pal.inkDark, 0.36 * s);
      ctx.lineWidth = i % 4 === 0 ? 2.4 : 1.3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx - len * 0.5, sy + curl, sx - len, sy - curl * 0.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawForegroundAtmosphere(ctx, W, H, camX, motes, pal, t, windStrength) {
    ctx.save();
    // Ambient drifting watercolor dust / starlight petals
    for (const m of motes) {
      const mx = (m.x % (W + 40)) - 20;
      const my = (m.y / WORLD_HEIGHT) * H;
      ctx.fillStyle = rgba(pal.accent, 0.35 + Math.sin(m.phase) * 0.15);
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle non-obstructive dark-ink foreground silhouette corners (Frame 1)
    const fgShift = -(camX * 0.08) % 240;
    ctx.strokeStyle = rgba(pal.inkDark, 0.55);
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    const windBend = windStrength * 24;
    ctx.beginPath();
    ctx.moveTo(18 + fgShift * 0.12, H);
    ctx.quadraticCurveTo(28 - windBend, H - 54, 72 - windBend, H - 38);
    ctx.moveTo(W - 22 + fgShift * 0.12, H);
    ctx.quadraticCurveTo(W - 42 - windBend, H - 58, W - 84 - windBend, H - 40);
    ctx.stroke();

    ctx.restore();
  }
}
