import Link from 'next/link';
import { SiteFooter } from '@/components/SiteFooter';

export default function NotFound() {
  return (
    <>
      <main className="container" style={{ textAlign: 'center', padding: '80px 16px' }}>
        <h1>Page not found</h1>
        <p className="muted">The page you opened does not exist or has moved.</p>
        <Link href="/" className="btn">Go to the home page</Link>
      </main>
      <SiteFooter />
    </>
  );
}
