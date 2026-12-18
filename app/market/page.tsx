'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Shell } from '@/components/Shell';
import { AdBanners, BasketFloat, Empty, Failed, Loading, OfferBanners, ProductCard, StoreCard, Ticker } from '@/components/market';
import { api } from '@/lib/api';
import { useDebounced, useGet, usePlace } from '@/lib/hooks';

const ICONS: [RegExp, string][] = [[/mobile|phone|tech|electr/i, '📱'], [/grocer|food|kirana|daily/i, '🧺'], [/home|clean|house/i, '🏠'], [/snack|fast|bakery|sweet/i, '🍔'], [/cloth|garment|fashion/i, '👕'], [/medic|pharma|health/i, '💊'], [/wood|ply|hardware|tool/i, '🔨'], [/beauty|cosmetic|personal/i, '✨'], [/beverage|drink/i, '🥤'], [/dairy|milk/i, '🥛'], [/station/i, '✏️']];
const icon = (n: string) => ICONS.find(([r]) => r.test(n))?.[1] ?? '🏷️';
const TINT = ['#FFF1E0', '#E6F4EA', '#E7F0FD', '#FDECEF', '#F1E8FD'];

function Home() {
  const place = usePlace();
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  const home = useGet<any>('/customer/home', place ?? undefined);
  const cat = useGet<any>('/customer/catalog', place ?? undefined);
  const found = useGet<any>(q ? '/customer/search' : null, { q, ...(place ?? {}) });
  const d = home.data;
  return (
    <div className="page">
      <input className="input" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search products and stores near you" aria-label="Search products and stores" />
      {q ? (found.error ? <Failed error={found.error} retry={found.reload} /> : !found.data ? <Loading /> : (<>
        {found.data.stores.length > 0 && <div className="stores">{found.data.stores.map((s: any) => <StoreCard key={s.id} s={s} />)}</div>}
        {found.data.products.length > 0 && <div className="pgrid">{found.data.products.map((p: any) => <ProductCard key={p.id} p={p} />)}</div>}
        {!found.data.stores.length && !found.data.products.length && <Empty text="Nothing found. Try another word." />}
      </>)) : home.error ? <Failed error={home.error} retry={home.reload} /> : !d ? <Loading /> : (<>
        <AdBanners position="home" />
        <OfferBanners offers={d.banners} />
        {!!cat.data?.categories.length && (<>
          <div className="row-between"><h2>Shop by category</h2><Link href="/market/category" className="small"><b>View all ›</b></Link></div>
          <div className="cats">
            {cat.data.categories.slice(0, 12).map((c: any, i: number) => (
              <Link key={c.name} href={`/market/category?name=${encodeURIComponent(c.name)}`} className="cat"><i style={{ background: TINT[i % TINT.length] }}>{icon(c.name)}</i>{c.name}</Link>
            ))}
          </div>
        </>)}
        {d.pinned_store && <><h2>Your store</h2><div className="stores"><StoreCard s={d.pinned_store} pinned /></div>{d.pinned_store.notice && <Ticker text={d.pinned_store.notice} />}</>}
        {cat.data?.rails.filter((r: any) => r.products.length).map((r: any) => (
          <section key={r.category}>
            <div className="row-between"><h2>{r.category}</h2><Link href={`/market/category?name=${encodeURIComponent(r.category)}`} className="small"><b>See all ›</b></Link></div>
            <div className="prail">{r.products.map((p: any) => <ProductCard key={p.id} p={p} />)}</div>
          </section>
        ))}
        <h2>Nearby stores</h2>
        {!d.nearby_stores.length && !d.pinned_store ? <Empty text="No stores near you yet. Open the link or QR code your shop gave you." /> : <div className="stores">{d.nearby_stores.map((s: any) => <StoreCard key={s.id} s={s} />)}</div>}
        {!place && <div className="muted small">Allow location in your browser to see the stores closest to you.</div>}
      </>)}
      <BasketFloat />
    </div>
  );
}

export default function Market() {
  // a store's link sends someone who already has an account here as ?join=CODE
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('join');
    if (code) api<any>('/customer/scan', { body: { code } }).then((r) => { if (r?.store) window.location.replace(`/market/store?id=${r.store.id}`); }).catch(() => {});
  }, []);
  return <Shell roles={['customer']}><Home /></Shell>;
}
