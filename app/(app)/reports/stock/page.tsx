'use client';
import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowsDownUp, CaretDown, CaretUp, FileXls, Package, WarningCircle } from '@phosphor-icons/react';
import { useMutations, useStocks } from '@/lib/stores';
import type { StockMutation } from '@/lib/types';
import { inRange } from '@/lib/domain/period';
import { stockStatus } from '@/lib/domain/stockStatus';
import { downloadXls } from '@/lib/domain/export';
import { dayKey, jam, num, rupiah, tanggal } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { Badge, EmptyState, Panel, StockBadge } from '@/components/ui/misc';
import { DataTable } from '@/components/ui/DataTable';
import { FilterBar, FilterItem, SearchInput } from '@/components/ui/Filters';
import { RangeFilter } from '@/components/RangeFilter';
import { MutationForm } from '@/components/MutationForm';
import { toast } from '@/components/ui/Toast';

interface Group { key: string; day: string; last: string; stockId: string; stockName: string; category: string; type: 'MASUK' | 'KELUAR'; qty: number; unit: string; balanceAfter: number; items: StockMutation[] }

export default function Page() {
  return <Suspense fallback={null}><StockReport /></Suspense>;
}

function StockReport() {
  const params = useSearchParams();
  const mutations = useMutations((s) => s.items);
  const stocks = useStocks((s) => s.items);
  const [[from, to], setRange] = useState<[string, string]>(['', '']);
  const [type, setType] = useState<'ALL' | 'MASUK' | 'KELUAR'>('ALL');
  const [order, setOrder] = useState<'NEWEST' | 'OLDEST'>('NEWEST');
  const [qtySort, setQtySort] = useState<'NONE' | 'DESC' | 'ASC'>('NONE');
  const [critical, setCritical] = useState(params.get('critical') === '1');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [mutOpen, setMutOpen] = useState(false);

  const stockMap = useMemo(() => new Map(stocks.map((s) => [s.id, s])), [stocks]);
  const criticalStocks = stocks.filter((s) => stockStatus(s) !== 'AMAN');

  const groups = useMemo(() => {
    const qq = q.trim().toLowerCase();
    const map = new Map<string, Group>();
    for (const m of mutations) {
      if (!inRange(m.date, from, to)) continue;
      if (type !== 'ALL' && m.type !== type) continue;
      if (qq && !m.stockName.toLowerCase().includes(qq)) continue;
      const s = stockMap.get(m.stockId);
      if (critical && (!s || stockStatus(s) === 'AMAN')) continue;
      const day = dayKey(m.date);
      const key = `${day}__${m.stockId}__${m.type}`;
      const g = map.get(key) ?? { key, day, last: m.date, stockId: m.stockId, stockName: m.stockName, category: m.category, type: m.type, qty: 0, unit: m.unit, balanceAfter: m.balanceAfter, items: [] };
      g.qty += m.qty;
      g.items.push(m);
      if (m.date >= g.last) { g.last = m.date; g.balanceAfter = m.balanceAfter; }
      map.set(key, g);
    }
    const arr = [...map.values()];
    arr.forEach((g) => g.items.sort((a, b) => b.date.localeCompare(a.date)));
    if (qtySort !== 'NONE') arr.sort((a, b) => (qtySort === 'DESC' ? b.qty - a.qty : a.qty - b.qty));
    else arr.sort((a, b) => (order === 'NEWEST' ? b.last.localeCompare(a.last) : a.last.localeCompare(b.last)));
    return arr;
  }, [mutations, from, to, type, q, critical, order, qtySort, stockMap]);

  const active = !!from || !!to || type !== 'ALL' || order !== 'NEWEST' || qtySort !== 'NONE' || critical || !!q;
  const toggle = (k: string) => setOpen((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  function exportStock() {
    if (stocks.length === 0) { toast.error('Belum ada data bahan baku.'); return; }
    downloadXls({
      title: 'Sisa Bahan Baku · Resto Khisan', subtitle: `Per ${tanggal(new Date(), 'd MMMM yyyy')}`,
      headers: ['Nama bahan', 'Kategori', 'Sisa', 'Satuan', 'Harga beli', 'Nilai stok', 'Status'],
      rows: stocks.map((s) => [s.name, s.category, +s.qty.toFixed(3), s.unit, s.pricePerUnit, Math.round(s.qty * s.pricePerUnit), { HABIS: 'Habis', MENIPIS: 'Menipis', AMAN: 'Aman' }[stockStatus(s)]]),
      footer: [['Total nilai stok', '', '', '', '', Math.round(stocks.reduce((a, s) => a + s.qty * s.pricePerUnit, 0)), '']],
    }, `sisa-bahan-baku-khisan-${dayKey()}.xls`);
  }

  return (
    <>
      {criticalStocks.length > 0 && (
        <section className="mb-6 rounded-[var(--radius-panel)] border border-warn bg-warn-soft p-4" aria-label="Stok kritis">
          <p className="flex items-center gap-2 font-bold text-warn-ink"><WarningCircle size={20} weight="fill" />Stok kritis: {criticalStocks.length} bahan</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {criticalStocks.map((s) => (
              <li key={s.id} className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1 text-sm">
                <span className="font-semibold">{s.name}</span><span className="num text-muted">{num(s.qty)} {s.unit}</span><StockBadge status={stockStatus(s)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <FilterBar active={active} onReset={() => { setRange(['', '']); setType('ALL'); setOrder('NEWEST'); setQtySort('NONE'); setCritical(false); setQ(''); }}>
        <RangeFilter from={from} to={to} onChange={(f, t) => setRange([f, t])} quick={false} />
        <FilterItem label="Jenis mutasi" htmlFor="st-type"><Select id="st-type" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
          <option value="ALL">Masuk dan keluar</option><option value="MASUK">Masuk (restock)</option><option value="KELUAR">Keluar (pemakaian)</option></Select></FilterItem>
        <FilterItem label="Urutan waktu" htmlFor="st-order"><Select id="st-order" value={order} onChange={(e) => setOrder(e.target.value as typeof order)}>
          <option value="NEWEST">Terbaru dulu</option><option value="OLDEST">Terlama dulu</option></Select></FilterItem>
        <FilterItem label="Sortir jumlah" htmlFor="st-qty"><Select id="st-qty" value={qtySort} onChange={(e) => setQtySort(e.target.value as typeof qtySort)}>
          <option value="NONE">Normal (urut waktu)</option><option value="DESC">Terbanyak</option><option value="ASC">Tersedikit</option></Select></FilterItem>
        <FilterItem label="Cari bahan" htmlFor="st-q" className="flex-1 min-w-[12rem]"><SearchInput id="st-q" value={q} onChange={setQ} placeholder="Contoh: minyak, ayam, kopi" /></FilterItem>
        <label className="flex h-11 items-center gap-2 text-sm font-medium cursor-pointer">
          <input type="checkbox" checked={critical} onChange={(e) => setCritical(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" /> Hanya stok habis/menipis
        </label>
      </FilterBar>

      <Panel className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <h2 className="font-bold">Log mutasi bahan baku</h2>
            <p className="text-sm text-muted">Digabung per hari dan bahan. Buka rincian untuk melihat menu dan jamnya.</p>
          </div>
          <div className="flex gap-2 no-print">
            <Button size="sm" icon={<FileXls size={16} />} onClick={exportStock}>Ekspor sisa bahan</Button>
            <Button size="sm" variant="primary" icon={<ArrowsDownUp size={16} />} onClick={() => setMutOpen(true)} disabled={stocks.length === 0}>Catat mutasi</Button>
          </div>
        </div>
        <DataTable rows={groups} rowKey={(g) => g.key} caption="Log mutasi bahan baku"
          empty={<EmptyState icon={<Package size={40} />} title="Tidak ada catatan mutasi." body="Mutasi muncul dari penjualan kasir, restock dan penyesuaian stok." />}
          expanded={(g) => open.has(g.key) ? (
            <ul className="space-y-1 text-[0.8125rem]">
              {g.items.map((m) => (
                <li key={m.id} className="flex flex-wrap justify-between gap-2">
                  <span><span className="num text-muted">{jam(m.date)}</span> · {m.note}</span>
                  <span className="num">{m.type === 'MASUK' ? '+' : '-'}{num(m.qty)} {m.unit} · sisa {num(m.balanceAfter)}</span>
                </li>
              ))}
            </ul>
          ) : null}
          columns={[
            { key: 'time', header: 'Tanggal & jam terakhir', cell: (g) => <span className="num whitespace-nowrap">{tanggal(g.last)}<span className="block text-xs text-muted">{jam(g.last)} WIB</span></span> },
            { key: 'name', header: 'Bahan', primary: true, cell: (g) => <span className="font-semibold">{g.stockName}<span className="block text-xs font-normal text-muted">{g.category}</span></span> },
            { key: 'type', header: 'Tipe', cell: (g) => g.type === 'MASUK' ? <Badge tone="in">Masuk</Badge> : <Badge tone="out">Keluar</Badge> },
            { key: 'qty', header: 'Jumlah', align: 'right', cell: (g) => <span className="font-semibold">{g.type === 'MASUK' ? '+' : '-'}{num(g.qty)} {g.unit}</span> },
            { key: 'bal', header: 'Sisa akhir', align: 'right', cell: (g) => `${num(g.balanceAfter)} ${g.unit}` },
            { key: 'status', header: 'Status kini', cell: (g) => { const s = stockMap.get(g.stockId); return s ? <StockBadge status={stockStatus(s)} /> : <span className="text-xs text-muted">Dihapus</span>; } },
            { key: 'note', header: 'Keterangan', cell: (g) => (
              <div>
                <span className="block max-w-72 truncate text-[0.8125rem]">{g.items.length > 1 ? `Gabungan ${g.items.length} transaksi` : g.items[0]!.note}</span>
                {g.items.length > 0 && (
                  <button type="button" onClick={(e) => { e.stopPropagation(); toggle(g.key); }} aria-expanded={open.has(g.key)} className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline cursor-pointer no-print">
                    {open.has(g.key) ? <><CaretUp size={12} />Tutup</> : <><CaretDown size={12} />Rincian ({g.items.length})</>}
                  </button>
                )}
              </div>) },
          ]} />
      </Panel>
      <p className="mt-3 text-xs text-muted">Nilai stok saat ini: <span className="num font-semibold">{rupiah(stocks.reduce((a, s) => a + s.qty * s.pricePerUnit, 0))}</span></p>
      <MutationForm open={mutOpen} onClose={() => setMutOpen(false)} />
    </>
  );
}
