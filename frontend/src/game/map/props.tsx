import type {
  BarrelDef,
  BenchDef,
  BoxDef,
  BushDef,
  ContainerDef,
  FenceDef,
  HouseDef,
  RockDef,
  StallDef,
  TreeDef,
} from './smallTownData';

export function House({ def }: { def: HouseDef }) {
  const [w, h, d] = def.size;
  return (
    <group position={[def.position[0], 0, def.position[1]]}>
      {/* Main walls */}
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={def.wallColor} roughness={0.78} />
      </mesh>
      {/* Roof prism (4-sided pyramid/hip roof) */}
      <mesh
        position={[0, h + 1.35, 0]}
        rotation={[0, Math.PI / 4, 0]}
        castShadow
        receiveShadow
      >
        <coneGeometry args={[Math.max(w, d) * 0.78, 2.7, 4]} />
        <meshStandardMaterial color={def.roofColor} roughness={0.65} />
      </mesh>
      {/* Door */}
      <mesh position={[0, 1.15, d / 2 + 0.04]}>
        <boxGeometry args={[1.4, 2.3, 0.08]} />
        <meshStandardMaterial color="#78350f" roughness={0.7} />
      </mesh>
      {/* Front Windows */}
      <mesh position={[-w * 0.28, h * 0.58, d / 2 + 0.04]}>
        <boxGeometry args={[1.3, 1.2, 0.06]} />
        <meshStandardMaterial color="#7dd3fc" roughness={0.2} metalness={0.35} />
      </mesh>
      <mesh position={[w * 0.28, h * 0.58, d / 2 + 0.04]}>
        <boxGeometry args={[1.3, 1.2, 0.06]} />
        <meshStandardMaterial color="#7dd3fc" roughness={0.2} metalness={0.35} />
      </mesh>
    </group>
  );
}

export function Building({ def }: { def: HouseDef }) {
  const [w, h, d] = def.size;
  return (
    <group position={[def.position[0], 0, def.position[1]]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={def.wallColor} roughness={0.7} metalness={0.15} />
      </mesh>
      {/* Roof parapet */}
      <mesh position={[0, h + 0.35, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.5, 0.7, d + 0.5]} />
        <meshStandardMaterial color={def.roofColor} roughness={0.6} />
      </mesh>
      {/* Warehouse roll-up door */}
      <mesh position={[0, 2.2, -d / 2 - 0.05]}>
        <boxGeometry args={[5.5, 4.4, 0.1]} />
        <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.35} />
      </mesh>
      {/* Stripe accent */}
      <mesh position={[0, h - 1.2, -d / 2 - 0.04]}>
        <boxGeometry args={[w - 1, 0.5, 0.08]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.45} />
      </mesh>
    </group>
  );
}

export function Tree({ def }: { def: TreeDef }) {
  const s = def.scale ?? 1;
  const foliage = def.foliageColor ?? '#22c55e';
  return (
    <group position={[def.position[0], 0, def.position[1]]} scale={s}>
      <mesh position={[0, 1.35, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.28, 0.4, 2.7, 7]} />
        <meshStandardMaterial color="#78350f" roughness={0.9} />
      </mesh>
      <mesh position={[0, 3.2, 0]} castShadow receiveShadow>
        <coneGeometry args={[1.9, 2.6, 7]} />
        <meshStandardMaterial color={foliage} roughness={0.8} />
      </mesh>
      <mesh position={[0, 4.5, 0]} castShadow receiveShadow>
        <coneGeometry args={[1.35, 2.2, 7]} />
        <meshStandardMaterial color="#4ade80" roughness={0.8} />
      </mesh>
    </group>
  );
}

export function Bush({ def }: { def: BushDef }) {
  const s = def.scale ?? 1;
  const color = def.color ?? '#16a34a';
  return (
    <group position={[def.position[0], 0, def.position[1]]} scale={s}>
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.72, 0]} />
        <meshStandardMaterial color={color} roughness={0.85} />
      </mesh>
      <mesh position={[0.45, 0.4, 0.25]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.48, 0]} />
        <meshStandardMaterial color="#22c55e" roughness={0.85} />
      </mesh>
      <mesh position={[-0.4, 0.42, -0.2]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.5, 0]} />
        <meshStandardMaterial color="#15803d" roughness={0.85} />
      </mesh>
    </group>
  );
}

export function BoxCrate({ def }: { def: BoxDef }) {
  return (
    <mesh position={def.position} castShadow receiveShadow>
      <boxGeometry args={def.size} />
      <meshStandardMaterial color={def.color ?? '#b45309'} roughness={0.8} />
    </mesh>
  );
}

