import type { ConsignmentItem, ConsignmentPayout } from '../types';

export function sellPrice(ownerPrice: number, marginPercent: number): number {
  return Math.round((ownerPrice * (1 + marginPercent / 100)) / 100) * 100;
}

export function feePerUnit(item: Pick<ConsignmentItem, 'ownerPrice' | 'marginPercent'>): number {
  return sellPrice(item.ownerPrice, item.marginPercent) - item.ownerPrice;
}

export function remaining(item: ConsignmentItem): number {
  return Math.max(0, item.stockQty - item.sold);
}

export interface ConsignmentSummary {
  totalSales: number; hakHannan: number; paidOut: number; saldo: number; labaResto: number;
}

export function consignmentSummary(items: ConsignmentItem[], payouts: ConsignmentPayout[]): ConsignmentSummary {
  let totalSales = 0, hakHannan = 0, labaResto = 0;
  for (const it of items) {
    const sp = sellPrice(it.ownerPrice, it.marginPercent);
    totalSales += it.sold * sp;
    hakHannan += it.sold * it.ownerPrice;
    labaResto += it.sold * (sp - it.ownerPrice);
  }
  const paidOut = payouts.reduce((s, p) => s + p.amount, 0);
  return { totalSales, hakHannan, paidOut, saldo: Math.max(0, hakHannan - paidOut), labaResto };
}
