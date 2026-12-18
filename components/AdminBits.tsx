'use client';
import { useState } from 'react';

export interface AskOptions { title: string; label: string; min?: number; confirm?: string; danger?: boolean; onSubmit: (value: string) => void | Promise<void> }

/** Asks for a reason or a reference in a small box on top of the page (instead of a browser pop-up). Returns the box to render and a function to open it. */
export function useAsk(): [React.ReactNode, (o: AskOptions) => void] {
  const [o, setO] = useState<AskOptions | null>(null);
  const [v, setV] = useState('');
  const [busy, setBusy] = useState(false);
  const open = (x: AskOptions) => { setV(''); setO(x); };
  const node = o ? (
    <div role="dialog" aria-label={o.title} style={{ position: 'fixed', inset: 0, background: '#0007', display: 'grid', placeItems: 'center', zIndex: 100, padding: 16 }}>
      <div className="box" style={{ width: 'min(440px, 100%)', display: 'grid', gap: 10 }}>
        <b>{o.title}</b>
        <div><label className="f" htmlFor="askv">{o.label}</label><input id="askv" className="input" autoFocus value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && v.trim().length >= (o.min ?? 1) && !busy) e.preventDefault(); }} /></div>
        <div className="acts">
          <button className={`btn ${o.danger ? 'danger' : ''}`} disabled={busy || v.trim().length < (o.min ?? 1)} onClick={async () => { setBusy(true); try { await o.onSubmit(v.trim()); } finally { setBusy(false); setO(null); } }}>{o.confirm ?? 'Confirm'}</button>
          <button className="btn ghost" onClick={() => setO(null)}>Back</button>
        </div>
      </div>
    </div>
  ) : null;
  return [node, open];
}

/** A row of figures. */
export function Stats({ items }: { items: [string, string | number, ('ok' | 'warn' | 'bad')?][] }) {
  const color = { ok: 'var(--green)', warn: 'var(--warn, #b7791f)', bad: 'var(--danger)' };
  return <div className="stats">{items.map(([label, value, tone]) => <div key={label} className="box"><b style={{ color: tone ? color[tone] : undefined }}>{value}</b><span className="muted small">{label}</span></div>)}</div>;
}

/** Chips used as tabs. */
export function TabBar<T extends string>({ tabs, value, onChange }: { tabs: [T, string][]; value: T; onChange: (v: T) => void }) {
  return <div className="chips" style={{ flexWrap: 'wrap', overflow: 'visible' }}>{tabs.map(([v, l]) => <button key={v} className={`chip ${value === v ? 'on' : ''}`} onClick={() => onChange(v)}>{l}</button>)}</div>;
}
