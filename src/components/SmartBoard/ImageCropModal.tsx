import React, { useRef, useState } from 'react';
import { Crop, X, Check, RotateCcw } from 'lucide-react';

interface ImageCropModalProps {
  src: string;
  onApply: (croppedSrc: string, croppedW: number, croppedH: number) => void;
  onClose: () => void;
}

interface CropRect {
  x: number; // 0..1 normalized
  y: number; // 0..1 normalized
  w: number; // 0..1 normalized
  h: number; // 0..1 normalized
}

type DragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'w' | 'e';

export const ImageCropModal: React.FC<ImageCropModalProps> = ({ src, onApply, onClose }) => {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [crop, setCrop] = useState<CropRect>({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });

  const startDrag = (e: React.PointerEvent, mode: DragMode) => {
    e.stopPropagation();
    e.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const ox = e.clientX;
    const oy = e.clientY;
    const start = { ...crop };
    const minSize = 0.08;

    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - ox) / rect.width;
      const dy = (ev.clientY - oy) / rect.height;

      let { x, y, w, h } = start;

      if (mode === 'move') {
        x = Math.max(0, Math.min(1 - w, start.x + dx));
        y = Math.max(0, Math.min(1 - h, start.y + dy));
      } else {
        if (mode.includes('w')) {
          const newX = Math.max(0, Math.min(start.x + start.w - minSize, start.x + dx));
          w = start.w - (newX - start.x);
          x = newX;
        }
        if (mode.includes('e')) {
          w = Math.max(minSize, Math.min(1 - start.x, start.w + dx));
        }
        if (mode.includes('n')) {
          const newY = Math.max(0, Math.min(start.y + start.h - minSize, start.y + dy));
          h = start.h - (newY - start.y);
          y = newY;
        }
        if (mode.includes('s')) {
          h = Math.max(minSize, Math.min(1 - start.y, start.h + dy));
        }
      }

      setCrop({ x, y, w, h });
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleApply = () => {
    const img = imgRef.current;
    if (!img || img.naturalWidth === 0) return;

    const sx = Math.round(crop.x * img.naturalWidth);
    const sy = Math.round(crop.y * img.naturalHeight);
    const sw = Math.max(10, Math.round(crop.w * img.naturalWidth));
    const sh = Math.max(10, Math.round(crop.h * img.naturalHeight));

    const canvas = document.createElement('canvas');
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

    const croppedUrl = canvas.toDataURL('image/png');
    onApply(croppedUrl, sw, sh);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-2xl bg-slate-900 border border-slate-700 overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Crop className="w-4 h-4 text-indigo-400" />
            <h3 className="font-bold text-white text-sm">
              Crop Image (ইমেজের অপ্রয়োজনীয় অংশ কাটুন)
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Crop Stage */}
        <div className="flex-1 bg-slate-950 p-6 flex items-center justify-center overflow-hidden select-none">
          <div ref={stageRef} className="relative inline-block max-w-full max-h-[62vh]">
            <img
              ref={imgRef}
              src={src}
              alt="Crop preview"
              draggable={false}
              className="block max-w-full max-h-[62vh] object-contain pointer-events-none"
            />

            {/* Dimmed outside regions */}
            <div
              className="absolute inset-x-0 top-0 bg-black/65 pointer-events-none"
              style={{ height: `${crop.y * 100}%` }}
            />
            <div
              className="absolute inset-x-0 bottom-0 bg-black/65 pointer-events-none"
              style={{ height: `${(1 - crop.y - crop.h) * 100}%` }}
            />
            <div
              className="absolute left-0 bg-black/65 pointer-events-none"
              style={{
                top: `${crop.y * 100}%`,
                height: `${crop.h * 100}%`,
                width: `${crop.x * 100}%`,
              }}
            />
            <div
              className="absolute right-0 bg-black/65 pointer-events-none"
              style={{
                top: `${crop.y * 100}%`,
                height: `${crop.h * 100}%`,
                width: `${(1 - crop.x - crop.w) * 100}%`,
              }}
            />

            {/* Active Crop Box */}
            <div
              onPointerDown={(e) => startDrag(e, 'move')}
              style={{
                left: `${crop.x * 100}%`,
                top: `${crop.y * 100}%`,
                width: `${crop.w * 100}%`,
                height: `${crop.h * 100}%`,
              }}
              className="absolute border-2 border-indigo-400 cursor-move shadow-[0_0_0_1px_rgba(255,255,255,0.4)]"
            >
              {/* Rule of thirds guide lines */}
              <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
                <div className="border-r border-b border-white/20" />
                <div className="border-r border-b border-white/20" />
                <div className="border-b border-white/20" />
                <div className="border-r border-b border-white/20" />
                <div className="border-r border-b border-white/20" />
                <div className="border-b border-white/20" />
                <div className="border-r border-white/20" />
                <div className="border-r border-white/20" />
                <div />
              </div>

              {/* 4 Corner Handles */}
              <div
                onPointerDown={(e) => startDrag(e, 'nw')}
                className="absolute -top-2 -left-2 w-4 h-4 rounded-sm bg-white border-2 border-indigo-600 cursor-nwse-resize"
              />
              <div
                onPointerDown={(e) => startDrag(e, 'ne')}
                className="absolute -top-2 -right-2 w-4 h-4 rounded-sm bg-white border-2 border-indigo-600 cursor-nesw-resize"
              />
              <div
                onPointerDown={(e) => startDrag(e, 'sw')}
                className="absolute -bottom-2 -left-2 w-4 h-4 rounded-sm bg-white border-2 border-indigo-600 cursor-nesw-resize"
              />
              <div
                onPointerDown={(e) => startDrag(e, 'se')}
                className="absolute -bottom-2 -right-2 w-4 h-4 rounded-sm bg-white border-2 border-indigo-600 cursor-nwse-resize"
              />

              {/* 4 Edge Midpoint Handles */}
              <div
                onPointerDown={(e) => startDrag(e, 'n')}
                className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-8 h-3 rounded-full bg-indigo-400 cursor-ns-resize"
              />
              <div
                onPointerDown={(e) => startDrag(e, 's')}
                className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-8 h-3 rounded-full bg-indigo-400 cursor-ns-resize"
              />
              <div
                onPointerDown={(e) => startDrag(e, 'w')}
                className="absolute top-1/2 -left-1.5 -translate-y-1/2 w-3 h-8 rounded-full bg-indigo-400 cursor-ew-resize"
              />
              <div
                onPointerDown={(e) => startDrag(e, 'e')}
                className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-3 h-8 rounded-full bg-indigo-400 cursor-ew-resize"
              />
            </div>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="px-5 py-3.5 bg-slate-900 border-t border-slate-800 flex items-center justify-between gap-2">
          <button
            onClick={() => setCrop({ x: 0, y: 0, w: 1, h: 1 })}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleApply}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-indigo-600/25 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Apply Crop (কাটুন)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
