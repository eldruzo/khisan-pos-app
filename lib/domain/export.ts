export function escapeHtml(s: string | number): string {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface XlsSpec {
  title: string;
  subtitle?: string;
  headers: string[];
  rows: (string | number)[][];
  footer?: (string | number)[][];
}

/** Excel-readable .xls (HTML table with Excel MIME and UTF-8 BOM). */
export function buildXls(spec: XlsSpec): string {
  const th = spec.headers.map((h) => `<th style="background:#e0e4f5;border:1px solid #94a3b8;padding:6px;text-align:left">${escapeHtml(h)}</th>`).join('');
  // Numbers carry x:num so Excel reads the value regardless of the PC's decimal separator,
  // and decimals keep a format that shows them (24,73 kg) instead of rounding to 25.
  const cell = (c: string | number, bold: boolean) => {
    const base = `border:1px solid #cbd5e1;padding:5px;${bold ? 'font-weight:bold;' : ''}`;
    if (typeof c !== 'number' || !Number.isFinite(c)) return `<td style="${base}">${escapeHtml(c)}</td>`;
    const fmt = Number.isInteger(c) ? '\\#\\,\\#\\#0' : '\\#\\,\\#\\#0\\.\\#\\#\\#';
    return `<td x:num="${c}" style="${base}text-align:right;mso-number-format:${fmt};">${c}</td>`;
  };
  const tr = (r: (string | number)[], bold = false) => `<tr>${r.map((c) => cell(c, bold)).join('')}</tr>`;
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"/></head><body>
<h3>${escapeHtml(spec.title)}</h3>${spec.subtitle ? `<p>${escapeHtml(spec.subtitle)}</p>` : ''}
<table style="border-collapse:collapse;font-family:Arial;font-size:12px"><thead><tr>${th}</tr></thead><tbody>
${spec.rows.map((r) => tr(r)).join('\n')}
${(spec.footer ?? []).map((r) => tr(r, true)).join('\n')}
</tbody></table></body></html>`;
}

export function downloadXls(spec: XlsSpec, filename: string) {
  download(new Blob(['﻿', buildXls(spec)], { type: 'application/vnd.ms-excel;charset=utf-8;' }), filename);
}

export function csvCell(v: string | number): string {
  const s = String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function buildCsv(headers: string[], rows: (string | number)[][]): string {
  return [headers, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
}

export function downloadCsv(headers: string[], rows: (string | number)[][], filename: string) {
  download(new Blob(['﻿', buildCsv(headers, rows)], { type: 'text/csv;charset=utf-8;' }), filename);
}

export function downloadJson(data: unknown, filename: string) {
  download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), filename);
}
