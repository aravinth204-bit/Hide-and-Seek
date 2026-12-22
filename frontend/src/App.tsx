import { useCallback, useEffect, useState } from 'react';
import type { Room } from 'colyseus.js';
import { HomeScreen } from './pages/HomeScreen';
import { CharacterTestPage } from './pages/CharacterTestPage';
import { OfflineGamePage } from './game/offline/OfflineGamePage';
import {
  createMultiplayerRoom,
  extractLobbySnapshot,
  joinMultiplayerRoom,
  leaveActiveRoom,
  type LobbySnapshot,
} from './game/network/colyseusClient';
import type { CharacterAnimState } from './game/types';

export function App() {
  const [screen, setScreen] = useState<'home' | 'character-test' | 'offline' | 'multiplayer'>('home');
  const [room, setRoom] = useState<Room | null>(null);
  const [lobby, setLobby] = useState<LobbySnapshot | null>(null);
  const [tagMessage, setTagMessage] = useState('');

  const flashMessage = useCallback((msg: string) => {
    setTagMessage(msg);
    window.setTimeout(() => {
      setTagMessage((current) => (current === msg ? '' : current));
    }, 2800);
  }, []);

  const attachRoom = useCallback(
    (joinedRoom: Room) => {
      setRoom(joinedRoom);
      setLobby(extractLobbySnapshot(joinedRoom));

      joinedRoom.onStateChange(() => {
        setLobby(extractLobbySnapshot(joinedRoom));
      });

      joinedRoom.onMessage('playerTagged', (data: { targetName?: string; seekerName?: string }) => {
        flashMessage(`${data.seekerName || 'Seeker'} tagged ${data.targetName || 'a Hider'}!`);
      });

      joinedRoom.onMessage('tagRejected', (data: { reason?: string }) => {
        flashMessage(data.reason || 'Too far to tag!');
      });

      joinedRoom.onLeave(() => {
        setRoom(null);
        setLobby(null);
        setTagMessage('');
        setScreen('home');
      });

      setScreen('multiplayer');
    },
    [flashMessage]
  );

  useEffect(() => {
    return () => {
      void leaveActiveRoom();
    };
  }, []);

  const handleCreateRoom = useCallback(
    async (opts: { playerName: string; roomName: string; maxPlayers: number }) => {
      const created = await createMultiplayerRoom(opts);
      attachRoom(created);
    },
    [attachRoom]
  );

  const handleJoinRoom = useCallback(
    async (opts: { playerName: string; roomCode: string }) => {
      const joined = await joinMultiplayerRoom(opts);
      attachRoom(joined);
    },
    [attachRoom]
  );

  const handleLeaveRoom = useCallback(async () => {
    await leaveActiveRoom();
    setRoom(null);
    setLobby(null);
    setTagMessage('');
    setScreen('home');
  }, []);

  const handleToggleReady = useCallback(() => {
    room?.send('toggleReady');
  }, [room]);

  const handleStartGame = useCallback(() => {
    room?.send('startGame');
  }, [room]);

  const handleTag = useCallback(() => {
    room?.send('tag', {});
  }, [room]);

  const handleRematch = useCallback(() => {
    room?.send('rematch');
  }, [room]);

  const handleReturnToLobby = useCallback(() => {
    room?.send('returnToLobby');
  }, [room]);

  const handleLocalTransform = useCallback(
    (transform: {
      x: number;
      y: number;
      z: number;
      rotation: number;
      animState: CharacterAnimState;
    }) => {
      room?.send('move', transform);
    },
    [room]
  );

  if (screen === 'multiplayer' && lobby) {
    return (
      <CharacterTestPage
        onBack={handleLeaveRoom}
        lobby={lobby}
        tagMessage={tagMessage}
        onToggleReady={handleToggleReady}
        onStartGame={handleStartGame}
        onTag={handleTag}
        onRematch={handleRematch}
        onReturnToLobby={handleReturnToLobby}
        onLeaveRoom={handleLeaveRoom}
        onLocalTransform={handleLocalTransform}
      />
    );
  }

  if (screen === 'offline') {
    return <OfflineGamePage onBack={() => setScreen('home')} />;
  }

  if (screen === 'character-test') {
    return <CharacterTestPage onBack={() => setScreen('home')} />;
  }

  return (
    <HomeScreen
      onOpenCharacterTest={() => setScreen('character-test')}
      onOpenOffline={() => setScreen('offline')}
      onCreateRoom={handleCreateRoom}
      onJoinRoom={handleJoinRoom}
    />
  );
}

export default App;
