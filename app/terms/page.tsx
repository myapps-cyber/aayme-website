import Link from 'next/link';
import type { Metadata } from 'next';
import { SiteFooter } from '@/components/SiteFooter';
import { COMPANY } from '@/lib/api';

export const metadata: Metadata = { title: 'Terms of use · AAYME' };

const SECTIONS: [string, string][] = [
  ['What AAYME is', `AAYME is software that lets customers order from local stores, and lets retailers and distributors run their ordering, billing and accounts. Each store or distributor sells its own goods. ${COMPANY} is not the seller of those goods.`],
  ['Your account', 'Give correct details, keep your password private and tell us if someone else is using your account. One account is for one person or business.'],
  ['Orders, prices and payment', 'Prices, stock, delivery charges and delivery times are set by the seller. An order is a request to the seller, who may accept or reject it. You pay the seller directly, by cash on delivery, UPI or your khata with them. AAYME does not hold your money for goods.'],
  ['Cancellations, returns and refunds', 'You can cancel a customer order until the store accepts it. After that, and for returns or refunds, speak to the seller; the seller decides them as the law and its own policy require.'],
  ['What sellers must do', 'Sell only lawful goods, show true prices, keep the licences your trade needs, charge tax correctly, and use customers’ details (including birthdays and other dates) only to serve those customers and only with their knowledge.'],
  ['Offers and advertisements', 'Offers and banners must be truthful and must not use material you have no right to use. We may reject, pause or remove any listing or banner.'],
  ['Fair use', 'Do not break, overload, copy or probe the service, or collect other people’s data from it. We may suspend an account that does.'],
  ['Availability and liability', 'We work to keep the service running but cannot promise that it is never down or free of errors. To the extent the law allows, we are not liable for the goods sellers supply or for indirect loss.'],
  ['Changes and law', 'We may change these terms; the latest version is on this page. The laws of India apply.'],
];

export default function Terms() {
  return (
    <>
      <header className="hdr"><div className="container row"><Link href="/" className="brand"><img src="/logo-wordmark-white.png" alt="AAYME" /></Link></div></header>
      <main className="container">
        <div className="page narrow prose">
          <h1>Terms of use</h1>
          <div className="muted small">{COMPANY} · last updated 16 December 2026</div>
          {SECTIONS.map(([t, d]) => <section key={t}><h2>{t}</h2><p>{d}</p></section>)}
          <p>Questions: see <Link href="/contact"><u>Contact</u></Link>. How we handle your information: <a href="/privacy"><u>Privacy policy</u></a>.</p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
