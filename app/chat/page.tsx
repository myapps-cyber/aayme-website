'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import { Shell } from '@/components/Shell';
import { Empty, Failed, Loading } from '@/components/market';
import { getSession } from '@/lib/api';
import { useGet } from '@/lib/hooks';

/** Conversations between a retailer and each connected distributor. */
function ChatList() {
  const isRetailer = getSession()?.role === 'retailer';
  const q = useGet<any>('/chat/conversations');
  useEffect(() => { const t = setInterval(q.reload, 15000); return () => clearInterval(t); }, [q.reload]);
  return (
    <div className="page narrow">
      <h1>Chat</h1>
      {q.error ? <Failed error={q.error} retry={q.reload} /> : !q.data ? <Loading /> : !q.data.conversations.length ? <Empty text="No conversations yet." /> : q.data.conversations.map((c: any) => {
        const name = isRetailer ? c.business_name : c.shop_name;
        return (
          <Link key={`${c.distributor_id}-${c.retailer_id}`} className="box" style={{ display: 'grid', gap: 4 }} href={`/chat/thread?distributor_id=${c.distributor_id}&retailer_id=${c.retailer_id}&name=${encodeURIComponent(name ?? '')}`}>
            <span className="row-between"><b>{name}</b>{c.unread > 0 && <span className="badge" style={{ background: 'var(--green)', color: '#fff' }}>{c.unread}</span>}</span>
            <span className="muted small">{c.last_body ?? 'No messages yet'}</span>
          </Link>
        );
      })}
    </div>
  );
}
export default function Page() { return <Shell roles={['distributor', 'retailer']}><ChatList /></Shell>; }
