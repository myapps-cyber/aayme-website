'use client';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Shell } from '@/components/Shell';
import { Failed, Loading } from '@/components/market';
import { api } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const METHODS: [string, string][] = [['same', 'My pincode'], ['selected', 'Pick pincodes'], ['nearby', 'Nearby'], ['district', 'My district'], ['state', 'My state']];
const SHOP_TYPES = ['Mobile & Tech', 'Grocery', 'Medical', 'Hardware', 'Home Essentials', 'Personal Care', 'Clothing', 'Stationery', 'Beverages', 'Dairy', 'Snacks & Fast Food'];
const daysLeft = (iso: string) => Math.max(1, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400_000));

/** Promote one of my products to other shops: price, what partners earn, the rules, and which shops see it. */
function Form({ id }: { id: string }) {
  const router = useRouter();
  const products = useGet<any>('/store/products', { status: 'active' });
  const existing = useGet<any>(id ? `/store/promotions/${id}` : null);
  const [f, setF] = useState<Record<string, string>>({ valid_days: '30', lead_incentive: '', sale_incentive: '' });
  const [productId, setProductId] = useState<number | null>(null);
  const [lead, setLead] = useState(true);
  const [direct, setDirect] = useState(true);
  const [leadDays, setLeadDays] = useState('15');
  const [method, setMethod] = useState('same');
  const [pins, setPins] = useState<string[]>([]);
  const [pin, setPin] = useState('');
  const [cats, setCats] = useState<string[]>([]);
  const [estimate, setEstimate] = useState<{ count: number; text?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const num = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value.replace(/[^\d.]/g, '') }));

  useEffect(() => {
    const p = existing.data; if (!p) return;
    const t = p.terms;
    setProductId(p.store_product_id ?? null);
    setF({ title: p.title, price: String(t.price), mrp: t.mrp == null ? '' : String(t.mrp), description: t.description ?? '', lead_incentive: t.lead_incentive ? String(t.lead_incentive) : '', sale_incentive: t.sale_incentive ? String(t.sale_incentive) : '',
      customer_offer: t.customer_offer ?? '', stock_units: t.stock_units == null ? '' : String(t.stock_units), warranty: t.warranty ?? '', return_policy: t.return_policy ?? '', valid_days: String(daysLeft(t.valid_until)), radius_km: p.target.radius_km ? String(p.target.radius_km) : '' });
    setLead(t.allow_lead); setDirect(t.allow_direct); setLeadDays(String(t.lead_valid_days)); setMethod(p.target.method); setPins(p.target.pincodes ?? []); setCats(p.target.categories ?? []);
  }, [existing.data]);
  useEffect(() => { setEstimate(null); }, [method, pins, cats, f.radius_km]);

  const choose = (v: string) => {
    const pid = v ? Number(v) : null; setProductId(pid);
    const p = (products.data?.products ?? []).find((x: any) => x.id === pid);
    if (p) setF((s) => ({ ...s, title: p.name, price: String(p.price), mrp: p.mrp ? String(p.mrp) : '', description: s.description || (p.description ?? '') }));
  };
  const target = () => ({ target_method: method, pincodes: method === 'selected' ? pins : [], radius_km: method === 'nearby' ? Number(f.radius_km || 0) || null : null, categories: cats });
  async function check() { setEstimate(null); setMsg(''); try { const r = await api<any>('/store/promotions/estimate', { body: target() }); setEstimate({ count: r.count, text: r.target.district ? `${r.target.district}, ${r.target.state}` : undefined }); } catch (e: any) { setMsg(e.message); } }
  const addPin = () => { const p = pin.trim(); if (/^\d{6}$/.test(p) && !pins.includes(p)) setPins([...pins, p]); setPin(''); };
  const ready = (f.title ?? '').trim().length >= 2 && !!f.price && (lead || direct) && (!lead || !!f.lead_incentive) && (!direct || !!f.sale_incentive) && (method !== 'selected' || pins.length > 0);

  async function save() {
    setBusy(true); setMsg('');
    const body = {
      ...(productId ? { store_product_id: productId } : {}), title: f.title?.trim(), price: f.price, mrp: f.mrp?.trim() || null, description: f.description?.trim() || null,
      allow_lead: lead, allow_direct: direct, lead_incentive: lead ? f.lead_incentive : null, sale_incentive: direct ? f.sale_incentive : null,
      customer_offer: f.customer_offer?.trim() || null, stock_units: f.stock_units ? Number(f.stock_units) : null, warranty: f.warranty?.trim() || null, return_policy: f.return_policy?.trim() || null,
      lead_valid_days: Number(leadDays), valid_days: Number(f.valid_days || 30), delivery_by: 'owner', ...target(),
    };
    try {
      const r = await api<any>(id ? `/store/promotions/${id}` : '/store/promotions', { method: id ? 'PUT' : 'POST', body });
      router.replace(id ? `/store/promote/view?id=${id}` : `/store/promote/view?id=${r.id}&reached=${r.reached}`);
    } catch (e: any) { setMsg(e.message); setBusy(false); }
  }

  if (id && existing.error) return <div className="page narrow"><Failed error={existing.error} retry={existing.reload} /></div>;
  if (id && !existing.data) return <div className="page narrow"><Loading /></div>;
  const field = (k: string, label: string, props: object = {}, numeric = false) => <div key={k}><label className="f" htmlFor={`p${k}`}>{label}</label><input id={`p${k}`} className="input" value={f[k] ?? ''} onChange={numeric ? num(k) : set(k)} {...props} /></div>;
  return (
    <div className="page narrow">
      <h1>{id ? 'Edit promotion' : 'Promote a product'}</h1>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ margin: 0 }}>What are you promoting?</h2>
        <div><label className="f" htmlFor="pp">Product from my store</label><select id="pp" className="input" value={productId ?? ''} onChange={(e) => choose(e.target.value)}><option value="">No product (type a name below)</option>{(products.data?.products ?? []).map((p: any) => <option key={p.id} value={p.id}>{p.name} · ₹{p.price}</option>)}</select></div>
        {field('title', 'Offer name')}
        <div className="acts">{field('price', 'Customer price (₹)', { inputMode: 'decimal' }, true)}{field('mrp', 'M.R.P. (₹)', { inputMode: 'decimal' }, true)}</div>
        <div><label className="f" htmlFor="pd">Description (optional)</label><textarea id="pd" className="input" rows={2} value={f.description ?? ''} onChange={set('description')} /></div>
        {field('customer_offer', 'Customer offer (optional)', { placeholder: 'For example free cover, or ₹500 off' })}
      </div>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ margin: 0 }}>What partners earn</h2>
        <label className="check"><input type="checkbox" checked={lead} onChange={(e) => setLead(e.target.checked)} /><span><b>Lead generation</b><br /><span className="muted small">The partner sends you the customer’s name and number. You call and make the sale.</span></span></label>
        {lead && field('lead_incentive', 'Per lead that buys (₹)', { inputMode: 'decimal' }, true)}
        <label className="check"><input type="checkbox" checked={direct} onChange={(e) => setDirect(e.target.checked)} /><span><b>Direct selling</b><br /><span className="muted small">The partner shows the product and takes the order. You deliver.</span></span></label>
        {direct && field('sale_incentive', 'Per direct sale (₹)', { inputMode: 'decimal' }, true)}
        <span className="muted small">You pay only when the customer buys. Once a shop joins, it keeps the incentive it accepted: a change becomes a new version that it must accept.</span>
      </div>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ margin: 0 }}>Rules</h2>
        <div className="acts">{field('stock_units', 'Stock (units, optional)', { inputMode: 'numeric' })}{field('valid_days', 'Offer runs for (days)', { inputMode: 'numeric' })}</div>
        {field('warranty', 'Warranty (optional)', { placeholder: 'For example 1 year manufacturer warranty' })}
        {field('return_policy', 'Return policy (optional)', { placeholder: 'For example 7-day replacement' })}
        <span className="muted small">A lead stays with the partner who brought it for</span>
        <div className="chips">{(['7', '15', '30'] as const).map((d) => <button key={d} className={`chip ${leadDays === d ? 'on' : ''}`} onClick={() => setLeadDays(d)}>{d} days</button>)}</div>
        <span className="muted small">Delivery: by you, the seller.</span>
      </div>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ margin: 0 }}>Which shops see it</h2>
        <div className="chips">{METHODS.map(([v, l]) => <button key={v} className={`chip ${method === v ? 'on' : ''}`} onClick={() => setMethod(v)}>{l}</button>)}</div>
        {method === 'selected' && (<>
          <div className="acts" style={{ alignItems: 'end' }}><div><label className="f" htmlFor="ppin">Add a pincode</label><input id="ppin" className="input" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addPin(); } }} /></div><button className="btn sm" disabled={pin.length !== 6} onClick={addPin}>Add</button></div>
          <div className="chips">{pins.map((p) => <button key={p} className="chip on" aria-label={`Remove ${p}`} onClick={() => setPins(pins.filter((x) => x !== p))}>{p} ✕</button>)}</div>
        </>)}
        {method === 'nearby' && (<>{field('radius_km', 'Within (km)', { inputMode: 'numeric', placeholder: 'For example 5' })}<span className="muted small">Uses your shop location from Store settings.</span></>)}
        <span className="muted small">Only shops that sell (leave empty for every shop):</span>
        <div className="chips">{SHOP_TYPES.map((c) => <button key={c} className={`chip ${cats.includes(c) ? 'on' : ''}`} onClick={() => setCats(cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c])}>{c}</button>)}</div>
        <button className="btn ghost sm" style={{ justifySelf: 'start' }} disabled={method === 'selected' && !pins.length} onClick={check}>How many shops will see it?</button>
        {estimate && <div className="box muted small">About {estimate.count} {estimate.count === 1 ? 'shop' : 'shops'}{estimate.text ? ` in ${estimate.text}` : ''} on AAYME can see this.</div>}
      </div>
      {msg && <div className="box err" role="alert">{msg}</div>}
      <button className="btn gold block" disabled={busy || !ready} onClick={save}>{busy ? 'Saving…' : id ? 'Save changes' : 'Publish offer'}</button>
    </div>
  );
}
function FromUrl() { return <Form id={useSearchParams().get('id') ?? ''} />; }
export default function Page() { return <Shell roles={['retailer']}><Suspense><FromUrl /></Suspense></Shell>; }
