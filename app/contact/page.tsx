import Link from 'next/link';
import type { Metadata } from 'next';
import { SiteFooter } from '@/components/SiteFooter';
import { COMPANY, SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/api';

export const metadata: Metadata = { title: 'Contact · AAYME' };

export default function Contact() {
  return (
    <>
      <header className="hdr"><div className="container row"><Link href="/" className="brand"><img src="/logo-wordmark-white.png" alt="AAYME" /></Link></div></header>
      <main className="container">
        <div className="page narrow prose">
          <h1>Contact {COMPANY}</h1>
          {SUPPORT_EMAIL && <div>Email: <a href={`mailto:${SUPPORT_EMAIL}`}><u>{SUPPORT_EMAIL}</u></a></div>}
          {SUPPORT_PHONE && <div>Phone: <a href={`tel:${SUPPORT_PHONE}`}><u>{SUPPORT_PHONE}</u></a></div>}
          <h2>Help with an order</h2>
          <div>Call the store from the order page. The store handles delivery, returns and refunds for what it sells.</div>
          <h2>Retailers and distributors</h2>
          <div>Sign in and open <a href="/support"><u>Help and support</u></a> (or the AAYME app: Account → Support) to raise a ticket. To get a new business account, ask your distributor{SUPPORT_EMAIL || SUPPORT_PHONE ? ' or write to us' : ''}.</div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
