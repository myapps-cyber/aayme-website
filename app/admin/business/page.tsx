'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Stats, TabBar, useAsk } from '@/components/AdminBits';
import { Empty, Failed, Loading } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useDebounced, useGet } from '@/lib/hooks';

type Tab = 'overview' | 'retailers' | 'listings' | 'promotions' | 'fraud' | 'pincodes' | 'performance';
const TABS: [Tab, string][] = [['overview', 'Overview'], ['retailers', 'Retailers'], ['listings', 'Listings'], ['promotions', 'Promotions'], ['fraud', 'Fraud checks'], ['pincodes', 'Pincodes'], ['performance', 'Performance']];
const day = (d: unknown) => new Date(String(d)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
type Say = (m: string, bad?: boolean) => void;
type Ask = ReturnType<typeof useAsk>[1];
const retailerLink = (id: number) => `/admin/business/retailer?id=${id}`;

function Overview({ days, say }: { days: number; say: Say }) {
  const q = useGet<any>('/admin/business/overview', { days });
  if (q.error) return <Failed error={q.error} retry={q.reload} />;
  if (!q.data) return <Loading />;
  const d = q.data;
  return (<>
    <Stats items={[['Retailers', d.retailers], ['Sub Retailers', d.sub_retailers], ['Active listings', d.listings], ['Active promotions', d.active_promotions], ['Leads', d.leads], ['Lead conversion', `${d.lead_conversion_pct}%`, 'ok'], ['App orders by partners', d.app_orders], ['Partner incentives', inr(d.incentives), 'ok'], ['Coins given', d.coins_issued], ['Coins used', d.coins_redeemed]]} />
    <span className="muted small">{d.services} services · {d.hidden_listings} listings taken down · {d.partner_shops} shops promoting others · {d.app_orders_earned} app orders completed ({inr(d.app_order_goods)})</span>
    <div className="box" style={{ display: 'grid', gap: 8 }}>
      <h2 style={{ margin: 0 }}>Needs attention</h2>
      <span className="row-between"><span>Open disputes: {d.open_disputes}</span><Link className="btn ghost sm" href="/admin/disputes">Open</Link></span>
      <span className="row-between"><span>Incentive payments to check: {d.dues_to_check} · payouts to send: {d.payouts_to_send}</span><Link className="btn ghost sm" href="/admin/incentives">Open</Link></span>
      <span>Retailers with rewards on hold: {d.reward_holds}</span>
    </div>
    <div className="box" style={{ display: 'grid', gap: 8 }}>
      <h2 style={{ margin: 0 }}>Automatic reminders</h2>
      <span className="muted small">Every morning shops get reminders: leads waiting for a call, leads and offers about to end, partners waiting for payment, incentive ready to withdraw, coins about to expire. Each goes once.</span>
      <button className="btn ghost sm" style={{ justifySelf: 'start' }} onClick={async () => { try { await api('/admin/business/alerts/run', { body: {} }); say('Alerts sent'); } catch (e: any) { say(e.message, true); } }}>Send today’s reminders now</button>
    </div>
  </>);
}

function Retailers() {
  const [text, setText] = useState('');
  const t = useDebounced(text.trim());
  const [role, setRole] = useState<'' | 'main' | 'sub'>('');
  const [held, setHeld] = useState(false);
  const q = useGet<any>('/admin/business/retailers', { ...(t.length >= 2 ? { q: t } : {}), ...(role ? { role } : {}), ...(held ? { held: 1 } : {}) });
  return (<>
    <input className="input" type="search" aria-label="Search retailers" placeholder="Search shop, owner, phone, code or pincode" value={text} onChange={(e) => setText(e.target.value)} />
    <div className="chips">
      <button className={`chip ${!role && !held ? 'on' : ''}`} onClick={() => { setRole(''); setHeld(false); }}>All</button>
      <button className={`chip ${role === 'main' ? 'on' : ''}`} onClick={() => setRole('main')}>Main Retailers</button>
      <button className={`chip ${role === 'sub' ? 'on' : ''}`} onClick={() => setRole('sub')}>Sub Retailers</button>
      <button className={`chip ${held ? 'on' : ''}`} onClick={() => setHeld(!held)}>On hold</button>
    </div>
    {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.retailers.length ? <Empty text="No retailers." /> : q.data.retailers.map((r: any) => (
      <Link key={r.id} href={retailerLink(r.id)} className="box" style={{ display: 'grid', gap: 3 }}>
        <span className="row-between"><b>{r.shop}</b><span className="acts">{!r.is_active && <span className="tag bad">Blocked</span>}{!!r.held && <span className="tag warn">Rewards on hold</span>}</span></span>
        <span className="muted small">{r.owner} · {r.phone} · {r.code} · {r.pincode ?? ''}</span>
        <span className="muted small">{r.role === 'sub' ? `Sub Retailer of ${r.parent?.shop ?? ''}` : r.subs > 0 ? `Main Retailer · ${r.subs} Sub Retailers` : 'Retailer'}</span>
      </Link>
    ))}
  </>);
}

function Listings({ say, ask }: { say: Say; ask: Ask }) {
  const [text, setText] = useState('');
  const t = useDebounced(text.trim());
  const [hidden, setHidden] = useState(false);
  const q = useGet<any>('/admin/business/listings', { ...(t.length >= 2 ? { q: t } : {}), ...(hidden ? { hidden: 1 } : {}) });
  return (<>
    <input className="input" type="search" aria-label="Search listings" placeholder="Search product, category or shop" value={text} onChange={(e) => setText(e.target.value)} />
    <div className="chips"><button className={`chip ${!hidden ? 'on' : ''}`} onClick={() => setHidden(false)}>Newest</button><button className={`chip ${hidden ? 'on' : ''}`} onClick={() => setHidden(true)}>Taken down</button></div>
    {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.listings.length ? <Empty text="No listings." /> : q.data.listings.map((p: any) => (
      <div key={p.id} className="box" style={{ display: 'grid', gap: 4 }}>
        <span className="row-between"><b>{p.name}</b><b>{inr(p.price)}</b></span>
        <span className="muted small">{p.kind === 'service' ? 'Service' : 'Product'}{p.category ? ` · ${p.category}` : ''} · {p.shop} · {p.pincode ?? ''} · {day(p.created_at)}</span>
        {p.hidden_reason ? (<>
          <span className="muted small">Taken down: {p.hidden_reason}</span>
          <button className="btn ghost sm" style={{ justifySelf: 'start' }} onClick={async () => { try { await api(`/admin/business/listings/${p.id}/unhide`, { body: {} }); say('Allowed again'); q.reload(); } catch (e: any) { say(e.message, true); } }}>Allow again</button>
        </>) : <button className="btn danger sm" style={{ justifySelf: 'start' }} onClick={() => ask({ title: `Take down ${p.name}`, label: 'Reason (the shop sees it)', min: 3, danger: true, confirm: 'Take down', onSubmit: async (v) => { try { await api(`/admin/business/listings/${p.id}/hide`, { body: { reason: v } }); say('Taken down'); q.reload(); } catch (e: any) { say(e.message, true); } } })}>Take down</button>}
      </div>
    ))}
  </>);
}

function Promotions({ say, ask }: { say: Say; ask: Ask }) {
  const [status, setStatus] = useState<'active' | 'paused' | 'ended'>('active');
  const [pin, setPin] = useState('');
  const pinOk = /^\d{6}$/.test(pin.trim());
  const q = useGet<any>('/admin/business/promotions', { status, ...(pinOk ? { pincode: pin.trim() } : {}) });
  const reason = (title: string, run: (reason: string) => Promise<unknown>, ok: string, danger = false) => ask({ title, label: 'Reason (the shop sees it)', min: 3, danger, confirm: 'Confirm', onSubmit: async (v) => { try { await run(v); say(ok); q.reload(); } catch (e: any) { say(e.message, true); } } });
  return (<>
    <div className="chips">{(['active', 'paused', 'ended'] as const).map((s) => <button key={s} className={`chip ${status === s ? 'on' : ''}`} onClick={() => setStatus(s)}>{s === 'active' ? 'Running' : s === 'paused' ? 'Paused' : 'Ended'}</button>)}</div>
    <div><label className="f" htmlFor="pn">Pincode</label><input id="pn" className="input" inputMode="numeric" maxLength={6} placeholder="Show offers for one pincode" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} /></div>
    {pinOk && status === 'active' && <button className="btn danger sm" style={{ justifySelf: 'start' }} onClick={() => reason(`Pause every running offer in ${pin.trim()}`, (r) => api(`/admin/business/pincodes/${pin.trim()}/pause-promotions`, { body: { reason: r } }), 'Paused', true)}>Pause all offers in {pin.trim()}</button>}
    {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.promotions.length ? <Empty text="No promotions." /> : q.data.promotions.map((p: any) => (
      <div key={p.id} className="box" style={{ display: 'grid', gap: 4 }}>
        <span className="row-between"><b>{p.title}</b><b>{inr(p.price)}</b></span>
        <span className="muted small">{p.owner_shop ?? ''} · {p.pincode} · {p.target}{p.valid_until ? ` · till ${day(p.valid_until)}` : ''}</span>
        <span className="muted small">Partners {p.partners} · leads {p.leads} · sold {p.won} · app orders {p.app_orders} · incentive {inr(p.lead_incentive)} lead / {inr(p.sale_incentive)} sale</span>
        {p.status !== 'ended' && (
          <div className="acts">
            {p.status === 'active'
              ? <button className="btn ghost sm" onClick={() => reason(`Pause ${p.title}`, (r) => api(`/admin/business/promotions/${p.id}/status`, { body: { status: 'paused', reason: r } }), 'Paused')}>Pause</button>
              : <button className="btn ghost sm" onClick={() => reason(`Run ${p.title} again`, (r) => api(`/admin/business/promotions/${p.id}/status`, { body: { status: 'active', reason: r } }), 'Running again')}>Run again</button>}
            <button className="btn danger sm" onClick={() => reason(`End ${p.title}`, (r) => api(`/admin/business/promotions/${p.id}/status`, { body: { status: 'ended', reason: r } }), 'Ended', true)}>End</button>
          </div>
        )}
      </div>
    ))}
  </>);
}

