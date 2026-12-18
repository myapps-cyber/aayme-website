'use client';
import { useEffect, useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading, Picture } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useDebounced, useGet } from '@/lib/hooks';

const STATUS: Record<string, [string, string]> = { pending: ['On hold', 'warn'], available: ['Ready', 'ok'], expired: ['Expired', ''], reversed: ['Reversed', 'bad'] };
const day = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** Minutes and seconds left on a coin code. */
function Live({ r, store, onCancel }: { r: any; store: string; onCancel: () => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.floor((new Date(r.expires_at).getTime() - now) / 1000));
  if (!s) return null;
  return (
    <div className="box" style={{ display: 'grid', gap: 4, justifyItems: 'center', borderColor: 'var(--gold, #f5b400)' }}>
      <span className="muted">Show this code at {store}</span>
      <b style={{ fontSize: 40, letterSpacing: 8 }}>{r.code}</b>
      <b>{r.coins} coins = {inr(r.value)} off</b>
      <span className="muted small">Works for {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')} more</span>
      <button className="btn ghost sm" onClick={onCancel}>Cancel this code</button>
    </div>
  );
}

/** One shop's coins: balance, making a code to spend them, and the history. */
function Wallet({ w, reload, say }: { w: any; reload: () => void; say: (m: string, bad?: boolean) => void }) {
  const [coins, setCoins] = useState('');
  const [busy, setBusy] = useState(false);
  const v = w.wallet;
  const live = w.redemptions.filter((r: any) => r.status === 'reserved' && new Date(r.expires_at).getTime() > Date.now());
  const n = Number(coins || 0);
  async function make() { setBusy(true); try { await api('/store/main-retailer/coins/reserve', { body: { coins: n, parent_id: w.store.id } }); setCoins(''); reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(false); } }
  async function cancel(id: number) { try { await api(`/store/main-retailer/coins/reserve/${id}/cancel`, { method: 'POST', body: {} }); reload(); } catch (e: any) { say(e.message, true); } }
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div className="box" style={{ background: 'var(--navy)', color: '#fff', display: 'grid', gap: 4 }}>
        <span style={{ opacity: .75, fontSize: 13 }}>Coins at {w.store.name}</span><b style={{ fontSize: 30 }}>{v.available}</b>
        <span style={{ opacity: .85, fontSize: 13 }}>Worth {inr(v.available_value)} · 1 coin = {inr(v.coin_value)}</span>
      </div>
      <div className="stats">
        <div className="box"><b>{v.pending}</b><span className="muted small">On hold</span></div>
        <div className="box"><b>{v.redeemed}</b><span className="muted small">Used</span></div>
        <div className="box"><b>{v.expired}</b><span className="muted small">Expired</span></div>
      </div>
      {v.to_recover > 0 && <div className="low">A refund took back {v.to_recover} coins you had already used. New coins will cover this first.</div>}
      {!w.current && <div className="box muted small">You are no longer under this shop, but you can still spend these coins there.</div>}
      {live.map((r: any) => <Live key={r.id} r={r} store={w.store.name} onCancel={() => cancel(r.id)} />)}
      {v.available > 0 && (
        <div className="box" style={{ display: 'grid', gap: 8 }}>
          <h2 style={{ margin: 0 }}>Use coins</h2>
          <span className="muted small">Buying at {w.store.name}? Make a code and show it at their counter. It works for 30 minutes.</span>
          <div><label className="f" htmlFor={`cn${w.store.id}`}>Coins to use</label><input id={`cn${w.store.id}`} className="input" inputMode="numeric" value={coins} onChange={(e) => setCoins(e.target.value.replace(/\D/g, ''))} /></div>
          {n > 0 && <span className="muted small">{n} coins = {inr(n * Number(v.coin_value))} off</span>}
          <div className="acts"><button className="btn sm" disabled={busy || n < 1 || n > v.available} onClick={make}>Make a code</button><button className="btn ghost sm" onClick={() => setCoins(String(v.available))}>Use all</button></div>
        </div>
      )}
      {w.current && (
        <div className="box" style={{ display: 'grid', gap: 4 }}>
          <h2 style={{ margin: 0 }}>How you earn</h2>
          <span className="muted small">{w.rules.enabled ? `When your customers buy from ${w.store.name} online, you get ${w.rules.coins_per_100} coins for every ₹100. Coins are ready ${w.rules.hold_days ? `${w.rules.hold_days} days after delivery` : 'once the order is delivered and paid'}.` : `${w.store.name} has not switched coins on yet.`}</span>
        </div>
      )}
      <h2 style={{ margin: 0 }}>History</h2>
      {!w.earnings.length && !w.redemptions.length ? <Empty text="Nothing yet." /> : (<>
        {w.earnings.map((e: any) => (
          <div key={`e${e.id}`} className="box row-between"><span><b>Customer order #{e.order_id}</b><br /><span className="muted small">{inr(e.base)} · {day(e.created_at)}</span></span><span style={{ textAlign: 'right' }}><b style={{ color: 'var(--green)' }}>+{e.coins}</b><br /><span className={`tag ${STATUS[e.status]?.[1] ?? ''}`}>{STATUS[e.status]?.[0] ?? e.status}</span></span></div>
        ))}
        {w.redemptions.filter((r: any) => r.status === 'redeemed').map((r: any) => (
          <div key={`r${r.id}`} className="box row-between"><span><b>Used at the counter</b><br /><span className="muted small">{day(r.redeemed_at ?? r.created_at)}</span></span><span style={{ textAlign: 'right' }}><b>−{r.coins}</b><br /><span className="muted small">{inr(r.value)}</span></span></div>
        ))}
      </>)}
    </div>
  );
}

