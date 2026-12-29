// Neon Rage 4 — Hand-Drawn Cel-Shaded Neon-Noir 2.5D Belt-Scroller Renderer
// Renders parallax neon skyline, storefronts, checkered awnings, glowing neon signs,
// cracked wet asphalt reflections, depth-sorted cel-shaded characters, and comic VFX.

import { LANE_MIN, LANE_MAX, WORLD_LENGTH } from './engine.js';

const INK = '#090514';

// Deterministic storefront facade blocks across the 3 zones
const STOREFRONTS = [
  { x: -40, w: 230, style: 'tenement', wall: '#241446', trim: '#ff2a9d', sign: 'BAR', signColor: '#ff2a9d', arrow: 'down' },
  { x: 190, w: 300, style: 'arcade', wall: '#1f1242', trim: '#00f0ff', sign: 'ARCADE', signColor: '#00f0ff', arrow: 'right', awning: ['#ff2a9d', '#fff3dc'] },
  { x: 490, w: 250, style: 'stoop', wall: '#2a154b', trim: '#ffd426', sign: 'OPEN', signColor: '#ff2a9d', arrow: 'down', graffiti: 'RAGE' },
  { x: 740, w: 280, style: 'shop', wall: '#1d103c', trim: '#00f0ff', sign: 'RAMEN', signColor: '#ffd426', arrow: 'right', awning: ['#00d9ff', '#1b1038'] },
  { x: 1020, w: 240, style: 'tenement', wall: '#26134a', trim: '#9c4dff', sign: 'HOTEL', signColor: '#ff2a9d', arrow: 'down', graffiti: 'SO4' },
  { x: 1260, w: 340, style: 'club', wall: '#1c0c3d', trim: '#ff2a9d', sign: 'PULSE CLUB', signColor: '#ff2a9d', arrow: 'right', awning: ['#ff2a9d', '#180a33'] },
  { x: 1600, w: 260, style: 'subway', wall: '#17153d', trim: '#00f0ff', sign: 'METRO', signColor: '#00f0ff', arrow: 'down', graffiti: 'VOLT' },
  { x: 1860, w: 300, style: 'arcade', wall: '#231146', trim: '#ffd426', sign: 'LOUNGE', signColor: '#ffd426', arrow: 'right', awning: ['#ffd426', '#21103f'] },
  { x: 2160, w: 250, style: 'stoop', wall: '#241248', trim: '#ff2a9d', sign: 'EXIT', signColor: '#00f0ff', arrow: 'right', graffiti: 'PUNK' },
  { x: 2410, w: 340, style: 'warehouse', wall: '#1d1238', trim: '#ffd426', sign: 'SECTOR 4', signColor: '#ffd426', arrow: 'right' },
  { x: 2750, w: 420, style: 'syndicate', wall: '#1a0a36', trim: '#ff2a9d', sign: 'SYNDICATE', signColor: '#ff2a9d', arrow: 'down' },
  { x: 3170, w: 460, style: 'warehouse', wall: '#1d103b', trim: '#00f0ff', sign: 'HIGH VOLT', signColor: '#00f0ff', arrow: 'left' },
];

const SKYLINE_TOWERS = [
  { x: 40, w: 86, h: 195, glow: '#ff2a9d' },
  { x: 140, w: 112, h: 245, glow: '#00f0ff' },
  { x: 270, w: 78, h: 170, glow: '#ffd426' },
  { x: 365, w: 128, h: 270, glow: '#ff2a9d' },
  { x: 515, w: 94, h: 215, glow: '#00f0ff' },
  { x: 630, w: 136, h: 295, glow: '#9c4dff' },
  { x: 785, w: 88, h: 190, glow: '#ff2a9d' },
  { x: 895, w: 120, h: 260, glow: '#00f0ff' },
  { x: 1035, w: 96, h: 225, glow: '#ffd426' },
  { x: 1150, w: 134, h: 280, glow: '#ff2a9d' },
  { x: 1300, w: 92, h: 210, glow: '#00f0ff' },
  { x: 1410, w: 140, h: 300, glow: '#ff2a9d' },
];

