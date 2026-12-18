'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Shell } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const KINDS: [string, string, string][] = [['contract', 'Contract', 'Special prices for named retailers'], ['promotion', 'Promotion', 'Time-limited offer for chosen retailers'], ['group', 'Group', 'A standing price tier for a group of retailers'], ['regional', 'Regional', 'Prices for retailers in certain pincodes']];

/** Customer-specific pricing: contract, promotion, group and regional price lists. The higher priority wins when lists overlap. */
function PriceLists() {
  const router = useRouter();
  const q = useGet<any>('/pricing/lists');
  const [f, setF] = useState({ name: '', kind: 'contract', valid_from: '', valid_to: '', pins: '', priority: '0' });
  const [above, setAbove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function create() {
    setBusy(true); setError('');
    try {
      const l = await api<any>('/pricing/lists', { body: { name: f.name.trim(), kind: f.kind, priority: Number(f.priority) || 0, allow_above_standard: above,
        ...(f.valid_from ? { valid_from: f.valid_from } : {}), ...(f.valid_to ? { valid_to: f.valid_to } : {}), ...(f.kind === 'regional' ? { pincode_prefixes: f.pins.split(/[,\s]+/).filter(Boolean) } : {}) } });
      router.push(`/dist/pricing/view?id=${l.id}`);
    } catch (e: any) { setError(e.message); setBusy(false); }
  }
  return (
    <div className="page narrow">
      <h1>Price lists</h1>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ margin: 0 }}>New price list</h2>
        <div><label className="f" htmlFor="nm">Name</label><input id="nm" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div className="chips">{KINDS.map(([k, l]) => <button key={k} className={`chip ${f.kind === k ? 'on' : ''}`} onClick={() => setF({ ...f, kind: k })}>{l}</button>)}</div>
        <div className="muted small">{KINDS.find(([k]) => k === f.kind)?.[2]}</div>
        {f.kind === 'regional' && <div><label className="f" htmlFor="pin">Pincode prefixes (comma separated)</label><input id="pin" className="input" value={f.pins} onChange={(e) => setF({ ...f, pins: e.target.value })} placeholder="e.g. 4000, 1100" /></div>}
        <div className="acts">
          <div><label className="f" htmlFor="vf">Valid from</label><input id="vf" className="input" type="date" value={f.valid_from} onChange={(e) => setF({ ...f, valid_from: e.target.value })} /></div>
          <div><label className="f" htmlFor="vt">Valid to</label><input id="vt" className="input" type="date" value={f.valid_to} onChange={(e) => setF({ ...f, valid_to: e.target.value })} /></div>
          <div style={{ width: 90 }}><label className="f" htmlFor="pr">Priority</label><input id="pr" className="input" inputMode="numeric" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value.replace(/[^\d-]/g, '') })} /></div>
        </div>
        <label className="check"><input type="checkbox" checked={above} onChange={(e) => setAbove(e.target.checked)} />Allow prices above standard</label>
        {error && <div className="err" role="alert">{error}</div>}
        <button className="btn" disabled={busy || f.name.trim().length < 2} onClick={create}>Create list</button>
      </div>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.lists.length ? <Empty text="No price lists yet." /> : q.data.lists.map((l: any) => (
        <Link key={l.id} href={`/dist/pricing/view?id=${l.id}`} className="box" style={{ display: 'grid', gap: 4 }}>
          <span className="row-between"><b>{l.name}</b><span className={`tag ${l.is_active ? 'ok' : ''}`}>{l.is_active ? l.kind : 'off'}</span></span>
          <span className="muted small">{l.items} products · {l.members} retailers · priority {l.priority}{l.valid_to ? ` · until ${l.valid_to}` : ''}</span>
        </Link>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['distributor']}><PriceLists /></Shell>; }
