import {
  Category,
  LayoutObject,
  MenuItem,
  RestaurantLayout,
  RestaurantTable,
  Settings,
} from '@/types';

export const DEFAULT_FLOOR_WIDTH = 720;
export const DEFAULT_FLOOR_HEIGHT = 900;

export const MIN_FLOOR_WIDTH = 320;
export const MIN_FLOOR_HEIGHT = 500;
export const MAX_FLOOR_WIDTH = 1200;
export const MAX_FLOOR_HEIGHT = 1200;

export const MIN_TABLE_SIZE = 60;
export const MIN_OBJECT_SIZE = 10;

// ── Categories ───────────────────────────────────────────────

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat-pideler', name: 'Pideler', slug: 'pideler', sortOrder: 0, active: true, productType: 'pide', kitchenVisible: true },
  { id: 'cat-icecekler', name: 'İçecekler', slug: 'icecekler', sortOrder: 1, active: true, productType: 'simple', kitchenVisible: false },
  { id: 'cat-corba', name: 'Çorba', slug: 'corba', sortOrder: 2, active: true, productType: 'simple', kitchenVisible: false },
];

// ── Menu ─────────────────────────────────────────────────────

function pide(
  id: string,
  name: string,
  prices: Partial<Record<'1' | '1.5' | '2', number>>
): MenuItem {
  return { id, name, categoryId: 'cat-pideler', prices, active: true };
}

function drink(id: string, name: string, price: number): MenuItem {
  return { id, name, categoryId: 'cat-icecekler', prices: { single: price }, active: true };
}

function soup(id: string, name: string, price: number): MenuItem {
  return { id, name, categoryId: 'cat-corba', prices: { single: price }, active: true };
}

export const DEFAULT_MENU: MenuItem[] = [
  pide('kiymali', 'Kıymalı', { '1': 180, '1.5': 270, '2': 360 }),
  pide('kiymali-kasarli', 'Kıymalı Kaşarlı', { '1': 220, '1.5': 330, '2': 440 }),
  pide('kusbasili', 'Kuşbaşılı', { '1': 220, '1.5': 330, '2': 440 }),
  pide('kusbasi-kasarli', 'Kuşbaşı Kaşarlı', { '1': 260, '1.5': 390, '2': 520 }),
  pide('peynirli', 'Peynirli', { '1': 180, '1.5': 270, '2': 360 }),
  pide('kasarli', 'Kaşarlı', { '1': 220, '1.5': 330, '2': 440 }),
  pide('sucuk-kasar', 'Sucuk Kaşar', { '1': 260, '1.5': 390, '2': 520 }),
  pide('sac-kavurma', 'Saç Kavurma', { '1': 400, '1.5': 600, '2': 800 }),
  pide('kofte', 'Köfte', { '1': 400, '1.5': 600, '2': 800 }),
  pide('kasarli-balik', 'Kaşarlı Balık', { '1': 480 }),
  pide('sade-balik', 'Sade Balık', { '1': 380 }),
  drink('ayran', 'Ayran', 40),
  drink('sarimsakli-ayran', 'Sarımsaklı Ayran', 40),
  drink('kola', 'Kola', 50),
  drink('kutu-kola', 'Kutu Kola', 70),
  drink('fanta', 'Fanta', 50),
  drink('sprite', 'Sprite', 50),
  drink('su', 'Su', 20),
  drink('salgam', 'Şalgam', 60),
  soup('mercimek', 'Mercimek', 80),
];

// ── Floor layout ─────────────────────────────────────────────

function table(
  id: string,
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  shape: RestaurantTable['shape'] = 'square'
): RestaurantTable {
  return { id, name, x, y, width, height, shape };
}

export const DEFAULT_TABLES: RestaurantTable[] = [
  table('masa-1', 'Masa 1', 40, 40, 150, 150),
  table('masa-2', 'Masa 2', 285, 40, 150, 150, 'circle'),
  table('masa-3', 'Masa 3', 530, 40, 150, 150),
  table('masa-4', 'Masa 4', 40, 300, 150, 150),
  table('masa-5', 'Masa 5', 285, 300, 150, 150, 'circle'),
  table('masa-6', 'Masa 6', 530, 300, 150, 150),
  table('masa-7', 'Masa 7', 40, 560, 150, 150),
  table('masa-8', 'Masa 8', 285, 560, 150, 150, 'circle'),
  table('masa-9', 'Masa 9', 530, 560, 150, 150),
  table('masa-10', 'Masa 10', 265, 760, 190, 110, 'rect'),
];

export const DEFAULT_OBJECTS: LayoutObject[] = [
  { id: 'kasa-default', name: 'Kasa', type: 'cashier', x: 560, y: 800, width: 140, height: 70 },
];

export const DEFAULT_LAYOUT: RestaurantLayout = {
  width: DEFAULT_FLOOR_WIDTH,
  height: DEFAULT_FLOOR_HEIGHT,
  tables: DEFAULT_TABLES,
  objects: DEFAULT_OBJECTS,
};

export const DEFAULT_EGG_EXTRA_PRICE = 15;

export const DEFAULT_SETTINGS: Settings = {
  pin: '1234',
  eggExtraPrice: DEFAULT_EGG_EXTRA_PRICE,
};
