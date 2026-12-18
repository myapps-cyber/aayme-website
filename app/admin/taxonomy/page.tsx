'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Shell, useFlash } from '@/components/Shell';

type Item = { id: number; name: string; status: string; parent_id: number | null; products: number };

export default function Taxonomy() {
  const [kind, setKind] = useState<'categories' | 'brands'>('categories');
  const [items, setItems] = useState<Item[] | null>(null);
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState<number | null>(null);
  const [flashNode, flash] = useFlash();
  const isCat = kind === 'categories';

  const load = useCallback(() => { setItems(null); api(`/admin/${kind}`).then((r) => setItems(r.items)).catch((e) => { flash(e.message, true); setItems([]); }); }, [kind]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    try { await api(`/admin/${kind}`, { body: { name: name.trim(), ...(isCat && parentId ? { parent_id: parentId } : {}) } }); setName(''); flash(isCat ? (parentId ? 'Sub-category added' : 'Category added') : 'Brand added'); load(); }
    catch (err: any) { flash(err.message, true); }
  }
  async function status(id: number, s: string) {
    try { await api(`/admin/${kind}/${id}`, { method: 'PUT', body: { status: s } }); load(); } catch (err: any) { flash(err.message, true); }
  }

  const list = items ?? [];
  const byId = new Map(list.map((i) => [i.id, i]));
  const ordered: { item: Item; depth: number }[] = [];
  if (isCat) {
    const walk = (parent: number | null, depth: number) => list.filter((i) => (i.parent_id ?? null) === parent).forEach((i) => { ordered.push({ item: i, depth }); if (depth < 6) walk(i.id, depth + 1); });
    walk(null, 0);
    list.filter((i) => i.parent_id && !byId.has(i.parent_id) && !ordered.some((o) => o.item.id === i.id)).forEach((i) => ordered.push({ item: i, depth: 0 }));
  } else list.forEach((i) => ordered.push({ item: i, depth: 0 }));
  const active = list.filter((i) => i.status !== 'retired');

  return (
    <Shell roles={['admin']}>
      <h2 style={{ margin: '20px 0 12px' }}>Categories & brands</h2>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button className={`chip ${isCat ? 'on' : ''}`} onClick={() => { setKind('categories'); setParentId(null); }}>Categories</button>
        <button className={`chip ${!isCat ? 'on' : ''}`} onClick={() => setKind('brands')}>Brands</button>
      </div>
      {flashNode}
      <form onSubmit={add} className="box" style={{ display: 'grid', gap: 10, marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <input className="input" required value={name} onChange={(e) => setName(e.target.value)} placeholder={`New ${isCat ? (parentId ? 'sub-category' : 'category') : 'brand'}`} />
          <button className="btn sm">Add</button>
        </div>
        {isCat && !!active.length && (
          <>
            <div className="muted small">Add under (Top level for a main category):</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className={`chip ${parentId === null ? 'on' : ''}`} onClick={() => setParentId(null)}>Top level</button>
              {active.map((c) => <button type="button" key={c.id} className={`chip ${parentId === c.id ? 'on' : ''}`} onClick={() => setParentId(c.id)}>{c.name}</button>)}
            </div>
          </>
        )}
      </form>
      {!items ? <div className="skel" style={{ height: 100 }} /> : !ordered.length ? <div className="box muted">Nothing yet.</div> : (
        <div style={{ display: 'grid', gap: 8 }}>
          {ordered.map(({ item: i, depth }) => (
            <div key={i.id} className="box" style={{ marginLeft: Math.min(depth, 4) * 18, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 160 }}><b>{depth ? '↳ ' : ''}{i.name}</b><div className="muted small">{i.products} products</div></div>
              <span className={`tag ${i.status === 'active' ? 'ok' : i.status === 'pending' ? 'warn' : 'bad'}`}>{i.status}</span>
              {i.status === 'pending' && <button className="btn sm" onClick={() => status(i.id, 'active')}>Approve</button>}
              {i.status !== 'retired' && <button className="btn ghost sm" onClick={() => { if (confirm(`Retire ${i.name}? It will no longer be offered.`)) status(i.id, 'retired'); }}>Retire</button>}
              {i.status === 'retired' && <button className="btn ghost sm" onClick={() => status(i.id, 'active')}>Restore</button>}
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}
