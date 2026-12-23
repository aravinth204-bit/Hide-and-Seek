import { HUDDLE_LINES } from '../offline/huddle';
import { SEEKER_LINES } from '../offline/seekerTalk';
import { connectPanned, getSfx } from './soundEffects';

/** Each file holds every line of its list in order, one per slot of this length */
const SLOT_SECONDS = 2.2;
export type Voice = 'male' | 'female';
const SETS = [
  { prefix: '/voices/', lines: HUDDLE_LINES },
  { prefix: '/voices/seeker-', lines: SEEKER_LINES },
];

const files = new Map<string, Promise<ArrayBuffer>>();
const clips = new Map<string, Promise<AudioBuffer>>();
/** Decoded clips, to play without waiting for the current frame to end */
const ready = new Map<string, AudioBuffer>();

/** Downloads the voices early, so the first line is not late */
export function loadVoices() {
  for (const { prefix } of SETS) {
    for (const voice of ['male', 'female']) {
      const url = `${prefix}${voice}.mp3`;
      if (files.has(url)) continue;
      const file = fetch(url).then((response) => {
        if (!response.ok) throw new Error(`Voice request failed: ${response.status}`);
        return response.arrayBuffer();
      });
      // The bubbles still tell the story; try again next match
      file.catch(() => files.delete(url));
      files.set(url, file);
    }
  }
}

function decode(url: string, file: Promise<ArrayBuffer>, ctx: AudioContext): Promise<AudioBuffer> {
  let clip = clips.get(url);
  if (!clip) {
    // The callback form also works on older iPhones
    clip = file.then(
      (data) => new Promise((resolve, reject) => void ctx.decodeAudioData(data.slice(0), resolve, reject))
    );
    clip.then(
      (buffer) => ready.set(url, buffer),
      () => clips.delete(url)
    );
    clips.set(url, clip);
  }
  return clip;
}

/** Unpacks the voices while a match starts: on a slow phone the first line would come too late */
export function prepareVoices() {
  loadVoices();
  const audio = getSfx();
  if (audio) files.forEach((file, url) => void decode(url, file, audio.ctx).catch(() => {}));
}

/** Says a line of the huddle or of a seeker. `volume` 0..1, `pitch` 1 = as recorded, `pan` -1..1. */
export async function playLine(line: string, voice: Voice, volume: number, pitch: number, pan = 0) {
  const audio = getSfx();
  const set = SETS.find(({ lines }) => lines.includes(line));
  if (!audio || !set || volume <= 0) return;
  const url = `${set.prefix}${voice}.mp3`;
  const file = files.get(url);
  if (!file) return;
  const { ctx, output } = audio;
  const askedAt = ctx.currentTime;
  try {
    const buffer = ready.get(url) ?? (await decode(url, file, ctx));
    // Slow download: better silent than out of step with the bubble
    if (ctx.currentTime - askedAt > 0.5) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = pitch;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain);
    connectPanned(ctx, gain, output, pan);
    source.start(0, set.lines.indexOf(line) * SLOT_SECONDS, SLOT_SECONDS);
  } catch {
    // Download failed: the bubble is enough
  }
}
