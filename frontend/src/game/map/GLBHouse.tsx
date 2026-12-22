import { Component, Suspense, useMemo, type ReactNode } from 'react';
import { useGLTF } from '@react-three/drei';
import { Box3, Vector3, type Mesh } from 'three';

interface GLBHouseProps {
  url: string;
  position: [number, number];
  targetWidth: number;
  targetHeight?: number;
  rotationY?: number;
}

class GLBErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('GLB house failed to load, using fallback:', error);
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function GLBHouseInner({
  url,
  position,
  targetWidth,
  targetHeight = 6.5,
  rotationY = 0,
}: GLBHouseProps) {
  const { scene } = useGLTF(url);

  const { clonedScene, scale, offsetY } = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((child) => {
      const mesh = child as Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });

    const box = new Box3().setFromObject(clone);
    const size = new Vector3();
    box.getSize(size);
    const scaleX = size.x > 0.001 ? targetWidth / size.x : 1;
    const scaleY = size.y > 0.001 ? targetHeight / size.y : 1;
    const computedScale = Math.min(scaleX, scaleY);
    const computedOffsetY = -box.min.y * computedScale;

    return {
      clonedScene: clone,
      scale: computedScale,
      offsetY: computedOffsetY,
    };
  }, [scene, targetWidth, targetHeight]);

  return (
    <group
      position={[position[0], offsetY, position[1]]}
      rotation={[0, rotationY, 0]}
      scale={[scale, scale, scale]}
    >
      <primitive object={clonedScene} />
    </group>
  );
}

export function GLBHouse(props: GLBHouseProps) {
  const fallback = (
    <mesh
      position={[props.position[0], (props.targetHeight ?? 5.5) / 2, props.position[1]]}
      castShadow
      receiveShadow
    >
      <boxGeometry args={[props.targetWidth, props.targetHeight ?? 5.5, props.targetWidth * 0.8]} />
      <meshStandardMaterial color="#cbd5e1" roughness={0.8} />
    </mesh>
  );

  return (
    <GLBErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <GLBHouseInner {...props} />
      </Suspense>
    </GLBErrorBoundary>
  );
}

useGLTF.preload('/models/old_indian_village_house.glb');
useGLTF.preload('/models/house_driveway.glb');
useGLTF.preload('/models/old_village_house.glb');
useGLTF.preload('/models/loly_ploy_village_house_free.glb');
