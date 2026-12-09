import { dayKey } from '../format';

export type QuickRange = 'today' | '7days' | 'month' | 'all';

/** Returns [from, to] yyyy-MM-dd (inclusive), or ['', ''] for all. */
export function quickRange(r: QuickRange, now = new Date()): [string, string] {
  if (r === 'all') return ['', ''];
  const to = dayKey(now);
  if (r === 'today') return [to, to];
  if (r === '7days') { const d = new Date(now); d.setDate(d.getDate() - 6); return [dayKey(d), to]; }
  const d = new Date(now.getFullYear(), now.getMonth(), 1);
  return [dayKey(d), to];
}

export function inRange(iso: string, from: string, to: string): boolean {
  const k = dayKey(iso);
  if (from && k < from) return false;
  if (to && k > to) return false;
  return true;
}
