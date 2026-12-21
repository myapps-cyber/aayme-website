'use client';
import { Suspense } from 'react';
import { ItemFrame, ItemPage } from '@/components/ItemPage';

export default function Page() { return <ItemFrame><Suspense fallback={null}><ItemPage /></Suspense></ItemFrame>; }
