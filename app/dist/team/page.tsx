'use client';
import { useCallback, useEffect, useState } from 'react';
import { PasswordInput } from '@/components/PasswordInput';
import { api } from '@/lib/api';
import { Shell, useFlash } from '@/components/Shell';

export default function Team() {
  const [team, setTeam] = useState<any[] | null>(null);
  const [f, setF] = useState({ name: '', phone: '', password: '', email: '', kind: 'sales' });
  const [busy, setBusy] = useState(false);
  const [flashNode, flash] = useFlash();
  const load = useCallback(() => api('/distributor/employees').then((r) => setTeam(r.employees)).catch((e) => { flash(e.message, true); setTeam([]); }), []);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  const set = (k: string) => (e: React.ChangeEvent<any>) => setF((s) => ({ ...s, [k]: e.target.value }));

  async function add(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try { await api('/distributor/employees', { body: { name: f.name.trim(), phone: f.phone, password: f.password, kind: f.kind, ...(f.email.trim() ? { email: f.email.trim() } : {}) } }); setF({ name: '', phone: '', password: '', email: '', kind: 'sales' }); flash('Team member added'); load(); }
    catch (err: any) { flash(err.message, true); } finally { setBusy(false); }
  }
  async function patch(id: number, body: Record<string, unknown>) {
    try { await api(`/distributor/employees/${id}`, { method: 'PUT', body }); load(); } catch (err: any) { flash(err.message, true); }
  }

  return (
    <Shell roles={['distributor']}>
      <h2 style={{ margin: '20px 0 12px' }}>Team</h2>
      {flashNode}
      <form onSubmit={add} className="box" style={{ display: 'grid', gap: 10, marginBottom: 16 }}>
        <b>Add a sales or delivery person</b>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input className="input" style={{ flex: '1 1 180px' }} required minLength={2} placeholder="Name" value={f.name} onChange={set('name')} />
          <input className="input" style={{ flex: '1 1 150px' }} required inputMode="numeric" maxLength={10} pattern="\d{10}" placeholder="10-digit phone" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} />
          <PasswordInput className="input" style={{ flex: '1 1 180px' }} required minLength={8} placeholder="Password (8+ characters)" value={f.password} onChange={set('password')} />
          <input className="input" style={{ flex: '1 1 200px' }} type="email" placeholder="Email (optional)" value={f.email} onChange={set('email')} />
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button type="button" className={`chip ${f.kind === 'sales' ? 'on' : ''}`} onClick={() => setF({ ...f, kind: 'sales' })}>Sales person</button>
          <button type="button" className={`chip ${f.kind === 'delivery' ? 'on' : ''}`} onClick={() => setF({ ...f, kind: 'delivery' })}>Delivery person</button>
          <button className="btn sm" disabled={busy} style={{ marginLeft: 'auto' }}>Add</button>
        </div>
      </form>
      {!team ? <div className="skel" style={{ height: 100 }} /> : !team.length ? <div className="box muted">No team members yet.</div> : (
        <div style={{ display: 'grid', gap: 10 }}>
          {team.map((e) => (
            <div key={e.id} className="box" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 200 }}>
                <b>{e.name}</b> <span className="tag">{e.kind === 'delivery' ? 'Delivery' : 'Sales'}</span> {!e.is_active && <span className="tag bad">Inactive</span>} {e.is_active && !e.is_available && <span className="tag warn">On leave</span>}
                <div className="muted small">{e.phone} · {e.open_orders} open orders · {e.delivered_today} delivered today · {e.retailers ?? 0} retailers</div>
              </div>
              <button className="btn ghost sm" onClick={() => patch(e.id, { kind: e.kind === 'delivery' ? 'sales' : 'delivery' })}>Make {e.kind === 'delivery' ? 'sales' : 'delivery'}</button>
              <button className="btn ghost sm" onClick={() => patch(e.id, { is_active: !e.is_active })}>{e.is_active ? 'Deactivate' : 'Activate'}</button>
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}
