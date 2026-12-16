export function createEffectsRenderer() {
  const particles = [];
  const skids = [];
  const popups = [];
  const raindrops = Array.from({ length: 70 }, (_, i) => ({
    x: ((i * 137.5) % 1000) / 1000,
    y: ((i * 293.1) % 1000) / 1000,
    len: 12 + (i % 10),
    speed: 620 + (i % 5) * 90,
  }));

  function reset() {
    particles.length = 0;
    skids.length = 0;
    popups.length = 0;
  }

  function addPopup(x, y, text, color = '#FFFFFF') {
    if (popups.length > 18) popups.shift();
    popups.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
  }

  function emitSparks(x, y, count = 14) {
    for (let i = 0; i < count; i++) {
      if (particles.length > 140) particles.shift();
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
  }

  function emitCelebration(x, y) {
    const colors = ['#2ECC71', '#F2C94C', '#38BDF8', '#FFFFFF', '#FF5A5F'];
    for (let i = 0; i < 34; i++) {
      const ang = (Math.PI * 2 * i) / 34 + Math.random() * 0.2;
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
    } else if (evt.type === 'delivered' || evt.type === 'stage_cleared') {
      emitCelebration(evt.x, evt.y);
      addPopup(evt.x, evt.y + 40, lang === 'bn' ? 'রোগী নিরাপদে পৌঁছেছে!' : 'PATIENT DELIVERED!', '#4ADE80');
    } else if (evt.type === 'zone_advance') {
      addPopup(evt.x, evt.y + 50, evt.text || '+32s NEXT ZONE!', '#F2C94C');
    }
  }

  function update(dt, state) {
    // Emit tire skid marks when braking hard or high lateral steer
    const amb = state.ambulance;
    if (state.status === 'playing' && amb && Math.abs(amb.speed) > 220 && Math.abs(amb.angle) > 0.14) {
      if (skids.length > 75) skids.shift();
      skids.push({
        x: amb.x,
        y: amb.y - 26,
        alpha: 0.32,
      });
    }

    for (let i = skids.length - 1; i >= 0; i--) {
      skids[i].alpha -= dt * 0.12;
      if (skids[i].alpha <= 0.01) skids.splice(i, 1);
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.y += 42 * dt;
      pop.life -= dt;
      if (pop.life <= 0) popups.splice(i, 1);
    }
  }

  function drawWorldEffects(ctx) {
    // Tire skid marks
    for (const s of skids) {
      ctx.fillStyle = `rgba(26, 28, 34, ${s.alpha})`;
      ctx.fillRect(s.x - 16, -s.y, 5, 10);
      ctx.fillRect(s.x + 11, -s.y, 5, 10);
    }

    // Sparks & celebration particles
    for (const p of particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(p.x, -p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating score / near-miss / medkit popups
    for (const pop of popups) {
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

  function drawScreenOverlay(ctx, state, width, height, lang) {
    const amb = state.ambulance;
    const weather = state.stage?.weather;

    // Ambient rain on Joydebpur stage!
    if (weather === 'rain') {
      ctx.save();
      ctx.strokeStyle = 'rgba(205, 232, 255, 0.34)';
      ctx.lineWidth = 1.4;
      const t = state.elapsed || 0;
      ctx.beginPath();
      for (const r of raindrops) {
        const rx = ((r.x * width - t * 130) % width + width) % width;
        const ry = ((r.y * height + t * r.speed) % height + height) % height;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + r.len);
      }
      ctx.stroke();
      ctx.restore();
    } else if (weather === 'haze') {
      ctx.fillStyle = 'rgba(245, 222, 185, 0.06)';
      ctx.fillRect(0, 0, width, height);
    }

    // Siren boost edge speed lines
    if (amb?.boostActive && state.status === 'playing') {
      ctx.save();
      const grad = ctx.createRadialGradient(
        width * 0.5, height * 0.5, Math.min(width, height) * 0.32,
        width * 0.5, height * 0.5, Math.max(width, height) * 0.68
      );
      grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      grad.addColorStop(1, 'rgba(30, 144, 255, 0.22)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // Low patient stability or low time subtle red pulse vignette
    if (state.status === 'playing' && (state.timeLeft < 10 || (amb && amb.stability < 30))) {
      const pulse = 0.5 + 0.5 * Math.sin((state.elapsed || 0) * 7.5);
      ctx.save();
      const grad = ctx.createRadialGradient(
        width * 0.5, height * 0.5, Math.min(width, height) * 0.3,
        width * 0.5, height * 0.5, Math.max(width, height) * 0.72
      );
      grad.addColorStop(0, 'rgba(229, 57, 53, 0)');
      grad.addColorStop(1, `rgba(229, 57, 53, ${0.12 + pulse * 0.16})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // Approaching Hospital Left-Turn Guidance Banner (when within 130m!)
    if (state.status === 'playing' && state.distanceRemaining <= 130 && !amb?.inHospitalBay) {
      const overshot = state.hospital && amb && amb.y > state.hospital.y + 115;
      const pulse = 0.5 + 0.5 * Math.sin((state.elapsed || 0) * 8);
      const pillW = Math.min(260, width - 36);
      const px = width * 0.5 - pillW * 0.5;
      const py = height * 0.23;

      ctx.save();
      ctx.fillStyle = overshot ? 'rgba(220, 38, 38, 0.92)' : `rgba(16, 128, 72, ${0.84 + pulse * 0.14})`;
      ctx.beginPath();
      ctx.roundRect(px, py, pillW, 34, 17);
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
