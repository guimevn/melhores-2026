import { useState } from 'react';
import { Check, ExternalLink, Link2, Music2 } from 'lucide-react';
import type { Song } from '../types';
import { extractYouTubeId, getYouTubeEmbedUrl, getYouTubeSearchUrl } from '../utils/youtube';

interface SongCardProps {
  side: 'A' | 'B';
  song: Song;
  selected: boolean;
  revealed: boolean;
  votes: number;
  isWinner: boolean;
  disabled: boolean;
  onVote: () => void;
  onUpdateUrl: (url: string) => void;
}

export function SongCard({
  side,
  song,
  selected,
  revealed,
  votes,
  isWinner,
  disabled,
  onVote,
  onUpdateUrl,
}: SongCardProps) {
  const [editingUrl, setEditingUrl] = useState(false);
  const [urlDraft, setUrlDraft] = useState(song.youtubeUrl || '');
  const videoId = extractYouTubeId(song.youtubeUrl);

  const handleSaveUrl = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUrl(urlDraft.trim());
    setEditingUrl(false);
  };

  return (
    <div
      className="ornate-frame"
      style={{
        flex: 1,
        minWidth: 0,
        borderColor: isWinner || selected ? 'var(--gold)' : 'var(--cream-line)',
        transition: 'border-color 0.25s ease',
      }}
    >
      <span className="ornate-corner tl" />
      <span className="ornate-corner tr" />
      <span className="ornate-corner bl" />
      <span className="ornate-corner br" />
      <div
        className="ornate-frame-inner"
        style={{
          padding: '20px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          height: '100%',
        }}
      >
        {/* Top meta */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span className="font-caps" style={{ fontSize: '0.62rem', color: 'var(--gold)' }}>
            Lado {side}
          </span>
          <span className="font-caps" style={{ fontSize: '0.6rem', color: 'var(--cream-soft)' }}>
            {song.tag || song.language}
          </span>
        </div>

        {/* YouTube embed or clean fallback */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            aspectRatio: '16 / 9',
            border: '1px solid rgba(245,239,230,0.25)',
            background: '#2c060c',
            overflow: 'hidden',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {videoId ? (
            <iframe
              src={getYouTubeEmbedUrl(videoId)}
              title={`${song.artist} - ${song.title}`}
              style={{ width: '100%', height: '100%', border: 0 }}
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div style={{ textAlign: 'center', padding: '16px 14px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
              <Music2 size={26} style={{ color: 'var(--gold)', opacity: 0.7 }} />
              <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--cream-soft)', maxWidth: 260 }}>
                Nenhum link do YouTube colado ainda.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                <a
                  href={getYouTubeSearchUrl(song.title, song.artist)}
                  target="_blank"
                  rel="noreferrer"
                  className="ghost-btn"
                  style={{ padding: '6px 12px', fontSize: '0.6rem', textDecoration: 'none' }}
                >
                  <ExternalLink size={12} />
                  Buscar clipe
                </a>
                <button
                  type="button"
                  onClick={() => setEditingUrl(true)}
                  className="ghost-btn ghost-btn-gold"
                  style={{ padding: '6px 12px', fontSize: '0.6rem' }}
                >
                  <Link2 size={12} />
                  Colar link
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Inline link editor */}
        {editingUrl ? (
          <form onSubmit={handleSaveUrl} style={{ display: 'flex', gap: 6 }}>
            <input
              type="text"
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              placeholder="Cole o link do YouTube..."
              className="vintage-input"
              style={{ padding: '6px 10px', fontSize: '0.88rem' }}
              autoFocus
            />
            <button type="submit" className="ghost-btn ghost-btn-gold" style={{ padding: '6px 10px', fontSize: '0.6rem' }}>
              Salvar
            </button>
            <button
              type="button"
              onClick={() => setEditingUrl(false)}
              className="ghost-btn"
              style={{ padding: '6px 10px', fontSize: '0.6rem' }}
            >
              X
            </button>
          </form>
        ) : (
          videoId && (
            <button
              type="button"
              onClick={() => {
                setUrlDraft(song.youtubeUrl || '');
                setEditingUrl(true);
              }}
              style={{
                alignSelf: 'flex-end',
                background: 'transparent',
                border: 'none',
                color: 'var(--cream-soft)',
                fontSize: '0.78rem',
                cursor: 'pointer',
                padding: 0,
                textDecoration: 'underline',
                fontFamily: 'var(--font-body)',
              }}
            >
              Trocar link do vídeo
            </button>
          )
        )}

        {/* Title & artist */}
        <div style={{ textAlign: 'center', marginTop: 'auto', padding: '6px 0' }}>
          <h3 style={{ margin: 0, fontFamily: 'var(--font-body)', fontSize: '1.45rem', fontWeight: 600, color: 'var(--cream)', lineHeight: 1.2 }}>
            {song.title}
          </h3>
          <p className="font-caps" style={{ margin: '6px 0 0', fontSize: '0.66rem', color: 'var(--gold)' }}>
            {song.artist}
          </p>
        </div>

        {/* Vote reveal count */}
        {revealed && (
          <div style={{ textAlign: 'center', padding: '6px 0', borderTop: '1px solid rgba(245,239,230,0.18)', borderBottom: '1px solid rgba(245,239,230,0.18)' }}>
            <span className="font-caps" style={{ fontSize: '0.76rem', color: isWinner ? 'var(--gold)' : 'var(--cream)' }}>
              {votes} {votes === 1 ? 'voto' : 'votos'}
              {isWinner ? ' · Venceu' : ''}
            </span>
          </div>
        )}

        {/* Vote button */}
        <button
          type="button"
          onClick={onVote}
          disabled={disabled}
          className={`ghost-btn ${selected ? 'ghost-btn-gold ghost-btn-active' : 'ghost-btn-gold'}`}
          style={{ width: '100%', padding: '12px 16px' }}
        >
          {selected && <Check size={14} />}
          {selected ? 'Voto registrado' : `Votar no Lado ${side}`}
        </button>
      </div>
    </div>
  );
}
