// Atmospheric Canvas 2D Renderer for HAAK: Hook of Ruins
// Matches the misty slate-blue ruined skyline / broken cranes (Sector 1),
// backlit clerestory factory windows / crimson hanging cables / orange vent sparks (Sector 2),
// and vaulted cyber-reactor core boss arena (Sector 3).

import { WORLD_H, isCableLive } from './engine.js';

export function computeViewportTransform(state, viewW, viewH) {
  const targetH = viewH < 460 ? 590 : 650;
  const scale = Math.max(viewH / WORLD_H, Math.min(viewH / targetH, viewW / 820));
  const worldW = viewW / scale;
  const worldH = viewH / scale;
  state.camera.w = worldW;
  state.camera.h = worldH;
  state.camera.scale = scale;
  return { scale, worldW, worldH };
}

export function screenToWorld(state, canvasOrRect, clientX, clientY) {
  const gp = window.GamesParkLandscape;
  let viewW;
  let viewH;
  let sx;
  let sy;
  if (canvasOrRect && typeof canvasOrRect.getBoundingClientRect === 'function') {
    const size = gp && typeof gp.getStageSize === 'function'
      ? gp.getStageSize(canvasOrRect)
      : (() => {
          const r = canvasOrRect.getBoundingClientRect();
          return { width: canvasOrRect.clientWidth || r.width, height: canvasOrRect.clientHeight || r.height };
        })();
    viewW = Math.max(1, size.width);
    viewH = Math.max(1, size.height);
    if (gp && typeof gp.mapPointer === 'function') {
      const pt = gp.mapPointer(canvasOrRect, clientX, clientY);
      sx = pt.x;
      sy = pt.y;
    } else {
      const r = canvasOrRect.getBoundingClientRect();
      sx = clientX - r.left;
      sy = clientY - r.top;
    }
  } else {
    viewW = Math.max(1, canvasOrRect.width);
    viewH = Math.max(1, canvasOrRect.height);
    sx = clientX - canvasOrRect.left;
    sy = clientY - canvasOrRect.top;
  }
  const { scale } = computeViewportTransform(state, viewW, viewH);
  return {
    x: state.camera.x + sx / scale,
    y: state.camera.y + sy / scale,
  };
}

export function renderGame(ctx, state, viewW, viewH) {
  const { scale, worldW, worldH } = computeViewportTransform(state, viewW, viewH);
  const sec = state.sector;
  const cam = state.camera;
  const t = state.time;

  const gp = typeof window !== 'undefined' ? window.GamesParkLandscape : null;
  const insets = gp && typeof gp.getSafePlayInsets === 'function'
    ? gp.getSafePlayInsets()
    : { top: 0, bottom: 0, left: 0, right: 0 };
  if (!cam.initialized) {
    const p = state.player;
    const leftLead = insets.left > 0 ? Math.max(0, Math.round((insets.left + 32) / scale - 96)) : 0;
    const bottomLift = insets.bottom > 0 ? Math.round((insets.bottom * 0.65) / scale) : 0;
    const maxX = Math.max(0, sec.width - worldW);
    const maxY = Math.max(0, WORLD_H - worldH) + bottomLift;
    const yBias = insets.bottom > 0 ? 0.44 : 0.56;
    cam.x = Math.max(-leftLead, Math.min(maxX, p.x + p.w * 0.5 + p.facing * 115 - worldW * 0.44));
    cam.y = Math.max(0, Math.min(maxY, p.y + p.h * 0.5 - worldH * yBias));
    cam.initialized = true;
  }

  // Screen shake offset
  const shakeX = state.shake > 0.2 ? (Math.random() - 0.5) * state.shake * 1.4 : 0;
  const shakeY = state.shake > 0.2 ? (Math.random() - 0.5) * state.shake * 1.1 : 0;

  ctx.save();
  ctx.scale(scale, scale);

  // 1. Atmospheric Sky / Interior Backdrop & Parallax Ruins
  if (sec.theme === 'overpass') {
    drawOverpassBackdrop(ctx, cam, worldW, worldH, t);
  } else if (sec.theme === 'substation') {
    drawSubstationBackdrop(ctx, cam, worldW, worldH, t);
  } else {
    drawReactorBackdrop(ctx, cam, worldW, worldH, t);
  }

  // 2. World-Space Layer
  ctx.save();
  ctx.translate(-(cam.x + shakeX), -(cam.y + shakeY));

  drawSwitchConduits(ctx, sec, t);
  drawAmbientSparks(ctx, state);
  drawPits(ctx, sec, t);
  drawHangingCables(ctx, sec, t);
  drawPlatforms(ctx, sec, t);
  const bottomEdge = cam.y + worldH + 64;
  if (bottomEdge > WORLD_H) {
    ctx.fillStyle = '#09070b';
    ctx.fillRect(cam.x - 40, WORLD_H - 4, worldW + 80, bottomEdge - WORLD_H + 12);
  }
  if (cam.x < 0 && sec.platforms && sec.platforms.length > 0) {
    const firstDeck = sec.platforms[0];
    const deckY = firstDeck ? firstDeck.y : 510;
    const deckGrad = ctx.createLinearGradient(0, deckY, 0, deckY + 160);
    deckGrad.addColorStop(0, '#1e161b');
    deckGrad.addColorStop(0.14, '#130e12');
    deckGrad.addColorStop(1, '#09070b');
    ctx.fillStyle = deckGrad;
    ctx.fillRect(cam.x - 40, deckY, -cam.x + 44, Math.max(WORLD_H, bottomEdge) - deckY);
    ctx.fillStyle = sec.theme === 'overpass' ? '#494e66' : '#323c58';
    ctx.fillRect(cam.x - 40, deckY, -cam.x + 44, 3);
  }
  drawGates(ctx, sec, t);
  drawCheckpoints(ctx, sec, t);
  drawExitPortal(ctx, sec, t);
  drawSwitches(ctx, sec, t);
  drawAnchors(ctx, sec, t);
  drawEnergyCubes(ctx, sec, t);
  drawEnemies(ctx, sec, t);
  if (sec.boss) drawBoss(ctx, sec.boss, t);
  drawAfterimages(ctx, state);
  drawHookTether(ctx, state, t);
  drawPlayer(ctx, state, t);
  drawProjectiles(ctx, state);
  drawParticles(ctx, state);
  drawHookReticle(ctx, state, t);
  drawPopups(ctx, state);
  drawForegroundRebar(ctx, sec, cam, worldW);

  ctx.restore();

  // 3. Subtle Atmospheric Vignette & Mist Rim
  drawScreenVignette(ctx, sec.theme, worldW, worldH);

  ctx.restore();
}

