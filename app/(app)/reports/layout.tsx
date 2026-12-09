'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Printer } from '@phosphor-icons/react';
import { REPORT_LINKS } from '@/components/shell/nav';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/misc';
import { cn } from '@/components/ui/cn';
import { tanggalJam } from '@/lib/format';

export default function ReportsLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const current = REPORT_LINKS.find((l) => path.startsWith(l.href));
  return (
    <>
      <PageHeader title="Pusat Laporan" subtitle="Rekap transaksi, menu, bahan baku dan aktivitas akun."
        actions={<Button icon={<Printer size={18} />} onClick={() => window.print()}>Cetak / PDF</Button>} />
      <div className="print-only mb-4">
        <p className="text-lg font-bold">Resto Khisan · {current?.label}</p>
        <p className="text-xs">Dicetak {tanggalJam(new Date())}</p>
      </div>
      <nav aria-label="Jenis laporan" className="no-print -mx-4 mb-6 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line px-4 no-scrollbar sm:mx-0 sm:px-0">
        {REPORT_LINKS.map((l) => {
          const active = path.startsWith(l.href);
          const I = l.icon;
          return (
            <Link key={l.href} href={l.href} aria-current={active ? 'page' : undefined}
              className={cn('-mb-px inline-flex h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-semibold transition-colors',
                active ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink')}>
              <I size={18} weight={active ? 'fill' : 'regular'} />{l.label}
            </Link>
          );
        })}
      </nav>
      {children}
    </>
  );
}
