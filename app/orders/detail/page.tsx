'use client';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, getSession, inr } from '@/lib/api';
import { SiteFooter } from '@/components/SiteFooter';
import { Header } from '@/components/Header';

const STEPS = [['placed', 'Placed'], ['accepted', 'Accepted'], ['dispatched', 'Dispatched'], ['out_for_delivery', 'Out for delivery'], ['delivered', 'Delivered']];

function Detail() {
  const router = useRouter();
  const id = useSearchParams().get('id');
  const [o, setO] = useState<any>(null);
  const [error, setError] = useState('');
  useEffect(() => { if (!getSession()) router.replace('/login'); }, [router]);
  useEffect(() => { if (id) api(`/orders/${id}`).then(setO).catch((e) => setError(e.message)); }, [id]);
  const reached = o ? STEPS.findIndex(([k]) => k === o.status) : -1;
  const closed = o && ['rejected', 'cancelled'].includes(o.status);
  const gst = o?.items?.reduce((s: number, i: any) => s + (Number(i.line_total) - Number(i.unit_price) * i.qty), 0) ?? 0;
  return (
    <main className="container" style={{ paddingBottom: 48 }}>
      <Link href="/orders" className="muted" style={{ display: 'inline-block', margin: '16px 0' }}>← All orders</Link>
      {error && <div className="box err" role="alert">{error}</div>}
      {!o && !error && <div className="skel" style={{ height: 240 }} />}
      {o && (
        <div style={{ display: 'grid', gap: 14 }}>
          <div className="box">
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div><h2 style={{ margin: 0 }}>Order #{o.id}</h2><div className="muted small">{o.distributor_name} · {new Date(o.created_at).toLocaleString('en-IN')}{o.invoice_no ? ` · Invoice ${o.invoice_no}` : ''}</div></div>
              <div style={{ textAlign: 'right' }}><div className="muted small">{o.payment_method === 'cod' ? 'Cash on delivery' : 'Khata (credit)'}</div><b style={{ fontSize: 22 }}>{inr(o.total)}</b></div>
            </div>
            <div className="tl" style={{ marginTop: 14 }}>
              {closed ? <span className="st" style={{ background: '#d93a551a', color: 'var(--danger)' }}>{o.status === 'rejected' ? 'Rejected by distributor' : 'Cancelled'}</span>
                : STEPS.map(([k, l], i) => <span key={k} className={`st ${i <= reached ? 'done' : ''}`}>{i <= reached ? '✓ ' : ''}{l}</span>)}
            </div>
          </div>
          <div className="box" style={{ padding: 0, overflow: 'hidden' }}>
            <b style={{ display: 'block', padding: 16 }}>Items</b>
            {o.items.map((i: any) => (
              <div key={i.product_id} style={{ display: 'flex', gap: 12, padding: '12px 16px', borderTop: '1px solid var(--border)', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 180 }}>{i.name}<div className="muted small">{i.qty} × {inr(i.unit_price)} · GST {i.gst_rate_bps / 100}%{i.ordered_qty !== i.qty ? ` · ordered ${i.ordered_qty}` : ''}</div></div>
                <b>{inr(i.line_total)}</b>
              </div>
            ))}
            <div style={{ padding: 16, borderTop: '1px solid var(--border)', display: 'grid', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span className="muted">GST included</span><span>{inr(gst)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 18 }}><span>Total</span><span>{inr(o.total)}</span></div>
            </div>
          </div>
          {getSession()?.role === 'retailer' && !!o.distributor_id && (
            <div className="acts"><button className="btn sm" onClick={() => {
              // put the same items back in the cart for this distributor, then open the shop with the cart showing (current prices and stock are applied there)
              const cart: Record<number, number> = {}; for (const i of o.items) cart[i.product_id] = i.qty;
              localStorage.setItem(`aayme.cart.${o.distributor_id}`, JSON.stringify(cart)); localStorage.setItem('aayme.store', String(o.distributor_id));
              router.push('/shop?cart=1');
            }}>↻ Order these items again</button></div>)}
          {o.status === 'delivered' && <div className="acts"><Link className="btn ghost sm" href={`/returns/new?order_id=${o.id}`}>Return items from this order</Link><Link className="btn ghost sm" href="/returns">My returns</Link></div>}
        </div>
      )}
    </main>
  );
}

export default function OrderDetail() {
  return <><Header active="orders" /><Suspense fallback={<div className="container"><div className="skel" style={{ height: 240, marginTop: 24 }} /></div>}><Detail /></Suspense><SiteFooter /></>;
}
