import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import {
  AnimationMixer,
  Box3,
  Vector3,
  type AnimationAction,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
} from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { CharacterAnimState } from './types';
import { CLASSIC_SKIN, skinMaterial, type Skin } from './skins';

const CHARACTER_URL = '/models/character.glb';
/** Only the skeleton and clips named after the other states and idles; no mesh */
const ANIMATIONS_URL = '/models/animations.glb';
/** Clips to stand around with: one for each of the ten players */
export const IDLES = [
  'idle',
  'happy',
  'looking',
  'ninja',
  'bored',
  'pointing',
  'watching',
  'taunt',
  'breathing',
  'sad',
];
const FADE_SECONDS = 0.18;
const TARGET_HEIGHT = 1.65;

interface CharacterModelProps {
  animStateRef: React.MutableRefObject<CharacterAnimState>;
  skin?: Skin;
  /** One of IDLES */
  idle?: string;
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
    console.warn('Character model failed to load, using fallback character:', error);
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function FallbackCharacter({
  animStateRef,
  skin = CLASSIC_SKIN,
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
        <meshStandardMaterial color={skin.jacket} roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.25, 0]} castShadow>
        <sphereGeometry args={[0.24, 14, 14]} />
        <meshStandardMaterial color="#f1c27d" roughness={0.55} />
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

function MixamoCharacter({
  animStateRef,
  skin = CLASSIC_SKIN,
  idle = IDLES[0],
  onLoaded,
}: CharacterModelProps) {
  const { scene, animations } = useGLTF(CHARACTER_URL);
  const { animations: extraAnimations } = useGLTF(ANIMATIONS_URL);

  useEffect(() => {
    onLoaded?.();
  }, [scene, onLoaded]);

  const mixerRef = useRef<AnimationMixer | null>(null);
  const actionRef = useRef<AnimationAction | null>(null);
  const currentAnimRef = useRef<CharacterAnimState | null>(null);

  const { clonedScene, scale, offsetY } = useMemo(() => {
    const clone = cloneSkinned(scene) as Group;

    clone.traverse((child) => {
      const mesh = child as Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.material = skinMaterial(mesh.material as MeshStandardMaterial, skin);
      }
    });

    clone.updateMatrixWorld(true);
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
  }, [scene, skin]);

  useEffect(() => {
    const mixer = new AnimationMixer(clonedScene);
    mixerRef.current = mixer;
    actionRef.current = null;
    currentAnimRef.current = null;

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(clonedScene);
      mixerRef.current = null;
    };
  }, [clonedScene]);

  useFrame((_state, delta) => {
    const mixer = mixerRef.current;
    if (!mixer) return;
    // The caller hides its own group when this character is out or far away
    if (clonedScene.parent?.parent?.visible === false) return;

    const desired = animStateRef.current;
    if (desired !== currentAnimRef.current) {
      currentAnimRef.current = desired;
      const name = desired === 'idle' ? idle : desired;
      const clip = [...animations, ...extraAnimations].find((a) => a.name === name);
      if (clip) {
        const previous = actionRef.current;
        const next = mixer.clipAction(clip).reset();
        if (previous && previous !== next) {
          next.fadeIn(FADE_SECONDS);
          previous.fadeOut(FADE_SECONDS);
        }
        next.play();
        actionRef.current = next;
      }
    }
    mixer.update(Math.min(delta, 0.05));
  });

  return (
    <group position={[0, offsetY, 0]} scale={[scale, scale, scale]}>
      <primitive object={clonedScene} />
    </group>
  );
}

export function CharacterModel({
  animStateRef,
  skin = CLASSIC_SKIN,
  idle,
  onLoaded,
}: CharacterModelProps) {
  const fallback = (
    <FallbackCharacter animStateRef={animStateRef} skin={skin} />
  );

  return (
    <CharacterErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <MixamoCharacter
          animStateRef={animStateRef}
          skin={skin}
          idle={idle}
          onLoaded={onLoaded}
        />
      </Suspense>
    </CharacterErrorBoundary>
  );
}

useGLTF.preload(CHARACTER_URL);
useGLTF.preload(ANIMATIONS_URL);
