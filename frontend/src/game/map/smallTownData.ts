import type { ColliderBox } from './collision';

export interface HouseDef {
  id: string;
  position: [number, number];
  size: [number, number, number];
  wallColor: string;
  roofColor: string;
  rotation?: number;
}

export interface TreeDef {
  id: string;
  position: [number, number];
  scale?: number;
  foliageColor?: string;
}

export interface BushDef {
  id: string;
  position: [number, number];
  scale?: number;
  color?: string;
}

export interface BoxDef {
  id: string;
  position: [number, number, number];
  size: [number, number, number];
  color?: string;
}

export interface ContainerDef {
  id: string;
  position: [number, number];
  length: number;
  width: number;
  height: number;
  color: string;
  rotate90?: boolean;
}

export interface BarrelDef {
  id: string;
  position: [number, number];
  color?: string;
}

export interface BenchDef {
  id: string;
  position: [number, number];
  rotation?: number;
}

export interface StallDef {
  id: string;
  position: [number, number];
  awningColor: string;
  rotation?: number;
}

export interface RockDef {
  id: string;
  position: [number, number];
  scale?: number;
}

export interface FenceDef {
  id: string;
  position: [number, number];
  length: number;
  rotate90?: boolean;
}

export const MAP_HALF_SIZE = 50;
export const PLAYER_ARENA_LIMIT = 47.5;

// ─── ZONE A: RESIDENTIAL (NW: x < -6, z < -6) ──────────────────────────────
export const HOUSES: HouseDef[] = [
  { id: 'house-1', position: [-34, -34], size: [10, 5.5, 8], wallColor: '#f8fafc', roofColor: '#e11d48' },
  { id: 'house-2', position: [-18, -34], size: [9, 5.2, 8], wallColor: '#fef3c7', roofColor: '#d97706' },
  { id: 'house-3', position: [-34, -18], size: [9.5, 5.4, 8], wallColor: '#dbeafe', roofColor: '#2563eb' },
  { id: 'house-4', position: [-17, -17], size: [8.5, 5.0, 7.5], wallColor: '#fce7f3', roofColor: '#7c3aed' },
];

export const FENCES: FenceDef[] = [
  { id: 'fence-1', position: [-34, -27], length: 8 },
  { id: 'fence-2', position: [-18, -27], length: 7 },
  { id: 'fence-3', position: [-26.5, -34], length: 7, rotate90: true },
  { id: 'fence-4', position: [-26.5, -18], length: 6, rotate90: true },
];

// ─── ZONE B: PARK (NE: x > 6, z < -6) ──────────────────────────────────────
export const BENCHES: BenchDef[] = [
  { id: 'bench-1', position: [19, -21], rotation: 0 },
  { id: 'bench-2', position: [29, -21], rotation: 0 },
  { id: 'bench-3', position: [24, -31], rotation: Math.PI },
  { id: 'bench-4', position: [14, -26], rotation: Math.PI / 2 },
];

export const ROCKS: RockDef[] = [
  { id: 'rock-1', position: [38, -14], scale: 1.4 },
  { id: 'rock-2', position: [41, -34], scale: 1.8 },
  { id: 'rock-3', position: [13, -38], scale: 1.2 },
  { id: 'rock-4', position: [33, -40], scale: 1.5 },
];

// ─── ZONE C: WAREHOUSE (SW: x < -6, z > 6) ─────────────────────────────────
export const WAREHOUSE_BUILDING: HouseDef = {
  id: 'warehouse-main',
  position: [-30, 32],
  size: [22, 8.5, 14],
  wallColor: '#475569',
  roofColor: '#1e293b',
};

export const CONTAINERS: ContainerDef[] = [
  { id: 'cont-1', position: [-15, 16], length: 8, width: 3.2, height: 3.2, color: '#0284c7' },
  { id: 'cont-2', position: [-27, 16], length: 8, width: 3.2, height: 3.2, color: '#ea580c' },
  { id: 'cont-3', position: [-39, 17], length: 7.5, width: 3.2, height: 3.2, color: '#16a34a', rotate90: true },
  { id: 'cont-4', position: [-13, 30], length: 7.5, width: 3.2, height: 3.2, color: '#7c3aed', rotate90: true },
];

