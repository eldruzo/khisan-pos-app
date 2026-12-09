'use client';
import { useEffect, type ReactNode } from 'react';
import { create } from 'zustand';
import { registeredStores, usePrefs } from '@/lib/stores';
import { onQuotaExceeded } from '@/lib/stores/storage';
import { seedUsersIfEmpty } from '@/lib/repo/auth';
import { seedDefaultsIfEmpty } from '@/lib/repo/seed';
import { Toaster, toast } from './ui/Toast';

const useHydration = create<{ ready: boolean; set: () => void }>((set) => ({ ready: false, set: () => set({ ready: true }) }));
export const useHasHydrated = () => useHydration((s) => s.ready);

function applyTheme(pref: 'system' | 'light' | 'dark') {
  const dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

export function Providers({ children }: { children: ReactNode }) {
  const theme = usePrefs((s) => s.theme);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await Promise.all(registeredStores.map((s) => s.rehydrate()));
      seedDefaultsIfEmpty();
      await seedUsersIfEmpty();
      if (!cancelled) useHydration.getState().set();
    })();
    const onStorage = (e: StorageEvent) => {
      if (!e.key) { registeredStores.forEach((s) => s.rehydrate()); return; }
      registeredStores.find((s) => s.key === e.key)?.rehydrate();
    };
    window.addEventListener('storage', onStorage);
    const off = onQuotaExceeded(() => toast.error('Penyimpanan browser penuh. Hapus foto yang tidak perlu, atau backup lalu reset data.', true));
    return () => { cancelled = true; window.removeEventListener('storage', onStorage); off(); };
  }, []);

  useEffect(() => {
    applyTheme(theme);
    if (theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const h = () => applyTheme('system');
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, [theme]);

  return (
    <>
      {children}
      <Toaster />
    </>
  );
}
