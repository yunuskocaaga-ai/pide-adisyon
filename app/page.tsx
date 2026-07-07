'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Settings } from 'lucide-react';
import { RestaurantTable } from '@/types';
import { usePos } from '@/providers/PosProvider';
import { TableMap } from '@/components/TableMap';
import { OrderPanel } from '@/components/OrderPanel';
import { ThemeToggle } from '@/components/ThemeToggle';
import { SyncStatusIndicator } from '@/components/SyncStatusIndicator';

export default function HomePage() {
  const { hydrated, layout, openOrders } = usePos();
  const [selectedTable, setSelectedTable] = useState<RestaurantTable | null>(
    null
  );

  const openCount = Object.values(openOrders).filter(
    (o) => o.items.length > 0
  ).length;

  // Selected table object may go stale if the layout changes; resolve fresh.
  const activeTable = selectedTable
    ? (layout.tables.find((t) => t.id === selectedTable.id) ?? null)
    : null;

  return (
    <div className="min-h-dvh flex flex-col bg-slate-100 dark:bg-slate-950">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="max-w-lg mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              🫓 Pide Adisyon
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-medium">
              {!hydrated
                ? 'Yükleniyor...'
                : openCount > 0
                  ? `${openCount} masa dolu · ${layout.tables.length - openCount} masa boş`
                  : 'Tüm masalar boş'}
            </p>
            <SyncStatusIndicator className="mt-0.5" />
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/admin"
              aria-label="Admin Paneli"
              className="flex h-11 items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 px-3.5 text-sm font-semibold text-slate-600 dark:text-slate-300 active:scale-90 transition-transform"
            >
              <Settings size={18} />
              <span>Admin Paneli</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Floor plan */}
      <main className="flex-1 max-w-lg mx-auto w-full px-3 py-4">
        <h2 className="text-sm font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide mb-2 px-1">
          Masalar
        </h2>
        {hydrated && (
          <TableMap
            layout={layout}
            openOrders={openOrders}
            onTableClick={setSelectedTable}
          />
        )}

        {/* Legend */}
        <div className="flex items-center gap-6 justify-center pt-4">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-lg bg-white dark:bg-slate-800 border-2 border-slate-300 dark:border-slate-600" />
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Boş
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-lg bg-gradient-to-br from-orange-500 to-red-500" />
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Dolu
            </span>
          </div>
        </div>
      </main>

      {/* Order panel overlay */}
      {activeTable && (
        <OrderPanel table={activeTable} onBack={() => setSelectedTable(null)} />
      )}
    </div>
  );
}
