import {
  BOARD_THEME_COLORS,
  type BoardElement,
  type BoardPage,
  type BoardTheme,
  type GridPattern,
  type Point,
} from '../../types/board';

export interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Viewport {
  x: number;
  y: number;
  scale: number;
}

export interface LaserPoint {
  x: number;
  y: number;
  time: number;
}

export function drawBoardBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: BoardTheme,
  grid: GridPattern,
  viewport: Viewport,
  bgImage?: HTMLImageElement | null,
  transparentBg = false
) {
  const cfg = BOARD_THEME_COLORS[theme];
  ctx.save();
  if (transparentBg) {
    ctx.clearRect(0, 0, width, height);
  } else {
    ctx.fillStyle = cfg.bg;
    ctx.fillRect(0, 0, width, height);
  }

  // Apply viewport transform for grid and background image
  ctx.translate(viewport.x, viewport.y);
  ctx.scale(viewport.scale, viewport.scale);

  // Subtle grid / ruled / dots in world space
  if (grid !== 'none') {
    const startX = Math.floor(-viewport.x / viewport.scale / 40) * 40 - 40;
    const endX = Math.ceil((width - viewport.x) / viewport.scale / 40) * 40 + 40;
    const startY = Math.floor(-viewport.y / viewport.scale / 40) * 40 - 40;
    const endY = Math.ceil((height - viewport.y) / viewport.scale / 40) * 40 + 40;

    ctx.strokeStyle = cfg.gridColor;
    ctx.fillStyle = cfg.gridColor;
    ctx.lineWidth = 1 / viewport.scale;

    if (grid === 'grid') {
      ctx.beginPath();
      for (let x = startX; x <= endX; x += 40) {
        ctx.moveTo(x, startY);
        ctx.lineTo(x, endY);
      }
      for (let y = startY; y <= endY; y += 40) {
        ctx.moveTo(startX, y);
        ctx.lineTo(endX, y);
      }
      ctx.stroke();
    } else if (grid === 'ruled') {
      ctx.beginPath();
      for (let y = startY; y <= endY; y += 40) {
        ctx.moveTo(startX, y);
        ctx.lineTo(endX, y);
      }
      ctx.stroke();
    } else if (grid === 'dots') {
      const r = 1.6 / viewport.scale;
      for (let x = startX; x <= endX; x += 36) {
        for (let y = startY; y <= endY; y += 36) {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Imported PDF slide or background image centered nicely
  if (bgImage && bgImage.complete && bgImage.naturalWidth > 0) {
    const maxW = width * 0.86;
    const maxH = height * 0.84;
    const ratio = Math.min(maxW / bgImage.naturalWidth, maxH / bgImage.naturalHeight);
    const drawW = bgImage.naturalWidth * ratio;
    const drawH = bgImage.naturalHeight * ratio;
    const dx = (width - drawW) / 2;
    const dy = (height - drawH) / 2;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 24;
    ctx.drawImage(bgImage, dx, dy, drawW, drawH);
    ctx.restore();
  }

  ctx.restore();
}

export function drawSmoothStroke(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  color: string,
  width: number,
  opacity: number,
  isHighlighter: boolean
) {
  if (points.length === 0) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.globalAlpha = opacity;
  if (isHighlighter) {
    ctx.globalCompositeOperation = 'source-over';
  }

  if (points.length === 1) {
    ctx.beginPath();
    ctx.arc(points[0].x, points[0].y, width / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);

  for (let i = 1; i < points.length - 1; i++) {
    const midX = (points[i].x + points[i + 1].x) / 2;
    const midY = (points[i].y + points[i + 1].y) / 2;
    ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
  }
  const last = points[points.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
  ctx.restore();
}

export function drawElement(
  ctx: CanvasRenderingContext2D,
  el: BoardElement,
  imageCache: Map<string, HTMLImageElement>,
  isSelected = false
) {
  ctx.save();

  if (el.type === 'pen' || el.type === 'highlighter') {
    drawSmoothStroke(
      ctx,
      el.points,
      el.color,
      el.width,
      el.opacity,
      el.type === 'highlighter'
    );
  } else if (el.type === 'line') {
    ctx.strokeStyle = el.color;
    ctx.lineWidth = el.strokeWidth;
    ctx.lineCap = 'round';
    ctx.globalAlpha = el.opacity;
    ctx.beginPath();
    ctx.moveTo(el.x, el.y);
    ctx.lineTo(el.x + el.w, el.y + el.h);
    ctx.stroke();
  } else if (el.type === 'arrow') {
    const x1 = el.x;
    const y1 = el.y;
    const x2 = el.x + el.w;
    const y2 = el.y + el.h;
    const headLen = Math.max(12, el.strokeWidth * 4);
    const angle = Math.atan2(y2 - y1, x2 - x1);

    ctx.strokeStyle = el.color;
    ctx.fillStyle = el.color;
    ctx.lineWidth = el.strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = el.opacity;

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(
      x2 - headLen * Math.cos(angle - Math.PI / 6),
      y2 - headLen * Math.sin(angle - Math.PI / 6)
    );
    ctx.lineTo(
      x2 - headLen * Math.cos(angle + Math.PI / 6),
      y2 - headLen * Math.sin(angle + Math.PI / 6)
    );
    ctx.closePath();
    ctx.fill();
  } else if (el.type === 'rect') {
    ctx.strokeStyle = el.color;
    ctx.lineWidth = el.strokeWidth;
    ctx.lineJoin = 'round';
    ctx.globalAlpha = el.opacity;
    if (el.fillColor && el.fillColor !== 'transparent') {
      ctx.fillStyle = el.fillColor;
      ctx.fillRect(el.x, el.y, el.w, el.h);
    }
    ctx.strokeRect(el.x, el.y, el.w, el.h);
  } else if (el.type === 'circle') {
    ctx.strokeStyle = el.color;
    ctx.lineWidth = el.strokeWidth;
    ctx.globalAlpha = el.opacity;
    const cx = el.x + el.w / 2;
    const cy = el.y + el.h / 2;
    const rx = Math.abs(el.w / 2);
    const ry = Math.abs(el.h / 2);
    ctx.beginPath();
    ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
    if (el.fillColor && el.fillColor !== 'transparent') {
      ctx.fillStyle = el.fillColor;
      ctx.fill();
    }
    ctx.stroke();
  } else if (el.type === 'triangle') {
    ctx.strokeStyle = el.color;
    ctx.lineWidth = el.strokeWidth;
    ctx.lineJoin = 'round';
    ctx.globalAlpha = el.opacity;
    ctx.beginPath();
    ctx.moveTo(el.x + el.w / 2, el.y);
    ctx.lineTo(el.x + el.w, el.y + el.h);
    ctx.lineTo(el.x, el.y + el.h);
    ctx.closePath();
    if (el.fillColor && el.fillColor !== 'transparent') {
      ctx.fillStyle = el.fillColor;
      ctx.fill();
    }
    ctx.stroke();
  } else if (el.type === 'axes') {
    // Coordinate plane (X-Y Axes with ticks and labels)
    const x = Math.min(el.x, el.x + el.w);
    const y = Math.min(el.y, el.y + el.h);
    const w = Math.abs(el.w);
    const h = Math.abs(el.h);
    const ox = x + w * 0.12;
    const oy = y + h * 0.86;

    ctx.strokeStyle = el.color;
    ctx.fillStyle = el.color;
    ctx.lineWidth = Math.max(2, el.strokeWidth);
    ctx.lineCap = 'round';

    // Y axis
    ctx.beginPath();
    ctx.moveTo(ox, y + h);
    ctx.lineTo(ox, y);
    ctx.stroke();

    // X axis
    ctx.beginPath();
    ctx.moveTo(x, oy);
    ctx.lineTo(x + w, oy);
    ctx.stroke();

    // Arrowheads
    const ah = 10;
    ctx.beginPath();
    ctx.moveTo(ox, y);
    ctx.lineTo(ox - 5, y + ah);
    ctx.lineTo(ox + 5, y + ah);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x + w, oy);
    ctx.lineTo(x + w - ah, oy - 5);
    ctx.lineTo(x + w - ah, oy + 5);
    ctx.closePath();
    ctx.fill();

    // Ticks
    const step = 40;
    ctx.lineWidth = 1.5;
    for (let tx = ox + step; tx < x + w - 16; tx += step) {
      ctx.beginPath();
      ctx.moveTo(tx, oy - 4);
      ctx.lineTo(tx, oy + 4);
      ctx.stroke();
    }
    for (let ty = oy - step; ty > y + 16; ty -= step) {
      ctx.beginPath();
      ctx.moveTo(ox - 4, ty);
      ctx.lineTo(ox + 4, ty);
      ctx.stroke();
    }

    // Labels
    ctx.font = '600 14px Inter, sans-serif';
    ctx.fillText('Y', ox - 18, y + 14);
    ctx.fillText('X', x + w - 14, oy + 20);
    ctx.fillText('O', ox - 16, oy + 16);
  } else if (el.type === 'text') {
    ctx.fillStyle = el.color;
    ctx.font = `${el.bold ? '700' : '500'} ${el.fontSize}px 'Inter', 'Hind Siliguri', sans-serif`;
    ctx.textBaseline = 'top';
    const lines = el.text.split('\n');
    const lineHeight = el.fontSize * 1.35;
    lines.forEach((line, idx) => {
      ctx.fillText(line, el.x, el.y + idx * lineHeight);
    });
  } else if (el.type === 'sticky') {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = el.bgColor;
    roundRect(ctx, el.x, el.y, el.w, el.h, 12);
    ctx.fill();
    ctx.restore();

    // Top subtle bar
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    roundRect(ctx, el.x, el.y, el.w, 20, 12);
    ctx.fill();

    // Wrapped text
    ctx.fillStyle = el.textColor;
    ctx.font = `500 15px 'Inter', 'Hind Siliguri', sans-serif`;
    ctx.textBaseline = 'top';
    const pad = 14;
    const maxWidth = el.w - pad * 2;
    const lines = wrapText(ctx, el.text, maxWidth);
    lines.forEach((line, i) => {
      const ly = el.y + 26 + i * 22;
      if (ly < el.y + el.h - 14) {
        ctx.fillText(line, el.x + pad, ly);
      }
    });
  } else if (el.type === 'image') {
    let img = imageCache.get(el.src);
    if (!img) {
      img = new Image();
      img.src = el.src;
      imageCache.set(el.src, img);
    }
    if (img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, el.x, el.y, el.w, el.h);
    }
  }

  // Selection outline + corner handles
  if (isSelected) {
    const b = getElementBounds(el, ctx);
    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(b.x - 6, b.y - 6, b.w + 12, b.h + 12);
    ctx.setLineDash([]);

    const handleSize = 9;
    const corners = [
      [b.x - 6, b.y - 6],
      [b.x + b.w + 6, b.y - 6],
      [b.x - 6, b.y + b.h + 6],
      [b.x + b.w + 6, b.y + b.h + 6],
    ];
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 2;
    for (const [cx, cy] of corners) {
      ctx.fillRect(cx - handleSize / 2, cy - handleSize / 2, handleSize, handleSize);
      ctx.strokeRect(cx - handleSize / 2, cy - handleSize / 2, handleSize, handleSize);
    }
  }

  ctx.restore();
}

export function drawLaserTrail(ctx: CanvasRenderingContext2D, trail: LaserPoint[], now: number) {
  if (trail.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 1; i < trail.length; i++) {
    const p1 = trail[i - 1];
    const p2 = trail[i];
    const age = now - p2.time;
    const alpha = Math.max(0, 1 - age / 900);
    if (alpha <= 0) continue;

    ctx.strokeStyle = `rgba(244, 63, 94, ${alpha})`;
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 14;
    ctx.lineWidth = 5 * alpha + 2;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }

  const head = trail[trail.length - 1];
  if (now - head.time < 250) {
    ctx.fillStyle = '#fff1f2';
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(head.x, head.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function getElementBounds(el: BoardElement, ctx?: CanvasRenderingContext2D): Bounds {
  if ('points' in el) {
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const p of el.points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    const pad = el.width / 2;
    return {
      x: minX - pad,
      y: minY - pad,
      w: Math.max(12, maxX - minX + pad * 2),
      h: Math.max(12, maxY - minY + pad * 2),
    };
  }

  if (el.type === 'text') {
    const lines = el.text.split('\n');
    const lineH = el.fontSize * 1.35;
    let maxW = 80;
    if (ctx) {
      ctx.save();
      ctx.font = `${el.bold ? '700' : '500'} ${el.fontSize}px 'Inter', 'Hind Siliguri', sans-serif`;
      for (const l of lines) {
        maxW = Math.max(maxW, ctx.measureText(l).width);
      }
      ctx.restore();
    } else {
      maxW = Math.max(...lines.map((l) => l.length * el.fontSize * 0.6), 80);
    }
    return {
      x: el.x,
      y: el.y,
      w: maxW,
      h: lines.length * lineH,
    };
  }

  // Shapes, Sticky, Image
  const x = el.w < 0 ? el.x + el.w : el.x;
  const y = el.h < 0 ? el.y + el.h : el.y;
  return {
    x,
    y,
    w: Math.max(10, Math.abs(el.w)),
    h: Math.max(10, Math.abs(el.h)),
  };
}

export function hitTestElement(
  el: BoardElement,
  px: number,
  py: number,
  ctx?: CanvasRenderingContext2D
): boolean {
  if (el.type === 'pen' || el.type === 'highlighter') {
    const threshold = Math.max(12, el.width * 0.8);
    for (let i = 0; i < el.points.length; i++) {
      const dx = el.points[i].x - px;
      const dy = el.points[i].y - py;
      if (dx * dx + dy * dy <= threshold * threshold) return true;
    }
    return false;
  }

  const b = getElementBounds(el, ctx);
  const pad = 8;
  return px >= b.x - pad && px <= b.x + b.w + pad && py >= b.y - pad && py <= b.y + b.h + pad;
}

export function renderPageToCanvas(
  page: BoardPage,
  width: number,
  height: number,
  imageCache: Map<string, HTMLImageElement>
): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const ctx = off.getContext('2d')!;

  let bgImg: HTMLImageElement | null = null;
  if (page.backgroundImage) {
    bgImg = imageCache.get(page.backgroundImage) || null;
  }

  drawBoardBackground(ctx, width, height, page.theme, page.grid, { x: 0, y: 0, scale: 1 }, bgImg);
  for (const el of page.elements) {
    drawElement(ctx, el, imageCache, false);
  }
  return off;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split('\n');
  const result: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(' ');
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        result.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    result.push(current);
  }
  return result;
}