const SEV: Record<string, string> = { high: 'bad', medium: 'warn', low: '' };
function Fraud({ days }: { days: number }) {
  const q = useGet<any>('/admin/business/fraud', { days });
  if (q.error) return <Failed error={q.error} retry={q.reload} />;
  if (!q.data) return <Loading />;
  return (<>
    <span className="muted small">These are patterns worth a look, not proof. Open the shop to see its numbers, put its rewards on hold, or block it.</span>
    {!q.data.flags.length ? <Empty text="Nothing unusual in this period." /> : q.data.flags.map((f: any, i: number) => (
      <div key={`${f.type}${i}`} className="box" style={{ display: 'grid', gap: 4 }}>
        <span className="row-between"><b>{f.title}</b><span className={`tag ${SEV[f.severity] ?? ''}`}>{f.severity}</span></span>
        <span className="muted small">{f.detail}</span>
        {f.refs?.length > 0 && <span className="muted small">Refs: {f.refs.slice(0, 8).join(', ')}</span>}
        <div className="chips">{f.retailers.map((r: any) => <Link key={r.id} className="chip" href={retailerLink(r.id)}>{r.shop ?? `#${r.id}`}</Link>)}</div>
      </div>
    ))}
  </>);
}

function Pincodes({ days }: { days: number }) {
  const [find, setFind] = useState('');
  const q = useGet<any>('/admin/business/pincodes', { days });
  if (q.error) return <Failed error={q.error} retry={q.reload} />;
  if (!q.data) return <Loading />;
  const rows = q.data.pincodes.filter((p: any) => !find.trim() || p.pincode.startsWith(find.trim()) || (p.district ?? '').toLowerCase().includes(find.trim().toLowerCase()));
  return (<>
    <input className="input" type="search" aria-label="Find pincode or district" placeholder="Find pincode or district" value={find} onChange={(e) => setFind(e.target.value)} />
    <span className="muted small">Offers, leads and sales count in the pincode of the shop that made the offer. Partner joins count where the partner shop is.</span>
    {!rows.length ? <Empty text="No data." /> : rows.map((p: any) => (
      <div key={p.pincode} className="box" style={{ display: 'grid', gap: 2 }}>
        <span className="row-between"><b>{p.pincode}{p.district ? ` · ${p.district}` : ''}</b><b>{inr(p.incentive)}</b></span>
        <span className="muted small">Shops {p.shops} (sub {p.sub_shops}) · offers {p.offers} · partner joins {p.partner_joins}</span>
        <span className="muted small">Leads {p.leads} · sold {p.won} ({p.conversion_pct}%) · app orders {p.app_orders}</span>
      </div>
    ))}
  </>);
}

