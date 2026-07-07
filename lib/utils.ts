import { Category, MenuItem, Order, OrderItem, Portion, Sale } from '@/types';

export function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Turkish-aware slug for category identifiers. Falls back to a unique id if the name has no ASCII letters. */
const TURKISH_CHAR_MAP: Record<string, string> = {
  ı: 'i',
  ş: 's',
  ğ: 'g',
  ü: 'u',
  ö: 'o',
  ç: 'c',
};

export function slugify(name: string): string {
  const lower = name
    .toLocaleLowerCase('tr-TR')
    .split('')
    .map((ch) => TURKISH_CHAR_MAP[ch] ?? ch)
    .join('');
  const slug = lower
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return slug || uid();
}

export function formatTRY(amount: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function lineTotal(item: OrderItem): number {
  return item.unitPrice * item.quantity;
}

export function orderTotal(order: Order | null | undefined): number {
  if (!order) return 0;
  return order.items.reduce((sum, item) => sum + lineTotal(item), 0);
}

export function orderItemCount(order: Order | null | undefined): number {
  if (!order) return 0;
  return order.items.reduce((sum, item) => sum + item.quantity, 0);
}

/** Available portions of a menu item, sorted small → large. */
export function availablePortions(item: MenuItem): Portion[] {
  const order: Portion[] = ['1', '1.5', '2', 'single'];
  return order.filter((p) => typeof item.prices[p] === 'number');
}

export function portionLabel(portion?: Portion): string {
  if (!portion || portion === 'single') return '';
  return `${portion} porsiyon`;
}

/** Numeric portion size ("hamur" weight); 0 for single-price / undefined portions. */
export function parsePortionValue(portion?: Portion): number {
  if (!portion || portion === 'single') return 0;
  return parseFloat(portion);
}

export function hasEggExtra(item: OrderItem): boolean {
  return Array.isArray(item.extras) && item.extras.includes('egg');
}

/** How the item should read in cart/reports/kitchen ticket, e.g. "Kıymalı Yumurtalı". */
export function orderItemDisplayName(item: OrderItem): string {
  return hasEggExtra(item) ? `${item.name} Yumurtalı` : item.name;
}

/** Known drink names — always hidden from the kitchen ticket, even if a category flag is misconfigured. */
const KNOWN_DRINK_NAMES = new Set([
  'ayran',
  'sarımsaklı ayran',
  'kola',
  'kutu kola',
  'fanta',
  'sprite',
  'su',
  'şalgam',
]);

/** Known pide/kitchen product names, plus substrings that indicate a portioned food item. */
const KNOWN_KITCHEN_NAMES = new Set([
  'kıymalı',
  'kıymalı kaşarlı',
  'kuşbaşılı',
  'kuşbaşı kaşarlı',
  'peynirli',
  'kaşarlı',
  'sucuk kaşar',
  'saç kavurma',
  'köfte',
  'sade balık',
  'kaşarlı balık',
]);
const KNOWN_KITCHEN_TERMS = [
  'kıymalı',
  'kaşar',
  'kuşbaşı',
  'peynir',
  'sucuk',
  'kavurma',
  'köfte',
  'balık',
];

/**
 * Whether an order item belongs on the Mutfak Fişi (kitchen ticket). This is
 * deliberately an OR of several independent signals — no single one (in
 * particular, a resolved category's `kitchenVisible` flag) is allowed to
 * silently override the others, since existing order items may have been
 * added under an older/renamed/misconfigured category and would otherwise
 * vanish from the ticket despite obviously being a portioned kitchen item.
 */
export function isKitchenItem(
  item: OrderItem,
  menu: MenuItem[],
  categories: Category[]
): boolean {
  const key = item.name.trim().toLocaleLowerCase('tr-TR');
  if (KNOWN_DRINK_NAMES.has(key)) return false;

  const menuItem = menu.find((m) => m.id === item.menuItemId);
  const category = menuItem ? categories.find((c) => c.id === menuItem.categoryId) : undefined;
  if (category?.kitchenVisible) return true;

  if (item.portion === '1' || item.portion === '1.5' || item.portion === '2') return true;

  if (KNOWN_KITCHEN_NAMES.has(key)) return true;
  return KNOWN_KITCHEN_TERMS.some((term) => key.includes(term));
}

// ── Date helpers ─────────────────────────────────────────────

export function startOfDay(d: Date): Date {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  return r;
}

/** Week starts on Monday. */
export function startOfWeek(d: Date): Date {
  const r = startOfDay(d);
  const day = (r.getDay() + 6) % 7;
  r.setDate(r.getDate() - day);
  return r;
}

export function startOfMonth(d: Date): Date {
  const r = startOfDay(d);
  r.setDate(1);
  return r;
}

export type DateFilter = 'today' | 'week' | 'month' | 'all';

export function filterSales(sales: Sale[], filter: DateFilter): Sale[] {
  if (filter === 'all') return sales;
  const now = new Date();
  const from =
    filter === 'today'
      ? startOfDay(now)
      : filter === 'week'
        ? startOfWeek(now)
        : startOfMonth(now);
  return sales.filter((s) => new Date(s.closedAt) >= from);
}

export function salesTotal(sales: Sale[]): number {
  return sales.reduce((sum, s) => sum + s.total, 0);
}

export interface ProductStat {
  name: string;
  quantity: number;
  revenue: number;
}

/** Aggregates sold products by name (+portion for pides). */
export function productStats(sales: Sale[]): ProductStat[] {
  const map = new Map<string, ProductStat>();
  for (const sale of sales) {
    for (const item of sale.items) {
      const displayName = orderItemDisplayName(item);
      const label = item.portion && item.portion !== 'single'
        ? `${displayName} (${item.portion})`
        : displayName;
      const stat = map.get(label) ?? { name: label, quantity: 0, revenue: 0 };
      stat.quantity += item.quantity;
      stat.revenue += lineTotal(item);
      map.set(label, stat);
    }
  }
  return Array.from(map.values());
}

export interface DayRevenue {
  label: string;
  total: number;
}

/** Revenue per day for the last `days` days (oldest first). */
export function dailyRevenue(sales: Sale[], days: number): DayRevenue[] {
  const result: DayRevenue[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const day = startOfDay(now);
    day.setDate(day.getDate() - i);
    const next = new Date(day);
    next.setDate(next.getDate() + 1);
    const total = sales
      .filter((s) => {
        const d = new Date(s.closedAt);
        return d >= day && d < next;
      })
      .reduce((sum, s) => sum + s.total, 0);
    result.push({
      label: day.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit' }),
      total,
    });
  }
  return result;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('tr-TR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
