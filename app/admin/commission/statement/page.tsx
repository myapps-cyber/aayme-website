'use client';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Shell } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const day = (v: unknown) => { const d = new Date(String(v)); return isNaN(+d) ? String(v) : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }); };

/** One commission statement with every order entry it contains, so a payout can be checked line by line before it is paid. */
function Statement({ id }: { id: string }) {
  const q = useGet<any>(`/admin/commission/settlements/${id}`);
  if (q.error) return <div className="page narrow"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page narrow"><Loading /></div>;
  const s = q.data;
  return (
    <div className="page narrow">
      <div className="box" style={{ display: 'grid', gap: 4 }}>
        <span className="row-between"><h1 style={{ margin: 0 }}>#{s.id} · {s.business_name}</h1><span className={`tag ${s.status === 'paid' ? 'ok' : s.status === 'cancelled' ? 'bad' : 'warn'}`}>{s.status}</span></span>
        <span className="muted small">{day(s.period_from)} to {day(s.period_to)} · {s.entry_count} entries</span>
        <b style={{ fontSize: 24 }}>{inr(s.amount)}</b>
        {s.payment_ref ? <span className="muted small">Paid · reference {s.payment_ref}</span> : null}
        {s.note ? <span className="muted small">Note: {s.note}</span> : null}
      </div>
      <h2>Entries</h2>
      {s.entries.map((e: any) => (
        <div key={e.id} className="box" style={{ display: 'grid', gap: 2 }}>
          <span className="row-between"><span>Order #{e.order_id} · {e.kind}</span><b style={{ color: Number(e.amount) < 0 ? 'var(--green)' : undefined }}>{inr(e.amount)}</b></span>
          <span className="muted small">Basis {inr(e.basis)} · {e.mode === 'percent' ? `${e.value}%` : `₹${e.value}/unit`} · {new Date(e.at).toLocaleDateString('en-IN')}</span>
        </div>
      ))}
    </div>
  );
}
function FromUrl() { const id = useSearchParams().get('id') ?? ''; return /^\d+$/.test(id) ? <Statement key={id} id={id} /> : <div className="page narrow"><Empty text="Statement not found." /></div>; }
export default function Page() { return <Shell roles={['admin']}><Suspense><FromUrl /></Suspense></Shell>; }
