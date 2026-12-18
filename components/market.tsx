'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api, inr, mediaUrl } from '@/lib/api';
import { useGet } from '@/lib/hooks';
import { cartCount, cartQty, cartTotal, setCartQty, useCart } from '@/lib/cart';

export function Picture({ src, alt }: { src?: string | null; alt: string }) {
  const [bad, setBad] = useState(false);
  const u = mediaUrl(src);
  return <div className="img">{u && !bad ? <img src={u} alt={alt} loading="lazy" onError={() => setBad(true)} /> : <span aria-hidden="true" style={{ fontSize: 34 }}>📦</span>}</div>;
}

export function Qty({ qty, onChange, label }: { qty: number; onChange: (n: number) => void; label: string }) {
  if (qty <= 0) return <button className="addbtn" onClick={() => onChange(1)} aria-label={`Add ${label}`}>ADD</button>;
  return (
    <div className="stepper">
      <button aria-label={`One less ${label}`} onClick={() => onChange(qty - 1)}>−</button>
      <span aria-live="polite">{qty}</span>
      <button aria-label={`One more ${label}`} onClick={() => onChange(qty + 1)}>+</button>
    </div>
  );
}

export function ProductCard({ p, store }: { p: any; store?: { id: number; name: string } }) {
  const cart = useCart();
  const at = store ?? { id: p.store_id, name: p.store_name ?? 'Store' };
  const qty = cartQty(cart, at.id, p.id);
  return (
    <div className="card">
      {p.discount_pct > 0 && <span className="ribbon">{p.discount_pct}% OFF</span>}
      <Link href={`/market/store?id=${at.id}`}><Picture src={p.image_url} alt={p.name} /></Link>
      {p.brand && <div className="muted small">{p.brand}</div>}
      <div className="pname">{p.name}</div>
      <div><span className="price">{inr(p.price)}</span> {Number(p.mrp) > Number(p.price) && <span className="mrp">{inr(p.mrp)}</span>}</div>
      <div className="muted small">per {p.unit}{p.store_name ? ` · ${p.store_name}` : ''}</div>
      {p.in_stock && p.kind !== 'service' && p.stock_qty <= 5 && <div className="low">Only {p.stock_qty} left</div>}
      <div style={{ marginTop: 'auto' }}>{p.in_stock ? <Qty qty={qty} label={p.name} onChange={(n) => setCartQty(at, p, n)} /> : <span className="tag bad">Out of stock</span>}</div>
    </div>
  );
}

export function StoreCard({ s, pinned }: { s: any; pinned?: boolean }) {
  return (
    <Link href={`/market/store?id=${s.id}`} className="card">
      <div className="line">
        <div className="thumb"><Picture src={s.photo_url} alt={s.name} /></div>
        <div style={{ flex: 1, minWidth: 0, display: 'grid', gap: 3 }}>
          <b>{pinned ? '📌 ' : ''}{s.name}</b>
          <span className="muted small">{[s.address, s.distance_km != null ? `${s.distance_km} km` : ''].filter(Boolean).join(' · ')}</span>
          <span><span className={`tag ${s.open_now ? 'ok' : 'bad'}`}>{s.open_now ? 'Open' : 'Closed'}</span> {s.delivery_enabled && <span className="tag">Delivery {Number(s.delivery_fee) ? inr(s.delivery_fee) : 'free'}</span>}</span>
        </div>
      </div>
    </Link>
  );
}

export const Ticker = ({ text }: { text: string }) => <div className="ticker" role="status"><span>📢 {text}</span></div>;

/** The company's and paid advertisement banners for one place. Nothing is shown when there are none. */
export function AdBanners({ position }: { position: 'home' | 'category' | 'store' }) {
  const { data } = useGet<any>('/ads/live', { position });
  if (!data?.banners.length) return null;
  const click = (id: number) => { api(`/ads/${id}/click`, { method: 'POST', body: {} }).catch(() => {}); };
  return (
    <div className="banners">
      {data.banners.map((b: any) => {
        const img = <img src={mediaUrl(b.image_url)!} alt={b.title} />;
        return b.retailer_id
          ? <Link key={b.id} href={`/market/store?id=${b.retailer_id}`} className="banner" onClick={() => click(b.id)}>{img}</Link>
          : <button key={b.id} className="banner" onClick={() => click(b.id)}>{img}</button>;
      })}
    </div>
  );
}

const BG = ['#7A1F2B', '#0B3D6B', '#1E5B3A'];
export function OfferBanners({ offers }: { offers: any[] }) {
  if (!offers.length) return null;
  return (
    <div className="banners">
      {offers.map((o, i) => (
        <Link key={o.id} href={`/market/store?id=${o.retailer_id}`} className={`banner ${o.image_url ? '' : 'plain'}`} style={o.image_url ? undefined : { background: BG[i % BG.length] }}>
          {o.image_url && <img src={mediaUrl(o.image_url)!} alt={o.title} />}
          <span className="txt"><span className="small" style={{ opacity: .75, fontWeight: 700 }}>{o.store_name}</span><b style={{ fontSize: 18 }}>{o.title}</b>{o.description && <span className="small">{o.description}</span>}</span>
        </Link>
      ))}
    </div>
  );
}

export function BasketFloat() {
  const cart = useCart();
  const n = cartCount(cart);
  if (!n) return null;
  return <Link href="/market/basket" className="floatbar"><span>🛒 {n} {n === 1 ? 'item' : 'items'} · {inr(cartTotal(cart))} · {cart.store_name}</span><span>View basket ›</span></Link>;
}

export const Loading = () => <div className="skel" style={{ height: 160 }} aria-label="Loading" />;
export const Failed = ({ error, retry }: { error: { message: string }; retry?: () => void }) => <div className="box" role="alert"><div className="err">{error.message}</div>{retry && <button className="btn ghost sm" style={{ marginTop: 8 }} onClick={retry}>Try again</button>}</div>;
export const Empty = ({ text }: { text: string }) => <div className="box muted" style={{ textAlign: 'center', padding: 32 }}>{text}</div>;
export const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
