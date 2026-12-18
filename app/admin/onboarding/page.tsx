'use client';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { TabBar, useAsk } from '@/components/AdminBits';
import { Empty, Failed, Loading } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const FILTERS: [string, string][] = [['payment_submitted', 'To confirm'], ['awaiting_payment', 'Awaiting payment'], ['completed', 'Completed'], ['failed', 'Failed'], ['all', 'All']];

/** Onboarding requests from company employees. Confirming a UPI payment creates the distributor and starts its subscription timer. */
function Onboarding() {
  const [status, setStatus] = useState('payment_submitted');
  const q = useGet<any>('/admin/onboarding', { status });
  const [busy, setBusy] = useState<number | null>(null);
  const [flash, say] = useFlash();
  const [askNode, ask] = useAsk();
  async function confirm(r: any) {
    if (!window.confirm(`Create the distributor ${r.business_name}?\n${inr(r.amount)} · UTR ${r.utr}\nConfirm only after seeing this in the bank account.`)) return;
    setBusy(r.id);
    try { await api(`/admin/onboarding/${r.id}/confirm`, { body: {} }); say('Distributor created and subscription started'); q.reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(null); }
  }
  return (
    <div className="page narrow">
      {flash}{askNode}
      <div className="row-between"><h1>Distributor onboarding</h1><button className="btn ghost sm" onClick={q.reload}>Refresh</button></div>
      <TabBar tabs={FILTERS} value={status} onChange={setStatus} />
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.requests.length ? <Empty text="Nothing here." /> : q.data.requests.map((r: any) => (
        <div key={r.id} className="box" style={{ display: 'grid', gap: 6 }}>
          <span className="row-between"><b>{r.business_name}</b><span className={`tag ${r.status === 'completed' ? 'ok' : r.status === 'failed' ? 'bad' : 'warn'}`}>{String(r.status).replace(/_/g, ' ')}</span></span>
          <span className="muted small">{r.owner_name} · {r.phone} · by {r.created_by_name}</span>
          <span className="muted small">{r.plan_name} {r.days}d · {inr(r.amount)} · {r.method}{r.utr ? ` · UTR ${r.utr}` : ''}</span>
          {r.error ? <span className="err small">{r.error}</span> : null}
          {r.status === 'payment_submitted' && r.method === 'upi' && (
            <div className="acts">
              <button className="btn sm" disabled={busy === r.id} onClick={() => confirm(r)}>Confirm &amp; create</button>
              <button className="btn danger sm" onClick={() => ask({ title: 'Reject payment', label: 'Reason', min: 3, danger: true, confirm: 'Reject', onSubmit: async (note) => { try { await api(`/admin/onboarding/${r.id}/reject`, { body: { note } }); say('Rejected'); q.reload(); } catch (e: any) { say(e.message, true); } } })}>Reject</button>
            </div>
          )}
          {r.status === 'payment_submitted' && r.method !== 'upi' && <span className="muted small">Paid through a payment link: it confirms itself when the money arrives.</span>}
        </div>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Onboarding /></Shell>; }
