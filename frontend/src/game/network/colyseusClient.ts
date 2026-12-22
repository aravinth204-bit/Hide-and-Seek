import { Client, type Room } from 'colyseus.js';
import type { CharacterAnimState } from '../types';

export type GamePhase =
  | 'WAITING'
  | 'STARTING'
  | 'HIDING'
  | 'SEEKING'
  | 'FINISHED';

export type PlayerRole = 'none' | 'hider' | 'seeker';
export type PlayerStatus = 'alive' | 'out';

export interface SyncedPlayer {
  sessionId: string;
  name: string;
  x: number;
  y: number;
  z: number;
  rotation: number;
  animState: CharacterAnimState;
  ready: boolean;
  connected: boolean;
  role: PlayerRole;
  status: PlayerStatus;
}

export interface LobbySnapshot {
  roomCode: string;
  roomName: string;
  maxPlayers: number;
  hostSessionId: string;
  mySessionId: string;
  phase: GamePhase;
  phaseTimer: number;
  seekerSessionId: string;
  remainingHiders: number;
  winner: '' | 'SEEKER' | 'HIDERS';
  winReason: string;
  players: SyncedPlayer[];
}

const DEFAULT_SERVER_URL = 'ws://localhost:2567';

export function getColyseusUrl(): string {
  const configured = import.meta.env.VITE_COLYSEUS_URL;
  return typeof configured === 'string' && configured.trim()
    ? configured.trim()
    : DEFAULT_SERVER_URL;
}

let clientInstance: Client | null = null;
let activeRoom: Room | null = null;

function getClient(): Client {
  if (!clientInstance) {
    clientInstance = new Client(getColyseusUrl());
  }
  return clientInstance;
}

function formatNetworkError(err: unknown, mode: 'create' | 'join'): string {
  const isProgressEvent =
    typeof ProgressEvent !== 'undefined' && err instanceof ProgressEvent;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (lower.includes('not found') || lower.includes('roomid')) {
    return 'Room not found. Check the room code and make sure the host is still connected.';
  }
  if (lower.includes('maxclients') || lower.includes('full') || lower.includes('locked')) {
    return 'This room is full (10/10 players).';
  }
  if (
    isProgressEvent ||
    lower.includes('progressevent') ||
    lower.includes('failed to fetch') ||
    lower.includes('econnrefused') ||
    lower.includes('websocket') ||
    lower.includes('network')
  ) {
    return `Cannot reach local Colyseus server at ${getColyseusUrl()}. Make sure the backend is running (npm run dev:backend).`;
  }
  return mode === 'create'
    ? `Could not create room: ${msg}`
    : `Could not join room: ${msg}`;
}

export async function createMultiplayerRoom(options: {
  playerName: string;
  roomName: string;
  maxPlayers: number;
}): Promise<Room> {
  try {
    if (activeRoom) {
      await activeRoom.leave();
      activeRoom = null;
    }
    const room = await getClient().create('hide_and_seek', options);
    activeRoom = room;
    return room;
  } catch (err) {
    throw new Error(formatNetworkError(err, 'create'));
  }
}

export async function joinMultiplayerRoom(options: {
  roomCode: string;
  playerName: string;
}): Promise<Room> {
  const code = options.roomCode.trim().toUpperCase();
  if (!code || code.length < 4) {
    throw new Error('Please enter a valid room code.');
  }

  try {
    if (activeRoom) {
      await activeRoom.leave();
      activeRoom = null;
    }
    const room = await getClient().joinById(code, {
      playerName: options.playerName,
    });
    activeRoom = room;
    return room;
  } catch (err) {
    throw new Error(formatNetworkError(err, 'join'));
  }
}

export async function leaveActiveRoom(): Promise<void> {
  if (activeRoom) {
    try {
      await activeRoom.leave();
    } finally {
      activeRoom = null;
    }
  }
}

export function getActiveRoom(): Room | null {
  return activeRoom;
}

export function extractLobbySnapshot(room: Room): LobbySnapshot {
  const state = room.state as {
    roomCode?: string;
    roomName?: string;
    maxPlayers?: number;
    hostSessionId?: string;
    phase?: GamePhase;
    phaseTimer?: number;
    seekerSessionId?: string;
    remainingHiders?: number;
    winner?: '' | 'SEEKER' | 'HIDERS';
    winReason?: string;
    players?: {
      forEach: (cb: (player: SyncedPlayer, key: string) => void) => void;
    };
  };

  const players: SyncedPlayer[] = [];
  if (state?.players && typeof state.players.forEach === 'function') {
    state.players.forEach((p, key) => {
      players.push({
        sessionId: p.sessionId || key,
        name: p.name || 'Player',
        x: Number(p.x) || 0,
        y: Number(p.y) || 0,
        z: Number(p.z) || 0,
        rotation: Number(p.rotation) || 0,
        animState: (p.animState as CharacterAnimState) || 'idle',
        ready: Boolean(p.ready),
        connected: p.connected !== false,
        role: (p.role as PlayerRole) || 'none',
        status: (p.status as PlayerStatus) || 'alive',
      });
    });
  }

  return {
    roomCode: state?.roomCode || room.roomId,
    roomName: state?.roomName || 'Small Town Lobby',
    maxPlayers: Number(state?.maxPlayers) || 10,
    hostSessionId: state?.hostSessionId || '',
    mySessionId: room.sessionId,
    phase: (state?.phase as GamePhase) || 'WAITING',
    phaseTimer: Number(state?.phaseTimer) || 0,
    seekerSessionId: state?.seekerSessionId || '',
    remainingHiders: Number(state?.remainingHiders) || 0,
    winner: state?.winner || '',
    winReason: state?.winReason || '',
    players,
  };
}
