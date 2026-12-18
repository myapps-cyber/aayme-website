'use client';
import Link from 'next/link';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Shell } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api, getSession, newKey } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** One conversation. It checks for new messages every few seconds; each message carries a client id so a retry never posts it twice. */
function Thread({ pair, name }: { pair: { distributor_id: number; retailer_id: number }; name: string }) {
  const me = getSession()?.id;
  const q = useGet<any>('/chat/messages', pair);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const count = q.data?.messages.length ?? 0;
  useEffect(() => { const t = setInterval(q.reload, 4000); return () => clearInterval(t); }, [q.reload]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [count]);

  async function send() {
    const body = text.trim(); if (!body) return;
    setSending(true); setError('');
    try { await api('/chat/messages', { body: { ...pair, body, client_id: newKey() } }); setText(''); q.reload(); } catch (e: any) { setError(e.message); } finally { setSending(false); }
  }
  return (
    <div className="page narrow" style={{ minHeight: '70vh', alignContent: 'start' }}>
      <div className="row-between"><h1 style={{ margin: 0 }}>{name || 'Chat'}</h1><Link className="btn ghost sm" href="/chat">All chats</Link></div>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.messages.length ? <Empty text="No messages yet. Say hello." /> : (
        <div style={{ display: 'grid', gap: 8 }}>
          {q.data.messages.map((m: any) => {
            const mine = m.sender_id === me;
            const seen = mine && q.data.peer_last_read_id >= m.id;
            return (
              <div key={m.id} style={{ justifySelf: mine ? 'end' : 'start', maxWidth: '80%', background: mine ? 'var(--green)' : '#fff', color: mine ? '#fff' : 'inherit', border: mine ? 0 : '1px solid var(--border)', borderRadius: 16, padding: '8px 12px', display: 'grid', gap: 2 }}>
                <span style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{m.body}</span>
                <span style={{ fontSize: 11, opacity: .75, justifySelf: 'end' }}>{new Date(m.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}{mine ? (seen ? ' ✓✓' : ' ✓') : ''}</span>
              </div>
            );
          })}
        </div>
      )}
      <div ref={end} />
      {error && <div className="err small" role="alert">{error}</div>}
      <form className="acts" style={{ position: 'sticky', bottom: 0, background: 'var(--bg, #f1f4f8)', padding: '8px 0', flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); send(); }}>
        <textarea className="input" style={{ flex: 1 }} rows={1} aria-label="Message" placeholder="Message" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button className="btn" disabled={sending || !text.trim()}>Send</button>
      </form>
    </div>
  );
}
function FromUrl() {
  const p = useSearchParams();
  const d = p.get('distributor_id') ?? ''; const r = p.get('retailer_id') ?? '';
  return /^\d+$/.test(d) && /^\d+$/.test(r) ? <Thread key={`${d}-${r}`} pair={{ distributor_id: Number(d), retailer_id: Number(r) }} name={p.get('name') ?? ''} /> : <div className="page narrow"><Empty text="Conversation not found." /></div>;
}
export default function Page() { return <Shell roles={['distributor', 'retailer']}><Suspense><FromUrl /></Suspense></Shell>; }