/* ==========================================================================
   Sector 1 Backdrop: Misty Slate-Blue Skyscraper Ruins & Drooping Cranes
   ========================================================================== */
function drawOverpassBackdrop(ctx, cam, w, h, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#6a759d');
  sky.addColorStop(0.45, '#95a1c6');
  sky.addColorStop(0.82, '#b3bddc');
  sky.addColorStop(1, '#6f7ca4');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Far hazy skyline
  const farOff = -(cam.x * 0.14) % 420;
  ctx.fillStyle = 'rgba(92, 104, 145, 0.42)';
  for (let x = farOff - 420; x < w + 420; x += 140) {
    const idx = Math.abs(Math.round((x - farOff) / 140));
    const bh = 180 + ((idx * 73) % 210);
    const bw = 64 + ((idx * 37) % 54);
    ctx.fillRect(x, h - bh - 55, bw, bh + 80);
    // Jagged roof rebar silhouettes
    ctx.fillRect(x + 8, h - bh - 76, 5, 22);
    ctx.fillRect(x + bw - 16, h - bh - 72, 4, 18);
  }

  // Mid-far giant ruined skeletal skyscrapers & drooping construction cranes (haak_2.png motif!)
  const midOff = -(cam.x * 0.28) % 680;
  for (let base = midOff - 680; base < w + 680; base += 680) {
    drawSkeletalSkyscraper(ctx, base + 310, 42, 195, h - 20);
    drawBrokenCrane(ctx, base + 255, 65, h - 10);
    drawSkeletalSkyscraper(ctx, base + 565, 175, 105, h - 140);
  }

  // Layered drifting mist clouds
  for (let i = 0; i < 4; i++) {
    const mx = ((t * (12 + i * 5) - cam.x * (0.08 + i * 0.04)) % (w + 520)) - 260;
    const my = 150 + i * 115;
    const g = ctx.createRadialGradient(mx + 220, my, 20, mx + 220, my, 260);
    g.addColorStop(0, 'rgba(202, 214, 242, 0.30)');
    g.addColorStop(1, 'rgba(202, 214, 242, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(mx - 40, my - 130, 520, 260);
  }
}

function drawSkeletalSkyscraper(ctx, x, y, width, height) {
  ctx.save();
  ctx.fillStyle = 'rgba(66, 77, 118, 0.78)';
  ctx.fillRect(x, y, width, height);

  // Shattered hollow window bays (exposing sky behind)
  ctx.fillStyle = 'rgba(154, 166, 204, 0.65)';
  const cols = Math.max(3, Math.floor(width / 32));
  const colW = (width - 20) / cols;
  for (let row = 0; row < Math.floor(height / 34); row++) {
    const ry = y + 14 + row * 34;
    for (let c = 0; c < cols; c++) {
      if ((row * 7 + c * 13) % 5 === 0) continue;
      const rx = x + 10 + c * colW;
      ctx.fillRect(rx + 3, ry, colW - 9, 18);
    }
  }

  // Exposed horizontal steel slabs & dark structural ribs
  ctx.fillStyle = 'rgba(46, 55, 88, 0.72)';
  for (let row = 0; row < Math.floor(height / 34); row++) {
    ctx.fillRect(x - 4, y + row * 34 + 28, width + 8, 5);
  }
  ctx.restore();
}

function drawBrokenCrane(ctx, mastX, topY, bottomY) {
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 68, 108, 0.86)';
  ctx.lineWidth = 3;

  // Vertical lattice tower
  const mastW = 22;
  ctx.strokeRect(mastX, topY, mastW, bottomY - topY);
  ctx.beginPath();
  for (let y = topY; y < bottomY; y += 22) {
    ctx.moveTo(mastX, y);
    ctx.lineTo(mastX + mastW, y + 22);
    ctx.moveTo(mastX + mastW, y);
    ctx.lineTo(mastX, y + 22);
  }
  ctx.stroke();

  // Crane cab block
  ctx.fillStyle = 'rgba(52, 63, 102, 0.92)';
  ctx.fillRect(mastX - 10, topY + 72, mastW + 24, 24);

  // Bent / drooping broken lattice boom curving left (signature haak_2.png detail!)
  const boomY = topY + 108;
  ctx.beginPath();
  ctx.moveTo(mastX, boomY);
  ctx.lineTo(mastX - 96, boomY);
  ctx.quadraticCurveTo(mastX - 135, boomY + 6, mastX - 144, boomY + 56);
  ctx.lineTo(mastX - 144, boomY + 132);
  ctx.moveTo(mastX, boomY + 18);
  ctx.lineTo(mastX - 88, boomY + 18);
  ctx.quadraticCurveTo(mastX - 120, boomY + 22, mastX - 126, boomY + 62);
  ctx.lineTo(mastX - 126, boomY + 124);
  ctx.stroke();

  // Cross trusses along boom
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const bx = mastX - 20 - i * 20;
    ctx.moveTo(bx, boomY);
    ctx.lineTo(bx + 18, boomY + 18);
    ctx.moveTo(bx + 18, boomY);
    ctx.lineTo(bx, boomY + 18);
  }
  for (let j = 0; j < 3; j++) {
    const by = boomY + 60 + j * 22;
    ctx.moveTo(mastX - 144, by);
    ctx.lineTo(mastX - 126, by + 20);
  }
  ctx.stroke();
  ctx.restore();
}

/* ==========================================================================
   Sector 2 Backdrop: Dark Industrial Interior + Backlit Clerestory Windows
   ========================================================================== */
