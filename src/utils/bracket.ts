import type { Song } from '../types';

export function shuffleSongs<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getRoundLabel(roundSize: number): string {
  switch (roundSize) {
    case 128: return 'Primeira Fase';
    case 64: return '64avos de Final';
    case 32: return '16avos de Final';
    case 16: return 'Oitavas de Final';
    case 8: return 'Quartas de Final';
    case 4: return 'Semifinal';
    case 2: return 'Grande Final';
    default: return `Rodada de ${roundSize}`;
  }
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function countVotes(votes: Record<string, 'A' | 'B'>): { a: number; b: number; total: number } {
  let a = 0;
  let b = 0;
  for (const choice of Object.values(votes)) {
    if (choice === 'A') a++;
    if (choice === 'B') b++;
  }
  return { a, b, total: a + b };
}

export function createMatch(roundSize: number, currentRound: Song[], matchIndex: number) {
  const songA = currentRound[matchIndex * 2];
  const songB = currentRound[matchIndex * 2 + 1];
  if (!songA || !songB) return null;

  return {
    roundIndex: Math.log2(128 / roundSize),
    matchIndex,
    songA,
    songB,
    votes: {},
    nextReady: {},
    tieBreakVotes: {},
    stage: 'voting' as const,
  };
}
