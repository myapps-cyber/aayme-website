'use client';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { PermissionToggles } from '@/components/Permissions';
import { Failed, Loading } from '@/components/market';
import { api } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** Reusable permission roles for company employees. Choose a role in the employee form instead of ticking each power. */
function Roles() {
  const q = useGet<any>('/admin/roles');
  const [edit, setEdit] = useState<any | null>(null);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [actions, setActions] = useState<string[]>([]);
  const [grantable, setGrantable] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const reset = () => { setEdit(null); setName(''); setDesc(''); setActions([]); setGrantable([]); };
  function pick(r: any) {
    if (r.is_system) { say('Built-in roles cannot be changed. Create a copy with the powers you want.', true); return; }
    setEdit(r); setName(r.name); setDesc(r.description ?? ''); setActions(r.actions); setGrantable(r.grantable); window.scrollTo(0, 0);
  }
  function copy(r: any) { setEdit(null); setName(`${r.name} (copy)`); setDesc(r.description ?? ''); setActions(r.actions); setGrantable(r.grantable); window.scrollTo(0, 0); }
  async function save() {
    setBusy(true);
    try { await api(edit ? `/admin/roles/${edit.id}` : '/admin/roles', { method: edit ? 'PUT' : 'POST', body: { name: name.trim(), description: desc.trim() || null, actions, grantable } }); say('Role saved'); reset(); q.reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  async function del(r: any) {
    if (!window.confirm(`Delete the role “${r.name}”?`)) return;
    try { await api(`/admin/roles/${r.id}`, { method: 'DELETE' }); say('Role deleted'); q.reload(); } catch (e: any) { say(e.message, true); }
  }
  if (q.error) return <div className="page narrow"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page narrow"><Loading /></div>;
  return (
    <div className="page narrow">
      {flash}
      <h1>Employee roles</h1>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <h2 style={{ margin: 0 }}>{edit ? `Edit role “${edit.name}”` : 'New role'}</h2>
        <div><label className="f" htmlFor="rn">Name</label><input id="rn" className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div><label className="f" htmlFor="rd">Description</label><input id="rd" className="input" value={desc} onChange={(e) => setDesc(e.target.value)} /></div>
        <b>Can do</b><PermissionToggles catalog={q.data.action_catalog} value={actions} onChange={setActions} />
        <b>Can hand out to distributors</b><PermissionToggles catalog={q.data.grant_catalog} value={grantable} onChange={setGrantable} />
        <div className="acts"><button className="btn" disabled={busy || name.trim().length < 2} onClick={save}>{edit ? 'Save role' : 'Create role'}</button>{(edit || name) && <button className="btn ghost" onClick={reset}>Cancel</button>}</div>
      </div>
      {q.data.roles.map((r: any) => (
        <div key={r.id} className="box" style={{ display: 'grid', gap: 6 }}>
          <span className="row-between"><b>{r.name}</b>{r.is_system && <span className="tag">Built-in</span>}</span>
          <span className="muted small">{r.description ?? ''} {r.actions.length} actions · {r.grantable.length} grantable · {r.members} members</span>
          <div className="acts">
            {!r.is_system && <button className="btn ghost sm" onClick={() => pick(r)}>Edit</button>}
            <button className="btn ghost sm" onClick={() => copy(r)}>Make a copy</button>
            {!r.is_system && <button className="btn danger sm" onClick={() => del(r)}>Delete</button>}
          </div>
        </div>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Roles /></Shell>; }
