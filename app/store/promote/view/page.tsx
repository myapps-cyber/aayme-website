'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Shell, useFlash } from '@/components/Shell';
import { LeadCard, TermsList, dayOf } from '@/components/Business';
import { Empty, Failed, Loading, Picture } from '@/components/market';
import { api } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const METHOD: Record<string, string> = { same: 'Shops in my pincode', selected: 'Shops in chosen pincodes', nearby: 'Shops nearby', district: 'Shops in my district', state: 'Shops in my state' };

/** One of my promotions: its terms, who joined, the leads, and pausing or ending it. */
function Promotion({ id }: { id: string }) {
  const p0 = useSearchParams().get('reached');
  const q = useGet<any>(`/store/promotions/${id}`);
  const [tab, setTab] = useState('leads');
  const [flash, say] = useFlash();
  if (q.error) return <div className="page narrow"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page narrow"><Loading /></div>;
  const p = q.data; const t = p.target;
  const ended = p.status === 'ended' || new Date(p.terms.valid_until).getTime() <= Date.now();
  async function status(s: 'active' | 'paused' | 'ended') {
    if (s === 'ended' && !window.confirm('End this offer? Partners cannot bring new leads. Leads already brought can still be closed. This cannot be undone.')) return;
    try { await api(`/store/promotions/${id}/status`, { body: { status: s } }); q.reload(); } catch (e: any) { say(e.message, true); }
  }
  return (
    <div className="page narrow">
      {flash}
      {p0 != null && <div className="box" style={{ borderColor: 'var(--green)' }}>Published. {p0} {p0 === '1' ? 'shop was' : 'shops were'} told about it.</div>}
      <div className="box" style={{ display: 'grid', gap: 8 }}>
        <div className="line" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div className="thumb"><Picture src={p.image_url} alt={p.title} /></div>
          <div style={{ flex: 1, minWidth: 180, display: 'grid', gap: 4 }}>
            <h1 style={{ margin: 0 }}>{p.title}</h1>
            <div className="acts"><span className={`tag ${!ended && p.status === 'active' ? 'ok' : 'warn'}`}>{ended ? 'Ended' : p.status === 'active' ? 'Running' : 'Paused'}</span><span className="tag">Version {p.terms.version}</span></div>
            <span className="muted small">{METHOD[t.method] ?? t.method}{t.method === 'selected' ? `: ${t.pincodes.join(', ')}` : t.method === 'nearby' ? ` (${t.radius_km} km)` : t.method === 'district' ? `: ${t.district}` : t.method === 'state' ? `: ${t.state}` : t.main_pincode ? `: ${t.main_pincode}` : ''}</span>
            {!!t.categories.length && <span className="muted small">Shops selling {t.categories.join(', ')}</span>}
          </div>
        </div>
        {p.status !== 'ended' && (
          <div className="acts">
            <Link className="btn ghost sm" href={`/store/promote/form?id=${id}`}>Edit</Link>
            {p.status === 'active' ? <button className="btn ghost sm" onClick={() => status('paused')}>Pause</button> : <button className="btn ghost sm" onClick={() => status('active')}>Resume</button>}
            <button className="btn danger sm" onClick={() => status('ended')}>End</button>
          </div>
        )}
      </div>
      <div className="chips">{([['leads', `Leads (${p.leads.length})`], ['partners', `Partners (${p.partners.length})`], ['terms', 'Terms']] as const).map(([v, l]) => <button key={v} className={`chip ${tab === v ? 'on' : ''}`} onClick={() => setTab(v)}>{l}</button>)}</div>
      {tab === 'leads' ? (!p.leads.length ? <Empty text="No leads yet. Partners will send customers here." /> : p.leads.map((l: any) => <LeadCard key={l.id} l={{ ...l, title: undefined }} owner onChanged={q.reload} />))
        : tab === 'partners' ? (!p.partners.length ? <Empty text="No shop has joined yet." /> : p.partners.map((x: any) => (
          <div key={x.id} className="box row-between" style={{ alignItems: 'flex-start' }}>
            <div style={{ display: 'grid', gap: 2 }}><b>{x.shop ?? 'Shop'}</b><span className="muted small">Joined {dayOf(x.accepted_at)} · terms version {x.accepted_version}</span><span className="muted small">{x.leads} leads · {x.won} sold</span></div>
            <div style={{ display: 'grid', gap: 4, justifyItems: 'end' }}>
              {x.status !== 'active' && <span className="tag warn">Left</span>}
              {x.accepted_version !== p.terms.version && x.status === 'active' && <span className="tag warn">On older terms</span>}
              {!!x.phone && <a className="btn ghost sm" href={`tel:${x.phone}`}>Call</a>}
            </div>
          </div>
        ))) : (<><TermsList t={p.terms} showIncentive /><span className="muted small">Changing the price or what partners earn makes a new version. Shops that already joined keep their terms until they accept the new ones.</span></>)}
    </div>
  );
}
function FromUrl() { const id = useSearchParams().get('id') ?? ''; return /^\d+$/.test(id) ? <Promotion key={id} id={id} /> : <div className="page narrow"><Empty text="Promotion not found." /></div>; }
export default function Page() { return <Shell roles={['retailer']}><Suspense><FromUrl /></Suspense></Shell>; }
