'use client';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** A QR code for a text (a UPI payment link, a store link). */
export function Qr({ text, size = 220, label }: { text: string; size?: number; label: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => { let off = false; QRCode.toDataURL(text, { width: size * 2, margin: 1 }).then((u) => { if (!off) setSrc(u); }).catch(() => {}); return () => { off = true; }; }, [text, size]);
  return src ? <img src={src} width={size} height={size} alt={label} style={{ background: '#fff', padding: 8, borderRadius: 12 }} /> : <div className="skel" style={{ width: size, height: size }} aria-label="Loading code" />;
}
