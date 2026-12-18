'use client';
import { useEffect, useState } from 'react';
import { Shell } from '@/components/Shell';
import { Empty, Failed, Loading, when } from '@/components/market';
import { api } from '@/lib/api';

/** The stock ledger: every change to stock, with who and why. Newest first. */
function Movements() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [error, setError] = useState<{ message: string } | null>(null);
  const [more, setMore] = useState(false);
  const load = (before?: number) => api<any>('/inventory/movements', { query: { before, limit: 40 } }).then((r) => { setRows((x) => [...(before ? x ?? [] : []), ...r.movements]); setNext(r.next_before ?? null); setError(null); }).catch(setError).finally(() => setMore(false));
  useEffect(() => { load(); }, []);  // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="page narrow">
      <h1>Stock movements</h1>
      {error ? <Failed error={error} retry={() => load()} /> : !rows ? <Loading /> : !rows.length ? <Empty text="No movements yet." /> : rows.map((m) => (
        <div key={m.id} className="box" style={{ display: 'grid', gap: 4 }}>
          <span className="row-between"><b>{m.product}</b><b style={{ color: Number(m.delta) < 0 ? 'var(--danger)' : 'var(--green)' }}>{Number(m.delta) > 0 ? '+' : ''}{m.delta}</b></span>
          <span className="muted small">{String(m.reason ?? '').replace(/_/g, ' ')}{m.bucket === 'damaged' ? ' (damaged)' : ''} · balance {m.balance_after}{m.warehouse ? ` · ${m.warehouse}` : ''}{m.actor ? ` · ${m.actor}` : ''}{m.note ? ` · ${m.note}` : ''} · {when(m.created_at)}</span>
        </div>
      ))}
      {next && <button className="btn ghost" disabled={more} onClick={() => { setMore(true); load(next); }}>Load older</button>}
    </div>
  );
}
export default function Page() { return <Shell roles={['distributor']}><Movements /></Shell>; }
