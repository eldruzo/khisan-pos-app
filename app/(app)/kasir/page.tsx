'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Basket, Bag, ForkKnife, Gift, Percent, Receipt as ReceiptIcon, ShoppingCartSimple, Storefront, Trash, Tag } from '@phosphor-icons/react';
import { useCategories, useConsignment, useMenus, usePaymentMethods, useSession, useStocks, useTables } from '@/lib/stores';
import type { Sale, SaleMode } from '@/lib/types';
import { addToCart, cartTotals, chargedPrice, lineKey, type CartLine } from '@/lib/domain/cart';
import { maxPortions, menuHpp } from '@/lib/domain/hpp';
import { remaining, sellPrice } from '@/lib/domain/consignment';
import { checkout } from '@/lib/repo/ops';
import { rupiah } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Field, Input, MoneyInput, QtyStepper, Segmented, Select } from '@/components/ui/Field';
import { Dialog, Sheet } from '@/components/ui/Overlay';
import { Chip, SearchInput } from '@/components/ui/Filters';
import { EmptyState, Thumb } from '@/components/ui/misc';
import { AppIcon } from '@/components/ui/icons';
import { toast } from '@/components/ui/Toast';
import { ReceiptDialog } from '@/components/Receipt';
import { cn } from '@/components/ui/cn';

interface Product {
  kind: 'menu' | 'consignment';
  id: string; name: string; price: number; hpp: number; photo?: string;
  categoryId: string; icon: React.ReactNode; available: number; // Infinity when unlimited
}

const TITIPAN = '__titipan';

