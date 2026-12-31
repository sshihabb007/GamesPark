// Block Buster: Hex & Square — Retina Canvas Renderer, 6 Procedural Skins & Juicy VFX
// Supports Square (10x10) and Pointy-Top Hex (61-cell) boards, tray previews,
// full-stage drag overlay, and live skin swatch previews.

import {
  SQRT3,
  SQUARE_SIZE,
  HEX_RADIUS,
  PALETTE,
  cellKey,
  axialToPixel,
  pixelToAxial,
  cubeRound,
  isValidSquare,
  isValidHex,
  getPiecePixelMetrics,
} from './pieces.js';
import { getBoardTopology, canPlacePieceAt } from './engine.js';

// ==========================================================================
// Geometry Path Helpers (Rounded Square & Smooth Rounded Pointy-Top Hex)
// ==========================================================================
function traceRoundedSquare(ctx, cx, cy, size, radius) {
  const half = size * 0.5;
  const x = cx - half;
  const y = cy - half;
  const r = Math.min(radius, half * 0.48);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + size - r, y);
  ctx.quadraticCurveTo(x + size, y, x + size, y + r);
  ctx.lineTo(x + size, y + size - r);
  ctx.quadraticCurveTo(x + size, y + size, x + size - r, y + size);
  ctx.lineTo(x + r, y + size);
  ctx.quadraticCurveTo(x, y + size, x, y + size - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function getHexVertices(cx, cy, radius) {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    // Pointy-top: angles -90, -30, 30, 90, 150, 210 deg
    const angle = (Math.PI / 180) * (60 * i - 90);
    pts.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]);
  }
  return pts;
}

function traceRoundedHex(ctx, cx, cy, radius, cornerFrac = 0.16) {
  const pts = getHexVertices(cx, cy, radius);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const prev = pts[(i + 5) % 6];
    const curr = pts[i];
    const next = pts[(i + 1) % 6];
    const sx = curr[0] + (prev[0] - curr[0]) * cornerFrac;
    const sy = curr[1] + (prev[1] - curr[1]) * cornerFrac;
    const ex = curr[0] + (next[0] - curr[0]) * cornerFrac;
    const ey = curr[1] + (next[1] - curr[1]) * cornerFrac;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
    ctx.quadraticCurveTo(curr[0], curr[1], ex, ey);
  }
  ctx.closePath();
}

function traceTilePath(ctx, isHex, cx, cy, size, cornerOverride = null) {
  if (isHex) {
    traceRoundedHex(ctx, cx, cy, size, cornerOverride ?? 0.16);
  } else {
    traceRoundedSquare(ctx, cx, cy, size, cornerOverride ?? size * 0.2);
  }
}

