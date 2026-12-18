import type { MetadataRoute } from 'next';

const site = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3200').replace(/\/$/, '');
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/dist', '/store', '/market', '/orders'] }, sitemap: `${site}/sitemap.xml` };
}
