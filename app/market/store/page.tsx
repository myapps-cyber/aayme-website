'use client';
import Link from 'next/link';
import { ShowMore } from '@/components/ShowMore';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Storefront, signInHref } from '@/components/Storefront';
import { AdBanners, BasketFloat, Empty, Failed, FulfilmentOptions, Loading, PhotoSlider, ProductCard, Ticker } from '@/components/market';
import { api, browsePath, getSession, inr, mediaUrl } from '@/lib/api';
import { useDebounced, useGet } from '@/lib/hooks';
import { placeQuery, usePlace } from '@/lib/place';

function Store({ id }: { id: string }) {
  const [category, setCategory] = useState('');
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  const place = usePlace();
  const base = browsePath();
  const view = useGet<any>(`${base}/stores/${id}`, placeQuery(place));
  const [limit, setLimit] = useState(100);
  useEffect(() => { setLimit(100); }, [category, q, id]);
  const products = useGet<any>(`${base}/stores/${id}/products`, { category, q, limit });
  const [pinned, setPinned] = useState(false);
  if (view.error) return <div className="page"><Failed error={view.error} retry={view.reload} /></div>;
  if (!view.data) return <div className="page"><Loading /></div>;
  const s = view.data.store;
  const links = ([['WhatsApp', s.whatsapp_url], ['Facebook', s.facebook_url], ['Instagram', s.instagram_url], ['YouTube', s.youtube_url]] as [string, string | null][]).filter(([, u]) => u && /^https?:\/\//i.test(u));
  return (
    <div className="page">
      <PhotoSlider photos={s.photos?.length ? s.photos : s.photo_url ? [{ id: 0, url: s.photo_url }] : []} alt={s.name} />
      <div className="box line" style={{ flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 220, display: 'grid', gap: 4 }}>
          <h1>{s.name}</h1>
          {s.description && <div className="muted">{s.description}</div>}
          <div className="muted small">{[s.address, s.pincode].filter(Boolean).join(' · ')}</div>
          <div className="acts">
            <span className={`tag ${s.open_now ? 'ok' : 'bad'}`}>{s.open_now ? 'Open now' : 'Closed'}</span>
            {s.opens_at && <span className="tag">{s.opens_at} – {s.closes_at}</span>}
            {s.delivery_enabled && <span className="tag">Delivery {Number(s.delivery_fee) ? inr(s.delivery_fee) : 'free'}{s.free_delivery_above ? `, free above ${inr(s.free_delivery_above)}` : ''}</span>}
            {Number(s.min_order) > 0 && <span className="tag">Minimum {inr(s.min_order)}</span>}
          </div>
          <FulfilmentOptions delivery={!!s.delivery_enabled} pickup={s.pickup_enabled !== false} />
        </div>
        <div className="acts">
          {s.phone && <a className="btn ghost sm" href={`tel:${s.phone}`}>Call</a>}
          {links.map(([l, u]) => <a key={l} className="btn ghost sm" href={u!} target="_blank" rel="noreferrer noopener">{l}</a>)}
          {getSession()?.role === 'customer'
            ? <button className="btn ghost sm" disabled={pinned} onClick={() => api('/customer/pin', { body: { retailer_id: s.id } }).then(() => setPinned(true)).catch((e) => alert(e.message))}>{pinned ? '📌 Pinned' : 'Pin to home'}</button>
            : !getSession() && <Link className="btn ghost sm" href={signInHref(`/market/store?id=${s.id}`)}>Sign in to pin</Link>}
        </div>
      </div>
      {s.notice && <Ticker text={s.notice} />}
      <AdBanners position="store" />
      {view.data.offers.map((o: any) => <div key={o.id} className="box" style={{ display: 'grid', gap: 6 }}>{o.image_url && <img className="wide" src={mediaUrl(o.image_url)!} alt={o.title} />}<b>{o.title}</b>{o.description && <span className="muted">{o.description}</span>}</div>)}
      <h2>Products</h2>
      <input className="input" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search in this store" aria-label="Search in this store" />
      {!!view.data.categories.length && (
        <div className="chips">
          <button className={`chip ${!category ? 'on' : ''}`} onClick={() => setCategory('')}>All</button>
          {view.data.categories.map((c: any) => <button key={c.name} className={`chip ${category === c.name ? 'on' : ''}`} onClick={() => setCategory(c.name)}>{c.name}</button>)}
        </div>
      )}
      {products.error ? <Failed error={products.error} retry={products.reload} /> : !products.data ? <Loading /> : !products.data.products.length ? <Empty text="No products found." /> :
        <div className="pgrid">{products.data.products.map((p: any) => <ProductCard key={p.id} p={p} store={{ id: s.id, name: s.name }} />)}</div>}
      <ShowMore shown={products.data?.products?.length ?? 0} total={products.data?.total} onMore={() => setLimit(limit + 100)} />
      <BasketFloat />
    </div>
  );
}
function FromUrl() { const id = useSearchParams().get('id') ?? ''; return /^\d+$/.test(id) ? <Store key={id} id={id} /> : <div className="page"><Empty text="Store not found." /></div>; }
export default function Page() { return <Storefront><Suspense><FromUrl /></Suspense></Storefront>; }
