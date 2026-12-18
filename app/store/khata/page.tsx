'use client';
import { useRef, useState } from 'react';
import { Shell, useFlash } from '@/components/Shell';
import { Empty, Failed, Loading, when } from '@/components/market';
import { Qr } from '@/components/Qr';
import { api, inr, newKey } from '@/lib/api';
import { useGet } from '@/lib/hooks';

const KIND: Record<string, { label: string; up: boolean | null }> = {
  invoice: { label: 'Bill', up: true }, debit_note: { label: 'Debit note', up: true }, payment_cash: { label: 'Payment received', up: false },
  payment_online: { label: 'Online payment', up: false }, payment: { label: 'Payment', up: false }, credit_note: { label: 'Credit note', up: false }, reversal: { label: 'Reversal', up: null },
};
const label = (t: string) => KIND[t]?.label ?? t.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const TONE: Record<string, string> = { paid: 'ok', open: 'warn', partial: 'warn', overdue: 'bad' };

/** Pay a distributor: by UPI (then enter the UTR for them to confirm), or on the payment gateway's page. Money reaches the khata only after confirmation. */
function Pay({ id, due, onDone }: { id: number; due: number; onDone: () => void }) {
  const [amount, setAmount] = useState(due > 0 ? due.toFixed(2) : '');
  const [utr, setUtr] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const key = useRef(newKey());
  const methods = useGet<any>('/payments/methods');
  const info = useGet<any>(`/payments/pay-info/${id}`, { amount: amount || undefined });
  async function report() {
    setBusy(true); setErr('');
    try { await api('/payments', { body: { distributor_id: id, amount, utr: utr.trim() }, idempotent: key.current }); key.current = newKey(); setUtr(''); onDone(); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  async function gateway() {
    setBusy(true); setErr('');
    try { const r = await api<any>('/payments/gateway/link', { body: { distributor_id: id, amount }, idempotent: key.current }); key.current = newKey(); if (r.checkout_url) window.open(r.checkout_url, '_blank', 'noopener'); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <div className="box" style={{ display: 'grid', gap: 10 }}>
      <h2 style={{ margin: 0 }}>Pay your distributor</h2>
      <div><label className="f" htmlFor="amt">Amount (₹)</label><input id="amt" className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} /></div>
      {info.error ? <Failed error={info.error} retry={info.reload} /> : !info.data ? <Loading /> : (<>
        <div className="muted small">Pay to</div><b>{info.data.upi_id}</b><div className="muted small">{info.data.account_name ?? info.data.payee}</div>
        {!!amount && !!info.data.upi_uri && <div style={{ display: 'grid', gap: 6, justifyItems: 'start' }}><Qr text={info.data.upi_uri} size={180} label="UPI payment code" /><a className="btn ghost sm" href={info.data.upi_uri}>Open UPI app (on a phone)</a></div>}
        <div><label className="f" htmlFor="utr">UTR / reference number</label><input id="utr" className="input" value={utr} onChange={(e) => setUtr(e.target.value.toUpperCase())} maxLength={30} placeholder="8-30 letters or digits" /></div>
        <div className="muted small">The distributor confirms it after seeing the money; only then your khata updates.</div>
        <button className="btn" disabled={busy || !amount || utr.trim().length < 8} onClick={report}>I have paid: submit UTR</button>
      </>)}
      {methods.data?.gateway && <button className="btn ghost" disabled={busy || !amount} onClick={gateway}>Pay by card / netbanking</button>}
      {err && <div className="err" role="alert">{err}</div>}
    </div>
  );
}

function Khata() {
  const list = useGet<any>('/retailer/distributors');
  const [sel, setSel] = useState<number | null>(null);
  const [paying, setPaying] = useState(false);
  const [disputing, setDisputing] = useState<{ id: number; reason: string } | null>(null);
  const [flash, say] = useFlash();
  const ds: any[] = list.data?.distributors ?? [];
  const id: number | undefined = sel ?? ds[0]?.id;
  const st = useGet<any>(id ? '/ledger/statement' : null, { distributor_id: id, limit: 100 });
  const inv = useGet<any>(id ? '/ledger/invoices' : null, { distributor_id: id, status: 'all' });
  const pays = useGet<any>(id ? '/payments' : null);
  const due = Number(st.data?.balance_due ?? 0);

  async function sendDispute() {
    if (!disputing) return;
    try { await api(`/ledger/transaction/${disputing.id}/dispute`, { body: { reason: disputing.reason.trim() } }); setDisputing(null); st.reload(); say('Sent to your distributor'); } catch (e: any) { say(e.message, true); }
  }
  async function download() {
    try {
      const { getSession, API_URL } = await import('@/lib/api');
      const r = await fetch(`${API_URL}/api/v1/ledger/statement.csv?distributor_id=${id}`, { headers: { Authorization: `Bearer ${getSession()?.access_token}` } });
      if (!r.ok) throw new Error('Could not download the statement');
      const url = URL.createObjectURL(await r.blob()); const a = document.createElement('a'); a.href = url; a.download = 'khata-statement.csv'; a.click(); URL.revokeObjectURL(url);
    } catch (e: any) { say(e.message, true); }
  }

  return (
    <div className="page narrow">
      {flash}
      <h1>Khata</h1>
      {list.error ? <Failed error={list.error} retry={list.reload} /> : !list.data ? <Loading /> : !ds.length ? <Empty text="No account with any distributor yet." /> : (<>
        {ds.length > 1 && <div className="chips">{ds.map((d) => <button key={d.id} className={`chip ${id === d.id ? 'on' : ''}`} onClick={() => { setSel(d.id); setPaying(false); }}>{d.business_name} · {inr(d.balance_due)}</button>)}</div>}
        {st.error ? <Failed error={st.error} retry={st.reload} /> : !st.data ? <Loading /> : (<>
          <div className="box" style={{ background: due > 0 ? 'var(--navy)' : 'var(--green)', color: '#fff', display: 'grid', gap: 6 }}>
            <span style={{ opacity: .75, fontSize: 13 }}>{due > 0 ? 'Balance due' : 'All settled'}</span>
            <b style={{ fontSize: 30 }}>{inr(due)}</b>
            <div className="acts">
              {due > 0 && <button className="btn gold" onClick={() => setPaying((p) => !p)}>{paying ? 'Close' : 'Pay now'}</button>}
              <button className="btn ghost light sm" onClick={download}>Download statement</button><a className="btn ghost light sm" href="/disputes">My disputes</a>
            </div>
          </div>
          {paying && id && <Pay id={id} due={due} onDone={() => { setPaying(false); st.reload(); pays.reload(); say('Sent. Your distributor will confirm it.'); }} />}
          {!!(pays.data?.payments ?? []).filter((p: any) => p.distributor_id === id && p.status === 'pending').length && <div className="low">A payment is waiting for your distributor to confirm.</div>}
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
                  <span className="row-between"><b>{label(t.type)}</b><b style={{ color: c }}>{k?.up === true ? '+' : k?.up === false ? '−' : ''}{inr(t.amount)}</b></span>
                  <span className="muted small">{when(t.created_at)}{t.order_id ? ` · order #${t.order_id}` : ''}{t.notes ? ` · ${t.notes}` : ''} · Balance after {inr(t.balance_after)}</span>
                  {t.dispute ? <span className="tag warn" style={{ justifySelf: 'start' }}>Dispute {t.dispute.status}</span>
                    : disputing && disputing.id === t.id ? (
                      <div className="acts"><input className="input" style={{ flex: 1, minWidth: 180 }} autoFocus aria-label="What is wrong with this entry" placeholder="What is wrong?" value={disputing.reason} onChange={(e) => setDisputing({ id: t.id, reason: e.target.value })} /><button className="btn sm" disabled={disputing.reason.trim().length < 3} onClick={sendDispute}>Send</button><button className="btn ghost sm" onClick={() => setDisputing(null)}>Cancel</button></div>
                    ) : <button className="btn ghost sm" style={{ justifySelf: 'start' }} onClick={() => setDisputing({ id: t.id, reason: '' })}>Dispute</button>}
                </div>); })}
            </div>
          )}
        </>)}
      </>)}
    </div>
  );
}
export default function Page() { return <Shell roles={['retailer']}><Khata /></Shell>; }
