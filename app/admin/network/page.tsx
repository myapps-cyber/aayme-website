'use client';
import { useEffect, useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Stats, TabBar, useAsk } from '@/components/AdminBits';
import { Empty, Failed, Loading, when } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

type Tab = 'overview' | 'rates' | 'dues' | 'payouts' | 'owners';
const TABS: [Tab, string][] = [['overview', 'Overview'], ['rates', 'Rates'], ['dues', 'Dues to check'], ['payouts', 'Payouts'], ['owners', 'Customer owner']];
const day = (d: unknown) => new Date(String(d)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function Overview() {
  const q = useGet<any>('/admin/network/summary');
  if (q.error) return <Failed error={q.error} retry={q.reload} />;
  if (!q.data) return <Loading />;
  const d = q.data;
  return (<>
    <Stats items={[['Cross-store orders', d.cross_store_orders], ['Customers with an owner', d.owned_customers], ['Company revenue', inr(d.company_revenue), 'ok'], ['Owner earnings', inr(d.owner_earnings)], ['Dues collected', inr(d.dues_collected), 'ok'], ['Dues outstanding', inr(d.dues_outstanding), Number(d.dues_outstanding) > 0 ? 'warn' : undefined]]} />
    <span className="muted small">Owner share waiting: {inr(d.owner_pending)} pending, {inr(d.owner_available)} available. {d.dues_to_check} payments to check, {d.payouts_to_send} payouts to send.</span>
    <h2>Stores that owe the most</h2>
    {!d.sellers_owing.length ? <Empty text="No store owes commission." /> : d.sellers_owing.map((s: any) => <div key={s.id} className="box row-between"><span>{s.store ?? `Retailer ${s.id}`}</span><b>{inr(s.outstanding)}</b></div>)}
  </>);
}

function Rates({ say }: { say: (m: string, bad?: boolean) => void }) {
  const q = useGet<any>('/admin/network/settings');
  const [f, setF] = useState<Record<string, string>>({});
  const [enabled, setEnabled] = useState(true);
  const [cat, setCat] = useState({ category: '', total_pct: '', owner_pct: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (q.data) { setEnabled(q.data.enabled); setF({ total_pct: String(q.data.total_pct), owner_pct: String(q.data.owner_pct), min_order: q.data.min_order, hold_days: String(q.data.hold_days), min_payout: q.data.min_payout }); } }, [q.data]);
  if (q.error) return <Failed error={q.error} retry={q.reload} />;
  if (!q.data) return <Loading />;
  const num = (k: string, label: string, w = 150) => <div key={k} style={{ width: w }}><label className="f" htmlFor={`n${k}`}>{label}</label><input id={`n${k}`} className="input" inputMode="decimal" value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value.replace(/[^\d.]/g, '') })} /></div>;
  const company = (Number(f.total_pct) - Number(f.owner_pct)).toFixed(2);
  async function save() { setBusy(true); try { await api('/admin/network/settings', { method: 'PUT', body: { enabled, total_pct: Number(f.total_pct), owner_pct: Number(f.owner_pct), min_order: f.min_order, hold_days: Number(f.hold_days), min_payout: f.min_payout } }); say('Saved'); q.reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(false); } }
  async function saveCat() { try { await api('/admin/network/rates', { method: 'PUT', body: { category: cat.category.trim(), total_pct: Number(cat.total_pct), owner_pct: Number(cat.owner_pct) } }); say('Saved'); setCat({ category: '', total_pct: '', owner_pct: '' }); q.reload(); } catch (e: any) { say(e.message, true); } }
  async function delCat(id: number) { try { await api(`/admin/network/rates/${id}`, { method: 'DELETE' }); say('Removed'); q.reload(); } catch (e: any) { say(e.message, true); } }
  return (<>
    <div className="box" style={{ display: 'grid', gap: 12 }}>
      <h2 style={{ margin: 0 }}>Default rates</h2>
      <label className="check"><input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /><span><b>Network commission on</b><br /><span className="muted small">Off: new orders carry no commission. Orders already placed keep their rates.</span></span></label>
      <div className="acts">{num('total_pct', 'Total commission %')}{num('owner_pct', 'Customer owner %')}</div>
      <span className="muted small">Company keeps {company}%. Charged on goods value without GST, delivery fee or refunds.</span>
      <div className="acts">{num('min_order', 'Minimum order (₹)')}{num('hold_days', 'Hold days', 110)}{num('min_payout', 'Minimum withdrawal (₹)')}</div>
      <button className="btn" style={{ justifySelf: 'start' }} disabled={busy} onClick={save}>Save</button>
    </div>
    <div className="box" style={{ display: 'grid', gap: 10 }}>
      <h2 style={{ margin: 0 }}>Category rates</h2>
      <span className="muted small">A product in one of these categories uses this rate instead of the default.</span>
      {q.data.categories.map((c: any) => <div key={c.id} className="row-between"><span>{c.category}: {c.total_pct}% (owner {c.owner_pct}%, company {c.company_pct}%)</span><button className="btn ghost sm" onClick={() => delCat(c.id)}>Remove</button></div>)}
      <div className="acts" style={{ alignItems: 'end' }}>
        <div><label className="f" htmlFor="cc">Category</label><input id="cc" className="input" value={cat.category} onChange={(e) => setCat({ ...cat, category: e.target.value })} /></div>
        <div style={{ width: 100 }}><label className="f" htmlFor="ct">Total %</label><input id="ct" className="input" inputMode="decimal" value={cat.total_pct} onChange={(e) => setCat({ ...cat, total_pct: e.target.value.replace(/[^\d.]/g, '') })} /></div>
        <div style={{ width: 100 }}><label className="f" htmlFor="co">Owner %</label><input id="co" className="input" inputMode="decimal" value={cat.owner_pct} onChange={(e) => setCat({ ...cat, owner_pct: e.target.value.replace(/[^\d.]/g, '') })} /></div>
        <button className="btn sm" disabled={!cat.category.trim() || !cat.total_pct || !cat.owner_pct} onClick={saveCat}>Save category rate</button>
      </div>
    </div>
  </>);
}

