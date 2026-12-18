'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/api';
import { parseCsv } from '@/lib/csv';
import { exclusive } from '@/lib/pricing';
import { Shell, useFlash } from '@/components/Shell';

const COLUMNS = ['sku', 'name', 'category', 'brand', 'description', 'mrp', 'price', 'cost', 'stock', 'unit', 'hsn', 'gst', 'barcode', 'weight_g', 'min_order_qty', 'low_stock_threshold', 'status', 'image_url', 'other_image_urls'];
const CHUNK = 500, CHUNK_WITH_PHOTOS = 20, MAX_ROWS = 5000;   // photos are downloaded while importing, so those files go in smaller parts
const ALIAS: Record<string, string> = {
  product_sku: 'sku', product_name: 'name', selling_price: 'price', retail_price: 'price', rate: 'price', purchase_price: 'cost', stock_quantity: 'stock', quantity: 'stock', qty: 'stock',
  main_image_url: 'image_url', photo_link: 'image_url', photo_url: 'image_url', image: 'image_url', image_link: 'image_url', photo: 'image_url', other_images: 'other_image_urls', other_photo_links: 'other_image_urls', other_image_url: 'other_image_urls',
  hsn_code: 'hsn', gst_rate: 'gst', 'gst_%': 'gst', weight: 'weight_g', product_status: 'status', moq: 'min_order_qty', minimum_order_quantity: 'min_order_qty',
};

/** Rename headings, drop "%" and thousands commas from numbers, turn the status column into the server's "active" flag, and (optionally) take a rate with GST back to the price before GST. */
function normalise(raw: Record<string, string>, includesGst: boolean) {
  const r: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) r[ALIAS[k] ?? k] = v;
  if (r.gst) r.gst = r.gst.replace('%', '').trim();
  for (const k of ['price', 'mrp', 'cost', 'stock']) if (r[k]) r[k] = r[k].replace(/[₹,\s]/g, '');
  if (r.status) { r.active = r.status; delete r.status; }
  if (includesGst && r.price && r.gst && Number(r.gst) > 0 && Number.isFinite(Number(r.price))) r.price = exclusive(r.price, Math.round(Number(r.gst) * 100)).toFixed(2);
  return r;
}

const download = (name: string, text: string) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
};

export default function Import() {
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [file, setFile] = useState('');
  const [upsert, setUpsert] = useState(true);
  const [allOrNothing, setAllOrNothing] = useState(false);
  const [includesGst, setIncludesGst] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const [result, setResult] = useState<{ created: number; updated: number; photos: number; errors: { row: number; message: string }[] } | null>(null);
  const [flashNode, flash] = useFlash();

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]; if (!f) return;
    const parsed = parseCsv((await f.text()).replace(/^﻿/, ''));
    if (!parsed.length) { flash('No data rows found in that file.', true); return; }
    if (parsed.length > MAX_ROWS) { flash(`Import at most ${MAX_ROWS} rows at a time.`, true); return; }
    setRows(parsed); setFile(f.name); setResult(null);
  }
  const template = () => download('aayme-products-template.csv',
    `${COLUMNS.join(',')}\nRICE5,Basmati Rice 5kg,Grocery,India Gate,Long grain rice,450.00,420.00,380.00,100,pack,1006,5,,5000,1,10,Active,https://example.com/rice-front.jpg,https://example.com/rice-back.jpg|https://example.com/rice-side.jpg\nAY002,USB Cable,Accessories,,,299.00,149.00,,250,pcs,8544,18,,,1,10,Active,https://example.com/usb-cable.jpg,\n`);

  async function run() {
    setBusy(true); setResult(null);
    const all = rows.map((r) => normalise(r, includesGst));
    const size = all.some((r) => r.image_url || r.other_image_urls) ? CHUNK_WITH_PHOTOS : CHUNK;
    const total = { created: 0, updated: 0, photos: 0, errors: [] as { row: number; message: string }[] };
    for (let i = 0; i < all.length; i += size) {
      setProgress(`${Math.min(i + size, all.length)} / ${all.length}`);
      try {
        const r = await api('/catalog/import/rows', { body: { rows: all.slice(i, i + size), upsert, all_or_nothing: allOrNothing } });
        total.created += r.created; total.updated += r.updated; total.photos += r.photos ?? 0; total.errors.push(...(r.errors ?? []).map((x: any) => ({ ...x, row: x.row + i })));
      } catch (e: any) {
        total.errors.push({ row: i + 1, message: `Rows ${i + 1} to ${Math.min(i + size, all.length)} were not saved: ${e.message}` });
        if (allOrNothing) break;
      }
    }
    setResult(total); setBusy(false); setProgress('');
  }
  function errorReport() {
    const q = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
    const line = (e: { row: number; message: string }) => { const r = rows[e.row - 1] ?? {}; return [e.row, q(r.sku ?? r.product_sku ?? ''), q(r.name ?? r.product_name ?? ''), q(e.message)].join(','); };
    download('aayme-import-errors.csv', `row,sku,name,error\n${result!.errors.map(line).join('\n')}\n`);
  }

  return (
    <Shell roles={['distributor']}>
      <p style={{ margin: '16px 0 0' }}><Link href="/dist/catalog" className="muted">← Products</Link></p>
      <h2 style={{ margin: '8px 0 12px' }}>Bulk upload products</h2>
      {flashNode}
      <div className="box" style={{ display: 'grid', gap: 10, marginBottom: 12 }}>
        <b>1. Get the template</b>
        <div className="muted small">Columns: {COLUMNS.join(', ')}. Only name and price are required. Photo links go in image_url (the main photo) and other_image_urls (more photos, separated by |): https links to JPEG, PNG or WebP pictures. Headings like Product SKU, Product Name, Selling Price, Stock Quantity, HSN Code and GST Rate also work. Save an Excel sheet as CSV before uploading.</div>
        <div><button className="btn ghost sm" onClick={template}>Download template (CSV)</button></div>
      </div>
      <div className="box" style={{ display: 'grid', gap: 10, marginBottom: 12 }}>
        <b>2. Choose your CSV</b>
        <input type="file" accept=".csv,text/csv" onChange={pick} />
        {file && <div className="muted small">{file} · {rows.length} rows</div>}
        <label style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={includesGst} onChange={(e) => setIncludesGst(e.target.checked)} /> Prices include GST (the price before GST is worked out from your rate)</label>
        <label style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={upsert} onChange={(e) => setUpsert(e.target.checked)} /> Update products with the same SKU</label>
        <label style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={allOrNothing} onChange={(e) => setAllOrNothing(e.target.checked)} /> All or nothing: save nothing if any row has an error</label>
      </div>
      <button className="btn" disabled={!rows.length || busy} onClick={run}>{busy ? `Importing ${progress}` : `Import ${rows.length || ''} rows`}</button>
      {result && (
        <div className="box" style={{ display: 'grid', gap: 8, marginTop: 16 }}>
          <b>Result</b>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><span className="tag ok">created: {result.created}</span><span className="tag ok">updated: {result.updated}</span><span className="tag ok">photos: {result.photos}</span><span className={`tag ${result.errors.length ? 'bad' : ''}`}>errors: {result.errors.length}</span></div>
          {result.errors.slice(0, 50).map((e, n) => <div key={n} className="err small">Row {e.row}: {e.message}</div>)}
          {result.errors.length > 0 && <div><button className="btn ghost sm" onClick={errorReport}>Download error report (CSV)</button></div>}
        </div>
      )}
    </Shell>
  );
}
