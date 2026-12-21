'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Shell, useFlash } from '@/components/Shell';
import { Failed, Loading } from '@/components/market';
import { Attachments, StatusTag, Thread, when } from '@/components/Support';
import { api, getSession } from '@/lib/api';
import { useGet } from '@/lib/hooks';

function Ticket() {
  const id = Number(useSearchParams().get('id'));
  const q = useGet<any>(id ? `/support/desk/tickets/${id}` : null);
  const agents = useGet<any>('/support/desk/agents');
  const [flash, say] = useFlash();
  const [text, setText] = useState('');
  const [internal, setInternal] = useState(false);
  const [wait, setWait] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  if (!id) return <div className="page narrow"><div className="box">This link is not valid. <Link href="/admin/desk"><u>Back to the desk</u></Link></div></div>;
  if (q.error) return <div className="page narrow"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page narrow"><Loading /></div>;
  const { ticket: t, messages, attachments } = q.data;
  const me = getSession()?.id;
  const done = t.status === 'resolved' || t.status === 'closed';
  async function act(key: string, fn: () => Promise<any>, ok: string, after?: () => void) { setBusy(key); try { await fn(); say(ok); after?.(); q.reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(''); } }
  return (
    <div className="page narrow" style={{ display: 'grid', gap: 12 }}>
      <Link href="/admin/desk" className="small" style={{ color: '#007185' }}>← Support desk</Link>
      <div><span className="row-between" style={{ gap: 8 }}><h1 style={{ margin: 0, fontSize: 22 }}>#{t.id} · {t.subject}</h1><StatusTag status={t.status} /></span>
        <span className="muted small">{t.requester} ({t.requester_role}) · {t.category} · opened {when(t.created_at)}{t.order_id ? ` · order #${t.order_id}` : ''}</span><br />
        <span className="muted small">First reply due {t.first_response_due ? when(t.first_response_due) : '–'}{t.first_response_at ? ` (answered ${when(t.first_response_at)})` : ''} · resolve by {t.resolution_due ? when(t.resolution_due) : '–'}</span></div>
      {flash}
      {!done && (
        <div className="box" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span className="small">With: <b>{t.assignee ?? 'nobody'}</b></span>
          {t.assignee_id !== me && <button className="btn ghost sm" disabled={!!busy} onClick={() => act('take', () => api(`/support/desk/tickets/${id}/assign`, { body: { assignee_id: me } }), 'You took this ticket')}>Take it</button>}
          {t.assignee_id && <button className="btn ghost sm" disabled={!!busy} onClick={() => act('put', () => api(`/support/desk/tickets/${id}/assign`, { body: { assignee_id: null } }), 'Returned to the queue')}>Return to queue</button>}
          <select className="input" style={{ width: 'auto', marginLeft: 'auto' }} value="" aria-label="Assign to" onChange={(e) => e.target.value && act('asg', () => api(`/support/desk/tickets/${id}/assign`, { body: { assignee_id: Number(e.target.value) } }), 'Assigned')}>
            <option value="">Assign to…</option>{(agents.data?.agents ?? []).map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <select className="input" style={{ width: 'auto' }} value={t.priority} aria-label="Priority" onChange={(e) => act('pri', () => api(`/support/desk/tickets/${id}`, { method: 'PUT', body: { priority: e.target.value } }), 'Priority changed')}>
            {['low', 'normal', 'high', 'urgent'].map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>)}
      <Thread messages={messages} staffView />
      <Attachments ticketId={t.id} files={attachments} canAdd={t.status !== 'closed'} onChange={q.reload} say={say} />
      {t.status !== 'closed' && (
        <form className="box" style={{ display: 'grid', gap: 8 }} onSubmit={(e) => { e.preventDefault(); act('send', () => api(`/support/desk/tickets/${id}/messages`, { body: { body: text.trim(), internal, wait_for_customer: wait && !internal } }), internal ? 'Note saved' : 'Reply sent', () => setText('')); }}>
          <label className="f" htmlFor="reply">{internal ? 'Internal note (only staff see it)' : 'Reply to the customer'}</label>
          <textarea id="reply" className="input" rows={4} value={text} onChange={(e) => setText(e.target.value)} required style={internal ? { background: '#fff8d6' } : undefined} />
          <span style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
            <label className="small"><input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} /> Internal note</label>
            {!internal && <label className="small"><input type="checkbox" checked={wait} onChange={(e) => setWait(e.target.checked)} /> Waiting for the customer</label>}
            <button className="btn" disabled={busy === 'send' || !text.trim()} style={{ marginLeft: 'auto' }}>{busy === 'send' ? 'Sending…' : internal ? 'Save note' : 'Send reply'}</button>
          </span>
        </form>)}
      {!done && (
        <form className="box" style={{ display: 'grid', gap: 8 }} onSubmit={(e) => { e.preventDefault(); act('res', () => api(`/support/desk/tickets/${id}/resolve`, { body: { note: note.trim() } }), 'Marked resolved', () => setNote('')); }}>
          <b>Resolve</b><input className="input" placeholder="What fixed it? (the customer sees this)" minLength={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} required aria-label="Resolution note" />
          <button className="btn ghost" disabled={busy === 'res'} style={{ justifySelf: 'start' }}>Mark resolved</button>
        </form>)}
      {done && <button className="btn ghost" style={{ justifySelf: 'start' }} disabled={!!busy} onClick={() => act('reopen', () => api(`/support/desk/tickets/${id}/reopen`, { body: {} }), 'Reopened')}>Reopen</button>}
      {t.rating != null && <div className="box">Customer rating: <b>{t.rating} ★</b></div>}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Suspense fallback={null}><Ticket /></Suspense></Shell>; }
