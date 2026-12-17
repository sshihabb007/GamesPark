// Unruly Heroes: Jade Path — Procedural Chinese Mythology Web Audio Synthesizer

const PENTATONIC = [
  293.66, // D4
  329.63, // E4
  369.99, // F#4
  440.00, // A4
  493.88, // B4
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  880.00, // A5
  987.77, // B5
  1174.66 // D6
];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.coinStreak = 0;
    this.lastCoinTime = 0;
    this.ambienceTimer = 0;
    this.ambienceStep = 0;
    this.ambiencePattern = [0, 3, 4, 5, 3, 2, 1, 3, 5, 7, 5, 4, 3, 1, 0, 2];
  }

  unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.42;
        this.masterGain.connect(this.ctx.destination);
        this._buildNoiseBuffer();
      } catch {
        this.ctx = null;
        return;
      }
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _buildNoiseBuffer() {
    if (!this.ctx) return;
    const length = Math.floor(this.ctx.sampleRate * 0.8);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.02);
    }
  }

  toggleMuted() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _ready() {
    return Boolean(this.ctx && this.masterGain && !this.muted && this.ctx.state === 'running');
  }

  _tone(freq, {
    type = 'triangle',
    start = 0,
    duration = 0.18,
    gain = 0.22,
    endFreq = null,
    attack = 0.008,
  } = {}) {
    if (!this._ready()) return;
    const now = this.ctx.currentTime + start;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noise({
    start = 0,
    duration = 0.14,
    gain = 0.2,
    filterType = 'bandpass',
    freq = 900,
    endFreq = null,
    q = 1.6,
  } = {}) {
    if (!this._ready() || !this.noiseBuffer) return;
    const now = this.ctx.currentTime + start;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(q, now);
    if (endFreq !== null) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + Math.min(0.02, duration * 0.2));
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  // Subtle pentatonic guzheng pluck ambience during active play
  tickAmbience(dt, active, bossActive = false) {
    if (!active || !this._ready()) return;
    this.ambienceTimer -= dt;
    if (this.ambienceTimer > 0) return;

    const idx = this.ambiencePattern[this.ambienceStep % this.ambiencePattern.length];
    this.ambienceStep += 1;
    const freq = PENTATONIC[idx] * (bossActive ? 0.75 : 1.0);
    this._tone(freq, {
      type: 'triangle',
      duration: bossActive ? 0.38 : 0.65,
      gain: bossActive ? 0.05 : 0.045,
      attack: 0.006,
    });
    // Delicate octave shimmer every 4th beat
    if (this.ambienceStep % 4 === 0) {
      this._tone(freq * 2, {
        type: 'sine',
        start: 0.04,
        duration: 0.55,
        gain: 0.024,
        attack: 0.02,
      });
    }
    if (bossActive && this.ambienceStep % 2 === 0) {
      // Soft taiko heartbeat during boss battle
      this._tone(92, {
        type: 'sine',
        duration: 0.16,
        gain: 0.09,
        endFreq: 48,
        attack: 0.004,
      });
    }
    this.ambienceTimer = bossActive ? 0.42 : 0.82;
  }

  playJump(isDouble = false) {
    if (!this._ready()) return;
    if (isDouble) {
      this._noise({ duration: 0.11, gain: 0.16, freq: 720, endFreq: 2100, q: 2.2 });
      this._tone(440, { type: 'sine', duration: 0.12, gain: 0.14, endFreq: 740 });
    } else {
      this._noise({ duration: 0.08, gain: 0.12, freq: 450, endFreq: 1200, q: 1.5 });
      this._tone(240, { type: 'triangle', duration: 0.11, gain: 0.15, endFreq: 460 });
    }
  }

  playStaffSwing(comboStep = 1) {
    if (!this._ready()) return;
    if (comboStep === 1) {
      this._noise({ duration: 0.12, gain: 0.24, freq: 1400, endFreq: 420, q: 1.8 });
      this._tone(310, { type: 'triangle', duration: 0.09, gain: 0.13, endFreq: 165 });
    } else if (comboStep === 2) {
      this._noise({ duration: 0.14, gain: 0.28, freq: 650, endFreq: 1950, q: 2.0 });
      this._tone(380, { type: 'triangle', duration: 0.13, gain: 0.16, endFreq: 660 });
    } else {
      // 3rd Hit: Blazing Golden Crescent Slam
      this._noise({ duration: 0.22, gain: 0.34, freq: 1850, endFreq: 260, q: 1.3 });
      this._tone(165, { type: 'sawtooth', duration: 0.24, gain: 0.22, endFreq: 52 });
      this._tone(587.33, { type: 'sine', start: 0.02, duration: 0.34, gain: 0.16, endFreq: 440 });
      this._tone(880, { type: 'triangle', start: 0.03, duration: 0.28, gain: 0.12, endFreq: 587.33 });
    }
  }

  playWhirlwind(powered = false) {
    if (!this._ready()) return;
    this._noise({
      duration: 0.42,
      gain: powered ? 0.32 : 0.22,
      freq: powered ? 620 : 500,
      endFreq: powered ? 2400 : 1600,
      q: 2.8,
    });
    this._tone(powered ? 440 : 330, {
      type: 'sine',
      duration: 0.36,
      gain: powered ? 0.18 : 0.11,
      endFreq: powered ? 880 : 587,
    });
    if (powered) {
      this._tone(587.33, { type: 'triangle', start: 0.06, duration: 0.34, gain: 0.16, endFreq: 1174.66 });
    }
  }

  playHit(heavy = false) {
    if (!this._ready()) return;
    this._noise({ duration: heavy ? 0.12 : 0.07, gain: heavy ? 0.32 : 0.22, freq: heavy ? 520 : 980, endFreq: 180, q: 1.1 });
    this._tone(heavy ? 130 : 190, { type: 'square', duration: heavy ? 0.14 : 0.08, gain: heavy ? 0.22 : 0.16, endFreq: 55 });
    if (heavy) {
      this._tone(739.99, { type: 'triangle', start: 0.015, duration: 0.22, gain: 0.14, endFreq: 587.33 });
    }
  }

  playDeflect() {
    if (!this._ready()) return;
    this._tone(880, { type: 'triangle', duration: 0.18, gain: 0.22, endFreq: 1318.5 });
    this._tone(1174.66, { type: 'sine', start: 0.03, duration: 0.22, gain: 0.16 });
  }

  playEnemyDefeat() {
    if (!this._ready()) return;
    this._noise({ duration: 0.18, gain: 0.26, filterType: 'lowpass', freq: 1100, endFreq: 200 });
    this._tone(220, { type: 'sawtooth', duration: 0.16, gain: 0.16, endFreq: 82 });
    this._tone(587.33, { type: 'triangle', start: 0.04, duration: 0.2, gain: 0.12, endFreq: 880 });
  }

  playCoin() {
    if (!this._ready()) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCoinTime < 0.7) {
      this.coinStreak = Math.min(this.coinStreak + 1, 6);
    } else {
      this.coinStreak = 0;
    }
    this.lastCoinTime = now;
    const freq = PENTATONIC[Math.min(4 + this.coinStreak, PENTATONIC.length - 1)];
    this._tone(freq, { type: 'sine', duration: 0.2, gain: 0.19, attack: 0.004 });
    this._tone(freq * 1.5, { type: 'triangle', start: 0.025, duration: 0.18, gain: 0.09, attack: 0.004 });
  }

  playJadeOrb() {
    if (!this._ready()) return;
    this._tone(587.33, { type: 'sine', duration: 0.22, gain: 0.18 });
    this._tone(739.99, { type: 'sine', start: 0.05, duration: 0.25, gain: 0.16 });
    this._tone(1174.66, { type: 'triangle', start: 0.1, duration: 0.32, gain: 0.15 });
  }

  playShrineBreak() {
    if (!this._ready()) return;
    this._noise({ duration: 0.15, gain: 0.24, freq: 860, endFreq: 260, q: 1.2 });
    this._tone(369.99, { type: 'triangle', duration: 0.22, gain: 0.18, endFreq: 587.33 });
    this._tone(880, { type: 'sine', start: 0.05, duration: 0.26, gain: 0.14 });
  }

  playHeal() {
    if (!this._ready()) return;
    const notes = [440, 587.33, 739.99, 880];
    notes.forEach((n, idx) => {
      this._tone(n, { type: 'sine', start: idx * 0.055, duration: 0.26, gain: 0.15 });
    });
  }

  playCheckpoint() {
    if (!this._ready()) return;
    this._tone(293.66, { type: 'triangle', duration: 0.6, gain: 0.24 });
    this._tone(440, { type: 'sine', start: 0.08, duration: 0.5, gain: 0.18 });
    this._tone(587.33, { type: 'sine', start: 0.16, duration: 0.5, gain: 0.18 });
    this._tone(880, { type: 'triangle', start: 0.25, duration: 0.65, gain: 0.16 });
  }

  playHurt() {
    if (!this._ready()) return;
    this._noise({ duration: 0.14, gain: 0.25, filterType: 'lowpass', freq: 650, endFreq: 120 });
    this._tone(190, { type: 'sawtooth', duration: 0.19, gain: 0.22, endFreq: 72 });
  }

  playBossRoar() {
    if (!this._ready()) return;
    this._tone(110, { type: 'sawtooth', duration: 0.72, gain: 0.28, endFreq: 48, attack: 0.04 });
    this._tone(146.83, { type: 'sawtooth', start: 0.05, duration: 0.65, gain: 0.2, endFreq: 62 });
    this._noise({ duration: 0.55, gain: 0.25, filterType: 'lowpass', freq: 420, endFreq: 140 });
  }

  playBossSlam() {
    if (!this._ready()) return;
    this._tone(98, { type: 'sine', duration: 0.36, gain: 0.34, endFreq: 34, attack: 0.005 });
    this._noise({ duration: 0.26, gain: 0.32, filterType: 'lowpass', freq: 600, endFreq: 95 });
  }

  playStageClear(isFinalVictory = false) {
    if (!this._ready()) return;
    const seq = isFinalVictory
      ? [293.66, 369.99, 440, 587.33, 739.99, 880, 1174.66]
      : [440, 587.33, 739.99, 880, 1174.66];
    seq.forEach((freq, i) => {
      this._tone(freq, {
        type: i === seq.length - 1 ? 'triangle' : 'sine',
        start: i * 0.085,
        duration: i === seq.length - 1 ? 0.85 : 0.3,
        gain: 0.2,
      });
    });
  }
}
