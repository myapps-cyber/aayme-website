/** "Show more" under a list that stops at `shown` of `total`; nothing once everything is on the screen. */
export function ShowMore({ shown, total, onMore, busy }: { shown: number; total?: number; onMore: () => void; busy?: boolean }) {
  if (!total || shown >= total) return null;
  return <div style={{ textAlign: 'center', margin: '16px 0' }}><button type="button" className="btn ghost" onClick={onMore} disabled={busy}>{busy ? 'Loading…' : `Show more (${shown} of ${total})`}</button></div>;
}
