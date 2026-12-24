export type SongLanguage = 'EN' | 'INTL' | 'BR';

export interface Song {
  id: string;
  title: string;
  artist: string;
  language: SongLanguage;
  tag?: string; // ex: K-POP, POP, RAP, INDIE, BR
  youtubeUrl?: string;
}

export interface Player {
  id: string;
  nickname: string;
  isHost: boolean;
  joinedAt: number;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  nickname: string;
  text: string;
  timestamp: number;
}

export type GamePhase =
  | 'lobby'
  | 'editor'
  | 'playing'
  | 'champion';

export type VoteStage =
  | 'voting'     // Votes are hidden until everyone votes
  | 'revealed'   // Votes shown; winner clear or tied
  | 'tie_revote' // Sudden death revote
  | 'tie_wheel'; // Animated roulette spinning to break tie

export type TieBreakOption = 'revote' | 'wheel' | 'hostA' | 'hostB';

export interface MatchState {
  roundIndex: number;       // 0 = 128, 1 = 64, 2 = 32, 3 = 16, 4 = 8, 5 = 4, 6 = Final
  matchIndex: number;       // Index inside current round
  songA: Song;
  songB: Song;
  votes: Record<string, 'A' | 'B'>; // playerId -> choice
  nextReady: Record<string, boolean>; // playerId -> clicked "Próxima"
  tieBreakVotes: Record<string, TieBreakOption>; // playerId -> tie-breaker choice
  stage: VoteStage;
  winner?: Song;
  wheelResult?: 'A' | 'B';
  wheelSpinning?: boolean;
}

export interface RoomState {
  roomCode: string;
  hostId: string;
  phase: GamePhase;
  songs: Song[];
  currentRound: Song[];     // Remaining songs in current round (pairs at matchIndex*2)
  nextRound: Song[];        // Winners accumulated for the next round
  roundSize: number;        // 128, 64, 32, 16, 8, 4, 2
  matchIndex: number;       // Current duel index within round
  totalMatchesPlayed: number;
  match: MatchState | null;
  champion: Song | null;
  players: Player[];
  chat: ChatMessage[];
}
