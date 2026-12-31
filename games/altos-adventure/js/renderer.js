// Alto's Adventure: Alpine Rush — HiDPI Atmospheric Alpine Renderer

import { WEATHER_PHASES, sampleTerrain, isOverChasm, buntingYAt } from './engine.js';

const PALETTES = [
  // 0: Glacial Noon (iconic Alto's crisp pale blue)
  {
    skyTop: [79, 118, 158],
    skyMid: [130, 166, 200],
    skyBot: [195, 219, 238],
    sunColor: [255, 255, 250],
    sunAlpha: 0.92,
    mtnFar: [118, 150, 181],
    mtnMid: [93, 128, 160],
    mtnNear: [70, 106, 138],
    snowTop: [232, 243, 252],
    snowBody: [164, 192, 220],
    snowDeep: [108, 141, 174],
    pine: [22, 54, 68],
    tower: [188, 198, 220],
    towerShade: [148, 161, 188],
    stars: 0.0,
    lamp: 0.08,
  },
  // 1: Amber Sunset
  {
    skyTop: [56, 46, 94],
    skyMid: [168, 92, 112],
    skyBot: [246, 176, 122],
    sunColor: [255, 222, 156],
    sunAlpha: 0.95,
    mtnFar: [122, 82, 112],
    mtnMid: [88, 60, 96],
    mtnNear: [58, 42, 76],
    snowTop: [248, 212, 192],
    snowBody: [158, 124, 148],
    snowDeep: [88, 68, 98],
    pine: [26, 23, 44],
    tower: [162, 122, 142],
    towerShade: [112, 80, 104],
    stars: 0.25,
    lamp: 0.78,
  },
  // 2: Starry Midnight
  {
    skyTop: [12, 22, 46],
    skyMid: [25, 44, 80],
    skyBot: [56, 86, 126],
    sunColor: [234, 244, 255],
    sunAlpha: 0.95,
    mtnFar: [34, 54, 88],
    mtnMid: [25, 42, 72],
    mtnNear: [17, 30, 56],
    snowTop: [178, 206, 232],
    snowBody: [76, 108, 145],
    snowDeep: [38, 60, 92],
    pine: [11, 22, 36],
    tower: [90, 112, 144],
    towerShade: [58, 76, 108],
    stars: 1.0,
    lamp: 1.0,
  },
  // 3: Alpine Snowstorm
  {
    skyTop: [40, 56, 76],
    skyMid: [76, 98, 122],
    skyBot: [148, 168, 188],
    sunColor: [215, 232, 248],
    sunAlpha: 0.35,
    mtnFar: [86, 108, 130],
    mtnMid: [66, 88, 110],
    mtnNear: [48, 68, 88],
    snowTop: [216, 230, 242],
    snowBody: [132, 158, 184],
    snowDeep: [82, 106, 132],
    pine: [18, 36, 48],
    tower: [140, 156, 176],
    towerShade: [104, 120, 140],
    stars: 0.0,
    lamp: 0.9,
  },
  // 4: Alpine Dawn
  {
    skyTop: [68, 76, 124],
    skyMid: [154, 128, 162],
    skyBot: [244, 198, 186],
    sunColor: [255, 240, 214],
    sunAlpha: 0.9,
    mtnFar: [134, 122, 158],
    mtnMid: [104, 96, 134],
    mtnNear: [74, 72, 110],
    snowTop: [250, 234, 234],
    snowBody: [176, 168, 196],
    snowDeep: [112, 110, 146],
    pine: [28, 34, 58],
    tower: [184, 174, 198],
    towerShade: [136, 128, 156],
    stars: 0.15,
    lamp: 0.35,
  },
];

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function mixRGB(c1, c2, t, alpha = 1) {
  const r = Math.round(lerp(c1[0], c2[0], t));
  const g = Math.round(lerp(c1[1], c2[1], t));
  const b = Math.round(lerp(c1[2], c2[2], t));
  return alpha < 1 ? `rgba(${r},${g},${b},${alpha.toFixed(3)})` : `rgb(${r},${g},${b})`;
}

