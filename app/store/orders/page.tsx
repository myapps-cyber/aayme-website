'use client';
import { useState } from 'react';
import { Shell, STATUS, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading, when } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const TABS: [string, string][] = [['open', 'Open'], ['placed', 'New'], ['accepted', 'Accepted'], ['out_for_delivery', 'On the way'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled'], ['', 'All']];
// the next steps allowed from each status, the main one first
const NEXT: Record<string, [string, string][]> = {
  placed: [['accepted', 'Accept order'], ['rejected', 'Reject']],
  accepted: [['out_for_delivery', 'Send out for delivery'], ['delivered', 'Mark delivered'], ['cancelled', 'Cancel']],
  out_for_delivery: [['delivered', 'Mark delivered'], ['cancelled', 'Cancel']],
};

function Detail({ id, onChanged }: { id: number; onChanged: () => void }) {
  const q = useGet<any>(`/store/orders/${id}`);
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  if (q.error) return <Failed error={q.error} retry={q.reload} />;
  if (!q.data) return <Loading />;
  const o = q.data;
  async function act(path: string, body: unknown, ask: string) {
    if (!window.confirm(ask)) return;
    setBusy(true);
    try { await api(`/store/orders/${id}/${path}`, { method: 'POST', body }); q.reload(); onChanged(); } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  return (
    <div style={{ display: 'grid', gap: 8, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
      {flash}
      {o.items.map((i: any) => <div key={i.id} className="row-between"><span>{i.name} × {i.qty}</span><span>{inr(i.line_total)}</span></div>)}
      {o.fulfilment === 'pickup' ? <div className="small"><b>Self pickup:</b> the customer will collect it from your shop</div> : o.delivery_address && <div className="muted small">Deliver to: {o.delivery_address}</div>}
      {o.note && <div className="muted small">Note: {o.note}</div>}
      {o.network && <div className="low">AAYME network order: this customer belongs to {o.network.customer_of ?? 'another store'}. Commission {o.network.commission_pct.join(' / ')}%{o.network.commission ? ` · charged ${inr(o.network.commission)}` : ' · charged when delivered and paid'}</div>}
      {o.partner && <div className="low">Brought by partner {o.partner.shop ?? ''}. Incentive {inr(o.partner.incentive)}</div>}
      <div className="acts">
        {(NEXT[o.status] ?? []).map(([to, label], i) => <button key={to} disabled={busy} className={`btn sm ${i === 0 ? '' : ['rejected', 'cancelled'].includes(to) ? 'danger' : 'ghost'}`} onClick={() => act('transition', { to }, `${label}: order #${id}?`)}>{label}</button>)}
        {o.payment_status !== 'paid' && !['cancelled', 'rejected'].includes(o.status) && <button className="btn ghost sm" disabled={busy} onClick={() => act('mark-paid', {}, `Mark order #${id} as paid?`)}>Mark paid</button>}
        {o.customer_phone && <a className="btn ghost sm" href={`tel:${o.customer_phone}`}>Call customer</a>}
      </div>
    </div>
  );
}

function Orders() {
  const [status, setStatus] = useState('open');
  const [open, setOpen] = useState<number | null>(null);
  const q = useGet<any>('/store/orders', { status, channel: 'online' });
  return (
    <div className="page narrow">
      <div className="row-between"><h1>Customer orders</h1><button className="btn ghost sm" onClick={q.reload}>Refresh</button></div>
      <div className="chips">{TABS.map(([v, l]) => <button key={l} className={`chip ${status === v ? 'on' : ''}`} onClick={() => setStatus(v)}>{l}</button>)}</div>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.orders.length ? <Empty text="No orders here." /> :
        q.data.orders.map((o: any) => (
          <div key={o.id} className="box" style={{ display: 'grid', gap: 8 }}>
            <button style={{ all: 'unset', cursor: 'pointer', display: 'grid', gap: 4 }} aria-expanded={open === o.id} onClick={() => setOpen(open === o.id ? null : o.id)}>
              <span className="row-between"><b>{o.customer_name}</b><b>{inr(o.total)}</b></span>
              <span className="row-between"><span className="muted small">#{o.id} · {o.item_count} {o.item_count === 1 ? 'item' : 'items'} · {when(o.created_at)} · {o.payment_method === 'cod' ? 'Cash' : 'UPI'} {o.payment_status === 'paid' ? 'paid' : 'pending'}</span><span className={`tag ${STATUS[o.status]?.[1] ?? ''}`}>{STATUS[o.status]?.[0] ?? o.status}</span></span>
            </button>
            {open === o.id && <Detail id={o.id} onChanged={q.reload} />}
          </div>
        ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Orders /></Shell>; }
