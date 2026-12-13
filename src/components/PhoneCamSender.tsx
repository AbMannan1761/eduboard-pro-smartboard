import React, { useCallback, useEffect, useRef, useState } from 'react';
import Peer, { type DataConnection, type MediaConnection } from 'peerjs';
import {
  Camera,
  RefreshCw,
  SwitchCamera,
  Flashlight,
  Wifi,
  CheckCircle2,
  AlertCircle,
  GraduationCap,
} from 'lucide-react';

interface PhoneCamSenderProps {
  targetPeerId: string;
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

export const PhoneCamSender: React.FC<PhoneCamSenderProps> = ({ targetPeerId }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const peerRef = useRef<Peer | null>(null);
  const callRef = useRef<MediaConnection | null>(null);
  const connRef = useRef<DataConnection | null>(null);
  const frameIntervalRef = useRef<number | null>(null);
  const mediaConnectedRef = useRef<boolean>(false);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [torchOn, setTorchOn] = useState(false);
  const [status, setStatus] = useState<'starting' | 'connecting' | 'connected' | 'error'>('starting');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const stopFrameLoop = () => {
    if (frameIntervalRef.current !== null) {
      window.clearInterval(frameIntervalRef.current);
      frameIntervalRef.current = null;
    }
  };

  const cleanup = useCallback(() => {
    stopFrameLoop();
    mediaConnectedRef.current = false;

    try {
      callRef.current?.close();
    } catch {
      // ignore
    }
    callRef.current = null;

    try {
      connRef.current?.close();
    } catch {
      // ignore
    }
    connRef.current = null;

    try {
      peerRef.current?.destroy();
    } catch {
      // ignore
    }
    peerRef.current = null;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const startDataFrameFallback = (conn: DataConnection) => {
    stopFrameLoop();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    frameIntervalRef.current = window.setInterval(() => {
      if (mediaConnectedRef.current || !conn.open) {
        if (mediaConnectedRef.current) stopFrameLoop();
        return;
      }
      const v = videoRef.current;
      if (!v || v.videoWidth === 0) return;

      const targetW = 720;
      const scale = targetW / v.videoWidth;
      canvas.width = targetW;
      canvas.height = Math.round(v.videoHeight * scale);
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.65);
      try {
        conn.send({ type: 'frame', data: dataUrl });
      } catch {
        // ignore transient send errors
      }
    }, 110); // ~9 FPS crisp fallback
  };

  const startCameraAndCall = useCallback(
    async (mode: 'environment' | 'user') => {
      cleanup();
      setStatus('starting');
      setErrorMsg(null);
      setTorchOn(false);

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30 },
          },
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }

        // Keep screen awake on the notebook stand
        try {
          const nav = navigator as unknown as {
            wakeLock?: { request: (type: 'screen') => Promise<unknown> };
          };
          await nav.wakeLock?.request('screen');
        } catch {
          // ignore
        }

        setStatus('connecting');

        const peer = new Peer(PEER_CONFIG);
        peerRef.current = peer;

        peer.on('open', () => {
          // 1. Primary HD WebRTC Video Call
          const call = peer.call(targetPeerId, stream);
          callRef.current = call;

          const pc = call.peerConnection;
          if (pc) {
            pc.addEventListener('connectionstatechange', () => {
              if (pc.connectionState === 'connected') {
                mediaConnectedRef.current = true;
                stopFrameLoop();
                setStatus('connected');
                setErrorMsg(null);
              }
            });
          }

          // 2. DataChannel Handshake + Automatic Safe Fallback
          const conn = peer.connect(targetPeerId, { reliable: false });
          connRef.current = conn;

          conn.on('open', () => {
            setStatus('connected');
            setErrorMsg(null);
            // If WebRTC video hasn't connected within 2.5s, auto-stream crisp frames!
            window.setTimeout(() => {
              if (!mediaConnectedRef.current && conn.open) {
                startDataFrameFallback(conn);
              }
            }, 2500);
          });

          conn.on('close', () => {
            if (!mediaConnectedRef.current) {
              stopFrameLoop();
              setStatus('error');
              setErrorMsg('ল্যাপটপের সাথে কানেকশন বিচ্ছিন্ন হয়েছে। Reconnect দিন।');
            }
          });
        });

        peer.on('error', (err) => {
          console.error('PeerJS sender error:', err);
          setStatus('error');
          setErrorMsg(
            `কানেক্ট হয়নি (${err.type})। ল্যাপটপে Document Camera (Phone QR) খোলা আছে কিনা দেখুন এবং একই Wi-Fi ব্যবহার করুন।`
          );
        });
      } catch (err) {
        console.error(err);
        setStatus('error');
        setErrorMsg(
          'ফোনের ক্যামেরা চালু করা যায়নি। ব্রাউজার থেকে Camera Permission Allow করুন।'
        );
      }
    },
    [cleanup, targetPeerId]
  );

  useEffect(() => {
    startCameraAndCall(facingMode);
    return () => cleanup();
  }, [facingMode, startCameraAndCall, cleanup]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      const next = !torchOn;
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      // Torch not supported
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col justify-between">
      {/* Top Bar */}
      <header className="px-4 py-3 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-500 to-emerald-400 flex items-center justify-center">
            <GraduationCap className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="text-sm font-bold leading-tight">EduBoard Phone Cam</div>
            <div className="text-[11px] text-slate-400 font-mono">Room: {targetPeerId}</div>
          </div>
        </div>

        <div
          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1.5 ${
            status === 'connected'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
              : status === 'error'
              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
              : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
          }`}
        >
          {status === 'connected' ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>LIVE</span>
            </>
          ) : status === 'error' ? (
            <>
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Offline</span>
            </>
          ) : (
            <>
              <Wifi className="w-3.5 h-3.5 animate-pulse" />
              <span>Connecting...</span>
            </>
          )}
        </div>
      </header>

      {/* Live Camera Viewfinder */}
      <main className="flex-1 relative bg-black flex items-center justify-center overflow-hidden">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="w-full h-full object-cover"
        />

        {status === 'connected' && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-black/70 border border-emerald-500/40 backdrop-blur-md text-xs text-emerald-200 font-medium whitespace-nowrap">
            🟢 ল্যাপটপে লাইভ দেখাচ্ছে — ফোনটা খাতার ওপর রাখুন
          </div>
        )}

        {errorMsg && (
          <div className="absolute inset-x-4 bottom-6 p-4 rounded-2xl bg-slate-900/95 border border-rose-500/40 text-center space-y-3 shadow-2xl">
            <p className="text-xs text-rose-200 leading-relaxed">{errorMsg}</p>
            <button
              onClick={() => startCameraAndCall(facingMode)}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              আবার কানেক্ট করুন (Reconnect)
            </button>
          </div>
        )}
      </main>

      {/* Bottom Mobile Controls */}
      <footer className="px-4 py-4 bg-slate-900 border-t border-slate-800 flex items-center justify-around">
        <button
          onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
          className="flex flex-col items-center gap-1 text-xs text-slate-300 hover:text-white cursor-pointer"
        >
          <div className="p-3 rounded-2xl bg-slate-800">
            <SwitchCamera className="w-5 h-5" />
          </div>
          <span>ক্যামেরা বদলান</span>
        </button>

        <button
          onClick={toggleTorch}
          className="flex flex-col items-center gap-1 text-xs text-slate-300 hover:text-white cursor-pointer"
        >
          <div className={`p-3 rounded-2xl ${torchOn ? 'bg-amber-500 text-slate-950' : 'bg-slate-800'}`}>
            <Flashlight className="w-5 h-5" />
          </div>
          <span>{torchOn ? 'ফ্ল্যাশ অন' : 'ফ্ল্যাশলাইট'}</span>
        </button>

        <button
          onClick={() => startCameraAndCall(facingMode)}
          className="flex flex-col items-center gap-1 text-xs text-slate-300 hover:text-white cursor-pointer"
        >
          <div className="p-3 rounded-2xl bg-indigo-600 text-white">
            <Camera className="w-5 h-5" />
          </div>
          <span>রিকানেক্ট</span>
        </button>
      </footer>
    </div>
  );
};
