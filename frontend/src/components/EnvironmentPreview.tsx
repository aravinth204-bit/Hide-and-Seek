import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Grid } from '@react-three/drei';
import { Eye, MapPin } from 'lucide-react';
import type { Group } from 'three';

function ArenaPreviewScene() {
  const groupRef = useRef<Group>(null);

  useFrame((_state, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.18;
    }
  });

  return (
    <>
      <color attach="background" args={['#090d1c']} />
      <fog attach="fog" args={['#090d1c', 7, 18]} />
      <ambientLight intensity={0.45} />
      <pointLight position={[5, 6, 4]} intensity={22} color="#8b5cf6" distance={18} />
      <pointLight position={[-5, 4, -3]} intensity={18} color="#06b6d4" distance={16} />

      <Grid
        position={[0, -0.01, 0]}
        args={[20, 20]}
        cellSize={1}
        cellThickness={0.6}
        cellColor="#1e2948"
        sectionSize={4}
        sectionThickness={1}
        sectionColor="#3b2f7a"
        fadeDistance={16}
        infiniteGrid
      />

      <group ref={groupRef}>
        {/* Central hiding monolith */}
        <mesh position={[0, 1.1, 0]}>
          <boxGeometry args={[1.4, 2.2, 1.4]} />
          <meshStandardMaterial color="#1b2342" metalness={0.45} roughness={0.35} />
        </mesh>

        {/* Surrounding cover pillars */}
        <mesh position={[-2.6, 0.75, -1.8]}>
          <boxGeometry args={[1.1, 1.5, 1.1]} />
          <meshStandardMaterial color="#161d38" metalness={0.4} roughness={0.4} />
        </mesh>
        <mesh position={[2.8, 0.9, -1.2]}>
          <boxGeometry args={[0.9, 1.8, 2.2]} />
          <meshStandardMaterial color="#182140" metalness={0.4} roughness={0.35} />
        </mesh>
        <mesh position={[-1.8, 0.5, 2.4]}>
          <boxGeometry args={[2.0, 1.0, 0.9]} />
          <meshStandardMaterial color="#151b34" metalness={0.35} roughness={0.45} />
        </mesh>
        <mesh position={[2.0, 0.65, 2.2]}>
          <cylinderGeometry args={[0.55, 0.55, 1.3, 6]} />
          <meshStandardMaterial color="#1b2447" metalness={0.5} roughness={0.3} />
        </mesh>

        {/* Glowing accent beacons */}
        <Float speed={2} rotationIntensity={0.6} floatIntensity={0.6}>
          <mesh position={[0, 2.95, 0]}>
            <octahedronGeometry args={[0.38, 0]} />
            <meshStandardMaterial
              color="#22d3ee"
              emissive="#06b6d4"
              emissiveIntensity={1.6}
              roughness={0.2}
            />
          </mesh>
        </Float>
        <Float speed={1.6} rotationIntensity={0.5} floatIntensity={0.45}>
          <mesh position={[-2.6, 2.0, -1.8]}>
            <octahedronGeometry args={[0.2, 0]} />
            <meshStandardMaterial
              color="#a78bfa"
              emissive="#8b5cf6"
              emissiveIntensity={1.5}
              roughness={0.2}
            />
          </mesh>
        </Float>
      </group>
    </>
  );
}

export function EnvironmentPreview() {
  return (
    <section className="preview-card" aria-label="Arena environment preview">
      <div className="preview-overlay-top">
        <span className="preview-chip">
          <Eye size={13} />
          3D Preview
        </span>
        <span className="preview-chip">
          <MapPin size={13} />
          Neon Courtyard (Placeholder)
        </span>
      </div>

      <div className="preview-canvas-wrap">
        <Canvas camera={{ position: [6.2, 4.4, 6.2], fov: 42 }}>
          <ArenaPreviewScene />
        </Canvas>
      </div>

      <div className="preview-overlay-bottom">
        <div>
          <div className="preview-title">Environment Preview</div>
          <div className="preview-caption">
            Placeholder arena scene — final 3D map coming in the next milestone.
          </div>
        </div>
      </div>
    </section>
  );
}
