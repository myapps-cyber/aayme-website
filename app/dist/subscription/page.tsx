'use client';
import { useRef, useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Qr } from '@/components/Qr';
import { Failed, Loading } from '@/components/market';
import { api, inr, newKey } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const day = (d: unknown) => new Date(String(d)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Your subscription: status and renewal (UPI with the UTR, or an online payment link). The AAYME team confirms UPI payments. */
function Subscription() {
  const q = useGet<any>('/subscription');
  const [plan, setPlan] = useState<number | null>(null);
  const [utr, setUtr] = useState('');
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const key = useRef(newKey());
  if (q.error) return <div className="page narrow"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page narrow"><Loading /></div>;
  const s = q.data;
  const chosen = s.plans.find((p: any) => p.id === plan);
  const upi = s.pay_by_upi && chosen ? `upi://pay?pa=${encodeURIComponent(s.pay_by_upi.upi_id)}&pn=${encodeURIComponent(s.pay_by_upi.payee ?? 'AAYME')}&am=${chosen.price}&cu=INR&tn=${encodeURIComponent(`AAYME ${chosen.name} subscription`)}` : '';

  async function pay(method: 'upi' | 'gateway') {
    setBusy(true);
    try {
      const r = await api<any>('/subscription/checkout', { body: { plan_id: plan, method, ...(method === 'upi' ? { utr: utr.trim() } : {}) }, idempotent: key.current });
      key.current = newKey(); setUtr('');
      if (r.checkout_url) window.open(r.checkout_url, '_blank', 'noopener'); else say('Submitted. Your subscription is extended once the payment is confirmed, usually within a few hours.');
      q.reload();
    } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  const tone = s.status === 'expired' ? 'bad' : s.status === 'expiring' ? 'warn' : 'ok';
  return (
    <div className="page narrow">
      {flash}
      <h1>Subscription</h1>
      <div className="box" style={{ display: 'grid', gap: 6 }}>
        <span className="row-between"><b>{s.plan_name ?? 'No plan'}</b><span className={`tag ${tone}`}>{s.status === 'expired' ? 'Expired' : `${s.days_left} days left`}</span></span>
        <span>{s.free_mode ? 'This is the free testing period: no payment is needed.' : s.ends_at ? (s.status === 'expired' ? `Ended ${day(s.ends_at)}` : `Ends ${day(s.ends_at)}`) : 'Status unavailable'}</span>
        {s.status === 'expired' && <span className="muted small">Renew to start taking orders again.</span>}
      </div>
      {s.pending && <div className="box" style={{ display: 'grid', gap: 4, borderColor: 'var(--gold, #f5b400)' }}><b>Payment awaiting confirmation</b><span className="muted small">{s.pending.plan_name} · {inr(s.pending.amount)}{s.pending.utr ? ` · UTR ${s.pending.utr}` : ''}</span>{s.pending.checkout_url && <a className="btn ghost sm" style={{ justifySelf: 'start' }} href={s.pending.checkout_url} target="_blank" rel="noreferrer noopener">Open the payment page</a>}</div>}
      {s.plans.length > 0 && (<>
        <h2>Renew</h2>
        <div className="chips">{s.plans.map((p: any) => <button key={p.id} className={`chip ${plan === p.id ? 'on' : ''}`} onClick={() => setPlan(p.id)}>{p.name} · {p.days} days · {inr(p.price)}</button>)}</div>
        {chosen?.description && <span className="muted small">{chosen.description}</span>}
        {s.pay_by_upi && (
          <div className="box" style={{ display: 'grid', gap: 10 }}>
            <h2 style={{ margin: 0 }}>Pay by UPI</h2>
            <span className="muted small">Pay to</span><b>{s.pay_by_upi.upi_id}</b><span className="muted small">{s.pay_by_upi.payee}</span>
            {upi ? <div style={{ display: 'grid', gap: 6, justifyItems: 'start' }}><Qr text={upi} size={180} label={`UPI payment of ${inr(chosen.price)}`} /><a className="btn ghost sm" href={upi}>Open UPI app (on a phone)</a></div> : <span className="muted small">Choose a plan above to see the amount and QR.</span>}
            <div><label className="f" htmlFor="utr">UTR / reference number</label><input id="utr" className="input" maxLength={30} value={utr} placeholder="8-30 letters or digits" onChange={(e) => setUtr(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} /></div>
            <span className="muted small">After paying, enter the UTR. The AAYME team checks it and extends your subscription.</span>
            <button className="btn" style={{ justifySelf: 'start' }} disabled={busy || !plan || utr.trim().length < 8 || !!s.pending} onClick={() => pay('upi')}>Submit UTR</button>
            {s.pending && <span className="muted small">You already have a payment waiting for confirmation.</span>}
          </div>
        )}
        {s.pay_by_gateway && <button className="btn ghost" style={{ justifySelf: 'start' }} disabled={busy || !plan} onClick={() => pay('gateway')}>Pay online (card / netbanking)</button>}
        {!s.pay_by_upi && !s.pay_by_gateway && <div className="low">Online renewal is not set up yet. Please contact support.</div>}
      </>)}
      {s.history?.length > 0 && (<>
        <h2>History</h2>
        <div className="box" style={{ display: 'grid', gap: 6 }}>{s.history.map((h: any) => <div key={h.id} className="row-between"><span className="muted small">{day(h.created_at)} · {h.plan_name} · {inr(h.amount)}</span><span className={`tag ${h.status === 'confirmed' ? 'ok' : h.status === 'pending' ? 'warn' : 'bad'}`}>{h.status}</span></div>)}</div>
      </>)}
    </div>
  );
}
export default function Page() { return <Shell roles={['distributor']}><Subscription /></Shell>; }
