'use client';

import { FormEvent, useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';

export function LoginScreen() {
  const { login } = useAuth();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!pin || submitting) return;
    setSubmitting(true);
    setError(false);
    const result = await login(pin);
    setSubmitting(false);
    if (!result.ok) {
      setError(true);
      setPin('');
    }
  }

  return (
    <div className="min-h-dvh flex items-center justify-center bg-slate-100 dark:bg-slate-950 p-6">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl p-8 flex flex-col items-center gap-5"
      >
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/30">
          <Lock size={28} />
        </span>
        <div className="text-center">
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Pide Adisyon
          </h1>
          <p className="mt-1 flex items-center justify-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
            <ShieldCheck size={14} />
            Güvenli giriş gerekli
          </p>
        </div>

        <div className="w-full">
          <label
            htmlFor="site-pin"
            className="mb-1.5 block text-sm font-semibold text-slate-600 dark:text-slate-300"
          >
            Giriş PIN&apos;i
          </label>
          <input
            id="site-pin"
            type="password"
            inputMode="numeric"
            autoFocus
            value={pin}
            onChange={(e) => {
              setPin(e.target.value.replace(/\D/g, '').slice(0, 8));
              setError(false);
            }}
            className="w-full rounded-2xl bg-slate-100 dark:bg-slate-800 border-2 border-transparent focus:border-blue-500 focus:outline-none p-4 text-center text-3xl tracking-[0.5em] font-bold text-slate-900 dark:text-white"
            placeholder="••••"
          />
          {error && (
            <p className="mt-2 text-center text-sm font-semibold text-red-500">Hatalı PIN</p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting || pin.length === 0}
          className="w-full rounded-2xl bg-blue-600 py-4 text-lg font-bold text-white active:scale-95 transition-transform disabled:opacity-50"
        >
          Giriş Yap
        </button>
      </form>
    </div>
  );
}
