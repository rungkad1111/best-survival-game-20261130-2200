// Sound, synthesized live with WebAudio: no audio files, nothing to download.
// Every effect is a short oscillator/noise burst built at call time. The context
// is created lazily on the first user gesture (browsers forbid it before one),
// and every call is a no-op when there is no context or the game is muted.

let context = null;
let muted = false;
let noiseBuffer = null;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

/** Call from a user gesture (start, first keypress) so the browser allows sound. */
export function unlockAudio() {
  ensureContext();
}

function ensureContext() {
  if (context !== null) return context;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
    const length = Math.floor(context.sampleRate * 0.25);
    noiseBuffer = context.createBuffer(1, length, context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  } catch {
    context = null;
  }
  return context;
}

function tone({ frequency, endFrequency, duration, type, volume, delay }) {
  const ctx = ensureContext();
  if (ctx === null || muted) return;
  try {
    const start = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(frequency, start);
    if (endFrequency) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  } catch {
    // Sound is garnish: a failure here must never break the game.
  }
}

function noise({ duration, volume, frequency, delay }) {
  const ctx = ensureContext();
  if (ctx === null || muted || noiseBuffer === null) return;
  try {
    const start = ctx.currentTime + (delay || 0);
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = frequency || 1200;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(start);
    source.stop(start + duration + 0.02);
  } catch {
    // Sound is garnish: a failure here must never break the game.
  }
}

/** The axe thock on wood and stone. */
export function playChop() {
  noise({ duration: 0.09, volume: 0.25, frequency: 900 });
  tone({ frequency: 180, endFrequency: 90, duration: 0.08, type: 'triangle', volume: 0.2 });
}

/** The pop of a berry picked, a stone pocketed, a resource gained. */
export function playPickup() {
  tone({ frequency: 660, endFrequency: 990, duration: 0.1, type: 'sine', volume: 0.18 });
}

/** A wolf's low growl from the treeline. */
export function playGrowl() {
  tone({ frequency: 90, endFrequency: 55, duration: 0.5, type: 'sawtooth', volume: 0.12 });
  tone({ frequency: 135, endFrequency: 82, duration: 0.45, type: 'sawtooth', volume: 0.07, delay: 0.05 });
}

/** The snap of a bite landing on Ash. */
export function playBite() {
  noise({ duration: 0.15, volume: 0.3, frequency: 700 });
  tone({ frequency: 220, endFrequency: 70, duration: 0.18, type: 'square', volume: 0.14 });
}

/** The axe connecting with a wolf. */
export function playHit() {
  noise({ duration: 0.07, volume: 0.28, frequency: 1600 });
  tone({ frequency: 320, endFrequency: 140, duration: 0.09, type: 'square', volume: 0.12 });
}

/** A wolf going down, and the meat it leaves behind. */
export function playKill() {
  tone({ frequency: 300, endFrequency: 60, duration: 0.35, type: 'sawtooth', volume: 0.16 });
  tone({ frequency: 520, endFrequency: 780, duration: 0.12, type: 'sine', volume: 0.14, delay: 0.3 });
}

/** Timber and stone settling into a build. */
export function playBuild() {
  tone({ frequency: 240, duration: 0.1, type: 'triangle', volume: 0.2 });
  tone({ frequency: 360, duration: 0.12, type: 'triangle', volume: 0.2, delay: 0.09 });
  noise({ duration: 0.12, volume: 0.14, frequency: 600, delay: 0.05 });
}

/** A berry eaten. */
export function playEat() {
  tone({ frequency: 440, endFrequency: 660, duration: 0.09, type: 'sine', volume: 0.16 });
}

/** A denied build: not enough in the pack. */
export function playDeny() {
  tone({ frequency: 160, endFrequency: 110, duration: 0.16, type: 'square', volume: 0.1 });
}

/** The fire catching: a soft whoomph. */
export function playIgnite() {
  noise({ duration: 0.5, volume: 0.16, frequency: 500 });
  tone({ frequency: 120, endFrequency: 240, duration: 0.4, type: 'sine', volume: 0.1 });
}

/** Dawn breaking over the Hollow: the night is survived. */
export function playDawn() {
  tone({ frequency: 392, duration: 0.25, type: 'sine', volume: 0.14 });
  tone({ frequency: 523, duration: 0.3, type: 'sine', volume: 0.14, delay: 0.18 });
  tone({ frequency: 659, duration: 0.4, type: 'sine', volume: 0.14, delay: 0.36 });
}
