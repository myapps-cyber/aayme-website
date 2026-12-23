import './globals.css';
import { WebMcp } from '@/components/WebMcp';
import type { Metadata, Viewport } from 'next';

import { SITE as site, SITE_DESCRIPTION } from '@/lib/site';
const title = 'AAYME · Order from your local stores and distributors';
const description = SITE_DESCRIPTION;

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title,
  description,
  icons: { icon: [{ url: '/favicon.png', sizes: '64x64' }, { url: '/favicon-32.png', sizes: '32x32' }], apple: '/apple-touch-icon.png' },
  openGraph: { title, description, siteName: 'AAYME', type: 'website', images: [{ url: '/og-image.png', width: 1200, height: 630 }] },
};
/** Rendered on every request: the Content-Security-Policy nonce (middleware.ts) differs each time and Next puts it on its scripts. */
export const dynamic = 'force-dynamic';
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0a0d17' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}<WebMcp /></body></html>;
}
