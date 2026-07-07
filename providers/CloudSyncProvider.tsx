'use client';

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { usePos } from '@/providers/PosProvider';
import { useAuth } from '@/providers/AuthProvider';
import { exportAllData } from '@/lib/storage';
import { fetchCloudState, pushCloudState } from '@/lib/cloudSync';

export type CloudSyncStatus = 'idle' | 'syncing' | 'saved' | 'offline' | 'error';

interface SyncResult {
  ok: boolean;
  error?: string;
}

interface CloudSyncContextValue {
  status: CloudSyncStatus;
  apiAvailable: boolean;
  lastSyncedAt: string | null;
  saveToCloud: () => Promise<SyncResult>;
  loadFromCloud: () => Promise<SyncResult>;
}

const CloudSyncContext = createContext<CloudSyncContextValue | null>(null);

const DEBOUNCE_MS = 800;

export function CloudSyncProvider({ children }: { children: ReactNode }) {
  const { hydrated, menu, categories, layout, openOrders, sales, settings, applyImportedData } =
    usePos();
  const { status: authStatus, apiAvailable } = useAuth();
  const [status, setStatus] = useState<CloudSyncStatus>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const initializedRef = useRef(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const saveToCloud = useCallback(async (): Promise<SyncResult> => {
    setStatus('syncing');
    const payload = exportAllData();
    const res = await pushCloudState(payload);
    if (res.ok) {
      setLastSyncedAt(res.updatedAt);
      setStatus('saved');
      return { ok: true };
    }
    setStatus(res.reason === 'offline' ? 'offline' : 'error');
    return { ok: false, error: res.reason };
  }, []);

  const loadFromCloud = useCallback(async (): Promise<SyncResult> => {
    setStatus('syncing');
    const res = await fetchCloudState();
    if (!res.ok) {
      setStatus(res.reason === 'offline' ? 'offline' : 'error');
      return { ok: false, error: res.reason };
    }
    if (!res.data.exists || !res.data.state) {
      setStatus('saved');
      return { ok: false, error: 'no-data' };
    }
    applyImportedData(res.data.state);
    setLastSyncedAt(res.data.updatedAt);
    setStatus('saved');
    return { ok: true };
  }, [applyImportedData]);

  // Initial reconciliation: cloud wins if it has state; otherwise the
  // existing localStorage data (already hydrated by PosProvider) is
  // uploaded as the starting cloud state.
  useEffect(() => {
    if (!hydrated || initializedRef.current || authStatus !== 'authed') return;
    if (!apiAvailable) {
      setStatus('offline');
      return;
    }
    initializedRef.current = true;

    (async () => {
      setStatus('syncing');
      const res = await fetchCloudState();
      if (!res.ok) {
        setStatus(res.reason === 'offline' ? 'offline' : 'error');
        return;
      }
      if (res.data.exists && res.data.state) {
        applyImportedData(res.data.state);
        setLastSyncedAt(res.data.updatedAt);
        setStatus('saved');
        return;
      }
      const local = exportAllData();
      const pushed = await pushCloudState(local);
      if (pushed.ok) {
        setLastSyncedAt(pushed.updatedAt);
        setStatus('saved');
      } else {
        setStatus(pushed.reason === 'offline' ? 'offline' : 'error');
      }
    })();
  }, [hydrated, authStatus, apiAvailable, applyImportedData]);

  // Debounced auto-save whenever app state changes, once the initial
  // reconciliation above has run.
  useEffect(() => {
    if (!initializedRef.current || !apiAvailable) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      saveToCloud();
    }, DEBOUNCE_MS);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu, categories, layout, openOrders, sales, settings, apiAvailable]);

  const value: CloudSyncContextValue = {
    status,
    apiAvailable,
    lastSyncedAt,
    saveToCloud,
    loadFromCloud,
  };

  return <CloudSyncContext.Provider value={value}>{children}</CloudSyncContext.Provider>;
}

export function useCloudSync(): CloudSyncContextValue {
  const ctx = useContext(CloudSyncContext);
  if (!ctx) throw new Error('useCloudSync must be used inside <CloudSyncProvider>');
  return ctx;
}
