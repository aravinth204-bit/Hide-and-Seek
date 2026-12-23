import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { canBeFreed } from './freezeTag';
import type { OfflineParticipant } from './offlineTypes';

function IceBlock({ player }: { player: OfflineParticipant }) {
  const ref = useRef<Group>(null);

  useFrame(({ clock }) => {
    const ice = ref.current;
    if (!ice || !player.frozenAt) return;
    // Melts down and shakes while a friend is freeing this player
    const shake = player.thaw > 0 ? Math.sin(clock.elapsedTime * 45) * 0.04 : 0;
    ice.position.set(player.frozenAt.x + shake, 0, player.frozenAt.z);
    ice.scale.y = 1 - player.thaw * 0.7;
  });

  return (
    <group ref={ref}>
      <mesh position={[0, 0.95, 0]}>
        <boxGeometry args={[1.05, 1.9, 1.05]} />
        <meshStandardMaterial
          color={canBeFreed(player) ? '#67e8f9' : '#1e40af'}
          roughness={0.15}
          transparent
          opacity={0.5}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

/** Ice around every frozen player; dark blue once they can no longer be freed */
export function IceBlocks({ participants }: { participants: OfflineParticipant[] }) {
  return participants
    .filter((p) => p.frozenAt)
    .map((p) => <IceBlock key={`${p.id}-${p.timesFrozen}`} player={p} />);
}
