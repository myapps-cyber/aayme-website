import type { MetadataRoute } from 'next';

import { SITE as site } from '@/lib/site';
/** The day this version of the site was built: the pages change when the site is redeployed. */
const BUILT = new Date().toISOString().slice(0, 10);
export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/market', '/business', '/about', '/register', '/login', '/contact', '/terms'].map((p) => ({ url: `${site}${p}`, lastModified: BUILT }));
}
