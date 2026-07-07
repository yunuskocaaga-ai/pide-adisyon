'use client';

import { OpenOrders, RestaurantLayout, RestaurantTable } from '@/types';
import { formatTRY, orderTotal } from '@/lib/utils';
import { OBJECT_TYPE_META } from '@/lib/layoutObjects';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Converts floor units to CSS percentage styles for a given floor size. */
export function itemStyle(item: Box, floorW: number, floorH: number): React.CSSProperties {
  return {
    left: `${(item.x / floorW) * 100}%`,
    top: `${(item.y / floorH) * 100}%`,
    width: `${(item.width / floorW) * 100}%`,
    height: `${(item.height / floorH) * 100}%`,
  };
}

interface TableMapProps {
  layout: RestaurantLayout;
  openOrders: OpenOrders;
  selectedTableId?: string | null;
  onTableClick?: (table: RestaurantTable) => void;
}

export function TableMap({
  layout,
  openOrders,
  selectedTableId,
  onTableClick,
}: TableMapProps) {
  return (
    <div
      className="relative w-full overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-200/60 dark:bg-slate-900/60"
      style={{ aspectRatio: `${layout.width} / ${layout.height}` }}
    >
      {/* Visual-only floor fixtures — not interactive here */}
      {layout.objects.map((obj) => (
        <div
          key={obj.id}
          style={itemStyle(obj, layout.width, layout.height)}
          className={`absolute z-0 flex items-center justify-center rounded-md opacity-80 ${OBJECT_TYPE_META[obj.type].colorClass}`}
        >
          <span className="truncate px-1 text-center text-[10px] font-bold text-white/90">
            {obj.name}
          </span>
        </div>
      ))}

      {layout.tables.map((table) => {
        const order = openOrders[table.id];
        const isOpen = !!order && order.items.length > 0;
        const isSelected = selectedTableId === table.id;
        const total = orderTotal(order);

        return (
          <button
            key={table.id}
            onClick={() => onTableClick?.(table)}
            style={itemStyle(table, layout.width, layout.height)}
            className={`absolute z-10 flex flex-col items-center justify-center gap-0.5 shadow-md transition-all duration-150 active:scale-95 ${
              table.shape === 'circle' ? 'rounded-full' : 'rounded-xl'
            } ${
              isSelected
                ? 'z-20 bg-blue-600 text-white ring-4 ring-blue-300 dark:ring-blue-500/40'
                : isOpen
                  ? 'bg-gradient-to-br from-orange-500 to-red-500 text-white shadow-orange-500/40'
                  : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-2 border-slate-300 dark:border-slate-600'
            }`}
          >
            <span className="max-w-full truncate text-sm font-extrabold leading-none px-1 text-center">
              {table.name}
            </span>
            {isOpen && (
              <span className="text-xs font-bold tabular-nums leading-none opacity-95">
                {formatTRY(total)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
