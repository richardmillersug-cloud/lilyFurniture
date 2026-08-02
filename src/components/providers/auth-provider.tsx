"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { getClientAuth, getClientDb } from "@/lib/firebase/client";
import { COLLECTIONS } from "@/lib/firebase/collections";
import {
  hasPermission as checkPermission,
  normalizeRoles,
  type Permission,
  type RoleKey,
} from "@/lib/auth/permissions";
import type { UserDoc } from "@/types/firestore";

interface AuthContextValue {
  user: User | null;
  profile: UserDoc | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  can: (permission: Permission) => boolean;
  hasRole: (role: RoleKey) => boolean;
  isSuperAdmin: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserDoc | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const auth = getClientAuth();
    let unsubProfile: (() => void) | undefined;

    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      unsubProfile?.();
      unsubProfile = undefined;

      if (!nextUser) {
        setProfile(null);
        setLoading(false);
        return;
      }

      const db = getClientDb();
      unsubProfile = onSnapshot(
        doc(db, COLLECTIONS.users, nextUser.uid),
        (snap) => {
          setProfile(snap.exists() ? (snap.data() as UserDoc) : null);
          setLoading(false);
        },
        () => {
          setProfile(null);
          setLoading(false);
        },
      );
    });

    return () => {
      unsubAuth();
      unsubProfile?.();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(getClientAuth(), email, password);
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(getClientAuth());
  }, []);

  const can = useCallback(
    (permission: Permission) =>
      checkPermission(profile?.permissions, permission, profile?.roles),
    [profile],
  );

  const hasRole = useCallback(
    (role: RoleKey) => {
      const normalized = normalizeRoles(profile?.roles);
      return normalized.includes(role);
    },
    [profile],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      profile,
      loading,
      signIn,
      signOut,
      can,
      hasRole,
      isSuperAdmin: hasRole("super_admin"),
    }),
    [user, profile, loading, signIn, signOut, can, hasRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
