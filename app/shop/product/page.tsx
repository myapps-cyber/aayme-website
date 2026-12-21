'use client';
import { Suspense } from 'react';
import { ShopProductPage } from '@/components/ShopProductPage';

/** The old address (/shop/product?id=8): shows the product and rewrites the address to /product/<name>/<id>. */
export default function Page() { return <Suspense fallback={null}><ShopProductPage /></Suspense>; }
