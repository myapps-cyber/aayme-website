'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Shell, useFlash } from '@/components/Shell';
import { LeadCard, TermsList } from '@/components/Business';
import { Qr } from '@/components/Qr';
import { Empty, Failed, Loading, Picture } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** Bring a customer: their name, number and need, with their permission to share them with the seller. */
function AddLead({ id, terms, onDone }: { id: string; terms: any; onDone: () => void }) {
  const both = terms.allow_lead && terms.allow_direct;
  const [kind, setKind] = useState(terms.allow_lead ? 'lead' : 'direct');
  const [f, setF] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const ok = (f.customer_name ?? '').trim().length >= 2 && (f.customer_phone ?? '').length === 10 && consent;
  async function send() {
    setBusy(true); setMsg('');
    try { await api(`/store/offers/${id}/leads`, { body: { kind, customer_name: f.customer_name.trim(), customer_phone: f.customer_phone, ...(f.need?.trim() ? { need: f.need.trim() } : {}), consent: true } }); setF({}); setConsent(false); setMsg(kind === 'direct' ? 'Order sent to the seller' : 'Lead sent to the seller'); onDone(); }
    catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  }
  return (
    <div className="box" style={{ display: 'grid', gap: 10 }}>
      <h2 style={{ margin: 0 }}>Add a customer</h2>
      {both && <div className="chips"><button className={`chip ${kind === 'lead' ? 'on' : ''}`} onClick={() => setKind('lead')}>Lead ({inr(terms.lead_incentive)})</button><button className={`chip ${kind === 'direct' ? 'on' : ''}`} onClick={() => setKind('direct')}>Customer ordered ({inr(terms.sale_incentive)})</button></div>}
      <span className="muted small">{kind === 'direct' ? 'The customer has decided to buy. The seller delivers and you earn once it is sold.' : 'The seller calls the customer. You earn if they buy.'}</span>
      <div><label className="f" htmlFor="lcn">Customer name</label><input id="lcn" className="input" value={f.customer_name ?? ''} onChange={(e) => setF({ ...f, customer_name: e.target.value })} /></div>
      <div><label className="f" htmlFor="lcp">Customer mobile number</label><input id="lcp" className="input" inputMode="numeric" maxLength={10} value={f.customer_phone ?? ''} onChange={(e) => setF({ ...f, customer_phone: e.target.value.replace(/\D/g, '') })} /></div>
      <div><label className="f" htmlFor="lnd">What they need (optional)</label><input id="lnd" className="input" value={f.need ?? ''} onChange={(e) => setF({ ...f, need: e.target.value })} placeholder="For example wants EMI, black colour" /></div>
      <label className="check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span><b>The customer agreed</b><br /><span className="muted small">I asked the customer, and they agreed that I share their name and number with the seller for this offer.</span></span></label>
      {msg && <div className="small" role="status" style={{ color: msg.startsWith('Lead') || msg.startsWith('Order') ? 'var(--green)' : 'var(--danger)' }}>{msg}</div>}
      <button className="btn" disabled={busy || !ok} onClick={send}>{kind === 'direct' ? 'Send order to seller' : 'Send lead to seller'}</button>
    </div>
  );
}

