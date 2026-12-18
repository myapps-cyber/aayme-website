'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** Distributor: who owes what, how old it is, credit terms and payment reminders. */
function Collections() {
  const q = useGet<any>('/collections/receivables');
  const [terms, setTerms] = useState<Record<number, { limit?: string; days?: string }>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const [flash, say] = useFlash();
  const t = q.data?.totals;

  async function saveTerms(id: number) {
    const e = terms[id] ?? {};
    setBusy(id);
    try {
      await api(`/collections/terms/${id}`, { method: 'PUT', body: { ...(e.limit !== undefined ? { credit_limit: e.limit.trim() === '' ? null : e.limit.trim() } : {}), ...(e.days ? { credit_days: Number(e.days) } : {}) } });
      setTerms((x) => { const { [id]: _, ...rest } = x; return rest; }); say('Terms saved'); q.reload();
    } catch (er: any) { say(er.message, true); } finally { setBusy(null); }
  }
  async function remind(id: number) {
    setBusy(id);
    try { await api(`/collections/remind/${id}`, { method: 'POST', body: {} }); say('Reminder sent'); q.reload(); } catch (er: any) { say(er.message, true); } finally { setBusy(null); }
  }

  return (
    <div className="page narrow">
      {flash}
      <div className="row-between"><h1>Collections</h1><div className="acts"><Link className="btn ghost sm" href="/dist/payments">Payments to confirm</Link><Link className="btn ghost sm" href="/dist/reconciliation">Reconciliation</Link></div></div>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !t ? <Loading /> : (<>
        <div className="stats">
          <div className="box"><b style={{ color: 'var(--warn, #b7791f)' }}>{inr(t.total_due)}</b><span className="muted small">Total due</span></div>
          <div className="box"><b style={{ color: Number(t.overdue) ? 'var(--danger)' : undefined }}>{inr(t.overdue)}</b><span className="muted small">Overdue</span></div>
          <div className="box"><b>{inr(t.d1_30)}</b><span className="muted small">1–30 days</span></div>
          <div className="box"><b>{inr(t.d31_60)}</b><span className="muted small">31–60 days</span></div>
          <div className="box"><b>{inr(t.d61_90)}</b><span className="muted small">61–90 days</span></div>
          <div className="box"><b>{inr(t.d90_plus)}</b><span className="muted small">90+ days</span></div>
        </div>
        {!q.data.retailers.length ? <Empty text="No retailers with dues." /> : q.data.retailers.map((r: any) => {
          const e = terms[r.retailer_id] ?? {};
          const dirty = e.limit !== undefined || e.days !== undefined;
          return (
            <div key={r.retailer_id} className="box" style={{ display: 'grid', gap: 8 }}>
              <span className="row-between"><b>{r.shop_name}</b>{Number(r.overdue) > 0 && <span className="tag bad">Overdue {inr(r.overdue)}</span>}</span>
              <span className="muted small">{r.phone} · due {inr(r.total_due)} · limit {r.credit_limit == null ? 'none' : inr(r.credit_limit)} · {r.credit_days} days</span>
              <div className="acts" style={{ alignItems: 'end' }}>
                <div style={{ width: 150 }}><label className="f" htmlFor={`l${r.retailer_id}`}>Credit limit (₹)</label><input id={`l${r.retailer_id}`} className="input" inputMode="decimal" value={e.limit ?? ''} placeholder={r.credit_limit == null ? 'none' : String(r.credit_limit)} onChange={(ev) => setTerms({ ...terms, [r.retailer_id]: { ...e, limit: ev.target.value.replace(/[^\d.]/g, '') } })} /></div>
                <div style={{ width: 120 }}><label className="f" htmlFor={`d${r.retailer_id}`}>Credit days</label><input id={`d${r.retailer_id}`} className="input" inputMode="numeric" value={e.days ?? ''} placeholder={String(r.credit_days)} onChange={(ev) => setTerms({ ...terms, [r.retailer_id]: { ...e, days: ev.target.value.replace(/\D/g, '') } })} /></div>
                <button className="btn ghost sm" disabled={!dirty || busy === r.retailer_id} onClick={() => saveTerms(r.retailer_id)}>Save terms</button>
              </div>
              <div className="acts">
                <Link className="btn sm" href={`/dist/ledger?retailer_id=${r.retailer_id}&name=${encodeURIComponent(r.shop_name)}`}>Open khata</Link>
                <button className="btn ghost sm" disabled={!r.can_remind || Number(r.total_due) <= 0 || busy === r.retailer_id} onClick={() => remind(r.retailer_id)}>Send reminder</button>
                {!r.can_remind && <span className="muted small" style={{ alignSelf: 'center' }}>Reminded recently (one per 24 hours)</span>}
              </div>
            </div>
          );
        })}
      </>)}
    </div>
  );
}
export default function Page() { return <Shell roles={['distributor']}><Collections /></Shell>; }
