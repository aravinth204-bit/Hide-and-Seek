import type { ColliderBox } from './collision';
import { PLAYER_ARENA_LIMIT, SMALL_TOWN_COLLIDERS } from './smallTownData';

export interface Point {
  x: number;
  z: number;
}

interface Point3 extends Point {
  y: number;
}

// Tree colliders are only trunks: too thin to hide a player or block the camera
export const SIGHT_BLOCKERS = SMALL_TOWN_COLLIDERS.filter((c) => !c.id.startsWith('tree-'));

/**
 * How far along from→to (0..1) the segment first enters a collider, or 1 if clear.
 * Boxes that already contain `from` are ignored.
 */
export function firstHit(
  from: Point3,
  to: Point3,
  colliders: ColliderBox[],
  pad = 0
): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  let nearest = 1;

  for (const c of colliders) {
    let enter = 0;
    let exit = 1;
    const clip = (start: number, delta: number, min: number, max: number) => {
      if (Math.abs(delta) < 1e-9) {
        if (start <= min || start >= max) exit = -1;
        return;
      }
      const a = (min - start) / delta;
      const b = (max - start) / delta;
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
    };
    clip(from.x, dx, c.x - c.halfW - pad, c.x + c.halfW + pad);
    clip(from.z, dz, c.z - c.halfD - pad, c.z + c.halfD + pad);
    clip(from.y, dy, -1, c.topY + pad);
    if (enter > 0 && enter < exit) nearest = Math.min(nearest, enter);
  }
  return nearest;
}

const EYE_HEIGHT = 1.3;

/** `target` goes first so the house or crate it is hiding in is ignored */
export function canSee(target: Point3, viewer: Point3): boolean {
  return (
    firstHit(
      { x: target.x, y: target.y + EYE_HEIGHT, z: target.z },
      { x: viewer.x, y: viewer.y + EYE_HEIGHT, z: viewer.z },
      SIGHT_BLOCKERS
    ) === 1
  );
}

// ─── Grid A* around the static town colliders (1 cell = 1 unit) ─────────────
const HALF = Math.floor(PLAYER_ARENA_LIMIT);
const SIZE = HALF * 2 + 1;
const CLEARANCE = 0.5; // bot radius (0.42) plus a little slack
// Under the bot radius: from inside the padding, a line through the wall would look clear
const LINE_CLEARANCE = 0.4;

const blocked = new Uint8Array(SIZE * SIZE);
for (let row = 0; row < SIZE; row++) {
  for (let col = 0; col < SIZE; col++) {
    const x = col - HALF;
    const z = row - HALF;
    if (
      SMALL_TOWN_COLLIDERS.some(
        (c) =>
          Math.abs(x - c.x) < c.halfW + CLEARANCE && Math.abs(z - c.z) < c.halfD + CLEARANCE
      )
    ) {
      blocked[row * SIZE + col] = 1;
    }
  }
}

const toPoint = (cell: number): Point => ({
  x: (cell % SIZE) - HALF,
  z: Math.floor(cell / SIZE) - HALF,
});

function nearestFreeCell(p: Point): number {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < blocked.length; i++) {
    if (blocked[i]) continue;
    const c = toPoint(i);
    const d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  return best;
}

export function isPathClear(from: Point, to: Point): boolean {
  return (
    firstHit({ ...from, y: 0.5 }, { ...to, y: 0.5 }, SMALL_TOWN_COLLIDERS, LINE_CLEARANCE) === 1
  );
}

const NEIGHBOURS = [-1, 0, 1]
  .flatMap((dr) => [-1, 0, 1].map((dc) => [dr, dc]))
  .filter(([dr, dc]) => dr !== 0 || dc !== 0);

/** Binary min-heap of cells ordered by score */
class CellHeap {
  private cells: number[] = [];
  private scores: number[] = [];

  get size() {
    return this.cells.length;
  }

  push(cell: number, score: number) {
    let i = this.cells.length;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (this.scores[up] <= score) break;
      this.cells[i] = this.cells[up];
      this.scores[i] = this.scores[up];
      i = up;
    }
    this.cells[i] = cell;
    this.scores[i] = score;
  }

  pop(): number {
    const top = this.cells[0];
    const cell = this.cells.pop()!;
    const score = this.scores.pop()!;
    const n = this.cells.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        let child = i * 2 + 1;
        if (child >= n) break;
        if (child + 1 < n && this.scores[child + 1] < this.scores[child]) child++;
        if (this.scores[child] >= score) break;
        this.cells[i] = this.cells[child];
        this.scores[i] = this.scores[child];
        i = child;
      }
      this.cells[i] = cell;
      this.scores[i] = score;
    }
    return top;
  }
}

/** Waypoints from→to walking around obstacles. Ends as near `to` as a bot can stand. */
export function findPath(from: Point, to: Point): Point[] {
  const start = nearestFreeCell(from);
  const goal = nearestFreeCell(to);
  const goalPoint = toPoint(goal);
  const heuristic = (cell: number) => {
    const p = toPoint(cell);
    return Math.hypot(p.x - goalPoint.x, p.z - goalPoint.z);
  };

  const cost = new Float32Array(blocked.length).fill(Infinity);
  const parent = new Int32Array(blocked.length).fill(-1);
  const closed = new Uint8Array(blocked.length);
  const open = new CellHeap();
  open.push(start, heuristic(start));
  cost[start] = 0;

  while (open.size > 0) {
    const current = open.pop();
    if (current === goal) break;
    if (closed[current]) continue; // stale duplicate
    closed[current] = 1;

    const row = Math.floor(current / SIZE);
    const col = current % SIZE;
    for (const [dr, dc] of NEIGHBOURS) {
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || c < 0 || r >= SIZE || c >= SIZE) continue;
      const next = r * SIZE + c;
      if (blocked[next] || closed[next]) continue;
      // No squeezing diagonally past a corner
      if (dr && dc && (blocked[row * SIZE + c] || blocked[r * SIZE + col])) continue;
      const nextCost = cost[current] + (dr && dc ? Math.SQRT2 : 1);
      if (nextCost < cost[next]) {
        cost[next] = nextCost;
        parent[next] = current;
        open.push(next, nextCost + heuristic(next));
      }
    }
  }

  const cells: Point[] = [];
  for (let c = goal; c !== -1; c = parent[c]) cells.unshift(toPoint(c));

  // Drop waypoints that can be walked past in a straight line
  const path: Point[] = [];
  let anchor = cells[0];
  path.push(anchor);
  for (let i = 1; i < cells.length; i++) {
    if (i + 1 === cells.length || !isPathClear(anchor, cells[i + 1])) {
      anchor = cells[i];
      path.push(anchor);
    }
  }
  return path;
}
