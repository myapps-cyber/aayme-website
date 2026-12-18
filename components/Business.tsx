'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api, inr } from '@/lib/api';

export const LEAD_STATUS: Record<string, [string, string]> = { new: ['New', 'warn'], contacted: ['Contacted', ''], won: ['Sold', 'ok'], lost: ['Not sold', 'bad'], expired: ['Expired', ''] };
export const dayOf = (v: unknown) => { const d = new Date(String(v)); return isNaN(+d) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };

/**
 * One lead. The seller (owner) can call the customer and record what happened; the partner who brought it sees how it is going
 * and what they earned.
 */
export function LeadCard({ l, owner, onChanged }: { l: any; owner: boolean; onChanged: () => void }) {
  const [selling, setSelling] = useState(false);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const open = l.status === 'new' || l.status === 'contacted';
  const st = LEAD_STATUS[l.status] ?? [l.status, ''];
  async function set(status: 'contacted' | 'won' | 'lost', extra: Record<string, unknown> = {}) {
    setBusy(true); setError('');
    try { await api(`/store/leads/${l.id}/status`, { body: { status, ...extra } }); setSelling(false); onChanged(); } catch (e: any) { setError(e.message); } finally { setBusy(false); }
  }
  return (
    <div className="box" style={{ display: 'grid', gap: 8 }}>
      <div className="row-between" style={{ alignItems: 'flex-start' }}>
        <div style={{ display: 'grid', gap: 2 }}>
          <b>{l.customer_name}</b>
          <span className="muted small">{l.customer_phone}{l.title ? ` · ${l.title}` : ''}</span>
          <span className="muted small">{owner ? `From ${l.partner_shop ?? 'a partner'}${l.source === 'customer_link' ? ' (customer used their link)' : ''}` : `For ${l.owner_shop ?? 'the shop'}`}</span>
          {!!l.need && <span className="muted small">Needs: {l.need}</span>}
          <span className="muted small">{open ? `Valid until ${dayOf(l.expires_at)}` : dayOf(l.closed_at ?? l.created_at)}</span>
        </div>
        <div style={{ display: 'grid', gap: 4, justifyItems: 'end' }}>
          <span className={`tag ${st[1]}`}>{st[0]}</span>
          <span className="tag">{l.kind === 'direct' ? 'Order' : 'Lead'}</span>
          {l.status === 'won' && <b style={{ color: 'var(--green)' }}>{owner ? `Pay ${inr(l.incentive)}` : `+${inr(l.incentive)}`}</b>}
        </div>
      </div>
      {owner && (
        <div className="acts">
          <a className="btn ghost sm" href={`tel:${l.customer_phone}`}>Call</a>
          <a className="btn ghost sm" href={`https://wa.me/91${l.customer_phone}`} target="_blank" rel="noreferrer noopener">WhatsApp</a>
          {l.status === 'new' && <button className="btn ghost sm" disabled={busy} onClick={() => set('contacted')}>Contacted</button>}
          {open && <button className="btn sm" disabled={busy} onClick={() => setSelling(true)}>Sold</button>}
          {open && <button className="btn danger sm" disabled={busy} onClick={() => { if (window.confirm('Not sold? The partner is told, and another shop may bring this customer later.')) set('lost'); }}>Not sold</button>}
        </div>
      )}
      {!owner && ['lost', 'expired', 'won'].includes(l.status) && <Link className="btn ghost sm" style={{ justifySelf: 'start' }} href={`/store/disputes?kind=lead&ref=${l.id}`}>Report a problem</Link>}
      {selling && (
        <div style={{ display: 'grid', gap: 8 }}>
          <div><label className="f" htmlFor={`sa${l.id}`}>Sale amount (optional, ₹)</label><input id={`sa${l.id}`} className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} /></div>
          <span className="muted small">The partner earns the incentive they accepted for this offer.</span>
          <div className="acts"><button className="btn sm" disabled={busy} onClick={() => set('won', amount ? { sale_amount: amount } : {})}>Mark as sold</button><button className="btn ghost sm" onClick={() => setSelling(false)}>Cancel</button></div>
        </div>
      )}
      {error && <div className="err small" role="alert">{error}</div>}
    </div>
  );
}

/** The commercial terms of a promotion, line by line (what a partner agrees to before joining). */
export function TermsList({ t, showIncentive }: { t: any; showIncentive: boolean }) {
  const rows: [string, string | null][] = [
    ['Customer price', `${inr(t.price)}${t.mrp && t.mrp > t.price ? ` (M.R.P. ${inr(t.mrp)}, ${t.discount_pct}% off)` : ''}`],
    ['Customer gets', t.customer_offer],
    ...(showIncentive ? [
      ['Lead that buys', t.allow_lead ? `You earn ${inr(t.lead_incentive)}` : 'Not offered'] as [string, string],
      ['Direct sale', t.allow_direct ? `You earn ${inr(t.sale_incentive)}` : 'Not offered'] as [string, string],
    ] : []),
    ['Stock', t.stock_units == null ? null : `${t.stock_units} units`],
    ['Delivery', t.delivery_by === 'partner' ? 'By the partner shop' : 'By the seller'],
    ['Warranty', t.warranty],
    ['Returns', t.return_policy],
    ['A lead stays yours for', `${t.lead_valid_days} days`],
    ['Offer ends', dayOf(t.valid_until)],
  ];
  return (
    <div className="box" style={{ display: 'grid', gap: 8 }}>
      {!!t.description && <span>{t.description}</span>}
      {rows.filter(([, v]) => v).map(([k, v]) => <div key={k} className="row-between" style={{ borderTop: '1px solid var(--border)', paddingTop: 8, gap: 12 }}><span className="muted">{k}</span><b style={{ textAlign: 'right' }}>{v}</b></div>)}
    </div>
  );
}
