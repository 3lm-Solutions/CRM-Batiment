/**
 * CSV for Excel (French settings): `;` separator, UTF-8 BOM so accents open correctly,
 * CRLF line ends. Cells starting with = + - @ are prefixed with ' (no formula injection).
 */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  // an object would give « [object Object] »: written as JSON instead
  let s =
    value instanceof Date
      ? value.toISOString()
      : typeof value === 'string' ||
          typeof value === 'number' ||
          typeof value === 'boolean' ||
          typeof value === 'bigint'
        ? String(value)
        : (JSON.stringify(value) ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers, ...rows].map((r) => r.map(csvCell).join(';'));
  return '﻿' + lines.join('\r\n') + '\r\n';
}

/** dd/mm/yyyy in Paris time ('' when empty): Excel reads it as a date. */
export function dateFr(d: Date | null | undefined): string {
  return d ? d.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' }) : '';
}

/** Decimal with a comma, as Excel expects in French. */
export function nombreFr(n: number | null | undefined): string {
  return n === null || n === undefined ? '' : String(n).replace('.', ',');
}
