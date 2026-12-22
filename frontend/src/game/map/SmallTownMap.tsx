import { memo } from 'react';
import { useGLTF } from '@react-three/drei';
import {
  BARRELS,
  BENCHES,
  BUSHES,
  CONTAINERS,
  CRATES,
  FENCES,
  HOUSES,
  MAP_HALF_SIZE,
  MARKET_STALLS,
  ROCKS,
  SHOPS,
  STREET_LAMPS,
  TREES,
  WAREHOUSE_BUILDING,
} from './smallTownData';
import { WELL_POSITION } from './hidingSpots';
import {
  Barrel,
  Bench,
  BoxCrate,
  Building,
  Bush,
  FenceSegment,
  House,
  MarketStall,
  Rock,
  ShippingContainer,
  StreetLamp,
} from './props';
import { GLBHouse } from './GLBHouse';

const HOUSE_MODEL_URLS = [
  '/models/old_indian_village_house.glb',
  '/models/house_driveway.glb',
  '/models/old_village_house.glb',
  '/models/loly_ploy_village_house_free.glb',
];

const TREE_MODEL_URLS = [
  '/models/anime_nature_tree_01.glb',
  '/models/jabami_anime_tree_v1.glb',
  '/models/jabami_anime_tree_v2.glb',
  '/models/tree_low_poly_lowpoly.glb',
];

[...HOUSE_MODEL_URLS, ...TREE_MODEL_URLS].forEach((url) => useGLTF.preload(url));

