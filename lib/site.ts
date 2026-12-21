/** The public address of this website (links, canonical tags, the sitemap and structured data). */
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.NODE_ENV === 'production' ? 'https://aayme.com' : 'http://localhost:3200')).replace(/\/$/, '');
export const SITE_NAME = process.env.NEXT_PUBLIC_COMPANY_NAME || 'AAYME';
export const SITE_DESCRIPTION = 'Customers order from nearby stores. Retailers run an online store and order wholesale from their distributors, with live prices, offers and delivery tracking.';
/** The company's real social and directory pages (comma-separated in NEXT_PUBLIC_SAME_AS): these tie the site to the same business elsewhere. */
export const SAME_AS = (process.env.NEXT_PUBLIC_SAME_AS ?? '').split(',').map((s) => s.trim()).filter((s) => /^https:\/\//.test(s));
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? '';
export const CONTACT_PHONE = process.env.NEXT_PUBLIC_SUPPORT_PHONE ?? '';
/** Postal address of the business, only when all the parts are set (NEXT_PUBLIC_ADDRESS_STREET / _CITY / _STATE / _PINCODE). */
const A = { street: process.env.NEXT_PUBLIC_ADDRESS_STREET ?? '', city: process.env.NEXT_PUBLIC_ADDRESS_CITY ?? '', state: process.env.NEXT_PUBLIC_ADDRESS_STATE ?? '', pin: process.env.NEXT_PUBLIC_ADDRESS_PINCODE ?? '' };
export const ADDRESS = A.city && A.state ? { '@type': 'PostalAddress', ...(A.street && { streetAddress: A.street }), addressLocality: A.city, addressRegion: A.state, ...(A.pin && { postalCode: A.pin }), addressCountry: 'IN' } : null;
