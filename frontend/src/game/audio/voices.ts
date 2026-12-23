import { HUDDLE_LINES } from '../offline/huddle';
import { getSfx } from './soundEffects';

/** Each file holds every line of HUDDLE_LINES in order, one per slot of this length */
const SLOT_SECONDS = 2.2;
const FILES = { male: '/voices/male.mp3', female: '/voices/female.mp3' };
export type Voice = keyof typeof FILES;

const files = new Map<Voice, Promise<ArrayBuffer>>();
const clips = new Map<Voice, Promise<AudioBuffer>>();

/** Downloads the voices early, so the first line is not late */
export function loadVoices() {
  for (const voice of Object.keys(FILES) as Voice[]) {
    if (files.has(voice)) continue;
    const file = fetch(FILES[voice]).then((response) => {
      if (!response.ok) throw new Error(`Voice request failed: ${response.status}`);
      return response.arrayBuffer();
    });
    // The bubbles still tell the story; try again next match
    file.catch(() => files.delete(voice));
    files.set(voice, file);
  }
}

/** Says a line of the huddle. `volume` 0..1, `pitch` 1 = as recorded. */
export async function playLine(line: string, voice: Voice, volume: number, pitch: number) {
  const audio = getSfx();
  const file = files.get(voice);
  const slot = HUDDLE_LINES.indexOf(line);
  if (!audio || !file || slot < 0 || volume <= 0) return;
  const { ctx, output } = audio;
  const askedAt = ctx.currentTime;
  try {
    let clip = clips.get(voice);
    if (!clip) {
      // The callback form also works on older iPhones
      clip = file.then(
        (data) => new Promise((resolve, reject) => void ctx.decodeAudioData(data.slice(0), resolve, reject))
      );
      clips.set(voice, clip);
    }
    const buffer = await clip;
    // Slow download: better silent than out of step with the bubble
    if (ctx.currentTime - askedAt > 0.5) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = pitch;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(output);
    source.start(0, slot * SLOT_SECONDS, SLOT_SECONDS);
  } catch {
    clips.delete(voice);
  }
}