// Static scene: memo keeps HUD state changes from re-rendering it
export const SmallTownMap = memo(function SmallTownMap() {
  const size = MAP_HALF_SIZE * 2;

  return (
    <group name="small-town-map">
      {/* Main Ground Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[size, size]} />
        <meshStandardMaterial color="#4d9b54" roughness={0.95} />
      </mesh>

      {/* Zone Ground Surfaces */}
      {/* Zone B: Park lush lawn */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[28, 0.01, -28]} receiveShadow>
        <planeGeometry args={[42, 42]} />
        <meshStandardMaterial color="#3f8f4b" roughness={0.95} />
      </mesh>
      {/* Zone C: Warehouse concrete pad */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-28, 0.01, 28]} receiveShadow>
        <planeGeometry args={[42, 42]} />
        <meshStandardMaterial color="#64748b" roughness={0.9} />
      </mesh>
      {/* Zone D: Market cobblestone plaza */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[28, 0.01, 28]} receiveShadow>
        <planeGeometry args={[42, 42]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.85} />
      </mesh>

      {/* Cross Roads (connecting all 4 zones) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
        <planeGeometry args={[10, size]} />
        <meshStandardMaterial color="#334155" roughness={0.88} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.021, 0]} receiveShadow>
        <planeGeometry args={[size, 10]} />
        <meshStandardMaterial color="#334155" roughness={0.88} />
      </mesh>

      {/* Central Town Plaza Ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]} receiveShadow>
        <circleGeometry args={[7.5, 24]} />
        <meshStandardMaterial color="#475569" roughness={0.85} />
      </mesh>

      {/* Road Center Dashed Lines (North-South) */}
      {[-42, -32, -22, -12, 12, 22, 32, 42].map((z) => (
        <mesh key={`dash-z-${z}`} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, z]}>
          <planeGeometry args={[0.35, 3.2]} />
          <meshStandardMaterial color="#facc15" roughness={0.6} />
        </mesh>
      ))}
      {/* Road Center Dashed Lines (East-West) */}
      {[-42, -32, -22, -12, 12, 22, 32, 42].map((x) => (
        <mesh key={`dash-x-${x}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.03, 0]}>
          <planeGeometry args={[3.2, 0.35]} />
          <meshStandardMaterial color="#facc15" roughness={0.6} />
        </mesh>
      ))}

      {/* Subtle Town Boundary Curb Walls */}
      <mesh position={[0, 0.5, -MAP_HALF_SIZE]} receiveShadow>
        <boxGeometry args={[size, 1, 1]} />
        <meshStandardMaterial color="#475569" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.5, MAP_HALF_SIZE]} receiveShadow>
        <boxGeometry args={[size, 1, 1]} />
        <meshStandardMaterial color="#475569" roughness={0.8} />
      </mesh>
      <mesh position={[-MAP_HALF_SIZE, 0.5, 0]} receiveShadow>
        <boxGeometry args={[1, 1, size]} />
        <meshStandardMaterial color="#475569" roughness={0.8} />
      </mesh>
      <mesh position={[MAP_HALF_SIZE, 0.5, 0]} receiveShadow>
        <boxGeometry args={[1, 1, size]} />
        <meshStandardMaterial color="#475569" roughness={0.8} />
      </mesh>

      {/* ZONE A: Residential (Real GLB Indian / Village Houses) */}
      {HOUSES.map((h, idx) => (
        <GLBHouse
          key={h.id}
          url={HOUSE_MODEL_URLS[idx % HOUSE_MODEL_URLS.length]}
          position={h.position}
          targetWidth={h.size[0]}
          targetHeight={h.size[1] + 1.5}
        />
      ))}
      {FENCES.map((f) => (
        <FenceSegment key={f.id} def={f} />
      ))}

      {/* ZONE B: Park */}
      {/* Decorative Fountain */}
      <group position={[24, 0, -26]}>
        <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.2, 2.4, 0.8, 12]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.5, 0]}>
          <cylinderGeometry args={[1.85, 1.85, 0.65, 12]} />
          <meshStandardMaterial color="#38bdf8" roughness={0.2} metalness={0.3} />
        </mesh>
        <mesh position={[0, 1.0, 0]} castShadow>
          <cylinderGeometry args={[0.35, 0.45, 1.2, 8]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.7} />
        </mesh>
      </group>
      {/* Kenaru (Village Well — interactive hiding spot) */}
      <group position={[WELL_POSITION[0], 0, WELL_POSITION[1]]}>
        {/* Outer stone wall ring */}
        <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.65, 1.8, 1.1, 14, 1, true]} />
          <meshStandardMaterial color="#78716c" roughness={0.92} side={2} />
        </mesh>
        {/* Top stone rim */}
        <mesh position={[0, 1.1, 0]} rotation={[Math.PI / 2, 0, 0]} receiveShadow>
          <torusGeometry args={[1.55, 0.22, 8, 16]} />
          <meshStandardMaterial color="#a8a29e" roughness={0.85} />
        </mesh>
        {/* Dark water base inside */}
        <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.45, 14]} />
          <meshStandardMaterial color="#0c4a6e" roughness={0.25} metalness={0.35} />
        </mesh>
        {/* Wooden roof posts */}
        <mesh position={[-1.4, 1.9, 0]} castShadow>
          <boxGeometry args={[0.16, 2.0, 0.16]} />
          <meshStandardMaterial color="#78350f" roughness={0.85} />
        </mesh>
        <mesh position={[1.4, 1.9, 0]} castShadow>
          <boxGeometry args={[0.16, 2.0, 0.16]} />
          <meshStandardMaterial color="#78350f" roughness={0.85} />
        </mesh>
        {/* Cross beam & small pitched roof */}
        <mesh position={[0, 2.85, 0]} castShadow>
          <boxGeometry args={[3.1, 0.16, 0.18]} />
          <meshStandardMaterial color="#78350f" roughness={0.85} />
        </mesh>
        <mesh position={[0, 3.2, 0]} castShadow>
          <coneGeometry args={[2.1, 1.1, 4]} />
          <meshStandardMaterial color="#92400e" roughness={0.8} />
        </mesh>
      </group>

      {BENCHES.map((b) => (
        <Bench key={b.id} def={b} />
      ))}
      {ROCKS.map((r) => (
        <Rock key={r.id} def={r} />
      ))}

      {/* ZONE C: Warehouse */}
      <Building def={WAREHOUSE_BUILDING} />
      {CONTAINERS.map((c) => (
        <ShippingContainer key={c.id} def={c} />
      ))}
      {CRATES.map((c) => (
        <BoxCrate key={c.id} def={c} />
      ))}
      {BARRELS.map((b) => (
        <Barrel key={b.id} def={b} />
      ))}

      {/* ZONE D: Market */}
      {SHOPS.map((s) => (
        <House key={s.id} def={s} />
      ))}
      {MARKET_STALLS.map((s) => (
        <MarketStall key={s.id} def={s} />
      ))}

      {/* Shared Nature & Street Props (Real Lightweight GLB Trees) */}
      {TREES.map((t, idx) => (
        <GLBHouse
          key={t.id}
          url={TREE_MODEL_URLS[idx % TREE_MODEL_URLS.length]}
          position={t.position}
          targetWidth={3.6 * (t.scale ?? 1)}
          targetHeight={5.8 * (t.scale ?? 1)}
        />
      ))}
      {BUSHES.map((b) => (
        <Bush key={b.id} def={b} />
      ))}
      {STREET_LAMPS.map((pos, idx) => (
        <StreetLamp key={`lamp-${idx}`} position={pos} />
      ))}
    </group>
  );
});
