'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PhotoRecord } from '@/lib/db';
import type { CropRect } from '@/lib/image-utils';
import { Button } from '@/components/ui/button';
import { Check, Crop, RotateCcw, Undo2, X } from 'lucide-react';

interface CropModalProps {
  photo: PhotoRecord;
  /** Crop as fractions (0-1) of the photo's width and height. */
  onApply: (rect: CropRect) => Promise<void> | void;
  /** Shown when the photo has been cropped before: puts the uncropped photo back. */
  onRestore?: () => Promise<void> | void;
  onClose: () => void;
}

type Box = { x: number; y: number; w: number; h: number }; // image pixels
type Handle = 'move' | 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

const ASPECTS: { id: string; label: string; ratio: number | 'image' | null }[] = [
  { id: 'free', label: 'Free', ratio: null },
  { id: 'image', label: 'Original', ratio: 'image' },
  { id: '4:3', label: '4:3', ratio: 4 / 3 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '1:1', label: 'Square', ratio: 1 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
];

const MIN = 24; // smallest crop side, image pixels

export function CropModal({ photo, onApply, onRestore, onClose }: CropModalProps) {
  const areaRef = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState<string>('');
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  const [area, setArea] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [box, setBox] = useState<Box | null>(null);
  const [aspect, setAspect] = useState<string>('free');
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ handle: Handle; px: number; py: number; start: Box } | null>(null);

  useEffect(() => {
    const blob = photo?.annotatedBlob ?? photo?.blob;
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => { try { URL.revokeObjectURL(u); } catch {} };
  }, [photo]);

  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setArea({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setArea({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const scale = nat && area.w > 0 ? Math.min((area.w - 32) / nat.w, (area.h - 32) / nat.h, 1) : 1;

  const ratioOf = useCallback((id: string): number | null => {
    const a = ASPECTS.find((x) => x.id === id)?.ratio ?? null;
    if (a === 'image') return nat ? nat.w / nat.h : null;
    return a;
  }, [nat]);

  /** Largest centred box with the given shape (or the whole photo when free). */
  const fullBox = useCallback((ratio: number | null): Box | null => {
    if (!nat) return null;
    if (!ratio) return { x: 0, y: 0, w: nat.w, h: nat.h };
    let w = nat.w, h = w / ratio;
    if (h > nat.h) { h = nat.h; w = h * ratio; }
    return { x: (nat.w - w) / 2, y: (nat.h - h) / 2, w, h };
  }, [nat]);

  const chooseAspect = (id: string) => {
    setAspect(id);
    setBox(fullBox(ratioOf(id)));
  };

  const onPointerDown = (handle: Handle) => (e: React.PointerEvent) => {
    if (!box) return;
    e.preventDefault();
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    drag.current = { handle, px: e.clientX, py: e.clientY, start: { ...box } };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !nat) return;
    const dx = (e.clientX - d.px) / scale;
    const dy = (e.clientY - d.py) / scale;
    const s = d.start;
    const ratio = ratioOf(aspect);
    let { x, y, w, h } = s;

    if (d.handle === 'move') {
      x = Math.min(Math.max(0, s.x + dx), nat.w - s.w);
      y = Math.min(Math.max(0, s.y + dy), nat.h - s.h);
      setBox({ x, y, w, h });
      return;
    }

    const left = d.handle.includes('w'), right = d.handle.includes('e');
    const top = d.handle.includes('n'), bottom = d.handle.includes('s');
    // Opposite edges stay put.
    let x0 = s.x, y0 = s.y, x1 = s.x + s.w, y1 = s.y + s.h;
    if (left) x0 = Math.min(Math.max(0, s.x + dx), x1 - MIN);
    if (right) x1 = Math.max(Math.min(nat.w, s.x + s.w + dx), x0 + MIN);
    if (top) y0 = Math.min(Math.max(0, s.y + dy), y1 - MIN);
    if (bottom) y1 = Math.max(Math.min(nat.h, s.y + s.h + dy), y0 + MIN);

    if (ratio) {
      // Corner drags only (edges are hidden when the shape is locked): keep the shape, anchored at the opposite corner.
      w = x1 - x0; h = y1 - y0;
      if (w / h > ratio) w = h * ratio; else h = w / ratio;
      const ax = left ? s.x + s.w : s.x, ay = top ? s.y + s.h : s.y;
      const maxW = left ? ax : nat.w - ax, maxH = top ? ay : nat.h - ay;
      if (w > maxW) { w = maxW; h = w / ratio; }
      if (h > maxH) { h = maxH; w = h * ratio; }
      x = left ? ax - w : ax;
      y = top ? ay - h : ay;
    } else {
      x = x0; y = y0; w = x1 - x0; h = y1 - y0;
    }
    setBox({ x, y, w, h });
  };

  const onPointerUp = () => { drag.current = null; };

  const apply = async () => {
    if (!box || !nat) return;
    setBusy(true);
    try {
      await onApply({ x: box.x / nat.w, y: box.y / nat.h, w: box.w / nat.w, h: box.h / nat.h });
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    if (!onRestore) return;
    setBusy(true);
    try { await onRestore(); } finally { setBusy(false); }
  };

  const unchanged = !!box && !!nat && box.x < 0.5 && box.y < 0.5 && Math.abs(box.w - nat.w) < 1 && Math.abs(box.h - nat.h) < 1;
  const locked = ratioOf(aspect) != null;
  const handles: Handle[] = locked ? ['nw', 'ne', 'sw', 'se'] : ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  const pos: Record<string, string> = {
    nw: 'left-0 top-0 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize',
    n: 'left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 cursor-ns-resize',
    ne: 'right-0 top-0 translate-x-1/2 -translate-y-1/2 cursor-nesw-resize',
    e: 'right-0 top-1/2 translate-x-1/2 -translate-y-1/2 cursor-ew-resize',
    se: 'right-0 bottom-0 translate-x-1/2 translate-y-1/2 cursor-nwse-resize',
    s: 'left-1/2 bottom-0 -translate-x-1/2 translate-y-1/2 cursor-ns-resize',
    sw: 'left-0 bottom-0 -translate-x-1/2 translate-y-1/2 cursor-nesw-resize',
    w: 'left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize',
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex flex-col">
      <div className="bg-card border-b p-2 flex items-center gap-2 flex-wrap">
        <span className="flex items-center gap-1.5 text-sm font-medium px-1 mr-1">
          <Crop className="w-4 h-4 text-primary" /> Crop
        </span>
        <div className="flex items-center gap-1 border-l pl-2" role="radiogroup" aria-label="Crop shape">
          {ASPECTS.map((a) => (
            <Button
              key={a.id}
              size="xs"
              variant={aspect === a.id ? 'default' : 'ghost'}
              onClick={() => chooseAspect(a.id)}
              role="radio"
              aria-checked={aspect === a.id}
            >
              {a.label}
            </Button>
          ))}
        </div>
        <div className="flex-1" />
        <Button variant="ghost" size="sm" onClick={() => chooseAspect(aspect)} disabled={busy || unchanged} title="Reset the crop box">
          <Undo2 className="w-4 h-4" /> Reset
        </Button>
        {onRestore && (
          <Button variant="ghost" size="sm" onClick={restore} disabled={busy} title="Undo all crops on this photo">
            <RotateCcw className="w-4 h-4" /> Restore original
          </Button>
        )}
        <Button size="sm" onClick={apply} loading={busy} disabled={!box || unchanged} className="bg-accent text-accent-foreground hover:bg-accent/90">
          <Check className="w-4 h-4" /> Apply crop
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={onClose} disabled={busy} aria-label="Close">
          <X className="w-5 h-5" />
        </Button>
      </div>

      <div
        ref={areaRef}
        className="flex-1 relative flex items-center justify-center overflow-hidden select-none touch-none"
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {url && (
          <div
            className="relative overflow-hidden"
            style={nat ? { width: nat.w * scale, height: nat.h * scale } : { visibility: 'hidden' }}
          >
            <img
              src={url}
              alt={photo?.description || 'Photo'}
              draggable={false}
              className="absolute inset-0 w-full h-full"
              onLoad={(e) => {
                const im = e.currentTarget;
                const n = { w: im.naturalWidth, h: im.naturalHeight };
                setNat(n);
                setBox({ x: 0, y: 0, w: n.w, h: n.h });
              }}
            />
            {box && nat && (
              <div
                className="absolute border-2 border-white cursor-move"
                style={{
                  left: box.x * scale, top: box.y * scale, width: box.w * scale, height: box.h * scale,
                  boxShadow: '0 0 0 9999px rgba(0,0,0,0.55)',
                }}
                onPointerDown={onPointerDown('move')}
              >
                {/* rule-of-thirds guides */}
                <div className="absolute inset-0 pointer-events-none">
                  <div className="absolute left-1/3 top-0 bottom-0 border-l border-white/40" />
                  <div className="absolute left-2/3 top-0 bottom-0 border-l border-white/40" />
                  <div className="absolute top-1/3 left-0 right-0 border-t border-white/40" />
                  <div className="absolute top-2/3 left-0 right-0 border-t border-white/40" />
                </div>
                {handles.map((hd) => (
                  <div
                    key={hd}
                    data-handle={hd}
                    className={`absolute w-4 h-4 bg-white rounded-sm shadow ${pos[hd]}`}
                    onPointerDown={onPointerDown(hd)}
                  />
                ))}
                <span className="absolute top-1 left-1 rounded bg-black/60 px-1 text-[11px] text-white font-mono whitespace-nowrap pointer-events-none">
                  {Math.round(box.w)} × {Math.round(box.h)} px
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
