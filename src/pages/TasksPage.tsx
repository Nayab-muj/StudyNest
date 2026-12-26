import { useMemo, useState, type FormEvent } from 'react';
import { Calendar, CheckSquare, Columns3, List, Plus, Trash2 } from 'lucide-react';
import { useStudyData } from '../context/StudyDataContext';
import { useToast } from '../context/ToastContext';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import type { PriorityLevel, TaskItem, TaskKind, TaskStatus } from '../lib/types';
import { daysUntil, formatReadableDate, priorityTextClass, todayISO } from '../lib/utils';

const STATUS_COLUMNS: Array<{ id: TaskStatus; label: string }> = [
  { id: 'not_started', label: 'Not Started' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'completed', label: 'Completed' },
];

export function TasksPage() {
  const { subjects, tasks, addTask, updateTask, deleteTask } = useStudyData();
  const { showToast } = useToast();

  const [view, setView] = useState<'kanban' | 'list' | 'calendar'>('kanban');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [kind, setKind] = useState<TaskKind>('assignment');
  const [priority, setPriority] = useState<PriorityLevel>('medium');
  const [dueDate, setDueDate] = useState(todayISO());
  const [attachmentName, setAttachmentName] = useState('');

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const filtered = useMemo(
    () =>
      tasks.filter((t) => (filterPriority === 'all' ? true : t.priority === filterPriority)),
    [tasks, filterPriority],
  );

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await addTask({
        title,
        description,
        subjectId,
        kind,
        status: 'not_started',
        priority,
        dueDate,
        progress: 0,
        attachmentName,
      });
      setModalOpen(false);
      setTitle('');
      setDescription('');
      setAttachmentName('');
      showToast('Task added.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save task.', 'error');
    }
  };

  const changeStatus = async (task: TaskItem, next: TaskStatus) => {
    await updateTask(task.id, {
      status: next,
      progress: next === 'completed' ? 100 : next === 'in_progress' ? Math.max(task.progress, 35) : 0,
    });
  };

  const groupedByDate = useMemo(() => {
    const map = new Map<string, TaskItem[]>();
    filtered
      .slice()
      .sort((a, b) => (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99'))
      .forEach((t) => {
        const key = t.dueDate || 'No due date';
        map.set(key, [...(map.get(key) || []), t]);
      });
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B1020] dark:text-white">Assignments &amp; Tasks</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track coursework across Kanban, list, and date views with priority tiers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            className="px-3 py-2 rounded-lg bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-700 text-xs font-medium"
          >
            <option value="all">All priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-[#151B35]">
            <button
              type="button"
              onClick={() => setView('kanban')}
              className={`p-1.5 rounded ${view === 'kanban' ? 'bg-white dark:bg-[#0B1020] text-[#7C5CFF] shadow-sm' : 'text-slate-500'}`}
              aria-label="Kanban view"
            >
              <Columns3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              className={`p-1.5 rounded ${view === 'list' ? 'bg-white dark:bg-[#0B1020] text-[#7C5CFF] shadow-sm' : 'text-slate-500'}`}
              aria-label="List view"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setView('calendar')}
              className={`p-1.5 rounded ${view === 'calendar' ? 'bg-white dark:bg-[#0B1020] text-[#7C5CFF] shadow-sm' : 'text-slate-500'}`}
              aria-label="Calendar view"
            >
              <Calendar className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setSubjectId(subjects[0]?.id || '');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#7C5CFF] text-white text-xs font-semibold hover:bg-[#6A48F5]"
          >
            <Plus className="w-4 h-4" />
            New task
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<CheckSquare className="w-5 h-5" />}
          title="No assignments or tasks yet"
          description="Add upcoming lab submissions, essays, or study tasks to stay ahead of deadlines."
          action={
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="px-5 py-2.5 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5]"
            >
              Add first assignment
            </button>
          }
        />
      ) : view === 'kanban' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {STATUS_COLUMNS.map((col) => {
            const colTasks = filtered.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                className="rounded-xl bg-slate-100/70 dark:bg-[#151B35]/50 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
              >
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-bold text-slate-600 dark:text-slate-300">{col.label}</h3>
                  <span className="text-xs font-mono tabular-nums text-slate-400">{colTasks.length}</span>
                </div>
                {colTasks.length === 0 ? (
                  <p className="text-xs text-slate-400 px-1 py-4">Empty</p>
                ) : (
                  colTasks.map((t) => {
                    const sub = subjectMap.get(t.subjectId);
                    const d = t.dueDate ? daysUntil(t.dueDate) : null;
                    return (
                      <div
                        key={t.id}
                        className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className={`text-[11px] capitalize ${priorityTextClass(t.priority)}`}>
                            {t.priority} · {t.kind}
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteTask(t.id)}
                            className="text-slate-400 hover:text-[#FF6B6B]"
                            aria-label="Delete task"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className={`text-sm font-semibold text-[#0B1020] dark:text-white ${t.status === 'completed' ? 'line-through opacity-60' : ''}`}>
                          {t.title}
                        </p>
                        {t.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{t.description}</p>
                        )}
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span className="truncate">{sub?.name || 'General'}</span>
                          <span className={`font-mono tabular-nums shrink-0 ${d !== null && d < 0 && t.status !== 'completed' ? 'text-[#FF6B6B] font-semibold' : ''}`}>
                            {t.dueDate ? (d !== null && d < 0 && t.status !== 'completed' ? 'Overdue' : formatReadableDate(t.dueDate)) : 'No date'}
                          </span>
                        </div>
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                          <select
                            value={t.status}
                            onChange={(e) => changeStatus(t, e.target.value as TaskStatus)}
                            className="text-[11px] font-medium bg-transparent text-[#7C5CFF] focus:outline-none"
                          >
                            <option value="not_started">Not Started</option>
                            <option value="in_progress">In Progress</option>
                            <option value="completed">Completed</option>
                          </select>
                          <span className="text-[11px] font-mono tabular-nums text-slate-400">{t.progress}%</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      ) : view === 'list' ? (
        <div className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
                <th className="px-5 py-3 font-medium">Task</th>
                <th className="px-5 py-3 font-medium">Subject</th>
                <th className="px-5 py-3 font-medium">Priority</th>
                <th className="px-5 py-3 font-medium">Due Date</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <td className="px-5 py-3 font-medium">{t.title}</td>
                  <td className="px-5 py-3 text-xs text-slate-500">{subjectMap.get(t.subjectId)?.name || 'General'}</td>
                  <td className={`px-5 py-3 text-xs capitalize ${priorityTextClass(t.priority)}`}>{t.priority}</td>
                  <td className="px-5 py-3 text-xs font-mono tabular-nums">{t.dueDate ? formatReadableDate(t.dueDate) : '—'}</td>
                  <td className="px-5 py-3">
                    <select
                      value={t.status}
                      onChange={(e) => changeStatus(t, e.target.value as TaskStatus)}
                      className="text-xs bg-transparent text-[#7C5CFF] font-medium focus:outline-none"
                    >
                      <option value="not_started">Not Started</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button type="button" onClick={() => deleteTask(t.id)} className="text-slate-400 hover:text-[#FF6B6B]">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map(([dateKey, items]) => (
            <div key={dateKey} className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#0B1020] dark:text-white">
                  {dateKey === 'No due date' ? dateKey : formatReadableDate(dateKey)}
                </h3>
                <span className="text-xs font-mono text-slate-400">{items.length}</span>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {items.map((t) => (
                  <div key={t.id} className="px-5 py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className={`text-sm font-medium ${t.status === 'completed' ? 'line-through text-slate-400' : ''}`}>
                        {t.title}
                      </p>
                      <p className="text-xs text-slate-500">{subjectMap.get(t.subjectId)?.name || 'General'} · {t.kind}</p>
                    </div>
                    <span className={`text-xs capitalize ${priorityTextClass(t.priority)}`}>{t.priority}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Assignment or Task">
        <form onSubmit={handleAdd} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. DBMS Normalization Worksheet"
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
              <label className="block text-xs font-medium mb-1">Type</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as TaskKind)}
                className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="assignment">Assignment</option>
                <option value="task">Task</option>
                <option value="project">Project</option>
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
              <label className="block text-xs font-medium mb-1">Due date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Notes / requirements</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm resize-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Attachment filename / reference (optional)</label>
            <input
              type="text"
              value={attachmentName}
              onChange={(e) => setAttachmentName(e.target.value)}
              placeholder="e.g. Lab4_Prompt.pdf"
              className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg text-sm text-slate-500">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5]">
              Save task
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
