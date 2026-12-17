// Lost Words: Living Journal — Procedural Storybook Web Audio Engine
// Synthesizes quill scratches, acoustic harp/celesta chimes, stone shatters,
// sunlit chords, golden thread weaving, and papery page turns with zero external files.

export class JournalAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.lastStepAt = 0;
  }

  _ensureContext() {
    if (this.muted) return null;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.42;
        this.master.connect(this.ctx.destination);
        this._buildNoiseBuffer();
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

  _buildNoiseBuffer() {
    if (!this.ctx) return;
    try {
      const len = Math.floor(this.ctx.sampleRate * 1.1);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.14) * 2.2));
      }
      this.noiseBuffer = buf;
    } catch {
      this.noiseBuffer = null;
    }
  }

  unlock() {
    try {
      this._ensureContext();
    } catch {
      // Safe no-op when autoplay policy restricts AudioContext
    }
  }

  isMuted() {
    return this.muted;
  }

  setMuted(next) {
    this.muted = Boolean(next);
    try {
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0.0001 : 0.42, this.ctx.currentTime, 0.03);
      }
    } catch {
      // ignore
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _harpNote(freq, startTime, duration = 0.75, peak = 0.14, type = 'triangle') {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    try {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      const overGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);

      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, startTime);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(5200, freq * 5), startTime);
      filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.4), startTime + duration);

      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peak, startTime + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      overGain.gain.setValueAtTime(0.0001, startTime);
      overGain.gain.linearRampToValueAtTime(peak * 0.34, startTime + 0.008);
      overGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * 0.55);

      osc.connect(filter);
      overtone.connect(overGain);
      overGain.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);

      osc.start(startTime);
      overtone.start(startTime);
      osc.stop(startTime + duration + 0.03);
      overtone.stop(startTime + duration + 0.03);
    } catch {
      // ignore
    }
  }

  _noiseBurst(startTime, duration, freqStart, freqEnd, q, peak) {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noiseBuffer) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(q, startTime);
      filter.frequency.setValueAtTime(freqStart, startTime);
      filter.frequency.exponentialRampToValueAtTime(Math.max(80, freqEnd), startTime + duration);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.linearRampToValueAtTime(peak, startTime + Math.min(0.03, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);

      src.start(startTime, Math.random() * 0.25, duration + 0.02);
    } catch {
      // ignore
    }
  }

  playJump() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._noiseBurst(t, 0.11, 680, 1450, 2.2, 0.07);
    this._harpNote(392.0, t, 0.18, 0.08, 'sine');
    this._harpNote(523.25, t + 0.035, 0.22, 0.07, 'sine');
  }

  playLand() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._noiseBurst(t, 0.075, 290, 140, 1.4, 0.09);
  }

  playStep() {
    const now = performance.now();
    if (now - this.lastStepAt < 235) return;
    this.lastStepAt = now;
    const ctx = this._ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._noiseBurst(t, 0.045, 920 + Math.random() * 240, 520, 2.8, 0.032);
  }

  playQuillScratch() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Crisp fountain-pen nib gliding over heavy cream parchment
    this._noiseBurst(t, 0.07, 2400, 3900, 4.5, 0.11);
    this._noiseBurst(t + 0.055, 0.085, 3100, 1850, 4.0, 0.09);
    this._harpNote(783.99, t + 0.02, 0.25, 0.06, 'sine');
  }

  playWordPickup() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._noiseBurst(t, 0.08, 2600, 4100, 4.0, 0.08);
    const notes = [587.33, 739.99, 880.0, 1174.66]; // D5 F#5 A5 D6
    notes.forEach((n, i) => this._harpNote(n, t + i * 0.055, 0.65, 0.12, 'triangle'));
  }

  playFirefly(comboIndex = 0) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Warm acoustic celesta/harp firefly chime climbing a Lydian pentatonic sparkle
    const scale = [523.25, 587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
    const base = scale[comboIndex % scale.length];
    this._harpNote(base, t, 0.72, 0.15, 'sine');
    this._harpNote(base * 1.5, t + 0.055, 0.68, 0.12, 'triangle');
    this._harpNote(base * 2, t + 0.11, 0.52, 0.08, 'sine');
  }

  playCastWord(wordId) {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Every cast begins with the signature ink-quill flourish
    this._noiseBurst(t, 0.08, 2500, 4200, 4.2, 0.1);

    if (wordId === 'RISE') {
      const notes = [293.66, 369.99, 440.0, 554.37, 659.25, 880.0]; // Rising Dmaj9 harp gliss
      notes.forEach((n, i) => this._harpNote(n, t + 0.03 + i * 0.05, 0.85, 0.13, 'triangle'));
      this._noiseBurst(t + 0.08, 0.34, 420, 1550, 1.8, 0.09);
    } else if (wordId === 'BREAK') {
      // Dramatic low stone thud + crystalline ink splinter burst
      try {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(165, t + 0.03);
        osc.frequency.exponentialRampToValueAtTime(42, t + 0.32);
        g.gain.setValueAtTime(0.0001, t + 0.03);
        g.gain.linearRampToValueAtTime(0.24, t + 0.045);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(620, t + 0.03);
        osc.connect(lp);
        lp.connect(g);
        g.connect(this.master);
        osc.start(t + 0.03);
        osc.stop(t + 0.36);
      } catch {
        // ignore
      }
      this._noiseBurst(t + 0.03, 0.28, 1200, 260, 1.1, 0.24);
      this._noiseBurst(t + 0.06, 0.22, 3400, 1500, 2.2, 0.14);
      [659.25, 987.77, 1318.5].forEach((n, i) => this._harpNote(n, t + 0.07 + i * 0.035, 0.36, 0.09, 'sine'));
    } else if (wordId === 'BRIGHT') {
      // Radiant sunlit major-9th celesta & warm pad chord swell
      const chord = [349.23, 440.0, 523.25, 659.25, 783.99, 1046.5]; // Fmaj9
      chord.forEach((freq, i) => {
        this._harpNote(freq, t + 0.04 + i * 0.038, 1.25, 0.11, 'sine');
      });
      try {
        const pad = ctx.createOscillator();
        const pad2 = ctx.createOscillator();
        const pg = ctx.createGain();
        pad.type = 'triangle';
        pad2.type = 'sine';
        pad.frequency.setValueAtTime(349.23, t + 0.04);
        pad2.frequency.setValueAtTime(523.25, t + 0.04);
        pg.gain.setValueAtTime(0.0001, t + 0.04);
        pg.gain.linearRampToValueAtTime(0.11, t + 0.28);
        pg.gain.exponentialRampToValueAtTime(0.0001, t + 1.35);
        pad.connect(pg);
        pad2.connect(pg);
        pg.connect(this.master);
        pad.start(t + 0.04);
        pad2.start(t + 0.04);
        pad.stop(t + 1.4);
        pad2.stop(t + 1.4);
      } catch {
        // ignore
      }
    } else if (wordId === 'REPAIR') {
      // Golden needle-and-thread rhythmic weaving arpeggio + soft lock chime
      const stitches = [440.0, 554.37, 493.88, 659.25, 587.33, 880.0];
      stitches.forEach((n, i) => {
        this._harpNote(n, t + 0.03 + i * 0.055, 0.48, 0.11, 'triangle');
        this._noiseBurst(t + 0.03 + i * 0.055, 0.04, 3000, 1900, 5.0, 0.05);
      });
    }
  }

  playCastMiss() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._harpNote(246.94, t, 0.22, 0.07, 'sine');
    this._harpNote(220.0, t + 0.07, 0.25, 0.06, 'sine');
  }

  playPageTurn() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    // Layered crisp paper swish sweeping across stereo/frequency
    this._noiseBurst(t, 0.22, 850, 2600, 1.4, 0.18);
    this._noiseBurst(t + 0.16, 0.28, 2200, 620, 1.2, 0.16);
    // Warm storybook resolution chord
    [392.0, 493.88, 587.33, 783.99, 987.77].forEach((n, i) => {
      this._harpNote(n, t + 0.14 + i * 0.055, 1.05, 0.12, 'triangle');
    });
  }

  playVictory() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._noiseBurst(t, 0.25, 900, 2400, 1.3, 0.14);
    const fanfare = [392.0, 493.88, 587.33, 739.99, 783.99, 987.77, 1174.66];
    fanfare.forEach((n, i) => this._harpNote(n, t + 0.08 + i * 0.08, 1.45, 0.13, 'triangle'));
  }
}
