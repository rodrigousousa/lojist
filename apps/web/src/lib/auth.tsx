'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import type { Permission } from '@lojist/shared';
import { api, refreshSession, setAccessToken, setSessionLostHandler } from './api';
import type { Session } from './types';

interface AuthState {
  session: Session | null;
  loading: boolean;
  login(email: string, password: string): Promise<Session>;
  logout(): Promise<void>;
  reload(): Promise<void>;
  can(p: Permission): boolean;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMe = useCallback(async () => {
    const me = await api<Session>('/auth/me');
    setSession(me);
    return me;
  }, []);

  useEffect(() => {
    setSessionLostHandler(() => {
      setSession(null);
      setAccessToken(null);
      router.replace('/login');
    });
    (async () => {
      try {
        if (await refreshSession()) await loadMe();
      } catch {
        setSession(null);
      } finally {
        setLoading(false);
      }
    })();
  }, [loadMe, router]);

  const value = useMemo<AuthState>(
    () => ({
      session,
      loading,
      async login(email, password) {
        const res = await api<{ accessToken: string }>('/auth/login', { method: 'POST', json: { email, password } });
        setAccessToken(res.accessToken);
        return loadMe();
      },
      async logout() {
        await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
        setAccessToken(null);
        setSession(null);
        router.replace('/login');
      },
      async reload() {
        await loadMe();
      },
      can(p) {
        return !!session?.user.permissions.includes(p);
      },
    }),
    [session, loading, loadMe, router],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth fora do AuthProvider');
  return ctx;
}
