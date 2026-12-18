'use client';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { TabBar, useAsk } from '@/components/AdminBits';
import { Empty, Failed, Loading, when } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const FILTERS: [string, string][] = [['pending', 'Pending'], ['rejected', 'Sent back'], ['approved', 'Approved']];
const fmt = (v: any) => (v && typeof v === 'object' ? JSON.stringify(v) : String(v));

/** Every change made to a product (price, stock, visibility...), newest first, with who did it. */
function History({ id }: { id: number }) {
  const [open, setOpen] = useState(false);
  const q = useGet<any>(open ? `/admin/products/${id}/versions` : null);
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <button className="btn ghost sm" style={{ justifySelf: 'start' }} onClick={() => setOpen(!open)}>{open ? 'Hide history' : 'Price & change history'}</button>
      {open && (q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.versions.length ? <span className="muted small">No changes recorded.</span> : q.data.versions.map((v: any) => (
        <div key={v.version} className="box" style={{ display: 'grid', gap: 2 }}>
          <span className="row-between"><b>Version {v.version}</b><span className="tag">{String(v.change_type).replace(/_/g, ' ')}</span></span>
          <span className="muted small">{when(v.at)}{v.by ? ` · ${v.by}` : ''}</span>
          {Object.entries(v.changes ?? {}).slice(0, 8).map(([k, c]: any) => <span key={k} className="muted small">{k.replace(/_/g, ' ')}: {c && typeof c === 'object' && 'from' in c ? `${fmt(c.from)} → ${fmt(c.to)}` : fmt(c)}</span>)}
        </div>
      )))}
    </div>
  );
}

/** Products waiting for approval before retailers can see them, and the switch that makes approval mandatory for everyone. */
function Products() {
  const [status, setStatus] = useState('pending');
  const settings = useGet<any>('/admin/catalog-settings');
  const q = useGet<any>('/admin/product-review', { status });
  const [busy, setBusy] = useState<number | null>(null);
  const [flash, say] = useFlash();
  const [askNode, ask] = useAsk();
  const reload = () => { q.reload(); settings.reload(); };
  async function review(p: any, action: 'approve' | 'reject', note?: string) {
    setBusy(p.id);
    try { await api(`/admin/products/${p.id}/review`, { body: { action, ...(note ? { note } : {}) } }); say(action === 'approve' ? 'Approved: visible to retailers' : 'Sent back to the distributor'); reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(null); }
  }
  async function setApproval(v: boolean) {
    if (!window.confirm(v ? 'Require approval? New products stay hidden until approved.' : 'Turn approval off? New products will go live immediately.')) return;
    try { await api('/admin/catalog-settings', { method: 'PUT', body: { product_approval_required: v } }); say('Setting saved'); settings.reload(); } catch (e: any) { say(e.message, true); }
  }
  return (
    <div className="page narrow">
      {flash}{askNode}
      <h1>Product review</h1>
      {settings.data && (
        <label className="box check" style={{ alignItems: 'flex-start' }}>
          <input type="checkbox" checked={settings.data.product_approval_required} onChange={(e) => setApproval(e.target.checked)} />
          <span><b>Every new product needs approval</b><br /><span className="muted small">{settings.data.pending_review} waiting for review. When off, products go live as soon as they are saved.</span></span>
        </label>
      )}
      <TabBar tabs={FILTERS} value={status} onChange={setStatus} />
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.products.length ? <Empty text="Nothing here." /> : q.data.products.map((p: any) => (
        <div key={p.id} className="box" style={{ display: 'grid', gap: 6 }}>
          <b>{p.name}</b>
          <span className="muted small">{p.distributor} · {p.category ?? 'No category'}{p.brand ? ` · ${p.brand}` : ''} · {inr(p.price)}/{p.unit} · GST {p.gst_rate_bps / 100}%</span>
          {(p.new_category || p.new_brand) && <div className="acts">{p.new_category && <span className="tag warn">New category</span>}{p.new_brand && <span className="tag warn">New brand</span>}</div>}
          {p.review_note ? <span className="muted small">Note: {p.review_note}</span> : null}
          <div className="acts">
            {p.review_status !== 'approved' && <button className="btn sm" disabled={busy === p.id} onClick={() => review(p, 'approve')}>Approve</button>}
            {p.review_status !== 'rejected' && <button className="btn danger sm" disabled={busy === p.id} onClick={() => ask({ title: `Send back ${p.name}`, label: 'What should change?', min: 3, danger: true, confirm: 'Send back', onSubmit: (note) => review(p, 'reject', note) })}>Send back</button>}
          </div>
          <History id={p.id} />
        </div>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Products /></Shell>; }
