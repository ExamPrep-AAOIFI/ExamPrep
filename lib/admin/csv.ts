/*
 * CSV for the admin exports. Cells that a spreadsheet would read as a
 * formula (starting with =, +, -, @, a tab or a carriage return) get a
 * leading apostrophe, so opening the file can never run anything.
 */

const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(value: unknown): string {
  let text = value == null ? "" : value instanceof Date ? value.toISOString() : String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) || text !== text.trim() ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  // The BOM makes Excel read the file as UTF-8 (Arabic, accents).
  return "﻿" + [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
