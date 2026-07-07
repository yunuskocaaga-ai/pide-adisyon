import { Category, MenuItem, OrderItem, Portion } from '@/types';
import { hasEggExtra, isKitchenItem, orderItemDisplayName, parsePortionValue, portionLabel } from './utils';

// ── Kitchen ticket (grouped by display name) ──────────────────

export interface KitchenTicketGroup {
  displayName: string;
  /** One entry per ordered portion, expanded by quantity, e.g. qty 2 @ 1.5 → ['1.5','1.5']. */
  portionLines: Portion[];
  /** Hamur/dough-equivalent total for this group (sum of portion value × quantity). */
  total: number;
}

export function buildKitchenTicket(
  items: OrderItem[],
  menu: MenuItem[],
  categories: Category[]
): KitchenTicketGroup[] {
  const groups = new Map<string, KitchenTicketGroup>();
  for (const item of items) {
    if (!isKitchenItem(item, menu, categories)) continue;
    const displayName = orderItemDisplayName(item);
    let group = groups.get(displayName);
    if (!group) {
      group = { displayName, portionLines: [], total: 0 };
      groups.set(displayName, group);
    }
    if (item.portion) {
      for (let i = 0; i < item.quantity; i++) group.portionLines.push(item.portion);
    }
    group.total += parsePortionValue(item.portion) * item.quantity;
  }
  return Array.from(groups.values());
}

// ── Hazırlık Özeti (grouped by base filling) ───────────────────

export interface BaseFillingInfo {
  base: string;
  modifiers: string[];
}

const KNOWN_BASE_FILLINGS: Record<string, { base: string; modifiers: string[] }> = {
  'kıymalı': { base: 'kıymalı', modifiers: [] },
  'kıymalı kaşarlı': { base: 'kıymalı', modifiers: ['kaşarlı'] },
  'kuşbaşılı': { base: 'kuşbaşılı', modifiers: [] },
  'kuşbaşı kaşarlı': { base: 'kuşbaşılı', modifiers: ['kaşarlı'] },
  'kaşarlı': { base: 'kaşarlı', modifiers: [] },
  'peynirli': { base: 'peynirli', modifiers: [] },
  'sucuk kaşar': { base: 'sucuk', modifiers: ['kaşarlı'] },
  'saç kavurma': { base: 'saç kavurma', modifiers: [] },
  'köfte': { base: 'köfte', modifiers: [] },
  'sade balık': { base: 'balık', modifiers: ['sade'] },
  'kaşarlı balık': { base: 'balık', modifiers: ['kaşarlı'] },
};

/** Base filling + modifiers for a product name, unknown names fall back to the lowercased name itself. */
export function baseFillingFor(productName: string, hasEgg: boolean): BaseFillingInfo {
  const key = productName.trim().toLocaleLowerCase('tr-TR');
  const known = KNOWN_BASE_FILLINGS[key];
  const base = known?.base ?? key;
  const modifiers = [...(known?.modifiers ?? [])];
  if (hasEgg) modifiers.push('yumurtalı');
  return { base, modifiers };
}

export interface PrepSummaryEntry {
  base: string;
  total: number;
  /**
   * Exact modifier COMBINATION (e.g. "kaşarlı", "kaşarlı yumurtalı") → hamur
   * amount, in first-seen order. Modifiers are never summed independently —
   * an item that's both kaşarlı and yumurtalı contributes to the combined
   * "kaşarlı yumurtalı" key only, not to separate "kaşarlı" and "yumurtalı"
   * totals. Plain (no-modifier) items are counted in `total` but have no
   * entry here.
   */
  combinationTotals: Record<string, number>;
}

/** Groups kitchen items by base filling for the "Hazırlık Özeti" block. */
export function computePrepSummary(
  items: OrderItem[],
  menu: MenuItem[],
  categories: Category[]
): PrepSummaryEntry[] {
  const map = new Map<string, PrepSummaryEntry>();
  for (const item of items) {
    if (!isKitchenItem(item, menu, categories)) continue;
    const weight = parsePortionValue(item.portion) * item.quantity;
    if (weight === 0) continue;
    const { base, modifiers } = baseFillingFor(item.name, hasEggExtra(item));
    let entry = map.get(base);
    if (!entry) {
      entry = { base, total: 0, combinationTotals: {} };
      map.set(base, entry);
    }
    entry.total += weight;
    if (modifiers.length > 0) {
      const combo = modifiers.join(' ');
      entry.combinationTotals[combo] = (entry.combinationTotals[combo] ?? 0) + weight;
    }
  }
  return Array.from(map.values());
}

/** Clean decimal formatting: 3.5 not 3.50, 4 not 4.0. */
export function formatHamurNumber(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/**
 * Turkish possessive-suffix formatting for a modifier amount inside the
 * Hazırlık Özeti parentheses, e.g. "2’si", "3.5’i". Only used for modifier
 * parts — the base total (e.g. "2 kıymalı") is unaffected.
 */
export function formatModifierAmount(amount: number): string {
  const str = formatHamurNumber(amount);
  if (str.endsWith('.5')) return `${str}’i`;
  switch (amount) {
    case 1:
      return `${str}’i`;
    case 2:
      return `${str}’si`;
    case 3:
      return `${str}’ü`;
    case 4:
      return `${str}’ü`;
    case 5:
      return `${str}’i`;
    case 6:
      return `${str}’sı`;
    case 7:
      return `${str}’si`;
    case 8:
      return `${str}’i`;
    case 9:
      return `${str}’u`;
    case 10:
      return `${str}’u`;
    default:
      return `${str}’i`;
  }
}

export function formatPrepSummaryLine(entry: PrepSummaryEntry): string {
  const totalStr = formatHamurNumber(entry.total);
  const modParts = Object.entries(entry.combinationTotals).map(
    ([combo, amt]) => `${formatModifierAmount(amt)} ${combo}`
  );
  if (modParts.length === 0) return `${totalStr} ${entry.base}`;
  return `${totalStr} ${entry.base} (${modParts.join(', ')})`;
}

// ── Plain-text ticket for the "Kopyala" button ─────────────────

export function buildTicketText(
  tableName: string,
  groups: KitchenTicketGroup[],
  prepEntries: PrepSummaryEntry[],
  overallTotal: number,
  note: string
): string {
  const lines: string[] = ['MUTFAK FİŞİ', tableName, ''];

  if (groups.length === 0) {
    lines.push('Mutfağa gönderilecek ürün yok.');
  } else {
    for (const g of groups) {
      lines.push(g.displayName);
      for (const p of g.portionLines) lines.push(`- ${portionLabel(p)}`);
      lines.push(`Toplam: ${formatHamurNumber(g.total)} tane ${g.displayName}`);
      lines.push('');
    }
    if (prepEntries.length > 0) {
      lines.push('Hazırlık Özeti:');
      for (const entry of prepEntries) lines.push(formatPrepSummaryLine(entry));
      lines.push('');
    }
    lines.push('Genel Toplam:');
    lines.push(`${formatHamurNumber(overallTotal)} hamur`);
  }

  if (note) {
    lines.push('');
    lines.push('Not:');
    lines.push(note);
  }

  return lines.join('\n');
}
