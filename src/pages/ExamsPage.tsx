import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Target, Trash2 } from 'lucide-react';
import { useStudyData } from '../context/StudyDataContext';
import { useToast } from '../context/ToastContext';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import type { ExamItem, ExamTopic, ExamType, TopicStatus } from '../lib/types';
import { daysUntil, formatReadableDate, getExamPrepPercentage, todayISO } from '../lib/utils';

export function ExamsPage() {
  const { subjects, exams, addExam, updateExam, deleteExam } = useStudyData();
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [examType, setExamType] = useState<ExamType>('midterm');
  const [date, setDate] = useState(todayISO());
  const [time, setTime] = useState('10:00');
  const [room, setRoom] = useState('');
  const [syllabus, setSyllabus] = useState('');
  const [topicsText, setTopicsText] = useState('');
  const [newTopicInputs, setNewTopicInputs] = useState<Record<string, string>>({});

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const sortedExams = useMemo(
    () => exams.slice().sort((a, b) => a.date.localeCompare(b.date)),
    [exams],
  );

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    const topics: ExamTopic[] = topicsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 40)
      .map((t, i) => ({ id: `t-${Date.now()}-${i}`, title: t, status: 'not_started' }));

    try {
      await addExam({
        title,
        subjectId,
        examType,
        date,
        time,
        room,
        syllabus,
        topics,
      });
      setModalOpen(false);
      setTitle('');
      setRoom('');
      setSyllabus('');
      setTopicsText('');
      showToast('Exam scheduled.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save exam.', 'error');
    }
  };

  const updateTopicStatus = async (exam: ExamItem, topicId: string, status: TopicStatus) => {
    const nextTopics = exam.topics.map((t) => (t.id === topicId ? { ...t, status } : t));
    await updateExam(exam.id, { topics: nextTopics });
  };

  const addTopic = async (exam: ExamItem) => {
    const text = (newTopicInputs[exam.id] || '').trim();
    if (!text) return;
    const nextTopics: ExamTopic[] = [
      ...exam.topics,
      { id: `t-${Date.now()}`, title: text, status: 'not_started' },
    ];
    await updateExam(exam.id, { topics: nextTopics });
    setNewTopicInputs((prev) => ({ ...prev, [exam.id]: '' }));
  };

  const removeTopic = async (exam: ExamItem, topicId: string) => {
    await updateExam(exam.id, { topics: exam.topics.filter((t) => t.id !== topicId) });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B1020] dark:text-white">Exam Tracker &amp; Preparation</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Countdowns, syllabus checklists, and topic-by-topic preparation percentages.
          </p>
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
          Add exam
        </button>
      </div>

      {sortedExams.length === 0 ? (
        <EmptyState
          icon={<Target className="w-5 h-5" />}
          title="No exams scheduled yet"
          description="Add upcoming midterms, finals, quizzes, or practicals to track countdowns and topic mastery."
          action={
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="px-5 py-2.5 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5]"
            >
              Add first exam
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {sortedExams.map((exam) => {
            const d = daysUntil(exam.date);
            const prep = getExamPrepPercentage(exam);
            const sub = subjectMap.get(exam.subjectId);
            return (
              <div
                key={exam.id}
                className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5 flex flex-col gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 capitalize">
                      {exam.examType} · {sub?.name || 'General'}
                    </p>
                    <h3 className="text-lg font-bold text-[#0B1020] dark:text-white truncate">{exam.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                      {formatReadableDate(exam.date)}
                      {exam.time ? ` · ${exam.time}` : ''}
                      {exam.room ? ` · ${exam.room}` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`text-sm font-bold font-mono tabular-nums ${
                        d < 0 ? 'text-slate-400' : d <= 5 ? 'text-[#FF6B6B]' : 'text-[#F5B942]'
                      }`}
                    >
                      {d < 0 ? 'Past' : d === 0 ? 'Today' : `${d}d left`}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteExam(exam.id)}
                      className="block ml-auto mt-1 text-slate-400 hover:text-[#FF6B6B]"
                      aria-label="Delete exam"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-500">Preparation progress</span>
                    <span className="font-mono tabular-nums font-semibold text-[#7C5CFF]">{prep}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-[#7C5CFF] transition-all" style={{ width: `${prep}%` }} />
                  </div>
                </div>

                {exam.syllabus && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{exam.syllabus}</p>
                )}

                <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800 pt-2">
                  {exam.topics.map((topic) => (
                    <div key={topic.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <span className={topic.status === 'completed' ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-200'}>
                        {topic.title}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <select
                          value={topic.status}
                          onChange={(e) => updateTopicStatus(exam, topic.id, e.target.value as TopicStatus)}
                          className={`bg-transparent font-medium focus:outline-none ${
                            topic.status === 'completed'
                              ? 'text-[#2DD4BF]'
                              : topic.status === 'revised'
                                ? 'text-[#7C5CFF]'
                                : topic.status === 'learning'
                                  ? 'text-[#F5B942]'
                                  : 'text-slate-400'
                          }`}
                        >
                          <option value="not_started">Not Started</option>
                          <option value="learning">Learning</option>
                          <option value="revised">Revised</option>
                          <option value="completed">Completed</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => removeTopic(exam, topic.id)}
                          className="text-slate-300 hover:text-[#FF6B6B]"
                          aria-label="Remove topic"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newTopicInputs[exam.id] || ''}
                    onChange={(e) => setNewTopicInputs((p) => ({ ...p, [exam.id]: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addTopic(exam);
                      }
                    }}
                    placeholder="Add syllabus topic..."
                    className="flex-1 px-3 py-1.5 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => addTopic(exam)}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    Add
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Schedule Exam">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Exam title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Data Structures Midterm"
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
              <label className="block text-xs font-medium mb-1">Exam type</label>
              <select
                value={examType}
                onChange={(e) => setExamType(e.target.value as ExamType)}
                className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="midterm">Midterm</option>
                <option value="final">Final</option>
                <option value="quiz">Quiz</option>
                <option value="practical">Practical</option>
                <option value="viva">Viva</option>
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
              <label className="block text-xs font-medium mb-1">Time</label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Room / Hall</label>
            <input
              type="text"
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="Exam Hall B"
              className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Syllabus summary</label>
            <textarea
              rows={2}
              value={syllabus}
              onChange={(e) => setSyllabus(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm resize-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Topics (one per line)</label>
            <textarea
              rows={3}
              value={topicsText}
              onChange={(e) => setTopicsText(e.target.value)}
              placeholder={'Trees & Traversal\nGraph BFS/DFS\nDynamic Programming'}
              className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm resize-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg text-sm text-slate-500">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5]">
              Save exam
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
