'use client';
import { useEffect } from 'react';
import { API_URL } from '@/lib/api';

/**
 * Offers read-only tools to an AI agent running in the browser (WebMCP: navigator.modelContext.registerTool).
 * Only public information is exposed: the same store and product search anyone can do without signing in.
 * Browsers without WebMCP simply skip this.
 */
export function WebMcp() {
  useEffect(() => {
    const mc = (navigator as any).modelContext;
    if (!mc?.registerTool) return;
    const text = (v: unknown) => ({ content: [{ type: 'text', text: typeof v === 'string' ? v : JSON.stringify(v) }] });
    const tools = [
      {
        name: 'search_products_and_stores',
        description: 'Search AAYME for products and local stores. Returns matching items with the store that sells them and the price. Public data; no sign-in needed.',
        inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'What to look for, for example "basmati rice"' }, pincode: { type: 'string', description: 'Optional 6-digit Indian pincode to look near' } }, required: ['query'] },
        async execute({ query, pincode }: { query: string; pincode?: string }) {
          const qs = new URLSearchParams({ q: String(query ?? '').slice(0, 80), ...(pincode && /^\d{6}$/.test(pincode) ? { pincode } : {}) });
          const r = await fetch(`${API_URL}/api/v1/browse/search?${qs}`);
          return text(r.ok ? await r.json() : `The search failed (HTTP ${r.status})`);
        },
      },
      {
        name: 'get_aayme_info',
        description: 'What AAYME is, who it is for, and the main pages of the website.',
        inputSchema: { type: 'object', properties: {} },
        async execute() {
          return text({ name: 'AAYME', about: 'Marketplace for local commerce in India: customers order from nearby stores; retailers order wholesale from distributors.', pages: { home: '/', business: '/business', about: '/about', contact: '/contact', terms: '/terms', register: '/register', login: '/login' }, llms_txt: '/llms.txt' });
        },
      },
    ];
    const done: any[] = [];
    for (const t of tools) { try { done.push(mc.registerTool(t)); } catch { /* already registered, or refused */ } }
    return () => { for (const d of done) { try { d?.unregister?.(); } catch { /* ignore */ } } };
  }, []);
  return null;
}
