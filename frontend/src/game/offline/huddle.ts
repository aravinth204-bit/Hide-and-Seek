import type { Point } from '../map/navigation';
import type { OfflineParticipant } from './offlineTypes';

/** While the seeker counts, the hiders first stand in a circle and make plans */
export const HUDDLE_SECONDS = 5;
/** They leave one after another */
const LEAVE_GAP_SECONDS = 0.25;
/** Down the south road, out of earshot of Home Base */
const CENTRE: Point = { x: 0, z: 11 };
const RADIUS = 2.4;
const LINE_SECONDS = 1.5;
/** The camera is still moving into place: a bubble would be cut off by the screen edge */
const SETTLE_SECONDS = 0.6;

/** Tanglish, short enough for a phone screen. Spoken in public/voices in this order. */
export const HUDDLE_LINES = [
  'Seekiram, enga olinjukalam?',
  'Kinathula mattum venam!',
  'Naan maram yeara poren',
  'En pinnadi varatha!',
  'Veetu kadhavu thoranthuruku!',
  'Naai kuraicha odidu!',
  'Satham podatha, seriya?',
  'Maatuna naan kaapathuren',
  'Count mudiya poguthu, odu!',
];

/** Place `index` of `count` in the circle, facing the middle. The first one is nearest the camera. */
export function huddlePlace(index: number, count: number) {
  const angle = (index / count) * Math.PI * 2;
  return {
    x: CENTRE.x + Math.sin(angle) * RADIUS,
    z: CENTRE.z + Math.cos(angle) * RADIUS,
    rotation: angle + Math.PI,
  };
}

/** One frame of a bot in the circle, `time` seconds into the round. False once it is off to hide. */
export function stepHuddle(
  bot: OfflineParticipant,
  index: number,
  bots: number,
  firstLine: number,
  time: number
): boolean {
  bot.saying = null;
  if (time > HUDDLE_SECONDS + index * LEAVE_GAP_SECONDS) return false;
  const turn = Math.floor((time - SETTLE_SECONDS) / LINE_SECONDS);
  // Every other bot is a step further, so the speakers jump around the circle
  const isSpeaking = time > SETTLE_SECONDS && time < HUDDLE_SECONDS && (turn * 4 + 1) % bots === index;
  if (isSpeaking) bot.saying = HUDDLE_LINES[(firstLine + turn) % HUDDLE_LINES.length];
  const isChatting = (index + Math.floor(time / 2.5)) % 2 === 0;
  bot.animState = isSpeaking || isChatting ? (index % 2 === 0 ? 'talk' : 'talk2') : 'idle';
  return true;
}
