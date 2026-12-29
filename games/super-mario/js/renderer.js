// Ultra-Colorful HD 2D Canvas Renderer for Super Mario: Prism Kingdom.
// Draws 4-layer parallax worlds, glossy beveled tiles, animated Mario hero,
// full enemy roster, King Magma Bowser boss, Princess sanctuary, and juicy VFX.

import { TILE, VIEW_ROWS, WORLD_H, T } from './constants.js';

export class PrismRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.viewW = 960;
    this.viewH = WORLD_H; // Fixed 600px vertical stage scaled crisply to viewport!
    this.dpr = 1;
    this.ambientSeeds = Array.from({ length: 34 }, (_, i) => ({
      x: (i * 197) % 1200,
      y: (i * 83) % 560,
      s: 2 + (i % 4),
      sp: 18 + (i % 5) * 12,
      ph: i * 0.9,
    }));
  }

  resize(cssWidth, cssHeight) {
    const w = Math.max(320, cssWidth || 960);
    const h = Math.max(240, cssHeight || 600);
    const dpr = window.GamesParkGraphics?.getDpr(2) ?? Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.cssW = w;
    this.cssH = h;
    this.scale = h / WORLD_H;
    this.viewW = w / this.scale;
    this.viewH = WORLD_H;
    this.liftWorldY = 0;
    this.leftLeadWorld = 0;
  }

  _getSafeInsets() {
    const gp = window.GamesParkLandscape;
    if (gp && typeof gp.getSafePlayInsets === 'function') {
      return gp.getSafePlayInsets();
    }
    return { top: 0, bottom: 0, left: 0, right: 0 };
  }

  render(S) {
    const ctx = this.ctx;
    const t = S.elapsedSec;
    const theme = S.level.theme;
    const insets = this._getSafeInsets();
    const liftPx = insets.bottom > 0 ? Math.min(insets.bottom * 0.72, this.cssH * 0.25) : 0;
    const liftWorldY = liftPx > 0 ? Math.round(liftPx / this.scale) : 0;
    const leftLeadWorld = insets.left > 0
      ? Math.max(0, Math.round((insets.left + 28) / this.scale) - 110)
      : 0;
    this.liftWorldY = liftWorldY;
    this.leftLeadWorld = leftLeadWorld;
    S.viewW = this.viewW;
    S.cameraMinX = -leftLeadWorld;
    S.cameraAnchorX = insets.left > 0
      ? Math.max(310, Math.round(this.viewW * 0.34))
      : 310;

    ctx.save();
    ctx.scale(this.dpr * this.scale, this.dpr * this.scale);

    const maxCam = Math.max(0, S.level.width * TILE - this.viewW);
    const minCam = -leftLeadWorld;
    if (leftLeadWorld > 0 && S.elapsedSec < 0.05 && S.cameraX === 0 && S.player.x <= 180) {
      S.cameraX = minCam;
    }
    const camX = Math.max(minCam, Math.min(maxCam, S.cameraX));

    if (S.shake > 0.2) {
      ctx.translate((Math.sin(t * 70) * S.shake) * 0.6, (Math.cos(t * 82) * S.shake) * 0.6);
    }

    this._drawParallax(ctx, theme, Math.max(0, camX), t, S.inBonus, liftWorldY);

    ctx.save();
    ctx.translate(-Math.round(camX), -liftWorldY);

    this._drawLandmarks(ctx, S, t);

    const startCol = Math.floor(camX / TILE) - 1;
    const endCol = Math.min(S.level.width - 1, Math.ceil((camX + this.viewW) / TILE) + 1);
    const bumpMap = new Map();
    for (const b of S.bumps) {
      bumpMap.set(`${b.tx},${b.ty}`, Math.sin((b.age / b.maxAge) * Math.PI) * -10);
    }

    for (let ty = 0; ty < VIEW_ROWS; ty++) {
      for (let tx = startCol; tx <= endCol; tx++) {
        const sampleCol = tx < 0 ? 0 : tx;
        const tile = S.grid[ty][sampleCol];
        if (tile === T.EMPTY) continue;
        if (tx < 0 && tile !== T.GROUND && tile !== T.SUBGROUND && tile !== T.ICE) continue;
        const offsetY = tx >= 0 ? (bumpMap.get(`${tx},${ty}`) || 0) : 0;
        const above = ty > 0 ? S.grid[ty - 1][sampleCol] : T.EMPTY;
        this._drawTile(ctx, tile, tx * TILE, ty * TILE + offsetY, theme, t, above);
      }
    }

    if (liftWorldY > 0) {
      const extraH = liftWorldY + 48;
      for (let tx = startCol; tx <= endCol; tx++) {
        const sampleCol = tx < 0 ? 0 : tx;
        const bottomTile = S.grid[VIEW_ROWS - 1][sampleCol];
        if (bottomTile === T.GROUND || bottomTile === T.SUBGROUND || bottomTile === T.ICE || bottomTile === T.HARD) {
          const x = tx * TILE;
          ctx.fillStyle = bottomTile === T.ICE ? '#3b9be0' : theme.groundFill;
          ctx.fillRect(x, WORLD_H, TILE, extraH);
          if (bottomTile !== T.ICE) {
            ctx.fillStyle = theme.groundDark;
            for (let y = WORLD_H + 10; y < WORLD_H + extraH; y += TILE) {
              ctx.fillRect(x + 6, y, 11, 7);
              ctx.fillRect(x + 22, y + 16, 12, 7);
            }
          }
        } else if (bottomTile === T.LAVA) {
          ctx.fillStyle = '#c9230e';
          ctx.fillRect(tx * TILE, WORLD_H, TILE, extraH);
        } else if (bottomTile === T.WATER) {
          ctx.fillStyle = '#11589c';
          ctx.fillRect(tx * TILE, WORLD_H, TILE, extraH);
        }
      }
    }

    // 4. Moving Platforms
    for (const pl of S.platforms) {
      this._drawMovingPlatform(ctx, pl, theme);
    }

    // 5. Rotating Firebars (World 8)
    for (const fb of S.firebars) {
      this._drawFirebar(ctx, fb, t);
    }

    // 6. Power-up Items
    for (const it of S.items) {
      this._drawItem(ctx, it, t);
    }

    // 7. Enemies & Boss
    for (const e of S.enemies) {
      if (e.x + e.w < camX - 80 || e.x > camX + this.viewW + 80) continue;
      this._drawEnemy(ctx, e, t);
    }

    // 8. Hero (Mario-inspired Prism Plumber)
    this._drawPlayer(ctx, S.player, t);

    // 9. Fireballs & Boss Flames
    for (const fb of S.fireballs) {
      this._drawFireball(ctx, fb, t, false);
    }
    for (const ef of S.enemyFlames) {
      this._drawFireball(ctx, ef, t, true);
    }

    // 10. Particles & Floating Score Popups
    for (const pt of S.particles) {
      const a = Math.max(0, 1 - pt.age / pt.maxAge);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * a), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const pp of S.popups) {
      const a = Math.max(0, 1 - pp.age / pp.maxAge);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = '900 17px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10, 14, 28, 0.88)';
      ctx.strokeText(pp.text, pp.x, pp.y);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    }

    ctx.restore();

    window.GamesParkGraphics?.drawCinematicGrade(ctx, this.viewW, this.viewH, 'default');

    // Boss HP Bar at bottom-center if King Magma Bowser is visible in World 8!
    const boss = S.enemies.find((e) => e.type === 'bowser' && e.alive);
    if (boss && Math.abs(boss.x - S.player.x) < 760) {
      this._drawBossBar(ctx, boss);
    }

    ctx.restore();
  }

  _drawParallax(ctx, theme, camX, t, isBonus, liftWorldY = 0) {
    const w = this.viewW;
    const h = this.viewH;
    const baseH = h - liftWorldY;
    const bottomH = h + liftWorldY + 48;
    const skyShift = liftWorldY * 0.35;

    const sky = ctx.createLinearGradient(0, 0, 0, Math.max(240, baseH));
    sky.addColorStop(0, theme.skyTop);
    sky.addColorStop(0.55, theme.skyMid);
    sky.addColorStop(1, theme.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, bottomH);

    if (theme.id === 'glacier' || theme.id === 'sky') {
      const aur = ctx.createLinearGradient(0, 30, w, 170);
      aur.addColorStop(0, 'rgba(78, 242, 255, 0)');
      aur.addColorStop(0.35, theme.id === 'sky' ? 'rgba(255, 118, 206, 0.34)' : 'rgba(92, 255, 210, 0.32)');
      aur.addColorStop(0.7, 'rgba(130, 195, 255, 0.28)');
      aur.addColorStop(1, 'rgba(78, 242, 255, 0)');
      ctx.fillStyle = aur;
      ctx.beginPath();
      ctx.moveTo(0, 120 - skyShift * 0.5);
      for (let x = 0; x <= w; x += 60) {
        ctx.lineTo(x, 82 - skyShift * 0.5 + Math.sin(x * 0.008 + t * 1.1) * 26);
      }
      ctx.lineTo(w, 195 - skyShift * 0.5);
      ctx.lineTo(0, 195 - skyShift * 0.5);
      ctx.closePath();
      ctx.fill();
    } else if (theme.id !== 'cavern' && theme.id !== 'fortress') {
      const sx = w * 0.82;
      const sy = Math.max(44, 96 - skyShift);
      const sun = ctx.createRadialGradient(sx, sy, 14, sx, sy, 130);
      sun.addColorStop(0, 'rgba(255, 252, 224, 0.96)');
      sun.addColorStop(0.32, 'rgba(255, 232, 140, 0.45)');
      sun.addColorStop(1, 'rgba(255, 220, 100, 0)');
      ctx.fillStyle = sun;
      ctx.beginPath();
      ctx.arc(sx, sy, 130, 0, Math.PI * 2);
      ctx.fill();
    }

    if (theme.id !== 'cavern' && theme.id !== 'fortress' && !isBonus) {
      const cloudShift = (camX * 0.14 + t * 12) % 340;
      const cloudY1 = Math.max(46, 88 - skyShift);
      const cloudY2 = Math.max(82, 142 - skyShift);
      for (let x = -cloudShift - 120; x < w + 220; x += 340) {
        this._drawCloud(ctx, x + 70, cloudY1, 1.05, theme.id === 'sky' ? '#ffe0f5' : '#ffffff');
        this._drawCloud(ctx, x + 235, cloudY2, 0.78, theme.id === 'desert' ? '#fff3d4' : '#ffffff');
      }
    }

    const farSpan = 360;
    const farOff = (camX * 0.22) % farSpan;
    ctx.fillStyle = theme.hillFar;
    for (let x = -farOff - farSpan; x < w + farSpan; x += farSpan) {
      if (theme.id === 'desert') {
        const apexY = 260 - liftWorldY;
        ctx.beginPath();
        ctx.moveTo(x, bottomH);
        ctx.lineTo(x, baseH);
        ctx.lineTo(x + 170, apexY);
        ctx.lineTo(x + 340, baseH);
        ctx.lineTo(x + 340, bottomH);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.14)';
        ctx.beginPath();
        ctx.moveTo(x + 170, apexY);
        ctx.lineTo(x + 170, bottomH);
        ctx.lineTo(x + 340, bottomH);
        ctx.lineTo(x + 340, baseH);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = theme.hillFar;
      } else if (theme.id === 'glacier' || theme.id === 'fortress') {
        ctx.beginPath();
        ctx.moveTo(x, bottomH);
        ctx.lineTo(x, baseH);
        ctx.lineTo(x + 110, 250 - liftWorldY);
        ctx.lineTo(x + 195, 340 - liftWorldY);
        ctx.lineTo(x + 280, 220 - liftWorldY);
        ctx.lineTo(x + 360, baseH);
        ctx.lineTo(x + 360, bottomH);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(x + 180, baseH - 20, 175, Math.PI, 0);
        ctx.lineTo(x + 355, bottomH);
        ctx.lineTo(x + 5, bottomH);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        ctx.ellipse(x + 135, baseH - 115, 22, 34, -0.2, 0, Math.PI * 2);
        ctx.ellipse(x + 220, baseH - 85, 16, 26, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = theme.hillFar;
      }
    }

    const nearSpan = 260;
    const nearOff = (camX * 0.42) % nearSpan;
    ctx.fillStyle = theme.hillNear;
    for (let x = -nearOff - nearSpan; x < w + nearSpan; x += nearSpan) {
      ctx.beginPath();
      ctx.arc(x + 110, baseH + 10, 118, Math.PI, 0);
      ctx.lineTo(x + 228, bottomH);
      ctx.lineTo(x - 8, bottomH);
      ctx.closePath();
      ctx.fill();
    }

    // Subtle animated atmospheric particles (pollen, snow, embers, stars, bubbles)
    for (const a of this.ambientSeeds) {
      let ax = (a.x - camX * 0.35 + Math.sin(t + a.ph) * 24) % (w + 60);
      if (ax < -30) ax += w + 60;
      let ay;
      if (theme.weather === 'embers' || theme.weather === 'bubbles') {
        ay = (a.y - t * a.sp * 1.4) % h;
        if (ay < 0) ay += h;
      } else if (theme.weather === 'snow' || theme.weather === 'leaves') {
        ay = (a.y + t * a.sp) % h;
      } else {
        ay = a.y + Math.sin(t * 1.5 + a.ph) * 10;
      }
      ctx.fillStyle =
        theme.weather === 'embers' ? 'rgba(255, 150, 62, 0.72)' :
        theme.weather === 'snow' ? 'rgba(255, 255, 255, 0.8)' :
        theme.weather === 'crystal' ? 'rgba(105, 240, 255, 0.55)' :
        theme.weather === 'leaves' ? 'rgba(255, 210, 88, 0.65)' :
        'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.arc(ax, ay, a.s * 0.75, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawCloud(ctx, x, y, sc, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sc, sc);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.arc(24, -8, 28, 0, Math.PI * 2);
    ctx.arc(54, -2, 24, 0, Math.PI * 2);
    ctx.arc(26, 8, 26, 0, Math.PI * 2);
    ctx.fill();
    // Cute subtle Mario cloud eyes
    ctx.fillStyle = 'rgba(40, 60, 95, 0.45)';
    ctx.fillRect(19, -4, 3, 7);
    ctx.fillRect(30, -4, 3, 7);
    ctx.restore();
  }

  _drawTile(ctx, tile, x, y, theme, t, above = T.EMPTY) {
    if (tile === T.GROUND) {
      ctx.fillStyle = theme.groundFill;
      ctx.fillRect(x, y, TILE, TILE);
      // Warm pebble highlights
      ctx.fillStyle = theme.groundDark;
      ctx.fillRect(x + 6, y + 22, 9, 6);
      ctx.fillRect(x + 24, y + 28, 10, 6);
      // Lush rounded turf top
      ctx.fillStyle = theme.groundTop;
      ctx.fillRect(x, y, TILE, 14);
      ctx.fillStyle = theme.groundEdge;
      ctx.fillRect(x, y + 12, TILE, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(x, y, TILE, 3);
    } else if (tile === T.SUBGROUND) {
      ctx.fillStyle = theme.groundFill;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = theme.groundDark;
      ctx.fillRect(x + 4, y + 8, 12, 7);
      ctx.fillRect(x + 22, y + 24, 13, 8);
    } else if (tile === T.ICE) {
      const ig = ctx.createLinearGradient(x, y, x, y + TILE);
      ig.addColorStop(0, '#eefcff');
      ig.addColorStop(0.35, '#8ee8ff');
      ig.addColorStop(1, '#3b9be0');
      ctx.fillStyle = ig;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillRect(x + 4, y + 4, 16, 4);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
    } else if (tile === T.BRICK) {
      ctx.fillStyle = theme.brickMain;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = theme.brickLight;
      ctx.fillRect(x + 2, y + 2, TILE - 4, 4);
      ctx.fillRect(x + 2, y + 22, 16, 3);
      ctx.fillRect(x + 22, y + 22, 16, 3);
      ctx.fillStyle = theme.brickDark;
      ctx.fillRect(x, y + 18, TILE, 3);
      ctx.fillRect(x, y + 37, TILE, 3);
      ctx.fillRect(x + 19, y, 3, 19);
      ctx.fillRect(x + 9, y + 19, 3, 21);
      ctx.fillRect(x + 29, y + 19, 3, 21);
    } else if (tile === T.Q_COIN || tile === T.Q_POWER || tile === T.Q_STAR || tile === T.Q_1UP) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 6);
      const qg = ctx.createLinearGradient(x, y, x, y + TILE);
      qg.addColorStop(0, pulse > 0.5 ? '#ffe875' : '#ffd53d');
      qg.addColorStop(1, '#e89611');
      ctx.fillStyle = qg;
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, TILE - 2, TILE - 2, 6);
      ctx.fill();
      ctx.strokeStyle = '#7a4100';
      ctx.lineWidth = 2;
      ctx.stroke();
      // 4 corner rivets
      ctx.fillStyle = '#8c4b00';
      for (const [rx, ry] of [[6, 6], [32, 6], [6, 32], [32, 32]]) {
        ctx.fillRect(x + rx, y + ry, 3, 3);
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 22px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', x + TILE / 2, y + TILE / 2 + 1);
    } else if (tile === T.USED) {
      ctx.fillStyle = '#8c7a6b';
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, TILE - 2, TILE - 2, 5);
      ctx.fill();
      ctx.strokeStyle = '#4a3f36';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#5c4e43';
      ctx.fillRect(x + 6, y + 6, 3, 3);
      ctx.fillRect(x + 31, y + 6, 3, 3);
      ctx.fillRect(x + 6, y + 31, 3, 3);
      ctx.fillRect(x + 31, y + 31, 3, 3);
    } else if (tile === T.HARD) {
      ctx.fillStyle = '#9aa6bd';
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#cfd9ec';
      ctx.fillRect(x, y, TILE, 4);
      ctx.fillRect(x, y, 4, TILE);
      ctx.fillStyle = '#525d73';
      ctx.fillRect(x, y + TILE - 4, TILE, 4);
      ctx.fillRect(x + TILE - 4, y, 4, TILE);
    } else if (tile === T.BOUNCE) {
      ctx.fillStyle = '#ff57a8';
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, TILE - 2, TILE - 2, 8);
      ctx.fill();
      ctx.strokeStyle = '#fff0f7';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('♪', x + TILE / 2, y + TILE / 2 + 1);
    } else if (tile === T.CLOUD_PLAT) {
      ctx.fillStyle = theme.platMain;
      ctx.beginPath();
      ctx.roundRect(x, y, TILE, 20, 8);
      ctx.fill();
      ctx.fillStyle = theme.platSpots;
      ctx.beginPath();
      ctx.arc(x + 12, y + 9, 4.5, 0, Math.PI * 2);
      ctx.arc(x + 29, y + 10, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(x + 4, y + 16, TILE - 8, 4);
    } else if (tile === T.BRIDGE) {
      ctx.fillStyle = '#b85c28';
      ctx.fillRect(x, y, TILE, 18);
      ctx.fillStyle = '#ffba42';
      ctx.fillRect(x + 2, y + 2, TILE - 4, 4);
      ctx.strokeStyle = '#471e08';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, TILE - 2, 16);
    } else if (tile === T.PIPE_TL || tile === T.WARP_TL || tile === T.EXIT_TL) {
      this._drawPipeHalf(ctx, x, y, true, true, theme, tile === T.WARP_TL || tile === T.EXIT_TL, t);
    } else if (tile === T.PIPE_TR || tile === T.WARP_TR || tile === T.EXIT_TR) {
      this._drawPipeHalf(ctx, x, y, true, false, theme, tile === T.WARP_TR || tile === T.EXIT_TR, t);
    } else if (tile === T.PIPE_BL) {
      this._drawPipeHalf(ctx, x, y, false, true, theme, false, t);
    } else if (tile === T.PIPE_BR) {
      this._drawPipeHalf(ctx, x, y, false, false, theme, false, t);
    } else if (tile === T.COIN) {
      const spin = Math.max(0.28, Math.abs(Math.cos(t * 5 + x * 0.03)));
      const bob = Math.sin(t * 4.5 + x * 0.04) * 3;
      ctx.save();
      ctx.translate(x + TILE / 2, y + TILE / 2 + bob);
      ctx.scale(spin, 1);
      ctx.fillStyle = '#ffd53d';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b86b00';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#fff5b8';
      ctx.fillRect(-3, -7, 4, 14);
      ctx.restore();
    } else if (tile === T.LAVA) {
      if (above === T.LAVA) {
        ctx.fillStyle = '#c81c0e';
        ctx.fillRect(x, y, TILE, TILE);
      } else {
        const wave = Math.sin(t * 6 + x * 0.06) * 3.5;
        const lg = ctx.createLinearGradient(x, y, x, y + TILE);
        lg.addColorStop(0, '#ffe46b');
        lg.addColorStop(0.28, '#ff5926');
        lg.addColorStop(1, '#c81c0e');
        ctx.fillStyle = lg;
        ctx.fillRect(x, y + 6 + wave, TILE, TILE - 6 - wave + 2);
      }
    } else if (tile === T.WATER) {
      if (above === T.WATER) {
        ctx.fillStyle = 'rgba(10, 92, 170, 0.96)';
        ctx.fillRect(x, y, TILE, TILE);
      } else {
        const wave = Math.sin(t * 4.5 + x * 0.05) * 3;
        const wg = ctx.createLinearGradient(x, y, x, y + TILE);
        wg.addColorStop(0, 'rgba(110, 242, 255, 0.88)');
        wg.addColorStop(0.35, 'rgba(22, 168, 232, 0.92)');
        wg.addColorStop(1, 'rgba(10, 92, 170, 0.96)');
        ctx.fillStyle = wg;
        ctx.fillRect(x, y + 6 + wave, TILE, TILE - 6 - wave + 2);
        ctx.fillStyle = 'rgba(255,255,255,0.62)';
        ctx.fillRect(x, y + 6 + wave, TILE, 3);
      }
    } else if (tile === T.SPIKE) {
      ctx.fillStyle = theme.id === 'glacier' ? '#a6f4ff' : '#2fb858';
      for (let i = 0; i < 2; i++) {
        const sx = x + i * 20;
        ctx.beginPath();
        ctx.moveTo(sx + 2, y + TILE);
        ctx.lineTo(sx + 10, y + 8);
        ctx.lineTo(sx + 18, y + TILE);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = theme.id === 'glacier' ? '#ffffff' : '#12632b';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  _drawPipeHalf(ctx, x, y, isTop, isLeft, theme, isWarp, t) {
    const main = isWarp ? '#ffd43b' : theme.pipeMain;
    const hi = isWarp ? '#fff8c4' : theme.pipeHi;
    const dark = isWarp ? '#a86c00' : theme.pipeDark;
    const pad = isTop ? 0 : 4;
    const drawX = isLeft ? x + pad : x;
    const drawW = TILE - pad;

    ctx.fillStyle = main;
    ctx.fillRect(drawX, y, drawW, TILE);
    if (isLeft) {
      ctx.fillStyle = hi;
      ctx.fillRect(drawX + 6, y, 10, TILE);
    } else {
      ctx.fillStyle = dark;
      ctx.fillRect(drawX + drawW - 12, y, 12, TILE);
    }
    ctx.strokeStyle = '#072b14';
    ctx.lineWidth = 2;
    ctx.strokeRect(drawX + 0.5, y + 0.5, drawW - 1, TILE - 1);

    // Subtle floating down-arrow cue on enterable Golden Warp Pipe!
    if (isWarp && isTop && isLeft) {
      const bob = Math.sin(t * 5) * 4;
      ctx.fillStyle = '#fff6b0';
      ctx.font = '900 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('▼', x + TILE, y - 10 + bob);
    }
  }

  _drawMovingPlatform(ctx, pl, theme) {
    ctx.fillStyle = '#ffd53d';
    ctx.beginPath();
    ctx.roundRect(pl.x, pl.y, pl.w, pl.h, 8);
    ctx.fill();
    ctx.strokeStyle = '#7a4500';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(pl.x + 8, pl.y + 3, pl.w - 16, 4);
  }

  _drawFirebar(ctx, fb, t) {
    for (let i = 1; i <= fb.orbs; i++) {
      const ox = fb.x + Math.cos(fb.angle) * (i * 22);
      const oy = fb.y + Math.sin(fb.angle) * (i * 22);
      const g = ctx.createRadialGradient(ox, oy, 2, ox, oy, 12);
      g.addColorStop(0, '#fff9c4');
      g.addColorStop(0.45, '#ff8e2b');
      g.addColorStop(1, 'rgba(255, 42, 20, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ox, oy, 12 + Math.sin(t * 20 + i) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawLandmarks(ctx, S, t) {
    if (S.inBonus) return;

    // Mid-stage Checkpoint Flag
    if (S.level.checkpointX) {
      const cx = S.level.checkpointX;
      const baseY = 13 * TILE;
      ctx.fillStyle = '#dce6f5';
      ctx.fillRect(cx - 2, baseY - 100, 5, 100);
      ctx.fillStyle = S.checkpointReached ? '#28e674' : '#ff5268';
      ctx.beginPath();
      ctx.moveTo(cx + 3, baseY - 96);
      ctx.lineTo(cx + 42, baseY - 82 + Math.sin(t * 6) * 3);
      ctx.lineTo(cx + 3, baseY - 68);
      ctx.closePath();
      ctx.fill();
    }

    const goal = S.level.goal;
    if (goal.type === 'flagpole') {
      const gx = goal.x;
      const baseY = 13 * TILE;
      // Pole & gold finial
      ctx.fillStyle = '#e8f1ff';
      ctx.fillRect(gx - 3, baseY - 340, 6, 340);
      ctx.fillStyle = '#ffd53d';
      ctx.beginPath();
      ctx.arc(gx, baseY - 346, 11, 0, Math.PI * 2);
      ctx.fill();
      // Pennant flag
      const flagY = S.status === 'stage_clear' ? baseY - 72 : baseY - 328;
      ctx.fillStyle = '#25e67a';
      ctx.beginPath();
      ctx.moveTo(gx - 3, flagY);
      ctx.lineTo(gx - 58, flagY + 18 + Math.sin(t * 5) * 3);
      ctx.lineTo(gx - 3, flagY + 36);
      ctx.closePath();
      ctx.fill();
      // Colorful Goal Castle
      const cx = goal.castleX;
      ctx.fillStyle = '#c97848';
      ctx.fillRect(cx, baseY - 126, 130, 126);
      ctx.fillStyle = '#e08e5c';
      ctx.fillRect(cx + 22, baseY - 178, 86, 56);
      // Battlements
      ctx.fillStyle = '#a6572b';
      for (let i = 0; i < 4; i++) ctx.fillRect(cx + 22 + i * 24, baseY - 194, 14, 18);
      // Arched Castle Gate
      ctx.fillStyle = '#181424';
      ctx.beginPath();
      ctx.arc(cx + 65, baseY - 46, 22, Math.PI, 0);
      ctx.lineTo(cx + 87, baseY);
      ctx.lineTo(cx + 43, baseY);
      ctx.closePath();
      ctx.fill();
    } else if (goal.type === 'axe') {
      // Glowing Golden Axe Switch
      if (!S.axeTaken) {
        const bob = Math.sin(t * 6) * 4;
        ctx.save();
        ctx.translate(goal.x, goal.y + bob);
        ctx.fillStyle = '#a86428';
        ctx.fillRect(-3, -6, 6, 36);
        ctx.fillStyle = '#ffe052';
        ctx.beginPath();
        ctx.arc(6, -2, 16, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.lineTo(-2, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
      // Rescued Prism Princess waving in the Sanctuary!
      const px = goal.princessX;
      const py = 11 * TILE;
      ctx.save();
      ctx.translate(px, py);
      // Pink royal gown
      ctx.fillStyle = '#ff70b8';
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.lineTo(-18, 0);
      ctx.lineTo(18, 0);
      ctx.closePath();
      ctx.fill();
      // Head & golden hair
      ctx.fillStyle = '#ffd9b3';
      ctx.beginPath();
      ctx.arc(0, -48, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe052';
      ctx.beginPath();
      ctx.arc(0, -51, 12, Math.PI, 0);
      ctx.fill();
      // Prism Crown
      ctx.fillStyle = '#ffd53d';
      ctx.beginPath();
      ctx.moveTo(-8, -60);
      ctx.lineTo(-5, -70);
      ctx.lineTo(0, -64);
      ctx.lineTo(5, -70);
      ctx.lineTo(8, -60);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  _drawItem(ctx, it, t) {
    const cx = it.x + it.w / 2;
    const cy = it.y + it.h / 2;
    ctx.save();
    ctx.translate(cx, cy);
    if (it.kind === 'mushroom' || it.kind === '1up') {
      // Stem
      ctx.fillStyle = '#ffe5c4';
      ctx.beginPath();
      ctx.roundRect(-9, 0, 18, 15, 5);
      ctx.fill();
      // Cap
      ctx.fillStyle = it.kind === '1up' ? '#24db68' : '#ff334b';
      ctx.beginPath();
      ctx.arc(0, 0, 15, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      // Spots
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-7, -7, 4, 0, Math.PI * 2);
      ctx.arc(7, -7, 4, 0, Math.PI * 2);
      ctx.arc(0, -11, 3.5, 0, Math.PI * 2);
      ctx.fill();
      // Cute eyes
      ctx.fillStyle = '#181b28';
      ctx.fillRect(-4, 4, 2.5, 5);
      ctx.fillRect(2, 4, 2.5, 5);
    } else if (it.kind === 'flower') {
      // Fire Flower!
      ctx.fillStyle = '#24db68';
      ctx.fillRect(-3, 2, 6, 13);
      ctx.beginPath();
      ctx.ellipse(-9, 10, 6, 3, -0.4, 0, Math.PI * 2);
      ctx.ellipse(9, 10, 6, 3, 0.4, 0, Math.PI * 2);
      ctx.fill();
      const pulse = 1 + Math.sin(t * 14) * 0.08;
      ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ff4b2b';
      ctx.beginPath();
      ctx.ellipse(0, -6, 14, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd53d';
      ctx.beginPath();
      ctx.ellipse(0, -6, 9, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, -6, 5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (it.kind === 'star') {
      ctx.rotate(Math.sin(t * 8) * 0.18);
      ctx.fillStyle = `hsl(${(t * 220) % 360}, 95%, 64%)`;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 16 : 7;
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#181b28';
      ctx.fillRect(-4, -3, 2.5, 6);
      ctx.fillRect(2, -3, 2.5, 6);
    }
    ctx.restore();
  }

  _drawEnemy(ctx, e, t) {
    const cx = e.x + e.w / 2;
    const cy = e.y + e.h / 2;
    ctx.save();
    ctx.translate(cx, cy);

    if (e.type === 'goomba') {
      if (e.squashed > 0) ctx.scale(1.25, 0.35);
      const waddle = Math.sin(t * 10 + e.id) * 3;
      // Feet
      ctx.fillStyle = '#2d1c14';
      ctx.beginPath();
      ctx.ellipse(-7, 13 + waddle * 0.4, 6, 4, 0, 0, Math.PI * 2);
      ctx.ellipse(7, 13 - waddle * 0.4, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      // Mushroom brown dome body
      ctx.fillStyle = '#b55b2c';
      ctx.beginPath();
      ctx.moveTo(-15, 7);
      ctx.quadraticCurveTo(-16, -15, 0, -16);
      ctx.quadraticCurveTo(16, -15, 15, 7);
      ctx.closePath();
      ctx.fill();
      // Cream lower stem
      ctx.fillStyle = '#f5d4aa';
      ctx.fillRect(-8, 6, 16, 7);
      // Angry brows & eyes
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-8, -5, 5, 7);
      ctx.fillRect(3, -5, 5, 7);
      ctx.fillStyle = '#141418';
      ctx.fillRect(-6, -3, 3, 5);
      ctx.fillRect(4, -3, 3, 5);
      ctx.strokeStyle = '#2d1408';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-10, -8);
      ctx.lineTo(-2, -4);
      ctx.moveTo(10, -8);
      ctx.lineTo(2, -4);
      ctx.stroke();
    } else if (e.type === 'koopa' || e.type === 'paratroopa' || e.type === 'buzzy') {
      const inShell = e.state === 'shell_idle' || e.state === 'shell_slide';
      const shellColor = e.type === 'buzzy' ? '#2c5ee8' : e.type === 'paratroopa' ? '#ff3b5c' : '#24cc5c';
      if (e.dir > 0) ctx.scale(-1, 1);

      // Wings for Paratroopa
      if (e.type === 'paratroopa') {
        const flap = Math.sin(t * 14) * 8;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(8, -10 + flap * 0.5, 12, 6, -0.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glossy Shell
      ctx.fillStyle = shellColor;
      ctx.beginPath();
      ctx.ellipse(inShell ? 0 : 2, inShell ? 2 : 3, 15, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (!inShell && e.type === 'buzzy') {
        // Armored Buzzy Beetle eyes & little golden feet
        ctx.fillStyle = '#ffe566';
        ctx.fillRect(-12, 2, 4, 4);
        ctx.fillRect(-6, 2, 4, 4);
        ctx.fillStyle = '#ff982b';
        ctx.beginPath();
        ctx.ellipse(-6, 14, 5, 3, 0, 0, Math.PI * 2);
        ctx.ellipse(6, 14, 5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (!inShell && e.type !== 'buzzy') {
        // Koopa head
        ctx.fillStyle = '#ffe066';
        ctx.beginPath();
        ctx.arc(-10, -11, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#141418';
        ctx.fillRect(-14, -14, 3, 5);
        // Shoes
        ctx.fillStyle = '#ff982b';
        ctx.beginPath();
        ctx.ellipse(-6, 18, 6, 4, 0, 0, Math.PI * 2);
        ctx.ellipse(6, 18, 6, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.type === 'piranha') {
      // Green stalk
      ctx.fillStyle = '#1eb852';
      ctx.fillRect(-5, 0, 10, 24);
      // Chomping spotted red head
      const chomp = 0.25 + 0.25 * Math.abs(Math.sin(t * 8));
      ctx.fillStyle = '#ff2e4c';
      ctx.beginPath();
      ctx.arc(0, -6, 16, chomp, Math.PI * 2 - chomp);
      ctx.lineTo(0, -6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-6, -12, 3.2, 0, Math.PI * 2);
      ctx.arc(5, -14, 2.8, 0, Math.PI * 2);
      ctx.arc(-8, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'cheep') {
      if (e.dir > 0) ctx.scale(-1, 1);
      ctx.fillStyle = '#ff5733';
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffd53d';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(24, -9);
      ctx.lineTo(24, 9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-6, -3, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111';
      ctx.fillRect(-8, -4, 2.5, 3.5);
    } else if (e.type === 'bullet') {
      if (e.dir > 0) ctx.scale(-1, 1);
      ctx.fillStyle = '#1f2433';
      ctx.beginPath();
      ctx.roundRect(-16, -13, 32, 26, [13, 4, 4, 13]);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(-10, -9, 18, 4);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-6, -2, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff3b4e';
      ctx.fillRect(-8, -3, 3, 3);
    } else if (e.type === 'thwomp') {
      ctx.fillStyle = '#6c768f';
      ctx.beginPath();
      ctx.roundRect(-24, -29, 48, 58, 8);
      ctx.fill();
      ctx.strokeStyle = '#c4d0e8';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Angry glowing eyes & gritted teeth
      ctx.fillStyle = e.state === 'slam' ? '#ff3b4e' : '#ffe066';
      ctx.fillRect(-14, -10, 9, 8);
      ctx.fillRect(5, -10, 9, 8);
      ctx.fillStyle = '#dce6f5';
      ctx.fillRect(-12, 8, 24, 9);
      ctx.fillStyle = '#262d3d';
      for (let x = -8; x <= 8; x += 6) ctx.fillRect(x, 8, 2, 9);
    } else if (e.type === 'bowser') {
      if (e.dir > 0) ctx.scale(-1, 1);
      const isFlash = e.hitFlash > 0 && Math.floor(t * 25) % 2 === 0;
      // Spiked emerald magma shell
      ctx.fillStyle = '#1b9e4b';
      ctx.beginPath();
      ctx.ellipse(10, 4, 24, 28, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffe566';
      ctx.lineWidth = 3;
      ctx.stroke();
      // White shell spikes
      ctx.fillStyle = '#fff5df';
      for (const [sx, sy] of [[24, -14], [32, 0], [28, 16]]) {
        ctx.beginPath();
        ctx.moveTo(sx - 6, sy - 6);
        ctx.lineTo(sx + 10, sy);
        ctx.lineTo(sx - 6, sy + 6);
        ctx.closePath();
        ctx.fill();
      }
      // Muscular golden torso & snout
      ctx.fillStyle = '#f5b83d';
      ctx.beginPath();
      ctx.ellipse(-6, 8, 20, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      // Fiery red mane & horns
      ctx.fillStyle = '#ff3624';
      ctx.beginPath();
      ctx.arc(-8, -22, 16, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#fff3d1';
      ctx.beginPath();
      ctx.moveTo(-12, -32);
      ctx.lineTo(-20, -46);
      ctx.lineTo(-4, -36);
      ctx.closePath();
      ctx.fill();
      // Fierce eyes & snout
      ctx.fillStyle = '#3ab852';
      ctx.beginPath();
      ctx.roundRect(-30, -24, 26, 20, 8);
      ctx.fill();
      ctx.fillStyle = '#ff2626';
      ctx.fillRect(-20, -20, 6, 6);
      if (isFlash) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(10, 4, 25, 29, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(-6, 8, 21, 27, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(-30, -24, 26, 20, 8);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-8, -22, 16, Math.PI, 0);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  _drawPlayer(ctx, p, t) {
    if (p.invuln > 0 && !p.dead && Math.floor(t * 20) % 2 === 0) return;
    const cx = p.x + p.w / 2;
    const bottomY = p.y + p.h;
    const isBig = p.power !== 'small';
    const isFire = p.power === 'fire';
    const isStar = p.starTimer > 0;

    ctx.save();
    ctx.translate(cx, bottomY);
    if (p.facing < 0) ctx.scale(-1, 1);
    if (p.crouching) ctx.scale(1.12, 0.72);

    const starHue = (t * 420) % 360;
    const capColor = isStar ? `hsl(${starHue}, 95%, 56%)` : isFire ? '#ffffff' : '#ff293e';
    const shirtColor = isStar ? `hsl(${(starHue + 120) % 360}, 95%, 58%)` : isFire ? '#ffffff' : '#ff293e';
    const overallColor = isStar ? `hsl(${(starHue + 220) % 360}, 95%, 54%)` : isFire ? '#ff293e' : '#1f6bff';
    const scaleY = isBig ? 1.28 : 0.88;
    const scaleX = isBig ? 1.06 : 0.94;
    ctx.scale(scaleX, scaleY);

    const swing = p.onGround ? Math.sin(p.animFrame * 1.4) * 7 : 6;

    // Star rainbow aura glow
    if (isStar) {
      const aura = ctx.createRadialGradient(0, -22, 4, 0, -22, 32);
      aura.addColorStop(0, `hsla(${starHue}, 100%, 70%, 0.55)`);
      aura.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -22, 32, 0, Math.PI * 2);
      ctx.fill();
    }

    // Boots
    ctx.fillStyle = '#6e3818';
    ctx.beginPath();
    ctx.ellipse(-6 - swing * 0.6, -4, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.ellipse(6 + swing * 0.6, -4, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Torso shirt & overalls
    ctx.fillStyle = shirtColor;
    ctx.beginPath();
    ctx.roundRect(-11, -24, 22, 18, 6);
    ctx.fill();
    ctx.fillStyle = overallColor;
    ctx.beginPath();
    ctx.roundRect(-9, -20, 18, 16, 4);
    ctx.fill();
    // Gold overall buttons
    ctx.fillStyle = '#ffd53d';
    ctx.beginPath();
    ctx.arc(-4, -15, 2, 0, Math.PI * 2);
    ctx.arc(4, -15, 2, 0, Math.PI * 2);
    ctx.fill();

    // Animated white-gloved arm (fist raised during jump!)
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    if (!p.onGround) {
      ctx.arc(10, -34, 5, 0, Math.PI * 2);
    } else {
      ctx.arc(9 + swing * 0.4, -14, 4.8, 0, Math.PI * 2);
    }
    ctx.fill();

    // Head
    ctx.fillStyle = '#ffd5ad';
    ctx.beginPath();
    ctx.arc(0, -30, 10.5, 0, Math.PI * 2);
    ctx.fill();
    // Nose & mustache
    ctx.fillStyle = '#ffbe8a';
    ctx.beginPath();
    ctx.arc(9, -29, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d200e';
    ctx.fillRect(2, -26, 9, 3.2);
    // Eye
    ctx.fillStyle = '#121826';
    ctx.fillRect(3, -34, 3, 5);

    // Iconic Cap & Brim
    ctx.fillStyle = capColor;
    ctx.beginPath();
    ctx.arc(0, -34, 11.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-10, -36, 24, 4.5);
    // White cap emblem circle
    ctx.fillStyle = isFire ? '#ff293e' : '#ffffff';
    ctx.beginPath();
    ctx.arc(4, -39, 3.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawFireball(ctx, fb, t, isBoss) {
    const cx = fb.x + fb.w / 2;
    const cy = fb.y + fb.h / 2;
    const r = isBoss ? 13 : 8.5;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 1.45);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.42, isBoss ? '#ff6b2b' : '#ffe066');
    g.addColorStop(0.85, isBoss ? '#d91818' : '#ff4d24');
    g.addColorStop(1, 'rgba(255, 50, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * (1.2 + Math.sin(t * 28) * 0.14), 0, Math.PI * 2);
    ctx.fill();
  }

  _drawBossBar(ctx, boss) {
    const bw = 240;
    const bh = 14;
    const bx = (this.viewW - bw) / 2;
    const by = this.viewH - 36;
    ctx.save();
    ctx.fillStyle = 'rgba(12, 8, 18, 0.84)';
    ctx.beginPath();
    ctx.roundRect(bx - 6, by - 22, bw + 12, bh + 28, 10);
    ctx.fill();
    ctx.fillStyle = '#ff9c66';
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KING MAGMA BOWSER', this.viewW / 2, by - 7);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 7);
    ctx.fill();
    const frac = Math.max(0, boss.hp / Math.max(1, boss.maxHp));
    ctx.fillStyle = '#ff4126';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw * frac, bh, 7);
    ctx.fill();
    ctx.restore();
  }
}
