'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CaretRight, DownloadSimple, Flask, WarningOctagon } from '@phosphor-icons/react';
import { useCategories, useConsignment, useMenus, usePaymentMethods, usePayouts, useStaff, useStocks, useTables, useUsers } from '@/lib/stores';
import { stockStatus } from '@/lib/domain/stockStatus';
import { consignmentSummary } from '@/lib/domain/consignment';
import { rupiah } from '@/lib/format';
import { backupAll, resetAllData } from '@/lib/repo/ops';
import { seedDemoData } from '@/lib/repo/seed';
import { MASTER_LINKS } from '@/components/shell/nav';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog, PageHeader, Panel } from '@/components/ui/misc';
import { toast } from '@/components/ui/Toast';

export default function MasterPage() {
  const router = useRouter();
  const menus = useMenus((s) => s.items);
  const stocks = useStocks((s) => s.items);
  const tables = useTables((s) => s.items);
  const staff = useStaff((s) => s.items);
  const users = useUsers((s) => s.items);
  const cats = useCategories((s) => s.items);
  const pms = usePaymentMethods((s) => s.items);
  const csg = useConsignment((s) => s.items);
  const payouts = usePayouts((s) => s.items);
  const [resetOpen, setResetOpen] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const low = stocks.filter((s) => stockStatus(s) !== 'AMAN').length;

  const meta: Record<string, string> = {
    '/menu': `${menus.length} menu`,
    '/stock': low ? `${stocks.length} bahan, ${low} menipis` : `${stocks.length} bahan`,
    '/tables': `${tables.length} meja`,
    '/team': `${staff.length} karyawan`,
    '/consignment': `Saldo ${rupiah(consignmentSummary(csg, payouts).saldo)}`,
    '/master/users': `${users.length} akun`,
    '/master/categories': `${cats.filter((c) => c.active).length} aktif dari ${cats.length}`,
    '/master/payment-methods': `${pms.filter((p) => p.active).length} aktif dari ${pms.length}`,
  };

  return (
    <>
      <PageHeader title="Master & Admin" subtitle="Pengaturan inti restoran." />
      <Panel>
        <ul className="divide-y divide-line">
          {MASTER_LINKS.map((l) => {
            const I = l.icon;
            return (
              <li key={l.href}>
                <Link href={l.href} className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-surface-2">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-ctl)] bg-accent-soft text-accent-ink"><I size={20} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{l.label}</span>
                    <span className="block text-sm text-muted">{l.desc}</span>
                  </span>
                  <span className="num hidden text-sm text-muted sm:block">{meta[l.href]}</span>
                  <CaretRight size={18} className="text-muted" />
                </Link>
              </li>
            );
          })}
        </ul>
      </Panel>

      {process.env.NODE_ENV !== 'production' && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-panel)] border border-dashed border-line-strong px-4 py-3">
          <p className="text-sm text-muted">Mode pengembangan: isi data contoh untuk mencoba semua laporan.</p>
          <Button size="sm" icon={<Flask size={16} />} onClick={() => setDemoOpen(true)}>Isi data contoh</Button>
        </div>
      )}

      <section className="mt-10 rounded-[var(--radius-panel)] border border-out/40 bg-out-soft/40 p-5">
        <div className="flex items-start gap-3">
          <WarningOctagon size={24} weight="fill" className="mt-0.5 shrink-0 text-out" />
          <div className="flex-1">
            <h2 className="font-bold">Reset semua data</h2>
            <p className="mt-1 max-w-[65ch] text-sm text-muted">Mengosongkan menu, bahan baku, meja, karyawan, absensi, penjualan, mutasi stok, aktivitas, akuntansi dan titipan Hannan. Akun login dan metode pembayaran tetap aman.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button icon={<DownloadSimple size={18} />} onClick={() => { backupAll(); toast.success('Backup tersimpan.'); }}>Backup data dulu</Button>
              <Button variant="danger" onClick={() => setResetOpen(true)}>Reset semua data</Button>
            </div>
          </div>
        </div>
      </section>

      <ConfirmDialog open={resetOpen} onClose={() => setResetOpen(false)} title="Reset semua data?" confirmLabel="Reset sekarang" typeToConfirm="RESET"
        message={<>
          <p>Data berikut akan dihapus permanen:</p>
          <ul className="mt-2 list-disc pl-5">
            <li>Menu, resep, bahan baku dan mutasi stok</li>
            <li>Meja, karyawan dan absensi</li>
            <li>Riwayat penjualan dan log aktivitas</li>
            <li>Catatan akuntansi, titipan dan setoran Hannan</li>
          </ul>
          <p className="mt-2">Kategori kembali ke bawaan. Akun login dan metode pembayaran tidak dihapus.</p>
        </>}
        onConfirm={() => { resetAllData(); setResetOpen(false); toast.success('Semua data dikosongkan. Aplikasi mulai dari 0.'); router.push('/'); }} />

      <ConfirmDialog open={demoOpen} onClose={() => setDemoOpen(false)} title="Isi data contoh?" danger={false} confirmLabel="Isi data contoh"
        message="Bahan, menu, meja, karyawan, titipan, penjualan 30 hari dan catatan akuntansi akan diganti dengan data contoh."
        onConfirm={() => { seedDemoData(); setDemoOpen(false); toast.success('Data contoh siap.'); }} />
    </>
  );
}
