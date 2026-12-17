// Dead Cells: Crypt Run — Procedural Web Audio Synthesizer (Zero External Files)

export class CryptAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (this.muted) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      // ignore headless or blocked audio contexts
    }
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
  }

  _ready() {
    if (this.muted) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  _tone(freq, endFreq, dur, type = 'triangle', gainPeak = 0.14, delay = 0) {
    const ctx = this._ready();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(30, freq), now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + dur);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.014, dur * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {
      // ignore
    }
  }

  _noise(dur, filterFreq, q, gainPeak, delay = 0) {
    const ctx = this._ready();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(filterFreq, now);
      flt.Q.setValueAtTime(q, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(gainPeak, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(ctx.destination);
      src.start(now);
    } catch {
      // ignore
    }
  }

  playSlash(comboStep) {
    const base = comboStep === 3 ? 420 : comboStep === 2 ? 560 : 490;
    this._noise(comboStep === 3 ? 0.16 : 0.1, base * 2.4, 1.4, comboStep === 3 ? 0.22 : 0.15);
    this._tone(base, base * 0.35, comboStep === 3 ? 0.16 : 0.1, comboStep === 3 ? 'sawtooth' : 'triangle', 0.12);
    if (comboStep === 3) {
      this._tone(880, 320, 0.18, 'square', 0.08, 0.02);
    }
  }

  playHit(isCrit) {
    this._noise(isCrit ? 0.14 : 0.08, isCrit ? 1800 : 1200, 1.2, isCrit ? 0.25 : 0.16);
    this._tone(isCrit ? 220 : 165, 58, isCrit ? 0.16 : 0.1, 'sawtooth', isCrit ? 0.18 : 0.12);
    if (isCrit) {
      this._tone(1040, 1480, 0.12, 'triangle', 0.11, 0.015);
    }
  }

  playBow() {
    this._tone(740, 290, 0.09, 'triangle', 0.12);
    this._noise(0.06, 2600, 2.5, 0.09);
  }

  playGrenadeThrow() {
    this._tone(280, 420, 0.09, 'sine', 0.09);
  }

  playExplosion() {
    this._noise(0.42, 340, 0.7, 0.3);
    this._tone(130, 32, 0.4, 'sawtooth', 0.22);
    this._tone(85, 28, 0.45, 'sine', 0.2, 0.02);
  }

  playRoll() {
    this._noise(0.18, 950, 1.8, 0.14);
    this._tone(310, 170, 0.14, 'sine', 0.08);
  }

  playJump(isDouble) {
    this._tone(isDouble ? 360 : 230, isDouble ? 680 : 450, 0.11, 'triangle', 0.1);
  }

  playCell() {
    this._tone(820, 1280, 0.11, 'sine', 0.1);
    this._tone(1240, 1660, 0.12, 'triangle', 0.07, 0.04);
  }

  playPickup() {
    this._tone(523, 659, 0.1, 'triangle', 0.11, 0);
    this._tone(659, 784, 0.11, 'triangle', 0.11, 0.07);
    this._tone(784, 1046, 0.18, 'sine', 0.12, 0.14);
  }

  playPlayerHurt() {
    this._noise(0.18, 600, 1.0, 0.22);
    this._tone(190, 72, 0.22, 'sawtooth', 0.18);
  }

  playBossRoar() {
    this._tone(140, 56, 0.55, 'sawtooth', 0.22);
    this._noise(0.48, 420, 1.1, 0.18, 0.04);
  }

  playPortal() {
    const notes = [440, 554, 659, 880];
    notes.forEach((n, i) => this._tone(n, n * 1.04, 0.22, 'sine', 0.1, i * 0.06));
  }

  playVictory() {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((n, i) => this._tone(n, n, 0.28, 'triangle', 0.12, i * 0.08));
  }
}
