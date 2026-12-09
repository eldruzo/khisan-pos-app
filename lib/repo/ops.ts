import type { PaymentStatus, StockItem } from '../types';
import {
  useAccounting, useAttendance, useCategories, useConsignment, useLogs, useMenus, useMutations, usePayouts,
  useSales, useSession, useStaff, useStocks, useTables,
} from '../stores';
import { newId } from '../id';
import { runCheckout, type CheckoutInput, type CheckoutResult } from '../domain/checkout';
import { dayKey, jam, rupiah } from '../format';
import { logActivity, actorName } from './logs';
import { defaultCategories } from './seed';
import { downloadJson } from '../domain/export';

export function checkout(input: CheckoutInput): CheckoutResult {
  const res = runCheckout(
    input,
    {
      menus: useMenus.getState().items, stocks: useStocks.getState().items,
      consignment: useConsignment.getState().items, tables: useTables.getState().items,
      saleIds: useSales.getState().items.map((s) => s.id),
    },
    { makeId: newId },
  );
  if (!res.ok) return res;
  useStocks.getState().setAll(res.stocks);
  useConsignment.getState().setAll(res.consignment);
  useTables.getState().setAll(res.tables);
  useMutations.getState().addMany(res.mutations);
  useSales.getState().add(res.sale);
  const s = res.sale;
  logActivity('TRANSAKSI', 'Transaksi kasir selesai',
    `Menyelesaikan ${s.id} (${s.customerName}, ${s.orderType === 'DINE_IN' ? 'Dine-in' : 'Take-away'}) total ${rupiah(s.total)} via ${s.paymentMethodName}`);
  return res;
}

export function setPaymentStatus(saleId: string, status: PaymentStatus) {
  useSales.getState().update(saleId, { paymentStatus: status });
  logActivity('TRANSAKSI', 'Ubah status pembayaran', `${saleId} menjadi ${status === 'LUNAS' ? 'Lunas' : 'Belum lunas'}`);
}

export function recordMutation(input: { stockId: string; type: 'MASUK' | 'KELUAR'; qty: number; note: string; source?: 'RESTOCK' | 'PENYESUAIAN' }) {
  const stock = useStocks.getState().items.find((s) => s.id === input.stockId);
  if (!stock) return { ok: false as const, error: 'Bahan tidak ditemukan.' };
  if (input.qty <= 0) return { ok: false as const, error: 'Jumlah harus lebih dari 0.' };
  if (input.type === 'KELUAR' && input.qty > stock.qty + 1e-9) return { ok: false as const, error: `Stok ${stock.name} hanya ${stock.qty} ${stock.unit}.` };
  const balanceAfter = +(stock.qty + (input.type === 'MASUK' ? input.qty : -input.qty)).toFixed(6);
  const now = new Date().toISOString();
  useStocks.getState().update(stock.id, { qty: balanceAfter, updatedAt: now });
  useMutations.getState().add({
    id: newId('mut'), date: now, stockId: stock.id, stockName: stock.name, category: stock.category,
    type: input.type, qty: input.qty, unit: stock.unit, balanceAfter,
    source: input.source ?? (input.type === 'MASUK' ? 'RESTOCK' : 'PENYESUAIAN'),
    note: input.note || 'Tanpa catatan', byUser: actorName(),
  });
  logActivity('STOK', `Mutasi stok ${input.type === 'MASUK' ? 'masuk' : 'keluar'}`, `${stock.name} sebanyak ${input.qty} ${stock.unit} (${input.note || 'Tanpa catatan'})`);
  return { ok: true as const };
}

export function createStock(data: Omit<StockItem, 'id' | 'createdAt' | 'updatedAt'>) {
  const now = new Date().toISOString();
  const item: StockItem = { ...data, id: newId('stk'), createdAt: now, updatedAt: now };
  useStocks.getState().add(item);
  if (item.qty > 0) {
    useMutations.getState().add({
      id: newId('mut'), date: now, stockId: item.id, stockName: item.name, category: item.category, type: 'MASUK',
      qty: item.qty, unit: item.unit, balanceAfter: item.qty, source: 'RESTOCK', note: 'Stok awal', byUser: actorName(),
    });
  }
  logActivity('STOK', 'Tambah bahan baku', `${item.name} (${item.qty} ${item.unit})`);
  return item;
}

export function menusUsingStock(stockId: string) {
  return useMenus.getState().items.filter((m) => m.recipe.some((r) => r.stockId === stockId));
}

export function toggleAttendance(staffId: string) {
  const today = dayKey();
  const now = jam(new Date());
  const att = useAttendance.getState().items.find((a) => a.staffId === staffId && a.date === today);
  if (!att) useAttendance.getState().add({ id: newId('att'), staffId, date: today, checkIn: now });
  else if (!att.checkOut) useAttendance.getState().update(att.id, { checkOut: now });
}

export function addPayout(amount: number, date: string, note?: string) {
  usePayouts.getState().add({ id: newId('csp'), amount, date, note, byUser: actorName() });
  logActivity('SISTEM', 'Setoran Saldo Hannan', `Setoran ${rupiah(amount)} ke Hannan${note ? ` (${note})` : ''}`);
}

export function backupAll() {
  const data: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (k.startsWith('khisan.') && k !== 'khisan.session') {
      try { data[k] = JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { data[k] = localStorage.getItem(k); }
    }
  }
  downloadJson({ app: 'khisan', exportedAt: new Date().toISOString(), data }, `khisan-backup-${dayKey()}.json`);
  logActivity('SISTEM', 'Backup data', 'Mengunduh backup seluruh data');
}

export function resetAllData() {
  useMenus.getState().setAll([]);
  useStocks.getState().setAll([]);
  useTables.getState().setAll([]);
  useCategories.getState().setAll(defaultCategories());
  useStaff.getState().setAll([]);
  useAttendance.getState().setAll([]);
  useSales.getState().setAll([]);
  useMutations.getState().setAll([]);
  useLogs.getState().setAll([]);
  useAccounting.getState().setAll([]);
  useConsignment.getState().setAll([]);
  usePayouts.getState().setAll([]);
  logActivity('SISTEM', 'Reset semua data', `Semua data operasional dikosongkan oleh ${useSession.getState().session?.name ?? 'Admin'}`);
}
