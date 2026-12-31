// High-DPI 60 FPS Cosmic Canvas Renderer for SpaceShootMath.
// Pre-bakes starfield nebula, sunlit Earth horizon, and 3D-shaded asteroid sprites
// onto offscreen canvases for buttery performance on both desktop browsers and Android WebView.

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Local deterministic visual RNG for consistent procedural stars, clouds, and rock shapes
function visualRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class SpaceRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.width = 1280;
    this.height = 720;
    this.dpr = 1;

    this.backdropCanvas = null;
    this.twinkleStars = [];
    this.rockSprites = [];
    this.goldenSprites = [];

    // Transient VFX lists
    this.lasers = [];
    this.explosions = [];
    this.particles = [];
    this.popups = [];
    this.shake = 0;
    this.shieldFlash = 0;
    this.shieldHealFlash = 0;
    this.muzzleFlash = 0;

    this._bakeAsteroidAtlas();
    this.resize(canvas.clientWidth || 1280, canvas.clientHeight || 720);
  }

  resize(cssWidth, cssHeight) {
    const w = Math.max(320, Math.round(cssWidth));
    const h = Math.max(180, Math.round(cssHeight));
    const dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this._bakeBackdrop(w, h);
  }

  // Ship screen anchor (slightly higher on compact portrait screens to leave breathing room for Earth & keypad)
  getShipCoords() {
    const compact = this.height > this.width;
    return {
      x: this.width * 0.5,
      y: this.height * (compact ? 0.875 : 0.89),
    };
  }

  normToScreen(nx, ny) {
    const compact = this.height > this.width;
    const playBottom = this.height * (compact ? 0.84 : 0.86);
    const playTop = this.height * (compact ? 0.115 : 0.065);
    return {
      x: nx * this.width,
      y: playTop + ny * (playBottom - playTop),
    };
  }

  _bakeBackdrop(w, h) {
    const bg = makeCanvas(w, h);
    const ctx = bg.getContext('2d');
    const rand = visualRng(771337);

    // 1. Deep space gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#04060d');
    sky.addColorStop(0.45, '#070b15');
    sky.addColorStop(0.82, '#0a1222');
    sky.addColorStop(1, '#09182e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 2. Layered milky nebula wisps (warm sepia-grey + cool blue cosmic dust matching screenshots)
    const nebulae = [
      { x: 0.28, y: 0.44, r: 0.42, c0: 'rgba(136, 114, 102, 0.16)', c1: 'rgba(62, 74, 104, 0.05)' },
      { x: 0.62, y: 0.36, r: 0.45, c0: 'rgba(148, 126, 118, 0.14)', c1: 'rgba(42, 62, 98, 0.05)' },
      { x: 0.48, y: 0.24, r: 0.34, c0: 'rgba(92, 116, 162, 0.11)', c1: 'rgba(20, 30, 56, 0.03)' },
      { x: 0.16, y: 0.68, r: 0.32, c0: 'rgba(116, 98, 86, 0.12)', c1: 'rgba(18, 28, 48, 0.02)' },
      { x: 0.82, y: 0.56, r: 0.35, c0: 'rgba(84, 110, 148, 0.12)', c1: 'rgba(16, 26, 46, 0.02)' },
    ];
    for (const n of nebulae) {
      const cx = n.x * w;
      const cy = n.y * h;
      const rad = n.r * Math.max(w, h);
      const grad = ctx.createRadialGradient(cx, cy, rad * 0.05, cx, cy, rad);
      grad.addColorStop(0, n.c0);
      grad.addColorStop(0.5, n.c1);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // 3. Dense rich pinpoint starfield
    const starCount = Math.min(620, Math.round((w * h) / 1800));
    const tints = ['#ffffff', '#dcecff', '#fff2dc', '#b8dbff', '#e8efff'];
    this.twinkleStars = [];
    for (let i = 0; i < starCount; i++) {
      const sx = rand() * w;
      const sy = rand() * h * 0.88;
      const size = rand() < 0.84 ? 0.55 + rand() * 0.75 : 1.2 + rand() * 1.05;
      const alpha = 0.24 + rand() * 0.74;
      const tint = tints[Math.floor(rand() * tints.length)];

      if (i % 9 === 0) {
        this.twinkleStars.push({
          x: sx,
          y: sy,
          size: size * 1.15,
          phase: rand() * Math.PI * 2,
          speed: 1.4 + rand() * 2.4,
          tint,
          cross: size > 1.45,
        });
      } else {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = tint;
        ctx.beginPath();
        ctx.arc(sx, sy, size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // 4. Sunlit Curved Earth Horizon at bottom
    const earthR = Math.max(w * 1.22, h * 1.38);
    const earthCx = w * 0.5;
    const earthCy = h * 0.825 + earthR;

    // Outer blue atmospheric halo above Earth's curve
    const halo = ctx.createRadialGradient(earthCx, earthCy, earthR * 0.96, earthCx, earthCy, earthR + h * 0.14);
    halo.addColorStop(0, 'rgba(135, 214, 255, 0.72)');
    halo.addColorStop(0.28, 'rgba(54, 152, 245, 0.34)');
    halo.addColorStop(0.65, 'rgba(20, 82, 178, 0.11)');
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(earthCx, earthCy, earthR + h * 0.14, Math.PI * 1.15, Math.PI * 1.85);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Earth body clipped sphere
    ctx.save();
    ctx.beginPath();
    ctx.arc(earthCx, earthCy, earthR, 0, Math.PI * 2);
    ctx.clip();

    // Sunlit ocean gradient
    const ocean = ctx.createRadialGradient(
      earthCx, earthCy - earthR * 0.98, earthR * 0.03,
      earthCx, earthCy - earthR * 0.78, earthR * 0.45
    );
    ocean.addColorStop(0, '#8ad4ff');
    ocean.addColorStop(0.18, '#3b8fe0');
    ocean.addColorStop(0.55, '#19549c');
    ocean.addColorStop(1, '#09224a');
    ctx.fillStyle = ocean;
    ctx.fillRect(0, h * 0.74, w, h * 0.30);

    // Soft sunlit atmospheric cloud bands (fluffy layered cumulus wisps matching orbital photography)
    for (let i = 0; i < 64; i++) {
      const cx = rand() * w;
      const cy = h * (0.835 + rand() * 0.175);
      const rx = 24 + rand() * (w * 0.11);
      const ry = 7 + rand() * 20;
      const cg = ctx.createRadialGradient(cx, cy, ry * 0.08, cx, cy, rx);
      cg.addColorStop(0, `rgba(252, 254, 255, ${0.42 + rand() * 0.36})`);
      cg.addColorStop(0.45, `rgba(224, 242, 255, ${0.20 + rand() * 0.22})`);
      cg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((cx - w * 0.5) / earthR * 0.9);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Bright upper limb rim scatter inside sphere
    ctx.strokeStyle = 'rgba(205, 240, 255, 0.92)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(earthCx, earthCy, earthR - 1.5, Math.PI * 1.25, Math.PI * 1.75);
    ctx.stroke();

    ctx.restore();

    // Subtle horizontal anamorphic cyan lens flare across horizon apex (matching both screenshots!)
    const flareY = earthCy - earthR + 2;
    const flare = ctx.createLinearGradient(w * 0.04, flareY, w * 0.96, flareY);
    flare.addColorStop(0, 'rgba(120, 210, 255, 0)');
    flare.addColorStop(0.32, 'rgba(130, 218, 255, 0.14)');
    flare.addColorStop(0.5, 'rgba(220, 246, 255, 0.38)');
    flare.addColorStop(0.68, 'rgba(130, 218, 255, 0.14)');
    flare.addColorStop(1, 'rgba(120, 210, 255, 0)');
    ctx.fillStyle = flare;
    ctx.fillRect(0, flareY - 1.2, w, 2.4);

    this.backdropCanvas = bg;
  }

  _bakeAsteroidAtlas() {
    this.rockSprites = [];
    this.goldenSprites = [];
    for (let v = 0; v < 4; v++) {
      this.rockSprites.push(this._makeAsteroidSprite(128, 3001 + v * 97, false));
    }
    for (let v = 0; v < 2; v++) {
      this.goldenSprites.push(this._makeAsteroidSprite(128, 9011 + v * 131, true));
    }
  }

  _makeAsteroidSprite(size, seed, isGolden) {
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const rand = visualRng(seed);
    const cx = size / 2;
    const cy = size / 2;
    const baseR = size * 0.37;

    // Build organic faceted asteroid contour
    const verts = 15;
    const pts = [];
    for (let i = 0; i < verts; i++) {
      const a = (i / verts) * Math.PI * 2;
      const wobble = isGolden
        ? 0.88 + rand() * 0.22
        : 0.80 + rand() * 0.30;
      pts.push({
        x: cx + Math.cos(a) * baseR * wobble,
        y: cy + Math.sin(a) * baseR * wobble * (isGolden ? 0.84 : 0.94),
      });
    }

    const traceRock = () => {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % pts.length];
        const mx = (p0.x + p1.x) / 2;
        const my = (p0.y + p1.y) / 2;
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.quadraticCurveTo(p0.x, p0.y, mx, my);
      }
      ctx.closePath();
    };

    // Subtle outer glow for golden plasma asteroid
    if (isGolden) {
      const glow = ctx.createRadialGradient(cx, cy, baseR * 0.6, cx, cy, baseR * 1.32);
      glow.addColorStop(0, 'rgba(255, 206, 92, 0.42)');
      glow.addColorStop(1, 'rgba(255, 168, 36, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, size, size);
    }

    ctx.save();
    traceRock();
    ctx.clip();

    // Directional 3D sphere lighting (sun from upper-left)
    const bodyGrad = ctx.createRadialGradient(
      cx - baseR * 0.35, cy - baseR * 0.35, baseR * 0.08,
      cx + baseR * 0.12, cy + baseR * 0.15, baseR * 1.25
    );
    if (isGolden) {
      bodyGrad.addColorStop(0, '#fff2b6');
      bodyGrad.addColorStop(0.32, '#e2b651');
      bodyGrad.addColorStop(0.72, '#a77424');
      bodyGrad.addColorStop(1, '#4b3010');
    } else {
      bodyGrad.addColorStop(0, '#cfd4da');
      bodyGrad.addColorStop(0.34, '#9298a1');
      bodyGrad.addColorStop(0.74, '#595f69');
      bodyGrad.addColorStop(1, '#262b33');
    }
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(0, 0, size, size);

    if (isGolden) {
      // Glowing amber-gold cracked brain/lava vein pattern matching Screenshot 2!
      ctx.lineCap = 'round';
      for (let i = 0; i < 16; i++) {
        let px = cx + (rand() - 0.5) * baseR * 1.5;
        let py = cy + (rand() - 0.5) * baseR * 1.3;
        ctx.beginPath();
        ctx.moveTo(px, py);
        for (let seg = 0; seg < 4; seg++) {
          px += (rand() - 0.5) * 18;
          py += (rand() - 0.5) * 16;
          ctx.lineTo(px, py);
        }
        ctx.strokeStyle = 'rgba(92, 54, 12, 0.72)';
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 241, 180, 0.88)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    } else {
      // Recessed shaded impact craters matching Screenshot 1!
      for (let i = 0; i < 9; i++) {
        const cr = 3.5 + rand() * 8.5;
        const dist = rand() * baseR * 0.72;
        const ang = rand() * Math.PI * 2;
        const x = cx + Math.cos(ang) * dist;
        const y = cy + Math.sin(ang) * dist;
        const cg = ctx.createRadialGradient(x + cr * 0.25, y + cr * 0.25, cr * 0.1, x, y, cr);
        cg.addColorStop(0, 'rgba(34, 38, 46, 0.65)');
        cg.addColorStop(0.75, 'rgba(68, 73, 82, 0.42)');
        cg.addColorStop(1, 'rgba(210, 216, 224, 0.28)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(x, y, cr, cr * (0.72 + rand() * 0.25), rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle rock mineral grain speckles
      for (let i = 0; i < 60; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(15,18,24,0.22)';
        ctx.fillRect(cx + (rand() - 0.5) * baseR * 1.9, cy + (rand() - 0.5) * baseR * 1.9, 1.8, 1.8);
      }
    }

    ctx.restore();

    // Crisp sunlit rim stroke
    traceRock();
    ctx.strokeStyle = isGolden ? 'rgba(255, 232, 148, 0.65)' : 'rgba(220, 230, 244, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    return c;
  }

  ingestEvents(events) {
    if (!events || !events.length) return;
    const ship = this.getShipCoords();
    for (const ev of events) {
      if (ev.kind === 'laser') {
        const dst = this.normToScreen(ev.x, ev.y);
        const noseDist = 30;
        const startX = ship.x + Math.sin(ev.angle) * noseDist;
        const startY = ship.y - Math.cos(ev.angle) * noseDist;
        this.lasers.push({
          sx: startX,
          sy: startY,
          tx: dst.x,
          ty: dst.y,
          age: 0,
          duration: 0.19,
          golden: ev.asteroidKind === 'golden',
        });
        this.muzzleFlash = 1.0;
        this.popups.push({
          x: dst.x,
          y: dst.y - 6,
          text: `+${ev.points}`,
          age: 0,
          duration: 0.95,
          golden: ev.asteroidKind === 'golden' || ev.combo >= 3,
        });
      } else if (ev.kind === 'explode') {
        const dst = this.normToScreen(ev.x, ev.y);
        const isGolden = ev.asteroidKind === 'golden';
        this.explosions.push({
          x: dst.x,
          y: dst.y,
          radius: ev.radius || 30,
          age: 0,
          duration: 0.44,
          golden: isGolden,
        });
        this.shake = Math.min(10, this.shake + (isGolden ? 7 : 4.5));
        for (let i = 0; i < (isGolden ? 24 : 16); i++) {
          const ang = (i / (isGolden ? 24 : 16)) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
          const spd = 75 + Math.random() * 220;
          this.particles.push({
            x: dst.x,
            y: dst.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: 2 + Math.random() * 4.5,
            age: 0,
            duration: 0.42 + Math.random() * 0.42,
            color: isGolden
              ? (i % 2 === 0 ? '#ffd86b' : '#fff5cf')
              : (i % 3 === 0 ? '#89ecff' : (i % 3 === 1 ? '#b8bec7' : '#d89b6a')),
          });
        }
      } else if (ev.kind === 'impact') {
        const dst = this.normToScreen(ev.x, ev.y);
        this.shieldFlash = 1.0;
        this.shake = 12;
        this.explosions.push({
          x: dst.x,
          y: dst.y,
          radius: 44,
          age: 0,
          duration: 0.55,
          danger: true,
        });
        this.popups.push({
          x: dst.x,
          y: dst.y - 18,
          text: `${ev.expression} = ${ev.answer}`,
          age: 0,
          duration: 1.35,
          danger: true,
        });
      } else if (ev.kind === 'shield_repair') {
        const dst = this.normToScreen(ev.x, ev.y);
        this.shieldHealFlash = 1.0;
        this.popups.push({
          x: dst.x,
          y: dst.y - 34,
          text: '+1 SHIELD',
          age: 0,
          duration: 1.25,
          cyan: true,
        });
      } else if (ev.kind === 'cryo') {
        const dst = this.normToScreen(ev.x, ev.y);
        this.popups.push({
          x: dst.x,
          y: dst.y - 34,
          text: 'CRYO SLOW',
          age: 0,
          duration: 1.25,
          cyan: true,
        });
      }
    }
  }

  fireQuickPulse(angle, targetNorm = null) {
    const ship = this.getShipCoords();
    const noseDist = 30;
    const startX = ship.x + Math.sin(angle) * noseDist;
    const startY = ship.y - Math.cos(angle) * noseDist;
    let tx;
    let ty;
    if (targetNorm) {
      const dst = this.normToScreen(targetNorm.x, targetNorm.y);
      tx = dst.x;
      ty = dst.y;
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const spd = 48 + Math.random() * 95;
        this.particles.push({
          x: tx,
          y: ty,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 1.8 + Math.random() * 2.4,
          age: 0,
          duration: 0.28 + Math.random() * 0.16,
          color: '#7ef6ff',
        });
      }
    } else {
      const reach = Math.max(this.width, this.height) * 0.72;
      tx = startX + Math.sin(angle) * reach;
      ty = startY - Math.cos(angle) * reach;
    }
    this.lasers.push({
      sx: startX,
      sy: startY,
      tx,
      ty,
      age: 0,
      duration: 0.16,
      golden: false,
    });
    this.muzzleFlash = 0.85;
  }

  clearVfx() {
    this.lasers = [];
    this.explosions = [];
    this.particles = [];
    this.popups = [];
    this.shake = 0;
    this.shieldFlash = 0;
    this.shieldHealFlash = 0;
    this.muzzleFlash = 0;
  }

  render(S, dtSec, opts = null) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const timeSec = (S.timeMs || 0) / 1000;
    const targetedId = opts && opts.targetedId != null ? opts.targetedId : null;

    // Advance VFX timers
    this.shake = Math.max(0, this.shake - dtSec * 28);
    this.shieldFlash = Math.max(0, this.shieldFlash - dtSec * 2.4);
    this.shieldHealFlash = Math.max(0, this.shieldHealFlash - dtSec * 2.0);
    this.muzzleFlash = Math.max(0, this.muzzleFlash - dtSec * 9.5);

    this.lasers = this.lasers.filter((l) => { l.age += dtSec; return l.age < l.duration; });
    this.explosions = this.explosions.filter((e) => { e.age += dtSec; return e.age < e.duration; });
    this.particles = this.particles.filter((p) => {
      p.age += dtSec;
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.vx *= 0.96;
      p.vy *= 0.96;
      return p.age < p.duration;
    });
    this.popups = this.popups.filter((p) => {
      p.age += dtSec;
      p.y -= 26 * dtSec;
      return p.age < p.duration;
    });

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Subtle camera shake
    if (this.shake > 0.15) {
      const ox = (Math.random() - 0.5) * this.shake;
      const oy = (Math.random() - 0.5) * this.shake;
      ctx.translate(ox, oy);
    }

    // 1. Pre-baked cosmic backdrop + sunlit Earth
    if (this.backdropCanvas) {
      ctx.drawImage(this.backdropCanvas, 0, 0, w, h);
    }

    // 2. Twinkling animated stars
    for (const st of this.twinkleStars) {
      const a = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(timeSec * st.speed + st.phase));
      ctx.globalAlpha = a;
      ctx.fillStyle = st.tint;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.size, 0, Math.PI * 2);
      ctx.fill();
      if (st.cross && a > 0.72) {
        ctx.strokeStyle = st.tint;
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(st.x - st.size * 3, st.y);
        ctx.lineTo(st.x + st.size * 3, st.y);
        ctx.moveTo(st.x, st.y - st.size * 3);
        ctx.lineTo(st.x, st.y + st.size * 3);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // 3. Cryo-slow frost aura or shield impact / repair glow along Earth's atmosphere
    if (S.cryoTimerMs > 0) {
      const alpha = Math.min(0.24, (S.cryoTimerMs / 2600) * 0.28);
      const cryo = ctx.createLinearGradient(0, 0, 0, h);
      cryo.addColorStop(0, `rgba(78, 242, 255, ${alpha * 0.4})`);
      cryo.addColorStop(0.75, 'rgba(78, 242, 255, 0)');
      cryo.addColorStop(1, `rgba(110, 232, 255, ${alpha})`);
      ctx.fillStyle = cryo;
      ctx.fillRect(0, 0, w, h);
    }
    if (this.shieldFlash > 0.01) {
      const redGlow = ctx.createLinearGradient(0, h * 0.58, 0, h);
      redGlow.addColorStop(0, 'rgba(255, 62, 92, 0)');
      redGlow.addColorStop(1, `rgba(255, 62, 92, ${this.shieldFlash * 0.48})`);
      ctx.fillStyle = redGlow;
      ctx.fillRect(0, h * 0.58, w, h * 0.42);
    }
    if (this.shieldHealFlash > 0.01) {
      const healGlow = ctx.createLinearGradient(0, h * 0.65, 0, h);
      healGlow.addColorStop(0, 'rgba(78, 242, 255, 0)');
      healGlow.addColorStop(1, `rgba(78, 242, 255, ${this.shieldHealFlash * 0.34})`);
      ctx.fillStyle = healGlow;
      ctx.fillRect(0, h * 0.65, w, h * 0.35);
    }

    // 4. Plasma laser beams (drawn behind asteroids & ship tip for clean overlap)
    const shipPos = this.getShipCoords();
    if (targetedId != null) {
      const lockedTarget = S.asteroids.find((a) => a.id === targetedId && a.state === 'active');
      if (lockedTarget) {
        this._drawTargetLockLine(ctx, shipPos, lockedTarget, timeSec);
      }
    }

    for (const l of this.lasers) {
      this._drawLaser(ctx, l);
    }

    // 5. Descending Asteroids & Equation Pills
    const scaleFactor = Math.min(1.06, Math.max(0.78, Math.min(w, h) / 720));
    for (const a of S.asteroids) {
      this._drawAsteroid(ctx, a, scaleFactor, timeSec, a.id === targetedId);
    }

    // 6. Volumetric Explosions & Debris Particles
    for (const ex of this.explosions) {
      this._drawExplosion(ctx, ex);
    }
    for (const p of this.particles) {
      const t = 1 - p.age / p.duration;
      ctx.globalAlpha = Math.max(0, t);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * t), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 7. Player Metallic Interceptor Starship
    this._drawShip(ctx, shipPos.x, shipPos.y, S.ship.angle, S.ship.recoil, timeSec, scaleFactor);

    // 8. Floating Score & Status Popups (+597, +1 SHIELD)
    for (const pop of this.popups) {
      this._drawPopup(ctx, pop);
    }

    window.GamesParkGraphics?.drawCinematicGrade(ctx, w, h, 'neon-night');

    ctx.restore();
  }

  _drawLaser(ctx, l) {
    const p = l.age / l.duration;
    const headT = Math.min(1, p * 2.4);
    const tailT = Math.max(0, (p - 0.16) * 1.45);
    const x1 = l.sx + (l.tx - l.sx) * tailT;
    const y1 = l.sy + (l.ty - l.sy) * tailT;
    const x2 = l.sx + (l.tx - l.sx) * headT;
    const y2 = l.sy + (l.ty - l.sy) * headT;
    const alpha = Math.max(0, 1 - p * 0.95);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    // Outer cyan/gold plasma glow
    ctx.strokeStyle = l.golden
      ? `rgba(255, 210, 96, ${alpha * 0.65})`
      : `rgba(68, 224, 255, ${alpha * 0.7})`;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Inner brilliant white-cyan beam core
    ctx.strokeStyle = `rgba(235, 252, 255, ${alpha})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Luminous leading bolt flare
    const tip = ctx.createRadialGradient(x2, y2, 1, x2, y2, 18);
    tip.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
    tip.addColorStop(0.35, l.golden ? `rgba(255, 215, 110, ${alpha * 0.85})` : `rgba(88, 232, 255, ${alpha * 0.85})`);
    tip.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = tip;
    ctx.beginPath();
    ctx.arc(x2, y2, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawTargetLockLine(ctx, shipPos, asteroid, timeSec) {
    const dst = this.normToScreen(asteroid.x, asteroid.y);
    const pulse = 0.55 + 0.45 * Math.sin(timeSec * 8.5);
    ctx.save();
    ctx.strokeStyle = `rgba(78, 242, 255, ${0.2 + 0.16 * pulse})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 7]);
    ctx.lineDashOffset = -timeSec * 44;
    ctx.beginPath();
    ctx.moveTo(shipPos.x, shipPos.y - 18);
    ctx.lineTo(dst.x, dst.y);
    ctx.stroke();
    ctx.restore();
  }

  _drawAsteroid(ctx, a, scaleFactor, timeSec, isTargeted = false) {
    const pos = this.normToScreen(a.x, a.y);
    const drawR = a.radius * scaleFactor;
    const sprite = a.kind === 'golden'
      ? this.goldenSprites[a.variant % this.goldenSprites.length]
      : this.rockSprites[a.variant % this.rockSprites.length];

    // Draw rotating pre-baked 3D asteroid sprite
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(a.rot);
    const drawSize = drawR * 2.55;
    ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    ctx.restore();

    // Animated cyan target-lock reticle for D-Pad aimed meteor
    if (isTargeted && a.state === 'active') {
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 9.5);
      const retR = drawR * (1.28 + pulse * 0.08);
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(timeSec * 1.15);
      ctx.strokeStyle = `rgba(78, 242, 255, ${0.78 + pulse * 0.22})`;
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 4; i++) {
        const a0 = i * (Math.PI * 0.5) - 0.34;
        const a1 = i * (Math.PI * 0.5) + 0.34;
        ctx.beginPath();
        ctx.arc(0, 0, retR, a0, a1);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Equation pill right below the asteroid
    const isLocked = a.state === 'locked';
    const label = isLocked ? `${a.expression} = ${a.answer}` : a.expression;
    const fontSize = Math.round(15 * Math.max(0.92, scaleFactor));
    ctx.font = `700 ${fontSize}px "Segoe UI", system-ui, -apple-system, sans-serif`;
    const metrics = ctx.measureText(label);
    const padX = 11;
    const pillW = Math.ceil(metrics.width) + padX * 2;
    const pillH = Math.round(fontSize + 11);
    const pillX = Math.max(8, Math.min(this.width - pillW - 8, pos.x - pillW / 2));
    const pillY = pos.y + drawR + 6;

    ctx.save();
    if (isLocked || isTargeted) {
      window.GamesParkGraphics?.drawGlow(
        ctx,
        pillX + pillW * 0.5,
        pillY + pillH * 0.5,
        Math.max(pillW * 0.45, pillH * 1.15),
        '#4ef2ff',
        isLocked ? 0.34 : 0.22
      );
    }
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 6);
    ctx.fillStyle = isLocked
      ? 'rgba(9, 28, 38, 0.94)'
      : isTargeted
        ? 'rgba(10, 26, 44, 0.94)'
        : 'rgba(12, 16, 26, 0.88)';
    ctx.fill();

    if (isLocked) {
      ctx.strokeStyle = 'rgba(78, 242, 255, 0.34)';
      ctx.lineWidth = 4.6;
      ctx.stroke();
      ctx.strokeStyle = '#5ef2ff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else if (isTargeted) {
      ctx.strokeStyle = 'rgba(78, 242, 255, 0.28)';
      ctx.lineWidth = 3.8;
      ctx.stroke();
      ctx.strokeStyle = '#6ef2ff';
      ctx.lineWidth = 1.7;
      ctx.stroke();
    } else if (a.danger) {
      const pulse = 0.55 + 0.45 * Math.sin(timeSec * 12);
      ctx.strokeStyle = `rgba(255, 78, 108, ${pulse})`;
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else if (a.kind === 'golden') {
      ctx.strokeStyle = 'rgba(246, 186, 78, 0.72)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.fillStyle = (isLocked || isTargeted) ? '#e9fdff' : '#f4f7fb';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, pillX + pillW / 2, pillY + pillH / 2 + 0.5);
    ctx.restore();
  }

  _drawExplosion(ctx, ex) {
    const p = ex.age / ex.duration;
    const ease = 1 - Math.pow(1 - p, 3);
    const alpha = Math.max(0, 1 - p);
    const maxR = ex.radius * (2.5 + ease * 1.4);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Intense blue-white plasma bloom (matching Screenshot 1 top-right!)
    const bloom = ctx.createRadialGradient(ex.x, ex.y, 2, ex.x, ex.y, maxR);
    if (ex.danger) {
      bloom.addColorStop(0, `rgba(255, 235, 230, ${alpha})`);
      bloom.addColorStop(0.35, `rgba(255, 92, 92, ${alpha * 0.85})`);
      bloom.addColorStop(1, 'rgba(255, 40, 40, 0)');
    } else if (ex.golden) {
      bloom.addColorStop(0, `rgba(255, 255, 245, ${alpha})`);
      bloom.addColorStop(0.42, `rgba(255, 212, 108, ${alpha * 0.88})`);
      bloom.addColorStop(0.75, `rgba(110, 215, 255, ${alpha * 0.42})`);
      bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      bloom.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
      bloom.addColorStop(0.44, `rgba(220, 246, 255, ${alpha * 0.92})`);
      bloom.addColorStop(0.72, `rgba(74, 178, 255, ${alpha * 0.65})`);
      bloom.addColorStop(1, 'rgba(24, 90, 210, 0)');
    }
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, maxR, 0, Math.PI * 2);
    ctx.fill();

    // Expanding shockwave ring
    ctx.strokeStyle = ex.danger
      ? `rgba(255, 110, 110, ${alpha * 0.8})`
      : `rgba(165, 232, 255, ${alpha * 0.75})`;
    ctx.lineWidth = Math.max(1, 3.5 * (1 - p));
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, maxR * 0.92, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  _drawShip(ctx, cx, cy, angle, recoil, timeSec, scaleFactor) {
    const sc = 0.96 * Math.max(0.82, scaleFactor);
    const kick = recoil * 6.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.translate(0, kick);
    ctx.scale(sc, sc);

    // Twin flickering cyan ion thruster exhaust plumes
    const flicker = 0.85 + 0.25 * Math.sin(timeSec * 36);
    for (const nx of [-9, 9]) {
      const plumeLen = (18 + recoil * 12) * flicker;
      const pg = ctx.createLinearGradient(nx, 24, nx, 24 + plumeLen);
      pg.addColorStop(0, 'rgba(225, 252, 255, 0.95)');
      pg.addColorStop(0.45, 'rgba(72, 198, 255, 0.72)');
      pg.addColorStop(1, 'rgba(30, 110, 255, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.moveTo(nx - 3.6, 24);
      ctx.lineTo(nx + 3.6, 24);
      ctx.lineTo(nx, 24 + plumeLen);
      ctx.closePath();
      ctx.fill();
    }

    // Swept metallic delta wings
    const wingGrad = ctx.createLinearGradient(-34, 8, 34, 24);
    wingGrad.addColorStop(0, '#7c8695');
    wingGrad.addColorStop(0.5, '#d8e0eb');
    wingGrad.addColorStop(1, '#6f7989');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(-33, 21);
    ctx.lineTo(-27, 26);
    ctx.lineTo(-10, 20);
    ctx.lineTo(10, 20);
    ctx.lineTo(27, 26);
    ctx.lineTo(33, 21);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Red (port) and Green (starboard) wingtip nav accents matching Screenshot 1!
    ctx.fillStyle = '#ff6b4a';
    ctx.beginPath();
    ctx.arc(-28, 22, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38e08a';
    ctx.beginPath();
    ctx.arc(28, 22, 3.1, 0, Math.PI * 2);
    ctx.fill();

    // Central sleek silver-white tapered fuselage
    const hullGrad = ctx.createLinearGradient(-11, 0, 11, 0);
    hullGrad.addColorStop(0, '#788292');
    hullGrad.addColorStop(0.38, '#f1f5fb');
    hullGrad.addColorStop(0.62, '#d5dde8');
    hullGrad.addColorStop(1, '#677181');
    ctx.fillStyle = hullGrad;
    ctx.beginPath();
    ctx.moveTo(0, -35);
    ctx.bezierCurveTo(9, -18, 12, 4, 11, 24);
    ctx.lineTo(-11, 24);
    ctx.bezierCurveTo(-12, 4, -9, -18, 0, -35);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(22, 28, 40, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Twin engine thruster pods
    ctx.fillStyle = '#47505e';
    ctx.fillRect(-12, 20, 6, 6);
    ctx.fillRect(6, 20, 6, 6);

    // Dark glossy teardrop cockpit canopy
    const canopyGrad = ctx.createLinearGradient(-4, -18, 4, -2);
    canopyGrad.addColorStop(0, '#5a7898');
    canopyGrad.addColorStop(0.4, '#131d2d');
    canopyGrad.addColorStop(1, '#080e18');
    ctx.fillStyle = canopyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.bezierCurveTo(4.6, -15, 5, -4, 0, 2);
    ctx.bezierCurveTo(-5, -4, -4.6, -15, 0, -21);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(180, 224, 255, 0.45)';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Subtle nose muzzle flash when firing
    if (this.muzzleFlash > 0.05) {
      ctx.globalCompositeOperation = 'lighter';
      const mf = ctx.createRadialGradient(0, -36, 1, 0, -36, 18 * this.muzzleFlash);
      mf.addColorStop(0, `rgba(255, 255, 255, ${this.muzzleFlash})`);
      mf.addColorStop(0.45, `rgba(88, 238, 255, ${this.muzzleFlash * 0.85})`);
      mf.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = mf;
      ctx.beginPath();
      ctx.arc(0, -36, 18 * this.muzzleFlash, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawPopup(ctx, pop) {
    const p = pop.age / pop.duration;
    const alpha = p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.3);
    const scale = p < 0.14 ? 0.82 + (p / 0.14) * 0.28 : 1.0;

    ctx.save();
    ctx.translate(pop.x, pop.y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    ctx.font = '800 20px "Segoe UI", system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(10, 14, 24, 0.9)';
    ctx.strokeText(pop.text, 0, 0);

    ctx.fillStyle = pop.danger
      ? '#ff6b81'
      : pop.cyan
        ? '#6ff3ff'
        : '#ffd166';
    ctx.fillText(pop.text, 0, 0);
    ctx.restore();
  }
}
