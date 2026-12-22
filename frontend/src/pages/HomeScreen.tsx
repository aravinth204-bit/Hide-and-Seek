import { useState } from 'react';
import {
  BookOpen,
  Gamepad2,
  Coins,
  Play,
  Settings,
  Users,
} from 'lucide-react';
import { loadProgress } from '../game/offline/progress';
import { StatusIndicator } from '../components/StatusIndicator';
import { MenuModals, type ActiveModal } from '../components/MenuModals';

interface HomeScreenProps {
  onOpenCharacterTest?: () => void;
  onOpenOffline?: () => void;
  onCreateRoom?: (opts: {
    playerName: string;
    roomName: string;
    maxPlayers: number;
  }) => Promise<void>;
  onJoinRoom?: (opts: { playerName: string; roomCode: string }) => Promise<void>;
}

export function HomeScreen({
  onOpenOffline,
  onCreateRoom,
  onJoinRoom,
}: HomeScreenProps) {
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [progress] = useState(loadProgress);

  return (
    <div className="home-shell" style={{ justifyContent: 'center', minHeight: '100dvh' }}>
      <header className="top-bar" style={{ position: 'absolute', top: 16, left: 18, right: 18, marginBottom: 0 }}>
        <div className="top-bar-left">
          <div className="brand-mark">
            <span className="brand-icon" aria-hidden="true">
              <Gamepad2 size={20} />
            </span>
            <span>HIDE &amp; SEEK</span>
          </div>
        </div>
        <div className="top-bar-right">
          <StatusIndicator label="Bot Mode Ready" />
        </div>
      </header>

      <main
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          maxWidth: 420,
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 20,
          padding: '28px 20px',
          borderRadius: 24,
          background: 'rgba(18, 24, 45, 0.72)',
          border: '1px solid rgba(148, 163, 184, 0.16)',
          backdropFilter: 'blur(14px)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)',
        }}
      >
        <span className="hero-eyebrow">Local 3D Game</span>
        <h1 className="game-logo">HIDE &amp; SEEK</h1>

        <div className="capacity-badge" aria-label="Players">
          <Users size={16} aria-hidden="true" />
          <span>10 Players (You + 9 Bots)</span>
        </div>

        {progress.bestScore > 0 && (
          <div className="capacity-badge">
            <Coins size={16} aria-hidden="true" />
            <span>
              {progress.coins} coins • Best score {progress.bestScore}
            </span>
          </div>
        )}

        <div className="actions-stack" style={{ width: '100%', marginTop: 6 }}>
          <button
            type="button"
            className="btn btn-primary"
            style={{ width: '100%', fontSize: '1.15rem', padding: '16px 24px' }}
            onClick={onOpenOffline}
          >
            <Play size={20} fill="currentColor" aria-hidden="true" />
            PLAY
          </button>

          <div className="actions-row" style={{ width: '100%' }}>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setActiveModal('how-to-play')}
            >
              <BookOpen size={17} aria-hidden="true" />
              How to Play
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setActiveModal('settings')}
            >
              <Settings size={17} aria-hidden="true" />
              Settings
            </button>
          </div>
        </div>
      </main>

      <MenuModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        onCreateRoom={onCreateRoom}
        onJoinRoom={onJoinRoom}
      />
    </div>
  );
}
