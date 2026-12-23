import { memo, useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { CharacterModel } from '../CharacterModel';
import { GRAPHICS, getSettings } from '../settings';
import type { Skin } from '../skins';
import type { CharacterAnimState } from '../types';
import type { Point } from './navigation';
import { createTownsperson, stepTownsperson, type Townsperson } from './townsfolk';

/** Everyday clothes, so nobody mistakes them for a player. Each outfit costs a texture: keep few. */
const OUTFITS: Skin[] = [
  { id: 'town-white', name: '', price: 0, cap: '#78716c', jacket: '#e7e5e4', shorts: '#57534e' },
  { id: 'town-blue', name: '', price: 0, cap: '#1e3a5f', jacket: '#7da7c9', shorts: '#334155' },
  { id: 'town-brown', name: '', price: 0, cap: '#a16207', jacket: '#b45309', shorts: '#e7e5e4' },
];
const HEIGHTS = [1.15, 1.05, 1.2, 0.85, 1.1, 1];
const VISIBLE_DISTANCE = 45;

interface TownspeopleProps {
  /** Filled here, so the match can tell who is standing next to a townsperson */
  townRef: React.MutableRefObject<Townsperson[]>;
  playersRef: React.MutableRefObject<Point[]>;
}

function Walker({ index, townRef, playersRef }: TownspeopleProps & { index: number }) {
  const groupRef = useRef<Group>(null);
  const animStateRef = useRef<CharacterAnimState>('walk');

  useFrame(({ camera }, delta) => {
    const group = groupRef.current;
    const me = townRef.current[index];
    if (!group || !me) return;
    stepTownsperson(me, townRef.current, playersRef.current, Math.min(delta, 0.05));
    group.visible =
      Math.hypot(camera.position.x - me.x, camera.position.z - me.z) < VISIBLE_DISTANCE;
    group.position.set(me.x, 0, me.z);
    group.rotation.y = me.yaw;
    const talk = index % 2 === 0 ? 'talk' : 'talk2';
    animStateRef.current = me.isWalking ? 'walk' : me.chatWith ? talk : 'idle';
  });

  return (
    <group ref={groupRef} scale={HEIGHTS[index % HEIGHTS.length]}>
      <CharacterModel animStateRef={animStateRef} skin={OUTFITS[index % OUTFITS.length]} />
    </group>
  );
}

/** People strolling along the roads. They take no part in the match. */
export const Townspeople = memo(function Townspeople({ townRef, playersRef }: TownspeopleProps) {
  const [count] = useState(() => GRAPHICS[getSettings().graphics].townspeople);

  useEffect(() => {
    townRef.current = Array.from({ length: count }, (_, i) => createTownsperson(i));
    return () => {
      townRef.current = [];
    };
  }, [count, townRef]);

  return Array.from({ length: count }, (_, i) => (
    <Walker key={i} index={i} townRef={townRef} playersRef={playersRef} />
  ));
});
