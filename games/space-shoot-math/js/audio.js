// Procedural Web Audio API sound designer for SpaceShootMath.
// Zero external audio assets: instant response, crisp mix, automatic gesture unlock.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noiseBuffer = null;
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.42;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this._createNoiseBuffer(0.6);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.02);
    }
  }

  isMuted() {
    return this.muted;
  }

  _createNoiseBuffer(seconds) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  _ready() {
    if (this.muted) return false;
    this.unlock();
    return Boolean(this.ctx && this.master && this.ctx.state === 'running');
  }

  playKey() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.032);
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.04);
  }

  playMiss() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, t);
    osc.frequency.linearRampToValueAtTime(110, t + 0.14);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  playLaser(combo = 1) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const pitchBoost = 1 + Math.min(7, combo - 1) * 0.065;

    // Cyan plasma sweep
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1320 * pitchBoost, t);
    osc.frequency.exponentialRampToValueAtTime(240 * pitchBoost, t + 0.14);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600 * pitchBoost, t);
    filter.Q.value = 2.2;

    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

    osc.connect(filter).connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.16);

    // Crisp harmonic lock chime scaling with combo
    const chime = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    chime.type = 'sine';
    const notes = [523.25, 587.33, 659.25, 783.99, 880, 987.77, 1046.5, 1174.66];
    const freq = notes[Math.min(notes.length - 1, Math.max(0, combo - 1))];
    chime.frequency.setValueAtTime(freq, t + 0.02);
    chime.frequency.exponentialRampToValueAtTime(freq * 1.25, t + 0.16);
    cg.gain.setValueAtTime(0.14, t + 0.02);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    chime.connect(cg).connect(this.master);
    chime.start(t + 0.02);
    chime.stop(t + 0.23);
  }

  playExplode(isGolden = false) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;

    // Deep sub punch
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(isGolden ? 165 : 130, t);
    sub.frequency.exponentialRampToValueAtTime(36, t + 0.28);
    sg.gain.setValueAtTime(0.38, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
    sub.connect(sg).connect(this.master);
    sub.start(t);
    sub.stop(t + 0.31);

    // Filtered rock shatter noise
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(isGolden ? 2800 : 1900, t);
      lp.frequency.exponentialRampToValueAtTime(220, t + 0.32);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.28, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      src.connect(lp).connect(ng).connect(this.master);
      src.start(t);
      src.stop(t + 0.35);
    }

    // Golden bonus shimmer chord
    if (isGolden) {
      [783.99, 987.77, 1318.5].forEach((f, idx) => {
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        const st = t + idx * 0.045;
        o.frequency.setValueAtTime(f, st);
        g.gain.setValueAtTime(0.13, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.32);
        o.connect(g).connect(this.master);
        o.start(st);
        o.stop(st + 0.34);
      });
    }
  }

  playImpact() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(115, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.38);
    g.gain.setValueAtTime(0.36, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, t);
    osc.connect(lp).connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.43);
  }

  playWaveClear() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      const st = t + i * 0.075;
      o.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.16, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.35);
      o.connect(g).connect(this.master);
      o.start(st);
      o.stop(st + 0.36);
    });
  }

  playVictory() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      const st = t + i * 0.085;
      o.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.18, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.55);
      o.connect(g).connect(this.master);
      o.start(st);
      o.stop(st + 0.58);
    });
  }

  playDefeat() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [329.63, 293.66, 246.94, 196.0].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 600;
      const st = t + i * 0.12;
      o.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.15, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.42);
      o.connect(lp).connect(g).connect(this.master);
      o.start(st);
      o.stop(st + 0.45);
    });
  }
}
