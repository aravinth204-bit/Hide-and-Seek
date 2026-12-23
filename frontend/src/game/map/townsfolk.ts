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
const CHAT_DISTANCE = 2.4;
const CHAT_SECONDS = 8;
const CHAT_REST_SECONDS = 25;
/** A hider walking this close to someone passes for a townsperson */
const BLEND_DISTANCE = 3;

export interface Townsperson extends Point {
  yaw: number;
  isWalking: boolean;
  from: number;
  to: number;
  /** Seconds spent waiting for someone in the way */
  waited: number;
  /** Who this person stopped to talk to, and for how much longer */
  chatWith: Townsperson | null;
  chatFor: number;
  /** Seconds until in the mood for another chat */
  chatRest: number;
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
    chatWith: null,
    chatFor: 0,
    chatRest: 3,
  };
}

function turnTowards(p: Townsperson, dx: number, dz: number, dt: number) {
  const turn = Math.atan2(dx, dz) - p.yaw;
  p.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 6);
}

/**
 * One frame of strolling along the pavements: stops for a chat when two of them meet,
 * and briefly when someone is in the way
 */
export function stepTownsperson(p: Townsperson, town: Townsperson[], others: Point[], dt: number) {
  if (p.chatWith) {
    p.isWalking = false;
    turnTowards(p, p.chatWith.x - p.x, p.chatWith.z - p.z, dt);
    p.chatFor -= dt;
    if (p.chatFor <= 0) p.chatWith = null;
    return;
  }
  p.chatRest -= dt;
  const friend = town.find(
    (o) =>
      o !== p &&
      !o.chatWith &&
      Math.max(o.chatRest, p.chatRest) <= 0 &&
      Math.hypot(o.x - p.x, o.z - p.z) < CHAT_DISTANCE
  );
  if (friend) {
    const chat = { chatFor: CHAT_SECONDS, chatRest: CHAT_REST_SECONDS };
    Object.assign(p, chat, { chatWith: friend });
    Object.assign(friend, chat, { chatWith: p });
    return;
  }

  const dx = NODES[p.to].x - p.x;
  const dz = NODES[p.to].z - p.z;
  const distance = Math.hypot(dx, dz);

  if (distance < 0.2) {
    const options = LINKS[p.to].filter((node) => node !== p.from);
    p.from = p.to;
    p.to = options[Math.floor(Math.random() * options.length)];
    return;
  }

  const isBlocked = [...town, ...others].some((o) => {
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
  turnTowards(p, dx, dz, dt);
}

/** Seekers overlook a hider who strolls or stands next to a townsperson; running gives them away */
export const isBlendingIn = (me: Point & { animState: string }, town: Point[]) =>
  (me.animState === 'walk' || me.animState === 'idle') &&
  town.some((p) => Math.hypot(p.x - me.x, p.z - me.z) < BLEND_DISTANCE);
