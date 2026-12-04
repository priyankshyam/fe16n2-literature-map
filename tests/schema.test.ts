import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCsv } from '../src/core/csv.ts';
import * as S from '../src/core/schema.ts';

const FILES = ['sources', 'samples', 'measurements', 'debates', 'constants'] as const;

for (const name of FILES) {
  test(`data/${name}.csv header matches COLUMNS.${name}`, () => {
    const text = readFileSync(new URL(`../data/${name}.csv`, import.meta.url), 'utf8');
    const r = parseCsv(text);
    assert.ok(r.ok, r.ok ? '' : r.message);
    assert.deepEqual(r.value.header, [...S.COLUMNS[name]]);
  });
}

test('every UNITS_BY_PROPERTY key is a property, and every property has units', () => {
  assert.deepEqual(Object.keys(S.UNITS_BY_PROPERTY).sort(), [...S.PROPERTIES].sort());
});

test('no fixed list or column list contains duplicates', () => {
  const lists: Record<string, readonly string[]> = {
    SOURCE_TYPES: S.SOURCE_TYPES, VERSIONS_READ: S.VERSIONS_READ, CATEGORIES: S.CATEGORIES,
    SAMPLE_FORMS: S.SAMPLE_FORMS, SYNTHESIS_ROUTES: S.SYNTHESIS_ROUTES, PROPERTIES: S.PROPERTIES,
    QUALIFIERS: S.QUALIFIERS, FIELD_DIRECTIONS: S.FIELD_DIRECTIONS, METHODS: S.METHODS,
    BASES: S.BASES, ENTRY_TYPES: S.ENTRY_TYPES, FRACTION_UNITS: S.FRACTION_UNITS,
    ...Object.fromEntries(Object.entries(S.UNITS_BY_PROPERTY).map(([k, v]) => [`units ${k}`, v])),
    ...Object.fromEntries(FILES.map((f) => [`columns ${f}`, S.COLUMNS[f]])),
  };
  for (const [name, list] of Object.entries(lists)) {
    assert.equal(new Set(list).size, list.length, `${name} has a duplicate`);
  }
});

test('metadata.json has the three version fields', () => {
  const m: S.Metadata = JSON.parse(readFileSync(new URL('../data/metadata.json', import.meta.url), 'utf8'));
  assert.match(m.data_version, /^\d+\.\d+\.\d+$/);
  assert.match(m.schema_version, /^\d+\.\d+\.\d+$/);
  assert.equal(typeof m.last_updated, 'string');
});

test('owner decision 2026-12-04: SI units are the default display units and listed first', () => {
  assert.deepEqual(S.DEFAULT_DISPLAY_UNIT, { Ms: 'A m2/kg', Hc: 'kA/m', BHmax: 'kJ/m3', K1: 'J/m3', Ku: 'J/m3' });
  for (const p of S.PROPERTIES) {
    assert.equal(S.UNITS_BY_PROPERTY[p][0], S.DEFAULT_DISPLAY_UNIT[p], `${p}: SI unit should be listed first`);
  }
});

test('owner decisions 2026-12-04: gas nitriding split in two, nanoparticles a form of their own', () => {
  assert.ok(S.SYNTHESIS_ROUTES.includes('gas nitriding (austenite, quench, temper)'));
  assert.ok(S.SYNTHESIS_ROUTES.includes('gas nitriding (low-temperature, direct)'));
  assert.ok(!(S.SYNTHESIS_ROUTES as readonly string[]).includes('gas nitriding'));
  assert.ok(S.SAMPLE_FORMS.includes('nanoparticles'));
});
