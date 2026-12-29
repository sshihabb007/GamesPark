// Unruly Heroes: Jade Path — High-Graphics Painterly Canvas2D Renderer

const THEMES = {
  vermilion: {
    skyStops: [
      [0.0, '#a62612'],
      [0.32, '#de4c1c'],
      [0.64, '#ff8e36'],
      [0.88, '#ffd272'],
      [1.0, '#ff6e26'],
    ],
    sunCore: '#fffde7',
    sunMid: '#ffe066',
    sunGlow: 'rgba(255, 166, 62, 0.42)',
    mountainFar: '#99361d',
    mountainSnow: 'rgba(255, 224, 178, 0.42)',
    mountainMid: '#5c1f13',
    mountainNear: '#2f1009',
    canyonMistTop: 'rgba(255, 130, 52, 0)',
    canyonMistBottom: 'rgba(255, 92, 32, 0.78)',
    cliffTop: '#f5b86e',
    cliffBody: '#2b110a',
    cliffShade: '#180906',
    fgInk: '#130604',
  },
  pagoda: {
    skyStops: [
      [0.0, '#5a1626'],
      [0.34, '#b83726'],
      [0.66, '#f28238'],
      [0.88, '#ffd480'],
      [1.0, '#e85a26'],
    ],
    sunCore: '#fff8dc',
    sunMid: '#ffd166',
    sunGlow: 'rgba(255, 146, 72, 0.38)',
    mountainFar: '#7b2a2d',
    mountainSnow: 'rgba(255, 214, 176, 0.36)',
    mountainMid: '#46181e',
    mountainNear: '#230b0f',
    canyonMistTop: 'rgba(248, 122, 68, 0)',
    canyonMistBottom: 'rgba(232, 82, 38, 0.72)',
    cliffTop: '#efb172',
    cliffBody: '#260e0e',
    cliffShade: '#140708',
    fgInk: '#100507',
  },
  sungate: {
    skyStops: [
      [0.0, '#3d0b10'],
      [0.3, '#9e1e15'],
      [0.62, '#e8511b'],
      [0.86, '#ffbb44'],
      [1.0, '#d93814'],
    ],
    sunCore: '#fffbe6',
    sunMid: '#ffc83b',
    sunGlow: 'rgba(255, 108, 28, 0.5)',
    mountainFar: '#781d15',
    mountainSnow: 'rgba(255, 200, 128, 0.34)',
    mountainMid: '#44110c',
    mountainNear: '#210705',
    canyonMistTop: 'rgba(255, 92, 28, 0)',
    canyonMistBottom: 'rgba(220, 48, 18, 0.82)',
    cliffTop: '#f5a553',
    cliffBody: '#240b08',
    cliffShade: '#120504',
    fgInk: '#0f0403',
  },
};

