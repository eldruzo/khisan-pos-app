import type { MenuItem, RecipeLine, StockItem } from '../types';
import { convert } from './units';

export function lineCost(line: RecipeLine, stock: StockItem | undefined): number {
  if (!stock) return 0;
  return convert(line.amount, line.unit, stock.unit) * stock.pricePerUnit;
}

export function computeHpp(recipe: RecipeLine[], stocks: StockItem[]): number {
  const map = new Map(stocks.map((s) => [s.id, s]));
  return Math.round(recipe.reduce((sum, l) => sum + lineCost(l, map.get(l.stockId)), 0));
}

export function menuHpp(menu: MenuItem, stocks: StockItem[]): number {
  return computeHpp(menu.recipe, stocks);
}

/** Ingredient need for qty portions, in each stock item's own unit. */
export function ingredientNeeds(menu: MenuItem, qty: number): { stockId: string; amount: number; unit: RecipeLine['unit'] }[] {
  return menu.recipe.map((l) => ({ stockId: l.stockId, amount: l.amount * qty, unit: l.unit }));
}

/** How many portions current stock can make (Infinity when recipe is empty). */
export function maxPortions(menu: MenuItem, stocks: StockItem[]): number {
  if (menu.recipe.length === 0) return Infinity;
  const map = new Map(stocks.map((s) => [s.id, s]));
  let max = Infinity;
  for (const l of menu.recipe) {
    const s = map.get(l.stockId);
    if (!s) return 0;
    const per = convert(l.amount, l.unit, s.unit);
    if (per <= 0) continue;
    max = Math.min(max, Math.floor((s.qty + 1e-9) / per));
  }
  return max;
}
