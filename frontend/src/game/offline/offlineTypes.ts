import type { CharacterAnimState } from '../types';

export type OfflinePhase = 'SETUP' | 'HIDING' | 'SEEKING' | 'FINISHED';
export type OfflineRole = 'seeker' | 'hider';

export interface OfflineParticipant {
  id: string;
  name: string;
  isHuman: boolean;
  role: OfflineRole;
  x: number;
  y: number;
  z: number;
  rotation: number;
  animState: CharacterAnimState;
  isOut: boolean;
  iceNumber: number | null; // 1..9
  targetSpotIndex: number;
}

export const BOT_NAMES = [
  'Karthik',
  'Priya',
  'Arjun',
  'Divya',
  'Vicky',
  'Meena',
  'Surya',
  'Anitha',
  'Bala',
];

export const COUNT_MAX = 50; // Eye-close count 1 -> 50
export const HIDING_DURATION_SECONDS = 25; // Real-time seconds for 1..50 count
export const SEEKING_DURATION_SECONDS = 180; // 3 minutes
export const TAG_DISTANCE = 2.6;

/**
 * Real tight hiding spots across Small Town:
 * [x, y, z] — includes inside the Kenaru (well), up on top of trees,
 * tucked tightly behind houses, bushes, containers, crates, and stalls.
 */
export const HIDING_SPOTS: [number, number, number][] = [
  // Inside the Kenaru (Well)
  [30, -0.85, -32],
  // Up on top of climbable trees
  [14, 2.9, -14],
  [36, 3.1, -24],
  [22, 3.0, -41],
  [-43, 2.7, -42],
  [-43, 2.8, -24],
  // Behind Residential houses & bushes (NW)
  [-34, 0, -39.2],
  [-18, 0, -39.2],
  [-34, 0, -23.2],
  [-17, 0, -22.2],
  [-26, 0, -27.2],
  [-11, 0, -25.4],
  // Behind Park bushes & rocks (NE)
  [18, 0, -15.4],
  [31, 0, -15.4],
  [33, 0, -30.5],
  [41, 0, -36.0],
  // Tucked behind Warehouse containers & crates (SW)
  [-15, 0, 18.6],
  [-27, 0, 18.6],
  [-41.5, 0, 17],
  [-20, 0, 23.6],
  [-34, 0, 23.8],
  [-14, 0, 41.8],
  // Behind Market stalls & shops (SE)
  [15, 0, 18.0],
  [24, 0, 18.0],
  [34, 0, 39.2],
  [19, 0, 41.2],
  [38, 0, 25.0],
];

/** Waypoints used by the Bot Seeker to patrol all 4 zones. */
export const PATROL_WAYPOINTS: [number, number][] = [
  [0, -24],
  [-25, -26],
  [-34, -40],
  [0, -20],
  [24, -18],
  [36, -32],
  [20, -39],
  [0, 0],
  [-24, 20],
  [-38, 28],
  [-22, 41],
  [0, 22],
  [20, 20],
  [36, 26],
  [28, 40],
];