// ==========================================================================
// 6 Procedural Block Skins + 2-Stage Frozen Ice Overlay
// ==========================================================================
export function drawStyledTile(ctx, {
  isHex,
  cx,
  cy,
  size, // for square: side length; for hex: outer radius
  colorIndex,
  skinId = 'classic',
  ice = 0,
  alpha = 1,
  time = 0,
  scale = 1,
  highlightPulse = 0,
  highlightColor = null,
}) {
  const pal = PALETTE[colorIndex % PALETTE.length] || PALETTE[0];
  const s = size * scale;
  if (s <= 1) return;

  ctx.save();
  ctx.globalAlpha = alpha;

  const span = isHex ? s : s * 0.5; // half-extent reference

  switch (skinId) {
    // ----------------------------------------------------------------------
    // 1. CLASSIC MATTE — Crisp flat vibrant tile with subtle bevel highlight
    // ----------------------------------------------------------------------
    case 'classic': {
      traceTilePath(ctx, isHex, cx, cy, s);
      ctx.fillStyle = pal.hex;
      ctx.fill();

      // Subtle inner top sheen & bottom depth
      ctx.save();
      traceTilePath(ctx, isHex, cx, cy, s);
      ctx.clip();

      const grad = ctx.createLinearGradient(cx, cy - span, cx, cy + span);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
      grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.04)');
      grad.addColorStop(0.75, 'rgba(0, 0, 0, 0.05)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0.26)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - span * 1.2, cy - span * 1.2, span * 2.4, span * 2.4);

      // Clean top inner highlight rim
      traceTilePath(ctx, isHex, cx, cy + s * 0.03, s * 0.88);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = Math.max(1.2, span * 0.09);
      ctx.stroke();
      ctx.restore();

      traceTilePath(ctx, isHex, cx, cy, s);
      ctx.strokeStyle = pal.dark;
      ctx.lineWidth = Math.max(1, span * 0.065);
      ctx.stroke();
      break;
    }

    // ----------------------------------------------------------------------
    // 2. 3D FACETED GEM — Multi-facet crystal jewel with diagonal gloss
    // ----------------------------------------------------------------------
    case 'gem': {
      if (isHex) {
        const outer = getHexVertices(cx, cy, s);
        const inner = getHexVertices(cx, cy, s * 0.62);
        // 6 radial beveled crystal facets
        const facetShades = [
          pal.light,
          pal.hex,
          pal.dark,
          '#1b1033',
          pal.dark,
          pal.light,
        ];
        const facetAlpha = [0.95, 0.88, 0.92, 0.42, 0.78, 0.92];

        traceRoundedHex(ctx, cx, cy, s, 0.08);
        ctx.fillStyle = pal.dark;
        ctx.fill();

        for (let i = 0; i < 6; i++) {
          const j = (i + 1) % 6;
          ctx.beginPath();
          ctx.moveTo(outer[i][0], outer[i][1]);
          ctx.lineTo(outer[j][0], outer[j][1]);
          ctx.lineTo(inner[j][0], inner[j][1]);
          ctx.lineTo(inner[i][0], inner[i][1]);
          ctx.closePath();
          ctx.fillStyle = i === 3 ? pal.dark : facetShades[i];
          ctx.globalAlpha = alpha * facetAlpha[i];
          ctx.fill();
        }
        ctx.globalAlpha = alpha;

        // Raised inner gem table
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          if (i === 0) ctx.moveTo(inner[i][0], inner[i][1]);
          else ctx.lineTo(inner[i][0], inner[i][1]);
        }
        ctx.closePath();
        const tableGrad = ctx.createLinearGradient(cx - s * 0.5, cy - s * 0.5, cx + s * 0.5, cy + s * 0.5);
        tableGrad.addColorStop(0, pal.light);
        tableGrad.addColorStop(0.5, pal.hex);
        tableGrad.addColorStop(1, pal.dark);
        ctx.fillStyle = tableGrad;
        ctx.fill();
      } else {
        const half = s * 0.5;
        const inset = s * 0.19;
        const x0 = cx - half;
        const y0 = cy - half;
        const x1 = cx + half;
        const y1 = cy + half;
        const ix0 = x0 + inset;
        const iy0 = y0 + inset;
        const ix1 = x1 - inset;
        const iy1 = y1 - inset;

        ctx.save();
        traceRoundedSquare(ctx, cx, cy, s, s * 0.14);
        ctx.clip();

        // Top facet
        ctx.beginPath();
        ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.lineTo(ix1, iy0); ctx.lineTo(ix0, iy0);
        ctx.closePath();
        ctx.fillStyle = pal.light;
        ctx.fill();

        // Left facet
        ctx.beginPath();
        ctx.moveTo(x0, y0); ctx.lineTo(ix0, iy0); ctx.lineTo(ix0, iy1); ctx.lineTo(x0, y1);
        ctx.closePath();
        ctx.fillStyle = pal.hex;
        ctx.fill();

        // Right facet
        ctx.beginPath();
        ctx.moveTo(x1, y0); ctx.lineTo(x1, y1); ctx.lineTo(ix1, iy1); ctx.lineTo(ix1, iy0);
        ctx.closePath();
        ctx.fillStyle = pal.dark;
        ctx.fill();

        // Bottom facet
        ctx.beginPath();
        ctx.moveTo(x0, y1); ctx.lineTo(ix0, iy1); ctx.lineTo(ix1, iy1); ctx.lineTo(x1, y1);
        ctx.closePath();
        ctx.fillStyle = pal.dark;
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fill();

        // Center crystal table
        const tg = ctx.createLinearGradient(ix0, iy0, ix1, iy1);
        tg.addColorStop(0, pal.light);
        tg.addColorStop(0.45, pal.hex);
        tg.addColorStop(1, pal.dark);
        ctx.fillStyle = tg;
        ctx.fillRect(ix0, iy0, ix1 - ix0, iy1 - iy0);

        // Diagonal specular gloss band
        ctx.beginPath();
        ctx.moveTo(x0 + s * 0.08, y0 + s * 0.56);
        ctx.lineTo(x0 + s * 0.56, y0 + s * 0.08);
        ctx.lineTo(x0 + s * 0.74, y0 + s * 0.08);
        ctx.lineTo(x0 + s * 0.08, y0 + s * 0.74);
        ctx.closePath();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.fill();
        ctx.restore();
      }

      // Crisp crystal diagonal glint & star sparkle
      ctx.save();
      traceTilePath(ctx, isHex, cx, cy, s, isHex ? 0.08 : s * 0.14);
      ctx.clip();
      ctx.beginPath();
      ctx.moveTo(cx - span * 0.7, cy - span * 0.15);
      ctx.lineTo(cx - span * 0.05, cy - span * 0.78);
      ctx.lineTo(cx + span * 0.22, cy - span * 0.78);
      ctx.lineTo(cx - span * 0.7, cy + span * 0.14);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.fill();

      // Sparkle dot
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(cx - span * 0.34, cy - span * 0.34, Math.max(1.5, span * 0.11), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      traceTilePath(ctx, isHex, cx, cy, s, isHex ? 0.08 : s * 0.14);
      ctx.strokeStyle = pal.rim;
      ctx.globalAlpha = alpha * 0.65;
      ctx.lineWidth = Math.max(1, span * 0.06);
      ctx.stroke();
      ctx.globalAlpha = alpha;
      break;
    }

    // ----------------------------------------------------------------------
    // 3. NEON WIREFRAME — Hollow glowing neon outline on deep grid backdrop
    // ----------------------------------------------------------------------
    case 'neon': {
      // Dark translucent core
      traceTilePath(ctx, isHex, cx, cy, s * 0.94);
      ctx.fillStyle = '#0e1326';
      ctx.fill();
      ctx.fillStyle = pal.glow;
      ctx.globalAlpha = alpha * 0.18;
      ctx.fill();
      ctx.globalAlpha = alpha;

      // Outer soft neon bloom layers + crisp neon tube
      ctx.save();
      traceTilePath(ctx, isHex, cx, cy, s * 0.9);
      ctx.strokeStyle = pal.hex;
      ctx.globalAlpha = alpha * 0.22;
      ctx.lineWidth = Math.max(5.5, span * 0.44);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.42;
      ctx.lineWidth = Math.max(3.6, span * 0.28);
      ctx.stroke();

      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(2.2, span * 0.17);
      ctx.stroke();

      // Hot inner core filament
      traceTilePath(ctx, isHex, cx, cy, s * 0.9);
      ctx.strokeStyle = pal.rim;
      ctx.lineWidth = Math.max(0.9, span * 0.055);
      ctx.stroke();

      // Inner wireframe echo & center energy node
      traceTilePath(ctx, isHex, cx, cy, s * 0.5);
      ctx.strokeStyle = pal.hex;
      ctx.globalAlpha = alpha * 0.45;
      ctx.lineWidth = Math.max(1, span * 0.05);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = pal.light;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1.6, span * 0.12), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }

    // ----------------------------------------------------------------------
    // 4. GLOSSY CERAMIC — Pillowed smooth enamel tile with dot sheen
    // ----------------------------------------------------------------------
    case 'ceramic': {
      traceTilePath(ctx, isHex, cx, cy, s, isHex ? 0.24 : s * 0.3);
      const rg = ctx.createRadialGradient(
        cx - span * 0.32,
        cy - span * 0.35,
        span * 0.08,
        cx,
        cy,
        span * 1.15,
      );
      rg.addColorStop(0, pal.light);
      rg.addColorStop(0.55, pal.hex);
      rg.addColorStop(1, pal.dark);
      ctx.fillStyle = rg;
      ctx.fill();

      // Soft inner pillow shadow rim
      ctx.save();
      traceTilePath(ctx, isHex, cx, cy, s, isHex ? 0.24 : s * 0.3);
      ctx.clip();
      traceTilePath(ctx, isHex, cx - span * 0.06, cy - span * 0.06, s * 0.96, isHex ? 0.24 : s * 0.28);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.lineWidth = Math.max(2, span * 0.18);
      ctx.stroke();

      // Enamel curved specular gloss pill
      ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
      ctx.beginPath();
      ctx.ellipse(
        cx - span * 0.22,
        cy - span * 0.38,
        span * 0.32,
        span * 0.13,
        -0.38,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      // Secondary ceramic sheen dot
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.beginPath();
      ctx.arc(cx + span * 0.16, cy - span * 0.44, Math.max(1.3, span * 0.085), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      traceTilePath(ctx, isHex, cx, cy, s, isHex ? 0.24 : s * 0.3);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = Math.max(1, span * 0.055);
      ctx.stroke();
      break;
    }

    // ----------------------------------------------------------------------
    // 5. HOLO PRISM — Iridescent diagonal holographic gradient shimmer
    // ----------------------------------------------------------------------
    case 'prism': {
      const nextPal = PALETTE[(colorIndex + 2) % PALETTE.length];
      const thirdPal = PALETTE[(colorIndex + 4) % PALETTE.length];
      const shimmer = 0.5 + 0.5 * Math.sin(time * 2.4 + (cx + cy) * 0.025);

      traceTilePath(ctx, isHex, cx, cy, s, isHex ? 0.14 : s * 0.2);
      const pg = ctx.createLinearGradient(cx - span, cy - span, cx + span, cy + span);
      pg.addColorStop(0, pal.light);
      pg.addColorStop(0.28 + shimmer * 0.14, pal.hex);
      pg.addColorStop(0.65, nextPal.light);
      pg.addColorStop(1, thirdPal.hex);
      ctx.fillStyle = pg;
      ctx.fill();

      // Foil iridescent scan ribbons
      ctx.save();
      traceTilePath(ctx, isHex, cx, cy, s, isHex ? 0.14 : s * 0.2);
      ctx.clip();
      const shift = (shimmer - 0.5) * span * 0.85;
      ctx.beginPath();
      ctx.moveTo(cx - span + shift, cy + span);
      ctx.lineTo(cx + span * 0.2 + shift, cy - span);
      ctx.lineTo(cx + span * 0.52 + shift, cy - span);
      ctx.lineTo(cx - span * 0.68 + shift, cy + span);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx - span * 0.35 + shift, cy + span);
      ctx.lineTo(cx + span * 0.85 + shift, cy - span);
      ctx.lineTo(cx + span * 0.98 + shift, cy - span);
      ctx.lineTo(cx - span * 0.22 + shift, cy + span);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fill();
      ctx.restore();

      // Pearlescent bright rim
      traceTilePath(ctx, isHex, cx, cy, s, isHex ? 0.14 : s * 0.2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = Math.max(1.2, span * 0.08);
      ctx.stroke();
      break;
    }

    // ----------------------------------------------------------------------
    // 6. RETRO ARCADE — Chunky 8-bit beveled pixel blocks
    // ----------------------------------------------------------------------
    case 'pixel': {
      const px = Math.max(2, Math.round(span * 0.22));
      traceTilePath(ctx, isHex, cx, cy, s, isHex ? 0.02 : 2);
      ctx.fillStyle = pal.hex;
      ctx.fill();

      ctx.save();
      traceTilePath(ctx, isHex, cx, cy, s, isHex ? 0.02 : 2);
      ctx.clip();

      if (isHex) {
        // Chunky stepped retro bevel inside hex
        const outer = getHexVertices(cx, cy, s);
        ctx.beginPath();
        ctx.moveTo(outer[4][0], outer[4][1]);
        ctx.lineTo(outer[5][0], outer[5][1]);
        ctx.lineTo(outer[0][0], outer[0][1]);
        ctx.lineTo(outer[1][0], outer[1][1]);
        ctx.strokeStyle = pal.light;
        ctx.lineWidth = px * 1.4;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(outer[1][0], outer[1][1]);
        ctx.lineTo(outer[2][0], outer[2][1]);
        ctx.lineTo(outer[3][0], outer[3][1]);
        ctx.lineTo(outer[4][0], outer[4][1]);
        ctx.strokeStyle = pal.dark;
        ctx.lineWidth = px * 1.4;
        ctx.stroke();

        // Retro inner pixel box
        const box = Math.round(s * 0.62);
        ctx.strokeStyle = 'rgba(0,0,0,0.28)';
        ctx.lineWidth = Math.max(1.5, px * 0.55);
        ctx.strokeRect(Math.round(cx - box * 0.5), Math.round(cy - box * 0.5), box, box);
      } else {
        const half = s * 0.5;
        const x0 = cx - half;
        const y0 = cy - half;
        // Bright top & left pixel ledges
        ctx.fillStyle = pal.light;
        ctx.fillRect(x0, y0, s, px);
        ctx.fillRect(x0, y0, px, s);

        // Dark bottom & right pixel ledges
        ctx.fillStyle = pal.dark;
        ctx.fillRect(x0, y0 + s - px, s, px);
        ctx.fillRect(x0 + s - px, y0, px, s);

        // Inner pixel recess line
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
        ctx.lineWidth = Math.max(1, px * 0.45);
        ctx.strokeRect(x0 + px * 1.55, y0 + px * 1.55, s - px * 3.1, s - px * 3.1);
      }

      // Crisp 8-bit 2x2 white corner gleam pixel
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(
        Math.round(cx - span * 0.54),
        Math.round(cy - span * 0.54),
        Math.max(2, Math.round(px * 0.9)),
        Math.max(2, Math.round(px * 0.9)),
      );
      ctx.restore();

      traceTilePath(ctx, isHex, cx, cy, s, isHex ? 0.02 : 2);
      ctx.strokeStyle = '#0c0f1d';
      ctx.lineWidth = Math.max(1.2, span * 0.07);
      ctx.stroke();
      break;
    }

    default:
      traceTilePath(ctx, isHex, cx, cy, s);
      ctx.fillStyle = pal.hex;
      ctx.fill();
      break;
  }

  // ------------------------------------------------------------------------
  // Frozen Ice Block Overlay (ice === 2 full frost shell, ice === 1 cracked)
  // ------------------------------------------------------------------------
  if (ice > 0) {
    ctx.save();
    traceTilePath(ctx, isHex, cx, cy, s, isHex ? 0.14 : s * 0.2);
    ctx.clip();

    const iceGrad = ctx.createLinearGradient(cx - span, cy - span, cx + span, cy + span);
    if (ice >= 2) {
      iceGrad.addColorStop(0, 'rgba(218, 252, 255, 0.72)');
      iceGrad.addColorStop(0.45, 'rgba(108, 228, 255, 0.54)');
      iceGrad.addColorStop(1, 'rgba(28, 152, 224, 0.62)');
    } else {
      iceGrad.addColorStop(0, 'rgba(202, 248, 255, 0.44)');
      iceGrad.addColorStop(0.55, 'rgba(92, 214, 255, 0.34)');
      iceGrad.addColorStop(1, 'rgba(24, 134, 206, 0.42)');
    }
    ctx.fillStyle = iceGrad;
    ctx.fillRect(cx - span * 1.2, cy - span * 1.2, span * 2.4, span * 2.4);

    // Diagonal crystal frost glare
    ctx.beginPath();
    ctx.moveTo(cx - span * 0.85, cy + span * 0.15);
    ctx.lineTo(cx + span * 0.15, cy - span * 0.85);
    ctx.lineTo(cx + span * 0.45, cy - span * 0.85);
    ctx.lineTo(cx - span * 0.85, cy + span * 0.45);
    ctx.closePath();
    ctx.fillStyle = ice >= 2 ? 'rgba(255, 255, 255, 0.42)' : 'rgba(255, 255, 255, 0.25)';
    ctx.fill();

    if (ice >= 2) {
      // Full Frost Layer: 6-ray crisp ice crystal emblem
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = Math.max(1.3, span * 0.085);
      ctx.lineCap = 'round';
      const arm = span * 0.44;
      for (let i = 0; i < 3; i++) {
        const a = (Math.PI / 3) * i;
        ctx.beginPath();
        ctx.moveTo(cx - Math.cos(a) * arm, cy - Math.sin(a) * arm);
        ctx.lineTo(cx + Math.cos(a) * arm, cy + Math.sin(a) * arm);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1.8, span * 0.12), 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Cracked Frost Layer (ice === 1): sharp jagged fracture lines!
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const drawCracks = (color, width, ox, oy) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        // Main jagged diagonal fracture
        ctx.moveTo(cx - span * 0.72 + ox, cy - span * 0.45 + oy);
        ctx.lineTo(cx - span * 0.18 + ox, cy - span * 0.08 + oy);
        ctx.lineTo(cx + span * 0.12 + ox, cy + span * 0.16 + oy);
        ctx.lineTo(cx + span * 0.68 + ox, cy + span * 0.52 + oy);
        // Branch 1
        ctx.moveTo(cx - span * 0.18 + ox, cy - span * 0.08 + oy);
        ctx.lineTo(cx + span * 0.35 + ox, cy - span * 0.56 + oy);
        // Branch 2
        ctx.moveTo(cx + span * 0.12 + ox, cy + span * 0.16 + oy);
        ctx.lineTo(cx - span * 0.42 + ox, cy + span * 0.62 + oy);
        ctx.stroke();
      };

      drawCracks('rgba(7, 46, 78, 0.78)', Math.max(2.2, span * 0.13), 1, 1);
      drawCracks('rgba(232, 252, 255, 0.95)', Math.max(1.2, span * 0.075), 0, 0);
    }
    ctx.restore();

    // Frost outer ice rim
    traceTilePath(ctx, isHex, cx, cy, s, isHex ? 0.14 : s * 0.2);
    ctx.strokeStyle = ice >= 2 ? '#c4f9ff' : '#7ae8ff';
    ctx.lineWidth = Math.max(1.6, span * 0.11);
    ctx.stroke();
  }

  // ------------------------------------------------------------------------
  // Line-Clear Highlight Preview Pulse
  // ------------------------------------------------------------------------
  if (highlightPulse > 0) {
    ctx.save();
    traceTilePath(ctx, isHex, cx, cy, s);
    ctx.fillStyle = highlightColor || '#ffffff';
    ctx.globalAlpha = alpha * (0.24 + highlightPulse * 0.28);
    ctx.fill();

    ctx.strokeStyle = highlightColor || '#72ecff';
    ctx.globalAlpha = alpha * (0.3 + highlightPulse * 0.26);
    ctx.lineWidth = Math.max(5.5, span * 0.36);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.globalAlpha = alpha * (0.65 + highlightPulse * 0.35);
    ctx.lineWidth = Math.max(2, span * 0.14);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

// ==========================================================================
// Main Board + VFX + Drag Renderer Class
// ==========================================================================
function getTierDpr(maxDpr = 2) {
  const gfx = typeof window !== 'undefined' ? window.GamesParkGraphics : null;
  if (gfx && typeof gfx.getDpr === 'function') {
    return gfx.getDpr(maxDpr);
  }
  return Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, maxDpr);
}

export class BlockBusterRenderer {
  constructor(boardCanvas, dragCanvas) {
    this.boardCanvas = boardCanvas;
    this.boardCtx = boardCanvas.getContext('2d');
    this.dragCanvas = dragCanvas;
    this.dragCtx = dragCanvas.getContext('2d');

    this.boardCssSize = 420;
    this.dragCssW = typeof window !== 'undefined' ? window.innerWidth : 420;
    this.dragCssH = typeof window !== 'undefined' ? window.innerHeight : 720;
    this.dpr = getTierDpr(2);
    this.layout = null;
    this._dragOverlayDirty = false;
    this._traySizes = new WeakMap();

    // Juice / VFX state
    this.time = 0;
    this.particles = [];
    this.shockwaves = [];
    this.popups = [];
    this.cellAnims = new Map(); // key -> { start, duration, type }
    this.shakeTime = 0;
    this.shakeStrength = 0;
  }

  clearVfx() {
    this.particles.length = 0;
    this.shockwaves.length = 0;
    this.popups.length = 0;
    this.cellAnims.clear();
    this.shakeTime = 0;
    this.shakeStrength = 0;
  }

  resizeBoard(cssSize, mode) {
    this.dpr = getTierDpr(2);
    this.boardCssSize = Math.max(240, Math.floor(cssSize));

    this.boardCanvas.style.width = `${this.boardCssSize}px`;
    this.boardCanvas.style.height = `${this.boardCssSize}px`;
    this.boardCanvas.width = Math.round(this.boardCssSize * this.dpr);
    this.boardCanvas.height = Math.round(this.boardCssSize * this.dpr);

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    this.dragCssW = vw;
    this.dragCssH = vh;
    this.dragCanvas.width = Math.round(vw * this.dpr);
    this.dragCanvas.height = Math.round(vh * this.dpr);
    this._dragOverlayDirty = false;
    this._traySizes = new WeakMap();

    this.layout = this.computeLayout(mode, this.boardCssSize);
    return this.layout;
  }

  invalidateTrayMetrics() {
    this._traySizes = new WeakMap();
  }

  clearDragOverlay() {
    if (!this._dragOverlayDirty) return;
    const ctx = this.dragCtx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.dragCssW, this.dragCssH);
    ctx.restore();
    this._dragOverlayDirty = false;
  }

  computeLayout(mode, cssSize) {
    const pad = Math.max(8, Math.floor(cssSize * 0.025));
    if (mode === 'hex') {
      // 9 pointy-top hexes across middle row -> width = 9 * SQRT3 * R
      const radius = (cssSize - pad * 2) / (9 * SQRT3);
      return {
        mode: 'hex',
        cssSize,
        pad,
        boardCx: cssSize * 0.5,
        boardCy: cssSize * 0.5,
        unit: radius, // axial spacing radius
        drawSize: radius * 0.935, // drawn hex outer radius (leaves crisp gap)
      };
    }

    const step = (cssSize - pad * 2) / SQUARE_SIZE;
    const gap = Math.max(3, Math.round(step * 0.1));
    return {
      mode: 'square',
      cssSize,
      pad,
      boardCx: cssSize * 0.5,
      boardCy: cssSize * 0.5,
      unit: step,
      gap,
      drawSize: step - gap,
    };
  }

  coordToCenter(mode, coord, layout = this.layout) {
    const l = layout || this.computeLayout(mode, this.boardCssSize);
    if (mode === 'hex') {
      const { x, y } = axialToPixel(coord[0], coord[1], l.unit);
      return { x: l.boardCx + x, y: l.boardCy + y };
    }
    return {
      x: l.pad + (coord[0] + 0.5) * l.unit,
      y: l.pad + (coord[1] + 0.5) * l.unit,
    };
  }

  // Convert local board canvas coordinates (px, py) to a single board cell (for Bomb targeting)
  pixelToSingleCell(mode, px, py) {
    const l = this.layout;
    if (!l || l.mode !== mode) return null;
    if (mode === 'hex') {
      const { q, r } = pixelToAxial(px - l.boardCx, py - l.boardCy, l.unit);
      const [rq, rr] = cubeRound(q, r);
      return isValidHex(rq, rr) ? [rq, rr] : null;
    }
    const c = Math.floor((px - l.pad) / l.unit);
    const r = Math.floor((py - l.pad) / l.unit);
    return isValidSquare(c, r) ? [c, r] : null;
  }

  // Convert local board canvas coordinates (px, py) of the dragged piece's visual center
  // to the snapped piece origin [ox, oy], with gentle micro-magnetism for tight gaps.
  pixelToPieceOrigin(state, piece, px, py) {
    const l = this.layout;
    if (!l || !piece || l.mode !== state.mode) return null;

    const metrics = getPiecePixelMetrics(state.mode, piece.cells, l.unit);
    const origPx = px - metrics.midX;
    const origPy = py - metrics.midY;

    let nearest;
    let neighbors;
    if (state.mode === 'hex') {
      const { q, r } = pixelToAxial(origPx - l.boardCx, origPy - l.boardCy, l.unit);
      nearest = cubeRound(q, r);
      neighbors = [
        [nearest[0] + 1, nearest[1]],
        [nearest[0], nearest[1] + 1],
        [nearest[0] - 1, nearest[1] + 1],
        [nearest[0] - 1, nearest[1]],
        [nearest[0], nearest[1] - 1],
        [nearest[0] + 1, nearest[1] - 1],
      ];
    } else {
      const fc = (origPx - l.pad) / l.unit - 0.5;
      const fr = (origPy - l.pad) / l.unit - 0.5;
      nearest = [Math.round(fc), Math.round(fr)];
      neighbors = [
        [nearest[0] + 1, nearest[1]],
        [nearest[0] - 1, nearest[1]],
        [nearest[0], nearest[1] + 1],
        [nearest[0], nearest[1] - 1],
      ];
    }

    if (canPlacePieceAt(state, piece, nearest)) {
      return nearest;
    }

    // Gentle magnetic snap within 0.44 cell spacing if nearest is blocked
    const maxSnapDist = l.unit * (state.mode === 'hex' ? 0.72 : 0.46);
    let bestCand = null;
    let bestDist = Infinity;
    for (let i = 0; i < neighbors.length; i++) {
      const cand = neighbors[i];
      if (!canPlacePieceAt(state, piece, cand)) continue;
      const center = this.coordToCenter(state.mode, cand, l);
      const d = Math.hypot(center.x - origPx, center.y - origPy);
      if (d <= maxSnapDist && d < bestDist) {
        bestDist = d;
        bestCand = cand;
      }
    }
    if (bestCand) return bestCand;

    // Return nearest only if at least one cell touches valid board area
    const touchesBoard = piece.cells.some(([a, b]) => {
      const nx = nearest[0] + a;
      const ny = nearest[1] + b;
      return state.mode === 'hex' ? isValidHex(nx, ny) : isValidSquare(nx, ny);
    });
    return touchesBoard ? nearest : null;
  }

  // ========================================================================
  // VFX Spawners
  // ========================================================================
  triggerShake(strength = 8, duration = 0.24) {
    this.shakeStrength = Math.max(this.shakeStrength, strength);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  spawnPlacementPop(keys) {
    for (let i = 0; i < keys.length; i++) {
      this.cellAnims.set(keys[i], {
        start: this.time,
        duration: 0.16,
        type: 'place',
      });
    }
  }

  spawnIceFreeze(mode, spawnedIce) {
    if (!spawnedIce || !spawnedIce.length) return;
    for (const item of spawnedIce) {
      this.cellAnims.set(item.key, {
        start: this.time,
        duration: 0.34,
        type: 'freeze',
      });
      const pt = this.coordToCenter(mode, item.coord);
      this.shockwaves.push({
        x: pt.x,
        y: pt.y,
        r: 4,
        maxR: (this.layout?.unit || 32) * 1.1,
        color: '#88f4ff',
        life: 0,
        duration: 0.34,
      });
      this._emitShards(pt.x, pt.y, '#aef7ff', '#ffffff', 7, 130);
    }
  }

  spawnClearVfx(mode, result) {
    const l = this.layout;
    if (!l) return;

    let sumX = 0;
    let sumY = 0;
    let count = 0;

    // Normal cleared tiles -> angular shattering jewel shards
    for (const item of result.clearedNormal) {
      const pt = this.coordToCenter(mode, item.coord);
      const pal = PALETTE[item.color % PALETTE.length];
      this._emitShards(pt.x, pt.y, pal.hex, pal.light, 6, 220);
      sumX += pt.x;
      sumY += pt.y;
      count++;
    }

    // Cracked Ice (2 -> 1) -> crisp cyan crystal chips + popup
    for (const item of result.crackedIce) {
      const pt = this.coordToCenter(mode, item.coord);
      this.cellAnims.set(item.key, { start: this.time, duration: 0.25, type: 'crack' });
      this._emitShards(pt.x, pt.y, '#9bf5ff', '#ffffff', 9, 210);
      this.shockwaves.push({
        x: pt.x,
        y: pt.y,
        r: 6,
        maxR: l.unit * 1.15,
        color: '#9bf5ff',
        life: 0,
        duration: 0.28,
      });
      sumX += pt.x;
      sumY += pt.y;
      count++;
    }

    // Shattered Ice (1 -> 0) -> explosive diamond frost shatter!
    for (const item of result.shatteredIce) {
      const pt = this.coordToCenter(mode, item.coord);
      this._emitShards(pt.x, pt.y, '#72ecff', '#ffffff', 13, 280);
      this.shockwaves.push({
        x: pt.x,
        y: pt.y,
        r: 8,
        maxR: l.unit * 1.55,
        color: '#c9fbff',
        life: 0,
        duration: 0.36,
      });
      sumX += pt.x;
      sumY += pt.y;
      count++;
    }

    if (count > 0) {
      const mx = sumX / count;
      const my = sumY / count;
      const clampedX = Math.max(66, Math.min(l.cssSize - 66, mx));
      const clampedY = Math.max(54, Math.min(l.cssSize - 44, my));

      this.popups.push({
        x: clampedX,
        y: clampedY,
        text: `+${result.points}`,
        color: result.linesCleared >= 2 ? '#ffd426' : '#ffffff',
        scale: result.linesCleared >= 2 ? 1.24 : 1.06,
        life: 0,
        duration: 0.92,
      });

      if (result.comboCount >= 2) {
        this.popups.push({
          x: clampedX,
          y: Math.max(38, clampedY - 30),
          text: `COMBO ×${result.comboCount}!`,
          color: '#38d97c',
          scale: 1.08,
          life: 0,
          duration: 1.05,
        });
      } else if (result.shatteredIce.length > 0) {
        this.popups.push({
          x: clampedX,
          y: Math.max(38, clampedY - 28),
          text: 'ICE SHATTER!',
          color: '#8cf4ff',
          scale: 0.96,
          life: 0,
          duration: 0.98,
        });
      } else if (result.crackedIce.length > 0) {
        this.popups.push({
          x: clampedX,
          y: Math.max(38, clampedY - 28),
          text: 'ICE CRACK!',
          color: '#b6f8ff',
          scale: 0.92,
          life: 0,
          duration: 0.9,
        });
      }

      if (result.linesCleared >= 2 || result.shatteredIce.length > 0) {
        this.triggerShake(result.linesCleared >= 3 ? 9 : 5, 0.2);
      }
    }
  }

  spawnBombVfx(mode, origin, destroyed, points, label = null) {
    const l = this.layout;
    if (!l || !origin) return;
    const center = this.coordToCenter(mode, origin);

    // Expanding shockwave rings
    this.shockwaves.push({
      x: center.x,
      y: center.y,
      r: 8,
      maxR: l.unit * (mode === 'hex' ? 2.9 : 2.55),
      color: '#ff8b2b',
      life: 0,
      duration: 0.42,
    });
    this.shockwaves.push({
      x: center.x,
      y: center.y,
      r: 4,
      maxR: l.unit * (mode === 'hex' ? 2.2 : 1.9),
      color: '#ffd426',
      life: 0,
      duration: 0.3,
    });

    // Fiery blast sparks from center
    this._emitShards(center.x, center.y, '#ff5268', '#ffd426', 18, 320);

    // Destroyed block shards
    for (const item of destroyed) {
      const pt = this.coordToCenter(mode, item.coord);
      const pal = PALETTE[item.color % PALETTE.length];
      this._emitShards(pt.x, pt.y, item.ice > 0 ? '#8cf4ff' : pal.hex, pal.light, 7, 260);
    }

    const clampedX = Math.max(66, Math.min(l.cssSize - 66, center.x));
    const clampedY = Math.max(54, Math.min(l.cssSize - 44, center.y));

    if (points > 0) {
      this.popups.push({
        x: clampedX,
        y: clampedY,
        text: `+${points}`,
        color: '#ffd426',
        scale: 1.32,
        life: 0,
        duration: 1.0,
      });
    }
    if (label) {
      this.popups.push({
        x: clampedX,
        y: Math.max(36, clampedY - 30),
        text: label,
        color: '#38d97c',
        scale: 1.12,
        life: 0,
        duration: 1.1,
      });
    }

    this.triggerShake(11, 0.28);
  }

  spawnCenterPopup(text, color = '#ffd426') {
    const l = this.layout;
    if (!l) return;
    this.popups.push({
      x: l.cssSize * 0.5,
      y: l.cssSize * 0.46,
      text,
      color,
      scale: 1.24,
      life: 0,
      duration: 1.25,
    });
  }

  _emitShards(x, y, colorA, colorB, count, speedMax) {
    if (this.particles.length > 260) {
      this.particles.splice(0, count);
    }
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 55 + Math.random() * speedMax;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        size: 4 + Math.random() * 6.5,
        sides: Math.random() < 0.55 ? 3 : 4,
        color: Math.random() < 0.65 ? colorA : colorB,
        life: 0,
        duration: 0.42 + Math.random() * 0.34,
      });
    }
  }

  // ========================================================================
  // Frame Update & Main Board Render
  // ========================================================================
  stepVfx(dt) {
    this.time += dt;
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeStrength = 0;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.duration) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += 460 * dt;
      p.vx *= Math.pow(0.95, dt * 60);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life += dt;
      if (sw.life >= sw.duration) {
        this.shockwaves.splice(i, 1);
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life += dt;
      if (pop.life >= pop.duration) {
        this.popups.splice(i, 1);
      }
    }

    for (const [k, anim] of this.cellAnims.entries()) {
      if (this.time - anim.start >= anim.duration) {
        this.cellAnims.delete(k);
      }
    }
  }

  renderBoard(state, {
    skinId = 'classic',
    piecePreview = null, // result of previewPlacement + { piece }
    bombPreview = null,  // result of previewBomb + { origin }
    cursorOrigin = null, // [a, b] active MOBA D-Pad grid cursor cell
  } = {}) {
    const ctx = this.boardCtx;
    const l = this.layout;
    if (!l || l.mode !== state.mode) {
      this.layout = this.computeLayout(state.mode, this.boardCssSize);
    }
    const layout = this.layout;
    const isHex = state.mode === 'hex';
    const topo = getBoardTopology(state.mode);
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 7.5);

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, layout.cssSize, layout.cssSize);

    // Subtle micro-shake on explosions/big combos
    if (this.shakeTime > 0 && this.shakeStrength > 0) {
      const damp = this.shakeTime / 0.28;
      const sx = (Math.random() - 0.5) * 2 * this.shakeStrength * Math.min(1, damp);
      const sy = (Math.random() - 0.5) * 2 * this.shakeStrength * Math.min(1, damp);
      ctx.translate(sx, sy);
    }

    // Board recessed surface backdrop
    ctx.fillStyle = '#151a30';
    traceRoundedSquare(ctx, layout.cssSize * 0.5, layout.cssSize * 0.5, layout.cssSize, 14);
    ctx.fill();

    const clearingKeys = piecePreview && piecePreview.valid ? piecePreview.clearingKeys : null;
    const clearGlowHex = piecePreview && piecePreview.piece
      ? PALETTE[piecePreview.piece.color % PALETTE.length].hex
      : '#2bb8ff';

    const blastKeySet = new Set();
    if (bombPreview && bombPreview.blastCoords) {
      for (const [a, b] of bombPreview.blastCoords) {
        blastKeySet.add(cellKey(a, b));
      }
    }

    // 1. Empty Cell Slots Grid Backdrop
    for (let i = 0; i < topo.coords.length; i++) {
      const coord = topo.coords[i];
      const key = topo.keys[i];
      const pt = this.coordToCenter(state.mode, coord, layout);

      traceTilePath(ctx, isHex, pt.x, pt.y, layout.drawSize);
      ctx.fillStyle = '#14182c';
      ctx.fill();
      ctx.strokeStyle = '#343c63';
      ctx.lineWidth = isHex ? 1.45 : 1.35;
      ctx.stroke();

      // Subtle blast radius highlight on empty cells under Bomb preview
      if (blastKeySet.has(key) && state.board[key] == null) {
        ctx.save();
        traceTilePath(ctx, isHex, pt.x, pt.y, layout.drawSize * 0.94);
        ctx.fillStyle = `rgba(255, 82, 104, ${0.14 + pulse * 0.14})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 139, 43, ${0.55 + pulse * 0.35})`;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 2. Occupied Board Tiles (with skin, ice, pop animations & line-clear preview highlight)
    for (let i = 0; i < topo.coords.length; i++) {
      const key = topo.keys[i];
      const tile = state.board[key];
      if (!tile) continue;

      const coord = topo.coords[i];
      const pt = this.coordToCenter(state.mode, coord, layout);

      let tileScale = 1;
      const anim = this.cellAnims.get(key);
      if (anim) {
        const u = Math.min(1, (this.time - anim.start) / anim.duration);
        if (anim.type === 'place') {
          // Elastic bounce 0.72 -> 1.07 -> 1.0
          tileScale = u < 0.6
            ? 0.72 + (u / 0.6) * 0.35
            : 1.07 - ((u - 0.6) / 0.4) * 0.07;
        } else if (anim.type === 'freeze') {
          tileScale = 0.6 + Math.sin(u * Math.PI * 0.5) * 0.4;
        } else if (anim.type === 'crack') {
          tileScale = 1 + Math.sin(u * Math.PI * 2) * 0.08;
        }
      }

      const willClear = clearingKeys ? clearingKeys.has(key) : false;
      const willBlast = blastKeySet.has(key);

      drawStyledTile(ctx, {
        isHex,
        cx: pt.x,
        cy: pt.y,
        size: layout.drawSize,
        colorIndex: tile.color,
        skinId,
        ice: tile.ice,
        time: this.time,
        scale: tileScale,
        highlightPulse: willClear ? pulse : 0,
        highlightColor: clearGlowHex,
      });

      if (willBlast) {
        ctx.save();
        if (window.GamesParkGraphics && typeof window.GamesParkGraphics.drawGlow === 'function') {
          window.GamesParkGraphics.drawGlow(ctx, pt.x, pt.y, layout.drawSize * 0.78, '#ff5268', 0.24 + pulse * 0.16);
        }
        traceTilePath(ctx, isHex, pt.x, pt.y, layout.drawSize * 1.01);
        ctx.fillStyle = `rgba(255, 62, 88, ${0.28 + pulse * 0.24})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 82, 104, ${0.42 + pulse * 0.25})`;
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.strokeStyle = '#ffd426';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. Piece Ghost Preview (when dragging or hovering with selected piece)
    if (piecePreview && piecePreview.piece && piecePreview.coords.length > 0) {
      if (piecePreview.valid) {
        for (let i = 0; i < piecePreview.coords.length; i++) {
          const coord = piecePreview.coords[i];
          const pt = this.coordToCenter(state.mode, coord, layout);
          drawStyledTile(ctx, {
            isHex,
            cx: pt.x,
            cy: pt.y,
            size: layout.drawSize,
            colorIndex: piecePreview.piece.color,
            skinId,
            alpha: 0.42 + pulse * 0.14,
            time: this.time,
            scale: 0.96,
            highlightPulse: clearingKeys && clearingKeys.size > 0 ? pulse * 0.7 : 0,
            highlightColor: clearGlowHex,
          });
        }
      } else {
        // Subtle invalid footprint feedback for in-bounds cells
        ctx.save();
        for (let i = 0; i < piecePreview.coords.length; i++) {
          const [a, b] = piecePreview.coords[i];
          const inBounds = isHex ? isValidHex(a, b) : isValidSquare(a, b);
          if (!inBounds) continue;
          const pt = this.coordToCenter(state.mode, [a, b], layout);
          traceTilePath(ctx, isHex, pt.x, pt.y, layout.drawSize * 0.94);
          ctx.fillStyle = 'rgba(255, 82, 104, 0.22)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 82, 104, 0.65)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 4. Bomb Center Target Crosshair Ring
    if (bombPreview && bombPreview.origin && bombPreview.onBoard) {
      const center = this.coordToCenter(state.mode, bombPreview.origin, layout);
      const ringR = layout.unit * (isHex ? 2.15 : 1.75);
      ctx.save();
      ctx.strokeStyle = bombPreview.valid
        ? `rgba(255, 212, 38, ${0.62 + pulse * 0.34})`
        : 'rgba(255, 120, 140, 0.42)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(center.x, center.y, ringR, this.time * 1.6, this.time * 1.6 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Target reticle center
      ctx.fillStyle = bombPreview.valid ? '#ffd426' : '#ff6b7e';
      ctx.beginPath();
      ctx.arc(center.x, center.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4b. MOBA 4-Way D-Pad Glowing Grid Cursor Highlight
    if (cursorOrigin) {
      const [ca, cb] = cursorOrigin;
      const onBoard = isHex ? isValidHex(ca, cb) : isValidSquare(ca, cb);
      if (onBoard) {
        const pt = this.coordToCenter(state.mode, cursorOrigin, layout);
        const validFocus = state.bombArmed
          ? Boolean(bombPreview && bombPreview.valid)
          : Boolean(piecePreview && piecePreview.valid);
        const accent = validFocus ? '#4ef2ff' : '#ffd426';
        ctx.save();
        if (window.GamesParkGraphics && typeof window.GamesParkGraphics.drawGlow === 'function') {
          window.GamesParkGraphics.drawGlow(ctx, pt.x, pt.y, layout.drawSize * 0.92, accent, 0.28 + pulse * 0.2);
        }
        traceTilePath(ctx, isHex, pt.x, pt.y, layout.drawSize * (1.03 + pulse * 0.03));
        ctx.strokeStyle = validFocus
          ? `rgba(78, 242, 255, ${0.42 + pulse * 0.25})`
          : `rgba(255, 212, 38, ${0.42 + pulse * 0.25})`;
        ctx.lineWidth = 6;
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(3, layout.drawSize * 0.11), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 5. Expanding Shockwave Rings
    for (let i = 0; i < this.shockwaves.length; i++) {
      const sw = this.shockwaves[i];
      const u = sw.life / sw.duration;
      const ease = 1 - Math.pow(1 - u, 3);
      const radius = sw.r + (sw.maxR - sw.r) * ease;
      ctx.save();
      ctx.globalAlpha = (1 - u) * 0.85;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(1.5, (1 - u) * 6);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Angular Shattering Shard Particles
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const u = p.life / p.duration;
      const alpha = Math.max(0, 1 - Math.pow(u, 1.5));
      const sz = p.size * (1 - u * 0.45);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      if (p.sides === 3) {
        ctx.moveTo(0, -sz);
        ctx.lineTo(sz * 0.9, sz * 0.72);
        ctx.lineTo(-sz * 0.85, sz * 0.52);
      } else {
        ctx.moveTo(-sz * 0.75, -sz * 0.55);
        ctx.lineTo(sz * 0.65, -sz * 0.75);
        ctx.lineTo(sz * 0.8, sz * 0.5);
        ctx.lineTo(-sz * 0.5, sz * 0.7);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 7. Floating Score & Combo Popups
    for (let i = 0; i < this.popups.length; i++) {
      const pop = this.popups[i];
      const u = pop.life / pop.duration;
      const rise = Math.pow(u, 0.7) * 52;
      const alpha = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
      const bounce = u < 0.16 ? 0.65 + (u / 0.16) * 0.48 : (u < 0.3 ? 1.13 - ((u - 0.16) / 0.14) * 0.13 : 1);
      const fontSize = Math.round(23 * pop.scale * bounce);

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = `900 ${fontSize}px "Inter", "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(11, 14, 28, 0.92)';
      ctx.strokeText(pop.text, pop.x, pop.y - rise);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y - rise);
      ctx.restore();
    }

    ctx.restore();
  }

  // ========================================================================
  // 3-Piece Tray Canvas Renderer
  // ========================================================================
  renderTraySlot(canvas, piece, skinId, isUnfit = false, forceMeasure = false) {
    let cached = this._traySizes.get(canvas);
    if (forceMeasure || !cached) {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        cached = {
          w: Math.max(60, Math.round(rect.width)),
          h: Math.max(60, Math.round(rect.height)),
        };
        this._traySizes.set(canvas, cached);
      }
    }
    const w = cached ? cached.w : 60;
    const h = cached ? cached.h : 60;
    const dpr = this.dpr;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    if (!piece) {
      ctx.restore();
      return;
    }

    const isHex = piece.mode === 'hex';
    const baseMetrics = getPiecePixelMetrics(piece.mode, piece.cells, 1);
    const pad = 12;
    const maxUnit = isHex ? 16.5 : 23;
    const fitX = (w - pad * 2) / Math.max(0.01, baseMetrics.width);
    const fitY = (h - pad * 2) / Math.max(0.01, baseMetrics.height);
    const unit = Math.min(maxUnit, fitX, fitY);
    const drawSize = isHex ? unit * 0.92 : unit * 0.88;
    const metrics = getPiecePixelMetrics(piece.mode, piece.cells, unit);

    const offsetX = w * 0.5 - metrics.midX;
    const offsetY = h * 0.5 - metrics.midY;

    for (let i = 0; i < piece.cells.length; i++) {
      const [a, b] = piece.cells[i];
      let cx;
      let cy;
      if (isHex) {
        const pt = axialToPixel(a, b, unit);
        cx = offsetX + pt.x;
        cy = offsetY + pt.y;
      } else {
        cx = offsetX + a * unit;
        cy = offsetY + b * unit;
      }
      drawStyledTile(ctx, {
        isHex,
        cx,
        cy,
        size: drawSize,
        colorIndex: piece.color,
        skinId,
        alpha: isUnfit ? 0.5 : 1,
        time: this.time,
      });
    }

    ctx.restore();
  }

  // ========================================================================
  // Full-Viewport Floating Drag Overlay Renderer (Piece or Bomb)
  // ========================================================================
  renderDragOverlay(dragState, skinId) {
    if (!dragState || !dragState.active) {
      this.clearDragOverlay();
      return;
    }

    const ctx = this.dragCtx;
    this._dragOverlayDirty = true;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.dragCssW, this.dragCssH);

    if (dragState.kind === 'piece' && dragState.piece && this.layout) {
      const piece = dragState.piece;
      const isHex = piece.mode === 'hex';
      const unit = this.layout.unit;
      const drawSize = this.layout.drawSize;
      const metrics = getPiecePixelMetrics(piece.mode, piece.cells, unit);
      const offsetX = dragState.visualX - metrics.midX;
      const offsetY = dragState.visualY - metrics.midY;

      ctx.save();
      ctx.fillStyle = 'rgba(4, 7, 18, 0.28)';
      for (let i = 0; i < piece.cells.length; i++) {
        const [a, b] = piece.cells[i];
        let cx;
        let cy;
        if (isHex) {
          const pt = axialToPixel(a, b, unit);
          cx = offsetX + pt.x;
          cy = offsetY + pt.y;
        } else {
          cx = offsetX + a * unit;
          cy = offsetY + b * unit;
        }
        traceTilePath(ctx, isHex, cx, cy + 10, drawSize * 1.04);
        ctx.fill();
      }
      ctx.restore();

      for (let i = 0; i < piece.cells.length; i++) {
        const [a, b] = piece.cells[i];
        let cx;
        let cy;
        if (isHex) {
          const pt = axialToPixel(a, b, unit);
          cx = offsetX + pt.x;
          cy = offsetY + pt.y;
        } else {
          cx = offsetX + a * unit;
          cy = offsetY + b * unit;
        }
        drawStyledTile(ctx, {
          isHex,
          cx,
          cy,
          size: drawSize,
          colorIndex: piece.color,
          skinId,
          alpha: 0.96,
          time: this.time,
          scale: 1.02,
        });
      }
    } else if (dragState.kind === 'bomb') {
      const x = dragState.visualX;
      const y = dragState.visualY;
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 12);

      ctx.save();
      if (window.GamesParkGraphics && typeof window.GamesParkGraphics.drawGlow === 'function') {
        window.GamesParkGraphics.drawGlow(ctx, x, y, 36, '#ff5268', 0.56);
      } else {
        ctx.fillStyle = 'rgba(255, 82, 104, 0.28)';
        ctx.beginPath();
        ctx.arc(x, y, 28, 0, Math.PI * 2);
        ctx.fill();
      }

      const bg = ctx.createRadialGradient(x - 6, y - 6, 3, x, y, 22);
      bg.addColorStop(0, '#5a2e9c');
      bg.addColorStop(0.7, '#221340');
      bg.addColorStop(1, '#120826');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(x, y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d4b2ff';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.strokeStyle = '#ffd426';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + 12, y - 14);
      ctx.quadraticCurveTo(x + 20, y - 24, x + 26, y - 22);
      ctx.stroke();

      ctx.fillStyle = '#ff5268';
      ctx.beginPath();
      ctx.arc(x + 26, y - 22, 5.5 + pulse * 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5b8';
      ctx.beginPath();
      ctx.arc(x + 26, y - 22, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }
}

export function renderSkinSwatch(canvas, skinId, mode = 'square', time = 0) {
  const dpr = getTierDpr(2);
  const w = 148;
  const h = 74;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  // Dark showcase background
  ctx.fillStyle = '#11152a';
  ctx.fillRect(0, 0, w, h);

  if (mode === 'hex') {
    const r = 15.5;
    const coords = [
      { q: -1, r: 0, c: 0 },
      { q: 0, r: 0, c: 4 },
      { q: 1, r: 0, c: 2 },
      { q: 0, r: -1, c: 5 },
      { q: -1, r: 1, c: 3 },
      { q: 1, r: -1, c: 1 },
    ];
    for (const item of coords) {
      const pt = axialToPixel(item.q, item.r, r);
      drawStyledTile(ctx, {
        isHex: true,
        cx: w * 0.5 + pt.x,
        cy: h * 0.5 + pt.y,
        size: r * 0.91,
        colorIndex: item.c,
        skinId,
        time,
      });
    }
  } else {
    const step = 28;
    const drawSize = 24;
    const startX = w * 0.5 - step * 1.5;
    const startY = h * 0.5 - step * 0.5;
    const layout = [
      [0, 0, 0], [1, 0, 1], [2, 0, 2], [3, 0, 3],
      [0, 1, 4], [1, 1, 5], [2, 1, 0], [3, 1, 4],
    ];
    for (const [col, row, colorIdx] of layout) {
      drawStyledTile(ctx, {
        isHex: false,
        cx: startX + col * step,
        cy: startY + row * step,
        size: drawSize,
        colorIndex: colorIdx,
        skinId,
        time,
      });
    }
  }

  ctx.restore();
}
