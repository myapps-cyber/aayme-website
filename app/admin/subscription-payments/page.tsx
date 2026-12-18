'use client';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { TabBar, useAsk } from '@/components/AdminBits';
import { Empty, Failed, Loading, when } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const FILTERS: [string, string][] = [['pending', 'Pending'], ['confirmed', 'Confirmed'], ['rejected', 'Rejected'], ['all', 'All']];

/** Distributor subscription renewals paid by UPI. Confirm only after checking the UTR in the company bank account. */
function Payments() {
  const [status, setStatus] = useState('pending');
  const q = useGet<any>('/admin/subscription-payments', { status });
  const [busy, setBusy] = useState<number | null>(null);
  const [flash, say] = useFlash();
  const [askNode, ask] = useAsk();
  async function confirm(p: any) {
    if (!window.confirm(`${inr(p.amount)} · UTR ${p.utr}\nThis extends ${p.business_name} by ${p.days} days. Confirm only after seeing the money in the bank account.`)) return;
    setBusy(p.id);
    try { await api(`/admin/subscription-payments/${p.id}/confirm`, { body: {} }); say(`Confirmed: ${p.business_name} extended by ${p.days} days`); q.reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(null); }
  }
  return (
    <div className="page narrow">
      {flash}{askNode}
      <div className="row-between"><h1>Distributor subscription payments</h1><button className="btn ghost sm" onClick={q.reload}>Refresh</button></div>
      <TabBar tabs={FILTERS} value={status} onChange={setStatus} />
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.payments.length ? <Empty text="Nothing here." /> : q.data.payments.map((p: any) => (
        <div key={p.id} className="box" style={{ display: 'grid', gap: 6 }}>
          <span className="row-between"><b>{p.business_name}</b><span className={`tag ${p.status === 'confirmed' ? 'ok' : p.status === 'pending' ? 'warn' : 'bad'}`}>{p.status}</span></span>
          <span className="muted small">{p.plan_name} · {p.days} days · {inr(p.amount)} · {String(p.method).toUpperCase()}{p.phone ? ` · ${p.phone}` : ''}</span>
          <span className="muted small">UTR {p.utr ?? '-'} · {when(p.created_at)}</span>
          {p.status === 'pending' && p.method === 'upi' && (
            <div className="acts">
              <button className="btn sm" disabled={busy === p.id} onClick={() => confirm(p)}>Confirm</button>
              <button className="btn danger sm" onClick={() => ask({ title: 'Payment not found', label: 'Reason (sent to the distributor)', min: 3, danger: true, confirm: 'Reject', onSubmit: async (note) => { try { await api(`/admin/subscription-payments/${p.id}/reject`, { body: { note } }); say('Rejected'); q.reload(); } catch (e: any) { say(e.message, true); } } })}>Not found</button>
            </div>
          )}
          {p.status === 'pending' && p.method !== 'upi' && <span className="muted small">Paid through a payment link: it confirms itself when the money arrives.</span>}
        </div>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Payments /></Shell>; }
