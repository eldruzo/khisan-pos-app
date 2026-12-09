'use client';
import { useMemo, useState } from 'react';
import { ArrowsLeftRight, FileXls, Receipt as ReceiptIcon } from '@phosphor-icons/react';
import { useSales, useUsers } from '@/lib/stores';
import type { Sale } from '@/lib/types';
import { inRange, quickRange } from '@/lib/domain/period';
import { saleHpp } from '@/lib/domain/accounting';
import { downloadXls } from '@/lib/domain/export';
import { jam, periodeLabel, rupiah, tanggal, tanggalJam } from '@/lib/format';
import { setPaymentStatus } from '@/lib/repo/ops';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { Badge, ConfirmDialog, EmptyState, Panel, PayBadge, Stat } from '@/components/ui/misc';
import { DataTable } from '@/components/ui/DataTable';
import { FilterBar, FilterItem, SearchInput } from '@/components/ui/Filters';
import { RangeFilter } from '@/components/RangeFilter';
import { ReceiptDialog } from '@/components/Receipt';
import { toast } from '@/components/ui/Toast';

export default function SalesReportPage() {
  const sales = useSales((s) => s.items);
  const users = useUsers((s) => s.items);
  const [[from, to], setRange] = useState<[string, string]>(quickRange('month'));
  const [cashier, setCashier] = useState('');
  const [status, setStatus] = useState<'' | 'LUNAS' | 'BELUM LUNAS'>('');
  const [q, setQ] = useState('');
  const [receipt, setReceipt] = useState<Sale | null>(null);
  const [toUnpaid, setToUnpaid] = useState<Sale | null>(null);

  const cashierNames = useMemo(() => [...new Set([...users.map((u) => u.name), ...sales.map((s) => s.cashierName)])].sort(), [users, sales]);
  const qq = q.trim().toLowerCase();
  const rows = sales.filter((s) => inRange(s.date, from, to) && (!cashier || s.cashierName === cashier) && (!status || s.paymentStatus === status)
    && (!qq || s.id.toLowerCase().includes(qq) || s.tableName.toLowerCase().includes(qq) || s.customerName.toLowerCase().includes(qq) || s.items.some((i) => i.name.toLowerCase().includes(qq))));

  const omzet = rows.filter((s) => s.paymentStatus === 'LUNAS').reduce((a, s) => a + s.total, 0);
  const hpp = rows.reduce((a, s) => a + saleHpp(s), 0);
  const unpaid = rows.filter((s) => s.paymentStatus === 'BELUM LUNAS').reduce((a, s) => a + s.total, 0);
  const [defFrom, defTo] = quickRange('month');
  const active = from !== defFrom || to !== defTo || !!cashier || !!status || !!q;

  function toggleStatus(s: Sale) {
    if (s.paymentStatus === 'LUNAS') setToUnpaid(s);
    else { setPaymentStatus(s.id, 'LUNAS'); toast.success(`${s.id} ditandai lunas.`); }
  }

  function exportXls() {
    if (rows.length === 0) { toast.error('Tidak ada data untuk diekspor.'); return; }
    downloadXls({
      title: 'Laporan Penjualan · Resto Khisan', subtitle: `Periode: ${periodeLabel(from, to)}`,
      headers: ['No. Invoice', 'Tanggal', 'Jam', 'Customer', 'Kasir', 'Meja', 'Tipe', 'Menu', 'Metode', 'Status', 'Total HPP', 'Total'],
      rows: rows.map((s) => [s.id, tanggal(s.date), jam(s.date), s.customerName, s.cashierName, s.tableName, s.orderType === 'DINE_IN' ? 'Dine-in' : 'Take-away',
        s.items.map((i) => `${i.name} (${i.qty}x)`).join(', '), s.paymentMethodName, s.paymentStatus === 'LUNAS' ? 'Lunas' : 'Belum lunas', saleHpp(s), s.total]),
      footer: [['', '', '', '', '', '', '', '', '', 'Total', hpp, rows.reduce((a, s) => a + s.total, 0)]],
    }, `laporan-penjualan-khisan-${from || 'awal'}-sd-${to || 'sekarang'}.xls`);
  }

  return (
    <>
      <FilterBar active={active} onReset={() => { setRange(quickRange('month')); setCashier(''); setStatus(''); setQ(''); }}>
        <RangeFilter from={from} to={to} onChange={(f, t) => setRange([f, t])} />
        <FilterItem label="Kasir" htmlFor="s-cashier"><Select id="s-cashier" value={cashier} onChange={(e) => setCashier(e.target.value)}><option value="">Semua kasir</option>{cashierNames.map((n) => <option key={n}>{n}</option>)}</Select></FilterItem>
        <FilterItem label="Status" htmlFor="s-status"><Select id="s-status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}><option value="">Semua status</option><option value="LUNAS">Lunas</option><option value="BELUM LUNAS">Belum lunas</option></Select></FilterItem>
        <FilterItem label="Cari" htmlFor="s-q" className="flex-1 min-w-[14rem]"><SearchInput id="s-q" value={q} onChange={setQ} placeholder="Cari no. invoice, meja, nama menu" /></FilterItem>
      </FilterBar>

      <section className="mb-6 grid grid-cols-2 gap-6 lg:grid-cols-4">
        <Stat label="Transaksi" value={rows.length} />
        <Stat label="Omzet (lunas)" value={rupiah(omzet)} />
        <Stat label="Total HPP" value={rupiah(hpp)} />
        <Stat label="Belum lunas" value={rupiah(unpaid)} tone={unpaid > 0 ? 'warn' : undefined} />
      </section>

      <Panel className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <p className="text-sm text-muted">{rows.length} transaksi sesuai filter</p>
          <Button size="sm" icon={<FileXls size={16} />} onClick={exportXls} className="no-print">Ekspor Excel</Button>
        </div>
        <DataTable rows={rows} rowKey={(s) => s.id} onRowClick={setReceipt} caption="Rincian transaksi"
          empty={<EmptyState icon={<ReceiptIcon size={40} />} title="Tidak ada transaksi untuk filter ini." action={active ? <Button onClick={() => { setRange(quickRange('all')); setCashier(''); setStatus(''); setQ(''); }}>Reset filter</Button> : undefined} />}
          footer={rows.length ? { label: 'Total', cells: { hpp: rupiah(hpp), total: rupiah(rows.reduce((a, s) => a + s.total, 0)) } } : undefined}
          columns={[
            { key: 'id', header: 'Invoice', primary: true, cell: (s) => (
              <div><span className="num font-semibold whitespace-nowrap">{s.id}</span>{s.mode !== 'NORMAL' && <Badge tone="accent" className="ml-2">{s.mode === 'HPP' ? 'HPP' : 'Gratis'}</Badge>}<span className="block text-xs text-muted">{s.customerName}</span></div>) },
            { key: 'time', header: 'Waktu', cell: (s) => <span className="num whitespace-nowrap">{tanggal(s.date)}<span className="block text-xs text-muted">{jam(s.date)} WIB</span></span> },
            { key: 'cashier', header: 'Kasir', cell: (s) => s.cashierName },
            { key: 'table', header: 'Meja & tipe', cell: (s) => <span>{s.orderType === 'DINE_IN' ? s.tableName : 'Take-away'}<span className="block text-xs text-muted">{s.orderType === 'DINE_IN' ? 'Dine-in' : 'Bungkus'}</span></span> },
            { key: 'menu', header: 'Menu', mobileHidden: true, className: 'max-w-64', cell: (s) => <span className="block truncate max-w-64">{s.items.map((i) => `${i.name} ×${i.qty}`).join(', ')}<span className="block text-xs text-muted">{s.items.reduce((a, i) => a + i.qty, 0)} porsi</span></span> },
            { key: 'method', header: 'Metode', cell: (s) => s.paymentMethodName },
            { key: 'status', header: 'Status', cell: (s) => (
              <button type="button" onClick={(e) => { e.stopPropagation(); toggleStatus(s); }} title="Klik untuk mengubah status" className="inline-flex items-center gap-1 cursor-pointer rounded-full no-print-btn">
                <PayBadge status={s.paymentStatus} /><ArrowsLeftRight size={12} className="text-muted" />
              </button>) },
            { key: 'hpp', header: 'HPP', align: 'right', cell: (s) => <span className="text-muted">{rupiah(saleHpp(s))}</span> },
            { key: 'total', header: 'Total', align: 'right', cell: (s) => <span className="font-bold">{rupiah(s.total)}</span> },
          ]} />
      </Panel>

      <ReceiptDialog sale={receipt ? sales.find((s) => s.id === receipt.id) ?? receipt : null} onClose={() => setReceipt(null)} showHpp />
      <ConfirmDialog open={!!toUnpaid} onClose={() => setToUnpaid(null)} danger={false} confirmLabel="Tandai belum lunas" title={`Tandai ${toUnpaid?.id ?? ''} belum lunas?`}
        message={toUnpaid ? `Transaksi ${rupiah(toUnpaid.total)} pada ${tanggalJam(toUnpaid.date)} tidak akan dihitung sebagai omzet sampai dilunasi.` : ''}
        onConfirm={() => { if (toUnpaid) { setPaymentStatus(toUnpaid.id, 'BELUM LUNAS'); toast.success(`${toUnpaid.id} ditandai belum lunas.`); } setToUnpaid(null); }} />
    </>
  );
}
