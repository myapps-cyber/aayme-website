'use client';
import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Shell } from '@/components/Shell';
import { Failed, Loading } from '@/components/market';
import { useGet } from '@/lib/hooks';

/** One company employee, read-only: contact, territory, role, what they may do, and what they have brought in. */
function View({ id }: { id: string }) {
  const list = useGet<any>('/admin/staff');
  if (list.error) return <div className="page narrow"><Failed error={list.error} retry={list.reload} /></div>;
  if (!list.data) return <div className="page narrow"><Loading /></div>;
  const s = list.data.staff.find((x: any) => String(x.id) === id);
  if (!s) return <div className="page narrow"><p><Link href="/admin/staff" className="muted">← Company staff</Link></p><div className="box muted">This employee was not found.</div></div>;
  const labelOf = (cat: any[], k: string) => cat.find((c) => c.key === k)?.label ?? k;
  return (
    <div className="page narrow">
      <p style={{ margin: '0 0 8px' }}><Link href="/admin/staff" className="muted">← Company staff</Link></p>
      <div className="row-between"><h1>{s.name}</h1><div className="acts"><span className={`tag ${s.is_active ? 'ok' : 'bad'}`}>{s.is_active ? 'Active' : 'Inactive'}</span><Link className="btn sm" href={`/admin/staff/form?id=${s.id}`}>Edit</Link></div></div>
      <div className="box" style={{ display: 'grid', gap: 4 }}>
        <span>Phone: {s.phone}</span>
        <span>Email: {s.email ?? 'Not set'}</span>
        <span>Territory: {s.state ? `${s.zone} zone · ${s.state}${s.district ? ` · ${s.district}` : ''}` : 'Not set'}</span>
        <span>Role: {s.role_name ?? 'Custom powers'}</span>
        <span>Distributors created: {s.distributors_created ?? 0}</span>
      </div>
      <div className="box" style={{ display: 'grid', gap: 4 }}>
        <h2 style={{ margin: 0 }}>What this employee can do</h2>
        {s.actions.length ? s.actions.map((k: string) => <span key={k}>• {labelOf(list.data.action_catalog, k)}</span>) : <span className="muted">Nothing yet</span>}
      </div>
      <div className="box" style={{ display: 'grid', gap: 4 }}>
        <h2 style={{ margin: 0 }}>Distributor features they can hand out</h2>
        {s.grantable.length ? s.grantable.map((k: string) => <span key={k}>• {labelOf(list.data.grant_catalog, k)}</span>) : <span className="muted">None</span>}
      </div>
    </div>
  );
}
function FromUrl() { const id = useSearchParams().get('id') ?? ''; return <View key={id} id={id} />; }
export default function Page() { return <Shell roles={['admin']}><Suspense><FromUrl /></Suspense></Shell>; }
