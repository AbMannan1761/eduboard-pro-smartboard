import React, { useState } from 'react';
import {
  Sparkles,
  Video,
  PenTool,
  FileText,
  Monitor,
  CheckCircle2,
  ArrowRight,
  GraduationCap,
  ShieldCheck,
} from 'lucide-react';
import type { TeacherProfile } from '../types/board';
import { generateId } from '../utils/storage';

interface AuthScreenProps {
  onLogin: (user: TeacherProfile) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onLogin }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('teacher@eduboard.pro');
  const [password, setPassword] = useState('••••••••');
  const [institute, setInstitute] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const displayName =
      mode === 'register' && name.trim()
        ? name.trim()
        : email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

    const initials = displayName
      .split(' ')
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    onLogin({
      id: generateId('usr'),
      name: displayName || 'Prof. Rahman',
      email: email.trim() || 'teacher@eduboard.pro',
      institute: institute.trim() || 'Smart Classroom Academy',
      plan: 'Pro Educator',
      avatarInitials: initials || 'PR',
    });
  };

  const handleQuickDemo = () => {
    onLogin({
      id: 'demo_teacher_1',
      name: 'Prof. Tanvir Ahmed',
      email: 'tanvir@eduboard.pro',
      institute: 'Apex Science Coaching',
      plan: 'Pro Educator',
      avatarInitials: 'TA',
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col lg:flex-row">
      {/* Left Hero / SaaS Product Showcase */}
      <div className="relative flex-1 flex flex-col justify-between p-8 lg:p-14 overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950/60 to-slate-950 border-b lg:border-b-0 lg:border-r border-slate-800/80">
        {/* Decorative ambient glow */}
        <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl" />

        {/* Brand */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-indigo-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-500/25">
            <GraduationCap className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold tracking-tight text-white">EduBoard Pro</span>
              <span className="px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 rounded-full">
                SaaS Studio
              </span>
            </div>
            <p className="text-xs text-slate-400">Interactive SmartBoard & Lecture Recording Panel</p>
          </div>
        </div>

        {/* Value Prop */}
        <div className="relative z-10 my-10 lg:my-0 max-w-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs font-medium mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            <span>No ৳2,00,000 Hardware Required — Works on Any PC, Tablet or SmartBoard</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-[1.15]">
            Teach Like a Real{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-cyan-300 to-emerald-300">
              SmartBoard Studio
            </span>
          </h1>

          <p className="mt-4 text-base text-slate-300 leading-relaxed">
            A complete Interactive Flat Panel (IFP) teaching environment with smooth digital ink,
            PDF slide annotation, geometry instruments, spotlight tools, and 1-click HD screen +
            webcam lecture recording.
          </p>

          {/* Feature Grid */}
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-sm">
              <div className="flex items-center gap-2.5 text-indigo-400 font-semibold text-sm mb-1.5">
                <Video className="w-4 h-4" />
                <span>Built-in Lecture Recorder</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Record board + voice + draggable teacher webcam PiP directly to video with zero extra software.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-sm">
              <div className="flex items-center gap-2.5 text-cyan-400 font-semibold text-sm mb-1.5">
                <PenTool className="w-4 h-4" />
                <span>Pro SmartBoard Toolkit</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Smooth stylus/mouse pen, laser pointer, ruler, protractor, math axes, spotlight & curtain shade.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-sm">
              <div className="flex items-center gap-2.5 text-emerald-400 font-semibold text-sm mb-1.5">
                <FileText className="w-4 h-4" />
                <span>PDF Slides & Instant Notes</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Import PDF question papers or slides, annotate live, and export multi-page class notes as PDF.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800/80 backdrop-blur-sm">
              <div className="flex items-center gap-2.5 text-amber-400 font-semibold text-sm mb-1.5">
                <Monitor className="w-4 h-4" />
                <span>Real SmartBoard Ready</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Touch-friendly floating dock & fullscreen IFP mode — works seamlessly on physical smartboards too.
              </p>
            </div>
          </div>
        </div>

        {/* Footer trust line */}
        <div className="relative z-10 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Bangla & English Unicode Support
          </span>
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Graphics Tablet & Touch Ready
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-indigo-400" />
            Multi-Teacher SaaS Architecture
          </span>
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="w-full lg:w-[480px] xl:w-[520px] flex items-center justify-center p-8 lg:p-12 bg-slate-950">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-white">
              {mode === 'login' ? 'Teacher Portal Sign In' : 'Create Educator Account'}
            </h2>
            <p className="text-sm text-slate-400 mt-1.5">
              {mode === 'login'
                ? 'Access your digital classrooms, slides, and lecture studio.'
                : 'Start teaching with your own interactive SmartBoard in seconds.'}
            </p>
          </div>

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-900 border border-slate-800 mb-6">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`py-2 text-sm font-medium rounded-lg transition ${
                mode === 'login'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`py-2 text-sm font-medium rounded-lg transition ${
                mode === 'register'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign Up Free
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Prof. Tanvir Ahmed"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    School / Coaching / Institute Name
                  </label>
                  <input
                    type="text"
                    value={institute}
                    onChange={(e) => setInstitute(e.target.value)}
                    placeholder="e.g. Dhaka Science Academy"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Educator Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teacher@institute.edu"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition shadow-lg shadow-indigo-600/25 cursor-pointer"
            >
              <span>{mode === 'login' ? 'Enter Teacher Dashboard' : 'Create Account & Launch'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-800" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-3 bg-slate-950 text-slate-500">or try immediately</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleQuickDemo}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium text-sm flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>1-Click Demo Teacher Login</span>
          </button>

          <p className="mt-6 text-center text-xs text-slate-500">
            SaaS Edition v1.0 · Ready for Schools, Coaching Centers & Online Educators
          </p>
        </div>
      </div>
    </div>
  );
};
