/*
 * The website's data cache (stale-while-revalidate). A page that was open a moment ago shows its data at once and refreshes quietly;
 * the same request made by several components at the same time is sent once. Rules that keep it safe:
 *  - entries belong to the signed-in person (their id is part of the key), so one person never sees another's data;
 *  - everything is thrown away when the session changes (sign-in, sign-out, a forced sign-out) and after any change made to the data
 *    (a POST/PUT/PATCH/DELETE), so a screen never shows what it just changed in its old state;
 *  - it lives in memory only (nothing private is written to the disk of the browser).
 */
export const STALE_MS = 20_000;       // fresh for this long: shown without asking the server again
const MAX_AGE_MS = 10 * 60_000;       // never shown after this, even while refreshing
const MAX_ENTRIES = 200;

interface Entry { data: unknown; at: number }
const store = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();
const listeners = new Set<() => void>();

export const cacheKey = (user: number | null | undefined, path: string, query: unknown) => `${user ?? 'anon'}|${path}|${JSON.stringify(query ?? {})}`;

export function readCache<T>(key: string): { data: T; fresh: boolean } | null {
  const e = store.get(key);
  if (!e) return null;
  const age = Date.now() - e.at;
  if (age > MAX_AGE_MS) { store.delete(key); return null; }
  return { data: e.data as T, fresh: age < STALE_MS };
}
export function writeCache(key: string, data: unknown) {
  if (store.size >= MAX_ENTRIES) store.delete(store.keys().next().value as string);   // the oldest goes first
  store.set(key, { data, at: Date.now() });
}
/** One request per key at a time: callers that arrive while it is running share its answer. */
export function dedupe<T>(key: string, run: () => Promise<T>): Promise<T> {
  const cur = inflight.get(key) as Promise<T> | undefined;
  if (cur) return cur;
  const p = run().finally(() => { inflight.delete(key); });
  inflight.set(key, p);
  return p;
}
/** Forget everything (sign-in, sign-out, a change was made) and tell mounted screens to look again. */
export function clearCache() { store.clear(); inflight.clear(); listeners.forEach((f) => f()); }
export const onCacheCleared = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
