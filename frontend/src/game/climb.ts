import type { Point } from './map/navigation';
import type { CharacterAnimState } from './types';

export interface Pose extends Point {
  y: number;
  rotation: number;
  animState: CharacterAnimState;
}

/** Someone on the way up to (or down from) a tree or roof: run to its foot, climb, step across */
export interface Climb {
  from: Point;
  foot: Point;
  top: readonly [number, number, number];
  up: boolean;
  /** Seconds into the climb, and how long its three parts take */
  time: number;
  approach: number;
  rise: number;
  cross: number;
}

const RUN_SPEED = 7;
const CLIMB_SPEED = 2.6;
/** Going down is quicker */
const DESCENT_RATE = 1.7;
const TRUNK_DISTANCE = 0.95;
/** Higher than this off the ground, a player has to climb down */
export const CLIMB_HEIGHT = 0.5;

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const facing = (a: Point, b: Point) => Math.atan2(b.x - a.x, b.z - a.z);

/** Without a fixed `foot`, climbs the side of the trunk that faces `from` */
export function climbUp(from: Point, top: Climb['top'], foot?: Point): Climb {
  const centre = { x: top[0], z: top[2] };
  const angle = facing(centre, from);
  const at = foot ?? {
    x: centre.x + Math.sin(angle) * TRUNK_DISTANCE,
    z: centre.z + Math.cos(angle) * TRUNK_DISTANCE,
  };
  return {
    from: { x: from.x, z: from.z },
    foot: { x: at.x, z: at.z },
    top,
    up: true,
    time: 0,
    approach: distance(from, at) / RUN_SPEED,
    rise: top[1] / CLIMB_SPEED,
    cross: Math.max(0.15, distance(at, centre) / RUN_SPEED),
  };
}

const total = (c: Climb) => c.approach + c.rise + c.cross;

/** From the top, down the side that faces `towards` */
export function climbDown(at: Point & { y: number }, towards: Point): Climb {
  const climb = { ...climbUp(towards, [at.x, at.y, at.z]), approach: 0, up: false };
  climb.time = total(climb);
  return climb;
}

export const isAtTop = (c: Climb) => c.up && c.time >= total(c);

/** Returns true once it has arrived at the top, or back on the ground */
export function stepClimb(c: Climb, dt: number): boolean {
  if (c.up) {
    c.time = Math.min(total(c), c.time + dt);
    return isAtTop(c);
  }
  // Turning back before the climb has begun just ends it
  if (c.time <= c.approach) return true;
  c.time = Math.max(c.approach, c.time - dt * DESCENT_RATE);
  return c.time <= c.approach;
}

export function climbPose(c: Climb): Pose {
  const [topX, topY, topZ] = c.top;
  const top = { x: topX, z: topZ };
  const lerp = (a: Point, b: Point, t: number) => ({
    x: a.x + (b.x - a.x) * t,
    z: a.z + (b.z - a.z) * t,
  });
  const climbing = c.up ? 'climb' : 'climbDown';
  const rotation = facing(c.foot, top);

  if (isAtTop(c)) return { ...top, y: topY, rotation, animState: 'crouch' };
  if (c.time < c.approach) {
    const at = lerp(c.from, c.foot, c.time / c.approach);
    return { ...at, y: 0, rotation: facing(c.from, c.foot), animState: 'run' };
  }
  const risen = (c.time - c.approach) / c.rise;
  if (risen <= 1) return { ...c.foot, y: topY * risen, rotation, animState: climbing };

  const isRoof = distance(c.foot, top) > 2;
  return {
    ...lerp(c.foot, top, (c.time - c.approach - c.rise) / c.cross),
    y: topY,
    rotation: isRoof && !c.up ? rotation + Math.PI : rotation,
    animState: isRoof ? 'run' : climbing,
  };
}
