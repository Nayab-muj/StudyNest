import { useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, Circle, Clock, Plus, Trash2, Wand2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStudyData } from '../context/StudyDataContext';
import { useToast } from '../context/ToastContext';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { generateSmartStudyPlan, type SuggestedStudyBlock } from '../lib/smartPlanner';
import type { PriorityLevel } from '../lib/types';
import { formatReadableDate, formatTime12h, priorityTextClass, todayISO } from '../lib/utils';

export function PlannerPage() {
  const { profile } = useAuth();
  const { subjects, exams, tasks, timetable, studyPlans, addStudyPlan, updateStudyPlan, deleteStudyPlan } =
    useStudyData();
  const { showToast } = useToast();

  const [suggestions, setSuggestions] = useState<SuggestedStudyBlock[]>([]);
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [date, setDate] = useState(todayISO());
  const [startTime, setStartTime] = useState('18:00');
  const [durationMins, setDurationMins] = useState(45);
  const [priority, setPriority] = useState<PriorityLevel>('medium');

  const sortedPlans = useMemo(
    () =>
      studyPlans
        .slice()
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)),
    [studyPlans],
  );

  const handleGenerateSmart = () => {
    const blocks = generateSmartStudyPlan({
      subjects,
      exams,
      tasks,
      timetable,
      existingPlans: studyPlans,
      preferredTime: profile?.preferredTime || 'evening',
    });
    setSuggestions(blocks);
    if (blocks.length === 0) {
      showToast('Add a subject, exam, or pending assignment so the planner can suggest sessions.', 'info');
    } else {
      showToast(`Generated ${blocks.length} non-overlapping study blocks.`, 'success');
    }
  };

  const acceptSuggestion = async (block: SuggestedStudyBlock) => {
    await addStudyPlan({
      ...block,
      completed: false,
      source: 'smart',
    });
    setSuggestions((prev) => prev.filter((b) => b !== block));
    showToast('Added study block to your plan.', 'success');
  };

  const handleAddManual = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const sub = subjects.find((s) => s.id === subjectId);
    try {
      await addStudyPlan({
        subjectId: sub?.id || '',
        subjectName: sub?.name || 'General',
        title,
        date,
        startTime,
        durationMins: Number(durationMins) || 45,
        priority,
        completed: false,
        source: 'manual',
      });
      setModalOpen(false);
      setTitle('');
      showToast('Study session scheduled.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save session.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B1020] dark:text-white">Smart Study Planner</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Schedules conflict-free sessions around your timetable, upcoming exams, and pending assignments.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleGenerateSmart}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#7C5CFF]/40 text-[#7C5CFF] bg-[#7C5CFF]/8 text-xs font-semibold hover:bg-[#7C5CFF]/15"
          >
            <Wand2 className="w-4 h-4" />
            Suggest Smart Plan
          </button>
          <button
            type="button"
            onClick={() => {
              setSubjectId(subjects[0]?.id || '');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#7C5CFF] text-white text-xs font-semibold hover:bg-[#6A48F5]"
          >
            <Plus className="w-4 h-4" />
            Add session
          </button>
        </div>
      </div>

      {/* Suggested non-overlapping blocks */}
      {suggestions.length > 0 && (
        <div className="rounded-xl bg-[#7C5CFF]/6 dark:bg-[#7C5CFF]/12 border border-[#7C5CFF]/30 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0B1020] dark:text-white">
              Suggested Conflict-Free Sessions
            </h3>
            <button
              type="button"
              onClick={() => setSuggestions([])}
              className="text-xs text-slate-500 hover:text-slate-700"
            >
              Dismiss
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {suggestions.map((b, idx) => (
              <div
                key={`${b.date}-${b.startTime}-${idx}`}
                className="rounded-lg bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-700 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0B1020] dark:text-white truncate">{b.title}</p>
                  <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                    {formatReadableDate(b.date)} · {formatTime12h(b.startTime)} · {b.durationMins}m
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => acceptSuggestion(b)}
                  className="px-3 py-1.5 rounded-lg bg-[#7C5CFF] text-white text-xs font-semibold shrink-0 hover:bg-[#6A48F5]"
                >
                  Accept
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {sortedPlans.length === 0 ? (
        <EmptyState
          icon={<Clock className="w-5 h-5" />}
          title="No study sessions scheduled"
          description="Click Suggest Smart Plan to automatically generate conflict-free blocks, or add one manually."
          action={
            <button
              type="button"
              onClick={handleGenerateSmart}
              className="px-5 py-2.5 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5]"
            >
              Suggest Smart Plan
            </button>
          }
        />
      ) : (
        <div className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
          {sortedPlans.map((plan) => (
            <div key={plan.id} className="px-5 py-4 flex items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => updateStudyPlan(plan.id, { completed: !plan.completed })}
                  className="mt-0.5 text-[#7C5CFF] shrink-0"
                  aria-label="Toggle completed"
                >
                  {plan.completed ? <CheckCircle2 className="w-5 h-5 text-[#2DD4BF]" /> : <Circle className="w-5 h-5" />}
                </button>
                <div className="min-w-0">
                  <p className={`text-sm font-semibold ${plan.completed ? 'line-through text-slate-400' : 'text-[#0B1020] dark:text-white'}`}>
                    {plan.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                    {formatReadableDate(plan.date)} · {formatTime12h(plan.startTime)} · {plan.durationMins}m · {plan.subjectName}
                    {plan.source === 'smart' ? ' · Smart suggestion' : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className={`text-xs capitalize ${priorityTextClass(plan.priority)}`}>{plan.priority}</span>
                <button
                  type="button"
                  onClick={() => deleteStudyPlan(plan.id)}
                  className="text-slate-400 hover:text-[#FF6B6B]"
                  aria-label="Delete study session"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Study Session">
        <form onSubmit={handleAddManual} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Session focus</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Revise Graph Algorithms"
              className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Subject</label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="">General</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Start time</label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm font-mono"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium mb-1">Duration (minutes)</label>
              <input
                type="number"
                min={5}
                max={480}
                value={durationMins}
                onChange={(e) => setDurationMins(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg text-sm text-slate-500">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5]">
              Save session
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
