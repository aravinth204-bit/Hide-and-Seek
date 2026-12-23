import { useEffect, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { CharacterModel } from './CharacterModel';
import type { Pose } from './climb';
import type { Skin } from './skins';
import {
  TEST_OBSTACLES,
  type CharacterAnimState,
  type PlayerStateRef,
  type TouchInputState,
} from './types';
import {
  clampToBounds,
  resolveHorizontalCollisions,
  type ColliderBox,
} from './map/collision';

export interface Teleport {
  x: number;
  z: number;
  /** Also turn the player this way and the camera to its starting angle */
  yaw?: number;
}

interface PlayerControllerProps {
  playerStateRef: React.MutableRefObject<PlayerStateRef>;
  cameraYawRef: React.MutableRefObject<number>;
  colliders?: ColliderBox[];
  arenaLimit?: number;
  initialPosition?: [number, number, number];
  canMove?: boolean;
  /** Multiplies walk and run speed (power-up) */
  speedScaleRef?: React.MutableRefObject<number>;
  overridePosition?: [number, number, number] | null;
  /** While set, moves the player instead of the controls (climbing) */
  poseRef?: React.MutableRefObject<Pose | null>;
  /** What the player does when standing still, or held at `overridePosition` */
  restAnim?: CharacterAnimState;
  /** Set to move the player there at once (through a door); cleared when done */
  teleportRef?: React.MutableRefObject<Teleport | null>;
  skin?: Skin;
  isZombie?: boolean;
  /** Rendered instead of the character (prop disguise) */
  children?: ReactNode;
  touchInputRef?: React.MutableRefObject<TouchInputState>;
  onTransformUpdate?: (transform: {
    x: number;
    y: number;
    z: number;
    rotation: number;
    animState: CharacterAnimState;
  }) => void;
}

const DEFAULT_COLLIDERS: ColliderBox[] = TEST_OBSTACLES.map((obs) => ({
  id: obs.id,
  x: obs.position[0],
  z: obs.position[2],
  halfW: obs.size[0] / 2,
  halfD: obs.size[2] / 2,
  topY: obs.position[1] + obs.size[1] / 2,
}));

const WALK_SPEED = 4.6;
const RUN_SPEED = 8.4;
const ACCELERATION = 14;
const DECELERATION = 12;
const GRAVITY = 24;
const JUMP_VELOCITY = 9.2;
const PLAYER_RADIUS = 0.42;
const ARENA_LIMIT = 18;

export function PlayerController({
  playerStateRef,
  cameraYawRef,
  colliders = DEFAULT_COLLIDERS,
  arenaLimit = ARENA_LIMIT,
  initialPosition = [0, 0, 0],
  canMove = true,
  speedScaleRef,
  overridePosition = null,
  poseRef,
  restAnim = 'idle',
  teleportRef,
  skin,
  isZombie,
  children,
  touchInputRef,
  onTransformUpdate,
}: PlayerControllerProps) {
  const playerGroupRef = useRef<Group>(null);
  const animStateRef = useRef<CharacterAnimState>('idle');
  const lastSendTimeRef = useRef(0);

  const keysRef = useRef<Record<string, boolean>>({});
  const velocityRef = useRef({ x: 0, y: 0, z: 0 });
  const isGroundedRef = useRef(true);
  const yawRef = useRef(0);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      keysRef.current[event.code] = true;
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      keysRef.current[event.code] = false;
    };

    const handleBlur = () => {
      keysRef.current = {};
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, []);

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05);
    const group = playerGroupRef.current;
    if (!group) return;

    if (teleportRef?.current) {
      const { x, z, yaw } = teleportRef.current;
      teleportRef.current = null;
      group.position.set(x, 0, z);
      velocityRef.current = { x: 0, y: 0, z: 0 };
      if (yaw !== undefined) {
        yawRef.current = yaw;
        group.rotation.y = yaw;
        cameraYawRef.current = 0;
      }
    }

    // Locked inside a hiding spot, or on the way up or down a tree
    const pose = poseRef?.current;
    if (pose || overridePosition) {
      const [ox, oy, oz] = pose ? [pose.x, pose.y, pose.z] : overridePosition!;
      if (pose) {
        yawRef.current = pose.rotation;
        group.rotation.y = pose.rotation;
      }
      group.position.set(ox, oy, oz);
      velocityRef.current.x = 0;
      velocityRef.current.y = 0;
      velocityRef.current.z = 0;
      isGroundedRef.current = true;
      animStateRef.current = pose ? pose.animState : restAnim;
      playerStateRef.current.position.x = ox;
      playerStateRef.current.position.y = oy;
      playerStateRef.current.position.z = oz;
      playerStateRef.current.yaw = yawRef.current;
      playerStateRef.current.animState = animStateRef.current;
      return;
    }

    const keys = keysRef.current;
    const touch = touchInputRef?.current;
    const keyForward = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const keyRight = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    const forward = canMove ? keyForward + (touch?.moveY ?? 0) : 0;
    const right = canMove ? keyRight + (touch?.moveX ?? 0) : 0;
    const isSprinting =
      canMove && (Boolean(keys.ShiftLeft || keys.ShiftRight) || Boolean(touch?.sprint));
    const wantsJump = canMove && (Boolean(keys.Space) || Boolean(touch?.jump));

    // Camera-relative movement vectors
    const camYaw = cameraYawRef.current;
    const forwardX = -Math.sin(camYaw);
    const forwardZ = -Math.cos(camYaw);
    const rightX = Math.cos(camYaw);
    const rightZ = -Math.sin(camYaw);

    let inputX = forwardX * forward + rightX * right;
    let inputZ = forwardZ * forward + rightZ * right;
    const inputLen = Math.hypot(inputX, inputZ);
    const hasInput = inputLen > 0.001;

    if (hasInput) {
      inputX /= inputLen;
      inputZ /= inputLen;
    }

    const targetSpeed = hasInput
      ? (isSprinting ? RUN_SPEED : WALK_SPEED) * (speedScaleRef?.current ?? 1)
      : 0;
    const targetVx = inputX * targetSpeed;
    const targetVz = inputZ * targetSpeed;

    const accelRate = hasInput ? ACCELERATION : DECELERATION;
    const smooth = 1 - Math.exp(-dt * accelRate);
    velocityRef.current.x += (targetVx - velocityRef.current.x) * smooth;
    velocityRef.current.z += (targetVz - velocityRef.current.z) * smooth;

    // Jump & gravity
    if (wantsJump && isGroundedRef.current) {
      velocityRef.current.y = JUMP_VELOCITY;
      isGroundedRef.current = false;
    }

    velocityRef.current.y -= GRAVITY * dt;

    // Integrate next position
    let nextX = group.position.x + velocityRef.current.x * dt;
    let nextZ = group.position.z + velocityRef.current.z * dt;
    let nextY = group.position.y + velocityRef.current.y * dt;

    // Clamp to arena bounds
    const clamped = clampToBounds(nextX, nextZ, arenaLimit);
    nextX = clamped.x;
    nextZ = clamped.z;

    // Horizontal AABB collision resolution
    const resolved = resolveHorizontalCollisions(
      nextX,
      nextY,
      nextZ,
      PLAYER_RADIUS,
      colliders
    );
    nextX = resolved.x;
    nextZ = resolved.z;
    if (resolved.hitX) velocityRef.current.x = 0;
    if (resolved.hitZ) velocityRef.current.z = 0;

    // Ground collision
    if (nextY <= 0) {
      nextY = 0;
      velocityRef.current.y = 0;
      isGroundedRef.current = true;
    }

    group.position.set(nextX, nextY, nextZ);

    // Smoothly rotate character to face movement direction
    const horizSpeed = Math.hypot(velocityRef.current.x, velocityRef.current.z);
    if (horizSpeed > 0.25) {
      const targetYaw = Math.atan2(velocityRef.current.x, velocityRef.current.z);
      let diff = targetYaw - yawRef.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      yawRef.current += diff * Math.min(1, dt * 12);
    }
    group.rotation.y = yawRef.current;

    // Animation state
    if (!isGroundedRef.current) {
      animStateRef.current = 'jump';
    } else if (horizSpeed > WALK_SPEED + 1.1) {
      animStateRef.current = 'run';
    } else if (horizSpeed > 0.35) {
      animStateRef.current = 'walk';
    } else {
      animStateRef.current = restAnim;
    }

    // Sync ref for camera
    playerStateRef.current.position.x = nextX;
    playerStateRef.current.position.y = nextY;
    playerStateRef.current.position.z = nextZ;
    playerStateRef.current.yaw = yawRef.current;
    playerStateRef.current.isGrounded = isGroundedRef.current;
    playerStateRef.current.animState = animStateRef.current;

    // Throttled network transform sync (~20 Hz)
    if (onTransformUpdate) {
      const now = performance.now();
      if (now - lastSendTimeRef.current >= 50) {
        lastSendTimeRef.current = now;
        onTransformUpdate({
          x: nextX,
          y: nextY,
          z: nextZ,
          rotation: yawRef.current,
          animState: animStateRef.current,
        });
      }
    }
  });

  return (
    <group ref={playerGroupRef} position={initialPosition}>
      {children ?? (
        <CharacterModel animStateRef={animStateRef} skin={skin} isZombie={isZombie} />
      )}
    </group>
  );
}
