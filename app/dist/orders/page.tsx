'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, inr } from '@/lib/api';
import { Shell, STATUS } from '@/components/Shell';

export default function Orders() {
  const [orders, setOrders] = useState<any[] | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    setOrders(null);
    api('/orders', { query: { status: status || undefined, limit: 100 } }).then((r) => setOrders(r.orders)).catch((e) => { setError(e.message); setOrders([]); });
  }, [status]);
  return (
    <Shell roles={['distributor', 'employee']}>
      <h2 style={{ margin: '20px 0 12px' }}>Orders</h2>
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', marginBottom: 12 }}>
        {[['', 'All'], ...Object.entries(STATUS).map(([k, v]) => [k, v[0]])].map(([k, l]) => <button key={k} className={`chip ${status === k ? 'on' : ''}`} onClick={() => setStatus(k)}>{l}</button>)}
      </div>
      {error && <div className="box err">{error}</div>}
      {orders === null ? <div className="skel" style={{ height: 80 }} /> : !orders.length ? <div className="box muted">No orders.</div> : (
        <div style={{ display: 'grid', gap: 10 }}>
          {orders.map((o) => {
            const [label, tone] = STATUS[o.status] ?? [o.status, ''];
            return (
              <Link key={o.id} href={`/dist/orders/detail?id=${o.id}`} className="box" style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <b>#{o.id} · {o.retailer_name}</b>
                  <div className="muted small">{o.salesperson_name ? `Sales: ${o.salesperson_name} → ` : ''}{o.distributor_name} · {o.item_count} items · {new Date(o.created_at).toLocaleString('en-IN')}{o.deliver_on ? ` · deliver ${o.deliver_on}` : ''}</div>
                </div>
                <span className={`tag ${tone}`}>{label}</span><b>{inr(o.total)}</b>
              </Link>
            );
          })}
        </div>
      )}
    </Shell>
  );
}
