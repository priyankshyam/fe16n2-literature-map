import { test } from 'node:test';
import assert from 'node:assert/strict';
import { convertSameSystem, unitGroup } from '../src/core/units.ts';
import { PROPERTIES, UNITS_BY_PROPERTY, type Property } from '../src/core/schema.ts';

function close(actual: number, expected: number, rel = 1e-9) {
  assert.ok(Math.abs(actual - expected) <= rel * Math.abs(expected), `${actual} is not within ${rel} of ${expected}`);
}
function conv(v: number, p: Property, from: string, to: string): number {
  const r = convertSameSystem(v, p, from, to);
  assert.ok(r.ok, r.ok ? '' : r.message);
  return r.value;
}

test('exact definitions (hand-checked values)', () => {
  close(conv(1, 'Hc', 'kOe', 'kA/m'), 79.57747154594767);
  close(conv(1, 'Hc', 'T', 'kA/m'), 795.7747154594767);
  close(conv(1, 'Hc', 'Oe', 'kA/m'), 0.07957747154594767);
  close(conv(1, 'BHmax', 'MGOe', 'kJ/m3'), 7.957747154594767);
  close(conv(1, 'K1', 'erg/cm3', 'J/m3'), 0.1);
  close(conv(1, 'Ku', 'MJ/m3', 'J/m3'), 1e6);
  close(conv(1, 'Ms', 'emu/cm3', 'kA/m'), 1);
  close(conv(2.4, 'Ms', 'T', 'emu/cm3'), 1909.859317102744);
  close(conv(24, 'Ms', 'kG', 'T'), 2.4);
  close(conv(24, 'Ms', 'kG', 'emu/cm3'), 1909.859317102744);
  close(conv(1, 'Ms', 'emu/g', 'A m2/kg'), 1);
});

test('round trips through every pair of units in the same group return the input', () => {
  for (const p of PROPERTIES) {
    const units = UNITS_BY_PROPERTY[p];
    for (const a of units) for (const b of units) {
      if (unitGroup(p, a) !== unitGroup(p, b)) continue;
      close(conv(conv(0.123, p, a, b), p, b, a), 0.123);
    }
  }
});

test('mass-based to volume-based magnetisation needs a density', () => {
  const r = convertSameSystem(200, 'Ms', 'emu/g', 'T');
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.message, /needs-density/);
});

test('anything to or from μB per Fe needs a molar mass', () => {
  const r = convertSameSystem(2.6, 'Ms', 'muB/Fe', 'A m2/kg');
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.message, /needs-molar-mass/);
});

test('a unit not allowed for the property is refused', () => {
  assert.equal(convertSameSystem(1, 'Hc', 'MGOe', 'kA/m').ok, false);
});
