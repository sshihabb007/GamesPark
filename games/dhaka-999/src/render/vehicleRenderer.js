function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function createVehicleRenderer() {
  function drawSirenPulse(ctx, amb, elapsed) {
    if (!amb.sirenOn) return;
    const cx = amb.x;
    const cy = -amb.y;
    const maxR = amb.boostActive ? 175 : 118;
    const ringCount = amb.boostActive ? 3 : 2;
    const speed = amb.boostActive ? 1.55 : 0.95;

    ctx.save();
    for (let i = 0; i < ringCount; i++) {
      const phase = ((elapsed * speed + i / ringCount) % 1);
      const radius = 36 + phase * (maxR - 36);
      const alpha = (1 - phase) * (amb.boostActive ? 0.65 : 0.52);

      // Soft outer halo ring (exact signature visual from screenshot!)
      ctx.strokeStyle = amb.boostActive
        ? `rgba(120, 226, 255, ${alpha})`
        : `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = (1 - phase) * 5.5 + 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle inner shimmer fill
      if (i === 0) {
        const grad = ctx.createRadialGradient(cx, cy, radius * 0.5, cx, cy, radius);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(1, amb.boostActive
          ? `rgba(88, 206, 255, ${alpha * 0.22})`
          : `rgba(255, 255, 255, ${alpha * 0.18})`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawAmbulance(ctx, amb, elapsed, weather) {
    const blinkPhase = Math.floor(elapsed * (amb.boostActive ? 14 : 9)) % 2;
    const invulnFlash = amb.invulnTimer > 0 && Math.floor(elapsed * 20) % 2 === 0;

    ctx.save();
    ctx.translate(amb.x, -amb.y);
    ctx.rotate(amb.angle || 0);
    if (invulnFlash) ctx.globalAlpha = 0.62;

    const w = amb.width;
    const h = amb.height;
    const hw = w * 0.5;
    const hh = h * 0.5;

    // Headlight cones in haze/overcast/rain
    if (weather === 'rain' || weather === 'overcast' || weather === 'haze') {
      const beamAlpha = weather === 'rain' ? 0.28 : 0.16;
      const beamGrad = ctx.createLinearGradient(0, -hh, 0, -hh - 135);
      beamGrad.addColorStop(0, `rgba(255, 248, 214, ${beamAlpha})`);
      beamGrad.addColorStop(1, 'rgba(255, 248, 214, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(-hw + 5, -hh);
      ctx.lineTo(-hw - 26, -hh - 135);
      ctx.lineTo(hw + 26, -hh - 135);
      ctx.lineTo(hw - 5, -hh);
      ctx.closePath();
      ctx.fill();
    }

    // Ground drop shadow
    ctx.fillStyle = 'rgba(18, 22, 32, 0.34)';
    drawRoundedRect(ctx, -hw + 4, -hh + 5, w, h, 10);
    ctx.fill();

    // Wheels peeking subtly on sides
    ctx.fillStyle = '#20242C';
    ctx.fillRect(-hw - 2, -hh + 14, 4, 15);
    ctx.fillRect(hw - 2, -hh + 14, 4, 15);
    ctx.fillRect(-hw - 2, hh - 28, 4, 15);
    ctx.fillRect(hw - 2, hh - 28, 4, 15);

    // Sleek white body
    drawRoundedRect(ctx, -hw, -hh, w, h, 10);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#2B303C';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Subtle side emergency red racing stripes
    ctx.fillStyle = '#E53935';
    ctx.fillRect(-hw + 1, -hh + 24, 3, h - 32);
    ctx.fillRect(hw - 4, -hh + 24, 3, h - 32);

    // Front hood & windshield
    drawRoundedRect(ctx, -hw + 5, -hh + 11, w - 10, 15, 4);
    ctx.fillStyle = '#384354';
    ctx.fill();
    // Windshield specular gleam
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-hw + 8, -hh + 13, 10, 4);

    // Side mirrors
    ctx.fillStyle = '#E5E9F0';
    ctx.fillRect(-hw - 4, -hh + 20, 4, 6);
    ctx.fillRect(hw, -hh + 20, 4, 6);

    // Rear roofline box detail
    drawRoundedRect(ctx, -hw + 4, -hh + 29, w - 8, h - 35, 5);
    ctx.fillStyle = '#F7F9FC';
    ctx.fill();
    ctx.strokeStyle = '#D5DCE6';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Bold Red Medical Cross on Roof (exact screenshot hallmark!)
    ctx.fillStyle = '#E53935';
    ctx.fillRect(-4.5, -6, 9, 24);
    ctx.fillRect(-12, 1.5, 24, 9);

    // Bangladesh National Emergency Service "999" Stencil at rear!
    ctx.fillStyle = '#1D5FD1';
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('999', 0, hh - 10);

    // Headlights & Taillights
    ctx.fillStyle = '#FFF5B8';
    ctx.fillRect(-hw + 5, -hh - 1, 8, 3);
    ctx.fillRect(hw - 13, -hh - 1, 8, 3);
    ctx.fillStyle = '#D92638';
    ctx.fillRect(-hw + 5, hh - 2, 8, 3);
    ctx.fillRect(hw - 13, hh - 2, 8, 3);

    // Emergency Roof Lightbar (Flashing Red & Blue + Soft Glow!)
    const barY = -hh + 26;
    drawRoundedRect(ctx, -14, barY - 3, 28, 6, 3);
    ctx.fillStyle = '#252A36';
    ctx.fill();

    const redBright = amb.sirenOn && blinkPhase === 0;
    const blueBright = amb.sirenOn && blinkPhase === 1;

    ctx.fillStyle = redBright ? '#FF2B44' : '#962230';
    ctx.fillRect(-13, barY - 2.2, 11, 4.4);
    ctx.fillStyle = blueBright ? '#249BFF' : '#1E4C80';
    ctx.fillRect(2, barY - 2.2, 11, 4.4);

    if (amb.sirenOn) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glowX = redBright ? -8 : 8;
      const glowRgb = redBright ? '255, 48, 72' : '36, 155, 255';
      const glowR = amb.boostActive ? 42 : 28;
      const grad = ctx.createRadialGradient(glowX, barY, 2, glowX, barY, glowR);
      grad.addColorStop(0, `rgba(${glowRgb}, 0.65)`);
      grad.addColorStop(1, `rgba(${glowRgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(glowX, barY, glowR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawTrafficVehicle(ctx, v, elapsed) {
    ctx.save();
    ctx.translate(v.x, -v.y);
    // Northbound (dir===1) faces UP (screen -Y); Southbound oncoming (dir===-1) faces DOWN (rotated PI)
    const baseRot = v.dir === -1 ? Math.PI : 0;
    ctx.rotate(baseRot + (v.angle || 0));

    const w = v.width;
    const h = v.height;
    const hw = w * 0.5;
    const hh = h * 0.5;

    // Ground drop shadow
    ctx.fillStyle = 'rgba(18, 22, 32, 0.28)';
    drawRoundedRect(ctx, -hw + 3, -hh + 4, w, h, 6);
    ctx.fill();

    switch (v.type) {
      case 'cng':
        drawCNG(ctx, w, h, v.color, v.accentColor);
        break;
      case 'bus':
        drawBus(ctx, w, h, v.color, v.accentColor);
        break;
      case 'truck':
        drawTruck(ctx, w, h, v.color, v.accentColor);
        break;
      case 'bike':
        drawBike(ctx, w, h, v.color, v.accentColor);
        break;
      case 'rickshaw':
        drawRickshaw(ctx, w, h, v.color, v.accentColor);
        break;
      case 'leguna':
        drawLeguna(ctx, w, h, v.color, v.accentColor);
        break;
      default:
        drawSedan(ctx, w, h, v.color);
        break;
    }

    // Blinking yield turn-signal indicator when parting for the ambulance siren!
    if (v.yielding && Math.floor(elapsed * 12) % 2 === 0) {
      const localSide = (v.yieldDir || 1) * (v.dir === -1 ? -1 : 1);
      const ix = localSide > 0 ? hw - 3 : -hw - 1;
      ctx.fillStyle = '#FFB300';
      ctx.beginPath();
      ctx.arc(ix + 2, -hh + 4, 4, 0, Math.PI * 2);
      ctx.arc(ix + 2, hh - 4, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // Iconic Dhaka Green CNG Auto-Rickshaw!
  function drawCNG(ctx, w, h, color, accent) {
    const hw = w * 0.5;
    const hh = h * 0.5;

    // Tapered green chassis
    ctx.beginPath();
    ctx.moveTo(0, -hh);
    ctx.quadraticCurveTo(hw, -hh + 6, hw, -hh + 18);
    ctx.lineTo(hw, hh - 6);
    ctx.quadraticCurveTo(hw, hh, hw - 6, hh);
    ctx.lineTo(-hw + 6, hh);
    ctx.quadraticCurveTo(-hw, hh, -hw, hh - 6);
    ctx.lineTo(-hw, -hh + 18);
    ctx.quadraticCurveTo(-hw, -hh + 6, 0, -hh);
    ctx.closePath();
    ctx.fillStyle = color || '#1F8E54';
    ctx.fill();
    ctx.strokeStyle = '#1E252D';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Front curved windshield
    ctx.fillStyle = '#313C4B';
    ctx.beginPath();
    ctx.ellipse(0, -hh + 13, hw - 5, 5.5, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    // Soft canvas canopy roof (signature Dhaka green/yellow contrast)
    drawRoundedRect(ctx, -hw + 3, -hh + 16, w - 6, h - 24, 5);
    ctx.fillStyle = accent || '#EAB308';
    ctx.fill();
    ctx.strokeStyle = '#1E252D';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Rib lines on canopy
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-hw + 5, 0);
    ctx.lineTo(hw - 5, 0);
    ctx.moveTo(-hw + 5, 10);
    ctx.lineTo(hw - 5, 10);
    ctx.stroke();

    // Single center headlight
    ctx.fillStyle = '#FFF5B8';
    ctx.beginPath();
    ctx.arc(0, -hh + 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dhaka City Bus
  function drawBus(ctx, w, h, color, accent) {
    const hw = w * 0.5;
    const hh = h * 0.5;

    drawRoundedRect(ctx, -hw, -hh, w, h, 8);
    ctx.fillStyle = color || '#3E9B63';
    ctx.fill();
    ctx.strokeStyle = '#242934';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // White/cream roof stripe
    drawRoundedRect(ctx, -hw + 4, -hh + 14, w - 8, h - 22, 4);
    ctx.fillStyle = '#EEF2F6';
    ctx.fill();

    // Center color accent stripe
    ctx.fillStyle = accent || color || '#3E9B63';
    ctx.fillRect(-hw + 8, -hh + 18, w - 16, h - 30);

    // Front panoramic windshield
    drawRoundedRect(ctx, -hw + 4, -hh + 3, w - 8, 11, 3);
    ctx.fillStyle = '#334052';
    ctx.fill();

    // Twin roof vents / AC units
    ctx.fillStyle = '#D5DCE5';
    ctx.strokeStyle = '#4B5565';
    ctx.lineWidth = 1.2;
    for (const vy of [-24, 14]) {
      ctx.fillRect(-13, vy, 26, 18);
      ctx.strokeRect(-13, vy, 26, 18);
    }

    // Headlights & Taillights
    ctx.fillStyle = '#FFF4B2';
    ctx.fillRect(-hw + 5, -hh - 1, 9, 3);
    ctx.fillRect(hw - 14, -hh - 1, 9, 3);
    ctx.fillStyle = '#E53935';
    ctx.fillRect(-hw + 5, hh - 2, 9, 3);
    ctx.fillRect(hw - 14, hh - 2, 9, 3);
  }

  // Bangladeshi Painted Cargo Truck
  function drawTruck(ctx, w, h, color, accent) {
    const hw = w * 0.5;
    const hh = h * 0.5;

    // Rear cargo bed (wooden/tarpaulin)
    const cabH = 34;
    drawRoundedRect(ctx, -hw, -hh + cabH - 2, w, h - cabH + 2, 4);
    ctx.fillStyle = '#C68B53';
    ctx.fill();
    ctx.strokeStyle = '#2B2F3A';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Slatted wood planks / tarp cover
    ctx.fillStyle = accent || '#A97240';
    ctx.fillRect(-hw + 5, -hh + cabH + 4, w - 10, h - cabH - 10);
    ctx.strokeStyle = 'rgba(40, 26, 12, 0.32)';
    ctx.lineWidth = 1.5;
    for (let py = -hh + cabH + 14; py < hh - 8; py += 14) {
      ctx.beginPath();
      ctx.moveTo(-hw + 5, py);
      ctx.lineTo(hw - 5, py);
      ctx.stroke();
    }

    // Vibrant Bangladeshi painted cab
    drawRoundedRect(ctx, -hw + 2, -hh, w - 4, cabH, 6);
    ctx.fillStyle = color || '#E25838';
    ctx.fill();
    ctx.strokeStyle = '#2B2F3A';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Decorative yellow-green Bangladeshi truck-art roof trim!
    ctx.fillStyle = '#F2C94C';
    ctx.fillRect(-hw + 6, -hh + 18, w - 12, 4);
    ctx.fillStyle = '#2ECC71';
    ctx.fillRect(-hw + 10, -hh + 24, w - 20, 4);

    // Cab windshield
    drawRoundedRect(ctx, -hw + 6, -hh + 5, w - 12, 10, 3);
    ctx.fillStyle = '#333F50';
    ctx.fill();
  }

  // Private Sedan / Car (matching screenshot colorful cars!)
  function drawSedan(ctx, w, h, color) {
    const hw = w * 0.5;
    const hh = h * 0.5;

    drawRoundedRect(ctx, -hw, -hh, w, h, 9);
    ctx.fillStyle = color || '#8B62B8';
    ctx.fill();
    ctx.strokeStyle = '#252A36';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Cabin roof
    drawRoundedRect(ctx, -hw + 5, -hh + 18, w - 10, h - 34, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fill();

    // Front & rear windshields
    drawRoundedRect(ctx, -hw + 5, -hh + 12, w - 10, 12, 3);
    ctx.fillStyle = '#333F52';
    ctx.fill();
    drawRoundedRect(ctx, -hw + 6, hh - 20, w - 12, 9, 3);
    ctx.fillStyle = '#333F52';
    ctx.fill();

    // Lights
    ctx.fillStyle = '#FFF5B8';
    ctx.fillRect(-hw + 4, -hh - 1, 7, 3);
    ctx.fillRect(hw - 11, -hh - 1, 7, 3);
    ctx.fillStyle = '#E53935';
    ctx.fillRect(-hw + 4, hh - 2, 7, 3);
    ctx.fillRect(hw - 11, hh - 2, 7, 3);
  }

  // Motorbike / Pathao Delivery Rider
  function drawBike(ctx, w, h, color, accent) {
    const hw = w * 0.5;
    const hh = h * 0.5;

    // Bike body
    drawRoundedRect(ctx, -5, -hh, 10, h, 4);
    ctx.fillStyle = color || '#2F3542';
    ctx.fill();
    ctx.strokeStyle = '#191D24';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Handlebars
    ctx.strokeStyle = '#22262E';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-hw + 1, -hh + 10);
    ctx.lineTo(hw - 1, -hh + 10);
    ctx.stroke();

    // Rider shoulders & helmet
    ctx.fillStyle = '#3B485C';
    ctx.beginPath();
    ctx.ellipse(0, -1, 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E8ECF2';
    ctx.beginPath();
    ctx.arc(0, -4, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#252A36';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Delivery cargo box on back (Pathao / Foodpanda vibe!)
    drawRoundedRect(ctx, -7, 6, 14, 12, 2);
    ctx.fillStyle = accent || '#2E86DE';
    ctx.fill();
    ctx.strokeStyle = '#1E252F';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  // Colorful Cycle Rickshaw
  function drawRickshaw(ctx, w, h, color, accent) {
    const hw = w * 0.5;
    const hh = h * 0.5;

    // Front bicycle frame & puller
    ctx.strokeStyle = '#2E3340';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -hh + 2);
    ctx.lineTo(0, 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, -hh + 9);
    ctx.lineTo(8, -hh + 9);
    ctx.stroke();
    // Puller head
    ctx.fillStyle = '#3D352E';
    ctx.beginPath();
    ctx.arc(0, -hh + 15, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Colorful decorated passenger hood
    drawRoundedRect(ctx, -hw, -2, w, hh + 2, 6);
    ctx.fillStyle = color || '#E53935';
    ctx.fill();
    ctx.strokeStyle = '#242934';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Rickshaw art colorful border ribbon
    ctx.fillStyle = accent || '#F2C94C';
    ctx.fillRect(-hw + 3, hh - 7, w - 6, 4);
  }

  // Dhaka Leguna (Human Hauler)
  function drawLeguna(ctx, w, h, color, accent) {
    const hw = w * 0.5;
    const hh = h * 0.5;

    drawRoundedRect(ctx, -hw, -hh, w, h, 7);
    ctx.fillStyle = color || '#2E74B5';
    ctx.fill();
    ctx.strokeStyle = '#242934';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Cab windshield
    drawRoundedRect(ctx, -hw + 4, -hh + 8, w - 8, 11, 3);
    ctx.fillStyle = '#334052';
    ctx.fill();

    // Covered rear seating canopy
    drawRoundedRect(ctx, -hw + 3, -hh + 24, w - 6, h - 29, 3);
    ctx.fillStyle = accent || '#E4E9F0';
    ctx.fill();
    ctx.strokeStyle = '#3A4352';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  function drawPickups(ctx, pickups, cam, elapsed) {
    if (!pickups) return;
    for (const p of pickups) {
      if (p.collected) continue;
      if (p.y < cam.visibleMinY || p.y > cam.visibleMaxY) continue;
      const bob = Math.sin(elapsed * 5 + p.id) * 3;
      const py = -p.y + bob;
      const isMed = p.kind === 'medkit';

      ctx.save();
      ctx.translate(p.x, py);

      // Pulsing outer aura
      const pulseR = 22 + Math.sin(elapsed * 6 + p.id) * 4;
      ctx.fillStyle = isMed ? 'rgba(46, 204, 113, 0.24)' : 'rgba(56, 189, 248, 0.26)';
      ctx.beginPath();
      ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
      ctx.fill();

      // Badge body
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = isMed ? '#1E9E56' : '#0284C7';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (isMed) {
        ctx.fillStyle = '#E53935';
        ctx.fillRect(-3.5, -8.5, 7, 17);
        ctx.fillRect(-8.5, -3.5, 17, 7);
      } else {
        // Lightning siren bolt
        ctx.fillStyle = '#0284C7';
        ctx.beginPath();
        ctx.moveTo(2, -9);
        ctx.lineTo(-6, 1);
        ctx.lineTo(0, 1);
        ctx.lineTo(-2, 9);
        ctx.lineTo(6, -1);
        ctx.lineTo(0, -1);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }
  }

  return {
    drawSirenPulse,
    drawAmbulance,
    drawTrafficVehicle,
    drawPickups,
  };
}
