import { Suspense, memo, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Color, type AmbientLight } from 'three';
import { Html, Loader, PerformanceMonitor, Sky, useGLTF } from '@react-three/drei';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Eye,
  EyeOff,
  CloudRain,
  Coins,
  Moon,
  Pause,
  Play,
  Radar,
  RotateCcw,
  Shield,
  Sparkles,
  Sun,
  Sunset,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  playHeartbeat,
  playHideToggle,
  playIceTag,
  playRadarPing,
  playTick,
  playVictory,
  playWhistle,
  isSoundMuted,
  setSoundMuted,
} from '../audio/soundEffects';
import { playThunder, startRainSound } from '../audio/stormSounds';
import { startMusic, stopMusic } from '../audio/music';
import { loadVoices, playLine, prepareVoices, type Voice } from '../audio/voices';
import { GRAPHICS, getSettings } from '../settings';
import { Animals } from '../map/Animals';
import type { Bark } from '../map/barking';
import { Townspeople } from '../map/Townspeople';
import { isBlendingIn, type Townsperson } from '../map/townsfolk';
import { MiniMap } from '../map/MiniMap';
import { Rain } from '../map/Rain';
import { RoomScene } from '../map/RoomScene';
import {
  ROOMS,
  ROOM_COLLIDERS,
  ROOM_SPOTS,
  townDistance,
  townPosition,
} from '../map/rooms';
import { SmallTownMap } from '../map/SmallTownMap';
import {
  PLAYER_ARENA_LIMIT,
  SMALL_TOWN_COLLIDERS,
} from '../map/smallTownData';
import {
  INTERACTIVE_HIDING_SPOTS,
  type InteractiveHidingSpot,
} from '../map/hidingSpots';
import type { Point } from '../map/navigation';
import { vibrate } from '../haptics';
import { createBrain, stepHider, stepSeeker, type BotBrain, type SeekTarget } from './botAI';
import {
  FREEZE_EXTRA_SECONDS,
  GAME_MODES,
  RESCUE_DISTANCE,
  RESCUE_POINTS,
  canBeFreed,
  freeze,
  stepRescues,
  type GameMode,
  type RescueEvent,
} from './freezeTag';
import { enterRoom, leaveRoom } from './houseVisit';
import { huddlePlace, stepHuddle } from './huddle';
import { IceBlocks } from './IceBlocks';
import {
  INFECTION_SEEK_SECONDS,
  LAST_SURVIVOR_POINTS,
  infect,
  infectedLevel,
  spreadOut,
} from './infection';
import { PowerUpPickups } from './PowerUpPickups';
import { EARSHOT, SEEKER_LINES, caughtLine, createTalk, speak, stepTalk } from './seekerTalk';
import {
  POWERS,
  SPEED_BOOST,
  emptyPowers,
  spawnPickups,
  stepPowers,
  type PowerKind,
  type PowerState,
} from './powerUps';
import {
  LIT_SIGHT,
  WARNING_SECONDS,
  createStorm,
  flashOf,
  isLit,
  rainLevel,
  stepStorm,
  type Storm,
} from './storm';
import { loadProgress, saveProgress, type Progress } from './progress';
import { PlayerController, type Teleport } from '../PlayerController';
import { ThirdPersonCamera } from '../ThirdPersonCamera';
import { CharacterModel } from '../CharacterModel';
import { BOT_LOOKS } from '../characters';
import { climbPose, climbUp, isAtTop, stepClimb, type Climb, type Pose } from '../climb';
import { getSkin, type Skin } from '../skins';
import { MobileControls } from '../../components/MobileControls';
import { press } from '../../components/press';
import { isMobileDevice } from '../device';
import type { CharacterAnimState, PlayerStateRef, TouchInputState } from '../types';
import {
  BOT_NAMES,
  COUNT_MAX,
  DIFFICULTIES,
  HIDING_DURATION_SECONDS,
  HIDING_SPOTS,
  SEEKING_DURATION_SECONDS,
  TAG_DISTANCE,
  WHISTLE_COOLDOWN_MS,
  WHISTLE_POINTS,
  type Difficulty,
  type OfflineParticipant,
  type OfflinePhase,
  type OfflineRole,
} from './offlineTypes';
import '../../styles/game.css';

BOT_LOOKS.forEach(({ url }) => useGLTF.preload(url));
loadVoices();

/** BOT_NAMES takes turns: a man, a woman. Everyone gets a pitch of their own, zombies a deep one. */
function voiceOf(index: number, isZombie: boolean): [voice: Voice, pitch: number] {
  const pitch = 0.94 + (Math.floor((index - 1) / 2) % 5) * 0.035;
  return [index % 2 === 1 ? 'male' : 'female', isZombie ? pitch * 0.8 : pitch];
}

interface OfflineBotMeshProps {
  participantRef: React.MutableRefObject<OfflineParticipant[]>;
  index: number;
  label: string;
  isSeeker: boolean;
  /** Infection mode: seekers are zombies */
  isZombie: boolean;
  showLabel: boolean;
  /** Freeze mode: stays in the world as ice instead of disappearing */
  staysWhenOut: boolean;
  /** House the camera is in, or null for the street */
  viewerRoom: number | null;
}

const OfflineBotMesh = memo(function OfflineBotMesh({
  participantRef,
  index,
  label,
  isSeeker,
  isZombie,
  showLabel,
  staysWhenOut,
  viewerRoom,
}: OfflineBotMeshProps) {
  const groupRef = useRef<import('three').Group>(null);
  const bodyRef = useRef<import('three').Group>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const animStateRef = useRef<CharacterAnimState>('idle');

  useFrame(() => {
    const p = participantRef.current[index];
    const g = groupRef.current;
    if (!p || !g) return;

    const isHere = p.room === viewerRoom;
    g.visible = !p.isOut || staysWhenOut;
    if (bodyRef.current) bodyRef.current.visible = isHere && p.furniture === null;
    // From the street, the name of someone indoors floats over the house
    if (labelRef.current) labelRef.current.hidden = !isHere && viewerRoom !== null;
    if (bubbleRef.current && bubbleRef.current.textContent !== (p.saying ?? '')) {
      bubbleRef.current.textContent = p.saying;
      bubbleRef.current.hidden = !p.saying;
    }
    if (p.room !== null && !isHere) {
      const { house } = ROOMS[p.room];
      g.position.set(house.x, 5, house.z);
    } else {
      g.position.set(p.x, p.y, p.z);
    }
    g.rotation.y = p.rotation;
    animStateRef.current = p.animState;
  });

  return (
    <group ref={groupRef}>
      <group ref={bodyRef}>
        <CharacterModel
          animStateRef={animStateRef}
          look={BOT_LOOKS[(index - 1) % BOT_LOOKS.length]}
          isZombie={isZombie}
        />
      </group>
      {showLabel && <Html
        position={[0, 2.25, 0]}
        center
        distanceFactor={12}
        style={{ pointerEvents: 'none' }}
      >
        <div ref={bubbleRef} className="speech-bubble" hidden />
        <div
          ref={labelRef}
          style={{
            padding: '2px 8px',
            borderRadius: '9999px',
            background: isSeeker
              ? 'rgba(127, 29, 29, 0.88)'
              : 'rgba(11, 15, 31, 0.78)',
            border: isSeeker
              ? '1px solid rgba(248, 113, 113, 0.8)'
              : '1px solid rgba(139, 92, 246, 0.5)',
            color: '#f8fafc',
            fontSize: '11px',
            fontWeight: 600,
            whiteSpace: 'nowrap',
            fontFamily: 'Inter, system-ui, sans-serif',
          }}
        >
          {isSeeker ? `${isZombie ? 'ZOMBIE' : 'SEEKER'} • ${label}` : label}
        </div>
      </Html>}
    </group>
  );
});

type DisguiseKind = 'human' | 'crate' | 'barrel' | 'bush' | 'bench';
const DISGUISE_ORDER: DisguiseKind[] = ['human', 'crate', 'barrel', 'bush', 'bench'];

function DisguiseMesh({ kind }: { kind: DisguiseKind }) {
  if (kind === 'crate') {
    return (
      <mesh position={[0, 0.7, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.4, 1.4, 1.4]} />
        <meshStandardMaterial color="#b45309" roughness={0.8} />
      </mesh>
    );
  }
  if (kind === 'barrel') {
    return (
      <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.45, 0.45, 1.2, 10]} />
        <meshStandardMaterial color="#ef4444" roughness={0.5} metalness={0.3} />
      </mesh>
    );
  }
  if (kind === 'bush') {
    return (
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <dodecahedronGeometry args={[0.75, 0]} />
        <meshStandardMaterial color="#16a34a" roughness={0.85} />
      </mesh>
    );
  }
  if (kind === 'bench') {
    return (
      <group>
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.0, 0.14, 0.65]} />
          <meshStandardMaterial color="#92400e" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.82, -0.28]} castShadow receiveShadow>
          <boxGeometry args={[2.0, 0.45, 0.12]} />
          <meshStandardMaterial color="#b45309" roughness={0.8} />
        </mesh>
      </group>
    );
  }
  return null;
}

type TimeOfDay = 'day' | 'sunset' | 'night';

