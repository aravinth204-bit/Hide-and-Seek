import { useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, Sky } from '@react-three/drei';
import {
  ArrowLeft,
  Crosshair,
  Eye,
  EyeOff,
  Moon,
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
  setSoundMuted,
} from '../audio/soundEffects';
import { SmallTownMap } from '../map/SmallTownMap';
import {
  PLAYER_ARENA_LIMIT,
  SMALL_TOWN_COLLIDERS,
} from '../map/smallTownData';
import {
  INTERACTIVE_HIDING_SPOTS,
  type InteractiveHidingSpot,
} from '../map/hidingSpots';
import { clampToBounds, resolveHorizontalCollisions } from '../map/collision';
import { PlayerController } from '../PlayerController';
import { ThirdPersonCamera } from '../ThirdPersonCamera';
import { CharacterModel } from '../CharacterModel';
import {
  DEFAULT_CUSTOMIZATION,
  type CharacterCustomization,
} from '../characterCustomization';
import { MobileControls } from '../../components/MobileControls';
import type { CharacterAnimState, PlayerStateRef, TouchInputState } from '../types';
import {
  BOT_NAMES,
  COUNT_MAX,
  HIDING_DURATION_SECONDS,
  HIDING_SPOTS,
  PATROL_WAYPOINTS,
  SEEKING_DURATION_SECONDS,
  TAG_DISTANCE,
  type OfflineParticipant,
  type OfflinePhase,
  type OfflineRole,
} from './offlineTypes';
import '../../styles/game.css';

interface OfflineBotMeshProps {
  participantRef: React.MutableRefObject<OfflineParticipant[]>;
  index: number;
  label: string;
  isSeeker: boolean;
}

function OfflineBotMesh({
  participantRef,
  index,
  label,
  isSeeker,
}: OfflineBotMeshProps) {
  const groupRef = useRef<import('three').Group>(null);
  const animStateRef = useRef<CharacterAnimState>('idle');

  useFrame(() => {
    const p = participantRef.current[index];
    const g = groupRef.current;
    if (!p || !g) return;

    g.visible = !p.isOut;
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = p.rotation;
    animStateRef.current = p.animState;
  });

  return (
    <group ref={groupRef}>
      <CharacterModel animStateRef={animStateRef} />
      <Html
        position={[0, 2.25, 0]}
        center
        distanceFactor={12}
        style={{ pointerEvents: 'none' }}
      >
        <div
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
          {isSeeker ? `SEEKER • ${label}` : label}
        </div>
      </Html>
    </group>
  );
}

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

interface OfflineSceneProps {
  participantsRef: React.MutableRefObject<OfflineParticipant[]>;
  participantsSnapshot: OfflineParticipant[];
  phase: OfflinePhase;
  timeOfDay: TimeOfDay;
  humanIsSeeker: boolean;
  humanCanMove: boolean;
  humanIsOut: boolean;
  disguise: DisguiseKind;
  customization: CharacterCustomization;
  activeHidingSpot: InteractiveHidingSpot | null;
  touchInputRef: React.MutableRefObject<TouchInputState>;
  onBotTag: (seekerId: string, targetId: string) => void;
  onNearSpotChange: (spot: InteractiveHidingSpot | null) => void;
}

