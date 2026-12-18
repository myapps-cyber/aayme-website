'use client';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** Commission rules. The most specific rule wins (product > category > distributor > everyone); higher priority breaks ties. A rule is switched off, never erased: past orders keep the rule they were priced with. */
function Rules() {
  const q = useGet<any>('/admin/commission/rules');
  const dists = useGet<any>('/admin/distributors');
  const [edit, setEdit] = useState<any | null>(null);
  const [mode, setMode] = useState<'percent' | 'fixed'>('percent');
  const [value, setValue] = useState('');
  const [dist, setDist] = useState('');
  const [priority, setPriority] = useState('0');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [note, setNote] = useState('');
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const reset = () => { setEdit(null); setMode('percent'); setValue(''); setDist(''); setPriority('0'); setFrom(''); setTo(''); setNote(''); setActive(true); };
  const pick = (r: any) => { setEdit(r); setMode(r.percent != null ? 'percent' : 'fixed'); setValue(String(r.percent ?? r.fixed_per_unit ?? '')); setDist(r.distributor_id ? String(r.distributor_id) : ''); setPriority(String(r.priority)); setFrom(r.valid_from ?? ''); setTo(r.valid_to ?? ''); setNote(r.note ?? ''); setActive(!!r.is_active); window.scrollTo(0, 0); };
  async function save() {
    setBusy(true);
    try {
      await api(edit ? `/admin/commission/rules/${edit.id}` : '/admin/commission/rules', { method: edit ? 'PUT' : 'POST', body: { ...(mode === 'percent' ? { percent: Number(value) } : { fixed_per_unit: value }), distributor_id: dist ? Number(dist) : null, priority: Number(priority) || 0, valid_from: from || null, valid_to: to || null, note: note || null, is_active: active } });
      say('Rule saved'); reset(); q.reload();
    } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  async function off(r: any) {
    if (!window.confirm('Switch off this rule? Past orders keep the rule they were priced with.')) return;
    try { await api(`/admin/commission/rules/${r.id}`, { method: 'DELETE' }); say('Rule switched off'); q.reload(); } catch (e: any) { say(e.message, true); }
  }
  return (
    <div className="page narrow">
      {flash}
      <h1>Commission rules</h1>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ margin: 0 }}>{edit ? `Edit rule #${edit.id}` : 'New rule'}</h2>
        <div><label className="f" htmlFor="rd">Applies to</label><select id="rd" className="input" value={dist} onChange={(e) => setDist(e.target.value)}><option value="">Every distributor</option>{(dists.data?.distributors ?? []).map((d: any) => <option key={d.id} value={d.id}>{d.business_name}</option>)}</select></div>
        <div className="chips"><button className={`chip ${mode === 'percent' ? 'on' : ''}`} onClick={() => setMode('percent')}>Percent of sale</button><button className={`chip ${mode === 'fixed' ? 'on' : ''}`} onClick={() => setMode('fixed')}>Fixed per unit</button></div>
        <div><label className="f" htmlFor="rv">{mode === 'percent' ? 'Percent (0–50)' : 'Amount per unit (₹)'}</label><input id="rv" className="input" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value.replace(/[^\d.]/g, ''))} /></div>
        <div className="acts">
          <div style={{ width: 100 }}><label className="f" htmlFor="rp">Priority</label><input id="rp" className="input" inputMode="numeric" value={priority} onChange={(e) => setPriority(e.target.value.replace(/[^\d-]/g, ''))} /></div>
          <div><label className="f" htmlFor="rf">From</label><input id="rf" className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div><label className="f" htmlFor="rt">To</label><input id="rt" className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        </div>
        <div><label className="f" htmlFor="rn">Note</label><input id="rn" className="input" value={note} onChange={(e) => setNote(e.target.value)} /></div>
        <label className="check"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />Active</label>
        <div className="acts"><button className="btn" disabled={busy || !value} onClick={save}>{edit ? 'Save rule' : 'Create rule'}</button>{edit && <button className="btn ghost" onClick={reset}>Cancel</button>}</div>
      </div>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.rules.length ? <Empty text="No custom rules: each distributor’s default rate applies." /> : q.data.rules.map((r: any) => (
        <div key={r.id} className="box" style={{ display: 'grid', gap: 4 }}>
          <span className="row-between"><b>{r.business_name ?? 'Every distributor'}</b><span className={`tag ${r.is_active ? 'ok' : ''}`}>{r.is_active ? 'Active' : 'Off'}</span></span>
          <span className="muted small">{r.percent != null ? `${r.percent}%` : `₹${r.fixed_per_unit} per unit`} · priority {r.priority}{r.category ? ` · ${r.category}` : ''}{r.product ? ` · ${r.product}` : ''}</span>
          <span className="muted small">{r.valid_from ? `from ${r.valid_from} ` : ''}{r.valid_to ? `to ${r.valid_to}` : ''}{r.note ? ` · ${r.note}` : ''}</span>
          <div className="acts"><button className="btn ghost sm" onClick={() => pick(r)}>Edit</button>{r.is_active && <button className="btn danger sm" onClick={() => off(r)}>Switch off</button>}</div>
        </div>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Rules /></Shell>; }
