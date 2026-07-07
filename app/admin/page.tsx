'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BarChart3,
  Delete,
  LayoutGrid,
  Lock,
  Settings as SettingsIcon,
  UtensilsCrossed,
} from 'lucide-react';
import { usePos } from '@/providers/PosProvider';
import { ThemeToggle } from '@/components/ThemeToggle';
import { MenuEditor } from '@/components/admin/MenuEditor';
import { TableLayoutEditor } from '@/components/admin/TableLayoutEditor';
import { ReportsDashboard } from '@/components/admin/ReportsDashboard';
import { SettingsPanel } from '@/components/admin/SettingsPanel';

const AUTH_KEY = 'pide-pos-admin-auth';

type Section = 'menu' | 'layout' | 'reports' | 'settings';

const SECTIONS: { id: Section; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'menu', label: 'Ürünler', icon: UtensilsCrossed },
  { id: 'layout', label: 'Masa Düzeni', icon: LayoutGrid },
  { id: 'reports', label: 'Raporlar', icon: BarChart3 },
  { id: 'settings', label: 'Ayarlar', icon: SettingsIcon },
];

export default function AdminPage() {
  const { hydrated, settings } = usePos();
  const [authed, setAuthed] = useState(false);
  const [checked, setChecked] = useState(false);
  const [section, setSection] = useState<Section>('menu');

  useEffect(() => {
    setAuthed(sessionStorage.getItem(AUTH_KEY) === '1');
    setChecked(true);
  }, []);

  function handleUnlock() {
    sessionStorage.setItem(AUTH_KEY, '1');
    setAuthed(true);
  }

  if (!hydrated || !checked) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-100 dark:bg-slate-950">
        <p className="text-slate-500 dark:text-slate-400">Yükleniyor...</p>
      </div>
    );
  }

  if (!authed) {
    return <PinScreen correctPin={settings.pin} onUnlock={handleUnlock} />;
  }

  return (
    <div className="min-h-dvh flex flex-col bg-slate-100 dark:bg-slate-950">
      <header className="sticky top-0 z-10 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="max-w-3xl mx-auto px-3 py-3 flex items-center gap-3">
          <Link
            href="/"
            aria-label="Uygulamaya Dön"
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 px-3.5 text-sm font-semibold text-slate-700 dark:text-slate-200 active:scale-90 transition-transform"
          >
            <ArrowLeft size={18} />
            <span>Uygulamaya Dön</span>
          </Link>
          <h1 className="flex-1 text-lg font-extrabold text-slate-900 dark:text-white">
            Admin Paneli
          </h1>
          <ThemeToggle />
        </div>
        <div className="max-w-3xl mx-auto px-3 pb-2.5 flex gap-2 overflow-x-auto scrollbar-hide">
          {SECTIONS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setSection(id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                section === id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-3xl mx-auto w-full px-3 py-4 pb-16">
        {section === 'menu' && <MenuEditor />}
        {section === 'layout' && <TableLayoutEditor />}
        {section === 'reports' && <ReportsDashboard />}
        {section === 'settings' && <SettingsPanel />}
      </main>
    </div>
  );
}

// ── PIN screen ────────────────────────────────────────────────

function PinScreen({
  correctPin,
  onUnlock,
}: {
  correctPin: string;
  onUnlock: () => void;
}) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  function press(digit: string) {
    setError(false);
    const next = pin + digit;
    setPin(next);
    if (next.length >= correctPin.length) {
      if (next === correctPin) {
        onUnlock();
      } else {
        setError(true);
        setPin('');
      }
    }
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center gap-6 bg-slate-100 dark:bg-slate-950 p-6">
      <div className="flex flex-col items-center gap-2">
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/30">
          <Lock size={28} />
        </span>
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white mt-2">
          Admin Paneli
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {error ? (
            <span className="font-semibold text-red-500">
              Hatalı PIN, tekrar deneyin
            </span>
          ) : (
            'PIN kodunu girin'
          )}
        </p>
      </div>

      {/* PIN dots */}
      <div className="flex gap-3">
        {Array.from({ length: Math.max(correctPin.length, 4) }).map((_, i) => (
          <span
            key={i}
            className={`h-4 w-4 rounded-full transition-colors ${
              i < pin.length
                ? 'bg-blue-600'
                : 'bg-slate-300 dark:bg-slate-700'
            }`}
          />
        ))}
      </div>

      {/* Keypad */}
      <div className="grid grid-cols-3 gap-3 w-full max-w-[280px]">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button
            key={d}
            onClick={() => press(d)}
            className="aspect-square rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-2xl font-bold text-slate-900 dark:text-white shadow-sm active:scale-90 transition-transform"
          >
            {d}
          </button>
        ))}
        <Link
          href="/"
          aria-label="Uygulamaya Dön"
          className="flex aspect-square items-center justify-center rounded-2xl text-xs font-bold text-slate-500 dark:text-slate-400 active:scale-90 transition-transform text-center leading-tight"
        >
          Uygulamaya
          <br />
          Dön
        </Link>
        <button
          onClick={() => press('0')}
          className="aspect-square rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-2xl font-bold text-slate-900 dark:text-white shadow-sm active:scale-90 transition-transform"
        >
          0
        </button>
        <button
          onClick={() => setPin((p) => p.slice(0, -1))}
          aria-label="Sil"
          className="flex aspect-square items-center justify-center rounded-2xl text-slate-500 dark:text-slate-400 active:scale-90 transition-transform"
        >
          <Delete size={24} />
        </button>
      </div>
    </div>
  );
}
