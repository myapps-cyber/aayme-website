import { SITE } from '@/lib/site';

/** robots.txt, with the Content-Signal line (Next's built-in robots file cannot write it): search and AI answers may use the public pages, AI training may not. */
export const dynamic = 'force-static';
export function GET() {
  const body = [
    'User-agent: *',
    'Content-Signal: search=yes, ai-input=yes, ai-train=no',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /dist',
    'Disallow: /store',
    'Disallow: /market/',
    'Disallow: /orders',
    'Disallow: /files',
    '',
    `Sitemap: ${SITE}/sitemap.xml`,
    '',
  ].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
