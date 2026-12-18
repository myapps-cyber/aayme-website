'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, inr } from '@/lib/api';
import { Shell, useFlash } from '@/components/Shell';

type Tab = 'confirm' | 'plans' | 'report' | 'active';
const TABS: [Tab, string][] = [['confirm', 'Sales to confirm'], ['plans', 'Retailer plans'], ['report', 'Distributor sales & commission'], ['active', 'Retailer subscriptions']];
const TAG: Record<string, string> = { paid: 'ok', awaiting_payment: 'warn', payment_submitted: 'warn', rejected: 'bad', refunded: 'bad', cancelled: 'bad' };

export default function Subscriptions() {
  const [tab, setTab] = useState<Tab>('confirm');
  const [flashNode, flash] = useFlash();
  return (
    <Shell roles={['admin']}>
      <h2 style={{ margin: '20px 0 12px' }}>Retailer subscriptions</h2>
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', marginBottom: 12 }}>{TABS.map(([k, l]) => <button key={k} className={`chip ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{l}</button>)}</div>
      {flashNode}
      {tab === 'confirm' && <Sales flash={flash} />}
      {tab === 'plans' && <PlansTab flash={flash} />}
      {tab === 'report' && <Report flash={flash} />}
      {tab === 'active' && <Active />}
    </Shell>
  );
}

