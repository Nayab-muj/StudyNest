import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  GraduationCap,
  Layers,
  Moon,
  Sparkles,
  Sun,
  Target,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

const HERO_IMG = '/src/assets/images/hero_studynest_desk_1798277243982.jpg';
const STUDY_IMG = '/src/assets/images/feature_ai_study_1798277243951.jpg';
const LIBRARY_IMG = '/src/assets/images/feature_campus_library_1798277244795.jpg';

const FEATURES = [
  {
    num: '01',
    icon: BookOpen,
    title: 'Subject Workspaces',
    desc: 'Every course gets its own hub combining notes, assignments, attendance, syllabus topics, flashcards, and quiz history.',
  },
  {
    num: '02',
    icon: Calendar,
    title: 'Timetable & Attendance Math',
    desc: 'Weekly schedules with live current/next class detection and a configurable attendance target calculator showing classes needed or safe to miss.',
  },
  {
    num: '03',
    icon: CheckCircle2,
    title: 'Assignments & Kanban',
    desc: 'Track deadlines across Kanban, list, and calendar views with priority tiers, overdue alerts, progress bars, and subject tagging.',
  },
  {
    num: '04',
    icon: FileText,
    title: 'Structured Notes',
    desc: 'Write clean Markdown notes with checklists, code blocks, tags, pinning, favorites, search, and instant AI revision note generation.',
  },
  {
    num: '05',
    icon: Target,
    title: 'Exam Tracker & Smart Planner',
    desc: 'Track exam countdowns topic by topic and let the conflict-free planner schedule study blocks around your real timetable.',
  },
  {
    num: '06',
    icon: Clock,
    title: 'Focus Timer & Streaks',
    desc: 'Built-in Pomodoro (25/5), Deep Work (50/10), and custom timers that save completed sessions and plot weekly study hours.',
  },
];

const WORKFLOW = [
  { step: '01', title: 'Configure your semester', desc: 'Pick your course, semester, attendance target, and add subjects or load a starter layout.' },
  { step: '02', title: 'Log classes & deadlines', desc: 'Keep lectures, daily attendance, assignments, and exams updated in one calm dashboard.' },
  { step: '03', title: 'Plan & focus without overlaps', desc: 'Generate conflict-free study blocks and run distraction-free focus sessions tied to each subject.' },
  { step: '04', title: 'Revise with StudyNest AI', desc: 'Upload PDFs or lecture notes to get source-grounded summaries, step-by-step explanations, flashcards, and MCQs.' },
];

const FAQS = [
  {
    q: 'Does StudyNest enforce a fixed attendance percentage?',
    a: 'No. Every college has its own policy, so you configure your exact target (for example 75%, 80%, or 85%) during onboarding or in Settings. All warnings and predictions adapt immediately.',
  },
  {
    q: 'How does StudyNest AI handle uploaded PDFs and study notes?',
    a: 'Your files are sent securely through our server to Gemini and are never used to expose API keys in the browser. Answers explicitly separate document-grounded excerpts from general academic explanations.',
  },
  {
    q: 'Which degree programs does StudyNest support?',
    a: 'StudyNest works cleanly for BCA, BBA, BSc, BA, BCom, Engineering, MCA, MBA, and any custom curriculum with flexible subjects, credits, and semester tracking.',
  },
  {
    q: 'Is my academic data private?',
    a: 'Yes. Every record — subjects, attendance, notes, tasks, exams, and AI chat history — is stored inside your private account partition and strictly scoped to your authenticated user ID.',
  },
];

