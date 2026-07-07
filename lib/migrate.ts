import {
  Category,
  MenuItem,
  OpenOrders,
  OrderItem,
  RestaurantLayout,
  RestaurantTable,
  Sale,
} from '@/types';
import { DEFAULT_CATEGORIES, DEFAULT_LAYOUT } from './defaults';
import {
  LEGACY_TABLES_KEY,
  META_KEY,
  readRaw,
  STORAGE_KEYS,
  writeRaw,
} from './storage';
import { slugify, uid } from './utils';

const MIGRATION_VERSION = 3;

/** Shape of a pre-v2 MenuItem, before categories became a first-class model. */
interface LegacyMenuItem extends Partial<MenuItem> {
  category?: string;
  type?: string;
}

/** Shape of a pre-v2 OrderItem, before categoryName replaced the raw category name field. */
interface LegacyOrderItem extends Partial<OrderItem> {
  category?: string;
}

function migrateCategoriesAndMenu(): Category[] {
  let categories = readRaw<Category[]>(STORAGE_KEYS.categories);
  if (!categories || categories.length === 0) {
    categories = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
  }

  function findOrCreateCategory(name: string, looksLikePide: boolean): Category {
    const existing = categories!.find(
      (c) => c.name.toLocaleLowerCase('tr-TR') === name.toLocaleLowerCase('tr-TR')
    );
    if (existing) return existing;
    const productType = looksLikePide ? 'pide' : 'simple';
    const created: Category = {
      id: uid(),
      name,
      slug: slugify(name),
      sortOrder: categories!.length,
      active: true,
      productType,
      kitchenVisible: productType === 'pide',
    };
    categories!.push(created);
    return created;
  }

  const rawMenu = readRaw<LegacyMenuItem[]>(STORAGE_KEYS.menu);
  if (rawMenu) {
    let changed = false;
    const migrated = rawMenu.map((item) => {
      if (item.categoryId) return item as MenuItem;
      changed = true;
      const looksLikePide = (['1', '1.5', '2'] as const).some(
        (k) => typeof item.prices?.[k] === 'number'
      );
      const cat = findOrCreateCategory(item.category ?? 'Diğer', looksLikePide);
      const next: LegacyMenuItem = { ...item, categoryId: cat.id };
      delete next.category;
      delete next.type;
      return next as MenuItem;
    });
    if (changed) writeRaw(STORAGE_KEYS.menu, migrated);
  }

  writeRaw(STORAGE_KEYS.categories, categories);
  return categories;
}

function migrateLayout(): void {
  const existing = readRaw<RestaurantLayout>(STORAGE_KEYS.layout);
  if (existing) return;

  const legacyTables = readRaw<RestaurantTable[]>(LEGACY_TABLES_KEY);
  if (legacyTables && legacyTables.length > 0) {
    const OLD_W = 100;
    const OLD_H = 140;
    const tables: RestaurantTable[] = legacyTables.map((t) => ({
      ...t,
      x: Math.round((t.x / OLD_W) * DEFAULT_LAYOUT.width),
      y: Math.round((t.y / OLD_H) * DEFAULT_LAYOUT.height),
      width: Math.round((t.width / OLD_W) * DEFAULT_LAYOUT.width),
      height: Math.round((t.height / OLD_H) * DEFAULT_LAYOUT.height),
    }));
    writeRaw(STORAGE_KEYS.layout, {
      width: DEFAULT_LAYOUT.width,
      height: DEFAULT_LAYOUT.height,
      tables,
      objects: [],
    } satisfies RestaurantLayout);
  } else {
    writeRaw(STORAGE_KEYS.layout, DEFAULT_LAYOUT);
  }
}

function migrateOrderItem(item: LegacyOrderItem): OrderItem {
  if (item.categoryName !== undefined) return item as OrderItem;
  const { category, ...rest } = item;
  return { ...rest, categoryName: category ?? '' } as OrderItem;
}

