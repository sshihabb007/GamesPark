// Procedural Japanese Flute, Katana Dash-Slash & Shuriken Audio for Ninja Arashi

export class ShinobiAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = !!muted;
  }

  _tone(f0, f1, dur, type = 'triangle', vol = 0.12, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  _noise(dur, freq, type, vol) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(ctx.destination);
    src.start(t);
  }

  playJump(doubleJump = false) {
    this._tone(doubleJump ? 320 : 210, doubleJump ? 640 : 410, 0.1, 'sine', 0.1);
  }

  playShuriken() {
    this._tone(1280, 740, 0.08, 'triangle', 0.1);
    this._noise(0.07, 2600, 'highpass', 0.08);
  }

  playDashSlash() {
    this._noise(0.18, 1900, 'bandpass', 0.22);
    this._tone(960, 220, 0.18, 'sawtooth', 0.16);
    this._tone(1620, 620, 0.12, 'triangle', 0.1, 0.02);
  }

  playSlice() {
    this._noise(0.11, 1400, 'bandpass', 0.16);
    this._tone(260, 72, 0.12, 'sawtooth', 0.15);
  }

  playCrate() {
    this._noise(0.14, 520, 'bandpass', 0.16);
  }

  playShrine() {
    [440, 587.33, 659.25, 880].forEach((n, i) => this._tone(n, n * 1.01, 0.26, 'sine', 0.11, i * 0.07));
  }

  playScroll() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => this._tone(n, n, 0.2, 'triangle', 0.1, i * 0.06));
  }

  playDie() {
    this._tone(210, 55, 0.28, 'sawtooth', 0.2);
    this._noise(0.22, 600, 'lowpass', 0.16);
  }

  playStageClear() {
    [392, 440, 587.33, 783.99, 880].forEach((n, i) => this._tone(n, n, 0.28, 'triangle', 0.12, i * 0.09));
  }
}
