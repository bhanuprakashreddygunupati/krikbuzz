/**
 * Match sounds. Big moments are real crowd audio — a recorded-sounding stadium roar, a bright boundary cheer and
 * the sinking "awww" of a stand losing its wicket — played loud enough to feel like something big is happening.
 * The small interface ticks are still synthesised, and when audio files cannot be fetched the old synthesised
 * crowd stands in, so there is never silence where there should be noise. A wicket sounds the way the stands take
 * it: the cheer dies when the fan's own side loses a batter, and the other team's supporters leap up when it is
 * their wicket. Browsers only let audio begin after the fan has touched the page, so the context wakes on the
 * first gesture and then stays ready.
 */

import type { Mood } from './fanMood';
import roarUrl from '../assets/sounds/crowd-roar.wav';
import cheerUrl from '../assets/sounds/crowd-cheer.wav';
import ohhUrl from '../assets/sounds/crowd-ohh.wav';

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
      master.gain.value = 0.6;
      master.connect(context.destination);
      void loadSamples(context);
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

  /**
   * Plays one match moment. `mood` is whose side the moment was good for — only wickets care: the fan's own lost
   * batter drains the cheer away, while the other side's wicket is roared.
   */
  play(name: SoundName, mood: Mood = 'neutral'): void {
    if (enabled) {
      play(name, mood);
    }
  },
};

export type SoundName = 'six' | 'four' | 'out' | 'review-won' | 'review-lost' | 'send' | 'pop';

function play(name: SoundName, mood: Mood = 'neutral'): void {
  const ctx = wake();
  if (!ctx || !master) {
    return;
  }
  const now = ctx.currentTime;
  switch (name) {
    // The boundary scene: the bat meets the ball, and the whole ground comes up as it lands.
    case 'six':
      crack(ctx, now + 0.4);
      if (!sample(ctx, 'roar', now + 0.75, 1)) {
        crowd(ctx, now + 1.3, 1, 1.6, 1.1);
      }
      break;
    case 'four':
      crack(ctx, now + 0.4);
      if (!sample(ctx, 'cheer', now + 0.85, 0.92)) {
        crowd(ctx, now + 1.05, 0.62, 1.2, 1);
      }
      break;
    case 'out':
      thud(ctx, now);
      if (mood === 'bad') {
        // The fan's own batter is gone: the cheer dies in the throat.
        if (!sample(ctx, 'ohh', now + 0.1, 0.95)) {
          groan(ctx, now + 0.12);
        }
      } else if (mood === 'good') {
        // The other side's wicket: their supporters leap, and the noise is enormous.
        if (!sample(ctx, 'roar', now + 0.08, 1)) {
          crowd(ctx, now + 0.1, 1, 1.9, 1.08);
        }
      } else {
        // Nobody picked a side: one stand groans while the other roars.
        if (!sample(ctx, 'ohh', now + 0.1, 0.7)) {
          groan(ctx, now + 0.12);
        }
        if (!sample(ctx, 'roar', now + 0.3, 0.8)) {
          crowd(ctx, now + 0.34, 0.75, 1.7, 1.02);
        }
      }
      break;
    case 'review-won':
      if (!sample(ctx, 'roar', now, 0.96)) {
        crowd(ctx, now, 0.92, 1.75, 1.14);
      }
      break;
    case 'review-lost':
      if (!sample(ctx, 'cheer', now, 0.55)) {
        crowd(ctx, now, 0.8, 1.55, 0.86);
      }
      break;
    case 'send':
      sweep(ctx, now, 620, 880, 0.09, 'sine', 0.2);
      break;
    case 'pop':
      sweep(ctx, now, 520, 760, 0.06, 'sine', 0.14);
      break;
  }
}

type SampleName = 'roar' | 'cheer' | 'ohh';

const SAMPLE_URLS: Record<SampleName, string> = { roar: roarUrl, cheer: cheerUrl, ohh: ohhUrl };
const sampleBuffers: Partial<Record<SampleName, AudioBuffer>> = {};

/** Fetches and decodes the crowd recordings once, the moment audio is allowed. */
async function loadSamples(ctx: AudioContext): Promise<void> {
  await Promise.all(
    (Object.keys(SAMPLE_URLS) as SampleName[]).map(async (name) => {
      try {
        const response = await fetch(SAMPLE_URLS[name]);
        const data = await response.arrayBuffer();
        sampleBuffers[name] = await ctx.decodeAudioData(data);
      } catch {
        // The synthesised crowd stands in for whatever could not be loaded.
      }
    }),
  );
}

