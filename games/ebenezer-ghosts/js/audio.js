// Procedural Victorian Gothic & Spectral Web Audio for Ebenezer: Phantom London

export class GothicAudio {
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

  _tone(f0, f1, dur, type = 'triangle', vol = 0.14, delay = 0) {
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

  playCane(step = 1) {
    const base = 310 + step * 70;
    this._tone(base, base * 0.48, 0.11, 'triangle', 0.14);
    this._tone(base * 2.1, base * 1.1, 0.06, 'sine', 0.06);
  }

  playGhostBlast() {
    this._tone(520, 1180, 0.22, 'sine', 0.14);
    this._tone(260, 720, 0.28, 'triangle', 0.1, 0.02);
  }

  playPhaseDash() {
    this._tone(840, 290, 0.24, 'sine', 0.15);
    this._tone(420, 960, 0.2, 'triangle', 0.09, 0.04);
  }

  playHit() {
    this._tone(165, 58, 0.14, 'sawtooth', 0.14);
  }

  playJump() {
    this._tone(230, 440, 0.12, 'sine', 0.1);
  }

  playLantern() {
    [440, 554.37, 659.25, 880].forEach((n, i) => {
      this._tone(n, n * 1.01, 0.26, 'sine', 0.11, i * 0.07);
    });
  }

  playOrb() {
    this._tone(740, 1110, 0.12, 'sine', 0.09);
  }

  playHurt() {
    this._tone(190, 82, 0.24, 'sawtooth', 0.16);
  }

  playStageClear() {
    [392, 493.88, 587.33, 783.99, 987.77].forEach((n, i) => {
      this._tone(n, n, 0.3, 'triangle', 0.13, i * 0.09);
    });
  }
}
