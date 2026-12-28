'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api, getSession, inr } from '@/lib/api';
import { Shell, useFlash } from '@/components/Shell';
import { Failed } from '@/components/market';
import { useGet } from '@/lib/hooks';

/** The retailers a freelancer brought in, with what each has bought and what it earned. */
function FreelancerRetailers() {
  const q = useGet<any>('/freelancer/retailers');
  const [text, setText] = useState('');
  const list = (q.data?.retailers ?? []).filter((r: any) => !text.trim() || `${r.shop_name} ${r.name} ${r.phone}`.toLowerCase().includes(text.trim().toLowerCase()));
  return (
    <Shell roles={['distributor']}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', margin: '20px 0 12px' }}><h2 style={{ margin: 0, flex: 1 }}>My retailers</h2><Link href="/dist/retailers/new" className="btn sm">Add retailer</Link></div>
      <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by shop, name or phone" aria-label="Search retailers" style={{ marginBottom: 12 }} />
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <div className="skel" style={{ height: 100 }} /> : !q.data.retailers.length ? <div className="box muted">No retailers yet. Add the first one.</div> : !list.length ? <div className="box muted">No retailer matches your search.</div> : (
        <div style={{ display: 'grid', gap: 10 }}>
          {list.map((r: any) => (
            <div key={r.id} className="box" style={{ display: 'grid', gap: 3 }}>
              <span className="row-between"><b>{r.shop_name}</b><b style={{ color: '#15803D' }}>Earned {inr(r.commission)}</b></span>
              <span className="muted small">{r.name} · {r.phone} · {r.pincode}</span>
              <span className="muted small">{r.orders} delivered order{r.orders === 1 ? '' : 's'} · bought {inr(r.sales)}</span>
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}

export default function Retailers() {
  const me = useGet<any>(getSession()?.role === 'distributor' ? '/distributor/me' : null);
  if (me.data?.is_freelancer) return <FreelancerRetailers />;
  return <AllRetailers />;
}

function AllRetailers() {
  const isOwner = getSession()?.role === 'distributor';
  const [data, setData] = useState<any>(null);
  const [team, setTeam] = useState<any[]>([]);
  const [text, setText] = useState('');
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [fromEmp, setFromEmp] = useState<number | null>(null);
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [flashNode, flash] = useFlash();

  const load = useCallback(() => api('/distributor/retailers', { query: { mine: isOwner ? '0' : '1' } }).then(setData).catch((e) => { flash(e.message, true); setData({ retailers: [], pending: [] }); }), [isOwner]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); if (isOwner) api('/distributor/employees').then((r) => setTeam(r.employees.filter((e: any) => e.is_active))).catch(() => {}); }, [load, isOwner]);

  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  async function move(employee_id: number | null, from?: number) {
    setBusy(true);
    try {
      const r = await api('/distributor/retailers/bulk-manager', { method: 'PUT', body: from ? { from_employee_id: from, employee_id } : { retailer_ids: picked, employee_id } });
      flash(`${r.moved} retailer${r.moved === 1 ? '' : 's'} moved.`); setPicked([]); setSelecting(false); setFromEmp(null); load();
    } catch (e: any) { flash(e.message, true); } finally { setBusy(false); }
  }
  async function invite() {
    setBusy(true);
    try { await api('/distributor/retailers', { body: { phone } }); setPhone(''); flash('Request sent. If a retailer with this number exists, they have been asked to accept.'); load(); }
    catch (e: any) { flash(e.message, true); } finally { setBusy(false); }
  }
  async function setVisible(id: number, visible: boolean) {
    setBusy(true);
    try { await api(`/distributor/retailers/${id}/products-visibility`, { method: 'PUT', body: { visible } }); flash(visible ? 'Your products are now shown to this retailer.' : 'Your products are now hidden from this retailer.'); load(); }
    catch (e: any) { flash(e.message, true); } finally { setBusy(false); }
  }
  const list = (data?.retailers ?? []).filter((r: any) => !text.trim() || `${r.shop_name} ${r.name} ${r.phone}`.toLowerCase().includes(text.trim().toLowerCase()));

  return (
    <Shell roles={['distributor', 'employee']}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', margin: '20px 0 12px' }}>
        <h2 style={{ margin: 0, flex: 1 }}>Retailers</h2>
        <Link href="/dist/retailers/new" className="btn sm">Add retailer</Link>
        {isOwner && <button className="btn ghost sm" onClick={() => { setSelecting(!selecting); setPicked([]); setFromEmp(null); }}>{selecting ? 'Done' : 'Select many'}</button>}
      </div>
      {flashNode}
      {isOwner && (
        <div className="box" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
          <span className="muted small" style={{ flex: '1 1 260px' }}>Already on AAYME? Invite them by phone. They must accept before you can supply them.</span>
          <input className="input" style={{ maxWidth: 200 }} inputMode="numeric" maxLength={10} placeholder="Retailer phone" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))} />
          <button className="btn sm" disabled={phone.length !== 10 || busy} onClick={invite}>Invite</button>
        </div>
      )}
      {selecting && (
        <div className="box" style={{ display: 'grid', gap: 10, marginBottom: 12 }}>
          <div className="muted">{picked.length} selected. Move them under:</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button className="chip" disabled={!picked.length || busy} onClick={() => move(null)}>Me (distributor)</button>
            {team.map((e) => <button key={e.id} className="chip" disabled={!picked.length || busy} onClick={() => move(e.id)}>{e.name}</button>)}
            <button className="btn ghost sm" onClick={() => setPicked(list.map((r: any) => r.id))}>Select all</button>
          </div>
          <div className="muted">Or hand over everything one team member looks after:</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{team.map((e) => <button key={e.id} className={`chip ${fromEmp === e.id ? 'on' : ''}`} onClick={() => setFromEmp(fromEmp === e.id ? null : e.id)}>All of {e.name}</button>)}</div>
          {fromEmp !== null && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button className="chip" disabled={busy} onClick={() => move(null, fromEmp)}>→ Me (distributor)</button>
              {team.filter((e) => e.id !== fromEmp).map((e) => <button key={e.id} className="chip" disabled={busy} onClick={() => move(e.id, fromEmp)}>→ {e.name}</button>)}
            </div>
          )}
        </div>
      )}
      <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by shop, name or phone" aria-label="Search retailers" style={{ marginBottom: 12 }} />
      {!data ? <div className="skel" style={{ height: 100 }} /> : !list.length ? <div className="box muted">No retailers.</div> : (
        <div style={{ display: 'grid', gap: 10 }}>
          {list.map((r: any) => (
            <div key={r.id} className="box" style={{ borderColor: picked.includes(r.id) ? 'var(--green)' : undefined, cursor: selecting ? 'pointer' : undefined }} onClick={selecting ? () => toggle(r.id) : undefined}>
              <b>{selecting ? (picked.includes(r.id) ? '☑ ' : '☐ ') : ''}{r.shop_name}</b>{r.products_hidden && <span className="tag bad" style={{ marginLeft: 8 }}>Sees no products</span>}
              <div className="muted small">{r.name} · {r.phone} · {r.pincode}</div>
              <div className="muted small">Managed by {r.managed_by_name ?? 'distributor'} · due {inr(Number(r.balance_due_paise) / 100)}{r.category_names ? ` · ${r.category_names}` : ''}</div>
              {!selecting && <div style={{ marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap' }}><Link className="btn ghost sm" href={`/dist/ledger?retailer_id=${r.id}&name=${encodeURIComponent(r.shop_name)}`}>Khata</Link>
                {isOwner && <button className="btn ghost sm" disabled={busy} onClick={() => setVisible(r.id, !!r.products_hidden)}>{r.products_hidden ? 'Show my products' : 'Hide my products'}</button>}</div>}
            </div>
          ))}
        </div>
      )}
      {!!data?.pending?.length && <><h3>Waiting for retailer to accept</h3>{data.pending.map((p: any) => <div key={p.id} className="muted">{p.phone}</div>)}</>}
    </Shell>
  );
}
