export type GamePhase =
  | 'LOBBY'
  | 'SPIN_PLAYER'
  | 'SPIN_TOPIC'
  | 'CHALLENGE_TIMER'
  | 'GAME_OVER';

export type TopicCategory = 'Imajinatif' | 'Opini & Debat' | 'Persuasif' | 'Custom';

export interface Player {
  id: string;
  name: string;
  isHost: boolean;
  participating: boolean; // false if host chooses to only moderate
  eliminated: boolean;
  joinedAt: number;
}

export interface Topic {
  id: string;
  text: string;
  category: TopicCategory;
  addedBy: string; // 'System' or player name
  eliminated: boolean;
}

export interface SpinState {
  type: 'PLAYER' | 'TOPIC';
  targetId: string;
  extraSpins: number;
  durationMs: number;
  startedAt: number; // Date.now()
}

export interface RoundHistory {
  round: number;
  playerId: string;
  playerName: string;
  topicId: string;
  topicText: string;
  score?: number;
  completedAt: number;
}

export interface RoomState {
  roomCode: string;
  phase: GamePhase;
  round: number;
  players: Player[];
  topics: Topic[];
  currentPlayerId: string | null;
  currentTopicId: string | null;
  currentScore?: number | null;
  activeSpin: SpinState | null;
  timerStatus: 'IDLE' | 'RUNNING' | 'PAUSED' | 'FINISHED';
  timerDurationMs: number; // default 60000
  timerEndAt: number | null;
  timerRemainingMs: number;
  history: RoundHistory[];
  updatedAt: number;
}

export interface ClientIdentity {
  playerId: string;
  name: string;
}

export interface RecentRoom {
  roomCode: string;
  role: 'HOST' | 'PESERTA';
  name: string;
  lastVisitedAt: number;
}

export type RealtimeEvent =
  | { type: 'SYNC_STATE'; payload: RoomState }
  | { type: 'REQUEST_SYNC'; payload: { requesterId: string } }
  | { type: 'PLAYER_JOIN'; payload: { playerId: string; name: string; isHost: boolean; participating: boolean } }
  | { type: 'ADD_TOPIC'; payload: { text: string; category: TopicCategory; addedBy: string } }
  | { type: 'SPIN_PLAYER_START'; payload: RoomState }
  | { type: 'SPIN_TOPIC_START'; payload: RoomState };
