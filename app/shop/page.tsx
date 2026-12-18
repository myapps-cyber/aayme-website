'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { asShopProduct, lineTotal } from '@/lib/pricing';
import { api, ApiError, getSession, inr, mediaUrl, newKey, unitFor } from '@/lib/api';
import { Header } from '@/components/Header';
import Link from 'next/link';
import { SiteFooter } from '@/components/SiteFooter';

type Product = any;
type Cart = Record<number, number>;
const maxQty = (p: Product) => p.available_qty ?? p.stock_qty ?? 0;

function useDebounced<T>(v: T, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return d;
}

export default function Shop() {
  const router = useRouter();
  const [stores, setStores] = useState<any>(null);
  const [storeId, setStoreId] = useState<number | null>(null);
  const [profile, setProfile] = useState<any>(null);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const q = useDebounced(query.trim());
  const [cart, setCart] = useState<Cart>({});
  const [detail, setDetail] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [brandSel, setBrandSel] = useState<string[]>([]);
  const [band, setBand] = useState('');            // price range, e.g. "0-500"
  const [minOff, setMinOff] = useState(0);         // at least this much off
  const [inStock, setInStock] = useState(false);
  const [sort, setSort] = useState('featured');
  const [showFilters, setShowFilters] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  // signed out (or not a retailer): the page is a public shop window with list prices; ordering asks for a sign-in
  const [mode, setMode] = useState<'wait' | 'retailer' | 'public'>('wait');
  const [role, setRole] = useState<string | null>(null);
  const isPublic = mode === 'public';
  const [total_, setTotal_] = useState<number | null>(null);
  const known = useRef<Record<number, Product>>({});   // every product seen, so the cart can still show items hidden by a later search

  const say = (m: string) => { setToast(m); setTimeout(() => setToast(''), 3000); };

  // a signed-in customer has their own home; everyone else who is not a retailer sees the public shop window
  useEffect(() => { const s = getSession(); if (s?.role === 'customer') { router.replace('/market'); return; } setRole(s?.role ?? null); setMode(s?.role === 'retailer' ? 'retailer' : 'public'); }, [router]);
  const signIn = () => router.push('/login');

  useEffect(() => {
    if (mode !== 'retailer') return;
    api('/retailer/stores').then((s) => {
      setStores(s);
      const saved = Number(localStorage.getItem('aayme.store'));
      const all = [s.primary_distributor, ...s.linked_distributors, ...s.nearby_distributors].filter(Boolean);
      setStoreId(all.find((d: any) => d.id === saved)?.id ?? s.primary_distributor?.id ?? all[0]?.id ?? null);
    }).catch((e) => setError(e.message));
  }, [mode]);

  useEffect(() => {
    if (!storeId) return;
    localStorage.setItem('aayme.store', String(storeId));
    try { setCart(JSON.parse(localStorage.getItem(`aayme.cart.${storeId}`) ?? '{}')); } catch { setCart({}); }
    setCategory(''); setQuery(''); setProfile(null); setBrandSel([]); setBand(''); setMinOff(0); setInStock(false);
    api(`/retailer/stores/${storeId}`).then(setProfile).catch((e) => setError(e.message));
  }, [storeId]);

  useEffect(() => { if (storeId) localStorage.setItem(`aayme.cart.${storeId}`, JSON.stringify(cart)); }, [cart, storeId]);

  const load = useCallback(async () => {
    if (mode === 'wait') return;
    if (mode === 'retailer' && !storeId) return;
    setProducts(null);
    try {
      const r = mode === 'public'
        ? await api('/public/products', { query: { q: q || undefined, category: category || undefined, limit: 120 }, auth: false })
        : await api(`/retailer/stores/${storeId}/products`, { query: { q: q || undefined, category: category || undefined, limit: 100 } });
      if (mode === 'public') setTotal_(r.total ?? null);
      r.products.forEach((p: Product) => { known.current[p.id] = p; });
      setProducts(r.products.map(asShopProduct));
      if (!q && !category) setCategories(r.categories ?? []);
      // a scanned / typed exact barcode that matches one product opens its page
      if (q && r.products.length === 1 && r.products[0].barcode === q) setDetail(r.products[0]);
    } catch (e: any) { setError(mode === 'public' ? 'The product list is not available to visitors right now. Please sign in to see products.' : e.message); setProducts([]); }
  }, [mode, storeId, q, category]);
  useEffect(() => { load(); }, [load]);

  const setQty = (p: Product, n: number) => {
    if (isPublic) { signIn(); return; }   // ordering needs a sign-in
    known.current[p.id] = p;
    setCart((c) => { const next = { ...c }; const v = Math.max(0, Math.min(n, maxQty(p))); if (v <= 0) delete next[p.id]; else next[p.id] = v; return next; });
  };
  const lines = useMemo(() => Object.entries(cart).map(([id, qty]) => ({ p: known.current[Number(id)], qty })).filter((l) => l.p), [cart, products]);
  // every price already includes GST; the invoice shows the split
  const total = lines.reduce((s, l) => s + lineTotal(l.p, l.qty), 0);
  const subtotal = total;

  const options = stores ? [
    ...(stores.primary_distributor ? [{ ...stores.primary_distributor, tag: 'Your distributor' }] : []),
    ...stores.linked_distributors.map((d: any) => ({ ...d, tag: 'Connected' })),
    ...stores.nearby_distributors.map((d: any) => ({ ...d, tag: 'Near you' })),
  ] : [];
  const brands = useMemo(() => [...new Set((products ?? []).map((p) => p.brand).filter(Boolean))].sort() as string[], [products]);
  const BANDS: [string, string][] = [['0-500', 'Under ₹500'], ['500-2000', '₹500 – ₹2,000'], ['2000-10000', '₹2,000 – ₹10,000'], ['10000-1000000000', 'Over ₹10,000']];
  const visible = useMemo(() => {
    let list = (products ?? []).filter((p) => (!brandSel.length || brandSel.includes(p.brand)) && p.discount_pct >= minOff && (!inStock || maxQty(p) > 0));
    if (band) { const [lo, hi] = band.split('-').map(Number); list = list.filter((p) => Number(p.price) >= lo && Number(p.price) < hi); }
    if (sort === 'low') list = [...list].sort((a, b) => Number(a.price) - Number(b.price));
    else if (sort === 'high') list = [...list].sort((a, b) => Number(b.price) - Number(a.price));
    else if (sort === 'off') list = [...list].sort((a, b) => b.discount_pct - a.discount_pct);
    return list;
  }, [products, brandSel, band, minOff, inStock, sort]);
  const filtered = brandSel.length > 0 || !!band || minOff > 0 || inStock;
  const clearFilters = () => { setBrandSel([]); setBand(''); setMinOff(0); setInStock(false); };
  const deals = !q && !category && products ? products.filter((p) => p.discount_pct > 0 && maxQty(p) > 0).slice(0, 12) : [];
  const topOff = deals.length ? Math.max(...deals.map((d) => d.discount_pct)) : 0;

  return (
    <>
      <Header active="shop" query={query} onQuery={setQuery} cartCount={lines.length} onCart={() => setCartOpen(true)} publicRole={isPublic ? (role ?? '') : undefined} />
      <div className="sub"><div className="container row">
        {!isPublic && <select className="input" style={{ width: 'auto', minWidth: 220, padding: '7px 12px' }} value={storeId ?? ''} onChange={(e) => setStoreId(Number(e.target.value))} aria-label="Distributor">
          {options.map((d: any) => <option key={d.id} value={d.id}>{d.business_name} · {d.tag}</option>)}
        </select>}
        <button className={`chip ${!category ? 'on' : ''}`} onClick={() => setCategory('')}>All</button>
        {categories.map((c) => <button key={c} className={`chip ${category === c ? 'on' : ''}`} onClick={() => setCategory(c)}>{c}</button>)}
      </div></div>

      <main className="container" style={{ paddingBottom: 48 }}>
        {error && <div className="box err" style={{ marginTop: 16 }} role="alert">{error}</div>}
        {!isPublic && stores && !options.length && <div className="box" style={{ marginTop: 16 }}><b>No distributor yet</b><p className="muted">Ask your distributor to add you, or enable your pincode in the app so nearby distributors appear here.</p></div>}

        {isPublic && !q && !category && (
          <div className="hero">
            <div>
              <div className="k">WHOLESALE, MADE SIMPLE</div>
              <h2>Shop from your distributors</h2>
              <div style={{ color: '#ffffffb3' }}>List prices are shown here. Sign in to order, see your own rates and pay on khata or cash on delivery.</div>
              <div style={{ marginTop: 14, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <Link href="/login" className="btn gold">{role ? 'Go to my account' : 'Sign in to order'}</Link>
                {!role && <Link href="/register" className="btn ghost">Shop from a local store</Link>}
              </div>
            </div>
            <div style={{ fontSize: 56 }}>🏷️</div>
          </div>
        )}
        {profile && !q && !category && (
          <div className="hero">
            <div>
              <div className="k">{profile.business_name?.toUpperCase()}{profile.city ? ` · ${profile.city.toUpperCase()}` : ''}</div>
              <h2>{topOff ? `Up to ${topOff}% off today` : 'Stock up and save'}</h2>
              <div style={{ color: '#ffffffb3' }}>Buy more, pay less. Pay on khata{profile.accepts_cod ? ' or cash on delivery' : ''}.{profile.balance_due_paise > 0 ? ` You owe ${inr(profile.balance_due_paise / 100)}.` : ''}</div>
            </div>
            <div style={{ fontSize: 56 }}>🏷️</div>
          </div>
        )}

        {deals.length > 0 && (<>
          <h3 style={{ margin: '20px 0 10px' }}>Best deals</h3>
          <div style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 6 }}>
            {deals.map((p) => (
              <button key={p.id} onClick={() => setDetail(p)} className="card" style={{ minWidth: 170, width: 170, textAlign: 'left', cursor: 'pointer' }}>
                <span className="ribbon">{p.discount_pct}% OFF</span>
                <Img p={p} /><div className="pname" style={{ minHeight: 0, WebkitLineClamp: 1 }}>{p.display_name}</div>
                <div><span className="price" style={{ fontSize: 16 }}>{inr(p.price)}</span> <span className="mrp">{inr(p.mrp)}</span></div>
              </button>
            ))}
          </div>
        </>)}

        <div className="crumbs">{q ? <>Results for <b>“{q}”</b></> : category ? <><span style={{ cursor: 'pointer' }} onClick={() => setCategory('')}>All products</span> › <b>{category}</b></> : <b>All products</b>}</div>
        <div className="shopwrap">
          <aside className={`filters ${showFilters ? 'open' : ''}`} aria-label="Filters">
            <h4>Department</h4>
            <button className={`lnk ${!category ? 'on' : ''}`} onClick={() => setCategory('')}>All products</button>
            {categories.map((c) => <button key={c} className={`lnk ${category === c ? 'on' : ''}`} onClick={() => setCategory(c)}>{c}</button>)}
            {brands.length > 0 && <><h4>Brand</h4>{brands.map((b) => <label key={b}><input type="checkbox" checked={brandSel.includes(b)} onChange={() => setBrandSel(brandSel.includes(b) ? brandSel.filter((x) => x !== b) : [...brandSel, b])} />{b}</label>)}</>}
            <h4>Price</h4>
            {BANDS.map(([v, l]) => <button key={v} className={`lnk ${band === v ? 'on' : ''}`} onClick={() => setBand(band === v ? '' : v)}>{l}</button>)}
            <h4>Discount</h4>
            {[10, 25, 40].map((n) => <button key={n} className={`lnk ${minOff === n ? 'on' : ''}`} onClick={() => setMinOff(minOff === n ? 0 : n)}>{n}% off or more</button>)}
            <h4>Availability</h4>
            <label><input type="checkbox" checked={inStock} onChange={(e) => setInStock(e.target.checked)} />In stock only</label>
            {filtered && <button className="btn ghost sm" style={{ marginTop: 12 }} onClick={clearFilters}>Clear filters</button>}
          </aside>
          <section>
            <div className="resbar">
              <div>{products === null ? 'Loading…' : <><b>{visible.length}</b> {visible.length === 1 ? 'result' : 'results'}{q ? <> for <b>“{q}”</b></> : category ? <> in <b>{category}</b></> : null}</>}</div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button className="btn ghost sm filterbtn" style={{ display: 'none' }} onClick={() => setShowFilters(!showFilters)}>Filters</button>
                <label className="small muted" htmlFor="sort">Sort by:</label>
                <select id="sort" value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="featured">Featured</option><option value="low">Price: Low to High</option><option value="high">Price: High to Low</option><option value="off">Biggest discount</option>
                </select>
              </div>
            </div>
            {products === null ? (
              <div className="agrid">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="skel" style={{ height: 360 }} />)}</div>
            ) : !visible.length ? (
              <div className="box" style={{ textAlign: 'center', padding: 40 }}>
                <div style={{ fontSize: 40 }}>🔍</div>
                <b>{q || category || filtered ? 'No products match your search' : 'No products are visible to you from this distributor yet'}</b>
                <p className="muted">{q || category || filtered ? 'Try a different word, or clear the filters.' : 'They may be waiting for approval or not shared with your shop. Ask the distributor to check.'}</p>
                {(q || category || filtered) && <button className="btn ghost" onClick={() => { setQuery(''); setCategory(''); clearFilters(); }}>Clear filters</button>}
              </div>
            ) : (
              <div className="agrid">{visible.map((p) => <Card key={p.id} p={p} qty={cart[p.id] ?? 0} onOpen={() => setDetail(p)} onQty={(n) => setQty(p, n)} />)}</div>
            )}
          </section>
        </div>
      </main>

      {!isPublic && lines.length > 0 && !cartOpen && (
        <div style={{ position: 'fixed', left: 0, right: 0, bottom: 0, background: '#fff', borderTop: '1px solid var(--border)', boxShadow: '0 -4px 14px #0001', zIndex: 40 }}>
          <div className="container" style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '10px 16px' }}>
            <div style={{ flex: 1 }}><div className="muted small">{lines.length} {lines.length === 1 ? 'item' : 'items'} in cart</div><b style={{ fontSize: 20 }}>{inr(total)}</b></div>
            <button className="btn gold" onClick={() => setCartOpen(true)}>View cart</button>
          </div>
        </div>
      )}

      {detail && <Detail p={detail} qty={cart[detail.id] ?? 0} onQty={(n) => setQty(detail, n)} onClose={() => setDetail(null)} onBuy={() => { if (isPublic) { signIn(); return; } setDetail(null); setCartOpen(true); }} />}
      {cartOpen && storeId && profile && (
        <CartDrawer lines={lines} subtotal={subtotal} total={total} storeId={storeId} acceptsCod={!!profile.accepts_cod} setQty={setQty} onClose={() => setCartOpen(false)}
          onPlaced={(id) => { setCart({}); setCartOpen(false); router.push(`/orders/detail?id=${id}`); }} say={say} />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
      <SiteFooter />
    </>
  );
}

