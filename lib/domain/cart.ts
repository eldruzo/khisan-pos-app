import type { OrderType, SaleMode } from '../types';

export const PACKAGING_FEE = 2000;

export interface CartLine {
  key: string;
  kind: 'menu' | 'consignment';
  refId: string;
  name: string;
  qty: number;
  unitPrice: number;
  unitHpp: number;
  note?: string;
}

export function chargedPrice(line: Pick<CartLine, 'unitPrice' | 'unitHpp'>, mode: SaleMode): number {
  if (mode === 'GRATIS') return 0;
  if (mode === 'HPP') return line.unitHpp;
  return line.unitPrice;
}

export interface CartTotals { subtotal: number; discount: number; packagingFee: number; total: number }

export function cartTotals(
  lines: CartLine[],
  opts: { mode: SaleMode; orderType: OrderType; discountType: 'flat' | 'percent'; discountValue: number },
): CartTotals {
  const subtotal = lines.reduce((s, l) => s + chargedPrice(l, opts.mode) * l.qty, 0);
  let discount = 0;
  const v = Math.max(0, opts.discountValue || 0);
  if (opts.discountType === 'percent') discount = Math.round((subtotal * Math.min(100, v)) / 100);
  else discount = Math.min(subtotal, Math.round(v));
  const packagingFee = opts.orderType === 'TAKEAWAY' && lines.length > 0 ? PACKAGING_FEE : 0;
  return { subtotal, discount, packagingFee, total: Math.max(0, subtotal - discount) + packagingFee };
}

/** Same product + same note = same line. */
export function lineKey(kind: string, refId: string, note?: string): string {
  return `${kind}:${refId}:${(note ?? '').trim().toLowerCase()}`;
}

export function addToCart(lines: CartLine[], line: CartLine): CartLine[] {
  const i = lines.findIndex((l) => l.key === line.key);
  if (i === -1) return [...lines, line];
  return lines.map((l, idx) => (idx === i ? { ...l, qty: l.qty + line.qty } : l));
}
