import React, { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Tablet,
  Wifi,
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
  type:
    | 'hover'
    | 'start'
    | 'move'
    | 'moves'
    | 'end'
    | 'erase'
    | 'laser'
    | 'undo'
    | 'prevPage'
    | 'nextPage';
  strokeId?: string;
  tool?: 'pen' | 'highlighter';
  color?: string;
  width?: number;
  nx?: number;
  ny?: number;
  pressure?: number;
  points?: { nx: number; ny: number }[];
}

export interface BoardSyncPayload {
  image: string;
  aspectRatio: number;
  pageIdx: number;
  totalPages: number;
}

interface WritingPadReceiverProps {
  onPadEvent: (ev: RemotePadEvent) => void;
  getBoardSnapshot: () => BoardSyncPayload | null;
  syncVersion: number;
  onClose: () => void;
}

function createPadRoomId(): string {
  return `pad-${Math.random().toString(36).slice(2, 8)}`;
}

export const WritingPadReceiver: React.FC<WritingPadReceiverProps> = ({
  onPadEvent,
  getBoardSnapshot,
  syncVersion,
  onClose,
}) => {
  const onPadEventRef = useRef(onPadEvent);
  onPadEventRef.current = onPadEvent;
  const getBoardSnapshotRef = useRef(getBoardSnapshot);
  getBoardSnapshotRef.current = getBoardSnapshot;
  const channelRef = useRef<ReturnType<typeof openRelayChannel> | null>(null);

  const [roomId, setRoomId] = useState<string>(() => createPadRoomId());
  const [serverReady, setServerReady] = useState(false);
  const [connected, setConnected] = useState(false);
  const [showQrModal, setShowQrModal] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Always uses the live Cloud SaaS URL (works worldwide across Wi-Fi, 4G/5G, and USB Tethering)
  const shareUrl = `${window.location.origin}${window.location.pathname}?writingpad=${roomId}`;

  useEffect(() => {
    QRCode.toDataURL(shareUrl, {
      width: 220,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [shareUrl]);

  useEffect(() => {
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
        if (type === 'hello' || type === 'requestSync') {
          setConnected(true);
          setShowQrModal(false);
          channel.publish({ type: 'ack' });
          const snap = getBoardSnapshotRef.current();
          if (snap) {
            channel.publish({ type: 'boardSync', ...snap }, 1);
          }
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

    channelRef.current = channel;

    return () => {
      cancelled = true;
      channelRef.current = null;
      channel.close();
    };
  }, [roomId]);

  // Automatically push updated board snapshot to Tablet whenever slide, PDF, theme, or elements change!
  useEffect(() => {
    if (!connected || !channelRef.current) return;
    const timer = window.setTimeout(() => {
      const snap = getBoardSnapshotRef.current();
      if (snap && channelRef.current) {
        channelRef.current.publish({ type: 'boardSync', ...snap }, 0);
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [connected, syncVersion]);

  const copyLink = useCallback(() => {
    navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }, [shareUrl]);

  // Compact Floating Status Pill once connected
  if (!showQrModal) {
    return (
      <div className="fixed top-20 right-4 z-40 flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/95 border border-emerald-500/50 shadow-xl backdrop-blur-md text-xs text-white">
        <CheckCircle2
          className={`w-3.5 h-3.5 ${connected ? 'text-emerald-400' : 'text-amber-400 animate-pulse'}`}
        />
        <span className="font-semibold">
          {connected ? 'Tablet Pad Live ✍️' : 'Waiting for Tablet...'}
        </span>
        <button
          onClick={() => setShowQrModal(true)}
          title="Show QR Code"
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
    <div className="fixed top-20 right-4 z-40 w-[345px] max-w-[92vw] rounded-2xl bg-slate-900/95 border border-indigo-500/50 shadow-2xl backdrop-blur-md overflow-hidden text-white">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Tablet className="w-4 h-4 text-indigo-400" />
          <span className="text-xs font-bold">Cloud Tablet / Mobile Writing Pad</span>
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

      {/* Body */}
      <div className="p-4 flex flex-col items-center text-center space-y-3">
        <p className="text-xs text-slate-200 font-medium leading-relaxed">
          যেকোনো ট্যাব বা মোবাইলকে ক্লাউড রাইটিং প্যাড হিসেবে কানেক্ট করুন
        </p>

        {error ? (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 space-y-2 w-full">
            <div className="flex items-center justify-center gap-1.5 font-semibold">
              <AlertCircle className="w-4 h-4" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => setRoomId(createPadRoomId())}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              নতুন QR তৈরি করুন
            </button>
          </div>
        ) : qrDataUrl ? (
          <div className="p-2.5 rounded-2xl bg-white shadow-xl">
            <img src={qrDataUrl} alt="Scan with Tablet or Phone" className="w-40 h-40 block" />
          </div>
        ) : (
          <div className="w-40 h-40 rounded-2xl bg-slate-800 animate-pulse" />
        )}

        <div className="text-[11px] text-slate-400 space-y-1">
          <p>১. ট্যাব বা ফোনের ক্যামেরা দিয়ে QR স্ক্যান করে লিংক খুলুন</p>
          <p>২. ট্যাবে পেন দিয়ে লিখলেই এখানে রিয়েল-টাইম লাইভ উঠবে! ✍️</p>
        </div>

        {/* Pro Speed Tip */}
        <div className="w-full px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-[10.5px] text-emerald-200 flex items-start gap-2 text-left">
          <Zap className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            <strong>সুপার-ফাস্ট স্পিড টিপস:</strong> Wi-Fi ছাড়াও USB কেবল লাগিয়ে ট্যাবের{' '}
            <strong>USB Tethering</strong> অন করে এই একই QR স্ক্যান করলে সবচেয়ে দ্রুত ও জিরো-ল্যাগ স্পিড পাবেন।
          </span>
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          <span
            className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] flex items-center gap-1.5 ${
              connected
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : serverReady
                ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300'
                : 'bg-slate-800 border-slate-700 text-amber-300'
            }`}
          >
            <Wifi className={`w-3 h-3 ${connected || serverReady ? '' : 'animate-pulse'}`} />
            {connected ? 'Connected!' : serverReady ? `Cloud Ready (${roomId})` : 'Connecting...'}
          </span>

          <button
            onClick={copyLink}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
      </div>
    </div>
  );
};
