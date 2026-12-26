import { useState, type FormEvent } from 'react';
import { Loader2, Moon, Save, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { COURSE_OPTIONS } from '../lib/types';

export function SettingsPage() {
  const { profile, user, saveProfile } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [college, setCollege] = useState(profile?.college || '');
  const [course, setCourse] = useState(profile?.course || 'BCA');
  const [semester, setSemester] = useState(profile?.semester || 'Semester 1');
  const [academicYear, setAcademicYear] = useState(profile?.academicYear || '2026');
  const [attendanceTarget, setAttendanceTarget] = useState(profile?.attendanceTarget || 75);
  const [dailyStudyGoalMins, setDailyStudyGoalMins] = useState(profile?.dailyStudyGoalMins || 120);
  const [preferredTime, setPreferredTime] = useState(profile?.preferredTime || 'Evening');
  const [goals, setGoals] = useState(profile?.goals || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveProfile({
        displayName,
        college,
        course,
        semester,
        academicYear,
        attendanceTarget: Number(attendanceTarget) || 75,
        dailyStudyGoalMins: Number(dailyStudyGoalMins) || 120,
        preferredTime,
        goals,
      });
      showToast('Preferences saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0B1020] dark:text-white">Settings &amp; Profile</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Update your academic details, configurable attendance target, and theme preference.
        </p>
      </div>

      <section className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <h3 className="text-sm font-bold text-[#0B1020] dark:text-white">Appearance</h3>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg border text-sm font-medium ${
              theme === 'light'
                ? 'border-[#7C5CFF] bg-[#7C5CFF]/10 text-[#7C5CFF]'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Sun className="w-4 h-4" />
            Light mode
          </button>
          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg border text-sm font-medium ${
              theme === 'dark'
                ? 'border-[#7C5CFF] bg-[#7C5CFF]/15 text-[#B5A1FF]'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Moon className="w-4 h-4" />
            Dark mode
          </button>
        </div>
      </section>

      <form
        onSubmit={handleSave}
        className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-6 space-y-4"
      >
        <h3 className="text-sm font-bold text-[#0B1020] dark:text-white">Academic Profile</h3>
        <p className="text-xs text-slate-500">Signed in as {user?.email}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium mb-1">Full name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium mb-1">College / University</label>
            <input
              type="text"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Course</label>
            <select
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
            >
              {COURSE_OPTIONS.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Semester</label>
            <input
              type="text"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Academic year</label>
            <input
              type="text"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Preferred study time</label>
            <select
              value={preferredTime}
              onChange={(e) => setPreferredTime(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm"
            >
              <option>Morning</option>
              <option>Afternoon</option>
              <option>Evening</option>
              <option>Night</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Attendance target (%)</label>
            <input
              type="number"
              min={1}
              max={100}
              value={attendanceTarget}
              onChange={(e) => setAttendanceTarget(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Daily focus goal (minutes)</label>
            <input
              type="number"
              min={15}
              max={720}
              step={15}
              value={dailyStudyGoalMins}
              onChange={(e) => setDailyStudyGoalMins(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium mb-1">Semester goal</label>
            <textarea
              rows={3}
              maxLength={400}
              value={goals}
              onChange={(e) => setGoals(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm resize-none"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5] disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save preferences
          </button>
        </div>
      </form>
    </div>
  );
}
