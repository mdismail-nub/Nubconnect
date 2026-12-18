import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, logOut, signInWithGoogle } from '../lib/firebase';
import {
  fetchMyRoomRequests,
  fetchPublicAcademicBundle,
  syncOrCreateUserProfile,
  type PublicAcademicBundle,
} from '../services/firestoreService';
import type { RoomRequest, UserProfile } from '../types/academic';

export type ActivePage =
  | 'home'
  | 'routine'
  | 'faculty'
  | 'calendar'
  | 'rooms'
  | 'admin';

interface AppContextValue {
  activePage: ActivePage;
  setActivePage: (page: ActivePage) => void;
  selectedDepartmentId: string;
  setSelectedDepartmentId: (id: string) => void;
  selectedSemesterId: string;
  setSelectedSemesterId: (id: string) => void;
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  userProfile: UserProfile | null;
  authError: string | null;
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
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('cse');
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>('spring-2027');

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [bundle, setBundle] = useState<PublicAcademicBundle | null>(null);
  const [loadingBundle, setLoadingBundle] = useState<boolean>(true);
  const [bundleError, setBundleError] = useState<string | null>(null);
  const [myRoomRequests, setMyRoomRequests] = useState<RoomRequest[]>([]);

  const isPrivileged = userProfile?.role === 'admin' || userProfile?.role === 'room_manager';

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
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in was cancelled or failed.');
    }
  };

  const signOutUser = async () => {
    setAuthError(null);
    await logOut();
    setUserProfile(null);
    setMyRoomRequests([]);
    if (activePage === 'admin') {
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
        authReady,
        firebaseUser,
        userProfile,
        authError,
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
