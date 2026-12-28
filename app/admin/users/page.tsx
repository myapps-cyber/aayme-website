'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api } from '@/lib/api';
import { useDebounced, useGet } from '@/lib/hooks';

const ROLES: [string, string][] = [['', 'All'], ['company_employee', 'Company staff'], ['distributor', 'Distributors'], ['employee', 'Dist. employees'], ['retailer', 'Retailers']];

/** Find any account and suspend or restore it. */
function Users() {
  const [role, setRole] = useState('');
  const [text, setText] = useState('');
  const q = useDebounced(text.trim());
  const list = useGet<any>('/admin/users', { role: role || undefined, q: q || undefined, limit: 50 });
  const [flash, say] = useFlash();
  const [deleting, setDeleting] = useState<any>(null);   // the user the admin is about to delete
  const [pw, setPw] = useState('');
  async function remove() {
    try { await api(`/admin/users/${deleting.id}`, { method: 'DELETE', body: { password: pw } }); say('User deleted'); setDeleting(null); setPw(''); list.reload(); } catch (e: any) { say(e.message, true); }
  }
  async function toggle(u: any) {
    if (!window.confirm(`${u.is_active ? 'Suspend' : 'Restore'} ${u.name} (${u.phone})?${u.is_active ? ' They will be signed out everywhere.' : ''}`)) return;
    try { await api(`/admin/users/${u.id}/status`, { body: { is_active: !u.is_active } }); say(u.is_active ? 'Suspended' : 'Restored'); list.reload(); } catch (e: any) { say(e.message, true); }
  }
  return (
    <div className="page narrow">
      {flash}
      <h1>Users</h1>
      <input className="input" type="search" aria-label="Search users" placeholder="Name, phone or email" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="chips">{ROLES.map(([v, l]) => <button key={l} className={`chip ${role === v ? 'on' : ''}`} onClick={() => setRole(v)}>{l}</button>)}</div>
      {list.error ? <Failed error={list.error} retry={list.reload} /> : !list.data ? <Loading /> : !list.data.users.length ? <Empty text="No users match." /> : list.data.users.map((u: any) => (
        <div key={u.id} className="box" style={{ display: 'grid', gap: 6 }}>
          <span className="row-between"><b>{u.business || u.name}</b><span className="tag">{String(u.role).replace('_', ' ')}</span></span>
          <span className="muted small">{u.name} · {u.phone}{u.is_active ? '' : ' · suspended'}</span>
          {u.role !== 'admin' && <div className="acts"><Link className="btn ghost sm" href={`/admin/users/edit?id=${u.id}`}>Edit details</Link><button className={`btn sm ${u.is_active ? 'danger' : ''}`} onClick={() => toggle(u)}>{u.is_active ? 'Suspend' : 'Restore'}</button>{!String(u.name).startsWith('Deleted') && <button className="btn ghost sm" onClick={() => { setDeleting(u); setPw(''); }}>Delete user</button>}</div>}
          {deleting?.id === u.id && (
            <div className="box err" role="alertdialog" aria-label="Delete user" style={{ display: 'grid', gap: 8 }}>
              <b>Delete {u.business || u.name}?</b>
              <span className="small">Their name, phone, email and password are removed and they are signed out everywhere. Orders and money records stay, shown as “Deleted user”. This cannot be undone. It is refused while they owe money or have open orders.</span>
              <label className="f" htmlFor={`pw${u.id}`}>Your admin password</label>
              <input id={`pw${u.id}`} className="input" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
              <div className="acts"><button className="btn danger sm" disabled={!pw} onClick={remove}>Delete permanently</button><button className="btn ghost sm" onClick={() => setDeleting(null)}>Cancel</button></div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Users /></Shell>; }