function drawSubstationBackdrop(ctx, cam, w, h, t) {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#0d1020');
  bg.addColorStop(0.32, '#1c223f');
  bg.addColorStop(0.7, '#15192e');
  bg.addColorStop(1, '#0b0c16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Bright backlit horizontal clerestory factory windows (haak_1.png!)
  const winOff = -(cam.x * 0.22) % 620;
  const winY = 98;
  const winH = 82;

  for (let bx = winOff - 620; bx < w + 620; bx += 620) {
    // Window glow halo
    const halo = ctx.createLinearGradient(0, winY - 22, 0, winY + winH + 64);
    halo.addColorStop(0, 'rgba(128, 162, 255, 0)');
    halo.addColorStop(0.35, 'rgba(148, 186, 255, 0.34)');
    halo.addColorStop(1, 'rgba(110, 144, 240, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(bx, winY - 22, 540, winH + 86);

    // Bright glass pane gradient
    const glass = ctx.createLinearGradient(0, winY, 0, winY + winH);
    glass.addColorStop(0, '#7c9cf0');
    glass.addColorStop(0.55, '#d5e8ff');
    glass.addColorStop(1, '#f4fbff');
    ctx.fillStyle = glass;
    ctx.fillRect(bx + 18, winY, 270, winH);
    ctx.fillRect(bx + 328, winY, 230, winH);

    // Mullions grid
    ctx.fillStyle = '#1b1d2e';
    ctx.fillRect(bx + 18, winY + winH * 0.5, 270, 3);
    ctx.fillRect(bx + 328, winY + winH * 0.5, 230, 3);
    for (let gx = 45; gx < 270; gx += 45) {
      ctx.fillRect(bx + 18 + gx, winY, 3, winH);
    }
    for (let gx = 46; gx < 230; gx += 46) {
      ctx.fillRect(bx + 328 + gx, winY, 3, winH);
    }

    // Diagonal volumetric cold-blue light shafts
    ctx.fillStyle = 'rgba(155, 192, 255, 0.08)';
    ctx.beginPath();
    ctx.moveTo(bx + 30, winY + winH);
    ctx.lineTo(bx + 280, winY + winH);
    ctx.lineTo(bx + 410, h);
    ctx.lineTo(bx + 120, h);
    ctx.closePath();
    ctx.fill();

    // Suspended dark industrial crane claw silhouette against window light
    const clawX = bx + 482;
    const sway = Math.sin(t * 1.4 + bx * 0.01) * 5;
    ctx.strokeStyle = '#171928';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(clawX, 0);
    ctx.lineTo(clawX + sway, winY + 46);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(clawX + sway, winY + 60, 12, Math.PI * 0.8, Math.PI * 2.2);
    ctx.stroke();

    // Thick structural concrete factory column crossing in front of window
    ctx.fillStyle = '#141524';
    ctx.fillRect(bx + 286, 0, 44, h);
    ctx.fillStyle = '#0c0c15';
    ctx.fillRect(bx + 392, 20, 42, 190);
  }

  // Hanging ceiling jagged rubble / rebar silhouette strip
  ctx.fillStyle = '#090910';
  ctx.fillRect(0, 0, w, 44);
  ctx.beginPath();
  ctx.moveTo(0, 44);
  const ceilOff = -(cam.x * 0.45) % 48;
  for (let x = ceilOff - 48; x < w + 48; x += 24) {
    const spike = 14 + Math.abs(Math.sin(x * 0.17)) * 24;
    ctx.lineTo(x + 12, 44 + spike);
    ctx.lineTo(x + 24, 44);
  }
  ctx.lineTo(w, 0);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fill();
}

/* ==========================================================================
   Sector 3 Backdrop: Vaulted Cyber Reactor Core
   ========================================================================== */
function drawReactorBackdrop(ctx, cam, w, h, t) {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#070a18');
  bg.addColorStop(0.5, '#131836');
  bg.addColorStop(1, '#0c0b18');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Backlit reactor vertical cooling bays & pulsing cyan energy conduits
  const off = -(cam.x * 0.24) % 460;
  const pulse = 0.65 + Math.sin(t * 2.8) * 0.25;
  for (let bx = off - 460; bx < w + 460; bx += 460) {
    // Tall backlit window slit
    const slit = ctx.createLinearGradient(0, 70, 0, h - 120);
    slit.addColorStop(0, 'rgba(84, 214, 255, 0.45)');
    slit.addColorStop(0.5, 'rgba(130, 165, 255, 0.28)');
    slit.addColorStop(1, 'rgba(255, 62, 127, 0.12)');
    ctx.fillStyle = slit;
    ctx.fillRect(bx + 70, 72, 110, h - 190);

    // Reactor rib bars
    ctx.fillStyle = '#0d1022';
    for (let gy = 100; gy < h - 120; gy += 46) {
      ctx.fillRect(bx + 66, gy, 118, 9);
    }

    // Broken crane silhouette & glowing conduit column
    ctx.fillStyle = '#11152c';
    ctx.fillRect(bx + 260, 0, 58, h);
    ctx.fillStyle = `rgba(87, 240, 255, ${0.38 * pulse})`;
    ctx.fillRect(bx + 286, 40, 6, h - 100);
    ctx.fillStyle = `rgba(255, 62, 127, ${0.28 * pulse})`;
    ctx.fillRect(bx + 272, 90, 3, h - 160);
  }
}

/* ==========================================================================
   World Geometry, Cables, Pits, Props
   ========================================================================== */
function drawSwitchConduits(ctx, sec, t) {
  ctx.save();
  for (const sw of sec.switches) {
    const gate = sec.gates.find((g) => g.id === sw.gateId);
    if (!gate) continue;
    ctx.strokeStyle = sw.activated ? 'rgba(92, 242, 255, 0.72)' : 'rgba(255, 178, 72, 0.36)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -t * 28;
    ctx.beginPath();
    ctx.moveTo(sw.x, sw.y);
    ctx.lineTo(gate.x + gate.w * 0.5, sw.y);
    ctx.lineTo(gate.x + gate.w * 0.5, gate.y + 12);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPits(ctx, sec, t) {
  for (const pit of sec.pits) {
    if (pit.kind === 'acid') {
      // Toxic bubbling emerald-cyan acid pit + underglow
      const glow = ctx.createLinearGradient(0, pit.y - 46, 0, pit.y + pit.h);
      glow.addColorStop(0, 'rgba(98, 255, 130, 0)');
      glow.addColorStop(0.55, 'rgba(72, 232, 118, 0.36)');
      glow.addColorStop(1, 'rgba(22, 112, 62, 0.92)');
      ctx.fillStyle = glow;
      ctx.fillRect(pit.x, pit.y - 46, pit.w, pit.h + 46);

      ctx.fillStyle = '#32d976';
      ctx.beginPath();
      ctx.moveTo(pit.x, pit.y + pit.h);
      for (let x = pit.x; x <= pit.x + pit.w; x += 16) {
        const wave = Math.sin(t * 4.5 + x * 0.06) * 4;
        ctx.lineTo(x, pit.y + 6 + wave);
      }
      ctx.lineTo(pit.x + pit.w, pit.y + pit.h);
      ctx.closePath();
      ctx.fill();

      // Surface foam bubbles
      ctx.fillStyle = '#b4ffbf';
      for (let x = pit.x + 14; x < pit.x + pit.w - 10; x += 38) {
        const r = 2 + Math.abs(Math.sin(t * 3 + x)) * 3.5;
        ctx.beginPath();
        ctx.arc(x, pit.y + 7 - Math.abs(Math.cos(t * 2.5 + x)) * 5, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Furnace chasm orange-crimson underglow (haak_1.png!)
      const glow = ctx.createLinearGradient(0, pit.y - 110, 0, pit.y + pit.h);
      glow.addColorStop(0, 'rgba(255, 92, 34, 0)');
      glow.addColorStop(0.65, 'rgba(255, 84, 34, 0.34)');
      glow.addColorStop(1, 'rgba(180, 32, 18, 0.92)');
      ctx.fillStyle = glow;
      ctx.fillRect(pit.x, pit.y - 110, pit.w, pit.h + 110);

      // Jagged crimson-lit bottom spikes
      ctx.fillStyle = '#18090c';
      ctx.beginPath();
      ctx.moveTo(pit.x, pit.y + pit.h);
      for (let x = pit.x; x < pit.x + pit.w; x += 22) {
        ctx.lineTo(x + 11, pit.y - 8);
        ctx.lineTo(x + 22, pit.y + 12);
      }
      ctx.lineTo(pit.x + pit.w, pit.y + pit.h);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawAmbientSparks(ctx, state) {
  for (const sp of state.ambientSparks) {
    ctx.fillStyle = sp.kind === 'furnace'
      ? `rgba(255, 164, 62, ${sp.alpha})`
      : `rgba(128, 255, 152, ${sp.alpha * 0.72})`;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHangingCables(ctx, sec, t) {
  ctx.save();
  // Decorative swaying crimson-pink neon cables across top of Substation/Reactor (haak_1.png!)
  if (sec.theme === 'substation' || sec.theme === 'reactor') {
    for (let x = 120; x < sec.width; x += 480) {
      const sway = Math.sin(t * 2.1 + x * 0.01) * 10;
      // Dark sagging conduit
      ctx.strokeStyle = '#171522';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x - 10, 26);
      ctx.quadraticCurveTo(x + 68 + sway * 0.5, 220, x + 150, 34);
      ctx.stroke();

      // Glowing crimson-pink catenary power loop
      ctx.beginPath();
      ctx.moveTo(x - 35, 22);
      ctx.quadraticCurveTo(x + 28 + sway, 246, x + 98, 28);
      ctx.strokeStyle = 'rgba(255, 56, 120, 0.28)';
      ctx.lineWidth = 6.5;
      ctx.stroke();
      ctx.strokeStyle = '#ff4d88';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
  }

  // Interactive electrified hazard cables
  for (const cab of sec.cables) {
    const st = isCableLive(cab, t);
    const sway = Math.sin(t * 3.1 + (cab.phase || 0)) * 5;

    ctx.strokeStyle = '#1c1826';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cab.x, cab.y1);
    ctx.quadraticCurveTo(cab.x + sway, (cab.y1 + cab.y2) * 0.5, cab.x, cab.y2);
    ctx.stroke();

    if (st.live || st.warning || !cab.hazard) {
      const color = st.live ? '#ff3373' : st.warning ? '#ffb84d' : 'rgba(255, 62, 127, 0.55)';
      ctx.save();
      ctx.beginPath();
      const segs = 12;
      for (let i = 0; i <= segs; i++) {
        const f = i / segs;
        const y = cab.y1 + (cab.y2 - cab.y1) * f;
        const jitter = st.live ? (Math.random() - 0.5) * 14 : Math.sin(f * Math.PI) * sway;
        if (i === 0) ctx.moveTo(cab.x, y);
        else ctx.lineTo(cab.x + jitter, y);
      }
      ctx.strokeStyle = color;
      ctx.globalAlpha = st.live ? 0.3 : 0.22;
      ctx.lineWidth = st.live ? 9 : 4.6;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = st.live ? 3.2 : 1.8;
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawPlatforms(ctx, sec, t) {
  for (const pl of sec.platforms) {
    // Solid dark obsidian concrete pier / steel girder
    const grad = ctx.createLinearGradient(pl.x, pl.y, pl.x, pl.y + Math.min(pl.h, 160));
    grad.addColorStop(0, '#1e161b');
    grad.addColorStop(0.14, '#130e12');
    grad.addColorStop(1, '#09070b');
    ctx.fillStyle = grad;
    ctx.fillRect(pl.x, pl.y, pl.w, pl.h);

    // Subtle cool-slate top rim edge highlight
    ctx.fillStyle = sec.theme === 'overpass' ? '#494e66' : '#323c58';
    ctx.fillRect(pl.x, pl.y, pl.w, 3);

    // Girder truss detailing for suspended beams
    if (pl.girder) {
      ctx.strokeStyle = '#2d2938';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = pl.x + 8; x < pl.x + pl.w - 16; x += 24) {
        ctx.moveTo(x, pl.y + 4);
        ctx.lineTo(x + 16, pl.y + pl.h - 3);
        ctx.moveTo(x + 16, pl.y + 4);
        ctx.lineTo(x, pl.y + pl.h - 3);
      }
      ctx.stroke();
    }

    // Concrete T-pier architectural lip when tall pier
    if (!pl.girder && !pl.concreteWall && pl.h >= 160) {
      ctx.fillStyle = '#0c080c';
      ctx.fillRect(pl.x + 16, pl.y + 34, Math.max(0, pl.w - 32), pl.h - 34);
      ctx.fillStyle = '#241b22';
      ctx.fillRect(pl.x, pl.y + 28, pl.w, 4);
    }

    // Protruding broken rebar spikes along chasm edges (haak_1.png!)
    if (pl.rebarRight) {
      ctx.fillStyle = '#140f14';
      for (let ry = pl.y + 18; ry < pl.y + Math.min(pl.h - 14, 150); ry += 22) {
        const len = 14 + ((ry * 7) % 18);
        ctx.beginPath();
        ctx.moveTo(pl.x + pl.w, ry);
        ctx.lineTo(pl.x + pl.w + len, ry + 4);
        ctx.lineTo(pl.x + pl.w, ry + 8);
        ctx.closePath();
        ctx.fill();
      }
    }
    if (pl.rebarLeft) {
      ctx.fillStyle = '#140f14';
      for (let ry = pl.y + 18; ry < pl.y + Math.min(pl.h - 14, 150); ry += 22) {
        const len = 14 + ((ry * 11) % 18);
        ctx.beginPath();
        ctx.moveTo(pl.x, ry);
        ctx.lineTo(pl.x - len, ry + 4);
        ctx.lineTo(pl.x, ry + 8);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Crisp Steel Guardrail Railing on top (exact match to both screenshots!)
    if (pl.railing) {
      const railH = 22;
      ctx.strokeStyle = '#26212c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(pl.x + 4, pl.y - railH);
      ctx.lineTo(pl.x + pl.w - 4, pl.y - railH);
      ctx.moveTo(pl.x + 4, pl.y - railH * 0.5);
      ctx.lineTo(pl.x + pl.w - 4, pl.y - railH * 0.5);
      for (let rx = pl.x + 6; rx <= pl.x + pl.w - 6; rx += 38) {
        ctx.moveTo(rx, pl.y);
        ctx.lineTo(rx, pl.y - railH - 2);
      }
      ctx.stroke();

      // Draped black-and-yellow hazard caution tape (haak_2.png signature detail!)
      if (pl.hazardTape) {
        const sway = Math.sin(t * 2.4 + pl.x * 0.02) * 3;
        ctx.save();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#d8b63a';
        ctx.beginPath();
        ctx.moveTo(pl.x + 44, pl.y - railH + 2);
        ctx.quadraticCurveTo(pl.x + Math.min(pl.w - 60, 145), pl.y - 6 + sway, pl.x + Math.min(pl.w - 24, 240), pl.y - railH + 2);
        ctx.stroke();

        ctx.strokeStyle = '#181416';
        ctx.setLineDash([7, 7]);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Dark industrial cargo crates on ledges
    if (pl.crates) {
      for (const cr of pl.crates) {
        ctx.fillStyle = '#1a151e';
        ctx.fillRect(cr.x, pl.y - cr.h, cr.w, cr.h);
        ctx.strokeStyle = '#332b3c';
        ctx.lineWidth = 2;
        ctx.strokeRect(cr.x + 1, pl.y - cr.h + 1, cr.w - 2, cr.h - 2);
        ctx.beginPath();
        ctx.moveTo(cr.x + 6, pl.y - cr.h + 8);
        ctx.lineTo(cr.x + cr.w - 6, pl.y - cr.h + 8);
        ctx.stroke();
      }
    }
  }
}

function drawGates(ctx, sec, t) {
  for (const g of sec.gates) {
    const h = g.h * (1 - g.openProgress);
    if (h <= 4) continue;
    ctx.save();
    ctx.fillStyle = '#191826';
    ctx.fillRect(g.x, g.y, g.w, h);
    ctx.strokeStyle = g.open ? '#5cf2ff' : '#ff3d7b';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(g.x + 1, g.y + 1, g.w - 2, h - 2);

    // Pulsing horizontal security laser bars
    const glow = 0.55 + Math.sin(t * 7) * 0.35;
    ctx.fillStyle = g.open ? `rgba(92,242,255,${glow})` : `rgba(255,61,123,${glow})`;
    for (let y = g.y + 16; y < g.y + h - 8; y += 22) {
      ctx.fillRect(g.x + 5, y, g.w - 10, 4);
    }
    ctx.restore();
  }
}

function drawCheckpoints(ctx, sec, t) {
  for (const cp of sec.checkpoints) {
    ctx.save();
    ctx.fillStyle = '#1c2034';
    ctx.fillRect(cp.x - 10, cp.y - 46, 20, 46);
    const active = cp.active;
    const col = active ? '#5cf2ff' : '#6378a8';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.strokeRect(cp.x - 10, cp.y - 46, 20, 46);

    const bob = Math.sin(t * 4) * 3;
    window.GamesParkGraphics?.drawGlow(ctx, cp.x, cp.y - 56 + bob, active ? 24 : 12, col, active ? 0.55 : 0.28);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(cp.x, cp.y - 68 + bob);
    ctx.lineTo(cp.x + 8, cp.y - 56 + bob);
    ctx.lineTo(cp.x, cp.y - 44 + bob);
    ctx.lineTo(cp.x - 8, cp.y - 56 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawExitPortal(ctx, sec, t) {
  const ex = sec.exit;
  if (!ex) return;
  ctx.save();
  const unlocked = ex.unlocked;
  const col = unlocked ? '#5cf2ff' : '#ff477e';
  // Steel gate arch
  ctx.fillStyle = '#141729';
  ctx.fillRect(ex.x - 32, ex.y - 86, 64, 86);
  ctx.strokeStyle = col;
  ctx.lineWidth = 3;
  ctx.strokeRect(ex.x - 30, ex.y - 84, 60, 84);

  // Swirling portal energy field
  const grad = ctx.createRadialGradient(ex.x, ex.y - 42, 4, ex.x, ex.y - 42, 34);
  grad.addColorStop(0, unlocked ? 'rgba(216, 253, 255, 0.95)' : 'rgba(255, 95, 145, 0.5)');
  grad.addColorStop(0.6, unlocked ? 'rgba(62, 198, 255, 0.5)' : 'rgba(130, 24, 62, 0.35)');
  grad.addColorStop(1, 'rgba(10, 20, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(ex.x - 28, ex.y - 80, 56, 78);

  // Pulsing chevron arrow above portal
  if (unlocked) {
    const bob = Math.sin(t * 5) * 4;
    ctx.strokeStyle = '#a8fbff';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(ex.x - 10, ex.y - 98 + bob);
    ctx.lineTo(ex.x, ex.y - 108 + bob);
    ctx.lineTo(ex.x + 10, ex.y - 98 + bob);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSwitches(ctx, sec, t) {
  for (const sw of sec.switches) {
    ctx.save();
    const col = sw.activated ? '#5cf2ff' : '#ffbe44';
    ctx.fillStyle = '#191d30';
    ctx.fillRect(sw.x - 16, sw.y - 16, 32, 32);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    ctx.strokeRect(sw.x - 16, sw.y - 16, 32, 32);

    // Pull lever ring
    const pullOffset = sw.activated ? 10 : Math.sin(t * 5) * 2;
    window.GamesParkGraphics?.drawGlow(ctx, sw.x, sw.y + pullOffset, 18, col, 0.48);
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y + pullOffset, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawAnchors(ctx, sec, t) {
  for (const a of sec.anchors) {
    ctx.save();
    ctx.translate(a.x, a.y);
    const pulse = 1 + Math.sin(t * 5.2 + a.x * 0.03) * 0.14;

    // Outer ambient cyan ring
    ctx.strokeStyle = 'rgba(92, 242, 255, 0.34)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 17 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating glowing diamond frame
    window.GamesParkGraphics?.drawGlow(ctx, 0, 0, 22, '#5cf2ff', 0.45);
    ctx.rotate(t * 1.1);
    ctx.strokeStyle = '#75f6ff';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(-9, -9, 18, 18);

    ctx.fillStyle = '#e8feff';
    ctx.fillRect(-3.5, -3.5, 7, 7);
    ctx.restore();
  }
}

function drawEnergyCubes(ctx, sec, t) {
  for (const c of sec.cubes) {
    if (c.collected) continue;
    const bob = Math.sin(t * 3.4 + c.x * 0.02) * 6;
    const x = c.x;
    const y = c.y + bob;
    const s = 13;

    ctx.save();
    ctx.translate(x, y);

    // Translucent cyan-white bloom halo (exact haak_2.png Energy Cube look!)
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
    halo.addColorStop(0, 'rgba(215, 250, 255, 0.72)');
    halo.addColorStop(0.5, 'rgba(116, 224, 255, 0.25)');
    halo.addColorStop(1, 'rgba(116, 224, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();

    // Isometric 3D faceted glowing Energy Cube
    ctx.rotate(Math.sin(t * 1.6 + c.x) * 0.14);
    // Top face
    ctx.fillStyle = 'rgba(240, 253, 255, 0.94)';
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.9, -s * 0.45);
    ctx.lineTo(0, s * 0.1);
    ctx.lineTo(-s * 0.9, -s * 0.45);
    ctx.closePath();
    ctx.fill();

    // Left face
    ctx.fillStyle = 'rgba(176, 232, 255, 0.85)';
    ctx.beginPath();
    ctx.moveTo(-s * 0.9, -s * 0.45);
    ctx.lineTo(0, s * 0.1);
    ctx.lineTo(0, s * 1.05);
    ctx.lineTo(-s * 0.9, s * 0.5);
    ctx.closePath();
    ctx.fill();

    // Right face
    ctx.fillStyle = 'rgba(128, 206, 248, 0.88)';
    ctx.beginPath();
    ctx.moveTo(s * 0.9, -s * 0.45);
    ctx.lineTo(0, s * 0.1);
    ctx.lineTo(0, s * 1.05);
    ctx.lineTo(s * 0.9, s * 0.5);
    ctx.closePath();
    ctx.fill();

    // Crisp bright edges
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.9, -s * 0.45);
    ctx.lineTo(s * 0.9, s * 0.5);
    ctx.lineTo(0, s * 1.05);
    ctx.lineTo(-s * 0.9, s * 0.5);
    ctx.lineTo(-s * 0.9, -s * 0.45);
    ctx.closePath();
    ctx.stroke();

    ctx.restore();
  }
}

/* ==========================================================================
   Enemies & Reactor Warden Boss
   ========================================================================== */
function drawEnemies(ctx, sec, t) {
  for (const e of sec.enemies) {
    if (!e.alive) continue;
    ctx.save();
    if (e.type === 'drone') {
      const y = e.y + Math.sin(e.bob || 0) * 8;
      // Scanner cone
      if (e.stunTimer <= 0) {
        const dir = e.vx >= 0 ? 1 : -1;
        ctx.fillStyle = 'rgba(255, 58, 108, 0.13)';
        ctx.beginPath();
        ctx.moveTo(e.x, y + 6);
        ctx.lineTo(e.x + dir * 75, y + 72);
        ctx.lineTo(e.x + dir * 20, y + 84);
        ctx.closePath();
        ctx.fill();
      }
      // Drone chassis
      ctx.fillStyle = e.hurtTimer > 0 ? '#ffffff' : '#171c30';
      ctx.strokeStyle = e.stunTimer > 0 ? '#5cf2ff' : '#ff407b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(e.x - 22, y - 4);
      ctx.lineTo(e.x - 10, y - 16);
      ctx.lineTo(e.x + 10, y - 16);
      ctx.lineTo(e.x + 22, y - 4);
      ctx.lineTo(e.x + 14, y + 12);
      ctx.lineTo(e.x - 14, y + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Optic core eye
      const droneEyeCol = e.stunTimer > 0 ? '#5cf2ff' : '#ff3d73';
      const droneEyeX = e.x + (e.vx >= 0 ? 5 : -5);
      window.GamesParkGraphics?.drawGlow(ctx, droneEyeX, y - 2, 14, droneEyeCol, 0.5);
      ctx.fillStyle = droneEyeCol;
      ctx.beginPath();
      ctx.arc(droneEyeX, y - 2, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Electric stun arcs
      if (e.stunTimer > 0) drawStunArcs(ctx, e.x, y, 22, t);
    } else if (e.type === 'turret') {
      // Armored deck turret
      ctx.fillStyle = e.hurtTimer > 0 ? '#ffffff' : '#191a2a';
      ctx.strokeStyle = e.stunTimer > 0 ? '#5cf2ff' : '#586894';
      ctx.lineWidth = 2;
      ctx.fillRect(e.x - 18, e.y - 24, 36, 24);
      ctx.strokeRect(e.x - 18, e.y - 24, 36, 24);
      // Turret dome + cannon barrel
      ctx.beginPath();
      ctx.arc(e.x, e.y - 24, 14, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#252b44';
      ctx.fillRect(e.facing > 0 ? e.x + 4 : e.x - 26, e.y - 30, 22, 7);
      // Laser eye
      const turretEyeCol = e.stunTimer > 0 ? '#5cf2ff' : '#ff4070';
      const turretEyeX = e.x + e.facing * 7;
      window.GamesParkGraphics?.drawGlow(ctx, turretEyeX, e.y - 26, 12, turretEyeCol, 0.48);
      ctx.fillStyle = turretEyeCol;
      ctx.beginPath();
      ctx.arc(turretEyeX, e.y - 26, 3.8, 0, Math.PI * 2);
      ctx.fill();
      if (e.stunTimer > 0) drawStunArcs(ctx, e.x, e.y - 20, 22, t);
    }
    ctx.restore();
  }
}

function drawStunArcs(ctx, x, y, r, t) {
  ctx.strokeStyle = '#6cf7ff';
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 3; i++) {
    const a = t * 14 + i * 2.1;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    ctx.lineTo(x + Math.cos(a + 0.5) * (r * 0.5), y + Math.sin(a + 0.5) * (r * 0.5));
    ctx.lineTo(x + Math.cos(a + 1.2) * r, y + Math.sin(a + 1.2) * r);
    ctx.stroke();
  }
}

function drawBoss(ctx, b, t) {
  if (b.defeated && b.deathTimer <= 0) return;
  ctx.save();

  // Sweep telegraph warning beam across the arena!
  if (b.phase === 'telegraph_sweep') {
    const flash = 0.35 + Math.abs(Math.sin(t * 24)) * 0.45;
    ctx.fillStyle = `rgba(255, 48, 108, ${flash * 0.35})`;
    ctx.fillRect(1780, b.sweepY - 26, 1080, 52);
    ctx.strokeStyle = `rgba(255, 92, 138, ${flash})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(1780, b.sweepY);
    ctx.lineTo(2860, b.sweepY);
    ctx.stroke();
  }

  ctx.translate(b.x, b.y);
  const flashWhite = b.hurtTimer > 0;

  // Outer rotating reactor turbine ring
  ctx.save();
  ctx.rotate(t * (b.phase === 'stunned' ? 0.5 : 2.4));
  ctx.strokeStyle = b.coreExposed ? '#5cf2ff' : '#ff3d7b';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.arc(0, 0, 54, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Armored dark chassis & shoulder pods
  ctx.fillStyle = flashWhite ? '#ffffff' : '#14172b';
  ctx.strokeStyle = b.phase === 'stunned' ? '#ffe159' : '#4a5d8f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-46, -24);
  ctx.lineTo(-22, -46);
  ctx.lineTo(22, -46);
  ctx.lineTo(46, -24);
  ctx.lineTo(38, 36);
  ctx.lineTo(0, 50);
  ctx.lineTo(-38, 36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing core (cyan Exposed Grapple Core vs crimson battle visor)
  const coreCol = b.coreExposed ? '#5cf2ff' : b.phase === 'stunned' ? '#ffe159' : '#ff336f';
  window.GamesParkGraphics?.drawGlow(ctx, 0, 0, b.coreExposed ? 42 : 26, coreCol, b.coreExposed ? 0.65 : 0.48);
  ctx.fillStyle = coreCol;
  ctx.beginPath();
  ctx.arc(0, 0, b.coreExposed ? 18 + Math.sin(t * 14) * 3 : 13, 0, Math.PI * 2);
  ctx.fill();

  if (b.coreExposed) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-14, -14, 28, 28);
  }

  if (b.phase === 'stunned') {
    drawStunArcs(ctx, 0, 0, 48, t);
  }
  ctx.restore();
}

/* ==========================================================================
   Protagonist HAAK, Cobalt Cape, Plasma Slash & Grapple Tether
   ========================================================================== */
function drawAfterimages(ctx, state) {
  for (const a of state.afterimages) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, a.alpha * 0.55);
    ctx.fillStyle = a.color;
    ctx.fillRect(a.x + 2, a.y + 4, 20, 36);
    ctx.beginPath();
    ctx.arc(a.x + 12, a.y + 9, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawHookTether(ctx, state, t) {
  const p = state.player;
  if (!p.hook.active) return;
  const sx = p.x + p.w * 0.5 + p.facing * 6;
  const sy = p.y + 18;
  const tx = p.hook.targetX;
  const ty = p.hook.targetY;

  ctx.save();
  // Electric neon-pink outer arc wave
  ctx.beginPath();
  const steps = 14;
  const dx = tx - sx;
  const dy = ty - sy;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const wave = Math.sin(f * Math.PI * 4 + t * 32) * Math.sin(f * Math.PI) * 9;
    const px = sx + dx * f + nx * wave;
    const py = sy + dy * f + ny * wave;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.strokeStyle = 'rgba(255, 68, 136, 0.32)';
  ctx.lineWidth = 7.5;
  ctx.stroke();
  ctx.strokeStyle = '#ff4488';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Inner brilliant cyan-white tether beam
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx, ty);
  ctx.strokeStyle = 'rgba(92, 242, 255, 0.32)';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = '#9cfaff';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Energy claw latch burst at target
  window.GamesParkGraphics?.drawGlow(ctx, tx, ty, 18, '#5cf2ff', 0.55);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(tx, ty, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, state, t) {
  const p = state.player;
  if (p.invulnTimer > 0 && Math.floor(t * 20) % 2 === 0 && p.dashTimer <= 0) {
    return;
  }

  ctx.save();
  const cx = p.x + p.w * 0.5;
  const cy = p.y + p.h * 0.5;
  const dir = p.wallSlide !== 0 ? -p.wallSlide : p.facing;

  // 1. Flowing Cobalt-Blue Cape (signature haak_2.png element!)
  const nodes = p.cape;
  if (nodes && nodes.length >= 4) {
    const capeGrad = ctx.createLinearGradient(nodes[0].x, nodes[0].y, nodes[5].x, nodes[5].y);
    capeGrad.addColorStop(0, '#4f7aff');
    capeGrad.addColorStop(0.55, '#2b49ad');
    capeGrad.addColorStop(1, '#192a70');

    ctx.fillStyle = capeGrad;
    ctx.beginPath();
    ctx.moveTo(nodes[0].x, nodes[0].y - 3);
    for (let i = 1; i < nodes.length; i++) {
      ctx.lineTo(nodes[i].x, nodes[i].y - (1.8 + i * 0.9));
    }
    for (let i = nodes.length - 1; i >= 0; i--) {
      ctx.lineTo(nodes[i].x - dir * (2 + i * 1.4), nodes[i].y + (5 + i * 2.2));
    }
    ctx.closePath();
    ctx.fill();

    // Bright cobalt-cyan cape highlight edge
    ctx.strokeStyle = 'rgba(138, 184, 255, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(nodes[0].x, nodes[0].y - 2);
    for (let i = 1; i < nodes.length; i++) {
      ctx.lineTo(nodes[i].x, nodes[i].y - (1.6 + i * 0.8));
    }
    ctx.stroke();
  }

  // 2. Agile Hooded Explorer Silhouette
  const runCycle = p.onGround && Math.abs(p.vx) > 25 ? Math.sin(p.animTime * 15) : 0;
  const bodyLean = p.dashTimer > 0 ? dir * 0.25 : p.wallSlide !== 0 ? 0 : (p.vx / 325) * 0.12;

  ctx.save();
  ctx.translate(cx, p.y + (p.crouching ? 24 : 18));
  if (p.crouching) {
    ctx.scale(1.06, 0.78);
  }
  ctx.rotate(bodyLean);

  // Legs
  ctx.strokeStyle = '#0c0d14';
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (p.wallSlide !== 0) {
    // Clinging pose matching haak_2.png!
    ctx.moveTo(0, 8);
    ctx.lineTo(p.wallSlide * 7, 15);
    ctx.lineTo(p.wallSlide * 4, 23);
    ctx.moveTo(0, 8);
    ctx.lineTo(-p.wallSlide * 5, 18);
    ctx.lineTo(-p.wallSlide * 9, 25);
  } else if (!p.onGround) {
    ctx.moveTo(-2, 8);
    ctx.lineTo(-dir * 8, 18);
    ctx.lineTo(-dir * 12, 23);
    ctx.moveTo(2, 8);
    ctx.lineTo(dir * 7, 16);
    ctx.lineTo(dir * 4, 24);
  } else {
    ctx.moveTo(-1, 8);
    ctx.lineTo(-runCycle * 10, 23);
    ctx.moveTo(1, 8);
    ctx.lineTo(runCycle * 10, 23);
  }
  ctx.stroke();

  // Torso silhouette
  ctx.fillStyle = '#0c0d14';
  ctx.beginPath();
  ctx.roundRect(-6.5, -5, 13, 16, 4);
  ctx.fill();

  // Arm / Grappling gauntlet arm
  ctx.strokeStyle = '#121522';
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  if (p.wallSlide !== 0) {
    ctx.moveTo(0, -3);
    ctx.lineTo(p.wallSlide * 11, -11);
  } else {
    ctx.moveTo(dir * 2, -2);
    ctx.lineTo(dir * 11, p.hook.active ? -6 : 4);
  }
  ctx.stroke();

  // Glowing gauntlet emitter spark on wrist
  ctx.fillStyle = '#5cf2ff';
  ctx.beginPath();
  ctx.arc(p.wallSlide !== 0 ? p.wallSlide * 11 : dir * 11, p.wallSlide !== 0 ? -11 : (p.hook.active ? -6 : 4), 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Hooded head
  ctx.fillStyle = '#0b0c12';
  ctx.beginPath();
  ctx.arc(dir * 1, -11, 8.2, 0, Math.PI * 2);
  ctx.fill();
  // Pointed hood tail
  ctx.beginPath();
  ctx.moveTo(-dir * 5, -16);
  ctx.lineTo(-dir * 12, -10);
  ctx.lineTo(-dir * 3, -6);
  ctx.closePath();
  ctx.fill();

  // Glowing yellow-amber / cyan visor eyes (matching both screenshots!)
  const eyeCol = p.hook.active || p.slashTimer > 0 ? '#68f8ff' : '#ffe44d';
  window.GamesParkGraphics?.drawGlow(ctx, dir * 5.2, -11.5, 11, eyeCol, 0.45);
  ctx.fillStyle = eyeCol;
  ctx.beginPath();
  ctx.ellipse(dir * 5.2, -11.5, 2.7, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // 3. Glowing Cyan Plasma Blade Slash Crescent Arc
  if (p.slashTimer > 0) {
    const progress = 1 - p.slashTimer / 0.15;
    const baseAngle = Math.atan2(p.slashDirY, p.slashDirX || p.facing);
    const sweepDir = p.slashCombo === 1 ? -1 : 1;
    const startA = baseAngle - sweepDir * 1.15;
    const endA = baseAngle + sweepDir * (1.25 * Math.min(1, progress * 1.6));

    ctx.save();
    ctx.translate(cx + p.slashDirX * 14, cy + p.slashDirY * 14);
    ctx.globalAlpha = Math.max(0, 1 - progress * 0.72);

    // Outer plasma glow wake
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 44, Math.min(startA, endA), Math.max(startA, endA));
    ctx.strokeStyle = 'rgba(92, 242, 255, 0.3)';
    ctx.lineWidth = 24 * (1 - progress * 0.45);
    ctx.stroke();
    ctx.strokeStyle = '#3395ff';
    ctx.lineWidth = 14 * (1 - progress * 0.45);
    ctx.stroke();

    // Inner razor-white cyan blade core
    ctx.strokeStyle = '#e8ffff';
    ctx.lineWidth = 5.5 * (1 - progress * 0.4);
    ctx.beginPath();
    ctx.arc(0, 0, 48, Math.min(startA, endA), Math.max(startA, endA));
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawProjectiles(ctx, state) {
  for (const pr of state.projectiles) {
    ctx.save();
    const col = pr.fromPlayer ? '#5cf2ff' : '#ff4070';
    window.GamesParkGraphics?.drawGlow(ctx, pr.x, pr.y, pr.fromPlayer ? 18 : 15, col, 0.55);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, pr.fromPlayer ? 7 : 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = a;
    ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
}

function drawHookReticle(ctx, state, t) {
  const target = state.bestHookTarget;
  if (!target || state.player.hook.active) return;

  ctx.save();
  ctx.translate(target.x, target.y);
  const pulse = 1 + Math.sin(t * 9) * 0.1;
  const col = target.kind === 'switch' ? '#ffde59' : target.kind === 'boss' ? '#5cf2ff' : target.kind === 'enemy' ? '#ff5c93' : '#5cf2ff';

  ctx.strokeStyle = col;
  const r = 18 * pulse;
  // 4 corner targeting brackets
  const len = 6;
  ctx.beginPath();
  ctx.moveTo(-r, -r + len); ctx.lineTo(-r, -r); ctx.lineTo(-r + len, -r);
  ctx.moveTo(r - len, -r); ctx.lineTo(r, -r); ctx.lineTo(r, -r + len);
  ctx.moveTo(r, r - len); ctx.lineTo(r, r); ctx.lineTo(r - len, r);
  ctx.moveTo(-r + len, r); ctx.lineTo(-r, r); ctx.lineTo(-r, r - len);
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = col;
  ctx.font = '800 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const tag = target.kind === 'switch' ? 'PULL [E]' : target.kind === 'boss' ? 'RIP CORE [E]' : target.kind === 'enemy' ? 'ZAP [E]' : 'HOOK [E]';
  ctx.fillText(tag, 0, -r - 6);
  ctx.restore();
}

function drawPopups(ctx, state) {
  ctx.save();
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const pop of state.popups) {
    ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
    ctx.fillStyle = '#070b14';
    ctx.fillText(pop.text, pop.x + 1, pop.y + 1);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.restore();
}

function drawForegroundRebar(ctx, sec, cam, worldW) {
  // Subtle foreground jagged silhouette rebar along very bottom framing (haak_2.png foreground edge!)
  ctx.save();
  ctx.fillStyle = '#070609';
  const startX = Math.floor(cam.x / 36) * 36 - 36;
  const endX = cam.x + worldW + 72;
  ctx.beginPath();
  ctx.moveTo(startX, WORLD_H + 20);
  for (let x = startX; x <= endX; x += 36) {
    const h = 10 + Math.abs(Math.sin(x * 0.09)) * 20;
    ctx.lineTo(x + 12, WORLD_H - h);
    ctx.lineTo(x + 24, WORLD_H - 4);
  }
  ctx.lineTo(endX, WORLD_H + 20);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  void sec;
}

function drawScreenVignette(ctx, theme, w, h) {
  if (window.GamesParkGraphics?.drawCinematicGrade) {
    window.GamesParkGraphics.drawCinematicGrade(ctx, w, h, theme === 'overpass' ? 'default' : 'neon-night');
    return;
  }
  const g = ctx.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, theme === 'overpass' ? 'rgba(10, 14, 28, 0.34)' : 'rgba(4, 6, 14, 0.56)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}
