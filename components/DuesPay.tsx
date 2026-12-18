'use client';
import { useState } from 'react';
import { Qr } from './Qr';

/** Paying AAYME what a shop owes: where to pay (with a QR), then the amount and the UTR for AAYME to check. */
export function DuesPay({ payTo, onPay }: { payTo: { payee?: string; upi_id: string; upi_link?: string | null }; onPay: (amount: string, utr: string) => Promise<void> }) {
  const [amount, setAmount] = useState('');
  const [utr, setUtr] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function send() {
    setBusy(true); setError('');
    try { await onPay(amount.trim(), utr.trim()); setAmount(''); setUtr(''); } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  }
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <span className="muted small">Pay to {payTo.payee} · <b>{payTo.upi_id}</b>, then enter the UTR below.</span>
      {!!payTo.upi_link && <div style={{ display: 'grid', gap: 6, justifyItems: 'start' }}><Qr text={payTo.upi_link} size={170} label="UPI payment code" /><a className="btn ghost sm" href={payTo.upi_link}>Open UPI app (on a phone)</a></div>}
      <div className="acts">
        <div style={{ width: 130 }}><label className="f" htmlFor="da">Amount (₹)</label><input id="da" className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} /></div>
        <div><label className="f" htmlFor="du">UTR</label><input id="du" className="input" value={utr} onChange={(e) => setUtr(e.target.value.toUpperCase())} /></div>
      </div>
      {error && <div className="err small" role="alert">{error}</div>}
      <button className="btn sm" style={{ justifySelf: 'start' }} disabled={busy || !amount || utr.trim().length < 6} onClick={send}>I have paid</button>
    </div>
  );
}
