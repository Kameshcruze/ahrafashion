import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  ADMIN_SESSION_EXPIRED_EVENT,
  ADMIN_SESSION_STORAGE_KEY,
  adminChangePassword,
  adminLogin,
  adminLogout,
} from '../lib/adminApi';
import type { AdminLoginResult } from '../types/database';

interface AdminAuthContextValue {
  session: AdminLoginResult | null;
  token: string | null;
  username: string | null;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<AdminLoginResult>;
  logout: () => Promise<void>;
  changePassword: (oldPassword: string, newPassword: string) => Promise<void>;
  clearSession: () => void;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

function readSessionStorage(): AdminLoginResult | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AdminLoginResult;
    if (!parsed?.token || !parsed?.expires_at) return null;
    if (new Date(parsed.expires_at).getTime() <= Date.now()) {
      window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AdminLoginResult | null>(() => readSessionStorage());

  const clearSession = useCallback(() => {
    setSession(null);
    try {
      window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
  }, []);

  useEffect(() => {
    const onExpired = () => {
      clearSession();
    };
    window.addEventListener(ADMIN_SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(ADMIN_SESSION_EXPIRED_EVENT, onExpired);
  }, [clearSession]);

  const login = useCallback(async (username: string, password: string) => {
    const result = await adminLogin(username, password);
    try {
      window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(result));
    } catch {
      // Ignore storage error
    }
    setSession(result);
    return result;
  }, []);

  const logout = useCallback(async () => {
    const currentToken = session?.token;
    clearSession();
    if (currentToken) {
      try {
        await adminLogout(currentToken);
      } catch {
        // Ignore network errors during logout
      }
    }
  }, [session?.token, clearSession]);

  const changePassword = useCallback(
    async (oldPassword: string, newPassword: string) => {
      if (!session?.token) {
        throw new Error('Your admin session has expired. Please sign in again.');
      }
      await adminChangePassword(session.token, oldPassword, newPassword);
    },
    [session?.token],
  );

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      session,
      token: session?.token ?? null,
      username: session?.username ?? null,
      isAuthenticated: Boolean(session?.token),
      login,
      logout,
      changePassword,
      clearSession,
    }),
    [session, login, logout, changePassword, clearSession],
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used within an AdminAuthProvider');
  }
  return ctx;
}
