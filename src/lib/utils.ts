import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import type { ExamItem, PriorityLevel } from './types';

export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd');
}

export function formatReadableDate(iso: string): string {
  if (!iso) return 'No date';
  try {
    return format(parseISO(iso), 'MMM d, yyyy');
  } catch {
    return iso;
  }
}

export function daysUntil(iso: string): number {
  if (!iso) return 9999;
  try {
    return differenceInCalendarDays(parseISO(iso), new Date());
  } catch {
    return 9999;
  }
}

export function timeToMinutes(hhmm: string): number {
  const parts = hhmm.split(':');
  const h = Number(parts[0]) || 0;
  const m = Number(parts[1]) || 0;
  return h * 60 + m;
}

export function formatTime12h(hhmm: string): string {
  if (!hhmm || !hhmm.includes(':')) return hhmm;
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export interface AttendanceStats {
  percentage: number;
  state: 'healthy' | 'attention' | 'critical';
  stateLabel: string;
  classesNeeded: number;
  canMiss: number;
}

export function calculateAttendance(
  attended: number,
  total: number,
  targetPercent: number,
): AttendanceStats {
  const target = Math.min(100, Math.max(1, targetPercent));
  const targetRatio = target / 100;
  if (total <= 0) {
    return {
      percentage: 100,
      state: 'healthy',
      stateLabel: 'No classes yet',
      classesNeeded: 0,
      canMiss: 0,
    };
  }
  const percentage = Math.round((attended / total) * 1000) / 10;

  let classesNeeded = 0;
  let canMiss = 0;

  if (percentage < target) {
    if (targetRatio >= 1) {
      classesNeeded = 0;
    } else {
      // (attended + x) / (total + x) >= targetRatio
      // attended + x >= targetRatio*total + targetRatio*x
      // x*(1 - targetRatio) >= targetRatio*total - attended
      classesNeeded = Math.max(0, Math.ceil((targetRatio * total - attended) / (1 - targetRatio)));
    }
  } else {
    // attended / (total + x) >= targetRatio
    // x <= attended/targetRatio - total
    canMiss = Math.max(0, Math.floor(attended / targetRatio - total));
  }

  let state: 'healthy' | 'attention' | 'critical' = 'healthy';
  let stateLabel = 'Healthy';
  if (percentage < Math.max(50, target - 10)) {
    state = 'critical';
    stateLabel = 'Critical';
  } else if (percentage < target) {
    state = 'attention';
    stateLabel = 'Needs Attention';
  }

  return { percentage, state, stateLabel, classesNeeded, canMiss };
}

export function getExamPrepPercentage(exam: ExamItem): number {
  if (!exam.topics || exam.topics.length === 0) return 0;
  const weights: Record<string, number> = {
    not_started: 0,
    learning: 0.4,
    revised: 0.75,
    completed: 1,
  };
  const sum = exam.topics.reduce((acc, t) => acc + (weights[t.status] || 0), 0);
  return Math.round((sum / exam.topics.length) * 100);
}

export function priorityLabel(p: PriorityLevel): string {
  return p.charAt(0).toUpperCase() + p.slice(1);
}

export function priorityTextClass(p: PriorityLevel): string {
  switch (p) {
    case 'urgent':
      return 'text-[#FF6B6B] font-semibold';
    case 'high':
      return 'text-[#F5B942] font-semibold';
    case 'medium':
      return 'text-[#7C5CFF] font-medium';
    default:
      return 'text-slate-500 dark:text-slate-400';
  }
}

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DAY_NAMES_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function computeStreak(dates: string[]): number {
  if (dates.length === 0) return 0;
  const unique = new Set(dates);
  let streak = 0;
  const cursor = new Date();
  // Allow streak starting today or yesterday
  const todayStr = format(cursor, 'yyyy-MM-dd');
  if (!unique.has(todayStr)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (unique.has(format(cursor, 'yyyy-MM-dd'))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function safeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._\-\s]/g, '').slice(0, 140);
}
