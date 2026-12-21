'use client';
import { Suspense } from 'react';
import { ItemFrame, ItemPage } from '@/components/ItemPage';

/** The old address (/market/product?store=&id=): shows the product and rewrites the address to /item/<name>/<store>/<id>. */
export default function Page() { return <ItemFrame><Suspense fallback={null}><ItemPage /></Suspense></ItemFrame>; }
