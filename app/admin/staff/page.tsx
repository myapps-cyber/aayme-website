'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Shell } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { useGet } from '@/lib/hooks';

const UNSET = 'unset';

/** Company employees: who they are, what role they hold, where they work, and how many distributors they brought in. */
function Staff() {
  const q = useGet<any>('/admin/staff');
  const [zone, setZone] = useState('');
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const zones: { zone: string; states: string[] }[] = q.data?.zones ?? [];
  const staff: any[] = q.data?.staff ?? [];

  // each choice narrows the next: a zone offers its states, a state offers the districts employees actually work in
  const states = (zone && zone !== UNSET ? zones.find((z) => z.zone === zone)?.states ?? [] : zones.flatMap((z) => z.states)).filter((s) => staff.some((e) => e.state === s));
  const districts = [...new Set(staff.filter((e) => e.district && (!state || e.state === state) && (!zone || zone === UNSET || e.zone === zone)).map((e) => e.district as string))].sort();
  const shown = staff.filter((e) => (!zone || (zone === UNSET ? !e.state : e.zone === zone)) && (!state || e.state === state) && (!district || e.district === district));
  const filtering = !!(zone || state || district);

  return (
    <div className="page narrow">
      <div className="row-between"><h1>Company staff</h1><div className="acts"><Link className="btn ghost sm" href="/admin/roles">Roles</Link><Link className="btn sm" href="/admin/staff/form">+ New employee</Link></div></div>
      <span className="muted small">Use Distributors to move distributors between employees in bulk.</span>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !staff.length ? <Empty text="No staff yet." /> : (
        <>
          <div className="box" style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
            <div><label className="f" htmlFor="fzone">Zone</label>
              <select id="fzone" className="input" value={zone} onChange={(e) => { setZone(e.target.value); setState(''); setDistrict(''); }}>
                <option value="">All zones</option>{zones.map((z) => <option key={z.zone} value={z.zone}>{z.zone}</option>)}<option value={UNSET}>Not set</option>
              </select></div>
            <div><label className="f" htmlFor="fstate">State</label>
              <select id="fstate" className="input" value={state} disabled={zone === UNSET} onChange={(e) => { setState(e.target.value); setDistrict(''); }}>
                <option value="">All states</option>{states.map((s) => <option key={s} value={s}>{s}</option>)}
              </select></div>
            <div><label className="f" htmlFor="fdistrict">District</label>
              <select id="fdistrict" className="input" value={district} disabled={zone === UNSET || !districts.length} onChange={(e) => setDistrict(e.target.value)}>
                <option value="">All districts</option>{districts.map((d) => <option key={d} value={d}>{d}</option>)}
              </select></div>
          </div>
          {filtering && <div className="row-between"><span className="muted small">{shown.length} of {staff.length} employees</span><button className="btn ghost sm" onClick={() => { setZone(''); setState(''); setDistrict(''); }}>Clear filters</button></div>}
          {!shown.length ? <Empty text="No employees match these filters." /> : shown.map((s: any) => (
            <div key={s.id} className="box" style={{ display: 'grid', gap: 3 }}>
              <span className="row-between"><Link href={`/admin/staff/form?id=${s.id}`}><b>{s.name}</b></Link><span className="acts"><span className={`tag ${s.is_active ? 'ok' : 'bad'}`}>{s.is_active ? 'Active' : 'Inactive'}</span><Link className="btn ghost sm" href={`/admin/staff/view?id=${s.id}`}>View</Link></span></span>
              <span className="muted small">{s.phone}{s.email ? ` · ${s.email}` : ''}</span>
              <span className="muted small">{s.state ? `${s.zone} zone · ${s.state}${s.district ? ` · ${s.district}` : ''}` : 'Territory not set'}</span>
              <span className="muted small">{s.role_name ? `Role: ${s.role_name}` : 'Custom powers'} · {s.actions.length} actions · {s.distributors_created ?? 0} distributors</span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Staff /></Shell>; }
