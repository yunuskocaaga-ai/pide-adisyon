'use client';

import { useRef, useState } from 'react';
import {
  CloudDownload,
  CloudUpload,
  Download,
  Egg,
  KeyRound,
  LayoutGrid,
  LogOut,
  Receipt,
  Trash2,
  Upload,
  UtensilsCrossed,
} from 'lucide-react';
import { usePos } from '@/providers/PosProvider';
import { useAuth } from '@/providers/AuthProvider';
import { useCloudSync } from '@/providers/CloudSyncProvider';
import { exportAllData, isValidAppData } from '@/lib/storage';
import { formatTRY } from '@/lib/utils';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { SyncStatusIndicator } from '@/components/SyncStatusIndicator';

type ResetAction = 'all' | 'sales' | 'tables' | 'menu' | null;

const RESET_INFO: Record<Exclude<ResetAction, null>, { title: string; message: string }> = {
  all: {
    title: 'Tüm Verileri Sıfırla',
    message:
      'Menü, masa düzeni, açık siparişler, satış geçmişi ve PIN dahil TÜM veriler silinecek. Bu işlem geri alınamaz!',
  },
  sales: {
    title: 'Satış Geçmişini Sıfırla',
    message: 'Tüm kapanan hesap kayıtları silinecek. Bu işlem geri alınamaz.',
  },
  tables: {
    title: 'Masa Düzenini Sıfırla',
    message: 'Masa düzeni varsayılan düzene dönecek.',
  },
  menu: {
    title: 'Menüyü Sıfırla',
    message: 'Tüm ürünler ve fiyatlar varsayılan değerlere dönecek.',
  },
};

