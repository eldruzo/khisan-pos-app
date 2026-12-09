'use client';
import { forwardRef, useEffect, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { CaretDown, Minus, Plus } from '@phosphor-icons/react';
import { cn } from './cn';

const control =
  'w-full rounded-[var(--radius-ctl)] border border-line bg-surface px-3 text-[0.9375rem] text-ink placeholder:text-muted/80 transition-colors hover:border-line-strong focus:border-accent focus:outline-none focus:shadow-[var(--ring)] disabled:bg-surface-2 disabled:text-muted aria-[invalid=true]:border-out';

export function Field({ label, htmlFor, error, hint, required, children, className }: {
  label: string; htmlFor?: string; error?: string; hint?: ReactNode; required?: boolean; children: ReactNode; className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-[0.8125rem] font-semibold text-ink">
        {label}{required && <span className="text-out" aria-hidden> *</span>}
      </label>
      {children}
      {error ? <p className="text-[0.8125rem] text-out" role="alert">{error}</p> : hint ? <p className="text-[0.8125rem] text-muted">{hint}</p> : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cn(control, 'h-11', className)} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cn(control, 'min-h-20 py-2.5', className)} {...rest} />;
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  return (
    <div className="relative">
      <select ref={ref} className={cn(control, 'h-11 appearance-none pr-9 cursor-pointer', className)} {...rest}>{children}</select>
      <CaretDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
    </div>
  );
});

const fmt = new Intl.NumberFormat('id-ID');

/** Shows thousands separators while typing; emits integer. */
export function MoneyInput({ value, onChange, id, placeholder, invalid, disabled, className, prefix = 'Rp' }: {
  value: number | undefined; onChange: (v: number) => void; id?: string; placeholder?: string; invalid?: boolean; disabled?: boolean; className?: string; prefix?: string;
}) {
  const [text, setText] = useState(value ? fmt.format(value) : '');
  useEffect(() => {
    const parsed = parseInt(text.replace(/\D/g, '') || '0', 10);
    if ((value ?? 0) !== parsed) setText(value ? fmt.format(value) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <div className="relative">
      {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">{prefix}</span>}
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        disabled={disabled}
        aria-invalid={invalid || undefined}
        placeholder={placeholder}
        className={cn(control, 'h-11 num', prefix && 'pl-10', className)}
        value={text}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 12);
          const n = digits ? parseInt(digits, 10) : 0;
          setText(digits ? fmt.format(n) : '');
          onChange(n);
        }}
      />
    </div>
  );
}

export function QtyStepper({ value, onChange, min = 1, max, size = 'md', label = 'Jumlah' }: {
  value: number; onChange: (v: number) => void; min?: number; max?: number; size?: 'sm' | 'md'; label?: string;
}) {
  const h = size === 'sm' ? 'h-9 w-9' : 'h-11 w-11';
  return (
    <div className="inline-flex items-center rounded-[var(--radius-ctl)] border border-line bg-surface" role="group" aria-label={label}>
      <button type="button" aria-label="Kurangi" className={cn(h, 'inline-flex items-center justify-center text-ink hover:bg-surface-2 rounded-l-[var(--radius-ctl)] cursor-pointer disabled:opacity-40')} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        <Minus size={16} weight="bold" />
      </button>
      <span className={cn('num min-w-9 text-center font-semibold', size === 'sm' ? 'text-sm' : 'text-base')} aria-live="polite">{value}</span>
      <button type="button" aria-label="Tambah" className={cn(h, 'inline-flex items-center justify-center text-ink hover:bg-surface-2 rounded-r-[var(--radius-ctl)] cursor-pointer disabled:opacity-40')} disabled={max !== undefined && value >= max} onClick={() => onChange(value + 1)}>
        <Plus size={16} weight="bold" />
      </button>
    </div>
  );
}

export function Switch({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; id?: string }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn('relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer', checked ? 'bg-accent' : 'bg-surface-3')}
    >
      <span className={cn('inline-block h-5 w-5 rounded-full bg-surface shadow transition-transform', checked ? 'translate-x-6' : 'translate-x-1')} />
    </button>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label, size = 'md', className }: {
  value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; label: string; size?: 'sm' | 'md'; className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn('inline-flex rounded-[var(--radius-ctl)] bg-surface-2 p-1 gap-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'flex-1 inline-flex items-center justify-center gap-1.5 rounded-[8px] font-semibold transition-colors cursor-pointer whitespace-nowrap',
            size === 'sm' ? 'h-8 px-3 text-[0.8125rem]' : 'h-10 px-4 text-sm',
            value === o.value ? 'bg-surface text-ink shadow-[0_1px_2px_oklch(0.3_0.03_265/0.12)]' : 'text-muted hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