function TheirProducts({ store }: { store: any }) {
  const [find, setFind] = useState('');
  const t = useDebounced(find.trim());
  const q = useGet<any>('/store/main-retailer/products', { q: t || undefined });
  const share = (p: any) => `https://wa.me/?text=${encodeURIComponent(`${p.name} at ${store.name}: ${inr(p.price)}${p.mrp && p.mrp > p.price ? ` (M.R.P. ${inr(p.mrp)})` : ''}. Order on AAYME, store code ${store.code}.`)}`;
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <span className="muted small">Show these to your customers. When they buy them from {store.name}, you earn the coins shown.</span>
      <input className="input" type="search" aria-label="Search their products" placeholder="Search their products" value={find} onChange={(e) => setFind(e.target.value)} />
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.products.length ? <Empty text="No products yet." /> : q.data.products.map((p: any) => (
        <div key={p.id} className="box line" style={{ flexWrap: 'wrap' }}>
          <div className="thumb"><Picture src={p.image_url} alt={p.name} /></div>
          <div style={{ flex: 1, minWidth: 160, display: 'grid', gap: 2 }}>
            <b>{p.name}</b>
            <span className="muted small">{inr(p.price)}{p.kind === 'service' ? ' · Service' : p.in_stock ? '' : ' · Out of stock'}</span>
            {p.coins > 0 ? <span className="tag ok" style={{ justifySelf: 'start' }}>You earn {p.coins} coins</span> : <span className="muted small">No coins on this one</span>}
          </div>
          <a className="btn ghost sm" href={share(p)} target="_blank" rel="noreferrer noopener">Share</a>
        </div>
      ))}
    </div>
  );
}

/** Sub Retailer: the Main Retailer they sit under, their coins there, and the Main Retailer's products to recommend. */
function MainRetailer() {
  const q = useGet<any>('/store/main-retailer');
  const [tab, setTab] = useState('coins');
  const [flash, say] = useFlash();
  if (q.error) return <div className="page narrow"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page narrow"><Loading /></div>;
  const d = q.data;
  const current = d.wallets.find((w: any) => w.current);
  if (!d.wallets.length) return <div className="page narrow"><Empty text="Your shop is not under a Main Retailer." /></div>;
  return (
    <div className="page narrow">
      {flash}
      {current && (
        <div className="box" style={{ display: 'grid', gap: 6 }}>
          <span className="muted small">Your Main Retailer</span>
          <h1 style={{ margin: 0 }}>{current.store.name}</h1>
          {!!current.store.address && <span className="muted small">{current.store.address}</span>}
          <div className="acts">{d.plan.via === 'main_retailer' && <span className="tag ok">Your shop runs free on their plan</span>}{!d.plan.active && <span className="tag bad">Their plan is not active</span>}</div>
          {!!current.store.phone && <div className="acts"><a className="btn ghost sm" href={`tel:${current.store.phone}`}>Call</a><a className="btn ghost sm" href={`https://wa.me/91${current.store.phone}`} target="_blank" rel="noreferrer noopener">WhatsApp</a></div>}
        </div>
      )}
      {current && <div className="chips">{([['coins', 'My coins'], ['products', 'Their products']] as const).map(([v, l]) => <button key={v} className={`chip ${tab === v ? 'on' : ''}`} onClick={() => setTab(v)}>{l}</button>)}</div>}
      {tab === 'products' && current ? <TheirProducts store={current.store} /> : d.wallets.map((w: any) => <Wallet key={w.store.id} w={w} reload={q.reload} say={say} />)}
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><MainRetailer /></Shell>; }
