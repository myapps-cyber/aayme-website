'use client';
import { useCallback, useEffect, useState } from 'react';
import { PasswordInput } from '@/components/PasswordInput';
import { api, inr } from '@/lib/api';
import { Shell, useFlash } from '@/components/Shell';

type Tab = 'plans' | 'sell' | 'leads' | 'history' | 'earnings' | 'performance';
const TABS: [Tab, string][] = [['plans', 'Subscription plans'], ['sell', 'Sell subscription'], ['leads', 'Retailer leads'], ['history', 'Sales history'], ['earnings', 'My earnings'], ['performance', 'Performance']];
const METHODS: [string, string][] = [['upi', 'UPI'], ['bank', 'Bank transfer'], ['cheque', 'Cheque'], ['cash', 'Cash']];
const KIND: Record<string, string> = { new: 'New', renewal: 'Renewal', upgrade: 'Upgrade' };
const TAG: Record<string, string> = { paid: 'ok', awaiting_payment: 'warn', payment_submitted: 'warn', rejected: 'bad', refunded: 'bad', cancelled: 'bad', converted: 'ok', lost: 'bad' };

function Bar({ label, value, shown }: { label: string; value: number | null; shown: string }) {
  if (value === null) return <div className="muted small">{label}: no target set</div>;
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}><span className="muted small">{label}</span><span className="muted small">{shown} · {value}%</span></div>
      <div style={{ height: 10, borderRadius: 6, background: 'var(--border)', overflow: 'hidden' }}><div style={{ width: `${value}%`, height: 10, background: value >= 100 ? 'var(--green)' : '#2874f0' }} /></div>
    </div>
  );
}

function SalesPage() {
  const [tab, setTab] = useState<Tab>('plans');
  const [flashNode, flash] = useFlash();
  const [plans, setPlans] = useState<any>(null);
  const [retailers, setRetailers] = useState<any[]>([]);
  const [sellPlan, setSellPlan] = useState<number | null>(null);
  const [lead, setLead] = useState<any>(null);

  useEffect(() => { api('/sales/plans').then(setPlans).catch((e) => flash(e.message, true)); api('/distributor/retailers').then((r) => setRetailers(r.retailers)).catch(() => {}); }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Shell roles={['distributor']}>
      <h2 style={{ margin: '20px 0 6px' }}>Subscription sales</h2>
      <p className="muted small" style={{ margin: '0 0 12px' }}>Sell an AAYME subscription to a retailer. When the payment is confirmed the retailer's online store starts and your commission is added.</p>
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', marginBottom: 12 }}>{TABS.map(([k, l]) => <button key={k} className={`chip ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{l}</button>)}</div>
      {flashNode}
      {tab === 'plans' && <Plans plans={plans} onSell={(id) => { setSellPlan(id); setLead(null); setTab('sell'); }} />}
      {tab === 'sell' && <Sell plans={plans} retailers={retailers} planId={sellPlan} setPlanId={setSellPlan} lead={lead} flash={flash} onDone={() => setTab('history')} />}
      {tab === 'leads' && <Leads flash={flash} onSell={(l) => { setLead(l); setTab('sell'); }} />}
      {tab === 'history' && <History flash={flash} />}
      {tab === 'earnings' && <Earnings />}
      {tab === 'performance' && <Performance />}
    </Shell>
  );
}

function Plans({ plans, onSell }: { plans: any; onSell: (id: number) => void }) {
  if (!plans) return <div className="skel" style={{ height: 120 }} />;
  if (!plans.plans.length) return <div className="box muted">No plans are available yet.</div>;
  const sw = plans.switches;
  const earn = (l: string, k: 'new' | 'renewal' | 'upgrade', p: any) => (sw[k] ? `${l} ${p.my_commission[k] ?? 0}%` : `${l} —`);
  return (
    <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))' }}>
      {plans.plans.map((p: any) => (
        <div key={p.id} className="box" style={{ display: 'grid', gap: 8, alignContent: 'start' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><b style={{ fontSize: 18 }}>{p.name}</b><span className="tag">{p.days} days</span></div>
          <div style={{ fontSize: 26, fontWeight: 800 }}>{inr(p.price)}</div>
          {p.description && <div className="muted">{p.description}</div>}
          {p.features.map((f: string) => <div key={f}>• {f}</div>)}
          <div className="muted small">You earn: {earn('New', 'new', p)} · {earn('Renewal', 'renewal', p)} · {earn('Upgrade', 'upgrade', p)}</div>
          <div><button className="btn sm" onClick={() => onSell(p.id)}>Sell this plan</button></div>
        </div>
      ))}
    </div>
  );
}

