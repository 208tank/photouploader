export function rotateImage(blob: Blob, degrees: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new window.Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) { resolve(blob); return; }
      
      const rad = (degrees * Math.PI) / 180;
      const sin = Math.abs(Math.sin(rad));
      const cos = Math.abs(Math.cos(rad));
      canvas.width = Math.round(img.width * cos + img.height * sin);
      canvas.height = Math.round(img.width * sin + img.height * cos);
      
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(rad);
      ctx.drawImage(img, -img.width / 2, -img.height / 2);
      
      canvas.toBlob((result) => {
        URL.revokeObjectURL(url);
        resolve(result ?? blob);
      }, 'image/jpeg', 0.92);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(blob);
    };
    img.src = url;
  });
}

export function createThumbnailUrl(blob: Blob | null | undefined): string {
  if (!blob) return '';
  return URL.createObjectURL(blob);
}

/** Longest side of a photo in the report: about 4 MP, sharp across a printed page. */
export const REPORT_MAX_PX = 2048;
const REPORT_QUALITY = 0.85;
const KEEP_BYTES = 1.2e6;

/**
 * Size a photo for the report (automatic): one already small enough (longest side <= 2048 px and <= 1.2 MB, JPEG or
 * PNG) is kept as it is; a bigger one is scaled to 2048 px on its longest side and saved as JPEG at 85 %. Graphics
 * with transparency stay PNG. Camera rotation (EXIF) is applied. Returns null when the browser can't read the image,
 * so the caller keeps the original.
 */
export async function compressForReport(blob: Blob): Promise<{ blob: Blob; width: number; height: number; changed: boolean } | null> {
  if (!blob || !/^image\//i.test(blob.type || '')) return null;
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch { return null; }
  const w = bmp.width, h = bmp.height, L = Math.max(w, h), jpg = /jpe?g/i.test(blob.type), png = /png/i.test(blob.type);
  if (L <= REPORT_MAX_PX && blob.size <= KEEP_BYTES && (jpg || png)) { bmp.close(); return { blob, width: w, height: h, changed: false }; }
  const k = Math.min(1, REPORT_MAX_PX / L), cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
  let type = 'image/jpeg';
  if (!jpg) {
    try {
      const t = document.createElement('canvas'); t.width = t.height = 48;
      const x = t.getContext('2d'); x?.drawImage(bmp, 0, 0, 48, 48);
      const d = x?.getImageData(0, 0, 48, 48).data;
      if (d) for (let i = 3; i < d.length; i += 4) if ((d[i] ?? 255) < 250) { type = 'image/png'; break; }
    } catch { /* keep JPEG */ }
  }
  const c = document.createElement('canvas'); c.width = cw; c.height = ch;
  const g = c.getContext('2d');
  if (!g) { bmp.close(); return null; }
  if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, cw, ch); }
  g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, cw, ch); bmp.close();
  const out = await new Promise<Blob | null>((r) => c.toBlob(r, type, REPORT_QUALITY));
  if (!out || (out.size >= blob.size && L <= REPORT_MAX_PX)) return { blob, width: w, height: h, changed: false };
  return { blob: out, width: cw, height: ch, changed: true };
}

export const formatMB = (n: number): string => (n / 1048576).toFixed(n < 1048576 ? 2 : 1) + ' MB';
