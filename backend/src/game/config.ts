export const GAME_CONFIG = {
  MAX_PLAYERS: 10,
  MIN_PLAYERS: 2,
  STARTING_SECONDS: 3,
  HIDING_SECONDS: 30,
  SEEKING_SECONDS: 300, // 5 minutes
  TAG_DISTANCE: 2.5,
  ARENA_LIMIT: 47.5,
  MAX_HEIGHT: 12,
  MAX_STEP_DISTANCE: 4.5,
  SEEKER_SPAWN: { x: 0, y: 0, z: 0 },
} as const;

export type GamePhase =
  | 'WAITING'
  | 'STARTING'
  | 'HIDING'
  | 'SEEKING'
  | 'FINISHED';

export type PlayerRole = 'none' | 'hider' | 'seeker';
export type PlayerStatus = 'alive' | 'out';
