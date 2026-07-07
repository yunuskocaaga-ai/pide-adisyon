'use client';

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { LOCAL_AUTH_FLAG_KEY, LOCAL_FALLBACK_PIN } from '@/lib/auth';

type AuthStatus = 'checking' | 'authed' | 'unauthed';

interface LoginResult {
  ok: boolean;
  error?: string;
}

interface AuthContextValue {
  status: AuthStatus;
  /** False when /api/auth/* isn't reachable (e.g. plain `next dev` without Pages Functions). */
  apiAvailable: boolean;
  login: (pin: string) => Promise<LoginResult>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('checking');
  const [apiAvailable, setApiAvailable] = useState(true);

  const localFallbackLogin = useCallback((pin: string): LoginResult => {
    if (pin === LOCAL_FALLBACK_PIN) {
      localStorage.setItem(LOCAL_AUTH_FLAG_KEY, '1');
      setStatus('authed');
      return { ok: true };
    }
    return { ok: false, error: 'Hatalı PIN' };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function check() {
      let res: Response;
      try {
        res = await fetch('/api/auth/me', { credentials: 'include' });
      } catch {
        if (cancelled) return;
        setApiAvailable(false);
        setStatus(localStorage.getItem(LOCAL_AUTH_FLAG_KEY) === '1' ? 'authed' : 'unauthed');
        return;
      }
      if (cancelled) return;
      if (res.status === 404) {
        setApiAvailable(false);
        setStatus(localStorage.getItem(LOCAL_AUTH_FLAG_KEY) === '1' ? 'authed' : 'unauthed');
        return;
      }
      setApiAvailable(true);
      try {
        const data = (await res.json()) as { authenticated: boolean };
        setStatus(data.authenticated ? 'authed' : 'unauthed');
      } catch {
        setStatus('unauthed');
      }
    }

    check();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async (pin: string): Promise<LoginResult> => {
      if (!apiAvailable) return localFallbackLogin(pin);

      let res: Response;
      try {
        res = await fetch('/api/auth/login', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin }),
        });
      } catch {
        setApiAvailable(false);
        return localFallbackLogin(pin);
      }

      if (res.status === 404) {
        setApiAvailable(false);
        return localFallbackLogin(pin);
      }
      if (res.ok) {
        setStatus('authed');
        return { ok: true };
      }
      return { ok: false, error: 'Hatalı PIN' };
    },
    [apiAvailable, localFallbackLogin]
  );

  const logout = useCallback(async () => {
    localStorage.removeItem(LOCAL_AUTH_FLAG_KEY);
    if (apiAvailable) {
      try {
        await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
      } catch {
        // Cookie may already be gone or the API is unreachable — nothing more to do.
      }
    }
    setStatus('unauthed');
  }, [apiAvailable]);

  return (
    <AuthContext.Provider value={{ status, apiAvailable, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
