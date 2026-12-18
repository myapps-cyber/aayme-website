'use client';

const label = (k: string) => k.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const isMoney = (k: string) => /amount|total|due|balance|paid|value|revenue|sales/.test(k) && !/count|days|pct|rate/.test(k);
const show = (k: string, v: any) => (isMoney(k) && v !== '' && v != null && !isNaN(Number(v)) ? `₹${v}` : String(v));

/** Shows any report object the API returns: a list becomes a section of cards, an object becomes totals. Used for checks whose shape grows with the API. */
export function ReportView({ data }: { data: Record<string, any> }) {
  return <>{Object.entries(data).map(([name, v]) => Array.isArray(v) ? (
    <section key={name} style={{ display: 'grid', gap: 8 }}>
      <h2 style={{ margin: 0 }}>{label(name)} ({v.length})</h2>
      {!v.length ? <div className="muted small">Nothing to review.</div> : v.slice(0, 50).map((r: any, i: number) => <div key={i} className="box" style={{ display: 'grid', gap: 2 }}>{Object.entries(r).map(([k, x]) => <span key={k} className="muted small">{label(k)}: {show(k, x)}</span>)}</div>)}
    </section>
  ) : v && typeof v === 'object' ? (
    <div key={name} className="box" style={{ display: 'grid', gap: 6 }}><b>{label(name)}</b>{Object.entries(v).map(([k, x]) => <div key={k} className="row-between"><span className="muted">{label(k)}</span><span>{show(k, x)}</span></div>)}</div>
  ) : <div key={name} className="row-between"><span className="muted">{label(name)}</span><span>{show(name, v)}</span></div>)}</>;
}
