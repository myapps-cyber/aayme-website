'use client';
import { useState } from 'react';
import { Shell } from '@/components/Shell';
import { Failed, Loading } from '@/components/market';
import { useGet } from '@/lib/hooks';

const label = (k: string) => k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const isMoney = (k: string) => /amount|total|due|balance|paid|value|revenue|sales/.test(k) && !/count|days|pct|rate/.test(k);
const show = (k: string, v: any) => (isMoney(k) && v !== '' && v != null && !isNaN(Number(v)) ? `₹${v}` : String(v));

/** Money checks between payments and the khata. Anything that appears in a list needs a person to look at it. */
function Recon() {
  const [days, setDays] = useState('30');
  const q = useGet<any>('/collections/reconciliation', { days });
  return (
    <div className="page narrow">
      <h1>Payment reconciliation</h1>
      <div className="chips">{['7', '30', '90'].map((d) => <button key={d} className={`chip ${days === d ? 'on' : ''}`} onClick={() => setDays(d)}>{d} days</button>)}</div>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : Object.entries(q.data).map(([name, v]: [string, any]) => Array.isArray(v) ? (
        <section key={name} style={{ display: 'grid', gap: 8 }}>
          <h2 style={{ margin: 0 }}>{label(name)} ({v.length})</h2>
          {!v.length ? <div className="muted small">Nothing to review.</div> : v.slice(0, 50).map((r: any, i: number) => <div key={i} className="box" style={{ display: 'grid', gap: 2 }}>{Object.entries(r).map(([k, x]) => <span key={k} className="muted small">{label(k)}: {show(k, x)}</span>)}</div>)}
        </section>
      ) : v && typeof v === 'object' ? (
        <div key={name} className="box" style={{ display: 'grid', gap: 6 }}><b>{label(name)}</b>{Object.entries(v).map(([k, x]) => <div key={k} className="row-between"><span className="muted">{label(k)}</span><span>{show(k, x)}</span></div>)}</div>
      ) : <div key={name} className="row-between"><span className="muted">{label(name)}</span><span>{show(name, v)}</span></div>)}
    </div>
  );
}
export default function Page() { return <Shell roles={['distributor']}><Recon /></Shell>; }
