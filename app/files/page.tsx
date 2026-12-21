'use client';
import { useRef, useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { api, apiBlob, getSession } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const size = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : n >= 1024 ? `${Math.round(n / 1024)} KB` : `${n} B`);
const ICON: Record<string, string> = { pdf: '📕', image: '🖼️', video: '🎞️', audio: '🎵', zip: '🗜️', sheet: '📊', text: '📄', doc: '📝' };
const kindOf = (mime: string) => (mime.startsWith('image/') ? 'image' : mime.startsWith('video/') ? 'video' : mime.startsWith('audio/') ? 'audio' : mime === 'application/pdf' ? 'pdf' : mime === 'application/zip' ? 'zip'
  : /sheet|excel|csv/.test(mime) ? 'sheet' : mime.startsWith('text/') || mime === 'application/json' ? 'text' : 'doc');

/** The file library: upload any document, keep it in folders, download or delete it. Private to the owner (an admin can see everyone's). */
function Files() {
  const admin = getSession()?.role === 'admin';
  const [folder, setFolder] = useState('');
  const [search, setSearch] = useState('');
  const [all, setAll] = useState(false);
  const [target, setTarget] = useState('General');
  const [busy, setBusy] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const [flash, say] = useFlash();
  const folders = useGet<any>('/files/folders', { all: all ? 1 : undefined });
  const list = useGet<any>('/files', { folder: folder || undefined, q: search || undefined, all: all ? 1 : undefined });
  const info = folders.data;
  const reload = () => { folders.reload(); list.reload(); };

  async function upload(files: FileList | File[]) {
    const items = Array.from(files);
    let ok = 0; const bad: string[] = [];
    for (const f of items) {
      if (info && f.size > info.max_file_bytes) { bad.push(`${f.name} is bigger than ${size(info.max_file_bytes)}`); continue; }
      setBusy(`Uploading ${f.name}…`);
      try {
        // sent as plain bytes; JSON files must not be labelled application/json or the server would try to read them as a request
        await api('/files', { file: new Blob([f], { type: 'application/octet-stream' }), query: { name: f.name, folder: target || 'General' } });
        ok++;
      } catch (e: any) { bad.push(`${f.name}: ${e.message}`); }
    }
    setBusy(null);
    if (ok) reload();
    if (bad.length) say(`${ok ? `${ok} uploaded. ` : ''}Not uploaded: ${bad.join('; ')}`, true);
    else if (ok) say(ok === 1 ? 'File uploaded' : `${ok} files uploaded`);
  }
  async function download(f: any, open = false) {
    try {
      const blob = await apiBlob(`/files/${f.id}${open ? '?inline=1' : ''}`);
      const url = URL.createObjectURL(blob);
      if (open) window.open(url, '_blank', 'noopener'); else { const a = document.createElement('a'); a.href = url; a.download = f.name; a.click(); }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e: any) { say(e.message, true); }
  }
  async function remove(f: any) {
    if (!window.confirm(`Delete "${f.name}"? This cannot be undone.`)) return;
    try { await api(`/files/${f.id}`, { method: 'DELETE' }); say('File deleted'); reload(); } catch (e: any) { say(e.message, true); }
  }

  return (
    <div className="page">
      <h1>My files</h1>
      <p className="muted">Keep invoices, price lists, scans and other documents here. Only you{admin ? '' : ' and the AAYME team'} can open them.</p>
      {flash}
      <div
        className="box" onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files.length) upload(e.dataTransfer.files); }}
        style={{ display: 'grid', gap: 10, justifyItems: 'center', padding: 24, borderStyle: 'dashed', borderColor: drag ? 'var(--red)' : undefined, background: drag ? '#fff1f0' : undefined }}>
        <b>Drop files here or choose them</b>
        <span className="muted small">PDF, Word, Excel, PowerPoint, images, CSV, ZIP, video and audio{info ? ` · up to ${size(info.max_file_bytes)} each` : ''}</span>
        <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <input className="input" style={{ width: 200 }} value={target} onChange={(e) => setTarget(e.target.value)} placeholder="Folder" aria-label="Folder to save in" list="folder-names" maxLength={60} />
          <datalist id="folder-names">{(info?.folders ?? []).map((f: any) => <option key={f.name} value={f.name} />)}</datalist>
          <button className="btn" disabled={!!busy} onClick={() => input.current?.click()}>{busy ?? 'Choose files'}</button>
        </span>
        <input ref={input} type="file" multiple hidden onChange={(e) => { if (e.target.files?.length) upload(e.target.files); e.target.value = ''; }} />
      </div>

      {info && <p className="muted small">Using {size(info.used_bytes)} of {size(info.quota_bytes)}</p>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', margin: '12px 0' }}>
        <button className={`chip${folder === '' ? ' on' : ''}`} onClick={() => setFolder('')}>All folders</button>
        {(info?.folders ?? []).map((f: any) => <button key={f.name} className={`chip${folder === f.name ? ' on' : ''}`} onClick={() => setFolder(f.name)}>{f.name} ({f.files})</button>)}
        <input className="input" style={{ maxWidth: 220, marginLeft: 'auto' }} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name" aria-label="Search files" />
        {admin && <label className="small" style={{ display: 'flex', gap: 6, alignItems: 'center' }}><input type="checkbox" checked={all} onChange={(e) => { setAll(e.target.checked); setFolder(''); }} />Everyone's files</label>}
      </div>

      {list.error ? <Failed error={list.error} retry={list.reload} /> : !list.data ? <Loading /> : !list.data.files.length ? <Empty text={search || folder ? 'No files match.' : 'No files yet. Upload your first one above.'} /> : (
        <div style={{ display: 'grid', gap: 8 }}>
          {list.data.files.map((f: any) => (
            <div key={f.id} className="box row-between" style={{ gap: 12, flexWrap: 'wrap' }}>
              <span style={{ display: 'flex', gap: 10, alignItems: 'center', minWidth: 0 }}>
                <span aria-hidden="true" style={{ fontSize: 26 }}>{ICON[kindOf(f.mime)]}</span>
                <span style={{ minWidth: 0 }}>
                  <b style={{ overflowWrap: 'anywhere' }}>{f.name}</b><br />
                  <span className="muted small">{f.folder} · {size(f.size)} · {new Date(f.at).toLocaleDateString('en-IN')}{f.owner ? ` · ${f.owner}` : ''}</span>
                </span>
              </span>
              <span style={{ display: 'flex', gap: 6 }}>
                {(f.mime.startsWith('image/') || f.mime === 'application/pdf') && <button className="btn ghost sm" onClick={() => download(f, true)}>View</button>}
                <button className="btn sm" onClick={() => download(f)}>Download</button>
                <button className="btn ghost sm" onClick={() => remove(f)}>Delete</button>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
export default function Page() { return <Shell roles={['customer', 'retailer', 'distributor', 'employee', 'admin']}><Files /></Shell>; }
