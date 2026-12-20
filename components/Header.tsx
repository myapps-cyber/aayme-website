'use client';
import Link from 'next/link';
import { logout, ROLE_HOME } from '@/lib/api';

export function Header({ query, onQuery, cartCount, onCart, active, publicRole }: { query?: string; onQuery?: (v: string) => void; cartCount?: number; onCart?: () => void; active: 'shop' | 'orders'; publicRole?: string }) {
  return (
    <header className="hdr">
      <div className="container row">
        <Link href="/shop" className="brand"><img src="/logo-wordmark-white.png" alt="AAYME" /></Link>
        {onQuery ? (
          <div className="search">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input value={query ?? ''} onChange={(e) => onQuery(e.target.value)} placeholder="Search for products, brands and more" aria-label="Search products" />
            <button className="go" aria-label="Search" tabIndex={-1}><svg style={{ display: 'block', position: 'static' }} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg></button>
          </div>
        ) : <div style={{ flex: 1 }} />}
        {publicRole !== undefined ? (
          <nav>
            {publicRole ? <><Link href={ROLE_HOME[publicRole] ?? '/shop'} className="navbtn">My account</Link><button onClick={logout}>Sign out</button></> : <Link href="/login" className="navbtn">Sign in</Link>}
          </nav>
        ) : (
        <nav>
          <Link href="/store">🛍️ <span className="lbl">My online store</span></Link>
          <Link href="/shop" style={active === 'shop' ? { background: '#ffffff1f' } : undefined}>🏪 <span className="lbl">Shop</span></Link>
          <Link href="/orders" style={active === 'orders' ? { background: '#ffffff1f' } : undefined}>📦 <span className="lbl">Orders</span></Link>
          <Link href="/returns">↩️ <span className="lbl">Returns</span></Link>
          {onCart && <button onClick={onCart} aria-label="Open cart">🛒 <span className="lbl">Cart</span>{!!cartCount && <span className="badge">{cartCount}</span>}</button>}
          <button onClick={logout}>⎋ <span className="lbl">Sign out</span></button>
        </nav>
        )}
      </div>
    </header>
  );
}
