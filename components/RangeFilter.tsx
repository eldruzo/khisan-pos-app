'use client';
import { quickRange, type QuickRange } from '@/lib/domain/period';
import { Input } from './ui/Field';
import { FilterItem } from './ui/Filters';
import { Chip } from './ui/Filters';

export function RangeFilter({ from, to, onChange, quick = true }: { from: string; to: string; onChange: (from: string, to: string) => void; quick?: boolean }) {
  const isQ = (r: QuickRange) => { const [f, t] = quickRange(r); return f === from && t === to; };
  return (
    <>
      {quick && (
        <div className="flex w-full flex-wrap gap-2">
          {([['today', 'Hari ini'], ['7days', '7 hari'], ['month', 'Bulan ini'], ['all', 'Semua']] as [QuickRange, string][]).map(([r, l]) => (
            <Chip key={r} active={isQ(r)} onClick={() => { const [f, t] = quickRange(r); onChange(f, t); }}>{l}</Chip>
          ))}
        </div>
      )}
      <FilterItem label="Dari tanggal" htmlFor="r-from"><Input id="r-from" type="date" value={from} max={to || undefined} onChange={(e) => onChange(e.target.value, to)} /></FilterItem>
      <FilterItem label="Sampai tanggal" htmlFor="r-to"><Input id="r-to" type="date" value={to} min={from || undefined} onChange={(e) => onChange(from, e.target.value)} /></FilterItem>
    </>
  );
}
