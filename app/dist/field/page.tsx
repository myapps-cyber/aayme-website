'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading, when } from '@/components/market';
import { api, getSession } from '@/lib/api';
import { askPlace, useGet } from '@/lib/hooks';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Shops nearest first, weekly beat plans per employee, and who visited what. */
function Field() {
  const isOwner = getSession()?.role === 'distributor';
  const [here, setHere] = useState<{ lat: number; lng: number } | null>(null);
  const map = useGet<any>('/field/map', here ?? undefined);
  const beats = useGet<any>(isOwner ? '/field/beats' : null);
  const opts = useGet<any>(isOwner ? '/field/beats/options' : null);
  const visits = useGet<any>(isOwner ? '/field/visits' : null, { days: 7 });
  const [name, setName] = useState('');
  const [emp, setEmp] = useState('');
  const [day, setDay] = useState(1);
  const [shops, setShops] = useState<number[]>([]);
  const [find, setFind] = useState('');
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();

  async function locate() { const p = await askPlace(); if (p) setHere(p); else say('Allow location in your browser to sort by distance.', true); }
  async function createBeat() {
    setBusy(true);
    try { await api('/field/beats', { body: { name: name.trim(), employee_id: Number(emp), weekday: day, retailer_ids: shops } }); say('Beat created'); setName(''); setShops([]); beats.reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  async function delBeat(id: number) { if (!window.confirm('Delete this beat plan?')) return; try { await api(`/field/beats/${id}`, { method: 'DELETE' }); beats.reload(); } catch (e: any) { say(e.message, true); } }
  async function resetLoc(s: any) {
    if (!window.confirm(`Reset the location of ${s.shop_name}? The retailer will pin it again from their shop.`)) return;
    try { await api(`/field/retailers/${s.id}/location/reset`, { body: {} }); map.reload(); } catch (e: any) { say(e.message, true); }
  }
  const shopList: any[] = (opts.data?.shops ?? []).filter((s: any) => !find.trim() || s.shop_name.toLowerCase().includes(find.trim().toLowerCase()));

  return (
    <div className="page narrow">
      {flash}
      <div className="row-between"><h1>Field</h1><div className="acts">{!isOwner && <Link className="btn ghost sm" href="/dist/field/today">My route today</Link>}<Link className="btn ghost sm" href="/dist/field/records">Field records</Link></div></div>
      <h2>Shops {map.data ? `(${map.data.located}/${map.data.total} located)` : ''}</h2>
      <button className="btn ghost sm" style={{ justifySelf: 'start' }} onClick={locate}>{here ? 'Nearest first (location on)' : 'Sort by distance from me'}</button>
      {map.error ? <Failed error={map.error} retry={map.reload} /> : !map.data ? <Loading /> : !map.data.shops.length ? <Empty text="No shops." /> : map.data.shops.slice(0, 40).map((s: any) => (
        <div key={s.id} className="box" style={{ display: 'grid', gap: 4 }}>
          <span className="row-between"><b>{s.shop_name}</b>{s.distance_m != null && <span className="tag">{s.distance_m < 1000 ? `${Math.round(s.distance_m)} m` : `${(s.distance_m / 1000).toFixed(1)} km`}</span>}</span>
          <span className="muted small">{s.located ? 'Location pinned' : 'Not located yet'}</span>
          <div className="acts">
            {s.directions_url && <a className="btn ghost sm" href={s.directions_url} target="_blank" rel="noreferrer noopener">Directions</a>}
            {isOwner && s.located && <button className="btn ghost sm" onClick={() => resetLoc(s)}>Reset location</button>}
          </div>
        </div>
      ))}

      {isOwner && (<>
        <h2>Beat plans</h2>
        {beats.error ? <Failed error={beats.error} retry={beats.reload} /> : !beats.data ? <Loading /> : !beats.data.beats.length ? <Empty text="No beat plans yet." /> : beats.data.beats.map((b: any) => (
          <div key={b.id} className="box" style={{ display: 'grid', gap: 4 }}>
            <span className="row-between"><b>{b.name}</b><span className="tag">{DAYS[b.weekday]} · {b.employee_name}</span></span>
            <span className="muted small">{b.retailers.length} shops: {b.retailers.map((r: any) => r.shop_name).join(', ')}</span>
            <button className="btn danger sm" style={{ justifySelf: 'start' }} onClick={() => delBeat(b.id)}>Delete</button>
          </div>
        ))}
        <div className="box" style={{ display: 'grid', gap: 12 }}>
          <h2 style={{ margin: 0 }}>New beat plan</h2>
          <div><label className="f" htmlFor="bn">Name</label><input id="bn" className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><span className="f">Day</span><div className="chips">{DAYS.map((d, i) => <button key={d} className={`chip ${day === i ? 'on' : ''}`} onClick={() => setDay(i)}>{d}</button>)}</div></div>
          <div><label className="f" htmlFor="be">Employee</label><select id="be" className="input" value={emp} onChange={(e) => setEmp(e.target.value)}><option value="">Choose an employee</option>{(opts.data?.employees ?? []).map((e: any) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
          <div>
            <span className="f">Shops ({shops.length} chosen)</span>
            <input className="input" type="search" aria-label="Find a shop" placeholder="Find a shop" value={find} onChange={(e) => setFind(e.target.value)} />
            <div style={{ display: 'grid', gap: 4, maxHeight: 240, overflow: 'auto', marginTop: 6 }}>
              {shopList.map((s: any) => <label key={s.id} className="check"><input type="checkbox" checked={shops.includes(s.id)} onChange={() => setShops(shops.includes(s.id) ? shops.filter((x) => x !== s.id) : [...shops, s.id])} />{s.shop_name}</label>)}
              {!shopList.length && <span className="muted small">No shops.</span>}
            </div>
          </div>
          <button className="btn" disabled={busy || !emp || name.trim().length < 2} onClick={createBeat}>Create beat</button>
        </div>

        <h2>Visits this week</h2>
        {visits.error ? <Failed error={visits.error} retry={visits.reload} /> : !visits.data ? <Loading /> : !visits.data.visits.length ? <Empty text="No visits this week." /> : visits.data.visits.slice(0, 30).map((v: any) => (
          <div key={v.id} className="row-between" style={{ gap: 8 }}><span className="muted small">{v.employee_name} → {v.shop_name} · {when(v.visited_at)}</span><span className={`tag ${v.near ? 'ok' : 'warn'}`}>{v.distance_m == null ? 'no GPS' : v.near ? 'on site' : `${Math.round(v.distance_m)} m away`}</span></div>
        ))}
      </>)}
    </div>
  );
}
export default function Page() { return <Shell roles={['distributor', 'employee']}><Field /></Shell>; }
