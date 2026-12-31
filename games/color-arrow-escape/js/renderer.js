// Color Arrow Escape — High-DPI Canvas 2D Renderer
// Features: gallery dot-matrix board (Light + Midnight Dark), true arc-length path-following
// rail-slither exit animation, lunge/bonk rebound, broken pink heart VFX, glowing Hint ray,
// smooth zoom/pan camera, hit-testing, and victory confetti.

const BOARD_SHADOW_DARK = [
  { dy: 12, spread: 8, alpha: 0.14 },
  { dy: 7, spread: 4, alpha: 0.18 },
  { dy: 3, spread: 1, alpha: 0.22 },
];
const BOARD_SHADOW_LIGHT = [
  { dy: 12, spread: 8, alpha: 0.035 },
  { dy: 7, spread: 4, alpha: 0.045 },
  { dy: 3, spread: 1, alpha: 0.055 },
];

const THEMES = {
  light: {
    backdrop: '#eef2f7',
    boardFill: '#fcfdff',
    boardBorder: '#e2e8f0',
    boardShadow: 'rgba(15, 23, 42, 0.08)',
    dot: '#cbd5e1',
    dotCovered: '#e2e8f0',
    hoverHalo: 'rgba(15, 23, 42, 0.09)',
    blockerHalo: 'rgba(239, 68, 68, 0.28)',
    bonkFlash: '#ef4444',
    hintGlow: 'rgba(14, 165, 233, 0.32)',
    hintRay: '#0ea5e9',
    popTextShadow: 'rgba(255, 255, 255, 0.9)',
  },
  dark: {
    backdrop: '#0b1120',
    boardFill: '#111827',
    boardBorder: '#1e293b',
    boardShadow: 'rgba(0, 0, 0, 0.42)',
    dot: '#334155',
    dotCovered: '#1e293b',
    hoverHalo: 'rgba(248, 250, 252, 0.14)',
    blockerHalo: 'rgba(248, 113, 113, 0.34)',
    bonkFlash: '#f87171',
    hintGlow: 'rgba(56, 189, 248, 0.38)',
    hintRay: '#38bdf8',
    popTextShadow: 'rgba(15, 23, 42, 0.9)',
  },
};

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function pointToSegmentDistSq(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  let t = 0;
  if (lenSq > 1e-8) {
    t = clamp((wx * vx + wy * vy) / lenSq, 0, 1);
  }
  const cx = ax + t * vx;
  const cy = ay + t * vy;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy;
}

function evalExtendedPolyline(arrow, s) {
  const pts = arrow.points;
  const lastIdx = pts.length - 1;
  if (s <= 0) return { x: pts[0].x, y: pts[0].y };
  if (s < lastIdx) {
    const i = Math.floor(s);
    const f = s - i;
    const p0 = pts[i];
    const p1 = pts[i + 1];
    return {
      x: p0.x + (p1.x - p0.x) * f,
      y: p0.y + (p1.y - p0.y) * f,
    };
  }
  const ext = s - lastIdx;
  const head = pts[lastIdx];
  return {
    x: head.x + arrow.dir.dx * ext,
    y: head.y + arrow.dir.dy * ext,
  };
}

function sampleSubPolyline(arrow, sStart, sEnd) {
  const pts = arrow.points;
  const lastIdx = pts.length - 1;
  const out = [];
  out.push(evalExtendedPolyline(arrow, sStart));

  const firstInt = Math.floor(sStart) + 1;
  const maxInt = Math.min(lastIdx, Math.ceil(sEnd) - 1);
  for (let m = firstInt; m <= maxInt; m++) {
    if (m > sStart + 1e-5 && m < sEnd - 1e-5) {
      out.push({ x: pts[m].x, y: pts[m].y });
    }
  }

  out.push(evalExtendedPolyline(arrow, sEnd));
  return out;
}

