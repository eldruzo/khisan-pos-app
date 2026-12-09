'use client';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { CaretDown, CaretUp, CheckCircle, FileXls, MinusCircle, PencilSimple, Plus, Trash, WarningCircle, Equals } from '@phosphor-icons/react';
import { useAccounting, useSales } from '@/lib/stores';
import type { AccountingEntry } from '@/lib/types';
import { BIAYA_KELUAR, KAS_MASUK, accountingSummary, inPeriod } from '@/lib/domain/accounting';
import { BULAN, dayKey, rupiah, tanggal } from '@/lib/format';
import { newId } from '@/lib/id';
import { actorName, logActivity } from '@/lib/repo/logs';
import { downloadXls } from '@/lib/domain/export';
import { Button, IconButton } from '@/components/ui/Button';
import { Field, Input, MoneyInput, Segmented, Select, Textarea } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Overlay';
import { Badge, ConfirmDialog, EmptyState, PageHeader, Panel, Stat } from '@/components/ui/misc';
import { FilterBar, FilterItem, SearchInput } from '@/components/ui/Filters';
import { toast } from '@/components/ui/Toast';
import { cn } from '@/components/ui/cn';

type Month = number | 'ALL';
type Year = number | 'ALL';

export default function AccountingPage() {
  const entries = useAccounting((s) => s.items);
  const sales = useSales((s) => s.items);
  const now = new Date();
  const [month, setMonth] = useState<Month>(now.getMonth() + 1);
  const [year, setYear] = useState<Year>(now.getFullYear());
  const [type, setType] = useState<'ALL' | 'MASUK' | 'KELUAR'>('ALL');
  const [category, setCategory] = useState('ALL');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<AccountingEntry | 'MASUK' | 'KELUAR' | null>(null);
  const [deleting, setDeleting] = useState<AccountingEntry | null>(null);

  const years = useMemo(() => {
    const ys = new Set<number>([now.getFullYear()]);
    entries.forEach((e) => ys.add(new Date(e.date).getFullYear()));
    sales.forEach((s) => ys.add(new Date(s.date).getFullYear()));
    return [...ys].sort((a, b) => b - a);
  }, [entries, sales]); // eslint-disable-line react-hooks/exhaustive-deps

  const periodLabel = month === 'ALL' && year === 'ALL' ? 'Semua periode' : `${month === 'ALL' ? 'Semua bulan' : BULAN[month - 1]} ${year === 'ALL' ? '' : year}`.trim();
  const paidSales = sales.filter((s) => s.paymentStatus === 'LUNAS' && inPeriod(s.date, month, year));
  const periodEntries = entries.filter((e) => inPeriod(e.date, month, year));
  const summary = accountingSummary(paidSales, periodEntries);

  const qq = q.trim().toLowerCase();
  const filtered = periodEntries.filter((e) => (type === 'ALL' || e.type === type) && (category === 'ALL' || e.category === category)
    && (!qq || e.category.toLowerCase().includes(qq) || (e.note ?? '').toLowerCase().includes(qq)));

  const groups = useMemo(() => {
    const map = new Map<string, { key: string; label: string; masuk: number; keluar: number; items: AccountingEntry[] }>();
    for (const e of filtered) {
      const key = `${e.type}__${e.category}`;
      const g = map.get(key) ?? { key, label: e.category, masuk: 0, keluar: 0, items: [] };
      if (e.type === 'MASUK') g.masuk += e.amount; else g.keluar += e.amount;
      g.items.push(e);
      map.set(key, g);
    }
    return [...map.values()].sort((a, b) => (b.masuk - a.masuk) || (b.keluar - a.keluar));
  }, [filtered]);

  const showAuto = category === 'ALL' && !qq;
  const autoRows = showAuto ? [
    ...(type !== 'KELUAR' ? [{ label: `Omzet penjualan kasir (${periodLabel})`, masuk: summary.omzet, keluar: 0 }] : []),
    ...(type !== 'MASUK' ? [{ label: `Estimasi modal bahan baku / HPP (${periodLabel})`, masuk: 0, keluar: summary.hpp }] : []),
  ] : [];
  const totalMasuk = autoRows.reduce((s, r) => s + r.masuk, 0) + groups.reduce((s, g) => s + g.masuk, 0);
  const totalKeluar = autoRows.reduce((s, r) => s + r.keluar, 0) + groups.reduce((s, g) => s + g.keluar, 0);
  const hasil = totalMasuk - totalKeluar;

  function exportXls() {
    const rows = [...autoRows.map((r) => ({ ...r })), ...groups.map((g) => ({ label: g.label, masuk: g.masuk, keluar: g.keluar }))];
    if (rows.length === 0) { toast.error('Tidak ada data akuntansi untuk diekspor.'); return; }
    downloadXls({
      title: 'Rekap Akuntansi & Biaya Operasional · Resto Khisan',
      subtitle: `Periode: ${periodLabel}`,
      headers: ['No', 'Pos / Keterangan', 'Masuk (+ Rp)', 'Keluar (- Rp)'],
      rows: rows.map((r, i) => [i + 1, r.label, r.masuk || '', r.keluar || '']),
      footer: [['', 'Jumlah total', totalMasuk, totalKeluar], ['', 'Total hasil akuntansi', hasil, '']],
    }, `akuntansi-khisan-${month === 'ALL' ? 'semua' : BULAN[month - 1]!.toLowerCase()}-${year === 'ALL' ? 'semua' : year}.xls`);
  }

  const health = summary.health === 'SEHAT'
    ? <Badge tone="in" icon={<CheckCircle size={14} weight="fill" />}>Sehat (untung)</Badge>
    : summary.health === 'IMPAS' ? <Badge tone="warn" icon={<Equals size={14} weight="bold" />}>Impas</Badge>
      : <Badge tone="out" icon={<WarningCircle size={14} weight="fill" />}>Defisit</Badge>;

  const toggle = (k: string) => setOpen((s) => { const n = new Set(s); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const catOptions = type === 'MASUK' ? KAS_MASUK : type === 'KELUAR' ? BIAYA_KELUAR : [...KAS_MASUK, ...BIAYA_KELUAR];

  return (
    <>
      <PageHeader title="Akuntansi & Kas" subtitle="Catat biaya operasional dan pantau hasil bulanan."
        actions={<>
          <Button icon={<FileXls size={18} />} onClick={exportXls}>Ekspor Excel</Button>
          <Button icon={<Plus size={18} />} onClick={() => setEditing('MASUK')}>Tambah kas masuk</Button>
          <Button variant="primary" icon={<MinusCircle size={18} />} onClick={() => setEditing('KELUAR')}>Catat biaya keluar</Button>
        </>} />

      <FilterBar active={month !== now.getMonth() + 1 || year !== now.getFullYear() || type !== 'ALL' || category !== 'ALL' || !!q}
        onReset={() => { setMonth(now.getMonth() + 1); setYear(now.getFullYear()); setType('ALL'); setCategory('ALL'); setQ(''); }}>
        <FilterItem label="Bulan" htmlFor="a-m"><Select id="a-m" value={String(month)} onChange={(e) => setMonth(e.target.value === 'ALL' ? 'ALL' : +e.target.value)}>
          <option value="ALL">Semua bulan</option>{BULAN.map((b, i) => <option key={b} value={i + 1}>{b}</option>)}</Select></FilterItem>
        <FilterItem label="Tahun" htmlFor="a-y"><Select id="a-y" value={String(year)} onChange={(e) => setYear(e.target.value === 'ALL' ? 'ALL' : +e.target.value)}>
          <option value="ALL">Semua tahun</option>{years.map((y) => <option key={y} value={y}>{y}</option>)}</Select></FilterItem>
        <FilterItem label="Jenis" htmlFor="a-t"><Select id="a-t" value={type} onChange={(e) => { setType(e.target.value as typeof type); setCategory('ALL'); }}>
          <option value="ALL">Masuk dan keluar</option><option value="MASUK">Kas masuk</option><option value="KELUAR">Biaya keluar</option></Select></FilterItem>
        <FilterItem label="Kategori" htmlFor="a-c"><Select id="a-c" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="ALL">Semua kategori</option>{catOptions.map((c) => <option key={c}>{c}</option>)}</Select></FilterItem>
        <FilterItem label="Cari" htmlFor="a-q" className="flex-1 min-w-[12rem]"><SearchInput id="a-q" value={q} onChange={setQ} placeholder="Cari keterangan atau kategori" /></FilterItem>
      </FilterBar>

      <section className="mb-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label={`Omzet kotor (${periodLabel})`} value={rupiah(summary.omzet)} hint={`Est. HPP bahan: ${rupiah(summary.hpp)}`} />
        <Stat label="Kas masuk lainnya" value={rupiah(summary.kasMasuk)} hint="Modal dan pemasukan non-kasir" />
        <Stat label="Biaya keluar" value={rupiah(summary.biayaKeluar)} tone="out" hint="Total pengeluaran operasional" />
        <div>
          <p className="text-[0.8125rem] font-medium text-muted">Hasil periode ini</p>
          <p className={cn('num mt-1 text-xl font-bold', summary.hasil < 0 ? 'text-out' : summary.hasil > 0 ? 'text-in' : '')}>{rupiah(summary.hasil)}</p>
          <div className="mt-1">{health}</div>
        </div>
      </section>

      <Panel className="overflow-hidden">
        <div className="border-b border-line px-4 py-3">
          <h2 className="font-bold">Rekap akuntansi ({periodLabel})</h2>
          <p className="text-sm text-muted">Pos pemasukan dan biaya, dengan total hasil di bagian bawah.</p>
        </div>
        {autoRows.length === 0 && groups.length === 0 ? (
          <EmptyState title="Belum ada catatan pada periode ini." body="Catat biaya keluar seperti listrik, gaji atau sewa." action={<Button variant="primary" onClick={() => setEditing('KELUAR')}>Catat biaya keluar</Button>} />
        ) : (
          <div className="relative overflow-x-auto scroll-thin">
            <table className="w-full min-w-[40rem] text-sm">
              <thead className="bg-surface-2"><tr className="text-xs text-muted">
                <th className="px-4 py-2.5 text-left font-semibold w-12">No</th>
                <th className="px-4 py-2.5 text-left font-semibold">Pos / keterangan</th>
                <th className="px-4 py-2.5 text-right font-semibold">Masuk (+Rp)</th>
                <th className="px-4 py-2.5 text-right font-semibold">Keluar (-Rp)</th>
                <th className="px-4 py-2.5 text-right font-semibold w-32"><span className="sr-only">Rincian</span></th>
              </tr></thead>
              <tbody>
                {autoRows.map((r, i) => (
                  <tr key={r.label} className="border-t border-line">
                    <td className="num px-4 py-3 text-muted">{i + 1}</td>
                    <td className="px-4 py-3 font-medium">{r.label} <Badge className="ml-1">Otomatis</Badge></td>
                    <td className="num px-4 py-3 text-right font-semibold text-in">{r.masuk ? rupiah(r.masuk) : '-'}</td>
                    <td className="num px-4 py-3 text-right font-semibold text-out">{r.keluar ? rupiah(r.keluar) : '-'}</td>
                    <td />
                  </tr>
                ))}
                {groups.map((g, gi) => (
                  <Fragment key={g.key}>
                    <tr className="border-t border-line">
                      <td className="num px-4 py-3 text-muted">{autoRows.length + gi + 1}</td>
                      <td className="px-4 py-3 font-medium">{g.label}</td>
                      <td className="num px-4 py-3 text-right font-semibold text-in">{g.masuk ? rupiah(g.masuk) : '-'}</td>
                      <td className="num px-4 py-3 text-right font-semibold text-out">{g.keluar ? rupiah(g.keluar) : '-'}</td>
                      <td className="px-4 py-3 text-right">
                        <button type="button" onClick={() => toggle(g.key)} aria-expanded={open.has(g.key)} className="inline-flex items-center gap-1 text-[0.8125rem] font-semibold text-accent hover:underline cursor-pointer no-print">
                          {open.has(g.key) ? <><CaretUp size={14} />Tutup</> : <><CaretDown size={14} />Rincian ({g.items.length})</>}
                        </button>
                      </td>
                    </tr>
                    {open.has(g.key) && g.items.map((e) => (
                      <tr key={e.id} className="bg-surface-2/50 text-[0.8125rem]">
                        <td />
                        <td className="px-4 py-2"><span className="num text-muted">{tanggal(e.date)}</span> · {e.note || 'Tanpa keterangan'}<span className="block text-xs text-muted">oleh {e.byUser}</span></td>
                        <td className="num px-4 py-2 text-right">{e.type === 'MASUK' ? rupiah(e.amount) : ''}</td>
                        <td className="num px-4 py-2 text-right">{e.type === 'KELUAR' ? rupiah(e.amount) : ''}</td>
                        <td className="px-4 py-2 text-right whitespace-nowrap no-print">
                          <IconButton label="Edit catatan" className="!h-8 !w-8" onClick={() => setEditing(e)}><PencilSimple size={16} /></IconButton>
                          <IconButton label="Hapus catatan" className="!h-8 !w-8 hover:text-out" onClick={() => setDeleting(e)}><Trash size={16} /></IconButton>
                        </td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-line-strong bg-surface-2/60 font-bold">
                  <td /><td className="px-4 py-3">Jumlah total</td>
                  <td className="num px-4 py-3 text-right text-in">{rupiah(totalMasuk)}</td>
                  <td className="num px-4 py-3 text-right text-out">{rupiah(totalKeluar)}</td><td />
                </tr>
                <tr className="bg-surface-2 font-bold">
                  <td /><td className="px-4 py-3">Total hasil ({periodLabel})</td>
                  <td colSpan={2} className={cn('num px-4 py-3 text-right text-lg', hasil < 0 ? 'text-out' : 'text-in')}>{rupiah(hasil)}</td>
                  <td className="px-4 py-3 text-right">{hasil >= 0 ? <Badge tone="in">Untung</Badge> : <Badge tone="out">Minus</Badge>}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Panel>
      <p className="mt-3 text-xs text-muted">Omzet dihitung dari transaksi berstatus Lunas. HPP diambil dari modal bahan saat transaksi terjadi.</p>

      <EntryForm editing={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} title={`Hapus catatan ${deleting?.category ?? ''}?`}
        message={deleting ? `${rupiah(deleting.amount)} pada ${tanggal(deleting.date)}. Tindakan ini tidak bisa dibatalkan.` : ''} confirmLabel="Hapus catatan"
        onConfirm={() => { if (deleting) { useAccounting.getState().remove(deleting.id); logActivity('SISTEM', 'Hapus catatan akuntansi', `${deleting.category} ${rupiah(deleting.amount)}`); toast.success('Catatan dihapus.'); } setDeleting(null); }} />
    </>
  );
}

function EntryForm({ editing, onClose }: { editing: AccountingEntry | 'MASUK' | 'KELUAR' | null; onClose: () => void }) {
  const [type, setType] = useState<'MASUK' | 'KELUAR'>('KELUAR');
  const [date, setDate] = useState(dayKey());
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState(0);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const isEdit = editing && typeof editing === 'object';
  useEffect(() => {
    if (!editing) return;
    setErrors({});
    if (typeof editing === 'string') { setType(editing); setDate(dayKey()); setCategory(''); setAmount(0); setNote(''); }
    else { setType(editing.type); setDate(editing.date); setCategory(editing.category); setAmount(editing.amount); setNote(editing.note ?? ''); }
  }, [editing]);
  const cats = type === 'MASUK' ? KAS_MASUK : BIAYA_KELUAR;
  function save() {
    const e: Record<string, string> = {};
    if (!date) e.date = 'Tanggal wajib diisi.';
    if (!category) e.category = 'Pilih kategori.';
    if (!(amount > 0)) e.amount = 'Nominal harus lebih dari 0.';
    setErrors(e);
    if (Object.keys(e).length) return;
    if (isEdit) useAccounting.getState().update(editing.id, { type, date, category, amount, note: note.trim() || undefined });
    else useAccounting.getState().add({ id: newId('acc'), type, date, category, amount, note: note.trim() || undefined, byUser: actorName(), createdAt: new Date().toISOString() });
    logActivity('SISTEM', isEdit ? 'Ubah catatan akuntansi' : type === 'MASUK' ? 'Tambah kas masuk' : 'Catat biaya keluar', `${category} ${rupiah(amount)}`);
    toast.success('Catatan tersimpan.');
    onClose();
  }
  const title = isEdit ? 'Edit catatan akuntansi' : type === 'MASUK' ? 'Tambah kas masuk' : 'Catat biaya keluar';
  return (
    <Sheet open={!!editing} onClose={onClose} title={title}
      footer={<><Button onClick={onClose}>Batal</Button><Button variant="primary" onClick={save}>Simpan catatan</Button></>}>
      <form className="flex flex-col gap-5" onSubmit={(ev) => { ev.preventDefault(); save(); }} noValidate>
        <Field label="Jenis transaksi"><Segmented label="Jenis transaksi" value={type} onChange={(v) => { setType(v); setCategory(''); }} className="w-full"
          options={[{ value: 'KELUAR', label: 'Biaya keluar' }, { value: 'MASUK', label: 'Kas masuk / modal' }]} /></Field>
        <Field label="Tanggal" htmlFor="e-date" required error={errors.date}><Input id="e-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Kategori" htmlFor="e-cat" required error={errors.category}>
          <Select id="e-cat" value={category} onChange={(e) => setCategory(e.target.value)} aria-invalid={!!errors.category}><option value="">Pilih kategori</option>{cats.map((c) => <option key={c}>{c}</option>)}</Select>
        </Field>
        <Field label="Nominal" htmlFor="e-amt" required error={errors.amount}><MoneyInput id="e-amt" value={amount} onChange={setAmount} placeholder="500.000" invalid={!!errors.amount} /></Field>
        <Field label="Keterangan" htmlFor="e-note"><Textarea id="e-note" placeholder="Contoh: bayar token listrik" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <button type="submit" className="sr-only">Simpan</button>
      </form>
    </Sheet>
  );
}

