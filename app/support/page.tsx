'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { StatusTag, when } from '@/components/Support';
import { api } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** Help desk for retailers and distributors: raise a ticket, follow it, and see the answer. */
function Support() {
  const router = useRouter();
  const [filter, setFilter] = useState<'all' | 'open' | 'done'>('all');
  const list = useGet<any>('/support/tickets', { status: filter });
  const meta = useGet<any>('/support/meta');
  const [flash, say] = useFlash();
  const [form, setForm] = useState({ open: false, subject: '', body: '', category_id: '', priority: 'normal', order_id: '' });
  const [busy, setBusy] = useState(false);
  async function create(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      const r = await api('/support/tickets', { body: { subject: form.subject.trim(), body: form.body.trim(), category_id: Number(form.category_id), priority: form.priority, ...(form.order_id ? { order_id: Number(form.order_id) } : {}) } });
      router.push(`/support/ticket?id=${r.ticket.id}`);
    } catch (err: any) { say(err.message, true); setBusy(false); }
  }
  return (
    <div className="page narrow" style={{ display: 'grid', gap: 12 }}>
      <span className="row-between"><h1 style={{ margin: 0 }}>Help and support</h1><button className="btn" onClick={() => setForm({ ...form, open: !form.open })}>{form.open ? 'Close' : 'New request'}</button></span>
      {flash}
      {form.open && (
        <form className="box" onSubmit={create} style={{ display: 'grid', gap: 10 }}>
          <b>Tell us what you need</b>
          <div><label className="f" htmlFor="cat">What is it about?</label>
            <select id="cat" className="input" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })} required>
              <option value="">Choose…</option>{(meta.data?.categories ?? []).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select></div>
          <div><label className="f" htmlFor="sub">Title</label><input id="sub" className="input" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} minLength={3} maxLength={150} required /></div>
          <div><label className="f" htmlFor="body">Details</label><textarea id="body" className="input" rows={5} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} minLength={3} required placeholder="What happened? What did you expect?" /></div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <div><label className="f" htmlFor="pri">How urgent?</label><select id="pri" className="input" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>{(meta.data?.priorities ?? ['low', 'normal', 'high']).map((p: string) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}</select></div>
            <div><label className="f" htmlFor="ord">Order number (optional)</label><input id="ord" className="input" inputMode="numeric" value={form.order_id} onChange={(e) => setForm({ ...form, order_id: e.target.value.replace(/\D/g, '') })} /></div>
          </div>
          <span className="muted small">You can add photos or a PDF on the next screen.</span>
          <button className="btn" disabled={busy} style={{ justifySelf: 'start' }}>{busy ? 'Sending…' : 'Send request'}</button>
        </form>)}
      <div style={{ display: 'flex', gap: 8 }}>{(['all', 'open', 'done'] as const).map((f) => <button key={f} className={`chip${filter === f ? ' on' : ''}`} onClick={() => setFilter(f)}>{f === 'all' ? 'All' : f === 'open' ? 'Open' : 'Resolved'}</button>)}</div>
      {list.error ? <Failed error={list.error} retry={list.reload} /> : !list.data ? <Loading /> : !list.data.tickets.length ? <Empty text="No requests yet. Use “New request” if you need help." />
        : list.data.tickets.map((t: any) => (
          <Link key={t.id} href={`/support/ticket?id=${t.id}`} className="box" style={{ display: 'grid', gap: 4 }}>
            <span className="row-between"><b>#{t.id} · {t.subject}</b><StatusTag status={t.status} /></span>
            <span className="muted small">{t.category} · last update {when(t.last_activity_at)}</span>
          </Link>))}
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer', 'distributor']}><Support /></Shell>; }
