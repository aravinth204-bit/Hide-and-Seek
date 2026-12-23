import { CLIMB_HEIGHT, climbDown, climbPose, climbUp, stepClimb, type Climb } from '../climb';
import { clampToBounds, resolveHorizontalCollisions } from '../map/collision';
import { canSee, findPath, isPathClear, type Point } from '../map/navigation';
import { ROOMS, houseAt } from '../map/rooms';
import { PLAYER_ARENA_LIMIT, SMALL_TOWN_COLLIDERS } from '../map/smallTownData';
import {
  CONCEALED_VISION,
  HIDING_SPOTS,
  PATROL_WAYPOINTS,
  TAG_DISTANCE,
  spotRoom,
  type DIFFICULTIES,
  type Difficulty,
  type OfflineParticipant,
} from './offlineTypes';
import { hideInRoom, startVisit, stepVisit, type HouseVisit } from './houseVisit';

export const BOT_RADIUS = 0.42;
// Small: turning early at a corner walks into it
const WAYPOINT_REACHED = 0.15;
const REPATH_DISTANCE = 2;

export interface BotBrain {
  path: Point[];
  pathGoal: Point | null;
  patrolIndex: number;
  tagCooldown: number;
  /** Hider being chased, and the last place it was seen */
  targetId: string | null;
  suspect: Point | null;
  /** Where a whistle came from: goes there first, ignoring anyone out of arm's reach */
  heard: Point | null;
  /** Hiders: times it already ran, and seconds since it noticed a seeker */
  fleesUsed: number;
  noticedFor: number;
  /** Hiders: frozen friend it is on the way to free */
  rescueId: string | null;
  /** Seekers: ice or a house to check on before the next patrol point */
  guard: Point | null;
  /** Seekers: set while inside a house */
  visit: HouseVisit | null;
  /** Hiders: set while going up or down a tree */
  climb: Climb | null;
}

export const createBrain = (patrolIndex: number): BotBrain => ({
  path: [],
  pathGoal: null,
  patrolIndex,
  tagCooldown: 0,
  targetId: null,
  suspect: null,
  heard: null,
  fleesUsed: 0,
  noticedFor: 0,
  rescueId: null,
  guard: null,
  visit: null,
  climb: null,
});

/** Walks one step toward the goal around obstacles. Returns false once it can get no closer. */
export function stepBot(
  bot: OfflineParticipant,
  brain: BotBrain,
  goal: Point,
  speed: number,
  dt: number
): boolean {
  let target: Point = goal;

  if (isPathClear(bot, goal)) {
    brain.path = [];
    brain.pathGoal = null;
  } else {
    if (
      !brain.pathGoal ||
      Math.hypot(brain.pathGoal.x - goal.x, brain.pathGoal.z - goal.z) > REPATH_DISTANCE
    ) {
      brain.path = findPath(bot, goal);
      brain.pathGoal = { x: goal.x, z: goal.z };
    }
    while (
      brain.path.length > 0 &&
      Math.hypot(brain.path[0].x - bot.x, brain.path[0].z - bot.z) < WAYPOINT_REACHED
    ) {
      brain.path.shift();
    }
    if (brain.path.length === 0) {
      bot.animState = 'idle';
      return false;
    }
    target = brain.path[0];
  }

  const dx = target.x - bot.x;
  const dz = target.z - bot.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.1) {
    bot.animState = 'idle';
    return false;
  }

  const step = Math.min(dist, speed * dt);
  const clamped = clampToBounds(
    bot.x + (dx / dist) * step,
    bot.z + (dz / dist) * step,
    PLAYER_ARENA_LIMIT
  );
  const resolved = resolveHorizontalCollisions(
    clamped.x,
    bot.y,
    clamped.z,
    BOT_RADIUS,
    SMALL_TOWN_COLLIDERS
  );
  bot.x = resolved.x;
  bot.z = resolved.z;
  bot.rotation = Math.atan2(dx, dz);
  bot.animState = speed > 5.8 ? 'run' : 'walk';
  return true;
}

export interface SeekTarget extends Point {
  id: string;
  y: number;
  concealed: boolean;
  room: number | null;
  furniture: number | null;
}

