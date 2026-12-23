import { memo, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferAttribute, BufferGeometry, ShaderMaterial } from 'three';
import { GRAPHICS, getSettings } from '../settings';

// All movement is in the shaders: two draw calls and no work per drop on the CPU.
// Drops live in a box that follows the camera and wrap around at its edges.
const DROP_VERTEX = /* glsl */ `
  attribute float tail;
  uniform float time;
  varying float alpha;
  const vec3 box = vec3(30.0, 18.0, 30.0);
  const vec3 fall = vec3(3.0, -24.0, 1.0);
  void main() {
    vec3 at = position * box + fall * time;
    vec3 world = cameraPosition + mod(at - cameraPosition, box) - box * 0.5;
    alpha = 0.55 * (1.0 - smoothstep(6.0, 15.0, distance(world, cameraPosition)));
    world -= fall * tail * 0.035;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;
const DROP_FRAGMENT = /* glsl */ `
  varying float alpha;
  void main() {
    gl_FragColor = vec4(0.82, 0.89, 0.97, alpha);
  }
`;

const SPLASH_VERTEX = /* glsl */ `
  uniform float time;
  varying float life;
  const vec2 box = vec2(34.0);
  void main() {
    float turn = time * 2.2 + position.y * 7.0;
    life = fract(turn);
    // A new place for every splash
    vec2 at = fract(position.xz + floor(turn) * vec2(0.618, 0.414)) * box;
    vec2 world = cameraPosition.xz + mod(at - cameraPosition.xz, box) - box * 0.5;
    vec4 view = viewMatrix * vec4(world.x, 0.07, world.y, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = (30.0 + 130.0 * life) / -view.z;
  }
`;
const SPLASH_FRAGMENT = /* glsl */ `
  varying float life;
  void main() {
    // Flat ring, as seen from above at an angle
    float r = length((gl_PointCoord - 0.5) * vec2(2.0, 4.0));
    float ring = smoothstep(0.5, 0.75, r) * (1.0 - smoothstep(0.75, 1.0, r));
    gl_FragColor = vec4(0.85, 0.92, 1.0, ring * (1.0 - life) * 0.6);
  }
`;

function createRain(count: number) {
  const time = { value: 0 };
  const drops = new BufferGeometry();
  const at = new Float32Array(count * 6);
  const tail = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    const place = [Math.random(), Math.random(), Math.random()];
    at.set([...place, ...place], i * 6);
    tail[i * 2 + 1] = 1;
  }
  drops.setAttribute('position', new BufferAttribute(at, 3));
  drops.setAttribute('tail', new BufferAttribute(tail, 1));

  const splashes = new BufferGeometry();
  const spots = Float32Array.from({ length: Math.round(count / 6) * 3 }, () => Math.random());
  splashes.setAttribute('position', new BufferAttribute(spots, 3));

  const material = (vertexShader: string, fragmentShader: string) =>
    new ShaderMaterial({
      uniforms: { time },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
    });
  return {
    time,
    drops,
    splashes,
    dropMaterial: material(DROP_VERTEX, DROP_FRAGMENT),
    splashMaterial: material(SPLASH_VERTEX, SPLASH_FRAGMENT),
  };
}

export const Rain = memo(function Rain() {
  const [rain] = useState(() => createRain(GRAPHICS[getSettings().graphics].raindrops));

  useFrame((_state, delta) => {
    rain.time.value += Math.min(delta, 0.05);
  });

  useEffect(
    () => () => {
      rain.drops.dispose();
      rain.splashes.dispose();
      rain.dropMaterial.dispose();
      rain.splashMaterial.dispose();
    },
    [rain]
  );

  return (
    <>
      <lineSegments geometry={rain.drops} material={rain.dropMaterial} frustumCulled={false} />
      <points geometry={rain.splashes} material={rain.splashMaterial} frustumCulled={false} />
    </>
  );
});
