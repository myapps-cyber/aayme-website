'use client';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading, when } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** Distributor: payments retailers report. Confirm a UPI payment only after the money shows in your bank. */
function Payments() {
  const q = useGet<any>('/payments');
  const [busy, setBusy] = useState<number | null>(null);
  const [flash, say] = useFlash();
  async function decide(p: any, to: 'confirm' | 'reject') {
    const ask = to === 'confirm' ? `Confirm ${inr(p.amount)} from ${p.shop_name} (UTR ${p.utr})?\nConfirm only if the money is in your bank account.` : `Reject the ${inr(p.amount)} payment from ${p.shop_name}?`;
    if (!window.confirm(ask)) return;
    setBusy(p.id);
    try { await api(`/payments/${p.id}/${to}`, { method: 'POST', body: {} }); say(to === 'confirm' ? 'Confirmed: added to the retailer’s khata' : 'Rejected'); q.reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(null); }
  }
  const pending = (q.data?.payments ?? []).filter((p: any) => p.status === 'pending').length;
  return (
    <div className="page narrow">
      {flash}
      <div className="row-between"><h1>Payments</h1><button className="btn ghost sm" onClick={q.reload}>Refresh</button></div>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.payments.length ? <Empty text="No payments yet." /> : (<>
        {pending > 0 && <div className="low">{pending} payment{pending === 1 ? '' : 's'} waiting for you.</div>}
        {q.data.payments.map((p: any) => (
          <div key={p.id} className="box" style={{ display: 'grid', gap: 6 }}>
            <span className="row-between"><b>{inr(p.amount)} · {p.shop_name}</b><span className={`tag ${p.status === 'confirmed' ? 'ok' : p.status === 'pending' ? 'warn' : 'bad'}`}>{p.status}</span></span>
            <span className="muted small">{String(p.method).toUpperCase()} · UTR {p.utr} · {when(p.created_at)}</span>
            {p.status === 'pending' && p.method === 'upi' && <div className="acts"><button className="btn sm" disabled={busy === p.id} onClick={() => decide(p, 'confirm')}>Confirm</button><button className="btn danger sm" disabled={busy === p.id} onClick={() => decide(p, 'reject')}>Reject</button></div>}
            {p.status === 'pending' && p.method === 'gateway' && <span className="muted small">Confirmed automatically by the payment gateway.</span>}
          </div>
        ))}
      </>)}
    </div>
  );
}
export default function Page() { return <Shell roles={['distributor']}><Payments /></Shell>; }
