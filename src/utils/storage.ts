import type { BoardPage, BoardProject, BoardTheme, GridPattern, TeacherProfile } from '../types/board';

const USER_KEY = 'eduboard_pro_user_v1';
const BOARDS_KEY = 'eduboard_pro_boards_v1';

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createBlankPage(
  theme: BoardTheme = 'dark-slate',
  grid: GridPattern = 'none'
): BoardPage {
  return {
    id: generateId('page'),
    theme,
    grid,
    elements: [],
  };
}

export function getSavedUser(): TeacherProfile | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as TeacherProfile) : null;
  } catch {
    return null;
  }
}

export function saveUser(user: TeacherProfile | null): void {
  if (!user) {
    localStorage.removeItem(USER_KEY);
  } else {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }
}

export function getInitialDemoBoards(): BoardProject[] {
  const now = Date.now();
  return [
    {
      id: generateId('board'),
      title: 'Physics: Projectile Motion & Vectors',
      subject: 'Physics',
      grade: 'HSC / Grade 11-12',
      createdAt: now - 86400000 * 2,
      updatedAt: now - 3600000 * 3,
      pages: [
        {
          id: generateId('page'),
          theme: 'dark-slate',
          grid: 'grid',
          elements: [
            {
              id: generateId('txt'),
              type: 'text',
              x: 80,
              y: 70,
              text: 'Chapter 3: Projectile Motion (প্রাস ও গতি)',
              color: '#38bdf8',
              fontSize: 32,
              bold: true,
            },
            {
              id: generateId('axes'),
              type: 'axes',
              x: 110,
              y: 150,
              w: 440,
              h: 280,
              color: '#94a3b8',
              strokeWidth: 2,
              opacity: 1,
            },
            {
              id: generateId('sticky'),
              type: 'sticky',
              x: 620,
              y: 160,
              w: 250,
              h: 150,
              text: 'Key Formulas:\nR = (v₀² sin 2θ) / g\nH = (v₀² sin²θ) / 2g\nT = (2 v₀ sin θ) / g',
              bgColor: '#fef08a',
              textColor: '#422006',
            },
          ],
        },
        createBlankPage('chalkboard', 'none'),
      ],
    },
    {
      id: generateId('board'),
      title: 'Higher Math: Quadratic Equations',
      subject: 'Mathematics',
      grade: 'SSC / Grade 9-10',
      createdAt: now - 86400000 * 5,
      updatedAt: now - 86400000,
      pages: [
        {
          id: generateId('page'),
          theme: 'chalkboard',
          grid: 'ruled',
          elements: [
            {
              id: generateId('txt'),
              type: 'text',
              x: 90,
              y: 80,
              text: 'Quadratic Formula: ax² + bx + c = 0',
              color: '#facc15',
              fontSize: 30,
              bold: true,
            },
          ],
        },
      ],
    },
    {
      id: generateId('board'),
      title: 'English Grammar: Tense & Sentence Structure',
      subject: 'English',
      grade: 'All Levels',
      createdAt: now - 86400000 * 7,
      updatedAt: now - 86400000 * 2,
      pages: [createBlankPage('whiteboard', 'ruled')],
    },
  ];
}

export function loadBoards(): BoardProject[] {
  try {
    const raw = localStorage.getItem(BOARDS_KEY);
    if (!raw) {
      const demo = getInitialDemoBoards();
      localStorage.setItem(BOARDS_KEY, JSON.stringify(demo));
      return demo;
    }
    return JSON.parse(raw) as BoardProject[];
  } catch {
    return getInitialDemoBoards();
  }
}

export function saveBoards(boards: BoardProject[]): void {
  try {
    localStorage.setItem(BOARDS_KEY, JSON.stringify(boards));
  } catch (e) {
    console.warn('Could not persist boards to localStorage (quota exceeded):', e);
  }
}
