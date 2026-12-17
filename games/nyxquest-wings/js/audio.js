// Procedural Ancient Greek Harp, Wing-Flap & Zeus Solar Audio for NyxQuest

export class SolarAudio {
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

  _tone(f0, f1, dur, type = 'sine', vol = 0.12, delay = 0) {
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

  playFlap(count = 1) {
    const pitch = 240 + count * 35;
    this._tone(pitch, pitch * 1.45, 0.13, 'triangle', 0.11);
  }

  playThermal() {
    this._tone(320, 620, 0.25, 'sine', 0.08);
  }

  playTelekinesis() {
    this._tone(420, 740, 0.22, 'sine', 0.12);
    this._tone(630, 960, 0.18, 'triangle', 0.08, 0.04);
  }

  playFireball() {
    this._tone(540, 180, 0.2, 'sawtooth', 0.12);
    this._tone(820, 420, 0.16, 'triangle', 0.09);
  }

  playHarpyDown() {
    this._tone(680, 220, 0.22, 'triangle', 0.13);
    this._tone(523.25, 783.99, 0.16, 'sine', 0.09, 0.06);
  }

  playRelic() {
    [523.25, 659.25, 783.99].forEach((n, i) => this._tone(n, n * 1.01, 0.18, 'sine', 0.1, i * 0.055));
  }

  playHurt() {
    this._tone(210, 88, 0.24, 'sawtooth', 0.16);
  }

  playStageClear() {
    [440, 554.37, 659.25, 880, 1108.73].forEach((n, i) => {
      this._tone(n, n, 0.28, 'triangle', 0.12, i * 0.085);
    });
  }
}
