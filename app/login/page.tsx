'use client';
import { useEffect, useState } from 'react';
import { PasswordInput } from '@/components/PasswordInput';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ApiError, getSession, login, ROLE_HOME, safeNext } from '@/lib/api';
import { SiteFooter } from '@/components/SiteFooter';

const FEATURES = [
  ['🛒', 'Order in a few clicks', 'Search products, pick quantities and place the order with your distributor.'],
  ['💸', 'Prices that reward volume', 'Quantity discounts and your own contract prices show up automatically.'],
  ['📒', 'Khata credit or cash on delivery', 'Pay on your credit account or on delivery, and see what you owe at any time.'],
  ['🚚', 'Track every order', 'From placed to delivered, with GST invoices you can download.'],
];

export default function Landing() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [needCode, setNeedCode] = useState(false);   // admin and company staff get a 6-digit code by email
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const nextPage = () => safeNext(new URLSearchParams(window.location.search).get('next'));
  const homeOf = (role: string) => (role === 'customer' ? nextPage() : null) ?? ROLE_HOME[role] ?? '/shop';
  useEffect(() => { const s = getSession(); if (s) router.replace(homeOf(s.role)); }, [router]);  // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try { const role = await login(phone.trim(), password, code.trim() || undefined); router.replace(homeOf(role)); }
    catch (err: any) { if (err instanceof ApiError && err.code === 'TOTP_REQUIRED') setNeedCode(true); setError(err.message ?? 'Could not sign in'); } finally { setBusy(false); }
  }
  return (
    <>
    <main className="land">
      <section className="left">
        <div className="brand"><img src="/logo-wordmark-white.png" alt="AAYME" /></div>
        <h1 style={{ fontSize: 40, margin: 0, lineHeight: 1.15 }}>Your local business,<br />made simple.</h1>
        <p style={{ color: '#ffffffb3', fontSize: 17, margin: 0, maxWidth: 520 }}>One place for customers, retailers, distributors and the AAYME team: shopping, ordering, catalogue, collections and offers.</p>
        <div style={{ display: 'grid', gap: 16, marginTop: 8 }}>
          {FEATURES.map(([ic, t, d]) => (
            <div className="feat" key={t}><span className="ic">{ic}</span><div><b>{t}</b><span style={{ color: '#ffffffa6', fontSize: 14 }}>{d}</span></div></div>
          ))}
        </div>
      </section>
      <section className="right">
        <form onSubmit={submit} style={{ width: '100%', maxWidth: 380, display: 'grid', gap: 16 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 26 }}>Sign in</h2>
            <p className="muted" style={{ margin: '6px 0 0' }}>Use the phone number and password of your AAYME account. You are taken to the right area for your role.</p>
          </div>
          <div><label className="f" htmlFor="phone">Phone number</label><input id="phone" className="input" inputMode="numeric" autoComplete="username" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="10-digit mobile number" required /></div>
          <div><label className="f" htmlFor="pw">Password</label><PasswordInput id="pw" className="input" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
          {needCode && <div><label className="f" htmlFor="code">6-digit code</label><input id="code" className="input" inputMode="numeric" maxLength={6} autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} required /></div>}
          {error && <div className="err" role="alert">{error}</div>}
          <button className="btn block" disabled={busy || !phone || !password}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <Link href="/forgot" className="small" style={{ fontWeight: 700 }}>Forgot password?</Link>
          <p className="muted small" style={{ margin: 0 }}>Shopping from a local store? <Link href={`/register${typeof window !== 'undefined' ? window.location.search : ''}`}><u>Create a customer account</u></Link>. Retailer and distributor accounts are created by your distributor or the AAYME team.</p>
        </form>
      </section>
    </main>
    <SiteFooter />
    </>
  );
}
