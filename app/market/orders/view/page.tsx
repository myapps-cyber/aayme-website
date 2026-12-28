'use client';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { setCartQty } from '@/lib/cart';
import { Shell, STATUS } from '@/components/Shell';
import { Empty, Failed, Loading, when } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const STEPS = ['placed', 'accepted', 'out_for_delivery', 'delivered'];

function Order({ id }: { id: string }) {
  const router = useRouter();
  const q = useGet<any>(`/customer/orders/${id}`);
  const [busy, setBusy] = useState(false);
  if (q.error) return <div className="page"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page"><Loading /></div>;
  const o = q.data;
  const at = STEPS.indexOf(o.status);
  async function cancel() {
    if (!window.confirm(`Cancel order #${o.id}?`)) return;
    setBusy(true);
    try { await api(`/customer/orders/${id}/cancel`, { method: 'POST', body: {} }); q.reload(); } catch (e: any) { alert(e.message); } finally { setBusy(false); }
  }
  return (
    <div className="page narrow">
      <div className="row-between"><h1>{o.store_name}</h1><span className={`tag ${STATUS[o.status]?.[1] ?? ''}`}>{STATUS[o.status]?.[0] ?? o.status}</span></div>
      <div className="muted">Order #{o.id} · {when(o.created_at)}</div>
      {at >= 0 && <div className="tl">{STEPS.map((s, i) => <span key={s} className={`st ${i <= at ? 'done' : ''}`}>{STATUS[s][0]}</span>)}</div>}
      {o.fulfilment === 'pickup' ? <div className="box"><div className="muted small">Self pickup</div>Collect it from the shop. There is no delivery fee.</div> : o.delivery_address && <div className="box"><div className="muted small">Deliver to</div>{o.delivery_address}</div>}
      <div className="box" style={{ display: 'grid', gap: 8 }}>
        {o.items.map((i: any) => <div key={i.id} className="row-between"><span>{i.name} × {i.qty}</span><b>{inr(i.line_total)}</b></div>)}
        <hr style={{ width: '100%', border: 0, borderTop: '1px solid var(--border)' }} />
        <div className="row-between"><span className="muted">Delivery fee</span><span>{Number(o.delivery_fee) ? inr(o.delivery_fee) : 'Free'}</span></div>
        <div className="row-between"><b>Total</b><b style={{ fontSize: 20 }}>{inr(o.total)}</b></div>
        <div className="muted small">{o.payment_method === 'cod' ? 'Cash on delivery' : 'UPI'} · {o.payment_status === 'paid' ? 'Paid' : 'Payment pending'}</div>
      </div>
      <div className="acts">
        {['delivered', 'cancelled', 'rejected'].includes(o.status) && !!o.retailer_id && <button className="btn" onClick={() => { for (const i of o.items) setCartQty({ id: o.retailer_id, name: o.store_name }, { id: i.product_id, name: i.name, price: i.unit_price, unit: i.unit, stock_qty: 99 }, i.qty); router.push('/market/basket'); }}>↻ Order again</button>}
        {o.store_phone && <a className="btn ghost" href={`tel:${o.store_phone}`}>Call the store</a>}
        {o.status === 'placed' && <button className="btn danger" disabled={busy} onClick={cancel}>Cancel order</button>}
      </div>
    </div>
  );
}
function FromUrl() { const id = useSearchParams().get('id') ?? ''; return /^\d+$/.test(id) ? <Order key={id} id={id} /> : <div className="page"><Empty text="Order not found." /></div>; }
export default function Page() { return <Shell roles={['customer']}><Suspense><FromUrl /></Suspense></Shell>; }
