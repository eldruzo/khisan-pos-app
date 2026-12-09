import { describe, expect, it } from 'vitest';
import type { ConsignmentItem, MenuItem, Sale, StockItem, Table } from '../types';
import { computeHpp, maxPortions } from './hpp';
import { convert, compatibleUnits } from './units';
import { cartTotals, addToCart, lineKey, type CartLine } from './cart';
import { runCheckout } from './checkout';
import { consignmentSummary, sellPrice } from './consignment';
import { accountingSummary, inPeriod } from './accounting';
import { stockStatus } from './stockStatus';
import { nextInvoiceId } from './invoice';
import { buildCsv, buildXls } from './export';

const iso = '2026-12-01T00:00:00.000Z';
const stock = (id: string, unit: StockItem['unit'], price: number, qty: number, minQty = 0): StockItem =>
  ({ id, name: id, category: 'Dapur', unit, pricePerUnit: price, qty, minQty, createdAt: iso, updatedAt: iso });

const susu = stock('susu', 'liter', 20000, 2);
const kopi = stock('kopi', 'kg', 160000, 1);
const cup = stock('cup', 'pcs', 650, 3);
const menu: MenuItem = {
  id: 'kopsus', name: 'Kopi Susu', categoryId: 'c', price: 18000, active: true, createdAt: iso, updatedAt: iso,
  recipe: [{ stockId: 'susu', amount: 150, unit: 'ml' }, { stockId: 'kopi', amount: 18, unit: 'gram' }, { stockId: 'cup', amount: 1, unit: 'pcs' }],
};

let idn = 0;
const makeId = (p: string) => `${p}_${++idn}`;

describe('units', () => {
  it('converts kg/gram and liter/ml', () => {
    expect(convert(1.5, 'kg', 'gram')).toBe(1500);
    expect(convert(250, 'ml', 'liter')).toBe(0.25);
    expect(compatibleUnits('kg')).toEqual(['kg', 'gram']);
    expect(() => convert(1, 'pcs', 'gram')).toThrow();
  });
});

describe('HPP', () => {
  it('sums recipe cost with unit conversion', () => {
    // 0.15 L * 20000 = 3000; 0.018 kg * 160000 = 2880; 1 * 650 = 650
    expect(computeHpp(menu.recipe, [susu, kopi, cup])).toBe(6530);
  });
  it('computes max portions from stock', () => {
    expect(maxPortions(menu, [susu, kopi, cup])).toBe(3); // cup is the bottleneck
  });
});

describe('cart totals', () => {
  const lines: CartLine[] = [{ key: 'a', kind: 'menu', refId: 'kopsus', name: 'Kopi Susu', qty: 2, unitPrice: 18000, unitHpp: 6530 }];
  it('flat discount clamped to subtotal + takeaway fee', () => {
    const t = cartTotals(lines, { mode: 'NORMAL', orderType: 'TAKEAWAY', discountType: 'flat', discountValue: 100000 });
    expect(t).toEqual({ subtotal: 36000, discount: 36000, packagingFee: 2000, total: 2000 });
  });
  it('percent discount clamped to 100', () => {
    const t = cartTotals(lines, { mode: 'NORMAL', orderType: 'DINE_IN', discountType: 'percent', discountValue: 10 });
    expect(t.total).toBe(32400);
    expect(cartTotals(lines, { mode: 'NORMAL', orderType: 'DINE_IN', discountType: 'percent', discountValue: 150 }).total).toBe(0);
  });
  it('Mode HPP and Gratis', () => {
    expect(cartTotals(lines, { mode: 'HPP', orderType: 'DINE_IN', discountType: 'flat', discountValue: 0 }).total).toBe(13060);
    expect(cartTotals(lines, { mode: 'GRATIS', orderType: 'DINE_IN', discountType: 'flat', discountValue: 0 }).total).toBe(0);
  });
  it('merges same product + same note only', () => {
    const base = { kind: 'menu' as const, refId: 'x', name: 'X', qty: 1, unitPrice: 1, unitHpp: 0 };
    let ls = addToCart([], { ...base, key: lineKey('menu', 'x') });
    ls = addToCart(ls, { ...base, key: lineKey('menu', 'x') });
    ls = addToCart(ls, { ...base, key: lineKey('menu', 'x', 'pedas'), note: 'pedas' });
    expect(ls.map((l) => l.qty)).toEqual([2, 1]);
  });
});

