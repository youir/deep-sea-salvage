/* Short synthesized cues. The page can load offline and stays silent until a user gesture. */
(() => {
  'use strict';
  let context = null, enabled = true;
  const active = new Set();
  // Delay, starting pitch, duration, peak gain, ending pitch, optional waveform.
  const sounds = {
    ui:     [[0,600,.060,.105,820,'triangle']],
    drop:   [[0,330,.095,.12,160,'triangle'],[.055,500,.13,.06,148],[.15,200,.08,.07,110]],
    miss:   [[0,230,.13,.12,160,'triangle'],[.105,155,.24,.13,84,'triangle']],
    catch:  [[0,175,.058,.14,90,'triangle'],[.032,530,.105,.105,660],[.10,880,.16,.09]],
    win:    [[0,523,.14,.10,523,'triangle'],[.075,659,.15,.10],[.15,784,.17,.10],[.225,1047,.32,.09]],
    sonar:  [[0,1175,.55,.106,1166],[.031,587,.33,.047],[.265,1175,.40,.041,1166],[.47,1175,.32,.022]],
    magnet: [[0,165,.21,.1,494,'triangle'],[.075,330,.21,.09,660],[.19,494,.22,.08],[.22,740,.25,.054]],
    finish: [[0,392,.18,.11,392,'triangle'],[.105,523,.2,.105],[.21,659,.24,.098],[.32,784,.32,.089],
             [.43,1047,.49,.085],[.43,523,.48,.067,'triangle']]
  };
  function unlock() {
    if (!enabled) return;
    try {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return;
      if (!context || context.state==='closed') context = new AC();
      if (context.state !== 'running' && context.resume) {
        const ready = context.resume();
        if (ready && typeof ready.catch==='function') ready.catch(()=>{});
      }
    } catch (_) { /* Web views may block audio contexts. Gameplay continues. */ }
  }
  function release(v) {
    active.delete(v);
    try { v.osc.disconnect(); } catch (_) {}
    try { v.gain.disconnect(); } catch (_) {}
  }
  function setEnabled(on) {
    enabled=!!on;
    if (!enabled) {
      for (const v of active) {
        try { v.osc.stop(); } catch (_) {}
        release(v);
      }
    }
  }
  function note(start, [delay,hz,length,peak,end=hz,wave='sine']) {
    if (active.size>=18) return;
    const v = {};
    try {
      const a=start+delay, b=a+length;
      v.osc=context.createOscillator();
      v.gain=context.createGain();
      v.osc.type=wave;
      v.osc.frequency.setValueAtTime(hz,a);
      if (end!==hz) v.osc.frequency.exponentialRampToValueAtTime(end,b);
      const level=v.gain.gain;
      level.setValueAtTime(0,a);
      level.linearRampToValueAtTime(peak,a+.006);
      level.exponentialRampToValueAtTime(.0001,b);
      v.osc.connect(v.gain);
      v.gain.connect(context.destination);
      v.osc.onended=()=>release(v);
      active.add(v);
      v.osc.start(a);
      v.osc.stop(b+.005);
    } catch (_) {
      try { v.osc.stop(); } catch (_) {}
      release(v);
    }
  }
  function play(name) {
    if (!enabled || !context || typeof name!=='string') return;
    try {
      if (context.state==='closed' || !Object.prototype.hasOwnProperty.call(sounds,name)) return;
      const start=context.currentTime+.004;
      for (const n of sounds[name]) note(start,n);
    } catch (_) { /* Audio is optional on embedded clients. */ }
  }
  globalThis.SeaAudio={unlock,setEnabled,play};
})();
