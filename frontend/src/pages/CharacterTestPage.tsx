import { useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ArrowLeft, Mouse, Move } from 'lucide-react';
import { TestScene } from '../game/TestScene';
import { LobbyOverlay } from '../components/LobbyOverlay';
import { GameHUD } from '../components/GameHUD';
import { MobileControls } from '../components/MobileControls';
import type { LobbySnapshot } from '../game/network/colyseusClient';
import type { CharacterAnimState, TouchInputState } from '../game/types';
import { GRAPHICS, getSettings } from '../game/settings';
import '../styles/game.css';

interface CharacterTestPageProps {
  onBack: () => void;
  lobby?: LobbySnapshot | null;
  tagMessage?: string;
  onToggleReady?: () => void;
  onStartGame?: () => void;
  onTag?: () => void;
  onRematch?: () => void;
  onReturnToLobby?: () => void;
  onLeaveRoom?: () => void;
  onLocalTransform?: (transform: {
    x: number;
    y: number;
    z: number;
    rotation: number;
    animState: CharacterAnimState;
  }) => void;
}

export function CharacterTestPage({
  onBack,
  lobby = null,
  tagMessage = '',
  onToggleReady,
  onStartGame,
  onTag,
  onRematch,
  onReturnToLobby,
  onLeaveRoom,
  onLocalTransform,
}: CharacterTestPageProps) {
  const [graphics] = useState(() => GRAPHICS[getSettings().graphics]);
  const [spectateIndex, setSpectateIndex] = useState(0);
  const touchInputRef = useRef<TouchInputState>({
    moveX: 0,
    moveY: 0,
    sprint: false,
    jump: false,
    lookDeltaX: 0,
    lookDeltaY: 0,
  });

  const me = lobby?.players.find((p) => p.sessionId === lobby.mySessionId);
  const remotePlayers = lobby
    ? lobby.players.filter((p) => p.sessionId !== lobby.mySessionId)
    : [];
  const initialPosition: [number, number, number] = me
    ? [me.x, me.y, me.z]
    : [0, 0, 0];

  const isOut = me?.status === 'out';
  const canTag =
    Boolean(lobby) && lobby?.phase === 'SEEKING' && me?.role === 'seeker' && !isOut;
  const isSeekerLocked =
    lobby?.phase === 'HIDING' && me?.role === 'seeker';
  const isStarting = lobby?.phase === 'STARTING';
  const canMove = !lobby || (!isOut && !isSeekerLocked && !isStarting && lobby.phase !== 'FINISHED');

  const aliveRemotes = remotePlayers.filter((p) => p.status !== 'out');
  const spectateTarget =
    isOut && aliveRemotes.length > 0
      ? aliveRemotes[spectateIndex % aliveRemotes.length]
      : null;

  return (
    <div className="game-viewport">
      <Canvas
        shadows={graphics.shadows}
        camera={{ position: [initialPosition[0], 3.2, initialPosition[2] + 6], fov: 50 }}
        dpr={[1, graphics.maxDpr]}
        gl={{ antialias: graphics.antialias, powerPreference: 'high-performance' }}
      >
        <TestScene
          remotePlayers={remotePlayers}
          initialPosition={initialPosition}
          canMove={canMove}
          hideLocalPlayer={Boolean(isOut)}
          spectatePosition={
            spectateTarget
              ? { x: spectateTarget.x, y: spectateTarget.y, z: spectateTarget.z }
              : null
          }
          touchInputRef={touchInputRef}
          onLocalTransform={onLocalTransform}
        />
      </Canvas>

      <div className="game-hud-top">
        <button
          type="button"
          className="hud-back-btn"
          onClick={lobby && onLeaveRoom ? onLeaveRoom : onBack}
        >
          <ArrowLeft size={16} />
          {lobby ? 'Leave Room' : 'Back to Menu'}
        </button>

        <div className="hud-title-badge">
          {lobby
            ? `Small Town — Room ${lobby.roomCode} (${lobby.players.length}/${lobby.maxPlayers})`
            : 'Small Town (100×100) — Solo Test'}
        </div>
      </div>

      {lobby && lobby.phase === 'WAITING' && onToggleReady && onLeaveRoom && (
        <LobbyOverlay
          lobby={lobby}
          onToggleReady={onToggleReady}
          onStartGame={onStartGame}
          onLeave={onLeaveRoom}
        />
      )}

      {lobby && lobby.phase !== 'WAITING' && (
        <GameHUD
          lobby={lobby}
          tagMessage={tagMessage}
          spectateName={spectateTarget?.name ?? null}
          onTag={() => onTag?.()}
          onCycleSpectate={
            aliveRemotes.length > 1
              ? () => setSpectateIndex((i) => (i + 1) % aliveRemotes.length)
              : undefined
          }
          onRematch={() => onRematch?.()}
          onReturnToLobby={() => onReturnToLobby?.()}
        />
      )}

      <MobileControls
        touchInputRef={touchInputRef}
        canTag={canTag}
        onTag={() => onTag?.()}
      />

      <aside className="controls-guide" aria-label="Movement controls">
        <div className="controls-guide-title">
          <Move size={14} />
          Controls
        </div>
        <div className="control-row">
          <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> / <kbd>Arrows</kbd>
          <span>Move</span>
        </div>
        <div className="control-row">
          <kbd>Shift</kbd>
          <span>Sprint</span>
        </div>
        <div className="control-row">
          <kbd>Space</kbd>
          <span>Jump</span>
        </div>
        {lobby?.phase === 'SEEKING' && me?.role === 'seeker' && !isOut && (
          <div className="control-row">
            <kbd>E</kbd>
            <span>Tag Nearby Hider</span>
          </div>
        )}
        <div className="control-row">
          <Mouse size={13} />
          <span>Drag mouse to orbit camera</span>
        </div>
      </aside>
    </div>
  );
}
