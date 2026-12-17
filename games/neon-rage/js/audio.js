// Neon Rage 4 — Procedural Web Audio Synthesizer & Synthwave Bass Groove Engine
// Zero external audio files; gracefully silent if AudioContext is locked or unavailable.

export class NeonAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.distCurve = null;
    this.muted = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmMode = 'street'; // 'street' | 'boss'
  }

  ensureContext() {
    if (this.ctx) return this.ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.42;
      this.master.connect(this.ctx.destination);
      this.noiseBuf = this.buildNoiseBuffer(this.ctx);
      this.distCurve = this.buildDistortionCurve(42);
      return this.ctx;
    } catch {
      return null;
    }
  }

  buildNoiseBuffer(ctx) {
    const len = Math.floor(ctx.sampleRate * 0.45);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  buildDistortionCurve(amount) {
    const n = 256;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((Math.PI + amount) * x) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  setMuted(next) {
    this.muted = Boolean(next);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.02);
    }
  }

  isMuted() {
    return this.muted;
  }

  playTone(freq, endFreq, dur, type = 'sawtooth', gainPeak = 0.25, delay = 0) {
    const ctx = this.ctx;
    if (!ctx || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playNoise(dur, filterFreq, q = 1.2, gainPeak = 0.26, delay = 0) {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuf || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainPeak, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  playPowerChord(rootFreq, dur, gainPeak = 0.22, delay = 0) {
    const ctx = this.ctx;
    if (!ctx || this.muted || ctx.state !== 'running') return;
    const now = ctx.currentTime + delay;
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.distCurve;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2600, now);
    lp.frequency.exponentialRampToValueAtTime(720, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    shaper.connect(lp);
    lp.connect(g);
    g.connect(this.master);

    // Root + fifth + octave power chord
    [1, 1.498, 2].forEach((ratio) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(rootFreq * ratio, now);
      osc.connect(shaper);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    });
  }

  playEvent(ev) {
    if (!ev || this.muted) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;

    switch (ev.kind) {
      case 'whoosh':
        this.playNoise(0.08, 1750, 1.8, 0.14);
        break;
      case 'punch':
        this.playTone(170, 52, 0.09, 'triangle', 0.36);
        this.playNoise(0.075, 1150, 1.1, 0.28);
        break;
      case 'kick':
        this.playTone(230, 60, 0.12, 'sawtooth', 0.30);
        this.playNoise(0.095, 1650, 1.4, 0.30);
        break;
      case 'jump':
        this.playTone(220, 490, 0.13, 'triangle', 0.18);
        break;
      case 'dash':
        this.playNoise(0.13, 2100, 1.2, 0.22);
        this.playTone(340, 150, 0.13, 'sawtooth', 0.16);
        break;
      case 'grab':
        this.playTone(145, 220, 0.08, 'square', 0.18);
        break;
      case 'throw':
        this.playNoise(0.14, 1300, 1.0, 0.22);
        this.playTone(320, 110, 0.18, 'triangle', 0.24);
        break;
      case 'guitar_swing':
        this.playPowerChord(116.5, 0.22, 0.18);
        break;
      case 'guitar_smash':
        this.playPowerChord(87.3, 0.34, 0.28);
        this.playTone(145, 42, 0.18, 'triangle', 0.38);
        this.playNoise(0.13, 950, 0.9, 0.28);
        break;
      case 'guitar_special':
        // Screaming electric power chord + lightning crackle arpeggio + sub drop!
        this.playPowerChord(174.6, 0.62, 0.32);
        this.playPowerChord(87.3, 0.55, 0.28, 0.05);
        this.playTone(130, 36, 0.42, 'sine', 0.44);
        this.playNoise(0.32, 3400, 2.2, 0.34);
        [698, 880, 1046, 1396, 1760].forEach((f, idx) => {
          this.playTone(f, f * 0.72, 0.09, 'square', 0.14, idx * 0.045);
        });
        break;
      case 'prop_break':
        this.playNoise(0.19, 2200, 0.8, 0.32);
        this.playTone(260, 72, 0.16, 'square', 0.22);
        break;
      case 'pickup':
        this.playTone(523.25, 523.25, 0.08, 'triangle', 0.20, 0);
        this.playTone(659.25, 659.25, 0.09, 'triangle', 0.20, 0.065);
        this.playTone(1046.5, 1046.5, 0.14, 'triangle', 0.22, 0.13);
        break;
      case 'player_hurt':
        this.playTone(190, 68, 0.18, 'sawtooth', 0.30);
        this.playNoise(0.12, 760, 1.0, 0.24);
        break;
      case 'revive':
        [261, 329, 392, 523].forEach((f, i) => this.playTone(f, f * 1.02, 0.16, 'sawtooth', 0.18, i * 0.06));
        break;
      case 'enemy_ko':
        this.playTone(210, 58, 0.24, 'sawtooth', 0.26);
        this.playNoise(0.14, 920, 0.8, 0.24);
        break;
      case 'boss_intro':
      case 'boss_surge':
        this.setMode('boss');
        this.playPowerChord(65.4, 0.48, 0.26);
        this.playTone(440, 220, 0.32, 'sawtooth', 0.18, 0.12);
        break;
      case 'boss_ko':
        this.playPowerChord(87.3, 0.72, 0.32);
        this.playNoise(0.45, 1200, 0.7, 0.35);
        break;
      case 'go_arrow':
        this.playTone(587.3, 587.3, 0.09, 'square', 0.15, 0);
        this.playTone(880, 880, 0.16, 'square', 0.17, 0.10);
        break;
      case 'no_rage':
        this.playTone(150, 110, 0.11, 'square', 0.15);
        break;
      case 'victory':
        [349.2, 440, 523.25, 698.46].forEach((f, i) => {
          this.playPowerChord(f * 0.5, 0.32, 0.18, i * 0.12);
        });
        break;
      case 'game_over':
        [293.6, 261.6, 220, 174.6].forEach((f, i) => {
          this.playTone(f, f * 0.94, 0.22, 'sawtooth', 0.18, i * 0.14);
        });
        break;
      default:
        break;
    }
  }

  setMode(mode) {
    this.bgmMode = mode === 'boss' ? 'boss' : 'street';
  }

  startBgm(mode = 'street') {
    this.bgmMode = mode === 'boss' ? 'boss' : 'street';
    if (this.bgmTimer) return;
    this.bgmStep = 0;

    // 120 BPM 16th-note Streets of Rage inspired synthwave bass groove!
    const streetBass = [
      43.65, 43.65, 87.31, 43.65, 51.91, 43.65, 58.27, 65.41,
      43.65, 43.65, 87.31, 43.65, 65.41, 58.27, 51.91, 49.00,
    ];
    const bossBass = [
      43.65, 87.31, 43.65, 92.50, 43.65, 87.31, 65.41, 58.27,
      43.65, 87.31, 51.91, 103.8, 58.27, 65.41, 77.78, 65.41,
    ];
    const leadStab = [349.23, 0, 0, 415.3, 0, 0, 523.25, 0, 466.16, 0, 0, 415.3, 392.0, 0, 349.23, 0];

    this.bgmTimer = window.setInterval(() => {
      if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
      const idx = this.bgmStep % 16;
      const bassNotes = this.bgmMode === 'boss' ? bossBass : streetBass;
      const note = bassNotes[idx];

      // Driving synthwave sawtooth bass
      this.playTone(note, note * 0.99, 0.11, 'sawtooth', 0.12);

      // Punchy 80s electronic kick on beats 1, 2, 3, 4
      if (idx % 4 === 0) {
        this.playTone(128, 38, 0.10, 'sine', 0.24);
      }
      // Gated synthwave snare on beats 2 & 4
      if (idx === 4 || idx === 12) {
        this.playNoise(0.11, 1450, 0.9, 0.16);
      }
      // Crisp offbeat hi-hat
      if (idx % 2 === 1) {
        this.playNoise(0.035, 6800, 2.0, 0.055);
      }
      // Neon synth lead accents on alternate bars
      if (Math.floor(this.bgmStep / 16) % 2 === 1 && leadStab[idx] > 0) {
        this.playTone(leadStab[idx], leadStab[idx], 0.14, 'square', 0.055);
      }

      this.bgmStep++;
    }, 125);
  }

  stopBgm() {
    if (this.bgmTimer) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}
