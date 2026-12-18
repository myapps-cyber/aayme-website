'use client';
import { useEffect, useState } from 'react';
import { Shell } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** Every commission entry (earned and reversed), plus the per-distributor total on outside-network orders. */
function Entries() {
  const [settled, setSettled] = useState<'' | '0' | '1'>('');
  const report = useGet<any>('/admin/commissions');
  const [rows, setRows] = useState<any[] | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [error, setError] = useState<{ message: string } | null>(null);
  const load = (before?: number) => api<any>('/admin/commission/entries', { query: { settled: settled || undefined, before, limit: 40 } }).then((r) => { setRows((x) => [...(before ? x ?? [] : []), ...r.entries]); setNext(r.next_before ?? null); setError(null); }).catch(setError);
  useEffect(() => { setRows(null); load(); }, [settled]);  // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="page narrow">
      <h1>Commission entries</h1>
      <h2>By distributor</h2>
      {(report.data?.commissions ?? []).map((c: any) => <div key={c.distributor_id} className="box" style={{ display: 'grid', gap: 2 }}><b>{c.business_name}</b><span className="muted small">{c.orders} orders · gross {inr(c.gross_paise / 100)} · commission {inr(c.commission_paise / 100)}</span></div>)}
      <h2>Entries</h2>
      <div className="chips">{([['', 'All'], ['0', 'Unsettled'], ['1', 'Settled']] as const).map(([v, l]) => <button key={v} className={`chip ${settled === v ? 'on' : ''}`} onClick={() => setSettled(v)}>{l}</button>)}</div>
      {error ? <Failed error={error} retry={() => load()} /> : !rows ? <Loading /> : !rows.length ? <Empty text="No entries." /> : rows.map((e) => (
        <div key={e.id} className="box" style={{ display: 'grid', gap: 2 }}>
          <span className="row-between"><span>{e.business_name} · order #{e.order_id}</span><b style={{ color: Number(e.amount) < 0 ? 'var(--green)' : undefined }}>{inr(e.amount)}</b></span>
          <span className="muted small">{e.kind} · basis {inr(e.basis)} · {e.mode === 'percent' ? `${e.value}%` : `₹${e.value}/unit`}{e.settlement_id ? ` · statement #${e.settlement_id}` : ' · unsettled'}</span>
        </div>
      ))}
      {next && <button className="btn ghost" onClick={() => load(next)}>Load older</button>}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Entries /></Shell>; }
