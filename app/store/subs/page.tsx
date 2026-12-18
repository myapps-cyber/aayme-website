'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const loginText = (phone: string, password: string, code?: string | null) =>
  `Your AAYME shop login\nMobile: ${phone}\nPassword: ${password}${code ? `\nStore code: ${code}` : ''}\nSign in at the AAYME website or app. Your shop runs free under my AAYME plan.`;
const wa = (phone: string, password: string, code?: string | null) => `https://wa.me/91${phone}?text=${encodeURIComponent(loginText(phone, password, code))}`;

/** A new password for a Sub Retailer login this shop made. */
function PasswordBox({ s, onClose, say }: { s: any; onClose: () => void; say: (m: string, bad?: boolean) => void }) {
  const [pw, setPw] = useState('');
  const [done, setDone] = useState(false);
  async function save() { try { await api(`/store/subs/${s.id}/password`, { body: { password: pw } }); setDone(true); say('Password set'); } catch (e: any) { say(e.message, true); } }
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div><label className="f" htmlFor={`pw${s.id}`}>New password (8+ characters)</label><input id={`pw${s.id}`} className="input" value={pw} onChange={(e) => setPw(e.target.value)} /></div>
      <div className="acts">
        <button className="btn sm" disabled={pw.length < 8} onClick={save}>Set password</button>
        {done && <a className="btn ghost sm" href={wa(s.phone, pw, s.store_code)} target="_blank" rel="noreferrer noopener">Send on WhatsApp</a>}
        <button className="btn ghost sm" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}

