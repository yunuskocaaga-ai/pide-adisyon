'use client';

import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChefHat,
  Eye,
  EyeOff,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { Category, CategoryProductType, MenuItem } from '@/types';
import { usePos } from '@/providers/PosProvider';
import { availablePortions, formatTRY, uid } from '@/lib/utils';
import { ConfirmDialog } from '@/components/ConfirmDialog';

type SubTab = 'products' | 'categories';

interface DraftPrices {
  '1': string;
  '1.5': string;
  '2': string;
  single: string;
}

interface ProductDraft {
  id: string | null; // null → new product
  name: string;
  categoryId: string;
  prices: DraftPrices;
}

const EMPTY_PRICES: DraftPrices = { '1': '', '1.5': '', '2': '', single: '' };

function toProductDraft(item: MenuItem): ProductDraft {
  return {
    id: item.id,
    name: item.name,
    categoryId: item.categoryId,
    prices: {
      '1': item.prices['1']?.toString() ?? '',
      '1.5': item.prices['1.5']?.toString() ?? '',
      '2': item.prices['2']?.toString() ?? '',
      single: item.prices.single?.toString() ?? '',
    },
  };
}

export function MenuEditor() {
  const [subTab, setSubTab] = useState<SubTab>('products');

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button
          onClick={() => setSubTab('products')}
          className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            subTab === 'products'
              ? 'bg-blue-600 text-white'
              : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          <UtensilsCrossed size={16} />
          Ürünler
        </button>
        <button
          onClick={() => setSubTab('categories')}
          className={`flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
            subTab === 'categories'
              ? 'bg-blue-600 text-white'
              : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          <Layers size={16} />
          Kategoriler
        </button>
      </div>

      {subTab === 'products' ? <ProductsPanel /> : <CategoriesPanel />}
    </div>
  );
}

// ── Products ─────────────────────────────────────────────────

function ProductsPanel() {
  const { menu, categories, setMenu, resetMenu } = usePos();
  const [draft, setDraft] = useState<ProductDraft | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MenuItem | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [draftError, setDraftError] = useState('');

  const sortedCategories = [...categories].sort((a, b) => a.sortOrder - b.sortOrder);
  const draftCategory = draft ? categories.find((c) => c.id === draft.categoryId) : null;
  const draftIsPide = draftCategory?.productType === 'pide';

  function openNewDraft() {
    const firstCategory = sortedCategories[0];
    setDraft({
      id: null,
      name: '',
      categoryId: firstCategory?.id ?? '',
      prices: { ...EMPTY_PRICES },
    });
    setDraftError('');
  }

  function saveDraft() {
    if (!draft) return;
    const name = draft.name.trim();
    if (!name) {
      setDraftError('Ürün adı boş olamaz.');
      return;
    }
    if (!draft.categoryId) {
      setDraftError('Önce bir kategori seçin.');
      return;
    }
    const isPide = categories.find((c) => c.id === draft.categoryId)?.productType === 'pide';
    const prices: MenuItem['prices'] = {};
    if (isPide) {
      for (const key of ['1', '1.5', '2'] as const) {
        const v = parseFloat(draft.prices[key].replace(',', '.'));
        if (!isNaN(v) && v > 0) prices[key] = v;
      }
    } else {
      const v = parseFloat(draft.prices.single.replace(',', '.'));
      if (!isNaN(v) && v > 0) prices.single = v;
    }
    if (Object.keys(prices).length === 0) {
      setDraftError('En az bir geçerli fiyat girin.');
      return;
    }

    if (draft.id) {
      setMenu(
        menu.map((m) =>
          m.id === draft.id ? { ...m, name, categoryId: draft.categoryId, prices } : m
        )
      );
    } else {
      const item: MenuItem = {
        id: uid(),
        name,
        categoryId: draft.categoryId,
        prices,
        active: true,
      };
      setMenu([...menu, item]);
    }
    setDraft(null);
    setDraftError('');
  }

  function toggleActive(item: MenuItem) {
    setMenu(menu.map((m) => (m.id === item.id ? { ...m, active: !m.active } : m)));
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Ürün ve Fiyat Yönetimi
        </h2>
        <div className="flex gap-2">
          <button
            onClick={() => setConfirmReset(true)}
            className="flex items-center gap-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 px-3 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-300 active:scale-95 transition-transform"
          >
            <RotateCcw size={16} />
            Sıfırla
          </button>
          <button
            onClick={openNewDraft}
            disabled={sortedCategories.length === 0}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2.5 text-sm font-bold text-white active:scale-95 transition-transform disabled:opacity-40"
          >
            <Plus size={16} />
            Yeni Ürün
          </button>
        </div>
      </div>

      {sortedCategories.map((cat) => {
        const items = menu.filter((m) => m.categoryId === cat.id);
        return (
          <section key={cat.id}>
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2 px-1">
              {cat.name}
              {!cat.active && ' (pasif)'}
            </h3>
            {items.length === 0 ? (
              <p className="text-sm text-slate-400 dark:text-slate-500 px-1 pb-2">
                Bu kategoride ürün yok.
              </p>
            ) : (
              <ul className="space-y-2">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className={`flex items-center gap-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 ${
                      item.active ? '' : 'opacity-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-slate-900 dark:text-white leading-tight">
                        {item.name}
                      </p>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                        {availablePortions(item)
                          .map((p) => (p === 'single' ? formatTRY(item.prices.single ?? 0) : `${p}: ${formatTRY(item.prices[p]!)}`))
                          .join(' · ')}
                      </p>
                    </div>
                    <button
                      onClick={() => toggleActive(item)}
                      aria-label={item.active ? 'Ürünü gizle' : 'Ürünü göster'}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 active:scale-90 transition-transform"
                    >
                      {item.active ? <Eye size={18} /> : <EyeOff size={18} />}
                    </button>
                    <button
                      onClick={() => {
                        setDraft(toProductDraft(item));
                        setDraftError('');
                      }}
                      aria-label="Düzenle"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400 active:scale-90 transition-transform"
                    >
                      <Pencil size={18} />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(item)}
                      aria-label="Sil"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-red-500 active:scale-90 transition-transform"
                    >
                      <Trash2 size={18} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      {/* Edit / add sheet */}
      {draft && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 animate-fade-in"
          onClick={() => setDraft(null)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 p-4 pb-8 sm:pb-4 animate-slide-up max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {draft.id ? 'Ürünü Düzenle' : 'Yeni Ürün'}
              </h3>
              <button
                onClick={() => setDraft(null)}
                aria-label="Kapat"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <label className="block">
                <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                  Ürün Adı
                </span>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="mt-1 w-full rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-blue-500 focus:outline-none p-3 text-base text-slate-900 dark:text-white"
                />
              </label>

              <label className="block">
                <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                  Kategori
                </span>
                <select
                  value={draft.categoryId}
                  onChange={(e) => setDraft({ ...draft, categoryId: e.target.value })}
                  className="mt-1 w-full rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-blue-500 focus:outline-none p-3 text-base text-slate-900 dark:text-white"
                >
                  {sortedCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                      {!cat.active ? ' (pasif)' : ''}
                    </option>
                  ))}
                </select>
              </label>

              {draftIsPide ? (
                <div>
                  <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                    Porsiyon Fiyatları (boş bırakılan porsiyon satılmaz)
                  </span>
                  <div className="mt-1 grid grid-cols-3 gap-2">
                    {(['1', '1.5', '2'] as const).map((p) => (
                      <label key={p} className="block">
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {p} porsiyon
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={draft.prices[p]}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              prices: { ...draft.prices, [p]: e.target.value },
                            })
                          }
                          placeholder="—"
                          className="mt-0.5 w-full rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-blue-500 focus:outline-none p-3 text-base tabular-nums text-slate-900 dark:text-white"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ) : (
                <label className="block">
                  <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                    Fiyat (₺)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={draft.prices.single}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        prices: { ...draft.prices, single: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-blue-500 focus:outline-none p-3 text-base tabular-nums text-slate-900 dark:text-white"
                  />
                </label>
              )}

              {draftError && (
                <p className="text-sm font-semibold text-red-500">{draftError}</p>
              )}

              <button
                onClick={saveDraft}
                className="w-full rounded-2xl bg-blue-600 py-3.5 font-bold text-white active:scale-95 transition-transform"
              >
                Kaydet
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Ürünü Sil"
        message={`"${deleteTarget?.name}" menüden silinecek. Bu işlem geri alınamaz.`}
        confirmLabel="Sil"
        danger
        onConfirm={() => {
          if (deleteTarget) setMenu(menu.filter((m) => m.id !== deleteTarget.id));
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={confirmReset}
        title="Menüyü Sıfırla"
        message="Tüm ürünler, fiyatlar ve kategoriler varsayılan değerlere dönecek. Bu işlem geri alınamaz."
        confirmLabel="Sıfırla"
        danger
        onConfirm={() => {
          resetMenu();
          setConfirmReset(false);
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
}

// ── Categories ───────────────────────────────────────────────

interface CategoryDraft {
  id: string | null;
  name: string;
  productType: CategoryProductType;
}

function CategoriesPanel() {
  const { menu, categories, addCategory, updateCategory, reorderCategory, deleteCategory } =
    usePos();
  const [draft, setDraft] = useState<CategoryDraft | null>(null);
  const [draftError, setDraftError] = useState('');
  const [simpleDeleteTarget, setSimpleDeleteTarget] = useState<Category | null>(null);
  const [reassignTarget, setReassignTarget] = useState<Category | null>(null);
  const [reassignToId, setReassignToId] = useState('');

  const sorted = [...categories].sort((a, b) => a.sortOrder - b.sortOrder);

  function productCountFor(categoryId: string) {
    return menu.filter((m) => m.categoryId === categoryId).length;
  }

  function requestDelete(cat: Category) {
    if (categories.length <= 1) return;
    const count = productCountFor(cat.id);
    if (count > 0) {
      const fallback = categories.find((c) => c.id !== cat.id);
      setReassignToId(fallback?.id ?? '');
      setReassignTarget(cat);
    } else {
      setSimpleDeleteTarget(cat);
    }
  }

  function saveDraft() {
    if (!draft) return;
    const name = draft.name.trim();
    if (!name) {
      setDraftError('Kategori adı boş olamaz.');
      return;
    }
    if (draft.id) {
      updateCategory(draft.id, { name, productType: draft.productType });
    } else {
      addCategory(name, draft.productType);
    }
    setDraft(null);
    setDraftError('');
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Kategoriler</h2>
        <button
          onClick={() => {
            setDraft({ id: null, name: '', productType: 'simple' });
            setDraftError('');
          }}
          className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2.5 text-sm font-bold text-white active:scale-95 transition-transform"
        >
          <Plus size={16} />
          Kategori Ekle
        </button>
      </div>

      <ul className="space-y-2">
        {sorted.map((cat, idx) => (
          <li
            key={cat.id}
            className={`flex items-center gap-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 ${
              cat.active ? '' : 'opacity-50'
            }`}
          >
            <div className="flex flex-col">
              <button
                onClick={() => reorderCategory(cat.id, -1)}
                disabled={idx === 0}
                aria-label="Yukarı taşı"
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 disabled:opacity-30 active:scale-90 transition-transform"
              >
                <ArrowUp size={14} />
              </button>
              <button
                onClick={() => reorderCategory(cat.id, 1)}
                disabled={idx === sorted.length - 1}
                aria-label="Aşağı taşı"
                className="mt-1 flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 disabled:opacity-30 active:scale-90 transition-transform"
              >
                <ArrowDown size={14} />
              </button>
            </div>

            <div className="min-w-0 flex-1">
              <p className="font-bold text-slate-900 dark:text-white leading-tight">
                {cat.name}
                {!cat.active && ' (pasif)'}
              </p>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                {cat.productType === 'pide' ? 'Porsiyonlu' : 'Tek fiyatlı'} · {productCountFor(cat.id)} ürün ·{' '}
                {cat.kitchenVisible ? 'Mutfak Fişinde' : 'Mutfak Fişi dışı'}
              </p>
            </div>

            <button
              onClick={() => updateCategory(cat.id, { kitchenVisible: !cat.kitchenVisible })}
              aria-label={cat.kitchenVisible ? 'Mutfak Fişinden Gizle' : 'Mutfak Fişinde Göster'}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl active:scale-90 transition-transform ${
                cat.kitchenVisible
                  ? 'bg-amber-100 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500'
              }`}
            >
              <ChefHat size={18} />
            </button>
            <button
              onClick={() => updateCategory(cat.id, { active: !cat.active })}
              aria-label={cat.active ? 'Pasifleştir' : 'Aktifleştir'}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 active:scale-90 transition-transform"
            >
              {cat.active ? <Eye size={18} /> : <EyeOff size={18} />}
            </button>
            <button
              onClick={() => {
                setDraft({ id: cat.id, name: cat.name, productType: cat.productType });
                setDraftError('');
              }}
              aria-label="Düzenle"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400 active:scale-90 transition-transform"
            >
              <Pencil size={18} />
            </button>
            <button
              onClick={() => requestDelete(cat)}
              disabled={categories.length <= 1}
              aria-label="Kategoriyi Sil"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-red-500 active:scale-90 transition-transform disabled:opacity-30"
            >
              <Trash2 size={18} />
            </button>
          </li>
        ))}
      </ul>
      {categories.length <= 1 && (
        <p className="text-xs text-slate-400 dark:text-slate-500 px-1">
          En az bir kategori olmalı, bu yüzden sonuncusu silinemez.
        </p>
      )}

      {/* Add / edit category sheet */}
      {draft && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 animate-fade-in"
          onClick={() => setDraft(null)}
        >
          <div
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 p-4 pb-8 sm:pb-4 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {draft.id ? 'Kategoriyi Düzenle' : 'Kategori Ekle'}
              </h3>
              <button
                onClick={() => setDraft(null)}
                aria-label="Kapat"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <label className="block">
                <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                  Kategori Adı
                </span>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="mt-1 w-full rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-blue-500 focus:outline-none p-3 text-base text-slate-900 dark:text-white"
                />
              </label>

              <div>
                <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                  Kategori Tipi
                </span>
                <div className="mt-1 flex gap-2">
                  <button
                    onClick={() => setDraft({ ...draft, productType: 'pide' })}
                    className={`flex-1 rounded-xl py-2.5 text-sm font-semibold transition-colors ${
                      draft.productType === 'pide'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Porsiyonlu
                  </button>
                  <button
                    onClick={() => setDraft({ ...draft, productType: 'simple' })}
                    className={`flex-1 rounded-xl py-2.5 text-sm font-semibold transition-colors ${
                      draft.productType === 'simple'
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Tek fiyatlı
                  </button>
                </div>
              </div>

              {draftError && <p className="text-sm font-semibold text-red-500">{draftError}</p>}

              <button
                onClick={saveDraft}
                className="w-full rounded-2xl bg-blue-600 py-3.5 font-bold text-white active:scale-95 transition-transform"
              >
                Kaydet
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!simpleDeleteTarget}
        title="Kategoriyi Sil"
        message={`"${simpleDeleteTarget?.name}" silinecek.`}
        confirmLabel="Sil"
        danger
        onConfirm={() => {
          if (simpleDeleteTarget) deleteCategory(simpleDeleteTarget.id);
          setSimpleDeleteTarget(null);
        }}
        onCancel={() => setSimpleDeleteTarget(null)}
      />

      {/* Reassign-then-delete modal (needs a category picker, not a plain confirm) */}
      {reassignTarget && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-6 bg-black/60 animate-fade-in"
          onClick={() => setReassignTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 p-5 shadow-2xl animate-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
              Kategoriyi Sil
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
              Bu kategoride ürünler var. Önce ürünleri başka kategoriye taşıyın veya silin.
            </p>
            <label className="block mb-5">
              <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                Ürünleri taşı:
              </span>
              <select
                value={reassignToId}
                onChange={(e) => setReassignToId(e.target.value)}
                className="mt-1 w-full rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-blue-500 focus:outline-none p-3 text-base text-slate-900 dark:text-white"
              >
                {categories
                  .filter((c) => c.id !== reassignTarget.id)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
            <div className="flex gap-2">
              <button
                onClick={() => setReassignTarget(null)}
                className="flex-1 rounded-xl bg-slate-100 dark:bg-slate-800 py-3 font-semibold text-slate-700 dark:text-slate-200 active:scale-95 transition-transform"
              >
                Vazgeç
              </button>
              <button
                onClick={() => {
                  if (reassignToId) deleteCategory(reassignTarget.id, reassignToId);
                  setReassignTarget(null);
                }}
                disabled={!reassignToId}
                className="flex-1 rounded-xl bg-red-600 py-3 font-semibold text-white active:scale-95 transition-transform disabled:opacity-40"
              >
                Ürünleri Taşı ve Sil
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
