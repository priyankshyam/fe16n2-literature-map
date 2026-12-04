/**
 * CSV reader and writer following RFC 4180 (https://www.rfc-editor.org/rfc/rfc4180):
 * cells are separated by commas; a cell that contains a comma, a double quote or a
 * line break is wrapped in double quotes, and a double quote inside it is written twice.
 * Also accepts what spreadsheet programs write: a byte-order mark, CRLF line endings, blank lines
 * and rows whose cells are all empty (",,,"), which are skipped.
 */
import { type Result, ok, fail } from './result.ts';

/** `lines[i]` is the line in the file where `rows[i]` starts (for error messages). */
export type CsvTable = { header: string[]; rows: Record<string, string>[]; lines: number[] };

type RawRecord = { cells: string[]; line: number };

export function parseCsv(text: string): Result<CsvTable> {
  if (text.startsWith('﻿')) text = text.slice(1);
  if (text.trim() === '') return fail('The file is empty.');

  const records: RawRecord[] = [];
  let cells: string[] = [];
  let cell = '';
  let inQuotes = false;
  let line = 1; // physical line of the current character
  let recordLine = 1; // physical line where the current record started
  let quoteLine = 1; // physical line where the open quote started

  const endRecord = () => {
    cells.push(cell);
    // A blank line, or a row whose cells are all empty (spreadsheet programs add these), carries no data.
    const blank = cells.every((c) => c === '');
    if (!blank) records.push({ cells, line: recordLine });
    cells = [];
    cell = '';
  };

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        if (c === '\n') line++;
        cell += c;
      }
      continue;
    }
    if (c === '"' && cell === '') {
      inQuotes = true;
      quoteLine = line;
    } else if (c === ',') {
      cells.push(cell);
      cell = '';
    } else if (c === '\r' || c === '\n') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      endRecord();
      line++;
      recordLine = line;
    } else {
      cell += c;
    }
  }
  if (inQuotes) return fail(`Line ${quoteLine}: a quoted cell is never closed (missing ").`);
  if (cell !== '' || cells.length > 0) endRecord();

  const [head, ...body] = records;
  if (!head) return fail('The file is empty.');
  if (head.cells.length === 1 && head.cells[0].includes(';')) {
    return fail(
      'Line 1: the header uses semicolons instead of commas. Excel does this in Danish and some other ' +
        'language settings. Save the file with comma separators (for example from Google Sheets, or by ' +
        'changing the list separator in your system settings).',
    );
  }
  const header = head.cells;
  const seen = new Set<string>();
  for (const name of header) {
    if (seen.has(name)) return fail(`Line 1: the column name "${name}" appears twice.`);
    seen.add(name);
  }

  const rows: Record<string, string>[] = [];
  const lines: number[] = [];
  for (const rec of body) {
    if (rec.cells.length !== header.length) {
      return fail(`Line ${rec.line}: expected ${header.length} cells, found ${rec.cells.length}.`);
    }
    const row: Record<string, string> = {};
    header.forEach((name, k) => (row[name] = rec.cells[k]));
    rows.push(row);
    lines.push(rec.line);
  }
  return ok({ header, rows, lines });
}

function quote(cell: string): string {
  return /[",\r\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell;
}

export function toCsv(header: string[], rows: Record<string, string>[]): string {
  const lines = [header.map(quote).join(',')];
  for (const row of rows) lines.push(header.map((h) => quote(row[h] ?? '')).join(','));
  return lines.join('\n') + '\n';
}
