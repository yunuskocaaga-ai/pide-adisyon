import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import './globals.css';
import { ThemeProvider } from '@/providers/ThemeProvider';
import { PosProvider } from '@/providers/PosProvider';
import { AuthProvider } from '@/providers/AuthProvider';
import { CloudSyncProvider } from '@/providers/CloudSyncProvider';
import { ClientOnly } from '@/components/ClientOnly';
import { AuthGate } from '@/components/AuthGate';

export const metadata: Metadata = {
  title: 'Pide Adisyon',
  description: 'Pide restoranı garson adisyon uygulaması',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Pide Adisyon',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/icon-192.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#0f172a' },
    { media: '(prefers-color-scheme: light)', color: '#f8fafc' },
  ],
};

const isProd = process.env.NODE_ENV === 'production';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr" suppressHydrationWarning>
      {/*
        suppressHydrationWarning on html/body/#app-root: browser extensions
        (grammar checkers, form fillers, etc.) inject attributes such as
        bis_skin_checked, bis_register, or __processed_* into these nodes
        before React hydrates. That's an extension modifying the DOM, not an
        app bug — see README for how to confirm (incognito / extensions off).
      */}
      <body suppressHydrationWarning className="antialiased min-h-screen">
        <div id="app-root" suppressHydrationWarning>
          <ThemeProvider>
            <ClientOnly>
              <AuthProvider>
                <AuthGate>
                  <PosProvider>
                    <CloudSyncProvider>{children}</CloudSyncProvider>
                  </PosProvider>
                </AuthGate>
              </AuthProvider>
            </ClientOnly>
          </ThemeProvider>
        </div>

        {/* Service worker: registered in production only. In development we
            actively unregister any leftover SW and clear its caches, since a
            stale prod service worker serving old chunk hashes is a common
            cause of "__webpack_modules__[id] is not a function" in dev. */}
        <Script
          id="sw-register"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                if (${isProd}) {
                  window.addEventListener('load', function () {
                    navigator.serviceWorker.register('/sw.js').catch(function (err) {
                      console.warn('SW registration failed:', err);
                    });
                  });
                } else {
                  navigator.serviceWorker.getRegistrations().then(function (regs) {
                    regs.forEach(function (reg) { reg.unregister(); });
                  });
                  if (window.caches) {
                    caches.keys().then(function (keys) {
                      keys.forEach(function (key) { caches.delete(key); });
                    });
                  }
                }
              }
            `,
          }}
        />
      </body>
    </html>
  );
}