export class NeonRageRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.cssW = 960;
    this.cssH = 540;
    this.dpr = 1;
    this.scale = 1;
    this.viewW = 960;
    this.viewH = 540;
    this.offsetY = 0;
    this.vignetteGrad = null;
    this.vignetteW = 0;
    this.vignetteH = 0;
  }

  resize(w, h) {
    this.cssW = Math.max(320, Math.floor(w || window.innerWidth));
    this.cssH = Math.max(240, Math.floor(h || window.innerHeight));
    const gfx = typeof window !== 'undefined' ? window.GamesParkGraphics : null;
    this.dpr = gfx && typeof gfx.getDpr === 'function'
      ? gfx.getDpr(2)
      : Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
    this.vignetteGrad = null;

    const insets = window.GamesParkLandscape && typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
      ? window.GamesParkLandscape.getSafePlayInsets()
      : { top: 0, bottom: 0, left: 0, right: 0 };

    if (this.cssW >= this.cssH) {
      // Landscape: anchor 540 logical height cleanly
      this.scale = this.cssH / 540;
      this.viewW = this.cssW / this.scale;
      this.viewH = 540;
      this.offsetY = insets.bottom > 0 ? -Math.round((insets.bottom * 0.72) / this.scale) : 0;
    } else {
      // Portrait: frame 620 logical width and show seamless sky above + wet neon asphalt below
      this.scale = this.cssW / 620;
      this.viewW = 620;
      this.viewH = this.cssH / this.scale;
      this.offsetY = Math.max(20, (this.viewH - 540) * 0.40);
    }
  }

  render(S) {
    const ctx = this.ctx;
    S.viewWidth = this.viewW;
    const insets = window.GamesParkLandscape && typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
      ? window.GamesParkLandscape.getSafePlayInsets()
      : { top: 0, bottom: 0, left: 0, right: 0 };
    if (this.cssW >= this.cssH) {
      this.offsetY = insets.bottom > 0 ? -Math.round((insets.bottom * 0.72) / this.scale) : 0;
    }
    const leftLeadWorld = insets.left > 0 ? Math.round(((insets.left + 20) / this.scale) * 0.45) : 0;

    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // Subtle camera screen shake
    let shakeX = 0;
    let shakeY = 0;
    if (S.shakeTime > 0 && S.shakeMag > 0) {
      shakeX = (Math.sin(S.elapsedSec * 97) + Math.cos(S.elapsedSec * 143)) * S.shakeMag * 0.5;
      shakeY = (Math.cos(S.elapsedSec * 113) - Math.sin(S.elapsedSec * 83)) * S.shakeMag * 0.45;
    }

    ctx.scale(this.scale, this.scale);
    ctx.translate(shakeX, this.offsetY + shakeY);

    const camX = S.camX - (leftLeadWorld > 0 ? leftLeadWorld * Math.max(0, 1 - Math.max(0, S.camX) / 260) : 0);
    const t = S.elapsedSec;

    // 1. Deep Neon-Noir Sky & Distant Skyline (Parallax)
    this.drawSkyAndSkyline(ctx, camX, t);

    // 2. Main Alley Storefronts, Brick Stoops, Checkered Awnings & Glowing Neon Signs
    this.drawStorefronts(ctx, camX, t);

    // 3. Sidewalk Curb, Cracked Wet Asphalt & Smeared Neon Reflections
    this.drawStreetAndReflections(ctx, camX, t);

    // 4. Ground Shockwaves (behind characters)
    this.drawShockwaves(ctx, S, camX);

    // 5. Afterimages (Cherry Dash Knee trail)
    this.drawAfterimages(ctx, S, camX);

    // 6. Depth-Sorted Entities (Props, Pickups, Enemies, Hero)
    const renderList = [];
    for (const prop of S.props) {
      if (!prop.broken) renderList.push({ y: prop.y, kind: 'prop', obj: prop });
    }
    for (const pk of S.pickups) {
      renderList.push({ y: pk.y, kind: 'pickup', obj: pk });
    }
    for (const en of S.enemies) {
      renderList.push({ y: en.y, kind: 'enemy', obj: en });
    }
    renderList.push({ y: S.player.y, kind: 'player', obj: S.player });
    renderList.sort((a, b) => a.y - b.y);

    for (const item of renderList) {
      if (item.kind === 'prop') this.drawProp(ctx, item.obj, camX, t);
      else if (item.kind === 'pickup') this.drawPickup(ctx, item.obj, camX, t);
      else if (item.kind === 'enemy') this.drawEnemy(ctx, item.obj, camX, t);
      else this.drawHero(ctx, item.obj, camX, t);
    }

    // 7. Crackling Electric Lightning Bolts, Comic Starbursts, Particles & Floating Callouts
    this.drawLightningArcs(ctx, S, camX);
    this.drawParticles(ctx, S, camX);
    this.drawStarbursts(ctx, S, camX);
    this.drawFloatingTexts(ctx, S, camX);

    // 8. Foreground Parallax Street Barriers & Overhead Silhouette Cables
    this.drawForegroundParallax(ctx, camX);

    // 9. Screen Flash & Subtle Neon-Noir Vignette
    ctx.restore();
    this.drawPostOverlay(ctx, S);
  }

  drawSkyAndSkyline(ctx, camX, t) {
    const topY = -this.offsetY - 40;
    const skyH = 330 - topY;
    const skyGrad = ctx.createLinearGradient(0, topY, 0, 290);
    skyGrad.addColorStop(0, '#070414');
    skyGrad.addColorStop(0.55, '#190b36');
    skyGrad.addColorStop(1, '#37145e');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-40, topY, this.viewW + 80, skyH);

    // Magenta/cyan atmospheric neon city glow at horizon
    const glowGrad = ctx.createRadialGradient(
      this.viewW * 0.55,
      215,
      24,
      this.viewW * 0.55,
      215,
      this.viewW * 0.65
    );
    glowGrad.addColorStop(0, 'rgba(255, 42, 157, 0.28)');
    glowGrad.addColorStop(0.5, 'rgba(0, 240, 255, 0.12)');
    glowGrad.addColorStop(1, 'rgba(11, 6, 26, 0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(-40, topY, this.viewW + 80, skyH);

    // Subtle moon / neon haze halo in high sky
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = '#d5b8ff';
    ctx.beginPath();
    ctx.arc(this.viewW * 0.78 - camX * 0.04, 52, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Parallax Distant Towers (0.22x)
    const span = 1560;
    const px = -(camX * 0.22) % span;
    for (let rep = -1; rep <= 1; rep++) {
      for (const b of SKYLINE_TOWERS) {
        const bx = b.x + px + rep * span;
        if (bx + b.w < -60 || bx > this.viewW + 60) continue;
        const by = 278 - b.h;
        ctx.fillStyle = '#140a2c';
        ctx.fillRect(bx, by, b.w, b.h);
        ctx.strokeStyle = '#2d1659';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx, by, b.w, b.h);

        // Rooftop neon antenna / strip
        ctx.fillStyle = b.glow;
        ctx.globalAlpha = 0.65 + Math.sin(t * 2.5 + b.x) * 0.18;
        ctx.fillRect(bx + 6, by + 5, b.w - 12, 4);
        ctx.globalAlpha = 1;

        // Tiny lit window rows
        ctx.fillStyle = 'rgba(255, 224, 140, 0.28)';
        for (let wy = by + 18; wy < 235; wy += 16) {
          for (let wx = bx + 10; wx < bx + b.w - 14; wx += 14) {
            if (((wx * 7 + wy * 13) % 5) !== 0) {
              ctx.fillRect(wx, wy, 7, 6);
            }
          }
        }
      }
    }
  }

  drawStorefronts(ctx, camX, t) {
    for (const sf of STOREFRONTS) {
      const sx = sf.x - camX;
      if (sx + sf.w < -80 || sx > this.viewW + 80) continue;

      const topY = 18;
      const baseY = 294;
      const h = baseY - topY;

      // Building main facade wall
      ctx.fillStyle = sf.wall;
      ctx.fillRect(sx, topY, sf.w, h);

      // Subtle brick course horizontal accents & deep indigo shadows
      ctx.fillStyle = 'rgba(7, 3, 18, 0.34)';
      ctx.fillRect(sx, topY, 16, h);
      ctx.fillRect(sx + sf.w - 14, topY, 14, h);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
      for (let by = topY + 18; by < baseY - 22; by += 18) {
        ctx.fillRect(sx + 8, by, sf.w - 16, 2);
      }

      // Roof cornice & comic ink outline
      ctx.fillStyle = '#120826';
      ctx.fillRect(sx - 4, topY - 8, sf.w + 8, 16);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.strokeRect(sx, topY, sf.w, h);
      ctx.strokeRect(sx - 4, topY - 8, sf.w + 8, 16);

      // Upper windows (some lit violet/amber, some boarded up with planks!)
      const winCount = Math.max(2, Math.floor((sf.w - 30) / 76));
      const winGap = (sf.w - 36) / winCount;
      for (let i = 0; i < winCount; i++) {
        const wx = sx + 22 + i * winGap;
        const wy = topY + 34;
        const ww = 42;
        const wh = 56;
        const isBoarded = (sf.x + i * 31) % 3 === 0;
        const isLit = !isBoarded && (sf.x + i * 17) % 2 === 0;

        ctx.fillStyle = isLit ? '#49257a' : '#0e0720';
        ctx.fillRect(wx, wy, ww, wh);
        if (isLit) {
          ctx.fillStyle = 'rgba(255, 210, 120, 0.25)';
          ctx.fillRect(wx + 4, wy + 6, ww - 8, wh - 12);
        }
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(wx, wy, ww, wh);

        // Window sill
        ctx.fillStyle = '#381e66';
        ctx.fillRect(wx - 4, wy + wh, ww + 8, 7);
        ctx.strokeRect(wx - 4, wy + wh, ww + 8, 7);

        // Boarded wooden planks
        if (isBoarded) {
          ctx.save();
          ctx.fillStyle = '#6c422c';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.translate(wx + ww * 0.5, wy + wh * 0.5);
          ctx.rotate(-0.26);
          ctx.fillRect(-26, -6, 52, 11);
          ctx.strokeRect(-26, -6, 52, 11);
          ctx.rotate(0.55);
          ctx.fillRect(-26, -6, 52, 11);
          ctx.strokeRect(-26, -6, 52, 11);
          ctx.restore();
        }
      }

      // Ground-floor architectural variation
      if (sf.style === 'arcade' || sf.style === 'shop' || sf.style === 'club') {
        // Glowing storefront display window + neon marquee frame
        const gw = sf.w - 42;
        const gx = sx + 21;
        const gy = 178;
        const gh = 114;

        const winGrad = ctx.createLinearGradient(gx, gy, gx, gy + gh);
        winGrad.addColorStop(0, sf.style === 'club' ? '#4a0d59' : '#1b2c63');
        winGrad.addColorStop(1, '#100824');
        ctx.fillStyle = winGrad;
        ctx.fillRect(gx, gy, gw, gh);

        // Diagonal glass specular highlights
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.beginPath();
        ctx.moveTo(gx + 16, gy);
        ctx.lineTo(gx + 54, gy);
        ctx.lineTo(gx + 18, gy + gh);
        ctx.lineTo(gx, gy + gh);
        ctx.closePath();
        ctx.fill();

        // Neon marquee border around window
        ctx.strokeStyle = sf.trim;
        ctx.lineWidth = 3;
        ctx.strokeRect(gx + 3, gy + 3, gw - 6, gh - 6);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.strokeRect(gx, gy, gw, gh);

        // Storefront doorway on right side
        ctx.fillStyle = '#130829';
        ctx.fillRect(gx + gw - 58, gy + 18, 46, gh - 18);
        ctx.strokeStyle = INK;
        ctx.strokeRect(gx + gw - 58, gy + 18, 46, gh - 18);
        ctx.fillStyle = sf.signColor;
        ctx.globalAlpha = 0.45;
        ctx.fillRect(gx + gw - 50, gy + 28, 30, 34);
        ctx.globalAlpha = 1;

        // Checkered storefront awning!
        if (sf.awning) {
          this.drawCheckeredAwning(ctx, sx + 12, 152, sf.w - 24, 34, sf.awning[0], sf.awning[1]);
        }
      } else if (sf.style === 'stoop' || sf.style === 'tenement') {
        // Recessed doorway + Brick stoop & metal handrails
        const dx = sx + sf.w * 0.5 - 32;
        ctx.fillStyle = '#100722';
        ctx.fillRect(dx, 174, 64, 96);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.strokeRect(dx, 174, 64, 96);

        // Brick steps
        for (let s = 0; s < 3; s++) {
          ctx.fillStyle = s % 2 === 0 ? '#4d2658' : '#3a1b47';
          ctx.fillRect(dx - 14 - s * 4, 266 + s * 9, 92 + s * 8, 10);
          ctx.strokeRect(dx - 14 - s * 4, 266 + s * 9, 92 + s * 8, 10);
        }
        // Iron handrails
        ctx.strokeStyle = '#090514';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(dx - 14, 232);
        ctx.lineTo(dx - 24, 290);
        ctx.moveTo(dx + 78, 232);
        ctx.lineTo(dx + 88, 290);
        ctx.stroke();

        // Fire escape balcony & diagonal ladder
        ctx.strokeStyle = '#0c061a';
        ctx.lineWidth = 3;
        ctx.strokeRect(sx + 16, 106, sf.w - 32, 24);
        ctx.beginPath();
        for (let rx = sx + 28; rx < sx + sf.w - 20; rx += 16) {
          ctx.moveTo(rx, 106);
          ctx.lineTo(rx, 130);
        }
        ctx.moveTo(sx + sf.w - 64, 130);
        ctx.lineTo(sx + 48, 200);
        ctx.stroke();
      } else if (sf.style === 'subway') {
        // Tiled cyan neon subway arch
        ctx.fillStyle = '#0b1936';
        ctx.beginPath();
        ctx.arc(sx + sf.w * 0.5, 294, 88, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.strokeRect(sx + 16, 206, sf.w - 32, 88);
      } else {
        // Warehouse / Syndicate armored shutters + hazard chevron strip
        const rw = sf.w - 40;
        ctx.fillStyle = '#251a40';
        ctx.fillRect(sx + 20, 174, rw, 120);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.strokeRect(sx + 20, 174, rw, 120);
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.lineWidth = 2;
        for (let ry = 188; ry < 292; ry += 12) {
          ctx.beginPath();
          ctx.moveTo(sx + 22, ry);
          ctx.lineTo(sx + 18 + rw, ry);
          ctx.stroke();
        }
        // Yellow/black hazard stripe above shutter
        ctx.fillStyle = '#ffd426';
        ctx.fillRect(sx + 20, 160, rw, 14);
        ctx.fillStyle = INK;
        for (let hx = sx + 24; hx < sx + 12 + rw; hx += 22) {
          ctx.beginPath();
          ctx.moveTo(hx, 160);
          ctx.lineTo(hx + 10, 160);
          ctx.lineTo(hx + 2, 174);
          ctx.lineTo(hx - 8, 174);
          ctx.closePath();
          ctx.fill();
        }
        ctx.strokeStyle = INK;
        ctx.strokeRect(sx + 20, 160, rw, 14);
      }

      // Graffiti street tags on brick walls
      if (sf.graffiti) {
        ctx.save();
        ctx.translate(sx + 58, 246);
        ctx.rotate(-0.11);
        ctx.font = 'italic 900 28px Impact, Arial Black, sans-serif';
        ctx.lineWidth = 6;
        ctx.strokeStyle = INK;
        ctx.strokeText(sf.graffiti, 0, 0);
        ctx.fillStyle = sf.trim;
        ctx.fillText(sf.graffiti, 0, 0);
        ctx.restore();
      }

      // Glowing Neon Sign + Neon Arrow (signature Streets of Rage 4 beacon!)
      this.drawNeonSign(ctx, sx + sf.w * 0.5, sf.style === 'syndicate' ? 98 : 114, sf.sign, sf.signColor, sf.arrow, t + sf.x * 0.01);
    }

    // Alley Streetlamps every 340px casting glowing cones
    for (let lx = 110; lx < WORLD_LENGTH + 200; lx += 340) {
      const sx = lx - camX;
      if (sx < -120 || sx > this.viewW + 120) continue;
      // Pole
      ctx.fillStyle = '#120826';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.fillRect(sx - 4, 112, 8, 198);
      ctx.strokeRect(sx - 4, 112, 8, 198);
      // Curved lamp arm
      ctx.beginPath();
      ctx.moveTo(sx, 116);
      ctx.quadraticCurveTo(sx + 16, 98, sx + 34, 112);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#1b0f36';
      ctx.stroke();
      // Glowing lamp bulb & cone
      const lampColor = (Math.floor(lx / 340) % 2 === 0) ? '#00f0ff' : '#ff4db8';
      const cone = ctx.createRadialGradient(sx + 34, 118, 4, sx + 34, 215, 130);
      cone.addColorStop(0, lampColor === '#00f0ff' ? 'rgba(0, 240, 255, 0.30)' : 'rgba(255, 77, 184, 0.28)');
      cone.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(sx + 24, 114);
      ctx.lineTo(sx + 44, 114);
      ctx.lineTo(sx + 120, 326);
      ctx.lineTo(sx - 50, 326);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx + 34, 114, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawCheckeredAwning(ctx, x, y, w, h, colA, colB) {
    const cols = Math.max(6, Math.floor(w / 24));
    const cw = w / cols;
    const rows = 2;
    const rh = h / rows;

    // Shadow cast onto wall below
    ctx.fillStyle = 'rgba(6, 2, 18, 0.45)';
    ctx.fillRect(x + 4, y + h, w - 4, 14);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? colA : colB;
        ctx.fillRect(x + c * cw, y + r * rh, cw + 0.5, rh + 0.5);
      }
    }
    // Scalloped front trim
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = c % 2 === 0 ? colA : colB;
      ctx.beginPath();
      ctx.arc(x + c * cw + cw * 0.5, y + h, cw * 0.5, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
  }

  drawNeonSign(ctx, cx, cy, label, color, arrow, phase) {
    const flicker = Math.sin(phase * 7.5) > -0.92 ? 1 : 0.62;
    ctx.save();
    ctx.translate(cx, cy);

    const w = Math.max(106, label.length * 16 + 44);
    const h = 36;

    // Outer ambient neon bloom halo
    const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, w * 0.85);
    halo.addColorStop(0, color === '#00f0ff' ? 'rgba(0, 240, 255, 0.34)' : color === '#ffd426' ? 'rgba(255, 212, 38, 0.32)' : 'rgba(255, 42, 157, 0.36)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.globalAlpha = flicker;
    ctx.fillRect(-w * 0.9, -h * 1.4, w * 1.8, h * 2.8);

    // Backing metal sign box
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0b051c';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 8);
    ctx.fill();
    ctx.stroke();

    // Glowing neon tube frame
    ctx.globalAlpha = flicker;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5 + 4, -h * 0.5 + 4, w - 8, h - 8, 5);
    ctx.stroke();

    // Text + neon arrow symbol
    const arrowChar = arrow === 'right' ? ' ➜' : arrow === 'left' ? ' ⬅' : ' ↓';
    ctx.font = '900 16px Impact, Arial Black, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(label + arrowChar, 0, 1);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = flicker * 0.55;
    ctx.fillText(label + arrowChar, 0, 0);

    ctx.restore();
  }

  drawStreetAndReflections(ctx, camX, t) {
    const bottomY = this.viewH - this.offsetY + 60;

    // Sidewalk apron (y: 286 .. 316)
    const swGrad = ctx.createLinearGradient(0, 286, 0, 318);
    swGrad.addColorStop(0, '#36235c');
    swGrad.addColorStop(1, '#261745');
    ctx.fillStyle = swGrad;
    ctx.fillRect(-40, 286, this.viewW + 80, 32);

    // Sidewalk slab expansion joints
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    const slabStart = Math.floor((camX - 80) / 84) * 84;
    for (let sx = slabStart; sx < camX + this.viewW + 100; sx += 84) {
      const rx = sx - camX;
      ctx.beginPath();
      ctx.moveTo(rx + 12, 286);
      ctx.lineTo(rx - 4, 316);
      ctx.stroke();
    }

    // Curb face with painted neon-yellow no-parking stripes
    ctx.fillStyle = '#180d30';
    ctx.fillRect(-40, 310, this.viewW + 80, 10);
    ctx.fillStyle = '#e0b322';
    for (let cx = Math.floor(camX / 160) * 160; cx < camX + this.viewW + 160; cx += 160) {
      ctx.fillRect(cx - camX, 310, 68, 7);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-40, 310);
    ctx.lineTo(this.viewW + 40, 310);
    ctx.moveTo(-40, 319);
    ctx.lineTo(this.viewW + 40, 319);
    ctx.stroke();

    // Wet Cracked Asphalt Road Surface (y: 319 .. bottomY)
    const roadGrad = ctx.createLinearGradient(0, 319, 0, 540);
    roadGrad.addColorStop(0, '#1e1238');
    roadGrad.addColorStop(0.45, '#170d2d');
    roadGrad.addColorStop(0.85, '#100822');
    roadGrad.addColorStop(1, '#080414');
    ctx.fillStyle = roadGrad;
    ctx.fillRect(-40, 319, this.viewW + 80, bottomY - 319);

    // Shimmering Vertical Neon Sign Reflections on Wet Asphalt!
    ctx.save();
    for (const sf of STOREFRONTS) {
      const rx = sf.x + sf.w * 0.5 - camX;
      if (rx < -180 || rx > this.viewW + 180) continue;
      const rw = Math.min(180, sf.w * 0.62);
      const reflGrad = ctx.createLinearGradient(0, 322, 0, 512);
      const col =
        sf.signColor === '#00f0ff'
          ? '0, 240, 255'
          : sf.signColor === '#ffd426'
            ? '255, 212, 38'
            : '255, 42, 157';
      reflGrad.addColorStop(0, `rgba(${col}, 0.22)`);
      reflGrad.addColorStop(0.55, `rgba(${col}, 0.10)`);
      reflGrad.addColorStop(1, `rgba(${col}, 0)`);
      ctx.fillStyle = reflGrad;
      ctx.fillRect(rx - rw * 0.5, 322, rw, 190);

      // Animated wet ripple streaks
      ctx.fillStyle = `rgba(${col}, 0.18)`;
      for (let i = 0; i < 6; i++) {
        const wy = 334 + i * 26;
        const shift = Math.sin(t * 2.4 + i * 1.7 + sf.x * 0.02) * 8;
        ctx.fillRect(rx - rw * 0.34 + shift, wy, rw * 0.68, 3);
      }
    }
    ctx.restore();

    // Dashed faded amber center road line
    ctx.fillStyle = 'rgba(255, 206, 68, 0.28)';
    const dashStart = Math.floor((camX - 100) / 110) * 110;
    for (let dx = dashStart; dx < camX + this.viewW + 120; dx += 110) {
      ctx.fillRect(dx - camX, 412, 58, 5);
    }

    // Cast-iron Manhole Covers & Cracked Asphalt Detailing
    for (let mx = 265; mx < WORLD_LENGTH; mx += 440) {
      const sx = mx - camX;
      if (sx < -80 || sx > this.viewW + 80) continue;
      ctx.save();
      ctx.translate(sx, 444);
      ctx.fillStyle = '#251a40';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 32, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(180, 160, 235, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 7, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Rising subtle alley steam wisp
      const steamPhase = (t * 0.6 + mx * 0.01) % 1;
      ctx.fillStyle = `rgba(180, 220, 255, ${(1 - steamPhase) * 0.14})`;
      ctx.beginPath();
      ctx.arc(Math.sin(t * 2 + mx) * 8, -10 - steamPhase * 42, 10 + steamPhase * 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Cracked asphalt vector ink lines
    ctx.strokeStyle = 'rgba(6, 2, 15, 0.68)';
    ctx.lineWidth = 2;
    for (let cx = 140; cx < WORLD_LENGTH; cx += 275) {
      const sx = cx - camX;
      if (sx < -60 || sx > this.viewW + 60) continue;
      const cy = 354 + (cx % 112);
      ctx.beginPath();
      ctx.moveTo(sx, cy);
      ctx.lineTo(sx + 18, cy + 7);
      ctx.lineTo(sx + 34, cy + 3);
      ctx.lineTo(sx + 52, cy + 12);
      ctx.moveTo(sx + 18, cy + 7);
      ctx.lineTo(sx + 24, cy + 18);
      ctx.stroke();
    }

    // Bottom lane edge curb line
    ctx.fillStyle = '#090415';
    ctx.fillRect(-40, LANE_MAX + 12, this.viewW + 80, bottomY - LANE_MAX);
    ctx.strokeStyle = 'rgba(255, 42, 157, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-40, LANE_MAX + 12);
    ctx.lineTo(this.viewW + 40, LANE_MAX + 12);
    ctx.stroke();
  }

  drawForegroundParallax(ctx, camX) {
    // Subtle silhouetted yellow street barriers at intervals along the very front edge (1.14x parallax)
    const pCam = camX * 1.14;
    for (let bx = 92; bx < WORLD_LENGTH * 1.15; bx += 540) {
      const sx = bx - pCam;
      if (sx < -120 || sx > this.viewW + 120) continue;
      const by = 508;
      ctx.save();
      ctx.translate(sx, by);
      // Barrier legs
      ctx.fillStyle = '#120826';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.fillRect(-36, 4, 8, 28);
      ctx.strokeRect(-36, 4, 8, 28);
      ctx.fillRect(28, 4, 8, 28);
      ctx.strokeRect(28, 4, 8, 28);
      // Yellow/black striped horizontal plank
      ctx.fillStyle = '#e5b81e';
      ctx.fillRect(-44, -4, 88, 16);
      ctx.fillStyle = INK;
      for (let i = -36; i < 36; i += 20) {
        ctx.beginPath();
        ctx.moveTo(i, -4);
        ctx.lineTo(i + 10, -4);
        ctx.lineTo(i + 2, 12);
        ctx.lineTo(i - 8, 12);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = INK;
      ctx.strokeRect(-44, -4, 88, 16);
      ctx.restore();
    }

    // Overhead power lines framing the top corners gently
    ctx.save();
    ctx.strokeStyle = 'rgba(8, 3, 20, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-20, 26);
    ctx.quadraticCurveTo(this.viewW * 0.5, 62, this.viewW + 20, 18);
    ctx.moveTo(-20, 42);
    ctx.quadraticCurveTo(this.viewW * 0.45, 78, this.viewW + 20, 32);
    ctx.stroke();
    ctx.restore();
  }

  drawShadow(ctx, x, y, radiusX, radiusY, z = 0) {
    const scale = Math.max(0.45, 1 - z / 380);
    const rx = radiusX * scale;
    const ry = radiusY * scale;
    const gfx = typeof window !== 'undefined' ? window.GamesParkGraphics : null;
    if (gfx && typeof gfx.drawContactShadow === 'function') {
      gfx.drawContactShadow(ctx, x, y + 3, rx * 1.16, ry * 1.16, 0.22);
      gfx.drawContactShadow(ctx, x, y + 3, rx, ry, 0.56);
      return;
    }
    ctx.save();
    ctx.fillStyle = 'rgba(5, 2, 14, 0.58)';
    ctx.beginPath();
    ctx.ellipse(x, y + 3, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawProp(ctx, prop, camX, t) {
    const sx = prop.x - camX + (prop.shake > 0 ? Math.sin(t * 95) * 4 : 0);
    if (sx < -80 || sx > this.viewW + 80) return;
    const sy = prop.y;

    this.drawShadow(ctx, sx, sy, 28, 9, 0);
    ctx.save();
    ctx.translate(sx, sy);

    if (prop.kind === 'arcade') {
      // Iconic glowing Neon Arcade Cabinet!
      ctx.fillStyle = prop.hurtFlash > 0 ? '#ffffff' : '#2a1659';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(-22, -74);
      ctx.lineTo(18, -74);
      ctx.lineTo(24, -42);
      ctx.lineTo(22, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Side neon magenta stripe
      ctx.fillStyle = '#ff2a9d';
      ctx.fillRect(-17, -64, 6, 58);

      // Glowing Marquee header
      ctx.fillStyle = '#ffe44d';
      ctx.fillRect(-16, -70, 30, 11);
      ctx.strokeRect(-16, -70, 30, 11);

      // Animated CRT screen
      const pulse = 0.78 + Math.sin(t * 7 + prop.id) * 0.2;
      ctx.fillStyle = `rgba(0, 240, 255, ${pulse})`;
      ctx.fillRect(-10, -54, 24, 20);
      ctx.strokeRect(-10, -54, 24, 20);
      // Pixel burst on screen
      ctx.fillStyle = '#ff2a9d';
      ctx.fillRect(-4, -48, 8, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(6, -44, 5, 5);

      // Control deck + joystick
      ctx.fillStyle = '#14082b';
      ctx.fillRect(-12, -32, 34, 8);
      ctx.strokeRect(-12, -32, 34, 8);
      ctx.fillStyle = '#ff2a9d';
      ctx.beginPath();
      ctx.arc(-2, -35, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.kind === 'barrel') {
      ctx.fillStyle = prop.hurtFlash > 0 ? '#ffffff' : '#4a1b66';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-19, -54, 38, 54, 8);
      ctx.fill();
      ctx.stroke();
      // Hazard neon band
      ctx.fillStyle = '#ffd426';
      ctx.fillRect(-18, -34, 36, 14);
      ctx.strokeRect(-18, -34, 36, 14);
      ctx.fillStyle = '#2d0f42';
      ctx.beginPath();
      ctx.ellipse(0, -52, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Metal alley trash can
      ctx.fillStyle = prop.hurtFlash > 0 ? '#ffffff' : '#586284';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-16, -46, 32, 46, 4);
      ctx.fill();
      ctx.stroke();
      // Ribs
      ctx.strokeStyle = '#2c3352';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-7, -42); ctx.lineTo(-7, -4);
      ctx.moveTo(0, -42); ctx.lineTo(0, -4);
      ctx.moveTo(7, -42); ctx.lineTo(7, -4);
      ctx.stroke();
      // Lid
      ctx.fillStyle = '#7b87ad';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -46, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  drawPickup(ctx, pk, camX, t) {
    const sx = pk.x - camX;
    if (sx < -60 || sx > this.viewW + 60) return;
    const hover = Math.sin(pk.bob) * 4;
    const sy = pk.y - pk.z - 12 + hover;

    this.drawShadow(ctx, sx, pk.y, 18, 6, pk.z);

    ctx.save();
    ctx.translate(sx, sy);

    // Pulsing pickup aura
    const auraColor =
      pk.kind === 'chicken' || pk.kind === 'apple'
        ? 'rgba(77, 255, 158, 0.34)'
        : pk.kind === 'pick'
          ? 'rgba(255, 228, 77, 0.42)'
          : 'rgba(0, 240, 255, 0.36)';
    ctx.fillStyle = auraColor;
    ctx.beginPath();
    ctx.arc(0, 0, 19 + Math.sin(t * 7) * 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;

    if (pk.kind === 'chicken') {
      // Classic beat-'em-up glazed Roast Chicken on plate!
      ctx.fillStyle = '#f2f2ff';
      ctx.beginPath();
      ctx.ellipse(0, 7, 17, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d97626';
      ctx.beginPath();
      ctx.ellipse(-2, -1, 13, 9, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffb84d';
      ctx.beginPath();
      ctx.ellipse(-5, -4, 6, 3.5, -0.2, 0, Math.PI * 2);
      ctx.fill();
      // White bone tip
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(13, -4, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (pk.kind === 'apple') {
      ctx.fillStyle = '#ff2a55';
      ctx.beginPath();
      ctx.arc(0, 1, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#4dff9e';
      ctx.beginPath();
      ctx.ellipse(4, -9, 6, 3, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-4, -3, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (pk.kind === 'pick') {
      // Glowing Electric Guitar Pick (+Rage)
      ctx.fillStyle = '#ffe44d';
      ctx.beginPath();
      ctx.moveTo(0, 13);
      ctx.quadraticCurveTo(14, -4, 0, -12);
      ctx.quadraticCurveTo(-14, -4, 0, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#00f0ff';
      ctx.fillRect(-3, -6, 6, 9);
    } else {
      // Cash stack
      ctx.fillStyle = '#2be892';
      ctx.fillRect(-13, -8, 26, 15);
      ctx.strokeRect(-13, -8, 26, 15);
      ctx.fillStyle = '#ffd426';
      ctx.fillRect(-4, -8, 8, 15);
      ctx.strokeRect(-4, -8, 8, 15);
    }
    ctx.restore();
  }

  drawElectricGuitar(ctx, x, y, angle, scale = 1, electrified = false) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);

    if (electrified) {
      const gfx = typeof window !== 'undefined' ? window.GamesParkGraphics : null;
      if (gfx && typeof gfx.drawGlow === 'function') {
        gfx.drawGlow(ctx, 0, -6, 36, '#ffe94d', 0.62);
        gfx.drawGlow(ctx, 0, 8, 26, '#00f0ff', 0.32);
      } else {
        ctx.fillStyle = 'rgba(255, 233, 77, 0.28)';
        ctx.beginPath();
        ctx.arc(0, -4, 28, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Neck & headstock
    ctx.fillStyle = '#2c174d';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.fillRect(-3, -44, 6, 34);
    ctx.strokeRect(-3, -44, 6, 34);

    ctx.fillStyle = '#ff2a9d';
    ctx.beginPath();
    ctx.moveTo(-6, -54);
    ctx.lineTo(7, -50);
    ctx.lineTo(4, -41);
    ctx.lineTo(-5, -43);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Flying-V electric body
    ctx.fillStyle = '#ff2957';
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(19, 20);
    ctx.lineTo(8, 23);
    ctx.lineTo(0, 9);
    ctx.lineTo(-8, 23);
    ctx.lineTo(-19, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Yellow punk accent stripe
    ctx.fillStyle = '#ffd629';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(10, 15);
    ctx.lineTo(0, 5);
    ctx.lineTo(-10, 15);
    ctx.closePath();
    ctx.fill();

    // Pickup bar
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(-5, -2, 10, 4);

    ctx.restore();
  }

  drawHero(ctx, p, camX, t) {
    const sx = p.x - camX;
    const sy = p.y - p.z;
    this.drawShadow(ctx, sx, p.y, 24, 8, p.z);

    // Invulnerability blink
    if (p.invulnTimer > 0 && p.state !== 'special' && Math.floor(t * 22) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      this.drawHeroBody(ctx, p, sx, sy, t);
      ctx.restore();
      return;
    }
    this.drawHeroBody(ctx, p, sx, sy, t);
  }

  drawHeroBody(ctx, p, sx, sy, t) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(p.facing, 1);

    const walking = p.state === 'walk';
    const stride = walking ? Math.sin(p.animTime * 15) : 0;
    const bob = walking ? Math.abs(Math.cos(p.animTime * 15)) * -4 : Math.sin(p.animTime * 4.5) * 1.8;

    const swingGuitar =
      (p.state === 'attack' && p.attackStep === 4) ||
      p.state === 'heavy' ||
      p.state === 'special';

    // Guitar strapped diagonally across back when NOT actively swinging it
    if (!swingGuitar) {
      this.drawElectricGuitar(ctx, -10, -48 + bob, -0.58, 0.92, false);
    }

    // Special lightning aura behind Cherry
    if (p.state === 'special') {
      const g = ctx.createRadialGradient(0, -44, 6, 0, -44, 68);
      g.addColorStop(0, 'rgba(255, 248, 140, 0.85)');
      g.addColorStop(0.5, 'rgba(0, 240, 255, 0.35)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -44, 68, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    const hitFlash = p.hurtFlash > 0;

    // Legs (Teal punk pants + chunky dark combat boots)
    const drawLeg = (hipX, footX, footY, darkShade) => {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(hipX, -32 + bob);
      ctx.lineTo(footX, footY);
      ctx.stroke();

      ctx.strokeStyle = hitFlash ? '#ffffff' : darkShade ? '#0d858c' : '#18c7c7';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(hipX, -32 + bob);
      ctx.lineTo(footX, footY - 4);
      ctx.stroke();

      // Combat boot
      ctx.fillStyle = hitFlash ? '#ffffff' : '#1d1033';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(footX - 6, footY - 9, 17, 10, 3);
      ctx.fill();
      ctx.stroke();
      // Magenta boot lace flash
      ctx.fillStyle = '#ff2a9d';
      ctx.fillRect(footX + 1, footY - 7, 5, 3);
    };

    if (p.state === 'air_kick') {
      drawLeg(-4, -14, -14, true);
      drawLeg(4, 34, -22, false);
      // Flying kick speed arc
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(24, -24, 22, -0.6, 0.85);
      ctx.stroke();
    } else if (p.state === 'attack' && p.attackStep === 3) {
      drawLeg(-4, -8, -1, true);
      drawLeg(4, 36, -34, false);
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(18, -32, 28, -0.9, 0.65);
      ctx.stroke();
    } else if (p.state === 'dash') {
      drawLeg(-6, -20, -4, true);
      drawLeg(6, 26, -24, false);
    } else if (p.state === 'down') {
      drawLeg(-10, -24, -4, true);
      drawLeg(4, 20, -4, false);
    } else {
      drawLeg(-5, -8 - stride * 12, -1, true);
      drawLeg(5, 8 + stride * 12, -1, false);
    }

    // Torso — Yellow Cropped Punk Jacket over dark studded top
    ctx.save();
    const lean =
      p.state === 'dash'
        ? 0.28
        : p.state === 'attack'
          ? 0.16
          : p.state === 'hurt'
            ? -0.22
            : walking
              ? 0.08
              : 0;
    ctx.translate(0, -34 + bob);
    ctx.rotate(lean);

    // Dark waist & studded belt
    ctx.fillStyle = '#180c2e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.fillRect(-11, -6, 22, 10);
    ctx.strokeRect(-11, -6, 22, 10);
    ctx.fillStyle = '#ffd629';
    ctx.fillRect(-6, -3, 4, 4);
    ctx.fillRect(2, -3, 4, 4);

    // Yellow cropped punk jacket
    ctx.fillStyle = hitFlash ? '#ffffff' : '#ffd629';
    ctx.beginPath();
    ctx.moveTo(-14, -30);
    ctx.lineTo(14, -30);
    ctx.lineTo(12, -4);
    ctx.lineTo(-12, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cel shadow fold on jacket
    if (!hitFlash) {
      ctx.fillStyle = '#e09800';
      ctx.fillRect(-12, -26, 7, 20);
    }
    // Jacket collar lapels
    ctx.fillStyle = '#ff2a9d';
    ctx.beginPath();
    ctx.moveTo(-6, -30);
    ctx.lineTo(0, -21);
    ctx.lineTo(6, -30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Head + Fiery Red-Orange Stylized Punk Hair!
    ctx.fillStyle = hitFlash ? '#ffffff' : '#ffcaa6';
    ctx.beginPath();
    ctx.arc(2, -43, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Determined eyes
    ctx.fillStyle = INK;
    ctx.fillRect(5, -45, 3, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6, -45, 1.5, 1.5);

    // Fiery Red-Orange Spiky Swept Hair
    ctx.fillStyle = hitFlash ? '#ffffff' : '#ff471f';
    ctx.beginPath();
    ctx.moveTo(-11, -40);
    ctx.lineTo(-22, -48);
    ctx.lineTo(-13, -52);
    ctx.lineTo(-18, -62);
    ctx.lineTo(-4, -56);
    ctx.lineTo(3, -64);
    ctx.lineTo(10, -54);
    ctx.lineTo(17, -50);
    ctx.lineTo(10, -44);
    ctx.quadraticCurveTo(2, -52, -8, -44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bright orange hair cel highlight
    if (!hitFlash) {
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.moveTo(-10, -52);
      ctx.lineTo(0, -60);
      ctx.lineTo(6, -52);
      ctx.closePath();
      ctx.fill();
    }

    // Front Arm / Punch / Guitar Action
    if (p.state === 'special') {
      // Guitar raised sky-high crackling with lightning!
      this.drawElectricGuitar(ctx, 10, -52, 0.35 + Math.sin(t * 50) * 0.14, 1.15, true);
    } else if ((p.state === 'attack' && p.attackStep === 4) || p.state === 'heavy') {
      // Massive Electric Guitar horizontal/diagonal smash!
      this.drawElectricGuitar(ctx, 32, -18, 1.25, 1.12, true);
      // Glowing guitar swing crescent
      ctx.strokeStyle = p.state === 'heavy' ? '#00f0ff' : '#ffe44d';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(18, -18, 42, -1.1, 0.95);
      ctx.stroke();
      ctx.strokeStyle = '#ff2a9d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(18, -18, 48, -0.9, 0.8);
      ctx.stroke();
    } else if (p.state === 'attack' && (p.attackStep === 1 || p.attackStep === 2)) {
      // Punch extension + yellow punch motion streak!
      const ext = p.attackStep === 2 ? 34 : 28;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(4, -22);
      ctx.lineTo(ext, -24);
      ctx.stroke();
      ctx.strokeStyle = '#ffd629';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(4, -22);
      ctx.lineTo(ext - 4, -24);
      ctx.stroke();
      ctx.fillStyle = '#ff2a9d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(ext, -24, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Punch blur cone
      ctx.fillStyle = 'rgba(255, 228, 77, 0.45)';
      ctx.beginPath();
      ctx.moveTo(ext + 14, -24);
      ctx.lineTo(ext - 8, -32);
      ctx.lineTo(ext - 8, -16);
      ctx.closePath();
      ctx.fill();
    } else {
      // Ready brawler guard arm
      ctx.strokeStyle = INK;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(5, -22);
      ctx.lineTo(15, -14);
      ctx.lineTo(19, -22);
      ctx.stroke();
      ctx.strokeStyle = '#ffd629';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(5, -22);
      ctx.lineTo(15, -14);
      ctx.stroke();
      ctx.fillStyle = '#ff2a9d';
      ctx.beginPath();
      ctx.arc(19, -22, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    ctx.restore();
  }

  drawEnemy(ctx, en, camX, t) {
    const sx = en.x - camX;
    if (sx < -120 || sx > this.viewW + 120) return;
    const sy = en.y - en.z;

    const isBoss = en.type === 'boss';
    const isBruiser = en.type === 'bruiser';
    const charScale = isBoss ? 1.38 : isBruiser ? 1.22 : 1.0;

    this.drawShadow(ctx, sx, en.y, 24 * charScale, 8 * charScale, en.z);

    // Dead blink fade-out
    if (en.state === 'dead' && Math.floor(t * 20) % 2 === 0) return;

    ctx.save();
    ctx.translate(sx, sy);

    // Knocked down / air tumble rotation
    if (en.state === 'down' || en.state === 'dead') {
      ctx.translate(0, -10);
      ctx.rotate(-en.facing * 1.48);
      ctx.translate(0, 26);
    } else if (en.state === 'air' || en.state === 'thrown') {
      ctx.translate(0, -34);
      ctx.rotate(-en.facing * (en.state === 'thrown' ? t * 14 : 0.72));
      ctx.translate(0, 34);
    }

    ctx.scale(en.facing * charScale, charScale);

    const flash = en.hurtFlash > 0;
    const walking = en.state === 'move';
    const stride = walking ? Math.sin(en.animTime * 11) : 0;
    const bob = walking ? Math.abs(Math.cos(en.animTime * 11)) * -3.5 : Math.sin(en.animTime * 3.8) * 1.4;

    // Boss electric aura
    if (isBoss) {
      const aura = ctx.createRadialGradient(0, -40, 8, 0, -40, 56);
      aura.addColorStop(0, 'rgba(255, 42, 157, 0.36)');
      aura.addColorStop(0.6, 'rgba(255, 212, 38, 0.16)');
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -40, 56, 0, Math.PI * 2);
      ctx.fill();
    }

    // Palette per enemy archetype
    const palette =
      en.type === 'punk'
        ? { top: '#241836', accent: '#ff2a9d', pants: '#27488a', skin: '#f0b692', hair: '#ff5d1f' }
        : en.type === 'hoodlum'
          ? { top: '#f5c722', accent: '#c98200', pants: '#35225c', skin: '#e6a882', hair: '#1d1030' }
          : en.type === 'bat'
            ? { top: '#262452', accent: '#00f0ff', pants: '#1b1336', skin: '#edb18a', hair: '#ff2a9d' }
            : en.type === 'bruiser'
              ? { top: '#31375c', accent: '#00f0ff', pants: '#191b33', skin: '#d89b79', hair: '#ff2a9d' }
              : { top: '#4a147a', accent: '#ffd426', pants: '#1b0933', skin: '#e6b8a2', hair: '#ffd426' };

    // Legs
    const drawLeg = (hx, fx) => {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hx, -30 + bob);
      ctx.lineTo(fx, -2);
      ctx.stroke();

      ctx.strokeStyle = flash ? '#ffffff' : palette.pants;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(hx, -30 + bob);
      ctx.lineTo(fx, -5);
      ctx.stroke();

      ctx.fillStyle = '#120822';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(fx - 6, -9, 16, 9, 3);
      ctx.fill();
      ctx.stroke();
    };
    drawLeg(-5, -8 - stride * 10);
    drawLeg(5, 8 + stride * 10);

    // Torso
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    const torsoW = isBruiser || isBoss ? 17 : 13;
    ctx.fillStyle = flash ? '#ffffff' : palette.top;
    ctx.beginPath();
    ctx.roundRect(-torsoW, -64 + bob, torsoW * 2, 34, 6);
    ctx.fill();
    ctx.stroke();

    // Archetype jacket/armor accents
    if (!flash) {
      if (en.type === 'punk') {
        // Spiked leather vest lapels
        ctx.fillStyle = '#40265c';
        ctx.fillRect(-11, -62 + bob, 6, 26);
        ctx.fillRect(5, -62 + bob, 6, 26);
        ctx.fillStyle = '#ffd426';
        ctx.fillRect(-11, -56 + bob, 3, 3);
        ctx.fillRect(8, -56 + bob, 3, 3);
      } else if (en.type === 'hoodlum') {
        // Long yellow coat tails & collar
        ctx.fillStyle = '#d49000';
        ctx.fillRect(-13, -38 + bob, 26, 12);
        ctx.strokeRect(-13, -38 + bob, 26, 12);
      } else if (en.type === 'bruiser' || isBoss) {
        // Glowing shoulder pauldrons & chest core
        ctx.fillStyle = palette.accent;
        ctx.fillRect(-torsoW - 4, -66 + bob, 11, 12);
        ctx.strokeRect(-torsoW - 4, -66 + bob, 11, 12);
        ctx.fillRect(torsoW - 7, -66 + bob, 11, 12);
        ctx.strokeRect(torsoW - 7, -66 + bob, 11, 12);
        ctx.fillStyle = isBoss ? '#ff2a9d' : '#00f0ff';
        ctx.fillRect(-6, -54 + bob, 12, 7);
      }
    }

    // Head
    ctx.fillStyle = flash ? '#ffffff' : palette.skin;
    ctx.beginPath();
    ctx.arc(1, -76 + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Distinctive Headgear / Hair per enemy
    if (en.type === 'punk') {
      // Tall fiery orange Mohawk!
      ctx.fillStyle = flash ? '#ffffff' : '#ff5a1f';
      ctx.beginPath();
      ctx.moveTo(-7, -84 + bob);
      ctx.lineTo(-10, -104 + bob);
      ctx.lineTo(0, -96 + bob);
      ctx.lineTo(6, -105 + bob);
      ctx.lineTo(10, -86 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (en.type === 'hoodlum') {
      // Dark shades + slick hair
      ctx.fillStyle = '#140826';
      ctx.fillRect(-9, -87 + bob, 19, 8);
      ctx.fillStyle = '#00f0ff';
      ctx.fillRect(2, -79 + bob, 10, 4);
      ctx.strokeRect(2, -79 + bob, 10, 4);
    } else if (en.type === 'bat') {
      // Magenta bandana + trailing tie
      ctx.fillStyle = '#ff2a9d';
      ctx.fillRect(-10, -84 + bob, 22, 6);
      ctx.strokeRect(-10, -84 + bob, 22, 6);
      ctx.beginPath();
      ctx.moveTo(-10, -81 + bob);
      ctx.lineTo(-22, -75 + bob);
      ctx.lineTo(-18, -83 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (en.type === 'bruiser') {
      // Cyber riot helmet & glowing cyan visor
      ctx.fillStyle = '#1f2342';
      ctx.beginPath();
      ctx.arc(1, -78 + bob, 12.5, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#00f0ff';
      ctx.fillRect(1, -79 + bob, 11, 5);
    } else if (isBoss) {
      // KING VOLT golden neon crown visor!
      ctx.fillStyle = '#ffd426';
      ctx.beginPath();
      ctx.moveTo(-11, -83 + bob);
      ctx.lineTo(-8, -97 + bob);
      ctx.lineTo(0, -89 + bob);
      ctx.lineTo(8, -98 + bob);
      ctx.lineTo(12, -83 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ff2a9d';
      ctx.fillRect(1, -79 + bob, 12, 5);
    }

    // Attack arm / Weapon (Baseball Bat or Cyber Gauntlets)
    const armAngle =
      en.state === 'windup'
        ? -1.25
        : en.state === 'attack'
          ? 0.25
          : en.state === 'boss_slam'
            ? 0.85
            : 0.45;
    ctx.save();
    ctx.translate(6, -54 + bob);
    ctx.rotate(armAngle);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(22, 0);
    ctx.stroke();
    ctx.strokeStyle = flash ? '#ffffff' : palette.top;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(19, 0);
    ctx.stroke();

    if (en.type === 'bat') {
      // Gleaming Metal Baseball Bat!
      ctx.fillStyle = '#c4dcff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(18, -2);
      ctx.lineTo(52, -6);
      ctx.lineTo(52, 6);
      ctx.lineTo(18, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (isBoss) {
      // Crackling Cyber Gauntlet
      ctx.fillStyle = '#ffd426';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(24, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.arc(22, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();

    // Clear Wind-up Attack Telegraph (`!`) above head
    if (en.state === 'windup') {
      const pulse = 1 + Math.sin(t * 36) * 0.16;
      ctx.save();
      ctx.translate(sx, sy - 106 * charScale);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ff2a55';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff59d';
      ctx.font = '900 17px Impact, Arial Black, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, 1);
      ctx.restore();
    }

    // Crisp mini health bar under damaged non-boss enemies
    if (!isBoss && en.hp < en.maxHp && en.hp > 0) {
      const bw = 42;
      ctx.fillStyle = 'rgba(8, 3, 20, 0.85)';
      ctx.fillRect(sx - bw * 0.5, en.y + 13, bw, 5);
      ctx.fillStyle = '#ff2a9d';
      ctx.fillRect(sx - bw * 0.5 + 1, en.y + 14, (bw - 2) * (en.hp / en.maxHp), 3);
    }
  }

  drawAfterimages(ctx, S, camX) {
    for (const img of S.afterimages) {
      const a = (img.life / img.maxLife) * 0.48;
      ctx.save();
      ctx.translate(img.x - camX, img.y - img.z);
      ctx.scale(img.facing, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ff2a9d';
      ctx.beginPath();
      ctx.roundRect(-14, -76, 28, 72, 10);
      ctx.fill();
      ctx.fillStyle = '#00f0ff';
      ctx.beginPath();
      ctx.arc(2, -78, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawShockwaves(ctx, S, camX) {
    for (const sw of S.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.translate(sw.x - camX, sw.y);
      ctx.scale(1, 0.42);
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 10 * alpha + 2;
      ctx.beginPath();
      ctx.arc(0, 0, sw.radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * alpha + 1;
      ctx.beginPath();
      ctx.arc(0, 0, sw.radius * 0.88, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawLightningArcs(ctx, S, camX) {
    for (const arc of S.lightningArcs) {
      const alpha = Math.max(0, arc.life / arc.maxLife);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Outer bright electric glow
      ctx.strokeStyle = arc.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = 9;
      ctx.beginPath();
      arc.points.forEach((pt, idx) => {
        const px = pt.x - camX;
        if (idx === 0) ctx.moveTo(px, pt.y);
        else ctx.lineTo(px, pt.y);
      });
      ctx.stroke();

      // Razor-white electric core
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.restore();
    }
  }

  drawParticles(ctx, S, camX) {
    for (const pt of S.particles) {
      const sx = pt.x - camX;
      const sy = pt.y - pt.z;
      const alpha = Math.min(1, pt.life / 0.28);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      if (pt.square) {
        ctx.fillRect(sx - pt.size * 0.5, sy - pt.size * 0.5, pt.size, pt.size);
        ctx.strokeRect(sx - pt.size * 0.5, sy - pt.size * 0.5, pt.size, pt.size);
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, pt.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawStarbursts(ctx, S, camX) {
    for (const sb of S.starbursts) {
      const t = 1 - sb.life / sb.maxLife;
      const scale = 0.65 + t * 0.55;
      const alpha = Math.max(0, 1 - t * t);
      const sx = sb.x - camX;
      const sy = sb.y - sb.z;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sb.angle);
      ctx.scale(scale, scale);
      ctx.globalAlpha = alpha;

      // 10-point comic impact starburst
      const spikes = 10;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? sb.radius : sb.radius * 0.44;
        const a = (i / (spikes * 2)) * Math.PI * 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fillStyle = sb.color;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Inner bright core
      ctx.beginPath();
      ctx.arc(0, 0, sb.radius * 0.34, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      if (sb.word) {
        ctx.font = 'italic 900 18px Impact, Arial Black, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 4.5;
        ctx.strokeStyle = INK;
        ctx.strokeText(sb.word, 0, -sb.radius * 0.65);
        ctx.fillStyle = '#fff9c4';
        ctx.fillText(sb.word, 0, -sb.radius * 0.65);
      }
      ctx.restore();
    }
  }

  drawFloatingTexts(ctx, S, camX) {
    for (const ft of S.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(ft.x - camX, ft.y - ft.z);
      ctx.font = `italic 900 ${Math.round(17 * ft.scale)}px Impact, Arial Black, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
  }

  drawPostOverlay(ctx, S) {
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const gfx = typeof window !== 'undefined' ? window.GamesParkGraphics : null;
    if (gfx && typeof gfx.drawCinematicGrade === 'function') {
      gfx.drawCinematicGrade(ctx, this.cssW, this.cssH, 'neon-night');
    } else {
      if (!this.vignetteGrad || this.vignetteW !== this.cssW || this.vignetteH !== this.cssH) {
        const vig = ctx.createRadialGradient(
          this.cssW * 0.5,
          this.cssH * 0.5,
          Math.min(this.cssW, this.cssH) * 0.34,
          this.cssW * 0.5,
          this.cssH * 0.5,
          Math.max(this.cssW, this.cssH) * 0.72
        );
        vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
        vig.addColorStop(1, 'rgba(7, 3, 18, 0.42)');
        this.vignetteGrad = vig;
        this.vignetteW = this.cssW;
        this.vignetteH = this.cssH;
      }
      ctx.fillStyle = this.vignetteGrad;
      ctx.fillRect(0, 0, this.cssW, this.cssH);
    }

    if (S.flashAlpha > 0.01) {
      ctx.globalAlpha = S.flashAlpha * 0.45;
      ctx.fillStyle = S.flashColor;
      ctx.fillRect(0, 0, this.cssW, this.cssH);
    }
    ctx.restore();
  }
}
