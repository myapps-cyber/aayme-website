'use client';
import { Suspense, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading, when } from '@/components/market';
import { api, getSession, inr, newKey } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const NOTES = [2000, 500, 200, 100, 50, 20, 10, 5, 2, 1];
const TYPES: [string, string][] = [['payment_cash', 'Payment received'], ['credit_note', 'Credit note'], ['debit_note', 'Debit note']];
const KIND: Record<string, { label: string; up: boolean | null }> = {
  invoice: { label: 'Bill', up: true }, debit_note: { label: 'Debit note', up: true }, payment_cash: { label: 'Payment received', up: false },
  payment_online: { label: 'Online payment', up: false }, payment: { label: 'Payment', up: false }, credit_note: { label: 'Credit note', up: false }, reversal: { label: 'Reversal', up: null },
};
const TONE: Record<string, string> = { paid: 'ok', open: 'warn', partial: 'warn', overdue: 'bad' };

/** One retailer's khata, for the distributor or an employee: record cash or UPI received, or adjust with a note. Nothing is ever edited: mistakes are reversed. */
function Ledger({ rid, name }: { rid: number; name: string }) {
  const isOwner = getSession()?.role === 'distributor';
  const st = useGet<any>('/ledger/statement', { retailer_id: rid, limit: 100 });
  const inv = useGet<any>('/ledger/invoices', { retailer_id: rid, status: 'all' });
  const [type, setType] = useState('payment_cash');
  const [mode, setMode] = useState<'cash' | 'upi'>('cash');
  const [amount, setAmount] = useState('');
  const [counts, setCounts] = useState<Record<number, string>>({});
  const [receipt, setReceipt] = useState('');
  const [upiRef, setUpiRef] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [flash, say] = useFlash();
  const key = useRef(newKey());

  const counted = NOTES.reduce((s, n) => s + n * (Number(counts[n]) || 0), 0);
  const cashMode = type === 'payment_cash' && mode === 'cash';
  const ready = cashMode ? counted > 0 : !!Number(amount) && (type !== 'payment_cash' || upiRef.trim().length >= 4);
  const types = isOwner ? TYPES : TYPES.slice(0, 1);

  async function post() {
    setBusy(true);
    try {
      const denominations = Object.fromEntries(NOTES.filter((n) => Number(counts[n]) > 0).map((n) => [String(n), Number(counts[n])]));
      await api('/ledger/transaction', { body: {
        retailer_id: rid, transaction_type: type, amount: cashMode ? String(counted) : amount, ...(notes ? { notes } : {}),
        ...(type === 'payment_cash' ? { payment_mode: mode, ...(cashMode ? { cash_denominations: denominations } : { upi_ref: upiRef.trim() }), ...(receipt.trim() ? { receipt_no: receipt.trim() } : {}) } : {}),
      }, idempotent: key.current });
      key.current = newKey(); setAmount(''); setNotes(''); setCounts({}); setReceipt(''); setUpiRef(''); say('Recorded. The retailer has been told.'); st.reload(); inv.reload();
    } catch (e: any) { say(e.message, true); } finally { setBusy(false); }
  }
  async function reverse(id: number) {
    if (!window.confirm('Reverse this entry? A reversing entry is added; the original stays on record.')) return;
    try { await api(`/ledger/transaction/${id}/reverse`, { method: 'POST', body: {}, idempotent: newKey() }); say('Reversed'); st.reload(); inv.reload(); } catch (e: any) { say(e.message, true); }
  }

  return (
    <div className="page narrow">
      {flash}
      <h1>{name}</h1>
      {st.error ? <Failed error={st.error} retry={st.reload} /> : !st.data ? <Loading /> : (<>
        <div className="box" style={{ background: Number(st.data.balance_due) > 0 ? 'var(--navy)' : 'var(--green)', color: '#fff', display: 'grid', gap: 4 }}>
          <span style={{ opacity: .75, fontSize: 13 }}>{Number(st.data.balance_due) > 0 ? 'Balance due' : 'All settled'}</span><b style={{ fontSize: 30 }}>{inr(st.data.balance_due)}</b>
        </div>
        <h2>Record an entry</h2>
        <div className="box" style={{ display: 'grid', gap: 12 }}>
          <div className="chips">{types.map(([v, l]) => <button key={v} className={`chip ${type === v ? 'on' : ''}`} onClick={() => setType(v)}>{l}</button>)}</div>
          {type === 'payment_cash' && <div className="chips"><button className={`chip ${mode === 'cash' ? 'on' : ''}`} onClick={() => setMode('cash')}>Cash</button><button className={`chip ${mode === 'upi' ? 'on' : ''}`} onClick={() => setMode('upi')}>UPI</button></div>}
          {cashMode ? (<>
            <div className="muted small">How many notes and coins did you collect?</div>
            <div className="acts">{NOTES.map((n) => <div key={n} style={{ width: 84 }}><label className="f" htmlFor={`n${n}`}>₹{n}</label><input id={`n${n}`} className="input" inputMode="numeric" value={counts[n] ?? ''} onChange={(e) => setCounts({ ...counts, [n]: e.target.value.replace(/\D/g, '') })} /></div>)}</div>
            <b>Cash collected: {inr(counted)}</b>
          </>) : (<>
            <div><label className="f" htmlFor="amt">Amount (₹)</label><input id="amt" className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} /></div>
            {type === 'payment_cash' && <div><label className="f" htmlFor="ref">UPI reference / UTR</label><input id="ref" className="input" value={upiRef} onChange={(e) => setUpiRef(e.target.value.toUpperCase())} /></div>}
          </>)}
          {type === 'payment_cash' && <div><label className="f" htmlFor="rc">Receipt number (optional)</label><input id="rc" className="input" value={receipt} onChange={(e) => setReceipt(e.target.value.toUpperCase())} /></div>}
          <div><label className="f" htmlFor="nt">Note (optional)</label><input id="nt" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} /></div>
          <button className="btn" disabled={busy || !ready} onClick={post}>{busy ? 'Recording…' : 'Record'}</button>
        </div>
        {inv.data && (<>
          <h2>Bills</h2>
          <div className="box" style={{ display: 'grid', gap: 6 }}>
            <div className="row-between"><span className="muted">Invoiced</span><span>{inr(inv.data.totals.invoiced)}</span></div>
            <div className="row-between"><span className="muted">Received</span><span>{inr(inv.data.totals.received)}</span></div>
            <div className="row-between"><span className="muted">Outstanding</span><b style={{ color: 'var(--danger)' }}>{inr(inv.data.totals.outstanding)}</b></div>
            {Number(inv.data.totals.advance) > 0 && <div className="row-between"><span className="muted">Advance paid</span><span>{inr(inv.data.totals.advance)}</span></div>}
          </div>
          {inv.data.invoices.map((b: any) => { const late = b.days_overdue > 0 && b.status !== 'paid'; return (
            <div key={b.entry_id} className="box" style={{ display: 'grid', gap: 4 }}>
              <span className="row-between"><b>{b.invoice_no ?? (b.order_id ? `Order #${b.order_id}` : "Debit note")}</b><span className={`tag ${late ? 'bad' : TONE[b.status] ?? ''}`}>{late ? `overdue ${b.days_overdue}d` : b.status}</span></span>
              <span className="muted small">{when(b.date)}{b.due_date ? ` · due ${new Date(b.due_date).toLocaleDateString('en-IN')}` : ''}</span>
              <span className="muted small">Amount {inr(b.amount)} · paid {inr(b.paid)} · due {inr(b.outstanding)}</span>
            </div>); })}
        </>)}
        <h2>All entries</h2>
        {!st.data.transactions.length ? <Empty text="No entries yet." /> : (
          <div className="box" style={{ display: 'grid', gap: 0 }}>
            {st.data.transactions.map((t: any, i: number) => { const k = KIND[t.type]; const c = k?.up === true ? 'var(--danger)' : k?.up === false ? 'var(--green)' : 'var(--muted)'; return (
              <div key={t.id} style={{ padding: '12px 0', borderTop: i ? '1px solid var(--border)' : 0, display: 'grid', gap: 3 }}>
                <span className="row-between"><b>{k?.label ?? t.type}</b><b style={{ color: c }}>{k?.up === true ? '+' : k?.up === false ? '−' : ''}{inr(t.amount)}</b></span>
                <span className="muted small">{when(t.created_at)}{t.order_id ? ` · order #${t.order_id}` : ''}{t.payment_mode === 'upi' ? ` · UPI ${t.upi_ref ?? ''}` : t.payment_mode === 'cash' ? ' · cash' : ''}{t.receipt_no ? ` · receipt ${t.receipt_no}` : ''}{t.notes ? ` · ${t.notes}` : ''} · Balance after {inr(t.balance_after)}</span>
                {t.dispute && <span className="tag warn" style={{ justifySelf: 'start' }}>Dispute {t.dispute.status}: {t.dispute.reason}</span>}
                {isOwner && !t.reversal_of && t.type !== 'reversal' && t.type !== 'invoice' && <button className="btn ghost sm" style={{ justifySelf: 'start' }} onClick={() => reverse(t.id)}>Reverse</button>}
              </div>); })}
          </div>
        )}
      </>)}
    </div>
  );
}
function FromUrl() {
  const p = useSearchParams(); const id = p.get('retailer_id') ?? '';
  return /^\d+$/.test(id) ? <Ledger key={id} rid={Number(id)} name={p.get('name') ?? `Retailer #${id}`} /> : <div className="page narrow"><Empty text="Retailer not found." /></div>;
}
export default function Page() { return <Shell roles={['distributor', 'employee']}><Suspense><FromUrl /></Suspense></Shell>; }
