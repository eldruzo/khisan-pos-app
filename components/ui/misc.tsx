'use client';
import { useRef, useState, type ReactNode } from 'react';
import { Camera, CheckCircle, Trash, WarningCircle, XCircle, MinusCircle } from '@phosphor-icons/react';
import { Button } from './Button';
import { Dialog } from './Overlay';
import { Input } from './Field';
import { cn } from './cn';
import { initials } from '@/lib/format';

export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel = 'Hapus', danger = true, typeToConfirm, children }: {
  open: boolean; onClose: () => void; onConfirm: () => void; title: string; message?: ReactNode; confirmLabel?: string; danger?: boolean; typeToConfirm?: string; children?: ReactNode;
}) {
  const [typed, setTyped] = useState('');
  const ok = !typeToConfirm || typed.trim() === typeToConfirm;
  const close = () => { setTyped(''); onClose(); };
  return (
    <Dialog open={open} onClose={close} title={title} size="sm"
      footer={<>
        <Button onClick={close}>Batal</Button>
        <Button variant={danger ? 'danger' : 'primary'} disabled={!ok} onClick={() => { onConfirm(); setTyped(''); }}>{confirmLabel}</Button>
      </>}
    >
      {message && <div className="text-sm text-muted leading-relaxed">{message}</div>}
      {children}
      {typeToConfirm && (
        <div className="mt-4 flex flex-col gap-1.5">
          <label className="text-[0.8125rem] font-semibold" htmlFor="type-confirm">Ketik <span className="num font-bold">{typeToConfirm}</span> untuk melanjutkan</label>
          <Input id="type-confirm" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        </div>
      )}
    </Dialog>
  );
}

type Tone = 'neutral' | 'accent' | 'in' | 'out' | 'warn';
const tones: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-muted',
  accent: 'bg-accent-soft text-accent-ink',
  in: 'bg-in-soft text-in',
  out: 'bg-out-soft text-out',
  warn: 'bg-warn-soft text-warn-ink',
};
export function Badge({ tone = 'neutral', icon, children, className }: { tone?: Tone; icon?: ReactNode; children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', tones[tone], className)}>{icon}{children}</span>;
}

export function StockBadge({ status }: { status: 'HABIS' | 'MENIPIS' | 'AMAN' }) {
  if (status === 'HABIS') return <Badge tone="out" icon={<XCircle size={14} weight="fill" />}>Habis</Badge>;
  if (status === 'MENIPIS') return <Badge tone="warn" icon={<WarningCircle size={14} weight="fill" />}>Menipis</Badge>;
  return <Badge tone="in" icon={<CheckCircle size={14} weight="fill" />}>Aman</Badge>;
}

export function PayBadge({ status }: { status: 'LUNAS' | 'BELUM LUNAS' }) {
  return status === 'LUNAS'
    ? <Badge tone="in" icon={<CheckCircle size={14} weight="fill" />}>Lunas</Badge>
    : <Badge tone="warn" icon={<MinusCircle size={14} weight="fill" />}>Belum lunas</Badge>;
}

export function EmptyState({ icon, title, body, action, className }: { icon?: ReactNode; title: string; body?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center px-6 py-14', className)}>
      {icon && <div className="mb-3 text-muted">{icon}</div>}
      <p className="font-semibold text-ink">{title}</p>
      {body && <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-[1.625rem] font-bold leading-tight tracking-[-0.01em]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted max-w-[65ch]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2 no-print">{actions}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-[var(--radius-ctl)] bg-surface-2', className)} />;
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('rounded-[var(--radius-panel)] border border-line bg-surface', className)}>{children}</div>;
}

/** Image thumbnail or a neutral placeholder. */
export function Thumb({ src, alt, fallback, className, rounded = 'ctl' }: { src?: string; alt: string; fallback: ReactNode; className?: string; rounded?: 'ctl' | 'full' }) {
  const r = rounded === 'full' ? 'rounded-full' : 'rounded-[var(--radius-ctl)]';
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} className={cn('object-cover bg-surface-2', r, className)} />;
  }
  return <div className={cn('flex items-center justify-center bg-surface-2 text-muted', r, className)} aria-hidden>{fallback}</div>;
}

export function Avatar({ name, src, size = 40 }: { name: string; src?: string; size?: number }) {
  return (
    <span className="inline-block shrink-0" style={{ width: size, height: size }}>
      <Thumb src={src} alt={name} rounded="full" className="h-full w-full !bg-accent-soft"
        fallback={<span className="font-bold text-accent-ink" style={{ fontSize: size * 0.36 }}>{initials(name)}</span>} />
    </span>
  );
}

/** Resize to max 800px and compress to JPEG 0.8, return dataURL. */
export async function compressImage(file: File, max = 800, quality = 0.8): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ImagePicker({ value, onChange, label = 'Foto', fallback }: { value?: string; onChange: (v: string | undefined) => void; label?: string; fallback: ReactNode }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center gap-4">
      <Thumb src={value} alt={label} fallback={fallback} className="h-20 w-20 shrink-0" />
      <div className="flex flex-wrap gap-2">
        <input ref={ref} type="file" accept="image/*" className="sr-only" aria-label={label}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setBusy(true);
            try { onChange(await compressImage(f)); } finally { setBusy(false); e.target.value = ''; }
          }} />
        <Button size="sm" icon={<Camera size={16} />} onClick={() => ref.current?.click()} disabled={busy}>{busy ? 'Memproses...' : value ? 'Ganti foto' : 'Pilih foto'}</Button>
        {value && <Button size="sm" variant="ghost" icon={<Trash size={16} />} onClick={() => onChange(undefined)}>Hapus foto</Button>}
      </div>
    </div>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: 'in' | 'out' | 'warn' }) {
  return (
    <div className="min-w-0">
      <p className="text-[0.8125rem] font-medium text-muted">{label}</p>
      <p className={cn('num mt-1 text-xl font-bold leading-tight', tone === 'in' && 'text-in', tone === 'out' && 'text-out', tone === 'warn' && 'text-warn-ink')}>{value}</p>
      {hint && <p className="mt-0.5 text-[0.8125rem] text-muted">{hint}</p>}
    </div>
  );
}
