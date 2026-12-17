// Procedural Eerie Creaking Ship, Brass Lighter & Stealth Web Audio

export class LanternAudio {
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

  _tone(f0, f1, dur, type = 'sine', vol = 0.11, delay = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  playLighter(on) {
    if (on) {
      this._tone(1600, 920, 0.045, 'square', 0.06);
      this._tone(240, 480, 0.14, 'triangle', 0.08, 0.03);
    } else {
      this._tone(820, 340, 0.05, 'triangle', 0.06);
    }
  }

  playStep() {
    this._tone(120, 68, 0.055, 'triangle', 0.045);
  }

  playJump() {
    this._tone(175, 290, 0.09, 'sine', 0.075);
  }

  playLever() {
    this._tone(180, 96, 0.22, 'sawtooth', 0.12);
    this._tone(340, 520, 0.26, 'triangle', 0.1, 0.12);
  }

  playLantern() {
    [330, 440, 554.37, 659.25].forEach((n, i) => this._tone(n, n, 0.28, 'sine', 0.08, i * 0.07));
  }

  playAlert() {
    this._tone(140, 72, 0.34, 'sawtooth', 0.18);
    this._tone(96, 48, 0.42, 'triangle', 0.16, 0.05);
  }

  playEscape() {
    [392, 493.88, 587.33, 783.99].forEach((n, i) => this._tone(n, n * 1.01, 0.32, 'sine', 0.11, i * 0.1));
  }
}
