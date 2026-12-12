import React, { useEffect, useRef, useState } from 'react';
import Peer from 'peerjs';
import QRCode from 'qrcode';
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
  QrCode,
  Copy,
  Check,
  Wifi,
  Usb,
} from 'lucide-react';

interface DocumentCameraViewProps {
  mode: 'floating' | 'fullboard';
  onModeChange: (mode: 'floating' | 'fullboard') => void;
  onCaptureToSlide: (dataUrl: string) => void;
  onClose: () => void;
}

function getOrCreatePeerId(): string {
  const key = 'eduboard_phonecam_peer_id';
  const existing = sessionStorage.getItem(key);
  if (existing) return existing;
  const code = Math.floor(1000 + Math.random() * 9000);
  const id = `eduboard-${code}`;
  sessionStorage.setItem(key, id);
  return id;
}

export const DocumentCameraView: React.FC<DocumentCameraViewProps> = ({
  mode,
  onModeChange,
  onCaptureToSlide,
  onClose,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const peerRef = useRef<Peer | null>(null);

  const [sourceType, setSourceType] = useState<'qr' | 'local'>('qr');
  const [peerId] = useState<string>(() => getOrCreatePeerId());
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [phoneConnected, setPhoneConnected] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Local / USB camera states
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');

  // Shared visualizer controls
  const [rotation, setRotation] = useState<number>(0);
  const [frozen, setFrozen] = useState<boolean>(false);
  const [paperBoost, setPaperBoost] = useState<boolean>(false);
  const [large, setLarge] = useState<boolean>(false);
  const [pos, setPos] = useState({ x: 24, y: 84 });
  const [error, setError] = useState<string | null>(null);

  const shareUrl = `${window.location.origin}${window.location.pathname}?phonecam=${peerId}`;

  // Generate QR code for Phone Cam companion URL
  useEffect(() => {
    QRCode.toDataURL(shareUrl, {
      width: 220,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [shareUrl]);

  // Attach remote stream to video element whenever mode or connection changes
  useEffect(() => {
    if (sourceType === 'qr' && phoneConnected && remoteStreamRef.current && videoRef.current) {
      videoRef.current.srcObject = remoteStreamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [sourceType, phoneConnected, mode]);

  // Setup PeerJS receiver when in QR Phone Cam mode
  useEffect(() => {
    if (sourceType !== 'qr') return;

    let cancelled = false;
    setError(null);
    setPhoneConnected(false);

    const peer = new Peer(peerId, { debug: 0 });
    peerRef.current = peer;

    peer.on('call', (call) => {
      call.answer(); // One-way receive from phone
      call.on('stream', (remoteStream) => {
        if (cancelled) return;
        remoteStreamRef.current = remoteStream;
        setPhoneConnected(true);
        setError(null);
        if (videoRef.current) {
          videoRef.current.srcObject = remoteStream;
          videoRef.current.play().catch(() => {});
        }
      });

      call.on('close', () => {
        if (!cancelled) {
          setPhoneConnected(false);
          remoteStreamRef.current = null;
        }
      });
    });

    peer.on('error', (err) => {
      console.error('PeerJS receiver error:', err);
      if (!cancelled) {
        setError('সিগন্যালিং সার্ভারের সাথে কানেক্ট হতে সমস্যা হচ্ছে। ইন্টারনেট চেক করে আবার চেষ্টা করুন।');
      }
    });

    return () => {
      cancelled = true;
      remoteStreamRef.current = null;
      try {
        peer.destroy();
      } catch {
        // ignore
      }
      peerRef.current = null;
    };
  }, [sourceType, peerId]);

  // Local / USB Camera enumeration & stream
  const loadLocalDevices = async () => {
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const cams = list.filter((d) => d.kind === 'videoinput');
      setDevices(cams);
      if (!selectedDeviceId && cams.length > 0) {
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
    if (sourceType !== 'local') return;
    loadLocalDevices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceType]);

  useEffect(() => {
    if (sourceType !== 'local') return;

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
        navigator.mediaDevices.enumerateDevices().then((list) => {
          if (!cancelled) setDevices(list.filter((d) => d.kind === 'videoinput'));
        });
      })
      .catch(() => {
        if (!cancelled) {
          setError('লোকাল বা USB ক্যামেরা পাওয়া যায়নি।');
        }
      });

    return () => {
      cancelled = true;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [sourceType, selectedDeviceId, mode]);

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

  const copyLink = () => {
    navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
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

  const hasLiveFeed = sourceType === 'local' ? !error : phoneConnected;

  const ControlsBar = (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-2 bg-slate-900/95 border-b border-slate-700/80 text-white"
    >
      {/* Source Switcher: Phone QR Cam vs Local/USB Cam */}
      <div className="flex items-center gap-1.5">
        <div className="flex p-0.5 rounded-lg bg-slate-800 border border-slate-700 text-[11px] font-semibold">
          <button
            onClick={() => setSourceType('qr')}
            className={`px-2 py-1 rounded-md flex items-center gap-1 transition cursor-pointer ${
              sourceType === 'qr'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <QrCode className="w-3 h-3" />
            <span>Phone QR</span>
          </button>
          <button
            onClick={() => setSourceType('local')}
            className={`px-2 py-1 rounded-md flex items-center gap-1 transition cursor-pointer ${
              sourceType === 'local'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Usb className="w-3 h-3" />
            <span>USB/Cam</span>
          </button>
        </div>

        {sourceType === 'local' && (
          <>
            <select
              value={selectedDeviceId}
              onChange={(e) => setSelectedDeviceId(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-white max-w-[130px] truncate focus:outline-none"
            >
              {devices.length === 0 ? (
                <option value="">No Cam</option>
              ) : (
                devices.map((d, idx) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Camera ${idx + 1}`}
                  </option>
                ))
              )}
            </select>
            <button
              onClick={loadLocalDevices}
              title="Refresh Cameras"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>

      {/* Visualizer Controls */}
      <div className="flex items-center gap-1">
        {hasLiveFeed && (
          <>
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
                paperBoost
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
              }`}
            >
              <SunMedium className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={toggleFreeze}
              title={frozen ? 'Unfreeze Live Feed' : 'Freeze Frame (খাতা ফ্রিজ করুন)'}
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                frozen
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
              }`}
            >
              <Snowflake className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={handleCapture}
              title="Snapshot to SmartBoard Slide"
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
          </>
        )}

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

  const QRPairingPanel = (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-slate-950 space-y-3 overflow-y-auto"
    >
      <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-bold">
        <Smartphone className="w-4 h-4" />
        <span>EduBoard Phone Cam — কোনো থার্ড-পার্টি অ্যাপ লাগবে না!</span>
      </div>

      {qrDataUrl ? (
        <div className="p-2.5 rounded-2xl bg-white shadow-xl">
          <img src={qrDataUrl} alt="Scan with Phone Camera" className="w-36 h-36 block" />
        </div>
      ) : (
        <div className="w-36 h-36 rounded-2xl bg-slate-800 animate-pulse" />
      )}

      <div className="space-y-1 max-w-xs">
        <p className="text-xs text-slate-200 font-medium">
          ১. ফোনের ক্যামেরা দিয়ে এই QR কোড স্ক্যান করুন
        </p>
        <p className="text-[11px] text-slate-400">
          ২. ফোনে লিংক ওপেন করে Camera Allow করলেই খাতা অটো লাইভ হয়ে যাবে!
        </p>
      </div>

      <div className="flex items-center gap-2">
        <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 font-mono text-[11px] text-indigo-300 flex items-center gap-1.5">
          <Wifi className="w-3 h-3 animate-pulse text-emerald-400" />
          Waiting... ({peerId})
        </span>
        <button
          onClick={copyLink}
          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
        >
          {copiedLink ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          {copiedLink ? 'Copied!' : 'Copy Link'}
        </button>
      </div>

      {window.location.hostname === 'localhost' && (
        <p className="text-[10px] text-amber-300/90 max-w-xs">
          টিপস: ফোন থেকে কানেক্ট করতে আপনার লাইভ লিংক (Vercel / GitHub Pages) ওপেন করে QR স্ক্যান করুন!
        </p>
      )}
    </div>
  );

  // Full Board Mode
  if (mode === 'fullboard') {
    return (
      <>
        <div className="fixed inset-0 z-0 bg-black flex items-center justify-center overflow-hidden pointer-events-none">
          {sourceType === 'qr' && !phoneConnected ? (
            <div className="pointer-events-auto rounded-2xl overflow-hidden border border-slate-700 max-w-md">
              {QRPairingPanel}
            </div>
          ) : error ? (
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
        large ? 'w-[640px] h-[460px]' : 'w-[430px] h-[360px]'
      } max-w-[92vw]`}
    >
      {ControlsBar}

      <div className="relative flex-1 bg-black flex items-center justify-center overflow-hidden">
        {sourceType === 'qr' && !phoneConnected ? (
          QRPairingPanel
        ) : error ? (
          <div className="p-4 text-center space-y-2 max-w-xs">
            <p className="text-xs text-rose-300 leading-relaxed">{error}</p>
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

        {frozen && hasLiveFeed && (
          <div className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-sky-500/90 text-slate-950 text-[10px] font-bold">
            FROZEN
          </div>
        )}
      </div>
    </div>
  );
};
