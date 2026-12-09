'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { BookOpen, PencilSimple, Plus, Trash, X } from '@phosphor-icons/react';
import { useCategories, useMenus, useStocks } from '@/lib/stores';
import type { IconName, MenuItem, RecipeLine, StockUnit } from '@/lib/types';
import { computeHpp, lineCost } from '@/lib/domain/hpp';
import { compatibleUnits, smallUnit } from '@/lib/domain/units';
import { newId } from '@/lib/id';
import { num, rupiah } from '@/lib/format';
import { logActivity } from '@/lib/repo/logs';
import { Button, IconButton } from '@/components/ui/Button';
import { Field, Input, MoneyInput, Select, Switch } from '@/components/ui/Field';
import { Sheet } from '@/components/ui/Overlay';
import { Badge, ConfirmDialog, EmptyState, ImagePicker, PageHeader, Panel, Thumb } from '@/components/ui/misc';
import { AppIcon, FOOD_ICONS, IconPicker } from '@/components/ui/icons';
import { Chip, SearchInput } from '@/components/ui/Filters';
import { toast } from '@/components/ui/Toast';
import { cn } from '@/components/ui/cn';

const schema = z.object({
  name: z.string().trim().min(1, 'Nama menu wajib diisi.'),
  categoryId: z.string().min(1, 'Pilih kategori.'),
  price: z.number().int().positive('Harga jual harus lebih dari 0.'),
  active: z.boolean(),
  photo: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

export default function MenuPage() {
  const menus = useMenus((s) => s.items);
  const stocks = useStocks((s) => s.items);
  const categories = useCategories((s) => s.items);
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<MenuItem | 'new' | null>(null);
  const [deleting, setDeleting] = useState<MenuItem | null>(null);
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const sortedCats = [...categories].sort((a, b) => a.order - b.order);

  const shown = menus.filter((m) => (cat === 'all' || m.categoryId === cat) && m.name.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <>
      <PageHeader title="Menu & Resep" subtitle="HPP dihitung otomatis dari takaran bahan baku."
        actions={<Button variant="primary" icon={<Plus size={18} weight="bold" />} onClick={() => setEditing('new')}>Tambah menu</Button>} />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar sm:mx-0 sm:px-0 lg:flex-1">
          <Chip active={cat === 'all'} onClick={() => setCat('all')}>Semua</Chip>
          {sortedCats.map((c) => <Chip key={c.id} active={cat === c.id} onClick={() => setCat(c.id)}><AppIcon name={c.icon} size={16} />{c.name}</Chip>)}
        </div>
        <SearchInput value={q} onChange={setQ} placeholder="Cari menu" className="lg:w-72" />
      </div>

      <Panel>
        {menus.length === 0 ? (
          <EmptyState icon={<BookOpen size={40} />} title="Belum ada menu." body={stocks.length === 0 ? 'Mulai dengan menambahkan bahan baku, lalu buat menu dan resepnya.' : 'Buat menu pertama beserta resepnya.'}
            action={<div className="flex gap-2">{stocks.length === 0 && <Link href="/stock"><Button>Tambah bahan baku</Button></Link>}<Button variant="primary" onClick={() => setEditing('new')}>Tambah menu</Button></div>} />
        ) : shown.length === 0 ? (
          <EmptyState title="Tidak ada menu yang cocok." body="Ubah kata kunci atau pilih kategori Semua." />
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((m) => {
              const hpp = computeHpp(m.recipe, stocks);
              const laba = m.price - hpp;
              const c = catMap.get(m.categoryId);
              return (
                <li key={m.id} className="flex flex-wrap items-center gap-4 px-4 py-3 sm:flex-nowrap">
                  <Thumb src={m.photo} alt={m.name} fallback={<AppIcon name={c?.icon ?? 'ForkKnife'} size={24} />} className="h-14 w-14 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{m.name}</p>
                      {!m.active && <Badge>Nonaktif</Badge>}
                      {m.recipe.length === 0 && <Badge tone="warn">Belum ada resep</Badge>}
                    </div>
                    <p className="text-sm text-muted">{c?.name ?? 'Tanpa kategori'} · {m.recipe.length} bahan</p>
                  </div>
                  <dl className="grid grid-cols-3 gap-4 text-sm sm:w-[22rem]">
                    <div><dt className="text-xs text-muted">Jual</dt><dd className="num font-semibold">{rupiah(m.price)}</dd></div>
                    <div><dt className="text-xs text-muted">HPP</dt><dd className="num">{rupiah(hpp)}</dd></div>
                    <div><dt className="text-xs text-muted">Laba</dt><dd className={cn('num font-semibold', laba < 0 ? 'text-out' : 'text-in')}>{rupiah(laba)} <span className="text-xs font-normal text-muted">{m.price > 0 ? `${Math.round((laba / m.price) * 100)}%` : ''}</span></dd></div>
                  </dl>
                  <div className="flex gap-1">
                    <IconButton label={`Edit ${m.name}`} onClick={() => setEditing(m)}><PencilSimple size={18} /></IconButton>
                    <IconButton label={`Hapus ${m.name}`} onClick={() => setDeleting(m)} className="hover:text-out"><Trash size={18} /></IconButton>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <MenuForm editing={editing} onClose={() => setEditing(null)} />

      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} title={`Hapus menu ${deleting?.name ?? ''}?`}
        message="Menu akan hilang dari kasir. Riwayat penjualan tetap tersimpan. Tindakan ini tidak bisa dibatalkan."
        confirmLabel="Hapus menu"
        onConfirm={() => {
          if (!deleting) return;
          useMenus.getState().remove(deleting.id);
          logActivity('MENU', 'Hapus menu', deleting.name);
          toast.success(`Menu ${deleting.name} dihapus.`);
          setDeleting(null);
        }} />
    </>
  );
}

function MenuForm({ editing, onClose }: { editing: MenuItem | 'new' | null; onClose: () => void }) {
  const stocks = useStocks((s) => s.items);
  const categories = useCategories((s) => s.items);
  const activeCats = [...categories].filter((c) => c.active).sort((a, b) => a.order - b.order);
  const [recipe, setRecipe] = useState<RecipeLine[]>([]);
  const [pick, setPick] = useState({ stockId: '', amount: '', unit: '' as StockUnit | '' });
  const [pickError, setPickError] = useState('');
  const [newCat, setNewCat] = useState<{ open: boolean; name: string; icon: IconName }>({ open: false, name: '', icon: 'ForkKnife' });

  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { name: '', categoryId: '', price: 0, active: true } });
  const { register, handleSubmit, control, reset, watch, setValue, formState: { errors } } = form;

  useEffect(() => {
    if (!editing) return;
    if (editing === 'new') {
      reset({ name: '', categoryId: activeCats[0]?.id ?? '', price: 0, active: true, photo: undefined });
      setRecipe([]);
    } else {
      reset({ name: editing.name, categoryId: editing.categoryId, price: editing.price, active: editing.active, photo: editing.photo });
      setRecipe(editing.recipe);
    }
    setPick({ stockId: '', amount: '', unit: '' });
    setPickError('');
    setNewCat({ open: false, name: '', icon: 'ForkKnife' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  const price = watch('price') || 0;
  const hpp = useMemo(() => computeHpp(recipe, stocks), [recipe, stocks]);
  const laba = price - hpp;
  const stockMap = new Map(stocks.map((s) => [s.id, s]));
  const pickStock = stockMap.get(pick.stockId);

  function addLine() {
    const amount = parseFloat(pick.amount.replace(',', '.'));
    if (!pickStock || !pick.unit || !(amount > 0)) { setPickError('Pilih bahan, isi takaran lebih dari 0, dan pilih satuan.'); return; }
    setPickError('');
    setRecipe((r) => {
      const i = r.findIndex((l) => l.stockId === pickStock.id);
      const line = { stockId: pickStock.id, amount, unit: pick.unit as StockUnit };
      return i === -1 ? [...r, line] : r.map((l, idx) => (idx === i ? line : l));
    });
    setPick({ stockId: '', amount: '', unit: '' });
  }

  function addCategory(): string | undefined {
    const name = newCat.name.trim();
    if (!name) return undefined;
    const existing = categories.find((c) => c.name.toLowerCase() === name.toLowerCase());
    const c = existing ?? { id: newId('cat'), name, icon: newCat.icon, active: true, order: categories.length };
    if (!existing) useCategories.getState().setAll([...categories, c]);
    setValue('categoryId', c.id, { shouldValidate: true });
    setNewCat({ open: false, name: '', icon: 'ForkKnife' });
    toast.success(existing ? `Kategori ${c.name} dipilih.` : `Kategori ${name} ditambahkan.`);
    return c.id;
  }

  const onSubmit = (values: FormValues) => {
    const pendingCat = newCat.open ? addCategory() : undefined;
    const v = pendingCat ? { ...values, categoryId: pendingCat } : values;
    const now = new Date().toISOString();
    if (editing && editing !== 'new') {
      useMenus.getState().update(editing.id, { ...v, recipe, updatedAt: now });
      logActivity('MENU', 'Ubah menu', `${v.name} (harga ${rupiah(v.price)}, HPP ${rupiah(hpp)})`);
    } else {
      useMenus.getState().add({ id: newId('mnu'), ...v, recipe, createdAt: now, updatedAt: now });
      logActivity('MENU', 'Tambah menu', `${v.name} (harga ${rupiah(v.price)}, HPP ${rupiah(hpp)})`);
    }
    toast.success(`Menu ${v.name} tersimpan.`);
    onClose();
  };

  return (
    <Sheet open={!!editing} onClose={onClose} width="lg" title={editing === 'new' ? 'Tambah menu' : 'Edit menu'} description="Isi resep supaya HPP dan stok bahan terhitung otomatis."
      footer={<><Button onClick={onClose}>Batal</Button><Button variant="primary" onClick={handleSubmit(onSubmit)}>Simpan menu</Button></>}>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
        <Field label="Nama menu" htmlFor="m-name" required error={errors.name?.message}>
          <Input id="m-name" placeholder="Contoh: Es Kopi Susu Gula Aren" aria-invalid={!!errors.name} {...register('name')} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Kategori" htmlFor="m-cat" required error={errors.categoryId?.message}
            hint={<button type="button" className="font-semibold text-accent hover:underline cursor-pointer" onClick={() => setNewCat((n) => ({ ...n, open: !n.open }))}>{newCat.open ? 'Batal buat kategori' : '+ Kategori baru'}</button>}>
            <Select id="m-cat" aria-invalid={!!errors.categoryId} {...register('categoryId')}>
              <option value="">Pilih kategori</option>
              {activeCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
          <Field label="Harga jual" htmlFor="m-price" required error={errors.price?.message}>
            <Controller control={control} name="price" render={({ field }) => <MoneyInput id="m-price" value={field.value} onChange={field.onChange} invalid={!!errors.price} placeholder="20.000" />} />
          </Field>
        </div>
        {newCat.open && (
          <div className="rounded-[var(--radius-panel)] border border-line bg-surface-2 p-4">
            <p className="mb-3 text-sm font-semibold">Kategori baru</p>
            <div className="flex flex-col gap-3">
              <Input aria-label="Nama kategori baru" placeholder="Contoh: Seafood" value={newCat.name} onChange={(e) => setNewCat((n) => ({ ...n, name: e.target.value }))} />
              <IconPicker value={newCat.icon} onChange={(icon) => setNewCat((n) => ({ ...n, icon }))} options={FOOD_ICONS} />
              <div><Button size="sm" variant="primary" onClick={() => addCategory()} disabled={!newCat.name.trim()}>Simpan kategori</Button></div>
            </div>
          </div>
        )}
        <Field label="Foto (opsional)">
          <Controller control={control} name="photo" render={({ field }) => <ImagePicker value={field.value} onChange={field.onChange} fallback={<BookOpen size={24} />} />} />
        </Field>
        <div className="flex items-center justify-between gap-3">
          <div><p className="text-sm font-semibold">Aktif di kasir</p><p className="text-[0.8125rem] text-muted">Menu nonaktif tidak muncul di kasir.</p></div>
          <Controller control={control} name="active" render={({ field }) => <Switch checked={field.value} onChange={field.onChange} label="Aktif di kasir" />} />
        </div>

        <section className="border-t border-line pt-5">
          <h3 className="font-bold">Resep</h3>
          <p className="text-sm text-muted">Pilih bahan baku dan takarannya untuk satu porsi.</p>
          {stocks.length === 0 ? (
            <p className="mt-3 text-sm">Belum ada bahan baku. <Link href="/stock" className="font-semibold text-accent hover:underline">Tambah bahan baku</Link> dulu.</p>
          ) : (
            <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_6rem_7rem_auto] sm:items-end">
              <Field label="Bahan baku" htmlFor="r-stock">
                <Select id="r-stock" value={pick.stockId} onChange={(e) => {
                  const s = stockMap.get(e.target.value);
                  setPick({ stockId: e.target.value, amount: pick.amount, unit: s ? smallUnit(s.unit) : '' });
                }}>
                  <option value="">Pilih bahan</option>
                  {stocks.map((s) => <option key={s.id} value={s.id}>{s.name} · {rupiah(s.pricePerUnit)}/{s.unit}</option>)}
                </Select>
              </Field>
              <Field label="Takaran" htmlFor="r-amount">
                <Input id="r-amount" inputMode="decimal" placeholder="15" value={pick.amount} onChange={(e) => setPick((p) => ({ ...p, amount: e.target.value }))}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLine(); } }} />
              </Field>
              <Field label="Satuan" htmlFor="r-unit">
                <Select id="r-unit" value={pick.unit} disabled={!pickStock} onChange={(e) => setPick((p) => ({ ...p, unit: e.target.value as StockUnit }))}>
                  {!pickStock && <option value="">-</option>}
                  {pickStock && compatibleUnits(pickStock.unit).map((u) => <option key={u} value={u}>{u}</option>)}
                </Select>
              </Field>
              <Button onClick={addLine} icon={<Plus size={16} />}>Tambahkan</Button>
            </div>
          )}
          {pickError && <p className="mt-2 text-[0.8125rem] text-out" role="alert">{pickError}</p>}

          {recipe.length === 0 ? (
            <p className="mt-4 rounded-[var(--radius-ctl)] bg-surface-2 px-4 py-3 text-sm text-muted">Belum ada bahan. Contoh: 150 ml susu, 18 gram kopi.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line rounded-[var(--radius-panel)] border border-line">
              {recipe.map((l) => {
                const s = stockMap.get(l.stockId);
                return (
                  <li key={l.stockId} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                    <span className="min-w-0 flex-1 truncate font-medium">{s?.name ?? <span className="text-out">Bahan sudah dihapus</span>}</span>
                    <div className="w-20 shrink-0">
                      <Input aria-label={`Takaran ${s?.name ?? ''}`} inputMode="decimal" className="!h-9 num" value={String(l.amount)}
                        onChange={(e) => { const v = parseFloat(e.target.value.replace(',', '.')); setRecipe((r) => r.map((x) => (x.stockId === l.stockId ? { ...x, amount: Number.isFinite(v) ? v : 0 } : x))); }} />
                    </div>
                    <span className="w-10 shrink-0 text-muted">{l.unit}</span>
                    <span className="num w-20 shrink-0 text-right">{rupiah(lineCost(l, s))}</span>
                    <IconButton label={`Hapus ${s?.name ?? 'bahan'} dari resep`} className="!h-8 !w-8 hover:text-out" onClick={() => setRecipe((r) => r.filter((x) => x.stockId !== l.stockId))}><X size={16} /></IconButton>
                  </li>
                );
              })}
            </ul>
          )}

          <dl className="mt-4 grid grid-cols-2 gap-4 rounded-[var(--radius-panel)] bg-surface-2 p-4">
            <div><dt className="text-[0.8125rem] text-muted">Total modal bahan (HPP)</dt><dd className="num text-xl font-bold">{rupiah(hpp)}</dd></div>
            <div><dt className="text-[0.8125rem] text-muted">Estimasi laba per porsi</dt>
              <dd className={cn('num text-xl font-bold', laba < 0 ? 'text-out' : 'text-in')}>{rupiah(laba)} <span className="text-sm font-semibold">{price > 0 ? `(${num((laba / price) * 100, 0)}%)` : ''}</span></dd></div>
          </dl>
        </section>
        <button type="submit" className="sr-only">Simpan</button>
      </form>
    </Sheet>
  );
}
