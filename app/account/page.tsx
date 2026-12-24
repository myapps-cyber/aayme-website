'use client';
import { useState } from 'react';
import { PasswordInput } from '@/components/PasswordInput';
import { Shell, useFlash } from '@/components/Shell';
import { Failed, Loading } from '@/components/market';
import { api, apiBlob, getSession, logout } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const when = (v: string) => new Date(v).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
const device = (ua?: string | null) => { const s = ua ?? ''; const os = /Android/i.test(s) ? 'Android' : /iPhone|iPad/i.test(s) ? 'iPhone / iPad' : /Windows/i.test(s) ? 'Windows' : /Mac OS/i.test(s) ? 'Mac' : /Linux/i.test(s) ? 'Linux' : 'Unknown device'; const br = /Edg\//.test(s) ? 'Edge' : /Chrome\//.test(s) ? 'Chrome' : /Firefox\//.test(s) ? 'Firefox' : /Safari\//.test(s) ? 'Safari' : /okhttp|Expo/i.test(s) ? 'AAYME app' : ''; return `${br ? br + ' on ' : ''}${os}`; };

/** Account and security for every signed-in person: contact details, password, devices, sign-in history, data download and account deletion. */
function Account() {
  const me = useGet<any>('/me');
  const sessions = useGet<any>('/me/sessions');
  const history = useGet<any>('/me/login-history');
  const [flash, say] = useFlash();
  const [pw, setPw] = useState({ cur: '', next: '', again: '' });
  const [mail, setMail] = useState({ email: '', password: '' });
  const [tf, setTf] = useState({ password: '', code: '', sent: false });
  const [del, setDel] = useState({ open: false, password: '' });
  const [busy, setBusy] = useState('');
  const s = getSession();

  async function run(key: string, fn: () => Promise<void>) { setBusy(key); try { await fn(); } catch (e: any) { say(e.message, true); } finally { setBusy(''); } }
  const changePassword = (e: React.FormEvent) => { e.preventDefault(); if (pw.next !== pw.again) { say('The two new passwords are not the same', true); return; }
    run('pw', async () => { const r = await api('/me/password', { method: 'PUT', body: { current_password: pw.cur, new_password: pw.next, refresh_token: s?.refresh_token } }); setPw({ cur: '', next: '', again: '' }); say(r.signed_out_elsewhere ? `Password changed. ${r.signed_out_elsewhere} other sign-in(s) were signed out.` : 'Password changed'); sessions.reload(); }); };
  const changeEmail = (e: React.FormEvent) => { e.preventDefault();
    run('mail', async () => { await api('/me/email', { method: 'PUT', body: { email: mail.email, password: mail.password } }); setMail({ email: '', password: '' }); say('Email saved. We sent a code to confirm it.'); me.reload(); }); };
  const download = () => run('export', async () => { const blob = await apiBlob('/me/export'); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'aayme-data-export.json'; a.click(); });
  const sendTfCode = (e: React.FormEvent) => { e.preventDefault();
    run('tf', async () => { await api('/me/2fa/code', { body: { password: tf.password } }); setTf({ ...tf, sent: true }); say('We emailed you a 6-digit code.'); }); };
  const setTwoFactor = (enabled: boolean) => (e: React.FormEvent) => { e.preventDefault();
    run('tf', async () => { await api('/me/2fa', { method: 'PUT', body: { enabled, password: tf.password, code: tf.code.trim() } }); setTf({ password: '', code: '', sent: false }); say(enabled ? 'Sign-in codes are on.' : 'Sign-in codes are off.'); me.reload(); }); };
  const signOutOthers = () => run('others', async () => { const r = await api('/me/sessions/revoke-others', { body: { refresh_token: s?.refresh_token } }); say(`${r.revoked} other sign-in(s) signed out`); sessions.reload(); });
  const revoke = (id: string) => run('s' + id, async () => { await api(`/me/sessions/${id}`, { method: 'DELETE' }); say('Signed out'); sessions.reload(); });
  const deleteAccount = (e: React.FormEvent) => { e.preventDefault(); if (!window.confirm('Delete your account? Your personal details are removed and this cannot be undone.')) return;
    run('del', async () => { await api('/me', { method: 'DELETE', body: { password: del.password } }); logout(); }); };

  if (me.error) return <div className="page narrow"><Failed error={me.error} retry={me.reload} /></div>;
  if (!me.data) return <div className="page narrow"><Loading /></div>;
  const u = me.data;
  return (
    <div className="page narrow" style={{ display: 'grid', gap: 16 }}>
      <h1>Account and security</h1>
      {flash}
      <section className="box" style={{ display: 'grid', gap: 4 }}>
        <b>{u.name}</b>
        <span className="muted">{u.phone} · {String(u.role).replace('_', ' ')}</span>
        <span className="muted">{u.email ? <>{u.email} {u.email_verified ? <span className="tag ok">Confirmed</span> : <span className="tag">Not confirmed</span>}</> : <b style={{ color: 'var(--danger)' }}>No email yet: you cannot get sign-in or reset codes</b>}</span>
      </section>

      <form className="box" onSubmit={changeEmail} style={{ display: 'grid', gap: 10 }}>
        <b>{u.email ? 'Change email' : 'Add your email'}</b>
        <span className="muted small">Codes for “sign in with a code” and “forgot password” are sent here.</span>
        <input className="input" type="email" placeholder="you@example.com" autoComplete="email" value={mail.email} onChange={(e) => setMail({ ...mail, email: e.target.value })} required aria-label="New email" />
        <PasswordInput className="input" placeholder="Your password" autoComplete="current-password" value={mail.password} onChange={(e) => setMail({ ...mail, password: e.target.value })} required aria-label="Your password" />
        <button className="btn" disabled={busy === 'mail'} style={{ justifySelf: 'start' }}>{busy === 'mail' ? 'Saving…' : 'Save email'}</button>
      </form>

      <form className="box" onSubmit={u.email_2fa ? setTwoFactor(false) : tf.sent ? setTwoFactor(true) : sendTfCode} style={{ display: 'grid', gap: 10 }}>
        <b>Sign-in code by email {u.email_2fa ? <span className="tag ok">On</span> : <span className="tag">Off</span>}</b>
        {u.email_2fa_locked
          ? <span className="muted small">This is always on for company accounts: after your password we email a 6-digit code.</span>
          : <>
            <span className="muted small">{u.email_2fa ? 'After your password we email a 6-digit code, so a stolen password alone cannot open your account.' : 'Add a second step: after your password we email a 6-digit code. Recommended for distributors and retailers.'}</span>
            {!u.email_verified && !u.email_2fa
              ? <span className="muted small"><b>Confirm your email first.</b> The codes are sent there.</span>
              : <>
                <PasswordInput className="input" placeholder="Your password" autoComplete="current-password" value={tf.password} onChange={(e) => setTf({ ...tf, password: e.target.value })} required aria-label="Your password" />
                {(tf.sent || u.email_2fa) && <input className="input" inputMode="numeric" maxLength={6} placeholder="6-digit code from your email" autoComplete="one-time-code" value={tf.code} onChange={(e) => setTf({ ...tf, code: e.target.value.replace(/\D/g, '') })} required aria-label="Emailed code" />}
                <div className="acts">
                  {u.email_2fa && !tf.sent && <button type="button" className="btn ghost" disabled={busy === 'tf' || !tf.password} onClick={sendTfCode as any}>Email me a code to turn it off</button>}
                  {(tf.sent || !u.email_2fa) && <button className="btn" disabled={busy === 'tf'}>{busy === 'tf' ? 'Please wait…' : u.email_2fa ? 'Turn off' : tf.sent ? 'Turn on' : 'Email me a code'}</button>}
                </div>
              </>}
          </>}
      </form>

      <form className="box" onSubmit={changePassword} style={{ display: 'grid', gap: 10 }}>
        <b>Change password</b>
        <PasswordInput className="input" placeholder="Current password" autoComplete="current-password" value={pw.cur} onChange={(e) => setPw({ ...pw, cur: e.target.value })} required aria-label="Current password" />
        <PasswordInput className="input" placeholder="New password (8 or more characters)" autoComplete="new-password" minLength={8} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required aria-label="New password" />
        <PasswordInput className="input" placeholder="New password again" autoComplete="new-password" minLength={8} value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} required aria-label="New password again" />
        <button className="btn" disabled={busy === 'pw'} style={{ justifySelf: 'start' }}>{busy === 'pw' ? 'Saving…' : 'Change password'}</button>
        <span className="muted small">Other devices are signed out when you change it.</span>
      </form>

      <section className="box" style={{ display: 'grid', gap: 8 }}>
        <span className="row-between"><b>Where you are signed in</b><button className="btn ghost sm" onClick={signOutOthers} disabled={busy === 'others'}>Sign out everywhere else</button></span>
        {sessions.error ? <Failed error={sessions.error} retry={sessions.reload} /> : !sessions.data ? <Loading /> : !sessions.data.sessions.length ? <span className="muted">No other sign-ins.</span>
          : sessions.data.sessions.map((x: any) => (
            <div key={x.id} className="row-between" style={{ borderTop: '1px solid var(--border)', paddingTop: 8, gap: 10, flexWrap: 'wrap' }}>
              <span><b>{device(x.device)}</b><br /><span className="muted small">{x.ip ?? 'unknown address'} · last used {when(x.last_active_at)}</span></span>
              <button className="btn ghost sm" onClick={() => revoke(x.id)} disabled={busy === 's' + x.id}>Sign out</button>
            </div>))}
      </section>

      <section className="box" style={{ display: 'grid', gap: 8 }}>
        <b>Recent sign-ins</b>
        {history.error ? <Failed error={history.error} retry={history.reload} /> : !history.data ? <Loading /> : !history.data.entries.length ? <span className="muted">Nothing yet.</span>
          : history.data.entries.slice(0, 12).map((h: any) => (
            <div key={h.id} className="row-between small" style={{ borderTop: '1px solid var(--border)', paddingTop: 6, gap: 10, flexWrap: 'wrap' }}>
              <span>{h.ok ? <span className="tag ok">Signed in</span> : <span className="tag bad">{h.event === 'auth.login_locked' ? 'Locked' : 'Failed'}</span>} <span className="muted">{device(h.device)} · {h.ip ?? 'unknown'}</span></span>
              <span className="muted">{when(h.at)}</span>
            </div>))}
        <span className="muted small">See a sign-in you do not recognise? Change your password now.</span>
      </section>

      <section className="box" style={{ display: 'grid', gap: 8 }}>
        <b>Your data</b>
        <span className="muted small">Download a copy of what AAYME holds about you.</span>
        <button className="btn ghost sm" style={{ justifySelf: 'start' }} onClick={download} disabled={busy === 'export'}>Download my data</button>
      </section>

      {u.role !== 'admin' && (
        <section className="box" style={{ display: 'grid', gap: 8, borderColor: '#d93a5555' }}>
          <b>Delete my account</b>
          <span className="muted small">Your name, contact details and password are removed. Orders and bills are kept for the other party’s records. You cannot delete while money is owed or an order is open.</span>
          {!del.open ? <button className="btn ghost sm" style={{ justifySelf: 'start', color: 'var(--danger)', borderColor: 'var(--danger)' }} onClick={() => setDel({ ...del, open: true })}>Delete my account…</button> : (
            <form onSubmit={deleteAccount} style={{ display: 'grid', gap: 8 }}>
              <PasswordInput className="input" placeholder="Your password" autoComplete="current-password" value={del.password} onChange={(e) => setDel({ ...del, password: e.target.value })} required aria-label="Your password" />
              <span style={{ display: 'flex', gap: 8 }}><button className="btn" style={{ background: 'var(--danger)' }} disabled={busy === 'del'}>Delete for good</button><button type="button" className="btn ghost" onClick={() => setDel({ open: false, password: '' })}>Cancel</button></span>
            </form>)}
        </section>)}
    </div>
  );
}
export default function Page() { return <Shell roles={['customer', 'retailer', 'distributor', 'employee', 'admin']}><Account /></Shell>; }
