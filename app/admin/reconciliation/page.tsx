'use client';
import { useState } from 'react';
import { Shell } from '@/components/Shell';
import { Failed, Loading } from '@/components/market';
import { ReportView } from '@/components/ReportView';
import { useGet } from '@/lib/hooks';

/** Money that does not add up (unconfirmed payments, ledger drift) needs a human. */
function Recon() {
  const [days, setDays] = useState('30');
  const q = useGet<any>('/admin/reconciliation', { days });
  return (
    <div className="page narrow">
      <h1>Reconciliation</h1>
      <div className="chips">{['7', '30', '90'].map((d) => <button key={d} className={`chip ${days === d ? 'on' : ''}`} onClick={() => setDays(d)}>{d} days</button>)}</div>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : <ReportView data={q.data} />}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Recon /></Shell>; }
