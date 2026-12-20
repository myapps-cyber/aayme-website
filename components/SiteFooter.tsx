import Link from 'next/link';
import { COMPANY, PLAY_URL } from '@/lib/api';

/** Shown on every page: the legal and help links a launched site needs. */
export function SiteFooter() {
  return (
    <footer className="lfoot">
      <div className="container foot">
        <div className="brand"><img src="/logo-wordmark-white.png" alt="AAYME" /></div>
        <nav aria-label="Footer">
          <Link href="/about">About</Link>
          <Link href="/contact">Contact</Link>
          <a href="/privacy">Privacy policy</a>
          <Link href="/terms">Terms of use</Link>
          <a href="/account-deletion">Delete account</a>
          {!!PLAY_URL && <a href={PLAY_URL} rel="noreferrer">Android app</a>}
        </nav>
        <div className="small" style={{ color: '#ffffff99' }}>© {new Date().getFullYear()} {COMPANY}</div>
      </div>
    </footer>
  );
}
