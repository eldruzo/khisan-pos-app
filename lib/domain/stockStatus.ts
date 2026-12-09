import type { StockItem } from '../types';

export type StockStatus = 'HABIS' | 'MENIPIS' | 'AMAN';

export function stockStatus(s: Pick<StockItem, 'qty' | 'minQty'>): StockStatus {
  if (s.qty <= 0) return 'HABIS';
  if (s.qty <= s.minQty) return 'MENIPIS';
  return 'AMAN';
}

export function isCritical(s: Pick<StockItem, 'qty' | 'minQty'>): boolean {
  return stockStatus(s) !== 'AMAN';
}

export function stockValue(items: StockItem[]): number {
  return Math.round(items.reduce((sum, s) => sum + s.qty * s.pricePerUnit, 0));
}
