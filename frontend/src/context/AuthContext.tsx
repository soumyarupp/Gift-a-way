import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ApiMode } from '@/config/env';
import { getApiMode, setApiMode as persistApiMode } from '@/services/api';
import { authService } from '@/services/auth';
import type { AuthSession, User, UserRole } from '@/types';

const SESSION_STORAGE_KEY = 'santasort_session';

interface AuthContextValue {
  session: AuthSession | null;
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  apiMode: ApiMode;
  setApiMode: (mode: ApiMode) => void;
  loginDemo: (role: UserRole) => Promise<User>;
  loginWithEmail: (email: string, password: string) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    role: 'organizer' | 'participant';
    department?: string;
    inviteCode?: string;
  }) => Promise<User>;
  updateCurrentUser: (updates: Partial<User>) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [apiMode, setApiModeState] = useState<ApiMode>(() => getApiMode());

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AuthSession;
        if (parsed?.user && parsed.expiresAt > Date.now()) {
          setSession(parsed);
        } else {
          localStorage.removeItem(SESSION_STORAGE_KEY);
        }
      }
    } catch {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const persistSession = useCallback((next: AuthSession | null) => {
    setSession(next);
    try {
      if (next) {
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(next));
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  const loginDemo = useCallback(
    async (role: UserRole) => {
      const next = await authService.loginDemo(role);
      persistSession(next);
      return next.user;
    },
    [persistSession]
  );

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const next = await authService.login(email, password);
      persistSession(next);
      return next.user;
    },
    [persistSession]
  );

  const register = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      role: 'organizer' | 'participant';
      department?: string;
      inviteCode?: string;
    }) => {
      const next = await authService.register(payload);
      persistSession(next);
      return next.user;
    },
    [persistSession]
  );

  const updateCurrentUser = useCallback(
    async (updates: Partial<User>) => {
      if (!session) return;
      const updatedUser = await authService.updateProfile(session.user, updates);
      persistSession({ ...session, user: updatedUser });
    },
    [persistSession, session]
  );

  const logout = useCallback(() => {
    persistSession(null);
  }, [persistSession]);

  const setApiMode = useCallback((mode: ApiMode) => {
    persistApiMode(mode);
    setApiModeState(mode);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        isAuthenticated: Boolean(session?.user),
        isLoading,
        apiMode,
        setApiMode,
        loginDemo,
        loginWithEmail,
        register,
        updateCurrentUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
