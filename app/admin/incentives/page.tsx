'use client';
import { useEffect, useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Stats, TabBar, useAsk } from '@/components/AdminBits';
import { Empty, Failed, Loading, when } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

type Tab = 'overview' | 'dues' | 'payouts' | 'ledger' | 'settings';
const TABS: [Tab, string][] = [['overview', 'Overview'], ['dues', 'Dues to check'], ['payouts', 'Payouts'], ['ledger', 'Incentives'], ['settings', 'Settings']];
type Say = (m: string, bad?: boolean) => void;
type Ask = ReturnType<typeof useAsk>[1];

function Overview() {
  const q = useGet<any>('/admin/incentives/summary');
  if (q.error) return <Failed error={q.error} retry={q.reload} />;
  if (!q.data) return <Loading />;
  const d = q.data;
  return (<>
    <Stats items={[['Incentives', d.incentives], ['App orders on the way', d.open_orders], ['Total earned by partners', inr(d.total), 'ok'], ['Reversed', inr(d.reversed)], ['Dues collected', inr(d.dues_collected), 'ok'], ['Dues outstanding', inr(d.dues_outstanding), Number(d.dues_outstanding) > 0 ? 'warn' : undefined]]} />
    <span className="muted small">From app orders: {d.from_orders} · from leads: {d.from_leads}. Waiting: {inr(d.pending)} pending, {inr(d.available)} available. {d.dues_to_check} payments to check, {d.payouts_to_send} payouts to send.</span>
    <h2>Shops that owe the most</h2>
    {!d.owners_owing.length ? <Empty text="No shop owes incentives." /> : d.owners_owing.map((s: any) => <div key={s.id} className="box row-between"><span>{s.store ?? `Retailer ${s.id}`}</span><b>{inr(s.outstanding)}</b></div>)}
  </>);
}

function Dues({ say }: { say: Say }) {
  const q = useGet<any>('/admin/incentives/dues-payments', { status: 'pending' });
  async function decide(p: any, d: 'confirm' | 'reject') {
    if (d === 'confirm' && !window.confirm(`Confirm ${inr(p.amount)} · UTR ${p.utr}? Confirm only after you see this money in the company account.`)) return;
    try { await api(`/admin/incentives/dues-payments/${p.id}/${d}`, { body: {} }); say(d === 'confirm' ? 'Confirmed' : 'Rejected'); q.reload(); } catch (e: any) { say(e.message, true); }
  }
  if (q.error) return <Failed error={q.error} retry={q.reload} />;
  if (!q.data) return <Loading />;
  if (!q.data.payments.length) return <Empty text="No payments to check." />;
  return <>{q.data.payments.map((p: any) => (
    <div key={p.id} className="box" style={{ display: 'grid', gap: 6 }}>
      <span className="row-between"><b>{p.owner_shop}</b><b>{inr(p.amount)}</b></span>
      <span className="muted small">UTR {p.utr} · {when(p.created_at)}</span>
      <span className="muted small">Confirm only after you see this money in the company account.</span>
      <div className="acts"><button className="btn sm" onClick={() => decide(p, 'confirm')}>Confirm</button><button className="btn danger sm" onClick={() => decide(p, 'reject')}>Reject</button></div>
    </div>
  ))}</>;
}

function Payouts({ say, ask }: { say: Say; ask: Ask }) {
  const q = useGet<any>('/admin/incentives/payouts', { status: 'requested' });
  if (q.error) return <Failed error={q.error} retry={q.reload} />;
  if (!q.data) return <Loading />;
  const done = (ok: string) => { say(ok); q.reload(); };
  if (!q.data.payouts.length) return <Empty text="No withdrawals waiting." />;
  return <>{q.data.payouts.map((p: any) => (
    <div key={p.id} className="box" style={{ display: 'grid', gap: 6 }}>
      <span className="row-between"><b>{p.partner_shop}</b><b>{inr(p.amount)}</b></span>
      <span className="muted small">Send to {p.upi_id}{Number(p.recovered) > 0 ? ` · ${inr(p.recovered)} already taken back for refunds` : ''}</span>
      <div className="acts">
        <button className="btn sm" onClick={() => ask({ title: `Sent ${inr(p.amount)} to ${p.upi_id}`, label: 'UTR / reference', min: 6, confirm: 'Mark sent', onSubmit: async (v) => { try { await api(`/admin/incentives/payouts/${p.id}/paid`, { body: { reference: v } }); done('Marked as sent'); } catch (e: any) { say(e.message, true); } } })}>Mark sent</button>
        <button className="btn danger sm" onClick={() => ask({ title: 'Reject withdrawal', label: 'Reason', min: 3, danger: true, confirm: 'Reject', onSubmit: async (v) => { try { await api(`/admin/incentives/payouts/${p.id}/reject`, { body: { reason: v } }); done('Rejected'); } catch (e: any) { say(e.message, true); } } })}>Reject</button>
      </div>
    </div>
  ))}</>;
}

