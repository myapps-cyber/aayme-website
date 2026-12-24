'use client';
import { useEffect, useState } from 'react';
import { ShowMore } from '@/components/ShowMore';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading, Picture } from '@/components/market';
import { api, inr, mediaUrl } from '@/lib/api';
import { useDebounced, useGet } from '@/lib/hooks';
import { shrink } from '@/lib/image';

const UNITS = ['pcs', 'kg', 'g', 'ltr', 'ml', 'pack', 'box', 'dozen'];
const CATEGORIES = ['Grocery', 'Snacks & Fast Food', 'Beverages', 'Dairy', 'Mobile & Tech', 'Home Essentials', 'Personal Care', 'Clothing', 'Medical', 'Hardware', 'Stationery', 'Other'];
const TABS: [string, string][] = [['all', 'All'], ['active', 'On sale'], ['low', 'Low stock'], ['out', 'Out of stock'], ['hidden', 'Hidden']];
const FIELDS = ['name', 'brand', 'category', 'sub_category', 'unit', 'barcode', 'price', 'mrp', 'cost', 'stock_qty', 'gst_rate_bps', 'description'] as const;

function Form({ product, categories, onDone, onCancel }: { product: any | null; categories: string[]; onDone: () => void; onCancel: () => void }) {
  const [p, setP] = useState<any>(product);   // the saved product (with its photos), once there is one
  const [f, setF] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const k of FIELDS) out[k] = product?.[k] == null ? '' : String(product[k]);
    return product ? out : { ...out, unit: 'pcs', stock_qty: '0', gst_rate_bps: '0' };
  });
  const [kind, setKind] = useState<string>(product?.kind ?? 'product');
  const [active, setActive] = useState<boolean>(product?.is_active ?? true);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ file: File; url: string }[]>([]);   // photos chosen before the product exists: sent as soon as it is saved
  const [flash, say] = useFlash();
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const opt = (v: string) => (v.trim() ? v.trim() : null);

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    const body = {
      name: f.name.trim(), kind, unit: f.unit, brand: opt(f.brand), category: opt(f.category), sub_category: opt(f.sub_category), barcode: opt(f.barcode), description: opt(f.description),
      price: f.price, mrp: opt(f.mrp), cost: opt(f.cost), gst_rate_bps: Number(f.gst_rate_bps || 0), stock_qty: kind === 'service' ? 0 : Number(f.stock_qty || 0), is_active: active,
    };
    try {
      const saved = await api<any>(p ? `/store/products/${p.id}` : '/store/products', { method: p ? 'PUT' : 'POST', body });
      if (p) { onDone(); return; }
      let failed = 0;
      for (const x of pending) { try { await api(`/store/products/${saved.id}/images`, { file: await shrink(x.file) }); } catch { failed++; } }
      if (pending.length && !failed) { pending.forEach((x) => URL.revokeObjectURL(x.url)); onDone(); return; }
      // no photos were chosen, or some did not go: stay on the product so its photos can be added or retried here
      const list = await api<any>('/store/products', { query: { q: saved.name, limit: 200 } });
      setP(list.products.find((x: any) => x.id === saved.id) ?? saved); setPending([]);
      say(failed ? `Product added, but ${failed} photo${failed > 1 ? 's' : ''} could not be uploaded. Add ${failed > 1 ? 'them' : 'it'} below.` : 'Product added. You can add photos now.', !!failed);
    } catch (err: any) { say(err.message, true); } finally { setBusy(false); }
  }
  const photo = async (run: () => Promise<any>) => {
    setBusy(true);
    try { await run(); const list = await api<any>('/store/products', { query: { q: p.name, limit: 200 } }); setP(list.products.find((x: any) => x.id === p.id) ?? p); }
    catch (err: any) { say(err.message, true); } finally { setBusy(false); }
  };
  async function remove() {
    if (!window.confirm(`Remove "${p.name}" from your store?`)) return;
    try { await api(`/store/products/${p.id}`, { method: 'DELETE' }); onDone(); } catch (err: any) { say(err.message, true); }
  }
  const input = (k: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => <div><label className="f" htmlFor={k}>{label}</label><input id={k} className="input" value={f[k]} onChange={set(k)} {...props} /></div>;
  return (
    <form className="box" style={{ display: 'grid', gap: 12 }} onSubmit={save}>
      <div className="row-between"><b>{p ? `Edit: ${p.name}` : 'New product or service'}</b><button type="button" className="btn ghost sm" onClick={p && !product ? onDone : onCancel}>Close</button></div>
      {flash}
      <div className="acts">{(['product', 'service'] as const).map((k) => <button type="button" key={k} className={`chip ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>{k === 'product' ? 'Product' : 'Service'}</button>)}</div>
      {input('name', 'Name', { required: true, maxLength: 190 })}
      <div className="two">
        {input('price', 'Selling price (₹)', { required: true, type: 'number', min: 0.01, step: '0.01' })}
        {input('mrp', 'M.R.P. (₹, optional)', { type: 'number', min: 0, step: '0.01' })}
        {input('cost', 'Your cost (₹, optional)', { type: 'number', min: 0, step: '0.01' })}
        {kind === 'product' && input('stock_qty', 'Stock', { type: 'number', min: 0, step: 1 })}
        <div><label className="f" htmlFor="unit">Unit</label><select id="unit" className="input" value={f.unit} onChange={set('unit')}>{[...new Set([...UNITS, f.unit])].map((u) => <option key={u}>{u}</option>)}</select></div>
        <div><label className="f" htmlFor="gst">GST</label><select id="gst" className="input" value={f.gst_rate_bps} onChange={set('gst_rate_bps')}>{[...new Set([0, 500, 1200, 1800, 2800, Number(f.gst_rate_bps || 0)])].sort((a, b) => a - b).map((g) => <option key={g} value={g}>{g / 100}%</option>)}</select></div>
        {input('category', 'Category', { list: 'cats', maxLength: 80 })}
        {input('sub_category', 'Sub-category', { maxLength: 80 })}
        {input('brand', 'Brand', { maxLength: 80 })}
        {input('barcode', 'Barcode (optional)', { maxLength: 40 })}
      </div>
      <datalist id="cats">{[...new Set([...categories, ...CATEGORIES])].map((c) => <option key={c} value={c} />)}</datalist>
      <div><label className="f" htmlFor="description">Description</label><textarea id="description" className="input" rows={2} maxLength={1000} value={f.description} onChange={set('description')} /></div>
      <label className="check"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />Show to customers</label>
      {p && (
        <div style={{ display: 'grid', gap: 8 }}>
          <b>Photos (up to 5, the first is the cover)</b>
          <div className="acts">
            {p.images?.map((im: any, i: number) => (
              <div key={im.id} style={{ display: 'grid', gap: 4, justifyItems: 'center' }}>
                <img src={mediaUrl(im.url)!} alt={`Photo ${i + 1}`} style={{ width: 90, height: 90, objectFit: 'contain', border: '1px solid var(--border)', borderRadius: 8 }} />
                {i > 0 && <button type="button" className="btn ghost sm" disabled={busy} onClick={() => photo(() => api(`/store/products/${p.id}/images/${im.id}/cover`, { method: 'POST', body: {} }))}>Cover</button>}
                <button type="button" className="btn danger sm" disabled={busy} onClick={() => photo(() => api(`/store/products/${p.id}/images/${im.id}`, { method: 'DELETE' }))}>Remove</button>
              </div>
            ))}
          </div>
          {(p.images?.length ?? 0) < 5 && <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} aria-label="Add a photo" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) photo(async () => api(`/store/products/${p.id}/images`, { file: await shrink(file) })); }} />}
        </div>
      )}
      {!p && (
        <div style={{ display: 'grid', gap: 8 }}>
          <b>Photos (up to 5, the first is the cover)</b>
          <div className="acts">
            {pending.map((x, i) => (
              <div key={x.url} style={{ display: 'grid', gap: 4, justifyItems: 'center' }}>
                <img src={x.url} alt={`Chosen photo ${i + 1}`} style={{ width: 90, height: 90, objectFit: 'contain', border: '1px solid var(--border)', borderRadius: 8 }} />
                <button type="button" className="btn ghost sm" disabled={busy} onClick={() => { URL.revokeObjectURL(x.url); setPending((l) => l.filter((_, n) => n !== i)); }}>Remove</button>
              </div>
            ))}
          </div>
          {pending.length < 5 && <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} aria-label="Choose product photos" onChange={(e) => { const chosen = Array.from(e.target.files ?? []).slice(0, 5 - pending.length); e.target.value = ''; setPending((l) => [...l, ...chosen.map((file) => ({ file, url: URL.createObjectURL(file) }))]); }} />}
          <span className="muted small">JPEG, PNG or WebP. They are uploaded when you press Save.</span>
        </div>
      )}
      <div className="acts">
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        {p && <button type="button" className="btn danger" disabled={busy} onClick={remove}>Remove product</button>}
      </div>
    </form>
  );
}

function Products() {
  const [text, setText] = useState('');
  const [status, setStatus] = useState('all');
  const [editing, setEditing] = useState<any | 'new' | null>(null);
  const [limit, setLimit] = useState(100);
  const search = useDebounced(text.trim());
  useEffect(() => { setLimit(100); }, [search, status]);
  const q = useGet<any>('/store/products', { q: search, status, limit });
  const close = () => { setEditing(null); q.reload(); };
  return (
    <div className="page narrow">
      <div className="row-between"><h1>Products</h1>{!editing && <div className="acts"><a className="btn ghost sm" href="/store/import">Copy from distributor</a><a className="btn ghost sm" href="/store/stock">Stock</a><button className="btn" onClick={() => setEditing('new')}>+ Add product or service</button></div>}</div>
      {editing ? <Form key={editing === 'new' ? 'new' : editing.id} product={editing === 'new' ? null : editing} categories={q.data?.categories ?? []} onDone={close} onCancel={() => setEditing(null)} /> : (<>
        <input className="input" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Name, brand, SKU or barcode" aria-label="Search your products" />
        <div className="chips">{TABS.map(([v, l]) => <button key={v} className={`chip ${status === v ? 'on' : ''}`} onClick={() => setStatus(v)}>{l}</button>)}</div>
        {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.products.length ? <Empty text="No products yet. Add your first one." /> :
          q.data.products.map((p: any) => (
            <button key={p.id} className="card" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => { setEditing(p); window.scrollTo(0, 0); }}>
              <span className="line">
                <span className="thumb"><Picture src={p.image_url} alt={p.name} /></span>
                <span style={{ flex: 1, display: 'grid', gap: 2 }}>
                  <b>{p.name}</b>
                  <span className="muted small">{[p.brand, p.category, p.kind === 'service' ? 'Service' : `Stock ${p.stock_qty}`].filter(Boolean).join(' · ')}</span>
                </span>
                <span style={{ textAlign: 'right' }}><b>{inr(p.price)}</b><br />{!p.is_active && <span className="tag warn">Hidden</span>}</span>
              </span>
            </button>
          ))}
      </>)}
      <ShowMore shown={q.data?.products?.length ?? 0} total={q.data?.total} onMore={() => setLimit(limit + 100)} />
      <div className="muted small">Camera barcode scanning is in the AAYME app. On the website, type a barcode or use a USB scanner on the Billing page.</div>
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Products /></Shell>; }
