'use client';
import { useMemo, useState } from 'react';
import { FileXls, Hamburger } from '@phosphor-icons/react';
import { useCategories, useMenus, useSales } from '@/lib/stores';
import { inRange, quickRange } from '@/lib/domain/period';
import { downloadXls } from '@/lib/domain/export';
import { periodeLabel, rupiah } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Field';
import { EmptyState, Panel, Stat } from '@/components/ui/misc';
import { DataTable } from '@/components/ui/DataTable';
import { FilterBar, FilterItem } from '@/components/ui/Filters';
import { RangeFilter } from '@/components/RangeFilter';
import { toast } from '@/components/ui/Toast';

const TITIPAN = '__titipan';

export default function MenuReportPage() {
  const sales = useSales((s) => s.items);
  const menus = useMenus((s) => s.items);
  const categories = useCategories((s) => s.items);
  const [[from, to], setRange] = useState<[string, string]>(quickRange('month'));
  const [cat, setCat] = useState('');

  const menuCat = useMemo(() => new Map(menus.map((m) => [m.id, m.categoryId])), [menus]);
  const catName = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const rows = useMemo(() => {
    const map = new Map<string, { id: string; name: string; category: string; catId: string; qty: number; revenue: number; hpp: number }>();
    for (const s of sales) {
      if (!inRange(s.date, from, to)) continue;
      for (const it of s.items) {
        const catId = it.kind === 'consignment' ? TITIPAN : menuCat.get(it.refId) ?? '';
        if (cat && catId !== cat) continue;
        const k = it.kind + it.refId;
        const r = map.get(k) ?? { id: k, name: it.name, catId, category: it.kind === 'consignment' ? 'Titipan Hannan' : catName.get(catId) ?? 'Lainnya', qty: 0, revenue: 0, hpp: 0 };
        r.qty += it.qty; r.revenue += it.finalPrice * it.qty; r.hpp += it.unitHpp * it.qty;
        map.set(k, r);
      }
    }
    return [...map.values()].sort((a, b) => b.qty - a.qty || b.revenue - a.revenue);
  }, [sales, from, to, cat, menuCat, catName]);

  const tot = rows.reduce((a, r) => ({ qty: a.qty + r.qty, revenue: a.revenue + r.revenue, hpp: a.hpp + r.hpp }), { qty: 0, revenue: 0, hpp: 0 });
  const [df, dt] = quickRange('month');

  function exportXls() {
    if (rows.length === 0) { toast.error('Tidak ada data menu untuk diekspor.'); return; }
    downloadXls({
      title: 'Laporan Menu · Resto Khisan', subtitle: `Periode: ${periodeLabel(from, to)}${cat ? ` · Kategori: ${cat === TITIPAN ? 'Titipan Hannan' : catName.get(cat)}` : ''}`,
      headers: ['No', 'Nama menu', 'Kategori', 'Jumlah keluar (porsi)', 'Total penjualan', 'Total HPP'],
      rows: rows.map((r, i) => [i + 1, r.name, r.category, r.qty, r.revenue, r.hpp]),
      footer: [['', 'Total', '', tot.qty, tot.revenue, tot.hpp]],
    }, `laporan-menu-khisan-${from || 'awal'}-sd-${to || 'sekarang'}.xls`);
  }

  return (
    <>
      <FilterBar active={from !== df || to !== dt || !!cat} onReset={() => { setRange(quickRange('month')); setCat(''); }}>
        <RangeFilter from={from} to={to} onChange={(f, t) => setRange([f, t])} />
        <FilterItem label="Kategori" htmlFor="m-cat"><Select id="m-cat" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">Semua kategori</option>
          {[...categories].sort((a, b) => a.order - b.order).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value={TITIPAN}>Titipan Hannan</option>
        </Select></FilterItem>
      </FilterBar>

      <section className="mb-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
        <Stat label="Menu paling laris" value={rows[0]?.name ?? 'Belum ada data'} hint={rows[0] ? `${rows[0].qty} porsi terjual` : undefined} />
        <Stat label="Total penjualan" value={rupiah(tot.revenue)} hint={`${tot.qty} porsi`} />
        <Stat label="Total HPP terpakai" value={rupiah(tot.hpp)} hint={`Laba kotor ${rupiah(tot.revenue - tot.hpp)}`} />
      </section>

      <Panel className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <p className="text-sm text-muted">Peringkat dari porsi terbanyak</p>
          <Button size="sm" icon={<FileXls size={16} />} onClick={exportXls} className="no-print">Ekspor Excel</Button>
        </div>
        <DataTable rows={rows} rowKey={(r) => r.id} caption="Peringkat penjualan menu"
          empty={<EmptyState icon={<Hamburger size={40} />} title="Belum ada menu terjual pada periode ini." body="Ubah tanggal atau pilih kategori Semua." />}
          footer={rows.length ? { label: 'Total', cells: { qty: `${tot.qty} porsi`, revenue: rupiah(tot.revenue), hpp: rupiah(tot.hpp) } } : undefined}
          columns={[
            { key: 'no', header: 'No', cell: (_, i) => <span className={i < 3 ? 'num inline-flex h-6 w-6 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent-ink' : 'num text-muted'}>{i + 1}</span> },
            { key: 'name', header: 'Nama menu', primary: true, cell: (r) => <span className="font-semibold">{r.name}</span> },
            { key: 'cat', header: 'Kategori', cell: (r) => <span className="text-muted">{r.category}</span> },
            { key: 'qty', header: 'Jumlah keluar', align: 'right', cell: (r) => `${r.qty} porsi` },
            { key: 'revenue', header: 'Total penjualan', align: 'right', cell: (r) => <span className="font-semibold">{rupiah(r.revenue)}</span> },
            { key: 'hpp', header: 'Total HPP', align: 'right', cell: (r) => <span className="text-muted">{rupiah(r.hpp)}</span> },
          ]} />
      </Panel>
    </>
  );
}
