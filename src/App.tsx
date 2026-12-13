import { useEffect, useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { Dashboard } from './components/Dashboard';
import { PhoneCamSender } from './components/PhoneCamSender';
import { WritingPadSender } from './components/WritingPadSender';
import { SmartBoardPanel } from './components/SmartBoard/SmartBoardPanel';
import type { BoardProject, RecordingItem, TeacherProfile } from './types/board';
import { generateId, getSavedUser, loadBoards, saveBoards, saveUser } from './utils/storage';

export function App() {
  // Dedicated Mobile Phone Cam Companion Mode (?phonecam=eduboard-xxxx)
  const params = new URLSearchParams(window.location.search);
  const phoneCamTarget = params.get('phonecam');
  if (phoneCamTarget) {
    return <PhoneCamSender targetPeerId={phoneCamTarget} />;
  }

  // Dedicated Wireless Tablet / Mobile Writing Pad Mode (?writingpad=eduboard-pad-xxxx)
  const writingPadTarget = params.get('writingpad');
  if (writingPadTarget) {
    return <WritingPadSender targetPeerId={writingPadTarget} />;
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
      <SmartBoardPanel
        board={activeBoard}
        onUpdateBoard={handleUpdateBoard}
        onSaveRecording={handleSaveRecording}
        onBack={() => setActiveBoardId(null)}
      />
    );
  }

  return (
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
  );
}

export default App;
