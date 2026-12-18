'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Shell } from '@/components/Shell';
import { Empty, Picture, Qty } from '@/components/market';
import { api, inr } from '@/lib/api';
import { cartTotal, clearCart, setCartQty, useCart } from '@/lib/cart';
import { useGet } from '@/lib/hooks';

function Basket() {
  const cart = useCart();
  const me = useGet<any>('/customer/me');
  const store = useGet<any>(cart.store_id ? `/customer/stores/${cart.store_id}` : null);
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [method, setMethod] = useState<'cod' | 'upi'>('cod');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<any>(null);
  useEffect(() => { if (me.data?.address) setAddress((a) => a || me.data.address); }, [me.data]);
  const s = store.data?.store;
  const subtotal = cartTotal(cart);
  const fee = s && s.delivery_enabled ? (s.free_delivery_above && subtotal >= Number(s.free_delivery_above) ? 0 : Number(s.delivery_fee)) : 0;

  async function place() {
    setError(''); setBusy(true);
    try {
      const r = await api<any>('/customer/orders', { body: { retailer_id: cart.store_id, items: cart.lines.map((l) => ({ product_id: l.product_id, qty: l.qty })), payment_method: method, address: address.trim(),
        ...(me.data?.lat != null ? { lat: me.data.lat, lng: me.data.lng } : {}), ...(note.trim() ? { note: note.trim() } : {}) } });
      clearCart(); setDone(r); window.scrollTo(0, 0);
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  }

  if (done) return (
    <div className="page narrow">
      <div className="box" style={{ textAlign: 'center', display: 'grid', gap: 10, padding: 32 }} role="status">
        <div style={{ fontSize: 56 }}>✅</div>
        <h1>Order placed</h1>
        <div className="muted">Order #{done.id} · {inr(done.total)} · {done.payment_method === 'cod' ? 'Cash on delivery' : 'UPI'}</div>
        {done.upi_link && <><a className="btn gold" href={done.upi_link}>Pay with a UPI app</a><div className="muted small">The pay button works on a phone with a UPI app installed.</div></>}
        <Link className="btn" href={`/market/orders/view?id=${done.id}`}>Track order</Link>
        <Link className="btn ghost" href="/market">Continue shopping</Link>
      </div>
    </div>
  );
  if (!cart.lines.length) return <div className="page"><Empty text="Your basket is empty." /><Link className="btn" href="/market">Start shopping</Link></div>;
  const under = s ? Number(s.min_order) - subtotal : 0;
  return (
    <div className="page narrow">
      <div className="row-between"><h1>🏬 {cart.store_name}</h1><button className="btn danger sm" onClick={() => { if (window.confirm('Empty the basket?')) clearCart(); }}>Empty basket</button></div>
      <div className="box" style={{ display: 'grid', gap: 14 }}>
        {cart.lines.map((l) => (
          <div key={l.product_id} className="line" style={{ flexWrap: 'wrap' }}>
            <div className="thumb"><Picture src={l.image_url} alt={l.name} /></div>
            <div style={{ flex: 1, minWidth: 140 }}><b>{l.name}</b><div className="muted small">{inr(l.price)} per {l.unit}</div>{l.qty >= l.max && <div className="low">Only {l.max} available</div>}</div>
            <div style={{ width: 110 }}><Qty qty={l.qty} label={l.name} onChange={(n) => setCartQty({ id: cart.store_id!, name: cart.store_name }, { id: l.product_id, name: l.name, price: l.price, unit: l.unit, image_url: l.image_url, stock_qty: l.max }, n)} /></div>
            <b style={{ minWidth: 90, textAlign: 'right' }}>{inr(l.price * l.qty)}</b>
          </div>
        ))}
      </div>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <div><label className="f" htmlFor="addr">Delivery address</label><textarea id="addr" className="input" rows={3} value={address} onChange={(e) => setAddress(e.target.value)} maxLength={255} /></div>
        <div><label className="f" htmlFor="note">Note for the store (optional)</label><input id="note" className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></div>
        <label className="check"><input type="radio" checked={method === 'cod'} onChange={() => setMethod('cod')} />Cash on delivery</label>
        {s?.accepts_upi && <label className="check"><input type="radio" checked={method === 'upi'} onChange={() => setMethod('upi')} />UPI</label>}
      </div>
      <div className="box" style={{ display: 'grid', gap: 6 }}>
        <div className="row-between"><span className="muted">Items total</span><span>{inr(subtotal)}</span></div>
        <div className="row-between"><span className="muted">Delivery fee</span><span>{fee ? inr(fee) : 'Free'}</span></div>
        <div className="row-between"><b>To pay</b><b style={{ fontSize: 20 }}>{inr(subtotal + fee)}</b></div>
      </div>
      {under > 0 && <div className="box err">The minimum order here is {inr(s.min_order)}. Add {inr(under)} more.</div>}
      {s && !s.open_now && <div className="box err">This store is closed right now.</div>}
      {store.error && <div className="box err">{store.error.message}</div>}
      {error && <div className="box err" role="alert">{error}</div>}
      <button className="btn gold block" disabled={busy || !s || !s.open_now || under > 0 || address.trim().length < 3} onClick={place}>{busy ? 'Placing order…' : `Place order · ${inr(subtotal + fee)}`}</button>
    </div>
  );
}
export default function Page() { return <Shell roles={['customer']}><Basket /></Shell>; }
