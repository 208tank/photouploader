export interface ParsedFilename {
  order: number;
  description: string;
  original: string;
}

// Camera / phone names ("IMG_1234", "DSC01234", "PXL_20231015_123456789", "20231015_123456") carry no caption.
const CAMERA = /^(?:img|dsc[nf]?|pxl|mvimg|photo|image|picture|pic|screenshot|scan|vid|wp|dji|gopr|p)?[ _-]?\d{3,}(?:[ _-]\d+)*(?:[ _-]?(?:burst|hdr|portrait|edit(?:ed)?|copy)\w*)?$/i;

const cleanCaption = (t: string): string => {
  let x = String(t || '');
  if (!/\s/.test(x) && /_/.test(x)) x = x.replace(/_+/g, ' '); // "Tank_Overview" → "Tank Overview"; hyphens inside words are kept
  return x.replace(/\s+/g, ' ').replace(/^[\s\-\u2013\u2014_.:)#]+|[\s\-\u2013\u2014_.:]+$/g, '').trim();
};

/**
 * Caption and order from a file name: "001 - Tank Overview.jpg" → order 1, "Tank Overview". Also "001_Tank_Overview",
 * "1 Tank Overview", "12. Shell-to-bottom weld", "003) Sump", "#7 Manway", "1.2 - Annular ring"; a trailing "(2)" or
 * "- Copy" is dropped. Camera names give no caption (the report shows "Photo n").
 */
export function parseFilename(filename: string): ParsedFilename {
  const original = filename ?? '';
  let s = original.replace(/\.[^.]+$/, '').trim();
  s = s.replace(/\s*\(\d+\)$/, '').replace(/\s*[-_ ]\s*copy(?:\s*\(\d+\))?$/i, '').trim();
  const only = s.match(/^#?(\d{1,4})$/);
  if (only) return { order: parseInt(only[1] ?? '0', 10), description: '', original };
  if (CAMERA.test(s)) return { order: 0, description: '', original };
  const m = s.match(/^#?(\d{1,4})(?:\.\d+)*(?:\s*[-\u2013\u2014_.):]+\s*|\s+)(.*\S.*)$/);
  if (m) return { order: parseInt(m[1] ?? '0', 10), description: cleanCaption(m[2] ?? ''), original };
  return { order: 0, description: cleanCaption(s), original };
}

export function getImageDimensions(blob: Blob): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve({ width: 800, height: 600 });
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}
