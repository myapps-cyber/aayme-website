/** A readable address part for a product name: "Basmati Rice 25kg" -> "basmati-rice-25kg". The id after it is what identifies the product. */
export const slugify = (s: string): string => (s ?? '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/g, '') || 'item';
/** Wholesale shop product, like amazon: /product/basmati-rice-25kg/8 */
export const shopProductPath = (p: { id: number; display_name?: string; name?: string }) => `/product/${slugify(p.display_name ?? p.name ?? '')}/${p.id}`;
/** A store's product for customers: /item/basmati-rice-25kg/<store id>/<product id> */
export const itemPath = (storeId: number, p: { id: number; name?: string; display_name?: string }) => `/item/${slugify(p.name ?? p.display_name ?? '')}/${storeId}/${p.id}`;
