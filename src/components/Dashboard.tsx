import React, { useState } from 'react';
import {
  Plus,
  Search,
  LayoutGrid,
  Video,
  Crown,
  LogOut,
  Trash2,
  Copy,
  ExternalLink,
  GraduationCap,
  Layers,
  Clock,
  Check,
  Download,
  Play,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import {
  BOARD_THEME_COLORS,
  type BoardProject,
  type BoardTheme,
  type GridPattern,
  type RecordingItem,
  type TeacherProfile,
} from '../types/board';
import { createBlankPage, generateId } from '../utils/storage';

interface DashboardProps {
  user: TeacherProfile;
  boards: BoardProject[];
  recordings: RecordingItem[];
  onOpenBoard: (boardId: string) => void;
  onCreateBoard: (board: BoardProject) => void;
  onDuplicateBoard: (boardId: string) => void;
  onDeleteBoard: (boardId: string) => void;
  onUpgradePlan: (plan: TeacherProfile['plan']) => void;
  onLogout: () => void;
}

const TEMPLATES: {
  name: string;
  desc: string;
  theme: BoardTheme;
  grid: GridPattern;
  badge: string;
}[] = [
  {
    name: 'Studio Dark Board',
    desc: 'Best for YouTube & recorded lectures',
    theme: 'dark-slate',
    grid: 'none',
    badge: 'Popular',
  },
  {
    name: 'Classic Chalkboard',
    desc: 'Traditional green classroom board',
    theme: 'chalkboard',
    grid: 'none',
    badge: 'Classic',
  },
  {
    name: 'Math Graph Board',
    desc: 'Square grid for geometry & calculus',
    theme: 'dark-slate',
    grid: 'grid',
    badge: 'STEM',
  },
  {
    name: 'Classic Whiteboard',
    desc: 'Bright white for projectors & print',
    theme: 'whiteboard',
    grid: 'none',
    badge: 'Clean',
  },
  {
    name: 'Ruled Notebook',
    desc: 'Lined paper for language & writing',
    theme: 'cream-paper',
    grid: 'ruled',
    badge: 'Writing',
  },
];

export const Dashboard: React.FC<DashboardProps> = ({
  user,
  boards,
  recordings,
  onOpenBoard,
  onCreateBoard,
  onDuplicateBoard,
  onDeleteBoard,
  onUpgradePlan,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<'boards' | 'recordings' | 'plans'>('boards');
  const [search, setSearch] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSubject, setNewSubject] = useState('Physics');
  const [newTheme, setNewTheme] = useState<BoardTheme>('dark-slate');
  const [newGrid, setNewGrid] = useState<GridPattern>('none');
  const [previewVideo, setPreviewVideo] = useState<RecordingItem | null>(null);

  const filteredBoards = boards.filter(
    (b) =>
      b.title.toLowerCase().includes(search.toLowerCase()) ||
      b.subject.toLowerCase().includes(search.toLowerCase())
  );

  const handleQuickTemplate = (theme: BoardTheme, grid: GridPattern, name: string) => {
    const now = Date.now();
    const board: BoardProject = {
      id: generateId('board'),
      title: `Untitled ${name}`,
      subject: 'General Class',
      createdAt: now,
      updatedAt: now,
      pages: [createBlankPage(theme, grid)],
    };
    onCreateBoard(board);
    onOpenBoard(board.id);
  };

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const now = Date.now();
    const board: BoardProject = {
      id: generateId('board'),
      title: newTitle.trim() || 'Untitled SmartBoard Class',
      subject: newSubject.trim() || 'General',
      createdAt: now,
      updatedAt: now,
      pages: [createBlankPage(newTheme, newGrid)],
    };
    onCreateBoard(board);
    setShowNewModal(false);
    setNewTitle('');
    onOpenBoard(board.id);
  };

  const formatTimeAgo = (ts: number) => {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const s = Math.floor(sec % 60)
      .toString()
      .padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-slate-900/80 border-b md:border-b-0 md:border-r border-slate-800 flex flex-col justify-between p-4 shrink-0">
        <div>
          {/* Logo */}
          <div className="flex items-center gap-2.5 px-2 py-2 mb-6">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-cyan-400 flex items-center justify-center shadow-md shadow-indigo-500/20">
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="font-bold text-white leading-tight">EduBoard Pro</div>
              <div className="text-[11px] text-indigo-300 font-medium">{user.plan}</div>
            </div>
          </div>

          <button
            onClick={() => setShowNewModal(true)}
            className="w-full mb-5 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition shadow-lg shadow-indigo-600/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New SmartBoard</span>
          </button>

          <nav className="space-y-1">
            <button
              onClick={() => setActiveTab('boards')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                activeTab === 'boards'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <LayoutGrid className="w-4 h-4 text-indigo-400" />
              <span>My SmartBoards</span>
              <span className="ml-auto text-xs bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full border border-slate-700">
                {boards.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('recordings')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                activeTab === 'recordings'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <Video className="w-4 h-4 text-rose-400" />
              <span>Recorded Lectures</span>
              {recordings.length > 0 && (
                <span className="ml-auto text-xs bg-rose-500/20 text-rose-300 px-2 py-0.5 rounded-full">
                  {recordings.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('plans')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                activeTab === 'plans'
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              <Crown className="w-4 h-4 text-amber-400" />
              <span>SaaS Plans & Billing</span>
            </button>
          </nav>
        </div>

        {/* Teacher Profile Footer */}
        <div className="mt-6 pt-4 border-t border-slate-800">
          <div className="flex items-center gap-3 px-2 py-1.5">
            <div className="w-9 h-9 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 font-bold text-xs flex items-center justify-center shrink-0">
              {user.avatarInitials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-white truncate">{user.name}</div>
              <div className="text-xs text-slate-400 truncate">{user.institute}</div>
            </div>
            <button
              onClick={onLogout}
              title="Sign Out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-6 lg:p-10">
        {activeTab === 'boards' && (
          <div className="max-w-6xl mx-auto space-y-8">
            {/* Header + Search */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-white">
                  Welcome back, {user.name.split(' ')[0]} 👋
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                  Launch a SmartBoard class, annotate PDFs, or record HD video lectures.
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search classes or subjects..."
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-900 border border-slate-800 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            {/* Quick Start Templates */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Instant Launch Templates
                </h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {TEMPLATES.map((tpl) => {
                  const themeCfg = BOARD_THEME_COLORS[tpl.theme];
                  return (
                    <button
                      key={tpl.name}
                      onClick={() => handleQuickTemplate(tpl.theme, tpl.grid, tpl.name)}
                      className="group text-left p-3 rounded-2xl bg-slate-900/70 border border-slate-800 hover:border-indigo-500/60 hover:bg-slate-900 transition cursor-pointer"
                    >
                      <div
                        className="h-20 rounded-xl mb-3 border border-white/10 relative overflow-hidden flex items-center justify-center"
                        style={{ backgroundColor: themeCfg.bg }}
                      >
                        {tpl.grid === 'grid' && (
                          <div
                            className="absolute inset-0 opacity-40"
                            style={{
                              backgroundImage:
                                'linear-gradient(to right, rgba(255,255,255,0.2) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.2) 1px, transparent 1px)',
                              backgroundSize: '14px 14px',
                            }}
                          />
                        )}
                        {tpl.grid === 'ruled' && (
                          <div
                            className="absolute inset-0 opacity-40"
                            style={{
                              backgroundImage:
                                'linear-gradient(to bottom, rgba(15,23,42,0.25) 1px, transparent 1px)',
                              backgroundSize: '100% 14px',
                            }}
                          />
                        )}
                        <span className="relative z-10 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/40 text-white backdrop-blur-sm">
                          {tpl.badge}
                        </span>
                      </div>
                      <div className="font-semibold text-sm text-white group-hover:text-indigo-300 transition truncate">
                        {tpl.name}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                        {tpl.desc}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Saved SmartBoards Grid */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-400" />
                  <span>Your Saved SmartBoard Classes</span>
                </h2>
              </div>

              {filteredBoards.length === 0 ? (
                <div className="p-12 rounded-2xl bg-slate-900/50 border border-dashed border-slate-800 text-center">
                  <p className="text-slate-400 text-sm">No boards found. Create a new SmartBoard to start teaching!</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredBoards.map((board) => {
                    const firstPage = board.pages[0];
                    const themeCfg = BOARD_THEME_COLORS[firstPage?.theme || 'dark-slate'];
                    return (
                      <div
                        key={board.id}
                        className="group rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-indigo-500/50 overflow-hidden transition flex flex-col"
                      >
                        {/* Board Preview Header */}
                        <div
                          onClick={() => onOpenBoard(board.id)}
                          className="h-36 p-4 relative cursor-pointer flex flex-col justify-between border-b border-slate-800"
                          style={{ backgroundColor: themeCfg.bg }}
                        >
                          <div className="flex items-center justify-between">
                            <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-black/45 text-white backdrop-blur-sm">
                              {board.subject}
                            </span>
                            <span className="px-2 py-1 rounded-lg text-[11px] font-medium bg-black/45 text-slate-200 flex items-center gap-1 backdrop-blur-sm">
                              <Layers className="w-3 h-3" />
                              {board.pages.length} {board.pages.length === 1 ? 'Slide' : 'Slides'}
                            </span>
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="text-xs px-2.5 py-1 rounded-full bg-indigo-600/90 text-white font-medium opacity-0 group-hover:opacity-100 transition flex items-center gap-1.5 shadow">
                              <ExternalLink className="w-3.5 h-3.5" />
                              Open SmartBoard
                            </span>
                          </div>
                        </div>

                        {/* Card Details */}
                        <div className="p-4 flex-1 flex flex-col justify-between">
                          <div>
                            <h3
                              onClick={() => onOpenBoard(board.id)}
                              className="font-semibold text-white group-hover:text-indigo-300 transition cursor-pointer line-clamp-1"
                            >
                              {board.title}
                            </h3>
                            <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-400">
                              <span className="flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5" />
                                {formatTimeAgo(board.updatedAt)}
                              </span>
                              <span>·</span>
                              <span>{themeCfg.label}</span>
                            </div>
                          </div>

                          <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between">
                            <button
                              onClick={() => onOpenBoard(board.id)}
                              className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 cursor-pointer"
                            >
                              Launch Class →
                            </button>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => onDuplicateBoard(board.id)}
                                title="Duplicate Board"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => onDeleteBoard(board.id)}
                                title="Delete Board"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'recordings' && (
          <div className="max-w-5xl mx-auto space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-white">Recorded Video Lectures</h1>
              <p className="text-sm text-slate-400 mt-1">
                Lectures recorded using EduBoard Pro's built-in Studio Recorder appear here for instant review & download.
              </p>
            </div>

            {recordings.length === 0 ? (
              <div className="p-14 rounded-2xl bg-slate-900/60 border border-dashed border-slate-800 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-rose-500/15 text-rose-400 mx-auto flex items-center justify-center">
                  <Video className="w-6 h-6" />
                </div>
                <h3 className="font-semibold text-white">No recorded lectures yet</h3>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  Open any SmartBoard class and click the red <strong>Record Lecture</strong> button in the top bar to capture your board, voice, and webcam PiP!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {recordings.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-white">{rec.boardTitle}</h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Duration: {formatDuration(rec.durationSec)} ·{' '}
                          {(rec.sizeBytes / (1024 * 1024)).toFixed(2)} MB ·{' '}
                          {rec.mode === 'board' ? 'Board + Audio Studio' : 'Full Screen Capture'}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 text-[11px] rounded-full bg-rose-500/20 text-rose-300 font-medium">
                        WEBM
                      </span>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
                      <button
                        onClick={() => setPreviewVideo(rec)}
                        className="flex-1 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Watch Preview
                      </button>
                      <a
                        href={rec.url}
                        download={`${rec.boardTitle.replace(/\s+/g, '_')}.webm`}
                        className="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download Video
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'plans' && (
          <div className="max-w-5xl mx-auto space-y-6">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-semibold mb-2">
                <Sparkles className="w-3.5 h-3.5" />
                SaaS Subscription Plans
              </div>
              <h1 className="text-2xl font-bold text-white">Flexible Plans for Educators & Institutes</h1>
              <p className="text-sm text-slate-400 mt-1">
                Replace expensive ৳1,50,000–৳2,00,000 smartboard hardware with an affordable cloud subscription.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                {
                  name: 'Starter' as const,
                  price: '৳0',
                  period: '/month',
                  desc: 'For individual tutors trying digital teaching.',
                  features: [
                    'Up to 5 SmartBoard classes',
                    'Pen, Highlighter, Shapes & Laser',
                    'Chalkboard & Whiteboard themes',
                    'PNG slide export',
                  ],
                },
                {
                  name: 'Pro Educator' as const,
                  price: '৳499',
                  period: '/month',
                  desc: 'Complete lecture studio for online & offline teachers.',
                  popular: true,
                  features: [
                    'Unlimited SmartBoard classes & slides',
                    'HD Lecture Recorder + Teacher Webcam PiP',
                    'PDF Slide Import & Multi-page PDF Export',
                    'Ruler, Protractor, Spotlight & Screen Shade',
                    'Zero watermark on recorded videos',
                  ],
                },
                {
                  name: 'Institute SaaS' as const,
                  price: '৳2,499',
                  period: '/month',
                  desc: 'For schools, colleges & coaching centers.',
                  features: [
                    'Up to 25 Teacher Accounts',
                    'Custom Coaching / School Branding',
                    'Real SmartBoard Kiosk Fullscreen Mode',
                    'Shared Lesson Library & Priority Support',
                    'Cloud Video & Note Backup Ready',
                  ],
                },
              ].map((tier) => {
                const isCurrent = user.plan === tier.name;
                return (
                  <div
                    key={tier.name}
                    className={`p-6 rounded-2xl border flex flex-col justify-between ${
                      tier.popular
                        ? 'bg-gradient-to-b from-indigo-950/80 to-slate-900 border-indigo-500/60 shadow-xl shadow-indigo-950/40'
                        : 'bg-slate-900/70 border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="text-lg font-bold text-white">{tier.name}</h3>
                        {tier.popular && (
                          <span className="px-2.5 py-0.5 text-[11px] font-semibold bg-indigo-500 text-white rounded-full">
                            Most Popular
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400">{tier.desc}</p>
                      <div className="my-5 flex items-baseline gap-1">
                        <span className="text-3xl font-extrabold text-white">{tier.price}</span>
                        <span className="text-xs text-slate-400">{tier.period}</span>
                      </div>
                      <ul className="space-y-2.5 text-xs text-slate-300">
                        {tier.features.map((f) => (
                          <li key={f} className="flex items-start gap-2">
                            <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      onClick={() => onUpgradePlan(tier.name)}
                      disabled={isCurrent}
                      className={`mt-6 w-full py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                        isCurrent
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 cursor-default'
                          : tier.popular
                          ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                          : 'bg-slate-800 hover:bg-slate-700 text-white'
                      }`}
                    >
                      {isCurrent ? 'Current Active Plan' : `Switch to ${tier.name}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* Create New SmartBoard Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-4">Create New SmartBoard Class</h3>
            <form onSubmit={handleCreateCustom} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Class / Topic Title
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Organic Chemistry - Lecture 04"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Subject</label>
                <input
                  type="text"
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  placeholder="Physics, Math, Biology, English..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Board Surface
                  </label>
                  <select
                    value={newTheme}
                    onChange={(e) => setNewTheme(e.target.value as BoardTheme)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="dark-slate">Studio Dark Board</option>
                    <option value="chalkboard">Green Chalkboard</option>
                    <option value="whiteboard">Classic Whiteboard</option>
                    <option value="cream-paper">Warm Paper</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Grid Pattern
                  </label>
                  <select
                    value={newGrid}
                    onChange={(e) => setNewGrid(e.target.value as GridPattern)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="none">Blank</option>
                    <option value="grid">Math Graph Grid</option>
                    <option value="ruled">Ruled Lines</option>
                    <option value="dots">Dot Grid</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold cursor-pointer"
                >
                  Launch SmartBoard
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Video Preview Modal */}
      {previewVideo && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-slate-900 border border-slate-700 overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <h3 className="font-semibold text-white">{previewVideo.boardTitle}</h3>
              <button
                onClick={() => setPreviewVideo(null)}
                className="text-slate-400 hover:text-white text-sm font-medium cursor-pointer"
              >
                Close ✕
              </button>
            </div>
            <div className="bg-black p-2">
              <video src={previewVideo.url} controls autoPlay className="w-full max-h-[70vh] rounded-lg" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
