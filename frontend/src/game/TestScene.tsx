import { useRef } from 'react';
import { Sky } from '@react-three/drei';
import { PlayerController } from './PlayerController';
import { ThirdPersonCamera } from './ThirdPersonCamera';
import { RemotePlayer } from './RemotePlayer';
import { SmallTownMap } from './map/SmallTownMap';
import {
  PLAYER_ARENA_LIMIT,
  SMALL_TOWN_COLLIDERS,
} from './map/smallTownData';
import type { CharacterAnimState, PlayerStateRef, TouchInputState } from './types';
import type { SyncedPlayer } from './network/colyseusClient';

interface TestSceneProps {
  remotePlayers?: SyncedPlayer[];
  initialPosition?: [number, number, number];
  canMove?: boolean;
  hideLocalPlayer?: boolean;
  spectatePosition?: { x: number; y: number; z: number } | null;
  touchInputRef?: React.MutableRefObject<TouchInputState>;
  onLocalTransform?: (transform: {
    x: number;
    y: number;
    z: number;
    rotation: number;
    animState: CharacterAnimState;
  }) => void;
}

export function TestScene({
  remotePlayers = [],
  initialPosition = [0, 0, 0],
  canMove = true,
  hideLocalPlayer = false,
  spectatePosition = null,
  touchInputRef,
  onLocalTransform,
}: TestSceneProps) {
  const playerStateRef = useRef<PlayerStateRef>({
    position: {
      x: initialPosition[0],
      y: initialPosition[1],
      z: initialPosition[2],
    },
    yaw: 0,
    isGrounded: true,
    animState: 'idle',
  });
  const cameraYawRef = useRef(0);

  return (
    <>
      <color attach="background" args={['#bae6fd']} />
      <fog attach="fog" args={['#bae6fd', 45, 115]} />
      <Sky sunPosition={[60, 40, 30]} turbidity={4} rayleigh={0.8} />

      {/* Daytime Lighting */}
      <ambientLight intensity={0.45} />
      <hemisphereLight args={['#e0f2fe', '#4d7c0f', 0.65]} />
      <directionalLight
        position={[38, 52, 28]}
        intensity={1.7}
        color="#fffbeb"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-55}
        shadow-camera-right={55}
        shadow-camera-top={55}
        shadow-camera-bottom={-55}
        shadow-camera-near={5}
        shadow-camera-far={130}
        shadow-bias={-0.0005}
      />

      {/* 100x100 Small Town Map */}
      <SmallTownMap />

      {/* Remote Players (only render alive players in world) */}
      {remotePlayers
        .filter((p) => p.status !== 'out')
        .map((player) => (
          <RemotePlayer key={player.sessionId} player={player} />
        ))}

      {/* Local Player */}
      {!hideLocalPlayer && (
        <PlayerController
          playerStateRef={playerStateRef}
          cameraYawRef={cameraYawRef}
          colliders={SMALL_TOWN_COLLIDERS}
          arenaLimit={PLAYER_ARENA_LIMIT}
          initialPosition={initialPosition}
          canMove={canMove}
          touchInputRef={touchInputRef}
          onTransformUpdate={onLocalTransform}
        />
      )}

      <ThirdPersonCamera
        playerStateRef={playerStateRef}
        cameraYawRef={cameraYawRef}
        spectatePosition={spectatePosition}
        touchInputRef={touchInputRef}
      />
    </>
  );
}
