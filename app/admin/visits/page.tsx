'use client';
import { useEffect, useState } from 'react';
import { Shell } from '@/components/Shell';
import { TabBar } from '@/components/AdminBits';
import { Empty, Failed, Loading, when } from '@/components/market';
import { api } from '@/lib/api';
import { useDebounced } from '@/lib/hooks';

const RANGES: [string, string][] = [['7', '7 days'], ['30', '30 days'], ['90', '90 days']];

/** Every retailer visit an employee punched by scanning the shop's QR, across all distributors. */
function Visits() {
  const [days, setDays] = useState('30');
  const [text, setText] = useState('');
  const t = useDebounced(text.trim());
  const [rows, setRows] = useState<any[] | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [error, setError] = useState<{ message: string } | null>(null);
  const [more, setMore] = useState(false);
  const load = (before?: number) => api<any>('/admin/visits', { query: { days: Number(days), q: t || undefined, before, limit: 40 } })
    .then((r) => { setRows((x) => [...(before ? x ?? [] : []), ...r.visits]); setNext(r.next_before ?? null); setError(null); }).catch(setError).finally(() => setMore(false));
  useEffect(() => { setRows(null); load(); }, [days, t]);  // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="page narrow">
      <h1>Field visits</h1>
      <TabBar tabs={RANGES} value={days} onChange={setDays} />
      <input className="input" type="search" aria-label="Search shop or employee" placeholder="Search shop or employee" value={text} onChange={(e) => setText(e.target.value)} />
      {error ? <Failed error={error} retry={() => load()} /> : !rows ? <Loading /> : !rows.length ? <Empty text="No visits recorded in this period." /> : rows.map((v) => (
        <div key={v.id} className="box" style={{ display: 'grid', gap: 4 }}>
          <span className="row-between"><b>{v.shop_name}</b>{v.distance_m == null ? <span className="tag">No location</span> : <span className={`tag ${v.near ? 'ok' : 'warn'}`}>{v.near ? 'At the shop' : `${Math.round(v.distance_m)} m away`}</span>}</span>
          <span className="muted small">{v.employee_name} · {v.distributor_name ?? 'Distributor'}</span>
          <span className="muted small">{when(v.visited_at)}</span>
          {v.lat != null && v.lng != null && <a className="btn ghost sm" style={{ justifySelf: 'start' }} href={`https://maps.google.com/?q=${v.lat},${v.lng}`} target="_blank" rel="noreferrer noopener">Where it was scanned</a>}
        </div>
      ))}
      {next && <button className="btn ghost" disabled={more} onClick={() => { setMore(true); load(next); }}>Load older</button>}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Visits /></Shell>; }
