'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Shell, useFlash } from '@/components/Shell';

const daysLeft = (iso: string) => Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000);

export default function AdminDistributors() {
  const [list, setList] = useState<any[] | null>(null);
  const [staff, setStaff] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [fromEmp, setFromEmp] = useState<number | null>(null);
  const [moving, setMoving] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [flashNode, flash] = useFlash();

  const load = useCallback(() => api('/admin/distributors').then((r) => setList(r.distributors)).catch((e) => { flash(e.message, true); setList([]); }), []);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); api('/admin/staff').then((r) => setStaff(r.staff.filter((s: any) => s.is_active))).catch(() => {}); }, [load]);

  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  async function moveMany(employee_id: number, from?: number) {
    setBusy(true);
    try {
      const r = await api('/admin/distributors/bulk-employee', { method: 'PUT', body: from ? { from_employee_id: from, employee_id } : { distributor_ids: picked, employee_id } });
      flash(`${r.moved} distributor${r.moved === 1 ? '' : 's'} now managed by ${r.employee}.`); setPicked([]); setSelecting(false); setFromEmp(null); load();
    } catch (e: any) { flash(e.message, true); } finally { setBusy(false); }
  }
  async function moveOne(id: number, employee_id: number) {
    try { await api(`/admin/distributors/${id}/employee`, { method: 'PUT', body: { employee_id } }); setMoving(null); flash('Moved'); load(); } catch (e: any) { flash(e.message, true); }
  }
  const shown = (list ?? []).filter((d) => !text.trim() || `${d.business_name} ${d.owner_name} ${d.phone}`.toLowerCase().includes(text.trim().toLowerCase()));

  return (
    <Shell roles={['admin']}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', margin: '20px 0 12px' }}>
        <h2 style={{ margin: 0, flex: 1 }}>Distributors</h2>
        <button className="btn ghost sm" onClick={() => { setSelecting(!selecting); setPicked([]); setFromEmp(null); }}>{selecting ? 'Done' : 'Select many'}</button>
      </div>
      {flashNode}
      {selecting && (
        <div className="box" style={{ display: 'grid', gap: 10, marginBottom: 12 }}>
          <div className="muted">{picked.length} selected. Move them to:</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {staff.map((s) => <button key={s.id} className="chip" disabled={!picked.length || busy} onClick={() => moveMany(s.id)}>{s.name}</button>)}
            <button className="btn ghost sm" onClick={() => setPicked(shown.map((d) => d.id))}>Select all</button>
          </div>
          <div className="muted">Or move everything one employee looks after to another:</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{staff.map((s) => <button key={s.id} className={`chip ${fromEmp === s.id ? 'on' : ''}`} onClick={() => setFromEmp(fromEmp === s.id ? null : s.id)}>All of {s.name}</button>)}</div>
          {fromEmp !== null && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{staff.filter((s) => s.id !== fromEmp).map((s) => <button key={s.id} className="chip" disabled={busy} onClick={() => moveMany(s.id, fromEmp)}>→ {s.name}</button>)}</div>}
        </div>
      )}
      <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by business, owner or phone" aria-label="Search distributors" style={{ marginBottom: 12 }} />
      {!list ? <div className="skel" style={{ height: 100 }} /> : !shown.length ? <div className="box muted">No distributors.</div> : (
        <div style={{ display: 'grid', gap: 10 }}>
          {shown.map((d) => {
            const left = daysLeft(d.subscription_ends_at);
            const bad = !d.is_active || left < 0;
            return (
              <div key={d.id} className="box" style={{ display: 'grid', gap: 6, borderColor: picked.includes(d.id) ? 'var(--green)' : undefined, cursor: selecting ? 'pointer' : undefined }} onClick={selecting ? () => toggle(d.id) : undefined}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <b>{selecting ? (picked.includes(d.id) ? '☑ ' : '☐ ') : ''}{d.business_name}</b>
                  <span className={`tag ${bad ? 'bad' : left <= 7 ? 'warn' : 'ok'}`}>{!d.is_active ? 'Suspended' : left < 0 ? 'Expired' : `${left}d left`}</span>
                </div>
                <div className="muted small">{d.owner_name} · {d.phone} · {d.retailers} retailers · {d.orders} orders</div>
                <div className="muted small">Managed by {d.created_by_name ?? 'nobody'}</div>
                {!selecting && (
                  <div>
                    <button className="btn ghost sm" onClick={() => setMoving(moving === d.id ? null : d.id)}>{moving === d.id ? 'Choose an employee' : 'Move to another employee'}</button>
                    {moving === d.id && <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>{staff.filter((s) => s.id !== d.created_by).map((s) => <button key={s.id} className="chip" onClick={() => moveOne(d.id, s.id)}>{s.name}</button>)}</div>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Shell>
  );
}
