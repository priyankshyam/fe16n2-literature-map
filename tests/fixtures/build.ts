// Helpers for building small test datasets in code. Test data only: every value is invented.
import { toCsv } from '../../src/core/csv.ts';
import { COLUMNS, type TableName } from '../../src/core/schema.ts';
import type { DataFiles } from '../../src/core/validate.ts';

export type Rows = Record<TableName, Record<string, string>[]>;

const blank = (t: TableName) => Object.fromEntries(COLUMNS[t].map((c) => [c, ''])) as Record<string, string>;

/** A full row for table `t`: every column present, blank unless filled. */
export const row = (t: TableName, fill: Record<string, string>) => ({ ...blank(t), ...fill });

export function toFiles(r: Rows): DataFiles {
  const out = {} as DataFiles;
  for (const t of Object.keys(COLUMNS) as TableName[]) out[t] = toCsv([...COLUMNS[t]], r[t]);
  return out;
}
