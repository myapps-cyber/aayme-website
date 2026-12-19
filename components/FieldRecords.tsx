'use client';
import { useState } from 'react';
import { Empty, Failed, Loading, when } from '@/components/market';
import { mediaUrl } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const LABEL: Record<string, string> = { branding: 'Branding', expiry_pickup: 'Expired goods taken back', return_pickup: 'Returned goods taken back' };
const KINDS: [string, string][] = [['', 'All'], ['branding', 'Branding'], ['expiry_pickup', 'Expired'], ['return_pickup', 'Returns']];

/** The field records visible to this person (the distributor's office, the employee who made them, or the retailer they are about). */
export function FieldRecordList() {
  const [kind, setKind] = useState('');
  const q = useGet<any>('/field/logs', { kind: kind || undefined, limit: 60 });
  return (
    <>
      <h2>Records</h2>
      <div className="chips">{KINDS.map(([v, l]) => <button key={l} className={`chip ${kind === v ? 'on' : ''}`} onClick={() => setKind(v)}>{l}</button>)}</div>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.logs.length ? <Empty text="No records yet." /> : q.data.logs.map((l: any) => (
        <div key={l.id} className="box" style={{ display: 'grid', gap: 4 }}>
          <b>{LABEL[l.kind] ?? l.kind}{l.title ? ` · ${l.title}` : ''}</b>
          <span className="muted small">{l.shop_name} · by {l.employee_name} · {when(l.created_at)}</span>
          {l.product_name ? <span className="muted small">{l.product_name} × {l.qty}</span> : null}
          {l.note ? <span className="muted small">{l.note}</span> : null}
          {l.photo_url ? <a href={mediaUrl(l.photo_url) ?? undefined} target="_blank" rel="noreferrer noopener"><img src={mediaUrl(l.photo_url) ?? undefined} alt="Field record photo" style={{ width: '100%', maxHeight: 280, objectFit: 'cover', borderRadius: 8 }} /></a> : null}
        </div>
      ))}
    </>
  );
}