function Img({ p, src }: { p: Product; src?: string | null }) {
  const [bad, setBad] = useState(false);
  const u = mediaUrl(src ?? p.image_url);
  return <div className="img">{u && !bad ? <img src={u} alt={p.display_name} loading="lazy" onError={() => setBad(true)} /> : <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-5-5L5 21" /></svg>}</div>;
}

function Stepper({ p, qty, onQty }: { p: Product; qty: number; onQty: (n: number) => void }) {
  if (maxQty(p) <= 0) return <div className="tag bad" style={{ textAlign: 'center' }}>Out of stock</div>;
  if (qty <= 0) return <button className="addbtn" onClick={() => onQty(p.min_order_qty)}>ADD</button>;
  return (
    <div className="stepper">
      <button aria-label="Decrease" onClick={() => onQty(qty <= p.min_order_qty ? 0 : qty - 1)}>−</button>
      <span>{qty}</span>
      <button aria-label="Increase" onClick={() => onQty(qty + 1)} disabled={qty >= maxQty(p)}>+</button>
    </div>
  );
}

function Price({ v, big = true }: { v: string | number; big?: boolean }) {
  const [w, d] = Number(v).toFixed(2).split('.');
  return <span className="ap"><span className="sy">₹</span><span className="wh" style={big ? undefined : { fontSize: 20 }}>{Number(w).toLocaleString('en-IN')}</span><span className="dc">{d}</span></span>;
}

function AStepper({ p, qty, onQty }: { p: Product; qty: number; onQty: (n: number) => void }) {
  if (maxQty(p) <= 0) return <div className="astock" style={{ textAlign: 'center', padding: 8 }}>Currently unavailable</div>;
  if (qty <= 0) return <button className="abtn" onClick={() => onQty(p.min_order_qty)}>Add to cart</button>;
  return (
    <div className="astep">
      <button aria-label="Decrease" onClick={() => onQty(qty <= p.min_order_qty ? 0 : qty - 1)}>{qty <= p.min_order_qty ? '🗑' : '−'}</button>
      <span>{qty}</span>
      <button aria-label="Increase" onClick={() => onQty(qty + 1)} disabled={qty >= maxQty(p)}>+</button>
    </div>
  );
}

function Card({ p, qty, onOpen, onQty }: { p: Product; qty: number; onOpen: () => void; onQty: (n: number) => void }) {
  const max = maxQty(p); const hasMrp = p.mrp && Number(p.mrp) > Number(p.price);
  return (
    <div className="acard">
      {p.discount_pct > 0 && <span className="badge-off">{p.discount_pct}% off</span>}
      <div onClick={onOpen} style={{ cursor: 'pointer' }}><Img p={p} /></div>
      {p.brand && <div className="abrand">{p.brand}</div>}
      <div className="atitle" onClick={onOpen} title={p.display_name}>{p.display_name}</div>
      <div><Price v={p.price} /></div>
      {hasMrp && <div className="amrp">M.R.P.: <s>{inr(p.mrp)}</s> <span className="aoff">({p.discount_pct}% off)</span></div>}
      <div className="amrp">per {p.unit} · incl. GST · Min. order {p.min_order_qty}</div>
      {p.distributor_name && <div className="abrand">Sold by {p.distributor_name}{p.distributor_city ? `, ${p.distributor_city}` : ''}</div>}
      {max > 0 && max <= 10 ? <div className="astock">Only {max} left in stock</div> : max > 0 ? <div className="aok">In stock</div> : null}
      <div style={{ marginTop: 'auto', paddingTop: 6 }}><AStepper p={p} qty={qty} onQty={onQty} /></div>
    </div>
  );
}

function Detail({ p, qty, onQty, onClose, onBuy }: { p: Product; qty: number; onQty: (n: number) => void; onClose: () => void; onBuy: () => void }) {
  const imgs: { id: number; url: string }[] = p.images?.length ? p.images : [{ id: 0, url: '' }];
  const [i, setI] = useState(0);
  useEffect(() => { const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);
  const hasMrp = p.mrp && Number(p.mrp) > Number(p.price);
  const rows: [string, string][] = [
    ...(p.specs ?? []).map((r: any): [string, string] => [r.key, r.value]),
    ...(p.manufacturer ? [['Manufacturer', p.manufacturer] as [string, string]] : []),
    ...(p.country_of_origin ? [['Country of origin', p.country_of_origin] as [string, string]] : []),
    ...(p.weight_g ? [['Weight', `${p.weight_g} g`] as [string, string]] : []),
    ...(p.length_cm && p.width_cm && p.height_cm ? [['Size (L×W×H)', `${p.length_cm} × ${p.width_cm} × ${p.height_cm} cm`] as [string, string]] : []),
    ...(p.shelf_life_days ? [['Shelf life', `${p.shelf_life_days} days`] as [string, string]] : []),
    ...(p.warranty_months ? [['Warranty', `${p.warranty_months} months`] as [string, string]] : []),
    ...(p.return_days ? [['Returns', `${p.return_days} days`] as [string, string]] : []),
    ...(p.hsn ? [['HSN', p.hsn] as [string, string]] : []), ...(p.sku ? [['SKU', p.sku] as [string, string]] : []), ...(p.barcode ? [['Barcode', p.barcode] as [string, string]] : []),
  ];
  return (
    <div className="ov" onClick={onClose} role="dialog" aria-modal="true" aria-label={p.display_name}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button className="x" onClick={onClose} aria-label="Close">×</button>
        <div className="dgrid">
          <div>
            <Img p={p} src={imgs[i]?.url} />
            {imgs.length > 1 && <div className="dthumbs">{imgs.map((im, n) => <button key={im.id} className={n === i ? 'on' : ''} onMouseEnter={() => setI(n)} onClick={() => setI(n)} aria-label={`Photo ${n + 1}`}><img src={mediaUrl(im.url)!} alt="" /></button>)}</div>}
          </div>
          <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
            <h2 style={{ margin: 0, fontSize: 24, lineHeight: 1.3, fontWeight: 500 }}>{p.display_name}</h2>
            {p.brand && <div className="small" style={{ color: '#007185' }}>Brand: {p.brand}</div>}
            <hr style={{ border: 0, borderTop: '1px solid #e7e7e7', width: '100%' }} />
            <div style={{ display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
              {p.discount_pct > 0 && <span style={{ color: '#cc0c39', fontSize: 24 }}>-{p.discount_pct}%</span>}
              <Price v={p.price} />
            </div>
            {hasMrp && <div className="amrp">M.R.P.: <s>{inr(p.mrp)}</s></div>}
            <div className="amrp">Inclusive of all taxes (GST {p.gst_rate_bps / 100}%) · per {p.unit} · Minimum order {p.min_order_qty}</div>
            {p.price_note && <div className="small" style={{ color: 'var(--green)' }}>{p.price_note}</div>}
            {p.tiers?.length > 0 && (
              <div className="box" style={{ padding: 12 }}>
                <b>Buy more, pay less</b>
                {p.tiers.map((t: any) => <div key={t.min_qty} className="small muted">{t.min_qty}+ at {inr(t.price)} each</div>)}
              </div>
            )}
            {p.highlights?.length > 0 && <><b>About this item</b><ul style={{ margin: '0 0 4px', paddingLeft: 20, lineHeight: 1.7 }}>{p.highlights.map((h: string) => <li key={h}>{h}</li>)}</ul></>}
            {p.description && <div className="muted" style={{ whiteSpace: 'pre-line' }}>{p.description}</div>}
            {rows.length > 0 && <div className="box" style={{ padding: 0, overflow: 'hidden' }}><b style={{ display: 'block', padding: '12px 10px 6px' }}>Product details</b><table className="spec"><tbody>{rows.map(([k, v]) => <tr key={k + v}><td>{k}</td><td>{v}</td></tr>)}</tbody></table></div>}
          </div>
          <div className="buybox">
            <Price v={p.price} />
            {hasMrp && <div className="amrp">M.R.P.: <s>{inr(p.mrp)}</s> <span className="aoff">({p.discount_pct}% off)</span></div>}
            {maxQty(p) > 0 ? (maxQty(p) <= 10 ? <div className="astock" style={{ fontSize: 17 }}>Only {maxQty(p)} left in stock</div> : <div className="aok" style={{ fontSize: 17 }}>In stock</div>) : <div className="astock" style={{ fontSize: 17 }}>Currently unavailable</div>}
            <AStepper p={p} qty={qty} onQty={onQty} />
            {maxQty(p) > 0 && <button className="abtn buy" onClick={() => { if (qty <= 0) onQty(p.min_order_qty); onBuy(); }}>Buy now</button>}
            <div className="small muted">Pay on khata{' '}credit or cash on delivery at checkout. Prices are agreed between you and your distributor.</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function CartDrawer({ lines, subtotal, total, storeId, acceptsCod, setQty, onClose, onPlaced, say }: {
  lines: { p: Product; qty: number }[]; subtotal: number; total: number; storeId: number; acceptsCod: boolean;
  setQty: (p: Product, n: number) => void; onClose: () => void; onPlaced: (id: number) => void; say: (m: string) => void;
}) {
  const [cod, setCod] = useState(false);
  const [plain, setPlain] = useState(false);   // a shopkeeper without GST can ask for a plain bill
  const [busy, setBusy] = useState(false);
  const key = useRef(newKey());   // one key per checkout: a double click or retry returns the same order, never a second one
  async function place() {
    setBusy(true);
    try {
      const r = await api('/orders', { body: { distributor_id: storeId, payment_method: cod ? 'cod' : 'credit', bill_type: plain ? 'plain' : 'gst', items: lines.map((l) => ({ product_id: l.p.id, qty: l.qty })) }, idempotent: key.current });
      key.current = newKey(); onPlaced(r.order.id);
    } catch (e) { say(e instanceof ApiError ? e.message : 'Order not placed'); } finally { setBusy(false); }
  }
  return (
    <>
      <div className="ov" style={{ zIndex: 105, padding: 0 }} onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label="Your cart">
        <div style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#fff', borderBottom: '1px solid var(--border)' }}>
          <h3 style={{ margin: 0 }}>Your cart ({lines.length})</h3><button className="btn ghost sm" onClick={onClose}>Close</button>
        </div>
        <div style={{ flex: 1, overflow: 'auto', padding: 16, display: 'grid', gap: 10, alignContent: 'start' }}>
          {!lines.length && <div className="box" style={{ textAlign: 'center' }}>Your cart is empty.</div>}
          {lines.map(({ p, qty }) => (
            <div key={p.id} className="box" style={{ display: 'flex', gap: 12, padding: 10 }}>
              <div style={{ width: 64 }}><Img p={p} /></div>
              <div style={{ flex: 1, display: 'grid', gap: 4 }}>
                <div className="pname" style={{ minHeight: 0 }}>{p.display_name}</div>
                <div className="muted small">{qty} × {inr(unitFor(p, qty))}</div>
                <b>{inr(lineTotal(p, qty))}</b>
              </div>
              <div style={{ width: 104 }}><Stepper p={p} qty={qty} onQty={(n) => setQty(p, n)} /></div>
            </div>
          ))}
        </div>
        <div style={{ background: '#fff', borderTop: '1px solid var(--border)', padding: 16, display: 'grid', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className={`chip ${!cod ? 'on' : ''}`} onClick={() => setCod(false)}>Khata (credit)</button>
            {acceptsCod && <button className={`chip ${cod ? 'on' : ''}`} onClick={() => setCod(true)}>Cash on delivery</button>}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className={`chip ${!plain ? 'on' : ''}`} onClick={() => { setPlain(false); key.current = newKey(); }}>GST bill</button>
            <button className={`chip ${plain ? 'on' : ''}`} onClick={() => { setPlain(true); key.current = newKey(); }}>Plain bill (no GST)</button>
          </div>
          <div className="muted small" style={{ letterSpacing: .8, fontWeight: 800 }}>PRICE DETAILS</div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span className="muted">Price ({lines.length} items)</span><span>{inr(subtotal)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span className="muted">GST</span><span>Included in price</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 20, fontWeight: 800, borderTop: '1px dashed var(--border)', paddingTop: 8 }}><span>Total amount</span><span>{inr(total)}</span></div>
          <button className="btn gold block" disabled={!lines.length || busy} onClick={place}>{busy ? 'Placing order…' : 'Place order'}</button>
        </div>
      </aside>
    </>
  );
}
