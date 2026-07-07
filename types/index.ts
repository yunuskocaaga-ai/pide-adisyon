export type Portion = '1' | '1.5' | '2' | 'single';

export type CategoryProductType = 'pide' | 'simple';

export interface Category {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  active: boolean;
  /** "pide" → products may have 1/1.5/2 portion prices. "simple" → single price. */
  productType: CategoryProductType;
  /** Whether products in this category appear on the Mutfak Fişi (kitchen ticket). */
  kitchenVisible: boolean;
}

export interface MenuItem {
  id: string;
  name: string;
  categoryId: string;
  /** pide-type categories: keys "1" | "1.5" | "2". simple-type categories: key "single". */
  prices: Partial<Record<Portion, number>>;
  active: boolean;
}

export type TableShape = 'square' | 'rect' | 'circle';

export interface RestaurantTable {
  id: string;
  name: string;
  /** Position and size in floor units (floor is layout.width x layout.height) */
  x: number;
  y: number;
  width: number;
  height: number;
  shape: TableShape;
}

export type LayoutObjectType =
  | 'wall'
  | 'divider'
  | 'door'
  | 'cashier'
  | 'kitchen'
  | 'custom';

/** Purely visual floor-plan fixture — never holds an order. */
export interface LayoutObject {
  id: string;
  name: string;
  type: LayoutObjectType;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RestaurantLayout {
  width: number;
  height: number;
  tables: RestaurantTable[];
  objects: LayoutObject[];
}

export type OrderItemExtra = 'egg';

export interface OrderItem {
  id: string;
  menuItemId: string;
  name: string;
  /** Snapshot of the category name at the time the item was added — survives category rename/delete. */
  categoryName: string;
  portion?: Portion;
  quantity: number;
  unitPrice: number;
  /** Optional add-ons baked into unitPrice at the time the item was added, e.g. egg. */
  extras: OrderItemExtra[];
}

export interface Order {
  id: string;
  tableId: string;
  items: OrderItem[];
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface Sale {
  id: string;
  tableId: string;
  tableName: string;
  items: OrderItem[];
  total: number;
  note: string;
  openedAt: string;
  closedAt: string;
}

export interface Settings {
  pin: string;
  /** Extra charge for adding egg (Yumurta) to a portioned kitchen product. */
  eggExtraPrice: number;
}

/** Open orders keyed by tableId */
export type OpenOrders = Record<string, Order>;

export interface AppData {
  menuItems: MenuItem[];
  categories: Category[];
  layout: RestaurantLayout;
  openOrders: OpenOrders;
  salesHistory: Sale[];
  settings: Settings;
}