/** An offer from another shop: read the terms, join it, share my referral QR, and bring customers. */
function Offer({ id }: { id: string }) {
  const q = useGet<any>(`/store/offers/${id}`);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  if (q.error) return <div className="page narrow"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page narrow"><Loading /></div>;
  const o = q.data; const pt = o.partnership;
  const joined = pt?.status === 'active';
  const running = o.status === 'active' && new Date(o.terms.valid_until).getTime() > Date.now();
  const webLink = pt && typeof window !== 'undefined' ? `${window.location.origin}/market/promo?code=${encodeURIComponent(pt.referral_code)}` : '';
  const shareText = pt ? `${o.title} from ${o.owner.name}: ${inr(o.terms.price)}${o.terms.customer_offer ? `, ${o.terms.customer_offer}` : ''}. Open it: ${webLink} (or in the AAYME app with code AYR-${pt.referral_code})` : '';
  async function accept() { setBusy(true); try { await api(`/store/offers/${id}/accept`, { body: { version_id: o.terms.id, agree: true } }); setAgree(false); say('You joined this offer'); q.reload(); } catch (e: any) { say(e.message, true); q.reload(); } finally { setBusy(false); } }
  async function leave() { if (!window.confirm('Leave this offer? You can no longer bring leads. Leads you already brought stay yours.')) return; try { await api(`/store/offers/${id}/leave`, { body: {} }); q.reload(); } catch (e: any) { say(e.message, true); } }
  return (
    <div className="page narrow">
      {flash}
      <div className="box line" style={{ alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div className="thumb"><Picture src={o.image_url} alt={o.title} /></div>
        <div style={{ flex: 1, minWidth: 180, display: 'grid', gap: 4 }}>
          <h1 style={{ margin: 0 }}>{o.title}</h1>
          <span className="muted small">By {o.owner.name}{o.owner.address ? `, ${o.owner.address}` : ''}</span>
          {!!o.owner.phone && <a className="btn ghost sm" style={{ justifySelf: 'start' }} href={`tel:${o.owner.phone}`}>Call the seller</a>}
        </div>
      </div>
      {!running && <div className="low">This offer is not running right now.</div>}
      {joined && pt.new_terms && <div className="low">The seller changed the terms. Customers you bring still use the terms you accepted, until you accept the new ones below.</div>}
      {joined && (
        <div className="box" style={{ display: 'grid', gap: 8, justifyItems: 'center' }}>
          <span className="muted">Your referral code</span>
          <b style={{ fontSize: 26, letterSpacing: 3 }}>AYR-{pt.referral_code}</b>
          <Qr text={pt.qr_text} size={180} label="Referral QR code" />
          <span className="muted small" style={{ textAlign: 'center' }}>Customers scan this in the AAYME app (or open your link), see the offer and tap “I’m interested”. The lead comes to you.</span>
          <div className="acts"><a className="btn sm" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer noopener">Share on WhatsApp</a><button className="btn ghost sm" onClick={() => navigator.clipboard.writeText(shareText).then(() => say('Copied'))}>Copy link</button></div>
        </div>
      )}
      {joined && running && <AddLead id={id} terms={pt.accepted_terms} onDone={q.reload} />}
      <h2>{joined ? (pt.new_terms ? 'New terms' : 'Your terms') : 'Terms'}</h2>
      <TermsList t={joined && !pt.new_terms ? pt.accepted_terms : o.terms} showIncentive />
      {running && (!joined || pt.new_terms) && (
        <div className="box" style={{ display: 'grid', gap: 10 }}>
          <label className="check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span><b>I agree to these terms</b><br /><span className="muted small">The incentive above is fixed for leads you bring under these terms. If the seller changes them later, you decide whether to accept.</span></span></label>
          <button className="btn" disabled={busy || !agree} onClick={accept}>{joined ? 'Accept the new terms' : 'Join this offer'}</button>
        </div>
      )}
      {joined && (<>
        <h2>My customers ({o.leads.length})</h2>
        {!o.leads.length ? <Empty text="No customers yet. Share your QR or add a customer above." /> : o.leads.map((l: any) => <LeadCard key={l.id} l={{ ...l, owner_shop: o.owner.name }} owner={false} onChanged={q.reload} />)}
        <button className="btn ghost" onClick={leave}>Leave this offer</button>
      </>)}
    </div>
  );
}
function FromUrl() { const id = useSearchParams().get('id') ?? ''; return /^\d+$/.test(id) ? <Offer key={id} id={id} /> : <div className="page narrow"><Empty text="Offer not found." /></div>; }
export default function Page() { return <Shell roles={['retailer']}><Suspense><FromUrl /></Suspense></Shell>; }
