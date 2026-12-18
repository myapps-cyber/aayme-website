'use client';
import { useEffect, useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api, inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const TABS: [string, string][] = [['code', 'Take a code'], ['rules', 'Coin settings'], ['activity', 'Activity']];
const STATUS: Record<string, [string, string]> = { pending: ['On hold', 'warn'], available: ['Ready', 'ok'], expired: ['Expired', ''], reversed: ['Reversed', 'bad'] };
const day = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** A Sub Retailer shows a 6-digit code at the counter: look it up, then take the coins off the bill. */
function TakeCode({ say }: { say: (m: string, bad?: boolean) => void }) {
  const [code, setCode] = useState('');
  const [found, setFound] = useState<any>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  async function look() { setBusy(true); setFound(null); try { setFound(await api(`/store/coins/redeem/${code}`)); } catch (e: any) { say(e.message, true); } finally { setBusy(false); } }
  async function take() {
    setBusy(true);
    try { const r = await api<any>('/store/coins/redeem', { body: { code, ...(note.trim() ? { note: note.trim() } : {}) } }); say(`Done: ${r.coins} coins (${inr(r.value)}) used by ${r.holder_shop}.`); setFound(null); setCode(''); setNote(''); } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <span className="muted small">Your Sub Retailer makes a code in their app when they buy from you. Enter it here, then take the amount off their bill.</span>
      <div><label className="f" htmlFor="cc">6-digit coin code</label><input id="cc" className="input" inputMode="numeric" maxLength={6} value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '')); setFound(null); }} /></div>
      <button className="btn" style={{ justifySelf: 'start' }} disabled={busy || code.length !== 6} onClick={look}>Check code</button>
      {found && (
        <div className="box" style={{ display: 'grid', gap: 8, borderColor: 'var(--green)' }}>
          <span className="muted">{found.holder_shop}</span>
          <b style={{ fontSize: 28 }}>{inr(found.value)}</b>
          <span>{found.coins} coins. Take this amount off their bill.</span>
          <div><label className="f" htmlFor="cn">Bill number or note (optional)</label><input id="cn" className="input" value={note} onChange={(e) => setNote(e.target.value)} /></div>
          <button className="btn gold" disabled={busy} onClick={take}>Take {inr(found.value)} off the bill</button>
        </div>
      )}
    </div>
  );
}

function Rules({ say }: { say: (m: string, bad?: boolean) => void }) {
  const q = useGet<any>('/store/coins/rules');
  const [on, setOn] = useState(false);
  const [f, setF] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { const r = q.data?.rules; if (!r) return; setOn(r.enabled); setF({ coins_per_100: String(r.coins_per_100), coin_value: String(r.coin_value), hold_days: String(r.hold_days), expiry_days: r.expiry_days == null ? '' : String(r.expiry_days), min_redeem_coins: String(r.min_redeem_coins) }); }, [q.data]);
  if (q.error) return <Failed error={q.error} retry={q.reload} />;
  if (!q.data) return <Loading />;
  const per100 = Number(f.coins_per_100 || 0); const value = Number(f.coin_value || 0);
  const example = Math.floor(1000 * per100 / 100);
  const num = (k: string, label: string, w = 170) => <div key={k} style={{ width: w }}><label className="f" htmlFor={`k${k}`}>{label}</label><input id={`k${k}`} className="input" inputMode="decimal" value={f[k] ?? ''} onChange={(e) => setF((s) => ({ ...s, [k]: e.target.value.replace(/[^\d.]/g, '') }))} /></div>;
  async function save() {
    setBusy(true);
    try { await api('/store/coins/rules', { method: 'PUT', body: { enabled: on, coins_per_100: Number(f.coins_per_100), coin_value: f.coin_value, hold_days: Number(f.hold_days || 0), expiry_days: f.expiry_days?.trim() ? Number(f.expiry_days) : null, min_redeem_coins: Number(f.min_redeem_coins || 1) } }); say('Coin settings saved'); q.reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <label className="check"><input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} /><span><b>Give coins to my Sub Retailers</b><br /><span className="muted small">When their customers buy from your shop online, they earn coins they can spend only at your shop.</span></span></label>
      <div className="acts">{num('coins_per_100', 'Coins per ₹100 of sale')}{num('coin_value', 'Value of 1 coin (₹)')}</div>
      {per100 > 0 && value > 0 && <div className="box muted small">Example: a ₹1,000 sale gives {example} coins, worth {inr(example * value)} at your shop.</div>}
      <div className="acts">{num('hold_days', 'Hold days (returns window)')}{num('expiry_days', 'Expire after days (blank = never)', 210)}</div>
      {num('min_redeem_coins', 'Least coins spent at a time')}
      <span className="muted small">Coins are only given after the order is delivered and paid, and go back if you refund it. To stop a product from giving coins, open it in Products and switch off “Gives coins”.</span>
      <button className="btn" style={{ justifySelf: 'start' }} disabled={busy} onClick={save}>Save coin settings</button>
    </div>
  );
}

function Activity() {
  const q = useGet<any>('/store/coins/activity');
  if (q.error) return <Failed error={q.error} retry={q.reload} />;
  if (!q.data) return <Loading />;
  const t = q.data.totals;
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div className="stats">
        <div className="box"><b>{t.given}</b><span className="muted small">Coins given · {t.pending} on hold</span></div>
        <div className="box"><b>{t.redeemed}</b><span className="muted small">Used at your counter · {inr(t.redeemed_value)}</span></div>
      </div>
      <h2 style={{ margin: 0 }}>Coins given</h2>
      {!q.data.earned.length ? <Empty text="No coins given yet." /> : q.data.earned.map((e: any) => (
        <div key={`e${e.id}`} className="box row-between"><span><b>{e.holder_shop}</b><br /><span className="muted small">Order #{e.order_id} · {inr(e.base)} · {day(e.created_at)}</span></span><span style={{ textAlign: 'right' }}><b>+{e.coins}</b><br /><span className={`tag ${STATUS[e.status]?.[1] ?? ''}`}>{STATUS[e.status]?.[0] ?? e.status}</span></span></div>
      ))}
      <h2 style={{ margin: 0 }}>Used at your counter</h2>
      {!q.data.redeemed.length ? <Empty text="No coins used yet." /> : q.data.redeemed.map((r: any) => (
        <div key={`r${r.id}`} className="box row-between"><span><b>{r.holder_shop}</b><br /><span className="muted small">{day(r.redeemed_at)}{r.note ? ` · ${r.note}` : ''}</span></span><span style={{ textAlign: 'right' }}><b>−{r.coins}</b><br /><span className="muted small">{inr(r.value)}</span></span></div>
      ))}
    </div>
  );
}

/** Main Retailer: coin codes at the counter, coin settings, and what was given and used. */
function Coins() {
  const [tab, setTab] = useState('code');
  const [flash, say] = useFlash();
  return (
    <div className="page narrow">
      {flash}
      <h1>Coins &amp; codes</h1>
      <div className="chips">{TABS.map(([v, l]) => <button key={v} className={`chip ${tab === v ? 'on' : ''}`} onClick={() => setTab(v)}>{l}</button>)}</div>
      {tab === 'code' ? <TakeCode say={say} /> : tab === 'rules' ? <Rules say={say} /> : <Activity />}
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Coins /></Shell>; }