function traceRoundedPath(ctx, pts, radius) {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);

  if (pts.length === 2 || radius <= 0.5) {
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    return;
  }

  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const cur = pts[i];
    const next = pts[i + 1];

    const v1x = cur.x - prev.x;
    const v1y = cur.y - prev.y;
    const v2x = next.x - cur.x;
    const v2y = next.y - cur.y;
    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);

    if (len1 < 1e-3 || len2 < 1e-3) {
      ctx.lineTo(cur.x, cur.y);
      continue;
    }

    // Check collinearity via cross product
    const cross = Math.abs((v1x * v2y - v1y * v2x) / (len1 * len2));
    if (cross < 0.05) {
      ctx.lineTo(cur.x, cur.y);
      continue;
    }

    const r = Math.min(radius, len1 * 0.46, len2 * 0.46);
    const beforeX = cur.x - (v1x / len1) * r;
    const beforeY = cur.y - (v1y / len1) * r;
    const afterX = cur.x + (v2x / len2) * r;
    const afterY = cur.y + (v2y / len2) * r;

    ctx.lineTo(beforeX, beforeY);
    ctx.quadraticCurveTo(cur.x, cur.y, afterX, afterY);
  }

  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export class MazeRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.dpr = 1;
    this.width = 800;
    this.height = 600;

    this.theme = 'light';
    this.peekEnabled = true;
    this.hoveredArrowId = null;
    this.focusedArrowId = null;

    // Camera state (zoom 0.85 .. 2.6, pan in CSS pixels)
    this.minZoom = 0.85;
    this.maxZoom = 2.6;
    this.zoom = 1.0;
    this.targetZoom = 1.0;
    this.panX = 0;
    this.panY = 0;
    this.targetPanX = 0;
    this.targetPanY = 0;

    // Layout cache (computed per frame / resize)
    this.baseCell = 28;
    this.boardCenterX = 400;
    this.boardCenterY = 300;
    this.topInset = 76;
    this.bottomInset = 86;

    // Transient VFX
    this.timeSec = 0;
    this.particles = [];
    this.bonkRings = [];
    this.brokenHearts = [];
    this.floatingScores = [];
    this.confetti = [];
    this.boardShake = 0;
  }

  setTheme(theme) {
    this.theme = theme === 'dark' ? 'dark' : 'light';
  }

  setPeekEnabled(enabled) {
    this.peekEnabled = Boolean(enabled);
    if (!this.peekEnabled) this.hoveredArrowId = null;
  }

  setHoveredArrow(id) {
    this.hoveredArrowId = id;
  }

  setFocusedArrow(id) {
    this.focusedArrowId = id;
  }

  resize(width, height, topInset = 76, bottomInset = 86) {
    this.width = Math.max(240, width);
    this.height = Math.max(240, height);
    this.topInset = topInset;
    this.bottomInset = bottomInset;
    const gfx = typeof window !== 'undefined' ? window.GamesParkGraphics : null;
    this.dpr = gfx && typeof gfx.getDpr === 'function'
      ? gfx.getDpr(2)
      : Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
  }

  computeMetrics(state) {
    const availW = Math.max(160, this.width - 28);
    const availH = Math.max(160, this.height - this.topInset - this.bottomInset - 20);
    // Board width in cell units includes 1.65 cells padding around outermost grid dots
    const spanX = Math.max(2, state.cols - 1) + 1.9;
    const spanY = Math.max(2, state.rows - 1) + 1.9;
    const cell = Math.min(availW / spanX, availH / spanY, 54);
    this.baseCell = Math.max(10, cell);
    this.boardCenterX = this.width * 0.5;
    this.boardCenterY = this.topInset + (this.height - this.topInset - this.bottomInset) * 0.5;
  }

  clampPan(state) {
    const cell = this.baseCell * this.targetZoom;
    const boardW = (state.cols - 1 + 1.8) * cell;
    const boardH = (state.rows - 1 + 1.8) * cell;
    const maxPanX = Math.max(40, boardW * 0.52);
    const maxPanY = Math.max(40, boardH * 0.52);
    this.targetPanX = clamp(this.targetPanX, -maxPanX, maxPanX);
    this.targetPanY = clamp(this.targetPanY, -maxPanY, maxPanY);
  }

  resetCamera(immediate = false) {
    this.targetZoom = 1.0;
    this.targetPanX = 0;
    this.targetPanY = 0;
    if (immediate) {
      this.zoom = 1.0;
      this.panX = 0;
      this.panY = 0;
    }
  }

  setZoom(nextZoom, anchorX = null, anchorY = null, state = null) {
    const clamped = clamp(nextZoom, this.minZoom, this.maxZoom);
    if (anchorX !== null && anchorY !== null) {
      const oldZoom = this.targetZoom;
      const ratio = clamped / oldZoom;
      const dx = anchorX - (this.boardCenterX + this.targetPanX);
      const dy = anchorY - (this.boardCenterY + this.targetPanY);
      this.targetPanX += dx * (1 - ratio);
      this.targetPanY += dy * (1 - ratio);
    }
    this.targetZoom = clamped;
    if (clamped <= 1.01) {
      // Gently pull back toward center when zooming out near 1x
      this.targetPanX *= 0.65;
      this.targetPanY *= 0.65;
    }
    if (state) this.clampPan(state);
    return this.targetZoom;
  }

  panBy(dx, dy, state) {
    this.targetPanX += dx;
    this.targetPanY += dy;
    if (state) this.clampPan(state);
    this.panX = this.targetPanX;
    this.panY = this.targetPanY;
  }

  focusOnArrow(state, arrow) {
    if (!arrow || !state) return;
    this.computeMetrics(state);
    // Only pan when zoomed in enough that the arrow might be near/outside the edge
    if (this.targetZoom <= 1.08) return;

    const cell = this.baseCell * this.targetZoom;
    const halfCols = (state.cols - 1) * 0.5;
    const halfRows = (state.rows - 1) * 0.5;
    let sumX = 0;
    let sumY = 0;
    for (let i = 0; i < arrow.points.length; i++) {
      sumX += arrow.points[i].x;
      sumY += arrow.points[i].y;
    }
    const cx = sumX / arrow.points.length;
    const cy = sumY / arrow.points.length;

    this.targetPanX = -(cx - halfCols) * cell;
    this.targetPanY = -(cy - halfRows) * cell;
    this.clampPan(state);
  }

  gridToScreen(state, gx, gy) {
    const cell = this.baseCell * this.zoom;
    const ox = this.boardCenterX + this.panX - (state.cols - 1) * 0.5 * cell;
    const oy = this.boardCenterY + this.panY - (state.rows - 1) * 0.5 * cell;
    return {
      x: ox + gx * cell,
      y: oy + gy * cell,
    };
  }

  screenToGrid(state, sx, sy) {
    const cell = this.baseCell * this.zoom;
    const ox = this.boardCenterX + this.panX - (state.cols - 1) * 0.5 * cell;
    const oy = this.boardCenterY + this.panY - (state.rows - 1) * 0.5 * cell;
    return {
      gx: (sx - ox) / cell,
      gy: (sy - oy) / cell,
      cell,
    };
  }

  /**
   * Generous hit-test: returns closest active arrow ID within responsive touch/click radius,
   * working smoothly even on dense 24x28 Viral Master boards.
   */
  hitTestArrow(state, sx, sy) {
    if (!state || !state.arrows) return null;
    this.computeMetrics(state);
    const { gx, gy, cell } = this.screenToGrid(state, sx, sy);

    // Quick board bounds reject with generous 1.2-cell margin
    if (gx < -1.2 || gx > state.cols + 0.2 || gy < -1.2 || gy > state.rows + 0.2) {
      return null;
    }

    const maxDistCells = clamp(18 / Math.max(8, cell), 0.44, 0.78);
    const maxDistSq = maxDistCells * maxDistCells;

    let bestId = null;
    let bestDistSq = maxDistSq;

    for (let i = 0; i < state.arrows.length; i++) {
      const a = state.arrows[i];
      if (a.state !== 'active') continue;
      const pts = a.points;

      let arrowBestSq = Infinity;
      for (let p = 0; p < pts.length - 1; p++) {
        const dSq = pointToSegmentDistSq(gx, gy, pts[p].x, pts[p].y, pts[p + 1].x, pts[p + 1].y);
        if (dSq < arrowBestSq) arrowBestSq = dSq;
      }

      // Include arrowhead nose tip segment
      const tipX = a.head.x + a.dir.dx * 0.34;
      const tipY = a.head.y + a.dir.dy * 0.34;
      const headSq = pointToSegmentDistSq(gx, gy, a.head.x, a.head.y, tipX, tipY);
      if (headSq < arrowBestSq) arrowBestSq = headSq;

      if (arrowBestSq < bestDistSq) {
        bestDistSq = arrowBestSq;
        bestId = a.id;
      }
    }

    return bestId;
  }

  clearVfx() {
    this.particles.length = 0;
    this.bonkRings.length = 0;
    this.brokenHearts.length = 0;
    this.floatingScores.length = 0;
    this.confetti.length = 0;
    this.boardShake = 0;
  }

  spawnEscapeSparkles(state, ev) {
    const pos = this.gridToScreen(state, ev.head.x, ev.head.y);
    const color = this.theme === 'dark' ? (ev.darkColor || ev.color) : ev.color;
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.5;
      const spd = 48 + Math.random() * 88;
      this.particles.push({
        x: pos.x,
        y: pos.y,
        vx: Math.cos(ang) * spd + ev.dir.dx * 42,
        vy: Math.sin(ang) * spd + ev.dir.dy * 42,
        r: 2.2 + Math.random() * 2.4,
        color,
        life: 0,
        maxLife: 0.36 + Math.random() * 0.16,
      });
    }

    if (ev.points > 0) {
      this.floatingScores.push({
        x: pos.x,
        y: pos.y - 8,
        text: ev.multiplier > 1 ? `+${ev.points} ×${ev.multiplier}` : `+${ev.points}`,
        color,
        life: 0,
        maxLife: 0.72,
      });
    }
  }

  spawnBonkImpact(state, ev) {
    const pos = this.gridToScreen(
      state,
      ev.head.x + ev.dir.dx * 0.42,
      ev.head.y + ev.dir.dy * 0.42
    );
    this.bonkRings.push({
      x: pos.x,
      y: pos.y,
      life: 0,
      maxLife: 0.34,
      maxRadius: Math.max(16, this.baseCell * this.zoom * 0.72),
    });
    this.boardShake = 0.22;
  }

  spawnBrokenHeart() {
    this.brokenHearts.push({
      x: this.width * 0.5,
      y: this.topInset + 36,
      life: 0,
      maxLife: 1.0,
    });
  }

  spawnVictoryConfetti() {
    const colors = [
      '#e11d48', '#16a34a', '#2563eb', '#0ea5e9',
      '#f97316', '#d97706', '#d946ef', '#7c3aed', '#0d9488',
    ];
    for (let i = 0; i < 82; i++) {
      const fromLeft = i % 2 === 0;
      const spreadX = fromLeft ? this.width * (0.18 + Math.random() * 0.34) : this.width * (0.48 + Math.random() * 0.34);
      this.confetti.push({
        x: spreadX,
        y: this.topInset + 20 + Math.random() * 40,
        vx: (Math.random() - 0.5) * 280,
        vy: -140 - Math.random() * 240,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 11,
        color: colors[i % colors.length],
        life: 0,
        maxLife: 2.1 + Math.random() * 1.1,
      });
    }
  }

  updateVfx(dt) {
    this.timeSec += dt;

    // Smooth camera interpolation
    const lerpFactor = 1 - Math.exp(-14 * dt);
    this.zoom += (this.targetZoom - this.zoom) * lerpFactor;
    this.panX += (this.targetPanX - this.panX) * lerpFactor;
    this.panY += (this.targetPanY - this.panY) * lerpFactor;

    if (this.boardShake > 0) {
      this.boardShake = Math.max(0, this.boardShake - dt);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-4.5 * dt);
      p.vy *= Math.exp(-4.5 * dt);
    }

    for (let i = this.bonkRings.length - 1; i >= 0; i--) {
      const r = this.bonkRings[i];
      r.life += dt;
      if (r.life >= r.maxLife) this.bonkRings.splice(i, 1);
    }

    for (let i = this.brokenHearts.length - 1; i >= 0; i--) {
      const h = this.brokenHearts[i];
      h.life += dt;
      if (h.life >= h.maxLife) this.brokenHearts.splice(i, 1);
    }

    for (let i = this.floatingScores.length - 1; i >= 0; i--) {
      const f = this.floatingScores[i];
      f.life += dt;
      if (f.life >= f.maxLife) {
        this.floatingScores.splice(i, 1);
        continue;
      }
      f.y -= 36 * dt;
    }

    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const c = this.confetti[i];
      c.life += dt;
      if (c.life >= c.maxLife) {
        this.confetti.splice(i, 1);
        continue;
      }
      c.vy += 420 * dt;
      c.vx *= Math.exp(-0.9 * dt);
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vrot * dt;
    }
  }

  render(state, dtSec = 0) {
    const dt = Math.min(0.06, Math.max(0, dtSec));
    this.updateVfx(dt);
    if (!state) return;

    this.computeMetrics(state);
    const palette = THEMES[this.theme];
    const ctx = this.ctx;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Gallery mat backdrop
    ctx.fillStyle = palette.backdrop;
    ctx.fillRect(0, 0, this.width, this.height);

    // Micro-shake on blocked bonk
    let shakeX = 0;
    let shakeY = 0;
    if (this.boardShake > 0) {
      const amp = (this.boardShake / 0.22) * 3.2;
      shakeX = Math.sin(this.timeSec * 85) * amp;
      shakeY = Math.cos(this.timeSec * 72) * amp * 0.6;
    }

    const cell = this.baseCell * this.zoom;
    const gridW = (state.cols - 1) * cell;
    const gridH = (state.rows - 1) * cell;
    const ox = this.boardCenterX + this.panX + shakeX - gridW * 0.5;
    const oy = this.boardCenterY + this.panY + shakeY - gridH * 0.5;

    const pad = cell * 0.85;
    const cardX = ox - pad;
    const cardY = oy - pad;
    const cardW = gridW + pad * 2;
    const cardH = gridH + pad * 2;
    const cardRadius = clamp(cell * 0.72, 12, 24);

    // 2. Gallery-white / Midnight Dark board card with crisp layered elevation
    ctx.save();
    const shadowLayers = this.theme === 'dark' ? BOARD_SHADOW_DARK : BOARD_SHADOW_LIGHT;
    ctx.fillStyle = this.theme === 'dark' ? '#000000' : '#0f172a';
    for (let i = 0; i < shadowLayers.length; i++) {
      const sl = shadowLayers[i];
      ctx.globalAlpha = sl.alpha;
      drawRoundedRectPath(
        ctx,
        cardX - sl.spread,
        cardY + sl.dy - sl.spread * 0.4,
        cardW + sl.spread * 2,
        cardH + sl.spread * 1.4,
        cardRadius + sl.spread * 0.5
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, cardRadius);
    ctx.fillStyle = palette.boardFill;
    ctx.fill();
    ctx.restore();

    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, cardRadius);
    ctx.strokeStyle = palette.boardBorder;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    // 3. Crisp dot-matrix lattice
    const dotRadius = clamp(cell * 0.088, 1.35, 3.6);
    const { cols, rows, occ } = state;

    ctx.fillStyle = palette.dot;
    ctx.beginPath();
    for (let y = 0; y < rows; y++) {
      const py = oy + y * cell;
      const rowOff = y * cols;
      for (let x = 0; x < cols; x++) {
        if (occ[rowOff + x] !== -1) continue;
        const px = ox + x * cell;
        ctx.moveTo(px + dotRadius, py);
        ctx.arc(px, py, dotRadius, 0, Math.PI * 2);
      }
    }
    ctx.fill();

    // Faint lattice dots beneath occupied cells (gives authentic dot-matrix paper feel)
    ctx.fillStyle = palette.dotCovered;
    ctx.beginPath();
    const subDotR = dotRadius * 0.72;
    for (let y = 0; y < rows; y++) {
      const py = oy + y * cell;
      const rowOff = y * cols;
      for (let x = 0; x < cols; x++) {
        if (occ[rowOff + x] === -1) continue;
        const px = ox + x * cell;
        ctx.moveTo(px + subDotR, py);
        ctx.arc(px, py, subDotR, 0, Math.PI * 2);
      }
    }
    ctx.fill();

    // 4. Hint exit ray (drawn under the hinted arrow for clean layering)
    if (state.activeHintId !== null && state.arrows[state.activeHintId]) {
      const hinted = state.arrows[state.activeHintId];
      if (hinted.state === 'active' && hinted.hintTimer > 0) {
        this.drawHintRay(ctx, state, hinted, ox, oy, cell, cardX, cardY, cardW, cardH, palette);
      }
    }

    // 5. Render arrows: active arrows first, then hovered/focused/hinted, then escaping arrows on top!
    const escaping = [];
    let hintedArrow = null;
    let hoveredArrow = null;
    let focusedArrow = null;

    for (let i = 0; i < state.arrows.length; i++) {
      const a = state.arrows[i];
      if (a.state === 'escaped') continue;
      if (a.state === 'escaping') {
        escaping.push(a);
        continue;
      }
      if (a.hintTimer > 0 && state.activeHintId === a.id) {
        hintedArrow = a;
        continue;
      }
      if (this.focusedArrowId === a.id) {
        focusedArrow = a;
        continue;
      }
      if (this.peekEnabled && this.hoveredArrowId === a.id) {
        hoveredArrow = a;
        continue;
      }
      this.drawArrow(ctx, a, ox, oy, cell, palette, false, false, false);
    }

    if (hoveredArrow) {
      this.drawArrow(ctx, hoveredArrow, ox, oy, cell, palette, true, false, false);
    }
    if (focusedArrow) {
      this.drawArrow(ctx, focusedArrow, ox, oy, cell, palette, false, false, true);
    }
    if (hintedArrow) {
      this.drawArrow(ctx, hintedArrow, ox, oy, cell, palette, false, true, this.focusedArrowId === hintedArrow.id);
    }
    for (let i = 0; i < escaping.length; i++) {
      this.drawArrow(ctx, escaping[i], ox, oy, cell, palette, false, false, false);
    }

    // 6. Bonk impact rings
    for (let i = 0; i < this.bonkRings.length; i++) {
      const r = this.bonkRings[i];
      const t = r.life / r.maxLife;
      const rad = 5 + r.maxRadius * (1 - Math.pow(1 - t, 3));
      ctx.save();
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.strokeStyle = palette.bonkFlash;
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.lineWidth = Math.max(1.5, 3.2 * (1 - t));
      ctx.stroke();
      ctx.restore();
    }

    // 7. Escape sparkles
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const t = p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (1 - t * 0.4), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. Floating score popups
    for (let i = 0; i < this.floatingScores.length; i++) {
      const f = this.floatingScores[i];
      const t = f.life / f.maxLife;
      ctx.save();
      ctx.globalAlpha = t < 0.2 ? t / 0.2 : Math.max(0, 1 - (t - 0.2) / 0.8);
      ctx.font = '800 13px Inter, "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = palette.popTextShadow;
      ctx.lineWidth = 3.5;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }

    // 9. Floating broken pink heart VFX (faithful to viral video!)
    for (let i = 0; i < this.brokenHearts.length; i++) {
      this.drawBrokenHeart(ctx, this.brokenHearts[i]);
    }

    // 10. Victory confetti
    for (let i = 0; i < this.confetti.length; i++) {
      const c = this.confetti[i];
      const t = c.life / c.maxLife;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w * 0.5, -c.h * 0.5, c.w, c.h);
      ctx.restore();
    }

    ctx.restore();
  }

  drawHintRay(ctx, state, arrow, ox, oy, cell, cardX, cardY, cardW, cardH, palette) {
    const startX = ox + arrow.head.x * cell;
    const startY = oy + arrow.head.y * cell;
    let endX = startX;
    let endY = startY;

    if (arrow.dir.dx > 0) endX = cardX + cardW - 6;
    else if (arrow.dir.dx < 0) endX = cardX + 6;
    else if (arrow.dir.dy > 0) endY = cardY + cardH - 6;
    else endY = cardY + 6;

    const pulse = 0.65 + 0.35 * Math.sin(this.timeSec * 6.5);

    ctx.save();
    // Soft glowing beam
    ctx.strokeStyle = palette.hintGlow;
    ctx.lineWidth = Math.max(8, cell * 0.36);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Animated marching dashes showing clear escape exit
    ctx.strokeStyle = palette.hintRay;
    ctx.globalAlpha = 0.55 + 0.35 * pulse;
    ctx.lineWidth = Math.max(2, cell * 0.09);
    ctx.setLineDash([Math.max(6, cell * 0.28), Math.max(5, cell * 0.22)]);
    ctx.lineDashOffset = -this.timeSec * 42;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.restore();
  }

  drawArrow(ctx, arrow, ox, oy, cell, palette, isHovered, isHinted, isFocused = false) {
    const color = this.theme === 'dark' ? arrow.darkColor : arrow.color;
    const strokeW = clamp(cell * 0.23, 2.5, 11.5);
    const cornerR = cell * 0.25;

    // Determine arc-length travel distance `d` (0 when idle, >0 when escaping or bonking)
    let travelDist = 0;
    let perpShakePx = 0;
    let bonkFlashAlpha = 0;
    let alpha = 1;

    if (arrow.state === 'escaping') {
      travelDist = arrow.escapeProgress;
      // Graceful fade once arrow has completely cleared the board border
      const fadeStart = arrow.escapeMaxDist - 3.2;
      if (travelDist > fadeStart) {
        alpha = clamp(1 - (travelDist - fadeStart) / 3.2, 0, 1);
      }
    } else if (arrow.bonkTimer > 0) {
      const u = 1 - arrow.bonkTimer / arrow.bonkDuration;
      if (u < 0.28) {
        const p = u / 0.28;
        travelDist = arrow.bonkDist * Math.sin(p * Math.PI * 0.5);
      } else {
        const p = (u - 0.28) / 0.72;
        travelDist = Math.max(0, arrow.bonkDist * Math.exp(-5.0 * p) * Math.cos(p * Math.PI * 1.45));
      }
      if (u > 0.16 && u < 0.78) {
        perpShakePx = Math.sin(u * 50) * (1 - u) * cell * 0.085;
      }
      bonkFlashAlpha = u < 0.55 ? (1 - u / 0.55) * 0.78 : 0;
    }

    const L = arrow.pathLength;
    const sStart = travelDist;
    const sEnd = travelDist + L;
    // Trim shaft slightly behind arrowhead center so round cap never pokes past crisp triangle
    const sShaftEnd = Math.max(sStart + 0.04, sEnd - 0.09);

    const shaftGrid = sampleSubPolyline(arrow, sStart, sShaftEnd);
    const headGrid = evalExtendedPolyline(arrow, sEnd);

    const perpX = -arrow.dir.dy * perpShakePx;
    const perpY = arrow.dir.dx * perpShakePx;

    const shaftPts = shaftGrid.map((pt) => ({
      x: ox + pt.x * cell + perpX,
      y: oy + pt.y * cell + perpY,
    }));
    const headPx = {
      x: ox + headGrid.x * cell + perpX,
      y: oy + headGrid.y * cell + perpY,
    };

    const headLen = clamp(cell * 0.48, 6.2, 23);
    const headHalfW = clamp(cell * 0.265, 3.6, 13.5);
    const tipX = headPx.x + arrow.dir.dx * (headLen * 0.72);
    const tipY = headPx.y + arrow.dir.dy * (headLen * 0.72);
    const baseX = headPx.x - arrow.dir.dx * (headLen * 0.28);
    const baseY = headPx.y - arrow.dir.dy * (headLen * 0.28);
    const wingX = -arrow.dir.dy * headHalfW;
    const wingY = arrow.dir.dx * headHalfW;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Optional halo layer (Hint / Blocker Pulse / Hover)
    if (isHinted) {
      const pulse = 0.65 + 0.35 * Math.sin(this.timeSec * 7.2);
      ctx.save();
      if (typeof window !== 'undefined' && window.GamesParkGraphics && typeof window.GamesParkGraphics.drawGlow === 'function') {
        window.GamesParkGraphics.drawGlow(ctx, headPx.x, headPx.y, Math.max(18, cell * 0.9), palette.hintRay, 0.3 * pulse);
      }
      traceRoundedPath(ctx, shaftPts, cornerR);
      ctx.strokeStyle = palette.hintRay;
      ctx.globalAlpha = alpha * (0.14 + 0.1 * pulse);
      ctx.lineWidth = strokeW * (3.1 + 0.45 * pulse);
      ctx.stroke();

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = palette.hintGlow;
      ctx.lineWidth = strokeW * (2.25 + 0.35 * pulse);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(tipX + arrow.dir.dx * 3, tipY + arrow.dir.dy * 3);
      ctx.lineTo(baseX + wingX * 1.35, baseY + wingY * 1.35);
      ctx.lineTo(baseX - wingX * 1.35, baseY - wingY * 1.35);
      ctx.closePath();
      ctx.fillStyle = palette.hintGlow;
      ctx.fill();
      ctx.restore();
    } else if (arrow.blockerPulseTimer > 0) {
      const p = arrow.blockerPulseTimer / 0.65;
      const blink = 0.55 + 0.45 * Math.sin(p * Math.PI * 3);
      ctx.save();
      traceRoundedPath(ctx, shaftPts, cornerR);
      ctx.strokeStyle = palette.blockerHalo;
      ctx.globalAlpha = p * blink;
      ctx.lineWidth = strokeW * 2.3;
      ctx.stroke();
      ctx.restore();
    } else if (isFocused) {
      const pulse = 0.55 + 0.45 * Math.sin(this.timeSec * 8.2);
      const focusColor = this.theme === 'dark' ? '#38bdf8' : '#2563eb';
      ctx.save();
      if (typeof window !== 'undefined' && window.GamesParkGraphics && typeof window.GamesParkGraphics.drawGlow === 'function') {
        window.GamesParkGraphics.drawGlow(ctx, headPx.x, headPx.y, Math.max(18, cell * 0.95), focusColor, 0.34 * pulse);
      }
      traceRoundedPath(ctx, shaftPts, cornerR);
      ctx.strokeStyle = focusColor;
      ctx.globalAlpha = alpha * (0.28 + 0.2 * pulse);
      ctx.lineWidth = strokeW * (2.6 + 0.35 * pulse);
      ctx.stroke();

      ctx.globalAlpha = alpha * (0.8 + 0.2 * pulse);
      ctx.strokeStyle = this.theme === 'dark' ? '#fef08a' : '#0ea5e9';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(headPx.x, headPx.y, Math.max(9, cell * (0.48 + 0.08 * pulse)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (isHovered) {
      ctx.save();
      traceRoundedPath(ctx, shaftPts, cornerR);
      ctx.strokeStyle = palette.hoverHalo;
      ctx.lineWidth = strokeW * 2.05;
      ctx.stroke();
      ctx.restore();
    }

    // Main vibrant arrow shaft
    traceRoundedPath(ctx, shaftPts, cornerR);
    ctx.strokeStyle = color;
    ctx.lineWidth = (isHovered || isFocused) ? strokeW * 1.12 : strokeW;
    ctx.stroke();

    // Sharp solid triangular arrowhead
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(baseX + wingX, baseY + wingY);
    ctx.lineTo(baseX - wingX, baseY - wingY);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    // Crisp red impact flash overlay during bonk
    if (bonkFlashAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = bonkFlashAlpha;
      traceRoundedPath(ctx, shaftPts, cornerR);
      ctx.strokeStyle = palette.bonkFlash;
      ctx.lineWidth = strokeW * 1.12;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(baseX + wingX, baseY + wingY);
      ctx.lineTo(baseX - wingX, baseY - wingY);
      ctx.closePath();
      ctx.fillStyle = palette.bonkFlash;
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Draws a crisp floating broken pink heart splitting into left & right halves
   * near the top-center of the board (matching the viral video feedback!).
   */
  drawBrokenHeart(ctx, item) {
    const t = item.life / item.maxLife;
    const easeOut = 1 - Math.pow(1 - Math.min(1, t * 1.35), 3);
    const fade = t < 0.14 ? t / 0.14 : Math.max(0, 1 - (t - 0.14) / 0.86);

    const cx = item.x;
    const cy = item.y - easeOut * 34;
    const split = easeOut * 11;
    const tilt = easeOut * 0.26;
    const scale = 0.85 + 0.25 * Math.sin(Math.min(1, t * 2.5) * Math.PI * 0.5);

    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    if (typeof window !== 'undefined' && window.GamesParkGraphics && typeof window.GamesParkGraphics.drawGlow === 'function') {
      window.GamesParkGraphics.drawGlow(ctx, 0, 4, 34, '#f43f5e', fade * 0.42);
    } else {
      ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
      ctx.beginPath();
      ctx.arc(0, 4, 24, 0, Math.PI * 2);
      ctx.fill();
    }

    // Left cracked half
    ctx.save();
    ctx.translate(-split, 0);
    ctx.rotate(-tilt);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.bezierCurveTo(-5, -18, -22, -16, -22, -3);
    ctx.bezierCurveTo(-22, 8, -10, 15, 0, 22);
    ctx.lineTo(-4, 11);
    ctx.lineTo(2, 4);
    ctx.lineTo(-3, -2);
    ctx.closePath();
    ctx.fillStyle = '#fb7185';
    ctx.fill();
    ctx.strokeStyle = '#e11d48';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // Right cracked half
    ctx.save();
    ctx.translate(split, 0);
    ctx.rotate(tilt);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.bezierCurveTo(5, -18, 22, -16, 22, -3);
    ctx.bezierCurveTo(22, 8, 10, 15, 0, 22);
    ctx.lineTo(-4, 11);
    ctx.lineTo(2, 4);
    ctx.lineTo(-3, -2);
    ctx.closePath();
    ctx.fillStyle = '#f43f5e';
    ctx.fill();
    ctx.strokeStyle = '#be123c';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }
}
