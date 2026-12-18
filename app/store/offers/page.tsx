'use client';
import { useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api, mediaUrl } from '@/lib/api';
import { useGet } from '@/lib/hooks';
import { BANNER_RATIO, shrink } from '@/lib/image';

const HINT = 'A wide banner (16:5), for example 1600 x 500. Other shapes are cropped from the middle.';

function Offers() {
  const q = useGet<any>('/store/offers');
  const [f, setF] = useState({ title: '', description: '', starts_on: '', ends_on: '' });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const upload = async (id: number, picture: File) => api(`/store/offers/${id}/image`, { file: await shrink(picture, BANNER_RATIO) });
  const run = async (work: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try { await work(); if (done) say(done); } catch (e: any) { say(e.message, true); } finally { setBusy(false); q.reload(); }
  };
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const form = e.target as HTMLFormElement;
    await run(async () => {
      const o = await api<any>('/store/offers', { body: { title: f.title.trim(), ...(f.description.trim() ? { description: f.description.trim() } : {}), ...(f.starts_on ? { starts_on: f.starts_on } : {}), ...(f.ends_on ? { ends_on: f.ends_on } : {}) } });
      setF({ title: '', description: '', starts_on: '', ends_on: '' }); setFile(null); form.reset();
      if (file) await upload(o.id, file);
    }, 'Offer added');
  }
  return (
    <div className="page narrow">
      <h1>Offers</h1>
      <div className="muted">Offers are shown as banners to your customers, and reach the phones of those who use the app.</div>
      {flash}
      <form className="box" style={{ display: 'grid', gap: 12 }} onSubmit={add}>
        <b>New offer</b>
        <div><label className="f" htmlFor="t">Title</label><input id="t" className="input" required minLength={2} maxLength={120} placeholder="e.g. 10% off on all snacks" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></div>
        <div><label className="f" htmlFor="d">Details (optional)</label><input id="d" className="input" maxLength={300} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
        <div className="two">
          <div><label className="f" htmlFor="s">Starts</label><input id="s" type="date" className="input" value={f.starts_on} onChange={(e) => setF({ ...f, starts_on: e.target.value })} /></div>
          <div><label className="f" htmlFor="e">Ends</label><input id="e" type="date" className="input" min={f.starts_on || undefined} value={f.ends_on} onChange={(e) => setF({ ...f, ends_on: e.target.value })} /></div>
        </div>
        <div><label className="f" htmlFor="b">Banner picture (optional)</label><input id="b" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /><div className="muted small">{HINT}</div></div>
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Add offer'}</button>
      </form>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.offers.length ? <Empty text="No offers yet." /> :
        q.data.offers.map((o: any) => (
          <div key={o.id} className="box" style={{ display: 'grid', gap: 8 }}>
            <div className="row-between"><b>{o.title}</b><span className={`tag ${o.is_active ? 'ok' : 'bad'}`}>{o.is_active ? 'Showing' : 'Hidden'}</span></div>
            {o.description && <div className="muted">{o.description}</div>}
            {o.image_url && <img className="wide" src={mediaUrl(o.image_url)!} alt={o.title} />}
            <label className="small">{o.image_url ? 'Change banner' : 'Add banner picture'} <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ''; if (x) run(() => upload(o.id, x), 'Banner saved'); }} /></label>
            <div className="acts">
              <button className="btn ghost sm" disabled={busy} onClick={() => run(() => api(`/store/offers/${o.id}`, { method: 'PUT', body: { is_active: !o.is_active } }))}>{o.is_active ? 'Hide' : 'Show'}</button>
              <button className="btn danger sm" disabled={busy} onClick={() => { if (window.confirm(`Remove "${o.title}"?`)) run(() => api(`/store/offers/${o.id}`, { method: 'DELETE' }), 'Offer removed'); }}>Remove</button>
            </div>
          </div>
        ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Offers /></Shell>; }