/** Main Retailer: the shops under them (Sub Retailers), adding one, and their coins. */
function Subs() {
  const q = useGet<any>('/store/subs');
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState<Record<string, string>>({});
  const [pwFor, setPwFor] = useState<number | null>(null);
  const [created, setCreated] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const set = (k: string, digits = false) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: digits ? e.target.value.replace(/\D/g, '') : e.target.value }));
  const ready = (f.name ?? '').trim().length >= 2 && (f.phone ?? '').length === 10 && (f.shop_name ?? '').trim().length >= 2 && (f.pincode ?? '').length === 6 && (f.password ?? '').length >= 8;
  if (q.error) return <div className="page narrow"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page narrow"><Loading /></div>;
  const d = q.data;
  if (!d.can_add) return <div className="page narrow"><div className="box">Your shop is a Sub Retailer, so it cannot have Sub Retailers of its own.</div><Link className="btn" href="/store/main-retailer">My Main Retailer</Link></div>;

  async function add() {
    setBusy(true);
    try {
      const r = await api<any>('/store/subs', { body: { name: f.name.trim(), phone: f.phone, shop_name: f.shop_name.trim(), pincode: f.pincode, password: f.password, ...(f.address?.trim() ? { address: f.address.trim() } : {}) } });
      setCreated({ phone: r.phone, password: f.password, store_code: r.store_code }); setF({}); setAdding(false); q.reload();
    } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  async function remove(s: any) {
    if (!window.confirm(`Remove ${s.shop_name}? The shop keeps its own login, customers and products, but stops running on your plan. Coins it already earned can still be spent at your shop.`)) return;
    try { await api(`/store/subs/${s.id}`, { method: 'DELETE', body: {} }); q.reload(); } catch (e: any) { say(e.message, true); }
  }
  return (
    <div className="page narrow">
      {flash}
      <h1>Sub Retailers</h1>
      <div className="box" style={{ display: 'grid', gap: 8 }}>
        <h2 style={{ margin: 0 }}>Grow with Sub Retailers</h2>
        <span className="muted small">Add nearby shops under you. Each gets its own login and online shop, free on your AAYME plan. When their customers buy from your shop, they earn your coins, which they can spend only at your shop.</span>
        <span className="row-between"><span className={`tag ${d.rules.enabled ? 'ok' : 'warn'}`}>{d.rules.enabled ? `Coins on: ${d.rules.coins_per_100} per ₹100` : 'Coins are off'}</span><Link className="btn ghost sm" href="/store/coins">Coins &amp; codes</Link></span>
      </div>
      {!d.rules.enabled && !!d.subs.length && <div className="low">Coins are off, so your Sub Retailers earn nothing on your sales yet. Switch them on in “Coins &amp; codes”.</div>}
      {created && (
        <div className="box" style={{ display: 'grid', gap: 6, borderColor: 'var(--green)' }}>
          <b>Login ready</b><span>Mobile: {created.phone}</span><span>Password: {created.password}</span>
          <div className="acts"><a className="btn sm" href={wa(created.phone, created.password, created.store_code)} target="_blank" rel="noreferrer noopener">Send on WhatsApp</a><button className="btn ghost sm" onClick={() => setCreated(null)}>Done</button></div>
        </div>
      )}
      {adding ? (
        <div className="box" style={{ display: 'grid', gap: 12 }}>
          <span className="row-between"><h2 style={{ margin: 0 }}>Add a Sub Retailer</h2><button className="btn ghost sm" onClick={() => setAdding(false)}>Close</button></span>
          {([['shop_name', 'Shop name'], ['name', 'Owner name']] as const).map(([k, l]) => <div key={k}><label className="f" htmlFor={`s${k}`}>{l}</label><input id={`s${k}`} className="input" value={f[k] ?? ''} onChange={set(k)} /></div>)}
          <div><label className="f" htmlFor="sphone">Mobile number</label><input id="sphone" className="input" inputMode="numeric" maxLength={10} value={f.phone ?? ''} onChange={set('phone', true)} /></div>
          <div><label className="f" htmlFor="spin">Pincode</label><input id="spin" className="input" inputMode="numeric" maxLength={6} value={f.pincode ?? ''} onChange={set('pincode', true)} /></div>
          <div><label className="f" htmlFor="saddr">Shop address (optional)</label><input id="saddr" className="input" value={f.address ?? ''} onChange={set('address')} /></div>
          <div><label className="f" htmlFor="spw">Password for their login (8+ characters)</label><input id="spw" className="input" value={f.password ?? ''} onChange={set('password')} /></div>
          <span className="muted small">They sign in with this mobile number and password. You can send the details on WhatsApp next.</span>
          <button className="btn" disabled={busy || !ready} onClick={add}>Add Sub Retailer</button>
        </div>
      ) : <button className="btn" onClick={() => setAdding(true)}>+ Add a Sub Retailer</button>}
      {!!d.subs.length && <span className="muted small">{d.subs.length} {d.subs.length === 1 ? 'Sub Retailer' : 'Sub Retailers'}</span>}
      {!d.subs.length ? <Empty text="No Sub Retailers yet. Add a nearby shop to start." /> : d.subs.map((s: any) => (
        <div key={s.id} className="box" style={{ display: 'grid', gap: 8 }}>
          <span className="row-between"><b>{s.shop_name}</b>{!s.is_active && <span className="tag bad">Blocked</span>}</span>
          <span className="muted small">{s.name} · {s.phone} · {s.pincode}</span>
          <span className="muted small">{s.customers} {s.customers === 1 ? 'customer' : 'customers'} · {s.coins_earned} coins earned · {inr(s.sales_through_customers)} sales to you</span>
          <div className="acts"><a className="btn ghost sm" href={`tel:${s.phone}`}>Call</a><a className="btn ghost sm" href={`https://wa.me/91${s.phone}`} target="_blank" rel="noreferrer noopener">WhatsApp</a><button className="btn ghost sm" onClick={() => setPwFor(pwFor === s.id ? null : s.id)}>Set password</button><button className="btn danger sm" onClick={() => remove(s)}>Remove</button></div>
          {pwFor === s.id && <PasswordBox s={s} onClose={() => setPwFor(null)} say={say} />}
        </div>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Subs /></Shell>; }
