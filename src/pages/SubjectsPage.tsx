import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CalendarCheck,
  CheckSquare,
  Edit2,
  FileText,
  Layers,
  Plus,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStudyData } from '../context/StudyDataContext';
import { useToast } from '../context/ToastContext';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { SUBJECT_COLORS, type Subject } from '../lib/types';
import { calculateAttendance, formatReadableDate, getExamPrepPercentage } from '../lib/utils';

type WorkspaceTab = 'overview' | 'notes' | 'assignments' | 'attendance' | 'exams' | 'flashcards' | 'quizzes';

export function SubjectsPage() {
  const { profile } = useAuth();
  const {
    subjects,
    notes,
    tasks,
    attendance,
    exams,
    flashcards,
    quizzes,
    addSubject,
    updateSubject,
    deleteSubject,
    logAttendance,
    addFlashcard,
    updateFlashcard,
    deleteFlashcard,
  } = useStudyData();
  const { showToast } = useToast();

  const target = profile?.attendanceTarget || 75;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Subject | null>(null);

  // Subject form state
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [teacher, setTeacher] = useState('');
  const [semester, setSemester] = useState(profile?.semester || 'Semester 1');
  const [credits, setCredits] = useState(3);
  const [color, setColor] = useState(SUBJECT_COLORS[0]);
  const [description, setDescription] = useState('');
  const [totalClasses, setTotalClasses] = useState(0);
  const [attendedClasses, setAttendedClasses] = useState(0);

  // Flashcard quick add
  const [fcFront, setFcFront] = useState('');
  const [fcBack, setFcBack] = useState('');
  const [flippedId, setFlippedId] = useState<string | null>(null);

  const selected = useMemo(() => subjects.find((s) => s.id === selectedId) || null, [subjects, selectedId]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCode('');
    setTeacher('');
    setSemester(profile?.semester || 'Semester 1');
    setCredits(3);
    setColor(SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length]);
    setDescription('');
    setTotalClasses(0);
    setAttendedClasses(0);
    setModalOpen(true);
  };

  const openEdit = (sub: Subject) => {
    setEditing(sub);
    setName(sub.name);
    setCode(sub.code);
    setTeacher(sub.teacher);
    setSemester(sub.semester);
    setCredits(sub.credits);
    setColor(sub.color);
    setDescription(sub.description);
    setTotalClasses(sub.totalClasses);
    setAttendedClasses(sub.attendedClasses);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      if (editing) {
        await updateSubject(editing.id, {
          name,
          code,
          teacher,
          semester,
          credits: Number(credits) || 0,
          color,
          description,
          totalClasses: Number(totalClasses) || 0,
          attendedClasses: Number(attendedClasses) || 0,
        });
        showToast('Subject updated.', 'success');
      } else {
        await addSubject({
          name,
          code,
          teacher,
          semester,
          credits: Number(credits) || 0,
          color,
          icon: 'book',
          description,
          totalClasses: Number(totalClasses) || 0,
          attendedClasses: Number(attendedClasses) || 0,
        });
        showToast('Subject added.', 'success');
      }
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save subject.', 'error');
    }
  };

  const handleDelete = async (sub: Subject) => {
    try {
      await deleteSubject(sub.id);
      if (selectedId === sub.id) setSelectedId(null);
      showToast(`Deleted ${sub.name}.`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const handleAddFlashcard = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !fcFront.trim() || !fcBack.trim()) return;
    try {
      await addFlashcard({
        subjectId: selected.id,
        front: fcFront,
        back: fcBack,
        mastery: 'new',
      });
      setFcFront('');
      setFcBack('');
      showToast('Flashcard saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save flashcard.', 'error');
    }
  };

  // Detail Workspace View
  if (selected) {
    const subNotes = notes.filter((n) => n.subjectId === selected.id && !n.archived);
    const subTasks = tasks.filter((t) => t.subjectId === selected.id);
    const subAtt = attendance.filter((a) => a.subjectId === selected.id);
    const subExams = exams.filter((e) => e.subjectId === selected.id);
    const subCards = flashcards.filter((c) => c.subjectId === selected.id);
    const subQuizzes = quizzes.filter((q) => q.subjectId === selected.id);
    const stats = calculateAttendance(selected.attendedClasses, selected.totalClasses, target);

    const tabs: Array<{ id: WorkspaceTab; label: string; count?: number }> = [
      { id: 'overview', label: 'Overview' },
      { id: 'notes', label: 'Notes', count: subNotes.length },
      { id: 'assignments', label: 'Assignments', count: subTasks.length },
      { id: 'attendance', label: 'Attendance', count: subAtt.length },
      { id: 'exams', label: 'Exams', count: subExams.length },
      { id: 'flashcards', label: 'Flashcards', count: subCards.length },
      { id: 'quizzes', label: 'Quizzes', count: subQuizzes.length },
    ];

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedId(null);
                setActiveTab('overview');
              }}
              className="p-2 rounded-lg bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
              aria-label="Back to subjects"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {selected.code || 'Subject'} · {selected.semester} · {selected.credits} credits
              </p>
              <h2 className="text-2xl font-bold text-[#0B1020] dark:text-white flex items-center gap-2.5">
                <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: selected.color }} />
                {selected.name}
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openEdit(selected)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#151B35] text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Edit2 className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => handleDelete(selected)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#FF6B6B]/30 text-[#FF6B6B] text-xs font-medium hover:bg-[#FF6B6B]/10"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>
        </div>

        {/* Workspace tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-t-lg whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                activeTab === t.id
                  ? 'border-[#7C5CFF] text-[#7C5CFF]'
                  : 'border-transparent text-slate-500 hover:text-[#0B1020] dark:hover:text-white'
              }`}
            >
              {t.label}
              {t.count !== undefined ? ` (${t.count})` : ''}
            </button>
          ))}
        </div>

        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="md:col-span-2 rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-6">
              <h3 className="text-base font-bold mb-2">Course details</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-5">
                {selected.description || 'No description added yet.'}
              </p>
              <dl className="grid grid-cols-2 gap-4 text-sm border-t border-slate-100 dark:border-slate-800 pt-4">
                <div>
                  <dt className="text-xs text-slate-400">Instructor</dt>
                  <dd className="font-medium mt-0.5">{selected.teacher || 'Not set'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Subject Code</dt>
                  <dd className="font-mono mt-0.5">{selected.code || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Linked Notes</dt>
                  <dd className="font-mono tabular-nums mt-0.5">{subNotes.length}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Pending Assignments</dt>
                  <dd className="font-mono tabular-nums mt-0.5">
                    {subTasks.filter((t) => t.status !== 'completed').length}
                  </dd>
                </div>
              </dl>
            </div>
            <div className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-6">
              <h3 className="text-base font-bold mb-2">Attendance</h3>
              <p className="text-3xl font-bold font-mono tabular-nums">{stats.percentage}%</p>
              <p className="text-xs text-slate-500 mt-1">
                {selected.attendedClasses} of {selected.totalClasses} classes · {stats.stateLabel}
              </p>
              <p className="text-xs mt-3 text-slate-600 dark:text-slate-300">
                {stats.classesNeeded > 0
                  ? `Attend next ${stats.classesNeeded} classes to reach ${target}%.`
                  : `You can miss up to ${stats.canMiss} future classes and stay at or above ${target}%.`}
              </p>
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={() => logAttendance(selected.id, new Date().toISOString().slice(0, 10), 'present')}
                  className="flex-1 py-2 rounded-lg bg-[#2DD4BF]/15 text-[#0F766E] dark:text-[#2DD4BF] text-xs font-semibold hover:bg-[#2DD4BF]/25"
                >
                  Mark Present
                </button>
                <button
                  type="button"
                  onClick={() => logAttendance(selected.id, new Date().toISOString().slice(0, 10), 'absent')}
                  className="flex-1 py-2 rounded-lg bg-[#FF6B6B]/15 text-[#C83737] dark:text-[#FF6B6B] text-xs font-semibold hover:bg-[#FF6B6B]/25"
                >
                  Mark Absent
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'notes' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {subNotes.length === 0 ? (
              <div className="md:col-span-2">
                <EmptyState icon={<FileText className="w-5 h-5" />} title="No notes yet" description="Create notes linked to this subject in the Notes module." />
              </div>
            ) : (
              subNotes.map((n) => (
                <div key={n.id} className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5">
                  <h4 className="font-bold text-sm mb-1">{n.title}</h4>
                  <p className="text-xs text-slate-500 line-clamp-3">{n.content}</p>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'assignments' && (
          <div className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {subTasks.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No assignments linked to this subject.</div>
            ) : (
              subTasks.map((t) => (
                <div key={t.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold">{t.title}</p>
                    <p className="text-xs text-slate-500">
                      {t.kind} · {t.dueDate ? `Due ${formatReadableDate(t.dueDate)}` : 'No due date'}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500">{t.status.replace('_', ' ')}</span>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'attendance' && (
          <div className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {subAtt.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No logged attendance records yet.</div>
            ) : (
              subAtt.map((a) => (
                <div key={a.id} className="px-5 py-3 flex items-center justify-between text-sm">
                  <span className="font-mono tabular-nums">{formatReadableDate(a.date)}</span>
                  <span
                    className={`text-xs font-semibold capitalize ${
                      a.status === 'present' ? 'text-[#2DD4BF]' : a.status === 'absent' ? 'text-[#FF6B6B]' : 'text-slate-400'
                    }`}
                  >
                    {a.status}
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'exams' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {subExams.length === 0 ? (
              <div className="md:col-span-2">
                <EmptyState icon={<Target className="w-5 h-5" />} title="No exams scheduled" description="Add midterms, finals, or quizzes for this subject in Exams." />
              </div>
            ) : (
              subExams.map((e) => (
                <div key={e.id} className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-bold text-sm">{e.title}</h4>
                    <span className="text-xs font-mono tabular-nums text-[#7C5CFF]">{getExamPrepPercentage(e)}%</span>
                  </div>
                  <p className="text-xs text-slate-500">{formatReadableDate(e.date)} · {e.examType}</p>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'flashcards' && (
          <div className="space-y-5">
            <form onSubmit={handleAddFlashcard} className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5 grid grid-cols-1 sm:grid-cols-12 gap-3">
              <input
                type="text"
                placeholder="Front (question or term)"
                value={fcFront}
                onChange={(e) => setFcFront(e.target.value)}
                className="sm:col-span-5 px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
              />
              <input
                type="text"
                placeholder="Back (concise answer)"
                value={fcBack}
                onChange={(e) => setFcBack(e.target.value)}
                className="sm:col-span-5 px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
              />
              <button
                type="submit"
                className="sm:col-span-2 py-2 rounded-lg bg-[#7C5CFF] text-white text-xs font-semibold hover:bg-[#6A48F5]"
              >
                Add card
              </button>
            </form>

            {subCards.length === 0 ? (
              <EmptyState icon={<Layers className="w-5 h-5" />} title="No flashcards yet" description="Create cards above or generate a deck with StudyNest AI." />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {subCards.map((c) => {
                  const flipped = flippedId === c.id;
                  return (
                    <div
                      key={c.id}
                      onClick={() => setFlippedId(flipped ? null : c.id)}
                      className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5 cursor-pointer hover:border-[#7C5CFF]/50 transition-colors flex flex-col justify-between min-h-[140px]"
                    >
                      <div>
                        <p className="text-[11px] text-slate-400 mb-2">{flipped ? 'Answer' : 'Question · Click to flip'}</p>
                        <p className="text-sm leading-relaxed text-[#0B1020] dark:text-white">
                          {flipped ? c.back : c.front}
                        </p>
                      </div>
                      <div className="mt-4 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between" onClick={(e) => e.stopPropagation()}>
                        <select
                          value={c.mastery}
                          onChange={(e) => updateFlashcard(c.id, { mastery: e.target.value as 'new' | 'learning' | 'mastered' })}
                          className="text-[11px] bg-transparent text-slate-500 focus:outline-none"
                        >
                          <option value="new">New</option>
                          <option value="learning">Learning</option>
                          <option value="mastered">Mastered</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => deleteFlashcard(c.id)}
                          className="text-slate-400 hover:text-[#FF6B6B]"
                          aria-label="Delete flashcard"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'quizzes' && (
          <div className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {subQuizzes.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                <Trophy className="w-5 h-5 mx-auto mb-2 text-slate-400" />
                No saved quiz attempts for this subject yet. Generate one in StudyNest AI.
              </div>
            ) : (
              subQuizzes.map((q) => (
                <div key={q.id} className="px-5 py-3.5 flex items-center justify-between text-sm">
                  <span className="font-medium">{q.title}</span>
                  <span className="font-mono tabular-nums text-[#2DD4BF] font-semibold">
                    {q.correctAnswers}/{q.totalQuestions} ({q.score}%)
                  </span>
                </div>
              ))
            )}
          </div>
        )}

        <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Edit Subject">
          <form onSubmit={handleSave} className="space-y-4">
            <SubjectFormFields
              name={name}
              setName={setName}
              code={code}
              setCode={setCode}
              teacher={teacher}
              setTeacher={setTeacher}
              semester={semester}
              setSemester={setSemester}
              credits={credits}
              setCredits={setCredits}
              color={color}
              setColor={setColor}
              description={description}
              setDescription={setDescription}
              totalClasses={totalClasses}
              setTotalClasses={setTotalClasses}
              attendedClasses={attendedClasses}
              setAttendedClasses={setAttendedClasses}
            />
            <div className="flex justify-end gap-2 pt-3">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5]">
                Save changes
              </button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B1020] dark:text-white">Your Subjects</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Click any subject to open its unified workspace with notes, assignments, exams, and flashcards.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5]"
        >
          <Plus className="w-4 h-4" />
          Add subject
        </button>
      </div>

      {subjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="w-5 h-5" />}
          title="No subjects added yet"
          description="Add the courses you're taking this semester to unlock timetable links, attendance math, and subject workspaces."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="px-5 py-2.5 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5]"
            >
              Add first subject
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {subjects.map((sub) => {
            const st = calculateAttendance(sub.attendedClasses, sub.totalClasses, target);
            const noteCount = notes.filter((n) => n.subjectId === sub.id && !n.archived).length;
            const pendingCount = tasks.filter((t) => t.subjectId === sub.id && t.status !== 'completed').length;
            return (
              <div
                key={sub.id}
                onClick={() => setSelectedId(sub.id)}
                className="group rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5 cursor-pointer hover:border-[#7C5CFF]/60 transition-colors"
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: sub.color }} />
                    <span className="text-xs font-mono text-slate-400 truncate">
                      {sub.code || 'SUB'} · {sub.credits} cr
                    </span>
                  </div>
                  <span
                    className={`text-xs font-mono tabular-nums font-semibold ${
                      st.state === 'critical'
                        ? 'text-[#FF6B6B]'
                        : st.state === 'attention'
                          ? 'text-[#F5B942]'
                          : 'text-[#2DD4BF]'
                    }`}
                  >
                    {sub.totalClasses === 0 ? '—' : `${st.percentage}%`}
                  </span>
                </div>
                <h3 className="text-base font-bold text-[#0B1020] dark:text-white group-hover:text-[#7C5CFF] transition-colors mb-1 truncate">
                  {sub.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate mb-4">
                  {sub.teacher || 'Instructor not assigned'}
                </p>
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5" />
                    {noteCount} notes
                  </span>
                  <span className="flex items-center gap-1">
                    <CheckSquare className="w-3.5 h-3.5" />
                    {pendingCount} due
                  </span>
                  <span className="flex items-center gap-1">
                    <CalendarCheck className="w-3.5 h-3.5" />
                    {sub.attendedClasses}/{sub.totalClasses}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Subject' : 'Add Subject'}>
        <form onSubmit={handleSave} className="space-y-4">
          <SubjectFormFields
            name={name}
            setName={setName}
            code={code}
            setCode={setCode}
            teacher={teacher}
            setTeacher={setTeacher}
            semester={semester}
            setSemester={setSemester}
            credits={credits}
            setCredits={setCredits}
            color={color}
            setColor={setColor}
            description={description}
            setDescription={setDescription}
            totalClasses={totalClasses}
            setTotalClasses={setTotalClasses}
            attendedClasses={attendedClasses}
            setAttendedClasses={setAttendedClasses}
          />
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5]">
              {editing ? 'Save changes' : 'Add subject'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function SubjectFormFields(props: {
  name: string; setName: (v: string) => void;
  code: string; setCode: (v: string) => void;
  teacher: string; setTeacher: (v: string) => void;
  semester: string; setSemester: (v: string) => void;
  credits: number; setCredits: (v: number) => void;
  color: string; setColor: (v: string) => void;
  description: string; setDescription: (v: string) => void;
  totalClasses: number; setTotalClasses: (v: number) => void;
  attendedClasses: number; setAttendedClasses: (v: number) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      <div className="sm:col-span-2">
        <label className="block text-xs font-medium mb-1">Subject name</label>
        <input
          type="text"
          required
          value={props.name}
          onChange={(e) => props.setName(e.target.value)}
          placeholder="e.g. Data Structures"
          className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
        />
      </div>
      <div>
        <label className="block text-xs font-medium mb-1">Subject code</label>
        <input
          type="text"
          value={props.code}
          onChange={(e) => props.setCode(e.target.value)}
          placeholder="CS301"
          className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
        />
      </div>
      <div>
        <label className="block text-xs font-medium mb-1">Teacher</label>
        <input
          type="text"
          value={props.teacher}
          onChange={(e) => props.setTeacher(e.target.value)}
          placeholder="Dr. Rao"
          className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
        />
      </div>
      <div>
        <label className="block text-xs font-medium mb-1">Semester</label>
        <input
          type="text"
          value={props.semester}
          onChange={(e) => props.setSemester(e.target.value)}
          className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
        />
      </div>
      <div>
        <label className="block text-xs font-medium mb-1">Credits</label>
        <input
          type="number"
          min={0}
          max={20}
          value={props.credits}
          onChange={(e) => props.setCredits(Number(e.target.value))}
          className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums"
        />
      </div>
      <div>
        <label className="block text-xs font-medium mb-1">Total classes held</label>
        <input
          type="number"
          min={0}
          value={props.totalClasses}
          onChange={(e) => props.setTotalClasses(Number(e.target.value))}
          className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums"
        />
      </div>
      <div>
        <label className="block text-xs font-medium mb-1">Classes attended</label>
        <input
          type="number"
          min={0}
          value={props.attendedClasses}
          onChange={(e) => props.setAttendedClasses(Number(e.target.value))}
          className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums"
        />
      </div>
      <div className="sm:col-span-2">
        <label className="block text-xs font-medium mb-1.5">Color</label>
        <div className="flex flex-wrap gap-2">
          {SUBJECT_COLORS.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => props.setColor(hex)}
              className={`w-7 h-7 rounded-full transition-transform ${
                props.color === hex ? 'ring-2 ring-offset-2 ring-[#7C5CFF] scale-110' : ''
              }`}
              style={{ backgroundColor: hex }}
              aria-label={`Select color ${hex}`}
            />
          ))}
        </div>
      </div>
      <div className="sm:col-span-2">
        <label className="block text-xs font-medium mb-1">Overview / Syllabus notes</label>
        <textarea
          rows={2}
          value={props.description}
          onChange={(e) => props.setDescription(e.target.value)}
          className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm resize-none"
        />
      </div>
    </div>
  );
}
