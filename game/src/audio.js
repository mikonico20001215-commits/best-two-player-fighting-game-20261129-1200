// Synthesised sound only: every effect is an oscillator or filtered noise burst built with
// WebAudio, so the game ships no audio files and makes no network request. The context is
// created lazily on the first user gesture (browsers block audio before one) and every
// effect is a short, fire-and-forget envelope.

/** Master volume for effects; the crowd cheer rides a little lower. */
const VOLUME = 0.35;

/** Build the audio helper; call unlock() from a user gesture before playing anything. */
export function createAudio() {
  let context = null;
  let muted = false;
  let noiseBuffer = null;

  function ensureContext() {
    if (context !== null) return context;
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
    const length = context.sampleRate * 0.5;
    noiseBuffer = context.createBuffer(1, length, context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return context;
  }

  /** A short tone that slides from `fromHz` to `toHz` over `seconds`. */
  function tone(fromHz, toHz, seconds, type, gainValue, delay = 0) {
    if (muted) return;
    const ctx = ensureContext();
    if (ctx === null) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fromHz, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), start + seconds);
    gain.gain.setValueAtTime(gainValue, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  /** A burst of filtered noise, for impacts and whooshes. */
  function noise(seconds, filterHz, gainValue, delay = 0, type = 'bandpass') {
    if (muted) return;
    const ctx = ensureContext();
    if (ctx === null || noiseBuffer === null) return;
    const start = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterHz;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(start);
    source.stop(start + seconds + 0.02);
  }

  return {
    /** Create (or resume) the audio context; call from a click or key press. */
    unlock() {
      const ctx = ensureContext();
      if (ctx !== null && ctx.state === 'suspended') void ctx.resume();
    },
    /** True while muted; M toggles it. */
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    /** A light punch: a short thump. */
    punch() {
      tone(180, 70, 0.09, 'sine', VOLUME);
      noise(0.06, 900, VOLUME * 0.7);
    },
    /** A heavy kick: a deeper thump with a snap. */
    kick() {
      tone(140, 45, 0.14, 'sine', VOLUME * 1.1);
      noise(0.1, 600, VOLUME * 0.9);
    },
    /** A special move: a rising whoosh and a bright slash. */
    special() {
      tone(300, 1200, 0.22, 'sawtooth', VOLUME * 0.35);
      noise(0.22, 2400, VOLUME * 0.5);
      tone(900, 1800, 0.12, 'triangle', VOLUME * 0.4, 0.16);
    },
    /** A blocked hit: a metallic clink. */
    block() {
      tone(2400, 1700, 0.07, 'square', VOLUME * 0.25);
      tone(3200, 2400, 0.05, 'triangle', VOLUME * 0.2, 0.02);
    },
    /** A jump: a soft rising puff. */
    jump() {
      noise(0.12, 1200, VOLUME * 0.25);
    },
    /** A KO: a low boom, then a rumble. */
    ko() {
      tone(90, 28, 0.6, 'sine', VOLUME * 1.4);
      noise(0.5, 300, VOLUME, 0, 'lowpass');
    },
    /** The round-start bell: two bright rings. */
    bell() {
      tone(1180, 1180, 0.28, 'triangle', VOLUME * 0.5);
      tone(1180, 1180, 0.28, 'triangle', VOLUME * 0.5, 0.32);
    },
    /** A UI click for menu buttons. */
    click() {
      tone(700, 900, 0.05, 'triangle', VOLUME * 0.4);
    },
    /** A small crowd cheer: layered noise swells. */
    cheer() {
      noise(0.9, 1400, VOLUME * 0.5, 0, 'bandpass');
      noise(0.9, 900, VOLUME * 0.35, 0.1, 'bandpass');
      tone(520, 780, 0.5, 'triangle', VOLUME * 0.12, 0.05);
    },
  };
}
