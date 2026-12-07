import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDataset, contextFor, loadDataset, type Dataset, type Point } from '../src/core/dataset.ts';
import { convertValue } from '../src/core/convert.ts';
import { toFiles } from './fixtures/build.ts';
import { datasetRows, TEST_METADATA } from './fixtures/dataset.ts';

function built(rows = datasetRows()): Dataset {
  const r = buildDataset(toFiles(rows), TEST_METADATA);
  assert.ok(r.ok, r.ok ? '' : r.message);
  return r.value;
}
const point = (ds: Dataset, id: string): Point => {
  const p = ds.points.find((x) => x.measurement.measurement_id === id);
  assert.ok(p, `no point ${id}`);
  return p;
};
const close = (a: number, e: number) => assert.ok(Math.abs(a - e) <= 1e-9 * Math.abs(e), `${a} vs ${e}`);

test('each measurement becomes one point joined to its sample and source', () => {
  const ds = built();
  assert.equal(ds.points.length, 5);
  const p = point(ds, 'm1');
  assert.equal(p.sample.sample_id, 'f1');
  assert.equal(p.source.id, 'film2099');
  assert.equal(p.year, 2099);
  assert.equal(p.property, 'Ms');
  assert.equal(p.value, 2.5);
  assert.equal(p.uncMinus, 0.1);
  assert.equal(p.uncPlus, 0.2);
  assert.equal(p.valueMax, null);
  assert.equal(point(ds, 'm2').valueMax, 0.8);
  assert.equal(point(ds, 'm2').qualifier, 'range');
});

test('debateIds lists the debates that cite the measurement', () => {
  const ds = built();
  assert.deepEqual(point(ds, 'm1').debateIds, ['d1']);
  assert.deepEqual(point(ds, 'm4').debateIds, ['d1']);
  assert.deepEqual(point(ds, 'm5').debateIds, []);
});

test('links: DOI to doi.org, WO patent to WIPO Patentscope', () => {
  const ds = built();
  assert.equal(ds.sources.find((s) => s.id === 'film2099')?.url, 'https://doi.org/10.9999/film');
  assert.equal(ds.sources.find((s) => s.id === 'pat2096')?.url, 'https://patentscope.wipo.int/search/en/detail.jsf?docId=WO2015193295');
});

test('a dataset that fails the data check is refused, with the checker’s message', () => {
  const rows = datasetRows();
  rows.measurements[0].unit = 'Tesla';
  const r = buildDataset(toFiles(rows), TEST_METADATA);
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.message, /Tesla/);
});

test('contextFor: extrapolated point gets the α″ density computed from the lattice parameters, with its working', () => {
  const ds = built();
  const c = contextFor(point(ds, 'm4'), ds);
  assert.equal(c.basis, 'extrapolated');
  assert.ok(c.alpha2Density);
  close(c.alpha2Density.value, 7.435629773396585);
  assert.match(c.alpha2Density.label, /5\.72/);
  assert.match(c.alpha2Density.label, /6\.29/);
  assert.match(c.alpha2Density.label, /Crystal 2095/);
  close(c.molarMass!.value, 921.534);
  assert.equal(c.avogadro!.value, 6.02214076e23);
  assert.equal(c.sampleDensity, undefined);
});

test('contextFor: measured point gets the paper’s own density, with its location', () => {
  const ds = built();
  const c = contextFor(point(ds, 'm3'), ds);
  assert.equal(c.sampleDensity?.value, 7.0);
  assert.match(c.sampleDensity!.label, /Powders 2098/);
  assert.match(c.sampleDensity!.label, /p\. 2/);
});

test('contextFor: no lattice parameters → no α″ density (never a guess)', () => {
  const rows = datasetRows();
  rows.constants = rows.constants.filter((c) => !c.name.startsWith('alpha2_lattice'));
  const ds = built(rows);
  const c = contextFor(point(ds, 'm4'), ds);
  assert.equal(c.alpha2Density, undefined);
  assert.ok(c.molarMass, 'molar mass still available from the atomic masses');
});

test('contextFor: a lattice parameter in an unexpected unit is not used', () => {
  const rows = datasetRows();
  rows.constants[0].unit = 'nm';
  const ds = built(rows);
  assert.equal(contextFor(point(ds, 'm4'), ds).alpha2Density, undefined);
});

test('the pieces work together: an extrapolated emu/g value converts to tesla', () => {
  const ds = built();
  const p = point(ds, 'm4');
  const r = convertValue(p.value, p.property, p.unit, 'T', contextFor(p, ds));
  assert.ok(r.ok);
  if (r.ok) close(r.value, (230 * 7.435629773396585 * 4e-7 * Math.PI * 1000));
});

test('loadDataset fetches the five files and metadata relative to a base URL', async () => {
  const files = toFiles(datasetRows());
  const requested: string[] = [];
  const fakeFetch = async (url: string) => {
    requested.push(url);
    const name = url.split('/').pop()!;
    const body = name === 'metadata.json' ? JSON.stringify(TEST_METADATA) : files[name.replace('.csv', '') as keyof typeof files];
    return { ok: body !== undefined, status: body === undefined ? 404 : 200, text: async () => body ?? '' };
  };
  const r = await loadDataset('data/', fakeFetch);
  assert.ok(r.ok, r.ok ? '' : r.message);
  assert.equal(r.value.points.length, 5);
  assert.equal(r.value.metadata.data_version, '0.0.0-test');
  assert.ok(requested.includes('data/measurements.csv'));
});

test('loadDataset reports a missing file instead of failing silently', async () => {
  const r = await loadDataset('data/', async () => ({ ok: false, status: 404, text: async () => '' }));
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.message, /404/);
});
