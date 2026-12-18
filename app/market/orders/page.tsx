'use client';
import Link from 'next/link';
import { Shell, STATUS } from '@/components/Shell';
import { Empty, Failed, Loading, when } from '@/components/market';
import { inr } from '@/lib/api';
import { useGet } from '@/lib/hooks';

function Orders() {
  const q = useGet<any>('/customer/orders');
  return (
    <div className="page narrow">
      <h1>My orders</h1>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.orders.length ? <><Empty text="No orders yet." /><Link className="btn" href="/market">Start shopping</Link></> :
        q.data.orders.map((o: any) => (
          <Link key={o.id} href={`/market/orders/view?id=${o.id}`} className="card">
            <div className="row-between"><b>{o.store_name}</b><b>{inr(o.total)}</b></div>
            <div className="row-between"><span className="muted small">Order #{o.id} · {o.item_count} {o.item_count === 1 ? 'item' : 'items'} · {when(o.created_at)}</span><span className={`tag ${STATUS[o.status]?.[1] ?? ''}`}>{STATUS[o.status]?.[0] ?? o.status}</span></div>
          </Link>
        ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['customer']}><Orders /></Shell>; }
