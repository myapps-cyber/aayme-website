import './globals.css';
import type { Metadata, Viewport } from 'next';

const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3200';
const title = 'AAYME · Order from your local stores and distributors';
const description = 'Customers order from nearby stores. Retailers run an online store and order wholesale from their distributors, with live prices, offers and delivery tracking.';

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title,
  description,
  icons: { icon: '/favicon.png', apple: '/logo.png' },
  openGraph: { title, description, siteName: 'AAYME', type: 'website', images: ['/logo.png'] },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#131921' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
