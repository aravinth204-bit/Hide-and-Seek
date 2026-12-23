import { memo } from 'react';
import { ENTRY, FURNITURE, ROOMS, ROOM_HALF_D, ROOM_HALF_W } from './rooms';

type Vec3 = [number, number, number];

const WALL_HEIGHT = 3.4;
const [CUPBOARD, BED, SOFA, TRUNK] = FURNITURE;

/** Blocks that make up the furniture: position, size, colour */
const BLOCKS: [Vec3, Vec3, string][] = [
  // Cupboard: body, two doors, handles
  [[CUPBOARD.x, 1.3, CUPBOARD.z], [2.4, 2.6, 1.1], '#7c4a21'],
  [[CUPBOARD.x - 0.58, 1.35, CUPBOARD.z + 0.57], [1.08, 2.3, 0.06], '#a3672f'],
  [[CUPBOARD.x + 0.58, 1.35, CUPBOARD.z + 0.57], [1.08, 2.3, 0.06], '#a3672f'],
  [[CUPBOARD.x - 0.12, 1.3, CUPBOARD.z + 0.63], [0.07, 0.3, 0.07], '#fde68a'],
  [[CUPBOARD.x + 0.12, 1.3, CUPBOARD.z + 0.63], [0.07, 0.3, 0.07], '#fde68a'],
  // Bed: dark gap underneath, frame, blanket, pillow, headboard
  [[BED.x, 0.22, BED.z], [2.1, 0.44, 2.9], '#241a14'],
  [[BED.x, 0.55, BED.z], [2.4, 0.24, 3.2], '#8b5a2b'],
  [[BED.x, 0.78, BED.z + 0.35], [2.3, 0.24, 2.4], '#0e7490'],
  [[BED.x, 0.8, BED.z - 1.15], [1.7, 0.26, 0.6], '#f8fafc'],
  [[BED.x, 0.85, BED.z - 1.6], [2.4, 1.7, 0.14], '#7c4a21'],
  // Sofa: seat, back, arms
  [[SOFA.x + 0.15, 0.35, SOFA.z], [1.3, 0.7, 3], '#be3455'],
  [[SOFA.x - 0.55, 0.75, SOFA.z], [0.4, 1.5, 3], '#9f2546'],
  [[SOFA.x + 0.15, 0.55, SOFA.z - 1.35], [1.3, 1.1, 0.3], '#9f2546'],
  [[SOFA.x + 0.15, 0.55, SOFA.z + 1.35], [1.3, 1.1, 0.3], '#9f2546'],
  // Trunk: body, lid, lock
  [[TRUNK.x, 0.4, TRUNK.z], [1.3, 0.8, 1.9], '#4d5d3a'],
  [[TRUNK.x, 0.9, TRUNK.z], [1.4, 0.2, 2], '#65794c'],
  [[TRUNK.x - 0.7, 0.72, TRUNK.z], [0.06, 0.24, 0.24], '#fde68a'],
  // TV on the back wall
  [[0.3, 1.9, -ROOM_HALF_D + 0.08], [2, 1.15, 0.1], '#0f172a'],
  [[0.3, 1.9, -ROOM_HALF_D + 0.14], [1.85, 1, 0.02], '#38bdf8'],
];

/** Seen from inside only, so the camera can stand behind a wall and look through it */
const WALLS: { position: Vec3; turn: number; width: number }[] = [
  { position: [0, WALL_HEIGHT / 2, -ROOM_HALF_D], turn: 0, width: ROOM_HALF_W * 2 },
  { position: [0, WALL_HEIGHT / 2, ROOM_HALF_D], turn: Math.PI, width: ROOM_HALF_W * 2 },
  { position: [-ROOM_HALF_W, WALL_HEIGHT / 2, 0], turn: Math.PI / 2, width: ROOM_HALF_D * 2 },
  { position: [ROOM_HALF_W, WALL_HEIGHT / 2, 0], turn: -Math.PI / 2, width: ROOM_HALF_D * 2 },
];

const flat: Vec3 = [-Math.PI / 2, 0, 0];

/** The room of the house the player is in */
export const RoomScene = memo(function RoomScene({ room }: { room: number }) {
  const { origin, wallColor } = ROOMS[room];
  return (
    <group position={[origin.x, 0, origin.z]}>
      <mesh rotation={flat} receiveShadow>
        <planeGeometry args={[ROOM_HALF_W * 2, ROOM_HALF_D * 2]} />
        <meshStandardMaterial color="#b98555" roughness={0.9} />
      </mesh>
      <mesh rotation={flat} position={[0, 0.01, 0]} receiveShadow>
        <planeGeometry args={[4.6, 3.6]} />
        <meshStandardMaterial color="#9f3a38" roughness={1} />
      </mesh>
      <mesh rotation={flat} position={[0, 0.02, 0]} receiveShadow>
        <planeGeometry args={[3.9, 2.9]} />
        <meshStandardMaterial color="#e8b04b" roughness={1} />
      </mesh>
      {/* Glowing mat: the way out */}
      <mesh rotation={flat} position={[ENTRY.x, 0.03, ENTRY.z + 0.3]}>
        <planeGeometry args={[1.8, 1.1]} />
        <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.5} />
      </mesh>
      {WALLS.map(({ position, turn, width }) => (
        <mesh key={turn} position={position} rotation={[0, turn, 0]}>
          <planeGeometry args={[width, WALL_HEIGHT]} />
          <meshStandardMaterial color={wallColor} roughness={0.95} />
        </mesh>
      ))}
      <mesh position={[0, 1.2, ROOM_HALF_D - 0.02]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.5, 2.4]} />
        <meshStandardMaterial color="#7c4a21" roughness={0.8} />
      </mesh>
      {BLOCKS.map(([position, size, color], i) => (
        <mesh key={i} position={position}>
          <boxGeometry args={size} />
          <meshStandardMaterial color={color} roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
});
