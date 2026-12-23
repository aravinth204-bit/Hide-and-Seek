import { resolveHorizontalCollisions } from '../map/collision';
import type { Point } from '../map/navigation';
import { ENTRY, FURNITURE, ROOMS, ROOM_COLLIDERS, houseAt, inRoom } from '../map/rooms';
import { BOT_RADIUS, type BotBrain, type SeekTarget } from './botAI';
import {
  CONCEALED_VISION,
  TAG_DISTANCE,
  type DIFFICULTIES,
  type Difficulty,
  type OfflineParticipant,
} from './offlineTypes';

/** A seeker bot's look around a house */
export interface HouseVisit {
  /** Furniture still to open, in order */
  plan: number[];
  /** Seconds spent standing still: looking around, or opening something */
  pause: number;
  /** Seconds walking to the current goal, so a corner can never hold a bot forever */
  walked: number;
}

const LOOK_SECONDS = 0.7;
/** Long enough for a hider to jump out and run */
const SEARCH_SECONDS = 0.9;
const MAX_WALK_SECONDS = 5;

const shuffled = () => FURNITURE.map((_, i) => i).sort(() => Math.random() - 0.5);

/** Puts someone just inside the front door */
export function enterRoom(p: OfflineParticipant, room: number) {
  Object.assign(p, inRoom(room, ENTRY), { room, furniture: null, y: 0, rotation: Math.PI });
}

/** Puts someone back in the street; does nothing outdoors */
export function leaveRoom(p: OfflineParticipant) {
  if (p.room === null) return;
  Object.assign(p, ROOMS[p.room].door, { room: null, furniture: null, y: 0, rotation: 0 });
}

/** A hider bot goes in and gets inside a piece of furniture nobody is using */
export function hideInRoom(p: OfflineParticipant, room: number, everyone: OfflineParticipant[]) {
  enterRoom(p, room);
  const free = shuffled().find(
    (f) => !everyone.some((o) => o !== p && o.room === room && o.furniture === f)
  );
  p.furniture = free ?? 0;
  Object.assign(p, inRoom(room, FURNITURE[p.furniture]), { animState: 'idle' });
}

/** A seeker bot goes in. Following a clue, it searches more thoroughly. */
export function startVisit(
  bot: OfflineParticipant,
  brain: BotBrain,
  room: number,
  hasClue: boolean,
  level: (typeof DIFFICULTIES)[Difficulty]
) {
  enterRoom(bot, room);
  bot.animState = 'idle';
  brain.visit = {
    plan: shuffled().slice(0, level.furnitureChecks + (hasClue ? 1 : 0)),
    pause: LOOK_SECONDS,
    walked: 0,
  };
  brain.targetId = null;
  brain.path = [];
  brain.pathGoal = null;
}

function walk(bot: OfflineParticipant, goal: Point, speed: number, dt: number): boolean {
  const dx = goal.x - bot.x;
  const dz = goal.z - bot.z;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.3) return false;
  const step = Math.min(distance, speed * dt);
  const { x, z } = resolveHorizontalCollisions(
    bot.x + (dx / distance) * step,
    0,
    bot.z + (dz / distance) * step,
    BOT_RADIUS,
    ROOM_COLLIDERS
  );
  bot.x = x;
  bot.z = z;
  bot.rotation = Math.atan2(dx, dz);
  bot.animState = speed > 5.8 ? 'run' : 'walk';
  return true;
}

/** One frame of a seeker bot indoors. Returns the id of a hider it caught. */
export function stepVisit(
  bot: OfflineParticipant,
  brain: BotBrain,
  hiders: SeekTarget[],
  level: (typeof DIFFICULTIES)[Difficulty],
  dt: number
): string | null {
  const visit = brain.visit;
  if (!visit || bot.room === null) return null;
  const here = hiders.filter((h) => h.room === bot.room);

  // A whistle from this house: search everything. From elsewhere: go there next.
  if (brain.heard) {
    const isHere = houseAt(brain.heard) === bot.room;
    visit.plan = isHere ? shuffled() : [];
    if (isHere) brain.heard = null;
    visit.pause = 0;
    visit.walked = 0;
  }

  // The one it was chasing got into something, or out of the door
  const chased = brain.targetId;
  if (chased) {
    const target = here.find((h) => h.id === chased);
    if (!target) visit.plan = [];
    else if (target.furniture !== null) visit.plan = [target.furniture];
    if (!target || target.furniture !== null) {
      brain.targetId = null;
      visit.walked = 0;
    }
  }

  const distance = (h: Point) => Math.hypot(h.x - bot.x, h.z - bot.z);
  const seen = here
    .filter((h) => h.furniture === null && (!h.concealed || distance(h) < CONCEALED_VISION))
    .sort((a, b) => distance(a) - distance(b))[0];

  if (visit.pause > 0) {
    visit.pause -= dt;
    bot.animState = 'idle';
    if (visit.pause > 0 || seen) return null;
    // Done opening it (nothing is open yet when it has only just come in)
    if (visit.walked > 0) {
      visit.walked = 0;
      const furniture = visit.plan.shift();
      return here.find((h) => h.furniture === furniture)?.id ?? null;
    }
  }

  if (seen) {
    brain.targetId = seen.id;
    if (distance(seen) <= TAG_DISTANCE && brain.tagCooldown <= 0) {
      brain.tagCooldown = 0.8;
      brain.targetId = null;
      return seen.id;
    }
    walk(bot, seen, level.chaseSpeed, dt);
    return null;
  }

  const next = visit.plan[0];
  const goal = inRoom(bot.room, next === undefined ? ENTRY : FURNITURE[next].stand);
  visit.walked += dt;
  if (walk(bot, goal, level.patrolSpeed, dt) && visit.walked < MAX_WALK_SECONDS) return null;

  if (next === undefined) {
    leaveRoom(bot);
    brain.visit = null;
  } else {
    bot.animState = 'idle';
    visit.pause = SEARCH_SECONDS;
  }
  return null;
}
