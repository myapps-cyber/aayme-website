'use client';
import { useSyncExternalStore } from 'react';
import { api, getSession } from './api';

/**
 * Where the shopper is, for finding stores near them. Either a position (the browser's location) or just a pincode they typed.
 * Kept in this browser; works with or without an account.
 */
export interface Place { lat?: number; lng?: number; pincode?: string }
const KEY = 'aayme.place';
let cur: Place | null | undefined;
const subs = new Set<() => void>();
const read = (): Place | null => {
  if (cur !== undefined) return cur;
  if (typeof window === 'undefined') return null;
  try { cur = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { cur = null; }
  return cur ?? null;
};
const write = (p: Place | null) => { cur = p; if (p) localStorage.setItem(KEY, JSON.stringify(p)); else localStorage.removeItem(KEY); subs.forEach((f) => f()); };

/** The chosen place, or null when none has been chosen yet. */
export const usePlace = (): Place | null => useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, read, () => null);
/** The place as query parameters for the browse API (nothing when no place is chosen). */
export const placeQuery = (p: Place | null): Record<string, string | number> => (!p ? {} : { ...(p.lat != null && p.lng != null ? { lat: p.lat, lng: p.lng } : {}), ...(p.pincode ? { pincode: p.pincode } : {}) });

export const setPincode = (pincode: string) => write({ pincode });
export const clearPlace = () => write(null);
const round6 = (n: number) => Math.round(n * 1e6) / 1e6;
/** Asks the browser for the position (it may ask the shopper for permission). Resolves false when it is not allowed. */
export const locateMe = () => new Promise<boolean>((done) => {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return done(false);
  navigator.geolocation.getCurrentPosition((g) => {
    const p = { lat: round6(g.coords.latitude), lng: round6(g.coords.longitude) };
    write({ ...p, pincode: read()?.pincode });
    if (getSession()?.role === 'customer') api('/customer/me', { method: 'PUT', body: p }).catch(() => {});   // a signed-in customer keeps it for next time
    done(true);
  }, () => done(false), { timeout: 10000, maximumAge: 600000 });
});