export function ShippingContainer({ def }: { def: ContainerDef }) {
  return (
    <group
      position={[def.position[0], def.height / 2, def.position[1]]}
      rotation={[0, def.rotate90 ? Math.PI / 2 : 0, 0]}
    >
      <mesh castShadow receiveShadow>
        <boxGeometry args={[def.length, def.height, def.width]} />
        <meshStandardMaterial color={def.color} roughness={0.55} metalness={0.3} />
      </mesh>
      {/* Subtle trim */}
      <mesh position={[0, def.height / 2 - 0.15, 0]}>
        <boxGeometry args={[def.length + 0.08, 0.2, def.width + 0.08]} />
        <meshStandardMaterial color="#0f172a" roughness={0.6} />
      </mesh>
    </group>
  );
}

export function Barrel({ def }: { def: BarrelDef }) {
  return (
    <mesh position={[def.position[0], 0.58, def.position[1]]} castShadow receiveShadow>
      <cylinderGeometry args={[0.42, 0.42, 1.16, 10]} />
      <meshStandardMaterial color={def.color ?? '#ef4444'} roughness={0.5} metalness={0.35} />
    </mesh>
  );
}

export function Bench({ def }: { def: BenchDef }) {
  return (
    <group
      position={[def.position[0], 0, def.position[1]]}
      rotation={[0, def.rotation ?? 0, 0]}
    >
      <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.1, 0.14, 0.7]} />
        <meshStandardMaterial color="#92400e" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.85, -0.3]} castShadow receiveShadow>
        <boxGeometry args={[2.1, 0.48, 0.12]} />
        <meshStandardMaterial color="#b45309" roughness={0.8} />
      </mesh>
      <mesh position={[-0.85, 0.24, 0]} castShadow>
        <boxGeometry args={[0.14, 0.48, 0.62]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} />
      </mesh>
      <mesh position={[0.85, 0.24, 0]} castShadow>
        <boxGeometry args={[0.14, 0.48, 0.62]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} />
      </mesh>
    </group>
  );
}

export function MarketStall({ def }: { def: StallDef }) {
  return (
    <group
      position={[def.position[0], 0, def.position[1]]}
      rotation={[0, def.rotation ?? 0, 0]}
    >
      {/* Counter */}
      <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.8, 1.2, 1.8]} />
        <meshStandardMaterial color="#d97706" roughness={0.8} />
      </mesh>
      {/* Poles */}
      <mesh position={[-1.7, 1.65, -0.75]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 2.2, 6]} />
        <meshStandardMaterial color="#78350f" roughness={0.7} />
      </mesh>
      <mesh position={[1.7, 1.65, -0.75]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 2.2, 6]} />
        <meshStandardMaterial color="#78350f" roughness={0.7} />
      </mesh>
      <mesh position={[-1.7, 1.65, 0.75]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 2.2, 6]} />
        <meshStandardMaterial color="#78350f" roughness={0.7} />
      </mesh>
      <mesh position={[1.7, 1.65, 0.75]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 2.2, 6]} />
        <meshStandardMaterial color="#78350f" roughness={0.7} />
      </mesh>
      {/* Awning */}
      <mesh position={[0, 2.75, 0]} rotation={[0.14, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.2, 0.22, 2.5]} />
        <meshStandardMaterial color={def.awningColor} roughness={0.65} />
      </mesh>
    </group>
  );
}

export function Rock({ def }: { def: RockDef }) {
  const s = def.scale ?? 1;
  return (
    <mesh position={[def.position[0], 0.45 * s, def.position[1]]} scale={s} castShadow receiveShadow>
      <dodecahedronGeometry args={[0.85, 0]} />
      <meshStandardMaterial color="#64748b" roughness={0.92} />
    </mesh>
  );
}

export function FenceSegment({ def }: { def: FenceDef }) {
  return (
    <group
      position={[def.position[0], 0, def.position[1]]}
      rotation={[0, def.rotate90 ? Math.PI / 2 : 0, 0]}
    >
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[def.length, 0.14, 0.14]} />
        <meshStandardMaterial color="#fef3c7" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.95, 0]} castShadow receiveShadow>
        <boxGeometry args={[def.length, 0.14, 0.14]} />
        <meshStandardMaterial color="#fef3c7" roughness={0.85} />
      </mesh>
      <mesh position={[-def.length / 2 + 0.15, 0.58, 0]} castShadow>
        <boxGeometry args={[0.2, 1.16, 0.2]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.8} />
      </mesh>
      <mesh position={[def.length / 2 - 0.15, 0.58, 0]} castShadow>
        <boxGeometry args={[0.2, 1.16, 0.2]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.8} />
      </mesh>
    </group>
  );
}

export function StreetLamp({ position }: { position: [number, number] }) {
  return (
    <group position={[position[0], 0, position[1]]}>
      <mesh position={[0, 2.2, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.12, 4.4, 6]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.5} />
      </mesh>
      <mesh position={[0, 4.45, 0]}>
        <sphereGeometry args={[0.26, 8, 8]} />
        <meshStandardMaterial color="#fef08a" emissive="#fde047" emissiveIntensity={0.8} />
      </mesh>
    </group>
  );
}
