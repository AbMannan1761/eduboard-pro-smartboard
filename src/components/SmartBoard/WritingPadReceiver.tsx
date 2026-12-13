import React, { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Tablet,
  Wifi,
  Usb,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  QrCode,
  Zap,
} from 'lucide-react';
import { openRelayChannel } from '../../utils/realtimeRelay';

export interface RemotePadEvent {
  type: 'hover' | 'start' | 'move' | 'end' | 'erase' | 'laser' | 'undo' | 'prevPage' | 'nextPage';
  strokeId?: string;
  tool?: 'pen' | 'highlighter';
  color?: string;
  width?: number;
  nx?: number;
  ny?: number;
  pressure?: number;
  points?: { nx: number; ny: number }[];
}

interface WritingPadReceiverProps {
  onPadEvent: (ev: RemotePadEvent) => void;
  onClose: () => void;
}

function createPadRoomId(): string {
  return `pad-${Math.random().toString(36).slice(2, 8)}`;
}

export const WritingPadReceiver: React.FC<WritingPadReceiverProps> = ({
  onPadEvent,
  onClose,
}) => {
  const onPadEventRef = useRef(onPadEvent);
  onPadEventRef.current = onPadEvent;

  const [connMode, setConnMode] = useState<'wireless' | 'usb'>('wireless');
  const [roomId, setRoomId] = useState<string>(() => createPadRoomId());
  const [serverReady, setServerReady] = useState(false);
  const [connected, setConnected] = useState(false);
  const [showQrModal, setShowQrModal] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // USB Direct Bridge state
  const [usbBridgeOnline, setUsbBridgeOnline] = useState(false);
  const [usbPadUrl, setUsbPadUrl] = useState('');
  const [usbRetryTick, setUsbRetryTick] = useState(0);

  const shareUrl =
    connMode === 'usb' && usbPadUrl
      ? usbPadUrl
      : `${window.location.origin}${window.location.pathname}?writingpad=${roomId}`;

  useEffect(() => {
    if (!shareUrl) return;
    QRCode.toDataURL(shareUrl, {
      width: 220,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [shareUrl]);

  // 1. Wireless Cloud Mode (MQTT-WSS)
  useEffect(() => {
    if (connMode !== 'wireless') return;
    let cancelled = false;
    setError(null);
    setServerReady(false);
    setConnected(false);

    const channel = openRelayChannel({
      roomId,
      role: 'host',
      onConnect: () => {
        if (!cancelled) {
          setServerReady(true);
          setError(null);
        }
      },
      onMessage: (data) => {
        if (cancelled) return;
        const type = data.type as string;
        if (type === 'hello') {
          setConnected(true);
          setShowQrModal(false);
          channel.publish({ type: 'ack' });
          return;
        }
        if (type === 'ping') {
          setConnected(true);
          channel.publish({ type: 'pong' });
          return;
        }
        setConnected(true);
        onPadEventRef.current(data as unknown as RemotePadEvent);
      },
      onError: (msg) => {
        if (!cancelled) setError(msg);
      },
    });

    return () => {
      cancelled = true;
      channel.close();
    };
  }, [connMode, roomId]);

  // 2. USB Direct Mode (Local WebSocket Bridge on 127.0.0.1:4789 — 2ms Zero-Lag!)
  useEffect(() => {
    if (connMode !== 'usb') return;
    let cancelled = false;
    let ws: WebSocket | null = null;

    setError(null);
    setConnected(false);
    setUsbBridgeOnline(false);
    setUsbPadUrl('');

    // Query local USB Bridge info
    fetch('http://127.0.0.1:4789/info')
      .then((r) => r.json())
      .then((info: { ok?: boolean; padUrl?: string }) => {
        if (cancelled || !info.ok) return;
        setUsbBridgeOnline(true);
        setUsbPadUrl(info.padUrl || 'http://127.0.0.1:4789/?writingpad=usb-direct&usb=1');

        ws = new WebSocket('ws://127.0.0.1:4789/?role=host');
        ws.onopen = () => {
          if (!cancelled) {
            setServerReady(true);
            setError(null);
          }
        };
        ws.onmessage = (ev) => {
          if (cancelled) return;
          try {
            const data = JSON.parse(String(ev.data)) as Record<string, unknown>;
            if (data.type === 'hello') {
              setConnected(true);
              setShowQrModal(false);
              ws?.send(JSON.stringify({ type: 'ack' }));
              return;
            }
            if (data.type === 'ping') {
              setConnected(true);
              ws?.send(JSON.stringify({ type: 'pong' }));
              return;
            }
            setConnected(true);
            onPadEventRef.current(data as unknown as RemotePadEvent);
          } catch {
            // ignore
          }
        };
        ws.onerror = () => {
          if (!cancelled) {
            setUsbBridgeOnline(false);
            setError('USB Bridge কানেক্ট করা যায়নি।');
          }
        };
        ws.onclose = () => {
          if (!cancelled) {
            setConnected(false);
          }
        };
      })
      .catch(() => {
        if (!cancelled) {
          setUsbBridgeOnline(false);
          setServerReady(false);
        }
      });

    return () => {
      cancelled = true;
      try {
        ws?.close();
      } catch {
        // ignore
      }
    };
  }, [connMode, usbRetryTick]);

  const copyLink = useCallback(() => {
    navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }, [shareUrl]);

  // Compact Floating Pill when connected/minimized
  if (!showQrModal) {
    return (
      <div className="fixed top-20 right-4 z-40 flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/95 border border-emerald-500/50 shadow-xl backdrop-blur-md text-xs text-white">
        <CheckCircle2
          className={`w-3.5 h-3.5 ${connected ? 'text-emerald-400' : 'text-amber-400 animate-pulse'}`}
        />
        <span className="font-semibold">
          {connected
            ? connMode === 'usb'
              ? 'USB Pad Live (2ms) ⚡'
              : 'Tablet Pad Live ✍️'
            : 'Waiting for Tablet...'}
        </span>
        <button
          onClick={() => setShowQrModal(true)}
          title="Show Connection Panel"
          className="p-1 rounded-full hover:bg-slate-800 text-slate-300 cursor-pointer"
        >
          <QrCode className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={onClose}
          title="Disconnect Writing Pad"
          className="p-1 rounded-full hover:bg-rose-500/20 text-rose-400 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="fixed top-20 right-4 z-40 w-[355px] max-w-[92vw] rounded-2xl bg-slate-900/95 border border-indigo-500/50 shadow-2xl backdrop-blur-md overflow-hidden text-white">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Tablet className="w-4 h-4 text-indigo-400" />
          <span className="text-xs font-bold">Mobile / Tablet Writing Pad</span>
        </div>
        <div className="flex items-center gap-1">
          {connected && (
            <button
              onClick={() => setShowQrModal(false)}
              className="px-2 py-0.5 rounded-lg bg-slate-800 text-[11px] text-slate-300 hover:text-white cursor-pointer"
            >
              Hide
            </button>
          )}
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mode Switcher: QR Wireless vs USB Direct (2ms) */}
      <div className="px-4 pt-3">
        <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-semibold">
          <button
            onClick={() => setConnMode('wireless')}
            className={`py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
              connMode === 'wireless'
                ? 'bg-indigo-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            <span>QR Wireless</span>
          </button>
          <button
            onClick={() => setConnMode('usb')}
            className={`py-1.5 rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer ${
              connMode === 'usb'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Usb className="w-3.5 h-3.5" />
            <span>USB Direct (2ms)</span>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 flex flex-col items-center text-center space-y-3">
        {connMode === 'usb' && !usbBridgeOnline ? (
          <div className="w-full space-y-3 py-1">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
              <Zap className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-white">
                USB Direct Mode (Zero-Lag 2ms)
              </div>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                কোনো ইন্টারনেট ল্যাগ ছাড়াই USB কেবল দিয়ে Wacom ট্যাবলেটের স্পিডে লিখুন:
              </p>
            </div>
            <div className="text-left p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300 space-y-1.5">
              <p>
                <strong className="text-emerald-400">১.</strong> ট্যাবটা USB কেবল দিয়ে ল্যাপটপে লাগিয়ে ট্যাবের{' '}
                <strong>USB Tethering</strong> অন করুন।
              </p>
              <p>
                <strong className="text-emerald-400">২.</strong> প্রজেক্ট ফোল্ডার থেকে{' '}
                <code className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-300">
                  start-usb-pad.bat
                </code>{' '}
                ডাবল-ক্লিক করুন।
              </p>
              <p>
                <strong className="text-emerald-400">৩.</strong> নিচের <strong>Connect USB</strong> বাটনে ক্লিক করুন!
              </p>
            </div>

            <button
              onClick={() => setUsbRetryTick((t) => t + 1)}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-600/20 cursor-pointer"
            >
              <Usb className="w-4 h-4" />
              <span>Connect USB Bridge</span>
            </button>
          </div>
        ) : (
          <>
            <p className="text-xs text-slate-200 font-medium leading-relaxed">
              {connMode === 'usb'
                ? '🟢 USB Bridge চালু আছে! ট্যাব দিয়ে এই লোকাল USB QR স্ক্যান করুন:'
                : 'আপনার মোবাইল বা ট্যাবকে ওয়্যারলেস রাইটিং প্যাড হিসেবে ব্যবহার করুন!'}
            </p>

            {error ? (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 space-y-2 w-full">
                <div className="flex items-center justify-center gap-1.5 font-semibold">
                  <AlertCircle className="w-4 h-4" />
                  <span>{error}</span>
                </div>
                <button
                  onClick={() =>
                    connMode === 'usb'
                      ? setUsbRetryTick((t) => t + 1)
                      : setRoomId(createPadRoomId())
                  }
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  আবার চেষ্টা করুন
                </button>
              </div>
            ) : qrDataUrl ? (
              <div className="p-2.5 rounded-2xl bg-white shadow-xl">
                <img src={qrDataUrl} alt="Scan with Tablet or Phone" className="w-40 h-40 block" />
              </div>
            ) : (
              <div className="w-40 h-40 rounded-2xl bg-slate-800 animate-pulse" />
            )}

            <div className="text-[11px] text-slate-400 space-y-0.5">
              {connMode === 'usb' ? (
                <>
                  <p>১. ট্যাব দিয়ে QR স্ক্যান করুন (সরাসরি USB/LAN দিয়ে খুলবে)</p>
                  <p>২. মাত্র ২ মিলিসেকেন্ডে জিরো-ল্যাগ লাইভ লেখা উঠবে! ⚡</p>
                </>
              ) : (
                <>
                  <p>১. ট্যাব বা ফোনের ক্যামেরা দিয়ে এই QR কোড স্ক্যান করুন</p>
                  <p>২. ট্যাবে পেন দিয়ে লিখলেই এখানে রিয়েল-টাইম লাইভ উঠবে! ✍️</p>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <span
                className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] flex items-center gap-1.5 ${
                  connected
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : serverReady
                    ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300'
                    : 'bg-slate-800 border-slate-700 text-amber-300'
                }`}
              >
                {connMode === 'usb' ? (
                  <Usb className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Wifi className={`w-3 h-3 ${connected || serverReady ? '' : 'animate-pulse'}`} />
                )}
                {connected
                  ? connMode === 'usb'
                    ? 'USB Live!'
                    : 'Connected!'
                  : serverReady
                  ? connMode === 'usb'
                    ? 'USB Ready (2ms)'
                    : `Ready (${roomId})`
                  : 'Connecting...'}
              </span>

              <button
                onClick={copyLink}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
