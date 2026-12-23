import type { DIFFICULTIES, Difficulty } from './offlineTypes';

/** The HUD warns this long before a strike: time to leave a tree */
export const WARNING_SECONDS = 4;
/** After a strike, trees, the well and roofs do not hide you from seekers this near, for this long */
export const LIT_SIGHT = 10;
const LIT_SECONDS = 1.5;
const FIRST_STRIKE = 14;
const MIN_GAP = 16;
const MAX_GAP = 26;
const RAIN_SIGHT = 0.85;

export interface Storm {
  /** Seconds until the next strike, and since the last one */
  next: number;
  since: number;
}

export const createStorm = (): Storm => ({ next: FIRST_STRIKE, since: Infinity });

/** One frame. Returns true when lightning strikes. */
export function stepStorm(storm: Storm, canStrike: boolean, dt: number): boolean {
  storm.since += dt;
  if (!canStrike) return false;
  storm.next -= dt;
  if (storm.next > 0) return false;
  storm.next = MIN_GAP + Math.random() * (MAX_GAP - MIN_GAP);
  storm.since = 0;
  return true;
}

export const isLit = (storm: Storm) => storm.since < LIT_SECONDS;

/** Brightness 0..1. Two pulses only: faster flicker can trigger seizures. */
export function flashOf({ since }: Storm, isCalm: boolean): number {
  if (since > 2) return 0;
  if (isCalm) return 0.3 * Math.exp(-since * 2.5);
  const second = since > 0.4 ? 0.7 * Math.exp(-(since - 0.4) * 4) : 0;
  return Math.max(Math.exp(-since * 7), second);
}

type Level = (typeof DIFFICULTIES)[Difficulty];

/** Everyone sees less far in the rain */
export const rainLevel = (level: Level): Level => ({
  ...level,
  vision: level.vision * RAIN_SIGHT,
  fleeRange: level.fleeRange * RAIN_SIGHT,
});
