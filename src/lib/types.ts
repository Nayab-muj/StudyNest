export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  college: string;
  course: string;
  semester: string;
  academicYear: string;
  attendanceTarget: number;
  dailyStudyGoalMins: number;
  studyStyle: string;
  preferredTime: string;
  goals: string;
  onboardingCompleted: boolean;
  hiddenWidgets: string[];
  widgetOrder: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Subject {
  id: string;
  ownerId: string;
  name: string;
  code: string;
  teacher: string;
  semester: string;
  credits: number;
  color: string;
  icon: string;
  description: string;
  totalClasses: number;
  attendedClasses: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ClassType = 'lecture' | 'lab' | 'tutorial' | 'seminar';

export interface TimetableSlot {
  id: string;
  ownerId: string;
  subjectId: string;
  subjectName: string;
  dayOfWeek: number; // 0 = Sunday, 1 = Monday ... 6 = Saturday
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  room: string;
  teacher: string;
  type: ClassType;
  color: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AttendanceStatus = 'present' | 'absent' | 'cancelled';

export interface AttendanceRecord {
  id: string;
  ownerId: string;
  subjectId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  note: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type TaskKind = 'assignment' | 'task' | 'project';
export type TaskStatus = 'not_started' | 'in_progress' | 'completed';
export type PriorityLevel = 'low' | 'medium' | 'high' | 'urgent';

export interface TaskItem {
  id: string;
  ownerId: string;
  subjectId: string;
  title: string;
  description: string;
  kind: TaskKind;
  status: TaskStatus;
  priority: PriorityLevel;
  dueDate: string; // YYYY-MM-DD or ''
  progress: number;
  attachmentName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NoteItem {
  id: string;
  ownerId: string;
  subjectId: string;
  title: string;
  content: string;
  tags: string[];
  pinned: boolean;
  favorite: boolean;
  archived: boolean;
  attachmentNames: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ExamType = 'midterm' | 'final' | 'quiz' | 'practical' | 'viva';
export type TopicStatus = 'not_started' | 'learning' | 'revised' | 'completed';

export interface ExamTopic {
  id: string;
  title: string;
  status: TopicStatus;
}

export interface ExamItem {
  id: string;
  ownerId: string;
  subjectId: string;
  title: string;
  examType: ExamType;
  date: string; // YYYY-MM-DD
  time: string;
  room: string;
  syllabus: string;
  topics: ExamTopic[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudyPlanItem {
  id: string;
  ownerId: string;
  subjectId: string;
  subjectName: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  durationMins: number;
  priority: PriorityLevel;
  completed: boolean;
  source: 'manual' | 'smart';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type FocusMode = 'pomodoro_25' | 'deep_50' | 'custom';

export interface FocusSession {
  id: string;
  ownerId: string;
  subjectId: string;
  subjectName: string;
  mode: FocusMode;
  durationMins: number;
  date: string; // YYYY-MM-DD
  note: string;
  createdAt?: unknown;
}

export type FlashcardMastery = 'new' | 'learning' | 'mastered';

export interface Flashcard {
  id: string;
  ownerId: string;
  subjectId: string;
  front: string;
  back: string;
  mastery: FlashcardMastery;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QuizAttempt {
  id: string;
  ownerId: string;
  subjectId: string;
  title: string;
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  createdAt?: unknown;
}

export type ExplanationStyle = 'beginner' | 'simple' | 'detailed' | 'exam_ready' | 'step_by_step';

export interface AIConversation {
  id: string;
  ownerId: string;
  title: string;
  subjectId: string;
  style: ExplanationStyle;
  sourceTitle: string;
  sourceText: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AIMessage {
  id: string;
  ownerId: string;
  role: 'user' | 'assistant';
  content: string;
  isSourceBased: boolean;
  style: string;
  createdAt?: unknown;
}

export const SUBJECT_COLORS = [
  '#7C5CFF',
  '#2DD4BF',
  '#F5B942',
  '#FF6B6B',
  '#3B82F6',
  '#10B981',
  '#EC4899',
  '#6366F1',
];

export const COURSE_OPTIONS = [
  'BCA',
  'BBA',
  'BSc',
  'BA',
  'BCom',
  'B.Tech / Engineering',
  'MCA',
  'MBA',
  'Custom',
];

export const DEFAULT_WIDGET_ORDER = [
  'today_classes',
  'attendance_overview',
  'pending_assignments',
  'upcoming_exams',
  'weekly_study',
  'daily_goals',
  'recent_activity',
  'priorities',
];

export const WIDGET_LABELS: Record<string, string> = {
  today_classes: "Today's Timetable",
  attendance_overview: 'Attendance Overview',
  pending_assignments: 'Pending Assignments',
  upcoming_exams: 'Upcoming Exams',
  weekly_study: 'Weekly Study Hours',
  daily_goals: 'Daily Focus & Goals',
  recent_activity: 'Recent Activity',
  priorities: "Today's Priorities",
};
