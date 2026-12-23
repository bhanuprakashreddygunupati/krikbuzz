/**
 * Match sounds, synthesised with the Web Audio API so the app ships no audio files. Every sound is a tiny recipe of
 * oscillators and noise: a bat crack, a rising cheer, a wicket thud, a review fanfare. Browsers only let audio begin
 * after the fan has touched the page, so the context wakes on the first gesture and then stays ready.
 */

const KEY = 'krikbuzz.sound';

let context: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = readSetting();
let wakeBound = false;

function readSetting(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

function wake(): AudioContext | null {
  try {
    if (!context) {
      const AudioCtor = window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) {
        return null;
      }
      context = new AudioCtor();
      master = context.createGain();
      master.gain.value = 0.45;
      master.connect(context.destination);
    }
    if (context.state === 'suspended') {
      void context.resume();
    }
    return context;
  } catch {
    return null;
  }
}

/** Called once from the app: audio may only start after the first gesture, so listen for it. */
export function unlockSounds(): void {
  if (wakeBound) {
    return;
  }
  wakeBound = true;
  const start = () => wake();
  window.addEventListener('pointerdown', start, { passive: true });
  window.addEventListener('keydown', start);
}

export const sound = {
  get enabled(): boolean {
    return enabled;
  },

  /** Flips the setting and gives a short tick as proof of life. */
  toggle(): boolean {
    enabled = !enabled;
    try {
      localStorage.setItem(KEY, enabled ? 'on' : 'off');
    } catch {
      /* the choice then lasts until the page is closed */
    }
    if (enabled) {
      play('pop');
    }
    return enabled;
  },

  play(name: SoundName): void {
    if (enabled) {
      play(name);
    }
  },
};

export type SoundName = 'six' | 'four' | 'out' | 'review-won' | 'review-lost' | 'send' | 'pop';

function play(name: SoundName): void {
  const ctx = wake();
  if (!ctx || !master) {
    return;
  }
  const now = ctx.currentTime;
  switch (name) {
    case 'six':
      crack(ctx, now);
      cheer(ctx, now, 0.85, 0.42);
      sweep(ctx, now, 240, 920, 0.5, 'triangle', 0.22);
      break;
    case 'four':
      crack(ctx, now);
      sweep(ctx, now, 190, 540, 0.3, 'triangle', 0.16);
      cheer(ctx, now, 0.35, 0.22);
      break;
    case 'out':
      thud(ctx, now);
      sweep(ctx, now, 320, 80, 0.65, 'sawtooth', 0.18);
      noise(ctx, now, 0.7, 900, 'lowpass', 0.12, 0.2);
      break;
    case 'review-won':
      note(ctx, now, 392, 0.14, 0.18);
      note(ctx, now + 0.14, 523, 0.14, 0.18);
      note(ctx, now + 0.28, 659, 0.3, 0.2);
      break;
    case 'review-lost':
      note(ctx, now, 330, 0.16, 0.16);
      note(ctx, now + 0.16, 262, 0.16, 0.16);
      note(ctx, now + 0.32, 196, 0.34, 0.18);
      break;
    case 'send':
      sweep(ctx, now, 620, 880, 0.09, 'sine', 0.2);
      break;
    case 'pop':
      sweep(ctx, now, 520, 760, 0.06, 'sine', 0.14);
      break;
  }
}

/** The willow: a bright click with a touch of noise. */
function crack(ctx: AudioContext, now: number): void {
  note(ctx, now, 1200, 0.04, 0.3, 'square');
  noise(ctx, now, 0.05, 3200, 'highpass', 0.25, 0.3);
}

/** The crowd: filtered white noise that swells and fades. */
function cheer(ctx: AudioContext, now: number, seconds: number, volume: number): void {
  noise(ctx, now, seconds, 1100, 'bandpass', volume, 1.4);
}

/** The wicket: something heavy hits the ground. */
function thud(ctx: AudioContext, now: number): void {
  note(ctx, now, 105, 0.28, 0.5, 'sine');
  noise(ctx, now, 0.12, 300, 'lowpass', 0.3, 1);
}

function sweep(ctx: AudioContext, now: number, from: number, to: number, seconds: number,
    type: OscillatorType, volume: number): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + seconds);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(gain).connect(master!);
  osc.start(now);
  osc.stop(now + seconds + 0.05);
}

function note(ctx: AudioContext, now: number, frequency: number, seconds: number, volume: number,
    type: OscillatorType = 'triangle'): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(gain).connect(master!);
  osc.start(now);
  osc.stop(now + seconds + 0.05);
}

function noise(ctx: AudioContext, now: number, seconds: number, frequency: number, type: BiquadFilterType,
    volume: number, q: number): void {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  source.connect(filter).connect(gain).connect(master!);
  source.start(now);
  source.stop(now + seconds + 0.05);
}
