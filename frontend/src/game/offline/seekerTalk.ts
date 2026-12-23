import type { BotBrain } from './botAI';

/** Tanglish. Spoken in public/voices/seeker-*.mp3 in this order. */
export const SEEKER_LINES = [
  'Seri, naan varen!',
  'Enga olinjiruka?',
  'Veliya vaa!',
  'Naan vandhuten!',
  'Odaadha, nillu!',
  'Unna paathuten!',
  'Kandupudichiten!',
  'Maatikitiya!',
  'Moolai venum!',
  'Neeyum zombie aagidu!',
];
const [START, ...REST] = SEEKER_LINES;
const SEARCHING = REST.slice(0, 3);
const SPOTTED = REST.slice(3, 5);
const CAUGHT = REST.slice(5, 7);
const [HUNGRY, INFECTED] = REST.slice(7);

const BUBBLE_SECONDS = 1.8;
/** Between lines of the same seeker while it looks around */
const QUIET_SECONDS: [number, number] = [9, 16];
/** With many zombies about, only one talks at a time */
const GAP_SECONDS = 2.5;
/** Further off nobody hears it */
export const EARSHOT = 26;

const pick = <T,>(options: T[]) => options[Math.floor(Math.random() * options.length)];

export const caughtLine = (isInfection: boolean) =>
  isInfection && Math.random() < 0.6 ? INFECTED : pick(CAUGHT);

export interface SeekerTalk {
  /** Seconds before anyone speaks again */
  gap: number;
  /** For each seeker: seconds before its next line, how long its bubble still shows, who it was after */
  each: Map<string, { quiet: number; bubble: number; chasing: string | null }>;
}

export const createTalk = (): SeekerTalk => ({ gap: 0, each: new Map() });

/** Makes a seeker say this now, over anything else */
export function speak(talk: SeekerTalk, bot: { id: string; saying: string | null }, line: string) {
  const [from, to] = QUIET_SECONDS;
  bot.saying = line;
  talk.gap = GAP_SECONDS;
  talk.each.set(bot.id, {
    quiet: from + Math.random() * (to - from),
    bubble: BUBBLE_SECONDS,
    chasing: talk.each.get(bot.id)?.chasing ?? null,
  });
}

/** One frame of a seeker bot's mouth. Returns the line it starts on this frame. */
export function stepTalk(
  talk: SeekerTalk,
  bot: { id: string; saying: string | null },
  brain: BotBrain,
  isZombie: boolean,
  distance: number,
  dt: number
): string | null {
  const self = talk.each.get(bot.id);
  if (!self) {
    // The first seeker calls out loud; those who join later stay quiet for a while
    talk.each.set(bot.id, { quiet: 4, bubble: 0, chasing: null });
    if (talk.each.size > 1) return null;
    speak(talk, bot, START);
    return START;
  }
  self.quiet -= dt;
  self.bubble -= dt;
  if (self.bubble <= 0) bot.saying = null;

  const isNewChase = brain.targetId !== null && brain.suspect !== null && self.chasing !== brain.targetId;
  self.chasing = brain.suspect ? brain.targetId : null;
  if (talk.gap > 0 || distance > EARSHOT) return null;
  let line: string | null = null;
  if (isNewChase && self.quiet < QUIET_SECONDS[0]) line = pick(SPOTTED);
  else if (self.quiet <= 0) line = isZombie && Math.random() < 0.5 ? HUNGRY : pick(SEARCHING);
  if (line) speak(talk, bot, line);
  return line;
}
