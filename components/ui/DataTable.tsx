'use client';
import type { ReactNode } from 'react';
import { cn } from './cn';

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T, index: number) => ReactNode;
  align?: 'left' | 'right' | 'center';
  className?: string;
  /** shown big at the top of the mobile card */
  primary?: boolean;
  /** hide in mobile card */
  mobileHidden?: boolean;
}

export function DataTable<T>({ rows, columns, rowKey, onRowClick, footer, empty, caption, expanded }: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  footer?: { label: ReactNode; cells: Record<string, ReactNode> };
  empty?: ReactNode;
  caption?: string;
  /** optional expanded content below a row */
  expanded?: (row: T) => ReactNode | null;
}) {
  if (rows.length === 0) return <>{empty}</>;
  const align = (a?: string) => (a === 'right' ? 'text-right' : a === 'center' ? 'text-center' : 'text-left');
  return (
    <>
      {/* desktop */}
      <div className="relative hidden md:block overflow-x-auto scroll-thin">
        <table className="w-full border-collapse text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="sticky top-0 z-[1] bg-surface-2">
            <tr>
              {columns.map((c) => (
                <th key={c.key} scope="col" className={cn('px-4 py-2.5 text-xs font-semibold text-muted whitespace-nowrap', align(c.align), c.className)}>{c.header}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const ex = expanded?.(r);
              return (
                <FragmentRow key={rowKey(r)}>
                  <tr
                    onClick={onRowClick ? () => onRowClick(r) : undefined}
                    className={cn('border-t border-line transition-colors', onRowClick && 'cursor-pointer hover:bg-surface-2/70')}
                  >
                    {columns.map((c) => (
                      <td key={c.key} className={cn('px-4 py-3 align-middle', align(c.align), c.align === 'right' && 'num whitespace-nowrap', c.className)}>{c.cell(r, i)}</td>
                    ))}
                  </tr>
                  {ex && (
                    <tr className="bg-surface-2/50"><td colSpan={columns.length} className="px-4 py-3">{ex}</td></tr>
                  )}
                </FragmentRow>
              );
            })}
          </tbody>
          {footer && (
            <tfoot>
              <tr className="border-t-2 border-line-strong bg-surface-2/60 font-bold">
                {columns.map((c, idx) => (
                  <td key={c.key} className={cn('px-4 py-3', align(c.align), c.align === 'right' && 'num whitespace-nowrap')}>
                    {idx === 0 && !(c.key in footer.cells) ? footer.label : footer.cells[c.key] ?? ''}
                  </td>
                ))}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {/* mobile */}
      <ul className="md:hidden divide-y divide-line">
        {rows.map((r, i) => {
          const primary = columns.filter((c) => c.primary);
          const rest = columns.filter((c) => !c.primary && !c.mobileHidden);
          const ex = expanded?.(r);
          return (
            <li key={rowKey(r)} className={cn('px-4 py-3', onRowClick && 'cursor-pointer active:bg-surface-2')} onClick={onRowClick ? () => onRowClick(r) : undefined}>
              {primary.map((c) => <div key={c.key} className="mb-1.5 font-semibold">{c.cell(r, i)}</div>)}
              <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
                {rest.map((c) => (
                  <div key={c.key} className="min-w-0">
                    <dt className="text-xs text-muted">{c.header}</dt>
                    <dd className={cn('min-w-0 break-words', c.align === 'right' && 'num')}>{c.cell(r, i)}</dd>
                  </div>
                ))}
              </dl>
              {ex && <div className="mt-2">{ex}</div>}
            </li>
          );
        })}
        {footer && (
          <li className="px-4 py-3 bg-surface-2/60">
            <p className="mb-1 font-bold">{footer.label}</p>
            <dl className="grid grid-cols-2 gap-2 text-sm">
              {columns.filter((c) => footer.cells[c.key] !== undefined).map((c) => (
                <div key={c.key}><dt className="text-xs text-muted">{c.header}</dt><dd className="num font-bold">{footer.cells[c.key]}</dd></div>
              ))}
            </dl>
          </li>
        )}
      </ul>
    </>
  );
}

function FragmentRow({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
