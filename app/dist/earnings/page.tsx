'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Shell } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const day = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** A freelancer's home: what they earned, how many retailers and orders it came from, and each earning. */
function Earnings() {
  const s = useGet<any>('/freelancer/summary');
  const [limit, setLimit] = useState(30);
  const e = useGet<any>('/freelancer/earnings', { limit });
  return (
    <div className="page narrow">
      <div className="row-between"><h1>Earnings</h1><Link className="btn sm" href="/dist/retailers/new">+ Add a retailer</Link></div>
      {s.error ? <Failed error={s.error} retry={s.reload} /> : !s.data ? <Loading /> : (<>
        <div className="stores">
          <div className="box"><span className="muted small">This month</span><b style={{ fontSize: 22, color: '#15803D' }}>{inr(s.data.this_month)}</b></div>
          <div className="box"><span className="muted small">Total earned (net)</span><b style={{ fontSize: 22, color: '#15803D' }}>{inr(s.data.net)}</b></div>
          <div className="box"><span className="muted small">Retailers</span><b style={{ fontSize: 22 }}>{s.data.retailers}</b></div>
          <div className="box"><span className="muted small">Delivered orders</span><b style={{ fontSize: 22 }}>{s.data.delivered_orders}</b></div>
        </div>
        <span className="muted small">You earn {s.data.commission_percent}% of what your retailers buy (excluding GST), once the order is delivered. A return takes back its share{Number(s.data.reversed) ? ` (returns so far: ${inr(Math.abs(Number(s.data.reversed)))})` : ''}.</span>
      </>)}
      <h2>Recent earnings</h2>
      {e.error ? <Failed error={e.error} retry={e.reload} /> : !e.data ? <Loading /> : !e.data.entries.length ? <Empty text="Nothing earned yet. When a retailer you added gets an order delivered, it shows here." /> : (<>
        {e.data.entries.map((x: any) => (
          <div key={x.id} className="box row-between">
            <span style={{ display: 'grid' }}><b>{x.shop_name ?? 'Retailer'}</b><span className="muted small">Order #{x.order_id} · {day(x.occurred_at)} · {x.rate_percent}% of {inr(x.basis)}{x.kind === 'reversal' ? ' · return' : ''}</span></span>
            <b style={{ color: Number(x.amount) < 0 ? '#c0392b' : '#15803D' }}>{Number(x.amount) < 0 ? '−' : '+'} {inr(Math.abs(Number(x.amount)))}</b>
          </div>
        ))}
        {e.data.total > e.data.entries.length && <button className="btn ghost" onClick={() => setLimit(limit + 30)}>Show more</button>}
      </>)}
    </div>
  );
}
export default function Page() { return <Shell roles={['distributor']}><Earnings /></Shell>; }
