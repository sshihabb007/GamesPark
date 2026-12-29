// GamesPark Shared 2D Cinema FX & Mobile Performance Toolkit
// Zero-dependency Canvas 2D helpers replacing expensive shadowBlur / filter calls
// with pre-baked glow sprites, grounded contact shadows, volumetric cones, batched rain,
// procedural surface patterns, wet-puddle reflection strips, and tier-aware DPR capping.

const localGlowCache = new Map();
const patternCache = new Map();

export function getQualityProfile() {
  if (typeof window !== 'undefined' && window.GamesParkGraphics) {
    return window.GamesParkGraphics.getProfile();
  }
  return {
    mode: 'auto',
    tier: 'high',
    dprCap: 1.5,
    shadowBlurAllowed: false,
    planarMode: 'fake',
    bloomMode: 'sprites',
    rainMultiplier: 0.78,
    instanceScale: 0.78,
    particleScale: 0.85,
    windshieldDrops: true,
    volumetricCones: true,
    motionBlur: true,
    cinematicGrade: true,
  };
}

export function getEffectiveDpr(maxDpr = 2) {
  if (typeof window !== 'undefined' && window.GamesParkGraphics) {
    return window.GamesParkGraphics.getDpr(maxDpr);
  }
  return Math.min((typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1, maxDpr);
}

export function onQualityChange(cb) {
  if (typeof window !== 'undefined' && window.GamesParkGraphics) {
    return window.GamesParkGraphics.onChange(cb);
  }
  return () => {};
}

export function getGlowSprite(color, radius = 24) {
  if (typeof window !== 'undefined' && window.GamesParkGraphics) {
    return window.GamesParkGraphics.getGlowSprite(color, radius);
  }
  const r = Math.max(8, Math.min(128, Math.round(radius / 4) * 4));
  const key = `${color}|${r}`;
  if (localGlowCache.has(key)) return localGlowCache.get(key);
  if (localGlowCache.size >= 64) {
    localGlowCache.delete(localGlowCache.keys().next().value);
  }
  const c = document.createElement('canvas');
  c.width = r * 2;
  c.height = r * 2;
  const gctx = c.getContext('2d');
  if (gctx) {
    const grad = gctx.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, color);
    grad.addColorStop(0.38, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, r * 2, r * 2);
  }
  localGlowCache.set(key, c);
  return c;
}

export function drawGlow(ctx, x, y, radius, color, alpha = 0.55) {
  if (typeof window !== 'undefined' && window.GamesParkGraphics) {
    window.GamesParkGraphics.drawGlow(ctx, x, y, radius, color, alpha);
    return;
  }
  const sprite = getGlowSprite(color, Math.min(64, radius));
  const prevAlpha = ctx.globalAlpha;
  const prevComp = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalCompositeOperation = prevComp;
  ctx.globalAlpha = prevAlpha;
}

