'use client';
import { useEffect, useState } from 'react';
import { ShowMore } from '@/components/ShowMore';
import { useRouter } from 'next/navigation';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useDebounced, useGet } from '@/lib/hooks';

/** Copy products from a distributor's catalogue into the store. Your cost is what you pay (with GST); your selling price is the cost plus your markup. */
function Import() {
  const router = useRouter();
  const stores = useGet<any>('/retailer/stores');
  const all: any[] = [stores.data?.primary_distributor, ...(stores.data?.linked_distributors ?? [])].filter(Boolean);
  const [dist, setDist] = useState<number | null>(null);
  useEffect(() => { if (dist === null && all.length) setDist(all[0].id); }, [all.length]);  // eslint-disable-line react-hooks/exhaustive-deps
  const [text, setText] = useState('');
  const t = useDebounced(text.trim());
  const [picked, setPicked] = useState<number[]>([]);
  const [markup, setMarkup] = useState('10');
  const [stock, setStock] = useState('0');
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const [limit, setLimit] = useState(100);
  useEffect(() => { setLimit(100); }, [t, dist]);
  const q = useGet<any>(dist !== null ? '/store/distributor-products' : null, { distributor_id: dist ?? undefined, q: t || undefined, limit });
  const list: any[] = q.data?.products ?? [];
  const free = list.filter((p) => !p.already_in_store);
  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  async function run() {
    setBusy(true);
    try {
      const r = await api<any>('/store/products/import', { body: { distributor_id: dist, product_ids: picked, markup_percent: Number(markup) || 0, stock_qty: Number(stock) || 0 } });
      if (r.added && !r.skipped.length) { router.replace('/store/products'); return; }
      say(`${r.added} added${r.skipped.length ? `, ${r.skipped.length} skipped (${r.skipped.map((s: any) => s.reason).join(', ')})` : ''}`, !r.added); setPicked([]); q.reload();
    } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  if (stores.error) return <div className="page narrow"><Failed error={stores.error} retry={stores.reload} /></div>;
  if (!stores.data) return <div className="page narrow"><Loading /></div>;
  if (!all.length) return <div className="page narrow"><Empty text="You are not linked with a distributor yet, so there is no catalogue to copy from." /></div>;
  return (
    <div className="page narrow">
      {flash}
      <h1>Copy products from a distributor</h1>
      {all.length > 1 && <div className="chips">{all.map((d) => <button key={d.id} className={`chip ${dist === d.id ? 'on' : ''}`} onClick={() => { setDist(d.id); setPicked([]); }}>{d.business_name}</button>)}</div>}
      <div className="box" style={{ display: 'grid', gap: 10 }}>
        <h2 style={{ margin: 0 }}>Your markup</h2>
        <div className="acts">
          <div style={{ width: 190 }}><label className="f" htmlFor="mk">Markup on your cost (%)</label><input id="mk" className="input" inputMode="decimal" value={markup} onChange={(e) => setMarkup(e.target.value.replace(/[^\d.]/g, ''))} /></div>
          <div style={{ width: 150 }}><label className="f" htmlFor="os">Opening stock</label><input id="os" className="input" inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value.replace(/\D/g, ''))} /></div>
        </div>
        <span className="muted small">The selling price is your cost (with GST) plus this markup. You can change any price later in Products.</span>
      </div>
      <input className="input" type="search" aria-label="Search the catalogue" placeholder="Name, brand or barcode" value={text} onChange={(e) => setText(e.target.value)} />
      {!!free.length && <div className="acts"><button className="btn ghost sm" onClick={() => setPicked(picked.length === free.length ? [] : free.map((p) => p.id))}>{picked.length === free.length ? 'Clear selection' : `Select all (${free.length})`}</button></div>}
      {q.data?.not_shared && <div className="box" role="note" style={{ marginBottom: 10 }}><b>This distributor has not shared its products with you yet</b><div className="muted small">Ask them to open their product list for your shop.</div></div>}
      {q.data?.hidden_by_category > 0 && <div className="box" role="note" style={{ marginBottom: 10 }}><b>{q.data.hidden_by_category} more {q.data.hidden_by_category === 1 ? 'product is' : 'products are'} not open to your shop</b><div className="muted small">Your distributor has given you only some product categories. Ask them to add the rest.</div></div>}
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !list.length ? <Empty text={q.data.hidden_by_category > 0 ? 'No products are open to your shop. Ask your distributor to add categories.' : 'No products found.'} /> : list.map((p) => (
        <label key={p.id} className="box" style={{ display: 'flex', gap: 12, alignItems: 'center', cursor: p.already_in_store ? 'default' : 'pointer', borderColor: picked.includes(p.id) ? 'var(--green)' : undefined, opacity: p.already_in_store ? .7 : 1 }}>
          <input type="checkbox" checked={picked.includes(p.id)} disabled={p.already_in_store} onChange={() => toggle(p.id)} aria-label={`Select ${p.name}`} />
          <span style={{ flex: 1, display: 'grid', gap: 2 }}>
            <b>{p.name}</b>
            <span className="muted small">{[p.category, p.brand].filter(Boolean).join(' · ')}{p.in_stock ? '' : ' · out of stock'}</span>
          </span>
          {p.already_in_store ? <span className="tag ok">In your store</span> : <span style={{ textAlign: 'right' }}><b>{inr(p.your_cost)}</b><br /><span className="muted small">your cost incl. GST</span></span>}
        </label>
      ))}
      <button className="btn gold block" disabled={busy || !picked.length} onClick={run}>{busy ? 'Adding…' : `Add ${picked.length || ''} to my store`}</button>
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Import /></Shell>; }
