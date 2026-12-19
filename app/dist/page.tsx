'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api, getSession, inr } from '@/lib/api';
import { Shell, STATUS } from '@/components/Shell';

const ROLES = ['distributor', 'employee'];

export default function Dashboard() {
  const [orders, setOrders] = useState<any[] | null>(null);
  const [cat, setCat] = useState<any>(null);
  const [retailers, setRetailers] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [sub, setSub] = useState<any>(null);
  useEffect(() => {
    api('/orders', { query: { limit: 100 } }).then((r) => setOrders(r.orders)).catch((e) => { setError(e.message); setOrders([]); });
    api('/catalog', { query: { limit: 1 } }).then((r) => setCat(r.summary)).catch(() => {});
    api('/distributor/retailers').then((r) => setRetailers(r.retailers.length)).catch(() => {});
    if (getSession()?.role === 'distributor') api('/subscription').then(setSub).catch(() => {});
  }, []);
  const count = (s: string) => (orders ?? []).filter((o) => o.status === s).length;
  const today = new Date().toDateString();
  const todayValue = (orders ?? []).filter((o) => new Date(o.created_at).toDateString() === today && !['rejected', 'cancelled'].includes(o.status)).reduce((s, o) => s + Number(o.total), 0);
  const tiles: [string, string | number, string?][] = [
    ['New orders', count('placed'), '/dist/orders'], ['To dispatch', count('accepted'), '/dist/orders'], ['Out for delivery', count('out_for_delivery'), '/dist/orders'],
    ['Value of orders today', inr(todayValue)], ['Retailers', retailers ?? '…', '/dist/retailers'], ['Products', cat?.total ?? '…', '/dist/catalog'],
    ['Low stock', cat?.low_stock ?? '…', '/dist/catalog'], ['Out of stock', cat?.out_of_stock ?? '…', '/dist/catalog'],
  ];
  return (
    <Shell roles={ROLES}>
      <h2 style={{ margin: '20px 0 12px' }}>Dashboard</h2>
      {sub && !sub.free_mode && sub.status !== 'active' && (
        <div className="box" style={{ marginBottom: 12, borderColor: sub.status === 'expired' ? 'var(--danger)' : 'var(--gold, #f5b400)', display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ flex: 1, minWidth: 220 }}><b>{sub.status === 'expired' ? 'Your subscription has ended.' : `Your subscription ends in ${sub.days_left} day${sub.days_left === 1 ? '' : 's'}.`}</b>{sub.pending ? ' A payment is waiting for confirmation.' : ' Renew to keep taking orders.'}</span>
          <Link className="btn sm" href="/dist/subscription">{sub.pending ? 'See status' : 'Renew now'}</Link>
        </div>
      )}
      {error && <div className="box err">{error}</div>}
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(190px,1fr))' }}>
        {tiles.map(([label, value, href]) => {
          const inner = <><div className="muted small">{label}</div><div style={{ fontSize: 26, fontWeight: 800 }}>{value}</div></>;
          return href ? <Link key={label} href={href} className="card">{inner}</Link> : <div key={label} className="card">{inner}</div>;
        })}
      </div>
      <h3 style={{ margin: '28px 0 10px' }}>Latest orders</h3>
      <div style={{ display: 'grid', gap: 10 }}>
        {(orders ?? []).slice(0, 8).map((o) => {
          const [label, tone] = STATUS[o.status] ?? [o.status, ''];
          return (
            <Link key={o.id} href={`/dist/orders/detail?id=${o.id}`} className="box" style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 180 }}><b>#{o.id} · {o.retailer_name}</b><div className="muted small">{o.item_count} items · {new Date(o.created_at).toLocaleString('en-IN')}</div></div>
              <span className={`tag ${tone}`}>{label}</span><b>{inr(o.total)}</b>
            </Link>
          );
        })}
        {orders && !orders.length && <div className="box muted">No orders yet.</div>}
      </div>
    </Shell>
  );
}
