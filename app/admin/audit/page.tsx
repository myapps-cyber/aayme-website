'use client';
import { useEffect, useState } from 'react';
import { Shell } from '@/components/Shell';
import { Empty, Failed, Loading, when } from '@/components/market';
import { api } from '@/lib/api';

const AREAS: [string, string][] = [['', 'All'], ['auth', 'Sign-ins'], ['admin', 'Admin'], ['catalog', 'Catalog'], ['ledger', 'Ledger'], ['onboarding', 'Onboarding'], ['commission', 'Commission']];

/** Append-only activity trail, newest first. */
function Audit() {
  const [action, setAction] = useState('');
  const [actor, setActor] = useState('');
  const [rows, setRows] = useState<any[] | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [error, setError] = useState<{ message: string } | null>(null);
  const load = (before?: number) => api<any>('/admin/audit', { query: { action: action || undefined, actor_id: actor || undefined, before, limit: 40 } }).then((r) => { setRows((x) => [...(before ? x ?? [] : []), ...r.entries]); setNext(r.next_before ?? null); setError(null); }).catch(setError);
  useEffect(() => { setRows(null); const t = setTimeout(() => load(), 250); return () => clearTimeout(t); }, [action, actor]);  // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="page narrow">
      <h1>Activity trail</h1>
      <div className="chips">{AREAS.map(([v, l]) => <button key={l} className={`chip ${action === v ? 'on' : ''}`} onClick={() => setAction(v)}>{l}</button>)}</div>
      <input className="input" inputMode="numeric" aria-label="Actor id" placeholder="Actor id (optional)" value={actor} onChange={(e) => setActor(e.target.value.replace(/\D/g, ''))} />
      {error ? <Failed error={error} retry={() => load()} /> : !rows ? <Loading /> : !rows.length ? <Empty text="No activity." /> : rows.map((e) => (
        <div key={e.id} className="box" style={{ display: 'grid', gap: 2 }}>
          <b>{e.action}</b>
          <span className="muted small">{e.actor_name ?? 'system'}{e.actor_role ? ` (${e.actor_role})` : ''} · {e.entity} {e.entity_id ?? ''} · {when(e.created_at)}</span>
          {e.meta ? <span className="muted small" style={{ overflowWrap: 'anywhere' }}>{JSON.stringify(e.meta).slice(0, 300)}</span> : null}
        </div>
      ))}
      {next && <button className="btn ghost" onClick={() => load(next)}>Load older</button>}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Audit /></Shell>; }
