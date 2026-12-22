import { useState } from 'react';
import { Check, CheckCircle2, Copy, LogOut, Users } from 'lucide-react';
import type { LobbySnapshot } from '../game/network/colyseusClient';

interface LobbyOverlayProps {
  lobby: LobbySnapshot;
  onToggleReady: () => void;
  onStartGame?: () => void;
  onLeave: () => void;
}

export function LobbyOverlay({
  lobby,
  onToggleReady,
  onStartGame,
  onLeave,
}: LobbyOverlayProps) {
  const [copied, setCopied] = useState(false);

  const me = lobby.players.find((p) => p.sessionId === lobby.mySessionId);
  const isReady = Boolean(me?.ready);
  const isHost = lobby.hostSessionId === lobby.mySessionId;
  const canStart = isHost && lobby.players.length >= 2;

  const slots = Array.from({ length: 10 }, (_, idx) => lobby.players[idx] ?? null);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(lobby.roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in some contexts
      setCopied(false);
    }
  };

  return (
    <aside className="lobby-panel" aria-label="Multiplayer lobby">
      <div className="lobby-header">
        <div>
          <div className="lobby-room-name">{lobby.roomName}</div>
          <div className="lobby-count">
            <Users size={13} />
            {lobby.players.length} / {lobby.maxPlayers} Connected
          </div>
        </div>
        <button
          type="button"
          className="lobby-code-btn"
          onClick={handleCopyCode}
          title="Copy room code"
        >
          <span>{lobby.roomCode}</span>
          {copied ? <Check size={14} color="#22c55e" /> : <Copy size={14} />}
        </button>
      </div>

      <ul className="lobby-slots">
        {slots.map((player, index) => (
          <li
            key={player ? player.sessionId : `empty-${index}`}
            className={`lobby-slot ${player ? 'occupied' : 'empty'} ${
              player?.sessionId === lobby.mySessionId ? 'is-me' : ''
            }`}
          >
            <span className="lobby-slot-num">{index + 1}</span>
            <span className="lobby-slot-name">
              {player
                ? `${player.name}${player.sessionId === lobby.mySessionId ? ' (You)' : ''}`
                : 'Open Slot'}
            </span>
            {player && (
              <span className={`lobby-ready-tag ${player.ready ? 'ready' : ''}`}>
                {player.ready ? (
                  <>
                    <CheckCircle2 size={12} /> Ready
                  </>
                ) : (
                  'Waiting'
                )}
              </span>
            )}
          </li>
        ))}
      </ul>

      <div className="lobby-actions">
        <button
          type="button"
          className={`lobby-ready-btn ${isReady ? 'active' : ''}`}
          onClick={onToggleReady}
        >
          {isReady ? 'Not Ready' : 'Ready'}
        </button>
        <button type="button" className="lobby-leave-btn" onClick={onLeave}>
          <LogOut size={14} />
          Leave
        </button>
      </div>
      {canStart && onStartGame && (
        <button
          type="button"
          className="lobby-ready-btn"
          style={{ width: '100%' }}
          onClick={onStartGame}
        >
          Start Match Now
        </button>
      )}
    </aside>
  );
}
