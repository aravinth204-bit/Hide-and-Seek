export type CharacterAnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'climb'
  | 'climbDown'
  | 'crouch'
  | 'talk'
  | 'talk2'
  | 'victory'
  | 'yell'
  | 'sad';

export interface ObstacleBox {
  id: string;
  position: [number, number, number];
  size: [number, number, number];
  color: string;
}

export interface PlayerStateRef {
  position: { x: number; y: number; z: number };
  yaw: number;
  isGrounded: boolean;
  animState: CharacterAnimState;
}

export interface TouchInputState {
  moveX: number;
  moveY: number;
  sprint: boolean;
  jump: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
}

export const TEST_OBSTACLES: ObstacleBox[] = [
  { id: 'crate-1', position: [-5, 0.75, -4], size: [2, 1.5, 2], color: '#27325a' },
  { id: 'pillar-1', position: [5.5, 1.5, -5], size: [1.6, 3, 1.6], color: '#222b4f' },
  { id: 'wall-1', position: [0, 1.0, -9], size: [6, 2, 1.2], color: '#1f2847' },
  { id: 'crate-2', position: [-6, 0.6, 4.5], size: [2.4, 1.2, 1.6], color: '#2a3560' },
  { id: 'pillar-2', position: [6, 1.2, 4], size: [1.5, 2.4, 1.5], color: '#242e54' },
  { id: 'block-3', position: [2, 0.5, 7], size: [3, 1, 1.5], color: '#263058' },
];
