import React, { useEffect, useRef, useState } from 'react';
import { X, Circle, Square, FlipHorizontal, Maximize2, Minimize2, CameraOff } from 'lucide-react';

interface WebcamPiPProps {
  onClose: () => void;
  onVideoElementReady?: (video: HTMLVideoElement | null) => void;
}

export const WebcamPiP: React.FC<WebcamPiPProps> = ({ onClose, onVideoElementReady }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [pos, setPos] = useState({ x: Math.max(24, window.innerWidth - 230), y: 84 });
  const [shape, setShape] = useState<'circle' | 'rect'>('circle');
  const [large, setLarge] = useState(false);
  const [mirrored, setMirrored] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;

    navigator.mediaDevices
      .getUserMedia({ video: { width: 640, height: 480 }, audio: false })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          videoRef.current.play().catch(() => {});
          onVideoElementReady?.(videoRef.current);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Camera unavailable or permission denied.');
        }
      });

    return () => {
      cancelled = true;
      onVideoElementReady?.(null);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [onVideoElementReady]);

  const handleDragStart = (e: React.PointerEvent) => {
    e.stopPropagation();
    const ox = e.clientX;
    const oy = e.clientY;
    const startX = pos.x;
    const startY = pos.y;

    const handleMove = (ev: PointerEvent) => {
      setPos({
        x: Math.max(8, Math.min(window.innerWidth - 140, startX + (ev.clientX - ox))),
        y: Math.max(60, Math.min(window.innerHeight - 140, startY + (ev.clientY - oy))),
      });
    };
    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const sizeClass =
    shape === 'circle'
      ? large
        ? 'w-56 h-56 rounded-full'
        : 'w-40 h-40 rounded-full'
      : large
      ? 'w-72 h-48 rounded-2xl'
      : 'w-52 h-36 rounded-2xl';

  return (
    <div
      onPointerDown={handleDragStart}
      style={{ left: pos.x, top: pos.y }}
      className="fixed z-40 group cursor-move select-none"
    >
      <div
        className={`${sizeClass} overflow-hidden bg-slate-900 border-[3px] border-indigo-400/90 shadow-2xl shadow-black/60 relative transition-all duration-200`}
      >
        {error ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-slate-400">
            <CameraOff className="w-6 h-6 mb-1.5 text-rose-400" />
            <span className="text-[11px] leading-tight">{error}</span>
          </div>
        ) : (
          <video
            ref={videoRef}
            muted
            playsInline
            className={`w-full h-full object-cover ${mirrored ? '-scale-x-100' : ''}`}
          />
        )}
      </div>

      {/* Hover Controls Pill */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="mt-2 mx-auto w-fit flex items-center gap-1 px-2 py-1 rounded-full bg-slate-900/95 border border-slate-700 shadow-lg opacity-0 group-hover:opacity-100 transition"
      >
        <button
          onClick={() => setShape((s) => (s === 'circle' ? 'rect' : 'circle'))}
          title="Toggle Circle / Rectangle"
          className="p-1 text-slate-300 hover:text-white cursor-pointer"
        >
          {shape === 'circle' ? <Square className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
        </button>
        <button
          onClick={() => setLarge((l) => !l)}
          title="Resize Camera"
          className="p-1 text-slate-300 hover:text-white cursor-pointer"
        >
          {large ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
        <button
          onClick={() => setMirrored((m) => !m)}
          title="Mirror Video"
          className="p-1 text-slate-300 hover:text-white cursor-pointer"
        >
          <FlipHorizontal className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={onClose}
          title="Turn Off Camera"
          className="p-1 text-rose-400 hover:text-rose-300 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
