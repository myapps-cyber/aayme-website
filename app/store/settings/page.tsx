'use client';
import { useEffect, useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Failed, FulfilmentOptions, Loading } from '@/components/market';
import { api, mediaUrl } from '@/lib/api';
import { askPlace, useGet } from '@/lib/hooks';
import { BANNER_RATIO, shrink } from '@/lib/image';

const TEXT = ['name', 'description', 'phone', 'address', 'pincode', 'opens_at', 'closes_at', 'upi_id', 'upi_payee', 'whatsapp_url', 'facebook_url', 'instagram_url', 'youtube_url'] as const;

function Settings() {
  const q = useGet<any>('/store/me');
  const [f, setF] = useState<Record<string, string>>({});
  const [flags, setFlags] = useState({ delivery_enabled: true, pickup_enabled: true, accepts_cod: true, accepts_upi: true, is_active: true });
  const [days, setDays] = useState(0);
  const [override, setOverride] = useState<0 | 1 | null>(null);
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [flash, say] = useFlash();
  useEffect(() => {
    const s = q.data?.store; if (!s || loaded) return;   // only the first load fills the form, so a photo upload keeps unsaved typing
    const t: Record<string, string> = {};
    for (const k of TEXT) t[k] = s[k] ?? '';
    setF({ ...t, delivery_fee: s.delivery_fee ?? '0', free_delivery_above: s.free_delivery_above ?? '', min_order: s.min_order ?? '0', dmin: s.delivery_minutes ? String(s.delivery_minutes.min) : '', dmax: s.delivery_minutes ? String(s.delivery_minutes.max) : '', notice: s.notice_text ?? '' });
    setDays(s.notice_expires_at ? Math.max(1, Math.round((new Date(s.notice_expires_at).getTime() - Date.now()) / 86_400_000)) : 0);
    setFlags({ delivery_enabled: s.delivery_enabled, pickup_enabled: s.pickup_enabled !== false, accepts_cod: s.accepts_cod, accepts_upi: s.accepts_upi || !!s.upi_id, is_active: s.is_active });
    setOverride(s.open_override ?? null); if (s.lat != null) setPos({ lat: s.lat, lng: s.lng }); setLoaded(true);
  }, [q.data, loaded]);
  if (q.error) return <div className="page"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data || !loaded) return <div className="page"><Loading /></div>;
  const photos: any[] = q.data.store.photos ?? [];
  const nul = (v?: string) => (v && v.trim() ? v.trim() : null);

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const body: Record<string, unknown> = { ...flags, open_override: override, ...(pos ?? {}), delivery_fee: f.delivery_fee || '0', free_delivery_above: nul(f.free_delivery_above), min_order: f.min_order || '0',
      delivery_minutes_min: f.dmin ? Number(f.dmin) : null, delivery_minutes_max: f.dmax ? Number(f.dmax) : null, notice: nul(f.notice), notice_days: nul(f.notice) && days ? days : null };
    for (const k of TEXT) body[k] = k === 'name' ? f.name.trim() : nul(f[k]);
    try { await api('/store/me', { method: 'PUT', body }); say('Store saved'); window.scrollTo(0, 0); } catch (err: any) { say(err.message, true); window.scrollTo(0, 0); } finally { setBusy(false); }
  }
  const photo = async (work: () => Promise<unknown>) => { setBusy(true); try { await work(); q.reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(false); } };
  const input = (k: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => <div><label className="f" htmlFor={k}>{label}</label><input id={k} className="input" value={f[k] ?? ''} onChange={(e) => setF((s) => ({ ...s, [k]: e.target.value }))} {...props} /></div>;
  const toggle = (k: keyof typeof flags, label: string) => <label className="check"><input type="checkbox" checked={flags[k]} onChange={(e) => setFlags({ ...flags, [k]: e.target.checked })} />{label}</label>;
  return (
    <form className="page narrow" onSubmit={save}>
      <h1>Store settings</h1>
      {flash}
      <div className="box" style={{ display: 'grid', gap: 10 }}>
        <b>Shop photos (up to 8, shown to customers as a slider; the first is the cover)</b>
        {photos.map((p, i) => (
          <div key={p.id} style={{ display: 'grid', gap: 6 }}>
            <img className="wide" src={mediaUrl(p.url)!} alt={`Shop photo ${i + 1}`} />
            <div className="acts">{i > 0 && <button type="button" className="btn ghost sm" disabled={busy} onClick={() => photo(() => api(`/store/me/photo/${p.id}/cover`, { method: 'POST', body: {} }))}>Make cover</button>}<button type="button" className="btn danger sm" disabled={busy} onClick={() => photo(() => api(`/store/me/photo/${p.id}`, { method: 'DELETE' }))}>Remove</button></div>
          </div>
        ))}
        {photos.length < 8 && <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} aria-label="Add a shop photo" onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ''; if (x) photo(async () => api('/store/me/photo', { file: await shrink(x, BANNER_RATIO) })); }} />}
      </div>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <b>Store</b>
        {input('name', 'Store name', { required: true, minLength: 2 })}
        {input('description', 'About the store', { maxLength: 500 })}
        <div className="two">{input('phone', 'Store phone', { pattern: '\\d{10}', title: '10-digit number', maxLength: 10, inputMode: 'numeric' })}{input('pincode', 'Pincode', { pattern: '\\d{6}', title: '6 digits', maxLength: 6, inputMode: 'numeric' })}</div>
        {input('address', 'Address', { maxLength: 255 })}
        <div className="muted small">{pos ? `Shop location saved (${pos.lat}, ${pos.lng}). Customers nearby find you by it.` : 'Pin your shop location so customers nearby can find you.'}</div>
        <button type="button" className="btn ghost sm" onClick={async () => { const p = await askPlace(); if (p) setPos(p); else say('Allow location in your browser to use it.', true); }}>Use my current location (when you are at the shop)</button>
        {toggle('is_active', 'Store switched on (off hides it from customers)')}
      </div>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <b>Opening hours</b>
        <div className="two">{input('opens_at', 'Opens', { type: 'time' })}{input('closes_at', 'Closes', { type: 'time' })}</div>
        <div className="acts">{([[null, 'Follow hours'], [1, 'Open now'], [0, 'Closed now']] as [0 | 1 | null, string][]).map(([v, l]) => <button type="button" key={l} className={`chip ${override === v ? 'on' : ''}`} onClick={() => setOverride(v)}>{l}</button>)}</div>
      </div>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <b>Delivery</b>
        <span className="muted small">Tap to switch an option on or off. A tick means customers can choose it. Keep at least one on.</span>
        <FulfilmentOptions delivery={flags.delivery_enabled} pickup={flags.pickup_enabled}
          onChange={(n) => { if (!n.delivery && !n.pickup) { say('Keep one option on: Home Delivery or Self Pickup.', true); return; } setFlags({ ...flags, delivery_enabled: n.delivery, pickup_enabled: n.pickup }); }} />
        <div className="two">
          {input('delivery_fee', 'Delivery fee (₹)', { type: 'number', min: 0, step: '0.01' })}
          {input('free_delivery_above', 'Free delivery above (₹)', { type: 'number', min: 0, step: '0.01' })}
          {input('min_order', 'Minimum order (₹)', { type: 'number', min: 0, step: '0.01' })}
          {input('dmin', 'Delivery time from (minutes)', { type: 'number', min: 0, max: 1440 })}
          {input('dmax', 'to (minutes)', { type: 'number', min: 0, max: 1440 })}
        </div>
      </div>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <b>Payments</b>
        {toggle('accepts_cod', 'Cash on delivery')}
        {toggle('accepts_upi', 'UPI')}
        <div className="two">{input('upi_id', 'Your UPI id', { placeholder: 'name@bank' })}{input('upi_payee', 'Name on UPI (optional)')}</div>
      </div>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <b>Notice for customers</b>
        <div className="muted small">One line that scrolls across your store, like a news ticker. Leave it empty to show nothing.</div>
        {input('notice', 'Notice', { maxLength: 300, placeholder: 'e.g. Free delivery on orders above ₹500 this Sunday' })}
        <div className="acts">{([[1, '1 day'], [3, '3 days'], [7, '7 days'], [0, 'Until I remove it']] as [number, string][]).map(([n, l]) => <button type="button" key={l} className={`chip ${days === n ? 'on' : ''}`} onClick={() => setDays(n)}>{l}</button>)}</div>
      </div>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <b>Links</b>
        {input('whatsapp_url', 'WhatsApp link', { type: 'url', placeholder: 'https://wa.me/91…' })}
        {input('facebook_url', 'Facebook link', { type: 'url' })}
        {input('instagram_url', 'Instagram link', { type: 'url' })}
        {input('youtube_url', 'YouTube link', { type: 'url' })}
      </div>
      <button className="btn block" disabled={busy}>{busy ? 'Saving…' : 'Save store'}</button>
    </form>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Settings /></Shell>; }
