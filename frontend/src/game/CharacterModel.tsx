import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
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
import { MAIN_CHARACTER_URL, MAIN_LOOK, type Look } from './characters';
import { CLASSIC_SKIN, skinMaterial, type Skin } from './skins';
import { findZombieBones, paintZombie, poseZombie } from './zombie';

/** Only the skeleton and clips named after the other states and idles; no mesh */
const ANIMATIONS_URL = '/models/animations.glb';
const FADE_SECONDS = 0.18;

interface CharacterModelProps {
  animStateRef: React.MutableRefObject<CharacterAnimState>;
  skin?: Skin;
  /** Which model to use, and how it stands */
  look?: Look;
  isZombie?: boolean;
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
  look = MAIN_LOOK,
  isZombie = false,
  onLoaded,
}: CharacterModelProps) {
  const { scene } = useGLTF(look.url);
  // Models other than the main character come without clips of their own
  const { animations: basicAnimations } = useGLTF(MAIN_CHARACTER_URL);
  const { animations: extraAnimations } = useGLTF(ANIMATIONS_URL);

  useEffect(() => {
    onLoaded?.();
  }, [scene, onLoaded]);

  const mixerRef = useRef<AnimationMixer | null>(null);
  const actionRef = useRef<AnimationAction | null>(null);
  const currentAnimRef = useRef<CharacterAnimState | null>(null);

  const { clonedScene, bones, scale, offsetY } = useMemo(() => {
    const clone = cloneSkinned(scene) as Group;

    clone.traverse((child) => {
      const mesh = child as Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (look.url === MAIN_CHARACTER_URL) {
          mesh.material = skinMaterial(mesh.material as MeshStandardMaterial, skin);
        }
      }
    });

    clone.updateMatrixWorld(true);
    const box = new Box3().setFromObject(clone);
    const size = new Vector3();
    box.getSize(size);
    const safeHeight = size.y > 0.001 ? size.y : 1;
    const computedScale = look.height / safeHeight;
    const computedOffsetY = -box.min.y * computedScale;

    return {
      clonedScene: clone,
      bones: findZombieBones(clone),
      scale: computedScale,
      offsetY: computedOffsetY,
    };
  }, [scene, skin, look]);

  useLayoutEffect(() => paintZombie(clonedScene, isZombie), [clonedScene, isZombie]);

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

  useFrame(({ clock }, delta) => {
    const mixer = mixerRef.current;
    if (!mixer) return;
    // The caller hides its own group when this character is out or far away
    if (clonedScene.parent?.parent?.visible === false) return;

    const desired = animStateRef.current;
    if (desired !== currentAnimRef.current) {
      currentAnimRef.current = desired;
      const name = desired === 'idle' ? look.idle : desired;
      const clip = [...basicAnimations, ...extraAnimations].find((a) => a.name === name);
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
    if (isZombie) poseZombie(clonedScene, bones, desired, clock.elapsedTime);
  });

  return (
    <group position={[0, offsetY, 0]} scale={[scale, scale, scale]}>
      <primitive object={clonedScene} />
    </group>
  );
}

export function CharacterModel({
  animStateRef,
  look,
  skin = look?.skin ?? CLASSIC_SKIN,
  isZombie,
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
          look={look}
          isZombie={isZombie}
          onLoaded={onLoaded}
        />
      </Suspense>
    </CharacterErrorBoundary>
  );
}

useGLTF.preload(MAIN_CHARACTER_URL);
useGLTF.preload(ANIMATIONS_URL);
