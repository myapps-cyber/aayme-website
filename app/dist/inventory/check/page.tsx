'use client';
import { Shell } from '@/components/Shell';
import { Failed, Loading } from '@/components/market';
import { ReportView } from '@/components/ReportView';
import { useGet } from '@/lib/hooks';

/** Stock check: does the stock book agree with what the orders and returns say? Anything in a list needs a person to look at it. */
function Check() {
  const q = useGet<any>('/inventory/reconciliation');
  return (
    <div className="page narrow">
      <h1>Stock check</h1>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : <ReportView data={q.data} />}
    </div>
  );
}
export default function Page() { return <Shell roles={['distributor']}><Check /></Shell>; }
