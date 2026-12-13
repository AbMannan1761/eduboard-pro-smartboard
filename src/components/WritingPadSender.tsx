import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pen,
  Highlighter,
  Sparkles,
  Eraser,
  Undo2,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Wifi,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  GraduationCap,
  Hand,
} from 'lucide-react';
import { INK_COLORS } from '../types/board';
import { openRelayChannel, type RelayChannel } from '../utils/realtimeRelay';

interface WritingPadSenderProps {
  targetPeerId: string;
}

type PadTool = 'pen' | 'highlighter' | 'laser' | 'eraser';

export const WritingPadSender: React.FC<WritingPadSenderProps> = ({ targetPeerId }) => {
  const mainRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const channelRef = useRef<RelayChannel | null>(null);
  const isDrawingRef = useRef(false);
  const currentStrokeIdRef = useRef<string | null>(null);
  const currentStrokePointsRef = useRef<{ nx: number; ny: number }[]>([]);
  const pendingBatchRef = useRef<{ nx: number; ny: number }[]>([]);
  const batchTimerRef = useRef<number | null>(null);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const lastSendTimeRef = useRef<number>(0);

  const [status, setStatus] = useState<'connecting' | 'connected' | 'error'>('connecting');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tool, setTool] = useState<PadTool>('pen');
  const [color, setColor] = useState<string>('#ffffff');
  const [width, setWidth] = useState<number>(4);
  const [penOnly, setPenOnly] = useState<boolean>(false);

  // Live synced Laptop SmartBoard Mirror state
  const [syncedImg, setSyncedImg] = useState<string | null>(null);
  const [boardAspect, setBoardAspect] = useState<number>(16 / 9);
  const [slideInfo, setSlideInfo] = useState<{ current: number; total: number } | null>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 800, h: 450 });

  const sendMsg = useCallback((payload: Record<string, unknown>, qos: 0 | 1 = 0) => {
    channelRef.current?.publish(payload, qos);
  }, []);

  const flushMoveBatch = useCallback(() => {
    if (batchTimerRef.current !== null) {
      window.clearTimeout(batchTimerRef.current);
      batchTimerRef.current = null;
    }
    if (pendingBatchRef.current.length > 0 && currentStrokeIdRef.current) {
      const pts = pendingBatchRef.current;
      pendingBatchRef.current = [];
      sendMsg({
        type: 'moves',
        strokeId: currentStrokeIdRef.current,
        points: pts,
      });
    }
  }, [sendMsg]);

  const clearLocalCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, []);

  const connectToBoard = useCallback(() => {
    channelRef.current?.close();
    setStatus('connecting');
    setErrorMsg(null);

    const channel = openRelayChannel({
      roomId: targetPeerId,
      role: 'client',
      onConnect: () => {
        channel.publish({ type: 'hello' }, 1);
        setStatus('connected');
        setErrorMsg(null);
      },
      onMessage: (data) => {
        const type = data.type as string;
        if (type === 'ack' || type === 'pong') {
          setStatus('connected');
          setErrorMsg(null);
          return;
        }
        if (type === 'boardSync' && typeof data.image === 'string') {
          setSyncedImg(data.image);
          if (typeof data.aspectRatio === 'number' && data.aspectRatio > 0.3 && data.aspectRatio < 4) {
            setBoardAspect(data.aspectRatio);
          }
          if (typeof data.pageIdx === 'number' && typeof data.totalPages === 'number') {
            setSlideInfo({ current: data.pageIdx + 1, total: data.totalPages });
          }
          // Clear temporary local ink if not mid-stroke, since committed strokes are now in syncedImg!
          if (!isDrawingRef.current) {
            clearLocalCanvas();
          }
        }
      },
      onError: (msg) => {
        setStatus('error');
        setErrorMsg(`কানেকশন এরর: ${msg}`);
      },
    });

    channelRef.current = channel;
  }, [targetPeerId, clearLocalCanvas]);

  useEffect(() => {
    connectToBoard();

    const hb = window.setInterval(() => {
      channelRef.current?.publish({ type: 'ping' });
    }, 5000);

    try {
      const nav = navigator as unknown as {
        wakeLock?: { request: (type: 'screen') => Promise<unknown> };
      };
      nav.wakeLock?.request('screen').catch(() => {});
    } catch {
      // ignore
    }

    return () => {
      window.clearInterval(hb);
      if (batchTimerRef.current !== null) window.clearTimeout(batchTimerRef.current);
      channelRef.current?.close();
    };
  }, [connectToBoard]);

  // Fit the exact 1:1 aspect-ratio stage cleanly inside <main> so Tablet coordinates match Laptop PDF pixel-for-pixel!
  useEffect(() => {
    const updateStageSize = () => {
      const el = mainRef.current;
      if (!el) return;
      const availW = el.clientWidth;
      const availH = el.clientHeight;
      if (availW <= 0 || availH <= 0) return;

      let w = availW;
      let h = w / boardAspect;
      if (h > availH) {
        h = availH;
        w = h * boardAspect;
      }
      setStageSize({ w: Math.floor(w), h: Math.floor(h) });
    };

    updateStageSize();
    window.addEventListener('resize', updateStageSize);
    return () => window.removeEventListener('resize', updateStageSize);
  }, [boardAspect]);

  // Keep canvas pixel buffer matched to stageSize
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const tw = Math.max(1, Math.round(stageSize.w * dpr));
    const th = Math.max(1, Math.round(stageSize.h * dpr));
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }
  }, [stageSize]);

  const getNormalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    return {
      x,
      y,
      nx: +Math.max(0, Math.min(1, x / rect.width)).toFixed(4),
      ny: +Math.max(0, Math.min(1, y / rect.height)).toFixed(4),
    };
  };

  const drawLocalSegment = (x1: number, y1: number, x2: number, y2: number) => {
    const canvas = canvasRef.current;
    if (!canvas || tool === 'laser' || tool === 'eraser') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.lineWidth = tool === 'highlighter' ? Math.max(16, width * 3.5) : width;
    ctx.globalAlpha = tool === 'highlighter' ? 0.3 : 0.9;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (penOnly && e.pointerType === 'touch') return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    const pt = getNormalizedPoint(e);
    isDrawingRef.current = true;
    lastPointRef.current = { x: pt.x, y: pt.y };

    if (tool === 'laser') {
      sendMsg({ type: 'laser', nx: pt.nx, ny: pt.ny });
      return;
    }
    if (tool === 'eraser') {
      sendMsg({ type: 'erase', nx: pt.nx, ny: pt.ny });
      return;
    }

    const strokeId = `pad_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    currentStrokeIdRef.current = strokeId;
    currentStrokePointsRef.current = [{ nx: pt.nx, ny: pt.ny }];
    pendingBatchRef.current = [];

    sendMsg(
      {
        type: 'start',
        strokeId,
        tool,
        color,
        width,
        nx: pt.nx,
        ny: pt.ny,
        pressure: e.pressure || 0.5,
      },
      1
    );
    drawLocalSegment(pt.x, pt.y, pt.x + 0.5, pt.y + 0.5);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (penOnly && e.pointerType === 'touch') return;
    const pt = getNormalizedPoint(e);
    const now = performance.now();

    if (!isDrawingRef.current) {
      if ((e.pointerType === 'pen' || e.pointerType === 'mouse') && now - lastSendTimeRef.current > 45) {
        lastSendTimeRef.current = now;
        sendMsg({ type: 'hover', nx: pt.nx, ny: pt.ny });
      }
      return;
    }

    e.preventDefault();

    if (tool === 'laser') {
      if (now - lastSendTimeRef.current > 25) {
        lastSendTimeRef.current = now;
        sendMsg({ type: 'laser', nx: pt.nx, ny: pt.ny });
      }
      return;
    }
    if (tool === 'eraser') {
      if (now - lastSendTimeRef.current > 35) {
        lastSendTimeRef.current = now;
        sendMsg({ type: 'erase', nx: pt.nx, ny: pt.ny });
      }
      return;
    }

    const last = lastPointRef.current;
    if (last && Math.hypot(pt.x - last.x, pt.y - last.y) < 2) return;

    if (last) {
      drawLocalSegment(last.x, last.y, pt.x, pt.y);
    }
    lastPointRef.current = { x: pt.x, y: pt.y };

    if (currentStrokeIdRef.current) {
      const p = { nx: pt.nx, ny: pt.ny };
      currentStrokePointsRef.current.push(p);
      pendingBatchRef.current.push(p);

      if (batchTimerRef.current === null) {
        batchTimerRef.current = window.setTimeout(flushMoveBatch, 20);
      }
    }
  };

  const handlePointerUp = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    lastPointRef.current = null;
    flushMoveBatch();

    if (currentStrokeIdRef.current) {
      sendMsg(
        {
          type: 'end',
          strokeId: currentStrokeIdRef.current,
          tool,
          color,
          width,
          points: currentStrokePointsRef.current,
        },
        1
      );
      currentStrokeIdRef.current = null;
      currentStrokePointsRef.current = [];
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950 text-white flex flex-col select-none overflow-hidden">
      <header className="px-3 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-indigo-500 to-cyan-400 flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold leading-tight truncate">EduBoard Sync Pad</div>
            <div className="text-[10px] text-slate-400 font-mono truncate">{targetPeerId}</div>
          </div>
        </div>

        {/* Slide Switcher + Sync + Undo + Palm Rejection */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              sendMsg({ type: 'prevPage' }, 1);
              clearLocalCanvas();
            }}
            title="Previous Slide"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {slideInfo && (
            <span className="px-2 py-1 rounded-lg bg-slate-800/80 text-[11px] font-mono font-semibold text-indigo-300">
              {slideInfo.current}/{slideInfo.total}
            </span>
          )}

          <button
            onClick={() => {
              sendMsg({ type: 'nextPage' }, 1);
              clearLocalCanvas();
            }}
            title="Next Slide"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            onClick={() => sendMsg({ type: 'requestSync' }, 1)}
            title="Sync Laptop Screen Now (ল্যাপটপের প্যানেল রিফ্রেশ করুন)"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-400 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => sendMsg({ type: 'undo' }, 1)}
            title="Undo on Board"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>

          <button
            onClick={() => setPenOnly((p) => !p)}
            title="Stylus Pen Only (Palm Rejection)"
            className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
              penOnly ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
            }`}
          >
            <Hand className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{penOnly ? 'Pen Only' : 'Touch+Pen'}</span>
          </button>
        </div>

        <div
          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 shrink-0 ${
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
              <span>SYNCED</span>
            </>
          ) : status === 'error' ? (
            <>
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Offline</span>
            </>
          ) : (
            <>
              <Wifi className="w-3.5 h-3.5 animate-pulse" />
              <span>...</span>
            </>
          )}
        </div>
      </header>

      {/* Centered 1:1 Aspect-Ratio Synced Laptop SmartBoard Stage */}
      <main
        ref={mainRef}
        className="flex-1 relative bg-slate-950 flex items-center justify-center overflow-hidden p-1"
      >
        <div
          style={{ width: stageSize.w, height: stageSize.h }}
          className="relative rounded-lg overflow-hidden border border-slate-800 shadow-2xl bg-slate-900"
        >
          {/* Synced Live Laptop PDF / Slide Background */}
          {syncedImg ? (
            <img
              src={syncedImg}
              alt="Synced Laptop SmartBoard"
              draggable={false}
              className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-400 pointer-events-none">
              {status === 'connected'
                ? 'ল্যাপটপের বোর্ড সিঙ্ক হচ্ছে... (এখানেই PDF ও স্লাইড দেখা যাবে)'
                : 'ক্লাউড সার্ভারের সাথে কানেক্ট হচ্ছে...'}
            </div>
          )}

          {/* Transparent Interactive Drawing Layer aligned 1:1 over the synced slide */}
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="absolute inset-0 z-10 w-full h-full block smartboard-canvas"
          />
        </div>

        {errorMsg && (
          <div className="absolute inset-x-4 bottom-4 z-20 p-3.5 rounded-2xl bg-slate-900/95 border border-rose-500/40 text-center space-y-2 shadow-2xl">
            <p className="text-xs text-rose-200">{errorMsg}</p>
            <button
              onClick={connectToBoard}
              className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reconnect
            </button>
          </div>
        )}
      </main>

      <footer className="px-3 py-2 bg-slate-900 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1">
          {(
            [
              { id: 'pen', icon: <Pen className="w-4 h-4" />, label: 'Pen' },
              { id: 'highlighter', icon: <Highlighter className="w-4 h-4" />, label: 'Highlight' },
              { id: 'laser', icon: <Sparkles className="w-4 h-4 text-rose-400" />, label: 'Laser' },
              { id: 'eraser', icon: <Eraser className="w-4 h-4" />, label: 'Eraser' },
            ] as { id: PadTool; icon: React.ReactNode; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTool(t.id)}
              title={t.label}
              className={`p-2 rounded-xl transition cursor-pointer ${
                tool === t.id
                  ? 'bg-indigo-600 text-white shadow'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              {t.icon}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {INK_COLORS.slice(0, 6).map((c) => (
            <button
              key={c}
              onClick={() => setColor(c)}
              style={{ backgroundColor: c }}
              className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                color === c ? 'border-indigo-400 scale-110' : 'border-slate-600'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="range"
            min={2}
            max={14}
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
            className="w-20 accent-indigo-500 cursor-pointer"
          />
          <button
            onClick={clearLocalCanvas}
            title="Clear Local Preview"
            className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-medium flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-400" />
            <span>Clear</span>
          </button>
        </div>
      </footer>
    </div>
  );
};