/** Plays one crowd recording, loud. Returns false when it is not there yet, so the synth can fill in. */
function sample(ctx: AudioContext, name: SampleName, now: number, volume: number): boolean {
  const buffer = sampleBuffers[name];
  if (!buffer || !master) {
    return false;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, now);
  source.connect(gain).connect(master);
  source.start(now);
  return true;
}

/** The willow: a bright click with a touch of noise. */
function crack(ctx: AudioContext, now: number): void {
  note(ctx, now, 1200, 0.04, 0.3, 'square');
  noise(ctx, now, 0.05, 3200, 'highpass', 0.25, 0.3);
}

/**
 * The crowd: a rush of filtered noise with voices riding on top. `brightness` walks the roar up for celebration and
 * down for the rougher groans of a lost review. `strength` is the size of the moment.
 */
function crowd(ctx: AudioContext, now: number, strength: number, seconds: number, brightness: number): void {
  // The roar itself: noise through a band that climbs as the stand finds its voice.
  const roar = ctx.createBufferSource();
  roar.buffer = noiseBuffer(ctx, seconds + 0.3);
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.setValueAtTime(700 * brightness, now);
  band.frequency.exponentialRampToValueAtTime(1550 * brightness, now + seconds * 0.4);
  band.Q.value = 1.1;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.34 * strength, now + 0.1);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  roar.connect(band).connect(gain).connect(master!);
  roar.start(now);
  roar.stop(now + seconds + 0.35);

  // The murmur underneath: the weight of thousands of throats.
  const murmur = ctx.createBufferSource();
  murmur.buffer = noiseBuffer(ctx, seconds + 0.3);
  const body = ctx.createBiquadFilter();
  body.type = 'lowpass';
  body.frequency.value = 480;
  const bodyGain = ctx.createGain();
  bodyGain.gain.setValueAtTime(0.0001, now);
  bodyGain.gain.exponentialRampToValueAtTime(0.2 * strength, now + 0.14);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  murmur.connect(body).connect(bodyGain).connect(master!);
  murmur.start(now);
  murmur.stop(now + seconds + 0.35);

  // Voices in the crowd: a few rough throats rising with the noise.
  [233, 277, 311].forEach((pitch, index) => {
    const voice = ctx.createOscillator();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(pitch * brightness * 0.96, now);
    voice.frequency.exponentialRampToValueAtTime(pitch * brightness * 1.05, now + seconds * 0.5);
    const throat = ctx.createBiquadFilter();
    throat.type = 'lowpass';
    throat.frequency.value = 950;
    const voiceGain = ctx.createGain();
    const start = now + index * 0.05;
    voiceGain.gain.setValueAtTime(0.0001, start);
    voiceGain.gain.exponentialRampToValueAtTime(0.05 * strength, start + 0.12);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, start + seconds * 0.85);
    // A little wobble, the way a shouted voice shakes.
    const wobble = ctx.createOscillator();
    wobble.frequency.value = 5.5;
    const wobbleDepth = ctx.createGain();
    wobbleDepth.gain.value = 9;
    wobble.connect(wobbleDepth).connect(voice.detune);
    voice.connect(throat).connect(voiceGain).connect(master!);
    voice.start(start);
    voice.stop(start + seconds);
    wobble.start(start);
    wobble.stop(start + seconds);
  });
}

/** The groan of a stand watching its wicket fall: "awww", sinking. */
function groan(ctx: AudioContext, now: number): void {
  const sound = ctx.createBufferSource();
  sound.buffer = noiseBuffer(ctx, 1.5);
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.setValueAtTime(540, now);
  band.frequency.exponentialRampToValueAtTime(300, now + 1);
  band.Q.value = 2.2;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.3, now + 0.18);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
  sound.connect(band).connect(gain).connect(master!);
  sound.start(now);
  sound.stop(now + 1.55);

  // One throat in front: the vowel dropping.
  const voice = ctx.createOscillator();
  voice.type = 'triangle';
  voice.frequency.setValueAtTime(285, now);
  voice.frequency.exponentialRampToValueAtTime(170, now + 0.9);
  const voiceGain = ctx.createGain();
  voiceGain.gain.setValueAtTime(0.0001, now);
  voiceGain.gain.exponentialRampToValueAtTime(0.07, now + 0.15);
  voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
  voice.connect(voiceGain).connect(master!);
  voice.start(now);
  voice.stop(now + 1.15);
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
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, seconds);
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

function noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}
