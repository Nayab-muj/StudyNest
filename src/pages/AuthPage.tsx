import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, GraduationCap, Loader2, MailCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

type AuthMode = 'login' | 'signup' | 'forgot';

export function AuthPage() {
  const { user, signInWithGoogle, signInWithEmail, signUpWithEmail, sendResetEmail, resendVerification, refreshUserAndProfile, logout } =
    useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const handleGoogle = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      await signInWithGoogle();
      showToast('Signed in to StudyNest.', 'success');
      navigate('/app');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('popup-closed-by-user')) {
        setErrorMsg('Sign-in popup was closed. Please try again.');
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const verified = await signInWithEmail(email, password);
        if (verified) {
          showToast('Signed in successfully.', 'success');
          navigate('/app');
        } else {
          setInfoMsg('Please verify your email address to access your workspace.');
        }
      } else if (mode === 'signup') {
        await signUpWithEmail(name, email, password);
        setInfoMsg('Account created! Please check your inbox to verify your email address before continuing.');
      } else {
        await sendResetEmail(email);
        setInfoMsg('Password reset link sent to your email address.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('operation-not-allowed')) {
        setErrorMsg(
          'Email/Password sign-in is not yet enabled in Firebase Authentication. Use "Continue with Google" below, or enable Email/Password under Firebase Console → Authentication → Sign-in method.',
        );
      } else if (msg.includes('invalid-credential') || msg.includes('wrong-password')) {
        setErrorMsg('Invalid email or password. Please check your credentials.');
      } else if (msg.includes('email-already-in-use')) {
        setErrorMsg('An account with this email already exists. Try signing in instead.');
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Unverified email holding screen
  if (user && !user.emailVerified) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F7FB] dark:bg-[#0B1020] px-6 py-12">
        <div className="max-w-md w-full rounded-xl bg-white dark:bg-[#151B35] border border-slate-200 dark:border-slate-800 p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#7C5CFF]/15 text-[#7C5CFF] flex items-center justify-center mx-auto mb-4">
            <MailCheck className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-[#0B1020] dark:text-white mb-2">Verify your email</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">
            We sent a verification link to <strong className="text-[#0B1020] dark:text-white">{user.email}</strong>. Click it to secure your StudyNest workspace.
          </p>
          <div className="space-y-3">
            <button
              type="button"
              onClick={async () => {
                await refreshUserAndProfile();
                navigate('/app');
              }}
              className="w-full py-2.5 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5] transition-colors"
            >
              I've verified — continue
            </button>
            <button
              type="button"
              onClick={async () => {
                await resendVerification();
                showToast('Verification email resent.', 'info');
              }}
              className="w-full py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Resend verification email
            </button>
            <button
              type="button"
              onClick={logout}
              className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F6F7FB] dark:bg-[#0B1020]">
      <div className="hidden lg:flex lg:col-span-6 relative bg-[#0B1020] overflow-hidden flex-col justify-between p-12 text-white">
        <img
          src="/src/assets/images/feature_campus_library_1798277244795.jpg"
          alt="University library study hall"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-40"
        />
        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center gap-2.5 text-xl font-bold tracking-tight">
            <span className="w-8 h-8 rounded-lg bg-[#7C5CFF] flex items-center justify-center">
              <GraduationCap className="w-5 h-5" />
            </span>
            StudyNest
          </Link>
        </div>
        <div className="relative z-10 max-w-md">
          <h2 className="text-3xl font-bold leading-tight mb-4">
            Study Smarter. Stay Organized. Grow Better.
          </h2>
          <p className="text-slate-300 text-sm leading-relaxed">
            Your classes, configurable attendance calculator, notes, exams, focus sessions, and StudyNest AI tutor — synced privately in one workspace.
          </p>
        </div>
        <p className="relative z-10 text-xs text-slate-400">
          Protected by Firebase Authentication &amp; owner-scoped Firestore rules.
        </p>
      </div>

      <div className="lg:col-span-6 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-20">
        <div className="max-w-md w-full mx-auto">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#7C5CFF] mb-8"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to home
          </Link>

          <h1 className="text-2xl font-bold text-[#0B1020] dark:text-white mb-1">
            {mode === 'login' ? 'Welcome back' : mode === 'signup' ? 'Create your student account' : 'Reset password'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
            {mode === 'login'
              ? 'Sign in to access your classes, notes, and StudyNest AI.'
              : mode === 'signup'
                ? 'Start organizing your semester in minutes.'
                : 'Enter your email and we will send a password reset link.'}
          </p>

          <button
            type="button"
            onClick={handleGoogle}
            disabled={submitting}
            className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-lg bg-white dark:bg-[#151B35] border border-slate-300 dark:border-slate-700 text-sm font-semibold text-[#0B1020] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors disabled:opacity-60"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            Continue with Google
          </button>

          <div className="my-6 flex items-center gap-3">
            <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
            <span className="text-xs text-slate-400">or use email</span>
            <div className="flex-1 h-px bg-slate-200 dark:bg-slate-800" />
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-lg bg-[#FF6B6B]/10 border border-[#FF6B6B]/30 text-xs text-[#C83737] dark:text-[#FF9E9E]">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="mb-4 p-3 rounded-lg bg-[#2DD4BF]/10 border border-[#2DD4BF]/30 text-xs text-[#0F766E] dark:text-[#5EEAD4]">
              {infoMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Full name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#151B35] border border-slate-300 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/40 focus:border-[#7C5CFF]"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Email address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@college.edu"
                className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#151B35] border border-slate-300 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/40 focus:border-[#7C5CFF]"
              />
            </div>
            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setErrorMsg('');
                        setInfoMsg('');
                      }}
                      className="text-xs text-[#7C5CFF] hover:underline"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-white dark:bg-[#151B35] border border-slate-300 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/40 focus:border-[#7C5CFF]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#7C5CFF] text-white text-sm font-semibold hover:bg-[#6A48F5] transition-colors disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === 'login' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Send reset link'}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
            {mode === 'login' ? (
              <>
                New to StudyNest?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className="text-[#7C5CFF] font-semibold hover:underline"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                    setInfoMsg('');
                  }}
                  className="text-[#7C5CFF] font-semibold hover:underline"
                >
                  Sign in
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
