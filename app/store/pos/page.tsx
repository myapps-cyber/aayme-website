'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Shell } from '@/components/Shell';
import { Empty, Failed } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useDebounced, useGet } from '@/lib/hooks';

interface Line { p: any; qty: number }
const MODES: [string, string][] = [['cash', 'Cash'], ['card', 'Card'], ['upi', 'UPI']];

/** Billing at the counter. Type a name, or scan a barcode with a scanner (it types the code and presses Enter), then pick how it was paid and save. */
function Pos() {
  const router = useRouter();
  const box = useRef<HTMLInputElement>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  const [mode, setMode] = useState('cash');
  const [discount, setDiscount] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const find = useGet<any>(q.length >= 2 ? '/store/products' : null, { q, status: 'active', limit: 8 });
  useEffect(() => box.current?.focus(), []);
  const total = lines.reduce((t, l) => t + Number(l.p.price) * l.qty, 0);
  const off = Math.min(Math.max(Number(discount) || 0, 0), total);
  const cap = (p: any, n: number) => (p.kind === 'service' ? n : Math.min(n, Number(p.stock_qty)));

  const add = (p: any) => { setMsg(''); setLines((ls) => { const i = ls.findIndex((l) => l.p.id === p.id); if (i >= 0) return ls.map((l, k) => (k === i ? { ...l, qty: cap(p, l.qty + 1) } : l)); return p.kind !== 'service' && Number(p.stock_qty) < 1 ? ls : [...ls, { p, qty: 1 }]; }); };
  const setQty = (id: number, qty: number) => setLines((ls) => ls.flatMap((l) => (l.p.id !== id ? [l] : qty <= 0 ? [] : [{ ...l, qty: cap(l.p, qty) }])));

  async function enter(e: React.FormEvent) {
    e.preventDefault();
    const code = text.trim();
    if (!code) return;
    try { add(await api<any>(`/store/products/by-barcode/${encodeURIComponent(code)}`)); setText(''); }
    catch { if (!find.data?.products?.length) setMsg(`No product with barcode ${code} in your store.`); }
  }
  async function save() {
    setBusy(true); setMsg('');
    try {
      const bill = await api<any>('/store/pos/bills', { body: { items: lines.map((l) => ({ product_id: l.p.id, qty: l.qty })), payment_mode: mode, ...(off ? { discount: String(off) } : {}),
        ...(name.trim() ? { customer_name: name.trim() } : {}), ...(phone.length === 10 ? { customer_phone: phone } : {}), paid: mode !== 'upi' } });
      router.replace(`/store/bill?id=${bill.id}`);
    } catch (e: any) { setMsg(e.message); setBusy(false); }
  }

  return (
    <div className="page narrow">
      <div className="row-between"><h1>Billing</h1><a className="btn ghost sm" href="/store/daybook">Day book</a></div>
      <form onSubmit={enter} className="box" style={{ display: 'grid', gap: 8 }}>
        <label className="f" htmlFor="scan">Scan a barcode or search by name</label>
        <input id="scan" ref={box} className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Barcode, or 2+ letters of the name" autoComplete="off" />
        {q.length >= 2 && find.data?.products?.map((p: any) => (
          <button type="button" key={p.id} className="box line" style={{ justifyContent: 'space-between', textAlign: 'left' }} onClick={() => { add(p); setText(''); box.current?.focus(); }}>
            <span><b>{p.name}</b><span className="muted small"> · {p.kind === 'service' ? 'Service' : `Stock ${p.stock_qty}`}</span></span><b>{inr(p.price)}</b>
          </button>
        ))}
        {find.error && <Failed error={find.error} retry={find.reload} />}
      </form>
      {msg && <div className="box err" role="alert">{msg}</div>}
      <h2>Items in this bill</h2>
      {!lines.length ? <Empty text="Scan or search the first item" /> : (
        <div className="box" style={{ display: 'grid', gap: 0 }}>
          {lines.map((l, n) => (
            <div key={l.p.id} className="line" style={{ flexWrap: 'wrap', padding: '10px 0', borderTop: n ? '1px solid var(--border)' : 0 }}>
              <div style={{ flex: 1, minWidth: 160 }}><b>{l.p.name}</b><div className="muted small">{inr(l.p.price)} each</div></div>
              <div className="stepper" style={{ width: 118 }}>
                <button aria-label={`One less ${l.p.name}`} onClick={() => setQty(l.p.id, l.qty - 1)}>−</button><span aria-live="polite">{l.qty}</span><button aria-label={`One more ${l.p.name}`} onClick={() => setQty(l.p.id, l.qty + 1)}>+</button>
              </div>
              <b style={{ minWidth: 90, textAlign: 'right' }}>{inr(Number(l.p.price) * l.qty)}</b>
            </div>
          ))}
        </div>
      )}
      {!!lines.length && (<>
        <div className="box" style={{ display: 'grid', gap: 12 }}>
          <div><label className="f" htmlFor="disc">Discount (₹, optional)</label><input id="disc" className="input" inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value.replace(/[^\d.]/g, ''))} /></div>
          <div><span className="f">Payment</span><div className="chips">{MODES.map(([v, l]) => <button key={v} type="button" className={`chip ${mode === v ? 'on' : ''}`} onClick={() => setMode(v)}>{l}</button>)}</div></div>
          <div className="acts" style={{ alignItems: 'end' }}>
            <div style={{ flex: 1, minWidth: 160 }}><label className="f" htmlFor="cn">Customer name (optional)</label><input id="cn" className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div style={{ flex: 1, minWidth: 140 }}><label className="f" htmlFor="cp">Mobile (optional)</label><input id="cp" className="input" inputMode="numeric" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} /></div>
          </div>
        </div>
        <div className="box" style={{ display: 'grid', gap: 6 }}>
          <div className="row-between"><span className="muted">Items</span><span>{inr(total)}</span></div>
          {off > 0 && <div className="row-between"><span className="muted">Discount</span><span>− {inr(off)}</span></div>}
          <div className="row-between"><b>Total</b><b style={{ fontSize: 26 }}>{inr(total - off)}</b></div>
        </div>
        <button className="btn gold block" disabled={busy} onClick={save}>{busy ? 'Saving…' : `Save and make the bill · ${inr(total - off)}`}</button>
        <button className="btn danger block" onClick={() => setLines([])}>Clear bill</button>
      </>)}
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Pos /></Shell>; }
