'use client';

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  AppData,
  Category,
  CategoryProductType,
  MenuItem,
  OpenOrders,
  Order,
  OrderItem,
  OrderItemExtra,
  Portion,
  RestaurantLayout,
  Sale,
  Settings,
} from '@/types';
import {
  loadCategories,
  loadLayout,
  loadMenu,
  loadOpenOrders,
  loadSales,
  loadSettings,
  saveCategories,
  saveLayout,
  saveMenu,
  saveOpenOrders,
  saveSales,
  saveSettings,
  STORAGE_KEYS,
} from '@/lib/storage';
import { migrateStorage } from '@/lib/migrate';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_LAYOUT,
  DEFAULT_MENU,
  DEFAULT_SETTINGS,
} from '@/lib/defaults';
import { hasEggExtra, orderTotal, slugify, uid } from '@/lib/utils';

interface PosContextValue {
  hydrated: boolean;
  menu: MenuItem[];
  categories: Category[];
  layout: RestaurantLayout;
  openOrders: OpenOrders;
  sales: Sale[];
  settings: Settings;

  // Menu
  setMenu: (items: MenuItem[]) => void;
  resetMenu: () => void;

  // Categories
  addCategory: (name: string, productType: CategoryProductType) => void;
  updateCategory: (id: string, patch: Partial<Category>) => void;
  reorderCategory: (id: string, direction: -1 | 1) => void;
  /** Pass reassignToId to move that category's products elsewhere before deleting. */
  deleteCategory: (id: string, reassignToId?: string) => void;

  // Layout (floor size, tables, objects)
  setLayout: (layout: RestaurantLayout) => void;
  resetLayout: () => void;

  // Orders
  addItemToOrder: (
    tableId: string,
    menuItem: MenuItem,
    portion: Portion,
    extras?: OrderItemExtra[]
  ) => void;
  changeItemQuantity: (tableId: string, itemId: string, delta: number) => void;
  removeItem: (tableId: string, itemId: string) => void;
  setOrderNote: (tableId: string, note: string) => void;
  clearOrder: (tableId: string) => void;
  closeTable: (tableId: string) => void;

  // Settings & data management
  setPin: (pin: string) => void;
  setEggExtraPrice: (price: number) => void;
  resetSales: () => void;
  resetAll: () => void;
  applyImportedData: (data: AppData) => void;
}

const PosContext = createContext<PosContextValue | null>(null);

