import type { ColliderBox } from './collision';
import type { InteractiveHidingSpot } from './hidingSpots';
import type { Point } from './navigation';

/**
 * House interiors. Each house has its own room, far outside the town, so walking in is a jump
 * between two points and nobody in the town is ever "near" someone indoors.
 */
export const ROOM_HALF_W = 6;
export const ROOM_HALF_D = 5;
const FIRST_ROOM_X = 300;
const ROOM_SPACING = 40;

export interface HouseRoom {
  name: string;
  wallColor: string;
  /** Centre of the house in town, and where people stand to open its door */
  house: Point;
  door: Point;
  /** Centre of the room */
  origin: Point;
}

const ROOM_DATA: Omit<HouseRoom, 'origin'>[] = [
  { name: 'Red House', wallColor: '#e8a598', house: { x: -34, z: -34 }, door: { x: -34, z: -29.2 } },
  { name: 'Yellow House', wallColor: '#ecd08a', house: { x: -18, z: -34 }, door: { x: -18, z: -29.2 } },
  { name: 'Blue House', wallColor: '#9cc3e6', house: { x: -34, z: -18 }, door: { x: -34, z: -13.2 } },
  { name: 'Purple House', wallColor: '#c4aee6', house: { x: -17, z: -17 }, door: { x: -17, z: -12.4 } },
];

export const ROOMS: HouseRoom[] = ROOM_DATA.map((room, i) => ({
  ...room,
  origin: { x: FIRST_ROOM_X + i * ROOM_SPACING, z: 0 },
}));

/** The door is in the middle of the front (+z) wall */
export const ENTRY: Point = { x: 0, z: ROOM_HALF_D - 1 };

/** Everything below is relative to the centre of the room; `stand` is where to climb in from */
export const FURNITURE = [
  { label: 'Cupboard', x: -4.1, z: -4.3, width: 2.4, depth: 1.2, height: 2.6, stand: { x: -4.1, z: -3 } },
  { label: 'Bed', x: 4.6, z: -3.3, width: 2.4, depth: 3.2, height: 0.9, stand: { x: 2.7, z: -3 } },
  { label: 'Sofa', x: -5, z: 1.4, width: 1.6, depth: 3, height: 1.1, stand: { x: -3.5, z: 1.4 } },
  { label: 'Trunk', x: 5.1, z: 2, width: 1.4, depth: 2, height: 1, stand: { x: 3.7, z: 2 } },
];

export const ROOM_COLLIDERS: ColliderBox[] = ROOMS.flatMap(({ origin }, room) => {
  const box = (id: string, x: number, z: number, halfW: number, halfD: number, topY = 9) => ({
    id: `room-${room}-${id}`,
    x: origin.x + x,
    z: origin.z + z,
    halfW,
    halfD,
    topY,
  });
  return [
    ...FURNITURE.map((f) => box(f.label, f.x, f.z, f.width / 2, f.depth / 2)),
    // Last, so nobody pushed aside by furniture ends up in a wall
    box('left', -ROOM_HALF_W - 1, 0, 1, ROOM_HALF_D + 2),
    box('right', ROOM_HALF_W + 1, 0, 1, ROOM_HALF_D + 2),
    box('back', 0, -ROOM_HALF_D - 1, ROOM_HALF_W + 2, 1),
    box('front', 0, ROOM_HALF_D + 1, ROOM_HALF_W + 2, 1),
  ];
});

export const inRoom = (room: number, local: Point): Point => ({
  x: ROOMS[room].origin.x + local.x,
  z: ROOMS[room].origin.z + local.z,
});

/** What the player can use indoors: furniture to hide in (or search), and the way out */
export const ROOM_SPOTS: InteractiveHidingSpot[] = ROOMS.flatMap((_, room) => {
  const exit = inRoom(room, ENTRY);
  return [
    ...FURNITURE.map((f, furniture): InteractiveHidingSpot => {
      const stand = inRoom(room, f.stand);
      const at = inRoom(room, f);
      return {
        id: `room-${room}-${f.label}`,
        kind: 'furniture',
        label: f.label,
        interactX: stand.x,
        interactZ: stand.z,
        hidePos: [at.x, 0, at.z],
        interactRadius: 1.7,
        room,
        furniture,
      };
    }),
    {
      id: `room-${room}-exit`,
      kind: 'exit',
      label: ROOMS[room].name,
      interactX: exit.x,
      interactZ: exit.z,
      hidePos: [exit.x, 0, exit.z],
      interactRadius: 1.8,
      room,
    },
  ];
});

const DOOR_REACH = 3.2;

/** The house whose door is at this place in town, if any */
export function houseAt(p: Point): number | null {
  const room = ROOMS.findIndex(({ door }) => Math.hypot(door.x - p.x, door.z - p.z) < DOOR_REACH);
  return room < 0 ? null : room;
}

/** Where someone is on the town map: people indoors count as standing at their front door */
export const townPosition = (p: Point & { room: number | null }): Point =>
  p.room === null ? p : ROOMS[p.room].door;

/** Distance as the seeker radar and the heartbeat feel it, also between indoors and outdoors */
export function townDistance(
  a: Point & { room: number | null },
  b: Point & { room: number | null }
): number {
  const [from, to] = a.room === b.room ? [a, b] : [townPosition(a), townPosition(b)];
  return Math.hypot(from.x - to.x, from.z - to.z);
}
