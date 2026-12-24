import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Check, Dices, Edit3, Eye, Play, RotateCcw, Users, ArrowRight, Crown } from 'lucide-react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { DEFAULT_SONGS_2026 } from './data/songs2026';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import type { ChatMessage, Player, RoomState, Song, TieBreakOption } from './types';
import { countVotes, createMatch, generateRoomCode, getRoundLabel, shuffleSongs } from './utils/bracket';
import { CornerChat } from './components/CornerChat';
import { OrnateFrame, StarFour } from './components/OrnateFrame';
import { SongCard } from './components/SongCard';
import { SongEditor } from './components/SongEditor';

function getInitialRoomFromUrl(): string {
  const params = new URLSearchParams(window.location.search);
  return (params.get('room') || '').toUpperCase().slice(0, 6);
}

function getOrCreatePlayerId(): string {
  const key = 'almanaque-2026-player-id';
  let id = sessionStorage.getItem(key);
  if (!id) {
    id = `p-${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(key, id);
  }
  return id;
}

export function App() {
  const playerId = useMemo(() => getOrCreatePlayerId(), []);
  const [nickname, setNickname] = useState(() => localStorage.getItem('almanaque-2026-nick') || '');
  const [roomCodeInput, setRoomCodeInput] = useState(() => getInitialRoomFromUrl());
  const [joinedRoom, setJoinedRoom] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [room, setRoom] = useState<RoomState | null>(null);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const isHost = room ? room.hostId === playerId : false;

  const broadcastState = useCallback((next: RoomState) => {
    setRoom(next);
    if (channelRef.current && isSupabaseConfigured) {
      channelRef.current.send({
        type: 'broadcast',
        event: 'state',
        payload: next,
      });
    }
  }, []);

  // Connect to Supabase Realtime channel when joined
  useEffect(() => {
    if (!joinedRoom || !supabase || !isSupabaseConfigured) return;

    const channel = supabase.channel(`room:${joinedRoom}`, {
      config: { presence: { key: playerId } },
    });

    channel
      .on('broadcast', { event: 'state' }, ({ payload }) => {
        if (payload) setRoom(payload as RoomState);
      })
      .on('broadcast', { event: 'vote' }, ({ payload }) => {
        const { voterId, choice } = payload as { voterId: string; choice: 'A' | 'B' };
        setRoom((prev) => {
          if (!prev || !prev.match) return prev;
          if (prev.match.stage !== 'voting' && prev.match.stage !== 'tie_revote') return prev;
          const nextVotes = { ...prev.match.votes, [voterId]: choice };
          return { ...prev, match: { ...prev.match, votes: nextVotes } };
        });
      })
      .on('broadcast', { event: 'next_ready' }, ({ payload }) => {
        const { voterId, ready } = payload as { voterId: string; ready: boolean };
        setRoom((prev) => {
          if (!prev || !prev.match) return prev;
          const nextReady = { ...prev.match.nextReady };
          if (ready) nextReady[voterId] = true;
          else delete nextReady[voterId];
          return { ...prev, match: { ...prev.match, nextReady } };
        });
      })
      .on('broadcast', { event: 'tie_break_vote' }, ({ payload }) => {
        const { voterId, option } = payload as { voterId: string; option: TieBreakOption | null };
        setRoom((prev) => {
          if (!prev || !prev.match) return prev;
          const nextTb = { ...prev.match.tieBreakVotes };
          if (option) nextTb[voterId] = option;
          else delete nextTb[voterId];
          return { ...prev, match: { ...prev.match, tieBreakVotes: nextTb } };
        });
      })
      .on('broadcast', { event: 'chat' }, ({ payload }) => {
        const msg = payload as ChatMessage;
        setRoom((prev) => (prev ? { ...prev, chat: [...prev.chat, msg] } : prev));
      })
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const onlinePlayers: Player[] = [];
        Object.values(state).forEach((entries) => {
          const entry = entries[0] as unknown as Player | undefined;
          if (entry?.id) onlinePlayers.push(entry);
        });
        setRoom((prev) => (prev ? { ...prev, players: onlinePlayers } : prev));
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            id: playerId,
            nickname: nickname.trim() || 'Convidado',
            isHost,
            joinedAt: Date.now(),
          });
        }
      });

    channelRef.current = channel;
    return () => {
      channel.unsubscribe();
      channelRef.current = null;
    };
  }, [joinedRoom, playerId, nickname, isHost]);

  const handleCreateRoom = () => {
    const cleanNick = nickname.trim() || 'Anfitrião';
    localStorage.setItem('almanaque-2026-nick', cleanNick);
    setNickname(cleanNick);
    const code = generateRoomCode();
    const initial: RoomState = {
      roomCode: code,
      hostId: playerId,
      phase: 'lobby',
      songs: DEFAULT_SONGS_2026,
      currentRound: [],
      nextRound: [],
      roundSize: 128,
      matchIndex: 0,
      totalMatchesPlayed: 0,
      match: null,
      champion: null,
      players: [{ id: playerId, nickname: cleanNick, isHost: true, joinedAt: Date.now() }],
      chat: [],
    };
    window.history.replaceState({}, '', `?room=${code}`);
    setRoom(initial);
    setJoinedRoom(code);
  };

  const handleJoinRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const code = roomCodeInput.trim().toUpperCase();
    const cleanNick = nickname.trim() || 'Convidado';
    if (!code) return;
    localStorage.setItem('almanaque-2026-nick', cleanNick);
    setNickname(cleanNick);
    window.history.replaceState({}, '', `?room=${code}`);
    setJoinedRoom(code);
    setRoom({
      roomCode: code,
      hostId: isSupabaseConfigured ? '' : playerId,
      phase: 'lobby',
      songs: DEFAULT_SONGS_2026,
      currentRound: [],
      nextRound: [],
      roundSize: 128,
      matchIndex: 0,
      totalMatchesPlayed: 0,
      match: null,
      champion: null,
      players: [{ id: playerId, nickname: cleanNick, isHost: !isSupabaseConfigured, joinedAt: Date.now() }],
      chat: [],
    });
  };

  const handleCopyInvite = async () => {
    if (!room) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${room.roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const handleStartBracket = () => {
    if (!room) return;
    const shuffled = shuffleSongs(room.songs);
    // Keep even count (use up to 128, nearest power of 2 <= length)
    let size = 2;
    while (size * 2 <= shuffled.length && size * 2 <= 128) size *= 2;
    const pool = shuffled.slice(0, size);
    const firstMatch = createMatch(size, pool, 0);
    broadcastState({
      ...room,
      phase: 'playing',
      currentRound: pool,
      nextRound: [],
      roundSize: size,
      matchIndex: 0,
      totalMatchesPlayed: 0,
      match: firstMatch,
      champion: null,
    });
  };

  const handleVote = (choice: 'A' | 'B') => {
    if (!room || !room.match) return;
    if (room.match.stage !== 'voting' && room.match.stage !== 'tie_revote') return;
    const playerCount = Math.max(room.players.length, 1);
    const alreadyAllVoted = Object.keys(room.match.votes).length >= playerCount;
    // Enquanto nem todos votaram, pode trocar de ideia livremente. Depois que todos votam, trava.
    if (alreadyAllVoted) return;

    const nextVotes = { ...room.match.votes, [playerId]: choice };
    const nextRoom: RoomState = {
      ...room,
      match: { ...room.match, votes: nextVotes },
    };
    setRoom(nextRoom);

    if (channelRef.current && isSupabaseConfigured) {
      channelRef.current.send({
        type: 'broadcast',
        event: 'vote',
        payload: { voterId: playerId, choice },
      });
    }
  };

  const handleReveal = () => {
    if (!room || !room.match) return;
    const playerCount = Math.max(room.players.length, 1);
    if (Object.keys(room.match.votes).length < playerCount) return;

    const { a, b } = countVotes(room.match.votes);
    const winner = a > b ? room.match.songA : b > a ? room.match.songB : undefined;
    broadcastState({
      ...room,
      match: { ...room.match, stage: 'revealed', winner, tieBreakVotes: {}, nextReady: {} },
    });
  };

  const handleStartRevote = () => {
    if (!room || !room.match) return;
    broadcastState({
      ...room,
      match: { ...room.match, votes: {}, tieBreakVotes: {}, nextReady: {}, stage: 'tie_revote', winner: undefined },
    });
  };

  const handleSpinWheel = () => {
    if (!room || !room.match) return;
    const result: 'A' | 'B' = Math.random() < 0.5 ? 'A' : 'B';
    const spinningState: RoomState = {
      ...room,
      match: { ...room.match, stage: 'tie_wheel', wheelSpinning: true, wheelResult: result, tieBreakVotes: {} },
    };
    broadcastState(spinningState);

    setTimeout(() => {
      const winner = result === 'A' ? spinningState.match!.songA : spinningState.match!.songB;
      broadcastState({
        ...spinningState,
        match: { ...spinningState.match!, stage: 'revealed', wheelSpinning: false, winner, nextReady: {} },
      });
    }, 1800);
  };

  const handleHostPick = (side: 'A' | 'B') => {
    if (!room || !room.match) return;
    const winner = side === 'A' ? room.match.songA : room.match.songB;
    broadcastState({
      ...room,
      match: { ...room.match, stage: 'revealed', winner, tieBreakVotes: {}, nextReady: {} },
    });
  };

  const handleTieBreakVote = (option: TieBreakOption) => {
    if (!room || !room.match) return;
    const current = room.match.tieBreakVotes[playerId];
    const nextOption: TieBreakOption | null = current === option ? null : option;

    const nextTb = { ...room.match.tieBreakVotes };
    if (nextOption) nextTb[playerId] = nextOption;
    else delete nextTb[playerId];

    const updatedMatch = { ...room.match, tieBreakVotes: nextTb };
    setRoom({ ...room, match: updatedMatch });

    if (channelRef.current && isSupabaseConfigured) {
      channelRef.current.send({
        type: 'broadcast',
        event: 'tie_break_vote',
        payload: { voterId: playerId, option: nextOption },
      });
    }

    // Executa automaticamente apenas com maioria estrita (> metade dos jogadores)
    const playerCount = Math.max(room.players.length, 1);
    const tally: Record<TieBreakOption, number> = { revote: 0, wheel: 0, hostA: 0, hostB: 0 };
    Object.values(nextTb).forEach((v) => { tally[v]++; });
    const majorityNeeded = Math.floor(playerCount / 2) + 1;

    if (tally.revote >= majorityNeeded) handleStartRevote();
    else if (tally.wheel >= majorityNeeded) handleSpinWheel();
    else if (tally.hostA >= majorityNeeded) handleHostPick('A');
    else if (tally.hostB >= majorityNeeded) handleHostPick('B');
  };

  const handleToggleNextReady = () => {
    if (!room || !room.match || !room.match.winner) return;
    const isNowReady = !room.match.nextReady[playerId];
    const nextReady = { ...room.match.nextReady };
    if (isNowReady) nextReady[playerId] = true;
    else delete nextReady[playerId];

    setRoom({ ...room, match: { ...room.match, nextReady } });

    if (channelRef.current && isSupabaseConfigured) {
      channelRef.current.send({
        type: 'broadcast',
        event: 'next_ready',
        payload: { voterId: playerId, ready: isNowReady },
      });
    }

    const playerCount = Math.max(room.players.length, 1);
    if (Object.keys(nextReady).length >= playerCount) {
      handleNextMatch();
    }
  };

  const handleNextMatch = () => {
    if (!room || !room.match || !room.match.winner) return;
    const updatedNextRound = [...room.nextRound, room.match.winner];
    const nextMatchIndex = room.matchIndex + 1;
    const matchesInRound = room.currentRound.length / 2;

    if (nextMatchIndex < matchesInRound) {
      broadcastState({
        ...room,
        nextRound: updatedNextRound,
        matchIndex: nextMatchIndex,
        totalMatchesPlayed: room.totalMatchesPlayed + 1,
        match: createMatch(room.roundSize, room.currentRound, nextMatchIndex),
      });
      return;
    }

    // Round finished
    if (updatedNextRound.length === 1) {
      broadcastState({
        ...room,
        nextRound: [],
        totalMatchesPlayed: room.totalMatchesPlayed + 1,
        match: null,
        champion: updatedNextRound[0],
        phase: 'champion',
      });
      return;
    }

    const nextRoundPool = shuffleSongs(updatedNextRound);
    const nextSize = nextRoundPool.length;
    broadcastState({
      ...room,
      currentRound: nextRoundPool,
      nextRound: [],
      roundSize: nextSize,
      matchIndex: 0,
      totalMatchesPlayed: room.totalMatchesPlayed + 1,
      match: createMatch(nextSize, nextRoundPool, 0),
    });
  };

  const handleUpdateSongUrl = (songId: string, url: string) => {
    if (!room) return;
    const update = (s: Song) => (s.id === songId ? { ...s, youtubeUrl: url || undefined } : s);
    broadcastState({
      ...room,
      songs: room.songs.map(update),
      currentRound: room.currentRound.map(update),
      nextRound: room.nextRound.map(update),
      match: room.match
        ? {
            ...room.match,
            songA: update(room.match.songA),
            songB: update(room.match.songB),
          }
        : null,
    });
  };

  const handleSendChat = (text: string) => {
    if (!room) return;
    const msg: ChatMessage = {
      id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      playerId,
      nickname: nickname.trim() || 'Convidado',
      text,
      timestamp: Date.now(),
    };
    setRoom((prev) => (prev ? { ...prev, chat: [...prev.chat, msg] } : prev));
    if (channelRef.current && isSupabaseConfigured) {
      channelRef.current.send({
        type: 'broadcast',
        event: 'chat',
        payload: msg,
      });
    }
  };

  // ── 1. ENTRY SCREEN (NO ROOM) ─────────────────────────────────────────────
  if (!room) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '32px 16px',
        }}
      >
        <div style={{ width: '100%', maxWidth: 460 }}>
          <OrnateFrame innerClassName="entry-card">
            <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div className="ornament-divider">
                <StarFour size={10} />
                <span className="font-caps" style={{ fontSize: '0.62rem', color: 'var(--gold)' }}>
                  Almanaque de Fim de Ano
                </span>
                <StarFour size={10} />
              </div>

              <div>
                <h1 className="font-script" style={{ fontSize: 'clamp(3rem, 9vw, 4.2rem)', margin: 0 }}>
                  Melhores de 2026
                </h1>
                <p style={{ margin: '10px auto 0', maxWidth: 320, fontSize: '1.08rem', color: 'var(--cream-soft)', lineHeight: 1.4 }}>
                  128 músicas em chave mata-mata para decidir com os amigos a trilha sonora do ano.
                </p>
              </div>

              <div className="ornament-divider">
                <span className="diamond" />
                <span className="diamond-filled" />
                <span className="diamond" />
              </div>

              <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 12 }}>
                <label className="font-caps" style={{ fontSize: '0.62rem', color: 'var(--gold)' }}>
                  Seu apelido
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="Ex: Lucas, Bia, João..."
                    maxLength={24}
                    className="vintage-input"
                    style={{ marginTop: 6 }}
                  />
                </label>

                <button
                  type="button"
                  onClick={handleCreateRoom}
                  className="ghost-btn ghost-btn-gold"
                  style={{ width: '100%', padding: '12px 18px', marginTop: 4 }}
                >
                  Criar nova sala
                </button>
              </div>

              <div className="ornament-divider" style={{ margin: '4px 0' }}>
                <span className="font-caps" style={{ fontSize: '0.58rem', color: 'var(--cream-soft)' }}>ou entrar</span>
              </div>

              <form onSubmit={handleJoinRoom} style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  placeholder="CÓDIGO DA SALA"
                  maxLength={6}
                  className="vintage-input"
                  style={{ textAlign: 'center', letterSpacing: '0.2em', fontFamily: 'var(--font-serif-caps)', fontSize: '0.88rem' }}
                />
                <button type="submit" className="ghost-btn" style={{ padding: '10px 18px' }}>
                  Entrar
                </button>
              </form>

              {!isSupabaseConfigured && (
                <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--cream-soft)', fontStyle: 'italic' }}>
                  Modo local ativo (adicione as chaves do Supabase no .env para sincronizar em grupo).
                </p>
              )}
            </div>
          </OrnateFrame>
        </div>
      </div>
    );
  }

  // ── 2. EDITOR SCREEN ──────────────────────────────────────────────────────
  if (room.phase === 'editor') {
    return (
      <>
        <SongEditor
          songs={room.songs}
          onChange={(songs) => broadcastState({ ...room, songs })}
          onBack={() => broadcastState({ ...room, phase: 'lobby' })}
          onStart={handleStartBracket}
        />
        <CornerChat messages={room.chat} nickname={nickname} onSend={handleSendChat} />
      </>
    );
  }

  // ── 3. CHAMPION SCREEN ────────────────────────────────────────────────────
  if (room.phase === 'champion' && room.champion) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '32px 16px' }}>
        <div style={{ width: '100%', maxWidth: 560 }}>
          <OrnateFrame>
            <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
              <Crown size={28} style={{ color: 'var(--gold)' }} />
              <div className="ornament-divider" style={{ width: '100%' }}>
                <StarFour size={9} />
                <span className="font-caps" style={{ fontSize: '0.64rem', color: 'var(--gold)' }}>
                  Melhor Música de 2026
                </span>
                <StarFour size={9} />
              </div>
              <h1 className="font-script" style={{ fontSize: 'clamp(2.8rem, 8vw, 4.2rem)', margin: '6px 0 0' }}>
                {room.champion.title}
              </h1>
              <p className="font-caps" style={{ margin: 0, fontSize: '0.86rem', color: 'var(--gold)' }}>
                {room.champion.artist}
              </p>
              <div className="ornament-divider" style={{ width: '100%', margin: '6px 0' }}>
                <span className="diamond" />
                <span className="diamond-filled" />
                <span className="diamond" />
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
                <button type="button" onClick={handleStartBracket} className="ghost-btn ghost-btn-gold">
                  <RotateCcw size={13} /> Jogar novamente
                </button>
                <button type="button" onClick={() => broadcastState({ ...room, phase: 'editor' })} className="ghost-btn">
                  <Edit3 size={13} /> Editar lista
                </button>
              </div>
            </div>
          </OrnateFrame>
        </div>
        <CornerChat messages={room.chat} nickname={nickname} onSend={handleSendChat} />
      </div>
    );
  }

  // ── 4. LOBBY SCREEN ───────────────────────────────────────────────────────
  if (room.phase === 'lobby') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '32px 16px' }}>
        <div style={{ width: '100%', maxWidth: 560 }}>
          <OrnateFrame>
            <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div className="ornament-divider">
                <span className="diamond" />
                <span className="font-caps" style={{ fontSize: '0.62rem', color: 'var(--gold)' }}>
                  Sala {room.roomCode}
                </span>
                <span className="diamond" />
              </div>

              <h1 className="font-script" style={{ fontSize: 'clamp(2.6rem, 8vw, 3.8rem)', margin: 0 }}>
                Sala de Espera
              </h1>

              <p style={{ margin: 0, color: 'var(--cream-soft)', fontSize: '1.06rem' }}>
                Sem tempo para votar — escute com calma, vote em segredo e revele juntos.
              </p>

              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" onClick={handleCopyInvite} className="ghost-btn">
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  {copied ? 'Link copiado' : 'Copiar convite'}
                </button>
                <span className="ghost-btn" style={{ cursor: 'default', borderColor: 'rgba(229,193,133,0.35)' }}>
                  <Users size={13} />
                  {room.players.length} {room.players.length === 1 ? 'pessoa' : 'pessoas'}
                </span>
              </div>

              <div
                style={{
                  borderTop: '1px solid rgba(245,239,230,0.2)',
                  borderBottom: '1px solid rgba(245,239,230,0.2)',
                  padding: '14px 8px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  gap: 10,
                }}
              >
                {room.players.map((p) => (
                  <span
                    key={p.id}
                    className="font-caps"
                    style={{
                      fontSize: '0.62rem',
                      padding: '5px 12px',
                      border: '1px solid rgba(229,193,133,0.45)',
                      color: p.id === room.hostId ? 'var(--gold)' : 'var(--cream)',
                    }}
                  >
                    {p.nickname}
                    {p.id === room.hostId ? ' · Host' : ''}
                  </span>
                ))}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12 }}>
                <button
                  type="button"
                  onClick={() => broadcastState({ ...room, phase: 'editor' })}
                  className="ghost-btn"
                >
                  <Edit3 size={13} /> Editar lista ({room.songs.length})
                </button>
                <button
                  type="button"
                  onClick={handleStartBracket}
                  className="ghost-btn ghost-btn-gold"
                >
                  <Play size={13} /> Começar chave
                </button>
              </div>
            </div>
          </OrnateFrame>
        </div>
        <CornerChat messages={room.chat} nickname={nickname} onSend={handleSendChat} />
      </div>
    );
  }

  // ── 5. PLAYING SCREEN (DUEL) ──────────────────────────────────────────────
  const match = room.match!;
  const myVote = match.votes[playerId];
  const counts = countVotes(match.votes);
  const playerCount = Math.max(room.players.length, 1);
  const allVoted = counts.total >= playerCount;
  const revealed = match.stage === 'revealed';
  const isTie = revealed && counts.a === counts.b && !match.winner;
  const totalInRound = room.currentRound.length / 2;
  const voteLocked = revealed || match.stage === 'tie_wheel' || allVoted;

  const myTbVote = match.tieBreakVotes[playerId];
  const tbTally: Record<TieBreakOption, number> = { revote: 0, wheel: 0, hostA: 0, hostB: 0 };
  Object.values(match.tieBreakVotes).forEach((v) => { tbTally[v]++; });
  const tbTotal = Object.keys(match.tieBreakVotes).length;
  const majorityNeeded = Math.floor(playerCount / 2) + 1;
  const tbValues = Object.values(tbTally).filter((v) => v > 0);
  const tbIsTied = tbTotal >= playerCount && Math.max(...tbValues, 0) < majorityNeeded;

  const myNextReady = Boolean(match.nextReady[playerId]);
  const nextReadyCount = Object.keys(match.nextReady).length;

  return (
    <div style={{ maxWidth: 1120, margin: '0 auto', padding: '20px 16px 80px' }}>
      {/* Minimal header */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 20,
          paddingBottom: 12,
          borderBottom: '1px solid rgba(245,239,230,0.18)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="font-script" style={{ fontSize: '2rem', lineHeight: 1 }}>
            2026
          </span>
          <span className="diamond" />
          <span className="font-caps" style={{ fontSize: '0.66rem', color: 'var(--gold)' }}>
            {getRoundLabel(room.roundSize)}
          </span>
          <span className="font-caps" style={{ fontSize: '0.62rem', color: 'var(--cream-soft)' }}>
            Duelo {room.matchIndex + 1} / {totalInRound}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="font-caps" style={{ fontSize: '0.6rem', color: 'var(--cream-soft)' }}>
            {counts.total} / {Math.max(room.players.length, 1)} votos
          </span>
          <button type="button" onClick={handleCopyInvite} className="ghost-btn" style={{ padding: '6px 12px', fontSize: '0.6rem' }}>
            {copied ? <Check size={12} /> : <Copy size={12} />}
            {room.roomCode}
          </button>
        </div>
      </header>

      {/* Duel cards + central VS diamond */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'stretch',
          gap: 18,
          flexWrap: 'wrap',
          justifyContent: 'center',
          position: 'relative',
        }}
      >
        <SongCard
          side="A"
          song={match.songA}
          selected={myVote === 'A'}
          revealed={revealed}
          votes={counts.a}
          isWinner={match.winner?.id === match.songA.id}
          disabled={voteLocked}
          onVote={() => handleVote('A')}
          onUpdateUrl={(url) => handleUpdateSongUrl(match.songA.id, url)}
        />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '4px 0' }}>
          <div className={`vs-diamond ${match.stage === 'tie_wheel' ? 'wheel-spinning' : ''}`}>
            <span>{match.stage === 'tie_revote' ? 'EMP' : 'VS'}</span>
          </div>
        </div>

        <SongCard
          side="B"
          song={match.songB}
          selected={myVote === 'B'}
          revealed={revealed}
          votes={counts.b}
          isWinner={match.winner?.id === match.songB.id}
          disabled={voteLocked}
          onVote={() => handleVote('B')}
          onUpdateUrl={(url) => handleUpdateSongUrl(match.songB.id, url)}
        />
      </div>

      {/* Controls */}
      <div
        style={{
          marginTop: 22,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 12,
          textAlign: 'center',
        }}
      >
        {match.stage === 'voting' && (
          <>
            <p style={{ margin: 0, color: 'var(--cream-soft)', fontSize: '0.98rem' }}>
              {allVoted
                ? 'Todos votaram — votos travados e prontos para revelar.'
                : `Você pode trocar seu voto até todos votarem (${counts.total}/${playerCount}).`}
            </p>
            <button
              type="button"
              onClick={handleReveal}
              disabled={!allVoted}
              className="ghost-btn ghost-btn-gold"
            >
              <Eye size={14} /> {allVoted ? 'Revelar votos' : `Aguardando (${counts.total}/${playerCount})`}
            </button>
          </>
        )}

        {match.stage === 'tie_revote' && (
          <>
            <p className="font-caps" style={{ margin: 0, fontSize: '0.68rem', color: 'var(--gold)' }}>
              {allVoted
                ? 'Todos revotaram — pronto para revelar.'
                : `Morte súbita — vote novamente (${counts.total}/${playerCount})`}
            </p>
            <button
              type="button"
              onClick={handleReveal}
              disabled={!allVoted}
              className="ghost-btn ghost-btn-gold"
            >
              <Eye size={14} /> {allVoted ? 'Revelar desempate' : `Aguardando (${counts.total}/${playerCount})`}
            </button>
          </>
        )}

        {match.stage === 'tie_wheel' && (
          <p className="font-caps" style={{ margin: 0, fontSize: '0.72rem', color: 'var(--gold)' }}>
            Girando a roleta de desempate...
          </p>
        )}

        {isTie && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <p className="font-caps" style={{ margin: 0, fontSize: '0.72rem', color: 'var(--gold)' }}>
              Empate ({counts.a} × {counts.b}) — Maioria necessária ({majorityNeeded} de {playerCount})
            </p>
            {tbIsTied && (
              <p style={{ margin: 0, fontSize: '0.96rem', color: 'var(--cream)' }}>
                Empate na escolha do desempate — deselecione ou troque sua opção.
              </p>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => handleTieBreakVote('revote')}
                className={`ghost-btn ${myTbVote === 'revote' ? 'ghost-btn-gold ghost-btn-active' : ''}`}
              >
                <RotateCcw size={13} /> Revotar ({tbTally.revote})
              </button>
              <button
                type="button"
                onClick={() => handleTieBreakVote('wheel')}
                className={`ghost-btn ${myTbVote === 'wheel' ? 'ghost-btn-gold ghost-btn-active' : 'ghost-btn-gold'}`}
              >
                <Dices size={13} /> Roleta ({tbTally.wheel})
              </button>
              <button
                type="button"
                onClick={() => handleTieBreakVote('hostA')}
                className={`ghost-btn ${myTbVote === 'hostA' ? 'ghost-btn-gold ghost-btn-active' : ''}`}
              >
                Host: Lado A ({tbTally.hostA})
              </button>
              <button
                type="button"
                onClick={() => handleTieBreakVote('hostB')}
                className={`ghost-btn ${myTbVote === 'hostB' ? 'ghost-btn-gold ghost-btn-active' : ''}`}
              >
                Host: Lado B ({tbTally.hostB})
              </button>
            </div>
            <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--cream-soft)', fontStyle: 'italic' }}>
              Clique novamente na sua escolha para deselecionar.
            </p>
          </div>
        )}

        {revealed && match.winner && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <p style={{ margin: 0, fontSize: '1.15rem', color: 'var(--gold)' }}>
              Vencedora: <strong style={{ color: 'var(--cream)' }}>{match.winner.title}</strong>
            </p>
            <button
              type="button"
              onClick={handleToggleNextReady}
              className={`ghost-btn ${myNextReady ? 'ghost-btn-gold ghost-btn-active' : 'ghost-btn-gold'}`}
            >
              {myNextReady ? <Check size={14} /> : <ArrowRight size={14} />}
              {myNextReady
                ? `Pronto (${nextReadyCount}/${playerCount}) — clique p/ cancelar`
                : `Próximo duelo (${nextReadyCount}/${playerCount})`}
            </button>
          </div>
        )}
      </div>

      <CornerChat messages={room.chat} nickname={nickname} onSend={handleSendChat} />
    </div>
  );
}

export default App;