function Sales({ flash }: { flash: (m: string, bad?: boolean) => void }) {
  const [status, setStatus] = useState('payment_submitted');
  const [data, setData] = useState<any>(null);
  const load = useCallback(() => { setData(null); api('/admin/subscription-sales', { query: { status } }).then(setData).catch((e) => { flash(e.message, true); setData({ sales: [] }); }); }, [status]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  async function act(id: number, what: 'confirm' | 'reject' | 'refund') {
    let note: string | undefined;
    if (what === 'confirm' && !confirm('Confirm this payment? The plan starts and the commission is added.')) return;
    if (what !== 'confirm') { const v = prompt(what === 'reject' ? 'Reason (the distributor will see it)' : 'Reason for the refund'); if (v === null) return; note = v.trim() || undefined; }
    try { await api(`/admin/subscription-sales/${id}/${what}`, { body: note ? { note } : {} }); flash(what === 'confirm' ? 'Confirmed. The plan is active.' : what === 'reject' ? 'Rejected' : 'Refunded'); load(); } catch (e: any) { flash(e.message, true); }
  }
  return (
    <>
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', marginBottom: 12 }}>
        {[['payment_submitted', 'To confirm'], ['open', 'Waiting for payment'], ['paid', 'Paid'], ['refunded', 'Refunded'], ['rejected', 'Rejected'], ['all', 'All']].map(([k, l]) => <button key={k} className={`chip ${status === k ? 'on' : ''}`} onClick={() => setStatus(k)}>{l}</button>)}
      </div>
      {!data ? <div className="skel" style={{ height: 80 }} /> : !data.sales.length ? <div className="box muted">Nothing here.</div> : (
        <div style={{ display: 'grid', gap: 10 }}>
          {data.sales.map((s: any) => (
            <div key={s.id} className="box" style={{ display: 'grid', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b>#{s.id} · {s.shop_name ?? s.retailer_name}</b><span className={`tag ${TAG[s.status] ?? ''}`}>{s.status.replace(/_/g, ' ')}</span></div>
              <div className="muted small">{s.plan_name} · {s.kind} · {inr(s.amount)} · sold by {s.business_name} · {s.retailer_phone}</div>
              <div className="muted small">{s.reference ? `${s.method?.toUpperCase()} · ${s.reference}` : 'No payment reference yet'}</div>
              <div className="muted small">Commission {s.commission_percent}%{s.commission_status !== 'none' ? ` = ${inr(s.commission)} (${s.commission_status})` : ''}{s.clawback ? ' · to be recovered' : ''}</div>
              <div style={{ display: 'flex', gap: 8 }}>
                {['awaiting_payment', 'payment_submitted'].includes(s.status) && <><button className="btn sm" onClick={() => act(s.id, 'confirm')}>Confirm payment</button><button className="btn ghost sm" onClick={() => act(s.id, 'reject')}>Reject</button></>}
                {s.status === 'paid' && <button className="btn sm" style={{ background: 'var(--danger)' }} onClick={() => act(s.id, 'refund')}>Refund / cancel</button>}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

const blank = { name: '', days: '30', price: '', description: '', features: '', commission_new: '', commission_renewal: '', commission_upgrade: '' };
function PlansTab({ flash }: { flash: (m: string, bad?: boolean) => void }) {
  const [data, setData] = useState<any>(null);
  const [f, setF] = useState<Record<string, string>>(blank);
  const [editing, setEditing] = useState<number | null>(null);
  const load = useCallback(() => api('/admin/retailer-plans').then(setData).catch((e) => flash(e.message, true)), []);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  const num = (v: string) => (v.trim() === '' ? 0 : Number(v));
  const set = (k: string) => (e: React.ChangeEvent<any>) => setF((s) => ({ ...s, [k]: e.target.value }));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const body = { name: f.name.trim(), days: Number(f.days), price: f.price.trim(), description: f.description.trim() || null, features: f.features.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 12),
      commission_new: num(f.commission_new), commission_renewal: num(f.commission_renewal), commission_upgrade: num(f.commission_upgrade) };
    try { await api(editing ? `/admin/retailer-plans/${editing}` : '/admin/retailer-plans', { method: editing ? 'PUT' : 'POST', body }); setF(blank); setEditing(null); flash('Plan saved'); load(); } catch (err: any) { flash(err.message, true); }
  }
  const edit = (p: any) => { setEditing(p.id); setF({ name: p.name, days: String(p.days), price: p.price, description: p.description ?? '', features: (p.features ?? []).join('\n'), commission_new: String(p.commission.new ?? 0), commission_renewal: String(p.commission.renewal ?? 0), commission_upgrade: String(p.commission.upgrade ?? 0) }); window.scrollTo({ top: 0 }); };
  const toggle = async (p: any) => { try { await api(`/admin/retailer-plans/${p.id}`, { method: 'PUT', body: { is_active: !p.is_active } }); load(); } catch (e: any) { flash(e.message, true); } };
  const sw = async (k: string, v: boolean) => { try { await api('/admin/retailer-sales/settings', { method: 'PUT', body: { [k]: v } }); load(); } catch (e: any) { flash(e.message, true); } };
  const s = data?.switches ?? { new: true, renewal: true, upgrade: true };
  return (
    <>
      <div className="box" style={{ marginBottom: 12 }}>
        <b>Which sales pay commission</b>
        <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', marginTop: 8 }}>{(['new', 'renewal', 'upgrade'] as const).map((k) => <label key={k} style={{ display: 'flex', gap: 6 }}><input type="checkbox" checked={s[k]} onChange={(e) => sw(k, e.target.checked)} />{k === 'new' ? 'New subscription' : k === 'renewal' ? 'Renewal' : 'Upgrade'}</label>)}</div>
        <div className="muted small" style={{ marginTop: 6 }}>Commission is a percentage of the amount the retailer paid. A distributor can have their own rates (Distributor sales & commission).</div>
      </div>
      <form onSubmit={save} className="box" style={{ display: 'grid', gap: 10, marginBottom: 14, maxWidth: 720 }}>
        <b>{editing ? 'Edit plan' : 'New plan'}</b>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input className="input" style={{ flex: '2 1 200px' }} placeholder="Plan name" required value={f.name} onChange={set('name')} />
          <input className="input" style={{ flex: '1 1 120px' }} placeholder="Price (INR)" required inputMode="decimal" value={f.price} onChange={set('price')} />
          <input className="input" style={{ flex: '1 1 120px' }} placeholder="Valid for (days)" required inputMode="numeric" value={f.days} onChange={set('days')} />
        </div>
        <input className="input" placeholder="Short description (optional)" value={f.description} onChange={set('description')} />
        <textarea className="input" rows={3} placeholder="Features (one per line)" value={f.features} onChange={set('features')} />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input className="input" style={{ flex: '1 1 120px' }} placeholder="New commission %" inputMode="decimal" value={f.commission_new} onChange={set('commission_new')} />
          <input className="input" style={{ flex: '1 1 120px' }} placeholder="Renewal %" inputMode="decimal" value={f.commission_renewal} onChange={set('commission_renewal')} />
          <input className="input" style={{ flex: '1 1 120px' }} placeholder="Upgrade %" inputMode="decimal" value={f.commission_upgrade} onChange={set('commission_upgrade')} />
        </div>
        <div style={{ display: 'flex', gap: 8 }}><button className="btn sm">{editing ? 'Save changes' : 'Add plan'}</button>{editing && <button type="button" className="btn ghost sm" onClick={() => { setEditing(null); setF(blank); }}>Cancel</button>}</div>
      </form>
      {!data ? <div className="skel" style={{ height: 80 }} /> : !data.plans.length ? <div className="box muted">No plans yet.</div> : (
        <div style={{ display: 'grid', gap: 10 }}>
          {data.plans.map((p: any) => (
            <div key={p.id} className="box" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 220 }}><b>{p.name}</b> <span className={`tag ${p.is_active ? 'ok' : 'bad'}`}>{p.is_active ? 'On sale' : 'Off'}</span><div className="muted small">{inr(p.price)} · {p.days} days · commission: new {p.commission.new ?? 0}% · renewal {p.commission.renewal ?? 0}% · upgrade {p.commission.upgrade ?? 0}%</div></div>
              <button className="btn ghost sm" onClick={() => edit(p)}>Edit</button>
              <button className="btn ghost sm" onClick={() => toggle(p)}>{p.is_active ? 'Stop selling' : 'Sell again'}</button>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function Report({ flash }: { flash: (m: string, bad?: boolean) => void }) {
  const [data, setData] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const load = useCallback(() => api('/admin/retailer-sales/report').then(setData).catch((e) => { flash(e.message, true); setData({ distributors: [] }); }), []);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); api('/admin/retailer-plans').then((r) => setPlans(r.plans)).catch(() => {}); }, [load]);
  async function payout(id: number) {
    const reference = prompt('Payment reference (UTR / transfer id)'); if (!reference || reference.trim().length < 2) return;
    try { await api('/admin/subscription-sales/payouts', { body: { distributor_id: id, reference: reference.trim() } }); flash('Commission paid out'); load(); } catch (e: any) { flash(e.message, true); }
  }
  if (!data) return <div className="skel" style={{ height: 80 }} />;
  if (!data.distributors.length) return <div className="box muted">No subscription sales yet.</div>;
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      {data.distributors.map((d: any) => (
        <div key={d.distributor_id} className="box" style={{ display: 'grid', gap: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b>{d.business_name}</b><span className="muted small">{d.phone}</span></div>
          <div className="muted small">{d.paid_sales} paid · {inr(d.amount)} · new {d.new}, renewal {d.renewal}, upgrade {d.upgrade}{d.refunded ? ` · ${d.refunded} refunded (${inr(d.refunded_amount)})` : ''}{d.open_sales ? ` · ${d.open_sales} waiting for payment` : ''}</div>
          <div className="muted small">Commission: to pay {inr(d.commission_pending)} · paid {inr(d.commission_settled)}{Number(d.to_recover) > 0 ? ` · to recover ${inr(d.to_recover)}` : ''}</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {Number(d.commission_pending) > 0 && <button className="btn sm" onClick={() => payout(d.distributor_id)}>Pay {inr(d.commission_pending)}</button>}
            <button className="btn ghost sm" onClick={() => setOpen(open === d.distributor_id ? null : d.distributor_id)}>{open === d.distributor_id ? 'Close' : 'Rates & target'}</button>
          </div>
          {open === d.distributor_id && <Setup distributorId={d.distributor_id} plans={plans} flash={flash} />}
        </div>
      ))}
    </div>
  );
}

function Setup({ distributorId, plans, flash }: { distributorId: number; plans: any[]; flash: (m: string, bad?: boolean) => void }) {
  const [rates, setRates] = useState<Record<string, { new: string; renewal: string; upgrade: string }>>({});
  const [month, setMonth] = useState(new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 7));
  const [amount, setAmount] = useState(''); const [count, setCount] = useState('');
  const [targets, setTargets] = useState<any[]>([]);
  useEffect(() => {
    api(`/admin/distributors/${distributorId}/sales-setup`).then((r) => {
      const m: Record<string, any> = {};
      for (const x of r.rates) m[String(x.plan_id ?? 0)] = { new: x.new == null ? '' : String(x.new), renewal: x.renewal == null ? '' : String(x.renewal), upgrade: x.upgrade == null ? '' : String(x.upgrade) };
      setRates(m); setTargets(r.targets);
    }).catch((e) => flash(e.message, true));
  }, [distributorId]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = targets.find((x) => x.month === month); setAmount(t ? t.target_amount : ''); setCount(t ? String(t.target_count) : ''); }, [targets, month]);
  const val = (k: string) => rates[k] ?? { new: '', renewal: '', upgrade: '' };
  const put = (k: string, f: 'new' | 'renewal' | 'upgrade') => (e: React.ChangeEvent<HTMLInputElement>) => setRates((r) => ({ ...r, [k]: { ...val(k), [f]: e.target.value } }));
  const n = (v: string) => (v.trim() === '' ? null : Number(v));
  async function saveRate(k: string, planId: number | null) { try { await api(`/admin/distributors/${distributorId}/commission-rates`, { method: 'PUT', body: { plan_id: planId, new: n(val(k).new), renewal: n(val(k).renewal), upgrade: n(val(k).upgrade) } }); flash('Rates saved'); } catch (e: any) { flash(e.message, true); } }
  async function saveTarget() { try { await api(`/admin/distributors/${distributorId}/targets`, { method: 'PUT', body: { month, target_amount: amount.trim() || '0', target_count: Number(count) || 0 } }); flash('Target saved'); } catch (e: any) { flash(e.message, true); } }
  const row = (k: string, title: string, planId: number | null) => (
    <div key={k} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
      <span style={{ flex: '1 1 140px', fontWeight: 600 }}>{title}</span>
      {(['new', 'renewal', 'upgrade'] as const).map((f) => <input key={f} className="input" style={{ width: 110 }} placeholder={`${f} % (default)`} inputMode="decimal" value={val(k)[f]} onChange={put(k, f)} />)}
      <button className="btn ghost sm" onClick={() => saveRate(k, planId)}>Save</button>
    </div>
  );
  return (
    <div style={{ display: 'grid', gap: 10, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
      <div className="muted small">Leave a rate empty to use the plan's default. A rate for one plan wins over the "All plans" rate.</div>
      {row('0', 'All plans', null)}
      {plans.map((p) => row(String(p.id), p.name, p.id))}
      <b>Monthly target</b>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <input className="input" style={{ width: 130 }} placeholder="YYYY-MM" value={month} onChange={(e) => setMonth(e.target.value)} maxLength={7} />
        <input className="input" style={{ width: 160 }} placeholder="Sales value (INR)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <input className="input" style={{ width: 150 }} placeholder="Number of sales" inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} />
        <button className="btn ghost sm" disabled={!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)} onClick={saveTarget}>Save target</button>
      </div>
    </div>
  );
}

function Active() {
  const [state, setState] = useState('active');
  const [data, setData] = useState<any>(null);
  useEffect(() => { setData(null); api('/admin/retailer-subscriptions', { query: { state } }).then(setData).catch(() => setData({ subscriptions: [] })); }, [state]);
  return (
    <>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>{[['active', 'Active'], ['expiring', 'Ending in 7 days'], ['expired', 'Expired'], ['all', 'All']].map(([k, l]) => <button key={k} className={`chip ${state === k ? 'on' : ''}`} onClick={() => setState(k)}>{l}</button>)}</div>
      {!data ? <div className="skel" style={{ height: 80 }} /> : !data.subscriptions.length ? <div className="box muted">Nothing here.</div> : (
        <div style={{ display: 'grid', gap: 10 }}>
          {data.subscriptions.map((s: any) => (
            <div key={s.id} className="box" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 220 }}><b>{s.shop_name ?? s.retailer_name}</b><div className="muted small">{s.plan_name} · {inr(s.price)} · {s.phone}</div><div className="muted small">{new Date(s.starts_at).toLocaleDateString('en-IN')} to {new Date(s.ends_at).toLocaleDateString('en-IN')}{s.sold_by ? ` · sold by ${s.sold_by}` : ''}</div></div>
              <span className={`tag ${s.active ? 'ok' : 'bad'}`}>{s.active ? 'Active' : s.status === 'cancelled' ? 'Cancelled' : 'Expired'}</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
