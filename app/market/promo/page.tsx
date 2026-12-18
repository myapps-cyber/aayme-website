'use client';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Storefront, signInHref } from '@/components/Storefront';
import { dayOf } from '@/components/Business';
import { Empty, Failed, Loading, Picture } from '@/components/market';
import { api, getSession, inr } from '@/lib/api';
import { setCartQty } from '@/lib/cart';
import { useGet } from '@/lib/hooks';

/** An offer a shop shared with me (by QR or link): what it is, where to buy it, and asking the seller to call me. */
function Promo({ code }: { code: string }) {
  const [role, setRole] = useState<string | null | undefined>(undefined);
  useEffect(() => { setRole(getSession()?.role ?? null); }, []);
  const q = useGet<any>(role === 'customer' ? `/customer/promo/${encodeURIComponent(code)}` : null);
  const [need, setNeed] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (role === undefined) return <div className="page narrow"><Loading /></div>;
  if (role !== 'customer') return (
    <div className="page narrow"><div className="box" style={{ display: 'grid', gap: 10 }}>
      <h1 style={{ margin: 0 }}>An offer for you</h1>
      <span>{role ? 'Offers shared with you are opened with a customer account.' : 'Sign in or create a customer account to see this offer and ask the shop to call you.'}</span>
      {!role && <div className="acts"><Link className="btn gold" href={signInHref(`/market/promo?code=${encodeURIComponent(code)}`)}>Sign in</Link><Link className="btn ghost" href={`/register?next=${encodeURIComponent(`/market/promo?code=${code}`)}`}>Create account</Link></div>}
    </div></div>
  );
  if (q.error) return <div className="page narrow"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page narrow"><Loading /></div>;
  const p = q.data; const t = p.terms;
  const canBuy = p.running && p.store && p.product && Number(p.product.stock_qty) > 0;
  function buy() {
    setCartQty({ id: p.store.id, name: p.store.name }, { id: p.product.id, name: p.product.name, price: p.product.price, unit: p.product.unit, image_url: p.image_url, stock_qty: p.product.stock_qty }, 1);
    window.location.href = '/market/basket';
  }
  async function ask() { setBusy(true); setError(''); try { await api(`/customer/promo/${encodeURIComponent(code)}/interest`, { body: need.trim() ? { need: need.trim() } : {} }); setSent(true); } catch (e: any) { setError(e.message); } finally { setBusy(false); } }
  return (
    <div className="page narrow">
      <div className="box" style={{ display: 'grid', gap: 10 }}>
        <Picture src={p.image_url} alt={p.title} />
        <h1 style={{ margin: 0 }}>{p.title}</h1>
        <div className="line" style={{ alignItems: 'baseline' }}><b style={{ fontSize: 24 }}>{inr(t.price)}</b>{!!t.mrp && t.mrp > t.price && <span className="mrp">{inr(t.mrp)}</span>}{t.discount_pct > 0 && <b style={{ color: 'var(--green)' }}>{t.discount_pct}% off</b>}</div>
        {!!t.customer_offer && <div className="box" style={{ borderColor: 'var(--green)', color: 'var(--green)' }}>{t.customer_offer}</div>}
        {!!t.description && <span>{t.description}</span>}
        {!!t.warranty && <span className="muted small">Warranty: {t.warranty}</span>}
        {!!t.return_policy && <span className="muted small">Returns: {t.return_policy}</span>}
        <span className="muted small">Offer ends {dayOf(t.valid_until)}</span>
      </div>
      {p.store && (
        <div className="box" style={{ display: 'grid', gap: 4 }}>
          <span className="muted small">Sold by</span><b>{p.store.name}</b>
          {!!p.store.address && <span className="muted small">{p.store.address}</span>}
          {!!p.recommended_by && <span className="muted small">Recommended by {p.recommended_by}</span>}
          <Link className="btn ghost sm" style={{ justifySelf: 'start' }} href={`/market/store?id=${p.store.id}`}>Open the store</Link>
        </div>
      )}
      {canBuy && <div className="box" style={{ display: 'grid', gap: 8 }}><h2 style={{ margin: 0 }}>Buy online</h2><span className="muted small">Order from the shop with home delivery. Pay cash on delivery or by UPI.</span><button className="btn gold" onClick={buy}>Buy now · {inr(p.product.price)}</button></div>}
      {!p.running ? <div className="low">This offer has ended.</div> : sent ? <div className="box" style={{ borderColor: 'var(--green)' }}>Done. The shop will call you soon on your registered mobile number.</div> : (
        <div className="box" style={{ display: 'grid', gap: 8 }}>
          <h2 style={{ margin: 0 }}>Interested?</h2>
          <span className="muted small">The shop calls you on your registered mobile number. Your number is shared only with this seller, for this offer.</span>
          <div><label className="f" htmlFor="need">Anything to tell them (optional)</label><input id="need" className="input" value={need} onChange={(e) => setNeed(e.target.value)} placeholder="For example colour, EMI, best time to call" /></div>
          {error && <div className="err small" role="alert">{error}</div>}
          <button className="btn" disabled={busy} onClick={ask}>I’m interested, call me</button>
        </div>
      )}
    </div>
  );
}
function FromUrl() { const c = (useSearchParams().get('code') ?? '').replace(/^AYR-/i, ''); return c ? <Promo key={c} code={c} /> : <div className="page narrow"><Empty text="Offer not found." /></div>; }
export default function Page() { return <Storefront><Suspense><FromUrl /></Suspense></Storefront>; }