function Dues({ say }: { say: (m: string, bad?: boolean) => void }) {
  const q = useGet<any>('/admin/network/dues-payments', { status: 'pending' });
  async function decide(p: any, d: 'confirm' | 'reject') {
    if (d === 'confirm' && !window.confirm(`Confirm ${inr(p.amount)} · UTR ${p.utr}? Confirm only after you see this money in the company account.`)) return;
    try { await api(`/admin/network/dues-payments/${p.id}/${d}`, { body: {} }); say(d === 'confirm' ? 'Confirmed' : 'Rejected'); q.reload(); } catch (e: any) { say(e.message, true); }
  }
  if (q.error) return <Failed error={q.error} retry={q.reload} />;
  if (!q.data) return <Loading />;
  if (!q.data.payments.length) return <Empty text="No payments to check." />;
  return <>{q.data.payments.map((p: any) => (
    <div key={p.id} className="box" style={{ display: 'grid', gap: 6 }}>
      <span className="row-between"><b>{p.seller_store}</b><b>{inr(p.amount)}</b></span>
      <span className="muted small">UTR {p.utr} · {when(p.created_at)}</span>
      <span className="muted small">Confirm only after you see this money in the company account.</span>
      <div className="acts"><button className="btn sm" onClick={() => decide(p, 'confirm')}>Confirm</button><button className="btn danger sm" onClick={() => decide(p, 'reject')}>Reject</button></div>
    </div>
  ))}</>;
}

