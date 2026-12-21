'use client';
import Link from 'next/link';
import { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Storefront, signInHref } from '@/components/Storefront';
import { BasketFloat, Failed, Loading, Picture, Qty } from '@/components/market';
import { api, browsePath, inr } from '@/lib/api';
import { cartQty, setCartQty, useCart } from '@/lib/cart';
import { useGet } from '@/lib/hooks';

/** One product of a store on its own page: photo, price, details and add to basket. */
function Product({ store, id }: { store: number; id: number }) {
  const router = useRouter();
  const base = browsePath();
  const res = useGet<any>(`${base}/stores/${store}/products`, { id });
  const view = useGet<any>(`${base}/stores/${store}`);
  const cart = useCart();
  const p = res.data?.products?.[0];
  const s = view.data?.store;
  useEffect(() => { if (p) document.title = `${p.name} · ${s?.name ?? 'AAYME'}`; }, [p, s]);
  if (res.error) return <div className="page"><Failed error={res.error} retry={res.reload} /></div>;
  if (!res.data || !view.data && !view.error) return <div className="page"><Loading /></div>;
  if (!p) return <div className="page"><div className="box">This product is not available any more. <Link href={`/market/store?id=${store}`}><u>See the store</u></Link></div></div>;
  const at = { id: store, name: s?.name ?? 'Store' };
  const qty = cartQty(cart, store, p.id);
  const hasMrp = Number(p.mrp) > Number(p.price);
  const stock = p.kind === 'service' ? null : p.in_stock ? (p.stock_qty <= 5 ? `Only ${p.stock_qty} left` : 'In stock') : null;
  return (
    <div className="page">
      <div className="small" style={{ marginBottom: 10 }}><Link href={`/market/store?id=${store}`} style={{ color: '#007185' }}>← {at.name}</Link>{p.category ? <span className="muted"> · {p.category}</span> : null}</div>
      <div className="pdpage dgrid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.2fr)' }}>
        <div><Picture src={p.image_url} alt={p.name} /></div>
        <div style={{ display: 'grid', gap: 10, alignContent: 'start' }}>
          {p.brand && <div className="muted small">{p.brand}</div>}
          <h1 style={{ margin: 0, fontSize: 26, lineHeight: 1.25 }}>{p.name}</h1>
          <div style={{ display: 'flex', gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
            {p.discount_pct > 0 && <span style={{ color: '#cc0c39', fontSize: 22 }}>-{p.discount_pct}%</span>}
            <span className="price" style={{ fontSize: 28 }}>{inr(p.price)}</span>
            {hasMrp && <span className="mrp">M.R.P. {inr(p.mrp)}</span>}
          </div>
          <div className="muted small">per {p.unit} · inclusive of taxes · sold by {at.name}</div>
          {stock && <div className={p.stock_qty <= 5 ? 'low' : 'aok'}>{stock}</div>}
          <div style={{ maxWidth: 220 }}>
            {p.in_stock ? <Qty qty={qty} label={p.name} onChange={(n) => setCartQty(at, p, n)} /> : <span className="tag bad">Out of stock</span>}
          </div>
          {p.in_stock && <div className="acts">
            <button className="btn" onClick={() => { if (qty <= 0) setCartQty(at, p, 1); router.push('/market/basket'); }}>Buy now</button>
            <Link className="btn ghost" href="/market/basket">View basket</Link>
          </div>}
          {p.description && <><b>About this item</b><div className="muted" style={{ whiteSpace: 'pre-line' }}>{p.description}</div></>}
          <div className="box" style={{ padding: 0, overflow: 'hidden' }}>
            <b style={{ display: 'block', padding: '12px 10px 6px' }}>Product details</b>
            <table className="spec"><tbody>
              {([['Brand', p.brand], ['Category', [p.category, p.sub_category].filter(Boolean).join(' › ')], ['Unit', p.unit], ['Barcode', p.barcode]] as [string, string][]).filter(([, v]) => v).map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}
            </tbody></table>
          </div>
          {!!(s && !s.open_now) && <div className="muted small">This store is closed right now. You can still place an order; it will be handled when the store opens.</div>}
        </div>
      </div>
      <BasketFloat />
    </div>
  );
}

function Inner() {
  const sp = useSearchParams();
  const store = Number(sp.get('store')); const id = Number(sp.get('id'));
  if (!store || !id) return <div className="page"><div className="box">This product link is not valid. <Link href="/market"><u>Find stores</u></Link></div></div>;
  return <Product store={store} id={id} />;
}
export default function Page() { return <Storefront><Suspense fallback={null}><Inner /></Suspense></Storefront>; }
