// All sound is synthesised with WebAudio: no audio files ship with the game.
// The context is created on the first user gesture (browsers block it before).

export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c || !master) return;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    osc.connect(g);
    g.connect(master);
    osc.start();
    osc.stop(c.currentTime + dur + 0.02);
  }

  function noise(dur, vol, filterFreq) {
    const c = ensure();
    if (!c || !master) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start();
  }

  return {
    /** Call from any key/click handler so later sounds are allowed. */
    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume().catch(() => {});
    },
    kick() {
      tone(140, 0.09, 'sine', 0.9, 55);
      noise(0.05, 0.25, 900);
    },
    pass() {
      tone(220, 0.07, 'triangle', 0.5, 160);
    },
    bounce() {
      tone(90, 0.06, 'sine', 0.4, 60);
    },
    whistle(times) {
      for (let i = 0; i < times; i++) {
        const at = i * 0.28;
        setTimeout(() => tone(2350, 0.22, 'square', 0.16), at * 1000);
      }
    },
    /** The crowd roar on a goal: filtered noise swelling, then a whistle. */
    cheer() {
      noise(1.4, 0.9, 1100);
      setTimeout(() => noise(0.9, 0.5, 1600), 250);
    },
  };
}