export const CRATES: BoxDef[] = [
  { id: 'crate-1', position: [-20, 0.8, 22], size: [1.6, 1.6, 1.6] },
  { id: 'crate-2', position: [-22, 0.8, 22], size: [1.6, 1.6, 1.6] },
  { id: 'crate-3', position: [-21, 2.2, 22], size: [1.3, 1.3, 1.3] },
  { id: 'crate-4', position: [-34, 0.85, 22], size: [1.8, 1.7, 1.8] },
  { id: 'crate-5', position: [-14, 0.75, 40], size: [1.8, 1.5, 1.8] },
  { id: 'crate-6', position: [-42, 0.75, 36], size: [2.0, 1.5, 1.6] },
];

export const BARRELS: BarrelDef[] = [
  { id: 'barrel-1', position: [-25, 21], color: '#ef4444' },
  { id: 'barrel-2', position: [-26.2, 21.8], color: '#eab308' },
  { id: 'barrel-3', position: [-36, 22.5], color: '#0ea5e9' },
  { id: 'barrel-4', position: [-16.5, 38], color: '#ef4444' },
  { id: 'barrel-5', position: [-42, 28], color: '#eab308' },
];

// ─── ZONE D: MARKET (SE: x > 6, z > 6) ─────────────────────────────────────
export const SHOPS: HouseDef[] = [
  { id: 'shop-1', position: [34, 34], size: [10, 6, 8], wallColor: '#fef9c3', roofColor: '#0ea5e9' },
  { id: 'shop-2', position: [19, 36], size: [9.5, 5.8, 8], wallColor: '#e0e7ff', roofColor: '#8b5cf6' },
  { id: 'shop-3', position: [38, 19], size: [8, 5.5, 9.5], wallColor: '#ffedd5', roofColor: '#f97316' },
];

export const MARKET_STALLS: StallDef[] = [
  { id: 'stall-1', position: [15, 16], awningColor: '#ef4444' },
  { id: 'stall-2', position: [24, 16], awningColor: '#06b6d4' },
  { id: 'stall-3', position: [15, 24], awningColor: '#a855f7', rotation: Math.PI },
  { id: 'stall-4', position: [24, 24], awningColor: '#22c55e', rotation: Math.PI },
];

// ─── TREES & BUSHES (Across Residential & Park) ────────────────────────────
export const TREES: TreeDef[] = [
  // Residential
  { id: 'tree-r1', position: [-43, -42], scale: 1.1 },
  { id: 'tree-r2', position: [-26, -42], scale: 1.0 },
  { id: 'tree-r3', position: [-11, -40], scale: 1.05 },
  { id: 'tree-r4', position: [-43, -24], scale: 1.15 },
  { id: 'tree-r5', position: [-42, -10], scale: 1.0 },
  // Park
  { id: 'tree-p1', position: [14, -14], scale: 1.35, foliageColor: '#15803d' },
  { id: 'tree-p2', position: [36, -24], scale: 1.45, foliageColor: '#166534' },
  { id: 'tree-p3', position: [22, -41], scale: 1.4, foliageColor: '#16a34a' },
  { id: 'tree-p4', position: [42, -42], scale: 1.3, foliageColor: '#15803d' },
  { id: 'tree-p5', position: [42, -11], scale: 1.25, foliageColor: '#16a34a' },
  { id: 'tree-p6', position: [11, -33], scale: 1.2, foliageColor: '#15803d' },
];

