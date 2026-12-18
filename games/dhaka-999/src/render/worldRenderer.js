import { ROAD, PALETTE, WORLD_METERS_PER_UNIT } from '../config/constants.js';
import { SHOP_SIGNS } from '../config/i18n.js';

function hashInt(n) {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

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

export function createWorldRenderer() {
  let smoothCameraX = 0;

  function computeCamera(state, width, height) {
    const minPlayWidth = ROAD.width + ROAD.sidewalkWidth * 2 + 12; // ~528 logical px
    const portrait = height > width;
    let scale = width / minPlayWidth;
    if (!portrait) {
      scale = Math.min(Math.max(width / 980, height / 760), 1.38);
      if (width / scale < minPlayWidth) {
        scale = width / minPlayWidth;
      }
    } else {
      scale = Math.max(0.66, Math.min(scale, 1.15));
    }

    const hospital = state.hospital;
    const distToHospital = hospital ? Math.abs(hospital.y - state.ambulance.y) : 9999;
    let targetCamX = 0;
    if (hospital && distToHospital < 1200) {
      const blend = Math.max(0, Math.min(1, (1200 - distToHospital) / 680));
      const neededShift = width / scale < 740 ? -138 : -118;
      targetCamX = neededShift * blend;
    }
    if (state.ambulance.x < -175) {
      targetCamX = Math.min(targetCamX, -142);
    }
    smoothCameraX += (targetCamX - smoothCameraX) * 0.11;

    const shortLandscape = !portrait && height < 460;
    const anchorScreenY = height * (portrait ? 0.63 : shortLandscape ? 0.60 : 0.68);
    const camY = state.camera ? state.camera.y : state.ambulance.y;
    const shakeX = state.camera ? state.camera.shakeX || 0 : 0;
    const shakeY = state.camera ? state.camera.shakeY || 0 : 0;

    return {
      scale,
      camX: smoothCameraX + shakeX,
      camY: camY + shakeY,
      anchorScreenY,
      screenCenterX: width * 0.5,
      worldToScreenX(wx) {
        return width * 0.5 + (wx - (smoothCameraX + shakeX)) * scale;
      },
      worldToScreenY(wy) {
        return anchorScreenY - (wy - (camY + shakeY)) * scale;
      },
      visibleMinY: camY - (height - anchorScreenY) / scale - 260,
      visibleMaxY: camY + anchorScreenY / scale + 320,
      visibleMinX: smoothCameraX - (width * 0.5) / scale - 180,
      visibleMaxX: smoothCameraX + (width * 0.5) / scale + 180,
    };
  }

  function isBridgeY(stage, wy) {
    if (!stage?.theme?.hasRiverBridge) return false;
    const len = stage.roadLengthUnits || 8000;
    const startY = len * (stage.theme.bridgeStartRatio ?? 0.16);
    const endY = len * (stage.theme.bridgeEndRatio ?? 0.42);
    return wy >= startY && wy <= endY;
  }

  function drawRiverBridge(ctx, stage, cam, elapsed) {
    if (!stage?.theme?.hasRiverBridge) return;
    const len = stage.roadLengthUnits || 8000;
    const startY = len * (stage.theme.bridgeStartRatio ?? 0.16);
    const endY = len * (stage.theme.bridgeEndRatio ?? 0.42);
    if (endY < cam.visibleMinY || startY > cam.visibleMaxY) return;

    const topY = -endY;
    const h = endY - startY;

    // Turag River water spanning full width behind road
    const riverGrad = ctx.createLinearGradient(cam.visibleMinX, topY, cam.visibleMaxX, topY);
    riverGrad.addColorStop(0, '#2F6E89');
    riverGrad.addColorStop(0.5, '#3E84A1');
    riverGrad.addColorStop(1, '#2D6782');
    ctx.fillStyle = riverGrad;
    ctx.fillRect(cam.visibleMinX, topY, cam.visibleMaxX - cam.visibleMinX, h);

    // Subtle animated water ripples
    ctx.strokeStyle = 'rgba(205, 240, 255, 0.22)';
    ctx.lineWidth = 2;
    const stepY = 48;
    const firstRipple = Math.floor(startY / stepY) * stepY;
    for (let ry = firstRipple; ry <= endY; ry += stepY) {
      if (ry < cam.visibleMinY || ry > cam.visibleMaxY) continue;
      for (let side of [-1, 1]) {
        const baseX = side * (ROAD.halfWidth + 130) + Math.sin(elapsed * 1.4 + ry * 0.03) * 18;
        ctx.beginPath();
        ctx.moveTo(baseX - 38, -ry);
        ctx.quadraticCurveTo(baseX, -ry - 6, baseX + 38, -ry);
        ctx.stroke();
      }
    }

    // Small Bangladeshi country boats (nouka) gliding slowly under Tongi Bridge
    for (let i = 0; i < 4; i++) {
      const by = startY + (i + 0.5) * (h / 4);
      if (by < cam.visibleMinY || by > cam.visibleMaxY) continue;
      const side = i % 2 === 0 ? -1 : 1;
      const bx = side * (ROAD.halfWidth + 140 + ((elapsed * 14 + i * 70) % 140));
      ctx.save();
      ctx.translate(bx, -by);
      ctx.fillStyle = '#5D4037';
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#C9965A';
      ctx.fillRect(-10, -5, 16, 10);
      ctx.restore();
    }

    // Concrete bridge deck & steel guardrails on edges
    const deckLeft = -(ROAD.halfWidth + 24);
    const deckWidth = ROAD.width + 48;
    ctx.fillStyle = '#7E848E';
    ctx.fillRect(deckLeft, topY, deckWidth, h);

    // Bridge concrete parapets
    ctx.fillStyle = '#B8BEC8';
    ctx.fillRect(deckLeft, topY, 12, h);
    ctx.fillRect(ROAD.halfWidth + 12, topY, 12, h);
    ctx.strokeStyle = '#3A3F4A';
    ctx.lineWidth = 2;
    ctx.strokeRect(deckLeft, topY, 12, h);
    ctx.strokeRect(ROAD.halfWidth + 12, topY, 12, h);

    // Expansion joint stripes at bridge start and end
    ctx.fillStyle = '#3B404B';
    ctx.fillRect(-ROAD.halfWidth, -startY - 4, ROAD.width, 8);
    ctx.fillRect(-ROAD.halfWidth, -endY - 4, ROAD.width, 8);
  }

  function drawRoadSurface(ctx, state, cam) {
    const stage = state.stage;
    const hospital = state.hospital;
    const minY = Math.floor(cam.visibleMinY / 40) * 40;
    const maxY = Math.ceil(cam.visibleMaxY / 40) * 40;
    const totalH = maxY - minY;
    const topY = -maxY;

    // 1. Base ground grass / urban fill outside sidewalks
    ctx.fillStyle = PALETTE.groundGreen || '#7EA468';
    ctx.fillRect(cam.visibleMinX, topY, cam.visibleMaxX - cam.visibleMinX, totalH);

    // 2. River bridge backdrop (if Tongi stage)
    drawRiverBridge(ctx, stage, cam, state.elapsed || 0);

    // 3. Sidewalks (left and right), skipped over river bridge & hospital opening
    const swW = ROAD.sidewalkWidth;
    ctx.fillStyle = PALETTE.sidewalk || '#D8C7A8';
    ctx.fillRect(-(ROAD.halfWidth + swW), topY, swW, totalH);
    ctx.fillRect(ROAD.halfWidth, topY, swW, totalH);

    // Sidewalk paver tile grid
    ctx.strokeStyle = PALETTE.sidewalkLine || '#C4B18F';
    ctx.lineWidth = 1;
    const tile = 26;
    const tileStart = Math.floor(minY / tile) * tile;
    ctx.beginPath();
    for (let ty = tileStart; ty <= maxY; ty += tile) {
      if (isBridgeY(stage, ty)) continue;
      ctx.moveTo(-(ROAD.halfWidth + swW), -ty);
      ctx.lineTo(-ROAD.halfWidth, -ty);
      ctx.moveTo(ROAD.halfWidth, -ty);
      ctx.lineTo(ROAD.halfWidth + swW, -ty);
    }
    for (let dx = tile; dx < swW; dx += tile) {
      ctx.moveTo(-(ROAD.halfWidth + dx), topY);
      ctx.lineTo(-(ROAD.halfWidth + dx), -minY);
      ctx.moveTo(ROAD.halfWidth + dx, topY);
      ctx.lineTo(ROAD.halfWidth + dx, -minY);
    }
    ctx.stroke();

    // Redraw river over sidewalks inside bridge span so water goes cleanly under deck
    if (stage?.theme?.hasRiverBridge) {
      drawRiverBridge(ctx, stage, cam, state.elapsed || 0);
    }

    // 4. Asphalt Highway
    ctx.fillStyle = PALETTE.asphalt || '#5A5D66';
    ctx.fillRect(-ROAD.halfWidth, topY, ROAD.width, totalH);

    // Subtle darker tire-wear strips in all 4 lanes
    ctx.fillStyle = PALETTE.asphaltWear || '#52555E';
    for (const cx of ROAD.laneCenters) {
      ctx.fillRect(cx - 22, topY, 12, totalH);
      ctx.fillRect(cx + 10, topY, 12, totalH);
    }

    // 5. Curbs (iconic black & yellow stripes — open at hospital driveway!)
    const curbW = 10;
    const stripeLen = 28;
    const hospOpenMin = hospital ? hospital.y - hospital.bayHeight * 0.56 : 1e9;
    const hospOpenMax = hospital ? hospital.y + hospital.bayHeight * 0.56 : -1e9;
    const curbStart = Math.floor(minY / stripeLen) * stripeLen;
    for (let cy = curbStart; cy <= maxY; cy += stripeLen) {
      const idx = Math.floor(cy / stripeLen);
      const isYellow = ((idx % 2) + 2) % 2 === 0;
      ctx.fillStyle = isYellow ? (PALETTE.curbYellow || '#F2C94C') : (PALETTE.curbDark || '#2B2E36');

      // Right curb
      if (!isBridgeY(stage, cy)) {
        ctx.fillRect(ROAD.halfWidth - 2, -cy - stripeLen, curbW, stripeLen + 0.5);
      }
      // Left curb (leave clean gap for hospital compound driveway)
      const inHospDriveway = cy >= hospOpenMin && cy <= hospOpenMax;
      if (!inHospDriveway && !isBridgeY(stage, cy)) {
        ctx.fillRect(-ROAD.halfWidth - curbW + 2, -cy - stripeLen, curbW, stripeLen + 0.5);
      }
    }

    // 6. Outer white edge lines
    ctx.fillStyle = 'rgba(240, 243, 248, 0.72)';
    ctx.fillRect(ROAD.halfWidth - 8, topY, 3, totalH);
    if (hospital) {
      // Split left white line around hospital driveway
      const yBelow = Math.min(maxY, hospOpenMin);
      if (yBelow > minY) {
        ctx.fillRect(-ROAD.halfWidth + 5, -yBelow, 3, yBelow - minY);
      }
      const yAbove = Math.max(minY, hospOpenMax);
      if (maxY > yAbove) {
        ctx.fillRect(-ROAD.halfWidth + 5, -maxY, 3, maxY - yAbove);
      }
    } else {
      ctx.fillRect(-ROAD.halfWidth + 5, topY, 3, totalH);
    }

    // 7. Double Yellow Center Divider (matches screenshot!)
    ctx.fillStyle = PALETTE.laneYellow || '#F2C94C';
    ctx.fillRect(-5, topY, 3.5, totalH);
    ctx.fillRect(1.5, topY, 3.5, totalH);

    // 8. Dashed White Lane Dividers (between lane 0/1 at x=-90 and lane 2/3 at x=+90)
    const dashLen = 36;
    const gapLen = 38;
    const period = dashLen + gapLen;
    const dashStart = Math.floor(minY / period) * period;
    ctx.fillStyle = PALETTE.laneWhite || '#ECEFF4';
    for (let dy = dashStart; dy <= maxY; dy += period) {
      ctx.fillRect(-ROAD.laneWidth - 2, -dy - dashLen, 4, dashLen);
      ctx.fillRect(ROAD.laneWidth - 2, -dy - dashLen, 4, dashLen);
    }

    // 9. Subtle Directional Road Arrows (Bangladesh Left-Hand Traffic cue!)
    const arrowStep = 520;
    const arrowStart = Math.floor(minY / arrowStep) * arrowStep;
    ctx.fillStyle = 'rgba(236, 239, 244, 0.16)';
    for (let ay = arrowStart; ay <= maxY; ay += arrowStep) {
      // Northbound arrows on left lanes (-135, -45)
      for (const lx of [-135, -45]) {
        drawRoadArrow(ctx, lx, -ay, -1);
      }
      // Southbound arrows on right lanes (+45, +135)
      for (const lx of [45, 135]) {
        drawRoadArrow(ctx, lx, -ay, 1);
      }
    }

    // 10. Rain Puddles on Asphalt
    if (state.puddles) {
      for (const p of state.puddles) {
        if (p.y < cam.visibleMinY || p.y > cam.visibleMaxY) continue;
        ctx.save();
        ctx.translate(p.x, -p.y);
        ctx.fillStyle = 'rgba(110, 152, 194, 0.52)';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.rx, p.ry, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(198, 226, 250, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(-p.rx * 0.2, -p.ry * 0.15, p.rx * 0.55, p.ry * 0.45, 0.15, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 11. Airport Flyover Shadow Bands (Stage 2)
    if (stage?.theme?.flyoverShadows) {
      const bandStep = 900;
      const bStart = Math.floor(minY / bandStep) * bandStep;
      ctx.fillStyle = 'rgba(18, 24, 38, 0.16)';
      for (let by = bStart; by <= maxY; by += bandStep) {
        ctx.save();
        ctx.translate(0, -by);
        ctx.fillRect(-ROAD.halfWidth - 90, -28, ROAD.width + 180, 56);
        ctx.restore();
      }
    }
  }

  function drawRoadArrow(ctx, x, y, screenDir) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, screenDir);
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.lineTo(-12, 2);
    ctx.lineTo(-5, 2);
    ctx.lineTo(-5, -18);
    ctx.lineTo(5, -18);
    ctx.lineTo(5, 2);
    ctx.lineTo(12, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBuilding(ctx, x, y, w, h, roofColor, wallDepth, seedVal, lang, showSign) {
    const facadeColor = shadeHex(roofColor, -34);
    const sideWallColor = shadeHex(roofColor, -52);

    // Drop shadow
    ctx.fillStyle = 'rgba(20, 24, 34, 0.22)';
    ctx.fillRect(x + 7, y + 8, w, h + wallDepth);

    // Extruded south facade wall (matches screenshot architectural depth!)
    ctx.fillStyle = facadeColor;
    ctx.fillRect(x, y + h, w, wallDepth);
    ctx.strokeStyle = '#2E3340';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y + h, w, wallDepth);

    // Tiny window grid on south facade
    const cols = Math.max(2, Math.floor((w - 16) / 16));
    const rows = wallDepth >= 28 ? 2 : 1;
    const winW = 7;
    const winH = 6;
    const gapX = (w - 14) / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = x + 9 + c * gapX;
        const wy = y + h + 6 + r * 11;
        const lit = hashInt(Math.floor(seedVal * 1000) + r * 31 + c * 17) > 0.65;
        ctx.fillStyle = lit ? '#F7E7A9' : '#353C4A';
        ctx.fillRect(wx, wy, winW, winH);
      }
    }

    // Flat roof top
    ctx.fillStyle = roofColor;
    ctx.fillRect(x, y, w, h);

    // Parapet inner bevel
    ctx.strokeStyle = sideWallColor;
    ctx.lineWidth = 4;
    ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);

    // Crisp outer roof outline
    ctx.strokeStyle = '#2E3340';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);

    // Rooftop details: Dhaka black Gazi water tank, AC units, solar panels, potted plants
    const r1 = hashInt(Math.floor(seedVal * 997) + 11);
    const r2 = hashInt(Math.floor(seedVal * 997) + 29);
    const r3 = hashInt(Math.floor(seedVal * 997) + 53);

    // Black round water tank
    if (r1 > 0.25 && w > 72 && h > 64) {
      const tx = x + 16 + r2 * (w - 38);
      const ty = y + 16 + r3 * (h - 38);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.arc(tx + 2, ty + 3, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#282C34';
      ctx.beginPath();
      ctx.arc(tx, ty, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4B5260';
      ctx.beginPath();
      ctx.arc(tx - 2, ty - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rooftop AC outdoor unit
    if (r2 > 0.35 && w > 64) {
      const ax = x + w - 28;
      const ay = y + 12;
      ctx.fillStyle = '#D5DBE2';
      ctx.fillRect(ax, ay, 16, 12);
      ctx.strokeStyle = '#4A5160';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(ax, ay, 16, 12);
      ctx.fillStyle = '#535B6B';
      ctx.beginPath();
      ctx.arc(ax + 8, ay + 6, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Solar panel array on select roofs
    if (r3 > 0.68 && w > 90 && h > 72) {
      const sx = x + 14;
      const sy = y + h - 32;
      ctx.fillStyle = '#294A70';
      ctx.fillRect(sx, sy, 32, 20);
      ctx.strokeStyle = '#9BC2EB';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx, sy, 32, 20);
      ctx.beginPath();
      ctx.moveTo(sx + 16, sy);
      ctx.lineTo(sx + 16, sy + 20);
      ctx.moveTo(sx, sy + 10);
      ctx.lineTo(sx + 32, sy + 10);
      ctx.stroke();
    }

    // Potted green rooftop plants
    if (r1 < 0.55) {
      ctx.fillStyle = '#589C4E';
      ctx.beginPath();
      ctx.arc(x + 14, y + 14, 5, 0, Math.PI * 2);
      ctx.arc(x + 22, y + 14, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bangladeshi bilingual shop signboard on roof (just like screenshot's shop tags!)
    if (showSign && SHOP_SIGNS.length > 0 && w >= 85) {
      const sign = SHOP_SIGNS[Math.floor(r1 * SHOP_SIGNS.length) % SHOP_SIGNS.length];
      const label = lang === 'bn' ? sign.bn : sign.bn; // Authentic Bangla shop signs on rooftops!
      const sw = Math.min(w - 22, 68);
      const sh = 20;
      const sx = x + (w - sw) * 0.5;
      const sy = y + (h - sh) * 0.5;
      drawRoundedRect(ctx, sx, sy, sw, sh, 5);
      ctx.fillStyle = sign.bg;
      ctx.fill();
      ctx.strokeStyle = '#2A2F3D';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = sign.fg || '#FFFFFF';
      ctx.font = '700 10px "Hind Siliguri", "Noto Sans Bengali", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, sx + sw * 0.5, sy + sh * 0.5 + 0.5, sw - 6);
    }
  }

  function drawTree(ctx, x, y, r) {
    // Shadow
    ctx.fillStyle = 'rgba(20, 26, 22, 0.24)';
    ctx.beginPath();
    ctx.arc(x + 4, y + 5, r, 0, Math.PI * 2);
    ctx.fill();

    // Multi-lobe leafy canopy
    ctx.fillStyle = '#4B9441';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2B5B25';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#68B458';
    ctx.beginPath();
    ctx.arc(x - r * 0.28, y - r * 0.25, r * 0.58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7DC86A';
    ctx.beginPath();
    ctx.arc(x - r * 0.35, y - r * 0.32, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawAwning(ctx, x, y, w, h, stripeColor) {
    ctx.fillStyle = '#F7F8FA';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = stripeColor;
    const stripes = 4;
    const step = h / stripes;
    for (let i = 0; i < stripes; i += 2) {
      ctx.fillRect(x, y + i * step, w, step);
    }
    ctx.strokeStyle = '#2E3340';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x, y, w, h);
  }

  function drawCityscape(ctx, state, cam, lang) {
    const stage = state.stage;
    const hospital = state.hospital;
    const palette = stage?.theme?.roofPalette || PALETTE.roofs;
    const blockStep = 178;
    const minBlock = Math.floor(cam.visibleMinY / blockStep) - 1;
    const maxBlock = Math.ceil(cam.visibleMaxY / blockStep) + 1;
    const stageSeed = (stage?.index || 0) * 131 + (state.seed || 17);

    const leftEdge = -(ROAD.halfWidth + ROAD.sidewalkWidth);
    const rightEdge = ROAD.halfWidth + ROAD.sidewalkWidth;

    for (let b = minBlock; b <= maxBlock; b++) {
      const worldCenterY = b * blockStep + blockStep * 0.5;
      if (isBridgeY(stage, worldCenterY)) continue;

      const screenTop = -(b * blockStep + blockStep - 12);

      // RIGHT SIDE (Urban Dhaka buildings + trees + awnings + stalls)
      const seedR = hashInt(b * 37 + stageSeed + 7);
      const bWidthR = 132 + Math.floor(hashInt(b * 19 + stageSeed) * 44);
      const bHeightR = 112 + Math.floor(hashInt(b * 53 + stageSeed) * 24);
      const wallR = 20 + Math.floor(hashInt(b * 71 + stageSeed) * 16);
      const roofR = palette[Math.floor(seedR * palette.length) % palette.length];
      const showSignR = hashInt(b * 97 + stageSeed) > 0.32;

      drawBuilding(ctx, rightEdge + 6, screenTop, bWidthR, bHeightR, roofR, wallR, seedR, lang, showSignR);

      // Second row deep building for wide desktop viewports
      if (cam.visibleMaxX > rightEdge + bWidthR + 24) {
        const seedR2 = hashInt(b * 83 + stageSeed + 99);
        const roofR2 = palette[Math.floor(seedR2 * palette.length) % palette.length];
        drawBuilding(ctx, rightEdge + bWidthR + 18, screenTop + 10, 150, 120, roofR2, 26, seedR2, lang, false);
      }

      // Striped shop awning on sidewalk edge
      if (hashInt(b * 41 + stageSeed) > 0.35) {
        const awnColor = hashInt(b * 43 + stageSeed) > 0.5 ? '#D8526B' : '#3C7AC7';
        drawAwning(ctx, rightEdge - 14, screenTop + 26, 18, 48, awnColor);
      }

      // Street tree or tea stall umbrella on right sidewalk
      const treeRollR = hashInt(b * 61 + stageSeed);
      if (treeRollR > 0.42) {
        drawTree(ctx, rightEdge - 28, screenTop + bHeightR + 12, 18 + (treeRollR - 0.4) * 10);
      } else if (stage?.theme?.bazaarDensity > 0.4 || treeRollR < 0.22) {
        // Red & white bazaar tea stall umbrella
        const ux = rightEdge - 36;
        const uy = screenTop + bHeightR + 6;
        ctx.fillStyle = '#E53935';
        ctx.beginPath();
        ctx.arc(ux, uy, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        for (let k = 0; k < 4; k++) {
          ctx.beginPath();
          ctx.moveTo(ux, uy);
          ctx.arc(ux, uy, 14, k * Math.PI * 0.5, k * Math.PI * 0.5 + Math.PI * 0.25);
          ctx.closePath();
          ctx.fill();
        }
        ctx.strokeStyle = '#2E3340';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(ux, uy, 14, 0, Math.PI * 2);
        ctx.stroke();
      }

      // LEFT SIDE — skip where Hospital Compound sits!
      const overlapsHospital =
        hospital &&
        worldCenterY > hospital.y - 310 &&
        worldCenterY < hospital.y + 310;

      if (!overlapsHospital) {
        const seedL = hashInt(b * 67 + stageSeed + 313);
        const bWidthL = 136 + Math.floor(hashInt(b * 23 + stageSeed) * 44);
        const bHeightL = 110 + Math.floor(hashInt(b * 29 + stageSeed) * 26);
        const wallL = 20 + Math.floor(hashInt(b * 79 + stageSeed) * 16);
        const roofL = palette[Math.floor(seedL * palette.length) % palette.length];
        const showSignL = hashInt(b * 101 + stageSeed) > 0.45;

        drawBuilding(ctx, leftEdge - 6 - bWidthL, screenTop, bWidthL, bHeightL, roofL, wallL, seedL, lang, showSignL);

        if (cam.visibleMinX < leftEdge - bWidthL - 24) {
          const seedL2 = hashInt(b * 89 + stageSeed + 211);
          const roofL2 = palette[Math.floor(seedL2 * palette.length) % palette.length];
          drawBuilding(ctx, leftEdge - bWidthL - 168, screenTop + 14, 150, 118, roofL2, 24, seedL2, lang, false);
        }

        if (hashInt(b * 47 + stageSeed) > 0.45) {
          const awnColor = hashInt(b * 59 + stageSeed) > 0.5 ? '#E67E22' : '#2E86AB';
          drawAwning(ctx, leftEdge - 4, screenTop + 22, 18, 44, awnColor);
        }
        if (hashInt(b * 73 + stageSeed) > 0.45) {
          drawTree(ctx, leftEdge + 26, screenTop + bHeightL + 10, 19);
        }
      }
    }
  }

  function drawHospitalCompound(ctx, state, cam, lang) {
    const h = state.hospital;
    if (!h) return;
    if (h.y + 360 < cam.visibleMinY || h.y - 360 > cam.visibleMaxY) return;

    const cy = -h.y;
    const courtRight = -ROAD.halfWidth + 4;
    const courtLeft = h.bayX - h.bayWidth * 0.5 - 32;
    const courtW = courtRight - courtLeft;
    const courtH = 440;
    const courtTop = cy - courtH * 0.5;

    // 1. Hospital forecourt apron asphalt
    ctx.fillStyle = '#535762';
    ctx.fillRect(courtLeft, courtTop, courtW, courtH);
    ctx.strokeStyle = '#2E3340';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(courtLeft, courtTop, courtW, courtH);

    // Subtle green lawn borders top/bottom of compound
    ctx.fillStyle = '#73B369';
    ctx.fillRect(courtLeft, courtTop - 22, courtW - 14, 22);
    ctx.fillRect(courtLeft, courtTop + courtH, courtW - 14, 22);

    // Striped parking bay dividers top & bottom
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const py = courtTop + courtH - 18 - i * 10;
      ctx.beginPath();
      ctx.moveTo(courtLeft + 16, py);
      ctx.lineTo(courtRight - 22, py);
      ctx.stroke();
    }

    // 2. Parked 999 standby ambulances (top & bottom of compound — matches screenshot!)
    drawParkedMiniAmbulance(ctx, courtLeft + 44, courtTop - 36);
    drawParkedMiniAmbulance(ctx, courtLeft + 44, courtTop + courtH + 36);

    // Blue Hospital Cross Sign Totems near road entry
    for (const sy of [courtTop - 36, courtTop + courtH + 36]) {
      drawRoundedRect(ctx, courtRight - 46, sy - 18, 34, 36, 5);
      ctx.fillStyle = '#2B6CB0';
      ctx.fill();
      ctx.strokeStyle = '#1A365D';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(courtRight - 40, sy - 13, 22, 16);
      ctx.fillStyle = '#E53935';
      ctx.fillRect(courtRight - 31, sy - 11, 4, 12);
      ctx.fillRect(courtRight - 35, sy - 7, 12, 4);
    }

    // 3. Main Clinical Hospital Building (to the left of the forecourt)
    const bldgW = 240;
    const bldgH = 490;
    const bldgX = courtLeft - bldgW;
    const bldgY = cy - bldgH * 0.5;

    // Shadow
    ctx.fillStyle = 'rgba(18, 22, 30, 0.25)';
    ctx.fillRect(bldgX + 8, bldgY + 10, bldgW, bldgH);

    // Main bright clinical rooftop
    ctx.fillStyle = '#E5E8EE';
    ctx.fillRect(bldgX, bldgY, bldgW, bldgH);

    // Vertical ribbed overhang border facing the courtyard (straight from screenshot!)
    const ribX = courtLeft - 28;
    ctx.fillStyle = '#CFD5DF';
    ctx.fillRect(ribX, bldgY, 28, bldgH);
    ctx.strokeStyle = '#6D7688';
    ctx.lineWidth = 2;
    for (let rx = ribX + 4; rx < courtLeft; rx += 7) {
      ctx.beginPath();
      ctx.moveTo(rx, bldgY);
      ctx.lineTo(rx, bldgY + bldgH);
      ctx.stroke();
    }
    ctx.strokeStyle = '#2E3340';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(bldgX, bldgY, bldgW, bldgH);

    // Helipad Circle with bold 'H'
    const heliX = bldgX + 105;
    const heliY = cy - 75;
    ctx.fillStyle = '#D9DDE5';
    ctx.beginPath();
    ctx.arc(heliX, heliY, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#EAB308';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = '#2E3340';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(heliX, heliY, 48, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#232732';
    ctx.font = '800 38px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('H', heliX, heliY + 2);

    // Blue Bilingual Hospital Name Banner on Roof/Facade
    const signX = bldgX + 16;
    const signY = cy + 32;
    const signW = bldgW - 56;
    const signH = 56;
    drawRoundedRect(ctx, signX, signY, signW, signH, 8);
    ctx.fillStyle = '#2563A8';
    ctx.fill();
    ctx.strokeStyle = '#163D6B';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(h.nameEn || 'Dhaka Hospital', signX + signW * 0.5, signY + 19, signW - 12);
    ctx.fillStyle = '#DCEEFF';
    ctx.font = '600 12px "Hind Siliguri", "Noto Sans Bengali", system-ui, sans-serif';
    ctx.fillText(h.nameBn || 'হাসপাতাল', signX + signW * 0.5, signY + 39, signW - 12);

    // 4. Dashed Green Emergency Drop-Off Bay (matches screenshot!)
    const bayLeft = h.bayX - h.bayWidth * 0.5;
    const bayTop = cy - h.bayHeight * 0.5;
    const pulse = 0.5 + 0.5 * Math.sin((state.elapsed || 0) * 5.2);
    const inBay = state.ambulance?.inHospitalBay;

    ctx.fillStyle = inBay
      ? `rgba(46, 204, 113, ${0.34 + pulse * 0.12})`
      : `rgba(46, 204, 113, ${0.18 + pulse * 0.08})`;
    ctx.fillRect(bayLeft, bayTop, h.bayWidth, h.bayHeight);

    ctx.save();
    ctx.strokeStyle = inBay ? '#4AF08E' : '#2ECC71';
    ctx.lineWidth = inBay ? 4 : 3;
    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -(state.elapsed || 0) * 24;
    ctx.strokeRect(bayLeft, bayTop, h.bayWidth, h.bayHeight);
    ctx.restore();

    // Big Red Medical Cross '+' centered inside Drop-Off Bay
    const crossX = h.bayX + 8;
    ctx.fillStyle = '#E53935';
    ctx.fillRect(crossX - 8, cy - 26, 16, 52);
    ctx.fillRect(crossX - 26, cy - 8, 52, 16);

    // ER Entrance doorway + bouncing blue 'H' map pin on left edge of bay
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(bayLeft - 8, cy - 8, 22, 16);
    ctx.strokeStyle = '#2E3340';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bayLeft - 8, cy - 8, 22, 16);

    const pinBounce = Math.sin((state.elapsed || 0) * 6) * 4;
    const pinX = bayLeft + 18;
    const pinY = cy - 28 + pinBounce;
    ctx.save();
    ctx.fillStyle = '#1D6FD8';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pinX, pinY, 15, Math.PI * 0.8, Math.PI * 0.2, false);
    ctx.lineTo(pinX, pinY + 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(pinX, pinY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1D6FD8';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('H', pinX, pinY + 0.5);
    ctx.restore();

    // Docking progress ring when ambulance is inside bay
    const dockProg = state.ambulance?.dockProgress || 0;
    if (dockProg > 0.01) {
      ctx.save();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(crossX, cy, 46, -Math.PI * 0.5, -Math.PI * 0.5 + dockProg * Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Guiding chevron arrows from highway lane 0 into the hospital compound
    ctx.save();
    ctx.strokeStyle = `rgba(74, 240, 142, ${0.45 + pulse * 0.45})`;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      const ax = -ROAD.halfWidth + 28 - i * 18;
      ctx.beginPath();
      ctx.moveTo(ax + 7, cy - 10);
      ctx.lineTo(ax - 5, cy);
      ctx.lineTo(ax + 7, cy + 10);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawParkedMiniAmbulance(ctx, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
    drawRoundedRect(ctx, -32, -16, 64, 32, 7);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#2E3340';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    // Windshield on right side (facing road)
    ctx.fillStyle = '#4B5568';
    ctx.fillRect(14, -12, 10, 24);
    // Red cross
    ctx.fillStyle = '#E53935';
    ctx.fillRect(-5, -10, 6, 20);
    ctx.fillRect(-12, -3, 20, 6);
    // Siren bar
    ctx.fillStyle = '#1E88E5';
    ctx.fillRect(6, -12, 4, 11);
    ctx.fillStyle = '#E53935';
    ctx.fillRect(6, 1, 4, 11);
    // 999 text
    ctx.fillStyle = '#1E5BB8';
    ctx.font = '800 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('999', -22, 0);
    ctx.restore();
  }

  function drawOverheadElements(ctx, state, cam, lang) {
    // 1. Festive Street Bunting Flags strung across the highway (exact screenshot touch!)
    if (state.buntings) {
      const flagColors = ['#E53935', '#1E88E5', '#F2C94C', '#2ECC71', '#FB8C00', '#EC407A'];
      for (const b of state.buntings) {
        if (b.y < cam.visibleMinY || b.y > cam.visibleMaxY) continue;
        const sy = -b.y;
        const leftX = -ROAD.halfWidth - 36;
        const rightX = ROAD.halfWidth + 36;
        const span = rightX - leftX;
        const count = 20;

        // Subtle wire
        ctx.strokeStyle = 'rgba(40, 44, 54, 0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(leftX, sy);
        ctx.quadraticCurveTo(0, sy + 10, rightX, sy);
        ctx.stroke();

        for (let i = 0; i < count; i++) {
          const t = (i + 0.5) / count;
          const fx = leftX + t * span;
          const sag = 4 * t * (1 - t) * 10;
          const flutter = Math.sin((state.elapsed || 0) * 5 + i * 0.8) * 1.8;
          ctx.fillStyle = flagColors[(i + (b.seed || 0)) % flagColors.length];
          ctx.beginPath();
          ctx.moveTo(fx - 7, sy + sag);
          ctx.lineTo(fx + 7, sy + sag);
          ctx.lineTo(fx + flutter, sy + sag + 13);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // 2. Bangladeshi RHD Green-and-White N3 Overhead Highway Gantries!
    if (state.gantries) {
      for (const g of state.gantries) {
        if (g.y < cam.visibleMinY || g.y > cam.visibleMaxY) continue;
        const sy = -g.y;
        const gLeft = -ROAD.halfWidth - 16;
        const gRight = ROAD.halfWidth + 16;

        // Ground shadow cast below gantry
        ctx.fillStyle = 'rgba(15, 20, 30, 0.22)';
        ctx.fillRect(gLeft, sy + 18, gRight - gLeft, 12);

        // Steel truss beam
        ctx.fillStyle = '#9BA4B4';
        ctx.fillRect(gLeft, sy - 4, gRight - gLeft, 8);
        ctx.strokeStyle = '#3B4250';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(gLeft, sy - 4, gRight - gLeft, 8);

        // Official green N3 highway signboard plaque
        const signW = 246;
        const signH = 38;
        drawRoundedRect(ctx, -signW * 0.5, sy - signH * 0.5, signW, signH, 6);
        ctx.fillStyle = '#0D6B43';
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Highway Shield 'N3'
        drawRoundedRect(ctx, -signW * 0.5 + 8, sy - 12, 32, 24, 4);
        ctx.fillStyle = '#F2C94C';
        ctx.fill();
        ctx.fillStyle = '#1B222C';
        ctx.font = '800 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('N3', -signW * 0.5 + 24, sy + 0.5);

        // Bilingual area name
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(g.en || '', -signW * 0.5 + 48, sy - 6, signW - 60);
        ctx.fillStyle = '#D9F8E6';
        ctx.font = '600 11px "Hind Siliguri", "Noto Sans Bengali", system-ui, sans-serif';
        ctx.fillText(g.bn || '', -signW * 0.5 + 48, sy + 10, signW - 60);
      }
    }

    // 3. Occasional distant aircraft shadow gliding diagonally over Airport stage
    if (state.stage?.id === 'airport') {
      const cycle = ((state.elapsed || 0) * 0.08) % 1;
      if (cycle < 0.32) {
        const p = cycle / 0.32;
        const px = -420 + p * 840;
        const py = -(state.ambulance.y + 420 - p * 340);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.42);
        ctx.fillStyle = 'rgba(15, 22, 36, 0.14)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, 64, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(0, -16);
        ctx.lineTo(-68, 12);
        ctx.lineTo(-68, 22);
        ctx.lineTo(0, 8);
        ctx.lineTo(68, 22);
        ctx.lineTo(68, 12);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  return {
    computeCamera,
    drawRoadSurface,
    drawCityscape,
    drawHospitalCompound,
    drawOverheadElements,
  };
}

function shadeHex(hex, amt) {
  if (!hex || hex[0] !== '#' || hex.length !== 7) return '#8B8E99';
  const num = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amt));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (num & 255) + amt));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}
