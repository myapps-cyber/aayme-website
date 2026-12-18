import type { MetadataRoute } from 'next';

const site = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3200').replace(/\/$/, '');
export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/market', '/business', '/about', '/register', '/login', '/contact', '/terms'].map((p) => ({ url: `${site}${p}` }));
}