export default function KasirPage() {
  const session = useSession((s) => s.session)!;
  const master = session.role === 'master';
  const menus = useMenus((s) => s.items);
  const stocks = useStocks((s) => s.items);
  const categories = useCategories((s) => s.items);
  const consignment = useConsignment((s) => s.items);
  const tables = useTables((s) => s.items);
  const methods = usePaymentMethods((s) => s.items);

  const activeCats = useMemo(() => { const used = new Set(menus.filter((m) => m.active).map((m) => m.categoryId)); return categories.filter((c) => c.active && used.has(c.id)).sort((a, b) => a.order - b.order); }, [categories, menus]);
  const activeMethods = useMemo(() => methods.filter((m) => m.active), [methods]);

  const [tab, setTab] = useState<string>('all');
  const [q, setQ] = useState('');
  const [mode, setMode] = useState<SaleMode>('NORMAL');
  const [lines, setLines] = useState<CartLine[]>([]);
  const [orderType, setOrderType] = useState<'DINE_IN' | 'TAKEAWAY'>('DINE_IN');
  const [tableId, setTableId] = useState('');
  const [customer, setCustomer] = useState('');
  const [discountType, setDiscountType] = useState<'flat' | 'percent'>('flat');
  const [discountValue, setDiscountValue] = useState(0);
  const [methodId, setMethodId] = useState('');
  const [paid, setPaid] = useState(true);
  const [adding, setAdding] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [receipt, setReceipt] = useState<Sale | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  useEffect(() => {
    if (!activeMethods.some((m) => m.id === methodId)) setMethodId(activeMethods[0]?.id ?? '');
  }, [activeMethods, methodId]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) { e.preventDefault(); document.getElementById('pos-search')?.focus(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const products: Product[] = useMemo(() => {
    const ms: Product[] = menus
      .filter((m) => m.active && catMap.get(m.categoryId)?.active)
      .map((m) => ({
        kind: 'menu', id: m.id, name: m.name, price: m.price, hpp: menuHpp(m, stocks), photo: m.photo, categoryId: m.categoryId,
        icon: <AppIcon name={catMap.get(m.categoryId)?.icon ?? 'ForkKnife'} size={28} />, available: maxPortions(m, stocks),
      }));
    const cs: Product[] = consignment
      .filter((c) => remaining(c) > 0)
      .map((c) => ({
        kind: 'consignment', id: c.id, name: c.name, price: sellPrice(c.ownerPrice, c.marginPercent), hpp: c.ownerPrice, photo: c.photo,
        categoryId: TITIPAN, icon: <Storefront size={28} />, available: remaining(c),
      }));
    return [...ms, ...cs];
  }, [menus, stocks, consignment, catMap]);

  const shown = products.filter((p) => (tab === 'all' || p.categoryId === tab) && p.name.toLowerCase().includes(q.trim().toLowerCase()));
  const inCart = (p: Product) => lines.filter((l) => l.refId === p.id).reduce((s, l) => s + l.qty, 0);

  const totals = cartTotals(lines, { mode, orderType, discountType, discountValue });
  const itemCount = lines.reduce((s, l) => s + l.qty, 0);
  const availableTables = tables.filter((t) => t.status !== 'TERISI');

  function addLine(p: Product, qty: number, note: string) {
    const n = note.trim() || undefined;
    setLines((ls) => addToCart(ls, { key: lineKey(p.kind, p.id, n), kind: p.kind, refId: p.id, name: p.name, qty, unitPrice: p.price, unitHpp: p.hpp, note: n }));
    setAdding(null);
  }

  function setQty(key: string, qty: number) {
    if (qty <= 0) { setConfirmRemove(key); return; }
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, qty } : l)));
  }

  function pay() {
    const pm = activeMethods.find((m) => m.id === methodId);
    if (!pm) { toast.error('Pilih metode pembayaran.'); return; }
    const res = checkout({
      lines, orderType, tableId: orderType === 'DINE_IN' ? tableId || undefined : undefined, customerName: customer,
      discountType, discountValue, mode, paymentMethodId: pm.id, paymentMethodName: pm.name,
      paymentStatus: paid ? 'LUNAS' : 'BELUM LUNAS', cashier: { id: session.userId, name: session.name },
    });
    if (!res.ok) { toast.error(res.error); return; }
    setReceipt(res.sale);
    setLines([]); setCustomer(''); setDiscountValue(0); setTableId(''); setPaid(true); setCartOpen(false);
    toast.success(`Transaksi ${res.sale.id} tersimpan.`);
  }

  const orderPanel = (
    <OrderPanel
      lines={lines} mode={mode} orderType={orderType} setOrderType={setOrderType}
      tableId={tableId} setTableId={setTableId} tables={availableTables}
      customer={customer} setCustomer={setCustomer}
      discountType={discountType} setDiscountType={setDiscountType} discountValue={discountValue} setDiscountValue={setDiscountValue}
      methods={activeMethods} methodId={methodId} setMethodId={setMethodId} paid={paid} setPaid={setPaid}
      totals={totals} setQty={setQty} onPay={pay} onClear={() => setLines([])}
    />
  );

  return (
    <div className="lg:grid lg:h-dvh lg:grid-cols-[minmax(0,1fr)_380px]">
      {/* products */}
      <section className="min-w-0 lg:overflow-y-auto scroll-thin px-4 pt-5 pb-40 sm:px-6 lg:px-8 lg:pb-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-[1.625rem] font-bold leading-tight">Kasir</h1>
            <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-semibold text-muted">Kasir: {session.name}</span>
          </div>
          {master && (
            <div className="flex gap-2" role="group" aria-label="Mode harga">
              <Button size="sm" variant={mode === 'HPP' ? 'primary' : 'secondary'} aria-pressed={mode === 'HPP'} icon={<Tag size={16} />} onClick={() => setMode((m) => (m === 'HPP' ? 'NORMAL' : 'HPP'))}>
                {mode === 'HPP' ? 'Mode HPP aktif' : 'Mode HPP'}
              </Button>
              <Button size="sm" variant={mode === 'GRATIS' ? 'primary' : 'secondary'} aria-pressed={mode === 'GRATIS'} icon={<Gift size={16} />} onClick={() => setMode((m) => (m === 'GRATIS' ? 'NORMAL' : 'GRATIS'))}>
                {mode === 'GRATIS' ? 'Gratis aktif' : 'Gratis'}
              </Button>
            </div>
          )}
        </div>
        {mode !== 'NORMAL' && (
          <p className="mt-3 rounded-[var(--radius-ctl)] bg-accent-soft px-3 py-2 text-sm font-medium text-accent-ink">
            {mode === 'HPP' ? 'Semua item dihitung dengan harga HPP (modal bahan).' : 'Semua item dihitung Rp 0 (gratis).'}
          </p>
        )}

        <div className="mt-4"><SearchInput id="pos-search" value={q} onChange={setQ} placeholder="Cari menu... (tekan /)" /></div>

        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 no-scrollbar sm:mx-0 sm:px-0">
          <Chip active={tab === 'all'} onClick={() => setTab('all')}>Semua</Chip>
          {activeCats.map((c) => <Chip key={c.id} active={tab === c.id} onClick={() => setTab(c.id)}><AppIcon name={c.icon} size={16} />{c.name}</Chip>)}
          {consignment.some((c) => remaining(c) > 0) && <Chip active={tab === TITIPAN} onClick={() => setTab(TITIPAN)}><Storefront size={16} />Titipan Hannan</Chip>}
        </div>

        {products.length === 0 ? (
          <EmptyState icon={<ForkKnife size={40} />} title="Belum ada menu."
            body={master ? 'Tambahkan menu di Menu & Resep supaya bisa dijual di kasir.' : 'Hubungi admin untuk menambahkan menu.'}
            action={master ? <Link href="/menu"><Button variant="primary">Buka Menu & Resep</Button></Link> : undefined} />
        ) : shown.length === 0 ? (
          <EmptyState title="Menu tidak ditemukan." body="Coba kata kunci lain atau pilih kategori Semua." />
        ) : (
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {shown.map((p) => {
              const left = p.available - inCart(p);
              const disabled = left <= 0;
              const charged = chargedPrice({ unitPrice: p.price, unitHpp: p.hpp }, mode);
              return (
                <li key={p.kind + p.id}>
                  <button type="button" disabled={disabled} onClick={() => setAdding(p)}
                    className="group flex h-full w-full flex-col overflow-hidden rounded-[var(--radius-panel)] border border-line bg-surface text-left transition-colors hover:border-accent disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer">
                    <Thumb src={p.photo} alt={p.name} fallback={p.icon} className="aspect-[4/3] w-full !rounded-none" />
                    <div className="flex flex-1 flex-col gap-1 p-3">
                      <span className="line-clamp-2 text-sm font-semibold leading-snug">{p.name}</span>
                      <span className="mt-auto flex items-baseline gap-1.5">
                        <span className="num text-[1.0625rem] font-bold">{rupiah(charged)}</span>
                        {charged !== p.price && <span className="num text-xs text-muted line-through">{rupiah(p.price)}</span>}
                      </span>
                      {disabled ? (
                        <span className="text-xs font-semibold text-out">{p.kind === 'menu' ? 'Stok bahan habis' : 'Habis'}</span>
                      ) : p.kind === 'consignment' ? (
                        <span className="text-xs text-muted">Sisa {left}</span>
                      ) : left < 6 ? (
                        <span className="text-xs font-semibold text-warn-ink">Bahan cukup untuk {left} porsi</span>
                      ) : null}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* order panel desktop */}
      <aside className="hidden lg:block border-l border-line bg-surface h-dvh overflow-y-auto scroll-thin" aria-label="Pesanan">{orderPanel}</aside>

      {/* phone sticky bar */}
      <div className="no-print fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 px-3 pb-2 lg:hidden">
        <button type="button" onClick={() => setCartOpen(true)}
          className="flex h-14 w-full items-center justify-between rounded-[var(--radius-panel)] bg-accent px-4 text-on-accent shadow-float cursor-pointer">
          <span className="flex items-center gap-2 text-sm font-semibold"><ShoppingCartSimple size={22} weight="fill" />{itemCount} item</span>
          <span className="num text-base font-bold">{rupiah(totals.total)}</span>
          <span className="text-sm font-semibold">Lihat pesanan</span>
        </button>
      </div>
      <Sheet open={cartOpen} onClose={() => setCartOpen(false)} title="Pesanan">
        <div className="-mx-5 -my-5 flex min-h-full flex-col">{orderPanel}</div>
      </Sheet>

      <AddDialog product={adding} mode={mode} max={adding ? adding.available - inCart(adding) : 0} onClose={() => setAdding(null)} onAdd={addLine} />

      <Dialog open={!!confirmRemove} onClose={() => setConfirmRemove(null)} title="Hapus item?" size="sm"
        footer={<><Button onClick={() => setConfirmRemove(null)}>Batal</Button><Button variant="danger" onClick={() => { setLines((ls) => ls.filter((l) => l.key !== confirmRemove)); setConfirmRemove(null); }}>Hapus item</Button></>}>
        <p className="text-sm text-muted">Item ini akan dikeluarkan dari pesanan.</p>
      </Dialog>

      <ReceiptDialog sale={receipt} onClose={() => setReceipt(null)} showHpp={master} />
    </div>
  );
}

function AddDialog({ product, mode, max, onClose, onAdd }: {
  product: Product | null; mode: SaleMode; max: number; onClose: () => void; onAdd: (p: Product, qty: number, note: string) => void;
}) {
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  useEffect(() => { if (product) { setQty(1); setNote(''); } }, [product]);
  if (!product) return <Dialog open={false} onClose={onClose}>{null}</Dialog>;
  const price = chargedPrice({ unitPrice: product.price, unitHpp: product.hpp }, mode);
  const limit = Number.isFinite(max) ? Math.max(1, max) : undefined;
  return (
    <Dialog open={!!product} onClose={onClose} title={product.name} size="sm"
      footer={<><Button onClick={onClose}>Batal</Button><Button variant="primary" onClick={() => onAdd(product, qty, note)} disabled={limit !== undefined && qty > limit}>Tambah ke pesanan · {rupiah(price * qty)}</Button></>}>
      <form onSubmit={(e) => { e.preventDefault(); onAdd(product, qty, note); }} className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <span className="num text-lg font-bold">{rupiah(price)}</span>
          <QtyStepper value={qty} onChange={setQty} min={1} max={limit} />
        </div>
        <Field label="Catatan (opsional)" htmlFor="note">
          <Input id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: tidak pedas, kuah pisah, es sedikit" data-autofocus />
        </Field>
        <button type="submit" className="sr-only">Tambah</button>
      </form>
    </Dialog>
  );
}

function OrderPanel(p: {
  lines: CartLine[]; mode: SaleMode; orderType: 'DINE_IN' | 'TAKEAWAY'; setOrderType: (v: 'DINE_IN' | 'TAKEAWAY') => void;
  tableId: string; setTableId: (v: string) => void; tables: { id: string; name: string; status: string; capacity: number }[];
  customer: string; setCustomer: (v: string) => void;
  discountType: 'flat' | 'percent'; setDiscountType: (v: 'flat' | 'percent') => void; discountValue: number; setDiscountValue: (v: number) => void;
  methods: { id: string; name: string; icon: import('@/lib/types').IconName }[]; methodId: string; setMethodId: (v: string) => void;
  paid: boolean; setPaid: (v: boolean) => void;
  totals: { subtotal: number; discount: number; packagingFee: number; total: number };
  setQty: (key: string, qty: number) => void; onPay: () => void; onClear: () => void;
}) {
  const reduce = useReducedMotion();
  return (
    <div className="flex min-h-full flex-col">
      <div className="space-y-3 border-b border-line p-4">
        <Segmented label="Jenis pesanan" value={p.orderType} onChange={p.setOrderType} className="w-full"
          options={[{ value: 'DINE_IN', label: <><ForkKnife size={16} />Dine-in</> }, { value: 'TAKEAWAY', label: <><Bag size={16} />Take-away</> }]} />
        <div className="grid grid-cols-2 gap-2">
          {p.orderType === 'DINE_IN' ? (
            <Select aria-label="Meja" value={p.tableId} onChange={(e) => p.setTableId(e.target.value)}>
              <option value="">Tanpa meja</option>
              {p.tables.map((t) => <option key={t.id} value={t.id}>{t.name}{t.status === 'RESERVASI' ? ' (reservasi)' : ''}</option>)}
            </Select>
          ) : <div className="flex h-11 items-center rounded-[var(--radius-ctl)] bg-surface-2 px-3 text-sm text-muted">Take-away</div>}
          <Input aria-label="Nama customer (opsional)" placeholder="Nama customer" value={p.customer} onChange={(e) => p.setCustomer(e.target.value)} />
        </div>
      </div>

      <div className="flex-1 px-4 py-2 min-h-28">
        {p.lines.length === 0 ? (
          <EmptyState icon={<Basket size={36} />} title="Keranjang masih kosong." body={<><span className="hidden lg:inline">Pilih menu di sebelah kiri.</span><span className="lg:hidden">Pilih menu dari daftar.</span></>} className="py-6" />
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {p.lines.map((l) => {
                const price = chargedPrice(l, p.mode);
                return (
                  <motion.li key={l.key} layout={!reduce} initial={reduce ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 24 }} transition={{ duration: 0.18 }}
                    className="flex items-start gap-3 border-b border-line py-3 last:border-0">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold leading-snug">{l.name}</p>
                      {l.note && <p className="text-xs italic text-muted">{l.note}</p>}
                      <p className="num mt-0.5 text-xs text-muted">
                        {rupiah(price)}{price !== l.unitPrice && <span className="ml-1 line-through">{rupiah(l.unitPrice)}</span>}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <span className="num text-sm font-bold">{rupiah(price * l.qty)}</span>
                      <QtyStepper size="sm" value={l.qty} min={0} onChange={(v) => p.setQty(l.key, v)} label={`Jumlah ${l.name}`} />
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )}
      </div>

      <div className="[@media(min-height:760px)]:sticky bottom-0 space-y-2.5 border-t border-line bg-surface px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="flex gap-2">
          <Segmented size="sm" label="Jenis diskon" value={p.discountType} onChange={(v) => { p.setDiscountType(v); p.setDiscountValue(0); }}
            options={[{ value: 'flat', label: 'Potongan Rp' }, { value: 'percent', label: <><Percent size={14} />Diskon</> }]} />
          <div className="flex-1">
            {p.discountType === 'flat'
              ? <MoneyInput value={p.discountValue} onChange={p.setDiscountValue} placeholder="0" />
              : <div className="relative"><Input aria-label="Diskon persen" inputMode="numeric" className="pr-8 num" value={p.discountValue || ''} placeholder="0"
                  onChange={(e) => p.setDiscountValue(Math.min(100, Math.max(0, parseInt(e.target.value.replace(/\D/g, '') || '0', 10))))} />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">%</span></div>}
          </div>
        </div>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between text-muted"><dt>Subtotal</dt><dd className="num">{rupiah(p.totals.subtotal)}</dd></div>
          {p.totals.discount > 0 && <div className="flex justify-between text-muted"><dt>Diskon</dt><dd className="num">- {rupiah(p.totals.discount)}</dd></div>}
          {p.totals.packagingFee > 0 && <div className="flex justify-between text-muted"><dt>Biaya box (take-away)</dt><dd className="num">+ {rupiah(p.totals.packagingFee)}</dd></div>}
          <div className="flex items-baseline justify-between pt-1"><dt className="font-semibold">Total</dt><dd className="num text-[1.75rem] font-bold leading-none">{rupiah(p.totals.total)}</dd></div>
        </dl>
        <div role="radiogroup" aria-label="Metode pembayaran" className="flex flex-wrap gap-1.5">
          {p.methods.length === 0 && <p className="text-sm text-out">Belum ada metode pembayaran aktif.</p>}
          {p.methods.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={p.methodId === m.id} onClick={() => p.setMethodId(m.id)}
              className={cn('inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[0.8125rem] font-semibold transition-colors cursor-pointer',
                p.methodId === m.id ? 'border-accent bg-accent-soft text-accent-ink' : 'border-line text-ink hover:bg-surface-2')}>
              <AppIcon name={m.icon} size={16} />{m.name}
            </button>
          ))}
        </div>
        <Segmented size="sm" label="Status pembayaran" value={p.paid ? 'paid' : 'unpaid'} onChange={(v) => p.setPaid(v === 'paid')} className="w-full"
          options={[{ value: 'paid', label: 'Lunas' }, { value: 'unpaid', label: 'Belum lunas (bon)' }]} />
        <Button variant="primary" size="lg" block disabled={p.lines.length === 0 || !p.methodId} onClick={p.onPay} icon={<ReceiptIcon size={20} weight="bold" />} className="h-14 text-base">
          {p.paid ? 'Bayar & cetak struk' : 'Simpan bon & cetak struk'}
        </Button>
        {p.lines.length > 0 && (
          <button type="button" className="mx-auto flex items-center gap-1 text-xs font-semibold text-muted hover:text-out cursor-pointer" onClick={p.onClear}>
            <Trash size={14} /> Kosongkan pesanan
          </button>
        )}
      </div>
    </div>
  );
}
