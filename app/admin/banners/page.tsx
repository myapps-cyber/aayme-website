'use client';
import { Shell } from '@/components/Shell';
import { BannerManager } from '@/components/BannerManager';

export default function Page() { return <Shell roles={['admin']}><BannerManager admin /></Shell>; }
