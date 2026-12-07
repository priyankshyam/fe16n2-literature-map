/**
 * Data validator: checks the five CSV files against the rules in docs/schema.md.
 * Runs in the test suite, from the command line (`npm run validate`) and on every pull request.
 * Reports every problem it finds, each with the file, line and column, so a contributor can fix
 * them all at once.
 */
import { parseCsv } from './csv.ts';
import * as S from './schema.ts';
import type { TableName } from './schema.ts';

export interface DataFiles {
  sources: string;
  samples: string;
  measurements: string;
  debates: string;
  constants: string;
}

export interface Issue {
  file: string;
  line: number;
  column?: string;
  message: string;
}

type Table = { rows: Record<string, string>[]; lines: number[] };

const FIXED: Record<TableName, Record<string, readonly string[]>> = {
  sources: { source_type: S.SOURCE_TYPES, version_read: S.VERSIONS_READ },
  samples: {
    category: S.CATEGORIES, sample_form: S.SAMPLE_FORMS, synthesis_route: S.SYNTHESIS_ROUTES,
    alpha2_fraction_unit: S.FRACTION_UNITS,
  },
  measurements: {
    property: S.PROPERTIES, value_qualifier: S.QUALIFIERS, field_direction: S.FIELD_DIRECTIONS,
    method: S.METHODS, basis: S.BASES, sample_density_unit: S.DENSITY_UNITS,
  },
  debates: { entry_type: S.ENTRY_TYPES },
  constants: {},
};

const REQUIRED: Record<TableName, readonly string[]> = {
  sources: ['source_id', 'source_type', 'identifier', 'version_read'],
  samples: ['sample_id', 'source_id', 'category', 'sample_form'],
  measurements: [
    'measurement_id', 'sample_id', 'property', 'value_qualifier', 'value', 'unit', 'field_direction', 'method',
    'basis', 'location', 'digitised',
  ],
  debates: ['debate_id', 'debate_topic', 'entry_order', 'entry_type', 'source_id', 'location', 'statement'],
  constants: ['name', 'applies_to', 'value', 'unit', 'source_id', 'location'],
};

const NUMERIC: Record<TableName, readonly string[]> = {
  sources: ['year'],
  samples: ['alpha2_fraction'],
  measurements: ['value', 'value_max', 'uncertainty_minus', 'uncertainty_plus', 'temperature_K', 'sample_density'],
  debates: ['entry_order'],
  constants: ['value'],
};

const UNIQUE: Partial<Record<TableName, string>> = {
  sources: 'source_id', samples: 'sample_id', measurements: 'measurement_id', constants: 'name',
};

/** A plain decimal number with a decimal point; no commas, no "Infinity". */
const NUMBER = /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/;
const DOI = /^10\.\d{4,9}\/\S+$/;
const PATENT = [/^[A-Z]{2}\s?\d{4}\/?\d+\s?[A-Z]\d?$/, /^[A-Z]{2}\d+[A-Z]\d?$/];

