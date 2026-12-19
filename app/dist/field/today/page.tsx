'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading, when } from '@/components/market';
import { api } from '@/lib/api';
import { askPlace, useGet } from '@/lib/hooks';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Today's route. A visit is recorded with the code the retailer shows (its QR), and your position proves you are at the shop. */
function Today() {
  const q = useGet<any>('/field/today');
  const mine = useGet<any>('/field/my-visits', { days: 14 });
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();

  async function punch() {
    setBusy(true);
    try {
      const p = await askPlace();      // the browser may ask; without it the visit is recorded with no location
      const r = await api<any>('/field/punch', { body: { code: code.trim(), ...(p ?? {}) } });
      say(`${r.repeated ? 'Already recorded' : 'Visit recorded'}: ${r.shop_name ?? 'Shop'}${r.distance_m != null ? ` · ${Math.round(r.distance_m)} m from the pinned location` : p ? '' : ' · no location was shared'}`);
      setCode(''); q.reload(); mine.reload();
    } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  return (
    <div className="page narrow">
      {flash}
      <div className="row-between"><h1>My route today</h1><div className="acts"><Link className="btn ghost sm" href="/dist/field">Shops</Link><Link className="btn ghost sm" href="/dist/field/records">Field records</Link></div></div>
      <div className="box" style={{ display: 'grid', gap: 8 }}>
        <h2 style={{ margin: 0 }}>Record a visit</h2>
        <span className="muted small">Ask the retailer to open “Shop location &amp; visit QR” (in the app or on the website) and send you the code with “Copy code”. Paste it here. The phone app can scan the QR directly.</span>
        <div className="acts" style={{ alignItems: 'end' }}>
          <div style={{ flex: 1, minWidth: 220 }}><label className="f" htmlFor="vc">Visit code</label><input id="vc" className="input" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value.trim())} /></div>
          <button className="btn" disabled={busy || code.length < 4} onClick={punch}>Record visit</button>
        </div>
      </div>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.beats.length ? <Empty text={`No route planned for ${DAYS[q.data.weekday] ?? 'today'}.`} /> : q.data.beats.map((b: any) => (
        <div key={b.id} className="box" style={{ display: 'grid', gap: 10 }}>
          <h2 style={{ margin: 0 }}>{b.name}</h2>
          {b.retailers.map((r: any) => (
            <div key={r.id} style={{ display: 'grid', gap: 6, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
              <span className="row-between"><b>{r.shop_name}</b>{r.visited_at ? <span className="tag ok">Visited</span> : r.directions_url ? <a className="btn ghost sm" href={r.directions_url} target="_blank" rel="noreferrer noopener">Directions</a> : <span className="muted small">No location</span>}</span>
              <div className="acts">
                <Link className="btn ghost sm" href={`/dist/ledger?retailer_id=${r.id}&name=${encodeURIComponent(r.shop_name)}`}>Collect</Link>
                <Link className="btn ghost sm" href={`/dist/field/log?retailer_id=${r.id}&name=${encodeURIComponent(r.shop_name)}`}>Record / photo</Link>
              </div>
            </div>
          ))}
        </div>
      ))}
      {!!mine.data?.visits?.length && (<>
        <h2>My recent visits</h2>
        <div className="box" style={{ display: 'grid', gap: 6 }}>{mine.data.visits.slice(0, 20).map((v: any) => <div key={v.id} className="row-between"><span>{v.shop_name}</span><span className="muted small">{when(v.visited_at)}</span></div>)}</div>
      </>)}
    </div>
  );
}
export default function Page() { return <Shell roles={['employee']}><Today /></Shell>; }
