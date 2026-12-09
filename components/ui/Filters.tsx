'use client';
import type { ReactNode } from 'react';
import { MagnifyingGlass, X } from '@phosphor-icons/react';
import { Input } from './Field';
import { cn } from './cn';

export function FilterBar({ children, onReset, active }: { children: ReactNode; onReset?: () => void; active?: boolean }) {
  return (
    <div className="mb-4 no-print">
      <div className="flex flex-wrap items-end gap-3">{children}</div>
      {onReset && active && (
        <button type="button" onClick={onReset} className="mt-2 inline-flex items-center gap-1 text-[0.8125rem] font-semibold text-accent hover:underline cursor-pointer">
          <X size={14} /> Reset filter
        </button>
      )}
    </div>
  );
}

export function FilterItem({ label, htmlFor, children, className }: { label: string; htmlFor?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('flex min-w-[9.5rem] flex-col gap-1', className)}>
      <label htmlFor={htmlFor} className="text-xs font-semibold text-muted">{label}</label>
      {children}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder, id = 'search', className }: { value: string; onChange: (v: string) => void; placeholder: string; id?: string; className?: string }) {
  return (
    <div className={cn('relative', className)}>
      <MagnifyingGlass size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <Input id={id} type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pl-9" aria-label={placeholder} />
    </div>
  );
}

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={active} onClick={onClick}
      className={cn('inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[0.8125rem] font-semibold transition-colors cursor-pointer whitespace-nowrap',
        active ? 'border-accent bg-accent text-on-accent' : 'border-line bg-surface text-ink hover:bg-surface-2')}>
      {children}
    </button>
  );
}
