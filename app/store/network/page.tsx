'use client';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { DuesPay } from '@/components/DuesPay';
import { Empty, Failed, Loading } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const STATUS: Record<string, [string, string]> = { pending: ['Pending', 'warn'], available: ['Available', 'ok'], withdrawn: ['Withdrawn', ''], reversed: ['Reversed', 'bad'], forfeited: ['Not earned (plan inactive)', 'bad'] };
const day = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const line = (label: string, value: string, strong = false) => <div className="row-between"><span className={strong ? undefined : 'muted'} style={strong ? { fontWeight: 700 } : undefined}>{label}</span><span style={strong ? { fontWeight: 700 } : undefined}>{value}</span></div>;

/**
 * AAYME Network Income. Customers I brought to AAYME can shop at any store; when they buy from another store I earn a share.
 * When another store's customer buys from me, I owe a commission to AAYME (paid by UPI).
 */
function Network() {
  const [tab, setTab] = useState<'earn' | 'owe'>('earn');
  const s = useGet<any>('/store/network/summary');
  const earn = useGet<any>(tab === 'earn' ? '/store/network/earnings' : null);
  const owe = useGet<any>(tab === 'owe' ? '/store/network/charges' : null);
  const payouts = useGet<any>(tab === 'earn' ? '/store/network/payouts' : null);
  const [upi, setUpi] = useState('');
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const reload = () => { s.reload(); earn.reload(); owe.reload(); payouts.reload(); };
  if (s.error) return <div className="page narrow"><Failed error={s.error} retry={s.reload} /></div>;
  if (!s.data) return <div className="page narrow"><Loading /></div>;
  const d = s.data; const e = d.earnings;
  async function withdraw() { setBusy(true); try { await api('/store/network/payouts', { body: { upi_id: upi.trim() } }); say('Withdrawal requested'); reload(); } catch (x: any) { say(x.message, true); } finally { setBusy(false); } }
  return (
    <div className="page narrow">
      {flash}
      <h1>Customer Network</h1>
      {!d.enabled && <div className="box muted">Network commission is switched off by AAYME right now.</div>}
      <span className="muted small">Customers you bring to AAYME can shop at any store. When they buy from another store you earn {d.rates.owner_pct}% of the order value. When another store’s customer buys from you, you pay {d.rates.total_pct}% to AAYME. Your own customers buying from you: no commission.</span>
      <div className="stats">
        <div className="box"><b>{d.my_customers}</b><span className="muted small">My customers</span></div>
        <div className="box"><b>{e.cross_store_orders}</b><span className="muted small">Cross-store orders</span></div>
        <div className="box"><b style={{ color: 'var(--green)' }}>{inr(e.this_month)}</b><span className="muted small">This month</span></div>
        <div className="box"><b style={{ color: 'var(--green)' }}>{inr(e.withdrawable)}</b><span className="muted small">Can withdraw</span></div>
      </div>
      <div className="chips"><button className={`chip ${tab === 'earn' ? 'on' : ''}`} onClick={() => setTab('earn')}>I earn</button><button className={`chip ${tab === 'owe' ? 'on' : ''}`} onClick={() => setTab('owe')}>I owe{Number(d.dues.outstanding) > 0 ? ` · ${inr(d.dues.outstanding)}` : ''}</button></div>

      {tab === 'earn' ? (<>
        <div className="box" style={{ display: 'grid', gap: 6 }}>
          <h2 style={{ margin: 0 }}>My earnings</h2>
          {line('Pending', inr(e.pending))}{line('Available', inr(e.available))}
          {Number(e.to_recover) > 0 && line('Taken back (refunds after payout)', `−${inr(e.to_recover)}`)}
          {Number(e.in_payout) > 0 && line('Being sent to you', inr(e.in_payout))}
          {line('Withdrawn', inr(e.withdrawn))}{line('Reversed (cancelled or refunded)', inr(e.reversed))}
          <span className="muted small">An earning becomes available {d.rates.hold_days} days after delivery, once the selling store has paid its commission. Minimum withdrawal {inr(d.rates.min_payout)}.</span>
          <div><label className="f" htmlFor="nu">Your UPI id</label><input id="nu" className="input" value={upi} onChange={(x) => setUpi(x.target.value.trim())} placeholder="name@bank" /></div>
          <button className="btn" style={{ justifySelf: 'start' }} disabled={busy || Number(e.withdrawable) < Number(d.rates.min_payout) || !upi.includes('@')} onClick={withdraw}>Withdraw {inr(e.withdrawable)}</button>
        </div>
        {!!payouts.data?.payouts?.length && <h2>Withdrawals</h2>}
        {payouts.data?.payouts?.map((p: any) => (
          <div key={p.id} className="box" style={{ display: 'grid', gap: 2 }}>
            <span className="row-between"><b>{inr(p.amount)} → {p.upi_id}</b><span className={`tag ${p.status === 'paid' ? 'ok' : p.status === 'rejected' ? 'bad' : 'warn'}`}>{p.status}</span></span>
            <span className="muted small">{day(p.created_at)}{p.reference ? ` · Ref ${p.reference}` : ''}{p.reject_reason ? ` · ${p.reject_reason}` : ''}</span>
          </div>
        ))}
        <h2>Recent earnings</h2>
        {earn.error ? <Failed error={earn.error} retry={earn.reload} /> : !earn.data ? <Loading /> : !earn.data.earnings.length ? <Empty text="No earnings yet. Share your store QR so more customers join through you." /> : earn.data.earnings.map((r: any) => (
          <div key={r.id} className="box" style={{ display: 'grid', gap: 2 }}>
            <span className="row-between"><b>{r.customer_name} at {r.seller_store}</b><b style={{ color: 'var(--green)' }}>+{inr(r.owner_share)}</b></span>
            <span className="row-between"><span className="muted small">Order #{r.order_id} · {day(r.created_at)} · on {inr(r.base)}</span><span className={`tag ${STATUS[r.status]?.[1] ?? ''}`}>{STATUS[r.status]?.[0] ?? r.status}</span></span>
          </div>
        ))}
      </>) : (<>
        <div className="box" style={{ display: 'grid', gap: 8 }}>
          <h2 style={{ margin: 0 }}>Commission I owe AAYME</h2>
          {line('Charged so far', inr(d.dues.owed))}{line('Paid', inr(d.dues.paid))}
          {Number(d.dues.checking) > 0 && line('Being checked', inr(d.dues.checking))}
          {Number(d.dues.credit) > 0 && line('Credit (after refunds)', inr(d.dues.credit))}
          {line('To pay', inr(d.dues.outstanding), true)}
          {Number(d.dues.outstanding) > 0 && d.pay_to && <DuesPay payTo={d.pay_to} onPay={async (amount, utr) => { await api('/store/network/dues/payments', { body: { amount, utr } }); say('Sent for checking'); reload(); }} />}
        </div>
        {owe.error ? <Failed error={owe.error} retry={owe.reload} /> : !owe.data ? <Loading /> : (<>
          {owe.data.dues_payments.map((p: any) => (
            <div key={`p${p.id}`} className="box" style={{ display: 'grid', gap: 2 }}>
              <span className="row-between"><span>Paid {inr(p.amount)} · UTR {p.utr}</span><span className={`tag ${p.status === 'confirmed' ? 'ok' : p.status === 'rejected' ? 'bad' : 'warn'}`}>{p.status}</span></span>
              {!!p.reject_reason && <span className="muted small">{p.reject_reason}</span>}
            </div>
          ))}
          {!owe.data.charges.length ? <Empty text="No commission charged. It applies only when another store’s customer buys from you." /> : owe.data.charges.map((r: any) => (
            <div key={r.id} className="box" style={{ display: 'grid', gap: 2 }}>
              <span className="row-between"><b>Order #{r.order_id} · customer of {r.owner_store}</b><b>{inr(r.total)}</b></span>
              <span className="muted small">{day(r.created_at)} · on {inr(r.base)} (without GST and delivery)</span>
            </div>
          ))}
        </>)}
      </>)}
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Network /></Shell>; }
