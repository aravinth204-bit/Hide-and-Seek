import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import {
  AnimationMixer,
  type AnimationAction,
  type Group,
  type Mesh,
  type MeshStandardMaterial,
} from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { playBark } from '../audio/soundEffects';
import { GRAPHICS, getSettings } from '../settings';
import { BARK_DISTANCE, createBarkState, stepBarking, type Bark } from './barking';
import { clampToBounds, resolveHorizontalCollisions } from './collision';
import { isPathClear, type Point } from './navigation';
import { ROOMS } from './rooms';
import { PLAYER_ARENA_LIMIT, SMALL_TOWN_COLLIDERS } from './smallTownData';

interface Species {
  url: string;
  walkSpeed: number;
  runSpeed: number;
  radius: number;
  /** Small animals are drawn larger than life, or they vanish on a phone screen */
  scale: number;
  /** Seconds it rests between strolls */
  rest: number;
  /** Bolts from anyone moving this close; 0 = never */
  shyness: number;
  /**
   * legs: the model has no skeleton, so a shader swings everything below `hip`.
   * hop: whole body bounces. clips: walk and idle animations from the file.
   */
  gait: 'legs' | 'hop' | 'clips';
  hip?: number;
  /** Barks at seekers, in a voice this high; unset = never */
  barkPitch?: number;
}

const model = (name: string) => `/models/animals/${name}.glb`;

const SPECIES = {
  dog: {
    url: model('dog'),
    walkSpeed: 1.7,
    runSpeed: 5,
    radius: 0.75,
    scale: 1,
    rest: 3,
    shyness: 0,
    gait: 'legs',
    hip: 0.4,
    barkPitch: 1,
  },
  cat: {
    url: model('cat'),
    walkSpeed: 1.2,
    runSpeed: 5.5,
    radius: 0.35,
    scale: 1.2,
    rest: 5,
    shyness: 2.5,
    gait: 'legs',
    hip: 0.24,
  },
  sittingCat: {
    url: model('cat-sitting'),
    walkSpeed: 0,
    runSpeed: 0,
    radius: 0,
    scale: 1.2,
    rest: 0,
    shyness: 0,
    gait: 'clips',
  },
  chicken: {
    url: model('chicken'),
    walkSpeed: 0.55,
    runSpeed: 3.6,
    radius: 0.3,
    scale: 1.5,
    rest: 6,
    shyness: 3.2,
    gait: 'clips',
  },
  quail: {
    url: model('quail'),
    walkSpeed: 0.8,
    runSpeed: 4.2,
    radius: 0.25,
    scale: 1.6,
    rest: 4,
    shyness: 3.5,
    gait: 'hop',
  },
  rat: {
    url: model('rat'),
    walkSpeed: 2,
    runSpeed: 5,
    radius: 0.25,
    scale: 1.5,
    rest: 6,
    shyness: 4,
    gait: 'hop',
  },
} satisfies Record<string, Species>;

interface Home {
  species: keyof typeof SPECIES;
  position: [number, number, number];
  /** How far from home it strolls */
  range: number;
}

const HOMES: Home[] = [
  // Residential
  { species: 'chicken', position: [-23, 0, -25], range: 5 },
  { species: 'chicken', position: [-25, 0, -24], range: 5 },
  { species: 'chicken', position: [-10, 0, -31], range: 5 },
  { species: 'cat', position: [-8, 0, -14], range: 8 },
  { species: 'dog', position: [-3, 0, -18], range: 12 },
  // Park
  { species: 'quail', position: [17, 0, -31], range: 5 },
  { species: 'quail', position: [19, 0, -33], range: 5 },
  // Warehouse
  { species: 'sittingCat', position: [-42, 1.5, 36], range: 0 },
  { species: 'rat', position: [-24, 0, 23], range: 4 },
  { species: 'rat', position: [-10, 0, 35], range: 4 },
  // Market
  { species: 'dog', position: [20, 0, 20], range: 9 },
  { species: 'cat', position: [28, 0, 28], range: 7 },
  { species: 'sittingCat', position: [19.5, 0, 31], range: 0 },
];

Object.values(SPECIES).forEach(({ url }) => useGLTF.preload(url));

/** Beyond this an animal is a few pixels tall: skip drawing and animating it */
const VISIBLE_DISTANCE = 42;
/** Barks fade out with distance and are silent beyond this */
const HEARING_DISTANCE = 50;

