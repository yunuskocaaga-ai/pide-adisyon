'use client';

import { useState } from 'react';
import { ChefHat, Copy, X } from 'lucide-react';
import { Order, RestaurantTable } from '@/types';
import { usePos } from '@/providers/PosProvider';
import { portionLabel } from '@/lib/utils';
import {
  buildKitchenTicket,
  buildTicketText,
  computePrepSummary,
  formatHamurNumber,
  formatPrepSummaryLine,
} from '@/lib/mutfakFisi';

interface MutfakFisiProps {
  table: RestaurantTable;
  order: Order | undefined;
  onClose: () => void;
}

export function MutfakFisi({ table, order, onClose }: MutfakFisiProps) {
  const { menu, categories } = usePos();
  const [copied, setCopied] = useState(false);

  const items = order?.items ?? [];
  const groups = buildKitchenTicket(items, menu, categories);
  const prepEntries = computePrepSummary(items, menu, categories);
  const overallTotal = groups.reduce((sum, g) => sum + g.total, 0);
  const ticketText = buildTicketText(table.name, groups, prepEntries, overallTotal, order?.note ?? '');

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(ticketText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable (permissions/insecure context) — nothing sensible to do.
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-lg flex-col rounded-t-3xl bg-white dark:bg-slate-900 animate-slide-up max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 p-4 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <ChefHat size={22} />
            </span>
            <div>
              <h2 className="text-lg font-extrabold leading-tight text-slate-900 dark:text-white">
                MUTFAK FİŞİ
              </h2>
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                {table.name}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Kapat"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {groups.length === 0 ? (
            <p className="py-10 text-center text-base font-semibold text-slate-500 dark:text-slate-400">
              Mutfağa gönderilecek ürün yok.
            </p>
          ) : (
            <>
              {groups.map((g) => (
                <div key={g.displayName}>
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    {g.displayName}
                  </h3>
                  <ul className="mt-1 space-y-0.5">
                    {g.portionLines.map((p, i) => (
                      <li key={i} className="text-base text-slate-700 dark:text-slate-300">
                        - {portionLabel(p)}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-sm font-bold text-slate-500 dark:text-slate-400">
                    Toplam: {formatHamurNumber(g.total)} tane {g.displayName}
                  </p>
                </div>
              ))}

              {prepEntries.length > 0 && (
                <div className="rounded-2xl bg-slate-100 dark:bg-slate-800/60 p-3">
                  <h3 className="mb-1 text-sm font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Hazırlık Özeti
                  </h3>
                  {prepEntries.map((entry) => (
                    <p
                      key={entry.base}
                      className="text-base font-semibold text-slate-800 dark:text-slate-200"
                    >
                      {formatPrepSummaryLine(entry)}
                    </p>
                  ))}
                </div>
              )}

              <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
                <p className="text-sm font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Genel Toplam:
                </p>
                <p className="text-2xl font-extrabold text-slate-900 dark:text-white">
                  {formatHamurNumber(overallTotal)} hamur
                </p>
              </div>
            </>
          )}

          {order?.note && (
            <div>
              <p className="text-sm font-bold text-slate-500 dark:text-slate-400">Not:</p>
              <p className="text-base text-slate-700 dark:text-slate-200">{order.note}</p>
            </div>
          )}
        </div>

        <div
          className="flex gap-2 border-t border-slate-200 dark:border-slate-800 p-4"
          style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
        >
          <button
            onClick={handleCopy}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-slate-100 dark:bg-slate-800 py-3.5 font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-transform"
          >
            <Copy size={18} />
            {copied ? 'Kopyalandı ✓' : 'Kopyala'}
          </button>
          <button
            onClick={onClose}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-blue-600 py-3.5 font-bold text-white active:scale-95 transition-transform"
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
}
