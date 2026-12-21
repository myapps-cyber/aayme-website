/** The public address of this website (links, canonical tags, the sitemap and structured data). */
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.NODE_ENV === 'production' ? 'https://aayme.com' : 'http://localhost:3200')).replace(/\/$/, '');
export const SITE_NAME = process.env.NEXT_PUBLIC_COMPANY_NAME || 'AAYME';
export const SITE_DESCRIPTION = 'Customers order from nearby stores. Retailers run an online store and order wholesale from their distributors, with live prices, offers and delivery tracking.';
/** The company's real social and directory pages (comma-separated in NEXT_PUBLIC_SAME_AS): these tie the site to the same business elsewhere. */
export const SAME_AS = (process.env.NEXT_PUBLIC_SAME_AS ?? '').split(',').map((s) => s.trim()).filter((s) => /^https:\/\//.test(s));
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? '';
export const CONTACT_PHONE = process.env.NEXT_PUBLIC_SUPPORT_PHONE ?? '';
