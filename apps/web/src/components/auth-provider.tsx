"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
} from "react";
import { api } from "@/lib/api";
import {
  ClinicSession,
  UserSession,
  authStore,
  clientReady,
  serverReady,
} from "@/lib/auth-store";
import { Role } from "@/lib/types";

type AuthContextValue = {
  user: UserSession | null;
  clinic: ClinicSession | null;
  ready: boolean;
  setUserSession: (session: UserSession | null) => void;
  selectClinic: (clinicId: string) => Promise<ClinicSession>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const user = useSyncExternalStore(authStore.subscribe, authStore.getUser, () => null);
  const clinic = useSyncExternalStore(authStore.subscribe, authStore.getClinic, () => null);
  const ready = useSyncExternalStore(authStore.subscribe, clientReady, serverReady);

  const setUserSession = useCallback((session: UserSession | null) => {
    authStore.setUser(session);
    if (!session) {
      authStore.setClinic(null);
    }
  }, []);

  const selectClinic = useCallback(async (clinicId: string) => {
    if (!user) {
      throw new Error("You need to sign in first");
    }
    const scoped = await api.clinicToken(user.accessToken, clinicId);
    const session: ClinicSession = {
      accessToken: scoped.accessToken,
      clinicId: scoped.clinicId,
      role: scoped.role,
    };
    authStore.setClinic(session);
    return session;
  }, [user]);

  const signOut = useCallback(async () => {
    if (user?.refreshToken) {
      try {
        await api.logout(user.refreshToken);
      } catch {
        // Ignore logout failures and still clear the local session.
      }
    }
    authStore.clear();
    router.push("/login");
  }, [router, user]);

  const value = useMemo(
    () => ({ user, clinic, ready, setUserSession, selectClinic, signOut }),
    [user, clinic, ready, setUserSession, selectClinic, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return value;
}

export function canManageStaff(role: Role | undefined): boolean {
  return role === "owner" || role === "admin";
}

export function canBook(role: Role | undefined): boolean {
  return role === "owner" || role === "admin" || role === "receptionist";
}
