'use client';
import { useSyncExternalStore } from 'react';

/** A customer's basket. It belongs to one store: adding from another store starts a new basket. Saved in this browser. */
export interface CartLine { product_id: number; name: string; price: number; unit: string; image_url?: string | null; qty: number; max: number }
export interface Cart { store_id: number | null; store_name: string; lines: CartLine[] }

const KEY = 'aayme.basket';
const EMPTY: Cart = { store_id: null, store_name: '', lines: [] };
let cart: Cart | null = null;
const subs = new Set<() => void>();
const read = (): Cart => {
  if (cart) return cart;
  if (typeof window === 'undefined') return EMPTY;
  try { cart = JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? EMPTY; } catch { cart = EMPTY; }
  return cart!;
};
const set = (c: Cart) => { cart = c; localStorage.setItem(KEY, JSON.stringify(c)); subs.forEach((f) => f()); };

export const useCart = (): Cart => useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, read, () => EMPTY);
export const cartCount = (c: Cart) => c.lines.reduce((n, l) => n + l.qty, 0);
export const cartTotal = (c: Cart) => c.lines.reduce((t, l) => t + l.price * l.qty, 0);
export const cartQty = (c: Cart, storeId: number, productId: number) => (c.store_id === storeId ? c.lines.find((l) => l.product_id === productId)?.qty ?? 0 : 0);
export const clearCart = () => set(EMPTY);

/** Sets a product's quantity (0 removes it). Asks before throwing away a basket from another store. */
export function setCartQty(store: { id: number; name: string }, p: { id: number; name: string; price: number | string; unit: string; image_url?: string | null; stock_qty?: number }, qty: number) {
  let cur = read();
  if (cur.store_id !== null && cur.store_id !== store.id && cur.lines.length) {
    if (!window.confirm(`Your basket has items from ${cur.store_name}. Clear it and add from ${store.name}?`)) return;
    cur = EMPTY;
  }
  const max = p.stock_qty || 99;
  const line = { product_id: p.id, name: p.name, price: Number(p.price), unit: p.unit, image_url: p.image_url ?? null, qty: Math.min(qty, max), max };
  const at = cur.lines.findIndex((l) => l.product_id === p.id);
  const lines = at < 0 ? (qty > 0 ? [...cur.lines, line] : cur.lines) : qty > 0 ? cur.lines.map((l, i) => (i === at ? line : l)) : cur.lines.filter((_, i) => i !== at);
  set(lines.length ? { store_id: store.id, store_name: store.name, lines } : EMPTY);
}
