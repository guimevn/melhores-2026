import { useMemo, useState } from 'react';
import { Play, Plus, Search, Trash2, ArrowLeft } from 'lucide-react';
import type { Song, SongLanguage } from '../types';
import { OrnateFrame } from './OrnateFrame';

interface SongEditorProps {
  songs: Song[];
  onChange: (songs: Song[]) => void;
  onBack: () => void;
  onStart: () => void;
}

export function SongEditor({ songs, onChange, onBack, onStart }: SongEditorProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | SongLanguage>('ALL');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [language, setLanguage] = useState<SongLanguage>('EN');
  const [youtubeUrl, setYoutubeUrl] = useState('');

  const filtered = useMemo(() => {
    return songs.filter((s) => {
      if (filter !== 'ALL' && s.language !== filter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return s.title.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q);
    });
  }, [songs, search, filter]);

  const counts = useMemo(() => {
    return songs.reduce(
      (acc, s) => {
        acc[s.language]++;
        return acc;
      },
      { EN: 0, INTL: 0, BR: 0 }
    );
  }, [songs]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !artist.trim()) return;
    const newSong: Song = {
      id: `custom-${Date.now()}`,
      title: title.trim(),
      artist: artist.trim(),
      language,
      tag: language === 'BR' ? 'BR' : language === 'INTL' ? 'INTL' : 'CUSTOM',
      youtubeUrl: youtubeUrl.trim() || undefined,
    };
    onChange([newSong, ...songs]);
    setTitle('');
    setArtist('');
    setYoutubeUrl('');
  };

  const handleRemove = (id: string) => {
    onChange(songs.filter((s) => s.id !== id));
  };

  const canStart = songs.length === 128 || songs.length >= 2;

  return (
    <div style={{ maxWidth: 920, margin: '0 auto', padding: '24px 16px 64px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
        <button type="button" onClick={onBack} className="ghost-btn">
          <ArrowLeft size={13} /> Voltar
        </button>
        <div className="font-caps" style={{ fontSize: '0.68rem', color: 'var(--gold)' }}>
          {songs.length} músicas · EN {counts.EN} · INTL {counts.INTL} · BR {counts.BR}
        </div>
        <button
          type="button"
          onClick={onStart}
          disabled={!canStart}
          className="ghost-btn ghost-btn-gold"
        >
          <Play size={13} /> Embaralhar e começar
        </button>
      </div>

      <OrnateFrame>
        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <h2 className="font-script" style={{ fontSize: '2.8rem', margin: 0 }}>
            Curadoria do Almanaque
          </h2>
          <p style={{ margin: '6px 0 0', color: 'var(--cream-soft)', fontSize: '1.02rem' }}>
            Adicione links do YouTube, troque ou remova faixas antes de sortear a chave.
          </p>
        </div>

        {/* Add song form */}
        <form
          onSubmit={handleAdd}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: 10,
            paddingBottom: 20,
            borderBottom: '1px solid rgba(245,239,230,0.2)',
            marginBottom: 18,
          }}
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Nome da música"
            className="vintage-input"
            required
          />
          <input
            type="text"
            value={artist}
            onChange={(e) => setArtist(e.target.value)}
            placeholder="Artista"
            className="vintage-input"
            required
          />
          <input
            type="text"
            value={youtubeUrl}
            onChange={(e) => setYoutubeUrl(e.target.value)}
            placeholder="Link do YouTube (opcional)"
            className="vintage-input"
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as SongLanguage)}
              className="vintage-input"
              style={{ width: 92 }}
            >
              <option value="EN">EN</option>
              <option value="INTL">INTL</option>
              <option value="BR">BR</option>
            </select>
            <button type="submit" className="ghost-btn ghost-btn-gold" style={{ flex: 1 }}>
              <Plus size={14} /> Add
            </button>
          </div>
        </form>

        {/* Search & filter */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 16 }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
            <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--cream-soft)' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar música ou artista..."
              className="vintage-input"
              style={{ paddingLeft: 34 }}
            />
          </div>
          {(['ALL', 'EN', 'INTL', 'BR'] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setFilter(lang)}
              className={`ghost-btn ${filter === lang ? 'ghost-btn-gold ghost-btn-active' : ''}`}
              style={{ padding: '8px 14px', fontSize: '0.62rem' }}
            >
              {lang === 'ALL' ? 'Todas' : lang}
            </button>
          ))}
        </div>

        {/* List */}
        <div style={{ maxHeight: 420, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, paddingRight: 4 }}>
          {filtered.map((song) => (
            <div
              key={song.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '8px 12px',
                border: '1px solid rgba(245,239,230,0.16)',
                background: 'rgba(40,6,12,0.45)',
              }}
            >
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: '1.05rem', color: 'var(--cream)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {song.title} <span style={{ color: 'var(--gold)', fontSize: '0.92rem' }}>— {song.artist}</span>
                </div>
              </div>
              <span className="font-caps" style={{ fontSize: '0.56rem', color: 'var(--cream-soft)' }}>
                {song.language}
              </span>
              <button
                type="button"
                onClick={() => handleRemove(song.id)}
                aria-label={`Remover ${song.title}`}
                style={{ background: 'transparent', border: 'none', color: 'var(--cream-soft)', cursor: 'pointer', padding: 4, display: 'flex' }}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </OrnateFrame>
    </div>
  );
}
