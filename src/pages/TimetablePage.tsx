import { useMemo, useState, type FormEvent } from 'react';
import { Calendar, Plus, Trash2 } from 'lucide-react';
import { useStudyData } from '../context/StudyDataContext';
import { useToast } from '../context/ToastContext';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import type { ClassType } from '../lib/types';
import { DAY_NAMES, DAY_NAMES_FULL, formatTime12h, timeToMinutes } from '../lib/utils';

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export function TimetablePage() {
  const { subjects, timetable, addTimetableSlot, deleteTimetableSlot } = useStudyData();
  const { showToast } = useToast();

  const today = new Date();
  const todayDow = today.getDay();
  const nowMinutes = today.getHours() * 60 + today.getMinutes();

  const [view, setView] = useState<'weekly' | 'daily'>('weekly');
  const [selectedDay, setSelectedDay] = useState(todayDow);
  const [modalOpen, setModalOpen] = useState(false);

  const [subjectId, setSubjectId] = useState(subjects[0]?.id || '');
  const [subjectName, setSubjectName] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState(todayDow);
  const [startTime, setStartTime] = useState('09:30');
  const [endTime, setEndTime] = useState('10:30');
  const [room, setRoom] = useState('');
  const [teacher, setTeacher] = useState('');
  const [type, setType] = useState<ClassType>('lecture');

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    const linked = subjects.find((s) => s.id === subjectId);
    const label = linked?.name || subjectName.trim();
    if (!label) {
      showToast('Select a subject or enter a class name.', 'error');
      return;
    }
    try {
      await addTimetableSlot({
        subjectId: linked?.id || '',
        subjectName: label,
        dayOfWeek: Number(dayOfWeek),
        startTime,
        endTime,
        room,
        teacher: teacher || linked?.teacher || '',
        type,
        color: linked?.color || '#7C5CFF',
      });
      setModalOpen(false);
      setRoom('');
      setTeacher('');
      setSubjectName('');
      showToast('Class added to timetable.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save class.', 'error');
    }
  };

  const getSlotStatus = (day: number, start: string, end: string) => {
    if (day !== todayDow) return '';
    const s = timeToMinutes(start);
    const e = timeToMinutes(end);
    if (nowMinutes >= s && nowMinutes < e) return 'Current';
    if (nowMinutes < s) return 'Upcoming';
    return 'Completed';
  };

  const dailySlots = useMemo(
    () =>
      timetable
        .filter((s) => s.dayOfWeek === selectedDay)
        .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)),
    [timetable, selectedDay],
  );

  const nextClass = useMemo(() => {
    return timetable
      .filter((s) => s.dayOfWeek === todayDow && timeToMinutes(s.startTime) > nowMinutes)
      .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime))[0];
  }, [timetable, todayDow, nowMinutes]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B1020] dark:text-white">Timetable &amp; Scheduler</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {nextClass
              ? `Next class today: ${nextClass.subjectName} at ${formatTime12h(nextClass.startTime)}${nextClass.room ? ` (${nextClass.room})` : ''}`
              : 'No remaining classes scheduled today.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-[#151B35]">
            <button
              type="button"
              onClick={() => setView('weekly')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                view === 'weekly' ? 'bg-white dark:bg-[#0B1020] text-[#0B1020] dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Weekly
            </button>
            <button
              type="button"
              onClick={() => setView('daily')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium ${
                view === 'daily' ? 'bg-white dark:bg-[#0B1020] text-[#0B1020] dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Daily
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubjectId(subjects[0]?.id || '');
              setDayOfWeek(todayDow);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#7C5CFF] text-white text-xs font-semibold hover:bg-[#6A48F5]"
          >
            <Plus className="w-4 h-4" />
            Add class
          </button>
        </div>
      </div>

      {timetable.length === 0 ? (
        <EmptyState
          icon={<Calendar className="w-5 h-5" />}
          title="Your timetable is empty"
          description="Add recurring lectures, labs, and tutorials to track current and next classes automatically."
          action={
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="px-5 py-2.5 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5]"
            >
              Add first class
            </button>
          }
        />
      ) : view === 'weekly' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {WEEK_ORDER.map((day) => {
            const slots = timetable
              .filter((s) => s.dayOfWeek === day)
              .sort((a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime));
            const isToday = day === todayDow;
            return (
              <div
                key={day}
                className={`rounded-xl border p-3 min-h-[180px] ${
                  isToday
                    ? 'bg-white dark:bg-[#151B35] border-[#7C5CFF]/50'
                    : 'bg-white/70 dark:bg-[#151B35]/60 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
                  <span className={`text-xs font-bold ${isToday ? 'text-[#7C5CFF]' : 'text-slate-700 dark:text-slate-200'}`}>
                    {DAY_NAMES[day]}
                  </span>
                  {isToday && <span className="text-[10px] font-medium text-[#7C5CFF]">Today</span>}
                </div>
                {slots.length === 0 ? (
                  <p className="text-[11px] text-slate-400">Free day</p>
                ) : (
                  <div className="space-y-2">
                    {slots.map((slot) => {
                      const status = getSlotStatus(day, slot.startTime, slot.endTime);
                      return (
                        <div
                          key={slot.id}
                          className="group p-2.5 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200/80 dark:border-slate-800 relative"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: slot.color || '#7C5CFF' }}
                            />
                            <button
                              type="button"
                              onClick={() => deleteTimetableSlot(slot.id)}
                              className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-[#FF6B6B] transition-opacity"
                              aria-label="Remove class"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                          <p className="text-xs font-semibold text-[#0B1020] dark:text-white mt-1 leading-snug">
                            {slot.subjectName}
                          </p>
                          <p className="text-[10px] font-mono tabular-nums text-slate-500 mt-1">
                            {slot.startTime}–{slot.endTime}
                          </p>
                          <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                            {slot.room || slot.type}
                            {status ? ` · ${status}` : ''}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {WEEK_ORDER.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
                  selectedDay === day
                    ? 'bg-[#7C5CFF] text-white'
                    : 'bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {DAY_NAMES_FULL[day]}
              </button>
            ))}
          </div>

          <div className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {dailySlots.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">
                No classes on {DAY_NAMES_FULL[selectedDay]} — free period all day.
              </p>
            ) : (
              dailySlots.map((slot, idx) => {
                const status = getSlotStatus(selectedDay, slot.startTime, slot.endTime);
                const prevEnd = idx > 0 ? timeToMinutes(dailySlots[idx - 1].endTime) : null;
                const gap = prevEnd !== null ? timeToMinutes(slot.startTime) - prevEnd : 0;
                return (
                  <div key={slot.id}>
                    {gap >= 25 && (
                      <div className="px-5 py-2 bg-[#F6F7FB]/60 dark:bg-[#0B1020]/60 text-[11px] text-slate-400">
                        Free period · {gap} min break
                      </div>
                    )}
                    <div className="px-5 py-4 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="w-24 shrink-0 text-xs font-mono tabular-nums text-slate-500">
                          <p className="font-semibold text-[#0B1020] dark:text-white">{formatTime12h(slot.startTime)}</p>
                          <p>{formatTime12h(slot.endTime)}</p>
                        </div>
                        <span className="w-1 h-10 rounded-full" style={{ backgroundColor: slot.color || '#7C5CFF' }} />
                        <div>
                          <p className="text-sm font-bold text-[#0B1020] dark:text-white">{slot.subjectName}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {slot.type}
                            {slot.room ? ` · ${slot.room}` : ''}
                            {slot.teacher ? ` · ${slot.teacher}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        {status && (
                          <span
                            className={`text-xs font-semibold ${
                              status === 'Current'
                                ? 'text-[#2DD4BF]'
                                : status === 'Upcoming'
                                  ? 'text-[#7C5CFF]'
                                  : 'text-slate-400'
                            }`}
                          >
                            {status}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteTimetableSlot(slot.id)}
                          className="p-1.5 rounded hover:bg-[#FF6B6B]/10 text-slate-400 hover:text-[#FF6B6B]"
                          aria-label="Delete slot"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add Class Slot">
        <form onSubmit={handleAdd} className="space-y-4">
          {subjects.length > 0 && (
            <div>
              <label className="block text-xs font-medium mb-1">Subject</label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
                <option value="">Other / custom class</option>
              </select>
            </div>
          )}
          {(subjects.length === 0 || !subjectId) && (
            <div>
              <label className="block text-xs font-medium mb-1">Class name</label>
              <input
                type="text"
                required
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="e.g. Algorithms Lecture"
                className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Day</label>
              <select
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
              >
                {WEEK_ORDER.map((d) => (
                  <option key={d} value={d}>{DAY_NAMES_FULL[d]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Type</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as ClassType)}
                className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
              >
                <option value="lecture">Lecture</option>
                <option value="lab">Lab</option>
                <option value="tutorial">Tutorial</option>
                <option value="seminar">Seminar</option>
              </select>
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
            <div>
              <label className="block text-xs font-medium mb-1">End time</label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Room</label>
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="Room 204"
                className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Teacher</label>
              <input
                type="text"
                value={teacher}
                onChange={(e) => setTeacher(e.target.value)}
                placeholder="Optional"
                className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg text-sm text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5]">
              Save class
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
