import { useState } from 'react';
import {
  BookOpen,
  Camera,
  Clock,
  Eye,
  Info,
  KeyRound,
  PlusSquare,
  Settings,
  ShieldAlert,
  Sparkles,
  Users,
  Volume2,
  Monitor,
} from 'lucide-react';
import { Modal } from './Modal';
import { playHideToggle } from '../game/audio/soundEffects';
import {
  getSettings,
  saveSettings,
  type CameraDistance,
  type GameSettings,
  type GraphicsQuality,
} from '../game/settings';

export type ActiveModal =
  | null
  | 'play-online'
  | 'create-room'
  | 'join-room'
  | 'how-to-play'
  | 'settings';

interface MenuModalsProps {
  activeModal: ActiveModal;
  onClose: () => void;
  onCreateRoom?: (opts: {
    playerName: string;
    roomName: string;
    maxPlayers: number;
  }) => Promise<void>;
  onJoinRoom?: (opts: { playerName: string; roomCode: string }) => Promise<void>;
}

export function MenuModals({
  activeModal,
  onClose,
  onCreateRoom,
  onJoinRoom,
}: MenuModalsProps) {
  // Create Room UI state
  const [playerName, setPlayerName] = useState(
    () => `Player${Math.floor(100 + Math.random() * 900)}`
  );
  const [roomName, setRoomName] = useState('Small Town Lobby');
  const [maxPlayers, setMaxPlayers] = useState('10');
  const [createFeedback, setCreateFeedback] = useState('');
  const [createError, setCreateError] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  // Join Room UI state
  const [roomCode, setRoomCode] = useState('');
  const [joinFeedback, setJoinFeedback] = useState('');
  const [joinError, setJoinError] = useState('');
  const [isJoining, setIsJoining] = useState(false);

  const [settings, setSettings] = useState(getSettings);
  const updateSettings = (patch: Partial<GameSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSettings(next);
  };

  const handleClose = () => {
    setCreateFeedback('');
    setCreateError('');
    setJoinFeedback('');
    setJoinError('');
    onClose();
  };

  return (
    <>
      {/* Play Online — Coming Soon */}
      <Modal
        isOpen={activeModal === 'play-online'}
        title="Play Online"
        icon={<Sparkles size={20} color="#22d3ee" />}
        onClose={handleClose}
      >
        <div className="modal-notice">
          <Info size={18} style={{ flexShrink: 0, color: '#a78bfa' }} />
          <div>
            <strong>Multiplayer Coming Soon.</strong> Matchmaking and live
            Colyseus rooms will be enabled in the next development phase.
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-primary" onClick={handleClose}>
            Got it
          </button>
        </div>
      </Modal>

      {/* Create Room Modal */}
      <Modal
        isOpen={activeModal === 'create-room'}
        title="Create Room"
        icon={<PlusSquare size={20} color="#a78bfa" />}
        onClose={handleClose}
      >
        <div className="field-group">
          <label className="field-label" htmlFor="create-player-name">
            Your Name
          </label>
          <input
            id="create-player-name"
            type="text"
            className="field-input"
            value={playerName}
            maxLength={20}
            onChange={(e) => {
              setPlayerName(e.target.value);
              setCreateError('');
            }}
            placeholder="Enter your name"
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="room-name">
            Room Name
          </label>
          <input
            id="room-name"
            type="text"
            className="field-input"
            value={roomName}
            maxLength={28}
            onChange={(e) => {
              setRoomName(e.target.value);
              setCreateFeedback('');
              setCreateError('');
            }}
            placeholder="Enter room name"
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="max-players">
            Max Players
          </label>
          <select
            id="max-players"
            className="field-select"
            value={maxPlayers}
            onChange={(e) => setMaxPlayers(e.target.value)}
          >
            <option value="2">2 Players</option>
            <option value="4">4 Players</option>
            <option value="6">6 Players</option>
            <option value="8">8 Players</option>
            <option value="10">10 Players (Max)</option>
          </select>
        </div>

        {createError && (
          <div className="inline-feedback" style={{ color: '#fca5a5', borderColor: 'rgba(239,68,68,0.5)', background: 'rgba(239,68,68,0.12)' }}>
            {createError}
          </div>
        )}
        {createFeedback && <div className="inline-feedback">{createFeedback}</div>}

        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={handleClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={isCreating}
            onClick={async () => {
              if (!onCreateRoom) {
                setCreateFeedback(
                  `Room creation is coming soon. ("${roomName.trim() || 'Untitled'}", up to ${maxPlayers} players)`
                );
                return;
              }
              setIsCreating(true);
              setCreateError('');
              try {
                await onCreateRoom({
                  playerName: playerName.trim() || 'Host',
                  roomName: roomName.trim() || 'Small Town Lobby',
                  maxPlayers: Number(maxPlayers) || 10,
                });
                handleClose();
              } catch (err) {
                setCreateError(err instanceof Error ? err.message : String(err));
              } finally {
                setIsCreating(false);
              }
            }}
          >
            {isCreating ? 'Creating...' : 'Create Room'}
          </button>
        </div>
      </Modal>

      {/* Join Room Modal */}
      <Modal
        isOpen={activeModal === 'join-room'}
        title="Join Room"
        icon={<KeyRound size={20} color="#22d3ee" />}
        onClose={handleClose}
      >
        <div className="field-group">
          <label className="field-label" htmlFor="join-player-name">
            Your Name
          </label>
          <input
            id="join-player-name"
            type="text"
            className="field-input"
            value={playerName}
            maxLength={20}
            onChange={(e) => {
              setPlayerName(e.target.value);
              setJoinError('');
            }}
            placeholder="Enter your name"
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="room-code">
            Enter 6-Character Room Code
          </label>
          <input
            id="room-code"
            type="text"
            className="field-input field-input-code"
            value={roomCode}
            maxLength={6}
            onChange={(e) => {
              setRoomCode(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase());
              setJoinFeedback('');
              setJoinError('');
            }}
            placeholder="ABC123"
          />
        </div>

        {joinError && (
          <div className="inline-feedback" style={{ color: '#fca5a5', borderColor: 'rgba(239,68,68,0.5)', background: 'rgba(239,68,68,0.12)' }}>
            {joinError}
          </div>
        )}
        {joinFeedback && <div className="inline-feedback">{joinFeedback}</div>}

        <div className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={handleClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={isJoining}
            onClick={async () => {
              if (roomCode.length < 4) {
                setJoinError('Please enter a valid room code first.');
                return;
              }
              if (!onJoinRoom) {
                setJoinFeedback(
                  `Joining room "${roomCode}" will be available once multiplayer is enabled.`
                );
                return;
              }
              setIsJoining(true);
              setJoinError('');
              try {
                await onJoinRoom({
                  playerName: playerName.trim() || 'Player',
                  roomCode,
                });
                handleClose();
              } catch (err) {
                setJoinError(err instanceof Error ? err.message : String(err));
              } finally {
                setIsJoining(false);
              }
            }}
          >
            {isJoining ? 'Joining...' : 'Join Room'}
          </button>
        </div>
      </Modal>

      {/* How to Play Modal */}
      <Modal
        isOpen={activeModal === 'how-to-play'}
        title="How to Play"
        icon={<BookOpen size={20} color="#22d3ee" />}
        onClose={handleClose}
      >
        <ul className="rules-list">
          <li className="rule-item">
            <Users size={18} className="rule-icon" />
            <div>
              <div className="rule-title">Up to 10 Players</div>
              <div className="rule-desc">
                Each match assigns one or more Seekers and everyone else as Hiders.
              </div>
            </div>
          </li>
          <li className="rule-item">
            <Clock size={18} className="rule-icon" />
            <div>
              <div className="rule-title">Hiding Phase</div>
              <div className="rule-desc">
                Hiders have a short countdown to blend into the 3D arena before Seekers are released.
              </div>
            </div>
          </li>
          <li className="rule-item">
            <Eye size={18} className="rule-icon" />
            <div>
              <div className="rule-title">Seek &amp; Catch</div>
              <div className="rule-desc">
                Seekers win by finding every Hider before the round timer expires.
              </div>
            </div>
          </li>
          <li className="rule-item">
            <Sparkles size={18} className="rule-icon" />
            <div>
              <div className="rule-title">Runners</div>
              <div className="rule-desc">
                Hider bots bolt to a new spot when they see a seeker coming. Sneak up from behind a
                wall, or sprint and catch them on the run.
              </div>
            </div>
          </li>
          <li className="rule-item">
            <Sparkles size={18} className="rule-icon" />
            <div>
              <div className="rule-title">Freeze Tag</div>
              <div className="rule-desc">
                A caught Hider turns to ice. Stand next to them for 2 seconds to set them free (+75).
                Blue dots on the mini-map show frozen players. Each player can be freed once: caught
                again, the ice stays. Seekers win when everyone is frozen. Prefer the old rules? Pick
                Classic before the match.
              </div>
            </div>
          </li>
          <li className="rule-item">
            <Sparkles size={18} className="rule-icon" />
            <div>
              <div className="rule-title">Infection</div>
              <div className="rule-desc">
                Pick it before the match. Nobody is ever out: a caught Hider falls down, gets up 3
                seconds later as a green zombie, and hunts the others. Stay human until time runs
                out to win. The last one caught gets a Last Survivor bonus (+100).
              </div>
            </div>
          </li>
          <li className="rule-item">
            <Sparkles size={18} className="rule-icon" />
            <div>
              <div className="rule-title">Rain and Lightning</div>
              <div className="rule-desc">
                Turn Rain on before the match. Everyone sees less far, but lightning strikes every
                20 seconds or so. For a moment the mini-map shows everyone who is outdoors, and
                a seeker close by can spot you up a tree, on a roof or in the well. Houses and prop disguises
                stay safe. The screen warns you 4 seconds before.
              </div>
            </div>
          </li>
          <li className="rule-item">
            <Sparkles size={18} className="rule-icon" />
            <div>
              <div className="rule-title">Caught?</div>
              <div className="rule-desc">
                Use the arrows at the bottom to watch any player still in the game. Everyone shows
                on the mini-map: green dots are Hiders, red dots are Seekers.
              </div>
            </div>
          </li>
          <li className="rule-item">
            <Sparkles size={18} className="rule-icon" />
            <div>
              <div className="rule-title">Guard Dogs</div>
              <div className="rule-desc">
                The two dogs bark when a Seeker walks past. Listen where it comes from, or look for
                the orange ring on the mini-map, and get away in time.
              </div>
            </div>
          </li>
          <li className="rule-item">
            <Sparkles size={18} className="rule-icon" />
            <div>
              <div className="rule-title">Townspeople</div>
              <div className="rule-desc">
                Walk or stand next to someone strolling on the road and you blend in: Seekers only
                notice you up close. Running gives you away.
              </div>
            </div>
          </li>
          <li className="rule-item">
            <Sparkles size={18} className="rule-icon" />
            <div>
              <div className="rule-title">Inside the Houses</div>
              <div className="rule-desc">
                Open a front door in the Residential zone, walk in, and hide in the Cupboard, Bed,
                Sofa or Trunk. Seekers come in and open some of the furniture, so listen for the
                heartbeat and run if they get close. As the Seeker, go in and search it yourself.
              </div>
            </div>
          </li>
          <li className="rule-item">
            <Sparkles size={18} className="rule-icon" />
            <div>
              <div className="rule-title">Power-ups</div>
              <div className="rule-desc">
                Run into a glowing gem. Hiders get Speed, Invisible or Freeze Seekers; Seekers get
                Speed or Reveal Hiders. The mini-map shows where they are.
              </div>
            </div>
          </li>
          <li className="rule-item">
            <ShieldAlert size={18} className="rule-icon" />
            <div>
              <div className="rule-title">Stay Hidden</div>
              <div className="rule-desc">
                If at least one Hider survives until time runs out, Hiders win the round.
              </div>
            </div>
          </li>
        </ul>
        <div className="modal-footer">
          <button type="button" className="btn btn-primary" onClick={handleClose}>
            Close
          </button>
        </div>
      </Modal>

      {/* Settings Modal */}
      <Modal
        isOpen={activeModal === 'settings'}
        title="Settings"
        icon={<Settings size={20} color="#a78bfa" />}
        onClose={handleClose}
      >
        <div className="setting-row">
          <span className="field-label" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Volume2 size={16} /> Master Volume ({settings.masterVolume}%)
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={settings.masterVolume}
            onChange={(e) => updateSettings({ masterVolume: Number(e.target.value) })}
            onPointerUp={playHideToggle}
            className="range-input"
            aria-label="Master Volume"
          />
        </div>

        <div className="setting-row">
          <span className="field-label">Sound Effects</span>
          <button
            type="button"
            className={`toggle-btn ${settings.sfx ? 'active' : ''}`}
            aria-pressed={settings.sfx}
            onClick={() => {
              updateSettings({ sfx: !settings.sfx });
              playHideToggle(); // silent when just switched off
            }}
          >
            {settings.sfx ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="setting-row">
          <span className="field-label">Background Music</span>
          <button
            type="button"
            className={`toggle-btn ${settings.music ? 'active' : ''}`}
            aria-pressed={settings.music}
            onClick={() => updateSettings({ music: !settings.music })}
          >
            {settings.music ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="field-group">
          <label
            className="field-label"
            htmlFor="graphics-quality"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
          >
            <Monitor size={16} /> Graphics Quality
          </label>
          <select
            id="graphics-quality"
            className="field-select"
            value={settings.graphics}
            onChange={(e) => updateSettings({ graphics: e.target.value as GraphicsQuality })}
          >
            <option value="low">Low (Fastest)</option>
            <option value="medium">Medium (Best for phones)</option>
            <option value="high">High (Shadows, smooth edges)</option>
          </select>
        </div>

        <div className="field-group">
          <label
            className="field-label"
            htmlFor="camera-distance"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}
          >
            <Camera size={16} /> Camera Distance
          </label>
          <select
            id="camera-distance"
            className="field-select"
            value={settings.camera}
            onChange={(e) => updateSettings({ camera: e.target.value as CameraDistance })}
          >
            <option value="near">Near</option>
            <option value="normal">Normal</option>
            <option value="far">Far</option>
          </select>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-primary" onClick={handleClose}>
            Done
          </button>
        </div>
      </Modal>
    </>
  );
}
