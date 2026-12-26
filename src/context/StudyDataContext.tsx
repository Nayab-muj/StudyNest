import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { addDays, format } from 'date-fns';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { todayISO } from '../lib/utils';
import type {
  AIConversation,
  AIMessage,
  AttendanceRecord,
  AttendanceStatus,
  ExamItem,
  ExamTopic,
  Flashcard,
  FocusMode,
  FocusSession,
  NoteItem,
  PriorityLevel,
  QuizAttempt,
  StudyPlanItem,
  Subject,
  TaskItem,
  TimetableSlot,
} from '../lib/types';
import { useAuth } from './AuthContext';

interface StudyDataContextValue {
  loading: boolean;
  error: string | null;
  subjects: Subject[];
  timetable: TimetableSlot[];
  attendance: AttendanceRecord[];
  tasks: TaskItem[];
  notes: NoteItem[];
  exams: ExamItem[];
  studyPlans: StudyPlanItem[];
  focusSessions: FocusSession[];
  flashcards: Flashcard[];
  quizzes: QuizAttempt[];
  aiConversations: AIConversation[];
  refreshAll: () => Promise<void>;

  // Subjects
  addSubject: (input: Omit<Subject, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateSubject: (id: string, updates: Partial<Subject>) => Promise<void>;
  deleteSubject: (id: string) => Promise<void>;

  // Timetable
  addTimetableSlot: (input: Omit<TimetableSlot, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateTimetableSlot: (id: string, updates: Partial<TimetableSlot>) => Promise<void>;
  deleteTimetableSlot: (id: string) => Promise<void>;

  // Attendance
  logAttendance: (subjectId: string, date: string, status: AttendanceStatus, note?: string) => Promise<void>;
  deleteAttendance: (record: AttendanceRecord) => Promise<void>;

  // Tasks / Assignments
  addTask: (input: Omit<TaskItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateTask: (id: string, updates: Partial<TaskItem>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;

  // Notes
  addNote: (input: Omit<NoteItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateNote: (id: string, updates: Partial<NoteItem>) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;

  // Exams
  addExam: (input: Omit<ExamItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateExam: (id: string, updates: Partial<ExamItem>) => Promise<void>;
  deleteExam: (id: string) => Promise<void>;

  // Study Plans
  addStudyPlan: (input: Omit<StudyPlanItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateStudyPlan: (id: string, updates: Partial<StudyPlanItem>) => Promise<void>;
  deleteStudyPlan: (id: string) => Promise<void>;

  // Focus Sessions
  logFocusSession: (input: { subjectId: string; subjectName: string; mode: FocusMode; durationMins: number; note?: string }) => Promise<void>;

  // Flashcards
  addFlashcard: (input: Omit<Flashcard, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  addFlashcardsBatch: (subjectId: string, cards: Array<{ front: string; back: string }>) => Promise<void>;
  updateFlashcard: (id: string, updates: Partial<Flashcard>) => Promise<void>;
  deleteFlashcard: (id: string) => Promise<void>;

  // Quizzes
  logQuizAttempt: (input: Omit<QuizAttempt, 'id' | 'ownerId' | 'createdAt'>) => Promise<void>;

  // AI Conversations
  createConversation: (input: { title: string; subjectId?: string; style: AIConversation['style']; sourceTitle?: string; sourceText?: string }) => Promise<string>;
  updateConversation: (id: string, updates: Partial<AIConversation>) => Promise<void>;
  deleteConversation: (id: string) => Promise<void>;
  loadMessages: (convId: string) => Promise<AIMessage[]>;
  saveMessage: (convId: string, input: Omit<AIMessage, 'id' | 'ownerId' | 'createdAt'>) => Promise<AIMessage>;
  clearMessages: (convId: string) => Promise<void>;

  // Starter sample data (only triggered explicitly by user)
  seedStarterSemester: () => Promise<void>;
}

const StudyDataContext = createContext<StudyDataContextValue | null>(null);

export function StudyDataProvider({ children }: { children: ReactNode }) {
  const { user, authReady } = useAuth();
  const uid = user && user.emailVerified ? user.uid : null;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [timetable, setTimetable] = useState<TimetableSlot[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [studyPlans, setStudyPlans] = useState<StudyPlanItem[]>([]);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>([]);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [quizzes, setQuizzes] = useState<QuizAttempt[]>([]);
  const [aiConversations, setAiConversations] = useState<AIConversation[]>([]);

  const fetchCollection = useCallback(
    async <T extends { id: string }>(subName: string, maxItems = 100, orderField?: string): Promise<T[]> => {
      if (!uid) return [];
      const path = `users/${uid}/${subName}`;
      try {
        const base = collection(db, 'users', uid, subName);
        const q = orderField
          ? query(base, orderBy(orderField, 'desc'), limit(maxItems))
          : query(base, limit(maxItems));
        const snap = await getDocs(q);
        return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) } as T));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, path);
      }
    },
    [uid],
  );

  const refreshAll = useCallback(async () => {
    if (!uid) {
      setSubjects([]);
      setTimetable([]);
      setAttendance([]);
      setTasks([]);
      setNotes([]);
      setExams([]);
      setStudyPlans([]);
      setFocusSessions([]);
      setFlashcards([]);
      setQuizzes([]);
      setAiConversations([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [subRes, ttRes, attRes, taskRes, noteRes, examRes, planRes, focusRes, cardRes, quizRes, convRes] =
        await Promise.all([
          fetchCollection<Subject>('subjects', 50),
          fetchCollection<TimetableSlot>('timetable', 100),
          fetchCollection<AttendanceRecord>('attendance', 200, 'date'),
          fetchCollection<TaskItem>('tasks', 100),
          fetchCollection<NoteItem>('notes', 100, 'updatedAt'),
          fetchCollection<ExamItem>('exams', 50),
          fetchCollection<StudyPlanItem>('studyPlans', 100),
          fetchCollection<FocusSession>('focusSessions', 120, 'createdAt'),
          fetchCollection<Flashcard>('flashcards', 150),
          fetchCollection<QuizAttempt>('quizzes', 50, 'createdAt'),
          fetchCollection<AIConversation>('aiConversations', 40, 'updatedAt'),
        ]);
      setSubjects(subRes);
      setTimetable(ttRes);
      setAttendance(attRes);
      setTasks(taskRes);
      setNotes(noteRes);
      setExams(examRes);
      setStudyPlans(planRes);
      setFocusSessions(focusRes);
      setFlashcards(cardRes);
      setQuizzes(quizRes);
      setAiConversations(convRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load workspace data.');
    } finally {
      setLoading(false);
    }
  }, [uid, fetchCollection]);

  useEffect(() => {
    if (authReady) {
      refreshAll();
    }
  }, [authReady, uid, refreshAll]);

  const requireUid = () => {
    if (!uid) throw new Error('Please sign in first.');
    return uid;
  };

  const upsertAppend = <T extends { id: string }>(prev: T[], item: T): T[] =>
    prev.some((x) => x.id === item.id) ? prev.map((x) => (x.id === item.id ? item : x)) : [...prev, item];

  const upsertPrepend = <T extends { id: string }>(prev: T[], item: T): T[] =>
    prev.some((x) => x.id === item.id) ? prev.map((x) => (x.id === item.id ? item : x)) : [item, ...prev];

  const upsertPrependMany = <T extends { id: string }>(prev: T[], items: T[]): T[] => {
    const incomingIds = new Set(items.map((i) => i.id));
    return [...items, ...prev.filter((x) => !incomingIds.has(x.id))];
  };

  // Subjects
  const addSubject: StudyDataContextValue['addSubject'] = async (input) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/subjects`;
    const payload = {
      ownerId,
      name: input.name.trim().slice(0, 80),
      code: (input.code || '').trim().slice(0, 24),
      teacher: (input.teacher || '').trim().slice(0, 80),
      semester: (input.semester || '').trim().slice(0, 30),
      credits: Math.min(20, Math.max(0, Number(input.credits) || 0)),
      color: (input.color || '#7C5CFF').slice(0, 16),
      icon: (input.icon || 'book').slice(0, 32),
      description: (input.description || '').trim().slice(0, 400),
      totalClasses: Math.max(0, Math.floor(Number(input.totalClasses) || 0)),
      attendedClasses: Math.max(0, Math.floor(Number(input.attendedClasses) || 0)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'users', ownerId, 'subjects'), payload);
      setSubjects((prev) => upsertAppend(prev, { id: ref.id, ...payload }));
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const updateSubject: StudyDataContextValue['updateSubject'] = async (id, updates) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/subjects/${id}`;
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.name !== undefined) clean.name = updates.name.trim().slice(0, 80);
    if (updates.code !== undefined) clean.code = updates.code.trim().slice(0, 24);
    if (updates.teacher !== undefined) clean.teacher = updates.teacher.trim().slice(0, 80);
    if (updates.semester !== undefined) clean.semester = updates.semester.trim().slice(0, 30);
    if (updates.credits !== undefined) clean.credits = Math.min(20, Math.max(0, Number(updates.credits) || 0));
    if (updates.color !== undefined) clean.color = updates.color.slice(0, 16);
    if (updates.icon !== undefined) clean.icon = updates.icon.slice(0, 32);
    if (updates.description !== undefined) clean.description = updates.description.trim().slice(0, 400);
    if (updates.totalClasses !== undefined) clean.totalClasses = Math.max(0, Math.floor(Number(updates.totalClasses) || 0));
    if (updates.attendedClasses !== undefined) clean.attendedClasses = Math.max(0, Math.floor(Number(updates.attendedClasses) || 0));
    try {
      await updateDoc(doc(db, 'users', ownerId, 'subjects', id), clean);
      setSubjects((prev) => prev.map((s) => (s.id === id ? { ...s, ...updates } : s)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteSubject: StudyDataContextValue['deleteSubject'] = async (id) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/subjects/${id}`;
    try {
      const [ttSnap, taskSnap, noteSnap, examSnap] = await Promise.all([
        getDocs(query(collection(db, 'users', ownerId, 'timetable'), where('subjectId', '==', id), limit(100))),
        getDocs(query(collection(db, 'users', ownerId, 'tasks'), where('subjectId', '==', id), limit(100))),
        getDocs(query(collection(db, 'users', ownerId, 'notes'), where('subjectId', '==', id), limit(100))),
        getDocs(query(collection(db, 'users', ownerId, 'exams'), where('subjectId', '==', id), limit(100))),
      ]);
      const batch = writeBatch(db);
      ttSnap.docs.forEach((d) => batch.delete(d.ref));
      taskSnap.docs.forEach((d) => batch.update(d.ref, { subjectId: '', updatedAt: serverTimestamp() }));
      noteSnap.docs.forEach((d) => batch.update(d.ref, { subjectId: '', updatedAt: serverTimestamp() }));
      examSnap.docs.forEach((d) => batch.update(d.ref, { subjectId: '', updatedAt: serverTimestamp() }));
      batch.delete(doc(db, 'users', ownerId, 'subjects', id));
      await batch.commit();
      setSubjects((prev) => prev.filter((s) => s.id !== id));
      setTimetable((prev) => prev.filter((t) => t.subjectId !== id));
      setTasks((prev) => prev.map((t) => (t.subjectId === id ? { ...t, subjectId: '' } : t)));
      setNotes((prev) => prev.map((n) => (n.subjectId === id ? { ...n, subjectId: '' } : n)));
      setExams((prev) => prev.map((e) => (e.subjectId === id ? { ...e, subjectId: '' } : e)));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Timetable
  const addTimetableSlot: StudyDataContextValue['addTimetableSlot'] = async (input) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/timetable`;
    const payload = {
      ownerId,
      subjectId: input.subjectId.slice(0, 128),
      subjectName: input.subjectName.trim().slice(0, 80),
      dayOfWeek: Math.min(6, Math.max(0, Math.floor(input.dayOfWeek))),
      startTime: input.startTime.slice(0, 8),
      endTime: input.endTime.slice(0, 8),
      room: (input.room || '').trim().slice(0, 60),
      teacher: (input.teacher || '').trim().slice(0, 80),
      type: input.type,
      color: (input.color || '#7C5CFF').slice(0, 16),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'users', ownerId, 'timetable'), payload);
      setTimetable((prev) => upsertAppend(prev, { id: ref.id, ...payload }));
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const updateTimetableSlot: StudyDataContextValue['updateTimetableSlot'] = async (id, updates) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/timetable/${id}`;
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.subjectId !== undefined) clean.subjectId = updates.subjectId.slice(0, 128);
    if (updates.subjectName !== undefined) clean.subjectName = updates.subjectName.trim().slice(0, 80);
    if (updates.dayOfWeek !== undefined) clean.dayOfWeek = Math.min(6, Math.max(0, Math.floor(updates.dayOfWeek)));
    if (updates.startTime !== undefined) clean.startTime = updates.startTime.slice(0, 8);
    if (updates.endTime !== undefined) clean.endTime = updates.endTime.slice(0, 8);
    if (updates.room !== undefined) clean.room = updates.room.trim().slice(0, 60);
    if (updates.teacher !== undefined) clean.teacher = updates.teacher.trim().slice(0, 80);
    if (updates.type !== undefined) clean.type = updates.type;
    if (updates.color !== undefined) clean.color = updates.color.slice(0, 16);
    try {
      await updateDoc(doc(db, 'users', ownerId, 'timetable', id), clean);
      setTimetable((prev) => prev.map((t) => (t.id === id ? { ...t, ...updates } : t)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteTimetableSlot: StudyDataContextValue['deleteTimetableSlot'] = async (id) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/timetable/${id}`;
    try {
      await deleteDoc(doc(db, 'users', ownerId, 'timetable', id));
      setTimetable((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Attendance
  const logAttendance: StudyDataContextValue['logAttendance'] = async (subjectId, date, status, note = '') => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/attendance`;
    const batch = writeBatch(db);
    const recRef = doc(collection(db, 'users', ownerId, 'attendance'));
    const payload = {
      ownerId,
      subjectId: subjectId.slice(0, 128),
      date: date.slice(0, 16),
      status,
      note: note.trim().slice(0, 240),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(recRef, payload);
    if (status === 'present' || status === 'absent') {
      batch.update(doc(db, 'users', ownerId, 'subjects', subjectId), {
        totalClasses: increment(1),
        ...(status === 'present' ? { attendedClasses: increment(1) } : {}),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      setAttendance((prev) => upsertPrepend(prev, { id: recRef.id, ...payload }));
      if (status === 'present' || status === 'absent') {
        setSubjects((prev) =>
          prev.map((s) =>
            s.id === subjectId
              ? {
                  ...s,
                  totalClasses: s.totalClasses + 1,
                  attendedClasses: s.attendedClasses + (status === 'present' ? 1 : 0),
                }
              : s,
          ),
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const deleteAttendance: StudyDataContextValue['deleteAttendance'] = async (record) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/attendance/${record.id}`;
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', ownerId, 'attendance', record.id));
    if (record.status === 'present' || record.status === 'absent') {
      const sub = subjects.find((s) => s.id === record.subjectId);
      if (sub) {
        const subjectUpdate: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (sub.totalClasses > 0) {
          subjectUpdate.totalClasses = increment(-1);
        }
        if (record.status === 'present' && sub.attendedClasses > 0) {
          subjectUpdate.attendedClasses = increment(-1);
        }
        batch.update(doc(db, 'users', ownerId, 'subjects', record.subjectId), subjectUpdate);
      }
    }
    try {
      await batch.commit();
      setAttendance((prev) => prev.filter((a) => a.id !== record.id));
      if (record.status === 'present' || record.status === 'absent') {
        setSubjects((prev) =>
          prev.map((s) =>
            s.id === record.subjectId
              ? {
                  ...s,
                  totalClasses: Math.max(0, s.totalClasses - 1),
                  attendedClasses: Math.max(0, s.attendedClasses - (record.status === 'present' ? 1 : 0)),
                }
              : s,
          ),
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Tasks
  const addTask: StudyDataContextValue['addTask'] = async (input) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/tasks`;
    const payload = {
      ownerId,
      subjectId: (input.subjectId || '').slice(0, 128),
      title: input.title.trim().slice(0, 140),
      description: (input.description || '').trim().slice(0, 1000),
      kind: input.kind,
      status: input.status,
      priority: input.priority,
      dueDate: (input.dueDate || '').slice(0, 16),
      progress: Math.min(100, Math.max(0, Number(input.progress) || 0)),
      attachmentName: (input.attachmentName || '').trim().slice(0, 140),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'users', ownerId, 'tasks'), payload);
      setTasks((prev) => upsertPrepend(prev, { id: ref.id, ...payload }));
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const updateTask: StudyDataContextValue['updateTask'] = async (id, updates) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/tasks/${id}`;
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.subjectId !== undefined) clean.subjectId = updates.subjectId.slice(0, 128);
    if (updates.title !== undefined) clean.title = updates.title.trim().slice(0, 140);
    if (updates.description !== undefined) clean.description = updates.description.trim().slice(0, 1000);
    if (updates.kind !== undefined) clean.kind = updates.kind;
    if (updates.status !== undefined) clean.status = updates.status;
    if (updates.priority !== undefined) clean.priority = updates.priority;
    if (updates.dueDate !== undefined) clean.dueDate = updates.dueDate.slice(0, 16);
    if (updates.progress !== undefined) clean.progress = Math.min(100, Math.max(0, Number(updates.progress) || 0));
    if (updates.attachmentName !== undefined) clean.attachmentName = updates.attachmentName.trim().slice(0, 140);
    try {
      await updateDoc(doc(db, 'users', ownerId, 'tasks', id), clean);
      setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...updates } : t)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteTask: StudyDataContextValue['deleteTask'] = async (id) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/tasks/${id}`;
    try {
      await deleteDoc(doc(db, 'users', ownerId, 'tasks', id));
      setTasks((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Notes
  const addNote: StudyDataContextValue['addNote'] = async (input) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/notes`;
    const payload = {
      ownerId,
      subjectId: (input.subjectId || '').slice(0, 128),
      title: input.title.trim().slice(0, 160) || 'Untitled note',
      content: (input.content || '').slice(0, 40000),
      tags: (input.tags || []).slice(0, 10).map((t) => t.trim().slice(0, 32)).filter(Boolean),
      pinned: Boolean(input.pinned),
      favorite: Boolean(input.favorite),
      archived: Boolean(input.archived),
      attachmentNames: (input.attachmentNames || []).slice(0, 5).map((n) => n.slice(0, 140)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'users', ownerId, 'notes'), payload);
      setNotes((prev) => upsertPrepend(prev, { id: ref.id, ...payload }));
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const updateNote: StudyDataContextValue['updateNote'] = async (id, updates) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/notes/${id}`;
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.subjectId !== undefined) clean.subjectId = updates.subjectId.slice(0, 128);
    if (updates.title !== undefined) clean.title = updates.title.trim().slice(0, 160) || 'Untitled note';
    if (updates.content !== undefined) clean.content = updates.content.slice(0, 40000);
    if (updates.tags !== undefined) clean.tags = updates.tags.slice(0, 10).map((t) => t.trim().slice(0, 32)).filter(Boolean);
    if (updates.pinned !== undefined) clean.pinned = Boolean(updates.pinned);
    if (updates.favorite !== undefined) clean.favorite = Boolean(updates.favorite);
    if (updates.archived !== undefined) clean.archived = Boolean(updates.archived);
    if (updates.attachmentNames !== undefined) clean.attachmentNames = updates.attachmentNames.slice(0, 5).map((n) => n.slice(0, 140));
    try {
      await updateDoc(doc(db, 'users', ownerId, 'notes', id), clean);
      setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, ...updates } : n)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteNote: StudyDataContextValue['deleteNote'] = async (id) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/notes/${id}`;
    try {
      await deleteDoc(doc(db, 'users', ownerId, 'notes', id));
      setNotes((prev) => prev.filter((n) => n.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Exams
  const addExam: StudyDataContextValue['addExam'] = async (input) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/exams`;
    const payload = {
      ownerId,
      subjectId: (input.subjectId || '').slice(0, 128),
      title: input.title.trim().slice(0, 120),
      examType: input.examType,
      date: input.date.slice(0, 16),
      time: (input.time || '').slice(0, 20),
      room: (input.room || '').trim().slice(0, 60),
      syllabus: (input.syllabus || '').trim().slice(0, 1000),
      topics: (input.topics || []).slice(0, 40).map((t) => ({
        id: String(t.id).slice(0, 40),
        title: String(t.title).trim().slice(0, 120),
        status: t.status,
      })),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'users', ownerId, 'exams'), payload);
      setExams((prev) => upsertAppend(prev, { id: ref.id, ...payload }));
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const updateExam: StudyDataContextValue['updateExam'] = async (id, updates) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/exams/${id}`;
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.subjectId !== undefined) clean.subjectId = updates.subjectId.slice(0, 128);
    if (updates.title !== undefined) clean.title = updates.title.trim().slice(0, 120);
    if (updates.examType !== undefined) clean.examType = updates.examType;
    if (updates.date !== undefined) clean.date = updates.date.slice(0, 16);
    if (updates.time !== undefined) clean.time = updates.time.slice(0, 20);
    if (updates.room !== undefined) clean.room = updates.room.trim().slice(0, 60);
    if (updates.syllabus !== undefined) clean.syllabus = updates.syllabus.trim().slice(0, 1000);
    if (updates.topics !== undefined) {
      clean.topics = updates.topics.slice(0, 40).map((t: ExamTopic) => ({
        id: String(t.id).slice(0, 40),
        title: String(t.title).trim().slice(0, 120),
        status: t.status,
      }));
    }
    try {
      await updateDoc(doc(db, 'users', ownerId, 'exams', id), clean);
      setExams((prev) => prev.map((e) => (e.id === id ? { ...e, ...updates } : e)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteExam: StudyDataContextValue['deleteExam'] = async (id) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/exams/${id}`;
    try {
      await deleteDoc(doc(db, 'users', ownerId, 'exams', id));
      setExams((prev) => prev.filter((e) => e.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Study Plans
  const addStudyPlan: StudyDataContextValue['addStudyPlan'] = async (input) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/studyPlans`;
    const payload = {
      ownerId,
      subjectId: (input.subjectId || '').slice(0, 128),
      subjectName: (input.subjectName || 'General').slice(0, 80),
      title: input.title.trim().slice(0, 140),
      date: input.date.slice(0, 16),
      startTime: input.startTime.slice(0, 10),
      durationMins: Math.min(480, Math.max(5, Math.floor(input.durationMins))),
      priority: input.priority as PriorityLevel,
      completed: Boolean(input.completed),
      source: input.source,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'users', ownerId, 'studyPlans'), payload);
      setStudyPlans((prev) => upsertAppend(prev, { id: ref.id, ...payload }));
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const updateStudyPlan: StudyDataContextValue['updateStudyPlan'] = async (id, updates) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/studyPlans/${id}`;
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.title !== undefined) clean.title = updates.title.trim().slice(0, 140);
    if (updates.date !== undefined) clean.date = updates.date.slice(0, 16);
    if (updates.startTime !== undefined) clean.startTime = updates.startTime.slice(0, 10);
    if (updates.durationMins !== undefined) clean.durationMins = Math.min(480, Math.max(5, Math.floor(updates.durationMins)));
    if (updates.priority !== undefined) clean.priority = updates.priority;
    if (updates.completed !== undefined) clean.completed = Boolean(updates.completed);
    try {
      await updateDoc(doc(db, 'users', ownerId, 'studyPlans', id), clean);
      setStudyPlans((prev) => prev.map((p) => (p.id === id ? { ...p, ...updates } : p)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteStudyPlan: StudyDataContextValue['deleteStudyPlan'] = async (id) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/studyPlans/${id}`;
    try {
      await deleteDoc(doc(db, 'users', ownerId, 'studyPlans', id));
      setStudyPlans((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Focus Sessions
  const logFocusSession: StudyDataContextValue['logFocusSession'] = async (input) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/focusSessions`;
    const payload = {
      ownerId,
      subjectId: (input.subjectId || '').slice(0, 128),
      subjectName: (input.subjectName || 'General').slice(0, 80),
      mode: input.mode,
      durationMins: Math.min(240, Math.max(1, Math.floor(input.durationMins))),
      date: todayISO(),
      note: (input.note || '').trim().slice(0, 200),
      createdAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'users', ownerId, 'focusSessions'), payload);
      setFocusSessions((prev) => upsertPrepend(prev, { id: ref.id, ...payload }));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  // Flashcards
  const addFlashcard: StudyDataContextValue['addFlashcard'] = async (input) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/flashcards`;
    const payload = {
      ownerId,
      subjectId: (input.subjectId || '').slice(0, 128),
      front: input.front.trim().slice(0, 500),
      back: input.back.trim().slice(0, 1500),
      mastery: input.mastery || 'new',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'users', ownerId, 'flashcards'), payload);
      setFlashcards((prev) => upsertPrepend(prev, { id: ref.id, ...payload }));
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const addFlashcardsBatch: StudyDataContextValue['addFlashcardsBatch'] = async (subjectId, cards) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/flashcards`;
    const validCards = cards
      .slice(0, 20)
      .map((c) => ({ front: c.front.trim().slice(0, 500), back: c.back.trim().slice(0, 1500) }))
      .filter((c) => c.front.length > 0 && c.back.length > 0);
    if (validCards.length === 0) return;

    const batch = writeBatch(db);
    const created: Flashcard[] = [];
    for (const c of validCards) {
      const ref = doc(collection(db, 'users', ownerId, 'flashcards'));
      const payload = {
        ownerId,
        subjectId: (subjectId || '').slice(0, 128),
        front: c.front,
        back: c.back,
        mastery: 'new' as const,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(ref, payload);
      created.push({ id: ref.id, ...payload });
    }
    try {
      await batch.commit();
      setFlashcards((prev) => upsertPrependMany(prev, created));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const updateFlashcard: StudyDataContextValue['updateFlashcard'] = async (id, updates) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/flashcards/${id}`;
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.front !== undefined) clean.front = updates.front.trim().slice(0, 500);
    if (updates.back !== undefined) clean.back = updates.back.trim().slice(0, 1500);
    if (updates.mastery !== undefined) clean.mastery = updates.mastery;
    try {
      await updateDoc(doc(db, 'users', ownerId, 'flashcards', id), clean);
      setFlashcards((prev) => prev.map((c) => (c.id === id ? { ...c, ...updates } : c)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteFlashcard: StudyDataContextValue['deleteFlashcard'] = async (id) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/flashcards/${id}`;
    try {
      await deleteDoc(doc(db, 'users', ownerId, 'flashcards', id));
      setFlashcards((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Quizzes
  const logQuizAttempt: StudyDataContextValue['logQuizAttempt'] = async (input) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/quizzes`;
    const payload = {
      ownerId,
      subjectId: (input.subjectId || '').slice(0, 128),
      title: input.title.trim().slice(0, 140),
      score: Math.min(100, Math.max(0, Math.round(input.score))),
      totalQuestions: Math.min(50, Math.max(1, Math.floor(input.totalQuestions))),
      correctAnswers: Math.min(50, Math.max(0, Math.floor(input.correctAnswers))),
      createdAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'users', ownerId, 'quizzes'), payload);
      setQuizzes((prev) => upsertPrepend(prev, { id: ref.id, ...payload }));
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  // AI Conversations
  const createConversation: StudyDataContextValue['createConversation'] = async (input) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/aiConversations`;
    const payload = {
      ownerId,
      title: input.title.trim().slice(0, 120) || 'New conversation',
      subjectId: (input.subjectId || '').slice(0, 128),
      style: input.style,
      sourceTitle: (input.sourceTitle || '').trim().slice(0, 160),
      sourceText: (input.sourceText || '').slice(0, 30000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      const ref = await addDoc(collection(db, 'users', ownerId, 'aiConversations'), payload);
      setAiConversations((prev) => upsertPrepend(prev, { id: ref.id, ...payload }));
      return ref.id;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const updateConversation: StudyDataContextValue['updateConversation'] = async (id, updates) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/aiConversations/${id}`;
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.title !== undefined) clean.title = updates.title.trim().slice(0, 120) || 'Conversation';
    if (updates.subjectId !== undefined) clean.subjectId = updates.subjectId.slice(0, 128);
    if (updates.style !== undefined) clean.style = updates.style;
    if (updates.sourceTitle !== undefined) clean.sourceTitle = updates.sourceTitle.trim().slice(0, 160);
    if (updates.sourceText !== undefined) clean.sourceText = updates.sourceText.slice(0, 30000);
    try {
      await updateDoc(doc(db, 'users', ownerId, 'aiConversations', id), clean);
      setAiConversations((prev) => prev.map((c) => (c.id === id ? { ...c, ...updates } : c)));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteConversation: StudyDataContextValue['deleteConversation'] = async (id) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/aiConversations/${id}`;
    try {
      const msgsRef = collection(db, 'users', ownerId, 'aiConversations', id, 'messages');
      while (true) {
        const snap = await getDocs(query(msgsRef, limit(400)));
        if (snap.empty) break;
        const msgBatch = writeBatch(db);
        snap.docs.forEach((d) => msgBatch.delete(d.ref));
        await msgBatch.commit();
        if (snap.size < 400) break;
      }
      await deleteDoc(doc(db, 'users', ownerId, 'aiConversations', id));
      setAiConversations((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const loadMessages: StudyDataContextValue['loadMessages'] = async (convId) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/aiConversations/${convId}/messages`;
    try {
      const q = query(collection(db, 'users', ownerId, 'aiConversations', convId, 'messages'), orderBy('createdAt', 'asc'), limit(100));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AIMessage, 'id'>) }));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  };

  const saveMessage: StudyDataContextValue['saveMessage'] = async (convId, input) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/aiConversations/${convId}/messages`;
    const msgRef = doc(collection(db, 'users', ownerId, 'aiConversations', convId, 'messages'));
    const payload = {
      ownerId,
      role: input.role,
      content: input.content.slice(0, 20000),
      isSourceBased: Boolean(input.isSourceBased),
      style: (input.style || 'simple').slice(0, 32),
      createdAt: serverTimestamp(),
    };
    const batch = writeBatch(db);
    batch.set(msgRef, payload);
    batch.update(doc(db, 'users', ownerId, 'aiConversations', convId), { updatedAt: serverTimestamp() });
    try {
      await batch.commit();
      return { id: msgRef.id, ...payload };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const clearMessages: StudyDataContextValue['clearMessages'] = async (convId) => {
    const ownerId = requireUid();
    const path = `users/${ownerId}/aiConversations/${convId}/messages`;
    try {
      const snap = await getDocs(query(collection(db, 'users', ownerId, 'aiConversations', convId, 'messages'), limit(100)));
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // Explicit user-triggered starter pack (<= 10 docs)
  const seedStarterSemester = async () => {
    const ownerId = requireUid();
    const batch = writeBatch(db);

    const dsRef = doc(collection(db, 'users', ownerId, 'subjects'));
    const dbRef = doc(collection(db, 'users', ownerId, 'subjects'));
    const osRef = doc(collection(db, 'users', ownerId, 'subjects'));
    const dow = new Date().getDay();
    const today = todayISO();

    batch.set(dsRef, {
      ownerId,
      name: 'Data Structures & Algorithms',
      code: 'CS301',
      teacher: 'Dr. Ananya Rao',
      semester: 'Semester 3',
      credits: 4,
      color: '#7C5CFF',
      icon: 'code',
      description: 'Arrays, linked lists, trees, graphs, sorting, and complexity analysis.',
      totalClasses: 24,
      attendedClasses: 21,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(dbRef, {
      ownerId,
      name: 'Database Management Systems',
      code: 'CS302',
      teacher: 'Prof. Vikram Menon',
      semester: 'Semester 3',
      credits: 4,
      color: '#2DD4BF',
      icon: 'database',
      description: 'ER modeling, relational algebra, SQL, normalization, and transactions.',
      totalClasses: 20,
      attendedClasses: 14,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(osRef, {
      ownerId,
      name: 'Operating Systems',
      code: 'CS303',
      teacher: 'Dr. Meera Kulkarni',
      semester: 'Semester 3',
      credits: 3,
      color: '#F5B942',
      icon: 'cpu',
      description: 'Process scheduling, synchronization, deadlocks, memory, and file systems.',
      totalClasses: 18,
      attendedClasses: 16,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Today's timetable
    batch.set(doc(collection(db, 'users', ownerId, 'timetable')), {
      ownerId,
      subjectId: dsRef.id,
      subjectName: 'Data Structures & Algorithms',
      dayOfWeek: dow,
      startTime: '09:30',
      endTime: '10:30',
      room: 'Room 204',
      teacher: 'Dr. Ananya Rao',
      type: 'lecture',
      color: '#7C5CFF',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'users', ownerId, 'timetable')), {
      ownerId,
      subjectId: dbRef.id,
      subjectName: 'Database Management Systems',
      dayOfWeek: dow,
      startTime: '11:00',
      endTime: '12:30',
      room: 'SQL Lab 2',
      teacher: 'Prof. Vikram Menon',
      type: 'lab',
      color: '#2DD4BF',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Assignments
    batch.set(doc(collection(db, 'users', ownerId, 'tasks')), {
      ownerId,
      subjectId: dsRef.id,
      title: 'Binary Search Tree Lab Implementation',
      description: 'Implement insert, delete, and level-order traversal with time complexity notes.',
      kind: 'assignment',
      status: 'in_progress',
      priority: 'high',
      dueDate: format(addDays(new Date(), 3), 'yyyy-MM-dd'),
      progress: 55,
      attachmentName: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(collection(db, 'users', ownerId, 'tasks')), {
      ownerId,
      subjectId: dbRef.id,
      title: 'Normalization Worksheet (1NF to BCNF)',
      description: 'Decompose the university enrollment relation and verify lossless joins.',
      kind: 'assignment',
      status: 'not_started',
      priority: 'urgent',
      dueDate: format(addDays(new Date(), 1), 'yyyy-MM-dd'),
      progress: 10,
      attachmentName: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Exam
    batch.set(doc(collection(db, 'users', ownerId, 'exams')), {
      ownerId,
      subjectId: osRef.id,
      title: 'Operating Systems Midterm',
      examType: 'midterm',
      date: format(addDays(new Date(), 12), 'yyyy-MM-dd'),
      time: '10:00',
      room: 'Exam Hall B',
      syllabus: 'Units 1–3: Process lifecycle, CPU scheduling, Semaphores, Deadlocks.',
      topics: [
        { id: 't1', title: 'Process States & PCB', status: 'completed' },
        { id: 't2', title: 'CPU Scheduling Algorithms', status: 'revised' },
        { id: 't3', title: 'Producer-Consumer & Semaphores', status: 'learning' },
        { id: 't4', title: "Banker's Algorithm for Deadlocks", status: 'not_started' },
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Note
    batch.set(doc(collection(db, 'users', ownerId, 'notes')), {
      ownerId,
      subjectId: dbRef.id,
      title: 'ACID Properties Quick Revision',
      content: '# ACID Properties in DBMS\n\n- **Atomicity**: All operations in a transaction succeed or none take effect.\n- **Consistency**: Transactions move the database from one valid state to another.\n- **Isolation**: Concurrent transactions execute without interfering with each other.\n- **Durability**: Committed changes persist even after a crash.\n\n### Exam Checklist\n- [x] Understand write-ahead logging\n- [ ] Review serializability conflict graphs',
      tags: ['dbms', 'transactions', 'midterm'],
      pinned: true,
      favorite: true,
      archived: false,
      attachmentNames: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Focus session
    batch.set(doc(collection(db, 'users', ownerId, 'focusSessions')), {
      ownerId,
      subjectId: dsRef.id,
      subjectName: 'Data Structures & Algorithms',
      mode: 'pomodoro_25',
      durationMins: 25,
      date: today,
      note: 'Reviewed AVL rotations',
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      await refreshAll();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${ownerId}`);
    }
  };

  return (
    <StudyDataContext.Provider
      value={{
        loading,
        error,
        subjects,
        timetable,
        attendance,
        tasks,
        notes,
        exams,
        studyPlans,
        focusSessions,
        flashcards,
        quizzes,
        aiConversations,
        refreshAll,
        addSubject,
        updateSubject,
        deleteSubject,
        addTimetableSlot,
        updateTimetableSlot,
        deleteTimetableSlot,
        logAttendance,
        deleteAttendance,
        addTask,
        updateTask,
        deleteTask,
        addNote,
        updateNote,
        deleteNote,
        addExam,
        updateExam,
        deleteExam,
        addStudyPlan,
        updateStudyPlan,
        deleteStudyPlan,
        logFocusSession,
        addFlashcard,
        addFlashcardsBatch,
        updateFlashcard,
        deleteFlashcard,
        logQuizAttempt,
        createConversation,
        updateConversation,
        deleteConversation,
        loadMessages,
        saveMessage,
        clearMessages,
        seedStarterSemester,
      }}
    >
      {children}
    </StudyDataContext.Provider>
  );
}

export function useStudyData() {
  const ctx = useContext(StudyDataContext);
  if (!ctx) throw new Error('useStudyData must be used within StudyDataProvider');
  return ctx;
}
