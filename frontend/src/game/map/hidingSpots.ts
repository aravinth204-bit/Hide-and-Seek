import { TREES } from './smallTownData';

export interface InteractiveHidingSpot {
  id: string;
  kind: 'tree' | 'well' | 'house' | 'maadi';
  label: string;
  /** World X, Z where the player approaches the spot */
  interactX: number;
  interactZ: number;
  /** World X, Y, Z where the player sits while hidden */
  hidePos: [number, number, number];
  interactRadius: number;
}

export const WELL_POSITION: [number, number] = [30, -32];

const TREE_LABELS: Record<string, string> = {
  'tree-r1': 'Garden Tree',
  'tree-r2': 'Backyard Tree',
  'tree-r3': 'Roadside Tree',
  'tree-r4': 'Alley Tree',
  'tree-r5': 'Street Tree',
  'tree-p1': 'Big Park Tree',
  'tree-p2': 'Oak Park Tree',
  'tree-p3': 'North Park Tree',
  'tree-p4': 'Corner Park Tree',
  'tree-p5': 'East Park Tree',
  'tree-p6': 'West Park Tree',
};

export const INTERACTIVE_HIDING_SPOTS: InteractiveHidingSpot[] = [
  {
    id: 'well-kenaru',
    kind: 'well',
    label: 'Kenaru (Well)',
    interactX: WELL_POSITION[0],
    interactZ: WELL_POSITION[1],
    hidePos: [WELL_POSITION[0], -0.85, WELL_POSITION[1]],
    interactRadius: 3.1,
  },
  // Every tree on the map can be climbed
  ...TREES.map(
    (t): InteractiveHidingSpot => ({
      id: `climb-${t.id}`,
      kind: 'tree',
      label: TREE_LABELS[t.id] ?? 'Tree',
      interactX: t.position[0],
      interactZ: t.position[1],
      hidePos: [t.position[0], 1.6 + (t.scale ?? 1), t.position[1]],
      interactRadius: 2.8,
    })
  ),
  // Residential Houses: Inside (Door) & Maadi (Rooftop)
  {
    id: 'house-1-inside',
    kind: 'house',
    label: 'Red House (Inside)',
    interactX: -34,
    interactZ: -29.2,
    hidePos: [-34, 0, -34],
    interactRadius: 3.2,
  },
  {
    id: 'house-1-maadi',
    kind: 'maadi',
    label: 'Red House Maadi',
    interactX: -28.2,
    interactZ: -34,
    hidePos: [-34, 5.7, -34],
    interactRadius: 3.2,
  },
  {
    id: 'house-2-inside',
    kind: 'house',
    label: 'Yellow House (Inside)',
    interactX: -18,
    interactZ: -29.2,
    hidePos: [-18, 0, -34],
    interactRadius: 3.2,
  },
  {
    id: 'house-2-maadi',
    kind: 'maadi',
    label: 'Yellow House Maadi',
    interactX: -12.8,
    interactZ: -34,
    hidePos: [-18, 5.4, -34],
    interactRadius: 3.2,
  },
  {
    id: 'house-3-inside',
    kind: 'house',
    label: 'Blue House (Inside)',
    interactX: -34,
    interactZ: -13.2,
    hidePos: [-34, 0, -18],
    interactRadius: 3.2,
  },
  {
    id: 'house-3-maadi',
    kind: 'maadi',
    label: 'Blue House Maadi',
    interactX: -28.5,
    interactZ: -18,
    hidePos: [-34, 5.6, -18],
    interactRadius: 3.2,
  },
  {
    id: 'house-4-inside',
    kind: 'house',
    label: 'Purple House (Inside)',
    interactX: -17,
    interactZ: -12.4,
    hidePos: [-17, 0, -17],
    interactRadius: 3.2,
  },
  {
    id: 'house-4-maadi',
    kind: 'maadi',
    label: 'Purple House Maadi',
    interactX: -12.0,
    interactZ: -17,
    hidePos: [-17, 5.2, -17],
    interactRadius: 3.2,
  },
];
