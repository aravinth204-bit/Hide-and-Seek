import type { Point } from './navigation';

/** Pavement network: the plaza corners, and both sides at the far end of each road */
const EDGE = 4;
const FAR = 45;
const NODES: Point[] = [
  { x: -EDGE, z: -EDGE },
  { x: EDGE, z: -EDGE },
  { x: EDGE, z: EDGE },
  { x: -EDGE, z: EDGE },
  { x: -EDGE, z: -FAR },
  { x: EDGE, z: -FAR },
  { x: FAR, z: -EDGE },
  { x: FAR, z: EDGE },
  { x: EDGE, z: FAR },
  { x: -EDGE, z: FAR },
  { x: -FAR, z: EDGE },
  { x: -FAR, z: -EDGE },
];
/** Nodes joined by a straight walk along or across a road */
const LINKS = [
  [1, 3, 4, 11],
  [0, 2, 5, 6],
  [1, 3, 7, 8],
  [0, 2, 9, 10],
  [0, 5],
  [1, 4],
  [1, 7],
  [2, 6],
  [2, 9],
  [3, 8],
  [3, 11],
  [0, 10],
];

const WALK_SPEED = 1.7;
const PERSONAL_SPACE = 1.1;
const MAX_WAIT_SECONDS = 1.5;
/** A hider walking this close to someone passes for a townsperson */
const BLEND_DISTANCE = 3;

export interface Townsperson extends Point {
  yaw: number;
  isWalking: boolean;
  from: number;
  to: number;
  /** Seconds spent waiting for someone in the way */
  waited: number;
}

export function createTownsperson(index: number): Townsperson {
  const from = (index * 5 + 4) % NODES.length; // spread over the four roads
  const to = LINKS[from][0];
  const along = Math.random();
  return {
    x: NODES[from].x + (NODES[to].x - NODES[from].x) * along,
    z: NODES[from].z + (NODES[to].z - NODES[from].z) * along,
    yaw: Math.atan2(NODES[to].x - NODES[from].x, NODES[to].z - NODES[from].z),
    isWalking: true,
    from,
    to,
    waited: 0,
  };
}

/** One frame of strolling along the pavements, pausing briefly when someone is in the way */
export function stepTownsperson(p: Townsperson, others: Point[], dt: number) {
  const dx = NODES[p.to].x - p.x;
  const dz = NODES[p.to].z - p.z;
  const distance = Math.hypot(dx, dz);

  if (distance < 0.2) {
    const options = LINKS[p.to].filter((node) => node !== p.from);
    p.from = p.to;
    p.to = options[Math.floor(Math.random() * options.length)];
    return;
  }

  const isBlocked = others.some((o) => {
    const ox = o.x - p.x;
    const oz = o.z - p.z;
    return o !== p && Math.hypot(ox, oz) < PERSONAL_SPACE && ox * dx + oz * dz > 0;
  });
  if (!isBlocked) p.waited = 0;
  else if (p.waited < MAX_WAIT_SECONDS) {
    p.waited += dt;
    p.isWalking = false;
    return;
  }

  const step = Math.min(distance, WALK_SPEED * dt);
  p.x += (dx / distance) * step;
  p.z += (dz / distance) * step;
  p.isWalking = true;
  const turn = Math.atan2(dx, dz) - p.yaw;
  p.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 6);
}

/** Seekers overlook a hider who strolls or stands next to a townsperson; running gives them away */
export const isBlendingIn = (me: Point & { animState: string }, town: Point[]) =>
  (me.animState === 'walk' || me.animState === 'idle') &&
  town.some((p) => Math.hypot(p.x - me.x, p.z - me.z) < BLEND_DISTANCE);
