'use client';
import Link from 'next/link';
import { Shell } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { useGet } from '@/lib/hooks';

/** Company employees: who they are, what role they hold, and how many distributors they brought in. */
function Staff() {
  const q = useGet<any>('/admin/staff');
  return (
    <div className="page narrow">
      <div className="row-between"><h1>Company staff</h1><div className="acts"><Link className="btn ghost sm" href="/admin/roles">Roles</Link><Link className="btn sm" href="/admin/staff/form">+ New employee</Link></div></div>
      <span className="muted small">Use Distributors to move distributors between employees in bulk.</span>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.staff.length ? <Empty text="No staff yet." /> : q.data.staff.map((s: any) => (
        <Link key={s.id} href={`/admin/staff/form?id=${s.id}`} className="box" style={{ display: 'grid', gap: 3 }}>
          <span className="row-between"><b>{s.name}</b><span className={`tag ${s.is_active ? 'ok' : 'bad'}`}>{s.is_active ? 'Active' : 'Inactive'}</span></span>
          <span className="muted small">{s.phone}{s.email ? ` · ${s.email}` : ''}</span>
          <span className="muted small">{s.role_name ? `Role: ${s.role_name}` : 'Custom powers'} · {s.actions.length} actions · {s.distributors_created ?? 0} distributors</span>
        </Link>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Staff /></Shell>; }
