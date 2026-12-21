'use client';
import { Suspense } from 'react';
import { ShopProductPage } from '@/components/ShopProductPage';

export default function Page() { return <Suspense fallback={null}><ShopProductPage /></Suspense>; }
