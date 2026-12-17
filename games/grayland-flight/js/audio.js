/* Grayland: Noir Wings — Procedural Web Audio Engine */
(function () {
  'use strict';

  function createAudioEngine() {
    var ctx = null;
    var masterGain = null;
    var rainGain = null;
    var rainFilter = null;
    var windGain = null;
    var windFilter = null;
    var noiseBuffer = null;
    var rainSource = null;
    var windSource = null;
    var muted = false;
    var ambienceStarted = false;
    var lastWarnTime = 0;
    var lastLaserTime = 0;
    var lastCrowTime = 0;

    function ensureContext() {
      if (ctx) {
        if (ctx.state === 'suspended') {
          try {
            ctx.resume();
          } catch (_) {
            /* ignore autoplay restrictions */
          }
        }
        return ctx;
      }

      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;

      try {
        ctx = new AudioCtx();
        masterGain = ctx.createGain();
        masterGain.gain.value = muted ? 0 : 0.72;
        masterGain.connect(ctx.destination);
        noiseBuffer = buildNoiseBuffer(ctx, 3.0);
        return ctx;
      } catch (_) {
        ctx = null;
        return null;
      }
    }

    function buildNoiseBuffer(audioCtx, durationSec) {
      var length = Math.floor(audioCtx.sampleRate * durationSec);
      var buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
      var data = buffer.getChannelData(0);
      var b0 = 0;
      var b1 = 0;
      var b2 = 0;
      for (var i = 0; i < length; i++) {
        var white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.14) * 0.75));
      }
      return buffer;
    }

    function startAmbience() {
      var audioCtx = ensureContext();
      if (!audioCtx || ambienceStarted || !noiseBuffer) return;

      try {
        // Soft slanted rain bed
        rainSource = audioCtx.createBufferSource();
        rainSource.buffer = noiseBuffer;
        rainSource.loop = true;

        rainFilter = audioCtx.createBiquadFilter();
        rainFilter.type = 'bandpass';
        rainFilter.frequency.value = 1550;
        rainFilter.Q.value = 0.7;

        rainGain = audioCtx.createGain();
        rainGain.gain.value = 0.0001;

        rainSource.connect(rainFilter);
        rainFilter.connect(rainGain);
        rainGain.connect(masterGain);
        rainSource.start();

        // Low noir storm wind bed
        windSource = audioCtx.createBufferSource();
        windSource.buffer = noiseBuffer;
        windSource.loop = true;
        windSource.playbackRate.value = 0.45;

        windFilter = audioCtx.createBiquadFilter();
        windFilter.type = 'lowpass';
        windFilter.frequency.value = 260;
        windFilter.Q.value = 1.4;

        windGain = audioCtx.createGain();
        windGain.gain.value = 0.0001;

        windSource.connect(windFilter);
        windFilter.connect(windGain);
        windGain.connect(masterGain);
        windSource.start();

        var now = audioCtx.currentTime;
        rainGain.gain.exponentialRampToValueAtTime(0.085, now + 0.8);
        windGain.gain.exponentialRampToValueAtTime(0.11, now + 1.0);
        ambienceStarted = true;
      } catch (_) {
        /* ignore */
      }
    }

    function unlock() {
      ensureContext();
      startAmbience();
    }

    function setAtmosphere(zoneIndex, sunlit) {
      if (!ctx || !ambienceStarted || !rainGain || !rainFilter || !windGain || !windFilter) return;
      var now = ctx.currentTime;
      var targetRain = sunlit ? 0.012 : (zoneIndex === 3 ? 0.115 : zoneIndex === 1 ? 0.068 : 0.088);
      var targetRainFreq = sunlit ? 2400 : (zoneIndex === 1 ? 1120 : zoneIndex === 2 ? 1680 : 1550);
      var targetWind = sunlit ? 0.055 : (zoneIndex === 3 ? 0.15 : zoneIndex === 2 ? 0.125 : 0.1);
      var targetWindFreq = sunlit ? 360 : (zoneIndex === 1 ? 190 : 280);

      rainGain.gain.setTargetAtTime(targetRain, now, 0.35);
      rainFilter.frequency.setTargetAtTime(targetRainFreq, now, 0.35);
      windGain.gain.setTargetAtTime(targetWind, now, 0.35);
      windFilter.frequency.setTargetAtTime(targetWindFreq, now, 0.35);
    }

    function setMuted(nextMuted) {
      muted = Boolean(nextMuted);
      if (ctx && masterGain) {
        masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.04);
      }
      return muted;
    }

    function toggleMute() {
      return setMuted(!muted);
    }

    function isMuted() {
      return muted;
    }

    function playFlap() {
      var audioCtx = ensureContext();
      if (!audioCtx || muted || !noiseBuffer) return;
      startAmbience();

      var now = audioCtx.currentTime;
      // Feathered air whoosh
      var src = audioCtx.createBufferSource();
      src.buffer = noiseBuffer;
      var filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(680, now);
      filter.frequency.exponentialRampToValueAtTime(240, now + 0.13);
      filter.Q.value = 1.3;

      var gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      src.start(now, Math.random() * 1.4, 0.16);

      // Soft wing body pulse
      var osc = audioCtx.createOscillator();
      var oscGain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(86, now + 0.09);
      oscGain.gain.setValueAtTime(0.075, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.connect(oscGain);
      oscGain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.11);
    }

    function playOrb(combo) {
      var audioCtx = ensureContext();
      if (!audioCtx || muted) return;
      startAmbience();

      var scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
      var idx = Math.max(0, Math.min(scale.length - 1, (combo || 0) % scale.length));
      var baseFreq = scale[idx];
      var now = audioCtx.currentTime;

      var osc = audioCtx.createOscillator();
      var over = audioCtx.createOscillator();
      var gain = audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, now);
      over.type = 'triangle';
      over.frequency.setValueAtTime(baseFreq * 2, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      var overGain = audioCtx.createGain();
      overGain.gain.value = 0.25;

      osc.connect(gain);
      over.connect(overGain);
      overGain.connect(gain);
      gain.connect(masterGain);

      osc.start(now);
      over.start(now);
      osc.stop(now + 0.3);
      over.stop(now + 0.3);
    }

    function playFeather() {
      var audioCtx = ensureContext();
      if (!audioCtx || muted) return;
      startAmbience();

      var now = audioCtx.currentTime;
      var notes = [587.33, 880.0, 1174.66, 1479.98]; // Golden harp D-A-D-F#
      for (var i = 0; i < notes.length; i++) {
        var t = now + i * 0.055;
        var osc = audioCtx.createOscillator();
        var gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(notes[i], t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.14 - i * 0.018, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.56);

        osc.connect(gain);
        gain.connect(masterGain);
        osc.start(t);
        osc.stop(t + 0.6);
      }
    }

    function playDash() {
      var audioCtx = ensureContext();
      if (!audioCtx || muted || !noiseBuffer) return;
      startAmbience();

      var now = audioCtx.currentTime;
      // Luminous wind-slice breeze
      var src = audioCtx.createBufferSource();
      src.buffer = noiseBuffer;

      var filter = audioCtx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(2400, now + 0.14);
      filter.frequency.exponentialRampToValueAtTime(700, now + 0.36);
      filter.Q.value = 2.0;

      var nGain = audioCtx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.32, now + 0.03);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(masterGain);
      src.start(now, Math.random() * 1.1, 0.4);

      // Luminous fifth shimmer
      var freqs = [440, 659.25];
      for (var i = 0; i < freqs.length; i++) {
        var osc = audioCtx.createOscillator();
        var g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freqs[i], now);
        osc.frequency.exponentialRampToValueAtTime(freqs[i] * 1.25, now + 0.28);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.09, now + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 0.36);
      }
    }

    function playSearchlightWarn() {
      var audioCtx = ensureContext();
      if (!audioCtx || muted) return;
      var now = audioCtx.currentTime;
      if (now - lastWarnTime < 0.24) return;
      lastWarnTime = now;

      var osc = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(310, now);
      osc.frequency.linearRampToValueAtTime(440, now + 0.12);

      var filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      osc.connect(filter);
      filter.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    function playLaserHum() {
      var audioCtx = ensureContext();
      if (!audioCtx || muted) return;
      var now = audioCtx.currentTime;
      if (now - lastLaserTime < 0.32) return;
      lastLaserTime = now;

      var osc = audioCtx.createOscillator();
      var filter = audioCtx.createBiquadFilter();
      var g = audioCtx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.linearRampToValueAtTime(195, now + 0.18);

      filter.type = 'bandpass';
      filter.frequency.value = 840;
      filter.Q.value = 3.2;

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      osc.connect(filter);
      filter.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.26);
    }

    function playCrowCaw() {
      var audioCtx = ensureContext();
      if (!audioCtx || muted) return;
      var now = audioCtx.currentTime;
      if (now - lastCrowTime < 0.35) return;
      lastCrowTime = now;

      var osc = audioCtx.createOscillator();
      var lfo = audioCtx.createOscillator();
      var lfoGain = audioCtx.createGain();
      var filter = audioCtx.createBiquadFilter();
      var g = audioCtx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(760, now);
      osc.frequency.exponentialRampToValueAtTime(490, now + 0.26);

      lfo.frequency.value = 34;
      lfoGain.gain.value = 42;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1350, now);
      filter.frequency.exponentialRampToValueAtTime(860, now + 0.26);
      filter.Q.value = 2.6;

      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.connect(filter);
      filter.connect(g);
      g.connect(masterGain);

      osc.start(now);
      lfo.start(now);
      osc.stop(now + 0.3);
      lfo.stop(now + 0.3);
    }

    function playCrowVanish() {
      var audioCtx = ensureContext();
      if (!audioCtx || muted) return;
      var now = audioCtx.currentTime;
      var notes = [659.25, 987.77, 1318.51];
      for (var i = 0; i < notes.length; i++) {
        var t = now + i * 0.032;
        var osc = audioCtx.createOscillator();
        var g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(notes[i], t);
        g.gain.setValueAtTime(0.11, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(t);
        osc.stop(t + 0.26);
      }
    }

    function playHit() {
      var audioCtx = ensureContext();
      if (!audioCtx || muted) return;
      startAmbience();

      var now = audioCtx.currentTime;
      var osc = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.24);

      var filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;

      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.connect(filter);
      filter.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.3);
    }

    function playZoneEnter() {
      var audioCtx = ensureContext();
      if (!audioCtx || muted) return;
      var now = audioCtx.currentTime;
      var chord = [196.0, 293.66, 349.23, 440.0];
      for (var i = 0; i < chord.length; i++) {
        var osc = audioCtx.createOscillator();
        var g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(chord[i], now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.06, now + 0.25);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 1.35);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 1.4);
      }
    }

    function playReunion() {
      var audioCtx = ensureContext();
      if (!audioCtx || muted) return;
      startAmbience();

      var now = audioCtx.currentTime;
      // Radiant major-9th dawn chord + harp shimmer
      var pad = [261.63, 329.63, 392.0, 493.88, 587.33];
      for (var i = 0; i < pad.length; i++) {
        var osc = audioCtx.createOscillator();
        var g = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(pad[i], now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.085, now + 0.22);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 2.5);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(now);
        osc.stop(now + 2.6);
      }

      var harp = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
      for (var j = 0; j < harp.length; j++) {
        var t = now + 0.08 + j * 0.09;
        var hOsc = audioCtx.createOscillator();
        var hGain = audioCtx.createGain();
        hOsc.type = 'sine';
        hOsc.frequency.setValueAtTime(harp[j], t);
        hGain.gain.setValueAtTime(0.001, t);
        hGain.gain.linearRampToValueAtTime(0.11, t + 0.02);
        hGain.gain.exponentialRampToValueAtTime(0.0008, t + 1.15);
        hOsc.connect(hGain);
        hGain.connect(masterGain);
        hOsc.start(t);
        hOsc.stop(t + 1.2);
      }
    }

    function playGameOver() {
      var audioCtx = ensureContext();
      if (!audioCtx || muted) return;
      var now = audioCtx.currentTime;
      var notes = [329.63, 293.66, 246.94, 196.0];
      for (var i = 0; i < notes.length; i++) {
        var t = now + i * 0.14;
        var osc = audioCtx.createOscillator();
        var g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(notes[i], t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.09, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.6);
        osc.connect(g);
        g.connect(masterGain);
        osc.start(t);
        osc.stop(t + 0.65);
      }
    }

    return {
      unlock: unlock,
      setAtmosphere: setAtmosphere,
      setMuted: setMuted,
      toggleMute: toggleMute,
      isMuted: isMuted,
      playFlap: playFlap,
      playOrb: playOrb,
      playFeather: playFeather,
      playDash: playDash,
      playSearchlightWarn: playSearchlightWarn,
      playLaserHum: playLaserHum,
      playCrowCaw: playCrowCaw,
      playCrowVanish: playCrowVanish,
      playHit: playHit,
      playZoneEnter: playZoneEnter,
      playReunion: playReunion,
      playGameOver: playGameOver
    };
  }

  window.GraylandAudio = { create: createAudioEngine };
})();
