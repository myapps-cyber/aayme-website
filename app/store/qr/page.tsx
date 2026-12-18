'use client';
import { Shell, useFlash } from '@/components/Shell';
import { Qr } from '@/components/Qr';
import { Failed, Loading } from '@/components/market';
import { useGet } from '@/lib/hooks';

/** The store's QR code. A new customer who scans it goes to the Play Store; after installing and signing up they are added to this store and it is pinned on their home page. Someone who already has the app opens the store straight away. */
function StoreQr() {
  const q = useGet<any>('/store/me');
  const [flash, say] = useFlash();
  if (q.error) return <div className="page narrow"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page narrow"><Loading /></div>;
  const s = q.data.store;
  const link = `${window.location.origin}/register?store=${q.data.store_code}`;
  return (
    <div className="page narrow">
      {flash}
      <div className="box bill" style={{ display: 'grid', gap: 12, justifyItems: 'center', textAlign: 'center' }}>
        <h1 style={{ margin: 0 }}>{s.name}</h1>
        <Qr text={q.data.qr_text} size={260} label={`Store QR code for ${s.name}`} />
        <b style={{ fontSize: 22, letterSpacing: 2 }}>{q.data.store_code}</b>
        <span className="muted">Scan with the AAYME app to shop here</span>
      </div>
      <div className="box noprint" style={{ display: 'grid', gap: 8 }}>
        <span className="muted small">Show this at your counter, print it on your bills and boards. New customers: scan it, install AAYME, sign up, and your store opens first for them. Existing customers: scan it inside the app to open your store. On the website they can also use this link:</span>
        <code style={{ overflowWrap: 'anywhere' }}>{link}</code>
      </div>
      <div className="acts noprint">
        <button className="btn" onClick={() => window.print()}>Print</button>
        <a className="btn ghost" href={`https://wa.me/?text=${encodeURIComponent(`Shop at ${s.name} on AAYME: ${link}`)}`} target="_blank" rel="noreferrer noopener">Share on WhatsApp</a>
        <button className="btn ghost" onClick={() => navigator.clipboard.writeText(link).then(() => say('Link copied'))}>Copy link</button>
      </div>
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><StoreQr /></Shell>; }
