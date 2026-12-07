import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDataset, type Point } from '../src/core/dataset.ts';
import { applyFilters, filterSummary, DEFAULT_FILTERS, type FilterState } from '../src/core/filters.ts';
import { toFiles } from './fixtures/build.ts';
import { datasetRows, TEST_METADATA } from './fixtures/dataset.ts';

const r = buildDataset(toFiles(datasetRows()), TEST_METADATA);
assert.ok(r.ok);
const points = r.value.points;
const ids = (ps: Point[]) => ps.map((p) => p.measurement.measurement_id).sort();
const run = (f: Partial<FilterState>) => ids(applyFilters(points, { ...DEFAULT_FILTERS, showTheory: true, ...f }));

test('default filters hide theory (computed) points and nothing else', () => {
  assert.deepEqual(ids(applyFilters(points, DEFAULT_FILTERS)), ['m1', 'm2', 'm3', 'm4']);
});

test('showTheory brings computed points back', () => {
  assert.deepEqual(run({}), ['m1', 'm2', 'm3', 'm4', 'm5']);
});

test('each filter alone narrows correctly', () => {
  assert.deepEqual(run({ forms: ['powder'] }), ['m3', 'm4']);
  assert.deepEqual(run({ routes: ['sputtering'] }), ['m1', 'm2']);
  assert.deepEqual(run({ yearMin: 2098 }), ['m1', 'm2', 'm3', 'm4']);
  assert.deepEqual(run({ yearMax: 2098 }), ['m3', 'm4', 'm5']);
  assert.deepEqual(run({ bases: ['extrapolated'] }), ['m4']);
  assert.deepEqual(run({ categories: ['computational'] }), ['m5']);
  assert.deepEqual(run({ methods: ['SQUID'] }), ['m3']);
  assert.deepEqual(run({ alpha2Min: 60 }), ['m1', 'm2']);
  assert.deepEqual(run({ alpha2Max: 60 }), ['m3', 'm4']);
  assert.deepEqual(run({ excludeDigitised: true }), ['m1', 'm3', 'm4', 'm5']);
});

test('temperature: blank temperature kept without a temperature filter, dropped with one', () => {
  assert.ok(run({}).includes('m2'));
  assert.deepEqual(run({ tempMinK: 250 }), ['m1', 'm4']);
  assert.deepEqual(run({ tempMaxK: 10 }), ['m3']);
});

test('filters combine (all must hold)', () => {
  assert.deepEqual(run({ forms: ['powder'], bases: ['measured'] }), ['m3']);
});

test('filters that match nothing give an empty list, not an error', () => {
  assert.deepEqual(run({ forms: ['foil'] }), []);
});

// Owner decisions at the Task 6 checkpoint (2026-12-07).

test('field direction filter', () => {
  assert.deepEqual(run({ fieldDirections: ['out-of-plane'] }), ['m2']);
  assert.deepEqual(run({ fieldDirections: ['in-plane', 'out-of-plane'] }), ['m1', 'm2']);
});

test('α″ fraction range with a unit choice: either (default), vol% only, wt% only', () => {
  // f1 is 80 vol%, p1 is 50 wt%, t1 has no fraction.
  assert.deepEqual(run({ alpha2Min: 40 }), ['m1', 'm2', 'm3', 'm4']);
  assert.deepEqual(run({ alpha2Min: 40, alpha2Unit: 'vol%' }), ['m1', 'm2']);
  assert.deepEqual(run({ alpha2Min: 40, alpha2Unit: 'wt%' }), ['m3', 'm4']);
  assert.deepEqual(run({ alpha2Unit: 'wt%' }), ['m1', 'm2', 'm3', 'm4', 'm5'], 'the unit choice only acts with a range');
});

test('summary: how many points and papers are shown, out of range, or hidden for lack of data', () => {
  const f = { ...DEFAULT_FILTERS, showTheory: true, tempMinK: 250 };
  // m1 300 K shown; m4 300 K shown; m3 5 K out of range; m2 and m5 report no temperature.
  const s = filterSummary(points, f);
  assert.deepEqual(s.points, { total: 5, shown: 2, outOfRange: 1, noData: 2, otherFilters: 0 });
  // Papers: film2099 (m1 shown), pow2098 (m4 shown), theo2097 (m5 no data).
  assert.deepEqual(s.papers, { total: 3, shown: 2, outOfRange: 0, noData: 1, otherFilters: 0 });
});

test('summary: a point hidden by a list filter counts under otherFilters, and theory hidden by default too', () => {
  const s = filterSummary(points, { ...DEFAULT_FILTERS, forms: ['powder'] });
  // m3, m4 shown; m1, m2 (thin film) and m5 (theory, hidden by default) are other-filter hides.
  assert.deepEqual(s.points, { total: 5, shown: 2, outOfRange: 0, noData: 0, otherFilters: 3 });
  assert.deepEqual(s.papers, { total: 3, shown: 1, outOfRange: 0, noData: 0, otherFilters: 2 });
});

test('summary: a paper with one point out of range and one without data counts as out of range', () => {
  const s = filterSummary(points, { ...DEFAULT_FILTERS, showTheory: true, tempMinK: 400 });
  // film2099: m1 300 K out of range, m2 no temperature -> paper out of range.
  assert.equal(s.papers.outOfRange, 2); // film2099 and pow2098
  assert.equal(s.papers.noData, 1); // theo2097
});

test('summary: a different α″ fraction unit counts as "no data in that unit"', () => {
  const s = filterSummary(points, { ...DEFAULT_FILTERS, alpha2Min: 40, alpha2Unit: 'vol%' });
  assert.deepEqual(s.points, { total: 5, shown: 2, outOfRange: 0, noData: 2, otherFilters: 1 });
});
