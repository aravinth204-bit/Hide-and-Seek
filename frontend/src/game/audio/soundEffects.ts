import { getSettings } from '../settings';

let audioCtx: AudioContext | null = null;
let muted = false;

let master: GainNode | null = null;

/** Shared output for effects and music, or null when silent */
export function getAudioOutput(): { ctx: AudioContext; output: GainNode } | null {
  const volume = getSettings().masterVolume / 100;
  if (muted || volume === 0) return null;
  if (!audioCtx || !master) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
    master = audioCtx.createGain();
    master.connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') void audioCtx.resume();
  master.gain.value = volume;
  return { ctx: audioCtx, output: master };
}

export const getSfx = () => (getSettings().sfx ? getAudioOutput() : null);

export function setSoundMuted(nextMuted: boolean) {
  muted = nextMuted;
}

export function isSoundMuted(): boolean {
  return muted;
}

export function playTick() {
  const audio = getSfx();
  if (!audio) return;
  const { ctx, output } = audio;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(660, now);
  osc.frequency.exponentialRampToValueAtTime(320, now + 0.06);
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
  osc.connect(gain);
  gain.connect(output);
  osc.start(now);
  osc.stop(now + 0.07);
}

export function playIceTag() {
  const audio = getSfx();
  if (!audio) return;
  const { ctx, output } = audio;
  const now = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99];
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + i * 0.055);
    gain.gain.setValueAtTime(0.14, now + i * 0.055);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.22);
    osc.connect(gain);
    gain.connect(output);
    osc.start(now + i * 0.055);
    osc.stop(now + i * 0.055 + 0.24);
  });
}

export function playHeartbeat(intensity = 1) {
  const audio = getSfx();
  if (!audio) return;
  const { ctx, output } = audio;
  const now = ctx.currentTime;
  const vol = Math.min(0.22, Math.max(0.04, 0.14 * intensity));
  [0, 0.18].forEach((offset) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(88, now + offset);
    osc.frequency.exponentialRampToValueAtTime(42, now + offset + 0.12);
    gain.gain.setValueAtTime(vol, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
    osc.connect(gain);
    gain.connect(output);
    osc.start(now + offset);
    osc.stop(now + offset + 0.15);
  });
}

export function playHideToggle() {
  const audio = getSfx();
  if (!audio) return;
  const { ctx, output } = audio;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(240, now);
  osc.frequency.exponentialRampToValueAtTime(420, now + 0.12);
  gain.gain.setValueAtTime(0.1, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  osc.connect(gain);
  gain.connect(output);
  osc.start(now);
  osc.stop(now + 0.15);
}

export function playVictory() {
  const audio = getSfx();
  if (!audio) return;
  const { ctx, output } = audio;
  const now = ctx.currentTime;
  const chord = [523.25, 659.25, 783.99, 1046.5];
  chord.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now + i * 0.08);
    gain.gain.setValueAtTime(0.12, now + i * 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.45);
    osc.connect(gain);
    gain.connect(output);
    osc.start(now + i * 0.08);
    osc.stop(now + i * 0.08 + 0.48);
  });
}

export function playWhistle() {
  const audio = getSfx();
  if (!audio) return;
  const { ctx, output } = audio;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(880, now);
  osc.frequency.exponentialRampToValueAtTime(1320, now + 0.14);
  osc.frequency.exponentialRampToValueAtTime(980, now + 0.28);
  gain.gain.setValueAtTime(0.11, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
  osc.connect(gain);
  gain.connect(output);
  osc.start(now);
  osc.stop(now + 0.34);
}

/** `pan` -1 (left) to 1 (right) */
export function connectPanned(ctx: AudioContext, from: AudioNode, to: AudioNode, pan: number) {
  // Older iPhones have no stereo panner
  if (ctx.createStereoPanner) {
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    from.connect(panner).connect(to);
  } else {
    from.connect(to);
  }
}

/** `volume` 0..1, `pan` -1 (left) to 1 (right), `pitch` 1 = medium-sized dog */
export function playBark(volume: number, pan: number, pitch = 1) {
  const audio = getSfx();
  if (!audio || volume <= 0) return;
  const { ctx, output } = audio;
  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.5 * volume + 0.001, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
  // A throaty buzz through a "mouth" that opens and closes
  const mouth = ctx.createBiquadFilter();
  mouth.type = 'bandpass';
  mouth.Q.value = 1.2;
  mouth.frequency.setValueAtTime(700 * pitch, now);
  mouth.frequency.linearRampToValueAtTime(1300 * pitch, now + 0.05);
  mouth.frequency.linearRampToValueAtTime(500 * pitch, now + 0.17);
  for (const detune of [0, 35]) {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.detune.value = detune;
    osc.frequency.setValueAtTime(260 * pitch, now);
    osc.frequency.linearRampToValueAtTime(420 * pitch, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(150 * pitch, now + 0.17);
    osc.connect(mouth);
    osc.start(now);
    osc.stop(now + 0.18);
  }
  mouth.connect(gain);
  connectPanned(ctx, gain, output, pan);
}

export function playRadarPing() {
  const audio = getSfx();
  if (!audio) return;
  const { ctx, output } = audio;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1200, now);
  osc.frequency.exponentialRampToValueAtTime(600, now + 0.35);
  gain.gain.setValueAtTime(0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
  osc.connect(gain);
  gain.connect(output);
  osc.start(now);
  osc.stop(now + 0.4);
}
