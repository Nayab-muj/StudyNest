import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  CalendarCheck,
  CheckSquare,
  Clock,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Target,
  Timer,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const NAV_ITEMS = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/subjects', label: 'Subjects', icon: BookOpen },
  { to: '/app/timetable', label: 'Timetable', icon: Calendar },
  { to: '/app/attendance', label: 'Attendance', icon: CalendarCheck },
  { to: '/app/tasks', label: 'Assignments', icon: CheckSquare },
  { to: '/app/notes', label: 'Notes', icon: FileText },
  { to: '/app/exams', label: 'Exams', icon: Target },
  { to: '/app/planner', label: 'Study Planner', icon: Clock },
  { to: '/app/focus', label: 'Focus Mode', icon: Timer },
  { to: '/app/ai', label: 'StudyNest AI', icon: Sparkles },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

const MOBILE_NAV = [
  { to: '/app', label: 'Home', icon: LayoutDashboard, end: true },
  { to: '/app/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/app/ai', label: 'AI Tutor', icon: Sparkles },
  { to: '/app/focus', label: 'Focus', icon: Timer },
  { to: '/app/notes', label: 'Notes', icon: FileText },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { profile, user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const currentItem =
    NAV_ITEMS.find((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to))) ||
    NAV_ITEMS[0];

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const SidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800/80 shrink-0">
        <Link to="/app" className="flex items-center gap-2.5 font-bold text-lg tracking-tight text-[#0B1020] dark:text-white">
          <span className="w-7 h-7 rounded-lg bg-[#7C5CFF] text-white flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4" />
          </span>
          StudyNest
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#7C5CFF]/12 text-[#7C5CFF] dark:bg-[#7C5CFF]/20 dark:text-[#B5A1FF]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-[#0B1020] dark:hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 space-y-2 shrink-0">
        <div className="px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020]">
          <p className="text-xs font-semibold text-[#0B1020] dark:text-white truncate">
            {profile?.displayName || user?.displayName || 'Student'}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {profile?.course || 'Student'} · {profile?.semester || 'Semester 1'}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-[#FF6B6B]/10 hover:text-[#FF6B6B] transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F6F7FB] dark:bg-[#0B1020] text-[#0B1020] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-60 shrink-0 bg-white dark:bg-[#151B35] border-r border-slate-200 dark:border-slate-800 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#0B1020]/60" onClick={() => setDrawerOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-white dark:bg-[#151B35] h-full border-r border-slate-200 dark:border-slate-800 z-10">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white/90 dark:bg-[#151B35]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-slate-400 hidden sm:block truncate">
                StudyNest / {currentItem.label}
              </p>
              <h1 className="text-base sm:text-lg font-bold text-[#0B1020] dark:text-white truncate">
                {currentItem.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/app/focus"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <Timer className="w-3.5 h-3.5 text-[#2DD4BF]" />
              Focus
            </Link>
            <Link
              to="/app/ai"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7C5CFF] text-white text-xs font-semibold hover:bg-[#6A48F5] transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Ask AI Tutor
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-[#151B35]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5">
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-1 text-[10px] font-medium ${
                  isActive ? 'text-[#7C5CFF]' : 'text-slate-500 dark:text-slate-400'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
