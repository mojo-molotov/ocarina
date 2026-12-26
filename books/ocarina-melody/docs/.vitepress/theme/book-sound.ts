import { withBase } from 'vitepress';
import { ref } from 'vue';

import { isPhoneOrTablet } from './device.ts';

export const audible = ref(!isPhoneOrTablet());
let context: AudioContext | undefined;
let output: undefined | GainNode;
let samples: Promise<AudioBuffer | undefined> | undefined;
let previous = -1;
const paperGain = 0.017; // Quiet, soft page mix.
let noise: AudioBuffer | undefined;

export function bookSound() {
  if (!audible.value || typeof AudioContext === 'undefined') return;
  try {
    preparePaper();
    const { ctx, bus } = openBus();
    const wind = cameraWind(ctx, bus);
    return {
      // Align the loudest rustle with the upright sheet. A partially lifted
      // page has its fastest motion halfway through each half of the gesture.
      move(before: number, after: number, duration: number, partial = false) {
        if (ctx.state !== 'running' || document.hidden || !audible.value) return;
        const forward = after > before;
        const peak = partial ? 0.1875 : 0.5;
        const cue = peak + ((forward ? -1 : 1) * 150) / duration;
        if (forward ? before >= cue || after < cue : before <= cue || after > cue) return;
        const at = ctx.currentTime + (Math.abs(peak - after) * duration) / 1000;
        void samples?.then((buffer) => {
          if (!buffer || output !== bus || ctx.currentTime > at || !audible.value || document.hidden) return;
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          const choices = previous < 0 ? accents.length : accents.length - 1;
          const index = (previous + 1 + Math.floor(Math.random() * choices)) % accents.length;
          previous = index;
          const rate = 1.1;
          source.playbackRate.value = rate;
          const start = ctx.currentTime;
          const offset = Math.max(0, accents[index] - (at - start) * rate);
          const level = ctx.createGain();
          level.gain.setValueAtTime(0, start);
          level.gain.linearRampToValueAtTime(paperGain * (partial ? 0.29 : 0.46), start + 0.07);
          const soften = ctx.createBiquadFilter();
          soften.type = 'lowpass';
          soften.frequency.value = 1800;
          source.connect(soften).connect(level).connect(bus);
          source.start(start, index + offset, 1 - offset);
        });
      },
      stop() {
        wind.stop();
        bus.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
        if (output === bus) output = undefined;
        window.setTimeout(() => bus.disconnect(), 150);
      },
      camera: wind.follow
    };
  } catch {
    return;
  }
}

// Three one-second slots from mateusboga's CC0 dictionary recordings.
// Filtered, with handling clicks attenuated and short fades at both ends.
// https://freesound.org/people/mateusboga/sounds/614079/
// https://freesound.org/people/mateusboga/sounds/614080/
// https://freesound.org/people/mateusboga/sounds/614083/
export function preparePaper(): void {
  if (!audible.value || samples || typeof OfflineAudioContext === 'undefined') return;
  samples = fetch(withBase('/assets/sounds/page-turn.ogg'))
    .then(async (response) => {
      if (!response.ok) throw new Error('Paper audio unavailable');
      const bytes = await response.arrayBuffer();
      return new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes);
    })
    .catch(() => {
      samples = undefined;
      return undefined;
    });
}

export function setSound(enabled: boolean): void {
  audible.value = enabled && !isPhoneOrTablet();
  if (context && output) output.gain.setTargetAtTime(enabled ? 1 : 0, context.currentTime, 0.015);
}

// Centre of each main rustle, in seconds.
const accents = [0.19, 0.2, 0.18];

// Match the viewer's 300 ms transform. A turn travels slightly across the
// stereo field, while returning to the original framing settles lower.
export function viewerMotionSound(action: 'reset' | 'right' | 'left' | 'out' | 'in'): void {
  if (action === 'reset') swell(350, 235, 82, 0.94);
  else if (action === 'in') swell(270, 125, 350, 0.56);
  else if (action === 'out') swell(270, 310, 110, 0.65);
  else swell(310, 145, 275, 0.65, action === 'left' ? -0.5 : 0.5);
}

export function searchResizeSound(expanding: boolean): void {
  if (expanding) swell(190, 130, 290, 0.39);
  else swell(180, 260, 100, 0.43);
}

export function navigationSound(opening: boolean): void {
  if (opening) swell(310, 110, 260, 0.48);
  else swell(300, 240, 92, 0.52);
}

