import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { jsonStorage } from './storage';

export interface CollectionState<T extends { id: string }> {
  items: T[];
  setAll: (items: T[]) => void;
  add: (item: T) => void;
  addMany: (items: T[]) => void;
  update: (id: string, patch: Partial<T>) => void;
  upsert: (item: T) => void;
  remove: (id: string) => void;
}

export const registeredStores: { key: string; rehydrate: () => Promise<void> | void }[] = [];

/**
 * A persisted list store. Key is stored under `khisan.<key>`.
 * `limit` keeps only the newest N (items are kept newest-first by callers using add()).
 */
export function createCollection<T extends { id: string }>(key: string, opts: { limit?: number; version?: number } = {}) {
  const store = create<CollectionState<T>>()(
    persist(
      (set) => {
        const cap = (items: T[]) => (opts.limit ? items.slice(0, opts.limit) : items);
        return {
          items: [],
          setAll: (items) => set({ items: cap(items) }),
          add: (item) => set((s) => ({ items: cap([item, ...s.items]) })),
          addMany: (items) => set((s) => ({ items: cap([...items, ...s.items]) })),
          update: (id, patch) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) })),
          upsert: (item) =>
            set((s) => ({
              items: s.items.some((i) => i.id === item.id) ? s.items.map((i) => (i.id === item.id ? item : i)) : cap([item, ...s.items]),
            })),
          remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
        };
      },
      {
        name: `khisan.${key}`,
        storage: jsonStorage,
        version: opts.version ?? 1,
        skipHydration: true,
        partialize: (s) => ({ items: s.items }) as unknown as CollectionState<T>,
        migrate: (persisted) => persisted as CollectionState<T>,
      },
    ),
  );
  registeredStores.push({ key: `khisan.${key}`, rehydrate: () => store.persist.rehydrate() });
  return store;
}
