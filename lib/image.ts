/** Shrinks a chosen picture before upload (the API takes up to 4 MB). With `ratio` (width / height) the middle is cropped to that shape. */
export async function shrink(file: File, ratio?: number, maxWidth = 1600): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((ok, bad) => { img.onload = () => ok(); img.onerror = () => bad(new Error('This file is not a picture the browser can open.')); img.src = url; });
    let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
    if (ratio) {
      if (sw / sh > ratio) { const w = sh * ratio; sx = (sw - w) / 2; sw = w; } else { const h = sw / ratio; sy = (sh - h) / 2; sh = h; }
    }
    const scale = Math.min(1, maxWidth / sw);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(sw * scale)); c.height = Math.max(1, Math.round(sh * scale));
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);     // a transparent PNG must not turn black as JPEG
    g.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return await new Promise<Blob>((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error('The picture could not be prepared.'))), 'image/jpeg', 0.85));
  } finally { URL.revokeObjectURL(url); }
}
export const BANNER_RATIO = 16 / 5;
