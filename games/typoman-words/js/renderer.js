/* Typoman: Living Letters — Atmospheric HiDPI 2D Canvas Renderer */
(function (global) {
  'use strict';

  const WORLD_H = 720;
  const GROUND_Y = 580;

  const THEMES = {
    'sepia-ruins': {
      skyTop: '#a99d92',
      skyMid: '#6b5954',
      skyLow: '#332628',
      skyBot: '#151013',
      fogColor: 'rgba(182, 166, 152, 0.16)',
      farHill: '#463838',
      midHill: '#261d20',
      pipeColor: '#372a2c',
      girder: '#171416',
      girderEdge: '#433a3d',
      beamColor: 'rgba(232, 220, 204, 0.08)',
      chasmGlow: 'rgba(195, 58, 66, 0.24)'
    },
    'plum-factory': {
      skyTop: '#76496b',
      skyMid: '#522f4b',
      skyLow: '#2b1829',
      skyBot: '#120b12',
      fogColor: 'rgba(164, 112, 152, 0.16)',
      farHill: '#3c2137',
      midHill: '#261423',
      pipeColor: '#3a2135',
      girder: '#151619',
      girderEdge: '#3e3a44',
      beamColor: 'rgba(232, 198, 226, 0.09)',
      chasmGlow: 'rgba(205, 50, 68, 0.26)'
    },
    'slate-chasm': {
      skyTop: '#64546d',
      skyMid: '#3d2f47',
      skyLow: '#211828',
      skyBot: '#0f0b14',
      fogColor: 'rgba(154, 140, 168, 0.16)',
      farHill: '#30243a',
      midHill: '#1d1524',
      pipeColor: '#2e2236',
      girder: '#14151a',
      girderEdge: '#444150',
      beamColor: 'rgba(218, 210, 232, 0.08)',
      chasmGlow: 'rgba(218, 56, 72, 0.34)'
    },
    'ash-doom': {
      skyTop: '#7b5f65',
      skyMid: '#4c2f37',
      skyLow: '#26141a',
      skyBot: '#12090d',
      fogColor: 'rgba(166, 120, 128, 0.16)',
      farHill: '#392128',
      midHill: '#211217',
      pipeColor: '#341d24',
      girder: '#161215',
      girderEdge: '#47363c',
      beamColor: 'rgba(238, 196, 196, 0.08)',
      chasmGlow: 'rgba(214, 42, 60, 0.32)'
    },
    'crimson-citadel': {
      skyTop: '#6c3448',
      skyMid: '#411c2c',
      skyLow: '#230e19',
      skyBot: '#10070c',
      fogColor: 'rgba(176, 98, 122, 0.16)',
      farHill: '#341422',
      midHill: '#1e0c15',
      pipeColor: '#321422',
      girder: '#141216',
      girderEdge: '#493742',
      beamColor: 'rgba(244, 190, 198, 0.09)',
      chasmGlow: 'rgba(220, 48, 70, 0.34)'
    }
  };

  function createRenderer(canvas, engine) {
    const ctx = canvas.getContext('2d', { alpha: false });
    let cssWidth = 1280;
    let cssHeight = 720;
    let dpr = 1;
    let hasResized = false;
    let gfxUnsub = null;
    let gfxWaitBound = false;

    function bindGraphics() {
      if (gfxUnsub) return;
      const gfx = global.GamesParkGraphics;
      if (gfx && typeof gfx.onChange === 'function') {
        gfxUnsub = gfx.onChange(function () {
          resize();
        });
        if (hasResized) resize();
        return;
      }
      if (!gfxWaitBound && typeof global.addEventListener === 'function') {
        gfxWaitBound = true;
        global.addEventListener('DOMContentLoaded', bindGraphics, { once: true });
        global.addEventListener('load', bindGraphics, { once: true });
      }
    }

    function resize() {
      hasResized = true;
      const stageEl = canvas.parentElement || canvas;
      const size = global.GamesParkLandscape
        ? global.GamesParkLandscape.getStageSize(stageEl)
        : { width: stageEl.clientWidth || global.innerWidth || 1280, height: stageEl.clientHeight || global.innerHeight || 720 };
      cssWidth = Math.max(320, Math.floor(size.width || global.innerWidth || 1280));
      cssHeight = Math.max(240, Math.floor(size.height || global.innerHeight || 720));
      dpr = global.GamesParkGraphics?.getDpr(2) ?? Math.min(2, global.devicePixelRatio || 1);
      const targetW = Math.floor(cssWidth * dpr);
      const targetH = Math.floor(cssHeight * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    }

    bindGraphics();

    let lastMode = '';

    function computeCamera(state) {
      const ww = state.stageDef.worldWidth;
      const aspect = cssWidth / cssHeight;
      const insets =
        typeof window !== 'undefined' &&
        window.GamesParkLandscape &&
        typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
          ? window.GamesParkLandscape.getSafePlayInsets()
          : { top: 0, bottom: 0, left: 0, right: 0 };

      // Choose logical visible world dimensions that keep typography large & readable on every screen
      let viewW;
      let viewH;
      if (aspect < 0.85) {
        // Portrait phone / narrow tablet: zoom closer horizontally so HERO and letters stay crisp & large
        viewW = Math.min(ww, 760);
        viewH = viewW / aspect;
      } else if (aspect > 1.95) {
        // Short landscape mobile (e.g., 844x390): keep world height grounded near 640 while showing wide vista
        viewH = 635;
        viewW = Math.min(ww, viewH * aspect);
      } else {
        // Standard Desktop / Tablet landscape
        viewH = WORLD_H;
        viewW = Math.min(ww, viewH * aspect);
      }

      const scale = cssWidth / viewW;
      const leftLead = insets.left > 0 ? Math.min(viewW * 0.22, (insets.left * 0.92) / scale) : 0;
      const bottomLift = insets.bottom > 0 ? (insets.bottom * 0.72) / scale : 0;
      const h = state.hero;
      let targetCamX;
      if (state.mode === 'ready') {
        targetCamX = Math.max(-leftLead * 0.35, Math.min(ww - viewW, 130 + Math.sin(state.time * 0.28) * 95));
      } else {
        const lookAhead = h.facing * 90;
        targetCamX = (h.x + h.w * 0.5 + lookAhead) - viewW * 0.44;
        targetCamX = Math.max(-leftLead, Math.min(Math.max(0, ww - viewW), targetCamX));
      }

      const modeSwitched = state.mode !== lastMode;
      lastMode = state.mode;
      if (modeSwitched || Math.abs(targetCamX - state.cameraX) > 400) {
        state.cameraX = targetCamX;
      } else {
        state.cameraX += (targetCamX - state.cameraX) * 0.12;
      }

      // Vertical alignment: keep floor line (y = 580) comfortably in lower third, leaving room for HUD & touch
      const visibleWorldH = cssHeight / scale;
      let camY = GROUND_Y + 115 + bottomLift - visibleWorldH;
      if (visibleWorldH > WORLD_H) {
        // Tall portrait viewport: keep ground around ~72% down screen so controls sit cleanly underneath
        camY = GROUND_Y - visibleWorldH * (insets.bottom > 0 ? 0.64 : 0.72);
      } else {
        camY = Math.max(-40, Math.min(115 + bottomLift, camY));
      }

      // Smoothly lift camera slightly when Hero climbs high exit ledges (Stages 2 & 5)
      if (h && h.y < 410) {
        const liftShift = Math.min(130, (410 - h.y) * 0.65);
        camY -= liftShift;
      }

      return { scale: scale, camX: state.cameraX, camY: camY, viewW: viewW, viewH: visibleWorldH };
    }

    function drawSkyAndAtmosphere(state, theme, cam) {
      const w = cssWidth;
      const h = cssHeight;

      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, theme.skyTop);
      grad.addColorStop(0.45, theme.skyMid);
      grad.addColorStop(0.8, theme.skyLow);
      grad.addColorStop(1, theme.skyBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Golden dawn transformation on Stage 5 (or subtle warm lift when DOOM is purified on Stage 4)
      let dawn = state.dawnFactor || 0;
      if (state.stageIndex === 3 && state.monsters.length && state.monsters[0].purified) {
        dawn = Math.max(dawn, 0.35 * state.monsters[0].purifyAnim);
      }
      if (dawn > 0.01) {
        const dawnGrad = ctx.createRadialGradient(w * 0.82, h * 0.25, 20, w * 0.82, h * 0.25, Math.max(w, h) * 0.95);
        dawnGrad.addColorStop(0, 'rgba(255, 232, 166, ' + (0.72 * dawn).toFixed(3) + ')');
        dawnGrad.addColorStop(0.45, 'rgba(232, 152, 92, ' + (0.42 * dawn).toFixed(3) + ')');
        dawnGrad.addColorStop(1, 'rgba(92, 46, 66, 0)');
        ctx.fillStyle = dawnGrad;
        ctx.fillRect(0, 0, w, h);
      }

      // Vertical industrial light beams (like typoman_2.png)
      ctx.save();
      ctx.fillStyle = theme.beamColor;
      const beamSpacing = 175;
      const offset = -((cam.camX * 0.16) % beamSpacing);
      for (let x = offset - beamSpacing; x < w + beamSpacing; x += beamSpacing) {
        const bw = 22 + Math.abs(Math.sin(x * 0.03)) * 28;
        ctx.fillRect(x, 0, bw, h);
        ctx.fillRect(x + bw + 8, 0, 4, h);
      }
      ctx.restore();
    }

    function drawParallaxBackdrop(state, theme, cam) {
      const def = state.stageDef;
      const t = state.time;

      ctx.save();
      // Far silhouette hills & crosses (0.22x parallax)
      const farShift = -cam.camX * 0.22;
      ctx.fillStyle = theme.farHill;
      ctx.beginPath();
      ctx.moveTo(0, WORLD_H + 220);
      for (let sx = -120; sx <= def.worldWidth + 240; sx += 90) {
        const rx = sx + farShift;
        const ridgeY = 235 + Math.sin(sx * 0.0085 + def.index * 1.4) * 58 + Math.cos(sx * 0.019) * 26;
        ctx.lineTo(rx, ridgeY);
      }
      ctx.lineTo(def.worldWidth + 240, WORLD_H + 220);
      ctx.closePath();
      ctx.fill();

      // Distant silhouette crosses & eerie typographic markers on ridge (like typoman_1.png)
      ctx.fillStyle = theme.farHill;
      ctx.font = '700 34px Georgia, serif';
      ctx.textAlign = 'center';
      for (let i = 0; i < 14; i++) {
        const baseX = i * 145 + 60;
        const rx = baseX + farShift;
        const ridgeY = 235 + Math.sin(baseX * 0.0085 + def.index * 1.4) * 58 + Math.cos(baseX * 0.019) * 26;
        ctx.save();
        ctx.translate(rx, ridgeY + 6);
        ctx.rotate(Math.sin(i * 2.1 + def.index) * 0.14);
        if (i % 3 === 0) {
          ctx.fillText(i % 6 === 0 ? '?' : 'T', 0, -4);
        } else {
          ctx.fillRect(-3, -34, 6, 36);
          ctx.fillRect(-13, -24, 26, 5);
        }
        ctx.restore();
      }

      // Mid-ground industrial curved pipes OR jagged ruin mounds (0.45x parallax)
      const midShift = -cam.camX * 0.45;
      if (def.scenery.pipes) {
        drawFactoryPipes(midShift, def.worldWidth, theme);
      } else {
        drawRuinMounds(midShift, def.worldWidth, theme, def.index);
      }

      // Volumetric drifting mist bands
      for (let m = 0; m < 4; m++) {
        const mx = ((m * 420 - t * (12 + m * 4) - cam.camX * (0.28 + m * 0.07)) % (def.worldWidth + 500) + (def.worldWidth + 500)) % (def.worldWidth + 500) - 250;
        const my = 260 + m * 88 + Math.sin(t * 0.45 + m) * 18;
        const mGrad = ctx.createRadialGradient(mx, my, 20, mx, my, 240);
        mGrad.addColorStop(0, theme.fogColor);
        mGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = mGrad;
        ctx.fillRect(mx - 240, my - 110, 480, 220);
      }

      ctx.restore();
    }

    function drawFactoryPipes(shiftX, worldWidth, theme) {
      ctx.save();
      ctx.strokeStyle = theme.pipeColor;
      ctx.fillStyle = theme.pipeColor;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Curved overhead factory conduit pipes (matching typoman_2.png)
      for (let i = 0; i < 4; i++) {
        const px = shiftX + i * 440 + 80;
        ctx.lineWidth = 24;
        ctx.beginPath();
        ctx.moveTo(px - 100, 320);
        ctx.lineTo(px + 60, 320);
        ctx.quadraticCurveTo(px + 105, 320, px + 105, 365);
        ctx.quadraticCurveTo(px + 105, 410, px + 150, 410);
        ctx.lineTo(px + 260, 410);
        ctx.quadraticCurveTo(px + 295, 410, px + 295, 455);
        ctx.lineTo(px + 295, WORLD_H);
        ctx.stroke();

        // Thin secondary conduit line
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(px - 70, 286);
        ctx.lineTo(px + 150, 286);
        ctx.lineTo(px + 150, 245);
        ctx.lineTo(px + 330, 245);
        ctx.stroke();

        // Vertical heavy industrial column silhouette
        ctx.fillRect(px + 258, 355, 66, 365);
      }
      ctx.restore();
    }

    function drawRuinMounds(shiftX, worldWidth, theme, seed) {
      ctx.save();
      ctx.fillStyle = theme.midHill;
      for (let i = 0; i < 6; i++) {
        const cx = shiftX + i * 320 + 130;
        const h = 155 + (i % 3) * 52;
        ctx.beginPath();
        ctx.moveTo(cx - 170, GROUND_Y + 40);
        ctx.lineTo(cx - 110, GROUND_Y - h * 0.72);
        ctx.lineTo(cx - 42, GROUND_Y - h);
        ctx.lineTo(cx + 55, GROUND_Y - h * 0.88);
        ctx.lineTo(cx + 145, GROUND_Y - h * 0.4);
        ctx.lineTo(cx + 185, GROUND_Y + 40);
        ctx.closePath();
        ctx.fill();

        // Tilted picket fence silhouette on ridge
        ctx.save();
        ctx.translate(cx - 80, GROUND_Y - h * 0.68);
        ctx.rotate(-0.18 + (seed % 2) * 0.08);
        for (let p = 0; p < 7; p++) {
          ctx.fillRect(p * 11, -24, 3, 28);
        }
        ctx.fillRect(-2, -16, 74, 3);
        ctx.restore();
      }
      ctx.restore();
    }

    function drawWorldScenery(state, theme) {
      const def = state.stageDef;
      const t = state.time;

      // Overhead industrial steel ceiling girders with dripping black ink tendrils (typoman_2.png vibe)
      ctx.save();
      ctx.fillStyle = theme.girder;
      ctx.strokeStyle = theme.girderEdge;
      ctx.lineWidth = 2;

      // Left ceiling overhang
      ctx.beginPath();
      ctx.moveTo(0, -140);
      ctx.lineTo(440, -140);
      ctx.lineTo(440, 125);
      ctx.lineTo(345, 222);
      ctx.lineTo(0, 222);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Right ceiling overhang
      const ww = def.worldWidth;
      ctx.beginPath();
      ctx.moveTo(ww - 560, -140);
      ctx.lineTo(ww, -140);
      ctx.lineTo(ww, 200);
      ctx.lineTo(ww - 290, 200);
      ctx.lineTo(ww - 365, 130);
      ctx.lineTo(ww - 495, 130);
      ctx.lineTo(ww - 560, 74);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dripping dark ink tendrils hanging from ceiling corners
      ctx.strokeStyle = '#09070a';
      ctx.fillStyle = '#09070a';
      const dripAnchors = [310, 338, 365, ww - 310, ww - 275, ww - 80];
      for (let i = 0; i < dripAnchors.length; i++) {
        const dx = dripAnchors[i];
        const baseY = i < 3 ? 218 : 196;
        const len = 36 + (i % 3) * 26 + Math.sin(t * 1.4 + i) * 6;
        ctx.lineWidth = 3 - (i % 2);
        ctx.beginPath();
        ctx.moveTo(dx, baseY);
        ctx.quadraticCurveTo(dx + Math.sin(t + i) * 8, baseY + len * 0.55, dx + Math.sin(t * 0.8 + i) * 4, baseY + len);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(dx + Math.sin(t * 0.8 + i) * 4, baseY + len, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Crooked wasteland letter totems (T, ?, M) and barbed wire fences
      if (def.scenery.totems && def.scenery.totems.length) {
        for (let i = 0; i < def.scenery.totems.length; i++) {
          const tm = def.scenery.totems[i];
          ctx.save();
          ctx.translate(tm.x, GROUND_Y);
          ctx.rotate(tm.tilt);
          ctx.fillStyle = '#120e12';
          ctx.strokeStyle = '#33292d';
          ctx.lineWidth = 1.5;
          ctx.font = '700 ' + Math.round(74 * tm.scale) + 'px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillText(tm.char, 0, 2);
          ctx.strokeText(tm.char, 0, 2);
          ctx.restore();
        }

        // Foreground barbed wire line along left ruin edge
        ctx.strokeStyle = 'rgba(18, 13, 16, 0.88)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(16, GROUND_Y - 24);
        ctx.quadraticCurveTo(135, GROUND_Y - 12, 275, GROUND_Y - 26);
        ctx.moveTo(16, GROUND_Y - 12);
        ctx.quadraticCurveTo(140, GROUND_Y - 24, 275, GROUND_Y - 10);
        ctx.stroke();
      }

      // Vertical R-O-T-O-R / D-A-W-N metallic stanchion (inspired by typoman_2.png)
      if (def.scenery.rotor) {
        const rt = def.scenery.rotor;
        ctx.fillStyle = '#0f0d11';
        ctx.fillRect(rt.x - 3, rt.topY, 6, rt.bottomY - rt.topY);
        ctx.font = '700 32px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = 0; i < rt.letters.length; i++) {
          const ly = rt.topY + 42 + i * 52;
          ctx.fillStyle = '#100d12';
          ctx.strokeStyle = '#433845';
          ctx.lineWidth = 1;
          ctx.fillText(rt.letters[i], rt.x, ly);
          ctx.strokeText(rt.letters[i], rt.x, ly);
        }
        // Dual status LEDs on stanchion
        const powered = state.lifts.some(function (l) { return l.powered; });
        ctx.fillStyle = powered ? '#f5cb73' : '#e03c4e';
        ctx.beginPath();
        ctx.arc(rt.x - 5, rt.topY + 185, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f2eef4';
        ctx.beginPath();
        ctx.arc(rt.x + 5, rt.topY + 185, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    function drawWordZonesAndSignboards(state) {
      const zones = state.stageDef.zones;
      const t = state.time;

      for (let i = 0; i < zones.length; i++) {
        const z = zones[i];
        const isSolved = z.targetWords.some(function (w) { return state.activePowerWords.has(w); });
        const isFocused = state.activeZoneId === z.id;

        ctx.save();
        // Illuminated frosted Word Scrambler Signboard hanging above zone (typoman_2.png centerpiece!)
        const boardW = Math.max(122, z.signLetters.length * 26 + 34);
        const boardH = 66;
        const bx = z.signX;
        const by = z.signY;

        // Suspension cables
        ctx.strokeStyle = '#18131a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx + 16, by);
        ctx.lineTo(bx + 16, by - 140);
        ctx.moveTo(bx + boardW - 16, by);
        ctx.lineTo(bx + boardW - 16, by - 140);
        ctx.stroke();

        global.GamesParkGraphics?.drawGlow(
          ctx,
          bx + boardW * 0.5,
          by + boardH * 0.5,
          Math.max(boardW, boardH) * 0.7,
          isSolved ? '#f6ca70' : '#e4e0e8',
          isSolved ? 0.44 : 0.26
        );

        const panelGrad = ctx.createLinearGradient(bx, by, bx, by + boardH);
        if (isSolved) {
          panelGrad.addColorStop(0, '#fff4cf');
          panelGrad.addColorStop(1, '#d9b56c');
        } else {
          panelGrad.addColorStop(0, '#dcd8df');
          panelGrad.addColorStop(1, '#a7a0ac');
        }
        ctx.fillStyle = panelGrad;
        ctx.fillRect(bx, by, boardW, boardH);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = isSolved ? 'rgba(246, 202, 112, 0.42)' : 'rgba(228, 224, 232, 0.24)';
        ctx.lineWidth = isSolved ? 6 : 4;
        ctx.strokeRect(bx - 1, by - 1, boardW + 2, boardH + 2);
        ctx.restore();

        // Dark top/bottom iron frame rails on signboard
        ctx.fillStyle = '#171319';
        ctx.fillRect(bx - 3, by - 4, boardW + 6, 6);
        ctx.fillRect(bx - 3, by + boardH - 2, boardW + 6, 6);

        // Dark serif letters displayed on frosted signboard
        ctx.fillStyle = '#1a151c';
        ctx.font = '700 22px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const spacing = (boardW - 26) / Math.max(1, z.signLetters.length);
        for (let k = 0; k < z.signLetters.length; k++) {
          ctx.fillText(z.signLetters[k], bx + 13 + spacing * (k + 0.5), by + 27);
        }

        // Small status caption inside bottom of signboard
        ctx.font = '700 9.5px system-ui, sans-serif';
        ctx.fillStyle = isSolved ? '#3c2508' : '#3a323e';
        ctx.fillText(isSolved ? 'ACTIVE' : z.name.toUpperCase(), bx + boardW * 0.5, by + boardH - 13);

        // Hanging white backlit terminal lamp below signboard left edge (typoman_2.png detail)
        ctx.fillStyle = '#141117';
        ctx.fillRect(bx + 10, by + boardH + 22, 22, 24);
        ctx.fillStyle = isSolved ? '#ffe8a8' : '#eae6ee';
        ctx.fillRect(bx + 13, by + boardH + 26, 16, 13);

        // Illuminated floor Word Zone track rail
        ctx.fillStyle = isSolved
          ? 'rgba(244, 198, 102, 0.28)'
          : (isFocused ? 'rgba(232, 214, 224, 0.2)' : 'rgba(180, 162, 174, 0.11)');
        ctx.fillRect(z.x, z.y - 5, z.w, 6);

        // Subtle animated edge brackets on floor track
        ctx.strokeStyle = isSolved ? '#f5cb73' : (isFocused ? 'rgba(245, 214, 152, 0.65)' : 'rgba(180, 164, 176, 0.3)');
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(z.x, z.y - 12);
        ctx.lineTo(z.x, z.y);
        ctx.lineTo(z.x + 12, z.y);
        ctx.moveTo(z.x + z.w, z.y - 12);
        ctx.lineTo(z.x + z.w, z.y);
        ctx.lineTo(z.x + z.w - 12, z.y);
        ctx.stroke();

        // Subtle pulse shimmer along active zone
        if (isFocused && !isSolved) {
          const pulse = 0.25 + 0.2 * Math.sin(t * 3.4);
          ctx.fillStyle = 'rgba(242, 200, 114, ' + pulse.toFixed(3) + ')';
          ctx.fillRect(z.x + 4, z.y - 3, z.w - 8, 2);
        }

        ctx.restore();
      }
    }

    function drawPlatformsAndMechanisms(state, theme, cam) {
      const plats = state.stageDef.platforms;
      const t = state.time;
      const camX = cam ? cam.camX : 0;
      const viewBottom = cam ? cam.camY + cam.viewH + 100 : WORLD_H + 80;

      // Chasm crimson ambient updraft glow on Stage 3 (and shafts)
      if (state.stageIndex === 2) {
        const chasmBottom = Math.max(WORLD_H + 60, viewBottom);
        const cGrad = ctx.createLinearGradient(0, GROUND_Y - 10, 0, chasmBottom);
        cGrad.addColorStop(0, 'rgba(218, 52, 68, 0)');
        cGrad.addColorStop(1, theme.chasmGlow);
        ctx.fillStyle = cGrad;
        ctx.fillRect(586, GROUND_Y - 10, 420, chasmBottom - (GROUND_Y - 10));
      }

      // Solid platforms
      for (let i = 0; i < plats.length; i++) {
        const p = plats[i];
        const isGround = p.y >= GROUND_Y - 6 && p.h >= 100;
        const drawX = isGround && p.x <= 8 && camX < 0 ? Math.min(p.x, camX - 80) : p.x;
        const drawW = p.w + (p.x - drawX);
        const drawH = isGround ? Math.max(p.h, viewBottom - p.y) : p.h;
        ctx.save();
        const pGrad = ctx.createLinearGradient(drawX, p.y, drawX, p.y + Math.min(drawH, 160));
        pGrad.addColorStop(0, '#231f25');
        pGrad.addColorStop(0.18, '#151217');
        pGrad.addColorStop(1, '#0b090d');
        ctx.fillStyle = pGrad;
        ctx.fillRect(drawX, p.y, drawW, drawH);

        // Crisp metallic top deck rim
        ctx.fillStyle = p.kind === 'catwalk' ? '#5e5362' : '#473e47';
        ctx.fillRect(drawX, p.y, drawW, 3);

        // Subtle steel rivets & seam lines
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        for (let rx = drawX + 24; rx < drawX + drawW - 16; rx += 56) {
          ctx.fillRect(rx, p.y + 9, 3, 3);
        }
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 1;
        for (let sx = drawX + 120; sx < drawX + drawW - 20; sx += 160) {
          ctx.beginPath();
          ctx.moveTo(sx, p.y + 3);
          ctx.lineTo(sx, p.y + Math.min(drawH, 80));
          ctx.stroke();
        }
        ctx.restore();
      }

      // Steel-Letter Bridges
      for (let i = 0; i < state.bridges.length; i++) {
        const br = state.bridges[i];
        ctx.save();
        // Faint dashed blueprint guide across abyss before forging
        if (!br.active) {
          ctx.strokeStyle = 'rgba(220, 198, 210, 0.2)';
          ctx.setLineDash([8, 8]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(br.x + 6, br.y + 4);
          ctx.lineTo(br.x + br.w - 6, br.y + 4);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          const letters = (br.wordUsed || 'BRIDGE').split('');
          const segW = br.w / letters.length;
          for (let k = 0; k < letters.length; k++) {
            const segProg = Math.max(0, Math.min(1, br.progress * letters.length - k * 0.72));
            if (segProg <= 0) continue;
            const sx = br.x + k * segW;
            const dropY = br.y - (1 - segProg) * 48;

            ctx.globalAlpha = segProg;
            // Forged steel girder segment
            ctx.fillStyle = '#1b171d';
            ctx.fillRect(sx + 1, dropY, segW - 2, br.h);
            // Warm molten-gold top weld deck
            ctx.fillStyle = '#f2c56b';
            ctx.fillRect(sx + 2, dropY, segW - 4, 4);
            // Riveted steel frame
            ctx.strokeStyle = 'rgba(245, 206, 126, 0.65)';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(sx + 2, dropY + 1, segW - 4, br.h - 2);
            // Embossed structural bridge letter
            ctx.fillStyle = '#ffeab0';
            ctx.font = '700 20px Georgia, serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(letters[k], sx + segW * 0.5, dropY + br.h * 0.56);
          }
        }
        ctx.restore();
      }

      // Industrial Lifts (vented dark box platform straight from typoman_2.png!)
      for (let i = 0; i < state.lifts.length; i++) {
        const lf = state.lifts[i];
        ctx.save();
        // Vertical lift guide rails
        ctx.strokeStyle = lf.powered ? 'rgba(244, 198, 102, 0.34)' : 'rgba(160, 145, 160, 0.16)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(lf.x + 14, lf.minY);
        ctx.lineTo(lf.x + 14, lf.maxY + lf.h + 30);
        ctx.moveTo(lf.x + lf.w - 14, lf.minY);
        ctx.lineTo(lf.x + lf.w - 14, lf.maxY + lf.h + 30);
        ctx.stroke();

        // Dark industrial steel platform body
        const lGrad = ctx.createLinearGradient(lf.x, lf.y, lf.x, lf.y + lf.h);
        lGrad.addColorStop(0, '#2a242c');
        lGrad.addColorStop(1, '#120f14');
        ctx.fillStyle = lGrad;
        ctx.fillRect(lf.x, lf.y, lf.w, lf.h);

        ctx.strokeStyle = lf.powered ? '#f2c76e' : '#524957';
        ctx.lineWidth = 2;
        ctx.strokeRect(lf.x, lf.y, lf.w, lf.h);

        // Top anchor lugs (like typoman_2.png)
        ctx.fillStyle = '#18141a';
        ctx.fillRect(lf.x + 16, lf.y - 5, 12, 5);
        ctx.fillRect(lf.x + lf.w - 28, lf.y - 5, 12, 5);

        // Illuminated white/gold chassis vent slots (matching typoman_2.png)
        ctx.fillStyle = lf.powered ? '#ffebb0' : 'rgba(235, 230, 236, 0.72)';
        const vents = 4;
        for (let v = 0; v < vents; v++) {
          const vx = lf.x + 18 + v * ((lf.w - 46) / (vents - 1));
          ctx.fillRect(vx, lf.y + 8, 10, 4);
          ctx.fillRect(vx + 3, lf.y + 16, 4, 6);
        }

        // Upward chevron shimmer when powered
        if (lf.powered) {
          const pulse = 0.45 + 0.45 * Math.sin(t * 5);
          ctx.strokeStyle = 'rgba(255, 230, 152, ' + pulse.toFixed(2) + ')';
          ctx.lineWidth = 2;
          const cx = lf.x + lf.w * 0.5;
          const cy = lf.y - 12 - ((t * 22) % 16);
          ctx.beginPath();
          ctx.moveTo(cx - 10, cy + 5);
          ctx.lineTo(cx, cy - 3);
          ctx.lineTo(cx + 10, cy + 5);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Crimson / Gold Warning Switches & Beacons (matching typoman_1.png!)
      for (let i = 0; i < state.beacons.length; i++) {
        const b = state.beacons[i];
        ctx.save();
        // Pedestal block
        ctx.fillStyle = '#141015';
        ctx.strokeStyle = '#3d333c';
        ctx.lineWidth = 1.5;
        ctx.fillRect(b.x - 14, b.y, 28, 26);
        ctx.strokeRect(b.x - 14, b.y, 28, 26);

        // Glowing top switch cap (crimson when off, warm gold when powered!)
        const pulse = 0.65 + 0.35 * Math.sin(t * (b.active ? 3.2 : 4.6));
        const glowColor = b.active ? 'rgba(246, 206, 114, ' + (0.55 * pulse).toFixed(2) + ')' : 'rgba(226, 48, 66, ' + (0.65 * pulse).toFixed(2) + ')';
        const rad = ctx.createRadialGradient(b.x, b.y - 2, 2, b.x, b.y - 2, 28);
        rad.addColorStop(0, glowColor);
        rad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rad;
        ctx.beginPath();
        ctx.arc(b.x, b.y - 2, 28, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = b.active ? '#ffe7a0' : '#ea3b4d';
        ctx.beginPath();
        ctx.moveTo(b.x - 10, b.y);
        ctx.lineTo(b.x - 6, b.y - 6);
        ctx.lineTo(b.x + 6, b.y - 6);
        ctx.lineTo(b.x + 10, b.y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Heavy Iron Gates
      for (let i = 0; i < state.gates.length; i++) {
        const g = state.gates[i];
        ctx.save();
        // Hoist chains above gate
        ctx.strokeStyle = '#2d262e';
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(g.x + g.w * 0.5, g.y);
        ctx.lineTo(g.x + g.w * 0.5, g.openY - 120);
        ctx.stroke();
        ctx.setLineDash([]);

        // Heavy steel gate slab
        const gGrad = ctx.createLinearGradient(g.x, g.y, g.x + g.w, g.y);
        gGrad.addColorStop(0, '#27222a');
        gGrad.addColorStop(0.5, '#161318');
        gGrad.addColorStop(1, '#0d0a0f');
        ctx.fillStyle = gGrad;
        ctx.fillRect(g.x, g.y, g.w, g.h);

        ctx.strokeStyle = g.open ? '#e5bc68' : '#4f4551';
        ctx.lineWidth = 2;
        ctx.strokeRect(g.x, g.y, g.w, g.h);

        // Cross braces
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(g.x + 4, g.y + 12);
        ctx.lineTo(g.x + g.w - 4, g.y + g.h - 12);
        ctx.moveTo(g.x + g.w - 4, g.y + 12);
        ctx.lineTo(g.x + 4, g.y + g.h - 12);
        ctx.stroke();

        // Status lock dot on gate
        ctx.fillStyle = g.open ? '#ffe8a8' : '#d9384a';
        ctx.beginPath();
        ctx.arc(g.x + g.w * 0.5, g.y + g.h - 24, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    function drawExitPortal(state) {
      const ex = state.stageDef.exit;
      const unlocked = engine.isExitUnlocked();
      const t = state.time;
      const cx = ex.x + ex.w * 0.5;
      const cy = ex.y + ex.h * 0.5;

      ctx.save();
      // Volumetric light rays spilling from unlocked exit doorway
      if (unlocked) {
        const beam = ctx.createRadialGradient(cx, cy, 10, cx, cy, 125);
        beam.addColorStop(0, 'rgba(255, 236, 174, 0.55)');
        beam.addColorStop(0.55, 'rgba(240, 188, 98, 0.18)');
        beam.addColorStop(1, 'rgba(240, 188, 98, 0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.arc(cx, cy, 125, 0, Math.PI * 2);
        ctx.fill();
      }

      // Arched steel portal frame
      ctx.fillStyle = '#120e14';
      ctx.beginPath();
      ctx.moveTo(ex.x - 8, ex.y + ex.h);
      ctx.lineTo(ex.x - 8, ex.y + 28);
      ctx.arc(cx, ex.y + 28, ex.w * 0.5 + 8, Math.PI, 0);
      ctx.lineTo(ex.x + ex.w + 8, ex.y + ex.h);
      ctx.closePath();
      ctx.fill();

      // Inner doorway glow or dark sealed recess
      const innerGrad = ctx.createLinearGradient(ex.x, ex.y, ex.x, ex.y + ex.h);
      if (unlocked) {
        innerGrad.addColorStop(0, '#fff6d4');
        innerGrad.addColorStop(0.55, '#ecc170');
        innerGrad.addColorStop(1, '#9d6a32');
      } else {
        innerGrad.addColorStop(0, '#241b24');
        innerGrad.addColorStop(1, '#0e0a10');
      }
      ctx.fillStyle = innerGrad;
      ctx.beginPath();
      ctx.moveTo(ex.x, ex.y + ex.h);
      ctx.lineTo(ex.x, ex.y + 28);
      ctx.arc(cx, ex.y + 28, ex.w * 0.5, Math.PI, 0);
      ctx.lineTo(ex.x + ex.w, ex.y + ex.h);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = unlocked ? '#ffe7a3' : '#473d49';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Label above doorway
      ctx.font = '700 11px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = unlocked ? '#fff0be' : '#9c8c98';
      const label = state.stageIndex === 4 ? 'DAWN' : 'EXIT';
      ctx.fillText(label, cx, ex.y - 12 + (unlocked ? Math.sin(t * 3.5) * 2.5 : 0));
      ctx.restore();
    }

    function drawMonsters(state) {
      const t = state.time;

      for (let i = 0; i < state.monsters.length; i++) {
        const m = state.monsters[i];

        // Dark ink thorn barrier behind unpurified monster
        if (!m.purified && m.barrierX) {
          ctx.save();
          ctx.fillStyle = '#09060b';
          ctx.fillRect(m.barrierX, 360, 22, 220);
          ctx.strokeStyle = '#c82d42';
          ctx.lineWidth = 1.6;
          for (let ty = 370; ty < 570; ty += 24) {
            const sway = Math.sin(t * 3 + ty * 0.1) * 5;
            ctx.beginPath();
            ctx.moveTo(m.barrierX, ty);
            ctx.lineTo(m.barrierX - 12 + sway, ty - 8);
            ctx.lineTo(m.barrierX + 22, ty + 6);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Purified radiant fade-out
        if (m.purified) {
          if (m.purifyAnim < 1) {
            ctx.save();
            const alpha = 1 - m.purifyAnim;
            const cx = m.x + m.w * 0.5;
            const cy = m.y - m.h * 0.5 - m.purifyAnim * 44;
            ctx.globalAlpha = alpha;
            const rad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 120 * (0.4 + m.purifyAnim));
            rad.addColorStop(0, 'rgba(255, 246, 200, 0.9)');
            rad.addColorStop(1, 'rgba(245, 198, 98, 0)');
            ctx.fillStyle = rad;
            ctx.beginPath();
            ctx.arc(cx, cy, 120 * (0.4 + m.purifyAnim), 0, Math.PI * 2);
            ctx.fill();

            ctx.font = '700 44px Georgia, serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#fff5cf';
            ctx.fillText(m.purifiedWord, cx, cy);
            ctx.restore();
          }
          continue;
        }

        // Active Shadow Monster sculpted from jagged living letters (DOOM / HATE)
        ctx.save();
        const cx = m.x + m.w * 0.5;
        const baseY = m.y;

        // Menacing dark smoke aura
        const aura = ctx.createRadialGradient(cx, baseY - 42, 16, cx, baseY - 42, 118);
        aura.addColorStop(0, 'rgba(10, 4, 12, 0.86)');
        aura.addColorStop(0.65, 'rgba(138, 18, 38, 0.22)');
        aura.addColorStop(1, 'rgba(10, 4, 12, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx, baseY - 42, 118, 0, Math.PI * 2);
        ctx.fill();

        // Writhing black ink tendrils anchoring the beast
        ctx.strokeStyle = '#070508';
        ctx.lineCap = 'round';
        for (let k = 0; k < 8; k++) {
          const anchorX = m.x + 14 + (k / 7) * (m.w - 28);
          const sway = Math.sin(m.phase * 1.4 + k * 0.9) * 18;
          ctx.lineWidth = 4.5 - (k % 2);
          ctx.beginPath();
          ctx.moveTo(anchorX, baseY - 34);
          ctx.quadraticCurveTo(anchorX + sway, baseY - 72 - (k % 3) * 16, anchorX + sway * 1.35, baseY - 102 - (k % 2) * 20);
          ctx.stroke();

          // Lower leg tendrils scraping the floor
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(anchorX, baseY - 24);
          ctx.quadraticCurveTo(anchorX - sway * 0.4, baseY - 8, anchorX + Math.cos(m.phase * 2 + k) * 10, baseY + 2);
          ctx.stroke();
        }

        // Monster word letters (D O O M / H A T E)
        const chars = m.word.split('');
        const spacing = m.w / chars.length;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (let c = 0; c < chars.length; c++) {
          const lx = m.x + spacing * (c + 0.5);
          const bob = Math.sin(m.phase * 1.6 + c * 1.1) * 5;
          const ly = baseY - 48 + bob;
          const tilt = Math.sin(m.phase + c * 1.3) * 0.09;

          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(tilt);
          ctx.font = '700 54px Georgia, serif';
          ctx.fillStyle = '#09060b';
          ctx.strokeStyle = 'rgba(218, 52, 72, 0.72)';
          ctx.lineWidth = 2;
          ctx.fillText(chars[c], 0, 0);
          ctx.strokeText(chars[c], 0, 0);

          // Glowing crimson eyes inside the two middle letters!
          if (c === 1 || c === 2) {
            const eyePulse = 0.75 + 0.25 * Math.sin(t * 7 + c);
            global.GamesParkGraphics?.drawGlow(ctx, 0, -3, 18, '#ff2a46', 0.62 * eyePulse);
            ctx.fillStyle = 'rgba(255, 58, 82, ' + eyePulse.toFixed(2) + ')';
            ctx.beginPath();
            ctx.ellipse(0, -3, 6.2, 4.2, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fff0f2';
            ctx.beginPath();
            ctx.arc(0, -3, 2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        ctx.restore();
      }
    }

    function drawLetterBlocks(state) {
      const h = state.hero;
      const hcx = h ? h.x + h.w * 0.5 : -999;
      const hcy = h ? h.y + h.h * 0.5 : -999;
      const t = state.time;

      for (let i = 0; i < state.letters.length; i++) {
        const lt = state.letters[i];
        const cx = lt.x + lt.w * 0.5;
        const cy = lt.y + lt.h * 0.5;
        const nearHero = !lt.carried && Math.hypot(cx - hcx, cy - hcy) <= 82;

        ctx.save();

        // Warm-gold aura when part of an active Power Word
        if (lt.glow > 0.03) {
          const rad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 48);
          rad.addColorStop(0, 'rgba(255, 224, 134, ' + (0.58 * lt.glow).toFixed(3) + ')');
          rad.addColorStop(1, 'rgba(245, 186, 76, 0)');
          ctx.fillStyle = rad;
          ctx.beginPath();
          ctx.arc(cx, cy, 48, 0, Math.PI * 2);
          ctx.fill();
        } else if (lt.warningGlow > 0.05) {
          const wRad = ctx.createRadialGradient(cx, cy, 6, cx, cy, 34);
          wRad.addColorStop(0, 'rgba(218, 46, 66, ' + (0.34 * lt.warningGlow).toFixed(3) + ')');
          wRad.addColorStop(1, 'rgba(218, 46, 66, 0)');
          ctx.fillStyle = wRad;
          ctx.beginPath();
          ctx.arc(cx, cy, 34, 0, Math.PI * 2);
          ctx.fill();
        }

        // Ground contact shadow
        if (lt.onGround) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
          ctx.beginPath();
          ctx.ellipse(cx, lt.y + lt.h + 1, lt.w * 0.48, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // 3D-shaded forged metallic/ink block extrusion (top bevel + right bevel)
        const depth = 5;
        ctx.fillStyle = lt.glow > 0.4 ? '#6e4e20' : '#2e2932';
        ctx.beginPath();
        ctx.moveTo(lt.x, lt.y);
        ctx.lineTo(lt.x + depth, lt.y - depth);
        ctx.lineTo(lt.x + lt.w + depth, lt.y - depth);
        ctx.lineTo(lt.x + lt.w, lt.y);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = lt.glow > 0.4 ? '#4d3514' : '#120f15';
        ctx.beginPath();
        ctx.moveTo(lt.x + lt.w, lt.y);
        ctx.lineTo(lt.x + lt.w + depth, lt.y - depth);
        ctx.lineTo(lt.x + lt.w + depth, lt.y + lt.h - depth);
        ctx.lineTo(lt.x + lt.w, lt.y + lt.h);
        ctx.closePath();
        ctx.fill();

        // Main block face gradient
        const faceGrad = ctx.createLinearGradient(lt.x, lt.y, lt.x, lt.y + lt.h);
        if (lt.glow > 0.4) {
          faceGrad.addColorStop(0, '#3a2b17');
          faceGrad.addColorStop(1, '#1c140c');
        } else {
          faceGrad.addColorStop(0, '#2a242d');
          faceGrad.addColorStop(1, '#141117');
        }
        ctx.fillStyle = faceGrad;
        ctx.fillRect(lt.x, lt.y, lt.w, lt.h);

        // Crisp metallic border
        if (lt.glow > 0.25) {
          ctx.strokeStyle = '#ffd980';
          ctx.lineWidth = 2.4;
        } else if (nearHero && state.mode === 'playing') {
          ctx.strokeStyle = 'rgba(244, 212, 148, 0.85)';
          ctx.lineWidth = 2;
        } else if (lt.warningGlow > 0.1) {
          ctx.strokeStyle = 'rgba(224, 68, 86, 0.72)';
          ctx.lineWidth = 1.8;
        } else {
          ctx.strokeStyle = 'rgba(212, 198, 208, 0.45)';
          ctx.lineWidth = 1.6;
        }
        ctx.strokeRect(lt.x + 0.5, lt.y + 0.5, lt.w - 1, lt.h - 1);

        // Corner bolts
        ctx.fillStyle = lt.glow > 0.4 ? '#f5cb73' : 'rgba(220, 210, 218, 0.35)';
        ctx.fillRect(lt.x + 4, lt.y + 4, 2.5, 2.5);
        ctx.fillRect(lt.x + lt.w - 6.5, lt.y + 4, 2.5, 2.5);
        ctx.fillRect(lt.x + 4, lt.y + lt.h - 6.5, 2.5, 2.5);
        ctx.fillRect(lt.x + lt.w - 6.5, lt.y + lt.h - 6.5, 2.5, 2.5);

        // Bold embossed serif typography
        ctx.font = '700 31px Georgia, "Times New Roman", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
        ctx.fillText(lt.char, cx + 1.2, cy + 2.2);

        if (lt.glow > 0.3) {
          global.GamesParkGraphics?.drawGlow(ctx, cx, cy + 1, 22, '#ffd46c', 0.45 * Math.min(1, lt.glow));
          ctx.fillStyle = '#fff2be';
        } else {
          ctx.fillStyle = '#f3ece4';
        }
        ctx.fillText(lt.char, cx, cy + 1);

        // Subtle floating interact hint above nearby grabbable block
        if (nearHero && state.mode === 'playing' && !h.carryingId && !lt.activeWord) {
          const hintY = lt.y - 12 + Math.sin(t * 4.5) * 2.5;
          ctx.font = '700 10px system-ui, sans-serif';
          ctx.fillStyle = 'rgba(255, 236, 184, 0.88)';
          ctx.fillText('E / Q', cx, hintY);
        }

        ctx.restore();
      }
    }

    function drawHero(state) {
      const h = state.hero;
      if (!h) return;

      const cx = h.x + h.w * 0.5;
      const footY = h.y + h.h;
      const moving = h.onGround && Math.abs(h.vx) > 18;
      const stride = moving ? Math.sin(h.walkPhase * 2) : 0;
      const breathe = Math.sin(state.time * 2.8) * 1.4;
      const airTilt = !h.onGround ? Math.max(-0.14, Math.min(0.14, h.vy * 0.00028 * h.facing)) : 0;
      const pushLean = h.pushing ? 0.16 * h.facing : (moving ? 0.06 * h.facing : 0);

      ctx.save();
      if (h.invuln > 0 && Math.floor(state.time * 16) % 2 === 0) {
        ctx.globalAlpha = 0.58;
      }

      // Ground contact shadow
      if (h.onGround) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
        ctx.beginPath();
        ctx.ellipse(cx, footY + 1, 16, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.translate(cx, footY);
      ctx.rotate(airTilt + pushLean);

      const inkFill = '#09070b';
      const rimStroke = '#dfd4dc';

      // === Sculpted H Torso & Animated Legs ===
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      const legSwingL = stride * 6;
      const legSwingR = -stride * 6;
      const liftL = !h.onGround ? -4 : Math.max(0, -stride * 3.5);
      const liftR = !h.onGround ? -2 : Math.max(0, stride * 3.5);

      // Left vertical serif pillar of H
      ctx.strokeStyle = rimStroke;
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(-7, -34 + breathe * 0.4);
      ctx.lineTo(-7 + legSwingL, -2 - liftL);
      ctx.stroke();

      ctx.strokeStyle = inkFill;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-7, -34 + breathe * 0.4);
      ctx.lineTo(-7 + legSwingL, -2 - liftL);
      ctx.stroke();

      // Right vertical serif pillar of H
      ctx.strokeStyle = rimStroke;
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(7, -34 + breathe * 0.4);
      ctx.lineTo(7 + legSwingR, -2 - liftR);
      ctx.stroke();

      ctx.strokeStyle = inkFill;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(7, -34 + breathe * 0.4);
      ctx.lineTo(7 + legSwingR, -2 - liftR);
      ctx.stroke();

      // Horizontal H crossbar + tiny serif feet
      ctx.fillStyle = inkFill;
      ctx.strokeStyle = rimStroke;
      ctx.lineWidth = 1.2;
      ctx.fillRect(-8, -22 + breathe * 0.4, 16, 4.5);
      ctx.strokeRect(-8, -22 + breathe * 0.4, 16, 4.5);

      // Serif foot bars
      ctx.fillRect(-11 + legSwingL, -3.5 - liftL, 8, 3);
      ctx.fillRect(3 + legSwingR, -3.5 - liftR, 8, 3);

      // === E & R Expressive Arms ===
      const armReachY = h.carryingId ? -41 : (h.pushing ? -27 : -24 + breathe * 0.6);
      const backArmChar = h.facing > 0 ? 'E' : 'R';
      const frontArmChar = h.facing > 0 ? 'R' : 'E';

      ctx.font = '700 18px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Back arm
      ctx.save();
      const backX = -11 * h.facing + (h.carryingId ? 4 * h.facing : -stride * 4);
      ctx.translate(backX, armReachY);
      ctx.rotate(h.carryingId ? -0.45 * h.facing : stride * 0.25);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = rimStroke;
      ctx.strokeText(backArmChar, 0, 0);
      ctx.fillStyle = inkFill;
      ctx.fillText(backArmChar, 0, 0);
      ctx.restore();

      // Front arm
      ctx.save();
      const frontX = 11 * h.facing + (h.pushing ? 5 * h.facing : (h.carryingId ? 4 * h.facing : stride * 4));
      ctx.translate(frontX, armReachY);
      ctx.rotate(h.carryingId ? -0.55 * h.facing : (h.pushing ? -0.3 * h.facing : -stride * 0.25));
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = rimStroke;
      ctx.strokeText(frontArmChar, 0, 0);
      ctx.fillStyle = inkFill;
      ctx.fillText(frontArmChar, 0, 0);
      ctx.restore();

      // === O Head (crisp sculpted serif O ring with expressive eyes) ===
      const headY = -43 + breathe;
      ctx.save();
      ctx.translate(h.facing * 1.5, headY);
      ctx.beginPath();
      ctx.arc(0, 0, 11.2, 0, Math.PI * 2);
      ctx.fillStyle = inkFill;
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#efe5d6';
      ctx.stroke();

      // Inner hollow ring of the letter O
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.2, 6.4, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(210, 188, 200, 0.22)';
      ctx.fill();

      // Expressive luminous Hero eyes looking in facing direction
      const eyeOff = h.facing * 2.2;
      ctx.fillStyle = '#fff5d8';
      ctx.beginPath();
      ctx.arc(eyeOff - 2.3, -1, 1.5, 0, Math.PI * 2);
      ctx.arc(eyeOff + 2.3, -1, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    function drawParticlesAndFloaters(state) {
      // Drifting atmospheric ash / golden motes
      for (let i = 0; i < state.motes.length; i++) {
        const m = state.motes[i];
        ctx.fillStyle = (m.gold || state.dawnFactor > 0.35)
          ? 'rgba(255, 224, 146, ' + (m.alpha * 0.9).toFixed(2) + ')'
          : 'rgba(222, 210, 218, ' + m.alpha.toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Active burst particles
      for (let i = 0; i < state.particles.length; i++) {
        const p = state.particles[i];
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.45 + 0.55 * alpha), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating serif word proclamations
      for (let i = 0; i < state.floaters.length; i++) {
        const f = state.floaters[i];
        const p = f.life / f.maxLife;
        const alpha = p < 0.15 ? p / 0.15 : Math.max(0, 1 - (p - 0.15) / 0.85);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = '700 ' + Math.round(20 * f.scale) + 'px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3.5;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.82)';
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }
    }

    function drawVignetteAndFlash(state) {
      global.GamesParkGraphics?.drawCinematicGrade(ctx, cssWidth, cssHeight, 'default');

      if (state.flashAlpha > 0.005 && state.flashColor) {
        ctx.save();
        ctx.globalAlpha = state.flashAlpha;
        ctx.fillStyle = state.flashColor;
        ctx.fillRect(0, 0, cssWidth, cssHeight);
        ctx.restore();
      }
    }

    function render() {
      if (!gfxUnsub && global.GamesParkGraphics?.onChange) bindGraphics();
      resize();
      const state = engine.state;
      const theme = THEMES[state.stageDef.theme] || THEMES['sepia-ruins'];

      ctx.save();
      ctx.scale(dpr, dpr);

      const cam = computeCamera(state);
      drawSkyAndAtmosphere(state, theme, cam);

      // Apply camera transform & subtle screen shake
      const shakeX = state.shakeTime > 0 ? (Math.random() - 0.5) * state.shakeMag * 2 : 0;
      const shakeY = state.shakeTime > 0 ? (Math.random() - 0.5) * state.shakeMag * 2 : 0;

      ctx.save();
      ctx.scale(cam.scale, cam.scale);
      ctx.translate(-cam.camX + shakeX, -cam.camY + shakeY);

      drawParallaxBackdrop(state, theme, cam);
      drawWorldScenery(state, theme);
      drawWordZonesAndSignboards(state);
      drawPlatformsAndMechanisms(state, theme, cam);
      drawExitPortal(state);
      drawMonsters(state);
      drawLetterBlocks(state);
      drawHero(state);
      drawParticlesAndFloaters(state);

      ctx.restore();

      drawVignetteAndFlash(state);
      ctx.restore();
    }

    return {
      resize: resize,
      render: render
    };
  }

  global.TypomanRenderer = { create: createRenderer };
})(window);