function Sell({ plans, retailers, planId, setPlanId, lead, flash, onDone }: { plans: any; retailers: any[]; planId: number | null; setPlanId: (n: number) => void; lead: any; flash: (m: string, bad?: boolean) => void; onDone: () => void }) {
  const [existing, setExisting] = useState<number | null>(null);
  const [mode, setMode] = useState<'new' | 'existing'>('new');
  const [find, setFind] = useState('');
  const [f, setF] = useState({ name: lead?.name ?? '', phone: lead?.phone ?? '', shop_name: lead?.shop_name ?? '', pincode: lead?.pincode ?? '', password: '' });
  const [method, setMethod] = useState('upi');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<any>(null);
  const plan = (plans?.plans ?? []).find((p: any) => p.id === planId);
  const t = find.trim().toLowerCase(); const digits = t.replace(/\D/g, '');
  const shops = retailers.filter((r) => !t || `${r.shop_name ?? ''} ${r.name ?? ''}`.toLowerCase().includes(t) || (digits && String(r.phone ?? '').includes(digits))).slice(0, 8);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!planId) { flash('Choose a plan first.', true); return; }
    setBusy(true);
    try {
      const body: any = { plan_id: planId, ...((method === 'cash' || reference.trim()) ? { method } : {}), ...(reference.trim() ? { reference: reference.trim() } : {}), ...(note.trim() ? { note: note.trim() } : {}), ...(lead ? { lead_id: lead.id } : {}) };
      if (mode === 'existing') { if (!existing) { flash('Choose the retailer.', true); setBusy(false); return; } body.retailer_id = existing; }
      else body.retailer = { name: f.name.trim(), phone: f.phone, shop_name: f.shop_name.trim(), pincode: f.pincode, ...(f.password ? { password: f.password } : {}) };
      setResult(await api('/sales/sell', { body }));
    } catch (err: any) { flash(err.message, true); } finally { setBusy(false); }
  }

  if (result) return (
    <div className="box" style={{ display: 'grid', gap: 8, maxWidth: 560 }}>
      <b style={{ fontSize: 18 }}>{result.status === 'payment_submitted' ? 'Sent for confirmation' : 'Waiting for payment'}</b>
      <div style={{ fontSize: 24, fontWeight: 800 }}>{inr(result.amount)}</div>
      <div className="muted small">{KIND[result.kind]}{result.retailer_created ? ' · retailer account created' : ''}</div>
      {result.status === 'awaiting_payment' && <div className="muted small">The retailer pays {result.pay_to?.payee ?? 'AAYME'}{result.pay_to?.upi_id ? ` on UPI ${result.pay_to.upi_id}` : ''}. After paying, add the payment reference in Sales history.</div>}
      {result.status === 'payment_submitted' && <div className="muted small">The AAYME team will confirm the payment. Then the retailer's online store starts and your commission is added.</div>}
      <div style={{ display: 'flex', gap: 8 }}><button className="btn sm" onClick={onDone}>Sales history</button><button className="btn ghost sm" onClick={() => setResult(null)}>Sell another</button></div>
    </div>
  );

  return (
    <form onSubmit={submit} className="box" style={{ display: 'grid', gap: 14, maxWidth: 640 }}>
      <div><label className="f">1. Plan</label>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{(plans?.plans ?? []).map((p: any) => <button type="button" key={p.id} className={`chip ${planId === p.id ? 'on' : ''}`} onClick={() => setPlanId(p.id)}>{p.name} · {inr(p.price)}</button>)}</div>
        {plan && <div className="muted small" style={{ marginTop: 6 }}>{plan.days} days. You earn {plan.my_commission.new}% on a new subscription.</div>}
      </div>
      <div><label className="f">2. Retailer</label>
        <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}><button type="button" className={`chip ${mode === 'new' ? 'on' : ''}`} onClick={() => setMode('new')}>New retailer</button><button type="button" className={`chip ${mode === 'existing' ? 'on' : ''}`} onClick={() => setMode('existing')}>Existing retailer</button></div>
        {mode === 'existing' ? (<>
          <input className="input" placeholder="Search by shop name, owner name or phone number" value={find} onChange={(e) => setFind(e.target.value)} />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>{shops.map((r) => <button type="button" key={r.id} className={`chip ${existing === r.id ? 'on' : ''}`} onClick={() => setExisting(r.id)}>{r.shop_name} · {r.phone}</button>)}</div>
        </>) : (
          <div style={{ display: 'grid', gap: 8 }}>
            <input className="input" placeholder="Shop name" required value={f.shop_name} onChange={(e) => setF({ ...f, shop_name: e.target.value })} />
            <input className="input" placeholder="Retailer name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <div style={{ display: 'flex', gap: 8 }}>
              <input className="input" placeholder="Mobile number (login id)" required inputMode="numeric" maxLength={10} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} />
              <input className="input" placeholder="Pincode" required inputMode="numeric" maxLength={6} value={f.pincode} onChange={(e) => setF({ ...f, pincode: e.target.value.replace(/\D/g, '') })} />
            </div>
            <PasswordInput className="input" placeholder="Password for the retailer (8+ characters)" minLength={8} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          </div>
        )}
      </div>
      <div><label className="f">3. Payment</label>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>{METHODS.map(([k, l]) => <button type="button" key={k} className={`chip ${method === k ? 'on' : ''}`} onClick={() => setMethod(k)}>{l}</button>)}</div>
        {method !== 'cash' && <input className="input" placeholder="Payment reference (UPI UTR, bank reference or cheque number)" value={reference} onChange={(e) => setReference(e.target.value)} />}
        <div className="muted small" style={{ marginTop: 6 }}>Leave the reference empty if the retailer has not paid yet; add it later in Sales history.</div>
      </div>
      <input className="input" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      <div><button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Create sale'}</button></div>
    </form>
  );
}

