import { format, parseISO } from 'date-fns';
import { id as localeId } from 'date-fns/locale/id';

const rp = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

export function rupiah(n: number): string {
  const v = Math.round(n || 0);
  return (v < 0 ? '- Rp ' : 'Rp ') + rp.format(Math.abs(v));
}

export function num(n: number, digits = 2): string {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: digits }).format(n || 0);
}

export function tanggal(iso: string | Date, pattern = 'd MMM yyyy'): string {
  return format(typeof iso === 'string' ? new Date(iso) : iso, pattern, { locale: localeId });
}

export function jam(iso: string | Date): string {
  return format(typeof iso === 'string' ? new Date(iso) : iso, 'HH:mm', { locale: localeId });
}

export function tanggalJam(iso: string | Date): string {
  return `${tanggal(iso)}, ${jam(iso)} WIB`;
}

/** yyyy-MM-dd in local time */
export function dayKey(d: Date | string = new Date()): string {
  return format(typeof d === 'string' ? new Date(d) : d, 'yyyy-MM-dd');
}

export const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]!.toUpperCase()).join('') || '?';
}

export function firstName(name: string): string {
  return name.split(/\s+/)[0] ?? name;
}

export function deviceSummary(): string {
  if (typeof navigator === 'undefined') return 'Perangkat tidak dikenal';
  const ua = navigator.userAgent;
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iOS' : /Windows/i.test(ua) ? 'Windows' : /Mac/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : 'Lainnya';
  const br = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  return `${br} di ${os}`;
}

/** "1 Des 2026 s/d 9 Des 2026" from yyyy-MM-dd strings (parsed as local dates). */
export function periodeLabel(from: string, to: string): string {
  const f = from ? tanggal(parseISO(from)) : 'awal';
  const t = to ? tanggal(parseISO(to)) : 'sekarang';
  return `${f} s/d ${t}`;
}
