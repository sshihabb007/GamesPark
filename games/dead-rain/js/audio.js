// Procedural Storm & Combat Web Audio Engine for Dead Rain 2: Storm Outbreak

export class StormAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rainNode = null;
    this.rainGain = null;
  }

  ensure() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this._startRainBed();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(this.muted ? 0 : 0.045, this.ctx.currentTime, 0.08);
    }
  }

  _startRainBed() {
    if (!this.ctx || this.rainNode) return;
    try {
      const dur = 2;
      const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.06 * white) / 1.06;
        data[i] = last * 1.9 + white * 0.15;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1150;
      filter.Q.value = 0.65;
      const gain = this.ctx.createGain();
      gain.gain.value = this.muted ? 0 : 0.045;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start();
      this.rainNode = src;
      this.rainGain = gain;
    } catch {
      // ignore audio init restrictions
    }
  }

  _noiseBurst(duration, filterFreq, type, volume, pitchDrop = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.4);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(filterFreq, t);
    if (pitchDrop) f.frequency.exponentialRampToValueAtTime(Math.max(80, filterFreq * 0.22), t + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(f);
    f.connect(g);
    g.connect(ctx.destination);
    src.start(t);
  }

  _tone(freqStart, freqEnd, duration, type, volume) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration);
  }

  playMelee(comboStep = 1) {
    const pitch = 290 + comboStep * 65;
    this._noiseBurst(0.11, pitch * 2.4, 'bandpass', 0.14, true);
    this._tone(pitch, pitch * 0.45, 0.09, 'triangle', 0.12);
  }

  playHit(heavy = false) {
    this._tone(heavy ? 130 : 185, 42, heavy ? 0.16 : 0.1, 'sawtooth', heavy ? 0.2 : 0.13);
    this._noiseBurst(0.08, 700, 'lowpass', heavy ? 0.18 : 0.11, true);
  }

  playShotgun() {
    this._noiseBurst(0.28, 950, 'lowpass', 0.3, true);
    this._tone(160, 38, 0.2, 'sawtooth', 0.22);
    setTimeout(() => this._tone(1850, 1200, 0.05, 'triangle', 0.045), 110);
  }

  playJumpKick() {
    this._tone(240, 520, 0.12, 'triangle', 0.12);
    this._noiseBurst(0.12, 1600, 'highpass', 0.09, false);
  }

  playJump() {
    this._tone(180, 390, 0.11, 'sine', 0.1);
  }

  playCoin() {
    this._tone(880, 1320, 0.1, 'sine', 0.1);
  }

  playPickup() {
    this._tone(440, 880, 0.14, 'triangle', 0.12);
    setTimeout(() => this._tone(660, 1180, 0.14, 'triangle', 0.1), 70);
  }

  playCrate() {
    this._noiseBurst(0.16, 480, 'bandpass', 0.18, true);
    this._tone(120, 55, 0.14, 'square', 0.1);
  }

  playThunder() {
    this._noiseBurst(0.85, 220, 'lowpass', 0.24, true);
  }

  playHurt() {
    this._tone(180, 75, 0.22, 'sawtooth', 0.18);
  }

  playStageClear() {
    const notes = [392, 523.25, 659.25, 783.99];
    notes.forEach((n, i) => {
      setTimeout(() => this._tone(n, n * 1.02, 0.22, 'triangle', 0.14), i * 95);
    });
  }
}
