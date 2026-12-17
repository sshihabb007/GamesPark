// Teslagrad: Polarity Tower — Procedural Steampunk Electromagnetic Web Audio Engine
// 100% safe with suspended/blocked AudioContext; never throws on start() or headless runs.

export class TeslaAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.humOsc = null;
    this.humGain = null;
    this.lastFieldSfxTime = 0;
    this.noiseBuffer = null;
  }

  _ensureContext() {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.28;
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        const p = this.ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  _getNoiseBuffer(ctx) {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.35);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  unlock() {
    this._ensureContext();
  }

  isMuted() {
    return this.muted;
  }

  setMuted(next) {
    this.muted = Boolean(next);
    try {
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.28, this.ctx.currentTime, 0.02);
      }
      if (this.muted) this.stopHum();
    } catch {
      // ignore audio state issues
    }
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  startHum() {
    if (this.muted) return;
    const ctx = this._ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      if (this.humOsc) return;
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.value = 65.4; // warm C2 dynamo hum
      filter.type = 'lowpass';
      filter.frequency.value = 180;
      filter.Q.value = 2.4;

      lfo.type = 'sine';
      lfo.frequency.value = 0.6;
      lfoGain.gain.value = 24;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.055, ctx.currentTime + 0.6);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);

      osc.start();
      lfo.start();
      this.humOsc = { osc, lfo, gain };
      this.humGain = gain;
    } catch {
      // ignore
    }
  }

  stopHum() {
    if (!this.humOsc) return;
    try {
      const { osc, lfo, gain } = this.humOsc;
      if (this.ctx) {
        gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
      }
      setTimeout(() => {
        try { osc.stop(); } catch { /* ignore */ }
        try { lfo.stop(); } catch { /* ignore */ }
      }, 140);
    } catch {
      // ignore
    }
    this.humOsc = null;
    this.humGain = null;
  }

  _tone(freqStart, freqEnd, duration, type = 'sine', volume = 0.25, delay = 0) {
    const ctx = this._ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.015, duration * 0.2));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // ignore
    }
  }

  _noiseBurst(duration, bandFreq, q = 2.0, volume = 0.22, delay = 0) {
    const ctx = this._ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this._getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(bandFreq, now);
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      src.start(now);
      src.stop(now + duration + 0.02);
    } catch {
      // ignore
    }
  }

  play(eventName, detail = null) {
    if (this.muted) return;
    const ctx = this._ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    switch (eventName) {
      case 'polarity': {
        const isBlue = detail === 'blue';
        this._tone(isBlue ? 280 : 410, isBlue ? 640 : 210, 0.16, 'triangle', 0.28);
        this._tone(isBlue ? 560 : 205, isBlue ? 880 : 140, 0.14, 'sine', 0.16, 0.02);
        this._noiseBurst(0.07, isBlue ? 2400 : 1150, 3.2, 0.12);
        break;
      }
      case 'field_hum': {
        const now = performance.now();
        if (now - this.lastFieldSfxTime < 220) return;
        this.lastFieldSfxTime = now;
        const repel = detail === 'repel';
        this._tone(repel ? 320 : 190, repel ? 440 : 155, 0.13, 'sine', 0.09);
        break;
      }
      case 'blink': {
        this._noiseBurst(0.14, 3400, 1.4, 0.32);
        this._tone(1320, 260, 0.14, 'sawtooth', 0.22);
        this._tone(680, 1520, 0.09, 'triangle', 0.18, 0.02);
        break;
      }
      case 'jump': {
        this._tone(190, 410, 0.11, 'triangle', 0.22);
        this._noiseBurst(0.05, 800, 1.2, 0.08);
        break;
      }
      case 'wall_jump': {
        this._tone(240, 520, 0.12, 'triangle', 0.24);
        this._tone(140, 110, 0.06, 'square', 0.09);
        break;
      }
      case 'scroll': {
        const notes = [587.33, 739.99, 880, 1174.66];
        notes.forEach((n, idx) => {
          this._tone(n, n * 1.01, 0.26, 'sine', 0.22, idx * 0.055);
          this._tone(n * 2, n * 2, 0.16, 'triangle', 0.08, idx * 0.055);
        });
        break;
      }
      case 'switch': {
        this._tone(130, 95, 0.08, 'square', 0.2);
        this._tone(260, 620, 0.22, 'sawtooth', 0.16, 0.04);
        this._noiseBurst(0.1, 1800, 2.5, 0.18, 0.03);
        break;
      }
      case 'checkpoint': {
        this._tone(392, 392, 0.22, 'triangle', 0.22);
        this._tone(587.33, 587.33, 0.3, 'sine', 0.24, 0.08);
        this._tone(783.99, 783.99, 0.36, 'sine', 0.18, 0.16);
        break;
      }
      case 'stun_drone': {
        this._tone(520, 160, 0.18, 'sawtooth', 0.2);
        this._noiseBurst(0.12, 2200, 2.0, 0.18);
        break;
      }
      case 'hurt': {
        this._noiseBurst(0.22, 900, 0.9, 0.36);
        this._tone(180, 62, 0.24, 'sawtooth', 0.3);
        this._tone(110, 55, 0.22, 'square', 0.18, 0.02);
        break;
      }
      case 'chamber_clear': {
        const chord = [293.66, 440, 554.37, 659.25, 880];
        chord.forEach((n, idx) => {
          this._tone(n, n, 0.36, 'triangle', 0.2, idx * 0.075);
          this._tone(n * 0.5, n * 0.5, 0.4, 'sine', 0.12, idx * 0.075);
        });
        break;
      }
      case 'victory': {
        const fanfare = [293.66, 369.99, 440, 587.33, 739.99, 880, 1174.66];
        fanfare.forEach((n, idx) => {
          this._tone(n, n, 0.48, 'triangle', 0.22, idx * 0.09);
          this._tone(n * 0.5, n * 0.5, 0.5, 'sine', 0.14, idx * 0.09);
        });
        break;
      }
      case 'gameover': {
        const desc = [349.23, 311.13, 261.63, 196];
        desc.forEach((n, idx) => {
          this._tone(n, n * 0.92, 0.28, 'sawtooth', 0.16, idx * 0.12);
        });
        break;
      }
      default:
        break;
    }
  }
}
