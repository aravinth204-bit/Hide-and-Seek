import { getSfx } from './soundEffects';

let noise: AudioBuffer | null = null;

/** Three seconds of white noise: rain and thunder are both filtered from it */
function getNoise(ctx: AudioContext): AudioBuffer {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

/** Starts the rain loop, muffled when heard from inside a house. Returns how to stop it. */
export function startRainSound(isIndoors: boolean): () => void {
  const audio = getSfx();
  if (!audio) return () => {};
  const { ctx, output } = audio;
  const source = ctx.createBufferSource();
  source.buffer = getNoise(ctx);
  source.loop = true;
  const highpass = ctx.createBiquadFilter();
  highpass.type = 'highpass';
  highpass.frequency.value = isIndoors ? 100 : 500;
  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = isIndoors ? 700 : 5000;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 0.4);
  source.connect(highpass).connect(lowpass).connect(gain).connect(output);
  source.start();
  return () => {
    source.stop();
    gain.disconnect();
  };
}

/** A crack, then a long rolling rumble, `delay` seconds after the flash */
export function playThunder(delay: number, isIndoors: boolean) {
  const audio = getSfx();
  if (!audio) return;
  const { ctx, output } = audio;
  const start = ctx.currentTime + delay;
  const loudness = isIndoors ? 0.5 : 1;
  const burst = (from: number, to: number, volume: number, at: number, seconds: number) => {
    const source = ctx.createBufferSource();
    source.buffer = getNoise(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(from, start + at);
    filter.frequency.exponentialRampToValueAtTime(to, start + at + seconds);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start + at);
    gain.gain.exponentialRampToValueAtTime(volume * loudness, start + at + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + at + seconds);
    source.connect(filter).connect(gain).connect(output);
    source.start(start + at, Math.random());
    source.stop(start + at + seconds);
  };
  burst(isIndoors ? 700 : 2600, 200, 0.3, 0, 0.35);
  burst(420, 90, 0.7, 0.1, 1.9);
  burst(300, 80, 0.5, 0.7, 1.8);
  burst(240, 70, 0.35, 1.4, 1.5);
}
