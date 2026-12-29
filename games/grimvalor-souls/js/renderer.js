// Grimvalor: Dark Citadel — 2.5D Torchlit Gothic Stone Citadel Renderer

const THEME_PALETTES = {
  lantern: {
    wallBase: '#472816',
    wallMid: '#683c20',
    wallLit: '#9a5f32',
    wallDark: '#1b0d07',
    mortar: '#180c07',
    pillarBase: '#643d23',
    pillarLit: '#b67942',
    pillarDark: '#26130a',
    tileLight: '#cfa677',
    tileLightLit: '#edd0a4',
    tileDark: '#4a2415',
    tileDarkLit: '#6c3720',
    lanternCore: '#fff6cc',
    lanternGlow: '255, 162, 54',
    bannerColor: null,
  },
  nave: {
    wallBase: '#3a2016',
    wallMid: '#593121',
    wallLit: '#8d4c2c',
    wallDark: '#150907',
    mortar: '#140806',
    pillarBase: '#533020',
    pillarLit: '#a8673e',
    pillarDark: '#21100a',
    tileLight: '#c49b72',
    tileLightLit: '#e4c298',
    tileDark: '#3f1e15',
    tileDarkLit: '#622e1f',
    lanternCore: '#ffefc2',
    lanternGlow: '255, 134, 46',
    bannerColor: '#4c1814',
  },
  throne: {
    wallBase: '#381b13',
    wallMid: '#56291b',
    wallLit: '#944324',
    wallDark: '#130705',
    mortar: '#120605',
    pillarBase: '#4d271c',
    pillarLit: '#a85b34',
    pillarDark: '#1d0c08',
    tileLight: '#c8986c',
    tileLightLit: '#ebb988',
    tileDark: '#3c1812',
    tileDarkLit: '#64261a',
    lanternCore: '#fff0bd',
    lanternGlow: '255, 122, 36',
    bannerColor: '#7a1612',
  },
};

