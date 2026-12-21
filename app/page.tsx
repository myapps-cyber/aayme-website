import type { Metadata } from 'next';
import Market from './market/page';
import { ADDRESS, CONTACT_EMAIL, CONTACT_PHONE, SAME_AS, SITE, SITE_DESCRIPTION, SITE_NAME } from '@/lib/site';

export const metadata: Metadata = { alternates: { canonical: '/', types: { 'text/markdown': '/index.md' } } };

const graph = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization', '@id': `${SITE}/#organization`, name: SITE_NAME, url: SITE, logo: `${SITE}/logo.png`, image: `${SITE}/og-image.png`,
      description: SITE_DESCRIPTION, areaServed: { '@type': 'Country', name: 'India' },
      ...(CONTACT_EMAIL && { email: CONTACT_EMAIL }), ...(CONTACT_PHONE && { telephone: CONTACT_PHONE }),
      ...((CONTACT_EMAIL || CONTACT_PHONE) && { contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', ...(CONTACT_EMAIL && { email: CONTACT_EMAIL }), ...(CONTACT_PHONE && { telephone: CONTACT_PHONE }), availableLanguage: ['en', 'hi'] } }),
      ...(ADDRESS && { address: ADDRESS }),
      ...(SAME_AS.length && { sameAs: SAME_AS }),
    },
    {
      '@type': 'WebSite', '@id': `${SITE}/#website`, url: SITE, name: SITE_NAME, description: SITE_DESCRIPTION, inLanguage: 'en-IN', publisher: { '@id': `${SITE}/#organization` },
      potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${SITE}/market?q={search_term_string}` }, 'query-input': 'required name=search_term_string' },
    },
  ],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graph).replace(/</g, '\\u003c') }} />
      <h1 className="sr-only">AAYME: order from local stores and distributors near you</h1>
      <Market />
    </>
  );
}
