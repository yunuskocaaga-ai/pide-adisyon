import { LayoutObjectType } from '@/types';

export const OBJECT_TYPES: LayoutObjectType[] = [
  'wall',
  'divider',
  'door',
  'cashier',
  'kitchen',
  'custom',
];

export const OBJECT_TYPE_META: Record<
  LayoutObjectType,
  { label: string; defaultWidth: number; defaultHeight: number; colorClass: string }
> = {
  wall: { label: 'Duvar', defaultWidth: 220, defaultHeight: 20, colorClass: 'bg-slate-600 dark:bg-slate-500' },
  divider: { label: 'Bölme', defaultWidth: 20, defaultHeight: 160, colorClass: 'bg-slate-400 dark:bg-slate-600' },
  door: { label: 'Kapı', defaultWidth: 90, defaultHeight: 20, colorClass: 'bg-amber-400 dark:bg-amber-500' },
  cashier: { label: 'Kasa', defaultWidth: 140, defaultHeight: 70, colorClass: 'bg-purple-500' },
  kitchen: { label: 'Mutfak', defaultWidth: 200, defaultHeight: 160, colorClass: 'bg-emerald-600' },
  custom: { label: 'Özel', defaultWidth: 120, defaultHeight: 80, colorClass: 'bg-slate-300 dark:bg-slate-700' },
};
