// Yomi Blade — Procedural Web Audio Samurai Cinema Soundscape
// Synthesizes katana whooshes, metallic steel-on-steel parry clangs, rain ambience,
// wayside shrine bronze chimes, taiko war-drums, and shakuhachi-like pentatonic drones.

export class YomiAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.rainGain = null;
    this.rainSource = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.active = false;
    this.mode = 'ambient'; // ambient | duel | boss
    this.beatTimer = null;
    this.beatStep = 0;
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.72;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(2.0);
      this.startRainBed();
      return true;
    } catch {
      return false;
    }
  }

  createNoiseBuffer(seconds) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(1, len, rate);
    const ch = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      ch[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.22) * 0.9));
    }
    return buf;
  }

  startRainBed() {
    if (!this.ctx || !this.noiseBuffer || this.rainSource) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 650;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3400;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.0001;

    src.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(this.master);
    src.start();

    this.rainSource = src;
    this.rainGain = gain;
  }

  unlock() {
    if (!this.ensureContext()) return;
    this.updateAtmosphere();
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
  }

  setActive(active, mode = this.mode) {
    this.active = Boolean(active);
    this.mode = mode;
    this.updateAtmosphere();
  }

  setMode(mode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.updateAtmosphere();
  }

  updateAtmosphere() {
    if (!this.ctx || !this.rainGain) return;
    const now = this.ctx.currentTime;
    const rainTarget = this.active && !this.muted ? (this.mode === 'boss' ? 0.095 : 0.125) : 0.0001;
    this.rainGain.gain.setTargetAtTime(rainTarget, now, 0.22);

    if (this.active && !this.beatTimer) {
      this.beatTimer = window.setInterval(() => this.tickAtmosphere(), 680);
    } else if (!this.active && this.beatTimer) {
      window.clearInterval(this.beatTimer);
      this.beatTimer = null;
    }
  }

  tickAtmosphere() {
    if (!this.active || this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const step = this.beatStep++;

    // Deep Taiko war drum pattern (intensifies in boss duel!)
    const boss = this.mode === 'boss';
    if (boss) {
      if (step % 4 === 0) this.playTaiko(72, 0.22);
      else if (step % 4 === 2) this.playTaiko(88, 0.14);
      else if (step % 8 === 7) this.playTaiko(104, 0.11);
    } else if (step % 8 === 0) {
      this.playTaiko(64, 0.13);
    } else if (step % 8 === 5) {
      this.playTaiko(78, 0.075);
    }

    // Haunting shakuhachi-like Japanese Hirajoshi pentatonic breath drone (D, Eb, G, A, Bb)
    if (step % 6 === 0) {
      const notes = boss ? [146.83, 155.56, 220.0, 233.08, 293.66] : [146.83, 196.0, 220.0, 293.66, 311.13];
      const freq = notes[(Math.floor(step / 6) * 3) % notes.length];
      this.playShakuhachiDrone(freq, boss ? 2.4 : 3.2, boss ? 0.052 : 0.042);
    }
  }

  playTaiko(baseFreq = 72, vol = 0.2) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * 1.65, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.62, now + 0.34);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  playShakuhachiDrone(freq, duration = 2.8, vol = 0.045) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const vib = this.ctx.createOscillator();
    const vibGain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 0.985, now);
    osc.frequency.linearRampToValueAtTime(freq, now + 0.32);

    vib.frequency.value = 4.6;
    vibGain.gain.value = freq * 0.012;
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    filter.type = 'bandpass';
    filter.frequency.value = freq * 2.1;
    filter.Q.value = 2.6;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.55);
    gain.gain.setValueAtTime(vol * 0.85, now + duration * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    vib.start(now);
    osc.stop(now + duration + 0.05);
    vib.stop(now + duration + 0.05);
  }

  playWhoosh(heavy = false, finisher = false) {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = finisher ? 3.2 : 2.0;
    bp.frequency.setValueAtTime(finisher ? 2600 : heavy ? 900 : 1950, now);
    bp.frequency.exponentialRampToValueAtTime(finisher ? 420 : heavy ? 220 : 480, now + (heavy ? 0.24 : 0.16));

    const gain = this.ctx.createGain();
    const peak = finisher ? 0.34 : heavy ? 0.28 : 0.19;
    const dur = finisher ? 0.28 : heavy ? 0.25 : 0.17;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + dur + 0.04);
  }

  playSteelClang(perfect = true) {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = perfect ? [1180, 1890, 2760, 4120] : [860, 1490, 2320];
    const dur = perfect ? 0.62 : 0.24;

    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f * (1 + (Math.random() - 0.5) * 0.015), now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + dur);

      const amp = (perfect ? 0.14 : 0.075) / (idx * 0.65 + 1);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur * (1 - idx * 0.14));

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    });

    if (perfect) {
      this.playTaiko(62, 0.24);
    }
  }

  playGlint(boss = false) {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(boss ? 1960 : 2420, now);
    osc.frequency.exponentialRampToValueAtTime(boss ? 3120 : 3480, now + 0.11);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(boss ? 0.095 : 0.06, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  playHit(heavy = false, finisher = false) {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(finisher ? 150 : heavy ? 130 : 185, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + (finisher ? 0.28 : 0.15));

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = finisher ? 720 : 540;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(finisher ? 0.28 : heavy ? 0.21 : 0.14, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (finisher ? 0.32 : 0.16));

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.34);

    if (finisher) {
      this.playSteelClang(true);
    }
  }

  playShrineBell() {
    if (!this.ensureContext() || this.muted) return;
    const now = this.ctx.currentTime;
    const partials = [293.66, 587.33, 880.0, 1174.66];
    partials.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11 / (i + 1), now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8 - i * 0.25);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 1.9);
    });
  }

  playEvent(ev) {
    if (!ev || this.muted) return;
    switch (ev.type) {
      case 'slash':
        this.playWhoosh(ev.style === 'heavy' || ev.style === 'light3', ev.style === 'finisher' || ev.style === 'iaijutsu');
        break;
      case 'heavy_windup':
        this.playWhoosh(true, false);
        break;
      case 'parry':
        this.playSteelClang(true);
        break;
      case 'block':
        this.playSteelClang(false);
        break;
      case 'guard_break':
        this.playSteelClang(false);
        this.playTaiko(58, 0.26);
        break;
      case 'hit_light':
        this.playHit(false, false);
        break;
      case 'hit_heavy':
        this.playHit(true, false);
        break;
      case 'finisher_hit':
        this.playHit(true, true);
        break;
      case 'enemy_glint':
        this.playGlint(Boolean(ev.boss));
        break;
      case 'roll':
        this.playWhoosh(false, false);
        break;
      case 'shrine':
        this.playShrineBell();
        break;
      case 'player_hurt':
        this.playHit(true, false);
        break;
      case 'player_death':
        this.playTaiko(48, 0.34);
        break;
      case 'boss_intro':
      case 'boss_phase':
        this.playTaiko(56, 0.32);
        this.playGlint(true);
        break;
      case 'boss_defeated':
      case 'victory':
        this.playShrineBell();
        this.playTaiko(54, 0.28);
        break;
      case 'act_clear':
        this.playShrineBell();
        break;
      default:
        break;
    }
  }
}
