import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type { Group } from 'three';
import { CharacterModel } from './CharacterModel';
import type { CharacterAnimState } from './types';
import type { SyncedPlayer } from './network/colyseusClient';

interface RemotePlayerProps {
  player: SyncedPlayer;
}

export function RemotePlayer({ player }: RemotePlayerProps) {
  const groupRef = useRef<Group>(null);
  const animStateRef = useRef<CharacterAnimState>(player.animState);
  const initializedRef = useRef(false);

  animStateRef.current = player.animState;

  useFrame((_state, delta) => {
    const group = groupRef.current;
    if (!group) return;

    if (!initializedRef.current) {
      group.position.set(player.x, player.y, player.z);
      group.rotation.y = player.rotation;
      initializedRef.current = true;
      return;
    }

    const smooth = 1 - Math.exp(-Math.min(delta, 0.05) * 14);
    group.position.x += (player.x - group.position.x) * smooth;
    group.position.y += (player.y - group.position.y) * smooth;
    group.position.z += (player.z - group.position.z) * smooth;

    let diff = player.rotation - group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    group.rotation.y += diff * smooth;
  });

  return (
    <group ref={groupRef} position={[player.x, player.y, player.z]}>
      <CharacterModel animStateRef={animStateRef} />
      <Html
        position={[0, 2.25, 0]}
        center
        distanceFactor={12}
        style={{ pointerEvents: 'none' }}
      >
        <div
          style={{
            padding: '2px 8px',
            borderRadius: '9999px',
            background: 'rgba(11, 15, 31, 0.82)',
            border: player.ready
              ? '1px solid rgba(34, 197, 94, 0.7)'
              : '1px solid rgba(139, 92, 246, 0.6)',
            color: '#f8fafc',
            fontSize: '11px',
            fontWeight: 600,
            whiteSpace: 'nowrap',
            fontFamily: 'Inter, system-ui, sans-serif',
          }}
        >
          {player.name}
        </div>
      </Html>
    </group>
  );
}
