import type { StockUnit } from '../types';

const BASE: Record<StockUnit, { base: string; factor: number }> = {
  kg: { base: 'mass', factor: 1000 },
  gram: { base: 'mass', factor: 1 },
  liter: { base: 'vol', factor: 1000 },
  ml: { base: 'vol', factor: 1 },
  pcs: { base: 'pcs', factor: 1 },
  butir: { base: 'butir', factor: 1 },
  botol: { base: 'botol', factor: 1 },
};

export const ALL_UNITS: StockUnit[] = ['kg', 'gram', 'liter', 'ml', 'pcs', 'butir', 'botol'];

export const UNIT_LABEL: Record<StockUnit, string> = {
  kg: 'kilogram (kg)', gram: 'gram (g)', liter: 'liter (L)', ml: 'mililiter (ml)', pcs: 'pcs', butir: 'butir', botol: 'botol',
};

export function compatibleUnits(unit: StockUnit): StockUnit[] {
  return ALL_UNITS.filter((u) => BASE[u].base === BASE[unit].base);
}

export function isCompatible(a: StockUnit, b: StockUnit): boolean {
  return BASE[a].base === BASE[b].base;
}

/** Convert an amount from one unit to another compatible unit. */
export function convert(amount: number, from: StockUnit, to: StockUnit): number {
  if (!isCompatible(from, to)) throw new Error(`Satuan ${from} tidak bisa dikonversi ke ${to}`);
  return (amount * BASE[from].factor) / BASE[to].factor;
}

/** Smallest unit for showing per-unit cost (Rp/gram, Rp/ml). */
export function smallUnit(unit: StockUnit): StockUnit {
  if (unit === 'kg') return 'gram';
  if (unit === 'liter') return 'ml';
  return unit;
}