export function validateData(files: DataFiles): Issue[] {
  const issues: Issue[] = [];
  const tables: Partial<Record<TableName, Table>> = {};

  // 1. Parse each file and check its header.
  for (const name of Object.keys(S.COLUMNS) as TableName[]) {
    const file = `${name}.csv`;
    const parsed = parseCsv(files[name]);
    if (!parsed.ok) {
      const m = /^Line (\d+)/.exec(parsed.message);
      issues.push({ file, line: m ? Number(m[1]) : 1, message: parsed.message });
      continue;
    }
    const expected = S.COLUMNS[name];
    if (parsed.value.header.join(',') !== expected.join(',')) {
      issues.push({ file, line: 1, message: `The header must be exactly: ${expected.join(',')}` });
      continue;
    }
    tables[name] = { rows: parsed.value.rows, lines: parsed.value.lines };
  }

  // Reference sets; undefined when the target file could not be read (its own issue is already reported).
  const ids = (t: TableName, col: string) => (tables[t] ? new Set(tables[t].rows.map((r) => r[col])) : undefined);
  const sourceIds = ids('sources', 'source_id');
  const sampleIds = ids('samples', 'sample_id');
  const measurementIds = ids('measurements', 'measurement_id');
  const sampleCategory = new Map((tables.samples?.rows ?? []).map((r) => [r.sample_id, r.category]));

  // 2. Row-by-row checks.
  for (const name of Object.keys(S.COLUMNS) as TableName[]) {
    const table = tables[name];
    if (!table) continue;
    const file = `${name}.csv`;
    const seen = new Set<string>();
    table.rows.forEach((r, i) => {
      const line = table.lines[i];
      const add = (message: string, column?: string) => issues.push({ file, line, column, message });
      const filled = (c: string) => r[c] !== '';

      for (const c of REQUIRED[name]) if (!filled(c)) add(`"${c}" is required but empty.`, c);

      for (const [c, list] of Object.entries(FIXED[name])) {
        if (filled(c) && !list.includes(r[c])) {
          add(`"${r[c]}" is not in the list for "${c}". Allowed: ${list.join(', ')}.`, c);
        }
      }

      for (const c of NUMERIC[name]) {
        if (filled(c) && !NUMBER.test(r[c])) {
          add(`"${r[c]}" in "${c}" is not a number. Use a decimal point (2.5, not 2,5) and digits only.`, c);
        }
      }

      const key = UNIQUE[name];
      if (key && filled(key)) {
        if (seen.has(r[key])) add(`Duplicate ${key} "${r[key]}".`, key);
        seen.add(r[key]);
      }

      const ref = (c: string, known: Set<string> | undefined, what: string) => {
        if (known && filled(c) && !known.has(r[c])) add(`Unknown ${what} "${r[c]}" in "${c}".`, c);
      };

      if (name === 'sources' && filled('identifier')) {
        if (r.source_type === 'doi' && !DOI.test(r.identifier)) {
          add(`"${r.identifier}" is not a DOI. Write it as 10.xxxx/..., without https://doi.org/.`, 'identifier');
        }
        if (r.source_type === 'patent' && !PATENT.some((p) => p.test(r.identifier))) {
          add(`"${r.identifier}" is not a patent number (e.g. WO 2015/193295 A1).`, 'identifier');
        }
        if (r.source_type === 'standard' && !/^https:\/\/\S+$/.test(r.identifier)) {
          add(`"${r.identifier}" is not a URL. A standard is identified by the https:// address of its table.`, 'identifier');
        }
      }

      if (name === 'samples') {
        ref('source_id', sourceIds, 'source');
        ref('same_as_sample_id', sampleIds, 'sample');
        const parts = ['alpha2_fraction', 'alpha2_fraction_unit', 'alpha2_fraction_method', 'alpha2_fraction_location'];
        const n = parts.filter(filled).length;
        if (n > 0 && n < parts.length) {
          add(`The α″ fraction is partly filled: give all of ${parts.join(', ')}, or none.`, parts.find((c) => !filled(c)));
        }
      }

      if (name === 'measurements') {
        ref('sample_id', sampleIds, 'sample');
        if (filled('property') && filled('unit') && (S.PROPERTIES as readonly string[]).includes(r.property)) {
          const units = S.UNITS_BY_PROPERTY[r.property as S.Property];
          if (!units.includes(r.unit)) add(`"${r.unit}" is not a unit for ${r.property}. Allowed: ${units.join(', ')}.`, 'unit');
        }
        if (r.value_qualifier === 'range' && !filled('value_max')) {
          add('A range needs "value_max" (the upper end).', 'value_max');
        } else if (r.value_qualifier !== 'range' && filled('value_max')) {
          add('"value_max" is only used with the qualifier "range".', 'value_max');
        } else if (r.value_qualifier === 'range' && NUMBER.test(r.value) && NUMBER.test(r.value_max)) {
          if (Number(r.value_max) < Number(r.value)) add('"value_max" is smaller than "value".', 'value_max');
        }
        const dens = ['sample_density', 'sample_density_unit', 'sample_density_location'];
        const d = dens.filter(filled).length;
        if (d > 0 && d < dens.length) {
          add(`The sample density is partly filled: give all of ${dens.join(', ')}, or none.`, dens.find((c) => !filled(c)));
        }
        if (filled('digitised') && r.digitised !== 'true' && r.digitised !== 'false') {
          add(`"digitised" must be true or false, not "${r.digitised}".`, 'digitised');
        }
        const cat = sampleCategory.get(r.sample_id);
        if (r.basis === 'computed' && cat && cat !== 'computational') {
          add('Basis "computed" is only allowed on samples with category "computational".', 'basis');
        }
      }

      if (name === 'debates') {
        ref('source_id', sourceIds, 'source');
        if (measurementIds && filled('measurement_ids')) {
          for (const id of r.measurement_ids.split(';').map((x) => x.trim())) {
            if (!measurementIds.has(id)) add(`Unknown measurement "${id}" in "measurement_ids".`, 'measurement_ids');
          }
        }
      }

      if (name === 'constants') ref('source_id', sourceIds, 'source');
    });
  }
  return issues;
}

export function formatIssue(i: Issue): string {
  return `${i.file}:${i.line}${i.column ? ` [${i.column}]` : ''}: ${i.message}`;
}