function Performance({ days }: { days: number }) {
  const q = useGet<any>('/admin/business/performance', { days });
  if (q.error) return <Failed error={q.error} retry={q.reload} />;
  if (!q.data) return <Loading />;
  const d = q.data;
  return (<>
    <h2>Top partner shops</h2>
    {!d.partners.length ? <Empty text="No partner activity." /> : d.partners.map((r: any) => (
      <Link key={`p${r.id}`} href={retailerLink(r.id)} className="box" style={{ display: 'grid', gap: 2 }}><span className="row-between"><b>{r.shop ?? `#${r.id}`}</b><b>{inr(r.earned)}</b></span><span className="muted small">Leads {r.leads} · sold {r.won} ({r.conversion_pct}%) · app orders {r.app_orders}</span></Link>
    ))}
    <h2>Top shops promoting</h2>
    {!d.owners.length ? <Empty text="No promotions with leads." /> : d.owners.map((r: any) => (
      <Link key={`o${r.id}`} href={retailerLink(r.id)} className="box" style={{ display: 'grid', gap: 2 }}><span className="row-between"><b>{r.shop ?? `#${r.id}`}</b><b>{inr(r.incentive)}</b></span><span className="muted small">Offers {r.offers} · leads {r.leads} · sold {r.won} ({r.conversion_pct}%) · still open {r.open}</span></Link>
    ))}
    <h2>Top coin networks</h2>
    {!d.coin_networks.length ? <Empty text="No coins given." /> : d.coin_networks.map((r: any) => (
      <Link key={`c${r.id}`} href={retailerLink(r.id)} className="box" style={{ display: 'grid', gap: 2 }}><span className="row-between"><b>{r.shop ?? `#${r.id}`}</b><span>{r.issued} coins</span></span><span className="muted small">Sub Retailers earning {r.subs} · coins used {r.redeemed}</span></Link>
    ))}
  </>);
}

