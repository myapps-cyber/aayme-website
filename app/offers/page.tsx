'use client';
import { useEffect } from 'react';
import { Shell } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** Offers and schemes from the retailer's distributors. New ones are highlighted, then marked seen. */
function Offers() {
  const q = useGet<any>('/announcements');
  useEffect(() => { if (q.data?.unread) api('/announcements/seen', { method: 'POST', body: {} }).catch(() => {}); }, [q.data?.unread]);
  return (
    <div className="page narrow">
      <h1>Offers from distributors</h1>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.offers.length ? <Empty text="No offers right now." /> : q.data.offers.map((a: any) => (
        <div key={a.id} className="box" style={{ display: 'grid', gap: 4, borderColor: a.unread ? 'var(--green)' : undefined }}>
          <span className="row-between"><b>{a.title}</b>{a.unread && <span className="tag ok">New</span>}</span>
          <span>{a.body}</span>
          {a.product_name ? <span className="muted small">On: {a.product_name}</span> : null}
          <span className="muted small">{a.distributor_name} · {a.valid_until ? `valid until ${String(a.valid_until).slice(0, 10)}` : new Date(a.created_at).toLocaleDateString('en-IN')}</span>
        </div>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Offers /></Shell>; }