const LIGHTING_PRESETS: Record<
  TimeOfDay,
  {
    bg: string;
    fog: string;
    ambient: number;
    hemiSky: string;
    hemiGround: string;
    hemiIntensity: number;
    sunColor: string;
    sunIntensity: number;
    sunPos: [number, number, number];
  }
> = {
  day: {
    bg: '#bae6fd',
    fog: '#bae6fd',
    ambient: 0.45,
    hemiSky: '#e0f2fe',
    hemiGround: '#4d7c0f',
    hemiIntensity: 0.65,
    sunColor: '#fffbeb',
    sunIntensity: 1.7,
    sunPos: [60, 40, 30],
  },
  sunset: {
    bg: '#fb923c',
    fog: '#fdba74',
    ambient: 0.35,
    hemiSky: '#fed7aa',
    hemiGround: '#4c1d95',
    hemiIntensity: 0.55,
    sunColor: '#f97316',
    sunIntensity: 1.4,
    sunPos: [80, 10, 20],
  },
  night: {
    bg: '#090d1f',
    fog: '#0b1026',
    ambient: 0.14,
    hemiSky: '#312e81',
    hemiGround: '#0f172a',
    hemiIntensity: 0.25,
    sunColor: '#93c5fd',
    sunIntensity: 0.4,
    sunPos: [-40, 35, -30],
  },
};

/** What the clouds change */
const RAIN_LIGHTING: Record<TimeOfDay, Partial<(typeof LIGHTING_PRESETS)[TimeOfDay]>> = {
  day: { bg: '#8596a5', fog: '#8596a5', ambient: 0.5, hemiSky: '#b6c6d3', sunIntensity: 0.5 },
  sunset: { bg: '#75656f', fog: '#75656f', ambient: 0.42, hemiSky: '#c9a99c', sunIntensity: 0.45 },
  night: { sunIntensity: 0.3 },
};

const INDOOR_DARK = '#1c1412';
const FLASH_COLOR = new Color('#e8f1ff');
const prefersCalm = window.matchMedia('(prefers-reduced-motion: reduce)');

type Winner = 'SEEKER' | 'HIDERS' | '';

/** How a player takes the end of the round */
const reactionTo = (winner: Winner, role: OfflineRole): CharacterAnimState => {
  if ((winner === 'SEEKER') === (role === 'seeker')) return 'victory';
  return role === 'seeker' ? 'yell' : 'sad';
};

interface OfflineSceneProps {
  participantsRef: React.MutableRefObject<OfflineParticipant[]>;
  participantsSnapshot: OfflineParticipant[];
  phase: OfflinePhase;
  winner: Winner;
  difficulty: Difficulty;
  mode: GameMode;
  onRescue: (event: RescueEvent) => void;
  /** A whistle seeker bots have yet to react to */
  noiseRef: React.MutableRefObject<Point | null>;
  powersRef: React.MutableRefObject<PowerState>;
  townRef: React.MutableRefObject<Townsperson[]>;
  /** Hiders' names are showing (reveal power) */
  revealHiders: boolean;
  onPowerTaken: (kind: PowerKind) => void;
  /** A hider bot spotted the human seeker and ran */
  onHiderBolt: () => void;
  timeOfDay: TimeOfDay;
  rain: boolean;
  stormRef: React.MutableRefObject<Storm>;
  humanIsSeeker: boolean;
  humanCanMove: boolean;
  humanIsOut: boolean;
  /** Player the camera follows instead of the human, once the human is out */
  watched: OfflineParticipant | null;
  disguise: DisguiseKind;
  skin: Skin;
  activeHidingSpot: InteractiveHidingSpot | null;
  /** House the camera is in (with the human, or whoever is watched), or null outdoors */
  room: number | null;
  teleportRef: React.MutableRefObject<Teleport | null>;
  touchInputRef: React.MutableRefObject<TouchInputState>;
  onBotTag: (seekerId: string, targetId: string) => void;
  onNearSpotChange: (spot: InteractiveHidingSpot | null) => void;
}

