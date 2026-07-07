'use client';

import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChefHat,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { MenuItem, Portion, RestaurantTable } from '@/types';
import { usePos } from '@/providers/PosProvider';
import {
  availablePortions,
  formatTRY,
  lineTotal,
  orderItemCount,
  orderItemDisplayName,
  orderTotal,
  portionLabel,
} from '@/lib/utils';
import { ConfirmDialog } from './ConfirmDialog';
import { MutfakFisi } from './MutfakFisi';

const ALL_CATEGORY_ID = '__all__';

/** Turkish-aware case-insensitive search match. */
function matches(name: string, query: string): boolean {
  return name.toLocaleLowerCase('tr-TR').includes(query.toLocaleLowerCase('tr-TR'));
}

interface OrderPanelProps {
  table: RestaurantTable;
  onBack: () => void;
}

export function OrderPanel({ table, onBack }: OrderPanelProps) {
  const {
    menu,
    categories,
    settings,
    openOrders,
    addItemToOrder,
    changeItemQuantity,
    removeItem,
    setOrderNote,
    clearOrder,
    closeTable,
  } = usePos();

  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<string>(ALL_CATEGORY_ID);
  const [portionItem, setPortionItem] = useState<MenuItem | null>(null);
  const [eggSelected, setEggSelected] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [mutfakFisiOpen, setMutfakFisiOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const order = openOrders[table.id];
  const total = orderTotal(order);
  const itemCount = orderItemCount(order);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active).sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const products = useMemo(
    () =>
      menu.filter(
        (m) =>
          m.active &&
          (categoryId === ALL_CATEGORY_ID || m.categoryId === categoryId) &&
          (query.trim() === '' || matches(m.name, query.trim()))
      ),
    [menu, categoryId, query]
  );

  function handleProductTap(item: MenuItem) {
    const portions = availablePortions(item);
    if (portions.length === 0) return;
    setEggSelected(false);
    const category = categories.find((c) => c.id === item.categoryId);
    const isPideCategory = category?.productType === 'pide';
    // Kitchen/portioned products always open the sheet (to offer the egg
    // extra), even single-portion ones; other categories only need it when
    // there's an actual portion choice to make.
    if (isPideCategory || portions.length > 1) {
      setPortionItem(item);
    } else {
      addItemToOrder(table.id, item, portions[0], []);
    }
  }

  function handlePortionPick(portion: Portion) {
    if (portionItem) addItemToOrder(table.id, portionItem, portion, eggSelected ? ['egg'] : []);
    setPortionItem(null);
    setEggSelected(false);
  }

  const portionItemCategory = portionItem
    ? categories.find((c) => c.id === portionItem.categoryId)
    : undefined;
  const showEggToggle = portionItemCategory?.productType === 'pide';

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-slate-100 dark:bg-slate-950">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="max-w-lg mx-auto px-3 py-3 flex items-center gap-3">
          <button
            onClick={onBack}
            aria-label="Masalara dön"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 active:scale-90 transition-transform"
          >
            <ArrowLeft size={22} />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-extrabold text-slate-900 dark:text-white truncate">
              {table.name}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              {itemCount > 0 ? `${itemCount} ürün · Sipariş açık` : 'Yeni sipariş'}
            </p>
          </div>
          <span className="text-lg font-extrabold tabular-nums text-blue-600 dark:text-blue-400">
            {formatTRY(total)}
          </span>
        </div>

        {/* Search */}
        <div className="max-w-lg mx-auto px-3 pb-2">
          <div className="relative">
            <Search
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ürün ara..."
              className="w-full rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-blue-500 focus:outline-none py-3 pl-10 pr-4 text-base text-slate-900 dark:text-white placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Category tabs */}
        <div className="max-w-lg mx-auto px-3 pb-2.5 flex gap-2 overflow-x-auto scrollbar-hide">
          <button
            onClick={() => setCategoryId(ALL_CATEGORY_ID)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              categoryId === ALL_CATEGORY_ID
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            Tümü
          </button>
          {activeCategories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategoryId(cat.id)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                categoryId === cat.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </header>

      {/* Product grid */}
      <main className="flex-1 overflow-y-auto">
        <div className="max-w-lg mx-auto p-3 grid grid-cols-2 gap-2.5 pb-32">
          {products.length === 0 && (
            <p className="col-span-2 text-center text-slate-500 dark:text-slate-400 py-10">
              Ürün bulunamadı
            </p>
          )}
          {products.map((item) => {
            const portions = availablePortions(item);
            const minPrice = Math.min(
              ...portions.map((p) => item.prices[p] ?? Infinity)
            );
            const inCartQty =
              order?.items
                .filter((i) => i.menuItemId === item.id)
                .reduce((s, i) => s + i.quantity, 0) ?? 0;

            return (
              <button
                key={item.id}
                onClick={() => handleProductTap(item)}
                className="relative flex flex-col items-start gap-1 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 text-left shadow-sm active:scale-95 transition-transform"
              >
                {inCartQty > 0 && (
                  <span className="absolute top-2 right-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-blue-600 px-1.5 text-xs font-bold text-white">
                    {inCartQty}
                  </span>
                )}
                <span className="font-bold text-slate-900 dark:text-white leading-tight pr-6">
                  {item.name}
                </span>
                <span className="text-sm font-extrabold tabular-nums text-blue-600 dark:text-blue-400">
                  {formatTRY(minPrice)}
                </span>
                {portions.length > 1 && (
                  <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                    {portions.map((p) => `${p} psn`).join(' · ')}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </main>

      {/* Sticky bottom bar */}
      <div className="fixed bottom-0 inset-x-0 z-20 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shadow-[0_-4px_16px_rgba(0,0,0,0.08)]">
        <div
          className="max-w-lg mx-auto p-3 flex items-center gap-2"
          style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
        >
          <button
            onClick={() => setCartOpen(true)}
            className="relative flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-slate-900 dark:bg-slate-800 text-white font-bold active:scale-95 transition-transform"
          >
            <ShoppingCart size={20} />
            Sepet
            {itemCount > 0 && (
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-blue-600 px-1.5 text-xs font-bold">
                {itemCount}
              </span>
            )}
          </button>
          <button
            onClick={() => itemCount > 0 && setConfirmClose(true)}
            disabled={itemCount === 0}
            className="flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-green-600 text-white font-bold active:scale-95 transition-transform disabled:opacity-40 disabled:active:scale-100"
          >
            <CheckCircle2 size={20} />
            Hesabı Kapat
          </button>
        </div>
      </div>

      {/* Portion picker sheet */}
      {portionItem && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 animate-fade-in"
          onClick={() => setPortionItem(null)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl bg-white dark:bg-slate-900 p-4 pb-8 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {portionItem.name} — Porsiyon
              </h3>
              <button
                onClick={() => setPortionItem(null)}
                aria-label="Kapat"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X size={20} />
              </button>
            </div>
            {showEggToggle && (
              <button
                onClick={() => setEggSelected((v) => !v)}
                className={`mb-3 flex w-full items-center justify-between rounded-2xl border-2 p-4 font-bold transition-all ${
                  eggSelected
                    ? 'border-amber-500 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${
                      eggSelected
                        ? 'border-amber-500 bg-amber-500 text-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {eggSelected && <Check size={14} />}
                  </span>
                  Yumurta Ekle
                </span>
                <span className="tabular-nums">+{formatTRY(settings.eggExtraPrice)}</span>
              </button>
            )}
            <div className="grid gap-2">
              {availablePortions(portionItem).map((p) => {
                const basePrice = portionItem.prices[p] ?? 0;
                const finalPrice = basePrice + (eggSelected ? settings.eggExtraPrice : 0);
                return (
                  <button
                    key={p}
                    onClick={() => handlePortionPick(p)}
                    className="flex items-center justify-between rounded-2xl border-2 border-slate-200 dark:border-slate-700 p-4 font-bold text-slate-900 dark:text-white active:scale-95 active:border-blue-500 transition-all"
                  >
                    <span>{p === 'single' ? 'Tek Fiyat' : `${p} Porsiyon`}</span>
                    <span className="tabular-nums text-blue-600 dark:text-blue-400">
                      {formatTRY(finalPrice)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Cart sheet */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 animate-fade-in"
          onClick={() => setCartOpen(false)}
        >
          <div
            className="flex w-full max-w-lg flex-col rounded-t-3xl bg-white dark:bg-slate-900 animate-slide-up max-h-[85dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 pb-2">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Sepet — {table.name}
              </h3>
              <button
                onClick={() => setCartOpen(false)}
                aria-label="Kapat"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4">
              {!order || order.items.length === 0 ? (
                <p className="py-10 text-center text-slate-500 dark:text-slate-400">
                  Sepet boş. Ürün ekleyin.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-slate-900 dark:text-white leading-tight">
                          {orderItemDisplayName(item)}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                          {portionLabel(item.portion) &&
                            `${portionLabel(item.portion)} · `}
                          {formatTRY(item.unitPrice)} × {item.quantity} ={' '}
                          <span className="font-bold text-slate-700 dark:text-slate-200">
                            {formatTRY(lineTotal(item))}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => changeItemQuantity(table.id, item.id, -1)}
                          aria-label="Azalt"
                          className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 active:scale-90 transition-transform"
                        >
                          <Minus size={18} />
                        </button>
                        <span className="w-8 text-center font-extrabold tabular-nums text-slate-900 dark:text-white">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => changeItemQuantity(table.id, item.id, 1)}
                          aria-label="Artır"
                          className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white active:scale-90 transition-transform"
                        >
                          <Plus size={18} />
                        </button>
                        <button
                          onClick={() => removeItem(table.id, item.id)}
                          aria-label="Ürünü sil"
                          className="ml-1 flex h-10 w-10 items-center justify-center rounded-xl text-red-500 active:scale-90 transition-transform"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {order && order.items.length > 0 && (
                <textarea
                  value={order.note}
                  onChange={(e) => setOrderNote(table.id, e.target.value)}
                  placeholder="Sipariş notu (isteğe bağlı)..."
                  rows={2}
                  className="mt-3 w-full rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-blue-500 focus:outline-none p-3 text-base text-slate-900 dark:text-white placeholder:text-slate-400 resize-none"
                />
              )}
            </div>

            <div
              className="border-t border-slate-200 dark:border-slate-800 p-4 space-y-2"
              style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-600 dark:text-slate-300">
                  Toplam
                </span>
                <span className="text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {formatTRY(total)}
                </span>
              </div>
              <button
                onClick={() => itemCount > 0 && setMutfakFisiOpen(true)}
                disabled={itemCount === 0}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 py-3.5 font-bold text-white active:scale-95 transition-transform disabled:opacity-40"
              >
                <ChefHat size={18} />
                Mutfak Fişi
              </button>
              <div className="flex gap-2">
                <button
                  onClick={() => itemCount > 0 && setConfirmClear(true)}
                  disabled={itemCount === 0}
                  className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-red-50 dark:bg-red-500/10 py-3.5 font-bold text-red-600 dark:text-red-400 active:scale-95 transition-transform disabled:opacity-40"
                >
                  <Trash2 size={18} />
                  Siparişi Temizle
                </button>
                <button
                  onClick={() => itemCount > 0 && setConfirmClose(true)}
                  disabled={itemCount === 0}
                  className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-green-600 py-3.5 font-bold text-white active:scale-95 transition-transform disabled:opacity-40"
                >
                  <CheckCircle2 size={18} />
                  Hesabı Kapat
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {mutfakFisiOpen && (
        <MutfakFisi table={table} order={order} onClose={() => setMutfakFisiOpen(false)} />
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Siparişi Temizle"
        message={`${table.name} masasındaki tüm sipariş silinecek. Bu işlem geri alınamaz.`}
        confirmLabel="Temizle"
        danger
        onConfirm={() => {
          clearOrder(table.id);
          setConfirmClear(false);
          setCartOpen(false);
        }}
        onCancel={() => setConfirmClear(false)}
      />

      <ConfirmDialog
        open={confirmClose}
        title="Hesabı Kapat"
        message={`${table.name} — Toplam ${formatTRY(total)}. Hesap kapatılıp satış geçmişine kaydedilecek.`}
        confirmLabel="Hesabı Kapat"
        onConfirm={() => {
          closeTable(table.id);
          setConfirmClose(false);
          setCartOpen(false);
          onBack();
        }}
        onCancel={() => setConfirmClose(false)}
      />
    </div>
  );
}
