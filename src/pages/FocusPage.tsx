import { useEffect, useMemo, useRef, useState } from 'react';
import { format, subDays } from 'date-fns';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Check, Pause, Play, RotateCcw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStudyData } from '../context/StudyDataContext';
import { useToast } from '../context/ToastContext';
import type { FocusMode } from '../lib/types';
import { formatReadableDate, todayISO } from '../lib/utils';

type TimerPreset = { id: string; label: string; mins: number; mode: FocusMode; isBreak: boolean };

const PRESETS: TimerPreset[] = [
  { id: '25', label: '25 min Focus', mins: 25, mode: 'pomodoro_25', isBreak: false },
  { id: '5', label: '5 min Break', mins: 5, mode: 'pomodoro_25', isBreak: true },
  { id: '50', label: '50 min Deep', mins: 50, mode: 'deep_50', isBreak: false },
  { id: '10', label: '10 min Break', mins: 10, mode: 'deep_50', isBreak: true },
];

export function FocusPage() {
  const { profile } = useAuth();
  const { subjects, focusSessions, logFocusSession } = useStudyData();
  const { showToast } = useToast();

  const [preset, setPreset] = useState<TimerPreset>(PRESETS[0]);
  const [customMins, setCustomMins] = useState(35);
  const [isCustom, setIsCustom] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [sessionNote, setSessionNote] = useState('');
  const endRef = useRef<number | null>(null);
  const didInitSubject = useRef(subjects.length > 0);
  const completedRef = useRef(false);

  useEffect(() => {
    if (!didInitSubject.current && subjects.length > 0) {
      setSubjectId(subjects[0].id);
      didInitSubject.current = true;
    }
  }, [subjects]);

  const totalSeconds = (isCustom ? Math.max(1, customMins) : preset.mins) * 60;
  const dailyGoal = profile?.dailyStudyGoalMins || 120;
  const todayMins = useMemo(
    () => focusSessions.filter((s) => s.date === todayISO()).reduce((sum, s) => sum + s.durationMins, 0),
    [focusSessions],
  );

  const weeklyData = useMemo(() => {
    const map = new Map<string, number>();
    focusSessions.forEach((s) => map.set(s.date, (map.get(s.date) || 0) + s.durationMins));
    return Array.from({ length: 7 }, (_, i) => {
      const d = subDays(new Date(), 6 - i);
      const iso = format(d, 'yyyy-MM-dd');
      return { day: format(d, 'EEE'), mins: map.get(iso) || 0 };
    });
  }, [focusSessions]);

  useEffect(() => {
    if (!running) {
      if (endRef.current) window.clearInterval(endRef.current);
      return;
    }
    completedRef.current = false;
    endRef.current = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => {
      if (endRef.current) window.clearInterval(endRef.current);
    };
  }, [running]);

  useEffect(() => {
    if (!running || secondsLeft !== 0 || completedRef.current) return;
    completedRef.current = true;
    setRunning(false);
    if (!preset.isBreak || isCustom) {
      const mins = isCustom ? customMins : preset.mins;
      const sub = subjects.find((s) => s.id === subjectId);
      logFocusSession({
        subjectId: sub?.id || '',
        subjectName: sub?.name || 'General',
        mode: isCustom ? 'custom' : preset.mode,
        durationMins: mins,
        note: sessionNote,
      })
        .then(() => showToast(`Logged ${mins} min focus session!`, 'success'))
        .catch(() => {});
    } else {
      showToast('Break complete — ready to focus again!', 'info');
    }
  }, [running, secondsLeft, preset, isCustom, customMins, subjectId, subjects, sessionNote, logFocusSession, showToast]);

  const applyPreset = (p: TimerPreset) => {
    setRunning(false);
    setIsCustom(false);
    setPreset(p);
    setSecondsLeft(p.mins * 60);
  };

  const applyCustom = () => {
    setRunning(false);
    setIsCustom(true);
    setSecondsLeft(Math.max(1, Math.min(240, customMins)) * 60);
  };

  const handleLogNow = async () => {
    const mins = Math.max(1, Math.round((totalSeconds - secondsLeft) / 60) || (isCustom ? customMins : preset.mins));
    const sub = subjects.find((s) => s.id === subjectId);
    try {
      await logFocusSession({
        subjectId: sub?.id || '',
        subjectName: sub?.name || 'General',
        mode: isCustom ? 'custom' : preset.mode,
        durationMins: mins,
        note: sessionNote,
      });
      setRunning(false);
      setSecondsLeft(totalSeconds);
      setSessionNote('');
      showToast(`Saved ${mins} min study session.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save session.', 'error');
    }
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const pct = Math.min(100, Math.round(((totalSeconds - secondsLeft) / Math.max(1, totalSeconds)) * 100));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Timer Card */}
      <section className="lg:col-span-7 rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-7 sm:p-10 flex flex-col items-center text-center">
        <div className="flex flex-wrap items-center justify-center gap-1.5 mb-8">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                !isCustom && preset.id === p.id
                  ? 'bg-[#7C5CFF] text-white'
                  : 'bg-[#F6F7FB] dark:bg-[#0B1020] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {p.label}
            </button>
          ))}
          <div className="flex items-center gap-1 ml-1">
            <input
              type="number"
              min={1}
              max={240}
              value={customMins}
              onChange={(e) => setCustomMins(Number(e.target.value))}
              className="w-14 px-2 py-1.5 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-xs font-mono tabular-nums text-center"
            />
            <button
              type="button"
              onClick={applyCustom}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium ${
                isCustom ? 'bg-[#7C5CFF] text-white' : 'bg-[#F6F7FB] dark:bg-[#0B1020] text-slate-600 dark:text-slate-300'
              }`}
            >
              Custom
            </button>
          </div>
        </div>

        <p className="text-xs font-medium text-slate-400 mb-2">
          {isCustom ? 'Custom Focus Session' : preset.isBreak ? 'Rest Break' : 'Focused Study Session'}
        </p>

        <div className="relative w-56 h-56 flex items-center justify-center mb-8">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="54" fill="none" stroke="currentColor" strokeWidth="5" className="text-slate-100 dark:text-slate-800" />
            <circle
              cx="60"
              cy="60"
              r="54"
              fill="none"
              stroke={preset.isBreak && !isCustom ? '#2DD4BF' : '#7C5CFF'}
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 54}
              strokeDashoffset={(2 * Math.PI * 54) * (1 - pct / 100)}
              className="transition-all duration-500"
            />
          </svg>
          <span className="absolute text-5xl font-bold font-mono tabular-nums tracking-tight text-[#0B1020] dark:text-white">
            {mm}:{ss}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 mb-7">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="inline-flex items-center gap-2 px-7 py-3 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5]"
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {running ? 'Pause' : secondsLeft < totalSeconds && secondsLeft > 0 ? 'Resume' : 'Start'}
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setSecondsLeft(totalSeconds);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
          <button
            type="button"
            onClick={handleLogNow}
            className="inline-flex items-center gap-1.5 px-4 py-3 rounded-lg border border-[#2DD4BF]/50 text-[#0F766E] dark:text-[#2DD4BF] text-sm font-medium hover:bg-[#2DD4BF]/10"
          >
            <Check className="w-4 h-4" />
            Complete &amp; Save
          </button>
        </div>

        <div className="w-full max-w-md grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-xs"
          >
            <option value="">General study</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <input
            type="text"
            value={sessionNote}
            onChange={(e) => setSessionNote(e.target.value)}
            placeholder="What are you studying?"
            className="px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-xs"
          />
        </div>
      </section>

      {/* Stats & History */}
      <aside className="lg:col-span-5 space-y-5">
        <div className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex justify-between items-baseline mb-2">
            <h3 className="text-sm font-bold">Daily Focus Goal</h3>
            <span className="font-mono tabular-nums text-xs text-[#2DD4BF] font-semibold">
              {todayMins} / {dailyGoal} min
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#2DD4BF] transition-all"
              style={{ width: `${Math.min(100, Math.round((todayMins / Math.max(1, dailyGoal)) * 100))}%` }}
            />
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="text-sm font-bold mb-3">Weekly Focus Minutes</h3>
          <div className="h-40">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#94A3B8' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B1020',
                    border: '1px solid #334155',
                    borderRadius: 8,
                    color: '#fff',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="mins" fill="#2DD4BF" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="text-sm font-bold mb-3">Recent Sessions</h3>
          {focusSessions.length === 0 ? (
            <p className="text-xs text-slate-400">Completed sessions will appear here.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto">
              {focusSessions.slice(0, 12).map((s) => (
                <div key={s.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-[#0B1020] dark:text-white truncate">{s.subjectName}</p>
                    <p className="text-slate-400 truncate">
                      {formatReadableDate(s.date)}
                      {s.note ? ` · ${s.note}` : ''}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-semibold text-[#7C5CFF] shrink-0">
                    {s.durationMins}m
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