function Payouts({ say, ask }: { say: (m: string, bad?: boolean) => void; ask: ReturnType<typeof useAsk>[1] }) {
  const q = useGet<any>('/admin/network/payouts', { status: 'requested' });
  if (q.error) return <Failed error={q.error} retry={q.reload} />;
  if (!q.data) return <Loading />;
  const done = (ok: string) => { say(ok); q.reload(); };
  if (!q.data.payouts.length) return <Empty text="No withdrawals waiting." />;
  return <>{q.data.payouts.map((p: any) => (
    <div key={p.id} className="box" style={{ display: 'grid', gap: 6 }}>
      <span className="row-between"><b>{p.owner_store}</b><b>{inr(p.amount)}</b></span>
      <span className="muted small">Send to {p.upi_id}{Number(p.recovered) > 0 ? ` · ${inr(p.recovered)} already taken back for refunds` : ''}</span>
      <div className="acts">
        <button className="btn sm" onClick={() => ask({ title: `Sent ${inr(p.amount)} to ${p.upi_id}`, label: 'UTR / reference', min: 6, confirm: 'Mark sent', onSubmit: async (v) => { try { await api(`/admin/network/payouts/${p.id}/paid`, { body: { reference: v } }); done('Marked as sent'); } catch (e: any) { say(e.message, true); } } })}>Mark sent</button>
        <button className="btn danger sm" onClick={() => ask({ title: 'Reject withdrawal', label: 'Reason', min: 3, danger: true, confirm: 'Reject', onSubmit: async (v) => { try { await api(`/admin/network/payouts/${p.id}/reject`, { body: { reason: v } }); done('Rejected'); } catch (e: any) { say(e.message, true); } } })}>Reject</button>
      </div>
    </div>
  ))}</>;
}

function Owners({ say }: { say: (m: string, bad?: boolean) => void }) {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [reason, setReason] = useState('');
  const q = useGet<any>(phone.length === 10 ? '/admin/network/owners' : null, { phone });
  async function move() { try { await api(`/admin/network/owners/${q.data.customer.id}`, { method: 'PUT', body: { store_code: code.trim(), reason: reason.trim() } }); say('Owner changed'); setCode(''); setReason(''); q.reload(); } catch (e: any) { say(e.message, true); } }
  return (<>
    <div><label className="f" htmlFor="ph">Customer mobile number</label><input id="ph" className="input" inputMode="numeric" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} /></div>
    {phone.length === 10 && (q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : (
      <div className="box" style={{ display: 'grid', gap: 8 }}>
        <h2 style={{ margin: 0 }}>{q.data.customer.name}</h2>
        <span className="muted small">{q.data.owner ? `Owner: ${q.data.owner.store} (${String(q.data.owner.source).replace(/_/g, ' ')})` : 'No owner yet'}</span>
        {q.data.history.map((h: any, i: number) => <span key={i} className="muted small">{day(h.at)}: {h.from ?? 'none'} → {h.to} · {h.reason}</span>)}
        <div><label className="f" htmlFor="oc">New owner store code</label><input id="oc" className="input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} /></div>
        <div><label className="f" htmlFor="or">Reason (kept on record)</label><input id="or" className="input" value={reason} onChange={(e) => setReason(e.target.value)} /></div>
        <button className="btn" style={{ justifySelf: 'start' }} disabled={code.trim().length < 4 || reason.trim().length < 5} onClick={move}>Change owner</button>
      </div>
    ))}
  </>);
}

/** The customer network commission: rates, what stores owe and have paid, owner withdrawals, and moving a customer to another owner. */
function Network() {
  const [tab, setTab] = useState<Tab>('overview');
  const [flash, say] = useFlash();
  const [askNode, ask] = useAsk();
  return (
    <div className="page narrow">
      {flash}{askNode}
      <h1>Customer network</h1>
      <TabBar tabs={TABS} value={tab} onChange={setTab} />
      {tab === 'overview' && <Overview />}
      {tab === 'rates' && <Rates say={say} />}
      {tab === 'dues' && <Dues say={say} />}
      {tab === 'payouts' && <Payouts say={say} ask={ask} />}
      {tab === 'owners' && <Owners say={say} />}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Network /></Shell>; }
