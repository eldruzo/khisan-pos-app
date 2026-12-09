import type {
  ConsignmentItem, MenuItem, OrderType, PaymentStatus, Sale, SaleMode, StockItem, StockMutation, Table,
} from '../types';
import { cartTotals, chargedPrice, type CartLine } from './cart';
import { convert } from './units';
import { nextInvoiceId } from './invoice';
import { remaining } from './consignment';
import { num } from '../format';

export interface CheckoutInput {
  lines: CartLine[];
  orderType: OrderType;
  tableId?: string;
  customerName: string;
  discountType: 'flat' | 'percent';
  discountValue: number;
  mode: SaleMode;
  paymentMethodId: string;
  paymentMethodName: string;
  paymentStatus: PaymentStatus;
  cashier: { id: string; name: string };
}

export interface CheckoutState {
  menus: MenuItem[];
  stocks: StockItem[];
  consignment: ConsignmentItem[];
  tables: Table[];
  saleIds: string[];
}

export type CheckoutResult =
  | { ok: true; sale: Sale; stocks: StockItem[]; mutations: StockMutation[]; consignment: ConsignmentItem[]; tables: Table[] }
  | { ok: false; error: string };

export function runCheckout(
  input: CheckoutInput,
  state: CheckoutState,
  opts: { now?: Date; makeId: (prefix: string) => string },
): CheckoutResult {
  if (input.lines.length === 0) return { ok: false, error: 'Keranjang masih kosong.' };
  const now = opts.now ?? new Date();
  const saleId = nextInvoiceId(state.saleIds, now);
  const stockMap = new Map(state.stocks.map((s) => [s.id, { ...s }]));
  const menuMap = new Map(state.menus.map((m) => [m.id, m]));

  // 1. total ingredient need per stock (in stock unit)
  const need = new Map<string, number>();
  for (const line of input.lines) {
    if (line.kind !== 'menu') continue;
    const menu = menuMap.get(line.refId);
    if (!menu) return { ok: false, error: `Menu ${line.name} sudah tidak ada.` };
    for (const r of menu.recipe) {
      const s = stockMap.get(r.stockId);
      if (!s) return { ok: false, error: `Bahan untuk ${menu.name} sudah dihapus. Perbarui resepnya.` };
      need.set(s.id, (need.get(s.id) ?? 0) + convert(r.amount, r.unit, s.unit) * line.qty);
    }
  }
  for (const [stockId, amount] of need) {
    const s = stockMap.get(stockId)!;
    if (amount > s.qty + 1e-9) {
      return { ok: false, error: `Stok ${s.name} kurang ${num(amount - s.qty)} ${s.unit} untuk pesanan ini.` };
    }
  }
  // consignment stock check
  const csgMap = new Map(state.consignment.map((c) => [c.id, { ...c }]));
  for (const line of input.lines) {
    if (line.kind !== 'consignment') continue;
    const c = csgMap.get(line.refId);
    if (!c) return { ok: false, error: `Barang titipan ${line.name} sudah tidak ada.` };
    const qtyInCart = input.lines.filter((l) => l.refId === c.id).reduce((s, l) => s + l.qty, 0);
    if (qtyInCart > remaining(c)) return { ok: false, error: `Sisa ${c.name} hanya ${remaining(c)}.` };
  }

  // 2. deduct stock + mutations (one per menu line per ingredient)
  const mutations: StockMutation[] = [];
  for (const line of input.lines) {
    if (line.kind !== 'menu') continue;
    const menu = menuMap.get(line.refId)!;
    for (const r of menu.recipe) {
      const s = stockMap.get(r.stockId)!;
      const amount = convert(r.amount, r.unit, s.unit) * line.qty;
      s.qty = Math.max(0, +(s.qty - amount).toFixed(6));
      s.updatedAt = now.toISOString();
      mutations.push({
        id: opts.makeId('mut'), date: now.toISOString(), stockId: s.id, stockName: s.name, category: s.category,
        type: 'KELUAR', qty: +amount.toFixed(6), unit: s.unit, balanceAfter: s.qty, source: 'PENJUALAN',
        note: `Pemakaian ${saleId} (${menu.name} ×${line.qty})`, saleId, menuName: menu.name, byUser: input.cashier.name,
      });
    }
  }
  // 3. consignment sold
  for (const line of input.lines) {
    if (line.kind !== 'consignment') continue;
    const c = csgMap.get(line.refId)!;
    c.sold += line.qty;
  }
  // 4. table
  let tableName = input.orderType === 'TAKEAWAY' ? 'Take-away' : 'Umum';
  const tables = state.tables.map((t) => {
    if (input.orderType === 'DINE_IN' && t.id === input.tableId) {
      tableName = t.name;
      return { ...t, status: 'TERISI' as const, reservation: undefined };
    }
    return t;
  });

  const totals = cartTotals(input.lines, input);
  const sale: Sale = {
    id: saleId, date: now.toISOString(), customerName: input.customerName.trim() || 'Tamu Umum',
    orderType: input.orderType, tableId: input.orderType === 'DINE_IN' ? input.tableId : undefined, tableName,
    items: input.lines.map((l) => ({
      kind: l.kind, refId: l.refId, name: l.name, qty: l.qty, unitPrice: l.unitPrice,
      finalPrice: chargedPrice(l, input.mode), unitHpp: l.unitHpp, note: l.note,
    })),
    subtotal: totals.subtotal, discountType: input.discountType, discountValue: input.discountValue,
    discount: totals.discount, packagingFee: totals.packagingFee, total: totals.total,
    paymentMethodId: input.paymentMethodId, paymentMethodName: input.paymentMethodName,
    paymentStatus: input.paymentStatus, mode: input.mode, cashierId: input.cashier.id, cashierName: input.cashier.name,
  };

  return {
    ok: true, sale, mutations,
    stocks: state.stocks.map((s) => stockMap.get(s.id)!),
    consignment: state.consignment.map((c) => csgMap.get(c.id)!),
    tables,
  };
}
