/* Short synthesized cues. The page can load offline and stays silent until a user gesture. */
(() => {
  'use strict';
  let context = null,
    enabled = true;
  const active = new Set();
  // Delay, starting pitch, duration, peak gain, ending pitch, optional waveform.
  const sounds = {
    ui: [[0, 600, 0.06, 0.105, 820, 'triangle']],
    nudge: [
      [0, 145, 0.115, 0.084, 80, 'triangle'],
      [0.016, 284, 0.12, 0.06, 570],
    ],
    // Ascending C major triad. A much shorter octave overtone gives the pins a glassy attack.
    pin1: [
      [0, 523, 0.145, 0.074],
      [0, 1047, 0.05, 0.027],
    ],
    pin2: [
      [0, 659, 0.145, 0.074],
      [0, 1319, 0.05, 0.027],
    ],
    pin3: [
      [0, 784, 0.175, 0.077],
      [0, 1568, 0.062, 0.029],
    ],
    boost: [
      [0, 262, 0.18, 0.078, 523, 'triangle'],
      [0.065, 523, 0.18, 0.069, 784],
      [0.14, 1047, 0.23, 0.052],
    ],
    secret: [
      [0, 392, 0.51, 0.074],
      [0.09, 587, 0.48, 0.058],
      [0.18, 784, 0.49, 0.055],
      [0.27, 1175, 0.58, 0.047],
      [0.39, 988, 0.53, 0.05],
      [0.39, 494, 0.53, 0.038],
    ],
    drop: [
      [0, 330, 0.095, 0.12, 160, 'triangle'],
      [0.055, 500, 0.13, 0.06, 148],
      [0.15, 200, 0.08, 0.07, 110],
    ],
    miss: [
      [0, 230, 0.13, 0.12, 160, 'triangle'],
      [0.105, 155, 0.24, 0.13, 84, 'triangle'],
    ],
    catch: [
      [0, 175, 0.058, 0.14, 90, 'triangle'],
      [0.032, 530, 0.105, 0.105, 660],
      [0.1, 880, 0.16, 0.09],
    ],
    win: [
      [0, 523, 0.14, 0.1, 523, 'triangle'],
      [0.075, 659, 0.15, 0.1],
      [0.15, 784, 0.17, 0.1],
      [0.225, 1047, 0.32, 0.09],
    ],
    sonar: [
      [0, 1175, 0.55, 0.106, 1166],
      [0.031, 587, 0.33, 0.047],
      [0.265, 1175, 0.4, 0.041, 1166],
      [0.47, 1175, 0.32, 0.022],
    ],
    magnet: [
      [0, 165, 0.21, 0.1, 494, 'triangle'],
      [0.075, 330, 0.21, 0.09, 660],
      [0.19, 494, 0.22, 0.08],
      [0.22, 740, 0.25, 0.054],
    ],
    finish: [
      [0, 392, 0.18, 0.11, 392, 'triangle'],
      [0.105, 523, 0.2, 0.105],
      [0.21, 659, 0.24, 0.098],
      [0.32, 784, 0.32, 0.089],
      [0.43, 1047, 0.49, 0.085],
      [0.43, 523, 0.48, 0.067, 'triangle'],
    ],
    alarm: [
      [0, 140, 0.16, 0.14, 92, 'sawtooth'],
      [0.09, 196, 0.19, 0.12, 118, 'sawtooth'],
    ],
    crit: [
      [0, 320, 0.11, 0.13, 880, 'sawtooth'],
      [0.05, 880, 0.16, 0.1, 1320, 'triangle'],
      [0.12, 1568, 0.24, 0.08],
    ],
    heartbeat: [
      [0, 74, 0.12, 0.14, 48, 'triangle'],
      [0.16, 68, 0.16, 0.11, 44, 'triangle'],
    ],
  };
  function unlock() {
    if (!enabled) return;
    try {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return;
      if (!context || context.state === 'closed') context = new AC();
      if (context.state !== 'running' && context.resume) {
        const ready = context.resume();
        if (ready && typeof ready.catch === 'function') ready.catch(() => {});
      }
    } catch (_) {
      /* Web views may block audio contexts. Gameplay continues. */
    }
  }
  function release(v) {
    active.delete(v);
    try {
      v.osc.disconnect();
    } catch (_) {}
    try {
      v.gain.disconnect();
    } catch (_) {}
  }
  function setEnabled(on) {
    enabled = !!on;
    if (!enabled) {
      for (const v of active) {
        try {
          v.osc.stop();
        } catch (_) {}
        release(v);
      }
    }
  }
  function note(start, [delay, hz, length, peak, end = hz, wave = 'sine']) {
    if (active.size >= 18) return;
    const v = {};
    try {
      const a = start + delay,
        b = a + length;
      v.osc = context.createOscillator();
      v.gain = context.createGain();
      v.osc.type = wave;
      v.osc.frequency.setValueAtTime(hz, a);
      if (end !== hz) v.osc.frequency.exponentialRampToValueAtTime(end, b);
      const level = v.gain.gain;
      level.setValueAtTime(0, a);
      level.linearRampToValueAtTime(peak, a + 0.006);
      level.exponentialRampToValueAtTime(0.0001, b);
      v.osc.connect(v.gain);
      v.gain.connect(context.destination);
      v.osc.onended = () => release(v);
      active.add(v);
      v.osc.start(a);
      v.osc.stop(b + 0.005);
    } catch (_) {
      try {
        v.osc.stop();
      } catch (_) {}
      release(v);
    }
  }
  function play(name) {
    if (!enabled || !context || typeof name !== 'string') return;
    try {
      if (context.state === 'closed' || !Object.prototype.hasOwnProperty.call(sounds, name)) return;
      const start = context.currentTime + 0.004;
      for (const n of sounds[name]) note(start, n);
    } catch (_) {
      /* Audio is optional on embedded clients. */
    }
  }
  globalThis.SeaAudio = { unlock, setEnabled, play };
})();
