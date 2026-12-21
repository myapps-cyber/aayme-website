'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Shell } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { StatusTag, when } from '@/components/Support';
import { useDebounced, useGet } from '@/lib/hooks';

const mins = (m: number | null) => (m == null ? '–' : m >= 120 ? `${Math.round(m / 60)} h` : `${m} min`);

/** The support desk: every request from retailers and distributors, most urgent first, with the numbers that matter. */
function Desk() {
  const [f, setF] = useState({ status: 'active', assignee: '', priority: '', overdue: false, q: '' });
  const q = useDebounced(f.q.trim());
  const stats = useGet<any>('/support/desk/stats');
  const list = useGet<any>('/support/desk/tickets', { status: f.status, assignee: f.assignee || undefined, priority: f.priority || undefined, overdue: f.overdue ? '1' : undefined, q: q || undefined });
  const s = stats.data;
  return (
    <div className="page" style={{ display: 'grid', gap: 12 }}>
      <h1 style={{ margin: 0 }}>Support desk</h1>
      {s && (
        <div className="stats" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 10 }}>
          <div className="box"><b>{s.open_now}</b><span className="muted small">Open now</span></div>
          <div className="box"><b style={{ color: s.unassigned_now ? 'var(--warn)' : undefined }}>{s.unassigned_now}</b><span className="muted small">Not taken yet</span></div>
          <div className="box"><b style={{ color: s.breached_now ? 'var(--danger)' : undefined }}>{s.breached_now}</b><span className="muted small">Past target time</span></div>
          <div className="box"><b>{mins(s.avg_first_response_minutes)}</b><span className="muted small">First reply (30 days)</span></div>
          <div className="box"><b>{mins(s.avg_resolution_minutes)}</b><span className="muted small">To resolve (30 days)</span></div>
          <div className="box"><b>{s.satisfaction ? `${s.satisfaction.average} ★` : '–'}</b><span className="muted small">{s.satisfaction ? `${s.satisfaction.responses} ratings` : 'No ratings yet'}</span></div>
        </div>)}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <select className="input" style={{ width: 'auto' }} value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })} aria-label="Status">
          <option value="active">Open and in progress</option><option value="open">Open</option><option value="in_progress">In progress</option><option value="waiting_customer">Waiting for customer</option><option value="resolved">Resolved</option><option value="closed">Closed</option><option value="all">All</option>
        </select>
        <select className="input" style={{ width: 'auto' }} value={f.assignee} onChange={(e) => setF({ ...f, assignee: e.target.value })} aria-label="Assigned to"><option value="">Anyone</option><option value="me">Mine</option><option value="none">Not taken</option></select>
        <select className="input" style={{ width: 'auto' }} value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })} aria-label="Priority"><option value="">Any priority</option><option value="urgent">Urgent</option><option value="high">High</option><option value="normal">Normal</option><option value="low">Low</option></select>
        <label className="small" style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={f.overdue} onChange={(e) => setF({ ...f, overdue: e.target.checked })} />Overdue only</label>
        <input className="input" style={{ maxWidth: 240, marginLeft: 'auto' }} placeholder="Search title, number or shop" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} aria-label="Search" />
      </div>
      {list.error ? <Failed error={list.error} retry={list.reload} /> : !list.data ? <Loading /> : !list.data.tickets.length ? <Empty text="No tickets match." />
        : list.data.tickets.map((t: any) => (
          <Link key={t.id} href={`/admin/desk/ticket?id=${t.id}`} className="box" style={{ display: 'grid', gap: 4 }}>
            <span className="row-between" style={{ gap: 8 }}><b>#{t.id} · {t.subject}</b><span style={{ display: 'flex', gap: 6 }}>
              {t.priority !== 'normal' && <span className={`tag ${t.priority === 'low' ? '' : 'bad'}`}>{t.priority}</span>}
              {t.sla && t.sla !== 'ok' && <span className="tag bad">{String(t.sla).replace('_', ' ')}</span>}<StatusTag status={t.status} /></span></span>
            <span className="muted small">{t.requester} ({t.requester_role}) · {t.category} · {t.assignee ? `with ${t.assignee}` : 'not taken'} · last update {when(t.last_activity_at)}</span>
          </Link>))}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Desk /></Shell>; }
