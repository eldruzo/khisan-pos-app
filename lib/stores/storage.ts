import { createJSONStorage, type StateStorage } from 'zustand/middleware';

type QuotaListener = () => void;
const listeners = new Set<QuotaListener>();

export function onQuotaExceeded(fn: QuotaListener) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const safeLocalStorage: StateStorage = {
  getItem: (name) => {
    try { return localStorage.getItem(name); } catch { return null; }
  },
  setItem: (name, value) => {
    try {
      localStorage.setItem(name, value);
    } catch (e) {
      if (e instanceof DOMException && (e.name === 'QuotaExceededError' || e.code === 22)) {
        listeners.forEach((fn) => fn());
      }
    }
  },
  removeItem: (name) => {
    try { localStorage.removeItem(name); } catch { /* ignore */ }
  },
};

export const jsonStorage = createJSONStorage(() => safeLocalStorage);