function Ledger({ say, ask }: { say: Say; ask: Ask }) {
  const [status, setStatus] = useState<'' | 'pending' | 'available' | 'reversed'>('');
  const q = useGet<any>('/admin/incentives/ledger', status ? { status } : undefined);
  return (<>
    <TabBar tabs={[['', 'All'], ['pending', 'Pending'], ['available', 'Available'], ['reversed', 'Reversed']]} value={status} onChange={setStatus} />
    {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.incentives.length ? <Empty text="No incentives." /> : q.data.incentives.map((r: any) => (
      <div key={r.id} className="box" style={{ display: 'grid', gap: 4 }}>
        <span className="row-between"><b>{r.partner_shop ?? ''} ← {r.owner_shop ?? ''}</b><b>{inr(r.amount)}</b></span>
        <span className="muted small">{r.source === 'order' ? `App order #${r.order_id}` : `Lead #${r.lead_id}`} · {r.promotion ?? ''} · {r.customer ?? ''} · {when(r.created_at)} · {r.txn_id}</span>
        <span className="row-between">
          <span className={`tag ${r.status === 'available' ? 'ok' : r.status === 'reversed' ? 'bad' : 'warn'}`}>{r.status}</span>
          {!r.paid_out && r.status !== 'reversed' && <button className="btn danger sm" onClick={() => ask({ title: `Reverse ${inr(r.amount)}`, label: 'Reason (the partner sees it)', min: 3, danger: true, confirm: 'Reverse', onSubmit: async (v) => { try { await api(`/admin/incentives/${r.id}/reverse`, { body: { reason: v } }); say('Reversed'); q.reload(); } catch (e: any) { say(e.message, true); } } })}>Reverse</button>}
        </span>
      </div>
    ))}
  </>);
}

function Settings({ say }: { say: Say }) {
  const q = useGet<any>('/admin/incentives/settings');
  const [f, setF] = useState({ hold_days: '', min_payout: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (q.data) setF({ hold_days: String(q.data.hold_days), min_payout: String(q.data.min_payout) }); }, [q.data]);
  if (q.error) return <Failed error={q.error} retry={q.reload} />;
  if (!q.data) return <Loading />;
  async function save() { setBusy(true); try { await api('/admin/incentives/settings', { method: 'PUT', body: { hold_days: Number(f.hold_days), min_payout: f.min_payout } }); say('Saved'); q.reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(false); } }
  return (
    <div className="box" style={{ display: 'grid', gap: 10 }}>
      <h2 style={{ margin: 0 }}>Incentive rules</h2>
      <span className="muted small">Each promotion sets its own incentive. These apply to all: how long an incentive waits for returns, and the smallest UPI withdrawal.</span>
      <div className="acts">
        <div style={{ width: 110 }}><label className="f" htmlFor="hd">Hold days</label><input id="hd" className="input" inputMode="numeric" value={f.hold_days} onChange={(e) => setF({ ...f, hold_days: e.target.value.replace(/\D/g, '') })} /></div>
        <div style={{ width: 190 }}><label className="f" htmlFor="mp">Minimum withdrawal (₹)</label><input id="mp" className="input" inputMode="decimal" value={f.min_payout} onChange={(e) => setF({ ...f, min_payout: e.target.value.replace(/[^\d.]/g, '') })} /></div>
      </div>
      <button className="btn" style={{ justifySelf: 'start' }} disabled={busy} onClick={save}>Save</button>
    </div>
  );
}

/** Partner incentives: what promotion owners owe and have paid, partner withdrawals, the ledger (with reversal of disputed ones), and the rules. */
function Incentives() {
  const [tab, setTab] = useState<Tab>('overview');
  const [flash, say] = useFlash();
  const [askNode, ask] = useAsk();
  return (
    <div className="page narrow">
      {flash}{askNode}
      <h1>Partner incentives</h1>
      <TabBar tabs={TABS} value={tab} onChange={setTab} />
      {tab === 'overview' && <Overview />}
      {tab === 'dues' && <Dues say={say} />}
      {tab === 'payouts' && <Payouts say={say} ask={ask} />}
      {tab === 'ledger' && <Ledger say={say} ask={ask} />}
      {tab === 'settings' && <Settings say={say} />}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Incentives /></Shell>; }