export function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroImgError, setHeroImgError] = useState(false);

  return (
    <div className="min-h-screen bg-[#F6F7FB] dark:bg-[#0B1020] text-[#0B1020] dark:text-slate-100">
      {/* 1. Navbar — strict 3-zone contract */}
      <header className="sticky top-0 z-40 bg-[#F6F7FB]/90 dark:bg-[#0B1020]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#0B1020] dark:text-white whitespace-nowrap shrink-0"
          >
            <span className="w-7 h-7 rounded-lg bg-[#7C5CFF] text-white flex items-center justify-center">
              <GraduationCap className="w-4 h-4" />
            </span>
            StudyNest
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#features" className="hover:text-[#0B1020] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">Features</a>
            <a href="#ai-learning" className="hover:text-[#0B1020] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">AI Tutor</a>
            <a href="#workflow" className="hover:text-[#0B1020] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">How It Works</a>
            <a href="#faq" className="hover:text-[#0B1020] dark:hover:text-white transition-colors whitespace-nowrap shrink-0">FAQ</a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={user?.emailVerified ? '/app' : '/auth'}
              className="px-4 py-2 rounded-lg bg-[#0B1020] dark:bg-[#7C5CFF] text-white text-sm font-medium hover:bg-[#151B35] dark:hover:bg-[#6A48F5] transition-colors whitespace-nowrap shrink-0"
            >
              {user?.emailVerified ? 'Open Dashboard' : 'Get Started'}
            </Link>
          </div>
        </div>
      </header>

      {/* 2. Hero section */}
      <section className="max-w-7xl mx-auto px-6 pt-16 pb-14 lg:pt-24 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-sm font-medium text-[#7C5CFF] mb-4">
              Smart College Companion
            </p>
            <h1 className="text-[clamp(2.25rem,4vw,3.75rem)] font-bold leading-[1.08] tracking-tight text-[#0B1020] dark:text-white mb-5">
              Your entire college life, organized in one place.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mb-8">
              Manage your classes, attendance, assignments, notes, exams and study sessions with the power of AI.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Link
                to={user?.emailVerified ? '/app' : '/auth'}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5] transition-colors whitespace-nowrap"
              >
                Get Started
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#features"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold text-[#0B1020] dark:text-slate-100 hover:bg-white dark:hover:bg-[#151B35] transition-colors whitespace-nowrap"
              >
                Explore Features
              </a>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Study Smarter. Stay Organized. Grow Better.</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex items-center gap-1.5 hover:text-[#7C5CFF] transition-colors"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                {theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[300px] lg:min-h-[420px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#151B35]">
              {!heroImgError ? (
                <img
                  src={HERO_IMG}
                  alt="StudyNest academic desk setup with laptop and notebook by a university window"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#0B1020] via-[#151B35] to-[#26215C] p-10">
                  <GraduationCap className="w-16 h-16 text-[#2DD4BF]/70" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1020]/75 via-[#0B1020]/10 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-4 text-white">
                <div>
                  <p className="text-xs text-slate-300">Unified Student Ecosystem</p>
                  <p className="text-lg font-bold tracking-tight">Classes · Attendance · Notes · AI Tutor</p>
                </div>
                <p className="text-xs font-mono tabular-nums text-[#2DD4BF]">
                  BCA · BBA · BSc · Engg · Custom
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Product Preview Strip */}
        <div className="mt-14 pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#0B1020] dark:text-white">11+</p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Integrated academic modules</p>
          </div>
          <div>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#0B1020] dark:text-white">5</p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">AI explanation styles</p>
          </div>
          <div>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#0B1020] dark:text-white">Custom %</p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Configurable attendance targets</p>
          </div>
          <div>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#0B1020] dark:text-white">PDF + Notes</p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Source-grounded study kits</p>
          </div>
        </div>
      </section>

      {/* 4. Main Features */}
      <section id="features" className="bg-white dark:bg-[#151B35]/40 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 py-20">
          <div className="max-w-2xl mb-12">
            <h2 className="text-3xl font-bold tracking-tight text-[#0B1020] dark:text-white mb-3">
              Built around how college semesters actually run
            </h2>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Replace scattered spreadsheets, note apps, and countdown timers with one connected workspace where every subject links together.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.num} className="pt-6 border-t border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-mono text-xs text-slate-400 tabular-nums">{f.num}.</span>
                    <Icon className="w-5 h-5 text-[#7C5CFF]" />
                  </div>
                  <h3 className="text-lg font-bold text-[#0B1020] dark:text-white mb-2">{f.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. AI-Powered Learning Features */}
      <section id="ai-learning" className="max-w-7xl mx-auto px-6 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6">
            <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#151B35]">
              <img
                src={STUDY_IMG}
                alt="Student taking structured notes beside digital syllabus on a tablet"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
          <div className="lg:col-span-6">
            <p className="text-sm font-medium text-[#7C5CFF] mb-2">StudyNest AI</p>
            <h2 className="text-3xl font-bold tracking-tight text-[#0B1020] dark:text-white mb-4">
              Understand hard topics faster, grounded in your own syllabus
            </h2>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
              Upload a PDF, paste lecture notes, or ask directly. StudyNest AI distinguishes answers taken directly from your source material versus broader academic context.
            </p>
            <ul className="space-y-3 text-sm text-slate-700 dark:text-slate-200 mb-8">
              <li className="flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5" />
                <span>Five explanation modes: Beginner friendly, Simple English, Detailed, Exam-ready, and Step-by-step.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Layers className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5" />
                <span>One-click generation of structured summaries, flashcard decks, revision notes, and MCQ quizzes with explanations.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <FileText className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5" />
                <span>Persistent conversation history organized by subject with rename, copy, regenerate, and clear controls.</span>
              </li>
            </ul>
            <Link
              to={user?.emailVerified ? '/app/ai' : '/auth'}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#7C5CFF] hover:underline"
            >
              Try StudyNest AI
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 6 & 7. How It Works & Productivity Workflow */}
      <section id="workflow" className="bg-white dark:bg-[#151B35]/40 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-6 py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <h2 className="text-3xl font-bold tracking-tight text-[#0B1020] dark:text-white mb-4">
                A calm weekly rhythm from lecture hall to exam week
              </h2>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
                No cluttered dashboards or gamified noise—just clear daily priorities, honest attendance feedback, and focused study blocks.
              </p>
              <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                <img
                  src={LIBRARY_IMG}
                  alt="Modern university library reading room with students studying in calm morning light"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-7 divide-y divide-slate-200 dark:divide-slate-800">
              {WORKFLOW.map((item) => (
                <div key={item.step} className="py-6 first:pt-0 grid grid-cols-12 gap-4 items-baseline">
                  <span className="col-span-2 font-mono text-sm font-semibold text-[#7C5CFF] tabular-nums">
                    {item.step}.
                  </span>
                  <div className="col-span-10">
                    <h3 className="text-lg font-bold text-[#0B1020] dark:text-white mb-1">{item.title}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 8. Why StudyNest + 9. FAQ */}
      <section id="faq" className="max-w-4xl mx-auto px-6 py-20">
        <h2 className="text-3xl font-bold tracking-tight text-[#0B1020] dark:text-white mb-3 text-center">
          Frequently asked questions
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 text-center mb-10">
          Clear answers about privacy, AI explanations, and how StudyNest adapts to your college.
        </p>
        <div className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={idx}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full py-5 flex items-center justify-between gap-4 text-left"
                >
                  <span className="font-semibold text-[#0B1020] dark:text-white">{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                {isOpen && (
                  <p className="pb-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 10. CTA section */}
      <section className="max-w-7xl mx-auto px-6 pb-20">
        <div className="rounded-xl bg-[#0B1020] dark:bg-[#151B35] border border-slate-800 px-8 py-14 text-center">
          <h2 className="text-3xl font-bold tracking-tight text-white mb-3">
            Ready to organize your semester?
          </h2>
          <p className="text-slate-300 max-w-lg mx-auto mb-7 text-sm sm:text-base">
            Set up your subjects, attendance target, and AI study workspace in under two minutes.
          </p>
          <Link
            to={user?.emailVerified ? '/app' : '/auth'}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5] transition-colors"
          >
            Get Started Free
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* 11. Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1020]">
        <div className="max-w-7xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-2 font-semibold text-[#0B1020] dark:text-white">
            <GraduationCap className="w-4 h-4 text-[#7C5CFF]" />
            StudyNest
            <span className="font-normal text-slate-400">· Study Smarter. Stay Organized. Grow Better.</span>
          </div>
          <div className="flex items-center gap-6 text-xs">
            <a href="#features" className="hover:text-[#0B1020] dark:hover:text-white">Features</a>
            <a href="#ai-learning" className="hover:text-[#0B1020] dark:hover:text-white">AI Tutor</a>
            <a href="#faq" className="hover:text-[#0B1020] dark:hover:text-white">FAQ</a>
            <Link to="/auth" className="hover:text-[#0B1020] dark:hover:text-white">Sign in</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
