import { Suspense, lazy, useEffect, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import type { BoardProject, RecordingItem, TeacherProfile } from './types/board';
import { generateId, getSavedUser, loadBoards, saveBoards, saveUser } from './utils/storage';

// Code-split heavy modules so Tablet Writing Pad, Phone Cam, Dashboard, and SmartBoard load super fast!
const Dashboard = lazy(() =>
  import('./components/Dashboard').then((m) => ({ default: m.Dashboard }))
);
const SmartBoardPanel = lazy(() =>
  import('./components/SmartBoard/SmartBoardPanel').then((m) => ({ default: m.SmartBoardPanel }))
);
const PhoneCamSender = lazy(() =>
  import('./components/PhoneCamSender').then((m) => ({ default: m.PhoneCamSender }))
);
const WritingPadSender = lazy(() =>
  import('./components/WritingPadSender').then((m) => ({ default: m.WritingPadSender }))
);

const LoadingFallback = () => (
  <div className="min-h-screen bg-slate-950 text-slate-300 flex flex-col items-center justify-center gap-3">
    <div className="w-9 h-9 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
    <span className="text-xs font-medium text-slate-400">Loading EduBoard Pro...</span>
  </div>
);

export function App() {
  const params = new URLSearchParams(window.location.search);

  // Dedicated Mobile Phone Cam Companion Mode (?phonecam=...)
  const phoneCamTarget = params.get('phonecam');
  if (phoneCamTarget) {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <PhoneCamSender targetPeerId={phoneCamTarget} />
      </Suspense>
    );
  }

  // Dedicated Cloud Tablet / Mobile Writing Pad Mode (?writingpad=...)
  const writingPadTarget = params.get('writingpad');
  if (writingPadTarget) {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <WritingPadSender targetPeerId={writingPadTarget} />
      </Suspense>
    );
  }

  const [user, setUser] = useState<TeacherProfile | null>(() => getSavedUser());
  const [boards, setBoards] = useState<BoardProject[]>(() => loadBoards());
  const [recordings, setRecordings] = useState<RecordingItem[]>([]);
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);

  useEffect(() => {
    saveBoards(boards);
  }, [boards]);

  const handleLogin = (profile: TeacherProfile) => {
    setUser(profile);
    saveUser(profile);
  };

  const handleLogout = () => {
    setActiveBoardId(null);
    setUser(null);
    saveUser(null);
  };

  const handleCreateBoard = (board: BoardProject) => {
    setBoards((prev) => [board, ...prev]);
  };

  const handleUpdateBoard = (updated: BoardProject) => {
    setBoards((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  };

  const handleDuplicateBoard = (boardId: string) => {
    const src = boards.find((b) => b.id === boardId);
    if (!src) return;
    const now = Date.now();
    const copy: BoardProject = {
      ...JSON.parse(JSON.stringify(src)),
      id: generateId('board'),
      title: `${src.title} (Copy)`,
      createdAt: now,
      updatedAt: now,
    };
    setBoards((prev) => [copy, ...prev]);
  };

  const handleDeleteBoard = (boardId: string) => {
    setBoards((prev) => prev.filter((b) => b.id !== boardId));
    if (activeBoardId === boardId) setActiveBoardId(null);
  };

  const handleUpgradePlan = (plan: TeacherProfile['plan']) => {
    if (!user) return;
    const next = { ...user, plan };
    setUser(next);
    saveUser(next);
  };

  const handleSaveRecording = (rec: RecordingItem) => {
    setRecordings((prev) => [rec, ...prev]);
  };

  if (!user) {
    return <AuthScreen onLogin={handleLogin} />;
  }

  const activeBoard = activeBoardId ? boards.find((b) => b.id === activeBoardId) : null;

  if (activeBoard) {
    return (
      <Suspense fallback={<LoadingFallback />}>
        <SmartBoardPanel
          board={activeBoard}
          onUpdateBoard={handleUpdateBoard}
          onSaveRecording={handleSaveRecording}
          onBack={() => setActiveBoardId(null)}
        />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<LoadingFallback />}>
      <Dashboard
        user={user}
        boards={boards}
        recordings={recordings}
        onOpenBoard={setActiveBoardId}
        onCreateBoard={handleCreateBoard}
        onDuplicateBoard={handleDuplicateBoard}
        onDeleteBoard={handleDeleteBoard}
        onUpgradePlan={handleUpgradePlan}
        onLogout={handleLogout}
      />
    </Suspense>
  );
}

export default App;
