'use client';

import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { X, Download, Image as ImageIcon, Loader2 } from 'lucide-react';
import type { PhotoRecord } from '@/lib/db';
import {
  COMPRESSION_PRESETS, estimateCompressedSizes, formatMB, type CompressionLevel,
} from '@/lib/image-utils';

interface CompressionModalProps {
  photos: PhotoRecord[];
  value: CompressionLevel;
  /** Size of the report without photos (template, logo), added to every estimate. */
  baseBytes: number;
  exporting: boolean;
  onChange: (level: CompressionLevel) => void;
  onExport: (level: CompressionLevel) => void;
  onClose: () => void;
}

/** Word-style "Compress Pictures" choice shown before exporting, with the estimated report size for each option. */
export function CompressionModal({ photos, value, baseBytes, exporting, onChange, onExport, onClose }: CompressionModalProps) {
  const [sizes, setSizes] = useState<Partial<Record<CompressionLevel, number>>>({});
  const [exact, setExact] = useState(true);
  const [done, setDone] = useState(false);

  const blobs = useMemo(
    () => (photos ?? []).map((p) => p?.annotatedBlob ?? p?.blob).filter((b): b is Blob => !!b),
    [photos],
  );
  const originalBytes = useMemo(() => blobs.reduce((n, b) => n + b.size, 0), [blobs]);

  useEffect(() => {
    let cancelled = false;
    setSizes({}); setDone(false);
    estimateCompressedSizes(blobs, (partial, isExact) => {
      if (cancelled) return;
      setSizes(partial); setExact(isExact);
    })
      .catch(() => { /* leave estimates blank */ })
      .finally(() => { if (!cancelled) setDone(true); });
    return () => { cancelled = true; };
  }, [blobs]);

  const sizeText = (level: CompressionLevel) => {
    const s = sizes[level];
    if (s == null) return null;
    return (exact ? '' : '≈ ') + formatMB(s + baseBytes);
  };
  const selected = sizeText(value);

  return (
    <div className="fixed inset-0 z-[100] bg-black/50 flex items-start justify-center overflow-y-auto p-4">
      <Card className="w-full max-w-lg my-8 shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-display font-bold">Compress pictures</h2>
          </div>
          <Button variant="ghost" size="icon-sm" onClick={onClose} disabled={exporting}><X className="w-5 h-5" /></Button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-muted-foreground">
            Choose how much to shrink the {blobs.length} photo{blobs.length === 1 ? '' : 's'} in this report.
            Smaller files are easier to email; your photos in the app are not changed.
          </p>

          <div role="radiogroup" aria-label="Picture compression" className="space-y-2">
            {COMPRESSION_PRESETS.map((p) => {
              const active = p.id === value;
              const text = sizeText(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onChange(p.id)}
                  disabled={exporting}
                  className={`w-full text-left rounded-lg border p-3 flex items-center gap-3 transition-colors ${
                    active ? 'border-primary bg-primary/5 ring-1 ring-primary' : 'border-border hover:bg-muted/50'
                  }`}
                >
                  <span className={`h-4 w-4 shrink-0 rounded-full border-2 flex items-center justify-center ${active ? 'border-primary' : 'border-input'}`}>
                    {active && <span className="h-2 w-2 rounded-full bg-primary" />}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="text-sm font-medium block">{p.label}</span>
                    <span className="text-xs text-muted-foreground block">{p.description}</span>
                  </span>
                  <span className="font-mono text-sm tabular-nums shrink-0 text-right min-w-[5.5rem]">
                    {text ?? <Loader2 className="w-4 h-4 animate-spin inline text-muted-foreground" />}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="rounded-lg border p-3 bg-muted/30 flex items-center justify-between gap-2">
            <div>
              <p className="text-xs text-muted-foreground">Estimated report size</p>
              <p className="font-mono font-semibold text-lg tabular-nums">
                {selected ?? <Loader2 className="w-4 h-4 animate-spin inline text-muted-foreground" />}
              </p>
            </div>
            <p className="text-xs text-muted-foreground text-right">
              Photos as stored: <span className="font-mono">{formatMB(originalBytes)}</span>
              {baseBytes > 0 && <><br />Includes template: <span className="font-mono">{formatMB(baseBytes)}</span></>}
              {done && !exact && <><br />Estimated from a sample of photos</>}
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose} disabled={exporting}>Cancel</Button>
            <Button onClick={() => onExport(value)} loading={exporting}>
              <Download className="w-4 h-4" /> Export report
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
