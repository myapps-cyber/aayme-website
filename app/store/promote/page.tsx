'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Shell } from '@/components/Shell';
import { LeadCard, dayOf } from '@/components/Business';
import { Empty, Failed, Loading, Picture } from '@/components/market';
import { inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const TABS: [string, string][] = [['offers', 'Offers for me'], ['joined', 'Joined'], ['mine', 'My promotions'], ['leads', 'Leads']];
const METHOD: Record<string, string> = { same: 'My pincode', selected: 'Chosen pincodes', nearby: 'Nearby', district: 'My district', state: 'My state' };
const earnText = (o: any) => [o.lead_incentive != null ? `${inr(o.lead_incentive)} per lead` : null, o.sale_incentive != null ? `${inr(o.sale_incentive)} per sale` : null].filter(Boolean).join(' · ');

function OfferCard({ o, extra }: { o: any; extra?: React.ReactNode }) {
  return (
    <Link href={`/store/offer?id=${o.id}`} className="box line" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div className="thumb"><Picture src={o.image_url} alt={o.title} /></div>
      <div style={{ flex: 1, minWidth: 180, display: 'grid', gap: 3 }}>
        <b>{o.title}</b>
        <span className="muted small">{o.owner_shop ?? 'Shop'} · {inr(o.price)}{o.mrp && o.mrp > o.price ? ` (M.R.P. ${inr(o.mrp)})` : ''}</span>
        <b className="small" style={{ color: 'var(--green)' }}>You earn {earnText(o)}</b>
        <span className="muted small">Until {dayOf(o.valid_until)}</span>
        {extra}
      </div>
    </Link>
  );
}

function Leads() {
  const [side, setSide] = useState('in');
  const [status, setStatus] = useState('open');
  const incoming = useGet<any>(side === 'in' ? '/store/leads/incoming' : null, { status });
  const mine = useGet<any>(side === 'out' ? '/store/leads/mine' : null);
  const q = side === 'in' ? incoming : mine;
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div className="chips">{([['in', 'Received'], ['out', 'Brought by me']] as const).map(([v, l]) => <button key={v} className={`chip ${side === v ? 'on' : ''}`} onClick={() => setSide(v)}>{l}</button>)}</div>
      {side === 'in' && <div className="chips">{([['open', 'Open'], ['won', 'Sold'], ['lost', 'Not sold'], ['expired', 'Expired'], ['all', 'All']] as const).map(([v, l]) => <button key={v} className={`chip ${status === v ? 'on' : ''}`} onClick={() => setStatus(v)}>{l}</button>)}</div>}
      {side === 'out' && mine.data && (
        <div className="stats">
          <div className="box"><b>{inr(mine.data.totals.earned)}</b><span className="muted small">Earned</span></div>
          <div className="box"><b>{mine.data.totals.won} / {mine.data.totals.total}</b><span className="muted small">Sold / brought</span></div>
        </div>
      )}
      {side === 'out' && <span className="muted small">Each sale is recorded here. Earnings go to your incentive wallet.</span>}
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.leads.length ? <Empty text={side === 'in' ? 'No leads here.' : 'You have not brought any customers yet.'} /> : q.data.leads.map((l: any) => <LeadCard key={l.id} l={l} owner={side === 'in'} onChanged={q.reload} />)}
    </div>
  );
}

/** Business promotions: offers other shops want help selling, the ones I joined, my own promotions, and leads. */
function Promote() {
  const [tab, setTab] = useState(useSearchParams().get('tab') ?? 'offers');
  const offers = useGet<any>(tab === 'offers' || tab === 'joined' ? '/store/offers' : null);
  const mine = useGet<any>(tab === 'mine' ? '/store/promotions/mine' : null);
  const q = tab === 'mine' ? mine : offers;
  return (
    <div className="page narrow">
      <h1>Business offers</h1>
      <div className="chips">{TABS.map(([v, l]) => <button key={v} className={`chip ${tab === v ? 'on' : ''}`} onClick={() => setTab(v)}>{l}</button>)}</div>
      {tab === 'leads' ? <Leads /> : q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : tab === 'offers' ? (<>
        <span className="muted small">Shops near you that want help selling. Join an offer, share it with your customers, and earn on every lead or sale.{offers.data.area?.pincode ? ` Your pincode: ${offers.data.area.pincode}.` : ''}</span>
        {!!offers.data.joined?.some((o: any) => o.new_terms) && <div className="low">Some offers you joined have new terms. Open them in “Joined”.</div>}
        {!offers.data.offers.length ? <Empty text="No offers for your area right now. Check again later." /> : offers.data.offers.map((o: any) => <OfferCard key={o.id} o={o} />)}
      </>) : tab === 'joined' ? (
        !offers.data.joined.length ? <Empty text="You have not joined any offer yet." /> : offers.data.joined.map((o: any) => (
          <OfferCard key={o.id} o={o} extra={<div className="acts">{o.status !== 'active' && <span className="tag warn">Paused by the shop</span>}{o.new_terms && <span className="tag warn">New terms to accept</span>}<span className="tag">Code {o.referral_code}</span></div>} />
        ))
      ) : (<>
        <Link className="btn" style={{ justifySelf: 'start' }} href="/store/promote/form">+ Promote a product</Link>
        <span className="muted small">Other shops share your product with their customers. You pay them only for a lead that buys, or for a sale.</span>
        {!mine.data.promotions.length ? <Empty text="No promotions yet." /> : mine.data.promotions.map((p: any) => (
          <Link key={p.id} href={`/store/promote/view?id=${p.id}`} className="box line" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div className="thumb"><Picture src={p.image_url} alt={p.title} /></div>
            <div style={{ flex: 1, minWidth: 180, display: 'grid', gap: 3 }}>
              <span className="row-between"><b>{p.title}</b><span className={`tag ${p.status === 'active' && !p.expired ? 'ok' : 'warn'}`}>{p.expired ? 'Ended' : p.status === 'active' ? 'Running' : p.status === 'paused' ? 'Paused' : 'Ended'}</span></span>
              <span className="muted small">{inr(p.price)} · {METHOD[p.target_method] ?? p.target_method} · until {dayOf(p.valid_until)}</span>
              <span className="muted small">{p.partners} partners · {p.open_leads} open leads · {p.won_leads} sold</span>
            </div>
          </Link>
        ))}
      </>)}
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Suspense><Promote /></Suspense></Shell>; }
