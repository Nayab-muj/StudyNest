import { useEffect, useMemo, useState } from 'react';
import { CalendarCheck, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStudyData } from '../context/StudyDataContext';
import { useToast } from '../context/ToastContext';
import { EmptyState } from '../components/EmptyState';
import { calculateAttendance, formatReadableDate, todayISO } from '../lib/utils';

export function AttendancePage() {
  const { profile, saveProfile } = useAuth();
  const { subjects, attendance, logAttendance, deleteAttendance } = useStudyData();
  const { showToast } = useToast();

  const [targetInput, setTargetInput] = useState(profile?.attendanceTarget || 75);
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [deletingIds, setDeletingIds] = useState<Set<string>>(() => new Set());
  const target = profile?.attendanceTarget || 75;

  useEffect(() => {
    if (profile?.attendanceTarget) {
      setTargetInput(profile.attendanceTarget);
    }
  }, [profile?.attendanceTarget]);

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const handleSaveTarget = async () => {
    const val = Math.min(100, Math.max(1, Number(targetInput) || 75));
    await saveProfile({ attendanceTarget: val });
    showToast(`Attendance target updated to ${val}%.`, 'success');
  };

  const handleMark = async (subjectId: string, status: 'present' | 'absent' | 'cancelled') => {
    try {
      await logAttendance(subjectId, selectedDate, status);
      showToast(`Marked ${status} for ${formatReadableDate(selectedDate)}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to log attendance.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B1020] dark:text-white">Attendance Tracker &amp; Predictor</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Configure your college's exact minimum requirement — never hardcoded.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-2.5">
          <label className="text-xs text-slate-500">Log date:</label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="text-xs font-mono bg-transparent border-b border-slate-300 dark:border-slate-700 focus:outline-none"
          />
          <span className="text-slate-300 dark:text-slate-700">|</span>
          <label className="text-xs text-slate-500">Target %:</label>
          <input
            type="number"
            min={1}
            max={100}
            value={targetInput}
            onChange={(e) => setTargetInput(Number(e.target.value))}
            className="w-14 text-xs font-mono tabular-nums bg-transparent border-b border-slate-300 dark:border-slate-700 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleSaveTarget}
            className="px-3 py-1 rounded-md bg-[#7C5CFF] text-white text-xs font-semibold hover:bg-[#6A48F5]"
          >
            Save
          </button>
        </div>
      </div>

      {subjects.length === 0 ? (
        <EmptyState
          icon={<CalendarCheck className="w-5 h-5" />}
          title="No subjects to track"
          description="Add your subjects first to log attendance and calculate required classes."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {subjects.map((sub) => {
              const st = calculateAttendance(sub.attendedClasses, sub.totalClasses, target);
              const statusColor =
                st.state === 'critical'
                  ? '#FF6B6B'
                  : st.state === 'attention'
                    ? '#F5B942'
                    : '#2DD4BF';
              return (
                <div
                  key={sub.id}
                  className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-[#0B1020] dark:text-white truncate">{sub.name}</h3>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          {sub.attendedClasses} Present · {Math.max(0, sub.totalClasses - sub.attendedClasses)} Absent · {sub.totalClasses} Total
                        </p>
                      </div>
                      <span className="text-xl font-bold font-mono tabular-nums" style={{ color: statusColor }}>
                        {sub.totalClasses === 0 ? '—' : `${st.percentage}%`}
                      </span>
                    </div>

                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-3">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${Math.min(100, st.percentage)}%`, backgroundColor: statusColor }}
                      />
                    </div>

                    <p className="text-xs font-semibold mb-1" style={{ color: statusColor }}>
                      {st.stateLabel}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {sub.totalClasses === 0
                        ? 'Mark your first lecture below to start predictions.'
                        : st.classesNeeded > 0
                          ? `Attend next ${st.classesNeeded} consecutive ${st.classesNeeded === 1 ? 'class' : 'classes'} to reach ${target}%.`
                          : `Safe to miss up to ${st.canMiss} future ${st.canMiss === 1 ? 'class' : 'classes'} while staying at ≥${target}%.`}
                    </p>
                  </div>

                  <div className="mt-5 grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => handleMark(sub.id, 'present')}
                      className="py-2 rounded-lg bg-[#2DD4BF]/15 text-[#0F766E] dark:text-[#2DD4BF] text-xs font-semibold hover:bg-[#2DD4BF]/25"
                    >
                      Present
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMark(sub.id, 'absent')}
                      className="py-2 rounded-lg bg-[#FF6B6B]/15 text-[#C83737] dark:text-[#FF6B6B] text-xs font-semibold hover:bg-[#FF6B6B]/25"
                    >
                      Absent
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMark(sub.id, 'cancelled')}
                      className="py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      Off
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* History Table */}
          <div className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-base font-bold text-[#0B1020] dark:text-white">Attendance History</h3>
            </div>
            {attendance.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">No entries recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs text-slate-500">
                      <th className="px-5 py-3 font-medium">Date</th>
                      <th className="px-5 py-3 font-medium">Subject</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                      <th className="px-5 py-3 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {attendance.slice(0, 30).map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                        <td className="px-5 py-3 font-mono tabular-nums text-xs">{formatReadableDate(rec.date)}</td>
                        <td className="px-5 py-3 font-medium">{subjectMap.get(rec.subjectId)?.name || 'Deleted subject'}</td>
                        <td className="px-5 py-3">
                          <span
                            className={`text-xs font-semibold capitalize ${
                              rec.status === 'present'
                                ? 'text-[#2DD4BF]'
                                : rec.status === 'absent'
                                  ? 'text-[#FF6B6B]'
                                  : 'text-slate-400'
                            }`}
                          >
                            {rec.status}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            disabled={deletingIds.has(rec.id)}
                            onClick={async () => {
                              setDeletingIds((prev) => new Set(prev).add(rec.id));
                              try {
                                await deleteAttendance(rec);
                              } catch (err) {
                                showToast(err instanceof Error ? err.message : 'Failed to undo entry.', 'error');
                              } finally {
                                setDeletingIds((prev) => {
                                  const next = new Set(prev);
                                  next.delete(rec.id);
                                  return next;
                                });
                              }
                            }}
                            className="p-1 text-slate-400 hover:text-[#FF6B6B] disabled:opacity-40"
                            aria-label="Undo attendance entry"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
