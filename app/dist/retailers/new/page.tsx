'use client';
import Link from 'next/link';
import { PasswordInput } from '@/components/PasswordInput';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, getSession } from '@/lib/api';
import { Shell, useFlash } from '@/components/Shell';
import { useGet } from '@/lib/hooks';

export default function NewRetailer() {
  const router = useRouter();
  const isOwner = getSession()?.role === 'distributor';
  const [f, setF] = useState({ shop_name: '', name: '', phone: '', pincode: '', password: '', email: '', address: '', gst_no: '' });
  const [team, setTeam] = useState<any[]>([]);
  const [managedBy, setManagedBy] = useState<number | null>(null);
  const me = useGet<any>(getSession()?.role === 'distributor' || getSession()?.role === 'employee' ? '/distributor/me' : null);
  const freelancer = !!me.data?.is_freelancer;   // a freelancer has no products to show
  const [showProducts, setShowProducts] = useState(false);   // a new retailer sees none of your products until you choose to show them
  const [busy, setBusy] = useState(false);
  const [flashNode, flash] = useFlash();
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));

  useEffect(() => {
    if (isOwner) api('/distributor/employees').then((r) => setTeam(r.employees.filter((e: any) => e.is_active))).catch(() => {});
  }, [isOwner]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/distributor/retailer-accounts', { body: {
        shop_name: f.shop_name.trim(), name: f.name.trim(), phone: f.phone, pincode: f.pincode, password: f.password,
        ...(f.email.trim() ? { email: f.email.trim() } : {}), ...(f.address.trim() ? { address: f.address.trim() } : {}), ...(f.gst_no.trim() ? { gst_no: f.gst_no.trim().toUpperCase() } : {}),
        ...(managedBy ? { managed_by_id: managedBy } : {}),
        show_products: showProducts,
      } });
      router.push('/dist/retailers');
    } catch (err: any) { flash(err.message, true); } finally { setBusy(false); }
  }

  return (
    <Shell roles={['distributor', 'employee']}>
      <p style={{ margin: '16px 0 0' }}><Link href="/dist/retailers" className="muted">← Retailers</Link></p>
      <h2 style={{ margin: '8px 0 12px' }}>Add a retailer</h2>
      {flashNode}
      <form onSubmit={submit} className="box" style={{ display: 'grid', gap: 14, maxWidth: 720 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 240px' }}><label className="f">Shop name *</label><input className="input" required minLength={2} value={f.shop_name} onChange={set('shop_name')} /></div>
          <div style={{ flex: '1 1 240px' }}><label className="f">Owner name *</label><input className="input" required minLength={2} value={f.name} onChange={set('name')} /></div>
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 200px' }}><label className="f">Phone (login id) *</label><input className="input" required inputMode="numeric" maxLength={10} pattern="\d{10}" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} /></div>
          <div style={{ flex: '1 1 160px' }}><label className="f">Pincode *</label><input className="input" required inputMode="numeric" maxLength={6} pattern="\d{6}" value={f.pincode} onChange={(e) => setF({ ...f, pincode: e.target.value.replace(/\D/g, '') })} /></div>
          <div style={{ flex: '1 1 220px' }}><label className="f">Password (8+ characters) *</label><PasswordInput className="input" required minLength={8} value={f.password} onChange={set('password')} /></div>
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 220px' }}><label className="f">Email (optional)</label><input className="input" type="email" value={f.email} onChange={set('email')} /></div>
          <div style={{ flex: '1 1 260px' }}><label className="f">Address (optional)</label><input className="input" value={f.address} onChange={set('address')} /></div>
          <div style={{ flex: '1 1 180px' }}><label className="f">GSTIN (optional)</label><input className="input" maxLength={15} value={f.gst_no} onChange={set('gst_no')} /></div>
        </div>
        {isOwner && team.length > 0 && (
          <div>
            <label className="f">Place under</label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className={`chip ${managedBy === null ? 'on' : ''}`} onClick={() => setManagedBy(null)}>Me (owner)</button>
              {team.map((e) => <button type="button" key={e.id} className={`chip ${managedBy === e.id ? 'on' : ''}`} onClick={() => setManagedBy(e.id)}>{e.name}</button>)}
            </div>
          </div>
        )}
        {!freelancer && <div>
          <label className="check"><input type="checkbox" checked={showProducts} onChange={(e) => setShowProducts(e.target.checked)} />Show my products to this retailer</label>
          <span className="muted small">{showProducts ? 'They can see and order your whole product list.' : 'They will see no products until you turn this on. You can do it later from the Retailers list.'}</span>
        </div>}
        <div><button className="btn" disabled={busy}>{busy ? 'Creating…' : 'Create retailer'}</button></div>
      </form>
    </Shell>
  );
}
