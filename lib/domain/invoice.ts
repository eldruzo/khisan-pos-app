import { format } from 'date-fns';

/** INV-yyMMdd-#### with a daily running number based on existing ids. */
export function nextInvoiceId(existingIds: string[], now: Date = new Date()): string {
  const prefix = `INV-${format(now, 'yyMMdd')}-`;
  let max = 0;
  for (const id of existingIds) {
    if (id.startsWith(prefix)) {
      const n = parseInt(id.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > max) max = n;
    }
  }
  return prefix + String(max + 1).padStart(4, '0');
}
