import React, { useEffect, useRef, useState } from 'react';
import Peer from 'peerjs';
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
} from 'lucide-react';

export interface RemotePadEvent {
  type: 'hover' | 'start' | 'move' | 'end' | 'erase' | 'laser' | 'undo' | 'prevPage' | 'nextPage';
  strokeId?: string;
  tool?: 'pen' | 'highlighter';
  color?: string;
  width?: number;
  nx?: number;
  ny?: number;
  pressure?: number;
}

interface WritingPadReceiverProps {
  onPadEvent: (ev: RemotePadEvent) => void;
  onClose: () => void;
}

const PEER_CONFIG = {
  debug: 0,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
    ],
  },
};

function createPadPeerId(): string {
  return `eduboard-pad-${Math.random().toString(36).slice(2, 7)}`;
}

export const WritingPadReceiver: React.FC<WritingPadReceiverProps> = ({
  onPadEvent,
  onClose,
}) => {
  const onPadEventRef = useRef(onPadEvent);
  onPadEventRef.current = onPadEvent;

  const [peerId, setPeerId] = useState<string>(() => createPadPeerId());
  const [peerReady, setPeerReady] = useState(false);
  const [connected, setConnected] = useState(false);
  const [showQrModal, setShowQrModal] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shareUrl = `${window.location.origin}${window.location.pathname}?writingpad=${peerId}`;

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
    setPeerReady(false);
    setConnected(false);

    const peer = new Peer(peerId, PEER_CONFIG);

    peer.on('open', () => {
      if (!cancelled) {
        setPeerReady(true);
        setError(null);
      }
    });

    peer.on('connection', (conn) => {
      conn.on('open', () => {
        if (!cancelled) {
          setConnected(true);
          setShowQrModal(false); // Auto-minimize once tablet connects so board is 100% unobstructed!
          setError(null);
        }
      });

      conn.on('data', (raw) => {
        if (cancelled) return;
        const ev = raw as RemotePadEvent;
        if (ev && ev.type) {
          onPadEventRef.current(ev);
        }
      });

      conn.on('close', () => {
        if (!cancelled) {
          setConnected(false);
        }
      });
    });

    peer.on('error', (err) => {
      console.error('WritingPad receiver error:', err);
      if (cancelled) return;
      if (err.type === 'unavailable-id') {
        setPeerId(createPadPeerId());
      } else {
        setError(`কানেকশন এরর (${err.type})। নতুন QR তৈরি করে চেষ্টা করুন।`);
      }
    });

    return () => {
      cancelled = true;
      try {
        peer.destroy();
      } catch {
        // ignore
      }
    };
  }, [peerId]);

  const copyLink = () => {
    navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  // Compact Floating Status Pill when minimized / connected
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
    <div className="fixed top-20 right-4 z-40 w-[340px] max-w-[92vw] rounded-2xl bg-slate-900/95 border border-indigo-500/50 shadow-2xl backdrop-blur-md overflow-hidden text-white">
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

      {/* Body */}
      <div className="p-4 flex flex-col items-center text-center space-y-3">
        <p className="text-xs text-slate-200 font-medium leading-relaxed">
          আপনার মোবাইল বা ট্যাবকে ওয়্যারলেস রাইটিং প্যাড হিসেবে ব্যবহার করুন!
        </p>

        {error ? (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 space-y-2 w-full">
            <div className="flex items-center justify-center gap-1.5 font-semibold">
              <AlertCircle className="w-4 h-4" />
              <span>{error}</span>
            </div>
            <button
              onClick={() => setPeerId(createPadPeerId())}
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

        <div className="text-[11px] text-slate-400 space-y-0.5">
          <p>১. ট্যাব বা ফোনের ক্যামেরা দিয়ে এই QR কোড স্ক্যান করুন</p>
          <p>২. ট্যাবে পেন দিয়ে লিখলেই এখানে রিয়েল-টাইম লাইভ উঠবে! ✍️</p>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <span
            className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] flex items-center gap-1.5 ${
              connected
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : peerReady
                ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300'
                : 'bg-slate-800 border-slate-700 text-amber-300'
            }`}
          >
            <Wifi className={`w-3 h-3 ${connected || peerReady ? '' : 'animate-pulse'}`} />
            {connected ? 'Connected!' : peerReady ? `Ready (${peerId})` : 'Connecting...'}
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
