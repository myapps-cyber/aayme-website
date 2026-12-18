'use client';
import { Shell } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { Qr } from '@/components/Qr';
import { inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** Platform commission on orders from retailers outside your own network, and the statements to pay. */
function Commission() {
  const q = useGet<any>('/commission');
  if (q.error) return <div className="page narrow"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page narrow"><Loading /></div>;
  const d = q.data;
  const upi = d.pay_to ? `upi://pay?pa=${encodeURIComponent(d.pay_to.upi_id)}&pn=${encodeURIComponent(d.pay_to.payee ?? 'AAYME')}&am=${d.payable}&cu=INR` : '';
  return (
    <div className="page narrow">
      <h1>Commission</h1>
      <div className="stats">
        <div className="box"><b>{inr(d.accruing.amount)}</b><span className="muted small">Accruing</span></div>
        <div className="box"><b style={{ color: Number(d.payable) > 0 ? 'var(--danger)' : undefined }}>{inr(d.payable)}</b><span className="muted small">To pay</span></div>
      </div>
      {d.pay_to && Number(d.payable) > 0 && (
        <div className="box" style={{ display: 'grid', gap: 6, justifyItems: 'start' }}>
          <span className="muted small">Pay approved statements to</span><b>{d.pay_to.upi_id}</b><span className="muted small">{d.pay_to.payee}</span>
          <Qr text={upi} size={170} label="UPI payment code for the commission" /><a className="btn ghost sm" href={upi}>Open UPI app (on a phone)</a>
        </div>
      )}
      <h2>Statements</h2>
      {!d.settlements.length ? <Empty text="No statements yet." /> : d.settlements.map((s: any) => (
        <div key={s.id} className="box" style={{ display: 'grid', gap: 4 }}>
          <span className="row-between"><b>#{s.id} · {inr(s.amount)}</b><span className={`tag ${s.status === 'paid' ? 'ok' : s.status === 'cancelled' ? 'bad' : 'warn'}`}>{s.status}</span></span>
          <span className="muted small">{s.period_from} to {s.period_to} · {s.entry_count} orders{s.payment_ref ? ` · ref ${s.payment_ref}` : ''}</span>
        </div>
      ))}
      <h2>Recent entries</h2>
      {!d.recent_entries.length ? <div className="muted small">Nothing yet.</div> : (
        <div className="box" style={{ display: 'grid', gap: 6 }}>
          {d.recent_entries.map((e: any) => <div key={e.id} className="row-between"><span className="muted small">Order #{e.order_id} · {e.kind}</span><span style={{ color: Number(e.amount) < 0 ? 'var(--green)' : undefined }}>{inr(e.amount)}</span></div>)}
        </div>
      )}
    </div>
  );
}
export default function Page() { return <Shell roles={['distributor']}><Commission /></Shell>; }
