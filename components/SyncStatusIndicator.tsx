'use client';

import { CloudSyncStatus, useCloudSync } from '@/providers/CloudSyncProvider';

const LABELS: Record<CloudSyncStatus, string | null> = {
  idle: null,
  syncing: 'Kaydediliyor...',
  saved: 'Buluta kaydedildi',
  offline: 'Çevrimdışı: telefona kaydedildi',
  error: 'Bulut bağlantısı yok',
};

export function SyncStatusIndicator({ className = '' }: { className?: string }) {
  const { status } = useCloudSync();
  const label = LABELS[status];
  if (!label) return null;

  return (
    <p
      className={`text-xs font-medium text-slate-400 dark:text-slate-500 ${className}`}
      aria-live="polite"
    >
      {label}
    </p>
  );
}
