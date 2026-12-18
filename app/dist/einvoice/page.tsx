'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const copy = (text: string) => navigator.clipboard.writeText(text);
const json = (v: unknown) => JSON.stringify(v, null, 2);
const download = (name: string, v: unknown) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json(v)], { type: 'application/json' })); a.download = name; a.click(); URL.revokeObjectURL(a.href); };

/** GST compliance for one order: e-invoice readiness (what is missing), IRN, and e-way bill details. */
function EInvoice({ id }: { id: string }) {
  const base = `/compliance/orders/${id}`;
  const q = useGet<any>(`${base}/einvoice`);
  const [irn, setIrn] = useState({ irn: '', ack_no: '', ack_date: '' });
  const [vehicle, setVehicle] = useState('');
  const [km, setKm] = useState('');
  const eway = useGet<any>(`${base}/eway`, { vehicle_no: vehicle || undefined, distance: km || undefined });
  const [ew, setEw] = useState({ no: '', until: '' });
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  async function run(fn: () => Promise<unknown>, ok: string) { setBusy(true); try { await fn(); say(ok); q.reload(); eway.reload(); } catch (e: any) { say(e.message, true); } finally { setBusy(false); } }
  if (q.error) return <div className="page narrow"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page narrow"><Loading /></div>;
  const d = q.data;
  const e = eway.data;
  return (
    <div className="page narrow">
      {flash}
      <div className="box" style={{ display: 'grid', gap: 8 }}>
        <h1 style={{ margin: 0 }}>E-invoice · order #{id}</h1>
        <span className={`tag ${d.irn ? 'ok' : d.ready ? 'warn' : 'bad'}`} style={{ justifySelf: 'start' }}>{d.irn ? 'IRN issued' : d.ready ? 'Ready to submit' : 'Missing details'}</span>
        {d.irn ? <><span className="muted small">IRN</span><code style={{ wordBreak: 'break-all' }}>{d.irn}</code></> : null}
        {d.errors?.map((x: string, i: number) => <span key={i} className="err small">• {x}</span>)}
        {d.warnings?.map((x: string, i: number) => <span key={i} className="muted small">⚠ {x}</span>)}
        {!d.irn && d.ready && (
          <div className="acts">
            {d.can_submit && <button className="btn sm" disabled={busy} onClick={() => run(() => api(`${base}/einvoice/generate`, { body: {} }), 'IRN generated')}>Generate IRN</button>}
            <button className="btn ghost sm" onClick={() => download(`einvoice-${id}.json`, d.payload)}>Download JSON for the portal</button>
            <button className="btn ghost sm" onClick={() => copy(json(d.payload)).then(() => say('JSON copied'))}>Copy JSON</button>
          </div>
        )}
      </div>
      {!d.irn && (
        <div className="box" style={{ display: 'grid', gap: 10 }}>
          <h2 style={{ margin: 0 }}>Record an IRN from the portal</h2>
          <div><label className="f" htmlFor="irn">IRN (64 hex characters)</label><input id="irn" className="input" value={irn.irn} onChange={(x) => setIrn({ ...irn, irn: x.target.value.trim() })} /></div>
          <div className="acts"><div><label className="f" htmlFor="ack">Ack no.</label><input id="ack" className="input" value={irn.ack_no} onChange={(x) => setIrn({ ...irn, ack_no: x.target.value })} /></div><div><label className="f" htmlFor="ad">Ack date</label><input id="ad" className="input" type="date" value={irn.ack_date} onChange={(x) => setIrn({ ...irn, ack_date: x.target.value })} /></div></div>
          <button className="btn sm" style={{ justifySelf: 'start' }} disabled={busy || irn.irn.length !== 64 || !irn.ack_no || !irn.ack_date} onClick={() => run(() => api(`${base}/einvoice/irn`, { body: irn }), 'IRN recorded')}>Save IRN</button>
        </div>
      )}
      <div className="box" style={{ display: 'grid', gap: 10 }}>
        <h2 style={{ margin: 0 }}>E-way bill</h2>
        {e && <span className="muted small">{e.required ? `Required (invoice above ₹${e.threshold})` : 'Not required for this value'}</span>}
        <div className="acts"><div><label className="f" htmlFor="vn">Vehicle no.</label><input id="vn" className="input" value={vehicle} onChange={(x) => setVehicle(x.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} /></div><div style={{ width: 130 }}><label className="f" htmlFor="km">Distance (km)</label><input id="km" className="input" inputMode="numeric" value={km} onChange={(x) => setKm(x.target.value.replace(/\D/g, ''))} /></div></div>
        {e?.errors?.map((x: string, i: number) => <span key={i} className="err small">• {x}</span>)}
        {e?.ready && <div className="acts"><button className="btn ghost sm" onClick={() => download(`eway-${id}.json`, e.payload)}>Download JSON</button><button className="btn ghost sm" onClick={() => copy(json(e.payload)).then(() => say('JSON copied'))}>Copy JSON</button></div>}
        {e?.eway_bill_no ? <span className="muted small">Recorded: {e.eway_bill_no}</span> : (<>
          <div className="acts"><div><label className="f" htmlFor="en">Bill no. (12 digits)</label><input id="en" className="input" inputMode="numeric" maxLength={12} value={ew.no} onChange={(x) => setEw({ ...ew, no: x.target.value.replace(/\D/g, '') })} /></div><div><label className="f" htmlFor="eu">Valid until</label><input id="eu" className="input" type="date" value={ew.until} onChange={(x) => setEw({ ...ew, until: x.target.value })} /></div></div>
          <button className="btn sm" style={{ justifySelf: 'start' }} disabled={busy || ew.no.length !== 12 || !ew.until} onClick={() => run(() => api(`${base}/eway/record`, { body: { eway_bill_no: ew.no, valid_until: ew.until } }), 'E-way bill recorded')}>Record e-way bill</button>
        </>)}
      </div>
    </div>
  );
}
function FromUrl() { const id = useSearchParams().get('order_id') ?? ''; return /^\d+$/.test(id) ? <EInvoice key={id} id={id} /> : <div className="page narrow"><Empty text="Order not found." /></div>; }
export default function Page() { return <Shell roles={['distributor']}><Suspense><FromUrl /></Suspense></Shell>; }
