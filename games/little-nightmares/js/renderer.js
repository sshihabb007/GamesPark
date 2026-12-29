// Little Nightmares: Lantern Run — Dynamic Radial Shadow-Light & Eerie Corridor Renderer

export class LanternRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.lightCanvas = document.createElement('canvas');
    this.lctx = this.lightCanvas.getContext('2d');
    this.viewW = 960;
    this.viewH = 540;
    this._hasResized = false;
    this._gfxUnsub = null;
    this._gfxWaitBound = false;
    this._bindGraphics();
  }

  _bindGraphics() {
    if (this._gfxUnsub) return;
    const gfx = typeof window !== 'undefined' ? window.GamesParkGraphics : null;
    if (gfx && typeof gfx.onChange === 'function') {
      this._gfxUnsub = gfx.onChange(() => this.resize());
      if (this._hasResized) this.resize();
      return;
    }
    if (!this._gfxWaitBound && typeof window !== 'undefined') {
      this._gfxWaitBound = true;
      const retry = () => this._bindGraphics();
      window.addEventListener('DOMContentLoaded', retry, { once: true });
      window.addEventListener('load', retry, { once: true });
    }
  }

  resize() {
    this._hasResized = true;
    const stageEl = this.canvas.parentElement || this.canvas;
    const size = window.GamesParkLandscape
      ? window.GamesParkLandscape.getStageSize(stageEl)
      : { width: stageEl.clientWidth || window.innerWidth, height: stageEl.clientHeight || window.innerHeight };
    const dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(320, Math.floor(size.width || window.innerWidth));
    const h = Math.max(240, Math.floor(size.height || window.innerHeight));
    if (this.canvas.width !== Math.floor(w * dpr) || this.canvas.height !== Math.floor(h * dpr)) {
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.lightCanvas.width = w;
      this.lightCanvas.height = h;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.viewW = w;
    this.viewH = h;
  }

  render(S) {
    if (!this._gfxUnsub && window.GamesParkGraphics?.onChange) this._bindGraphics();
    const ctx = this.ctx;
    const W = this.viewW;
    const H = this.viewH;
    const insets = window.GamesParkLandscape && typeof window.GamesParkLandscape.getSafePlayInsets === 'function'
      ? window.GamesParkLandscape.getSafePlayInsets()
      : { top: 0, bottom: 0, left: 0, right: 0 };
    const scale = Math.max(H / 540, W / 1180);
    const camW = W / scale;
    const liftY = insets.bottom > 0 ? Math.round(insets.bottom * 0.74) : 0;
    const worldOffsetY = H - liftY - 540 * scale;
    const bottomWorldY = (H - worldOffsetY) / scale + 60;
    const minCamX = insets.left > 0 ? -Math.round(((insets.left + 24) / scale) * 0.65) : 0;

    // Deep atmospheric slate-indigo hull background (matching frame_7_12.png!)
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0d1322');
    bg.addColorStop(0.65, '#192236');
    bg.addColorStop(1, '#101522');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    const sx = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0;
    const sy = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0;
    ctx.translate(sx, worldOffsetY + sy);
    ctx.scale(scale, scale);

    const camX = Math.max(minCamX, Math.min(Math.max(minCamX, S.deck.width - camW), S.player.x - camW * 0.36));

    // Towering ship corridor walls, vertical steel pipes & giant pantry shelves
    this._drawCorridorBackdrop(ctx, camX, camW, S);

    ctx.save();
    ctx.translate(-camX, 0);

    // Creaking wooden floorboards
    this._drawWoodFloor(ctx, camX, camW, bottomWorldY);

    // Giant Eye-Carved Escape Door (directly inspired by frame_7_12.png!)
    this._drawEyeDoor(ctx, S.deck.width - 115, 472, S.doorOpen, S.elapsed);

    // High Wooden Shelves & Brass Levers
    for (const sh of S.deck.shelves) {
      ctx.fillStyle = '#2d241e';
      ctx.fillRect(sh.x, sh.y, sh.w, sh.h);
      ctx.fillStyle = '#4a3a2f';
      ctx.fillRect(sh.x, sh.y, sh.w, 4);
      // Support brackets
      ctx.fillStyle = '#1b1822';
      ctx.fillRect(sh.x + 12, sh.y + sh.h, 8, 22);
      ctx.fillRect(sh.x + sh.w - 20, sh.y + sh.h, 8, 22);
    }

    for (const lv of S.levers) {
      this._drawLever(ctx, lv);
    }

    // Brass Lantern Checkpoints
    for (const l of S.lanterns) {
      this._drawLantern(ctx, l, S.elapsed);
    }

    // Pushable Wooden Crates
    for (const c of S.crates) {
      this._drawCrate(ctx, c);
    }

    // Giant Tables (background legs behind hero, tabletop above so hero can crouch under!)
    for (const tb of S.deck.tables) {
      this._drawGiantTable(ctx, tb);
    }

    // Floating dust motes caught in light
    ctx.fillStyle = 'rgba(254, 243, 199, 0.35)';
    for (const d of S.dustMotes) {
      const dx = d.x + Math.sin(S.elapsed * 0.7 + d.phase) * 18;
      const dy = d.y + Math.cos(S.elapsed * 0.5 + d.phase) * 10;
      if (dx < camX - 20 || dx > camX + camW + 20) continue;
      ctx.beginPath();
      ctx.arc(dx, dy, d.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Tiny Iconic Yellow Raincoat Hero
    this._drawRaincoatHero(ctx, S.player, S.elapsed);

    // Giant Shadow-Hands reaching from the darkness
    for (const h of S.hands) {
      this._drawShadowHand(ctx, h, S.elapsed);
    }

    // Sweeping Eye Searchlights
    for (const sl of S.searchlights) {
      this._drawSearchlight(ctx, sl);
    }

    // Particles
    for (const pt of S.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.restore();
    ctx.restore();

    // Dynamic Radial Shadow-Light Mask Overlay!
    this._renderShadowLightPass(ctx, S, camX, scale, worldOffsetY, W, H);

    // Crisp floating prompts drawn ABOVE shadow mask so always legible
    ctx.save();
    ctx.translate(sx, worldOffsetY + sy);
    ctx.scale(scale, scale);
    ctx.translate(-camX, 0);
    ctx.font = '800 12.5px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    for (const ft of S.floatTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.fillStyle = '#050811';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    // Detection Vignette Pulse when exposed in searchlight
    if (S.player.exposure > 0.05) {
      ctx.fillStyle = `rgba(225, 29, 72, ${S.player.exposure * 0.32})`;
      ctx.fillRect(0, 0, W, H);
    }

    window.GamesParkGraphics?.drawCinematicGrade(ctx, W, H, 'warm-rain');
  }

  _renderShadowLightPass(ctx, S, camX, scale, worldOffsetY, W, H) {
    const lctx = this.lctx;
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, W, H);
    // Atmospheric eerie dark ship darkness (leaves enough silhouette visibility to read every prop!)
    lctx.fillStyle = 'rgba(5, 8, 17, 0.58)';
    lctx.fillRect(0, 0, W, H);

    const toScreenX = (wx) => (wx - camX) * scale;
    const toScreenY = (wy) => worldOffsetY + wy * scale;

    lctx.globalCompositeOperation = 'destination-out';

    const punchLight = (sx, sy, radius, strength = 1) => {
      const g = lctx.createRadialGradient(sx, sy, radius * 0.08, sx, sy, radius);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(0.55, `rgba(0,0,0,${strength * 0.65})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.arc(sx, sy, radius, 0, Math.PI * 2);
      lctx.fill();
    };

    // Hero's Flickering Brass Lighter dynamic radial light
    const p = S.player;
    const flick = 1 + Math.sin(S.elapsed * 19) * 0.045 + Math.cos(S.elapsed * 31) * 0.03;
    const hx = toScreenX(p.x + p.facing * 12);
    const hy = toScreenY(p.y - (p.crouching ? 16 : 26));
    const heroRad = (p.lighterOn ? 235 : 88) * scale * flick;
    punchLight(hx, hy, heroRad, p.lighterOn ? 1 : 0.78);

    // Lit Brass Lanterns
    for (const l of S.lanterns) {
      if (!l.lit) continue;
      punchLight(toScreenX(l.x), toScreenY(l.y - 34), 175 * scale * flick, 0.96);
    }

    // Sweeping Eye Searchlight Beams punch through darkness too
    for (const sl of S.searchlights) {
      const bx = sl.pivotX + Math.cos(sl.angle) / Math.max(0.15, Math.sin(sl.angle)) * (472 - sl.pivotY);
      punchLight(toScreenX(bx), toScreenY(450), 120 * scale, 0.9);
    }

    // Open Eye Door golden morning light spill
    if (S.doorOpen) {
      punchLight(toScreenX(S.deck.width - 115), toScreenY(380), 210 * scale, 1);
    }

    ctx.drawImage(this.lightCanvas, 0, 0, W, H);

    // Warm golden additive glow around active lighter flame
    if (p.lighterOn) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const warm = ctx.createRadialGradient(hx, hy, 4, hx, hy, heroRad * 0.85);
      warm.addColorStop(0, 'rgba(254, 240, 138, 0.35)');
      warm.addColorStop(0.45, 'rgba(245, 158, 11, 0.14)');
      warm.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = warm;
      ctx.beginPath();
      ctx.arc(hx, hy, heroRad * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _drawCorridorBackdrop(ctx, camX, camW, S) {
    const pOff = -(camX * 0.5) % 440;
    for (let x = pOff - 440; x < camW + 440; x += 440) {
      // Towering dark wooden hull paneling
      ctx.fillStyle = '#171f31';
      ctx.fillRect(x, 0, 440, 472);
      ctx.strokeStyle = '#0e1422';
      ctx.lineWidth = 4;
      ctx.strokeRect(x + 12, 24, 200, 448);

      // High eerie moonlit ship porthole casting cool shaft down the corridor
      const px = x + 112;
      const py = 116;
      const portGlow = ctx.createRadialGradient(px, py, 6, px, py, 92);
      portGlow.addColorStop(0, 'rgba(147, 197, 253, 0.55)');
      portGlow.addColorStop(0.5, 'rgba(59, 130, 246, 0.14)');
      portGlow.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = portGlow;
      ctx.beginPath();
      ctx.arc(px, py, 92, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#334869';
      ctx.beginPath();
      ctx.arc(px, py, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#141b2a';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px - 24, py);
      ctx.lineTo(px + 24, py);
      ctx.moveTo(px, py - 24);
      ctx.lineTo(px, py + 24);
      ctx.stroke();

      // Oversized vertical cast-iron ship pipes (like frame_7_12.png!)
      ctx.fillStyle = '#253046';
      ctx.fillRect(x + 245, 0, 34, 472);
      ctx.fillStyle = '#364460';
      ctx.fillRect(x + 252, 0, 8, 472);
      ctx.fillStyle = '#141b2a';
      ctx.fillRect(x + 240, 160, 44, 14);
      ctx.fillRect(x + 240, 320, 44, 14);

      // Towering distant pantry shelf with eerie jars/pots
      ctx.fillStyle = '#211c26';
      ctx.fillRect(x + 305, 80, 115, 392);
      ctx.fillStyle = '#332a36';
      ctx.fillRect(x + 305, 165, 115, 12);
      ctx.fillRect(x + 305, 275, 115, 12);
      // Giant silhouette kettles/jars
      ctx.fillStyle = '#131724';
      ctx.beginPath();
      ctx.arc(x + 345, 144, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x + 372, 224, 28, 51);
    }
  }

  _drawWoodFloor(ctx, camX, camW, bottomWorldY = 562) {
    const floorH = Math.max(90, bottomWorldY - 472);
    ctx.fillStyle = '#181c29';
    ctx.fillRect(camX - 40, 472, camW + 80, floorH);
    ctx.fillStyle = '#2c3448';
    ctx.fillRect(camX - 40, 472, camW + 80, 7);
    ctx.strokeStyle = '#0c0f18';
    ctx.lineWidth = 2;
    const startX = Math.floor(camX / 96) * 96;
    const plankBottomY = Math.max(540, bottomWorldY);
    for (let x = startX; x < camX + camW + 96; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, 472);
      ctx.lineTo(x - 18, plankBottomY);
      ctx.stroke();
    }
  }

  _drawGiantTable(ctx, tb) {
    // Oversized legs
    ctx.fillStyle = '#261d19';
    ctx.fillRect(tb.x + 12, tb.y + tb.h, 14, tb.legH);
    ctx.fillRect(tb.x + tb.w - 26, tb.y + tb.h, 14, tb.legH);
    // Thick tabletop
    ctx.fillStyle = '#3e2d24';
    ctx.fillRect(tb.x, tb.y, tb.w, tb.h);
    ctx.fillStyle = '#5c4335';
    ctx.fillRect(tb.x, tb.y, tb.w, 4);
    // Subtle hide hint under table
    ctx.fillStyle = 'rgba(125, 211, 252, 0.25)';
    ctx.font = '700 9.5px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HIDE UNDER', tb.x + tb.w * 0.5, tb.y + 34);
  }

  _drawCrate(ctx, c) {
    ctx.fillStyle = '#543b28';
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.strokeStyle = '#7c583c';
    ctx.lineWidth = 3;
    ctx.strokeRect(c.x + 1.5, c.y + 1.5, c.w - 3, c.h - 3);
    ctx.beginPath();
    ctx.moveTo(c.x + 5, c.y + 5);
    ctx.lineTo(c.x + c.w - 5, c.y + c.h - 5);
    ctx.stroke();
  }

  _drawLever(ctx, lv) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(lv.x - 10, lv.y - 10, 20, 10);
    ctx.strokeStyle = lv.pulled ? '#4ade80' : '#facc15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(lv.x, lv.y - 8);
    ctx.lineTo(lv.x + (lv.pulled ? 16 : -16), lv.y - 34);
    ctx.stroke();
    ctx.fillStyle = lv.pulled ? '#4ade80' : '#f59e0b';
    ctx.beginPath();
    ctx.arc(lv.x + (lv.pulled ? 16 : -16), lv.y - 34, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawLantern(ctx, l, t) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(l.x - 7, l.y - 22, 14, 22);
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.strokeRect(l.x - 8, l.y - 38, 16, 18);
    if (l.lit) {
      const f = Math.sin(t * 16) * 2;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(l.x, l.y - 29 + f * 0.4, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawEyeDoor(ctx, x, y, open, t) {
    // Towering giant carved Eye door (directly matching frame_7_12.png!)
    ctx.fillStyle = open ? '#fef08a' : '#21293d';
    ctx.fillRect(x - 42, y - 165, 84, 165);
    ctx.strokeStyle = '#3c4966';
    ctx.lineWidth = 6;
    ctx.strokeRect(x - 42, y - 165, 84, 165);

    if (!open) {
      // Carved Eye emblem
      ctx.strokeStyle = '#4b5a7d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 24, y - 108);
      ctx.quadraticCurveTo(x, y - 132, x + 24, y - 108);
      ctx.quadraticCurveTo(x, y - 84, x - 24, y - 108);
      ctx.stroke();
      ctx.fillStyle = '#4b5a7d';
      ctx.beginPath();
      ctx.arc(x, y - 108, 7, 0, Math.PI * 2);
      ctx.fill();
      // Brass door handle
      ctx.fillStyle = '#eab308';
      ctx.fillRect(x - 32, y - 76, 14, 5);
    } else {
      const glow = ctx.createRadialGradient(x, y - 80, 10, x, y - 80, 110);
      glow.addColorStop(0, `rgba(254, 249, 195, ${0.7 + Math.sin(t * 5) * 0.1})`);
      glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y - 80, 110, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawSearchlight(ctx, sl) {
    const floorDist = (472 - sl.pivotY) / Math.max(0.15, Math.sin(sl.angle));
    const endX = sl.pivotX + Math.cos(sl.angle) * floorDist;

    // Ceiling Eye fixture
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(sl.pivotX, sl.pivotY, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = sl.alert ? '#f43f5e' : '#e0f2fe';
    ctx.beginPath();
    ctx.arc(sl.pivotX, sl.pivotY + 4, 7, 0, Math.PI * 2);
    ctx.fill();

    // Sweeping light cone
    const cone = ctx.createLinearGradient(sl.pivotX, sl.pivotY, endX, 472);
    cone.addColorStop(0, sl.alert ? 'rgba(244, 63, 94, 0.55)' : 'rgba(224, 242, 254, 0.42)');
    cone.addColorStop(1, sl.alert ? 'rgba(244, 63, 94, 0.12)' : 'rgba(224, 242, 254, 0.08)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(sl.pivotX - 10, sl.pivotY + 6);
    ctx.lineTo(sl.pivotX + 10, sl.pivotY + 6);
    ctx.lineTo(endX + 54, 472);
    ctx.lineTo(endX - 54, 472);
    ctx.closePath();
    ctx.fill();
  }

  _drawShadowHand(ctx, h, t) {
    // Eerie elongated dark shadow-arm descending from the ceiling rafters
    ctx.save();
    ctx.strokeStyle = '#070910';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(h.x, 0);
    ctx.quadraticCurveTo(h.x + Math.sin(t * 3 + h.id) * 14, h.grabY * 0.5, h.x, h.grabY);
    ctx.stroke();

    // Creepy elongated shadow fingers clutching downward
    ctx.lineWidth = 5;
    for (let f = -2; f <= 2; f++) {
      ctx.beginPath();
      ctx.moveTo(h.x + f * 5, h.grabY - 2);
      ctx.quadraticCurveTo(h.x + f * 9, h.grabY + 14, h.x + f * 6, h.grabY + 26 + (f === 0 ? 6 : 0));
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawRaincoatHero(ctx, p, t) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.facing, 1);

    const crouchScaleY = p.crouching ? 0.68 : 1;
    ctx.scale(1, crouchScaleY);

    // Tiny bare legs stepping quickly
    const stride = p.grounded ? Math.sin(p.runCycle) * 5 : 3;
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-2, -10);
    ctx.lineTo(-3 + stride, -1);
    ctx.moveTo(2, -10);
    ctx.lineTo(3 - stride, -1);
    ctx.stroke();

    // Iconic Bright Yellow Peaked Raincoat (instant silhouette from frame_6_58.png & frame_7_12.png!)
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(0, -40); // pointed hood peak
    ctx.lineTo(13, -10);
    ctx.lineTo(-12, -10);
    ctx.closePath();
    ctx.fill();
    // Hood shadow
    ctx.fillStyle = '#a16207';
    ctx.beginPath();
    ctx.moveTo(2, -32);
    ctx.lineTo(9, -24);
    ctx.lineTo(1, -24);
    ctx.closePath();
    ctx.fill();
    // Bright highlight edge
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.lineTo(12, -11);
    ctx.stroke();

    // Flickering Brass Lighter held out in front!
    if (p.lighterOn) {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(10, -25, 5, 7);
      const sway = Math.sin(t * 24) * 1.5;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(12.5, -25);
      ctx.quadraticCurveTo(9 + sway, -33, 12.5 + sway, -37);
      ctx.quadraticCurveTo(16 + sway, -33, 12.5, -25);
      ctx.fill();
    }

    ctx.restore();
  }
}
