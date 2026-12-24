'use client';
import { useState } from 'react';
import { PasswordInput } from '@/components/PasswordInput';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useDebounced, useGet } from '@/lib/hooks';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const RELATIONS = ['Self', 'Spouse', 'Son', 'Daughter', 'Father', 'Mother', 'Brother', 'Sister'];
const BLANK = { person_name: '', relation: 'Self', kind: 'birthday', month: '1', day: '', birth_year: '' };

/** Birthdays and anniversaries of one customer and their family. */
function Dates({ customer }: { customer: any }) {
  const q = useGet<any>(`/store/customers/${customer.id}/occasions`);
  const [f, setF] = useState({ ...BLANK, person_name: customer.name });
  const [flash, say] = useFlash();
  async function add(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api(`/store/customers/${customer.id}/occasions`, { body: { person_name: f.person_name.trim(), relation: f.relation, kind: f.kind, month: Number(f.month), day: Number(f.day), ...(f.birth_year ? { birth_year: Number(f.birth_year) } : {}) } });
      setF({ ...BLANK, person_name: '' }); q.reload();
    } catch (err: any) { say(err.message, true); }
  }
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <b>Birthdays and anniversaries</b>
      {flash}
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : q.data.occasions.map((o: any) => (
        <div key={o.id} className="row-between">
          <span>{o.person_name}{o.relation ? ` (${o.relation})` : ''} · {o.kind} · {o.day} {MONTHS[o.month - 1]}{o.birth_year ? ` ${o.birth_year}` : ''}</span>
          <button className="btn danger sm" onClick={() => { if (window.confirm('Remove this date?')) api(`/store/occasions/${o.id}`, { method: 'DELETE' }).then(q.reload, (e) => say(e.message, true)); }}>Remove</button>
        </div>
      ))}
      <form className="acts" onSubmit={add}>
        <input className="input" style={{ width: 160 }} required placeholder="Name" aria-label="Person's name" value={f.person_name} onChange={(e) => setF({ ...f, person_name: e.target.value })} />
        <select className="input" style={{ width: 120 }} aria-label="Relation" value={f.relation} onChange={(e) => setF({ ...f, relation: e.target.value })}>{RELATIONS.map((r) => <option key={r}>{r}</option>)}</select>
        <select className="input" style={{ width: 140 }} aria-label="Occasion" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="birthday">Birthday</option><option value="anniversary">Anniversary</option></select>
        <input className="input" style={{ width: 80 }} type="number" min={1} max={31} required placeholder="Day" aria-label="Day" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })} />
        <select className="input" style={{ width: 90 }} aria-label="Month" value={f.month} onChange={(e) => setF({ ...f, month: e.target.value })}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
        <input className="input" style={{ width: 100 }} type="number" min={1900} max={2100} placeholder="Year" aria-label="Year (optional)" value={f.birth_year} onChange={(e) => setF({ ...f, birth_year: e.target.value })} />
        <button className="btn sm">Add date</button>
      </form>
    </div>
  );
}

function Customers() {
  const [text, setText] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [f, setF] = useState({ name: '', phone: '', password: '' });
  const q = useGet<any>('/store/customers', { q: useDebounced(text.trim()) });
  const [flash, say] = useFlash();
  async function add(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api('/store/customers', { body: { name: f.name.trim(), phone: f.phone, ...(f.password ? { password: f.password } : {}) } });
      say(f.password ? 'Customer added. Give them the mobile number and password to sign in.' : 'Customer added'); setF({ name: '', phone: '', password: '' }); q.reload();
    } catch (err: any) { say(err.message, true); }
  }
  async function rename(c: any) {
    const name = window.prompt('Customer name', c.name)?.trim();
    if (!name || name === c.name) return;
    try { await api(`/store/customers/${c.id}`, { method: 'PUT', body: { name } }); q.reload(); } catch (e: any) { say(e.message, true); }
  }
  return (
    <div className="page narrow">
      <h1>Customers</h1>
      {flash}
      <details className="box">
        <summary><b>Add a customer</b></summary>
        <form style={{ display: 'grid', gap: 10, marginTop: 12 }} onSubmit={add}>
          <input className="input" required minLength={2} placeholder="Name" aria-label="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <input className="input" required pattern="\d{10}" title="10-digit mobile number" maxLength={10} inputMode="numeric" placeholder="Mobile number" aria-label="Mobile number" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} />
          <PasswordInput className="input" minLength={8} autoComplete="new-password" placeholder="App password (optional)" aria-label="App password (optional)" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          <button className="btn">Add</button>
        </form>
      </details>
      <input className="input" type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by name or mobile" aria-label="Search customers" />
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.customers.length ? <Empty text="No customers yet. Share your store link from My store." /> :
        q.data.customers.map((c: any) => (
          <div key={c.id} className="box" style={{ display: 'grid', gap: 8 }}>
            <div className="row-between"><b>{c.name}</b><span>{inr(c.spent)}</span></div>
            <div className="muted small">{c.phone} · {c.orders} orders{c.has_app ? ' · uses AAYME' : ''}</div>
            <div className="acts">
              <button className="btn ghost sm" onClick={() => setOpen(open === c.id ? null : c.id)} aria-expanded={open === c.id}>Dates</button>
              <button className="btn ghost sm" onClick={() => rename(c)}>Edit name</button>
              <a className="btn ghost sm" href={`tel:${c.phone}`}>Call</a>
            </div>
            {open === c.id && <Dates customer={c} />}
          </div>
        ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Customers /></Shell>; }
