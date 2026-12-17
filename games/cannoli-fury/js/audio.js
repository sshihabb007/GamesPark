// Cannoli Fury 2 — Procedural Web Audio SFX & 1940s Jazz-Noir Bass Pulse

export class NoirAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.muted = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmMode = 'normal'; // 'normal' | 'boss'
    this.lastShellAt = 0;
  }

  ensureContext() {
    if (this.ctx) return this.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.42;
      this.master.connect(this.ctx.destination);
      this.noiseBuf = this.buildNoiseBuffer(this.ctx);
      return this.ctx;
    } catch {
      return null;
    }
  }

  buildNoiseBuffer(ctx) {
    const len = Math.floor(ctx.sampleRate * 1.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  unlock() {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  isMuted() {
    return this.muted;
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.015);
    }
  }

  startBgm(mode = 'normal') {
    this.bgmMode = mode;
    if (this.bgmTimer) return;
    this.bgmStep = 0;
    const tempoMs = mode === 'boss' ? 210 : 255;
    this.bgmTimer = window.setInterval(() => this.tickNoirGroove(), tempoMs);
  }

  setBgmMode(mode) {
    if (this.bgmMode === mode) return;
    const running = Boolean(this.bgmTimer);
    this.stopBgm();
    if (running) this.startBgm(mode);
    else this.bgmMode = mode;
  }

  stopBgm() {
    if (this.bgmTimer) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  tickNoirGroove() {
    if (this.muted) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    // 1940s C-minor walking upright bass pattern (Hz)
    const walkNormal = [65.41, 0, 77.78, 87.31, 92.50, 0, 98.00, 77.78, 65.41, 0, 87.31, 98.00, 116.54, 0, 98.00, 73.42];
    const walkBoss = [65.41, 65.41, 77.78, 92.50, 98.00, 0, 116.54, 98.00, 87.31, 87.31, 77.78, 73.42, 65.41, 77.78, 92.50, 98.00];
    const seq = this.bgmMode === 'boss' ? walkBoss : walkNormal;
    const freq = seq[this.bgmStep % seq.length];

    if (freq > 0) {
      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.985, now + 0.19);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(this.bgmMode === 'boss' ? 380 : 290, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      osc.connect(filt);
      filt.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.23);
    }

    // Swing brushed ride cymbal tick
    if (this.bgmStep % 2 === 0 || this.bgmStep % 4 === 3) {
      this.playNoiseBurst(now, 0.032, 6200, 'highpass', this.bgmStep % 4 === 0 ? 0.045 : 0.025);
    }

    this.bgmStep = (this.bgmStep + 1) % 16;
  }

  playNoiseBurst(time, duration, freq, filterType, volume) {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = filterType;
    filt.frequency.setValueAtTime(freq, time);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + duration);
    src.connect(filt);
    filt.connect(gain);
    gain.connect(this.master);
    src.start(time);
    src.stop(time + duration + 0.01);
  }

  playTone(time, startHz, endHz, duration, type, volume) {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startHz, time);
    if (endHz !== startHz) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endHz), time + duration);
    }
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(time);
    osc.stop(time + duration + 0.015);
  }

  playEvent(ev) {
    if (this.muted || !ev) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    switch (ev.kind) {
      case 'tommy': {
        this.playNoiseBurst(now, 0.065, 1650 + Math.random() * 450, 'bandpass', 0.34);
        this.playTone(now, 230 + Math.random() * 30, 72, 0.055, 'sawtooth', 0.22);
        break;
      }
      case 'enemy_shot': {
        this.playNoiseBurst(now, 0.055, 1250, 'bandpass', 0.18);
        this.playTone(now, 185, 68, 0.05, 'square', 0.11);
        break;
      }
      case 'shotgun': {
        this.playNoiseBurst(now, 0.24, 680, 'lowpass', 0.62);
        this.playNoiseBurst(now, 0.14, 2100, 'bandpass', 0.36);
        this.playTone(now, 155, 36, 0.2, 'triangle', 0.48);
        // Pump-action metallic rack click-clack
        this.playNoiseBurst(now + 0.15, 0.03, 2800, 'bandpass', 0.16);
        this.playTone(now + 0.16, 840, 520, 0.04, 'square', 0.08);
        this.playNoiseBurst(now + 0.23, 0.035, 3400, 'bandpass', 0.18);
        break;
      }
      case 'shell': {
        if (now - this.lastShellAt < 0.045) break;
        this.lastShellAt = now;
        const base = 3600 + Math.random() * 1400;
        this.playTone(now, base, base * 0.88, 0.045, 'sine', 0.075);
        this.playTone(now + 0.02, base * 1.18, base * 1.02, 0.032, 'triangle', 0.045);
        break;
      }
      case 'grenade_throw': {
        this.playTone(now, 290, 520, 0.085, 'sine', 0.12);
        this.playNoiseBurst(now, 0.09, 2600, 'highpass', 0.08);
        break;
      }
      case 'explosion': {
        this.playTone(now, 118, 24, 0.44, 'triangle', 0.68);
        this.playTone(now, 88, 22, 0.36, 'sawtooth', 0.34);
        this.playNoiseBurst(now, 0.48, 520, 'lowpass', 0.66);
        this.playNoiseBurst(now + 0.03, 0.28, 1600, 'bandpass', 0.28);
        break;
      }
      case 'reload': {
        this.playNoiseBurst(now, 0.03, 2600, 'bandpass', 0.16);
        this.playTone(now, 640, 480, 0.045, 'square', 0.09);
        this.playTone(now + 0.11, 920, 1180, 0.05, 'triangle', 0.11);
        break;
      }
      case 'hit': {
        this.playTone(now, 165, 64, 0.06, 'triangle', 0.24);
        this.playNoiseBurst(now, 0.04, 1400, 'bandpass', 0.16);
        break;
      }
      case 'enemy_ko': {
        this.playTone(now, 240, 62, 0.14, 'sawtooth', 0.22);
        this.playNoiseBurst(now, 0.08, 1100, 'bandpass', 0.22);
        break;
      }
      case 'player_hit': {
        this.playTone(now, 150, 52, 0.18, 'sawtooth', 0.32);
        this.playNoiseBurst(now, 0.11, 700, 'lowpass', 0.26);
        break;
      }
      case 'jump': {
        this.playTone(now, 190, 420, 0.09, 'triangle', 0.12);
        break;
      }
      case 'dash': {
        this.playNoiseBurst(now, 0.13, 950, 'bandpass', 0.22);
        this.playTone(now, 280, 110, 0.11, 'sine', 0.12);
        break;
      }
      case 'switch': {
        this.playTone(now, 740, 980, 0.04, 'square', 0.09);
        break;
      }
      case 'pickup': {
        this.playTone(now, 523.25, 523.25, 0.09, 'triangle', 0.18);
        this.playTone(now + 0.07, 659.25, 659.25, 0.1, 'triangle', 0.18);
        this.playTone(now + 0.14, 783.99, 783.99, 0.16, 'triangle', 0.2);
        break;
      }
      case 'boss_intro': {
        this.playTone(now, 130.8, 123.5, 0.35, 'sawtooth', 0.24);
        this.playTone(now + 0.22, 155.5, 146.8, 0.42, 'sawtooth', 0.26);
        break;
      }
      case 'stage_clear': {
        [261.63, 311.13, 392.0, 523.25].forEach((hz, i) => {
          this.playTone(now + i * 0.09, hz, hz, 0.22, 'triangle', 0.2);
        });
        break;
      }
      case 'game_over': {
        [233.08, 207.65, 185.0, 130.81].forEach((hz, i) => {
          this.playTone(now + i * 0.13, hz, hz * 0.96, 0.26, 'sawtooth', 0.2);
        });
        break;
      }
      default:
        break;
    }
  }
}
