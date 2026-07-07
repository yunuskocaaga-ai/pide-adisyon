'use client';

import { ReactNode } from 'react';
import { useAuth } from '@/providers/AuthProvider';
import { LoginScreen } from '@/components/LoginScreen';

/** Blocks rendering of the POS/admin tree until the site-wide login succeeds. */
export function AuthGate({ children }: { children: ReactNode }) {
  const { status } = useAuth();

  if (status === 'checking') {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-100 dark:bg-slate-950 text-slate-500 dark:text-slate-400">
        Yükleniyor...
      </div>
    );
  }

  if (status === 'unauthed') {
    return <LoginScreen />;
  }

  return <>{children}</>;
}
