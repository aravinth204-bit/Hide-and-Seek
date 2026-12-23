import { getSettings } from '../settings';
import { getAudioOutput } from './soundEffects';

// Soft 32-step A-minor pentatonic loop, synthesized so there is no file to download
const STEP_MS = 280;
const MELODY = [
  440, 0, 523.25, 0, 587.33, 0, 523.25, 0, 440, 0, 392, 0, 329.63, 0, 0, 0,
  440, 0, 523.25, 0, 659.25, 0, 587.33, 0, 523.25, 0, 440, 0, 392, 0, 0, 0,
];
const BASS = [110, 98, 87.31, 98];

let timer: number | null = null;
let step = 0;

function note(freq: number, volume: number, seconds: number, type: OscillatorType) {
  const audio = getAudioOutput();
  if (!audio) return;
  const { ctx, output } = audio;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(gain);
  gain.connect(output);
  osc.start(now);
  osc.stop(now + seconds);
}

export function startMusic() {
  if (timer !== null || !getSettings().music) return;
  timer = window.setInterval(() => {
    const i = step++ % MELODY.length;
    if (MELODY[i]) note(MELODY[i], 0.035, 0.5, 'triangle');
    if (i % 8 === 0) note(BASS[i / 8], 0.06, 1.8, 'sine');
  }, STEP_MS);
}

export function stopMusic() {
  if (timer !== null) window.clearInterval(timer);
  timer = null;
}
