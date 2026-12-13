import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Undo2,
  Redo2,
  MousePointer2,
  Hand,
  Pen,
  Highlighter,
  Sparkles,
  Eraser,
  Shapes,
  Type,
  StickyNote,
  ImagePlus,
  FileUp,
  Download,
  FileDown,
  Maximize,
  Minimize,
  Video,
  Square,
  Pause,
  Play,
  Camera,
  Trash2,
  Plus,
  ChevronLeft,
  ChevronRight,
  Layers,
  Palette,
  Wrench,
  ZoomIn,
  ZoomOut,
  Ruler,
  Compass,
  Sun,
  PanelBottomClose,
  Timer,
  Copy,
  Check,
  Mic,
  Monitor,
  Minus,
  ArrowUpRight,
  Circle as CircleIcon,
  Triangle,
  Axis3d,
  Smartphone,
  Tablet,
  Crop,
} from 'lucide-react';
import {
  BOARD_THEME_COLORS,
  type BoardElement,
  type BoardPage,
  type BoardProject,
  type BoardTheme,
  type GridPattern,
  INK_COLORS,
  type Point,
  type RecordingItem,
  STICKY_COLORS,
  type ShapeElement,
  type StrokeElement,
  type ToolType,
} from '../../types/board';
import { createBlankPage, generateId } from '../../utils/storage';
import {
  type LaserPoint,
  type Viewport,
  drawBoardBackground,
  drawElement,
  drawLaserTrail,
  getElementBounds,
  hitTestElement,
  renderPageToCanvas,
} from './canvasRenderer';
import { TeachingOverlays } from './TeachingOverlays';
import { WebcamPiP } from './WebcamPiP';
import { VoiceDictationBar } from './VoiceDictationBar';
import { DocumentCameraView } from './DocumentCameraView';
import { WritingPadReceiver, type RemotePadEvent } from './WritingPadReceiver';
import { ImageCropModal } from './ImageCropModal';
import { getToolCursor } from './toolCursors';

interface SmartBoardPanelProps {
  board: BoardProject;
  onUpdateBoard: (updated: BoardProject) => void;
  onSaveRecording: (rec: RecordingItem) => void;
  onBack: () => void;
}

const SHAPE_TOOLS: { id: ToolType; label: string; icon: React.ReactNode }[] = [
  { id: 'line', label: 'Line', icon: <Minus className="w-4 h-4" /> },
  { id: 'arrow', label: 'Arrow', icon: <ArrowUpRight className="w-4 h-4" /> },
  { id: 'rect', label: 'Rectangle', icon: <Square className="w-4 h-4" /> },
  { id: 'circle', label: 'Circle / Ellipse', icon: <CircleIcon className="w-4 h-4" /> },
  { id: 'triangle', label: 'Triangle', icon: <Triangle className="w-4 h-4" /> },
  { id: 'axes', label: 'X-Y Coordinate Axes', icon: <Axis3d className="w-4 h-4" /> },
];

