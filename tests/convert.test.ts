import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convertValue, molarMassFe16N2, densityFromLattice, type ConversionContext } from '../src/core/convert.ts';

function close(actual: number, expected: number, rel = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= rel * Math.abs(expected), `${actual} is not within ${rel} of ${expected}`);
}

// Test inputs only, not data. The density 7.0 is a round test number.
const TEST_DENSITY = { value: 7.0, label: 'test value, not data' };
const PAPER_DENSITY = { value: 7.0, label: 'sample density from the paper, p. 2 (test)' };
const NA = { value: 6.02214076e23, label: 'Avogadro constant (test input)' };
const MUB = { value: 9.2740100657e-24, label: 'Bohr magneton (test input)' };
const MOLAR = { value: molarMassFe16N2(55.845, 14.007), label: 'molar mass of Fe16N2 (test input)' };

const ctx = (c: Partial<ConversionContext> & Pick<ConversionContext, 'basis'>): ConversionContext => c;

test('molar mass of Fe16N2 = 16 Fe + 2 N', () => {
  close(molarMassFe16N2(55.845, 14.007), 921.534);
});

test('α″ density from lattice parameters (one Fe16N2 per cell): Jack 1951 values give 7.4356 g/cm3', () => {
  close(densityFromLattice(5.72, 6.29, 921.534, 6.02214076e23), 7.435629773396585);
});

test('extrapolated value converts with the α″ density, and says so', () => {
  const c = ctx({ basis: 'extrapolated', alpha2Density: TEST_DENSITY });
  const kam = convertValue(200, 'Ms', 'emu/g', 'kA/m', c);
  assert.ok(kam.ok);
  if (kam.ok) close(kam.value, 1400);
  const t = convertValue(200, 'Ms', 'emu/g', 'T', c);
  assert.ok(t.ok);
  if (t.ok) {
    close(t.value, 1.7592918860102844);
    assert.deepEqual(t.used, ['test value, not data']);
  }
});

test('measured value converts only with the paper’s own density, and says so', () => {
  const t = convertValue(200, 'Ms', 'emu/g', 'T', ctx({ basis: 'measured', sampleDensity: PAPER_DENSITY }));
  assert.ok(t.ok);
  if (t.ok) {
    close(t.value, 1.7592918860102844);
    assert.deepEqual(t.used, ['sample density from the paper, p. 2 (test)']);
  }
});

test('measured value without the paper’s density is not converted, even if the α″ density is known', () => {
  const r = convertValue(200, 'Ms', 'emu/g', 'T', ctx({ basis: 'measured', alpha2Density: TEST_DENSITY }));
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.reason, 'needs-density');
});

test('extrapolated value without the α″ density: missing constant, never a guess', () => {
  const r = convertValue(200, 'Ms', 'emu/g', 'T', ctx({ basis: 'extrapolated' }));
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.reason, 'missing-constant');
});

test('volume-based to mass-based works the same way (T to A m2/kg)', () => {
  const r = convertValue(1.7592918860102844, 'Ms', 'T', 'A m2/kg', ctx({ basis: 'extrapolated', alpha2Density: TEST_DENSITY }));
  assert.ok(r.ok);
  if (r.ok) close(r.value, 200);
});

test('computed value converts to μB per Fe with molar mass, Avogadro constant and Bohr magneton', () => {
  const c = ctx({ basis: 'computed', molarMass: MOLAR, avogadro: NA, bohrMagneton: MUB });
  const r = convertValue(200, 'Ms', 'emu/g', 'muB/Fe', c);
  assert.ok(r.ok);
  if (r.ok) {
    close(r.value, 2.062542521908349);
    assert.equal(r.used.length, 3);
  }
  const back = convertValue(2.6, 'Ms', 'muB/Fe', 'A m2/kg', c);
  assert.ok(back.ok);
  if (back.ok) close(back.value, 252.11601432530688);
});

test('μB per Fe to tesla chains molar mass and density', () => {
  const c = ctx({ basis: 'computed', molarMass: MOLAR, avogadro: NA, bohrMagneton: MUB, alpha2Density: TEST_DENSITY });
  const r = convertValue(2.6, 'Ms', 'muB/Fe', 'kA/m', c);
  assert.ok(r.ok);
  if (r.ok) {
    close(r.value, 252.11601432530688 * 7.0);
    assert.equal(r.used.length, 4);
  }
});

test('μB per Fe is not applicable to measured values on mixed samples', () => {
  const c = ctx({ basis: 'measured', molarMass: MOLAR, avogadro: NA, bohrMagneton: MUB });
  const r = convertValue(200, 'Ms', 'emu/g', 'muB/Fe', c);
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.reason, 'not-applicable');
});

test('μB per Fe without the constants: missing constant', () => {
  const r = convertValue(200, 'Ms', 'emu/g', 'muB/Fe', ctx({ basis: 'computed' }));
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.reason, 'missing-constant');
});

test('same-system conversions work for any basis and use no constants', () => {
  for (const basis of ['measured', 'extrapolated', 'computed'] as const) {
    const r = convertValue(1, 'Hc', 'kOe', 'kA/m', ctx({ basis }));
    assert.ok(r.ok);
    if (r.ok) {
      close(r.value, 79.57747154594767);
      assert.deepEqual(r.used, []);
    }
  }
});

test('converting to the same unit returns the value unchanged', () => {
  const r = convertValue(2.68, 'Ms', 'T', 'T', ctx({ basis: 'measured' }));
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.value, 2.68);
});

test('non-finite input is refused, never passed through', () => {
  const r = convertValue(Number.NaN, 'Hc', 'kOe', 'kA/m', ctx({ basis: 'measured' }));
  assert.equal(r.ok, false);
});
