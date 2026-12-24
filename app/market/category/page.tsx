'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Storefront } from '@/components/Storefront';
import { AdBanners, BasketFloat, Empty, Failed, Loading, ProductCard } from '@/components/market';
import { browsePath } from '@/lib/api';
import { useGet } from '@/lib/hooks';
import { placeQuery, usePlace } from '@/lib/place';

const PRICES: [string, number | undefined, number | undefined][] = [['Any price', undefined, undefined], ['Under ₹100', undefined, 100], ['₹100 – ₹500', 100, 500], ['₹500 – ₹2,000', 500, 2000], ['Over ₹2,000', 2000, undefined]];

function Category({ name, q, initialSub }: { name: string; q: string; initialSub: string }) {
  const place = usePlace();
  const [sub, setSub] = useState(initialSub);
  const [brand, setBrand] = useState('');
  const [sort, setSort] = useState('relevance');
  const [price, setPrice] = useState(0);
  const [inStock, setInStock] = useState(false);
  const [limit, setLimit] = useState(30);
  const [, lo, hi] = PRICES[price];
  const r = useGet<any>(`${browsePath()}/products`, { ...placeQuery(place), category: name, q, sub_category: sub, brand, sort, min_price: lo, max_price: hi, in_stock: inStock ? '1' : undefined, limit });
  const f = r.data?.facets;
  const pick = (s: string) => { setSub(s); setBrand(''); };
  return (
    <div className="page">
      <AdBanners position="category" category={name} />
      <h1>{name || (q ? `Results for “${q}”` : 'All products')}</h1>
      {!!f?.sub_categories.length && (
        <section aria-label="Sub-categories">
          <div className="muted small" style={{ margin: '0 0 6px' }}>Sub-categories</div>
          <div className="chips">
            <button className={`chip ${!sub ? 'on' : ''}`} onClick={() => pick('')}>All</button>
            {f.sub_categories.map((c: any) => <button key={c.name} className={`chip ${sub === c.name ? 'on' : ''}`} onClick={() => pick(c.name)}>{c.name} <span className="muted small">({c.products})</span></button>)}
          </div>
        </section>
      )}
      <div className="acts">
        <label className="small">Sort <select className="input" style={{ width: 'auto' }} value={sort} onChange={(e) => setSort(e.target.value)}><option value="relevance">Relevance</option><option value="price_asc">Price: low to high</option><option value="price_desc">Price: high to low</option><option value="discount">Discount</option></select></label>
        <label className="small">Price <select className="input" style={{ width: 'auto' }} value={price} onChange={(e) => setPrice(Number(e.target.value))}>{PRICES.map(([l], i) => <option key={l} value={i}>{l}</option>)}</select></label>
        {!!f?.brands.length && <label className="small">Brand <select className="input" style={{ width: 'auto' }} value={brand} onChange={(e) => setBrand(e.target.value)}><option value="">All brands</option>{f.brands.map((b: any) => <option key={b.name} value={b.name}>{b.name} ({b.products})</option>)}</select></label>}
        <label className="check small"><input type="checkbox" checked={inStock} onChange={(e) => setInStock(e.target.checked)} />In stock only</label>
      </div>
      {r.error ? <Failed error={r.error} retry={r.reload} /> : !r.data ? <Loading /> : !r.data.products.length ? <Empty text="No products match these filters." /> : (<>
        <div className="muted small">{r.data.total} products</div>
        <div className="pgrid">{r.data.products.map((p: any) => <ProductCard key={p.id} p={p} />)}</div>
        {r.data.total > r.data.products.length && limit < 60 && <button className="btn ghost" onClick={() => setLimit(60)}>Show more</button>}
      </>)}
      <BasketFloat />
    </div>
  );
}
function FromUrl() {
  const p = useSearchParams();
  const name = p.get('name') ?? ''; const q = p.get('q') ?? ''; const sub = p.get('sub') ?? '';
  return <Category key={`${name}|${q}|${sub}`} name={name} q={q} initialSub={sub} />;
}
export default function Page() { return <Storefront><Suspense><FromUrl /></Suspense></Storefront>; }
