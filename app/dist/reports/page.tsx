'use client';
import { useState } from 'react';
import { Shell } from '@/components/Shell';
import { Failed, Loading } from '@/components/market';
import { inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const iso = (offset: number) => new Date(Date.now() - offset * 86400000).toISOString().slice(0, 10);

/** Sales, collections and who owes the most, for a chosen period. */
function Summary() {
  const [days, setDays] = useState('30');
  const q = useGet<any>('/reports/summary', { from: iso(Number(days) - 1), to: iso(0) });
  const d = q.data;
  return (
    <div className="page narrow">
      <h1>Business summary</h1>
      <div className="chips">{['7', '30', '90'].map((x) => <button key={x} className={`chip ${days === x ? 'on' : ''}`} onClick={() => setDays(x)}>{x} days</button>)}</div>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !d ? <Loading /> : (<>
        <div className="stats">
          <div className="box"><b>{inr(d.invoiced)}</b><span className="muted small">Invoiced</span></div>
          <div className="box"><b style={{ color: 'var(--green)' }}>{inr(d.collected)}</b><span className="muted small">Collected</span></div>
          <div className="box"><b>{inr(d.collected_cash)}</b><span className="muted small">Cash</span></div>
          <div className="box"><b>{inr(d.collected_online)}</b><span className="muted small">Online</span></div>
        </div>
        <div className="box"><b style={{ fontSize: 24, color: 'var(--warn, #b7791f)' }}>{inr(d.outstanding)}</b><div className="muted small">Outstanding with retailers</div></div>
        <h2>Orders by status</h2>
        <div className="box" style={{ display: 'grid', gap: 6 }}>
          {!Object.keys(d.orders).length ? <span className="muted small">No orders in this period.</span> : Object.entries(d.orders).map(([s, v]: any) => <div key={s} className="row-between"><span>{s.replace(/_/g, ' ')}</span><span className="muted">{v.count} · {inr(v.total)}</span></div>)}
        </div>
        <h2>Biggest dues</h2>
        <div className="box" style={{ display: 'grid', gap: 6 }}>
          {d.top_debtors.length ? d.top_debtors.map((t: any) => <div key={t.shop_name} className="row-between"><span>{t.shop_name}</span><b style={{ color: 'var(--danger)' }}>{inr(t.due)}</b></div>) : <span className="muted small">Nobody owes anything.</span>}
        </div>
      </>)}
    </div>
  );
}
export default function Page() { return <Shell roles={['distributor']}><Summary /></Shell>; }
