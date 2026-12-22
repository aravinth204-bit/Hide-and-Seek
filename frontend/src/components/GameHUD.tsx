import { useEffect } from 'react';
import {
  Clock,
  Crosshair,
  Eye,
  RotateCcw,
  Shield,
  Trophy,
  Users,
  ArrowLeftRight,
} from 'lucide-react';
import type { LobbySnapshot } from '../game/network/colyseusClient';

interface GameHUDProps {
  lobby: LobbySnapshot;
  tagMessage?: string;
  spectateName?: string | null;
  onTag: () => void;
  onCycleSpectate?: () => void;
  onRematch: () => void;
  onReturnToLobby: () => void;
}

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function GameHUD({
  lobby,
  tagMessage,
  spectateName,
  onTag,
  onCycleSpectate,
  onRematch,
  onReturnToLobby,
}: GameHUDProps) {
  const me = lobby.players.find((p) => p.sessionId === lobby.mySessionId);
  const isSeeker = me?.role === 'seeker';
  const isOut = me?.status === 'out';
  const canTag =
    lobby.phase === 'SEEKING' && isSeeker && !isOut;

  useEffect(() => {
    if (!canTag) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyE') {
        e.preventDefault();
        onTag();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [canTag, onTag]);

  if (lobby.phase === 'WAITING') return null;

  return (
    <>
      {/* Top-center Phase & Countdown Banner */}
      <div className="match-banner" aria-live="polite">
        <div className="match-phase-row">
          <span className={`role-pill ${isOut ? 'out' : me?.role || 'none'}`}>
            {isOut ? (
              <>
                <Eye size={13} /> SPECTATOR (OUT)
              </>
            ) : isSeeker ? (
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
            <Clock size={13} />
            {lobby.phase}: {formatTimer(lobby.phaseTimer)}
          </span>

          {(lobby.phase === 'HIDING' || lobby.phase === 'SEEKING') && (
            <span className="hiders-pill">
              <Users size={13} />
              {lobby.remainingHiders} Hider{lobby.remainingHiders === 1 ? '' : 's'} Left
            </span>
          )}
        </div>

        {lobby.phase === 'HIDING' && isSeeker && (
          <div className="phase-hint">
            Waiting for hiders to hide... You are locked until the countdown ends.
          </div>
        )}
        {lobby.phase === 'HIDING' && !isSeeker && !isOut && (
          <div className="phase-hint">
            Hide now! The Seeker unlocks when the timer hits 00:00.
          </div>
        )}
        {lobby.phase === 'STARTING' && (
          <div className="phase-hint">
            Match starting in {lobby.phaseTimer}...
          </div>
        )}
        {tagMessage && <div className="tag-toast">{tagMessage}</div>}
      </div>

      {/* Seeker Tag Button */}
      {canTag && (
        <button
          type="button"
          className="tag-action-btn"
          onClick={onTag}
        >
          <Crosshair size={18} />
          Tag Nearby (E)
        </button>
      )}

      {/* Spectator Banner */}
      {isOut && (lobby.phase === 'HIDING' || lobby.phase === 'SEEKING') && (
        <div className="spectator-bar">
          <span>
            <Eye size={14} /> You are OUT — Spectating{' '}
            <strong>{spectateName || 'Players'}</strong>
          </span>
          {onCycleSpectate && (
            <button
              type="button"
              className="spectate-switch-btn"
              onClick={onCycleSpectate}
            >
              <ArrowLeftRight size={13} /> Next Player
            </button>
          )}
        </div>
      )}

      {/* Finished / Winner Overlay */}
      {lobby.phase === 'FINISHED' && (
        <div className="winner-backdrop">
          <div className="winner-card">
            <Trophy size={38} color="#facc15" />
            <h2 className="winner-title">
              {lobby.winner === 'SEEKER' ? 'SEEKER WINS!' : 'HIDERS WIN!'}
            </h2>
            <p className="winner-reason">{lobby.winReason}</p>
            <div className="winner-actions">
              <button
                type="button"
                className="lobby-ready-btn"
                onClick={onRematch}
              >
                <RotateCcw size={15} /> Rematch
              </button>
              <button
                type="button"
                className="lobby-leave-btn"
                onClick={onReturnToLobby}
              >
                Return to Lobby
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
