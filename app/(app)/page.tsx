'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CashRegister, DownloadSimple, Warning } from '@phosphor-icons/react';
import { useConsignment, usePayouts, useSales, useSession, useStocks } from '@/lib/stores';
import { quickRange, inRange, type QuickRange } from '@/lib/domain/period';
import { stockValue, isCritical } from '@/lib/domain/stockStatus';
import { consignmentSummary } from '@/lib/domain/consignment';
import { dayKey, firstName, rupiah, tanggal } from '@/lib/format';
import { backupAll } from '@/lib/repo/ops';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Field';
import { EmptyState, PageHeader, Panel } from '@/components/ui/misc';
import { toast } from '@/components/ui/Toast';

export default function DashboardPage() {
  const session = useSession((s) => s.session)!;
  const sales = useSales((s) => s.items);
  const stocks = useStocks((s) => s.items);
  const consignment = useConsignment((s) => s.items);
  const payouts = usePayouts((s) => s.items);
  const [range, setRange] = useState<Exclude<QuickRange, 'all'>>('today');

  const today = dayKey();
  const todays = sales.filter((s) => dayKey(s.date) === today);
  const omzet = todays.filter((s) => s.paymentStatus === 'LUNAS').reduce((a, s) => a + s.total, 0);
  const unpaid = todays.filter((s) => s.paymentStatus === 'BELUM LUNAS').reduce((a, s) => a + s.total, 0);
  const critical = stocks.filter(isCritical).length;
  const csg = consignmentSummary(consignment, payouts);

  const top = useMemo(() => {
    const [from, to] = quickRange(range);
    const map = new Map<string, { name: string; qty: number; revenue: number; hpp: number }>();
    for (const s of sales) {
      if (!inRange(s.date, from, to)) continue;
      for (const it of s.items) {
        if (it.kind !== 'menu') continue;
        const cur = map.get(it.refId) ?? { name: it.name, qty: 0, revenue: 0, hpp: 0 };
        cur.qty += it.qty; cur.revenue += it.finalPrice * it.qty; cur.hpp += it.unitHpp * it.qty;
        map.set(it.refId, cur);
      }
    }
    return [...map.values()].sort((a, b) => b.qty - a.qty).slice(0, 5);
  }, [sales, range]);
  const maxQty = top[0]?.qty ?? 1;

  return (
    <>
      <PageHeader
        title={`Selamat datang, ${firstName(session.name)}`}
        subtitle={tanggal(new Date(), 'EEEE, d MMMM yyyy')}
        actions={<>
          <Button icon={<DownloadSimple size={18} />} onClick={() => { backupAll(); toast.success('Backup tersimpan.'); }}>Backup data</Button>
          <Link href="/kasir"><Button variant="primary" icon={<CashRegister size={18} />}>Buka kasir</Button></Link>
        </>}
      />

      <section className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel className="p-6">
          <p className="text-sm font-medium text-muted">Omzet hari ini</p>
          <p className="num mt-2 text-[2.5rem] font-bold leading-none tracking-[-0.02em]">{rupiah(omzet)}</p>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <span><span className="num font-semibold">{todays.length}</span> <span className="text-muted">pesanan hari ini</span></span>
            {unpaid > 0 && <span className="font-semibold text-warn-ink">{rupiah(unpaid)} belum lunas</span>}
          </div>
          {todays.length === 0 && <p className="mt-3 text-sm text-muted">Belum ada transaksi hari ini.</p>}
        </Panel>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <div className="flex flex-col justify-center border-l-0 px-1 lg:px-2">
            <p className="text-sm font-medium text-muted">Nilai aset stok</p>
            <p className="num mt-1 text-2xl font-bold">{rupiah(stockValue(stocks))}</p>
            {critical > 0 ? (
              <Link href="/reports/stock?critical=1" className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-warn-ink hover:underline">
                <Warning size={16} weight="fill" /> {critical} bahan menipis atau habis
              </Link>
            ) : <p className="mt-1 text-sm text-muted">Semua bahan aman</p>}
          </div>
          <div className="flex flex-col justify-center border-t border-line pt-4 px-1 lg:px-2 sm:border-t-0 sm:pt-0 lg:border-t lg:pt-4">
            <p className="text-sm font-medium text-muted">Saldo Hannan (belum disetor)</p>
            <p className="num mt-1 text-2xl font-bold">{rupiah(csg.saldo)}</p>
            <p className="mt-1 text-sm text-muted">Laba resto dari titipan: <span className="num font-semibold text-ink">{rupiah(csg.labaResto)}</span></p>
          </div>
        </div>
      </section>

      <section className="mt-10">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Menu terlaris</h2>
            <p className="text-sm text-muted">Diurutkan dari porsi terbanyak</p>
          </div>
          <Segmented label="Periode" size="sm" value={range} onChange={setRange}
            options={[{ value: 'today', label: 'Hari ini' }, { value: '7days', label: '7 hari' }, { value: 'month', label: 'Bulan ini' }]} />
        </div>
        {top.length === 0 ? (
          <Panel>
            <EmptyState title="Belum ada penjualan pada periode ini." body="Data muncul otomatis setelah ada transaksi di kasir."
              action={<Link href="/kasir"><Button icon={<ArrowRight size={16} />}>Buka kasir</Button></Link>} />
          </Panel>
        ) : (
          <ol className="flex flex-col gap-0.5">
            {top.map((t, i) => (
              <li key={t.name} tabIndex={0} className="group relative grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-3 rounded-[var(--radius-ctl)] px-2 py-2.5 hover:bg-surface-2 focus-visible:bg-surface-2">
                <span className="num text-sm font-bold text-muted">{i + 1}</span>
                <div className="min-w-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-semibold">{t.name}</span>
                    <span className="num text-sm text-muted whitespace-nowrap">{t.qty} porsi</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full">
                    <div className="h-2 rounded-r-[4px] bg-accent" style={{ width: `${Math.max(3, (t.qty / maxQty) * 100)}%` }} />
                  </div>
                </div>
                <span className="num w-28 text-right text-sm font-semibold">{rupiah(t.revenue)}</span>
                <span role="tooltip" className="pointer-events-none absolute right-2 top-full z-10 mt-1 hidden rounded-[var(--radius-ctl)] border border-line bg-surface px-3 py-2 text-xs shadow-float group-hover:block group-focus-visible:block">
                  <span className="block font-semibold">{t.name}</span>
                  <span className="num block">{t.qty} porsi · {rupiah(t.revenue)}</span>
                  <span className="num block text-muted">HPP {rupiah(t.hpp)} · laba {rupiah(t.revenue - t.hpp)}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
