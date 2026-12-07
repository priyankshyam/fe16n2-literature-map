import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv } from '../src/core/csv.ts';
import { validateData, type DataFiles, type Issue } from '../src/core/validate.ts';
import { COLUMNS, type TableName } from '../src/core/schema.ts';
import { row, toFiles, type Rows } from './fixtures/build.ts';

// Each test changes one cell of this dataset and expects exactly one issue. Rows that other files
// refer to (s1, t1, doe2099) are avoided when blanking IDs, so the test isolates one rule.
// A small, fully valid dataset. Invented values for testing only, not real data.

function validRows(): Rows {
  return {
    sources: [
      row('sources', { source_id: 'doe2099', source_type: 'doi', identifier: '10.9999/example.2099', authors: 'Doe, J.', title: 'Test', venue: 'J. Ex.', year: '2099', version_read: 'published' }),
      row('sources', { source_id: 'pat1', source_type: 'patent', identifier: 'WO 2015/193295 A1', authors: 'X', title: 'P', venue: 'WIPO', year: '2015', version_read: 'published' }),
      row('sources', { source_id: 'pat2', source_type: 'patent', identifier: 'WO2015193295A1', authors: 'X', title: 'P', venue: 'WIPO', year: '2015', version_read: 'published' }),
    ],
    samples: [
      row('samples', { sample_id: 's1', source_id: 'doe2099', category: 'experimental', sample_form: 'thin film', synthesis_route: 'sputtering', alpha2_fraction: '80', alpha2_fraction_unit: 'vol%', alpha2_fraction_method: 'XRD', alpha2_fraction_location: 'p. 3' }),
      row('samples', { sample_id: 't1', source_id: 'doe2099', category: 'computational', sample_form: 'computed', synthesis_route: 'computed' }),
      row('samples', { sample_id: 's2', source_id: 'doe2099', same_as_sample_id: 's1', category: 'experimental', sample_form: 'thin film' }),
    ],
    measurements: [
      row('measurements', { measurement_id: 'm1', sample_id: 's1', property: 'Ms', value_qualifier: '=', value: '2.5', uncertainty_minus: '0.1', uncertainty_plus: '0.1', unit: 'T', temperature_K: '300', field_direction: 'in-plane', method: 'VSM', basis: 'measured', location: 'p. 4, Table 1', digitised: 'false' }),
      row('measurements', { measurement_id: 'm2', sample_id: 's1', property: 'Hc', value_qualifier: 'range', value: '0.5', value_max: '0.8', unit: 'kOe', field_direction: 'out-of-plane', method: 'VSM', basis: 'measured', location: 'p. 4', digitised: 'true' }),
      row('measurements', { measurement_id: 'm3', sample_id: 't1', property: 'Ms', value_qualifier: '=', value: '2.6', unit: 'muB/Fe', field_direction: 'n/a', method: 'DFT', basis: 'computed', location: 'Table II', digitised: 'false' }),
      row('measurements', { measurement_id: 'm4', sample_id: 's1', property: 'Ms', value_qualifier: '=', value: '200', unit: 'A m2/kg', sample_density: '7.0', sample_density_unit: 'g/cm3', sample_density_location: 'p. 2', field_direction: 'not stated', method: 'SQUID', basis: 'measured', location: 'p. 5', digitised: 'false' }),
    ],
    debates: [
      row('debates', { debate_id: 'd1', debate_topic: 'Test topic', entry_order: '1', entry_type: 'claim', source_id: 'doe2099', location: 'p. 1', measurement_ids: 'm1;m2', statement: 'Reported something.' }),
    ],
    constants: [
      row('constants', { name: 'avogadro', applies_to: 'Avogadro constant', value: '6.02214076e23', unit: '1/mol', source_id: 'doe2099', location: 'p. 1' }),
    ],
  };
}

