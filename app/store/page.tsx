'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Failed, Loading } from '@/components/market';
import { api, inr, PLAY_URL } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** Birthdays and anniversaries coming up, each with a ready wish. */
function Wishes() {
  const q = useGet<any>('/store/occasions/upcoming', { days: 7 });
  const [edit, setEdit] = useState<Record<number, string>>({});
  const [flash, say] = useFlash();
  const list = (q.data?.occasions ?? []).filter((o: any) => !o.wished);
  if (!list.length) return <>{flash}</>;
  async function send(o: any, via: 'app' | 'whatsapp') {
    const message = (edit[o.id] ?? o.wish).trim();
    if (via === 'whatsapp') window.open(`https://wa.me/91${o.customer_phone}?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
    try { await api(`/store/occasions/${o.id}/wish`, { body: { message, sent_via: via } }); say('Marked as wished'); q.reload(); } catch (e: any) { say(e.message, true); }
  }
  return (
    <div className="box" style={{ display: 'grid', gap: 12, borderColor: 'var(--gold)' }}>
      <b>🎉 Coming up this week</b>
      {flash}
      {list.map((o: any) => (
        <div key={o.id} style={{ display: 'grid', gap: 6 }}>
          <div>{o.person_name} · {o.kind} · {o.days_until === 0 ? 'today' : `in ${o.days_until} days`} <span className="muted small">({o.customer_name}, {o.customer_phone})</span></div>
          <textarea className="input" rows={2} maxLength={500} aria-label="Wish message" value={edit[o.id] ?? o.wish} onChange={(e) => setEdit({ ...edit, [o.id]: e.target.value })} />
          <div className="acts">
            {o.has_app && <button className="btn sm" onClick={() => send(o, 'app')}>Send to their app</button>}
            {o.customer_phone && <button className="btn ghost sm" onClick={() => send(o, 'whatsapp')}>Send on WhatsApp</button>}
          </div>
        </div>
      ))}
    </div>
  );
}

function Dashboard() {
  const q = useGet<any>('/store/dashboard');
  const [flash, say] = useFlash();
  if (q.error) return <div className="page"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page"><Loading /></div>;
  const d = q.data;
  const link = `${window.location.origin}/register?store=${d.store_code}`;
  const copy = () => navigator.clipboard.writeText(link).then(() => say('Link copied'), () => say('Copy the link by selecting it.', true));
  const stat = (label: string, value: string | number) => <div className="box"><b>{value}</b><span className="muted small">{label}</span></div>;
  return (
    <div className="page">
      <h1>My online store</h1>
      {!d.live && <div className="box" style={{ borderColor: 'var(--warn)' }}><b>Your store is not live yet</b><div className="muted">Your online store starts once you have an active AAYME subscription. You can set everything up now. Ask your distributor to sell you a plan.</div></div>}
      <Wishes />
      <div className="stats">
        {stat("Today's sales", inr(d.today_sales))}{stat('Orders today', d.today_orders)}{stat('New orders', d.new_orders)}
        {stat('Total sales', inr(d.total_sales))}{stat('Earnings', inr(d.earnings))}{stat('Customers', d.total_customers)}
      </div>
      {!!d.new_orders && <Link href="/store/orders" className="btn gold">{d.new_orders} new {d.new_orders === 1 ? 'order' : 'orders'}: open</Link>}
      {!!d.low_stock && <div className="box err">{d.low_stock} products are running low on stock. <Link href="/store/products"><u>See products</u></Link></div>}
      <div className="box" style={{ display: 'grid', gap: 8 }}>
        <b>Invite customers</b>
        <div className="muted small">Share this link. Whoever signs up with it is added to your store. Store code: <b>{d.store_code}</b></div>
        {flash}
        <input className="input" readOnly value={link} aria-label="Your store's sign-up link" onFocus={(e) => e.target.select()} />
        <div className="acts">
          <button className="btn sm" onClick={copy}>Copy link</button>
          <a className="btn ghost sm" href={`https://wa.me/?text=${encodeURIComponent(`Order from our store on AAYME: ${link}`)}`} target="_blank" rel="noreferrer noopener">Share on WhatsApp</a>
          {!!PLAY_URL && <span className="muted small">The printed QR code is in the app: My store → Store QR.</span>}
        </div>
      </div>
      <div className="muted small">Counter billing with a barcode scanner, the day book and reports are in the AAYME app.</div>
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Dashboard /></Shell>; }