/** One frame of a seeker bot: chase who it sees, else check the last clue, else patrol. Returns a tagged id. */
export function stepSeeker(
  bot: OfflineParticipant,
  brain: BotBrain,
  hiders: SeekTarget[],
  ice: Point[],
  level: (typeof DIFFICULTIES)[Difficulty],
  dt: number
): string | null {
  brain.tagCooldown = Math.max(0, brain.tagCooldown - dt);
  if (brain.visit) return stepVisit(bot, brain, hiders, level, dt);

  // Stick with the current chase unless someone is far closer. Otherwise a bot between
  // two hiders flips target every frame, re-planning its path and going nowhere.
  const switchRange = brain.suspect
    ? Math.hypot(brain.suspect.x - bot.x, brain.suspect.z - bot.z) / 2
    : Infinity;

  let seen: SeekTarget | null = null;
  let seenDist = Infinity;
  for (const h of hiders) {
    if (h.room !== null) continue;
    const d = Math.hypot(h.x - bot.x, h.z - bot.z);
    const range = brain.heard
      ? TAG_DISTANCE
      : h.concealed
      ? CONCEALED_VISION
      : level.vision;
    if (h.id !== brain.targetId && d > switchRange) continue;
    if (d < range && d < seenDist && canSee(h, bot)) {
      seen = h;
      seenDist = d;
    }
  }

  if (seen) {
    brain.targetId = seen.id;
    brain.suspect = { x: seen.x, z: seen.z };
    if (seenDist <= TAG_DISTANCE && brain.tagCooldown <= 0) {
      brain.tagCooldown = 0.8;
      brain.suspect = null;
      return seen.id;
    }
    stepBot(bot, brain, seen, level.chaseSpeed, dt);
    return null;
  }

  if (brain.heard) {
    const near = Math.hypot(brain.heard.x - bot.x, brain.heard.z - bot.z) < 1.5;
    if (near || !stepBot(bot, brain, brain.heard, level.chaseSpeed, dt)) {
      const room = houseAt(brain.heard);
      brain.heard = null;
      if (room !== null) startVisit(bot, brain, room, true, level);
    }
    return null;
  }

  if (brain.suspect) {
    const near = Math.hypot(brain.suspect.x - bot.x, brain.suspect.z - bot.z) < 1.5;
    if (near || !stepBot(bot, brain, brain.suspect, level.chaseSpeed, dt)) {
      const room = houseAt(brain.suspect);
      brain.suspect = null;
      // Lost someone at a front door: they must have gone in
      if (room !== null) startVisit(bot, brain, room, true, level);
    }
    return null;
  }

  const [wx, wz] = PATROL_WAYPOINTS[brain.patrolIndex % PATROL_WAYPOINTS.length];
  const goal = brain.guard ?? { x: wx, z: wz };
  const arrived = Math.hypot(goal.x - bot.x, goal.z - bot.z) < 2.2;
  if (arrived || !stepBot(bot, brain, goal, level.patrolSpeed, dt)) {
    if (brain.guard) {
      const room = houseAt(brain.guard);
      brain.guard = null;
      if (room !== null) startVisit(bot, brain, room, false, level);
    } else {
      brain.patrolIndex++;
      if (Math.random() < level.houseChance) {
        brain.guard = { ...ROOMS[Math.floor(Math.random() * ROOMS.length)].door };
        return null;
      }
      if (ice.length > 0 && Math.random() < level.guardChance) {
        const { x, z } = ice[Math.floor(Math.random() * ice.length)];
        brain.guard = { x, z };
      }
    }
  }
  return null;
}

const HIDE_REACHED = 2.2;
const CLIMB_REACH = 3.5;
const HELP_DISTANCE = 1.6;
/** Time a hider takes to react: enough for a fast seeker to win the ambush */
const REACTION_SECONDS = 0.45;

/** A free outdoor spot (houses are too slow to search twice) well away from the seeker that does not mean running past it */
export function pickEscapeSpot(bot: OfflineParticipant, seeker: Point, taken: number[]): number | null {
  const awayX = bot.x - seeker.x;
  const awayZ = bot.z - seeker.z;
  const options = HIDING_SPOTS.map(([x, , z], index) => ({
    index,
    run: Math.hypot(x - bot.x, z - bot.z),
    fromSeeker: Math.hypot(x - seeker.x, z - seeker.z),
    away: (x - bot.x) * awayX + (z - bot.z) * awayZ > 0,
  }))
    .filter((o) => !taken.includes(o.index) && spotRoom(o.index) === null && o.run > 8 && o.fromSeeker > 14)
    .sort((a, b) => Number(b.away) - Number(a.away) || a.run - b.run)
    .slice(0, 4);
  return options.length > 0 ? options[Math.floor(Math.random() * options.length)].index : null;
}

