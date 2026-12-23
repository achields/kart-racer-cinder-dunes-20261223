// Procedural WebAudio: engine hum, item chimes, countdown
// beeps and the finish fanfare. No audio files, everything is
// synthesised, and nothing starts until the first user gesture
// (browser autoplay rules), so the menu is silent until a key
// or click lands.
'use strict';

const Audio2 = (() => {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    return true;
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, t + seconds);
    }
    gain.gain.setValueAtTime(volume || 0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  function noise(seconds, volume) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds,
      ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = volume || 0.12;
    src.connect(gain).connect(ctx.destination);
    src.start(t);
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      return muted;
    },
    engine(speedRatio, drifting) {
      if (!ctx || muted || !engineOsc) return;
      const t = ctx.currentTime;
      const freq = 55 + Math.abs(speedRatio) * 165 +
        (drifting ? 26 : 0);
      engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
      engineGain.gain.setTargetAtTime(
        speedRatio === 0 ? 0.012 : 0.045, t, 0.09);
    },
    engineOff() {
      if (engineGain && ctx) {
        engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
      }
    },
    countBeep(final) {
      tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.14);
    },
    pickup() { tone(660, 0.12, 'sine', 0.16, 990); },
    roulette() { tone(520, 0.07, 'triangle', 0.10, 700); },
    boost() { noise(0.35, 0.10); tone(220, 0.35, 'sawtooth', 0.08, 660); },
    shield() { tone(392, 0.25, 'sine', 0.14, 587); },
    slip() { tone(700, 0.4, 'sine', 0.16, 180); },
    bump() { noise(0.12, 0.14); },
    lap() { tone(784, 0.16, 'triangle', 0.16); },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => {
        setTimeout(() => tone(f, 0.34, 'triangle', 0.18), i * 150);
      });
    },
  };
})();
