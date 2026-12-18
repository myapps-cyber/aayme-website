'use client';
import { useState } from 'react';
import { Shell } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const todayIst = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const back = (n: number) => new Date(new Date(todayIst() + 'T00:00:00Z').getTime() - n * 86400_000).toISOString().slice(0, 10);
const csv = (name: string, rows: (string | number)[][]) => {
  const text = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = name; a.click(); URL.revokeObjectURL(a.href);
};

/** Sales for a chosen period: day by day, by channel, and the best-selling products. */
function Reports() {
  const [from, setFrom] = useState(back(29));
  const [to, setTo] = useState(todayIst());
  const q = useGet<any>('/store/reports/sales', { from, to });
  const preset = (n: number) => { setFrom(back(n - 1)); setTo(todayIst()); };
  const d = q.data;
  const total = d ? d.by_channel.reduce((t: number, c: any) => t + Number(c.total), 0) : 0;
  const orders = d ? d.by_channel.reduce((t: number, c: any) => t + c.orders, 0) : 0;
  const max = d ? Math.max(1, ...d.by_day.map((x: any) => Number(x.total))) : 1;
  return (
    <div className="page narrow">
      <h1>Sales reports</h1>
      <div className="chips">{([7, 30, 90] as const).map((n) => <button key={n} className={`chip ${from === back(n - 1) && to === todayIst() ? 'on' : ''}`} onClick={() => preset(n)}>Last {n} days</button>)}</div>
      <div className="acts">
        <div><label className="f" htmlFor="rf">From</label><input id="rf" className="input" type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} /></div>
        <div><label className="f" htmlFor="rt">To</label><input id="rt" className="input" type="date" value={to} min={from} max={todayIst()} onChange={(e) => e.target.value && setTo(e.target.value)} /></div>
      </div>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !d ? <Loading /> : (<>
        <div className="stats">
          <div className="box"><b>{inr(total)}</b><span className="muted small">Sales</span></div>
          <div className="box"><b>{orders}</b><span className="muted small">Bills and orders</span></div>
          <div className="box"><b>{orders ? inr(total / orders) : inr(0)}</b><span className="muted small">Average sale</span></div>
        </div>
        <h2>By channel</h2>
        <div className="box" style={{ display: 'grid', gap: 6 }}>
          {d.by_channel.length ? d.by_channel.map((c: any) => <div key={c.channel} className="row-between"><span>{c.channel === 'counter' ? 'Counter bills' : 'Online orders'} ({c.orders})</span><b>{inr(c.total)}</b></div>) : <span className="muted small">No sales in this period.</span>}
        </div>
        <div className="row-between"><h2 style={{ margin: 0 }}>Best sellers</h2>{!!d.top_products.length && <button className="btn ghost sm" onClick={() => csv(`best-sellers-${from}-${to}.csv`, [['Product', 'Quantity', 'Amount'], ...d.top_products.map((p: any) => [p.name, p.qty, p.amount])])}>Download CSV</button>}</div>
        <div className="box" style={{ display: 'grid', gap: 6 }}>
          {d.top_products.length ? d.top_products.map((p: any) => <div key={p.name} className="row-between"><span>{p.name} × {p.qty}</span><b>{inr(p.amount)}</b></div>) : <span className="muted small">Nothing sold in this period.</span>}
        </div>
        <div className="row-between"><h2 style={{ margin: 0 }}>Day by day</h2>{!!d.by_day.length && <button className="btn ghost sm" onClick={() => csv(`sales-by-day-${from}-${to}.csv`, [['Date', 'Sales', 'Total'], ...d.by_day.map((x: any) => [x.date, x.orders, x.total])])}>Download CSV</button>}</div>
        {!d.by_day.length ? <Empty text="No sales in this period." /> : (
          <div className="box" style={{ display: 'grid', gap: 8 }}>
            {[...d.by_day].reverse().map((x: any) => (
              <div key={x.date} style={{ display: 'grid', gap: 3 }}>
                <span className="row-between"><span>{new Date(x.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {x.orders} {x.orders === 1 ? 'sale' : 'sales'}</span><b>{inr(x.total)}</b></span>
                <div aria-hidden="true" style={{ height: 6, borderRadius: 3, background: '#e7ecf3' }}><div style={{ width: `${(Number(x.total) / max) * 100}%`, height: '100%', borderRadius: 3, background: 'var(--green)' }} /></div>
              </div>
            ))}
          </div>
        )}
      </>)}
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Reports /></Shell>; }