function OfflineScene({
  participantsRef,
  participantsSnapshot,
  phase,
  winner,
  difficulty,
  mode,
  onRescue,
  noiseRef,
  powersRef,
  townRef,
  revealHiders,
  onPowerTaken,
  onHiderBolt,
  timeOfDay,
  rain,
  stormRef,
  humanIsSeeker,
  humanCanMove,
  humanIsOut,
  watched,
  disguise,
  skin,
  activeHidingSpot,
  room,
  teleportRef,
  touchInputRef,
  onBotTag,
  onNearSpotChange,
}: OfflineSceneProps) {
  const lighting = { ...LIGHTING_PRESETS[timeOfDay], ...(rain && RAIN_LIGHTING[timeOfDay]) };
  const isIndoors = room !== null;
  // A lamp is on in every house
  const ambient = isIndoors ? 0.9 : lighting.ambient;
  const ambientRef = useRef<AmbientLight>(null);
  const [fogNear, fogFar] =
    timeOfDay === 'night' ? [isIndoors ? 45 : rain ? 14 : 18, rain ? 48 : 58] : rain ? [22, 75] : [45, 115];
  // The scene is re-keyed every round, so the snapshot at mount holds the spawn points
  const [spawn] = useState<[number, number, number]>(() => {
    const me = participantsSnapshot.find((p) => p.isHuman);
    return me ? [me.x, me.y, me.z] : [0, 0, 0];
  });
  const flashlightRef = useRef<import('three').PointLight>(null);
  const playerStateRef = useRef<PlayerStateRef>({
    position: { x: spawn[0], y: spawn[1], z: spawn[2] },
    yaw: 0,
    isGrounded: true,
    animState: 'idle',
  });
  const cameraYawRef = useRef(0);
  // Offset patrol starts so two seekers cover different zones
  const brainsRef = useRef<BotBrain[]>(
    participantsSnapshot.map((_, i) => createBrain(i * 7))
  );
  const speedScaleRef = useRef(1);
  const hidingForRef = useRef(0);
  const talkRef = useRef(createTalk());
  const [firstLine] = useState(() => Math.floor(Math.random() * 100));
  const climbRef = useRef<Climb | null>(null);
  const poseRef = useRef<Pose | null>(null);
  const spectatePointRef = useRef({ x: 0, y: 0, z: 0 });
  const lastNearSpotIdRef = useRef<string | null>(null);

  useFrame(({ scene }, delta) => {
    const dt = Math.min(delta, 0.05);
    const list = participantsRef.current;

    const storm = stormRef.current;
    if (rain) {
      if (stepStorm(storm, phase === 'SEEKING', dt)) {
        playThunder(0.4 + Math.random() * 0.6, isIndoors);
      }
      const flash = flashOf(storm, prefersCalm.matches);
      if (ambientRef.current) ambientRef.current.intensity = ambient + flash * (isIndoors ? 0.4 : 2);
      if (!isIndoors) {
        for (const color of [scene.background, scene.fog?.color]) {
          if (color instanceof Color) color.set(lighting.bg).lerp(FLASH_COLOR, flash * 0.75);
        }
      }
    }
    if (phase === 'HIDING') hidingForRef.current += dt;

    // Sync human position into participants array for bot AI
    const human = list.find((p) => p.isHuman);
    if (human) {
      // Up a tree or roof when the player picks it, back down when they leave it
      const { x, z } = playerStateRef.current.position;
      const spot =
        activeHidingSpot?.kind === 'tree' || activeHidingSpot?.kind === 'maadi'
          ? activeHidingSpot
          : null;
      if (human.turningFor > 0) human.turningFor -= dt;
      if (humanIsOut || human.turningFor > 0) climbRef.current = null;
      else if (spot && climbRef.current?.top !== spot.hidePos) {
        const foot = { x: spot.interactX, z: spot.interactZ };
        climbRef.current = climbUp({ x, z }, spot.hidePos, spot.kind === 'maadi' ? foot : undefined);
      }
      const climb = climbRef.current;
      if (climb) {
        climb.up = spot !== null;
        const isDone = stepClimb(climb, dt);
        if (isDone && !climb.up) climbRef.current = null;
      }
      poseRef.current = climbRef.current && climbPose(climbRef.current);

      human.x = playerStateRef.current.position.x;
      human.y = playerStateRef.current.position.y;
      human.z = playerStateRef.current.position.z;
      human.rotation = playerStateRef.current.yaw;
      human.animState = playerStateRef.current.animState;

      if (flashlightRef.current) {
        flashlightRef.current.position.set(
          human.x + Math.sin(human.rotation) * 1.4,
          human.y + 1.8,
          human.z + Math.cos(human.rotation) * 1.4
        );
      }

      // Detect the nearest tree, well, door or piece of furniture. Seekers only use houses.
      if (!humanIsOut && (human.role === 'hider' || phase === 'SEEKING')) {
        let near: InteractiveHidingSpot | null = null;
        let nearDist = Infinity;
        for (const spot of human.room === null ? INTERACTIVE_HIDING_SPOTS : ROOM_SPOTS) {
          if (human.role === 'seeker' && spot.kind !== 'house' && human.room === null) continue;
          const d = Math.hypot(human.x - spot.interactX, human.z - spot.interactZ);
          if (d <= spot.interactRadius && d < nearDist) {
            near = spot;
            nearDist = d;
          }
        }
        const nearId = near?.id ?? null;
        if (nearId !== lastNearSpotIdRef.current) {
          lastNearSpotIdRef.current = nearId;
          onNearSpotChange(near);
        }
      } else if (lastNearSpotIdRef.current !== null) {
        lastNearSpotIdRef.current = null;
        onNearSpotChange(null);
      }
    }

    const powers = powersRef.current;
    if (phase === 'SEEKING' && human) {
      if (powers.pickups.length === 0) {
        spawnPickups(powers, human.role, DIFFICULTIES[difficulty].showHiderNames);
      }
      const canPickUp = !humanIsOut && !activeHidingSpot;
      const taken = stepPowers(powers, canPickUp ? human : null, dt);
      if (taken) onPowerTaken(taken);
    }
    speedScaleRef.current = powers.active.speed ? SPEED_BOOST : 1;

    const isFlash = rain && isLit(storm);
    const level = rain && !isFlash ? rainLevel(DIFFICULTIES[difficulty]) : DIFFICULTIES[difficulty];
    const seekTargets: SeekTarget[] =
      phase === 'SEEKING'
        ? list
            .filter(
              (p) =>
                p.role === 'hider' &&
                !p.isOut &&
                p.safeFor === 0 &&
                !(p.isHuman && powers.active.invisible)
            )
            .map((p) => {
              const { room, furniture } = p;
              // Up a tree or on a roof: found from the ground below
              const isClimbing = climbRef.current !== null && !isAtTop(climbRef.current);
              if (p.isHuman && activeHidingSpot && room === null && !isClimbing) {
                const { interactX: x, interactZ: z } = activeHidingSpot;
                const isLitUp =
                  isFlash &&
                  list.some((s) => s.role === 'seeker' && Math.hypot(s.x - x, s.z - z) < LIT_SIGHT);
                return {
                  id: p.id,
                  room,
                  furniture,
                  x,
                  y: 0,
                  z,
                  concealed: !isLitUp,
                };
              }
              const concealed =
                p.isHuman &&
                (disguise === 'human'
                  ? isBlendingIn(p, townRef.current)
                  : p.animState === 'idle');
              return { id: p.id, x: p.x, y: p.y, z: p.z, concealed, room, furniture };
            })
        : [];

    const seekers = phase === 'SEEKING' ? list.filter((p) => p.role === 'seeker') : [];
    const takenSpots = list
      .filter((p) => !p.isHuman && !p.isOut && p.role === 'hider')
      .map((p) => p.targetSpotIndex);

    if (phase === 'SEEKING' && mode === 'freeze') {
      stepRescues(list, brainsRef.current, level, !activeHidingSpot, dt).forEach(onRescue);
    }
    const ice = list.filter(canBeFreed);

    const weakLevel = infectedLevel(level);
    const talk = talkRef.current;
    talk.gap -= dt;

    list.forEach((bot, i) => {
      if (bot.isHuman || bot.isOut) return;
      if (phase === 'FINISHED') {
        bot.saying = null;
        if (bot.y === 0) bot.animState = reactionTo(winner, bot.role);
        return;
      }
      const brain = brainsRef.current[i];

      if (bot.role === 'seeker') {
        if (phase !== 'SEEKING') {
          bot.animState = 'idle'; // counting at Home Base
          return;
        }
        if (bot.turningFor > 0) {
          bot.turningFor -= dt;
          bot.animState = 'crouch';
          if (bot.turningFor <= 0) brainsRef.current[i] = createBrain(i * 7);
          return;
        }
        if (noiseRef.current) brain.heard = { ...noiseRef.current };
        if (powers.active.freeze) {
          bot.animState = 'idle';
          bot.saying = null;
          return;
        }
        const taggedId = stepSeeker(bot, brain, seekTargets, ice, bot.isInfected ? weakLevel : level, dt);
        const listener = watched ?? human;
        const distance = listener ? townDistance(bot, listener) : Infinity;
        const isZombie = mode === 'infection';
        let line = stepTalk(talk, bot, brain, isZombie, distance, dt);
        if (taggedId) {
          onBotTag(bot.id, taggedId);
          line = caughtLine(isZombie);
          speak(talk, bot, line);
        }
        if (line && listener) {
          const at = townPosition(bot);
          const ear = townPosition(listener);
          const yaw = cameraYawRef.current;
          const side = (at.x - ear.x) * Math.cos(yaw) - (at.z - ear.z) * Math.sin(yaw);
          const [voice, pitch] = voiceOf(i, isZombie);
          const isStart = line === SEEKER_LINES[0];
          // Everyone hears the call that starts the hunt
          const volume = Math.max(isStart ? 0.4 : 0, 1 - distance / (EARSHOT + 4));
          void playLine(line, voice, volume, pitch, (side / Math.max(distance, 1)) * 0.8);
        }
        return;
      }

      if (phase === 'HIDING') {
        const others = list.filter((p) => p.role === 'hider' && !p.isHuman);
        const place = others.indexOf(bot);
        const before = bot.saying;
        const isInCircle = stepHuddle(bot, place, others.length, firstLine, hidingForRef.current);
        // The seeker is counting out of earshot
        if (bot.saying && bot.saying !== before && human && !humanIsSeeker) {
          const distance = Math.hypot(bot.x - human.x, bot.z - human.z);
          const [voice, pitch] = voiceOf(i, false);
          void playLine(bot.saying, voice, Math.max(0, 1 - distance / 25), pitch);
        }
        if (isInCircle) return;
      }
      if (phase !== 'HIDING' && phase !== 'SEEKING') {
        bot.animState = 'idle';
        return;
      }
      const friend = ice.find((p) => p.id === brain.rescueId) ?? null;
      const bolted = stepHider(bot, brain, seekers, takenSpots, list, friend, level, dt);
      if (bolted && humanIsSeeker) onHiderBolt();
    });
    if (mode === 'infection' && phase === 'SEEKING') spreadOut(list, dt);
    noiseRef.current = null;
    if (watched) {
      const isInView = watched.room !== null && watched.room === room;
      const at = !isInView
        ? townPosition(watched)
        : watched.furniture !== null
        ? ROOMS[watched.room!].origin // inside furniture: watch the whole room
        : watched;
      Object.assign(spectatePointRef.current, { x: at.x, y: watched.y, z: at.z });
    }
  });

  const me = participantsSnapshot.find((p) => p.isHuman);
  const frozenAt = me?.frozenAt;
  // Set again by the page once the human is back up
  const isTurning = Boolean(me?.isInfected) && !humanCanMove && phase === 'SEEKING';

  const hiddenRoomView =
    room !== null && activeHidingSpot?.kind === 'furniture' ? { ...ROOMS[room].origin, y: 0 } : null;

  return (
    <>
      <color attach="background" args={[isIndoors ? INDOOR_DARK : lighting.bg]} />
      <fog attach="fog" args={[isIndoors ? INDOOR_DARK : lighting.fog, fogNear, fogFar]} />
      {timeOfDay !== 'night' && !isIndoors && !rain && (
        <Sky sunPosition={lighting.sunPos} turbidity={timeOfDay === 'sunset' ? 8 : 4} rayleigh={timeOfDay === 'sunset' ? 2.2 : 0.8} />
      )}

      <ambientLight ref={ambientRef} intensity={ambient} />
      {room !== null && <RoomScene room={room} />}
      <hemisphereLight args={[lighting.hemiSky, lighting.hemiGround, lighting.hemiIntensity]} />
      <directionalLight
        position={[38, 52, 28]}
        intensity={lighting.sunIntensity}
        color={lighting.sunColor}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-55}
        shadow-camera-right={55}
        shadow-camera-top={55}
        shadow-camera-bottom={-55}
        shadow-camera-near={5}
        shadow-camera-far={130}
        shadow-bias={-0.0005}
      />

      {/* Seeker Flashlight in Night Mode */}
      {timeOfDay === 'night' && humanIsSeeker && (
        <pointLight
          ref={flashlightRef}
          intensity={28}
          distance={20}
          decay={1.4}
          color="#fef08a"
        />
      )}

      {phase === 'SEEKING' && <PowerUpPickups powersRef={powersRef} />}

      {/* Home Base marker ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[2.2, 2.7, 32]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.45} />
      </mesh>

      {participantsSnapshot.map((p, idx) =>
        p.isHuman ? null : (
          <OfflineBotMesh
            key={p.id}
            participantRef={participantsRef}
            index={idx}
            label={p.name}
            isSeeker={p.role === 'seeker'}
            isZombie={mode === 'infection' && p.role === 'seeker'}
            // Name tags show through walls: they would give hiders away to a human seeker
            staysWhenOut={mode === 'freeze'}
            viewerRoom={room}
            showLabel={
              phase !== 'FINISHED' && // would float over the result
              !p.isOut &&
              (!humanIsSeeker ||
                p.role === 'seeker' ||
                revealHiders ||
                DIFFICULTIES[difficulty].showHiderNames)
            }
          />
        )
      )}

      <IceBlocks participants={participantsSnapshot} />

      {(!humanIsOut || frozenAt) && (
        <PlayerController
          playerStateRef={playerStateRef}
          cameraYawRef={cameraYawRef}
          colliders={isIndoors ? ROOM_COLLIDERS : SMALL_TOWN_COLLIDERS}
          arenaLimit={isIndoors ? Infinity : PLAYER_ARENA_LIMIT}
          teleportRef={teleportRef}
          initialPosition={spawn}
          canMove={humanCanMove}
          speedScaleRef={speedScaleRef}
          overridePosition={
            frozenAt ? [frozenAt.x, 0, frozenAt.z] : activeHidingSpot ? activeHidingSpot.hidePos : null
          }
          poseRef={poseRef}
          restAnim={
            phase === 'FINISHED' && me && !humanIsOut
              ? reactionTo(winner, me.role)
              : isTurning || (activeHidingSpot && !frozenAt)
              ? 'crouch'
              : 'idle'
          }
          skin={skin}
          isZombie={mode === 'infection' && humanIsSeeker}
          touchInputRef={touchInputRef}
        >
          {/* Out of sight inside furniture */}
          {activeHidingSpot?.kind === 'furniture' ? (
            <group />
          ) : disguise !== 'human' ? (
            <DisguiseMesh kind={disguise} />
          ) : undefined}
        </PlayerController>
      )}

      <ThirdPersonCamera
        playerStateRef={playerStateRef}
        cameraYawRef={cameraYawRef}
        // Live object, moved every frame by the bot loop. Inside furniture: watch the whole room.
        spectatePosition={hiddenRoomView ?? (watched && spectatePointRef.current)}
        touchInputRef={touchInputRef}
      />
    </>
  );
}

