/** @type {import('next').NextConfig} */
// With API_PROXY_TARGET set and NEXT_PUBLIC_API_URL=/ (local development), the browser talks to this site and Next forwards /api/v1 to the real API,
// so the API does not need to list http://localhost:3200 in its CORS_ORIGIN. A deployed site sets NEXT_PUBLIC_API_URL to the API address instead.
const target = (process.env.API_PROXY_TARGET ?? 'https://api.aayme.com').replace(/\/$/, '');
const api = (process.env.NEXT_PUBLIC_API_URL ?? '').startsWith('http') ? process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, '') : target;

export default {
  reactStrictMode: true,
  poweredByHeader: false,
  images: { unoptimized: true },
  async rewrites() {
    const proxy = process.env.API_PROXY_TARGET ? [{ source: '/api/v1/:path*', destination: `${target}/api/v1/:path*` }] : [];
    // an agent that asks for Markdown (Accept: text/markdown) gets the short text version of the home page instead of the HTML app
    return { beforeFiles: [{ source: '/', has: [{ type: 'header', key: 'accept', value: '(.*)text/markdown(.*)' }], destination: '/index.md' }], afterFiles: proxy, fallback: [] };
  },
  // one privacy policy and one account-deletion page, kept by the API (the Play Store listing uses the same ones)
  async redirects() {
    return ['privacy', 'account-deletion'].map((p) => ({ source: `/${p}`, destination: `${api}/${p}`, permanent: false }));
  },
  async headers() {
    return [
      { source: '/', headers: [{ key: 'Link', value: '</llms.txt>; rel="describedby"; type="text/plain", </index.md>; rel="alternate"; type="text/markdown", </sitemap.xml>; rel="sitemap"' }, { key: 'Vary', value: 'Accept' }] },
      // pictures and icons in /public keep their names when they change, so: a day in the browser, a week more while it refreshes quietly
      { source: '/:file(.*\\.(?:png|jpg|jpeg|webp|svg|ico))', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
      // text files for search engines and AI agents: an hour
      { source: '/:file(llms\\.txt|index\\.md|robots\\.txt|sitemap\\.xml)', headers: [{ key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=86400' }] },
      { source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'geolocation=(self), camera=(), microphone=()' },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
      // the Content-Security-Policy (with a per-request script nonce) is set in middleware.ts
      { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    ] }
    ];
  },
};