describe('checkout', () => {
  const table: Table = { id: 't1', name: 'Meja 1', capacity: 4, status: 'RESERVASI', reservation: { guestName: 'A', time: '19:00' } };
  const csg: ConsignmentItem = { id: 'bolu', name: 'Bolu', ownerPrice: 4000, marginPercent: 25, stockQty: 5, sold: 0, createdAt: iso };
  const base = {
    orderType: 'DINE_IN' as const, tableId: 't1', customerName: '', discountType: 'flat' as const, discountValue: 0, mode: 'NORMAL' as const,
    paymentMethodId: 'pm', paymentMethodName: 'QRIS', paymentStatus: 'LUNAS' as const, cashier: { id: 'u', name: 'Kasir' },
  };
  const state = { menus: [menu], stocks: [susu, kopi, cup], consignment: [csg], tables: [table], saleIds: [] };

  it('deducts stock, writes mutations, updates consignment and table', () => {
    const res = runCheckout({
      ...base,
      lines: [
        { key: 'm', kind: 'menu', refId: 'kopsus', name: 'Kopi Susu', qty: 2, unitPrice: 18000, unitHpp: 6530 },
        { key: 'c', kind: 'consignment', refId: 'bolu', name: 'Bolu', qty: 1, unitPrice: 5000, unitHpp: 4000 },
      ],
    }, state, { now: new Date('2026-12-09T05:00:00Z'), makeId });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.stocks.find((s) => s.id === 'susu')!.qty).toBeCloseTo(1.7);
    expect(res.stocks.find((s) => s.id === 'cup')!.qty).toBe(1);
    expect(res.mutations).toHaveLength(3);
    expect(res.consignment[0]!.sold).toBe(1);
    expect(res.tables[0]!.status).toBe('TERISI');
    expect(res.tables[0]!.reservation).toBeUndefined();
    expect(res.sale.total).toBe(41000);
    expect(res.sale.customerName).toBe('Tamu Umum');
    expect(res.sale.tableName).toBe('Meja 1');
  });

  it('blocks when stock is short and names the ingredient', () => {
    const res = runCheckout({ ...base, lines: [{ key: 'm', kind: 'menu', refId: 'kopsus', name: 'Kopi Susu', qty: 4, unitPrice: 18000, unitHpp: 0 }] }, state, { makeId });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toContain('cup');
  });
});

describe('consignment', () => {
  it('rounds sell price to Rp 100 and computes saldo', () => {
    expect(sellPrice(4000, 25)).toBe(5000);
    expect(sellPrice(18000, 20)).toBe(21600);
    expect(sellPrice(3333, 10)).toBe(3700);
    const items: ConsignmentItem[] = [{ id: 'a', name: 'A', ownerPrice: 4000, marginPercent: 25, stockQty: 10, sold: 4, createdAt: iso }];
    const s = consignmentSummary(items, [{ id: 'p', amount: 6000, date: iso, byUser: 'x' }]);
    expect(s).toEqual({ totalSales: 20000, hakHannan: 16000, paidOut: 6000, saldo: 10000, labaResto: 4000 });
  });
});

describe('accounting', () => {
  const sale = { total: 50000, items: [{ unitHpp: 10000, qty: 2 }] } as unknown as Sale;
  it('summarises and classifies health', () => {
    const s = accountingSummary([sale], [
      { id: '1', date: '2026-12-01', type: 'KELUAR', category: 'Listrik', amount: 30000, byUser: 'x', createdAt: iso },
      { id: '2', date: '2026-12-01', type: 'MASUK', category: 'Modal Awal / Setor Kas', amount: 5000, byUser: 'x', createdAt: iso },
    ]);
    expect(s.hasil).toBe(50000 + 5000 - 20000 - 30000);
    expect(s.health).toBe('SEHAT');
    expect(accountingSummary([], []).health).toBe('IMPAS');
    expect(accountingSummary([], [{ id: '1', date: '2026-12-01', type: 'KELUAR', category: 'Air', amount: 1, byUser: 'x', createdAt: iso }]).health).toBe('DEFISIT');
  });
  it('filters by period', () => {
    expect(inPeriod('2026-12-05', 12, 2026)).toBe(true);
    expect(inPeriod('2026-11-05', 12, 2026)).toBe(false);
    expect(inPeriod('2025-12-05', 'ALL', 'ALL')).toBe(true);
  });
});

describe('stock status', () => {
  it('thresholds', () => {
    expect(stockStatus({ qty: 0, minQty: 2 })).toBe('HABIS');
    expect(stockStatus({ qty: 2, minQty: 2 })).toBe('MENIPIS');
    expect(stockStatus({ qty: 3, minQty: 2 })).toBe('AMAN');
  });
});

describe('xls export', () => {
  it('writes locale-safe numbers and keeps decimals', () => {
    const html = buildXls({ title: 'T', headers: ['a', 'b', 'c'], rows: [['Beras <A&B>', 24.73, 346220]] });
    expect(html).toContain('x:num="24.73"');
    expect(html).toContain('x:num="346220"');
    expect(html).toContain('\\#\\,\\#\\#0\\.\\#\\#\\#');
    expect(html).toContain('Beras &lt;A&amp;B&gt;');
  });
  it('escapes CSV cells', () => {
    expect(buildCsv(['x'], [['a,b'], ['say "hi"']])).toBe('x\r\n"a,b"\r\n"say ""hi"""');
  });
});

describe('invoice numbering', () => {
  it('runs per day', () => {
    const d = new Date(2026, 11, 9, 10);
    expect(nextInvoiceId([], d)).toBe('INV-261209-0001');
    expect(nextInvoiceId(['INV-261209-0001', 'INV-261209-0007', 'INV-261208-0099'], d)).toBe('INV-261209-0008');
  });
});
