export interface InteractiveHidingSpot {
  id: string;
  kind: 'tree' | 'well' | 'house' | 'maadi';
  label: string;
  /** World X, Z where the player approaches the spot */
  interactX: number;
  interactZ: number;
  /** World X, Y, Z where the player sits while hidden */
  hidePos: [number, number, number];
  /** World X, Z where the player lands when exiting */
  exitPos: [number, number];
  interactRadius: number;
}

export const WELL_POSITION: [number, number] = [30, -32];

export const INTERACTIVE_HIDING_SPOTS: InteractiveHidingSpot[] = [
  {
    id: 'well-kenaru',
    kind: 'well',
    label: 'Kenaru (Well)',
    interactX: WELL_POSITION[0],
    interactZ: WELL_POSITION[1],
    hidePos: [WELL_POSITION[0], -0.85, WELL_POSITION[1]],
    exitPos: [WELL_POSITION[0] - 2.3, WELL_POSITION[1]],
    interactRadius: 3.1,
  },
  {
    id: 'tree-climb-p1',
    kind: 'tree',
    label: 'Big Park Tree',
    interactX: 14,
    interactZ: -14,
    hidePos: [14, 2.9, -14],
    exitPos: [14, -11.8],
    interactRadius: 2.8,
  },
  {
    id: 'tree-climb-p2',
    kind: 'tree',
    label: 'Oak Park Tree',
    interactX: 36,
    interactZ: -24,
    hidePos: [36, 3.1, -24],
    exitPos: [33.8, -24],
    interactRadius: 2.9,
  },
  {
    id: 'tree-climb-p3',
    kind: 'tree',
    label: 'North Park Tree',
    interactX: 22,
    interactZ: -41,
    hidePos: [22, 3.0, -41],
    exitPos: [22, -38.8],
    interactRadius: 2.8,
  },
  {
    id: 'tree-climb-r1',
    kind: 'tree',
    label: 'Garden Tree',
    interactX: -43,
    interactZ: -42,
    hidePos: [-43, 2.7, -42],
    exitPos: [-40.8, -42],
    interactRadius: 2.8,
  },
  {
    id: 'tree-climb-r4',
    kind: 'tree',
    label: 'Alley Tree',
    interactX: -43,
    interactZ: -24,
    hidePos: [-43, 2.8, -24],
    exitPos: [-40.8, -24],
    interactRadius: 2.8,
  },
  // Residential Houses: Inside (Door) & Maadi (Rooftop)
  {
    id: 'house-1-inside',
    kind: 'house',
    label: 'Red House (Inside)',
    interactX: -34,
    interactZ: -29.2,
    hidePos: [-34, 0, -34],
    exitPos: [-34, -28.8],
    interactRadius: 3.2,
  },
  {
    id: 'house-1-maadi',
    kind: 'maadi',
    label: 'Red House Maadi',
    interactX: -28.2,
    interactZ: -34,
    hidePos: [-34, 5.7, -34],
    exitPos: [-28, -34],
    interactRadius: 3.2,
  },
  {
    id: 'house-2-inside',
    kind: 'house',
    label: 'Yellow House (Inside)',
    interactX: -18,
    interactZ: -29.2,
    hidePos: [-18, 0, -34],
    exitPos: [-18, -28.8],
    interactRadius: 3.2,
  },
  {
    id: 'house-2-maadi',
    kind: 'maadi',
    label: 'Yellow House Maadi',
    interactX: -12.8,
    interactZ: -34,
    hidePos: [-18, 5.4, -34],
    exitPos: [-12.5, -34],
    interactRadius: 3.2,
  },
  {
    id: 'house-3-inside',
    kind: 'house',
    label: 'Blue House (Inside)',
    interactX: -34,
    interactZ: -13.2,
    hidePos: [-34, 0, -18],
    exitPos: [-34, -12.8],
    interactRadius: 3.2,
  },
  {
    id: 'house-3-maadi',
    kind: 'maadi',
    label: 'Blue House Maadi',
    interactX: -28.5,
    interactZ: -18,
    hidePos: [-34, 5.6, -18],
    exitPos: [-28.2, -18],
    interactRadius: 3.2,
  },
  {
    id: 'house-4-inside',
    kind: 'house',
    label: 'Purple House (Inside)',
    interactX: -17,
    interactZ: -12.4,
    hidePos: [-17, 0, -17],
    exitPos: [-17, -12.0],
    interactRadius: 3.2,
  },
  {
    id: 'house-4-maadi',
    kind: 'maadi',
    label: 'Purple House Maadi',
    interactX: -12.0,
    interactZ: -17,
    hidePos: [-17, 5.2, -17],
    exitPos: [-11.8, -17],
    interactRadius: 3.2,
  },
];
