'use client';
import { useState } from 'react';
import { Shell } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { useGet } from '@/lib/hooks';

/** Batches that are expired or about to expire, soonest first. */
function Expiring() {
  const [days, setDays] = useState('30');
  const q = useGet<any>('/catalog/expiring', { days });
  return (
    <div className="page narrow">
      <h1>Expiring stock</h1>
      <div className="chips">{['7', '30', '60', '90'].map((d) => <button key={d} className={`chip ${days === d ? 'on' : ''}`} onClick={() => setDays(d)}>{d} days</button>)}</div>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.batches.length ? <Empty text="Nothing expiring in this window." /> : q.data.batches.map((b: any) => (
        <div key={b.id} className="box" style={{ display: 'grid', gap: 4 }}>
          <span className="row-between"><b>{b.name}</b><span className={`tag ${b.expired ? 'bad' : b.days_left <= 7 ? 'warn' : ''}`}>{b.expired ? 'Expired' : `${b.days_left}d left`}</span></span>
          <span className="muted small">Batch {b.batch_no} · {b.qty} units · expires {b.expiry_date}</span>
        </div>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['distributor']}><Expiring /></Shell>; }
