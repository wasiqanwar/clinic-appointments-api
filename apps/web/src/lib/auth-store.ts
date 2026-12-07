import { Role } from "./types";

const USER_KEY = "clinic.user";
const CLINIC_KEY = "clinic.session";

export type UserSession = { accessToken: string; refreshToken: string };
export type ClinicSession = { accessToken: string; clinicId: string; role: Role };

const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

function read<T>(key: string): T | null {
  if (typeof window === "undefined") {
    return null;
  }
  const raw = sessionStorage.getItem(key);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown | null): void {
  if (typeof window === "undefined") {
    return;
  }
  if (value === null) {
    sessionStorage.removeItem(key);
  } else {
    sessionStorage.setItem(key, JSON.stringify(value));
  }
  emit();
}

export const authStore = {
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getUser: () => read<UserSession>(USER_KEY),
  getClinic: () => read<ClinicSession>(CLINIC_KEY),
  setUser: (session: UserSession | null) => write(USER_KEY, session),
  setClinic: (session: ClinicSession | null) => write(CLINIC_KEY, session),
  clear: () => {
    write(USER_KEY, null);
    write(CLINIC_KEY, null);
  },
};

export function clientReady(): true {
  return true;
}

export function serverReady(): false {
  return false;
}
