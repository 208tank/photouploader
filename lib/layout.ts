import type { PhotoRecord } from './db';

/**
 * Report page layouts.
 * - three / two: one photo per row, caption on the left, image on the right.
 * - grid4 / grid6: two columns, caption under each image (2 or 3 rows per page).
 * - optimize: 3 per page when the next three are all landscape, otherwise 2.
 */
export type LayoutMode = 'three' | 'two' | 'grid4' | 'grid6' | 'optimize';

export const LAYOUT_OPTIONS: { id: LayoutMode; label: string; short: string; title: string }[] = [
  { id: 'three', label: '3/page', short: '3/pg', title: '3 per page, caption beside each photo' },
  { id: 'two', label: '2/page', short: '2/pg', title: '2 per page, caption beside each photo' },
  { id: 'grid4', label: '4/page', short: '4/pg', title: '4 per page in 2 columns, caption under each photo' },
  { id: 'grid6', label: '6/page', short: '6/pg', title: '6 per page in 2 columns, caption under each photo' },
  { id: 'optimize', label: 'Optimize', short: 'Auto', title: '3 per page when all three are landscape, otherwise 2' },
];

export const isGridLayout = (mode: string | undefined): mode is 'grid4' | 'grid6' =>
  mode === 'grid4' || mode === 'grid6';

/** Grid shape: photos per page and rows per page (always 2 columns). */
export const gridShape = (mode: 'grid4' | 'grid6') => (mode === 'grid4' ? { perPage: 4, rows: 2 } : { perPage: 6, rows: 3 });

export function isLandscape(photo: PhotoRecord | undefined): boolean {
  const w = photo?.width ?? 0;
  const h = photo?.height ?? 0;
  if (w > 0 && h > 0) return w > h; // square counts as portrait, which favours 2/page
  return true; // unknown dimensions: assume landscape
}

/** How many photos share the page that starts at index `i`. */
export function perPageAt(photos: PhotoRecord[], i: number, mode: string): number {
  if (mode === 'two') return 2;
  if (mode === 'three') return 3;
  if (mode === 'grid4') return 4;
  if (mode === 'grid6') return 6;
  const remaining = photos.length - i;
  if (remaining >= 3 && isLandscape(photos[i]) && isLandscape(photos[i + 1]) && isLandscape(photos[i + 2])) return 3;
  return 2;
}

/** Fit a photo inside a box (inches), keeping its shape. */
export function fitInches(photo: PhotoRecord, maxW: number, maxH: number): { w: number; h: number } {
  const pw = photo?.width ?? 800;
  const ph = photo?.height ?? 600;
  const ratio = pw > 0 && ph > 0 ? pw / ph : 4 / 3;
  let w = maxW;
  let h = w / ratio;
  if (h > maxH) { h = maxH; w = h * ratio; }
  return { w, h };
}
