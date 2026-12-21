'use client';
import { useState } from 'react';
import { inr, mediaUrl } from '@/lib/api';

export type Product = any;
export const maxQty = (p: Product) => p.available_qty ?? p.stock_qty ?? 0;

export function Img({ p, src }: { p: Product; src?: string | null }) {
  const [bad, setBad] = useState(false);
  const u = mediaUrl(src ?? p.image_url);
  return <div className="img">{u && !bad ? <img src={u} alt={p.display_name} loading="lazy" onError={() => setBad(true)} /> : <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-5-5L5 21" /></svg>}</div>;
}

export function Price({ v, big = true }: { v: string | number; big?: boolean }) {
  const [w, d] = Number(v).toFixed(2).split('.');
  return <span className="ap"><span className="sy">₹</span><span className="wh" style={big ? undefined : { fontSize: 20 }}>{Number(w).toLocaleString('en-IN')}</span><span className="dc">{d}</span></span>;
}

export function AStepper({ p, qty, onQty }: { p: Product; qty: number; onQty: (n: number) => void }) {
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

/** A product's full details: photos, price, quantity breaks, about, specifications and the buy box. Used by the product page. */
export function ProductBody({ p, qty, onQty, onBuy }: { p: Product; qty: number; onQty: (n: number) => void; onBuy: () => void }) {
  const imgs: { id: number; url: string }[] = p.images?.length ? p.images : [{ id: 0, url: '' }];
  const [i, setI] = useState(0);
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
    <div className="pdpage">
        <div className="dgrid">
          <div className="gal">
            {imgs.length > 1 && <div className="dthumbs">{imgs.map((im, n) => <button key={im.id} className={n === i ? 'on' : ''} onMouseEnter={() => setI(n)} onClick={() => setI(n)} aria-label={`Photo ${n + 1}`}><img src={mediaUrl(im.url)!} alt="" /></button>)}</div>}
            <div className="main"><Img p={p} src={imgs[i]?.url} /></div>
          </div>
          <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
            <h1 style={{ margin: 0, fontSize: 24, lineHeight: 1.3, fontWeight: 500 }}>{p.display_name}</h1>
            {p.brand && <div className="small" style={{ color: '#007185' }}>Brand: {p.brand}</div>}
            <hr style={{ border: 0, borderTop: '1px solid #e7e7e7', width: '100%' }} />
            <div style={{ display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
              {p.discount_pct > 0 && <span style={{ color: '#cc0c39', fontSize: 24 }}>-{p.discount_pct}%</span>}
              <Price v={p.price} />
            </div>
            {hasMrp && <div className="amrp">M.R.P.: <s>{inr(p.mrp)}</s></div>}
            <div className="amrp">Inclusive of all taxes (GST {p.gst_rate_bps / 100}%) · per {p.unit} · Minimum order {p.min_order_qty}</div>
            {p.price_note && <div className="small" style={{ color: 'var(--green)' }}>{p.price_note}</div>}
            {p.distributor_name && <div className="small">Sold by <b>{p.distributor_name}</b>{p.distributor_city ? `, ${p.distributor_city}` : ''}</div>}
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
  );
}

/** A scrolling row of other products ("More from this seller"): photo, name and price, each a link. */
export function Rail({ title, items }: { title: string; items: { key: string | number; href: string; name: string; price: string | number; mrp?: string | number | null; image?: string | null }[] }) {
  if (!items.length) return null;
  return (
    <section className="railbox" aria-label={title}>
      <h2 style={{ margin: '0 0 10px', fontSize: 20 }}>{title}</h2>
      <div className="rail">
        {items.map((it) => (
          <a key={it.key} href={it.href} className="railcard">
            <div className="img">{it.image ? <img src={mediaUrl(it.image)!} alt={it.name} loading="lazy" /> : <span aria-hidden="true" style={{ fontSize: 30 }}>📦</span>}</div>
            <div className="pname">{it.name}</div>
            <div><b>{inr(it.price)}</b> {Number(it.mrp) > Number(it.price) && <s className="muted small">{inr(it.mrp!)}</s>}</div>
          </a>
        ))}
      </div>
    </section>
  );
}
