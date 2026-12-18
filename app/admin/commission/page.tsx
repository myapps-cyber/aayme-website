'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const day = (v: unknown) => { const d = new Date(String(v)); return isNaN(+d) ? String(v) : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Commission earned on outside-network orders, settlement statements, and payout (with a real payment reference). */
function Commission() {
  const sum = useGet<any>('/admin/commission/summary');
  const set = useGet<any>('/admin/commission/settlements');
  const [from, setFrom] = useState(iso(new Date(Date.now() - 30 * 86400000)));
  const [to, setTo] = useState(iso(new Date()));
  const [ask, setAsk] = useState<{ id: number; kind: 'pay' | 'cancel'; text: string } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [flash, say] = useFlash();
  const reload = () => { sum.reload(); set.reload(); };
  async function run(id: number, fn: () => Promise<unknown>, ok: string) { setBusy(id); try { await fn(); say(ok); setAsk(null); reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(null); } }

  return (
    <div className="page narrow">
      {flash}
      <div className="row-between"><h1>Commission</h1><div className="acts"><Link className="btn ghost sm" href="/admin/commission/entries">All entries</Link><Link className="btn ghost sm" href="/admin/commission/rules">Rules</Link></div></div>
      {sum.error ? <Failed error={sum.error} retry={sum.reload} /> : !sum.data ? <Loading /> : (<>
        <div className="stats">
          <div className="box"><b style={{ color: 'var(--warn, #b7791f)' }}>{inr(sum.data.unsettled_total)}</b><span className="muted small">Unsettled</span></div>
          <div className="box"><b>{inr(sum.data.awaiting_payment)}</b><span className="muted small">Awaiting payment</span></div>
        </div>
        <h2>Prepare a statement</h2>
        <div className="acts"><div><label className="f" htmlFor="cf">From</label><input id="cf" className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div><div><label className="f" htmlFor="ct">To</label><input id="ct" className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div></div>
        {!sum.data.unsettled.length ? <Empty text="No unsettled commission." /> : sum.data.unsettled.map((u: any) => (
          <div key={u.distributor_id} className="box" style={{ display: 'grid', gap: 6 }}>
            <b>{u.business_name}</b>
            <span className="muted small">{u.entries} entries · earned {inr(u.earned)} · reversed {inr(u.reversed)} · net {inr(u.net)}</span>
            <button className="btn sm" style={{ justifySelf: 'start' }} disabled={busy === u.distributor_id} onClick={() => run(u.distributor_id, () => api('/admin/commission/settlements', { body: { distributor_id: u.distributor_id, from, to } }), 'Statement created')}>Create statement</button>
          </div>
        ))}
      </>)}

      <h2>Statements</h2>
      {set.data?.dual_control && <div className="muted small">Two-person rule is on: a different admin must mark payments paid.</div>}
      {set.error ? <Failed error={set.error} retry={set.reload} /> : !set.data ? <Loading /> : !set.data.settlements.length ? <Empty text="No statements yet." /> : set.data.settlements.map((s: any) => (
        <div key={s.id} className="box" style={{ display: 'grid', gap: 6 }}>
          <span className="row-between"><Link href={`/admin/commission/statement?id=${s.id}`}><b>#{s.id} {s.business_name}</b></Link><span className={`tag ${s.status === 'paid' ? 'ok' : s.status === 'cancelled' ? 'bad' : 'warn'}`}>{s.status}</span></span>
          <span className="muted small">{day(s.period_from)} to {day(s.period_to)} · {s.entry_count} entries · {inr(s.amount)}{s.payment_ref ? ` · ref ${s.payment_ref}` : ''}</span>
          <div className="acts">
            {s.status === 'draft' && <button className="btn sm" disabled={busy === s.id} onClick={() => { if (window.confirm(`Approve ${inr(s.amount)} for ${s.business_name}?`)) run(s.id, () => api(`/admin/commission/settlements/${s.id}/approve`, { body: {} }), 'Approved'); }}>Approve</button>}
            {s.status === 'approved' && <button className="btn sm" onClick={() => setAsk({ id: s.id, kind: 'pay', text: '' })}>Mark paid</button>}
            {(s.status === 'draft' || s.status === 'approved') && <button className="btn danger sm" onClick={() => setAsk({ id: s.id, kind: 'cancel', text: '' })}>Cancel</button>}
          </div>
          {ask && ask.id === s.id && (
            <div className="acts"><input className="input" style={{ flex: 1, minWidth: 220 }} autoFocus aria-label={ask.kind === 'pay' ? 'Bank or UPI payment reference' : 'Reason'} placeholder={ask.kind === 'pay' ? 'Bank / UPI payment reference' : 'Reason'} value={ask.text} onChange={(e) => setAsk({ ...ask, text: e.target.value })} />
              <button className="btn sm" disabled={busy === s.id || ask.text.trim().length < 3} onClick={() => run(s.id, () => api(`/admin/commission/settlements/${s.id}/${ask.kind}`, { body: ask.kind === 'pay' ? { reference: ask.text.trim() } : { note: ask.text.trim() } }), ask.kind === 'pay' ? 'Marked paid' : 'Cancelled')}>{ask.kind === 'pay' ? 'Mark paid' : 'Cancel statement'}</button>
              <button className="btn ghost sm" onClick={() => setAsk(null)}>Back</button></div>
          )}
        </div>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Commission /></Shell>; }
