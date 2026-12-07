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

/** Picture compression choices for the exported report, like Word's "Compress Pictures". */
export type CompressionLevel = 'high' | 'print' | 'web' | 'email';

export interface CompressionPreset {
  id: CompressionLevel;
  label: string;
  description: string;
  maxPx: number;
  quality: number;
  /** Photos at or under this size and maxPx are kept untouched. */
  keepBytes: number;
}

export const COMPRESSION_PRESETS: CompressionPreset[] = [
  { id: 'high', label: 'High quality', description: 'Full detail, up to 2048 px. Best for zooming in on defects.', maxPx: REPORT_MAX_PX, quality: REPORT_QUALITY, keepBytes: KEEP_BYTES },
  { id: 'print', label: 'Print', description: 'Up to 1600 px. Looks sharp on a printed page.', maxPx: 1600, quality: 0.8, keepBytes: 600e3 },
  { id: 'web', label: 'Screen', description: 'Up to 1024 px. Good for reading on screen.', maxPx: 1024, quality: 0.75, keepBytes: 250e3 },
  { id: 'email', label: 'Email', description: 'Up to 640 px. Smallest file, easy to email.', maxPx: 640, quality: 0.7, keepBytes: 100e3 },
];

export const DEFAULT_COMPRESSION: CompressionLevel = 'high';

export const getPreset = (level?: CompressionLevel | null): CompressionPreset =>
  COMPRESSION_PRESETS.find((p) => p.id === level) ?? COMPRESSION_PRESETS[0]!;

/**
 * Size a photo for the report. With the default ('high') level: one already small enough (longest side <= 2048 px
 * and <= 1.2 MB, JPEG or PNG) is kept as it is; a bigger one is scaled to 2048 px on its longest side and saved as
 * JPEG at 85 %. Other levels use a smaller size and quality (see COMPRESSION_PRESETS). Graphics with transparency
 * stay PNG. Camera rotation (EXIF) is applied. Returns null when the browser can't read the image, so the caller
 * keeps the original.
 */
export async function compressForReport(blob: Blob, level: CompressionLevel = DEFAULT_COMPRESSION): Promise<{ blob: Blob; width: number; height: number; changed: boolean } | null> {
  if (!blob || !/^image\//i.test(blob.type || '')) return null;
  const { maxPx, quality, keepBytes } = getPreset(level);
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch { return null; }
  const w = bmp.width, h = bmp.height, L = Math.max(w, h), jpg = /jpe?g/i.test(blob.type), png = /png/i.test(blob.type);
  if (L <= maxPx && blob.size <= keepBytes && (jpg || png)) { bmp.close(); return { blob, width: w, height: h, changed: false }; }
  const k = Math.min(1, maxPx / L), cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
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
  const out = await new Promise<Blob | null>((r) => c.toBlob(r, type, quality));
  if (!out || (out.size >= blob.size && L <= maxPx)) return { blob, width: w, height: h, changed: false };
  return { blob: out, width: cw, height: ch, changed: true };
}

export const formatMB = (n: number): string => (n / 1048576).toFixed(n < 1048576 ? 2 : 1) + ' MB';

/**
 * Estimate the photo bytes in the report at every compression level. Compresses a sample of up to `sampleSize`
 * photos (spread across the session) and scales by the photo count, so the dialog stays quick on big sessions.
 * Calls onProgress with partial results as each level finishes.
 */
export async function estimateCompressedSizes(
  blobs: Blob[],
  onProgress?: (sizes: Partial<Record<CompressionLevel, number>>, exact: boolean) => void,
  sampleSize = 12,
): Promise<{ sizes: Record<CompressionLevel, number>; exact: boolean }> {
  const n = blobs.length;
  const step = n > sampleSize ? n / sampleSize : 1;
  const sample: Blob[] = [];
  for (let i = 0; i < n && sample.length < sampleSize; i++) {
    const b = blobs[Math.floor(i * step)];
    if (b) sample.push(b);
  }
  const exact = sample.length === n;
  const scale = sample.length ? n / sample.length : 0;
  const sizes: Partial<Record<CompressionLevel, number>> = {};
  for (const preset of COMPRESSION_PRESETS) {
    let total = 0;
    for (const b of sample) total += (await compressForReport(b, preset.id))?.blob.size ?? b.size;
    sizes[preset.id] = Math.round(total * scale);
    onProgress?.({ ...sizes }, exact);
  }
  return { sizes: sizes as Record<CompressionLevel, number>, exact };
}

/** A crop, as fractions (0-1) of the image's width and height. */
export interface CropRect { x: number; y: number; w: number; h: number }

/**
 * Crop an image. Camera rotation (EXIF) is applied first, matching what's shown on screen.
 * PNG stays PNG (keeps transparency); everything else is saved as JPEG at 92 %.
 */
export async function cropImage(blob: Blob, rect: CropRect): Promise<{ blob: Blob; width: number; height: number }> {
  const bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const x0 = Math.round(clamp(rect.x) * bmp.width), y0 = Math.round(clamp(rect.y) * bmp.height);
  const x1 = Math.round(clamp(rect.x + rect.w) * bmp.width), y1 = Math.round(clamp(rect.y + rect.h) * bmp.height);
  const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (!g) { bmp.close(); throw new Error('Canvas not available'); }
  const png = /png/i.test(blob.type || '');
  if (!png) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }
  g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, x0, y0, w, h, 0, 0, w, h);
  bmp.close();
  const out = await new Promise<Blob | null>((r) => c.toBlob(r, png ? 'image/png' : 'image/jpeg', 0.92));
  if (!out) throw new Error('Could not save the cropped photo');
  return { blob: out, width: w, height: h };
}
