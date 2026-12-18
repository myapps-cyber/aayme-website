'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useDebounced, useGet } from '@/lib/hooks';

type Kind = 'transfers' | 'damaged' | 'damaged/recover' | 'damaged/write-off';
const KINDS: [Kind, string, string][] = [['transfers', 'Transfer', 'Move stock between warehouses'], ['damaged', 'Mark damaged', 'Take sellable units out of stock'], ['damaged/recover', 'Recover', 'Put repaired units back'], ['damaged/write-off', 'Write off', 'Remove damaged units for good']];

/** Move stock for one product: between warehouses, or in and out of the damaged bucket. */
function Move({ p, whs, onDone, say }: { p: any; whs: any[]; onDone: () => void; say: (m: string, bad?: boolean) => void }) {
  const [kind, setKind] = useState<Kind>('transfers');
  const [qty, setQty] = useState('');
  const [note, setNote] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [busy, setBusy] = useState(false);
  const transfer = kind === 'transfers';
  async function apply() {
    setBusy(true);
    try {
      await api(`/inventory/${kind}`, { body: { product_id: p.product_id, qty: Number(qty), ...(note ? { note } : {}), ...(transfer ? { from_warehouse_id: Number(from), to_warehouse_id: Number(to) } : from ? { warehouse_id: Number(from) } : {}) } });
      say('Done'); setQty(''); setNote(''); onDone();
    } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  return (
    <div style={{ display: 'grid', gap: 10, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
      <div className="chips">{KINDS.map(([k, l]) => <button key={k} className={`chip ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>{l}</button>)}</div>
      <span className="muted small">{KINDS.find(([k]) => k === kind)![2]}</span>
      <div className="acts">
        <select className="input" style={{ width: 'auto' }} aria-label={transfer ? 'From warehouse' : 'Warehouse'} value={from} onChange={(e) => setFrom(e.target.value)}><option value="">{transfer ? 'From…' : 'Default warehouse'}</option>{whs.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
        {transfer && <select className="input" style={{ width: 'auto' }} aria-label="To warehouse" value={to} onChange={(e) => setTo(e.target.value)}><option value="">To…</option>{whs.filter((w) => String(w.id) !== from).map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>}
        <input className="input" style={{ width: 110 }} inputMode="numeric" aria-label="Quantity" placeholder="Quantity" value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))} />
        <input className="input" style={{ flex: 1, minWidth: 160 }} aria-label="Note" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn sm" disabled={busy || !Number(qty) || (transfer && (!from || !to))} onClick={apply}>Apply</button>
      </div>
    </div>
  );
}

/** Stock control: totals and valuation, per-product positions, warehouses. */
function Inventory() {
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  const [low, setLow] = useState(false);
  const [wh, setWh] = useState<number | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [wname, setWname] = useState('');
  const [editName, setEditName] = useState('');
  const [flash, say] = useFlash();
  const sum = useGet<any>('/inventory/summary');
  const pos = useGet<any>('/inventory/positions', { q: q || undefined, low: low ? '1' : undefined, warehouse_id: wh ?? undefined, limit: 50 });
  const whs = useGet<any>('/inventory/warehouses');
  const list: any[] = whs.data?.warehouses ?? [];
  const cur = list.find((w) => w.id === wh) ?? null;
  const s = sum.data;
  const refresh = () => { sum.reload(); pos.reload(); whs.reload(); };
  async function wcall(path: string, method: string, body: unknown, ok: string) { try { await api(path, { method, body }); say(ok); whs.reload(); pos.reload(); } catch (e: any) { say(e.message, true); } }

  return (
    <div className="page narrow">
      {flash}
      <div className="row-between"><h1>Inventory</h1><div className="acts"><Link className="btn ghost sm" href="/dist/inventory/movements">Movements</Link><Link className="btn ghost sm" href="/dist/inventory/check">Stock check</Link><Link className="btn ghost sm" href="/dist/expiring">Expiring</Link></div></div>
      {sum.error ? <Failed error={sum.error} retry={sum.reload} /> : !s ? <Loading /> : (<>
        <div className="stats">
          <div className="box"><b>{s.on_hand}</b><span className="muted small">On hand</span></div>
          <div className="box"><b style={{ color: 'var(--green)' }}>{s.available}</b><span className="muted small">Available</span></div>
          <div className="box"><b>{s.reserved}</b><span className="muted small">Reserved (placed)</span></div>
          <div className="box"><b>{s.in_transit}</b><span className="muted small">In transit</span></div>
          <div className="box"><b style={{ color: s.damaged ? 'var(--warn, #b7791f)' : undefined }}>{s.damaged}</b><span className="muted small">Damaged</span></div>
          <div className="box"><b style={{ color: s.low_stock_products ? 'var(--danger)' : undefined }}>{s.low_stock_products} / {s.out_of_stock_products}</b><span className="muted small">Low / out</span></div>
        </div>
        {s.valuation && <div className="muted small">Stock value: {inr(s.valuation.at_selling_price)} at selling price · {inr(s.valuation.at_cost)} at cost{s.valuation.complete ? '' : ` (${s.valuation.products_without_cost} products have no cost price)`}</div>}
      </>)}

      <h2>Warehouses</h2>
      <div className="chips">
        <button className={`chip ${wh === null ? 'on' : ''}`} onClick={() => setWh(null)}>All</button>
        {list.map((w) => <button key={w.id} className={`chip ${wh === w.id ? 'on' : ''}`} onClick={() => { setWh(w.id); setEditName(w.name); }}>{w.name}{w.is_default ? ' ★' : ''}{w.is_active ? '' : ' (off)'} · {w.units}</button>)}
      </div>
      {cur && (
        <div className="box" style={{ display: 'grid', gap: 8 }}>
          <span className="muted small">Edit warehouse</span>
          <div className="acts"><input className="input" style={{ flex: 1, minWidth: 180 }} aria-label="Warehouse name" value={editName} onChange={(e) => setEditName(e.target.value)} /><button className="btn sm" disabled={editName.trim().length < 2 || editName === cur.name} onClick={() => wcall(`/inventory/warehouses/${cur.id}`, 'PUT', { name: editName.trim() }, 'Warehouse updated')}>Rename</button></div>
          <div className="acts">
            {!cur.is_default && cur.is_active && <button className="btn ghost sm" onClick={() => wcall(`/inventory/warehouses/${cur.id}`, 'PUT', { is_default: true }, 'Default warehouse changed')}>Make default</button>}
            {!cur.is_default && <button className="btn ghost sm" onClick={() => wcall(`/inventory/warehouses/${cur.id}`, 'PUT', { is_active: !cur.is_active }, cur.is_active ? 'Deactivated' : 'Reactivated')}>{cur.is_active ? 'Deactivate' : 'Reactivate'}</button>}
          </div>
        </div>
      )}
      <form className="acts" style={{ alignItems: 'end' }} onSubmit={(e) => { e.preventDefault(); wcall('/inventory/warehouses', 'POST', { name: wname.trim() }, 'Warehouse added').then(() => setWname('')); }}>
        <div style={{ flex: 1, minWidth: 200 }}><label className="f" htmlFor="nw">New warehouse</label><input id="nw" className="input" value={wname} onChange={(e) => setWname(e.target.value)} /></div>
        <button className="btn sm" disabled={wname.trim().length < 2}>Add</button>
      </form>

      <h2>Stock by product</h2>
      <input className="input" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Name, SKU or barcode" aria-label="Search stock" />
      <div className="chips"><button className={`chip ${low ? 'on' : ''}`} onClick={() => setLow(!low)}>Low stock only</button></div>
      {pos.error ? <Failed error={pos.error} retry={pos.reload} /> : !pos.data ? <Loading /> : !pos.data.positions.length ? <Empty text="No products." /> : pos.data.positions.map((p: any) => (
        <div key={p.product_id} className="box" style={{ display: 'grid', gap: 6 }}>
          <button style={{ all: 'unset', cursor: 'pointer', display: 'grid', gap: 4 }} aria-expanded={open === p.product_id} onClick={() => setOpen(open === p.product_id ? null : p.product_id)}>
            <span className="row-between"><b>{p.name}</b>{p.low && <span className="tag bad">{p.on_hand <= 0 ? 'Out' : 'Low'}</span>}</span>
            <span className="muted small">On hand {p.on_hand} · available {p.available} · reserved {p.reserved} · committed {p.committed} · in transit {p.in_transit} · damaged {p.damaged}</span>
            {p.warehouses.length > 1 && <span className="muted small">{p.warehouses.map((w: any) => `${w.name}: ${w.qty}`).join(' · ')}</span>}
          </button>
          {open === p.product_id && <Move p={p} whs={list.filter((w) => w.is_active)} onDone={refresh} say={say} />}
        </div>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['distributor']}><Inventory /></Shell>; }
