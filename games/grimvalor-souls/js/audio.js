// Grimvalor: Dark Citadel — Procedural Web Audio Combat SFX Synthesizer

export function createAudio() {
  let ctx = null;
  let masterGain = null;
  let noiseBuffer = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    try {
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = 0.55;
        masterGain.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') {
        const p = ctx.resume();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
      if (!noiseBuffer && ctx) {
        const len = Math.floor(ctx.sampleRate * 0.8);
        noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      }
      return ctx;
    } catch {
      return null;
    }
  }

  function unlock() {
    ensureContext();
  }

  function setMuted(next) {
    muted = Boolean(next);
    try {
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.015);
      }
    } catch {
      // ignore suspended audio errors
    }
    return muted;
  }

  function toggleMute() {
    return setMuted(!muted);
  }

  function isMuted() {
    return muted;
  }

  function tone(type, freqStart, freqEnd, duration, peakGain, delay = 0) {
    const c = ensureContext();
    if (!c || !masterGain || c.state !== 'running') return;
    try {
      const t = c.currentTime + delay;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freqStart), t);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
      }
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peakGain, t + Math.min(0.014, duration * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(t);
      osc.stop(t + duration + 0.02);
    } catch {
      // ignore
    }
  }

  function noise(filterType, freqStart, freqEnd, q, duration, peakGain, delay = 0) {
    const c = ensureContext();
    if (!c || !masterGain || !noiseBuffer || c.state !== 'running') return;
    try {
      const t = c.currentTime + delay;
      const src = c.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = c.createBiquadFilter();
      filter.type = filterType;
      filter.Q.value = q;
      filter.frequency.setValueAtTime(Math.max(40, freqStart), t);
      if (freqEnd !== freqStart) {
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + duration);
      }
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peakGain, t + Math.min(0.015, duration * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
      src.connect(filter);
      filter.connect(g);
      g.connect(masterGain);
      src.start(t);
      src.stop(t + duration + 0.02);
    } catch {
      // ignore
    }
  }

  function slash(step = 1, empowered = false) {
    const base = step === 1 ? 1550 : step === 2 ? 1850 : 1280;
    const end = step === 3 ? 240 : 380;
    noise('bandpass', base, end, 1.8, step === 3 ? 0.19 : 0.13, step === 3 ? 0.34 : 0.26);
    tone('triangle', step === 2 ? 520 : 410, 140, 0.11, 0.12);
    if (empowered) {
      tone('sawtooth', 880, 260, 0.22, 0.16);
      tone('sine', 1320, 660, 0.24, 0.14, 0.015);
      noise('highpass', 2400, 700, 1.1, 0.2, 0.22);
    }
  }

  function heavyCleave() {
    tone('sawtooth', 165, 48, 0.34, 0.24);
    tone('triangle', 340, 92, 0.26, 0.18, 0.02);
    noise('bandpass', 1900, 220, 1.2, 0.29, 0.42);
    noise('lowpass', 620, 140, 0.9, 0.32, 0.3, 0.03);
  }

  function hit(heavy = false) {
    tone('sine', heavy ? 140 : 185, 42, heavy ? 0.16 : 0.1, heavy ? 0.34 : 0.22);
    noise('bandpass', heavy ? 1200 : 1600, 320, 1.4, heavy ? 0.14 : 0.09, heavy ? 0.28 : 0.18);
  }

  function shieldClang() {
    tone('square', 920, 810, 0.18, 0.14);
    tone('triangle', 1420, 1290, 0.24, 0.16);
    tone('sine', 2180, 1890, 0.28, 0.11);
    noise('highpass', 3000, 1400, 2.0, 0.09, 0.2);
  }

  function guardBreak() {
    tone('sawtooth', 620, 110, 0.3, 0.22);
    tone('triangle', 1360, 420, 0.24, 0.18);
    noise('bandpass', 2800, 360, 1.1, 0.26, 0.34);
  }

  function dodge() {
    noise('bandpass', 950, 290, 1.5, 0.16, 0.24);
    tone('sine', 240, 110, 0.12, 0.09);
  }

  function perfectDodge() {
    tone('sine', 180, 56, 0.36, 0.26);
    tone('sine', 740, 1110, 0.32, 0.18, 0.01);
    tone('triangle', 1110, 1480, 0.42, 0.15, 0.04);
    noise('highpass', 2200, 550, 1.8, 0.26, 0.2);
  }

  function enemyTelegraph() {
    tone('sine', 660, 990, 0.12, 0.09);
    tone('triangle', 1320, 1080, 0.09, 0.06, 0.03);
  }

  function enemyDeath() {
    tone('sine', 155, 36, 0.28, 0.28);
    noise('bandpass', 1800, 260, 0.9, 0.32, 0.3);
    noise('highpass', 3200, 900, 1.0, 0.22, 0.18, 0.04);
  }

  function soulPickup() {
    tone('sine', 784, 1175, 0.14, 0.12);
    tone('triangle', 1175, 1568, 0.16, 0.09, 0.04);
  }

  function flaskHeal() {
    tone('sine', 440, 660, 0.26, 0.15);
    tone('sine', 554, 880, 0.3, 0.13, 0.06);
    tone('triangle', 660, 1320, 0.36, 0.12, 0.12);
    noise('bandpass', 1600, 3200, 2.2, 0.22, 0.08);
  }

  function playerHurt() {
    tone('sawtooth', 150, 52, 0.22, 0.26);
    noise('lowpass', 720, 180, 1.1, 0.18, 0.26);
  }

  function bossSlam() {
    tone('sine', 120, 26, 0.48, 0.42);
    tone('sawtooth', 95, 32, 0.36, 0.22);
    noise('lowpass', 880, 120, 0.8, 0.44, 0.4);
  }

  function bossEmberWave() {
    tone('sawtooth', 260, 90, 0.34, 0.18);
    noise('bandpass', 2100, 480, 1.0, 0.36, 0.32);
  }

  function bossPhase2() {
    tone('sawtooth', 110, 92, 0.72, 0.24);
    tone('sawtooth', 165, 138, 0.72, 0.18, 0.04);
    tone('triangle', 220, 277, 0.6, 0.14, 0.08);
    noise('lowpass', 950, 220, 1.0, 0.55, 0.26);
  }

  function jump() {
    noise('bandpass', 620, 1180, 1.5, 0.09, 0.12);
    tone('sine', 180, 310, 0.09, 0.08);
  }

  function land() {
    tone('sine', 95, 45, 0.08, 0.12);
    noise('lowpass', 380, 120, 1.0, 0.07, 0.1);
  }

  function zoneClear() {
    tone('triangle', 330, 330, 0.32, 0.15, 0);
    tone('triangle', 440, 440, 0.34, 0.15, 0.1);
    tone('sine', 659, 659, 0.55, 0.16, 0.2);
  }

  function victory() {
    const notes = [293.66, 369.99, 440, 587.33];
    notes.forEach((f, i) => {
      tone('triangle', f, f, 0.65, 0.16, i * 0.11);
      tone('sine', f * 2, f * 2, 0.5, 0.07, i * 0.11 + 0.02);
    });
  }

  function defeat() {
    const notes = [220, 196, 174.61, 146.83];
    notes.forEach((f, i) => {
      tone('sawtooth', f, f * 0.94, 0.45, 0.13, i * 0.14);
    });
  }

  return {
    unlock,
    setMuted,
    toggleMute,
    isMuted,
    slash,
    heavyCleave,
    hit,
    shieldClang,
    guardBreak,
    dodge,
    perfectDodge,
    enemyTelegraph,
    enemyDeath,
    soulPickup,
    flaskHeal,
    playerHurt,
    bossSlam,
    bossEmberWave,
    bossPhase2,
    jump,
    land,
    zoneClear,
    victory,
    defeat,
  };
}
