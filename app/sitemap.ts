import type { MetadataRoute } from 'next';

import { SITE as site } from '@/lib/site';
export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/market', '/business', '/about', '/register', '/login', '/contact', '/terms'].map((p) => ({ url: `${site}${p}` }));
}
