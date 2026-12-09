'use client';
import { create } from 'zustand';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CheckCircle, Info, WarningCircle, X } from '@phosphor-icons/react';
import { cn } from './cn';

type Kind = 'success' | 'info' | 'error';
interface ToastItem { id: number; kind: Kind; message: string; persistent?: boolean }
interface ToastState { items: ToastItem[]; push: (t: Omit<ToastItem, 'id'>) => void; dismiss: (id: number) => void }

let seq = 0;
export const useToasts = create<ToastState>((set, get) => ({
  items: [],
  push: (t) => {
    if (t.persistent && get().items.some((x) => x.message === t.message)) return;
    const id = ++seq;
    set((s) => ({ items: [...s.items.slice(-3), { ...t, id }] }));
    if (!t.persistent) setTimeout(() => get().dismiss(id), 3800);
  },
  dismiss: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
}));

export const toast = {
  success: (message: string) => useToasts.getState().push({ kind: 'success', message }),
  info: (message: string) => useToasts.getState().push({ kind: 'info', message }),
  error: (message: string, persistent = false) => useToasts.getState().push({ kind: 'error', message, persistent }),
};

const icon = { success: CheckCircle, info: Info, error: WarningCircle };
const tone = { success: 'text-in', info: 'text-accent', error: 'text-out' };

export function Toaster() {
  const items = useToasts((s) => s.items);
  const dismiss = useToasts((s) => s.dismiss);
  const reduce = useReducedMotion();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 lg:bottom-6 z-[60] flex flex-col items-center gap-2 px-4 no-print" aria-live="polite">
      <AnimatePresence initial={false}>
        {items.map((t) => {
          const I = icon[t.kind];
          return (
            <motion.div
              key={t.id}
              initial={reduce ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: reduce ? 0 : 0.22, ease: [0.25, 1, 0.5, 1] }}
              className="pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-[var(--radius-panel)] border border-line bg-surface px-4 py-3 shadow-float"
              role={t.kind === 'error' ? 'alert' : 'status'}
            >
              <I size={22} weight="fill" className={cn('mt-px shrink-0', tone[t.kind])} />
              <p className="flex-1 text-sm font-medium">{t.message}</p>
              <button type="button" aria-label="Tutup notifikasi" onClick={() => dismiss(t.id)} className="text-muted hover:text-ink cursor-pointer"><X size={16} /></button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
