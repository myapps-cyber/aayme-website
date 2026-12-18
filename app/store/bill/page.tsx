'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading, when } from '@/components/market';
import { Qr } from '@/components/Qr';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** A bill: the store, every item and the total, with a QR the customer scans to pay straight into the shop's account. Can be printed or sent on WhatsApp. */
function Bill({ id }: { id: string }) {
  const q = useGet<any>(`/store/pos/bills/${id}`);
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  if (q.error) return <div className="page narrow"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page narrow"><Loading /></div>;
  const b = q.data;
  const text = [b.store.name, b.store.address ?? '', `Bill ${b.bill_no}`, when(b.created_at), '', ...b.items.map((i: any) => `${i.name} × ${i.qty}  ${inr(i.line_total)}`), '',
    Number(b.discount) ? `Discount −${inr(b.discount)}` : '', `Total ${inr(b.total)}`, `Paid by ${b.payment_method.toUpperCase()}`].filter((x, i, a) => x || (a[i - 1] && a[i + 1])).join('\n');
  const wa = `https://wa.me/${b.customer_phone ? `91${b.customer_phone}` : ''}?text=${encodeURIComponent(text)}`;
  async function act(path: string, ask: string | null) {
    if (ask && !window.confirm(ask)) return;
    setBusy(true);
    try { await api(`/store/pos/bills/${id}/${path}`, { method: 'POST', body: {} }); q.reload(); say(path === 'paid' ? 'Marked as paid' : 'Bill cancelled'); } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  return (
    <div className="page narrow">
      {flash}
      <div className="box bill" style={{ display: 'grid', gap: 6 }}>
        <h2 style={{ margin: 0 }}>{b.store.name}</h2>
        {!!b.store.address && <div className="muted small">{b.store.address}{b.store.pincode ? `, ${b.store.pincode}` : ''}</div>}
        {!!b.store.phone && <div className="muted small">{b.store.phone}</div>}
        <div className="row-between"><b>Bill {b.bill_no}</b>{b.status === 'cancelled' && <span className="tag bad">Cancelled</span>}</div>
        <div className="muted small">{when(b.created_at)}{b.customer_name ? ` · ${b.customer_name}` : ''}</div>
        <hr style={{ border: 0, borderTop: '1px solid var(--border)', width: '100%' }} />
        {b.items.map((i: any) => <div key={i.id} className="row-between"><span>{i.name} × {i.qty}</span><span>{inr(i.line_total)}</span></div>)}
        <hr style={{ border: 0, borderTop: '1px solid var(--border)', width: '100%' }} />
        <div className="row-between"><span className="muted">Items</span><span>{inr(b.subtotal)}</span></div>
        {Number(b.discount) > 0 && <div className="row-between"><span className="muted">Discount</span><span>− {inr(b.discount)}</span></div>}
        <div className="row-between"><b>Total</b><b style={{ fontSize: 26 }}>{inr(b.total)}</b></div>
        <div className="muted small">{b.payment_method.toUpperCase()} · {b.payment_status === 'paid' ? 'paid' : 'payment pending'}</div>
      </div>
      {b.payment_method === 'upi' && !!b.upi_qr_text && b.status !== 'cancelled' && (
        <div className="box noprint" style={{ display: 'grid', gap: 8, justifyItems: 'center' }}>
          <b>Scan to pay {inr(b.total)}</b><Qr text={b.upi_qr_text} label={`UPI payment of ${inr(b.total)}`} /><span className="muted small">The money goes straight into your bank account.</span>
        </div>
      )}
      {b.payment_method === 'upi' && !b.upi_qr_text && <div className="low noprint">Add your UPI id in Store settings to show a payment QR on UPI bills.</div>}
      <div className="acts noprint">
        <button className="btn sm" onClick={() => window.print()}>Print bill</button>
        <a className="btn ghost sm" href={wa} target="_blank" rel="noreferrer noopener">Send on WhatsApp</a>
        {b.payment_status !== 'paid' && b.status !== 'cancelled' && <button className="btn ghost sm" disabled={busy} onClick={() => act('paid', null)}>Mark paid</button>}
        {b.status !== 'cancelled' && <button className="btn danger sm" disabled={busy} onClick={() => act('cancel', `Cancel bill ${b.bill_no}? The stock goes back.`)}>Cancel bill</button>}
      </div>
      <Link className="btn gold block noprint" href="/store/pos">New bill</Link>
    </div>
  );
}
function FromUrl() { const id = useSearchParams().get('id') ?? ''; return /^\d+$/.test(id) ? <Bill key={id} id={id} /> : <div className="page narrow"><Empty text="Bill not found." /></div>; }
export default function Page() { return <Shell roles={['retailer']}><Suspense><FromUrl /></Suspense></Shell>; }
