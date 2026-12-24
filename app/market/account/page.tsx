'use client';
import { useEffect, useState } from 'react';
import { PasswordInput } from '@/components/PasswordInput';
import { Shell, useFlash } from '@/components/Shell';
import { Failed, Loading } from '@/components/market';
import { api, setSession } from '@/lib/api';
import { askPlace, useGet } from '@/lib/hooks';

function Account() {
  const q = useGet<any>('/customer/me');
  const [f, setF] = useState({ name: '', address: '', pincode: '' });
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  useEffect(() => { if (q.data) setF({ name: q.data.name ?? '', address: q.data.address ?? '', pincode: q.data.pincode ?? '' }); }, [q.data]);
  if (q.error) return <div className="page"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page"><Loading /></div>;
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try { await api('/customer/me', { method: 'PUT', body: { name: f.name.trim(), ...(f.address.trim() ? { address: f.address.trim() } : {}), ...(f.pincode ? { pincode: f.pincode } : {}), ...(pos ?? {}) } }); say('Saved'); }
    catch (err: any) { say(err.message, true); } finally { setBusy(false); }
  }
  async function remove() {
    if (!password || !window.confirm('Delete your account for good? This cannot be undone.')) return;
    try { await api('/me', { method: 'DELETE', body: { password } }); setSession(null); window.location.href = '/'; } catch (e: any) { say(e.message, true); }
  }
  return (
    <div className="page narrow">
      <h1>Account</h1>
      {flash}
      <form className="box" style={{ display: 'grid', gap: 12 }} onSubmit={save}>
        <div className="muted small">Mobile: {q.data.phone}</div>
        <div><label className="f" htmlFor="n">Name</label><input id="n" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} /></div>
        <div><label className="f" htmlFor="a">Delivery address</label><textarea id="a" className="input" rows={3} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} maxLength={255} /></div>
        <div><label className="f" htmlFor="p">Pincode</label><input id="p" className="input" inputMode="numeric" maxLength={6} value={f.pincode} onChange={(e) => setF({ ...f, pincode: e.target.value.replace(/\D/g, '') })} /></div>
        <button type="button" className="btn ghost" onClick={async () => { const p = await askPlace(); if (p) { setPos(p); say('Location added. Press Save.'); } else say('Allow location in your browser to use it.', true); }}>Use my current location</button>
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      </form>
      <details className="box">
        <summary>Delete my account</summary>
        <p className="muted small">Your name, phone, address and sign-in are removed. Past orders are kept without your details. It is not possible while an order is still open.</p>
        <div className="acts"><PasswordInput className="input" style={{ maxWidth: 260 }} placeholder="Your password" aria-label="Your password" value={password} onChange={(e) => setPassword(e.target.value)} /><button className="btn danger" disabled={!password} onClick={remove}>Delete account</button></div>
      </details>
    </div>
  );
}
export default function Page() { return <Shell roles={['customer']}><Account /></Shell>; }
