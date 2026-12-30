'use client';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Storefront } from '@/components/Storefront';
import { DocLightbox, docLabel, Empty, Failed, Loading, PhotoSlider } from '@/components/market';
import { browsePath, mediaUrl } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** About a store: its own write-up, where it is and when it opens, and the pictures of its papers (GST certificate, licence...) it chose to show. */
function About({ id }: { id: string }) {
  const q = useGet<any>(`${browsePath()}/stores/${id}/about`);
  const [view, setView] = useState<any>(null);
  if (q.error) return <div className="page"><Failed error={q.error} retry={q.reload} /></div>;
  if (!q.data) return <div className="page"><Loading /></div>;
  const s = q.data.store; const docs: any[] = q.data.documents ?? [];
  const since = s.since ? new Date(s.since).getFullYear() : null;
  return (
    <div className="page narrow">
      <PhotoSlider photos={s.photos ?? []} alt={s.name} />
      <div className="box" style={{ display: 'grid', gap: 8 }}>
        <h1>{s.name}</h1>
        <div className="acts">
          <span className={`tag ${s.open_now ? 'ok' : 'bad'}`}>{s.open_now ? 'Open now' : 'Closed'}</span>
          {s.opens_at && s.closes_at && <span className="tag">{s.opens_at} – {s.closes_at}</span>}
          {since && <span className="tag">On AAYME since {since}</span>}
        </div>
        <Link className="btn sm" href={`/market/store?id=${s.id}`} style={{ justifySelf: 'start' }}>Visit store</Link>
      </div>
      <div className="box" style={{ display: 'grid', gap: 8 }}>
        <h2>About us</h2>
        {s.about_text || s.description ? <div style={{ whiteSpace: 'pre-wrap' }}>{s.about_text || s.description}</div> : <div className="muted">This store has not added its story yet.</div>}
        {s.about_text && s.description && <div className="muted">{s.description}</div>}
      </div>
      <div className="box" style={{ display: 'grid', gap: 6 }}>
        <h2>Find us</h2>
        {s.address && <div>📍 {s.address}{s.pincode ? `, ${s.pincode}` : ''}</div>}
        {s.phone && <div>📞 <a href={`tel:${s.phone}`}>{s.phone}</a></div>}
        {!s.address && !s.phone && <div className="muted">No address added.</div>}
      </div>
      <div className="box" style={{ display: 'grid', gap: 8 }}>
        <h2>Licences and papers</h2>
        {docs.length ? (
          <>
            <div className="muted small">Click a picture to see it full size.</div>
            <div className="docs">
              {docs.map((d) => (
                <button type="button" key={d.id} className="doc" onClick={() => setView(d)} aria-label={`View ${docLabel(d)}`}>
                  <img src={mediaUrl(d.url)!} alt={docLabel(d)} loading="lazy" />
                  <b>{docLabel(d)}</b>
                  {d.number && <span className="muted small">{d.number}</span>}
                </button>
              ))}
            </div>
          </>
        ) : <div className="muted">This store has not added its GST or licence pictures yet.</div>}
      </div>
      <DocLightbox doc={view} onClose={() => setView(null)} />
    </div>
  );
}
function FromUrl() { const id = useSearchParams().get('id') ?? ''; return /^\d+$/.test(id) ? <About key={id} id={id} /> : <div className="page"><Empty text="Store not found." /></div>; }
export default function Page() { return <Storefront><Suspense><FromUrl /></Suspense></Storefront>; }
