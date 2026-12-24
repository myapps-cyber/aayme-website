'use client';
import Link from 'next/link';
import { PasswordInput } from '@/components/PasswordInput';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, getSession, openSession, ROLE_HOME, safeNext } from '@/lib/api';
import { askPlace } from '@/lib/hooks';
import { SiteFooter } from '@/components/SiteFooter';

/** Customer sign-up. A store's link opens it as /register?store=CODE, which adds the new customer to that store. */
export default function Register() {
  const router = useRouter();
  const [f, setF] = useState<Record<string, string>>({});
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [store, setStore] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const digits = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value.replace(/\D/g, '') }));

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('store') ?? '';
    const ok = /^[A-Za-z0-9]{4,12}$/.test(code) ? code.toUpperCase() : '';
    const s = getSession();
    if (s) { router.replace(s.role === 'customer' && ok ? `/market?join=${ok}` : ROLE_HOME[s.role] ?? '/'); return; }
    setStore(ok);
  }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const r = await api<any>('/customer/register', { auth: false, body: {
        name: f.name?.trim(), phone: f.phone, password: f.password, email: f.email?.trim(),
        ...(f.address?.trim() ? { address: f.address.trim() } : {}), ...(f.pincode ? { pincode: f.pincode } : {}), ...(pos ?? {}), ...(store ? { store_code: store } : {}),
      } });
      openSession({ id: r.id, role: 'customer', access_token: r.access_token, refresh_token: r.refresh_token });
      router.replace(safeNext(new URLSearchParams(window.location.search).get('next')) ?? '/market');
    } catch (err: any) { setError(err.message); } finally { setBusy(false); }
  }
  return (
    <>
      <header className="hdr"><div className="container row"><Link href="/" className="brand"><img src="/logo-wordmark-white.png" alt="AAYME" /></Link><nav><Link href="/login" className="navbtn">Sign in</Link></nav></div></header>
      <main className="container">
        <form className="page narrow" style={{ margin: '24px auto', maxWidth: 440 }} onSubmit={submit}>
          <h1>Create your account</h1>
          <div className="muted">Shop from stores near you. Business accounts (retailers and distributors) are created by the AAYME team or your distributor.</div>
          {store && <div className="box"><b>You are joining a store</b><div className="muted small">After you sign up it is added to your stores and pinned on your home page.</div></div>}
          <div><label className="f" htmlFor="n">Your name</label><input id="n" className="input" autoComplete="name" value={f.name ?? ''} onChange={set('name')} required minLength={2} /></div>
          <div><label className="f" htmlFor="p">Mobile number</label><input id="p" className="input" inputMode="numeric" autoComplete="tel-national" maxLength={10} pattern="\d{10}" title="10-digit mobile number" value={f.phone ?? ''} onChange={digits('phone')} required /></div>
          <div><label className="f" htmlFor="pw">Password (8 or more characters)</label><PasswordInput id="pw" className="input" autoComplete="new-password" minLength={8} value={f.password ?? ''} onChange={set('password')} required /></div>
          <div><label className="f" htmlFor="e">Email</label><input id="e" className="input" type="email" autoComplete="email" value={f.email ?? ''} onChange={set('email')} required /><div className="muted small" style={{ marginTop: 4 }}>We email you a code if you forget your password or sign in with a code.</div></div>
          <div><label className="f" htmlFor="a">Address</label><textarea id="a" className="input" rows={2} maxLength={255} value={f.address ?? ''} onChange={set('address')} /></div>
          <div><label className="f" htmlFor="pin">Pincode</label><input id="pin" className="input" inputMode="numeric" maxLength={6} value={f.pincode ?? ''} onChange={digits('pincode')} /></div>
          <button type="button" className="btn ghost" onClick={async () => setPos(await askPlace())}>{pos ? '📍 Location added' : 'Use my current location'}</button>
          {error && <div className="err" role="alert">{error}</div>}
          <button className="btn block" disabled={busy}>{busy ? 'Creating…' : 'Sign up'}</button>
          <div className="muted small">By signing up you agree to the <Link href="/terms"><u>terms of use</u></Link> and <a href="/privacy"><u>privacy policy</u></a>.</div>
        </form>
      </main>
      <SiteFooter />
    </>
  );
}
