import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { format, subDays } from 'date-fns';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CalendarCheck,
  CheckSquare,
  Eye,
  EyeOff,
  FileText,
  Flame,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStudyData } from '../context/StudyDataContext';
import { useToast } from '../context/ToastContext';
import { Modal } from '../components/Modal';
import { DEFAULT_WIDGET_ORDER, WIDGET_LABELS } from '../lib/types';
import {
  calculateAttendance,
  computeStreak,
  daysUntil,
  formatReadableDate,
  formatTime12h,
  getExamPrepPercentage,
  priorityTextClass,
  timeToMinutes,
  todayISO,
} from '../lib/utils';

export function DashboardPage() {
  const { profile, saveProfile } = useAuth();
  const { subjects, timetable, tasks, notes, exams, focusSessions, loading, seedStarterSemester } =
    useStudyData();
  const { showToast } = useToast();

  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const widgetOrder =
    profile?.widgetOrder && profile.widgetOrder.length > 0 ? profile.widgetOrder : DEFAULT_WIDGET_ORDER;
  const hiddenWidgets = new Set(profile?.hiddenWidgets || []);
  const target = profile?.attendanceTarget || 75;
  const dailyGoal = profile?.dailyStudyGoalMins || 120;

  const today = new Date();
  const todayStr = todayISO();
  const dow = today.getDay();
  const nowMinutes = today.getHours() * 60 + today.getMinutes();

  const todayClasses = useMemo(
    () =>
      timetable
        .filter((s) => s.dayOfWeek === dow)
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)),
    [timetable, dow],
  );

  const pendingTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.status !== 'completed')
        .sort((a, b) => (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99')),
    [tasks],
  );

  const upcomingExams = useMemo(
    () =>
      exams
        .filter((e) => daysUntil(e.date) >= 0)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [exams],
  );

  const overallAttendance = useMemo(() => {
    const tot = subjects.reduce((s, sub) => s + sub.totalClasses, 0);
    const att = subjects.reduce((s, sub) => s + sub.attendedClasses, 0);
    return calculateAttendance(att, tot, target);
  }, [subjects, target]);

  const todayFocusMins = useMemo(
    () => focusSessions.filter((f) => f.date === todayStr).reduce((s, f) => s + f.durationMins, 0),
    [focusSessions, todayStr],
  );

  const streak = useMemo(() => computeStreak(focusSessions.map((f) => f.date)), [focusSessions]);

  const weeklyChartData = useMemo(() => {
    const map = new Map<string, number>();
    focusSessions.forEach((f) => {
      map.set(f.date, (map.get(f.date) || 0) + f.durationMins);
    });
    return Array.from({ length: 7 }, (_, i) => {
      const d = subDays(today, 6 - i);
      const iso = format(d, 'yyyy-MM-dd');
      const mins = map.get(iso) || 0;
      return {
        day: format(d, 'EEE'),
        hours: Math.round((mins / 60) * 10) / 10,
        mins,
      };
    });
  }, [focusSessions]);

  const weeklyTotalHours = useMemo(
    () => Math.round(weeklyChartData.reduce((s, d) => s + d.hours, 0) * 10) / 10,
    [weeklyChartData],
  );

  const subjectNameById = useMemo(() => new Map(subjects.map((s) => [s.id, s.name])), [subjects]);

  const recentActivity = useMemo(() => {
    const items: Array<{ id: string; title: string; meta: string; to: string }> = [];
    notes.slice(0, 3).forEach((n) =>
      items.push({ id: `n-${n.id}`, title: n.title, meta: 'Note updated', to: '/app/notes' }),
    );
    focusSessions.slice(0, 3).forEach((f) =>
      items.push({
        id: `f-${f.id}`,
        title: `${f.durationMins} min focus · ${f.subjectName}`,
        meta: formatReadableDate(f.date),
        to: '/app/focus',
      }),
    );
    tasks.slice(0, 3).forEach((t) =>
      items.push({
        id: `t-${t.id}`,
        title: t.title,
        meta: t.status === 'completed' ? 'Completed task' : 'Assignment',
        to: '/app/tasks',
      }),
    );
    return items.slice(0, 6);
  }, [notes, focusSessions, tasks]);

  const toggleWidget = async (id: string) => {
    const next = hiddenWidgets.has(id)
      ? Array.from(hiddenWidgets).filter((x) => x !== id)
      : [...Array.from(hiddenWidgets), id];
    await saveProfile({ hiddenWidgets: next });
  };

  const moveWidget = async (id: string, dir: -1 | 1) => {
    const arr = [...widgetOrder];
    const idx = arr.indexOf(id);
    const swap = idx + dir;
    if (idx < 0 || swap < 0 || swap >= arr.length) return;
    [arr[idx], arr[swap]] = [arr[swap], arr[idx]];
    await saveProfile({ widgetOrder: arr });
  };

  const handleLoadStarter = async () => {
    setSeeding(true);
    try {
      await seedStarterSemester();
      showToast('Starter semester loaded.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load starter data.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const goalPct = Math.min(100, Math.round((todayFocusMins / Math.max(1, dailyGoal)) * 100));

  const renderWidget = (id: string) => {
    switch (id) {
      case 'today_classes':
        return (
          <section
            key={id}
            className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#0B1020] dark:text-white">Today's Timetable</h2>
              <Link to="/app/timetable" className="text-xs font-medium text-[#7C5CFF] hover:underline">
                Full schedule
              </Link>
            </div>
            {todayClasses.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                No classes scheduled today. Enjoy your free day or review pending topics.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {todayClasses.map((slot) => {
                  const start = timeToMinutes(slot.startTime);
                  const end = timeToMinutes(slot.endTime);
                  const status =
                    nowMinutes >= start && nowMinutes < end
                      ? 'Current'
                      : nowMinutes < start
                        ? 'Upcoming'
                        : 'Completed';
                  return (
                    <div key={slot.id} className="py-3 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-2.5 h-8 rounded-full shrink-0"
                          style={{ backgroundColor: slot.color || '#7C5CFF' }}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0B1020] dark:text-white truncate">
                            {slot.subjectName}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {formatTime12h(slot.startTime)} – {formatTime12h(slot.endTime)}
                            {slot.room ? ` · ${slot.room}` : ''}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`text-xs font-medium whitespace-nowrap ${
                          status === 'Current'
                            ? 'text-[#2DD4BF]'
                            : status === 'Upcoming'
                              ? 'text-[#7C5CFF]'
                              : 'text-slate-400'
                        }`}
                      >
                        {status}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );

      case 'attendance_overview':
        return (
          <section
            key={id}
            className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#0B1020] dark:text-white">Attendance Overview</h2>
              <Link to="/app/attendance" className="text-xs font-medium text-[#7C5CFF] hover:underline">
                Calculator
              </Link>
            </div>
            {subjects.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                Add subjects to start tracking subject-wise attendance against your {target}% goal.
              </p>
            ) : (
              <div className="space-y-3.5">
                {subjects.slice(0, 5).map((sub) => {
                  const st = calculateAttendance(sub.attendedClasses, sub.totalClasses, target);
                  const barColor =
                    st.state === 'critical'
                      ? '#FF6B6B'
                      : st.state === 'attention'
                        ? '#F5B942'
                        : '#2DD4BF';
                  return (
                    <div key={sub.id}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-medium text-[#0B1020] dark:text-slate-100 truncate pr-3">
                          {sub.name}
                        </span>
                        <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                          {st.percentage}% · {st.stateLabel}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${Math.min(100, st.percentage)}%`, backgroundColor: barColor }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );

      case 'pending_assignments':
        return (
          <section
            key={id}
            className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#0B1020] dark:text-white">Pending Assignments</h2>
              <Link to="/app/tasks" className="text-xs font-medium text-[#7C5CFF] hover:underline">
                View all
              </Link>
            </div>
            {pendingTasks.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                All caught up! No pending assignments right now.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {pendingTasks.slice(0, 5).map((task) => {
                  const d = task.dueDate ? daysUntil(task.dueDate) : null;
                  return (
                    <div key={task.id} className="py-2.5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0B1020] dark:text-white truncate">
                          {task.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {subjectNameById.get(task.subjectId) || 'General'}
                          {task.dueDate ? ` · Due ${formatReadableDate(task.dueDate)}` : ''}
                        </p>
                      </div>
                      <span
                        className={`text-xs shrink-0 font-mono tabular-nums ${
                          d !== null && d < 0 ? 'text-[#FF6B6B] font-semibold' : priorityTextClass(task.priority)
                        }`}
                      >
                        {d !== null && d < 0 ? 'Overdue' : task.priority}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );

      case 'upcoming_exams':
        return (
          <section
            key={id}
            className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#0B1020] dark:text-white">Upcoming Exams</h2>
              <Link to="/app/exams" className="text-xs font-medium text-[#7C5CFF] hover:underline">
                Exam tracker
              </Link>
            </div>
            {upcomingExams.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                No upcoming exams added yet.
              </p>
            ) : (
              <div className="space-y-3">
                {upcomingExams.slice(0, 4).map((exam) => {
                  const days = daysUntil(exam.date);
                  const prep = getExamPrepPercentage(exam);
                  return (
                    <div
                      key={exam.id}
                      className="py-2.5 border-b last:border-b-0 border-slate-100 dark:border-slate-800/80"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0B1020] dark:text-white truncate">
                            {exam.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {formatReadableDate(exam.date)} · {exam.examType}
                          </p>
                        </div>
                        <span className="text-xs font-mono tabular-nums font-semibold text-[#F5B942] shrink-0">
                          {days === 0 ? 'Today' : `${days}d left`}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#7C5CFF]"
                            style={{ width: `${prep}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-mono tabular-nums text-slate-500">{prep}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );

      case 'weekly_study':
        return (
          <section
            key={id}
            className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-[#0B1020] dark:text-white">Weekly Study Hours</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {weeklyTotalHours} hrs logged over 7 days
                </p>
              </div>
              <Link to="/app/focus" className="text-xs font-medium text-[#7C5CFF] hover:underline">
                Start session
              </Link>
            </div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyChartData} margin={{ top: 6, right: 4, left: -24, bottom: 0 }}>
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(124, 92, 255, 0.08)' }}
                    contentStyle={{
                      backgroundColor: '#0B1020',
                      border: '1px solid #334155',
                      borderRadius: 8,
                      color: '#fff',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="hours" fill="#7C5CFF" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        );

      case 'daily_goals':
        return (
          <section
            key={id}
            className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-[#0B1020] dark:text-white">Daily Focus &amp; Goals</h2>
              <span className="text-xs font-mono tabular-nums text-[#2DD4BF] font-semibold">
                {goalPct}%
              </span>
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums text-[#0B1020] dark:text-white mb-1">
              {todayFocusMins} / {dailyGoal} min
            </p>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-4">
              <div className="h-full rounded-full bg-[#2DD4BF] transition-all" style={{ width: `${goalPct}%` }} />
            </div>
            {profile?.goals ? (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Semester goal: {profile.goals}
              </p>
            ) : (
              <Link to="/app/settings" className="text-xs text-[#7C5CFF] hover:underline">
                Set a semester goal in Settings
              </Link>
            )}
          </section>
        );

      case 'priorities':
        return (
          <section
            key={id}
            className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5"
          >
            <h2 className="text-base font-bold text-[#0B1020] dark:text-white mb-4">Today's Priorities</h2>
            <ul className="space-y-2.5 text-sm">
              {pendingTasks.filter((t) => t.priority === 'urgent' || t.priority === 'high').slice(0, 3).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2">
                  <span className="text-slate-700 dark:text-slate-200 truncate">{t.title}</span>
                  <span className={`text-xs shrink-0 ${priorityTextClass(t.priority)}`}>{t.priority}</span>
                </li>
              ))}
              {overallAttendance.state !== 'healthy' && (
                <li className="text-xs text-[#F5B942]">
                  Attendance is {overallAttendance.percentage}% (target {target}%) — prioritize attending upcoming lectures.
                </li>
              )}
              {pendingTasks.filter((t) => t.priority === 'urgent' || t.priority === 'high').length === 0 &&
                overallAttendance.state === 'healthy' && (
                  <li className="text-sm text-slate-500 dark:text-slate-400">
                    No urgent blockers today. A great window for proactive revision.
                  </li>
                )}
            </ul>
          </section>
        );

      case 'recent_activity':
        return (
          <section
            key={id}
            className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5"
          >
            <h2 className="text-base font-bold text-[#0B1020] dark:text-white mb-4">Recent Activity</h2>
            {recentActivity.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">Activity appears here as you study.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {recentActivity.map((item) => (
                  <Link
                    key={item.id}
                    to={item.to}
                    className="py-2.5 flex items-center justify-between gap-3 hover:text-[#7C5CFF] transition-colors"
                  >
                    <span className="text-sm truncate">{item.title}</span>
                    <span className="text-[11px] text-slate-400 shrink-0">{item.meta}</span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        );

      default:
        return null;
    }
  };

  if (loading && subjects.length === 0) {
    return (
      <div className="space-y-6">
        <div className="h-20 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-52 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Greeting & Quick Actions */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {format(today, 'EEEE, MMMM d, yyyy')}
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1020] dark:text-white mt-0.5">
            Welcome back, {(profile?.displayName || 'Student').split(' ')[0]}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCustomizeOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Customize
          </button>
          <Link
            to="/app/tasks"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Plus className="w-3.5 h-3.5 text-[#7C5CFF]" />
            Assignment
          </Link>
          <Link
            to="/app/notes"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <FileText className="w-3.5 h-3.5 text-[#2DD4BF]" />
            Note
          </Link>
        </div>
      </div>

      {/* Empty semester helper */}
      {subjects.length === 0 && (
        <div className="rounded-xl bg-[#0B1020] dark:bg-[#151B35] border border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-white">
          <div>
            <h3 className="text-base font-bold">Start organizing your semester</h3>
            <p className="text-sm text-slate-300 mt-1">
              Add your first subject manually, or load a sample semester to explore every module immediately.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={handleLoadStarter}
              disabled={seeding}
              className="px-4 py-2 rounded-lg bg-[#7C5CFF] text-xs font-semibold hover:bg-[#6A48F5] disabled:opacity-60"
            >
              {seeding ? 'Loading...' : 'Load sample semester'}
            </button>
            <Link
              to="/app/subjects"
              className="px-4 py-2 rounded-lg border border-slate-600 text-xs font-semibold hover:bg-white/10"
            >
              Add subject
            </Link>
          </div>
        </div>
      )}

      {/* KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Attendance</span>
            <CalendarCheck className="w-4 h-4 text-[#2DD4BF]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0B1020] dark:text-white">
            {subjects.length === 0 ? '—' : `${overallAttendance.percentage}%`}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Target {target}% · {overallAttendance.stateLabel}
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Pending Tasks</span>
            <CheckSquare className="w-4 h-4 text-[#7C5CFF]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0B1020] dark:text-white">
            {pendingTasks.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {pendingTasks.filter((t) => t.dueDate && daysUntil(t.dueDate) < 0).length} overdue
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Upcoming Exams</span>
            <Target className="w-4 h-4 text-[#F5B942]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0B1020] dark:text-white">
            {upcomingExams.length}
          </p>
          <p className="text-xs text-slate-500 mt-1 truncate">
            {upcomingExams[0] ? `Next in ${daysUntil(upcomingExams[0].date)}d` : 'None scheduled'}
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
            <span>Study Streak</span>
            <Flame className="w-4 h-4 text-[#FF6B6B]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#0B1020] dark:text-white">
            {streak} {streak === 1 ? 'day' : 'days'}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {todayFocusMins} min today
          </p>
        </div>
      </div>

      {/* Quick Action Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { to: '/app/subjects', label: 'Add subject', icon: BookOpen },
          { to: '/app/attendance', label: 'Mark attendance', icon: CalendarCheck },
          { to: '/app/focus', label: 'Start focus session', icon: Timer },
          { to: '/app/ai', label: 'Ask AI tutor', icon: Sparkles },
        ].map((q) => {
          const Icon = q.icon;
          return (
            <Link
              key={q.label}
              to={q.to}
              className="flex items-center justify-between px-4 py-3 rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 text-xs font-semibold text-[#0B1020] dark:text-white hover:border-[#7C5CFF]/50 transition-colors"
            >
              <span className="flex items-center gap-2 truncate">
                <Icon className="w-4 h-4 text-[#7C5CFF] shrink-0" />
                {q.label}
              </span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </Link>
          );
        })}
      </div>

      {/* Customizable Widgets Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {widgetOrder.filter((id) => !hiddenWidgets.has(id)).map(renderWidget)}
      </div>

      {/* Customize Widgets Modal */}
      <Modal
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        title="Customize Dashboard"
        subtitle="Show, hide, or reorder widgets. Saved automatically to your account."
      >
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {widgetOrder.map((id, idx) => {
            const hidden = hiddenWidgets.has(id);
            return (
              <div key={id} className="py-3 flex items-center justify-between gap-3">
                <span className={`text-sm font-medium ${hidden ? 'text-slate-400 line-through' : 'text-[#0B1020] dark:text-white'}`}>
                  {WIDGET_LABELS[id] || id}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveWidget(id, -1)}
                    className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                    aria-label="Move widget up"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === widgetOrder.length - 1}
                    onClick={() => moveWidget(id, 1)}
                    className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30"
                    aria-label="Move widget down"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWidget(id)}
                    className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                    aria-label={hidden ? 'Show widget' : 'Hide widget'}
                  >
                    {hidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4 text-[#2DD4BF]" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </Modal>
    </div>
  );
}
