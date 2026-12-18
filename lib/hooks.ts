'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, Query } from './api';

/** Loads a GET path, again whenever the path or query changes. A null path loads nothing. `reload()` refreshes without blanking. */
export function useGet<T = any>(path: string | null, query?: Query) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [tick, setTick] = useState(0);
  const key = path ? `${path}|${JSON.stringify(query ?? {})}` : '';
  const last = useRef('');
  useEffect(() => {
    if (!path) return;
    let off = false;
    if (last.current !== key) { setData(null); setError(null); last.current = key; }   // other data: never show the old one as this one
    api<T>(path, { query }).then((d) => { if (!off) { setData(d); setError(null); } }).catch((e) => { if (!off) setError(e); });
    return () => { off = true; };
  }, [key, tick]);  // eslint-disable-line react-hooks/exhaustive-deps
  const reload = useCallback(() => setTick((n) => n + 1), []);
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
