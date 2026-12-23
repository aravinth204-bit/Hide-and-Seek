import { ROOMS } from '../map/rooms';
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
  /** Freeze mode: where this player stands as ice, and how the rescue is going */
  frozenAt: { x: number; z: number } | null;
  frozenFor: number;
  timesFrozen: number;
  /** 0..1, free at 1 */
  thaw: number;
  /** Seconds left in which a freed player cannot be caught */
  safeFor: number;
  /** House this player is in (x and z are then inside its room), and the furniture hidden in */
  room: number | null;
  furniture: number | null;
  /** Infection mode: caught, so now a seeker too; it lies on the ground for `turningFor` more seconds */
  isInfected: boolean;
  turningFor: number;
  /** Shown in a speech bubble */
  saying: string | null;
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
/** A hider in a hiding spot, or standing still as a prop, is only spotted this close */
export const CONCEALED_VISION = 4.5;
export const WHISTLE_POINTS = 50;
export const WHISTLE_COOLDOWN_MS = 8000;

export type Difficulty = 'easy' | 'medium' | 'hard';

export const DIFFICULTIES: Record<
  Difficulty,
  {
    label: string;
    /** Seeker bots */
    vision: number;
    patrolSpeed: number;
    chaseSpeed: number;
    /** Hider bots: bolt when a visible seeker is this close, at most `flees` times each */
    fleeRange: number;
    fleeSpeed: number;
    flees: number;
    /** Freeze mode: bots out rescuing at once, how long they wait, and how often seekers check on ice */
    rescuers: number;
    rescueDelay: number;
    guardChance: number;
    /** Seeker bots: how often a patrol turns into a look inside a house, and how much they open */
    houseChance: number;
    furnitureChecks: number;
    /** When you are the seeker */
    seekSeconds: number;
    radarLastSeconds: number;
    showHiderNames: boolean;
    showSeekersOnMap: boolean;
    scoreMultiplier: number;
  }
> = {
  easy: {
    label: 'Easy',
    vision: 12,
    patrolSpeed: 4.8,
    chaseSpeed: 5.2,
    fleeRange: 6,
    fleeSpeed: 4.2,
    flees: 1,
    rescuers: 1,
    rescueDelay: 14,
    guardChance: 0.15,
    houseChance: 0.1,
    furnitureChecks: 1,
    seekSeconds: 270,
    radarLastSeconds: 240,
    showHiderNames: true,
    showSeekersOnMap: true,
    scoreMultiplier: 1,
  },
  medium: {
    label: 'Medium',
    vision: 18,
    patrolSpeed: 5.6,
    chaseSpeed: 6.1,
    fleeRange: 7.5,
    fleeSpeed: 5.2,
    flees: 2,
    rescuers: 1,
    rescueDelay: 9,
    guardChance: 0.3,
    houseChance: 0.18,
    furnitureChecks: 2,
    seekSeconds: 210,
    radarLastSeconds: 90,
    showHiderNames: false,
    showSeekersOnMap: false,
    scoreMultiplier: 1.5,
  },
  hard: {
    label: 'Hard',
    vision: 26,
    patrolSpeed: 6.4,
    chaseSpeed: 7.4,
    fleeRange: 9,
    fleeSpeed: 6.2,
    flees: 3,
    rescuers: 1,
    rescueDelay: 6,
    guardChance: 0.45,
    houseChance: 0.25,
    furnitureChecks: 3,
    seekSeconds: 180,
    radarLastSeconds: 45,
    showHiderNames: false,
    showSeekersOnMap: false,
    scoreMultiplier: 2,
  },
};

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
  // Front doors: these hiders go in and hide in the furniture. Keep last, see spotRoom.
  ...ROOMS.map(({ door }): [number, number, number] => [door.x, 0, door.z]),
];

/** The house a hiding spot leads into, or null for an outdoor spot */
export function spotRoom(index: number): number | null {
  const room = index - (HIDING_SPOTS.length - ROOMS.length);
  return room < 0 ? null : room;
}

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
  [-44, 31],
  [-22, 41],
  [0, 22],
  [20, 20],
  [36, 26],
  [27, 43],
];
