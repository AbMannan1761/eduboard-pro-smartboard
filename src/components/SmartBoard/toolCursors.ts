import type { ToolType } from '../../types/board';

function svgToCursor(svg: string, hotX: number, hotY: number, fallback = 'crosshair'): string {
  const encoded = encodeURIComponent(svg.replace(/\s+/g, ' ').trim());
  return `url("data:image/svg+xml,${encoded}") ${hotX} ${hotY}, ${fallback}`;
}

/**
 * Generates a realistic, high-contrast SVG cursor for every SmartBoard tool
 * so the board feels alive and tactile on both dark and light surfaces.
 */
export function getToolCursor(tool: ToolType, inkColor: string): string {
  if (tool === 'select') return 'default';
  if (tool === 'hand') return 'grab';
  if (tool === 'text') return 'text';

  const safeColor = inkColor || '#38bdf8';

  if (tool === 'pen') {
    // Angled sleek Smart Pen with colored ink tip at bottom-left (2, 30)
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
        <g stroke="#0f172a" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round">
          <path d="M22.5 3.5 L28.5 9.5 L11.5 26.5 L4.5 27.5 L5.5 20.5 Z" fill="#f8fafc"/>
          <path d="M19.5 6.5 L25.5 12.5" stroke="#334155" stroke-width="1.5"/>
          <path d="M5.5 20.5 L11.5 26.5 L4.5 27.5 Z" fill="${safeColor}"/>
          <circle cx="2.5" cy="29.5" r="2" fill="${safeColor}" stroke="#ffffff" stroke-width="1"/>
        </g>
      </svg>`;
    return svgToCursor(svg, 2, 30, 'crosshair');
  }

  if (tool === 'highlighter') {
    // Wide chisel-tip Highlighter marker with colored glowing nib at (3, 29)
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
        <g stroke="#0f172a" stroke-width="1.4" stroke-linejoin="round">
          <path d="M19 3 L29 13 L15 27 L5 17 Z" fill="#facc15"/>
          <path d="M15 27 L5 17 L2 25 L7 30 Z" fill="${safeColor}"/>
          <path d="M16 6 L26 16" stroke="#854d0e" stroke-width="1.5"/>
          <line x1="2" y1="29" x2="10" y2="29" stroke="${safeColor}" stroke-width="3" stroke-linecap="round"/>
        </g>
      </svg>`;
    return svgToCursor(svg, 3, 29, 'crosshair');
  }

  if (tool === 'eraser') {
    // Realistic two-tone SmartBoard Eraser block at (8, 25)
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
        <g stroke="#0f172a" stroke-width="1.5" stroke-linejoin="round">
          <path d="M18 4 L29 15 L15 29 L4 18 Z" fill="#f8fafc"/>
          <path d="M18 4 L29 15 L22 22 L11 11 Z" fill="#fb7185"/>
          <line x1="3" y1="29" x2="22" y2="29" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>
        </g>
      </svg>`;
    return svgToCursor(svg, 8, 25, 'cell');
  }

  if (tool === 'laser') {
    // Glowing red laser pointer dot at center (16, 16)
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
        <circle cx="16" cy="16" r="11" fill="rgba(244,63,94,0.28)" stroke="#f43f5e" stroke-width="1.5"/>
        <circle cx="16" cy="16" r="5" fill="#f43f5e"/>
        <circle cx="16" cy="16" r="2.2" fill="#ffffff"/>
      </svg>`;
    return svgToCursor(svg, 16, 16, 'crosshair');
  }

  if (tool === 'sticky') {
    // Sticky note icon cursor at top-left (4, 4)
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
        <path d="M4 4 H26 V20 L20 26 H4 Z" fill="#fef08a" stroke="#0f172a" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M20 26 V20 H26 Z" fill="#eab308" stroke="#0f172a" stroke-width="1.2" stroke-linejoin="round"/>
        <line x1="8" y1="11" x2="22" y2="11" stroke="#713f12" stroke-width="1.6" stroke-linecap="round"/>
        <line x1="8" y1="16" x2="17" y2="16" stroke="#713f12" stroke-width="1.6" stroke-linecap="round"/>
      </svg>`;
    return svgToCursor(svg, 4, 4, 'copy');
  }

  // Shape tools: precise mini-crosshair at (6, 6) + live shape badge at bottom-right!
  const shapeBadgeMap: Record<string, string> = {
    triangle: `<polygon points="21,11 30,28 12,28" fill="rgba(99,102,241,0.25)" stroke="${safeColor}" stroke-width="2" stroke-linejoin="round"/>`,
    rect: `<rect x="13" y="13" width="16" height="14" rx="1.5" fill="rgba(99,102,241,0.25)" stroke="${safeColor}" stroke-width="2"/>`,
    circle: `<circle cx="21" cy="21" r="8" fill="rgba(99,102,241,0.25)" stroke="${safeColor}" stroke-width="2"/>`,
    line: `<line x1="12" y1="28" x2="29" y2="12" stroke="${safeColor}" stroke-width="2.6" stroke-linecap="round"/>`,
    arrow: `<line x1="12" y1="28" x2="28" y2="12" stroke="${safeColor}" stroke-width="2.4" stroke-linecap="round"/><polyline points="20,12 28,12 28,20" fill="none" stroke="${safeColor}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`,
    axes: `<line x1="15" y1="28" x2="15" y2="12" stroke="${safeColor}" stroke-width="2" stroke-linecap="round"/><line x1="12" y1="25" x2="29" y2="25" stroke="${safeColor}" stroke-width="2" stroke-linecap="round"/>`,
  };

  const badge = shapeBadgeMap[tool];
  if (badge) {
    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
        <!-- High-contrast precision crosshair at (6, 6) -->
        <line x1="6" y1="1" x2="6" y2="11" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
        <line x1="1" y1="6" x2="11" y2="6" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
        <line x1="6" y1="1" x2="6" y2="11" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>
        <line x1="1" y1="6" x2="11" y2="6" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/>
        <!-- Subtle dark halo behind shape icon for visibility on light & dark boards -->
        <g stroke="#0f172a" stroke-width="4" opacity="0.55">${badge}</g>
        ${badge}
      </svg>`;
    return svgToCursor(svg, 6, 6, 'crosshair');
  }

  return 'crosshair';
}
