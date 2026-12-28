'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getSession, logout, ROLE_HOME } from '@/lib/api';
import { cartCount, useCart } from '@/lib/cart';
import { useGet } from '@/lib/hooks';
import { SiteFooter } from './SiteFooter';
import { Storefront } from './Storefront';

const NAV: Record<string, [string, string][]> = {
  customer: [['/market', 'Stores'], ['/market/basket', 'Basket'], ['/market/orders', 'My orders'], ['/market/notifications', 'Offers for you'], ['/market/account', 'Account']],
  retailer: [['/store', 'My store'], ['/store/notice', 'Notices'], ['/store/orders', 'Customer orders'], ['/store/pos', 'Billing'], ['/store/daybook', 'Day book'], ['/store/products', 'Products'], ['/store/offers', 'Offers'], ['/store/ads', 'Advertise'], ['/store/customers', 'Customers'], ['/store/khata', 'Khata'], ['/offers', 'Distributor notices'], ['/chat', 'Chat'], ['/store/reports', 'Sales reports'], ['/store/stock', 'Stock'], ['/store/import', 'Copy from distributor'], ['/store/promote', 'Business offers'], ['/store/qr', 'Store QR'], ['/store/field', 'Shop location & visit QR'], ['/store/network', 'Customer network'], ['/store/incentives', 'Partner incentives'], ['/store/subs', 'Sub retailers'], ['/store/coins', 'Coins & codes'], ['/store/main-retailer', 'My main retailer'], ['/store/settings', 'Settings'], ['/shop', 'Wholesale shop'], ['/files', 'My files'], ['/account', 'Account'], ['/support', 'Help']],
  freelancer: [['/dist/earnings', 'Earnings'], ['/dist/retailers', 'My retailers'], ['/account', 'Account']],
  distributor: [['/dist', 'Dashboard'], ['/dist/orders', 'Orders'], ['/dist/catalog', 'Products'], ['/dist/retailers', 'Retailers'], ['/dist/collections', 'Collections'], ['/dist/payments', 'Payments'], ['/dist/reports', 'Reports'], ['/dist/pricing', 'Pricing'], ['/dist/returns', 'Returns'], ['/dist/inventory', 'Inventory'], ['/dist/offers', 'Notices & offers'], ['/chat', 'Chat'], ['/dist/subscription', 'My subscription'], ['/dist/field', 'Field & beats'], ['/dist/disputes', 'Disputes'], ['/dist/commission', 'Commission'], ['/dist/sales', 'Subscription sales'], ['/dist/team', 'Team'], ['/files', 'My files'], ['/account', 'Account'], ['/support', 'Help']],
  employee: [['/dist', 'Dashboard'], ['/dist/orders', 'Orders'], ['/dist/catalog', 'Products'], ['/dist/retailers', 'Retailers'], ['/dist/field/today', 'My route'], ['/dist/field', 'Shops'], ['/dist/field/records', 'Field records'], ['/dist/returns', 'Returns'], ['/files', 'My files'], ['/account', 'Account']],
  admin: [['/admin', 'Distributors'], ['/admin/users', 'Users'], ['/admin/subscriptions', 'Retailer subscriptions'], ['/admin/commission', 'Commission'], ['/admin/subscription-payments', 'Distributor payments'], ['/admin/visits', 'Field visits'], ['/admin/onboarding', 'Distributor onboarding'], ['/admin/products', 'Product review'], ['/admin/roles', 'Employee roles'], ['/admin/business', 'Business network'], ['/admin/network', 'Customer network'], ['/admin/incentives', 'Partner incentives'], ['/admin/disputes', 'Claims'], ['/admin/staff', 'Company staff'], ['/admin/freelancers', 'Freelancers'], ['/admin/taxonomy', 'Categories & brands'], ['/admin/banners', 'Banners & advertising'], ['/admin/reconciliation', 'Reconciliation'], ['/admin/audit', 'Activity trail'], ['/admin/settings', 'Settings'], ['/files', 'My files'], ['/account', 'Account'], ['/admin/desk', 'Support desk']],
};

/** Menu entries kept under "More" on wide screens so the bar stays short (on narrow screens every entry shows and the bar scrolls). */
const MORE: Record<string, string[]> = {
  retailer: ['/files', '/account', '/support', '/store/offers', '/store/ads', '/store/customers', '/offers', '/chat', '/store/reports', '/store/stock', '/store/import', '/store/promote', '/store/qr', '/store/field', '/store/network', '/store/incentives', '/store/subs', '/store/coins', '/store/main-retailer'],
  admin: ['/files', '/account', '/admin/desk', '/admin/subscription-payments', '/admin/visits', '/admin/onboarding', '/admin/products', '/admin/roles', '/admin/business', '/admin/network', '/admin/incentives', '/admin/disputes', '/admin/staff', '/admin/freelancers', '/admin/taxonomy', '/admin/banners', '/admin/reconciliation', '/admin/audit', '/admin/settings'],
  distributor: ['/files', '/account', '/support', '/dist/pricing', '/dist/returns', '/dist/inventory', '/dist/field', '/dist/subscription', '/dist/disputes', '/chat', '/dist/commission', '/dist/sales', '/dist/team'],
};

/** Page frame for the signed-in areas: checks the role, shows the menu for it, and renders the page only when allowed. */
export function Shell({ roles, children }: { roles: string[]; children: React.ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [role, setRole] = useState<string | null>(null);
  const key = roles.join(',');
  const count = cartCount(useCart());
  // a freelancer distributor has no orders, products or team: its menu is its earnings, its retailers and its account
  const me = useGet<any>(role === 'distributor' ? '/distributor/me' : null);
  const nav = role === 'distributor' && me.data?.is_freelancer ? 'freelancer' : role;
  useEffect(() => { if (nav === 'freelancer' && path === '/dist') router.replace('/dist/earnings'); }, [nav, path, router]);
  useEffect(() => {
    const s = getSession();
    if (!s) router.replace('/login'); else if (!key.split(',').includes(s.role)) router.replace(ROLE_HOME[s.role] ?? '/login'); else setRole(s.role);
  }, [router, key]);
  if (!role) return null;
  if (role === 'customer') return <Storefront>{children}</Storefront>;   // a customer's pages look like the shop
  const link = (href: string, label: string, cls?: string) => {
    const on = href === NAV[nav!][0][0] ? path === href : path.startsWith(href);
    return <Link key={`${cls ?? ''}${href}`} href={href} className={cls} style={{ whiteSpace: 'nowrap', ...(on ? { background: '#ffffff1f' } : {}) }}>{label}{href === '/market/basket' && !!count && <span className="badge">{count}</span>}</Link>;
  };
  return (
    <>
      <header className="hdr">
        <div className="container row shellrow">
          <Link href={NAV[nav!][0][0]} className="brand"><img src="/logo-wordmark-white.png" alt="AAYME" /></Link>
          <nav>
            {NAV[nav!].filter(([h]) => !(MORE[nav!] ?? []).includes(h)).map(([href, label]) => link(href, label))}
            {!!(MORE[nav!] ?? []).length && (
              <details className="more only-wide">
                <summary style={{ background: (MORE[nav!] ?? []).some((h) => path.startsWith(h)) ? '#ffffff1f' : undefined }}>More ▾</summary>
                <div>{NAV[nav!].filter(([h]) => (MORE[nav!] ?? []).includes(h)).map(([href, label]) => link(href, label))}</div>
              </details>
            )}
            {NAV[nav!].filter(([h]) => (MORE[nav!] ?? []).includes(h)).map(([href, label]) => link(href, label, 'only-narrow'))}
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
