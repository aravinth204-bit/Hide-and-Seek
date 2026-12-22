import { Room, type Client } from 'colyseus';
import { GameState, PlayerState } from '../schemas/GameState';
import { GAME_CONFIG, type GamePhase } from '../game/config';

const ALLOWED_ANIMS = new Set(['idle', 'walk', 'run', 'jump']);

function generateRoomCode(length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < length; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function sanitizeName(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.trim().replace(/[^\w\s-]/g, '').slice(0, 20);
  return cleaned || fallback;
}

interface JoinOptions {
  playerName?: string;
  roomName?: string;
  maxPlayers?: number;
}

interface MoveMessage {
  x?: number;
  y?: number;
  z?: number;
  rotation?: number;
  animState?: string;
}

interface TagMessage {
  targetSessionId?: string;
}

export class HideAndSeekRoom extends Room<GameState> {
  maxClients: number = GAME_CONFIG.MAX_PLAYERS;
  private tickInterval: ReturnType<typeof setInterval> | null = null;

  onCreate(options: JoinOptions) {
    this.roomId = generateRoomCode(6);

    const requestedMax = Number(options.maxPlayers);
    const clampedMax =
      Number.isFinite(requestedMax) &&
      requestedMax >= GAME_CONFIG.MIN_PLAYERS &&
      requestedMax <= GAME_CONFIG.MAX_PLAYERS
        ? Math.floor(requestedMax)
        : GAME_CONFIG.MAX_PLAYERS;

    this.maxClients = clampedMax;

    const state = new GameState();
    state.roomCode = this.roomId;
    state.roomName =
      typeof options.roomName === 'string' && options.roomName.trim()
        ? options.roomName.trim().slice(0, 28)
        : 'Small Town Lobby';
    state.maxPlayers = clampedMax;
    state.phase = 'WAITING';
    this.setState(state);

    this.onMessage('move', (client: Client, payload: MoveMessage) => {
      this.handleMove(client, payload);
    });

    this.onMessage('toggleReady', (client: Client) => {
      if (this.state.phase !== 'WAITING') return;
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      player.ready = !player.ready;
      this.checkAutoStart();
    });

    this.onMessage('startGame', (client: Client) => {
      if (this.state.phase !== 'WAITING') return;
      if (client.sessionId !== this.state.hostSessionId) return;
      if (this.state.players.size < GAME_CONFIG.MIN_PLAYERS) return;
      this.startMatch();
    });

    this.onMessage('tag', (client: Client, payload: TagMessage) => {
      this.handleTag(client, payload);
    });

    this.onMessage('rematch', (client: Client) => {
      if (this.state.phase !== 'FINISHED') return;
      if (!this.state.players.has(client.sessionId)) return;
      if (this.state.players.size < GAME_CONFIG.MIN_PLAYERS) {
        this.returnToLobby();
        return;
      }
      this.startMatch();
    });

    this.onMessage('returnToLobby', (client: Client) => {
      if (this.state.phase !== 'FINISHED') return;
      if (!this.state.players.has(client.sessionId)) return;
      this.returnToLobby();
    });

    console.log(
      `[HideAndSeekRoom] Created room ${this.roomId} (max ${this.maxClients})`
    );
  }

  onJoin(client: Client, options: JoinOptions) {
    const index = this.state.players.size;
    const angle = (index / Math.max(1, this.maxClients)) * Math.PI * 2;
    const radius = index === 0 ? 0 : 2.8;

    const player = new PlayerState();
    player.sessionId = client.sessionId;
    player.name = sanitizeName(options?.playerName, `Player ${index + 1}`);
    player.x = Math.cos(angle) * radius;
    player.y = 0;
    player.z = Math.sin(angle) * radius;
    player.rotation = 0;
    player.animState = 'idle';
    player.ready = false;
    player.connected = true;

    if (this.state.phase === 'HIDING' || this.state.phase === 'SEEKING') {
      // Late joiners spectate until next round
      player.role = 'none';
      player.status = 'out';
    } else {
      player.role = 'none';
      player.status = 'alive';
    }

    if (!this.state.hostSessionId) {
      this.state.hostSessionId = client.sessionId;
    }

    this.state.players.set(client.sessionId, player);
    console.log(
      `[HideAndSeekRoom] ${player.name} (${client.sessionId}) joined ${this.roomId} (${this.state.players.size}/${this.maxClients})`
    );
  }

  onLeave(client: Client) {
    const player = this.state.players.get(client.sessionId);
    if (!player) return;

    player.connected = false;
    this.state.players.delete(client.sessionId);
    console.log(
      `[HideAndSeekRoom] ${player.name} (${client.sessionId}) left ${this.roomId} (${this.state.players.size}/${this.maxClients})`
    );

    // Reassign host if needed
    if (this.state.hostSessionId === client.sessionId) {
      const next = Array.from(this.state.players.keys())[0] ?? '';
      this.state.hostSessionId = next;
    }

    if (this.state.phase === 'HIDING' || this.state.phase === 'SEEKING') {
      this.evaluateWinConditionsAfterChange(client.sessionId);
    } else if (
      this.state.phase === 'STARTING' &&
      this.state.players.size < GAME_CONFIG.MIN_PLAYERS
    ) {
      this.returnToLobby();
    }
  }

  onDispose() {
    this.clearTimer();
    console.log(`[HideAndSeekRoom] Room ${this.roomId} disposed`);
  }

  private clearTimer() {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
  }

  private setPhase(phase: GamePhase, seconds: number) {
    this.clearTimer();
    this.state.phase = phase;
    this.state.phaseTimer = seconds;

    if (seconds <= 0) return;

    this.tickInterval = setInterval(() => {
      if (this.state.phaseTimer > 0) {
        this.state.phaseTimer -= 1;
      }
      if (this.state.phaseTimer <= 0) {
        this.onTimerExpired();
      }
    }, 1000);
  }

  private checkAutoStart() {
    if (this.state.players.size < GAME_CONFIG.MIN_PLAYERS) return;
    let allReady = true;
    this.state.players.forEach((p) => {
      if (!p.ready) allReady = false;
    });
    if (allReady) {
      this.startMatch();
    }
  }

  private startMatch() {
    const ids = Array.from(this.state.players.keys());
    if (ids.length < GAME_CONFIG.MIN_PLAYERS) return;

    const seekerIndex = Math.floor(Math.random() * ids.length);
    const seekerId = ids[seekerIndex];

    this.state.seekerSessionId = seekerId;
    this.state.winner = '';
    this.state.winReason = '';

    let hiderCount = 0;
    ids.forEach((id, idx) => {
      const p = this.state.players.get(id);
      if (!p) return;
      p.ready = true;
      p.status = 'alive';
      p.animState = 'idle';

      if (id === seekerId) {
        p.role = 'seeker';
        p.x = GAME_CONFIG.SEEKER_SPAWN.x;
        p.y = GAME_CONFIG.SEEKER_SPAWN.y;
        p.z = GAME_CONFIG.SEEKER_SPAWN.z;
      } else {
        p.role = 'hider';
        hiderCount += 1;
        // Place hiders on a ring slightly outside the seeker spawn
        const angle = (idx / Math.max(1, ids.length)) * Math.PI * 2;
        p.x = Math.cos(angle) * 6;
        p.y = 0;
        p.z = Math.sin(angle) * 6;
      }
    });

    this.state.remainingHiders = hiderCount;
    this.setPhase('STARTING', GAME_CONFIG.STARTING_SECONDS);
    this.broadcast('matchStarting', { seekerSessionId: seekerId });
  }

  private onTimerExpired() {
    if (this.state.phase === 'STARTING') {
      this.setPhase('HIDING', GAME_CONFIG.HIDING_SECONDS);
      return;
    }
    if (this.state.phase === 'HIDING') {
      this.setPhase('SEEKING', GAME_CONFIG.SEEKING_SECONDS);
      return;
    }
    if (this.state.phase === 'SEEKING') {
      this.finishMatch(
        'HIDERS',
        `${this.state.remainingHiders} hider(s) survived until time ran out!`
      );
    }
  }

  private handleMove(client: Client, payload: MoveMessage) {
    const player = this.state.players.get(client.sessionId);
    if (!player || !payload) return;

    // OUT players cannot move
    if (player.status === 'out') return;

    // During STARTING, everyone waits
    if (this.state.phase === 'STARTING') return;

    // During HIDING, Seeker is locked at spawn
    if (this.state.phase === 'HIDING' && player.role === 'seeker') {
      player.x = GAME_CONFIG.SEEKER_SPAWN.x;
      player.y = GAME_CONFIG.SEEKER_SPAWN.y;
      player.z = GAME_CONFIG.SEEKER_SPAWN.z;
      player.animState = 'idle';
      return;
    }

    const x = Number(payload.x);
    const y = Number(payload.y);
    const z = Number(payload.z);
    const rotation = Number(payload.rotation);

    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;

    const clampedX = Math.max(-GAME_CONFIG.ARENA_LIMIT, Math.min(GAME_CONFIG.ARENA_LIMIT, x));
    const clampedY = Math.max(0, Math.min(GAME_CONFIG.MAX_HEIGHT, y));
    const clampedZ = Math.max(-GAME_CONFIG.ARENA_LIMIT, Math.min(GAME_CONFIG.ARENA_LIMIT, z));

    const dist = Math.hypot(clampedX - player.x, clampedZ - player.z);
    if (dist > GAME_CONFIG.MAX_STEP_DISTANCE) {
      return;
    }

    player.x = clampedX;
    player.y = clampedY;
    player.z = clampedZ;

    if (Number.isFinite(rotation)) {
      player.rotation = rotation;
    }

    if (typeof payload.animState === 'string' && ALLOWED_ANIMS.has(payload.animState)) {
      player.animState = payload.animState;
    }
  }

  private handleTag(client: Client, payload: TagMessage) {
    if (this.state.phase !== 'SEEKING') return;

    const seeker = this.state.players.get(client.sessionId);
    if (!seeker || !seeker.connected || seeker.role !== 'seeker' || seeker.status !== 'alive') {
      return;
    }

    // If client passed a specific targetSessionId, validate that one;
    // otherwise find the closest alive hider within TAG_DISTANCE.
    let target: PlayerState | undefined;

    if (payload?.targetSessionId) {
      const candidate = this.state.players.get(payload.targetSessionId);
      if (
        candidate &&
        candidate.connected &&
        candidate.role === 'hider' &&
        candidate.status === 'alive'
      ) {
        const d = Math.hypot(candidate.x - seeker.x, candidate.y - seeker.y, candidate.z - seeker.z);
        if (d <= GAME_CONFIG.TAG_DISTANCE) {
          target = candidate;
        }
      }
    } else {
      let bestDist = GAME_CONFIG.TAG_DISTANCE + 0.0001;
      this.state.players.forEach((candidate) => {
        if (!candidate.connected || candidate.role !== 'hider' || candidate.status !== 'alive') {
          return;
        }
        const d = Math.hypot(candidate.x - seeker.x, candidate.y - seeker.y, candidate.z - seeker.z);
        if (d <= GAME_CONFIG.TAG_DISTANCE && d < bestDist) {
          bestDist = d;
          target = candidate;
        }
      });
    }

    if (!target) {
      client.send('tagRejected', { reason: 'No hider within tag range (2.5 units).' });
      return;
    }

    target.status = 'out';
    target.animState = 'idle';

    this.recountHiders();

    this.broadcast('playerTagged', {
      targetSessionId: target.sessionId,
      targetName: target.name,
      seekerName: seeker.name,
      remainingHiders: this.state.remainingHiders,
    });

    if (this.state.remainingHiders === 0) {
      this.finishMatch('SEEKER', `${seeker.name} found all hiders!`);
    }
  }

  private recountHiders() {
    let count = 0;
    this.state.players.forEach((p) => {
      if (p.role === 'hider' && p.status === 'alive' && p.connected) {
        count += 1;
      }
    });
    this.state.remainingHiders = count;
  }

  private evaluateWinConditionsAfterChange(leftSessionId: string) {
    if (leftSessionId === this.state.seekerSessionId) {
      this.finishMatch('HIDERS', 'The Seeker disconnected!');
      return;
    }

    this.recountHiders();
    if (this.state.remainingHiders === 0) {
      this.finishMatch('SEEKER', 'All remaining Hiders are out!');
    }
  }

  private finishMatch(winner: 'SEEKER' | 'HIDERS', reason: string) {
    this.clearTimer();
    this.state.phase = 'FINISHED';
    this.state.phaseTimer = 0;
    this.state.winner = winner;
    this.state.winReason = reason;
    this.broadcast('matchFinished', { winner, reason });
  }

  private returnToLobby() {
    this.clearTimer();
    this.state.phase = 'WAITING';
    this.state.phaseTimer = 0;
    this.state.winner = '';
    this.state.winReason = '';
    this.state.seekerSessionId = '';
    this.state.remainingHiders = 0;

    let idx = 0;
    this.state.players.forEach((p) => {
      const angle = (idx / Math.max(1, this.state.players.size)) * Math.PI * 2;
      const radius = idx === 0 ? 0 : 2.8;
      p.x = Math.cos(angle) * radius;
      p.y = 0;
      p.z = Math.sin(angle) * radius;
      p.rotation = 0;
      p.animState = 'idle';
      p.ready = false;
      p.role = 'none';
      p.status = 'alive';
      idx += 1;
    });
  }
}
