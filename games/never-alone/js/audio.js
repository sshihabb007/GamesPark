// Never Alone: Spirit Fox — Procedural Web Audio Arctic Soundscape & SFX
// Zero external audio dependencies; safe under suspended/blocked AudioContext.

export class ArcticAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.windSource = null;
    this.windFilter = null;
    this.windGain = null;
    this.muted = false;
    this.stepAlt = 0;
  }

  isMuted() {
    return this.muted;
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    try {
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
      }
    } catch {
      // ignore audio state errors
    }
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  _ensureContext() {
    if (this.ctx) return this.ctx;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.72;
      master.connect(ctx.destination);

      // Build 2.4s sculpted pink-ish wind noise buffer
      const length = Math.floor(ctx.sampleRate * 2.4);
      const buf = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.14) * 1.4));
      }

      this.ctx = ctx;
      this.master = master;
      this.noiseBuffer = buf;
      this._startWindBed();
      return ctx;
    } catch {
      return null;
    }
  }

  _startWindBed() {
    if (!this.ctx || !this.noiseBuffer || this.windSource) return;
    try {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 280;
      filter.Q.value = 1.9;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.014;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start();

      this.windSource = src;
      this.windFilter = filter;
      this.windGain = gain;
    } catch {
      // ignore wind bed startup errors
    }
  }

  unlock() {
    try {
      const ctx = this._ensureContext();
      if (!ctx) return;
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        const p = ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch {
      // Never throw if AudioContext cannot start
    }
  }

  _canPlay() {
    if (this.muted) return false;
    const ctx = this._ensureContext();
    return Boolean(ctx && ctx.state === 'running');
  }

  updateWind(intensity = 0, dir = -1, isActiveGame = true) {
    if (!this.ctx || !this.windFilter || !this.windGain) return;
    try {
      const now = this.ctx.currentTime;
      const clamped = Math.max(0, Math.min(1, intensity));
      const targetGain = !isActiveGame || this.muted ? 0.008 : 0.015 + clamped * 0.16;
      const baseFreq = dir > 0 ? 360 : 250;
      const targetFreq = baseFreq + clamped * 560 + Math.sin(now * 2.1) * 45 * clamped;
      const targetQ = 1.6 + clamped * 2.8;
      this.windGain.gain.setTargetAtTime(targetGain, now, 0.14);
      this.windFilter.frequency.setTargetAtTime(Math.max(120, targetFreq), now, 0.14);
      this.windFilter.Q.setTargetAtTime(targetQ, now, 0.14);
    } catch {
      // ignore
    }
  }

  _tone(freq, endFreq, dur, type, vol, delay = 0) {
    if (!this._canPlay()) return;
    try {
      const t = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
      }
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + Math.min(0.018, dur * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // ignore
    }
  }

  _noiseBurst(dur, filterType, freq, endFreq, Q, vol, delay = 0) {
    if (!this._canPlay() || !this.noiseBuffer) return;
    try {
      const t = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(freq, t);
      if (endFreq !== freq) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + dur);
      }
      filter.Q.value = Q;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + Math.min(0.015, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      const offset = Math.random() * 1.4;
      src.start(t, offset, dur + 0.03);
    } catch {
      // ignore
    }
  }

  playStep() {
    this.stepAlt = 1 - this.stepAlt;
    const base = this.stepAlt ? 920 : 780;
    this._noiseBurst(0.055, 'bandpass', base, base * 0.65, 2.2, 0.055);
  }

  playJump(mode = 'normal') {
    // Snow push-off + light airy sweep
    this._noiseBurst(0.09, 'bandpass', 620, 1450, 1.5, 0.09);
    if (mode === 'tailwind') {
      this._tone(340, 760, 0.24, 'sine', 0.11);
      this._tone(510, 1020, 0.26, 'triangle', 0.06, 0.03);
      this._noiseBurst(0.28, 'bandpass', 520, 1600, 2.6, 0.12);
    } else if (mode === 'spirit') {
      this._tone(392, 698, 0.18, 'triangle', 0.085);
      this._tone(784, 1175, 0.2, 'sine', 0.05, 0.03);
    } else {
      this._tone(210, 420, 0.14, 'triangle', 0.075);
    }
  }

  playLand(hard = false) {
    this._noiseBurst(hard ? 0.13 : 0.08, 'lowpass', hard ? 540 : 420, 140, 0.9, hard ? 0.14 : 0.08);
    this._tone(hard ? 115 : 135, 58, hard ? 0.13 : 0.08, 'sine', hard ? 0.11 : 0.06);
  }

  playBrace() {
    this._noiseBurst(0.11, 'lowpass', 480, 190, 1.1, 0.1);
    this._tone(160, 96, 0.11, 'triangle', 0.06);
  }

  playFoxSend(awakenedCount = 0) {
    // Expressive Arctic Fox yip
    this._tone(680, 1120, 0.08, 'triangle', 0.11, 0);
    this._tone(1120, 880, 0.07, 'sine', 0.08, 0.07);
    // Crystalline Spirit Platform chime arpeggio
    const notes = awakenedCount > 0 ? [587.3, 739.99, 880, 1174.66] : [587.3, 880];
    notes.forEach((n, idx) => {
      this._tone(n, n * 1.005, 0.42, 'sine', 0.075, 0.04 + idx * 0.055);
      this._tone(n * 2, n * 2, 0.25, 'triangle', 0.028, 0.05 + idx * 0.055);
    });
  }

  playFoxRecall() {
    this._tone(988, 659, 0.14, 'sine', 0.07, 0);
    this._tone(740, 587, 0.22, 'triangle', 0.055, 0.06);
  }

  playBolaWhirl() {
    this._noiseBurst(0.16, 'bandpass', 420, 1380, 2.8, 0.11, 0);
    this._tone(290, 520, 0.12, 'triangle', 0.055, 0);
    this._noiseBurst(0.11, 'bandpass', 950, 1720, 3.0, 0.07, 0.06);
  }

  playIceShatter() {
    // Multi-shard crystalline ice fracture & chime cascade
    this._noiseBurst(0.24, 'highpass', 1800, 4200, 1.2, 0.16, 0);
    this._noiseBurst(0.14, 'bandpass', 950, 340, 1.4, 0.12, 0);
    const shards = [1568, 2093, 1760, 2637, 2349];
    shards.forEach((f, idx) => {
      this._tone(f, f * 0.86, 0.16 + idx * 0.02, 'triangle', 0.052, idx * 0.028);
    });
  }

  playWispCollect(streak = 0) {
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
    const base = pentatonic[Math.min(pentatonic.length - 1, streak % pentatonic.length)];
    this._tone(base, base * 1.01, 0.36, 'sine', 0.095, 0);
    this._tone(base * 1.5, base * 1.51, 0.44, 'triangle', 0.055, 0.045);
    this._tone(base * 2, base * 2, 0.32, 'sine', 0.035, 0.09);
  }

  playCampfireLight() {
    this._noiseBurst(0.32, 'bandpass', 320, 980, 1.3, 0.13, 0);
    this._tone(293.66, 440, 0.32, 'triangle', 0.085, 0.02);
    this._tone(440, 587.33, 0.44, 'sine', 0.085, 0.08);
    this._tone(659.25, 659.25, 0.48, 'sine', 0.05, 0.14);
  }

  playBlizzardWarn(dir = -1) {
    const f0 = dir < 0 ? 310 : 420;
    const f1 = dir < 0 ? 590 : 760;
    this._noiseBurst(0.55, 'bandpass', f0, f1, 3.5, 0.13, 0);
    this._tone(f0 * 0.65, f1 * 0.55, 0.45, 'sine', 0.045, 0.02);
  }

  playHurt() {
    this._noiseBurst(0.22, 'lowpass', 720, 160, 1.2, 0.16, 0);
    this._tone(220, 92, 0.26, 'sawtooth', 0.09, 0);
    this._tone(165, 72, 0.28, 'triangle', 0.08, 0.04);
  }

  playChapterClear() {
    const chord = [293.66, 440, 587.33, 739.99, 880, 1174.66];
    chord.forEach((f, idx) => {
      this._tone(f, f * 1.004, 0.72, idx % 2 === 0 ? 'sine' : 'triangle', 0.07, idx * 0.075);
    });
  }

  playVictory() {
    const fanfare = [293.66, 369.99, 440, 587.33, 739.99, 880, 1174.66, 1479.98];
    fanfare.forEach((f, idx) => {
      this._tone(f, f * 1.005, 1.15, idx < 3 ? 'triangle' : 'sine', 0.075, idx * 0.09);
    });
  }
}
