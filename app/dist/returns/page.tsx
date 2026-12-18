'use client';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api, getSession, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** Returns retailers ask for: the distributor approves (credit note, and the items back in stock if chosen) or rejects with a reason. Employees can only look. */
function Returns() {
  const canResolve = getSession()?.role === 'distributor';
  const q = useGet<any>('/returns');
  const [note, setNote] = useState<Record<number, string>>({});
  const [restock, setRestock] = useState(true);
  const [busy, setBusy] = useState<number | null>(null);
  const [flash, say] = useFlash();
  async function resolve(r: any, action: 'approve' | 'reject') {
    const n = note[r.id]?.trim();
    if (action === 'reject' && !n) { say('Say why the return is rejected.', true); return; }
    if (!window.confirm(action === 'approve' ? `Approve return #${r.id} (${inr(r.total)})? A credit note is added to the retailer’s khata.` : `Reject return #${r.id}?`)) return;
    setBusy(r.id);
    try { await api(`/returns/${r.id}/resolve`, { method: 'POST', body: { action, ...(action === 'approve' ? { restock } : {}), ...(n ? { note: n } : {}) } }); say(action === 'approve' ? 'Approved' : 'Rejected'); q.reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(null); }
  }
  return (
    <div className="page narrow">
      {flash}
      <h1>Returns</h1>
      {canResolve && <label className="check"><input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />Put approved items back in stock</label>}
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.returns.length ? <Empty text="No returns." /> : q.data.returns.map((r: any) => (
        <div key={r.id} className="box" style={{ display: 'grid', gap: 6 }}>
          <span className="row-between"><b>Return #{r.id} · order #{r.order_id}</b><span className={`tag ${r.status === 'approved' ? 'ok' : r.status === 'rejected' ? 'bad' : 'warn'}`}>{r.status}</span></span>
          <span className="muted small">{r.shop_name ?? r.business_name} · {inr(r.total)} · {new Date(r.created_at).toLocaleDateString('en-IN')}</span>
          <span className="muted small">Reason: {r.reason}</span>
          {r.items.map((i: any) => <span key={i.product_id} className="muted small">• {i.name} × {i.qty}</span>)}
          {r.resolution_note ? <span className="muted small">Distributor: {r.resolution_note}</span> : null}
          {canResolve && r.status === 'requested' && (<>
            <div><label className="f" htmlFor={`n${r.id}`}>Note (required to reject)</label><input id={`n${r.id}`} className="input" value={note[r.id] ?? ''} onChange={(e) => setNote({ ...note, [r.id]: e.target.value })} /></div>
            <div className="acts"><button className="btn sm" disabled={busy === r.id} onClick={() => resolve(r, 'approve')}>Approve</button><button className="btn danger sm" disabled={busy === r.id} onClick={() => resolve(r, 'reject')}>Reject</button></div>
          </>)}
        </div>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['distributor', 'employee', 'retailer']}><Returns /></Shell>; }
