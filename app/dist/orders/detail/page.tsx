'use client';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api, getSession, inr } from '@/lib/api';
import { Shell, STATUS, useFlash } from '@/components/Shell';

/** What each role may do next, mirroring the server's order state machine (the server still enforces it). */
const NEXT: Record<string, Record<string, { to: string; label: string; bad?: boolean }[]>> = {
  placed: { distributor: [{ to: 'accepted', label: 'Accept all' }, { to: 'rejected', label: 'Reject', bad: true }] },
  accepted: { distributor: [{ to: 'dispatched', label: 'Mark dispatched' }, { to: 'cancelled', label: 'Cancel', bad: true }], employee: [{ to: 'dispatched', label: 'Mark dispatched' }] },
  dispatched: { distributor: [{ to: 'out_for_delivery', label: 'Out for delivery' }], employee: [{ to: 'out_for_delivery', label: 'Out for delivery' }] },
  out_for_delivery: { distributor: [{ to: 'delivered', label: 'Mark delivered' }], employee: [{ to: 'delivered', label: 'Mark delivered' }] },
};
const dateOf = (n: number) => new Date(Date.now() + 5.5 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);

function Detail() {
  const id = useSearchParams().get('id');
  const role = getSession()?.role ?? '';
  const [o, setO] = useState<any>(null);
  const [team, setTeam] = useState<any[]>([]);
  const [day, setDay] = useState(1);
  const [adjusting, setAdjusting] = useState(false);
  const [qty, setQty] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);
  const [flashNode, flash] = useFlash();

  const load = useCallback(() => api(`/orders/${id}`).then(setO).catch((e) => flash(e.message, true)), [id]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); if (role === 'distributor') api('/distributor/employees').then((r) => setTeam(r.employees)).catch(() => {}); }, [load, role]);

  async function move(to: string, items?: { product_id: number; qty: number }[]) {
    if (!items && !confirm(`Change order #${id} to "${to.replace(/_/g, ' ')}"?`)) return;
    setBusy(true);
    try { await api(`/orders/${id}/transition`, { body: { to, ...(items ? { items } : {}) } }); setAdjusting(false); flash('Order updated'); await load(); }
    catch (e: any) { flash(e.message, true); } finally { setBusy(false); }
  }
  async function assign(employee_id: number) {
    setBusy(true);
    try { await api(`/orders/${id}/assign`, { body: { employee_id, deliver_on: dateOf(day) } }); flash('Assigned'); await load(); }
    catch (e: any) { flash(e.message, true); } finally { setBusy(false); }
  }
  async function invoice() {
    try { const r = await api<{ url: string }>(`/orders/${id}/invoice-link`); window.open(r.url, '_blank'); } catch (e: any) { flash(e.message, true); }
  }
  if (!o) return <div className="skel" style={{ height: 160, marginTop: 20 }} />;
  const [label, tone] = STATUS[o.status] ?? [o.status, ''];
  const actions = NEXT[o.status]?.[role] ?? [];
  const canAssign = role === 'distributor' && ['accepted', 'dispatched', 'out_for_delivery'].includes(o.status);
  return (
    <>
      <p style={{ margin: '16px 0 0' }}><Link href="/dist/orders" className="muted">← All orders</Link></p>
      {flashNode}
      <div className="box" style={{ display: 'grid', gap: 6, margin: '12px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><h2 style={{ margin: 0 }}>Order #{o.id}</h2><span className={`tag ${tone}`}>{label}</span></div>
        <div>{o.retailer_name}</div>
        {o.salesperson_name && <div className="muted small">Sales person: {o.salesperson_name}</div>}
        <div className="muted small">Distributor: {o.distributor_name}</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span className="tag">{o.payment_method === 'cod' ? 'Cash on delivery' : 'Khata (credit)'}</span>
          <span className="tag">{o.bill_type === 'plain' ? 'Plain bill (no GST)' : 'GST bill'}</span>
          {o.invoice_no && <span className="tag">Invoice {o.invoice_no}</span>}
        </div>
        <div style={{ fontSize: 24, fontWeight: 800 }}>{inr(o.total)}</div>
        {o.assigned_employee_name && <div className="muted small">{o.assigned_employee_kind === 'sales' ? 'Sales person' : 'Delivery person'}: {o.assigned_employee_name}{o.deliver_on ? ` · deliver on ${o.deliver_on}` : ''}</div>}
      </div>

      {!adjusting && (actions.length > 0 || o.invoice_no) && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '12px 0' }}>
          {actions.map((a) => <button key={a.to} className="btn sm" style={a.bad ? { background: 'var(--danger)' } : undefined} disabled={busy} onClick={() => move(a.to)}>{a.label}</button>)}
          {o.status === 'placed' && role === 'distributor' && <button className="btn ghost sm" onClick={() => { setQty(Object.fromEntries(o.items.map((i: any) => [i.product_id, i.qty]))); setAdjusting(true); }}>Accept less…</button>}
          {o.invoice_no && <button className="btn ghost sm" onClick={invoice}>Open invoice</button>}
          {o.invoice_no && role === 'distributor' && <Link className="btn ghost sm" href={`/dist/einvoice?order_id=${o.id}`}>E-invoice &amp; e-way bill</Link>}
        </div>
      )}

      {canAssign && (
        <div className="box" style={{ display: 'grid', gap: 10, margin: '12px 0' }}>
          <b>Who delivers, and on which day</b>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {[0, 1, 2, 3].map((n) => <button key={n} className={`chip ${day === n ? 'on' : ''}`} onClick={() => setDay(n)}>{n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : dateOf(n)}</button>)}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {team.filter((e) => e.is_active).map((e) => (
              <button key={e.id} className={`chip ${o.assigned_employee_id === e.id ? 'on' : ''}`} disabled={busy} onClick={() => assign(e.id)}>
                {e.name} ({e.kind === 'delivery' ? 'delivery' : 'sales'}){e.is_available ? '' : ' · on leave'} · {e.open_orders} open
              </button>
            ))}
            {!team.length && <span className="muted small">Add team members first (Team page).</span>}
          </div>
        </div>
      )}

      <h3>Items</h3>
      <div style={{ display: 'grid', gap: 8 }}>
        {o.items.map((i: any) => (
          <div key={i.product_id} className="box" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 180 }}>{i.name}<div className="muted small">{i.qty}{i.ordered_qty !== i.qty ? ` of ${i.ordered_qty}` : ''} × {inr(i.unit_price)} · GST {i.gst_rate_bps / 100}%</div></div>
            {adjusting ? (
              <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <button className="btn ghost sm" onClick={() => setQty({ ...qty, [i.product_id]: Math.max(0, (qty[i.product_id] ?? i.qty) - 1) })}>−</button>
                <b style={{ minWidth: 30, textAlign: 'center' }}>{qty[i.product_id] ?? i.qty}</b>
                <button className="btn ghost sm" onClick={() => setQty({ ...qty, [i.product_id]: Math.min(i.qty, (qty[i.product_id] ?? i.qty) + 1) })}>+</button>
              </span>
            ) : <b>{inr(i.line_total)}</b>}
          </div>
        ))}
      </div>
      {adjusting && (
        <div style={{ display: 'flex', gap: 8, margin: '12px 0' }}>
          <button className="btn" disabled={busy} onClick={() => {
            const items = o.items.map((i: any) => ({ product_id: i.product_id, qty: Math.min(i.qty, Math.max(0, qty[i.product_id] ?? i.qty)) }));
            if (items.every((i: any) => i.qty === 0)) { flash('Nothing to ship. To refuse the whole order, reject it instead.', true); return; }
            move('accepted', items);
          }}>Accept with these quantities</button>
          <button className="btn ghost" onClick={() => setAdjusting(false)}>Cancel</button>
        </div>
      )}
      <h3>History</h3>
      <div className="muted small" style={{ display: 'grid', gap: 4 }}>{(o.events ?? []).map((e: any, n: number) => <div key={n}>{new Date(e.created_at).toLocaleString('en-IN')} · {String(e.to_status).replace(/_/g, ' ')}</div>)}</div>
    </>
  );
}

export default function Page() {
  return <Shell roles={['distributor', 'employee']}><Suspense fallback={null}><Detail /></Suspense></Shell>;
}
