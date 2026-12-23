'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, getSession, Query } from './api';
import { cacheKey, dedupe, onCacheCleared, readCache, writeCache } from './cache';

/**
 * Loads a GET path, again whenever the path or query changes. A null path loads nothing. `reload()` refreshes without blanking.
 * Data already loaded for the same person and the same request is shown at once and refreshed in the background when it is older than
 * a few seconds (see lib/cache.ts); it is also refreshed when the tab is opened again and after any change made through api().
 */
export function useGet<T = any>(path: string | null, query?: Query) {
  const user = getSession()?.id ?? null;
  const key = path ? cacheKey(user, path, query) : '';
  const [data, setData] = useState<T | null>(() => (key ? readCache<T>(key)?.data ?? null : null));
  const [error, setError] = useState<ApiError | null>(null);
  const [tick, setTick] = useState(0);
  const forced = useRef(false);
  const shown = useRef('');

  useEffect(() => {
    if (!path) return;
    let off = false;
    const hit = readCache<T>(key);
    if (shown.current !== key) { setData(hit ? hit.data : null); setError(null); shown.current = key; }   // other data: never show the old one as this one
    if (hit?.fresh && !forced.current) return;
    forced.current = false;
    dedupe(key, () => api<T>(path, { query })).then((d) => { writeCache(key, d); if (!off) { setData(d as T); setError(null); } }).catch((e) => { if (!off) setError(e); });
    return () => { off = true; };
  }, [key, tick]);  // eslint-disable-line react-hooks/exhaustive-deps

  // after a change (or a sign-in/out) look again; when the tab comes back, refresh anything older than the fresh period
  useEffect(() => {
    const again = () => setTick((n) => n + 1);
    const seen = () => { if (document.visibilityState === 'visible' && key && !readCache(key)?.fresh) again(); };
    document.addEventListener('visibilitychange', seen);
    const off = onCacheCleared(again);
    return () => { document.removeEventListener('visibilitychange', seen); off(); };
  }, [key]);

  const reload = useCallback(() => { forced.current = true; setTick((n) => n + 1); }, []);
  return { data, error, reload };
}

export function useDebounced<T>(v: T, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return d;
}

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;
/** The position now (the browser asks for permission if it has to). Null when it is not allowed. */
export const askPlace = () => new Promise<{ lat: number; lng: number } | null>((done) => {
  if (!navigator.geolocation) return done(null);
  navigator.geolocation.getCurrentPosition((p) => done({ lat: round6(p.coords.latitude), lng: round6(p.coords.longitude) }), () => done(null), { timeout: 10000, maximumAge: 600000 });
});

/** A customer's position, asked at most once per visit. Null until (and unless) it is allowed. */
export function usePlace() {
  const [place, setPlace] = useState<{ lat: number; lng: number } | null>(null);
  useEffect(() => {
    const saved = sessionStorage.getItem('aayme.place');
    if (saved !== null) { try { const p = JSON.parse(saved); if (p) setPlace(p); } catch { /* ignore */ } return; }
    sessionStorage.setItem('aayme.place', 'null');   // asked: do not ask again on every page
    askPlace().then((p) => {
      if (!p) return;
      sessionStorage.setItem('aayme.place', JSON.stringify(p)); setPlace(p);
      api('/customer/me', { method: 'PUT', body: p }).catch(() => {});
    });
  }, []);
  return place;
}