function Leads({ flash, onSell }: { flash: (m: string, bad?: boolean) => void; onSell: (l: any) => void }) {
  const [data, setData] = useState<any>(null);
  const [status, setStatus] = useState('');
  const [f, setF] = useState({ name: '', phone: '', shop_name: '', city: '', note: '' });
  const load = useCallback(() => api('/sales/leads', { query: { status: status || undefined } }).then(setData).catch((e) => flash(e.message, true)), [status]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  async function add(e: React.FormEvent) {
    e.preventDefault();
    try { await api('/sales/leads', { body: { name: f.name.trim(), phone: f.phone, ...(f.shop_name.trim() ? { shop_name: f.shop_name.trim() } : {}), ...(f.city.trim() ? { city: f.city.trim() } : {}), ...(f.note.trim() ? { note: f.note.trim() } : {}) } }); setF({ name: '', phone: '', shop_name: '', city: '', note: '' }); flash('Lead added'); load(); }
    catch (err: any) { flash(err.message, true); }
  }
  const setLead = async (id: number, s: string) => { try { await api(`/sales/leads/${id}`, { method: 'PUT', body: { status: s } }); load(); } catch (err: any) { flash(err.message, true); } };
  return (
    <>
      <form onSubmit={add} className="box" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <input className="input" style={{ flex: '1 1 160px' }} placeholder="Retailer name" required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input className="input" style={{ flex: '1 1 140px' }} placeholder="Mobile number" required inputMode="numeric" maxLength={10} pattern="\d{10}" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '') })} />
        <input className="input" style={{ flex: '1 1 160px' }} placeholder="Shop name" value={f.shop_name} onChange={(e) => setF({ ...f, shop_name: e.target.value })} />
        <input className="input" style={{ flex: '1 1 120px' }} placeholder="City" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
        <button className="btn sm">Save lead</button>
      </form>
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', marginBottom: 12 }}>
        {[['', 'All'], ['new', 'New'], ['contacted', 'Contacted'], ['interested', 'Interested'], ['converted', 'Converted'], ['lost', 'Lost']].map(([k, l]) => <button key={k} className={`chip ${status === k ? 'on' : ''}`} onClick={() => setStatus(k)}>{l}{k && data?.counts?.[k] ? ` (${data.counts[k]})` : ''}</button>)}
      </div>
      {!data ? <div className="skel" style={{ height: 80 }} /> : !data.leads.length ? <div className="box muted">No leads yet.</div> : (
        <div style={{ display: 'grid', gap: 10 }}>
          {data.leads.map((l: any) => (
            <div key={l.id} className="box" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 200 }}><b>{l.shop_name || l.name}</b><div className="muted small">{l.name} · {l.phone}{l.city ? ` · ${l.city}` : ''}</div>{l.note && <div className="muted small">{l.note}</div>}</div>
              <span className={`tag ${TAG[l.status] ?? ''}`}>{l.status}</span>
              {l.status !== 'converted' && <>
                {['contacted', 'interested', 'lost'].filter((s) => s !== l.status).map((s) => <button key={s} className="chip" onClick={() => setLead(l.id, s)}>{s}</button>)}
                <button className="btn sm" onClick={() => onSell(l)}>Sell subscription</button>
              </>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function History({ flash }: { flash: (m: string, bad?: boolean) => void }) {
  const [data, setData] = useState<any>(null);
  const [status, setStatus] = useState('');
  const [paying, setPaying] = useState<number | null>(null);
  const [method, setMethod] = useState('upi');
  const [reference, setReference] = useState('');
  const load = useCallback(() => api('/sales/history', { query: { status: status || undefined } }).then(setData).catch((e) => flash(e.message, true)), [status]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  async function send(id: number) {
    try { await api(`/sales/${id}/payment`, { body: { method, ...(reference.trim() ? { reference: reference.trim() } : {}) } }); setPaying(null); setReference(''); flash('Sent for confirmation'); load(); } catch (err: any) { flash(err.message, true); }
  }
  async function cancel(id: number) { try { await api(`/sales/${id}/cancel`, { body: {} }); load(); } catch (err: any) { flash(err.message, true); } }
  return (
    <>
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', marginBottom: 12 }}>
        {[['', 'All'], ['awaiting_payment', 'Waiting for payment'], ['payment_submitted', 'To confirm'], ['paid', 'Paid'], ['rejected', 'Rejected'], ['refunded', 'Refunded']].map(([k, l]) => <button key={k} className={`chip ${status === k ? 'on' : ''}`} onClick={() => setStatus(k)}>{l}</button>)}
      </div>
      {!data ? <div className="skel" style={{ height: 80 }} /> : !data.sales.length ? <div className="box muted">No sales yet.</div> : (
        <div style={{ display: 'grid', gap: 10 }}>
          {data.sales.map((s: any) => (
            <div key={s.id} className="box" style={{ display: 'grid', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><b>#{s.id} · {s.shop_name ?? s.retailer_name}</b><span className={`tag ${TAG[s.status] ?? ''}`}>{s.status.replace(/_/g, ' ')}</span></div>
              <div className="muted small">{s.plan_name} · {KIND[s.kind]} · {inr(s.amount)} · {s.retailer_name} · {s.retailer_phone} · {new Date(s.created_at).toLocaleDateString('en-IN')}</div>
              {s.reference && <div className="muted small">{s.method?.toUpperCase()} · {s.reference}</div>}
              {s.commission_status !== 'none' && <div className="muted small">Commission {s.commission_percent}% = {inr(s.commission)} · {s.commission_status === 'accrued' ? 'to receive' : s.commission_status === 'settled' ? 'paid out' : 'taken back'}{s.clawback ? ' (to be recovered)' : ''}</div>}
              {s.decision_note && <div className="err small">{s.decision_note}</div>}
              {['awaiting_payment', 'rejected'].includes(s.status) && (paying === s.id ? (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  {METHODS.map(([k, l]) => <button key={k} className={`chip ${method === k ? 'on' : ''}`} onClick={() => setMethod(k)}>{l}</button>)}
                  {method !== 'cash' && <input className="input" style={{ maxWidth: 260 }} placeholder="Payment reference" value={reference} onChange={(e) => setReference(e.target.value)} />}
                  <button className="btn sm" disabled={method !== 'cash' && reference.trim().length < 4} onClick={() => send(s.id)}>Send for confirmation</button>
                  <button className="btn ghost sm" onClick={() => setPaying(null)}>Back</button>
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 8 }}><button className="btn sm" onClick={() => { setPaying(s.id); setReference(''); }}>Add payment details</button><button className="btn ghost sm" onClick={() => cancel(s.id)}>Cancel sale</button></div>
              ))}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function Earnings() {
  const [d, setD] = useState<any>(null);
  useEffect(() => { api('/sales/earnings').then(setD).catch(() => setD(false)); }, []);
  if (d === null) return <div className="skel" style={{ height: 100 }} />;
  if (d === false) return <div className="box err">Could not load your earnings.</div>;
  const tiles: [string, string | number][] = [['To receive', inr(d.pending)], ['Paid to you', inr(d.settled)], ['Total earned', inr(d.total)], ['Paid sales', d.paid_sales], ['Sales value', inr(d.sales_value)], ['Waiting for payment', d.open_sales]];
  return (
    <>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(170px,1fr))' }}>{tiles.map(([l, v]) => <div key={l} className="card"><div className="muted small">{l}</div><div style={{ fontSize: 24, fontWeight: 800 }}>{v}</div></div>)}</div>
      {Number(d.to_recover) > 0 && <div className="box err" style={{ marginTop: 12 }}>{inr(d.to_recover)} of commission is to be recovered because those sales were refunded after you were paid.</div>}
      <h3 style={{ margin: '20px 0 8px' }}>By month</h3>
      {d.by_month.length ? <div style={{ display: 'grid', gap: 8 }}>{d.by_month.map((m: any) => <div key={m.month} className="box" style={{ display: 'flex', justifyContent: 'space-between' }}><span><b>{m.month}</b> <span className="muted small">{m.sales} {m.sales === 1 ? 'sale' : 'sales'} · {inr(m.amount)}</span></span><b>{inr(m.commission)}</b></div>)}</div> : <div className="muted">Nothing earned yet.</div>}
    </>
  );
}

function Performance() {
  const [d, setD] = useState<any>(null);
  useEffect(() => { api('/sales/performance').then(setD).catch(() => setD(false)); }, []);
  if (d === null) return <div className="skel" style={{ height: 100 }} />;
  if (d === false) return <div className="box err">Could not load your performance.</div>;
  const m = d.this_month;
  return (
    <>
      <div className="box" style={{ display: 'grid', gap: 10, maxWidth: 640 }}>
        <b>This month ({m.month})</b>
        <div className="muted small">{m.sales} {m.sales === 1 ? 'sale' : 'sales'} · {inr(m.amount)} · commission {inr(m.commission)}</div>
        <Bar label="Sales value" value={m.amount_progress} shown={`${inr(m.amount)} of ${inr(m.target_amount)}`} />
        <Bar label="Number of sales" value={m.count_progress} shown={`${m.sales} of ${m.target_count}`} />
      </div>
      <div className="box" style={{ marginTop: 12, maxWidth: 640 }}><b>Leads</b><div className="muted small">{d.leads.total} leads · {d.leads.converted} became customers ({d.leads.conversion_percent}%)</div></div>
      <h3 style={{ margin: '20px 0 8px' }}>Earlier months</h3>
      <div style={{ display: 'grid', gap: 8, maxWidth: 640 }}>{d.months.filter((x: any) => x.month !== m.month).map((x: any) => <div key={x.month} className="box"><div style={{ display: 'flex', justifyContent: 'space-between' }}><b>{x.month}</b><span>{x.sales} {x.sales === 1 ? 'sale' : 'sales'} · {inr(x.amount)}</span></div><Bar label="Target" value={x.amount_progress} shown={`${inr(x.amount)} of ${inr(x.target_amount)}`} /></div>)}</div>
    </>
  );
}

export default SalesPage;
