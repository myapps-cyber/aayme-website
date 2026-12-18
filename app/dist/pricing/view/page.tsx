'use client';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading, when } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** One price list: who it applies to, and the price (fixed or % off) per product and quantity, with a preview of what a retailer would pay. */
function PriceList({ id }: { id: string }) {
  const router = useRouter();
  const q = useGet<any>(`/pricing/lists/${id}`);
  const products = useGet<any>('/catalog', { limit: 100 });
  const retailers = useGet<any>('/distributor/retailers');
  const hist = useGet<any>(`/pricing/lists/${id}/history`);
  const [flash, say] = useFlash();
  const [pid, setPid] = useState('');
  const [mode, setMode] = useState<'price' | 'percent_off'>('price');
  const [val, setVal] = useState('');
  const [minQty, setMinQty] = useState('1');
  const [pick, setPick] = useState<number[] | null>(null);
  const [qr, setQr] = useState('');
  const [qp, setQp] = useState('');
  const [qq, setQq] = useState('1');
  const [quote, setQuote] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const reload = () => { q.reload(); hist.reload(); };
  async function run(fn: () => Promise<unknown>, ok?: string) { setBusy(true); try { await fn(); if (ok) say(ok); reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(false); } }
  if (q.error) return <div className="page narrow"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page narrow"><Loading /></div>;
  const l = q.data;
  const members: number[] = pick ?? l.member_list.map((m: any) => m.id);
  const plist: any[] = products.data?.products ?? [];
  const rlist: any[] = retailers.data?.retailers ?? [];

  return (
    <div className="page narrow">
      {flash}
      <div className="box" style={{ display: 'grid', gap: 8 }}>
        <span className="row-between"><h1 style={{ margin: 0 }}>{l.name}</h1><span className="tag">{l.kind}</span></span>
        <span className="muted small">Priority {l.priority}{l.valid_from ? ` · from ${l.valid_from}` : ''}{l.valid_to ? ` · to ${l.valid_to}` : ''}{l.pincode_prefixes.length ? ` · pincodes ${l.pincode_prefixes.join(', ')}` : ''}</span>
        <label className="check"><input type="checkbox" checked={l.is_active} disabled={busy} onChange={(e) => run(() => api(`/pricing/lists/${id}`, { method: 'PUT', body: { is_active: e.target.checked } }))} />Active</label>
        <label className="check"><input type="checkbox" checked={l.allow_above_standard} disabled={busy} onChange={(e) => run(() => api(`/pricing/lists/${id}`, { method: 'PUT', body: { allow_above_standard: e.target.checked } }))} />Allow prices above standard</label>
      </div>

      <h2>Prices</h2>
      {!l.item_list.length ? <Empty text="No prices yet. Add one below." /> : l.item_list.map((i: any) => (
        <div key={i.id} className="box" style={{ display: 'grid', gap: 4 }}>
          <b>{i.name}</b>
          <span className="muted small">Standard {inr(i.standard_price)}/{i.unit} → {i.price != null ? inr(i.price) : `${i.percent_off}% off`} from {i.min_qty}+</span>
          <button className="btn danger sm" style={{ justifySelf: 'start' }} disabled={busy} onClick={() => run(() => api(`/pricing/lists/${id}/items/${i.id}`, { method: 'DELETE' }))}>Remove</button>
        </div>
      ))}
      <div className="box" style={{ display: 'grid', gap: 10 }}>
        <b>Add a price</b>
        <select className="input" aria-label="Product" value={pid} onChange={(e) => setPid(e.target.value)}><option value="">Choose a product</option>{plist.map((p) => <option key={p.id} value={p.id}>{p.display_name}</option>)}</select>
        <div className="chips"><button className={`chip ${mode === 'price' ? 'on' : ''}`} onClick={() => setMode('price')}>Fixed price</button><button className={`chip ${mode === 'percent_off' ? 'on' : ''}`} onClick={() => setMode('percent_off')}>% off</button></div>
        <div className="acts">
          <div><label className="f" htmlFor="pv">{mode === 'price' ? 'Price (₹)' : 'Percent off'}</label><input id="pv" className="input" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value.replace(/[^\d.]/g, ''))} /></div>
          <div style={{ width: 110 }}><label className="f" htmlFor="mq">From qty</label><input id="mq" className="input" inputMode="numeric" value={minQty} onChange={(e) => setMinQty(e.target.value.replace(/\D/g, ''))} /></div>
        </div>
        <button className="btn sm" style={{ justifySelf: 'start' }} disabled={busy || !pid || !val} onClick={() => run(async () => { await api(`/pricing/lists/${id}/items`, { body: { product_id: Number(pid), min_qty: Number(minQty) || 1, ...(mode === 'price' ? { price: val } : { percent_off: Number(val) }) } }); setVal(''); setPid(''); }, 'Price added')}>Add</button>
      </div>

      {l.kind !== 'regional' && (<>
        <h2>Retailers on this list ({members.length})</h2>
        <div className="chips">{rlist.map((r) => <button key={r.id} className={`chip ${members.includes(r.id) ? 'on' : ''}`} onClick={() => setPick(members.includes(r.id) ? members.filter((x) => x !== r.id) : [...members, r.id])}>{r.shop_name}</button>)}</div>
        {pick && <button className="btn sm" style={{ justifySelf: 'start' }} disabled={busy} onClick={() => run(async () => { await api(`/pricing/lists/${id}/members`, { method: 'PUT', body: { retailer_ids: pick } }); setPick(null); }, 'Retailers saved')}>Save retailers</button>}
      </>)}

      <div className="box" style={{ display: 'grid', gap: 10 }}>
        <h2 style={{ margin: 0 }}>Preview a price</h2>
        <span className="muted small">See exactly what a retailer would pay today, and which list wins.</span>
        <select className="input" aria-label="Retailer" value={qr} onChange={(e) => setQr(e.target.value)}><option value="">Choose a retailer</option>{rlist.map((r) => <option key={r.id} value={r.id}>{r.shop_name}</option>)}</select>
        <select className="input" aria-label="Product to preview" value={qp} onChange={(e) => setQp(e.target.value)}><option value="">Choose a product</option>{plist.map((p) => <option key={p.id} value={p.id}>{p.display_name}</option>)}</select>
        <div className="acts" style={{ alignItems: 'end' }}>
          <div style={{ width: 110 }}><label className="f" htmlFor="qq">Quantity</label><input id="qq" className="input" inputMode="numeric" value={qq} onChange={(e) => setQq(e.target.value.replace(/\D/g, ''))} /></div>
          <button className="btn sm" disabled={!qr || !qp} onClick={() => api('/pricing/quote', { query: { retailer_id: qr, product_id: qp, qty: Number(qq) || 1 } }).then(setQuote).catch((e) => { setQuote(null); say(e.message, true); })}>Preview</button>
        </div>
        {quote && (<div style={{ display: 'grid', gap: 4 }}>
          <b style={{ fontSize: 18 }}>{inr(quote.unit_price)} each <span className="muted small">(standard {inr(quote.standard_price)})</span></b>
          <span className="muted small">{quote.applied ? `Won by “${quote.applied.name}” (${quote.applied.kind})` : 'No list applies: standard or quantity price'}</span>
          {quote.considered.map((c: any, i: number) => <span key={i} className="muted small">{c.winner ? '✓ ' : '· '}{c.list_name ?? c.name ?? 'list'}: {inr(c.unit_price)}</span>)}
        </div>)}
      </div>

      <h2>History</h2>
      {!hist.data?.entries.length ? <div className="muted small">Nothing yet.</div> : hist.data.entries.slice(0, 10).map((h: any) => <div key={h.id} className="muted small">{when(h.at)} · {h.action}</div>)}
      <button className="btn danger" disabled={busy} onClick={() => { if (window.confirm(`Delete the price list “${l.name}”?`)) run(async () => { await api(`/pricing/lists/${id}`, { method: 'DELETE' }); router.replace('/dist/pricing'); }); }}>Delete list</button>
    </div>
  );
}
function FromUrl() { const id = useSearchParams().get('id') ?? ''; return /^\d+$/.test(id) ? <PriceList key={id} id={id} /> : <div className="page narrow"><Empty text="Price list not found." /></div>; }
export default function Page() { return <Shell roles={['distributor']}><Suspense><FromUrl /></Suspense></Shell>; }
