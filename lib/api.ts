import { clearCache } from './cache';
import { clearCart } from './cart';

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const API = `${API_URL}/api/v1`;

export class ApiError extends Error { constructor(public status: number, public code: string, message: string) { super(message); } }
interface Session { id: number; role: string; access_token: string; refresh_token: string }

const KEY = 'aayme.session';
export const getSession = (): Session | null => { if (typeof window === 'undefined') return null; try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; } };
export const setSession = (s: Session | null) => {
  const before = getSession();
  if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY);
  // another person (or nobody) now: nothing cached for the last one may be shown. A token refresh keeps the same person, so it keeps the cache.
  if ((before?.id ?? null) !== (s?.id ?? null)) clearCache();
};

let refreshing: Promise<boolean> | null = null;
async function refresh(): Promise<boolean> {
  const s = getSession(); if (!s) return false;
  refreshing ??= (async () => {
    try {
      const r = await fetch(`${API}/auth/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh_token }) });
      if (!r.ok) return false;
      const t = await r.json(); setSession({ ...s, access_token: t.access_token, refresh_token: t.refresh_token }); return true;
    } catch { return false; } finally { setTimeout(() => { refreshing = null; }, 0); }
  })();
  return refreshing;
}

export const newKey = () => 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

export type Query = Record<string, string | number | undefined>;
/** `file` sends the raw bytes of a picture as the body (the API's photo uploads). */
export async function api<T = any>(path: string, o: { method?: string; body?: unknown; file?: Blob; query?: Query; idempotent?: string; auth?: boolean } = {}): Promise<T> {
  const method = (o.method ?? (o.body || o.file ? 'POST' : 'GET')).toUpperCase();
  const qs = o.query ? '?' + Object.entries(o.query).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join('&') : '';
  // a server that never answers must not leave a page loading for ever: give up after a while and say so
  const send = () => { const stop = new AbortController(); const timer = setTimeout(() => stop.abort(), o.file ? 90_000 : 25_000); return fetch(`${API}${path}${qs}`, { signal: stop.signal,
    method: o.method ?? (o.body || o.file ? 'POST' : 'GET'),
    headers: { 'Content-Type': o.file ? o.file.type || 'application/octet-stream' : 'application/json', ...(o.auth !== false && getSession() ? { Authorization: `Bearer ${getSession()!.access_token}` } : {}), ...(o.idempotent ? { 'Idempotency-Key': o.idempotent } : {}) },
    body: o.file ?? (o.body ? JSON.stringify(o.body) : undefined),
  }).catch((e) => { throw e?.name === 'AbortError' ? new ApiError(0, 'TIMEOUT', 'The server is taking too long to answer. Please try again in a minute.') : new ApiError(0, 'NETWORK', 'No connection to the server. Check your internet and try again.'); }).finally(() => clearTimeout(timer)); };
  let res = await send();
  if (res.status === 401 && o.auth !== false && getSession() && (await refresh())) res = await send();
  if (res.status === 401 && o.auth !== false && getSession()) { setSession(null); if (typeof window !== 'undefined') window.location.href = '/login'; }
  if (res.status === 204) { if (method !== 'GET') clearCache(); return undefined as T; }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    // a gateway or proxy error page is not from our API (no JSON error): say it plainly instead of "Request failed (502)"
    if (res.status >= 500 && !data?.error) throw new ApiError(res.status, 'UNAVAILABLE', 'The server is not available right now. Please try again in a few minutes.');
    throw new ApiError(res.status, data?.error?.code ?? 'ERROR', data?.error?.message ?? `Request failed (${res.status})`);
  }
  if (method !== 'GET') clearCache();     // the data changed: whatever was cached may be out of date
  return data as T;
}

/** Fetches a file that needs the sign-in (a document download) and hands back its bytes. */
export async function apiBlob(path: string): Promise<Blob> {
  const get = () => fetch(`${API}${path}`, { headers: getSession() ? { Authorization: `Bearer ${getSession()!.access_token}` } : {} }).catch(() => { throw new ApiError(0, 'NETWORK', 'No connection to the server. Check your internet and try again.'); });
  let res = await get();
  if (res.status === 401 && getSession() && (await refresh())) res = await get();
  if (!res.ok) { const d = await res.json().catch(() => ({})); throw new ApiError(res.status, d?.error?.code ?? 'ERROR', d?.error?.message ?? `Request failed (${res.status})`); }
  return res.blob();
}

export const ROLE_HOME: Record<string, string> = { customer: '/market', retailer: '/shop', distributor: '/dist', employee: '/dist', admin: '/admin' };
const NO_WEB = 'This account type is not available on the website yet. Please use the AAYME app.';
/** Keeps the session of a sign-in answer and returns the role. Roles without a web area are refused. */
export function openSession(s: Session): string {
  if (!ROLE_HOME[s.role]) throw new ApiError(403, 'WRONG_ROLE', NO_WEB);
  setSession(s);
  return s.role;
}
/** Signs in with phone + password and returns the role, so the site can open the right area. */
export async function login(phone: string, password: string, totp?: string): Promise<string> {
  return openSession(await api<Session>('/auth/login', { body: { phone, password, ...(totp ? { totp } : {}) }, auth: false }));
}
/** Browsing (home, stores, products, search) works for anyone; a signed-in customer's own saved place and pinned store are used. */
export const browsePath = (): string => (getSession()?.role === 'customer' ? '/customer' : '/browse');
/** A page to return to after signing in: only a path on this site. */
export const safeNext = (v: string | null): string | null => (v && v.startsWith('/') && !v.startsWith('//') && !v.startsWith('/\\') ? v : null);
export const logout = () => { setSession(null); clearCart(); window.location.href = '/login'; };
export const mediaUrl = (p?: string | null) => (p ? (p.startsWith('http') ? p : `${API_URL}${p}`) : null);

export const inr = (v: string | number | null | undefined) => '₹' + Number(v ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const unitFor = (p: { price: string | number; tiers?: { min_qty: number; price: string | number }[] }, qty: number) => {
  const t = [...(p.tiers ?? [])].filter((x) => qty >= x.min_qty).sort((a, b) => b.min_qty - a.min_qty)[0];
  return Number(t ? t.price : p.price);
};

/** Redirects to the sign-in page unless someone with one of these roles is signed in. */
export function allowed(roles: string[]): boolean { const s = getSession(); return !!s && roles.includes(s.role); }

/** The Android app's Play Store page; empty until the app is published there (the links are then hidden). */
export const PLAY_URL = process.env.NEXT_PUBLIC_PLAY_URL ?? '';
export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? '';
export const SUPPORT_PHONE = process.env.NEXT_PUBLIC_SUPPORT_PHONE ?? '';
export const COMPANY = process.env.NEXT_PUBLIC_COMPANY_NAME || 'AAYME';
