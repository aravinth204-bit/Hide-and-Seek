import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh, MeshBasicMaterial } from 'three';
import { POWERS, type PowerState } from './powerUps';

const MAX_PICKUPS = 3;

/** Floating gems with a light beam, placed each frame from the shared power state */
export function PowerUpPickups({ powersRef }: { powersRef: React.MutableRefObject<PowerState> }) {
  const groupRef = useRef<Group>(null);

  useFrame(({ clock }) => {
    groupRef.current?.children.forEach((gem, i) => {
      const pickup = powersRef.current.pickups[i];
      gem.visible = Boolean(pickup) && pickup.hiddenFor === 0;
      if (!gem.visible) return;
      for (const part of gem.children) {
        ((part as Mesh).material as MeshBasicMaterial).color.set(POWERS[pickup.kind].color);
      }
      gem.position.set(pickup.position.x, 0, pickup.position.z);
      gem.children[0].position.y = 1.1 + Math.sin(clock.elapsedTime * 2.5) * 0.15;
      gem.children[0].rotation.y = clock.elapsedTime * 2;
    });
  });

  return (
    <group ref={groupRef}>
      {Array.from({ length: MAX_PICKUPS }, (_, i) => (
        <group key={i} visible={false}>
          <mesh>
            <octahedronGeometry args={[0.55, 0]} />
            <meshBasicMaterial />
          </mesh>
          <mesh position={[0, 4, 0]}>
            <cylinderGeometry args={[0.18, 0.5, 8, 8, 1, true]} />
            <meshBasicMaterial transparent opacity={0.28} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