interface OfflineGamePageProps {
  onBack: () => void;
}

export function OfflineGamePage({ onBack }: OfflineGamePageProps) {
  const [phase, setPhase] = useState<OfflinePhase>('SETUP');
  const [timeLeft, setTimeLeft] = useState(HIDING_DURATION_SECONDS);
  const [participants, setParticipants] = useState<OfflineParticipant[]>([]);
  const [winner, setWinner] = useState<Winner>('');
  const [winReason, setWinReason] = useState('');
  const [lastEvent, setLastEvent] = useState('');
  const [nextSeekerId, setNextSeekerId] = useState<string | null>(null);
  const [nearSpot, setNearSpot] = useState<InteractiveHidingSpot | null>(null);
  const [activeHidingSpot, setActiveHidingSpot] = useState<InteractiveHidingSpot | null>(null);
  const [room, setRoom] = useState<number | null>(null);
  /** Who the player chose to watch after being caught, and which house they are in */
  const [watchId, setWatchId] = useState<string | null>(null);
  const [, setWatchedRoom] = useState<number | null>(null);
  /** Restarts the fade each time a door is used */
  const [doorUses, setDoorUses] = useState(0);
  const [muted, setMuted] = useState(isSoundMuted);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('day');
  const [seekerCount, setSeekerCount] = useState<1 | 2>(1);
  const [disguise, setDisguise] = useState<DisguiseKind>('human');
  const [stamina, setStamina] = useState(100);
  const [heartPulse, setHeartPulse] = useState(0);
  const [bonusPoints, setBonusPoints] = useState(0);
  const [radarHint, setRadarHint] = useState('');
  const [round, setRound] = useState(0);
  /** Infection mode: the human was just caught and is still on the ground */
  const [isTurning, setIsTurning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [activePowers, setActivePowers] = useState<{ kind: PowerKind; seconds: number }[]>([]);
  const [whistleReady, setWhistleReady] = useState(true);
  const [progress, setProgress] = useState(loadProgress);
  const [result, setResult] = useState<{ score: number; coins: number; isBest: boolean } | null>(
    null
  );
  const { difficulty, mode, rain } = progress;
  const [lightning, setLightning] = useState<number | 'now' | null>(null);
  const [blendingIn, setBlendingIn] = useState(false);
  const [rescue, setRescue] = useState<{ text: string; percent: number } | null>(null);
  const [isMobile] = useState(isMobileDevice);
  const [graphics] = useState(() => GRAPHICS[getSettings().graphics]);
  const [maxDpr, setMaxDpr] = useState(graphics.maxDpr);

  useEffect(() => {
    if (paused) return;
    startMusic();
    return stopMusic;
  }, [paused]);

  const isPlaying = phase === 'HIDING' || phase === 'SEEKING';
  const isRainHeard = rain && isPlaying && !paused && !muted;

  const cycleTimeOfDay = () => {
    setTimeOfDay((cur) => (cur === 'day' ? 'sunset' : cur === 'sunset' ? 'night' : 'day'));
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  };

  const participantsRef = useRef<OfflineParticipant[]>([]);
  const iceCountRef = useRef(0);
  const noiseRef = useRef<Point | null>(null);
  const powersRef = useRef<PowerState>(emptyPowers());
  const townRef = useRef<Townsperson[]>([]);
  const stormRef = useRef(createStorm());
  const teleportRef = useRef<Teleport | null>(null);
  const barksRef = useRef<Record<number, Bark>>({});
  const timeLeftRef = useRef(HIDING_DURATION_SECONDS);
  // Score inputs for the current round
  const scoreRef = useRef({ tags: 0, bonus: 0, survived: 0, done: false });
  const touchInputRef = useRef<TouchInputState>({
    moveX: 0,
    moveY: 0,
    sprint: false,
    jump: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
  });

  const updateProgress = (next: Progress) => {
    setProgress(next);
    saveProgress(next);
  };

  const flashEvent = useCallback((msg: string) => {
    setLastEvent(msg);
    window.setTimeout(() => {
      setLastEvent((cur) => (cur === msg ? '' : cur));
    }, 2800);
  }, []);

  const startRound = useCallback((forcedSeekerId: string | 'human' | 'bot' | 'random') => {
    const usedSpots = [...Array(HIDING_SPOTS.length).keys()].sort(() => Math.random() - 0.5);

    let seekerIndices: number[] = [];
    const allIds = ['human', ...BOT_NAMES.map((_, i) => `bot-${i}`)];

    if (forcedSeekerId === 'human') {
      seekerIndices = [0];
      if (seekerCount === 2) {
        seekerIndices.push(1 + Math.floor(Math.random() * BOT_NAMES.length));
      }
    } else if (forcedSeekerId === 'bot') {
      const first = 1 + Math.floor(Math.random() * BOT_NAMES.length);
      seekerIndices = [first];
      if (seekerCount === 2) {
        let second = 1 + Math.floor(Math.random() * BOT_NAMES.length);
        while (second === first) second = 1 + Math.floor(Math.random() * BOT_NAMES.length);
        seekerIndices.push(second);
      }
    } else if (forcedSeekerId === 'random') {
      const first = Math.floor(Math.random() * allIds.length);
      seekerIndices = [first];
      if (seekerCount === 2) {
        let second = Math.floor(Math.random() * allIds.length);
        while (second === first) second = Math.floor(Math.random() * allIds.length);
        seekerIndices.push(second);
      }
    } else {
      const found = allIds.indexOf(forcedSeekerId);
      const first = found >= 0 ? found : Math.floor(Math.random() * allIds.length);
      seekerIndices = [first];
      if (seekerCount === 2) {
        let second = Math.floor(Math.random() * allIds.length);
        while (second === first) second = Math.floor(Math.random() * allIds.length);
        seekerIndices.push(second);
      }
    }

    const roster: OfflineParticipant[] = allIds.map((id, idx) => {
      const isHuman = idx === 0;
      const role: OfflineRole = seekerIndices.includes(idx) ? 'seeker' : 'hider';
      // Seekers start at Home Base, a second one just beside the first
      const hiderIds = allIds.filter((_, i) => !seekerIndices.includes(i));
      const place =
        role === 'hider'
          ? huddlePlace(hiderIds.indexOf(id), hiderIds.length)
          : { x: idx === seekerIndices[0] ? 0 : 1.5, z: 0, rotation: 0 };
      return {
        id,
        name: isHuman ? 'You' : BOT_NAMES[idx - 1],
        isHuman,
        role,
        ...place,
        y: 0,
        animState: 'idle',
        isOut: false,
        iceNumber: null,
        targetSpotIndex: usedSpots[idx % usedSpots.length],
        frozenAt: null,
        frozenFor: 0,
        timesFrozen: 0,
        thaw: 0,
        safeFor: 0,
        room: null,
        furniture: null,
        isInfected: false,
        turningFor: 0,
        saying: null,
      };
    });

    prepareVoices();
    participantsRef.current = roster;
    iceCountRef.current = 0;
    noiseRef.current = null;
    powersRef.current = emptyPowers();
    stormRef.current = createStorm();
    setActivePowers([]);
    timeLeftRef.current = HIDING_DURATION_SECONDS;
    scoreRef.current = { tags: 0, bonus: 0, survived: 0, done: false };
    touchInputRef.current.sprint = false;
    setRound((r) => r + 1);
    setPaused(false);
    setWhistleReady(true);
    setResult(null);
    setParticipants([...roster]);
    setWinner('');
    setWinReason('');
    setLastEvent('');
    setNextSeekerId(null);
    setNearSpot(null);
    setActiveHidingSpot(null);
    setRoom(null);
    // Turns the player towards the others, with the camera behind
    const { x, z, rotation } = roster[0];
    teleportRef.current = { x, z, yaw: rotation };
    setWatchId(null);
    setIsTurning(false);
    setDisguise('human');
    setStamina(100);
    setHeartPulse(0);
    setBonusPoints(0);
    setRadarHint('');
    setTimeLeft(HIDING_DURATION_SECONDS);
    setPhase('HIDING');
  }, [seekerCount]);

  const seekDuration = useCallback(
    () =>
      mode === 'infection'
        ? INFECTION_SEEK_SECONDS
        : participantsRef.current[0]?.role === 'seeker'
        ? DIFFICULTIES[difficulty].seekSeconds + (mode === 'freeze' ? FREEZE_EXTRA_SECONDS : 0)
        : SEEKING_DURATION_SECONDS,
    [difficulty, mode]
  );

  const finishRound = useCallback(
    (winningSide: 'SEEKER' | 'HIDERS', reason: string) => {
      const tally = scoreRef.current;
      if (tally.done) return;
      tally.done = true;

      const me = participantsRef.current[0];
      const humanWon = me.isInfected
        ? false
        : me.role === 'seeker' ? winningSide === 'SEEKER'
          : winningSide === 'HIDERS' && (mode === 'freeze' || !me.isOut);
      const effort =
        me.isInfected
          ? tally.survived + tally.bonus + tally.tags * 50
          : me.role === 'seeker'
          ? tally.tags * 50 + (humanWon ? timeLeftRef.current : 0)
          : tally.survived + tally.bonus;
      const score = Math.round(
        (effort + (humanWon ? 100 : 0)) * DIFFICULTIES[difficulty].scoreMultiplier
      );
      const coins = Math.floor(score / 10);

      setResult({ score, coins, isBest: score > progress.bestScore });
      updateProgress({
        ...progress,
        coins: progress.coins + coins,
        bestScore: Math.max(progress.bestScore, score),
      });
      playVictory();
      setWinner(winningSide);
      setWinReason(reason);
      setPhase('FINISHED');
    },
    [difficulty, mode, progress]
  );

  const tagParticipant = useCallback(
    (seekerId: string, targetId: string) => {
      const list = participantsRef.current;
      const seeker = list.find((p) => p.id === seekerId);
      const target = list.find((p) => p.id === targetId);
      if (!seeker || !target || target.isOut || target.role !== 'hider') return;
      if (seeker.turningFor > 0) return;
      if (target.safeFor > 0) return;

      // Caught indoors: ends up in the street, where friends can reach the ice
      leaveRoom(target);
      if (target.isHuman) setRoom(null);

      const caughtBefore = target.iceNumber !== null;
      target.isOut = mode !== 'infection';
      if (!caughtBefore) {
        iceCountRef.current += 1;
        target.iceNumber = iceCountRef.current;
        if (seeker.isHuman) scoreRef.current.tags += 1;
      }
      if (mode !== 'classic') {
        const hidden = target.isHuman && activeHidingSpot?.room === undefined ? activeHidingSpot : null;
        const at = hidden ? { x: hidden.interactX, z: hidden.interactZ } : target;
        if (mode === 'freeze') freeze(target, at);
        else infect(target, at);
        if (target.isHuman) {
          setActiveHidingSpot(null);
          setDisguise('human');
          if (mode === 'infection') {
            teleportRef.current = { x: target.x, z: target.z };
            // From now on it needs the seekers' power-ups
            powersRef.current = emptyPowers();
            setIsTurning(true);
          }
        }
      }
      if (seeker.isHuman) {
        const isZombie = mode === 'infection';
        void playLine(caughtLine(isZombie), 'male', 0.9, isZombie ? 0.8 : 1);
      }
      if (seeker.isHuman || target.isHuman) vibrate(target.isHuman ? [200, 80, 200] : 120);

      setParticipants([...list]);

      if (target.iceNumber === 1) {
        setNextSeekerId(target.id);
      }

      playIceTag();
      flashEvent(
        mode === 'infection'
          ? target.isHuman
            ? `${seeker.name} got you! You are a ZOMBIE now!`
            : `${target.name} is a zombie now!`
          : caughtBefore
          ? `${seeker.name} caught ${target.name} again! Frozen for good.`
          : `ICE #${target.iceNumber}! ${seeker.name} found ${target.name}!`
      );

      const hiders = list.filter((p) => p.role === 'hider');
      if (mode === 'infection') {
        if (hiders.length > 0) return;
        if (target.isHuman) scoreRef.current.bonus += LAST_SURVIVOR_POINTS;
        finishRound(
          'SEEKER',
          `Everyone is a zombie! Last survivor: ${target.name}${target.isHuman ? ` (+${LAST_SURVIVOR_POINTS})` : ''}`
        );
        return;
      }
      if (hiders.every((p) => p.isOut)) {
        finishRound(
          'SEEKER',
          `All ${hiders.length} hiders were ${mode === 'freeze' ? 'frozen' : 'found'}!`
        );
      }
    },
    [flashEvent, finishRound, mode, activeHidingSpot]
  );

  const handleRescue = useCallback(
    ({ type, helper, friend }: RescueEvent) => {
      const me = participantsRef.current[0];
      if (type === 'started') {
        if (me.role === 'seeker') flashEvent(`Someone is freeing ${friend.name}! Check the map.`);
        return;
      }
      playRadarPing();
      setParticipants([...participantsRef.current]);
      if (helper.isHuman) {
        vibrate(80);
        scoreRef.current.bonus += RESCUE_POINTS;
        setBonusPoints(scoreRef.current.bonus);
        flashEvent(`+${RESCUE_POINTS}! You freed ${friend.name}!`);
      } else if (friend.isHuman) {
        vibrate([60, 60, 60]);
        flashEvent(`${helper.name} freed you! RUN!`);
      } else {
        flashEvent(`${helper.name} freed ${friend.name}!`);
      }
    },
    [flashEvent]
  );

  const searchFurniture = useCallback(
    (spot: InteractiveHidingSpot) => {
      const list = participantsRef.current;
      const found = list.find(
        (p) =>
          !p.isHuman &&
          p.role === 'hider' &&
          !p.isOut &&
          p.room === spot.room &&
          p.furniture === spot.furniture
      );
      if (found) {
        tagParticipant(list[0].id, found.id);
      } else {
        playHideToggle();
        flashEvent(`${spot.label}: nobody here!`);
      }
    },
    [tagParticipant, flashEvent]
  );

  // Human Seeker tag action
  const handleHumanTag = useCallback(() => {
    if (phase !== 'SEEKING') return;
    const list = participantsRef.current;
    const me = list.find((p) => p.isHuman);
    if (!me || me.role !== 'seeker' || me.isOut || me.turningFor > 0) return;

    let closest: OfflineParticipant | null = null;
    let bestDist = TAG_DISTANCE + 0.01;
    for (const p of list) {
      if (p.isHuman || p.isOut || p.safeFor > 0 || p.role !== 'hider') continue;
      if (p.furniture !== null) continue; // has to be searched
      const d = Math.hypot(p.x - me.x, p.z - me.z);
      if (d <= TAG_DISTANCE && d < bestDist) {
        bestDist = d;
        closest = p;
      }
    }

    if (closest) {
      tagParticipant(me.id, closest.id);
    } else if (nearSpot?.kind === 'furniture') {
      searchFurniture(nearSpot);
    } else {
      flashEvent('No hider within range! Get closer.');
    }
  }, [phase, nearSpot, tagParticipant, searchFurniture, flashEvent]);

  const toggleHidingSpot = useCallback(() => {
    const me = participantsRef.current[0];
    if (me.turningFor > 0) return;
    if (activeHidingSpot) {
      if (activeHidingSpot.kind === 'furniture') {
        me.furniture = null;
        teleportRef.current = { x: activeHidingSpot.interactX, z: activeHidingSpot.interactZ };
      }
      setActiveHidingSpot(null);
      playHideToggle();
      flashEvent(`Exited ${activeHidingSpot.label}`);
      return;
    }
    if (nearSpot?.kind === 'house' || nearSpot?.kind === 'exit') {
      const next = nearSpot.kind === 'house' ? nearSpot.room ?? null : null;
      if (next === null) leaveRoom(me);
      else enterRoom(me, next);
      teleportRef.current = { x: me.x, z: me.z, yaw: me.rotation };
      setRoom(next);
      setDoorUses((n) => n + 1);
      playHideToggle();
      return;
    }
    if (nearSpot?.kind === 'furniture') {
      if (me.role === 'seeker') {
        searchFurniture(nearSpot);
        return;
      }
      const { room: house, furniture = null } = nearSpot;
      if (participantsRef.current.some((p) => p !== me && p.room === house && p.furniture === furniture)) {
        flashEvent(`Someone is already in the ${nearSpot.label}!`);
        return;
      }
      me.furniture = furniture;
      setActiveHidingSpot(nearSpot);
      playHideToggle();
      flashEvent(`Hidden: ${nearSpot.label}!`);
      return;
    }
    if (nearSpot) {
      setActiveHidingSpot(nearSpot);
      playHideToggle();
      flashEvent(
        nearSpot.kind === 'well'
          ? `Hidden inside ${nearSpot.label}!`
          : `Climbed up ${nearSpot.label}!`
      );
    }
  }, [activeHidingSpot, nearSpot, searchFurniture, flashEvent]);

  const cycleDisguise = useCallback(() => {
    setDisguise((cur) => {
      const next = DISGUISE_ORDER[(DISGUISE_ORDER.indexOf(cur) + 1) % DISGUISE_ORDER.length];
      playHideToggle();
      flashEvent(next === 'human' ? 'Disguise OFF (Human)' : `Disguised as ${next.toUpperCase()}!`);
      return next;
    });
  }, [flashEvent]);

  const handleWhistle = useCallback(() => {
    const me = participantsRef.current[0];
    if (phase !== 'SEEKING' || !whistleReady || me.role !== 'hider' || me.isOut) return;
    playWhistle();
    const { x, z } = townPosition(me);
    noiseRef.current =
      activeHidingSpot && me.room === null
        ? { x: activeHidingSpot.interactX, z: activeHidingSpot.interactZ }
        : { x, z };
    scoreRef.current.bonus += WHISTLE_POINTS;
    setBonusPoints(scoreRef.current.bonus);
    setWhistleReady(false);
    flashEvent(`+${WHISTLE_POINTS}! The seeker heard you. RUN!`);
  }, [phase, whistleReady, activeHidingSpot, flashEvent]);

  useEffect(() => {
    if (whistleReady || paused) return;
    const id = window.setTimeout(() => setWhistleReady(true), WHISTLE_COOLDOWN_MS);
    return () => window.clearTimeout(id);
  }, [whistleReady, paused]);

  // A call or app switch pauses the match instead of letting the clock run out
  useEffect(() => {
    if (phase !== 'HIDING' && phase !== 'SEEKING') return;
    const onVisibility = () => {
      if (document.hidden) setPaused(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [phase]);

  // The joystick unmounts while paused, so its last direction must not stick
  useEffect(() => {
    if (paused) Object.assign(touchInputRef.current, { moveX: 0, moveY: 0, jump: false });
  }, [paused]);

  const { radarLastSeconds } = DIFFICULTIES[difficulty];
  const handleRadarPing = useCallback(() => {
    const list = participantsRef.current;
    const me = list.find((p) => p.isHuman);
    if (!me || me.role !== 'seeker' || timeLeftRef.current > radarLastSeconds) return;
    let closest: OfflineParticipant | null = null;
    let bestDist = Infinity;
    for (const p of list) {
      if (p.isOut || p.role !== 'hider') continue;
      const d = townDistance(p, me);
      if (d < bestDist) {
        bestDist = d;
        closest = p;
      }
    }
    playRadarPing();
    if (!closest) {
      setRadarHint('No hiders remaining!');
      return;
    }
    const at = townPosition(closest);
    const zone =
      closest.room !== null
        ? ROOMS[closest.room].name
        : at.x < 0
        ? at.z < 0
          ? 'Residential (NW)'
          : 'Warehouse (SW)'
        : at.z < 0
        ? 'Park (NE)'
        : 'Market (SE)';
    setRadarHint(`Nearest Hider: ~${Math.round(bestDist)}m in ${zone}`);
    window.setTimeout(() => setRadarHint(''), 4000);
  }, [radarLastSeconds]);

  // Keyboard shortcuts: 'E' tag, 'F' climb/well, 'G' prop disguise, 'Q' whistle, 'R' radar
  useEffect(() => {
    if (paused || (phase !== 'HIDING' && phase !== 'SEEKING')) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyE' && phase === 'SEEKING') {
        e.preventDefault();
        handleHumanTag();
      } else if (e.code === 'KeyF') {
        e.preventDefault();
        toggleHidingSpot();
      } else if (e.code === 'KeyG') {
        e.preventDefault();
        cycleDisguise();
      } else if (e.code === 'KeyQ') {
        e.preventDefault();
        handleWhistle();
      } else if (e.code === 'KeyR' && phase === 'SEEKING') {
        e.preventDefault();
        handleRadarPing();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, paused, handleHumanTag, toggleHidingSpot, cycleDisguise, handleWhistle, handleRadarPing]);

  // Countdown timer loop
  useEffect(() => {
    if (paused) return;
    if (phase !== 'HIDING' && phase !== 'SEEKING') return;
    const interval = window.setInterval(() => {
      if (phase === 'HIDING') playTick();
      const me = participantsRef.current[0];
      if (phase === 'SEEKING' && me.role === 'hider' && !me.isOut) scoreRef.current.survived += 1;
      let next = timeLeftRef.current - 1;
      if (next <= 0 && phase === 'HIDING') {
        next = seekDuration();
        setPhase('SEEKING');
      } else if (next <= 0) {
        const survivors = participantsRef.current.filter(
          (p) => p.role === 'hider' && !p.isOut
        ).length;
        finishRound('HIDERS', `${survivors} hider(s) survived!`);
      }
      timeLeftRef.current = next;
      setTimeLeft(next);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase, paused, finishRound, seekDuration]);

  const handlePowerTaken = useCallback(
    (kind: PowerKind) => {
      playIceTag();
      vibrate(60);
      flashEvent(`${POWERS[kind].label}! ${POWERS[kind].seconds}s`);
    },
    [flashEvent]
  );

  const handleHiderBolt = useCallback(() => {
    playHideToggle();
    vibrate(40);
    flashEvent('A hider is running! Chase!');
  }, [flashEvent]);

  // Mirror running power-ups and rescues into the HUD, re-rendering only when a shown second changes
  useEffect(() => {
    if (phase !== 'SEEKING') {
      setActivePowers([]);
      setLightning(null);
      setRescue(null);
      setBlendingIn(false);
      return;
    }
    const id = window.setInterval(() => {
      const next = (Object.entries(powersRef.current.active) as [PowerKind, number][]).map(
        ([kind, left]) => ({ kind, seconds: Math.ceil(left) })
      );
      setActivePowers((cur) => (JSON.stringify(cur) === JSON.stringify(next) ? cur : next));

      const storm = stormRef.current;
      if (rain) {
        setLightning(
          isLit(storm) ? 'now' : storm.next <= WARNING_SECONDS ? Math.ceil(storm.next) : null
        );
      }

      const list = participantsRef.current;
      const me = list[0];
      setBlendingIn(
        me.role === 'hider' &&
          !me.isOut &&
          !activeHidingSpot &&
          disguise === 'human' &&
          isBlendingIn(me, townRef.current)
      );
      const friend =
        me.role === 'hider' &&
        (me.isOut
          ? me
          : list.find((p) => canBeFreed(p) && Math.hypot(p.x - me.x, p.z - me.z) <= RESCUE_DISTANCE));
      setRescue(
        friend && friend.thaw > 0
          ? {
              text: friend === me ? 'A friend is freeing you...' : `Freeing ${friend.name}... stay close`,
              percent: Math.round(friend.thaw * 100),
            }
          : null
      );
    }, 150);
    return () => window.clearInterval(id);
  }, [phase, activeHidingSpot, disguise, rain]);

  // Proximity heartbeat & screen-edge pulse for human Hider
  useEffect(() => {
    if (phase !== 'SEEKING' || paused) {
      setHeartPulse(0);
      return;
    }
    const hb = window.setInterval(() => {
      const list = participantsRef.current;
      const human = list.find((p) => p.isHuman);
      const seekers = list.filter((p) => p.role === 'seeker' && !p.isOut);
      if (!human || seekers.length === 0 || human.role !== 'hider' || human.isOut) {
        setHeartPulse(0);
        return;
      }
      let minDist = Infinity;
      for (const s of seekers) {
        minDist = Math.min(minDist, townDistance(s, human));
      }
      if (minDist < 14) {
        const strength = 1 - minDist / 14;
        setHeartPulse(strength);
        playHeartbeat(strength);
        if (strength > 0.4) vibrate(Math.round(50 * strength));
      } else {
        setHeartPulse(0);
      }
    }, 750);
    return () => window.clearInterval(hb);
  }, [phase, paused]);

  // Stamina drain while sprinting & recovery when resting
  useEffect(() => {
    if (paused || (phase !== 'HIDING' && phase !== 'SEEKING')) return;
    let shiftHeld = false;
    const down = (e: KeyboardEvent) => {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') shiftHeld = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') shiftHeld = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    const id = window.setInterval(() => {
      const sprinting = shiftHeld || touchInputRef.current.sprint;
      setStamina((prev) => {
        if (sprinting && prev > 0) {
          const next = Math.max(0, prev - 5);
          if (next === 0) touchInputRef.current.sprint = false;
          return next;
        }
        return Math.min(100, prev + 4);
      });
    }, 120);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.clearInterval(id);
    };
  }, [phase, paused]);

  const human = participants.find((p) => p.isHuman);
  const humanIsSeeker = human?.role === 'seeker';
  const humanIsOut = Boolean(human?.isOut);
  const humanCanMove =
    phase === 'SEEKING'
      ? !humanIsOut && !isTurning
      : phase === 'HIDING'
      ? !humanIsSeeker
      : false;

  // Caught: watch anyone still playing, seekers first. With a rescue still possible, also yourself.
  const watchable =
    humanIsOut && phase !== 'HIDING'
      ? participants
          .filter((p) => (p.isHuman ? canBeFreed(p) : !p.isOut))
          .sort(
            (a, b) =>
              Number(b.isHuman) - Number(a.isHuman) ||
              Number(b.role === 'seeker') - Number(a.role === 'seeker')
          )
      : [];
  const watchIndex = Math.max(0, watchable.findIndex((p) => p.id === watchId));
  const watchedPlayer: OfflineParticipant | undefined = watchable[watchIndex];
  const watched = watchedPlayer && !watchedPlayer.isHuman ? watchedPlayer : null;
  const viewRoom = watched ? watched.room : room;
  const isViewIndoors = viewRoom !== null;
  useEffect(() => {
    if (isRainHeard) return startRainSound(isViewIndoors);
  }, [isRainHeard, isViewIndoors]);
  const watchNext = (step: number) =>
    setWatchId(watchable[(watchIndex + step + watchable.length) % watchable.length].id);

  // Players move in the ref, outside React: re-render when the watched one uses a door
  useEffect(() => {
    if (!watched) return;
    const id = window.setInterval(() => setWatchedRoom(watched.room), 150);
    return () => window.clearInterval(id);
  }, [watched]);

  useEffect(() => {
    if (humanIsOut || isTurning) {
      Object.assign(touchInputRef.current, { moveX: 0, moveY: 0, jump: false, sprint: false });
    }
  }, [humanIsOut, isTurning]);

  // The scene counts down, so a paused match does not wake the zombie
  useEffect(() => {
    if (!isTurning) return;
    const id = window.setInterval(() => {
      if (participantsRef.current[0].turningFor <= 0) setIsTurning(false);
    }, 100);
    return () => window.clearInterval(id);
  }, [isTurning]);

  const canHumanTag = phase === 'SEEKING' && humanIsSeeker && !humanIsOut && !isTurning;
  const totalHiders = participants.filter((p) => p.role === 'hider' || p.isInfected).length;
  const remainingHiders = participants.filter(
    (p) => p.role === 'hider' && !p.isOut
  ).length;

  const countProgress = Math.min(
    COUNT_MAX,
    Math.max(
      1,
      Math.ceil(((HIDING_DURATION_SECONDS - timeLeft) / HIDING_DURATION_SECONDS) * COUNT_MAX)
    )
  );

  const iceOnePlayer = participants.find((p) => p.iceNumber === 1);

  return (
    <div className="game-viewport">
      <Canvas
        frameloop={paused ? 'never' : 'always'}
        shadows={graphics.shadows}
        camera={{ position: [0, 3.2, 6], fov: 50 }}
        dpr={[1, maxDpr]}
        gl={{ antialias: graphics.antialias, powerPreference: 'high-performance' }}
      >
        {/* Weak phones: drop to 1x resolution when FPS stays low */}
        {isMobile && maxDpr > 1 && (phase === 'HIDING' || phase === 'SEEKING') && (
          <PerformanceMonitor onDecline={() => setMaxDpr(1)} />
        )}
        {/* Not drawn while the player is inside a house */}
        <group visible={viewRoom === null}>
          <SmallTownMap />
          {rain && <Rain />}
          <Suspense fallback={null}>
            <Animals peopleRef={participantsRef} barksRef={barksRef} />
          </Suspense>
          <Townspeople townRef={townRef} playersRef={participantsRef} />
        </group>
        <OfflineScene
          key={round}
          difficulty={difficulty}
          noiseRef={noiseRef}
          powersRef={powersRef}
          townRef={townRef}
          revealHiders={activePowers.some((p) => p.kind === 'reveal')}
          onPowerTaken={handlePowerTaken}
          onHiderBolt={handleHiderBolt}
          mode={mode}
          onRescue={handleRescue}
          participantsRef={participantsRef}
          participantsSnapshot={participants}
          phase={phase}
          winner={winner}
          timeOfDay={timeOfDay}
          rain={rain}
          stormRef={stormRef}
          humanIsSeeker={Boolean(humanIsSeeker)}
          humanCanMove={humanCanMove}
          humanIsOut={humanIsOut}
          watched={watched}
          disguise={disguise}
          skin={getSkin(progress.skin)}
          activeHidingSpot={activeHidingSpot}
          room={viewRoom}
          teleportRef={teleportRef}
          touchInputRef={touchInputRef}
          onBotTag={tagParticipant}
          onNearSpotChange={setNearSpot}
        />
      </Canvas>
      <Loader />
      {doorUses > 0 && <div key={doorUses} className="door-fade" aria-hidden="true" />}

      <div className="game-hud-top">
        <button type="button" className="hud-back-btn" onClick={onBack}>
          <ArrowLeft size={16} />
          Back to Menu
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            type="button"
            className="hud-back-btn"
            onClick={cycleTimeOfDay}
            aria-label="Change time of day"
          >
            {timeOfDay === 'day' ? (
              <Sun size={16} color="#facc15" />
            ) : timeOfDay === 'sunset' ? (
              <Sunset size={16} color="#fb923c" />
            ) : (
              <Moon size={16} color="#93c5fd" />
            )}
            <span style={{ textTransform: 'capitalize' }}>{timeOfDay}</span>
          </button>
          <button
            type="button"
            className="hud-back-btn"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          {(phase === 'HIDING' || phase === 'SEEKING') && (
            <button
              type="button"
              className="hud-back-btn"
              onClick={() => setPaused(true)}
              aria-label="Pause game"
            >
              <Pause size={16} />
            </button>
          )}
          <div className="hud-title-badge">
            Offline vs Bots (10 Players) • Ice-Pice Mode
          </div>
        </div>
      </div>

      {/* Role Setup Overlay */}
      {phase === 'SETUP' && (
        <div className="winner-backdrop">
          <div className="winner-card">
            <Users size={36} color="#22d3ee" />
            <h2 className="winner-title">Offline Mode</h2>
            <p className="winner-reason">
              {GAME_MODES[mode].intro} First one found is <strong>Ice #1</strong>, the next
              game&apos;s Seeker!
            </p>
            <div className="phase-hint">
              <Coins size={14} /> {progress.coins} coins • Best score {progress.bestScore}
            </div>
            <div
              role="group"
              aria-label="Game mode"
              style={{ display: 'flex', gap: 8, width: '100%', justifyContent: 'center' }}
            >
              {(Object.keys(GAME_MODES) as GameMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={mode === m}
                  className={`toggle-btn ${mode === m ? 'active' : ''}`}
                  onClick={() => updateProgress({ ...progress, mode: m })}
                >
                  {GAME_MODES[m].label}
                </button>
              ))}
            </div>
            <div
              role="group"
              aria-label="Difficulty"
              style={{ display: 'flex', gap: 8, width: '100%', justifyContent: 'center' }}
            >
              {(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  aria-pressed={difficulty === d}
                  className={`toggle-btn ${difficulty === d ? 'active' : ''}`}
                  onClick={() => updateProgress({ ...progress, difficulty: d })}
                >
                  {DIFFICULTIES[d].label}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 8, width: '100%', justifyContent: 'center' }}>
              <button
                type="button"
                className={`toggle-btn ${seekerCount === 1 ? 'active' : ''}`}
                onClick={() => setSeekerCount(1)}
              >
                1 Seeker
              </button>
              <button
                type="button"
                className={`toggle-btn ${seekerCount === 2 ? 'active' : ''}`}
                onClick={() => setSeekerCount(2)}
              >
                2 Seekers
              </button>
              <button
                type="button"
                aria-pressed={rain}
                className={`toggle-btn ${rain ? 'active' : ''}`}
                onClick={() => updateProgress({ ...progress, rain: !rain })}
              >
                <CloudRain size={14} /> Rain
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
              <button
                type="button"
                className="lobby-ready-btn"
                onClick={() => startRound('human')}
              >
                <Crosshair size={15} /> Play as Seeker (Count 1–50)
              </button>
              <button
                type="button"
                className="lobby-ready-btn"
                style={{ background: 'linear-gradient(135deg, #0284c7, #06b6d4)' }}
                onClick={() => startRound('bot')}
              >
                <Shield size={15} /> Play as Hider (Hide from Bot)
              </button>
              <button
                type="button"
                className="hud-back-btn"
                style={{ justifyContent: 'center' }}
                onClick={() => startRound('random')}
              >
                Random Role
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Eye-Close Counting Overlay for Human Seeker */}
      {phase === 'HIDING' && humanIsSeeker && (
        <div
          className="winner-backdrop"
          style={{
            background: 'rgba(4, 6, 15, 0.9)',
            backdropFilter: 'blur(22px)',
          }}
        >
          <div className="winner-card" style={{ borderColor: 'rgba(245, 158, 11, 0.6)' }}>
            <EyeOff size={42} color="#facc15" />
            <h2 className="winner-title">Counting at Home Base...</h2>
            <div
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '4.2rem',
                fontWeight: 700,
                color: '#fde047',
                lineHeight: 1,
              }}
            >
              {countProgress} / {COUNT_MAX}
            </div>
            <p className="winner-reason">
              {totalHiders} Bots are hiding across Small Town! Get ready to find them all.
            </p>
          </div>
        </div>
      )}

      {/* Active Match HUD */}
      {(phase === 'HIDING' || phase === 'SEEKING') && (
        <div className="match-banner">
          <div className="match-phase-row">
            <span className={`role-pill ${humanIsOut ? 'out' : human?.role || 'none'}`}>
              {humanIsOut ? (
                <>
                  <Eye size={13} />{' '}
                  {human && canBeFreed(human) ? 'FROZEN' : `ICE #${human?.iceNumber} (OUT)`}
                </>
              ) : humanIsSeeker ? (
                <>
                  <Crosshair size={13} /> {mode === 'infection' ? 'ZOMBIE' : 'SEEKER'}
                </>
              ) : (
                <>
                  <Shield size={13} /> HIDER
                </>
              )}
            </span>
            <span className="phase-pill">
              {phase}: {phase === 'HIDING' ? `Count ${countProgress}/${COUNT_MAX}` : `${timeLeft}s`}
            </span>
            <span className="hiders-pill">
              {remainingHiders} Left • {totalHiders - remainingHiders}/{totalHiders}{' '}
              {mode === 'infection' ? 'Infected' : 'Iced'}
            </span>
          </div>
          {activePowers.length > 0 && !humanIsOut && (
            <div className="match-phase-row">
              {activePowers.map(({ kind, seconds }) => (
                <span
                  key={kind}
                  className="power-pill"
                  style={{ borderColor: POWERS[kind].color, color: POWERS[kind].color }}
                >
                  {POWERS[kind].label} {seconds}s
                </span>
              ))}
            </div>
          )}
          {lightning !== null && !humanIsOut && (
            <div className="power-pill" style={{ borderColor: '#fde047', color: '#fde047' }}>
              {lightning === 'now'
                ? 'Lightning! Everyone outside shows on the map'
                : `Lightning in ${lightning}: ${humanIsSeeker ? 'watch the map' : 'trees will not hide you'}`}
            </div>
          )}
          {blendingIn && (
            <div className="power-pill" style={{ borderColor: '#4ade80', color: '#4ade80' }}>
              Blending in
            </div>
          )}
          {rescue ? (
            <div className="rescue-bar">
              {rescue.text}
              <progress value={rescue.percent} max={100} />
            </div>
          ) : (
            human &&
            canBeFreed(human) && <div className="phase-hint">Wait, a friend can free you!</div>
          )}
          {lastEvent && <div className="tag-toast">{lastEvent}</div>}
        </div>
      )}

      {(phase === 'HIDING' || phase === 'SEEKING') && (
        <MiniMap
          participantsRef={participantsRef}
          powersRef={powersRef}
          barksRef={barksRef}
          showHidingSpots={!humanIsSeeker}
          showSeekers={
            humanIsSeeker
              ? mode === 'infection' // the rest of the pack
              : humanIsOut || DIFFICULTIES[difficulty].showSeekersOnMap
          }
          showHiders={humanIsOut}
          isLit={lightning === 'now'}
          watchId={watched?.id ?? null}
        />
      )}

      {/* Proximity Heartbeat Screen-Edge Pulse */}
      {heartPulse > 0 && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 9,
            boxShadow: `inset 0 0 ${Math.round(90 * heartPulse)}px rgba(239, 68, 68, ${Math.min(0.65, heartPulse * 0.75)})`,
            transition: 'box-shadow 0.25s ease',
          }}
        />
      )}

      {phase === 'SEEKING' && watchedPlayer && watchable.length > 1 && (
        <div className="offline-bottom-hud watch-bar">
          <button type="button" aria-label="Previous player" {...press(() => watchNext(-1))}>
            <ChevronLeft size={22} />
          </button>
          <div aria-live="polite">
            <strong>{watchedPlayer.isHuman ? 'You (frozen)' : watchedPlayer.name}</strong>
            <span>
              {watchedPlayer.role === 'seeker' ? 'Seeker' : 'Hider'}
              {watched && watched.room !== null && `, in the ${ROOMS[watched.room].name}`} •{' '}
              {watchIndex + 1}/{watchable.length}
            </span>
          </div>
          <button type="button" aria-label="Next player" {...press(() => watchNext(1))}>
            <ChevronRight size={22} />
          </button>
        </div>
      )}

      {/* Stamina Bar + Quick Action Buttons */}
      {(phase === 'HIDING' || phase === 'SEEKING') && !humanIsOut && (
        <div
          className="offline-bottom-hud"
          style={{
            position: 'absolute',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 12,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
            maxWidth: '92vw',
          }}
        >
          {(activeHidingSpot || nearSpot) && (
            <button type="button" className="hide-spot-btn" {...press(toggleHidingSpot)}>
              {activeHidingSpot
                ? `Exit ${activeHidingSpot.label}`
                : nearSpot?.kind === 'well'
                ? `Enter ${nearSpot.label}`
                : nearSpot?.kind === 'house'
                ? `Open Door → ${nearSpot.label}`
                : nearSpot?.kind === 'exit'
                ? 'Go Outside'
                : nearSpot?.kind === 'furniture'
                ? `${humanIsSeeker ? 'Search' : 'Hide:'} ${nearSpot.label}`
                : nearSpot?.kind === 'maadi'
                ? `Go Up → ${nearSpot.label}`
                : `Climb ${nearSpot?.label}`}
            </button>
          )}
          {radarHint && <div className="tag-toast">{radarHint}</div>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            {!humanIsSeeker && (
              <>
                <button
                  type="button"
                  className="hud-back-btn"
                  style={{ fontSize: '0.76rem', padding: '6px 12px' }}
                  {...press(cycleDisguise)}
                >
                  <Sparkles size={14} color="#22d3ee" />
                  Prop: {disguise.toUpperCase()}{isMobile ? '' : ' (G)'}
                </button>
                <button
                  type="button"
                  className="hud-back-btn"
                  style={{ fontSize: '0.76rem', padding: '6px 12px' }}
                  disabled={phase !== 'SEEKING' || !whistleReady}
                  {...press(handleWhistle)}
                >
                  Whistle +50{isMobile ? '' : ' (Q)'} {bonusPoints > 0 ? `[${bonusPoints}]` : ''}
                </button>
              </>
            )}
            {humanIsSeeker && phase === 'SEEKING' && timeLeft <= radarLastSeconds && (
              <button
                type="button"
                className="hud-back-btn"
                style={{ fontSize: '0.76rem', padding: '6px 12px', borderColor: '#facc15', color: '#fef08a' }}
                {...press(handleRadarPing)}
              >
                <Radar size={14} />
                Radar Ping{isMobile ? '' : ' (R)'}
              </button>
            )}
          </div>
          <div
            aria-label="Stamina"
            style={{
              width: 180,
              height: 8,
              borderRadius: 9999,
              background: 'rgba(11, 15, 31, 0.75)',
              border: '1px solid rgba(148, 163, 184, 0.35)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${stamina}%`,
                height: '100%',
                background: stamina < 25 ? '#ef4444' : 'linear-gradient(90deg, #8b5cf6, #22d3ee)',
                transition: 'width 0.12s linear',
              }}
            />
          </div>
        </div>
      )}

      {canHumanTag && (
        <button
          type="button"
          className="tag-action-btn"
          onClick={handleHumanTag}
        >
          <Crosshair size={18} />
          ICE! Tag (E)
        </button>
      )}

      {!paused && (
        <MobileControls
          key={String(humanIsOut)} // forgets a finger still on the joystick when caught
          lookOnly={humanIsOut}
          touchInputRef={touchInputRef}
          canTag={canHumanTag}
          onTag={handleHumanTag}
        />
      )}

      {paused && (
        <div className="winner-backdrop">
          <div className="winner-card">
            <Pause size={36} color="#22d3ee" />
            <h2 className="winner-title">Paused</h2>
            <div className="winner-actions">
              <button type="button" className="lobby-ready-btn" onClick={() => setPaused(false)}>
                <Play size={15} /> Resume
              </button>
              <button type="button" className="lobby-leave-btn" onClick={onBack}>
                Quit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Finish / Ice Scoreboard Overlay */}
      {phase === 'FINISHED' && (
        <div className="winner-backdrop">
          <div className="winner-card" style={{ maxWidth: 420 }}>
            <Trophy size={38} color="#facc15" />
            <h2 className="winner-title">
              {winner === 'HIDERS' ? 'HIDERS WIN!' : mode === 'infection' ? 'ZOMBIES WIN!' : 'SEEKER WINS!'}
            </h2>
            <p className="winner-reason">{winReason}</p>
            {result && (
              <div className="phase-hint">
                Score <strong>{result.score}</strong> • +{result.coins} coins •{' '}
                {result.isBest ? 'NEW BEST!' : `Best ${progress.bestScore}`}
              </div>
            )}
            {iceOnePlayer && (
              <div className="phase-hint" style={{ borderColor: '#f59e0b', color: '#fde68a' }}>
                Next Game Seeker: <strong>{iceOnePlayer.name} ({mode === 'infection' ? 'caught first' : 'Ice #1'})</strong>
              </div>
            )}
            <div style={{ width: '100%', maxHeight: 160, overflowY: 'auto', textAlign: 'left', fontSize: '0.8rem' }}>
              {participants
                .filter((p) => p.iceNumber !== null)
                .sort((a, b) => (a.iceNumber ?? 99) - (b.iceNumber ?? 99))
                .map((p) => (
                  <div
                    key={p.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '4px 8px',
                      borderBottom: '1px solid rgba(148,163,184,0.12)',
                    }}
                  >
                    <span>{p.name}</span>
                    <strong style={{ color: p.iceNumber === 1 ? '#facc15' : '#67e8f9' }}>
                      {mode === 'infection' ? 'Zombie' : 'Ice'} #{p.iceNumber}
                    </strong>
                  </div>
                ))}
            </div>
            <div className="winner-actions">
              <button
                type="button"
                className="lobby-ready-btn"
                onClick={() => startRound(nextSeekerId ?? 'random')}
              >
                <RotateCcw size={15} /> Next Round
              </button>
              <button
                type="button"
                className="lobby-leave-btn"
                onClick={() => setPhase('SETUP')}
              >
                Change Role
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
