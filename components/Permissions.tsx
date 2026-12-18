'use client';

export interface CatalogItem { key: string; label: string; help?: string }

/** A list of on/off switches driven by a catalog the server sends (so new permissions appear without a website update). */
export function PermissionToggles({ catalog, value, onChange, locked = false }: { catalog: CatalogItem[]; value: string[]; onChange: (next: string[]) => void; locked?: boolean }) {
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {catalog.map((c) => (
        <label key={c.key} className="check" style={{ alignItems: 'flex-start' }}>
          <input type="checkbox" checked={value.includes(c.key)} disabled={locked} onChange={(e) => onChange(e.target.checked ? [...new Set([...value, c.key])] : value.filter((k) => k !== c.key))} />
          <span><b>{c.label}</b>{c.help ? <><br /><span className="muted small">{c.help}</span></> : null}</span>
        </label>
      ))}
    </div>
  );
}
