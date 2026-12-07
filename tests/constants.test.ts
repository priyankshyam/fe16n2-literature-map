import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildDataset, contextFor, type Point } from '../src/core/dataset.ts';
import type { DataFiles } from '../src/core/validate.ts';
import { row } from './fixtures/build.ts';

const read = (n: string) => readFileSync(new URL(`../data/${n}.csv`, import.meta.url), 'utf8');
const files: DataFiles = {
  sources: read('sources'), samples: read('samples'), measurements: read('measurements'),
  debates: read('debates'), constants: read('constants'),
};
const meta = JSON.parse(readFileSync(new URL('../data/metadata.json', import.meta.url), 'utf8'));
const built = buildDataset(files, meta);
assert.ok(built.ok, built.ok ? '' : built.message);
const ds = built.value;

// A stand-in point (not data) to ask which constants an extrapolated value would use.
const probe = (basis: 'extrapolated' | 'computed'): Point => ({
  measurement: row('measurements', { basis }) as Point['measurement'],
  sample: row('samples', {}) as Point['sample'],
  source: ds.sources[0], property: 'Ms', qualifier: '=', value: 1, valueMax: null, uncMinus: null, uncPlus: null,
  unit: 'A m2/kg', basis, year: null, debateIds: [],
});

const close = (a: number, e: number) => assert.ok(Math.abs(a - e) <= 1e-9 * Math.abs(e), `${a} vs ${e}`);

test('every constant the conversions need is in data/constants.csv, with a source', () => {
  const names = ds.constants.map((c) => c.name).sort();
  assert.deepEqual(names, ['alpha2_lattice_a', 'alpha2_lattice_c', 'atomic_mass_Fe', 'atomic_mass_N', 'avogadro', 'bohr_magneton']);
  for (const c of ds.constants) assert.ok(ds.sources.some((s) => s.id === c.source_id), `${c.name} has no source`);
});

test('the real constants give the α″ density 7.4356 g/cm³ from Jack (1951), with the working named', () => {
  const c = contextFor(probe('extrapolated'), ds);
  assert.ok(c.alpha2Density, 'α″ density should be available');
  close(c.alpha2Density.value, 7.435629773396585);
  assert.match(c.alpha2Density.label, /a = 5\.72 Å and c = 6\.29 Å \(Jack 1951, p\. 216/);
  close(c.molarMass!.value, 921.534);
  assert.equal(c.avogadro!.value, 6.02214076e23);
  assert.equal(c.bohrMagneton!.value, 9.2740100657e-24);
});

test('standards-body sources link to their page', () => {
  const codata = ds.sources.find((s) => s.id === 'codata2022');
  assert.equal(codata?.type, 'standard');
  assert.equal(codata?.url, 'https://www.physics.nist.gov/cuu/pdf/wall_2022.pdf');
});
