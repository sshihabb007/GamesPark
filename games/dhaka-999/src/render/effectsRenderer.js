import {
  getQualityProfile,
  drawGlow,
  drawBatchedRain,
  drawSpeedLines,
  drawCinematicGrade,
} from '../../../../js/gfx-2d.js';

const vignetteCache = new Map();

function getVignetteSprite(key, innerStop, outerColor) {
  const existing = vignetteCache.get(key);
  if (existing) return existing;
  if (typeof document === 'undefined') return null;
  const size = 256;
  const half = size * 0.5;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const vctx = c.getContext('2d');
  if (vctx) {
    const grad = vctx.createRadialGradient(half, half, size * innerStop, half, half, size * 0.72);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, outerColor);
    vctx.fillStyle = grad;
    vctx.fillRect(0, 0, size, size);
  }
  vignetteCache.set(key, c);
  return c;
}

export function createEffectsRenderer() {
  const particles = [];
  const skids = [];
  const popups = [];
  const flashes = [];

  const RAIN_POOL_SIZE = 110;
  const rainSeeds = Array.from({ length: RAIN_POOL_SIZE }, (_, i) => ({
    x: ((i * 137.5) % 1000) / 1000,
    y: ((i * 293.1) % 1000) / 1000,
    len: 12 + (i % 10),
    vx: -4 - (i % 3) * 0.7,
    speed: 620 + (i % 5) * 95,
  }));
  const rainDropPool = Array.from({ length: RAIN_POOL_SIZE }, (_, i) => ({
    x: 0,
    y: 0,
    vx: rainSeeds[i].vx,
    len: rainSeeds[i].len,
  }));
  const activeRainDrops = [];

  let smoothBoostFx = 0;

  function reset() {
    particles.length = 0;
    skids.length = 0;
    popups.length = 0;
    flashes.length = 0;
    smoothBoostFx = 0;
  }

  function addPopup(x, y, text, color = '#FFFFFF') {
    if (popups.length > 18) popups.shift();
    popups.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
  }

  function addFlash(x, y, radius, color, life = 0.24) {
    if (flashes.length > 8) flashes.shift();
    flashes.push({ x, y, radius, color, life, maxLife: life });
  }

  function emitSparks(x, y, baseCount = 14) {
    const prof = getQualityProfile();
    const count = Math.max(4, Math.round(baseCount * prof.particleScale));
    const maxParticles = Math.max(36, Math.round(140 * prof.particleScale));
    for (let i = 0; i < count; i += 1) {
      if (particles.length >= maxParticles) particles.shift();
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 80 + Math.random() * 190;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 2.5 + Math.random() * 3.5,
        color: i % 2 === 0 ? '#FFD166' : '#FF5A5F',
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
      });
    }
    addFlash(x, y, 42, '#FFD166', 0.22);
  }

  function emitSplash(x, y) {
    const prof = getQualityProfile();
    const count = Math.max(3, Math.round(9 * prof.particleScale));
    const maxParticles = Math.max(36, Math.round(140 * prof.particleScale));
    for (let i = 0; i < count; i += 1) {
      if (particles.length >= maxParticles) particles.shift();
      const side = i % 2 === 0 ? -1 : 1;
      particles.push({
        x: x + side * (12 + Math.random() * 6),
        y: y - 10 + (Math.random() - 0.5) * 16,
        vx: side * (55 + Math.random() * 95),
        vy: -30 - Math.random() * 70,
        size: 2 + Math.random() * 2.4,
        color: i % 3 === 0 ? '#DCEEFF' : '#8CC5F5',
        life: 0.28 + Math.random() * 0.18,
        maxLife: 0.46,
      });
    }
  }

  function emitCelebration(x, y) {
    const prof = getQualityProfile();
    const count = Math.max(12, Math.round(34 * prof.particleScale));
    const colors = ['#2ECC71', '#F2C94C', '#38BDF8', '#FFFFFF', '#FF5A5F'];
    for (let i = 0; i < count; i += 1) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.2;
      const spd = 70 + Math.random() * 220;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3.5 + Math.random() * 3.5,
        color: colors[i % colors.length],
        life: 0.9 + Math.random() * 0.5,
        maxLife: 1.4,
      });
    }
    addFlash(x, y, 76, '#4ADE80', 0.42);
  }

  function emitEvent(evt, lang) {
    if (!evt) return;
    if (evt.type === 'collision') {
      emitSparks(evt.x, evt.y, 16);
      const dmgText = evt.value ? `-${Math.round(evt.value)}%` : 'IMPACT!';
      addPopup(evt.x, evt.y + 30, dmgText, '#FF6B6B');
    } else if (evt.type === 'near_miss') {
      const label = lang === 'bn' ? `+${evt.value} নিখুঁত পাশ!` : `+${evt.value} NEAR MISS`;
      addPopup(evt.x, evt.y + 24, label, '#7BF1A8');
    } else if (evt.type === 'pickup') {
      const label = evt.text || (evt.kind === 'medkit'
        ? (lang === 'bn' ? '+৪ সে. মেডকিট' : '+4s MED-KIT')
        : (lang === 'bn' ? 'সাইরেন চার্জ!' : 'SIREN +45%'));
      addPopup(evt.x, evt.y + 28, label, evt.kind === 'medkit' ? '#4ADE80' : '#38BDF8');
      addFlash(evt.x, evt.y, 38, evt.kind === 'medkit' ? '#4ADE80' : '#38BDF8', 0.28);
    } else if (evt.type === 'puddle_splash') {
      emitSplash(evt.x, evt.y);
    } else if (evt.type === 'delivered' || evt.type === 'stage_cleared') {
      emitCelebration(evt.x, evt.y);
      addPopup(evt.x, evt.y + 40, lang === 'bn' ? 'রোগী নিরাপদে পৌঁছেছে!' : 'PATIENT DELIVERED!', '#4ADE80');
    } else if (evt.type === 'zone_advance') {
      addPopup(evt.x, evt.y + 50, evt.text || '+32s NEXT ZONE!', '#F2C94C');
    }
  }

  function update(dt, state) {
    const amb = state.ambulance;
    const isPlaying = state.status === 'playing';

    const targetBoostFx = isPlaying && amb?.boostActive
      ? Math.min(1, 0.62 + Math.max(0, ((amb.speed || 0) - 420) / 420) * 0.38)
      : 0;
    const rampRate = targetBoostFx > smoothBoostFx ? 10 : 5.5;
    smoothBoostFx += (targetBoostFx - smoothBoostFx) * Math.min(1, dt * rampRate);
    if (smoothBoostFx < 0.01 && targetBoostFx === 0) smoothBoostFx = 0;

    if (isPlaying && amb && Math.abs(amb.speed) > 220 && Math.abs(amb.angle) > 0.14) {
      if (skids.length > 75) skids.shift();
      skids.push({
        x: amb.x,
        y: amb.y - 26,
        alpha: 0.32,
      });
    }

    for (let i = skids.length - 1; i >= 0; i -= 1) {
      skids[i].alpha -= dt * 0.12;
      if (skids[i].alpha <= 0.01) skids.splice(i, 1);
    }

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = flashes.length - 1; i >= 0; i -= 1) {
      flashes[i].life -= dt;
      if (flashes[i].life <= 0) flashes.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i -= 1) {
      const pop = popups[i];
      pop.y += 42 * dt;
      pop.life -= dt;
      if (pop.life <= 0) popups.splice(i, 1);
    }
  }

  function drawWorldEffects(ctx) {
    for (let i = 0; i < skids.length; i += 1) {
      const s = skids[i];
      ctx.fillStyle = `rgba(26, 28, 34, ${s.alpha})`;
      ctx.fillRect(s.x - 16, -s.y, 5, 10);
      ctx.fillRect(s.x + 11, -s.y, 5, 10);
    }

    for (let i = 0; i < flashes.length; i += 1) {
      const f = flashes[i];
      const ratio = Math.max(0, f.life / f.maxLife);
      drawGlow(ctx, f.x, -f.y, f.radius * (1.15 - ratio * 0.3), f.color, ratio * 0.72);
    }

    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      const a = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(p.x, -p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < popups.length; i += 1) {
      const pop = popups[i];
      const a = Math.max(0, Math.min(1, pop.life / (pop.maxLife * 0.45)));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = '800 14px "Hind Siliguri", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(18, 22, 32, 0.85)';
      ctx.strokeText(pop.text, pop.x, -pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, -pop.y);
      ctx.restore();
    }
  }

  function drawTierRain(ctx, state, width, height, prof) {
    const weather = state.stage?.weather;
    const rainIntensity = state.stage?.rainIntensity || 0;
    let baseCount = 0;
    let color = 'rgba(205, 232, 255, 0.36)';
    let lineWidth = 1.4;

    if (weather === 'rain') {
      baseCount = RAIN_POOL_SIZE;
      color = 'rgba(202, 232, 255, 0.38)';
      lineWidth = 1.45;
    } else if (weather === 'overcast' && rainIntensity > 0.05) {
      baseCount = Math.min(RAIN_POOL_SIZE, Math.round(16 + rainIntensity * 55));
      color = 'rgba(192, 220, 248, 0.21)';
      lineWidth = 1.1;
    } else {
      return;
    }

    const hasGlobalGfx = typeof window !== 'undefined' && Boolean(window.GamesParkGraphics);
    const effectiveCount = hasGlobalGfx
      ? baseCount
      : Math.max(1, Math.floor(baseCount * prof.rainMultiplier));
    const t = state.elapsed || 0;
    const windSpeed = weather === 'rain' ? 145 : 75;

    activeRainDrops.length = effectiveCount;
    for (let i = 0; i < effectiveCount; i += 1) {
      const seed = rainSeeds[i];
      const drop = rainDropPool[i];
      drop.x = ((seed.x * width - t * windSpeed) % width + width) % width;
      drop.y = ((seed.y * height + t * seed.speed) % height + height) % height;
      drop.vx = weather === 'rain' ? seed.vx : seed.vx * 0.65;
      drop.len = weather === 'rain' ? seed.len : seed.len * 0.72;
      activeRainDrops[i] = drop;
    }

    drawBatchedRain(ctx, activeRainDrops, color, lineWidth);
  }

  function drawScreenOverlay(ctx, state, width, height, lang) {
    const amb = state.ambulance;
    const weather = state.stage?.weather;
    const prof = getQualityProfile();

    // 1. Tier-aware batched rain / drizzle
    drawTierRain(ctx, state, width, height, prof);

    // 2. Subtle warm/cool atmospheric tint + cinematic grade
    if (weather === 'haze') {
      ctx.fillStyle = 'rgba(245, 218, 175, 0.065)';
      ctx.fillRect(0, 0, width, height);
    } else if (weather === 'rain' && prof.cinematicGrade) {
      ctx.fillStyle = 'rgba(20, 48, 86, 0.075)';
      ctx.fillRect(0, 0, width, height);
    } else if (weather === 'overcast' && prof.cinematicGrade) {
      ctx.fillStyle = 'rgba(36, 56, 84, 0.045)';
      ctx.fillRect(0, 0, width, height);
    }

    if (prof.cinematicGrade) {
      const gradePreset = (weather === 'rain' || weather === 'haze') ? 'warm-rain' : 'default';
      drawCinematicGrade(ctx, width, height, gradePreset);
    }

    // 3. Radial speed lines + cached boost edge vignette during siren boost
    if (state.status === 'playing' && smoothBoostFx > 0.04) {
      drawSpeedLines(ctx, width, height, smoothBoostFx, 'rgba(120, 222, 255, 0.34)');
      const boostSprite = getVignetteSprite('boost', 0.32, 'rgba(30, 144, 255, 0.28)');
      if (boostSprite) {
        const prevAlpha = ctx.globalAlpha;
        ctx.globalAlpha = Math.min(1, smoothBoostFx * 0.9);
        ctx.drawImage(boostSprite, 0, 0, width, height);
        ctx.globalAlpha = prevAlpha;
      }
    }

    // 4. Low patient stability or low time cached red pulse vignette
    if (state.status === 'playing' && (state.timeLeft < 10 || (amb && amb.stability < 30))) {
      const pulse = 0.5 + 0.5 * Math.sin((state.elapsed || 0) * 7.5);
      const dangerSprite = getVignetteSprite('danger', 0.30, 'rgba(229, 57, 53, 0.36)');
      if (dangerSprite) {
        const prevAlpha = ctx.globalAlpha;
        ctx.globalAlpha = 0.34 + pulse * 0.48;
        ctx.drawImage(dangerSprite, 0, 0, width, height);
        ctx.globalAlpha = prevAlpha;
      }
    }

    // 5. Approaching Hospital Left-Turn Guidance Banner (within 130m)
    if (state.status === 'playing' && state.distanceRemaining <= 130 && !amb?.inHospitalBay) {
      const overshot = state.hospital && amb && amb.y > state.hospital.y + 115;
      const pulse = 0.5 + 0.5 * Math.sin((state.elapsed || 0) * 8);
      const pillW = Math.min(260, width - 36);
      const px = width * 0.5 - pillW * 0.5;
      const py = height * 0.23;

      ctx.save();
      ctx.fillStyle = overshot ? 'rgba(220, 38, 38, 0.92)' : `rgba(16, 128, 72, ${0.84 + pulse * 0.14})`;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(px, py, pillW, 34, 17);
      } else {
        ctx.rect(px, py, pillW, 34);
      }
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 13px "Hind Siliguri", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const msg = overshot
        ? (lang === 'bn' ? '↓ পিছিয়ে বামের হাসপাতালে ঢুকুন' : '↓ Reverse into Hospital Bay on Left')
        : (lang === 'bn' ? '◀ বামের সবুজ হাসপাতাল বে-তে ঢুকুন' : '◀ Pull Left into Hospital Drop-Off Bay');
      ctx.fillText(msg, width * 0.5, py + 17.5);
      ctx.restore();
    }
  }

  return {
    reset,
    emitEvent,
    update,
    drawWorldEffects,
    drawScreenOverlay,
  };
}
