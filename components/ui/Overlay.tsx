'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { X } from '@phosphor-icons/react';
import { IconButton } from './Button';
import { cn } from './cn';

const EASE = [0.25, 1, 0.5, 1] as const;

function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', h); document.body.style.overflow = prev; };
  }, [open, onClose]);
}

function useAutoFocus(open: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      const root = ref.current;
      if (!root || root.contains(document.activeElement)) return;
      const el = root.querySelector<HTMLElement>('[data-autofocus]')
        ?? root.querySelector<HTMLElement>('input:not([type=hidden]):not([disabled]):not([readonly]), select:not([disabled]), textarea')
        ?? root.querySelector<HTMLElement>('button:not([aria-label="Tutup"])');
      el?.focus();
    }, 60);
    return () => clearTimeout(t);
  }, [open]);
  return ref;
}

function Portal({ children }: { children: ReactNode }) {
  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
}

/** Centered dialog: confirmations and receipt. On phones it becomes a bottom sheet. */
export function Dialog({ open, onClose, title, children, footer, size = 'md' }: {
  open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; footer?: ReactNode; size?: 'sm' | 'md';
}) {
  useEscape(open, onClose);
  const ref = useAutoFocus(open);
  const reduce = useReducedMotion();
  return (
    <Portal>
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 no-print">
            <motion.div className="absolute inset-0 bg-[oklch(0.2_0.03_265/0.45)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.18 }} onClick={onClose} />
            <motion.div
              ref={ref}
              role="dialog"
              aria-modal="true"
              aria-label={typeof title === 'string' ? title : undefined}
              className={cn('relative w-full bg-surface shadow-float rounded-t-[var(--radius-panel)] sm:rounded-[var(--radius-panel)] max-h-[92dvh] flex flex-col', size === 'sm' ? 'sm:max-w-md' : 'sm:max-w-lg')}
              initial={reduce ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
              transition={{ duration: reduce ? 0 : 0.22, ease: EASE }}
            >
              {title && (
                <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-2">
                  <h2 className="text-lg font-bold">{title}</h2>
                  <IconButton label="Tutup" onClick={onClose}><X size={20} /></IconButton>
                </div>
              )}
              <div className="overflow-y-auto scroll-thin px-5 pb-5 pt-1">{children}</div>
              {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </Portal>
  );
}

/** Side sheet for forms on desktop; full screen on phones. */
export function Sheet({ open, onClose, title, description, children, footer, width = 'md' }: {
  open: boolean; onClose: () => void; title: string; description?: string; children: ReactNode; footer?: ReactNode; width?: 'md' | 'lg';
}) {
  useEscape(open, onClose);
  const ref = useAutoFocus(open);
  const reduce = useReducedMotion();
  return (
    <Portal>
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 flex justify-end no-print">
            <motion.div className="absolute inset-0 bg-[oklch(0.2_0.03_265/0.4)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.18 }} onClick={onClose} />
            <motion.aside
              ref={ref}
              role="dialog"
              aria-modal="true"
              aria-label={title}
              className={cn('relative flex h-dvh w-full flex-col bg-surface shadow-float sm:border-l sm:border-line', width === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-lg')}
              initial={reduce ? false : { x: 48, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={reduce ? { opacity: 0 } : { x: 40, opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.25, ease: EASE }}
            >
              <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
                <div>
                  <h2 className="text-lg font-bold leading-tight">{title}</h2>
                  {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
                </div>
                <IconButton label="Tutup" onClick={onClose}><X size={20} /></IconButton>
              </header>
              <div className="flex-1 overflow-y-auto scroll-thin px-5 py-5">{children}</div>
              {footer && <footer className="flex justify-end gap-2 border-t border-line px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</footer>}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </Portal>
  );
}

/** Left drawer (mobile nav). */
export function Drawer({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  useEscape(open, onClose);
  const reduce = useReducedMotion();
  return (
    <Portal>
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden no-print">
            <motion.div className="absolute inset-0 bg-[oklch(0.2_0.03_265/0.4)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
            <motion.aside
              role="dialog" aria-modal="true" aria-label={label}
              className="relative h-dvh w-[290px] max-w-[85vw] bg-surface-2 shadow-float"
              initial={reduce ? false : { x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={reduce ? { opacity: 0 } : { x: -40, opacity: 0 }}
              transition={{ duration: reduce ? 0 : 0.22, ease: EASE }}
            >
              {children}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </Portal>
  );
}
