'use client';
import { useEffect, useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { FieldRecordList } from '@/components/FieldRecords';
import { Qr } from '@/components/Qr';
import { Failed, Loading } from '@/components/market';
import { api } from '@/lib/api';
import { askPlace, useGet } from '@/lib/hooks';

/** Pin your shop on the map once (standing in the shop), and show a short-lived code for visiting staff, and see what they recorded here. */
function ShopField() {
  const loc = useGet<any>('/field/shop-location');
  const [code, setCode] = useState<{ code: string; expires_in: number } | null>(null);
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const load = () => api<any>('/field/visit-code').then((c) => { setCode(c); setLeft(c.expires_in); }).catch((e) => say(`Code not available: ${e.message}`, true));
  useEffect(() => { load(); }, []);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setInterval(() => setLeft((s) => (s > 0 ? s - 1 : 0)), 1000); return () => clearInterval(t); }, []);
  useEffect(() => { if (code && left === 0) load(); }, [left]);  // eslint-disable-line react-hooks/exhaustive-deps

  async function pin() {
    setBusy(true);
    try {
      const p = await askPlace();
      if (!p) { say('Allow location in your browser to mark your shop. Do this on a phone while you are standing inside the shop.', true); return; }
      await api('/field/shop-location', { method: 'PUT', body: p }); say('Shop location saved'); loc.reload();
    } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  if (loc.error) return <div className="page narrow"><Failed error={loc.error} retry={loc.reload} /></div>;
  if (!loc.data) return <div className="page narrow"><Loading /></div>;
  return (
    <div className="page narrow">
      {flash}
      <h1>Shop location &amp; visit QR</h1>
      <div className="box" style={{ display: 'grid', gap: 8 }}>
        <h2 style={{ margin: 0 }}>Shop location</h2>
        {loc.data.locked ? (<>
          <span className="tag ok" style={{ justifySelf: 'start' }}>Saved</span>
          <span className="muted small">{loc.data.lat.toFixed(5)}, {loc.data.lng.toFixed(5)}</span>
          <a className="btn ghost sm" style={{ justifySelf: 'start' }} href={`https://www.google.com/maps/search/?api=1&query=${loc.data.lat},${loc.data.lng}`} target="_blank" rel="noreferrer noopener">Open in Maps</a>
          <span className="muted small">It cannot be changed by you. If it is wrong, ask your distributor to reset it.</span>
        </>) : (<>
          <span className="muted small">Stand inside your shop, then save. This can be done once. A phone gives a much more exact place than a computer.</span>
          <button className="btn" style={{ justifySelf: 'start' }} disabled={busy} onClick={pin}>Save my shop location</button>
        </>)}
      </div>
      <div className="box" style={{ display: 'grid', gap: 8, justifyItems: 'center' }}>
        <h2 style={{ margin: 0 }}>Visit QR</h2>
        <span className="muted small" style={{ textAlign: 'center' }}>Show this to the distributor’s staff when they visit. It changes every few minutes.</span>
        {code ? (<><Qr text={code.code} size={220} label="Visit QR code" /><code style={{ fontSize: 12, overflowWrap: 'anywhere', textAlign: 'center' }}>{code.code}</code><button className="btn ghost sm" onClick={() => navigator.clipboard.writeText(code.code).then(() => say('Code copied. Send it to the visiting staff.'))}>Copy code</button><span className="muted small">Staff using the website paste this code. Refreshes in {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span></>) : <Loading />}
      </div>
      <FieldRecordList />
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><ShopField /></Shell>; }
