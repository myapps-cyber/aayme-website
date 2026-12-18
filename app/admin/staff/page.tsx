'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Shell, useFlash } from '@/components/Shell';

export default function Staff() {
  const [staff, setStaff] = useState<any[] | null>(null);
  const [flashNode, flash] = useFlash();
  useEffect(() => { api('/admin/staff').then((r) => setStaff(r.staff)).catch((e) => { flash(e.message, true); setStaff([]); }); }, []);  // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Shell roles={['admin']}>
      <h2 style={{ margin: '20px 0 12px' }}>Company staff</h2>
      {flashNode}
      <p className="muted small">Staff accounts and their permissions are created and edited in the AAYME app. Use Distributors to move distributors between them in bulk.</p>
      {!staff ? <div className="skel" style={{ height: 100 }} /> : !staff.length ? <div className="box muted">No staff yet.</div> : (
        <div style={{ display: 'grid', gap: 10 }}>
          {staff.map((s) => (
            <div key={s.id} className="box" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 200 }}><b>{s.name}</b><div className="muted small">{s.phone}{s.email ? ` · ${s.email}` : ''}{s.role_name ? ` · ${s.role_name}` : ''}</div></div>
              <span className="tag">{s.distributors_created ?? 0} distributors</span>
              <span className={`tag ${s.is_active ? 'ok' : 'bad'}`}>{s.is_active ? 'Active' : 'Inactive'}</span>
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}
