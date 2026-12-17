// Color Arrow Escape — Procedural Web Audio Synthesizer
// Warm pentatonic kalimba/marimba chimes, muted wooden bonk thud, hint sparkle, and victory flourish.

const PENTATONIC_HZ = [
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
  1174.66, // D6
  1318.51, // E6
  1567.98, // G6
  1760.0,  // A6
  2093.0,  // C7
];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch {
          return null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (!this.muted) {
      this.unlock();
      this.playClick();
    }
    return this.muted;
  }

  /**
   * Warm ascending pentatonic kalimba / marimba plink on arrow escape.
   */
  playEscape(streak = 1) {
    const ctx = this.unlock();
    if (!ctx || this.muted) return;

    const now = ctx.currentTime;
    const idx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, (streak - 1) % PENTATONIC_HZ.length));
    const octaveLift = streak > PENTATONIC_HZ.length ? 1.0 : 1.0;
    const freq = PENTATONIC_HZ[idx] * octaveLift;

    // Fundamental warm wooden body (sine)
    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc1.frequency.exponentialRampToValueAtTime(freq * 1.006, now + 0.035);
    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(0.22, now + 0.007);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + 0.27);
    osc1.connect(g1).connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.28);

    // Marimba 4th-harmonic wooden mallet transient
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 3.98, now);
    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.linearRampToValueAtTime(0.055, now + 0.003);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
    osc2.connect(g2).connect(ctx.destination);
    osc2.start(now);
    osc2.stop(now + 0.055);

    // Subtle harmonic shimmer on combos >= 5
    if (streak >= 5) {
      const osc3 = ctx.createOscillator();
      const g3 = ctx.createGain();
      osc3.type = 'sine';
      osc3.frequency.setValueAtTime(freq * 1.5, now + 0.02);
      g3.gain.setValueAtTime(0.0001, now + 0.02);
      g3.gain.linearRampToValueAtTime(0.06, now + 0.03);
      g3.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc3.connect(g3).connect(ctx.destination);
      osc3.start(now + 0.02);
      osc3.stop(now + 0.24);
    }
  }

  /**
   * Soft muted wooden thud when an arrow is blocked.
   */
  playBlocked() {
    const ctx = this.unlock();
    if (!ctx || this.muted) return;

    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.11);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);

    // Secondary muted knock
    const knock = ctx.createOscillator();
    const kg = ctx.createGain();
    knock.type = 'sine';
    knock.frequency.setValueAtTime(118, now + 0.02);
    knock.frequency.exponentialRampToValueAtTime(64, now + 0.13);
    kg.gain.setValueAtTime(0.0001, now + 0.02);
    kg.gain.linearRampToValueAtTime(0.16, now + 0.028);
    kg.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    knock.connect(kg).connect(ctx.destination);
    knock.start(now + 0.02);
    knock.stop(now + 0.16);
  }

  /**
   * Shimmering glass-bell hint chime.
   */
  playHint() {
    const ctx = this.unlock();
    if (!ctx || this.muted) return;

    const now = ctx.currentTime;
    const notes = [1174.66, 1567.98]; // D6 -> G6
    notes.forEach((f, i) => {
      const t = now + i * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  /**
   * Subtle tactile UI click.
   */
  playClick() {
    const ctx = this.unlock();
    if (!ctx || this.muted) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.028);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  /**
   * Joyful ascending marimba fanfare on level clear.
   */
  playVictory() {
    const ctx = this.unlock();
    if (!ctx || this.muted) return;

    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    chord.forEach((f, idx) => {
      const t = now + idx * 0.068;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx >= 4 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  /**
   * Soft descending cadence when out of hearts.
   */
  playDefeat() {
    const ctx = this.unlock();
    if (!ctx || this.muted) return;

    const now = ctx.currentTime;
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.11;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }
}
