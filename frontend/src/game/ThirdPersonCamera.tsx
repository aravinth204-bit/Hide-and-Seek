import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { firstHit, SIGHT_BLOCKERS } from './map/navigation';
import type { PlayerStateRef, TouchInputState } from './types';

interface ThirdPersonCameraProps {
  playerStateRef: React.MutableRefObject<PlayerStateRef>;
  cameraYawRef: React.MutableRefObject<number>;
  spectatePosition?: { x: number; y: number; z: number } | null;
  touchInputRef?: React.MutableRefObject<TouchInputState>;
}

const CAMERA_DISTANCE = 5.5;
const MIN_PITCH = 0.08;
const MAX_PITCH = 1.15;
const MIN_CAMERA_Y = 0.45;
const LOOK_HEIGHT = 1.35;

export function ThirdPersonCamera({
  playerStateRef,
  cameraYawRef,
  spectatePosition = null,
  touchInputRef,
}: ThirdPersonCameraProps) {
  const { camera, gl } = useThree();
  const pitchRef = useRef(0.38);
  const isDraggingRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });
  const currentPosRef = useRef(new Vector3(0, 3.2, 6));
  const currentLookRef = useRef(new Vector3(0, LOOK_HEIGHT, 0));

  useEffect(() => {
    const domElement = gl.domElement;

    const handleMouseDown = (event: MouseEvent) => {
      if (event.button === 0 || event.button === 2) {
        isDraggingRef.current = true;
        lastMouseRef.current = { x: event.clientX, y: event.clientY };
      }
    };

    const handleMouseUp = () => {
      isDraggingRef.current = false;
    };

    const handleMouseMove = (event: MouseEvent) => {
      const sensitivity = 0.005;

      if (document.pointerLockElement === domElement) {
        cameraYawRef.current -= event.movementX * sensitivity;
        pitchRef.current = Math.max(
          MIN_PITCH,
          Math.min(MAX_PITCH, pitchRef.current + event.movementY * sensitivity)
        );
        return;
      }

      if (!isDraggingRef.current) return;

      const dx = event.clientX - lastMouseRef.current.x;
      const dy = event.clientY - lastMouseRef.current.y;
      lastMouseRef.current = { x: event.clientX, y: event.clientY };

      cameraYawRef.current -= dx * sensitivity;
      pitchRef.current = Math.max(
        MIN_PITCH,
        Math.min(MAX_PITCH, pitchRef.current + dy * sensitivity)
      );
    };

    const handleContextMenu = (event: MouseEvent) => {
      event.preventDefault();
    };

    domElement.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('mousemove', handleMouseMove);
    domElement.addEventListener('contextmenu', handleContextMenu);

    return () => {
      domElement.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('mousemove', handleMouseMove);
      domElement.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [gl, cameraYawRef]);

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05);

    // Consume accumulated touch camera rotation deltas
    if (touchInputRef) {
      const t = touchInputRef.current;
      if (t.lookDeltaX !== 0 || t.lookDeltaY !== 0) {
        const touchSensitivity = 0.0065;
        cameraYawRef.current -= t.lookDeltaX * touchSensitivity;
        pitchRef.current = Math.max(
          MIN_PITCH,
          Math.min(MAX_PITCH, pitchRef.current + t.lookDeltaY * touchSensitivity)
        );
        t.lookDeltaX = 0;
        t.lookDeltaY = 0;
      }
    }

    const position = spectatePosition ?? playerStateRef.current.position;
    const yaw = cameraYawRef.current;
    const pitch = pitchRef.current;

    const horizontalDist = CAMERA_DISTANCE * Math.cos(pitch);
    const verticalOffset = CAMERA_DISTANCE * Math.sin(pitch);

    const desiredX = position.x + Math.sin(yaw) * horizontalDist;
    const desiredY = Math.max(MIN_CAMERA_Y, position.y + LOOK_HEIGHT + verticalOffset);
    const desiredZ = position.z + Math.cos(yaw) * horizontalDist;

    const smooth = 1 - Math.exp(-dt * 10);
    currentPosRef.current.x += (desiredX - currentPosRef.current.x) * smooth;
    currentPosRef.current.y += (desiredY - currentPosRef.current.y) * smooth;
    currentPosRef.current.z += (desiredZ - currentPosRef.current.z) * smooth;

    if (currentPosRef.current.y < MIN_CAMERA_Y) {
      currentPosRef.current.y = MIN_CAMERA_Y;
    }

    // Aim catches up faster than the body, so a sprinting player stays on narrow screens
    const aim = 1 - Math.exp(-dt * 25);
    currentLookRef.current.x += (position.x - currentLookRef.current.x) * aim;
    currentLookRef.current.y += (position.y + LOOK_HEIGHT - currentLookRef.current.y) * aim;
    currentLookRef.current.z += (position.z - currentLookRef.current.z) * aim;

    // Pull the camera in front of any wall between it and the player
    const clear = firstHit(currentLookRef.current, currentPosRef.current, SIGHT_BLOCKERS, 0.3);
    camera.position.lerpVectors(
      currentLookRef.current,
      currentPosRef.current,
      Math.max(clear, 0.15)
    );
    camera.lookAt(currentLookRef.current);
  });

  return null;
}
