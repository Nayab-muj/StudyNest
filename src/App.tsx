import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { StudyDataProvider } from './context/StudyDataContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/AppShell';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { SubjectsPage } from './pages/SubjectsPage';
import { TimetablePage } from './pages/TimetablePage';
import { AttendancePage } from './pages/AttendancePage';
import { TasksPage } from './pages/TasksPage';
import { NotesPage } from './pages/NotesPage';
import { ExamsPage } from './pages/ExamsPage';
import { PlannerPage } from './pages/PlannerPage';
import { FocusPage } from './pages/FocusPage';
import { AIPage } from './pages/AIPage';
import { SettingsPage } from './pages/SettingsPage';
import type { ReactNode } from 'react';

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F6F7FB] dark:bg-[#0B1020]">
      <div className="flex items-center gap-2.5 text-sm text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin text-[#7C5CFF]" />
        Loading StudyNest...
      </div>
    </div>
  );
}

function ProtectedRoute({ children, allowOnboarding = false }: { children: ReactNode; allowOnboarding?: boolean }) {
  const { user, profile, authReady, profileLoading } = useAuth();
  if (!authReady || profileLoading) return <LoadingScreen />;
  if (!user || !user.emailVerified) return <Navigate to="/auth" replace />;
  if (!allowOnboarding && profile && !profile.onboardingCompleted) {
    return <Navigate to="/onboarding" replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route
        path="/onboarding"
        element={
          <ProtectedRoute allowOnboarding>
            <OnboardingPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <AppShell>
              <DashboardPage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/subjects"
        element={
          <ProtectedRoute>
            <AppShell>
              <SubjectsPage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/timetable"
        element={
          <ProtectedRoute>
            <AppShell>
              <TimetablePage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/attendance"
        element={
          <ProtectedRoute>
            <AppShell>
              <AttendancePage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/tasks"
        element={
          <ProtectedRoute>
            <AppShell>
              <TasksPage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/notes"
        element={
          <ProtectedRoute>
            <AppShell>
              <NotesPage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/exams"
        element={
          <ProtectedRoute>
            <AppShell>
              <ExamsPage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/planner"
        element={
          <ProtectedRoute>
            <AppShell>
              <PlannerPage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/focus"
        element={
          <ProtectedRoute>
            <AppShell>
              <FocusPage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/ai"
        element={
          <ProtectedRoute>
            <AppShell>
              <AIPage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/app/settings"
        element={
          <ProtectedRoute>
            <AppShell>
              <SettingsPage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <StudyDataProvider>
              <BrowserRouter>
                <AppRoutes />
              </BrowserRouter>
            </StudyDataProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
