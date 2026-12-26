'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Shell, useFlash } from '@/components/Shell';
import { PermissionToggles } from '@/components/Permissions';
import { Failed, Loading } from '@/components/market';
import { api } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/**
 * Create or edit a company employee.
 *  - "Actions" are what the employee may do (create distributors, review products...).
 *  - "Grantable" are the distributor features (COD, online payments...) the employee may switch on for distributors they create.
 * A role hands over a ready-made set of both; choosing "custom" lets you tick each one.
 */
function Form({ id }: { id: string }) {
  const router = useRouter();
  const list = useGet<any>('/admin/staff');
  const roles = useGet<any>('/admin/roles');
  const existing = id ? list.data?.staff.find((s: any) => String(s.id) === id) : null;
  const [f, setF] = useState({ name: '', phone: '', email: '', password: '' });
  const [role, setRole] = useState('');            // '' = custom powers
  const [actions, setActions] = useState<string[]>([]);
  const [grantable, setGrantable] = useState<string[]>([]);
  const [active, setActive] = useState(true);
  const [state, setState] = useState('');
  const [district, setDistrict] = useState('');
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  useEffect(() => { if (existing) { setF((s) => ({ ...s, name: existing.name, phone: existing.phone, email: existing.email ?? '' })); setActions(existing.actions); setGrantable(existing.grantable); setActive(existing.is_active); setRole(existing.role_id ? String(existing.role_id) : ''); setState(existing.state ?? ''); setDistrict(existing.district ?? ''); } }, [existing?.id]);  // eslint-disable-line react-hooks/exhaustive-deps
  if (list.error) return <div className="page narrow"><Failed error={list.error} retry={list.reload} /></div>;
  if (!list.data || !roles.data) return <div className="page narrow"><Loading /></div>;
  const chosen = roles.data.roles.find((r: any) => String(r.id) === role) ?? null;
  const { action_catalog, grant_catalog } = list.data;
  const pickRole = (v: string) => { setRole(v); const r = roles.data.roles.find((x: any) => String(x.id) === v); if (r) { setActions(r.actions); setGrantable(r.grantable); } };
  const field = (k: 'name' | 'phone' | 'email' | 'password', label: string, props: object = {}) => <div key={k}><label className="f" htmlFor={`s${k}`}>{label}</label><input id={`s${k}`} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...props} /></div>;
  const ready = f.name.trim().length >= 2 && (id ? true : f.phone.length === 10 && f.password.length >= 8);

  async function save() {
    setBusy(true);
    try {
      const powers = chosen ? { role_id: chosen.id } : { actions, grantable };
      const body = id
        ? { name: f.name.trim(), is_active: active, ...powers, state: state || null, district: district.trim() || null, ...(f.password ? { password: f.password } : {}) }
        : { name: f.name.trim(), phone: f.phone, ...(f.email.trim() ? { email: f.email.trim() } : {}), password: f.password, ...powers, ...(state ? { state } : {}), ...(district.trim() ? { district: district.trim() } : {}) };
      await api(id ? `/admin/staff/${id}` : '/admin/staff', { method: id ? 'PUT' : 'POST', body });
      router.replace('/admin/staff');
    } catch (e: any) { say(e.message, true); setBusy(false); }
  }
  return (
    <div className="page narrow">
      {flash}
      <h1>{id ? 'Edit employee' : 'New company employee'}</h1>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        {field('name', 'Name')}
        {!id && field('phone', 'Phone (login id)', { inputMode: 'numeric', maxLength: 10 })}
        {!id && field('email', 'Email (for sign-in codes)', { type: 'email' })}
        {field('password', id ? 'New password (leave empty to keep)' : 'Password (8+ characters)', { type: 'password', autoComplete: 'new-password' })}
        {id && <label className="check"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />Account active</label>}
      </div>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ margin: 0 }}>Territory</h2>
        <span className="muted small">Where this employee works. Used to filter the staff list by zone, state and district.</span>
        <div><label className="f" htmlFor="sstate">State</label>
          <select id="sstate" className="input" value={state} onChange={(e) => { setState(e.target.value); setDistrict(''); }}>
            <option value="">Not set</option>
            {(list.data.zones ?? []).map((z: any) => <optgroup key={z.zone} label={`${z.zone} zone`}>{z.states.map((s: string) => <option key={s} value={s}>{s}</option>)}</optgroup>)}
          </select>
        </div>
        {state && <div><label className="f" htmlFor="sdistrict">District in {state}</label><input id="sdistrict" className="input" value={district} maxLength={80} onChange={(e) => setDistrict(e.target.value)} /></div>}
      </div>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ margin: 0 }}>Powers</h2>
        <div><label className="f" htmlFor="srole">Role</label>
          <select id="srole" className="input" value={role} onChange={(e) => pickRole(e.target.value)}><option value="">Custom (tick each power)</option>{roles.data.roles.map((r: any) => <option key={r.id} value={r.id}>{r.name}{r.is_system ? ' (built-in)' : ''}</option>)}</select>
          {chosen && <span className="muted small">{chosen.description ?? ''} The powers below come from this role. Pick “Custom” to change them one by one.</span>}
        </div>
        <b>What this employee can do</b>
        <PermissionToggles catalog={action_catalog} value={actions} onChange={setActions} locked={!!chosen} />
        <b>Distributor features they can hand out</b>
        <span className="muted small">When this employee onboards a distributor, they can only switch on the features ticked here (for example Cash on delivery, Online payments).</span>
        <PermissionToggles catalog={grant_catalog} value={grantable} onChange={setGrantable} locked={!!chosen} />
      </div>
      <button className="btn gold block" disabled={busy || !ready} onClick={save}>{busy ? 'Saving…' : id ? 'Save changes' : 'Create employee'}</button>
    </div>
  );
}
function FromUrl() { return <Form key={useSearchParams().get('id') ?? 'new'} id={useSearchParams().get('id') ?? ''} />; }
export default function Page() { return <Shell roles={['admin']}><Suspense><FromUrl /></Suspense></Shell>; }
