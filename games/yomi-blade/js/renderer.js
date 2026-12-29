// Yomi Blade — High-Contrast Monochrome Akira Kurosawa 2D Cinema Renderer
// Pure grayscale film stock (#050505 to #f4f4f0, zero saturation): overhanging thatched eaves,
// firelit burning village silhouettes, seamless billowing fog, bamboo torii parallax,
// moonlit bridge, anatomical backlit samurai silhouettes, slanted rain, ash & 35mm film grain.

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export class YomiRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.width = 960;
    this.height = 540;
    this.dpr = 1;
    this.grainCanvas = this.buildFilmGrainTile(128);
    this.grainPattern = this.ctx ? this.ctx.createPattern(this.grainCanvas, 'repeat') : null;
    this.vignetteGrad = null;
    this.vignetteW = 0;
    this.vignetteH = 0;
    this.rainDrops = this.buildRainField(185);
    this.bgBuildings = this.buildVillageProfile();
    this.bambooStalks = this.buildBambooGrove();
  }

  buildFilmGrainTile(size) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const img = g.createImageData(size, size);
    const data = img.data;
    let seed = 421954;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < data.length; i += 4) {
      const n = rand();
      const v = n > 0.5 ? 245 : 10;
      const a = Math.floor(Math.abs(n - 0.5) * 2 * 38);
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = a;
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  buildRainField(count) {
    const drops = [];
    let s = 195407;
    const r = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < count; i++) {
      const depth = 0.4 + r() * 1.05;
      drops.push({
        x: r(),
        y: r(),
        len: (20 + r() * 38) * depth,
        speed: (0.95 + r() * 0.9) * depth,
        alpha: (0.12 + r() * 0.34) * depth,
        width: depth > 1.1 ? 1.5 : 0.9,
      });
    }
    return drops;
  }

  buildVillageProfile() {
    const items = [];
    let x = -280;
    let s = 90811;
    const r = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < 28; i++) {
      const w = 135 + r() * 135;
      const h = 105 + r() * 110;
      const burning = i % 3 === 1 || i % 4 === 2;
      const twoStory = i % 3 === 0 || i % 5 === 2;
      items.push({
        x,
        w,
        h: twoStory ? h + 46 : h,
        roofOverhang: 26 + r() * 24,
        roofPitch: 38 + r() * 22,
        burning,
        twoStory,
        windows: 1 + Math.floor(r() * 3),
        phase: r() * Math.PI * 2,
      });
      x += w + 34 + r() * 72;
    }
    return items;
  }

  buildBambooGrove() {
    const stalks = [];
    let s = 77312;
    const r = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    for (let i = 0; i < 95; i++) {
      stalks.push({
        x: -240 + i * 44 + (r() - 0.5) * 26,
        layer: i % 3,
        width: 5 + r() * 9,
        lean: -0.06 + r() * 0.12,
        phase: r() * Math.PI * 2,
        leafBias: r(),
      });
    }
    return stalks;
  }

  resize(cssWidth, cssHeight) {
    const w = Math.max(320, Math.floor(cssWidth || window.innerWidth || 960));
    const h = Math.max(240, Math.floor(cssHeight || window.innerHeight || 540));
    const gfx = typeof window !== 'undefined' ? window.GamesParkGraphics : null;
    const dpr = gfx && typeof gfx.getDpr === 'function'
      ? gfx.getDpr(2)
      : Math.min(window.devicePixelRatio || 1, 2);
    this.width = w;
    this.height = h;
    this.dpr = dpr;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.vignetteGrad = null;
  }

  computeMetrics(S) {
    const insets = window.GamesParkLandscape && typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
      ? window.GamesParkLandscape.getSafePlayInsets()
      : { top: 0, bottom: 0, left: 0, right: 0 };
    const w = this.width;
    const h = this.height;
    const portrait = w < h * 0.92;
    const shortLandscape = h < 450 && w > h;
    const baseScale = portrait
      ? clamp(Math.min(w / 535, h / 650), 0.68, 1.15)
      : clamp(h / 540, 0.72, 1.48);
    const zoom = 1 + (S.camera.zoomPulse || 0);
    const scale = baseScale * zoom;
    const groundY = portrait
      ? h * 0.66
      : insets.bottom > 0
        ? (h <= 520 ? Math.min(h * 0.65, h - insets.bottom * 1.0) : Math.min(h * 0.73, h - insets.bottom * 1.08))
        : shortLandscape
          ? h * 0.79
          : h * 0.77;
    const barH = shortLandscape || insets.bottom > 0 ? 0 : portrait ? Math.round(h * 0.025) : Math.round(h * 0.042);
    return { w, h, scale, groundY, barH, portrait, shortLandscape };
  }

  // Seamless radial-gradient mist puff with zero clipped edges
  drawSoftFogPuff(ctx, cx, cy, rx, ry, innerAlpha, midAlpha = innerAlpha * 0.42) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx / Math.max(1, ry), 1);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
    g.addColorStop(0, `rgba(244, 244, 240, ${innerAlpha})`);
    g.addColorStop(0.5, `rgba(220, 220, 214, ${midAlpha})`);
    g.addColorStop(1, 'rgba(200, 200, 195, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, ry, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  render(S) {
    const ctx = this.ctx;
    const m = this.computeMetrics(S);
    const { w, h, scale, groundY, barH } = m;
    const t = S.elapsedSec;
    const camX = S.camera.x + S.camera.shakeX;
    const camY = S.camera.shakeY;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. High-contrast monochrome sky & backlit atmospheric glow
    this.drawSkyBackdrop(ctx, S, m, camX, t);

    // 2. Far parallax world (burning village gables / bamboo peaks / moonlit mountains)
    this.drawFarLayer(ctx, S, m, camX, t);

    // 3. Midground architecture & seamless billowing pale fog
    this.drawMidLayer(ctx, S, m, camX, t);

    // 4. World-space camera transform for wet road, shrines, fighters & slash VFX
    ctx.save();
    ctx.translate(w * 0.5 + camY * 0.35, groundY + camY);
    ctx.scale(scale, scale);
    ctx.translate(-camX, 0);

    this.drawGroundPlane(ctx, S, m, camX, t);
    this.drawActGate(ctx, S, t);
    this.drawShrine(ctx, S, t);
    this.drawAfterimages(ctx, S);
    this.drawEnemies(ctx, S, t);
    this.drawPlayer(ctx, S, t);
    this.drawSlashArcs(ctx, S);
    this.drawClashRings(ctx, S);
    this.drawInkSplashes(ctx, S);
    this.drawFloatingTexts(ctx, S);

    ctx.restore();

    // 5. Drifting pale embers / ash particles
    this.drawEmbers(ctx, S, m, camX);

    // 6. Iconic foreground Kurosawa silhouettes (overhanging thatched eaves & passing timber posts)
    this.drawForegroundSilhouettes(ctx, S, m, camX, t);

    // 7. Slanted monochrome rain streaks
    this.drawRain(ctx, S, m, t);

    // 8. Dramatic Finisher Invert / Flash
    if (S.camera.invertTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'difference';
      ctx.fillStyle = '#f0f0ec';
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    } else if (S.camera.flashAlpha > 0.015) {
      ctx.fillStyle = `rgba(244, 244, 240, ${clamp(S.camera.flashAlpha, 0, 0.8)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 9. Boss Vitality Strip (Act III Moonlit Bridge)
    if (S.act.isBossAct) {
      this.drawBossBar(ctx, S, m);
    }

    // 10. 35mm Film Grain, subtle vertical film scratch & Kurosawa Vignette + Letterbox
    this.drawFilmPostProcess(ctx, m, t, barH);

    ctx.restore();
  }

  drawSkyBackdrop(ctx, S, m, camX, t) {
    const { w, h, groundY } = m;
    const actIdx = S.actIndex;

    const sky = ctx.createLinearGradient(0, 0, 0, groundY + 40);
    if (actIdx === 0) {
      sky.addColorStop(0, '#060606');
      sky.addColorStop(0.24, '#181817');
      sky.addColorStop(0.58, '#666662');
      sky.addColorStop(0.84, '#d8d8d2');
      sky.addColorStop(1, '#f4f4f0');
    } else if (actIdx === 1) {
      sky.addColorStop(0, '#0b0b0b');
      sky.addColorStop(0.32, '#2c2c2a');
      sky.addColorStop(0.7, '#9e9e98');
      sky.addColorStop(1, '#e8e8e2');
    } else {
      sky.addColorStop(0, '#040404');
      sky.addColorStop(0.42, '#131312');
      sky.addColorStop(0.76, '#383836');
      sky.addColorStop(1, '#9a9a94');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    if (actIdx === 0) {
      // Flickering backlit burning village glow behind the smoke
      const pulse = 0.88 + Math.sin(t * 5.2) * 0.08 + Math.sin(t * 11.7) * 0.04;
      const glowX = w * 0.52 - ((camX * 0.06) % 200) + 80;
      const rad = Math.max(w, h) * 0.56;
      const fireGlow = ctx.createRadialGradient(glowX, groundY * 0.74, 16, glowX, groundY * 0.74, rad);
      fireGlow.addColorStop(0, `rgba(244, 244, 240, ${0.78 * pulse})`);
      fireGlow.addColorStop(0.42, `rgba(210, 210, 204, ${0.34 * pulse})`);
      fireGlow.addColorStop(1, 'rgba(10, 10, 10, 0)');
      ctx.fillStyle = fireGlow;
      ctx.fillRect(0, 0, w, groundY + 40);
    } else if (actIdx === 2) {
      // Colossal pale monochrome full moon with soft painterly maria shading
      const moonX = w * 0.54 - (camX - 880) * 0.04;
      const moonY = groundY * 0.36;
      const moonR = Math.min(w, h) * 0.21;

      const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 3.1);
      halo.addColorStop(0, 'rgba(244, 244, 240, 0.56)');
      halo.addColorStop(0.36, 'rgba(200, 200, 194, 0.2)');
      halo.addColorStop(1, 'rgba(5, 5, 5, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, groundY + 80);

      ctx.save();
      ctx.beginPath();
      ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
      ctx.clip();

      const mg = ctx.createRadialGradient(moonX - moonR * 0.18, moonY - moonR * 0.18, moonR * 0.1, moonX, moonY, moonR);
      mg.addColorStop(0, '#f8f8f4');
      mg.addColorStop(0.75, '#e8e8e2');
      mg.addColorStop(1, '#c6c6c0');
      ctx.fillStyle = mg;
      ctx.fillRect(moonX - moonR, moonY - moonR, moonR * 2, moonR * 2);

      // Soft blended lunar maria shadows (no hard circles)
      const maria = [
        { dx: -0.24, dy: -0.14, r: 0.42, a: 0.18 },
        { dx: 0.28, dy: 0.16, r: 0.38, a: 0.16 },
        { dx: 0.08, dy: -0.34, r: 0.28, a: 0.14 },
        { dx: -0.1, dy: 0.32, r: 0.3, a: 0.12 },
      ];
      for (const cr of maria) {
        const cx = moonX + moonR * cr.dx;
        const cy = moonY + moonR * cr.dy;
        const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, moonR * cr.r);
        cg.addColorStop(0, `rgba(110, 110, 106, ${cr.a})`);
        cg.addColorStop(1, 'rgba(110, 110, 106, 0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(cx, cy, moonR * cr.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawFarLayer(ctx, S, m, camX, t) {
    const { w, groundY, scale } = m;
    const actIdx = S.actIndex;

    // Distant sumi-e mountain ridge silhouette
    ctx.save();
    ctx.fillStyle = actIdx === 2 ? '#111110' : '#2c2c2a';
    ctx.beginPath();
    ctx.moveTo(0, groundY + 10);
    const step = 64;
    const shift = camX * 0.12;
    for (let sx = -step; sx <= w + step; sx += step) {
      const wx = sx + shift;
      const ridge =
        Math.sin(wx * 0.0042) * 58 +
        Math.cos(wx * 0.0095) * 32 +
        Math.sin(wx * 0.021) * 14;
      ctx.lineTo(sx, groundY - (actIdx === 2 ? 115 : 160) * scale + ridge * scale);
    }
    ctx.lineTo(w, groundY + 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (actIdx === 0) {
      // Distant silhouetted Torii gate rising in the burning mist
      const toriiShift = camX * 0.24;
      for (let gx = 100; gx < 1800; gx += 760) {
        const tx = (gx - toriiShift) * scale + w * 0.5;
        if (tx < -220 || tx > w + 220) continue;
        this.drawToriiSilhouette(ctx, tx, groundY, 215 * scale, 'rgba(28, 28, 26, 0.72)');
      }

      // Burning Village traditional Japanese gabled silhouettes & soft billowing smoke plumes
      const pShift = camX * 0.34;
      for (const b of this.bgBuildings) {
        const bx = (b.x - pShift) * scale + w * 0.5;
        const bw = b.w * scale;
        const bh = b.h * scale;
        if (bx + bw < -140 || bx > w + 140) continue;

        if (b.burning) {
          // Soft organic billowing smoke plumes (radial gradients, zero hard circles!)
          for (let k = 0; k < 5; k++) {
            const lift = ((t * 24 + k * 38 + b.phase * 22) % 185) * scale;
            const drift = Math.sin(t * 1.3 + b.phase + k) * 28 * scale - lift * 0.36;
            const sr = (34 + lift * 0.44) * (0.85 + (k % 2) * 0.24);
            const alpha = clamp(0.32 * (1 - lift / (195 * scale)), 0, 0.34);
            this.drawSoftFogPuff(ctx, bx + bw * 0.5 + drift, groundY - bh * 0.84 - lift, sr * 1.15, sr, alpha);
          }

          // Flickering backlit monochrome flame glow behind burning roof
          const fPulse = 0.82 + Math.sin(t * 9.5 + b.phase) * 0.18;
          this.drawSoftFogPuff(ctx, bx + bw * 0.5, groundY - bh * 0.82, 82 * scale, 68 * scale, 0.54 * fPulse);

          // Silhouetted flickering white flame tongues licking over the ridge
          ctx.save();
          ctx.fillStyle = `rgba(244, 244, 240, ${0.58 * fPulse})`;
          for (let fi = 0; fi < 3; fi++) {
            const fx = bx + bw * (0.28 + fi * 0.22);
            const fh = (22 + Math.sin(t * 12 + fi * 2.1 + b.phase) * 10) * scale;
            const sway = Math.cos(t * 8 + fi) * 7 * scale;
            ctx.beginPath();
            ctx.moveTo(fx - 10 * scale, groundY - bh + 2);
            ctx.quadraticCurveTo(fx - 4 * scale + sway, groundY - bh - fh * 0.6, fx + sway, groundY - bh - fh);
            ctx.quadraticCurveTo(fx + 6 * scale + sway, groundY - bh - fh * 0.5, fx + 10 * scale, groundY - bh + 2);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        // Japanese machiya timber silhouette
        ctx.fillStyle = '#171716';
        ctx.fillRect(bx, groundY - bh, bw, bh + 8);

        // Timber frame posts & lower eaves awning for two-story buildings
        if (b.twoStory) {
          const midY = groundY - bh * 0.52;
          ctx.beginPath();
          ctx.moveTo(bx - 16 * scale, midY + 8 * scale);
          ctx.lineTo(bx + bw + 16 * scale, midY + 8 * scale);
          ctx.lineTo(bx + bw + 8 * scale, midY - 6 * scale);
          ctx.lineTo(bx - 8 * scale, midY - 6 * scale);
          ctx.closePath();
          ctx.fill();
        }

        // Upturned curved Japanese irimoya tile roof silhouette
        const ov = b.roofOverhang * scale;
        const rp = b.roofPitch * scale;
        ctx.beginPath();
        ctx.moveTo(bx - ov, groundY - bh + 2);
        ctx.quadraticCurveTo(bx - ov * 0.2, groundY - bh - rp * 0.22, bx + bw * 0.24, groundY - bh - rp);
        ctx.lineTo(bx + bw * 0.76, groundY - bh - rp);
        ctx.quadraticCurveTo(bx + bw + ov * 0.2, groundY - bh - rp * 0.22, bx + bw + ov, groundY - bh + 2);
        ctx.lineTo(bx + bw + ov * 0.7, groundY - bh + 8 * scale);
        ctx.lineTo(bx - ov * 0.7, groundY - bh + 8 * scale);
        ctx.closePath();
        ctx.fill();

        // Subtle roof ridge bar
        ctx.fillStyle = '#252523';
        ctx.fillRect(bx + bw * 0.22, groundY - bh - rp - 4 * scale, bw * 0.56, 4 * scale);

        // Soft glowing shoji paper window panes with wooden muntin bars
        const winW = 16 * scale;
        const winH = 24 * scale;
        for (let wi = 0; wi < b.windows; wi++) {
          const wx = bx + bw * ((wi + 1) / (b.windows + 1)) - winW * 0.5;
          const wy = groundY - bh * 0.44;
          ctx.fillStyle = b.burning ? 'rgba(244, 244, 240, 0.78)' : 'rgba(218, 218, 212, 0.28)';
          ctx.fillRect(wx, wy, winW, winH);
          ctx.fillStyle = '#171716';
          ctx.fillRect(wx + winW * 0.5 - 0.8, wy, 1.6, winH);
          ctx.fillRect(wx, wy + winH * 0.5 - 0.8, winW, 1.6);
        }
      }
    } else if (actIdx === 1) {
      this.drawBambooLayer(ctx, m, camX, t, 0, 0.28, '#262624', 0.58);
      this.drawBambooLayer(ctx, m, camX, t, 1, 0.48, '#171716', 0.82);
    } else {
      // Moonlit river reflection beneath bridge
      const waterTop = groundY + 2;
      const wg = ctx.createLinearGradient(0, waterTop, 0, m.h);
      wg.addColorStop(0, '#1e1e1c');
      wg.addColorStop(0.35, '#0c0c0b');
      wg.addColorStop(1, '#040404');
      ctx.fillStyle = wg;
      ctx.fillRect(0, waterTop, w, m.h - waterTop);

      const moonX = w * 0.54 - (camX - 880) * 0.04;
      ctx.fillStyle = 'rgba(244, 244, 240, 0.24)';
      for (let i = 0; i < 16; i++) {
        const ry = waterTop + 8 + i * 11;
        const rw = (98 - i * 4 + Math.sin(t * 2.6 + i * 1.1) * 18) * scale;
        const rx = moonX - rw * 0.5 + Math.cos(t * 1.7 + i) * 9;
        ctx.fillRect(rx, ry, Math.max(12, rw), 2.2);
      }
    }
  }

  drawBambooLayer(ctx, m, camX, t, targetLayer, parallax, color, alpha) {
    const { w, groundY, scale } = m;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    for (const st of this.bambooStalks) {
      if (st.layer !== targetLayer) continue;
      const sx = (st.x - camX * parallax) * scale + w * 0.5;
      if (sx < -80 || sx > w + 80) continue;
      const sway = Math.sin(t * 1.6 + st.phase) * (8 + targetLayer * 5) * scale;
      const topX = sx + st.lean * 220 * scale + sway;
      const topY = -40;
      ctx.lineWidth = st.width * scale;
      ctx.beginPath();
      ctx.moveTo(sx, groundY + 16);
      ctx.quadraticCurveTo(sx + sway * 0.45, groundY * 0.45, topX, topY);
      ctx.stroke();

      for (let j = 1; j <= 5; j++) {
        const frac = j / 6;
        const jx = sx + (topX - sx) * frac;
        const jy = groundY - (groundY + 20) * frac;
        if (j >= 2 && (j + Math.floor(st.leafBias * 10)) % 2 === 0) {
          const dir = st.leafBias > 0.5 ? 1 : -1;
          ctx.beginPath();
          ctx.moveTo(jx, jy);
          ctx.quadraticCurveTo(jx + dir * 24 * scale, jy - 8 * scale, jx + dir * 42 * scale, jy + 8 * scale);
          ctx.quadraticCurveTo(jx + dir * 18 * scale, jy + 4 * scale, jx, jy);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  drawMidLayer(ctx, S, m, camX, t) {
    const { w, groundY, scale } = m;
    const actIdx = S.actIndex;

    if (actIdx === 0) {
      // Midground weathered wooden village fences, leaning banners & torii posts
      const pShift = camX * 0.56;
      ctx.fillStyle = '#111110';
      for (let gx = -120; gx < 2200; gx += 320) {
        const sx = (gx - pShift) * scale + w * 0.5;
        if (sx < -160 || sx > w + 160) continue;
        ctx.fillRect(sx, groundY - 56 * scale, 10 * scale, 58 * scale);
        ctx.fillRect(sx + 80 * scale, groundY - 52 * scale, 9 * scale, 54 * scale);
        ctx.fillRect(sx - 10 * scale, groundY - 40 * scale, 112 * scale, 7 * scale);
        ctx.fillRect(sx - 10 * scale, groundY - 22 * scale, 112 * scale, 6 * scale);
      }
    } else if (actIdx === 1) {
      const pShift = camX * 0.58;
      for (let gx = 40; gx < 2100; gx += 460) {
        const sx = (gx - pShift) * scale + w * 0.5;
        if (sx < -220 || sx > w + 220) continue;
        this.drawToriiSilhouette(ctx, sx, groundY, 205 * scale, '#101010');
      }
    } else {
      const pShift = camX * 0.72;
      ctx.fillStyle = '#101010';
      ctx.fillRect(0, groundY - 58 * scale, w, 6 * scale);
      ctx.fillRect(0, groundY - 30 * scale, w, 5 * scale);
      for (let gx = -120; gx < 2100; gx += 180) {
        const sx = (gx - pShift) * scale + w * 0.5;
        if (sx < -100 || sx > w + 100) continue;
        ctx.fillStyle = '#101010';
        ctx.fillRect(sx - 6 * scale, groundY - 76 * scale, 12 * scale, 78 * scale);
        ctx.fillRect(sx - 10 * scale, groundY - 82 * scale, 20 * scale, 9 * scale);
        if (Math.abs(Math.round(gx / 180)) % 2 === 0) {
          const sway = Math.sin(t * 2.1 + gx * 0.01) * 5 * scale;
          const lx = sx + sway;
          const ly = groundY - 94 * scale;
          this.drawSoftFogPuff(ctx, lx, ly, 46 * scale, 46 * scale, 0.58, 0.16);
          ctx.fillStyle = '#f0f0ec';
          ctx.fillRect(lx - 5 * scale, ly - 8 * scale, 10 * scale, 15 * scale);
        }
      }
    }

    // Seamless billowing luminous pale mist banks rolling behind the fighters!
    const fogAlpha = S.act.fogOpacity || 0.42;
    for (let i = 0; i < 6; i++) {
      const fx = ((i * 290 - t * (16 + i * 3) - camX * 0.24) % (w + 520) + (w + 520)) % (w + 520) - 260;
      const fy = groundY - (34 + (i % 3) * 32) * scale;
      const rx = (210 + (i % 3) * 70) * scale;
      const ry = (64 + (i % 2) * 26) * scale;
      this.drawSoftFogPuff(ctx, fx, fy, rx, ry, fogAlpha * 0.58, fogAlpha * 0.24);
    }
  }

  drawToriiSilhouette(ctx, cx, groundY, h, color) {
    const colW = h * 0.085;
    const span = h * 0.66;
    ctx.save();
    ctx.fillStyle = color;
    ctx.fillRect(cx - span * 0.5 - colW * 0.5, groundY - h * 0.86, colW, h * 0.88);
    ctx.fillRect(cx + span * 0.5 - colW * 0.5, groundY - h * 0.86, colW, h * 0.88);
    ctx.fillRect(cx - span * 0.64, groundY - h * 0.72, span * 1.28, h * 0.065);
    ctx.beginPath();
    ctx.moveTo(cx - span * 0.78, groundY - h * 0.94);
    ctx.quadraticCurveTo(cx, groundY - h * 0.82, cx + span * 0.78, groundY - h * 0.94);
    ctx.lineTo(cx + span * 0.74, groundY - h * 0.84);
    ctx.quadraticCurveTo(cx, groundY - h * 0.74, cx - span * 0.74, groundY - h * 0.84);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(cx - colW * 0.55, groundY - h * 0.82, colW * 1.1, h * 0.13);
    ctx.restore();
  }

  drawGroundPlane(ctx, S, m, camX, t) {
    const spanL = camX - (m.w / m.scale) * 0.75;
    const spanR = camX + (m.w / m.scale) * 0.75;
    const groundDepth = Math.max(620, (m.h - m.groundY) / m.scale + 180);

    // Deep ink ground body guaranteed to reach bottom edge on tall mobile portraits
    const g = ctx.createLinearGradient(0, 0, 0, Math.min(260, groundDepth));
    g.addColorStop(0, S.actIndex === 2 ? '#161615' : '#131312');
    g.addColorStop(0.2, '#090909');
    g.addColorStop(1, '#040404');
    ctx.fillStyle = g;
    ctx.fillRect(spanL, 0, spanR - spanL, groundDepth);

    // Wet rain-slicked specular horizon sheen along road / bridge deck
    ctx.fillStyle = 'rgba(235, 235, 230, 0.34)';
    ctx.fillRect(spanL, 0, spanR - spanL, 2.5);

    // Soft wet road reflections under hero & living enemies
    ctx.save();
    ctx.fillStyle = 'rgba(235, 235, 230, 0.075)';
    ctx.beginPath();
    ctx.ellipse(S.player.x, 18, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const e of S.enemies) {
      if (e.state === 'dead') continue;
      ctx.beginPath();
      ctx.ellipse(e.x, 18, 20, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Wet puddles, planks & raindrop splash crowns
    const startTile = Math.floor(spanL / 64) * 64;
    for (let x = startTile; x < spanR; x += 64) {
      if (S.actIndex === 2) {
        ctx.fillStyle = 'rgba(240, 240, 236, 0.14)';
        ctx.fillRect(x, 2, 2, 26);
        ctx.fillStyle = 'rgba(240, 240, 236, 0.09)';
        ctx.fillRect(x + 6, 12, 50, 2);
      } else {
        const hash = Math.abs(Math.sin(x * 0.043));
        if (hash > 0.42) {
          ctx.fillStyle = `rgba(232, 232, 226, ${0.09 + hash * 0.12})`;
          ctx.fillRect(x + 8, 5 + (hash * 14), 26 + hash * 28, 2);
        }
      }
      const splashPhase = (((t * 3.4 + x * 0.07) % 1) + 1) % 1;
      if (splashPhase < 0.35) {
        const sr = 2 + splashPhase * 16;
        ctx.strokeStyle = `rgba(244, 244, 240, ${(0.35 - splashPhase) * 0.9})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(x + 28, 6 + (Math.abs(x * 13) % 12), sr, sr * 0.25, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  drawActGate(ctx, S, t) {
    if (S.act.isBossAct) return;
    const gx = S.act.gateX;
    this.drawToriiSilhouette(ctx, gx, 4, 235, '#070707');

    const alive = S.enemies.filter((e) => e.state !== 'dead').length;
    if (alive === 0) {
      const pulse = 0.55 + Math.sin(t * 5) * 0.35;
      ctx.save();
      ctx.strokeStyle = `rgba(244, 244, 240, ${pulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(gx, -88, 28 + Math.sin(t * 4) * 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(244, 244, 240, ${0.7 + pulse * 0.3})`;
      ctx.font = '700 13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('ONWARD ▶', gx, -130);
      ctx.restore();
    }
  }

  drawShrine(ctx, S, t) {
    const sh = S.shrine;
    if (!sh) return;
    const x = sh.x;
    const lit = sh.used;
    const flicker = 0.85 + Math.sin(t * 7.4) * 0.15;

    ctx.save();
    const radius = lit ? 110 : 68;
    const g = ctx.createRadialGradient(x, -76, 4, x, -76, radius);
    g.addColorStop(0, `rgba(248, 248, 244, ${(lit ? 0.8 : 0.44) * flicker})`);
    g.addColorStop(0.5, `rgba(218, 218, 212, ${(lit ? 0.26 : 0.12) * flicker})`);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, -76, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#090909';
    ctx.fillRect(x - 24, -14, 48, 16);
    ctx.fillRect(x - 6, -64, 12, 52);
    ctx.fillRect(x - 19, -92, 38, 30);

    ctx.fillStyle = lit ? '#ffffff' : '#d6d6d0';
    ctx.fillRect(x - 12, -86, 24, 18);
    ctx.fillStyle = '#181818';
    ctx.fillRect(x - 1, -86, 2, 18);
    ctx.fillRect(x - 12, -78, 24, 2);

    ctx.fillStyle = '#070707';
    ctx.beginPath();
    ctx.moveTo(x - 38, -90);
    ctx.quadraticCurveTo(x, -120, x + 38, -90);
    ctx.lineTo(x + 31, -86);
    ctx.quadraticCurveTo(x, -108, x - 31, -86);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 244, 240, 0.48)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Swaying shide paper charms
    ctx.fillStyle = '#ecece6';
    for (const dx of [-16, 16]) {
      const sw = Math.sin(t * 3.8 + dx) * 3;
      ctx.beginPath();
      ctx.moveTo(x + dx, -88);
      ctx.lineTo(x + dx + 3 + sw, -76);
      ctx.lineTo(x + dx - 2 + sw, -68);
      ctx.lineTo(x + dx - 4, -80);
      ctx.closePath();
      ctx.fill();
    }

    if (sh.ringTimer > 0) {
      const p = 1 - sh.ringTimer / 1.4;
      ctx.strokeStyle = `rgba(244, 244, 240, ${(1 - p) * 0.9})`;
      ctx.lineWidth = 3 * (1 - p);
      ctx.beginPath();
      ctx.arc(x, -76, 18 + p * 125, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawAfterimages(ctx, S) {
    for (const ai of S.effects.afterimages) {
      const frac = clamp(ai.life / ai.maxLife, 0, 1);
      ctx.save();
      ctx.translate(ai.x, 0);
      ctx.scale(ai.dir, 1);
      ctx.globalAlpha = ai.alpha * frac;
      ctx.fillStyle = '#e8e8e2';
      if (ai.pose === 'roll') {
        ctx.beginPath();
        ctx.ellipse(0, -32, 24, 18, 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(-26, -86);
        ctx.quadraticCurveTo(4, -100, 26, -82);
        ctx.lineTo(24, -44);
        ctx.lineTo(14, 0);
        ctx.lineTo(-18, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawPlayer(ctx, S, t) {
    const p = S.player;
    ctx.save();
    ctx.translate(p.x, 0);

    if (typeof window !== 'undefined' && window.GamesParkGraphics && typeof window.GamesParkGraphics.drawContactShadow === 'function') {
      window.GamesParkGraphics.drawContactShadow(ctx, 0, 2, 30, 6, 0.72);
    } else {
      ctx.fillStyle = 'rgba(4, 4, 4, 0.72)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 30, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.scale(p.dir, 1);

    const flash = p.hurtFlash > 0 && Math.floor(t * 28) % 2 === 0;
    const bodyFill = flash ? '#f4f4f0' : '#050505';
    const cloakShade = flash ? '#deded8' : '#161615';
    const rimLight = flash ? '#050505' : 'rgba(244, 244, 240, 0.82)';

    if (p.state === 'dead') {
      const fall = clamp(p.stateTimer * 2.2, 0, 1);
      ctx.translate(-12 * fall, -8 * (1 - fall));
      ctx.rotate(-fall * 1.48);
    } else if (p.state === 'roll') {
      const spin = (p.stateTimer / p.stateDuration) * Math.PI * 2;
      ctx.translate(0, -28);
      ctx.rotate(spin);
      ctx.fillStyle = bodyFill;
      ctx.beginPath();
      ctx.ellipse(0, 0, 24, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f4f4f0';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 25, -0.8, 0.9);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const breathe = Math.sin(t * 3.1) * 2.0;
    const stride = p.state === 'walk' ? Math.sin(p.walkCycle) * 15 : 0;
    const lean =
      p.state === 'walk' ? 0.11 :
      p.state === 'finisher' ? 0.34 :
      p.state === 'light3' ? 0.22 :
      p.state === 'heavy' ? (p.stateTimer < 0.2 ? -0.16 : 0.26) :
      p.state === 'hurt' || p.state === 'guardBreak' ? -0.22 : 0.05;

    ctx.rotate(lean);

    // Billowing haori cloak & trailing wind-whipped obi sash
    const wave1 = Math.sin(p.scarfPhase) * 9;
    const wave2 = Math.cos(p.scarfPhase * 1.25) * 12;
    ctx.fillStyle = '#090909';
    ctx.beginPath();
    ctx.moveTo(-10, -70 + breathe);
    ctx.quadraticCurveTo(-30, -56 + wave1 * 0.6, -48, -22 + wave2 * 0.4);
    ctx.quadraticCurveTo(-28, -24 + wave1 * 0.3, -12, -36 + breathe);
    ctx.closePath();
    ctx.fill();
    // Soft backlit edge along fluttering cloak
    ctx.strokeStyle = 'rgba(232, 232, 226, 0.42)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-12, -70 + breathe);
    ctx.quadraticCurveTo(-30, -56 + wave1 * 0.6, -48, -22 + wave2 * 0.4);
    ctx.stroke();

    // Sculpted wide pleated hakama trousers & legs (back leg)
    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    ctx.moveTo(-8, -44);
    ctx.quadraticCurveTo(-18 - stride * 0.5, -24, -17 - stride * 0.85, -4);
    ctx.lineTo(-10 - stride * 0.85, 0);
    ctx.lineTo(-2 - stride * 0.7, 0);
    ctx.quadraticCurveTo(-1 - stride * 0.3, -20, 3, -38);
    ctx.closePath();
    ctx.fill();

    // Front pleated hakama leg with subtle ankle wrap & straw sandal
    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    ctx.moveTo(-3, -44);
    ctx.quadraticCurveTo(10 + stride * 0.45, -26, 17 + stride, -5);
    ctx.lineTo(13 + stride, 0);
    ctx.lineTo(3 + stride, 0);
    ctx.quadraticCurveTo(-2 + stride * 0.3, -20, -10, -36);
    ctx.closePath();
    ctx.fill();
    // Subtle fold highlight on front hakama
    ctx.strokeStyle = 'rgba(210, 210, 204, 0.35)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(4, -40);
    ctx.quadraticCurveTo(11 + stride * 0.5, -22, 13 + stride, -6);
    ctx.stroke();

    // Draped haori kimono torso & curved samurai shoulders
    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    ctx.moveTo(-16, -74 + breathe);
    ctx.quadraticCurveTo(-2, -82 + breathe, 14, -75 + breathe);
    ctx.quadraticCurveTo(22, -62 + breathe, 17, -42 + breathe * 0.5);
    ctx.lineTo(13, -38 + breathe * 0.5);
    ctx.lineTo(-15, -36 + breathe * 0.5);
    ctx.quadraticCurveTo(-23, -54 + breathe, -16, -74 + breathe);
    ctx.closePath();
    ctx.fill();

    // Internal charcoal haori sleeve crease
    ctx.fillStyle = cloakShade;
    ctx.beginPath();
    ctx.moveTo(-12, -70 + breathe);
    ctx.quadraticCurveTo(0, -64 + breathe, 9, -46 + breathe * 0.5);
    ctx.lineTo(-11, -44 + breathe * 0.5);
    ctx.closePath();
    ctx.fill();

    // Backlit shoulder rim light
    ctx.strokeStyle = rimLight;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-16, -73 + breathe);
    ctx.quadraticCurveTo(-2, -82 + breathe, 14, -74 + breathe);
    ctx.stroke();

    // White obi waist sash & knot
    ctx.fillStyle = '#dadad4';
    ctx.beginPath();
    ctx.moveTo(-13, -47 + breathe * 0.5);
    ctx.quadraticCurveTo(0, -45 + breathe * 0.5, 13, -48 + breathe * 0.5);
    ctx.lineTo(12, -42 + breathe * 0.5);
    ctx.quadraticCurveTo(0, -40 + breathe * 0.5, -12, -42 + breathe * 0.5);
    ctx.closePath();
    ctx.fill();

    // Curved saya (scabbard) angled across hip with silver end-cap (kojiri)
    ctx.strokeStyle = '#181818';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(-36, -34 + breathe * 0.4);
    ctx.quadraticCurveTo(-12, -41 + breathe * 0.4, 12, -48 + breathe * 0.4);
    ctx.stroke();
    ctx.strokeStyle = '#d4d4ce';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-36, -35 + breathe * 0.4);
    ctx.quadraticCurveTo(-12, -42 + breathe * 0.4, 12, -49 + breathe * 0.4);
    ctx.stroke();

    // Shadowed head & chin beneath kasa
    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    ctx.arc(0, -83 + breathe, 8, 0, Math.PI * 2);
    ctx.fill();

    // Iconic wide woven KASA (conical straw hat) — sculpted Trek to Yomi silhouette!
    ctx.save();
    ctx.translate(1, -89 + breathe);
    ctx.fillStyle = bodyFill;
    ctx.beginPath();
    ctx.moveTo(-40, 5);
    ctx.quadraticCurveTo(-12, -16, 0, -23);
    ctx.quadraticCurveTo(12, -16, 40, 5);
    ctx.quadraticCurveTo(0, 12, -40, 5);
    ctx.closePath();
    ctx.fill();
    // Stark luminous backlit straw hat crown rim
    ctx.strokeStyle = '#f4f4f0';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-39, 4);
    ctx.quadraticCurveTo(-12, -16, 0, -23);
    ctx.quadraticCurveTo(12, -16, 39, 4);
    ctx.stroke();
    // Fine radial straw weave ribs
    ctx.strokeStyle = 'rgba(220, 220, 214, 0.28)';
    ctx.lineWidth = 1;
    for (const rx of [-24, -12, 12, 24]) {
      ctx.beginPath();
      ctx.moveTo(0, -20);
      ctx.lineTo(rx, 4);
      ctx.stroke();
    }
    ctx.restore();

    // Arms & gleaming curved silver-white katana
    this.drawSamuraiKatana(ctx, p, breathe, bodyFill);

    ctx.restore();
  }

  drawSamuraiKatana(ctx, p, breathe, bodyFill) {
    let hx = 17;
    let hy = -58 + breathe;
    let angle = -0.34;
    let bladeLen = 68;

    if (p.state === 'walk') {
      angle = -0.22 + Math.sin(p.walkCycle) * 0.08;
    } else if (p.state === 'parry') {
      hx = 21;
      hy = -66 + breathe;
      angle = -1.24;
    } else if (p.state === 'guard') {
      hx = 19;
      hy = -63 + breathe;
      angle = -1.06;
    } else if (p.state === 'light1') {
      const f = clamp(p.stateTimer / p.stateDuration, 0, 1);
      angle = -1.8 + f * 2.55;
      hx = 19 + f * 9;
      hy = -62;
    } else if (p.state === 'light2') {
      const f = clamp(p.stateTimer / p.stateDuration, 0, 1);
      angle = 0.85 - f * 2.7;
      hx = 19 + f * 8;
      hy = -64;
    } else if (p.state === 'light3') {
      const f = clamp(p.stateTimer / p.stateDuration, 0, 1);
      angle = -2.1 + f * 2.95;
      hx = 23;
      hy = -60;
      bladeLen = 74;
    } else if (p.state === 'heavy') {
      if (p.stateTimer < 0.2) {
        hx = 4;
        hy = -92;
        angle = -2.35;
      } else {
        const f = clamp((p.stateTimer - 0.2) / (p.stateDuration - 0.2), 0, 1);
        hx = 22;
        hy = -58 + f * 12;
        angle = -1.2 + f * 1.85;
        bladeLen = 76;
      }
    } else if (p.state === 'finisher') {
      hx = 22;
      hy = -60;
      angle = 0.06;
      bladeLen = 86;
    }

    // Draped kimono forearm reaching to grip katana hilt
    ctx.strokeStyle = bodyFill;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -68 + breathe);
    ctx.lineTo(hx - 4, hy + 2);
    ctx.stroke();

    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(angle);

    // Hilt (tsuka) & guard (tsuba)
    ctx.strokeStyle = '#181818';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(2, 0);
    ctx.stroke();
    ctx.strokeStyle = '#f4f4f0';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(2, -6);
    ctx.lineTo(2, 6);
    ctx.stroke();

    // Gleaming curved monochrome katana blade
    ctx.fillStyle = '#f4f4f0';
    ctx.beginPath();
    ctx.moveTo(3, -2.1);
    ctx.quadraticCurveTo(bladeLen * 0.6, -4.6, bladeLen, -1.2);
    ctx.lineTo(bladeLen - 4, 2.0);
    ctx.quadraticCurveTo(bladeLen * 0.55, 0.1, 3, 1.8);
    ctx.closePath();
    ctx.fill();

    if (p.state === 'parry') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(bladeLen, -2);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawEnemies(ctx, S, t) {
    for (const e of S.enemies) {
      if (e.state === 'dead' && e.deathTimer > 2.6) continue;
      this.drawSingleEnemy(ctx, e, t);
    }
  }

  drawSingleEnemy(ctx, e, t) {
    ctx.save();
    ctx.translate(e.x, 0);

    const alpha = e.state === 'dead' ? clamp(1 - (e.deathTimer - 1.4) / 1.2, 0, 1) : 1;
    ctx.globalAlpha = alpha;

    if (typeof window !== 'undefined' && window.GamesParkGraphics && typeof window.GamesParkGraphics.drawContactShadow === 'function') {
      window.GamesParkGraphics.drawContactShadow(ctx, 0, 2, e.isBoss ? 34 : 26, 6, 0.68);
    } else {
      ctx.fillStyle = 'rgba(4, 4, 4, 0.68)';
      ctx.beginPath();
      ctx.ellipse(0, 2, e.isBoss ? 34 : 26, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.scale(e.dir, 1);

    if (e.state === 'dead') {
      const fall = clamp(e.deathTimer * 3.1, 0, 1);
      ctx.translate(-14 * fall, -6 * (1 - fall));
      ctx.rotate(-fall * 1.52);
    }

    const size = e.isBoss ? 1.16 : e.type === 'captain' ? 1.08 : 1.0;
    ctx.scale(size, size);

    const flash = e.hurtFlash > 0;
    const fill = flash ? '#f4f4f0' : '#070707';
    const rim = flash ? '#060606' : (e.isBoss ? 'rgba(244, 244, 240, 0.88)' : 'rgba(220, 220, 214, 0.68)');
    const breathe = Math.sin(t * 3.4 + e.id) * 2;
    const stride = (e.state === 'approach' || Math.abs(e.vx) > 20) ? Math.sin(e.walkCycle) * 13 : 0;
    const reel = e.state === 'staggered' ? -0.26 + Math.sin(t * 16) * 0.05 : e.state === 'hurt' ? -0.2 : 0.06;

    ctx.rotate(reel);

    // Boss billowing cloak
    if (e.isBoss) {
      const wv = Math.sin(t * 6.5) * 12;
      ctx.fillStyle = '#090909';
      ctx.beginPath();
      ctx.moveTo(-12, -74);
      ctx.quadraticCurveTo(-44, -64 + wv, -72, -36 - wv * 0.4);
      ctx.quadraticCurveTo(-40, -28, -14, -44);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(244, 244, 240, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-12, -74);
      ctx.quadraticCurveTo(-44, -64 + wv, -72, -36 - wv * 0.4);
      ctx.stroke();
    }

    // Organic samurai/bandit legs & hakama
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-7, -42);
    ctx.quadraticCurveTo(-16 - stride * 0.5, -22, -15 - stride * 0.75, -3);
    ctx.lineTo(-9 - stride * 0.75, 0);
    ctx.lineTo(-2 - stride * 0.65, 0);
    ctx.quadraticCurveTo(0, -20, 3, -36);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-2, -42);
    ctx.quadraticCurveTo(9 + stride * 0.45, -22, 15 + stride * 0.85, -4);
    ctx.lineTo(11 + stride * 0.85, 0);
    ctx.lineTo(2 + stride * 0.7, 0);
    ctx.quadraticCurveTo(-3, -20, -8, -34);
    ctx.closePath();
    ctx.fill();

    // Sculpted curved kimono / armor torso
    ctx.beginPath();
    ctx.moveTo(-16, -73 + breathe);
    ctx.quadraticCurveTo(0, -81 + breathe, 15, -73 + breathe);
    ctx.quadraticCurveTo(21, -56 + breathe, 16, -38 + breathe * 0.5);
    ctx.lineTo(-16, -36 + breathe * 0.5);
    ctx.quadraticCurveTo(-21, -54 + breathe, -16, -73 + breathe);
    ctx.closePath();
    ctx.fill();

    // Backlit rim light across upper shoulders & back
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-16, -72 + breathe);
    ctx.quadraticCurveTo(0, -81 + breathe, 15, -72 + breathe);
    ctx.stroke();

    // Waist sash
    ctx.fillStyle = 'rgba(216, 216, 210, 0.65)';
    ctx.fillRect(-13, -46 + breathe * 0.5, 26, 4);

    // Armored shoulder pauldrons (sode) for Captain & Boss
    if (e.type === 'captain' || e.isBoss) {
      ctx.fillStyle = '#111110';
      ctx.strokeStyle = rim;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-21, -76 + breathe);
      ctx.lineTo(-9, -78 + breathe);
      ctx.lineTo(-10, -58 + breathe);
      ctx.lineTo(-23, -60 + breathe);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(9, -78 + breathe);
      ctx.lineTo(21, -76 + breathe);
      ctx.lineTo(23, -60 + breathe);
      ctx.lineTo(10, -58 + breathe);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Head & distinct feudal headgear
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, -84 + breathe, 8.5, 0, Math.PI * 2);
    ctx.fill();

    if (e.type === 'bandit') {
      // Ragged bandit topknot + hachimaki headband streaming in storm wind
      ctx.beginPath();
      ctx.ellipse(-6, -91 + breathe, 4.5, 3, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ecece6';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-9, -86 + breathe);
      ctx.lineTo(9, -86 + breathe);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-9, -86 + breathe);
      ctx.quadraticCurveTo(-22, -82 + Math.sin(t * 7 + e.id) * 5, -34, -74);
      ctx.stroke();
    } else if (e.type === 'spearman') {
      ctx.beginPath();
      ctx.moveTo(-26, -88 + breathe);
      ctx.quadraticCurveTo(0, -110 + breathe, 26, -88 + breathe);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e6e6e0';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else if (e.type === 'captain') {
      ctx.beginPath();
      ctx.arc(0, -88 + breathe, 12, Math.PI, 0);
      ctx.lineTo(16, -79 + breathe);
      ctx.lineTo(-16, -79 + breathe);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f4f4f0';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(4, -95 + breathe);
      ctx.lineTo(15, -113 + breathe);
      ctx.moveTo(2, -95 + breathe);
      ctx.lineTo(-7, -113 + breathe);
      ctx.stroke();
    } else if (e.isBoss) {
      ctx.beginPath();
      ctx.moveTo(-42, -86 + breathe);
      ctx.quadraticCurveTo(0, -115 + breathe, 42, -86 + breathe);
      ctx.quadraticCurveTo(0, -79 + breathe, -42, -86 + breathe);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-41, -87 + breathe);
      ctx.quadraticCurveTo(0, -114 + breathe, 41, -87 + breathe);
      ctx.stroke();
    }

    // Arm & weapon
    this.drawEnemyWeapon(ctx, e, breathe, t, fill);

    ctx.restore();

    // Unmistakable PARRYABLE WHITE BLADE GLINT Telegraph during windup / iaiCharge!
    if (e.state === 'windup' || e.state === 'iaiCharge') {
      const frac = clamp(e.stateTimer / Math.max(0.05, e.stateDuration), 0, 1);
      const glintX = e.dir * (e.state === 'iaiCharge' ? 8 : 26);
      const glintY = e.state === 'iaiCharge' ? -52 : -84;
      const gSize = (12 + frac * 22) * (e.isBoss ? 1.25 : 1);
      this.drawStarGlint(ctx, glintX, glintY, gSize, 0.55 + frac * 0.45);
    }

    // STAGGERED FINISHER PROMPT
    if (e.state === 'staggered' && e.hp > 0) {
      const pulse = 0.72 + Math.sin(t * 14) * 0.28;
      ctx.save();
      ctx.translate(0, -124);
      ctx.strokeStyle = `rgba(255, 255, 255, ${pulse})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(16, 0);
      ctx.lineTo(0, 16);
      ctx.lineTo(-16, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 14px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('斬', 0, 1);
      ctx.restore();
    }

    if (!e.isBoss && e.state !== 'dead' && e.hp < e.maxHp) {
      const bw = 46;
      const pct = clamp(e.hp / e.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(6, 6, 6, 0.78)';
      ctx.fillRect(-bw * 0.5, -112, bw, 5);
      ctx.fillStyle = '#f4f4f0';
      ctx.fillRect(-bw * 0.5 + 1, -111, (bw - 2) * pct, 3);
    }

    ctx.restore();
  }

  drawEnemyWeapon(ctx, e, breathe, t, fill) {
    ctx.save();
    if (e.type === 'spearman') {
      let thrustX = 0;
      let angle = -0.1;
      if (e.state === 'windup') {
        thrustX = -18;
        angle = -0.05;
      } else if (e.state === 'attack') {
        thrustX = 36;
        angle = 0.02;
      } else if (e.state === 'staggered') {
        angle = -0.9;
      }
      ctx.translate(10 + thrustX, -54 + breathe);
      ctx.rotate(angle);
      ctx.strokeStyle = '#181818';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-42, 0);
      ctx.lineTo(74, 0);
      ctx.stroke();
      ctx.fillStyle = '#f4f4f0';
      ctx.beginPath();
      ctx.moveTo(72, -3.5);
      ctx.lineTo(100, 0);
      ctx.lineTo(72, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d8d8d2';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(68, 2);
      ctx.lineTo(62, 13 + Math.sin(t * 9 + e.id) * 3);
      ctx.stroke();
    } else {
      let hx = 16;
      let hy = -58 + breathe;
      let angle = -0.42;
      const bladeLen = e.isBoss ? 80 : e.type === 'captain' ? 68 : 60;

      if (e.state === 'guard') {
        hx = 18;
        hy = -64 + breathe;
        angle = -1.12;
      } else if (e.state === 'windup') {
        hx = 6;
        hy = -84 + breathe;
        angle = e.attackStyle === 'overhead' ? -2.3 : -1.85;
      } else if (e.state === 'iaiCharge') {
        hx = -14;
        hy = -48 + breathe;
        angle = 0.16;
      } else if (e.state === 'iaiDash' || e.state === 'attack') {
        hx = 22;
        hy = -58;
        angle = 0.25;
      } else if (e.state === 'staggered') {
        hx = -4;
        hy = -50;
        angle = -2.4;
      }

      // Forearm reaching to sword hilt
      ctx.strokeStyle = fill;
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(8, -68 + breathe);
      ctx.lineTo(hx - 3, hy + 1);
      ctx.stroke();

      ctx.translate(hx, hy);
      ctx.rotate(angle);
      ctx.strokeStyle = '#141414';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(2, 0);
      ctx.stroke();
      ctx.fillStyle = '#f4f4f0';
      ctx.beginPath();
      ctx.moveTo(2, -2);
      ctx.quadraticCurveTo(bladeLen * 0.6, -4.4, bladeLen, -1);
      ctx.lineTo(bladeLen - 4, 2.1);
      ctx.quadraticCurveTo(bladeLen * 0.55, 0, 2, 1.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawStarGlint(ctx, x, y, size, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = clamp(alpha, 0, 1);
    const g = ctx.createRadialGradient(0, 0, 1, 0, 0, size * 1.4);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.4, 'rgba(244, 244, 240, 0.42)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, size * 1.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -size * 1.35);
    ctx.lineTo(size * 0.16, -size * 0.16);
    ctx.lineTo(size * 1.35, 0);
    ctx.lineTo(size * 0.16, size * 0.16);
    ctx.lineTo(0, size * 1.35);
    ctx.lineTo(-size * 0.16, size * 0.16);
    ctx.lineTo(-size * 1.35, 0);
    ctx.lineTo(-size * 0.16, -size * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawSlashArcs(ctx, S) {
    for (const arc of S.effects.slashArcs) {
      const f = clamp(arc.life / arc.maxLife, 0, 1);
      ctx.save();
      ctx.translate(arc.x, arc.yOffset);
      ctx.scale(arc.dir, 1);
      ctx.globalAlpha = Math.pow(f, 0.65);

      const r = arc.radius;
      if (arc.style === 'thrust') {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-r * 0.45, -3);
        ctx.lineTo(r * 1.05, 0);
        ctx.lineTo(-r * 0.45, 3);
        ctx.closePath();
        ctx.fill();
      } else if (arc.style === 'finisher' || arc.style === 'iaijutsu') {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-r * 1.25, 0);
        ctx.quadraticCurveTo(0, -14 * f, r * 1.35, -2);
        ctx.quadraticCurveTo(0, 11 * f, -r * 1.25, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#080808';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-r, 1);
        ctx.lineTo(r * 1.1, -1);
        ctx.stroke();
      } else {
        let startA = -1.15;
        let endA = 0.85;
        let thick = 14;
        if (arc.style === 'light2') {
          startA = 0.9;
          endA = -1.25;
        } else if (arc.style === 'light3') {
          startA = -1.5;
          endA = 1.1;
          thick = 18;
        } else if (arc.style === 'heavy') {
          startA = -2.0;
          endA = 0.62;
          thick = 26;
        } else if (arc.style === 'enemy') {
          startA = -1.1;
          endA = 0.8;
          thick = 11;
        }

        const ccw = endA < startA;
        ctx.fillStyle = arc.isEnemy ? '#e8e8e2' : '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, r, startA, endA, ccw);
        ctx.arc(0, 0, Math.max(8, r - thick * f), endA, startA, !ccw);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(10, 10, 10, 0.72)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, r - thick * 0.48 * f, startA, endA, ccw);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  drawClashRings(ctx, S) {
    for (const c of S.effects.clashRings) {
      const p = 1 - clamp(c.life / c.maxLife, 0, 1);
      const fade = 1 - p;
      ctx.save();
      ctx.translate(c.x, c.yOffset);

      const rad = (14 + p * 84) * c.size;
      ctx.strokeStyle = `rgba(255, 255, 255, ${fade * 0.96})`;
      ctx.lineWidth = (c.strong ? 5.2 : 2.8) * fade;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();

      if (c.strong) {
        ctx.strokeStyle = `rgba(232, 232, 226, ${fade * 0.65})`;
        ctx.lineWidth = 2 * fade;
        ctx.beginPath();
        ctx.arc(0, 0, rad * 0.62, 0, Math.PI * 2);
        ctx.stroke();

        const rays = 10;
        ctx.strokeStyle = `rgba(255, 255, 255, ${fade})`;
        ctx.lineWidth = 2.1;
        for (let i = 0; i < rays; i++) {
          const ang = c.angleOffset + (i / rays) * Math.PI * 2;
          const r0 = rad * 0.55;
          const r1 = rad * (1.05 + (i % 2) * 0.32);
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * r0, Math.sin(ang) * r0);
          ctx.lineTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
          ctx.stroke();
        }
      }

      ctx.restore();
    }
  }

  drawInkSplashes(ctx, S) {
    for (const sp of S.effects.inkSplashes) {
      const f = clamp(sp.life / sp.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = f;
      ctx.fillStyle = sp.light ? '#f4f4f0' : '#060606';
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.yOffset, sp.size * (0.6 + f * 0.5), sp.size * 0.6, Math.atan2(sp.vy, sp.vx), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawFloatingTexts(ctx, S) {
    for (const ft of S.effects.floatingTexts) {
      const f = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, f * 1.4);
      ctx.font = ft.strong ? '800 15px Georgia, "Times New Roman", serif' : '700 12px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(5, 5, 5, 0.92)';
      ctx.strokeText(ft.text, ft.x, ft.yOffset);
      ctx.fillStyle = '#f4f4f0';
      ctx.fillText(ft.text, ft.x, ft.yOffset);
      ctx.restore();
    }
  }

  drawEmbers(ctx, S, m, camX) {
    const { w, h, scale } = m;
    ctx.save();
    for (const em of S.effects.embers) {
      const sx = (em.x - camX) * scale + w * 0.5;
      const sy = em.y * h;
      if (sx < -20 || sx > w + 20) continue;
      const pulse = 0.55 + Math.sin(em.phase * 1.8) * 0.45;
      ctx.fillStyle = `rgba(244, 244, 240, ${em.alpha * pulse})`;
      ctx.beginPath();
      ctx.arc(sx, sy, em.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawForegroundSilhouettes(ctx, S, m, camX, t) {
    const { w, h, scale, barH } = m;

    // 1. Iconic overhanging thatched eaves framing the top of village zones!
    ctx.save();
    ctx.fillStyle = '#050505';
    const eaveY = barH + 14;
    for (const ez of S.act.eaveZones) {
      const sx = (ez.x - camX) * scale * 1.22 + w * 0.5;
      const sw = ez.w * scale * 1.22;
      if (sx + sw < -80 || sx > w + 80) continue;

      const drop = clamp(64 * scale, 38, 92);
      ctx.beginPath();
      ctx.moveTo(sx - 24, 0);
      ctx.lineTo(sx + sw + 24, 0);
      ctx.lineTo(sx + sw, eaveY + drop * 0.52);
      const steps = 28;
      for (let i = steps; i >= 0; i--) {
        const frac = i / steps;
        const px = sx + sw * frac;
        const curve = Math.sin(frac * Math.PI) * drop * 0.34;
        const jag = ((i * 11) % 5 === 0 ? 15 : (i % 2 === 0 ? 7 : -2)) * scale;
        ctx.lineTo(px, eaveY + drop * 0.42 + curve + jag);
      }
      ctx.closePath();
      ctx.fill();

      // Fine overhanging straw wisps & dark rafter underside
      ctx.strokeStyle = '#050505';
      ctx.lineWidth = 2.2;
      for (let i = 1; i < 24; i++) {
        const frac = i / 24;
        const px = sx + sw * frac;
        const py = eaveY + drop * 0.44 + Math.sin(frac * Math.PI) * drop * 0.32;
        const sway = Math.sin(t * 2.4 + i) * 3;
        ctx.beginPath();
        ctx.moveTo(px, py - 4);
        ctx.lineTo(px - 6 * scale + sway, py + (12 + (i % 3) * 6) * scale);
        ctx.stroke();
      }
      ctx.fillStyle = '#121211';
      ctx.fillRect(sx + 8, eaveY + drop * 0.24, sw - 16, 5 * scale);
      ctx.fillStyle = '#050505';
    }

    // 2. Foreground parallax passing timber beams / bamboo silhouettes (1.38x)
    const fgSpacing = S.actIndex === 1 ? 620 : 780;
    const fgShift = camX * 1.38;
    const first = Math.floor((fgShift - w) / fgSpacing) * fgSpacing;
    for (let wx = first; wx < fgShift + w * 1.4; wx += fgSpacing) {
      const sx = (wx - fgShift) * scale + w * 0.5;
      if (sx < -140 || sx > w + 140) continue;
      const distCenter = Math.abs(sx - w * 0.5) / (w * 0.5);
      if (distCenter < 0.54) continue;

      ctx.globalAlpha = clamp((distCenter - 0.54) * 2.2, 0.2, 0.94);
      ctx.fillStyle = '#050505';
      if (S.actIndex === 1) {
        const sw = Math.sin(t * 1.8 + wx) * 10;
        ctx.beginPath();
        ctx.moveTo(sx - 18, h);
        ctx.lineTo(sx + 14, h);
        ctx.lineTo(sx + 20 + sw, 0);
        ctx.lineTo(sx - 14 + sw, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(sx - 20, 0, 38 * scale, h);
        ctx.beginPath();
        ctx.moveTo(sx + 14, eaveY + 120 * scale);
        ctx.lineTo(sx + 110 * scale, eaveY);
        ctx.lineTo(sx + 135 * scale, eaveY);
        ctx.lineTo(sx + 14, eaveY + 150 * scale);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  drawRain(ctx, S, m, t) {
    const { w, h } = m;
    const gfx = typeof window !== 'undefined' ? window.GamesParkGraphics : null;
    const rainMult = gfx && typeof gfx.getProfile === 'function' ? gfx.getProfile().rainMultiplier : 1;
    const count = Math.max(1, Math.min(this.rainDrops.length, Math.round(135 * (S.act.rainDensity || 1) * rainMult)));
    const slantX = -0.34;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(244, 244, 240, 0.28)';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const d = this.rainDrops[i];
      const ry = ((d.y + t * d.speed * 1.32) % 1.12 - 0.06) * h;
      const rx = ((d.x - t * d.speed * 0.36) % 1.15 + 1.15) % 1.15 * w - w * 0.06;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + d.len * slantX, ry + d.len);
    }
    ctx.stroke();
    ctx.restore();
  }

  drawBossBar(ctx, S, m) {
    const boss = S.enemies.find((e) => e.isBoss);
    if (!boss || !boss.alerted) return;
    const { w, h, barH } = m;
    const bw = Math.min(380, w - 56);
    const bx = (w - bw) * 0.5;
    const by = h - barH - (m.portrait ? 156 : 38);
    const pct = clamp(boss.hp / boss.maxHp, 0, 1);

    ctx.save();
    ctx.fillStyle = 'rgba(5, 5, 5, 0.84)';
    ctx.fillRect(bx - 6, by - 22, bw + 12, 34);
    ctx.strokeStyle = 'rgba(244, 244, 240, 0.38)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(bx - 6, by - 22, bw + 12, 34);

    ctx.fillStyle = '#f4f4f0';
    ctx.font = '700 11px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'left';
    ctx.fillText('SHADOW RONIN · KAGE NO KENSHI', bx, by - 8);
    ctx.textAlign = 'right';
    ctx.fillText(`PHASE ${boss.phase === 3 ? 'III' : boss.phase === 2 ? 'II' : 'I'}`, bx + bw, by - 8);

    ctx.fillStyle = 'rgba(244, 244, 240, 0.16)';
    ctx.fillRect(bx, by, bw, 6);
    ctx.fillStyle = '#f4f4f0';
    ctx.fillRect(bx, by, bw * pct, 6);
    ctx.restore();
  }

  drawFilmPostProcess(ctx, m, t, barH) {
    const { w, h } = m;
    const gfx = typeof window !== 'undefined' ? window.GamesParkGraphics : null;
    const prof = gfx && typeof gfx.getProfile === 'function' ? gfx.getProfile() : null;

    if (!this.grainPattern && this.grainCanvas) {
      this.grainPattern = ctx.createPattern(this.grainCanvas, 'repeat');
    }
    if (this.grainPattern && (!prof || prof.tier !== 'eco')) {
      ctx.save();
      const ox = -Math.floor((Math.sin(t * 97.3) * 0.5 + 0.5) * 96);
      const oy = -Math.floor((Math.cos(t * 73.1) * 0.5 + 0.5) * 96);
      ctx.globalAlpha = 0.4;
      ctx.translate(ox, oy);
      ctx.fillStyle = this.grainPattern;
      ctx.fillRect(-ox, -oy, w + 128, h + 128);
      ctx.restore();
    }

    if (Math.sin(t * 17.3) > 0.92) {
      const sx = ((Math.sin(t * 41.7) * 0.5 + 0.5) * w);
      ctx.strokeStyle = 'rgba(244, 244, 240, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + 2, h);
      ctx.stroke();
    }

    if (!this.vignetteGrad || this.vignetteW !== w || this.vignetteH !== h) {
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, Math.min(w, h) * 0.28, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(0.68, 'rgba(5, 5, 5, 0.24)');
      vig.addColorStop(1, 'rgba(4, 4, 4, 0.78)');
      this.vignetteGrad = vig;
      this.vignetteW = w;
      this.vignetteH = h;
    }
    ctx.fillStyle = this.vignetteGrad;
    ctx.fillRect(0, 0, w, h);

    if (gfx && typeof gfx.drawCinematicGrade === 'function') {
      gfx.drawCinematicGrade(ctx, w, h, 'default');
    }

    if (barH > 0) {
      ctx.fillStyle = '#040404';
      ctx.fillRect(0, 0, w, barH);
      ctx.fillRect(0, h - barH, w, barH);
      ctx.fillStyle = 'rgba(244, 244, 240, 0.12)';
      ctx.fillRect(0, barH, w, 1);
      ctx.fillRect(0, h - barH - 1, w, 1);
    }
  }
}
