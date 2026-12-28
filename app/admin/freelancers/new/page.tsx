'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PasswordInput } from '@/components/PasswordInput';
import { Shell, useFlash } from '@/components/Shell';
import { api } from '@/lib/api';

/** The admin opens a freelancer account and sets the commission. No plan, payment or product list is needed. */
function NewFreelancer() {
  const router = useRouter();
  const [f, setF] = useState({ name: '', phone: '', password: '', email: '', business_name: '', city: '', pincode: '', rate: '' });
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      await api('/admin/freelancers', { body: {
        name: f.name.trim(), phone: f.phone, password: f.password, commission_percent: Number(f.rate || 0),
        ...(f.email.trim() ? { email: f.email.trim() } : {}), ...(f.business_name.trim() ? { business_name: f.business_name.trim() } : {}),
        ...(f.city.trim() ? { city: f.city.trim() } : {}), ...(f.pincode ? { pincode: f.pincode } : {}),
      } });
      router.push('/admin/freelancers');
    } catch (err: any) { say(err.message, true); setBusy(false); }
  }
  return (
    <div className="page narrow">
      <p style={{ margin: '0 0 8px' }}><Link href="/admin/freelancers" className="muted">← Freelancers</Link></p>
      <h1>Add a freelancer</h1>
      {flash}
      <form onSubmit={submit} className="box" style={{ display: 'grid', gap: 12 }}>
        <div><label className="f">Name *</label><input className="input" required minLength={2} value={f.name} onChange={set('name')} /></div>
        <div><label className="f">Phone (login id) *</label><input className="input" required inputMode="numeric" maxLength={10} pattern="\d{10}" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} /></div>
        <div><label className="f">Password (8+ characters) *</label><PasswordInput className="input" required minLength={8} value={f.password} onChange={set('password')} /></div>
        <div><label className="f">Email (optional, for sign-in codes)</label><input className="input" type="email" value={f.email} onChange={set('email')} /></div>
        <div><label className="f">Business or display name (optional)</label><input className="input" value={f.business_name} onChange={set('business_name')} /></div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 200px' }}><label className="f">City (optional)</label><input className="input" value={f.city} onChange={set('city')} /></div>
          <div style={{ flex: '1 1 140px' }}><label className="f">Pincode (optional)</label><input className="input" inputMode="numeric" maxLength={6} value={f.pincode} onChange={(e) => setF({ ...f, pincode: e.target.value.replace(/\D/g, '') })} /></div>
        </div>
        <div><label className="f">Commission (% of order value, excluding GST)</label><input className="input" inputMode="decimal" placeholder="e.g. 2.5" value={f.rate} onChange={set('rate')} style={{ maxWidth: 200 }} /></div>
        <div><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Add freelancer'}</button></div>
      </form>
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><NewFreelancer /></Shell>; }
