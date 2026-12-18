'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Shell, STATUS } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const todayIst = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const shift = (d: string, n: number) => new Date(new Date(d + 'T00:00:00Z').getTime() + n * 86400_000).toISOString().slice(0, 10);
const MODE: Record<string, string> = { cash: 'Cash', card: 'Card', upi: 'UPI', cod: 'Cash on delivery' };

/** The whole day's account book: sales by how they were paid, what has come in, and every bill and order. */
function DayBook() {
  const [date, setDate] = useState(todayIst());
  const q = useGet<any>('/store/daybook', { date });
  const d = q.data;
  return (
    <div className="page narrow">
      <div className="row-between"><h1>Day book</h1><Link className="btn sm" href="/store/pos">New bill</Link></div>
      <div className="row-between">
        <button className="btn ghost sm" onClick={() => setDate(shift(date, -1))}>‹ Previous</button>
        <input className="input" aria-label="Date" style={{ width: 'auto' }} type="date" value={date} max={todayIst()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        <button className="btn ghost sm" disabled={date >= todayIst()} onClick={() => setDate(shift(date, 1))}>Next ›</button>
      </div>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !d ? <Loading /> : (<>
        <div className="stats">
          <div className="box"><b>{inr(d.total_sales)}</b><span className="muted small">Total sales</span></div>
          <div className="box"><b style={{ color: 'var(--green)' }}>{inr(d.collected)}</b><span className="muted small">Collected</span></div>
          <div className="box"><b style={{ color: Number(d.pending) > 0 ? 'var(--danger)' : undefined }}>{inr(d.pending)}</b><span className="muted small">Still to collect</span></div>
          <div className="box"><b>{d.bills} · {d.online_orders}</b><span className="muted small">Bills · online orders</span></div>
        </div>
        <h2>By payment</h2>
        <div className="box" style={{ display: 'grid', gap: 6 }}>{Object.entries(d.by_mode).map(([k, v]: any) => <div key={k} className="row-between"><span>{MODE[k]} ({v.count})</span><b>{inr(v.amount)}</b></div>)}</div>
        {d.cancelled > 0 && <div className="muted small">{d.cancelled} cancelled and left out of the totals.</div>}
        <h2>Bills and orders</h2>
        {!d.orders.length ? <Empty text="Nothing on this day." /> : d.orders.map((o: any) => (
          <Link key={o.id} className="box" style={{ display: 'grid', gap: 4 }} href={o.channel === 'counter' ? `/store/bill?id=${o.id}` : '/store/orders'}>
            <span className="row-between"><b>{o.channel === 'counter' ? o.bill_no : `Online #${o.id}`} · {inr(o.total)}</b><span className={`tag ${['cancelled', 'rejected'].includes(o.status) ? 'bad' : o.payment_status === 'paid' ? 'ok' : 'warn'}`}>{o.status === 'delivered' && o.channel === 'counter' ? MODE[o.payment_method] : STATUS[o.status]?.[0] ?? o.status}</span></span>
            <span className="muted small">{new Date(o.created_at).toLocaleTimeString('en-IN')} · {o.item_count} {o.item_count === 1 ? 'item' : 'items'}{o.customer_name ? ` · ${o.customer_name}` : ''} · {o.payment_status === 'paid' ? 'paid' : 'payment pending'}</span>
          </Link>
        ))}
      </>)}
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><DayBook /></Shell>; }
