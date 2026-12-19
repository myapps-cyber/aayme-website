'use client';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Shell, useFlash } from '@/components/Shell';
import { Empty } from '@/components/market';
import { api } from '@/lib/api';
import { shrink } from '@/lib/image';

const KINDS: [string, string][] = [['branding', 'Branding (poster, flex, board)'], ['expiry_pickup', 'Expired goods taken back'], ['return_pickup', 'Returned goods taken back']];

/** Record what was done at a shop, with a photo. The distributor and the retailer see the same record. */
function Log({ rid, name }: { rid: number; name: string }) {
  const router = useRouter();
  const [kind, setKind] = useState('branding');
  const [f, setF] = useState<Record<string, string>>({});
  const [photo, setPhoto] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const needsProduct = kind !== 'branding';
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  async function save() {
    setBusy(true);
    try {
      const body: Record<string, unknown> = { retailer_id: rid, kind, ...(f.title?.trim() ? { title: f.title.trim() } : {}), ...(f.note?.trim() ? { note: f.note.trim() } : {}) };
      if (needsProduct) { body.product_name = f.product_name?.trim(); body.qty = Number(f.qty); }
      const r = await api<{ id: number }>('/field/logs', { body });
      if (photo) { try { await api(`/field/logs/${r.id}/photo`, { file: await shrink(photo) }); } catch (e: any) { say(`Saved, but the photo could not be uploaded: ${e.message}`, true); await new Promise((x) => setTimeout(x, 1800)); } }
      router.replace('/dist/field/records');
    } catch (e: any) { say(e.message, true); setBusy(false); }
  }
  return (
    <div className="page narrow">
      {flash}
      <h1>{name}</h1>
      <div className="box" style={{ display: 'grid', gap: 12 }}>
        <div className="chips">{KINDS.map(([v, l]) => <button key={v} className={`chip ${kind === v ? 'on' : ''}`} onClick={() => setKind(v)}>{l}</button>)}</div>
        <div><label className="f" htmlFor="lt">{kind === 'branding' ? 'What was put up? (e.g. Flex board 4x2)' : 'Reason (e.g. expired, damaged)'}</label><input id="lt" className="input" value={f.title ?? ''} onChange={set('title')} /></div>
        {needsProduct && <div className="acts"><div style={{ flex: 1, minWidth: 180 }}><label className="f" htmlFor="lp">Product</label><input id="lp" className="input" value={f.product_name ?? ''} onChange={set('product_name')} /></div><div style={{ width: 110 }}><label className="f" htmlFor="lq">Quantity</label><input id="lq" className="input" inputMode="numeric" value={f.qty ?? ''} onChange={(e) => setF((s) => ({ ...s, qty: e.target.value.replace(/\D/g, '') }))} /></div></div>}
        <div><label className="f" htmlFor="ln">Note (optional)</label><textarea id="ln" className="input" rows={3} value={f.note ?? ''} onChange={set('note')} /></div>
        <div>
          <label className="f" htmlFor="lph">Photo (optional)</label>
          <input id="lph" type="file" accept="image/*" capture="environment" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
          {photo && <img src={URL.createObjectURL(photo)} alt="Chosen photo" style={{ maxWidth: '100%', maxHeight: 240, borderRadius: 8, marginTop: 8 }} />}
        </div>
        <button className="btn gold" disabled={busy || (needsProduct && (!f.product_name?.trim() || !Number(f.qty)))} onClick={save}>{busy ? 'Saving…' : 'Save record'}</button>
      </div>
    </div>
  );
}
function FromUrl() { const p = useSearchParams(); const id = p.get('retailer_id') ?? ''; return /^\d+$/.test(id) ? <Log key={id} rid={Number(id)} name={p.get('name') ?? `Shop #${id}`} /> : <div className="page narrow"><Empty text="Shop not found." /></div>; }
export default function Page() { return <Shell roles={['employee']}><Suspense><FromUrl /></Suspense></Shell>; }
