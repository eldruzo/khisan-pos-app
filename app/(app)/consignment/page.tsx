'use client';
import { useEffect, useState } from 'react';
import { HandCoins, PencilSimple, Plus, PlusCircle, Storefront, Trash } from '@phosphor-icons/react';
import { useConsignment, usePayouts } from '@/lib/stores';
import type { ConsignmentItem } from '@/lib/types';
import { consignmentSummary, feePerUnit, remaining, sellPrice } from '@/lib/domain/consignment';
import { newId } from '@/lib/id';
import { dayKey, rupiah, tanggal } from '@/lib/format';
import { addPayout } from '@/lib/repo/ops';
import { Button, IconButton } from '@/components/ui/Button';
import { Field, Input, MoneyInput, Textarea } from '@/components/ui/Field';
import { Dialog, Sheet } from '@/components/ui/Overlay';
import { ConfirmDialog, EmptyState, ImagePicker, PageHeader, Panel, Stat, Thumb } from '@/components/ui/misc';
import { DataTable } from '@/components/ui/DataTable';
import { toast } from '@/components/ui/Toast';
import { logActivity } from '@/lib/repo/logs';

export default function ConsignmentPage() {
  const items = useConsignment((s) => s.items);
  const payouts = usePayouts((s) => s.items);
  const sum = consignmentSummary(items, payouts);
  const [editing, setEditing] = useState<ConsignmentItem | 'new' | null>(null);
  const [restock, setRestock] = useState<ConsignmentItem | null>(null);
  const [deleting, setDeleting] = useState<ConsignmentItem | null>(null);
  const [payOpen, setPayOpen] = useState(false);

  return (
    <>
      <PageHeader title="Saldo Hannan" subtitle="Barang titipan Hannan yang dijual di kasir. Resto mengambil margin, Hannan menerima harga dasarnya."
        actions={<>
          <Button icon={<HandCoins size={18} />} onClick={() => setPayOpen(true)} disabled={sum.saldo <= 0}>Serahkan setoran</Button>
          <Button variant="primary" icon={<Plus size={18} weight="bold" />} onClick={() => setEditing('new')}>Tambah barang</Button>
        </>} />

      <section className="mb-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="rounded-[var(--radius-panel)] bg-accent p-5 text-on-accent">
          <p className="text-sm font-medium text-on-accent/80">Saldo Hannan (belum disetor)</p>
          <p className="num mt-1 text-[2rem] font-bold leading-tight">{rupiah(sum.saldo)}</p>
          <p className="mt-1 text-sm text-on-accent/80">Hak Hannan {rupiah(sum.hakHannan)} dikurangi setoran {rupiah(sum.paidOut)}</p>
        </div>
        <Stat label="Total penjualan titipan" value={rupiah(sum.totalSales)} />
        <Stat label="Sudah disetor" value={rupiah(sum.paidOut)} />
        <Stat label="Laba resto" value={rupiah(sum.labaResto)} tone="in" />
      </section>

      <Panel className="overflow-hidden">
        <DataTable rows={items} rowKey={(i) => i.id} caption="Barang titipan"
          empty={<EmptyState icon={<Storefront size={40} />} title="Belum ada barang titipan." body="Tambahkan produk Hannan supaya bisa dijual dari tab Titipan Hannan di kasir." action={<Button variant="primary" onClick={() => setEditing('new')}>Tambah barang</Button>} />}
          columns={[
            { key: 'name', header: 'Nama barang', primary: true, cell: (i) => <div className="flex items-center gap-3"><Thumb src={i.photo} alt={i.name} fallback={<Storefront size={18} />} className="h-10 w-10 shrink-0" /><span className="font-semibold">{i.name}</span></div> },
            { key: 'owner', header: 'Harga Hannan', align: 'right', cell: (i) => rupiah(i.ownerPrice) },
            { key: 'margin', header: 'Margin', align: 'right', cell: (i) => `${i.marginPercent}%` },
            { key: 'sell', header: 'Harga jual', align: 'right', cell: (i) => <span className="font-semibold">{rupiah(sellPrice(i.ownerPrice, i.marginPercent))}</span> },
            { key: 'fee', header: 'Fee resto/unit', align: 'right', cell: (i) => <span className="text-in">{rupiah(feePerUnit(i))}</span> },
            { key: 'sold', header: 'Terjual', align: 'right', cell: (i) => i.sold },
            { key: 'left', header: 'Sisa', align: 'right', cell: (i) => <span className={remaining(i) === 0 ? 'text-out font-semibold' : ''}>{remaining(i)}</span> },
            { key: 'act', header: <span className="sr-only">Aksi</span>, align: 'right', cell: (i) => (
              <div className="flex justify-end gap-1">
                <IconButton label={`Tambah stok ${i.name}`} onClick={() => setRestock(i)}><PlusCircle size={18} /></IconButton>
                <IconButton label={`Edit ${i.name}`} onClick={() => setEditing(i)}><PencilSimple size={18} /></IconButton>
                <IconButton label={`Hapus ${i.name}`} className="hover:text-out" disabled={i.sold > 0} title={i.sold > 0 ? 'Sudah pernah terjual, tidak bisa dihapus' : undefined} onClick={() => setDeleting(i)}><Trash size={18} /></IconButton>
              </div>) },
          ]} />
      </Panel>

      <section className="mt-10">
        <h2 className="text-lg font-bold">Riwayat setoran</h2>
        {payouts.length === 0 ? <p className="mt-2 text-sm text-muted">Belum ada setoran ke Hannan.</p> : (
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {payouts.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <span><span className="font-semibold">{tanggal(p.date)}</span>{p.note && <span className="text-muted"> · {p.note}</span>}<span className="block text-xs text-muted">Dicatat oleh {p.byUser}</span></span>
                <span className="num font-bold">{rupiah(p.amount)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ItemForm editing={editing} onClose={() => setEditing(null)} />
      <RestockDialog item={restock} onClose={() => setRestock(null)} />
      <PayoutForm open={payOpen} onClose={() => setPayOpen(false)} saldo={sum.saldo} />
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} title={`Hapus ${deleting?.name ?? ''}?`} message="Tindakan ini tidak bisa dibatalkan." confirmLabel="Hapus barang"
        onConfirm={() => { if (deleting) { useConsignment.getState().remove(deleting.id); logActivity('STOK', 'Hapus barang titipan', deleting.name); toast.success(`${deleting.name} dihapus.`); } setDeleting(null); }} />
    </>
  );
}

function ItemForm({ editing, onClose }: { editing: ConsignmentItem | 'new' | null; onClose: () => void }) {
  const [name, setName] = useState('');
  const [owner, setOwner] = useState(0);
  const [margin, setMargin] = useState('20');
  const [stock, setStock] = useState('');
  const [photo, setPhoto] = useState<string | undefined>();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const isEdit = editing && editing !== 'new';
  useEffect(() => {
    if (!editing) return;
    setErrors({});
    if (editing === 'new') { setName(''); setOwner(0); setMargin('20'); setStock(''); setPhoto(undefined); }
    else { setName(editing.name); setOwner(editing.ownerPrice); setMargin(String(editing.marginPercent)); setStock(String(editing.stockQty)); setPhoto(editing.photo); }
  }, [editing]);
  const m = parseFloat(margin.replace(',', '.')) || 0;
  function save() {
    const e: Record<string, string> = {};
    const s = parseInt(stock, 10);
    if (!name.trim()) e.name = 'Nama produk wajib diisi.';
    if (!(owner > 0)) e.owner = 'Harga dari Hannan harus lebih dari 0.';
    if (!(m >= 0 && m <= 300)) e.margin = 'Margin antara 0 dan 300%.';
    if (!(s >= 0)) e.stock = 'Jumlah stok wajib diisi.';
    if (isEdit && s < editing.sold) e.stock = `Tidak boleh kurang dari yang sudah terjual (${editing.sold}).`;
    setErrors(e);
    if (Object.keys(e).length) return;
    if (isEdit) useConsignment.getState().update(editing.id, { name: name.trim(), ownerPrice: owner, marginPercent: m, stockQty: s, photo });
    else useConsignment.getState().add({ id: newId('csg'), name: name.trim(), ownerPrice: owner, marginPercent: m, stockQty: s, sold: 0, photo, createdAt: new Date().toISOString() });
    logActivity('STOK', isEdit ? 'Ubah barang titipan' : 'Tambah barang titipan', `${name.trim()} (harga Hannan ${rupiah(owner)}, margin ${m}%)`);
    toast.success(`${name.trim()} tersimpan.`);
    onClose();
  }
  return (
    <Sheet open={!!editing} onClose={onClose} title={isEdit ? 'Edit barang titipan' : 'Tambah barang titipan'}
      footer={<><Button onClick={onClose}>Batal</Button><Button variant="primary" onClick={save}>Simpan barang</Button></>}>
      <form className="flex flex-col gap-5" onSubmit={(ev) => { ev.preventDefault(); save(); }} noValidate>
        <Field label="Nama produk" htmlFor="cs-name" required error={errors.name}><Input id="cs-name" placeholder="Contoh: Bolu Kukus Pandan" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Harga dari Hannan" htmlFor="cs-owner" required error={errors.owner}><MoneyInput id="cs-owner" value={owner} onChange={setOwner} placeholder="4.000" /></Field>
          <Field label="Margin resto (%)" htmlFor="cs-margin" error={errors.margin}><Input id="cs-margin" inputMode="decimal" value={margin} onChange={(e) => setMargin(e.target.value)} /></Field>
        </div>
        <Field label={isEdit ? 'Total stok dititip' : 'Jumlah stok dititip'} htmlFor="cs-stock" required error={errors.stock}><Input id="cs-stock" inputMode="numeric" value={stock} onChange={(e) => setStock(e.target.value.replace(/\D/g, ''))} /></Field>
        <div className="rounded-[var(--radius-panel)] bg-surface-2 p-4 text-sm">
          <div className="flex justify-between"><span className="text-muted">Harga jual di kasir</span><span className="num font-bold">{rupiah(sellPrice(owner, m))}</span></div>
          <div className="mt-1 flex justify-between"><span className="text-muted">Fee resto per unit</span><span className="num font-semibold text-in">{rupiah(sellPrice(owner, m) - owner)}</span></div>
          <p className="mt-2 text-xs text-muted">Dibulatkan ke Rp 100 terdekat.</p>
        </div>
        <Field label="Foto (opsional)"><ImagePicker value={photo} onChange={setPhoto} fallback={<Storefront size={24} />} /></Field>
        <button type="submit" className="sr-only">Simpan</button>
      </form>
    </Sheet>
  );
}

function RestockDialog({ item, onClose }: { item: ConsignmentItem | null; onClose: () => void }) {
  const [qty, setQty] = useState('');
  useEffect(() => { setQty(''); }, [item]);
  const n = parseInt(qty, 10);
  function save() {
    if (!item || !(n > 0)) return;
    useConsignment.getState().update(item.id, { stockQty: item.stockQty + n });
    logActivity('STOK', 'Tambah stok titipan', `${item.name} +${n}`);
    toast.success(`Stok ${item.name} bertambah ${n}.`);
    onClose();
  }
  return (
    <Dialog open={!!item} onClose={onClose} title={`Tambah stok ${item?.name ?? ''}`} size="sm"
      footer={<><Button onClick={onClose}>Batal</Button><Button variant="primary" disabled={!(n > 0)} onClick={save}>Tambah stok</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Jumlah tambahan" htmlFor="rs-qty" hint={item ? `Sisa saat ini ${remaining(item)}` : undefined}>
          <Input id="rs-qty" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, ''))} />
        </Field>
      </form>
    </Dialog>
  );
}

function PayoutForm({ open, onClose, saldo }: { open: boolean; onClose: () => void; saldo: number }) {
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(dayKey());
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { if (open) { setAmount(saldo); setDate(dayKey()); setNote(''); setErr(''); } }, [open, saldo]);
  function save() {
    if (!(amount > 0)) { setErr('Nominal harus lebih dari 0.'); return; }
    if (amount > saldo) { setErr(`Tidak boleh melebihi saldo ${rupiah(saldo)}.`); return; }
    addPayout(amount, date, note.trim() || undefined);
    toast.success(`Setoran ${rupiah(amount)} ke Hannan tercatat.`);
    onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} title="Serahkan setoran" description={`Saldo saat ini ${rupiah(saldo)}`}
      footer={<><Button onClick={onClose}>Batal</Button><Button variant="primary" onClick={save}>Catat setoran</Button></>}>
      <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <Field label="Nominal" htmlFor="po-amt" required error={err}><MoneyInput id="po-amt" value={amount} onChange={setAmount} /></Field>
        <Field label="Tanggal" htmlFor="po-date"><Input id="po-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
        <Field label="Catatan" htmlFor="po-note"><Textarea id="po-note" placeholder="Contoh: transfer ke rekening Hannan" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <button type="submit" className="sr-only">Simpan</button>
      </form>
    </Sheet>
  );
}
