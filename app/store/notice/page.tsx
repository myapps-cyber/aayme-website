'use client';
import { useEffect, useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const DAYS: [number, string][] = [[0, 'Until I remove it'], [1, '1 day'], [3, '3 days'], [7, '7 days'], [15, '15 days'], [30, '30 days']];

/** One place for notices: the one your customers see on your store (change it any time), and the ones your distributors sent you. */
function Notices() {
  const store = useGet<any>('/store/me');
  const incoming = useGet<any>('/announcements');
  const [text, setText] = useState('');
  const [days, setDays] = useState(0);
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const current: string | null = store.data?.store?.notice ?? null;
  useEffect(() => { setText(current ?? ''); }, [current]);
  useEffect(() => { if (incoming.data?.unread) api('/announcements/seen', { method: 'POST', body: {} }).catch(() => {}); }, [incoming.data?.unread]);

  async function save(next: string) {
    setBusy(true);
    try {
      await api('/store/me', { method: 'PUT', body: { notice: next.trim() || null, notice_days: next.trim() && days ? days : null } });
      say(next.trim() ? 'Notice is live on your store.' : 'Notice removed.'); if (!next.trim()) setText(''); store.reload();
    } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  return (
    <div className="page narrow" style={{ display: 'grid', gap: 16 }}>
      <h1>Notices</h1>
      {flash}
      <section className="box" style={{ display: 'grid', gap: 10 }}>
        <b>Notice for my customers</b>
        <span className="muted small">It scrolls at the top of your store for everyone who opens it. Use it for offers, holidays or delivery changes.</span>
        <textarea className="input" rows={3} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} aria-label="Notice for customers" placeholder="e.g. Free delivery on orders above ₹500 this Sunday" />
        <div className="muted small">{text.length}/300</div>
        <div className="two">
          <div><label className="f" htmlFor="nd">Show it for</label><select id="nd" className="input" value={days} onChange={(e) => setDays(Number(e.target.value))}>{DAYS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        </div>
        <div className="acts">
          <button className="btn" disabled={busy || !text.trim()} onClick={() => save(text)}>{busy ? 'Saving…' : current ? 'Update notice' : 'Publish notice'}</button>
          {current && <button className="btn ghost" disabled={busy} onClick={() => save('')}>Remove notice</button>}
        </div>
        {current && <div className="muted small">Live now: “{current}”</div>}
      </section>
      <section style={{ display: 'grid', gap: 8 }}>
        <h2 style={{ margin: 0 }}>From my distributors</h2>
        {incoming.error ? <Failed error={incoming.error} retry={incoming.reload} /> : !incoming.data ? <Loading /> : !incoming.data.offers.length ? <Empty text="No notices from your distributors." /> : incoming.data.offers.map((a: any) => (
          <div key={a.id} className="box" style={{ display: 'grid', gap: 4, borderColor: a.unread ? 'var(--green)' : undefined }}>
            <span className="row-between"><b>{a.title}</b>{a.unread && <span className="tag ok">New</span>}</span>
            <span>{a.body}</span>
            <span className="muted small">{a.distributor_name} · {a.valid_until ? `valid until ${String(a.valid_until).slice(0, 10)}` : new Date(a.created_at).toLocaleDateString('en-IN')}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Notices /></Shell>; }
