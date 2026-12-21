'use client';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { Storefront } from '@/components/Storefront';
import { BasketFloat, Failed, Loading, Picture, Qty } from '@/components/market';
import { Rail } from '@/components/ShopBits';
import { browsePath, inr } from '@/lib/api';
import { cartQty, setCartQty, useCart } from '@/lib/cart';
import { useGet } from '@/lib/hooks';
import { itemPath } from '@/lib/slug';

function Item({ store, id }: { store: number; id: number }) {
  const router = useRouter();
  const base = browsePath();
  const res = useGet<any>(`${base}/stores/${store}/products`, { id });
  const view = useGet<any>(`${base}/stores/${store}`);
  const p = res.data?.products?.[0];
  const more = useGet<any>(p?.category ? `${base}/stores/${store}/products` : null, { category: p?.category, limit: 16 });
  const cart = useCart();
  const s = view.data?.store;
  useEffect(() => {
    if (!p) return;
    document.title = `${p.name} · ${s?.name ?? 'AAYME'}`;
    const want = itemPath(store, p);
    if (window.location.pathname !== want) window.history.replaceState(null, '', want);   // one clean address per product
  }, [p, s, store]);
  if (res.error) return <div className="page"><Failed error={res.error} retry={res.reload} /></div>;
  if (!res.data || (!view.data && !view.error)) return <div className="page"><Loading /></div>;
  if (!p) return <div className="page"><div className="box">This product is not available any more. <Link href={`/market/store?id=${store}`}><u>See the store</u></Link></div></div>;
  const at = { id: store, name: s?.name ?? 'Store' };
  const qty = cartQty(cart, store, p.id);
  const hasMrp = Number(p.mrp) > Number(p.price);
  const left = p.kind === 'service' ? null : p.in_stock ? (p.stock_qty <= 5 ? `Only ${p.stock_qty} left` : 'In stock') : null;
  const save = hasMrp ? Number(p.mrp) - Number(p.price) : 0;
  return (
    <div className="page" style={{ paddingTop: 0 }}>
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link><span aria-hidden="true">›</span><Link href={`/market/store?id=${store}`}>{at.name}</Link>
        {p.category && <><span aria-hidden="true">›</span><span>{p.category}</span></>}<span aria-hidden="true">›</span><span style={{ color: 'var(--text)' }}>{p.name}</span>
      </nav>
      <div className="pdpage dgrid" style={{ gridTemplateColumns: 'minmax(0,5fr) minmax(0,7fr)' }}>
        <div>
          <div className="gal" style={{ display: 'block' }}><Picture src={p.image_url} alt={p.name} /></div>
          {p.in_stock ? (
            <div className="fkbar">
              <button className="btn" onClick={() => { setCartQty(at, p, Math.max(qty, 1)); }}>{qty > 0 ? 'ADDED ✓' : 'ADD TO BASKET'}</button>
              <button className="btn dark" onClick={() => { if (qty <= 0) setCartQty(at, p, 1); router.push('/market/basket'); }}>BUY NOW</button>
            </div>
          ) : <div className="box" style={{ textAlign: 'center', marginTop: 12 }}><span className="tag bad">Out of stock</span></div>}
        </div>
        <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
          <div>
            {p.brand && <div className="muted small">{p.brand}</div>}
            <h1 style={{ margin: '2px 0 0', fontSize: 22, lineHeight: 1.3, fontWeight: 500 }}>{p.name}</h1>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'baseline', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 30, fontWeight: 600 }}>{inr(p.price)}</span>
            {hasMrp && <s className="muted" style={{ fontSize: 17 }}>{inr(p.mrp)}</s>}
            {p.discount_pct > 0 && <span style={{ color: 'var(--green)', fontWeight: 700, fontSize: 17 }}>{p.discount_pct}% off</span>}
          </div>
          <div className="muted small">per {p.unit} · inclusive of all taxes</div>
          {left && <div className={p.stock_qty <= 5 ? 'low' : 'aok'}>{left}</div>}
          {p.in_stock && qty > 0 && <div style={{ maxWidth: 200 }}><Qty qty={qty} label={p.name} onChange={(n) => setCartQty(at, p, n)} /></div>}
          <div className="offerbox">
            <b>Available offers</b>
            {save > 0 && <span>🏷️ You save {inr(save)} on this item ({p.discount_pct}% off the M.R.P.)</span>}
            <span>💵 Cash on delivery{s?.accepts_upi ? ' or UPI' : ''} from {at.name}</span>
            {s?.delivery_enabled ? <span>🚚 Delivery {Number(s.delivery_fee) ? inr(s.delivery_fee) : 'free'}{s.free_delivery_above ? `, free above ${inr(s.free_delivery_above)}` : ''}</span> : null}
          </div>
          <div className="soldby">
            <span>Sold by <b>{at.name}</b>{s && <span className={`tag ${s.open_now ? 'ok' : 'bad'}`} style={{ marginLeft: 8 }}>{s.open_now ? 'Open now' : 'Closed'}</span>}</span>
            <Link href={`/market/store?id=${store}`} className="btn ghost sm">Visit store</Link>
          </div>
          {p.description && <div className="box"><b>Description</b><div className="muted" style={{ whiteSpace: 'pre-line', marginTop: 6 }}>{p.description}</div></div>}
          <div className="box" style={{ padding: 0, overflow: 'hidden' }}>
            <b style={{ display: 'block', padding: '12px 10px 6px' }}>Specifications</b>
            <table className="spec"><tbody>
              {([['Brand', p.brand], ['Category', [p.category, p.sub_category].filter(Boolean).join(' › ')], ['Sold in', p.unit], ['Barcode', p.barcode]] as [string, string][]).filter(([, v]) => v).map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}
            </tbody></table>
          </div>
        </div>
      </div>
      <Rail title={`More from ${at.name}`} items={(more.data?.products ?? []).filter((x: any) => x.id !== p.id).slice(0, 14).map((x: any) => ({ key: x.id, href: itemPath(store, x), name: x.name, price: x.price, mrp: x.mrp, image: x.image_url }))} />
      <BasketFloat />
    </div>
  );
}

/** A store's product for customers, at /item/<name>/<store id>/<product id> (the old /market/product?store=&id= address still works and is rewritten to this). */
export function ItemPage() {
  const sp = useSearchParams();
  const params = useParams<{ store?: string; id?: string }>();
  const store = Number(params?.store ?? sp.get('store')); const id = Number(params?.id ?? sp.get('id'));
  if (!store || !id) return <div className="page"><div className="box">This product link is not valid. <Link href="/market"><u>Find stores</u></Link></div></div>;
  return <Item store={store} id={id} />;
}
export const ItemFrame = Storefront;
