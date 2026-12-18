'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading, when } from '@/components/market';
import { api } from '@/lib/api';
import { useGet } from '@/lib/hooks';

type Kind = 'lead' | 'incentive' | 'order' | 'coin' | 'other';
const KINDS: [Kind, string][] = [['lead', 'Lead'], ['order', 'Order'], ['incentive', 'Incentive'], ['coin', 'Coins'], ['other', 'Other']];
const REF: Record<Kind, string> = { lead: 'Lead number', order: 'Order number', incentive: 'Incentive number', coin: 'Coin entry number', other: '' };

/** Claims to AAYME about a lead, a sale or a reward with another shop, and what AAYME decided. */
function Disputes() {
  const p = useSearchParams();
  const q = useGet<any>('/store/disputes');
  const [kind, setKind] = useState<Kind>((KINDS.find(([k]) => k === p.get('kind'))?.[0] ?? 'lead') as Kind);
  const [ref, setRef] = useState(p.get('ref') ?? '');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  async function send() {
    setBusy(true);
    try { await api('/store/disputes', { body: { kind, ref_id: kind === 'other' ? null : Number(ref.replace(/\D/g, '')) || null, message: message.trim() } }); say('Sent to AAYME'); setMessage(''); setRef(''); q.reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  return (
    <div className="page narrow">
      {flash}
      <h1>Report a problem</h1>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <span className="muted small">For example: a lead you brought was sold but marked not sold, an incentive or coins look wrong, or an order was not counted. AAYME checks the records and decides.</span>
        <div className="chips">{KINDS.map(([k, l]) => <button key={k} className={`chip ${kind === k ? 'on' : ''}`} onClick={() => setKind(k)}>{l}</button>)}</div>
        {kind !== 'other' && <div><label className="f" htmlFor="dr">{REF[kind]}</label><input id="dr" className="input" inputMode="numeric" value={ref} onChange={(e) => setRef(e.target.value)} /></div>}
        <div><label className="f" htmlFor="dm">What went wrong</label><textarea id="dm" className="input" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} /></div>
        <button className="btn" disabled={busy || message.trim().length < 10 || (kind !== 'other' && !ref.trim())} onClick={send}>Send to AAYME</button>
      </div>
      <h2>My claims</h2>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.disputes.length ? <Empty text="No claims." /> : q.data.disputes.map((d: any) => (
        <div key={d.id} className="box" style={{ display: 'grid', gap: 4 }}>
          <span className="row-between"><b>{KINDS.find(([k]) => k === d.kind)?.[1] ?? d.kind}{d.ref_id ? ` #${d.ref_id}` : ''}{d.mine ? '' : ` · raised by ${d.raised_shop ?? 'a shop'}`}</b><span className={`tag ${d.status === 'open' ? 'warn' : d.status === 'resolved' ? 'ok' : ''}`}>{d.status === 'open' ? 'Being checked' : d.status === 'resolved' ? 'Resolved' : 'Closed'}</span></span>
          <span>{d.message}</span>
          <span className="muted small">{when(d.created_at)}</span>
          {!!d.resolution && <span className="muted small">AAYME: {d.resolution}</span>}
        </div>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Suspense><Disputes /></Suspense></Shell>; }
