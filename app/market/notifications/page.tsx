'use client';
import Link from 'next/link';
import { Shell } from '@/components/Shell';
import { Empty, Failed, Loading, when } from '@/components/market';
import { mediaUrl } from '@/lib/api';
import { useGet } from '@/lib/hooks';

function Offers() {
  const q = useGet<any>('/customer/notifications');
  return (
    <div className="page narrow">
      <h1>Offers from your stores</h1>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.items.length ? <Empty text="No offers from your stores yet." /> :
        q.data.items.map((x: any) => (
          <Link key={x.id} href={`/market/store?id=${x.retailer_id}`} className="card">
            {x.image_url && <img className="wide" src={mediaUrl(x.image_url)!} alt={x.title} />}
            <span className="muted small">{x.store_name} · {when(x.created_at)}</span>
            <b>{x.title}</b>
            {x.description && <span className="muted">{x.description}</span>}
          </Link>
        ))}
    </div>
  );
}
export default function Page() { return <Shell roles={['customer']}><Offers /></Shell>; }
