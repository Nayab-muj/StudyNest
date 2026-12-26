import { addDays, format } from 'date-fns';
import type { ExamItem, PriorityLevel, StudyPlanItem, Subject, TaskItem, TimetableSlot } from './types';
import { daysUntil, timeToMinutes } from './utils';

export interface SuggestedStudyBlock {
  subjectId: string;
  subjectName: string;
  title: string;
  date: string;
  startTime: string;
  durationMins: number;
  priority: PriorityLevel;
}

interface OccupiedRange {
  start: number;
  end: number;
}

function findNonOverlappingSlot(
  occupied: OccupiedRange[],
  preferredStartMin: number,
  durationMins: number,
): string | null {
  const candidates = [
    preferredStartMin,
    18 * 60,
    16 * 60,
    19 * 60 + 30,
    14 * 60,
    9 * 60,
    10 * 60 + 30,
    20 * 60 + 30,
    8 * 60,
  ];
  for (const start of candidates) {
    if (start < 7 * 60 || start + durationMins > 23 * 60) continue;
    const end = start + durationMins;
    const overlaps = occupied.some((r) => start < r.end && end > r.start);
    if (!overlaps) {
      const h = Math.floor(start / 60);
      const m = start % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
  }
  // Scan 30-min grid fallback
  for (let start = 7 * 60; start + durationMins <= 22 * 60 + 30; start += 30) {
    const end = start + durationMins;
    const overlaps = occupied.some((r) => start < r.end && end > r.start);
    if (!overlaps) {
      const h = Math.floor(start / 60);
      const m = start % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
  }
  return null;
}

/**
 * Generates non-overlapping smart study suggestions over the next 3 days
 * based on upcoming exams, incomplete syllabus topics, pending assignments,
 * timetable class blocks, and existing study plans.
 */
export function generateSmartStudyPlan(params: {
  subjects: Subject[];
  exams: ExamItem[];
  tasks: TaskItem[];
  timetable: TimetableSlot[];
  existingPlans: StudyPlanItem[];
  preferredTime: string;
}): SuggestedStudyBlock[] {
  const { subjects, exams, tasks, timetable, existingPlans, preferredTime } = params;
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  const preferredStartMap: Record<string, number> = {
    morning: 8 * 60 + 30,
    afternoon: 14 * 60 + 30,
    evening: 18 * 60,
    night: 20 * 60,
  };
  const baseStart = preferredStartMap[preferredTime.toLowerCase()] ?? 18 * 60;

  // Build work queue sorted by urgency
  const queue: Array<{
    subjectId: string;
    subjectName: string;
    title: string;
    durationMins: number;
    priority: PriorityLevel;
    score: number;
  }> = [];

  for (const exam of exams) {
    const d = daysUntil(exam.date);
    if (d < 0 || d > 45) continue;
    const subjectName = subjectMap.get(exam.subjectId)?.name || 'General';
    const pendingTopics = (exam.topics || []).filter((t) => t.status !== 'completed');
    if (pendingTopics.length > 0) {
      for (const topic of pendingTopics.slice(0, 2)) {
        queue.push({
          subjectId: exam.subjectId,
          subjectName,
          title: `Revise: ${topic.title} (${exam.title})`,
          durationMins: d <= 7 ? 60 : 45,
          priority: d <= 5 ? 'urgent' : d <= 14 ? 'high' : 'medium',
          score: 100 - Math.min(d, 45),
        });
      }
    } else {
      queue.push({
        subjectId: exam.subjectId,
        subjectName,
        title: `Practice paper: ${exam.title}`,
        durationMins: 60,
        priority: d <= 7 ? 'urgent' : 'high',
        score: 90 - Math.min(d, 45),
      });
    }
  }

  for (const task of tasks) {
    if (task.status === 'completed') continue;
    const d = task.dueDate ? daysUntil(task.dueDate) : 14;
    const subjectName = subjectMap.get(task.subjectId)?.name || 'General';
    const pBoost = task.priority === 'urgent' ? 40 : task.priority === 'high' ? 25 : task.priority === 'medium' ? 10 : 0;
    queue.push({
      subjectId: task.subjectId,
      subjectName,
      title: `Work on: ${task.title}`,
      durationMins: task.priority === 'urgent' ? 60 : 45,
      priority: d <= 2 ? 'urgent' : task.priority,
      score: 60 + pBoost - Math.min(Math.max(d, -10), 30),
    });
  }

  // Fallback review blocks if user has subjects but no pending exams/tasks
  if (queue.length === 0) {
    for (const sub of subjects.slice(0, 3)) {
      queue.push({
        subjectId: sub.id,
        subjectName: sub.name,
        title: `Core concept review: ${sub.name}`,
        durationMins: 45,
        priority: 'medium',
        score: 40,
      });
    }
  }

  queue.sort((a, b) => b.score - a.score);

  const suggestions: SuggestedStudyBlock[] = [];
  const today = new Date();
  let queueIdx = 0;

  for (let dayOffset = 0; dayOffset < 3 && queueIdx < queue.length; dayOffset++) {
    const targetDate = addDays(today, dayOffset);
    const dateStr = format(targetDate, 'yyyy-MM-dd');
    const dow = targetDate.getDay();

    const occupied: OccupiedRange[] = [];
    for (const cls of timetable.filter((c) => c.dayOfWeek === dow)) {
      occupied.push({
        start: timeToMinutes(cls.startTime) - 10,
        end: timeToMinutes(cls.endTime) + 10,
      });
    }
    for (const plan of existingPlans.filter((p) => p.date === dateStr)) {
      occupied.push({
        start: timeToMinutes(plan.startTime),
        end: timeToMinutes(plan.startTime) + plan.durationMins,
      });
    }

    // Suggest up to 2 focused blocks per day
    for (let slotCount = 0; slotCount < 2 && queueIdx < queue.length; slotCount++) {
      const item = queue[queueIdx];
      const startTime = findNonOverlappingSlot(occupied, baseStart, item.durationMins);
      if (!startTime) break;
      const startMin = timeToMinutes(startTime);
      occupied.push({ start: startMin, end: startMin + item.durationMins + 15 });
      suggestions.push({
        subjectId: item.subjectId,
        subjectName: item.subjectName,
        title: item.title.slice(0, 130),
        date: dateStr,
        startTime,
        durationMins: item.durationMins,
        priority: item.priority,
      });
      queueIdx += 1;
    }
  }

  return suggestions;
}
