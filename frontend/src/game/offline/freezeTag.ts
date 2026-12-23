import { resolveHorizontalCollisions } from '../map/collision';
import type { Point } from '../map/navigation';
import { SMALL_TOWN_COLLIDERS } from '../map/smallTownData';
import { BOT_RADIUS, pickEscapeSpot, type BotBrain } from './botAI';
import { leaveRoom } from './houseVisit';
import type { DIFFICULTIES, Difficulty, OfflineParticipant } from './offlineTypes';

/**
 * Freeze: caught hiders turn to ice and friends can free them. Classic: caught means out.
 * Infection: the caught become seekers.
 */
export const GAME_MODES = {
  freeze: { label: 'Freeze Tag', intro: 'Caught hiders turn to ice. Friends can free them!' },
  infection: { label: 'Infection', intro: 'Caught hiders become zombies and hunt the rest!' },
  classic: { label: 'Classic', intro: 'Caught hiders are out.' },
};
export type GameMode = keyof typeof GAME_MODES;

/** Same reach as a tag, so wherever a seeker could catch someone, a friend can free them */
export const RESCUE_DISTANCE = 2.6;
export const RESCUE_POINTS = 75;
/** Caught again after this many rescues, a hider stays frozen: rounds must be winnable */
export const RESCUES_PER_PLAYER = 1;
/** Extra time for a human seeker, who has to catch many hiders twice */
export const FREEZE_EXTRA_SECONDS = 90;
const RESCUE_SECONDS = 2;
const SAFE_SECONDS = 3;
/** Bots do not walk up to ice with a seeker this close to it */
const GUARDED_RANGE = 12;

export const canBeFreed = (p: OfflineParticipant) =>
  p.frozenAt !== null && p.timesFrozen <= RESCUES_PER_PLAYER;

/** Turns a caught hider to ice on the ground, so friends can reach someone caught up a tree */
export function freeze(p: OfflineParticipant, at: Point) {
  const { x, z } = resolveHorizontalCollisions(at.x, 0, at.z, BOT_RADIUS, SMALL_TOWN_COLLIDERS);
  Object.assign(p, { x, y: 0, z, frozenAt: { x, z }, frozenFor: 0, thaw: 0, animState: 'idle' });
  p.timesFrozen++;
}

export interface RescueEvent {
  type: 'started' | 'freed';
  helper: OfflineParticipant;
  friend: OfflineParticipant;
}

/** One frame of rescues: sends bots to frozen friends and thaws anyone with a helper beside them */
export function stepRescues(
  list: OfflineParticipant[],
  brains: BotBrain[],
  level: (typeof DIFFICULTIES)[Difficulty],
  humanCanHelp: boolean,
  dt: number
): RescueEvent[] {
  const events: RescueEvent[] = [];
  const seekers = list.filter((p) => p.role === 'seeker');
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

  for (const p of list) p.safeFor = Math.max(0, p.safeFor - dt);

  brains.forEach((b, i) => {
    if (b.rescueId === null) return;
    const friend = list.find((p) => p.id === b.rescueId);
    if (list[i].isOut || !friend || !canBeFreed(friend)) b.rescueId = null;
  });

  // list[0] is the human, so a frozen human gets help first
  for (const friend of list) {
    if (!canBeFreed(friend)) continue;
    friend.frozenFor += dt;

    const sent = brains.filter((b) => b.rescueId !== null);
    if (
      sent.length < level.rescuers &&
      friend.frozenFor > level.rescueDelay &&
      !sent.some((b) => b.rescueId === friend.id) &&
      !seekers.some((s) => distance(s, friend) < GUARDED_RANGE)
    ) {
      let nearest = -1;
      list.forEach((p, i) => {
        if (p.isHuman || p.isOut || p.role !== 'hider' || brains[i].rescueId) return;
        if (nearest < 0 || distance(p, friend) < distance(list[nearest], friend)) nearest = i;
      });
      if (nearest >= 0) {
        brains[nearest].rescueId = friend.id;
        list[nearest].y = Math.max(0, list[nearest].y); // out of the well
        leaveRoom(list[nearest]);
      }
    }

    const helper = list.find(
      (p, i) =>
        p.role === 'hider' &&
        !p.isOut &&
        distance(p, friend) <= RESCUE_DISTANCE &&
        (p.isHuman ? humanCanHelp : brains[i].rescueId === friend.id)
    );
    if (!helper) {
      friend.thaw = Math.max(0, friend.thaw - dt / RESCUE_SECONDS);
      continue;
    }
    if (friend.thaw === 0) events.push({ type: 'started', helper, friend });
    friend.thaw += dt / RESCUE_SECONDS;
    if (friend.thaw < 1) continue;

    Object.assign(friend, { isOut: false, frozenAt: null, thaw: 0, safeFor: SAFE_SECONDS });
    brains[list.indexOf(friend)].climb = null; // in case it was caught halfway up a tree
    for (const b of brains) if (b.rescueId === friend.id) b.rescueId = null;
    if (!friend.isHuman && seekers.length > 0) {
      // The seeker knows the old spot
      const taken = list.filter((p) => !p.isOut).map((p) => p.targetSpotIndex);
      const threat = seekers.reduce((a, b) => (distance(b, friend) < distance(a, friend) ? b : a));
      friend.targetSpotIndex = pickEscapeSpot(friend, threat, taken) ?? friend.targetSpotIndex;
    }
    events.push({ type: 'freed', helper, friend });
  }
  return events;
}
