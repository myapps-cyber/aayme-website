'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** Freelancer distributors: how many retailers each brought in, what they have earned, and the commission rate (changed here). */
function Freelancers() {
  const q = useGet<any>('/admin/freelancers');
  const [flash, say] = useFlash();
  const [editing, setEditing] = useState<number | null>(null);
  const [rate, setRate] = useState('');
  async function save(id: number) {
    try { await api(`/admin/freelancers/${id}/commission`, { method: 'PUT', body: { percent: Number(rate) } }); say('Commission saved'); setEditing(null); q.reload(); } catch (e: any) { say(e.message, true); }
  }
  return (
    <div className="page narrow">
      {flash}
      <div className="row-between"><h1>Freelancers</h1><Link className="btn sm" href="/admin/freelancers/new">+ Add freelancer</Link></div>
      <span className="muted small">A freelancer adds retailers under themselves; those retailers order from other distributors and the freelancer earns the commission below.</span>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.freelancers.length ? <Empty text="No freelancers yet." /> : q.data.freelancers.map((x: any) => (
        <div key={x.id} className="box" style={{ display: 'grid', gap: 4 }}>
          <span className="row-between"><b>{x.name}</b><span className={`tag ${x.is_active ? 'ok' : 'bad'}`}>{x.is_active ? 'Active' : 'Suspended'}</span></span>
          <span className="muted small">{x.phone}{x.email ? ` · ${x.email}` : ''}</span>
          <span className="muted small">{x.retailers} retailers · {x.delivered_orders} delivered orders · earned {inr(x.net_commission)}</span>
          {editing === x.id ? (
            <div style={{ display: 'grid', gap: 6 }}>
              <label className="f" htmlFor={`r${x.id}`}>Commission (%)</label>
              <input id={`r${x.id}`} className="input" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} style={{ maxWidth: 160 }} />
              <span className="muted small">The new rate applies to orders delivered from now on. What was already earned keeps its rate.</span>
              <div className="acts"><button className="btn sm" disabled={!rate || Number.isNaN(Number(rate))} onClick={() => save(x.id)}>Save</button><button className="btn ghost sm" onClick={() => setEditing(null)}>Cancel</button></div>
            </div>
          ) : (
            <span className="row-between"><span>Commission {x.commission_percent}%</span><button className="btn ghost sm" onClick={() => { setEditing(x.id); setRate(String(x.commission_percent)); }}>Change rate</button></span>
          )}
        </div>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Freelancers /></Shell>; }
