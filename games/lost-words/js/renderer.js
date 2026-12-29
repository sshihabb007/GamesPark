// Lost Words: Living Journal — Open Storybook Diary & Estoria Watercolor Renderer
// Blends warm cream parchment journal pages, center spine crease, ruled ink lines,
// handwritten walkable sentences, and painted Estoria watercolor vignettes.

import { WORLD_W, WORLD_H, SPINE_X, MAGIC_WORDS, MAGIC_WORD_MAP, getObjectCenter } from './engine.js';

const THEME_PALETTES = {
  meadow: {
    skyTop: '#247f94',
    skyMid: '#58b7c5',
    skyBottom: '#a7e2e4',
    ridgeFar: '#3d796f',
    ridgeMid: '#2e634e',
    grassTop: '#7cb048',
    grassEdge: '#5b8c3d',
    soil: '#5e5648',
    rock: '#4b555b',
    rockLight: '#67737a',
    rockDark: '#2c3439',
    pageTint: '#f7edd6',
    pageEdge: '#e6d3ac',
    foreLeaf: '#1c3b29',
  },
  stones: {
    skyTop: '#2a7585',
    skyMid: '#5ca9b0',
    skyBottom: '#c2e4d8',
    ridgeFar: '#447267',
    ridgeMid: '#2f5848',
    grassTop: '#7ca342',
    grassEdge: '#557d36',
    soil: '#5a5146',
    rock: '#4a5259',
    rockLight: '#69727a',
    rockDark: '#2a3036',
    pageTint: '#f5ead1',
    pageEdge: '#e3cea5',
    foreLeaf: '#1b3526',
  },
  twilight: {
    skyTop: '#1c3152',
    skyMid: '#31597a',
    skyBottom: '#6588a1',
    ridgeFar: '#2e4564',
    ridgeMid: '#223650',
    grassTop: '#4e7e67',
    grassEdge: '#365e4f',
    soil: '#3e3d4a',
    rock: '#3c4454',
    rockLight: '#586275',
    rockDark: '#202636',
    pageTint: '#efe6d8',
    pageEdge: '#d7c8b2',
    foreLeaf: '#162436',
  },
  golden: {
    skyTop: '#267387',
    skyMid: '#68b2ad',
    skyBottom: '#f2cf88',
    ridgeFar: '#4c7e6d',
    ridgeMid: '#36654e',
    grassTop: '#88b346',
    grassEdge: '#618f3b',
    soil: '#655947',
    rock: '#525a5e',
    rockLight: '#737d82',
    rockDark: '#30373b',
    pageTint: '#faf0d7',
    pageEdge: '#e8d09e',
    foreLeaf: '#1e3c29',
  },
};

