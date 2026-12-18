'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { DuesPay } from '@/components/DuesPay';
import { Empty, Failed, Loading } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const STATUS: Record<string, [string, string]> = { pending: ['Pending', 'warn'], available: ['Available', 'ok'], in_payout: ['Being sent', 'warn'], reversed: ['Reversed', 'bad'] };
const ORDER: Record<string, string> = { placed: 'Order placed', accepted: 'Accepted', out_for_delivery: 'On the way', delivered: 'Delivered, waiting for payment' };
const day = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const line = (label: string, value: string, strong = false) => <div className="row-between"><span className={strong ? undefined : 'muted'} style={strong ? { fontWeight: 700 } : undefined}>{label}</span><span style={strong ? { fontWeight: 700 } : undefined}>{value}</span></div>;

/**
 * Partner incentives. "I earn": what partner shops' leads and app orders earned me, and taking it out (UPI or app credit).
 * "I owe": incentives due to partners on my own promotions, paid to AAYME by UPI.
 */
function Incentives() {
  const [tab, setTab] = useState<'earn' | 'owe'>('earn');
  const s = useGet<any>('/store/incentives/summary');
  const earn = useGet<any>(tab === 'earn' ? '/store/incentives/earnings' : null);
  const payouts = useGet<any>(tab === 'earn' ? '/store/incentives/payouts' : null);
  const owe = useGet<any>(tab === 'owe' ? '/store/incentives/charges' : null);
  const [upi, setUpi] = useState('');
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const reload = () => { s.reload(); earn.reload(); owe.reload(); payouts.reload(); };
  if (s.error) return <div className="page narrow"><Failed error={s.error} retry={s.reload} /></div>;
  if (!s.data) return <div className="page narrow"><Loading /></div>;
  const d = s.data; const w = d.wallet; const dues = d.dues;
  const owes = Number(dues.outstanding) > 0;
  async function takeOut(body: object, ok: string) { setBusy(true); try { await api('/store/incentives/payouts', { body }); say(ok); reload(); } catch (x: any) { say(x.message, true); } finally { setBusy(false); } }

  return (
    <div className="page narrow">
      {flash}
      <div className="row-between"><h1>Partner incentives</h1><Link className="btn ghost sm" href="/store/disputes">Report a problem / my claims</Link></div>
      <span className="muted small">When you bring a customer to another shop’s offer (a lead, or an app order with your code), you earn the incentive you agreed to. When partner shops sell your offers, you pay their incentive to AAYME.</span>
      <div className="stats">
        <div className="box"><b style={{ color: 'var(--green)' }}>{inr(w.this_month)}</b><span className="muted small">This month</span></div>
        <div className="box"><b style={{ color: 'var(--green)' }}>{inr(w.withdrawable)}</b><span className="muted small">Can withdraw</span></div>
      </div>
      <div className="chips"><button className={`chip ${tab === 'earn' ? 'on' : ''}`} onClick={() => setTab('earn')}>I earn</button><button className={`chip ${tab === 'owe' ? 'on' : ''}`} onClick={() => setTab('owe')}>I owe{owes ? ` · ${inr(dues.outstanding)}` : ''}</button></div>

      {tab === 'earn' ? (<>
        <div className="box" style={{ display: 'grid', gap: 6 }}>
          <h2 style={{ margin: 0 }}>Incentive wallet</h2>
          {line('Pending', inr(w.pending))}{line('Available', inr(w.available))}
          {Number(w.held) > 0 && line('On hold by AAYME (being checked)', inr(w.held))}
          {Number(w.to_recover) > 0 && line('Taken back (refunds after payout)', `−${inr(w.to_recover)}`)}
          {Number(w.in_payout) > 0 && line('Being sent to you', inr(w.in_payout))}
          {line('Withdrawn to UPI', inr(w.withdrawn))}
          {Number(w.credited) > 0 && line('Used for my dues', inr(w.credited))}
          {line('Reversed (refunds or cancelled)', inr(w.reversed))}
          <span className="muted small">An incentive becomes available {d.settings.hold_days} days after the sale, once the shop that owes it has paid AAYME. Minimum UPI withdrawal {inr(d.settings.min_payout)}.</span>
          <div><label className="f" htmlFor="iu">Your UPI id</label><input id="iu" className="input" value={upi} onChange={(e) => setUpi(e.target.value.trim())} placeholder="name@bank" /></div>
          <div className="acts">
            <button className="btn" disabled={busy || Number(w.withdrawable) < Number(d.settings.min_payout) || !upi.includes('@')} onClick={() => takeOut({ kind: 'upi', upi_id: upi }, 'Withdrawal requested')}>Withdraw {inr(w.withdrawable)}</button>
            {owes && Number(w.withdrawable) > 0 && <button className="btn ghost" disabled={busy} onClick={() => { if (window.confirm(`${inr(w.withdrawable)} from your incentive wallet goes to the incentives you owe on your own offers. Anything above what you owe stays as credit.`)) takeOut({ kind: 'app_credit' }, 'Dues paid from wallet'); }}>Pay my dues from wallet</button>}
          </div>
        </div>
        {!!earn.data?.open_orders?.length && <h2>App orders on the way</h2>}
        {earn.data?.open_orders?.map((o: any) => (
          <div key={`o${o.order_id}`} className="box" style={{ display: 'grid', gap: 2 }}>
            <span className="row-between"><b>{o.customer} · {o.promotion}</b><b>{inr(o.incentive)}</b></span>
            <span className="muted small">Order #{o.order_id} at {o.owner_shop} · {ORDER[o.order_status] ?? o.order_status}</span>
          </div>
        ))}
        {!!payouts.data?.payouts?.length && <h2>Withdrawals</h2>}
        {payouts.data?.payouts?.map((p: any) => (
          <div key={`p${p.id}`} className="box" style={{ display: 'grid', gap: 2 }}>
            <span className="row-between"><b>{p.kind === 'upi' ? `${inr(p.amount)} → ${p.upi_id}` : `${inr(p.amount)} → my dues`}</b><span className={`tag ${p.status === 'paid' ? 'ok' : p.status === 'rejected' ? 'bad' : 'warn'}`}>{p.status}</span></span>
            <span className="muted small">{day(p.created_at)}{p.reference ? ` · Ref ${p.reference}` : ''}{p.reject_reason ? ` · ${p.reject_reason}` : ''}</span>
          </div>
        ))}
        <h2>Earned</h2>
        {earn.error ? <Failed error={earn.error} retry={earn.reload} /> : !earn.data ? <Loading /> : !earn.data.earnings.length ? <Empty text="Nothing earned yet. Join offers from nearby shops and share your code." /> : earn.data.earnings.map((r: any) => (
          <div key={r.id} className="box" style={{ display: 'grid', gap: 4 }}>
            <span className="row-between"><b>{r.customer ?? ''} · {r.promotion ?? ''}</b><b style={{ color: 'var(--green)' }}>+{inr(r.amount)}</b></span>
            <span className="row-between"><span className="muted small">{r.source === 'order' ? `App order #${r.order_id}` : 'Lead sold'} · {r.owner_shop ?? ''} · {day(r.created_at)}</span><span className={`tag ${STATUS[r.status]?.[1] ?? ''}`}>{STATUS[r.status]?.[0] ?? r.status}</span></span>
            <Link className="btn ghost sm" style={{ justifySelf: 'start' }} href={`/store/disputes?kind=incentive&ref=${r.id}`}>Report a problem</Link>
          </div>
        ))}
      </>) : (<>
        <div className="box" style={{ display: 'grid', gap: 8 }}>
          <h2 style={{ margin: 0 }}>Incentives I owe</h2>
          {line('Due to partners so far', inr(dues.owed))}{line('Paid', inr(dues.paid))}
          {Number(dues.checking) > 0 && line('Being checked', inr(dues.checking))}
          {Number(dues.credit) > 0 && line('Credit', inr(dues.credit))}
          {line('To pay', inr(dues.outstanding), true)}
          <span className="muted small">Your partners get their incentive only after you pay. Pay AAYME by UPI and enter the UTR.</span>
          {owes && d.pay_to && <DuesPay payTo={d.pay_to} onPay={async (amount, utr) => { await api('/store/incentives/dues/payments', { body: { amount, utr } }); say('Sent for checking'); reload(); }} />}
        </div>
        {owe.error ? <Failed error={owe.error} retry={owe.reload} /> : !owe.data ? <Loading /> : (<>
          {owe.data.dues_payments.map((p: any) => (
            <div key={`p${p.id}`} className="box" style={{ display: 'grid', gap: 2 }}>
              <span className="row-between"><span>{p.method === 'wallet' ? `Paid ${inr(p.amount)} from wallet` : `Paid ${inr(p.amount)} · UTR ${p.utr}`}</span><span className={`tag ${p.status === 'confirmed' ? 'ok' : p.status === 'rejected' ? 'bad' : 'warn'}`}>{p.status}</span></span>
              {!!p.reject_reason && <span className="muted small">{p.reject_reason}</span>}
            </div>
          ))}
          {!owe.data.charges.length ? <Empty text="Nothing owed. It starts when a partner shop sells your offer." /> : owe.data.charges.map((r: any) => (
            <div key={r.id} className="box" style={{ display: 'grid', gap: 2 }}>
              <span className="row-between"><b>{r.partner_shop ?? ''} · {r.promotion ?? ''}</b><b>{inr(r.amount)}</b></span>
              <span className="muted small">{r.source === 'order' ? `App order #${r.order_id}` : 'Lead sold'} · {r.customer ?? ''} · {day(r.created_at)}{r.status === 'reversed' ? ' · reversed' : ''}</span>
            </div>
          ))}
        </>)}
      </>)}
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Incentives /></Shell>; }
