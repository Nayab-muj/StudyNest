import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, GraduationCap, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useStudyData } from '../context/StudyDataContext';
import { useToast } from '../context/ToastContext';
import { COURSE_OPTIONS } from '../lib/types';

export function OnboardingPage() {
  const { profile, saveProfile } = useAuth();
  const { seedStarterSemester, subjects } = useStudyData();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [college, setCollege] = useState(profile?.college || '');
  const [course, setCourse] = useState(profile?.course || 'BCA');
  const [customCourse, setCustomCourse] = useState('');
  const [semester, setSemester] = useState(profile?.semester || 'Semester 1');
  const [academicYear, setAcademicYear] = useState(profile?.academicYear || '2026');
  const [attendanceTarget, setAttendanceTarget] = useState(profile?.attendanceTarget || 75);
  const [dailyStudyGoalMins, setDailyStudyGoalMins] = useState(profile?.dailyStudyGoalMins || 120);
  const [preferredTime, setPreferredTime] = useState(profile?.preferredTime || 'Evening');
  const [studyStyle, setStudyStyle] = useState(profile?.studyStyle || 'Visual & practice');
  const [goals, setGoals] = useState(profile?.goals || '');
  const [loadSample, setLoadSample] = useState(subjects.length === 0);

  const steps = ['Academic details', 'Targets & habits', 'Ready to start'];

  const handleFinish = async () => {
    setSaving(true);
    try {
      await saveProfile({
        displayName: displayName.trim() || 'Student',
        college: college.trim(),
        course: course === 'Custom' ? customCourse.trim() || 'Custom' : course,
        semester,
        academicYear,
        attendanceTarget: Number(attendanceTarget) || 75,
        dailyStudyGoalMins: Number(dailyStudyGoalMins) || 120,
        preferredTime,
        studyStyle,
        goals,
        onboardingCompleted: true,
      });
      if (loadSample && subjects.length === 0) {
        await seedStarterSemester();
      }
      showToast('Your StudyNest workspace is ready.', 'success');
      navigate('/app');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save onboarding details.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7FB] dark:bg-[#0B1020] flex flex-col justify-center px-6 py-12">
      <div className="max-w-xl w-full mx-auto">
        <div className="flex items-center gap-2.5 mb-8">
          <span className="w-8 h-8 rounded-lg bg-[#7C5CFF] text-white flex items-center justify-center">
            <GraduationCap className="w-5 h-5" />
          </span>
          <span className="text-lg font-bold text-[#0B1020] dark:text-white">StudyNest Setup</span>
        </div>

        {/* Stepper */}
        <div className="flex items-center gap-3 mb-6">
          {steps.map((label, idx) => (
            <div key={label} className="flex-1">
              <div
                className={`h-1.5 rounded-full transition-colors ${
                  idx <= step ? 'bg-[#7C5CFF]' : 'bg-slate-200 dark:bg-slate-800'
                }`}
              />
              <p
                className={`text-[11px] mt-1.5 font-medium ${
                  idx === step ? 'text-[#7C5CFF]' : 'text-slate-400'
                }`}
              >
                {idx + 1}. {label}
              </p>
            </div>
          ))}
        </div>

        <div className="rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-7 sm:p-8">
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <h1 className="text-xl font-bold text-[#0B1020] dark:text-white">Tell us about your degree</h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Personalizes your dashboard, planner, and AI explanations.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Your name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/40"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    College / University
                  </label>
                  <input
                    type="text"
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    placeholder="e.g. St. Xavier's College"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Course / Program
                  </label>
                  <select
                    value={course}
                    onChange={(e) => setCourse(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/40"
                  >
                    {COURSE_OPTIONS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Semester
                  </label>
                  <select
                    value={semester}
                    onChange={(e) => setSemester(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/40"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <option key={n} value={`Semester ${n}`}>Semester {n}</option>
                    ))}
                  </select>
                </div>
                {course === 'Custom' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                      Custom course name
                    </label>
                    <input
                      type="text"
                      value={customCourse}
                      onChange={(e) => setCustomCourse(e.target.value)}
                      placeholder="e.g. B.Des Interaction Design"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/40"
                    />
                  </div>
                )}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Academic year
                  </label>
                  <input
                    type="text"
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    placeholder="2026–2027"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/40"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h1 className="text-xl font-bold text-[#0B1020] dark:text-white">Set your targets &amp; study rhythm</h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  You can update these anytime in Settings.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Minimum attendance target (%)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={attendanceTarget}
                    onChange={(e) => setAttendanceTarget(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Daily focus goal (minutes)
                  </label>
                  <input
                    type="number"
                    min={15}
                    max={720}
                    step={15}
                    value={dailyStudyGoalMins}
                    onChange={(e) => setDailyStudyGoalMins(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/40"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Preferred study window
                  </label>
                  <select
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/40"
                  >
                    <option>Morning</option>
                    <option>Afternoon</option>
                    <option>Evening</option>
                    <option>Night</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Study style
                  </label>
                  <select
                    value={studyStyle}
                    onChange={(e) => setStudyStyle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/40"
                  >
                    <option>Visual &amp; practice</option>
                    <option>Step-by-step concepts</option>
                    <option>Short revision notes</option>
                    <option>Quizzes &amp; flashcards</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                    Semester goal (optional)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={400}
                    value={goals}
                    onChange={(e) => setGoals(e.target.value)}
                    placeholder="e.g. Maintain above 85% attendance and complete exam revision two weeks early."
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/40 resize-none"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold text-[#0B1020] dark:text-white">Everything is set</h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Review your preferences before launching your dashboard.
                </p>
              </div>
              <div className="rounded-lg bg-[#F6F7FB] dark:bg-[#0B1020] border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                <div className="flex justify-between px-4 py-2.5">
                  <span className="text-slate-500">Program</span>
                  <span className="font-medium text-[#0B1020] dark:text-white">
                    {course === 'Custom' ? customCourse || 'Custom' : course} · {semester}
                  </span>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <span className="text-slate-500">Attendance Target</span>
                  <span className="font-mono tabular-nums font-medium text-[#0B1020] dark:text-white">{attendanceTarget}%</span>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <span className="text-slate-500">Daily Focus Goal</span>
                  <span className="font-mono tabular-nums font-medium text-[#0B1020] dark:text-white">{dailyStudyGoalMins} min</span>
                </div>
                <div className="flex justify-between px-4 py-2.5">
                  <span className="text-slate-500">Preferred Study Time</span>
                  <span className="font-medium text-[#0B1020] dark:text-white">{preferredTime}</span>
                </div>
              </div>

              {subjects.length === 0 && (
                <label className="flex items-start gap-3 p-4 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <input
                    type="checkbox"
                    checked={loadSample}
                    onChange={(e) => setLoadSample(e.target.checked)}
                    className="mt-0.5 accent-[#7C5CFF]"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#0B1020] dark:text-white">
                      Pre-load a starter semester example
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Adds 3 sample subjects, today's classes, 2 assignments, 1 exam, and 1 note so you can explore right away. You can edit or delete them anytime.
                    </p>
                  </div>
                </label>
              )}
            </div>
          )}

          <div className="flex items-center justify-between mt-8 pt-5 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>

            {step < 2 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5] transition-colors"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={handleFinish}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5] transition-colors disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                Launch StudyNest
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