export class AlpineRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.width = 960;
    this.height = 540;
    this.dpr = 1;

    // Pre-seed deterministic stars & snow flakes
    this.stars = [];
    for (let i = 0; i < 90; i++) {
      this.stars.push({
        u: ((i * 73.13) % 100) / 100,
        v: ((i * 41.79) % 58) / 100,
        r: 0.8 + (i % 3) * 0.65,
        phase: i * 1.13,
      });
    }
    this.snow = [];
    for (let i = 0; i < 190; i++) {
      this.snow.push({
        x: Math.random(),
        y: Math.random(),
        r: 1.0 + Math.random() * 2.4,
        speed: 0.12 + Math.random() * 0.25,
        depth: 0.3 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  resize(cssW, cssH) {
    this.width = Math.max(320, Math.floor(cssW));
    this.height = Math.max(240, Math.floor(cssH));
    const gfx = typeof window !== 'undefined' ? window.GamesParkGraphics : null;
    this.dpr = gfx && typeof gfx.getDpr === 'function'
      ? gfx.getDpr(2)
      : Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
  }

  _blendPalette(phaseFloat) {
    const n = PALETTES.length;
    const i0 = Math.floor(phaseFloat) % n;
    const i1 = (i0 + 1) % n;
    const t = phaseFloat - Math.floor(phaseFloat);
    // Smoothstep for gentle sky transitions
    const s = t * t * (3 - 2 * t);
    const a = PALETTES[i0];
    const b = PALETTES[i1];
    return {
      skyTop: mixRGB(a.skyTop, b.skyTop, s),
      skyMid: mixRGB(a.skyMid, b.skyMid, s),
      skyBot: mixRGB(a.skyBot, b.skyBot, s),
      sunColor: mixRGB(a.sunColor, b.sunColor, s),
      sunColorSoft: mixRGB(a.sunColor, b.sunColor, s, 0.34),
      sunColorFade: mixRGB(a.sunColor, b.sunColor, s, 0.0),
      sunAlpha: lerp(a.sunAlpha, b.sunAlpha, s),
      mtnFar: mixRGB(a.mtnFar, b.mtnFar, s, 0.62),
      mtnMid: mixRGB(a.mtnMid, b.mtnMid, s, 0.78),
      mtnNear: mixRGB(a.mtnNear, b.mtnNear, s, 0.9),
      snowTop: mixRGB(a.snowTop, b.snowTop, s),
      snowBody: mixRGB(a.snowBody, b.snowBody, s),
      snowDeep: mixRGB(a.snowDeep, b.snowDeep, s),
      pine: mixRGB(a.pine, b.pine, s),
      tower: mixRGB(a.tower, b.tower, s),
      towerShade: mixRGB(a.towerShade, b.towerShade, s),
      stars: lerp(a.stars, b.stars, s),
      lamp: lerp(a.lamp, b.lamp, s),
    };
  }

  render(state) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const pal = this._blendPalette(state.phaseFloat);

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Atmospheric Sky Gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, pal.skyTop);
    skyGrad.addColorStop(0.55, pal.skyMid);
    skyGrad.addColorStop(1, pal.skyBot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Twinkling Starfield at Dusk / Midnight
    if (pal.stars > 0.02) {
      for (const st of this.stars) {
        const tw = 0.55 + 0.45 * Math.sin(state.elapsedSec * 2.4 + st.phase);
        ctx.fillStyle = `rgba(255,255,255,${(pal.stars * tw * 0.9).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(st.u * W, st.v * H, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Celestial Body (Sun / Full Moon + Atmospheric Halo)
    const celestialX = W * 0.5 + Math.sin(state.phaseFloat * 0.65) * W * 0.14;
    const celestialY = H * 0.16 + Math.cos(state.phaseFloat * 1.1) * H * 0.04;
    const haloR = Math.min(W, H) * 0.34;
    const halo = ctx.createRadialGradient(celestialX, celestialY, 6, celestialX, celestialY, haloR);
    halo.addColorStop(0, pal.sunColor);
    halo.addColorStop(0.28, pal.sunColorSoft);
    halo.addColorStop(1, pal.sunColorFade);
    ctx.save();
    ctx.globalAlpha = pal.sunAlpha;
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(celestialX, celestialY, haloR, 0, Math.PI * 2);
    ctx.fill();
    // Crisp moon/sun disc
    ctx.fillStyle = pal.sunColor;
    ctx.beginPath();
    ctx.arc(celestialX, celestialY, pal.stars > 0.5 ? 20 : 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Layered Parallax Alpine Mountain Ranges
    this._drawMountains(ctx, W, H, state.camera.x * 0.045, H * 0.62, 275, 290, pal.mtnFar, true);
    this._drawMountains(ctx, W, H, state.camera.x * 0.10, H * 0.72, 200, 215, pal.mtnMid, false);
    this._drawMountains(ctx, W, H, state.camera.x * 0.18, H * 0.82, 150, 160, pal.mtnNear, false);

    // Subtle valley horizon mist wash
    const mist = ctx.createLinearGradient(0, H * 0.52, 0, H);
    mist.addColorStop(0, 'rgba(255,255,255,0)');
    mist.addColorStop(1, pal.skyBot.replace('rgb(', 'rgba(').replace(')', ',0.32)'));
    ctx.fillStyle = mist;
    ctx.fillRect(0, H * 0.52, W, H * 0.48);

    // 5. World Camera Space
    ctx.save();
    const zoom = state.camera.zoom * Math.min(1.12, Math.max(0.72, W / 900));
    const shakeX = state.shakeTimer > 0 ? (Math.random() - 0.5) * state.shakeMag * 2 : 0;
    const shakeY = state.shakeTimer > 0 ? (Math.random() - 0.5) * state.shakeMag * 2 : 0;
    const insets =
      typeof window !== 'undefined' &&
      window.GamesParkLandscape &&
      typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
        ? window.GamesParkLandscape.getSafePlayInsets()
        : { top: 0, bottom: 0, left: 0, right: 0 };
    const anchorX = W * 0.28;
    const anchorY = insets.bottom > 0 ? H * 0.41 : H * 0.44;
    ctx.translate(anchorX + shakeX, anchorY + shakeY);
    ctx.scale(zoom, zoom);
    ctx.translate(-state.camera.x - 245, -state.camera.y - 145);

    const viewLeft = state.camera.x - 160;
    const viewRight = state.camera.x + (W / zoom) + 360;
    const viewBottom = state.camera.y + (H / zoom) + 420;

    // 5a. Alpine Pine Silhouettes rooted cleanly behind the snow crest
    for (const p of state.pines) {
      if (p.x < viewLeft - 80 || p.x > viewRight + 80) continue;
      this._drawPine(ctx, p.x, p.y + 18, p.w, p.h, pal.pine, p.layer === 'fg' ? 0.94 : 0.78);
    }

    // 5b. Alpine Villages (Cottages)
    for (const bld of state.buildings) {
      if (bld.x + bld.w < viewLeft || bld.x > viewRight) continue;
      this._drawCottage(ctx, bld, pal);
    }

    // 5c. Stone Bell Towers & Colorful Catenary Bunting Ropes
    for (const b of state.buntings) {
      if (b.x2 < viewLeft - 60 || b.x1 > viewRight + 60) continue;
      this._drawBunting(ctx, b, pal, state.elapsedSec);
    }

    // 5d. Procedural Snow Terrain & Chasm Cliff Walls
    this._drawTerrain(ctx, state, viewLeft, viewRight, viewBottom, pal);

    // 5e. Boulders
    for (const rock of state.boulders) {
      if (rock.smashed || rock.x < viewLeft - 50 || rock.x > viewRight + 50) continue;
      this._drawBoulder(ctx, rock, pal);
    }

    // 5f. Coins & Hover Feathers
    for (const c of state.coinItems) {
      if (c.collected || c.x < viewLeft - 30 || c.x > viewRight + 30) continue;
      this._drawCoin(ctx, c, state.elapsedSec);
    }

    // 5g. Runaway Llamas
    for (const l of state.llamas) {
      if (l.rescued || l.x < viewLeft - 60 || l.x > viewRight + 60) continue;
      this._drawLlama(ctx, l, state);
    }

    // 5h. Flowing Scarf + Alto Snowboarder
    this._drawScarf(ctx, state);
    this._drawRider(ctx, state);

    // 5i. Particles (snow spray, grind sparks, rock shards)
    for (const pt of state.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * a), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 5j. Subtle foreground snow sparkles on the slope body (no floating trees on snow)

    // 5k. Floating World-Space Trick Popups
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const pop of state.popups) {
      const a = Math.min(1, pop.life / (pop.maxLife * 0.45));
      ctx.globalAlpha = Math.max(0, a);
      ctx.font = '800 18px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillStyle = 'rgba(10, 20, 34, 0.55)';
      ctx.fillText(pop.text, pop.x + 1.5, pop.y + 1.5);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore(); // End world camera

    // 6. Screen-Space Atmospheric Snowfall & Blizzard Squalls
    this._drawSnowfall(ctx, W, H, state);

    // 7. Storm Lightning Sheen
    if (state.lightningFlash > 0.01) {
      ctx.fillStyle = `rgba(225, 240, 255, ${(state.lightningFlash * 0.28).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  }

  _drawMountains(ctx, W, H, offset, baseY, peakH, span, color, drawHeroPeak) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);

    const startIdx = Math.floor(offset / span) - 1;
    const count = Math.ceil(W / span) + 4;
    for (let i = 0; i <= count; i++) {
      const idx = startIdx + i;
      const sx = idx * span - offset;
      const hHash = Math.abs(Math.sin(idx * 12.9898 + 4.1414));
      const pHeight = peakH * (0.48 + hHash * 0.62);
      ctx.lineTo(sx, baseY);
      ctx.lineTo(sx + span * 0.5, baseY - pHeight);
    }
    ctx.lineTo(W + span, H);
    ctx.closePath();
    ctx.fill();

    // Central distant majestic pyramid peak (iconic Alto silhouette)
    if (drawHeroPeak) {
      const px = W * 0.51;
      const py = H * 0.24;
      ctx.beginPath();
      ctx.moveTo(px - 220, baseY + 40);
      ctx.lineTo(px, py);
      ctx.lineTo(px + 220, baseY + 40);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawPine(ctx, x, y, w, h, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x + w * 0.55, y + 10);
    ctx.lineTo(x - w * 0.55, y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawCottage(ctx, bld, pal) {
    ctx.save();
    const { x, y, w, h, roofAngle, windows } = bld;
    const midX = x + w * 0.5;
    const roofY = y - h;

    // Cottage main body
    ctx.fillStyle = pal.towerShade;
    ctx.fillRect(x + 8, roofY + 14, w - 16, h + 38);

    // Warm lit alpine windows (brighten at dusk/night)
    const winAlpha = 0.28 + pal.lamp * 0.72;
    ctx.fillStyle = `rgba(255, 212, 118, ${winAlpha.toFixed(2)})`;
    const winW = 14;
    const winH = 18;
    const spacing = (w - 34) / Math.max(1, windows);
    for (let i = 0; i < windows; i++) {
      const wx = x + 20 + i * spacing;
      const wy = roofY + 34;
      ctx.fillRect(wx, wy, winW, winH);
      if (pal.lamp > 0.45) {
        ctx.save();
        ctx.globalAlpha = pal.lamp * 0.26;
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(wx + winW / 2, wy + winH / 2, 22, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = `rgba(255, 212, 118, ${winAlpha.toFixed(2)})`;
      }
    }

    // Sloped grindable snowy roof
    ctx.save();
    ctx.translate(midX, roofY);
    ctx.rotate(roofAngle);
    ctx.fillStyle = '#5c3b3a';
    ctx.beginPath();
    ctx.moveTo(-w * 0.58, 12);
    ctx.lineTo(w * 0.58, 12);
    ctx.lineTo(w * 0.52, -4);
    ctx.lineTo(-w * 0.52, -4);
    ctx.closePath();
    ctx.fill();

    // Thick snow cap on roof
    ctx.fillStyle = pal.snowTop;
    ctx.beginPath();
    ctx.moveTo(-w * 0.54, 0);
    ctx.lineTo(w * 0.54, 0);
    ctx.lineTo(w * 0.50, -9);
    ctx.lineTo(-w * 0.50, -9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  _drawBunting(ctx, b, pal, elapsedSec) {
    ctx.save();
    // Stone Lookout Towers at anchor ends (matching altos_1.png!)
    const drawTower = (tx, ty, groundY) => {
      const tw = 26;
      const th = Math.max(90, groundY - ty + 35);
      ctx.fillStyle = pal.tower;
      ctx.fillRect(tx - tw / 2, ty - 14, tw, th);
      ctx.fillStyle = pal.towerShade;
      ctx.fillRect(tx, ty - 14, tw / 2, th);
      // Pointed snowy cap
      ctx.fillStyle = '#7b3e42';
      ctx.beginPath();
      ctx.moveTo(tx - tw * 0.7, ty - 13);
      ctx.lineTo(tx, ty - 34);
      ctx.lineTo(tx + tw * 0.7, ty - 13);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = pal.snowTop;
      ctx.beginPath();
      ctx.moveTo(tx - tw * 0.52, ty - 18);
      ctx.lineTo(tx, ty - 34);
      ctx.lineTo(tx + tw * 0.45, ty - 18);
      ctx.closePath();
      ctx.fill();
      // Narrow tower arch slots
      ctx.fillStyle = pal.lamp > 0.45 ? `rgba(255,214,122,${(0.5 + pal.lamp * 0.5).toFixed(2)})` : 'rgba(40,56,74,0.45)';
      ctx.fillRect(tx - 6, ty - 4, 4, 14);
      ctx.fillRect(tx + 2, ty - 4, 4, 14);
    };

    if (b.towerLeft) drawTower(b.x1, b.y1, b.groundY1);
    if (b.towerRight) drawTower(b.x2, b.y2, b.groundY2);

    // Catenary rope
    ctx.strokeStyle = 'rgba(44, 58, 76, 0.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    const steps = 20;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const rx = lerp(b.x1, b.x2, t);
      const ry = buntingYAt(b.x1, b.y1, b.x2, b.y2, b.sag, rx);
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();

    // Colorful swaying triangular pennant flags
    for (const fl of b.flags) {
      const fx = lerp(b.x1, b.x2, fl.t);
      const fy = buntingYAt(b.x1, b.y1, b.x2, b.y2, b.sag, fx);
      const sway = Math.sin(elapsedSec * 5.2 + fl.sway) * 3.5;
      ctx.fillStyle = fl.color;
      ctx.beginPath();
      ctx.moveTo(fx - 7, fy);
      ctx.lineTo(fx + 7, fy + 2);
      ctx.lineTo(fx + sway, fy + 16);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawTerrain(ctx, state, viewLeft, viewRight, viewBottom, pal) {
    const step = 16;
    const startX = Math.floor(viewLeft / step) * step;
    const endX = Math.ceil(viewRight / step) * step;

    // Build contiguous snow segments split cleanly by chasms
    const runs = [];
    let current = [];
    for (let x = startX; x <= endX; x += step) {
      if (isOverChasm(state, x)) {
        if (current.length > 1) runs.push(current);
        current = [];
      } else {
        const s = sampleTerrain(state, x);
        current.push({ x, y: s.y });
      }
    }
    if (current.length > 1) runs.push(current);

    for (const run of runs) {
      const minY = run[0].y;
      const grad = ctx.createLinearGradient(0, minY - 40, 0, viewBottom);
      grad.addColorStop(0, pal.snowTop);
      grad.addColorStop(0.14, pal.snowBody);
      grad.addColorStop(1, pal.snowDeep);

      // Snow body fill
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(run[0].x, viewBottom);
      for (let i = 0; i < run.length; i++) {
        ctx.lineTo(run[i].x, run[i].y);
      }
      ctx.lineTo(run[run.length - 1].x, viewBottom);
      ctx.closePath();
      ctx.fill();

      // Bright sunlit snow crust highlight
      ctx.strokeStyle = pal.snowTop;
      ctx.lineWidth = 6;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < run.length; i++) {
        if (i === 0) ctx.moveTo(run[i].x, run[i].y + 2);
        else ctx.lineTo(run[i].x, run[i].y + 2);
      }
      ctx.stroke();
    }

    // Chasm warning banner posts right before each chasm lip
    for (const c of state.chasms) {
      if (c.startX < viewLeft - 40 || c.startX > viewRight + 40) continue;
      const s = sampleTerrain(state, c.startX - 18);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(c.startX - 18, s.y + 4);
      ctx.lineTo(c.startX - 18, s.y - 34);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(c.startX - 18, s.y - 34);
      ctx.lineTo(c.startX - 2, s.y - 27);
      ctx.lineTo(c.startX - 18, s.y - 20);
      ctx.closePath();
      ctx.fill();
    }
  }

  _drawBoulder(ctx, rock, pal) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.moveTo(-rock.r, rock.r * 0.7);
    ctx.lineTo(-rock.r * 0.85, -rock.r * 0.45);
    ctx.lineTo(-rock.r * 0.1, -rock.r * 0.95);
    ctx.lineTo(rock.r * 0.75, -rock.r * 0.55);
    ctx.lineTo(rock.r, rock.r * 0.7);
    ctx.closePath();
    ctx.fill();

    // Snow highlight facet on boulder top
    ctx.fillStyle = pal.snowTop;
    ctx.beginPath();
    ctx.moveTo(-rock.r * 0.72, -rock.r * 0.42);
    ctx.lineTo(-rock.r * 0.1, -rock.r * 0.95);
    ctx.lineTo(rock.r * 0.58, -rock.r * 0.56);
    ctx.lineTo(rock.r * 0.02, -rock.r * 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawCoin(ctx, c, elapsedSec) {
    ctx.save();
    const bob = Math.sin(elapsedSec * 4.5 + c.x * 0.03) * 3.5;
    ctx.translate(c.x, c.y + bob);
    if (c.isFeather) {
      if (typeof window !== 'undefined' && window.GamesParkGraphics && typeof window.GamesParkGraphics.drawGlow === 'function') {
        window.GamesParkGraphics.drawGlow(ctx, 0, 0, 26, '#38bdf8', 0.58);
      } else {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.rotate(-0.45 + Math.sin(elapsedSec * 3) * 0.15);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.34)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(13, 0);
      ctx.stroke();
    } else {
      // Spinning alpine gold coin
      const scaleX = 0.45 + 0.55 * Math.abs(Math.cos(elapsedSec * 4 + c.x * 0.02));
      ctx.scale(scaleX, 1);
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(-2, -2, c.r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawLlama(ctx, l, state) {
    ctx.save();
    const surf = sampleTerrain(state, l.x);
    ctx.translate(l.x, l.y);
    ctx.rotate(surf.angle * 0.7);
    const gallop = Math.sin(l.phase) * 5;

    // Legs
    ctx.strokeStyle = '#2c3642';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-9, -8); ctx.lineTo(-12 - gallop, 1);
    ctx.moveTo(-4, -8); ctx.lineTo(-4 + gallop, 1);
    ctx.moveTo(6, -8);  ctx.lineTo(9 - gallop, 1);
    ctx.moveTo(10, -8); ctx.lineTo(13 + gallop, 1);
    ctx.stroke();

    // Woolly body
    ctx.fillStyle = l.color;
    ctx.beginPath();
    ctx.ellipse(0, -14, 15, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Long llama neck & head
    ctx.strokeStyle = l.color;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(11, -16);
    ctx.lineTo(17, -31);
    ctx.stroke();
    ctx.fillStyle = '#2d3748';
    ctx.beginPath();
    ctx.ellipse(20, -32, 6, 3.8, -0.1, 0, Math.PI * 2);
    ctx.fill();
    // Ears
    ctx.beginPath();
    ctx.moveTo(16, -34); ctx.lineTo(14, -42); ctx.lineTo(19, -36);
    ctx.fill();
    // Little fluffy tail
    ctx.fillStyle = l.color;
    ctx.beginPath();
    ctx.arc(-15, -16, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawScarf(ctx, state) {
    const r = state.rider;
    const nodes = r.scarfNodes;
    if (nodes.length < 2) return;
    const boosted = r.boostTimer > 0 || r.grinding !== null;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (boosted) {
      const glowColor = r.grinding ? '#38bdf8' : '#fde047';
      if (typeof window !== 'undefined' && window.GamesParkGraphics && typeof window.GamesParkGraphics.drawGlow === 'function') {
        window.GamesParkGraphics.drawGlow(ctx, nodes[0].x, nodes[0].y, 24, glowColor, 0.42);
      }
      const prevComp = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = r.grinding ? 'rgba(56, 189, 248, 0.34)' : 'rgba(253, 224, 71, 0.34)';
      ctx.lineWidth = 13;
      ctx.beginPath();
      ctx.moveTo(nodes[0].x, nodes[0].y);
      for (let i = 1; i < nodes.length; i++) {
        ctx.lineTo(nodes[i].x, nodes[i].y);
      }
      ctx.stroke();
      ctx.globalCompositeOperation = prevComp;
    }

    for (let i = 0; i < nodes.length - 1; i++) {
      const t = i / (nodes.length - 1);
      ctx.lineWidth = Math.max(1.5, (1 - t * 0.72) * (boosted ? 7.5 : 5.6));
      ctx.strokeStyle = boosted
        ? (r.grinding ? (i % 2 === 0 ? '#38bdf8' : '#e0f2fe') : (i % 2 === 0 ? '#fde047' : '#fb7185'))
        : (i % 2 === 0 ? '#dc2626' : '#f43f5e');
      ctx.beginPath();
      ctx.moveTo(nodes[i].x, nodes[i].y);
      ctx.lineTo(nodes[i + 1].x, nodes[i + 1].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawRider(ctx, state) {
    const r = state.rider;
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.angle);

    // Glowing aura when scarf boost or grinding is active
    if (r.boostTimer > 0 || r.grinding) {
      const aura = ctx.createRadialGradient(0, -14, 3, 0, -14, 34);
      aura.addColorStop(0, r.grinding ? 'rgba(56, 189, 248, 0.55)' : 'rgba(253, 224, 71, 0.5)');
      aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -14, 34, 0, Math.PI * 2);
      ctx.fill();
    }

    // Snowboard
    ctx.strokeStyle = r.boostTimer > 0 ? '#fde047' : '#ef4444';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-17, -1);
    ctx.quadraticCurveTo(0, 1, 18, -3);
    ctx.stroke();

    // Rider crouch / flip pose
    const tuck = r.flipping || r.tucking ? 5 : 0;
    ctx.strokeStyle = '#112233';
    ctx.lineWidth = 4.6;
    ctx.lineJoin = 'round';
    // Legs
    ctx.beginPath();
    ctx.moveTo(-7, -3);
    ctx.lineTo(-2, -13 + tuck);
    ctx.lineTo(7, -3);
    ctx.stroke();
    // Poncho / Torso
    ctx.fillStyle = '#162c3f';
    ctx.beginPath();
    ctx.moveTo(-9, -11 + tuck);
    ctx.lineTo(2, -26 + tuck);
    ctx.lineTo(9, -12 + tuck);
    ctx.closePath();
    ctx.fill();
    // Arms
    ctx.strokeStyle = '#162c3f';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-1, -21 + tuck);
    ctx.lineTo(11, -18 + tuck);
    ctx.moveTo(-1, -21 + tuck);
    ctx.lineTo(-10, -16 + tuck);
    ctx.stroke();
    // Head + pointed alpine hat
    ctx.fillStyle = '#112233';
    ctx.beginPath();
    ctx.arc(2, -30 + tuck, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-4, -32 + tuck);
    ctx.lineTo(8, -32 + tuck);
    ctx.lineTo(0, -40 + tuck);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  _drawSnowfall(ctx, W, H, state) {
    const gfx = typeof window !== 'undefined' ? window.GamesParkGraphics : null;
    const rainMult = gfx && typeof gfx.getProfile === 'function' ? gfx.getProfile().rainMultiplier : 1;
    const activeCount = Math.max(1, Math.min(this.snow.length, Math.floor(lerp(58, 185, state.stormIntensity) * rainMult)));
    const t = state.elapsedSec;
    const windSpeed = lerp(0.06, 0.55, state.stormIntensity);

    ctx.save();
    if (state.stormIntensity > 0.55) {
      const streakDx = -12 * state.stormIntensity;
      ctx.strokeStyle = 'rgba(240, 248, 255, 0.52)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < activeCount; i++) {
        const f = this.snow[i];
        const sx = (((f.x - t * windSpeed * f.depth) % 1) + 1) % 1 * W + Math.sin(t * 2 + f.phase) * 6;
        const sy = (((f.y + t * f.speed * f.depth) % 1) + 1) % 1 * H;
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + streakDx, sy + 6);
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
      ctx.beginPath();
      for (let i = 0; i < activeCount; i++) {
        const f = this.snow[i];
        const sx = (((f.x - t * windSpeed * f.depth) % 1) + 1) % 1 * W + Math.sin(t * 2 + f.phase) * 6;
        const sy = (((f.y + t * f.speed * f.depth) % 1) + 1) % 1 * H;
        ctx.moveTo(sx + f.r, sy);
        ctx.arc(sx, sy, f.r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    ctx.restore();
  }
}
