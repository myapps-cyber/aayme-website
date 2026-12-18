'use client';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api, getSession, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** Khata disputes. Retailers raise them from an entry; the distributor either reverses the entry or explains why it stands. */
function Disputes() {
  const isDist = getSession()?.role === 'distributor';
  const q = useGet<any>('/ledger/disputes');
  const [asking, setAsking] = useState<{ id: number; note: string } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [flash, say] = useFlash();
  async function resolve(id: number, action: 'reverse' | 'reject', note: string) {
    setBusy(id);
    try { await api(`/ledger/disputes/${id}/resolve`, { method: 'POST', body: { action, note } }); setAsking(null); say(action === 'reverse' ? 'Entry reversed' : 'Answer sent'); q.reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(null); }
  }
  return (
    <div className="page narrow">
      {flash}
      <h1>Khata disputes</h1>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.disputes.length ? <Empty text="No disputes." /> : q.data.disputes.map((d: any) => (
        <div key={d.id} className="box" style={{ display: 'grid', gap: 6 }}>
          <span className="row-between"><b>{d.shop_name ?? d.business_name} · {inr(d.amount)}</b><span className={`tag ${d.status === 'open' ? 'warn' : 'ok'}`}>{d.status}</span></span>
          <span className="muted small">{String(d.type).replace(/_/g, ' ')} · {new Date(d.entry_at).toLocaleDateString('en-IN')}</span>
          <span className="muted small">Reason: {d.reason}</span>
          {d.resolution_note ? <span className="muted small">Answer: {d.resolution_note}</span> : null}
          {isDist && d.status === 'open' && (asking && asking.id === d.id ? (
            <div className="acts"><input className="input" style={{ flex: 1, minWidth: 200 }} autoFocus aria-label="Explain to the retailer" placeholder="Explain to the retailer" value={asking.note} onChange={(e) => setAsking({ id: d.id, note: e.target.value })} /><button className="btn sm" disabled={busy === d.id || asking.note.trim().length < 3} onClick={() => resolve(d.id, 'reject', asking.note.trim())}>Send</button><button className="btn ghost sm" onClick={() => setAsking(null)}>Cancel</button></div>
          ) : (
            <div className="acts"><button className="btn sm" disabled={busy === d.id} onClick={() => { if (window.confirm('Reverse this entry? A reversing entry is added; the original stays on record.')) resolve(d.id, 'reverse', 'Entry reversed'); }}>Reverse entry</button><button className="btn ghost sm" onClick={() => setAsking({ id: d.id, note: '' })}>Entry stands</button></div>
          ))}
        </div>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['distributor', 'employee', 'retailer']}><Disputes /></Shell>; }