// A soft swell as the ink spreads, with a shorter downward sweep on exit.
export function inkSound(duration: number, closing: boolean): void {
  swell(duration, closing ? 138 : 72, closing ? 68 : 154, 1);
}

export function downloadSound(): void {
  swell(310, 110, 260, 1);
}

// Light, quiet and randomly pitched; hovers overlap instead of cutting each other.
export function hoverSound(): void {
  const pitch = 0.75 + Math.random() * 0.6;
  swell(200 + Math.random() * 60, 310 * pitch, 110 * pitch, 0.4, 0, true);
}

function swell(duration: number, from: number, to: number, level: number, pan = 0, overlap = false): void {
  if (!audible.value || document.hidden || typeof AudioContext === 'undefined') return;
  try {
    const { ctx, bus } = overlap ? freeBus() : openBus();
    const start = ctx.currentTime;
    const length = duration / 1000;
    const stereo = pan ? ctx.createStereoPanner() : undefined;
    if (stereo) {
      stereo.pan.setValueAtTime(-pan, start);
      stereo.pan.linearRampToValueAtTime(pan, start + length);
      stereo.connect(bus);
    }
    const { filter, gain, air } = filteredAir(ctx, stereo ?? bus);
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + length * 0.68);
    filter.frequency.exponentialRampToValueAtTime(64, start + length);
    gain.gain.setValueCurveAtTime(
      [0, 0.01, 0.045, 0.086, 0.105, 0.08, 0.036, 0.008, 0].map((value) => value * level),
      start,
      length
    );
    air.onended = () => {
      if (output === bus) output = undefined;
      bus.disconnect();
    };
    air.start(start, Math.random());
    air.stop(start + length);
  } catch {
    // The viewer still works if audio is unavailable.
  }
}

// Continuous filtered air follows camera velocity, never a board collision.
function cameraWind(ctx: AudioContext, bus: GainNode) {
  const { filter, gain, air } = filteredAir(ctx, bus);
  air.start();
  let last: { angle: number; x: number; z: number } | undefined;
  return {
    follow(x: number, z: number, angle: number, elapsed: number) {
      const now = ctx.currentTime;
      const speed = last && elapsed > 0 ? (Math.hypot(x - last.x, (z - last.z) / 22, (angle - last.angle) * 1.6) * 1000) / elapsed : 0;
      last = { angle, x, z };
      const motion = document.hidden ? 0 : Math.max(0, Math.min(1, (speed - 0.18) * 0.95));
      filter.frequency.setTargetAtTime(68 + 88 * motion, now, 0.13);
      gain.gain.setTargetAtTime(0.28 * motion * motion, now, 0.14);
    },
    stop() {
      air.stop(ctx.currentTime + 0.15);
    }
  };
}

function filteredAir(ctx: AudioContext, bus: AudioNode) {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const channel = noise.getChannelData(0);
    for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;
  }
  const air = ctx.createBufferSource();
  air.buffer = noise;
  air.loop = true;
  const bass = ctx.createBiquadFilter();
  bass.type = 'highpass';
  bass.frequency.value = 36;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 1.2;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  air.connect(bass).connect(filter).connect(gain).connect(bus);
  return { filter, gain, air };
}

// Animations freeze in a background tab, so their looping wind noise would
// keep playing forever. Silence the running gesture and pause audio instead.
let guarded = false;
function guardVisibility() {
  if (guarded || typeof document === 'undefined') return;
  guarded = true;
  document.addEventListener('visibilitychange', () => {
    if (!context) return;
    if (document.hidden) {
      output?.gain.cancelScheduledValues(context.currentTime);
      output?.gain.setValueAtTime(0, context.currentTime);
      output = undefined;
      void context.suspend().catch(() => undefined);
    } else void context.resume().catch(() => undefined);
  });
}

function freeBus() {
  const ctx = (context ??= new AudioContext());
  guardVisibility();
  if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
  const bus = ctx.createGain();
  bus.connect(ctx.destination);
  return { ctx, bus };
}

function openBus() {
  const ctx = (context ??= new AudioContext());
  guardVisibility();
  if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
  // Fade a previous gesture out quickly when zoom is tapped repeatedly.
  output?.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
  const bus = ctx.createGain();
  bus.connect(ctx.destination);
  output = bus;
  return { ctx, bus };
}
