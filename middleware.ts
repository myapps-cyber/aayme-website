import { NextResponse, type NextRequest } from 'next/server';

/*
 * A Content-Security-Policy with a fresh nonce on every page request: only scripts that carry the nonce (the ones Next.js itself adds) run,
 * and scripts they load. A script injected through a page bug has no nonce, so the browser refuses it. Pages are rendered per request
 * (app/layout.tsx: dynamic) so Next can put the nonce on its own scripts.
 */
const apiOrigin = (() => {
  const u = process.env.NEXT_PUBLIC_API_URL ?? '';
  if (!/^https?:\/\//.test(u)) return '';        // '/' (local development behind the proxy): same origin
  try { return new URL(u).origin; } catch { return ''; }
})();

export function middleware(req: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV !== 'production';
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",                         // React style attributes need this; it does not run code
    `img-src 'self' data: blob: ${apiOrigin}`.trim(),
    "font-src 'self' data:",
    `connect-src 'self' ${apiOrigin}${dev ? ' ws:' : ''}`.trim(),
    "media-src 'self' blob:",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
    ...(dev ? [] : ['upgrade-insecure-requests']),
  ].join('; ');

  const headers = new Headers(req.headers);
  headers.set('x-nonce', nonce);
  headers.set('content-security-policy', csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('Content-Security-Policy', csp);
  return res;
}

export const config = {
  matcher: [{ source: '/((?!_next/static|_next/image|.*\\.(?:png|jpg|jpeg|svg|ico|webp|txt|xml|md|json|webmanifest)$).*)', missing: [{ type: 'header', key: 'next-router-prefetch' }, { type: 'header', key: 'purpose', value: 'prefetch' }] }],
};