function OfflineScene({
  participantsRef,
  participantsSnapshot,
  phase,
  timeOfDay,
  humanIsSeeker,
  humanCanMove,
  humanIsOut,
  disguise,
  customization,
  activeHidingSpot,
  touchInputRef,
  onBotTag,
  onNearSpotChange,
}: OfflineSceneProps) {
  const lighting = LIGHTING_PRESETS[timeOfDay];
  const flashlightRef = useRef<import('three').PointLight>(null);
  const playerStateRef = useRef<PlayerStateRef>({
    position: { x: 0, y: 0, z: 0 },
    yaw: 0,
    isGrounded: true,
    animState: 'idle',
  });
  const cameraYawRef = useRef(0);
  const patrolIndexRef = useRef(0);
  const tagCooldownRef = useRef(0);
  const lastNearSpotIdRef = useRef<string | null>(null);

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05);
    const list = participantsRef.current;

    // Sync human position into participants array for bot AI
    const human = list.find((p) => p.isHuman);
    if (human) {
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

      // Detect nearest climbable tree or kenaru (well)
      if (!humanIsOut && human.role === 'hider') {
        let near: InteractiveHidingSpot | null = null;
        for (const spot of INTERACTIVE_HIDING_SPOTS) {
          const d = Math.hypot(human.x - spot.interactX, human.z - spot.interactZ);
          if (d <= spot.interactRadius) {
            near = spot;
            break;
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

    if (tagCooldownRef.current > 0) {
      tagCooldownRef.current -= dt;
    }

    for (let i = 0; i < list.length; i++) {
      const bot = list[i];
      if (bot.isHuman || bot.isOut) continue;

      let targetX = bot.x;
      let targetZ = bot.z;
      let moveSpeed = 0;

      if (bot.role === 'hider') {
        if (phase === 'HIDING') {
          const spot = HIDING_SPOTS[bot.targetSpotIndex % HIDING_SPOTS.length];
          targetX = spot[0];
          const targetY = spot[1];
          targetZ = spot[2];
          const distToSpot = Math.hypot(targetX - bot.x, targetZ - bot.z);
          if (distToSpot < 2.2) {
            // Tuck cleanly into the hiding spot (up in tree / inside kenaru / behind cover)
            bot.x = targetX;
            bot.y = targetY;
            bot.z = targetZ;
            bot.animState = 'idle';
            continue;
          }
          moveSpeed = 6.8;
        } else {
          // Stay quietly hidden (gentle idle)
          bot.animState = 'idle';
          continue;
        }
      } else if (bot.role === 'seeker') {
        if (phase === 'HIDING') {
          // Locked at Home Base counting
          bot.x = 0;
          bot.z = 0;
          bot.animState = 'idle';
          continue;
        } else if (phase === 'SEEKING') {
          // Look for closest alive hider within vision range (18 units)
          let closestHider: OfflineParticipant | null = null;
          let closestDist = Infinity;
          for (let j = 0; j < list.length; j++) {
            const c = list[j];
            if (c.isOut || c.role !== 'hider') continue;
            const d = Math.hypot(c.x - bot.x, c.z - bot.z);
            if (d < closestDist) {
              closestDist = d;
              closestHider = c;
            }
          }

          const visionRange =
            closestHider && closestHider.isHuman && activeHidingSpot ? 4.5 : 18;
          if (closestHider && closestDist < visionRange) {
            targetX = closestHider.x;
            targetZ = closestHider.z;
            moveSpeed = 6.1;

            if (closestDist <= TAG_DISTANCE && tagCooldownRef.current <= 0) {
              tagCooldownRef.current = 0.8;
              onBotTag(bot.id, closestHider.id);
            }
          } else {
            const wp = PATROL_WAYPOINTS[patrolIndexRef.current % PATROL_WAYPOINTS.length];
            targetX = wp[0];
            targetZ = wp[1];
            moveSpeed = 5.6;
            if (Math.hypot(targetX - bot.x, targetZ - bot.z) < 2.2) {
              patrolIndexRef.current = (patrolIndexRef.current + 1) % PATROL_WAYPOINTS.length;
            }
          }
        }
      }

      const dx = targetX - bot.x;
      const dz = targetZ - bot.z;
      const dist = Math.hypot(dx, dz);

      if (moveSpeed > 0 && dist > 0.6) {
        const step = Math.min(dist, moveSpeed * dt);
        let nx = bot.x + (dx / dist) * step;
        let nz = bot.z + (dz / dist) * step;

        const clamped = clampToBounds(nx, nz, PLAYER_ARENA_LIMIT);
        const resolved = resolveHorizontalCollisions(
          clamped.x,
          bot.y,
          clamped.z,
          0.42,
          SMALL_TOWN_COLLIDERS
        );
        bot.x = resolved.x;
        bot.z = resolved.z;
        bot.rotation = Math.atan2(dx, dz);
        bot.animState = moveSpeed > 5.8 ? 'run' : 'walk';
      } else {
        bot.animState = 'idle';
      }
    }
  });

  // Spectate first alive participant if human is out
  const spectateTarget = humanIsOut
    ? participantsSnapshot.find((p) => !p.isOut && !p.isHuman) ?? null
    : null;

  return (
    <>
      <color attach="background" args={[lighting.bg]} />
      <fog attach="fog" args={[lighting.fog, timeOfDay === 'night' ? 18 : 45, timeOfDay === 'night' ? 58 : 115]} />
      {timeOfDay !== 'night' && (
        <Sky sunPosition={lighting.sunPos} turbidity={timeOfDay === 'sunset' ? 8 : 4} rayleigh={timeOfDay === 'sunset' ? 2.2 : 0.8} />
      )}

      <ambientLight intensity={lighting.ambient} />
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

      {/* Home Base marker ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[2.2, 2.7, 32]} />
        <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.45} />
      </mesh>

      <SmallTownMap />

      {participantsSnapshot.map((p, idx) =>
        p.isHuman ? null : (
          <OfflineBotMesh
            key={p.id}
            participantRef={participantsRef}
            index={idx}
            label={p.name}
            isSeeker={p.role === 'seeker'}
          />
        )
      )}

      {!humanIsOut && (
        <>
          <PlayerController
            playerStateRef={playerStateRef}
            cameraYawRef={cameraYawRef}
            colliders={SMALL_TOWN_COLLIDERS}
            arenaLimit={PLAYER_ARENA_LIMIT}
            canMove={humanCanMove}
            overridePosition={activeHidingSpot ? activeHidingSpot.hidePos : null}
            customization={customization}
            touchInputRef={touchInputRef}
          />
          {disguise !== 'human' && (
            <group
              position={[
                playerStateRef.current.position.x,
                playerStateRef.current.position.y,
                playerStateRef.current.position.z,
              ]}
            >
              <DisguiseMesh kind={disguise} />
            </group>
          )}
        </>
      )}

      <ThirdPersonCamera
        playerStateRef={playerStateRef}
        cameraYawRef={cameraYawRef}
        spectatePosition={
          spectateTarget
            ? { x: spectateTarget.x, y: spectateTarget.y, z: spectateTarget.z }
            : null
        }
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
  const [iceCount, setIceCount] = useState(0);
  const [winner, setWinner] = useState<'SEEKER' | 'HIDERS' | ''>('');
  const [winReason, setWinReason] = useState('');
  const [lastEvent, setLastEvent] = useState('');
  const [nextSeekerId, setNextSeekerId] = useState<string | null>(null);
  const [nearSpot, setNearSpot] = useState<InteractiveHidingSpot | null>(null);
  const [activeHidingSpot, setActiveHidingSpot] = useState<InteractiveHidingSpot | null>(null);
  const [muted, setMuted] = useState(false);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('day');
  const [seekerCount, setSeekerCount] = useState<1 | 2>(1);
  const [disguise, setDisguise] = useState<DisguiseKind>('human');
  const [stamina, setStamina] = useState(100);
  const [heartPulse, setHeartPulse] = useState(0);
  const [bonusPoints, setBonusPoints] = useState(0);
  const [radarHint, setRadarHint] = useState('');
  const [customization] = useState<CharacterCustomization>(DEFAULT_CUSTOMIZATION);
  const isMobile =
    typeof window !== 'undefined' &&
    (window.innerWidth <= 900 || window.matchMedia('(pointer: coarse)').matches);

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
  const touchInputRef = useRef<TouchInputState>({
    moveX: 0,
    moveY: 0,
    sprint: false,
    jump: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
  });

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
      const angle = (idx / allIds.length) * Math.PI * 2;
      const radius = role === 'seeker' ? 0 : 5.5;
      return {
        id,
        name: isHuman ? 'You' : BOT_NAMES[idx - 1],
        isHuman,
        role,
        x: Math.cos(angle) * radius,
        y: 0,
        z: Math.sin(angle) * radius,
        rotation: 0,
        animState: 'idle',
        isOut: false,
        iceNumber: null,
        targetSpotIndex: usedSpots[idx % usedSpots.length],
      };
    });

    participantsRef.current = roster;
    iceCountRef.current = 0;
    setParticipants([...roster]);
    setIceCount(0);
    setWinner('');
    setWinReason('');
    setLastEvent('');
    setNextSeekerId(null);
    setNearSpot(null);
    setActiveHidingSpot(null);
    setDisguise('human');
    setStamina(100);
    setHeartPulse(0);
    setBonusPoints(0);
    setRadarHint('');
    setTimeLeft(HIDING_DURATION_SECONDS);
    setPhase('HIDING');
  }, [seekerCount]);

  const tagParticipant = useCallback(
    (seekerId: string, targetId: string) => {
      const list = participantsRef.current;
      const seeker = list.find((p) => p.id === seekerId);
      const target = list.find((p) => p.id === targetId);
      if (!seeker || !target || target.isOut || target.role !== 'hider') return;

      const nextIce = iceCountRef.current + 1;
      iceCountRef.current = nextIce;
      target.isOut = true;
      target.iceNumber = nextIce;

      setIceCount(nextIce);
      setParticipants([...list]);

      if (nextIce === 1) {
        setNextSeekerId(target.id);
      }

      playIceTag();
      flashEvent(`ICE #${nextIce}! ${seeker.name} found ${target.name}!`);

      const remaining = list.filter((p) => p.role === 'hider' && !p.isOut).length;
      if (remaining === 0) {
        playVictory();
        setWinner('SEEKER');
        setWinReason(`${seeker.name} found all 9 hiders!`);
        setPhase('FINISHED');
      }
    },
    [flashEvent]
  );

  // Human Seeker tag action
  const handleHumanTag = useCallback(() => {
    if (phase !== 'SEEKING') return;
    const list = participantsRef.current;
    const me = list.find((p) => p.isHuman);
    if (!me || me.role !== 'seeker' || me.isOut) return;

    let closest: OfflineParticipant | null = null;
    let bestDist = TAG_DISTANCE + 0.01;
    for (const p of list) {
      if (p.isHuman || p.isOut || p.role !== 'hider') continue;
      const d = Math.hypot(p.x - me.x, p.z - me.z);
      if (d <= TAG_DISTANCE && d < bestDist) {
        bestDist = d;
        closest = p;
      }
    }

    if (closest) {
      tagParticipant(me.id, closest.id);
    } else {
      flashEvent('No hider within range! Get closer.');
    }
  }, [phase, tagParticipant, flashEvent]);

  const toggleHidingSpot = useCallback(() => {
    if (activeHidingSpot) {
      setActiveHidingSpot(null);
      playHideToggle();
      flashEvent(`Exited ${activeHidingSpot.label}`);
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
  }, [activeHidingSpot, nearSpot, flashEvent]);

  const cycleDisguise = useCallback(() => {
    setDisguise((cur) => {
      const next = DISGUISE_ORDER[(DISGUISE_ORDER.indexOf(cur) + 1) % DISGUISE_ORDER.length];
      playHideToggle();
      flashEvent(next === 'human' ? 'Disguise OFF (Human)' : `Disguised as ${next.toUpperCase()}!`);
      return next;
    });
  }, [flashEvent]);

  const handleWhistle = useCallback(() => {
    playWhistle();
    setBonusPoints((pts) => pts + 50);
    flashEvent('Whistle Taunt! +50 Bonus Points');
  }, [flashEvent]);

  const handleRadarPing = useCallback(() => {
    const list = participantsRef.current;
    const me = list.find((p) => p.isHuman);
    if (!me || me.role !== 'seeker') return;
    let closest: OfflineParticipant | null = null;
    let bestDist = Infinity;
    for (const p of list) {
      if (p.isOut || p.role !== 'hider') continue;
      const d = Math.hypot(p.x - me.x, p.z - me.z);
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
    const zone =
      closest.x < 0
        ? closest.z < 0
          ? 'Residential (NW)'
          : 'Warehouse (SW)'
        : closest.z < 0
        ? 'Park (NE)'
        : 'Market (SE)';
    setRadarHint(`Nearest Hider: ~${Math.round(bestDist)}m in ${zone}`);
    window.setTimeout(() => setRadarHint(''), 4000);
  }, []);

  // Keyboard shortcuts: 'E' tag, 'F' climb/well, 'G' prop disguise, 'Q' whistle, 'R' radar
  useEffect(() => {
    if (phase !== 'HIDING' && phase !== 'SEEKING') return;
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
  }, [phase, handleHumanTag, toggleHidingSpot, cycleDisguise, handleWhistle, handleRadarPing]);

  // Countdown timer loop
  useEffect(() => {
    if (phase !== 'HIDING' && phase !== 'SEEKING') return;
    const interval = window.setInterval(() => {
      if (phase === 'HIDING') {
        playTick();
      }
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (phase === 'HIDING') {
            setPhase('SEEKING');
            return SEEKING_DURATION_SECONDS;
          }
          const aliveHiders = participantsRef.current.filter(
            (p) => p.role === 'hider' && !p.isOut
          ).length;
          playVictory();
          setWinner('HIDERS');
          setWinReason(`${aliveHiders} hider(s) survived!`);
          setPhase('FINISHED');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase]);

  // Proximity heartbeat & screen-edge pulse for human Hider
  useEffect(() => {
    if (phase !== 'SEEKING') {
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
        minDist = Math.min(minDist, Math.hypot(s.x - human.x, s.z - human.z));
      }
      if (minDist < 14) {
        const strength = 1 - minDist / 14;
        setHeartPulse(strength);
        playHeartbeat(strength);
      } else {
        setHeartPulse(0);
      }
    }, 750);
    return () => window.clearInterval(hb);
  }, [phase]);

  // Stamina drain while sprinting & recovery when resting
  useEffect(() => {
    if (phase !== 'HIDING' && phase !== 'SEEKING') return;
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
  }, [phase]);

  const human = participants.find((p) => p.isHuman);
  const humanIsSeeker = human?.role === 'seeker';
  const humanIsOut = Boolean(human?.isOut);
  const humanCanMove =
    phase === 'SEEKING'
      ? !humanIsOut
      : phase === 'HIDING'
      ? !humanIsSeeker
      : false;

  const canHumanTag = phase === 'SEEKING' && humanIsSeeker && !humanIsOut;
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
        shadows={!isMobile}
        camera={{ position: [0, 3.2, 6], fov: 50 }}
        dpr={isMobile ? [1, 1] : [1, 1.5]}
        gl={{ antialias: !isMobile, powerPreference: 'high-performance' }}
      >
        <OfflineScene
          participantsRef={participantsRef}
          participantsSnapshot={participants}
          phase={phase}
          timeOfDay={timeOfDay}
          humanIsSeeker={Boolean(humanIsSeeker)}
          humanCanMove={humanCanMove}
          humanIsOut={humanIsOut}
          disguise={disguise}
          customization={customization}
          activeHidingSpot={activeHidingSpot}
          touchInputRef={touchInputRef}
          onBotTag={tagParticipant}
          onNearSpotChange={setNearSpot}
        />
      </Canvas>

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
              10 Players (You + 9 Bots). First player found is{' '}
              <strong>Ice #1</strong> and becomes the next game&apos;s Seeker!
            </p>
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
              9 Bots are hiding across Small Town! Get ready to find Ice #1 → #9.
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
                  <Eye size={13} /> ICE #{human?.iceNumber} (OUT)
                </>
              ) : humanIsSeeker ? (
                <>
                  <Crosshair size={13} /> SEEKER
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
              {remainingHiders} Left • {iceCount}/9 Iced
            </span>
          </div>
          {lastEvent && <div className="tag-toast">{lastEvent}</div>}
        </div>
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

      {/* Stamina Bar + Quick Action Buttons */}
      {(phase === 'HIDING' || phase === 'SEEKING') && !humanIsOut && (
        <div
          className="offline-bottom-hud"
          style={{
            position: 'absolute',
            left: '50%',
            bottom: 'calc(112px + env(safe-area-inset-bottom, 0px))',
            transform: 'translateX(-50%)',
            zIndex: 12,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 6,
            maxWidth: '92vw',
          }}
        >
          {radarHint && <div className="tag-toast">{radarHint}</div>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            {!humanIsSeeker && (
              <>
                <button
                  type="button"
                  className="hud-back-btn"
                  style={{ fontSize: '0.76rem', padding: '6px 12px' }}
                  onClick={cycleDisguise}
                >
                  <Sparkles size={14} color="#22d3ee" />
                  Prop: {disguise.toUpperCase()} (G)
                </button>
                <button
                  type="button"
                  className="hud-back-btn"
                  style={{ fontSize: '0.76rem', padding: '6px 12px' }}
                  onClick={handleWhistle}
                >
                  Whistle +50 (Q) {bonusPoints > 0 ? `[${bonusPoints}]` : ''}
                </button>
              </>
            )}
            {humanIsSeeker && phase === 'SEEKING' && timeLeft <= 60 && (
              <button
                type="button"
                className="hud-back-btn"
                style={{ fontSize: '0.76rem', padding: '6px 12px', borderColor: '#facc15', color: '#fef08a' }}
                onClick={handleRadarPing}
              >
                <Radar size={14} />
                Radar Ping (R)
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

      {/* Interactive Tree Climbing / Kenaru (Well) / House / Maadi Prompt */}
      {!humanIsOut && !humanIsSeeker && (phase === 'HIDING' || phase === 'SEEKING') && (activeHidingSpot || nearSpot) && (
        <button
          type="button"
          className="spectator-bar"
          onTouchStart={(e) => {
            e.stopPropagation();
            toggleHidingSpot();
          }}
          onClick={toggleHidingSpot}
          style={{
            cursor: 'pointer',
            bottom: 'calc(176px + env(safe-area-inset-bottom, 0px))',
            borderColor: 'rgba(34, 211, 238, 0.85)',
            background: 'rgba(8, 47, 73, 0.92)',
            color: '#67e8f9',
            fontWeight: 700,
            padding: '12px 18px',
            fontSize: '0.88rem',
            boxShadow: '0 8px 24px rgba(6, 182, 212, 0.35)',
          }}
        >
          {activeHidingSpot
            ? `Exit ${activeHidingSpot.label}`
            : nearSpot?.kind === 'well'
            ? `Enter ${nearSpot.label}`
            : nearSpot?.kind === 'house'
            ? `Open Door → ${nearSpot.label}`
            : nearSpot?.kind === 'maadi'
            ? `Go Up → ${nearSpot.label}`
            : `Climb ${nearSpot?.label}`}
        </button>
      )}

      <MobileControls
        touchInputRef={touchInputRef}
        canTag={canHumanTag}
        onTag={handleHumanTag}
      />

      {/* Finish / Ice Scoreboard Overlay */}
      {phase === 'FINISHED' && (
        <div className="winner-backdrop">
          <div className="winner-card" style={{ maxWidth: 420 }}>
            <Trophy size={38} color="#facc15" />
            <h2 className="winner-title">
              {winner === 'SEEKER' ? 'SEEKER WINS!' : 'HIDERS WIN!'}
            </h2>
            <p className="winner-reason">{winReason}</p>
            {iceOnePlayer && (
              <div className="phase-hint" style={{ borderColor: '#f59e0b', color: '#fde68a' }}>
                Next Game Seeker: <strong>{iceOnePlayer.name} (Ice #1)</strong>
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
                      Ice #{p.iceNumber}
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
