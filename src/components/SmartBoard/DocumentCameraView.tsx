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
  AlertCircle,
} from 'lucide-react';

interface DocumentCameraViewProps {
  mode: 'floating' | 'fullboard';
  onModeChange: (mode: 'floating' | 'fullboard') => void;
  onCaptureToSlide: (dataUrl: string) => void;
  onClose: () => void;
}

const PEER_CONFIG = {
  debug: 0,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun3.l.google.com:19302' },
      { urls: 'stun:stun4.l.google.com:19302' },
    ],
  },
};

function createFreshPeerId(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `eduboard-${rand}`;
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
  const [peerId, setPeerId] = useState<string>(() => createFreshPeerId());
  const [peerReady, setPeerReady] = useState<boolean>(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [phoneConnected, setPhoneConnected] = useState<boolean>(false);
  const [fallbackFrame, setFallbackFrame] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Local / USB camera states
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');

  // Shared visualizer controls
  const [rotation, setRotation] = useState<number>(0);
  const [frozen, setFrozen] = useState<boolean>(false);
  const frozenRef = useRef(false);
  frozenRef.current = frozen;

  const [paperBoost, setPaperBoost] = useState<boolean>(false);
  const [large, setLarge] = useState<boolean>(false);
  const [pos, setPos] = useState({ x: 24, y: 84 });
  const [error, setError] = useState<string | null>(null);

  const shareUrl = `${window.location.origin}${window.location.pathname}?phonecam=${peerId}`;

  // Generate QR code whenever peerId changes
  useEffect(() => {
    QRCode.toDataURL(shareUrl, {
      width: 220,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [shareUrl]);

  // Keep video element synced with remote stream whenever mode or connection changes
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
    setPeerReady(false);
    setPhoneConnected(false);
    setFallbackFrame(null);

    const peer = new Peer(peerId, PEER_CONFIG);
    peerRef.current = peer;

    peer.on('open', () => {
      if (!cancelled) {
        setPeerReady(true);
        setError(null);
      }
    });

    // 1. Primary: WebRTC HD Video Stream
    peer.on('call', (call) => {
      call.answer(); // Receive-only
      call.on('stream', (remoteStream) => {
        if (cancelled) return;
        remoteStreamRef.current = remoteStream;
        setFallbackFrame(null);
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

    // 2. Fallback & Handshake: PeerJS DataConnection (works even if video stream is blocked)
    peer.on('connection', (conn) => {
      conn.on('open', () => {
        conn.send({ type: 'ready' });
      });
      conn.on('data', (raw) => {
        if (cancelled || frozenRef.current) return;
        const msg = raw as { type?: string; data?: string };
        if (msg?.type === 'frame' && typeof msg.data === 'string') {
          setPhoneConnected(true);
          setFallbackFrame(msg.data);
          setError(null);
        }
      });
      conn.on('close', () => {
        if (!cancelled && !remoteStreamRef.current) {
          setPhoneConnected(false);
          setFallbackFrame(null);
        }
      });
    });

    peer.on('error', (err) => {
      console.error('PeerJS receiver error:', err);
      if (cancelled) return;
      if (err.type === 'unavailable-id') {
        setPeerId(createFreshPeerId());
      } else {
        setError(`কানেকশন এরর (${err.type})। ইন্টারনেট চেক করে Refresh দিন।`);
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
          setError('লোকাল বা USB ক্যামেরা পাওয়া যায়নি। ক্যামেরা কানেক্ট করে Allow দিন।');
        }
      });

    return () => {
      cancelled = true;
      if (stream) stream.getTracks().forEach((t) => t.stop());
    };
  }, [sourceType, selectedDeviceId, mode]);

  const toggleFreeze = () => {
    const v = videoRef.current;
    if (fallbackFrame) {
      setFrozen((f) => !f);
      return;
    }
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
    if (fallbackFrame) {
      onCaptureToSlide(fallbackFrame);
      return;
    }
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
      {/* Source Switcher */}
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
              title={frozen ? 'Unfreeze Live Feed' : 'Freeze Frame'}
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
      className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-slate-950 space-y-2.5 overflow-y-auto"
    >
      <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-bold">
        <Smartphone className="w-4 h-4" />
        <span>EduBoard Phone Cam — QR স্ক্যান করে কানেক্ট করুন</span>
      </div>

      {error ? (
        <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 space-y-2 max-w-xs">
          <div className="flex items-center justify-center gap-1.5 font-semibold">
            <AlertCircle className="w-4 h-4" />
            <span>{error}</span>
          </div>
          <button
            onClick={() => setPeerId(createFreshPeerId())}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            নতুন QR তৈরি করুন
          </button>
        </div>
      ) : qrDataUrl ? (
        <div className="p-2 rounded-2xl bg-white shadow-xl">
          <img src={qrDataUrl} alt="Scan with Phone Camera" className="w-36 h-36 block" />
        </div>
      ) : (
        <div className="w-36 h-36 rounded-2xl bg-slate-800 animate-pulse" />
      )}

      <div className="space-y-0.5 max-w-xs">
        <p className="text-xs text-slate-200 font-medium">
          ১. ফোনের ক্যামেরা দিয়ে QR স্ক্যান করে লিংক খুলুন
        </p>
        <p className="text-[11px] text-slate-400">
          ২. ফোনে Camera Allow দিলেই খাতা লাইভ চলে আসবে!
        </p>
      </div>

      <div className="flex items-center gap-2">
        <span
          className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] flex items-center gap-1.5 ${
            peerReady
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-slate-900 border-slate-700 text-amber-300'
          }`}
        >
          <Wifi className={`w-3 h-3 ${peerReady ? 'text-emerald-400' : 'animate-pulse'}`} />
          {peerReady ? `Ready (${peerId})` : 'Connecting server...'}
        </span>
        <button
          onClick={copyLink}
          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
        >
          {copiedLink ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          {copiedLink ? 'Copied!' : 'Copy'}
        </button>
      </div>

      {window.location.hostname === 'localhost' && (
        <p className="text-[10px] text-amber-300/90 max-w-xs">
          টিপস: ফোন থেকে কানেক্ট করতে GitHub Pages লিংক ওপেন করে QR স্ক্যান করুন!
        </p>
      )}
    </div>
  );

  // Always keep <video> mounted when in live feed mode (or hidden behind QR) so videoRef is never null!
  const LiveFeedContent = (
    <div className="relative w-full h-full bg-black flex items-center justify-center overflow-hidden">
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        style={videoFilterStyle}
        className={`w-full h-full object-contain transition-transform duration-200 ${
          fallbackFrame || !hasLiveFeed ? 'hidden' : 'block'
        }`}
      />

      {fallbackFrame && hasLiveFeed && (
        <img
          src={fallbackFrame}
          alt="Live Phone Notebook Feed"
          style={videoFilterStyle}
          className="w-full h-full object-contain transition-transform duration-200"
        />
      )}

      {sourceType === 'qr' && !phoneConnected && (
        <div className="absolute inset-0">{QRPairingPanel}</div>
      )}

      {sourceType === 'local' && error && (
        <div className="absolute inset-0 flex items-center justify-center p-4 text-center bg-slate-950">
          <p className="text-xs text-rose-300 leading-relaxed max-w-xs">{error}</p>
        </div>
      )}

      {frozen && hasLiveFeed && (
        <div className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-sky-500/90 text-slate-950 text-[10px] font-bold">
          FROZEN
        </div>
      )}
    </div>
  );

  // Full Board Mode
  if (mode === 'fullboard') {
    return (
      <>
        <div className="fixed inset-0 z-0 bg-black flex items-center justify-center overflow-hidden pointer-events-none">
          <div className={`w-full h-full ${!hasLiveFeed ? 'pointer-events-auto' : ''}`}>
            {LiveFeedContent}
          </div>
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
        large ? 'w-[640px] h-[460px]' : 'w-[430px] h-[380px]'
      } max-w-[92vw]`}
    >
      {ControlsBar}
      <div className="flex-1 min-h-0">{LiveFeedContent}</div>
    </div>
  );
};