export const BUSHES: BushDef[] = [
  { id: 'bush-1', position: [18, -14], scale: 1.2 },
  { id: 'bush-2', position: [31, -14], scale: 1.3 },
  { id: 'bush-3', position: [33, -29], scale: 1.15 },
  { id: 'bush-4', position: [18, -36], scale: 1.3 },
  { id: 'bush-5', position: [29, -37], scale: 1.1 },
  { id: 'bush-6', position: [-26, -26], scale: 1.0 },
  { id: 'bush-7', position: [-11, -24], scale: 1.1 },
  { id: 'bush-8', position: [-41, -34], scale: 1.05 },
  { id: 'bush-9', position: [40, 29], scale: 1.0 },
  { id: 'bush-10', position: [10, 42], scale: 1.15 },
];

export const STREET_LAMPS: [number, number][] = [
  [-7, -7], [7, -7], [-7, 7], [7, 7],
  [-7, -26], [7, -26], [-7, 26], [7, 26],
  [-26, -7], [26, -7], [-26, 7], [26, 7],
];

// ─── COLLIDERS GENERATED FROM MAP DATA ─────────────────────────────────────
function buildColliders(): ColliderBox[] {
  const list: ColliderBox[] = [];

  for (const h of [...HOUSES, WAREHOUSE_BUILDING, ...SHOPS]) {
    list.push({
      id: h.id,
      x: h.position[0],
      z: h.position[1],
      halfW: h.size[0] / 2,
      halfD: h.size[2] / 2,
      topY: h.size[1] + 2,
    });
  }

  for (const c of CONTAINERS) {
    list.push({
      id: c.id,
      x: c.position[0],
      z: c.position[1],
      halfW: (c.rotate90 ? c.width : c.length) / 2,
      halfD: (c.rotate90 ? c.length : c.width) / 2,
      topY: c.height,
    });
  }

  for (const b of CRATES) {
    list.push({
      id: b.id,
      x: b.position[0],
      z: b.position[2],
      halfW: b.size[0] / 2,
      halfD: b.size[2] / 2,
      topY: b.position[1] + b.size[1] / 2,
    });
  }

  for (const br of BARRELS) {
    list.push({
      id: br.id,
      x: br.position[0],
      z: br.position[1],
      halfW: 0.45,
      halfD: 0.45,
      topY: 1.2,
    });
  }

  for (const s of MARKET_STALLS) {
    list.push({
      id: s.id,
      x: s.position[0],
      z: s.position[1],
      halfW: 2.0,
      halfD: 1.1,
      topY: 2.4,
    });
  }

  for (const f of FENCES) {
    list.push({
      id: f.id,
      x: f.position[0],
      z: f.position[1],
      halfW: f.rotate90 ? 0.2 : f.length / 2,
      halfD: f.rotate90 ? f.length / 2 : 0.2,
      topY: 1.3,
    });
  }

  for (const t of TREES) {
    const s = t.scale ?? 1;
    list.push({
      id: t.id,
      x: t.position[0],
      z: t.position[1],
      halfW: 0.42 * s,
      halfD: 0.42 * s,
      topY: 4 * s,
    });
  }

  for (const r of ROCKS) {
    const s = r.scale ?? 1;
    list.push({
      id: r.id,
      x: r.position[0],
      z: r.position[1],
      halfW: 0.85 * s,
      halfD: 0.85 * s,
      topY: 1.1 * s,
    });
  }

  for (const bn of BENCHES) {
    const rot = bn.rotation ?? 0;
    const isVert = Math.abs(Math.sin(rot)) > 0.7;
    list.push({
      id: bn.id,
      x: bn.position[0],
      z: bn.position[1],
      halfW: isVert ? 0.45 : 1.15,
      halfD: isVert ? 1.15 : 0.45,
      topY: 0.8,
    });
  }

  // Park fountain collider (center of park area)
  list.push({
    id: 'park-fountain',
    x: 24,
    z: -26,
    halfW: 2.2,
    halfD: 2.2,
    topY: 1.4,
  });

  return list;
}

export const SMALL_TOWN_COLLIDERS: ColliderBox[] = buildColliders();
