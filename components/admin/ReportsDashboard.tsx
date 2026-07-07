'use client';

import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Receipt, TrendingUp, Wallet } from 'lucide-react';
import { Sale } from '@/types';
import { usePos } from '@/providers/PosProvider';
import {
  DateFilter,
  dailyRevenue,
  filterSales,
  formatDateTime,
  formatTRY,
  lineTotal,
  orderItemDisplayName,
  portionLabel,
  productStats,
  salesTotal,
} from '@/lib/utils';

const FILTERS: { id: DateFilter; label: string }[] = [
  { id: 'today', label: 'Bugün' },
  { id: 'week', label: 'Bu Hafta' },
  { id: 'month', label: 'Bu Ay' },
  { id: 'all', label: 'Tümü' },
];

export function ReportsDashboard() {
  const { sales } = usePos();
  const [filter, setFilter] = useState<DateFilter>('today');

  const filtered = useMemo(() => filterSales(sales, filter), [sales, filter]);
  const todayTotal = useMemo(() => salesTotal(filterSales(sales, 'today')), [sales]);
  const weekTotal = useMemo(() => salesTotal(filterSales(sales, 'week')), [sales]);
  const monthTotal = useMemo(() => salesTotal(filterSales(sales, 'month')), [sales]);

  const filteredTotal = salesTotal(filtered);
  const avg = filtered.length > 0 ? filteredTotal / filtered.length : 0;

  const stats = useMemo(() => productStats(filtered), [filtered]);
  const bySold = [...stats].sort((a, b) => b.quantity - a.quantity).slice(0, 5);
  const byRevenue = [...stats].sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  const days = useMemo(() => dailyRevenue(sales, 7), [sales]);
  const maxDay = Math.max(...days.map((d) => d.total), 1);

  return (
    <div className="space-y-4">
      <h2 className="text-base font-bold text-slate-900 dark:text-white">
        Satış Raporları
      </h2>

      {/* Overview cards */}
      <div className="grid grid-cols-3 gap-2">
        <StatCard label="Bugünkü Ciro" value={formatTRY(todayTotal)} accent />
        <StatCard label="Bu Haftaki Ciro" value={formatTRY(weekTotal)} />
        <StatCard label="Bu Ayki Ciro" value={formatTRY(monthTotal)} />
      </div>

      {/* Daily revenue chart */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200 mb-3">
          <TrendingUp size={16} className="text-blue-500" />
          Son 7 Gün Ciro
        </h3>
        <div className="flex items-end gap-1.5 h-32">
          {days.map((d) => (
            <div key={d.label} className="flex flex-1 flex-col items-center gap-1 min-w-0">
              <span className="text-[10px] font-bold tabular-nums text-slate-500 dark:text-slate-400">
                {d.total > 0 ? formatTRY(d.total) : ''}
              </span>
              <div
                className="w-full rounded-t-md bg-blue-500/80 dark:bg-blue-500 min-h-[2px] transition-all"
                style={{ height: `${(d.total / maxDay) * 100}%` }}
              />
              <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
                {d.label}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Filter */}
      <div className="flex gap-2 overflow-x-auto scrollbar-hide">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              filter === f.id
                ? 'bg-blue-600 text-white'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Filtered stats */}
      <div className="grid grid-cols-3 gap-2">
        <StatCard label="Ciro" value={formatTRY(filteredTotal)} accent />
        <StatCard label="Kapanan Hesap" value={String(filtered.length)} />
        <StatCard label="Ortalama Hesap" value={formatTRY(Math.round(avg))} />
      </div>

      {/* Best sellers */}
      <div className="grid gap-3 sm:grid-cols-2">
        <RankList
          title="En Çok Satan Ürünler"
          rows={bySold.map((s) => ({
            name: s.name,
            value: `${s.quantity} adet`,
            ratio: s.quantity / (bySold[0]?.quantity || 1),
          }))}
        />
        <RankList
          title="En Çok Ciro Getiren Ürünler"
          rows={byRevenue.map((s) => ({
            name: s.name,
            value: formatTRY(s.revenue),
            ratio: s.revenue / (byRevenue[0]?.revenue || 1),
          }))}
        />
      </div>

      {/* Recent sales */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200 mb-2">
          <Receipt size={16} className="text-blue-500" />
          Kapanan Hesaplar ({filtered.length})
        </h3>
        {filtered.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
            Bu dönemde kapanan hesap yok.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.slice(0, 50).map((sale) => (
              <SaleRow key={sale.id} sale={sale} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function StatCard({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl p-3 border ${
        accent
          ? 'bg-blue-600 border-blue-600 text-white'
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
      }`}
    >
      <p
        className={`text-[11px] font-semibold leading-tight ${
          accent ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
        }`}
      >
        {label}
      </p>
      <p
        className={`mt-1 font-extrabold tabular-nums text-sm sm:text-base ${
          accent ? 'text-white' : 'text-slate-900 dark:text-white'
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function RankList({
  title,
  rows,
}: {
  title: string;
  rows: { name: string; value: string; ratio: number }[];
}) {
  return (
    <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
      <h3 className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200 mb-3">
        <Wallet size={16} className="text-blue-500" />
        {title}
      </h3>
      {rows.length === 0 ? (
        <p className="py-4 text-center text-sm text-slate-500 dark:text-slate-400">
          Veri yok.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((row, i) => (
            <li key={row.name}>
              <div className="flex items-center justify-between text-sm mb-1">
                <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                  {i + 1}. {row.name}
                </span>
                <span className="font-bold tabular-nums text-slate-900 dark:text-white shrink-0 ml-2">
                  {row.value}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-blue-500"
                  style={{ width: `${Math.max(row.ratio * 100, 4)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SaleRow({ sale }: { sale: Sale }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-3 py-3 text-left"
      >
        <div className="min-w-0 flex-1">
          <p className="font-bold text-slate-900 dark:text-white leading-tight">
            {sale.tableName}
          </p>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {formatDateTime(sale.closedAt)} ·{' '}
            {sale.items.reduce((s, i) => s + i.quantity, 0)} ürün
          </p>
        </div>
        <span className="font-extrabold tabular-nums text-slate-900 dark:text-white">
          {formatTRY(sale.total)}
        </span>
        {open ? (
          <ChevronUp size={18} className="text-slate-400 shrink-0" />
        ) : (
          <ChevronDown size={18} className="text-slate-400 shrink-0" />
        )}
      </button>
      {open && (
        <div className="pb-3 pl-1 space-y-1">
          {sale.items.map((item) => (
            <p
              key={item.id}
              className="text-sm text-slate-600 dark:text-slate-300 tabular-nums"
            >
              {item.quantity}× {orderItemDisplayName(item)}
              {portionLabel(item.portion) && ` (${portionLabel(item.portion)})`}
              {' — '}
              {formatTRY(lineTotal(item))}
            </p>
          ))}
          {sale.note && (
            <p className="text-sm italic text-slate-500 dark:text-slate-400">
              Not: {sale.note}
            </p>
          )}
        </div>
      )}
    </li>
  );
}
