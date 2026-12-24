'use client';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api, mediaUrl } from '@/lib/api';
import { shrink } from '@/lib/image';
import { exclusive, inclusive } from '@/lib/pricing';
import { Shell, useFlash } from '@/components/Shell';

const GST = [0, 0.25, 3, 5, 12, 18, 28];
const UNITS = ['pcs', 'kg', 'g', 'ltr', 'box', 'carton', 'pack'];

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div style={{ minWidth: 150, flex: 1 }}><label className="f">{label}</label>{children}</div>;
}

function Form() {
  const params = useSearchParams();
  const id = params.get('id');
  const router = useRouter();
  const [f, setF] = useState<Record<string, string>>({ unit: 'pcs', min_order_qty: '1', low_stock_threshold: '10', stock_qty: '0' });
  const [gst, setGst] = useState(0);
  const [incl, setIncl] = useState(true);
  const [active, setActive] = useState(true);
  const [catId, setCatId] = useState<number | null>(null);
  const [brandId, setBrandId] = useState<number | null>(null);
  const [brandName, setBrandName] = useState('');
  const [catName, setCatName] = useState('');
  const [newSub, setNewSub] = useState('');
  const [tiers, setTiers] = useState<{ min_qty: string; price: string }[]>([]);
  const [tax, setTax] = useState<any>({ categories: [], brands: [] });
  const [product, setProduct] = useState<any>(null);
  const [delta, setDelta] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ file: File; url: string }[]>([]);   // photos chosen before the product exists: sent as soon as it is saved
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [flashNode, flash] = useFlash();
  const set = (k: string) => (e: React.ChangeEvent<any>) => setF((s) => ({ ...s, [k]: e.target.value }));

  const loadTax = () => api('/catalog/taxonomy').then(setTax).catch(() => {});
  useEffect(() => { loadTax(); }, []);
  useEffect(() => {
    if (!id) return;
    api(`/catalog/${id}`).then((r) => {
      const p = r.product ?? r; setProduct(p);
      setF({ name: p.name, sku: p.sku ?? '', barcode: p.barcode ?? '', description: p.description ?? '', price: inclusive(p.price, p.gst_rate_bps).toFixed(2), mrp: p.mrp ?? '', unit: p.unit, hsn: p.hsn ?? '',
        min_order_qty: String(p.min_order_qty), low_stock_threshold: String(p.low_stock_threshold), variant_label: p.variant_label ?? '', cost: p.cost ?? '', weight_g: p.weight_g == null ? '' : String(p.weight_g) });
      setGst(p.gst_rate_bps / 100); setActive(p.is_active); setCatId(p.category_id); setBrandId(p.brand_id); setIncl(true);
      setTiers((p.tiers ?? []).map((t: any) => ({ min_qty: String(t.min_qty), price: inclusive(t.price, p.gst_rate_bps).toFixed(2) })));
    }).catch((e) => flash(e.message, true));
  }, [id]);  // eslint-disable-line react-hooks/exhaustive-deps

  // categories as a tree: main categories first, then the sub-categories of whatever is chosen
  const cats: any[] = tax.categories ?? [];
  const byId = useMemo(() => new Map<number, any>(cats.map((c) => [c.id, c])), [cats]);
  const kids = (parent: number | null) => cats.filter((c) => (c.parent_id && byId.has(c.parent_id) ? c.parent_id : null) === parent);
  const chain: number[] = [];
  for (let n: any = catId !== null ? byId.get(catId) : null, hops = 0; n && hops < 8; n = n.parent_id ? byId.get(n.parent_id) : null, hops++) chain.unshift(n.id);
  const levels: any[][] = [kids(null)];
  for (const cid of chain) { const k = kids(cid); if (k.length) levels.push(k); }

  const base = (v: string) => (incl && v ? exclusive(v, Math.round(gst * 100)).toFixed(2) : v);
  const switchMode = (toIncl: boolean) => {
    if (toIncl === incl) return;
    const bps = Math.round(gst * 100);
    const conv = (v: string) => (v ? (toIncl ? inclusive(v, bps) : exclusive(v, bps)).toFixed(2) : v);
    setF((x) => ({ ...x, price: conv(x.price) })); setTiers((t) => t.map((r) => ({ ...r, price: conv(r.price) }))); setIncl(toIncl);
  };

  async function addSub() {
    if (catId === null || !newSub.trim()) return;
    try { const c = await api('/catalog/categories', { body: { name: newSub.trim(), parent_id: catId } }); await loadTax(); setCatId(c.id); setNewSub(''); flash('Sub-category added'); }
    catch (e: any) { flash(e.message, true); }
  }
  async function fromBarcode() {
    const code = (f.barcode ?? '').trim();
    if (code.length < 4) { flash('Type the barcode first (at least 4 characters).', true); return; }
    try {
      const r = await api('/catalog/barcode-info', { query: { barcode: code } });
      if (r.source === 'own') { if (String(r.existing.id) !== id) { if (confirm(`${r.existing.name} already uses this barcode. Open it?`)) router.push(`/dist/catalog/form?id=${r.existing.id}`); } return; }
      const g = r.suggestion; if (!g) { flash('No details found for this barcode. Enter them by hand.', true); return; }
      setF((x) => ({ ...x, name: x.name || g.name || '', mrp: x.mrp || (g.mrp ?? ''), hsn: x.hsn || g.hsn || '', description: x.description || g.description || '', variant_label: x.variant_label || g.pack_size || '' }));
      if (g.gst_rate_bps != null && GST.includes(g.gst_rate_bps / 100)) setGst(g.gst_rate_bps / 100);
      const pick = (list: any[], n?: string | null) => (n ? list.find((i) => i.name.toLowerCase() === n.toLowerCase()) : undefined);
      const c = pick(cats, g.category); if (c) setCatId(c.id); else if (g.category) setCatName(g.category);
      const b = pick(tax.brands ?? [], g.brand); if (b) setBrandId(b.id); else if (g.brand) setBrandName(g.brand);
      flash('Details filled in. Check them, enter your price and save.');
    } catch (e: any) { flash(e.message ?? 'Could not look up this barcode.', true); }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setErrors({}); setBusy(true);
    const opt = (k: string) => (f[k]?.trim() ? { [k]: f[k].trim() } : {});
    const body: any = {
      name: f.name?.trim(), price: base(f.price), unit: f.unit, gst_rate_bps: Math.round(gst * 100), min_order_qty: Number(f.min_order_qty), low_stock_threshold: Number(f.low_stock_threshold), is_active: active,
      ...opt('sku'), ...opt('barcode'), ...opt('description'), ...opt('hsn'), ...opt('variant_label'),
      ...(f.mrp?.trim() ? { mrp: f.mrp.trim() } : id ? { mrp: null } : {}),
      ...(f.cost?.trim() ? { cost: f.cost.trim() } : id ? { cost: null } : {}),
      ...(f.weight_g?.trim() ? { weight_g: Math.round(Number(f.weight_g)) } : id ? { weight_g: null } : {}),
      ...(catId ? { category_id: catId } : catName.trim() ? { category: catName.trim() } : {}), ...(brandId ? { brand_id: brandId } : brandName.trim() ? { brand: brandName.trim() } : {}),
      tiers: tiers.filter((t) => t.min_qty && t.price).map((t) => ({ min_qty: Number(t.min_qty), price: base(t.price) })),
      ...(id ? {} : { stock_qty: Number(f.stock_qty || 0) }),
    };
    try {
      const r = await api(id ? `/catalog/${id}` : '/catalog', { method: id ? 'PATCH' : 'POST', body });
      if (r?.review_status === 'pending') alert('Saved. It is waiting for company approval before retailers see it.');
      if (!id && r?.id) {
        let failed = 0;
        for (const x of pending) { try { await api(`/catalog/${r.id}/images`, { file: await shrink(x.file) }); } catch { failed++; } }
        pending.forEach((x) => URL.revokeObjectURL(x.url));
        if (pending.length && !failed) { router.push('/dist/catalog'); return; }
        router.push(`/dist/catalog/form?id=${r.id}&photos=1`); return;   // no photos chosen, or some did not go: on to the product's photos
      }
      router.push('/dist/catalog');
    } catch (err: any) {
      flash(err.message, true);
      const d = err?.details; if (d && typeof d === 'object') setErrors(d);
    } finally { setBusy(false); }
  }
  async function photo(run: () => Promise<any>) {
    setBusy(true);
    try { await run(); const r = await api(`/catalog/${id}`); setProduct(r.product ?? r); }
    catch (e: any) { flash(e.message, true); } finally { setBusy(false); }
  }
  async function adjustStock() {
    try { await api(`/catalog/${id}/stock`, { body: { delta: Number(delta), note: 'Adjusted on website' } }); setDelta(''); flash('Stock updated'); const r = await api(`/catalog/${id}`); setProduct(r.product ?? r); }
    catch (e: any) { flash(e.message, true); }
  }
  async function remove() {
    if (!confirm('Delete this product? It will be removed from your catalogue.')) return;
    try { await api(`/catalog/${id}`, { method: 'DELETE' }); router.push('/dist/catalog'); } catch (e: any) { flash(e.message, true); }
  }
  const preview = f.price && Number.isFinite(Number(f.price))
    ? (incl ? `Price before GST: ₹${exclusive(f.price, Math.round(gst * 100)).toFixed(2)} + ${gst}% GST` : `Rate with GST: ₹${inclusive(f.price, Math.round(gst * 100)).toFixed(2)}`) : '';

  return (
    <>
      <p style={{ margin: '16px 0 0' }}><Link href="/dist/catalog" className="muted">← Products</Link></p>
      <h2 style={{ margin: '8px 0 12px' }}>{id ? 'Edit product' : 'Add product'}</h2>

      {flashNode}
      <form onSubmit={save} className="box" style={{ display: 'grid', gap: 14 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Field label="Barcode"><div style={{ display: 'flex', gap: 6 }}><input className="input" value={f.barcode ?? ''} onChange={set('barcode')} /><button type="button" className="btn ghost sm" onClick={fromBarcode}>Fetch</button></div></Field>
          <Field label="SKU"><input className="input" value={f.sku ?? ''} onChange={set('sku')} /></Field>
        </div>
        <Field label="Product name *"><input className="input" required value={f.name ?? ''} onChange={set('name')} />{errors.name && <div className="err">{errors.name}</div>}</Field>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className={`chip ${incl ? 'on' : ''}`} onClick={() => switchMode(true)}>Rate incl. GST</button>
          <button type="button" className={`chip ${!incl ? 'on' : ''}`} onClick={() => switchMode(false)}>Price excl. GST</button>
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Field label={incl ? 'Rate (incl. GST) *' : 'Price (excl. GST) *'}><input className="input" required inputMode="decimal" value={f.price ?? ''} onChange={set('price')} />{errors.price && <div className="err">{errors.price}</div>}</Field>
          <Field label="MRP"><input className="input" inputMode="decimal" value={f.mrp ?? ''} onChange={set('mrp')} /></Field>
          <Field label="Purchase price (private)"><input className="input" inputMode="decimal" value={f.cost ?? ''} onChange={set('cost')} /></Field>
        </div>
        {preview && <div className="muted small">{preview}</div>}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}><b className="small">GST %</b>{GST.map((g) => <button key={g} type="button" className={`chip ${gst === g ? 'on' : ''}`} onClick={() => { if (incl && f.price) { const ex = exclusive(f.price, Math.round(gst * 100)); setF((x) => ({ ...x, price: inclusive(ex, Math.round(g * 100)).toFixed(2) })); } setGst(g); }}>{g}</button>)}</div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Field label="Unit"><select className="input" value={f.unit} onChange={set('unit')}>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></Field>
          <Field label="Minimum order qty"><input className="input" inputMode="numeric" value={f.min_order_qty ?? ''} onChange={set('min_order_qty')} /></Field>
          <Field label="Low-stock alert at"><input className="input" inputMode="numeric" value={f.low_stock_threshold ?? ''} onChange={set('low_stock_threshold')} /></Field>
          {!id && <Field label="Opening stock"><input className="input" inputMode="numeric" value={f.stock_qty ?? ''} onChange={set('stock_qty')} /></Field>}
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <Field label="HSN code"><input className="input" value={f.hsn ?? ''} onChange={set('hsn')} />{errors.hsn && <div className="err">{errors.hsn}</div>}</Field>
          <Field label="Variant / pack (e.g. 5 kg)"><input className="input" value={f.variant_label ?? ''} onChange={set('variant_label')} /></Field>
          <Field label="Weight (grams)"><input className="input" inputMode="numeric" value={f.weight_g ?? ''} onChange={set('weight_g')} /></Field>
        </div>
        <Field label="Description"><textarea className="input" rows={3} value={f.description ?? ''} onChange={set('description')} /></Field>

        <div>
          <label className="f">Category</label>
          <div style={{ display: 'grid', gap: 8 }}>
            {levels.map((lvl, n) => <div key={n} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{lvl.map((c: any) => <button key={c.id} type="button" className={`chip ${chain.includes(c.id) ? 'on' : ''}`} onClick={() => { setCatId(c.id); setCatName(''); }}>{c.name}</button>)}</div>)}
            {catId !== null && (
              <div style={{ display: 'flex', gap: 6 }}>
                <input className="input" placeholder={`New sub-category under ${byId.get(catId)?.name ?? 'this category'}`} value={newSub} onChange={(e) => setNewSub(e.target.value)} />
                <button type="button" className="btn ghost sm" disabled={!newSub.trim()} onClick={addSub}>Add</button>
              </div>
            )}
            <input className="input" placeholder="Or type a new category name" value={catName} onChange={(e) => { setCatName(e.target.value); if (e.target.value) setCatId(null); }} />
          </div>
        </div>
        <div>
          <label className="f">Brand</label>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>{(tax.brands ?? []).map((b: any) => <button key={b.id} type="button" className={`chip ${brandId === b.id ? 'on' : ''}`} onClick={() => { setBrandId(b.id); setBrandName(''); }}>{b.name}</button>)}</div>
          <input className="input" placeholder="Or type a new brand name" value={brandName} onChange={(e) => { setBrandName(e.target.value); if (e.target.value) setBrandId(null); }} />
        </div>

        <div>
          <label className="f">Buy more, pay less (quantity prices, {incl ? 'incl.' : 'excl.'} GST)</label>
          {tiers.map((t, n) => (
            <div key={n} style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
              <input className="input" placeholder="From qty" inputMode="numeric" value={t.min_qty} onChange={(e) => setTiers(tiers.map((r, i) => (i === n ? { ...r, min_qty: e.target.value } : r)))} />
              <input className="input" placeholder="Price" inputMode="decimal" value={t.price} onChange={(e) => setTiers(tiers.map((r, i) => (i === n ? { ...r, price: e.target.value } : r)))} />
              <button type="button" className="btn ghost sm" onClick={() => setTiers(tiers.filter((_, i) => i !== n))}>Remove</button>
            </div>
          ))}
          {tiers.length < 5 && <button type="button" className="btn ghost sm" onClick={() => setTiers([...tiers, { min_qty: '', price: '' }])}>Add a quantity price</button>}
        </div>
        {!id && (
          <div style={{ display: 'grid', gap: 8 }}>
            <b>Product photos (up to 5, the first is the cover)</b>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {pending.map((x, i) => (
                <div key={x.url} style={{ display: 'grid', gap: 4, justifyItems: 'center' }}>
                  <img src={x.url} alt={`Chosen photo ${i + 1}`} style={{ width: 96, height: 96, objectFit: 'contain', border: '1px solid var(--border)', borderRadius: 8 }} />
                  <button type="button" className="btn ghost sm" disabled={busy} onClick={() => { URL.revokeObjectURL(x.url); setPending((l) => l.filter((_, n) => n !== i)); }}>Remove</button>
                </div>
              ))}
            </div>
            {pending.length < 5 && <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} aria-label="Choose product photos" onChange={(e) => { const chosen = Array.from(e.target.files ?? []).slice(0, 5 - pending.length); e.target.value = ''; setPending((l) => [...l, ...chosen.map((file) => ({ file, url: URL.createObjectURL(file) }))]); }} />}
            <div className="muted small">JPEG, PNG or WebP. They are uploaded when you press Add product.</div>
          </div>
        )}
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Visible to retailers</label>
        <div><button className="btn" disabled={busy}>{busy ? 'Saving…' : id ? 'Save changes' : 'Add product'}</button></div>
      </form>

      {id && product && (
        <div className="box" style={{ display: 'grid', gap: 10, marginTop: 16 }}>
          <b>Product photos (up to 5, the first is the cover)</b>
          {params.get('photos') && !(product.images?.length) && <div className="muted small">Product saved. Add its photos here.</div>}
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {(product.images ?? []).map((im: any, i: number) => (
              <div key={im.id} style={{ display: 'grid', gap: 4, justifyItems: 'center' }}>
                <img src={mediaUrl(im.url)!} alt={`Photo ${i + 1}`} style={{ width: 96, height: 96, objectFit: 'contain', border: '1px solid var(--border)', borderRadius: 8 }} />
                {i > 0 && <button type="button" className="btn ghost sm" disabled={busy} onClick={() => photo(() => api(`/catalog/${id}/images/${im.id}/cover`, { method: 'POST', body: {} }))}>Make cover</button>}
                <button type="button" className="btn ghost sm" disabled={busy} onClick={() => photo(() => api(`/catalog/${id}/images/${im.id}`, { method: 'DELETE' }))}>Remove</button>
              </div>
            ))}
          </div>
          {(product.images?.length ?? 0) < 5
            ? <div><input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} aria-label="Upload a product photo" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) photo(async () => api(`/catalog/${id}/images`, { file: await shrink(file) })); }} /><div className="muted small">JPEG, PNG or WebP. Large pictures are reduced automatically.</div></div>
            : <div className="muted small">5 photos added. Remove one to add another.</div>}
        </div>
      )}
      {id && product && (
        <div className="box" style={{ display: 'grid', gap: 10, marginTop: 16 }}>
          <b>Stock · {product.stock_qty} on hand</b>
          <div style={{ display: 'flex', gap: 8 }}>
            <input className="input" style={{ maxWidth: 220 }} placeholder="Add (+) or remove (−)" inputMode="numeric" value={delta} onChange={(e) => setDelta(e.target.value)} />
            <button className="btn ghost sm" disabled={!Number(delta)} onClick={adjustStock}>Update stock</button>
          </div>
          <div><button className="btn sm" style={{ background: 'var(--danger)' }} onClick={remove}>Delete product</button></div>
        </div>
      )}
    </>
  );
}

export default function Page() {
  return <Shell roles={['distributor']}><Suspense fallback={null}><Form /></Suspense></Shell>;
}
