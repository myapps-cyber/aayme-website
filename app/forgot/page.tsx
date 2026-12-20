'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, openSession, ROLE_HOME } from '@/lib/api';
import { SiteFooter } from '@/components/SiteFooter';

export default function Forgot() {
  const router = useRouter();
  const [who, setWho] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [sent, setSent] = useState(false);
  const [needTotp, setNeedTotp] = useState(false);
  const [totp, setTotp] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: string; ok?: boolean } | null>(null);

  async function send() {
    setBusy(true); setMsg(null);
    try { await api('/auth/otp/request', { auth: false, body: { identifier: who.trim(), purpose: 'reset' } }); setSent(true); setMsg({ t: 'If this account exists, a 6-digit code was sent to its mobile and email.', ok: true }); }
    catch (e: any) { setMsg({ t: e.message }); } finally { setBusy(false); }
  }
  async function reset() {
    if (password !== again) return setMsg({ t: 'The two passwords do not match' });
    setBusy(true); setMsg(null);
    try {
      const r = await api<any>('/auth/otp/verify', { auth: false, body: { identifier: who.trim(), purpose: 'reset', code, new_password: password, ...(totp ? { totp } : {}) } });
      const role = openSession({ id: r.id, role: r.role, access_token: r.access_token, refresh_token: r.refresh_token });
      router.replace(ROLE_HOME[role]);
    } catch (e: any) { if (e.code === 'TOTP_REQUIRED') setNeedTotp(true); setMsg({ t: e.message }); } finally { setBusy(false); }
  }
  return (
    <>
      <header className="hdr"><div className="container row"><Link href="/" className="brand"><img src="/logo-wordmark-white.png" alt="AAYME" /></Link><nav><Link href="/login" className="navbtn">Sign in</Link></nav></div></header>
      <main className="container">
        <form className="page narrow" style={{ margin: '24px auto', maxWidth: 440 }} onSubmit={(e) => { e.preventDefault(); if (sent) reset(); else send(); }}>
          <h1>Forgot password</h1>
          <div className="muted">Enter your mobile number or email. We send a 6-digit code to reset your password.</div>
          <div><label className="f" htmlFor="w">Mobile number or email</label><input id="w" className="input" autoComplete="username" value={who} onChange={(e) => { setWho(e.target.value); setSent(false); }} required minLength={5} /></div>
          {sent && (<>
            <div><label className="f" htmlFor="c">6-digit code</label><input id="c" className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="\d{6}" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} required /></div>
            <div><label className="f" htmlFor="p">New password (8 or more characters)</label><input id="p" className="input" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
            <div><label className="f" htmlFor="p2">New password again</label><input id="p2" className="input" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required /></div>
            {needTotp && <div><label className="f" htmlFor="t">Authenticator code</label><input id="t" className="input" inputMode="numeric" maxLength={6} value={totp} onChange={(e) => setTotp(e.target.value.replace(/\D/g, ''))} required /></div>}
          </>)}
          {msg && <div className={msg.ok ? 'box' : 'err'} role="alert">{msg.t}</div>}
          <button className="btn block" disabled={busy}>{busy ? 'Please wait…' : sent ? 'Set new password and sign in' : 'Send me a code'}</button>
          {sent && <button type="button" className="btn ghost" disabled={busy} onClick={send}>Send the code again</button>}
        </form>
      </main>
      <SiteFooter />
    </>
  );
}
