'use client';
import { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowsDownUp, Package, PencilSimple, Plus, Trash } from '@phosphor-icons/react';
import { useStocks } from '@/lib/stores';
import type { StockItem, StockCategory, StockUnit } from '@/lib/types';
import { stockStatus, stockValue } from '@/lib/domain/stockStatus';
import { ALL_UNITS, UNIT_LABEL, convert, smallUnit } from '@/lib/domain/units';
import { num, rupiah } from '@/lib/format';
import { createStock, menusUsingStock } from '@/lib/repo/ops';
import { logActivity } from '@/lib/repo/logs';
import { Button, IconButton } from '@/components/ui/Button';
import { Field, Input, MoneyInput, Select } from '@/components/ui/Field';
import { Sheet, Dialog } from '@/components/ui/Overlay';
import { ConfirmDialog, EmptyState, ImagePicker, PageHeader, Panel, StockBadge, Thumb } from '@/components/ui/misc';
import { DataTable } from '@/components/ui/DataTable';
import { FilterBar, FilterItem, SearchInput } from '@/components/ui/Filters';
import { MutationForm } from '@/components/MutationForm';
import { toast } from '@/components/ui/Toast';

const CATS: StockCategory[] = ['Dapur', 'Bar', 'Packaging'];

const schema = z.object({
  name: z.string().trim().min(1, 'Nama bahan wajib diisi.'),
  category: z.enum(['Dapur', 'Bar', 'Packaging']),
  unit: z.enum(['kg', 'gram', 'liter', 'ml', 'pcs', 'butir', 'botol']),
  pricePerUnit: z.number().int().positive('Harga beli harus lebih dari 0.'),
  qty: z.number().min(0, 'Stok tidak boleh minus.'),
  minQty: z.number().min(0, 'Batas minimum tidak boleh minus.'),
  photo: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

export default function StockPage() {
  const stocks = useStocks((s) => s.items);
  const [cat, setCat] = useState<'all' | StockCategory>('all');
  const [q, setQ] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [editing, setEditing] = useState<StockItem | 'new' | null>(null);
  const [deleting, setDeleting] = useState<StockItem | null>(null);
  const [mutating, setMutating] = useState<string | undefined>(undefined);
  const [mutOpen, setMutOpen] = useState(false);

  const shown = stocks.filter((s) => (cat === 'all' || s.category === cat) && s.name.toLowerCase().includes(q.trim().toLowerCase()) && (!lowOnly || stockStatus(s) !== 'AMAN'));
  const blockers = deleting ? menusUsingStock(deleting.id) : [];

  return (
    <>
      <PageHeader title="Stok Bahan Baku" subtitle="Harga beli per satuan dipakai untuk menghitung HPP menu."
        actions={<>
          <Button icon={<ArrowsDownUp size={18} />} onClick={() => { setMutating(undefined); setMutOpen(true); }} disabled={stocks.length === 0}>Catat mutasi</Button>
          <Button variant="primary" icon={<Plus size={18} weight="bold" />} onClick={() => setEditing('new')}>Tambah bahan</Button>
        </>} />

      <div className="mb-5 flex flex-wrap gap-x-8 gap-y-2 text-sm">
        <span><span className="text-muted">Nilai stok </span><span className="num font-bold">{rupiah(stockValue(stocks))}</span></span>
        <span><span className="text-muted">Jumlah bahan </span><span className="num font-bold">{stocks.length}</span></span>
        <span><span className="text-muted">Menipis atau habis </span><span className="num font-bold text-warn-ink">{stocks.filter((s) => stockStatus(s) !== 'AMAN').length}</span></span>
      </div>

      <FilterBar active={cat !== 'all' || !!q || lowOnly} onReset={() => { setCat('all'); setQ(''); setLowOnly(false); }}>
        <FilterItem label="Kategori" htmlFor="f-cat">
          <Select id="f-cat" value={cat} onChange={(e) => setCat(e.target.value as typeof cat)}>
            <option value="all">Semua kategori</option>
            {CATS.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
        </FilterItem>
        <FilterItem label="Cari" htmlFor="f-q" className="flex-1 min-w-[12rem]"><SearchInput id="f-q" value={q} onChange={setQ} placeholder="Cari nama bahan" /></FilterItem>
        <label className="flex h-11 items-center gap-2 text-sm font-medium cursor-pointer">
          <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" /> Hanya yang menipis
        </label>
      </FilterBar>

      <Panel className="overflow-hidden">
        <DataTable
          rows={shown}
          rowKey={(s) => s.id}
          caption="Daftar bahan baku"
          empty={stocks.length === 0
            ? <EmptyState icon={<Package size={40} />} title="Belum ada bahan baku." body="Tambahkan bahan dapur, bar atau kemasan beserta harga belinya." action={<Button variant="primary" onClick={() => setEditing('new')}>Tambah bahan</Button>} />
            : <EmptyState title="Tidak ada bahan yang cocok." body="Ubah filter atau kata kunci." />}
          columns={[
            { key: 'name', header: 'Bahan', primary: true, cell: (s) => (
              <div className="flex items-center gap-3">
                <Thumb src={s.photo} alt={s.name} fallback={<Package size={18} />} className="h-10 w-10 shrink-0" />
                <div className="min-w-0"><p className="font-semibold">{s.name}</p><p className="text-xs text-muted">{s.category}</p></div>
              </div>) },
            { key: 'qty', header: 'Sisa stok', align: 'right', cell: (s) => <span className="font-semibold">{num(s.qty)} {s.unit}</span> },
            { key: 'status', header: 'Status', cell: (s) => <StockBadge status={stockStatus(s)} /> },
            { key: 'price', header: 'Harga beli', align: 'right', cell: (s) => (
              <span>{rupiah(s.pricePerUnit)}/{s.unit}{smallUnit(s.unit) !== s.unit && <span className="block text-xs text-muted">{num(s.pricePerUnit / convert(1, s.unit, smallUnit(s.unit)))}/{smallUnit(s.unit)}</span>}</span>) },
            { key: 'value', header: 'Nilai stok', align: 'right', cell: (s) => rupiah(s.qty * s.pricePerUnit) },
            { key: 'act', header: <span className="sr-only">Aksi</span>, align: 'right', mobileHidden: false, cell: (s) => (
              <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                <IconButton label={`Catat mutasi ${s.name}`} onClick={() => { setMutating(s.id); setMutOpen(true); }}><ArrowsDownUp size={18} /></IconButton>
                <IconButton label={`Edit ${s.name}`} onClick={() => setEditing(s)}><PencilSimple size={18} /></IconButton>
                <IconButton label={`Hapus ${s.name}`} className="hover:text-out" onClick={() => setDeleting(s)}><Trash size={18} /></IconButton>
              </div>) },
          ]}
        />
      </Panel>

      <StockForm editing={editing} onClose={() => setEditing(null)} onMutate={(id) => { setEditing(null); setMutating(id); setMutOpen(true); }} />
      <MutationForm open={mutOpen} onClose={() => setMutOpen(false)} stockId={mutating} />

      {deleting && blockers.length > 0 ? (
        <Dialog open onClose={() => setDeleting(null)} title={`${deleting.name} masih dipakai`} size="sm" footer={<Button onClick={() => setDeleting(null)}>Mengerti</Button>}>
          <p className="text-sm text-muted">Dipakai di {blockers.length} menu: {blockers.map((m) => m.name).join(', ')}. Hapus bahan ini dari resep menu tersebut terlebih dahulu.</p>
        </Dialog>
      ) : (
        <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} title={`Hapus ${deleting?.name ?? ''}?`}
          message="Data bahan akan dihapus. Riwayat mutasi tetap tersimpan. Tindakan ini tidak bisa dibatalkan." confirmLabel="Hapus bahan"
          onConfirm={() => { if (!deleting) return; useStocks.getState().remove(deleting.id); logActivity('STOK', 'Hapus bahan baku', deleting.name); toast.success(`${deleting.name} dihapus.`); setDeleting(null); }} />
      )}
    </>
  );
}

function StockForm({ editing, onClose, onMutate }: { editing: StockItem | 'new' | null; onClose: () => void; onMutate: (id: string) => void }) {
  const isEdit = editing && editing !== 'new';
  const { register, handleSubmit, control, reset, watch, setValue, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema), defaultValues: { name: '', category: 'Dapur', unit: 'kg', pricePerUnit: 0, qty: 0, minQty: 0 },
  });
  const [minTouched, setMinTouched] = useState(false);
  useEffect(() => {
    if (!editing) return;
    setMinTouched(editing !== 'new');
    reset(editing === 'new'
      ? { name: '', category: 'Dapur', unit: 'kg', pricePerUnit: 0, qty: 0, minQty: 0, photo: undefined }
      : { name: editing.name, category: editing.category, unit: editing.unit, pricePerUnit: editing.pricePerUnit, qty: editing.qty, minQty: editing.minQty, photo: editing.photo });
  }, [editing, reset]);
  const unit = watch('unit') as StockUnit;
  const qty = watch('qty');
  useEffect(() => { if (!isEdit && !minTouched) setValue('minQty', +(qty * 0.2).toFixed(2)); }, [qty, isEdit, minTouched, setValue]);

  const onSubmit = (v: FormValues) => {
    if (isEdit) {
      useStocks.getState().update(editing.id, { name: v.name, category: v.category, unit: v.unit, pricePerUnit: v.pricePerUnit, minQty: v.minQty, photo: v.photo, updatedAt: new Date().toISOString() });
      logActivity('STOK', 'Ubah bahan baku', `${v.name} (harga ${rupiah(v.pricePerUnit)}/${v.unit})`);
      toast.success(`Data ${v.name} tersimpan.`);
    } else {
      createStock(v);
      toast.success(`Bahan ${v.name} tersimpan.`);
    }
    onClose();
  };
  const numReg = (n: 'qty' | 'minQty') => register(n, { setValueAs: (x) => (x === '' || x == null ? 0 : parseFloat(String(x).replace(',', '.'))) });

  return (
    <Sheet open={!!editing} onClose={onClose} title={isEdit ? 'Edit bahan baku' : 'Tambah bahan baku'}
      footer={<><Button onClick={onClose}>Batal</Button><Button variant="primary" onClick={handleSubmit(onSubmit)}>Simpan bahan</Button></>}>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
        <Field label="Nama bahan" htmlFor="s-name" required error={errors.name?.message}>
          <Input id="s-name" placeholder="Contoh: Susu Segar UHT" aria-invalid={!!errors.name} {...register('name')} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Kategori" htmlFor="s-cat"><Select id="s-cat" {...register('category')}>{CATS.map((c) => <option key={c} value={c}>{c}</option>)}</Select></Field>
          <Field label="Satuan beli" htmlFor="s-unit"><Select id="s-unit" {...register('unit')}>{ALL_UNITS.map((u) => <option key={u} value={u}>{UNIT_LABEL[u]}</option>)}</Select></Field>
        </div>
        <Field label={`Harga beli per ${unit}`} htmlFor="s-price" required error={errors.pricePerUnit?.message}>
          <Controller control={control} name="pricePerUnit" render={({ field }) => <MoneyInput id="s-price" value={field.value} onChange={field.onChange} invalid={!!errors.pricePerUnit} placeholder="10.000" />} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={`Stok ${isEdit ? 'saat ini' : 'awal'} (${unit})`} htmlFor="s-qty" required={!isEdit} error={errors.qty?.message}
            hint={isEdit ? <button type="button" className="font-semibold text-accent hover:underline cursor-pointer" onClick={() => onMutate(editing.id)}>Catat mutasi untuk mengubah stok</button> : undefined}>
            <Input id="s-qty" inputMode="decimal" readOnly={!!isEdit} className={isEdit ? 'bg-surface-2' : ''} placeholder="20" {...numReg('qty')} />
          </Field>
          <Field label={`Batas minimum (${unit})`} htmlFor="s-min" error={errors.minQty?.message} hint="Di bawah angka ini dianggap menipis.">
            <Input id="s-min" inputMode="decimal" {...numReg('minQty')} onInput={() => setMinTouched(true)} />
          </Field>
        </div>
        <Field label="Foto (opsional)">
          <Controller control={control} name="photo" render={({ field }) => <ImagePicker value={field.value} onChange={field.onChange} fallback={<Package size={24} />} />} />
        </Field>
        <button type="submit" className="sr-only">Simpan</button>
      </form>
    </Sheet>
  );
}
