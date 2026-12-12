export type ToolType =
  | 'select'
  | 'hand'
  | 'pen'
  | 'highlighter'
  | 'laser'
  | 'eraser'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'circle'
  | 'triangle'
  | 'axes'
  | 'text'
  | 'sticky';

export type BoardTheme =
  | 'chalkboard' // Classic dark green board (#143326)
  | 'dark-slate' // Modern IFP matte charcoal (#0f172a)
  | 'whiteboard' // Crisp white (#ffffff)
  | 'cream-paper'; // Warm eye-care paper (#fdfbf7)

export type GridPattern = 'none' | 'ruled' | 'grid' | 'dots';

export interface Point {
  x: number;
  y: number;
  pressure?: number;
}

export interface StrokeElement {
  id: string;
  type: 'pen' | 'highlighter';
  points: Point[];
  color: string;
  width: number;
  opacity: number;
}

export interface ShapeElement {
  id: string;
  type: 'line' | 'arrow' | 'rect' | 'circle' | 'triangle' | 'axes';
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  fillColor?: string;
  strokeWidth: number;
  opacity: number;
}

export interface TextElement {
  id: string;
  type: 'text';
  x: number;
  y: number;
  text: string;
  color: string;
  fontSize: number;
  bold?: boolean;
}

export interface StickyElement {
  id: string;
  type: 'sticky';
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  bgColor: string;
  textColor: string;
}

export interface ImageElement {
  id: string;
  type: 'image';
  x: number;
  y: number;
  w: number;
  h: number;
  src: string; // Data URL
  locked?: boolean;
}

export type BoardElement =
  | StrokeElement
  | ShapeElement
  | TextElement
  | StickyElement
  | ImageElement;

export interface BoardPage {
  id: string;
  title?: string;
  theme: BoardTheme;
  grid: GridPattern;
  backgroundImage?: string; // e.g., imported PDF page rendered as image
  elements: BoardElement[];
}

export interface BoardProject {
  id: string;
  title: string;
  subject: string;
  grade?: string;
  updatedAt: number;
  createdAt: number;
  pages: BoardPage[];
}

export interface RecordingItem {
  id: string;
  boardId: string;
  boardTitle: string;
  createdAt: number;
  durationSec: number;
  url: string; // Object URL (session)
  sizeBytes: number;
  mode: 'board' | 'screen';
}

export interface TeacherProfile {
  id: string;
  name: string;
  email: string;
  institute: string;
  plan: 'Starter' | 'Pro Educator' | 'Institute SaaS';
  avatarInitials: string;
}

export const BOARD_THEME_COLORS: Record<
  BoardTheme,
  { bg: string; label: string; defaultInk: string; gridColor: string }
> = {
  chalkboard: {
    bg: '#133226',
    label: 'Green Chalkboard',
    defaultInk: '#f8fafc',
    gridColor: 'rgba(255,255,255,0.11)',
  },
  'dark-slate': {
    bg: '#0f172a',
    label: 'Studio Dark Board',
    defaultInk: '#f8fafc',
    gridColor: 'rgba(148,163,184,0.14)',
  },
  whiteboard: {
    bg: '#ffffff',
    label: 'Classic Whiteboard',
    defaultInk: '#0f172a',
    gridColor: 'rgba(15,23,42,0.11)',
  },
  'cream-paper': {
    bg: '#fdfaf2',
    label: 'Warm Paper',
    defaultInk: '#1e293b',
    gridColor: 'rgba(30,41,59,0.11)',
  },
};

export const INK_COLORS = [
  '#ffffff',
  '#0f172a',
  '#facc15', // Chalk yellow
  '#38bdf8', // Sky blue
  '#4ade80', // Emerald
  '#fb7185', // Rose red
  '#c084fc', // Purple
  '#fb923c', // Orange
];

export const STICKY_COLORS = [
  { bg: '#fef08a', text: '#422006' }, // Yellow
  { bg: '#bbf7d0', text: '#052e16' }, // Green
  { bg: '#bae6fd', text: '#082f49' }, // Blue
  { bg: '#fbcfe8', text: '#500724' }, // Pink
];
