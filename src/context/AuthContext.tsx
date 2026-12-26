import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import { DEFAULT_WIDGET_ORDER, type UserProfile } from '../lib/types';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  profileLoading: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<boolean>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerification: () => Promise<void>;
  refreshUserAndProfile: () => Promise<void>;
  logout: () => Promise<void>;
  saveProfile: (updates: Partial<UserProfile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function makeDefaultProfile(u: User): UserProfile {
  return {
    ownerId: u.uid,
    displayName: (u.displayName || u.email?.split('@')[0] || 'Student').slice(0, 100),
    email: (u.email || '').slice(0, 160),
    college: '',
    course: 'BCA',
    semester: 'Semester 1',
    academicYear: `${new Date().getFullYear()}`,
    attendanceTarget: 75,
    dailyStudyGoalMins: 120,
    studyStyle: 'Visual & practice',
    preferredTime: 'Evening',
    goals: '',
    onboardingCompleted: false,
    hiddenWidgets: [],
    widgetOrder: DEFAULT_WIDGET_ORDER,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const inFlightRef = useRef<Map<string, Promise<void>>>(new Map());

  const fetchProfile = useCallback(async (u: User) => {
    if (!u.emailVerified) {
      setProfile(null);
      return;
    }

    const existingPromise = inFlightRef.current.get(u.uid);
    if (existingPromise) {
      return existingPromise;
    }

    const task = (async () => {
      setProfileLoading(true);
      const path = `users/${u.uid}`;
      const ref = doc(db, 'users', u.uid);

      try {
        // Ensure the ID token (with email_verified claim) is ready before hitting Firestore
        await u.getIdToken();

        let snap;
        try {
          snap = await getDoc(ref);
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, path);
        }

        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setProfile({
            ...makeDefaultProfile(u),
            ...data,
            widgetOrder:
              Array.isArray(data.widgetOrder) && data.widgetOrder.length > 0
                ? data.widgetOrder
                : DEFAULT_WIDGET_ORDER,
            hiddenWidgets: Array.isArray(data.hiddenWidgets) ? data.hiddenWidgets : [],
          });
        } else {
          const initial = makeDefaultProfile(u);
          try {
            await setDoc(ref, {
              ...initial,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (error) {
            handleFirestoreError(error, OperationType.CREATE, path);
          }
          setProfile(initial);
        }
      } finally {
        setProfileLoading(false);
        inFlightRef.current.delete(u.uid);
      }
    })();

    inFlightRef.current.set(u.uid, task);
    return task;
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u && u.emailVerified) {
        try {
          await fetchProfile(u);
        } catch (err) {
          console.error('Failed to load user profile:', err);
        }
      } else {
        setProfile(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [fetchProfile]);

  const signInWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    await fetchProfile(cred.user);
  }, [fetchProfile]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    if (cred.user.emailVerified) {
      await fetchProfile(cred.user);
      return true;
    }
    return false;
  }, [fetchProfile]);

  const signUpWithEmail = useCallback(async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: name.trim().slice(0, 100) });
    }
    await sendEmailVerification(cred.user);
  }, []);

  const sendResetEmail = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerification = useCallback(async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const refreshUserAndProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const updated = auth.currentUser;
    setUser(updated);
    if (updated.emailVerified) {
      await fetchProfile(updated);
    }
  }, [fetchProfile]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setUser(null);
    setProfile(null);
  }, []);

  const saveProfile = useCallback(
    async (updates: Partial<UserProfile>) => {
      if (!auth.currentUser) return;
      const uid = auth.currentUser.uid;
      const path = `users/${uid}`;
      const clean: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (updates.displayName !== undefined) clean.displayName = updates.displayName.trim().slice(0, 100) || 'Student';
      if (updates.college !== undefined) clean.college = updates.college.trim().slice(0, 140);
      if (updates.course !== undefined) clean.course = updates.course.trim().slice(0, 100);
      if (updates.semester !== undefined) clean.semester = updates.semester.trim().slice(0, 40);
      if (updates.academicYear !== undefined) clean.academicYear = updates.academicYear.trim().slice(0, 40);
      if (updates.attendanceTarget !== undefined) {
        clean.attendanceTarget = Math.min(100, Math.max(1, Number(updates.attendanceTarget) || 75));
      }
      if (updates.dailyStudyGoalMins !== undefined) {
        clean.dailyStudyGoalMins = Math.min(720, Math.max(15, Number(updates.dailyStudyGoalMins) || 120));
      }
      if (updates.studyStyle !== undefined) clean.studyStyle = updates.studyStyle.trim().slice(0, 80);
      if (updates.preferredTime !== undefined) clean.preferredTime = updates.preferredTime.trim().slice(0, 40);
      if (updates.goals !== undefined) clean.goals = updates.goals.trim().slice(0, 400);
      if (updates.onboardingCompleted !== undefined) clean.onboardingCompleted = Boolean(updates.onboardingCompleted);
      if (updates.hiddenWidgets !== undefined) clean.hiddenWidgets = updates.hiddenWidgets.slice(0, 12);
      if (updates.widgetOrder !== undefined) clean.widgetOrder = updates.widgetOrder.slice(0, 12);

      try {
        await updateDoc(doc(db, 'users', uid), clean);
        setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        profileLoading,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendResetEmail,
        resendVerification,
        refreshUserAndProfile,
        logout,
        saveProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
