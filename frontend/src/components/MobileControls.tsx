import { useReducer, useRef, useState } from 'react';
import { ArrowUp, Crosshair, Zap } from 'lucide-react';
import type { TouchInputState } from '../game/types';
import { press } from './press';

interface MobileControlsProps {
  touchInputRef: React.MutableRefObject<TouchInputState>;
  canTag: boolean;
  /** Only turning the camera, no joystick or buttons (watching others play) */
  lookOnly?: boolean;
  onTag: () => void;
}

const MAX_KNOB_OFFSET = 38;

export function MobileControls({
  touchInputRef,
  canTag,
  lookOnly = false,
  onTag,
}: MobileControlsProps) {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  // The ref is the single source of truth: the game also clears it when stamina runs out
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const sprinting = touchInputRef.current.sprint;

  const joystickOriginRef = useRef<{ x: number; y: number } | null>(null);
  const joystickTouchIdRef = useRef<number | null>(null);

  const lookLastRef = useRef<{ x: number; y: number } | null>(null);
  const lookTouchIdRef = useRef<number | null>(null);

  // Virtual Joystick (Bottom-Left)
  const handleJoystickStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (joystickTouchIdRef.current !== null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    e.stopPropagation();

    const rect = e.currentTarget.getBoundingClientRect();
    joystickOriginRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    joystickTouchIdRef.current = touch.identifier;
    updateJoystick(touch.clientX, touch.clientY);
  };

  const handleJoystickMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (joystickTouchIdRef.current === null || !joystickOriginRef.current) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.identifier === joystickTouchIdRef.current) {
        e.stopPropagation();
        updateJoystick(touch.clientX, touch.clientY);
        break;
      }
    }
  };

  const handleJoystickEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (joystickTouchIdRef.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === joystickTouchIdRef.current) {
        joystickTouchIdRef.current = null;
        joystickOriginRef.current = null;
        setKnobOffset({ x: 0, y: 0 });
        touchInputRef.current.moveX = 0;
        touchInputRef.current.moveY = 0;
        break;
      }
    }
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const origin = joystickOriginRef.current;
    if (!origin) return;

    let dx = clientX - origin.x;
    let dy = clientY - origin.y;
    const dist = Math.hypot(dx, dy);

    if (dist > MAX_KNOB_OFFSET) {
      dx = (dx / dist) * MAX_KNOB_OFFSET;
      dy = (dy / dist) * MAX_KNOB_OFFSET;
    }

    setKnobOffset({ x: dx, y: dy });
    // Normalized: moveX right+, moveY forward+ (screen up is negative dy)
    touchInputRef.current.moveX = dx / MAX_KNOB_OFFSET;
    touchInputRef.current.moveY = -dy / MAX_KNOB_OFFSET;
  };

  // Touch Camera Orbit Zone (Right Side)
  const handleLookStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchIdRef.current !== null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    lookTouchIdRef.current = touch.identifier;
    lookLastRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleLookMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchIdRef.current === null || !lookLastRef.current) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      if (touch.identifier === lookTouchIdRef.current) {
        const dx = touch.clientX - lookLastRef.current.x;
        const dy = touch.clientY - lookLastRef.current.y;
        lookLastRef.current = { x: touch.clientX, y: touch.clientY };
        touchInputRef.current.lookDeltaX += dx;
        touchInputRef.current.lookDeltaY += dy;
        break;
      }
    }
  };

  const handleLookEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchIdRef.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchIdRef.current) {
        lookTouchIdRef.current = null;
        lookLastRef.current = null;
        break;
      }
    }
  };

  const lookZone = (
    <div
      className="touch-look-zone"
      onTouchStart={handleLookStart}
      onTouchMove={handleLookMove}
      onTouchEnd={handleLookEnd}
      onTouchCancel={handleLookEnd}
    />
  );
  if (lookOnly) return <div className="mobile-controls">{lookZone}</div>;

  return (
    <div className="mobile-controls" aria-label="Touch controls">
      {/* Right-side invisible touch camera drag pad */}
      {lookZone}

      {/* Bottom-left Virtual Joystick */}
      <div
        className="virtual-joystick"
        onTouchStart={handleJoystickStart}
        onTouchMove={handleJoystickMove}
        onTouchEnd={handleJoystickEnd}
        onTouchCancel={handleJoystickEnd}
      >
        <div
          className="virtual-joystick-knob"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Bottom-right Action Buttons */}
      <div className="mobile-actions">
        {canTag && (
          <button
            type="button"
            className="mobile-btn mobile-btn-tag"
            {...press(onTag)}
            aria-label="Tag nearby hider"
          >
            <Crosshair size={20} />
            <span>Tag</span>
          </button>
        )}

        <button
          type="button"
          className={`mobile-btn mobile-btn-sprint ${sprinting ? 'active' : ''}`}
          {...press(() => {
            touchInputRef.current.sprint = !touchInputRef.current.sprint;
            rerender();
          })}
          aria-label="Toggle sprint"
        >
          <Zap size={18} />
          <span>Sprint</span>
        </button>

        <button
          type="button"
          className="mobile-btn mobile-btn-jump"
          onTouchStart={(e) => {
            e.stopPropagation();
            touchInputRef.current.jump = true;
          }}
          onTouchEnd={(e) => {
            e.stopPropagation();
            touchInputRef.current.jump = false;
          }}
          onTouchCancel={() => {
            touchInputRef.current.jump = false;
          }}
          aria-label="Jump"
        >
          <ArrowUp size={20} />
          <span>Jump</span>
        </button>
      </div>
    </div>
  );
}
