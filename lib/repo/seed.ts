import type { Category, MenuItem, PaymentMethod, Sale, StockItem, StockMutation, Table, Staff, ConsignmentItem, AccountingEntry } from '../types';
import {
  useAccounting, useCategories, useConsignment, useMenus, useMutations, usePaymentMethods, useSales, useStaff, useStocks, useTables,
} from '../stores';
import { newId } from '../id';
import { computeHpp } from '../domain/hpp';
import { sellPrice } from '../domain/consignment';
import { convert } from '../domain/units';
import { nextInvoiceId } from '../domain/invoice';

export function defaultCategories(): Category[] {
  return [
    { id: newId('cat'), name: 'Makanan', icon: 'ForkKnife', active: true, order: 0 },
    { id: newId('cat'), name: 'Minuman', icon: 'Coffee', active: true, order: 1 },
    { id: newId('cat'), name: 'Cemilan', icon: 'Cookie', active: true, order: 2 },
  ];
}

export function defaultPaymentMethods(): PaymentMethod[] {
  return [
    { id: newId('pm'), name: 'QRIS', icon: 'QrCode', feePercent: 0, active: true },
    { id: newId('pm'), name: 'Tunai', icon: 'Money', feePercent: 0, active: true },
    { id: newId('pm'), name: 'Kartu Debit', icon: 'CreditCard', feePercent: 0, active: true },
    { id: newId('pm'), name: 'Transfer Bank', icon: 'Bank', feePercent: 0, active: true },
    { id: newId('pm'), name: 'GoPay', icon: 'Wallet', feePercent: 0, active: false },
    { id: newId('pm'), name: 'OVO', icon: 'Wallet', feePercent: 0, active: false },
    { id: newId('pm'), name: 'Dana', icon: 'Wallet', feePercent: 0, active: false },
  ];
}

export function seedDefaultsIfEmpty() {
  if (useCategories.getState().items.length === 0) useCategories.getState().setAll(defaultCategories());
  if (usePaymentMethods.getState().items.length === 0) usePaymentMethods.getState().setAll(defaultPaymentMethods());
}

