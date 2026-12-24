'use client';
import { useState } from 'react';
import { useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api, inr, mediaUrl } from '@/lib/api';
import { useGet } from '@/lib/hooks';
import { BANNER_RATIO, shrink } from '@/lib/image';

const CATEGORIES: [string, string][] = [['offer', 'Offer'], ['festival', 'Festival'], ['product', 'Product'], ['brand', 'Brand'], ['other', 'Other']];
const POSITIONS: [string, string][] = [['home', 'Customer home'], ['category', 'Category page'], ['store', 'Store page']];
const STATUS: Record<string, [string, string]> = { draft: ['Not submitted', 'warn'], pending: ['Waiting for approval', 'warn'], approved: ['Approved', 'ok'], rejected: ['Not approved', 'bad'], paused: ['Paused', 'bad'] };
const EMPTY = { title: '', category: 'offer', position: 'home', target_category: '', pincodes: '', starts_on: '', ends_on: '' };

/** Advertisement banners. The admin adds company banners, approves paid ones and sets plans; a retailer books a paid banner and follows it. */
export function BannerManager({ admin }: { admin?: boolean }) {
  const list = useGet<any>('/ads');
  const plans = useGet<any>('/ads/plans');
  const shopCats = useGet<any>('/browse/catalog');   // the categories shoppers can open (for a banner meant for one category)
  const [f, setF] = useState(EMPTY);
  const [planId, setPlanId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [plan, setPlan] = useState({ name: '', days: '', price: '' });
  const [refs, setRefs] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const activePlans = (plans.data?.plans ?? []).filter((p: any) => p.is_active);
  const pay = list.data?.pay_to;

  const run = async (work: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try { await work(); if (done) say(done); } catch (e: any) { say(e.message, true); } finally { setBusy(false); list.reload(); plans.reload(); }
  };
  const upload = async (id: number, picture: File) => api(`/ads/${id}/image`, { file: await shrink(picture, BANNER_RATIO) });
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return say('Choose the banner picture.', true);
    const form = e.target as HTMLFormElement;
    await run(async () => {
      const a = await api<any>('/ads', { body: { title: f.title.trim(), category: f.category, position: f.position, target_category: f.position === 'category' ? f.target_category || null : null, pincodes: f.pincodes.trim() || null,
        ...(f.starts_on ? { starts_on: f.starts_on } : {}), ...(admin && f.ends_on ? { ends_on: f.ends_on } : {}), ...(!admin ? { plan_id: Number(planId) } : {}) } });
      await upload(a.id, file);
      setF(EMPTY); setFile(null); form.reset();
    }, admin ? 'Banner is live' : 'Banner saved. Pay and enter the reference below to send it for approval.');
  }
  const select = (id: 'category' | 'position', label: string, options: [string, string][]) => <div><label className="f" htmlFor={id}>{label}</label><select id={id} className="input" value={f[id]} onChange={(e) => setF({ ...f, [id]: e.target.value })}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>;

  return (
    <div className="page narrow">
      <h1>Banners &amp; advertising</h1>
      {flash}
      {!admin && plans.data && !activePlans.length ? <div className="box muted">Paid banners are not available yet.</div> : (
        <form className="box" style={{ display: 'grid', gap: 12 }} onSubmit={add}>
          <b>{admin ? 'New company banner' : 'Book a banner'}</b>
          {!admin && <div><label className="f" htmlFor="plan">Plan</label><select id="plan" className="input" required value={planId} onChange={(e) => setPlanId(e.target.value)}><option value="">Choose a plan</option>{activePlans.map((p: any) => <option key={p.id} value={p.id}>{p.name} · {p.days} days · {inr(p.price)}</option>)}</select></div>}
          <div><label className="f" htmlFor="title">Title</label><input id="title" className="input" required minLength={2} maxLength={120} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
          <div className="two">{select('category', 'Type', CATEGORIES)}{select('position', 'Where it shows', POSITIONS)}</div>
          {f.position === 'category' && (
            <div><label className="f" htmlFor="target">Which category page</label>
              <select id="target" className="input" value={f.target_category} onChange={(e) => setF({ ...f, target_category: e.target.value })}>
                <option value="">Every category page</option>
                {(shopCats.data?.categories ?? []).map((c: any) => <option key={c.name} value={c.name}>{c.name}</option>)}
              </select>
              <div className="muted small">The banner opens at the top of that category, above its sub-categories.</div></div>
          )}
          <div><label className="f" htmlFor="pins">Pincodes (empty = everywhere)</label><input id="pins" className="input" value={f.pincodes} onChange={(e) => setF({ ...f, pincodes: e.target.value })} placeholder="e.g. 201301, 1100" /></div>
          <div className="two">
            <div><label className="f" htmlFor="from">Starts</label><input id="from" type="date" className="input" value={f.starts_on} onChange={(e) => setF({ ...f, starts_on: e.target.value })} /></div>
            {admin && <div><label className="f" htmlFor="to">Ends</label><input id="to" type="date" className="input" min={f.starts_on || undefined} value={f.ends_on} onChange={(e) => setF({ ...f, ends_on: e.target.value })} /></div>}
          </div>
          <div><label className="f" htmlFor="pic">Banner picture</label><input id="pic" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /><div className="muted small">A wide banner (16:5), for example 1600 x 500.</div></div>
          <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save banner'}</button>
        </form>
      )}

      {admin && (
        <div className="box" style={{ display: 'grid', gap: 10 }}>
          <b>Paid plans</b>
          <div className="muted small">Retailers can book a banner only while at least one plan is on.</div>
          {plans.data?.plans.map((p: any) => (
            <div key={p.id} className="row-between"><span>{p.name} · {p.days} days · {inr(p.price)}</span><button className="btn ghost sm" disabled={busy} onClick={() => run(() => api(`/ads/plans/${p.id}`, { method: 'PUT', body: { is_active: !p.is_active } }))}>{p.is_active ? 'Turn off' : 'Turn on'}</button></div>
          ))}
          <form className="acts" onSubmit={(e) => { e.preventDefault(); run(async () => { await api('/ads/plans', { body: { name: plan.name.trim(), days: Number(plan.days), price: plan.price } }); setPlan({ name: '', days: '', price: '' }); }, 'Plan added'); }}>
            <input className="input" style={{ width: 180 }} placeholder="Plan name" aria-label="Plan name" required minLength={2} value={plan.name} onChange={(e) => setPlan({ ...plan, name: e.target.value })} />
            <input className="input" style={{ width: 90 }} type="number" min={1} max={365} placeholder="Days" aria-label="Days" required value={plan.days} onChange={(e) => setPlan({ ...plan, days: e.target.value })} />
            <input className="input" style={{ width: 110 }} type="number" min={1} step="0.01" placeholder="Price ₹" aria-label="Price" required value={plan.price} onChange={(e) => setPlan({ ...plan, price: e.target.value })} />
            <button className="btn sm" disabled={busy}>Add plan</button>
          </form>
        </div>
      )}

      {list.error ? <Failed error={list.error} retry={list.reload} /> : !list.data ? <Loading /> : !list.data.banners.length ? <Empty text="No banners yet." /> :
        list.data.banners.map((a: any) => {
          const open = a.status === 'draft' || a.status === 'rejected';
          return (
            <div key={a.id} className="box" style={{ display: 'grid', gap: 8 }}>
              <div className="row-between"><b>{a.title}</b><span className={`tag ${STATUS[a.status][1]}`}>{STATUS[a.status][0]}</span></div>
              {a.image_url && <img className="wide" src={mediaUrl(a.image_url)!} alt={a.title} />}
              <div className="muted small">{[admin ? a.retailer_name ?? 'Company banner' : null, POSITIONS.find(([v]) => v === a.position)?.[1] + (a.target_category ? ` · ${a.target_category}` : ''), a.pincodes || 'All pincodes', a.starts_on && `from ${a.starts_on}`, a.ends_on && `to ${a.ends_on}`, a.plan_name && `${a.plan_name} ${inr(a.price)}`].filter(Boolean).join(' · ')}</div>
              <div className="muted small">{a.views} views · {a.clicks} clicks{a.payment_ref ? ` · payment reference ${a.payment_ref}` : ''}</div>
              {a.reject_reason && <div className="err">Reason: {a.reject_reason}</div>}
              {!admin && open && (
                <div style={{ display: 'grid', gap: 8 }}>
                  <label className="small">{a.image_url ? 'Change picture' : 'Add picture'} <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ''; if (x) run(() => upload(a.id, x), 'Picture saved'); }} /></label>
                  <div className="box">Pay <b>{inr(a.price)}</b>{pay?.upi_id ? <> to UPI <b>{pay.upi_id}</b>{pay.payee ? ` (${pay.payee})` : ''}</> : ' to the company (ask for the payment details)'}, then enter the transaction reference.</div>
                  <form className="acts" onSubmit={(e) => { e.preventDefault(); run(() => api(`/ads/${a.id}/payment`, { body: { reference: (refs[a.id] ?? '').trim() } }), 'Sent for approval'); }}>
                    <input className="input" style={{ maxWidth: 280 }} placeholder="UPI / bank reference" aria-label="Payment reference" required minLength={4} maxLength={80} value={refs[a.id] ?? ''} onChange={(e) => setRefs({ ...refs, [a.id]: e.target.value })} />
                    <button className="btn sm" disabled={busy || !a.image_url}>Send for approval</button>
                  </form>
                </div>
              )}
              <div className="acts">
                {admin && a.status === 'pending' && <>
                  <button className="btn sm" disabled={busy} onClick={() => { if (window.confirm('Have you checked that the money arrived? Approve this banner?')) run(() => api(`/ads/${a.id}/approve`, { method: 'POST', body: {} }), 'Approved'); }}>Approve</button>
                  <button className="btn danger sm" disabled={busy} onClick={() => { const reason = window.prompt('Why is it not approved?')?.trim(); if (reason) run(() => api(`/ads/${a.id}/reject`, { body: { reason } }), 'Rejected'); }}>Reject</button>
                </>}
                {admin && a.status === 'approved' && <button className="btn ghost sm" disabled={busy} onClick={() => run(() => api(`/ads/${a.id}/pause`, { method: 'POST', body: {} }))}>Pause</button>}
                {admin && a.status === 'paused' && <button className="btn ghost sm" disabled={busy} onClick={() => run(() => api(`/ads/${a.id}/resume`, { method: 'POST', body: {} }))}>Resume</button>}
                {(admin || open) && <button className="btn danger sm" disabled={busy} onClick={() => { if (window.confirm(`Remove "${a.title}"?`)) run(() => api(`/ads/${a.id}`, { method: 'DELETE' }), 'Removed'); }}>Remove</button>}
              </div>
            </div>
          );
        })}
    </div>
  );
}
