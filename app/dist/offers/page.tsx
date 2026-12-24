'use client';
import { useEffect, useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading, when } from '@/components/market';
import { api } from '@/lib/api';
import { useGet } from '@/lib/hooks';

type Audience = 'all' | 'pincodes' | 'retailers' | 'employee';
const AUD: [Audience, string][] = [['all', 'All my retailers'], ['pincodes', 'Pincodes'], ['retailers', 'Choose retailers'], ['employee', 'One employee’s retailers']];

/** Send a notice, scheme or offer as a notification: to all retailers, chosen pincodes, hand-picked retailers, or one employee's retailers. */
function Offers() {
  const [aud, setAud] = useState<Audience>('all');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [until, setUntil] = useState('');
  const [pins, setPins] = useState('');
  const [ids, setIds] = useState<number[]>([]);
  const [emp, setEmp] = useState<number | null>(null);
  const [reach, setReach] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const retailers = useGet<any>(aud === 'retailers' ? '/distributor/retailers' : null);
  const team = useGet<any>(aud === 'employee' ? '/distributor/employees' : null);
  const history = useGet<any>('/announcements');
  const pinList = pins.split(/[,\s]+/).filter((p) => /^\d{6}$/.test(p));

  // "this will reach N retailers", so a wrong selection is obvious before sending
  useEffect(() => {
    const query: Record<string, string> = { audience: aud };
    if (aud === 'pincodes') query.pincodes = pinList.join(',');
    if (aud === 'retailers') query.retailer_ids = ids.join(',');
    if (aud === 'employee' && emp) query.employee_id = String(emp);
    api('/announcements/audience', { query }).then((r) => setReach(r.recipients)).catch(() => setReach(null));
  }, [aud, pins, ids, emp]);  // eslint-disable-line react-hooks/exhaustive-deps

  async function send() {
    setBusy(true);
    try {
      await api('/announcements', { body: { title: title.trim(), body: body.trim(), audience: aud, ...(aud === 'pincodes' ? { pincodes: pinList } : {}), ...(aud === 'retailers' ? { retailer_ids: ids } : {}), ...(aud === 'employee' && emp ? { employee_id: emp } : {}), ...(until ? { valid_until: until } : {}) } });
      setTitle(''); setBody(''); setUntil(''); say('Your offer was sent.'); history.reload();
    } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  async function remove(id: number) {
    if (!window.confirm('Delete this offer? Retailers will no longer see it.')) return;
    try { await api(`/announcements/${id}`, { method: 'DELETE' }); history.reload(); } catch (e: any) { say(e.message, true); }
  }
  const ready = title.trim().length >= 2 && body.trim().length >= 2 && (aud === 'all' || (aud === 'pincodes' && pinList.length > 0) || (aud === 'retailers' && ids.length > 0) || (aud === 'employee' && !!emp));

  return (
    <div className="page narrow">
      {flash}
      <h1>Notices &amp; offers</h1>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <div><label className="f" htmlFor="ot">Title</label><input id="ot" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} /></div>
        <div><label className="f" htmlFor="ob">Message</label><textarea id="ob" className="input" rows={4} value={body} onChange={(e) => setBody(e.target.value)} /></div>
        <div><label className="f" htmlFor="ou">Valid until (optional)</label><input id="ou" className="input" type="date" value={until} onChange={(e) => setUntil(e.target.value)} /></div>
        <div><span className="f">Send to</span><div className="chips">{AUD.map(([v, l]) => <button key={v} className={`chip ${aud === v ? 'on' : ''}`} onClick={() => setAud(v)}>{l}</button>)}</div></div>
        {aud === 'pincodes' && <div><label className="f" htmlFor="op">Pincodes (comma separated)</label><input id="op" className="input" value={pins} onChange={(e) => setPins(e.target.value)} placeholder="e.g. 400001, 400002" /></div>}
        {aud === 'retailers' && <div className="chips">{(retailers.data?.retailers ?? []).map((r: any) => <button key={r.id} className={`chip ${ids.includes(r.id) ? 'on' : ''}`} onClick={() => setIds(ids.includes(r.id) ? ids.filter((x) => x !== r.id) : [...ids, r.id])}>{r.shop_name}</button>)}</div>}
        {aud === 'employee' && <div className="chips">{(team.data?.employees ?? []).map((e: any) => <button key={e.id} className={`chip ${emp === e.id ? 'on' : ''}`} onClick={() => setEmp(e.id)}>{e.name}</button>)}</div>}
        {reach !== null && <div className="muted small">This will reach {reach} retailer{reach === 1 ? '' : 's'}.</div>}
        <button className="btn" disabled={busy || !ready} onClick={send}>{busy ? 'Sending…' : 'Send offer'}</button>
      </div>
      <h2>Sent recently</h2>
      {history.error ? <Failed error={history.error} retry={history.reload} /> : !history.data ? <Loading /> : !history.data.announcements.length ? <Empty text="Nothing sent yet." /> : history.data.announcements.map((a: any) => (
        <div key={a.id} className="box" style={{ display: 'grid', gap: 4 }}>
          <span className="row-between"><b>{a.title}</b><button className="btn ghost sm" onClick={() => remove(a.id)}>Delete</button></span>
          <span className="muted small">{a.body}</span>
          <span className="muted small">{a.audience} · {a.recipients} recipients · {when(a.created_at)}{a.valid_until ? ` · until ${String(a.valid_until).slice(0, 10)}` : ''}</span>
        </div>
      ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['distributor']}><Offers /></Shell>; }
