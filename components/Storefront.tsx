'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { browsePath, getSession, logout, PLAY_URL, ROLE_HOME } from '@/lib/api';
import { cartCount, useCart } from '@/lib/cart';
import { useGet } from '@/lib/hooks';
import { clearPlace, locateMe, placeQuery, setPincode, usePlace } from '@/lib/place';
import { SiteFooter } from './SiteFooter';

/** Where to send someone to sign in and come back to the page they were on. */
export const signInHref = (to: string) => `/login?next=${encodeURIComponent(to)}`;

function Location() {
  const place = usePlace();
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState('');
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [open]);
  const label = place?.pincode ? place.pincode : place?.lat != null ? 'Near me' : 'Select location';
  return (
    <div className="sf-loc" ref={box}>
      <button type="button" className="sf-locbtn" aria-expanded={open} onClick={() => setOpen((o) => !o)}><span aria-hidden="true">📍</span><span><small>Deliver to</small><b>{label}</b></span></button>
      {open && (
        <div className="sf-pop" role="dialog" aria-label="Choose your location">
          <b>Find stores near you</b>
          <form onSubmit={(e) => { e.preventDefault(); if (/^\d{6}$/.test(pin)) { setPincode(pin); setOpen(false); setMsg(''); } else setMsg('Enter a 6-digit pincode.'); }} className="sf-row">
            <input className="input" inputMode="numeric" maxLength={6} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} placeholder="6-digit pincode" aria-label="Pincode" />
            <button className="btn sm">Apply</button>
          </form>
          <button type="button" className="btn ghost sm block" onClick={async () => { setMsg(''); if (await locateMe()) setOpen(false); else setMsg('Allow location in your browser, or type a pincode.'); }}>Use my current location</button>
          {place && <button type="button" className="sf-clear" onClick={() => { clearPlace(); setOpen(false); }}>Clear location</button>}
          {msg && <div className="err small" role="alert">{msg}</div>}
        </div>
      )}
    </div>
  );
}

function Menu() {
  const place = usePlace();
  const cat = useGet<any>(`${browsePath()}/catalog`, placeQuery(place));
  const list: any[] = cat.data?.categories ?? [];
  return (
    <nav className="sf-menu" aria-label="Categories">
      <div className="container sf-menurow">
        <Link href="/market/category">☰ All</Link>
        {list.slice(0, 12).map((c) => (
          <div key={c.name} className="sf-item">
            <Link href={`/market/category?name=${encodeURIComponent(c.name)}`}>{c.name}</Link>
            {!!c.sub_categories.length && (
              <div className="sf-drop">
                {c.sub_categories.slice(0, 10).map((s: any) => <Link key={s.name} href={`/market/category?name=${encodeURIComponent(c.name)}&sub=${encodeURIComponent(s.name)}`}>{s.name}</Link>)}
              </div>
            )}
          </div>
        ))}
        <Link href="/market#stores" className="sf-end">Stores near you</Link>
      </div>
    </nav>
  );
}

/** The public shop front: anyone can browse; ordering needs a customer sign-in. Used by the home page and the shopping pages. */
export function Storefront({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [role, setRole] = useState<string | null>(null);
  const [text, setText] = useState('');
  const count = cartCount(useCart());
  useEffect(() => {
    setRole(getSession()?.role ?? null);
    setText(new URLSearchParams(window.location.search).get('q') ?? '');
  }, []);
  const here = () => (typeof window === 'undefined' ? '/market' : window.location.pathname + window.location.search);
  return (
    <>
      <div className="sf-top"><div className="container sf-toprow">
        <span>Order from stores near you</span>
        <span className="sf-toplinks">
          <Link href="/business">For retailers &amp; distributors</Link>
          <Link href="/shop">Wholesale catalogue</Link>
          {!!PLAY_URL && <a href={PLAY_URL} rel="noreferrer">Get the app</a>}
        </span>
      </div></div>
      <header className="hdr sf-hdr">
        <div className="container row sf-row">
          <Link href="/" className="brand"><img src="/logo-wordmark-white.png" alt="AAYME" /></Link>
          <Location />
          <form className="search sf-search" role="search" {...({ toolname: 'search_products_and_stores', tooldescription: 'Search AAYME for products and local stores near you. Public data; no sign-in needed.' } as Record<string, string>)} onSubmit={(e) => { e.preventDefault(); const q = text.trim(); router.push(q ? `/market?q=${encodeURIComponent(q)}` : '/market'); }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Search for products and stores near you" aria-label="Search products and stores" />
            <button className="go" aria-label="Search"><svg style={{ display: 'block', position: 'static' }} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg></button>
          </form>
          <nav className="sf-acts">
            {role === null && <><Link href={signInHref(here())}>Sign in</Link><Link href="/register" className="sf-join">Sign up</Link></>}
            {role === 'customer' && (
              <details className="sf-acct"><summary>My account ▾</summary>
                <div>
                  <Link href="/market/orders">My orders</Link>
                  <Link href="/market/notifications">Offers for you</Link>
                  <Link href="/market/account">Account</Link>
                  <Link href="/files">My files</Link>
                  <Link href="/account">Account and security</Link>
                  <button onClick={logout}>Sign out</button>
                </div>
              </details>
            )}
            {role && role !== 'customer' && <><Link href={ROLE_HOME[role] ?? '/login'}>My dashboard</Link><button onClick={logout}>Sign out</button></>}
            <Link href="/market/basket" aria-label={`Basket, ${count} items`}>🛒<span className="lbl"> Basket</span>{!!count && <span className="badge">{count}</span>}</Link>
          </nav>
        </div>
      </header>
      <Menu />
      <main className="container" style={{ paddingBottom: 56 }}>{children}</main>
      <SiteFooter />
    </>
  );
}
