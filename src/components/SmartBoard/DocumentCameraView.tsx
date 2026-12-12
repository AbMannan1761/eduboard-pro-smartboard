import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  RotateCw,
  Snowflake,
  Camera,
  Maximize2,
  Minimize2,
  SunMedium,
  RefreshCw,
  Smartphone,
  Layers,
} from 'lucide-react';

interface DocumentCameraViewProps {
  mode: 'floating' | 'fullboard';
  onModeChange: (mode: 'floating' | 'fullboard') => void;
  onCaptureToSlide: (dataUrl: string) => void;
  onClose: () => void;
}

export const DocumentCameraView: React.FC<DocumentCameraViewProps> = ({
  mode,
  onModeChange,
  onCaptureToSlide,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [rotation, setRotation] = useState<number>(0);
  const [frozen, setFrozen] = useState<boolean>(false);
  const [paperBoost, setPaperBoost] = useState<boolean>(false);
  const [large, setLarge] = useState<boolean>(false);
  const [pos, setPos] = useState({ x: 24, y: 84 });
  const [error, setError] = useState<string | null>(null);

  const loadDevices = async () => {
    try {
      // Request permission briefly if labels are hidden
      const list = await navigator.mediaDevices.enumerateDevices();
      const cams = list.filter((d) => d.kind === 'videoinput');
      setDevices(cams);

      if (!selectedDeviceId && cams.length > 0) {
        // Auto-prefer Iriun Webcam or DroidCam if found!
        const preferred = cams.find((c) =>
          /iriun|droidcam|epoccam|ivcam|usb|rear|back/i.test(c.label)
        );
        setSelectedDeviceId(preferred ? preferred.deviceId : cams[0].deviceId);
      }
    } catch {
      setError('ক্যামেরা লিস্ট পাওয়া যায়নি। ব্রাউজার থেকে Camera Allow করুন।');
    }
  };

  useEffect(() => {
    loadDevices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;

    const constraints: MediaStreamConstraints = {
      video: selectedDeviceId
        ? { deviceId: { exact: selectedDeviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
        : { width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false,
    };

    navigator.mediaDevices
      .getUserMedia(constraints)
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        setError(null);
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          videoRef.current.play().catch(() => {});
        }
        // Refresh device labels now that permission is granted
        navigator.mediaDevices.enumerateDevices().then((list) => {
          if (!cancelled) {
            setDevices(list.filter((d) => d.kind === 'videoinput'));
          }
        });
      })
      .catch(() => {
        if (!cancelled) {
          setError(
            'ক্যামেরা কানেক্ট করা যায়নি। ফোনে ও পিসিতে Iriun Webcam বা DroidCam চালু করে Refresh দিন।'
          );
        }
      });

    return () => {
      cancelled = true;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [selectedDeviceId]);

  const toggleFreeze = () => {
    const v = videoRef.current;
    if (!v) return;
    if (frozen) {
      v.play().catch(() => {});
      setFrozen(false);
    } else {
      v.pause();
      setFrozen(true);
    }
  };

  const handleCapture = () => {
    const v = videoRef.current;
    if (!v || v.videoWidth === 0) return;
    const isSideways = rotation === 90 || rotation === 270;
    const cw = isSideways ? v.videoHeight : v.videoWidth;
    const ch = isSideways ? v.videoWidth : v.videoHeight;

    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d')!;
    if (paperBoost) {
      ctx.filter = 'contrast(1.3) brightness(1.08) saturate(1.1)';
    }
    ctx.translate(cw / 2, ch / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(v, -v.videoWidth / 2, -v.videoHeight / 2);
    onCaptureToSlide(canvas.toDataURL('image/jpeg', 0.92));
  };

  const handleDragStart = (e: React.PointerEvent) => {
    if (mode === 'fullboard') return;
    e.stopPropagation();
    const ox = e.clientX;
    const oy = e.clientY;
    const sx = pos.x;
    const sy = pos.y;
    const onMove = (ev: PointerEvent) => {
      setPos({
        x: Math.max(8, Math.min(window.innerWidth - 260, sx + (ev.clientX - ox))),
        y: Math.max(64, Math.min(window.innerHeight - 160, sy + (ev.clientY - oy))),
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const videoFilterStyle: React.CSSProperties = {
    transform: `rotate(${rotation}deg)`,
    filter: paperBoost ? 'contrast(1.3) brightness(1.08) saturate(1.1)' : undefined,
  };

  const ControlsBar = (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-2 bg-slate-900/95 border-b border-slate-700/80 text-white"
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <Smartphone className="w-4 h-4 text-emerald-400 shrink-0" />
        <select
          value={selectedDeviceId}
          onChange={(e) => setSelectedDeviceId(e.target.value)}
          className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-white max-w-[160px] truncate focus:outline-none focus:ring-1 focus:ring-indigo-500"
          title="Select Iriun Webcam / DroidCam"
        >
          {devices.length === 0 ? (
            <option value="">No Camera Detected</option>
          ) : (
            devices.map((d, idx) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || `Camera ${idx + 1}`}
              </option>
            ))
          )}
        </select>
        <button
          onClick={loadDevices}
          title="Refresh Cameras (Iriun / DroidCam)"
          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={() => setRotation((r) => (r + 90) % 360)}
          title="Rotate 90° (খাতা সোজা করুন)"
          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
        >
          <RotateCw className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => setPaperBoost((b) => !b)}
          title="Paper Contrast Boost (খাতার লেখা পরিষ্কার করুন)"
          className={`p-1.5 rounded-lg transition cursor-pointer ${
            paperBoost ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
          }`}
        >
          <SunMedium className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={toggleFreeze}
          title={frozen ? 'Unfreeze Live Feed' : 'Freeze Frame (খাতা ফ্রিজ করুন)'}
          className={`p-1.5 rounded-lg transition cursor-pointer ${
            frozen ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
          }`}
        >
          <Snowflake className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={handleCapture}
          title="Snapshot to SmartBoard Slide (ছবি বোর্ডে সেভ করুন)"
          className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
        >
          <Camera className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Capture</span>
        </button>

        <button
          onClick={() => onModeChange(mode === 'floating' ? 'fullboard' : 'floating')}
          title={
            mode === 'floating'
              ? 'Full Board Mode (খাতার ওপর স্মার্টবোর্ড দিয়ে লিখুন!)'
              : 'Floating Window Mode'
          }
          className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
            mode === 'fullboard'
              ? 'bg-indigo-600 text-white'
              : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">
            {mode === 'fullboard' ? 'Float' : 'Full Board'}
          </span>
        </button>

        {mode === 'floating' && (
          <button
            onClick={() => setLarge((l) => !l)}
            title="Resize Window"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            {large ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        )}

        <button
          onClick={onClose}
          title="Close Document Camera"
          className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );

  // Full Board Mode: video sits BEHIND the transparent SmartBoard canvas so teachers can annotate over live paper!
  if (mode === 'fullboard') {
    return (
      <>
        <div className="fixed inset-0 z-0 bg-black flex items-center justify-center overflow-hidden pointer-events-none">
          {error ? (
            <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-700 text-center max-w-md text-slate-200 text-sm">
              {error}
            </div>
          ) : (
            <video
              ref={videoRef}
              muted
              playsInline
              style={videoFilterStyle}
              className="w-full h-full object-contain transition-transform duration-200"
            />
          )}
        </div>

        {/* Floating compact controller bar at top-left below header */}
        <div className="fixed top-20 left-4 z-40 rounded-2xl overflow-hidden border border-emerald-500/50 shadow-2xl">
          {ControlsBar}
        </div>
      </>
    );
  }

  // Floating Draggable Visualizer Window
  return (
    <div
      onPointerDown={handleDragStart}
      style={{ left: pos.x, top: pos.y }}
      className={`fixed z-35 rounded-2xl overflow-hidden bg-slate-950 border-2 border-emerald-500/70 shadow-2xl shadow-black/70 cursor-move select-none flex flex-col transition-all duration-200 ${
        large ? 'w-[620px] h-[440px]' : 'w-[420px] h-[310px]'
      } max-w-[92vw]`}
    >
      {ControlsBar}

      <div className="relative flex-1 bg-black flex items-center justify-center overflow-hidden">
        {error ? (
          <div className="p-4 text-center space-y-2 max-w-xs">
            <p className="text-xs text-rose-300 leading-relaxed">{error}</p>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              <strong>টিপস:</strong> ফোন ও পিসিতে <strong>Iriun Webcam</strong> বা{' '}
              <strong>DroidCam</strong> ওপেন করে একই Wi-Fi বা USB-তে কানেক্ট করুন, তারপর ওপরের ড্রপডাউন থেকে সিলেক্ট করুন।
            </p>
          </div>
        ) : (
          <video
            ref={videoRef}
            muted
            playsInline
            style={videoFilterStyle}
            className="w-full h-full object-contain transition-transform duration-200"
          />
        )}

        {frozen && (
          <div className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-sky-500/90 text-slate-950 text-[10px] font-bold">
            FROZEN
          </div>
        )}
      </div>
    </div>
  );
};
