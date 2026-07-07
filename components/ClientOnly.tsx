'use client';

import { useEffect, useState } from 'react';

/**
 * Defers rendering of `children` until after the client has mounted.
 *
 * The app's state lives entirely in localStorage, so it cannot be rendered
 * identically on the server. Rather than let React hydrate real content
 * against a guessed server render (and risk a mismatch — including ones
 * caused by browser extensions injecting attributes like `bis_skin_checked`
 * before hydration runs), we render a stable loading shell on the server
 * and on the very first client render, then swap in the real app as a
 * fresh client-side render once mounted.
 */
export function ClientOnly({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div
        suppressHydrationWarning
        className="min-h-dvh flex items-center justify-center bg-slate-100 dark:bg-slate-950 text-slate-500 dark:text-slate-400"
      >
        Yükleniyor...
      </div>
    );
  }

  return <>{children}</>;
}
