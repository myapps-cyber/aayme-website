'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getSession, logout, ROLE_HOME } from '@/lib/api';
import { cartCount, useCart } from '@/lib/cart';
import { SiteFooter } from './SiteFooter';
import { Storefront } from './Storefront';

const NAV: Record<string, [string, string][]> = {
  customer: [['/market', 'Stores'], ['/market/basket', 'Basket'], ['/market/orders', 'My orders'], ['/market/notifications', 'Offers for you'], ['/market/account', 'Account']],
  retailer: [['/store', 'My store'], ['/store/orders', 'Customer orders'], ['/store/pos', 'Billing'], ['/store/daybook', 'Day book'], ['/store/products', 'Products'], ['/store/offers', 'Offers'], ['/store/ads', 'Advertise'], ['/store/customers', 'Customers'], ['/store/khata', 'Khata'], ['/store/settings', 'Settings'], ['/shop', 'Wholesale shop']],
  distributor: [['/dist', 'Dashboard'], ['/dist/orders', 'Orders'], ['/dist/catalog', 'Products'], ['/dist/retailers', 'Retailers'], ['/dist/collections', 'Collections'], ['/dist/payments', 'Payments'], ['/dist/pricing', 'Pricing'], ['/dist/returns', 'Returns'], ['/dist/commission', 'Commission'], ['/dist/sales', 'Subscription sales'], ['/dist/team', 'Team']],
  employee: [['/dist', 'Dashboard'], ['/dist/orders', 'Orders'], ['/dist/catalog', 'Products'], ['/dist/retailers', 'Retailers'], ['/dist/returns', 'Returns']],
  admin: [['/admin', 'Distributors'], ['/admin/staff', 'Company staff'], ['/admin/subscriptions', 'Retailer subscriptions'], ['/admin/taxonomy', 'Categories & brands'], ['/admin/banners', 'Banners & advertising']],
};

/** Page frame for the signed-in areas: checks the role, shows the menu for it, and renders the page only when allowed. */
export function Shell({ roles, children }: { roles: string[]; children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [role, setRole] = useState<string | null>(null);
  const key = roles.join(',');
  const count = cartCount(useCart());
  useEffect(() => {
    const s = getSession();
    if (!s) router.replace('/login'); else if (!key.split(',').includes(s.role)) router.replace(ROLE_HOME[s.role] ?? '/login'); else setRole(s.role);
  }, [router, key]);
  if (!role) return null;
  if (role === 'customer') return <Storefront>{children}</Storefront>;   // a customer's pages look like the shop
  return (
    <>
      <header className="hdr">
        <div className="container row" style={{ overflowX: 'auto' }}>
          <Link href={NAV[role][0][0]} className="brand"><img src="/logo.png" alt="" />AAYME</Link>
          <nav>
            {NAV[role].map(([href, label]) => {
              const on = href === NAV[role][0][0] ? path === href : path.startsWith(href);
              return <Link key={href} href={href} style={{ whiteSpace: 'nowrap', ...(on ? { background: '#ffffff1f' } : {}) }}>{label}{href === '/market/basket' && !!count && <span className="badge">{count}</span>}</Link>;
            })}
            <button onClick={logout} style={{ whiteSpace: 'nowrap' }}>Sign out</button>
          </nav>
        </div>
      </header>
      <main className="container" style={{ paddingBottom: 56 }}>{children}</main>
      <SiteFooter />
    </>
  );
}

/** A small message bar: call flash('Saved') or flash('Failed', true). */
export function useFlash(): [React.ReactNode, (m: string, bad?: boolean) => void] {
  const [msg, setMsg] = useState<{ m: string; bad?: boolean } | null>(null);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(null), 6000); return () => clearTimeout(t); }, [msg]);
  const node = msg ? <div role="status" className="box" style={{ margin: '12px 0', borderColor: msg.bad ? 'var(--danger)' : 'var(--green)', color: msg.bad ? 'var(--danger)' : 'var(--green)', fontWeight: 600 }}>{msg.m}</div> : null;
  return [node, (m, bad) => setMsg({ m, bad })];
}

export const STATUS: Record<string, [string, string]> = {
  placed: ['Placed', 'warn'], accepted: ['Accepted', 'ok'], dispatched: ['Dispatched', 'ok'], out_for_delivery: ['Out for delivery', 'ok'],
  delivered: ['Delivered', 'ok'], rejected: ['Rejected', 'bad'], cancelled: ['Cancelled', 'bad'],
};
