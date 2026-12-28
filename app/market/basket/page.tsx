'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Storefront, signInHref } from '@/components/Storefront';
import { Empty, FulfilmentOptions, Picture, Qty } from '@/components/market';
import { api, browsePath, getSession, inr } from '@/lib/api';
import { cartTotal, clearCart, setCartQty, useCart } from '@/lib/cart';
import { useGet } from '@/lib/hooks';

function Basket() {
  const cart = useCart();
  const [role, setRole] = useState<string | null | undefined>(undefined);   // undefined until the browser has been asked
  useEffect(() => { setRole(getSession()?.role ?? null); }, []);
  const me = useGet<any>(role === 'customer' ? '/customer/me' : null);
  const store = useGet<any>(cart.store_id ? `${browsePath()}/stores/${cart.store_id}` : null);
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [method, setMethod] = useState<'cod' | 'upi'>('cod');
  const [mode, setMode] = useState<'delivery' | 'pickup'>('delivery');   // how the customer gets the order
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<any>(null);
  useEffect(() => { if (me.data?.address) setAddress((a) => a || me.data.address); }, [me.data]);
  const s = store.data?.store;
  const offersDelivery = !!s?.delivery_enabled; const offersPickup = !!s && s.pickup_enabled !== false;
  // a shop that offers only one way leaves no choice to make
  useEffect(() => { if (s) { if (!offersDelivery && offersPickup) setMode('pickup'); else if (offersDelivery && !offersPickup) setMode('delivery'); } }, [offersDelivery, offersPickup]);  // eslint-disable-line react-hooks/exhaustive-deps
  const pickup = mode === 'pickup';
  const subtotal = cartTotal(cart);
  const fee = s && !pickup && s.delivery_enabled ? (s.free_delivery_above && subtotal >= Number(s.free_delivery_above) ? 0 : Number(s.delivery_fee)) : 0;

  async function place() {
    setError(''); setBusy(true);
    try {
      const r = await api<any>('/customer/orders', { body: { retailer_id: cart.store_id, items: cart.lines.map((l) => ({ product_id: l.product_id, qty: l.qty })), payment_method: method, fulfilment: mode, ...(pickup ? {} : { address: address.trim() }),
        ...(!pickup && me.data?.lat != null ? { lat: me.data.lat, lng: me.data.lng } : {}), ...(note.trim() ? { note: note.trim() } : {}) } });
      clearCart(); setDone(r); window.scrollTo(0, 0);
    } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  }

  if (done) return (
    <div className="page narrow">
      <div className="box" style={{ textAlign: 'center', display: 'grid', gap: 10, padding: 32 }} role="status">
        <div style={{ fontSize: 56 }}>✅</div>
        <h1>Order placed</h1>
        <div className="muted">Order #{done.id} · {inr(done.total)} · {done.payment_method === 'cod' ? (pickup ? 'Cash at pickup' : 'Cash on delivery') : 'UPI'}</div>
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
      {role === 'customer' && <div className="box" style={{ display: 'grid', gap: 12 }}>
        {offersDelivery && offersPickup && <div><b>How do you want it?</b><FulfilmentOptions delivery={!pickup} pickup={pickup} onChange={(n) => setMode(n.delivery !== !pickup ? 'delivery' : 'pickup')} /></div>}
        {pickup
          ? <div className="box" role="note">Collect your order from {cart.store_name}{s?.address ? `, ${s.address}` : ''}. There is no delivery fee.</div>
          : <div><label className="f" htmlFor="addr">Delivery address</label><textarea id="addr" className="input" rows={3} value={address} onChange={(e) => setAddress(e.target.value)} maxLength={255} /></div>}
        <div><label className="f" htmlFor="note">Note for the store (optional)</label><input id="note" className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} /></div>
        <label className="check"><input type="radio" checked={method === 'cod'} onChange={() => setMethod('cod')} />{pickup ? 'Cash at pickup' : 'Cash on delivery'}</label>
        {s?.accepts_upi && <label className="check"><input type="radio" checked={method === 'upi'} onChange={() => setMethod('upi')} />UPI</label>}
      </div>}
      <div className="box" style={{ display: 'grid', gap: 6 }}>
        <div className="row-between"><span className="muted">Items total</span><span>{inr(subtotal)}</span></div>
        <div className="row-between"><span className="muted">{pickup ? 'Pickup' : 'Delivery fee'}</span><span>{fee ? inr(fee) : 'Free'}</span></div>
        <div className="row-between"><b>To pay</b><b style={{ fontSize: 20 }}>{inr(subtotal + fee)}</b></div>
      </div>
      {under > 0 && <div className="box err">The minimum order here is {inr(s.min_order)}. Add {inr(under)} more.</div>}
      {s && !s.open_now && <div className="box err">This store is closed right now.</div>}
      {store.error && <div className="box err">{store.error.message}</div>}
      {error && <div className="box err" role="alert">{error}</div>}
      {role === null && (
        <div className="box" style={{ display: 'grid', gap: 10 }}>
          <b>Sign in to place your order</b>
          <span className="muted small">Your basket is kept. After you sign in or create an account you come straight back here.</span>
          <div className="acts"><Link className="btn gold" href={signInHref('/market/basket')}>Sign in</Link><Link className="btn ghost" href="/register?next=%2Fmarket%2Fbasket">Create account</Link></div>
        </div>
      )}
      {role && role !== 'customer' && <div className="box err">You are signed in with a business account. Orders from this basket need a customer account.</div>}
      {role === 'customer' && <button className="btn gold block" disabled={busy || !s || !s.open_now || under > 0 || (!pickup && address.trim().length < 3)} onClick={place}>{busy ? 'Placing order…' : `Place order · ${inr(subtotal + fee)}`}</button>}
    </div>
  );
}
export default function Page() { return <Storefront><Basket /></Storefront>; }
