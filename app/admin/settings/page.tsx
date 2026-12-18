'use client';
import { useEffect, useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Failed, Loading } from '@/components/market';
import { api } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** Where distributors pay the company, and the two-person rule for commission payouts. */
function Settings() {
  const q = useGet<any>('/admin/settings');
  const cs = useGet<any>('/admin/commission/settlements');
  const [upi, setUpi] = useState('');
  const [payee, setPayee] = useState('');
  const [dual, setDual] = useState(false);
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  useEffect(() => { if (q.data) { setUpi(q.data.upi_id ?? ''); setPayee(q.data.payee ?? ''); } }, [q.data]);
  useEffect(() => { if (cs.data) setDual(!!cs.data.dual_control); }, [cs.data]);
  async function save() { setBusy(true); try { await api('/admin/settings', { method: 'PUT', body: { company_upi_id: upi, ...(payee ? { company_payee: payee } : {}) } }); say('Saved'); q.reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(false); } }
  async function toggle(v: boolean) { setDual(v); try { await api('/admin/commission/settings', { method: 'PUT', body: { settlement_dual_control: v } }); say(v ? 'Two-person rule is on' : 'Two-person rule is off'); } catch (e: any) { setDual(!v); say(e.message, true); } }
  if (q.error) return <div className="page narrow"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page narrow"><Loading /></div>;
  return (
    <div className="page narrow">
      {flash}
      <h1>Settings</h1>
      <div className="box" style={{ display: 'grid', gap: 10 }}>
        <h2 style={{ margin: 0 }}>Company UPI</h2>
        <span className="muted small">Distributors pay subscription fees here. Check every UTR against this account.</span>
        <div><label className="f" htmlFor="up">UPI id</label><input id="up" className="input" value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="company@bank" /></div>
        <div><label className="f" htmlFor="pn">Payee name</label><input id="pn" className="input" value={payee} onChange={(e) => setPayee(e.target.value)} /></div>
        <button className="btn" style={{ justifySelf: 'start' }} disabled={busy} onClick={save}>Save</button>
      </div>
      <div className="box" style={{ display: 'grid', gap: 6 }}>
        <h2 style={{ margin: 0 }}>Commission payouts</h2>
        <label className="check"><input type="checkbox" checked={dual} onChange={(e) => toggle(e.target.checked)} />Two-person rule</label>
        <span className="muted small">A different admin must confirm that a statement was paid.</span>
      </div>
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Settings /></Shell>; }