export function SettingsPanel() {
  const {
    settings,
    setPin,
    setEggExtraPrice,
    resetAll,
    resetSales,
    resetLayout,
    resetMenu,
    applyImportedData,
  } = usePos();
  const [newPin, setNewPin] = useState('');
  const [pinMessage, setPinMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [newEggPrice, setNewEggPrice] = useState('');
  const [eggPriceMessage, setEggPriceMessage] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [resetAction, setResetAction] = useState<ResetAction>(null);
  const [importMessage, setImportMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { logout } = useAuth();
  const { saveToCloud, loadFromCloud } = useCloudSync();
  const [cloudMessage, setCloudMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [loadConfirmOpen, setLoadConfirmOpen] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);

  function handlePinSave() {
    const pin = newPin.trim();
    if (!/^\d{4,8}$/.test(pin)) {
      setPinMessage({ ok: false, text: 'PIN 4-8 haneli rakam olmalı.' });
      return;
    }
    setPin(pin);
    setNewPin('');
    setPinMessage({ ok: true, text: 'PIN güncellendi.' });
  }

  function handleEggPriceSave() {
    const price = parseFloat(newEggPrice.replace(',', '.'));
    if (isNaN(price) || price < 0) {
      setEggPriceMessage({ ok: false, text: 'Geçerli bir fiyat girin.' });
      return;
    }
    setEggExtraPrice(price);
    setNewEggPrice('');
    setEggPriceMessage({ ok: true, text: 'Yumurta fiyatı güncellendi.' });
  }

  function handleExport() {
    const data = exportAllData();
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pide-adisyon-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportFile(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (!isValidAppData(data)) {
          setImportMessage({
            ok: false,
            text: 'Geçersiz yedek dosyası. Veriler değiştirilmedi.',
          });
          return;
        }
        applyImportedData(data);
        setImportMessage({ ok: true, text: 'Veriler başarıyla içe aktarıldı.' });
      } catch {
        setImportMessage({
          ok: false,
          text: 'Dosya okunamadı. Geçerli bir JSON yedeği seçin.',
        });
      }
    };
    reader.readAsText(file);
  }

  function performReset(action: Exclude<ResetAction, null>) {
    if (action === 'all') resetAll();
    else if (action === 'sales') resetSales();
    else if (action === 'tables') resetLayout();
    else resetMenu();
  }

  async function handleSaveToCloud() {
    setCloudBusy(true);
    setCloudMessage(null);
    const res = await saveToCloud();
    setCloudBusy(false);
    setCloudMessage(
      res.ok
        ? { ok: true, text: 'Veriler buluta kaydedildi.' }
        : { ok: false, text: 'Buluta kaydedilemedi. Bağlantıyı kontrol edin.' }
    );
  }

  async function handleLoadFromCloud() {
    setCloudBusy(true);
    setCloudMessage(null);
    const res = await loadFromCloud();
    setCloudBusy(false);
    setCloudMessage(
      res.ok
        ? { ok: true, text: 'Veriler buluttan yüklendi.' }
        : { ok: false, text: 'Buluttan veri yüklenemedi.' }
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-base font-bold text-slate-900 dark:text-white">Ayarlar</h2>

      {/* PIN */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200">
          <KeyRound size={16} className="text-blue-500" />
          Admin PIN Değiştir
        </h3>
        <div className="flex gap-2">
          <input
            type="password"
            inputMode="numeric"
            value={newPin}
            onChange={(e) => {
              setNewPin(e.target.value.replace(/\D/g, '').slice(0, 8));
              setPinMessage(null);
            }}
            placeholder={`Yeni PIN (mevcut: ${'•'.repeat(settings.pin.length)})`}
            className="flex-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-blue-500 focus:outline-none p-3 text-base text-slate-900 dark:text-white placeholder:text-slate-400"
          />
          <button
            onClick={handlePinSave}
            className="rounded-xl bg-blue-600 px-5 font-bold text-white active:scale-95 transition-transform"
          >
            Kaydet
          </button>
        </div>
        {pinMessage && (
          <p
            className={`text-sm font-semibold ${
              pinMessage.ok ? 'text-green-600 dark:text-green-400' : 'text-red-500'
            }`}
          >
            {pinMessage.text}
          </p>
        )}
      </section>

      {/* Yumurta fiyatı */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200">
          <Egg size={16} className="text-amber-500" />
          Yumurta Fiyatı
        </h3>
        <div className="flex gap-2">
          <input
            type="text"
            inputMode="decimal"
            value={newEggPrice}
            onChange={(e) => {
              setNewEggPrice(e.target.value);
              setEggPriceMessage(null);
            }}
            placeholder={`Yeni fiyat (mevcut: ${formatTRY(settings.eggExtraPrice)})`}
            className="flex-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-blue-500 focus:outline-none p-3 text-base tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400"
          />
          <button
            onClick={handleEggPriceSave}
            className="rounded-xl bg-blue-600 px-5 font-bold text-white active:scale-95 transition-transform"
          >
            Kaydet
          </button>
        </div>
        {eggPriceMessage && (
          <p
            className={`text-sm font-semibold ${
              eggPriceMessage.ok ? 'text-green-600 dark:text-green-400' : 'text-red-500'
            }`}
          >
            {eggPriceMessage.text}
          </p>
        )}
      </section>

      {/* Bulut senkronizasyonu */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200">
          <CloudUpload size={16} className="text-blue-500" />
          Bulut Senkronizasyonu
        </h3>
        <SyncStatusIndicator />
        <div className="flex gap-2">
          <button
            onClick={handleSaveToCloud}
            disabled={cloudBusy}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 py-3 font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-transform disabled:opacity-50"
          >
            <CloudUpload size={18} />
            Buluta Kaydet
          </button>
          <button
            onClick={() => setLoadConfirmOpen(true)}
            disabled={cloudBusy}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 py-3 font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-transform disabled:opacity-50"
          >
            <CloudDownload size={18} />
            Buluttan Yükle
          </button>
        </div>
        {cloudMessage && (
          <p
            className={`text-sm font-semibold ${
              cloudMessage.ok ? 'text-green-600 dark:text-green-400' : 'text-red-500'
            }`}
          >
            {cloudMessage.text}
          </p>
        )}
      </section>

      {/* Backup */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200">
          <Download size={16} className="text-blue-500" />
          Yedekleme
        </h3>
        <div className="flex gap-2">
          <button
            onClick={handleExport}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 py-3 font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-transform"
          >
            <Download size={18} />
            JSON Dışa Aktar
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 py-3 font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-transform"
          >
            <Upload size={18} />
            JSON İçe Aktar
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImportFile(file);
              e.target.value = '';
            }}
          />
        </div>
        {importMessage && (
          <p
            className={`text-sm font-semibold ${
              importMessage.ok ? 'text-green-600 dark:text-green-400' : 'text-red-500'
            }`}
          >
            {importMessage.text}
          </p>
        )}
      </section>

      {/* Resets */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200 mb-1">
          <Trash2 size={16} className="text-red-500" />
          Sıfırlama İşlemleri
        </h3>
        <ResetButton
          icon={<Receipt size={18} />}
          label="Satış Geçmişini Sıfırla"
          onClick={() => setResetAction('sales')}
        />
        <ResetButton
          icon={<LayoutGrid size={18} />}
          label="Masa Düzenini Sıfırla"
          onClick={() => setResetAction('tables')}
        />
        <ResetButton
          icon={<UtensilsCrossed size={18} />}
          label="Menüyü Sıfırla"
          onClick={() => setResetAction('menu')}
        />
        <ResetButton
          icon={<Trash2 size={18} />}
          label="Tüm Verileri Sıfırla"
          onClick={() => setResetAction('all')}
          strong
        />
      </section>

      {/* Oturum */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200 mb-1">
          <LogOut size={16} className="text-slate-500" />
          Oturum
        </h3>
        <button
          onClick={() => logout()}
          className="flex w-full items-center gap-3 rounded-xl bg-slate-100 dark:bg-slate-800 px-4 py-3 font-semibold text-slate-700 dark:text-slate-200 active:scale-95 transition-transform"
        >
          <LogOut size={18} />
          Çıkış Yap
        </button>
      </section>

      <ConfirmDialog
        open={resetAction !== null}
        title={resetAction ? RESET_INFO[resetAction].title : ''}
        message={resetAction ? RESET_INFO[resetAction].message : ''}
        confirmLabel="Sıfırla"
        danger
        onConfirm={() => {
          if (resetAction) performReset(resetAction);
          setResetAction(null);
        }}
        onCancel={() => setResetAction(null)}
      />

      <ConfirmDialog
        open={loadConfirmOpen}
        title="Buluttan Yükle"
        message="Buluttaki veriler bu cihazdaki yerel verilerin üzerine yazılacak. Devam edilsin mi?"
        confirmLabel="Yükle"
        danger
        onConfirm={() => {
          setLoadConfirmOpen(false);
          handleLoadFromCloud();
        }}
        onCancel={() => setLoadConfirmOpen(false)}
      />
    </div>
  );
}

function ResetButton({
  icon,
  label,
  onClick,
  strong = false,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  strong?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 font-semibold active:scale-95 transition-transform ${
        strong
          ? 'bg-red-600 text-white'
          : 'bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