export function PosProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [menu, setMenuState] = useState<MenuItem[]>(DEFAULT_MENU);
  const [categories, setCategoriesState] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [layout, setLayoutState] = useState<RestaurantLayout>(DEFAULT_LAYOUT);
  const [openOrders, setOpenOrdersState] = useState<OpenOrders>({});
  const [sales, setSalesState] = useState<Sale[]>([]);
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);

  const hydrate = useCallback(() => {
    migrateStorage();
    setMenuState(loadMenu());
    setCategoriesState(loadCategories());
    setLayoutState(loadLayout());
    setOpenOrdersState(loadOpenOrders());
    setSalesState(loadSales());
    setSettingsState(loadSettings());
  }, []);

  useEffect(() => {
    hydrate();
    setHydrated(true);
    // Keep multiple tabs in sync
    const onStorage = (e: StorageEvent) => {
      if (e.key && Object.values(STORAGE_KEYS).includes(e.key as never)) {
        hydrate();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [hydrate]);

  // ── Write-through setters ──────────────────────────────────

  const setMenu = useCallback((items: MenuItem[]) => {
    setMenuState(items);
    saveMenu(items);
  }, []);

  const resetMenu = useCallback(() => {
    setMenuState(DEFAULT_MENU);
    saveMenu(DEFAULT_MENU);
    setCategoriesState(DEFAULT_CATEGORIES);
    saveCategories(DEFAULT_CATEGORIES);
  }, []);

  const setCategories = useCallback((cats: Category[]) => {
    setCategoriesState(cats);
    saveCategories(cats);
  }, []);

  const setLayout = useCallback((l: RestaurantLayout) => {
    setLayoutState(l);
    saveLayout(l);
  }, []);

  const resetLayout = useCallback(() => {
    setLayoutState(DEFAULT_LAYOUT);
    saveLayout(DEFAULT_LAYOUT);
  }, []);

  const setOpenOrders = useCallback((orders: OpenOrders) => {
    setOpenOrdersState(orders);
    saveOpenOrders(orders);
  }, []);

  // ── Category CRUD ───────────────────────────────────────────

  const addCategory = useCallback(
    (name: string, productType: CategoryProductType) => {
      const cat: Category = {
        id: uid(),
        name,
        slug: slugify(name),
        sortOrder: categories.length,
        active: true,
        productType,
        kitchenVisible: productType === 'pide',
      };
      setCategories([...categories, cat]);
    },
    [categories, setCategories]
  );

  const updateCategory = useCallback(
    (id: string, patch: Partial<Category>) => {
      setCategories(categories.map((c) => (c.id === id ? { ...c, ...patch } : c)));
    },
    [categories, setCategories]
  );

  const reorderCategory = useCallback(
    (id: string, direction: -1 | 1) => {
      const sorted = [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
      const idx = sorted.findIndex((c) => c.id === id);
      const swapIdx = idx + direction;
      if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return;
      const a = sorted[idx];
      const b = sorted[swapIdx];
      const [sortA, sortB] = [b.sortOrder, a.sortOrder];
      setCategories(
        categories.map((c) => {
          if (c.id === a.id) return { ...c, sortOrder: sortA };
          if (c.id === b.id) return { ...c, sortOrder: sortB };
          return c;
        })
      );
    },
    [categories, setCategories]
  );

  const deleteCategory = useCallback(
    (id: string, reassignToId?: string) => {
      if (categories.length <= 1) return; // always keep at least one category
      if (reassignToId) {
        setMenu(
          menu.map((m) => (m.categoryId === id ? { ...m, categoryId: reassignToId } : m))
        );
      }
      setCategories(categories.filter((c) => c.id !== id));
    },
    [categories, menu, setMenu, setCategories]
  );

  // ── Order actions ──────────────────────────────────────────

  const mutateOrder = useCallback(
    (tableId: string, fn: (order: Order) => Order | null) => {
      const now = new Date().toISOString();
      const existing: Order = openOrders[tableId] ?? {
        id: uid(),
        tableId,
        items: [],
        note: '',
        createdAt: now,
        updatedAt: now,
      };
      const result = fn(existing);
      const next = { ...openOrders };
      if (result === null || result.items.length === 0) {
        delete next[tableId];
      } else {
        next[tableId] = { ...result, updatedAt: now };
      }
      setOpenOrders(next);
    },
    [openOrders, setOpenOrders]
  );

  const addItemToOrder = useCallback(
    (tableId: string, menuItem: MenuItem, portion: Portion, extras: OrderItemExtra[] = []) => {
      const portionPrice = menuItem.prices[portion];
      if (typeof portionPrice !== 'number') return;
      const hasEgg = extras.includes('egg');
      const unitPrice = portionPrice + (hasEgg ? settings.eggExtraPrice : 0);
      const categoryName =
        categories.find((c) => c.id === menuItem.categoryId)?.name ?? '';
      mutateOrder(tableId, (order) => {
        // Merge with an existing line if same product+portion+extras
        const existing = order.items.find(
          (i) =>
            i.menuItemId === menuItem.id &&
            i.portion === portion &&
            hasEggExtra(i) === hasEgg
        );
        if (existing) {
          return {
            ...order,
            items: order.items.map((i) =>
              i.id === existing.id ? { ...i, quantity: i.quantity + 1 } : i
            ),
          };
        }
        const item: OrderItem = {
          id: uid(),
          menuItemId: menuItem.id,
          name: menuItem.name,
          categoryName,
          portion,
          quantity: 1,
          unitPrice,
          extras,
        };
        return { ...order, items: [...order.items, item] };
      });
    },
    [mutateOrder, categories, settings.eggExtraPrice]
  );

  const changeItemQuantity = useCallback(
    (tableId: string, itemId: string, delta: number) => {
      mutateOrder(tableId, (order) => ({
        ...order,
        items: order.items
          .map((i) =>
            i.id === itemId ? { ...i, quantity: i.quantity + delta } : i
          )
          .filter((i) => i.quantity > 0),
      }));
    },
    [mutateOrder]
  );

  const removeItem = useCallback(
    (tableId: string, itemId: string) => {
      mutateOrder(tableId, (order) => ({
        ...order,
        items: order.items.filter((i) => i.id !== itemId),
      }));
    },
    [mutateOrder]
  );

  const setOrderNote = useCallback(
    (tableId: string, note: string) => {
      const order = openOrders[tableId];
      if (!order) return;
      setOpenOrders({
        ...openOrders,
        [tableId]: { ...order, note, updatedAt: new Date().toISOString() },
      });
    },
    [openOrders, setOpenOrders]
  );

  const clearOrder = useCallback(
    (tableId: string) => {
      const next = { ...openOrders };
      delete next[tableId];
      setOpenOrders(next);
    },
    [openOrders, setOpenOrders]
  );

  const closeTable = useCallback(
    (tableId: string) => {
      const order = openOrders[tableId];
      if (!order || order.items.length === 0) return;

      const tableName =
        layout.tables.find((t) => t.id === tableId)?.name ?? tableId;
      const sale: Sale = {
        id: uid(),
        tableId,
        tableName,
        items: order.items,
        total: orderTotal(order),
        note: order.note,
        openedAt: order.createdAt,
        closedAt: new Date().toISOString(),
      };
      const nextSales = [sale, ...sales];
      setSalesState(nextSales);
      saveSales(nextSales);

      const nextOrders = { ...openOrders };
      delete nextOrders[tableId];
      setOpenOrders(nextOrders);
    },
    [openOrders, sales, layout, setOpenOrders]
  );

  // ── Settings & data management ─────────────────────────────

  const setPin = useCallback((pin: string) => {
    setSettingsState((prev) => {
      const next = { ...prev, pin };
      saveSettings(next);
      return next;
    });
  }, []);

  const setEggExtraPrice = useCallback((price: number) => {
    setSettingsState((prev) => {
      const next = { ...prev, eggExtraPrice: price };
      saveSettings(next);
      return next;
    });
  }, []);

  const resetSales = useCallback(() => {
    setSalesState([]);
    saveSales([]);
  }, []);

  const resetAll = useCallback(() => {
    setMenu(DEFAULT_MENU);
    setCategories(DEFAULT_CATEGORIES);
    setLayout(DEFAULT_LAYOUT);
    setOpenOrders({});
    setSalesState([]);
    saveSales([]);
    setSettingsState(DEFAULT_SETTINGS);
    saveSettings(DEFAULT_SETTINGS);
  }, [setMenu, setCategories, setLayout, setOpenOrders]);

  const applyImportedData = useCallback((data: AppData) => {
    setMenuState(data.menuItems);
    saveMenu(data.menuItems);
    setCategoriesState(data.categories);
    saveCategories(data.categories);
    setLayoutState(data.layout);
    saveLayout(data.layout);
    setOpenOrdersState(data.openOrders);
    saveOpenOrders(data.openOrders);
    setSalesState(data.salesHistory);
    saveSales(data.salesHistory);
    setSettingsState(data.settings);
    saveSettings(data.settings);
  }, []);

  const value: PosContextValue = {
    hydrated,
    menu,
    categories,
    layout,
    openOrders,
    sales,
    settings,
    setMenu,
    resetMenu,
    addCategory,
    updateCategory,
    reorderCategory,
    deleteCategory,
    setLayout,
    resetLayout,
    addItemToOrder,
    changeItemQuantity,
    removeItem,
    setOrderNote,
    clearOrder,
    closeTable,
    setPin,
    setEggExtraPrice,
    resetSales,
    resetAll,
    applyImportedData,
  };

  return <PosContext.Provider value={value}>{children}</PosContext.Provider>;
}

export function usePos(): PosContextValue {
  const ctx = useContext(PosContext);
  if (!ctx) throw new Error('usePos must be used inside <PosProvider>');
  return ctx;
}
