'use client';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Header } from '@/components/Header';
import { maxQty, ProductBody, Product, Rail } from '@/components/ShopBits';
import { SiteFooter } from '@/components/SiteFooter';
import { api, getSession } from '@/lib/api';
import { asShopProduct } from '@/lib/pricing';
import { shopProductPath } from '@/lib/slug';

/**
 * One wholesale product on its own page, at /product/<name>/<id> (the old /shop/product?id= address still works and is rewritten to this).
 * Same prices and cart as the shop list; a signed-out visitor sees list prices and is asked to sign in to order.
 */
export function ShopProductPage() {
  const router = useRouter();
  const sp = useSearchParams();
  const params = useParams<{ id?: string }>();
  const id = Number(params?.id ?? sp.get('id'));
  const [p, setP] = useState<Product | null>(null);
  const [similar, setSimilar] = useState<Product[]>([]);
  const [error, setError] = useState('');
  const [qty, setQty] = useState(0);
  const [cartLines, setCartLines] = useState(0);
  const [mode, setMode] = useState<'wait' | 'retailer' | 'public'>('wait');
  const [role, setRole] = useState<string | null>(null);
  const [store, setStore] = useState(0);

  useEffect(() => {
    const s = getSession();
    if (s?.role === 'customer') { router.replace('/market'); return; }
    const st = Number(sp.get('store')) || Number(localStorage.getItem('aayme.store')) || 0;
    setRole(s?.role ?? null);
    if (s?.role !== 'retailer') { setMode('public'); return; }
    if (st) { setStore(st); setMode('retailer'); return; }
    // a retailer opening a shared link with no distributor chosen yet: the public listing tells whose product it is
    api('/public/products', { query: { id: Number(params?.id ?? sp.get('id')) }, auth: false })
      .then((r: any) => { const d = Number(r.products?.[0]?.distributor_id); if (d) { setStore(d); localStorage.setItem('aayme.store', String(d)); setMode('retailer'); } else setMode('public'); })
      .catch(() => setMode('public'));
  }, [router, sp, params?.id]);

  useEffect(() => {
    if (mode === 'wait') return;
    if (!id) { setError('This product link is not valid.'); return; }
    const list = (query: Record<string, string | number>) => (mode === 'retailer' ? api(`/retailer/stores/${store}/products`, { query }) : api('/public/products', { query, auth: false }));
    list({ id }).then((r: any) => {
      const found = r.products?.[0];
      if (!found) {
        // the link may be another distributor's product than the one saved in this browser: follow it to its own distributor
        if (mode === 'retailer') {
          api('/public/products', { query: { id }, auth: false }).then((r: any) => {
            const d = Number(r.products?.[0]?.distributor_id);
            if (d && d !== store) { localStorage.setItem('aayme.store', String(d)); setStore(d); } else setError('This product is not available any more.');
          }).catch(() => setError('This product is not available any more.'));
        } else setError('This product is not available any more.');
        return;
      }
      const prod = asShopProduct(found); setP(prod); document.title = `${prod.display_name} · AAYME`;
      const want = shopProductPath(prod);
      if (window.location.pathname !== want) window.history.replaceState(null, '', want);   // one clean address per product
      if (mode === 'retailer') { try { const c = JSON.parse(localStorage.getItem(`aayme.cart.${store}`) ?? '{}'); setQty(c[prod.id] ?? 0); setCartLines(Object.keys(c).length); } catch { /* empty cart */ } }
      if (prod.category) list({ category: prod.category, limit: 16 }).then((s: any) => setSimilar((s.products ?? []).filter((x: any) => x.id !== prod.id).slice(0, 14).map(asShopProduct))).catch(() => undefined);
    }).catch((e) => setError(mode === 'public' ? 'This product is shown to signed-in retailers. Please sign in to see it.' : e.message));
  }, [mode, id, store]);

  // the cart lives in this browser, per distributor, exactly as the shop list keeps it
  const save = (prod: Product, n: number) => {
    const key = `aayme.cart.${store}`; const kk = `aayme.known.${store}`;
    let c: Record<string, number> = {}; let known: Record<string, Product> = {};
    try { c = JSON.parse(localStorage.getItem(key) ?? '{}'); known = JSON.parse(localStorage.getItem(kk) ?? '{}'); } catch { /* start empty */ }
    const v = Math.max(0, Math.min(n, maxQty(prod)));
    if (v <= 0) delete c[prod.id]; else { c[prod.id] = v; known[prod.id] = prod; }
    localStorage.setItem(key, JSON.stringify(c)); localStorage.setItem(kk, JSON.stringify(known));
    setQty(v); setCartLines(Object.keys(c).length);
  };
  const onQty = (n: number) => { if (!p) return; if (mode !== 'retailer') { router.push('/login'); return; } save(p, n); };
  const onBuy = () => { if (!p) return; if (mode !== 'retailer') { router.push('/login'); return; } if (qty <= 0) save(p, p.min_order_qty); router.push('/shop?cart=1'); };

  return (
    <>
      <Header active="shop" cartCount={cartLines} onCart={mode === 'retailer' ? () => router.push('/shop?cart=1') : undefined} publicRole={mode === 'public' ? (role ?? '') : undefined} />
      <main className="container" style={{ paddingBottom: 48 }}>
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href="/shop">Shop</Link>{p?.category && <><span aria-hidden="true">›</span><span>{p.category}</span></>}{p && <><span aria-hidden="true">›</span><span style={{ color: 'var(--text)' }}>{p.display_name}</span></>}
        </nav>
        {error ? <div className="box err" style={{ marginTop: 16 }} role="alert">{error}{mode === 'public' && <> <Link href="/login"><u>Sign in</u></Link></>}</div>
          : !p ? <div className="box muted" style={{ marginTop: 16 }}>Loading…</div>
          : <>
            <ProductBody p={p} qty={qty} onQty={onQty} onBuy={onBuy} />
            <Rail title={`More in ${p.category ?? 'this shop'}`} items={similar.map((x) => ({ key: x.id, href: shopProductPath(x), name: x.display_name, price: x.price, mrp: x.mrp, image: x.image_url }))} />
          </>}
      </main>
      <SiteFooter />
    </>
  );
}
