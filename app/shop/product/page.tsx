'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Header } from '@/components/Header';
import { maxQty, ProductBody, Product } from '@/components/ShopBits';
import { SiteFooter } from '@/components/SiteFooter';
import { api, getSession } from '@/lib/api';
import { asShopProduct } from '@/lib/pricing';

/** One product on its own page (wholesale shop). Same prices and cart as the shop list; a signed-out visitor sees list prices and is asked to sign in to order. */
function ProductPage() {
  const router = useRouter();
  const sp = useSearchParams();
  const id = Number(sp.get('id'));
  const [p, setP] = useState<Product | null>(null);
  const [error, setError] = useState('');
  const [qty, setQty] = useState(0);
  const [cartLines, setCartLines] = useState(0);
  const [mode, setMode] = useState<'wait' | 'retailer' | 'public'>('wait');
  const [role, setRole] = useState<string | null>(null);
  const store = Number(sp.get('store')) || Number(typeof window !== 'undefined' ? localStorage.getItem('aayme.store') : 0) || 0;

  useEffect(() => { const s = getSession(); if (s?.role === 'customer') { router.replace('/market'); return; } setRole(s?.role ?? null); setMode(s?.role === 'retailer' && store ? 'retailer' : 'public'); }, [router, store]);

  useEffect(() => {
    if (mode === 'wait') return;
    if (!id) { setError('This product link is not valid.'); return; }
    const req = mode === 'retailer' ? api(`/retailer/stores/${store}/products`, { query: { id } }) : api('/public/products', { query: { id }, auth: false });
    req.then((r: any) => {
      const found = r.products?.[0];
      if (!found) { setError('This product is not available any more.'); return; }
      const prod = asShopProduct(found); setP(prod); document.title = `${prod.display_name} · AAYME`;
      if (mode === 'retailer') { try { const c = JSON.parse(localStorage.getItem(`aayme.cart.${store}`) ?? '{}'); setQty(c[prod.id] ?? 0); setCartLines(Object.keys(c).length); } catch { /* empty cart */ } }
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
        <div style={{ margin: '14px 0 0' }}><Link href="/shop" className="small" style={{ color: '#007185' }}>← Back to shop</Link></div>
        {error ? <div className="box err" style={{ marginTop: 16 }} role="alert">{error}{mode === 'public' && <> <Link href="/login"><u>Sign in</u></Link></>}</div>
          : !p ? <div className="box muted" style={{ marginTop: 16 }}>Loading…</div>
          : <ProductBody p={p} qty={qty} onQty={onQty} onBuy={onBuy} />}
      </main>
      <SiteFooter />
    </>
  );
}
export default function Page() { return <Suspense fallback={null}><ProductPage /></Suspense>; }
