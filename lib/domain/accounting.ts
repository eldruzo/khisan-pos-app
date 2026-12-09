import type { AccountingEntry, Sale } from '../types';

export const BIAYA_KELUAR = [
  'Listrik', 'Air', 'Wi-Fi / Internet', 'Kontrakan / Sewa', 'Gaji Pokok', 'Uang Makan', 'Uang Lembur',
  'THR / Bonus', 'Pembelian Alat', 'Perbaikan Alat', 'Endorse', 'Iklan / Promosi', 'Bensin',
  'Pengiriman / Ongkir', 'Biaya Admin', 'Pajak', 'Lain-lain',
];
export const KAS_MASUK = ['Modal Awal / Setor Kas', 'Tambahan Kas Resto', 'Pemasukan Lainnya'];

export function saleHpp(sale: Sale): number {
  return sale.items.reduce((s, i) => s + i.unitHpp * i.qty, 0);
}

export type Health = 'SEHAT' | 'IMPAS' | 'DEFISIT';

export interface AccountingSummary {
  omzet: number; hpp: number; kasMasuk: number; biayaKeluar: number; hasil: number; health: Health;
}

export function accountingSummary(paidSales: Sale[], entries: AccountingEntry[]): AccountingSummary {
  const omzet = paidSales.reduce((s, x) => s + x.total, 0);
  const hpp = paidSales.reduce((s, x) => s + saleHpp(x), 0);
  const kasMasuk = entries.filter((e) => e.type === 'MASUK').reduce((s, e) => s + e.amount, 0);
  const biayaKeluar = entries.filter((e) => e.type === 'KELUAR').reduce((s, e) => s + e.amount, 0);
  const hasil = omzet + kasMasuk - hpp - biayaKeluar;
  return { omzet, hpp, kasMasuk, biayaKeluar, hasil, health: hasil > 0 ? 'SEHAT' : hasil === 0 ? 'IMPAS' : 'DEFISIT' };
}

/** Does an ISO date / yyyy-MM-dd fall in month (1-12 or 'ALL') and year (number or 'ALL')? */
export function inPeriod(date: string, month: number | 'ALL', year: number | 'ALL'): boolean {
  const d = new Date(date.length === 10 ? `${date}T00:00:00` : date);
  if (year !== 'ALL' && d.getFullYear() !== year) return false;
  if (month !== 'ALL' && d.getMonth() + 1 !== month) return false;
  return true;
}
