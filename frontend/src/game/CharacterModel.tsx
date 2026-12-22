import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { useFBX } from '@react-three/drei';
import {
  AnimationMixer,
  Box3,
  Vector3,
  type AnimationAction,
  type Group,
  type Mesh,
} from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { CharacterAnimState } from './types';
import {
  DEFAULT_CUSTOMIZATION,
  type CharacterCustomization,
} from './characterCustomization';

const IDLE_URL = '/models/idle.fbx';
const WALK_URL = '/models/walk.fbx';
const RUN_URL = '/models/run.fbx';
const JUMP_URL = '/models/jump.fbx';
const TARGET_HEIGHT = 1.65;

interface CharacterModelProps {
  animStateRef: React.MutableRefObject<CharacterAnimState>;
  customization?: CharacterCustomization;
  onLoaded?: () => void;
}

class CharacterErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('Character FBX failed to load, using fallback character:', error);
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function FallbackCharacter({
  animStateRef,
  customization = DEFAULT_CUSTOMIZATION,
}: CharacterModelProps) {
  const bodyRef = useRef<Group>(null);
  const animTime = useRef(0);

  useFrame((_state, delta) => {
    const g = bodyRef.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    const anim = animStateRef.current;
    animTime.current += dt * (anim === 'run' ? 11 : anim === 'walk' ? 7 : 2);
    const t = animTime.current;
    g.position.y =
      anim === 'run' ? Math.abs(Math.sin(t)) * 0.1 : anim === 'walk' ? Math.abs(Math.sin(t)) * 0.05 : Math.sin(t) * 0.02;
  });

  return (
    <group ref={bodyRef}>
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <capsuleGeometry args={[0.24, 0.55, 6, 12]} />
        <meshStandardMaterial color={customization.outfitColor} roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.25, 0]} castShadow>
        <sphereGeometry args={[0.24, 14, 14]} />
        <meshStandardMaterial color={customization.skinColor} roughness={0.55} />
      </mesh>
      <mesh position={[-0.08, 1.27, 0.2]}>
        <sphereGeometry args={[0.04, 8, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.08, 1.27, 0.2]}>
        <sphereGeometry args={[0.04, 8, 8]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
    </group>
  );
}

function MixamoFBXCharacter({
  animStateRef,
  customization,
  onLoaded,
}: CharacterModelProps) {
  const idleFbx = useFBX(IDLE_URL);
  const walkFbx = useFBX(WALK_URL);
  const runFbx = useFBX(RUN_URL);
  const jumpFbx = useFBX(JUMP_URL);

  useEffect(() => {
    onLoaded?.();
  }, [idleFbx, onLoaded]);

  const mixerRef = useRef<AnimationMixer | null>(null);
  const actionsRef = useRef<Partial<Record<CharacterAnimState, AnimationAction>>>({});
  const currentAnimRef = useRef<CharacterAnimState>('idle');

  const { clonedScene, scale, offsetY } = useMemo(() => {
    const clone = cloneSkinned(idleFbx) as Group;

    clone.traverse((child) => {
      const mesh = child as Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (customization?.outfitColor && mesh.material && !Array.isArray(mesh.material)) {
          const mat = mesh.material as { color?: { set: (c: string) => void }; map?: unknown };
          if (!mat.map && mat.color) {
            mat.color.set(customization.outfitColor);
          }
        }
      }
    });

    const box = new Box3().setFromObject(clone);
    const size = new Vector3();
    box.getSize(size);
    const safeHeight = size.y > 0.001 ? size.y : 1;
    const computedScale = TARGET_HEIGHT / safeHeight;
    const computedOffsetY = -box.min.y * computedScale;

    return {
      clonedScene: clone,
      scale: computedScale,
      offsetY: computedOffsetY,
    };
  }, [idleFbx, customization?.outfitColor]);

  useEffect(() => {
    const mixer = new AnimationMixer(clonedScene);
    mixerRef.current = mixer;

    const actions: Partial<Record<CharacterAnimState, AnimationAction>> = {};
    if (idleFbx.animations[0]) actions.idle = mixer.clipAction(idleFbx.animations[0]);
    if (walkFbx.animations[0]) actions.walk = mixer.clipAction(walkFbx.animations[0]);
    if (runFbx.animations[0]) actions.run = mixer.clipAction(runFbx.animations[0]);
    if (jumpFbx.animations[0]) actions.jump = mixer.clipAction(jumpFbx.animations[0]);

    actionsRef.current = actions;
    if (actions.idle) {
      actions.idle.reset().play();
      currentAnimRef.current = 'idle';
    }

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(clonedScene);
      mixerRef.current = null;
    };
  }, [clonedScene, idleFbx, walkFbx, runFbx, jumpFbx]);

  useFrame((_state, delta) => {
    const mixer = mixerRef.current;
    if (!mixer) return;
    mixer.update(Math.min(delta, 0.05));

    const desired = animStateRef.current;
    if (desired !== currentAnimRef.current) {
      const prevAction = actionsRef.current[currentAnimRef.current];
      const nextAction = actionsRef.current[desired];
      if (nextAction) {
        nextAction.reset().fadeIn(0.18).play();
        if (prevAction) prevAction.fadeOut(0.18);
        currentAnimRef.current = desired;
      }
    }
  });

  return (
    <group position={[0, offsetY, 0]} scale={[scale, scale, scale]}>
      <primitive object={clonedScene} />
    </group>
  );
}

export function CharacterModel({
  animStateRef,
  customization,
  onLoaded,
}: CharacterModelProps) {
  const fallback = (
    <FallbackCharacter animStateRef={animStateRef} customization={customization} />
  );

  return (
    <CharacterErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <MixamoFBXCharacter
          animStateRef={animStateRef}
          customization={customization}
          onLoaded={onLoaded}
        />
      </Suspense>
    </CharacterErrorBoundary>
  );
}
