'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Shell, useFlash } from '@/components/Shell';
import { Failed, Loading } from '@/components/market';
import { Attachments, StatusTag, Thread, when } from '@/components/Support';
import { api } from '@/lib/api';
import { useGet } from '@/lib/hooks';

function Ticket() {
  const id = Number(useSearchParams().get('id'));
  const q = useGet<any>(id ? `/support/tickets/${id}` : null);
  const [flash, say] = useFlash();
  const [text, setText] = useState('');
  const [rate, setRate] = useState({ stars: 0, comment: '' });
  const [busy, setBusy] = useState('');
  if (!id) return <div className="page narrow"><div className="box">This link is not valid. <Link href="/support"><u>Back to support</u></Link></div></div>;
  if (q.error) return <div className="page narrow"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page narrow"><Loading /></div>;
  const { ticket: t, messages, attachments } = q.data;
  async function act(key: string, fn: () => Promise<any>, ok: string) { setBusy(key); try { await fn(); say(ok); q.reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(''); } }
  return (
    <div className="page narrow" style={{ display: 'grid', gap: 12 }}>
      <Link href="/support" className="small" style={{ color: '#007185' }}>← All requests</Link>
      <div><span className="row-between"><h1 style={{ margin: 0, fontSize: 22 }}>#{t.id} · {t.subject}</h1><StatusTag status={t.status} /></span>
        <span className="muted small">{t.category} · opened {when(t.created_at)}{t.order_id ? ` · order #${t.order_id}` : ''}</span></div>
      {flash}
      {t.resolution_note && <div className="box" style={{ borderColor: 'var(--green)' }}><b>Resolved:</b> {t.resolution_note}</div>}
      <Thread messages={messages} />
      <Attachments ticketId={t.id} files={attachments} canAdd={t.can_reply} onChange={q.reload} say={say} />
      {t.can_reply && (
        <form className="box" style={{ display: 'grid', gap: 8 }} onSubmit={(e) => { e.preventDefault(); act('send', async () => { await api(`/support/tickets/${t.id}/messages`, { body: { body: text.trim() } }); setText(''); }, 'Sent'); }}>
          <label className="f" htmlFor="reply">{t.status === 'resolved' ? 'Not solved? Write back to reopen it' : 'Write a reply'}</label>
          <textarea id="reply" className="input" rows={3} value={text} onChange={(e) => setText(e.target.value)} required minLength={1} />
          <button className="btn" disabled={busy === 'send' || !text.trim()} style={{ justifySelf: 'start' }}>{busy === 'send' ? 'Sending…' : 'Send'}</button>
        </form>)}
      {t.can_close && <button className="btn ghost" style={{ justifySelf: 'start' }} disabled={busy === 'close'} onClick={() => act('close', () => api(`/support/tickets/${t.id}/close`, { body: {} }), 'Closed')}>It is solved: close this request</button>}
      {t.can_rate && (
        <div className="box" style={{ display: 'grid', gap: 8 }}>
          <b>How was our help?</b>
          <span style={{ display: 'flex', gap: 4 }}>{[1, 2, 3, 4, 5].map((n) => <button key={n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setRate({ ...rate, stars: n })} style={{ fontSize: 28, background: 'none', border: 0, color: n <= rate.stars ? '#f5a300' : '#c8cdd4' }}>★</button>)}</span>
          <input className="input" placeholder="Anything to add? (optional)" maxLength={300} value={rate.comment} onChange={(e) => setRate({ ...rate, comment: e.target.value })} aria-label="Comment" />
          <button className="btn" disabled={!rate.stars || busy === 'rate'} style={{ justifySelf: 'start' }} onClick={() => act('rate', () => api(`/support/tickets/${t.id}/rate`, { body: { rating: rate.stars, ...(rate.comment.trim() ? { comment: rate.comment.trim() } : {}) } }), 'Thank you for your feedback')}>Send rating</button>
        </div>)}
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer', 'distributor']}><Suspense fallback={null}><Ticket /></Suspense></Shell>; }
