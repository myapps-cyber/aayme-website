'use client';
import Link from 'next/link';
import { ShowMore } from '@/components/ShowMore';
import { useCallback, useEffect, useState } from 'react';
import { api, getSession, inr, mediaUrl } from '@/lib/api';
import { inclusive } from '@/lib/pricing';
import { Shell, useFlash } from '@/components/Shell';

const FILTERS: [string, string][] = [['all', 'All'], ['active', 'Active'], ['low', 'Low stock'], ['out', 'Out of stock'], ['hidden', 'Hidden']];

export default function Catalog() {
  const isOwner = getSession()?.role === 'distributor';
  const [text, setText] = useState('');
  const [status, setStatus] = useState('all');
  const [data, setData] = useState<any>(null);
  const [limit, setLimit] = useState(100);
  useEffect(() => { setLimit(100); }, [text, status]);   // a new search starts from the top
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [flashNode, flash] = useFlash();

  const load = useCallback(() => {
    api('/catalog', { query: { q: text.trim() || undefined, status, limit } }).then(setData).catch((e) => { flash(e.message, true); setData({ products: [] }); });
  }, [text, status, limit]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  async function run(action: string, value?: number) {
    if (action === 'delete' && !confirm(`Delete ${picked.length} products?`)) return;
    setBusy(true);
    try { await api('/catalog/bulk/apply', { body: { ids: picked, action, ...(value !== undefined ? { value } : {}) } }); flash('Products updated'); setPicked([]); setSelecting(false); load(); }
    catch (e: any) { flash(e.message, true); } finally { setBusy(false); }
  }
  const ask = (label: string, action: string) => { const v = prompt(label); if (v !== null && v.trim() !== '' && Number.isFinite(Number(v))) run(action, Number(v)); };

  return (
    <Shell roles={['distributor', 'employee']}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', margin: '20px 0 12px' }}>
        <h2 style={{ margin: 0, flex: 1 }}>Products</h2>
        {isOwner && <>
          <Link href="/dist/catalog/form" className="btn sm">Add product</Link>
          <Link href="/dist/import" className="btn ghost sm">Bulk upload</Link>
          <button className="btn ghost sm" onClick={() => { setSelecting(!selecting); setPicked([]); }}>{selecting ? 'Done' : 'Select'}</button>
        </>}
      </div>
      {flashNode}
      {selecting && (
        <div className="box" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
          <span className="muted">{picked.length} selected</span>
          <button className="btn ghost sm" disabled={!picked.length || busy} onClick={() => run('activate')}>Show</button>
          <button className="btn ghost sm" disabled={!picked.length || busy} onClick={() => run('deactivate')}>Hide</button>
          <button className="btn ghost sm" disabled={!picked.length || busy} onClick={() => ask('Change price by percent (e.g. 5 raises, -5 lowers)', 'price_percent')}>Price ±%</button>
          <button className="btn ghost sm" disabled={!picked.length || busy} onClick={() => ask('Add or remove stock units (negative removes)', 'stock_add')}>Add stock</button>
          <button className="btn sm" style={{ background: 'var(--danger)' }} disabled={!picked.length || busy} onClick={() => run('delete')}>Delete</button>
          <button className="btn ghost sm" onClick={() => setPicked((data?.products ?? []).map((p: any) => p.id))}>Select all</button>
        </div>
      )}
      <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by name, brand, SKU or barcode" aria-label="Search products" />
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', margin: '12px 0' }}>{FILTERS.map(([k, l]) => <button key={k} className={`chip ${status === k ? 'on' : ''}`} onClick={() => setStatus(k)}>{l}</button>)}</div>
      {data?.summary && <div className="muted small" style={{ marginBottom: 10 }}>{data.summary.total} products · {data.summary.low_stock} low · {data.summary.out_of_stock} out of stock</div>}
      {!data ? <div className="skel" style={{ height: 120 }} /> : !data.products.length ? <div className="box muted">No products.</div> : (
        <div style={{ display: 'grid', gap: 10 }}>
          {data.products.map((p: any) => (
            <div key={p.id} className="box" style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap', borderColor: picked.includes(p.id) ? 'var(--green)' : undefined, cursor: selecting ? 'pointer' : undefined }} onClick={selecting ? () => toggle(p.id) : undefined}>
              {selecting && <b style={{ fontSize: 20 }}>{picked.includes(p.id) ? '☑' : '☐'}</b>}
              <div className="img" style={{ width: 64, height: 64, flex: 'none' }}>{p.image_url ? <img src={mediaUrl(p.image_url)!} alt="" /> : '📦'}</div>
              <div style={{ flex: 1, minWidth: 200 }}>
                <b>{p.display_name}</b>
                <div className="muted small">{inr(inclusive(p.price, p.gst_rate_bps))} incl. {p.gst_rate_bps / 100}% GST /{p.unit} · MOQ {p.min_order_qty}{p.sku ? ` · SKU ${p.sku}` : ''}</div>
                <div className="small" style={{ color: p.stock_qty <= 0 ? 'var(--danger)' : undefined }}>Stock {p.stock_qty}{p.reserved_qty ? ` (${p.reserved_qty} reserved)` : ''}{p.is_active ? '' : ' · hidden'}</div>
              </div>
              {p.review_status !== 'approved' && <span className={`tag ${p.review_status === 'pending' ? 'warn' : 'bad'}`}>{p.review_status === 'pending' ? 'Waiting for approval' : 'Rejected'}</span>}
              {isOwner && !selecting && <Link href={`/dist/catalog/form?id=${p.id}`} className="btn ghost sm">Edit</Link>}
            </div>
          ))}
        </div>
      )}
      <ShowMore shown={data?.products?.length ?? 0} total={data?.total} onMore={() => setLimit(limit + 100)} />
    </Shell>
  );
}
