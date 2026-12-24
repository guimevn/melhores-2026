import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import type { ChatMessage } from '../types';

interface CornerChatProps {
  messages: ChatMessage[];
  nickname: string;
  onSend: (text: string) => void;
}

export function CornerChat({ messages, nickname, onSend }: CornerChatProps) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [seenCount, setSeenCount] = useState(messages.length);
  const endRef = useRef<HTMLDivElement | null>(null);

  const unread = open ? 0 : Math.max(0, messages.length - seenCount);

  useEffect(() => {
    if (open) {
      setSeenCount(messages.length);
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setText('');
  };

  return (
    <div style={{ position: 'fixed', right: 20, bottom: 20, zIndex: 40 }}>
      {open ? (
        <div
          className="ornate-frame"
          style={{
            width: 'min(320px, calc(100vw - 40px))',
            background: '#380910',
            boxShadow: '0 16px 40px rgba(0,0,0,0.45)',
          }}
        >
          <span className="ornate-corner tl" />
          <span className="ornate-corner tr" />
          <span className="ornate-corner bl" />
          <span className="ornate-corner br" />
          <div style={{ border: '1px solid rgba(229,193,133,0.32)', display: 'flex', flexDirection: 'column', height: 360 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 14px',
                borderBottom: '1px solid rgba(245,239,230,0.22)',
              }}
            >
              <span className="font-caps" style={{ fontSize: '0.68rem', color: 'var(--gold)' }}>
                Conversa da Sala
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar conversa"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--cream-soft)',
                  cursor: 'pointer',
                  padding: 2,
                  display: 'flex',
                }}
              >
                <X size={15} />
              </button>
            </div>

            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: '12px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              {messages.length === 0 ? (
                <p style={{ margin: 'auto', textAlign: 'center', color: 'var(--cream-soft)', fontSize: '0.95rem', fontStyle: 'italic' }}>
                  Nenhuma mensagem ainda.
                </p>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.nickname === nickname;
                  return (
                    <div
                      key={msg.id}
                      style={{
                        alignSelf: isMine ? 'flex-end' : 'flex-start',
                        maxWidth: '88%',
                        borderLeft: isMine ? 'none' : '1px solid rgba(229,193,133,0.45)',
                        borderRight: isMine ? '1px solid rgba(229,193,133,0.65)' : 'none',
                        padding: '2px 10px',
                      }}
                    >
                      <div className="font-caps" style={{ fontSize: '0.56rem', color: 'var(--gold)', marginBottom: 2 }}>
                        {msg.nickname}
                      </div>
                      <div style={{ fontSize: '0.98rem', lineHeight: 1.3, color: 'var(--cream)', wordBreak: 'break-word' }}>
                        {msg.text}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={endRef} />
            </div>

            <form
              onSubmit={handleSubmit}
              style={{
                display: 'flex',
                gap: 6,
                padding: '10px',
                borderTop: '1px solid rgba(245,239,230,0.22)',
              }}
            >
              <input
                type="text"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Escrever..."
                maxLength={180}
                className="vintage-input"
                style={{ padding: '6px 10px', fontSize: '0.95rem' }}
              />
              <button type="submit" className="ghost-btn ghost-btn-gold" style={{ padding: '6px 10px' }} aria-label="Enviar">
                <Send size={13} />
              </button>
            </form>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="ghost-btn"
          style={{
            background: '#380910',
            borderColor: unread > 0 ? 'var(--gold)' : 'var(--cream-line)',
            padding: '10px 14px',
            boxShadow: '0 8px 24px rgba(0,0,0,0.35)',
          }}
        >
          <MessageSquare size={14} />
          <span>Chat</span>
          {unread > 0 && (
            <span
              style={{
                fontSize: '0.62rem',
                color: '#36080f',
                background: 'var(--gold)',
                padding: '1px 5px',
                marginLeft: 2,
              }}
            >
              {unread}
            </span>
          )}
        </button>
      )}
    </div>
  );
}
