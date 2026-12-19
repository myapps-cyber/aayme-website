'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Shell } from '@/components/Shell';
import { FieldRecordList } from '@/components/FieldRecords';
import { Empty, Failed, Loading } from '@/components/market';
import { getSession } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** Everyone sees the same field record: the distributor in the office, the salesperson who did it, and the retailer it is about. */
function Records() {
  const role = getSession()?.role;
  const [find, setFind] = useState('');
  // the shops this person can record something at: a team member's own retailers
  const shops = useGet<any>(role === 'employee' ? '/distributor/retailers' : null, { mine: '1' });
  const t = find.trim().toLowerCase(); const digits = t.replace(/\D/g, '');
  const matches = (shops.data?.retailers ?? []).filter((r: any) => !t || `${r.shop_name ?? ''} ${r.name ?? ''}`.toLowerCase().includes(t) || (digits.length > 0 && String(r.phone ?? '').includes(digits)));
  return (
    <div className="page narrow">
      <h1>Field records</h1>
      {role === 'employee' && (
        <div className="box" style={{ display: 'grid', gap: 8 }}>
          <h2 style={{ margin: 0 }}>Record at a shop</h2>
          <span className="muted small">Choose the shop, then add a branding photo, or expired or returned goods you took back.</span>
          <input className="input" type="search" aria-label="Find a shop" placeholder="Shop name, owner name or phone number" value={find} onChange={(e) => setFind(e.target.value)} />
          {shops.error ? <Failed error={shops.error} retry={shops.reload} /> : !shops.data ? <Loading /> : !matches.length ? <span className="muted small">{(shops.data.retailers ?? []).length ? 'No retailer matches your search.' : 'No retailers yet.'}</span> : matches.slice(0, 8).map((r: any) => (
            <div key={r.id} className="row-between"><b>{r.shop_name}</b><Link className="btn ghost sm" href={`/dist/field/log?retailer_id=${r.id}&name=${encodeURIComponent(r.shop_name)}`}>Record</Link></div>
          ))}
          {matches.length > 8 && <span className="muted small">Showing 8 of {matches.length}. Type more of the name or number to narrow it down.</span>}
        </div>
      )}
      <FieldRecordList />
    </div>
  );
}
export default function Page() { return <Shell roles={['distributor', 'employee']}><Records /></Shell>; }
