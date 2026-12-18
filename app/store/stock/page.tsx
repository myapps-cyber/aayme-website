'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useDebounced, useGet } from '@/lib/hooks';

const TABS: [string, string][] = [['all', 'All'], ['low', 'Low stock'], ['out', 'Out of stock']];
const LOW = 5;
const csv = (name: string, rows: (string | number)[][]) => {
  const text = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = name; a.click(); URL.revokeObjectURL(a.href);
};

/** One row: the stock in the book, a box to type what is really on the shelf, and Save. */
function Row({ p, onSaved, say }: { p: any; onSaved: () => void; say: (m: string, bad?: boolean) => void }) {
  const [val, setVal] = useState(String(p.stock_qty));
  const [busy, setBusy] = useState(false);
  const changed = val !== '' && Number(val) !== p.stock_qty;
  async function save() { setBusy(true); try { await api(`/store/products/${p.id}`, { method: 'PUT', body: { stock_qty: Number(val) } }); say(`${p.name}: stock is now ${val}`); onSaved(); } catch (e: any) { say(e.message, true); } finally { setBusy(false); } }
  const low = p.stock_qty > 0 && p.stock_qty <= LOW;
  return (
    <div className="box line" style={{ flexWrap: 'wrap' }}>
      <div style={{ flex: 1, minWidth: 180, display: 'grid', gap: 2 }}>
        <span className="row-between" style={{ justifyContent: 'flex-start', gap: 8 }}><b>{p.name}</b>{p.stock_qty <= 0 ? <span className="tag bad">Out</span> : low ? <span className="tag warn">Low</span> : null}{!p.is_active && <span className="tag">Hidden</span>}</span>
        <span className="muted small">{[p.category, p.brand].filter(Boolean).join(' · ')}{p.barcode ? ` · ${p.barcode}` : ''}</span>
        <span className="muted small">{inr(p.price)}{p.cost != null ? ` · cost ${inr(p.cost)}` : ''} per {p.unit}</span>
      </div>
      <div className="acts" style={{ flexWrap: 'nowrap' }}>
        <button className="btn ghost sm" aria-label={`One less ${p.name}`} onClick={() => setVal(String(Math.max(0, Number(val || 0) - 1)))}>−</button>
        <input className="input" style={{ width: 84, textAlign: 'center' }} inputMode="numeric" aria-label={`Stock of ${p.name}`} value={val} onChange={(e) => setVal(e.target.value.replace(/\D/g, ''))} />
        <button className="btn ghost sm" aria-label={`One more ${p.name}`} onClick={() => setVal(String(Number(val || 0) + 1))}>+</button>
        <button className="btn sm" disabled={busy || !changed} onClick={save}>Save</button>
      </div>
    </div>
  );
}

/** Stock control for the shop: what is on the shelf, what is worth how much, what is running low, and quick corrections. */
function Stock() {
  const [tab, setTab] = useState('all');
  const [text, setText] = useState('');
  const t = useDebounced(text.trim());
  const [flash, say] = useFlash();
  const all = useGet<any>('/store/products', { status: 'all', limit: 200 });
  const list = useGet<any>('/store/products', { status: tab, q: t || undefined, limit: 200 });
  const goods = (all.data?.products ?? []).filter((p: any) => p.kind !== 'service');
  const units = goods.reduce((n: number, p: any) => n + p.stock_qty, 0);
  const atSell = goods.reduce((n: number, p: any) => n + p.stock_qty * Number(p.price), 0);
  const atCost = goods.reduce((n: number, p: any) => n + p.stock_qty * Number(p.cost ?? 0), 0);
  const noCost = goods.filter((p: any) => p.cost == null && p.stock_qty > 0).length;
  const low = goods.filter((p: any) => p.stock_qty > 0 && p.stock_qty <= LOW).length;
  const out = goods.filter((p: any) => p.stock_qty <= 0).length;
  const rows: any[] = (list.data?.products ?? []).filter((p: any) => p.kind !== 'service');
  const reload = () => { all.reload(); list.reload(); };

  return (
    <div className="page narrow">
      {flash}
      <div className="row-between"><h1>Stock</h1><div className="acts"><Link className="btn ghost sm" href="/store/import">Copy from distributor</Link><Link className="btn ghost sm" href="/store/products">All products</Link></div></div>
      {all.error ? <Failed error={all.error} retry={all.reload} /> : !all.data ? <Loading /> : (<>
        <div className="stats">
          <div className="box"><b>{goods.length}</b><span className="muted small">Products</span></div>
          <div className="box"><b>{units}</b><span className="muted small">Units on hand</span></div>
          <div className="box"><b style={{ color: low ? 'var(--warn, #b7791f)' : undefined }}>{low}</b><span className="muted small">Low stock (≤ {LOW})</span></div>
          <div className="box"><b style={{ color: out ? 'var(--danger)' : undefined }}>{out}</b><span className="muted small">Out of stock</span></div>
        </div>
        <div className="muted small">Stock value: {inr(atSell)} at selling price · {inr(atCost)} at cost{noCost ? ` (${noCost} products have no cost price)` : ''}</div>
      </>)}
      <input className="input" type="search" aria-label="Search stock" placeholder="Name, brand, SKU or barcode" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="row-between">
        <div className="chips">{TABS.map(([v, l]) => <button key={v} className={`chip ${tab === v ? 'on' : ''}`} onClick={() => setTab(v)}>{l}</button>)}</div>
        {!!goods.length && <button className="btn ghost sm" onClick={() => csv('stock.csv', [['Product', 'Category', 'Brand', 'Barcode', 'Unit', 'Stock', 'Selling price', 'Cost', 'Stock value at selling price'], ...goods.map((p: any) => [p.name, p.category ?? '', p.brand ?? '', p.barcode ?? '', p.unit, p.stock_qty, p.price, p.cost ?? '', (p.stock_qty * Number(p.price)).toFixed(2)])])}>Download CSV</button>}
      </div>
      <span className="muted small">Type what is really on the shelf and press Save. Sales and bills reduce the stock by themselves.</span>
      {list.error ? <Failed error={list.error} retry={list.reload} /> : !list.data ? <Loading /> : !rows.length ? <Empty text={tab === 'low' ? 'Nothing is running low.' : tab === 'out' ? 'Nothing is out of stock.' : 'No products found.'} /> : rows.map((p) => <Row key={`${p.id}-${p.stock_qty}`} p={p} onSaved={reload} say={say} />)}
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Stock /></Shell>; }
