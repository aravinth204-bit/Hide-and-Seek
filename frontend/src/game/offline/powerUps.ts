import type { Point } from '../map/navigation';
import type { OfflineRole } from './offlineTypes';

export type PowerKind = 'speed' | 'invisible' | 'freeze' | 'reveal';

export const POWERS: Record<PowerKind, { label: string; color: string; seconds: number }> = {
  speed: { label: 'Speed', color: '#facc15', seconds: 7 },
  invisible: { label: 'Invisible', color: '#c084fc', seconds: 7 },
  freeze: { label: 'Seekers frozen', color: '#67e8f9', seconds: 5 },
  reveal: { label: 'Hiders revealed', color: '#4ade80', seconds: 5 },
};

const KINDS_FOR_ROLE: Record<OfflineRole, PowerKind[]> = {
  hider: ['speed', 'invisible', 'freeze'],
  seeker: ['speed', 'reveal', 'speed'],
};

export const SPEED_BOOST = 1.5;
const PICKUP_RADIUS = 1.4;
const RESPAWN_SECONDS = 12;

/** Open ground spread over all four zones */
export const PICKUP_SPOTS: [number, number][] = [
  [0, -16], [16, 0], [-16, 0], [0, 16], [0, -36], [36, 0], [-36, 0], [0, 36],
  [-26, -23], [-9, -30], [20, -32], [36, -18], [-21, 19], [-9, 40], [20, 20], [28, 28],
];

export interface Pickup {
  kind: PowerKind;
  position: Point;
  /** Seconds until it appears; 0 when it can be taken */
  hiddenFor: number;
}

export interface PowerState {
  pickups: Pickup[];
  /** Seconds left of each running effect */
  active: Partial<Record<PowerKind, number>>;
}

function freeSpot(taken: Pickup[]): Point {
  const options = PICKUP_SPOTS.filter(
    ([x, z]) => !taken.some((p) => p.position.x === x && p.position.z === z)
  );
  const [x, z] = options[Math.floor(Math.random() * options.length)];
  return { x, z };
}

export const emptyPowers = (): PowerState => ({ pickups: [], active: {} });

/** `namesAlwaysShown`: hiders are already visible on this difficulty, so reveal would do nothing */
export function spawnPickups(state: PowerState, role: OfflineRole, namesAlwaysShown: boolean) {
  for (const kind of KINDS_FOR_ROLE[role]) {
    if (kind === 'reveal' && namesAlwaysShown) continue;
    state.pickups.push({ kind, position: freeSpot(state.pickups), hiddenFor: 0 });
  }
}

/** Advances timers one frame. Returns the power picked up by a player standing at `player`, if any. */
export function stepPowers(state: PowerState, player: Point | null, dt: number): PowerKind | null {
  for (const kind of Object.keys(state.active) as PowerKind[]) {
    const left = state.active[kind]! - dt;
    if (left > 0) state.active[kind] = left;
    else delete state.active[kind];
  }

  let taken: PowerKind | null = null;
  for (const pickup of state.pickups) {
    if (pickup.hiddenFor > 0) {
      pickup.hiddenFor = Math.max(0, pickup.hiddenFor - dt);
    } else if (
      player &&
      !taken &&
      Math.hypot(player.x - pickup.position.x, player.z - pickup.position.z) < PICKUP_RADIUS
    ) {
      taken = pickup.kind;
      state.active[taken] = POWERS[taken].seconds;
      pickup.position = freeSpot(state.pickups);
      pickup.hiddenFor = RESPAWN_SECONDS;
    }
  }
  return taken;
}