/** Swings the legs in opposite diagonal pairs; `phase` advances with the distance walked */
function addLegSwing(
  material: MeshStandardMaterial,
  hip: number,
  stride: { phase: { value: number }; amount: { value: number } },
) {
  const swinging = material.clone();
  swinging.onBeforeCompile = (shader) => {
    shader.uniforms.uPhase = stride.phase;
    shader.uniforms.uStride = stride.amount;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uPhase;\nuniform float uStride;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float below = max(0.0, ${hip.toFixed(3)} - position.y);
        float pair = position.x * position.z > 0.0 ? 1.0 : -1.0;
        float swing = sin(uPhase) * pair * uStride;
        transformed.z += below * swing;
        transformed.y += below * max(0.0, cos(uPhase) * pair) * uStride * 0.35;`,
      );
  };
  swinging.customProgramCacheKey = () => `legs-${hip}`;
  return swinging;
}

interface AnimalProps {
  home: Home;
  index: number;
  /** Everyone who can scare it; the player comes first */
  peopleRef: React.MutableRefObject<
    (Point & { animState: string; isOut: boolean; role: string; room: number | null })[]
  >;
  /** Filled here with each dog's last bark */
  barksRef: React.MutableRefObject<Record<number, Bark>>;
}

function Animal({ home, index, peopleRef, barksRef }: AnimalProps) {
  const species: Species = SPECIES[home.species];
  const { scene, animations } = useGLTF(species.url);
  const groupRef = useRef<Group>(null);
  const castShadow = GRAPHICS[getSettings().graphics].shadows;

  const { body, stride, swingMaterials } = useMemo(() => {
    const copy = cloneSkinned(scene) as Group;
    const motion = { phase: { value: 0 }, amount: { value: 0 } };
    const made: MeshStandardMaterial[] = [];
    copy.traverse((child) => {
      const mesh = child as Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = castShadow;
      if (species.gait === 'legs') {
        const material = addLegSwing(
          mesh.material as MeshStandardMaterial,
          species.hip ?? 0.3,
          motion,
        );
        made.push(material);
        mesh.material = material;
      }
    });
    return { body: copy, stride: motion, swingMaterials: made };
  }, [scene, species, castShadow]);

  useEffect(() => () => swingMaterials.forEach((m) => m.dispose()), [swingMaterials]);

  const mixerRef = useRef<AnimationMixer | null>(null);
  const clipsRef = useRef<{ idle?: AnimationAction; walk?: AnimationAction }>({});
  useEffect(() => {
    if (animations.length === 0) return;
    const mixer = new AnimationMixer(body);
    const clip = (name: string) => {
      const found = animations.find((a) => a.name === name);
      return found && mixer.clipAction(found).play();
    };
    clipsRef.current = { idle: clip('idle'), walk: clip('walk') };
    clipsRef.current.walk?.setEffectiveWeight(0);
    mixer.setTime(Math.random() * 5); // neighbours must not move in step
    mixerRef.current = mixer;
    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(body);
      mixerRef.current = null;
    };
  }, [animations, body]);

  const stateRef = useRef({
    x: home.position[0],
    z: home.position[2],
    yaw: Math.random() * Math.PI * 2,
    goal: null as Point | null,
    running: false,
    /** Seconds until the next stroll, or until it gives up on the current one */
    timer: Math.random() * species.rest,
    walkWeight: 0,
    barking: createBarkState(),
    /** 1 right after a bark, then falls to 0 */
    jolt: 0,
  });

  useFrame(({ camera }, delta) => {
    const group = groupRef.current;
    if (!group) return;
    const dt = Math.min(delta, 0.05);
    const s = stateRef.current;

    const start = (goal: Point, running: boolean) => {
      const distance = Math.hypot(goal.x - s.x, goal.z - s.z);
      s.goal = goal;
      s.running = running;
      s.timer = distance / (running ? species.runSpeed : species.walkSpeed) + 0.5;
    };

    if (species.shyness > 0 && !s.running) {
      const threat = peopleRef.current.find(
        (p) =>
          !p.isOut && p.animState !== 'idle' && Math.hypot(p.x - s.x, p.z - s.z) < species.shyness,
      );
      if (threat) {
        const away = Math.atan2(s.x - threat.x, s.z - threat.z);
        for (const turn of [0, 0.7, -0.7, 1.4, -1.4]) {
          const goal = clampToBounds(
            s.x + Math.sin(away + turn) * 6,
            s.z + Math.cos(away + turn) * 6,
            PLAYER_ARENA_LIMIT,
          );
          if (!isPathClear(s, goal)) continue;
          start(goal, true);
          break;
        }
      }
    }

    if (species.barkPitch) {
      const seeker = peopleRef.current.find(
        (p) =>
          p.role === 'seeker' &&
          (p.animState === 'walk' || p.animState === 'run') &&
          Math.hypot(p.x - s.x, p.z - s.z) < BARK_DISTANCE,
      );
      s.jolt = Math.max(0, s.jolt - dt * 5);
      if (stepBarking(s.barking, seeker !== undefined, dt)) {
        s.jolt = 1;
        barksRef.current[index] = { x: s.x, z: s.z, at: performance.now() };
        // Indoors the camera is far outside the town: listen from the front door
        const room = peopleRef.current[0]?.room ?? null;
        const ear = room === null ? camera.position : ROOMS[room].door;
        const dx = s.x - ear.x;
        const dz = s.z - ear.z;
        const distance = Math.hypot(dx, dz);
        const right = camera.matrixWorld.elements; // first column: the camera's right
        const pan = (dx * right[0] + dz * right[2]) / Math.max(distance, 1);
        const near = Math.max(0, 1 - distance / HEARING_DISTANCE);
        // The second dog has a deeper voice, so you learn who is calling
        playBark(near * near, pan * 0.8, species.barkPitch * (home.position[0] > 0 ? 0.75 : 1.1));
      }
      if (s.barking.fit > 0) {
        s.goal = null;
        s.timer = 1;
        if (seeker) {
          const turn = Math.atan2(seeker.x - s.x, seeker.z - s.z) - s.yaw;
          s.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 8);
        }
      }
    }

    s.timer -= dt;
    if (!s.goal && s.timer <= 0 && home.range > 0) {
      const angle = Math.random() * Math.PI * 2;
      const reach = Math.random() * home.range;
      const goal = {
        x: home.position[0] + Math.sin(angle) * reach,
        z: home.position[2] + Math.cos(angle) * reach,
      };
      if (isPathClear(s, goal)) start(goal, false);
      else s.timer = 0.5;
    }

    let moved = 0;
    if (s.goal) {
      const dx = s.goal.x - s.x;
      const dz = s.goal.z - s.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.15 || s.timer <= 0) {
        s.goal = null;
        s.running = false;
        s.timer = species.rest * (0.5 + Math.random());
      } else {
        const step = Math.min(distance, (s.running ? species.runSpeed : species.walkSpeed) * dt);
        const next = resolveHorizontalCollisions(
          s.x + (dx / distance) * step,
          home.position[1],
          s.z + (dz / distance) * step,
          species.radius,
          SMALL_TOWN_COLLIDERS,
        );
        s.x = next.x;
        s.z = next.z;
        moved = step;
        let turn = Math.atan2(dx, dz) - s.yaw;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        s.yaw += turn * Math.min(1, dt * 8);
      }
    }

    group.visible = Math.hypot(camera.position.x - s.x, camera.position.z - s.z) < VISIBLE_DISTANCE;
    if (!group.visible) return;

    s.walkWeight += ((moved > 0 ? 1 : 0) - s.walkWeight) * Math.min(1, dt * 8);
    stride.phase.value += moved * (species.gait === 'hop' ? 9 : 3.2 / (species.hip ?? 0.3));
    stride.amount.value = s.walkWeight * (s.running ? 0.75 : 0.5);
    const hop = species.gait === 'hop' ? Math.abs(Math.sin(stride.phase.value)) * s.walkWeight : 0;
    group.position.set(s.x, home.position[1] + hop * 0.1 + s.jolt * 0.08, s.z);
    group.rotation.set(hop * 0.2 - s.jolt * 0.22, s.yaw, 0, 'YXZ');

    const { idle, walk } = clipsRef.current;
    if (walk && idle) {
      walk.setEffectiveWeight(s.walkWeight);
      idle.setEffectiveWeight(1 - s.walkWeight);
      walk.timeScale = s.running ? 5 : 1.4;
    }
    mixerRef.current?.update(dt);
  });

  return (
    <group ref={groupRef} scale={species.scale}>
      <primitive object={body} />
    </group>
  );
}

/** Dogs, cats and birds living around town. Shy ones bolt; dogs bark at seekers. */
export const Animals = memo(function Animals({
  peopleRef,
  barksRef,
}: Pick<AnimalProps, 'peopleRef' | 'barksRef'>) {
  return HOMES.map((home, index) => (
    <Animal
      key={`${home.species}-${home.position}`}
      home={home}
      index={index}
      peopleRef={peopleRef}
      barksRef={barksRef}
    />
  ));
});
