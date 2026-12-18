'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Shell, useFlash } from '@/components/Shell';
import { useAsk } from '@/components/AdminBits';
import { Empty, Failed, Loading } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const day = (d: unknown) => new Date(String(d)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const line = (label: string, value: string | number) => <div className="row-between"><span className="muted">{label}</span><span>{String(value)}</span></div>;

/** One retailer in the business network: hierarchy, numbers as owner and partner, and the controls (block, hold rewards, change Main Retailer). */
function Retailer({ id }: { id: string }) {
  const path = `/admin/business/retailers/${id}`;
  const q = useGet<any>(path);
  const [parent, setParent] = useState({ code: '', reason: '' });
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const [askNode, ask] = useAsk();
  if (q.error) return <div className="page narrow"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page narrow"><Loading /></div>;
  const r = q.data; const o = r.as_owner; const p = r.as_partner;
  const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); try { await fn(); say(ok); q.reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(false); } };
  const saveParent = (code: string | null) => run(async () => { await api(`${path}/parent`, { method: 'PUT', body: { parent_code: code, reason: parent.reason.trim() } }); setParent({ code: '', reason: '' }); }, 'Saved');

  return (
    <div className="page narrow">
      {flash}{askNode}
      <div className="box" style={{ display: 'grid', gap: 8 }}>
        <h1 style={{ margin: 0 }}>{r.shop}</h1>
        <span className="muted small">{r.owner} · {r.phone} · {r.code} · {r.pincode ?? ''}</span>
        <div className="acts">
          <span className="tag">{r.role === 'sub' ? 'Sub Retailer' : 'Main Retailer'}</span>
          <span className={`tag ${r.plan?.active ? 'ok' : 'warn'}`}>{r.plan?.active ? (r.plan.via === 'main_retailer' ? 'Plan via Main Retailer' : 'Plan active') : 'Plan not active'}</span>
          {!r.is_active && <span className="tag bad">Blocked</span>}
        </div>
        {r.parent && <Link className="btn ghost sm" style={{ justifySelf: 'start' }} href={`/admin/business/retailer?id=${r.parent.id}`}>Main Retailer: {r.parent.shop}</Link>}
        {!!r.held && <div className="low">Rewards on hold: {r.held}</div>}
        <div className="acts">
          {r.is_active
            ? <button className="btn danger sm" disabled={busy} onClick={() => ask({ title: `Block ${r.shop}`, label: 'Reason', min: 3, danger: true, confirm: 'Block', onSubmit: (v) => run(() => api(`/admin/users/${id}/status`, { body: { is_active: false, reason: v } }), 'Blocked') })}>Block</button>
            : <button className="btn sm" disabled={busy} onClick={() => run(() => api(`/admin/users/${id}/status`, { body: { is_active: true } }), 'Unblocked')}>Unblock</button>}
          {r.held
            ? <button className="btn ghost sm" disabled={busy} onClick={() => run(() => api(`${path}/hold`, { method: 'DELETE', body: {} }), 'Hold lifted')}>Lift reward hold</button>
            : <button className="btn ghost sm" disabled={busy} onClick={() => ask({ title: 'Hold incentives and coins', label: 'Reason (the shop sees it)', min: 3, confirm: 'Hold', onSubmit: (v) => run(() => api(`${path}/hold`, { body: { reason: v } }), 'Rewards on hold') })}>Hold rewards</button>}
        </div>
      </div>
      <div className="box" style={{ display: 'grid', gap: 6 }}>
        <h2 style={{ margin: 0 }}>As a partner</h2>
        {line('Offers joined', p.offers_joined)}{line('Leads brought', `${p.leads} · sold ${p.won} (${p.conversion_pct}%)`)}{line('App orders', `${p.app_orders} · cancelled ${p.cancelled_orders}`)}
        {line('Incentive earned', inr(p.earned))}{line('Available / on hold', `${inr(p.available)} / ${inr(p.held)}`)}{line('Withdrawn', inr(p.withdrawn))}
      </div>
      <div className="box" style={{ display: 'grid', gap: 6 }}>
        <h2 style={{ margin: 0 }}>As a promoting shop</h2>
        {line('Promotions', o.promotions)}{line('Leads received', `${o.leads} · sold ${o.won} (${o.conversion_pct}%)`)}{line('Incentive owed to partners', inr(o.owed))}{line('Still to pay', inr(o.outstanding))}
      </div>
      <div className="box" style={{ display: 'grid', gap: 6 }}>
        <h2 style={{ margin: 0 }}>Coins</h2>
        <span className="muted small">{r.coin_rules.enabled ? `${r.coin_rules.coins_per_100} coins per ₹100 · 1 coin = ${inr(r.coin_rules.coin_value)} · hold ${r.coin_rules.hold_days} days${r.coin_rules.expiry_days ? ` · expire after ${r.coin_rules.expiry_days} days` : ''}` : 'Coins are off.'}</span>
        {line('Listings', `${r.listings.total} · taken down ${r.listings.hidden}`)}{line('Disputes', `raised ${r.disputes.raised} · against ${r.disputes.against}`)}
      </div>
      {r.subs_list.length > 0 && <h2>Sub Retailers ({r.subs_list.length})</h2>}
      {r.subs_list.map((s: any) => (
        <Link key={s.id} href={`/admin/business/retailer?id=${s.id}`} className="box" style={{ display: 'grid', gap: 2 }}>
          <span className="row-between"><b>{s.shop}</b><span className="acts">{!s.is_active && <span className="tag bad">Blocked</span>}{!!s.held && <span className="tag warn">On hold</span>}</span></span>
          <span className="muted small">{s.owner} · {s.phone} · {s.code}</span>
        </Link>
      ))}
      <div className="box" style={{ display: 'grid', gap: 10 }}>
        <h2 style={{ margin: 0 }}>Main Retailer</h2>
        <span className="muted small">Move this store under another Main Retailer, or make it independent. Only after the shop owners agree. The change is kept on record.</span>
        <div><label className="f" htmlFor="pc">Main Retailer store code</label><input id="pc" className="input" value={parent.code} onChange={(e) => setParent({ ...parent, code: e.target.value.toUpperCase() })} /></div>
        <div><label className="f" htmlFor="pr">Reason (kept on record)</label><input id="pr" className="input" value={parent.reason} onChange={(e) => setParent({ ...parent, reason: e.target.value })} /></div>
        <div className="acts">
          <button className="btn sm" disabled={busy || parent.code.trim().length < 4 || parent.reason.trim().length < 5} onClick={() => saveParent(parent.code.trim())}>Move under this store</button>
          {r.parent && <button className="btn danger sm" disabled={busy || parent.reason.trim().length < 5} onClick={() => { if (window.confirm('Make independent? The store will need its own AAYME plan to stay live.')) saveParent(null); }}>Make independent</button>}
        </div>
        {r.history.map((h: any) => <span key={h.id} className="muted small">{day(h.at)}: {h.action === 'linked' ? 'joined' : 'left'} {h.parent_shop ?? `#${h.parent_id}`}{h.note ? ` · ${h.note}` : ''}</span>)}
      </div>
    </div>
  );
}
function FromUrl() { const id = useSearchParams().get('id') ?? ''; return /^\d+$/.test(id) ? <Retailer key={id} id={id} /> : <div className="page narrow"><Empty text="Retailer not found." /></div>; }
export default function Page() { return <Shell roles={['admin']}><Suspense><FromUrl /></Suspense></Shell>; }
