import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, friendlyAuthError, logOut, signInWithGoogle } from '../lib/firebase';
import {
  fetchMyRoomRequests,
  fetchPublicAcademicBundle,
  syncOrCreateUserProfile,
  type PublicAcademicBundle,
} from '../services/firestoreService';
import type { RoomRequest, UserProfile } from '../types/academic';
import { isSuperAdmin } from '../lib/roles';

export type ActivePage =
  | 'home'
  | 'routine'
  | 'my-routine'
  | 'faculty'
  | 'calendar'
  | 'rooms'
  | 'explore'
  | 'admin';

export interface RoutineSelection {
  departmentId: string;
  semesterId: string;
  sectionLabel: string;
}

const SELECTION_STORAGE_KEY = 'nubconnect.routine-selection.v1';

function loadStoredSelection(): Partial<RoutineSelection> {
  try {
    const raw = window.localStorage.getItem(SELECTION_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<RoutineSelection>;
    return {
      departmentId: typeof parsed.departmentId === 'string' ? parsed.departmentId : undefined,
      semesterId: typeof parsed.semesterId === 'string' ? parsed.semesterId : undefined,
      sectionLabel: typeof parsed.sectionLabel === 'string' ? parsed.sectionLabel : undefined,
    };
  } catch {
    return {};
  }
}

interface AppContextValue {
  activePage: ActivePage;
  setActivePage: (page: ActivePage) => void;
  selectedDepartmentId: string;
  setSelectedDepartmentId: (id: string) => void;
  selectedSemesterId: string;
  setSelectedSemesterId: (id: string) => void;
  selectedSectionLabel: string;
  setSelectedSectionLabel: (label: string) => void;
  /** True when the student has a remembered routine selection. */
  hasStoredSelection: boolean;
  saveRoutineSelection: (selection: RoutineSelection) => void;
  updateLocalProfile: (partial: Partial<UserProfile>) => void;
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  userProfile: UserProfile | null;
  authError: string | null;
  authSigningIn: boolean;
  signIn: () => Promise<void>;
  signOutUser: () => Promise<void>;
  bundle: PublicAcademicBundle | null;
  loadingBundle: boolean;
  bundleError: string | null;
  refreshBundle: () => Promise<void>;
  myRoomRequests: RoomRequest[];
  refreshMyRequests: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [activePage, setActivePage] = useState<ActivePage>('home');
  const [storedSelection] = useState<Partial<RoutineSelection>>(loadStoredSelection);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>(
    storedSelection.departmentId ?? 'cse',
  );
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>(
    storedSelection.semesterId ?? 'spring-2027',
  );
  const [selectedSectionLabel, setSelectedSectionLabel] = useState<string>(
    storedSelection.sectionLabel ?? '',
  );
  const [hasStoredSelection, setHasStoredSelection] = useState<boolean>(
    Boolean(storedSelection.sectionLabel),
  );

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSigningIn, setAuthSigningIn] = useState(false);

  const [bundle, setBundle] = useState<PublicAcademicBundle | null>(null);
  const [loadingBundle, setLoadingBundle] = useState<boolean>(true);
  const [bundleError, setBundleError] = useState<string | null>(null);
  const [myRoomRequests, setMyRoomRequests] = useState<RoomRequest[]>([]);

  const isPrivileged = isSuperAdmin(firebaseUser);

  const refreshBundle = useCallback(async () => {
    setLoadingBundle(true);
    setBundleError(null);
    try {
      const data = await fetchPublicAcademicBundle(Boolean(isPrivileged));
      setBundle(data);
    } catch (err) {
      setBundleError(
        err instanceof Error ? err.message : 'Unable to load academic records from Firestore.',
      );
    } finally {
      setLoadingBundle(false);
    }
  }, [isPrivileged]);

  const refreshMyRequests = useCallback(async () => {
    if (!firebaseUser) {
      setMyRoomRequests([]);
      return;
    }
    try {
      const reqs = await fetchMyRoomRequests(firebaseUser.uid);
      setMyRoomRequests(reqs);
    } catch {
      setMyRoomRequests([]);
    }
  }, [firebaseUser]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);
      if (user && user.email) {
        try {
          const profile = await syncOrCreateUserProfile({
            uid: user.uid,
            email: user.email,
            displayName: user.displayName || user.email.split('@')[0],
            emailVerified: user.emailVerified,
          });
          setUserProfile(profile);
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Profile sync failed.');
          setUserProfile(null);
        }
      } else {
        setUserProfile(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void refreshBundle();
  }, [authReady, refreshBundle]);

  useEffect(() => {
    if (!authReady) return;
    void refreshMyRequests();
  }, [authReady, refreshMyRequests]);

  const signIn = async () => {
    if (authSigningIn) return;
    setAuthError(null);
    setAuthSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(friendlyAuthError(err));
    } finally {
      setAuthSigningIn(false);
    }
  };

  const saveRoutineSelection = useCallback((selection: RoutineSelection) => {
    setSelectedDepartmentId(selection.departmentId);
    setSelectedSemesterId(selection.semesterId);
    setSelectedSectionLabel(selection.sectionLabel);
    setHasStoredSelection(true);
    try {
      window.localStorage.setItem(SELECTION_STORAGE_KEY, JSON.stringify(selection));
    } catch {
      // Persistence is a convenience; selection still applies for this session.
    }
  }, []);

  const updateLocalProfile = useCallback((partial: Partial<UserProfile>) => {
    setUserProfile((prev) => (prev ? { ...prev, ...partial } : prev));
  }, []);

  const signOutUser = async () => {
    setAuthError(null);
    await logOut();
    setUserProfile(null);
    setMyRoomRequests([]);
    if (activePage === 'admin' || activePage === 'my-routine') {
      setActivePage('home');
    }
  };

  return (
    <AppContext.Provider
      value={{
        activePage,
        setActivePage,
        selectedDepartmentId,
        setSelectedDepartmentId,
        selectedSemesterId,
        setSelectedSemesterId,
        selectedSectionLabel,
        setSelectedSectionLabel,
        hasStoredSelection,
        saveRoutineSelection,
        updateLocalProfile,
        authReady,
        firebaseUser,
        userProfile,
        authError,
        authSigningIn,
        signIn,
        signOutUser,
        bundle,
        loadingBundle,
        bundleError,
        refreshBundle,
        myRoomRequests,
        refreshMyRequests,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