function migrateOrdersAndSales(): void {
  const openOrders = readRaw<OpenOrders>(STORAGE_KEYS.openOrders);
  if (openOrders) {
    let changed = false;
    const next: OpenOrders = {};
    for (const [tableId, order] of Object.entries(openOrders)) {
      const items = order.items.map((it) => {
        const migrated = migrateOrderItem(it as LegacyOrderItem);
        if (migrated !== it) changed = true;
        return migrated;
      });
      next[tableId] = { ...order, items };
    }
    if (changed) writeRaw(STORAGE_KEYS.openOrders, next);
  }

  const sales = readRaw<Sale[]>(STORAGE_KEYS.salesHistory);
  if (sales) {
    let changed = false;
    const next = sales.map((sale) => {
      const items = sale.items.map((it) => {
        const migrated = migrateOrderItem(it as LegacyOrderItem);
        if (migrated !== it) changed = true;
        return migrated;
      });
      return { ...sale, items };
    });
    if (changed) writeRaw(STORAGE_KEYS.salesHistory, next);
  }
}

/** Pre-v3 Category, before the kitchen-ticket visibility flag existed. */
interface LegacyCategory extends Partial<Category> {
  productType?: Category['productType'];
}

/** Pre-v3 OrderItem, before the optional egg/extras array existed. */
interface LegacyExtrasOrderItem extends Partial<OrderItem> {
  extras?: OrderItem['extras'];
}

function withExtras(item: LegacyExtrasOrderItem): OrderItem {
  if (Array.isArray(item.extras)) return item as OrderItem;
  return { ...item, extras: [] } as OrderItem;
}

/** Backfills Category.kitchenVisible and OrderItem.extras for pre-v3 data. */
function migrateEggAndKitchenFlags(): void {
  const categories = readRaw<LegacyCategory[]>(STORAGE_KEYS.categories);
  if (categories) {
    let changed = false;
    const next = categories.map((c) => {
      if (typeof c.kitchenVisible === 'boolean') return c as Category;
      changed = true;
      const looksLikeKitchenCategory = c.productType === 'pide' || c.name === 'Pideler';
      return { ...c, kitchenVisible: looksLikeKitchenCategory } as Category;
    });
    if (changed) writeRaw(STORAGE_KEYS.categories, next);
  }

  const openOrders = readRaw<OpenOrders>(STORAGE_KEYS.openOrders);
  if (openOrders) {
    let changed = false;
    const next: OpenOrders = {};
    for (const [tableId, order] of Object.entries(openOrders)) {
      const items = order.items.map((it) => {
        const migrated = withExtras(it as LegacyExtrasOrderItem);
        if (migrated !== it) changed = true;
        return migrated;
      });
      next[tableId] = { ...order, items };
    }
    if (changed) writeRaw(STORAGE_KEYS.openOrders, next);
  }

  const sales = readRaw<Sale[]>(STORAGE_KEYS.salesHistory);
  if (sales) {
    let changed = false;
    const next = sales.map((sale) => {
      const items = sale.items.map((it) => {
        const migrated = withExtras(it as LegacyExtrasOrderItem);
        if (migrated !== it) changed = true;
        return migrated;
      });
      return { ...sale, items };
    });
    if (changed) writeRaw(STORAGE_KEYS.salesHistory, next);
  }
}

/**
 * Brings localStorage up to the current data model. Safe to call on every
 * hydrate: it no-ops once `meta.version` matches, and every step below only
 * writes when something actually needs converting. Never touches open
 * orders' or sales' totals/prices — only backfills new fields (categoryName,
 * kitchenVisible, extras) from older shapes so existing records keep working.
 */
export function migrateStorage(): void {
  if (typeof window === 'undefined') return;
  const meta = readRaw<{ version: number }>(META_KEY);
  if (meta?.version === MIGRATION_VERSION) return;

  migrateCategoriesAndMenu();
  migrateLayout();
  migrateOrdersAndSales();
  migrateEggAndKitchenFlags();

  writeRaw(META_KEY, { version: MIGRATION_VERSION });
}