function hash2d(a, b) {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let cssW = 1280;
  let cssH = 800;
  let dpr = 1;

  function resize() {
    const stageEl = canvas.parentElement || canvas;
    const stageSize = window.GamesParkLandscape && typeof window.GamesParkLandscape.getStageSize === 'function'
      ? window.GamesParkLandscape.getStageSize(stageEl)
      : (() => {
          const rect = canvas.getBoundingClientRect();
          return {
            width: canvas.clientWidth || rect.width || window.innerWidth,
            height: canvas.clientHeight || rect.height || window.innerHeight,
          };
        })();
    cssW = Math.max(300, Math.round(stageSize.width || window.innerWidth));
    cssH = Math.max(240, Math.round(stageSize.height || window.innerHeight));
    dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function getCameraMetrics() {
    const insets = window.GamesParkLandscape && typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
      ? window.GamesParkLandscape.getSafePlayInsets()
      : { top: 0, bottom: 0, left: 0, right: 0 };
    const isPortrait = cssH > cssW * 1.15;
    let scale = clamp(cssH / 520, 0.62, 1.32);
    if (isPortrait) {
      scale = clamp(Math.min(scale, cssW / 540), 0.58, 1.05);
    } else if (cssW < 680) {
      scale = clamp(Math.min(scale, cssW / 660), 0.58, 1.1);
    }
    const groundScreenY = isPortrait
      ? cssH * 0.66
      : insets.bottom > 0
        ? (cssH <= 520 ? Math.min(cssH * 0.64, cssH - insets.bottom * 1.02) : Math.min(cssH * 0.72, cssH - insets.bottom * 1.08))
        : cssH < 460
          ? cssH * 0.74
          : cssH * 0.72;
    const viewWorldWidth = cssW / scale;
    return { scale, groundScreenY, viewWorldWidth, isPortrait, insets };
  }

  function drawStoneWallAndArchitecture(state, zone, pal, cam, metrics) {
    const { scale, groundScreenY } = metrics;
    const floorBackY = groundScreenY - 46 * scale;
    const ceilingH = 38 * scale;
    const wallTopY = ceilingH;
    const wallH = Math.max(80, floorBackY - wallTopY);

    // Base warm-dark citadel backdrop gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, floorBackY);
    bgGrad.addColorStop(0, pal.wallDark);
    bgGrad.addColorStop(0.24, pal.wallBase);
    bgGrad.addColorStop(0.68, pal.wallMid);
    bgGrad.addColorStop(1, pal.wallBase);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, cssW, floorBackY + 4);

    // Staggered ashlar stone bricks scrolling with world camera (0.86x depth parallax)
    const wallScroll = cam.x * scale * 0.86;
    const brickW = 68 * scale;
    const brickH = 34 * scale;
    const rows = Math.ceil(wallH / brickH) + 1;
    const startCol = Math.floor(wallScroll / brickW) - 1;
    const cols = Math.ceil(cssW / brickW) + 3;

    // Precompute lantern screen positions so bricks catch warm amber light
    const baySpacing = 370;
    const firstBay = Math.floor((wallScroll / scale - 200) / baySpacing) - 1;
    const lastBay = Math.ceil((wallScroll / scale + cssW / scale + 200) / baySpacing) + 1;
    const lanterns = [];
    for (let b = firstBay; b <= lastBay; b++) {
      const bayWorldX = b * baySpacing;
      const sx1 = (bayWorldX - 88) * scale - wallScroll;
      const sx2 = (bayWorldX + 88) * scale - wallScroll;
      const ly = wallTopY + wallH * 0.34;
      lanterns.push({ x: sx1, y: ly, seed: b * 2 });
      lanterns.push({ x: sx2, y: ly, seed: b * 2 + 1 });
    }

    // Draw textured stone bricks
    ctx.lineWidth = Math.max(1, 1.4 * scale);
    for (let r = 0; r < rows; r++) {
      const by = wallTopY + r * brickH;
      if (by > floorBackY) break;
      const stagger = (r % 2) * (brickW * 0.5);
      for (let c = 0; c < cols; c++) {
        const colIdx = startCol + c;
        const bx = colIdx * brickW - wallScroll - stagger;
        const h = hash2d(colIdx, r);

        // Compute nearest lantern warmth
        let warmth = 0;
        const cx = bx + brickW * 0.5;
        const cy = by + brickH * 0.5;
        for (let i = 0; i < lanterns.length; i++) {
          const d = Math.hypot(cx - lanterns[i].x, cy - lanterns[i].y);
          if (d < 210 * scale) {
            warmth = Math.max(warmth, 1 - d / (210 * scale));
          }
        }

        const shade = (h - 0.5) * 0.22;
        if (warmth > 0.32) {
          ctx.fillStyle = pal.wallLit;
          ctx.globalAlpha = clamp(0.45 + warmth * 0.5 + shade, 0.2, 0.95);
        } else {
          ctx.fillStyle = h > 0.5 ? pal.wallMid : pal.wallBase;
          ctx.globalAlpha = clamp(0.65 + shade, 0.4, 0.9);
        }
        ctx.fillRect(bx + 1, by + 1, brickW - 2, brickH - 2);

        // Subtle stone bevel highlight along top edge
        ctx.globalAlpha = 0.08 + warmth * 0.16;
        ctx.fillStyle = '#ffd7a0';
        ctx.fillRect(bx + 2, by + 1.5, brickW - 4, Math.max(1.5, 2.2 * scale));

        // Mortar outline
        ctx.globalAlpha = 0.65;
        ctx.strokeStyle = pal.mortar;
        ctx.strokeRect(bx + 0.5, by + 0.5, brickW - 1, brickH - 1);
      }
    }
    ctx.globalAlpha = 1;

    // Draw Arched Shadowed Alcoves, Tapestries, Pillars & Lanterns per bay
    for (let b = firstBay; b <= lastBay; b++) {
      const bayWorldX = b * baySpacing;
      const bayX = bayWorldX * scale - wallScroll;

      // Arched recessed alcove between paired pillars
      const archW = 114 * scale;
      const archH = wallH * 0.78;
      const archBottomY = floorBackY;
      const archTopY = archBottomY - archH;
      const archRad = archW * 0.5;

      // Outer carved stone archivolt frame
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(bayX - archRad - 9 * scale, archBottomY);
      ctx.lineTo(bayX - archRad - 9 * scale, archTopY + archRad);
      ctx.arc(bayX, archTopY + archRad, archRad + 9 * scale, Math.PI, 0, false);
      ctx.lineTo(bayX + archRad + 9 * scale, archBottomY);
      ctx.closePath();
      ctx.fillStyle = pal.pillarLit;
      ctx.fill();
      ctx.strokeStyle = pal.wallDark;
      ctx.lineWidth = 2 * scale;
      ctx.stroke();

      // Deep shadowed recessed alcove interior
      ctx.beginPath();
      ctx.moveTo(bayX - archRad, archBottomY);
      ctx.lineTo(bayX - archRad, archTopY + archRad);
      ctx.arc(bayX, archTopY + archRad, archRad, Math.PI, 0, false);
      ctx.lineTo(bayX + archRad, archBottomY);
      ctx.closePath();
      const recessGrad = ctx.createLinearGradient(bayX, archTopY, bayX, archBottomY);
      recessGrad.addColorStop(0, '#0f0503');
      recessGrad.addColorStop(0.55, '#240e08');
      recessGrad.addColorStop(1, '#36160c');
      ctx.fillStyle = recessGrad;
      ctx.fill();
      ctx.clip();

      // Hanging shadowed tapestry / weathered drape inside alcove (matches grimvalor_1.png)
      const drapeTop = archTopY + archH * 0.32;
      ctx.fillStyle = pal.bannerColor || '#321b14';
      ctx.beginPath();
      ctx.moveTo(bayX - archRad * 0.84, drapeTop);
      ctx.lineTo(bayX + archRad * 0.84, drapeTop);
      ctx.lineTo(bayX + archRad * 0.78, archBottomY);
      ctx.lineTo(bayX - archRad * 0.78, archBottomY);
      ctx.closePath();
      ctx.fill();

      // Vertical fabric folds on tapestry
      ctx.strokeStyle = 'rgba(0,0,0,0.42)';
      ctx.lineWidth = 3 * scale;
      for (let f = -2; f <= 2; f++) {
        ctx.beginPath();
        ctx.moveTo(bayX + f * 17 * scale, drapeTop);
        ctx.lineTo(bayX + f * 15 * scale + Math.sin(state.time * 1.2 + b + f) * 2 * scale, archBottomY);
        ctx.stroke();
      }
      if (pal.bannerColor) {
        // Gold gothic trim stripe on royal citadel banners
        ctx.strokeStyle = 'rgba(222, 166, 78, 0.45)';
        ctx.lineWidth = 2 * scale;
        ctx.strokeRect(bayX - archRad * 0.56, drapeTop + 6 * scale, archRad * 1.12, archH * 0.52);
      }

      // Inner arch shadow depth rim
      ctx.strokeStyle = 'rgba(0,0,0,0.72)';
      ctx.lineWidth = 8 * scale;
      ctx.stroke();
      ctx.restore();

      // Flanking Carved Stone Pillars
      drawCarvedPillar(bayX - 96 * scale, wallTopY, floorBackY, scale, pal);
      drawCarvedPillar(bayX + 96 * scale, wallTopY, floorBackY, scale, pal);

      // Wall Lanterns mounted on iron brackets flanking the alcove
      const ly = wallTopY + wallH * 0.34;
      drawWallLantern(bayX - 82 * scale, ly, -1, scale, pal, state.time, b * 1.7);
      drawWallLantern(bayX + 82 * scale, ly, 1, scale, pal, state.time, b * 2.3 + 1.1);
    }

    // Dark vaulted stone ceiling beams across the top
    const ceilGrad = ctx.createLinearGradient(0, 0, 0, ceilingH + 22 * scale);
    ceilGrad.addColorStop(0, '#0a0403');
    ceilGrad.addColorStop(0.65, '#190c07');
    ceilGrad.addColorStop(1, 'rgba(25,12,7,0)');
    ctx.fillStyle = ceilGrad;
    ctx.fillRect(0, 0, cssW, ceilingH + 22 * scale);

    // Overhead gothic rib slabs
    const slabW = 190 * scale;
    const firstSlab = Math.floor(wallScroll / slabW) - 1;
    const slabCount = Math.ceil(cssW / slabW) + 3;
    for (let i = 0; i < slabCount; i++) {
      const sx = (firstSlab + i) * slabW - wallScroll;
      ctx.fillStyle = '#24120a';
      ctx.fillRect(sx, 0, slabW - 14 * scale, ceilingH * 0.72);
      ctx.fillStyle = 'rgba(255, 178, 92, 0.14)';
      ctx.fillRect(sx, ceilingH * 0.66, slabW - 14 * scale, 2.5 * scale);
    }
  }

  function drawCarvedPillar(cx, topY, bottomY, scale, pal) {
    const w = 44 * scale;
    const h = bottomY - topY;
    const x = cx - w * 0.5;

    // Shaft gradient (3D cylindrical/fluted feel)
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, pal.pillarDark);
    grad.addColorStop(0.28, pal.pillarBase);
    grad.addColorStop(0.55, pal.pillarLit);
    grad.addColorStop(0.84, pal.pillarBase);
    grad.addColorStop(1, pal.pillarDark);
    ctx.fillStyle = grad;
    ctx.fillRect(x, topY, w, h);

    // Horizontal stone block seams on pillar
    ctx.strokeStyle = 'rgba(18, 8, 5, 0.55)';
    ctx.lineWidth = Math.max(1, 1.4 * scale);
    const segH = 38 * scale;
    for (let y = topY + segH; y < bottomY - 24 * scale; y += segH) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y);
      ctx.stroke();
    }

    // Fluted vertical groove shadow lines
    ctx.strokeStyle = 'rgba(24, 10, 5, 0.3)';
    for (let f = -1; f <= 1; f++) {
      ctx.beginPath();
      ctx.moveTo(cx + f * 10 * scale, topY + 26 * scale);
      ctx.lineTo(cx + f * 10 * scale, bottomY - 34 * scale);
      ctx.stroke();
    }

    // Carved gothic capital (top)
    const capW = w + 16 * scale;
    const capH = 30 * scale;
    ctx.fillStyle = pal.pillarLit;
    ctx.fillRect(cx - capW * 0.5, topY, capW, capH * 0.5);
    ctx.fillStyle = pal.pillarBase;
    ctx.fillRect(cx - capW * 0.44, topY + capH * 0.5, capW * 0.88, capH * 0.5);
    // Relief gothic emblem on capital
    ctx.strokeStyle = 'rgba(28, 12, 6, 0.65)';
    ctx.beginPath();
    ctx.moveTo(cx, topY + 6 * scale);
    ctx.lineTo(cx + 8 * scale, topY + 15 * scale);
    ctx.lineTo(cx, topY + 24 * scale);
    ctx.lineTo(cx - 8 * scale, topY + 15 * scale);
    ctx.closePath();
    ctx.stroke();

    // Carved ornate plinth base (bottom)
    const baseW = w + 18 * scale;
    const baseH = 34 * scale;
    ctx.fillStyle = pal.pillarBase;
    ctx.fillRect(cx - baseW * 0.46, bottomY - baseH, baseW * 0.92, baseH * 0.55);
    ctx.fillStyle = pal.pillarLit;
    ctx.fillRect(cx - baseW * 0.5, bottomY - baseH * 0.45, baseW, baseH * 0.45);
    ctx.strokeStyle = 'rgba(18, 8, 5, 0.68)';
    ctx.strokeRect(cx - baseW * 0.5, bottomY - baseH * 0.45, baseW, baseH * 0.45);
  }

  function drawWallLantern(x, y, side, scale, pal, time, seed) {
    const flicker = 0.91 + Math.sin(time * 8.4 + seed) * 0.05 + Math.sin(time * 17.3 + seed * 2) * 0.04;

    // Volumetric warm orange light halo (additive blend)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const outerR = 165 * scale * flicker;
    const gOuter = ctx.createRadialGradient(x, y + 8 * scale, 4 * scale, x, y + 8 * scale, outerR);
    gOuter.addColorStop(0, `rgba(${pal.lanternGlow}, 0.52)`);
    gOuter.addColorStop(0.32, `rgba(${pal.lanternGlow}, 0.24)`);
    gOuter.addColorStop(0.7, `rgba(${pal.lanternGlow}, 0.07)`);
    gOuter.addColorStop(1, `rgba(${pal.lanternGlow}, 0)`);
    ctx.fillStyle = gOuter;
    ctx.beginPath();
    ctx.arc(x, y + 8 * scale, outerR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Wrought-iron bracket mounted to pillar
    ctx.strokeStyle = '#1b0d08';
    ctx.lineWidth = Math.max(1.8, 2.5 * scale);
    ctx.beginPath();
    ctx.moveTo(x - side * 14 * scale, y - 14 * scale);
    ctx.lineTo(x, y - 14 * scale);
    ctx.lineTo(x, y - 4 * scale);
    ctx.moveTo(x - side * 14 * scale, y - 4 * scale);
    ctx.quadraticCurveTo(x - side * 4 * scale, y - 6 * scale, x - side * 2 * scale, y - 14 * scale);
    ctx.stroke();

    // Lantern cage housing
    const lw = 16 * scale;
    const lh = 24 * scale;
    ctx.fillStyle = pal.lanternCore;
    ctx.beginPath();
    ctx.moveTo(x - lw * 0.5, y);
    ctx.lineTo(x + lw * 0.5, y);
    ctx.lineTo(x + lw * 0.36, y + lh);
    ctx.lineTo(x - lw * 0.36, y + lh);
    ctx.closePath();
    ctx.fill();

    // Glowing inner flame
    ctx.fillStyle = '#ff9824';
    ctx.beginPath();
    ctx.ellipse(x, y + lh * 0.55, lw * 0.28 * flicker, lh * 0.34 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(x, y + lh * 0.58, lw * 0.14, lh * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Iron lantern cap & ribs
    ctx.strokeStyle = '#241109';
    ctx.lineWidth = Math.max(1.3, 1.8 * scale);
    ctx.beginPath();
    ctx.moveTo(x - lw * 0.62, y);
    ctx.lineTo(x, y - 6 * scale);
    ctx.lineTo(x + lw * 0.62, y);
    ctx.closePath();
    ctx.fillStyle = '#1e0e08';
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x - lw * 0.5, y);
    ctx.lineTo(x - lw * 0.36, y + lh);
    ctx.lineTo(x + lw * 0.36, y + lh);
    ctx.lineTo(x + lw * 0.5, y);
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + lh);
    ctx.stroke();
  }

  function drawCheckeredFloor(state, zone, pal, cam, metrics) {
    const { scale, groundScreenY } = metrics;
    const floorBackY = groundScreenY - 46 * scale;
    const floorFrontY = groundScreenY + 34 * scale;
    const floorDepth = floorFrontY - floorBackY;

    // Back molding trim where wall meets checkered floor
    ctx.fillStyle = pal.pillarDark;
    ctx.fillRect(0, floorBackY - 4 * scale, cssW, 6 * scale);

    // 2.5D Perspective Checkered Stone Tiles (4 perspective rows!)
    const rows = 4;
    const rowY = [];
    for (let i = 0; i <= rows; i++) {
      // Nonlinear perspective spacing (narrower in back, wider near camera)
      const t = i / rows;
      rowY.push(floorBackY + floorDepth * Math.pow(t, 1.24));
    }

    const baseTileW = 62 * scale;
    const centerScreenX = cssW * 0.5;
    const wallScroll = cam.x * scale * 0.86;
    const frontScroll = cam.x * scale * 1.04;

    for (let r = 0; r < rows; r++) {
      const y0 = rowY[r];
      const y1 = rowY[r + 1];
      const t0 = r / rows;
      const t1 = (r + 1) / rows;
      const persp0 = 0.88 + t0 * 0.24;
      const persp1 = 0.88 + t1 * 0.24;
      const scroll0 = wallScroll + (frontScroll - wallScroll) * t0;
      const scroll1 = wallScroll + (frontScroll - wallScroll) * t1;

      const minIdx = Math.floor((scroll0 - (centerScreenX + 80) / persp0) / baseTileW) - 2;
      const maxIdx = Math.ceil((scroll1 + (centerScreenX + 80) / persp0) / baseTileW) + 2;

      for (let c = minIdx; c <= maxIdx; c++) {
        // Compute perspective tile corners relative to screen center
        const x0L = centerScreenX + (c * baseTileW - scroll0) * persp0;
        const x0R = centerScreenX + ((c + 1) * baseTileW - scroll0) * persp0;
        const x1L = centerScreenX + (c * baseTileW - scroll1) * persp1;
        const x1R = centerScreenX + ((c + 1) * baseTileW - scroll1) * persp1;

        if (x1R < -20 || x1L > cssW + 20) continue;

        const isLight = ((c + r) & 1) === 0;
        const tileMidX = (x0L + x1R) * 0.5;
        // Subtle warm light sheen near lanterns
        const lanternCycle = Math.abs(Math.sin((tileMidX + wallScroll) / (185 * scale) * Math.PI));
        const lit = lanternCycle > 0.58;

        ctx.fillStyle = isLight
          ? (lit ? pal.tileLightLit : pal.tileLight)
          : (lit ? pal.tileDarkLit : pal.tileDark);

        ctx.beginPath();
        ctx.moveTo(x0L, y0);
        ctx.lineTo(x0R, y0);
        ctx.lineTo(x1R, y1);
        ctx.lineTo(x1L, y1);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(24, 10, 6, 0.42)';
        ctx.lineWidth = Math.max(0.8, 1.1 * scale);
        ctx.stroke();
      }
    }

    // Warm golden ambient sheen across floor from overhead lanterns
    const sheen = ctx.createLinearGradient(0, floorBackY, 0, floorFrontY);
    sheen.addColorStop(0, `rgba(${pal.lanternGlow}, 0.22)`);
    sheen.addColorStop(0.55, `rgba(${pal.lanternGlow}, 0.06)`);
    sheen.addColorStop(1, 'rgba(10, 4, 2, 0.34)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, floorBackY, cssW, floorDepth);

    // Thick Carved Stone Floor Ledge / Cornice Apron below checkered tiles
    const apronH = 22 * scale;
    const apronGrad = ctx.createLinearGradient(0, floorFrontY, 0, floorFrontY + apronH);
    apronGrad.addColorStop(0, '#9f6a3f');
    apronGrad.addColorStop(0.28, '#62381e');
    apronGrad.addColorStop(0.75, '#30170c');
    apronGrad.addColorStop(1, '#120704');
    ctx.fillStyle = apronGrad;
    ctx.fillRect(0, floorFrontY, cssW, apronH);

    // Lower dark stone brick sub-wall beneath the walkway
    const subY = floorFrontY + apronH;
    if (subY < cssH) {
      const subGrad = ctx.createLinearGradient(0, subY, 0, cssH);
      subGrad.addColorStop(0, '#2a140b');
      subGrad.addColorStop(0.5, '#160905');
      subGrad.addColorStop(1, '#090402');
      ctx.fillStyle = subGrad;
      ctx.fillRect(0, subY, cssW, cssH - subY);

      const subScroll = cam.x * scale * 1.06;
      const bw = 72 * scale;
      const bh = 32 * scale;
      const startC = Math.floor(subScroll / bw) - 1;
      const cnt = Math.ceil(cssW / bw) + 3;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.lineWidth = 1.2 * scale;
      const subRows = Math.max(6, Math.ceil((cssH - subY) / bh) + 1);
      for (let r = 0; r < subRows; r++) {
        const y = subY + r * bh;
        if (y > cssH) break;
        const off = (r % 2) * (bw * 0.5);
        for (let c = 0; c < cnt; c++) {
          const x = (startC + c) * bw - subScroll - off;
          ctx.strokeRect(x, y, bw, bh);
        }
      }
    }
  }

  function drawPlatformsAndPortal(state, zone, pal, cam, metrics) {
    const { scale, groundScreenY } = metrics;

    // Elevated carved stone dais platforms
    for (const plat of zone.platforms) {
      const sx = (plat.x - cam.x) * scale;
      const sy = groundScreenY + plat.y * scale;
      const sw = plat.w * scale;
      const sh = 18 * scale;
      if (sx + sw < -30 || sx > cssW + 30) continue;

      // Cast soft drop shadow onto floor below
      ctx.fillStyle = 'rgba(10, 4, 2, 0.42)';
      ctx.fillRect(sx + 8 * scale, groundScreenY - 6 * scale, sw - 16 * scale, 10 * scale);

      // Iron support corbels
      ctx.fillStyle = '#1b0d08';
      ctx.beginPath();
      ctx.moveTo(sx + 10 * scale, sy + sh);
      ctx.lineTo(sx + 28 * scale, sy + sh);
      ctx.lineTo(sx + 10 * scale, sy + sh + 22 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(sx + sw - 10 * scale, sy + sh);
      ctx.lineTo(sx + sw - 28 * scale, sy + sh);
      ctx.lineTo(sx + sw - 10 * scale, sy + sh + 22 * scale);
      ctx.closePath();
      ctx.fill();

      // Stone slab body
      const slabGrad = ctx.createLinearGradient(0, sy, 0, sy + sh);
      slabGrad.addColorStop(0, pal.tileLightLit);
      slabGrad.addColorStop(0.32, pal.pillarLit);
      slabGrad.addColorStop(1, pal.pillarDark);
      ctx.fillStyle = slabGrad;
      ctx.fillRect(sx, sy, sw, sh);
      ctx.strokeStyle = '#180a06';
      ctx.lineWidth = 1.6 * scale;
      ctx.strokeRect(sx, sy, sw, sh);
    }

    // Zone Exit Sanctuary Gate (Zones I and II)
    if (state.zoneIndex < 2) {
      const px = (zone.portalX - cam.x) * scale;
      const py = groundScreenY;
      if (px > -120 && px < cssW + 120) {
        const gw = 76 * scale;
        const gh = 132 * scale;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(px - gw * 0.5, py);
        ctx.lineTo(px - gw * 0.5, py - gh + gw * 0.5);
        ctx.arc(px, py - gh + gw * 0.5, gw * 0.5, Math.PI, 0, false);
        ctx.lineTo(px + gw * 0.5, py);
        ctx.closePath();

        if (state.portalOpen) {
          const pGrad = ctx.createRadialGradient(px, py - gh * 0.45, 6 * scale, px, py - gh * 0.45, gh * 0.65);
          pGrad.addColorStop(0, '#fff7cf');
          pGrad.addColorStop(0.45, '#ff9824');
          pGrad.addColorStop(0.85, '#99220a');
          pGrad.addColorStop(1, '#220804');
          ctx.fillStyle = pGrad;
          ctx.fill();
        } else {
          ctx.fillStyle = '#160906';
          ctx.fill();
          // Sealed iron portcullis bars
          ctx.strokeStyle = '#4e3528';
          ctx.lineWidth = 3 * scale;
          for (let i = -2; i <= 2; i++) {
            ctx.beginPath();
            ctx.moveTo(px + i * 12 * scale, py - gh + 10 * scale);
            ctx.lineTo(px + i * 12 * scale, py);
            ctx.stroke();
          }
        }
        ctx.strokeStyle = state.portalOpen ? '#ffd878' : '#734a28';
        ctx.lineWidth = 4 * scale;
        ctx.stroke();

        if (state.portalOpen) {
          ctx.font = `700 ${Math.round(11 * scale)}px Georgia, serif`;
          ctx.textAlign = 'center';
          ctx.fillStyle = '#ffe9a8';
          ctx.fillText('NEXT ZONE ▶', px, py - gh - 12 * scale + Math.sin(state.time * 4) * 3 * scale);
        }
        ctx.restore();
      }
    }

    // Subtle Arena Lock rune pillars if currently in an encounter
    if (state.arenaLock) {
      const edges = [state.arenaLock.minX - 14, state.arenaLock.maxX + 14];
      for (const ex of edges) {
        const sx = (ex - cam.x) * scale;
        if (sx < -30 || sx > cssW + 30) continue;
        const g = ctx.createLinearGradient(sx, groundScreenY - 120 * scale, sx, groundScreenY);
        g.addColorStop(0, 'rgba(255, 110, 32, 0)');
        g.addColorStop(0.5, 'rgba(255, 110, 32, 0.28)');
        g.addColorStop(1, 'rgba(255, 150, 56, 0.55)');
        ctx.fillStyle = g;
        ctx.fillRect(sx - 4 * scale, groundScreenY - 120 * scale, 8 * scale, 120 * scale);
      }
    }
  }

  function drawSlayer(p, state, cam, metrics) {
    const { scale, groundScreenY } = metrics;
    const sx = (p.x - cam.x) * scale;
    const sy = groundScreenY + p.y * scale;
    const f = p.facing;

    // Ground shadow
    const airFactor = clamp(1 + p.y / 220, 0.35, 1);
    ctx.fillStyle = 'rgba(8, 3, 2, 0.55)';
    ctx.beginPath();
    ctx.ellipse(sx, groundScreenY + 3 * scale, 22 * scale * airFactor, 6 * scale * airFactor, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flowing Dynamic Cape (drawn behind slayer)
    const pts = p.capePoints;
    if (pts && pts.length >= 2) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo((pts[0].x - cam.x) * scale, groundScreenY + pts[0].y * scale);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo((pts[i].x - cam.x) * scale, groundScreenY + pts[i].y * scale);
      }
      for (let i = pts.length - 1; i >= 1; i--) {
        ctx.lineTo((pts[i].x - cam.x) * scale + f * (5 + i * 2.1) * scale, groundScreenY + (pts[i].y + 8 + i * 1.6) * scale);
      }
      ctx.closePath();
      const capeGrad = ctx.createLinearGradient(sx - f * 48 * scale, sy - 58 * scale, sx, sy);
      capeGrad.addColorStop(0, p.empoweredTimer > 0 ? '#a83412' : '#581210');
      capeGrad.addColorStop(0.55, '#2b0d0c');
      capeGrad.addColorStop(1, '#160808');
      ctx.fillStyle = capeGrad;
      ctx.fill();
      ctx.strokeStyle = p.empoweredTimer > 0 ? 'rgba(255, 206, 98, 0.65)' : 'rgba(220, 128, 72, 0.28)';
      ctx.lineWidth = 1.2 * scale;
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(sx, sy);

    // Dodge shadow translucency / heal aura / empowered glow
    if (p.state === 'dodge') {
      ctx.globalAlpha = 0.65;
    }
    if (p.healFlash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const hg = ctx.createRadialGradient(0, -34 * scale, 4, 0, -34 * scale, 48 * scale);
      hg.addColorStop(0, `rgba(255, 130, 82, ${p.healFlash * 0.9})`);
      hg.addColorStop(1, 'rgba(255, 90, 42, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(0, -34 * scale, 48 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (p.empoweredTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const eg = ctx.createRadialGradient(0, -36 * scale, 6, 0, -36 * scale, 44 * scale);
      eg.addColorStop(0, 'rgba(255, 224, 118, 0.36)');
      eg.addColorStop(1, 'rgba(255, 132, 32, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(0, -36 * scale, 44 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const runCycle = p.state === 'run' ? Math.sin(p.animTime * 15) : 0;
    const idleBob = p.state === 'idle' ? Math.sin(p.animTime * 3.4) * 1.8 : 0;
    const lean = p.state === 'dodge' ? f * 0.36 : p.state === 'run' ? f * 0.14 : (p.state === 'attack' || p.state === 'heavy') ? f * 0.22 : 0;

    ctx.scale(scale, scale);
    ctx.rotate(lean);

    // Legs & armored greaves
    const legA = runCycle * 11;
    const legB = -runCycle * 11;
    ctx.strokeStyle = '#25262e';
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    // Back leg
    ctx.beginPath();
    ctx.moveTo(-f * 3, -24 + idleBob);
    ctx.lineTo(-f * 5 + legB * 0.7, -11);
    ctx.lineTo(-f * 6 + legB, -2);
    ctx.stroke();
    // Front leg
    ctx.strokeStyle = '#3b3e4a';
    ctx.beginPath();
    ctx.moveTo(f * 3, -24 + idleBob);
    ctx.lineTo(f * 5 + legA * 0.7, -11);
    ctx.lineTo(f * 6 + legA, -2);
    ctx.stroke();

    // Dark Plate Torso & Belt
    ctx.fillStyle = p.hurtFlash > 0 ? '#ff6a4a' : '#2c2f3a';
    ctx.beginPath();
    ctx.moveTo(-11, -50 + idleBob);
    ctx.lineTo(11, -50 + idleBob);
    ctx.lineTo(8, -23 + idleBob);
    ctx.lineTo(-8, -23 + idleBob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8b6a42';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Steel chest highlight & shoulder pauldron
    ctx.fillStyle = '#5c6272';
    ctx.beginPath();
    ctx.arc(f * 6, -46 + idleBob, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c88c42';
    ctx.fillRect(-8, -28 + idleBob, 16, 3.2);

    // Dark Gothic Visored Helm with subtle horn crest
    ctx.fillStyle = '#262832';
    ctx.beginPath();
    ctx.arc(f * 1, -59 + idleBob, 9.5, 0, Math.PI * 2);
    ctx.fill();
    // Helm visor rim & steel glint
    ctx.fillStyle = '#7c8599';
    ctx.beginPath();
    ctx.moveTo(f * 2, -65 + idleBob);
    ctx.lineTo(f * 11, -59 + idleBob);
    ctx.lineTo(f * 3, -53 + idleBob);
    ctx.closePath();
    ctx.fill();
    // Glowing eye slit
    ctx.fillStyle = p.empoweredTimer > 0 ? '#fff2a6' : '#ffb860';
    ctx.fillRect(f > 0 ? 3 : -8, -60 + idleBob, 5, 2.2);
    // Horned crest silhouette
    ctx.strokeStyle = '#5d6375';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-f * 2, -67 + idleBob);
    ctx.lineTo(-f * 10, -74 + idleBob);
    ctx.stroke();

    // Greatsword Pose Calculation
    let swordAngle = f > 0 ? -2.35 : -0.78;
    if (p.state === 'run') {
      swordAngle = f > 0 ? -2.65 + runCycle * 0.08 : -0.48 - runCycle * 0.08;
    } else if (p.state === 'attack') {
      const prog = clamp(p.actionTimer / Math.max(0.01, p.actionDuration), 0, 1);
      if (p.comboStep === 1) {
        swordAngle = f > 0 ? (-1.9 + prog * 2.8) : (-1.24 - prog * 2.8);
      } else if (p.comboStep === 2) {
        swordAngle = f > 0 ? (0.9 - prog * 2.7) : (2.24 + prog * 2.7);
      } else {
        swordAngle = f > 0 ? (-2.4 + prog * 3.5) : (-0.74 - prog * 3.5);
      }
    } else if (p.state === 'heavy') {
      const prog = clamp(p.actionTimer / Math.max(0.01, p.actionDuration), 0, 1);
      if (prog < 0.34) {
        // Blazing overhead windup
        swordAngle = f > 0 ? -2.15 : -0.99;
      } else {
        const swing = clamp((prog - 0.34) / 0.36, 0, 1);
        swordAngle = f > 0 ? (-2.15 + swing * 3.05) : (-0.99 - swing * 3.05);
      }
    }

    // Draw Greatsword held by gauntleted arm
    ctx.save();
    ctx.translate(f * 6, -42 + idleBob);
    ctx.rotate(swordAngle);

    // Molten glow if Heavy charging or Empowered
    const glowingBlade = p.state === 'heavy' || p.empoweredTimer > 0 || p.attackWasEmpowered;
    if (glowingBlade) {
      window.GamesParkGraphics?.drawGlow(
        ctx,
        32,
        0,
        26,
        p.empoweredTimer > 0 ? '#ffd85c' : '#ff7b1c',
        0.45
      );
    }

    // Hilt & Crossguard
    ctx.fillStyle = '#3b2416';
    ctx.fillRect(-10, -2.2, 12, 4.4);
    ctx.fillStyle = '#d49d4b';
    ctx.fillRect(0, -8.5, 4.5, 17);

    // Gleaming Greatsword Blade (matches long silver blade in grimvalor_1.png!)
    const bladeGrad = ctx.createLinearGradient(4, -4, 62, 4);
    if (p.state === 'heavy') {
      bladeGrad.addColorStop(0, '#fff2c2');
      bladeGrad.addColorStop(0.55, '#ff9c32');
      bladeGrad.addColorStop(1, '#ffe28c');
    } else if (p.empoweredTimer > 0) {
      bladeGrad.addColorStop(0, '#ffffff');
      bladeGrad.addColorStop(0.55, '#ffe68a');
      bladeGrad.addColorStop(1, '#ffaa38');
    } else {
      bladeGrad.addColorStop(0, '#ffffff');
      bladeGrad.addColorStop(0.45, '#d5dde8');
      bladeGrad.addColorStop(1, '#8c96a8');
    }
    ctx.fillStyle = bladeGrad;
    ctx.beginPath();
    ctx.moveTo(4, -4.2);
    ctx.lineTo(54, -2.6);
    ctx.lineTo(66, 0);
    ctx.lineTo(54, 2.6);
    ctx.lineTo(4, 4.2);
    ctx.closePath();
    ctx.fill();

    // Central fuller line
    ctx.strokeStyle = 'rgba(30, 34, 45, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(52, 0);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  }

  function drawTelegraphGlint(x, y, progress, scale, color = '#ff3d24') {
    const pulse = 0.75 + Math.sin(progress * Math.PI * 4) * 0.25;
    const r = (14 + progress * 22) * scale;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 2, x, y, r * 1.5);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.32, '#ffd35c');
    g.addColorStop(0.65, color);
    g.addColorStop(1, 'rgba(255, 40, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.5, 0, Math.PI * 2);
    ctx.fill();

    // 4-point sharp telegraph star cross
    ctx.strokeStyle = '#fff5c8';
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    ctx.moveTo(x - r * 1.25 * pulse, y);
    ctx.lineTo(x + r * 1.25 * pulse, y);
    ctx.moveTo(x, y - r * 1.25 * pulse);
    ctx.lineTo(x, y + r * 1.25 * pulse);
    ctx.stroke();
    ctx.restore();
  }

  function drawEnemy(e, state, cam, metrics) {
    const { scale, groundScreenY } = metrics;
    const sx = (e.x - cam.x) * scale;
    const sy = groundScreenY + e.y * scale;
    if (sx < -160 || sx > cssW + 160) return;
    const f = e.facing;

    // Ground shadow
    const airFactor = clamp(1 + e.y / 220, 0.35, 1);
    const shadW = (e.type === 'boss' ? 42 : e.type === 'sentinel' ? 24 : 18) * scale * airFactor;
    ctx.fillStyle = 'rgba(8, 3, 2, 0.56)';
    ctx.beginPath();
    ctx.ellipse(sx, groundScreenY + 3 * scale, shadW, shadW * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(scale, scale);

    const bob = Math.sin(e.animTime * 5.2) * 2;
    const isTel = e.aiState === 'telegraph';
    const telProg = isTel ? clamp(1 - e.aiTimer / Math.max(0.01, e.telegraphDuration), 0, 1) : 0;
    const hurtTint = e.hurtFlash > 0;

    if (e.type === 'stalker') {
      // Hunched shadow-ghoul Hollow Stalker
      ctx.fillStyle = hurtTint ? '#ff8b66' : '#261816';
      ctx.beginPath();
      ctx.ellipse(0, -28 + bob, 14, 18, f * 0.25, 0, Math.PI * 2);
      ctx.fill();

      // Ragged shadow cloak tendrils
      ctx.fillStyle = '#180d0b';
      ctx.beginPath();
      ctx.moveTo(-14, -22 + bob);
      ctx.lineTo(-18 * f, -3);
      ctx.lineTo(14, -14 + bob);
      ctx.closePath();
      ctx.fill();

      // Head & horned skull mask
      ctx.fillStyle = hurtTint ? '#ffd0b0' : '#3d2824';
      ctx.beginPath();
      ctx.arc(f * 6, -45 + bob, 9, 0, Math.PI * 2);
      ctx.fill();
      // Glowing amber-crimson eyes
      ctx.fillStyle = isTel ? '#ff3624' : '#ffaa38';
      ctx.fillRect(f > 0 ? 8 : -13, -47 + bob, 5, 2.5);

      // Jagged dual claws
      const clawLift = isTel ? -14 - telProg * 12 : e.aiState === 'attack' ? 10 : 0;
      ctx.strokeStyle = isTel ? '#ff6a32' : '#9ca3af';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(f * 8, -32 + bob);
      ctx.lineTo(f * 26, -24 + clawLift);
      ctx.moveTo(f * 6, -26 + bob);
      ctx.lineTo(f * 22, -16 + clawLift);
      ctx.stroke();

      if (isTel) {
        drawTelegraphGlint(f * 24, -26 + clawLift, telProg, 0.85, '#ff3a22');
      }
    } else if (e.type === 'sentinel') {
      // Heavy Shielded Sentinel Knight
      ctx.fillStyle = hurtTint ? '#ff9166' : '#312b29';
      ctx.fillRect(-14, -52 + bob * 0.6, 28, 36);
      // Legs
      ctx.fillStyle = '#1f1b1a';
      ctx.fillRect(-10, -18, 8, 18);
      ctx.fillRect(2, -18, 8, 18);
      // Crested Greathelm
      ctx.fillStyle = '#474240';
      ctx.fillRect(-9, -70 + bob * 0.6, 18, 18);
      ctx.fillStyle = isTel ? '#ff4226' : '#ffae3c';
      ctx.fillRect(f > 0 ? 1 : -7, -63 + bob * 0.6, 6, 2.5);
      // Crimson helmet plume
      ctx.fillStyle = '#8b1e14';
      ctx.beginPath();
      ctx.moveTo(-f * 4, -70 + bob * 0.6);
      ctx.quadraticCurveTo(-f * 16, -78, -f * 18, -56);
      ctx.lineTo(-f * 8, -62);
      ctx.closePath();
      ctx.fill();

      // Halberd Polearm
      const halberdRot = isTel ? -f * (0.7 + telProg * 0.5) : e.aiState === 'attack' ? f * 1.15 : -f * 0.2;
      ctx.save();
      ctx.translate(-f * 4, -44 + bob * 0.6);
      ctx.rotate(halberdRot);
      ctx.strokeStyle = '#594232';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(0, -48);
      ctx.stroke();
      ctx.fillStyle = isTel ? '#ff9d3b' : '#b8c0cc';
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(f * 16, -38);
      ctx.lineTo(f * 12, -26);
      ctx.lineTo(0, -32);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Heavy Gothic Iron Tower Shield (drops aside when Guard Broken!)
      if (e.guardBrokenTimer <= 0) {
        ctx.fillStyle = '#3a3432';
        ctx.strokeStyle = '#d49a4c';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(f * 14, -56 + bob * 0.5);
        ctx.lineTo(f * 26, -50 + bob * 0.5);
        ctx.lineTo(f * 24, -12 + bob * 0.5);
        ctx.lineTo(f * 15, -4 + bob * 0.5);
        ctx.lineTo(f * 12, -16 + bob * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Staggered Guard-Break stars overhead
        for (let s = 0; s < 3; s++) {
          const ang = state.time * 5 + (s * Math.PI * 2) / 3;
          ctx.fillStyle = '#ffe078';
          ctx.beginPath();
          ctx.arc(Math.cos(ang) * 14, -78 + Math.sin(ang) * 4, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (isTel) {
        drawTelegraphGlint(f * 18, -62, telProg, 0.95, '#ff7722');
      }
    } else if (e.type === 'archer') {
      // Hooded Cinder Archer
      ctx.fillStyle = hurtTint ? '#ff8b66' : '#3a1a18';
      ctx.beginPath();
      ctx.moveTo(-12, -52 + bob);
      ctx.lineTo(12, -52 + bob);
      ctx.lineTo(15, -4);
      ctx.lineTo(-15, -4);
      ctx.closePath();
      ctx.fill();
      // Pointed hood
      ctx.fillStyle = '#241010';
      ctx.beginPath();
      ctx.arc(0, -55 + bob, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb842';
      ctx.fillRect(f > 0 ? 2 : -7, -56 + bob, 5, 2.2);

      // Curved obsidian warbow
      ctx.strokeStyle = '#8b6340';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(f * 10, -40 + bob, 19, f > 0 ? -1.1 : Math.PI - 1.1, f > 0 ? 1.1 : Math.PI + 1.1);
      ctx.stroke();

      if (isTel) {
        // Glowing ember arrow & laser sight telegraph line
        ctx.save();
        ctx.strokeStyle = `rgba(255, 118, 36, ${0.25 + telProg * 0.65})`;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(f * 18, -42 + bob);
        ctx.lineTo(f * 240, -42 + bob);
        ctx.stroke();
        ctx.restore();
        drawTelegraphGlint(f * 24, -42 + bob, telProg, 0.9, '#ff8e24');
      }
    } else if (e.type === 'boss') {
      // Towering IRON GUARDIAN KNIGHT BOSS
      const isP2 = e.phase === 2;
      const pulse = 0.65 + Math.sin(state.time * 8) * 0.35;

      // Phase 2 molten ember aura behind boss
      if (isP2) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const bg = ctx.createRadialGradient(0, -56, 12, 0, -56, 86);
        bg.addColorStop(0, `rgba(255, 112, 26, ${0.38 * pulse})`);
        bg.addColorStop(1, 'rgba(255, 40, 10, 0)');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(0, -56, 86, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Flowing tattered royal mantle
      ctx.fillStyle = isP2 ? '#59140c' : '#2a1110';
      ctx.beginPath();
      ctx.moveTo(-f * 14, -84 + bob);
      ctx.lineTo(-f * 46, -12);
      ctx.lineTo(-f * 20, -4);
      ctx.lineTo(f * 6, -32);
      ctx.closePath();
      ctx.fill();

      // Massive armored legs
      ctx.fillStyle = '#232024';
      ctx.fillRect(-18, -32, 14, 32);
      ctx.fillRect(4, -32, 14, 32);

      // Colossal Gothic Breastplate
      ctx.fillStyle = hurtTint ? '#ff9966' : '#2c272b';
      ctx.beginPath();
      ctx.moveTo(-24, -86 + bob);
      ctx.lineTo(24, -86 + bob);
      ctx.lineTo(18, -30 + bob);
      ctx.lineTo(-18, -30 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = isP2 ? '#ff8828' : '#b88342';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Molten armor cracks in Phase 2
      if (isP2) {
        ctx.strokeStyle = '#ff9d2e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-10, -78 + bob);
        ctx.lineTo(2, -60 + bob);
        ctx.lineTo(-6, -42 + bob);
        ctx.moveTo(12, -74 + bob);
        ctx.lineTo(2, -60 + bob);
        ctx.lineTo(10, -44 + bob);
        ctx.stroke();
      }

      // Spiked Pauldrons
      ctx.fillStyle = '#3c3438';
      ctx.beginPath();
      ctx.arc(-24, -80 + bob, 13, 0, Math.PI * 2);
      ctx.arc(24, -80 + bob, 13, 0, Math.PI * 2);
      ctx.fill();

      // Horned Iron Crown Helm
      ctx.fillStyle = '#252126';
      ctx.fillRect(-13, -108 + bob, 26, 24);
      // Twin iron horns
      ctx.strokeStyle = '#b9894b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-12, -104 + bob);
      ctx.lineTo(-24, -120 + bob);
      ctx.moveTo(12, -104 + bob);
      ctx.lineTo(24, -120 + bob);
      ctx.stroke();
      // Blazing eyes
      ctx.fillStyle = isP2 ? '#ff4d1a' : '#ffbd44';
      ctx.fillRect(f > 0 ? 1 : -10, -98 + bob, 9, 3.5);

      // Colossal Warden Greatsword
      let swAngle = f > 0 ? -2.2 : -0.94;
      if (isTel) {
        if (e.attackType === 'slam') swAngle = f > 0 ? -1.75 : -1.39;
        else if (e.attackType === 'thrust') swAngle = f > 0 ? 0.02 : Math.PI - 0.02;
        else swAngle = f > 0 ? -2.5 : -0.64;
      } else if (e.aiState === 'attack') {
        if (e.attackType === 'slam') swAngle = f > 0 ? 0.65 : Math.PI - 0.65;
        else if (e.attackType === 'thrust') swAngle = f > 0 ? 0 : Math.PI;
        else swAngle = f > 0 ? 0.45 : Math.PI - 0.45;
      }

      ctx.save();
      ctx.translate(f * 14, -70 + bob);
      ctx.rotate(swAngle);
      if (isP2 || isTel) {
        window.GamesParkGraphics?.drawGlow(ctx, 50, 0, 34, '#ff5418', 0.48);
      }
      ctx.fillStyle = '#c48a3e';
      ctx.fillRect(-4, -15, 8, 30);
      const bGrad = ctx.createLinearGradient(4, 0, 96, 0);
      bGrad.addColorStop(0, isP2 ? '#ffe9a6' : '#e2e8f0');
      bGrad.addColorStop(0.5, isP2 ? '#ff7c20' : '#9aa4b4');
      bGrad.addColorStop(1, isP2 ? '#c4240a' : '#586070');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.moveTo(4, -8);
      ctx.lineTo(84, -5);
      ctx.lineTo(100, 0);
      ctx.lineTo(84, 5);
      ctx.lineTo(4, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      if (isTel) {
        const gx = e.attackType === 'thrust' ? f * 58 : f * 18;
        const gy = e.attackType === 'thrust' ? -66 : -122;
        drawTelegraphGlint(gx, gy, telProg, 1.45, e.attackType === 'thrust' ? '#ff2a1a' : '#ff8c1a');
      }
    }

    ctx.restore();

    // Compact health bar over non-boss damaged foes
    if (e.type !== 'boss' && e.hp < e.maxHp) {
      const bw = 42 * scale;
      const bh = 4.5 * scale;
      const bx = sx - bw * 0.5;
      const by = sy - (e.h + 14) * scale;
      ctx.fillStyle = 'rgba(12, 5, 4, 0.8)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = '#d9221c';
      ctx.fillRect(bx, by, bw * clamp(e.hp / e.maxHp, 0, 1), bh);
    }
  }

  function drawCombatEffects(state, cam, metrics) {
    const { scale, groundScreenY } = metrics;

    // Shadow-Dodge Afterimages
    for (const ai of state.afterimages) {
      const t = clamp(ai.life / ai.maxLife, 0, 1);
      const sx = (ai.x - cam.x) * scale;
      const sy = groundScreenY + ai.y * scale;
      ctx.save();
      ctx.globalAlpha = t * 0.45;
      ctx.fillStyle = ai.empowered ? '#ffcf66' : '#261414';
      ctx.beginPath();
      ctx.ellipse(sx, sy - 34 * scale, 16 * scale, 30 * scale, ai.facing * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Enemy Projectiles (Cinder Arrows, Boss Shockwaves, Ember Waves)
    for (const pr of state.projectiles) {
      const sx = (pr.x - cam.x) * scale;
      const sy = groundScreenY + pr.y * scale;
      const dir = pr.vx >= 0 ? 1 : -1;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(scale, scale);

      if (pr.kind === 'arrow') {
        window.GamesParkGraphics?.drawGlow(ctx, 0, 0, 18, '#ff6614', 0.45);
        ctx.beginPath();
        ctx.moveTo(-dir * 20, 0);
        ctx.lineTo(dir * 14, 0);
        ctx.strokeStyle = 'rgba(255, 102, 20, 0.36)';
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.strokeStyle = '#ff9824';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#fff3b8';
        ctx.beginPath();
        ctx.moveTo(dir * 18, 0);
        ctx.lineTo(dir * 7, -5);
        ctx.lineTo(dir * 7, 5);
        ctx.closePath();
        ctx.fill();
      } else if (pr.kind === 'shockwave') {
        // Rolling molten flame crest along floor
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(0, 0, 3, 0, 0, 32);
        g.addColorStop(0, '#fff7cc');
        g.addColorStop(0.45, '#ff841a');
        g.addColorStop(1, 'rgba(200, 26, 8, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, -4, 32, Math.PI, 0, false);
        ctx.closePath();
        ctx.fill();
      } else {
        // Boss Ember Crescent Wave
        ctx.globalCompositeOperation = 'lighter';
        window.GamesParkGraphics?.drawGlow(ctx, dir * 10, 0, 28, '#ff4810', 0.38);
        ctx.beginPath();
        ctx.arc(-dir * 12, 0, 26, dir > 0 ? -0.95 : Math.PI - 0.95, dir > 0 ? 0.95 : Math.PI + 0.95);
        ctx.strokeStyle = 'rgba(255, 72, 16, 0.36)';
        ctx.lineWidth = 14;
        ctx.stroke();
        ctx.strokeStyle = '#ff9224';
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.strokeStyle = '#fff5c4';
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Gleaming Greatsword Slash Arcs
    for (const sl of state.slashes) {
      const t = clamp(sl.life / sl.maxLife, 0, 1);
      const sx = (sl.x - cam.x) * scale;
      const sy = groundScreenY + sl.y * scale;
      const r = sl.radius * scale * (0.82 + (1 - t) * 0.24);
      const f = sl.facing;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(f, 1);
      ctx.globalCompositeOperation = 'lighter';

      const startA = sl.step === 2 ? 0.9 : sl.heavy ? -1.85 : -1.35;
      const endA = sl.step === 2 ? -1.45 : sl.heavy ? 0.85 : 1.05;
      const ccw = sl.step === 2;

      // Outer fiery/amber aura arc
      ctx.strokeStyle = sl.empowered
        ? `rgba(255, 212, 82, ${t * 0.95})`
        : sl.heavy
          ? `rgba(255, 126, 26, ${t * 0.95})`
          : sl.step === 3
            ? `rgba(255, 146, 48, ${t * 0.9})`
            : `rgba(255, 224, 178, ${t * 0.72})`;
      ctx.lineWidth = (sl.heavy || sl.empowered ? 24 : 15) * scale * t;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.76, startA, endA, ccw);
      ctx.stroke();

      // Razor white-silver cutting edge
      ctx.strokeStyle = `rgba(255, 252, 242, ${t})`;
      ctx.lineWidth = (sl.heavy || sl.empowered ? 9 : 5.5) * scale * t;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.82, startA, endA, ccw);
      ctx.stroke();
      ctx.restore();
    }

    // Expanding Shockwave Rings
    for (const sw of state.shockwaves) {
      const t = clamp(sw.life / sw.maxLife, 0, 1);
      const sx = (sw.x - cam.x) * scale;
      const sy = groundScreenY + sw.y * scale;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = t * 0.85;
      ctx.lineWidth = sw.lineWidth * scale * t;
      ctx.beginPath();
      ctx.arc(sx, sy, sw.r * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Fiery Orange Hit Bursts (matching grimvalor_1.png incandescent flame bursts!)
    for (const hb of state.hitBursts) {
      const t = clamp(hb.life / hb.maxLife, 0, 1);
      const sx = (hb.x - cam.x) * scale;
      const sy = groundScreenY + hb.y * scale;
      const r = 46 * hb.scale * scale * (1.28 - t * 0.35);

      ctx.save();
      ctx.translate(sx, sy);
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
      if (hb.color === 'spark') {
        g.addColorStop(0, `rgba(255, 255, 240, ${t})`);
        g.addColorStop(0.4, `rgba(255, 218, 118, ${t * 0.85})`);
        g.addColorStop(1, 'rgba(255, 140, 32, 0)');
      } else if (hb.color === 'crimson') {
        g.addColorStop(0, `rgba(255, 224, 188, ${t})`);
        g.addColorStop(0.35, `rgba(255, 68, 32, ${t * 0.9})`);
        g.addColorStop(1, 'rgba(160, 12, 6, 0)');
      } else {
        g.addColorStop(0, `rgba(255, 250, 212, ${t})`);
        g.addColorStop(0.32, `rgba(255, 152, 34, ${t * 0.95})`);
        g.addColorStop(0.68, `rgba(218, 52, 12, ${t * 0.65})`);
        g.addColorStop(1, 'rgba(120, 18, 4, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Licking flame tongues rising from hit burst
      if (hb.color === 'fire') {
        ctx.fillStyle = `rgba(255, 134, 28, ${t * 0.7})`;
        for (let k = 0; k < 5; k++) {
          const ang = hb.rot + (k * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.ellipse(Math.cos(ang) * r * 0.25, Math.sin(ang) * r * 0.25 - r * 0.22, r * 0.16, r * 0.42, ang * 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Particles (Ash Shatter Shards, Embers, Sparks, Smoke)
    for (const pt of state.particles) {
      const t = clamp(pt.life / pt.maxLife, 0, 1);
      const sx = (pt.x - cam.x) * scale;
      const sy = groundScreenY + pt.y * scale;
      const sz = pt.size * scale;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(pt.rot);
      ctx.globalAlpha = t;

      if (pt.kind === 'ashShard') {
        // Jagged dark shadow-ash splinter with faint ember edge (exact grimvalor_2.png shatter look!)
        ctx.fillStyle = '#1b0d09';
        ctx.strokeStyle = `rgba(255, 118, 34, ${t * 0.75})`;
        ctx.lineWidth = Math.max(1, 1.3 * scale);
        ctx.beginPath();
        ctx.moveTo(0, -sz * 1.45);
        ctx.lineTo(sz * 0.55, 0);
        ctx.lineTo(0, sz * 1.1);
        ctx.lineTo(-sz * 0.45, -sz * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (pt.kind === 'smoke') {
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = t * 0.5;
        ctx.beginPath();
        ctx.arc(0, 0, sz * (1.5 - t * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(0, 0, sz * (0.5 + t * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Magnetized Soul Shard Orbs (luminous white-gold core matching grimvalor_2.png)
    for (const orb of state.soulOrbs) {
      const sx = (orb.x - cam.x) * scale;
      const sy = groundScreenY + orb.y * scale;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, 22 * scale);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, '#ffdfa0');
      g.addColorStop(0.7, 'rgba(255, 134, 42, 0.45)');
      g.addColorStop(1, 'rgba(255, 110, 20, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, 22 * scale, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 7 * scale);
      ctx.lineTo(sx + 5 * scale, sy);
      ctx.lineTo(sx, sy + 7 * scale);
      ctx.lineTo(sx - 5 * scale, sy);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Floating Combat Text (`+10 Soul Shards`, `PERFECT DODGE!`, `GUARD BREAK!`)
    for (const ft of state.floatingTexts) {
      const t = clamp(ft.life / ft.maxLife, 0, 1);
      const sx = (ft.x - cam.x) * scale;
      const sy = groundScreenY + ft.y * scale;
      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 1.45);
      ctx.font = `700 ${Math.round(ft.size * Math.max(0.85, scale))}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.82)';
      ctx.fillText(ft.text, sx + 1.5, sy + 1.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, sx, sy);
      ctx.restore();
    }
  }

  function drawForegroundWroughtIronRails(state, cam, metrics) {
    // Ornate Gothic Wrought-Iron Foreground Balustrade scrolling at 1.24x parallax (signature grimvalor_2.png detail!)
    const { scale, groundScreenY } = metrics;
    const railTopY = Math.min(cssH - 36 * scale, groundScreenY + 46 * scale);
    const railH = Math.max(38 * scale, cssH - railTopY + 8);
    const fgScroll = cam.x * 1.24 * scale;
    const panelW = 148 * scale;
    const firstP = Math.floor(fgScroll / panelW) - 1;
    const count = Math.ceil(cssW / panelW) + 3;

    ctx.save();
    // Top ornate handrail bar
    ctx.fillStyle = '#120805';
    ctx.fillRect(0, railTopY, cssW, 7 * scale);
    ctx.fillStyle = 'rgba(255, 166, 72, 0.34)';
    ctx.fillRect(0, railTopY, cssW, 1.8 * scale);

    // Bottom rail bar
    const botRailY = railTopY + Math.min(railH * 0.72, 54 * scale);
    ctx.fillStyle = '#100704';
    ctx.fillRect(0, botRailY, cssW, 6 * scale);

    ctx.strokeStyle = '#140906';
    ctx.lineCap = 'round';

    for (let i = 0; i < count; i++) {
      const idx = firstP + i;
      const x = idx * panelW - fgScroll;

      // Dark stone/iron newel post every 3rd panel
      if (idx % 3 === 0) {
        ctx.fillStyle = '#120805';
        ctx.fillRect(x - 7 * scale, railTopY - 12 * scale, 14 * scale, railH + 14 * scale);
        ctx.fillStyle = 'rgba(255, 174, 82, 0.25)';
        ctx.fillRect(x - 6 * scale, railTopY - 12 * scale, 3 * scale, railH);
        // Finial knob
        ctx.fillStyle = '#1a0c08';
        ctx.beginPath();
        ctx.arc(x, railTopY - 14 * scale, 7 * scale, 0, Math.PI * 2);
        ctx.fill();
      }

      // Gothic filigree S-scrollwork arches inside each iron railing bay
      const midY = (railTopY + botRailY) * 0.5;
      const spanH = (botRailY - railTopY) * 0.42;
      ctx.lineWidth = Math.max(2, 3.2 * scale);
      ctx.strokeStyle = '#140906';
      for (let s = 0; s < 3; s++) {
        const sx = x + (s + 0.5) * (panelW / 3);
        ctx.beginPath();
        ctx.moveTo(sx - 18 * scale, midY + spanH);
        ctx.bezierCurveTo(sx - 18 * scale, midY - spanH, sx + 18 * scale, midY - spanH, sx + 18 * scale, midY + spanH);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(sx, midY + 2 * scale, spanH * 0.52, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Warm rim catch-light along scrollwork top curves
      ctx.lineWidth = Math.max(0.8, 1.1 * scale);
      ctx.strokeStyle = 'rgba(255, 168, 76, 0.24)';
      for (let s = 0; s < 3; s++) {
        const sx = x + (s + 0.5) * (panelW / 3);
        ctx.beginPath();
        ctx.arc(sx, midY + 1 * scale, spanH * 0.52, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawAtmosphereAndOverlays(state, pal, metrics) {
    const { scale, groundScreenY } = metrics;

    // Floating warm ember motes rising through lantern light
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const em of state.ambientEmbers) {
      const sx = ((em.x - state.cameraX * 0.55) % (cssW + 80) + (cssW + 80)) % (cssW + 80) - 40;
      const sy = groundScreenY + em.y * scale;
      if (sy < -10 || sy > cssH + 10) continue;
      const flick = 0.55 + Math.sin(state.time * 4.5 + em.phase) * 0.45;
      ctx.fillStyle = `rgba(255, 184, 82, ${em.alpha * flick * 0.72})`;
      ctx.beginPath();
      ctx.arc(sx, sy, em.r * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Cinematic dark gothic edge vignette
    if (window.GamesParkGraphics?.drawCinematicGrade) {
      window.GamesParkGraphics.drawCinematicGrade(ctx, cssW, cssH, 'warm-rain');
    } else {
      const vig = ctx.createRadialGradient(cssW * 0.5, cssH * 0.48, Math.min(cssW, cssH) * 0.34, cssW * 0.5, cssH * 0.5, Math.max(cssW, cssH) * 0.74);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(0.72, 'rgba(10, 4, 2, 0.24)');
      vig.addColorStop(1, 'rgba(6, 2, 1, 0.72)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, cssW, cssH);
    }

    // Low-HP crimson pulse edge warning
    if (state.status === 'playing' && state.player.hp > 0 && state.player.hp <= state.player.maxHp * 0.3) {
      const pulse = 0.22 + Math.sin(state.time * 6.5) * 0.12;
      const hpVig = ctx.createRadialGradient(cssW * 0.5, cssH * 0.5, Math.min(cssW, cssH) * 0.3, cssW * 0.5, cssH * 0.5, Math.max(cssW, cssH) * 0.72);
      hpVig.addColorStop(0, 'rgba(160, 10, 10, 0)');
      hpVig.addColorStop(1, `rgba(195, 18, 12, ${pulse})`);
      ctx.fillStyle = hpVig;
      ctx.fillRect(0, 0, cssW, cssH);
    }

    // Perfect-Dodge Golden Slow-Mo Flash Overlay!
    if (state.perfectFlashTimer > 0) {
      const t = clamp(state.perfectFlashTimer / 0.44, 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pf = ctx.createRadialGradient(cssW * 0.5, cssH * 0.5, 20, cssW * 0.5, cssH * 0.5, Math.max(cssW, cssH) * 0.65);
      pf.addColorStop(0, `rgba(255, 240, 170, ${t * 0.22})`);
      pf.addColorStop(0.65, `rgba(255, 166, 52, ${t * 0.28})`);
      pf.addColorStop(1, `rgba(255, 122, 32, ${t * 0.4})`);
      ctx.fillStyle = pf;
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.restore();
    }
  }

  function render(engine) {
    const state = engine.state;
    const zone = engine.ZONES[state.zoneIndex] || engine.ZONES[0];
    const pal = THEME_PALETTES[zone.theme] || THEME_PALETTES.lantern;
    const metrics = getCameraMetrics();

    // Screen shake offset
    let shakeX = 0;
    let shakeY = 0;
    if (state.shakeTime > 0 && state.shakeIntensity > 0) {
      const mag = state.shakeIntensity * clamp(state.shakeTime / 0.18, 0.2, 1);
      shakeX = (Math.random() - 0.5) * mag * 1.6;
      shakeY = (Math.random() - 0.5) * mag * 1.2;
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0d0604';
    ctx.fillRect(0, 0, cssW, cssH);
    ctx.translate(shakeX, shakeY);

    const leftLeadWorld = metrics.insets && metrics.insets.left > 0
      ? Math.round((metrics.insets.left * 0.45) / metrics.scale)
      : 0;
    const cam = {
      x: state.cameraX - (leftLeadWorld > 0 ? leftLeadWorld * Math.max(0, 1 - Math.max(0, state.cameraX) / 220) : 0),
    };

    drawStoneWallAndArchitecture(state, zone, pal, cam, metrics);
    drawCheckeredFloor(state, zone, pal, cam, metrics);
    drawPlatformsAndPortal(state, zone, pal, cam, metrics);

    // Draw enemies then slayer
    for (const enemy of state.enemies) {
      drawEnemy(enemy, state, cam, metrics);
    }
    drawSlayer(state.player, state, cam, metrics);

    drawCombatEffects(state, cam, metrics);
    drawForegroundWroughtIronRails(state, cam, metrics);

    ctx.restore();

    drawAtmosphereAndOverlays(state, pal, metrics);
  }

  resize();

  return {
    resize,
    render,
    getViewWorldWidth: () => getCameraMetrics().viewWorldWidth,
  };
}