export const SmartBoardPanel: React.FC<SmartBoardPanelProps> = ({
  board,
  onUpdateBoard,
  onSaveRecording,
  onBack,
}) => {
  const [pageIdx, setPageIdx] = useState(0);
  const currentPage: BoardPage = board.pages[pageIdx] || board.pages[0];
  const boardRef = useRef<BoardProject>(board);
  boardRef.current = board;
  const pageIdxRef = useRef<number>(pageIdx);
  pageIdxRef.current = pageIdx;

  // Tool state
  const [tool, setTool] = useState<ToolType>('pen');
  const [color, setColor] = useState<string>(
    BOARD_THEME_COLORS[currentPage.theme].defaultInk
  );
  const [strokeWidth, setStrokeWidth] = useState<number>(4);
  const [fillShapes, setFillShapes] = useState<boolean>(false);
  const [stickyColorIdx, setStickyColorIdx] = useState<number>(0);

  // Selection & Viewport
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, scale: 1 });

  // Undo/Redo stacks per current session
  const [undoStack, setUndoStack] = useState<BoardPage[][]>([]);
  const [redoStack, setRedoStack] = useState<BoardPage[][]>([]);

  // Popovers & Drawers
  const [openMenu, setOpenMenu] = useState<
    null | 'pen' | 'shapes' | 'theme' | 'tools' | 'record' | 'export'
  >(null);
  const [showSlideDrawer, setShowSlideDrawer] = useState(false);

  // Classroom Teaching Overlays
  const [showRuler, setShowRuler] = useState(false);
  const [showProtractor, setShowProtractor] = useState(false);
  const [showSpotlight, setShowSpotlight] = useState(false);
  const [showCurtain, setShowCurtain] = useState(false);
  const [showTimer, setShowTimer] = useState(false);

  // Webcam PiP
  const [showWebcam, setShowWebcam] = useState(false);

  // Document Camera (Iriun Webcam / DroidCam Notebook Visualizer)
  const [showDocCam, setShowDocCam] = useState(false);
  const [docCamMode, setDocCamMode] = useState<'floating' | 'fullboard'>('floating');

  // Wireless Mobile / Tablet Writing Pad (QR Code Companion)
  const [showWritingPad, setShowWritingPad] = useState(false);
  const [padSyncTick, setPadSyncTick] = useState(0);
  const remoteHoverRef = useRef<{ x: number; y: number; time: number } | null>(null);

  // Bangla / English Voice-to-Text Dictation
  const [showVoiceDictation, setShowVoiceDictation] = useState(false);
  const voiceCursorYRef = useRef<number>(110);

  // Image Crop Modal target ID
  const [croppingImageId, setCroppingImageId] = useState<string | null>(null);

  // Fullscreen state
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Status Toast
  const [toast, setToast] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2800);
  }, []);

  // Inline text/sticky editor
  const [textEditor, setTextEditor] = useState<{
    mode: 'text' | 'sticky';
    editId?: string;
    x: number;
    y: number;
    screenX: number;
    screenY: number;
    value: string;
  } | null>(null);

  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const [isRecPaused, setIsRecPaused] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [recMode, setRecMode] = useState<'board' | 'screen'>('board');
  const [finishedRec, setFinishedRec] = useState<RecordingItem | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recStreamsRef = useRef<MediaStream[]>([]);
  const recStartRef = useRef<number>(0);

  // Canvas & interaction refs
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const activeDraftRef = useRef<BoardElement | null>(null);
  const laserTrailRef = useRef<LaserPoint[]>([]);
  const isDrawingRef = useRef(false);
  const panStartRef = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const dragElRef = useRef<{
    id: string;
    mode: 'move' | 'nw' | 'ne' | 'sw' | 'se';
    startX: number;
    startY: number;
    origEl: BoardElement;
  } | null>(null);

  // File input refs
  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  // Recording timer ticker
  useEffect(() => {
    if (!isRecording || isRecPaused) return;
    const id = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isRecording, isRecPaused]);

  // Listen to fullscreen changes
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Push history helper before mutating board pages (uses boardRef to prevent stale-closure overwrites!)
  const commitPages = useCallback(
    (nextPages: BoardPage[]) => {
      const latestBoard = boardRef.current;
      setUndoStack((prev) => [...prev.slice(-29), latestBoard.pages]);
      setRedoStack([]);
      const updatedBoard: BoardProject = {
        ...latestBoard,
        pages: nextPages,
        updatedAt: Date.now(),
      };
      boardRef.current = updatedBoard;
      onUpdateBoard(updatedBoard);
    },
    [onUpdateBoard]
  );

  const updateCurrentPage = useCallback(
    (updater: (page: BoardPage) => BoardPage) => {
      const latestBoard = boardRef.current;
      const idxNow = pageIdxRef.current;
      const nextPages = latestBoard.pages.map((p, idx) => (idx === idxNow ? updater(p) : p));
      commitPages(nextPages);
    },
    [commitPages]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prevPages = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, board.pages]);
    onUpdateBoard({ ...board, pages: prevPages, updatedAt: Date.now() });
    setSelectedId(null);
  }, [undoStack, board, onUpdateBoard]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const nextPages = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, board.pages]);
    onUpdateBoard({ ...board, pages: nextPages, updatedAt: Date.now() });
    setSelectedId(null);
  }, [redoStack, board, onUpdateBoard]);

  const deleteSelected = useCallback(() => {
    if (!selectedId) return;
    updateCurrentPage((p) => ({
      ...p,
      elements: p.elements.filter((el) => el.id !== selectedId),
    }));
    setSelectedId(null);
  }, [selectedId, updateCurrentPage]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedId) {
          e.preventDefault();
          deleteSelected();
        }
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        setPageIdx((i) => {
          const next = Math.min(board.pages.length - 1, i + 1);
          if (next !== i) setSelectedId(null);
          return next;
        });
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setPageIdx((i) => {
          const prev = Math.max(0, i - 1);
          if (prev !== i) setSelectedId(null);
          return prev;
        });
      } else if (e.key.toLowerCase() === 'v') setTool('select');
      else if (e.key.toLowerCase() === 'p') setTool('pen');
      else if (e.key.toLowerCase() === 'h') setTool('highlighter');
      else if (e.key.toLowerCase() === 'e') setTool('eraser');
      else if (e.key.toLowerCase() === 'l') setTool('laser');
      else if (e.key.toLowerCase() === 't') setTool('text');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, selectedId, deleteSelected, board.pages.length]);

  // Preload current page background image if any, and bump padSyncTick once loaded so Tablet sees PDF immediately!
  useEffect(() => {
    if (currentPage.backgroundImage && !imageCacheRef.current.has(currentPage.backgroundImage)) {
      const img = new Image();
      img.onload = () => setPadSyncTick((t) => t + 1);
      img.src = currentPage.backgroundImage;
      imageCacheRef.current.set(currentPage.backgroundImage, img);
    }
  }, [currentPage.backgroundImage]);

  // Bump sync version whenever board content, slide index, or viewport changes
  useEffect(() => {
    if (showWritingPad) {
      setPadSyncTick((t) => t + 1);
    }
  }, [showWritingPad, board.updatedAt, pageIdx, viewport]);

  // Main Canvas Render Loop
  useEffect(() => {
    let rafId = 0;

    const render = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        const targetW = Math.round(rect.width * dpr);
        const targetH = Math.round(rect.height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.scale(dpr, dpr);

          const bgImg = currentPage.backgroundImage
            ? imageCacheRef.current.get(currentPage.backgroundImage) || null
            : null;

          drawBoardBackground(
            ctx,
            rect.width,
            rect.height,
            currentPage.theme,
            currentPage.grid,
            viewport,
            bgImg,
            showDocCam && docCamMode === 'fullboard'
          );

          // Draw elements in world space
          ctx.save();
          ctx.translate(viewport.x, viewport.y);
          ctx.scale(viewport.scale, viewport.scale);

          for (const el of currentPage.elements) {
            drawElement(ctx, el, imageCacheRef.current, el.id === selectedId);
          }

          if (activeDraftRef.current) {
            drawElement(ctx, activeDraftRef.current, imageCacheRef.current, false);
          }

          // Laser pointer fading trail
          const now = performance.now();
          if (laserTrailRef.current.length > 0) {
            laserTrailRef.current = laserTrailRef.current.filter((p) => now - p.time < 950);
            drawLaserTrail(ctx, laserTrailRef.current, now);
          }

          // Remote Tablet Stylus Hover Indicator
          if (remoteHoverRef.current && now - remoteHoverRef.current.time < 1200) {
            ctx.save();
            ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2 / viewport.scale;
            ctx.beginPath();
            ctx.arc(remoteHoverRef.current.x, remoteHoverRef.current.y, 7 / viewport.scale, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          ctx.restore();
          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [currentPage, viewport, selectedId, showDocCam, docCamMode]);

  // Coordinate helper: screen -> world
  const screenToWorld = (clientX: number, clientY: number): Point => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: (clientX - rect.left - viewport.x) / viewport.scale,
      y: (clientY - rect.top - viewport.y) / viewport.scale,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 2) return;
    setOpenMenu(null);

    if (textEditor) {
      commitTextEditor();
      return;
    }

    const pt = screenToWorld(e.clientX, e.clientY);
    e.currentTarget.setPointerCapture(e.pointerId);

    if (tool === 'hand' || e.button === 1) {
      panStartRef.current = { x: e.clientX, y: e.clientY, vx: viewport.x, vy: viewport.y };
      return;
    }

    if (tool === 'laser') {
      isDrawingRef.current = true;
      laserTrailRef.current.push({ x: pt.x, y: pt.y, time: performance.now() });
      return;
    }

    if (tool === 'select') {
      const ctx = canvasRef.current?.getContext('2d') || undefined;

      // 1. Check if user grabbed one of the 4 corner resize handles of the currently selected element
      if (selectedId) {
        const selEl = currentPage.elements.find((el) => el.id === selectedId);
        if (selEl && 'w' in selEl && 'h' in selEl) {
          const b = getElementBounds(selEl, ctx);
          const hitR = 16 / viewport.scale;
          const handles: { mode: 'nw' | 'ne' | 'sw' | 'se'; hx: number; hy: number }[] = [
            { mode: 'nw', hx: b.x - 6, hy: b.y - 6 },
            { mode: 'ne', hx: b.x + b.w + 6, hy: b.y - 6 },
            { mode: 'sw', hx: b.x - 6, hy: b.y + b.h + 6 },
            { mode: 'se', hx: b.x + b.w + 6, hy: b.y + b.h + 6 },
          ];
          for (const h of handles) {
            if (Math.hypot(pt.x - h.hx, pt.y - h.hy) <= hitR) {
              dragElRef.current = {
                id: selEl.id,
                mode: h.mode,
                startX: pt.x,
                startY: pt.y,
                origEl: JSON.parse(JSON.stringify(selEl)),
              };
              return;
            }
          }
        }
      }

      // 2. Otherwise hit-test elements for select + move
      for (let i = currentPage.elements.length - 1; i >= 0; i--) {
        const el = currentPage.elements[i];
        if (hitTestElement(el, pt.x, pt.y, ctx)) {
          setSelectedId(el.id);
          dragElRef.current = {
            id: el.id,
            mode: 'move',
            startX: pt.x,
            startY: pt.y,
            origEl: JSON.parse(JSON.stringify(el)),
          };
          return;
        }
      }
      setSelectedId(null);
      return;
    }

    if (tool === 'eraser') {
      isDrawingRef.current = true;
      eraseAtPoint(pt.x, pt.y);
      return;
    }

    if (tool === 'text' || tool === 'sticky') {
      setTextEditor({
        mode: tool,
        x: pt.x,
        y: pt.y,
        screenX: e.clientX,
        screenY: e.clientY,
        value: '',
      });
      return;
    }

    if (tool === 'pen' || tool === 'highlighter') {
      isDrawingRef.current = true;
      const stroke: StrokeElement = {
        id: generateId(tool),
        type: tool,
        points: [{ x: pt.x, y: pt.y, pressure: e.pressure || 0.5 }],
        color,
        width: tool === 'highlighter' ? Math.max(18, strokeWidth * 4) : strokeWidth,
        opacity: tool === 'highlighter' ? 0.35 : 1,
      };
      activeDraftRef.current = stroke;
      return;
    }

    // Shapes
    if (
      tool === 'line' ||
      tool === 'arrow' ||
      tool === 'rect' ||
      tool === 'circle' ||
      tool === 'triangle' ||
      tool === 'axes'
    ) {
      isDrawingRef.current = true;
      const shape: ShapeElement = {
        id: generateId(tool),
        type: tool,
        x: pt.x,
        y: pt.y,
        w: 0,
        h: 0,
        color,
        fillColor: fillShapes ? `${color}28` : 'transparent',
        strokeWidth: Math.max(2, strokeWidth),
        opacity: 1,
      };
      activeDraftRef.current = shape;
    }
  };

  const eraseAtPoint = (wx: number, wy: number) => {
    const ctx = canvasRef.current?.getContext('2d') || undefined;
    const hit = [...currentPage.elements]
      .reverse()
      .find((el) => hitTestElement(el, wx, wy, ctx));
    if (hit) {
      updateCurrentPage((p) => ({
        ...p,
        elements: p.elements.filter((el) => el.id !== hit.id),
      }));
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (panStartRef.current) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setViewport((v) => ({
        ...v,
        x: panStartRef.current!.vx + dx,
        y: panStartRef.current!.vy + dy,
      }));
      return;
    }

    const pt = screenToWorld(e.clientX, e.clientY);

    if (dragElRef.current) {
      const { id, mode, startX, startY, origEl } = dragElRef.current;
      const dx = pt.x - startX;
      const dy = pt.y - startY;

      let updatedEl: BoardElement;
      if (mode === 'move') {
        if ('points' in origEl) {
          updatedEl = {
            ...origEl,
            points: origEl.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
          };
        } else {
          updatedEl = { ...origEl, x: origEl.x + dx, y: origEl.y + dy };
        }
      } else if ('w' in origEl && 'h' in origEl) {
        const minSize = 36;
        let nx = origEl.x;
        let ny = origEl.y;
        let nw = origEl.w;
        let nh = origEl.h;

        if (mode === 'se') {
          nw = Math.max(minSize, origEl.w + dx);
          nh = origEl.type === 'image' ? (nw * origEl.h) / origEl.w : Math.max(minSize, origEl.h + dy);
        } else if (mode === 'sw') {
          nw = Math.max(minSize, origEl.w - dx);
          nx = origEl.x + (origEl.w - nw);
          nh = origEl.type === 'image' ? (nw * origEl.h) / origEl.w : Math.max(minSize, origEl.h + dy);
        } else if (mode === 'ne') {
          nw = Math.max(minSize, origEl.w + dx);
          nh = origEl.type === 'image' ? (nw * origEl.h) / origEl.w : Math.max(minSize, origEl.h - dy);
          ny = origEl.y + (origEl.h - nh);
        } else if (mode === 'nw') {
          nw = Math.max(minSize, origEl.w - dx);
          nx = origEl.x + (origEl.w - nw);
          nh = origEl.type === 'image' ? (nw * origEl.h) / origEl.w : Math.max(minSize, origEl.h - dy);
          ny = origEl.y + (origEl.h - nh);
        }
        updatedEl = { ...origEl, x: nx, y: ny, w: nw, h: nh };
      } else {
        updatedEl = origEl;
      }

      // Live update without flooding undo stack
      const nextPages = board.pages.map((p, idx) =>
        idx === pageIdx
          ? { ...p, elements: p.elements.map((el) => (el.id === id ? updatedEl : el)) }
          : p
      );
      onUpdateBoard({ ...board, pages: nextPages });
      return;
    }

    if (!isDrawingRef.current) return;

    if (tool === 'laser') {
      laserTrailRef.current.push({ x: pt.x, y: pt.y, time: performance.now() });
      return;
    }

    if (tool === 'eraser') {
      eraseAtPoint(pt.x, pt.y);
      return;
    }

    const draft = activeDraftRef.current;
    if (!draft) return;

    if (draft.type === 'pen' || draft.type === 'highlighter') {
      const last = draft.points[draft.points.length - 1];
      const dist = Math.hypot(pt.x - last.x, pt.y - last.y);
      if (dist > 1.5) {
        draft.points.push({ x: pt.x, y: pt.y, pressure: e.pressure || 0.5 });
      }
    } else if (
      draft.type === 'line' ||
      draft.type === 'arrow' ||
      draft.type === 'rect' ||
      draft.type === 'circle' ||
      draft.type === 'triangle' ||
      draft.type === 'axes'
    ) {
      draft.w = pt.x - draft.x;
      draft.h = pt.y - draft.y;
    }
  };

  const handlePointerUp = () => {
    if (panStartRef.current) {
      panStartRef.current = null;
      return;
    }

    if (dragElRef.current) {
      dragElRef.current = null;
      return;
    }

    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;

    const draft = activeDraftRef.current;
    activeDraftRef.current = null;

    if (!draft) return;

    if (draft.type === 'pen' || draft.type === 'highlighter') {
      updateCurrentPage((p) => ({ ...p, elements: [...p.elements, draft] }));
    } else if (
      draft.type === 'line' ||
      draft.type === 'arrow' ||
      draft.type === 'rect' ||
      draft.type === 'circle' ||
      draft.type === 'triangle' ||
      draft.type === 'axes'
    ) {
      if (Math.hypot(draft.w, draft.h) > 6) {
        updateCurrentPage((p) => ({ ...p, elements: [...p.elements, draft] }));
      }
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = screenToWorld(e.clientX, e.clientY);
    const ctx = canvasRef.current?.getContext('2d') || undefined;
    const hit = [...currentPage.elements]
      .reverse()
      .find((el) => (el.type === 'text' || el.type === 'sticky') && hitTestElement(el, pt.x, pt.y, ctx));

    if (hit && (hit.type === 'text' || hit.type === 'sticky')) {
      setTextEditor({
        mode: hit.type,
        editId: hit.id,
        x: hit.x,
        y: hit.y,
        screenX: e.clientX,
        screenY: e.clientY,
        value: hit.text,
      });
    }
  };

  const commitTextEditor = () => {
    if (!textEditor) return;
    const val = textEditor.value.trim();
    if (val) {
      if (textEditor.editId) {
        updateCurrentPage((p) => ({
          ...p,
          elements: p.elements.map((el) =>
            el.id === textEditor.editId && (el.type === 'text' || el.type === 'sticky')
              ? { ...el, text: val }
              : el
          ),
        }));
      } else if (textEditor.mode === 'text') {
        updateCurrentPage((p) => ({
          ...p,
          elements: [
            ...p.elements,
            {
              id: generateId('txt'),
              type: 'text',
              x: textEditor.x,
              y: textEditor.y,
              text: val,
              color,
              fontSize: 26,
              bold: false,
            },
          ],
        }));
      } else {
        const sc = STICKY_COLORS[stickyColorIdx];
        updateCurrentPage((p) => ({
          ...p,
          elements: [
            ...p.elements,
            {
              id: generateId('sticky'),
              type: 'sticky',
              x: textEditor.x,
              y: textEditor.y,
              w: 230,
              h: 150,
              text: val,
              bgColor: sc.bg,
              textColor: sc.text,
            },
          ],
        }));
      }
    }
    setTextEditor(null);
  };

  // Image Import
  const handleImageImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onload = () => {
        imageCacheRef.current.set(dataUrl, img);
        const maxW = 460;
        const ratio = Math.min(1, maxW / img.naturalWidth);
        const w = img.naturalWidth * ratio;
        const h = img.naturalHeight * ratio;
        const newImgId = generateId('img');
        updateCurrentPage((p) => ({
          ...p,
          elements: [
            ...p.elements,
            {
              id: newImgId,
              type: 'image',
              x: 160,
              y: 120,
              w,
              h,
              src: dataUrl,
            },
          ],
        }));
        setTool('select');
        setSelectedId(newImgId);
        showToast('ইমেজ যোগ হয়েছে — কোণা টেনে ছোট-বড় করুন বা Crop দিয়ে কাটুন!');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // PDF Import (dynamically loaded so initial app loads 5x faster!)
  const handlePdfImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    showToast('Importing PDF slides...');
    try {
      const { importPdfAsPages } = await import('../../utils/pdfUtils');
      const pdfPages = await importPdfAsPages(file);
      if (pdfPages.length > 0) {
        const startIdx = board.pages.length;
        commitPages([...board.pages, ...pdfPages]);
        setPageIdx(startIdx);
        showToast(`Imported ${pdfPages.length} PDF slides!`);
      }
    } catch (err) {
      console.error(err);
      showToast('Failed to import PDF. Try another file.');
    }
    e.target.value = '';
  };

  // Export PNG
  const handleExportPng = () => {
    const canvas = renderPageToCanvas(currentPage, 1600, 900, imageCacheRef.current);
    const link = document.createElement('a');
    link.download = `${board.title.replace(/\s+/g, '_')}_Slide_${pageIdx + 1}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    setOpenMenu(null);
    showToast('Slide exported as PNG');
  };

  // Export Multi-page PDF (dynamically loaded!)
  const handleExportPdf = async () => {
    setOpenMenu(null);
    showToast('Generating multi-page PDF...');
    try {
      const { exportBoardToPdf } = await import('../../utils/pdfUtils');
      await exportBoardToPdf(board, imageCacheRef.current);
      showToast('Lecture notes exported as PDF!');
    } catch {
      showToast('PDF export failed.');
    }
  };

  // Fullscreen toggle
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  // Page management
  const addPage = () => {
    const newPage = createBlankPage(currentPage.theme, currentPage.grid);
    const nextPages = [...board.pages, newPage];
    commitPages(nextPages);
    setPageIdx(nextPages.length - 1);
    setSelectedId(null);
  };

  const duplicatePage = (idx: number) => {
    const copy: BoardPage = JSON.parse(JSON.stringify(board.pages[idx]));
    copy.id = generateId('page');
    const nextPages = [
      ...board.pages.slice(0, idx + 1),
      copy,
      ...board.pages.slice(idx + 1),
    ];
    commitPages(nextPages);
    setPageIdx(idx + 1);
  };

  const deletePage = (idx: number) => {
    if (board.pages.length <= 1) {
      updateCurrentPage((p) => ({ ...p, elements: [], backgroundImage: undefined }));
      return;
    }
    const nextPages = board.pages.filter((_, i) => i !== idx);
    commitPages(nextPages);
    setPageIdx(Math.max(0, idx - 1));
  };

  // Change theme/grid
  const setBoardTheme = (theme: BoardTheme) => {
    updateCurrentPage((p) => ({ ...p, theme }));
    setColor(BOARD_THEME_COLORS[theme].defaultInk);
  };

  const setBoardGrid = (grid: GridPattern) => {
    updateCurrentPage((p) => ({ ...p, grid }));
  };

  // Studio Recorder: Start Board or Screen recording
  const startRecording = async (mode: 'board' | 'screen') => {
    setOpenMenu(null);
    try {
      let videoStream: MediaStream;
      const streamsToClean: MediaStream[] = [];

      if (mode === 'board') {
        const canvas = canvasRef.current;
        if (!canvas) return;
        videoStream = canvas.captureStream(30);
        streamsToClean.push(videoStream);
      } else {
        videoStream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: 30 },
          audio: true,
        });
        streamsToClean.push(videoStream);
      }

      // Try attaching Microphone audio
      const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamsToClean.push(micStream);
        combinedTracks.push(...micStream.getAudioTracks());
      } catch {
        // Proceed without mic if denied or no mic found
        if (videoStream.getAudioTracks().length > 0) {
          combinedTracks.push(...videoStream.getAudioTracks());
        }
      }

      const finalStream = new MediaStream(combinedTracks);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : 'video/webm';

      const recorder = new MediaRecorder(finalStream, { mimeType });
      recChunksRef.current = [];
      recStreamsRef.current = streamsToClean;
      recStartRef.current = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) recChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(recChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const durationSec = Math.max(1, Math.round((Date.now() - recStartRef.current) / 1000));
        const item: RecordingItem = {
          id: generateId('rec'),
          boardId: board.id,
          boardTitle: board.title,
          createdAt: Date.now(),
          durationSec,
          url,
          sizeBytes: blob.size,
          mode,
        };
        onSaveRecording(item);
        setFinishedRec(item);
        recStreamsRef.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
        recStreamsRef.current = [];
        setIsRecording(false);
        setIsRecPaused(false);
        setRecSeconds(0);
      };

      // If user clicks browser "Stop sharing" in screen mode
      videoStream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (recorder.state !== 'inactive') recorder.stop();
      });

      mediaRecorderRef.current = recorder;
      recorder.start(1000);
      setRecMode(mode);
      setIsRecording(true);
      setIsRecPaused(false);
      setRecSeconds(0);
      showToast(mode === 'board' ? 'Recording SmartBoard + Mic!' : 'Recording Full Screen + Mic!');
    } catch (err) {
      console.error(err);
      showToast('Recording cancelled or permission denied.');
    }
  };

  const togglePauseRecording = () => {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    if (rec.state === 'recording') {
      rec.pause();
      setIsRecPaused(true);
    } else if (rec.state === 'paused') {
      rec.resume();
      setIsRecPaused(false);
    }
  };

  const stopRecording = () => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      rec.stop();
    }
  };

  const formatRecTime = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const isShapeToolActive = ['line', 'arrow', 'rect', 'circle', 'triangle', 'axes'].includes(tool);

  const toolCursor = useMemo(() => getToolCursor(tool, color), [tool, color]);

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 bg-slate-950 overflow-hidden select-none flex flex-col"
    >
      {/* Hidden File Inputs */}
      <input
        ref={imgInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageImport}
      />
      <input
        ref={pdfInputRef}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={handlePdfImport}
      />

      {/* Fullscreen Interactive SmartBoard Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleDoubleClick}
        style={{ cursor: toolCursor }}
        className="relative z-10 w-full h-full block smartboard-canvas"
      />

      {/* Inline Text / Sticky Editor */}
      {textEditor && (
        <div
          style={{
            left: Math.min(window.innerWidth - 280, Math.max(16, textEditor.screenX)),
            top: Math.min(window.innerHeight - 160, Math.max(72, textEditor.screenY)),
          }}
          className="fixed z-40"
        >
          <div
            className={`rounded-xl shadow-2xl border p-2 ${
              textEditor.mode === 'sticky'
                ? 'bg-amber-200 border-amber-400 text-amber-950'
                : 'bg-slate-900/95 border-indigo-500 text-white'
            }`}
          >
            <textarea
              autoFocus
              rows={3}
              value={textEditor.value}
              onChange={(e) => setTextEditor({ ...textEditor, value: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setTextEditor(null);
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) commitTextEditor();
              }}
              placeholder={
                textEditor.mode === 'sticky'
                  ? 'Write note or formula...'
                  : 'Type text (Bangla / English)...'
              }
              className="w-60 bg-transparent text-sm focus:outline-none resize-none placeholder:opacity-50"
            />
            <div className="flex items-center justify-between pt-1.5 border-t border-black/10">
              <span className="text-[10px] opacity-60">Ctrl+Enter to place</span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setTextEditor(null)}
                  className="px-2 py-0.5 text-xs rounded hover:bg-black/10 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={commitTextEditor}
                  className="px-2.5 py-0.5 text-xs rounded bg-indigo-600 text-white font-semibold hover:bg-indigo-500 cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TOP FLOATING SMARTBOARD HEADER */}
      <header className="fixed top-3 left-3 right-3 z-30 flex items-center justify-between gap-2 pointer-events-none">
        {/* Left: Back + Board Title + Undo/Redo */}
        <div className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl bg-slate-900/90 border border-slate-700/80 backdrop-blur-md shadow-xl">
          <button
            onClick={onBack}
            title="Back to Teacher Dashboard"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <input
            type="text"
            value={board.title}
            onChange={(e) =>
              onUpdateBoard({ ...board, title: e.target.value, updatedAt: Date.now() })
            }
            className="bg-transparent text-sm font-semibold text-white w-36 sm:w-52 px-2 py-1 rounded-lg hover:bg-slate-800/70 focus:bg-slate-800 focus:outline-none truncate"
          />

          <div className="h-5 w-px bg-slate-700 mx-0.5" />

          <button
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            title="Undo (Ctrl+Z)"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 transition cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            title="Redo (Ctrl+Y)"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 transition cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          {selectedId && (
            <button
              onClick={deleteSelected}
              title="Delete Selected (Del)"
              className="p-2 rounded-xl text-rose-400 hover:bg-rose-500/20 transition cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Center/Right: Recording Studio + Media + Export + Fullscreen */}
        <div className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl bg-slate-900/90 border border-slate-700/80 backdrop-blur-md shadow-xl">
          {/* Active Recording Pill OR Record Trigger */}
          {isRecording ? (
            <div className="flex items-center gap-2 px-2.5 py-1 rounded-xl bg-rose-500/20 border border-rose-500/40">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
              <span className="font-mono text-xs font-bold text-rose-200">
                {formatRecTime(recSeconds)}
              </span>
              <span className="hidden sm:inline text-[11px] text-rose-300/80">
                {recMode === 'board' ? 'Board' : 'Screen'}
              </span>
              <button
                onClick={togglePauseRecording}
                title={isRecPaused ? 'Resume' : 'Pause'}
                className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
              >
                {isRecPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={stopRecording}
                title="Stop & Save Recording"
                className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                Stop
              </button>
            </div>
          ) : (
            <div className="relative">
              <button
                onClick={() => setOpenMenu(openMenu === 'record' ? null : 'record')}
                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-rose-600/25 transition cursor-pointer"
              >
                <Video className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Record Lecture</span>
              </button>

              {openMenu === 'record' && (
                <div className="absolute right-0 mt-2 w-64 p-2 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl space-y-1">
                  <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Lecture Recording Mode
                  </div>
                  <button
                    onClick={() => startRecording('board')}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800 transition flex items-start gap-2.5 cursor-pointer"
                  >
                    <Mic className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-white">1-Click SmartBoard + Mic</div>
                      <div className="text-[11px] text-slate-400">
                        Instant HD capture of the board & your voice
                      </div>
                    </div>
                  </button>
                  <button
                    onClick={() => startRecording('screen')}
                    className="w-full text-left p-2.5 rounded-xl hover:bg-slate-800 transition flex items-start gap-2.5 cursor-pointer"
                  >
                    <Monitor className="w-4 h-4 text-indigo-400 mt-0.5 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-white">Full Screen + Webcam PiP</div>
                      <div className="text-[11px] text-slate-400">
                        Captures board, webcam face-cam & overlays
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Teacher Webcam PiP Toggle */}
          <button
            onClick={() => setShowWebcam((w) => !w)}
            title="Toggle Teacher Webcam PiP"
            className={`p-2 rounded-xl transition cursor-pointer ${
              showWebcam
                ? 'bg-indigo-600 text-white'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Camera className="w-4 h-4" />
          </button>

          {/* Document Camera (Iriun Webcam / DroidCam Notebook Visualizer) */}
          <button
            onClick={() => setShowDocCam((d) => !d)}
            title="Document Camera (Phone QR / USB খাতার ক্যামেরা)"
            className={`p-2 rounded-xl transition cursor-pointer ${
              showDocCam
                ? 'bg-emerald-600 text-white'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Smartphone className="w-4 h-4" />
          </button>

          {/* Wireless Tablet / Mobile Writing Pad (QR Code) */}
          <button
            onClick={() => setShowWritingPad((w) => !w)}
            title="Use Mobile / Tablet as Writing Pad (QR Code রাইটিং প্যাড)"
            className={`p-2 rounded-xl transition cursor-pointer ${
              showWritingPad
                ? 'bg-indigo-600 text-white'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <Tablet className="w-4 h-4" />
          </button>

          <div className="hidden md:block h-5 w-px bg-slate-700 mx-0.5" />

          {/* Import Image & PDF */}
          <button
            onClick={() => imgInputRef.current?.click()}
            title="Insert Image onto Board"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <ImagePlus className="w-4 h-4" />
          </button>
          <button
            onClick={() => pdfInputRef.current?.click()}
            title="Import PDF Slides for Annotation"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <FileUp className="w-4 h-4" />
          </button>

          {/* Export Menu */}
          <div className="relative">
            <button
              onClick={() => setOpenMenu(openMenu === 'export' ? null : 'export')}
              title="Export Class Notes"
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>
            {openMenu === 'export' && (
              <div className="absolute right-0 mt-2 w-52 p-1.5 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl space-y-1">
                <button
                  onClick={handleExportPng}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-800 text-xs font-medium text-white flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-400" />
                  Export Current Slide (PNG)
                </button>
                <button
                  onClick={handleExportPdf}
                  className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-800 text-xs font-medium text-white flex items-center gap-2 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5 text-emerald-400" />
                  Export All Slides (PDF)
                </button>
              </div>
            )}
          </div>

          {/* Zoom Controls */}
          <div className="hidden lg:flex items-center gap-0.5 bg-slate-800/70 rounded-xl px-1 py-0.5">
            <button
              onClick={() =>
                setViewport((v) => ({ ...v, scale: Math.max(0.4, +(v.scale - 0.15).toFixed(2)) }))
              }
              className="p-1 text-slate-300 hover:text-white cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewport({ x: 0, y: 0, scale: 1 })}
              className="px-1.5 text-[11px] font-mono text-slate-200 hover:text-white cursor-pointer"
              title="Reset Zoom 100%"
            >
              {Math.round(viewport.scale * 100)}%
            </button>
            <button
              onClick={() =>
                setViewport((v) => ({ ...v, scale: Math.min(2.5, +(v.scale + 0.15).toFixed(2)) }))
              }
              className="p-1 text-slate-300 hover:text-white cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Fullscreen Toggle (Real SmartBoard Mode) */}
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'SmartBoard Fullscreen Mode'}
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* SELECTED ELEMENT FLOATING ACTION BAR (Resize / Crop / Duplicate / Delete) */}
      {(() => {
        const selEl = selectedId
          ? currentPage.elements.find((el) => el.id === selectedId)
          : null;
        if (!selEl) return null;

        const scaleSelected = (factor: number) => {
          if (!('w' in selEl && 'h' in selEl)) return;
          updateCurrentPage((p) => ({
            ...p,
            elements: p.elements.map((el) =>
              el.id === selEl.id && 'w' in el && 'h' in el
                ? {
                    ...el,
                    w: Math.max(40, el.w * factor),
                    h: Math.max(40, el.h * factor),
                  }
                : el
            ),
          }));
        };

        const duplicateSelected = () => {
          const copy: BoardElement = JSON.parse(JSON.stringify(selEl));
          copy.id = generateId(copy.type);
          if ('points' in copy) {
            copy.points = copy.points.map((pt) => ({ ...pt, x: pt.x + 28, y: pt.y + 28 }));
          } else {
            copy.x += 28;
            copy.y += 28;
          }
          updateCurrentPage((p) => ({ ...p, elements: [...p.elements, copy] }));
          setSelectedId(copy.id);
        };

        return (
          <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-slate-900/95 border border-indigo-500/50 backdrop-blur-md shadow-2xl text-xs text-white">
            {selEl.type === 'image' && (
              <button
                onClick={() => setCroppingImageId(selEl.id)}
                className="px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold flex items-center gap-1.5 cursor-pointer"
                title="Crop Image (ইমেজ কাটুন)"
              >
                <Crop className="w-3.5 h-3.5" />
                <span>Crop (কাটুন)</span>
              </button>
            )}

            {'w' in selEl && 'h' in selEl && (
              <div className="flex items-center gap-0.5 bg-slate-800 rounded-xl px-1 py-0.5">
                <button
                  onClick={() => scaleSelected(0.85)}
                  className="p-1 text-slate-200 hover:text-white cursor-pointer"
                  title="ছোট করুন (Shrink)"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="px-1 text-[11px] text-slate-400">Size</span>
                <button
                  onClick={() => scaleSelected(1.18)}
                  className="p-1 text-slate-200 hover:text-white cursor-pointer"
                  title="বড় করুন (Grow)"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              onClick={duplicateSelected}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              title="Duplicate"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={deleteSelected}
              className="p-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 cursor-pointer"
              title="Delete (Del)"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })()}

      {/* BOTTOM FLOATING SMARTBOARD DOCK (Interactive Flat Panel Style) */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 px-2.5 py-2 rounded-2xl bg-slate-900/95 border border-slate-700/80 backdrop-blur-md shadow-2xl max-w-[96vw]">
        {/* Select */}
        <DockBtn
          active={tool === 'select'}
          onClick={() => {
            setTool('select');
            setOpenMenu(null);
          }}
          title="Select & Move (V)"
        >
          <MousePointer2 className="w-5 h-5" />
        </DockBtn>

        {/* Hand / Pan */}
        <DockBtn
          active={tool === 'hand'}
          onClick={() => {
            setTool('hand');
            setOpenMenu(null);
          }}
          title="Pan Board"
        >
          <Hand className="w-5 h-5" />
        </DockBtn>

        <div className="h-6 w-px bg-slate-700 mx-0.5" />

        {/* Pen + Color/Width Popover */}
        <div className="relative">
          <DockBtn
            active={tool === 'pen'}
            onClick={() => {
              if (tool === 'pen') setOpenMenu(openMenu === 'pen' ? null : 'pen');
              else {
                setTool('pen');
                setOpenMenu('pen');
              }
            }}
            title="Smart Pen (P)"
          >
            <Pen className="w-5 h-5" />
            <span
              className="absolute bottom-1 right-1 w-2.5 h-2.5 rounded-full border border-slate-900"
              style={{ backgroundColor: color }}
            />
          </DockBtn>

          {openMenu === 'pen' && (
            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 w-64 p-3.5 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl space-y-3">
              <div>
                <div className="text-[11px] font-semibold text-slate-400 mb-2">Ink Color</div>
                <div className="grid grid-cols-8 gap-1.5">
                  {INK_COLORS.map((c) => (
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
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400 mb-1.5">
                  <span>Thickness</span>
                  <span className="font-mono text-slate-200">{strokeWidth}px</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={18}
                  value={strokeWidth}
                  onChange={(e) => setStrokeWidth(Number(e.target.value))}
                  className="w-full accent-indigo-500 cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>

        {/* Highlighter */}
        <DockBtn
          active={tool === 'highlighter'}
          onClick={() => {
            setTool('highlighter');
            setOpenMenu(null);
          }}
          title="Highlighter (H)"
        >
          <Highlighter className="w-5 h-5" />
        </DockBtn>

        {/* Laser Pointer */}
        <DockBtn
          active={tool === 'laser'}
          onClick={() => {
            setTool('laser');
            setOpenMenu(null);
          }}
          title="Laser Pointer (L)"
        >
          <Sparkles className="w-5 h-5 text-rose-400" />
        </DockBtn>

        {/* Stroke Eraser */}
        <DockBtn
          active={tool === 'eraser'}
          onClick={() => {
            setTool('eraser');
            setOpenMenu(null);
          }}
          title="Stroke Eraser (E)"
        >
          <Eraser className="w-5 h-5" />
        </DockBtn>

        <div className="h-6 w-px bg-slate-700 mx-0.5" />

        {/* Shapes & Coordinate Plane */}
        <div className="relative">
          <DockBtn
            active={isShapeToolActive}
            onClick={() => setOpenMenu(openMenu === 'shapes' ? null : 'shapes')}
            title="Shapes & Math Axes"
          >
            <Shapes className="w-5 h-5" />
          </DockBtn>

          {openMenu === 'shapes' && (
            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 w-56 p-2.5 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl space-y-2">
              <div className="grid grid-cols-3 gap-1.5">
                {SHAPE_TOOLS.map((st) => (
                  <button
                    key={st.id}
                    onClick={() => {
                      setTool(st.id);
                      setOpenMenu(null);
                    }}
                    title={st.label}
                    className={`p-2.5 rounded-xl flex flex-col items-center gap-1 text-[10px] font-medium transition cursor-pointer ${
                      tool === st.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {st.icon}
                    <span className="truncate w-full text-center">{st.label.split(' ')[0]}</span>
                  </button>
                ))}
              </div>
              <label className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-slate-800/60 text-xs text-slate-300 cursor-pointer">
                <span>Fill Shapes</span>
                <input
                  type="checkbox"
                  checked={fillShapes}
                  onChange={(e) => setFillShapes(e.target.checked)}
                  className="accent-indigo-500"
                />
              </label>
            </div>
          )}
        </div>

        {/* Text Tool */}
        <DockBtn
          active={tool === 'text'}
          onClick={() => {
            setTool('text');
            setOpenMenu(null);
          }}
          title="Text Box (T)"
        >
          <Type className="w-5 h-5" />
        </DockBtn>

        {/* Bangla / English Voice-to-Text */}
        <DockBtn
          active={showVoiceDictation}
          onClick={() => {
            setShowVoiceDictation((v) => !v);
            setOpenMenu(null);
          }}
          title="Bangla Voice-to-Text (মুখে বলুন, বোর্ডে লেখা হবে)"
        >
          <Mic className={`w-5 h-5 ${showVoiceDictation ? 'text-white animate-pulse' : 'text-emerald-400'}`} />
        </DockBtn>

        {/* Sticky Note */}
        <DockBtn
          active={tool === 'sticky'}
          onClick={() => {
            setTool('sticky');
            setStickyColorIdx((i) => (i + 1) % STICKY_COLORS.length);
            setOpenMenu(null);
          }}
          title="Sticky Note (click to cycle color)"
        >
          <StickyNote className="w-5 h-5 text-amber-300" />
        </DockBtn>

        <div className="h-6 w-px bg-slate-700 mx-0.5" />

        {/* Board Surface & Grid Picker */}
        <div className="relative">
          <DockBtn
            active={openMenu === 'theme'}
            onClick={() => setOpenMenu(openMenu === 'theme' ? null : 'theme')}
            title="Board Surface & Grid"
          >
            <Palette className="w-5 h-5" />
          </DockBtn>

          {openMenu === 'theme' && (
            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 w-64 p-3 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl space-y-3">
              <div>
                <div className="text-[11px] font-semibold text-slate-400 mb-2">Board Surface</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(Object.keys(BOARD_THEME_COLORS) as BoardTheme[]).map((t) => (
                    <button
                      key={t}
                      onClick={() => setBoardTheme(t)}
                      className={`p-2 rounded-xl border text-left flex items-center gap-2 text-xs transition cursor-pointer ${
                        currentPage.theme === t
                          ? 'border-indigo-500 bg-indigo-500/15 text-white'
                          : 'border-slate-700 bg-slate-800/60 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-white/20 shrink-0"
                        style={{ backgroundColor: BOARD_THEME_COLORS[t].bg }}
                      />
                      <span className="truncate">{BOARD_THEME_COLORS[t].label.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold text-slate-400 mb-1.5">Grid Pattern</div>
                <div className="grid grid-cols-4 gap-1">
                  {(['none', 'grid', 'ruled', 'dots'] as GridPattern[]).map((g) => (
                    <button
                      key={g}
                      onClick={() => setBoardGrid(g)}
                      className={`py-1.5 rounded-lg text-[11px] font-medium capitalize transition cursor-pointer ${
                        currentPage.grid === g
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Classroom Gadgets (Ruler, Protractor, Spotlight, Curtain, Timer) */}
        <div className="relative">
          <DockBtn
            active={
              openMenu === 'tools' ||
              showRuler ||
              showProtractor ||
              showSpotlight ||
              showCurtain ||
              showTimer
            }
            onClick={() => setOpenMenu(openMenu === 'tools' ? null : 'tools')}
            title="SmartBoard Classroom Tools"
          >
            <Wrench className="w-5 h-5" />
          </DockBtn>

          {openMenu === 'tools' && (
            <div className="absolute bottom-14 right-0 w-56 p-2 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl space-y-1">
              <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Teaching Gadgets
              </div>
              <ToolMenuItem
                active={showRuler}
                onClick={() => setShowRuler((v) => !v)}
                icon={<Ruler className="w-4 h-4 text-amber-400" />}
                label="Interactive Ruler"
              />
              <ToolMenuItem
                active={showProtractor}
                onClick={() => setShowProtractor((v) => !v)}
                icon={<Compass className="w-4 h-4 text-sky-400" />}
                label="Protractor (0–180°)"
              />
              <ToolMenuItem
                active={showSpotlight}
                onClick={() => setShowSpotlight((v) => !v)}
                icon={<Sun className="w-4 h-4 text-yellow-400" />}
                label="Focus Spotlight"
              />
              <ToolMenuItem
                active={showCurtain}
                onClick={() => setShowCurtain((v) => !v)}
                icon={<PanelBottomClose className="w-4 h-4 text-indigo-400" />}
                label="Screen Shade / Curtain"
              />
              <ToolMenuItem
                active={showTimer}
                onClick={() => setShowTimer((v) => !v)}
                icon={<Timer className="w-4 h-4 text-emerald-400" />}
                label="Classroom Stopwatch"
              />
            </div>
          )}
        </div>

        {/* Clear Current Page */}
        <DockBtn
          active={false}
          onClick={() => {
            if (currentPage.elements.length > 0) {
              updateCurrentPage((p) => ({ ...p, elements: [] }));
              showToast('Board cleared (Ctrl+Z to undo)');
            }
          }}
          title="Clear Current Slide"
        >
          <Trash2 className="w-5 h-5 text-rose-400" />
        </DockBtn>
      </div>

      {/* BOTTOM-RIGHT MULTI-PAGE SLIDE NAVIGATOR */}
      <div className="fixed bottom-4 right-4 z-30 hidden sm:flex items-center gap-1 px-2 py-1.5 rounded-2xl bg-slate-900/95 border border-slate-700/80 backdrop-blur-md shadow-xl">
        <button
          onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
          disabled={pageIdx === 0}
          className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
          title="Previous Slide (← or PageUp)"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <button
          onClick={() => setShowSlideDrawer((s) => !s)}
          className="px-2.5 py-1 rounded-xl hover:bg-slate-800 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
          title="Open Slide Sorter"
        >
          <Layers className="w-3.5 h-3.5 text-indigo-400" />
          <span>
            {pageIdx + 1} / {board.pages.length}
          </span>
        </button>

        <button
          onClick={() => setPageIdx((i) => Math.min(board.pages.length - 1, i + 1))}
          disabled={pageIdx === board.pages.length - 1}
          className="p-1.5 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 cursor-pointer"
          title="Next Slide (→ or PageDown)"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        <div className="h-4 w-px bg-slate-700 mx-0.5" />

        <button
          onClick={addPage}
          className="p-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
          title="Add New Slide"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Slide Sorter Drawer */}
      {showSlideDrawer && (
        <div className="fixed right-4 bottom-20 z-30 w-64 max-h-[65vh] overflow-y-auto p-3 rounded-2xl bg-slate-900/95 border border-slate-700 backdrop-blur-md shadow-2xl space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-slate-300">
              Slides ({board.pages.length})
            </span>
            <button
              onClick={addPage}
              className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
          {board.pages.map((p, idx) => (
            <div
              key={p.id}
              onClick={() => setPageIdx(idx)}
              className={`p-2 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                idx === pageIdx
                  ? 'border-indigo-500 bg-indigo-500/15'
                  : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-11 h-7 rounded-md border border-white/15 shrink-0 flex items-center justify-center text-[10px] font-bold text-white/80"
                  style={{ backgroundColor: BOARD_THEME_COLORS[p.theme].bg }}
                >
                  {idx + 1}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-medium text-white truncate">
                    {p.title || `Slide ${idx + 1}`}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {p.elements.length} items
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                <button
                  onClick={() => duplicatePage(idx)}
                  title="Duplicate Slide"
                  className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                </button>
                <button
                  onClick={() => deletePage(idx)}
                  title="Delete Slide"
                  className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Teaching Gadgets Overlays */}
      <TeachingOverlays
        showRuler={showRuler}
        onCloseRuler={() => setShowRuler(false)}
        showProtractor={showProtractor}
        onCloseProtractor={() => setShowProtractor(false)}
        showSpotlight={showSpotlight}
        onCloseSpotlight={() => setShowSpotlight(false)}
        showCurtain={showCurtain}
        onCloseCurtain={() => setShowCurtain(false)}
        showTimer={showTimer}
        onCloseTimer={() => setShowTimer(false)}
      />

      {/* Teacher Webcam PiP */}
      {showWebcam && <WebcamPiP onClose={() => setShowWebcam(false)} />}

      {/* Document Camera (Iriun Webcam / DroidCam Notebook Mode) */}
      {showDocCam && (
        <DocumentCameraView
          mode={docCamMode}
          onModeChange={setDocCamMode}
          onCaptureToSlide={(dataUrl) => {
            const img = new Image();
            img.onload = () => {
              imageCacheRef.current.set(dataUrl, img);
              updateCurrentPage((p) => ({ ...p, backgroundImage: dataUrl }));
              showToast('খাতার ছবি স্লাইডে সেভ হয়েছে!');
            };
            img.src = dataUrl;
          }}
          onClose={() => setShowDocCam(false)}
        />
      )}

      {/* Wireless Tablet / Mobile Writing Pad Receiver */}
      {showWritingPad && (
        <WritingPadReceiver
          syncVersion={padSyncTick}
          getBoardSnapshot={() => {
            const canvas = canvasRef.current;
            if (!canvas || canvas.width === 0 || canvas.height === 0) return null;
            const rect = canvas.getBoundingClientRect();
            const aspectRatio = rect.width / Math.max(1, rect.height);
            const maxW = 1024;
            const targetW = Math.min(maxW, Math.round(rect.width));
            const targetH = Math.max(1, Math.round(targetW / aspectRatio));
            const off = document.createElement('canvas');
            off.width = targetW;
            off.height = targetH;
            const ctx = off.getContext('2d');
            if (!ctx) return null;
            ctx.drawImage(canvas, 0, 0, targetW, targetH);
            return {
              image: off.toDataURL('image/jpeg', 0.68),
              aspectRatio,
              pageIdx: pageIdxRef.current,
              totalPages: boardRef.current.pages.length,
            };
          }}
          onClose={() => setShowWritingPad(false)}
          onPadEvent={(ev: RemotePadEvent) => {
            if (ev.type === 'undo') {
              handleUndo();
              return;
            }
            if (ev.type === 'prevPage') {
              setPageIdx((i) => Math.max(0, i - 1));
              return;
            }
            if (ev.type === 'nextPage') {
              setPageIdx((i) => Math.min(board.pages.length - 1, i + 1));
              return;
            }

            const canvas = canvasRef.current;
            if (!canvas) return;
            const rect = canvas.getBoundingClientRect();
            const wx = ((ev.nx ?? 0) * rect.width - viewport.x) / viewport.scale;
            const wy = ((ev.ny ?? 0) * rect.height - viewport.y) / viewport.scale;

            if (ev.type === 'hover') {
              remoteHoverRef.current = { x: wx, y: wy, time: performance.now() };
              return;
            }
            if (ev.type === 'laser') {
              laserTrailRef.current.push({ x: wx, y: wy, time: performance.now() });
              return;
            }
            if (ev.type === 'erase') {
              eraseAtPoint(wx, wy);
              return;
            }
            if (ev.type === 'start') {
              // Auto-commit any previous draft stroke if 'end' hadn't arrived yet!
              const prevDraft = activeDraftRef.current;
              if (prevDraft && 'points' in prevDraft && prevDraft.points.length > 0) {
                updateCurrentPage((p) =>
                  p.elements.some((el) => el.id === prevDraft.id)
                    ? p
                    : { ...p, elements: [...p.elements, prevDraft] }
                );
              }

              const padTool = ev.tool === 'highlighter' ? 'highlighter' : 'pen';
              const w = ev.width || 4;
              activeDraftRef.current = {
                id: ev.strokeId || generateId(padTool),
                type: padTool,
                points: [{ x: wx, y: wy, pressure: ev.pressure || 0.5 }],
                color: ev.color || color,
                width: padTool === 'highlighter' ? Math.max(18, w * 4) : w,
                opacity: padTool === 'highlighter' ? 0.35 : 1,
              };
              remoteHoverRef.current = { x: wx, y: wy, time: performance.now() };
              return;
            }
            if (ev.type === 'moves' && ev.points && ev.points.length > 0) {
              const draft = activeDraftRef.current;
              if (draft && 'points' in draft) {
                for (const pt of ev.points) {
                  draft.points.push({
                    x: (pt.nx * rect.width - viewport.x) / viewport.scale,
                    y: (pt.ny * rect.height - viewport.y) / viewport.scale,
                  });
                }
                const lastPt = ev.points[ev.points.length - 1];
                remoteHoverRef.current = {
                  x: (lastPt.nx * rect.width - viewport.x) / viewport.scale,
                  y: (lastPt.ny * rect.height - viewport.y) / viewport.scale,
                  time: performance.now(),
                };
              }
              return;
            }
            if (ev.type === 'move') {
              const draft = activeDraftRef.current;
              if (draft && 'points' in draft) {
                draft.points.push({ x: wx, y: wy, pressure: ev.pressure || 0.5 });
              }
              remoteHoverRef.current = { x: wx, y: wy, time: performance.now() };
              return;
            }
            if (ev.type === 'end') {
              const draft = activeDraftRef.current;
              activeDraftRef.current = null;

              // Prefer the guaranteed full stroke points sent in 'end' (QoS 1) so no point is ever lost!
              let finalStroke: StrokeElement | null = null;
              if (ev.points && ev.points.length > 0) {
                const padTool = ev.tool === 'highlighter' ? 'highlighter' : 'pen';
                const w = ev.width || 4;
                finalStroke = {
                  id: ev.strokeId || generateId(padTool),
                  type: padTool,
                  points: ev.points.map((pt) => ({
                    x: (pt.nx * rect.width - viewport.x) / viewport.scale,
                    y: (pt.ny * rect.height - viewport.y) / viewport.scale,
                  })),
                  color: ev.color || color,
                  width: padTool === 'highlighter' ? Math.max(18, w * 4) : w,
                  opacity: padTool === 'highlighter' ? 0.35 : 1,
                };
              } else if (draft && 'points' in draft && draft.points.length > 0) {
                finalStroke = draft;
              }

              if (finalStroke) {
                const committed = finalStroke;
                updateCurrentPage((p) =>
                  p.elements.some((el) => el.id === committed.id)
                    ? p
                    : { ...p, elements: [...p.elements, committed] }
                );
              }
            }
          }}
        />
      )}

      {/* Bangla / English Voice-to-Text Dictation Bar */}
      {showVoiceDictation && (
        <VoiceDictationBar
          onClose={() => setShowVoiceDictation(false)}
          onInsertText={(spokenText) => {
            const lineCount = spokenText.split('\n').length;
            const worldX = (90 - viewport.x) / viewport.scale;
            const worldY = (voiceCursorYRef.current - viewport.y) / viewport.scale;
            const newId = generateId('txt');
            updateCurrentPage((p) => ({
              ...p,
              elements: [
                ...p.elements,
                {
                  id: newId,
                  type: 'text',
                  x: worldX,
                  y: worldY,
                  text: spokenText,
                  color,
                  fontSize: 28,
                  bold: false,
                },
              ],
            }));
            voiceCursorYRef.current =
              voiceCursorYRef.current + lineCount * 42 + 18 > window.innerHeight - 170
                ? 110
                : voiceCursorYRef.current + lineCount * 42 + 18;
            setSelectedId(newId);
            setTool('select');
            showToast('বোর্ডে লেখা যোগ হয়েছে! (ড্র্যাগ করে সরাতে পারবেন)');
          }}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-900/95 border border-indigo-500/50 text-xs font-semibold text-white shadow-xl backdrop-blur-md">
          {toast}
        </div>
      )}

      {/* Image Crop Modal */}
      {(() => {
        const cropEl = croppingImageId
          ? currentPage.elements.find((el) => el.id === croppingImageId && el.type === 'image')
          : null;
        if (!cropEl || cropEl.type !== 'image') return null;

        return (
          <ImageCropModal
            src={cropEl.src}
            onClose={() => setCroppingImageId(null)}
            onApply={(croppedSrc, cw, ch) => {
              const img = new Image();
              img.onload = () => {
                imageCacheRef.current.set(croppedSrc, img);
                const maxW = Math.min(540, Math.max(200, cropEl.w));
                const ratio = Math.min(1, maxW / cw);
                updateCurrentPage((p) => ({
                  ...p,
                  elements: p.elements.map((el) =>
                    el.id === cropEl.id && el.type === 'image'
                      ? { ...el, src: croppedSrc, w: cw * ratio, h: ch * ratio }
                      : el
                  ),
                }));
                setCroppingImageId(null);
                showToast('ইমেজ ক্রপ করা হয়েছে!');
              };
              img.src = croppedSrc;
            }}
          />
        );
      })()}

      {/* Recording Finished Modal */}
      {finishedRec && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-700 overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-white">Lecture Recording Saved!</h3>
                <p className="text-xs text-slate-400">
                  Duration: {formatRecTime(finishedRec.durationSec)} ·{' '}
                  {(finishedRec.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                </p>
              </div>
              <button
                onClick={() => setFinishedRec(null)}
                className="text-slate-400 hover:text-white text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="bg-black p-3">
              <video
                src={finishedRec.url}
                controls
                autoPlay
                className="w-full max-h-[55vh] rounded-xl"
              />
            </div>
            <div className="px-5 py-4 flex items-center justify-end gap-2 bg-slate-900">
              <button
                onClick={() => setFinishedRec(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Continue Teaching
              </button>
              <a
                href={finishedRec.url}
                download={`${finishedRec.boardTitle.replace(/\s+/g, '_')}.webm`}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                Download Video (.webm)
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const DockBtn: React.FC<{
  active: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ active, onClick, title, children }) => (
  <button
    onClick={onClick}
    title={title}
    className={`relative p-2.5 rounded-xl transition cursor-pointer ${
      active
        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
        : 'text-slate-300 hover:text-white hover:bg-slate-800'
    }`}
  >
    {children}
  </button>
);

const ToolMenuItem: React.FC<{
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}> = ({ active, onClick, icon, label }) => (
  <button
    onClick={onClick}
    className={`w-full px-2.5 py-2 rounded-xl text-xs font-medium flex items-center justify-between transition cursor-pointer ${
      active
        ? 'bg-indigo-600/25 text-white border border-indigo-500/40'
        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
    }`}
  >
    <span className="flex items-center gap-2.5">
      {icon}
      <span>{label}</span>
    </span>
    {active && <Check className="w-3.5 h-3.5 text-emerald-400" />}
  </button>
);
