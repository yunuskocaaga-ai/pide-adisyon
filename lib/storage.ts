import {
  AppData,
  Category,
  MenuItem,
  OpenOrders,
  RestaurantLayout,
  Sale,
  Settings,
} from '@/types';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_LAYOUT,
  DEFAULT_MENU,
  DEFAULT_SETTINGS,
} from './defaults';

export const STORAGE_KEYS = {
  menu: 'pide-pos-menu',
  categories: 'pide-pos-categories',
  layout: 'pide-pos-layout',
  openOrders: 'pide-pos-open-orders',
  salesHistory: 'pide-pos-sales-history',
  settings: 'pide-pos-settings',
} as const;

/** Legacy pre-migration key: a flat RestaurantTable[] on a 100x140 grid. */
export const LEGACY_TABLES_KEY = 'pide-pos-tables';
export const META_KEY = 'pide-pos-meta';

export function readRaw<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function writeRaw(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage full or unavailable — nothing sensible to do
  }
}

function load<T>(key: string, fallback: T): T {
  return readRaw<T>(key) ?? fallback;
}

export const loadMenu = () => load<MenuItem[]>(STORAGE_KEYS.menu, DEFAULT_MENU);
export const saveMenu = (m: MenuItem[]) => writeRaw(STORAGE_KEYS.menu, m);

export const loadCategories = () =>
  load<Category[]>(STORAGE_KEYS.categories, DEFAULT_CATEGORIES);
export const saveCategories = (c: Category[]) => writeRaw(STORAGE_KEYS.categories, c);

export const loadLayout = () =>
  load<RestaurantLayout>(STORAGE_KEYS.layout, DEFAULT_LAYOUT);
export const saveLayout = (l: RestaurantLayout) => writeRaw(STORAGE_KEYS.layout, l);

export const loadOpenOrders = () =>
  load<OpenOrders>(STORAGE_KEYS.openOrders, {});
export const saveOpenOrders = (o: OpenOrders) =>
  writeRaw(STORAGE_KEYS.openOrders, o);

export const loadSales = () => load<Sale[]>(STORAGE_KEYS.salesHistory, []);
export const saveSales = (s: Sale[]) => writeRaw(STORAGE_KEYS.salesHistory, s);

export const loadSettings = () => ({
  ...DEFAULT_SETTINGS,
  ...load<Partial<Settings>>(STORAGE_KEYS.settings, {}),
});
export const saveSettings = (s: Settings) => writeRaw(STORAGE_KEYS.settings, s);

export function exportAllData(): AppData {
  return {
    menuItems: loadMenu(),
    categories: loadCategories(),
    layout: loadLayout(),
    openOrders: loadOpenOrders(),
    salesHistory: loadSales(),
    settings: loadSettings(),
  };
}

/** Validates the rough shape of an imported JSON backup. */
export function isValidAppData(data: unknown): data is AppData {
  if (typeof data !== 'object' || data === null) return false;
  const d = data as Record<string, unknown>;
  const layout = d.layout as Record<string, unknown> | undefined;
  return (
    Array.isArray(d.menuItems) &&
    Array.isArray(d.categories) &&
    Array.isArray(d.salesHistory) &&
    typeof d.openOrders === 'object' &&
    d.openOrders !== null &&
    typeof d.settings === 'object' &&
    d.settings !== null &&
    typeof layout === 'object' &&
    layout !== null &&
    typeof layout.width === 'number' &&
    typeof layout.height === 'number' &&
    Array.isArray(layout.tables) &&
    Array.isArray(layout.objects)
  );
}

export function importAllData(data: AppData): void {
  saveMenu(data.menuItems);
  saveCategories(data.categories);
  saveLayout(data.layout);
  saveOpenOrders(data.openOrders);
  saveSales(data.salesHistory);
  saveSettings(data.settings);
}
