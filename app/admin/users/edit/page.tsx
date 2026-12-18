'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** Correct anyone's details (a wrong phone, GSTIN, shop name) or set them a new password. Passwords can never be read, only replaced. */
function Edit({ id }: { id: string }) {
  const router = useRouter();
  const q = useGet<any>(`/admin/users/${id}/profile`);
  const [f, setF] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  useEffect(() => { const p = q.data; if (p) setF({ name: p.name ?? '', phone: p.phone ?? '', email: p.email ?? '', business_name: p.business_name ?? '', shop_name: p.shop_name ?? '', gst_no: p.gst_no ?? '', address: p.address ?? '', city: p.city ?? '', pincode: p.pincode ?? '', password: '' }); }, [q.data?.id]);  // eslint-disable-line react-hooks/exhaustive-deps
  if (q.error) return <div className="page narrow"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page narrow"><Loading /></div>;
  const p = q.data;
  async function save() {
    // only what changed: the server refuses fields that do not apply to this role
    const body: Record<string, unknown> = {};
    const same = (k: string, cur: unknown) => (f[k] ?? '') === String(cur ?? '');
    if (!same('name', p.name)) body.name = f.name;
    if (!same('phone', p.phone)) body.phone = f.phone;
    if (!same('email', p.email)) body.email = f.email || null;
    if (p.role === 'distributor') { if (!same('business_name', p.business_name)) body.business_name = f.business_name; if (!same('city', p.city)) body.city = f.city || null; }
    if (p.role === 'retailer' && !same('shop_name', p.shop_name)) body.shop_name = f.shop_name;
    if (p.role === 'distributor' || p.role === 'retailer') {
      if (!same('gst_no', p.gst_no)) body.gst_no = f.gst_no || null;
      if (!same('address', p.address)) body.address = f.address || null;
      if (!same('pincode', p.pincode)) body.pincode = f.pincode;
    }
    if (f.password) body.password = f.password;
    if (!Object.keys(body).length) { say('Nothing was changed'); return; }
    setBusy(true);
    try { await api(`/admin/users/${id}/profile`, { method: 'PUT', body }); router.replace('/admin/users'); } catch (e: any) { say(e.message, true); setBusy(false); }
  }
  const field = (k: string, label: string, extra: object = {}) => <div key={k}><label className="f" htmlFor={`f${k}`}>{label}</label><input id={`f${k}`} className="input" value={f[k] ?? ''} onChange={set(k)} {...extra} /></div>;
  return (
    <div className="page narrow">
      {flash}
      <div className="box" style={{ display: 'grid', gap: 4 }}><span className="row-between"><h1 style={{ margin: 0 }}>{p.name}</h1><span className="tag">{String(p.role).replace('_', ' ')}</span></span>{p.works_for ? <span className="muted small">Works for {p.works_for}</span> : null}<span className="muted small">{p.is_active ? 'Active' : 'Suspended'}</span></div>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        {field('name', 'Name')}{field('phone', 'Phone', { inputMode: 'numeric', maxLength: 10 })}{field('email', 'Email', { type: 'email' })}
        {p.role === 'distributor' && field('business_name', 'Business name')}
        {p.role === 'retailer' && field('shop_name', 'Shop name')}
        {(p.role === 'distributor' || p.role === 'retailer') && (<>{field('gst_no', 'GSTIN', { maxLength: 15, style: { textTransform: 'uppercase' } })}{field('address', 'Address')}{p.role === 'distributor' && field('city', 'City')}{field('pincode', 'Pincode', { inputMode: 'numeric', maxLength: 6 })}</>)}
        {field('password', 'New password (leave empty to keep)', { type: 'password', autoComplete: 'new-password' })}
        <span className="muted small">A new password signs the person out everywhere.</span>
        <button className="btn" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button>
      </div>
    </div>
  );
}
function FromUrl() { const id = useSearchParams().get('id') ?? ''; return /^\d+$/.test(id) ? <Edit key={id} id={id} /> : <div className="page narrow"><Empty text="User not found." /></div>; }
export default function Page() { return <Shell roles={['admin']}><Suspense><FromUrl /></Suspense></Shell>; }
