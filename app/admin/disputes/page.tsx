'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { TabBar } from '@/components/AdminBits';
import { Empty, Failed, Loading, when } from '@/components/market';
import { api } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const KIND: Record<string, string> = { lead: 'Lead', incentive: 'Incentive', order: 'Order', coin: 'Coins', other: 'Other' };
type Action = 'none' | 'award_lead' | 'reverse_incentive' | 'reverse_coins' | 'hold' | 'release';
const ACTIONS: Record<string, [Action, string][]> = {
  lead: [['none', 'No change'], ['award_lead', 'Mark sold, pay partner'], ['reverse_incentive', 'Cancel incentive'], ['hold', 'Hold incentive'], ['release', 'Release hold']],
  incentive: [['none', 'No change'], ['reverse_incentive', 'Cancel incentive'], ['hold', 'Hold'], ['release', 'Release hold']],
  order: [['none', 'No change'], ['reverse_incentive', 'Cancel incentive'], ['reverse_coins', 'Take back coins'], ['hold', 'Hold rewards'], ['release', 'Release hold']],
  coin: [['none', 'No change'], ['reverse_coins', 'Take back coins'], ['hold', 'Hold'], ['release', 'Release hold']],
  other: [['none', 'No change']],
};

function Detail({ id, kind, open, onDone }: { id: number; kind: string; open: boolean; onDone: () => void }) {
  const q = useGet<any>(`/admin/business/disputes/${id}`);
  const [text, setText] = useState('');
  const [action, setAction] = useState<Action>('none');
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  if (q.error) return <Failed error={q.error} retry={q.reload} />;
  if (!q.data) return <Loading />;
  const h = q.data.history;
  const link = (rid?: number, label?: string) => (rid ? <Link key={`${label}${rid}`} className="chip" href={`/admin/business/retailer?id=${rid}`}>{label ?? `#${rid}`}</Link> : null);
  async function resolve(status: 'resolved' | 'rejected') {
    setBusy(true);
    try { await api(`/admin/business/disputes/${id}/resolve`, { body: { status, resolution: text.trim(), action: status === 'rejected' ? 'none' : action } }); say('Saved'); onDone(); } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  return (
    <div style={{ display: 'grid', gap: 8, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
      {flash}
      {h?.entry && (<>
        <b>Record</b>
        {Object.entries(h.entry).filter(([, v]) => v != null && typeof v !== 'object').map(([k, v]) => <span key={k} className="muted small">{k.replace(/_/g, ' ')}: {String(v)}</span>)}
        {h.entry.partner && <span className="muted small">partner: #{h.entry.partner.partner_id} via {h.entry.partner.via} · {h.entry.partner.status}</span>}
        {h.entry.incentive && <span className="muted small">incentive #{h.entry.incentive.id}: ₹{h.entry.incentive.amount} · {h.entry.incentive.status}</span>}
        {h.entry.coins && <span className="muted small">coins #{h.entry.coins.id}: {h.entry.coins.coins} · {h.entry.coins.status}</span>}
        <div className="chips">{link(h.entry.partner_id ?? h.entry.holder_id ?? h.entry.partner?.partner_id, 'Partner / Sub Retailer')}{link(h.entry.owner_id ?? h.entry.parent_id ?? h.entry.seller_id, 'Owner / seller')}</div>
      </>)}
      {h?.events?.length > 0 && <b>History</b>}
      {h?.events?.map((e: any, i: number) => <span key={`e${i}`} className="muted small">{when(e.at)} · {e.kind}{e.amount != null ? ` ₹${e.amount}` : ''}{e.coins != null ? ` ${e.coins} coins` : ''}{e.note ? ` · ${e.note}` : ''}{e.actor ? ` · ${e.actor}` : ''}</span>)}
      {h?.audit?.length > 0 && <b>Audit log</b>}
      {h?.audit?.map((a: any, i: number) => <span key={`a${i}`} className="muted small">{when(a.created_at)} · {a.action}{a.actor ? ` · ${a.actor}` : ''}</span>)}
      {open && (<>
        <b>Decision</b>
        <div className="chips">{(ACTIONS[kind] ?? ACTIONS.other).map(([k, label]) => <button key={k} className={`chip ${action === k ? 'on' : ''}`} onClick={() => setAction(k)}>{label}</button>)}</div>
        <div><label className="f" htmlFor={`dec${id}`}>Decision (both shops see it)</label><textarea id={`dec${id}`} className="input" rows={3} value={text} onChange={(e) => setText(e.target.value)} /></div>
        <div className="acts"><button className="btn sm" disabled={busy || text.trim().length < 3} onClick={() => resolve('resolved')}>Resolve</button><button className="btn danger sm" disabled={busy || text.trim().length < 3} onClick={() => resolve('rejected')}>Reject claim</button></div>
      </>)}
    </div>
  );
}

/** Claims between shops about leads, sales and rewards. Read the full trail, then settle it (and fix the money in the same step). */
function Disputes() {
  const [status, setStatus] = useState<'open' | 'resolved' | 'rejected'>('open');
  const [openId, setOpenId] = useState<number | null>(null);
  const q = useGet<any>('/admin/business/disputes', { status });
  return (
    <div className="page narrow">
      <h1>Claims between shops</h1>
      <TabBar tabs={[['open', 'Open'], ['resolved', 'Resolved'], ['rejected', 'Rejected']]} value={status} onChange={(v) => { setStatus(v); setOpenId(null); }} />
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.disputes.length ? <Empty text="No disputes." /> : q.data.disputes.map((d: any) => (
        <div key={d.id} className="box" style={{ display: 'grid', gap: 6 }}>
          <button style={{ all: 'unset', cursor: 'pointer', display: 'grid', gap: 4 }} aria-expanded={openId === d.id} onClick={() => setOpenId(openId === d.id ? null : d.id)}>
            <span className="row-between"><b>{KIND[d.kind]}{d.ref_id ? ` #${d.ref_id}` : ''} · {d.raised_shop ?? ''}</b><span className={`tag ${d.status === 'open' ? 'warn' : d.status === 'resolved' ? 'ok' : ''}`}>{d.status}</span></span>
            {!!d.against_shop && <span className="muted small">Against {d.against_shop}</span>}
            <span>{d.message}</span>
            <span className="muted small">{when(d.created_at)}</span>
            {!!d.resolution && <span className="muted small">Decision: {d.resolution}{d.action && d.action !== 'none' ? ` (${String(d.action).replace(/_/g, ' ')})` : ''}</span>}
          </button>
          {openId === d.id && <Detail id={d.id} kind={d.kind} open={d.status === 'open'} onDone={() => { q.reload(); setOpenId(null); }} />}
        </div>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Disputes /></Shell>; }
