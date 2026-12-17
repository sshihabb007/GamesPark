// Procedural Web Audio SFX Engine for HAAK: Hook of Ruins
// Safe under suspended AudioContext and headless environments.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.muted) return null;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.32;
        this.master.connect(this.ctx.destination);
        this.noiseBuffer = this._createNoiseBuffer(this.ctx, 0.6);
      }
      if (this.ctx.state === 'suspended') {
        const res = this.ctx.resume();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  unlock() {
    this.ensureContext();
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    if (this.master && this.ctx) {
      try {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.32, this.ctx.currentTime, 0.015);
      } catch {
        // Ignore audio scheduling errors when suspended.
      }
    }
  }

  isMuted() {
    return this.muted;
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _createNoiseBuffer(ctx, durationSec) {
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  _tone({ type = 'sine', freqStart = 440, freqEnd = 220, duration = 0.14, gain = 0.25, delay = 0, q = null, filterFreq = null }) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;
    try {
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freqStart), t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + duration);

      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.014, duration * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      if (filterFreq) {
        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.setValueAtTime(filterFreq, t0);
        if (q) filt.Q.value = q;
        osc.connect(filt);
        filt.connect(g);
      } else {
        osc.connect(g);
      }
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    } catch {
      // Ignore suspended audio context errors.
    }
  }

  _noise({ duration = 0.12, gain = 0.22, filterType = 'bandpass', freqStart = 1800, freqEnd = 500, q = 1.6, delay = 0 }) {
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;
    try {
      const t0 = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filt = ctx.createBiquadFilter();
      filt.type = filterType;
      filt.frequency.setValueAtTime(Math.max(60, freqStart), t0);
      filt.frequency.exponentialRampToValueAtTime(Math.max(60, freqEnd), t0 + duration);
      filt.Q.value = q;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      src.connect(filt);
      filt.connect(g);
      g.connect(this.master);
      src.start(t0);
      src.stop(t0 + duration + 0.02);
    } catch {
      // Ignore audio errors.
    }
  }

  play(name) {
    if (this.muted) return;
    switch (name) {
      case 'jump':
        this._tone({ type: 'triangle', freqStart: 190, freqEnd: 460, duration: 0.12, gain: 0.2 });
        break;
      case 'wallJump':
        this._tone({ type: 'triangle', freqStart: 250, freqEnd: 620, duration: 0.13, gain: 0.22 });
        this._noise({ duration: 0.06, gain: 0.12, filterType: 'highpass', freqStart: 2200, freqEnd: 1200 });
        break;
      case 'dash':
        this._noise({ duration: 0.16, gain: 0.28, filterType: 'bandpass', freqStart: 2600, freqEnd: 480, q: 1.2 });
        this._tone({ type: 'sawtooth', freqStart: 540, freqEnd: 150, duration: 0.16, gain: 0.16 });
        break;
      case 'slash':
        this._noise({ duration: 0.11, gain: 0.24, filterType: 'highpass', freqStart: 3600, freqEnd: 900, q: 1.4 });
        this._tone({ type: 'sawtooth', freqStart: 920, freqEnd: 240, duration: 0.11, gain: 0.2 });
        this._tone({ type: 'sine', freqStart: 1480, freqEnd: 680, duration: 0.08, gain: 0.11 });
        break;
      case 'deflect':
        this._tone({ type: 'triangle', freqStart: 1120, freqEnd: 2240, duration: 0.14, gain: 0.28 });
        this._tone({ type: 'sine', freqStart: 1680, freqEnd: 840, duration: 0.18, gain: 0.2, delay: 0.03 });
        break;
      case 'grappleFire':
        this._tone({ type: 'sawtooth', freqStart: 780, freqEnd: 1850, duration: 0.09, gain: 0.2 });
        this._noise({ duration: 0.08, gain: 0.18, filterType: 'bandpass', freqStart: 3400, freqEnd: 1800, q: 2.5 });
        break;
      case 'grappleZip':
        this._tone({ type: 'sawtooth', freqStart: 340, freqEnd: 1020, duration: 0.17, gain: 0.18 });
        this._tone({ type: 'triangle', freqStart: 680, freqEnd: 1420, duration: 0.15, gain: 0.14, delay: 0.02 });
        break;
      case 'grappleStun':
        this._tone({ type: 'square', freqStart: 1100, freqEnd: 320, duration: 0.15, gain: 0.18 });
        this._noise({ duration: 0.12, gain: 0.2, filterType: 'bandpass', freqStart: 2800, freqEnd: 950, q: 3.0 });
        break;
      case 'switchPull':
        this._tone({ type: 'square', freqStart: 180, freqEnd: 95, duration: 0.09, gain: 0.24 });
        this._tone({ type: 'triangle', freqStart: 520, freqEnd: 880, duration: 0.14, gain: 0.22, delay: 0.06 });
        break;
      case 'gateOpen':
        this._tone({ type: 'sawtooth', freqStart: 110, freqEnd: 220, duration: 0.32, gain: 0.2 });
        this._tone({ type: 'sine', freqStart: 240, freqEnd: 480, duration: 0.28, gain: 0.15, delay: 0.08 });
        break;
      case 'hit':
        this._tone({ type: 'square', freqStart: 260, freqEnd: 90, duration: 0.09, gain: 0.24 });
        this._noise({ duration: 0.07, gain: 0.18, filterType: 'lowpass', freqStart: 1400, freqEnd: 300 });
        break;
      case 'explosion':
        this._noise({ duration: 0.34, gain: 0.35, filterType: 'lowpass', freqStart: 1100, freqEnd: 120, q: 0.9 });
        this._tone({ type: 'sawtooth', freqStart: 145, freqEnd: 38, duration: 0.32, gain: 0.28 });
        break;
      case 'cube':
        this._tone({ type: 'sine', freqStart: 660, freqEnd: 990, duration: 0.14, gain: 0.22 });
        this._tone({ type: 'triangle', freqStart: 990, freqEnd: 1320, duration: 0.18, gain: 0.22, delay: 0.07 });
        this._tone({ type: 'sine', freqStart: 1320, freqEnd: 1760, duration: 0.22, gain: 0.16, delay: 0.13 });
        break;
      case 'checkpoint':
        this._tone({ type: 'sine', freqStart: 440, freqEnd: 660, duration: 0.18, gain: 0.2 });
        this._tone({ type: 'sine', freqStart: 660, freqEnd: 880, duration: 0.24, gain: 0.2, delay: 0.1 });
        break;
      case 'damage':
        this._tone({ type: 'sawtooth', freqStart: 210, freqEnd: 72, duration: 0.24, gain: 0.32 });
        this._noise({ duration: 0.18, gain: 0.26, filterType: 'bandpass', freqStart: 1800, freqEnd: 420, q: 2.0 });
        break;
      case 'sectorClear':
        this._tone({ type: 'triangle', freqStart: 392, freqEnd: 523, duration: 0.16, gain: 0.24 });
        this._tone({ type: 'triangle', freqStart: 523, freqEnd: 659, duration: 0.18, gain: 0.24, delay: 0.12 });
        this._tone({ type: 'sine', freqStart: 659, freqEnd: 1046, duration: 0.34, gain: 0.26, delay: 0.24 });
        break;
      case 'bossAlert':
        this._tone({ type: 'sawtooth', freqStart: 160, freqEnd: 120, duration: 0.22, gain: 0.24 });
        this._tone({ type: 'sawtooth', freqStart: 160, freqEnd: 95, duration: 0.28, gain: 0.24, delay: 0.26 });
        break;
      case 'victory':
        this._tone({ type: 'triangle', freqStart: 440, freqEnd: 554, duration: 0.18, gain: 0.24 });
        this._tone({ type: 'triangle', freqStart: 554, freqEnd: 659, duration: 0.2, gain: 0.24, delay: 0.14 });
        this._tone({ type: 'triangle', freqStart: 659, freqEnd: 880, duration: 0.24, gain: 0.26, delay: 0.28 });
        this._tone({ type: 'sine', freqStart: 880, freqEnd: 1318, duration: 0.48, gain: 0.26, delay: 0.44 });
        break;
      case 'gameover':
        this._tone({ type: 'sawtooth', freqStart: 260, freqEnd: 170, duration: 0.22, gain: 0.22 });
        this._tone({ type: 'sawtooth', freqStart: 170, freqEnd: 92, duration: 0.38, gain: 0.24, delay: 0.18 });
        break;
      default:
        break;
    }
  }
}
