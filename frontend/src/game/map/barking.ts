import type { Point } from './navigation';

/** Where and when a dog last barked, for the mini-map; one entry per dog */
export interface Bark extends Point {
  at: number;
}

export interface BarkState {
  /** Seconds left of the current barking fit; 0 = quiet */
  fit: number;
  /** Seconds before it minds a seeker again */
  rest: number;
  next: number;
  count: number;
}

export const createBarkState = (): BarkState => ({ fit: 0, rest: 0, next: 0, count: 0 });

/** Dogs notice a seeker on the move this close */
export const BARK_DISTANCE = 10;
const FIT_SECONDS = 5;
const REST_SECONDS = 7;
/** Woof-woof, breath, woof-woof... */
const GAP_SECONDS = 0.32;
const BREATH_SECONDS = 1;

/** One frame of a dog's temper. Returns true on the frames it barks. */
export function stepBarking(s: BarkState, seekerIsNear: boolean, dt: number): boolean {
  if (s.fit <= 0) {
    s.rest -= dt;
    if (!seekerIsNear || s.rest > 0) return false;
    Object.assign(s, { fit: FIT_SECONDS, next: 0, count: 0 });
  }
  s.fit -= dt;
  s.next -= dt;
  if (s.fit <= 0 || (!seekerIsNear && s.count >= 2)) {
    Object.assign(s, { fit: 0, rest: REST_SECONDS });
    return false;
  }
  if (s.next > 0) return false;
  s.count++;
  s.next = s.count % 2 === 1 ? GAP_SECONDS : BREATH_SECONDS;
  return true;
}
