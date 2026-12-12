import React, { useEffect, useRef, useState } from 'react';
import { X, RotateCw, Play, Pause, RotateCcw, Plus, Minus } from 'lucide-react';

interface TeachingOverlaysProps {
  showRuler: boolean;
  onCloseRuler: () => void;
  showProtractor: boolean;
  onCloseProtractor: () => void;
  showSpotlight: boolean;
  onCloseSpotlight: () => void;
  showCurtain: boolean;
  onCloseCurtain: () => void;
  showTimer: boolean;
  onCloseTimer: () => void;
}

export const TeachingOverlays: React.FC<TeachingOverlaysProps> = ({
  showRuler,
  onCloseRuler,
  showProtractor,
  onCloseProtractor,
  showSpotlight,
  onCloseSpotlight,
  showCurtain,
  onCloseCurtain,
  showTimer,
  onCloseTimer,
}) => {
  // Ruler state
  const [rulerPos, setRulerPos] = useState({ x: 240, y: 220 });
  const [rulerAngle, setRulerAngle] = useState(0);

  // Protractor state
  const [protPos, setProtPos] = useState({ x: 420, y: 260 });

  // Spotlight state
  const [spotPos, setSpotPos] = useState({ x: 560, y: 340 });
  const [spotRadius, setSpotRadius] = useState(145);

  // Curtain height %
  const [curtainHeight, setCurtainHeight] = useState(45);

  // Timer state
  const [timerSec, setTimerSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerPos, setTimerPos] = useState({ x: 24, y: 84 });

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setTimerSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Generic pointer drag helper
  const startDrag = (
    e: React.PointerEvent,
    startX: number,
    startY: number,
    onMove: (nx: number, ny: number) => void
  ) => {
    e.stopPropagation();
    const ox = e.clientX;
    const oy = e.clientY;
    const handleMove = (ev: PointerEvent) => {
      onMove(startX + (ev.clientX - ox), startY + (ev.clientY - oy));
    };
    const handleUp = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const curtainDraggingRef = useRef(false);

  const handleCurtainPointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    curtainDraggingRef.current = true;
    const handleMove = (ev: PointerEvent) => {
      if (!curtainDraggingRef.current) return;
      const pct = Math.min(92, Math.max(8, (ev.clientY / window.innerHeight) * 100));
      setCurtainHeight(pct);
    };
    const handleUp = () => {
      curtainDraggingRef.current = false;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const formatTimer = (s: number) => {
    const mins = Math.floor(s / 60)
      .toString()
      .padStart(2, '0');
    const secs = (s % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  };

  return (
    <>
      {/* 1. Spotlight Focus Overlay */}
      {showSpotlight && (
        <div
          className="fixed inset-0 z-20 pointer-events-none"
          style={{
            background: `radial-gradient(circle ${spotRadius}px at ${spotPos.x}px ${spotPos.y}px, transparent 0%, rgba(2,6,23,0.84) 100%)`,
          }}
        >
          {/* Draggable ring handle */}
          <div
            onPointerDown={(e) =>
              startDrag(e, spotPos.x, spotPos.y, (nx, ny) => setSpotPos({ x: nx, y: ny }))
            }
            style={{
              left: spotPos.x - spotRadius,
              top: spotPos.y - spotRadius,
              width: spotRadius * 2,
              height: spotRadius * 2,
            }}
            className="absolute rounded-full border-2 border-amber-400/80 shadow-[0_0_25px_rgba(251,191,36,0.35)] cursor-move pointer-events-auto"
          >
            <div className="absolute -top-11 left-1/2 -translate-x-1/2 flex items-center gap-1 bg-slate-900/95 border border-slate-700 rounded-full px-2.5 py-1 text-xs text-white shadow-lg">
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setSpotRadius((r) => Math.max(70, r - 25))}
                className="p-1 hover:text-amber-300 cursor-pointer"
                title="Shrink Spotlight"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="px-1 text-[11px] font-medium text-slate-300">Spotlight</span>
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setSpotRadius((r) => Math.min(340, r + 25))}
                className="p-1 hover:text-amber-300 cursor-pointer"
                title="Expand Spotlight"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onCloseSpotlight}
                className="p-1 ml-1 text-rose-400 hover:text-rose-300 cursor-pointer"
                title="Close Spotlight"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Screen Shade / Curtain Reveal */}
      {showCurtain && (
        <div
          style={{ height: `${curtainHeight}vh` }}
          className="fixed bottom-0 left-0 right-0 z-20 bg-slate-900/95 border-t-2 border-indigo-500 backdrop-blur-md flex flex-col items-center justify-start shadow-2xl"
        >
          <div
            onPointerDown={handleCurtainPointerDown}
            className="-mt-4 px-5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-2 cursor-ns-resize shadow-lg select-none"
          >
            <span>⇅ Drag Curtain to Reveal Board</span>
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onCloseCurtain}
              className="ml-1 p-0.5 rounded hover:bg-indigo-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="my-auto text-slate-500 text-sm font-medium select-none">
            Screen Shade Active — Pull Handle Down to Reveal Answers
          </div>
        </div>
      )}

      {/* 3. Interactive Ruler */}
      {showRuler && (
        <div
          onPointerDown={(e) =>
            startDrag(e, rulerPos.x, rulerPos.y, (nx, ny) => setRulerPos({ x: nx, y: ny }))
          }
          style={{
            left: rulerPos.x,
            top: rulerPos.y,
            transform: `rotate(${rulerAngle}deg)`,
          }}
          className="fixed z-30 w-[440px] h-[72px] rounded-xl bg-amber-200/85 border-2 border-amber-500/80 shadow-2xl backdrop-blur-sm cursor-move select-none text-slate-900"
        >
          {/* CM Ticks */}
          <div className="w-full h-full relative px-4">
            {Array.from({ length: 21 }).map((_, idx) => (
              <div
                key={idx}
                style={{ left: `${16 + idx * 20}px` }}
                className="absolute top-0 flex flex-col items-center"
              >
                <div className={`w-[1.5px] bg-slate-900 ${idx % 2 === 0 ? 'h-5' : 'h-3'}`} />
                {idx % 2 === 0 && (
                  <span className="text-[10px] font-bold font-mono mt-0.5">{idx / 2}</span>
                )}
              </div>
            ))}
            <div className="absolute bottom-1.5 left-4 text-[10px] font-semibold text-amber-900/80">
              cm · {rulerAngle}°
            </div>
            <div className="absolute bottom-1.5 right-2 flex items-center gap-1">
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setRulerAngle((a) => (a + 15) % 360)}
                title="Rotate +15°"
                className="p-1 rounded bg-amber-300/90 hover:bg-amber-400 text-slate-900 cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onCloseRuler}
                title="Close Ruler"
                className="p-1 rounded bg-rose-500/90 hover:bg-rose-600 text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Interactive Protractor */}
      {showProtractor && (
        <div
          onPointerDown={(e) =>
            startDrag(e, protPos.x, protPos.y, (nx, ny) => setProtPos({ x: nx, y: ny }))
          }
          style={{ left: protPos.x, top: protPos.y }}
          className="fixed z-30 cursor-move select-none"
        >
          <div className="relative">
            <svg
              width="300"
              height="160"
              viewBox="0 0 300 160"
              className="drop-shadow-xl"
            >
              <path
                d="M 10 150 A 140 140 0 0 1 290 150 Z"
                fill="rgba(56, 189, 248, 0.25)"
                stroke="#38bdf8"
                strokeWidth="2.5"
              />
              <path
                d="M 55 150 A 95 95 0 0 1 245 150"
                fill="none"
                stroke="rgba(56, 189, 248, 0.45)"
                strokeWidth="1.5"
              />
              {/* Center crosshair */}
              <circle cx="150" cy="150" r="4" fill="#38bdf8" />
              <line x1="150" y1="150" x2="150" y2="10" stroke="rgba(56,189,248,0.4)" strokeDasharray="4 4" />

              {Array.from({ length: 19 }).map((_, i) => {
                const deg = i * 10;
                const rad = (deg * Math.PI) / 180;
                const x1 = 150 - Math.cos(rad) * 140;
                const y1 = 150 - Math.sin(rad) * 140;
                const x2 = 150 - Math.cos(rad) * (deg % 30 === 0 ? 124 : 131);
                const y2 = 150 - Math.sin(rad) * (deg % 30 === 0 ? 124 : 131);
                const tx = 150 - Math.cos(rad) * 110;
                const ty = 150 - Math.sin(rad) * 110;
                return (
                  <g key={deg}>
                    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#e0f2fe" strokeWidth={deg % 30 === 0 ? 2 : 1} />
                    {deg % 30 === 0 && (
                      <text
                        x={tx}
                        y={ty + 3}
                        fill="#e0f2fe"
                        fontSize="10"
                        fontWeight="bold"
                        textAnchor="middle"
                      >
                        {deg}°
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onCloseProtractor}
              title="Close Protractor"
              className="absolute bottom-2 right-2 p-1 rounded-full bg-rose-500 hover:bg-rose-600 text-white shadow cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 5. Classroom Timer Widget */}
      {showTimer && (
        <div
          onPointerDown={(e) =>
            startDrag(e, timerPos.x, timerPos.y, (nx, ny) => setTimerPos({ x: nx, y: ny }))
          }
          style={{ left: timerPos.x, top: timerPos.y }}
          className="fixed z-30 px-4 py-2.5 rounded-2xl bg-slate-900/95 border border-slate-700 shadow-2xl backdrop-blur-md flex items-center gap-3 cursor-move select-none"
        >
          <span className="font-mono text-xl font-bold text-emerald-400 tracking-wider">
            {formatTimer(timerSec)}
          </span>
          <div className="flex items-center gap-1" onPointerDown={(e) => e.stopPropagation()}>
            <button
              onClick={() => setTimerRunning((r) => !r)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
              title={timerRunning ? 'Pause' : 'Start'}
            >
              {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => {
                setTimerRunning(false);
                setTimerSec(0);
              }}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              title="Reset"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onCloseTimer}
              className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 cursor-pointer"
              title="Close Timer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
};
