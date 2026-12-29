// Oddmar: Viking Forest — High-Graphics Hand-Painted Nordic Storybook Canvas2D Renderer

import { VIEW_H, WATER_Y } from './engine.js';

const ELDER_FUTHARK = ['ᚠ', 'ᚢ', 'ᚦ', 'ᚨ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚹ', 'ᚺ', 'ᚾ', 'ᛁ', 'ᛃ', 'ᛇ', 'ᛈ', 'ᛉ', 'ᛊ', 'ᛏ', 'ᛒ', 'ᛖ', 'ᛗ', 'ᛚ', 'ᛜ', 'ᛞ', 'ᛟ'];

export class OddmarRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.cssW = 960;
    this.cssH = 540;
    this.dpr = 1;
  }

  resize(width, height) {
    this.cssW = Math.max(1, Math.round(width));
    this.cssH = Math.max(1, Math.round(height));
    this.dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.round(this.cssW * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.cssH * this.dpr));
  }

  render(S) {
    const ctx = this.ctx;
    if (!ctx) return;

    const w = this.cssW;
    const h = this.cssH;
    const t = S.elapsedSec;
    const theme = S.stage.theme;

    // Responsive world framing: exact 960x540 on 16:9 desktop, guaranteed >=560 horizontal visibility on portrait mobile
    let scale = h / VIEW_H;
    if (w / scale < 560) {
      scale = w / 560;
    }
    const worldW = w / scale;
    const worldH = h / scale;
    const verticalOffset = (worldH - VIEW_H) * 0.56;

    const insets =
      typeof window !== 'undefined' &&
      window.GamesParkLandscape &&
      typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
        ? window.GamesParkLandscape.getSafePlayInsets()
        : { top: 0, bottom: 0, left: 0, right: 0 };
    const leftLead = insets.left > 0 ? Math.min(worldW * 0.16, (insets.left * 0.8) / scale) : 0;
    const bottomLift = insets.bottom > 0 ? (insets.bottom * 0.48) / scale : 0;
    const leadBlend = leftLead > 0 ? Math.max(0, Math.min(1, 1 - S.camera.x / Math.max(1, leftLead * 2.2))) : 0;

    const shakeX = S.camera.shake > 0.2 ? (Math.random() - 0.5) * S.camera.shake : 0;
    const shakeY = S.camera.shake > 0.2 ? (Math.random() - 0.5) * S.camera.shake : 0;
    const camX = S.camera.x - leftLead * leadBlend + shakeX;
    const camY = -verticalOffset + bottomLift + shakeY;
    const viewBottom = camY + worldH + 60;

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. Luminous Turquoise-Mint Daylight Sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, theme.skyTop);
    skyGrad.addColorStop(0.54, theme.skyMid);
    skyGrad.addColorStop(1, theme.skyLow);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Transform into logical world coordinates
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(0, -camY);

    // 2. Soft Painted Storybook Clouds & Volumetric Diagonal Sunbeams
    this._drawClouds(ctx, camX, worldW, t);
    this._drawSunbeams(ctx, camX, worldW, worldH, theme, t);

    // 3. Far Parallax Pine Ridges & Warm Autumn Oak Canopies
    this._drawFarForest(ctx, camX, worldW, theme);

    // 4. Rolling Golden-Chartreuse Sunlit Meadows
    this._drawSunlitMeadows(ctx, camX, worldW, theme);

    // 5. Monumental Weathered-Emerald Dragon-Prow Viking Longships (Midground Parallax)
    this._drawMidgroundLongships(ctx, S, camX, worldW, theme, t);

    // 6. Ancient Valhalla Rune Totems (Background Landmarks)
    this._drawRuneTotems(ctx, S, camX, worldW, t);

    // 7. World-Space Layer
    ctx.save();
    ctx.translate(-camX, 0);

    // Translucent Golden Valhalla Rune Shockwave Rings (behind/around hero & mushrooms for magical depth)
    for (const sw of S.shockwaves) {
      this._drawValhallaShockwave(ctx, sw, t);
    }

    // Terrain Platforms (Piers, Cliffs, Elevated Longship Decks)
    for (const plat of S.stage.platforms) {
      if (plat.x + plat.w < camX - 120 || plat.x > camX + worldW + 120) continue;
      this._drawPlatform(ctx, plat, theme, t, camX, viewBottom);
    }

    // Checkpoint Rune Pillar & Grand Valhalla Portal Stone
    this._drawCheckpoint(ctx, S.stage.checkpoint, S.checkpointActivated, t);
    this._drawValhallaPortal(ctx, S.stage.portal, Boolean(S.boss && !S.boss.defeated), t);

    // Spiked Forest Brambles
    for (const b of S.brambles) {
      if (b.cleared) continue;
      if (b.x + b.w < camX - 60 || b.x > camX + worldW + 60) continue;
      this._drawBrambles(ctx, b, t);
    }

    // Wooden Viking Rune Crates
    for (const c of S.crates) {
      if (c.broken) continue;
      if (c.x < camX - 60 || c.x > camX + worldW + 60) continue;
      this._drawCrate(ctx, c);
    }

    // Giant Spotted Crimson-and-White Bouncy Mushrooms
    for (const m of S.mushrooms) {
      if (m.x < camX - 90 || m.x > camX + worldW + 90) continue;
      this._drawMushroom(ctx, m, t);
    }

    // Golden Triangular Rune Shards (△)
    for (const r of S.runes) {
      if (r.collected) continue;
      if (r.x < camX - 40 || r.x > camX + worldW + 40) continue;
      this._drawGoldenRune(ctx, r, t);
    }

    // Heart Berries
    for (const hb of S.hearts) {
      if (hb.collected) continue;
      if (hb.x < camX - 40 || hb.x > camX + worldW + 40) continue;
      this._drawHeartBerry(ctx, hb, t);
    }

    // Rolling Timber Logs
    for (const log of S.logs) {
      if (!log.alive) continue;
      this._drawRollingLog(ctx, log);
    }

    // Enemies (Mushroom Crawlers, Goblin-Sprites, Armored Forest Trolls)
    for (const e of S.enemies) {
      if (!e.alive) continue;
      if (e.x < camX - 80 || e.x > camX + worldW + 80) continue;
      this._drawEnemy(ctx, e, t);
    }

    // Stage 3 Mini-Boss: Horned Mushroom-Golem (Skogsrå)
    if (S.boss && !S.boss.defeated) {
      this._drawBoss(ctx, S.boss, t);
    }

    // Boss Spore Projectiles
    for (const sp of S.spores) {
      this._drawSpore(ctx, sp, t);
    }

    // Oddmar — Stout Red-Bearded Horned-Helmet Viking Hero!
    this._drawOddmar(ctx, S.player, t);

    // Foreground World Particles (spores, wood chips, water splashes, sparks)
    this._drawParticles(ctx, S.particles, camX, worldW, false);

    // Floating Score / Action Popups
    this._drawPopups(ctx, S.popups);

    ctx.restore(); // End world-space camX

    // 8. Animated Foaming Aquamarine River Rapids & Mossy Boulders
    this._drawFoamingRiver(ctx, camX, worldW, worldH, theme, t, viewBottom);

    // 9. Storybook Foreground Framing (Tilted Fishing Pole + Dangling Fish, Crimson Ferns, Timber Fence)
    this._drawForegroundStorybook(ctx, camX, worldW, t, viewBottom);

    // 10. Floating Sunlit Pollen Motes (Screen-space ambiance)
    this._drawParticles(ctx, S.particles, 0, worldW, true);

    ctx.restore();
    window.GamesParkGraphics?.drawCinematicGrade(ctx, w, h, 'warm-rain');
    ctx.restore();
  }

  _drawClouds(ctx, camX, worldW, t) {
    ctx.save();
    ctx.fillStyle = 'rgba(244, 255, 250, 0.52)';
    const span = worldW + 420;
    for (let i = 0; i < 6; i++) {
      const base = ((i * 260 - camX * 0.08 + t * 8) % span + span) % span - 180;
      const y = 42 + (i % 3) * 34;
      const r = 34 + (i % 3) * 14;
      ctx.beginPath();
      ctx.arc(base, y, r, 0, Math.PI * 2);
      ctx.arc(base + r * 0.85, y - 8, r * 0.82, 0, Math.PI * 2);
      ctx.arc(base + r * 1.6, y + 4, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawSunbeams(ctx, camX, worldW, worldH, theme, t) {
    ctx.save();
    const beams = [
      { x: 90, w: 125, phase: 0.0 },
      { x: 340, w: 150, phase: 1.4 },
      { x: 640, w: 115, phase: 2.8 },
      { x: 940, w: 140, phase: 4.1 },
    ];
    for (const b of beams) {
      const bx = ((b.x - camX * 0.14) % (worldW + 380) + (worldW + 380)) % (worldW + 380) - 160;
      const pulse = 0.72 + Math.sin(t * 0.9 + b.phase) * 0.28;
      const grad = ctx.createLinearGradient(bx, -120, bx + 220, VIEW_H + 80);
      grad.addColorStop(0, theme.sunColor);
      grad.addColorStop(0.65, 'rgba(255, 248, 195, 0.12)');
      grad.addColorStop(1, 'rgba(255, 248, 195, 0)');
      ctx.globalAlpha = pulse;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx, -140);
      ctx.lineTo(bx + b.w, -140);
      ctx.lineTo(bx + b.w + 215, VIEW_H + Math.max(120, worldH - VIEW_H));
      ctx.lineTo(bx + 180, VIEW_H + Math.max(120, worldH - VIEW_H));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawFarForest(ctx, camX, worldW, theme) {
    ctx.save();

    // Distant pine ridge silhouette
    const farShift = camX * 0.16;
    ctx.fillStyle = theme.farHill;
    ctx.beginPath();
    ctx.moveTo(-40, 440);
    for (let x = -40; x <= worldW + 80; x += 48) {
      const wx = x + farShift;
      const ridge = 248 + Math.sin(wx * 0.0055) * 32 + Math.cos(wx * 0.013) * 16;
      ctx.lineTo(x, ridge);
    }
    ctx.lineTo(worldW + 80, 500);
    ctx.lineTo(-40, 500);
    ctx.closePath();
    ctx.fill();

    // Lush Painted Autumn-Orange Oak & Emerald Pine Canopies (just like frame 05!)
    const treeSpan = 1350;
    const trees = [
      { x: 255, y: 205, r: 108, kind: 'oak' },
      { x: 520, y: 245, r: 78, kind: 'pine' },
      { x: 780, y: 222, r: 88, kind: 'pine' },
      { x: 1040, y: 196, r: 104, kind: 'oak' },
      { x: 1245, y: 242, r: 74, kind: 'pine' },
    ];
    const midShift = camX * 0.28;
    const firstTile = Math.floor((midShift - 240) / treeSpan);
    const lastTile = Math.ceil((midShift + worldW + 240) / treeSpan);

    for (let tile = firstTile; tile <= lastTile; tile++) {
      for (const tr of trees) {
        const sx = tile * treeSpan + tr.x - midShift;
        if (sx < -180 || sx > worldW + 180) continue;
        if (tr.kind === 'oak') {
          // Warm painted oak trunk
          ctx.fillStyle = '#998936';
          ctx.beginPath();
          ctx.moveTo(sx - 24, tr.y + 150);
          ctx.quadraticCurveTo(sx - 12, tr.y + 65, sx - 18, tr.y + 20);
          ctx.lineTo(sx + 20, tr.y + 20);
          ctx.quadraticCurveTo(sx + 16, tr.y + 65, sx + 30, tr.y + 150);
          ctx.closePath();
          ctx.fill();

          // Warm autumn-orange multi-lobe painted foliage
          const oakGrad = ctx.createRadialGradient(sx - 18, tr.y - 36, 12, sx, tr.y, tr.r * 1.15);
          oakGrad.addColorStop(0, '#f4a63a');
          oakGrad.addColorStop(0.55, theme.oakColor);
          oakGrad.addColorStop(1, '#a94d18');
          ctx.fillStyle = oakGrad;
          for (const [ox, oy, or] of [
            [sx, tr.y - 26, tr.r * 0.85],
            [sx - tr.r * 0.62, tr.y + 8, tr.r * 0.62],
            [sx + tr.r * 0.66, tr.y + 12, tr.r * 0.66],
            [sx + tr.r * 0.16, tr.y - tr.r * 0.58, tr.r * 0.56],
          ]) {
            ctx.beginPath();
            ctx.arc(ox, oy, or, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          // Painted Nordic emerald pine clusters
          const pineGrad = ctx.createLinearGradient(sx, tr.y - tr.r, sx, tr.y + tr.r);
          pineGrad.addColorStop(0, '#4bb988');
          pineGrad.addColorStop(0.6, theme.midHill);
          pineGrad.addColorStop(1, '#235e54');
          ctx.fillStyle = pineGrad;
          for (const [px, py, pr] of [
            [sx, tr.y, tr.r * 0.72],
            [sx - tr.r * 0.54, tr.y + 24, tr.r * 0.58],
            [sx + tr.r * 0.54, tr.y + 20, tr.r * 0.6],
          ]) {
            ctx.beginPath();
            ctx.arc(px, py, pr, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    ctx.restore();
  }

  _drawSunlitMeadows(ctx, camX, worldW, theme) {
    ctx.save();
    const shift = camX * 0.42;

    // Upper sunlit golden-chartreuse hill
    const hillGrad = ctx.createLinearGradient(0, 290, 0, 485);
    hillGrad.addColorStop(0, '#d8e353');
    hillGrad.addColorStop(0.45, theme.meadowTop);
    hillGrad.addColorStop(1, theme.meadowLow);
    ctx.fillStyle = hillGrad;
    ctx.beginPath();
    ctx.moveTo(-40, 540);
    for (let x = -40; x <= worldW + 80; x += 36) {
      const wx = x + shift;
      const y = 336 + Math.sin(wx * 0.0046) * 26 + Math.cos(wx * 0.011) * 10;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(worldW + 80, 540);
    ctx.closePath();
    ctx.fill();

    // Warm painterly olive-ochre shadow stripes across the rolling meadow (frame 05 texture)
    ctx.fillStyle = 'rgba(130, 114, 30, 0.24)';
    for (let i = 0; i < 7; i++) {
      const mx = ((i * 220 - shift * 0.85) % (worldW + 300) + (worldW + 300)) % (worldW + 300) - 120;
      const my = 376 + (i % 3) * 18;
      ctx.beginPath();
      ctx.ellipse(mx, my, 92, 14, -0.05, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawMidgroundLongships(ctx, S, camX, worldW, theme, t) {
    ctx.save();
    const parallax = 0.62;
    for (const ship of S.stage.bgLongships) {
      const sx = ship.x - camX * parallax;
      if (sx < -420 || sx > worldW + 420) continue;

      ctx.save();
      ctx.translate(sx, ship.y);
      ctx.scale((ship.flip ? -1 : 1) * ship.scale, ship.scale);

      // Tall timber support pilings & hanging rope swags (frame 06 signature landmark!)
      ctx.fillStyle = '#265b4e';
      ctx.fillRect(-16, 18, 12, 165);
      ctx.fillRect(68, 18, 14, 165);
      ctx.fillRect(166, 18, 12, 165);

      ctx.strokeStyle = '#327262';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-12, 22);
      ctx.quadraticCurveTo(28, 86 + Math.sin(t * 1.4) * 4, 72, 22);
      ctx.moveTo(76, 22);
      ctx.quadraticCurveTo(120, 74 + Math.cos(t * 1.3) * 4, 170, 22);
      ctx.stroke();

      // Clinker-built Viking longship hull + towering carved Dragon Prow
      const shipGrad = ctx.createLinearGradient(-110, -210, 120, 45);
      shipGrad.addColorStop(0, '#276152');
      shipGrad.addColorStop(0.5, theme.shipHue);
      shipGrad.addColorStop(1, '#1d483e');
      ctx.fillStyle = shipGrad;

      ctx.beginPath();
      // Snarling Viking dragon prow head
      ctx.moveTo(-76, 8);
      ctx.bezierCurveTo(-108, -22, -104, -84, -80, -126);
      ctx.bezierCurveTo(-68, -148, -74, -172, -98, -176);
      // Lower jaw & fangs
      ctx.lineTo(-112, -168);
      ctx.lineTo(-124, -176);
      ctx.lineTo(-114, -186);
      ctx.lineTo(-102, -184);
      ctx.lineTo(-102, -196);
      // Upper snout & snarling mouth
      ctx.lineTo(-126, -198);
      ctx.lineTo(-132, -212);
      ctx.lineTo(-110, -220);
      // Dragon crest & horned brow
      ctx.quadraticCurveTo(-86, -230, -68, -212);
      ctx.bezierCurveTo(-48, -190, -44, -150, -64, -110);
      ctx.bezierCurveTo(-72, -76, -64, -36, -32, -26);
      // Long sleek ship gunwale
      ctx.lineTo(240, -26);
      ctx.lineTo(240, 26);
      ctx.lineTo(-34, 26);
      ctx.quadraticCurveTo(-60, 24, -76, 8);
      ctx.closePath();
      ctx.fill();

      // Sunlit teal-green hull planking highlight
      ctx.strokeStyle = theme.shipHighlight;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-48, -14);
      ctx.lineTo(234, -14);
      ctx.moveTo(-44, 4);
      ctx.lineTo(234, 4);
      ctx.stroke();

      // Carved shields along longship rail
      ctx.fillStyle = '#387d6b';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.ellipse(-6 + i * 38, -26, 12, 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
    ctx.restore();
  }

  _drawRuneTotems(ctx, S, camX, worldW, t) {
    ctx.save();
    const parallax = 0.78;
    const spacing = S.stageIndex === 2 ? 420 : 780;
    const first = Math.floor((camX * parallax - 120) / spacing);
    const last = Math.ceil((camX * parallax + worldW + 120) / spacing);
    for (let i = first; i <= last; i++) {
      if (i <= 0) continue;
      const sx = i * spacing - camX * parallax;
      const baseY = 398;
      ctx.save();
      ctx.translate(sx, baseY);

      // Tall mossy Nordic carved rune monolith
      ctx.fillStyle = '#3b5954';
      ctx.beginPath();
      ctx.moveTo(-22, 20);
      ctx.lineTo(-17, -118);
      ctx.lineTo(0, -138);
      ctx.lineTo(18, -116);
      ctx.lineTo(24, 20);
      ctx.closePath();
      ctx.fill();

      // Mossy cap
      ctx.fillStyle = '#7fa336';
      ctx.beginPath();
      ctx.ellipse(0, -124, 18, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soft pulsing carved golden rune glyph
      const glow = 0.45 + Math.sin(t * 2.2 + i) * 0.25;
      ctx.fillStyle = `rgba(255, 224, 118, ${glow})`;
      ctx.font = 'bold 20px serif';
      ctx.textAlign = 'center';
      ctx.fillText(ELDER_FUTHARK[(i * 3) % ELDER_FUTHARK.length], 0, -78);
      ctx.fillText(ELDER_FUTHARK[(i * 5 + 2) % ELDER_FUTHARK.length], 0, -48);
      ctx.restore();
    }
    ctx.restore();
  }

  _drawPlatform(ctx, plat, theme, t, camX = 0, viewBottom = VIEW_H + 60) {
    ctx.save();
    const extendLeft = plat.style !== 'ship' && plat.x <= 40 && camX < 0;
    const drawX = extendLeft ? Math.min(plat.x, camX - 60) : plat.x;
    const drawW = plat.w + (plat.x - drawX);
    const drawH = plat.style !== 'ship' ? Math.max(plat.h, viewBottom - plat.y) : plat.h;

    if (plat.style === 'pier') {
      // Dark wooden support pilings extending into river
      ctx.fillStyle = '#4e3019';
      const postGap = 68;
      for (let px = drawX + 22; px < drawX + drawW - 16; px += postGap) {
        ctx.fillRect(px - 8, plat.y + 16, 16, drawH);
        ctx.fillStyle = '#6f4524';
        ctx.fillRect(px - 6, plat.y + 16, 5, drawH);
        ctx.fillStyle = '#4e3019';
      }
      // Horizontal timber crossbeam
      ctx.fillStyle = '#5c381c';
      ctx.fillRect(drawX + 8, plat.y + 24, drawW - 16, 16);

      // Bundled round-log Viking pier deck (straight from frame 05!)
      const logW = 18;
      for (let lx = drawX; lx < drawX + drawW; lx += logW) {
        const rw = Math.min(logW - 1, drawX + drawW - lx);
        const logGrad = ctx.createLinearGradient(lx, plat.y - 2, lx, plat.y + 24);
        logGrad.addColorStop(0, '#e8bc79');
        logGrad.addColorStop(0.45, '#be8746');
        logGrad.addColorStop(1, '#714620');
        ctx.fillStyle = logGrad;
        ctx.beginPath();
        ctx.roundRect(lx, plat.y - 2, rw, 24, 5);
        ctx.fill();
        ctx.strokeStyle = '#3f220e';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      // Warm sunlit top edge highlight
      ctx.fillStyle = 'rgba(255, 245, 200, 0.35)';
      ctx.fillRect(drawX + 4, plat.y, drawW - 8, 3);
    } else if (plat.style === 'ship') {
      // Elevated Viking Longship Deck Platform (matching upper-right of frame 06!)
      if (plat.hasMast) {
        ctx.fillStyle = '#332012';
        ctx.fillRect(plat.x + plat.w * 0.42, plat.y - 160, 14, 162);
        ctx.fillStyle = '#59371d';
        ctx.fillRect(plat.x + plat.w * 0.42 + 2, plat.y - 160, 4, 162);
      }

      // Support beams beneath elevated boat
      ctx.fillStyle = '#2d473e';
      ctx.fillRect(plat.x + 28, plat.y + 26, 12, Math.max(220, viewBottom - plat.y));
      ctx.fillRect(plat.x + plat.w - 40, plat.y + 26, 12, Math.max(220, viewBottom - plat.y));

      // Curved golden-lit wooden longship hull
      const hullGrad = ctx.createLinearGradient(plat.x, plat.y, plat.x, plat.y + plat.h + 18);
      hullGrad.addColorStop(0, '#f0c464');
      hullGrad.addColorStop(0.35, '#c98834');
      hullGrad.addColorStop(0.75, '#7a4a22');
      hullGrad.addColorStop(1, '#402614');
      ctx.fillStyle = hullGrad;
      ctx.beginPath();
      ctx.moveTo(plat.x - 10, plat.y + 2);
      ctx.lineTo(plat.x + plat.w + 10, plat.y + 2);
      ctx.quadraticCurveTo(plat.x + plat.w + 4, plat.y + plat.h + 10, plat.x + plat.w - 28, plat.y + plat.h + 12);
      ctx.lineTo(plat.x + 28, plat.y + plat.h + 12);
      ctx.quadraticCurveTo(plat.x - 4, plat.y + plat.h + 10, plat.x - 10, plat.y + 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#381f0e';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      // Plank rib joints & rope lashing
      ctx.strokeStyle = 'rgba(65, 34, 12, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(plat.x + 6, plat.y + 16);
      ctx.lineTo(plat.x + plat.w - 6, plat.y + 16);
      ctx.stroke();
    } else {
      // Mossy Nordic Earthen Cliff Terrace with Timber Curb & Crimson Ferns (frame 06!)
      const cliffGrad = ctx.createLinearGradient(drawX, plat.y, drawX, plat.y + Math.min(drawH, 220));
      cliffGrad.addColorStop(0, '#785035');
      cliffGrad.addColorStop(0.45, '#523422');
      cliffGrad.addColorStop(1, '#2b1b12');
      ctx.fillStyle = cliffGrad;
      ctx.beginPath();
      ctx.roundRect(drawX, plat.y + 8, drawW, drawH, [10, 10, 0, 0]);
      ctx.fill();

      // Subtle layered cliff strata
      ctx.fillStyle = 'rgba(28, 15, 8, 0.28)';
      ctx.fillRect(drawX + 12, plat.y + 38, drawW - 24, 14);
      ctx.fillRect(drawX + 24, plat.y + 72, drawW - 48, 12);

      // Bundled wooden curb palisade along top edge (signature frame 06 platform rim!)
      const logW = 16;
      for (let lx = drawX; lx < drawX + drawW; lx += logW) {
        const rw = Math.min(logW - 1, drawX + drawW - lx);
        ctx.fillStyle = (Math.abs(Math.floor(lx / logW)) % 2 === 0) ? '#d9ab62' : '#be8c45';
        ctx.beginPath();
        ctx.roundRect(lx, plat.y - 2, rw, 22, 4);
        ctx.fill();
        ctx.strokeStyle = '#472812';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Sunlit chartreuse moss tufts along top lip
      ctx.fillStyle = theme.meadowTop;
      for (let gx = drawX + 14; gx < drawX + drawW - 18; gx += 46) {
        ctx.beginPath();
        ctx.ellipse(gx, plat.y + 2, 16, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Vivid Crimson Forest Ferns at cliff corners
      this._drawCrimsonFern(ctx, plat.x + 14, plat.y + 2, 0.75, t);
      this._drawCrimsonFern(ctx, plat.x + plat.w - 18, plat.y + 2, 0.72, t + 1.5);
    }
    ctx.restore();
  }

  _drawCrimsonFern(ctx, x, y, scale, t) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    const sway = Math.sin(t * 2.1 + x * 0.03) * 0.07;
    const fronds = [-0.72, -0.38, -0.05, 0.3, 0.68];
    for (let i = 0; i < fronds.length; i++) {
      ctx.save();
      ctx.rotate(fronds[i] + sway);
      ctx.fillStyle = i % 2 === 0 ? '#cc1f1a' : '#ed3d26';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-8, -18, 0, -36 - (i === 2 ? 8 : 0));
      ctx.quadraticCurveTo(8, -18, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  _drawMushroom(ctx, m, t) {
    ctx.save();
    ctx.translate(m.x, m.y);

    // Optional pier post under floating river mushrooms
    if (m.onPost) {
      ctx.fillStyle = '#57361c';
      ctx.fillRect(-10, -2, 20, 120);
      ctx.strokeStyle = '#361f0e';
      ctx.lineWidth = 2;
      ctx.strokeRect(-10, -2, 20, 120);
    }

    // Subtle ambient golden aura if inviting super-bounce or recently slammed
    if (m.ambientGlow || m.superFlash > 0) {
      const glowAlpha = m.superFlash > 0 ? 0.55 * m.superFlash : 0.2 + Math.sin(t * 2.8) * 0.08;
      const g = ctx.createRadialGradient(0, -34, 8, 0, -34, 62);
      g.addColorStop(0, `rgba(255, 240, 168, ${glowAlpha})`);
      g.addColorStop(1, 'rgba(255, 224, 110, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -34, 62, 0, Math.PI * 2);
      ctx.fill();
    }

    const sx = 1 + m.compression * 0.24;
    const sy = 1 - m.compression * 0.26;
    ctx.scale(sx, sy);

    // Plump pale-cream stalk with vertical storybook shading
    const stemW = m.capW * 0.34;
    ctx.fillStyle = '#e7d7bd';
    ctx.beginPath();
    ctx.moveTo(-stemW * 0.62, 0);
    ctx.quadraticCurveTo(-stemW * 0.45, -m.stemH * 0.55, -stemW * 0.52, -m.stemH);
    ctx.lineTo(stemW * 0.52, -m.stemH);
    ctx.quadraticCurveTo(stemW * 0.45, -m.stemH * 0.55, stemW * 0.64, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#4e311d';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Stalk shadow gills
    ctx.fillStyle = '#baa383';
    ctx.beginPath();
    ctx.ellipse(0, -m.stemH + 2, m.capW * 0.44, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crimson-red bouncy mushroom dome cap
    const halfW = m.capW * 0.52;
    const capTop = -m.stemH - m.capH;
    const capGrad = ctx.createRadialGradient(-halfW * 0.28, capTop + 8, 4, 0, -m.stemH, halfW * 1.15);
    capGrad.addColorStop(0, '#f5563d');
    capGrad.addColorStop(0.55, '#d1241c');
    capGrad.addColorStop(1, '#821210');
    ctx.fillStyle = capGrad;

    ctx.beginPath();
    ctx.moveTo(-halfW, -m.stemH + 2);
    ctx.bezierCurveTo(-halfW, capTop - 8, halfW, capTop - 8, halfW, -m.stemH + 2);
    ctx.quadraticCurveTo(0, -m.stemH + 11, -halfW, -m.stemH + 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#4f100e';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Signature creamy off-white spots
    ctx.fillStyle = '#faf3e6';
    const spots = [
      { x: -halfW * 0.46, y: -m.stemH - m.capH * 0.42, rx: 7.5, ry: 5.5 },
      { x: halfW * 0.04, y: -m.stemH - m.capH * 0.68, rx: 8.5, ry: 6 },
      { x: halfW * 0.48, y: -m.stemH - m.capH * 0.38, rx: 6.8, ry: 5 },
      { x: -halfW * 0.14, y: -m.stemH - m.capH * 0.22, rx: 5.2, ry: 3.8 },
    ];
    for (const sp of spots) {
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, sp.rx, sp.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawValhallaShockwave(ctx, sw, t) {
    const progress = Math.min(1, sw.age / sw.life);
    const alpha = sw.ambient
      ? (1 - progress) * 0.62
      : (1 - Math.pow(progress, 1.35)) * (sw.isSuper ? 0.9 : 0.68);
    if (alpha <= 0.01) return;

    ctx.save();
    ctx.translate(sw.x, sw.y);

    // Translucent golden-cream concentric aura fill (exact visual inspiration from frame 06!)
    const r = sw.radius;
    const grad = ctx.createRadialGradient(0, 0, r * 0.16, 0, 0, r);
    grad.addColorStop(0, `rgba(255, 252, 224, ${alpha * 0.18})`);
    grad.addColorStop(0.32, `rgba(255, 246, 196, ${alpha * 0.62})`);
    grad.addColorStop(0.66, `rgba(247, 228, 152, ${alpha * 0.34})`);
    grad.addColorStop(0.88, `rgba(255, 244, 185, ${alpha * 0.56})`);
    grad.addColorStop(1, 'rgba(255, 236, 150, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Outer double ring
    ctx.strokeStyle = `rgba(255, 248, 206, ${alpha * 0.9})`;
    ctx.lineWidth = sw.isSuper ? 3.2 : 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(242, 204, 96, ${alpha * 0.72})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.stroke();

    // Inner bright mandala ring
    ctx.strokeStyle = `rgba(255, 253, 235, ${alpha * 0.8})`;
    ctx.lineWidth = sw.isSuper ? 4 : 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.4, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating Elder Futhark Rune Band around the outer Valhalla Shockwave circle!
    if (sw.isSuper && r > 42) {
      const runeCount = 16;
      const rot = t * 0.9 + progress * 1.4;
      ctx.fillStyle = `rgba(255, 248, 210, ${alpha * 0.88})`;
      ctx.font = `bold ${Math.max(9, Math.round(r * 0.11))}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < runeCount; i++) {
        const ang = rot + (i / runeCount) * Math.PI * 2;
        ctx.save();
        ctx.rotate(ang);
        ctx.translate(0, -r * 0.86);
        ctx.fillText(ELDER_FUTHARK[i % ELDER_FUTHARK.length], 0, 0);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  _drawGoldenRune(ctx, r, t) {
    const bob = Math.sin(t * 3.6 + r.phase) * 4.5;
    const x = r.x;
    const y = r.y + bob;

    ctx.save();
    ctx.translate(x, y);

    // Warm sunlit golden halo
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
    halo.addColorStop(0, 'rgba(255, 245, 175, 0.75)');
    halo.addColorStop(1, 'rgba(255, 200, 60, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    // Beveled Golden Triangular Valhalla Rune Shard (△)
    const triGrad = ctx.createLinearGradient(0, -13, 0, 12);
    triGrad.addColorStop(0, '#fff7b5');
    triGrad.addColorStop(0.5, '#ffcb3d');
    triGrad.addColorStop(1, '#d97e12');
    ctx.fillStyle = triGrad;
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(13, 10);
    ctx.lineTo(-13, 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5e2c06';
    ctx.lineWidth = 2.4;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Inner bright hollow triangle sheen
    ctx.fillStyle = 'rgba(255, 252, 225, 0.9)';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(5.2, 5.5);
    ctx.lineTo(-5.2, 5.5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  _drawHeartBerry(ctx, hb, t) {
    const bob = Math.sin(t * 3.2 + hb.phase) * 4;
    ctx.save();
    ctx.translate(hb.x, hb.y + bob);

    // Soft ruby aura
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
    g.addColorStop(0, 'rgba(255, 110, 96, 0.65)');
    g.addColorStop(1, 'rgba(255, 90, 70, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    // Twin emerald leaves
    ctx.fillStyle = '#4ec75a';
    ctx.beginPath();
    ctx.ellipse(-6, -11, 7, 3.5, -0.5, 0, Math.PI * 2);
    ctx.ellipse(6, -11, 7, 3.5, 0.5, 0, Math.PI * 2);
    ctx.fill();

    // Crisp heart berry shape
    ctx.fillStyle = '#eb3223';
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.bezierCurveTo(-15, 2, -15, -11, -6, -11);
    ctx.bezierCurveTo(-2, -11, 0, -7, 0, -6);
    ctx.bezierCurveTo(0, -7, 2, -11, 6, -11);
    ctx.bezierCurveTo(15, -11, 15, 2, 0, 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#47100c';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 240, 230, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-5, -5, 3, 2, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawCrate(ctx, c) {
    ctx.save();
    ctx.translate(c.x - c.w * 0.5, c.y - c.h);

    const g = ctx.createLinearGradient(0, 0, 0, c.h);
    g.addColorStop(0, '#d89b52');
    g.addColorStop(1, '#854e20');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(0, 0, c.w, c.h, 5);
    ctx.fill();

    ctx.strokeStyle = '#3f210b';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Cross timber bands
    ctx.strokeStyle = '#5c3214';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(4, 4);
    ctx.lineTo(c.w - 4, c.h - 4);
    ctx.moveTo(c.w - 4, 4);
    ctx.lineTo(4, c.h - 4);
    ctx.stroke();

    // Carved golden rune emblem on front
    ctx.fillStyle = '#ffe27a';
    ctx.font = 'bold 16px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.reward === 'heart' ? '♥' : '△', c.w * 0.5, c.h * 0.5 + 1);

    ctx.restore();
  }

  _drawBrambles(ctx, b, t) {
    ctx.save();
    ctx.translate(b.x, b.y);
    const count = Math.max(3, Math.floor(b.w / 14));
    for (let i = 0; i < count; i++) {
      const tx = (i + 0.5) * (b.w / count);
      const sway = Math.sin(t * 2.5 + i) * 1.5;
      ctx.fillStyle = i % 2 === 0 ? '#7d1519' : '#a8221d';
      ctx.beginPath();
      ctx.moveTo(tx - 9, 2);
      ctx.lineTo(tx + sway, -b.h - (i % 2) * 5);
      ctx.lineTo(tx + 9, 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#38090b';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawRollingLog(ctx, log) {
    ctx.save();
    ctx.translate(log.x, log.y);
    ctx.rotate(log.rot);

    // Outer bark rim
    ctx.fillStyle = '#6c3f1c';
    ctx.beginPath();
    ctx.arc(0, 0, log.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#30190a';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Inner pale cut wood rings
    ctx.fillStyle = '#d9a867';
    ctx.beginPath();
    ctx.arc(0, 0, log.r - 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#99642e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, log.r - 9.5, 0, Math.PI * 2);
    ctx.stroke();

    // Radial wood cracks for clear spinning feedback
    ctx.strokeStyle = '#5c3416';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(log.r - 5, 0);
    ctx.moveTo(0, 0);
    ctx.lineTo(-log.r * 0.65, log.r * 0.55);
    ctx.moveTo(0, 0);
    ctx.lineTo(-log.r * 0.45, -log.r * 0.7);
    ctx.stroke();

    ctx.restore();
  }

  _drawCheckpoint(ctx, cp, active, t) {
    ctx.save();
    ctx.translate(cp.x, cp.y);

    if (active) {
      const g = ctx.createRadialGradient(0, -38, 6, 0, -38, 56);
      g.addColorStop(0, 'rgba(255, 240, 145, 0.7)');
      g.addColorStop(1, 'rgba(255, 215, 80, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -38, 56, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#526a67';
    ctx.beginPath();
    ctx.moveTo(-16, 2);
    ctx.lineTo(-13, -64);
    ctx.lineTo(0, -78);
    ctx.lineTo(13, -64);
    ctx.lineTo(16, 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#253534';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.fillStyle = active ? '#ffe878' : '#859c98';
    ctx.font = 'bold 20px serif';
    ctx.textAlign = 'center';
    ctx.fillText('ᛟ', 0, -36 + (active ? Math.sin(t * 4) * 1.5 : 0));
    ctx.restore();
  }

  _drawValhallaPortal(ctx, portal, locked, t) {
    ctx.save();
    ctx.translate(portal.x, portal.y);

    // Radiant golden Valhalla beam & rotating rune mandala when unlocked!
    if (!locked) {
      const glow = ctx.createRadialGradient(0, -58, 12, 0, -58, 96);
      glow.addColorStop(0, 'rgba(255, 250, 210, 0.92)');
      glow.addColorStop(0.45, 'rgba(255, 212, 84, 0.52)');
      glow.addColorStop(1, 'rgba(255, 200, 60, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -58, 96, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(0, -58);
      ctx.rotate(t * 0.8);
      ctx.strokeStyle = 'rgba(255, 245, 185, 0.9)';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Carved Ancient Standing Stone Arch
    ctx.fillStyle = '#475c5a';
    ctx.strokeStyle = '#1f2d2c';
    ctx.lineWidth = 3;
    // Left & right pillars
    ctx.beginPath();
    ctx.roundRect(-42, -104, 20, 106, 6);
    ctx.roundRect(22, -104, 20, 106, 6);
    // Capstone arch
    ctx.roundRect(-50, -122, 100, 24, 10);
    ctx.fill();
    ctx.stroke();

    // Inner portal shimmer
    ctx.fillStyle = locked ? 'rgba(130, 35, 32, 0.45)' : 'rgba(255, 243, 178, 0.78)';
    ctx.beginPath();
    ctx.roundRect(-22, -98, 44, 98, [22, 22, 0, 0]);
    ctx.fill();

    // Golden rune inscription on capstone
    ctx.fillStyle = locked ? '#ff8a7a' : '#ffe985';
    ctx.font = 'bold 16px serif';
    ctx.textAlign = 'center';
    ctx.fillText(locked ? '✕ ᛉ ✕' : 'ᚠ ᛟ ᚹ', 0, -105);

    ctx.restore();
  }

  _drawEnemy(ctx, e, t) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const isFlash = e.hurtTimer > 0 && Math.floor(t * 24) % 2 === 0;

    if (e.type === 'shroom') {
      // One-Eyed Spotted Mushroom-Crawler (straight from frame 06!)
      const bounce = Math.abs(Math.sin(e.animPhase)) * 4;
      ctx.translate(0, -bounce);

      // Plump pale body
      ctx.fillStyle = '#dfd8cd';
      ctx.beginPath();
      ctx.ellipse(0, -12, 16, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#332822';
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Big expressive white eyeball
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(e.dir * 4, -12, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1f2326';
      ctx.beginPath();
      ctx.arc(e.dir * 6.5, -12, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(e.dir * 7.5, -14, 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Crimson spotted cap
      ctx.fillStyle = '#d93226';
      ctx.beginPath();
      ctx.moveTo(-22, -20);
      ctx.bezierCurveTo(-22, -42, 22, -42, 22, -20);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#4f100e';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = '#fbf2e3';
      ctx.beginPath();
      ctx.arc(-8, -29, 3.8, 0, Math.PI * 2);
      ctx.arc(7, -31, 4.2, 0, Math.PI * 2);
      ctx.arc(1, -24, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'goblin') {
      // Nimble Forest Goblin-Sprite
      const stride = Math.sin(e.animPhase * 1.4) * 5;
      ctx.scale(e.dir, 1);

      // Legs
      ctx.strokeStyle = '#2e4a2b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-4, -10);
      ctx.lineTo(-6 + stride, 0);
      ctx.moveTo(4, -10);
      ctx.lineTo(6 - stride, 0);
      ctx.stroke();

      // Mossy hooded body
      ctx.fillStyle = '#4c8c4a';
      ctx.beginPath();
      ctx.ellipse(0, -18, 13, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1f361e';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Pointy ears & mischievous face
      ctx.fillStyle = '#6db55b';
      ctx.beginPath();
      ctx.moveTo(-10, -25);
      ctx.lineTo(-22, -31);
      ctx.lineTo(-8, -19);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing amber eye
      ctx.fillStyle = '#ffe052';
      ctx.beginPath();
      ctx.arc(6, -22, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1d140c';
      ctx.beginPath();
      ctx.arc(7, -22, 1.6, 0, Math.PI * 2);
      ctx.fill();

      // Twig spear
      ctx.strokeStyle = '#6b3e1b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-4, -16);
      ctx.lineTo(24, -22);
      ctx.stroke();
      ctx.fillStyle = '#c8d6dc';
      ctx.beginPath();
      ctx.moveTo(22, -26);
      ctx.lineTo(31, -23);
      ctx.lineTo(23, -18);
      ctx.closePath();
      ctx.fill();
    } else {
      // Armored Forest Troll (Shield-Slam breaks its iron-oak carapace!)
      const lumber = Math.sin(e.animPhase * 0.7) * 3;
      ctx.scale(e.dir, 1);

      // Heavy legs
      ctx.fillStyle = '#485d46';
      ctx.fillRect(-15, -14 + lumber, 12, 14);
      ctx.fillRect(4, -14 - lumber, 12, 14);

      // Hulking mossy torso
      ctx.fillStyle = '#5e7857';
      ctx.beginPath();
      ctx.ellipse(0, -29, 23, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#243322';
      ctx.lineWidth = 2.8;
      ctx.stroke();

      // Small curved horns & glowing eyes
      ctx.fillStyle = '#ebe2cc';
      ctx.beginPath();
      ctx.moveTo(-8, -46);
      ctx.lineTo(-16, -58);
      ctx.lineTo(-2, -49);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffbc38';
      ctx.beginPath();
      ctx.arc(10, -34, 4, 0, Math.PI * 2);
      ctx.fill();

      // Strapped Oak & Iron Shield Carapace when Armored
      if (e.armored) {
        ctx.fillStyle = '#7c8e99';
        ctx.beginPath();
        ctx.arc(2, -31, 21, -Math.PI * 0.9, Math.PI * 0.2);
        ctx.lineTo(2, -31);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#253138';
        ctx.lineWidth = 2.8;
        ctx.stroke();

        // Iron studs
        ctx.fillStyle = '#e0edf2';
        ctx.beginPath();
        ctx.arc(-8, -40, 2.5, 0, Math.PI * 2);
        ctx.arc(4, -44, 2.5, 0, Math.PI * 2);
        ctx.arc(13, -38, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (isFlash) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = '#fff3d1';
      if (e.type === 'shroom') {
        ctx.beginPath();
        ctx.ellipse(0, -12, 16, 13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-22, -20);
        ctx.bezierCurveTo(-22, -42, 22, -42, 22, -20);
        ctx.closePath();
        ctx.fill();
      } else if (e.type === 'goblin') {
        ctx.beginPath();
        ctx.ellipse(0, -18, 14, 15, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(0, -29, 24, 23, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Stunned spinning stars
    if (e.stunTimer > 0) {
      ctx.fillStyle = '#ffe56b';
      for (let i = 0; i < 3; i++) {
        const a = t * 6 + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 16, -e.h - 10 + Math.sin(a) * 4, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  _drawBoss(ctx, b, t) {
    ctx.save();
    ctx.translate(b.x, b.y);
    const isFlash = b.hurtFlash > 0 && Math.floor(t * 24) % 2 === 0;

    const sx = 1 + b.compression * 0.2;
    const sy = 1 - b.compression * 0.22;
    ctx.scale(sx, sy);

    // Mossy boulder legs & torso
    ctx.fillStyle = '#4c6352';
    ctx.strokeStyle = '#1f2b22';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.roundRect(-30, -24, 22, 24, 8);
    ctx.roundRect(8, -24, 22, 24, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#d9cab0';
    ctx.beginPath();
    ctx.ellipse(0, -44, 34, 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing amber Golem cyclops eye
    ctx.fillStyle = b.state === 'stunned' ? '#9bb0aa' : '#ffcf38';
    ctx.beginPath();
    ctx.arc(b.facing * 10, -44, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3d150a';
    ctx.beginPath();
    ctx.arc(b.facing * 13, -44, 5.2, 0, Math.PI * 2);
    ctx.fill();

    // Towering Crimson Spotted Mushroom Cap
    const capOffsetY = b.state === 'cap_guard' ? 14 : 0;
    const capGrad = ctx.createRadialGradient(-16, -86 + capOffsetY, 8, 0, -64 + capOffsetY, 64);
    capGrad.addColorStop(0, '#f74c36');
    capGrad.addColorStop(0.6, '#c4211a');
    capGrad.addColorStop(1, '#75100e');
    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.moveTo(-58, -56 + capOffsetY);
    ctx.bezierCurveTo(-56, -112 + capOffsetY, 56, -112 + capOffsetY, 58, -56 + capOffsetY);
    ctx.quadraticCurveTo(0, -44 + capOffsetY, -58, -56 + capOffsetY);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#470d0c';
    ctx.lineWidth = 3.4;
    ctx.stroke();

    // Cap spots
    ctx.fillStyle = '#faf2e3';
    ctx.beginPath();
    ctx.ellipse(-26, -74 + capOffsetY, 10, 7, -0.2, 0, Math.PI * 2);
    ctx.ellipse(2, -88 + capOffsetY, 11, 7.5, 0, 0, Math.PI * 2);
    ctx.ellipse(28, -72 + capOffsetY, 9, 6.5, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Twin Curved Ivory Viking Horns bursting from Golem Cap!
    ctx.fillStyle = '#f5eedc';
    ctx.strokeStyle = '#382314';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-36, -80 + capOffsetY);
    ctx.quadraticCurveTo(-72, -98 + capOffsetY, -56, -128 + capOffsetY);
    ctx.quadraticCurveTo(-52, -104 + capOffsetY, -24, -92 + capOffsetY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(36, -80 + capOffsetY);
    ctx.quadraticCurveTo(72, -98 + capOffsetY, 56, -128 + capOffsetY);
    ctx.quadraticCurveTo(52, -104 + capOffsetY, 24, -92 + capOffsetY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cap Guard golden hint shimmer
    if (b.state === 'cap_guard') {
      ctx.strokeStyle = `rgba(255, 224, 110, ${0.55 + Math.sin(t * 10) * 0.3})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -76 + capOffsetY, 52, Math.PI, Math.PI * 2);
      ctx.stroke();
    }

    if (isFlash) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = '#fff3d1';
      ctx.beginPath();
      ctx.ellipse(0, -44, 34, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-58, -56 + capOffsetY);
      ctx.bezierCurveTo(-56, -112 + capOffsetY, 56, -112 + capOffsetY, 58, -56 + capOffsetY);
      ctx.quadraticCurveTo(0, -44 + capOffsetY, -58, -56 + capOffsetY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Stunned orbiting stars
    if (b.state === 'stunned') {
      ctx.fillStyle = '#ffe56b';
      for (let i = 0; i < 4; i++) {
        const a = t * 6 + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 34, -106 + Math.sin(a) * 8, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  _drawSpore(ctx, sp, t) {
    ctx.save();
    ctx.translate(sp.x, sp.y);
    const pulse = 1 + Math.sin(t * 14) * 0.14;
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ff4b36';
    ctx.beginPath();
    ctx.arc(0, 0, sp.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5c0e0c';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.arc(-3, -3, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawOddmar(ctx, p, t) {
    ctx.save();
    if (p.invulnTimer > 0 && Math.floor(t * 18) % 2 === 0) {
      ctx.globalAlpha = 0.5;
    }

    ctx.translate(p.x, p.y);
    const crouchScaleY = p.crouching ? 0.8 : 1;
    ctx.scale(p.facing * p.squashX, p.squashY * crouchScaleY);

    // Shield-Slam downward golden Valhalla aura & dive streak!
    if (p.slamming) {
      const aura = ctx.createRadialGradient(0, -16, 4, 0, -16, 42);
      aura.addColorStop(0, 'rgba(255, 245, 178, 0.82)');
      aura.addColorStop(1, 'rgba(255, 200, 60, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -16, 42, 0, Math.PI * 2);
      ctx.fill();
    }

    const stride = p.onGround && Math.abs(p.vx) > 20 ? Math.sin(p.runCycle) * 7 : p.onGround ? 0 : 5;

    // Billowing forest-brown Viking cape
    ctx.fillStyle = '#6c3b20';
    ctx.strokeStyle = '#2d160b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-8, -28);
    ctx.quadraticCurveTo(-24, -18 + Math.sin(p.capeWave) * 4, -22, -6);
    ctx.lineTo(-6, -12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Round Viking Shield on back (when NOT slamming)
    if (!p.slamming) {
      ctx.fillStyle = '#b97834';
      ctx.beginPath();
      ctx.ellipse(-14, -21, 9, 13, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3d210d';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = '#8fa4b0';
      ctx.beginPath();
      ctx.arc(-15, -21, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stout Viking Boots
    ctx.fillStyle = '#472a16';
    ctx.strokeStyle = '#211209';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-11 + stride, -9, 10, 9, 4);
    ctx.roundRect(1 - stride, -9, 10, 9, 4);
    ctx.fill();
    ctx.stroke();

    // Dark Teal-Blue Nordic Tunic & Leather Belt
    ctx.fillStyle = '#296370';
    ctx.beginPath();
    ctx.ellipse(0, -18, 16, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#18363e';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Belt & Golden Buckle
    ctx.fillStyle = '#5c3317';
    ctx.fillRect(-15, -15, 30, 5);
    ctx.fillStyle = '#ffd55e';
    ctx.fillRect(2, -16, 6, 7);

    // Stout Ginger-Red Viking Beard & Cheerful Face (exact silhouette of frame 05!)
    ctx.fillStyle = '#f5bd90';
    ctx.beginPath();
    ctx.ellipse(2, -29, 14, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bushy Vibrant Ginger-Red Beard
    const beardGrad = ctx.createLinearGradient(0, -30, 0, -10);
    beardGrad.addColorStop(0, '#f45f26');
    beardGrad.addColorStop(1, '#c42e12');
    ctx.fillStyle = beardGrad;
    ctx.beginPath();
    ctx.moveTo(-14, -27);
    ctx.bezierCurveTo(-18, -14, -6, -8, 4, -8);
    ctx.bezierCurveTo(15, -8, 19, -15, 16, -26);
    ctx.quadraticCurveTo(6, -22, 0, -24);
    ctx.quadraticCurveTo(-7, -22, -14, -27);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#4f160a';
    ctx.lineWidth = 2.3;
    ctx.stroke();

    // Eyes, Rosy Nose & Grin
    ctx.fillStyle = '#1c1714';
    ctx.beginPath();
    ctx.arc(8, -31, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(8.8, -31.8, 0.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f28b66';
    ctx.beginPath();
    ctx.ellipse(11, -26, 4.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff8ef';
    ctx.beginPath();
    ctx.arc(6, -21, 4.2, 0.1, Math.PI - 0.1);
    ctx.fill();

    // Slate-Iron Viking Helmet + Curved White Horns
    // Back horn
    ctx.fillStyle = '#f4eee0';
    ctx.strokeStyle = '#332215';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-10, -37);
    ctx.quadraticCurveTo(-23, -42, -19, -53);
    ctx.quadraticCurveTo(-14, -44, -6, -42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Helmet dome
    const helmGrad = ctx.createLinearGradient(0, -48, 0, -32);
    helmGrad.addColorStop(0, '#8ba0ad');
    helmGrad.addColorStop(1, '#445661');
    ctx.fillStyle = helmGrad;
    ctx.beginPath();
    ctx.arc(0, -34, 15.5, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#202b32';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Helmet rim band
    ctx.fillStyle = '#a4b8c4';
    ctx.fillRect(-16, -36, 32, 4.5);
    ctx.strokeRect(-16, -36, 32, 4.5);

    // Front horn
    ctx.fillStyle = '#faf5e8';
    ctx.beginPath();
    ctx.moveTo(8, -37);
    ctx.quadraticCurveTo(22, -41, 18, -53);
    ctx.quadraticCurveTo(13, -44, 4, -42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Round Viking Shield Thrust Underneath During Heavy Shield-Slam!
    if (p.slamming) {
      ctx.fillStyle = '#d98f36';
      ctx.strokeStyle = '#fff0a8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, -3, 21, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d6e3ea';
      ctx.beginPath();
      ctx.ellipse(0, -3, 7, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.axeTimer > 0) {
      // Sweeping Gleaming Viking Axe Slash Arc!
      const prog = 1 - p.axeTimer / 0.22;
      const swingAng = -1.55 + prog * 2.7;

      // Translucent crescent steel-and-gold slash trail
      ctx.save();
      ctx.translate(10, -22);
      const slashGrad = ctx.createRadialGradient(0, 0, 14, 0, 0, 48);
      slashGrad.addColorStop(0, 'rgba(255, 250, 220, 0.05)');
      slashGrad.addColorStop(0.65, 'rgba(220, 245, 255, 0.68)');
      slashGrad.addColorStop(1, 'rgba(255, 218, 102, 0.85)');
      ctx.fillStyle = slashGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 48, -1.4, swingAng);
      ctx.arc(0, 0, 24, swingAng, -1.4, true);
      ctx.closePath();
      ctx.fill();

      // Nordic Bearded Hand-Axe blade
      ctx.rotate(swingAng);
      ctx.strokeStyle = '#6c3e1b';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(34, 0);
      ctx.stroke();

      ctx.fillStyle = '#e6f0f5';
      ctx.strokeStyle = '#24343d';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(24, -3);
      ctx.quadraticCurveTo(36, -15, 42, -9);
      ctx.quadraticCurveTo(44, 2, 34, 12);
      ctx.lineTo(24, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else {
      // Hand-axe resting ready at side
      ctx.save();
      ctx.translate(12, -19);
      ctx.rotate(-0.45);
      ctx.strokeStyle = '#6c3e1b';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(0, -14);
      ctx.stroke();
      ctx.fillStyle = '#dce7ed';
      ctx.strokeStyle = '#24343d';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -12);
      ctx.quadraticCurveTo(11, -15, 11, -5);
      ctx.lineTo(0, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  _drawFoamingRiver(ctx, camX, worldW, worldH, theme, t, viewBottom = VIEW_H + 40) {
    ctx.save();
    const bottomY = Math.max(VIEW_H + 40, worldH + 40, viewBottom);

    // Back undulating aquamarine river layer
    const backGrad = ctx.createLinearGradient(0, WATER_Y - 22, 0, bottomY);
    backGrad.addColorStop(0, theme.waterTop);
    backGrad.addColorStop(0.35, theme.waterMid);
    backGrad.addColorStop(1, theme.waterDeep);
    ctx.fillStyle = backGrad;
    ctx.beginPath();
    ctx.moveTo(-20, bottomY);
    for (let x = -20; x <= worldW + 40; x += 26) {
      const wx = x + camX * 0.9;
      const y = WATER_Y - 6 + Math.sin(wx * 0.018 - t * 3.4) * 7 + Math.cos(wx * 0.042 + t * 2.2) * 3;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(worldW + 40, bottomY);
    ctx.closePath();
    ctx.fill();

    // Crisp frothy white rapids crest line
    ctx.strokeStyle = 'rgba(236, 253, 251, 0.9)';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    for (let x = -20; x <= worldW + 40; x += 22) {
      const wx = x + camX * 0.9;
      const y = WATER_Y - 5 + Math.sin(wx * 0.018 - t * 3.4) * 7 + Math.cos(wx * 0.042 + t * 2.2) * 3;
      if (x === -20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Mossy Slate-Teal River Boulders jutting from rapids (frame 05 detail!)
    const rockSpacing = 175;
    const rockShift = camX * 1.04;
    const firstR = Math.floor((rockShift - 90) / rockSpacing);
    const lastR = Math.ceil((rockShift + worldW + 90) / rockSpacing);
    for (let i = firstR; i <= lastR; i++) {
      const rx = i * rockSpacing - rockShift;
      const rw = 36 + ((Math.abs(i) * 19) % 28);
      const rh = 20 + ((Math.abs(i) * 13) % 14);
      ctx.fillStyle = '#334d50';
      ctx.beginPath();
      ctx.ellipse(rx, WATER_Y + 14, rw, rh, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c7c7d';
      ctx.beginPath();
      ctx.ellipse(rx - rw * 0.2, WATER_Y + 5, rw * 0.55, rh * 0.35, -0.1, Math.PI, Math.PI * 2);
      ctx.fill();
    }

    // Front bright shimmering aquamarine foam ribbon
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = -20; x <= worldW + 40; x += 24) {
      const wx = x + camX * 1.1;
      const y = WATER_Y + 15 + Math.sin(wx * 0.025 + t * 4.2) * 5;
      if (x === -20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.restore();
  }

  _drawForegroundStorybook(ctx, camX, worldW, t, viewBottom = VIEW_H + 35) {
    ctx.save();
    const fgShift = camX * 1.18;
    const fgBottom = Math.max(VIEW_H + 35, viewBottom);

    // Signature tilted weathered Nordic fishing pole + dangling dark-blue fish silhouette (frames 05 & 06!)
    const poleSpacing = 1480;
    const firstPole = Math.floor((fgShift - 200) / poleSpacing);
    const lastPole = Math.ceil((fgShift + worldW + 200) / poleSpacing);
    for (let i = firstPole; i <= lastPole; i++) {
      const baseX = i * poleSpacing + 145 - fgShift;
      if (baseX < -240 || baseX > worldW + 240) continue;

      ctx.save();
      ctx.globalAlpha = 0.88;
      // Angled wooden fishing rod
      ctx.strokeStyle = '#2d1c11';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(baseX + (fgBottom - (VIEW_H + 35)) * 0.26, fgBottom);
      ctx.lineTo(baseX - 92, 224);
      ctx.stroke();

      // Dangling fish on twine gently swaying in breeze
      const tipX = baseX - 88;
      const tipY = 232;
      const sway = Math.sin(t * 2.1 + i) * 7;
      ctx.strokeStyle = '#251910';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX + sway * 0.4, tipY + 62);
      ctx.stroke();

      ctx.save();
      ctx.translate(tipX + sway * 0.5, tipY + 86);
      ctx.rotate(sway * 0.025);
      ctx.fillStyle = '#13273d';
      ctx.beginPath();
      // Tail fin at top
      ctx.moveTo(0, -24);
      ctx.lineTo(-10, -34);
      ctx.lineTo(0, -29);
      ctx.lineTo(10, -34);
      ctx.closePath();
      // Plump Nordic salmon body
      ctx.moveTo(0, -24);
      ctx.bezierCurveTo(-15, -8, -14, 18, 0, 32);
      ctx.bezierCurveTo(14, 18, 15, -8, 0, -24);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    // Foreground rustic timber fence & crimson ferns along bottom-right storybook edge (frame 06!)
    const fenceSpacing = 980;
    const firstFence = Math.floor((fgShift - 260) / fenceSpacing);
    const lastFence = Math.ceil((fgShift + worldW + 260) / fenceSpacing);
    for (let i = firstFence; i <= lastFence; i++) {
      const fx = i * fenceSpacing + 650 - fgShift;
      if (fx < -300 || fx > worldW + 260) continue;

      ctx.save();
      ctx.globalAlpha = 0.85;
      // Vivid crimson fern bush behind the wooden rail
      this._drawCrimsonFern(ctx, fx - 12, VIEW_H - 18, 1.35, t);
      this._drawCrimsonFern(ctx, fx + 34, VIEW_H - 14, 1.25, t + 1.2);

      // Sloped rustic Nordic fence rails
      ctx.strokeStyle = '#4f351e';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(fx - 20, VIEW_H - 18);
      ctx.lineTo(fx + 205, VIEW_H - 42);
      ctx.moveTo(fx - 20, VIEW_H + 2);
      ctx.lineTo(fx + 205, VIEW_H - 22);
      ctx.stroke();

      for (let p = 0; p < 4; p++) {
        const px = fx + p * 64;
        const py = VIEW_H - 24 - p * 7;
        ctx.fillStyle = '#5e3d21';
        ctx.fillRect(px, py, 8, Math.max(56, fgBottom - py));
      }
      ctx.restore();
    }

    ctx.restore();
  }

  _drawParticles(ctx, particles, camX, worldW, pollenOnly) {
    ctx.save();
    for (const pt of particles) {
      const isPollen = pt.kind === 'pollen';
      if (pollenOnly !== isPollen) continue;
      if (!isPollen && (pt.x < camX - 40 || pt.x > camX + worldW + 40)) continue;

      ctx.globalAlpha = Math.max(0, Math.min(1, pt.alpha));
      ctx.fillStyle = pt.color;
      if (pt.kind === 'wood') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot || 0);
        ctx.fillRect(-pt.size, -pt.size * 0.45, pt.size * 2, pt.size * 0.9);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _drawPopups(ctx, popups) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const pop of popups) {
      const alpha = Math.max(0, 1 - pop.age / pop.life);
      ctx.globalAlpha = alpha;
      ctx.font = '900 15px "Trebuchet MS", sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#3b1c07';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.restore();
  }
}
