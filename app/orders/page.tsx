'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, getSession, inr } from '@/lib/api';
import { SiteFooter } from '@/components/SiteFooter';
import { Header } from '@/components/Header';

const STATUS: Record<string, [string, string]> = {
  placed: ['Placed', 'warn'], accepted: ['Accepted', 'ok'], dispatched: ['Dispatched', 'ok'], out_for_delivery: ['Out for delivery', 'ok'],
  delivered: ['Delivered', 'ok'], rejected: ['Rejected', 'bad'], cancelled: ['Cancelled', 'bad'],
};

export default function Orders() {
  const router = useRouter();
  const [orders, setOrders] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  useEffect(() => { if (!getSession()) router.replace('/login'); }, [router]);
  useEffect(() => {
    setOrders(null);
    api('/orders', { query: { status: status || undefined } }).then((r) => setOrders(r.orders)).catch((e) => { setError(e.message); setOrders([]); });
  }, [status]);
  return (
    <>
      <Header active="orders" />
      <main className="container" style={{ paddingBottom: 48 }}>
        <h2 style={{ margin: '20px 0 12px' }}>My orders</h2>
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', marginBottom: 12 }}>
          {[['', 'All'], ...Object.entries(STATUS).map(([k, v]) => [k, v[0]])].map(([k, l]) => <button key={k} className={`chip ${status === k ? 'on' : ''}`} onClick={() => setStatus(k)}>{l}</button>)}
        </div>
        {error && <div className="box err" role="alert">{error}</div>}
        {orders === null ? <div style={{ display: 'grid', gap: 10 }}>{[0, 1, 2].map((i) => <div key={i} className="skel" style={{ height: 76 }} />)}</div>
          : !orders.length ? <div className="box" style={{ textAlign: 'center', padding: 40 }}><div style={{ fontSize: 40 }}>📦</div><b>No orders yet</b><p className="muted">Orders you place will show up here.</p><Link href="/shop" className="btn">Start shopping</Link></div>
          : <div style={{ display: 'grid', gap: 10 }}>
            {orders.map((o) => {
              const [label, tone] = STATUS[o.status] ?? [o.status, ''];
              return (
                <Link key={o.id} href={`/orders/detail?id=${o.id}`} className="box" style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: 200 }}><b>Order #{o.id}</b><div className="muted small">{o.distributor_name} · {o.item_count} {o.item_count === 1 ? 'item' : 'items'} · {new Date(o.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div></div>
                  <span className={`tag ${tone}`}>{label}</span><b style={{ fontSize: 18 }}>{inr(o.total)}</b>
                </Link>
              );
            })}
          </div>}
      </main>
      <SiteFooter />
    </>
  );
}