/** Development-only demo data so every report has something to show. */
export function seedDemoData() {
  const now = new Date();
  const iso = now.toISOString();
  const cats = useCategories.getState().items;
  const catId = (name: string) => cats.find((c) => c.name === name)?.id ?? cats[0]!.id;

  const mk = (name: string, category: StockItem['category'], unit: StockItem['unit'], pricePerUnit: number, qty: number, minQty: number): StockItem =>
    ({ id: newId('stk'), name, category, unit, pricePerUnit, qty, minQty, createdAt: iso, updatedAt: iso });
  const stocks: StockItem[] = [
    mk('Beras Pandan Wangi', 'Dapur', 'kg', 14000, 25, 5),
    mk('Ayam Potong', 'Dapur', 'kg', 38000, 12, 3),
    mk('Telur Ayam', 'Dapur', 'butir', 2200, 90, 20),
    mk('Mie Telur Kering', 'Dapur', 'kg', 26000, 6, 1.5),
    mk('Minyak Goreng', 'Dapur', 'liter', 17500, 10, 2),
    mk('Kecap Manis', 'Dapur', 'botol', 23000, 2, 2),
    mk('Gula Aren Cair', 'Bar', 'liter', 42000, 3, 0.8),
    mk('Susu Segar UHT', 'Bar', 'liter', 19000, 8, 2),
    mk('Kopi Robusta Bubuk', 'Bar', 'kg', 160000, 1.2, 0.3),
    mk('Teh Celup', 'Bar', 'pcs', 450, 150, 30),
    mk('Alpukat Mentega', 'Bar', 'kg', 32000, 4, 1),
    mk('Pisang Kepok', 'Dapur', 'pcs', 1500, 0, 10),
    mk('Cup Plastik 16oz', 'Packaging', 'pcs', 650, 200, 50),
    mk('Box Makan Kertas', 'Packaging', 'pcs', 1200, 120, 30),
  ];
  const sid = (name: string) => stocks.find((s) => s.name === name)!.id;
  const m = (name: string, cat: string, price: number, recipe: MenuItem['recipe']): MenuItem =>
    ({ id: newId('mnu'), name, categoryId: catId(cat), price, recipe, active: true, createdAt: iso, updatedAt: iso });
  const menus: MenuItem[] = [
    m('Nasi Goreng Spesial', 'Makanan', 25000, [{ stockId: sid('Beras Pandan Wangi'), amount: 150, unit: 'gram' }, { stockId: sid('Telur Ayam'), amount: 1, unit: 'butir' }, { stockId: sid('Minyak Goreng'), amount: 20, unit: 'ml' }, { stockId: sid('Ayam Potong'), amount: 50, unit: 'gram' }]),
    m('Ayam Bakar Madu', 'Makanan', 32000, [{ stockId: sid('Ayam Potong'), amount: 250, unit: 'gram' }, { stockId: sid('Beras Pandan Wangi'), amount: 120, unit: 'gram' }]),
    m('Mie Goreng Jawa', 'Makanan', 23000, [{ stockId: sid('Mie Telur Kering'), amount: 100, unit: 'gram' }, { stockId: sid('Telur Ayam'), amount: 1, unit: 'butir' }, { stockId: sid('Minyak Goreng'), amount: 15, unit: 'ml' }]),
    m('Sate Ayam Madura', 'Makanan', 28000, [{ stockId: sid('Ayam Potong'), amount: 200, unit: 'gram' }]),
    m('Es Teh Manis Jumbo', 'Minuman', 7000, [{ stockId: sid('Teh Celup'), amount: 1, unit: 'pcs' }, { stockId: sid('Cup Plastik 16oz'), amount: 1, unit: 'pcs' }]),
    m('Kopi Susu Gula Aren', 'Minuman', 18000, [{ stockId: sid('Kopi Robusta Bubuk'), amount: 18, unit: 'gram' }, { stockId: sid('Susu Segar UHT'), amount: 150, unit: 'ml' }, { stockId: sid('Gula Aren Cair'), amount: 25, unit: 'ml' }, { stockId: sid('Cup Plastik 16oz'), amount: 1, unit: 'pcs' }]),
    m('Jus Alpukat', 'Minuman', 16000, [{ stockId: sid('Alpukat Mentega'), amount: 200, unit: 'gram' }, { stockId: sid('Susu Segar UHT'), amount: 50, unit: 'ml' }, { stockId: sid('Cup Plastik 16oz'), amount: 1, unit: 'pcs' }]),
    m('Pisang Goreng', 'Cemilan', 12000, [{ stockId: sid('Pisang Kepok'), amount: 3, unit: 'pcs' }, { stockId: sid('Minyak Goreng'), amount: 30, unit: 'ml' }]),
  ];
  const tables: Table[] = Array.from({ length: 6 }, (_, i) => ({ id: newId('tbl'), name: `Meja ${i + 1}`, capacity: i < 4 ? 4 : 6, status: 'KOSONG' as const }));
  const staff: Staff[] = [
    { id: newId('stf'), name: 'Siti Rahmawati', nik: '3201014507950003', phone: '081283746612', gender: 'Perempuan', position: 'Kasir', address: 'Jl. Melati No. 12, Bogor' },
    { id: newId('stf'), name: 'Dedi Kurniawan', nik: '3201021203900007', phone: '085719283340', gender: 'Laki-laki', position: 'Dapur', address: 'Kp. Sukamaju RT 03/04, Bogor' },
    { id: newId('stf'), name: 'Rizky Pratama', nik: '3201030908010002', phone: '087788120394', gender: 'Laki-laki', position: 'Barista' },
    { id: newId('stf'), name: 'Nur Aisyah', nik: '3201046611990001', phone: '081311928475', gender: 'Perempuan', position: 'Pelayan' },
  ];
  const consignment: ConsignmentItem[] = [
    { id: newId('csg'), name: 'Bolu Kukus Pandan', ownerPrice: 4000, marginPercent: 25, stockQty: 40, sold: 0, createdAt: iso },
    { id: newId('csg'), name: 'Sambal Botol Bawang', ownerPrice: 18000, marginPercent: 20, stockQty: 15, sold: 0, createdAt: iso },
    { id: newId('csg'), name: 'Keripik Tempe', ownerPrice: 8000, marginPercent: 25, stockQty: 25, sold: 0, createdAt: iso },
  ];

  // ~60 sales over the last 30 days (stock is deducted to keep reports consistent)
  const stockMap = new Map(stocks.map((s) => [s.id, s]));
  const sales: Sale[] = [];
  const mutations: StockMutation[] = [];
  const customers = ['Tamu Umum', 'Bu Ratna', 'Pak Hendra', 'Mas Yoga', 'Tamu Umum', 'Mbak Lia', 'Tamu Umum'];
  const methods = ['QRIS', 'Tunai', 'Tunai', 'Kartu Debit', 'Transfer Bank'];
  let seed = 7;
  const rand = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  for (let n = 0; n < 60; n++) {
    const d = new Date(now);
    d.setDate(d.getDate() - Math.floor(rand() * 30));
    d.setHours(10 + Math.floor(rand() * 11), Math.floor(rand() * 60), 0, 0);
    if (d > now) d.setTime(now.getTime() - 3600_000);
    const lines = Array.from({ length: 1 + Math.floor(rand() * 3) }, () => {
      const menu = menus[Math.floor(rand() * 7)]!;
      return { menu, qty: 1 + Math.floor(rand() * 2) };
    });
    const csg = rand() < 0.25 ? consignment[Math.floor(rand() * 3)]! : null;
    const takeaway = rand() < 0.35;
    const id = nextInvoiceId(sales.map((s) => s.id), d);
    const items: Sale['items'] = lines.map(({ menu, qty }) => {
      const hpp = computeHpp(menu.recipe, stocks);
      for (const r of menu.recipe) {
        const s = stockMap.get(r.stockId)!;
        const amt = convert(r.amount, r.unit, s.unit) * qty;
        mutations.push({ id: newId('mut'), date: d.toISOString(), stockId: s.id, stockName: s.name, category: s.category, type: 'KELUAR', qty: amt, unit: s.unit, balanceAfter: 0, source: 'PENJUALAN', note: `Pemakaian ${id} (${menu.name} ×${qty})`, saleId: id, menuName: menu.name, byUser: 'Kasir Khisan' });
      }
      return { kind: 'menu' as const, refId: menu.id, name: menu.name, qty, unitPrice: menu.price, finalPrice: menu.price, unitHpp: hpp };
    });
    if (csg) {
      csg.sold += 1;
      const sp = sellPrice(csg.ownerPrice, csg.marginPercent);
      items.push({ kind: 'consignment', refId: csg.id, name: csg.name, qty: 1, unitPrice: sp, finalPrice: sp, unitHpp: csg.ownerPrice });
    }
    const subtotal = items.reduce((s, i) => s + i.finalPrice * i.qty, 0);
    const discount = rand() < 0.15 ? Math.round(subtotal * 0.1) : 0;
    const packagingFee = takeaway ? 2000 : 0;
    const table = takeaway ? null : tables[Math.floor(rand() * tables.length)]!;
    sales.push({
      id, date: d.toISOString(), customerName: customers[Math.floor(rand() * customers.length)]!, orderType: takeaway ? 'TAKEAWAY' : 'DINE_IN',
      tableId: table?.id, tableName: table?.name ?? 'Take-away', items, subtotal, discountType: discount ? 'percent' : 'flat', discountValue: discount ? 10 : 0,
      discount, packagingFee, total: subtotal - discount + packagingFee, paymentMethodId: '', paymentMethodName: methods[Math.floor(rand() * methods.length)]!,
      paymentStatus: rand() < 0.08 ? 'BELUM LUNAS' : 'LUNAS', mode: 'NORMAL', cashierId: '', cashierName: rand() < 0.5 ? 'Kasir Khisan' : 'Administrator',
    });
  }
  // compute balances chronologically (stock values seeded are "current"; reconstruct starting stock)
  mutations.sort((a, b) => a.date.localeCompare(b.date));
  const used = new Map<string, number>();
  for (const mu of mutations) used.set(mu.stockId, (used.get(mu.stockId) ?? 0) + mu.qty);
  const running = new Map<string, number>();
  const startMutations: StockMutation[] = [];
  const start = new Date(now); start.setDate(start.getDate() - 31);
  for (const s of stocks) {
    const initial = +(s.qty + (used.get(s.id) ?? 0)).toFixed(6);
    running.set(s.id, initial);
    startMutations.push({ id: newId('mut'), date: start.toISOString(), stockId: s.id, stockName: s.name, category: s.category, type: 'MASUK', qty: initial, unit: s.unit, balanceAfter: initial, source: 'RESTOCK', note: 'Stok awal', byUser: 'Administrator' });
  }
  for (const mu of mutations) {
    const b = +((running.get(mu.stockId) ?? 0) - mu.qty).toFixed(6);
    running.set(mu.stockId, b);
    mu.balanceAfter = b;
    mu.qty = +mu.qty.toFixed(6);
  }
  const allMutations = [...startMutations, ...mutations].sort((a, b) => b.date.localeCompare(a.date));
  sales.sort((a, b) => b.date.localeCompare(a.date));

  const ym = (offsetDays: number) => { const d = new Date(now); d.setDate(d.getDate() - offsetDays); return d.toISOString().slice(0, 10); };
  const acc: AccountingEntry[] = [
    { id: newId('acc'), date: ym(28), type: 'MASUK', category: 'Modal Awal / Setor Kas', amount: 5000000, note: 'Modal awal bulan', byUser: 'Administrator', createdAt: iso },
    { id: newId('acc'), date: ym(20), type: 'KELUAR', category: 'Listrik', amount: 450000, note: 'Token listrik', byUser: 'Administrator', createdAt: iso },
    { id: newId('acc'), date: ym(15), type: 'KELUAR', category: 'Kontrakan / Sewa', amount: 1500000, note: 'Sewa ruko bulan ini', byUser: 'Administrator', createdAt: iso },
    { id: newId('acc'), date: ym(5), type: 'KELUAR', category: 'Gaji Pokok', amount: 1200000, note: 'Gaji Dedi', byUser: 'Administrator', createdAt: iso },
    { id: newId('acc'), date: ym(2), type: 'KELUAR', category: 'Wi-Fi / Internet', amount: 300000, note: 'Tagihan internet', byUser: 'Administrator', createdAt: iso },
  ];

  useStocks.getState().setAll(stocks);
  useMenus.getState().setAll(menus);
  useTables.getState().setAll(tables);
  useStaff.getState().setAll(staff);
  useConsignment.getState().setAll(consignment);
  useSales.getState().setAll(sales);
  useMutations.getState().setAll(allMutations);
  useAccounting.getState().setAll(acc);
}