export class JournalRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.width = 1280;
    this.height = 800;
    this.dpr = 1;
    this.viewScale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.camX = 0;
    this.wordSlots = []; // Screen-space interactive bounding boxes for RISE/BREAK/BRIGHT/REPAIR
    this.parchmentPattern = null;
    this._hasResized = false;
    this._gfxUnsub = null;
    this._gfxWaitBound = false;
    this._buildParchmentPattern();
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

  _buildParchmentPattern() {
    try {
      const tile = document.createElement('canvas');
      tile.width = 192;
      tile.height = 192;
      const g = tile.getContext('2d');
      g.fillStyle = 'rgba(247, 237, 214, 0)';
      g.fillRect(0, 0, 192, 192);

      // Subtle deterministic paper grain fibers & soft watercolor speckles
      let seed = 4219;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      for (let i = 0; i < 420; i++) {
        const x = rand() * 192;
        const y = rand() * 192;
        const r = 0.6 + rand() * 1.8;
        g.fillStyle = rand() > 0.5 ? 'rgba(138, 102, 58, 0.045)' : 'rgba(255, 252, 240, 0.07)';
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
      for (let i = 0; i < 45; i++) {
        const x = rand() * 192;
        const y = rand() * 192;
        const len = 8 + rand() * 18;
        const ang = rand() * Math.PI;
        g.strokeStyle = 'rgba(145, 112, 68, 0.035)';
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        g.stroke();
      }
      this.parchmentPattern = this.ctx.createPattern(tile, 'repeat');
    } catch {
      this.parchmentPattern = null;
    }
  }

  resize() {
    this._hasResized = true;
    const gp = window.GamesParkLandscape;
    const size = gp && typeof gp.getStageSize === 'function'
      ? gp.getStageSize(this.canvas)
      : (() => {
          const rect = this.canvas.getBoundingClientRect();
          return {
            width: this.canvas.clientWidth || rect.width || window.innerWidth || 1280,
            height: this.canvas.clientHeight || rect.height || window.innerHeight || 800,
          };
        })();
    const w = Math.max(300, Math.round(size.width || window.innerWidth || 1280));
    const h = Math.max(240, Math.round(size.height || window.innerHeight || 800));
    this.dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    const targetW = Math.round(w * this.dpr);
    const targetH = Math.round(h * this.dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    this._computeWordSlots();
  }

  _computeWordSlots() {
    const isShort = this.height <= 460;
    const isNarrow = this.width <= 520;
    const count = MAGIC_WORDS.length;
    const gap = isNarrow ? 6 : 10;
    const maxRibbonW = Math.min(this.width - 20, isNarrow ? 372 : isShort ? 440 : 492);
    const slotW = Math.floor((maxRibbonW - gap * (count - 1)) / count);
    const slotH = isShort ? 36 : 44;
    const totalW = slotW * count + gap * (count - 1);
    const startX = Math.round((this.width - totalW) * 0.5);
    const hudEl = typeof document !== 'undefined' ? document.querySelector('.hud-top') : null;
    const hudH = hudEl ? hudEl.offsetHeight : 0;
    const minTopY = hudH > 0 ? Math.ceil(hudH + 6) : (isShort ? 50 : isNarrow ? 94 : 60);
    const topY = isShort ? Math.max(48, Math.min(minTopY, 58)) : isNarrow ? Math.max(94, minTopY) : Math.max(58, Math.min(minTopY, 72));

    this.wordSlots = MAGIC_WORDS.map((word, idx) => ({
      wordId: word.id,
      key: word.key,
      x: startX + idx * (slotW + gap),
      y: topY,
      w: slotW,
      h: slotH,
    }));
  }

  hitTestWordRibbon(sx, sy) {
    for (const slot of this.wordSlots) {
      if (sx >= slot.x - 4 && sx <= slot.x + slot.w + 4 && sy >= slot.y - 4 && sy <= slot.y + slot.h + 4) {
        return slot;
      }
    }
    return null;
  }

  _getSafeInsets() {
    const gp = typeof window !== 'undefined' ? window.GamesParkLandscape : null;
    if (gp && typeof gp.getSafePlayInsets === 'function') {
      return gp.getSafePlayInsets();
    }
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }

  _updateCamera(state) {
    const w = this.width;
    const h = this.height;
    const insets = this._getSafeInsets();
    const scaleByH = h / WORLD_H;
    const scaleByW = w / 550;
    const scale = w < h ? Math.min(scaleByH, Math.max(0.68, scaleByW)) : scaleByH;
    this.viewScale = Math.max(0.45, Math.min(1.45, scale));

    const visW = w / this.viewScale;
    const leftLeadWorld = insets.left > 0
      ? Math.max(0, Math.round((insets.left + 32) / this.viewScale - 115))
      : 0;
    const minCamX = -leftLeadWorld;

    const p = state.player;
    const desiredCamX = p.x + p.w * 0.5 + p.facing * 75 - visW * 0.45;
    const maxCamX = Math.max(0, WORLD_W - visW);
    const clampedTarget = Math.max(minCamX, Math.min(maxCamX, desiredCamX));

    if (state.status === 'ready') {
      state.camera.x = Math.max(minCamX, Math.min(maxCamX, minCamX));
    } else {
      state.camera.x += (clampedTarget - state.camera.x) * 0.12;
      state.camera.x = Math.max(minCamX, Math.min(maxCamX, state.camera.x));
    }

    const shakeAmt = state.camera.shake > 0 ? Math.sin(state.elapsedSec * 72) * state.camera.shake * 14 : 0;
    this.camX = state.camera.x + shakeAmt;
    this.offsetX = visW > WORLD_W ? (w - WORLD_W * this.viewScale) * 0.5 : -this.camX * this.viewScale;
    const extraH = h - WORLD_H * this.viewScale;
    const liftPx = insets.bottom > 0 ? Math.min(insets.bottom * 0.65, h * 0.22) : 0;
    this.offsetY = (extraH > 0 ? extraH * 0.52 : extraH) - liftPx;
  }

  worldToScreen(wx, wy) {
    return {
      x: wx * this.viewScale + this.offsetX,
      y: wy * this.viewScale + this.offsetY,
    };
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.offsetX) / this.viewScale,
      y: (sy - this.offsetY) / this.viewScale,
    };
  }

  render(state, dragUI = null) {
    if (!this._gfxUnsub && window.GamesParkGraphics?.onChange) this._bindGraphics();
    const ctx = this.ctx;
    if (!ctx) return;

    this._updateCamera(state);
    this._computeWordSlots();

    const palette = THEME_PALETTES[state.chapter.theme] || THEME_PALETTES.meadow;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Warm storybook paper full-canvas base (zero black bars on portrait/tall screens)
    const paperGrad = ctx.createLinearGradient(0, 0, 0, this.height);
    paperGrad.addColorStop(0, palette.pageTint);
    paperGrad.addColorStop(0.55, '#f6ebd2');
    paperGrad.addColorStop(1, palette.pageEdge);
    ctx.fillStyle = paperGrad;
    ctx.fillRect(0, 0, this.width, this.height);
    if (this.parchmentPattern) {
      ctx.fillStyle = this.parchmentPattern;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // 2. World-space open journal spread + Estoria painted watercolor vignettes
    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.viewScale, this.viewScale);

    this._drawBookSpreadFrame(ctx, state, palette);
    this._drawEstoriaWatercolorVignette(ctx, state, palette);
    this._drawDiaryLinesAndBotanicals(ctx, state, palette);
    this._drawTerrainAndArches(ctx, state, palette);
    this._drawHandwrittenSentences(ctx, state);
    this._drawInteractiveObjects(ctx, state, dragUI);
    this._drawWordPickups(ctx, state);
    this._drawFireflies(ctx, state);
    this._drawPagePortal(ctx, state);
    this._drawIzzy(ctx, state);
    this._drawFireflyCompanion(ctx, state);
    this._drawCastBeams(ctx, state);
    this._drawParticles(ctx, state);
    this._drawFloatingTexts(ctx, state);
    this._drawForegroundFoliage(ctx, state, palette);

    ctx.restore();

    // 3. Screen-space Interactive Journal Word Ribbon & Active Drag Calligraphic Trail
    this._drawWordRibbon(ctx, state, dragUI);
    if (dragUI && dragUI.active) {
      this._drawActiveWordDrag(ctx, state, dragUI);
    }

    // 4. Page-Bloom Turn Transition
    if (state.pageTransition.active) {
      this._drawPageBloomTransition(ctx, state);
    }

    window.GamesParkGraphics?.drawCinematicGrade(ctx, this.width, this.height, 'warm-rain');

    ctx.restore();
  }

  _drawBookSpreadFrame(ctx, state, palette) {
    // Stacked cream page border strips on far left/right
    ctx.fillStyle = '#533828';
    ctx.fillRect(-16, -260, 26, WORLD_H + 540);
    ctx.fillRect(WORLD_W - 10, -260, 26, WORLD_H + 540);

    // Deckled page stack lines
    ctx.strokeStyle = 'rgba(138, 102, 58, 0.35)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(14 + i * 3, -240);
      ctx.lineTo(14 + i * 3, WORLD_H + 260);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(WORLD_W - 14 - i * 3, -240);
      ctx.lineTo(WORLD_W - 14 - i * 3, WORLD_H + 260);
      ctx.stroke();
    }

    // Soft pastel watercolor washes blooming on the cream parchment
    for (const w of state.chapter.scenery.washes) {
      const grad = ctx.createRadialGradient(w.x, w.y, 12, w.x, w.y, w.r);
      grad.addColorStop(0, w.color);
      grad.addColorStop(0.65, w.color.replace(/[\d.]+\)$/, '0.07)'));
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center Book Spine Crease (x = SPINE_X = 960)
    const spineGrad = ctx.createLinearGradient(SPINE_X - 44, 0, SPINE_X + 44, 0);
    spineGrad.addColorStop(0, 'rgba(92, 65, 38, 0)');
    spineGrad.addColorStop(0.45, 'rgba(92, 65, 38, 0.14)');
    spineGrad.addColorStop(0.5, 'rgba(68, 46, 25, 0.28)');
    spineGrad.addColorStop(0.55, 'rgba(255, 250, 236, 0.25)');
    spineGrad.addColorStop(1, 'rgba(92, 65, 38, 0)');
    ctx.fillStyle = spineGrad;
    ctx.fillRect(SPINE_X - 44, -220, 88, WORLD_H + 460);

    // Subtle bookbinding stitch marks along center crease
    ctx.strokeStyle = 'rgba(116, 84, 52, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 15]);
    ctx.beginPath();
    ctx.moveTo(SPINE_X, 24);
    ctx.lineTo(SPINE_X, WORLD_H - 20);
    ctx.stroke();
    ctx.setLineDash([]);

    // Top-of-page chapter header calligraphy
    ctx.save();
    ctx.font = "italic 600 18px Georgia, 'Palatino Linotype', serif";
    ctx.fillStyle = 'rgba(96, 72, 48, 0.56)';
    ctx.textAlign = 'left';
    ctx.fillText(`Chapter ${state.chapter.roman} — ${state.chapter.title}`, 54, 48);
    ctx.textAlign = 'right';
    ctx.fillText(`Estoria Journal · Pages ${state.chapter.pageNums[0]}–${state.chapter.pageNums[1]}`, WORLD_W - 54, 48);
    ctx.restore();
  }

  _drawEstoriaWatercolorVignette(ctx, state, palette) {
    const t = state.elapsedSec;

    // Soft organic watercolor Estoria sky cloud emerging right inside the journal spread!
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(42, 600);
    ctx.bezierCurveTo(60, 150, 340, 82, 620, 128);
    ctx.bezierCurveTo(840, 162, 1080, 95, 1340, 118);
    ctx.bezierCurveTo(1640, 144, 1850, 168, 1882, 540);
    ctx.lineTo(1882, WORLD_H + 10);
    ctx.lineTo(42, WORLD_H + 10);
    ctx.closePath();

    const skyGrad = ctx.createLinearGradient(0, 95, 0, 620);
    skyGrad.addColorStop(0, palette.skyTop);
    skyGrad.addColorStop(0.54, palette.skyMid);
    skyGrad.addColorStop(1, palette.skyBottom);
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = skyGrad;
    ctx.fill();

    ctx.clip();
    ctx.globalAlpha = 1;

    // Soft painterly cream clouds drifting gently across the teal sky
    ctx.fillStyle = state.chapter.theme === 'twilight' ? 'rgba(202, 218, 240, 0.22)' : 'rgba(253, 249, 236, 0.56)';
    for (let i = 0; i < 8; i++) {
      const cx = ((i * 290 + t * (7 + (i % 3) * 3)) % (WORLD_W + 240)) - 120;
      const cy = 158 + (i % 3) * 52;
      const w = 84 + (i % 3) * 28;
      ctx.beginPath();
      ctx.ellipse(cx, cy, w, 24, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - w * 0.42, cy + 7, w * 0.55, 18, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + w * 0.44, cy + 6, w * 0.52, 17, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Golden sun / twilight moon watercolor halo
    const sunX = state.chapter.theme === 'golden' ? 1620 : state.chapter.theme === 'twilight' ? 1420 : 1280;
    const sunY = state.chapter.theme === 'golden' ? 205 : 195;
    const sunGrad = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 170);
    if (state.chapter.theme === 'twilight') {
      sunGrad.addColorStop(0, 'rgba(232, 244, 255, 0.85)');
      sunGrad.addColorStop(0.35, 'rgba(147, 197, 253, 0.35)');
      sunGrad.addColorStop(1, 'rgba(147, 197, 253, 0)');
    } else {
      sunGrad.addColorStop(0, 'rgba(255, 252, 224, 0.9)');
      sunGrad.addColorStop(0.32, 'rgba(253, 224, 130, 0.42)');
      sunGrad.addColorStop(1, 'rgba(253, 224, 130, 0)');
    }
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 170, 0, Math.PI * 2);
    ctx.fill();

    // Distant painted mountain silhouettes (soft parallax)
    const par1 = this.camX * 0.14;
    ctx.fillStyle = palette.ridgeFar;
    ctx.globalAlpha = 0.58;
    ctx.beginPath();
    ctx.moveTo(0, WORLD_H);
    for (let x = -80; x <= WORLD_W + 120; x += 180) {
      const peakY = 395 + Math.sin((x + par1) * 0.0052) * 76 + Math.cos((x + par1) * 0.011) * 32;
      ctx.quadraticCurveTo(x + 90, peakY - 45, x + 180, peakY + 12);
    }
    ctx.lineTo(WORLD_W + 120, WORLD_H);
    ctx.closePath();
    ctx.fill();

    // Closer emerald woodland ridge
    const par2 = this.camX * 0.22;
    ctx.fillStyle = palette.ridgeMid;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(0, WORLD_H);
    for (let x = -80; x <= WORLD_W + 120; x += 150) {
      const hillY = 472 + Math.sin((x + par2) * 0.0075 + 1.2) * 52;
      ctx.quadraticCurveTo(x + 75, hillY - 36, x + 150, hillY + 8);
    }
    ctx.lineTo(WORLD_W + 120, WORLD_H);
    ctx.closePath();
    ctx.fill();

    // Painted Estoria ancient trees (echoing Reference Frame 10!)
    ctx.globalAlpha = 1;
    for (const tree of state.chapter.scenery.trees) {
      this._drawPaintedTree(ctx, tree, t, state.chapter.theme);
    }

    ctx.restore();
  }

  _drawPaintedTree(ctx, tree, t, theme) {
    const { x, y, scale, hue } = tree;
    const sway = Math.sin(t * 1.25 + x * 0.02) * 4 * scale;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Gnarled painterly dark trunk
    ctx.fillStyle = theme === 'twilight' ? '#2c2f3e' : '#403b33';
    ctx.beginPath();
    ctx.moveTo(-26, 4);
    ctx.quadraticCurveTo(-15, -72, -14 + sway * 0.3, -172);
    ctx.lineTo(14 + sway * 0.3, -172);
    ctx.quadraticCurveTo(16, -72, 30, 4);
    ctx.closePath();
    ctx.fill();

    // Trunk sunlit bark rim
    ctx.fillStyle = theme === 'twilight' ? '#434a60' : '#5e584a';
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.quadraticCurveTo(-8, -75, -6 + sway * 0.25, -162);
    ctx.lineTo(4 + sway * 0.25, -162);
    ctx.quadraticCurveTo(2, -75, 4, 0);
    ctx.closePath();
    ctx.fill();

    // Layered watercolor leaf clusters
    const darkGreen = theme === 'twilight' ? '#1c3b42' : hue === 1 ? '#1e4b35' : '#235238';
    const midGreen = theme === 'twilight' ? '#29575c' : hue === 2 ? '#3b7444' : '#316a43';
    const lightGreen = theme === 'twilight' ? '#467a78' : theme === 'golden' ? '#7ba84d' : '#5e994b';

    const puffs = [
      { ox: -54, oy: -182, r: 52, c: darkGreen },
      { ox: 48, oy: -188, r: 56, c: darkGreen },
      { ox: 0, oy: -222, r: 66, c: midGreen },
      { ox: -36, oy: -214, r: 46, c: midGreen },
      { ox: 36, oy: -216, r: 44, c: lightGreen },
      { ox: -8, oy: -242, r: 40, c: lightGreen },
    ];
    for (const p of puffs) {
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.ox + sway, p.oy, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawDiaryLinesAndBotanicals(ctx, state, palette) {
    ctx.save();
    // Faint sepia hand-ruled diary lines across both open pages
    ctx.strokeStyle = 'rgba(104, 78, 52, 0.14)';
    ctx.lineWidth = 1;
    for (let ly = 78; ly <= 696; ly += 42) {
      // Left page rule
      ctx.beginPath();
      ctx.moveTo(48, ly);
      ctx.lineTo(SPINE_X - 28, ly);
      ctx.stroke();
      // Right page rule
      ctx.beginPath();
      ctx.moveTo(SPINE_X + 28, ly);
      ctx.lineTo(WORLD_W - 48, ly);
      ctx.stroke();
    }

    // Subtle rose-sepia vertical margin rules
    ctx.strokeStyle = 'rgba(168, 86, 76, 0.18)';
    ctx.beginPath();
    ctx.moveTo(76, 60);
    ctx.lineTo(76, WORLD_H - 36);
    ctx.moveTo(WORLD_W - 76, 60);
    ctx.lineTo(WORLD_W - 76, WORLD_H - 36);
    ctx.stroke();

    // Inked botanical corner doodles (delicate fern sprigs & stars)
    this._drawInkBotanical(ctx, 118, 92, 1);
    this._drawInkBotanical(ctx, WORLD_W - 118, 92, -1);

    // Page footer numerals on left & right pages
    ctx.font = "italic 600 15px Georgia, 'Palatino Linotype', serif";
    ctx.fillStyle = 'rgba(92, 68, 45, 0.52)';
    ctx.textAlign = 'center';
    ctx.fillText(`— ${state.chapter.pageNums[0]} —`, SPINE_X * 0.5, WORLD_H - 18);
    ctx.fillText(`— ${state.chapter.pageNums[1]} —`, SPINE_X * 1.5, WORLD_H - 18);
    ctx.restore();
  }

  _drawInkBotanical(ctx, x, y, dir) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.strokeStyle = 'rgba(92, 68, 45, 0.34)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-26, 22);
    ctx.quadraticCurveTo(4, 2, 34, -6);
    ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const lx = -12 + i * 10;
      const ly = 13 - i * 4.2;
      ctx.beginPath();
      ctx.ellipse(lx + 4, ly - 5, 6, 2.4, -0.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(lx + 6, ly + 5, 5.5, 2.2, 0.65, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawTerrainAndArches(ctx, state, palette) {
    // Background mossy stone arches
    for (const arch of state.chapter.scenery.arches || []) {
      ctx.save();
      ctx.translate(arch.x, arch.y);
      ctx.scale(arch.scale, arch.scale);
      ctx.strokeStyle = palette.rockDark;
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.arc(0, -18, 68, Math.PI, 0);
      ctx.stroke();
      ctx.strokeStyle = palette.rockLight;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(0, -18, 68, Math.PI * 1.04, -0.04);
      ctx.stroke();
      // Moss crown on arch
      ctx.strokeStyle = palette.grassTop;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, -23, 72, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();
      ctx.restore();
    }

    // Solid terrain blocks: Estoria rolling emerald meadows & moss-topped slate overhangs
    for (const s of state.solids) {
      ctx.save();
      // Soft contact shadow onto parchment
      ctx.fillStyle = 'rgba(42, 32, 22, 0.16)';
      ctx.beginPath();
      ctx.roundRect(s.x - 4, s.y + 6, s.w + 8, s.h, 14);
      ctx.fill();

      // Main earth/slate cliff body
      const bodyGrad = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
      if (s.style === 'moss_cliff') {
        bodyGrad.addColorStop(0, palette.rockLight);
        bodyGrad.addColorStop(0.28, palette.rock);
        bodyGrad.addColorStop(1, palette.rockDark);
      } else {
        bodyGrad.addColorStop(0, palette.grassEdge);
        bodyGrad.addColorStop(0.18, palette.soil);
        bodyGrad.addColorStop(1, palette.rockDark);
      }
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(s.x, s.y, s.w, s.h, [14, 14, 4, 4]);
      ctx.fill();

      // Painterly rock facets on slate cliffs (echoing Frame 09!)
      if (s.style === 'moss_cliff' || s.style === 'twilight') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        for (let rx = s.x + 18; rx < s.x + s.w - 46; rx += 68) {
          ctx.beginPath();
          ctx.moveTo(rx, s.y + 18);
          ctx.lineTo(rx + 46, s.y + 16);
          ctx.lineTo(rx + 32, s.y + 56);
          ctx.lineTo(rx - 4, s.y + 44);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Lush moss & grass cap
      const capGrad = ctx.createLinearGradient(0, s.y - 4, 0, s.y + 22);
      capGrad.addColorStop(0, palette.grassTop);
      capGrad.addColorStop(1, palette.grassEdge);
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.roundRect(s.x - 3, s.y - 3, s.w + 6, 20, [11, 11, 8, 8]);
      ctx.fill();

      // Hand-painted grass tufts & scattered meadow pebbles
      ctx.strokeStyle = palette.grassTop;
      ctx.lineWidth = 2;
      for (let gx = s.x + 14; gx < s.x + s.w - 12; gx += 26) {
        ctx.beginPath();
        ctx.moveTo(gx, s.y);
        ctx.quadraticCurveTo(gx - 3, s.y - 8, gx - 6, s.y - 10);
        ctx.moveTo(gx + 5, s.y);
        ctx.quadraticCurveTo(gx + 8, s.y - 7, gx + 10, s.y - 9);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  _drawHandwrittenSentences(ctx, state) {
    for (const sent of state.sentences) {
      ctx.save();
      const glow = sent.glow || 0;

      // Soft cream parchment highlighter ribbon so cursive ink reads cleanly over watercolor sky
      const pillGrad = ctx.createLinearGradient(sent.x, sent.y - 24, sent.x, sent.y + 12);
      pillGrad.addColorStop(0, `rgba(252, 245, 226, ${0.74 + glow * 0.2})`);
      pillGrad.addColorStop(1, `rgba(244, 232, 200, ${0.84 + glow * 0.14})`);
      ctx.fillStyle = pillGrad;
      ctx.beginPath();
      ctx.roundRect(sent.x - 10, sent.y - 24, sent.w + 20, 32, 10);
      ctx.fill();

      // Golden border shimmer when Izzy walks on the sentence
      ctx.strokeStyle = glow > 0.05
        ? `rgba(226, 168, 42, ${0.42 + glow * 0.55})`
        : 'rgba(122, 92, 58, 0.34)';
      ctx.lineWidth = glow > 0.05 ? 2 : 1.2;
      ctx.beginPath();
      ctx.roundRect(sent.x - 10, sent.y - 24, sent.w + 20, 32, 10);
      ctx.stroke();

      // Calligraphic ink baseline (the physical platform top!)
      ctx.strokeStyle = glow > 0.05 ? '#c68216' : '#58412d';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sent.x, sent.y + 2);
      ctx.lineTo(sent.x + sent.w, sent.y + 2);
      ctx.stroke();

      // Decorative ink flourishes at both ends
      ctx.fillStyle = glow > 0.05 ? '#d9961f' : '#6c5138';
      ctx.beginPath();
      ctx.arc(sent.x - 2, sent.y + 2, 3, 0, Math.PI * 2);
      ctx.arc(sent.x + sent.w + 2, sent.y + 2, 3, 0, Math.PI * 2);
      ctx.fill();

      // Handwritten cursive sentence text (subtle lift ripple right under Izzy's boots!)
      ctx.font = "italic 700 15.5px Georgia, 'Palatino Linotype', serif";
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = glow > 0.05 ? '#26180f' : '#3d2c1f';

      const words = sent.text.split(' ');
      let curX = sent.x + 2;
      for (const word of words) {
        const wWidth = ctx.measureText(word + ' ').width;
        let lift = 0;
        if (sent.rippleStrength > 0.02) {
          const dist = Math.abs((curX + wWidth * 0.5 - sent.x) - sent.rippleX);
          if (dist < 46) {
            lift = Math.cos((dist / 46) * (Math.PI * 0.5)) * 4.5 * sent.rippleStrength;
          }
        }
        ctx.fillText(word, curX, sent.y - 5 - lift);
        curX += wWidth;
        if (curX > sent.x + sent.w + 4) break;
      }
      ctx.restore();
    }
  }

  _drawInteractiveObjects(ctx, state, dragUI) {
    const t = state.elapsedSec;
    const hoveredId = dragUI?.hoverTarget?.id || null;
    const draggedWord = dragUI?.active ? dragUI.wordId : null;

    for (const obj of state.objects) {
      const meta = MAGIC_WORD_MAP[obj.requiredWord] || MAGIC_WORDS[0];
      const isHovered = hoveredId === obj.id;
      const isMatchingDrag = draggedWord && !obj.solved && obj.requiredWord === draggedWord;
      const isUnlocked = state.unlockedWords.includes(obj.requiredWord);

      ctx.save();

      if (obj.kind === 'rise_pillar') {
        // Carved mossy Estoria stone block (matching Reference Frame 09!)
        const grad = ctx.createLinearGradient(obj.x, obj.y, obj.x, obj.y + obj.h);
        grad.addColorStop(0, '#727c82');
        grad.addColorStop(0.55, '#525b61');
        grad.addColorStop(1, '#343c41');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(obj.x, obj.y, obj.w, obj.h, 8);
        ctx.fill();

        // Chiseled edge highlight
        ctx.strokeStyle = obj.solved ? '#6ee7b7' : 'rgba(255, 250, 232, 0.32)';
        ctx.lineWidth = obj.solved ? 2.6 : 1.6;
        ctx.stroke();

        // Lush emerald moss cap + blooming vines when risen
        ctx.fillStyle = '#79ad47';
        ctx.beginPath();
        ctx.roundRect(obj.x - 2, obj.y - 2, obj.w + 4, 14, [8, 8, 4, 4]);
        ctx.fill();

        if (obj.solved) {
          // Blooming emerald vines trailing beneath the risen stone
          ctx.strokeStyle = '#2d8a5b';
          ctx.lineWidth = 3;
          for (let v = 0; v < 3; v++) {
            const vx = obj.x + 18 + v * 30;
            ctx.beginPath();
            ctx.moveTo(vx, obj.y + obj.h - 6);
            ctx.quadraticCurveTo(vx + Math.sin(t * 2 + v) * 8, obj.y + obj.h + 26, vx - 3, obj.y + obj.h + 52);
            ctx.stroke();
          }
          // Tiny golden blossoms on moss
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(obj.x + 20, obj.y + 3, 3.5, 0, Math.PI * 2);
          ctx.arc(obj.x + obj.w - 22, obj.y + 2, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Carved glowing rune inside stone
        this._drawObjectWordCue(ctx, obj, meta, isHovered, isMatchingDrag, isUnlocked, t);
      } else if (obj.kind === 'rise_bridge') {
        // Woven vine-wrapped journal line bridge
        ctx.fillStyle = obj.solved ? 'rgba(229, 252, 239, 0.94)' : 'rgba(247, 237, 214, 0.88)';
        ctx.beginPath();
        ctx.roundRect(obj.x, obj.y, obj.w, obj.h, 8);
        ctx.fill();
        ctx.strokeStyle = obj.solved ? '#22a06b' : '#6c5a3e';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Sprouting vine tendrils along edges
        ctx.fillStyle = obj.solved ? '#34d399' : '#5e8c49';
        for (let lx = obj.x + 16; lx < obj.x + obj.w - 10; lx += 34) {
          ctx.beginPath();
          ctx.ellipse(lx, obj.y + obj.h + 3, 7, 3.5, 0.4, 0, Math.PI * 2);
          ctx.fill();
        }

        if (obj.caption) {
          ctx.font = "italic 700 13.5px Georgia, serif";
          ctx.fillStyle = '#1d4f3b';
          ctx.textAlign = 'center';
          ctx.fillText(obj.caption, obj.x + obj.w * 0.5, obj.y + 15);
        }

        this._drawObjectWordCue(ctx, obj, meta, isHovered, isMatchingDrag, isUnlocked, t);
      } else if (obj.kind === 'break_boulder') {
        if (!obj.solved || obj.progress < 1) {
          const alpha = obj.solved ? Math.max(0, 1 - obj.progress * 1.3) : 1;
          ctx.globalAlpha = alpha;
          const cx = obj.x + obj.w * 0.5;
          const cy = obj.y + obj.h * 0.5;

          // Jagged dark-slate ink boulder polygon
          ctx.fillStyle = '#333a40';
          ctx.beginPath();
          ctx.moveTo(obj.x + 12, obj.y + obj.h);
          ctx.lineTo(obj.x - 4, obj.y + obj.h * 0.58);
          ctx.lineTo(obj.x + 8, obj.y + 16);
          ctx.lineTo(cx + 4, obj.y - 4);
          ctx.lineTo(obj.x + obj.w - 6, obj.y + 20);
          ctx.lineTo(obj.x + obj.w + 4, obj.y + obj.h * 0.65);
          ctx.lineTo(obj.x + obj.w - 8, obj.y + obj.h);
          ctx.closePath();
          ctx.fill();

          // Highlighted upper bevel
          ctx.fillStyle = '#4c565e';
          ctx.beginPath();
          ctx.moveTo(obj.x + 10, obj.y + 20);
          ctx.lineTo(cx + 4, obj.y);
          ctx.lineTo(obj.x + obj.w - 10, obj.y + 24);
          ctx.lineTo(cx, obj.y + 44);
          ctx.closePath();
          ctx.fill();

          // Glowing golden-amber fracture cracks pulsing through stone!
          const crackGlow = 0.65 + Math.sin(t * 4.5 + obj.x) * 0.35;
          ctx.strokeStyle = `rgba(251, 191, 36, ${crackGlow})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(cx - 14, obj.y + 22);
          ctx.lineTo(cx + 2, cy - 8);
          ctx.lineTo(cx - 12, cy + 20);
          ctx.moveTo(cx + 2, cy - 8);
          ctx.lineTo(cx + 20, cy + 16);
          ctx.lineTo(cx + 8, obj.y + obj.h - 14);
          ctx.stroke();

          ctx.globalAlpha = 1;
          if (!obj.solved) {
            this._drawObjectWordCue(ctx, obj, meta, isHovered, isMatchingDrag, isUnlocked, t);
          }
        }
      } else if (obj.kind === 'bright_shadow') {
        const cx = obj.x + obj.w * 0.5;
        const cy = obj.y + obj.h * 0.5;

        // Before BRIGHT: swirling twilight ink shadow zone
        const shadowAlpha = obj.solved ? Math.max(0, 1 - obj.progress * 1.25) : 0.86;
        if (shadowAlpha > 0.02) {
          ctx.save();
          ctx.globalAlpha = shadowAlpha;
          const mistGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, obj.w * 0.62);
          mistGrad.addColorStop(0, 'rgba(20, 16, 46, 0.94)');
          mistGrad.addColorStop(0.62, 'rgba(38, 28, 72, 0.78)');
          mistGrad.addColorStop(1, 'rgba(38, 28, 72, 0)');
          ctx.fillStyle = mistGrad;
          ctx.beginPath();
          ctx.ellipse(cx, cy, obj.w * 0.56, obj.h * 0.52, 0, 0, Math.PI * 2);
          ctx.fill();

          // Swirling dark ink tendrils
          ctx.strokeStyle = 'rgba(130, 110, 196, 0.34)';
          ctx.lineWidth = 2;
          for (let k = 0; k < 4; k++) {
            const ang = t * 0.8 + k * 1.57;
            ctx.beginPath();
            ctx.arc(cx + Math.cos(ang) * 42, cy + Math.sin(ang) * 26, 26 + k * 5, ang, ang + 2.2);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Expanding sunlit radial halo when BRIGHT is cast!
        if (obj.solved) {
          const sunGrad = ctx.createRadialGradient(cx, cy - 20, 10, cx, cy, obj.w * 0.72 * obj.progress);
          sunGrad.addColorStop(0, `rgba(255, 250, 200, ${0.42 * obj.progress})`);
          sunGrad.addColorStop(0.55, `rgba(253, 224, 71, ${0.18 * obj.progress})`);
          sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = sunGrad;
          ctx.beginPath();
          ctx.arc(cx, cy, obj.w * 0.72 * obj.progress, 0, Math.PI * 2);
          ctx.fill();
        }

        // Hidden / Illuminated Golden Stepping Stones
        for (const step of obj.steps || []) {
          if (obj.solved) {
            ctx.globalAlpha = Math.min(1, obj.progress * 1.4);
            const sg = ctx.createLinearGradient(step.x, step.y, step.x, step.y + step.h);
            sg.addColorStop(0, '#fff7cc');
            sg.addColorStop(0.55, '#f6c84c');
            sg.addColorStop(1, '#c98a18');
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.roundRect(step.x, step.y, step.w, step.h, 9);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.globalAlpha = 1;
          } else {
            // Faint ghostly dotted outline hinting at hidden stones
            ctx.strokeStyle = 'rgba(253, 224, 71, 0.34)';
            ctx.lineWidth = 1.8;
            ctx.setLineDash([6, 6]);
            ctx.beginPath();
            ctx.roundRect(step.x, step.y, step.w, step.h, 8);
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }

        if (!obj.solved) {
          this._drawObjectWordCue(ctx, obj, meta, isHovered, isMatchingDrag, isUnlocked, t);
        }
      } else if (obj.kind === 'repair_tear') {
        if (!obj.solved || obj.progress < 1) {
          // Dramatic jagged torn parchment gap showing starry midnight void below
          ctx.save();
          ctx.fillStyle = '#182135';
          ctx.beginPath();
          ctx.moveTo(obj.x + 4, obj.y + 4);
          ctx.lineTo(obj.x + obj.w - 4, obj.y + 4);
          ctx.lineTo(obj.x + obj.w - 14, obj.y + 185);
          ctx.lineTo(obj.x + obj.w * 0.55, obj.y + 215);
          ctx.lineTo(obj.x + 12, obj.y + 190);
          ctx.closePath();
          ctx.fill();

          // Tiny stars in the void beneath the torn diary page
          ctx.fillStyle = 'rgba(255, 248, 210, 0.68)';
          for (let s = 0; s < 7; s++) {
            const sx = obj.x + 24 + ((s * 37) % Math.max(40, obj.w - 40));
            const sy = obj.y + 48 + ((s * 29) % 115);
            ctx.beginPath();
            ctx.arc(sx, sy, 1.5 + (s % 2), 0, Math.PI * 2);
            ctx.fill();
          }

          // Frayed torn cream paper lips along left & right edges
          ctx.strokeStyle = '#f6ebd2';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(obj.x + 2, obj.y);
          ctx.lineTo(obj.x + 10, obj.y + 26);
          ctx.lineTo(obj.x + 2, obj.y + 56);
          ctx.lineTo(obj.x + 12, obj.y + 92);
          ctx.moveTo(obj.x + obj.w - 2, obj.y);
          ctx.lineTo(obj.x + obj.w - 10, obj.y + 28);
          ctx.lineTo(obj.x + obj.w - 2, obj.y + 60);
          ctx.lineTo(obj.x + obj.w - 12, obj.y + 94);
          ctx.stroke();
          ctx.restore();
        }

        if (obj.solved) {
          // Stitched parchment & warm wooden planks emerging with animated golden thread!
          const curW = obj.w * Math.min(1, obj.progress * 1.15);
          ctx.fillStyle = '#ead5ac';
          ctx.beginPath();
          ctx.roundRect(obj.x, obj.y, curW, 24, 6);
          ctx.fill();

          ctx.strokeStyle = '#8b5e34';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Glowing violet-gold crisscross stitches!
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          const stitchCount = Math.max(1, Math.floor((curW / 24)));
          for (let i = 0; i < stitchCount; i++) {
            const sx = obj.x + 10 + i * 24;
            ctx.moveTo(sx, obj.y + 3);
            ctx.lineTo(sx + 16, obj.y + 21);
            ctx.moveTo(sx + 16, obj.y + 3);
            ctx.lineTo(sx, obj.y + 21);
          }
          ctx.stroke();
        } else {
          // Dotted violet-gold ghost bridge & target cue
          ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 6]);
          ctx.beginPath();
          ctx.roundRect(obj.x + 4, obj.y + 2, obj.w - 8, 22, 6);
          ctx.stroke();
          ctx.setLineDash([]);
          this._drawObjectWordCue(ctx, obj, meta, isHovered, isMatchingDrag, isUnlocked, t);
        }
      }

      ctx.restore();
    }
  }

  _drawObjectWordCue(ctx, obj, meta, isHovered, isMatchingDrag, isUnlocked, t) {
    if (obj.solved) return;
    const c = getObjectCenter(obj);
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.8 + obj.x * 0.01);

    // Highlight magnet aura when hovering or dragging a matching word
    if (isHovered || isMatchingDrag) {
      const r = Math.max(obj.w, obj.h) * 0.52 + (isHovered ? 16 : 8) + pulse * 6;
      ctx.save();
      ctx.strokeStyle = isHovered ? '#ffffff' : meta.glow;
      ctx.lineWidth = isHovered ? 3.5 : 2.2;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, t * 1.4, t * 1.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const glowGrad = ctx.createRadialGradient(c.x, c.y, 10, c.x, c.y, r);
      glowGrad.addColorStop(0, isHovered ? 'rgba(255, 251, 215, 0.32)' : 'rgba(255, 248, 210, 0.14)');
      glowGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Calligraphic floating badge cue above/on object
    const badgeY = Math.max(70, obj.y - 24 - pulse * 3);
    const label = isHovered ? `DROP ${meta.label}!` : meta.label;

    ctx.save();
    ctx.font = "italic 700 13px Georgia, 'Palatino Linotype', serif";
    const textW = ctx.measureText(label).width;
    const pillW = textW + 22;
    const pillH = 24;

    ctx.fillStyle = isHovered ? meta.glow : isUnlocked ? 'rgba(252, 245, 224, 0.92)' : 'rgba(42, 36, 32, 0.72)';
    ctx.beginPath();
    ctx.roundRect(c.x - pillW * 0.5, badgeY - pillH * 0.5, pillW, pillH, 999);
    ctx.fill();

    ctx.strokeStyle = isHovered ? '#ffffff' : meta.glow;
    ctx.lineWidth = isHovered ? 2.4 : 1.6;
    ctx.stroke();

    ctx.fillStyle = isHovered ? '#1e160d' : isUnlocked ? meta.ink : 'rgba(245, 238, 220, 0.82)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, c.x, badgeY + 0.5);
    ctx.restore();
  }

  _drawWordPickups(ctx, state) {
    const t = state.elapsedSec;
    for (const wp of state.wordPickups) {
      if (wp.collected) continue;
      const meta = MAGIC_WORD_MAP[wp.wordId] || MAGIC_WORDS[0];
      const by = wp.y + Math.sin(wp.bobPhase) * 7;

      ctx.save();
      // Radiant halo
      const g = ctx.createRadialGradient(wp.x, by, 4, wp.x, by, 48);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.4, meta.glow);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(wp.x, by, 48, 0, Math.PI * 2);
      ctx.fill();

      // Illuminated parchment ribbon scroll
      ctx.fillStyle = meta.paperBg;
      ctx.beginPath();
      ctx.roundRect(wp.x - 42, by - 16, 84, 32, 10);
      ctx.fill();
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      ctx.font = "italic 700 15px Georgia, 'Palatino Linotype', serif";
      ctx.fillStyle = meta.ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(meta.label, wp.x, by + 1);

      // Orbiting golden ink sparks
      for (let i = 0; i < 3; i++) {
        const a = t * 2.5 + i * ((Math.PI * 2) / 3);
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(wp.x + Math.cos(a) * 44, by + Math.sin(a) * 18, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawFireflies(ctx, state) {
    const t = state.elapsedSec;
    for (const ff of state.fireflies) {
      if (ff.collected) continue;
      ctx.save();
      const pulse = 0.85 + 0.15 * Math.sin(t * 5 + ff.phase);

      // Warm amber-gold outer radial glow
      const glow = ctx.createRadialGradient(ff.x, ff.y, 2, ff.x, ff.y, 34 * pulse);
      glow.addColorStop(0, 'rgba(255, 255, 240, 0.98)');
      glow.addColorStop(0.28, 'rgba(254, 240, 138, 0.82)');
      glow.addColorStop(0.65, 'rgba(245, 166, 35, 0.34)');
      glow.addColorStop(1, 'rgba(245, 166, 35, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ff.x, ff.y, 34 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Fluttering translucent wings
      const flap = Math.sin(t * 22 + ff.phase) * 0.35;
      ctx.fillStyle = 'rgba(255, 252, 232, 0.84)';
      ctx.save();
      ctx.translate(ff.x, ff.y);
      ctx.rotate(-0.45 + flap);
      ctx.beginPath();
      ctx.ellipse(-8, -5, 8, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(0.9 - flap * 2);
      ctx.beginPath();
      ctx.ellipse(8, -5, 8, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Bright glowing body core
      ctx.fillStyle = '#fffef0';
      ctx.beginPath();
      ctx.arc(ff.x, ff.y, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawPagePortal(ctx, state) {
    const portal = state.portal;
    const t = state.elapsedSec;
    const unlocked = portal.unlocked;
    const cx = portal.x;
    const by = portal.y;

    ctx.save();
    // Ornate mossy Estoria lantern archway
    ctx.strokeStyle = unlocked ? '#d99b26' : '#5f676c';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(cx - 38, by);
    ctx.lineTo(cx - 38, by - 66);
    ctx.arc(cx, by - 66, 38, Math.PI, 0);
    ctx.lineTo(cx + 38, by);
    ctx.stroke();

    // Inner glowing portal shimmer
    const glow = ctx.createRadialGradient(cx, by - 56, 6, cx, by - 56, unlocked ? 62 : 34);
    if (unlocked) {
      glow.addColorStop(0, 'rgba(255, 252, 224, 0.96)');
      glow.addColorStop(0.45, 'rgba(253, 224, 71, 0.62)');
      glow.addColorStop(0.8, 'rgba(56, 189, 248, 0.25)');
      glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    } else {
      glow.addColorStop(0, 'rgba(195, 218, 226, 0.42)');
      glow.addColorStop(1, 'rgba(195, 218, 226, 0)');
    }
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, by - 56, unlocked ? 62 : 34, 0, Math.PI * 2);
    ctx.fill();

    // Floating illuminated book/star emblem inside arch
    const bob = Math.sin(t * 2.8) * 5;
    ctx.fillStyle = unlocked ? '#fffbeb' : 'rgba(235, 232, 222, 0.72)';
    ctx.font = "700 22px Georgia, serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(portal.isFinal ? '✦' : '❦', cx, by - 58 + bob);

    // Clear label above arch
    ctx.font = "italic 700 13px Georgia, serif";
    const collected = state.fireflies.filter((f) => f.collected).length;
    const text = unlocked
      ? portal.isFinal ? 'Complete Story →' : 'Turn Page →'
      : `Fireflies ${collected}/${state.chapter.requiredFireflies}`;
    const tw = ctx.measureText(text).width + 20;
    ctx.fillStyle = unlocked ? 'rgba(255, 248, 218, 0.94)' : 'rgba(34, 52, 58, 0.76)';
    ctx.beginPath();
    ctx.roundRect(cx - tw * 0.5, by - 134, tw, 24, 999);
    ctx.fill();
    ctx.strokeStyle = unlocked ? '#d99b26' : 'rgba(255, 248, 218, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = unlocked ? '#4a2e08' : '#f8f0dc';
    ctx.fillText(text, cx, by - 122);
    ctx.restore();
  }

  _drawIzzy(ctx, state) {
    // Protagonist Izzy: bright vermilion-red high ponytail, flowing violet cloak (Frames 09 & 10!)
    const p = state.player;
    const cx = p.x + p.w * 0.5;
    const bottomY = p.y + p.h;
    const speedRatio = Math.min(1, Math.abs(p.vx) / 260);
    const stride = p.onGround ? Math.sin(p.animTime * 9.5) * speedRatio : 0.45;
    const bob = p.onGround ? Math.abs(Math.cos(p.animTime * 9.5)) * 2.5 * speedRatio : 0;

    ctx.save();
    ctx.translate(cx, bottomY - bob);

    // Soft ground contact shadow
    if (p.onGround) {
      ctx.fillStyle = 'rgba(22, 30, 26, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, bob, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.scale(p.facing, 1);

    // Animated legs & boots
    ctx.strokeStyle = '#2a1e38';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, -16);
    ctx.lineTo(-4 - stride * 8, -2);
    ctx.moveTo(3, -16);
    ctx.lineTo(5 + stride * 8, -2);
    ctx.stroke();

    // Boots
    ctx.fillStyle = '#3b2838';
    ctx.beginPath();
    ctx.ellipse(-3 - stride * 8, -1.5, 4.5, 2.6, 0, 0, Math.PI * 2);
    ctx.ellipse(6 + stride * 8, -1.5, 4.5, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flowing Violet Cloak (deep plum inner lining + vibrant amethyst cape billowing behind)
    const sway = Math.max(-10, Math.min(14, -p.cloakSway * p.facing + (p.onGround ? 0 : 6)));
    ctx.fillStyle = '#3b1d63';
    ctx.beginPath();
    ctx.moveTo(-7, -36);
    ctx.lineTo(7, -35);
    ctx.lineTo(10, -12);
    ctx.lineTo(-12 - sway * 0.7, -11);
    ctx.closePath();
    ctx.fill();

    const cloakGrad = ctx.createLinearGradient(-10, -39, 10, -10);
    cloakGrad.addColorStop(0, '#8d5ae0');
    cloakGrad.addColorStop(0.6, '#6e3ba8');
    cloakGrad.addColorStop(1, '#4d237e');
    ctx.fillStyle = cloakGrad;
    ctx.beginPath();
    ctx.moveTo(-5, -39);
    ctx.quadraticCurveTo(8, -37, 10, -17);
    ctx.quadraticCurveTo(1, -11, -13 - sway, -13);
    ctx.quadraticCurveTo(-11 - sway * 0.4, -27, -5, -39);
    ctx.closePath();
    ctx.fill();

    // Subtle cloak hood fold & gold clasp
    ctx.fillStyle = '#a77bf0';
    ctx.beginPath();
    ctx.ellipse(0, -36, 8, 3.5, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f6c84c';
    ctx.beginPath();
    ctx.arc(5, -34, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Casting raised hand + golden calligraphy ripple!
    if (p.castPoseTimer > 0) {
      ctx.strokeStyle = '#f5d7bc';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(5, -32);
      ctx.lineTo(15, -39);
      ctx.stroke();

      ctx.strokeStyle = `rgba(253, 224, 71, ${Math.min(1, p.castPoseTimer * 2.4)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(17, -40, 10 + (0.5 - p.castPoseTimer) * 24, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Bright Vermilion-Red High Ponytail (signature Izzy silhouette!)
    const hairBounce = Math.sin(p.animTime * 9.5 - 0.8) * 3.5 * speedRatio + (p.vy * 0.012);
    ctx.fillStyle = '#d63324';
    ctx.beginPath();
    ctx.moveTo(-6, -48);
    ctx.bezierCurveTo(-18, -56 + hairBounce, -23, -38 + hairBounce, -15, -26 + hairBounce);
    ctx.bezierCurveTo(-11, -34 + hairBounce, -8, -38, -5, -43);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f2573e';
    ctx.beginPath();
    ctx.moveTo(-7, -47);
    ctx.bezierCurveTo(-16, -52 + hairBounce, -18, -38 + hairBounce, -13, -31 + hairBounce);
    ctx.quadraticCurveTo(-10, -40, -6, -44);
    ctx.closePath();
    ctx.fill();

    // Gold hair tie ribbon
    ctx.fillStyle = '#f6c84c';
    ctx.beginPath();
    ctx.arc(-6, -46, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Head & warm face
    ctx.fillStyle = '#f7dcc2';
    ctx.beginPath();
    ctx.arc(1, -45, 7.8, 0, Math.PI * 2);
    ctx.fill();

    // Crimson bangs / crown of hair
    ctx.fillStyle = '#de3c2a';
    ctx.beginPath();
    ctx.arc(0, -47, 8, Math.PI * 0.92, Math.PI * 2.08);
    ctx.lineTo(8, -45);
    ctx.quadraticCurveTo(3, -49, -6, -45);
    ctx.closePath();
    ctx.fill();

    // Expressive eye
    ctx.fillStyle = '#251a14';
    ctx.beginPath();
    ctx.arc(5, -45.2, 1.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawFireflyCompanion(ctx, state) {
    const c = state.companion;
    ctx.save();
    // Silky luminous cyan-gold trail
    for (let i = 1; i < c.trail.length; i++) {
      const a = c.trail[i - 1];
      const b = c.trail[i];
      const alpha = (i / c.trail.length) * 0.52;
      ctx.strokeStyle = `rgba(126, 232, 250, ${alpha})`;
      ctx.lineWidth = (i / c.trail.length) * 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Blue-gold companion orb glow (directly matching Reference Frames 09 & 10!)
    const glow = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, 24);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.28, '#90f1ff');
    glow.addColorStop(0.62, 'rgba(253, 224, 110, 0.36)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(c.x, c.y, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawCastBeams(ctx, state) {
    for (const b of state.castBeams) {
      const frac = b.life / b.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.min(1, frac * 1.4);
      const midX = (b.x0 + b.x1) * 0.5;
      const midY = Math.min(b.y0, b.y1) - 65;

      // Glowing calligraphic ink ribbon arc
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 7 * frac;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(b.x0, b.y0);
      ctx.quadraticCurveTo(midX, midY, b.x1, b.y1);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4 * frac;
      ctx.stroke();

      // Flying calligraphic word midway along beam
      const u = 1 - frac;
      const wx = (1 - u) * (1 - u) * b.x0 + 2 * (1 - u) * u * midX + u * u * b.x1;
      const wy = (1 - u) * (1 - u) * b.y0 + 2 * (1 - u) * u * midY + u * u * b.y1;
      ctx.font = "italic 700 18px Georgia, serif";
      ctx.fillStyle = '#fffbeb';
      ctx.textAlign = 'center';
      ctx.fillText(b.wordId, wx, wy - 8);
      ctx.restore();
    }
  }

  _drawParticles(ctx, state) {
    for (const pt of state.particles) {
      const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.fillStyle = pt.color;

      if (pt.shape === 'shard') {
        ctx.beginPath();
        ctx.moveTo(-pt.size, -pt.size * 0.4);
        ctx.lineTo(pt.size * 0.8, -pt.size * 0.7);
        ctx.lineTo(pt.size, pt.size * 0.6);
        ctx.lineTo(-pt.size * 0.5, pt.size * 0.8);
        ctx.closePath();
        ctx.fill();
      } else if (pt.shape === 'leaf') {
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size * 1.4, pt.size * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.shape === 'spark') {
        ctx.beginPath();
        ctx.moveTo(0, -pt.size * 1.4);
        ctx.lineTo(pt.size * 0.45, -pt.size * 0.45);
        ctx.lineTo(pt.size * 1.4, 0);
        ctx.lineTo(pt.size * 0.45, pt.size * 0.45);
        ctx.lineTo(0, pt.size * 1.4);
        ctx.lineTo(-pt.size * 0.45, pt.size * 0.45);
        ctx.lineTo(-pt.size * 1.4, 0);
        ctx.lineTo(-pt.size * 0.45, -pt.size * 0.45);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawFloatingTexts(ctx, state) {
    for (const ft of state.floatingTexts) {
      const alpha = Math.max(0, Math.min(1, ft.life / (ft.maxLife * 0.45)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "italic 700 17px Georgia, 'Palatino Linotype', serif";
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(253, 247, 232, 0.92)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  _drawForegroundFoliage(ctx, state, palette) {
    // Silhouetted Estoria bushes framing lower corners (matching Reference Frames 09 & 10!)
    const sway = Math.sin(state.elapsedSec * 1.5) * 4;
    ctx.save();
    ctx.fillStyle = palette.foreLeaf;
    ctx.globalAlpha = 0.85;
    const clusters = [
      { x: 46, y: WORLD_H - 8, r: 62 },
      { x: 118, y: WORLD_H + 14, r: 54 },
      { x: 960, y: WORLD_H + 18, r: 44 },
      { x: WORLD_W - 122, y: WORLD_H + 10, r: 58 },
      { x: WORLD_W - 44, y: WORLD_H - 12, r: 66 },
    ];
    for (const cl of clusters) {
      ctx.beginPath();
      ctx.arc(cl.x + sway * 0.4, cl.y, cl.r, 0, Math.PI * 2);
      ctx.arc(cl.x - cl.r * 0.55 + sway * 0.6, cl.y + 16, cl.r * 0.72, 0, Math.PI * 2);
      ctx.arc(cl.x + cl.r * 0.52 + sway * 0.5, cl.y + 18, cl.r * 0.68, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawWordRibbon(ctx, state, dragUI) {
    const t = state.elapsedSec;
    const compact = this.width <= 520 || this.height <= 460;

    // Subtle open-ribbon parchment tray backing
    if (this.wordSlots.length > 0) {
      const first = this.wordSlots[0];
      const last = this.wordSlots[this.wordSlots.length - 1];
      const padX = 7;
      const padY = 5;
      ctx.save();
      ctx.fillStyle = 'rgba(20, 48, 54, 0.52)';
      ctx.beginPath();
      ctx.roundRect(
        first.x - padX,
        first.y - padY,
        last.x + last.w - first.x + padX * 2,
        first.h + padY * 2,
        14
      );
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 240, 211, 0.32)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }

    // Check which words have active unsolved targets right now so we give gentle pulsing cues
    const activeNeeded = new Set(
      state.objects.filter((o) => !o.solved).map((o) => o.requiredWord)
    );

    for (const slot of this.wordSlots) {
      const meta = MAGIC_WORD_MAP[slot.wordId];
      const unlocked = state.unlockedWords.includes(slot.wordId);
      const isDraggingThis = dragUI?.active && dragUI.wordId === slot.wordId;
      const isSelected = state.selectedWordId === slot.wordId;
      const isNeeded = unlocked && activeNeeded.has(slot.wordId);
      const pulseBoost = state.wordPulseTimers[slot.wordId] || 0;

      ctx.save();
      if (isNeeded && !isDraggingThis) {
        const glowAlpha = 0.25 + 0.2 * Math.sin(t * 4.2 + Number(slot.key)) + Math.min(0.4, pulseBoost * 0.3);
        window.GamesParkGraphics?.drawGlow(
          ctx,
          slot.x + slot.w * 0.5,
          slot.y + slot.h * 0.5,
          Math.max(slot.w, slot.h) * 0.58,
          meta.glow,
          Math.min(0.5, glowAlpha)
        );
        ctx.fillStyle = `rgba(255, 250, 224, ${glowAlpha})`;
        ctx.beginPath();
        ctx.roundRect(slot.x - 2, slot.y - 2, slot.w + 4, slot.h + 4, 11);
        ctx.fill();
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = meta.glow;
        ctx.globalAlpha = Math.min(0.65, glowAlpha);
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = !unlocked
        ? 'rgba(25, 42, 46, 0.52)'
        : isDraggingThis
          ? 'rgba(255, 247, 214, 0.5)'
          : meta.paperBg;
      ctx.beginPath();
      ctx.roundRect(slot.x, slot.y, slot.w, slot.h, 9);
      ctx.fill();

      ctx.strokeStyle = !unlocked
        ? 'rgba(255, 244, 218, 0.2)'
        : isSelected || isDraggingThis
          ? meta.glow
          : meta.color;
      ctx.lineWidth = isSelected || isDraggingThis ? 2.4 : 1.5;
      ctx.stroke();

      // Key badge ("1".."4")
      if (!compact) {
        ctx.fillStyle = unlocked ? meta.color : 'rgba(255, 255, 255, 0.16)';
        ctx.beginPath();
        ctx.arc(slot.x + 13, slot.y + slot.h * 0.5, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '700 10px system-ui, sans-serif';
        ctx.fillStyle = unlocked ? '#fffdf5' : 'rgba(255, 248, 228, 0.5)';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(slot.key, slot.x + 13, slot.y + slot.h * 0.5 + 0.5);
      }

      // Calligraphic Magic Word label
      ctx.font = compact
        ? "italic 700 12px Georgia, 'Palatino Linotype', serif"
        : "italic 700 14.5px Georgia, 'Palatino Linotype', serif";
      ctx.fillStyle = unlocked ? meta.ink : 'rgba(245, 236, 215, 0.42)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const labelX = compact ? slot.x + slot.w * 0.5 : slot.x + slot.w * 0.5 + 8;
      ctx.fillText(meta.label, labelX, slot.y + slot.h * 0.5 + 0.5);

      ctx.restore();
    }
  }

  _drawActiveWordDrag(ctx, state, dragUI) {
    const meta = MAGIC_WORD_MAP[dragUI.wordId];
    if (!meta) return;

    ctx.save();
    // Glowing calligraphic ink trail following pointer path
    const trail = dragUI.trail || [];
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      const frac = i / trail.length;
      ctx.strokeStyle = meta.glow;
      ctx.globalAlpha = frac * 0.78;
      ctx.lineWidth = frac * 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = frac * 0.6;
      ctx.lineWidth = frac * 3;
      ctx.stroke();
    }

    ctx.globalAlpha = 1;

    // If hovering a valid matching target, draw a luminous magnetic tether line!
    if (dragUI.hoverTarget) {
      const c = getObjectCenter(dragUI.hoverTarget);
      const ts = this.worldToScreen(c.x, c.y);
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(dragUI.x, dragUI.y);
      ctx.lineTo(ts.x, ts.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Floating dragged calligraphic word seal
    const yOff = dragUI.isTouch ? -34 : -8;
    const px = dragUI.x;
    const py = dragUI.y + yOff;

    const halo = ctx.createRadialGradient(px, py, 6, px, py, 56);
    halo.addColorStop(0, '#ffffff');
    halo.addColorStop(0.45, meta.glow);
    halo.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(px, py, 56, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = meta.paperBg;
    ctx.beginPath();
    ctx.roundRect(px - 48, py - 19, 96, 38, 12);
    ctx.fill();
    ctx.strokeStyle = dragUI.hoverTarget ? '#ffffff' : meta.color;
    ctx.lineWidth = dragUI.hoverTarget ? 3 : 2.4;
    ctx.stroke();

    ctx.font = "italic 700 17px Georgia, 'Palatino Linotype', serif";
    ctx.fillStyle = meta.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(meta.label, px, py + 1);
    ctx.restore();
  }

  _drawPageBloomTransition(ctx, state) {
    const tr = state.pageTransition;
    const p = Math.max(0, Math.min(1, tr.timer / tr.duration));
    const bell = Math.sin(p * Math.PI); // 0 -> 1 -> 0

    ctx.save();
    // Sweeping cream journal page turn shadow
    const sweepX = this.width * (1.15 - p * 1.3);
    const pageGrad = ctx.createLinearGradient(sweepX - 180, 0, sweepX + 180, 0);
    pageGrad.addColorStop(0, 'rgba(248, 238, 214, 0)');
    pageGrad.addColorStop(0.35, `rgba(250, 241, 218, ${0.95 * bell})`);
    pageGrad.addColorStop(0.55, `rgba(255, 251, 236, ${0.98 * bell})`);
    pageGrad.addColorStop(0.75, `rgba(170, 134, 86, ${0.45 * bell})`);
    pageGrad.addColorStop(1, 'rgba(248, 238, 214, 0)');

    ctx.fillStyle = `rgba(249, 239, 216, ${0.88 * bell})`;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.fillStyle = pageGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Golden watercolor bloom crest in center
    const bloomR = 90 + bell * 160;
    const bloom = ctx.createRadialGradient(this.width * 0.5, this.height * 0.5, 10, this.width * 0.5, this.height * 0.5, bloomR);
    bloom.addColorStop(0, `rgba(254, 240, 138, ${0.62 * bell})`);
    bloom.addColorStop(0.6, `rgba(88, 183, 197, ${0.26 * bell})`);
    bloom.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(this.width * 0.5, this.height * 0.5, bloomR, 0, Math.PI * 2);
    ctx.fill();

    // Next page title calligraphy
    ctx.globalAlpha = bell;
    ctx.font = "italic 700 28px Georgia, 'Palatino Linotype', serif";
    ctx.fillStyle = '#332418';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tr.toTitle || 'Turning Page...', this.width * 0.5, this.height * 0.5);
    ctx.restore();
  }
}