export class UnrulyRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.cssWidth = 960;
    this.cssHeight = 540;
    this.dpr = 1;
    this.viewW = 960;
    this.viewH = 540;
    this.scale = 1;
    this.worldOffsetY = 0;

    // Deterministic decorative silhouettes for foreground reeds & distant mountains
    this.reeds = [];
    for (let i = 0; i < 65; i += 1) {
      this.reeds.push({
        x: i * 95 + ((i * 37) % 45),
        h: 34 + ((i * 29) % 52),
        lean: ((i % 5) - 2) * 0.08,
        hasSeed: i % 2 === 0,
        thick: i % 4 === 0 ? 3.2 : 2.1,
      });
    }
    this.fgBranches = [
      { x: 1120, side: 'top', size: 1.0 },
      { x: 2250, side: 'bottom', size: 1.15 },
      { x: 3420, side: 'top', size: 0.95 },
      { x: 4580, side: 'bottom', size: 1.1 },
    ];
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
    const size = window.GamesParkLandscape
      ? window.GamesParkLandscape.getStageSize(stageEl)
      : { width: stageEl.clientWidth || window.innerWidth, height: stageEl.clientHeight || window.innerHeight };

    this.cssWidth = Math.max(320, Math.round(size.width || window.innerWidth));
    this.cssHeight = Math.max(240, Math.round(size.height || window.innerHeight));
    this.dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.cssWidth * this.dpr);
    this.canvas.height = Math.round(this.cssHeight * this.dpr);

    const insets = window.GamesParkLandscape && typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
      ? window.GamesParkLandscape.getSafePlayInsets()
      : { top: 0, bottom: 0, left: 0, right: 0 };

    if (this.cssWidth >= this.cssHeight) {
      // Landscape: crisp 540px vertical reference frame
      this.scale = this.cssHeight / 540;
      this.viewW = this.cssWidth / this.scale;
      this.viewH = 540;
      this.worldOffsetY = insets.bottom > 0 ? -Math.round((insets.bottom * 0.56) / this.scale) : 0;
    } else {
      // Portrait (e.g. 390x844, 820x1180): keep comfortable horizontal sightline!
      this.scale = Math.min(this.cssHeight / 540, this.cssWidth / 560);
      this.viewW = this.cssWidth / this.scale;
      this.viewH = this.cssHeight / this.scale;
      this.worldOffsetY = (this.viewH - 540) * 0.44;
    }
  }

  render(engine) {
    if (!this._gfxUnsub && window.GamesParkGraphics?.onChange) this._bindGraphics();
    const ctx = this.ctx;
    if (!ctx) return;

    const theme = THEMES[engine.stage.theme] || THEMES.vermilion;
    const t = engine.time;

    ctx.save();
    ctx.setTransform(this.dpr * this.scale, 0, 0, this.dpr * this.scale, 0, 0);

    const insets = window.GamesParkLandscape && typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
      ? window.GamesParkLandscape.getSafePlayInsets()
      : { top: 0, bottom: 0, left: 0, right: 0 };
    if (this.cssWidth >= this.cssHeight) {
      this.worldOffsetY = insets.bottom > 0 ? -Math.round((insets.bottom * 0.56) / this.scale) : 0;
    }
    const leftLeadWorld = insets.left > 0 ? Math.round(((insets.left + 20) / this.scale) * 0.55) : 0;

    // Responsive camera adjustment for narrow or ultra-wide viewports
    let camX = engine.camera.x;
    if (this.viewW < 920) {
      if (engine.bossArenaLocked && engine.stage.bossArena) {
        const center = (engine.stage.bossArena.leftX + engine.stage.bossArena.rightX) * 0.5;
        const focus = engine.hero.x * 0.65 + center * 0.35;
        camX = Math.max(
          engine.stage.bossArena.leftX - 20,
          Math.min(engine.stage.bossArena.rightX - this.viewW + 20, focus - this.viewW * 0.5)
        );
      } else {
        const desired = engine.hero.x - this.viewW * 0.34;
        camX = Math.max(-leftLeadWorld, Math.min(engine.stage.length - this.viewW, desired));
      }
    } else if (engine.bossArenaLocked) {
      camX = Math.max(0, Math.min(Math.max(0, engine.stage.length - this.viewW), camX));
    } else {
      const shifted = camX - (leftLeadWorld > 0 ? leftLeadWorld * Math.max(0, 1 - Math.max(0, camX) / 260) : 0);
      camX = Math.max(-leftLeadWorld, Math.min(Math.max(-leftLeadWorld, engine.stage.length - this.viewW), shifted));
    }

    const camY = engine.camera.y - this.worldOffsetY;
    const bottomWorldY = camY + this.viewH + 80;
    const minWorldX = Math.min(0, camX) - 60;
    const shakeX = engine.shakeX;
    const shakeY = engine.shakeY;

    // 1. Fiery Vermilion-Amber Sunset Sky & Blazing Low Sun Orb
    this._drawSkyAndSun(ctx, theme, engine.stage.theme, camX, t);

    // 2. Painterly Misty Ink-Wash Mountains, Distant Pagodas & Dead Pine Spires
    this._drawParallaxMountains(ctx, theme, engine.stage.theme, camX, t);

    // 3. Glowing Sunset Canyon Haze rising from chasm
    this._drawCanyonMist(ctx, theme);

    // 4. World-Space Layer
    ctx.save();
    ctx.translate(-camX + shakeX, -camY + shakeY);

    this._drawBackgroundProps(ctx, engine, theme, t);
    this._drawPlatforms(ctx, engine, theme, t, bottomWorldY, minWorldX);
    this._drawBossBarrier(ctx, engine, t);
    this._drawCheckpoints(ctx, engine, t);
    this._drawShrines(ctx, engine, t);
    this._drawCoins(ctx, engine, t);
    this._drawJadeOrbs(ctx, engine, t);
    this._drawPickups(ctx, engine, t);
    this._drawEnemies(ctx, engine, t);
    this._drawBoss(ctx, engine, t);
    this._drawHero(ctx, engine, t);
    this._drawSlashes(ctx, engine);
    this._drawProjectiles(ctx, engine, t);
    this._drawShockwaves(ctx, engine, t);
    this._drawParticles(ctx, engine);
    this._drawFloatingTexts(ctx, engine);

    ctx.restore();

    // 5. Fast-Scrolling Dark Silhouette Foreground Reeds & Twisted Branches (Frame 1 signature!)
    this._drawForegroundSilhouettes(ctx, theme, camX, t);

    // 6. Subtle Painterly Warm Sunset Vignette
    this._drawVignette(ctx);

    ctx.restore();
  }

  _drawSkyAndSun(ctx, theme, stageTheme, camX, t) {
    const W = this.viewW;
    const H = this.viewH;

    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    for (const [stop, color] of theme.skyStops) {
      skyGrad.addColorStop(stop, color);
    }
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // Blazing Low Sun Orb (upper-left like Frame 2, or colossal centered eclipse sun in Stage 3!)
    const sunX = stageTheme === 'sungate'
      ? W * 0.56 - (camX * 0.02) % 60
      : Math.max(108, W * 0.14) - (camX * 0.015) % 40;
    const sunY = this.worldOffsetY + (stageTheme === 'sungate' ? 185 : 178);
    const sunR = stageTheme === 'sungate' ? 98 : 66;

    // Multi-ring radial solar bloom
    const glow = ctx.createRadialGradient(sunX, sunY, sunR * 0.25, sunX, sunY, sunR * 4.2);
    glow.addColorStop(0, theme.sunCore);
    glow.addColorStop(0.24, theme.sunMid);
    glow.addColorStop(0.55, theme.sunGlow);
    glow.addColorStop(1, 'rgba(255, 110, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Crisp luminous sun disc
    const disc = ctx.createRadialGradient(sunX, sunY - sunR * 0.15, 6, sunX, sunY, sunR);
    disc.addColorStop(0, theme.sunCore);
    disc.addColorStop(0.7, theme.sunMid);
    disc.addColorStop(1, 'rgba(255, 180, 68, 0.85)');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();

    // Soft painterly ink-sunset cloud bands drifting slowly
    ctx.save();
    for (let i = 0; i < 6; i += 1) {
      const cx = (((i * 270) - camX * 0.04 - t * (6 + i * 1.4)) % (W + 420) + (W + 420)) % (W + 420) - 210;
      const cy = this.worldOffsetY + 58 + (i % 3) * 58;
      const cw = 180 + (i % 3) * 65;
      const ch = 22 + (i % 2) * 12;
      const cloudGrad = ctx.createLinearGradient(cx, cy - ch, cx, cy + ch);
      cloudGrad.addColorStop(0, 'rgba(116, 26, 14, 0.3)');
      cloudGrad.addColorStop(1, 'rgba(255, 168, 84, 0.08)');
      ctx.fillStyle = cloudGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw * 0.5, ch, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + cw * 0.24, cy - 6, cw * 0.34, ch * 0.8, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - cw * 0.22, cy + 4, cw * 0.3, ch * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawParallaxMountains(ctx, theme, stageTheme, camX, t) {
    const W = this.viewW;
    const baseY = this.worldOffsetY + 465;

    // Layer A: Monumental Misty Ink-Wash Central Spire (Frame 2 signature mountain!)
    const farShift = -(camX * 0.08);
    ctx.save();
    for (let rep = -1; rep <= 2; rep += 1) {
      const ox = rep * 1040 + (farShift % 1040);

      // Tall jagged calligraphic peak
      ctx.fillStyle = theme.mountainFar;
      ctx.beginPath();
      ctx.moveTo(ox + 260, baseY + 120);
      ctx.lineTo(ox + 385, baseY - 195);
      ctx.lineTo(ox + 455, baseY - 258);
      ctx.lineTo(ox + 515, baseY - 375);
      ctx.lineTo(ox + 575, baseY - 335);
      ctx.lineTo(ox + 645, baseY - 210);
      ctx.lineTo(ox + 760, baseY + 120);
      ctx.closePath();
      ctx.fill();

      // Sunlit snow / mist shoulder highlight on the monumental peak (matching Frame 2!)
      ctx.fillStyle = theme.mountainSnow;
      ctx.beginPath();
      ctx.moveTo(ox + 448, baseY - 252);
      ctx.lineTo(ox + 515, baseY - 375);
      ctx.lineTo(ox + 575, baseY - 335);
      ctx.lineTo(ox + 545, baseY - 220);
      ctx.lineTo(ox + 485, baseY - 188);
      ctx.closePath();
      ctx.fill();

      // Calligraphic dark ink rock crevices on peak
      ctx.fillStyle = theme.mountainMid;
      ctx.beginPath();
      ctx.moveTo(ox + 498, baseY - 320);
      ctx.lineTo(ox + 528, baseY - 270);
      ctx.lineTo(ox + 494, baseY - 210);
      ctx.lineTo(ox + 462, baseY - 245);
      ctx.closePath();
      ctx.fill();

      // Secondary rocky dome on left
      ctx.fillStyle = theme.mountainFar;
      ctx.beginPath();
      ctx.moveTo(ox + 70, baseY + 120);
      ctx.lineTo(ox + 185, baseY - 150);
      ctx.lineTo(ox + 255, baseY - 172);
      ctx.lineTo(ox + 335, baseY + 120);
      ctx.closePath();
      ctx.fill();

      // Distant silhouetted curved Chinese Pagoda on ridge
      this._drawDistantPagoda(ctx, ox + 845, baseY - 115, 0.85, theme.mountainMid);
      if (stageTheme === 'pagoda') {
        this._drawDistantPagoda(ctx, ox + 218, baseY - 168, 0.72, theme.mountainMid);
      }
    }
    ctx.restore();

    // Layer B: Mid-distant jagged rock spires & bare silhouette dead trees (Frame 2 right side)
    const midShift = -(camX * 0.2);
    ctx.save();
    ctx.fillStyle = theme.mountainMid;
    ctx.globalAlpha = 0.72;
    for (let rep = -1; rep <= 3; rep += 1) {
      const ox = rep * 760 + (midShift % 760);
      ctx.beginPath();
      ctx.moveTo(ox - 40, baseY + 140);
      ctx.lineTo(ox + 65, baseY - 95);
      ctx.lineTo(ox + 165, baseY - 40);
      ctx.lineTo(ox + 265, baseY - 145);
      ctx.lineTo(ox + 380, baseY - 65);
      ctx.lineTo(ox + 515, baseY - 125);
      ctx.lineTo(ox + 640, baseY - 52);
      ctx.lineTo(ox + 760, baseY + 140);
      ctx.closePath();
      ctx.fill();

      // Tall jagged withered cliff tree snags silhouetted against amber mist
      this._drawWitheredSnag(ctx, ox + 668, baseY - 45, 138, theme.mountainNear);
      this._drawWitheredSnag(ctx, ox + 716, baseY - 22, 92, theme.mountainNear);
    }
    ctx.restore();

    // Subtle mist veil between mountains and playable world
    const mistBand = ctx.createLinearGradient(0, baseY - 160, 0, baseY + 10);
    mistBand.addColorStop(0, 'rgba(255, 146, 68, 0)');
    mistBand.addColorStop(0.6, 'rgba(255, 128, 52, 0.22)');
    mistBand.addColorStop(1, 'rgba(255, 100, 36, 0.45)');
    ctx.fillStyle = mistBand;
    ctx.fillRect(0, baseY - 160, W, 175);

    // Floating distant golden paper-lantern specks in Pagoda stage
    if (stageTheme === 'pagoda') {
      ctx.save();
      for (let i = 0; i < 10; i += 1) {
        const lx = (((i * 155) - camX * 0.14) % (W + 120) + (W + 120)) % (W + 120) - 60;
        const ly = this.worldOffsetY + 120 + (i % 4) * 58 + Math.sin(t * 1.4 + i) * 9;
        ctx.fillStyle = 'rgba(255, 224, 130, 0.65)';
        ctx.beginPath();
        ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawDistantPagoda(ctx, x, baseY, s, color) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(s, s);
    ctx.fillStyle = color;
    for (let tier = 0; tier < 3; tier += 1) {
      const ty = -tier * 30;
      const tw = 46 - tier * 10;
      ctx.fillRect(-tw * 0.45, ty - 22, tw * 0.9, 24);
      // Sweeping upturned roof eaves
      ctx.beginPath();
      ctx.moveTo(-tw * 0.92, ty - 16);
      ctx.quadraticCurveTo(0, ty - 34, tw * 0.92, ty - 16);
      ctx.lineTo(tw * 0.62, ty - 10);
      ctx.lineTo(-tw * 0.62, ty - 10);
      ctx.closePath();
      ctx.fill();
    }
    // Finial spire
    ctx.fillRect(-2, -108, 4, 24);
    ctx.restore();
  }

  _drawWitheredSnag(ctx, x, baseY, height, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(x, baseY + 60);
    ctx.quadraticCurveTo(x - 6, baseY - height * 0.4, x - 12, baseY - height);
    ctx.stroke();

    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x - 6, baseY - height * 0.45);
    ctx.lineTo(x - 32, baseY - height * 0.56);
    ctx.moveTo(x - 9, baseY - height * 0.72);
    ctx.lineTo(x + 18, baseY - height * 0.8);
    ctx.stroke();
    ctx.restore();
  }

  _drawCanyonMist(ctx, theme) {
    const W = this.viewW;
    const H = this.viewH;
    const mistY = this.worldOffsetY + 340;
    const grad = ctx.createLinearGradient(0, mistY, 0, H);
    grad.addColorStop(0, theme.canyonMistTop);
    grad.addColorStop(1, theme.canyonMistBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, mistY, W, H - mistY);
  }

  _drawBackgroundProps(ctx, engine, theme, t) {
    for (const prop of engine.stage.props || []) {
      if (prop.kind === 'stoneShrineGlow') {
        this._drawGlowingStoneShrineProp(ctx, prop.x, prop.y, t);
      } else if (prop.kind === 'pineTree') {
        this._drawCliffPine(ctx, prop.x, prop.y, theme);
      } else if (prop.kind === 'jadeGate') {
        this._drawJadeGoalGate(ctx, prop.x, prop.y, t);
      } else if (prop.kind === 'sunGateArch') {
        this._drawSunGateArch(ctx, prop.x, prop.y, t, Boolean(engine.boss && engine.boss.active));
      }
    }
  }

  // Direct visual homage to Frame 1's glowing carved guardian spirit shrine!
  _drawGlowingStoneShrineProp(ctx, x, y, t) {
    const pulse = 0.88 + Math.sin(t * 4.2) * 0.12;
    ctx.save();
    ctx.translate(x, y);

    // Warm radiant golden halo behind shrine
    const aura = ctx.createRadialGradient(0, -34, 8, 0, -34, 72 * pulse);
    aura.addColorStop(0, 'rgba(255, 240, 170, 0.85)');
    aura.addColorStop(0.45, 'rgba(255, 160, 48, 0.42)');
    aura.addColorStop(1, 'rgba(255, 100, 24, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -34, 72 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Carved translucent golden-stone shrine silhouette
    const bodyGrad = ctx.createLinearGradient(0, -68, 0, 0);
    bodyGrad.addColorStop(0, '#c29848');
    bodyGrad.addColorStop(0.5, '#f2ca68');
    bodyGrad.addColorStop(1, '#61411d');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.lineTo(-22, -46);
    ctx.quadraticCurveTo(-18, -62, 0, -66);
    ctx.quadraticCurveTo(18, -62, 22, -46);
    ctx.lineTo(26, 0);
    ctx.closePath();
    ctx.fill();

    // Little carved guardian cap on top
    ctx.fillStyle = '#5c3c1b';
    ctx.fillRect(-10, -72, 20, 8);

    // Glowing inner sanctuary hearth flame
    const flame = ctx.createRadialGradient(0, -18, 2, 0, -22, 22);
    flame.addColorStop(0, '#fffde7');
    flame.addColorStop(0.5, '#ffab40');
    flame.addColorStop(1, 'rgba(230, 74, 25, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.arc(0, -20, 22 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawCliffPine(ctx, x, y, theme) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = theme.cliffShade;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-18, -58, 12, -112);
    ctx.quadraticCurveTo(32, -148, 66, -158);
    ctx.stroke();

    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-4, -70);
    ctx.quadraticCurveTo(-45, -88, -74, -80);
    ctx.moveTo(10, -110);
    ctx.quadraticCurveTo(-24, -138, -56, -134);
    ctx.stroke();

    // Layered ink-wash pine foliage pads with warm sunset top rim
    const pads = [
      [-66, -86, 46, 13],
      [-42, -138, 42, 12],
      [62, -162, 54, 15],
      [14, -144, 44, 13],
    ];
    for (const [px, py, rx, ry] of pads) {
      ctx.fillStyle = '#1b0b07';
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 168, 76, 0.35)';
      ctx.beginPath();
      ctx.ellipse(px, py - ry * 0.45, rx * 0.78, ry * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawJadeGoalGate(ctx, x, y, t) {
    const pulse = 0.85 + Math.sin(t * 4) * 0.15;
    ctx.save();
    ctx.translate(x, y);

    // Radiant Jade Portal Vortex inside gate
    const portal = ctx.createRadialGradient(0, -68, 6, 0, -68, 66 * pulse);
    portal.addColorStop(0, 'rgba(210, 255, 240, 0.92)');
    portal.addColorStop(0.45, 'rgba(52, 216, 173, 0.55)');
    portal.addColorStop(1, 'rgba(17, 138, 109, 0)');
    ctx.fillStyle = portal;
    ctx.beginPath();
    ctx.arc(0, -68, 66 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Twin Vermilion Temple Pillars
    ctx.fillStyle = '#8f1e14';
    ctx.fillRect(-52, -138, 14, 138);
    ctx.fillRect(38, -138, 14, 138);
    ctx.fillStyle = '#ffd564';
    ctx.fillRect(-56, -12, 22, 12);
    ctx.fillRect(34, -12, 22, 12);

    // Crossbeams & Curved Pagoda Roof
    ctx.fillStyle = '#b82918';
    ctx.fillRect(-66, -122, 132, 12);
    ctx.fillStyle = '#240b08';
    ctx.beginPath();
    ctx.moveTo(-88, -142);
    ctx.quadraticCurveTo(0, -172, 88, -142);
    ctx.lineTo(68, -130);
    ctx.lineTo(-68, -130);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffd564';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Jade Seal Plaque
    ctx.fillStyle = '#18a883';
    ctx.fillRect(-16, -134, 32, 22);
    ctx.strokeStyle = '#ffe57f';
    ctx.strokeRect(-16, -134, 32, 22);
    ctx.restore();
  }

  _drawSunGateArch(ctx, x, y, t, bossActive) {
    ctx.save();
    ctx.translate(x, y);

    // Giant ancient carved shrine gate framing the Sun-Gate Boss Arena
    const glow = ctx.createRadialGradient(0, -160, 20, 0, -160, 210);
    glow.addColorStop(0, bossActive ? 'rgba(255, 92, 28, 0.38)' : 'rgba(255, 204, 92, 0.34)');
    glow.addColorStop(1, 'rgba(255, 92, 28, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -160, 210, 0, Math.PI * 2);
    ctx.fill();

    // Giant stone temple pillars
    ctx.fillStyle = '#2d0f0a';
    ctx.fillRect(-235, -310, 32, 310);
    ctx.fillRect(203, -310, 32, 310);

    // Top lintel & curved temple roof
    ctx.fillStyle = '#1f0906';
    ctx.beginPath();
    ctx.moveTo(-290, -316);
    ctx.quadraticCurveTo(0, -372, 290, -316);
    ctx.lineTo(255, -292);
    ctx.lineTo(-255, -292);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 184, 72, 0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Blazing solar rune crest at top center
    ctx.strokeStyle = bossActive ? '#ff6d00' : '#ffe082';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, -318, 22 + Math.sin(t * 5) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawPlatforms(ctx, engine, theme, t, bottomWorldY = 660, minWorldX = 0) {
    for (const p of engine.stage.platforms) {
      if (p.type === 'cliff' || p.type === 'shrineFloor') {
        this._drawCliffPlatform(ctx, p, theme, bottomWorldY, minWorldX);
      } else if (p.type === 'trestle') {
        this._drawBambooTrestle(ctx, p, t);
      } else if (p.type === 'pagoda') {
        this._drawPagodaRoofPlatform(ctx, p, t);
      } else if (p.type === 'lanternBridge') {
        this._drawLanternBridge(ctx, p, t);
      }
    }
  }

  _drawCliffPlatform(ctx, p, theme, bottomWorldY = 660, minWorldX = 0) {
    ctx.save();
    const drawX = p.x <= 20 && minWorldX < p.x ? minWorldX : p.x;
    const drawW = p.w + (p.x - drawX);
    const drawH = Math.max(p.h, bottomWorldY - p.y);
    // Rugged silhouette rock body
    const bodyGrad = ctx.createLinearGradient(drawX, p.y, drawX, p.y + Math.max(180, drawH));
    bodyGrad.addColorStop(0, '#4a2114');
    bodyGrad.addColorStop(0.28, theme.cliffBody);
    bodyGrad.addColorStop(1, theme.cliffShade);
    ctx.fillStyle = bodyGrad;

    ctx.beginPath();
    ctx.moveTo(drawX - 4, p.y + 10);
    ctx.lineTo(drawX + 8, p.y);
    ctx.lineTo(drawX + drawW - 8, p.y);
    ctx.lineTo(drawX + drawW + 4, p.y + 12);
    ctx.lineTo(drawX + drawW - 10, p.y + drawH);
    ctx.lineTo(drawX + 10, p.y + drawH);
    ctx.closePath();
    ctx.fill();

    // Sunlit golden-ochre earthen/stone top rim (matching Frames 1 & 2 sunlit cliff crust!)
    const rimGrad = ctx.createLinearGradient(drawX, p.y, drawX, p.y + 16);
    rimGrad.addColorStop(0, theme.cliffTop);
    rimGrad.addColorStop(0.65, '#c46c31');
    rimGrad.addColorStop(1, 'rgba(60, 22, 12, 0)');
    ctx.fillStyle = rimGrad;
    ctx.fillRect(drawX + 4, p.y, drawW - 8, 15);

    // Carved stone inlay for Boss Shrine floor
    if (p.type === 'shrineFloor') {
      ctx.strokeStyle = 'rgba(255, 198, 92, 0.45)';
      ctx.lineWidth = 2;
      for (let x = drawX + 20; x < drawX + drawW - 20; x += 56) {
        ctx.strokeRect(x, p.y + 6, 44, 14);
      }
    } else {
      // Painterly timber edge & mossy pebbles along cliff top
      ctx.fillStyle = '#29110a';
      for (let x = drawX + 16; x < drawX + drawW - 20; x += 48) {
        ctx.beginPath();
        ctx.ellipse(x, p.y + 4, 8, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle hanging dark vines/roots off cliff edges
      ctx.strokeStyle = '#1b0b06';
      ctx.lineWidth = 2.4;
      for (let x = drawX + 28; x < drawX + drawW - 24; x += 92) {
        ctx.beginPath();
        ctx.moveTo(x, p.y + 10);
        ctx.quadraticCurveTo(x + 6, p.y + 34, x - 3, p.y + 52);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  // Iconic Unruly Heroes Bamboo & Timber Cliff Scaffolding (Frames 1 & 2!)
  _drawBambooTrestle(ctx, p, t) {
    ctx.save();
    const legDepth = 220;
    const leftX = p.x + 22;
    const rightX = p.x + p.w - 22;

    // Angled wooden/bamboo support stilts descending into canyon mist
    ctx.strokeStyle = '#2d130b';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(leftX, p.y + 12);
    ctx.lineTo(leftX - 18, p.y + legDepth);
    ctx.moveTo(rightX, p.y + 12);
    ctx.lineTo(rightX + 18, p.y + legDepth);
    ctx.stroke();

    // Cross-bracing bamboo poles (X-truss!)
    ctx.strokeStyle = '#3d1c11';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(leftX - 2, p.y + 18);
    ctx.lineTo(rightX + 8, p.y + 105);
    ctx.moveTo(rightX + 2, p.y + 18);
    ctx.lineTo(leftX - 8, p.y + 105);
    ctx.moveTo(leftX - 8, p.y + 92);
    ctx.lineTo(rightX + 10, p.y + 92);
    ctx.stroke();

    // Warm sunset highlight edges on wooden posts
    ctx.strokeStyle = 'rgba(255, 178, 92, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(leftX - 3, p.y + 14);
    ctx.lineTo(leftX - 18, p.y + 150);
    ctx.stroke();

    // Rope lashings at trestle joints
    ctx.fillStyle = '#b8532a';
    const knots = [
      [leftX, p.y + 16],
      [rightX, p.y + 16],
      [(leftX + rightX) * 0.5, p.y + 62],
    ];
    for (const [kx, ky] of knots) {
      ctx.beginPath();
      ctx.ellipse(kx, ky, 7, 5, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fluttering vermilion banner hanging beneath scaffold
    if (p.hasBanner) {
      const bx = p.x + p.w * 0.5;
      const sway = Math.sin(t * 3.8 + p.id) * 10;
      ctx.fillStyle = '#a82214';
      ctx.beginPath();
      ctx.moveTo(bx - 12, p.y + 16);
      ctx.lineTo(bx + 12, p.y + 16);
      ctx.quadraticCurveTo(bx + 10 + sway * 0.6, p.y + 52, bx + 8 + sway, p.y + 84);
      ctx.lineTo(bx + sway * 0.8, p.y + 72);
      ctx.lineTo(bx - 10 + sway, p.y + 84);
      ctx.quadraticCurveTo(bx - 10 + sway * 0.5, p.y + 50, bx - 12, p.y + 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffca62';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Thick rough-hewn wooden deck planks + sunlit golden top crust
    ctx.fillStyle = '#2b120b';
    ctx.beginPath();
    ctx.roundRect(p.x - 4, p.y, p.w + 8, p.h, 5);
    ctx.fill();

    const deckTop = ctx.createLinearGradient(p.x, p.y, p.x, p.y + 8);
    deckTop.addColorStop(0, '#ffd485');
    deckTop.addColorStop(1, '#9c4c22');
    ctx.fillStyle = deckTop;
    ctx.fillRect(p.x, p.y, p.w, 6);

    // Individual lashed plank seams & mossy edge tufts
    ctx.strokeStyle = '#140805';
    ctx.lineWidth = 2;
    for (let x = p.x + 22; x < p.x + p.w - 14; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, p.y + 1);
      ctx.lineTo(x, p.y + p.h - 1);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawPagodaRoofPlatform(ctx, p, t) {
    ctx.save();
    // Sweeping dark-lacquer upturned Chinese pagoda eaves
    ctx.fillStyle = '#240b0b';
    ctx.beginPath();
    ctx.moveTo(p.x - 18, p.y + 2);
    ctx.quadraticCurveTo(p.x + p.w * 0.5, p.y - 6, p.x + p.w + 18, p.y + 2);
    ctx.lineTo(p.x + p.w + 4, p.y + p.h + 4);
    ctx.lineTo(p.x - 4, p.y + p.h + 4);
    ctx.closePath();
    ctx.fill();

    // Sunlit golden ridge edge
    ctx.strokeStyle = '#ffca66';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x - 16, p.y + 1);
    ctx.quadraticCurveTo(p.x + p.w * 0.5, p.y - 5, p.x + p.w + 16, p.y + 1);
    ctx.stroke();

    // Vermilion decorative beam & two hanging warm lanterns beneath eaves
    ctx.fillStyle = '#992216';
    ctx.fillRect(p.x + 14, p.y + p.h + 2, p.w - 28, 10);

    const lanternXs = [p.x + 12, p.x + p.w - 12];
    for (const lx of lanternXs) {
      const sway = Math.sin(t * 3.2 + lx * 0.03) * 3;
      ctx.strokeStyle = '#ffd564';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(lx, p.y + p.h + 2);
      ctx.lineTo(lx + sway, p.y + p.h + 20);
      ctx.stroke();

      const glow = ctx.createRadialGradient(lx + sway, p.y + p.h + 26, 2, lx + sway, p.y + p.h + 26, 22);
      glow.addColorStop(0, '#fff5c0');
      glow.addColorStop(0.5, 'rgba(255, 136, 40, 0.7)');
      glow.addColorStop(1, 'rgba(255, 92, 24, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx + sway, p.y + p.h + 26, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ff7029';
      ctx.beginPath();
      ctx.ellipse(lx + sway, p.y + p.h + 26, 6, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawLanternBridge(ctx, p, t) {
    ctx.save();
    const bob = Math.sin(t * 5 + p.id) * 2;

    // Glowing emerald-amber levitation aura beneath moving spirit-lantern platform
    const aura = ctx.createRadialGradient(p.x + p.w * 0.5, p.y + 22, 8, p.x + p.w * 0.5, p.y + 22, p.w * 0.65);
    aura.addColorStop(0, 'rgba(255, 224, 130, 0.6)');
    aura.addColorStop(0.55, 'rgba(52, 216, 173, 0.28)');
    aura.addColorStop(1, 'rgba(52, 216, 173, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(p.x + p.w * 0.5, p.y + 22, p.w * 0.65, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lacquer deck
    ctx.fillStyle = '#33120b';
    ctx.beginPath();
    ctx.roundRect(p.x, p.y, p.w, p.h, 6);
    ctx.fill();
    ctx.fillStyle = '#ffd564';
    ctx.fillRect(p.x + 3, p.y, p.w - 6, 4);

    // Twin spirit lanterns floating under deck
    for (const lx of [p.x + 24, p.x + p.w - 24]) {
      ctx.fillStyle = '#34d8ad';
      ctx.beginPath();
      ctx.arc(lx, p.y + p.h + 10 + bob, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fffde7';
      ctx.beginPath();
      ctx.arc(lx, p.y + p.h + 10 + bob, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawBossBarrier(ctx, engine, t) {
    if (!engine.bossArenaLocked || !engine.stage.bossArena) return;
    const bx = engine.stage.bossArena.leftX;
    const by = engine.stage.bossArena.floorY;
    ctx.save();
    const grad = ctx.createLinearGradient(bx - 14, by - 320, bx + 14, by - 320);
    grad.addColorStop(0, 'rgba(255, 72, 24, 0)');
    grad.addColorStop(0.5, `rgba(255, 118, 46, ${0.5 + Math.sin(t * 9) * 0.18})`);
    grad.addColorStop(1, 'rgba(255, 72, 24, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(bx - 16, by - 340, 32, 340);
    ctx.restore();
  }

  _drawCheckpoints(ctx, engine, t) {
    for (const cp of engine.checkpoints) {
      ctx.save();
      ctx.translate(cp.x, cp.y);

      // Stone pedestal & dragon lantern post
      ctx.fillStyle = '#331810';
      ctx.fillRect(-18, -14, 36, 14);
      ctx.fillRect(-7, -76, 14, 62);
      ctx.fillStyle = '#240f0a';
      ctx.beginPath();
      ctx.moveTo(-26, -74);
      ctx.quadraticCurveTo(0, -96, 26, -74);
      ctx.closePath();
      ctx.fill();

      if (cp.activated) {
        const pulse = 0.88 + Math.sin(t * 7) * 0.14;
        const glow = ctx.createRadialGradient(0, -60, 4, 0, -60, 56 * pulse);
        glow.addColorStop(0, '#e0fff6');
        glow.addColorStop(0.4, 'rgba(52, 216, 173, 0.72)');
        glow.addColorStop(1, 'rgba(52, 216, 173, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -60, 56 * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#7affda';
        ctx.beginPath();
        ctx.arc(0, -60, 9, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255, 192, 92, 0.45)';
        ctx.beginPath();
        ctx.arc(0, -60, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Breakable Glowing Spirit Lantern Urns (matching Frame 2's fiery orange shrine between twin coins!)
  _drawShrines(ctx, engine, t) {
    for (const s of engine.shrines) {
      if (s.broken) continue;
      const pulse = 0.9 + Math.sin(t * 6 + s.id) * 0.12;
      ctx.save();
      ctx.translate(s.x, s.y);

      const glow = ctx.createRadialGradient(0, -24, 4, 0, -24, 46 * pulse);
      glow.addColorStop(0, 'rgba(255, 245, 190, 0.92)');
      glow.addColorStop(0.45, 'rgba(255, 128, 36, 0.52)');
      glow.addColorStop(1, 'rgba(255, 80, 18, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -24, 46 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Ornate terracotta-gold spirit urn
      ctx.fillStyle = '#c43a16';
      ctx.beginPath();
      ctx.ellipse(0, -14, 14, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd564';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Glowing flame tongue atop urn
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath();
      ctx.moveTo(-7, -25);
      ctx.quadraticCurveTo(0, -48 * pulse, 7, -25);
      ctx.quadraticCurveTo(0, -20, -7, -25);
      ctx.fill();
      ctx.restore();
    }
  }

  // Luminous Ivory/Golden Ancient Chinese Square-Hole Coins (Direct Frame 2 signature!)
  _drawCoins(ctx, engine, t) {
    for (const c of engine.coins) {
      if (c.collected) continue;
      const bob = Math.sin(t * 3.6 + c.phase) * 4.5;
      const spinScale = 0.72 + Math.abs(Math.cos(t * 2.4 + c.phase)) * 0.28;
      const cx = c.x;
      const cy = c.y + bob;

      ctx.save();
      ctx.translate(cx, cy);

      // Luminous soft ivory-gold halo
      const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
      halo.addColorStop(0, 'rgba(255, 253, 228, 0.72)');
      halo.addColorStop(0.55, 'rgba(255, 214, 102, 0.28)');
      halo.addColorStop(1, 'rgba(255, 190, 64, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      // Coin disc with subtle 3D spin
      ctx.scale(spinScale, 1);
      const discGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, 15);
      discGrad.addColorStop(0, '#fffef2');
      discGrad.addColorStop(0.6, '#fff2b8');
      discGrad.addColorStop(1, '#e6ae42');
      ctx.fillStyle = discGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ffdf85';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Crisp dark square hole in exact center!
      ctx.fillStyle = '#471b10';
      ctx.fillRect(-4.5, -4.5, 9, 9);
      ctx.strokeStyle = '#c47f20';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-4.5, -4.5, 9, 9);

      ctx.restore();
    }
  }

  _drawJadeOrbs(ctx, engine, t) {
    for (const o of engine.jadeOrbs) {
      if (o.collected) continue;
      const bob = Math.sin(t * 4 + o.phase) * 5.5;
      ctx.save();
      ctx.translate(o.x, o.y + bob);

      const halo = ctx.createRadialGradient(0, 0, 3, 0, 0, 30);
      halo.addColorStop(0, 'rgba(195, 255, 238, 0.95)');
      halo.addColorStop(0.45, 'rgba(52, 216, 173, 0.55)');
      halo.addColorStop(1, 'rgba(17, 138, 109, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();

      // Rotating chi ring
      ctx.rotate(t * 2.5 + o.phase);
      ctx.strokeStyle = '#ffe57f';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 7, 0.4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#34d8ad';
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8fff8';
      ctx.beginPath();
      ctx.arc(-2.5, -2.5, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawPickups(ctx, engine, t) {
    for (const pk of engine.pickups) {
      ctx.save();
      ctx.translate(pk.x, pk.y + Math.sin(pk.phase) * 3);
      if (pk.kind === 'peach') {
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
        glow.addColorStop(0, 'rgba(255, 236, 180, 0.9)');
        glow.addColorStop(0.5, 'rgba(255, 118, 102, 0.45)');
        glow.addColorStop(1, 'rgba(255, 118, 102, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.fill();

        const pGrad = ctx.createRadialGradient(-3, -3, 2, 0, 0, 11);
        pGrad.addColorStop(0, '#fff5cc');
        pGrad.addColorStop(0.55, '#ff8e72');
        pGrad.addColorStop(1, '#d83832');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.arc(0, 1, 10.5, 0, Math.PI * 2);
        ctx.fill();
        // Emerald peach leaf
        ctx.fillStyle = '#34d8ad';
        ctx.beginPath();
        ctx.ellipse(6, -9, 6, 3, -0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#52f0c4';
        ctx.beginPath();
        ctx.arc(0, 0, 6 + Math.sin(t * 10) * 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawEnemies(ctx, engine, t) {
    for (const e of engine.enemies) {
      if (!e.alive) continue;
      ctx.save();
      ctx.translate(e.x, e.y);

      const isFlash = e.hitFlash > 0;
      const isWindup = e.state === 'windup';

      // Telegraph danger halo
      if (isWindup) {
        ctx.strokeStyle = '#ffeb3b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, -e.h * 0.55, e.w * 0.72 + Math.sin(t * 28) * 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (e.type === 'flameWisp') {
        const hover = Math.sin(t * 8 + e.phase) * 3;
        const fire = ctx.createRadialGradient(0, -18, 4, 0, -18, 34);
        fire.addColorStop(0, '#fff59d');
        fire.addColorStop(0.45, 'rgba(255, 87, 34, 0.75)');
        fire.addColorStop(1, 'rgba(255, 61, 0, 0)');
        ctx.fillStyle = fire;
        ctx.beginPath();
        ctx.arc(0, -18, 34, 0, Math.PI * 2);
        ctx.fill();

        // Oni flame-mask body
        ctx.fillStyle = isFlash ? '#fffde7' : '#240b08';
        ctx.beginPath();
        ctx.moveTo(-14, -8 + hover);
        ctx.lineTo(-16, -28 + hover);
        ctx.lineTo(-8, -38 + hover);
        ctx.lineTo(0, -30 + hover);
        ctx.lineTo(8, -38 + hover);
        ctx.lineTo(16, -28 + hover);
        ctx.lineTo(14, -8 + hover);
        ctx.quadraticCurveTo(0, 2 + hover, -14, -8 + hover);
        ctx.fill();

        // Blazing eyes
        ctx.fillStyle = isWindup ? '#ffffff' : '#ffea00';
        ctx.fillRect(-8, -22 + hover, 5, 4);
        ctx.fillRect(3, -22 + hover, 5, 4);
      } else {
        const isBrute = e.type === 'cliffBrute';
        const sc = isBrute ? 1.28 : 1.0;
        ctx.scale(e.facing * sc, sc);

        // Shadow under feet
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        const walk = Math.sin(e.phase * 2.2) * (Math.abs(e.vx) > 8 ? 5 : 1);
        // Legs
        ctx.fillStyle = isFlash ? '#fff9d2' : '#1f0d0a';
        ctx.fillRect(-10 + walk * 0.4, -18, 7, 18);
        ctx.fillRect(3 - walk * 0.4, -18, 7, 18);

        // Torso & armored shoulder plates
        ctx.fillStyle = isFlash ? '#fff9d2' : (isBrute ? '#3a1a12' : '#2d140e');
        ctx.beginPath();
        ctx.roundRect(-16, -44, 32, 30, 7);
        ctx.fill();
        ctx.strokeStyle = isBrute ? '#d98c36' : '#8a391e';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Carved horned Stone Demon Mask head
        ctx.fillStyle = isFlash ? '#ffffff' : '#4a281d';
        ctx.beginPath();
        ctx.roundRect(-13, -58, 26, 20, 5);
        ctx.fill();
        // Horns
        ctx.fillStyle = '#d4a359';
        ctx.beginPath();
        ctx.moveTo(-10, -56);
        ctx.lineTo(-17, -68);
        ctx.lineTo(-4, -58);
        ctx.moveTo(10, -56);
        ctx.lineTo(17, -68);
        ctx.lineTo(4, -58);
        ctx.fill();
        // Fierce glowing vermilion eyes
        ctx.fillStyle = isWindup ? '#fff176' : '#ff3d00';
        ctx.fillRect(2, -50, 7, 4);

        // Weapon (Notched Cleaver or Stone Mace)
        ctx.save();
        ctx.translate(10, -32);
        const swingAngle = e.state === 'windup' ? -1.3 : (e.state === 'attack' ? 0.9 : -0.2);
        ctx.rotate(swingAngle);
        ctx.fillStyle = '#5c3120';
        ctx.fillRect(-3, -24, 6, 30);
        ctx.fillStyle = isBrute ? '#d47c32' : '#9c8b82';
        ctx.beginPath();
        ctx.moveTo(-4, -24);
        ctx.lineTo(14, -36);
        ctx.lineTo(16, -12);
        ctx.lineTo(-4, -14);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Compact enemy HP bar when wounded
      ctx.restore();
      if (e.hp < e.maxHp) {
        const bw = 36;
        ctx.fillStyle = 'rgba(18, 6, 4, 0.78)';
        ctx.fillRect(e.x - bw * 0.5, e.y - e.h - 14, bw, 5);
        ctx.fillStyle = '#ff5722';
        ctx.fillRect(e.x - bw * 0.5 + 1, e.y - e.h - 13, (bw - 2) * (e.hp / e.maxHp), 3);
      }
    }
  }

  _drawBoss(ctx, engine, t) {
    const b = engine.boss;
    if (!b || !b.alive) return;

    ctx.save();
    ctx.translate(b.x, b.y);
    const isP2 = b.phaseNum === 2;
    const flash = b.hitFlash > 0;
    const hover = Math.sin(b.animTime * 3.4) * 5;

    // Ground Leap target indicator
    if (b.state === 'windupLeap') {
      ctx.save();
      ctx.translate(b.targetX - b.x, 0);
      ctx.strokeStyle = '#ffab00';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, -2, 54, 12, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 62, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rotating Ancient Rune Halo behind Stone Demon Guardian
    ctx.save();
    ctx.translate(0, -96 + hover);
    ctx.rotate(t * (isP2 ? 1.8 : 0.9));
    ctx.strokeStyle = isP2 ? 'rgba(255, 82, 24, 0.85)' : 'rgba(255, 204, 92, 0.72)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 68, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.fillStyle = isP2 ? '#ff6d00' : '#ffe082';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 68, Math.sin(a) * 68, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Massive carved basalt body
    ctx.fillStyle = flash ? '#fff9d2' : '#2e1611';
    ctx.beginPath();
    ctx.moveTo(-46, -12);
    ctx.lineTo(-56, -82 + hover);
    ctx.lineTo(-32, -118 + hover);
    ctx.lineTo(32, -118 + hover);
    ctx.lineTo(56, -82 + hover);
    ctx.lineTo(46, -12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = isP2 ? '#ff6d00' : '#b87430';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Glowing magma-jade chest core & cracks
    const coreColor = isP2 ? '#ff3d00' : '#ffab00';
    const coreGlow = ctx.createRadialGradient(0, -68 + hover, 4, 0, -68 + hover, 34);
    coreGlow.addColorStop(0, '#fff8c5');
    coreGlow.addColorStop(0.5, coreColor);
    coreGlow.addColorStop(1, 'rgba(255, 61, 0, 0)');
    ctx.fillStyle = coreGlow;
    ctx.beginPath();
    ctx.arc(0, -68 + hover, 34, 0, Math.PI * 2);
    ctx.fill();

    // Horned Guardian Mask Head
    ctx.fillStyle = flash ? '#ffffff' : '#422018';
    ctx.beginPath();
    ctx.roundRect(-30, -138 + hover, 60, 38, 10);
    ctx.fill();
    // Crown horns
    ctx.fillStyle = '#e6a844';
    ctx.beginPath();
    ctx.moveTo(-26, -134 + hover);
    ctx.lineTo(-48, -166 + hover);
    ctx.lineTo(-12, -138 + hover);
    ctx.moveTo(26, -134 + hover);
    ctx.lineTo(48, -166 + hover);
    ctx.lineTo(12, -138 + hover);
    ctx.fill();

    // Blazing eyes
    ctx.fillStyle = '#fff59d';
    ctx.fillRect(-18, -124 + hover, 12, 7);
    ctx.fillRect(6, -124 + hover, 12, 7);

    // Massive articulated stone fists (raise high before ground-pound!)
    const fistY = b.state === 'windupSlam'
      ? -134
      : (b.state === 'slam' ? -18 : -54 + Math.sin(b.animTime * 4) * 8);
    const fistGlow = b.state === 'windupSlam' || b.state === 'windupOrbs';

    for (const side of [-1, 1]) {
      const fx = side * (b.state === 'windupOrbs' ? 78 : 66);
      if (fistGlow) {
        ctx.fillStyle = 'rgba(255, 130, 36, 0.55)';
        ctx.beginPath();
        ctx.arc(fx, fistY, 32, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = flash ? '#fff9d2' : '#3d1d15';
      ctx.beginPath();
      ctx.roundRect(fx - 20, fistY - 20, 40, 40, 9);
      ctx.fill();
      ctx.strokeStyle = fistGlow ? '#ffe57f' : '#a8652c';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawHero(ctx, engine, t) {
    const h = engine.hero;

    // Golden-jade motion afterimages during Whirlwind or 3rd-Hit Slam
    for (const img of h.afterimages) {
      const alpha = (img.life / img.maxLife) * 0.42;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(img.x, img.y - 28);
      ctx.fillStyle = img.powered ? '#34d8ad' : '#ffe082';
      ctx.beginPath();
      ctx.arc(0, 0, img.spin ? 28 : 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Invulnerability blink
    if (h.invuln > 0 && Math.floor(t * 20) % 2 === 0 && h.spinTimer <= 0) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      this._drawWukongBody(ctx, h, t);
      ctx.restore();
      return;
    }

    this._drawWukongBody(ctx, h, t);
  }

  _drawWukongBody(ctx, h, t) {
    // 1. Dynamic flowing scarlet silk scarf (world coordinates)
    if (h.scarfTrail.length > 1) {
      ctx.save();
      ctx.strokeStyle = '#e53924';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < h.scarfTrail.length - 1; i += 1) {
        const a = h.scarfTrail[i];
        const b = h.scarfTrail[i + 1];
        ctx.lineWidth = Math.max(2, 7.5 - i * 0.75);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(h.x, h.y);

    // Ground shadow
    if (h.onGround) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 1, 18, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Whirlwind Air-Spin Cyclone Aura!
    if (h.spinTimer > 0) {
      const r = h.spinPowered ? 72 : 52;
      ctx.save();
      ctx.translate(0, -28);
      const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, r);
      grad.addColorStop(0, h.spinPowered ? 'rgba(180, 255, 236, 0.85)' : 'rgba(255, 248, 196, 0.75)');
      grad.addColorStop(0.55, h.spinPowered ? 'rgba(52, 216, 173, 0.45)' : 'rgba(255, 184, 52, 0.4)');
      grad.addColorStop(1, 'rgba(255, 112, 36, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Rapidly spinning golden-banded staff propeller streaks
      ctx.rotate(t * 28 * h.facing);
      ctx.strokeStyle = h.spinPowered ? '#7affda' : '#ffe57f';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 1.35);
      ctx.stroke();
      ctx.strokeStyle = '#ff6d00';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.56, Math.PI * 0.4, Math.PI * 1.85);
      ctx.stroke();

      // Blazing horizontal spinning staff silhouette
      ctx.fillStyle = '#d9381e';
      ctx.fillRect(-r * 0.82, -3.5, r * 1.64, 7);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(-r * 0.82, -4.5, 16, 9);
      ctx.fillRect(r * 0.82 - 16, -4.5, 16, 9);
      ctx.restore();
    }

    const speedRatio = Math.min(1, Math.abs(h.vx) / 300);
    const runCycle = h.animTime * 15;
    const breath = h.onGround && speedRatio < 0.15 ? Math.sin(h.animTime * 4.2) * 1.5 : 0;

    ctx.scale(h.facing, 1);

    // Somersault rotation during double-jump ascent
    if (!h.onGround && h.jumpsLeft === 0 && h.spinTimer <= 0 && h.attackTimer <= 0) {
      ctx.translate(0, -28);
      ctx.rotate(h.animTime * 14);
      ctx.translate(0, 28);
    } else {
      ctx.rotate(speedRatio * 0.14);
    }

    // Agile Monkey Tail curving behind
    ctx.strokeStyle = '#472013';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -20);
    ctx.bezierCurveTo(-24, -18, -30, -34 + Math.sin(t * 7) * 5, -20, -40);
    ctx.stroke();

    // Legs in agile kung-fu stride
    const legSwing = h.onGround ? Math.sin(runCycle) * 11 * speedRatio : 6;
    ctx.strokeStyle = '#1f0d09';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(-4, -18);
    ctx.lineTo(-6 - legSwing, -2);
    ctx.moveTo(4, -18);
    ctx.lineTo(6 + legSwing, -2);
    ctx.stroke();

    // Golden martial ankle wraps
    ctx.fillStyle = '#ffd564';
    ctx.fillRect(-9 - legSwing, -6, 6, 4);
    ctx.fillRect(3 + legSwing, -6, 6, 4);

    // Martial Tunic Torso (dark obsidian-indigo + vermilion sash + gold trim)
    ctx.fillStyle = '#240f0c';
    ctx.beginPath();
    ctx.roundRect(-11, -40 + breath, 22, 24, 6);
    ctx.fill();

    // Vermilion chest sash & gold waist belt
    ctx.fillStyle = '#d9381e';
    ctx.beginPath();
    ctx.moveTo(-10, -39 + breath);
    ctx.lineTo(9, -24 + breath);
    ctx.lineTo(4, -20 + breath);
    ctx.lineTo(-11, -33 + breath);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffca4b';
    ctx.fillRect(-11, -22 + breath, 22, 4.5);

    // Monkey King Head & Expressive Silhouette
    ctx.fillStyle = '#38190f';
    ctx.beginPath();
    ctx.arc(1, -47 + breath, 11.5, 0, Math.PI * 2);
    ctx.fill();
    // Warm fur face highlight
    ctx.fillStyle = '#e8a86b';
    ctx.beginPath();
    ctx.arc(5, -46 + breath, 7.5, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.fill();
    // Fierce golden martial eye
    ctx.fillStyle = '#fff59d';
    ctx.fillRect(5, -49 + breath, 4.5, 2.8);

    // Iconic Golden Circlet Crown
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(1, -49 + breath, 11, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    // Jade crest gem
    ctx.fillStyle = '#34d8ad';
    ctx.beginPath();
    ctx.arc(8, -54 + breath, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Two sweeping crimson-gold pheasant-feather plumes trailing heroically!
    const plumeWave = Math.sin(t * 9) * 4;
    ctx.strokeStyle = '#ff4b24';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-2, -56 + breath);
    ctx.quadraticCurveTo(-22, -74 + plumeWave, -44, -64 - plumeWave * 0.5);
    ctx.moveTo(0, -56 + breath);
    ctx.quadraticCurveTo(-18, -82 - plumeWave * 0.6, -38, -76 + plumeWave);
    ctx.stroke();
    ctx.strokeStyle = '#ffe57f';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-18, -68 + plumeWave * 0.5);
    ctx.lineTo(-42, -64 - plumeWave * 0.4);
    ctx.stroke();

    // Ruyi Jingu Bang (Golden-Banded Staff) in hand (when not spinning)
    if (h.spinTimer <= 0) {
      ctx.save();
      ctx.translate(4, -31 + breath);
      let staffAngle = -0.35 + Math.sin(runCycle) * 0.1 * speedRatio;
      let staffLen = 70;
      if (h.attackTimer > 0) {
        const prog = 1 - h.attackTimer / Math.max(0.01, h.attackDuration);
        if (h.comboStep === 1) {
          staffAngle = -1.1 + prog * 2.5;
          staffLen = 82;
        } else if (h.comboStep === 2) {
          staffAngle = 1.1 - prog * 2.6;
          staffLen = 92;
        } else {
          // 3rd Hit Blazing Overhead Slam!
          staffAngle = -2.2 + prog * 3.1;
          staffLen = 112;
        }
      }
      ctx.rotate(staffAngle);

      if (h.attackTimer > 0) {
        const staffGlowCol = h.comboStep === 3 ? '#ff6d00' : '#ffe066';
        window.GamesParkGraphics?.drawGlow(
          ctx,
          staffLen * 0.22,
          0,
          h.comboStep === 3 ? 34 : 22,
          staffGlowCol,
          h.comboStep === 3 ? 0.55 : 0.42
        );
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = h.comboStep === 3 ? 'rgba(255, 109, 0, 0.34)' : 'rgba(255, 224, 102, 0.28)';
        ctx.fillRect(-staffLen * 0.34, -7, staffLen + 4, 14);
        ctx.restore();
      }
      ctx.fillStyle = '#c42b18';
      ctx.fillRect(-staffLen * 0.32, -3, staffLen, 6);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(-staffLen * 0.32, -3.6, 13, 7.2);
      ctx.fillRect(staffLen * 0.68 - 13, -3.6, 13, 7.2);
      ctx.fillStyle = '#34d8ad';
      ctx.fillRect(staffLen * 0.15, -3.2, 6, 6.4);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawSlashes(ctx, engine) {
    for (const s of engine.slashes) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(s.facing, 1);
      ctx.globalAlpha = alpha;

      const isHeavy = s.step === 3;
      const startAng = s.step === 2 ? 0.85 : -1.25;
      const endAng = s.step === 2 ? -1.45 : 1.1;

      // Outer molten vermilion-gold brush crescent
      ctx.strokeStyle = isHeavy ? '#ff5722' : (s.step === 2 ? '#34d8ad' : '#ffb300');
      ctx.lineWidth = isHeavy ? 22 * alpha : 12 * alpha;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-18, 0, s.radius * 0.72, startAng, endAng, s.step === 2);
      ctx.stroke();

      // Inner blazing ivory-gold core arc
      ctx.strokeStyle = '#fffde7';
      ctx.lineWidth = isHeavy ? 10 * alpha : 5 * alpha;
      ctx.beginPath();
      ctx.arc(-16, 0, s.radius * 0.72, startAng, endAng, s.step === 2);
      ctx.stroke();

      ctx.restore();
    }
  }

  _drawProjectiles(ctx, engine, t) {
    for (const p of engine.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, p.r * 2.4);
      glow.addColorStop(0, '#fffde7');
      glow.addColorStop(0.45, p.color);
      glow.addColorStop(1, 'rgba(255, 61, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, p.r * 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = p.friendly ? '#a7ffeb' : '#ffe57f';
      ctx.beginPath();
      ctx.arc(0, 0, p.r * (0.85 + Math.sin(t * 20) * 0.12), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawShockwaves(ctx, engine, t) {
    for (const sw of engine.shockwaves) {
      const dir = sw.vx >= 0 ? 1 : -1;
      ctx.save();
      ctx.translate(sw.x, sw.y);
      ctx.scale(dir, 1);

      const waveGrad = ctx.createLinearGradient(0, -sw.h, 0, 0);
      waveGrad.addColorStop(0, '#fff59d');
      waveGrad.addColorStop(0.45, '#ff6d00');
      waveGrad.addColorStop(1, '#4a120a');
      ctx.fillStyle = waveGrad;

      const crest = Math.sin(t * 25) * 4;
      ctx.beginPath();
      ctx.moveTo(-26, 0);
      ctx.quadraticCurveTo(-8, -sw.h - crest, 22, -sw.h * 0.72);
      ctx.quadraticCurveTo(10, -sw.h * 0.28, 28, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  _drawParticles(ctx, engine) {
    for (const p of engine.particles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      if (p.ambient) {
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
      }
      ctx.restore();
    }
  }

  _drawFloatingTexts(ctx, engine) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '900 14px "Trebuchet MS", system-ui, sans-serif';
    for (const ft of engine.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(20, 7, 4, 0.9)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  // Fast-scrolling dark silhouette foreground reeds & gnarly branches (Frame 1 depth!)
  _drawForegroundSilhouettes(ctx, theme, camX, t) {
    const W = this.viewW;
    const H = this.viewH;
    const fgScroll = camX * 1.32;

    ctx.save();
    ctx.fillStyle = theme.fgInk;
    ctx.strokeStyle = theme.fgInk;

    // Slender swaying grass reeds along bottom foreground margin
    for (const r of this.reeds) {
      const rx = ((r.x - fgScroll) % (W + 320) + (W + 320)) % (W + 320) - 160;
      const sway = Math.sin(t * 2.2 + r.x * 0.02) * 7;
      const topX = rx + r.lean * r.h + sway;
      const topY = H - r.h;

      ctx.lineWidth = r.thick;
      ctx.beginPath();
      ctx.moveTo(rx, H + 8);
      ctx.quadraticCurveTo(rx + sway * 0.4, H - r.h * 0.5, topX, topY);
      ctx.stroke();

      if (r.hasSeed) {
        ctx.beginPath();
        ctx.arc(topX, topY, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Framing foreground gnarly dark silhouette branches passing near edges
    for (const b of this.fgBranches) {
      const bx = b.x - fgScroll;
      if (bx < -280 || bx > W + 280) continue;
      ctx.lineCap = 'round';
      if (b.side === 'top') {
        ctx.lineWidth = 14 * b.size;
        ctx.beginPath();
        ctx.moveTo(bx + 120, -24);
        ctx.quadraticCurveTo(bx + 35, 36, bx - 45, 74);
        ctx.stroke();
        ctx.lineWidth = 7 * b.size;
        ctx.beginPath();
        ctx.moveTo(bx + 30, 34);
        ctx.lineTo(bx + 62, 82);
        ctx.stroke();
      } else {
        ctx.lineWidth = 18 * b.size;
        ctx.beginPath();
        ctx.moveTo(bx + 140, H + 30);
        ctx.quadraticCurveTo(bx + 42, H - 56, bx - 48, H - 82);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  _drawVignette(ctx) {
    window.GamesParkGraphics?.drawCinematicGrade(ctx, this.viewW, this.viewH, 'warm-rain');
  }
}