export function drawContactShadow(ctx, x, y, rx, ry, alpha = 0.42) {
  if (typeof window !== 'undefined' && window.GamesParkGraphics) {
    window.GamesParkGraphics.drawContactShadow(ctx, x, y, rx, ry, alpha);
    return;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#050810';
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(2, rx), Math.max(1.5, ry), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawVolumetricBeam(ctx, x1, y1, x2, y2, spreadEnd, color = 'rgba(255,244,210,0.9)', alpha = 0.24) {
  if (typeof window !== 'undefined' && window.GamesParkGraphics) {
    window.GamesParkGraphics.drawVolumetricBeam(ctx, x1, y1, x2, y2, spreadEnd, color, alpha);
    return;
  }
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const startW = Math.max(2, spreadEnd * 0.16);
  const prevComp = ctx.globalCompositeOperation;
  const prevAlpha = ctx.globalAlpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  const grad = ctx.createLinearGradient(x1, y1, x2, y2);
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(255,244,210,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x1 + nx * startW, y1 + ny * startW);
  ctx.lineTo(x2 + nx * spreadEnd, y2 + ny * spreadEnd);
  ctx.lineTo(x2 - nx * spreadEnd, y2 - ny * spreadEnd);
  ctx.lineTo(x1 - nx * startW, y1 - ny * startW);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = prevComp;
  ctx.globalAlpha = prevAlpha;
}

export function drawBatchedRain(ctx, drops, color = 'rgba(186,220,255,0.38)', lineWidth = 1.2) {
  if (typeof window !== 'undefined' && window.GamesParkGraphics) {
    window.GamesParkGraphics.drawBatchedRain(ctx, drops, color, lineWidth);
    return;
  }
  if (!drops || !drops.length) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  for (let i = 0; i < drops.length; i += 1) {
    const d = drops[i];
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x + (d.vx || -3), d.y + (d.len || d.vy || 14));
  }
  ctx.stroke();
  ctx.restore();
}

export function drawCinematicGrade(ctx, w, h, preset = 'default') {
  if (typeof window !== 'undefined' && window.GamesParkGraphics) {
    window.GamesParkGraphics.drawCinematicGrade(ctx, w, h, preset);
  }
}

export function getAsphaltPattern(ctx, variant = 'wet') {
  const key = `asphalt|${variant}`;
  if (patternCache.has(key)) return patternCache.get(key);
  const size = 128;
  const tile = document.createElement('canvas');
  tile.width = size;
  tile.height = size;
  const tctx = tile.getContext('2d');
  if (tctx) {
    tctx.fillStyle = variant === 'wet' ? '#1f2530' : '#2c313b';
    tctx.fillRect(0, 0, size, size);
    // Deterministic mineral speckle
    let seed = variant === 'wet' ? 1337 : 4242;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 420; i += 1) {
      const x = Math.floor(rand() * size);
      const y = Math.floor(rand() * size);
      const bright = rand() > 0.5;
      tctx.fillStyle = bright
        ? (variant === 'wet' ? 'rgba(130,165,210,0.08)' : 'rgba(255,255,255,0.05)')
        : 'rgba(0,0,0,0.16)';
      tctx.fillRect(x, y, 2, 2);
    }
    // Hairline cracks + faint tire track sheen
    tctx.strokeStyle = 'rgba(6,10,18,0.34)';
    tctx.lineWidth = 1;
    tctx.beginPath();
    tctx.moveTo(14, 18);
    tctx.lineTo(28, 34);
    tctx.lineTo(24, 52);
    tctx.moveTo(82, 70);
    tctx.lineTo(96, 86);
    tctx.lineTo(92, 108);
    tctx.stroke();
    if (variant === 'wet') {
      tctx.fillStyle = 'rgba(120,175,235,0.05)';
      tctx.fillRect(22, 0, 14, size);
      tctx.fillRect(92, 0, 14, size);
    }
  }
  const pat = ctx.createPattern(tile, 'repeat');
  patternCache.set(key, pat);
  return pat;
}

export function drawWetPuddleReflection(ctx, x, y, rx, ry, skyColor, lightColors = []) {
  const prof = getQualityProfile();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();

  const base = ctx.createLinearGradient(x, y - ry, x, y + ry);
  base.addColorStop(0, skyColor || 'rgba(56,112,178,0.38)');
  base.addColorStop(0.5, 'rgba(18,32,56,0.52)');
  base.addColorStop(1, 'rgba(10,18,34,0.44)');
  ctx.fillStyle = base;
  ctx.fillRect(x - rx, y - ry, rx * 2, ry * 2);

  if (prof.planarMode !== 'specular' && lightColors.length > 0) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < lightColors.length; i += 1) {
      const lc = lightColors[i];
      const lx = x + (lc.ox || 0);
      const ly = y + (lc.oy || 0);
      const rw = lc.w || rx * 0.45;
      const rh = lc.h || ry * 0.6;
      const grad = ctx.createRadialGradient(lx, ly, 1, lx, ly, Math.max(rw, rh));
      grad.addColorStop(0, lc.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(lx - rw, ly - rh, rw * 2, rh * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // Subtle rim highlight
  ctx.strokeStyle = 'rgba(165,210,255,0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

export function drawSpeedLines(ctx, w, h, intensity, color = 'rgba(120,210,255,0.26)') {
  const prof = getQualityProfile();
  if (!prof.motionBlur || intensity <= 0.05) return;
  const lines = Math.round(18 * Math.min(1, intensity) * prof.particleScale);
  if (lines <= 0) return;
  const cx = w * 0.5;
  const cy = h * 0.52;
  const outer = Math.hypot(w, h) * 0.58;
  const inner = outer * (0.58 - intensity * 0.14);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = Math.min(0.6, intensity * 0.55);
  ctx.beginPath();
  const phase = performance.now() * 0.008;
  for (let i = 0; i < lines; i += 1) {
    const a = (i / lines) * Math.PI * 2 + Math.sin(phase + i) * 0.04;
    const r0 = inner + ((i * 37 + phase * 80) % 45);
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
  }
  ctx.stroke();
  ctx.restore();
}