/**
 * One frame of a hider bot: walk to its spot and tuck in, or bolt to a new one when a seeker
 * it can see gets close. With a `friend` to free, it goes there first unless a seeker turns up.
 * Returns true on the frame it starts running.
 */
export function stepHider(
  bot: OfflineParticipant,
  brain: BotBrain,
  seekers: OfflineParticipant[],
  takenSpots: number[],
  everyone: OfflineParticipant[],
  friend: OfflineParticipant | null,
  level: (typeof DIFFICULTIES)[Difficulty],
  dt: number
): boolean {
  if (bot.room !== null) return false; // sitting tight in the furniture
  if (brain.climb) {
    const isDone = stepClimb(brain.climb, dt);
    Object.assign(bot, climbPose(brain.climb));
    if (isDone) brain.climb = null;
    return false;
  }
  const [spotX, , spotZ] = HIDING_SPOTS[bot.targetSpotIndex % HIDING_SPOTS.length];
  if (bot.y > CLIMB_HEIGHT && (friend || bot.x !== spotX || bot.z !== spotZ)) {
    brain.climb = climbDown(bot, friend ?? { x: spotX, z: spotZ });
    return false;
  }
  let bolted = false;

  if (friend) {
    const threat = seekers.find(
      (s) => Math.hypot(s.x - bot.x, s.z - bot.z) < level.fleeRange && canSee(bot, s)
    );
    const arrived = Math.hypot(friend.x - bot.x, friend.z - bot.z) < HELP_DISTANCE;
    if (!threat && arrived) {
      bot.animState = 'idle';
      return false;
    }
    if (!threat && stepBot(bot, brain, friend, level.fleeSpeed, dt)) return false;
    // Give up for now; someone may try again after another delay
    brain.rescueId = null;
    friend.frozenFor = 0;
    if (threat) {
      bot.targetSpotIndex = pickEscapeSpot(bot, threat, takenSpots) ?? bot.targetSpotIndex;
      bolted = true;
    }
  }

  let [x, y, z] = HIDING_SPOTS[bot.targetSpotIndex % HIDING_SPOTS.length];
  const isTucked = bot.x === x && bot.z === z;

  if (isTucked && brain.fleesUsed < level.flees) {
    const threat = seekers.find(
      (s) => Math.hypot(s.x - bot.x, s.z - bot.z) < level.fleeRange && canSee(bot, s)
    );
    brain.noticedFor = threat ? brain.noticedFor + dt : 0;
    if (threat && brain.noticedFor >= REACTION_SECONDS) {
      const next = pickEscapeSpot(bot, threat, takenSpots);
      if (next !== null) {
        brain.noticedFor = 0;
        brain.fleesUsed++;
        brain.path = [];
        brain.pathGoal = null;
        bot.targetSpotIndex = next;
        if (bot.y > CLIMB_HEIGHT) return true; // climbs down first
        bot.y = 0; // out of the well
        [x, y, z] = HIDING_SPOTS[next];
        bolted = true;
      }
    }
  }

  const left = Math.hypot(x - bot.x, z - bot.z);
  const speed = seekers.length > 0 ? level.fleeSpeed : 6.8;
  // Paths to a tree can end just out of reach of its trunk: that is close enough to climb
  if (left < HIDE_REACHED || (!stepBot(bot, brain, { x, z }, speed, dt) && left < CLIMB_REACH)) {
    const room = spotRoom(bot.targetSpotIndex % HIDING_SPOTS.length);
    if (room !== null) {
      hideInRoom(bot, room, everyone);
      return bolted;
    }
    if (y > CLIMB_HEIGHT && !(bot.x === x && bot.z === z)) {
      brain.climb = climbUp(bot, [x, y, z]);
      return bolted;
    }
    // Tuck cleanly into the hiding spot (up in tree / inside kenaru / behind cover)
    bot.x = x;
    bot.y = y;
    bot.z = z;
    bot.animState = y === 0 ? 'idle' : 'crouch';
  }
  return bolted;
}
