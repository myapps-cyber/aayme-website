'use client';
import { Suspense, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Shell } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api, newKey } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** Retailer: ask to return part of a delivered order. */
function NewReturn({ orderId }: { orderId: string }) {
  const router = useRouter();
  const order = useGet<any>(`/orders/${orderId}`);
  const [qty, setQty] = useState<Record<number, number>>({});
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const key = useRef(newKey());
  if (order.error) return <div className="page narrow"><Failed error={order.error} retry={order.reload} /></div>;
  if (!order.data) return <div className="page narrow"><Loading /></div>;
  const items = Object.entries(qty).filter(([, n]) => n > 0).map(([product_id, n]) => ({ product_id: Number(product_id), qty: n }));
  async function submit() {
    setBusy(true); setError('');
    try { await api('/returns', { body: { order_id: Number(orderId), reason: reason.trim(), items }, idempotent: key.current }); router.replace('/returns'); }
    catch (e: any) { setError(e.message); setBusy(false); }
  }
  return (
    <div className="page narrow">
      <h1>Return from order #{orderId}</h1>
      {order.data.items.map((i: any) => (
        <div key={i.product_id} className="box line" style={{ justifyContent: 'space-between' }}>
          <span><b>{i.name}</b><span className="muted small"> · delivered {i.qty}</span></span>
          <div className="stepper" style={{ width: 118 }}>
            <button aria-label={`One less ${i.name}`} onClick={() => setQty({ ...qty, [i.product_id]: Math.max(0, (qty[i.product_id] ?? 0) - 1) })}>−</button>
            <span aria-live="polite">{qty[i.product_id] ?? 0}</span>
            <button aria-label={`One more ${i.name}`} onClick={() => setQty({ ...qty, [i.product_id]: Math.min(i.qty, (qty[i.product_id] ?? 0) + 1) })}>+</button>
          </div>
        </div>
      ))}
      <div><label className="f" htmlFor="why">Reason</label><textarea id="why" className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
      {error && <div className="box err" role="alert">{error}</div>}
      <button className="btn gold block" disabled={busy || !items.length || reason.trim().length < 3} onClick={submit}>{busy ? 'Sending…' : 'Send return request'}</button>
    </div>
  );
}
function FromUrl() { const id = useSearchParams().get('order_id') ?? ''; return /^\d+$/.test(id) ? <NewReturn key={id} orderId={id} /> : <div className="page narrow"><Empty text="Order not found." /></div>; }
export default function Page() { return <Shell roles={['retailer']}><Suspense><FromUrl /></Suspense></Shell>; }
