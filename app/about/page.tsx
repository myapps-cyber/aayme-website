'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getSession, logout, ROLE_HOME } from '@/lib/api';
import { SiteFooter } from '@/components/SiteFooter';

const FEATURES: [string, string, string][] = [
  ['🛒', 'Order in a few clicks', 'Search products, pick quantities and place the order with the distributor who supplies your shop.'],
  ['🏷️', 'Rates with GST included', 'See the final rate. The invoice shows the price and GST split, and a shop without GST can ask for a plain bill.'],
  ['💸', 'Prices that reward volume', 'Quantity discounts and your own contract prices show up automatically.'],
  ['📒', 'Khata credit or cash on delivery', 'Pay on your credit account or when the order arrives, and see what you owe at any time.'],
  ['🚚', 'Track every order', 'From placed to delivered, with the sales person and the delivery person named on the order.'],
  ['🧾', 'Collections with receipts', 'Cash notes, UPI reference and receipt number are written down for every collection and visible to everyone involved.'],
];

const STEPS: [string, string, string][] = [
  ['1', 'Get your account', 'Your distributor or the AAYME team creates your account. You sign in with your phone number.'],
  ['2', 'Browse and order', 'Pick products by department, brand or price and add them to your cart.'],
  ['3', 'Pay and track', 'Choose khata or cash on delivery, then follow the order until it is delivered.'],
];

export default function Home() {
  const [role, setRole] = useState<string | null>(null);
  useEffect(() => { setRole(getSession()?.role ?? null); }, []);
  const home = role ? ROLE_HOME[role] ?? '/shop' : '/login';

  return (
    <>
      <header className="hdr">
        <div className="container row">
          <Link href="/" className="brand"><img src="/logo-wordmark-white.png" alt="AAYME" /></Link>
          <nav style={{ marginLeft: 'auto' }}>
            <a href="#features" className="hide-sm">Features</a>
            <a href="#how" className="hide-sm">How it works</a>
            <a href="#distributors" className="hide-sm">For distributors</a>
            {role ? <><Link href={home} className="navbtn">My account</Link><button onClick={logout}>Sign out</button></> : <Link href="/login" className="navbtn">Sign in</Link>}
          </nav>
        </div>
      </header>

      <section className="lhero">
        <div className="container lhero-in">
          <div>
            <div className="k">WHOLESALE, MADE SIMPLE</div>
            <h1>Everything your shop needs, from the distributors you trust.</h1>
            <p>Order from your distributors, see honest rates with GST included, pay on khata or on delivery, and track every order in one place.</p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link href={home} className="btn gold">{role ? 'Go to my account' : 'Sign in to start shopping'}</Link>
              <a href="#how" className="btn ghost" style={{ background: 'transparent', color: '#fff', borderColor: '#ffffff80' }}>How it works</a>
            </div>
            {!role && <p className="small" style={{ color: '#ffffffb3', marginTop: 14 }}>Prices are agreed between you and your distributor, so they are shown after you sign in. New here? Ask your distributor to create your account.</p>}
          </div>
          <div className="lhero-art" aria-hidden="true">
            <div className="lp">📦</div><div className="lp">🛍️</div><div className="lp">🥫</div><div className="lp">📱</div><div className="lp">👕</div><div className="lp">🧴</div>
          </div>
        </div>
      </section>

      <section id="features" className="lsec">
        <div className="container">
          <h2>Built for retailers and their distributors</h2>
          <div className="lgrid">
            {FEATURES.map(([ic, t, d]) => <div className="lcard" key={t}><div className="lic">{ic}</div><b>{t}</b><span className="muted">{d}</span></div>)}
          </div>
        </div>
      </section>

      <section id="how" className="lsec alt">
        <div className="container">
          <h2>How it works</h2>
          <div className="lgrid three">
            {STEPS.map(([n, t, d]) => <div className="lcard" key={n}><div className="lnum">{n}</div><b>{t}</b><span className="muted">{d}</span></div>)}
          </div>
        </div>
      </section>

      <section id="distributors" className="lsec">
        <div className="container">
          <h2>For distributors</h2>
          <div className="lgrid">
            {[
              ['📋', 'Your catalogue', 'Add products one by one or upload hundreds from a spreadsheet, with barcode lookup and GST-inclusive rates.'],
              ['🧑‍🤝‍🧑', 'Your team', 'Add sales and delivery people, put retailers under them, and assign orders with a delivery date.'],
              ['🏪', 'Your retailers', 'Add retailers yourself, move them between team members in bulk, and see what each one owes.'],
              ['💰', 'Your collections', 'Record cash and UPI collections with receipts, and see them in one khata per retailer.'],
            ].map(([ic, t, d]) => <div className="lcard" key={t}><div className="lic">{ic}</div><b>{t}</b><span className="muted">{d}</span></div>)}
          </div>
          <div style={{ marginTop: 22 }}><Link href={home} className="btn">{role ? 'Open my dashboard' : 'Distributor sign in'}</Link></div>
        </div>
      </section>

      <section id="customers" className="lsec alt">
        <div className="container">
          <h2>For customers</h2>
          <div className="lgrid">
            {[
              ['🛍️', 'Stores near you', 'Browse the products of local shops by category, with offers and notices from your store.'],
              ['🛒', 'Order to your door', 'Fill your basket, pay cash on delivery or by UPI, and follow the order.'],
              ['🎁', 'Offers for you', 'See the latest offers from the stores you joined.'],
            ].map(([ic, t, d]) => <div className="lcard" key={t}><div className="lic">{ic}</div><b>{t}</b><span className="muted">{d}</span></div>)}
          </div>
          <div style={{ marginTop: 22 }}><Link href={role ? home : '/register'} className="btn">{role ? 'Go to my account' : 'Create a customer account'}</Link></div>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
