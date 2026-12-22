import { MapSchema, Schema, type } from '@colyseus/schema';

export class PlayerState extends Schema {
  @type('string') sessionId: string = '';
  @type('string') name: string = 'Player';
  @type('number') x: number = 0;
  @type('number') y: number = 0;
  @type('number') z: number = 0;
  @type('number') rotation: number = 0;
  @type('string') animState: string = 'idle';
  @type('boolean') ready: boolean = false;
  @type('boolean') connected: boolean = true;
  @type('string') role: string = 'none';
  @type('string') status: string = 'alive';
}

export class GameState extends Schema {
  @type('string') roomCode: string = '';
  @type('string') roomName: string = 'Small Town Lobby';
  @type('number') maxPlayers: number = 10;
  @type('string') hostSessionId: string = '';
  @type('string') phase: string = 'WAITING';
  @type('number') phaseTimer: number = 0;
  @type('string') seekerSessionId: string = '';
  @type('number') remainingHiders: number = 0;
  @type('string') winner: string = '';
  @type('string') winReason: string = '';
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
}
