'use client';
import Link from 'next/link';
import { Suspense, useEffect, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { Storefront } from '@/components/Storefront';
import { BasketFloat, Empty, Failed, HeroSlider, Loading, ProductCard, Slide, StoreCard, Ticker, useAds } from '@/components/market';
import { api, browsePath, getSession, PLAY_URL } from '@/lib/api';
import { useGet } from '@/lib/hooks';
import { placeQuery, usePlace } from '@/lib/place';

const ICONS: [RegExp, string][] = [[/mobile|phone|tech|electr/i, '📱'], [/grocer|food|kirana|daily/i, '🧺'], [/home|clean|house/i, '🏠'], [/snack|fast|bakery|sweet/i, '🍔'], [/cloth|garment|fashion/i, '👕'], [/medic|pharma|health/i, '💊'], [/wood|ply|hardware|tool/i, '🔨'], [/beauty|cosmetic|personal/i, '✨'], [/beverage|drink|tea|coffee/i, '🥤'], [/dairy|milk/i, '🥛'], [/station/i, '✏️']];
const icon = (n: string) => ICONS.find(([r]) => r.test(n))?.[1] ?? '🏷️';
const TINT = ['#FFF1E0', '#E6F4EA', '#E7F0FD', '#FDECEF', '#F1E8FD'];
const BG = ['linear-gradient(120deg,#7A1F2B,#b3303f)', 'linear-gradient(120deg,#0B3D6B,#1670b8)', 'linear-gradient(120deg,#1E5B3A,#2c8a57)'];

const TRUST: [string, string, string][] = [['🏪', 'Local stores', 'Shop from local stores near you'], ['💵', 'Pay your way', 'Cash on delivery, or UPI where the store takes it'], ['🚚', 'Track your order', 'From placed to delivered, in your account'], ['🔁', 'Store offers', 'Deals and notices from your own stores']];

function Home() {
  const place = usePlace();
  const pq = useMemo(() => placeQuery(place), [place]);
  const base = browsePath();
  const q = (useSearchParams().get('q') ?? '').trim();
  const home = useGet<any>(`${base}/home`, pq);
  const cat = useGet<any>(`${base}/catalog`, pq);
  const found = useGet<any>(q ? `${base}/search` : null, { q, ...pq });
  const ads = useAds('home');
  const d = home.data;

  const slides: Slide[] = useMemo(() => {
    const out: Slide[] = ads.map((b: any) => ({ key: `a${b.id}`, href: b.retailer_id ? `/market/store?id=${b.retailer_id}` : undefined, image: b.image_url, title: b.title }));
    (d?.banners ?? []).forEach((o: any, i: number) => out.push({ key: `o${o.id}`, href: `/market/store?id=${o.retailer_id}`, image: o.image_url, title: o.title, sub: o.description, tag: o.store_name, bg: BG[i % BG.length] }));
    if (!out.length) out.push({ key: 'welcome', href: '/market/category', title: 'Shop from stores near you', sub: 'Groceries, daily needs and more. Order online and get it delivered.', tag: 'Welcome to AAYME', bg: BG[1] });
    return out;
  }, [ads, d]);

  const deals = useMemo(() => {
    const all: any[] = (cat.data?.rails ?? []).flatMap((r: any) => r.products).filter((p: any) => p.discount_pct > 0 && p.in_stock);
    return all.sort((a, b) => b.discount_pct - a.discount_pct).slice(0, 12);
  }, [cat.data]);

  if (q) return (
    <div className="page">
      <h1>Results for “{q}”</h1>
      {found.error ? <Failed error={found.error} retry={found.reload} /> : !found.data ? <Loading /> : (<>
        {found.data.stores.length > 0 && <><h2>Stores</h2><div className="stores">{found.data.stores.map((s: any) => <StoreCard key={s.id} s={s} />)}</div></>}
        {found.data.products.length > 0 && <><h2>Products</h2><div className="pgrid">{found.data.products.map((p: any) => <ProductCard key={p.id} p={p} />)}</div></>}
        {!found.data.stores.length && !found.data.products.length && <Empty text="Nothing found. Try another word, or choose another pincode." />}
      </>)}
      <BasketFloat />
    </div>
  );

  return (
    <div className="page">
      <HeroSlider slides={slides} />
      <ul className="sf-trust">{TRUST.map(([ic, t, s]) => <li key={t}><span aria-hidden="true">{ic}</span><div><b>{t}</b><small>{s}</small></div></li>)}</ul>
      {home.error ? <Failed error={home.error} retry={home.reload} /> : !d ? <Loading /> : (<>
        {!!cat.data?.categories.length && (<>
          <div className="row-between"><h2>Shop by category</h2><Link href="/market/category" className="small"><b>View all ›</b></Link></div>
          <div className="cats">
            {cat.data.categories.slice(0, 12).map((c: any, i: number) => (
              <Link key={c.name} href={`/market/category?name=${encodeURIComponent(c.name)}`} className="cat"><i style={{ background: TINT[i % TINT.length] }}>{icon(c.name)}</i>{c.name}</Link>
            ))}
          </div>
        </>)}
        {d.pinned_store && <><h2>Your store</h2><div className="stores"><StoreCard s={d.pinned_store} pinned /></div>{d.pinned_store.notice && <Ticker text={d.pinned_store.notice} />}</>}
        {!!deals.length && (
          <section>
            <div className="row-between"><h2>🔥 Deals for you</h2></div>
            <div className="prail">{deals.map((p: any) => <ProductCard key={p.id} p={p} />)}</div>
          </section>
        )}
        {cat.data?.rails.filter((r: any) => r.products.length).map((r: any) => (
          <section key={r.category}>
            <div className="row-between"><h2>{r.category}</h2><Link href={`/market/category?name=${encodeURIComponent(r.category)}`} className="small"><b>See all ›</b></Link></div>
            <div className="prail">{r.products.map((p: any) => <ProductCard key={p.id} p={p} />)}</div>
          </section>
        ))}
        <h2 id="stores">Stores near you</h2>
        {!d.nearby_stores.length && !d.pinned_store ? <Empty text="No stores found here yet. Try another pincode." /> : <div className="stores">{d.nearby_stores.map((s: any) => <StoreCard key={s.id} s={s} />)}</div>}
        {!place && <div className="muted small">Choose your pincode at the top to see the stores closest to you.</div>}
      </>)}
      <section className="sf-biz">
        <div><h2>Own a shop or distribute products?</h2><p>Sell online, take orders from your retailers, run your billing and khata, and grow with AAYME.</p></div>
        <div className="acts"><Link className="btn gold" href="/business">Know more</Link><Link className="btn ghost light" href="/login">Business login</Link>{!!PLAY_URL && <a className="btn ghost light" href={PLAY_URL} rel="noreferrer">Get the app</a>}</div>
      </section>
      <BasketFloat />
    </div>
  );
}

export default function Market() {
  // a store's link sends someone to /market?join=CODE: a customer joins it, someone new signs up for it
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('join');
    if (!code) return;
    if (getSession()?.role === 'customer') api<any>('/customer/scan', { body: { code } }).then((r) => { if (r?.store) window.location.replace(`/market/store?id=${r.store.id}`); }).catch(() => {});
    else if (!getSession()) window.location.replace(`/register?store=${encodeURIComponent(code)}`);
  }, []);
  return <Storefront><Suspense><Home /></Suspense></Storefront>;
}