/** Change one cell (row index is 0-based; the row sits on line index + 2 of its file). */
function withCell(t: TableName, i: number, col: string, value: string): DataFiles {
  const r = validRows();
  r[t][i][col] = value;
  return toFiles(r);
}

function expectOne(files: DataFiles, file: string, line: number, pattern: RegExp): Issue {
  const issues = validateData(files);
  assert.equal(issues.length, 1, `expected exactly one issue, got:\n${issues.map((x) => JSON.stringify(x)).join('\n')}`);
  const [issue] = issues;
  assert.equal(issue.file, file);
  assert.equal(issue.line, line);
  assert.match(issue.message, pattern);
  return issue;
}

test('the valid dataset has no issues (both written forms of a WO patent number pass)', () => {
  assert.deepEqual(validateData(toFiles(validRows())), []);
});

test('header-only files (the empty dataset) are valid', () => {
  const empty = {} as DataFiles;
  for (const t of Object.keys(COLUMNS) as TableName[]) empty[t] = COLUMNS[t].join(',') + '\n';
  assert.deepEqual(validateData(empty), []);
});

test('a file with a wrong header is reported once; references into it are not checked', () => {
  const f = toFiles(validRows());
  f.samples = f.samples.replace('sample_form', 'form');
  expectOne(f, 'samples.csv', 1, /header/i);
});

test('cell count mismatch (from the CSV reader)', () => {
  const f = toFiles(validRows());
  f.debates = f.debates.trimEnd() + ',extra\n';
  expectOne(f, 'debates.csv', 2, /expected \d+ cells/i);
});

test('fixed-list value outside its list', () => {
  const i = expectOne(withCell('samples', 0, 'sample_form', 'film'), 'samples.csv', 2, /not in the list/i);
  assert.equal(i.column, 'sample_form');
});

test('unit not allowed for the property (the owner-checkpoint case: "Tesla")', () => {
  const i = expectOne(withCell('measurements', 0, 'unit', 'Tesla'), 'measurements.csv', 2, /unit.*Ms/i);
  assert.equal(i.column, 'unit');
});

const required: Array<[TableName, number, string]> = [
  ['sources', 2, 'source_id'], ['sources', 0, 'identifier'], ['sources', 0, 'source_type'], ['sources', 0, 'version_read'],
  ['samples', 2, 'sample_id'], ['samples', 2, 'category'], ['samples', 0, 'sample_form'],
  ['measurements', 1, 'property'], ['measurements', 0, 'value_qualifier'], ['measurements', 0, 'value'],
  ['measurements', 0, 'unit'], ['measurements', 0, 'basis'], ['measurements', 0, 'location'], ['measurements', 0, 'digitised'],
  ['measurements', 0, 'field_direction'], ['measurements', 0, 'method'],
  ['debates', 0, 'debate_id'], ['debates', 0, 'entry_type'], ['debates', 0, 'location'], ['debates', 0, 'statement'],
  ['constants', 0, 'name'], ['constants', 0, 'value'], ['constants', 0, 'unit'], ['constants', 0, 'location'],
];
for (const [t, i, col] of required) {
  test(`required field blank: ${t}.${col}`, () => {
    const issue = expectOne(withCell(t, i, col, ''), `${t}.csv`, i + 2, /required/i);
    assert.equal(issue.column, col);
  });
}

test('required reference blank is reported once, as blank (not also as a broken reference)', () => {
  expectOne(withCell('measurements', 0, 'sample_id', ''), 'measurements.csv', 2, /required/i);
  expectOne(withCell('samples', 0, 'source_id', ''), 'samples.csv', 2, /required/i);
});

test('numeric fields must be finite numbers when filled (decimal comma is caught)', () => {
  expectOne(withCell('measurements', 0, 'value', '2,5'), 'measurements.csv', 2, /number/i);
  expectOne(withCell('measurements', 0, 'temperature_K', 'RT'), 'measurements.csv', 2, /number/i);
  expectOne(withCell('samples', 0, 'alpha2_fraction', 'high'), 'samples.csv', 2, /number/i);
  expectOne(withCell('constants', 0, 'value', 'Infinity'), 'constants.csv', 2, /number/i);
});

