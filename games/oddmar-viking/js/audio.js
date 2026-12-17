// Oddmar: Viking Forest — Procedural Nordic Web Audio SFX & Folk Harp Synth

export class VikingAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.unlocked = false;
    this.lastRumbleAt = 0;
    this.ambientTimer = null;
    this.ambientStep = 0;
    this.ambientPlaying = false;
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  unlock() {
    this.unlocked = true;
    this._ensureCtx();
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    if (this.muted) {
      this.stopAmbient();
    }
  }

  isMuted() {
    return this.muted;
  }

  _tone(freqStart, freqEnd, duration, type = 'sine', gainPeak = 0.14, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, freqStart), now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.015, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noise(duration, filterFreq = 1200, filterType = 'bandpass', gainPeak = 0.12, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const sampleCount = Math.max(256, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, ctx.currentTime + delay);
    filter.Q.setValueAtTime(1.1, ctx.currentTime + delay);

    const gain = ctx.createGain();
    const now = ctx.currentTime + delay;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playJump() {
    this._tone(185, 420, 0.14, 'triangle', 0.11);
    this._tone(270, 520, 0.11, 'sine', 0.06, 0.02);
  }

  playMushroomBoing(superBounce = false) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const base = superBounce ? 145 : 165;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(superBounce ? 580 : 450, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(superBounce ? 310 : 250, now + 0.24);
    osc.frequency.exponentialRampToValueAtTime(superBounce ? 490 : 340, now + 0.34);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(superBounce ? 0.2 : 0.15, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (superBounce ? 0.44 : 0.32));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.48);

    // Elastic harmonic overtone
    this._tone(superBounce ? 440 : 330, superBounce ? 880 : 590, 0.22, 'triangle', 0.08, 0.02);

    if (superBounce) {
      // Golden Valhalla resonance chord + heavy slam thump
      this._tone(110, 42, 0.28, 'sine', 0.24);
      this._tone(293.66, 293.66, 0.55, 'triangle', 0.1, 0.03); // D4
      this._tone(440.0, 440.0, 0.55, 'sine', 0.09, 0.06);      // A4
      this._tone(587.33, 587.33, 0.65, 'sine', 0.09, 0.1);     // D5
      this._tone(880.0, 910.0, 0.45, 'sine', 0.05, 0.14);      // Shimmer
    }
  }

  playShieldSlamStart() {
    this._tone(360, 140, 0.12, 'sawtooth', 0.06);
    this._noise(0.11, 900, 'bandpass', 0.07);
  }

  playShieldSlamImpact(onMushroom = false) {
    if (onMushroom) {
      this.playMushroomBoing(true);
      return;
    }
    // Heavy oak-and-iron shield slam boom with Nordic resonance
    this._tone(128, 36, 0.32, 'sine', 0.26);
    this._tone(210, 72, 0.22, 'triangle', 0.14);
    this._noise(0.18, 420, 'lowpass', 0.18);
    // Iron boss metallic ring
    this._tone(587.33, 560, 0.26, 'sine', 0.06, 0.015);
    this._tone(880, 845, 0.18, 'triangle', 0.04, 0.02);
  }

  playAxeSlash() {
    this._noise(0.14, 1750, 'bandpass', 0.14);
    this._tone(1320, 460, 0.11, 'sawtooth', 0.07);
    this._tone(260, 150, 0.09, 'triangle', 0.08, 0.02);
  }

  playRunePickup(combo = 1) {
    const scale = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66]; // D major pentatonic
    const note = scale[Math.min(scale.length - 1, Math.max(0, (combo - 1) % scale.length))];
    this._tone(note, note * 1.01, 0.24, 'sine', 0.12);
    this._tone(note * 1.5, note * 1.5, 0.28, 'triangle', 0.06, 0.035);
  }

  playHeartBerry() {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, idx) => {
      this._tone(n, n, 0.26, 'triangle', 0.09, idx * 0.055);
    });
  }

  playCrateBreak() {
    this._noise(0.18, 680, 'bandpass', 0.18);
    this._tone(160, 62, 0.16, 'square', 0.09);
    this._tone(310, 140, 0.11, 'triangle', 0.08, 0.03);
  }

  playLogSplit() {
    this._noise(0.16, 1100, 'bandpass', 0.16);
    this._tone(230, 88, 0.17, 'triangle', 0.13);
    this._tone(480, 720, 0.12, 'sine', 0.07, 0.04);
  }

  playEnemyHit() {
    this._tone(260, 95, 0.16, 'sawtooth', 0.1);
    this._noise(0.1, 900, 'bandpass', 0.1);
  }

  playBossHit() {
    this._tone(150, 52, 0.3, 'sawtooth', 0.14);
    this._tone(320, 120, 0.24, 'triangle', 0.12, 0.03);
    this._noise(0.18, 520, 'lowpass', 0.15);
  }

  playRollingLogRumble() {
    const now = performance.now();
    if (now - this.lastRumbleAt < 420) return;
    this.lastRumbleAt = now;
    this._tone(74, 54, 0.18, 'triangle', 0.06);
    this._noise(0.15, 220, 'lowpass', 0.05);
  }

  playSplash() {
    this._noise(0.32, 950, 'bandpass', 0.19);
    this._noise(0.24, 2100, 'highpass', 0.09, 0.04);
    this._tone(220, 75, 0.22, 'sine', 0.12);
  }

  playHurt() {
    this._tone(220, 85, 0.24, 'sawtooth', 0.14);
    this._tone(145, 70, 0.26, 'square', 0.08, 0.03);
    this._noise(0.14, 650, 'lowpass', 0.12);
  }

  playCheckpoint() {
    const notes = [293.66, 440, 587.33, 739.99];
    notes.forEach((n, idx) => {
      this._tone(n, n, 0.38, 'triangle', 0.09, idx * 0.075);
    });
  }

  playStageClear() {
    // Nordic folk harp arpeggio + brass Viking horn fifth
    const harp = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0];
    harp.forEach((n, idx) => {
      this._tone(n, n, 0.42, 'triangle', 0.095, idx * 0.08);
    });
    this._tone(146.83, 146.83, 0.9, 'sawtooth', 0.065, 0.12);
    this._tone(220.0, 220.0, 0.9, 'sawtooth', 0.055, 0.24);
  }

  playVictory() {
    const fanfare = [
      { f: 293.66, t: 0.0, d: 0.24 },
      { f: 440.0, t: 0.16, d: 0.24 },
      { f: 587.33, t: 0.32, d: 0.26 },
      { f: 739.99, t: 0.48, d: 0.26 },
      { f: 880.0, t: 0.64, d: 0.68 },
      { f: 1174.66, t: 0.82, d: 0.8 },
    ];
    for (const note of fanfare) {
      this._tone(note.f, note.f, note.d, 'triangle', 0.11, note.t);
      this._tone(note.f * 0.5, note.f * 0.5, note.d, 'sine', 0.07, note.t);
    }
  }

  playDefeat() {
    const notes = [293.66, 261.63, 220.0, 174.61];
    notes.forEach((n, idx) => {
      this._tone(n, n * 0.98, 0.38, 'triangle', 0.09, idx * 0.16);
    });
  }

  startAmbient() {
    if (this.muted || this.ambientPlaying) return;
    this.ambientPlaying = true;
    const motif = [293.66, 369.99, 440.0, 587.33, 440.0, 329.63, 392.0, 440.0];
    this.ambientTimer = window.setInterval(() => {
      if (this.muted || !this.ambientPlaying || !this.unlocked) return;
      const n = motif[this.ambientStep % motif.length];
      this.ambientStep++;
      // Subtle plucked Nordic folk harp
      this._tone(n, n, 0.62, 'triangle', 0.022);
      if (this.ambientStep % 4 === 0) {
        this._tone(n * 0.5, n * 0.5, 0.95, 'sine', 0.018);
      }
    }, 680);
  }

  stopAmbient() {
    this.ambientPlaying = false;
    if (this.ambientTimer !== null) {
      window.clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
  }
}