/** The business network: numbers, retailers and their hierarchy, listings, promotions, fraud signals and reports. */
function Business() {
  const [tab, setTab] = useState<Tab>('overview');
  const [days, setDays] = useState(30);
  const [flash, say] = useFlash();
  const [askNode, ask] = useAsk();
  const withDays = ['overview', 'fraud', 'pincodes', 'performance'].includes(tab);
  return (
    <div className="page narrow">
      {flash}{askNode}
      <h1>Business network</h1>
      <TabBar tabs={TABS} value={tab} onChange={setTab} />
      {withDays && <div className="chips">{([7, 30, 90] as const).map((d) => <button key={d} className={`chip ${days === d ? 'on' : ''}`} onClick={() => setDays(d)}>{d} days</button>)}</div>}
      {tab === 'overview' && <Overview days={days} say={say} />}
      {tab === 'retailers' && <Retailers />}
      {tab === 'listings' && <Listings say={say} ask={ask} />}
      {tab === 'promotions' && <Promotions say={say} ask={ask} />}
      {tab === 'fraud' && <Fraud days={days} />}
      {tab === 'pincodes' && <Pincodes days={days} />}
      {tab === 'performance' && <Performance days={days} />}
    </div>
  );
}
export default function Page() { return <Shell roles={['admin']}><Business /></Shell>; }
