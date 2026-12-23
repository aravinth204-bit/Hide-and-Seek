import { resolveHorizontalCollisions } from '../map/collision';
import type { Point } from '../map/navigation';
import { SMALL_TOWN_COLLIDERS } from '../map/smallTownData';
import { BOT_RADIUS } from './botAI';
import type { DIFFICULTIES, Difficulty, OfflineParticipant } from './offlineTypes';

/** Down on the ground before getting up as a zombie: time for everyone else to run */
export const TURNING_SECONDS = 3;
/** Every catch adds a seeker, so rounds are shorter */
export const INFECTION_SEEK_SECONDS = 120;
export const LAST_SURVIVOR_POINTS = 100;

type Level = (typeof DIFFICULTIES)[Difficulty];

/** A caught bot is slower and sees less than the first seeker, or hiders would stand no chance */
export const infectedLevel = (level: Level): Level => ({
  ...level,
  vision: level.vision * 0.5,
  patrolSpeed: level.patrolSpeed * 0.65,
  chaseSpeed: level.chaseSpeed * 0.7,
  houseChance: level.houseChance * 0.5,
});

/** Puts a caught hider on the ground at `at` and on the seekers' side */
export function infect(p: OfflineParticipant, at: Point) {
  const { x, z } = resolveHorizontalCollisions(at.x, 0, at.z, BOT_RADIUS, SMALL_TOWN_COLLIDERS);
  Object.assign(p, { x, y: 0, z, role: 'seeker', isInfected: true, turningFor: TURNING_SECONDS });
}

const ELBOW_ROOM = 1;
const NUDGE_SPEED = 0.8;

/** One frame: zombies after the same hider drift apart instead of walking inside each other */
export function spreadOut(list: OfflineParticipant[], dt: number) {
  const bots = list.filter((p) => p.role === 'seeker' && !p.isHuman && p.room === null && p.turningFor <= 0);
  bots.forEach((a, i) => {
    for (const b of bots.slice(i + 1)) {
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const distance = Math.hypot(dx, dz);
      if (distance >= ELBOW_ROOM) continue;
      // Exactly on top of each other: any direction will do
      const [ux, uz] = distance > 0.01 ? [dx / distance, dz / distance] : [1, 0];
      for (const [p, side] of [[a, -1], [b, 1]] as const) {
        const step = side * NUDGE_SPEED * dt;
        const { x, z } = resolveHorizontalCollisions(p.x + ux * step, 0, p.z + uz * step, BOT_RADIUS, SMALL_TOWN_COLLIDERS);
        p.x = x;
        p.z = z;
      }
    }
  });
}