test('duplicate IDs within a file', () => {
  expectOne(withCell('samples', 2, 'sample_id', 's1'), 'samples.csv', 4, /duplicate/i);
  expectOne(withCell('measurements', 2, 'measurement_id', 'm1'), 'measurements.csv', 4, /duplicate/i);
});

test('references to missing IDs', () => {
  expectOne(withCell('samples', 0, 'source_id', 'nobody2000'), 'samples.csv', 2, /unknown source/i);
  expectOne(withCell('measurements', 0, 'sample_id', 's9'), 'measurements.csv', 2, /unknown sample/i);
  expectOne(withCell('samples', 2, 'same_as_sample_id', 's9'), 'samples.csv', 4, /unknown sample/i);
  expectOne(withCell('debates', 0, 'measurement_ids', 'm1;m9'), 'debates.csv', 2, /unknown measurement.*m9/i);
  expectOne(withCell('debates', 0, 'source_id', 'nobody2000'), 'debates.csv', 2, /unknown source/i);
  expectOne(withCell('constants', 0, 'source_id', 'nobody2000'), 'constants.csv', 2, /unknown source/i);
});

test('malformed DOI and patent number', () => {
  expectOne(withCell('sources', 0, 'identifier', 'https://doi.org/10.9999/x'), 'sources.csv', 2, /DOI/);
  expectOne(withCell('sources', 1, 'identifier', 'patent 2015'), 'sources.csv', 3, /patent number/i);
});

test('range rules', () => {
  expectOne(withCell('measurements', 0, 'value_max', '3.0'), 'measurements.csv', 2, /range/i);
  expectOne(withCell('measurements', 1, 'value_max', ''), 'measurements.csv', 3, /range/i);
  expectOne(withCell('measurements', 1, 'value_max', '0.1'), 'measurements.csv', 3, /smaller/i);
});

test('partly filled sample density', () => {
  expectOne(withCell('measurements', 3, 'sample_density_location', ''), 'measurements.csv', 5, /density/i);
  expectOne(withCell('measurements', 0, 'sample_density', '7.4'), 'measurements.csv', 2, /density/i);
});

test('partly filled α″ fraction (fraction without its unit)', () => {
  expectOne(withCell('samples', 0, 'alpha2_fraction_unit', ''), 'samples.csv', 2, /fraction/i);
});

test('digitised must be true or false', () => {
  expectOne(withCell('measurements', 0, 'digitised', 'yes'), 'measurements.csv', 2, /true or false/i);
});

test('computed basis only on computational samples', () => {
  expectOne(withCell('measurements', 0, 'basis', 'computed'), 'measurements.csv', 2, /computational/i);
});

test('issues are reported for every problem, not just the first', () => {
  const r = validRows();
  r.measurements[0].unit = 'Tesla';
  r.samples[0].sample_form = 'film';
  assert.equal(validateData(toFiles(r)).length, 2);
});

test('fixture sanity: toFiles output parses back', () => {
  const r = parseCsv(toFiles(validRows()).measurements);
  assert.ok(r.ok);
});

test('a standard (standards-body table) is identified by an https URL', () => {
  const r = validRows();
  r.sources.push(row('sources', { source_id: 'std1', source_type: 'standard', identifier: 'https://www.ciaaw.org/abridged-atomic-weights.htm', authors: 'CIAAW', title: 'T', venue: 'CIAAW', year: '2024', version_read: 'published' }));
  assert.deepEqual(validateData(toFiles(r)), []);
  r.sources[3].identifier = 'www.ciaaw.org';
  const issues = validateData(toFiles(r));
  assert.equal(issues.length, 1);
  assert.match(issues[0].message, /URL/);
});
