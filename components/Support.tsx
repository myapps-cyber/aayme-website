'use client';
import { useRef, useState } from 'react';
import { api, apiBlob } from '@/lib/api';

export const TICKET_STATUS: Record<string, [string, string]> = {
  open: ['Open', 'warn'], in_progress: ['In progress', 'ok'], waiting_customer: ['Waiting for you', 'warn'], resolved: ['Resolved', 'ok'], closed: ['Closed', ''],
};
export const when = (v: string) => new Date(v).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
const size = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export const StatusTag = ({ status }: { status: string }) => { const [t, k] = TICKET_STATUS[status] ?? [status, '']; return <span className={`tag ${k}`}>{t}</span>; };

/** The conversation: customer messages on one side, staff on the other, internal notes marked. */
export function Thread({ messages, staffView }: { messages: any[]; staffView?: boolean }) {
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {messages.map((m) => {
        const mine = staffView ? m.side === 'staff' : m.side === 'customer';
        const note = m.kind === 'internal';
        return (
          <div key={m.id} style={{ justifySelf: m.side === 'system' ? 'center' : mine ? 'end' : 'start', maxWidth: '85%', background: note ? '#fff8d6' : m.side === 'system' ? 'transparent' : mine ? '#fbe3e1' : '#fff', border: m.side === 'system' ? 0 : '1px solid var(--border)', borderRadius: 10, padding: '8px 12px' }}>
            {m.side !== 'system' && <div className="muted small"><b>{m.author ?? (m.side === 'staff' ? 'AAYME support' : 'You')}</b>{note ? ' · internal note' : ''} · {when(m.at)}</div>}
            <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', ...(m.side === 'system' ? { fontSize: 13, color: 'var(--muted)', fontStyle: 'italic' } : {}) }}>{m.body}</div>
          </div>
        );
      })}
    </div>
  );
}

/** Files on the ticket: click to download, and (when allowed) add one. Photos and PDFs up to 5 MB, at most 5 per ticket. */
export function Attachments({ ticketId, files, canAdd, onChange, say }: { ticketId: number; files: any[]; canAdd: boolean; onChange: () => void; say: (m: string, bad?: boolean) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  async function open(f: any) {
    try { const blob = await apiBlob(`/support/tickets/${ticketId}/attachments/${f.id}`); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000); }
    catch (e: any) { say(e.message, true); }
  }
  async function add(file: File) {
    setBusy(true);
    try { await api(`/support/tickets/${ticketId}/attachments`, { file, query: { name: file.name } }); say('File added'); onChange(); } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  if (!files.length && !canAdd) return null;
  return (
    <div className="box" style={{ display: 'grid', gap: 6 }}>
      <b className="small">Files</b>
      {files.map((f) => <button key={f.id} className="btn ghost sm" style={{ justifySelf: 'start' }} onClick={() => open(f)}>📎 {f.name} <span className="muted">({size(f.size)})</span></button>)}
      {canAdd && <>
        <button className="btn ghost sm" style={{ justifySelf: 'start' }} disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Uploading…' : '+ Add a photo or PDF'}</button>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) add(f); e.target.value = ''; }} />
      </>}
    </div>
  );
}
